// Tabla de accionistas de la Fase 2: acciones ordinarias y preferidas por serie, SAFE y notas
// convertibles, ronda con precio (con conversión de los SAFE, ampliación del pool y protección
// antidilución), venta de acciones del fundador (secundaria), vesting del fundador y votos.
//
// Las cuentas siguen las de la vida real con acciones enteras. La función `calcularRonda` no
// modifica nada: sirve para mostrar "cómo queda la tabla" antes de firmar y para los tests.

import { INVERSORES } from '../../datos/inversores';
import { PAISES } from '../../datos/paises';
import { PROGRAMAS } from '../../datos/programas';
import { ETAPAS } from '../../datos/rondas';
import { mover, registrar } from '../contabilidad/libro';
import { monedaDe, nuevoId } from '../contexto';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { ACCIONES_INICIALES, totalAcciones } from '../empresa/accionistas';
import type { Accionista, Convertible, Empresa, EstadoFinanciamiento, EstadoPartida, Ronda, Serie, TermSheet } from '../tipos';

export const ORDINARIAS = 'ordinarias';

export function crearFinanciamiento(p: EstadoPartida, nombreFundador: string): EstadoFinanciamiento {
  return {
    prestamos: [],
    accionistas: [{ id: nuevoId(p, 'acc'), nombre: nombreFundador, tipo: 'fundador', acciones: ACCIONES_INICIALES, aportado: 0, clase: ORDINARIAS }],
    rondas: [],
    cuotasPagadas: 0,
    atrasos: 0,
    ultimoRechazo: -999,
    ...extrasFase2(),
  };
}

/** Campos que agregó la Fase 2 (también los usa la migración de partidas viejas). */
export function extrasFase2(): Pick<
  EstadoFinanciamiento,
  'series' | 'convertibles' | 'proceso' | 'termSheets' | 'directorio' | 'vestingFundador' | 'marca' | 'historialInversores' | 'impulsoHasta' | 'postulaciones' | 'rondaFallida' | 'campania'
> {
  return {
    series: [],
    convertibles: [],
    proceso: null,
    termSheets: [],
    directorio: { directores: [], confianza: 70, ultimaReunion: 0, plan: null, advertencias: 0, actas: [] },
    vestingFundador: null,
    marca: null,
    historialInversores: {},
    impulsoHasta: -1,
    postulaciones: [],
    rondaFallida: -999,
    campania: null,
  };
}

export function claseDe(a: Accionista): string {
  return a.clase ?? ORDINARIAS;
}

export function nombreInversor(id: string): string {
  return INVERSORES.find((x) => x.id === id)?.nombre ?? PROGRAMAS.find((x) => x.id === id)?.nombre ?? id;
}

export function accionesDeSerie(e: Empresa, serieId: string): number {
  return e.financiamiento.accionistas.filter((a) => claseDe(a) === serieId).reduce((s, a) => s + a.acciones, 0);
}

/** Precio efectivo de una serie hoy (baja si recibió acciones por antidilución). */
export function precioEfectivo(e: Empresa, s: Serie): number {
  const n = accionesDeSerie(e, s.id);
  return n > 0 ? s.monto / n : s.precioOriginal;
}

// ---------------- Ronda con precio ----------------

export interface ParamsRonda {
  etapa: Serie['etapa'];
  nombreSerie: string;
  preMoney: Centavos;
  /** Plata nueva, por inversor (el líder, los que acompañan y los que ejercen pro-rata). */
  aportes: { nombre: string; inversorId?: string; monto: Centavos; tipo?: Accionista['tipo'] }[];
  /** Pool de opciones sin asignar que tiene que quedar después de la ronda (fracción). */
  pool: number;
  preferencia: number;
  participativa: boolean;
  antidilucion: Serie['antidilucion'];
  vetos: boolean;
  senior: boolean;
  /** Acciones del fundador que compran los inversores (plata para el fundador). */
  secundaria: Centavos;
  /** Si convierten los SAFE y notas pendientes (siempre en una ronda con precio). */
  convertir: boolean;
  /** El pool nuevo se crea después de la plata: diluye también a los inversores nuevos. */
  poolDespues?: boolean;
  proRata?: boolean;
  dragAlong?: boolean;
  inversorLider?: string;
}

