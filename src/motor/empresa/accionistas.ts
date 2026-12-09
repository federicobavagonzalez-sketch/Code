// Tabla de accionistas (cap table), ronda de amigos y familia, aportes del fundador y pool
// de opciones. La dilución se calcula con acciones enteras, igual que en la vida real.

import { mover } from '../contabilidad/libro';
import { centavosHoy, monedaDe, nuevoId } from '../contexto';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Accionista, Empresa, EstadoPartida, Ronda } from '../tipos';

export const ACCIONES_INICIALES = 10_000_000;

/** Total "totalmente diluido": acciones emitidas + pool + opciones otorgadas a ejecutivos. */
export function totalAcciones(e: Empresa): number {
  return e.financiamiento.accionistas.reduce((s, a) => s + a.acciones, 0) + e.equipo.ejecutivos.reduce((s, x) => s + x.opciones, 0);
}

/** Porcentaje "totalmente diluido" (cuenta el pool de opciones aunque no esté asignado). */
export function porcentaje(e: Empresa, id: string): number {
  const total = totalAcciones(e);
  const a = e.financiamiento.accionistas.find((x) => x.id === id);
  return total > 0 && a ? a.acciones / total : 0;
}

export function fundadorAccionista(e: Empresa): Accionista {
  const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  if (!f) throw new Error('La empresa no tiene fundador en la tabla de accionistas');
  return f;
}

export function porcentajeFundador(e: Empresa): number {
  return porcentaje(e, fundadorAccionista(e).id);
}

export function poolDisponible(e: Empresa): number {
  return e.financiamiento.accionistas.find((a) => a.tipo === 'pool')?.acciones ?? 0;
}

/** Acciones nuevas para que un inversor quede con `fraccion` del total después de la ronda. */
export function accionesParaFraccion(totalAntes: number, fraccion: number): number {
  return Math.round((totalAntes * fraccion) / (1 - fraccion));
}

export interface OfertaAmigos {
  aceptan: boolean;
  motivo: string;
  pasos: string[];
  preMoney: Centavos;
  postMoney: Centavos;
  accionesNuevas: number;
  /** Si piden más porcentaje: lo mínimo que aceptarían. */
  fraccionMinima?: number;
}

/**
 * Ronda de amigos y familia: pedís un monto a cambio de un porcentaje. Aceptan si tienen la
 * plata y si la valuación que les proponés no les parece exagerada.
 */
export function evaluarAmigosFamilia(p: EstadoPartida, e: Empresa, monto: Centavos, fraccion: number, valuacionReferencia: Centavos): OfertaAmigos {
  const moneda = monedaDe(e.pais);
  const pasos: string[] = [];
  const disponible = centavosHoy(p, e.pais, p.fundador.amigosFamiliaDisponible);
  const totalAntes = totalAcciones(e);
  const accionesNuevas = fraccion > 0 && fraccion < 1 ? accionesParaFraccion(totalAntes, fraccion) : 0;
  const postMoney = fraccion > 0 ? redondear(monto / fraccion) : 0;
  const preMoney = postMoney - monto;
  pasos.push(`Pedís ${formatoMoneda(monto, moneda)} a cambio del ${formatoPorcentaje(fraccion)} de la empresa.`);
  pasos.push(`Eso implica que la empresa vale ${formatoMoneda(preMoney, moneda)} antes de la plata (pre-money) y ${formatoMoneda(postMoney, moneda)} después (post-money).`);
  pasos.push(`Se emiten ${formatoNumero(accionesNuevas)} acciones nuevas: ${formatoNumero(totalAntes)} × ${formatoPorcentaje(fraccion, 2)} ÷ (1 − ${formatoPorcentaje(fraccion, 2)}).`);
  pasos.push(`Valuación de referencia de la empresa hoy: ${formatoMoneda(valuacionReferencia, moneda)}.`);
  pasos.push(`Tus amigos y familia pueden poner hasta ${formatoMoneda(disponible, moneda)}.`);
  let motivo = '';
  let fraccionMinima: number | undefined;
  if (monto <= 0 || fraccion <= 0) motivo = 'Elegí un monto y un porcentaje.';
  else if (fraccion > 0.4) motivo = 'No te conviene ceder más del 40% en una ronda de amigos: perderías el control antes de empezar.';
  else if (monto > disponible) motivo = `No tienen tanta plata: pueden poner hasta ${formatoMoneda(disponible, moneda)}.`;
  else if (p.fundador.relacionAmigos < 25) motivo = 'Después de lo que pasó la última vez, tu familia y amigos no quieren poner más plata.';
  else {
    const tope = Math.max(valuacionReferencia, 1) * (1.6 + p.fundador.relacionAmigos / 200);
    pasos.push(`Aceptan valuaciones de hasta ${formatoMoneda(redondear(tope), moneda)} (te quieren, pero no son tontos).`);
    if (preMoney > tope) {
      // Lo mínimo que aceptarían, redondeado hacia arriba al punto porcentual.
      fraccionMinima = Math.ceil((monto / (tope + monto)) * 100 - 1e-9) / 100;
      motivo = `Les parece demasiado: con esa plata quieren más porcentaje. Probá con al menos ${formatoPorcentaje(fraccionMinima, 0)}.`;
    }
  }
  return { aceptan: motivo === '', motivo, pasos, preMoney, postMoney, accionesNuevas, ...(fraccionMinima != null ? { fraccionMinima } : {}) };
}

