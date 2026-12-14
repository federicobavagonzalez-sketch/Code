// Tu holding: dejás una empresa en manos de un gerente general (un personaje con habilidad, estilo y sueldo), le fijás
// objetivo, presupuesto, riesgo y cuánto reparte, y quedás libre para fundar otra. La empresa delegada se sigue una vez
// por mes (como las que siguen sin vos), pero su rumbo y su suerte dependen del gerente y de lo que le pediste.

import { NOMBRES, TRAYECTORIAS } from '../../datos/nombres';
import { PAISES } from '../../datos/paises';
import { aMonedaFundador } from '../bolsa/cartera';
import { estadoResultados, sumarMovimientos } from '../contabilidad/libro';
import { deUSD, limitar, monedaDe } from '../contexto';
import { despedirFundador, venderSinVos } from '../financiamiento/directorio';
import { crearAzar, elegir, entre, enteroEntre, normal, sucede } from '../nucleo/azar';
import { formatoMoneda, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Empresa, EstadoPartida, Gerencia, GerenteHolding, Suceso } from '../tipos';

type Resultado = { ok: boolean; mensaje: string; pasos?: string[]; sucesos?: Suceso[] };

export const PRESUPUESTO = { chico: 0.03, normal: 0.08, grande: 0.16 } as const;
export const TEXTO_ESTILO: Record<GerenteHolding['estilo'], string> = {
  cauteloso: 'Cuida la caja y evita riesgos: crece despacio pero casi nunca se equivoca feo.',
  equilibrado: 'Hace lo que le pedís sin exagerar para ningún lado.',
  agresivo: 'Apuesta a crecer: si le sale bien, crece mucho; si no, quema plata.',
};

/** Tus acciones sobre el total (para repartir dividendos y para saber si controlás). */
export function parteAcciones(e: Empresa): number {
  const fin = e.financiamiento;
  const total = fin.accionistas.reduce((s, a) => s + a.acciones, 0) + e.equipo.ejecutivos.reduce((s, x) => s + x.opciones, 0);
  const tuyas = fin.accionistas.filter((a) => a.tipo === 'fundador').reduce((s, a) => s + a.acciones, 0);
  return total > 0 ? tuyas / total : 0;
}

// ---------------- Candidatos ----------------

/** Tres candidatos para la gerencia. Cambian cada trimestre (siempre los mismos dentro del trimestre). */
export function candidatosGerente(p: EstadoPartida, e: Empresa): GerenteHolding[] {
  const az = crearAzar(`${p.semilla}::gerentes::${e.id}::${Math.floor(p.semana / 13)}`);
  const n = NOMBRES[e.pais];
  const ventasUSD = (e.externa?.ventasAnuales ?? ventasAnualesHoy(e)) / 100 / p.mundo.paises[e.pais].tipoDeCambio;
  const lista: GerenteHolding[] = [];
  const estilos: GerenteHolding['estilo'][] = ['cauteloso', 'equilibrado', 'agresivo'];
  for (let i = 0; i < 3; i++) {
    const habilidad = Math.round(limitar(55 + 18 * normal(az) + (i === 2 ? 10 : 0), 20, 97));
    // Los mejores cobran más, y en empresas grandes todo es más caro.
    const usd = limitar(ventasUSD * 0.025, 20_000, 1_500_000) * (0.6 + habilidad / 100) * (e.pais === 'AR' ? 0.45 : 1);
    lista.push({
      nombre: `${elegir(az, n.nombres)} ${elegir(az, n.apellidos)}`,
      edad: enteroEntre(az, 34, 62),
      habilidad,
      estilo: elegir(az, estilos),
      lealtad: Math.round(entre(az, 35, 90)),
      sueldoAnual: deUSD(p, e.pais, Math.round(usd / 1000) * 1000),
      trayectoria: elegir(az, TRAYECTORIAS),
      desde: p.semana,
    });
  }
  return lista.sort((a, b) => a.sueldoAnual - b.sueldoAnual);
}

function ventasAnualesHoy(e: Empresa): Centavos {
  const ult = e.historial.slice(-3);
  return ult.length > 0 ? redondear((estadoResultados(sumarMovimientos(ult)).ventas * 12) / ult.length) : 0;
}

// ---------------- Delegar y ajustar ----------------

export interface RumboGerencia {
  objetivo: Gerencia['objetivo'];
  presupuesto: Gerencia['presupuesto'];
  riesgo: Gerencia['riesgo'];
  reparto: number;
}

