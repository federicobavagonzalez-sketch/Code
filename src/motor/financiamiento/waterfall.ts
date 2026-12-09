// Waterfall: cuánto cobra cada accionista si la empresa se vende a cierto precio.
//
// 1. Primero cobran las notas convertibles (son deuda) y después las preferencias de cada serie,
//    de la más prioritaria a la menos (las de igual prioridad, a la par y en proporción).
// 2. Una serie "no participativa" elige: cobrar su preferencia o convertirse en ordinarias y
//    cobrar su parte del total (lo que le dé más). Una "participativa" cobra la preferencia y
//    además su parte del resto, hasta su tope.
// 3. Lo que queda se reparte entre las ordinarias (vos, amigos, empleados con opciones ganadas)
//    y las series que convirtieron, por cantidad de acciones.
//
// El pool sin asignar y las opciones no ganadas no cobran.

import { opcionesGanadas } from '../empresa/accionistas';
import { monedaDe } from '../contexto';
import { formatoMoneda, formatoNumero, formatoPorcentaje, type Centavos } from '../nucleo/dinero';
import type { Empresa } from '../tipos';
import { accionesDeSerie, claseDe, ORDINARIAS } from './capital';

interface Tenedor {
  nombre: string;
  tipo: string;
  acciones: number;
}

interface Clase {
  id: string;
  nombre: string;
  acciones: number;
  preferencia: number;
  participativa: boolean;
  tope: number | null;
  senioridad: number;
  /** Las ordinarias (y las series sin preferencia) siempre "convierten". */
  fija: boolean;
  tenedores: Tenedor[];
}

export interface FilaWaterfall {
  nombre: string;
  tipo: string;
  clase: string;
  acciones: number;
  monto: Centavos;
  como: 'preferencia' | 'convierte' | 'participa' | 'ordinarias';
}

export interface ResultadoWaterfall {
  precio: Centavos;
  filas: FilaWaterfall[];
  /** Lo que cobra el fundador. */
  fundador: Centavos;
  pasos: string[];
}

function clasesDe(e: Empresa, semana: number): Clase[] {
  const fin = e.financiamiento;
  const comun: Clase = { id: ORDINARIAS, nombre: 'Ordinarias', acciones: 0, preferencia: 0, participativa: false, tope: null, senioridad: 0, fija: true, tenedores: [] };
  const clases: Clase[] = [comun];
  for (const a of fin.accionistas) {
    if (a.tipo === 'pool' || a.acciones <= 0) continue;
    const cl = claseDe(a);
    const serie = fin.series.find((s) => s.id === cl);
    if (!serie || serie.preferencia <= 0) {
      comun.tenedores.push({ nombre: a.nombre, tipo: a.tipo, acciones: a.acciones });
      comun.acciones += a.acciones;
      continue;
    }
    let c = clases.find((x) => x.id === serie.id);
    if (!c) {
      c = {
        id: serie.id,
        nombre: serie.nombre,
        acciones: 0,
        preferencia: serie.monto * serie.preferencia,
        participativa: serie.participativa,
        tope: serie.participativa && serie.topeParticipacion ? serie.monto * serie.topeParticipacion : null,
        senioridad: serie.senioridad,
        fija: false,
        tenedores: [],
      };
      clases.push(c);
    }
    c.tenedores.push({ nombre: a.nombre, tipo: a.tipo, acciones: a.acciones });
    c.acciones += a.acciones;
  }
  // Preferencia repartida por serie: si una serie tiene tenedores con distinta cantidad, cobran en proporción.
  for (const c of clases) {
    if (c.fija) continue;
    const n = accionesDeSerie(e, c.id);
    if (n > 0 && n !== c.acciones) c.preferencia = (c.preferencia * c.acciones) / n;
  }
  // Opciones ganadas de los ejecutivos actuales: cobran como ordinarias.
  for (const x of e.equipo.ejecutivos) {
    const g = opcionesGanadas(x.opciones, semana - x.semanaIngreso);
    if (g <= 0) continue;
    comun.tenedores.push({ nombre: `${x.nombre} (opciones)`, tipo: 'opciones', acciones: g });
    comun.acciones += g;
  }
  // SAFE y notas pendientes: cobran lo que pusieron o convierten a su tope (lo que les dé más).
  const N = clases.reduce((s, c) => s + c.acciones, 0);
  const convs = fin.convertibles;
  const fs = convs.map((c) => (c.tope && c.tope > 0 ? (c.monto + c.interesAcumulado) / c.tope : 0));
  const sumF = Math.min(0.9, fs.reduce((s, x) => s + x, 0));
  const S = sumF > 0 ? (sumF * N) / (1 - sumF) : 0;
  convs.forEach((c, i) => {
    const acciones = fs[i] > 0 ? fs[i] * (N + S) : 0;
    clases.push({
      id: c.id,
      nombre: c.tipo === 'nota' ? `Nota de ${c.nombre}` : `SAFE de ${c.nombre}`,
      acciones,
      preferencia: c.monto + c.interesAcumulado,
      participativa: false,
      tope: null,
      senioridad: c.tipo === 'nota' ? 1000 : 1,
      fija: false,
      tenedores: [{ nombre: c.nombre, tipo: 'inversor', acciones }],
    });
  });
  return clases.filter((c) => c.acciones > 0 || c.preferencia > 0);
}