export interface CalculoRonda {
  precio: number;
  totalAntes: number;
  poolNuevas: number;
  conversiones: { id: string; nombre: string; inversorId: string; monto: Centavos; acciones: number; precio: number; por: 'tope' | 'descuento' | 'precio' }[];
  antidilucion: { serieId: string; nombre: string; extra: number; precioAntes: number; precioDespues: number }[];
  nuevas: { nombre: string; inversorId?: string; tipo: Accionista['tipo']; monto: Centavos; acciones: number }[];
  secundaria: { acciones: number; monto: Centavos };
  totalDespues: number;
  postMoney: Centavos;
  montoTotal: Centavos;
  fundadorAntes: number;
  fundadorDespues: number;
  bajaValuacion: boolean;
  pasos: string[];
}

function interesDevengado(c: Convertible): Centavos {
  return c.monto + c.interesAcumulado;
}

/**
 * Calcula una ronda con precio sin tocar nada. El precio por acción sale de la valuación antes
 * de la plata dividida por las acciones "antes de la ronda", que incluyen la ampliación del
 * pool, los SAFE que convierten y las acciones de antidilución: por eso los inversores nuevos
 * no se diluyen con nada de eso y los de antes sí.
 */
export function calcularRonda(e: Empresa, prm: ParamsRonda): CalculoRonda {
  const moneda = monedaDe(e.pais);
  const pasos: string[] = [];
  const F = totalAcciones(e);
  const poolActual = e.financiamiento.accionistas.filter((a) => a.tipo === 'pool').reduce((s, a) => s + a.acciones, 0);
  const V = Math.max(1, prm.preMoney);
  const M = prm.aportes.reduce((s, a) => s + Math.max(0, a.monto), 0);
  const k = M / V;
  const q = Math.max(0, Math.min(0.3, prm.pool));
  const convs = prm.convertir ? e.financiamiento.convertibles : [];
  const protegidas = e.financiamiento.series.filter((s) => s.antidilucion !== 'ninguna');

  // Punto fijo: S (acciones de los convertibles), D (antidilución) y X (pool) dependen del precio.
  let S = 0;
  let D = 0;
  let X = 0;
  let P = V / F;
  let porConv: { acciones: number; precio: number; por: 'tope' | 'descuento' | 'precio' }[] = [];
  let porSerie: { extra: number; antes: number; despues: number }[] = [];
  const despues = !!prm.poolDespues;
  for (let it = 0; it < 200; it++) {
    const Npre = F + (despues ? 0 : X) + S + D;
    P = V / Npre;
    // SAFE post-money: el tope se divide por la capitalización antes de la ronda (sin el pool nuevo).
    const capConv = F + S + D;
    porConv = convs.map((c) => {
      const A = interesDevengado(c);
      const precioTope = c.tope && c.tope > 0 ? c.tope / capConv : Infinity;
      const precioDesc = P * (1 - c.descuento);
      const pr = Math.min(precioTope, precioDesc, P);
      const por: 'tope' | 'descuento' | 'precio' = pr === precioTope ? 'tope' : pr === precioDesc && c.descuento > 0 ? 'descuento' : 'precio';
      return { acciones: A / pr, precio: pr, por };
    });
    const S2 = porConv.reduce((s, c) => s + c.acciones, 0);
    // Antidilución: si el precio nuevo es menor al de una serie protegida, esa serie recibe acciones extra.
    porSerie = protegidas.map((s) => {
      const n = accionesDeSerie(e, s.id);
      const cp1 = n > 0 ? s.monto / n : s.precioOriginal;
      if (P >= cp1 || n <= 0) return { extra: 0, antes: cp1, despues: cp1 };
      let cp2: number;
      if (s.antidilucion === 'total') cp2 = P;
      else {
        // Promedio ponderado amplio: CP2 = CP1 × (A + B) / (A + C)
        const A = F;
        const B = M / cp1;
        const C = M / P;
        cp2 = (cp1 * (A + B)) / (A + C);
      }
      return { extra: n * (cp1 / cp2 - 1), antes: cp1, despues: cp2 };
    });
    const D2 = porSerie.reduce((s, x) => s + x.extra, 0);
    const X2 = despues ? 0 : Math.max(0, (q * (F + S2 + D2) * (1 + k) - poolActual) / (1 - q * (1 + k)));
    if (Math.abs(S2 - S) < 0.01 && Math.abs(D2 - D) < 0.01 && Math.abs(X2 - X) < 0.01) {
      S = S2;
      D = D2;
      X = X2;
      break;
    }
    S = S2;
    D = D2;
    X = X2;
  }
  // Acciones enteras.
  let poolNuevas = Math.max(0, Math.round(X));
  const conversiones = convs.map((c, i) => ({
    id: c.id,
    nombre: c.nombre,
    inversorId: c.inversorId,
    monto: interesDevengado(c),
    acciones: Math.max(0, Math.round(porConv[i].acciones)),
    precio: porConv[i].precio,
    por: porConv[i].por,
  }));
  const anti = protegidas.map((s, i) => ({ serieId: s.id, nombre: s.nombre, extra: Math.max(0, Math.round(porSerie[i].extra)), precioAntes: porSerie[i].antes, precioDespues: porSerie[i].despues }));
  const Npre = F + poolNuevas + conversiones.reduce((s, c) => s + c.acciones, 0) + anti.reduce((s, a) => s + a.extra, 0);
  P = V / Npre;
  const nuevas = prm.aportes
    .filter((a) => a.monto > 0)
    .map((a) => ({ nombre: a.nombre, inversorId: a.inversorId, tipo: a.tipo ?? ('inversor' as const), monto: a.monto, acciones: Math.max(1, Math.round(a.monto / P)) }));
  let totalDespues = Npre + nuevas.reduce((s, n) => s + n.acciones, 0);
  if (despues) {
    // Pool después de la plata: se emite al final y diluye a todos, inversores nuevos incluidos.
    poolNuevas = Math.max(0, Math.round((q * totalDespues - poolActual) / (1 - q)));
    totalDespues += poolNuevas;
  }
  const fundador = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  const accFund = fundador?.acciones ?? 0;
  const secAcciones = prm.secundaria > 0 ? Math.min(Math.floor(accFund * 0.5), Math.round(prm.secundaria / P)) : 0;
  const secMonto = redondear(secAcciones * P);
  const bajaValuacion = e.financiamiento.marca != null && V + 0.5 < e.financiamiento.marca.postMoney;

  pasos.push(`Valuación antes de la plata (pre-money): ${formatoMoneda(V, moneda)}. Plata nueva: ${formatoMoneda(M, moneda)}. Después (post-money): ${formatoMoneda(V + M, moneda)}.`);
  pasos.push(`Acciones antes de la ronda: ${formatoNumero(F)} (incluye el pool de opciones y las opciones ya dadas).`);
  if (poolNuevas > 0 && !despues) pasos.push(`Se amplía el pool de opciones con ${formatoNumero(poolNuevas)} acciones para que quede en ${formatoPorcentaje(q, 0)} después de la ronda. Se crea antes de la plata: diluye solo a los que ya estaban.`);
  for (const c of conversiones) {
    pasos.push(
      `${c.nombre} convierte ${formatoMoneda(c.monto, moneda)} a ${formatoMoneda(Math.round(c.precio * 100) / 100, moneda)} por acción (${c.por === 'tope' ? 'por el tope de valuación' : c.por === 'descuento' ? 'con su descuento' : 'al precio de la ronda'}): ${formatoNumero(c.acciones)} acciones.`,
    );
  }
  for (const a of anti) {
    if (a.extra > 0) pasos.push(`Protección antidilución de ${a.nombre}: su precio baja de ${formatoMoneda(a.precioAntes, moneda)} a ${formatoMoneda(a.precioDespues, moneda)} por acción y recibe ${formatoNumero(a.extra)} acciones extra (las pagan los demás).`);
  }
  pasos.push(`Precio por acción = pre-money ÷ acciones antes de la ronda = ${formatoMoneda(V, moneda)} ÷ ${formatoNumero(Npre)} = ${formatoMoneda(Math.round(P * 100) / 100, moneda)}.`);
  for (const n of nuevas) pasos.push(`${n.nombre} pone ${formatoMoneda(n.monto, moneda)} y recibe ${formatoNumero(n.acciones)} acciones.`);
  if (poolNuevas > 0 && despues) pasos.push(`Después de la plata se amplía el pool de opciones con ${formatoNumero(poolNuevas)} acciones para que quede en ${formatoPorcentaje(q, 0)}: diluye a todos, también a los inversores nuevos.`);
  if (secAcciones > 0) pasos.push(`Además te compran ${formatoNumero(secAcciones)} acciones tuyas por ${formatoMoneda(secMonto, moneda)} (venta secundaria: la plata va a tu bolsillo, no a la empresa).`);
  const fundadorAntes = F > 0 ? accFund / F : 0;
  const fundadorDespues = totalDespues > 0 ? (accFund - secAcciones) / totalDespues : 0;
  pasos.push(`Tu parte pasa de ${formatoPorcentaje(fundadorAntes, 1)} a ${formatoPorcentaje(fundadorDespues, 1)}.`);
  return {
    precio: P,
    totalAntes: F,
    poolNuevas,
    conversiones,
    antidilucion: anti,
    nuevas,
    secundaria: { acciones: secAcciones, monto: secMonto },
    totalDespues,
    postMoney: V + M,
    montoTotal: M,
    fundadorAntes,
    fundadorDespues,
    bajaValuacion,
    pasos,
  };
}

