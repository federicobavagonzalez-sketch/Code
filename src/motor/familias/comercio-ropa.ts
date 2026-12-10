// Familia 4 · Comercio físico — rubro Tienda de ropa (C2).
// Dos temporadas por año. La colección se compra meses antes sin saber si va a gustar; se sabe a
// las pocas semanas. Precio lleno, rebajas y liquidación; lo que sobra de moda se malvende a un
// outlet. Lo que se vende depende de la gente que pasa, de cuántos entran (vidriera, marca),
// de cuántos compran (precio, atención) y de que esté su talle.

import { PAISES } from '../../datos/paises';
import { RUBRO_ROPA } from '../../datos/rubros/ropa';
import type { DatosUbicacionComercio } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, ciudad, desdeUSD, fechaDe, importadoUSD, limitar, monedaDe, nuevoId } from '../contexto';
import { normal, poisson, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA, SEMANAS_POR_ANIO } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, comprarBienEnCuotas, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { Empresa, EstadoPartida, EstadoRopa, LocalRopa, Mercado, MesRopa, PedidoRopa, Suceso, TemporadaRopa } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const D = RUBRO_ROPA;
/** Semana del año en que empieza cada temporada: marzo y septiembre. */
const INICIOS = [9, 35];
export const LARGO_TEMPORADA = 26;
/** La obra (diseño, probadores, iluminación) se paga 40% al firmar y el resto en 6 cuotas. */
const ANTICIPO_OBRA = 0.4;
const CUOTAS_OBRA = 6;
/** Personas por cada millón de habitantes que puede atender un local antes de robarle clientes a otro tuyo. */
export const HABITANTES_POR_LOCAL = 800_000;

function op(e: Empresa): EstadoRopa {
  if (e.operacion.tipo !== 'ropa') throw new Error('La empresa no es una tienda de ropa');
  return e.operacion;
}

export function ubicacionRopa(id: string): DatosUbicacionComercio {
  return D.ubicaciones.find((u) => u.id === id) ?? D.ubicaciones[0];
}

function mercadoDe(e: Empresa, l: LocalRopa): Mercado {
  const m = e.mercados.find((x) => x.id === l.mercadoId);
  if (!m) throw new Error('Mercado del local no encontrado');
  return m;
}

function mesVacio(): MesRopa {
  return { ventas: 0, costo: 0, prendas: 0, pedidas: 0, personal: 0, rebajas: 0 };
}

function semanaLocalVacia(): LocalRopa['semana'] {
  return { peatones: 0, entran: 0, compran: 0, prendas: 0, basicos: 0, moda: 0, ventas: 0, costo: 0, sinTalle: 0, atencion: 0, lleno: 0 };
}

function abiertos(o: EstadoRopa): LocalRopa[] {
  return o.locales.filter((l) => l.estado === 'abierto');
}

// ---------------- Temporadas ----------------

export function inicioTemporada(n: number): number {
  return INICIOS[0] + LARGO_TEMPORADA * n;
}

/** Número de la temporada en curso en una semana. */
export function temporadaEn(semana: number): number {
  return Math.floor((semana - INICIOS[0]) / LARGO_TEMPORADA);
}

/** Otoño-invierno o primavera-verano según el hemisferio (en el sur, la temporada de marzo es de invierno). */
export function nombreTemporada(e: Empresa, n: number): 'oi' | 'pv' {
  const marzo = ((n % 2) + 2) % 2 === 0;
  const sur = PAISES[e.pais].hemisferio === 'sur';
  return marzo === sur ? 'oi' : 'pv';
}

export function textoTemporada(e: Empresa, n: number): string {
  return nombreTemporada(e, n) === 'oi' ? 'otoño-invierno' : 'primavera-verano';
}

export type FaseTemporada = 'lleno' | 'rebajas' | 'liquidacion';

export function faseTemporada(o: EstadoRopa, semana: number): FaseTemporada {
  const s = semana - inicioTemporada(o.temporada.n);
  if (s >= D.fases.lleno + D.fases.rebajas) return 'liquidacion';
  if (s >= D.fases.lleno || o.rebajas.adelantadas) return 'rebajas';
  return 'lleno';
}

/** Cuánta gente sale a comprar ropa según la semana del año (fiestas, vacaciones, enero flojo). */
function estacionalidad(e: Empresa, semanaDelAnio: number, semanaTemporada: number, fase: FaseTemporada): number {
  let f = 1;
  if (semanaDelAnio >= 47 && semanaDelAnio <= 51) f *= 1.55;
  else if (semanaDelAnio <= 3) f *= 0.85;
  if (e.pais === 'AR' && semanaDelAnio >= 40 && semanaDelAnio <= 41) f *= 1.25; // Día de la Madre
  if (e.pais === 'US' && semanaDelAnio >= 18 && semanaDelAnio <= 19) f *= 1.15; // Día de la Madre
  if (e.pais === 'AR' && semanaDelAnio >= 28 && semanaDelAnio <= 30) f *= 1.1; // vacaciones de invierno
  if (e.pais === 'US' && semanaDelAnio >= 31 && semanaDelAnio <= 33) f *= 1.15; // vuelta a clases
  if (semanaTemporada < 3) f *= 1.15; // colección nueva en la vidriera
  if (fase === 'rebajas') f *= 1.2;
  if (fase === 'liquidacion') f *= 1.05;
  return f;
}

/** Cuánto más (o menos) prendas sale una semana de la temporada frente a una semana común: fiestas, rebajas, colección nueva. */
function pulsoTemporada(e: Empresa, o: EstadoRopa, semana: number, semTemp: number, fase: FaseTemporada): number {
  const sda = ((semana % SEMANAS_POR_ANIO) + SEMANAS_POR_ANIO) % SEMANAS_POR_ANIO;
  // Con rebaja entra más gente, se lleva más prendas y se decide más rápido (la etiqueta más barata).
  const fm = D.fraccionModa;
  const rebaja = fase === 'lleno' ? 1 : fm * (1 - (fase === 'rebajas' ? o.rebajas.descuento : o.rebajas.liquidacion)) + (1 - fm) * (1 - o.rebajas.descuento * 0.5);
  const porPrecio = Math.pow(Math.max(0.2, rebaja), D.elasticidad[e.segmento] * 1.05);
  return estacionalidad(e, sda, semTemp, fase) * porPrecio * (fase === 'rebajas' ? 1.25 * 1.2 : fase === 'liquidacion' ? 1.15 * 1.3 : 1);
}

/** Cuánto baja (o sube) la conversión por el precio de la etiqueta frente al de los locales de al lado. */
function porEtiqueta(precioRelativo: number, elasticidad: number): number {
  return Math.pow(Math.max(0.2, precioRelativo), elasticidad * 0.7) * Math.exp(-1.5 * Math.max(0, precioRelativo - 1.2));
}

/** El pulso promedio de las 26 semanas de una temporada (la de invierno no tiene las fiestas). */
function pulsoMedio(e: Empresa, o: EstadoRopa, n: number): number {
  let suma = 0;
  for (let k = 0; k < LARGO_TEMPORADA; k++) {
    const fase: FaseTemporada = k >= D.fases.lleno + D.fases.rebajas ? 'liquidacion' : k >= D.fases.lleno ? 'rebajas' : 'lleno';
    suma += pulsoTemporada(e, o, inicioTemporada(n) + k, k, fase);
  }
  return suma / LARGO_TEMPORADA;
}

// ---------------- Precios y costos ----------------

export function precioReferencia(p: EstadoPartida, e: Empresa, linea: 'basico' | 'moda'): Centavos {
  const d = linea === 'basico' ? D.basicos : D.moda;
  return redondear(desdeUSD(p, e.pais, d.precioUSD * D.ajusteSegmento[e.segmento].precio, 'indumentaria'));
}

/** Costo por prenda según de dónde se compre. */
export function costoPrenda(p: EstadoPartida, e: Empresa, linea: 'basico' | 'moda', origen: PedidoRopa['origen']): Centavos {
  const d = linea === 'basico' ? D.basicos : D.moda;
  const usd = d.costoUSD * D.ajusteSegmento[e.segmento].costo * (1 - bonusCargo(e, 'finanzas') * 0.02) * (1 - p.fundador.contactos.proveedores / 2500);
  if (origen === 'importado') return redondear(importadoUSD(p, e.pais, usd * D.compra.importado.costo));
  const f = origen === 'mayorista' ? D.compra.mayorista.costo : origen === 'reposicion' ? D.compra.reposicion.costo : D.compra.taller.costo;
  return redondear(desdeUSD(p, e.pais, usd * f, 'indumentaria'));
}

export function semanasPedido(origen: PedidoRopa['origen']): number {
  return origen === 'importado' ? D.compra.importado.semanas : origen === 'mayorista' ? D.compra.mayorista.semanas : origen === 'reposicion' ? D.compra.reposicion.semanas : D.compra.taller.semanas;
}

/** Última semana para pedir la colección de la temporada que viene (tiene que estar lista cuando empieza). */
export function limitePedido(o: EstadoRopa, origen: 'taller' | 'importado'): number {
  return inicioTemporada(o.temporada.n + 1) - semanasPedido(origen);
}

/** Precio que paga el cliente en esta fase de la temporada. */
export function precioEfectivo(o: EstadoRopa, linea: 'basico' | 'moda', fase: FaseTemporada): Centavos {
  const lista = linea === 'basico' ? o.precios.basico : o.precios.moda;
  if (fase === 'lleno') return lista;
  if (linea === 'basico') return redondear(lista * (1 - o.rebajas.descuento * 0.5));
  return redondear(lista * (1 - (fase === 'rebajas' ? o.rebajas.descuento : o.rebajas.liquidacion)));
}

/** Parte de los clientes que encuentra su talle (curva de talles). */
export function curvaTalles(e: Empresa, o: EstadoRopa): number {
  const base = o.curva.sistema ? D.curva.estandar + (D.curva.datos - D.curva.estandar) * Math.min(1, o.curva.semanasDatos / 26) : D.curva.estandar;
  return Math.min(0.96, base + bonusCargo(e, 'producto') * 0.03);
}

