// Dónde se guardan las partidas en tu navegador: IndexedDB (lo normal). Si el navegador no lo
// permite (modo privado, páginas incrustadas), se usa localStorage; y si tampoco, la memoria
// (se pierde al cerrar, por eso conviene exportar a un archivo).

import type { EstadoPartida } from '../motor/tipos';
import { exportarTexto, importarTexto } from './formato';

export interface ResumenGuardado {
  id: string;
  nombre: string;
  /** Fecha real del guardado (texto legible). */
  fecha: string;
  ms: number;
  fundador: string;
  empresa: string;
  semanaTexto: string;
  automatico: boolean;
}

interface Registro extends ResumenGuardado {
  datos: string;
}

const BASE = 'capitalist';
const TABLA = 'partidas';
const CLAVE_LS = 'capitalist:partidas';

type Modo = 'indexeddb' | 'localstorage' | 'memoria';
let modo: Modo | null = null;
let db: IDBDatabase | null = null;
const memoria = new Map<string, Registro>();

function abrirIDB(): Promise<IDBDatabase> {
  return new Promise((ok, mal) => {
    const req = indexedDB.open(BASE, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(TABLA)) req.result.createObjectStore(TABLA, { keyPath: 'id' });
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => mal(req.error);
    req.onblocked = () => mal(new Error('bloqueado'));
  });
}

async function iniciar(): Promise<Modo> {
  if (modo) return modo;
  try {
    if (typeof indexedDB === 'undefined') throw new Error('sin IndexedDB');
    db = await abrirIDB();
    modo = 'indexeddb';
    return modo;
  } catch {
    /* seguimos con el plan B */
  }
  try {
    const k = 'capitalist:prueba';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    modo = 'localstorage';
  } catch {
    modo = 'memoria';
  }
  return modo;
}

export async function modoAlmacen(): Promise<Modo> {
  return iniciar();
}

function pedido<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, mal) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}

function leerLS(): Record<string, Registro> {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_LS) ?? '{}') as Record<string, Registro>;
  } catch {
    return {};
  }
}

async function todos(): Promise<Registro[]> {
  const m = await iniciar();
  if (m === 'indexeddb' && db) return pedido(db.transaction(TABLA, 'readonly').objectStore(TABLA).getAll() as IDBRequest<Registro[]>);
  if (m === 'localstorage') return Object.values(leerLS());
  return [...memoria.values()];
}

async function poner(r: Registro): Promise<void> {
  const m = await iniciar();
  if (m === 'indexeddb' && db) {
    await pedido(db.transaction(TABLA, 'readwrite').objectStore(TABLA).put(r));
    return;
  }
  if (m === 'localstorage') {
    const t = leerLS();
    t[r.id] = r;
    try {
      localStorage.setItem(CLAVE_LS, JSON.stringify(t));
      return;
    } catch {
      modo = 'memoria';
    }
  }
  memoria.set(r.id, r);
}

export async function listarGuardados(): Promise<ResumenGuardado[]> {
  const rs = await todos();
  return rs
    .map(({ datos: _d, ...resto }) => resto)
    .sort((a, b) => b.ms - a.ms);
}

export interface InfoPartida {
  fundador: string;
  empresa: string;
  semanaTexto: string;
}

/** Guarda (o reemplaza) una partida. Devuelve el id. */
export async function guardarPartida(p: EstadoPartida, id: string, nombre: string, info: InfoPartida, automatico = false): Promise<string> {
  const ahora = new Date();
  await poner({
    id,
    nombre,
    fecha: ahora.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }),
    ms: ahora.getTime(),
    fundador: info.fundador,
    empresa: info.empresa,
    semanaTexto: info.semanaTexto,
    automatico,
    datos: await exportarTexto(p),
  });
  return id;
}

export async function cargarPartida(id: string): Promise<EstadoPartida> {
  const r = (await todos()).find((x) => x.id === id);
  if (!r) throw new Error('No se encontró la partida guardada.');
  return importarTexto(r.datos);
}

export async function borrarPartida(id: string): Promise<void> {
  const m = await iniciar();
  if (m === 'indexeddb' && db) {
    await pedido(db.transaction(TABLA, 'readwrite').objectStore(TABLA).delete(id));
    return;
  }
  if (m === 'localstorage') {
    const t = leerLS();
    delete t[id];
    localStorage.setItem(CLAVE_LS, JSON.stringify(t));
    return;
  }
  memoria.delete(id);
}

export function nuevoIdGuardado(): string {
  return `g${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}
