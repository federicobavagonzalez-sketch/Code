// Motor de eventos: cada semana mira los eventos posibles (datos), calcula su probabilidad a
// partir de variables con causa (deuda técnica, despidos, inseguridad del país, reseñas...) y
// si alguno pasa, lo aplica o te pide una decisión.

import { EVENTOS } from '../../datos/eventos';
import { PAISES } from '../../datos/paises';
import type { DatosEvento, DatoMonto, EfectoEvento } from '../../datos/tipos';
import { mover, estadoResultados, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, desdeUSD, limitar, monedaDe, nuevoId, RUBROS } from '../contexto';
import { elegir, entre, sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, redondear, type Centavos } from '../nucleo/dinero';
import { salidaEjecutivo, totalPersonas } from '../empresa/equipo';
import { gastar, vender } from '../empresa/finanzas';
import { familiaDe } from '../familias';
import { PREFIJO_EVENTO, responderDirectorio } from '../financiamiento/directorio';
import { PREFIJO_OFERTA, responderOferta } from '../adquisiciones/venta';
import type { Empresa, EstadoPartida, EventoPendiente, Suceso } from '../tipos';

/** Variables comunes a todas las empresas (más las de su familia y su país). */
export function variablesEmpresa(p: EstadoPartida, e: Empresa): Record<string, number> {
  const ep = p.mundo.paises[e.pais];
  const dp = PAISES[e.pais];
  const ult = e.historial.slice(-3);
  const er = estadoResultados(sumarMovimientos(ult));
  const ultimo = e.historial[e.historial.length - 1];
  const ventasMes = ultimo ? estadoResultados(ultimo.movimientos).ventas : 0;
  const moralProm = e.equipo.areas.length > 0 ? e.equipo.areas.reduce((s, a) => s + a.moral, 0) / e.equipo.areas.length : 70;
  const ambicion = e.equipo.ejecutivos.length > 0 ? e.equipo.ejecutivos.reduce((s, x) => s + x.ambicion, 0) / e.equipo.ejecutivos.length / 60 : 0;
  const cfo = e.equipo.ejecutivos.find((x) => x.cargo === 'finanzas');
  const base: Record<string, number> = {
    antiguedad: p.semana - e.semanaFundacion,
    empleados: totalPersonas(e),
    despidosAnio: e.equipo.areas.reduce((s, a) => s + a.despidosAnio, 0),
    bajasAnio: e.equipo.areas.reduce((s, a) => s + a.bajasAnio, 0),
    moral: moralProm,
    ejecutivos: e.equipo.ejecutivos.length,
    ambicionEjecutivo: ambicion,
    sinCFO: cfo ? 0.5 : 1,
    papelesEnOrden: cfo ? 0.4 + (cfo.habilidad / 100) * 0.4 : 0.4 + p.fundador.habilidades.finanzas / 400,
    vendio: e.primeraVenta !== null ? 1 : 0,
    ventasMesUSD: aUSD(p, e.pais, ventasMes),
    perdiendo: ult.length >= 3 && er.resultadoNeto < 0 ? 1 : 0,
    porCobrarUSD: aUSD(p, e.pais, Math.max(0, e.libro.saldos.cuentasPorCobrar)),
    amigosInvirtieron: e.financiamiento.accionistas.some((a) => a.tipo === 'amigosFamilia' && a.acciones > 0) ? 1 : 0,
    reputacion: p.fundador.reputacion,
    conocimiento: e.marketing.conocimiento,
    tieneLocal: e.familia === 'software' ? (totalPersonas(e) >= 3 ? 1 : 0) : 1,
    mora: e.mora.vencido > 0 ? 1 : 0,
    cicloNegativo: Math.max(0, -ep.ciclo),
    cicloPositivo: limitar(1 + ep.ciclo, 0.3, 1.6),
    recesion: ep.fase === 'recesion' ? 1 : 0,
    inflacion: ep.inflacionAnual,
    juicios: dp.riesgos.juicios,
    inseguridad: dp.riesgos.inseguridad,
    burocracia: dp.riesgos.burocracia,
  };
  return { ...base, ...familiaDe(e).variables(p, e) };
}