/** Lo que sabe el equipo de diseño y compras: sube el acierto promedio y baja la lotería. */
export function efectoCompras(p: EstadoPartida, e: Empresa): { media: number; desvio: number } {
  const cap = Math.min(3, capacidadArea(p, e, 'compras').valor);
  const sabe = e.politicas.fundadorEnOperacion ? limitar((p.fundador.conocimiento.comercio - 40) / 400, -0.05, 0.12) : 0;
  return { media: 0.95 + cap * 0.04 + bonusCargo(e, 'producto') * 0.08 + sabe, desvio: Math.max(0.12, 0.26 - cap * 0.03 - bonusCargo(e, 'producto') * 0.05) };
}

// ---------------- Locales ----------------

export function costoObraRopa(p: EstadoPartida, e: Empresa): Centavos {
  return redondear(desdeUSD(p, e.pais, D.obraUSD * D.ajusteSegmento[e.segmento].obra, 'obras'));
}

export function alquilerRopa(p: EstadoPartida, e: Empresa, ciudadId: string, ub: DatosUbicacionComercio): Centavos {
  return redondear(desdeUSD(p, e.pais, D.alquilerUSD * ub.alquiler * ciudad(e.pais, ciudadId).alquilerRelativo, 'alquileres'));
}

/** Cuánto se compra en el país frente a EE. UU.: entra menos gente y compra menos. */
function consumoPais(e: Empresa): { entrada: number; conversion: number } {
  const r = PAISES[e.pais].comprasRopaRelativas;
  return { entrada: Math.pow(r, 0.4), conversion: Math.pow(r, 0.6) };
}

/** Lo que se quedan las tarjetas, con las cuotas sin interés que paga el comercio. */
export function comisionRopa(e: Empresa): number {
  return PAISES[e.pais].comisionTarjetas + PAISES[e.pais].costoCuotasSinInteres * D.ventasEnCuotas;
}

function tamCiudad(e: Empresa, ciudadId: string): number {
  return limitar(Math.pow(ciudad(e.pais, ciudadId).poblacion / 2_000_000, 0.25), 0.75, 1.5);
}

export function repartoRopa(e: Empresa, o: EstadoRopa, l: LocalRopa): number {
  const plazas = ciudad(e.pais, l.ciudadId).poblacion / HABITANTES_POR_LOCAL;
  const n = o.locales.filter((x) => x.estado === 'abierto' && x.ciudadId === l.ciudadId).length;
  return n <= plazas ? 1 : plazas / n;
}

/** Prendas por semana que vende un local nuevo (para planear la primera compra). */
export function prendasEstimadas(e: Empresa, l: LocalRopa): number {
  const ub = ubicacionRopa(l.ubicacion);
  const cp = consumoPais(e);
  const aj = D.ajusteSegmento[e.segmento];
  return D.peatonesSemana * ub.trafico * tamCiudad(e, l.ciudadId) * D.entradaBase * cp.entrada * 0.6 * D.conversionBase * cp.conversion * aj.conversion * 0.85 * D.prendasPorTicket * aj.prendas * D.pesoSegmento[e.segmento] / 0.4;
}

function competidoresZona(ub: DatosUbicacionComercio): number {
  return Math.max(3, Math.round(6 * ub.competencia));
}

function nuevoLocal(p: EstadoPartida, e: Empresa, az: EstadoAzar, ciudadId: string, ub: DatosUbicacionComercio, numero: number): LocalRopa {
  const c = ciudad(e.pais, ciudadId);
  const mercado = crearMercado(p, az, `Ropa en ${c.nombre} (${ub.nombre.toLowerCase()})`, D.nombresCompetidores, Math.min(8, competidoresZona(ub)), D.calidadCompetidores, 300, e.pais === 'US' ? 600_000 : 150_000, ciudadId);
  e.mercados.push(mercado);
  const habil = e.pais === 'AR' ? 4 : 2;
  return {
    id: nuevoId(p, 'l'),
    nombre: numero === 1 ? e.nombre : `${e.nombre} ${c.nombre}${numero > 2 ? ` ${numero}` : ''}`,
    ciudadId,
    ubicacion: ub.id,
    estado: 'enObra',
    semanasRestantes: D.semanasObra + habil,
    semanaApertura: p.semana + D.semanasObra + habil,
    alquilerMensual: alquilerRopa(p, e, ciudadId, ub),
    alquilerPorcentaje: ub.alquilerPorcentaje,
    vidriera: 1,
    resenas: { promedio: 4.0, cantidad: 0 },
    conocimiento: 0.03,
    clausura: 0,
    obrasEnLaCalle: 0,
    semanasParaRenovar: 156,
    mercadoId: mercado.id,
    semana: semanaLocalVacia(),
    mes: { ventas: 0, costo: 0, personal: 0, alquiler: 0, otros: 0, prendas: 0 },
    ebitdaMeses: [],
  };
}

function arrancarObra(p: EstadoPartida, e: Empresa, l: LocalRopa): void {
  comprarBienEnCuotas(p, e, `Obra, probadores, vidriera e iluminación (${l.nombre})`, costoObraRopa(p, e), 72, ANTICIPO_OBRA, CUOTAS_OBRA, 4);
  const deposito = Math.min(Math.max(0, e.libro.saldos.caja), l.alquilerMensual * (e.pais === 'AR' ? 3 : 2));
  if (deposito > 0) mover(e.libro, p.semana, 'Depósito del alquiler del local', 'depositos', 'caja', deposito, 'inversion');
}

function temporadaNueva(e: Empresa, n: number, acierto: number, deMayorista: boolean): TemporadaRopa {
  return { n, nombre: nombreTemporada(e, n), semanaInicio: inicioTemporada(n), acierto, revelado: deMayorista, deMayorista, modaComprada: 0, modaVendida: 0, basicosVendidos: 0, ventas: 0, liquidado: 0, perdidaOutlet: 0 };
}