/** Reparte el precio dadas las decisiones de conversión. Devuelve lo de cada clase (con decimales). */
function repartir(precio: number, clases: Clase[], convierte: boolean[]): { monto: number[]; pref: number[] } {
  const monto = clases.map(() => 0);
  const pref = clases.map(() => 0);
  let resto = precio;
  // Preferencias por prioridad.
  const conPref = clases.map((_c, i) => i).filter((i) => !clases[i].fija && !convierte[i] && clases[i].preferencia > 0);
  const niveles = [...new Set(conPref.map((i) => clases[i].senioridad))].sort((a, b) => b - a);
  for (const nv of niveles) {
    const ids = conPref.filter((i) => clases[i].senioridad === nv);
    const suma = ids.reduce((s, i) => s + clases[i].preferencia, 0);
    const paga = Math.min(resto, suma);
    for (const i of ids) {
      const m = suma > 0 ? (paga * clases[i].preferencia) / suma : 0;
      monto[i] += m;
      pref[i] += m;
    }
    resto -= paga;
  }
  // Resto: ordinarias, series que convirtieron y participativas (con tope).
  let activos = clases.map((_c, i) => i).filter((i) => clases[i].fija || convierte[i] || clases[i].participativa);
  for (let it = 0; it < 10 && resto > 0; it++) {
    const acc = activos.reduce((s, i) => s + clases[i].acciones, 0);
    if (acc <= 0) break;
    const porAccion = resto / acc;
    const topados = activos.filter((i) => !convierte[i] && clases[i].participativa && clases[i].tope != null && pref[i] + porAccion * clases[i].acciones > (clases[i].tope as number));
    if (topados.length === 0) {
      for (const i of activos) monto[i] += porAccion * clases[i].acciones;
      resto = 0;
      break;
    }
    for (const i of topados) {
      const extra = Math.max(0, (clases[i].tope as number) - pref[i]);
      monto[i] += extra;
      resto -= extra;
    }
    activos = activos.filter((i) => !topados.includes(i));
  }
  return { monto, pref };
}

