// Épocas e historia económica: el estado del mundo en el año en que empezás y, si elegiste "historia
// aproximada", la economía que sigue lo que pasó de verdad (inflación, dólar, tasas, recesiones, cambios
// de moneda y hitos) hasta llegar al presente. Desde ahí, la economía sigue sola, aleatoria con semilla.

import { ANIO_PRESENTE, HISTORIA, PRECIOS_US, type AnioHistorico, type RecesionHistorica } from '../../datos/epocas';
import { PAISES } from '../../datos/paises';
import type { PaisId } from '../../datos/tipos';
import type { Fecha } from '../nucleo/calendario';
import type { EstadoMundo, FaseCiclo, Suceso } from '../tipos';

/** Mes absoluto (año × 12 + mes) para comparar fechas. */
function mesAbs(anio: number, mes: number): number {
  return anio * 12 + mes;
}

/** Datos del año (o del más cercano que haya). */
export function anioHistorico(pais: PaisId, anio: number): AnioHistorico {
  const a = HISTORIA[pais].anios;
  return a.find((x) => x.anio === anio) ?? (anio < a[0].anio ? a[0] : a[a.length - 1]);
}

/** Índice de precios de EE. UU. de un año (2026 = 1). */
export function preciosUS(anio: number): number {
  return PRECIOS_US[anio] ?? (anio < 1980 ? PRECIOS_US[1980] : 1);
}

/** Cuántas unidades de la moneda de 1980 vale una unidad de la moneda vigente al final del mes `t`. */
function escalaHistorica(pais: PaisId, t: number): number {
  let e = 1;
  for (const c of HISTORIA[pais].cambiosDeMoneda ?? []) if (mesAbs(c.anio, c.mes) <= t) e *= c.factor;
  return e;
}

/** Dólar histórico al final del mes `t`, en la moneda vigente ese mes. Sin datos, null. */
export function dolarHistorico(pais: PaisId, t: number): number | null {
  const puntos = HISTORIA[pais].dolar;
  if (!puntos?.length) return null;
  const xs = puntos.map((x) => ({ t: mesAbs(x.anio, x.mes), v: Math.log(x.valor * escalaHistorica(pais, mesAbs(x.anio, x.mes))) }));
  let v: number;
  if (t <= xs[0].t) v = xs[0].v;
  else if (t >= xs[xs.length - 1].t) v = xs[xs.length - 1].v;
  else {
    let i = 0;
    while (xs[i + 1].t < t) i++;
    const a = xs[i];
    const b = xs[i + 1];
    v = a.v + ((b.v - a.v) * (t - a.t)) / Math.max(1, b.t - a.t);
  }
  return Math.exp(v) / escalaHistorica(pais, t);
}

/** Nombre de la moneda vigente en un año (para los textos). */
export function nombreMonedaEn(pais: PaisId, anio: number): string {
  const m = HISTORIA[pais].monedaEn;
  let nombre = m[0].nombre;
  for (const x of m) if (anio >= x.desde) nombre = x.nombre;
  return nombre;
}

/** Tasa de interés anual "nominal" (la que se divide por 12 para el interés de un mes) para una inflación y una tasa real dadas. */
export function tasaNominal(inflacion: number, real: number): number {
  return 12 * (Math.pow(1 + inflacion + real, 1 / 12) - 1);
}

const TASA_REAL_AR = 0.08;

/**
 * Pone al mundo en el año `anio`: precios, dólar, inflación, tasas y clima de inversión de ese momento.
 * Los montos de los datos (de 2026) se llevan a esa época con el índice de precios.
 */
/** Dólar al empezar en `anio` (el de fines del año anterior), en la moneda de ese momento. */
export function dolarInicial(pais: PaisId, anio: number): number {
  if (anio >= ANIO_PRESENTE) return PAISES[pais].tipoDeCambio;
  return pais === 'US' ? 1 : dolarHistorico(pais, mesAbs(anio, 0) - 1) ?? PAISES[pais].tipoDeCambio;
}

/**
 * Índice de precios al empezar en `anio` (2026 = 1). Precio local de algo que en 2026 valía X dólares =
 * X × nivel de precios del país × qué tan caro estaba en dólares × precios de EE. UU. de ese año × dólar de ese año.
 */
export function indiceInicialEpoca(pais: PaisId, anio: number): number {
  if (anio >= ANIO_PRESENTE) return 1;
  const pus = preciosUS(anio);
  if (pais === 'US') return pus;
  const caro = HISTORIA[pais].caroEnDolares[anio] ?? 1;
  return (caro * pus * dolarInicial(pais, anio)) / PAISES[pais].tipoDeCambio;
}