/** Compra de urgencia a mayoristas: unas semanas de mercadería, más cara y sin nada que la distinga. */
function comprarMayorista(p: EstadoPartida, e: Empresa, o: EstadoRopa, semanas: number): number {
  const ritmo = ritmoSemanal(p, e, o);
  const basicos = Math.max(0, ritmo * (1 - D.fraccionModa) * semanas - o.stock.basicos.unidades);
  const moda = Math.max(0, ritmo * D.fraccionModa * semanas - o.stock.moda.unidades);
  const ped = pedir(p, e, o, 'mayorista', o.temporada.n, basicos, moda, p.semana);
  if (!ped) return 0;
  recibir(p, e, o, ped);
  o.pedidos = o.pedidos.filter((x) => x !== ped);
  return ped.basicos + ped.moda;
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoRopa {
  const ub = ubicacionRopa(opc.ubicacion ?? 'calle');
  const local = nuevoLocal(p, e, az, opc.ciudadId, ub, 1);
  const n = temporadaEn(p.semana);
  return {
    tipo: 'ropa',
    locales: [local],
    precios: { basico: precioReferencia(p, e, 'basico'), moda: precioReferencia(p, e, 'moda') },
    rebajas: { descuento: 0.3, liquidacion: 0.5, adelantadas: false },
    proveedor: 'taller',
    stock: { basicos: { unidades: 0, valor: 0 }, moda: { unidades: 0, valor: 0 } },
    pedidos: [],
    // La temporada en curso se arranca con mercadería de mayoristas: no hay tiempo de encargar una colección.
    temporada: temporadaNueva(e, n, D.compra.mayorista.acierto, true),
    plan: { auto: true, basicos: 0, moda: 0, pedido: false },
    curva: { sistema: false, semanasDatos: 0 },
    vidrieraAuto: true,
    historiaTemporadas: [],
    semana: { ventas: 0, costo: 0, prendas: 0, entran: 0, compran: 0 },
    mesActual: mesVacio(),
    meses: [],
  };
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  arrancarObra(p, e, op(e).locales[0]);
}

// ---------------- Stock y compras ----------------

function agregarStock(o: EstadoRopa, linea: 'basicos' | 'moda', unidades: number, costo: Centavos): void {
  if (unidades <= 0) return;
  o.stock[linea].unidades += unidades;
  o.stock[linea].valor += unidades * costo;
}

/** Saca prendas del stock y devuelve lo que costaron (al costo promedio). */
function sacarStock(o: EstadoRopa, linea: 'basicos' | 'moda', unidades: number): Centavos {
  const s = o.stock[linea];
  const u = Math.min(s.unidades, Math.max(0, unidades));
  if (u <= 0) return 0;
  const costo = u === s.unidades ? s.valor : redondear((s.valor * u) / s.unidades);
  s.unidades -= u;
  s.valor -= costo;
  return costo;
}

export function costoUnitario(o: EstadoRopa, linea: 'basicos' | 'moda'): Centavos {
  const s = o.stock[linea];
  return s.unidades > 0 ? redondear(s.valor / s.unidades) : 0;
}

/** Prendas por semana que se vienen vendiendo (promedio de los últimos meses), o una estimación si recién abre. */
/** Prendas por semana "comunes" (sin fiestas ni rebajas) que pide la gente; si recién abre, una estimación. */
function ritmoBase(p: EstadoPartida, e: Empresa, o: EstadoRopa): number {
  // Se cuenta lo que la gente quiso llevar (también lo que no se vendió por falta de talle),
  // y si los últimos meses vienen mejor que el semestre, pesan los últimos (el local está creciendo).
  const curva = curvaTalles(e, o);
  const ult = o.meses.slice(-6);
  const estimado = o.locales.filter((l) => l.estado === 'abierto' || l.semanasRestantes <= 12).reduce((s, l) => s + prendasEstimadas(e, l), 0);
  const prom = (ms: MesRopa[]) => (ms.length > 0 ? (ms.reduce((s, m) => s + (m.pedidas ?? m.prendas), 0) * curva) / (ms.length * 4.33) : 0);
  if (ult.length < 4) return Math.max(estimado, prom(ult));
  // Si abrieron locales nuevos, se suma lo que se espera de ellos.
  const nuevos = o.locales.filter((l) => l.estado !== 'abierto' || p.semana - l.semanaApertura < 26).reduce((s, l) => s + prendasEstimadas(e, l), 0);
  return Math.max(prom(ult), prom(ult.slice(-3)) * 0.9) + nuevos * 0.5;
}

/** Prendas por semana que se esperan en la temporada en curso (promedio de sus semanas). */
export function ritmoSemanal(p: EstadoPartida, e: Empresa, o: EstadoRopa): number {
  return ritmoBase(p, e, o) * pulsoMedio(e, o, o.temporada.n);
}

/**
 * Lo que sugiere el encargado de compras para la temporada que viene: lo que se espera vender,
 * pero sin pasarse de lo que la caja va a poder pagar (lo que hay hoy, más lo que dejen las ventas
 * hasta que venza el pago, menos una reserva para sueldos y alquiler).
 */
export function planSugerido(p: EstadoPartida, e: Empresa, o: EstadoRopa): { basicos: number; moda: number; presupuesto: Centavos; recortado: boolean } {
  const total = ritmoBase(p, e, o) * pulsoMedio(e, o, o.temporada.n + 1) * LARGO_TEMPORADA;
  // La moda se planea con lo que suele acertar el equipo (si no acierta, se vende menos).
  let moda = Math.round(total * D.fraccionModa * Math.min(1, efectoCompras(p, e).media));
  let basicos = Math.max(0, Math.round(total * (1 - D.fraccionModa) - o.stock.basicos.unidades * 0.7));
  const presupuesto = presupuestoCompra(p, e, o);
  const origen = limitePedido(o, o.proveedor) >= p.semana ? o.proveedor : 'taller';
  const costo = basicos * costoPrenda(p, e, 'basico', origen) + moda * costoPrenda(p, e, 'moda', origen);
  const recortado = costo > presupuesto;
  if (recortado) {
    // Sin mercadería no hay negocio: aunque la caja no alcance, encarga al menos algo más de la mitad.
    const f = Math.max(0.55, presupuesto / Math.max(1, costo));
    basicos = Math.round(basicos * f);
    moda = Math.round(moda * f);
  }
  return { basicos, moda, presupuesto, recortado };
}

/** Cuánto se puede comprometer en la colección que viene sin quedarse sin caja. */
export function presupuestoCompra(p: EstadoPartida, e: Empresa, o: EstadoRopa): Centavos {
  const meses = e.historial.slice(-3);
  const k = Math.max(1, meses.length);
  const mov = sumarMovimientos(meses);
  const er = estadoResultados(mov);
  const sal = e.libro.saldos;
  // Lo que ya se debe (proveedores, sueldos, impuestos) sale de la misma caja.
  const aPagar = Math.max(0, -(sal.cuentasPorPagar + sal.sueldosAPagar + sal.cargasAPagar + sal.aguinaldoAPagar + sal.impuestosAPagar + sal.ivaAPagar));
  const pagos = o.proveedor === 'importado' ? [0] : D.compra.taller.pagosSemanas;
  const mesesHastaPago = Math.max(0, inicioTemporada(o.temporada.n + 1) + pagos.reduce((a, b) => a + b, 0) / pagos.length - p.semana) / 4.33;
  // Hasta que venza el pago entra lo que deje vender la mercadería que ya está en el depósito (y ya se pagó).
  const stockPagado = o.stock.basicos.valor + o.stock.moda.valor;
  const entra = Math.max(0, er.ebitda / k) * mesesHastaPago * 0.5 + Math.min(stockPagado, (Math.abs(mov.costoVentas ?? 0) / k) * mesesHastaPago) * 0.8;
  const reserva = (er.gastosOperativos / k) * 1.5;
  return redondear(Math.max(0, sal.caja - aPagar + entra - reserva));
}

/** Seña que pide el taller (o el importador) por un pedido. */
function senaDe(p: EstadoPartida, e: Empresa, origen: PedidoRopa['origen'], basicos: number, moda: number): Centavos {
  if (origen !== 'taller' && origen !== 'importado') return 0;
  return redondear((Math.max(0, basicos) * costoPrenda(p, e, 'basico', origen) + Math.max(0, moda) * costoPrenda(p, e, 'moda', origen)) * D.compra.sena);
}

/** Lo que la empresa gasta por mes en sueldos, alquileres y demás (promedio de los últimos 3 meses). */
function gastoMensual(e: Empresa): Centavos {
  const meses = e.historial.slice(-3);
  return meses.length ? estadoResultados(sumarMovimientos(meses)).gastosOperativos / meses.length : 0;
}

/**
 * Sin seña no hay pedido: si la caja no alcanza, se encarga lo que se puede señar. El encargado de compras
 * (pedido automático) deja además un mes de gastos en la caja para no quedarse sin pagar sueldos.
 */
function aLoQueSePuedeSenar(p: EstadoPartida, e: Empresa, origen: PedidoRopa['origen'], cant: { basicos: number; moda: number }, reserva: Centavos = 0): { basicos: number; moda: number; recortado: boolean } {
  const sena = senaDe(p, e, origen, cant.basicos, cant.moda);
  const caja = Math.max(0, e.libro.saldos.caja - reserva);
  if (sena <= caja) return { ...cant, recortado: false };
  const f = caja / Math.max(1, sena);
  return { basicos: Math.floor(cant.basicos * f), moda: Math.floor(cant.moda * f), recortado: true };
}

function pedir(p: EstadoPartida, e: Empresa, o: EstadoRopa, origen: PedidoRopa['origen'], temporada: number, basicos: number, moda: number, llegada: number): PedidoRopa | null {
  basicos = Math.max(0, Math.round(basicos));
  moda = Math.max(0, Math.round(moda));
  if (basicos + moda <= 0) return null;
  const cb = costoPrenda(p, e, 'basico', origen);
  const cm = costoPrenda(p, e, 'moda', origen);
  const total = basicos * cb + moda * cm;
  const sena = origen === 'taller' || origen === 'importado' ? redondear(total * D.compra.sena) : 0;
  if (sena > 0) gastar(p, e, 'inventario', sena, `Seña de la colección de ${textoTemporada(e, temporada)} (mercadería en camino)`, { iva: true });
  const ped: PedidoRopa = { id: nuevoId(p, 'pr'), temporada, origen, basicos, moda, costoBasico: cb, costoModa: cm, semanaLlegada: llegada, sena };
  o.pedidos.push(ped);
  return ped;
}

function recibir(p: EstadoPartida, e: Empresa, o: EstadoRopa, ped: PedidoRopa): void {
  const total = ped.basicos * ped.costoBasico + ped.moda * ped.costoModa;
  const resto = total - ped.sena;
  // La colección del taller se paga en cuotas (30, 60 y 90 días); el mayorista y la reposición, a 30 días;
  // lo importado, al despachar.
  const nombre = ped.origen === 'importado' ? 'Llega la colección importada' : ped.origen === 'mayorista' ? 'Mercadería de mayoristas' : ped.origen === 'reposicion' ? 'Reposición del taller' : 'Llega la colección del taller';
  const plazos = ped.origen === 'importado' ? [0] : ped.origen === 'taller' ? D.compra.taller.pagosSemanas : [4];
  let queda = resto;
  plazos.forEach((plazo, i) => {
    const parte = i === plazos.length - 1 ? queda : redondear(resto / plazos.length);
    queda -= parte;
    if (parte > 0) gastar(p, e, 'inventario', parte, `${nombre} (${formatoNumero(ped.basicos + ped.moda)} prendas)${plazos.length > 1 ? `, pago ${i + 1} de ${plazos.length}` : ''}`, { iva: true, plazoSemanas: plazo });
  });
  agregarStock(o, 'basicos', ped.basicos, ped.costoBasico);
  agregarStock(o, 'moda', ped.moda, ped.costoModa);
  if (ped.temporada === o.temporada.n) o.temporada.modaComprada += ped.moda;
}

/** Fin de temporada: la moda que sobró se vende a un outlet por una parte de lo que costó. */
function cerrarTemporada(p: EstadoPartida, e: Empresa, o: EstadoRopa): Suceso[] {
  const t = o.temporada;
  const sucesos: Suceso[] = [];
  const sobrante = o.stock.moda.unidades;
  if (sobrante > 0) {
    const costo = sacarStock(o, 'moda', sobrante);
    const cobro = redondear(costo * D.recuperoOutlet);
    if (cobro > 0) vender(p, e, cobro, `Sobrante de ${textoTemporada(e, t.n)} vendido a un outlet (${formatoNumero(sobrante)} prendas)`, { plazoSemanas: 4, origen: 'outlet' });
    if (costo > 0) mover(e.libro, p.semana, 'Costo del sobrante vendido al outlet', 'costoVentas', 'inventario', costo);
    t.liquidado = sobrante;
    t.perdidaOutlet = costo - cobro;
    o.mesActual.costo += costo;
    o.mesActual.ventas += cobro;
  }
  const vendida = t.modaComprada > 0 ? t.modaVendida / t.modaComprada : 0;
  if (t.modaComprada > 0) {
    sucesos.push({
      tipo: 'empresa',
      titulo: `Terminó la temporada de ${textoTemporada(e, t.n)}`,
      texto: `Vendiste ${formatoPorcentaje(Math.min(1, vendida), 0)} de la moda que compraste.${t.liquidado > 0 ? ` Sobraron ${formatoNumero(t.liquidado)} prendas que se vendieron a un outlet: perdiste ${formatoMoneda(t.perdidaOutlet, monedaDe(e.pais))}.` : ' No sobró nada: la próxima vez, quizás convenga comprar más.'}`,
      frena: false,
    });
  }
  o.historiaTemporadas.push(t);
  if (o.historiaTemporadas.length > 8) o.historiaTemporadas.shift();
  return sucesos;
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const ep = p.mundo.paises[e.pais];
  const moneda = monedaDe(e.pais);
  o.semana = { ventas: 0, costo: 0, prendas: 0, entran: 0, compran: 0 };

  // Cambio de temporada.
  const nActual = temporadaEn(p.semana);
  if (nActual > o.temporada.n) {
    sucesos.push(...cerrarTemporada(p, e, o));
    const ef = efectoCompras(p, e);
    const deTaller = o.pedidos.some((x) => x.temporada === nActual && (x.origen === 'taller' || x.origen === 'importado'));
    const acierto = deTaller ? limitar(ef.media + normal(az) * ef.desvio + (p.mundo.paises[e.pais].ciclo > 0 ? 0.02 : 0), 0.35, 1.8) : D.compra.mayorista.acierto;
    o.temporada = temporadaNueva(e, nActual, acierto, !deTaller);
    o.rebajas.adelantadas = false;
    o.plan.pedido = false;
    // La colección encargada entra al depósito cuando empieza su temporada.
    for (const ped of o.pedidos.filter((x) => x.temporada <= nActual && x.semanaLlegada <= p.semana)) recibir(p, e, o, ped);
    o.pedidos = o.pedidos.filter((x) => !(x.temporada <= nActual && x.semanaLlegada <= p.semana));
    // Sin colección encargada: se le compra a mayoristas de a poco, más caro y sin nada que la distinga.
    if (!deTaller && o.locales.some((l) => l.estado === 'abierto' || l.semanasRestantes <= 2)) {
      const u = comprarMayorista(p, e, o, 6);
      if (u > 0) sucesos.push({ tipo: 'empresa', titulo: 'Sin colección: comprás a mayoristas', texto: `No había una colección encargada para ${textoTemporada(e, nActual)}. Compraste ${formatoNumero(u)} prendas a mayoristas y se va a ir reponiendo de a poco: más caras y sin nada que las distinga de las de otros locales. Encargá la próxima con tiempo (en "Locales y colección").`, frena: false });
    }
    if (o.vidrieraAuto) for (const l of o.locales) renovarVidriera(p, e, l);
  }
  const semTemp = p.semana - inicioTemporada(o.temporada.n);
  const fase = faseTemporada(o, p.semana);
  if (fase === 'rebajas' && semTemp === D.fases.lleno && o.vidrieraAuto) for (const l of abiertos(o)) renovarVidriera(p, e, l);

  // La colección se conoce a las tres semanas.
  if (!o.temporada.revelado && semTemp >= 3) {
    o.temporada.revelado = true;
    const a = o.temporada.acierto;
    sucesos.push({
      tipo: 'empresa',
      titulo: a >= 1.15 ? '¡La colección pegó!' : a <= 0.8 ? 'La colección no pegó' : 'La colección anda bien',
      texto: a >= 1.15 ? 'La moda de esta temporada se vende mucho más de lo esperado. Si tenés poco stock, reponé con el taller antes de que se agoten los talles.' : a <= 0.8 ? 'La moda de esta temporada se vende poco. Vas a terminar con mucho stock: podés adelantar las rebajas para liquidar antes y recuperar algo de plata.' : 'La moda de esta temporada se vende más o menos como esperabas.',
      frena: a >= 1.15 || a <= 0.8,
    });
  }

  // Pedidos que llegan (los de la temporada que viene esperan a que empiece).
  const llegan = (x: PedidoRopa) => x.semanaLlegada <= p.semana && x.temporada <= o.temporada.n;
  for (const ped of o.pedidos.filter(llegan)) recibir(p, e, o, ped);
  o.pedidos = o.pedidos.filter((x) => !llegan(x));

  // Obras y habilitaciones.
  for (const l of o.locales) {
    if (l.estado === 'abierto') continue;
    l.semanasRestantes--;
    const habil = e.pais === 'AR' ? 4 : 2;
    if (l.estado === 'enObra' && l.semanasRestantes <= habil) l.estado = 'habilitando';
    if (l.semanasRestantes <= 0) {
      l.estado = 'abierto';
      l.semanaApertura = p.semana;
      l.conocimiento = Math.max(l.conocimiento, 0.12);
      l.vidriera = 1;
      // Mercadería para abrir: si no alcanza lo que hay, de mayoristas para unas semanas.
      const quedan = Math.min(6, Math.max(2, LARGO_TEMPORADA - semTemp));
      const falta = prendasEstimadas(e, l) * quedan;
      const hay = o.stock.basicos.unidades + o.stock.moda.unidades;
      if (hay < falta * 0.6) {
        const ped = pedir(p, e, o, 'mayorista', o.temporada.n, (falta - hay) * (1 - D.fraccionModa), (falta - hay) * D.fraccionModa, p.semana);
        if (ped) {
          recibir(p, e, o, ped);
          o.pedidos = o.pedidos.filter((x) => x !== ped);
        }
      }
      sucesos.push({ tipo: 'empresa', titulo: `¡Abrió ${l.nombre}!`, texto: `Mirá cuánta gente pasa, cuántos entran y cuántos compran. La colección de la próxima temporada hay que encargarla meses antes: ${o.plan.auto ? 'el encargado de compras la pide solo, pero podés cambiar las cantidades' : 'acordate de pedirla'}.`, frena: o.locales.length === 1 });
    }
  }

  // La colección de la temporada que viene: se encarga antes del límite.
  if (!o.plan.pedido && !o.pedidos.some((x) => x.temporada === o.temporada.n + 1 && x.origen !== 'reposicion')) {
    const limiteProv = limitePedido(o, o.proveedor);
    const limiteTaller = limitePedido(o, 'taller');
    const origen = p.semana <= limiteProv ? o.proveedor : p.semana <= limiteTaller ? 'taller' : null;
    if (origen && p.semana >= (origen === o.proveedor ? limiteProv : limiteTaller)) {
      const sug = planSugerido(p, e, o);
      const cant = aLoQueSePuedeSenar(p, e, origen, o.plan.auto ? sug : { basicos: o.plan.basicos, moda: o.plan.moda }, o.plan.auto ? gastoMensual(e) : 0);
      const ped = pedir(p, e, o, origen, o.temporada.n + 1, cant.basicos, cant.moda, inicioTemporada(o.temporada.n + 1));
      o.plan.pedido = true;
      if (cant.recortado) sucesos.push({ tipo: 'alerta', titulo: 'No alcanzó la caja para la seña de la colección', texto: `El taller pide ${formatoPorcentaje(D.compra.sena, 0)} de seña para empezar a coser, y la caja no daba${o.plan.auto ? ' (el encargado deja un mes de gastos en la caja)' : ''}: se encargó solo lo que se pudo señar (${formatoNumero(cant.basicos + cant.moda)} prendas). Va a faltar mercadería; se puede reponer después, más caro.`, frena: true });
      if (ped) sucesos.push({ tipo: 'empresa', titulo: `Se encargó la colección de ${textoTemporada(e, o.temporada.n + 1)}`, texto: `${formatoNumero(ped.basicos)} básicos y ${formatoNumero(ped.moda)} prendas de moda ${origen === 'importado' ? 'importadas' : 'al taller'}. Pagaste ${formatoMoneda(ped.sena, moneda)} de seña; el resto ${origen === 'importado' ? 'se paga al despacharla, al empezar la temporada' : 'se paga en tres partes, a 30, 60 y 90 días de que llegue'}.${o.plan.auto && sug.recortado ? ' La caja no daba para todo lo que se vendería: el encargado recortó el pedido.' : ''}`, frena: false });
    }
  } else if (!o.plan.pedido) o.plan.pedido = true;

  // Gente necesaria en los locales.
  const fundador = e.politicas.fundadorEnOperacion ? 1 : 0;
  let necesarios = 0;
  for (const l of o.locales) if (l.estado === 'abierto' || l.semanasRestantes <= 3) necesarios += dotacionRopa(e, l);
  area(e, 'vendedores').objetivo = Math.max(0, Math.ceil(necesarios - fundador - 0.15));
  area(e, 'administracion').objetivo = Math.ceil(Math.max(0, o.locales.length - 1) * 0.5);
  const capVend = capacidadArea(p, e, 'vendedores', bonusCargo(e, 'comercial')).valor;
  const cobertura = necesarios > 0 ? limitar(capVend / necesarios, 0, 1.3) : 1;
  if (o.curva.sistema) o.curva.semanasDatos++;

  // Demanda de cada local.
  const ab = abiertos(o);
  const elasticidad = D.elasticidad[e.segmento];
  const sda = fechaDe(p).semanaDelAnio;
  const estac = estacionalidad(e, sda, semTemp, fase);
  const refB = precioReferencia(p, e, 'basico');
  const refM = precioReferencia(p, e, 'moda');
  const pB = precioEfectivo(o, 'basico', fase);
  const pM = precioEfectivo(o, 'moda', fase);
  const fm = D.fraccionModa;
  const precioRel = (fm * pM) / Math.max(1, refM) + ((1 - fm) * pB) / Math.max(1, refB);
  const listaRel = (fm * o.precios.moda) / Math.max(1, refM) + ((1 - fm) * o.precios.basico) / Math.max(1, refB);
  const acierto = o.temporada.acierto;
  const curva = curvaTalles(e, o);
  const presupuestoPorLocal = 1 / Math.max(1, ab.length);
  const atencion = limitar(0.55 + 0.45 * Math.min(1, cobertura), 0.3, 1) * (1 + bonusCargo(e, 'comercial') * 0.1);
  const cp = consumoPais(e);
  const aj = D.ajusteSegmento[e.segmento];
  const upt = D.prendasPorTicket * aj.prendas * (fase === 'lleno' ? 1 : fase === 'rebajas' ? 1.2 : 1.3);
  const demandas: { l: LocalRopa; bas: number; moda: number; entran: number; compran: number; peatones: number; lleno: number }[] = [];
  let pedidasComunes = 0;
  for (const l of o.locales) {
    if (l.estado !== 'abierto') {
      l.semana = semanaLocalVacia();
      continue;
    }
    const ub = ubicacionRopa(l.ubicacion);
    const m = mercadoDe(e, l);
    const peatones = D.peatonesSemana * ub.trafico * tamCiudad(e, l.ciudadId) * estac * efectoEconomia(ep, D.sensibilidad.economia) * (l.obrasEnLaCalle > 0 ? 0.6 : 1) * (l.clausura > 0 ? 0 : 1) * repartoRopa(e, o, l) * (D.pesoSegmento[e.segmento] / 0.4);
    // Marketing y boca en boca.
    let alcance = 0;
    for (const canal of D.canales) {
      const ef = efectoCanal(p, e, canal, peatones, 1);
      alcance += ((ef.contactos * presupuestoPorLocal) / Math.max(1, peatones)) * canal.construyeMarca * 0.05;
    }
    alcance += ((l.semana.compran * Math.max(0, (l.resenas.promedio - 3) / 2)) / Math.max(1, peatones)) * 0.8 + 0.01 * ub.trafico;
    l.conocimiento = limitar(l.conocimiento * (1 - 0.01) + (1 - l.conocimiento) * limitar(alcance, 0, 0.3), 0.01, 0.9);
    const visResenas = Math.min(0.3, l.resenas.cantidad / 800) * limitar((l.resenas.promedio - 2.5) / 2.5, 0, 1);
    const visibilidad = 1 - (1 - l.conocimiento) * (1 - e.marketing.conocimiento * 0.8) * (1 - visResenas);
    // Cuánto atrae la vidriera frente a los locales de al lado.
    const calidad = limitar(52 + (acierto - 1) * 35 + l.vidriera * 10 + bonusCargo(e, 'producto') * 8, 10, 95);
    const atrUs = atractivo({ calidad, precioRelativo: precioRel, conocimiento: 1, resenas: l.resenas.promedio }, elasticidad * 0.7);
    const comps = competidoresActivos(m);
    const atrK = comps.map((k) => atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: 1, resenas: 4.0 }, elasticidad * 0.7));
    const promK = atrK.length > 0 ? atrK.reduce((s, x) => s + x, 0) / atrK.length : atrUs;
    const rel = limitar(Math.pow(atrUs / Math.max(1e-9, promK), 0.5), 0.4, 1.8);
    const totalAtr = atrUs + atrK.reduce((s, x) => s + x, 0);
    m.participacion = atrUs / Math.max(1e-9, totalAtr);
    comps.forEach((k, i) => {
      k.participacion = atrK[i] / Math.max(1e-9, totalAtr);
      k.ventasSemana = peatones * D.entradaBase * cp.entrada * D.conversionBase * cp.conversion * aj.conversion * D.prendasPorTicket * aj.prendas * k.participacion * comps.length;
    });
    const entrada = D.entradaBase * cp.entrada * (0.55 + 0.45 * l.vidriera) * (0.7 + 0.5 * visibilidad) * rel * (fase === 'rebajas' ? 1.25 : fase === 'liquidacion' ? 1.15 : 1);
    const entran = poisson(az, peatones * entrada);
    // Si en las horas pico hay más gente que la que entra cómoda, se arma fila en probadores y caja.
    const horasSemana = (ub.horas ?? D.horasAbierto) * (ub.id === 'shopping' ? 7 : 6.5);
    const flujoPico = (entran / Math.max(1, horasSemana)) * 1.4;
    const capacidad = D.m2 * D.clientesPorHoraM2;
    const lleno = flujoPico > capacidad ? 1 - Math.pow(capacidad / flujoPico, 0.6) : 0;
    // Compran: precio (lo que se ve en la etiqueta), atención y si les gusta lo que hay.
    // Más de un 20% arriba de lo que cobran los locales de al lado, mucha gente mira la etiqueta y se va.
    const conversion = limitar(D.conversionBase * cp.conversion * aj.conversion * atencion * porEtiqueta(precioRel, elasticidad) * (0.75 + 0.25 * Math.sqrt(acierto)), 0.02, 0.7);
    const compran = poisson(az, entran * conversion * (1 - lleno));
    const prendas = compran * upt;
    // Lo mismo en una semana común (sin fiestas ni rebajas, a precio de lista y con una colección "normal"):
    // con eso planea el encargado de compras la temporada que viene.
    const atrN = atractivo({ calidad: limitar(52 + l.vidriera * 10 + bonusCargo(e, 'producto') * 8, 10, 95), precioRelativo: listaRel, conocimiento: 1, resenas: l.resenas.promedio }, elasticidad * 0.7);
    const entranN = (peatones / Math.max(0.1, estac)) * D.entradaBase * cp.entrada * (0.55 + 0.45 * l.vidriera) * (0.7 + 0.5 * visibilidad) * limitar(Math.pow(atrN / Math.max(1e-9, promK), 0.5), 0.4, 1.8);
    const picoN = (entranN / Math.max(1, horasSemana)) * 1.4;
    const llenoN = picoN > capacidad ? 1 - Math.pow(capacidad / picoN, 0.6) : 0;
    const convN = limitar(D.conversionBase * cp.conversion * aj.conversion * atencion * porEtiqueta(listaRel, elasticidad), 0.02, 0.7);
    pedidasComunes += entranN * convN * (1 - llenoN) * D.prendasPorTicket * aj.prendas;
    demandas.push({ l, bas: prendas * (1 - fm), moda: prendas * fm * acierto, entran, compran, peatones, lleno });
  }

  // Se reparte el stock entre los locales según lo que pide cada uno, y cada cliente busca su talle.
  const totBas = demandas.reduce((s, d) => s + d.bas, 0);
  const totModa = demandas.reduce((s, d) => s + d.moda, 0);
  const profundidad = (stock: number, dem: number) => (dem > 0 ? Math.pow(limitar(stock / (dem * 3), 0.15, 1), 0.5) : 1);
  const dispB = curva * profundidad(o.stock.basicos.unidades, totBas);
  const dispM = curva * profundidad(o.stock.moda.unidades, totModa);
  const vendB = Math.min(o.stock.basicos.unidades, Math.round(totBas * dispB));
  const vendM = Math.min(o.stock.moda.unidades, Math.round(totModa * dispM));
  const costoB = sacarStock(o, 'basicos', vendB);
  const costoM = sacarStock(o, 'moda', vendM);
  let restoB = vendB;
  let restoM = vendM;
  let restoCB = costoB;
  let restoCM = costoM;
  demandas.forEach((d, i) => {
    const l = d.l;
    const ultimo = i === demandas.length - 1;
    const vb = ultimo ? restoB : totBas > 0 ? Math.min(restoB, Math.round((vendB * d.bas) / totBas)) : 0;
    const vm = ultimo ? restoM : totModa > 0 ? Math.min(restoM, Math.round((vendM * d.moda) / totModa)) : 0;
    const cb = ultimo ? restoCB : vendB > 0 ? Math.min(restoCB, redondear((costoB * vb) / vendB)) : 0;
    const cm = ultimo ? restoCM : vendM > 0 ? Math.min(restoCM, redondear((costoM * vm) / vendM)) : 0;
    restoB -= vb;
    restoM -= vm;
    restoCB -= cb;
    restoCM -= cm;
    const ventas = vb * pB + vm * pM;
    const costo = cb + cm;
    const rebajas = vb * (o.precios.basico - pB) + vm * (o.precios.moda - pM);
    if (ventas > 0) vender(p, e, ventas, `Ventas (${l.nombre})`, { comision: comisionRopa(e) });
    if (costo > 0) mover(e.libro, p.semana, `Costo de las prendas vendidas (${l.nombre})`, 'costoVentas', 'inventario', costo);
    const ub = ubicacionRopa(l.ubicacion);
    const alquiler = redondear(l.alquilerMensual * MESES_POR_SEMANA + ventas * l.alquilerPorcentaje);
    gastar(p, e, 'alquileres', alquiler, `Alquiler (${l.nombre})`, { iva: true });
    const servicios = redondear(desdeUSD(p, e.pais, D.serviciosUSD * ((ub.horas ?? D.horasAbierto) / D.horasAbierto), 'servicios') * MESES_POR_SEMANA);
    gastar(p, e, 'gastosGenerales', servicios, `Luz, limpieza y mantenimiento (${l.nombre})`, { iva: true });
    const varios = redondear(ventas * 0.012);
    gastar(p, e, 'gastosGenerales', varios, `Bolsas, etiquetas y arreglos (${l.nombre})`, { iva: true, plazoSemanas: 2 });
    const pedidas = d.bas + d.moda;
    const sinTalle = pedidas > 0 ? 1 - (vb + vm) / pedidas : 0;
    // Reseñas: lo que se encuentra, la atención y el precio.
    if (d.compran > 0) {
      const nota = limitar(4.3 + (acierto - 1) + (Math.min(1, atencion) - 1) - (sinTalle - 0.1) - Math.max(0, listaRel - 1.25), 1, 5);
      const nuevas = Math.max(1, Math.round(d.compran * 0.01));
      const peso = Math.min(l.resenas.cantidad, 300);
      l.resenas.promedio = (l.resenas.promedio * peso + nota * nuevas) / (peso + nuevas);
      l.resenas.cantidad += nuevas;
    }
    l.vidriera = Math.max(0.3, l.vidriera - 0.025);
    if (l.clausura > 0) l.clausura--;
    if (l.obrasEnLaCalle > 0) l.obrasEnLaCalle--;
    if (l.semanasParaRenovar > 0) l.semanasParaRenovar--;
    l.semana = { peatones: d.peatones, entran: d.entran, compran: d.compran, prendas: vb + vm, basicos: vb, moda: vm, ventas, costo, sinTalle, atencion, lleno: d.lleno };
    l.mes.ventas += ventas;
    l.mes.costo += costo;
    l.mes.alquiler += alquiler;
    l.mes.otros += servicios + varios + redondear(ventas * comisionRopa(e) * (1 + PAISES[e.pais].impuestos.iva));
    l.mes.prendas += vb + vm;
    o.semana.ventas += ventas;
    o.semana.costo += costo;
    o.semana.prendas += vb + vm;
    o.semana.entran += d.entran;
    o.semana.compran += d.compran;
    o.mesActual.rebajas += rebajas;
  });
  o.temporada.modaVendida += vendM;
  o.temporada.basicosVendidos += vendB;
  o.temporada.ventas += o.semana.ventas;

  // Reposición automática de la moda que pegó (solo con el taller, que entrega rápido).
  if (o.plan.auto && o.temporada.revelado && o.temporada.acierto > 1.12 && semTemp < 9 && !o.pedidos.some((x) => x.origen === 'reposicion' && x.moda > 0)) {
    const ritmo = totModa * curva;
    if (o.stock.moda.unidades < ritmo * 5) {
      const cant = Math.round(ritmo * (D.fases.lleno - semTemp - D.compra.reposicion.semanas) * 0.6);
      if (cant > 50) {
        pedir(p, e, o, 'reposicion', o.temporada.n, 0, cant, p.semana + D.compra.reposicion.semanas);
        sucesos.push({ tipo: 'empresa', titulo: 'Se repone la moda que pegó', texto: `El encargado de compras le pidió ${formatoNumero(cant)} prendas más al taller. Llegan en ${D.compra.reposicion.semanas} semanas.`, frena: false });
      }
    }
  }

  // Con mercadería de mayoristas se repone de a poco mientras dure la temporada.
  const ritmoAhora = Math.max((totBas + totModa) * curva, ab.length > 0 ? ritmoSemanal(p, e, o) * 0.5 : 0);
  const quedanSemanas = D.fases.lleno + D.fases.rebajas - 2 - semTemp;
  if (ab.length > 0 && quedanSemanas > 0) {
    if (o.temporada.deMayorista) {
      if (o.stock.basicos.unidades + o.stock.moda.unidades < ritmoAhora * 2.5) comprarMayorista(p, e, o, 5);
    } else if (o.plan.auto) {
      // Con colección propia, los básicos que se acaban se le piden al taller (tarda unas semanas en llegar).
      const ritmoBas = Math.max(totBas * curva, ritmoAhora * (1 - D.fraccionModa));
      const llegan = o.pedidos.filter((x) => x.origen === 'reposicion' && x.temporada === o.temporada.n).reduce((s, x) => s + x.basicos, 0);
      // Solo si llega con tiempo de venderse antes de que entre la colección nueva.
      const cubre = LARGO_TEMPORADA - semTemp - D.compra.reposicion.semanas;
      if (cubre >= 3 && o.stock.basicos.unidades + llegan < ritmoBas * (D.compra.reposicion.semanas + 1.5)) {
        pedir(p, e, o, 'reposicion', o.temporada.n, ritmoBas * Math.min(8, cubre), 0, p.semana + D.compra.reposicion.semanas);
      }
    }
  }

  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 350 + 200 * o.locales.length + (o.curva.sistema ? D.curva.mensualUSD : 0), 'servicios') * MESES_POR_SEMANA), 'Sistema de ventas, seguros y contador', { iva: true });
  actualizarConocimiento(e, ab.reduce((s, l) => s + l.conocimiento, 0) * 0.003, 0.012);
  o.mesActual.ventas += o.semana.ventas;
  o.mesActual.costo += o.semana.costo;
  o.mesActual.prendas += o.semana.prendas;
  o.mesActual.pedidas += pedidasComunes;
  return sucesos;
}

