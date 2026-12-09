// "¿De dónde sale?": cada número importante viaja con los pasos de su cuenta.

import type { MonedaId } from './dinero';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from './dinero';

export type Unidad = 'dinero' | 'porcentaje' | 'numero' | 'veces' | 'meses' | 'semanas' | 'dias' | 'estrellas' | 'texto';

export interface Metrica {
  id: string;
  nombre: string;
  valor: number;
  unidad: Unidad;
  moneda?: MonedaId;
  decimales?: number;
  /** Pasos de la cuenta, en castellano, con los números ya formateados. */
  explicacion: string[];
  /** Término del glosario relacionado (para explicar la palabra). */
  termino?: string;
  /** Cómo leerlo: bien (verde), alerta (rojo) o neutro. */
  tono?: 'bien' | 'alerta' | 'neutro';
  /** Texto alternativo cuando el valor no tiene sentido todavía (por ejemplo, sin clientes). */
  textoValor?: string;
}

export function formatoValor(valor: number, unidad: Unidad, moneda: MonedaId = 'USD', decimales?: number): string {
  switch (unidad) {
    case 'dinero':
      return formatoMoneda(valor, moneda);
    case 'porcentaje':
      return formatoPorcentaje(valor, decimales ?? 1);
    case 'veces':
      return formatoNumero(valor, decimales ?? 1) + '×';
    case 'meses':
      return formatoNumero(valor, decimales ?? 1) + ' meses';
    case 'semanas':
      return formatoNumero(valor, decimales ?? 0) + ' semanas';
    case 'dias':
      return formatoNumero(valor, decimales ?? 1) + ' días';
    case 'estrellas':
      return formatoNumero(valor, decimales ?? 1) + ' ★';
    default:
      return formatoNumero(valor, decimales ?? 0);
  }
}

export function metrica(
  id: string,
  nombre: string,
  valor: number,
  unidad: Unidad,
  explicacion: string[],
  extra: Partial<Omit<Metrica, 'id' | 'nombre' | 'valor' | 'unidad' | 'explicacion'>> = {},
): Metrica {
  return { id, nombre, valor: Number.isFinite(valor) ? valor : 0, unidad, explicacion, ...extra };
}

/** Valor con su explicación (para valuaciones y cálculos de decisiones). */
export interface ValorExplicado {
  valor: number;
  pasos: string[];
}
