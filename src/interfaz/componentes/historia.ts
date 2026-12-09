// Ayudas para armar gráficos con la historia mensual de una empresa.

import { estadoResultados, type CierreMensual, type EstadoResultados } from '../../motor/contabilidad/libro';
import { MESES } from '../../motor/nucleo/calendario';
import type { Empresa } from '../../motor/tipos';

export function etiquetaMes(c: { mes: number; anio: number }): string {
  return `${MESES[c.mes].slice(0, 3)} ${String(c.anio).slice(2)}`;
}

/** Últimos `n` cierres mensuales con su etiqueta. */
export function ultimosMeses(e: Empresa, n = 24): { cierres: CierreMensual[]; etiquetas: string[] } {
  const cierres = e.historial.slice(-n);
  return { cierres, etiquetas: cierres.map(etiquetaMes) };
}

export function resultadosDe(cierres: CierreMensual[]): EstadoResultados[] {
  return cierres.map((c) => estadoResultados(c.movimientos));
}

/** Valores de dinero (centavos) a unidades, para graficar. */
export const aUnidades = (c: number) => c / 100;
