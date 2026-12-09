// Cuánto vale una empresa: por sus números (cada familia tiene su forma), como mínimo su
// patrimonio, y mientras esté vigente, la valuación de su última ronda con precio.

import { totalPatrimonio } from '../contabilidad/libro';
import { monedaDe } from '../contexto';
import { familiaDe } from '../familias';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { ValorExplicado } from '../nucleo/explicacion';
import type { Empresa, EstadoPartida } from '../tipos';

/** Valuación de referencia para rondas y aportes: lo que vale por su negocio o, como mínimo, su patrimonio. */
export function valuacion(p: EstadoPartida, e: Empresa): ValorExplicado {
  const moneda = monedaDe(e.pais);
  if (e.estado === 'sinVos' && e.externa) {
    return { valor: e.externa.valor, pasos: ['La empresa sigue sin vos: se estima con sus ventas, su crecimiento y su margen (con menos detalle que cuando la manejabas).'] };
  }
  const v = familiaDe(e).valuar(p, e);
  let valor = v.valor;
  const pasos = [...v.pasos];
  const patrimonio = Math.max(0, totalPatrimonio(e.libro));
  if (patrimonio > valor) {
    valor = patrimonio;
    pasos.push(`Pero como mínimo vale su patrimonio contable (lo aportado menos lo perdido): ${formatoMoneda(patrimonio, moneda)}.`);
  }
  const marca = marcaVigente(p, e);
  if (marca && marca.valor > valor) {
    valor = marca.valor;
    pasos.push(...marca.pasos, `Mientras la marca de la última ronda sea mayor que lo que valen sus números, se usa la marca: ${formatoMoneda(valor, moneda)}.`);
  }
  return { valor, pasos };
}

/** Valuación de la última ronda con precio, ajustada por el tiempo y por cómo está la empresa. */
export function marcaVigente(p: EstadoPartida, e: Empresa): { valor: Centavos; pasos: string[] } | null {
  const m = e.financiamiento.marca;
  if (!m) return null;
  const moneda = monedaDe(e.pais);
  const meses = (p.semana - m.semana) / 4.33;
  let factor = meses <= 12 ? 1 : Math.max(0, 1 - 0.02 * (meses - 12));
  const pasos = [`Última ronda con precio (${m.etapa}): ${formatoMoneda(m.postMoney, moneda)} después de la plata, hace ${formatoNumero(meses, 0)} meses.`];
  if (meses > 12) pasos.push(`Pasó más de un año sin ronda nueva: la marca baja 2% por mes (${formatoPorcentaje(factor, 0)} de la original).`);
  const { meses: caja, consumoMensual } = mesesDeCaja(e);
  if (consumoMensual > 0 && caja < 3) {
    factor *= 0.5;
    pasos.push('Le quedan menos de 3 meses de caja: los inversores la marcan a la mitad.');
  }
  return { valor: redondear(m.postMoney * factor), pasos };
}

/** Meses de caja que quedan al ritmo de los últimos tres meses (Infinity si no se pierde plata). */
export function mesesDeCaja(e: Empresa): { meses: number; consumoMensual: Centavos } {
  const ult = e.historial.slice(-3);
  if (ult.length === 0) return { meses: Infinity, consumoMensual: 0 };
  const variacion = (ult[ult.length - 1].cajaFinal - ult[0].cajaInicial) / ult.length;
  if (variacion >= 0) return { meses: Infinity, consumoMensual: 0 };
  return { meses: Math.max(0, e.libro.saldos.caja) / -variacion, consumoMensual: redondear(-variacion) };
}
