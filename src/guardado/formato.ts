// Formato de las partidas guardadas. Una partida es un objeto JSON; se guarda con un número de
// versión y, si el juego cambia, las migraciones llevan las partidas viejas a la versión nueva.
// Sin dependencias del navegador más allá de CompressionStream (también existe en Node 18+).

import { TRASFONDOS } from '../datos/trasfondos';
import { extrasFase2 } from '../motor/financiamiento/capital';
import { crearBolsa } from '../motor/bolsa/mercado';
import { crearMagnates } from '../motor/magnates/magnates';
import { crearMercadoEmpresas } from '../motor/adquisiciones/mercado';
import { sembrarStartups } from '../motor/patrimonio/startups';
import { crearAzar, type EstadoAzar } from '../motor/nucleo/azar';
import { VERSION_FORMATO, type EstadoMundo, type EstadoPartida } from '../motor/tipos';

export class ErrorGuardado extends Error {}

type Objeto = Record<string, unknown>;

/**
 * Migraciones: la clave es la versión de origen; cada función devuelve el objeto en la versión
 * siguiente.
 */
export const MIGRACIONES: Record<number, (x: Objeto) => Objeto> = {
  // 1 → 2 (Fase 2): financiamiento completo (series, SAFE, directorio...) y la cuenta de notas convertibles.
  1: (x) => {
    const azar = x.azar as Objeto | undefined;
    if (azar && !azar.inversion) azar.inversion = crearAzar(`${String(x.semilla)}::inversion`);
    for (const e of (x.empresas ?? []) as Objeto[]) {
      const fin = e.financiamiento as Objeto;
      const extras = extrasFase2() as unknown as Objeto;
      for (const [k, v] of Object.entries(extras)) if (!(k in fin)) fin[k] = v;
      for (const a of (fin.accionistas ?? []) as Objeto[]) if (!a.clase) a.clase = 'ordinarias';
      const libro = e.libro as { saldos: Objeto };
      if (libro.saldos.notasConvertibles == null) libro.saldos.notasConvertibles = 0;
      for (const h of (e.historial ?? []) as { saldos: Objeto }[]) if (h.saldos && h.saldos.notasConvertibles == null) h.saldos.notasConvertibles = 0;
    }
    return x;
  },
  // 2 → 3 (Fase 3, comercio): el fundador sabe algo de comercios según su historia.
  2: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.comercio !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.comercio = t?.conocimiento.comercio ?? 20;
    }
    return x;
  },
  // 3 → 4 (Fase 3, marca propia online): el fundador sabe algo de vender por internet según su historia.
  3: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.online !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.online = t?.conocimiento.online ?? 20;
    }
    return x;
  },
  // 4 → 5 (Fase 3, fábricas): el fundador sabe algo de industria según su historia.
  4: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.industria !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.industria = t?.conocimiento.industria ?? 15;
    }
    return x;
  },
  // 5 → 6 (Fase 3, biotecnología): conocimiento de biotecnología y la cuenta de investigación y desarrollo.
  5: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.biotec !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.biotec = t?.conocimiento.biotec ?? 5;
    }
    for (const e of (x.empresas ?? []) as Objeto[]) {
      const libro = e.libro as { saldos: Objeto } | undefined;
      if (libro?.saldos && libro.saldos.investigacion == null) libro.saldos.investigacion = 0;
      for (const h of (e.historial ?? []) as { saldos?: Objeto }[]) if (h.saldos && h.saldos.investigacion == null) h.saldos.investigacion = 0;
    }
    return x;
  },
  // 6 → 7 (Fase 3 tanda B, consultoras y agencias): conocimiento de servicios profesionales.
  6: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.servicios !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.servicios = t?.conocimiento.servicios ?? 20;
    }
    return x;
  },
  // 7 → 8 (Fase 3 tanda B, salud): conocimiento de salud.
  7: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.salud !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.salud = t?.conocimiento.salud ?? 10;
    }
    return x;
  },
  // 8 → 9 (Fase 3 tanda B, fintech y bancos): conocimiento de finanzas y las cuentas de cartera, previsiones, plata de clientes y fondeo.
  8: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.fintech !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.fintech = t?.conocimiento.fintech ?? 15;
    }
    const nuevas = ['cartera', 'previsiones', 'fondosClientes', 'fondeo', 'costoFondeo', 'incobrables'];
    for (const e of (x.empresas ?? []) as Objeto[]) {
      const libro = e.libro as { saldos: Objeto } | undefined;
      for (const c of nuevas) if (libro?.saldos && libro.saldos[c] == null) libro.saldos[c] = 0;
      for (const h of (e.historial ?? []) as { saldos?: Objeto }[]) for (const c of nuevas) if (h.saldos && h.saldos[c] == null) h.saldos[c] = 0;
    }
    return x;
  },
  // 9 → 10 (Fase 3 tanda B, marketplaces y plataformas): conocimiento de plataformas.
  9: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.plataformas !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.plataformas = t?.conocimiento.plataformas ?? 20;
    }
    return x;
  },
  // 10 → 11 (Fase 3 tanda B, hardware y electrónica): conocimiento de hardware.
  10: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.hardware !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.hardware = t?.conocimiento.hardware ?? 20;
    }
    return x;
  },
  // 11 → 12 (Fase 3 tanda B, inmobiliaria y construcción): conocimiento de inmobiliaria.
  11: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.inmobiliaria !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.inmobiliaria = t?.conocimiento.inmobiliaria ?? 20;
    }
    return x;
  },
  // 12 → 13 (Fase 3 tanda C, turismo): conocimiento de turismo.
  12: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.turismo !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.turismo = t?.conocimiento.turismo ?? 10;
    }
    return x;
  },
  // 13 → 14 (Fase 3 tanda C, educación): conocimiento de educación.
  13: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.educacion !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.educacion = t?.conocimiento.educacion ?? 15;
    }
    return x;
  },
  // 14 → 15 (Fase 3 tanda C, logística): conocimiento de logística.
  14: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.logistica !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.logistica = t?.conocimiento.logistica ?? 20;
    }
    return x;
  },
  // 15 → 16 (Fase 3 tanda C, medios): conocimiento de medios.
  15: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.medios !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.medios = t?.conocimiento.medios ?? 15;
    }
    return x;
  },
  // 16 → 17 (Fase 3 tanda C, energía): conocimiento de energía.
  16: (x) => {
    const f = x.fundador as Objeto | undefined;
    const con = f?.conocimiento as Objeto | undefined;
    if (f && con && typeof con.energia !== 'number') {
      const t = TRASFONDOS.find((y) => y.id === f.trasfondo);
      con.energia = t?.conocimiento.energia ?? 15;
    }
    return x;
  },
  // 17 → 18 (Fase 4, bolsa): la bolsa del mundo, su azar y tu cartera de acciones.
  17: (x) => {
    const az = x.azar as Record<string, EstadoAzar> | undefined;
    if (az && !az.bolsa) az.bolsa = crearAzar(`${String(x.semilla)}::bolsa`);
    if (!x.bolsa && az) x.bolsa = crearBolsa(x.mundo as EstadoMundo, az.bolsa, typeof x.semana === 'number' ? x.semana : 0);
    const f = x.fundador as Objeto | undefined;
    if (f && !Array.isArray(f.cartera)) f.cartera = [];
    return x;
  },
  // 18 → 19 (Fase 5, patrimonio): el azar de tus inversiones y la lista de inversiones personales.
  18: (x) => {
    const az = x.azar as Record<string, EstadoAzar> | undefined;
    if (az && !az.patrimonio) az.patrimonio = crearAzar(`${String(x.semilla)}::patrimonio`);
    const f = x.fundador as Objeto | undefined;
    if (f && !Array.isArray(f.inversiones)) f.inversiones = [];
    return x;
  },
  // 19 → 20 (Fase 5, ranking): el azar de los magnates (los magnates se crean al cerrar el primer mes).
  19: (x) => {
    const az = x.azar as Record<string, EstadoAzar> | undefined;
    if (az && !az.magnates) az.magnates = crearAzar(`${String(x.semilla)}::magnates`);
    return x;
  },
  20: (x) => {
    const az = x.azar as Record<string, EstadoAzar> | undefined;
    if (az && !az.startups) az.startups = crearAzar(`${String(x.semilla)}::startups`);
    return x;
  },
  // 21 → 22 (Fase 6, comprar empresas): el azar del mercado de empresas (las empresas privadas se crean al cargar).
  21: (x) => {
    const az = x.azar as Record<string, EstadoAzar> | undefined;
    if (az && !az.adquisiciones) az.adquisiciones = crearAzar(`${String(x.semilla)}::adquisiciones`);
    return x;
  },
  // 22 → 23 (Fase 6, integración): la cuenta de valor llave (lo pagado por competidores comprados).
  22: (x) => {
    for (const e of (x.empresas ?? []) as Objeto[]) {
      const libro = e.libro as { saldos: Objeto } | undefined;
      if (libro?.saldos && libro.saldos.llave == null) libro.saldos.llave = 0;
      for (const h of (e.historial ?? []) as { saldos?: Objeto }[]) if (h.saldos && h.saldos.llave == null) h.saldos.llave = 0;
    }
    return x;
  },
};