export function agregarTenencia(p: EstadoPartida, e: Empresa, fila: Omit<Accionista, 'id'>): void {
  const existente = e.financiamiento.accionistas.find((a) => a.nombre === fila.nombre && claseDe(a) === (fila.clase ?? ORDINARIAS) && a.tipo === fila.tipo);
  if (existente) {
    existente.acciones += fila.acciones;
    existente.aportado += fila.aportado;
    return;
  }
  e.financiamiento.accionistas.push({ id: nuevoId(p, 'acc'), ...fila });
}

/** Aplica una ronda con precio ya calculada: emite acciones, crea la serie, convierte y registra la plata. */
export function aplicarRonda(p: EstadoPartida, e: Empresa, prm: ParamsRonda, c: CalculoRonda): Ronda {
  const fin = e.financiamiento;
  const moneda = monedaDe(e.pais);
  // Pool.
  if (c.poolNuevas > 0) {
    let pool = fin.accionistas.find((a) => a.tipo === 'pool');
    if (!pool) {
      pool = { id: nuevoId(p, 'acc'), nombre: 'Pool de opciones (sin asignar)', tipo: 'pool', acciones: 0, aportado: 0, clase: ORDINARIAS };
      fin.accionistas.push(pool);
    }
    pool.acciones += c.poolNuevas;
  }
  // Antidilución: acciones extra a cada tenedor de la serie, en proporción.
  for (const a of c.antidilucion) {
    if (a.extra <= 0) continue;
    const tenedores = fin.accionistas.filter((x) => claseDe(x) === a.serieId);
    const total = tenedores.reduce((s, x) => s + x.acciones, 0);
    let dado = 0;
    tenedores.forEach((x, i) => {
      const n = i === tenedores.length - 1 ? a.extra - dado : Math.floor((a.extra * x.acciones) / total);
      x.acciones += n;
      dado += n;
    });
  }
  // Serie nueva.
  const maxSen = fin.series.reduce((m, s) => Math.max(m, s.senioridad), 1);
  const serie: Serie = {
    id: `serie${fin.series.length + 1}-${prm.etapa}`,
    nombre: prm.nombreSerie,
    etapa: prm.etapa,
    semana: p.semana,
    precioOriginal: c.precio,
    monto: c.montoTotal + c.conversiones.reduce((s, x) => s + x.monto, 0),
    preferencia: prm.preferencia,
    participativa: prm.participativa,
    topeParticipacion: prm.participativa ? 3 : null,
    antidilucion: prm.antidilucion,
    senioridad: prm.senior ? maxSen + 1 : maxSen,
    vetos: prm.vetos,
    proRata: !!prm.proRata,
    dragAlong: !!prm.dragAlong,
    ...(prm.inversorLider ? { inversorLider: prm.inversorLider } : {}),
  };
  fin.series.push(serie);
  // Convertibles → acciones de la serie nueva.
  for (const cv of c.conversiones) {
    const orig = fin.convertibles.find((x) => x.id === cv.id);
    agregarTenencia(p, e, { nombre: cv.nombre, tipo: 'inversor', acciones: cv.acciones, aportado: orig ? orig.monto : cv.monto, clase: serie.id, inversorId: cv.inversorId });
    if (orig?.tipo === 'nota') {
      // La deuda de la nota (capital + intereses) pasa a ser capital.
      const saldo = Math.min(cv.monto, -e.libro.saldos.notasConvertibles);
      if (saldo > 0) mover(e.libro, p.semana, `Conversión de la nota de ${cv.nombre} en acciones`, 'notasConvertibles', 'capital', saldo, 'financiacion');
    }
  }
  if (c.conversiones.length > 0) fin.convertibles = fin.convertibles.filter((x) => !c.conversiones.some((cv) => cv.id === x.id));
  // Plata nueva.
  for (const n of c.nuevas) {
    agregarTenencia(p, e, { nombre: n.nombre, tipo: n.tipo, acciones: n.acciones, aportado: n.monto, clase: serie.id, inversorId: n.inversorId });
    mover(e.libro, p.semana, `${prm.nombreSerie}: aporte de ${n.nombre}`, 'caja', 'capital', n.monto, 'financiacion');
  }
  // Secundaria: el fundador vende acciones ordinarias al líder.
  if (c.secundaria.acciones > 0) venderSecundaria(p, e, c.nuevas[0]?.nombre ?? 'Inversor', c.nuevas[0]?.inversorId, c.secundaria.acciones, c.secundaria.monto);
  fin.marca = { postMoney: c.postMoney, semana: p.semana, etapa: prm.nombreSerie };
  const ronda: Ronda = {
    id: nuevoId(p, 'r'),
    tipo: 'ronda',
    semana: p.semana,
    monto: c.montoTotal,
    accionesNuevas: c.nuevas.reduce((s, n) => s + n.acciones, 0) + c.conversiones.reduce((s, x) => s + x.acciones, 0) + c.poolNuevas,
    precioPorAccion: c.precio,
    preMoney: prm.preMoney,
    postMoney: c.postMoney,
    detalle: `${prm.nombreSerie}: ${formatoMoneda(c.montoTotal, moneda)} a una valuación de ${formatoMoneda(prm.preMoney, moneda)} antes de la plata${c.bajaValuacion ? ' (a menor valuación que la anterior)' : ''}.`,
    etapa: prm.etapa,
    inversores: c.nuevas.map((n) => n.nombre),
    pasos: c.pasos,
  };
  fin.rondas.push(ronda);
  return ronda;
}

