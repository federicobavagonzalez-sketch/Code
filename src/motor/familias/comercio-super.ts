// Familia 4 · Comercio físico — rubro Supermercado (C1).
// Margen chico y mucho volumen. Lo que se gana sale de la góndola (el margen de cada categoría),
// de no tirar mercadería (mermas y robos), de tener cajas en la hora pico y del capital de trabajo:
// se cobra al contado y se le paga a los proveedores a 30, 45 o 60 días.

import { PAISES } from '../../datos/paises';
import { RUBRO_SUPERMERCADO } from '../../datos/rubros/supermercado';
import type { DatosCategoriaSuper, DatosFormatoSuper, DatosUbicacionComercio } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, ciudad, desdeUSD, fechaDe, limitar, monedaDe, nuevoId } from '../contexto';
import { poisson, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearCompetidor, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, comprarBienEnCuotas, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { Empresa, EstadoPartida, EstadoSuper, LocalSuper, Mercado, MesSuper, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const D = RUBRO_SUPERMERCADO;

/** Stock que se tiene según la política: más stock, menos góndolas vacías, pero más vencimientos y más plata parada. */
export const POLITICA_STOCK = {
  justo: { factor: 0.75, quiebre: 0.06, merma: 0.85, nombre: 'Justo' },
  normal: { factor: 1, quiebre: 0.03, merma: 1, nombre: 'Normal' },
  holgado: { factor: 1.35, quiebre: 0.015, merma: 1.3, nombre: 'Holgado' },
};
export const SURTIDO = {
  acotado: { calidad: 45, techo: 0.9, stock: 0.85, nombre: 'Acotado' },
  normal: { calidad: 58, techo: 1, stock: 1, nombre: 'Normal' },
  amplio: { calidad: 70, techo: 1.1, stock: 1.25, nombre: 'Amplio' },
};
export const HORARIO = {
  reducido: { horas: 11, ventas: 0.9, pico: 1.1, nombre: 'Reducido (8 a 19 h)' },
  normal: { horas: 13, ventas: 1, pico: 1, nombre: 'Normal (8 a 21 h)' },
  extendido: { horas: 16, ventas: 1.06, pico: 0.92, nombre: 'Extendido (7 a 23 h)' },
};
/** Horas pico por día (mediodía y salida del trabajo; el sábado, la mañana). */
const HORAS_PICO = 4;
/** Parte de las compras de la semana que se hacen en horas cargadas (las que sufren la fila). */
const FRACCION_HORAS_CARGADAS = 0.3;
/** Parte de cada oferta que pagan las marcas (cuando la ofrecen ellas). */
const OFERTA_PAGAN_MARCAS = 0.5;
const PARTE_EN_OFERTA = 0.1;
/** La obra (góndolas, heladeras, cajas) se paga 30% al firmar y el resto en 12 cuotas (leasing de equipamiento). */
const ANTICIPO_OBRA = 0.3;
const CUOTAS_OBRA = 12;

function op(e: Empresa): EstadoSuper {
  if (e.operacion.tipo !== 'super') throw new Error('La empresa no es un supermercado');
  return e.operacion;
}

export function formatoSuper(id: string): DatosFormatoSuper {
  return D.formatos.find((f) => f.id === id) ?? D.formatos[0];
}

export function ubicacionSuper(id: string): DatosUbicacionComercio {
  return D.ubicaciones.find((u) => u.id === id) ?? D.ubicaciones[0];
}

function mercadoDe(e: Empresa, l: LocalSuper): Mercado {
  const m = e.mercados.find((x) => x.id === l.mercadoId);
  if (!m) throw new Error('Mercado del local no encontrado');
  return m;
}

function mesVacio(): MesSuper {
  return { ventas: 0, costo: 0, merma: 0, compras: 0, personal: 0 };
}

function semanaLocalVacia(): LocalSuper['semana'] {
  return { ventas: 0, compras: 0, ticket: 0, costo: 0, merma: 0, robo: 0, quiebre: 0, demandaPicoHora: 0, capacidadPicoHora: 0, esperaPico: 0, perdidos: 0, participacion: 0, calidad: 0 };
}

function abiertos(o: EstadoSuper): LocalSuper[] {
  return o.locales.filter((l) => l.estado === 'abierto');
}

// ---------------- Góndola y márgenes ----------------

export interface FilaCategoria {
  id: string;
  nombre: string;
  descripcion: string;
  indice: number;
  /** Margen bruto con el precio y el costo de hoy. */
  margen: number;
  /** Parte de las ventas del súper que es de esta categoría. */
  parte: number;
  merma: number;
  diasStock: number;
}

export interface EconomiaSuper {
  /** Precio que percibe la gente (1 = como el promedio del barrio). */
  imagen: number;
  /** Ventas y costo por cada peso de compras a precio de referencia. */
  ventasPorRef: number;
  costoPorRef: number;
  margen: number;
  /** Mermas (sin robos) y robos sin seguridad, como parte de las ventas. */
  merma: number;
  robo: number;
  /** Días de stock promedio (ponderados por costo). */
  diasStock: number;
  /** Ahorro en compras por plazo, comprador, centro de distribución y contactos. */
  factorCosto: number;
  filas: FilaCategoria[];
  pasos: string[];
}

/** Cuánto más caro cobra el proveedor por darte más días: lo que le cuesta la plata (la tasa del país) más su margen. */
export function recargoPlazo(p: EstadoPartida, e: Empresa, dias: number): number {
  return Math.max(0, dias - 30) / 365 * (p.mundo.paises[e.pais].tasaBase + D.recargoPlazo.margenAnual);
}

function factorCostoCompras(p: EstadoPartida, e: Empresa, o: EstadoSuper): number {
  const plazo = o.contadoSemanas > 0 ? 1 - 0.005 : 1 + recargoPlazo(p, e, o.plazoProveedores);
  const cd = o.centro.estado === 'si' ? 1 - D.centroDistribucion.ahorroCosto : 1;
  return plazo * cd * o.indiceProveedores * (1 - bonusCargo(e, 'compras') * 0.03) * (1 - bonusCargo(e, 'finanzas') * 0.01) * (1 - p.fundador.contactos.proveedores / 2500);
}

/** Cómo quedan las ventas, los costos y el precio que percibe la gente con los precios de cada categoría. */
export function economiaSuper(p: EstadoPartida, e: Empresa, o: EstadoSuper): EconomiaSuper {
  const fc = factorCostoCompras(p, e, o);
  const mp = o.marcasPropias.estado === 'si';
  let ventas = 0;
  let costo = 0;
  let merma = 0;
  let robo = 0;
  let dias = 0;
  let imgNum = 0;
  let imgDen = 0;
  const filas: FilaCategoria[] = [];
  const ofertaD = o.ofertas.activa ? limitar(o.ofertas.descuento, 0.05, 0.4) : 0;
  for (const c of D.categorias) {
    const i = limitar(o.precios[c.id] ?? 1, 0.7, 1.5);
    // Si una categoría está cara, la gente la compra en otro lado (y más si es de las que compara).
    const volumen = c.participacion * Math.pow(i, -1.2 * c.pesoImagen);
    let v = volumen * i;
    let k = volumen * (1 - c.margen) * fc;
    // Marcas propias: en almacén y limpieza, parte de lo que se vende es tuyo, más barato y con más margen.
    if (mp && (c.id === 'almacen' || c.id === 'limpieza')) {
      const parte = D.marcasPropias.parte;
      v = v * (1 - parte) + v * parte * (1 - D.marcasPropias.descuento);
      k = k * (1 - parte) + k * parte * (1 - D.marcasPropias.ahorroCosto);
    }
    // Ofertas de la semana: una parte de la canasta se vende con descuento (la mitad la pagan las marcas).
    if (ofertaD > 0) v -= v * PARTE_EN_OFERTA * ofertaD * (1 - OFERTA_PAGAN_MARCAS);
    const mermaC = v * c.merma * (c.id === 'frescos' ? POLITICA_STOCK[o.stockPolitica].merma * (o.centro.estado === 'si' ? 0.7 : 1) : 1);
    ventas += v;
    costo += k;
    merma += (mermaC / Math.max(1e-9, v)) * k;
    robo += c.robo * k;
    dias += k * c.diasStock;
    imgNum += c.participacion * c.pesoImagen * i;
    imgDen += c.participacion * c.pesoImagen;
    filas.push({ id: c.id, nombre: c.nombre, descripcion: c.descripcion, indice: i, margen: v > 0 ? 1 - k / v : 0, parte: v, merma: c.merma, diasStock: c.diasStock });
  }
  for (const f of filas) f.parte = ventas > 0 ? f.parte / ventas : 0;
  let imagen = imgDen > 0 ? imgNum / imgDen : 1;
  if (ofertaD > 0) imagen *= 1 - 0.15 * ofertaD;
  if (mp) imagen *= 0.97;
  const margen = ventas > 0 ? 1 - costo / ventas : 0;
  return {
    imagen,
    ventasPorRef: ventas,
    costoPorRef: costo,
    margen,
    merma: ventas > 0 ? merma / ventas : 0,
    robo: ventas > 0 ? robo / ventas : 0,
    diasStock: costo > 0 ? dias / costo : 0,
    factorCosto: fc,
    filas,
    pasos: [
      `Margen bruto de la góndola: ${formatoPorcentaje(margen, 1)} (lo habitual en un súper: 24% a 30%)`,
      `Precio que percibe la gente: ${formatoNumero(imagen * 100, 0)} (100 = como el promedio del barrio; pesan más las bebidas y los productos que se comparan)`,
      ...(ofertaD > 0 ? [`Ofertas de la semana: ${formatoPorcentaje(ofertaD, 0)} en una de cada diez cosas; la mitad del descuento la pagan las marcas`] : []),
      ...(mp ? ['Marcas propias: parte del almacén y la limpieza es tuya, más barata y con más margen'] : []),
      `Las compras te salen ${formatoPorcentaje(Math.abs(fc - 1), 1)} ${fc >= 1 ? 'más caras' : 'más baratas'} que la lista (plazo con proveedores${o.centro.estado === 'si' ? ', centro de distribución' : ''}, comprador y contactos)`,
    ],
  };
}

// ---------------- Locales ----------------

export function costoObraSuper(p: EstadoPartida, e: Empresa, fmt: DatosFormatoSuper): Centavos {
  return redondear(desdeUSD(p, e.pais, fmt.obraUSD * D.ajusteSegmento[e.segmento].obra, 'obras'));
}

export function alquilerSuper(p: EstadoPartida, e: Empresa, ciudadId: string, ub: DatosUbicacionComercio, fmt: DatosFormatoSuper): Centavos {
  return redondear(desdeUSD(p, e.pais, fmt.alquilerUSD * ub.alquiler * ciudad(e.pais, ciudadId).alquilerRelativo, 'alquileres'));
}

/** Compra a precio de referencia de un hogar por semana (moneda local). */
function gastoHogar(p: EstadoPartida, e: Empresa, ciudadId: string): number {
  const c = ciudad(e.pais, ciudadId);
  return desdeUSD(p, e.pais, D.gastoHogarSemanaUSD * Math.sqrt(c.ingresoRelativo) * D.ajusteSegmento[e.segmento].precio, 'gastronomia');
}

/** Stock que conviene tener (a costo), según lo que se vende por semana. */
export function stockObjetivo(o: EstadoSuper, econ: EconomiaSuper, costoSemanal: number): Centavos {
  return redondear(((costoSemanal * econ.diasStock) / 7) * POLITICA_STOCK[o.stockPolitica].factor * SURTIDO[o.surtido].stock * (o.centro.estado === 'si' ? 0.8 : 1));
}

/** Si en una ciudad tenés más locales que barrios para cubrir, se reparten los mismos clientes. */
export function repartoSuper(e: Empresa, o: EstadoSuper, l: LocalSuper): number {
  const zonas = ciudad(e.pais, l.ciudadId).hogares / formatoSuper(l.formato).hogaresZona;
  const n = o.locales.filter((x) => x.estado === 'abierto' && x.ciudadId === l.ciudadId && x.formato === l.formato).length;
  return n <= zonas ? 1 : zonas / n;
}

/** Ventas por semana que se esperan de un local maduro de este formato (para planear la gente antes de abrir). */
export function ventasTipicas(p: EstadoPartida, e: Empresa, l: LocalSuper): Centavos {
  const fmt = formatoSuper(l.formato);
  return redondear(fmt.hogaresZona * gastoHogar(p, e, l.ciudadId) * fmt.techo * D.ajusteSegmento[e.segmento].alcance * 0.11);
}

function competidoresZona(ub: DatosUbicacionComercio): number {
  return Math.max(3, Math.round(6 * ub.competencia));
}

function cajaCompetidorUSD(e: Empresa, fmt: DatosFormatoSuper): number {
  return (fmt.id === 'super' ? 4_000_000 : 250_000) * (e.pais === 'US' ? 1 : 0.4);
}

function nuevoLocal(p: EstadoPartida, e: Empresa, az: EstadoAzar, ciudadId: string, ub: DatosUbicacionComercio, fmt: DatosFormatoSuper, numero: number): LocalSuper {
  const c = ciudad(e.pais, ciudadId);
  const mercado = crearMercado(p, az, `Supermercados en ${c.nombre} (${ub.nombre.toLowerCase()})`, D.nombresCompetidores, Math.min(8, competidoresZona(ub)), D.calidadCompetidores, fmt.hogaresZona / 6, cajaCompetidorUSD(e, fmt), ciudadId);
  // En cualquier barrio la gente conoce los súper de siempre.
  for (const k of mercado.competidores) k.conocimiento = Math.max(k.conocimiento, 0.35);
  for (const k of mercado.competidores.slice(0, 2)) k.conocimiento = Math.max(k.conocimiento, 0.7);
  e.mercados.push(mercado);
  const habil = e.pais === 'AR' ? 6 : 4;
  return {
    id: nuevoId(p, 'l'),
    nombre: numero === 1 ? e.nombre : `${e.nombre} ${c.nombre}${numero > 2 ? ` ${numero}` : ''}`,
    ciudadId,
    ubicacion: ub.id,
    formato: fmt.id,
    estado: 'enObra',
    semanasRestantes: fmt.semanasObra + habil,
    semanaApertura: p.semana + fmt.semanasObra + habil,
    alquilerMensual: alquilerSuper(p, e, ciudadId, ub, fmt),
    cajasPico: fmt.id === 'super' ? 4 : 2,
    cajasAuto: true,
    seguridad: 'camaras',
    stock: 0,
    resenas: { promedio: 4.0, cantidad: 0 },
    conocimiento: 0.05,
    clausura: 0,
    obrasEnLaCalle: 0,
    semanasParaRenovar: 156,
    mercadoId: mercado.id,
    semana: semanaLocalVacia(),
    mes: { ventas: 0, costo: 0, merma: 0, personal: 0, alquiler: 0, otros: 0, compras: 0 },
    ebitdaMeses: [],
  };
}

function registrarDeposito(p: EstadoPartida, e: Empresa, monto: Centavos): void {
  if (monto <= 0) return;
  mover(e.libro, p.semana, 'Depósito del alquiler del local', 'depositos', 'caja', monto, 'inversion');
}

function arrancarObra(p: EstadoPartida, e: Empresa, l: LocalSuper): void {
  const fmt = formatoSuper(l.formato);
  comprarBienEnCuotas(p, e, `Obra, góndolas, heladeras y cajas (${l.nombre})`, costoObraSuper(p, e, fmt), 120, ANTICIPO_OBRA, CUOTAS_OBRA, 4);
  if (l.seguridad !== 'nada') comprarBien(p, e, `Cámaras de seguridad (${l.nombre})`, desdeUSD(p, e.pais, D.seguridad.camarasUSD * (fmt.id === 'super' ? 3 : 1), 'servicios'), 60, { iva: true });
  registrarDeposito(p, e, Math.min(Math.max(0, e.libro.saldos.caja), l.alquilerMensual * (e.pais === 'AR' ? 3 : 2)));
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoSuper {
  const fmt = formatoSuper(opc.formato ?? 'almacen');
  const ub = ubicacionSuper(opc.ubicacion ?? 'barrio');
  const local = nuevoLocal(p, e, az, opc.ciudadId, ub, fmt, 1);
  const precios: Record<string, number> = {};
  for (const c of D.categorias) precios[c.id] = 1;
  return {
    tipo: 'super',
    locales: [local],
    precios,
    surtido: 'normal',
    stockPolitica: 'normal',
    horario: 'normal',
    plazoProveedores: 30,
    contadoSemanas: 0,
    ofertas: { activa: false, descuento: 0.2 },
    puntos: { activo: false, semanas: 0 },
    marcasPropias: { estado: 'no', semanas: 0 },
    centro: { estado: 'no', semanas: 0, stock: 0 },
    indiceProveedores: 1,
    semana: { ventas: 0, costo: 0, merma: 0, compras: 0, perdidos: 0 },
    mesActual: mesVacio(),
    meses: [],
  };
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  arrancarObra(p, e, op(e).locales[0]);
}

// ---------------- Gente ----------------

/** Personas de jornada completa que necesita un local, por área. */
export function dotacionSuper(p: EstadoPartida, e: Empresa, o: EstadoSuper, l: LocalSuper): { cajas: number; reposicion: number; frescos: number } {
  const fmt = formatoSuper(l.formato);
  const h = HORARIO[o.horario];
  const cajasValle = Math.max(1, Math.ceil(l.cajasPico * 0.45));
  const horasCaja = (l.cajasPico * HORAS_PICO + cajasValle * (h.horas - HORAS_PICO)) * 7;
  // La gente que hace falta depende del volumen de mercadería (cajas que se mueven), no de los precios:
  // las ventas se pasan a "dólares de referencia" con el nivel de precios de la comida del país.
  const ventas = Math.max(l.semana.ventas, l.estado === 'abierto' && p.semana - l.semanaApertura > 8 ? 0 : ventasTipicas(p, e, l) * 0.7);
  const volumen = ventas / Math.max(1, desdeUSD(p, e.pais, 1, 'gastronomia') * D.ajusteSegmento[e.segmento].precio);
  const frescos = volumen * (D.categorias.find((c) => c.id === 'frescos')?.participacion ?? 0.3);
  return {
    cajas: horasCaja / 44,
    reposicion: (volumen / D.ventasPorRepositorUSD + fmt.m2 / 500) * (h.horas / 13),
    frescos: Math.max(fmt.minimoFrescos, frescos / D.ventasFrescosPorPersonaUSD) * (h.horas / 13),
  };
}

// ---------------- Semana ----------------

/** Minutos de fila con `c` cajas (aproximación de una cola con varias cajas). */
export function esperaCajas(llegadasHora: number, cajas: number, porCajaHora: number): number {
  if (cajas <= 0) return 30;
  const rho = llegadasHora / (cajas * porCajaHora);
  if (rho >= 0.97) return 30;
  const wq = Math.pow(rho, Math.sqrt(2 * (cajas + 1)) - 1) / (cajas * (1 - rho));
  return Math.min(30, wq * (60 / porCajaHora) + 0.5);
}

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const ep = p.mundo.paises[e.pais];
  o.semana = { ventas: 0, costo: 0, merma: 0, compras: 0, perdidos: 0 };
  if (o.contadoSemanas > 0) o.contadoSemanas--;
  // Los aumentos de un proveedor se acomodan: con las semanas el resto del mercado también sube.
  o.indiceProveedores = 1 + (o.indiceProveedores - 1) * 0.97;

  const econ = economiaSuper(p, e, o);

  // Obras y habilitaciones.
  for (const l of o.locales) {
    if (l.estado === 'abierto') continue;
    l.semanasRestantes--;
    const habil = e.pais === 'AR' ? 6 : 4;
    if (l.estado === 'enObra' && l.semanasRestantes <= habil) l.estado = 'habilitando';
    if (l.semanasRestantes <= 0) {
      l.estado = 'abierto';
      l.semanaApertura = p.semana;
      l.conocimiento = Math.max(l.conocimiento, 0.3);
      // El primer pedido: mitad al contado y mitad a 30 días (todavía no te conocen).
      const inicial = stockObjetivo(o, econ, ventasTipicas(p, e, l) * 0.6 * (1 - econ.margen));
      gastar(p, e, 'inventario', redondear(inicial / 2), `Primer pedido de mercadería, mitad al contado (${l.nombre})`, { iva: true });
      gastar(p, e, 'inventario', inicial - redondear(inicial / 2), `Primer pedido de mercadería, mitad a 30 días (${l.nombre})`, { iva: true, plazoSemanas: 4 });
      l.stock += inicial;
      sucesos.push({ tipo: 'empresa', titulo: `¡Abrió ${l.nombre}!`, texto: 'Llegó la mercadería y abrieron las cajas. Los vecinos van a ir probando: mirá los precios de lo que más se compara y que no falte nada en la góndola.', frena: o.locales.length === 1 });
    }
  }

  // Marcas propias y centro de distribución en marcha.
  if (o.marcasPropias.estado === 'desarrollando' && --o.marcasPropias.semanas <= 0) {
    o.marcasPropias.estado = 'si';
    sucesos.push({ tipo: 'empresa', titulo: 'Llegaron tus marcas propias', texto: 'Fideos, aceite, detergente y papel con tu marca: más baratos para la gente y con más margen para vos.', frena: false });
  }
  if (o.centro.estado === 'enObra' && --o.centro.semanas <= 0) {
    o.centro.estado = 'si';
    sucesos.push({ tipo: 'empresa', titulo: 'Abrió tu centro de distribución', texto: 'Ahora le comprás directo a las fábricas y repartís a los locales: la mercadería sale más barata, se tira menos y faltan menos cosas.', frena: false });
  }
  if (o.puntos.activo) o.puntos.semanas++;

  // Gente necesaria en los locales abiertos o por abrir en un mes.
  const nec = { cajas: 0, reposicion: 0, frescos: 0 };
  for (const l of o.locales) {
    if (l.estado !== 'abierto' && l.semanasRestantes > 4) continue;
    const d = dotacionSuper(p, e, o, l);
    nec.cajas += d.cajas;
    nec.reposicion += d.reposicion;
    nec.frescos += d.frescos;
  }
  if (o.centro.estado !== 'no') nec.reposicion += D.centroDistribucion.personas + D.centroDistribucion.personasPorLocal * abiertos(o).length;
  const nAdm = o.locales.reduce((s, l) => s + formatoSuper(l.formato).administracion, 0) + Math.max(0, o.locales.length - 1) * 0.5 + (o.centro.estado !== 'no' ? 2 : 0);
  const fundador = e.politicas.fundadorEnOperacion ? (p.fundador.conocimiento.comercio >= 50 ? 'frescos' : 'cajas') : null;
  area(e, 'cajas').objetivo = Math.max(0, Math.ceil(nec.cajas - (fundador === 'cajas' ? 1 : 0)));
  area(e, 'reposicion').objetivo = Math.max(0, Math.ceil(nec.reposicion - 0.15));
  area(e, 'frescos').objetivo = Math.max(0, Math.ceil(nec.frescos - (fundador === 'frescos' ? 1 : 0) - 0.15));
  area(e, 'administracion').objetivo = Math.ceil(nAdm);
  const bonusOps = bonusCargo(e, 'operaciones');
  const cob = (id: 'cajas' | 'reposicion' | 'frescos') => (nec[id] > 0 ? limitar(capacidadArea(p, e, id, bonusOps).valor / nec[id], 0, 1.3) : 1);
  const cobCajas = cob('cajas');
  const cobRepo = cob('reposicion');
  const cobFrescos = cob('frescos');

  const elasticidad = D.elasticidad[e.segmento];
  const sabe = e.politicas.fundadorEnOperacion ? (p.fundador.conocimiento.comercio - 40) / 8 : 0;
  const calFrescos = limitar(55 + bonusOps * 15 + sabe + (o.centro.estado === 'si' ? 5 : 0) - Math.max(0, 1 - cobFrescos) * 40, 10, 95);
  const h = HORARIO[o.horario];
  const abiertosL = abiertos(o);
  const presupuestoPorLocal = 1 / Math.max(1, abiertosL.length);
  const pol = POLITICA_STOCK[o.stockPolitica];
  const inseguridad = PAISES[e.pais].riesgos.inseguridad;

  for (const l of o.locales) {
    if (l.estado !== 'abierto') {
      l.semana = semanaLocalVacia();
      continue;
    }
    const fmt = formatoSuper(l.formato);
    const ub = ubicacionSuper(l.ubicacion);
    const m = mercadoDe(e, l);
    const hogares = fmt.hogaresZona * ub.trafico * repartoSuper(e, o, l);
    const gasto = gastoHogar(p, e, l.ciudadId) * efectoEconomia(ep, D.sensibilidad.economia);
    const fiestas = fechaDe(p).semanaDelAnio >= 49 ? 1.12 : 1;
    const potencial = hogares * gasto * fmt.techo * SURTIDO[o.surtido].techo * h.ventas * D.ajusteSegmento[e.segmento].alcance * fiestas;
    const ticketRef = desdeUSD(p, e.pais, fmt.ticketUSD * D.ajusteSegmento[e.segmento].precio, 'gastronomia');

    // Marketing (volantes y redes del barrio) y boca en boca.
    let alcance = 0;
    let llegaVolantes = 0;
    for (const canal of D.canales) {
      const ef = efectoCanal(p, e, canal, hogares, 1);
      const contactos = ef.contactos * presupuestoPorLocal;
      if (canal.id === 'volantes') llegaVolantes = limitar(contactos / Math.max(1, hogares), 0, 1);
      alcance += (contactos / Math.max(1, hogares)) * canal.construyeMarca * 0.04;
    }
    alcance += 0.03 * ub.trafico;
    l.conocimiento = limitar(l.conocimiento * (1 - 0.01) + (1 - l.conocimiento) * limitar(alcance, 0, 0.4), 0.02, 0.97);
    const visibilidad = 1 - (1 - l.conocimiento) * (1 - e.marketing.conocimiento * 0.6);

    // Calidad: frescos, surtido y góndola llena, fila en las cajas y el local.
    const quiebre = limitar(pol.quiebre * (o.centro.estado === 'si' ? 0.6 : 1) * (1 + 2 * Math.max(0, 1 - cobRepo)) * (o.contadoSemanas > 0 ? 1.5 : 1), 0, 0.4);
    const surtido = SURTIDO[o.surtido].calidad - quiebre * 300 - Math.max(0, 1 - cobRepo) * 30 + (o.marcasPropias.estado === 'si' ? -2 : 0);
    const servicio = limitar(80 - Math.max(0, l.semana.esperaPico - 2) * 5, 10, 90);
    const local = fmt.id === 'super' ? 66 : 60;
    const calidad = limitar(0.32 * calFrescos + 0.25 * surtido + 0.23 * servicio + 0.2 * local + D.ajusteSegmento[e.segmento].calidad, 5, 95);

    // La gente elige dónde hacer las compras: precio de lo que compara, calidad, si lo conoce y las reseñas.
    const ofertaImagen = o.ofertas.activa ? 1 - 0.15 * limitar(o.ofertas.descuento, 0.05, 0.4) * (0.4 + 0.6 * llegaVolantes) : 1;
    const imagen = (econ.imagen / (o.ofertas.activa ? 1 - 0.15 * limitar(o.ofertas.descuento, 0.05, 0.4) : 1)) * ofertaImagen;
    const fidelidad = o.puntos.activo ? 1 + 0.08 * Math.min(1, o.puntos.semanas / 12) : 1;
    const atrUs = atractivo({ calidad, precioRelativo: imagen, conocimiento: visibilidad, resenas: l.resenas.promedio }, elasticidad) * fidelidad;
    const comps = competidoresActivos(m);
    let atrComp = 0;
    const atrK: number[] = [];
    for (const k of comps) {
      const a = atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: k.conocimiento, resenas: 4.0 }, elasticidad);
      atrK.push(a);
      atrComp += a;
    }
    const atrNo = 0.3 * competidoresZona(ub);
    const parte = atrUs / (atrUs + atrComp + atrNo);
    m.participacion = parte;
    const comprasPotenciales = potencial / Math.max(1, ticketRef);
    comps.forEach((k, i) => {
      k.participacion = atrK[i] / (atrUs + atrComp + atrNo);
      k.ventasSemana = comprasPotenciales * k.participacion;
    });
    const abierto = (l.clausura > 0 ? 0 : 1) * (l.obrasEnLaCalle > 0 ? 0.7 : 1);
    let compras = poisson(az, comprasPotenciales * parte * abierto);

    // Las cajas en la hora pico.
    const cajas = Math.max(1, Math.min(l.cajasPico, Math.round(l.cajasPico * Math.min(1, cobCajas * 1.15))));
    const porCaja = D.comprasPorCajaHora * (1 + bonusOps * 0.15) * (0.9 + area(e, 'cajas').moral / 600);
    const llegadasHora = compras * D.fraccionHoraPico * h.pico;
    const espera = esperaCajas(llegadasHora, cajas, porCaja);
    const perdidosFila = Math.round(compras * FRACCION_HORAS_CARGADAS * limitar((espera - 4) / 20, 0, 0.4));
    compras = Math.max(0, compras - perdidosFila);

    // Lo que se vende: lo que la gente quería menos lo que no estaba en la góndola.
    const valorRef = compras * ticketRef * (1 - quiebre * 0.7);
    let ventas = redondear(valorRef * econ.ventasPorRef);
    let costo = redondear(valorRef * econ.costoPorRef);
    if (costo > l.stock) {
      // Sin stock suficiente (por ejemplo, si un proveedor dejó de entregar): se vende lo que hay.
      const f = l.stock / Math.max(1, costo);
      ventas = redondear(ventas * f);
      costo = l.stock;
    }
    const puntosCosto = o.puntos.activo ? redondear(ventas * D.puntos.costoVentas) : 0;
    const factorRobo = (l.seguridad === 'guardia' ? 0.35 : l.seguridad === 'camaras' ? 0.6 : 1) * inseguridad * (1 - bonusOps * 0.2);
    const merma = redondear(costo * (econ.merma / Math.max(1e-9, 1 - econ.margen)) * (1 + Math.max(0, 1 - cobFrescos) * 0.8) * (1 - bonusOps * 0.15));
    const robo = redondear(costo * (econ.robo / Math.max(1e-9, 1 - econ.margen)) * factorRobo);
    const stockAntes = l.stock;
    const salida = Math.min(l.stock, costo + merma + robo);
    if (ventas - puntosCosto > 0) vender(p, e, ventas - puntosCosto, `Ventas (${l.nombre})`, { comision: PAISES[e.pais].comisionTarjetas * 0.5 });
    if (costo > 0) mover(e.libro, p.semana, `Costo de la mercadería vendida (${l.nombre})`, 'costoVentas', 'inventario', costo);
    const perdida = salida - costo;
    if (perdida > 0) mover(e.libro, p.semana, `Mermas: vencimientos, roturas y robos (${l.nombre})`, 'costoVentas', 'inventario', perdida);
    l.stock -= salida;

    // Reposición: comprar lo que salió y acercarse al stock que conviene tener.
    const objetivo = stockObjetivo(o, econ, Math.max(costo, ventasTipicas(p, e, l) * 0.25 * (1 - econ.margen)));
    const compra = redondear(Math.max(0, salida + (objetivo - stockAntes) * 0.5));
    if (compra > 0) {
      const plazo = o.contadoSemanas > 0 ? 0 : Math.round(o.plazoProveedores / 7);
      gastar(p, e, 'inventario', compra, `Compras a proveedores (${l.nombre})`, { iva: true, plazoSemanas: plazo });
      l.stock += compra;
    }

    // Gastos del local.
    const alquiler = redondear(l.alquilerMensual * MESES_POR_SEMANA);
    gastar(p, e, 'alquileres', alquiler, `Alquiler (${l.nombre})`, { iva: true });
    const servicios = redondear(desdeUSD(p, e.pais, fmt.serviciosUSD * (0.6 + 0.4 * (h.horas / 13)), 'servicios') * MESES_POR_SEMANA);
    gastar(p, e, 'gastosGenerales', servicios, `Luz, frío, limpieza y mantenimiento (${l.nombre})`, { iva: true });
    const varios = redondear(ventas * 0.008);
    gastar(p, e, 'gastosGenerales', varios, `Bolsas, etiquetas y reparaciones (${l.nombre})`, { iva: true, plazoSemanas: 2 });
    let seguridad = 0;
    if (l.seguridad !== 'nada') seguridad += desdeUSD(p, e.pais, D.seguridad.camarasMensualUSD * (fmt.id === 'super' ? 3 : 1), 'servicios');
    if (l.seguridad === 'guardia') seguridad += desdeUSD(p, e.pais, D.seguridad.guardiaMensualUSD * (fmt.id === 'super' ? 2 : 1) * (h.horas / 13), 'servicios');
    seguridad = redondear(seguridad * MESES_POR_SEMANA);
    if (seguridad > 0) gastar(p, e, 'gastosGenerales', seguridad, `Seguridad (${l.nombre})`, { iva: true });

    // Reseñas: frescos, precios, fila y góndolas vacías.
    if (compras > 0) {
      const nota = limitar(2.0 + (calidad / 100) * 3 - Math.max(0, espera - 5) * 0.04 - Math.max(0, imagen - 1.1) * 1.5 + (imagen < 0.95 ? 0.15 : 0), 1, 5);
      const nuevas = Math.max(1, Math.round(compras * 0.002));
      const peso = Math.min(l.resenas.cantidad, 400);
      l.resenas.promedio = (l.resenas.promedio * peso + nota * nuevas) / (peso + nuevas);
      l.resenas.cantidad += nuevas;
    }
    if (l.clausura > 0) l.clausura--;
    if (l.obrasEnLaCalle > 0) l.obrasEnLaCalle--;
    if (l.semanasParaRenovar > 0) l.semanasParaRenovar--;

    // El encargado abre las cajas que hacen falta en la hora pico (de a una por semana).
    if (l.cajasAuto) {
      const deseadas = Math.round(limitar(Math.ceil(llegadasHora / (porCaja * 0.78)), 1, fmt.cajas));
      if (deseadas > l.cajasPico) l.cajasPico++;
      else if (deseadas < l.cajasPico - 1) l.cajasPico--;
    }

    l.semana = { ventas, compras, ticket: compras > 0 ? redondear(ventas / compras) : 0, costo, merma: Math.max(0, perdida - Math.min(perdida, robo)), robo: Math.min(perdida, robo), quiebre, demandaPicoHora: llegadasHora, capacidadPicoHora: cajas * porCaja, esperaPico: espera, perdidos: perdidosFila, participacion: parte, calidad };
    l.mes.ventas += ventas - puntosCosto;
    l.mes.costo += costo;
    l.mes.merma += Math.max(0, perdida);
    l.mes.alquiler += alquiler;
    l.mes.otros += servicios + varios + seguridad + redondear((ventas - puntosCosto) * PAISES[e.pais].comisionTarjetas * 0.5 * (1 + PAISES[e.pais].impuestos.iva));
    l.mes.compras += compras;
    o.semana.ventas += ventas - puntosCosto;
    o.semana.costo += costo;
    o.semana.merma += Math.max(0, perdida);
    o.semana.compras += compras;
    o.semana.perdidos += perdidosFila;
  }

  // Gastos de la empresa: sistema, seguros, contador, programa de puntos y centro de distribución.
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 500 + 300 * o.locales.length, 'servicios') * MESES_POR_SEMANA), 'Sistema de gestión, seguros y contador', { iva: true });
  if (o.puntos.activo) gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.puntos.mensualUSD, 'servicios') * MESES_POR_SEMANA), 'Programa de puntos (sistema y tarjetas)', { iva: true });
  if (o.centro.estado === 'si') gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, D.centroDistribucion.alquilerUSD, 'alquileres') * MESES_POR_SEMANA), 'Alquiler del centro de distribución', { iva: true });
  actualizarConocimiento(e, abiertosL.reduce((s, l) => s + l.conocimiento, 0) * 0.002, 0.01);

  o.mesActual.ventas += o.semana.ventas;
  o.mesActual.costo += o.semana.costo;
  o.mesActual.merma += o.semana.merma;
  o.mesActual.compras += o.semana.compras;
  return sucesos;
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
  const totalVentas = ab.reduce((s, l) => s + l.mes.ventas, 0);
  for (const l of ab) {
    const parte = totalVentas > 0 ? l.mes.ventas / totalVentas : 1 / ab.length;
    l.mes.personal = redondear(personal * parte);
    l.ebitdaMeses.push(l.mes.ventas - l.mes.costo - l.mes.merma - l.mes.personal - l.mes.alquiler - l.mes.otros);
    if (l.ebitdaMeses.length > 12) l.ebitdaMeses.shift();
    l.mes = { ventas: 0, costo: 0, merma: 0, personal: 0, alquiler: 0, otros: 0, compras: 0 };
  }
  for (const l of o.locales) {
    if (e.pais === 'AR' && fechaDe(p).mes % 4 === 3) l.alquilerMensual = redondear(l.alquilerMensual * Math.pow(1 + ep.inflacionAnual, 1 / 3));
    else if (e.pais === 'US' && fechaDe(p).mes === 11) l.alquilerMensual = redondear(l.alquilerMensual * (1 + ep.inflacionAnual));
  }
  // Los proveedores te dan más plazo cuando te conocen y pagás bien.
  const antig = e.primeraVenta === null ? 0 : p.semana - e.primeraVenta;
  const maxPlazo = plazoMaximo(e, antig);
  if (o.plazoProveedores > maxPlazo) o.plazoProveedores = maxPlazo;
  // Competidores de cada local.
  const econ = economiaSuper(p, e, o);
  for (const l of o.locales) {
    const m = mercadoDe(e, l);
    const fmt = formatoSuper(l.formato);
    sucesos.push(
      ...mesCompetidores(p, m, {
        precioRelativo: econ.imagen,
        calidad: l.semana.calidad || 58,
        participacion: m.participacion,
        participacionHaceUnAnio: m.participacion,
        ventasSemanaUSDReferencia: fmt.ticketUSD,
      }, az, D.nombresCompetidores, D.calidadCompetidores, fmt.hogaresZona / 6, cajaCompetidorUSD(e, fmt)),
    );
  }
  return sucesos;
}

