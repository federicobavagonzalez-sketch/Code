// Azar con semilla (generador sfc32). El estado es un objeto simple que se guarda dentro
// de la partida: cargar una partida y seguir da exactamente lo mismo que no haberla cerrado.
// Prohibido usar Math.random() en el motor: todo el azar pasa por acá.

export interface EstadoAzar {
  a: number;
  b: number;
  c: number;
  d: number;
}

// Flujos separados por sistema: sumar un evento nuevo no cambia el mercado, y viceversa.
export const FLUJOS = ['mundo', 'mercado', 'equipo', 'eventos', 'competidores', 'nombres', 'operacion', 'inversion', 'bolsa', 'patrimonio', 'magnates', 'startups', 'adquisiciones'] as const;
export type FlujoAzar = (typeof FLUJOS)[number];

/** Convierte un texto en cuatro números de 32 bits (hash cyrb128). */
function hashTexto(texto: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < texto.length; i++) {
    const k = texto.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

export function crearAzar(semilla: string): EstadoAzar {
  const [a, b, c, d] = hashTexto(semilla);
  const estado = { a, b, c, d };
  // Descartamos los primeros valores para mezclar bien la semilla.
  for (let i = 0; i < 15; i++) siguiente(estado);
  return estado;
}

export function crearFlujos(semilla: string): Record<FlujoAzar, EstadoAzar> {
  const flujos = {} as Record<FlujoAzar, EstadoAzar>;
  for (const f of FLUJOS) flujos[f] = crearAzar(`${semilla}::${f}`);
  return flujos;
}

/** Número entre 0 (incluido) y 1 (excluido). Avanza el estado. */
export function siguiente(az: EstadoAzar): number {
  az.a >>>= 0;
  az.b >>>= 0;
  az.c >>>= 0;
  az.d >>>= 0;
  const t = (az.a + az.b) | 0;
  az.a = az.b ^ (az.b >>> 9);
  az.b = (az.c + (az.c << 3)) | 0;
  az.c = (az.c << 21) | (az.c >>> 11);
  az.d = (az.d + 1) | 0;
  const r = (t + az.d) | 0;
  az.c = (az.c + r) | 0;
  az.a >>>= 0;
  az.b >>>= 0;
  az.c >>>= 0;
  az.d >>>= 0;
  return (r >>> 0) / 4294967296;
}

export function entre(az: EstadoAzar, min: number, max: number): number {
  return min + (max - min) * siguiente(az);
}

export function enteroEntre(az: EstadoAzar, min: number, max: number): number {
  return Math.floor(entre(az, min, max + 1));
}

export function sucede(az: EstadoAzar, probabilidad: number): boolean {
  if (probabilidad <= 0) {
    siguiente(az); // consumimos igual, para que el flujo no dependa de la probabilidad
    return false;
  }
  return siguiente(az) < probabilidad;
}

/** Distribución normal estándar (Box-Muller). */
export function normal(az: EstadoAzar): number {
  const u1 = Math.max(siguiente(az), 1e-12);
  const u2 = siguiente(az);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function elegir<T>(az: EstadoAzar, lista: readonly T[]): T {
  if (lista.length === 0) throw new Error('elegir: lista vacía');
  return lista[Math.floor(siguiente(az) * lista.length)];
}

/** Elige con pesos (los pesos no tienen que sumar 1). */
export function elegirConPeso<T>(az: EstadoAzar, opciones: readonly { valor: T; peso: number }[]): T {
  const total = opciones.reduce((s, o) => s + Math.max(0, o.peso), 0);
  if (total <= 0) return opciones[0].valor;
  let r = siguiente(az) * total;
  for (const o of opciones) {
    r -= Math.max(0, o.peso);
    if (r < 0) return o.valor;
  }
  return opciones[opciones.length - 1].valor;
}

/** Cantidad de sucesos de una distribución de Poisson con media `media` (para conteos chicos). */
export function poisson(az: EstadoAzar, media: number): number {
  if (media <= 0) return 0;
  if (media > 40) {
    // Para medias grandes, aproximación normal (más rápida y suficiente).
    return Math.max(0, Math.round(media + Math.sqrt(media) * normal(az)));
  }
  const l = Math.exp(-media);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= siguiente(az);
  } while (p > l);
  return k - 1;
}

/** Redondeo probabilístico: 2,3 da 2 el 70% de las veces y 3 el 30%. Evita perder fracciones. */
export function redondeoAleatorio(az: EstadoAzar, x: number): number {
  const piso = Math.floor(x);
  return piso + (siguiente(az) < x - piso ? 1 : 0);
}