function valor(vars: Record<string, number>, nombre: string): number {
  const v = vars[nombre];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

export function probabilidadEvento(d: DatosEvento, vars: Record<string, number>): number {
  let pr = d.probabilidad.base;
  for (const s of d.probabilidad.suma ?? []) pr += s.peso * valor(vars, s.variable);
  for (const m of d.probabilidad.multiplica ?? []) pr *= valor(vars, m);
  return limitar(pr, 0, 0.6);
}

function cumpleCondiciones(d: DatosEvento, vars: Record<string, number>): boolean {
  for (const c of d.condiciones ?? []) {
    const v = valor(vars, c.variable);
    if (c.min !== undefined && v < c.min) return false;
    if (c.max !== undefined && v > c.max) return false;
  }
  return true;
}

function calcularMonto(p: EstadoPartida, e: Empresa, m: DatoMonto, vars: Record<string, number>, az: EstadoAzar): Centavos {
  let v = m.usd ? desdeUSD(p, e.pais, m.usd, m.precio ?? 'servicios') : 0;
  if (m.ventasMes) {
    const ultimo = e.historial[e.historial.length - 1];
    const ventas = ultimo ? estadoResultados(ultimo.movimientos).ventas : 0;
    v = Math.max(v, ventas * m.ventasMes);
  }
  if (m.por) v *= Math.max(0, valor(vars, m.por));
  if (m.variacion) v *= 1 + entre(az, -m.variacion, m.variacion);
  return Math.max(0, redondear(v));
}

function completarTexto(t: string, datos: Record<string, number | string>, e: Empresa): string {
  const moneda = monedaDe(e.pais);
  return t.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = datos[k];
    if (v === undefined) return k;
    if (typeof v === 'number') return formatoMoneda(v, moneda);
    return v;
  });
}

/** Revisa los eventos de una empresa esta semana. Como mucho, uno nuevo por semana. */
export function semanaEventos(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const vars = variablesEmpresa(p, e);
  const candidatos = EVENTOS.filter((d) => (d.ambito === 'empresa' || d.ambito === e.familia) && (!d.rubros || d.rubros.includes(e.rubro)));
  for (const d of candidatos) {
    const clave = `${d.id}:${e.id}`;
    const ultima = p.ultimosEventos[clave];
    if (ultima !== undefined && p.semana - ultima < d.enfriamiento) continue;
    if (p.pendientes.some((x) => x.defId === d.id && x.empresaId === e.id)) continue;
    if (!cumpleCondiciones(d, vars)) continue;
    const pr = probabilidadEvento(d, vars);
    if (pr <= 0 || !sucede(az, pr)) continue;
    // Pasa.
    const datos: Record<string, number | string> = {};
    if (d.requiereEjecutivo) {
      const elegibles = e.equipo.ejecutivos.filter((x) => typeof d.requiereEjecutivo !== 'string' || x.cargo === d.requiereEjecutivo);
      if (elegibles.length === 0) continue;
      const x = elegir(az, elegibles);
      datos.ejecutivoId = x.id;
      datos.ejecutivo = x.nombre;
      datos.cargo = RUBROS[e.rubro].cargos.find((c) => c.id === x.cargo)?.nombre ?? x.cargo;
    }
    for (const [k, m] of Object.entries(d.montos ?? {})) datos[k] = calcularMonto(p, e, m, vars, az);
    p.ultimosEventos[clave] = p.semana;
    const titulo = completarTexto(d.titulo, datos, e);
    const texto = completarTexto(d.texto, datos, e);
    if (!d.opciones || d.opciones.length === 0) {
      const resultado = aplicarEfectos(p, e, d.efectos ?? [], datos, vars, az);
      return [{ tipo: d.tipoNoticia ?? 'empresa', titulo: `${e.nombre}: ${titulo}`, texto: [texto, ...resultado].join(' '), frena: false }];
    }
    const pendiente: EventoPendiente = {
      id: nuevoId(p, 'ev'),
      defId: d.id,
      empresaId: e.id,
      semana: p.semana,
      vence: p.semana + (d.plazo ?? 2),
      urgente: d.urgente ?? false,
      titulo,
      texto,
      opciones: d.opciones.map((o) => ({ id: o.id, texto: o.texto, detalle: completarTexto(o.detalle, datos, e) })),
      datos,
    };
    p.pendientes.push(pendiente);
    return [{ tipo: d.tipoNoticia ?? 'empresa', titulo: `${e.nombre}: ${titulo}`, texto: `${texto} Tenés que decidir${d.urgente ? ' ya' : ` en ${d.plazo ?? 2} semanas`}.`, frena: d.urgente ?? false }];
  }
  return [];
}