/** Plazo máximo que te dan los proveedores: al principio, 30 días; con medio año pagando bien, 45; con un año, 60. */
export function plazoMaximo(e: Empresa, semanasVendiendo: number): number {
  if (e.mora.vencido > 0) return 30;
  return semanasVendiendo >= 52 ? 60 : semanasVendiendo >= 26 ? 45 : 30;
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const local = typeof a.localId === 'string' ? o.locales.find((x) => x.id === a.localId) : undefined;
  switch (a.tipo) {
    case 'precio': {
      const c = D.categorias.find((x) => x.id === a.categoria);
      if (!c || !Number.isFinite(num('indice'))) return { ok: false, mensaje: 'Categoría o precio inválido.' };
      o.precios[c.id] = limitar(num('indice'), 0.8, 1.4);
      return { ok: true, mensaje: `${c.nombre}: precios a ${formatoNumero(o.precios[c.id] * 100, 0)} (100 = el promedio del barrio).` };
    }
    case 'surtido': {
      if (a.valor === 'acotado' || a.valor === 'normal' || a.valor === 'amplio') o.surtido = a.valor;
      return { ok: true, mensaje: `Surtido ${SURTIDO[o.surtido].nombre.toLowerCase()}.` };
    }
    case 'stock': {
      if (a.valor === 'justo' || a.valor === 'normal' || a.valor === 'holgado') o.stockPolitica = a.valor;
      return { ok: true, mensaje: `Stock ${POLITICA_STOCK[o.stockPolitica].nombre.toLowerCase()}.` };
    }
    case 'horario': {
      if (a.valor === 'reducido' || a.valor === 'normal' || a.valor === 'extendido') o.horario = a.valor;
      return { ok: true, mensaje: `Horario ${HORARIO[o.horario].nombre.toLowerCase()}.` };
    }
    case 'plazo': {
      const d = num('dias');
      if (d !== 30 && d !== 45 && d !== 60) return { ok: false, mensaje: 'Plazo inválido.' };
      const max = plazoMaximo(e, e.primeraVenta === null ? 0 : p.semana - e.primeraVenta);
      if (d > max) return { ok: false, mensaje: `Los proveedores todavía no te dan más de ${max} días: ${e.mora.vencido > 0 ? 'tenés pagos atrasados.' : 'hace falta más tiempo pagando bien (45 días con medio año vendiendo, 60 con un año).'}` };
      o.plazoProveedores = d;
      return { ok: true, mensaje: `Le pagás a los proveedores a ${d} días${d > 30 ? ' (te cobran un poco más por el plazo)' : ''}.` };
    }
    case 'ofertas': {
      if (typeof a.activa === 'boolean') o.ofertas.activa = a.activa;
      if (Number.isFinite(num('descuento'))) o.ofertas.descuento = limitar(num('descuento'), 0.05, 0.4);
      return { ok: true, mensaje: o.ofertas.activa ? `Ofertas de la semana: ${formatoPorcentaje(o.ofertas.descuento, 0)} de descuento en una de cada diez cosas.` : 'Sin ofertas semanales.' };
    }
    case 'puntos': {
      if (typeof a.activo !== 'boolean') return { ok: false, mensaje: 'Valor inválido.' };
      o.puntos.activo = a.activo;
      if (!a.activo) o.puntos.semanas = 0;
      return { ok: true, mensaje: a.activo ? `Programa de puntos: le devolvés ${formatoPorcentaje(D.puntos.costoVentas, 0)} de lo que compra a cada cliente en puntos.` : 'Sin programa de puntos.' };
    }
    case 'marcasPropias': {
      if (o.marcasPropias.estado !== 'no') return { ok: false, mensaje: 'Las marcas propias ya están o se están desarrollando.' };
      if (abiertos(o).length < 3) return { ok: false, mensaje: 'Para que una fábrica te haga productos con tu marca hace falta volumen: al menos tres locales abiertos.' };
      const costo = desdeUSD(p, e.pais, D.marcasPropias.desarrolloUSD, 'servicios');
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Desarrollar las marcas propias (diseño, fábricas, análisis) cuesta ${formatoMoneda(costo, moneda)}. No alcanza la caja.` };
      gastar(p, e, 'gastosGenerales', costo, 'Desarrollo de marcas propias', { iva: true });
      o.marcasPropias = { estado: 'desarrollando', semanas: D.marcasPropias.semanas };
      return { ok: true, mensaje: `Se desarrollan tus marcas propias (${D.marcasPropias.semanas} semanas).` };
    }
    case 'centro': {
      if (o.centro.estado !== 'no') return { ok: false, mensaje: 'El centro de distribución ya está o está en obra.' };
      if (abiertos(o).length < 3) return { ok: false, mensaje: 'Un centro de distribución tiene sentido con al menos tres locales abiertos.' };
      const obra = desdeUSD(p, e.pais, D.centroDistribucion.obraUSD, 'obras');
      if (e.libro.saldos.caja < obra * 0.4) return { ok: false, mensaje: `Para arrancar el centro necesitás ${formatoMoneda(redondear(obra * 0.4), moneda)} en caja (30% de la obra más IVA). Obra total: ${formatoMoneda(obra, moneda)}.` };
      comprarBienEnCuotas(p, e, 'Centro de distribución (estanterías, cámaras de frío y autoelevadores)', obra, 120, 0.3, 24, 4);
      o.centro = { estado: 'enObra', semanas: D.centroDistribucion.semanas, stock: 0 };
      return { ok: true, mensaje: `Empieza la obra del centro de distribución: ${D.centroDistribucion.semanas} semanas.` };
    }
    case 'local': {
      if (!local) return { ok: false, mensaje: 'Local desconocido.' };
      const fmt = formatoSuper(local.formato);
      if (Number.isFinite(num('cajasPico'))) {
        local.cajasPico = Math.round(limitar(num('cajasPico'), 1, fmt.cajas));
        local.cajasAuto = a.cajasAuto === true;
      } else if (typeof a.cajasAuto === 'boolean') local.cajasAuto = a.cajasAuto;
      if (a.seguridad === 'nada' || a.seguridad === 'camaras' || a.seguridad === 'guardia') {
        if (local.seguridad === 'nada' && a.seguridad !== 'nada') comprarBien(p, e, `Cámaras de seguridad (${local.nombre})`, desdeUSD(p, e.pais, D.seguridad.camarasUSD * (fmt.id === 'super' ? 3 : 1), 'servicios'), 60, { iva: true });
        local.seguridad = a.seguridad;
      }
      return { ok: true, mensaje: 'Local actualizado.' };
    }
    case 'abrirLocal': {
      const ciudadId = typeof a.ciudadId === 'string' ? a.ciudadId : '';
      if (!PAISES[e.pais].ciudades.some((x) => x.id === ciudadId)) return { ok: false, mensaje: 'Ciudad desconocida.' };
      const ub = ubicacionSuper(typeof a.ubicacion === 'string' ? a.ubicacion : 'barrio');
      const fmt = formatoSuper(typeof a.formato === 'string' ? a.formato : 'almacen');
      const necesario = necesarioAbrir(p, e, ciudadId, ub, fmt);
      if (e.libro.saldos.caja < necesario) return { ok: false, mensaje: `Para abrir necesitás ${formatoMoneda(necesario, moneda)} en caja (30% de la obra más IVA, el depósito y la mitad del primer pedido de mercadería). Obra total: ${formatoMoneda(costoObraSuper(p, e, fmt), moneda)}.` };
      const l = nuevoLocal(p, e, az, ciudadId, ub, fmt, o.locales.length + 1);
      o.locales.push(l);
      arrancarObra(p, e, l);
      return { ok: true, mensaje: `Empieza la obra de ${l.nombre}: abre en unas ${l.semanasRestantes} semanas.` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

/** Plata que hace falta en caja para abrir un local: anticipo de la obra, depósito y la mitad del primer pedido. */
export function necesarioAbrir(p: EstadoPartida, e: Empresa, ciudadId: string, ub: DatosUbicacionComercio, fmt: DatosFormatoSuper): Centavos {
  const iva = 1 + PAISES[e.pais].impuestos.iva;
  const obra = costoObraSuper(p, e, fmt);
  const alquiler = alquilerSuper(p, e, ciudadId, ub, fmt);
  const ventas = fmt.hogaresZona * gastoHogar(p, e, ciudadId) * fmt.techo * 0.11;
  return redondear(obra * iva * ANTICIPO_OBRA + alquiler * 3 + ventas * 0.75 * 3.5 * 0.5);
}

// ---------------- Métricas ----------------

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const econ = economiaSuper(p, e, o);
  const ult = o.meses.slice(-3);
  const ventas = ult.reduce((s, m) => s + m.ventas, 0);
  const costo = ult.reduce((s, m) => s + m.costo, 0);
  const merma = ult.reduce((s, m) => s + m.merma, 0);
  const personal = ult.reduce((s, m) => s + m.personal, 0);
  const ab = abiertos(o);
  const m2 = ab.reduce((s, l) => s + formatoSuper(l.formato).m2, 0);
  const ventasSemana = ab.reduce((s, l) => s + l.semana.ventas, 0);
  const compras = ab.reduce((s, l) => s + l.semana.compras, 0);
  const esperaMax = ab.reduce((s, l) => Math.max(s, l.semana.esperaPico), 0);
  const stock = o.locales.reduce((s, l) => s + l.stock, 0);
  const costoSemana = ab.reduce((s, l) => s + l.semana.costo, 0);
  const diasStock = costoSemana > 0 ? (stock / costoSemana) * 7 : 0;
  const quiebre = ab.length > 0 ? ab.reduce((s, l) => s + l.semana.quiebre, 0) / ab.length : 0;
  const ebitdaLocal = ab.length > 0 ? ab.reduce((s, l) => s + (l.ebitdaMeses.length > 0 ? (l.ebitdaMeses.reduce((a, x) => a + x, 0) / l.ebitdaMeses.length) * 12 : 0), 0) / ab.length : 0;
  const pMargen = ventas > 0 ? 1 - costo / ventas : econ.margen;
  const pMerma = ventas > 0 ? merma / ventas : econ.merma;
  return [
    metrica('margenBruto', 'Margen bruto', pMargen, 'porcentaje', [
      ventas > 0 ? `Últimos 3 meses: (ventas ${formatoMoneda(ventas, moneda)} − costo de la mercadería ${formatoMoneda(costo, moneda)}) ÷ ventas` : 'Sin ventas todavía: se muestra lo que dan los precios de hoy.',
      ...econ.pasos,
    ], { termino: 'margenBruto', tono: pMargen < 0.2 ? 'alerta' : pMargen > 0.24 ? 'bien' : 'neutro', decimales: 1 }),
    metrica('mermas', 'Mermas', pMerma, 'porcentaje', [
      'Lo que se tira (vencimientos, roturas) y lo que se roba, a costo, como parte de las ventas.',
      ...ab.map((l) => `${l.nombre}: ${formatoMoneda(l.semana.merma, moneda)} de mermas y ${formatoMoneda(l.semana.robo, moneda)} de robos la última semana (seguridad: ${l.seguridad === 'nada' ? 'ninguna' : l.seguridad === 'camaras' ? 'cámaras' : 'cámaras y guardia'})`),
      'Lo sano: 2% a 3%. Suben con mucho stock de frescos, poca gente en frescos y sin seguridad.',
    ], { termino: 'mermas', tono: pMerma > 0.035 ? 'alerta' : pMerma < 0.025 ? 'bien' : 'neutro', decimales: 1 }),
    metrica('ventasM2', 'Ventas por m² por año', m2 > 0 ? (ventasSemana * 52) / m2 : 0, 'dinero', [`Ventas de la última semana × 52 ÷ ${formatoNumero(m2)} m² de salón`, 'Mide qué tan bien usás el local: un súper bueno de EE. UU. vende unos US$ 5.000 a 6.500 por m² por año.'], { moneda, termino: 'ventasM2' }),
    metrica('ticket', 'Compra promedio (ticket)', compras > 0 ? redondear(ventasSemana / compras) : 0, 'dinero', [`${formatoNumero(compras)} compras en la última semana`, 'En un autoservicio de barrio la gente compra lo del día; en un súper grande, la compra de la semana.'], { moneda, termino: 'ticket' }),
    metrica('espera', 'Fila en la caja (hora pico)', esperaMax, 'numero', [
      ...ab.map((l) => `${l.nombre}: llegan ${formatoNumero(l.semana.demandaPicoHora, 0)} compras por hora y ${formatoNumero(l.cajasPico)} cajas pueden pasar ${formatoNumero(l.semana.capacidadPicoHora, 0)}: ${formatoNumero(l.semana.esperaPico, 1)} minutos`),
      'Con más de 5 minutos de fila, parte de la gente deja el changuito o se va a otro súper.',
    ], { decimales: 1, termino: 'horaPico', tono: esperaMax > 5 ? 'alerta' : esperaMax > 0 && esperaMax < 3 ? 'bien' : 'neutro' }),
    metrica('quiebres', 'Góndolas vacías (quiebres)', quiebre, 'porcentaje', [`Parte de lo que la gente quiso comprar y no estaba. Stock ${POLITICA_STOCK[o.stockPolitica].nombre.toLowerCase()}${o.centro.estado === 'si' ? ', con centro de distribución' : ''}.`, 'Sube si faltan repositores o si un proveedor te exige pagar al contado.'], { termino: 'quiebre', tono: quiebre > 0.05 ? 'alerta' : 'neutro', decimales: 1 }),
    metrica('rotacion', 'Días de stock', diasStock, 'numero', [
      `Mercadería en los locales: ${formatoMoneda(stock, moneda)} a costo`,
      `Le pagás a los proveedores a ${o.plazoProveedores} días${o.contadoSemanas > 0 ? ` (hoy te exigen pagar al contado: ${o.contadoSemanas} semanas más)` : ''}`,
      diasStock > 0 && diasStock < o.plazoProveedores ? 'Vendés la mercadería antes de pagarla: los proveedores te financian el negocio.' : 'La mercadería tarda más en venderse que lo que tenés para pagarla: ponés plata propia.',
    ], { decimales: 0, termino: 'diasStock', tono: diasStock > 0 && diasStock < o.plazoProveedores ? 'bien' : 'neutro' }),
    metrica('costoPersonal', 'Costo de personal', ventas > 0 ? personal / ventas : 0, 'porcentaje', ['Sueldos y cargas de los últimos 3 meses ÷ ventas', 'Lo sano en un súper: 10% a 14%.'], { decimales: 1, tono: ventas > 0 && personal / ventas > 0.16 ? 'alerta' : 'neutro' }),
    metrica('ebitdaLocal', 'EBITDA por local, al año', ebitdaLocal, 'dinero', [
      'Ventas − mercadería − mermas − personal − alquiler − servicios, seguridad y comisiones de tarjetas, promedio de los últimos 12 meses (o desde que abrió), llevado a un año.',
      ...ab.map((l) => `${l.nombre}: ${formatoMoneda(l.ebitdaMeses.length > 0 ? redondear((l.ebitdaMeses.reduce((a, x) => a + x, 0) / l.ebitdaMeses.length) * 12) : 0, moneda)} por año`),
      'Un súper bien llevado gana entre 3% y 6% de lo que vende.',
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
  const extra = (o.centro.estado === 'si' ? 0.75 : 0) + (o.marcasPropias.estado === 'si' ? 0.5 : 0);
  const mult = (n <= 1 ? 4.5 : n <= 3 ? 6 : n <= 9 ? 7 : 8) + extra;
  const ajuste = p.mundo.paises[e.pais].humorInversor * (e.pais === 'AR' ? 0.75 : 1);
  const pasos: string[] = [];
  pasos.push(n <= 1 ? 'Un supermercado solo: 4,5 veces su EBITDA anual.' : `Una cadena de ${n} locales: ${formatoNumero(mult - extra, 1)} veces el EBITDA.`);
  if (extra > 0) pasos.push(`Suma ${formatoNumero(extra, 2)} al múltiplo por ${[o.centro.estado === 'si' ? 'el centro de distribución' : '', o.marcasPropias.estado === 'si' ? 'las marcas propias' : ''].filter(Boolean).join(' y ')}.`);
  pasos.push(`× humor de los inversores${e.pais === 'AR' ? ' y riesgo país' : ''} (${formatoNumero(ajuste, 2)})`);
  pasos.push(`EBITDA anualizado: ${formatoMoneda(ebitda, moneda)}`);
  const porGanancia = redondear(Math.max(0, ebitda) * mult * ajuste);
  const stock = o.locales.reduce((s, l) => s + l.stock, 0);
  const activos = Math.max(0, redondear(valorLibrosBienes(e) * 0.35 + stock * 0.6) + e.libro.saldos.caja - -e.libro.saldos.deudaBancaria - -e.libro.saldos.cuentasPorPagar);
  pasos.push(`Por ganancias: ${formatoMoneda(porGanancia, moneda)}`);
  pasos.push(`Piso por activos (equipos usados a ~35%, mercadería a 60%, más caja, menos deudas y proveedores): ${formatoMoneda(activos, moneda)}`);
  const valor = Math.max(porGanancia, activos);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(_p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const l = o.locales.find((x) => x.estado === 'abierto') ?? o.locales[0];
  const n = o.locales.length;
  const etapa = l.estado !== 'abierto' ? 0 : o.centro.estado === 'si' || n >= 6 ? 4 : n >= 3 ? 3 : n >= 2 || l.formato === 'super' ? 2 : 1;
  const lugares = ['Local en obra', 'Un autoservicio de barrio', 'Un supermercado', 'Una cadena de supermercados', 'Una cadena con centro de distribución'];
  const ocup = l.semana.capacidadPicoHora > 0 ? Math.min(1.2, l.semana.demandaPicoHora / l.semana.capacidadPicoHora) : 0;
  return {
    familia: 'comercio',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'cajero', cantidad: l.cajasPico, ocupacion: ocup },
      { rol: 'repositor', cantidad: Math.max(1, Math.round(personas(area(e, 'reposicion')) / Math.max(1, n))), ocupacion: 0.7 },
      { rol: 'cliente', cantidad: Math.min(14, Math.round(l.semana.compras / 250)), ocupacion: ocup },
    ],
    vehiculos: l.formato === 'super' ? Math.min(6, Math.round(l.semana.compras / 900)) : 0,
    vehiculosAfuera: 0,
    actividad: Math.min(1, ocup),
    luces: l.estado === 'abierto' && l.clausura <= 0,
    temporada: 'normal',
    alerta: l.clausura > 0 ? 'clausura' : l.estado !== 'abierto' ? 'obra' : l.semana.esperaPico > 5 ? 'filaCaja' : l.semana.quiebre > 0.06 ? 'gondolaVacia' : null,
    tablero: [
      { etiqueta: 'Compras/día', valor: formatoNumero(l.semana.compras / 7, 0) },
      { etiqueta: 'Fila', valor: `${formatoNumero(l.semana.esperaPico, 1)} min` },
    ],
    extras: { tienda: 0, super: l.formato === 'super' ? 1 : 0, cajas: l.cajasPico, fila: Math.min(8, Math.round(l.semana.esperaPico)), locales: n, obra: l.estado === 'abierto' ? 0 : 1, gondola: 1 - Math.min(1, l.semana.quiebre * 8) },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  const ab = abiertos(o);
  return {
    compras: m.compras,
    locales: ab.length,
    ventasUSD: aUSD(p, e.pais, m.ventas),
    margen: m.ventas > 0 ? 1 - m.costo / m.ventas : 0,
    mermas: m.ventas > 0 ? m.merma / m.ventas : 0,
    participacion: ab.length > 0 ? ab.reduce((s, l) => s + l.semana.participacion, 0) / ab.length : 0,
    resenas: ab.length > 0 ? ab.reduce((s, l) => s + l.resenas.promedio, 0) / ab.length : 0,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ab = abiertos(o);
  const rho = ab.length > 0 ? ab.reduce((s, l) => s + (l.semana.capacidadPicoHora > 0 ? l.semana.demandaPicoHora / l.semana.capacidadPicoHora : 0), 0) / ab.length : 0;
  let repo = 0;
  for (const l of ab) repo += dotacionSuper(p, e, o, l).reposicion;
  const capRepo = capacidadArea(p, e, 'reposicion').valor;
  return { cajas: rho, reposicion: capRepo > 0 ? repo / capRepo : repo > 0 ? 2 : 0, frescos: 0.85, administracion: 0.8 };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ab = abiertos(o);
  const econ = economiaSuper(p, e, o);
  const sinSeg = ab.some((l) => l.seguridad === 'nada');
  return {
    abiertos: ab.length,
    enObra: o.locales.filter((l) => l.estado !== 'abierto').length,
    sinSeguridad: sinSeg ? 1 : 0,
    sinSeguridadMult: sinSeg ? 2 : ab.some((l) => l.seguridad === 'camaras') ? 1 : 0.5,
    renovacionPendiente: o.locales.some((l) => l.estado === 'abierto' && l.semanasParaRenovar <= 0) ? 1 : 0,
    frescosMult: o.stockPolitica === 'holgado' ? 1.5 : 1,
    stockUSD: aUSD(p, e.pais, o.locales.reduce((s, l) => s + l.stock, 0)),
    margenBajo: econ.margen < 0.2 ? 1 : 0,
    plazoLargo: o.plazoProveedores >= 45 ? 1 : 0,
    moraMult: e.mora.vencido > 0 ? 4 : 1,
    comprasSemana: o.semana.compras,
    resenas: ab.length > 0 ? ab.reduce((s, l) => s + l.resenas.promedio, 0) / ab.length : 0,
    cicloNegativoMult: 1 + Math.max(0, -p.mundo.paises[e.pais].ciclo) * 3,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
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
      for (const l of ab) l.conocimiento = limitar(l.conocimiento + valor, 0.02, 0.97);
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
    case 'contado':
      o.contadoSemanas = Math.max(o.contadoSemanas, Math.round(valor));
      return null;
    case 'proveedores':
      o.indiceProveedores = limitar(o.indiceProveedores * (1 + valor), 0.8, 1.5);
      return null;
    case 'perderFrescos': {
      // Un corte de luz largo: se pierden los frescos de un local.
      if (!elegido) return null;
      const frescos = redondear(elegido.stock * valor);
      if (frescos <= 0) return null;
      mover(e.libro, p.semana, `Mercadería perdida por el corte de luz (${elegido.nombre})`, 'otrosGastos', 'inventario', frescos);
      elegido.stock -= frescos;
      return `En ${elegido.nombre} se perdieron ${formatoMoneda(frescos, monedaDe(e.pais))} de mercadería.`;
    }
    case 'competidorGrande': {
      if (!elegido) return null;
      const m = mercadoDe(e, elegido);
      const fmt = formatoSuper(elegido.formato);
      const usados = new Set(m.competidores.map((k) => k.nombre));
      const nombre = D.nombresCompetidores.find((x) => !usados.has(x)) ?? 'Hiper Nova II';
      const k = crearCompetidor(p, az, nombre, 'establecido', 70, fmt.hogaresZona / 3, cajaCompetidorUSD(e, fmt) * 4);
      k.precio = 0.92;
      k.conocimiento = 0.75;
      m.competidores.push(k);
      return `Abre ${nombre} cerca de ${elegido.nombre}: una cadena grande, con precios bajos y todo el barrio la conoce.`;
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
  for (const l of o.locales) {
    l.alquilerMensual = r(l.alquilerMensual);
    l.stock = r(l.stock);
    l.semana.ventas = r(l.semana.ventas);
    l.semana.ticket = r(l.semana.ticket);
    l.semana.costo = r(l.semana.costo);
    l.semana.merma = r(l.semana.merma);
    l.semana.robo = r(l.semana.robo);
    for (const k of ['ventas', 'costo', 'merma', 'personal', 'alquiler', 'otros'] as const) l.mes[k] = r(l.mes[k]);
    l.ebitdaMeses = l.ebitdaMeses.map(r);
  }
  o.centro.stock = r(o.centro.stock);
  o.semana.ventas = r(o.semana.ventas);
  o.semana.costo = r(o.semana.costo);
  o.semana.merma = r(o.semana.merma);
  for (const m of [...o.meses, o.mesActual]) {
    m.ventas = r(m.ventas);
    m.costo = r(m.costo);
    m.merma = r(m.merma);
    m.personal = r(m.personal);
  }
}

export const RUBRO_MODULO_SUPER: ModuloFamilia = {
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

export type { DatosCategoriaSuper };