export function migrar(datos: Record<string, unknown>, hasta = VERSION_FORMATO, migraciones = MIGRACIONES): Record<string, unknown> {
  let x = datos;
  let v = typeof x.version === 'number' ? x.version : 0;
  if (v > hasta) throw new ErrorGuardado('Esta partida es de una versión más nueva del juego. Actualizá el juego para abrirla.');
  while (v < hasta) {
    const m = migraciones[v];
    if (!m) throw new ErrorGuardado(`No se puede actualizar una partida de la versión ${v}.`);
    x = m(x);
    v++;
    x.version = v;
  }
  return x;
}

function validar(x: Record<string, unknown>): EstadoPartida {
  if (x.formato !== 'capitalist') throw new ErrorGuardado('El archivo no es una partida de Capitalist.');
  const requeridos = ['semilla', 'semana', 'azar', 'mundo', 'bolsa', 'fundador', 'empresas', 'noticias', 'pendientes', 'logros'];
  for (const k of requeridos) if (!(k in x)) throw new ErrorGuardado(`La partida está incompleta (falta "${k}").`);
  if (typeof x.semana !== 'number' || !Number.isFinite(x.semana)) throw new ErrorGuardado('La partida está dañada (semana inválida).');
  return x as unknown as EstadoPartida;
}