/** El fundador vende acciones ordinarias a un inversor. Paga impuesto a la ganancia de capital. */
export function venderSecundaria(p: EstadoPartida, e: Empresa, comprador: string, inversorId: string | undefined, acciones: number, monto: Centavos): Centavos {
  const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  if (!f || acciones <= 0 || acciones > f.acciones) return 0;
  const costo = f.acciones > 0 ? redondear((f.aportado * acciones) / f.acciones) : 0;
  f.acciones -= acciones;
  f.aportado -= costo;
  agregarTenencia(p, e, { nombre: comprador, tipo: 'inversor', acciones, aportado: monto, clase: ORDINARIAS, inversorId });
  // Si había vesting, lo vendido sale primero de lo ya ganado.
  const tasa = PAISES[e.pais].impuestos.gananciasCapital;
  const impuesto = redondear(Math.max(0, monto - costo) * tasa);
  const neto = monto - impuesto;
  // (en la moneda de la empresa; a tu bolsillo, en la tuya)
  const netoTuyo = redondear((neto * p.mundo.paises[p.fundador.pais].tipoDeCambio) / p.mundo.paises[e.pais].tipoDeCambio);
  p.fundador.caja += netoTuyo;
  p.fundador.mes.otros += netoTuyo;
  p.fundador.ingresosAcumulados += netoTuyo;
  e.financiamiento.rondas.push({
    id: nuevoId(p, 'r'),
    tipo: 'secundaria',
    semana: p.semana,
    monto,
    accionesNuevas: 0,
    precioPorAccion: monto / acciones,
    preMoney: 0,
    postMoney: 0,
    detalle: `Vendiste ${formatoNumero(acciones)} acciones a ${comprador} por ${formatoMoneda(monto, monedaDe(e.pais))} (te quedan ${formatoMoneda(neto, monedaDe(e.pais))} después de impuestos).`,
  });
  return neto;
}

