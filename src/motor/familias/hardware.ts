// Familia 8 · Hardware y electrónica: computadoras y electrónica de consumo.
// Diseñás algo físico que fabrica otro (o tu taller), con mínimos por orden, meses de demora y un stock que
// pierde valor cada mes: los componentes bajan de precio y la competencia lanza modelos nuevos. Cada modelo
// pasa por diseño (ingeniería), certificación y fabricación; el siguiente le roba ventas al anterior.
//
// Contabilidad: lo que se encarga es mercadería (inventario): el adelanto al encargar y el resto al recibir.
// Al vender sale del inventario al costo de lo vendido, junto con la garantía que se calcula que va a costar.
// Cada mes, si lo que hay en el depósito vale menos de lo que costó (porque bajó el precio), se desvaloriza.
// La preventa se cobra antes y queda como "ingresos diferidos" hasta que se entrega el aparato.

import { mercadoEpoca } from '../mundo/tecnologias';
import { PAISES } from '../../datos/paises';
import type { DatosFabricaHardware, DatosLineaHardware, DatosRubroHardware } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, datosPais, desdeUSD, fechaDe, importadoUSD, limitar, monedaDe, nuevoId, RUBROS } from '../contexto';
import { elegir, poisson, sucede, type EstadoAzar } from '../nucleo/azar';
import { SEMANAS_POR_ANIO } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, devengarDiferido, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { Empresa, EstadoHardware, EstadoPartida, MesHardware, ModeloHardware, OrdenHardware, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const SEMANAS_MES = 52 / 12;
/** De cada contacto de un canal, cuántos pasan a buscar la marca (con todo lo demás igual). */
const RECUERDO = 0.5;
/** Prestaciones básicas, medias y de punta: cuánto cambian el precio, el costo, el diseño y la calidad. */
export const NIVELES = [
  { nombre: 'Básicas', precio: 0.7, costo: 0.72, esfuerzo: 0.5, desarrollo: 0.45, calidad: -12, falla: 1.1 },
  { nombre: 'Medias', precio: 1, costo: 1, esfuerzo: 1, desarrollo: 1, calidad: 0, falla: 1 },
  { nombre: 'De punta', precio: 1.55, costo: 1.5, esfuerzo: 1.5, desarrollo: 1.5, calidad: 12, falla: 0.9 },
];
const MAX_DISENOS = 3;
/** Parte de los que buscan algo de tu línea que te encuentra sin conocerte (búsquedas, comparativas, marketplaces). */
const DESCUBRIMIENTO = 0.012;
/** Cuánto más fuerte compiten las marcas grandes por cada punto de mercado que les sacás. */
const REACCION_GIGANTES = 15;

export function datosHardware(e: Pick<Empresa, 'rubro'>): DatosRubroHardware {
  return RUBROS[e.rubro] as DatosRubroHardware;
}

function op(e: Empresa): EstadoHardware {
  if (e.operacion.tipo !== 'hardware') throw new Error('La empresa no es de hardware');
  return e.operacion;
}

export function esElectronica(e: Pick<Empresa, 'rubro'>): boolean {
  return datosHardware(e).tipo === 'electronica';
}

export function datosLinea(e: Pick<Empresa, 'rubro'>, id: string): DatosLineaHardware {
  const d = datosHardware(e).lineas.find((x) => x.id === id);
  if (!d) throw new Error(`Línea desconocida: ${id}`);
  return d;
}

export function datosFabrica(e: Pick<Empresa, 'rubro'>, id: string): DatosFabricaHardware {
  const d = datosHardware(e).fabricas.find((x) => x.id === id);
  if (!d) throw new Error(`Fábrica desconocida: ${id}`);
  return d;
}

/** Fábricas que tienen sentido para una línea (una notebook no se arma en un taller). */
export function fabricasPara(e: Empresa, lineaId: string): DatosFabricaHardware[] {
  const l = datosLinea(e, lineaId);
  return datosHardware(e).fabricas.filter((f) => f.id !== 'propia' || l.armable === true);
}

export function enVenta(o: EstadoHardware): ModeloHardware[] {
  return o.modelos.filter((m) => m.estado === 'venta');
}

export function enDesarrollo(o: EstadoHardware): ModeloHardware[] {
  return o.modelos.filter((m) => m.estado === 'diseno' || m.estado === 'certificacion');
}

function mesVacio(): MesHardware {
  return { ventas: 0, unidades: 0, unidadesCadenas: 0, unidadesEmpresas: 0, perdidas: 0, costo: 0, garantias: 0, desvalorizacion: 0, fallas: 0, suscripciones: 0, preventa: 0 };
}

function sdaDe(semana: number): number {
  return ((semana % SEMANAS_POR_ANIO) + SEMANAS_POR_ANIO) % SEMANAS_POR_ANIO;
}

// ---------------- Precios y costos ----------------

/**
 * Lo que vale hoy un modelo en el mercado: lo que valía al diseñarlo, ajustado por cuánto bajaron los
 * componentes desde entonces (con las mismas prestaciones, cada mes sale más barato hacerlo y venderlo).
 */
export function factorEdad(o: EstadoHardware, m: ModeloHardware): number {
  return o.indiceComponentes / Math.max(1e-6, m.indiceBase);
}

export function precioReferencia(p: EstadoPartida, e: Empresa, m: ModeloHardware): Centavos {
  const o = op(e);
  const l = datosLinea(e, m.lineaId);
  return redondear(importadoUSD(p, e.pais, l.precioUSD * NIVELES[m.nivel].precio * factorEdad(o, m)));
}

/** Cuánto pesa el arancel en una fábrica: la de afuera paga sobre todo el aparato; la local, sobre parte de las piezas. */
function factorImportacion(e: Empresa, f: DatosFabricaHardware, recargo: number): number {
  const r = PAISES[e.pais].recargoImportados;
  if (f.importado) return 1 + recargo;
  return ((1 + (r - 1) * 0.5) / r) * (1 + recargo * 0.5);
}

/** Qué tan bien negocian compras: sin compradores, cada pieza sale más cara. */
export function factorCompras(p: EstadoPartida, e: Empresa): { valor: number; cobertura: number } {
  const o = op(e);
  const activos = o.modelos.filter((m) => m.estado === 'venta' || m.estado === 'listo').length;
  const cobertura = limitar(capacidadArea(p, e, 'compras').valor / (0.5 + 0.25 * activos), 0, 1);
  return { valor: (1.06 - 0.08 * cobertura) * (1 - bonusCargo(e, 'operaciones') * 0.12), cobertura };
}

/** Costo de una unidad de un modelo hecha en una fábrica, si se encarga hoy. */
export function costoUnidad(p: EstadoPartida, e: Empresa, m: ModeloHardware, fabricaId = m.fabrica): Centavos {
  const o = op(e);
  const l = datosLinea(e, m.lineaId);
  const f = datosFabrica(e, fabricaId);
  const usd = l.componentesUSD * NIVELES[m.nivel].costo * f.costo * factorEdad(o, m) * factorCompras(p, e).valor;
  return redondear(importadoUSD(p, e.pais, usd) * factorImportacion(e, f, o.recargoImportacion));
}

/** Lo que cuesta arreglar o cambiar un aparato en garantía. */
export function costoReparacion(p: EstadoPartida, e: Empresa, m: ModeloHardware): Centavos {
  return redondear(importadoUSD(p, e.pais, datosLinea(e, m.lineaId).reparacionUSD * NIVELES[m.nivel].costo));
}

export function costoDesarrollo(p: EstadoPartida, e: Empresa, lineaId: string, nivel: number): Centavos {
  return redondear(desdeUSD(p, e.pais, datosLinea(e, lineaId).desarrolloUSD * NIVELES[nivel].desarrollo, 'software'));
}

export function costoCertificacion(p: EstadoPartida, e: Empresa, lineaId: string): Centavos {
  return redondear(desdeUSD(p, e.pais, datosLinea(e, lineaId).certificacionUSD, 'servicios'));
}

/** Qué tan bueno es un modelo (0–100): sus prestaciones, la ingeniería, la fábrica y lo que dicen de tu marca. */
export function calidadModelo(e: Empresa, m: ModeloHardware): number {
  const o = op(e);
  const fab = m.fabrica === 'propia' ? -2 : m.fabrica === 'local' ? 1 : 0;
  return limitar(56 + NIVELES[m.nivel].calidad + m.ingenieria + fab + (o.reputacion - 55) / 6, 15, 98);
}

/**
 * Lo nuevo que es un modelo frente a lo que hay en el mercado: la competencia lanza cosas nuevas todo el tiempo,
 * así que un modelo recién salido rinde más que el promedio, y uno viejo, menos (la mitad cada "vida" de la línea).
 */
export function frescura(e: Empresa, m: ModeloHardware): number {
  const vida = datosLinea(e, m.lineaId).vidaSemanas;
  return limitar(Math.pow(2, 0.5 - m.semanasEnVenta / vida), 0.2, 1.4);
}

/** Si hay un modelo más nuevo de la misma línea a la venta, este vende mucho menos (la gente quiere el nuevo). */
export function canibalizado(o: EstadoHardware, m: ModeloHardware): boolean {
  return o.modelos.some((x) => x !== m && x.lineaId === m.lineaId && x.estado === 'venta' && x.generacion > m.generacion && x.stock.unidades > 0);
}

/** Fallas: las de la línea, las prestaciones, la fábrica y si calidad llega a revisar todo. */
export function tasaFalla(p: EstadoPartida, e: Empresa, m: ModeloHardware): number {
  const o = op(e);
  const D = datosHardware(e);
  const l = datosLinea(e, m.lineaId);
  const cap = (capacidadArea(p, e, 'calidad', bonusCargo(e, 'cto')).valor + 0.3) * D.unidadesPorCalidad;
  const cobertura = limitar(cap / Math.max(1, o.semana.unidades), 0, 1);
  return l.falla * NIVELES[m.nivel].falla * datosFabrica(e, m.fabrica).falla * (1.35 - 0.35 * cobertura) * (1 - bonusCargo(e, 'cto') * 0.5);
}

// ---------------- Calendario ----------------

/** Ventas de la línea según la semana del año: vuelta a clases y fiestas. El promedio del año da 1. */
export function estacionalidad(e: Empresa, l: DatosLineaHardware, sda: number): number {
  const fiestas = sda >= 46 && sda <= 51;
  if (l.temporada === 'fiestas') return fiestas ? 2.8 : 0.765;
  const clases = e.pais === 'AR' ? sda >= 5 && sda <= 10 : sda >= 30 && sda <= 35;
  return clases ? 1.8 : fiestas ? 1.4 : 0.834;
}

/** Unidades que se esperan vender de un modelo entre dos semanas (con las temporadas). */
export function esperadas(e: Empresa, m: ModeloHardware, desde: number, semanas: number, ahora: number): number {
  const l = datosLinea(e, m.lineaId);
  const base = m.ritmo / Math.max(0.3, estacionalidad(e, l, sdaDe(ahora)));
  let total = 0;
  for (let k = 0; k < semanas; k++) total += base * estacionalidad(e, l, sdaDe(desde + k));
  return total;
}

// ---------------- Stock y órdenes ----------------

function agregarStock(m: ModeloHardware, unidades: number, costo: Centavos): void {
  const antes = m.stock.unidades;
  m.stock.unidades += unidades;
  m.stock.valor += unidades * costo;
  m.edadStock = m.stock.unidades > 0 ? (m.edadStock * antes) / m.stock.unidades : 0;
}

function sacarStock(m: ModeloHardware, unidades: number): Centavos {
  if (unidades <= 0 || m.stock.unidades <= 0) return 0;
  const u = Math.min(unidades, m.stock.unidades);
  const costo = u === m.stock.unidades ? m.stock.valor : redondear((m.stock.valor * u) / m.stock.unidades);
  m.stock.unidades -= u;
  m.stock.valor -= costo;
  if (m.stock.unidades === 0) m.edadStock = 0;
  return costo;
}

export function costoMedio(m: ModeloHardware): Centavos {
  return m.stock.unidades > 0 ? redondear(m.stock.valor / m.stock.unidades) : 0;
}

export function enCamino(o: EstadoHardware, id: string): number {
  return o.ordenes.filter((x) => x.modeloId === id).reduce((s, x) => s + x.unidades, 0);
}

/** Computadoras que arma el taller por semana. */
export function capacidadTaller(p: EstadoPartida, e: Empresa): number {
  const D = datosHardware(e);
  if (!e.equipo.areas.some((a) => a.id === 'armado')) return 0;
  // Si no hay nada que diseñar, la gente de ingeniería (o el fundador, si diseña) da una mano en el taller.
  const libres = op(e).modelos.some((m) => m.estado === 'diseno') ? 0 : Math.min(2, capacidadArea(p, e, 'ingenieria').valor) * 0.7;
  return (capacidadArea(p, e, 'armado', bonusCargo(e, 'operaciones')).valor + libres) * D.unidadesPorTecnico;
}

/** Semanas hasta tener en el depósito lo que se encarga hoy (en el taller, según lo que ya tiene para armar). */
export function semanasEntrega(p: EstadoPartida, e: Empresa, fabricaId: string, unidades: number): number {
  const o = op(e);
  const f = datosFabrica(e, fabricaId);
  const escasez = o.semanasEscasez > 0 ? 4 : 0;
  const ops = bonusCargo(e, 'operaciones') > 0.15 ? -1 : 0;
  if (fabricaId !== 'propia') return Math.max(1, f.semanas + escasez + ops);
  const cap = capacidadTaller(p, e);
  if (cap <= 0) return Infinity;
  const cola = o.ordenes.filter((x) => x.fabrica === 'propia').reduce((s, x) => s + x.unidades, 0);
  return f.semanas + escasez + Math.ceil((cola + unidades) / cap);
}

/** Lo que se puede poner en mercadería sin quedarse sin caja: lo que hay, menos lo que se debe (con el resto de las órdenes) y un mes de gastos. */
export function disponibleParaStock(e: Empresa): Centavos {
  const o = op(e);
  const sal = e.libro.saldos;
  const aPagar = Math.max(0, -(sal.cuentasPorPagar + sal.sueldosAPagar + sal.cargasAPagar + sal.aguinaldoAPagar + sal.impuestosAPagar + sal.ivaAPagar));
  const restos = o.ordenes.reduce((s, x) => s + x.unidades * x.costoUnitario - x.adelanto, 0);
  const meses = e.historial.slice(-3);
  const gasto = meses.length ? estadoResultados(sumarMovimientos(meses)).gastosOperativos / meses.length : 0;
  return redondear(Math.max(0, sal.caja - aPagar - restos - gasto));
}

function encargar(p: EstadoPartida, e: Empresa, m: ModeloHardware, unidades: number, alCierre = false): OrdenHardware | null {
  const o = op(e);
  unidades = Math.max(0, Math.round(unidades));
  if (unidades <= 0) return null;
  const f = datosFabrica(e, m.fabrica);
  const costoUnitario = costoUnidad(p, e, m);
  const adelanto = redondear(unidades * costoUnitario * f.adelanto);
  const l = datosLinea(e, m.lineaId);
  const semanas = semanasEntrega(p, e, m.fabrica, unidades);
  if (!Number.isFinite(semanas)) return null;
  if (adelanto > 0) gastar(p, e, 'inventario', adelanto, `${f.id === 'propia' ? 'Piezas para armar' : `Adelanto a ${f.nombre.toLowerCase()}:`} ${formatoNumero(unidades)} ${l.corto} (${m.nombre})`, { iva: true });
  const orden: OrdenHardware = { id: nuevoId(p, 'oh'), modeloId: m.id, fabrica: m.fabrica, unidades, costoUnitario, adelanto, semanaLlegada: p.semana + semanas + (alCierre ? 1 : 0) };
  o.ordenes.push(orden);
  return orden;
}

function recibir(p: EstadoPartida, e: Empresa, o: EstadoHardware, ord: OrdenHardware): Suceso[] {
  const m = o.modelos.find((x) => x.id === ord.modeloId);
  if (!m) return [];
  const f = datosFabrica(e, ord.fabrica);
  const resto = ord.unidades * ord.costoUnitario - ord.adelanto;
  if (resto > 0) gastar(p, e, 'inventario', resto, `Llegaron ${formatoNumero(ord.unidades)} ${datosLinea(e, m.lineaId).corto} (${m.nombre}) de ${f.nombre.toLowerCase()}${f.plazoSemanas > 0 ? ` (el resto, a ${f.plazoSemanas * 7} días)` : ''}`, { iva: true, plazoSemanas: f.plazoSemanas });
  agregarStock(m, ord.unidades, ord.costoUnitario);
  const s: Suceso[] = [];
  if (m.estado === 'listo') {
    m.estado = 'venta';
    m.semanaLanzamiento = p.semana;
    m.semanasEnVenta = 0;
    m.preventaAbierta = false;
    s.push({ tipo: 'empresa', titulo: `Salió a la venta: ${m.nombre}`, texto: `Llegó el primer lote (${formatoNumero(ord.unidades)} unidades)${m.preventa > 0 ? ` y se entregan primero las ${formatoNumero(m.preventa)} de la preventa` : ''}. Ahora hay que hacerlo conocer: marketing, reseñas y, si te aceptan, las cadenas.`, frena: true });
  }
  // Primero se entrega la preventa: ya está cobrada.
  if (m.preventa > 0) {
    const u = Math.min(m.preventa, m.stock.unidades);
    const valor = m.preventa === u ? m.preventaValor : redondear((m.preventaValor * u) / m.preventa);
    devengarDiferido(p, e, valor, `Entrega de la preventa: ${formatoNumero(u)} ${m.nombre}`);
    const costo = sacarStock(m, u);
    if (costo > 0) mover(e.libro, p.semana, `Costo de lo entregado en la preventa (${m.nombre})`, 'costoVentas', 'inventario', costo);
    garantia(p, e, m, u);
    m.preventa -= u;
    m.preventaValor -= valor;
    m.vendidas += u;
    o.parque += u;
    o.mesActual.unidades += u;
    o.mesActual.ventas += valor;
    o.mesActual.costo += costo;
    if (e.primeraVenta === null) e.primeraVenta = p.semana;
  }
  return s;
}

/** La garantía de lo que se vende: se calcula cuánto va a costar arreglar lo que falle y se reserva ya. */
function garantia(p: EstadoPartida, e: Empresa, m: ModeloHardware, unidades: number): void {
  const o = op(e);
  const tasa = tasaFalla(p, e, m);
  const fallas = unidades * tasa;
  const costo = redondear(fallas * costoReparacion(p, e, m));
  if (costo > 0) gastar(p, e, 'costoVentas', costo, `Garantías de ${m.nombre} (${formatoNumero(fallas, 1)} de cada ${formatoNumero(unidades)} van a fallar)`, { iva: true, plazoSemanas: 6 });
  o.mesActual.garantias += costo;
  o.mesActual.fallas += fallas;
  o.semana.reclamos += fallas;
}

/** Lo que el encargado de compras encargaría hoy de un modelo: lo que se vende mientras se fabrica, más la cobertura. */
export function sugerenciaOrden(p: EstadoPartida, e: Empresa, m: ModeloHardware): { unidades: number; urgente: boolean } {
  const o = op(e);
  const f = datosFabrica(e, m.fabrica);
  const lead = semanasEntrega(p, e, m.fabrica, f.minimo);
  if (!Number.isFinite(lead)) return { unidades: 0, urgente: false };
  const hay = m.stock.unidades + enCamino(o, m.id) - m.preventa;
  const punto = esperadas(e, m, p.semana + 1, lead + 2, p.semana);
  const objetivo = esperadas(e, m, p.semana + 1, lead + o.cobertura, p.semana);
  if (hay >= punto && !(m.estado === 'listo' && enCamino(o, m.id) === 0)) return { unidades: 0, urgente: false };
  // (el taller propio arma de a poco: se compran piezas para lo que arma en unas tres semanas, no más)
  const tope = m.fabrica === 'propia' ? Math.round(capacidadTaller(p, e) * 3) - enCamino(o, m.id) : Infinity;
  if (tope < f.minimo) return { unidades: 0, urgente: false };
  return { unidades: Math.min(tope, Math.max(f.minimo, Math.round(objetivo - hay))), urgente: m.stock.unidades < esperadas(e, m, p.semana + 1, 2, p.semana) };
}

// ---------------- Creación ----------------

function nombreModelo(l: DatosLineaHardware, generacion: number): string {
  const base = { escritorio: 'Escritorio', gamer: 'Gamer', notebook: 'Notebook', auriculares: 'Auriculares', parlante: 'Parlante', reloj: 'Reloj' }[l.id] ?? l.nombre;
  return `${base} ${generacion}`;
}

function nuevoModelo(p: EstadoPartida, e: Empresa, o: EstadoHardware, lineaId: string, nivel: number): ModeloHardware {
  const l = datosLinea(e, lineaId);
  const generacion = o.modelos.filter((x) => x.lineaId === lineaId).length + 1;
  const fabricas = fabricasPara(e, lineaId);
  const anterior = [...o.modelos].reverse().find((x) => x.lineaId === lineaId);
  const fabrica = anterior?.fabrica ?? (fabricas.find((f) => f.id === 'propia') ?? fabricas.find((f) => f.id === (esElectronica(e) ? 'asia' : 'local')) ?? fabricas[0]).id;
  const desarrollo = costoDesarrollo(p, e, lineaId, nivel);
  // Lo que ya sabe hacer la empresa: cada generación de la misma línea sale un poco mejor y más rápido.
  const experiencia = Math.min(3, generacion - 1);
  return {
    id: nuevoId(p, 'mh'),
    lineaId,
    nombre: nombreModelo(l, generacion),
    generacion,
    nivel,
    estado: 'diseno',
    progreso: 0,
    esfuerzo: l.esfuerzoDiseno * NIVELES[nivel].esfuerzo * (1 - experiencia * 0.12),
    desarrolloPendiente: redondear(desarrollo * 0.7),
    ingenieria: 0,
    semanasRestantes: 0,
    intentos: 0,
    fabrica,
    indiceBase: o.indiceComponentes,
    precioRelativo: 1,
    precio: 0,
    stock: { unidades: 0, valor: 0 },
    edadStock: 0,
    semanasEnVenta: 0,
    semanaLanzamiento: null,
    vendidas: 0,
    ritmo: 0,
    perdidas: 0,
    preventaAbierta: false,
    preventa: 0,
    preventaValor: 0,
    reponer: true,
  };
}

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoHardware {
  const D = datosHardware(e);
  const escala = D.escalaPais[e.pais];
  e.mercados.push(crearMercado(p, az, `${D.nombre} en ${datosPais(e.pais).nombre}`, D.nombresCompetidores, 5, D.calidadCompetidores, 0, (D.mercadoUSD / 100_000_000) * escala, opc.ciudadId));
  const o: EstadoHardware = {
    tipo: 'hardware',
    modelos: [],
    ordenes: [],
    indiceComponentes: 1,
    recargoImportacion: 0,
    cadenas: 'no',
    semanasCadenas: 0,
    empresas: e.cliente === 'empresas',
    garantiaExtendida: e.modelo === 'servicio',
    suscripcion: { estado: 'no', semanasRestantes: 0, cuota: D.suscripcion ? desdeUSD(p, e.pais, D.suscripcion.cuotaUSD, 'software') : 0, suscriptores: 0 },
    parque: 0,
    reputacion: limitar(50 + (p.fundador.reputacion - 50) * 0.2 + (p.fundador.conocimiento.hardware - 30) / 8, 35, 65),
    cobertura: 8,
    competenciaExtra: 1,
    semanasCompetencia: 0,
    semanasEscasez: 0,
    viral: { modeloId: '', semanas: 0 },
    semana: { unidades: 0, perdidas: 0, ventas: 0, reclamos: 0 },
    mesActual: mesVacio(),
    meses: [],
    siguienteNumero: 1,
  };
  e.operacion = o;
  const nivel = e.segmento === 'barato' ? 0 : e.segmento === 'premium' ? 2 : 1;
  const linea = D.tipo === 'electronica' ? 'auriculares' : e.segmento === 'premium' ? 'gamer' : 'escritorio';
  const m = nuevoModelo(p, e, o, linea, nivel);
  // Un aparato electrónico se lanza en preventa: los primeros compradores financian los moldes.
  if (D.tipo === 'electronica') m.preventaAbierta = true;
  o.modelos.push(m);
  if (D.suscripcion && e.modelo === 'suscripcion') o.suscripcion = { ...o.suscripcion, estado: 'armando', semanasRestantes: D.suscripcion.semanas };
  return o;
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const D = datosHardware(e);
  const o = op(e);
  comprarBien(p, e, D.tipo === 'electronica' ? 'Laboratorio de pruebas, impresora 3D y herramientas' : 'Banco de pruebas, herramientas y computadoras', redondear(desdeUSD(p, e.pais, D.inversionInicialUSD * 0.6, 'software')), 36, { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.inversionInicialUSD * 0.4, 'software')), 'Tienda online, marca y fotos', { iva: true });
  for (const m of o.modelos) {
    const total = costoDesarrollo(p, e, m.lineaId, m.nivel);
    gastar(p, e, 'investigacion', total - m.desarrolloPendiente, `Diseño de ${m.nombre}: primeros prototipos`, { iva: true });
  }
  if (o.suscripcion.estado === 'armando' && D.suscripcion) gastar(p, e, 'investigacion', redondear(desdeUSD(p, e.pais, D.suscripcion.costoUSD * 0.5, 'software')), 'La app con funciones pagas (primera parte)', { iva: true });
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const D = datosHardware(e);
  const moneda = monedaDe(e.pais);
  const sda = fechaDe(p).semanaDelAnio;
  const elasticidad = D.elasticidad[e.segmento];
  o.semana = { unidades: 0, perdidas: 0, ventas: 0, reclamos: 0 };

  // 1) Componentes: bajan todos los meses; con escasez, suben.
  if (o.semanasEscasez > 0) {
    o.indiceComponentes *= 1.006;
    o.semanasEscasez--;
  } else o.indiceComponentes *= 1 - D.caidaComponentesMes / SEMANAS_MES;
  if (o.semanasCompetencia > 0 && --o.semanasCompetencia === 0) o.competenciaExtra = 1;
  if (o.viral.semanas > 0) o.viral.semanas--;

  // 2) Diseño: las horas de ingeniería (y de software, en electrónica) van al primer modelo en diseño.
  let horas = capacidadArea(p, e, 'ingenieria', bonusCargo(e, 'cto')).valor;
  if (e.equipo.areas.some((a) => a.id === 'software')) horas += capacidadArea(p, e, 'software').valor * 0.4;
  for (const m of o.modelos) {
    if (m.estado !== 'diseno' || horas <= 0.0001) continue;
    const usado = Math.min(m.esfuerzo - m.progreso, horas);
    m.progreso += usado;
    horas -= usado;
    if (m.progreso >= m.esfuerzo - 1e-9) {
      const l = datosLinea(e, m.lineaId);
      // Sin plata para los moldes y la certificación, el diseño terminado espera.
      const falta = m.desarrolloPendiente + costoCertificacion(p, e, m.lineaId);
      if (e.libro.saldos.caja < falta) {
        if (!m.avisoCaja) {
          m.avisoCaja = true;
          sucesos.push({ tipo: 'alerta', titulo: `${m.nombre} está diseñado, pero no hay plata para los moldes`, texto: `Para los moldes y la certificación hacen falta ${formatoMoneda(falta, moneda)}. Hasta que entre esa plata (ventas, un socio, un préstamo, una preventa), queda esperando.`, frena: true });
        }
        continue;
      }
      m.avisoCaja = false;
      if (m.desarrolloPendiente > 0) gastar(p, e, 'investigacion', m.desarrolloPendiente, `Moldes, herramientas y prototipos finales de ${m.nombre}`, { iva: true, plazoSemanas: 4 });
      m.desarrolloPendiente = 0;
      // Lo bien hecho que quedó: la ingeniería que tuvo detrás y el director de ingeniería.
      m.ingenieria = limitar(bonusCargo(e, 'cto') * 15 + (p.fundador.conocimiento.hardware - 40) / 12 + Math.min(3, m.generacion - 1), -4, 10);
      m.estado = 'certificacion';
      m.intentos = 1;
      m.semanasRestantes = Math.max(2, Math.round(l.semanasCertificacion * (1 + (PAISES[e.pais].riesgos.burocracia - 1) * 0.4) * (1 - bonusCargo(e, 'cto') * 0.4)));
      gastar(p, e, 'gastosGenerales', costoCertificacion(p, e, m.lineaId), `Ensayos y certificación de ${m.nombre}`, { iva: true, plazoSemanas: 2 });
      sucesos.push({ tipo: 'empresa', titulo: `Terminaste el diseño: ${m.nombre}`, texto: `Ahora va a ensayos y certificación (unas ${m.semanasRestantes} semanas). Si la aprueban, queda listo para fabricar.`, frena: false });
    }
  }

  // 3) Certificación.
  for (const m of o.modelos) {
    if (m.estado !== 'certificacion' || --m.semanasRestantes > 0) continue;
    const rechazo = limitar(0.22 - 0.12 * Math.min(1, capacidadArea(p, e, 'calidad').valor) - bonusCargo(e, 'cto') * 0.2 - (m.intentos - 1) * 0.08, 0.04, 0.3);
    if (sucede(az, rechazo)) {
      m.intentos++;
      m.semanasRestantes = 6;
      gastar(p, e, 'gastosGenerales', redondear(costoCertificacion(p, e, m.lineaId) * 0.4), `Nuevos ensayos de ${m.nombre}`, { iva: true, plazoSemanas: 2 });
      sucesos.push({ tipo: 'alerta', titulo: `Rechazaron la certificación de ${m.nombre}`, texto: 'El laboratorio encontró un problema (interferencias, temperatura, una batería). Hay que corregir y volver a ensayar: unas 6 semanas más. Con gente de calidad pasa menos.', frena: true });
      continue;
    }
    m.estado = 'listo';
    sucesos.push({ tipo: 'empresa', titulo: `Certificado: ${m.nombre}`, texto: m.reponer ? `Ya se puede fabricar. El encargado de compras hace la primera orden a ${datosFabrica(e, m.fabrica).nombre.toLowerCase()}.` : 'Ya se puede fabricar: encargá el primer lote.', frena: false });
  }

  // 4) Suscripción en armado.
  if (o.suscripcion.estado === 'armando' && D.suscripcion) {
    const sw = e.equipo.areas.some((a) => a.id === 'software') ? capacidadArea(p, e, 'software').valor : 0;
    if (sw >= 0.5) o.suscripcion.semanasRestantes--;
    if (o.suscripcion.semanasRestantes <= 0) {
      o.suscripcion.estado = 'si';
      gastar(p, e, 'investigacion', redondear(desdeUSD(p, e.pais, D.suscripcion.costoUSD * 0.5, 'software')), 'La app con funciones pagas (terminación)', { iva: true, plazoSemanas: 4 });
      sucesos.push({ tipo: 'empresa', titulo: 'Ya funcionan las funciones pagas de la app', texto: 'Los que tienen tus aparatos pueden suscribirse. Cuantos más aparatos vendas, más suscriptores.', frena: false });
    }
  }

  // 5) Órdenes que llegan.
  const llegan = o.ordenes.filter((x) => x.semanaLlegada <= p.semana + 1);
  for (const ord of llegan) sucesos.push(...recibir(p, e, o, ord));
  o.ordenes = o.ordenes.filter((x) => x.semanaLlegada > p.semana + 1);

  // 6) Cadenas: la negociación.
  if (o.cadenas === 'negociando' && --o.semanasCadenas <= 0) {
    const ven = enVenta(o);
    const cal = ven.length > 0 ? Math.max(...ven.map((m) => calidadModelo(e, m))) : 0;
    const k = e.marketing.conocimiento;
    if (ven.length > 0 && cal >= D.cadenas.calidadMinima && (k >= D.cadenas.conocimientoMinimo || o.reputacion >= 65)) {
      o.cadenas = 'si';
      sucesos.push({ tipo: 'empresa', titulo: 'Las cadenas aceptaron tus productos', texto: `Vas a estar en las góndolas de todo el país. Se quedan con ${formatoPorcentaje(margenCadenas(e), 0)} del precio y pagan a ${D.cadenas.plazoSemanas * 7} días: vas a vender mucho más, pero necesitás más stock y más caja.`, frena: true });
    } else {
      o.cadenas = 'no';
      const porque = ven.length === 0 ? 'todavía no tenés nada a la venta' : cal < D.cadenas.calidadMinima ? 'les parece que tus productos no están a la altura' : 'nadie conoce tu marca todavía';
      sucesos.push({ tipo: 'alerta', titulo: 'Las cadenas te dijeron que no', texto: `Por ahora no: ${porque}. Podés volver a intentarlo más adelante.`, frena: true });
    }
  }

  // 7) Marketing: los contactos de los canales arman la marca.
  const pob = datosPais(e.pais).poblacion * 0.7 * Math.min(1, D.escalaPais[e.pais] * 8);
  let alcanceMarca = 0;
  for (const c of D.canales) {
    const ef = efectoCanal(p, e, c, pob / 52, 1);
    alcanceMarca += (ef.contactos / Math.max(1, pob / 52)) * c.construyeMarca * RECUERDO;
  }
  // Lo que se ve en las góndolas y lo que la gente cuenta también hace conocida a la marca.
  const enGondola = o.cadenas === 'si' ? D.cadenas.alcance * 0.0012 : 0;
  const bocaEnBoca = (o.parque / Math.max(1, pob)) * Math.max(0, (o.reputacion - 45) / 40) * 0.03;
  actualizarConocimiento(e, alcanceMarca + enGondola + bocaEnBoca, 0.016);

  // 8) Demanda de cada línea, repartida entre tus modelos y la competencia.
  // (aunque no te conozcan, algunos te encuentran buscando en los marketplaces y en las comparativas)
  const k = e.marketing.conocimiento + DESCUBRIMIENTO * (1 - e.marketing.conocimiento);
  const comercialesCap = capacidadArea(p, e, 'comerciales', bonusCargo(e, 'comercial')).valor;
  const cadenasActivas = o.cadenas === 'si';
  // Sin nadie que atienda a las cadenas, te esconden en la góndola.
  const alcanceCadenas = cadenasActivas ? D.cadenas.alcance * (comercialesCap >= 0.5 ? 1 : 0.5) : 0;
  const alcance = Math.min(1, k + alcanceCadenas * (1 - k));
  const fraccionOnline = alcance > 0 ? k / alcance : 1;
  const m0 = e.mercados[0];
  let atrComp = D.pesoGigantes;
  for (const c of competidoresActivos(m0)) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
  atrComp *= o.competenciaExtra;
  // Cuando les sacás mercado, las marcas grandes reaccionan (bajan precios, pagan más góndola, copian).
  atrComp *= 1 + REACCION_GIGANTES * (m0.participacion ?? 0);
  const econ = efectoEconomia(p.mundo.paises[e.pais], D.sensibilidad.economia) * mercadoEpoca(p, e.rubro);
  const resenas = 3 + o.reputacion / 50;
  const nuevos: { m: ModeloHardware; demanda: number; preventa: boolean; estimada: number }[] = [];
  const espera = o.modelos.some((m) => m.preventaAbierta && m.estado !== 'venta') ? esperaModelos(p, e) : {};
  for (const l of D.lineas) {
    const mercadoSemana = (l.mercadoAnualUS * D.escalaPais[e.pais] * estacionalidad(e, l, sda) * econ) / 52;
    const propios = o.modelos.filter((m) => m.lineaId === l.id && (m.estado === 'venta' || m.estado === 'listo' || (m.preventaAbierta && m.estado !== 'discontinuado')));
    if (propios.length === 0) continue;
    // (de lo que está en preventa se estima también cuánto se vendería ya lanzado, al precio lleno: es lo que mira compras)
    const lanzado: number[] = [];
    const atrs = propios.map((m) => {
      m.precio = redondear(precioReferencia(p, e, m) * m.precioRelativo);
      const preventa = m.estado !== 'venta' && m.preventaAbierta;
      const precioRel = m.precioRelativo * (preventa ? 1 - D.preventa.descuento : 1);
      let a = atractivo({ calidad: calidadModelo(e, m), precioRelativo: precioRel, conocimiento: preventa ? k : alcance, resenas }, elasticidad);
      a *= preventa ? 1.4 * interesPreventa(e, espera[m.id] ?? null) : frescura(e, m);
      if (canibalizado(o, m)) a *= 0.3;
      if (o.viral.semanas > 0 && o.viral.modeloId === m.id) a *= 3;
      lanzado.push(preventa ? atractivo({ calidad: calidadModelo(e, m), precioRelativo: m.precioRelativo, conocimiento: alcance, resenas }, elasticidad) : a);
      return a;
    });
    const total = atrs.reduce((s, x) => s + x, 0) + atrComp;
    propios.forEach((m, i) => nuevos.push({ m, demanda: (mercadoSemana * atrs[i]) / total, preventa: m.estado !== 'venta' && m.preventaAbierta, estimada: (mercadoSemana * lanzado[i]) / (total - atrs[i] + lanzado[i]) }));
  }

  // 9) Ventas: con lo que hay en el depósito. Lo que falta se pierde (la gente compra otra marca).
  const comision = D.comisionCobro;
  const envio = redondear(importadoUSD(p, e.pais, D.envioUSD) / PAISES[e.pais].recargoImportados);
  const margenCad = margenCadenas(e);
  let envios = 0;
  for (const { m, demanda, preventa, estimada } of nuevos) {
    const pedida = poisson(az, demanda);
    if (preventa) {
      // Preventa: se cobra ahora y se entrega cuando llegue el primer lote.
      // (la gente que espera también muestra cuánto se va a vender cuando salga)
      m.ritmo = m.ritmo * 0.9 + estimada * 0.1;
      if (pedida <= 0) continue;
      const precio = redondear(m.precio * (1 - D.preventa.descuento));
      vender(p, e, pedida * precio, `Preventa de ${m.nombre}: ${formatoNumero(pedida)} unidades`, { diferido: true, comision });
      m.preventa += pedida;
      m.preventaValor += pedida * precio;
      o.mesActual.preventa += pedida * precio;
      envios += pedida;
      continue;
    }
    if (m.estado === 'listo') {
      m.ritmo = m.ritmo * 0.85 + demanda * 0.15;
      continue;
    }
    const vende = Math.min(pedida, m.stock.unidades);
    const perdidas = pedida - vende;
    m.ritmo = m.ritmo * 0.85 + pedida * 0.15;
    m.perdidas += perdidas;
    o.semana.perdidas += perdidas;
    o.mesActual.perdidas += perdidas;
    if (vende <= 0) continue;
    const online = Math.round(vende * fraccionOnline);
    const cadenas = vende - online;
    const devueltas = Math.round(cadenas * D.cadenas.devoluciones);
    const ingresoOnline = online * m.precio;
    const ingresoCadenas = redondear((cadenas - devueltas) * m.precio * (1 - margenCad));
    if (ingresoOnline > 0) vender(p, e, ingresoOnline, `Ventas online: ${formatoNumero(online)} ${m.nombre}`, { comision });
    if (ingresoCadenas > 0) vender(p, e, ingresoCadenas, `Ventas a las cadenas: ${formatoNumero(cadenas - devueltas)} ${m.nombre}`, { plazoSemanas: D.cadenas.plazoSemanas, origen: 'cadenas' });
    const salen = vende - devueltas;
    const costo = sacarStock(m, salen);
    if (costo > 0) mover(e.libro, p.semana, `Costo de lo vendido (${m.nombre})`, 'costoVentas', 'inventario', costo);
    garantia(p, e, m, salen);
    if (o.garantiaExtendida && D.garantiaExtendida) {
      const g = D.garantiaExtendida;
      const monto = redondear(salen * g.toman * m.precio * g.precio);
      if (monto > 0) {
        vender(p, e, monto, `Garantías extendidas vendidas (${m.nombre})`, { comision });
        gastar(p, e, 'costoVentas', redondear(monto * g.costo), 'Reparaciones de las garantías extendidas (lo que se calcula que van a costar)', { iva: true, plazoSemanas: 8 });
        o.mesActual.ventas += monto;
      }
    }
    envios += online;
    m.vendidas += salen;
    o.parque += salen;
    o.semana.unidades += salen;
    o.semana.ventas += ingresoOnline + ingresoCadenas;
    o.mesActual.unidades += salen;
    o.mesActual.unidadesCadenas += cadenas - devueltas;
    o.mesActual.ventas += ingresoOnline + ingresoCadenas;
    o.mesActual.costo += costo;
  }
  if (envios > 0) gastar(p, e, 'costoVentas', envios * envio, `Envíos y empaque (${formatoNumero(envios)} unidades)`, { iva: true, plazoSemanas: 2 });

  // 10) Empresas, escuelas y gobierno (computadoras): los comerciales consiguen pedidos del modelo más barato.
  if (o.empresas && D.empresas) {
    const de = D.empresas;
    const ven = enVenta(o).filter((m) => m.stock.unidades > 0 && !canibalizado(o, m)).sort((a, b) => a.precio - b.precio);
    const m = ven[0];
    if (m) {
      const cal = calidadModelo(e, m);
      const media = comercialesCap * de.unidadesPorComercial * econ * Math.exp((cal - 60) / 30) * Math.pow(m.precioRelativo, D.elasticidad[e.segmento]) * Math.min(1, 0.3 + o.reputacion / 100);
      const u = Math.min(m.stock.unidades, poisson(az, media));
      if (u > 0) {
        const gobierno = e.pais === 'AR' ? Math.round(u * 0.3) : 0;
        const precio = redondear(m.precio * (1 - de.descuento));
        if (u - gobierno > 0) vender(p, e, (u - gobierno) * precio, `Pedido de empresas y escuelas: ${formatoNumero(u - gobierno)} ${m.nombre}`, { plazoSemanas: de.plazoSemanas, origen: 'empresas' });
        if (gobierno > 0) vender(p, e, gobierno * precio, `Licitación del gobierno: ${formatoNumero(gobierno)} ${m.nombre}`, { plazoSemanas: de.plazoGobiernoAR, origen: 'gobierno' });
        const costo = sacarStock(m, u);
        if (costo > 0) mover(e.libro, p.semana, `Costo de lo vendido a empresas (${m.nombre})`, 'costoVentas', 'inventario', costo);
        garantia(p, e, m, u);
        m.vendidas += u;
        o.parque += u;
        o.semana.unidades += u;
        o.semana.ventas += u * precio;
        o.mesActual.unidades += u;
        o.mesActual.unidadesEmpresas += u;
        o.mesActual.ventas += u * precio;
        o.mesActual.costo += costo;
      }
    }
  }

  // 11) Edad del stock y de los modelos; una preventa que se estira enoja a los que pagaron.
  for (const m of o.modelos) {
    if (m.stock.unidades > 0) m.edadStock++;
    if (m.estado === 'venta') m.semanasEnVenta++;
    if (m.preventa > 0 && m.estado !== 'venta' && m.semanaPreventa != null && p.semana - m.semanaPreventa > 30) o.reputacion = limitar(o.reputacion - 0.15, 0, 100);
    if (m.preventa > 0 && m.semanaPreventa == null) m.semanaPreventa = p.semana;
  }

  // 12) Reseñas: fallas, soporte y lo bueno que es lo que vendés.
  const D2 = datosHardware(e);
  const capSoporte = (capacidadArea(p, e, 'soporte').valor + 0.3) * D2.reclamosPorSoporte;
  const reclamos = o.semana.reclamos * (o.garantiaExtendida ? 1.3 : 1);
  const atiende = reclamos <= 0.01 ? 1 : limitar(capSoporte / reclamos, 0, 1);
  const ven = enVenta(o);
  if (ven.length > 0) {
    const calMedia = ven.reduce((s, m) => s + calidadModelo(e, m) - (o.reputacion - 55) / 6, 0) / ven.length;
    const fallaRel = ven.reduce((s, m) => s + tasaFalla(p, e, m) / datosLinea(e, m.lineaId).falla, 0) / ven.length;
    const objetivo = limitar(55 + (calMedia - 56) * 0.6 - (fallaRel - 1) * 30 - (1 - atiende) * 25 - (o.semana.perdidas > o.semana.unidades ? 3 : 0), 10, 92);
    o.reputacion += (objetivo - o.reputacion) * 0.02;
  }

  // 13) Reposición automática: el encargado de compras encarga lo que hace falta, si alcanza la caja.
  for (const m of o.modelos) {
    if (!m.reponer || (m.estado !== 'venta' && m.estado !== 'listo') || canibalizado(o, m)) continue;
    const s = sugerenciaOrden(p, e, m);
    if (s.unidades <= 0) continue;
    const costo = costoUnidad(p, e, m);
    const f = datosFabrica(e, m.fabrica);
    const puede = disponibleParaStock(e);
    let u = s.unidades;
    if (u * costo * f.adelanto > puede) u = Math.floor(puede / Math.max(1, costo * f.adelanto));
    if (u < f.minimo) {
      if (!m.avisoCaja) {
        m.avisoCaja = true;
        sucesos.push({ tipo: 'alerta', titulo: `No alcanza la caja para encargar ${m.nombre}`, texto: `Haría falta encargar ${formatoNumero(s.unidades)} unidades (el mínimo de ${f.nombre.toLowerCase()} es ${formatoNumero(f.minimo)}) y no alcanza para el adelanto de ${formatoMoneda(redondear(f.minimo * costo * f.adelanto), moneda)}. Sin stock no vendés: poné plata, pedí un préstamo o pasá a una fábrica con mínimos más chicos.`, frena: true });
      }
      continue;
    }
    m.avisoCaja = false;
    encargar(p, e, m, u, true);
  }
  return sucesos;
}

