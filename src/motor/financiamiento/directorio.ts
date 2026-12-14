// El directorio: se reúne cada trimestre, te mide contra el plan que prometiste, vota las
// decisiones grandes (los vetos de los inversores), te advierte y, si pierde la confianza y vos
// perdiste la mayoría, te echa de gerente general. La empresa sigue sin vos (con un modelo más
// simple, mensual) y vos seguís como accionista: cobrás si algún día se vende.

import { ajustesGerencia, parteAcciones } from '../empresa/holding';
import { aMonedaFundador } from '../bolsa/cartera';
import { INVERSORES } from '../../datos/inversores';
import { PAISES } from '../../datos/paises';
import { estadoResultados, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, deUSD, limitar, monedaDe, nuevoId, RUBROS } from '../contexto';
import { buscarCandidatos } from '../empresa/equipo';
import { esRecurrente } from '../familias';
import { parteFondos, valorPipeline, ventasRecurrentesAnuales } from '../familias/biotec';
import { gastar } from '../empresa/finanzas';
import { mesesDeCaja, valuacion } from '../empresa/valuacion';
import { entre, normal, sucede } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Director, Empresa, EmpresaExterna, EstadoPartida, EventoPendiente, Suceso } from '../tipos';
import { ajustePais, humorPara, metricasInversor } from './rondas';
import { ORDINARIAS, pesoVoto, recomprarNoGanadas, votosFundador } from './capital';
import { rendimientoRelativo } from '../bolsa/cotizada';
import { waterfall } from './waterfall';

export const PREFIJO_EVENTO = 'directorio.';

function inversorDe(d: Director) {
  return d.inversorId ? INVERSORES.find((x) => x.id === d.inversorId) : undefined;
}

/** Hay directorio de verdad cuando hay directores que no son tuyos. */
export function tieneDirectorio(e: Empresa): boolean {
  return e.financiamiento.directorio.directores.some((d) => d.rol === 'inversor' || d.rol === 'independiente');
}

/** Si tenés la mayoría de las acciones comunes (el director de los comunes vota con vos). */
export function controlasComunes(e: Empresa): boolean {
  let tuyas = 0;
  let total = 0;
  for (const a of e.financiamiento.accionistas) {
    if (a.tipo === 'pool' || (a.clase ?? ORDINARIAS) !== ORDINARIAS) continue;
    const v = a.acciones * pesoVoto(e, a);
    total += v;
    if (a.tipo === 'fundador') tuyas += v;
  }
  return total > 0 && tuyas / total > 0.5;
}

function pacienciaMedia(e: Empresa): number {
  const ps = e.financiamiento.directorio.directores.map((d) => inversorDe(d)?.personalidad.paciencia).filter((x): x is number => x != null);
  return ps.length > 0 ? ps.reduce((s, x) => s + x, 0) / ps.length : 0.6;
}

// ---------------- Votación ----------------

export interface VotoDirector {
  director: Director;
  contraVos: boolean;
  motivo: string;
}

export function votacionDespido(_p: EstadoPartida, e: Empresa): { votos: VotoDirector[]; contra: number; total: number; echan: boolean } {
  const dir = e.financiamiento.directorio;
  const conf = dir.confianza;
  const comunes = controlasComunes(e);
  const votos = dir.directores.map((d): VotoDirector => {
    switch (d.rol) {
      case 'fundador':
        return { director: d, contraVos: false, motivo: 'Sos vos.' };
      case 'comunes':
        return comunes
          ? { director: d, contraVos: false, motivo: 'Lo eligen los accionistas comunes y vos tenés la mayoría.' }
          : { director: d, contraVos: conf < 30, motivo: 'Ya no tenés la mayoría de las comunes: vota según cómo va la empresa.' };
      case 'inversor': {
        const pac = inversorDe(d)?.personalidad.paciencia ?? 0.5;
        const umbral = 35 - 10 * (pac - 0.5);
        return { director: d, contraVos: conf < umbral, motivo: conf < umbral ? 'Perdió la confianza en vos.' : 'Todavía te banca.' };
      }
      case 'independiente':
        return { director: d, contraVos: conf < 28, motivo: conf < 28 ? 'Cree que la empresa necesita otro gerente.' : 'Cree que hay que darte tiempo.' };
    }
  });
  const contra = votos.filter((v) => v.contraVos).length;
  // Si la empresa cotiza y tenés más de la mitad de los votos, la asamblea elige al directorio: no te pueden echar.
  const controlas = !!e.financiamiento.cotizacion && votosFundador(e) > 0.5;
  return { votos, contra, total: votos.length, echan: !controlas && contra > votos.length / 2 };
}

// ---------------- Aprobaciones (vetos) ----------------

export type DecisionGrande = 'dividendos' | 'prestamo' | 'sueldo' | 'acciones' | 'cierre';

/**
 * Si los inversores tienen derechos de veto, las decisiones grandes pasan por el directorio.
 * Devuelve null si no hace falta aprobación.
 */