export function aplicarEpoca(mundo: EstadoMundo, anio: number, historia: boolean): void {
  if (anio >= ANIO_PRESENTE) return;
  for (const id of Object.keys(mundo.paises) as PaisId[]) {
    const ep = mundo.paises[id];
    const d = PAISES[id];
    const datosAnio = anioHistorico(id, anio);
    ep.tipoDeCambio = dolarInicial(id, anio);
    ep.indicePrecios = indiceInicialEpoca(id, anio);
    ep.indiceInicio = ep.indicePrecios;
    ep.inflacionAnual = datosAnio.inflacion;
    ep.tasaBase = id === 'US' ? datosAnio.tasa ?? d.tasaBase : tasaNominal(datosAnio.inflacion, TASA_REAL_AR);
    ep.nombreMoneda = nombreMonedaEn(id, anio);
  }
  mundo.humorSoftware = anioHistorico('US', anio).humorTecnologia ?? 1;
  if (historia) mundo.historia = { hasta: ANIO_PRESENTE };
}

/** ¿La economía todavía sigue la historia en esta fecha? */
export function siguiendoHistoria(mundo: EstadoMundo, f: Fecha): boolean {
  return !!mundo.historia && f.anio <= mundo.historia.hasta;
}

/** Fase del ciclo según las recesiones fechadas, y qué tan fuerte es. */
export function faseHistorica(pais: PaisId, anio: number, mes: number): { fase: FaseCiclo; fuerza: number; recesion?: RecesionHistorica } {
  const t = mesAbs(anio, mes);
  for (const r of HISTORIA[pais].recesiones) {
    const a = mesAbs(r.desde.anio, r.desde.mes);
    const b = mesAbs(r.hasta.anio, r.hasta.mes);
    if (t >= a && t <= b) return { fase: 'recesion', fuerza: r.fuerza, recesion: r };
  }
  for (const r of HISTORIA[pais].recesiones) {
    const a = mesAbs(r.desde.anio, r.desde.mes);
    const b = mesAbs(r.hasta.anio, r.hasta.mes);
    if (t > b && t <= b + 12) return { fase: 'recuperacion', fuerza: 1 };
    if (t >= a - 6 && t < a) return { fase: 'enfriamiento', fuerza: 1 };
  }
  return { fase: 'crecimiento', fuerza: 1 };
}

/** Clima de inversión en tecnología de EE. UU. en un mes (sube o baja parejo entre un año y el siguiente). */
export function humorTecnologiaHistorico(anio: number, mes: number): number {
  const a = anioHistorico('US', anio).humorTecnologia ?? 1;
  const b = anioHistorico('US', anio + 1).humorTecnologia ?? a;
  return a + ((b - a) * mes) / 12;
}

/** Tasa base histórica de EE. UU. en un mes. */
function tasaUSHistorica(anio: number, mes: number): number {
  const a = anioHistorico('US', anio).tasa ?? 0.04;
  const b = anioHistorico('US', anio + 1).tasa ?? a;
  return a + ((b - a) * mes) / 12;
}

/**
 * Cierre de mes con la historia: inflación, tasas y dólar de ese momento. Devuelve false si el país no
 * tiene historia para esa fecha (sigue la economía aleatoria).
 */
export function cierreMensualHistorico(mundo: EstadoMundo, id: PaisId, f: Fecha): boolean {
  const ep = mundo.paises[id];
  const datosAnio = anioHistorico(id, f.anio);
  ep.inflacionAnual = datosAnio.inflacion;
  ep.indicePrecios *= Math.pow(1 + ep.inflacionAnual, 1 / 12);
  if (id === 'US') ep.tasaBase = tasaUSHistorica(f.anio, f.mes);
  else {
    ep.tasaBase = tasaNominal(ep.inflacionAnual, TASA_REAL_AR);
    const tc = dolarHistorico(id, mesAbs(f.anio, f.mes));
    if (tc) ep.tipoDeCambio = tc;
  }
  return true;
}

/** Hitos históricos de este mes (salen en el diario la primera semana del mes). */
export function hitosDelMes(mundo: EstadoMundo, f: Fecha): Suceso[] {
  const sucesos: Suceso[] = [];
  for (const id of Object.keys(mundo.paises) as PaisId[]) {
    for (const h of HISTORIA[id].hitos) {
      if (h.anio !== f.anio || h.mes !== f.mes) continue;
      const ep = mundo.paises[id];
      if (h.humor) ep.humorInversor = Math.max(0.4, Math.min(1.8, ep.humorInversor + h.humor));
      sucesos.push({ tipo: 'mundo', titulo: h.titulo, texto: h.texto, frena: false });
    }
  }
  return sucesos;
}

/** Cambio de moneda histórico que empieza el mes que viene (se aplica al cerrar este). */
export function cambioMonedaHistorico(pais: PaisId, f: Fecha): { factor: number; nombre: string } | null {
  const siguiente = mesAbs(f.anio, f.mes) + 1;
  const c = (HISTORIA[pais].cambiosDeMoneda ?? []).find((x) => mesAbs(x.anio, x.mes) === siguiente);
  return c ? { factor: c.factor, nombre: c.nombre } : null;
}