// ---------------- SAFE y notas ----------------

/** Condiciones de un SAFE o una nota (las de un term sheet, o las de una aceleradora o un puente). */
export type CondicionesConvertible = Pick<TermSheet, 'instrumento' | 'preMoney' | 'monto' | 'descuento' | 'tasaAnual' | 'etapa'> & { sinTope?: boolean };

/** Emite un SAFE o una nota convertible: entra la plata y queda pendiente de convertir. */
export function emitirConvertible(p: EstadoPartida, e: Empresa, ts: CondicionesConvertible, nombre: string, inversorId: string, monto: Centavos): Convertible {
  const moneda = monedaDe(e.pais);
  const tope = ts.sinTope ? null : ts.preMoney + ts.monto;
  const c: Convertible = {
    id: nuevoId(p, 'cv'),
    tipo: ts.instrumento === 'nota' ? 'nota' : 'safe',
    inversorId,
    nombre,
    monto,
    interesAcumulado: 0,
    tasaAnual: ts.instrumento === 'nota' ? ts.tasaAnual : 0,
    tope,
    descuento: ts.descuento,
    semana: p.semana,
    vence: ts.instrumento === 'nota' ? p.semana + 104 : null,
  };
  e.financiamiento.convertibles.push(c);
  if (c.tipo === 'nota') mover(e.libro, p.semana, `Nota convertible de ${nombre}`, 'caja', 'notasConvertibles', monto, 'financiacion');
  else mover(e.libro, p.semana, `SAFE de ${nombre}`, 'caja', 'capital', monto, 'financiacion');
  e.financiamiento.rondas.push({
    id: nuevoId(p, 'r'),
    tipo: c.tipo,
    semana: p.semana,
    monto,
    accionesNuevas: 0,
    precioPorAccion: 0,
    preMoney: tope != null ? ts.preMoney : 0,
    postMoney: tope ?? 0,
    detalle: `${c.tipo === 'nota' ? 'Nota convertible' : 'SAFE'} de ${nombre}: ${formatoMoneda(monto, moneda)}${tope != null ? ` con tope de ${formatoMoneda(tope, moneda)}` : ' sin tope'}${c.descuento > 0 ? ` y ${formatoPorcentaje(c.descuento, 0)} de descuento` : ''}${c.tipo === 'nota' ? ` e interés del ${formatoPorcentaje(c.tasaAnual, 0)} anual` : ''}. Se convierte en acciones en la próxima ronda con precio.`,
    etapa: ts.etapa,
    inversores: [nombre],
  });
  return c;
}