export function aprobacion(_p: EstadoPartida, e: Empresa, decision: DecisionGrande, datos: { monto?: Centavos; anterior?: Centavos } = {}): { aprobado: boolean; texto: string } | null {
  const fin = e.financiamiento;
  if (!fin.series.some((s) => s.vetos)) return null;
  const conf = fin.directorio.confianza;
  const caja = mesesDeCaja(e).meses;
  const moneda = monedaDe(e.pais);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const levantado = fin.series.reduce((s, x) => s + x.monto, 0);
  switch (decision) {
    case 'dividendos': {
      const ok = conf >= 55 && caja >= 12 && er.resultadoNeto > 0;
      return { aprobado: ok, texto: ok ? 'El directorio aprobó el reparto: la empresa gana plata y tiene caja de sobra.' : 'Los inversores vetaron los dividendos: quieren que la plata se use para crecer (o la empresa no gana lo suficiente).' };
    }
    case 'prestamo': {
      if ((datos.monto ?? 0) <= levantado * 0.1) return null;
      const ok = conf >= 45 && e.mora.vencido <= 0;
      return { aprobado: ok, texto: ok ? 'El directorio aprobó tomar la deuda.' : `Los inversores vetaron una deuda de ${formatoMoneda(datos.monto ?? 0, moneda)}: con la confianza que te tienen hoy (${formatoNumero(conf, 0)}/100) no quieren que la empresa se endeude tanto.` };
    }
    case 'sueldo': {
      const ant = datos.anterior ?? 0;
      const nuevo = datos.monto ?? 0;
      if (nuevo <= ant * 1.1) return null;
      const ok = conf >= 60 && nuevo <= Math.max(ant * 1.5, ant + 1);
      return { aprobado: ok, texto: ok ? 'El directorio aprobó tu aumento.' : 'El directorio no aprueba subirte tanto el sueldo: hay que mostrar resultados primero (y como mucho, de a 50%).' };
    }
    case 'acciones': {
      const ok = conf >= 40;
      return { aprobado: ok, texto: ok ? 'El directorio aprobó emitir acciones.' : 'Los inversores vetaron emitir acciones nuevas: no confían en el plan.' };
    }
    case 'cierre': {
      const ok = caja < 4 || conf < 35;
      return { aprobado: ok, texto: ok ? 'El directorio aprobó cerrar la empresa.' : 'El directorio no aprueba cerrar: todavía hay caja y creen que la empresa puede salir adelante.' };
    }
  }
}

// ---------------- Reunión trimestral ----------------

/** El número con el que te mide el directorio (dólares de hoy). */
export function valorDelPlan(metrica: string, m: { arrUSD: number; ventasUSD: number; pipelineUSD: number }): number {
  return metrica === 'arrUSD' ? m.arrUSD : metrica === 'pipelineUSD' ? m.pipelineUSD : m.ventasUSD;
}

export function esperadoDelPlan(plan: NonNullable<Empresa['financiamiento']['directorio']['plan']>, semana: number): number {
  const t = limitar((semana - plan.desde) / Math.max(1, plan.hasta - plan.desde), 0, 1);
  if (plan.inicial > 0) return plan.inicial * Math.pow(plan.objetivo / plan.inicial, t);
  return plan.objetivo * t;
}

/** Cuánto cambia la confianza en esta reunión, con sus motivos. */
export function cambioConfianza(p: EstadoPartida, e: Empresa): { cambio: number; pasos: string[] } {
  const dir = e.financiamiento.directorio;
  const m = metricasInversor(p, e);
  const pasos: string[] = [];
  let d = 0;
  if (dir.plan) {
    const actual = valorDelPlan(dir.plan.metrica, m);
    const esperado = esperadoDelPlan(dir.plan, p.semana);
    const ratio = esperado > 0 ? actual / esperado : 1;
    const porPlan = limitar((ratio - 1) * 40, -20, 12);
    d += porPlan;
    pasos.push(`${dir.plan.nombre}: a esta altura esperaban US$ ${formatoNumero(esperado, 0)} y hay US$ ${formatoNumero(actual, 0)} (${formatoPorcentaje(ratio, 0)} de lo prometido) → ${porPlan >= 0 ? '+' : ''}${formatoNumero(porPlan, 0)}.`);
  }
  if (m.mesesCaja < 3) {
    d -= 8;
    pasos.push('Quedan menos de 3 meses de caja → −8.');
  } else if (m.mesesCaja < 6) {
    d -= 3;
    pasos.push('Quedan menos de 6 meses de caja → −3.');
  }
  if (m.enMora) {
    d -= 10;
    pasos.push('Hay pagos atrasados → −10.');
  }
  const lid = (p.fundador.habilidades.liderazgo - 50) / 25;
  d += lid;
  pasos.push(`Tu liderazgo (${formatoNumero(p.fundador.habilidades.liderazgo, 0)}/100) → ${lid >= 0 ? '+' : ''}${formatoNumero(lid, 1)}.`);
  const humor = (humorPara(p, e) - 1) * 6;
  if (Math.abs(humor) >= 0.5) {
    d += humor;
    pasos.push(`El clima del mercado (${humor > 0 ? 'euforia' : 'sequía'}) → ${humor >= 0 ? '+' : ''}${formatoNumero(humor, 1)}.`);
  }
  // Si cotiza, el directorio mira la acción frente a la bolsa (es lo que ven los accionistas).
  const rr = rendimientoRelativo(p, e);
  if (rr) {
    const porAccion = limitar(rr.relativo * 25, -10, 8);
    if (Math.abs(porAccion) >= 0.5) {
      d += porAccion;
      pasos.push(`${rr.texto} → ${porAccion >= 0 ? '+' : ''}${formatoNumero(porAccion, 1)}.`);
    }
  }
  if (dir.compromiso && p.semana >= dir.compromiso.hasta) {
    const ahora = mesesDeCaja(e).consumoMensual;
    if (ahora <= dir.compromiso.consumo * 0.8) {
      d += 6;
      pasos.push('Cumpliste lo prometido: bajaste el consumo de caja → +6.');
    } else {
      d -= 12;
      pasos.push('Prometiste bajar el consumo de caja y no lo hiciste → −12.');
    }
    dir.compromiso = null;
  }
  if (d < 0) {
    const pac = pacienciaMedia(e);
    const k = 1.4 - pac * 0.8;
    if (Math.abs(k - 1) > 0.05) pasos.push(`Tus inversores son ${pac < 0.5 ? 'impacientes: lo malo pesa más' : 'pacientes: lo malo pesa menos'} (× ${formatoNumero(k, 2)}).`);
    d *= k;
  }
  const vuelta = (60 - dir.confianza) * 0.08;
  d += vuelta;
  return { cambio: d, pasos };
}