/** Responde un evento pendiente con una opción. Devuelve el texto del resultado. */
export function responderEvento(p: EstadoPartida, eventoId: string, opcionId: string, az: EstadoAzar): { ok: boolean; mensaje: string; sucesos?: Suceso[] } {
  const ev = p.pendientes.find((x) => x.id === eventoId);
  if (!ev) return { ok: false, mensaje: 'Ese evento ya no está pendiente.' };
  if (ev.defId.startsWith(PREFIJO_EVENTO)) {
    if (!ev.opciones.some((o) => o.id === opcionId)) return { ok: false, mensaje: 'Opción desconocida.' };
    p.pendientes = p.pendientes.filter((x) => x.id !== eventoId);
    const r = responderDirectorio(p, ev, opcionId);
    return { ...r, mensaje: `Elegiste: ${ev.opciones.find((o) => o.id === opcionId)!.texto}. ${r.mensaje}` };
  }
  if (ev.defId.startsWith(PREFIJO_OFERTA)) {
    if (!ev.opciones.some((o) => o.id === opcionId)) return { ok: false, mensaje: 'Opción desconocida.' };
    p.pendientes = p.pendientes.filter((x) => x.id !== eventoId);
    const r = responderOferta(p, ev, opcionId);
    return { ...r, mensaje: `Elegiste: ${ev.opciones.find((o) => o.id === opcionId)!.texto}. ${r.mensaje}` };
  }
  const d = EVENTOS.find((x) => x.id === ev.defId);
  const op = d?.opciones?.find((o) => o.id === opcionId);
  if (!d || !op) return { ok: false, mensaje: 'Opción desconocida.' };
  p.pendientes = p.pendientes.filter((x) => x.id !== eventoId);
  const e = p.empresas.find((x) => x.id === ev.empresaId);
  if (!e || e.estado !== 'operando') return { ok: true, mensaje: 'La empresa ya no opera.' };
  const vars = variablesEmpresa(p, e);
  const resultado = aplicarEfectos(p, e, op.efectos, ev.datos, vars, az);
  return { ok: true, mensaje: [`Elegiste: ${op.texto}.`, ...resultado].join(' ') };
}

/** Eventos vencidos sin respuesta: se aplica la opción por defecto. */
export function vencerEventos(p: EstadoPartida, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  for (const ev of [...p.pendientes]) {
    if (ev.vence > p.semana) continue;
    const d = EVENTOS.find((x) => x.id === ev.defId);
    const porDefecto = d?.porDefecto ?? d?.opciones?.[d.opciones.length - 1]?.id ?? ev.opciones[ev.opciones.length - 1]?.id ?? '';
    const r = responderEvento(p, ev.id, porDefecto, az);
    sucesos.push({ tipo: 'empresa', titulo: `No decidiste a tiempo: ${ev.titulo}`, texto: r.mensaje, frena: false });
    if (r.sucesos) sucesos.push(...r.sucesos);
  }
  return sucesos;
}