function rumboValido(r: RumboGerencia): boolean {
  return ['crecer', 'equilibrio', 'ganancias'].includes(r.objetivo) && r.presupuesto in PRESUPUESTO && ['bajo', 'medio', 'alto'].includes(r.riesgo) && r.reparto >= 0 && r.reparto <= 0.9;
}

/** Dejar tu empresa en manos de un gerente: pasa a tu holding y quedás libre para fundar otra. */
export function delegarEmpresa(p: EstadoPartida, e: Empresa, candidato: number, rumbo: RumboGerencia): Resultado {
  if (e.estado !== 'operando') return { ok: false, mensaje: 'Solo podés delegar la empresa que manejás.' };
  if (!rumboValido(rumbo)) return { ok: false, mensaje: 'Rumbo inválido.' };
  const g = candidatosGerente(p, e)[candidato];
  if (!g) return { ok: false, mensaje: 'Elegí un candidato.' };
  const moneda = monedaDe(e.pais);
  const busqueda = redondear(g.sueldoAnual / 6);
  if (e.libro.saldos.caja < busqueda) return { ok: false, mensaje: `La búsqueda (consultora) cuesta ${formatoMoneda(busqueda, moneda)} y la empresa no tiene esa caja.` };
  const reputacion = p.fundador.reputacion;
  const sucesos = despedirFundador(p, e, true, [`${g.nombre} queda a cargo, con un sueldo de ${formatoMoneda(g.sueldoAnual, moneda)} por año.`]);
  p.fundador.reputacion = reputacion;
  e.motivoFin = 'La maneja un gerente de tu holding';
  const x = e.externa!;
  x.caja -= busqueda;
  e.gerencia = { gerente: { ...g, desde: p.semana }, ...rumbo, dividendosCobrados: 0, inicio: { semana: p.semana, ventasAnuales: x.ventasAnuales, valor: x.valor } };
  sucesos[0] = {
    tipo: 'empresa',
    titulo: `${e.nombre} pasa a tu holding`,
    texto: `${g.nombre} es su gerente general. Vos fijás el rumbo (objetivo, presupuesto, riesgo y dividendos) y la seguís desde la pantalla Holding. Ya podés fundar otra empresa.`,
    frena: false,
    pasos: sucesos[0].pasos,
  };
  return { ok: true, mensaje: sucesos[0].texto, sucesos };
}

export function cambiarRumbo(e: Empresa, rumbo: RumboGerencia): Resultado {
  if (!e.gerencia || e.estado !== 'sinVos') return { ok: false, mensaje: 'Esa empresa no está en tu holding.' };
  if (!rumboValido(rumbo)) return { ok: false, mensaje: 'Rumbo inválido.' };
  Object.assign(e.gerencia, rumbo);
  return { ok: true, mensaje: `Le pasaste el nuevo rumbo a ${e.gerencia.gerente.nombre}.` };
}

export function cambiarGerente(p: EstadoPartida, e: Empresa, candidato: number): Resultado {
  if (!e.gerencia || e.estado !== 'sinVos' || !e.externa) return { ok: false, mensaje: 'Esa empresa no está en tu holding.' };
  if (parteAcciones(e) < 0.5 && e.financiamiento.series.length > 0) return { ok: false, mensaje: 'Tenés menos de la mitad de las acciones: cambiar al gerente lo decide el directorio.' };
  const g = candidatosGerente(p, e)[candidato];
  if (!g) return { ok: false, mensaje: 'Elegí un candidato.' };
  const viejo = e.gerencia.gerente;
  // Indemnización (medio año de sueldo) y la consultora de búsqueda; el cambio frena un poco a la empresa.
  const costo = redondear(viejo.sueldoAnual / 2 + g.sueldoAnual / 6);
  e.externa.caja -= costo;
  e.externa.crecimiento -= 0.03;
  e.gerencia.gerente = { ...g, desde: p.semana };
  e.gerencia.inicio = { semana: p.semana, ventasAnuales: e.externa.ventasAnuales, valor: e.externa.valor };
  return { ok: true, mensaje: `${g.nombre} reemplaza a ${viejo.nombre}. La indemnización y la búsqueda costaron ${formatoMoneda(costo, monedaDe(e.pais))} (los paga la empresa).` };
}