/** Vendedores de jornada completa que necesita un local con la gente que entra. */
export function dotacionRopa(e: Empresa, l: LocalRopa): number {
  const ub = ubicacionRopa(l.ubicacion);
  const horas = (ub.horas ?? D.horasAbierto) * (ub.id === 'shopping' ? 7 : 6.5);
  const entran = l.estado === 'abierto' && l.semana.entran > 0 ? l.semana.entran : (prendasEstimadas(e, l) / (D.conversionBase * D.prendasPorTicket * D.ajusteSegmento[e.segmento].prendas)) * 1.2;
  const enLocal = Math.max(1.5, ((entran / horas) * 1.4) / (D.visitantesPorVendedorHora * D.ajusteSegmento[e.segmento].atencion));
  return (horas * enLocal) / 44;
}

function renovarVidriera(p: EstadoPartida, e: Empresa, l: LocalRopa): void {
  if (l.estado === 'enObra') return;
  gastar(p, e, 'marketing', redondear(desdeUSD(p, e.pais, D.vidrieraUSD, 'servicios')), `Vidriera nueva (${l.nombre})`, { iva: true });
  l.vidriera = 1;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const sucesos: Suceso[] = [];
  const ep = p.mundo.paises[e.pais];
  const mov = e.libro.mes.movimientos;
  const personal = (mov.sueldos ?? 0) + (mov.cargasSociales ?? 0);
  o.mesActual.personal = personal;
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.mesActual = mesVacio();
  const ab = abiertos(o);
  const total = ab.reduce((s, l) => s + l.mes.ventas, 0);
  // Diseño y compras no es de ningún local.
  const compras = sueldoArea(p, e, area(e, 'compras')) * personas(area(e, 'compras')) * 1.3;
  const personalLocales = Math.max(0, personal - compras);
  for (const l of ab) {
    const parte = total > 0 ? l.mes.ventas / total : 1 / ab.length;
    l.mes.personal = redondear(personalLocales * parte);
    l.ebitdaMeses.push(l.mes.ventas - l.mes.costo - l.mes.personal - l.mes.alquiler - l.mes.otros);
    if (l.ebitdaMeses.length > 12) l.ebitdaMeses.shift();
    l.mes = { ventas: 0, costo: 0, personal: 0, alquiler: 0, otros: 0, prendas: 0 };
  }
  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + ep.inflacionAnual, 1 / 12);
    o.precios.basico = redondear(o.precios.basico * inf);
    o.precios.moda = redondear(o.precios.moda * inf);
  }
  for (const l of o.locales) {
    if (e.pais === 'AR' && fechaDe(p).mes % 4 === 3) l.alquilerMensual = redondear(l.alquilerMensual * Math.pow(1 + ep.inflacionAnual, 1 / 3));
    else if (e.pais === 'US' && fechaDe(p).mes === 11) l.alquilerMensual = redondear(l.alquilerMensual * (1 + ep.inflacionAnual));
  }
  for (const l of o.locales) {
    const m = mercadoDe(e, l);
    sucesos.push(
      ...mesCompetidores(p, m, {
        precioRelativo: (o.precios.moda / Math.max(1, precioReferencia(p, e, 'moda')) + o.precios.basico / Math.max(1, precioReferencia(p, e, 'basico'))) / 2,
        calidad: 55,
        participacion: m.participacion,
        participacionHaceUnAnio: m.participacion,
        ventasSemanaUSDReferencia: D.moda.precioUSD * 0.8,
      }, az, D.nombresCompetidores, D.calidadCompetidores, 300, e.pais === 'US' ? 600_000 : 150_000),
    );
  }
  return sucesos;
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const local = typeof a.localId === 'string' ? o.locales.find((x) => x.id === a.localId) : undefined;
  switch (a.tipo) {
    case 'precios': {
      if (Number.isFinite(num('basico')) && num('basico') > 0) o.precios.basico = redondear(num('basico'));
      if (Number.isFinite(num('moda')) && num('moda') > 0) o.precios.moda = redondear(num('moda'));
      return { ok: true, mensaje: 'Precios de lista actualizados.' };
    }
    case 'rebajas': {
      if (Number.isFinite(num('descuento'))) o.rebajas.descuento = limitar(num('descuento'), 0.1, 0.6);
      if (Number.isFinite(num('liquidacion'))) o.rebajas.liquidacion = limitar(num('liquidacion'), Math.max(0.2, o.rebajas.descuento), 0.8);
      if (a.adelantar === true) {
        const s = p.semana - inicioTemporada(o.temporada.n);
        if (s < 6) return { ok: false, mensaje: 'Recién empezó la temporada: es muy temprano para rebajar.' };
        o.rebajas.adelantadas = true;
        return { ok: true, mensaje: `Rebajas adelantadas: desde esta semana, ${formatoPorcentaje(o.rebajas.descuento, 0)} en la moda.` };
      }
      return { ok: true, mensaje: `Rebajas ${formatoPorcentaje(o.rebajas.descuento, 0)} y liquidación ${formatoPorcentaje(o.rebajas.liquidacion, 0)}.` };
    }
    case 'proveedor': {
      if (a.valor === 'taller' || a.valor === 'importado') o.proveedor = a.valor;
      return { ok: true, mensaje: o.proveedor === 'importado' ? `La próxima colección se importa: más barata, pero hay que pedirla ${D.compra.importado.semanas} semanas antes y se paga al dólar del día.` : `La próxima colección se hace en un taller del país: más cara, pero se pide ${D.compra.taller.semanas} semanas antes y se puede reponer.` };
    }
    case 'plan': {
      if (o.plan.pedido) return { ok: false, mensaje: 'La colección de la próxima temporada ya está encargada.' };
      if (typeof a.auto === 'boolean') o.plan.auto = a.auto;
      // Tope: lo que podrían vender en una temporada cuatro veces más locales que los que tenés.
      const tope = Math.max(5_000, Math.round(ritmoSemanal(p, e, o) * LARGO_TEMPORADA * 2.5));
      if (Number.isFinite(num('basicos'))) o.plan.basicos = Math.round(limitar(num('basicos'), 0, tope));
      if (Number.isFinite(num('moda'))) o.plan.moda = Math.round(limitar(num('moda'), 0, tope));
      if (Number.isFinite(num('basicos')) || Number.isFinite(num('moda'))) o.plan.auto = a.auto === true;
      return { ok: true, mensaje: o.plan.auto ? 'El encargado de compras calcula la colección con lo que se viene vendiendo.' : `Plan: ${formatoNumero(o.plan.basicos)} básicos y ${formatoNumero(o.plan.moda)} de moda.` };
    }
    case 'pedirAhora': {
      if (o.plan.pedido || o.pedidos.some((x) => x.temporada === o.temporada.n + 1 && x.origen !== 'reposicion')) return { ok: false, mensaje: 'La colección de la próxima temporada ya está encargada.' };
      const origen = p.semana <= limitePedido(o, o.proveedor) ? o.proveedor : p.semana <= limitePedido(o, 'taller') ? 'taller' : null;
      if (!origen) return { ok: false, mensaje: 'Ya no hay tiempo de encargar una colección para la temporada que viene: vas a tener que comprarle a mayoristas.' };
      const cant = o.plan.auto ? planSugerido(p, e, o) : { basicos: o.plan.basicos, moda: o.plan.moda };
      const sena = senaDe(p, e, origen, cant.basicos, cant.moda);
      if (sena > Math.max(0, e.libro.saldos.caja)) return { ok: false, mensaje: `El taller pide ${formatoMoneda(sena, moneda)} de seña (${formatoPorcentaje(D.compra.sena, 0)}) y la caja no alcanza. Encargá menos o conseguí plata antes.` };
      const ped = pedir(p, e, o, origen, o.temporada.n + 1, cant.basicos, cant.moda, inicioTemporada(o.temporada.n + 1));
      o.plan.pedido = true;
      return ped ? { ok: true, mensaje: `Encargaste ${formatoNumero(ped.basicos + ped.moda)} prendas; pagaste ${formatoMoneda(ped.sena, moneda)} de seña.` } : { ok: true, mensaje: 'No encargaste nada para la próxima temporada.' };
    }
    case 'reponer': {
      const b = Math.max(0, Math.round(num('basicos') || 0));
      const mo = Math.max(0, Math.round(num('moda') || 0));
      if (b + mo <= 0) return { ok: false, mensaje: 'Cantidad inválida.' };
      const topeRepo = Math.max(3_000, Math.round(ritmoSemanal(p, e, o) * 16));
      if (b + mo > topeRepo) return { ok: false, mensaje: `El taller no puede hacer tanto de una vez: como mucho ${formatoNumero(topeRepo)} prendas por pedido.` };
      const s = p.semana - inicioTemporada(o.temporada.n);
      if (mo > 0 && s + D.compra.reposicion.semanas >= D.fases.lleno + D.fases.rebajas) return { ok: false, mensaje: 'La moda repuesta llegaría con la temporada terminando: no conviene.' };
      const costo = b * costoPrenda(p, e, 'basico', 'reposicion') + mo * costoPrenda(p, e, 'moda', 'reposicion');
      pedir(p, e, o, 'reposicion', o.temporada.n, b, mo, p.semana + D.compra.reposicion.semanas);
      return { ok: true, mensaje: `Le pediste ${formatoNumero(b + mo)} prendas al taller (${formatoMoneda(costo, moneda)}, se pagan a 30 días de que llegan). Llegan en ${D.compra.reposicion.semanas} semanas.` };
    }
    case 'vidriera': {
      if (typeof a.auto === 'boolean') {
        o.vidrieraAuto = a.auto;
        return { ok: true, mensaje: a.auto ? 'Se renueva la vidriera al empezar cada temporada y al empezar las rebajas.' : 'La vidriera se renueva solo cuando lo pidas.' };
      }
      if (!local) return { ok: false, mensaje: 'Local desconocido.' };
      renovarVidriera(p, e, local);
      return { ok: true, mensaje: `Vidriera nueva en ${local.nombre}.` };
    }
    case 'sistemaTalles': {
      if (o.curva.sistema) return { ok: false, mensaje: 'Ya tenés el sistema de curva de talles.' };
      const costo = desdeUSD(p, e.pais, D.curva.sistemaUSD, 'servicios');
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `El sistema cuesta ${formatoMoneda(costo, moneda)}. No alcanza la caja.` };
      comprarBien(p, e, 'Sistema de ventas por talle y color', costo, 36, { iva: true });
      o.curva.sistema = true;
      return { ok: true, mensaje: 'Desde ahora se registra qué talle y color se vende en cada local: en una temporada, la curva de talles se ajusta a tus clientes.' };
    }
    case 'abrirLocal': {
      const ciudadId = typeof a.ciudadId === 'string' ? a.ciudadId : '';
      if (!PAISES[e.pais].ciudades.some((x) => x.id === ciudadId)) return { ok: false, mensaje: 'Ciudad desconocida.' };
      const ub = ubicacionRopa(typeof a.ubicacion === 'string' ? a.ubicacion : 'calle');
      const necesario = necesarioAbrirRopa(p, e, ciudadId, ub);
      if (e.libro.saldos.caja < necesario) return { ok: false, mensaje: `Para abrir necesitás ${formatoMoneda(necesario, moneda)} en caja (40% de la obra más IVA, el depósito y la mercadería para arrancar).` };
      const l = nuevoLocal(p, e, az, ciudadId, ub, o.locales.length + 1);
      o.locales.push(l);
      arrancarObra(p, e, l);
      return { ok: true, mensaje: `Empieza la obra de ${l.nombre}: abre en unas ${l.semanasRestantes} semanas.` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

export function necesarioAbrirRopa(p: EstadoPartida, e: Empresa, ciudadId: string, ub: DatosUbicacionComercio): Centavos {
  const iva = 1 + PAISES[e.pais].impuestos.iva;
  const l = { ubicacion: ub.id, ciudadId } as LocalRopa;
  const mercaderia = prendasEstimadas(e, l) * 10 * costoPrenda(p, e, 'moda', 'mayorista') * 0.8;
  return redondear(costoObraRopa(p, e) * iva * ANTICIPO_OBRA + alquilerRopa(p, e, ciudadId, ub) * 3 + mercaderia * iva);
}

// ---------------- Métricas ----------------

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = o.meses.slice(-6);
  const ventas = ult.reduce((s, m) => s + m.ventas, 0);
  const costo = ult.reduce((s, m) => s + m.costo, 0);
  const rebajas = ult.reduce((s, m) => s + m.rebajas, 0);
  const ab = abiertos(o);
  const pas = ab.reduce((s, l) => s + l.semana.peatones, 0);
  const ent = ab.reduce((s, l) => s + l.semana.entran, 0);
  const com = ab.reduce((s, l) => s + l.semana.compran, 0);
  const vs = ab.reduce((s, l) => s + l.semana.ventas, 0);
  const pr = ab.reduce((s, l) => s + l.semana.prendas, 0);
  const sinTalle = ab.length > 0 ? ab.reduce((s, l) => s + l.semana.sinTalle, 0) / ab.length : 0;
  const t = o.temporada;
  const fase = faseTemporada(o, p.semana);
  const semTemp = p.semana - inicioTemporada(t.n);
  const ritmo = Math.max(1, o.semana.prendas);
  const ebitdaLocal = ab.length > 0 ? ab.reduce((s, l) => s + (l.ebitdaMeses.length > 0 ? (l.ebitdaMeses.reduce((a, x) => a + x, 0) / l.ebitdaMeses.length) * 12 : 0), 0) / ab.length : 0;
  const pMargen = ventas > 0 ? 1 - costo / ventas : 1 - D.moda.costoUSD / D.moda.precioUSD;
  return [
    metrica('temporada', `Semana de la temporada (de ${LARGO_TEMPORADA})`, semTemp + 1, 'numero', [
      `${textoTemporada(e, t.n)}: semana ${semTemp + 1} de ${LARGO_TEMPORADA} (${fase === 'lleno' ? 'precio lleno' : fase === 'rebajas' ? `rebajas de ${formatoPorcentaje(o.rebajas.descuento, 0)}` : `liquidación de ${formatoPorcentaje(o.rebajas.liquidacion, 0)}`})`,
      t.revelado ? `La moda de esta temporada se vende ${formatoNumero(t.acierto * 100, 0)}% de lo normal` : 'Todavía no se sabe si la colección pegó (se sabe a las tres semanas).',
      `Moda vendida: ${formatoNumero(t.modaVendida)} de ${formatoNumero(t.modaComprada)} compradas (${formatoPorcentaje(t.modaComprada > 0 ? t.modaVendida / t.modaComprada : 0, 0)})`,
      'Lo que sobre de moda al final se vende a un outlet por ~30% de lo que costó.',
    ], { termino: 'temporada', decimales: 0 }),
    metrica('trafico', 'Gente que pasa por semana', pas, 'numero', [`Entran ${formatoNumero(ent)} (${formatoPorcentaje(pas > 0 ? ent / pas : 0, 1)}) y compran ${formatoNumero(com)} (${formatoPorcentaje(ent > 0 ? com / ent : 0, 0)} de los que entran)`, 'Entran más con la vidriera nueva, la marca conocida y en rebajas; compran más con buen precio, buena atención y si está su talle.'], { termino: 'conversion' }),
    metrica('conversion', 'Conversión (entran y compran)', ent > 0 ? com / ent : 0, 'porcentaje', [`${formatoNumero(com)} compras de ${formatoNumero(ent)} personas que entraron la última semana`, 'Lo normal en ropa: 20% a 35%.'], { termino: 'conversion', decimales: 0, tono: ent > 0 && com / ent < 0.18 ? 'alerta' : 'neutro' }),
    metrica('ticket', 'Ticket promedio', com > 0 ? redondear(vs / com) : 0, 'dinero', [`${formatoNumero(com > 0 ? pr / com : 0, 1)} prendas por compra`, `Precio de lista: básicos ${formatoMoneda(o.precios.basico, moneda)}, moda ${formatoMoneda(o.precios.moda, moneda)}`], { moneda, termino: 'ticket' }),
    metrica('margenBruto', 'Margen bruto (después de rebajas)', pMargen, 'porcentaje', [
      ventas > 0 ? `Últimos 6 meses: ventas ${formatoMoneda(ventas, moneda)} − costo de las prendas ${formatoMoneda(costo, moneda)}` : 'Sin ventas todavía.',
      `Las rebajas y la liquidación se comieron ${formatoMoneda(rebajas, moneda)} (lo que se dejó de cobrar respecto del precio de lista)`,
      'Lo normal: 50% a 60% a precio lleno, 40% a 50% después de rebajas.',
    ], { termino: 'margenBruto', decimales: 1, tono: ventas > 0 && pMargen < 0.38 ? 'alerta' : ventas > 0 && pMargen > 0.48 ? 'bien' : 'neutro' }),
    metrica('stockSemanas', 'Semanas de stock', (o.stock.basicos.unidades + o.stock.moda.unidades) / ritmo, 'numero', [
      `Básicos: ${formatoNumero(o.stock.basicos.unidades)} prendas (a ${formatoMoneda(costoUnitario(o, 'basicos'), moneda)} de costo)`,
      `Moda: ${formatoNumero(o.stock.moda.unidades)} prendas (a ${formatoMoneda(costoUnitario(o, 'moda'), moneda)})`,
      ...o.pedidos.map((x) => `En camino: ${formatoNumero(x.basicos + x.moda)} prendas (${x.origen === 'importado' ? 'importadas' : x.origen === 'reposicion' ? 'reposición' : 'del taller'}), llegan en ${Math.max(0, x.semanaLlegada - p.semana)} semanas`),
    ], { decimales: 0, termino: 'diasStock' }),
    metrica('sinTalle', 'Se fueron sin su talle', sinTalle, 'porcentaje', [`Curva de talles: ${formatoPorcentaje(curvaTalles(e, o), 0)} de los clientes encuentra su talle cuando hay stock${o.curva.sistema ? ' (con el sistema, se ajusta a tus clientes)' : ''}`, 'Con poco stock quedan talles sueltos y se pierden más ventas.'], { termino: 'curvaTalles', decimales: 0, tono: sinTalle > 0.3 ? 'alerta' : 'neutro' }),
    metrica('ebitdaLocal', 'EBITDA por local, al año', ebitdaLocal, 'dinero', [
      'Ventas − prendas − personal del local − alquiler − servicios y comisiones, promedio de los últimos 12 meses (o desde que abrió), llevado a un año.',
      ...ab.map((l) => `${l.nombre}: ${formatoMoneda(l.ebitdaMeses.length > 0 ? redondear((l.ebitdaMeses.reduce((a, x) => a + x, 0) / l.ebitdaMeses.length) * 12) : 0, moneda)} por año`),
      'Una tienda de ropa bien llevada gana entre 8% y 15% de lo que vende.',
    ], { moneda, termino: 'ebitda', tono: ebitdaLocal > 0 ? 'bien' : ab.length > 0 ? 'alerta' : 'neutro' }),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const ebitda = ult.length > 0 ? redondear((er.ebitda * 12) / ult.length) : 0;
  const n = abiertos(o).length;
  const mult = n <= 1 ? 3.5 : n <= 3 ? 4.5 : n <= 9 ? 5.5 : 7;
  const ajuste = p.mundo.paises[e.pais].humorInversor * (e.pais === 'AR' ? 0.75 : 1);
  const pasos: string[] = [n <= 1 ? 'Un local solo: 3,5 veces su EBITDA anual.' : `Una cadena de ${n} locales: ${formatoNumero(mult, 1)} veces el EBITDA.`];
  pasos.push(`× humor de los inversores${e.pais === 'AR' ? ' y riesgo país' : ''} (${formatoNumero(ajuste, 2)})`);
  pasos.push(`EBITDA anualizado: ${formatoMoneda(ebitda, moneda)}`);
  const porGanancia = redondear(Math.max(0, ebitda) * mult * ajuste);
  const stock = o.stock.basicos.valor + o.stock.moda.valor;
  const activos = Math.max(0, redondear(valorLibrosBienes(e) * 0.3 + stock * 0.4) + e.libro.saldos.caja - -e.libro.saldos.deudaBancaria - -e.libro.saldos.cuentasPorPagar);
  pasos.push(`Por ganancias: ${formatoMoneda(porGanancia, moneda)}`);
  pasos.push(`Piso por activos (obra a ~30%, prendas a 40% de su costo, más caja, menos deudas y proveedores): ${formatoMoneda(activos, moneda)}`);
  const valor = Math.max(porGanancia, activos);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const l = o.locales.find((x) => x.estado === 'abierto') ?? o.locales[0];
  const n = o.locales.length;
  const etapa = l.estado !== 'abierto' ? 0 : n >= 10 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : 1;
  const lugares = ['Local en obra', 'Una tienda de ropa', 'Dos locales', 'Una cadena de tiendas', 'Una marca con locales en todo el país'];
  const fase = faseTemporada(o, p.semana);
  const ocupacion = Math.min(1, l.semana.entran / 1500);
  return {
    familia: 'comercio',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'vendedor', cantidad: Math.max(1, Math.round(personas(area(e, 'vendedores')) / Math.max(1, n) / 2)), ocupacion },
      { rol: 'cliente', cantidad: Math.min(10, Math.round(l.semana.entran / 150)), ocupacion },
      { rol: 'peaton', cantidad: Math.min(14, Math.round(l.semana.peatones / 1500)), ocupacion: 0.5 },
    ],
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: ocupacion,
    luces: l.estado === 'abierto' && l.clausura <= 0,
    temporada: fase === 'lleno' ? 'normal' : 'alta',
    alerta: l.clausura > 0 ? 'clausura' : l.estado !== 'abierto' ? 'obra' : fase === 'liquidacion' ? 'liquidacion' : fase === 'rebajas' ? 'rebajas' : null,
    tablero: [
      { etiqueta: 'Entran/día', valor: formatoNumero(l.semana.entran / 7, 0) },
      { etiqueta: 'Compran', valor: formatoPorcentaje(l.semana.entran > 0 ? l.semana.compran / l.semana.entran : 0, 0) },
    ],
    extras: { tienda: 1, super: 0, vidriera: l.vidriera, rebajas: fase === 'lleno' ? 0 : 1, locales: n, obra: l.estado === 'abierto' ? 0 : 1, temporadaInvierno: nombreTemporada(e, o.temporada.n) === 'oi' ? 1 : 0 },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  const ab = abiertos(o);
  return {
    prendas: m.prendas,
    locales: ab.length,
    ventasUSD: aUSD(p, e.pais, m.ventas),
    margen: m.ventas > 0 ? 1 - m.costo / m.ventas : 0,
    acierto: o.temporada.revelado ? o.temporada.acierto : 1,
    conversion: o.semana.entran > 0 ? o.semana.compran / o.semana.entran : 0,
    resenas: ab.length > 0 ? ab.reduce((s, l) => s + l.resenas.promedio, 0) / ab.length : 0,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  let nec = 0;
  for (const l of abiertos(o)) nec += dotacionRopa(e, l);
  const cap = capacidadArea(p, e, 'vendedores').valor;
  return { vendedores: cap > 0 ? nec / cap : nec > 0 ? 2 : 0, compras: 0.8, administracion: 0.8 };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ab = abiertos(o);
  const stock = o.stock.basicos.valor + o.stock.moda.valor;
  return {
    abiertos: ab.length,
    enObra: o.locales.filter((l) => l.estado !== 'abierto').length,
    renovacionPendiente: o.locales.some((l) => l.estado === 'abierto' && l.semanasParaRenovar <= 0) ? 1 : 0,
    stockUSD: aUSD(p, e.pais, stock),
    importado: o.pedidos.some((x) => x.origen === 'importado') ? 1 : 0,
    shopping: o.locales.some((l) => l.ubicacion === 'shopping') ? 1 : 0,
    rebajas: faseTemporada(o, p.semana) !== 'lleno' ? 1 : 0,
    modas: 1,
    resenas: ab.length > 0 ? ab.reduce((s, l) => s + l.resenas.promedio, 0) / ab.length : 0,
    sinSeguridadMult: 1,
    cicloNegativoMult: 1 + Math.max(0, -p.mundo.paises[e.pais].ciclo) * 3,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, _az: EstadoAzar): string | null {
  const o = op(e);
  const ab = abiertos(o);
  const elegido = ab[p.semana % Math.max(1, ab.length)];
  switch (efecto) {
    case 'obras':
      if (elegido) elegido.obrasEnLaCalle = Math.round(valor);
      return elegido ? `Afecta a ${elegido.nombre}.` : null;
    case 'clausura':
      if (elegido) elegido.clausura = Math.max(elegido.clausura, Math.round(valor));
      return elegido ? `${elegido.nombre} queda cerrado ${Math.round(valor)} semana(s).` : null;
    case 'resenas':
      for (const l of ab) l.resenas.promedio = limitar(l.resenas.promedio + valor, 1, 5);
      return null;
    case 'conocimiento':
      for (const l of ab) l.conocimiento = limitar(l.conocimiento + valor, 0.01, 0.9);
      return null;
    case 'alquiler':
      for (const l of ab) if (l.semanasParaRenovar <= 0) {
        l.alquilerMensual = redondear(l.alquilerMensual * (1 + valor));
        l.semanasParaRenovar = 156;
      }
      return null;
    case 'renovarSinAumento':
      for (const l of ab) if (l.semanasParaRenovar <= 0) l.semanasParaRenovar = 156;
      return null;
    case 'demoraHabilitacion':
      for (const l of o.locales) if (l.estado !== 'abierto') l.semanasRestantes += Math.round(valor);
      return null;
    case 'acierto':
      o.temporada.acierto = limitar(o.temporada.acierto + valor, 0.35, 1.9);
      return null;
    case 'demoraImportacion': {
      const imp = o.pedidos.filter((x) => x.origen === 'importado');
      for (const x of imp) x.semanaLlegada += Math.round(valor);
      return imp.length > 0 ? `La colección importada llega ${Math.round(valor)} semanas más tarde.` : null;
    }
    case 'robo': {
      const u = Math.round(o.stock.moda.unidades * valor);
      if (u <= 0) return null;
      const costo = sacarStock(o, 'moda', u);
      if (costo > 0) mover(e.libro, p.semana, 'Prendas robadas', 'otrosGastos', 'inventario', costo);
      return `Se llevaron ${formatoNumero(u)} prendas (${formatoMoneda(costo, monedaDe(e.pais))} a costo).`;
    }
  }
  return null;
}

function costoCierre(p: EstadoPartida, e: Empresa): number {
  let total = 0;
  for (const a of e.equipo.areas) for (const c of a.personas) total += c.cantidad * indemnizacion(e, sueldoArea(p, e, a), c.semanasExperiencia);
  for (const x of e.equipo.ejecutivos) total += indemnizacion(e, x.sueldo, p.semana - x.semanaIngreso);
  return total;
}

function cambiarMoneda(e: Empresa, r: (x: number) => number): void {
  const o = op(e);
  o.precios.basico = r(o.precios.basico);
  o.precios.moda = r(o.precios.moda);
  o.stock.basicos.valor = r(o.stock.basicos.valor);
  o.stock.moda.valor = r(o.stock.moda.valor);
  for (const x of o.pedidos) {
    x.costoBasico = r(x.costoBasico);
    x.costoModa = r(x.costoModa);
    x.sena = r(x.sena);
  }
  for (const t of [o.temporada, ...o.historiaTemporadas]) {
    t.ventas = r(t.ventas);
    t.perdidaOutlet = r(t.perdidaOutlet);
  }
  for (const l of o.locales) {
    l.alquilerMensual = r(l.alquilerMensual);
    l.semana.ventas = r(l.semana.ventas);
    l.semana.costo = r(l.semana.costo);
    for (const k of ['ventas', 'costo', 'personal', 'alquiler', 'otros'] as const) l.mes[k] = r(l.mes[k]);
    l.ebitdaMeses = l.ebitdaMeses.map(r);
  }
  o.semana.ventas = r(o.semana.ventas);
  o.semana.costo = r(o.semana.costo);
  for (const m of [...o.meses, o.mesActual]) {
    m.ventas = r(m.ventas);
    m.costo = r(m.costo);
    m.personal = r(m.personal);
    m.rebajas = r(m.rebajas);
  }
}

export const RUBRO_MODULO_ROPA: ModuloFamilia = {
  id: 'comercio',
  crearOperacion,
  inversionInicial,
  semana,
  cierreMes,
  accion,
  metricas,
  valuar,
  escena,
  indicadores,
  sobrecarga,
  variables,
  efectoEvento,
  costoCierre,
  cambiarMoneda,
};

