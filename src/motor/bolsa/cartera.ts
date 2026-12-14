// Tus acciones en la bolsa: comprar, vender, cobrar dividendos y cuánto valen. Se pagan con tu plata personal
// (no con la de tu empresa), con comisión del agente de bolsa e impuestos según el país donde vivís.

import { MERCADOS_BOLSA } from '../../datos/bolsa';
import { PAISES } from '../../datos/paises';
import { monedaDe } from '../contexto';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { EmpresaPublica, EstadoPartida, PosicionBolsa, Suceso } from '../tipos';
import { tipoDeCambioDe } from './mercado';

/** Hasta qué parte de una empresa se puede comprar por la bolsa (más, es una compra de la empresa: otra fase). */
export const TOPE_PARTICIPACION = 0.15;
/** Pasado este porcentaje, hay que avisarle al mercado (y el precio lo siente). */
export const AVISO_PARTICIPACION = 0.05;

export interface ResultadoBolsa {
  ok: boolean;
  mensaje: string;
  pasos?: string[];
}

/** Convierte un monto de la moneda de la bolsa de `pais` a la moneda de tu país. */
export function aMonedaFundador(p: EstadoPartida, pais: EmpresaPublica['pais'], monto: number): Centavos {
  return redondear((monto * tipoDeCambioDe(p.mundo, p.fundador.pais)) / tipoDeCambioDe(p.mundo, pais));
}

export function empresaPublica(p: EstadoPartida, id: string): EmpresaPublica | undefined {
  return p.bolsa.empresas.find((e) => e.id === id);
}

export function posicion(p: EstadoPartida, id: string): PosicionBolsa | undefined {
  return p.fundador.cartera.find((x) => x.empresaId === id);
}

/** Precio al que se compra o se vende una cantidad (una orden grande mueve el precio). */
export function precioDeOrden(e: EmpresaPublica, acciones: number, compra: boolean): number {
  const impacto = 0.5 * (acciones / e.acciones);
  return e.precio * (compra ? 1 + impacto : 1 - impacto);
}

/** Lo que costaría comprar esa cantidad (en tu moneda), con la comisión. */
export function costoCompra(p: EstadoPartida, e: EmpresaPublica, acciones: number): { total: Centavos; precio: number; comision: Centavos; pasos: string[] } {
  const M = MERCADOS_BOLSA[e.pais];
  const precio = precioDeOrden(e, acciones, true);
  const bruto = precio * acciones;
  const comision = redondear(aMonedaFundador(p, e.pais, bruto * M.comision));
  const total = aMonedaFundador(p, e.pais, bruto) + comision;
  const mb = PAISES[e.pais].moneda;
  const mf = monedaDe(p.fundador.pais);
  const pasos = [`${formatoNumero(acciones, 0)} acciones × ${formatoMoneda(redondear(precio), mb, true)} = ${formatoMoneda(redondear(bruto), mb)}.`];
  if (precio > e.precio * 1.001) pasos.push(`Es una orden grande para esta empresa: comprar tanto sube el precio (${formatoPorcentaje(precio / e.precio - 1, 1)} más caro que la última operación).`);
  if (mb !== mf) pasos.push(`En tu moneda, al tipo de cambio de hoy: ${formatoMoneda(total - comision, mf)}.`);
  pasos.push(`Comisión del agente de bolsa (${formatoPorcentaje(M.comision, 1)}): ${formatoMoneda(comision, mf)}.`);
  return { total, precio, comision, pasos };
}

export function comprarAcciones(p: EstadoPartida, empresaId: string, acciones: number): ResultadoBolsa {
  const e = empresaPublica(p, empresaId);
  if (!e || e.estado !== 'cotiza') return { ok: false, mensaje: 'Esa empresa no cotiza.' };
  if (e.empresaId) return { ok: false, mensaje: 'Es tu empresa: tus acciones están en Inversores y socios.' };
  const n = Math.floor(acciones);
  if (!(n >= 1)) return { ok: false, mensaje: 'Elegí cuántas acciones comprar.' };
  const f = p.fundador;
  const pos = posicion(p, empresaId);
  const tenidas = pos?.acciones ?? 0;
  if ((tenidas + n) / e.acciones > TOPE_PARTICIPACION + 1e-12) {
    return { ok: false, mensaje: `Por la bolsa se puede llegar hasta el ${formatoPorcentaje(TOPE_PARTICIPACION, 0)} de una empresa. Para quedarte con más hay que comprarla entera o hacer una oferta a todos los accionistas.` };
  }
  const c = costoCompra(p, e, n);
  const moneda = monedaDe(f.pais);
  if (c.total > f.caja) return { ok: false, mensaje: `No te alcanza: cuesta ${formatoMoneda(c.total, moneda)} y tenés ${formatoMoneda(Math.max(0, f.caja), moneda)}.`, pasos: c.pasos };
  f.caja -= c.total;
  f.mes.inversiones = (f.mes.inversiones ?? 0) - c.total;
  if (pos) {
    pos.acciones += n;
    pos.costo += c.total;
  } else f.cartera.push({ empresaId, acciones: n, costo: c.total, semana: p.semana });
  // Comprar mucho sube el precio para todos.
  e.precio = c.precio;
  const parte = (tenidas + n) / e.acciones;
  const pasos = [...c.pasos];
  if (parte >= AVISO_PARTICIPACION && tenidas / e.acciones < AVISO_PARTICIPACION) {
    pasos.push(`Pasaste el ${formatoPorcentaje(AVISO_PARTICIPACION, 0)} de ${e.nombre}: por ley hay que avisarle al mercado. Todos se enteran de que estás comprando.`);
    e.precio *= 1.03;
  }
  return { ok: true, mensaje: `Compraste ${formatoNumero(n, 0)} acciones de ${e.nombre} por ${formatoMoneda(c.total, moneda)}.`, pasos };
}

