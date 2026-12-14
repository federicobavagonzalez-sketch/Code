// Familia 18 · Turismo y hotelería — rubros Hotel y Agencia de viajes.
// Hotel: la habitación que no se vendió hoy se perdió; la temporada decide la ocupación; las agencias online
// llenan pero cobran comisión; el tipo de cambio decide si vienen extranjeros.
// Agencia: cobrás antes de pagar (la plata de los pasajeros trabaja para vos), el margen es fino, los cupos
// son más baratos pero si no se venden se pierden, y el dólar decide si la gente viaja afuera.

import { mercadoEpoca } from '../mundo/tecnologias';
import { PAISES } from '../../datos/paises';
import { RUBRO_AGENCIA_VIAJES } from '../../datos/rubros/agencia-viajes';
import { RUBRO_HOTEL } from '../../datos/rubros/hotel';
import type { DatosDestinoHotel, DatosPaqueteViaje, DatosRubroTurismo } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, deUSD, desdeUSD, fechaDe, limitar, monedaDe, nuevoId } from '../contexto';
import { poisson, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, areaDelFundador, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBienEnCuotas, devengarDiferido, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { CupoViaje, Empresa, EstadoPartida, EstadoTurismo, HotelTur, Mercado, MesTurismo, PaisId, ReservaViaje, Suceso, TarifasHotel } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

// ---------------- Datos y ayudas ----------------

export function esHotel(e: Empresa): boolean {
  return e.rubro === 'hotel';
}

export function datosTur(e: Empresa): DatosRubroTurismo {
  return esHotel(e) ? RUBRO_HOTEL : RUBRO_AGENCIA_VIAJES;
}

export function opTur(e: Empresa): EstadoTurismo {
  if (e.operacion.tipo !== 'turismo') throw new Error('La empresa no es de turismo');
  return e.operacion;
}
const op = opTur;

export function destinosDe(pais: PaisId): DatosDestinoHotel[] {
  return (RUBRO_HOTEL.destinos ?? []).filter((d) => d.pais === pais);
}

export function destino(id: string): DatosDestinoHotel {
  const ds = RUBRO_HOTEL.destinos ?? [];
  return ds.find((d) => d.id === id) ?? ds[0];
}

export function paquetesDe(pais: PaisId): DatosPaqueteViaje[] {
  return (RUBRO_AGENCIA_VIAJES.paquetes ?? []).filter((x) => x.pais === pais);
}

export function paquete(id: string): DatosPaqueteViaje {
  const ps = RUBRO_AGENCIA_VIAJES.paquetes ?? [];
  return ps.find((x) => x.id === id) ?? ps[0];
}

/**
 * Cuánto vale hoy el dólar en el país, descontada la inflación (1 = como al empezar el juego).
 * Más de 1: la moneda del país está barata (viajar afuera es caro y vienen más extranjeros).
 */
export function dolarReal(p: EstadoPartida, pais: PaisId): number {
  const ep = p.mundo.paises[pais];
  return (ep.tipoDeCambio / Math.max(1e-9, ep.indicePrecios)) * p.mundo.paises.US.indicePrecios / PAISES[pais].tipoDeCambio;
}

export type Temporada = 'alta' | 'media' | 'baja';

export function temporadaDe(d: DatosDestinoHotel, mes: number): Temporada {
  const prom = d.ocupacion.reduce((s, x) => s + x, 0) / 12;
  const o = d.ocupacion[mes];
  return o > prom * 1.12 ? 'alta' : o < prom * 0.88 ? 'baja' : 'media';
}

/** Tarifa por noche que cobran los hoteles parecidos del destino en esa temporada. */
export function tarifaReferencia(p: EstadoPartida, e: Empresa, d: DatosDestinoHotel, temporada: Temporada): Centavos {
  const meses = d.ocupacion.map((o, i) => ({ o, i })).filter((x) => temporadaDe(d, x.i) === temporada);
  const prom = d.ocupacion.reduce((s, x) => s + x, 0) / 12;
  // Un destino parejo puede no tener meses de alta (o de baja): se toma su mes más lleno (o más vacío).
  const extremo = temporada === 'alta' ? Math.max(...d.ocupacion) : temporada === 'baja' ? Math.min(...d.ocupacion) : prom;
  const ocTemp = meses.length > 0 ? meses.reduce((s, x) => s + x.o, 0) / meses.length : extremo;
  return redondear(desdeUSD(p, e.pais, d.tarifaUSD * RUBRO_HOTEL.ajusteSegmento[e.segmento].tarifa * Math.pow(ocTemp / prom, 0.6), 'turismo'));
}

function tarifasReferencia(p: EstadoPartida, e: Empresa, d: DatosDestinoHotel): TarifasHotel {
  return { alta: tarifaReferencia(p, e, d, 'alta'), media: tarifaReferencia(p, e, d, 'media'), baja: tarifaReferencia(p, e, d, 'baja') };
}

/** Calidad que esperan los huéspedes según las estrellas del hotel. */
function calidadEsperada(e: Empresa): number {
  return e.segmento === 'premium' ? 86 : e.segmento === 'barato' ? 62 : 75;
}

function mercadoDe(e: Empresa, id: string): Mercado | undefined {
  return e.mercados.find((m) => m.id === id);
}

function mesVacio(): MesTurismo {
  return { disponibles: 0, vendidas: 0, ingresoHabitaciones: 0, otros: 0, comisiones: 0, pasajeros: 0, vendido: 0, viajaron: 0, margen: 0, cupoPerdido: 0, ventas: 0 };
}

function semanaHotelVacia(): HotelTur['semana'] {
  return { disponibles: 0, vendidas: 0, directas: 0, ota: 0, mayoristas: 0, rechazadas: 0, tarifa: 0, ingresoHabitaciones: 0, ocupacion: 0 };
}

function mesHotelVacio(): HotelTur['mes'] {
  return { disponibles: 0, vendidas: 0, ingresoHabitaciones: 0, otros: 0, comisiones: 0, costos: 0 };
}

// ---------------- Hotel: inversión y costos ----------------

/**
 * Equipar el hotel. Un edificio alquilado se toma ya amoblado (es un hotel que funcionaba): se paga reponer
 * ropa blanca, pintura y sistemas (~25%). Un edificio comprado se equipa entero.
 */
export function costoEquipamiento(p: EstadoPartida, e: Empresa, habitaciones: number, propio: boolean): Centavos {
  return redondear(desdeUSD(p, e.pais, RUBRO_HOTEL.equipamientoHabitacionUSD * RUBRO_HOTEL.ajusteSegmento[e.segmento].inversion * habitaciones * (propio ? 1 : 0.25), 'obras'));
}

export function precioEdificio(p: EstadoPartida, e: Empresa, d: DatosDestinoHotel, habitaciones: number): Centavos {
  return redondear(desdeUSD(p, e.pais, RUBRO_HOTEL.compraHabitacionUSD * RUBRO_HOTEL.ajusteSegmento[e.segmento].inversion * d.inmueble * habitaciones, 'obras'));
}

export function alquilerHotel(p: EstadoPartida, e: Empresa, d: DatosDestinoHotel, habitaciones: number): Centavos {
  return redondear(desdeUSD(p, e.pais, RUBRO_HOTEL.alquilerHabitacionMesUSD * RUBRO_HOTEL.ajusteSegmento[e.segmento].inversion * d.inmueble * habitaciones, 'alquileres'));
}

export function costoRenovacion(p: EstadoPartida, e: Empresa, habitaciones: number): Centavos {
  return redondear(desdeUSD(p, e.pais, RUBRO_HOTEL.renovacionHabitacionUSD * RUBRO_HOTEL.ajusteSegmento[e.segmento].inversion * habitaciones, 'obras'));
}

function nuevoHotel(p: EstadoPartida, e: Empresa, az: EstadoAzar, d: DatosDestinoHotel, habitaciones: number, propio: boolean, numero: number): HotelTur {
  const m = crearMercado(p, az, `Hoteles de ${d.nombre}`, RUBRO_HOTEL.nombresCompetidores, Math.min(10, d.competidores), RUBRO_HOTEL.calidadCompetidores, habitaciones * 7, e.pais === 'US' ? 400_000 : 80_000, d.ciudadId);
  e.mercados.push(m);
  return {
    id: nuevoId(p, 'h'),
    nombre: numero === 1 ? e.nombre : `${e.nombre} ${d.nombre}`,
    destinoId: d.id,
    estado: 'adecuacion',
    // Un hotel alquilado ya funcionaba: se reabre en semanas. Uno comprado hay que adecuarlo.
    semanasRestantes: propio ? RUBRO_HOTEL.semanasApertura[e.pais] : Math.ceil(RUBRO_HOTEL.semanasApertura[e.pais] / 2),
    propio,
    habitaciones,
    enRenovacion: 0,
    semanasRenovacion: 0,
    estadoHabitaciones: 92,
    tarifas: tarifasReferencia(p, e, d),
    precioDinamico: false,
    ota: true,
    cupoMayoristas: 0,
    desayuno: e.segmento !== 'barato',
    restaurante: e.segmento === 'premium',
    resenas: { promedio: 4.1, cantidad: 0 },
    directo: 0.08,
    alquilerMensual: propio ? 0 : alquilerHotel(p, e, d, habitaciones),
    clausura: 0,
    ocupadasSuavizado: habitaciones * 0.5,
    mercadoId: m.id,
    semana: semanaHotelVacia(),
    mes: mesHotelVacio(),
    ebitdaMeses: [],
  };
}

/** Paga la inversión de un hotel: equipamiento (en cuotas) y, según el caso, el edificio o el depósito del alquiler. */
function pagarHotel(p: EstadoPartida, e: Empresa, h: HotelTur): void {
  const d = destino(h.destinoId);
  comprarBienEnCuotas(p, e, h.propio ? `Equipamiento (${h.nombre})` : `Adecuación: ropa blanca, pintura y sistemas (${h.nombre})`, costoEquipamiento(p, e, h.habitaciones, h.propio), 96, 0.35, 6, 4);
  if (h.propio) {
    comprarBienEnCuotas(p, e, `Edificio (${h.nombre})`, precioEdificio(p, e, d, h.habitaciones), 600, 0.4, 24, 4);
  } else {
    mover(e.libro, p.semana, `Depósito del alquiler (${h.nombre})`, 'depositos', 'caja', Math.min(Math.max(0, e.libro.saldos.caja), h.alquilerMensual * 2), 'inversion');
  }
}

export interface NecesidadesHotel {
  recepcion: number;
  habitaciones: number;
  mantenimiento: number;
  gastronomia: number;
}

/** Gente que necesita un hotel para lo que tiene ocupado (jornadas completas, 7 días por semana). */
export function necesidadesHotel(e: Empresa, h: HotelTur, ocupadasDia: number): NecesidadesHotel {
  const D = RUBRO_HOTEL;
  const aj = D.ajusteSegmento[e.segmento].personal;
  const turnos = 7 / 5.5;
  const huespedesDia = ocupadasDia * 1.7;
  return {
    recepcion: Math.max(D.productividad.recepcionMinima, (h.habitaciones / D.productividad.recepcionPorHabitaciones) * 4) * Math.sqrt(aj),
    habitaciones: (ocupadasDia / D.productividad.mucama) * turnos * aj,
    mantenimiento: Math.max(0.6, h.habitaciones / D.productividad.mantenimiento) * aj,
    gastronomia: ((h.desayuno ? Math.max(0.5, huespedesDia / 50) : 0) + (h.restaurante ? Math.max(3, huespedesDia / 18) : 0)) * turnos * aj,
  };
}

function necesidadesTotales(e: Empresa, o: EstadoTurismo): NecesidadesHotel {
  const t: NecesidadesHotel = { recepcion: 0, habitaciones: 0, mantenimiento: 0, gastronomia: 0 };
  for (const h of o.hoteles) {
    if (h.estado !== 'abierto' && h.semanasRestantes > 5) continue;
    const n = necesidadesHotel(e, h, h.ocupadasSuavizado);
    t.recepcion += n.recepcion;
    t.habitaciones += n.habitaciones;
    t.mantenimiento += n.mantenimiento;
    t.gastronomia += n.gastronomia;
  }
  return t;
}

/** Lo que pesa la moneda del país en la demanda: extranjeros si está barata; los locales viajan menos afuera y más adentro. */
function factorCambio(p: EstadoPartida, e: Empresa, d: DatosDestinoHotel): { factor: number; pasos: string } {
  const dr = dolarReal(p, e.pais);
  if (e.pais === 'US') return { factor: 1, pasos: 'Destino en dólares: el tipo de cambio casi no mueve la demanda.' };
  const ext = d.extranjeros * Math.pow(dr, 1.1);
  const loc = (1 - d.extranjeros) * Math.pow(dr, 0.35);
  return {
    factor: ext + loc,
    pasos: `Dólar real ${formatoNumero(dr, 2)} (1 = como al empezar): extranjeros ${formatoPorcentaje(d.extranjeros, 0)} de los huéspedes × ${formatoNumero(Math.pow(dr, 1.1), 2)}; locales × ${formatoNumero(Math.pow(dr, 0.35), 2)} (con el dólar caro viajan menos afuera)`,
  };
}

export interface DemandaHotel {
  referencia: Centavos;
  tarifa: Centavos;
  temporada: Temporada;
  precioRelativo: number;
  visibilidad: number;
  calidad: number;
  mpi: number;
  noches: number;
  pasos: string[];
}

/** Demanda de noches de una semana para un hotel, a la tarifa dada. */
function demandaHotel(p: EstadoPartida, e: Empresa, o: EstadoTurismo, h: HotelTur, tarifa: Centavos, calidad: number, f: { mes: number }): DemandaHotel {
  const D = RUBRO_HOTEL;
  const d = destino(h.destinoId);
  const ep = p.mundo.paises[e.pais];
  const temporada = temporadaDe(d, f.mes);
  const m = mercadoDe(e, h.mercadoId);
  const comps = m ? competidoresActivos(m) : [];
  const precioComp = comps.length > 0 ? comps.reduce((s, c) => s + c.precio, 0) / comps.length : 1;
  const referencia = redondear(tarifaReferencia(p, e, d, temporada) * precioComp);
  const valorDesayuno = h.desayuno ? 1 + D.desayuno.valor : 1;
  const precioRel = tarifa / Math.max(1, referencia * valorDesayuno);
  const negocios = limitar(d.negocios * (e.cliente === 'empresas' ? 1.3 : 0.7), 0, 0.6);
  const elast = (1 - negocios) * D.elasticidad[e.segmento] + negocios * -0.6;
  const visibilidad = h.ota ? 0.88 + 0.12 * h.directo : 0.25 + 0.65 * h.directo;
  const resF = h.resenas.cantidad > 5 ? Math.exp(0.7 * (h.resenas.promedio - 4.1)) : 1;
  const calF = Math.exp((calidad - calidadEsperada(e)) / 35);
  const mpi = visibilidad * Math.pow(Math.max(0.2, precioRel), elast) * resF * calF;
  const cambio = factorCambio(p, e, d);
  const economia = efectoEconomia(ep, D.sensibilidad.economia * (1 - d.extranjeros));
  const disponibles = (h.habitaciones - h.enRenovacion) * 7;
  const noches = disponibles * d.ocupacion[f.mes] * economia * cambio.factor * o.golpe.factor * mpi;
  const moneda = monedaDe(e.pais);
  return {
    referencia,
    tarifa,
    temporada,
    precioRelativo: precioRel,
    visibilidad,
    calidad,
    mpi,
    noches,
    pasos: [
      `Ocupación típica de ${d.nombre} en este mes: ${formatoPorcentaje(d.ocupacion[f.mes], 0)} (temporada ${temporada})`,
      `Tarifa de la competencia: ${formatoMoneda(referencia, moneda)}; la tuya: ${formatoMoneda(tarifa, moneda)}${h.desayuno ? ' con desayuno (vale ~8% más)' : ''} → precio relativo ${formatoNumero(precioRel, 2)}`,
      `Te ven: ${formatoPorcentaje(visibilidad, 0)} (${h.ota ? 'estás en las agencias online' : 'sin agencias online: solo el que te conoce'}; reserva directa ${formatoPorcentaje(h.directo, 0)})`,
      `Reseñas ${formatoNumero(h.resenas.promedio, 1)} ★ y calidad ${formatoNumero(calidad, 0)} (los huéspedes de ${D.ajusteSegmento[e.segmento].estrellas} estrellas esperan ~${calidadEsperada(e)})`,
      `Índice de penetración (cuánto vendés respecto de un hotel promedio): ${formatoNumero(mpi, 2)}`,
      `Economía × ${formatoNumero(economia, 2)}; ${cambio.pasos}${o.golpe.semanas > 0 ? `; ${o.golpe.motivo} × ${formatoNumero(o.golpe.factor, 2)}` : ''}`,
    ],
  };
}

// ---------------- Agencia: precios y demanda ----------------

/** Lo que cuesta hoy un paquete por pasajero (lo que se le paga a los proveedores). */
export function costoPaquete(p: EstadoPartida, e: Empresa, d: DatosPaqueteViaje): Centavos {
  const aj = RUBRO_AGENCIA_VIAJES.ajusteSegmento[e.segmento].costo;
  return d.tipo === 'exterior' ? deUSD(p, e.pais, d.costoUSD * aj) : redondear(desdeUSD(p, e.pais, d.costoUSD * aj, 'turismo'));
}

export function precioPaquete(p: EstadoPartida, e: Empresa, d: DatosPaqueteViaje, margen: number): Centavos {
  return redondear(costoPaquete(p, e, d) * (1 + margen));
}

/** Costo por plaza si se compra un cupo garantizado (más barato, pero se paga ya y no se devuelve). */
export function costoCupo(p: EstadoPartida, e: Empresa, d: DatosPaqueteViaje): Centavos {
  const desc = d.descuentoCupo * (1 + bonusCargo(e, 'operaciones') * 0.6);
  return redondear(costoPaquete(p, e, d) * (1 - desc));
}

function promedioPax(d: DatosPaqueteViaje): number {
  return d.pasajerosMes.reduce((s, x) => s + x, 0) / 12;
}

export interface DemandaPaquete {
  id: string;
  semanaViaje: number;
  mesViaje: number;
  mercado: number;
  parte: number;
  pedidos: number;
  pico: boolean;
  pasos: string[];
}

function semanaDeMes(semana: number): { mes: number; desde: number; hasta: number } {
  // Calendario 4-4-5: cada trimestre 13 semanas.
  const semAnio = ((semana % 52) + 52) % 52;
  const trimestre = Math.floor(semAnio / 13);
  const enTrim = semAnio % 13;
  const mesTrim = enTrim < 4 ? 0 : enTrim < 8 ? 1 : 2;
  const inicioAnio = semana - semAnio;
  const desde = inicioAnio + trimestre * 13 + (mesTrim === 0 ? 0 : mesTrim === 1 ? 4 : 8);
  const hasta = desde + (mesTrim === 2 ? 5 : 4) - 1;
  return { mes: trimestre * 3 + mesTrim, desde, hasta };
}

export function mesDeSemana(semana: number): { mes: number; desde: number; hasta: number } {
  return semanaDeMes(semana);
}

function demandaPaquetes(p: EstadoPartida, e: Empresa, o: EstadoTurismo): DemandaPaquete[] {
  const D = RUBRO_AGENCIA_VIAJES;
  const ep = p.mundo.paises[e.pais];
  const dr = dolarReal(p, e.pais);
  const m = e.mercados[0];
  const comps = m ? competidoresActivos(m) : [];
  const conoc = 1 - (1 - e.marketing.conocimiento) * (1 - (o.localCalle ? 0.07 : 0.015)) * (1 - limitar(o.reputacion / 100 - 0.4, 0, 0.5) * 0.3);
  const calidad = limitar(40 + o.reputacion * 0.4 + bonusCargo(e, 'operaciones') * 25, 5, 98);
  const res: DemandaPaquete[] = [];
  for (const k of o.paquetes) {
    if (!k.activo) continue;
    const d = paquete(k.id);
    const semanaViaje = p.semana + d.anticipacion;
    const mv = semanaDeMes(semanaViaje);
    // El mismo paquete se cotiza en varias agencias: entre ellas la gente compara mucho más que lo que cambia
    // cuánto viaja (la elasticidad del dato es la del viaje; la de elegir agencia es varias veces mayor).
    const elast = d.elasticidad * 4.5 * (e.segmento === 'premium' ? 0.7 : e.segmento === 'barato' ? 1.15 : 1);
    const precioRel = (1 + k.margen) / (1 + d.margenTipico);
    const atrUs = atractivo({ calidad, precioRelativo: precioRel, conocimiento: conoc }, elast);
    let atrComp = 0;
    for (const c of comps) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elast);
    // Las agencias online gigantes: baratas y conocidas por todos (en la Argentina la gente todavía va mucho a la agencia).
    const online = (e.pais === 'US' ? 2.2 : 0.9) * atractivo({ calidad: 55, precioRelativo: 0.96, conocimiento: 0.7 }, elast);
    const parte = atrUs / Math.max(1e-9, atrUs + atrComp + online);
    let cambio = 1;
    if (e.pais === 'AR') cambio = d.tipo === 'exterior' ? Math.pow(dr, -1.3) : Math.pow(dr, 0.4);
    const economia = efectoEconomia(ep, D.sensibilidad.economia * (d.publico === 'lujo' ? 1.3 : 1)) * mercadoEpoca(p, e.rubro);
    const mercado = (d.pasajerosMes[mv.mes] / 4.33) * economia * cambio * o.golpe.factor;
    const pico = d.pasajerosMes[mv.mes] > promedioPax(d) * 1.3;
    res.push({
      id: d.id,
      semanaViaje,
      mesViaje: mv.mes,
      mercado,
      parte,
      pedidos: mercado * parte,
      pico,
      pasos: [
        `Pasajeros por semana que compran ${d.nombre} para viajar en ${MES_NOMBRE[mv.mes]}: ${formatoNumero(mercado, 0)}`,
        `Tu parte: ${formatoPorcentaje(parte, 1)} (margen ${formatoPorcentaje(k.margen, 0)} contra ${formatoPorcentaje(d.margenTipico, 0)} típico; te conoce ${formatoPorcentaje(conoc, 0)}; reputación ${formatoNumero(o.reputacion, 0)}; ${comps.length} agencias y las online)`,
        e.pais === 'AR' ? `Dólar real ${formatoNumero(dr, 2)}: ${d.tipo === 'exterior' ? 'viajar afuera' : 'viajar adentro'} × ${formatoNumero(cambio, 2)}` : 'En dólares: el tipo de cambio no pesa.',
      ],
    });
  }
  return res;
}