function reunion(p: EstadoPartida, e: Empresa): Suceso[] {
  const fin = e.financiamiento;
  const dir = fin.directorio;
  const moneda = monedaDe(e.pais);
  const az = p.azar.inversion;
  const s: Suceso[] = [];
  const externos = dir.directores.filter((d) => d.rol === 'inversor' || d.rol === 'independiente');
  // Costo: seguro de directores, viajes, informes.
  const costo = deUSD(p, e.pais, 800 * externos.length * ajustePais(e).montos);
  gastar(p, e, 'gastosGenerales', costo, 'Directorio: seguro de directores, viajes e informes');
  const { cambio, pasos } = cambioConfianza(p, e);
  const antes = dir.confianza;
  dir.confianza = limitar(dir.confianza + cambio, 0, 100);
  dir.ultimaReunion = p.semana;
  pasos.push(`Confianza en vos: ${formatoNumero(antes, 0)} → ${formatoNumero(dir.confianza, 0)}/100.`);
  // Ayuda y molestias de cada fondo.
  const fondos = [...new Map(externos.map((d) => [d.inversorId, inversorDe(d)])).values()].filter((x) => x != null);
  const ayudador = [...fondos].sort((a, b) => b!.personalidad.ayuda - a!.personalidad.ayuda)[0];
  if (ayudador && ayudador.personalidad.ayuda >= 0.6 && sucede(az, 0.5)) {
    const cargos = RUBROS[e.rubro].cargos.filter((c) => !e.equipo.ejecutivos.some((x) => x.cargo === c.id));
    if (cargos.length > 0 && sucede(az, 0.5)) {
      const c = cargos[0];
      buscarCandidatos(p, e, c.id, p.azar.nombres);
      pasos.push(`${ayudador.nombre} te presentó candidatos para ${c.nombre.toLowerCase()} (sin costo de búsqueda): miralos en Equipo.`);
    } else {
      p.fundador.contactos.talento = limitar(p.fundador.contactos.talento + 3, 0, 100);
      p.fundador.contactos.inversores = limitar(p.fundador.contactos.inversores + 3, 0, 100);
      pasos.push(`${ayudador.nombre} te abrió su red: más contactos para contratar y para la próxima ronda.`);
    }
  }
  const molesto = fondos.find((x) => x!.personalidad.control >= 0.7 && x!.personalidad.paciencia <= 0.45);
  if (molesto && sucede(az, 0.4)) {
    const extra = deUSD(p, e.pais, 2000 * ajustePais(e).montos);
    gastar(p, e, 'gastosGenerales', extra, `Informes extra que pidió ${molesto.nombre}`);
    pasos.push(`${molesto.nombre} pide informes cada semana y cuestiona cada gasto: ${formatoMoneda(extra, moneda)} en consultoría y horas tuyas.`);
  }
  // Plan nuevo al cumplirse el año.
  if (dir.plan && p.semana >= dir.plan.hasta) {
    const m = metricasInversor(p, e);
    const actual = valorDelPlan(dir.plan.metrica, m);
    const cumplido = actual >= dir.plan.objetivo * 0.95;
    pasos.push(`${cumplido ? 'Cumpliste' : 'No llegaste a'} el plan del año (objetivo US$ ${formatoNumero(dir.plan.objetivo, 0)}, hay US$ ${formatoNumero(actual, 0)}).`);
    const software = dir.plan.metrica === 'arrUSD';
    const crec = dir.plan.metrica === 'pipelineUSD' ? 0.3 : software ? limitar(m.crecimiento * 0.9, 0.3, 2) : limitar(m.crecimiento * 0.9, 0.1, 0.5);
    dir.plan = { ...dir.plan, inicial: actual, objetivo: Math.max(actual * (1 + crec), 1), desde: p.semana, hasta: p.semana + 52 };
    pasos.push(`Plan para el año que viene: US$ ${formatoNumero(dir.plan.objetivo, 0)} (${formatoPorcentaje(crec, 0)} más).`);
  }
  const texto = dir.confianza >= 60 ? 'El directorio está conforme con cómo va la empresa.' : dir.confianza >= 40 ? 'El directorio está preocupado: quiere ver mejores números.' : 'El directorio perdió buena parte de la confianza en vos.';
  dir.actas.push({ semana: p.semana, texto, confianza: dir.confianza, pasos });
  if (dir.actas.length > 20) dir.actas.splice(0, dir.actas.length - 20);
  s.push({ tipo: 'empresa', titulo: `Reunión de directorio: confianza ${formatoNumero(dir.confianza, 0)}/100`, texto, frena: false, pasos });

  // Advertencia (con opciones) y, si ya te advirtieron, votación.
  const hayAdvertencia = p.pendientes.some((x) => x.empresaId === e.id && x.defId.startsWith(PREFIJO_EVENTO));
  if (dir.confianza < 25 && dir.advertencias >= 1 && !hayAdvertencia) {
    const v = votacionDespido(p, e);
    const detalle = v.votos.map((x) => `${x.director.nombre}: ${x.contraVos ? 'en contra tuyo' : 'a favor tuyo'} (${x.motivo})`);
    if (v.echan) return [...s, ...despedirFundador(p, e, false, detalle)];
    dir.advertencias++;
    s.push({ tipo: 'alerta', titulo: 'El directorio votó si seguías como gerente: no le alcanzaron los votos', texto: `Votaron ${v.contra} de ${v.total} en contra tuyo. Te salvó tener la mayoría del directorio; si la perdés, la próxima vez te echan.`, frena: true, pasos: detalle });
  } else if (dir.confianza < 40 && !hayAdvertencia) {
    dir.advertencias++;
    p.pendientes.push(advertencia(p, e));
    s.push({ tipo: 'alerta', titulo: 'Advertencia del directorio', texto: 'Los inversores te piden un cambio. Mirá las opciones en Mi empresa (o en Noticias y decisiones): tenés 2 semanas.', frena: true });
  }
  return s;
}