export function cerrarAmigosFamilia(p: EstadoPartida, e: Empresa, monto: Centavos, oferta: OfertaAmigos): Ronda {
  let af = e.financiamiento.accionistas.find((a) => a.tipo === 'amigosFamilia');
  if (!af) {
    af = { id: nuevoId(p, 'acc'), nombre: 'Amigos y familia', tipo: 'amigosFamilia', acciones: 0, aportado: 0 };
    e.financiamiento.accionistas.push(af);
  }
  af.acciones += oferta.accionesNuevas;
  af.aportado += monto;
  mover(e.libro, p.semana, 'Ronda de amigos y familia', 'caja', 'capital', monto, 'financiacion');
  const ep = p.mundo.paises[e.pais];
  p.fundador.amigosFamiliaDisponible = Math.max(0, p.fundador.amigosFamiliaDisponible - Math.round(monto / ep.indicePrecios));
  const ronda: Ronda = {
    id: nuevoId(p, 'r'),
    tipo: 'amigosFamilia',
    semana: p.semana,
    monto,
    accionesNuevas: oferta.accionesNuevas,
    precioPorAccion: oferta.accionesNuevas > 0 ? monto / oferta.accionesNuevas : 0,
    preMoney: oferta.preMoney,
    postMoney: oferta.postMoney,
    detalle: 'Ronda de amigos y familia: acciones ordinarias, sin preferencias.',
  };
  e.financiamiento.rondas.push(ronda);
  return ronda;
}

/** El fundador pone plata de su bolsillo a cambio de acciones nuevas al precio de referencia. */
export function aporteFundador(p: EstadoPartida, e: Empresa, monto: Centavos, valuacionReferencia: Centavos): Ronda {
  const totalAntes = totalAcciones(e);
  const pre = Math.max(valuacionReferencia, 100_00);
  const precio = pre / totalAntes;
  const nuevas = Math.max(1, Math.floor(monto / precio));
  const f = fundadorAccionista(e);
  f.acciones += nuevas;
  f.aportado += monto;
  p.fundador.caja -= monto;
  p.fundador.mes.otros -= monto;
  mover(e.libro, p.semana, 'Aporte de capital del fundador', 'caja', 'capital', monto, 'financiacion');
  const ronda: Ronda = {
    id: nuevoId(p, 'r'),
    tipo: 'aporteFundador',
    semana: p.semana,
    monto,
    accionesNuevas: nuevas,
    precioPorAccion: precio,
    preMoney: pre,
    postMoney: pre + monto,
    detalle: 'Aporte del fundador a la valuación de referencia.',
  };
  e.financiamiento.rondas.push(ronda);
  return ronda;
}