/** Intereses de las notas convertibles (se devengan cada mes y se suman a la deuda). */
export function devengarNotas(p: EstadoPartida, e: Empresa): void {
  for (const c of e.financiamiento.convertibles) {
    if (c.tipo !== 'nota' || c.tasaAnual <= 0) continue;
    const i = redondear(((c.monto + c.interesAcumulado) * c.tasaAnual) / 12);
    if (i <= 0) continue;
    c.interesAcumulado += i;
    mover(e.libro, p.semana, `Intereses de la nota de ${c.nombre}`, 'intereses', 'notasConvertibles', i);
    if (c.vence != null && p.semana >= c.vence) c.vence = p.semana + 52; // se extiende un año (lo habitual)
  }
}

/** Parte "totalmente diluida" que quedaría para los SAFE si convirtieran a su tope (aproximado, para mostrar). */
export function fraccionConvertibles(e: Empresa): number {
  let f = 0;
  for (const c of e.financiamiento.convertibles) if (c.tope && c.tope > 0) f += interesDevengado(c) / c.tope;
  return Math.min(0.9, f);
}

// ---------------- Vesting del fundador ----------------

/** Al firmar una ronda con vesting del fundador: lo trabajado cuenta, el resto se gana en el tiempo. */
export function iniciarVestingFundador(p: EstadoPartida, e: Empresa): string {
  if (e.financiamiento.vestingFundador) return '';
  const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  if (!f) return '';
  const antig = p.semana - e.semanaFundacion;
  const ganado = Math.min(1, Math.max(0.25, antig / 208));
  const sujetas = Math.floor(f.acciones * (1 - ganado));
  if (sujetas <= 0) return '';
  e.financiamiento.vestingFundador = { acciones: sujetas, desde: p.semana, semanas: Math.max(52, Math.round(208 * (1 - ganado))), cliff: 0 };
  return `Vesting del fundador: ${formatoPorcentaje(ganado, 0)} de tus acciones ya son tuyas por el tiempo trabajado; el resto (${formatoNumero(sujetas)}) las vas ganando en ${Math.round(e.financiamiento.vestingFundador.semanas / 4.33)} meses. Si te vas o te echan antes, la empresa recompra lo no ganado.`;
}

