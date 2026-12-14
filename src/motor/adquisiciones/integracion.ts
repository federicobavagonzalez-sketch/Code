// Integración y fusiones (Fase 6, parte 3).
//
// - Tu empresa (la que manejás) puede comprar a un competidor de su mercado con su caja: el competidor cierra, sus
//   clientes se reparten entre los que quedan (vos, el más grande, te llevás la mayor parte) y lo pagado por encima de
//   sus bienes queda como "valor llave" en el balance.
// - Dos empresas de tu holding del mismo sector se pueden fusionar: suman ventas, caja y deuda, ahorran costos, pero
//   juntar dos culturas cuesta plata y a veces sale mal.

import { COMPRA_COMPETIDOR, FUSION } from '../../datos/mercadoEmpresas';
import { sectorDeRubro } from '../bolsa/mercado';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { deUSD, limitar, monedaDe } from '../contexto';
import { parteAcciones } from '../empresa/holding';
import { competidoresActivos } from '../mercado/demanda';
import { sucede } from '../nucleo/azar';
import { formatoMoneda, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Competidor, Empresa, EstadoPartida, Mercado, Suceso } from '../tipos';
import type { Resultado } from './compra';

// ---------------- Comprar un competidor ----------------

export interface PrecioCompetidor {
  ventasAnuales: Centavos;
  valor: Centavos;
  precio: Centavos;
  pasos: string[];
}

function ventasAnualesTuyas(e: Empresa): Centavos {
  const ult = e.historial.slice(-3);
  if (ult.length === 0) return 0;
  return redondear((estadoResultados(sumarMovimientos(ult)).ventas * 12) / ult.length);
}

/** Cuánto vende el competidor (estimado por su parte del mercado contra la tuya), cuánto vale y cuánto piden. */
export function precioCompetidor(p: EstadoPartida, e: Empresa, m: Mercado, c: Competidor): PrecioCompetidor | null {
  const moneda = monedaDe(e.pais);
  const tuyas = ventasAnualesTuyas(e);
  if (tuyas <= 0 || e.historial.length < 3) return null;
  const relacion = limitar(c.participacion / Math.max(m.participacion, 0.03), 0, 10);
  const ventasAnuales = redondear(tuyas * relacion);
  const margen = c.margen + (c.precio - 1) * 0.45;
  const caja = Math.max(0, deUSD(p, e.pais, c.cajaUSD));
  const negocio = margen > 0 ? redondear(ventasAnuales * margen * COMPRA_COMPETIDOR.vecesEbitda) : redondear(ventasAnuales * COMPRA_COMPETIDOR.vecesVentasSiPierde);
  const valor = negocio + caja;
  const precio = redondear((valor * (1 + COMPRA_COMPETIDOR.prima)) / 1000) * 1000;
  return {
    ventasAnuales,
    valor,
    precio,
    pasos: [
      `Tiene ${formatoPorcentaje(c.participacion, 0)} del mercado y vos ${formatoPorcentaje(m.participacion, 0)}: con tus ventas (${formatoMoneda(tuyas, moneda)} por año), vende unos ${formatoMoneda(ventasAnuales, moneda)}.`,
      margen > 0 ? `Gana cerca de ${formatoPorcentaje(margen, 0)} de lo que vende: el negocio vale ${COMPRA_COMPETIDOR.vecesEbitda} veces eso, ${formatoMoneda(negocio, moneda)}.` : `Pierde plata: el negocio vale poco, ${formatoMoneda(negocio, moneda)} (sus clientes y su marca).`,
      `Más su caja: ${formatoMoneda(caja, moneda)}. Vale ${formatoMoneda(valor, moneda)}.`,
      `Sus dueños piden ${formatoPorcentaje(COMPRA_COMPETIDOR.prima, 0)} más para vender: ${formatoMoneda(precio, moneda)}.`,
    ],
  };
}