/** Cuánto cobra cada uno si la empresa (el 100% de las acciones) se vende a `precio`. */
export function waterfall(e: Empresa, precio: Centavos, semana: number): ResultadoWaterfall {
  const moneda = monedaDe(e.pais);
  const pasos: string[] = [];
  const clases = clasesDe(e, semana);
  const P = Math.max(0, Math.round(precio));
  // Cada serie no participativa (o participativa con tope) elige lo que más le conviene.
  const convierte = clases.map((c) => c.fija);
  for (let it = 0; it < 60; it++) {
    const base = repartir(P, clases, convierte).monto;
    let mejor = -1;
    let ganancia = 0.5;
    clases.forEach((c, i) => {
      if (c.fija || (c.participativa && c.tope == null)) return;
      const prueba = [...convierte];
      prueba[i] = !prueba[i];
      const g = repartir(P, clases, prueba).monto[i] - base[i];
      if (g > ganancia) {
        ganancia = g;
        mejor = i;
      }
    });
    if (mejor < 0) break;
    convierte[mejor] = !convierte[mejor];
  }
  const { monto, pref } = repartir(P, clases, convierte);
  // Pasar a centavos enteros por tenedor, sin perder ni crear un centavo (resto mayor).
  const filas: (FilaWaterfall & { exacto: number })[] = [];
  clases.forEach((c, i) => {
    const como: FilaWaterfall['como'] = c.fija ? 'ordinarias' : convierte[i] ? 'convierte' : c.participativa ? 'participa' : 'preferencia';
    for (const t of c.tenedores) {
      const exacto = c.acciones > 0 ? (monto[i] * t.acciones) / c.acciones : monto[i] / c.tenedores.length;
      filas.push({ nombre: t.nombre, tipo: t.tipo, clase: c.nombre, acciones: Math.round(t.acciones), monto: Math.floor(exacto), como, exacto });
    }
  });
  let faltan = P - filas.reduce((s, f) => s + f.monto, 0);
  const orden = [...filas].sort((a, b) => b.exacto - b.monto - (a.exacto - a.monto));
  for (const f of orden) {
    if (faltan <= 0) break;
    if (f.exacto - f.monto > 0) {
      f.monto++;
      faltan--;
    }
  }
  if (faltan > 0 && filas.length > 0) filas[0].monto += faltan;

  // Explicación.
  pasos.push(`Precio de venta de toda la empresa (sus acciones): ${formatoMoneda(P, moneda)}.`);
  const conPref = clases.map((_c, i) => i).filter((i) => !clases[i].fija && pref[i] > 0);
  for (const i of conPref) {
    const c = clases[i];
    pasos.push(`${c.nombre} cobra primero su preferencia: ${formatoMoneda(Math.round(pref[i]), moneda)}${pref[i] + 1 < c.preferencia ? ` (no alcanzó para cubrir los ${formatoMoneda(Math.round(c.preferencia), moneda)} que le correspondían)` : ''}${c.participativa && monto[i] > pref[i] + 1 ? ` y además participa del resto: ${formatoMoneda(Math.round(monto[i] - pref[i]), moneda)}` : ''}.`);
  }
  clases.forEach((c, i) => {
    if (!c.fija && convierte[i]) pasos.push(`${c.nombre} prefiere convertirse en ordinarias: le conviene más su parte (${formatoMoneda(Math.round(monto[i]), moneda)}) que su preferencia (${formatoMoneda(Math.round(c.preferencia), moneda)}).`);
  });
  const comunes = clases.filter((c, i) => c.fija || convierte[i] || (c.participativa && !convierte[i]));
  const accComunes = comunes.reduce((s, c) => s + c.acciones, 0);
  const resto = clases.reduce((s, c, i) => s + (c.fija || convierte[i] ? monto[i] : 0), 0);
  if (accComunes > 0 && P > 0) pasos.push(`Queda ${formatoMoneda(Math.round(resto), moneda)} para las ordinarias y las que convirtieron: ${formatoNumero(accComunes)} acciones, ${formatoMoneda(Math.round((resto / Math.max(1, clases.filter((c, i) => c.fija || convierte[i]).reduce((s, c) => s + c.acciones, 0))) * 100) / 100, moneda)} por acción.`);
  const fundador = filas.filter((f) => f.tipo === 'fundador').reduce((s, f) => s + f.monto, 0);
  pasos.push(`A vos te tocan ${formatoMoneda(fundador, moneda)} (${formatoPorcentaje(P > 0 ? fundador / P : 0, 1)} del precio), antes de impuestos.`);
  return { precio: P, filas: filas.map(({ exacto: _x, ...f }) => f), fundador, pasos };
}

/** Lo que te toca a vos de la empresa a cierto valor (para tu patrimonio). */
export function parteFundador(e: Empresa, valor: Centavos, semana: number): Centavos {
  if (e.financiamiento.series.length === 0 && e.financiamiento.convertibles.length === 0) {
    // Sin preferidas: la cuenta simple (tus acciones sobre las que cobran).
    const cobran = e.financiamiento.accionistas.filter((a) => a.tipo !== 'pool').reduce((s, a) => s + a.acciones, 0) + e.equipo.ejecutivos.reduce((s, x) => s + opcionesGanadas(x.opciones, semana - x.semanaIngreso), 0);
    const tuyas = e.financiamiento.accionistas.filter((a) => a.tipo === 'fundador').reduce((s, a) => s + a.acciones, 0);
    return cobran > 0 ? Math.round((valor * tuyas) / cobran) : 0;
  }
  return waterfall(e, valor, semana).fundador;
}