const MES_NOMBRE = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoTurismo {
  const base: EstadoTurismo = {
    tipo: 'turismo',
    hoteles: [],
    paquetes: [],
    cupos: [],
    reservas: [],
    pagoAlReservar: false,
    empresas: e.cliente === 'empresas',
    localCalle: true,
    reputacion: 50,
    golpe: { factor: 1, semanas: 0, motivo: '' },
    comisionOTAExtra: 0,
    semana: { noches: 0, pasajeros: 0, ventas: 0, perdidos: 0, sinLugar: 0, reclamos: 0 },
    mesActual: mesVacio(),
    meses: [],
    siguienteNumero: 2,
  };
  if (esHotel(e)) {
    const ds = destinosDe(e.pais);
    const d = ds.find((x) => x.id === opc.ubicacion) ?? ds.find((x) => x.ciudadId === opc.ciudadId) ?? ds[0];
    const def = e.segmento === 'premium' ? 30 : e.segmento === 'barato' ? 12 : 18;
    const hab = opc.habitaciones != null && Number.isFinite(opc.habitaciones) ? Math.round(limitar(opc.habitaciones, 10, 200)) : def;
    base.hoteles.push(nuevoHotel(p, e, az, d, hab, e.modelo === 'propio', 1));
  } else {
    base.paquetes = paquetesDe(e.pais).map((d) => ({ id: d.id, activo: d.publico !== 'lujo' || e.segmento === 'premium', margen: d.margenTipico }));
    const D = RUBRO_AGENCIA_VIAJES;
    e.mercados.push(crearMercado(p, az, 'Agencias de viajes de la ciudad', D.nombresCompetidores, 6, D.calidadCompetidores, 0, e.pais === 'US' ? 300_000 : 60_000, opc.ciudadId));
  }
  return base;
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const o = op(e);
  if (esHotel(e)) {
    pagarHotel(p, e, o.hoteles[0]);
    return;
  }
  // Agencia: computadoras, sistema de reservas, licencia de agencia y garantía.
  const D = RUBRO_AGENCIA_VIAJES;
  const aj = D.ajusteSegmento[e.segmento].inversion;
  comprarBienEnCuotas(p, e, 'Local, computadoras y sistema de reservas', redondear(desdeUSD(p, e.pais, 14_000 * aj, 'obras')), 60, 0.5, 4, 4);
  const garantia = redondear(desdeUSD(p, e.pais, e.pais === 'AR' ? 7_000 : 10_000, 'servicios'));
  mover(e.libro, p.semana, 'Garantía de la licencia de agencia (fondo de reserva y seguro)', 'depositos', 'caja', Math.min(Math.max(0, e.libro.saldos.caja), garantia), 'inversion');
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  o.semana = { noches: 0, pasajeros: 0, ventas: 0, perdidos: 0, sinLugar: 0, reclamos: 0 };
  const sucesos = esHotel(e) ? semanaHotel(p, e, o, az) : semanaAgencia(p, e, o, az);
  if (o.golpe.semanas > 0 && --o.golpe.semanas <= 0) {
    o.golpe = { factor: 1, semanas: 0, motivo: '' };
    sucesos.push({ tipo: 'mercado', titulo: 'El turismo se normaliza', texto: 'Pasó el golpe: la gente vuelve a viajar como siempre.', frena: false });
  }
  return sucesos;
}

