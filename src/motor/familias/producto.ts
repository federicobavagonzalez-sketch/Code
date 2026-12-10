// Bloque compartido de los rubros de software: la hoja de ruta de funciones, la velocidad contra la
// calidad y la deuda técnica. Cada rubro aporta sus funciones (datos) y qué valor tienen para sus clientes.

import { limitar } from '../contexto';
import { bonusCargo, capacidadArea } from '../empresa/equipo';
import type { Empresa, EstadoPartida, FuncionProducto, Suceso } from '../tipos';
import type { ResultadoAccion } from './familia';

export interface ProductoEnConstruccion {
  funciones: FuncionProducto[];
  hojaDeRuta: string[];
  deudaTecnica: number;
  velocidad: number;
  asignacionDeuda: number;
}

export interface FuncionConstruible {
  id: string;
  nombre: string;
  descripcion: string;
  esfuerzo: number;
  requiere?: string[];
}

export function estaLanzada(o: ProductoEnConstruccion, id: string): boolean {
  return o.funciones.some((f) => f.id === id && f.estado === 'lanzada');
}

/** Horas de ingeniería de la semana (en semanas-ingeniero), con el freno de la deuda técnica. */
export function horasIngenieria(p: EstadoPartida, e: Empresa, o: ProductoEnConstruccion): number {
  const cap = capacidadArea(p, e, 'ingenieria', bonusCargo(e, 'cto')).valor;
  return cap * (1 - o.deudaTecnica / 150) * (0.75 + 0.5 * o.velocidad);
}

/**
 * Una semana de ingeniería: construye en el orden de la hoja de ruta, paga deuda técnica y avisa lo que se lanza.
 * `horas` ya descuenta lo que se fue a otras cosas (desarrollos a medida, arreglos).
 */
export function construir(
  p: EstadoPartida,
  e: Empresa,
  o: ProductoEnConstruccion,
  datos: FuncionConstruible[],
  horas: number,
  primeraVersion: { titulo: string; texto: string },
): Suceso[] {
  const sucesos: Suceso[] = [];
  const bonusCTO = bonusCargo(e, 'cto');
  const paraDeuda = horas * o.asignacionDeuda;
  let paraFunciones = horas - paraDeuda;
  const trabajo = paraFunciones;
  for (const id of o.hojaDeRuta) {
    if (paraFunciones <= 0.0001) break;
    const f = o.funciones.find((x) => x.id === id);
    if (!f || f.estado === 'lanzada') continue;
    const d = datos.find((x) => x.id === id);
    if (!d) continue;
    if (d.requiere && !d.requiere.every((r) => estaLanzada(o, r))) continue;
    const usado = Math.min(d.esfuerzo - f.progreso, paraFunciones);
    f.progreso += usado;
    paraFunciones -= usado;
    if (f.progreso >= d.esfuerzo - 1e-9) {
      f.estado = 'lanzada';
      f.semanaLanzada = p.semana;
      sucesos.push(
        id === 'mvp'
          ? { tipo: 'empresa', titulo: primeraVersion.titulo, texto: primeraVersion.texto, frena: true }
          : { tipo: 'empresa', titulo: `Lanzaste: ${d.nombre}`, texto: d.descripcion, frena: false },
      );
    }
  }
  o.deudaTecnica = limitar(o.deudaTecnica + trabajo * (0.02 + 0.07 * o.velocidad) * (1 - bonusCTO) - paraDeuda * 0.6 + 0.02, 0, 100);
  return sucesos;
}

/** Las decisiones de producto que comparten todos los rubros de software. */
export function accionProducto(o: ProductoEnConstruccion, datos: FuncionConstruible[], a: Record<string, unknown>): ResultadoAccion | null {
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  switch (a.tipo) {
    case 'hojaDeRuta': {
      const orden = Array.isArray(a.orden) ? (a.orden as unknown[]).filter((x): x is string => typeof x === 'string') : [];
      const validos = orden.filter((id) => datos.some((f) => f.id === id));
      const resto = o.hojaDeRuta.filter((id) => !validos.includes(id));
      o.hojaDeRuta = [...new Set([...validos, ...resto])];
      return { ok: true, mensaje: 'Hoja de ruta actualizada.' };
    }
    case 'velocidad': {
      const v = num('valor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.velocidad = limitar(v, 0, 1);
      return { ok: true, mensaje: 'Listo.' };
    }
    case 'asignacionDeuda': {
      const v = num('valor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.asignacionDeuda = limitar(v, 0, 0.6);
      return { ok: true, mensaje: 'Listo.' };
    }
  }
  return null;
}

/** Lo que vale lo construido cuando todavía no hay ventas: semanas-ingeniero al costo, con un recargo. */
export function semanasConstruidas(o: ProductoEnConstruccion): number {
  return o.funciones.reduce((s, f) => s + f.progreso, 0);
}