/** Poner plata tuya en una empresa de tu holding (para que no se quede sin caja). Monto en tu moneda. */
export function aportarHolding(p: EstadoPartida, e: Empresa, monto: Centavos): Resultado {
  if (!e.gerencia || e.estado !== 'sinVos' || !e.externa) return { ok: false, mensaje: 'Esa empresa no está en tu holding.' };
  if (!(monto > 0) || monto > p.fundador.caja) return { ok: false, mensaje: 'No tenés esa plata.' };
  const f = p.fundador;
  const enEmpresa = redondear((monto * p.mundo.paises[e.pais].tipoDeCambio) / p.mundo.paises[f.pais].tipoDeCambio);
  f.caja -= monto;
  f.mes.otros -= monto;
  e.externa.caja += enEmpresa;
  const tuyo = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  if (tuyo) tuyo.aportado += enEmpresa;
  return { ok: true, mensaje: `Pusiste ${formatoMoneda(enEmpresa, monedaDe(e.pais))} en ${e.nombre}.` };
}

/** Vender una empresa de tu holding a un comprador (si controlás). */
export function venderDelHolding(p: EstadoPartida, e: Empresa): Resultado {
  if (!e.gerencia || e.estado !== 'sinVos' || !e.externa) return { ok: false, mensaje: 'Esa empresa no está en tu holding.' };
  if (e.financiamiento.cotizacion) return { ok: false, mensaje: 'Cotiza en bolsa: tus acciones se venden desde la pantalla Bolsa.' };
  if (parteAcciones(e) < 0.5) return { ok: false, mensaje: 'Para vender la empresa entera necesitás más de la mitad de las acciones.' };
  const oferta = ofertaCompra(p, e);
  const sucesos = venderSinVos(p, e, oferta);
  e.motivoFin = 'La vendiste desde tu holding';
  return { ok: true, mensaje: sucesos[0].texto, pasos: sucesos[0].pasos, sucesos };
}

/** Lo que ofrecería hoy un comprador (con un descuento por apurarse). */
export function ofertaCompra(p: EstadoPartida, e: Empresa): Centavos {
  const x = e.externa;
  if (!x) return 0;
  const az = crearAzar(`${p.semilla}::oferta::${e.id}::${Math.floor(p.semana / 4)}`);
  return redondear(Math.max(0, x.valor) * entre(az, 0.82, 1.02));
}

// ---------------- El mes con gerente ----------------

/** Cuánto cambia el gerente (y el rumbo que le pusiste) los objetivos de crecimiento y margen, y el ruido. */
export function ajustesGerencia(e: Empresa): { crecimiento: number; margen: number; ruido: number } {
  const g = e.gerencia;
  if (!g) return { crecimiento: 0, margen: 0, ruido: 1 };
  const h = g.gerente.habilidad / 100;
  // Si la caja se está terminando, cualquier gerente ajusta: corta gastos y frena las apuestas.
  const apretado = !!e.externa && !e.externa.biotec && e.externa.caja < e.externa.ventasAnuales * 0.05;
  const pres = (apretado ? PRESUPUESTO.chico : PRESUPUESTO[g.presupuesto]) - PRESUPUESTO.normal;
  let crecimiento = pres * (0.4 + 0.8 * h) + (h - 0.5) * 0.06;
  let margen = -pres + (h - 0.5) * 0.1;
  if (g.objetivo === 'crecer') { crecimiento += 0.02; margen -= 0.02; }
  if (g.objetivo === 'ganancias') { crecimiento -= 0.03; margen += 0.03; }
  if (apretado) margen += 0.02 + 0.04 * h;
  let ruido = { bajo: 0.6, medio: 1, alto: 1.7 }[g.riesgo];
  if (g.riesgo === 'alto') crecimiento += 0.015;
  if (g.riesgo === 'bajo') crecimiento -= 0.02;
  if (g.gerente.estilo === 'agresivo') { crecimiento += 0.01; ruido *= 1.3; }
  if (g.gerente.estilo === 'cauteloso') { crecimiento -= 0.015; ruido *= 0.75; }
  // Los primeros meses, el gerente nuevo todavía está aprendiendo.
  if (e.externa && (e.externa.historial.at(-1)?.semana ?? 0) - g.gerente.desde < 13) crecimiento -= 0.02;
  return { crecimiento, margen, ruido };
}