function advertencia(p: EstadoPartida, e: Empresa): EventoPendiente {
  const consumo = mesesDeCaja(e).consumoMensual;
  const moneda = monedaDe(e.pais);
  return {
    id: nuevoId(p, 'ev'),
    defId: `${PREFIJO_EVENTO}advertencia`,
    empresaId: e.id,
    semana: p.semana,
    vence: p.semana + 2,
    urgente: true,
    titulo: 'El directorio te advierte',
    texto: `La confianza en vos bajó a ${formatoNumero(e.financiamiento.directorio.confianza, 0)}/100. Si sigue bajando y perdés la mayoría del directorio, te pueden echar de gerente general.`,
    opciones: [
      // Prometer bajar el consumo solo tiene sentido si la empresa consume caja.
      ...(consumo > 0 ? [{ id: 'recorte', texto: 'Prometer bajar el consumo de caja', detalle: `Recuperás algo de confianza hoy. En la próxima reunión miran si el consumo (hoy ${formatoMoneda(consumo, moneda)} por mes) bajó al menos 20%; si no, cae fuerte.` }] : []),
      { id: 'gerente', texto: 'Contratar un gerente general y dar un paso al costado', detalle: 'Dejás de manejar la empresa (seguís como accionista). La empresa sigue con un gerente profesional; vos podés fundar otra. Lo no ganado de tu vesting se recompra.' },
      { id: 'defender', texto: 'Defender tu plan', detalle: 'Si tu liderazgo convence, ganás un poco de confianza; si no, la perdés.' },
    ],
    datos: { consumo },
  };
}

/** Respuesta a un evento del directorio (lo llama el módulo de eventos). */
export function responderDirectorio(p: EstadoPartida, ev: EventoPendiente, opcionId: string): { ok: boolean; mensaje: string; sucesos?: Suceso[] } {
  const e = p.empresas.find((x) => x.id === ev.empresaId);
  if (!e || e.estado !== 'operando') return { ok: true, mensaje: 'La empresa ya no opera.' };
  const dir = e.financiamiento.directorio;
  switch (opcionId) {
    case 'recorte':
      if (!(typeof ev.datos.consumo === 'number' && ev.datos.consumo > 0)) return { ok: false, mensaje: 'La empresa no consume caja: no hay consumo que bajar.' };
      dir.confianza = limitar(dir.confianza + 8, 0, 100);
      dir.compromiso = { consumo: ev.datos.consumo, hasta: p.semana + 12 };
      return { ok: true, mensaje: 'Prometiste bajar el consumo de caja al menos 20% antes de la próxima reunión. La confianza sube 8 puntos por ahora.' };
    case 'gerente': {
      const sucesos = despedirFundador(p, e, true, []);
      return { ok: true, mensaje: sucesos[0]?.texto ?? 'Diste un paso al costado.', sucesos };
    }
    case 'defender': {
      const lid = p.fundador.habilidades.liderazgo;
      const convence = sucede(p.azar.inversion, limitar(lid / 100, 0.1, 0.9));
      dir.confianza = limitar(dir.confianza + (convence ? 5 : -6), 0, 100);
      return { ok: true, mensaje: convence ? 'Tu presentación convenció: la confianza sube 5 puntos.' : 'No convenciste: la confianza baja 6 puntos.' };
    }
  }
  return { ok: false, mensaje: 'Opción desconocida.' };
}

/** Lo semanal del directorio: la reunión de cada trimestre. */
export function semanaDirectorio(p: EstadoPartida, e: Empresa, finDeTrimestre: boolean): Suceso[] {
  if (!finDeTrimestre || !tieneDirectorio(e)) return [];
  return reunion(p, e);
}

// ---------------- Te echan (o das un paso al costado) ----------------