export function accionesFundadorNoGanadas(p: EstadoPartida, e: Empresa): number {
  const v = e.financiamiento.vestingFundador;
  if (!v) return 0;
  const t = p.semana - v.desde;
  if (t < v.cliff) return v.acciones;
  const ganadas = Math.floor(v.acciones * Math.min(1, t / v.semanas));
  return Math.max(0, v.acciones - ganadas);
}

/** Si te vas o te echan: la empresa recompra (a valor nominal) las acciones que todavía no ganaste. */
export function recomprarNoGanadas(p: EstadoPartida, e: Empresa): number {
  const n = accionesFundadorNoGanadas(p, e);
  const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  e.financiamiento.vestingFundador = null;
  if (!f || n <= 0) return 0;
  f.acciones -= n;
  e.financiamiento.rondas.push({
    id: nuevoId(p, 'r'),
    tipo: 'recompra',
    semana: p.semana,
    monto: 0,
    accionesNuevas: -n,
    precioPorAccion: 0,
    preMoney: 0,
    postMoney: 0,
    detalle: `La empresa recompró ${formatoNumero(n)} acciones tuyas que todavía no habías ganado (vesting).`,
  });
  return n;
}

// ---------------- Votos y tabla ----------------

/** Votos por acción: las del fundador valen más si la empresa salió a bolsa con voto múltiple. */
export function pesoVoto(e: Empresa, a: Accionista): number {
  return a.tipo === 'fundador' ? (e.financiamiento.cotizacion?.votoMultiple ?? 1) : 1;
}

/** Votos de cada accionista: ordinarias y preferidas votan 1 a 1; el pool y las opciones no votan. */
export function votos(e: Empresa): { nombre: string; tipo: string; votos: number; fraccion: number }[] {
  const por = new Map<string, { nombre: string; tipo: string; votos: number }>();
  for (const a of e.financiamiento.accionistas) {
    if (a.tipo === 'pool' || a.acciones <= 0) continue;
    const k = `${a.tipo}:${a.nombre}`;
    const x = por.get(k) ?? { nombre: a.nombre, tipo: a.tipo, votos: 0 };
    x.votos += a.acciones * pesoVoto(e, a);
    por.set(k, x);
  }
  const lista = [...por.values()];
  const total = lista.reduce((s, x) => s + x.votos, 0);
  return lista.map((x) => ({ ...x, fraccion: total > 0 ? x.votos / total : 0 })).sort((a, b) => b.votos - a.votos);
}

export function votosFundador(e: Empresa): number {
  return votos(e).find((x) => x.tipo === 'fundador')?.fraccion ?? 0;
}

export interface FilaCapital {
  nombre: string;
  tipo: string;
  acciones: number;
  fraccion: number;
  votos: number;
  aportado: Centavos;
  clases: string[];
  /** Lo que cobra primero en una venta (preferencia). */
  preferencia: Centavos;
}