export function mesHolding(p: EstadoPartida, e: Empresa, finDeTrimestre: boolean): Suceso[] {
  const g = e.gerencia;
  const x = e.externa;
  if (!g || !x || e.estado !== 'sinVos') return [];
  const az = p.azar.inversion;
  const moneda = monedaDe(e.pais);
  const s: Suceso[] = [];
  // El sueldo del gerente (aumenta con la inflación).
  g.gerente.sueldoAnual = redondear(g.gerente.sueldoAnual * Math.pow(1 + p.mundo.paises[e.pais].inflacionAnual, 1 / 12));
  x.caja -= redondear(g.gerente.sueldoAnual / 12);
  // Un gerente flojo a veces se equivoca feo.
  if (g.gerente.habilidad < 50 && sucede(az, (50 - g.gerente.habilidad) / 1500)) {
    const perdida = redondear(x.ventasAnuales * entre(az, 0.03, 0.08));
    x.caja -= perdida;
    s.push({ tipo: 'alerta', titulo: `${e.nombre}: un error de ${g.gerente.nombre}`, texto: `Un mal contrato le costó a la empresa ${formatoMoneda(perdida, moneda)}. Quizás convenga un gerente mejor.`, frena: false });
  }
  // Se le termina la caja y pierde plata: te avisan (podés poner plata o venderla antes de que quiebre).
  if (!x.biotec && x.margen < 0 && x.caja > 0 && x.caja < (-x.margen * x.ventasAnuales) / 4 && (p.semana - g.inicio.semana) % 13 < 5) {
    s.push({ tipo: 'alerta', titulo: `A ${e.nombre} le queda caja para pocos meses`, texto: `Pierde plata y le quedan ${formatoMoneda(x.caja, moneda)}. Si se termina, quiebra. Desde Holding podés poner plata vos, cambiarle el rumbo o venderla.`, frena: true });
  }
  if (!finDeTrimestre) return s;
  // Renuncia: más si le es poco leal, si la empresa va mal o si es muy bueno (lo buscan otros).
  const mal = x.margen < -0.1 && x.crecimiento < 0.05;
  const probRenuncia = (g.gerente.lealtad < 50 ? 0.05 : 0.015) + (mal ? 0.04 : 0) + (g.gerente.habilidad > 85 ? 0.02 : 0);
  if (sucede(az, probRenuncia)) {
    const nuevo = candidatosGerente(p, e)[1];
    s.push({ tipo: 'alerta', titulo: `${g.gerente.nombre} renunció a ${e.nombre}`, texto: `${mal ? 'Las cosas no venían bien y se fue.' : 'Se lo llevó otra empresa.'} Mientras tanto queda ${nuevo.nombre} (habilidad ${nuevo.habilidad}). Podés cambiarlo desde Holding.`, frena: false });
    g.gerente = { ...nuevo, desde: p.semana };
    g.inicio = { semana: p.semana, ventasAnuales: x.ventasAnuales, valor: x.valor };
    x.crecimiento -= 0.03;
  } else if (mal && p.semana - g.gerente.desde > 26) {
    s.push({ tipo: 'empresa', titulo: `${e.nombre} va mal`, texto: `Pierde plata y casi no crece. ${g.gerente.nombre} pide paciencia. Podés cambiar el rumbo (menos presupuesto, menos riesgo) o al gerente.`, frena: false });
  }
  // Dividendos: lo que sobra por encima de una reserva (un cuarto de las ventas del año), según lo que pediste repartir.
  if (g.reparto > 0 && !x.biotec) {
    const sobra = x.caja - redondear(x.ventasAnuales * 0.25);
    if (sobra > 0) {
      const total = redondear(sobra * g.reparto);
      const parte = parteAcciones(e);
      const tuyo = redondear(total * parte);
      x.caja -= total;
      g.dividendosCobrados += tuyo;
      const impuesto = redondear(tuyo * PAISES[e.pais].impuestos.dividendos);
      const neto = aMonedaFundador(p, e.pais, tuyo - impuesto);
      p.fundador.caja += neto;
      p.fundador.mes.dividendosNetos += neto;
      p.fundador.ingresosAcumulados += neto;
      if (tuyo > 0) s.push({ tipo: 'empresa', titulo: `${e.nombre} repartió dividendos`, texto: `Repartió ${formatoMoneda(total, moneda)}; a vos te tocan ${formatoMoneda(tuyo, moneda)} (${formatoPorcentaje(parte, 0)} de las acciones). Después del impuesto (${formatoPorcentaje(PAISES[e.pais].impuestos.dividendos, 0)}) entran a tu bolsillo.`, frena: false });
    }
  }
  return s;
}

/** Las empresas de tu holding (las que delegaste y siguen vivas). */
export function empresasHolding(p: EstadoPartida): Empresa[] {
  return p.empresas.filter((e) => e.estado === 'sinVos' && e.gerencia);
}