export function despedirFundador(p: EstadoPartida, e: Empresa, voluntario: boolean, detalle: string[]): Suceso[] {
  const moneda = monedaDe(e.pais);
  const fin = e.financiamiento;
  const recompradas = recomprarNoGanadas(p, e);
  const externa = crearExterna(p, e);
  e.externa = externa;
  e.estado = 'sinVos';
  e.semanaFin = p.semana;
  e.motivoFin = voluntario ? 'Diste un paso al costado' : 'Te echaron de gerente general';
  e.politicas.sueldoFundador = 0;
  fin.proceso = null;
  // Una salida a bolsa a medio preparar se frena: la decide el nuevo gerente (y la empresa sigue sin vos).
  fin.salida = null;
  for (const t of fin.termSheets) if (t.estado === 'ofrecido' || t.estado === 'diligencia') t.estado = 'retirado';
  fin.campania = null;
  p.pendientes = p.pendientes.filter((x) => x.empresaId !== e.id);
  p.fundador.reputacion = limitar(p.fundador.reputacion - (voluntario ? 2 : 8), 0, 100);
  const pasos = [
    ...detalle,
    recompradas > 0 ? `La empresa recompró ${formatoNumero(recompradas)} acciones tuyas que todavía no habías ganado (vesting).` : 'No tenías acciones pendientes de vesting.',
    `La empresa vale hoy unos ${formatoMoneda(externa.valor, moneda)}. Vas a ver cómo le va una vez por mes; si se vende, cobrás según la tabla de accionistas y las preferencias.`,
    'Podés fundar otra empresa cuando quieras.',
  ];
  return [
    {
      tipo: 'alerta',
      titulo: voluntario ? `Dejaste la gerencia de ${e.nombre}` : `Te echaron de ${e.nombre}`,
      texto: voluntario
        ? 'Contrataron a un gerente general profesional. Seguís siendo accionista, pero ya no manejás la empresa.'
        : 'El directorio votó reemplazarte como gerente general. Seguís siendo accionista, pero ya no manejás la empresa.',
      frena: true,
      pasos,
    },
  ];
}