/** Lo que se quedan las cadenas (menos con un buen director comercial). */
export function margenCadenas(e: Empresa): number {
  return datosHardware(e).cadenas.margen * (1 - bonusCargo(e, 'comercial') * 0.3);
}

// ---------------- Cierre de mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const D = datosHardware(e);
  const moneda = monedaDe(e.pais);
  const gente = e.equipo.areas.reduce((s, a) => s + personas(a), 0) + e.equipo.ejecutivos.length;
  gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, D.fijoMesUSD * (1 + gente / 12), 'alquileres')), 'Oficina, depósito y laboratorio', { iva: true });
  // Guardar mercadería cuesta: depósito, seguro y manipuleo.
  const stockValor = o.modelos.reduce((s, m) => s + m.stock.valor, 0);
  if (stockValor > 0) gastar(p, e, 'alquileres', redondear(stockValor * 0.006), 'Depósito y seguro de la mercadería', { iva: true });

  // Lo que hay en el depósito vale lo que se puede sacar vendiéndolo hoy: si es menos que lo que costó, se desvaloriza.
  for (const m of o.modelos) {
    if (m.stock.unidades <= 0) continue;
    const ref = precioReferencia(p, e, m);
    const neto = Math.min(m.precio || ref, ref) * frescura(e, m) * (1 - margenCadenas(e) * 0.5) - redondear(importadoUSD(p, e.pais, D.envioUSD) / PAISES[e.pais].recargoImportados);
    const valeHoy = redondear(Math.max(0, neto) * m.stock.unidades);
    if (valeHoy < m.stock.valor) {
      const baja = m.stock.valor - valeHoy;
      mover(e.libro, p.semana, `Desvalorización del stock de ${m.nombre} (bajó el precio de mercado)`, 'costoVentas', 'inventario', baja);
      m.stock.valor = valeHoy;
      o.mesActual.desvalorizacion += baja;
    }
  }

  // Suscripción: aparatos en uso que pagan las funciones de la app.
  o.parque *= 0.985;
  if (o.suscripcion.estado === 'si' && D.suscripcion) {
    const s = D.suscripcion;
    const ref = desdeUSD(p, e.pais, s.cuotaUSD, 'software');
    const porPrecio = limitar(Math.pow(o.suscripcion.cuota / Math.max(1, ref), -1.5), 0.1, 3);
    const objetivo = o.parque * s.adopcion * porPrecio * limitar(o.reputacion / 60, 0.4, 1.3);
    o.suscripcion.suscriptores = Math.max(0, o.suscripcion.suscriptores * (1 - s.bajaMensual) + (objetivo - o.suscripcion.suscriptores) * 0.25);
    const cuotas = redondear(o.suscripcion.suscriptores * o.suscripcion.cuota);
    if (cuotas > 0) {
      vender(p, e, cuotas, 'Suscripciones de la app', { comision: D.comisionCobro });
      o.mesActual.suscripciones += cuotas;
      o.mesActual.ventas += cuotas;
    }
    gastar(p, e, 'servidores', desdeUSD(p, e.pais, s.mensualUSD + o.parque * 0.02, 'software'), 'Servidores de la app', { iva: false });
  } else if (esElectronica(e) && o.parque > 0) {
    gastar(p, e, 'servidores', desdeUSD(p, e.pais, 300 + o.parque * 0.01, 'software'), 'Servidores de la app', { iva: false });
  }

  o.meses.push(o.mesActual);
  if (o.meses.length > 36) o.meses.shift();
  o.mesActual = mesVacio();

  // Competencia.
  const m0 = e.mercados[0];
  const elasticidad = D.elasticidad[e.segmento];
  const ven = enVenta(o);
  const cal = ven.length > 0 ? ven.reduce((s, m) => s + calidadModelo(e, m), 0) / ven.length : 50;
  const precioRel = ven.length > 0 ? ven.reduce((s, m) => s + m.precioRelativo, 0) / ven.length : 1;
  const unidadesMes = o.meses[o.meses.length - 1]?.unidades ?? 0;
  const mercadoMes = D.lineas.reduce((s, l) => s + l.mercadoAnualUS, 0) * D.escalaPais[e.pais] / 12;
  m0.participacion = unidadesMes / Math.max(1, mercadoMes);
  const comps = competidoresActivos(m0);
  const atrTotal = comps.reduce((s, c) => s + atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad), 0) + D.pesoGigantes;
  for (const c of comps) {
    c.participacion = (atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad) / atrTotal) * (1 - m0.participacion);
    c.ventasSemana = c.participacion * 300;
  }
  const haceUnAnio = e.historial.length >= 12 ? e.historial[e.historial.length - 12].indicadores['participacion'] ?? 0 : 0;
  const escala = D.escalaPais[e.pais];
  sucesos.push(...mesCompetidores(p, m0, { precioRelativo: precioRel, calidad: cal, participacion: m0.participacion, participacionHaceUnAnio: haceUnAnio, ventasSemanaUSDReferencia: (D.mercadoUSD * escala) / 52 / 100_000_000 }, az, D.nombresCompetidores, D.calidadCompetidores, 0, (D.mercadoUSD / 100_000_000) * escala));

  // Aviso: modelo viejo con mucho stock.
  for (const m of ven) {
    if (m.stock.unidades > 0 && m.edadStock > 26 && !m.avisoViejo) {
      m.avisoViejo = true;
      sucesos.push({ tipo: 'alerta', titulo: `El stock de ${m.nombre} se está poniendo viejo`, texto: `Hay ${formatoNumero(m.stock.unidades)} unidades que llevan unos ${formatoNumero(m.edadStock / SEMANAS_MES, 0)} meses en el depósito. Cada mes valen menos: bajale el precio o liquidalo antes de que valga todavía menos. ${formatoMoneda(m.stock.valor, moneda)} parados.`, frena: false });
    }
    if (m.edadStock < 13) m.avisoViejo = false;
  }
  return sucesos;
}