function calidadHotel(e: Empresa, h: HotelTur, cob: { recepcion: number; habitaciones: number; temporales: number }): number {
  const servicio = limitar(60 + bonusCargo(e, 'operaciones') * 35 - Math.max(0, 1 - cob.recepcion) * 45 - cob.temporales * 14 + (area(e, 'recepcion').moral - 60) / 5, 5, 98);
  return limitar(h.estadoHabitaciones * 0.5 + servicio * 0.5 + (h.restaurante ? 3 : 0), 5, 99);
}

function semanaHotel(p: EstadoPartida, e: Empresa, o: EstadoTurismo, az: EstadoAzar): Suceso[] {
  const D = RUBRO_HOTEL;
  const sucesos: Suceso[] = [];
  const f = fechaDe(p);
  const moneda = monedaDe(e.pais);
  const aj = D.ajusteSegmento[e.segmento];

  // Adecuaciones y renovaciones.
  for (const h of o.hoteles) {
    if (h.estado === 'adecuacion' && --h.semanasRestantes <= 0) {
      h.estado = 'abierto';
      sucesos.push({ tipo: 'empresa', titulo: `¡Abrió ${h.nombre}!`, texto: 'Las primeras semanas nadie te conoce: las agencias online te traen los primeros huéspedes y las reseñas tardan unos meses.', frena: true });
    }
    if (h.enRenovacion > 0 && --h.semanasRenovacion <= 0) {
      const parte = h.enRenovacion / Math.max(1, h.habitaciones);
      h.estadoHabitaciones = limitar(h.estadoHabitaciones + (95 - h.estadoHabitaciones) * parte, 0, 100);
      h.enRenovacion = 0;
      sucesos.push({ tipo: 'empresa', titulo: `Terminó la renovación en ${h.nombre}`, texto: 'Las habitaciones renovadas vuelven a venderse y se notan en las reseñas.', frena: false });
    }
  }

  // Dotación: el gerente contrata para la ocupación que viene (lo que falta en un pico se cubre con eventuales).
  const nec = necesidadesTotales(e, o);
  area(e, 'recepcion').objetivo = Math.ceil(nec.recepcion - (areaDelFundador(p, e)?.area === 'recepcion' ? 1 : 0));
  area(e, 'habitaciones').objetivo = Math.ceil(nec.habitaciones * 0.95);
  area(e, 'mantenimiento').objetivo = Math.round(nec.mantenimiento + 0.2);
  area(e, 'gastronomia').objetivo = Math.round(nec.gastronomia + 0.2);
  const cap = (id: string, b = 0) => capacidadArea(p, e, id, b).valor;
  const capRecep = cap('recepcion', bonusCargo(e, 'operaciones'));
  const capHab = cap('habitaciones', bonusCargo(e, 'operaciones'));
  const capMant = cap('mantenimiento');
  const capGastro = cap('gastronomia');
  const cobRecep = nec.recepcion > 0 ? limitar(capRecep / nec.recepcion, 0, 1.3) : 1;
  const cobMant = nec.mantenimiento > 0 ? limitar(capMant / nec.mantenimiento, 0, 1.3) : 1;
  const cobGastro = nec.gastronomia > 0 ? limitar(capGastro / nec.gastronomia, 0, 1.3) : 1;
  const abiertos = o.hoteles.filter((h) => h.estado === 'abierto');
  const totalHab = abiertos.reduce((s, h) => s + h.habitaciones, 0);

  // Limpieza: lo que no cubren las mucamas propias de esta semana lo cubre personal eventual (más caro y peor).
  let mucamasNecesarias = 0;
  const previas = abiertos.map((h) => necesidadesHotel(e, h, (h.semana.vendidas || h.ocupadasSuavizado * 7) / 7).habitaciones);
  for (const x of previas) mucamasNecesarias += x;
  const faltanMucamas = Math.max(0, mucamasNecesarias - capHab);
  const temporales = mucamasNecesarias > 0 ? faltanMucamas / mucamasNecesarias : 0;
  if (faltanMucamas > 0.05) {
    const costo = redondear(faltanMucamas * sueldoArea(p, e, area(e, 'habitaciones')) * 1.45 * MESES_POR_SEMANA);
    gastar(p, e, 'sueldos', costo, 'Personal eventual de limpieza (agencia)', { iva: true });
  }

  for (const h of o.hoteles) {
    if (h.estado !== 'abierto') {
      h.semana = semanaHotelVacia();
      continue;
    }
    const d = destino(h.destinoId);
    const disponibles = (h.habitaciones - h.enRenovacion) * 7;
    if (h.clausura > 0) {
      h.clausura--;
      h.semana = { ...semanaHotelVacia(), disponibles };
      h.mes.disponibles += disponibles;
      gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.fijoHabitacionMesUSD * aj.costo * h.habitaciones, 'turismo') * MESES_POR_SEMANA), `Luz, gas, seguros y mantenimiento (${h.nombre})`, { iva: true });
      if (!h.propio) gastar(p, e, 'alquileres', redondear(h.alquilerMensual * MESES_POR_SEMANA), `Alquiler del edificio (${h.nombre})`, { iva: true });
      continue;
    }
    const calidad = calidadHotel(e, h, { recepcion: cobRecep, habitaciones: 1 - temporales, temporales });
    const temp = temporadaDe(d, f.mes);
    let tarifa = h.tarifas[temp];
    let dem = demandaHotel(p, e, o, h, tarifa, calidad, f);
    // Mayoristas: compran un cupo a tarifa neta; lo llenan según la temporada (y lo que no venden lo devuelven).
    const llenadoMay = limitar(d.ocupacion[f.mes] * o.golpe.factor * 1.1 + 0.15 + bonusCargo(e, 'comercial') * 0.4, 0, 1);
    const nochesMay = Math.floor(disponibles * h.cupoMayoristas * llenadoMay);
    const capResto = disponibles - nochesMay;
    // Precio dinámico: si viene lleno, sube; si viene flojo, baja (mejor con un gerente de revenue).
    if (h.precioDinamico) {
      const presion = dem.noches / Math.max(1, capResto);
      const eficacia = 0.55 + bonusCargo(e, 'revenue') * 1.3;
      const ajuste = presion > 0.9 ? Math.min(0.45, (presion - 0.9) * 0.9) : presion < 0.6 ? -Math.min(0.25, (0.6 - presion) * 0.6) : 0;
      tarifa = redondear(tarifa * (1 + ajuste * eficacia));
      dem = demandaHotel(p, e, o, h, tarifa, calidad, f);
    }
    const pedidas = poisson(az, dem.noches);
    const vendidasResto = Math.min(pedidas, capResto);
    const rechazadas = pedidas - vendidasResto;
    const parteDirecta = h.ota ? limitar(0.12 + 0.6 * h.directo, 0, 0.9) : 1;
    const directas = Math.round(vendidasResto * parteDirecta);
    const porOta = vendidasResto - directas;
    const vendidas = vendidasResto + nochesMay;
    const tarifaMay = redondear(h.tarifas[temp] * (1 - D.mayoristas.descuento));
    const ingDirecto = directas * tarifa;
    const ingOta = porOta * tarifa;
    const ingMay = nochesMay * tarifaMay;
    const comOta = D.comisionOTA[e.pais] + o.comisionOTAExtra;
    if (ingDirecto > 0) vender(p, e, ingDirecto, `Noches vendidas directo (${h.nombre})`, { comision: 0.025 });
    if (ingOta > 0) vender(p, e, ingOta, `Noches por agencias online (${h.nombre})`, { comision: comOta, plazoSemanas: 4, origen: 'agencias online' });
    if (ingMay > 0) vender(p, e, ingMay, `Noches a mayoristas (${h.nombre})`, { plazoSemanas: D.mayoristas.plazoSemanas, origen: 'mayoristas' });
    const ingresoHab = ingDirecto + ingOta + ingMay;
    const comisiones = redondear(ingOta * comOta * 1.21 + ingDirecto * 0.025 * 1.21);
    // Costos por noche ocupada: amenities, lavandería, energía.
    const huespedes = vendidas * 1.7;
    const costoNoches = redondear(vendidas * desdeUSD(p, e.pais, D.costoNocheUSD * aj.costo, 'turismo'));
    gastar(p, e, 'costoVentas', costoNoches, `Lavandería, amenities y energía (${h.nombre})`, { iva: true, plazoSemanas: 2 });
    let otros = 0;
    let costosGastro = 0;
    if (h.desayuno) costosGastro += redondear(huespedes * desdeUSD(p, e.pais, D.desayuno.costoUSD * aj.costo, 'gastronomia') * (1 + Math.max(0, 1 - cobGastro) * 0.3));
    if (h.restaurante) {
      const venta = redondear(huespedes * desdeUSD(p, e.pais, D.restaurante.gastoHuespedUSD * aj.tarifa, 'gastronomia') * 0.35 * limitar(cobGastro, 0.3, 1));
      if (venta > 0) vender(p, e, venta, `Restaurante y bar (${h.nombre})`, { comision: 0.025 });
      otros += venta;
      costosGastro += redondear(venta * D.restaurante.costo);
      gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.restaurante.fijoMesUSD * aj.costo, 'gastronomia') * MESES_POR_SEMANA), `Restaurante: equipos, gas y mantenimiento (${h.nombre})`, { iva: true });
    }
    if (costosGastro > 0) gastar(p, e, 'costoVentas', costosGastro, `Comida del desayuno y del restaurante (${h.nombre})`, { iva: true, plazoSemanas: 2 });
    const fijo = redondear(desdeUSD(p, e.pais, D.fijoHabitacionMesUSD * aj.costo * h.habitaciones, 'turismo') * MESES_POR_SEMANA);
    gastar(p, e, 'gastosGenerales', fijo, `Luz, gas, internet, seguros y mantenimiento (${h.nombre})`, { iva: true });
    const alquiler = h.propio ? 0 : redondear(h.alquilerMensual * MESES_POR_SEMANA);
    if (alquiler > 0) gastar(p, e, 'alquileres', alquiler, `Alquiler del edificio (${h.nombre})`, { iva: true });

    // Desgaste: más ocupación, más desgaste; mantenimiento y un buen gerente lo frenan.
    const ocup = vendidas / Math.max(1, disponibles);
    h.estadoHabitaciones = limitar(h.estadoHabitaciones - (0.05 + 0.12 * ocup * (1.4 - 0.8 * Math.min(1, cobMant))) * (1 - bonusCargo(e, 'operaciones') * 0.5), 10, 100);

    // Reseñas.
    if (vendidas > 0) {
      const nota = limitar(4.1 + (calidad - calidadEsperada(e)) / 25 - Math.max(0, dem.precioRelativo - 1.2) * 0.9 + (dem.precioRelativo < 0.85 ? 0.1 : 0), 1, 5);
      const nuevas = Math.max(1, Math.round(vendidas * 0.04));
      const peso = Math.min(h.resenas.cantidad, 400);
      h.resenas.promedio = (h.resenas.promedio * peso + nota * nuevas) / (peso + nuevas);
      h.resenas.cantidad += nuevas;
    }
    // Reserva directa: marketing propio, huéspedes que vuelven y el "efecto vidriera" de las agencias online.
    let alcance = 0;
    const publico = h.habitaciones * 40;
    for (const canal of D.canales) {
      const ef = efectoCanal(p, e, canal, publico, 1);
      alcance += (ef.contactos / Math.max(1, abiertos.length) / Math.max(1, publico)) * canal.construyeMarca * (canal.id === 'ferias' ? 0.5 : 0.25);
    }
    const vuelven = (vendidas / Math.max(1, h.habitaciones * 7)) * limitar((h.resenas.promedio - 3.6) / 1.4, 0, 1) * 0.004;
    const vidriera = h.ota ? 0.0015 : 0;
    h.directo = limitar(h.directo * (1 - 0.006) + (0.85 - h.directo) * (alcance * (1 + bonusCargo(e, 'marketing')) + vuelven + vidriera), 0.02, 0.85);
    h.ocupadasSuavizado = h.ocupadasSuavizado * 0.85 + (vendidas / 7 + rechazadas / 14) * 0.15;

    h.semana = { disponibles, vendidas, directas, ota: porOta, mayoristas: nochesMay, rechazadas, tarifa, ingresoHabitaciones: ingresoHab, ocupacion: ocup };
    h.mes.disponibles += disponibles;
    h.mes.vendidas += vendidas;
    h.mes.ingresoHabitaciones += ingresoHab;
    h.mes.otros += otros;
    h.mes.comisiones += comisiones;
    h.mes.costos += costoNoches + costosGastro + fijo + alquiler;
    o.semana.noches += vendidas;
    o.semana.ventas += ingresoHab + otros;
    o.semana.perdidos += rechazadas;
    o.mesActual.disponibles += disponibles;
    o.mesActual.vendidas += vendidas;
    o.mesActual.ingresoHabitaciones += ingresoHab;
    o.mesActual.otros += otros;
    o.mesActual.comisiones += comisiones;
    o.mesActual.ventas += ingresoHab + otros;
    const m = mercadoDe(e, h.mercadoId);
    if (m) {
      m.participacion = limitar(vendidas / Math.max(1, disponibles * (d.competidores + 1) * d.ocupacion[f.mes]), 0, 1);
      for (const c of competidoresActivos(m)) c.ventasSemana = d.ocupacion[f.mes] * 7 * c.capacidad / 7;
    }
  }
  void totalHab;
  void moneda;
  return sucesos;
}