/** Dejar la gerencia por decisión propia (sin que te lo pidan). */
export function dejarGerencia(p: EstadoPartida, e: Empresa): { ok: boolean; mensaje: string; pasos?: string[]; sucesos?: Suceso[] } {
  const costo = deUSD(p, e.pais, 30_000 * ajustePais(e).montos);
  if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Buscar un gerente general cuesta ${formatoMoneda(costo, monedaDe(e.pais))} (consultora) y la empresa no tiene esa caja.` };
  gastar(p, e, 'gastosGenerales', costo, 'Búsqueda de gerente general');
  const sucesos = despedirFundador(p, e, true, []);
  return { ok: true, mensaje: sucesos[0].texto, pasos: sucesos[0].pasos, sucesos };
}

// ---------------- La empresa sin vos ----------------

export function crearExterna(p: EstadoPartida, e: Empresa): EmpresaExterna {
  const m = metricasInversor(p, e);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const anualizar = ult.length > 0 ? 12 / ult.length : 0;
  const software = esRecurrente(e);
  // (en una biotecnológica, sin los pagos únicos de licencias: no se repiten)
  const ventas = software ? redondear((e.historial[e.historial.length - 1]?.indicadores.mrr ?? 0) * 12) : e.familia === 'biotec' ? ventasRecurrentesAnuales(e) : redondear(er.ventas * anualizar);
  const deuda = -(e.libro.saldos.deudaBancaria ?? 0) - (e.libro.saldos.notasConvertibles ?? 0);
  const ult3 = estadoResultados(sumarMovimientos(e.historial.slice(-3)));
  const biotec = e.familia === 'biotec' ? { pipeline: valorPipeline(p, e), gastoMensual: Math.max(0, redondear((ult3.ventas - ult3.ebitda) / Math.max(1, Math.min(3, e.historial.length)))) } : undefined;
  const x: EmpresaExterna = {
    biotec,
    desde: p.semana,
    ventasAnuales: Math.max(0, ventas),
    // Un gerente nuevo tarda en tomar el ritmo: el crecimiento arranca algo más bajo.
    crecimiento: limitar(m.crecimiento, -0.3, 1.5) * 0.8,
    margen: limitar(m.margenEbitda, -1.5, 0.4),
    caja: Math.max(0, e.libro.saldos.caja) - Math.max(0, deuda),
    valor: valuacion(p, e).valor,
    recurrente: software,
    historial: [{ semana: p.semana, valor: valuacion(p, e).valor, ventasAnuales: Math.max(0, ventas) }],
  };
  // El margen al que tiende: el que tenía con vos en el último año (o el promedio de tres años, si era mejor).
  const er36 = estadoResultados(sumarMovimientos(e.historial.slice(-36)));
  const margen36 = er36.ventas > 0 ? er36.ebitda / er36.ventas : 0;
  x.margenBase = margenBaseDe(Math.max(x.margen, margen36));
  // La cuenta mensual (simplificada) puede dar distinto que la valuación completa: se ajusta para que no haya un salto.
  const operativo = valorExterna(p, e, x) - Math.max(0, x.caja);
  const objetivo = x.valor - Math.max(0, x.caja);
  if (operativo > 0 && objetivo > 0) x.ajuste = limitar(objetivo / operativo, 0.25, 4);
  return x;
}

function margenBaseDe(margen: number): number {
  return limitar(Number.isFinite(margen) ? margen : 0, 0.03, 0.12);
}

function valorExterna(p: EstadoPartida, e: Empresa, x: EmpresaExterna): Centavos {
  const humor = humorPara(p, e);
  const pais = e.pais === 'AR' ? 0.6 : 1;
  if (x.biotec) {
    // Lo que valen sus candidatos (o lo que gana con lo que ya vende, si es más), más la caja.
    const porVentas = Math.max(0, x.ventasAnuales * x.margen) * 8;
    return Math.max(0, redondear(Math.max(x.biotec.pipeline * parteFondos(e), porVentas) * humor * (e.pais === 'AR' ? 0.75 : 1) + x.caja));
  }
  if (x.recurrente) {
    const arrUSD = aUSD(p, e.pais, x.ventasAnuales);
    const tam = arrUSD < 1_000_000 ? 0.55 : arrUSD < 5_000_000 ? 0.75 : arrUSD < 20_000_000 ? 0.9 : 1;
    // Un marketplace vale menos por peso de ingresos netos que un software: repartidores, fraude, cupones.
    const tope = e.familia === 'plataformas' ? 4 : 25;
    const base = e.familia === 'plataformas' ? 3 + (x.crecimiento - 0.15) * 5 : 6 + (x.crecimiento - 0.3) * 6;
    const mult = limitar(base * humor * pais * tam, e.familia === 'plataformas' ? 0.8 : 1, tope);
    return Math.max(0, redondear(x.ventasAnuales * mult + x.caja));
  }
  const ebitda = x.ventasAnuales * x.margen;
  return Math.max(0, redondear(Math.max(0, ebitda) * 6 * humor * pais + x.caja - (x.deuda ?? 0)));
}

/** Como cuando la manejabas: si la última ronda vale más que los números, se usa esa marca (pierde 2% por mes después del año). */
function valorConMarca(p: EstadoPartida, e: Empresa, x: EmpresaExterna): Centavos {
  const bruto = valorExterna(p, e, x);
  const neto = Math.max(0, x.caja) - (x.deuda ?? 0);
  const fundamental = x.ajuste && bruto > neto ? Math.max(0, redondear((bruto - neto) * x.ajuste + neto)) : bruto;
  const m = e.financiamiento.marca;
  if (!m) return fundamental;
  const meses = (p.semana - m.semana) / 4.33;
  const factor = meses <= 12 ? 1 : Math.max(0, 1 - 0.02 * (meses - 12));
  return Math.max(fundamental, redondear(m.postMoney * factor));
}

/** Un mes de la empresa sin vos: crece, gana o pierde, levanta plata, quiebra o se vende. */
export function mesExterna(p: EstadoPartida, e: Empresa): Suceso[] {
  const x = e.externa;
  if (!x || e.estado !== 'sinVos') return [];
  const az = p.azar.inversion;
  const moneda = monedaDe(e.pais);
  const infl = Math.pow(1 + p.mundo.paises[e.pais].inflacionAnual, 1 / 12);
  // Un marketplace grande ya cubrió sus ciudades: crece menos que un software.
  // Si la maneja un gerente de tu holding, su habilidad y el rumbo que le fijaste mueven los objetivos.
  const aj = ajustesGerencia(e);
  // Cuanto más grande, más le cuesta crecer (ya ganó buena parte de su mercado): el objetivo se achica con las ventas, y
  // lo que suma un buen gerente también (mover una empresa enorme cuesta más).
  const ventasUSD = x.ventasAnuales / 100 / p.mundo.paises[e.pais].tipoDeCambio;
  const saturacion = 1 / (1 + ventasUSD / (x.recurrente ? 100e6 : 50e6));
  const objetivo = (x.recurrente ? (e.familia === 'plataformas' ? 0.12 : 0.25) : x.crecimientoBase ?? 0.06) * saturacion + (aj.crecimiento > 0 ? aj.crecimiento * (0.3 + 0.7 * saturacion) : aj.crecimiento);
  x.crecimiento = limitar(x.crecimiento + (objetivo - x.crecimiento) * 0.08 + normal(az) * 0.015 * aj.ruido * (0.4 + 0.6 * saturacion) + (humorPara(p, e) - 1) * 0.005, -0.5, 2);
  x.ventasAnuales = redondear(x.ventasAnuales * Math.pow(1 + x.crecimiento, 1 / 12) * infl);
  x.margenBase ??= margenBaseDe(x.margen);
  const margenObjetivo = (x.recurrente ? 0.2 : x.margenBase) - Math.max(0, x.crecimiento - 0.5) * 0.3 + aj.margen;
  x.margen = limitar(x.margen + (margenObjetivo - x.margen) * 0.03 + normal(az) * 0.005 * aj.ruido, -1.5, 0.45);
  if (!x.biotec) x.caja = redondear(x.caja * infl + (x.ventasAnuales / 12) * x.margen);
  const s: Suceso[] = [];
  if (x.deuda && x.deuda > 0 && !x.biotec) s.push(...mesDeudaExterna(p, e, x));
  if (e.estado !== 'sinVos') return s;
  if (x.biotec) s.push(...mesBiotecExterna(p, e, x, infl));
  else if (x.caja < 0) {
    // Sin caja: si crece, los fondos ponen más (y te diluyen); si no, quiebra.
    if (x.recurrente ? x.crecimiento > 0.25 : x.margen > 0.02 && x.crecimiento > 0.05) {
      const monto = redondear(Math.max(-x.caja, x.ventasAnuales * 0.5));
      const pre = Math.max(1, valorExterna(p, e, { ...x, caja: 0 }));
      diluirSinVos(p, e, monto, pre);
      x.caja += monto;
      s.push({ tipo: 'empresa', titulo: `${e.nombre} levantó ${formatoMoneda(monto, moneda)} sin vos`, texto: `Entraron inversores nuevos a una valuación de ${formatoMoneda(pre, moneda)} antes de la plata: tu parte se diluye.`, frena: false });
    } else {
      e.estado = 'quebrada';
      e.semanaFin = p.semana;
      e.motivoFin = 'Quebró después de que te fuiste';
      e.externa = { ...x, valor: 0 };
      return [{ tipo: 'alerta', titulo: `${e.nombre} quebró`, texto: 'Se quedó sin caja y nadie quiso poner más plata. Tus acciones ya no valen nada.', frena: true }];
    }
  }
  if (e.estado !== 'sinVos') return s;
  x.valor = valorConMarca(p, e, x);
  x.historial.push({ semana: p.semana, valor: x.valor, ventasAnuales: x.ventasAnuales });
  if (x.historial.length > 240) x.historial.splice(0, x.historial.length - 240);
  // ¿Se vende? Los fondos tienen que devolver la plata en unos 10 años: cuanto más tiempo pasa, más presionan.
  const primera = e.financiamiento.series[0]?.semana ?? x.desde;
  const anios = (p.semana - primera) / 52;
  // Si controlás la empresa desde tu holding, nadie la puede vender sin vos.
  const controlas = !!e.gerencia && parteAcciones(e) >= 0.5;
  const prob = x.valor > 0 && !controlas ? 0.008 + 0.004 * Math.max(0, anios - 5) : 0;
  if (sucede(az, prob)) s.push(...venderSinVos(p, e, redondear(x.valor * entre(az, 0.85, 1.3))));
  return s;
}

/**
 * La deuda de una empresa sin vos (sobre todo las compradas con deuda): paga intereses, devuelve con lo que sobra y,
 * si se queda sin caja pero gana plata, el banco refinancia hasta 4 veces lo que gana. Si no, quiebra.
 */
function mesDeudaExterna(p: EstadoPartida, e: Empresa, x: EmpresaExterna): Suceso[] {
  const moneda = monedaDe(e.pais);
  const deuda = x.deuda ?? 0;
  const interes = redondear((deuda * (p.mundo.paises[e.pais].tasaBase + 0.04)) / 12);
  x.caja -= interes;
  const ebitda = x.ventasAnuales * x.margen;
  // Devuelve una parte de lo que sobra (deja caja para un mes y medio de ventas).
  const sobra = x.caja - redondear(x.ventasAnuales * 0.12);
  if (sobra > 0) {
    const paga = Math.min(deuda, redondear(sobra * 0.5));
    x.deuda = deuda - paga;
    x.caja -= paga;
  }
  if (x.caja < 0) {
    if (ebitda > 0 && (x.deuda ?? 0) - x.caja <= ebitda * 4) {
      x.deuda = (x.deuda ?? 0) - x.caja;
      x.caja = 0;
    } else {
      e.estado = 'quebrada';
      e.semanaFin = p.semana;
      e.motivoFin = 'No pudo pagar su deuda';
      e.externa = { ...x, valor: 0 };
      return [{ tipo: 'alerta', titulo: `${e.nombre} no pudo pagar su deuda`, texto: `Debía ${formatoMoneda(x.deuda ?? 0, moneda)} y lo que gana no alcanza para los intereses. Los bancos se quedan con la empresa: tus acciones ya no valen nada.`, frena: true }];
    }
  }
  return [];
}

/**
 * Una biotecnológica sin vos: gasta en sus ensayos, de vez en cuando uno de sus candidatos tiene un
 * resultado (sube o se desploma lo que vale) y, cuando se queda sin caja, levanta plata si lo que tiene vale
 * la pena; si no, cierra.
 */
function mesBiotecExterna(p: EstadoPartida, e: Empresa, x: EmpresaExterna, infl: number): Suceso[] {
  const b = x.biotec!;
  const az = p.azar.inversion;
  const moneda = monedaDe(e.pais);
  const s: Suceso[] = [];
  b.gastoMensual = redondear(b.gastoMensual * infl);
  x.caja = redondear(x.caja * infl + x.ventasAnuales / 12 - b.gastoMensual);
  b.pipeline = redondear(b.pipeline * infl);
  if (b.pipeline > 0 && sucede(az, 1 / 9)) {
    if (sucede(az, 0.5)) {
      const f = entre(az, 1.3, 1.9);
      b.pipeline = redondear(b.pipeline * f);
      s.push({ tipo: 'empresa', titulo: `${e.nombre}: un ensayo salió bien`, texto: `Uno de sus candidatos pasó de etapa: lo que valen sus candidatos sube ${formatoPorcentaje(f - 1, 0)}.`, frena: false });
    } else {
      const f = entre(az, 0.3, 0.7);
      b.pipeline = redondear(b.pipeline * f);
      s.push({ tipo: 'empresa', titulo: `${e.nombre}: un ensayo falló`, texto: `Uno de sus candidatos no funcionó: lo que valen sus candidatos cae ${formatoPorcentaje(1 - f, 0)}.`, frena: false });
    }
  }
  if (x.caja < 0) {
    if (b.pipeline > b.gastoMensual * 18) {
      // Los fondos ponen para dos años más de ensayos, con descuento porque la empresa necesita la plata.
      const monto = redondear(Math.max(-x.caja, b.gastoMensual * 24));
      const pre = Math.max(1, redondear(b.pipeline * 0.6 * humorPara(p, e)));
      diluirSinVos(p, e, monto, pre);
      x.caja += monto;
      s.push({ tipo: 'empresa', titulo: `${e.nombre} levantó ${formatoMoneda(monto, moneda)} sin vos`, texto: `Entraron inversores nuevos para seguir con los ensayos, a una valuación de ${formatoMoneda(pre, moneda)} antes de la plata: tu parte se diluye.`, frena: false });
    } else {
      e.estado = 'quebrada';
      e.semanaFin = p.semana;
      e.motivoFin = 'Cerró después de que te fuiste';
      e.externa = { ...x, valor: 0 };
      return [...s, { tipo: 'alerta', titulo: `${e.nombre} cerró`, texto: 'Se quedó sin caja y lo que quedaba de sus candidatos no convenció a nadie de poner más plata. Tus acciones ya no valen nada.', frena: true }];
    }
  }
  return s;
}

function diluirSinVos(p: EstadoPartida, e: Empresa, monto: Centavos, pre: Centavos): void {
  const fin = e.financiamiento;
  const total = fin.accionistas.reduce((s, a) => s + a.acciones, 0) + e.equipo.ejecutivos.reduce((s, x) => s + x.opciones, 0);
  const precio = pre / Math.max(1, total);
  const nuevas = Math.max(1, Math.round(monto / precio));
  const id = `serie${fin.series.length + 1}-sinvos`;
  const maxSen = fin.series.reduce((m, s) => Math.max(m, s.senioridad), 1);
  fin.series.push({ id, nombre: `Ronda ${fin.series.length + 1} (sin vos)`, etapa: 'crecimiento', semana: p.semana, precioOriginal: precio, monto, preferencia: 1, participativa: false, topeParticipacion: null, antidilucion: 'promedio', senioridad: maxSen, vetos: true });
  fin.accionistas.push({ id: nuevoId(p, 'acc'), nombre: 'Inversores nuevos', tipo: 'inversor', acciones: nuevas, aportado: monto, clase: id });
  fin.marca = { postMoney: pre + monto, semana: p.semana, etapa: 'Ronda sin vos' };
}

/** Se vende la empresa: cada uno cobra según el waterfall. */
export function venderSinVos(p: EstadoPartida, e: Empresa, precio: Centavos, como?: { titulo: string; intro: string; motivo: string }): Suceso[] {
  const moneda = monedaDe(e.pais);
  const w = waterfall(e, precio, p.semana);
  const aportado = e.financiamiento.accionistas.filter((a) => a.tipo === 'fundador').reduce((s, a) => s + a.aportado, 0);
  const tasa = PAISES[e.pais].impuestos.gananciasCapital;
  const impuesto = redondear(Math.max(0, w.fundador - aportado) * tasa);
  // (en la moneda de la empresa; a tu bolsillo, en la tuya)
  const neto = aMonedaFundador(p, e.pais, w.fundador - impuesto);
  p.fundador.caja += neto;
  p.fundador.mes.otros += neto;
  p.fundador.ingresosAcumulados += neto;
  e.estado = 'vendida';
  e.semanaFin = p.semana;
  e.motivoFin = como?.motivo ?? 'La vendieron los inversores';
  if (e.externa) e.externa.valor = precio;
  const arrastre = e.financiamiento.series.some((s) => s.dragAlong);
  return [
    {
      tipo: 'logro',
      titulo: como?.titulo ?? `Vendieron ${e.nombre} por ${formatoMoneda(precio, moneda)}`,
      texto: `${como ? como.intro : arrastre ? 'Los inversores aprobaron la venta y, por el drag-along, tus acciones se vendieron con las de ellos.' : 'Los accionistas aprobaron la venta y vendiste tus acciones junto con los demás.'} Te tocaron ${formatoMoneda(w.fundador, moneda)}; después del impuesto a la ganancia de capital te quedan ${formatoMoneda(neto, monedaDe(p.fundador.pais))}.`,
      frena: true,
      pasos: w.pasos,
    },
  ];
}

/**
 * Deja lista la cuenta mensual de una empresa que entra a tu holding sin haberla manejado (una compra): el ajuste
 * hace que el primer valor sea `valorObjetivo` (lo que valía con sus números), y de ahí en más se mueve con ellos.
 */
export function iniciarExterna(p: EstadoPartida, e: Empresa, x: EmpresaExterna, valorObjetivo: Centavos): void {
  const neto = Math.max(0, x.caja) - (x.deuda ?? 0);
  const operativo = valorExterna(p, e, { ...x, ajuste: undefined }) - neto;
  const objetivo = valorObjetivo - neto;
  if (operativo > 0 && objetivo > 0) x.ajuste = limitar(objetivo / operativo, 0.25, 4);
  x.valor = valorConMarca(p, e, x);
  x.historial = [{ semana: p.semana, valor: x.valor, ventasAnuales: x.ventasAnuales }];
}