/** Lo que cobrarías al vender (en tu moneda): bruto, comisión, impuesto y neto. */
export function resultadoVenta(p: EstadoPartida, e: EmpresaPublica, pos: PosicionBolsa, acciones: number): { neto: Centavos; impuesto: Centavos; comision: Centavos; ganancia: Centavos; precio: number; pasos: string[] } {
  const M = MERCADOS_BOLSA[e.pais];
  const precio = e.estado === 'cotiza' ? precioDeOrden(e, acciones, false) : e.precio;
  const bruto = aMonedaFundador(p, e.pais, precio * acciones);
  const comision = redondear(bruto * M.comision);
  const costo = redondear((pos.costo * acciones) / pos.acciones);
  const ganancia = bruto - comision - costo;
  const reglas = MERCADOS_BOLSA[p.fundador.pais].impuestos;
  const tasa = e.pais === p.fundador.pais ? reglas.gananciaLocal : reglas.gananciaAfuera;
  const impuesto = redondear(Math.max(0, ganancia) * tasa);
  const neto = bruto - comision - impuesto;
  const mf = monedaDe(p.fundador.pais);
  const pasos = [
    `${formatoNumero(acciones, 0)} acciones × ${formatoMoneda(redondear(precio), PAISES[e.pais].moneda, true)} = ${formatoMoneda(bruto, mf)} en tu moneda.`,
    `Comisión (${formatoPorcentaje(M.comision, 1)}): − ${formatoMoneda(comision, mf)}.`,
    `Te habían costado ${formatoMoneda(costo, mf)}: ${ganancia >= 0 ? 'ganancia' : 'pérdida'} de ${formatoMoneda(Math.abs(ganancia), mf)}.`,
    tasa > 0 ? `Impuesto a la ganancia (${formatoPorcentaje(tasa, 0)}): − ${formatoMoneda(impuesto, mf)}.` : 'Vivís en la Argentina y es una acción de la bolsa local: la ganancia no paga impuesto.',
    `Te quedan ${formatoMoneda(neto, mf)}.`,
  ];
  return { neto, impuesto, comision, ganancia, precio, pasos };
}

export function venderAcciones(p: EstadoPartida, empresaId: string, acciones: number): ResultadoBolsa {
  const e = empresaPublica(p, empresaId);
  const pos = posicion(p, empresaId);
  if (!e || !pos) return { ok: false, mensaje: 'No tenés acciones de esa empresa.' };
  if (e.estado !== 'cotiza') return { ok: false, mensaje: 'Esa empresa ya no cotiza: sus acciones no se pueden vender.' };
  const n = Math.min(pos.acciones, Math.floor(acciones));
  if (!(n >= 1)) return { ok: false, mensaje: 'Elegí cuántas acciones vender.' };
  const r = resultadoVenta(p, e, pos, n);
  const f = p.fundador;
  f.caja += r.neto;
  f.mes.inversiones = (f.mes.inversiones ?? 0) + r.neto;
  pos.costo -= redondear((pos.costo * n) / pos.acciones);
  pos.acciones -= n;
  if (pos.acciones <= 0) f.cartera = f.cartera.filter((x) => x !== pos);
  e.precio = r.precio;
  return { ok: true, mensaje: `Vendiste ${formatoNumero(n, 0)} acciones de ${e.nombre}: te quedan ${formatoMoneda(r.neto, monedaDe(f.pais))} limpios.`, pasos: r.pasos };
}

/** Lo que valen tus acciones hoy, en tu moneda. */
export function valorCartera(p: EstadoPartida): Centavos {
  let total = 0;
  for (const pos of p.fundador.cartera) {
    const e = empresaPublica(p, pos.empresaId);
    if (!e || e.estado !== 'cotiza') continue;
    total += aMonedaFundador(p, e.pais, e.precio * pos.acciones);
  }
  return total;
}

/** Cobra los dividendos de las acciones que tenés (descontado el impuesto). */
export function cobrarDividendos(p: EstadoPartida, pagos: { empresaId: string; porAccion: number }[]): Suceso[] {
  const f = p.fundador;
  const reglas = MERCADOS_BOLSA[f.pais].impuestos;
  const moneda = monedaDe(f.pais);
  let total = 0;
  const pasos: string[] = [];
  for (const d of pagos) {
    const pos = posicion(p, d.empresaId);
    const e = empresaPublica(p, d.empresaId);
    if (!pos || !e) continue;
    const bruto = aMonedaFundador(p, e.pais, d.porAccion * pos.acciones);
    const neto = bruto - redondear(bruto * reglas.dividendos);
    if (neto <= 0) continue;
    total += neto;
    pasos.push(`${e.nombre}: ${formatoMoneda(bruto, moneda)} menos ${formatoPorcentaje(reglas.dividendos, 0)} de impuesto = ${formatoMoneda(neto, moneda)}.`);
  }
  if (total <= 0) return [];
  f.caja += total;
  f.mes.dividendosNetos += total;
  return [{ tipo: 'empresa', titulo: `Cobraste ${formatoMoneda(total, moneda)} de dividendos`, texto: 'Las empresas de tu cartera repartieron parte de lo que ganaron en el trimestre.', frena: false, pasos }];
}
