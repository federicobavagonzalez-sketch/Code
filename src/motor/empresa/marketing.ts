// Marketing: cada canal tiene costo por contacto, techo y demora. Rinde cada vez menos:
// duplicar el gasto no duplica los resultados. La marca (conocimiento) se olvida de a poco.

import type { DatosCanal } from '../../datos/tipos';
import { desdeUSD, limitar, monedaDe, RUBROS } from '../contexto';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Empresa, EstadoMarketing, EstadoPartida } from '../tipos';
import { bonusCargo } from './equipo';
import { gastar } from './finanzas';

export function crearMarketing(e: Pick<Empresa, 'rubro'>): EstadoMarketing {
  const presupuestos: Record<string, Centavos> = {};
  const gastoEfectivo: Record<string, number> = {};
  for (const c of RUBROS[e.rubro].canales) {
    presupuestos[c.id] = 0;
    gastoEfectivo[c.id] = 0;
  }
  return { presupuestos, gastoEfectivo, conocimiento: 0.01 };
}

export function canal(e: Empresa, id: string): DatosCanal {
  const c = RUBROS[e.rubro].canales.find((x) => x.id === id);
  if (!c) throw new Error(`Canal desconocido: ${id}`);
  return c;
}

/** Gasta el presupuesto de la semana y actualiza el "gasto efectivo" (los canales tardan en rendir). */
export function semanaMarketing(p: EstadoPartida, e: Empresa): Centavos {
  let total = 0;
  const sinCaja = e.libro.saldos.caja <= 0 || e.mora.vencido > 0;
  for (const c of RUBROS[e.rubro].canales) {
    const presupuesto = e.marketing.presupuestos[c.id] ?? 0;
    // Si no hay caja, las agencias y plataformas cortan el servicio: no se gasta.
    const gasto = sinCaja ? 0 : redondear(presupuesto * MESES_POR_SEMANA);
    if (gasto > 0) gastar(p, e, 'marketing', gasto, `Marketing: ${c.nombre}`, { iva: true });
    total += gasto;
    const ge = e.marketing.gastoEfectivo[c.id] ?? 0;
    e.marketing.gastoEfectivo[c.id] = ge + (gasto - ge) / Math.max(1, c.demora);
  }
  return total;
}

export interface EfectoCanal {
  contactos: number;
  maximo: number;
  costoContacto: Centavos;
  pasos: string[];
}

/**
 * Contactos que trae un canal en la semana: tope × (1 − e^(−gasto / (tope × costo por contacto))).
 * Con poco gasto, cada peso trae lo mismo; cerca del tope, cada peso trae cada vez menos.
 */
export function efectoCanal(p: EstadoPartida, e: Empresa, c: DatosCanal, poblacionSemanal: number, multiplicadorCosto = 1): EfectoCanal {
  const moneda = monedaDe(e.pais);
  const maximo = c.techo * poblacionSemanal;
  const bonus = bonusCargo(e, 'marketing');
  const costoContacto = redondear(desdeUSD(p, e.pais, c.costoPorContactoUSD, c.nivelPrecio) * multiplicadorCosto * (1 - bonus * 0.6));
  const gasto = e.marketing.gastoEfectivo[c.id] ?? 0;
  const contactos = maximo > 0 && costoContacto > 0 ? maximo * (1 - Math.exp(-gasto / (maximo * costoContacto))) : 0;
  const pasos = [
    `Gasto efectivo semanal: ${formatoMoneda(gasto, moneda)} (el canal tarda ~${c.demora} semana(s) en rendir del todo)`,
    `Costo por contacto con poco gasto: ${formatoMoneda(costoContacto, moneda)}${bonus > 0 ? ' (mejorado por tu responsable de marketing)' : ''}`,
    `Tope del canal: ${formatoNumero(maximo, 0)} contactos por semana (${formatoPorcentaje(c.techo, 0)} del público disponible)`,
    `Resultado: ${formatoNumero(contactos, 1)} contactos por semana (rendimientos decrecientes)`,
  ];
  return { contactos, maximo, costoContacto, pasos };
}

/** La marca: se construye con los contactos y con el boca en boca, y se olvida un poco cada semana. */
export function actualizarConocimiento(e: Empresa, alcanceSemanal: number, olvidoSemanal = 0.015): void {
  const k = e.marketing.conocimiento;
  const nuevo = k * (1 - olvidoSemanal) + (1 - k) * limitar(alcanceSemanal, 0, 0.5);
  e.marketing.conocimiento = limitar(nuevo, 0.001, 0.98);
}

export function presupuestoMensualTotal(e: Empresa): Centavos {
  return Object.values(e.marketing.presupuestos).reduce((s, x) => s + x, 0);
}