// ---------------- Decisiones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, _az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const D = datosHardware(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const modelo = () => o.modelos.find((m) => m.id === a.modeloId);
  switch (a.tipo) {
    case 'disenar': {
      const lineaId = String(a.lineaId ?? '');
      if (!D.lineas.some((l) => l.id === lineaId)) return { ok: false, mensaje: 'Línea desconocida.' };
      const nivel = Math.round(num('nivel'));
      if (!(nivel >= 0 && nivel <= 2)) return { ok: false, mensaje: 'Elegí las prestaciones.' };
      if (enDesarrollo(o).length >= MAX_DISENOS) return { ok: false, mensaje: `Ya tenés ${MAX_DISENOS} modelos en desarrollo: terminá alguno primero.` };
      const m = nuevoModelo(p, e, o, lineaId, nivel);
      const total = costoDesarrollo(p, e, lineaId, nivel);
      if (e.libro.saldos.caja < total - m.desarrolloPendiente) return { ok: false, mensaje: `Para arrancar el diseño hacen falta ${formatoMoneda(total - m.desarrolloPendiente, moneda)} (los primeros prototipos) y no alcanza la caja.` };
      gastar(p, e, 'investigacion', total - m.desarrolloPendiente, `Diseño de ${m.nombre}: primeros prototipos`, { iva: true });
      o.modelos.push(m);
      return { ok: true, mensaje: `Empezaste a diseñar ${m.nombre} (${NIVELES[nivel].nombre.toLowerCase()}). Lleva unas ${formatoNumero(m.esfuerzo, 0)} semanas de ingeniería; al terminar se pagan los moldes (${formatoMoneda(m.desarrolloPendiente, moneda)}) y sigue la certificación.` };
    }
    case 'cancelarDiseno': {
      const m = modelo();
      if (!m || (m.estado !== 'diseno' && m.estado !== 'certificacion')) return { ok: false, mensaje: 'Ese modelo no está en desarrollo.' };
      if (m.preventa > 0) return { ok: false, mensaje: 'Tiene preventa cobrada: no se puede cancelar sin devolverle la plata a la gente.' };
      o.modelos = o.modelos.filter((x) => x !== m);
      return { ok: true, mensaje: `Cancelaste ${m.nombre}. Lo gastado no se recupera.` };
    }
    case 'precio': {
      const m = modelo();
      const v = num('valor');
      if (!m || !Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      m.precioRelativo = limitar(v, 0.5, 2);
      m.precio = redondear(precioReferencia(p, e, m) * m.precioRelativo);
      return { ok: true, mensaje: `${m.nombre}: ${formatoMoneda(m.precio, moneda)} (${m.precioRelativo >= 1 ? `${formatoPorcentaje(m.precioRelativo - 1, 0)} más caro` : `${formatoPorcentaje(1 - m.precioRelativo, 0)} más barato`} que el mercado). Sigue al mercado cuando bajen los componentes.` };
    }
    case 'fabrica': {
      const m = modelo();
      const id = String(a.valor ?? '');
      if (!m || !fabricasPara(e, m.lineaId).some((f) => f.id === id)) return { ok: false, mensaje: 'Esa fábrica no sirve para este modelo.' };
      m.fabrica = id as ModeloHardware['fabrica'];
      return { ok: true, mensaje: `${m.nombre} se va a hacer en ${datosFabrica(e, id).nombre.toLowerCase()} desde la próxima orden.` };
    }
    case 'encargar': {
      const m = modelo();
      if (!m || (m.estado !== 'listo' && m.estado !== 'venta')) return { ok: false, mensaje: 'Ese modelo todavía no se puede fabricar.' };
      const u = Math.round(num('unidades'));
      const f = datosFabrica(e, m.fabrica);
      if (!(u >= f.minimo)) return { ok: false, mensaje: `${f.nombre} pide al menos ${formatoNumero(f.minimo)} unidades por orden.` };
      if (u > 5_000_000) return { ok: false, mensaje: 'Demasiadas unidades.' };
      const semanas = semanasEntrega(p, e, m.fabrica, u);
      if (!Number.isFinite(semanas)) return { ok: false, mensaje: 'Para armar en tu taller hacen falta técnicos (en Equipo).' };
      const adelanto = redondear(u * costoUnidad(p, e, m) * f.adelanto);
      if (adelanto > e.libro.saldos.caja) return { ok: false, mensaje: `El adelanto es de ${formatoMoneda(adelanto, moneda)} y no alcanza la caja.` };
      encargar(p, e, m, u);
      return { ok: true, mensaje: `Encargaste ${formatoNumero(u)} ${m.nombre}: llegan en unas ${semanas} semanas. Pagaste ${formatoMoneda(adelanto, moneda)} de adelanto${f.adelanto < 1 ? '; el resto, al recibir' : ''}.` };
    }
    case 'reponer': {
      const m = modelo();
      if (!m) return { ok: false, mensaje: 'Modelo desconocido.' };
      m.reponer = a.valor === true;
      return { ok: true, mensaje: m.reponer ? `El encargado de compras repone ${m.nombre} solo.` : `${m.nombre}: encargás vos.` };
    }
    case 'cobertura': {
      const v = num('valor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.cobertura = Math.round(limitar(v, 2, 26));
      return { ok: true, mensaje: `El encargado de compras va a tener unas ${o.cobertura} semanas de ventas además de lo que tarda la fábrica.` };
    }
    case 'preventa': {
      const m = modelo();
      if (!m || m.estado === 'venta' || m.estado === 'discontinuado') return { ok: false, mensaje: 'La preventa es para modelos que todavía no salieron.' };
      m.preventaAbierta = a.valor === true;
      return { ok: true, mensaje: m.preventaAbierta ? `Abriste la preventa de ${m.nombre}: se cobra ahora con ${formatoPorcentaje(D.preventa.descuento, 0)} de descuento y se entrega cuando llegue el primer lote. Si tarda mucho, la gente se enoja.` : `Cerraste la preventa de ${m.nombre}.` };
    }
    case 'liquidar': {
      const m = modelo();
      if (!m || m.stock.unidades <= 0) return { ok: false, mensaje: 'No hay stock para liquidar.' };
      const u = m.stock.unidades;
      const precio = redondear(precioReferencia(p, e, m) * 0.45);
      const costo = sacarStock(m, u);
      vender(p, e, u * precio, `Liquidación de ${formatoNumero(u)} ${m.nombre} a un mayorista`, {});
      if (costo > 0) mover(e.libro, p.semana, `Costo de lo liquidado (${m.nombre})`, 'costoVentas', 'inventario', costo);
      m.reponer = false;
      o.mesActual.ventas += u * precio;
      o.mesActual.costo += costo;
      return { ok: true, mensaje: `Liquidaste ${formatoNumero(u)} unidades de ${m.nombre} a ${formatoMoneda(precio, moneda)} cada una (${formatoMoneda(u * precio, moneda)}). Costaron ${formatoMoneda(costo, moneda)}.` };
    }
    case 'discontinuar': {
      const m = modelo();
      if (!m || m.estado !== 'venta') return { ok: false, mensaje: 'Ese modelo no está a la venta.' };
      if (m.stock.unidades > 0 || enCamino(o, m.id) > 0) return { ok: false, mensaje: 'Todavía tiene stock o una orden en camino: vendelo o liquidalo primero.' };
      m.estado = 'discontinuado';
      m.reponer = false;
      return { ok: true, mensaje: `Dejaste de vender ${m.nombre}.` };
    }
    case 'cadenas': {
      if (a.valor === true) {
        if (o.cadenas !== 'no') return { ok: false, mensaje: 'Ya estás en las cadenas o negociando.' };
        const costo = redondear(desdeUSD(p, e.pais, D.cadenas.acuerdoUSD, 'servicios'));
        if (costo > e.libro.saldos.caja) return { ok: false, mensaje: `Entrar cuesta ${formatoMoneda(costo, moneda)} (exhibidores y promociones) y no alcanza la caja.` };
        gastar(p, e, 'marketing', costo, 'Exhibidores, promociones y alta en las cadenas', { iva: true });
        o.cadenas = 'negociando';
        o.semanasCadenas = D.cadenas.semanasAcuerdo;
        return { ok: true, mensaje: `Empezaste a negociar con las cadenas: unas ${D.cadenas.semanasAcuerdo} semanas. Miran tus productos (calidad ${D.cadenas.calidadMinima} o más) y si te conocen.` };
      }
      o.cadenas = 'no';
      return { ok: true, mensaje: 'Saliste de las cadenas: vendés solo online.' };
    }
    case 'empresas': {
      if (!D.empresas) return { ok: false, mensaje: 'No aplica a tu rubro.' };
      o.empresas = a.valor === true;
      return { ok: true, mensaje: o.empresas ? 'Tus comerciales salen a buscar pedidos de empresas, escuelas y gobierno.' : 'Dejás de venderles a empresas y gobierno.' };
    }
    case 'garantiaExtendida': {
      if (!D.garantiaExtendida) return { ok: false, mensaje: 'No aplica a tu rubro.' };
      o.garantiaExtendida = a.valor === true;
      return { ok: true, mensaje: o.garantiaExtendida ? 'Ofrecés garantía extendida: más ingresos por equipo, pero más reclamos para soporte.' : 'Dejás de ofrecer garantía extendida.' };
    }
    case 'suscripcion': {
      if (!D.suscripcion) return { ok: false, mensaje: 'No aplica a tu rubro.' };
      if (o.suscripcion.estado !== 'no') return { ok: false, mensaje: 'Ya está en marcha.' };
      const costo = redondear(desdeUSD(p, e.pais, D.suscripcion.costoUSD * 0.5, 'software'));
      if (costo > e.libro.saldos.caja) return { ok: false, mensaje: `Arrancar cuesta ${formatoMoneda(costo, moneda)} y no alcanza la caja.` };
      gastar(p, e, 'investigacion', costo, 'La app con funciones pagas (primera parte)', { iva: true });
      o.suscripcion.estado = 'armando';
      o.suscripcion.semanasRestantes = D.suscripcion.semanas;
      return { ok: true, mensaje: `Empezaste a armar las funciones pagas: unas ${D.suscripcion.semanas} semanas si tenés gente de software (sin ellos no avanza).` };
    }
    case 'cuotaSuscripcion': {
      const v = num('valor');
      if (!Number.isFinite(v) || v < 0) return { ok: false, mensaje: 'Valor inválido.' };
      o.suscripcion.cuota = redondear(v);
      return { ok: true, mensaje: `La suscripción cuesta ${formatoMoneda(o.suscripcion.cuota, moneda)} por mes.` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function doce(e: Empresa, n = 12) {
  const ult = e.historial.slice(-n);
  const er = estadoResultados(sumarMovimientos(ult));
  return { er, meses: ult.length };
}

export function sumaMeses(o: EstadoHardware, k: keyof MesHardware, n = 12): number {
  return o.meses.slice(-n).reduce((s, m) => s + m[k], 0);
}

/** Semanas que faltan para que cada modelo en desarrollo llegue al depósito (null si no avanza: no hay ingenieros). */
export function esperaModelos(p: EstadoPartida, e: Empresa): Record<string, number | null> {
  const o = op(e);
  let horas = capacidadArea(p, e, 'ingenieria', bonusCargo(e, 'cto')).valor;
  if (e.equipo.areas.some((a) => a.id === 'software')) horas += capacidadArea(p, e, 'software').valor * 0.4;
  const r: Record<string, number | null> = {};
  let acumulado = 0;
  for (const m of o.modelos) {
    const fab = datosFabrica(e, m.fabrica).semanas;
    if (m.estado === 'diseno') {
      acumulado += m.esfuerzo - m.progreso;
      r[m.id] = horas > 0.05 ? acumulado / horas + datosLinea(e, m.lineaId).semanasCertificacion + fab : null;
    } else if (m.estado === 'certificacion' || m.estado === 'listo') {
      const ord = o.ordenes.filter((x) => x.modeloId === m.id).map((x) => x.semanaLlegada - p.semana);
      const llegada = ord.length > 0 ? Math.max(0, Math.min(...ord)) : fab;
      r[m.id] = m.estado === 'certificacion' ? Math.max(m.semanasRestantes, ord.length > 0 ? llegada : m.semanasRestantes + fab) : llegada;
    }
  }
  return r;
}

/** Lo que falta para el próximo lanzamiento (en semanas), o null si no hay nada en desarrollo. */
export function semanasProximoLanzamiento(p: EstadoPartida, e: Empresa): number | null {
  const v = Object.values(esperaModelos(p, e)).filter((x): x is number => x != null);
  return v.length > 0 ? Math.min(...v) : null;
}

/** Cuánta gente se anima a pagar por adelantado: menos cuanto más lejos está la entrega (más de unos 3 meses, cae rápido). */
export function interesPreventa(e: Empresa, espera: number | null): number {
  return datosHardware(e).preventa.interes * Math.min(1, 14 / Math.max(14, espera ?? 80));
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const { er, meses } = doce(e);
  const tres = doce(e, 3).er;
  const margen = tres.ventas > 0 ? (tres.ventas - tres.costoDirecto) / tres.ventas : 0;
  const ven = enVenta(o);
  const stockU = o.modelos.reduce((s, m) => s + m.stock.unidades, 0);
  const stockV = o.modelos.reduce((s, m) => s + m.stock.valor, 0);
  const ritmo = ven.reduce((s, m) => s + m.ritmo, 0);
  const semanasStock = ritmo > 0 ? stockU / ritmo : 0;
  const edad = stockU > 0 ? o.modelos.reduce((s, m) => s + m.edadStock * m.stock.unidades, 0) / stockU : 0;
  const unidades3 = sumaMeses(o, 'unidades', 3);
  const fallas3 = sumaMeses(o, 'fallas', 3);
  const falla = unidades3 > 0 ? fallas3 / unidades3 : ven.length > 0 ? ven.reduce((s, m) => s + tasaFalla(p, e, m), 0) / ven.length : 0;
  const costoProm = ven.length > 0 ? ven.reduce((s, m) => s + costoUnidad(p, e, m), 0) / ven.length : 0;
  const proximo = semanasProximoLanzamiento(p, e);
  const desv = sumaMeses(o, 'desvalorizacion', 12);
  return [
    metrica('ventas', `Ventas (${meses || 12} meses)`, er.ventas, 'dinero', ['Todo lo vendido: online, en cadenas, a empresas, garantías y suscripciones.', `Unidades: ${formatoNumero(sumaMeses(o, 'unidades'), 0)} (a cadenas ${formatoNumero(sumaMeses(o, 'unidadesCadenas'), 0)}, a empresas ${formatoNumero(sumaMeses(o, 'unidadesEmpresas'), 0)}).`], { moneda }),
    metrica('margenBruto', 'Margen bruto', margen, 'porcentaje', ['Lo que queda de cada venta después de pagar el aparato, los envíos, las garantías y lo que se desvalorizó el stock (últimos 3 meses).', 'En computadoras es finito (10–20%); en electrónica, más alto (25–45%).'], { termino: 'margenBruto', tono: margen < 0.08 && tres.ventas > 0 ? 'alerta' : 'neutro' }),
    metrica('unidades', 'Unidades vendidas por mes', unidades3 / Math.max(1, Math.min(3, o.meses.length)), 'numero', [`Ventas perdidas por falta de stock en 3 meses: ${formatoNumero(sumaMeses(o, 'perdidas', 3), 0)}.`], { decimales: 0, tono: sumaMeses(o, 'perdidas', 3) > unidades3 * 0.3 ? 'alerta' : 'neutro' }),
    metrica('costoUnidad', 'Costo por unidad', costoProm, 'dinero', ['Lo que cuesta hoy fabricar una unidad, promedio de lo que tenés a la venta.', `Los componentes cuestan hoy ${formatoPorcentaje(o.indiceComponentes, 0)} de lo que costaban al empezar${o.semanasEscasez > 0 ? ' (hay escasez: suben)' : ' y bajan todos los meses'}.`, `Compras: ${formatoPorcentaje(factorCompras(p, e).cobertura, 0)} cubierto (sin compradores, cada pieza sale más cara).`], { moneda, ...(ven.length === 0 ? { textoValor: '—' } : {}) }),
    metrica('semanasStock', 'Semanas de stock', semanasStock, 'numero', [`${formatoNumero(stockU, 0)} unidades en el depósito (${formatoMoneda(stockV, moneda)}).`, 'Pocas: perdés ventas. Muchas: plata parada que pierde valor cada mes.'], { decimales: 1, ...(ritmo <= 0 ? { textoValor: '—' } : {}), tono: semanasStock > 20 ? 'alerta' : 'neutro' }),
    metrica('edadStock', 'Edad del stock', edad / SEMANAS_MES, 'numero', ['Meses promedio que lleva en el depósito lo que hay.', `Desvalorizado en 12 meses: ${formatoMoneda(desv, moneda)} (bajó el precio de mercado de lo que tenías).`], { decimales: 1, termino: 'edadStock', ...(stockU <= 0 ? { textoValor: '—' } : {}), tono: edad > 26 ? 'alerta' : 'neutro' }),
    metrica('falla', 'Tasa de fallas', falla, 'porcentaje', ['Parte de lo vendido que vuelve en garantía.', 'Sube con fábricas baratas y si calidad no llega a revisar todo; baja con un buen director de ingeniería.'], { decimales: 1, tono: falla > 0.06 ? 'alerta' : 'neutro' }),
    metrica('lanzamiento', 'Próximo lanzamiento', proximo != null ? proximo / SEMANAS_MES : 0, 'numero', proximo != null ? ['Meses hasta que el próximo modelo llegue al depósito: diseño, certificación y fábrica.'] : ['No hay nada en desarrollo. Cada modelo envejece: sin uno nuevo, las ventas bajan.'], { decimales: 1, ...(proximo == null ? { textoValor: '—' } : {}) }),
    metrica('reputacion', 'Reseñas', o.reputacion, 'numero', ['Lo que dice la gente de tu marca (0 a 100): calidad, fallas y cómo atendés los reclamos.'], { decimales: 0, tono: o.reputacion < 45 ? 'alerta' : 'neutro' }),
    ...(o.suscripcion.estado === 'si' ? [metrica('suscriptores', 'Suscriptores', o.suscripcion.suscriptores, 'numero', [`De ${formatoNumero(o.parque, 0)} aparatos en uso.`, `Pagan ${formatoMoneda(o.suscripcion.cuota, moneda)} por mes.`], { decimales: 0 })] : []),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const D = datosHardware(e);
  const moneda = monedaDe(e.pais);
  const { er, meses } = doce(e);
  const ventas = meses > 0 ? (er.ventas * 12) / meses : 0;
  const caja = Math.max(0, e.libro.saldos.caja);
  const ant = e.historial.slice(-24, -12);
  const ventasAnt = estadoResultados(sumarMovimientos(ant)).ventas;
  const crec = ant.length >= 12 && ventasAnt > 0 ? er.ventas / ventasAnt - 1 : 0;
  const margen = er.ventas > 0 ? er.ebitda / er.ventas : 0;
  const humor = p.mundo.paises[e.pais].humorInversor;
  const pasos: string[] = [];
  const elec = D.tipo === 'electronica';
  let mult = elec ? 0.9 : 0.45;
  pasos.push(`Una empresa de ${elec ? 'electrónica' : 'computadoras'} se compra por lo que vende: base ${formatoNumero(mult, 2)} veces las ventas del año (${formatoMoneda(redondear(ventas), moneda)}).`);
  const porCrec = elec ? limitar(crec * 1.2, -0.5, 1) : limitar(crec * 0.5, -0.15, 0.3);
  mult += porCrec;
  if (ant.length >= 12) pasos.push(`${porCrec >= 0 ? '+' : ''}${formatoNumero(porCrec, 2)} por el crecimiento (${formatoPorcentaje(crec, 0)} en el año)`);
  const porMargen = elec ? limitar(margen * 2, -0.5, 0.8) : limitar(margen * 1.5, -0.2, 0.3);
  mult += porMargen;
  pasos.push(`${porMargen >= 0 ? '+' : ''}${formatoNumero(porMargen, 2)} por el margen (${formatoPorcentaje(margen, 0)})`);
  mult *= humor;
  pasos.push(`× ${formatoNumero(humor, 2)} por el humor de los inversores`);
  if (e.pais === 'AR') {
    mult *= 0.6;
    pasos.push('× 0,6 por riesgo país');
  }
  mult = limitar(mult, elec ? 0.3 : 0.15, elec ? 2.2 : 1);
  pasos.push(`Múltiplo final: ${formatoNumero(mult, 2)} × ventas`);
  let valor = ventas * mult;
  if (o.suscripcion.estado === 'si' && o.suscripcion.suscriptores > 0) {
    const arr = o.suscripcion.suscriptores * o.suscripcion.cuota * 12;
    valor += arr * 4 * (e.pais === 'AR' ? 0.6 : 1);
    pasos.push(`Más las suscripciones: ${formatoMoneda(redondear(arr), moneda)} por año × 4 (se repiten).`);
  }
  pasos.push(`Más la caja (${formatoMoneda(caja, moneda)}).`);
  return { valor: redondear(Math.max(valor + caja, caja + valorLibrosBienes(e))), pasos };
}

// ---------------- Escena ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const D = datosHardware(e);
  const moneda = monedaDe(e.pais);
  const gente = e.equipo.areas.reduce((s, a) => s + personas(a), 0) + e.equipo.ejecutivos.length;
  const etapa = gente <= 3 ? 0 : gente <= 12 ? 1 : gente <= 40 ? 2 : gente <= 120 ? 3 : 4;
  const lugares = ['Un garaje con una mesa de diseño', 'Un taller chico con prototipos', 'Oficina con laboratorio y depósito', 'Varios pisos y un depósito grande', 'Sede propia y centro de distribución'];
  const carga = sobrecarga(p, e);
  const rol: Record<string, string> = { ingenieria: 'ingenieria', software: 'ingenieria', compras: 'administracion', armado: 'tecnicos', calidad: 'analistas', comerciales: 'ventas', soporte: 'soporte' };
  const roles = e.equipo.areas.map((a) => ({ rol: rol[a.id] ?? 'administracion', cantidad: personas(a), ocupacion: limitar(carga[a.id] ?? 0.6, 0, 1) }));
  roles.push({ rol: 'administracion', cantidad: e.equipo.ejecutivos.length, ocupacion: 0.7 });
  const stockU = o.modelos.reduce((s, m) => s + m.stock.unidades, 0);
  const ritmo = enVenta(o).reduce((s, m) => s + m.ritmo, 0);
  const llegando = o.ordenes.filter((x) => x.semanaLlegada - p.semana <= 2).length;
  const sda = fechaDe(p).semanaDelAnio;
  const prox = semanasProximoLanzamiento(p, e);
  const perdidas = o.semana.perdidas > Math.max(3, o.semana.unidades * 0.3);
  const viejo = o.modelos.some((m) => m.stock.unidades > 0 && m.edadStock > 30);
  return {
    familia: 'hardware',
    etapa,
    lugar: lugares[etapa],
    personas: roles,
    vehiculos: Math.min(4, o.ordenes.length),
    vehiculosAfuera: Math.min(4, llegando),
    actividad: limitar(o.semana.unidades / Math.max(1, ritmo + 1), 0, 1),
    luces: true,
    temporada: sda >= 46 ? 'alta' : sda <= 3 ? 'baja' : 'normal',
    alerta: perdidas ? 'sinStock' : viejo ? 'stockViejo' : o.semanasEscasez > 0 ? 'escasez' : o.modelos.some((m) => m.estado === 'diseno') && prox == null ? 'sinIngenieros' : null,
    tablero: [
      { etiqueta: 'Vendidas por semana', valor: formatoNumero(o.semana.unidades, 0) },
      { etiqueta: 'En el depósito', valor: formatoNumero(stockU, 0) },
      { etiqueta: 'Próximo lanzamiento', valor: prox != null ? `${formatoNumero(prox / SEMANAS_MES, 0)} meses` : '—' },
      ...(o.semana.ventas > 0 ? [{ etiqueta: 'Vendido esta semana', valor: formatoMoneda(o.semana.ventas, moneda) }] : []),
    ].slice(0, 3),
    extras: {
      tipo: D.tipo === 'electronica' ? 1 : 0,
      prototipos: Math.min(3, enDesarrollo(o).length),
      cajas: limitar(stockU / Math.max(1, ritmo * 10), 0, 1),
      contenedores: Math.min(3, llegando),
      modelos: Math.min(6, enVenta(o).length),
    },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ventasMes = e.libro.mes.movimientos.ventas ? -e.libro.mes.movimientos.ventas : 0;
  const ultimo = o.meses[o.meses.length - 1];
  return {
    ventasUSD: aUSD(p, e.pais, Math.max(0, ventasMes || (ultimo?.ventas ?? 0))),
    unidades: ultimo?.unidades ?? 0,
    // Para los que invierten por crowdfunding: los que compraron en el mes.
    clientes: ultimo?.unidades ?? 0,
    stock: o.modelos.reduce((s, m) => s + m.stock.unidades, 0),
    modelos: enVenta(o).length,
    suscriptores: o.suscripcion.suscriptores,
    reputacion: o.reputacion,
    participacion: e.mercados[0]?.participacion ?? 0,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const D = datosHardware(e);
  const r: Record<string, number> = {};
  const tiene = (id: string) => e.equipo.areas.some((a) => a.id === id);
  r.ingenieria = o.modelos.some((m) => m.estado === 'diseno') ? 1 : 0.3;
  if (tiene('software')) r.software = o.suscripcion.estado === 'armando' || o.modelos.some((m) => m.estado === 'diseno') ? 1 : 0.5;
  const activos = o.modelos.filter((m) => m.estado === 'venta' || m.estado === 'listo').length;
  r.compras = (0.5 + 0.25 * activos) / Math.max(0.3, capacidadArea(p, e, 'compras').valor + 0.3);
  if (tiene('armado')) {
    const cola = o.ordenes.filter((x) => x.fabrica === 'propia').reduce((s, x) => s + x.unidades, 0);
    r.armado = cola / Math.max(1, capacidadTaller(p, e) * 2) + o.semana.reclamos / 40;
  }
  r.calidad = o.semana.unidades / Math.max(1, (capacidadArea(p, e, 'calidad').valor + 0.3) * D.unidadesPorCalidad);
  r.comerciales = o.cadenas === 'si' || o.empresas ? 1 : 0.3;
  r.soporte = o.semana.reclamos / Math.max(1, (capacidadArea(p, e, 'soporte').valor + 0.3) * D.reclamosPorSoporte);
  return r;
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ventasAnualUSD = aUSD(p, e.pais, sumaMeses(o, 'ventas'));
  const ven = enVenta(o);
  return {
    vende: o.semana.unidades > 0 || ven.length > 0 ? 1 : 0,
    esElectronica: esElectronica(e) ? 1 : 0,
    esComputadoras: esElectronica(e) ? 0 : 1,
    importa: o.modelos.some((m) => m.fabrica === 'asia' && m.estado !== 'discontinuado') ? 1 : 0,
    enCertificacion: o.modelos.some((m) => m.estado === 'certificacion' && m.semanasRestantes > 2) ? 1 : 0,
    conStock: o.modelos.some((m) => m.stock.unidades > 0) ? 1 : 0,
    stockGrande: o.modelos.reduce((s, m) => s + m.stock.valor, 0) > Math.max(1, sumaMeses(o, 'costo', 3)) ? 1 : 0,
    cadenas: o.cadenas === 'si' ? 1 : 0,
    preventa: o.modelos.some((m) => m.preventa > 0) ? 1 : 0,
    fallasAltas: ven.some((m) => tasaFalla(p, e, m) > datosLinea(e, m.lineaId).falla * 1.15) ? 1 : 0,
    escala: limitar(Math.log10(1 + ventasAnualUSD / 1_000_000), 0, 4),
    grande: ventasAnualUSD > 20_000_000 ? 1 : 0,
    reputacionAlta: o.reputacion > 65 ? 1 : 0,
    esArgentina: e.pais === 'AR' ? 1 : 0,
    modelosEnVenta: ven.length,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const ven = enVenta(o);
  switch (efecto) {
    case 'reputacion':
      o.reputacion = limitar(o.reputacion + valor, 0, 100);
      return null;
    case 'escasez':
      o.semanasEscasez = Math.max(o.semanasEscasez, Math.round(valor));
      return null;
    case 'caeComponentes':
      o.indiceComponentes *= 1 - valor;
      return null;
    case 'competencia':
      o.competenciaExtra = Math.max(o.competenciaExtra, 1 + valor);
      o.semanasCompetencia = 26;
      return null;
    case 'arancel':
      o.recargoImportacion = limitar(o.recargoImportacion + valor, -0.2, 0.6);
      return null;
    case 'retrasoCertificacion': {
      const m = o.modelos.find((x) => x.estado === 'certificacion');
      if (!m) return null;
      m.semanasRestantes += Math.round(valor);
      return `${m.nombre} sale ${Math.round(valor)} semanas más tarde.`;
    }
    case 'viral': {
      const m = ven.length > 0 ? elegir(az, ven) : undefined;
      if (!m) return null;
      o.viral = { modeloId: m.id, semanas: Math.round(valor) };
      return `El video es de tu ${m.nombre}: durante unas semanas lo busca mucha más gente. Si no tenés stock, esas ventas se pierden.`;
    }
    case 'estandarNuevo':
      for (const m of ven) m.semanasEnVenta += Math.round(valor);
      return null;
    case 'retiro': {
      // Un lote fallado: se cambian las unidades vendidas en los últimos meses.
      const m = [...ven].sort((a, b) => b.vendidas - a.vendidas)[0];
      if (!m) return null;
      const unidades = Math.round(sumaMeses(o, 'unidades', 3) * valor);
      const costo = redondear(unidades * costoReparacion(p, e, m));
      if (costo > 0) gastar(p, e, 'costoVentas', costo, `Retiro del mercado de ${m.nombre}: ${formatoNumero(unidades)} unidades para cambiar`, { iva: true, plazoSemanas: 4 });
      o.reputacion = limitar(o.reputacion - 8, 0, 100);
      return `Es tu ${m.nombre}: hay que cambiar ${formatoNumero(unidades)} unidades, unos ${formatoMoneda(costo, monedaDe(e.pais))}. Lo que se dice de tu marca baja.`;
    }
    case 'pedidoGrande': {
      // Una cadena o el gobierno compra de una vez una parte grande del stock.
      const m = [...ven].filter((x) => x.stock.unidades > 0).sort((a, b) => b.stock.unidades - a.stock.unidades)[0];
      if (!m) return null;
      const u = Math.max(1, Math.round(m.stock.unidades * valor));
      const precio = redondear(m.precio * 0.85);
      vender(p, e, u * precio, `Pedido grande: ${formatoNumero(u)} ${m.nombre}`, { plazoSemanas: 8, origen: 'empresas' });
      const costo = sacarStock(m, u);
      if (costo > 0) mover(e.libro, p.semana, `Costo del pedido grande (${m.nombre})`, 'costoVentas', 'inventario', costo);
      garantia(p, e, m, u);
      m.vendidas += u;
      o.parque += u;
      o.mesActual.unidades += u;
      o.mesActual.ventas += u * precio;
      o.mesActual.costo += costo;
      return `Se llevan ${formatoNumero(u)} ${m.nombre} a ${formatoMoneda(precio, monedaDe(e.pais))} cada una, cobrando a 8 semanas.`;
    }
    default:
      return null;
  }
}

function costoCierre(p: EstadoPartida, e: Empresa): number {
  let total = 0;
  for (const a of e.equipo.areas) for (const c of a.personas) total += c.cantidad * indemnizacion(e, sueldoArea(p, e, a), c.semanasExperiencia);
  for (const x of e.equipo.ejecutivos) total += indemnizacion(e, x.sueldo, p.semana - x.semanaIngreso);
  return total;
}

function cambiarMoneda(e: Empresa, r: (x: number) => number): void {
  const o = op(e);
  for (const m of o.modelos) {
    m.precio = r(m.precio);
    m.stock.valor = r(m.stock.valor);
    m.preventaValor = r(m.preventaValor);
    m.desarrolloPendiente = r(m.desarrolloPendiente);
  }
  for (const x of o.ordenes) {
    x.costoUnitario = r(x.costoUnitario);
    x.adelanto = r(x.adelanto);
  }
  o.suscripcion.cuota = r(o.suscripcion.cuota);
  o.semana.ventas = r(o.semana.ventas);
  for (const m of [...o.meses, o.mesActual]) {
    for (const k of ['ventas', 'costo', 'garantias', 'desvalorizacion', 'suscripciones', 'preventa'] as const) m[k] = r(m[k]);
  }
}

/** Para vender hay que hacerse conocer: es lo que se supone al fundar. */
function publicidadArranque(p: EstadoPartida, e: Empresa): { presupuestos: Record<string, Centavos>; texto: string } {
  const D = datosHardware(e);
  const canal = D.canales[0];
  const monto = desdeUSD(p, e.pais, D.tipo === 'electronica' ? 2_000 : 1_500, 'software');
  return { presupuestos: { [canal.id]: monto }, texto: `${formatoMoneda(monto, monedaDe(e.pais))} por mes en ${canal.nombre.toLowerCase()}` };
}

export const FAMILIA_HARDWARE: ModuloFamilia = {
  id: 'hardware',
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
  publicidadArranque,
  semanasPrevision: 52,
};