function semanaAgencia(p: EstadoPartida, e: Empresa, o: EstadoTurismo, az: EstadoAzar): Suceso[] {
  const D = RUBRO_AGENCIA_VIAJES;
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const aj = D.ajusteSegmento[e.segmento];

  // Marca: anuncios y boca en boca de los que viajaron contentos.
  const poblacion = (e.pais === 'US' ? 400_000 : 250_000) * D.pesoSegmento[e.segmento];
  let alcance = 0;
  for (const canal of D.canales) {
    const ef = efectoCanal(p, e, canal, poblacion, 1);
    alcance += (ef.contactos / poblacion) * canal.construyeMarca * 0.6;
  }
  const ultimo = o.meses[o.meses.length - 1];
  alcance += ((ultimo?.viajaron ?? 0) / 4.33 / poblacion) * 2 * limitar((o.reputacion - 45) / 40, 0, 1.2);
  alcance += o.localCalle ? 0.0008 : 0;
  actualizarConocimiento(e, alcance, 0.01);

  // Capacidad de venta: agentes (y lo poco que entra solo por la web).
  const capAgentes = capacidadArea(p, e, 'agentes', bonusCargo(e, 'comercial')).valor * (D.pasajerosPorAgente?.[e.pais] ?? 40) / 4.33;
  const dem = demandaPaquetes(p, e, o);
  const pedidosTot = dem.reduce((s, x) => s + x.pedidos, 0);
  const corpPedidos = o.empresas ? (e.pais === 'US' ? 14 : 7) * (0.3 + e.marketing.conocimiento * 2 + bonusCargo(e, 'comercial') * 2) * efectoEconomia(p.mundo.paises[e.pais], 0.8) * o.golpe.factor : 0;
  const factorCap = Math.min(1, capAgentes / Math.max(1e-9, pedidosTot + corpPedidos * 0.5));

  for (const x of dem) {
    const d = paquete(x.id);
    const k = o.paquetes.find((y) => y.id === x.id)!;
    let pedidos = poisson(az, x.pedidos * factorCap);
    o.semana.perdidos += Math.max(0, Math.round(x.pedidos * (1 - factorCap)));
    if (pedidos <= 0) continue;
    // Cupos para ese mes de viaje (se usan primero).
    const cupo = o.cupos.find((c) => c.paqueteId === d.id && x.semanaViaje >= c.semanaDesde && x.semanaViaje <= c.semanaHasta && c.plazas > c.vendidas);
    const deCupo = cupo ? Math.min(pedidos, cupo.plazas - cupo.vendidas) : 0;
    let sinCupo = pedidos - deCupo;
    // En temporada alta, sin cupo propio, a veces no hay lugar en los vuelos.
    if (x.pico && sinCupo > 0) {
      const sinLugar = Math.round(sinCupo * 0.25);
      sinCupo -= sinLugar;
      o.semana.sinLugar += sinLugar;
    }
    pedidos = deCupo + sinCupo;
    if (pedidos <= 0) continue;
    const precio = precioPaquete(p, e, d, k.margen);
    const cobrado = pedidos * precio;
    vender(p, e, cobrado, `Reservas de ${d.nombre} (${pedidos} pasajeros, viajan en ${MES_NOMBRE[x.mesViaje]})`, { diferido: true, comision: 0.015, exento: true, sinBrutos: true });
    let costoPagado = 0;
    if (cupo && deCupo > 0) {
      cupo.vendidas += deCupo;
      costoPagado += deCupo * cupo.costoPlaza;
    }
    let pendientes = sinCupo;
    if (o.pagoAlReservar && sinCupo > 0) {
      const c = sinCupo * costoPaquete(p, e, d);
      gastar(p, e, 'inventario', c, `Pago a proveedores al reservar: ${d.nombre} (${sinCupo} pasajeros)`, {});
      costoPagado += c;
      pendientes = 0;
    }
    o.reservas.push({ paqueteId: d.id, semanaViaje: x.semanaViaje, pasajeros: pedidos, cobrado, costoPagado, plazasCupo: deCupo, pasajerosPendientes: pendientes });
    o.semana.pasajeros += pedidos;
    o.semana.ventas += cobrado;
    o.mesActual.pasajeros += pedidos;
    o.mesActual.vendido += cobrado;
  }
  // Viajes de empresas: cargo por reserva (el pasaje lo paga la empresa directo).
  if (corpPedidos > 0) {
    const n = poisson(az, corpPedidos * Math.min(1, factorCap * 1.2));
    if (n > 0) {
      const cargo = n * redondear(desdeUSD(p, e.pais, (D.cargoEmpresaUSD ?? 35) * aj.tarifa, 'servicios'));
      vender(p, e, cargo, `Cargos por gestión de viajes de empresas (${n} reservas)`, { plazoSemanas: 4, origen: 'empresas' });
      o.semana.ventas += cargo;
      o.mesActual.ventas += cargo;
      o.mesActual.margen += cargo;
      o.semana.pasajeros += n;
    }
  }

  // Viajan: se reconoce la venta y se paga a los proveedores lo que falte, al precio de hoy.
  const quedan: ReservaViaje[] = [];
  for (const r of o.reservas) {
    if (r.semanaViaje > p.semana) {
      quedan.push(r);
      continue;
    }
    const d = paquete(r.paqueteId);
    devengarDiferido(p, e, r.cobrado, `Viajaron: ${d.nombre} (${r.pasajeros} pasajeros)`);
    if (r.costoPagado > 0) mover(e.libro, p.semana, `Costo de los viajes ya pagados: ${d.nombre}`, 'costoVentas', 'inventario', Math.min(r.costoPagado, Math.max(0, e.libro.saldos.inventario)));
    let costo = r.costoPagado;
    if (r.pasajerosPendientes > 0) {
      const c = r.pasajerosPendientes * costoPaquete(p, e, d);
      gastar(p, e, 'costoVentas', c, `Pago a proveedores: ${d.nombre} (${r.pasajerosPendientes} pasajeros)`, { plazoSemanas: 1 });
      costo += c;
    }
    // Ingresos brutos: una agencia los paga sobre su margen, no sobre todo lo que cobra.
    const brutos = redondear(Math.max(0, r.cobrado - costo) * PAISES[e.pais].impuestos.brutos);
    if (brutos > 0) mover(e.libro, p.semana, 'Ingresos brutos sobre el margen de los viajes', 'impuestosVentas', 'impuestosAPagar', brutos);
    o.mesActual.viajaron += r.pasajeros;
    o.mesActual.margen += r.cobrado - costo;
    o.mesActual.ventas += r.cobrado;
  }
  o.reservas = quedan;

  // Cupos vencidos: lo que no se vendió se pierde.
  const vigentes: CupoViaje[] = [];
  for (const c of o.cupos) {
    if (c.semanaHasta >= p.semana) {
      vigentes.push(c);
      continue;
    }
    const sobran = c.plazas - c.vendidas;
    if (sobran > 0) {
      const perdido = Math.min(sobran * c.costoPlaza, Math.max(0, e.libro.saldos.inventario));
      mover(e.libro, p.semana, `Cupo sin vender: ${paquete(c.paqueteId).nombre} (${sobran} plazas)`, 'costoVentas', 'inventario', perdido);
      o.mesActual.cupoPerdido += perdido;
      o.mesActual.margen -= perdido;
      sucesos.push({ tipo: 'empresa', titulo: 'Plazas de un cupo sin vender', texto: `Quedaron ${sobran} plazas de ${paquete(c.paqueteId).nombre} sin vender: perdiste ${formatoMoneda(perdido, moneda)}.`, frena: false });
    }
  }
  o.cupos = vigentes;

  // Operaciones: si faltan administrativos, hay errores, reclamos y la reputación cae.
  const paxMes = (o.semana.pasajeros) * 4.33;
  const necOps = paxMes / 150;
  const capOps = capacidadArea(p, e, 'operaciones', bonusCargo(e, 'operaciones')).valor;
  const cobOps = necOps > 0 ? limitar(capOps / necOps, 0, 1.5) : 1;
  const reclamos = o.semana.pasajeros * (0.01 + Math.max(0, 1 - cobOps) * 0.12 + (o.semana.sinLugar > 0 ? 0.02 : 0));
  o.semana.reclamos = reclamos;
  const objetivoRep = limitar(55 + bonusCargo(e, 'operaciones') * 40 - Math.max(0, 1 - cobOps) * 50 + (aj.estrellas - 3) * 4, 5, 98);
  o.reputacion = limitar(o.reputacion + (objetivoRep - o.reputacion) * 0.03, 0, 100);
  // Local a la calle u oficina.
  const local = redondear(desdeUSD(p, e.pais, (D.localMesUSD ?? 2400) * (o.localCalle ? 1 : 0.35) * aj.inversion, 'alquileres') * MESES_POR_SEMANA);
  gastar(p, e, 'alquileres', local, o.localCalle ? 'Alquiler del local a la calle' : 'Alquiler de la oficina', { iva: true });
  const sistema = redondear(desdeUSD(p, e.pais, 900 + 40 * personas(area(e, 'agentes')), 'software') * MESES_POR_SEMANA);
  gastar(p, e, 'gastosGenerales', sistema, 'Sistema de reservas, seguros y servicios', { iva: true });
  return sucesos;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const sucesos: Suceso[] = [];
  const ep = p.mundo.paises[e.pais];
  const f = fechaDe(p);
  const mov = e.libro.mes.movimientos;
  const personal = (mov.sueldos ?? 0) + (mov.cargasSociales ?? 0);
  o.meses.push(o.mesActual);
  if (o.meses.length > 36) o.meses.shift();
  o.mesActual = mesVacio();

  if (esHotel(e)) {
    const abiertos = o.hoteles.filter((h) => h.estado === 'abierto');
    const totalHab = abiertos.reduce((s, h) => s + h.habitaciones, 0);
    for (const h of abiertos) {
      const parte = totalHab > 0 ? h.habitaciones / totalHab : 1;
      const ebitda = h.mes.ingresoHabitaciones + h.mes.otros - h.mes.comisiones - h.mes.costos - redondear(personal * parte);
      h.ebitdaMeses.push(ebitda);
      if (h.ebitdaMeses.length > 12) h.ebitdaMeses.shift();
      h.mes = mesHotelVacio();
    }
    for (const h of o.hoteles) {
      if (e.politicas.indexarPrecios) {
        const inf = Math.pow(1 + ep.inflacionAnual, 1 / 12);
        h.tarifas = { alta: redondear(h.tarifas.alta * inf), media: redondear(h.tarifas.media * inf), baja: redondear(h.tarifas.baja * inf) };
      }
      if (!h.propio) {
        if (e.pais === 'AR' && f.mes % 4 === 3) h.alquilerMensual = redondear(h.alquilerMensual * Math.pow(1 + ep.inflacionAnual, 1 / 3));
        else if (e.pais === 'US' && f.mes === 11) h.alquilerMensual = redondear(h.alquilerMensual * (1 + ep.inflacionAnual));
      }
      const m = mercadoDe(e, h.mercadoId);
      if (m && h.estado === 'abierto') {
        const d = destino(h.destinoId);
        const temp = temporadaDe(d, f.mes);
        sucesos.push(...mesCompetidores(p, m, {
          precioRelativo: h.tarifas[temp] / Math.max(1, tarifaReferencia(p, e, d, temp)),
          calidad: h.estadoHabitaciones,
          participacion: m.participacion,
          participacionHaceUnAnio: m.participacion,
          ventasSemanaUSDReferencia: d.tarifaUSD,
        }, az, RUBRO_HOTEL.nombresCompetidores, RUBRO_HOTEL.calidadCompetidores, h.habitaciones * 7, e.pais === 'US' ? 400_000 : 80_000));
      }
    }
    return sucesos;
  }
  // Agencia: competencia.
  const m = e.mercados[0];
  if (m) {
    const ult = o.meses[o.meses.length - 1];
    const tamMercado = paquetesDe(e.pais).reduce((s, d) => s + promedioPax(d), 0);
    m.participacion = limitar((ult?.pasajeros ?? 0) / Math.max(1, tamMercado), 0, 1);
    const margenProm = o.paquetes.filter((k) => k.activo).reduce((s, k) => s + k.margen / paquete(k.id).margenTipico, 0) / Math.max(1, o.paquetes.filter((k) => k.activo).length);
    for (const c of competidoresActivos(m)) c.ventasSemana = (tamMercado / 4.33) * c.participacion;
    sucesos.push(...mesCompetidores(p, m, {
      precioRelativo: (1 + margenProm * 0.12) / 1.12,
      calidad: 40 + o.reputacion * 0.4,
      participacion: m.participacion,
      participacionHaceUnAnio: m.participacion,
      ventasSemanaUSDReferencia: 150,
    }, az, RUBRO_AGENCIA_VIAJES.nombresCompetidores, RUBRO_AGENCIA_VIAJES.calidadCompetidores, 0, e.pais === 'US' ? 300_000 : 60_000));
  }
  return sucesos;
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const h = typeof a.hotelId === 'string' ? o.hoteles.find((x) => x.id === a.hotelId) : o.hoteles[0];
  switch (a.tipo) {
    case 'tarifas': {
      if (!h) return { ok: false, mensaje: 'Hotel desconocido.' };
      for (const t of ['alta', 'media', 'baja'] as const) {
        const v = num(t);
        if (Number.isFinite(v) && v > 0) h.tarifas[t] = redondear(v);
      }
      return { ok: true, mensaje: 'Tarifas actualizadas.' };
    }
    case 'tarifasFactor': {
      if (!h) return { ok: false, mensaje: 'Hotel desconocido.' };
      const fct = num('factor');
      if (!Number.isFinite(fct) || fct < 0.3 || fct > 3) return { ok: false, mensaje: 'Factor inválido.' };
      h.tarifas = { alta: redondear(h.tarifas.alta * fct), media: redondear(h.tarifas.media * fct), baja: redondear(h.tarifas.baja * fct) };
      return { ok: true, mensaje: `Tarifas × ${formatoNumero(fct, 2)}.` };
    }
    case 'hotel': {
      if (!h) return { ok: false, mensaje: 'Hotel desconocido.' };
      if (typeof a.precioDinamico === 'boolean') h.precioDinamico = a.precioDinamico;
      if (typeof a.ota === 'boolean') h.ota = a.ota;
      if (typeof a.desayuno === 'boolean') h.desayuno = a.desayuno;
      if (typeof a.restaurante === 'boolean') h.restaurante = a.restaurante;
      if (Number.isFinite(num('cupoMayoristas'))) h.cupoMayoristas = limitar(num('cupoMayoristas'), 0, 0.5);
      return { ok: true, mensaje: 'Hotel actualizado.' };
    }
    case 'renovar': {
      if (!h || h.estado !== 'abierto') return { ok: false, mensaje: 'Solo se puede renovar un hotel abierto.' };
      if (h.enRenovacion > 0) return { ok: false, mensaje: 'Ya hay una renovación en marcha.' };
      const parte = limitar(Number.isFinite(num('parte')) ? num('parte') : 0.25, 0.1, 1);
      const n = Math.max(1, Math.round(h.habitaciones * parte));
      const costo = costoRenovacion(p, e, n);
      if (e.libro.saldos.caja < costo * 0.4) return { ok: false, mensaje: `Renovar ${n} habitaciones cuesta ${formatoMoneda(costo, moneda)}. Necesitás al menos el 40% en caja.` };
      comprarBienEnCuotas(p, e, `Renovación de ${n} habitaciones (${h.nombre})`, costo, 84, 0.4, 3, 4);
      h.enRenovacion = n;
      h.semanasRenovacion = 6;
      return { ok: true, mensaje: `Se renuevan ${n} habitaciones: 6 semanas fuera de servicio.` };
    }
    case 'abrirHotel': {
      if (!esHotel(e)) return { ok: false, mensaje: 'Solo para hoteles.' };
      const d = destinosDe(e.pais).find((x) => x.id === a.destinoId);
      if (!d) return { ok: false, mensaje: 'Destino desconocido.' };
      if (o.hoteles.some((x) => x.estado !== 'abierto')) return { ok: false, mensaje: 'Esperá a que abra el hotel que estás preparando.' };
      const hab = Math.round(limitar(Number.isFinite(num('habitaciones')) ? num('habitaciones') : 40, 10, 300));
      const propio = a.propio === true;
      const equip = costoEquipamiento(p, e, hab, propio);
      const edificio = propio ? precioEdificio(p, e, d, hab) : 0;
      const alquiler = propio ? 0 : alquilerHotel(p, e, d, hab);
      const necesario = redondear(equip * 1.21 * 0.35 + edificio * 1.21 * 0.4 + alquiler * 3);
      if (e.libro.saldos.caja < necesario) return { ok: false, mensaje: `Para arrancar necesitás ${formatoMoneda(necesario, moneda)} en caja (anticipo del equipamiento${propio ? ' y del edificio' : ' y depósito del alquiler'}).` };
      const nuevo = nuevoHotel(p, e, az, d, hab, propio, ++o.siguienteNumero);
      o.hoteles.push(nuevo);
      pagarHotel(p, e, nuevo);
      return { ok: true, mensaje: `Empieza la adecuación de ${nuevo.nombre}: abre en unas ${nuevo.semanasRestantes} semanas.` };
    }
    case 'paquete': {
      const k = o.paquetes.find((x) => x.id === a.paqueteId);
      if (!k) return { ok: false, mensaje: 'Paquete desconocido.' };
      if (typeof a.activo === 'boolean') {
        if (!a.activo && o.paquetes.filter((x) => x.activo).length <= 1) return { ok: false, mensaje: 'Tiene que quedar al menos un paquete a la venta.' };
        k.activo = a.activo;
      }
      if (Number.isFinite(num('margen'))) k.margen = limitar(num('margen'), 0.02, 0.6);
      return { ok: true, mensaje: 'Paquete actualizado.' };
    }
    case 'margenes': {
      const fct = num('factor');
      if (!Number.isFinite(fct) || fct < 0.2 || fct > 3) return { ok: false, mensaje: 'Factor inválido.' };
      for (const k of o.paquetes) k.margen = limitar(k.margen * fct, 0.02, 0.6);
      return { ok: true, mensaje: 'Márgenes actualizados.' };
    }
    case 'agencia': {
      if (typeof a.pagoAlReservar === 'boolean') o.pagoAlReservar = a.pagoAlReservar;
      if (typeof a.empresas === 'boolean') o.empresas = a.empresas;
      if (typeof a.localCalle === 'boolean') o.localCalle = a.localCalle;
      return { ok: true, mensaje: 'Agencia actualizada.' };
    }
    case 'comprarCupo': {
      if (esHotel(e)) return { ok: false, mensaje: 'Solo para agencias.' };
      const k = o.paquetes.find((x) => x.id === a.paqueteId);
      if (!k) return { ok: false, mensaje: 'Paquete desconocido.' };
      const d = paquete(k.id);
      const plazas = Math.round(limitar(num('plazas'), 1, 2000));
      if (!Number.isFinite(plazas)) return { ok: false, mensaje: 'Cantidad inválida.' };
      const adelante = Math.round(limitar(Number.isFinite(num('mesesAdelante')) ? num('mesesAdelante') : 3, 1, 12));
      const mv = semanaDeMes(p.semana + Math.round(adelante * 4.33));
      if (mv.desde < p.semana + 2) return { ok: false, mensaje: 'Los cupos se compran con al menos un mes de anticipación.' };
      const costo = plazas * costoCupo(p, e, d);
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `El cupo cuesta ${formatoMoneda(costo, moneda)} y se paga ahora: no alcanza la caja.` };
      gastar(p, e, 'inventario', costo, `Cupo garantizado: ${plazas} plazas de ${d.nombre} para ${MES_NOMBRE[mv.mes]}`, {});
      o.cupos.push({ id: nuevoId(p, 'cu'), paqueteId: d.id, semanaDesde: mv.desde, semanaHasta: mv.hasta, plazas, vendidas: 0, costoPlaza: costoCupo(p, e, d) });
      return { ok: true, mensaje: `Compraste ${plazas} plazas de ${d.nombre} para ${MES_NOMBRE[mv.mes]} (${formatoMoneda(costo, moneda)}).` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function ultimos(o: EstadoTurismo, n: number): MesTurismo[] {
  return o.meses.slice(-n);
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  return esHotel(e) ? metricasHotel(p, e) : metricasAgencia(p, e);
}

function metricasHotel(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = ultimos(o, 3);
  const disp = ult.reduce((s, m) => s + m.disponibles, 0);
  const vend = ult.reduce((s, m) => s + m.vendidas, 0);
  const ing = ult.reduce((s, m) => s + m.ingresoHabitaciones, 0);
  const com = ult.reduce((s, m) => s + m.comisiones, 0);
  const ocup = disp > 0 ? vend / disp : 0;
  const adr = vend > 0 ? ing / vend : 0;
  const revpar = disp > 0 ? ing / disp : 0;
  const abiertos = o.hoteles.filter((h) => h.estado === 'abierto');
  const sem = abiertos.reduce((s, h) => ({ v: s.v + h.semana.vendidas, ota: s.ota + h.semana.ota, may: s.may + h.semana.mayoristas, dir: s.dir + h.semana.directas, rech: s.rech + h.semana.rechazadas }), { v: 0, ota: 0, may: 0, dir: 0, rech: 0 });
  const resena = abiertos.length > 0 ? abiertos.reduce((s, h) => s + h.resenas.promedio, 0) / abiertos.length : 0;
  const estado = abiertos.length > 0 ? abiertos.reduce((s, h) => s + h.estadoHabitaciones, 0) / abiertos.length : 0;
  const hab = abiertos.reduce((s, h) => s + h.habitaciones, 0);
  const ebitdaHab = hab > 0 ? abiertos.reduce((s, h) => s + (h.ebitdaMeses.length > 0 ? (h.ebitdaMeses.reduce((a, x) => a + x, 0) / h.ebitdaMeses.length) * 12 : 0), 0) / hab : 0;
  const f = fechaDe(p);
  const h0 = abiertos[0];
  const d0 = h0 ? destino(h0.destinoId) : null;
  return [
    metrica('ocupacion', 'Ocupación', ocup, 'porcentaje', [
      disp > 0 ? `Últimos 3 meses: ${formatoNumero(vend)} noches vendidas ÷ ${formatoNumero(disp)} disponibles` : 'Todavía sin meses completos abiertos.',
      d0 ? `En ${d0.nombre} los hoteles parecidos llenan ${formatoPorcentaje(d0.ocupacion[f.mes], 0)} en ${MES_NOMBRE[f.mes]}.` : '',
      `Última semana: se quedaron sin lugar ${formatoNumero(sem.rech)} noches pedidas.`,
    ].filter(Boolean), { termino: 'ocupacion', tono: ocup > 0.7 ? 'bien' : disp > 0 && ocup < 0.45 ? 'alerta' : 'neutro', decimales: 0 }),
    metrica('adr', 'Tarifa promedio (ADR)', adr, 'dinero', ['Ingreso por habitaciones ÷ noches vendidas (últimos 3 meses)', 'Incluye lo que pagan los mayoristas, que es menos.'], { moneda, termino: 'adr' }),
    metrica('revpar', 'Ingreso por habitación disponible (RevPAR)', revpar, 'dinero', ['Ingreso por habitaciones ÷ noches disponibles = tarifa promedio × ocupación', 'Es el número que mira la industria: subir la tarifa vaciando el hotel no lo mejora.'], { moneda, termino: 'revpar' }),
    metrica('canales', 'Reservas por agencias online', sem.v > 0 ? sem.ota / sem.v : 0, 'porcentaje', [
      `Última semana: directas ${formatoNumero(sem.dir)}, agencias online ${formatoNumero(sem.ota)}, mayoristas ${formatoNumero(sem.may)}`,
      `Comisiones de los últimos 3 meses: ${formatoMoneda(com, moneda)} (${formatoPorcentaje(ing > 0 ? com / ing : 0, 1)} de lo vendido en habitaciones)`,
      'Más reservas directas = menos comisión. Se logran con marca, reseñas y huéspedes que vuelven.',
    ], { termino: 'ota', decimales: 0 }),
    metrica('resenas', 'Reseñas', resena, 'estrellas', abiertos.map((h) => `${h.nombre}: ${formatoNumero(h.resenas.promedio, 2)} ★ (${formatoNumero(h.resenas.cantidad)} reseñas)`).concat(['Dependen del estado de las habitaciones, el servicio y lo que cobrás.']), { tono: resena >= 4.4 ? 'bien' : resena > 0 && resena < 3.8 ? 'alerta' : 'neutro' }),
    metrica('estadoHabitaciones', 'Estado de las habitaciones', estado, 'numero', abiertos.map((h) => `${h.nombre}: ${formatoNumero(h.estadoHabitaciones, 0)} de 100`).concat(['Se gastan con el uso; el mantenimiento lo frena y cada 6 a 8 años hay que renovarlas.']), { tono: estado < 55 ? 'alerta' : estado > 80 ? 'bien' : 'neutro' }),
    metrica('ebitdaHabitacion', 'EBITDA anual por habitación', ebitdaHab, 'dinero', ['Lo que gana el hotel por año antes de intereses, impuestos y amortizaciones, dividido por las habitaciones.', 'Incluye su parte del personal.'], { moneda, termino: 'ebitda', tono: ebitdaHab > 0 ? 'bien' : abiertos.length > 0 && o.meses.length > 2 ? 'alerta' : 'neutro' }),
  ];
}

function metricasAgencia(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = ultimos(o, 3);
  const pax = ult.reduce((s, m) => s + m.pasajeros, 0) / Math.max(1, ult.length);
  const ventas = ult.reduce((s, m) => s + m.ventas, 0);
  const margen = ult.reduce((s, m) => s + m.margen, 0);
  const perdido = ult.reduce((s, m) => s + m.cupoPerdido, 0);
  const diferido = -e.libro.saldos.ingresosDiferidos;
  const pendientesUSD = o.reservas.reduce((s, r) => s + (paquete(r.paqueteId).tipo === 'exterior' ? r.pasajerosPendientes * paquete(r.paqueteId).costoUSD : 0), 0);
  const plazasLibres = o.cupos.reduce((s, c) => s + c.plazas - c.vendidas, 0);
  const dr = dolarReal(p, e.pais);
  return [
    metrica('pasajeros', 'Pasajeros vendidos por mes', pax, 'numero', [`Promedio de los últimos 3 meses`, `Última semana: ${formatoNumero(o.semana.pasajeros)} vendidos, ${formatoNumero(o.semana.perdidos)} que no se pudieron atender (faltan agentes) y ${formatoNumero(o.semana.sinLugar)} sin lugar en temporada alta`]),
    metrica('margenBruto', 'Margen sobre lo que viajó', ventas > 0 ? margen / ventas : 0, 'porcentaje', [`Lo cobrado de los viajes de los últimos 3 meses menos lo pagado a proveedores (y los cupos perdidos), sobre lo cobrado`, `Cupos sin vender en esos meses: ${formatoMoneda(perdido, moneda)}`, 'Lo típico es 10% a 15%: hay que vender mucho para cubrir el local y los agentes.'], { termino: 'markup', decimales: 1 }),
    metrica('platePasajeros', 'Plata de pasajeros que todavía no viajaron', diferido, 'dinero', ['Lo cobrado por viajes futuros: está en tu caja pero no es tuyo hasta que viajan.', o.pagoAlReservar ? 'Ya les pagaste a los proveedores al reservar: no corrés riesgo de cambio.' : 'Les pagás a los proveedores al viajar: la plata trabaja para vos, pero si el dólar sube, el costo sube.'], { moneda }),
    metrica('expuestoUSD', 'Viajes al exterior sin pagar (en dólares)', pendientesUSD, 'dinero', [`Lo que les vas a tener que pagar a los proveedores del exterior, en dólares de hoy`, e.pais === 'AR' ? `Si el dólar sube 20% antes de que viajen, el costo sube 20% y tu margen desaparece.` : 'En dólares: sin riesgo de cambio.', `Dólar real: ${formatoNumero(dr, 2)} (1 = como al empezar)`], { moneda: 'USD', tono: e.pais === 'AR' && pendientesUSD > 50_000 ? 'alerta' : 'neutro' }),
    metrica('cupos', 'Plazas de cupos sin vender', plazasLibres, 'numero', o.cupos.map((c) => `${paquete(c.paqueteId).nombre}: ${c.vendidas} de ${c.plazas} vendidas`).concat(['Lo que no se venda antes del viaje se pierde.']), { termino: 'cupo' }),
    metrica('reputacion', 'Reputación', o.reputacion, 'numero', ['Sube cuando los viajes salen bien; baja con reclamos (faltan administrativos) y sin lugar en temporada.', `Reclamos la última semana: ${formatoNumero(o.semana.reclamos, 1)}`], { tono: o.reputacion > 65 ? 'bien' : o.reputacion < 40 ? 'alerta' : 'neutro' }),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const ebitda = ult.length > 0 ? redondear((er.ebitda * 12) / ult.length) : 0;
  const pasos: string[] = [];
  const ar = e.pais === 'AR' ? 0.75 : 1;
  const humor = p.mundo.paises[e.pais].humorInversor;
  if (esHotel(e)) {
    const propios = o.hoteles.filter((h) => h.propio);
    let mult = propios.length > 0 ? 9 : 5.5;
    if (o.hoteles.length >= 3) mult += 1.5;
    pasos.push(propios.length > 0 ? 'Hotel con edificio propio: ~9 veces el EBITDA.' : 'Hotel en edificio alquilado: ~5,5 veces el EBITDA (el contrato se puede terminar).');
    if (o.hoteles.length >= 3) pasos.push('Una cadena de varios hoteles: +1,5 vez.');
    mult *= humor * ar;
    pasos.push(`× humor de los inversores${ar < 1 ? ' y riesgo país' : ''} → ${formatoNumero(mult, 1)}`);
    pasos.push(`EBITDA anualizado: ${formatoMoneda(ebitda, moneda)}`);
    const porGanancia = redondear(Math.max(0, ebitda) * mult);
    const edificios = propios.reduce((s, h) => s + precioEdificio(p, e, destino(h.destinoId), h.habitaciones) * 0.9, 0);
    const activos = Math.max(0, redondear(edificios + valorLibrosBienes(e) * 0.3 * (propios.length > 0 ? 0.2 : 1) + e.libro.saldos.caja + e.libro.saldos.deudaBancaria));
    pasos.push(`Piso por activos${propios.length > 0 ? ` (edificios a 90% de su precio de hoy: ${formatoMoneda(redondear(edificios), moneda)})` : ' (equipamiento usado ~30% de lo invertido)'}, más caja y menos deuda: ${formatoMoneda(activos, moneda)}`);
    const valor = Math.max(porGanancia, activos);
    pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
    return { valor, pasos };
  }
  let mult = 6;
  pasos.push('Agencia de viajes: ~6 veces el EBITDA (el margen es fino y la gente compra cada vez más online).');
  if (o.cupos.length > 0 || e.modelo === 'operador') {
    mult += 1;
    pasos.push('Operador con cupos propios: +1 vez.');
  }
  if (o.empresas) {
    mult += 1;
    pasos.push('Cuentas de empresas (ingresos que se repiten): +1 vez.');
  }
  mult *= humor * ar;
  pasos.push(`× humor de los inversores${ar < 1 ? ' y riesgo país' : ''} → ${formatoNumero(mult, 1)}`);
  pasos.push(`EBITDA anualizado: ${formatoMoneda(ebitda, moneda)}`);
  const porGanancia = redondear(Math.max(0, ebitda) * mult);
  const activos = Math.max(0, redondear(e.libro.saldos.caja + e.libro.saldos.inventario + e.libro.saldos.deudaBancaria + e.libro.saldos.ingresosDiferidos));
  pasos.push(`Piso: caja y viajes ya pagados, menos deuda y menos la plata de pasajeros que todavía no viajaron: ${formatoMoneda(activos, moneda)}`);
  const valor = Math.max(porGanancia, activos);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const f = fechaDe(p);
  if (esHotel(e)) {
    const h = o.hoteles.find((x) => x.estado === 'abierto') ?? o.hoteles[0];
    const d = destino(h.destinoId);
    const n = o.hoteles.length;
    const etapa = h.estado !== 'abierto' ? 0 : n >= 4 ? 4 : n >= 2 ? 3 : h.habitaciones >= 80 ? 2 : 1;
    const temp = temporadaDe(d, f.mes);
    return {
      familia: 'turismo',
      etapa,
      lugar: ['Hotel en adecuación', 'Un hotel chico', 'Un hotel grande', 'Dos hoteles', 'Una cadena de hoteles'][etapa],
      personas: [
        { rol: 'recepcion', cantidad: personas(area(e, 'recepcion')), ocupacion: h.semana.ocupacion },
        { rol: 'limpieza', cantidad: personas(area(e, 'habitaciones')), ocupacion: h.semana.ocupacion },
      ],
      vehiculos: Math.min(4, Math.round(h.semana.ocupacion * 4)),
      vehiculosAfuera: 0,
      actividad: h.semana.ocupacion,
      luces: h.estado === 'abierto' && h.clausura <= 0,
      temporada: temp === 'media' ? 'normal' : temp,
      alerta: h.clausura > 0 ? 'clausura' : h.estado !== 'abierto' ? 'obra' : h.estadoHabitaciones < 45 ? 'desgaste' : null,
      tablero: [
        { etiqueta: 'Ocupación', valor: formatoPorcentaje(h.semana.ocupacion, 0) },
        { etiqueta: 'Reseñas', valor: `${formatoNumero(h.resenas.promedio, 1)} ★` },
      ],
      extras: { hotel: 1, habitaciones: h.habitaciones, ocupacion: h.semana.ocupacion, playa: d.tipo === 'playa' ? 1 : 0, montana: d.tipo === 'montana' ? 1 : 0, hoteles: n, estrellas: RUBRO_HOTEL.ajusteSegmento[e.segmento].estrellas, renovacion: h.enRenovacion > 0 ? 1 : 0 },
    };
  }
  const ag = personas(area(e, 'agentes'));
  const ocup = limitar(o.semana.pasajeros / Math.max(1, ag * 10), 0, 1.3);
  const etapa = ag <= 2 ? 1 : ag <= 6 ? 2 : ag <= 15 ? 3 : 4;
  return {
    familia: 'turismo',
    etapa,
    lugar: ['Oficina chica', 'Una agencia de barrio', 'Agencia con varios agentes', 'Agencia grande', 'Operador mayorista'][etapa],
    personas: [
      { rol: 'agentes', cantidad: ag, ocupacion: ocup },
      { rol: 'operaciones', cantidad: personas(area(e, 'operaciones')), ocupacion: ocup },
    ],
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: ocup,
    luces: true,
    temporada: 'normal',
    alerta: o.golpe.semanas > 0 ? 'crisis' : o.semana.reclamos > 3 ? 'reclamos' : null,
    tablero: [
      { etiqueta: 'Pasajeros/sem', valor: formatoNumero(o.semana.pasajeros) },
      { etiqueta: 'Reputación', valor: formatoNumero(o.reputacion, 0) },
    ],
    extras: { hotel: 0, agentes: ag, localCalle: o.localCalle ? 1 : 0, cupos: o.cupos.length, pasajeros: o.semana.pasajeros },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  if (esHotel(e)) {
    return {
      ocupacion: m.disponibles > 0 ? m.vendidas / m.disponibles : 0,
      adrUSD: m.vendidas > 0 ? aUSD(p, e.pais, m.ingresoHabitaciones / m.vendidas) : 0,
      revparUSD: m.disponibles > 0 ? aUSD(p, e.pais, m.ingresoHabitaciones / m.disponibles) : 0,
      noches: m.vendidas,
      hoteles: o.hoteles.filter((h) => h.estado === 'abierto').length,
      participacion: e.mercados[0]?.participacion ?? 0,
      ventasUSD: aUSD(p, e.pais, m.ventas),
    };
  }
  return {
    pasajeros: m.pasajeros,
    viajaron: m.viajaron,
    margen: m.ventas > 0 ? m.margen / m.ventas : 0,
    reputacion: o.reputacion,
    participacion: e.mercados[0]?.participacion ?? 0,
    ventasUSD: aUSD(p, e.pais, m.ventas),
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  if (esHotel(e)) {
    const nec = necesidadesTotales(e, o);
    const r = (id: string, n: number) => (n > 0 ? n / Math.max(0.5, capacidadArea(p, e, id).valor) : 0);
    return { recepcion: r('recepcion', nec.recepcion), habitaciones: r('habitaciones', nec.habitaciones), mantenimiento: r('mantenimiento', nec.mantenimiento), gastronomia: r('gastronomia', nec.gastronomia), administracion: 0.8 };
  }
  const cap = capacidadArea(p, e, 'agentes').valor * (RUBRO_AGENCIA_VIAJES.pasajerosPorAgente?.[e.pais] ?? 40) / 4.33;
  return {
    agentes: cap > 0 ? (o.semana.pasajeros + o.semana.perdidos) / cap : o.semana.perdidos > 0 ? 2 : 0,
    operaciones: (o.semana.pasajeros * 4.33) / 150 / Math.max(0.5, capacidadArea(p, e, 'operaciones').valor),
    administracion: 0.8,
  };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const f = fechaDe(p);
  if (esHotel(e)) {
    const abiertos = o.hoteles.filter((h) => h.estado === 'abierto');
    const h = abiertos[0];
    const d = h ? destino(h.destinoId) : null;
    return {
      hotel: 1,
      agencia: 0,
      abiertos: abiertos.length,
      enAdecuacion: o.hoteles.filter((x) => x.estado !== 'abierto').length,
      playa: d && d.tipo === 'playa' ? 1 : 0,
      montana: d && d.tipo === 'montana' ? 1 : 0,
      ciudad: d && d.tipo === 'ciudad' ? 1 : 0,
      ota: abiertos.some((x) => x.ota) ? 1 : 0,
      extranjeros: d ? d.extranjeros : 0,
      temporadaAlta: d && temporadaDe(d, f.mes) === 'alta' ? 1 : 0,
      desgaste: abiertos.some((x) => x.estadoHabitaciones < 50) ? 1.8 : 1,
      resenas: abiertos.length > 0 ? abiertos.reduce((s, x) => s + x.resenas.promedio, 0) / abiertos.length : 0,
      golpe: o.golpe.semanas > 0 ? 1 : 0,
      nochesSemana: o.semana.noches,
      habitaciones: abiertos.reduce((s, x) => s + x.habitaciones, 0),
      esArgentina: e.pais === 'AR' ? 1 : 0,
    };
  }
  const pendientesExterior = o.reservas.filter((r) => paquete(r.paqueteId).tipo === 'exterior' && r.semanaViaje <= p.semana + 8).reduce((s, r) => s + r.pasajeros, 0);
  return {
    hotel: 0,
    agencia: 1,
    abiertos: 1,
    pasajerosSemana: o.semana.pasajeros,
    reservasProximas: o.reservas.filter((r) => r.semanaViaje <= p.semana + 8).reduce((s, r) => s + r.pasajeros, 0),
    pendientesExterior,
    cupos: o.cupos.length,
    egresados: o.paquetes.some((k) => k.id === 'egresados' && k.activo) ? 1 : 0,
    golpe: o.golpe.semanas > 0 ? 1 : 0,
    reputacionAgencia: o.reputacion,
    reclamos: o.semana.reclamos,
    esArgentina: e.pais === 'AR' ? 1 : 0,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, _az: EstadoAzar): string | null {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const abiertos = o.hoteles.filter((h) => h.estado === 'abierto');
  switch (efecto) {
    case 'golpeTurismo': {
      // valor = factor de la demanda; las semanas, según lo fuerte del golpe.
      const semanas = valor < 0.4 ? 26 : valor < 0.75 ? 10 : 6;
      if (valor > 1) {
        // Un evento que llena el destino (si no hay un golpe en curso).
        if (o.golpe.semanas <= 0) o.golpe = { factor: valor, semanas: 4, motivo: 'Evento en el destino' };
        return null;
      }
      o.golpe = { factor: Math.min(o.golpe.semanas > 0 && o.golpe.factor < 1 ? o.golpe.factor : 1, valor), semanas: Math.max(o.golpe.semanas, semanas), motivo: valor < 0.4 ? 'Pandemia' : valor < 0.88 ? 'Golpe al turismo' : 'Más competencia' };
      return null;
    }
    case 'comisionOTA':
      o.comisionOTAExtra = limitar(o.comisionOTAExtra + valor, 0, 0.1);
      return `Las agencias online ahora cobran ${formatoPorcentaje(RUBRO_HOTEL.comisionOTA[e.pais] + o.comisionOTAExtra, 0)}.`;
    case 'resenas':
      for (const h of abiertos) h.resenas.promedio = limitar(h.resenas.promedio + valor, 1, 5);
      return null;
    case 'directo':
      for (const h of abiertos) h.directo = limitar(h.directo + valor, 0.02, 0.85);
      return null;
    case 'clausura': {
      const h = abiertos[p.semana % Math.max(1, abiertos.length)];
      if (h) h.clausura = Math.max(h.clausura, Math.round(valor));
      return h ? `${h.nombre} queda cerrado ${Math.round(valor)} semana(s).` : null;
    }
    case 'desgaste':
      for (const h of abiertos) h.estadoHabitaciones = limitar(h.estadoHabitaciones + valor, 5, 100);
      return null;
    case 'demoraApertura':
      for (const h of o.hoteles) if (h.estado !== 'abierto') h.semanasRestantes += Math.round(valor);
      return null;
    case 'reputacion':
      o.reputacion = limitar(o.reputacion + valor, 0, 100);
      return null;
    case 'quiebraProveedor': {
      // Quiebra una aerolínea: los viajes de las próximas semanas hay que volver a comprarlos (valor = parte del costo).
      let costo = 0;
      for (const r of o.reservas) {
        if (r.semanaViaje > p.semana + 10) continue;
        const d = paquete(r.paqueteId);
        if (d.tipo !== 'exterior' && valor < 0.5) continue;
        const yaPagados = r.pasajeros - r.pasajerosPendientes;
        costo += redondear(yaPagados * costoPaquete(p, e, d) * valor * 0.6 + r.pasajerosPendientes * costoPaquete(p, e, d) * valor * 0.25);
      }
      if (costo > 0) gastar(p, e, 'costoVentas', costo, 'Pasajes que hubo que volver a comprar (quebró una aerolínea)', { plazoSemanas: 1 });
      o.reputacion = limitar(o.reputacion - 3, 0, 100);
      return costo > 0 ? `Volver a comprar los pasajes te costó ${formatoMoneda(costo, moneda)}.` : 'Por suerte, casi ningún pasajero tuyo volaba con ellos.';
    }
    case 'grupo': {
      // Un grupo grande (congreso, empresa) pide lugar: entra como reservas de la próxima temporada.
      if (esHotel(e)) {
        const h = abiertos[0];
        if (!h) return null;
        const noches = Math.round(h.habitaciones * valor);
        const ingreso = redondear(noches * h.tarifas.media * 0.85);
        vender(p, e, ingreso, `Grupo (congreso): ${noches} noches`, { plazoSemanas: 4, origen: 'grupos' });
        o.mesActual.ingresoHabitaciones += ingreso;
        o.mesActual.vendidas += noches;
        o.mesActual.ventas += ingreso;
        return `Vendiste ${noches} noches a un grupo por ${formatoMoneda(ingreso, moneda)}.`;
      }
      const activos = o.paquetes.filter((k) => k.activo);
      const k = activos[p.semana % Math.max(1, activos.length)];
      if (!k) return null;
      const d = paquete(k.id);
      const pax = Math.round(valor);
      const precio = precioPaquete(p, e, d, Math.max(0.05, k.margen * 0.8));
      vender(p, e, pax * precio, `Grupo: ${pax} pasajeros a ${d.nombre}`, { diferido: true, exento: true, sinBrutos: true });
      o.reservas.push({ paqueteId: d.id, semanaViaje: p.semana + Math.max(4, d.anticipacion), pasajeros: pax, cobrado: pax * precio, costoPagado: 0, plazasCupo: 0, pasajerosPendientes: pax });
      o.mesActual.pasajeros += pax;
      o.mesActual.vendido += pax * precio;
      return `Entró un grupo de ${pax} pasajeros a ${d.nombre}.`;
    }
  }
  return null;
}

function costoCierre(p: EstadoPartida, e: Empresa): number {
  let total = 0;
  for (const a of e.equipo.areas) for (const c of a.personas) total += c.cantidad * indemnizacion(e, sueldoArea(p, e, a), c.semanasExperiencia);
  for (const x of e.equipo.ejecutivos) total += indemnizacion(e, x.sueldo, p.semana - x.semanaIngreso);
  // Agencia: devolver la plata de los viajes que no se van a hacer.
  return redondear(total + Math.max(0, -e.libro.saldos.ingresosDiferidos) * 0.15);
}

function cambiarMoneda(e: Empresa, r: (x: number) => number): void {
  const o = op(e);
  for (const h of o.hoteles) {
    h.tarifas = { alta: r(h.tarifas.alta), media: r(h.tarifas.media), baja: r(h.tarifas.baja) };
    h.alquilerMensual = r(h.alquilerMensual);
    h.semana.tarifa = r(h.semana.tarifa);
    h.semana.ingresoHabitaciones = r(h.semana.ingresoHabitaciones);
    for (const k of ['ingresoHabitaciones', 'otros', 'comisiones', 'costos'] as const) h.mes[k] = r(h.mes[k]);
    h.ebitdaMeses = h.ebitdaMeses.map(r);
  }
  for (const c of o.cupos) c.costoPlaza = r(c.costoPlaza);
  for (const x of o.reservas) {
    x.cobrado = r(x.cobrado);
    x.costoPagado = r(x.costoPagado);
  }
  o.semana.ventas = r(o.semana.ventas);
  for (const m of [...o.meses, o.mesActual]) for (const k of ['ingresoHabitaciones', 'otros', 'comisiones', 'vendido', 'margen', 'cupoPerdido', 'ventas'] as const) m[k] = r(m[k]);
}

function areaAutomatica(e: Empresa, areaId: string): string | null {
  if (esHotel(e)) return 'El gerente contrata según las habitaciones ocupadas que vienen (lo que falta en un pico se cubre con personal eventual de agencia, más caro).';
  void areaId;
  return null;
}

function publicidadArranque(p: EstadoPartida, e: Empresa): { presupuestos: Record<string, Centavos>; texto: string } {
  if (esHotel(e)) return { presupuestos: {}, texto: '' };
  return { presupuestos: { redes: redondear(desdeUSD(p, e.pais, 1_200, 'servicios')) }, texto: 'anuncios en redes para que te conozcan' };
}

export const FAMILIA_TURISMO: ModuloFamilia = {
  id: 'turismo',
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
  areaAutomatica,
  publicidadArranque,
  semanasPrevision: (e) => (e.rubro === 'hotel' ? 36 : 30),
};

/** Para la interfaz: la demanda de la semana de un hotel con su tarifa actual (explicada). */
export function demandaHotelExplicada(p: EstadoPartida, e: Empresa, h: HotelTur): DemandaHotel {
  const o = op(e);
  const f = fechaDe(p);
  const temp = temporadaDe(destino(h.destinoId), f.mes);
  return demandaHotel(p, e, o, h, h.tarifas[temp], calidadHotel(e, h, { recepcion: 1, habitaciones: 1, temporales: 0 }), f);
}

export function demandaPaquetesExplicada(p: EstadoPartida, e: Empresa): DemandaPaquete[] {
  return demandaPaquetes(p, e, op(e));
}
