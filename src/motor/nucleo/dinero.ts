// Dinero: siempre en centavos enteros, para que no aparezcan centavos fantasma.
// Formato de números al estilo rioplatense: 1.234.567,89

export type Centavos = number;
export type MonedaId = 'ARS' | 'USD';

export const SIMBOLO: Record<MonedaId, string> = { ARS: '$', USD: 'US$' };

/** De unidades (por ejemplo 12,50 dólares) a centavos enteros. */
export function centavos(unidades: number): Centavos {
  if (!Number.isFinite(unidades)) throw new Error(`Monto no finito: ${unidades}`);
  return Math.round(unidades * 100);
}

export function unidades(c: Centavos): number {
  return c / 100;
}

/** Redondea cualquier cálculo a centavos enteros. */
export function redondear(c: number): Centavos {
  if (!Number.isFinite(c)) throw new Error(`Monto no finito: ${c}`);
  return Math.round(c);
}

function agruparMiles(entero: string): string {
  let res = '';
  for (let i = 0; i < entero.length; i++) {
    const desdeElFinal = entero.length - i;
    res += entero[i];
    if (desdeElFinal > 1 && desdeElFinal % 3 === 1) res += '.';
  }
  return res;
}

/** Número con separador de miles "." y decimales ",". */
export function formatoNumero(n: number, decimales = 0): string {
  if (!Number.isFinite(n)) return '—';
  const negativo = n < 0;
  const fijo = Math.abs(n).toFixed(decimales);
  const [ent, dec] = fijo.split('.');
  const texto = agruparMiles(ent) + (dec ? ',' + dec : '');
  return (negativo ? '−' : '') + texto;
}

/** Monto completo: "$ 1.234.567" (sin centavos si el monto es grande). */
export function formatoMoneda(c: Centavos, moneda: MonedaId, conCentavos = false): string {
  const u = unidades(c);
  const dec = conCentavos || (Math.abs(u) < 100 && Math.round(u) !== u) ? 2 : 0;
  const neg = u < 0;
  return (neg ? '−' : '') + SIMBOLO[moneda] + ' ' + formatoNumero(Math.abs(u), dec);
}

/** Monto abreviado: "$ 12,3 M", "US$ 850 k". Para tableros y gráficos. */
export function formatoMonedaCorto(c: Centavos, moneda: MonedaId): string {
  const u = unidades(c);
  const a = Math.abs(u);
  const neg = u < 0 ? '−' : '';
  const s = SIMBOLO[moneda] + ' ';
  if (a >= 1e12) return `${neg}${s}${formatoNumero(a / 1e12, 1)} B`; // billón = millón de millones
  if (a >= 1e9) return `${neg}${s}${formatoNumero(a / 1e9, 2)} mil M`;
  if (a >= 1e6) return `${neg}${s}${formatoNumero(a / 1e6, a >= 1e8 ? 0 : 1)} M`;
  if (a >= 1e4) return `${neg}${s}${formatoNumero(a / 1e3, 0)} k`;
  return `${neg}${s}${formatoNumero(a, 0)}`;
}

export function formatoPorcentaje(fraccion: number, decimales = 1): string {
  if (!Number.isFinite(fraccion)) return '—';
  return formatoNumero(fraccion * 100, decimales) + '%';
}

/** Reparte un monto en partes enteras proporcionales a pesos, sin perder ni crear centavos. */
export function repartir(total: Centavos, pesos: number[]): Centavos[] {
  const suma = pesos.reduce((s, p) => s + Math.max(0, p), 0);
  if (suma <= 0 || pesos.length === 0) return pesos.map((_, i) => (i === 0 ? total : 0));
  const partes = pesos.map((p) => Math.floor((total * Math.max(0, p)) / suma));
  let resto = total - partes.reduce((s, x) => s + x, 0);
  // El resto (unos pocos centavos) va a las partes con más peso.
  const orden = pesos.map((p, i) => ({ p, i })).sort((x, y) => y.p - x.p || x.i - y.i);
  let k = 0;
  while (resto !== 0 && orden.length > 0) {
    const paso = resto > 0 ? 1 : -1;
    partes[orden[k % orden.length].i] += paso;
    resto -= paso;
    k++;
  }
  return partes;
}