export function comprarCompetidor(p: EstadoPartida, empresaId: string, mercadoId: string, competidorId: string): Resultado {
  const e = p.empresas.find((x) => x.id === empresaId);
  if (!e || e.estado !== 'operando') return { ok: false, mensaje: 'Solo la empresa que manejás puede comprar a un competidor.' };
  const m = e.mercados.find((x) => x.id === mercadoId);
  const c = m?.competidores.find((x) => x.id === competidorId);
  if (!m || !c || c.estado !== 'activo') return { ok: false, mensaje: 'Ese competidor ya no existe.' };
  const ultima = e.compras?.at(-1);
  if (ultima != null && p.semana - ultima < COMPRA_COMPETIDOR.semanasEspera) return { ok: false, mensaje: `Todavía estás integrando la última compra: esperá ${Math.ceil((COMPRA_COMPETIDOR.semanasEspera - (p.semana - ultima)) / 4.33)} meses.` };
  const pc = precioCompetidor(p, e, m, c);
  if (!pc) return { ok: false, mensaje: 'Todavía no hay números para comparar: esperá a tener tres meses de ventas.' };
  const moneda = monedaDe(e.pais);
  if (pc.precio > e.libro.saldos.caja) return { ok: false, mensaje: `Piden ${formatoMoneda(pc.precio, moneda)} y la empresa tiene ${formatoMoneda(Math.max(0, e.libro.saldos.caja), moneda)} de caja.`, pasos: pc.pasos };
  mover(e.libro, p.semana, `Compra de ${c.nombre}`, 'llave', 'caja', pc.precio, 'inversion');
  c.estado = 'cerrado';
  e.compras = [...(e.compras ?? []), p.semana];
  const quedan = competidoresActivos(m).length;
  const s: Suceso = {
    tipo: 'competencia',
    titulo: `Compraste a ${c.nombre}`,
    texto: `Pagaste ${formatoMoneda(pc.precio, moneda)} con la caja de la empresa. ${c.nombre} cierra y sus clientes se reparten entre los que quedan (${quedan === 0 ? 'quedaste solo en el mercado' : `quedan ${quedan} competidores`}).`,
    frena: false,
    pasos: [...pc.pasos, 'Lo pagado queda en el balance como "valor llave": no es un gasto, es lo que vale el negocio que compraste.', 'Si el mercado queda atractivo, puede entrar alguien nuevo.'],
  };
  return { ok: true, mensaje: s.texto, pasos: s.pasos, sucesos: [s] };
}

// ---------------- Fusionar dos empresas del holding ----------------

/** Por qué no se pueden fusionar (o null si se puede). */
export function motivoNoFusion(p: EstadoPartida, a: Empresa | undefined, b: Empresa | undefined): string | null {
  if (!a || !b || a.id === b.id) return 'Elegí dos empresas distintas.';
  for (const e of [a, b]) {
    if (e.estado !== 'sinVos' || !e.gerencia || !e.externa) return `${e.nombre} no está en tu holding.`;
    if (e.financiamiento.cotizacion) return `${e.nombre} cotiza en bolsa.`;
    if (e.financiamiento.accionistas.some((x) => x.tipo !== 'fundador' && x.tipo !== 'pool' && x.acciones > 0) || parteAcciones(e) < 0.999) return `${e.nombre} tiene otros socios: para fusionarla tenés que tener el 100%.`;
    if (e.externa.biotec) return 'Las biotecnológicas no se fusionan desde acá.';
  }
  if (sectorDeRubro(a.rubro) !== sectorDeRubro(b.rubro)) return 'Solo se fusionan empresas del mismo sector (las sinergias salen de compartir clientes, compras y oficinas).';
  if (a.pais !== b.pais) return 'Solo se fusionan empresas del mismo país.';
  const costo = costoFusion(a, b);
  if (a.externa!.caja + b.externa!.caja < costo) return `Juntarlas cuesta ${formatoMoneda(costo, monedaDe(a.pais))} y entre las dos no tienen esa caja.`;
  void p;
  return null;
}

export function costoFusion(a: Empresa, b: Empresa): Centavos {
  return redondear(((a.externa?.ventasAnuales ?? 0) + (b.externa?.ventasAnuales ?? 0)) * FUSION.costo);
}