/** Tabla de accionistas agrupada por persona o fondo. */
export function tablaCapital(e: Empresa): FilaCapital[] {
  const total = totalAcciones(e);
  const v = votos(e);
  const filas = new Map<string, FilaCapital>();
  for (const a of e.financiamiento.accionistas) {
    if (a.acciones <= 0 && a.tipo !== 'pool') continue;
    const k = `${a.tipo}:${a.nombre}`;
    const f = filas.get(k) ?? { nombre: a.nombre, tipo: a.tipo, acciones: 0, fraccion: 0, votos: 0, aportado: 0, clases: [], preferencia: 0 };
    f.acciones += a.acciones;
    f.aportado += a.aportado;
    const cl = claseDe(a);
    const serie = e.financiamiento.series.find((s) => s.id === cl);
    const nombreClase = serie ? serie.nombre : 'Ordinarias';
    if (!f.clases.includes(nombreClase)) f.clases.push(nombreClase);
    if (serie && serie.preferencia > 0) {
      const n = accionesDeSerie(e, serie.id);
      f.preferencia += n > 0 ? redondear((serie.monto * serie.preferencia * a.acciones) / n) : 0;
    }
    filas.set(k, f);
  }
  for (const x of e.equipo.ejecutivos) {
    if (x.opciones <= 0) continue;
    filas.set(`op:${x.id}`, { nombre: `${x.nombre} (opciones)`, tipo: 'opciones', acciones: x.opciones, fraccion: 0, votos: 0, aportado: 0, clases: ['Opciones'], preferencia: 0 });
  }
  return [...filas.values()]
    .map((f) => ({ ...f, fraccion: total > 0 ? f.acciones / total : 0, votos: v.find((y) => `${y.tipo}:${y.nombre}` === `${f.tipo}:${f.nombre}`)?.fraccion ?? 0 }))
    .sort((a, b) => b.acciones - a.acciones);
}

/** Nombre de la próxima serie (Seed, Serie A, ...), contando las que ya hubo. */
export function nombreSerie(e: Empresa, etapa: Serie['etapa']): string {
  if (etapa === 'puente') return `Puente ${e.financiamiento.series.filter((s) => s.etapa === 'puente').length + 1}`;
  const base = ETAPAS[etapa].nombre.replace(' (o más)', '').replace(' (family offices)', '');
  const repetidas = e.financiamiento.series.filter((s) => s.etapa === etapa).length;
  if (etapa === 'serieD') {
    const letras = 'DEFGHIJ';
    return `Serie ${letras[Math.min(letras.length - 1, repetidas)]}`;
  }
  return repetidas > 0 ? `${base}-${repetidas + 1}` : base;
}

/** Registra aportes que no son de una ronda (aceleradora, crowdfunding) como acciones ordinarias o preferidas simples. */
export function emitirOrdinarias(p: EstadoPartida, e: Empresa, nombre: string, inversorId: string | undefined, monto: Centavos, fraccion: number, concepto: string, tipo: Ronda['tipo']): Ronda {
  const total = totalAcciones(e);
  const nuevas = Math.max(1, Math.round((total * fraccion) / (1 - fraccion)));
  agregarTenencia(p, e, { nombre, tipo: 'inversor', acciones: nuevas, aportado: monto, clase: ORDINARIAS, inversorId });
  if (monto > 0) mover(e.libro, p.semana, concepto, 'caja', 'capital', monto, 'financiacion');
  const post = fraccion > 0 ? redondear(monto / fraccion) : 0;
  const ronda: Ronda = {
    id: nuevoId(p, 'r'),
    tipo,
    semana: p.semana,
    monto,
    accionesNuevas: nuevas,
    precioPorAccion: monto / nuevas,
    preMoney: post - monto,
    postMoney: post,
    detalle: `${concepto}: ${formatoMoneda(monto, monedaDe(e.pais))} por el ${formatoPorcentaje(fraccion, 1)} (acciones ordinarias).`,
    inversores: [nombre],
  };
  e.financiamiento.rondas.push(ronda);
  return ronda;
}

/** Gasto de abogados, auditoría y viajes de una ronda. */
export function registrarGastosRonda(p: EstadoPartida, e: Empresa, monto: Centavos, concepto: string): void {
  if (monto <= 0) return;
  const pagado = Math.min(Math.max(0, e.libro.saldos.caja), monto);
  registrar(e.libro, p.semana, concepto, [
    { cuenta: 'gastosGenerales', monto },
    { cuenta: 'caja', monto: -pagado },
    { cuenta: 'cuentasPorPagar', monto: -(monto - pagado) },
  ]);
  if (monto - pagado > 0) e.tesoreria.aPagar.push({ semana: p.semana + 4, monto: monto - pagado, concepto, cuenta: 'cuentasPorPagar' });
}