function aplicarEfectos(p: EstadoPartida, e: Empresa, efectos: EfectoEvento[], datos: Record<string, number | string>, vars: Record<string, number>, az: EstadoAzar): string[] {
  const textos: string[] = [];
  const moneda = monedaDe(e.pais);
  const monto = (k: string) => (typeof datos[k] === 'number' ? (datos[k] as number) : 0);
  for (const ef of efectos) {
    switch (ef.tipo) {
      case 'gasto': {
        const m = monto(ef.monto);
        if (m <= 0) break;
        if (ef.plazoSemanas && ef.plazoSemanas > 0) {
          // Se reconoce el gasto hoy y se paga más adelante.
          mover(e.libro, p.semana, ef.concepto, ef.cuenta ?? 'otrosGastos', 'cuentasPorPagar', m);
          e.tesoreria.aPagar.push({ semana: p.semana + ef.plazoSemanas, monto: m, concepto: ef.concepto, cuenta: 'cuentasPorPagar' });
        } else {
          gastar(p, e, ef.cuenta ?? 'otrosGastos', m, ef.concepto);
        }
        break;
      }
      case 'ingreso': {
        const m = monto(ef.monto);
        if (m > 0) vender(p, e, m, ef.concepto, { plazoSemanas: 4, origen: 'clientes' });
        break;
      }
      case 'moral':
        for (const a of e.equipo.areas) if (!ef.area || a.id === ef.area) a.moral = limitar(a.moral + ef.valor, 0, 100);
        break;
      case 'conocimiento':
        e.marketing.conocimiento = limitar(e.marketing.conocimiento + ef.valor, 0.005, 0.95);
        familiaDe(e).efectoEvento(p, e, 'conocimiento', ef.valor, az);
        break;
      case 'reputacion':
        p.fundador.reputacion = limitar(p.fundador.reputacion + ef.valor, 0, 100);
        break;
      case 'relacionAmigos':
        p.fundador.relacionAmigos = limitar(p.fundador.relacionAmigos + ef.valor, 0, 100);
        break;
      case 'familia': {
        const t = familiaDe(e).efectoEvento(p, e, ef.efecto, ef.valor, az);
        if (t) textos.push(t);
        break;
      }
      case 'perderEjecutivo': {
        const x = e.equipo.ejecutivos.find((y) => y.id === datos.ejecutivoId);
        if (x) {
          salidaEjecutivo(p, e, x, false);
          textos.push(`${x.nombre} dejó la empresa.`);
        }
        break;
      }
      case 'aumentoEjecutivo': {
        const x = e.equipo.ejecutivos.find((y) => y.id === datos.ejecutivoId);
        if (x) {
          x.sueldo = redondear(x.sueldo * (1 + ef.fraccion));
          x.lealtad = limitar(x.lealtad + 10, 0, 100);
          x.moral = limitar(x.moral + 10, 0, 100);
          textos.push(`${x.nombre} se queda, con un sueldo de ${formatoMoneda(x.sueldo, moneda)}.`);
        }
        break;
      }
      case 'incobrable': {
        const total = Math.max(0, e.libro.saldos.cuentasPorCobrar);
        let perdida = redondear(total * ef.fraccion);
        if (perdida <= 0) break;
        mover(e.libro, p.semana, 'Deuda incobrable de un cliente', 'otrosGastos', 'cuentasPorCobrar', perdida);
        textos.push(`Perdiste ${formatoMoneda(perdida, moneda)}.`);
        // Se descuenta de los cobros pendientes, empezando por los más lejanos.
        const ordenados = [...e.tesoreria.aCobrar].sort((a, b) => b.semana - a.semana);
        for (const c of ordenados) {
          const q = Math.min(c.monto, perdida);
          c.monto -= q;
          perdida -= q;
          if (perdida <= 0) break;
        }
        e.tesoreria.aCobrar = e.tesoreria.aCobrar.filter((c) => c.monto > 0);
        break;
      }
      case 'pagoFundador': {
        const m = Math.min(monto(ef.monto), Math.max(0, p.fundador.caja));
        if (m > 0) {
          p.fundador.caja -= m;
          p.fundador.mes.otros -= m;
          textos.push(`Pusiste ${formatoMoneda(m, moneda)} de tu bolsillo.`);
        }
        break;
      }
      case 'azar': {
        const prob = typeof ef.probabilidad === 'number' ? ef.probabilidad : limitar(valor(vars, ef.probabilidad), 0, 1);
        if (sucede(az, prob)) {
          textos.push(ef.textoSi);
          textos.push(...aplicarEfectos(p, e, ef.si, datos, vars, az));
        } else {
          textos.push(ef.textoNo);
          textos.push(...aplicarEfectos(p, e, ef.no, datos, vars, az));
        }
        break;
      }
      case 'texto':
        textos.push(ef.texto);
        break;
    }
  }
  return textos.filter((t) => t.length > 0);
}