/** `b` se suma a `a`: queda una sola empresa con el nombre y el gerente de `a`. */
export function fusionar(p: EstadoPartida, aId: string, bId: string): Resultado {
  const a = p.empresas.find((x) => x.id === aId);
  const b = p.empresas.find((x) => x.id === bId);
  const motivo = motivoNoFusion(p, a, b);
  if (motivo) return { ok: false, mensaje: motivo };
  const xa = a!.externa!;
  const xb = b!.externa!;
  const moneda = monedaDe(a!.pais);
  const ventas = xa.ventasAnuales + xb.ventasAnuales;
  const peso = (x: number, y: number) => (ventas > 0 ? (x * xa.ventasAnuales + y * xb.ventasAnuales) / ventas : (x + y) / 2);
  const costo = costoFusion(a!, b!);
  const choque = sucede(p.azar.adquisiciones, FUSION.choque);
  const margenBase = peso(xa.margenBase ?? xa.margen, xb.margenBase ?? xb.margen) + FUSION.sinergia;
  xa.margen = peso(xa.margen, xb.margen) + FUSION.sinergia - (choque ? FUSION.choqueMargen : 0);
  xa.margenBase = limitar(margenBase, -0.05, 0.4);
  xa.crecimiento = peso(xa.crecimiento, xb.crecimiento) - (choque ? FUSION.choqueCrecimiento : 0);
  if (xa.crecimientoBase != null || xb.crecimientoBase != null) xa.crecimientoBase = peso(xa.crecimientoBase ?? 0.06, xb.crecimientoBase ?? 0.06);
  xa.ventasAnuales = ventas;
  xa.caja = xa.caja + xb.caja - costo;
  xa.deuda = (xa.deuda ?? 0) + (xb.deuda ?? 0);
  if (xa.caja < 0) {
    xa.deuda -= xa.caja;
    xa.caja = 0;
  }
  // Lo que pusiste en cada una suma (para los impuestos el día que vendas).
  a!.financiamiento.accionistas[0].aportado += b!.financiamiento.accionistas[0].aportado;
  // El valor se recalcula al cierre del mes; hasta entonces, la suma de las dos.
  xa.valor = xa.valor + xb.valor - costo;
  xa.ajuste = xa.ajuste && xb.ajuste ? peso(xa.ajuste, xb.ajuste) : xa.ajuste ?? xb.ajuste;
  a!.gerencia!.dividendosCobrados += b!.gerencia!.dividendosCobrados;
  a!.gerencia!.inicio = { semana: p.semana, ventasAnuales: ventas, valor: xa.valor };
  b!.estado = 'cerrada';
  b!.semanaFin = p.semana;
  b!.motivoFin = `Se fusionó con ${a!.nombre}`;
  b!.externa = { ...xb, valor: 0 };
  b!.gerencia = null;
  for (const eo of p.mercadoEmpresas?.earnouts ?? []) if (eo.empresaId === b!.id) eo.empresaId = a!.id;
  const s: Suceso = {
    tipo: 'empresa',
    titulo: `${b!.nombre} se fusionó con ${a!.nombre}`,
    texto: `Queda una sola empresa, ${a!.nombre}, a cargo de ${a!.gerencia!.gerente.nombre}. ${choque ? 'Las culturas chocaron: hay peleas y renuncias, y por un tiempo crece y gana menos.' : 'La integración anduvo bien.'}`,
    frena: true,
    pasos: [
      `Ventas juntas: ${formatoMoneda(ventas, moneda)} por año.`,
      `Juntarlas (indemnizaciones, sistemas, mudanzas) costó ${formatoMoneda(costo, moneda)}, ${formatoPorcentaje(FUSION.costo, 0)} de las ventas.`,
      `Ahorro de costos (oficinas, compras, administración): +${formatoPorcentaje(FUSION.sinergia, 0)} de margen.`,
      choque ? `Choque de culturas: −${formatoPorcentaje(FUSION.choqueCrecimiento, 0)} de crecimiento y −${formatoPorcentaje(FUSION.choqueMargen, 0)} de margen, que se van recuperando.` : `Las culturas no chocaron (pasa en ${formatoPorcentaje(1 - FUSION.choque, 0)} de los casos).`,
    ],
  };
  return { ok: true, mensaje: s.texto, pasos: s.pasos, sucesos: [s] };
}