/** Crea o amplía el pool de opciones hasta que sea `fraccion` del total. Diluye a todos. */
export function ampliarPool(p: EstadoPartida, e: Empresa, fraccion: number): { nuevas: number; texto: string } {
  let pool = e.financiamiento.accionistas.find((a) => a.tipo === 'pool');
  if (!pool) {
    pool = { id: nuevoId(p, 'acc'), nombre: 'Pool de opciones (sin asignar)', tipo: 'pool', acciones: 0, aportado: 0 };
    e.financiamiento.accionistas.push(pool);
  }
  const total = totalAcciones(e);
  // Queremos (pool + x) / (total + x) = fraccion  →  x = (fraccion·total − pool) / (1 − fraccion)
  const x = Math.max(0, Math.round((fraccion * total - pool.acciones) / (1 - fraccion)));
  pool.acciones += x;
  e.financiamiento.rondas.push({
    id: nuevoId(p, 'r'),
    tipo: 'pool',
    semana: p.semana,
    monto: 0,
    accionesNuevas: x,
    precioPorAccion: 0,
    preMoney: 0,
    postMoney: 0,
    detalle: `Pool de opciones ampliado al ${formatoPorcentaje(fraccion)} (diluye a todos los accionistas).`,
  });
  return { nuevas: x, texto: `Se crearon ${formatoNumero(x)} acciones para el pool de opciones.` };
}

/** Otorga opciones del pool a un ejecutivo (quedan reservadas hasta que se ganen con el vesting). */
export function otorgarOpciones(e: Empresa, acciones: number): boolean {
  const pool = e.financiamiento.accionistas.find((a) => a.tipo === 'pool');
  if (!pool || pool.acciones < acciones) return false;
  pool.acciones -= acciones;
  return true;
}

/** Vesting de 4 años con 1 año de cliff: cuántas de las opciones ya son suyas. */
export function opcionesGanadas(opciones: number, semanasEnLaEmpresa: number): number {
  if (semanasEnLaEmpresa < 52) return 0;
  return Math.floor(opciones * Math.min(1, semanasEnLaEmpresa / 208));
}

/** Cuando un ejecutivo se va: lo ganado pasa a ser acciones suyas; lo no ganado vuelve al pool. */
export function liquidarOpciones(p: EstadoPartida, e: Empresa, nombre: string, opciones: number, semanasEnLaEmpresa: number): number {
  const ganadas = opcionesGanadas(opciones, semanasEnLaEmpresa);
  const vuelven = opciones - ganadas;
  let pool = e.financiamiento.accionistas.find((a) => a.tipo === 'pool');
  if (!pool) {
    pool = { id: nuevoId(p, 'acc'), nombre: 'Pool de opciones (sin asignar)', tipo: 'pool', acciones: 0, aportado: 0 };
    e.financiamiento.accionistas.push(pool);
  }
  pool.acciones += vuelven;
  if (ganadas > 0) {
    e.financiamiento.accionistas.push({ id: nuevoId(p, 'acc'), nombre: `${nombre} (ex empleado)`, tipo: 'empleado', acciones: ganadas, aportado: 0 });
  }
  return ganadas;
}

/** Acciones de ejecutivos actuales ya ganadas (para la tabla). Las no ganadas siguen reservadas. */
export function tablaAccionistas(e: Empresa): { nombre: string; tipo: string; acciones: number; fraccion: number; aportado: Centavos }[] {
  const filas: { nombre: string; tipo: string; acciones: number; aportado: Centavos }[] = e.financiamiento.accionistas.map((a) => ({ nombre: a.nombre, tipo: a.tipo as string, acciones: a.acciones, aportado: a.aportado }));
  for (const x of e.equipo.ejecutivos) {
    if (x.opciones > 0) filas.push({ nombre: `${x.nombre} (opciones)`, tipo: 'opciones', acciones: x.opciones, aportado: 0 });
  }
  const total = filas.reduce((s, f) => s + f.acciones, 0);
  return filas.map((f) => ({ ...f, fraccion: total > 0 ? f.acciones / total : 0 }));
}