export function serializar(p: EstadoPartida): string {
  return JSON.stringify(p);
}

export function deserializar(texto: string): EstadoPartida {
  let x: unknown;
  try {
    x = JSON.parse(texto);
  } catch {
    throw new ErrorGuardado('El archivo no se puede leer: no es una partida o está dañado.');
  }
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw new ErrorGuardado('El archivo no es una partida de Capitalist.');
  const p = validar(migrar(x as Record<string, unknown>));
  // Las partidas de antes de la fase 5 no tenían magnates: se crean al cargar, con el mundo de ese momento.
  if (!p.magnates) crearMagnates(p);
  if (!p.startups) sembrarStartups(p, p.azar.startups);
  if (!p.mercadoEmpresas) crearMercadoEmpresas(p, p.azar.adquisiciones);
  return p;
}

// ---------------- Compresión (para archivos y para copiar como texto) ----------------

const PREFIJO = 'CAPITALIST1:';

function aBase64(bytes: Uint8Array): string {
  let s = '';
  const paso = 0x8000;
  for (let i = 0; i < bytes.length; i += paso) s += String.fromCharCode(...bytes.subarray(i, i + paso));
  return btoa(s);
}

function deBase64(texto: string): Uint8Array<ArrayBuffer> {
  const s = atob(texto.replace(/\s+/g, ''));
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function pasarPor(bytes: Uint8Array<ArrayBuffer>, t: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const salida = new Blob([bytes]).stream().pipeThrough(t);
  return new Uint8Array(await new Response(salida).arrayBuffer());
}

export function hayCompresion(): boolean {
  return typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
}

/** Partida → texto compacto (gzip + base64) que se puede guardar en un archivo o copiar. */
export async function exportarTexto(p: EstadoPartida): Promise<string> {
  const json = serializar(p);
  if (!hayCompresion()) return json;
  const bytes = new TextEncoder().encode(json);
  const comprimido = await pasarPor(new Uint8Array(bytes), new CompressionStream('gzip'));
  return PREFIJO + aBase64(comprimido);
}

/** Texto (comprimido o JSON plano) → partida, migrada a la versión actual. */
export async function importarTexto(texto: string): Promise<EstadoPartida> {
  const t = texto.trim();
  if (t.startsWith('{')) return deserializar(t);
  if (!t.startsWith(PREFIJO)) throw new ErrorGuardado('El texto no es una partida de Capitalist.');
  if (!hayCompresion()) throw new ErrorGuardado('Este navegador no puede abrir partidas comprimidas. Probá con uno más nuevo.');
  let bytes: Uint8Array;
  try {
    bytes = await pasarPor(deBase64(t.slice(PREFIJO.length)), new DecompressionStream('gzip'));
  } catch {
    throw new ErrorGuardado('El texto de la partida está incompleto o dañado.');
  }
  return deserializar(new TextDecoder().decode(bytes));
}
