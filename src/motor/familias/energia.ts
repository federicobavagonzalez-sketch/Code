// Familia 14 · Energía — rubros Petróleo y gas, Parque solar, Baterías.
// Proyectos gigantes que se pagan con deuda durante años; el precio de la energía no lo ponés vos; los subsidios y el
// gobierno cambian las reglas.
// Petróleo: pozos viejos que producen cada vez menos y se rompen; el precio del barril lo pone el mundo (y en la
// Argentina, a veces, el gobierno); para crecer se estimulan pozos, se perforan nuevos, se entra como socio en no
// convencional o se explora (casi siempre sale seco). Al final hay que tapar los pozos, y eso cuesta.
// Solar y baterías: se desarrolla el proyecto (terreno, permiso ambiental, lugar en la red, que es el cuello de botella),
// y listo para construir se vende o se construye con deuda del propio proyecto. Andando casi no tiene costos: el sol
// produce de día y más en verano; las baterías ganan con la diferencia de precio entre horas y con lo que paga la red.

import { mercadoEpoca } from '../mundo/tecnologias';
import { RUBRO_BATERIAS } from '../../datos/rubros/baterias';
import { RUBRO_PETROLEO } from '../../datos/rubros/petroleo';
import { RUBRO_SOLAR } from '../../datos/rubros/solar';
import type { DatosPetroleo, DatosRenovable, DatosRubroEnergia } from '../../datos/tipos';
import { estadoResultados, mover, registrar, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, deUSD, desdeUSD, fechaDe, limitar, monedaDe, nuevoId } from '../contexto';
import { elegir, entre, normal, sucede, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, cuotaFrancesa, gastar, vender } from '../empresa/finanzas';
import type { ActivoEnergia, Empresa, EstadoEnergia, EstadoPartida, MesEnergia, Prestamo, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

// ---------------- Datos y ayudas ----------------

export type TipoEnergia = 'petroleo' | 'solar' | 'baterias';

export function tipoEnergia(e: Empresa): TipoEnergia {
  return e.rubro === 'solar' ? 'solar' : e.rubro === 'baterias' ? 'baterias' : 'petroleo';
}

export function datosEne(e: Empresa): DatosRubroEnergia {
  return e.rubro === 'solar' ? RUBRO_SOLAR : e.rubro === 'baterias' ? RUBRO_BATERIAS : RUBRO_PETROLEO;
}

export function opEne(e: Empresa): EstadoEnergia {
  if (e.operacion.tipo !== 'energia') throw new Error('La empresa no es de energía');
  return e.operacion;
}
const op = opEne;

export function datosPet(): DatosPetroleo {
  return RUBRO_PETROLEO.petroleo!;
}

export function datosRen(e: Empresa): DatosRenovable {
  return datosEne(e).renovable!;
}

function mesVacio(): MesEnergia {
  return { ventas: 0, produccion: 0, precioUSD: 0, costoOperacion: 0, instalaciones: 0, cobertura: 0 };
}

function semanaVacia(): EstadoEnergia['semana'] {
  return { ventas: 0, produccion: 0, costo: 0, instalaciones: 0 };
}

/** Activos que no se cerraron ni se vendieron. */
export function vigentes(o: EstadoEnergia): ActivoEnergia[] {
  return o.activos.filter((a) => a.etapa !== 'cerrado' && a.etapa !== 'vendido');
}

export function enOperacion(o: EstadoEnergia): ActivoEnergia[] {
  return o.activos.filter((a) => a.etapa === 'operacion');
}

export function pozosTotales(o: EstadoEnergia): number {
  return enOperacion(o).reduce((s, a) => s + a.pozos, 0);
}

export function mwTotales(o: EstadoEnergia): number {
  return enOperacion(o).reduce((s, a) => s + a.mw * a.parte, 0);
}

/** Producción del año según la estación: el sol (y la diferencia de precios) es más fuerte en verano. */
export function estacional(p: EstadoPartida, e: Empresa, amplitud: number): number {
  const s = fechaDe(p).semanaDelAnio;
  // Hemisferio sur: el verano es en enero; norte: en julio.
  const pico = e.pais === 'AR' ? 1 : 27;
  return 1 + amplitud * Math.cos((2 * Math.PI * (s - pico)) / 52);
}

function esInvierno(p: EstadoPartida, e: Empresa): boolean {
  const mes = fechaDe(p).mes;
  return e.pais === 'AR' ? mes >= 5 && mes <= 7 : mes === 11 || mes <= 1;
}

const NOMBRES_AREAS = ['Cerro Bayo', 'Loma Negra', 'Puesto Hernández', 'Bajada del Agrio', 'Cañadón Seco', 'El Trapial', 'Medanito', 'Río Neuquén', 'Barrancas', 'Pampa del Castillo'];
const NOMBRES_AREAS_US = ['Spraberry Flats', 'Red Mesa', 'Cotton Draw', 'Big Lake', 'Pecos Bend', 'Wolfcamp Ridge', 'Dry Creek', 'Caddo Hills', 'Andrews Field', 'Ozona North'];
const NOMBRES_PARQUES = ['Los Algarrobos', 'Pampa Alta', 'Cerro Blanco', 'La Esperanza', 'Valle Fértil', 'Las Lomas', 'El Mirador', 'Tres Cruces', 'San Rafael', 'Los Molles', 'Quebrada Honda', 'Altiplano'];

function nombreNuevo(p: EstadoPartida, e: Empresa, o: EstadoEnergia, az: EstadoAzar): string {
  const lista = e.rubro === 'petroleo' ? (e.pais === 'US' ? NOMBRES_AREAS_US : NOMBRES_AREAS) : NOMBRES_PARQUES;
  const usados = new Set(o.activos.map((a) => a.nombre));
  const libres = lista.filter((n) => !usados.has(n));
  const base = libres.length > 0 ? elegir(az, libres) : elegir(az, lista);
  void p;
  return usados.has(base) ? `${base} ${o.siguienteNumero}` : base;
}

function activoBase(p: EstadoPartida, nombre: string, clase: ActivoEnergia['clase'], etapa: ActivoEnergia['etapa']): ActivoEnergia {
  return {
    id: nuevoId(p, 'ae'),
    nombre,
    clase,
    etapa,
    parte: 1,
    pozos: 0,
    parados: 0,
    porPozo: 0,
    declinacion: 0,
    declinacionFinal: 0,
    reservas: 0,
    calidad: 1,
    mw: 0,
    horas: 0,
    seguimiento: false,
    salud: 1,
    averiado: 0,
    semanasAveria: 0,
    trabajo: 0,
    trabajoTotal: 0,
    ambiental: false,
    semanasConexion: 0,
    semanasObra: 0,
    semanasObraTotal: 0,
    capex: 0,
    gastado: 0,
    desarrolloGastado: 0,
    probabilidad: 1,
    bienId: null,
    prestamoId: null,
    contrato: null,
    subsidioPorCobrar: 0,
    semanaSubsidio: 0,
    produccionSemana: 0,
    ventasSemana: 0,
    ingresos: 0,
    semanaInicio: p.semana,
  };
}

// ---------------- Petróleo: precios, márgenes y valor de los pozos ----------------

/** Precio del barril que cobrás hoy (dólares), con la calidad del crudo, el país, el congelamiento y las retenciones. */
export function precioBarrilUSD(e: Empresa, o: EstadoEnergia, calidad: number): number {
  const P = datosPet();
  const congelado = o.congelado.semanas > 0 ? o.congelado.factor : 1;
  const cliente = e.cliente === 'traders' ? 0.97 : 1;
  return P.precioBarrilUSD * o.precio * calidad * P.precioPais[e.pais] * congelado * (1 - o.retenciones) * cliente;
}

export function precioGasUSD(p: EstadoPartida, e: Empresa): number {
  const P = datosPet();
  return P.precioGasUSD[e.pais] * (esInvierno(p, e) ? P.inviernoGas : 1);
}

export interface MargenBarril {
  /** Dólares que quedan por barril después de regalías y de los costos de sacarlo. */
  margen: number;
  ingreso: number;
  regalias: number;
  costo: number;
  pasos: string[];
}

/** Cuánto deja cada barril de un activo con el precio de hoy (en dólares), y de dónde sale. */
export function margenBarril(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: Pick<ActivoEnergia, 'clase' | 'porPozo' | 'calidad'>, precioIndice = o.precio): MargenBarril {
  void p;
  const P = datosPet();
  const D = datosEne(e);
  const aj = D.ajusteSegmento[e.segmento];
  const barril = precioBarrilUSD(e, { ...o, precio: precioIndice }, a.calidad);
  const gas = P.gasPorBarril * P.precioGasUSD[e.pais];
  const ingreso = barril + gas;
  const regalias = ingreso * D.regalias[e.pais];
  const barrilesMes = Math.max(0.3, a.porPozo) * 30.4;
  const mant = o.mantenimiento === 'preventivo' ? 1.2 : o.mantenimiento === 'minimo' ? 0.85 : 1;
  const fijo = (P.costoPozoMesUSD[e.pais] * aj.costo * mant) / barrilesMes;
  const variable = a.clase === 'noConvencional' ? P.noConvencional.costoBarrilUSD[e.pais] : P.costoBarrilUSD[e.pais];
  const costo = fijo + variable;
  const margen = ingreso - regalias - costo;
  const pasos = [
    `Barril: ${formatoNumero(barril, 1)} dólares (referencia ${formatoNumero(P.precioBarrilUSD * precioIndice, 1)} × calidad ${formatoNumero(a.calidad, 2)}${e.pais === 'AR' ? ' × precio local' : ''}${o.congelado.semanas > 0 ? ' × precio congelado' : ''}${o.retenciones > 0 ? ` − retenciones ${formatoPorcentaje(o.retenciones, 0)}` : ''})`,
    `+ gas que sale con cada barril: ${formatoNumero(gas, 1)} dólares`,
    `− regalías ${formatoPorcentaje(D.regalias[e.pais], 0)}: ${formatoNumero(regalias, 1)}`,
    `− costo de sacarlo: ${formatoNumero(costo, 1)} (fijo del pozo ${formatoNumero(fijo, 1)} repartido en ${formatoNumero(barrilesMes, 0)} barriles por mes, más ${formatoNumero(variable, 1)} por barril)`,
    `= ${formatoNumero(margen, 1)} dólares por barril`,
  ];
  return { margen, ingreso, regalias, costo, pasos };
}

/**
 * Valor presente al 10% (en dólares, tu parte) de lo que van a dejar los pozos de un activo hasta agotarse o dejar
 * de convenir. Es como se valúan las reservas en la industria.
 */
export function valorPozosUSD(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: Pick<ActivoEnergia, 'clase' | 'porPozo' | 'calidad' | 'pozos' | 'declinacion' | 'declinacionFinal' | 'reservas' | 'parte'>, precioIndice = 0.5 + o.precio * 0.5): number {
  let q = a.porPozo;
  let d = a.declinacion;
  let reservas = a.reservas;
  let valor = 0;
  for (let t = 0; t < 25 && reservas > 0; t++) {
    const m = margenBarril(p, e, o, { clase: a.clase, porPozo: q, calidad: a.calidad }, precioIndice).margen;
    if (m <= 0) break;
    const barriles = Math.min(reservas, q * a.pozos * 365 * (1 - d / 2));
    valor += (barriles * m) / Math.pow(1.1, t + 0.5);
    reservas -= barriles;
    q *= 1 - d;
    d = a.declinacionFinal > 0 ? a.declinacionFinal + (d - a.declinacionFinal) * 0.5 : d;
  }
  return valor * a.parte;
}

// ---------------- Solar y baterías: producción, ganancias y valor ----------------

/** MWh por año de un parque solar (todo el parque), sin averías. */
export function produccionAnualMWh(e: Empresa, a: Pick<ActivoEnergia, 'mw' | 'seguimiento' | 'salud'>): number {
  const R = datosRen(e);
  return a.mw * 8760 * R.factorCapacidad[e.pais] * (a.seguimiento ? R.seguimiento.produccion : 1) * a.salud;
}

/** Baterías: parte de la diferencia de precios que se aprovecha (operadores de mercado y jefe de trading). */
export function capturaBaterias(p: EstadoPartida, e: Empresa): number {
  const cap = e.equipo.areas.some((x) => x.id === 'mercado') ? capacidadArea(p, e, 'mercado').valor : 0;
  return limitar(0.55 + Math.min(3, cap) * 0.08 + bonusCargo(e, 'trading') * 0.25, 0.45, 0.9);
}

/** Baterías: precio del contrato de capacidad para estas horas (el de referencia es para 4 horas). */
function factorHoras(horas: number): number {
  return Math.sqrt(horas / 4);
}

export interface GananciaAnual {
  ingresosUSD: number;
  costoUSD: number;
  ebitdaUSD: number;
  pasos: string[];
}

/** Lo que gana por año un parque o unas baterías (todo el activo, en dólares), con el contrato que tiene o sin contrato. */
export function gananciaAnualUSD(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: ActivoEnergia, contrato = a.contrato, precioIndice = o.precio): GananciaAnual {
  const D = datosEne(e);
  const R = datosRen(e);
  const pasos: string[] = [];
  let ingresos: number;
  if (e.rubro === 'solar') {
    const mwh = produccionAnualMWh(e, a) * 0.985;
    const precio = contrato ? contrato.precioUSD : R.mercadoUSD[e.pais] * precioIndice;
    ingresos = mwh * precio;
    pasos.push(`${formatoNumero(a.mw, 0)} MW × 8.760 horas × ${formatoPorcentaje(R.factorCapacidad[e.pais] * (a.seguimiento ? R.seguimiento.produccion : 1), 0)} de factor de capacidad${a.seguimiento ? ' (con seguimiento)' : ''} = ${formatoNumero(mwh, 0)} MWh por año`);
    pasos.push(`× ${formatoNumero(precio, 1)} dólares por MWh (${contrato ? 'contrato' : 'precio del mercado al mediodía'}) = ${formatoNumero(ingresos, 0)} dólares`);
  } else {
    const ef = R.eficiencia ?? 0.87;
    const mwhDia = a.mw * a.horas * a.salud * ef * o.ciclos;
    const spread = R.mercadoUSD[e.pais] * precioIndice * (a.horas > 2 ? 0.85 : 1) * (o.ciclos > 1 ? 0.8 : 1);
    const arbitraje = mwhDia * 365 * spread * capturaBaterias(p, e);
    const capacidad = contrato ? contrato.precioUSD * a.mw * 12 : (R.disponibilidadUSD?.[e.pais] ?? 0) * a.mw * 12 * precioIndice;
    ingresos = arbitraje + capacidad;
    pasos.push(`Diferencia de precios: ${formatoNumero(mwhDia, 0)} MWh por día × ${formatoNumero(spread, 1)} dólares × ${formatoPorcentaje(capturaBaterias(p, e), 0)} aprovechado = ${formatoNumero(arbitraje, 0)} dólares por año`);
    pasos.push(contrato ? `Contrato de capacidad: ${formatoNumero(contrato.precioUSD, 0)} dólares por MW por mes = ${formatoNumero(capacidad, 0)} por año` : `Servicios a la red sin contrato: ${formatoNumero(capacidad, 0)} dólares por año`);
  }
  const om = R.omUSD[e.pais] * a.mw * (o.mantenimiento === 'preventivo' ? 1.15 : o.mantenimiento === 'minimo' ? 0.85 : 1);
  const regalias = ingresos * D.regalias[e.pais];
  const costo = om + regalias;
  pasos.push(`− operación y mantenimiento: ${formatoNumero(om, 0)} dólares${regalias > 0 ? ` − tasas ${formatoNumero(regalias, 0)}` : ''}`);
  const ebitda = ingresos - costo;
  pasos.push(`= ${formatoNumero(ebitda, 0)} dólares por año`);
  return { ingresosUSD: ingresos, costoUSD: costo, ebitdaUSD: ebitda, pasos };
}

/** Tasa de descuento de los proyectos (más alta en la Argentina por el riesgo país). */
function tasaDescuento(e: Empresa): number {
  return e.pais === 'AR' ? 0.13 : 0.08;
}

/** Valor presente (en dólares, todo el activo) de un parque andando hasta el fin de su vida útil. */
export function valorParqueUSD(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: ActivoEnergia): number {
  const R = datosRen(e);
  const vidaRestante = Math.max(1, R.vidaAnios - (a.etapa === 'operacion' ? (p.semana - a.semanaInicio) / 52 : 0));
  const r = tasaDescuento(e);
  const conContrato = a.contrato ? gananciaAnualUSD(p, e, o, a).ebitdaUSD : 0;
  const sinContrato = gananciaAnualUSD(p, e, o, a, null, 0.5 + o.precio * 0.5).ebitdaUSD;
  const aniosContrato = a.contrato ? a.contrato.semanas / 52 : 0;
  const deg = e.rubro === 'baterias' ? R.degradacion * o.ciclos : R.degradacion;
  let valor = 0;
  for (let t = 0; t < vidaRestante; t++) {
    const base = t < aniosContrato ? conContrato : sinContrato;
    valor += (base * Math.pow(1 - deg, t)) / Math.pow(1 + r, t + 0.5);
  }
  return valor;
}

/** Costo de construir (moneda local, todo el activo): por MW (solar) o por MWh más la potencia (baterías). */
export function capexActivo(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: Pick<ActivoEnergia, 'mw' | 'horas' | 'seguimiento'>): Centavos {
  const R = datosRen(e);
  const aj = datosEne(e).ajusteSegmento[e.segmento];
  const usd =
    e.rubro === 'baterias'
      ? a.mw * a.horas * R.capexUSD[e.pais] + a.mw * (R.capexPotenciaUSD?.[e.pais] ?? 0)
      : a.mw * R.capexUSD[e.pais] * (a.seguimiento ? R.seguimiento.capex : 1);
  return redondear(deUSD(p, e.pais, usd * aj.costo * o.costoEquipos));
}

/** Precio al que se vende un proyecto listo para construir (moneda local, todo el proyecto). */
export function valorProyectoListo(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: ActivoEnergia): Centavos {
  const R = datosRen(e);
  const contrato = a.contrato ? 1 + Math.min(0.6, (a.contrato.semanas / 52) * 0.04) : 1;
  const fin = 1 + bonusCargo(e, 'finanzas') * 0.2;
  const horas = e.rubro === 'baterias' ? Math.sqrt(Math.max(1, a.horas) / 2) : 1;
  return redondear(deUSD(p, e.pais, a.mw * R.ventaProyectoUSD[e.pais] * contrato * fin * horas * (0.6 + 0.4 * o.precio)));
}

/** Trabajo de desarrollo (persona-semanas) de un proyecto de este tamaño. */
export function trabajoDesarrollo(e: Empresa, mw: number): number {
  const R = datosRen(e);
  return R.trabajo.base + R.trabajo.porRaizMW * Math.sqrt(mw);
}

/** Lo que se gasta afuera en desarrollar el proyecto (moneda local). */
export function desarrolloTotal(p: EstadoPartida, e: Empresa, mw: number): Centavos {
  return redondear(deUSD(p, e.pais, datosRen(e).desarrolloUSD[e.pais] * mw));
}

export function semanasObra(e: Empresa, mw: number): number {
  const R = datosRen(e);
  return Math.round(Math.min(R.obraSemanas.maximo, R.obraSemanas.base + R.obraSemanas.porMW * mw) * (1 - bonusCargo(e, 'tecnico') * 0.4));
}

export interface DeudaPosible {
  maximo: Centavos;
  tasa: number;
  pasos: string[];
}

/**
 * Cuánto presta el banco para un proyecto: una parte del costo (más con contrato) y no más de lo que la ganancia
 * del proyecto puede pagar con margen (la cuota no puede pasar de la ganancia dividida por la cobertura que piden).
 */
export function deudaPosible(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: ActivoEnergia, costo: Centavos, ebitdaUSD: number): DeudaPosible {
  const D = datosEne(e);
  const moneda = monedaDe(e.pais);
  const fin = bonusCargo(e, 'finanzas');
  const exp = Math.min(0.01, o.experiencia * 0.0005);
  const tasa = Math.max(0.03, D.deuda.tasaUSD[e.pais] + (p.mundo.paises.US.tasaBase - 0.04) * 0.8 - fin * 0.015 - exp);
  const conContrato = !!a.contrato || (e.rubro === 'petroleo' && o.cobertura.semanas > 0);
  const parte = conContrato ? D.deuda.conContrato : D.deuda.sinContrato[e.pais];
  const porCosto = costo * parte;
  const anios = D.deuda.anios;
  const cuotaMax = (ebitdaUSD * Math.min(1, a.parte)) / D.deuda.cobertura;
  const i = tasa;
  const anualidad = i > 0 ? (1 - Math.pow(1 + i, -anios)) / i : anios;
  const porGanancia = Math.max(0, deUSD(p, e.pais, cuotaMax * anualidad));
  const maximo = redondear(Math.max(0, Math.min(porCosto, porGanancia)));
  const pasos = [
    `${conContrato ? 'Con contrato' : 'Sin contrato'}, el banco presta hasta ${formatoPorcentaje(parte, 0)} del costo: ${formatoMoneda(redondear(porCosto), moneda)}`,
    `Y que la cuota no pase de lo que gana el proyecto dividido ${formatoNumero(D.deuda.cobertura, 2)}: hasta ${formatoMoneda(redondear(porGanancia), moneda)}`,
    `Préstamo posible: ${formatoMoneda(maximo, moneda)} a ${anios} años, al ${formatoPorcentaje(tasa, 1)} anual en dólares${e.pais === 'AR' ? ' (si el peso se devalúa, la deuda en pesos sube)' : ''}`,
  ];
  return { maximo, tasa, pasos };
}

/** Pide un préstamo para el proyecto, en dólares: la cuota y el saldo en pesos siguen al tipo de cambio. */
function crearDeuda(p: EstadoPartida, e: Empresa, a: ActivoEnergia, monto: Centavos, tasa: number, gracia: boolean): Prestamo {
  const D = datosEne(e);
  const meses = D.deuda.anios * 12;
  const pres: Prestamo = {
    id: nuevoId(p, 'pr'),
    banco: e.rubro === 'petroleo' ? (e.pais === 'US' ? 'Pecos Valley Bank' : 'Banco Austral de Inversión') : e.pais === 'US' ? 'Greenline Capital' : 'Banco Austral de Inversión',
    capitalInicial: monto,
    saldo: monto,
    tasaAnual: tasa,
    plazoMeses: meses,
    cuotaMensual: gracia ? redondear((monto * tasa) / 12) : cuotaFrancesa(monto, tasa, meses),
    mesesRestantes: gracia ? meses + 24 : meses,
    garantiaPersonal: false,
    cuotasImpagas: 0,
    semanaOtorgado: p.semana,
    tipo: 'banco',
    proyectoId: a.id,
    dolares: { tipoDeCambio: p.mundo.paises[e.pais].tipoDeCambio },
  };
  mover(e.libro, p.semana, `Préstamo para ${a.nombre}`, 'caja', 'deudaBancaria', monto, 'financiacion');
  e.financiamiento.prestamos.push(pres);
  a.prestamoId = pres.id;
  return pres;
}

export function deudaActivo(e: Empresa, a: ActivoEnergia): Centavos {
  if (!a.prestamoId) return 0;
  return e.financiamiento.prestamos.find((x) => x.id === a.prestamoId)?.saldo ?? 0;
}

/** Devuelve (una parte de) la deuda de un activo con la caja. */
function devolverDeuda(p: EstadoPartida, e: Empresa, a: ActivoEnergia, fraccion: number): void {
  const pr = a.prestamoId ? e.financiamiento.prestamos.find((x) => x.id === a.prestamoId) : undefined;
  if (!pr) return;
  const pedido = redondear(pr.saldo * fraccion);
  // (si no alcanza la caja, lo que falta sigue como préstamo, con sus cuotas)
  const monto = Math.max(0, Math.min(pedido, e.libro.saldos.caja));
  if (monto > 0) mover(e.libro, p.semana, `Se devuelve el préstamo de ${a.nombre}`, 'deudaBancaria', 'caja', monto, 'financiacion');
  const parte = pr.saldo > 0 ? monto / pr.saldo : 1;
  pr.saldo -= monto;
  if (pr.saldo <= 0) {
    e.financiamiento.prestamos = e.financiamiento.prestamos.filter((x) => x !== pr);
    a.prestamoId = null;
  } else {
    pr.cuotaMensual = redondear(pr.cuotaMensual * (1 - parte));
    pr.capitalInicial = redondear(pr.capitalInicial * (1 - parte));
    if (fraccion >= 0.999) a.prestamoId = null;
  }
}

/** Valor de un activo (moneda local, tu parte, antes de restar su deuda). */
export function valorActivo(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: ActivoEnergia): Centavos {
  if (e.rubro === 'petroleo') {
    if (a.etapa === 'operacion') return redondear(deUSD(p, e.pais, valorPozosUSD(p, e, o, a)));
    if (a.etapa === 'listo' && a.clase === 'exploratorio') return redondear(deUSD(p, e.pais, a.reservas * a.parte * datosPet().exploracion.ventaBarrilUSD * (0.6 + 0.4 * o.precio)));
    return redondear(a.gastado * 0.5);
  }
  if (a.etapa === 'operacion') return redondear(deUSD(p, e.pais, valorParqueUSD(p, e, o, a)) * a.parte);
  if (a.etapa === 'construccion') {
    const listo = valorProyectoListo(p, e, o, a);
    return redondear((listo + a.gastado) * a.parte);
  }
  if (a.etapa === 'listo') return redondear(valorProyectoListo(p, e, o, a) * a.parte);
  if (a.etapa === 'conexion') return redondear(valorProyectoListo(p, e, o, a) * 0.35 * a.probabilidad * a.parte);
  if (a.etapa === 'desarrollo') return redondear(valorProyectoListo(p, e, o, a) * 0.15 * (a.trabajo / Math.max(1, a.trabajoTotal)) * a.parte);
  return 0;
}

// ---------------- Crear ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoEnergia {
  const D = datosEne(e);
  const o: EstadoEnergia = {
    tipo: 'energia',
    activos: [],
    ofertas: [],
    precio: 1,
    equipos: 1,
    cobertura: { parte: 0, precioUSD: 0, semanas: 0 },
    mantenimiento: 'normal',
    ciclos: 1,
    instalacion: 0,
    subsidio: D.renovable ? D.renovable.subsidio[e.pais] : 0,
    costoEquipos: 1,
    congelado: { semanas: 0, factor: 1 },
    retenciones: 0,
    experiencia: 0,
    golpe: { factor: 1, semanas: 0, motivo: '' },
    huelga: 0,
    semana: semanaVacia(),
    mesActual: mesVacio(),
    meses: [],
    siguienteNumero: 1,
  };
  const tipo = tipoEnergia(e);
  if (tipo === 'petroleo') {
    const P = datosPet();
    const arr = P.arranque[e.segmento];
    const a = activoBase(p, nombreNuevo(p, e, o, az), 'maduro', 'operacion');
    a.pozos = arr.pozos;
    a.porPozo = arr.porPozo;
    a.declinacion = P.declinacionMaduro;
    a.declinacionFinal = P.declinacionMaduro;
    a.calidad = D.ajusteSegmento[e.segmento].precio;
    a.reservas = arr.pozos * arr.porPozo * 365 * P.reservasAnios;
    o.activos.push(a);
    e.mercados.push(crearMercado(p, az, 'Productores de la cuenca', D.nombresCompetidores, 6, D.calidadCompetidores, 0, e.pais === 'US' ? 5_000_000 : 2_000_000, opc.ciudadId));
  } else {
    const a = nuevoProyecto(p, e, o, az, tipo === 'solar' ? (e.segmento === 'premium' ? 3 : 1) : e.segmento === 'premium' ? 5 : 2, tipo === 'solar' ? e.segmento === 'premium' : false, tipo === 'baterias' ? (e.segmento === 'premium' ? 4 : 2) : 0);
    o.activos.push(a);
    if (tipo === 'solar' && e.modelo === 'desarrollar') o.instalacion = 0;
    e.mercados.push(crearMercado(p, az, tipo === 'solar' ? 'Desarrolladores de parques' : 'Operadores de baterías', D.nombresCompetidores, 6, D.calidadCompetidores, 0, e.pais === 'US' ? 4_000_000 : 1_500_000, opc.ciudadId));
  }
  o.siguienteNumero++;
  return o;
}

function nuevoProyecto(p: EstadoPartida, e: Empresa, o: EstadoEnergia, az: EstadoAzar, mw: number, seguimiento: boolean, horas: number): ActivoEnergia {
  const a = activoBase(p, nombreNuevo(p, e, o, az), e.rubro === 'baterias' ? 'bateria' : 'parque', 'desarrollo');
  a.mw = mw;
  a.horas = horas;
  a.seguimiento = seguimiento;
  a.trabajoTotal = trabajoDesarrollo(e, mw);
  a.probabilidad = datosRen(e).probAmbiental * datosRen(e).probConexion[e.pais];
  return a;
}

/** Valor del yacimiento con que se arranca, en moneda local (lo que se paga por los pozos). */
export function precioYacimiento(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: Pick<ActivoEnergia, 'clase' | 'porPozo' | 'calidad' | 'pozos' | 'declinacion' | 'declinacionFinal' | 'reservas' | 'parte'>): Centavos {
  return redondear(deUSD(p, e.pais, valorPozosUSD(p, e, o, a, 1) * datosPet().multiploCompra));
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const o = op(e);
  const tipo = tipoEnergia(e);
  if (tipo === 'petroleo') {
    const P = datosPet();
    const a = o.activos[0];
    const camioneta = redondear(deUSD(p, e.pais, 8_000));
    const tramites = redondear(desdeUSD(p, e.pais, 6_000, 'servicios'));
    const parteVendedor = (precio: Centavos, prestamo: Centavos) => redondear(precio * Math.max(0, Math.min(0.4, 0.9 - prestamo / Math.max(1, precio))));
    // El yacimiento que se compra es del tamaño que se puede pagar: lo propio (anticipo, herramientas y trámites) no
    // puede pasar del 70% de la caja; si no alcanza, se compran menos pozos del mismo yacimiento.
    while (a.pozos > 1) {
      const pr = precioYacimiento(p, e, o, a);
      const d = deudaPosible(p, e, o, a, pr, valorPozosUSD(p, e, o, a, 1) / 4).maximo;
      if (pr - d - parteVendedor(pr, d) + camioneta + tramites <= e.libro.saldos.caja * 0.7) break;
      a.reservas *= (a.pozos - 1) / a.pozos;
      a.pozos--;
    }
    const precio = precioYacimiento(p, e, o, a);
    a.capex = precio;
    // El banco presta una parte con los pozos como garantía (lo que van a producir paga la cuota).
    const ganancia = valorPozosUSD(p, e, o, a, 1) / 4;
    const dp = deudaPosible(p, e, o, a, precio, ganancia);
    const monto = dp.maximo;
    if (monto > 0) {
      crearDeuda(p, e, a, monto, dp.tasa, false);
    }
    // Y quien vende los pozos viejos (que se saca de encima el costo de taparlos algún día) deja pagar una parte
    // en cuotas trimestrales durante tres años.
    const vendedor = parteVendedor(precio, monto);
    const nombreBien = `Pozos de ${a.nombre}`;
    registrar(e.libro, p.semana, `Compra: ${nombreBien}`, [
      { cuenta: 'activoFijo', monto: precio },
      { cuenta: 'caja', monto: -(precio - vendedor) },
      { cuenta: 'cuentasPorPagar', monto: -vendedor },
    ], 'inversion');
    let asignado = 0;
    for (let i = 1; i <= 12; i++) {
      const m = i === 12 ? vendedor - asignado : Math.floor(vendedor / 12);
      asignado += m;
      if (m > 0) e.tesoreria.aPagar.push({ semana: p.semana + i * 13, monto: m, concepto: `${nombreBien}: cuota ${i} de 12 al vendedor`, cuenta: 'cuentasPorPagar' });
    }
    e.bienes.push({ id: nuevoId(p, 'b'), nombre: nombreBien, costo: precio, vidaMeses: P.reservasAnios * 12, mesesUsados: 0 });
    a.bienId = e.bienes[e.bienes.length - 1].id;
    comprarBien(p, e, 'Herramientas, medidores y equipo de seguridad (la camioneta se alquila)', camioneta, 60, { iva: true });
    gastar(p, e, 'gastosGenerales', tramites, 'Escribanía, permisos ambientales y transferencia de la concesión', { iva: true });
    return;
  }
  comprarBien(p, e, 'Computadoras, software de diseño y medición del recurso', redondear(desdeUSD(p, e.pais, 8_000, 'software')), 36, { iva: true });
  // Opción sobre el terreno y primeros estudios del primer proyecto.
  const a = o.activos[0];
  const primera = redondear(desarrolloTotal(p, e, a.mw) * 0.2);
  gastar(p, e, 'gastosGenerales', primera, `Desarrollo de ${a.nombre}: opción sobre el terreno y medición del sol`, { iva: true });
  a.desarrolloGastado += primera;
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  o.semana = semanaVacia();
  const tipo = tipoEnergia(e);
  const sucesos = tipo === 'petroleo' ? semanaPetroleo(p, e, o, az) : semanaRenovable(p, e, o, az);
  marcaSemana(p, e);
  for (const x of o.ofertas) x.semanasVence--;
  const vencidas = o.ofertas.filter((x) => x.semanasVence <= 0);
  o.ofertas = o.ofertas.filter((x) => x.semanasVence > 0);
  if (vencidas.some((x) => x.tipo === 'compra')) sucesos.push({ tipo: 'mercado', titulo: 'Se venció una oferta por tu proyecto', texto: 'El comprador se fue con otro proyecto.', frena: false });
  if (o.golpe.semanas > 0 && --o.golpe.semanas <= 0) o.golpe = { factor: 1, semanas: 0, motivo: '' };
  if (o.congelado.semanas > 0 && --o.congelado.semanas <= 0) {
    o.congelado = { semanas: 0, factor: 1 };
    sucesos.push({ tipo: 'mercado', titulo: 'Se termina el precio congelado', texto: 'Volvés a cobrar el precio del mercado.', frena: false });
  }
  if (o.huelga > 0 && --o.huelga <= 0) sucesos.push({ tipo: 'mercado', titulo: 'Terminó el paro', texto: 'Se firmó el acuerdo y se vuelve a producir.', frena: false });
  o.mesActual.ventas += o.semana.ventas;
  o.mesActual.produccion += o.semana.produccion;
  o.mesActual.costoOperacion += o.semana.costo;
  o.mesActual.instalaciones += o.semana.instalaciones;
  return sucesos;
}

function marcaSemana(p: EstadoPartida, e: Empresa): void {
  const D = datosEne(e);
  const poblacion = 20_000;
  let alcance = 0;
  for (const canal of D.canales) {
    const ef = efectoCanal(p, e, canal, poblacion, 1);
    alcance += (ef.contactos / poblacion) * canal.construyeMarca * 0.5;
  }
  actualizarConocimiento(e, alcance, 0.004);
}

/** Cobra lo vendido y registra regalías; devuelve lo vendido. */
function venderEnergia(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: ActivoEnergia, usd: number, concepto: string): Centavos {
  const D = datosEne(e);
  const monto = redondear(deUSD(p, e.pais, usd));
  if (monto <= 0) return 0;
  const plazo = e.rubro === 'petroleo' && e.cliente === 'traders' ? 2 : D.plazoCobro[e.pais];
  vender(p, e, monto, concepto, { plazoSemanas: plazo, origen: e.rubro === 'petroleo' ? 'refinerias' : 'energia' });
  const regalias = redondear(monto * D.regalias[e.pais]);
  // (se pagan a fin de mes junto con los otros impuestos sobre lo facturado)
  if (regalias > 0) mover(e.libro, p.semana, e.rubro === 'petroleo' ? `Regalías de ${a.nombre}` : `Tasas sobre la energía de ${a.nombre}`, 'impuestosVentas', 'impuestosAPagar', regalias);
  a.ventasSemana += monto;
  a.ingresos += monto;
  o.semana.ventas += monto;
  return monto;
}

/** Capacidad de ingeniería: estimulaciones y pozos propios que se pueden llevar a la vez. */
export function capacidadIngenieria(p: EstadoPartida, e: Empresa): number {
  return capacidadArea(p, e, 'ingenieria').valor;
}

export function trabajosIngenieria(o: EstadoEnergia): number {
  return o.activos.filter((a) => (a.clase === 'maduro' && a.semanasObra > 0) || (a.clase === 'relleno' && a.etapa === 'perforacion')).length;
}

/** Operarios que hacen falta para recorrer los pozos. */
export function operariosNecesarios(o: EstadoEnergia): number {
  const propios = enOperacion(o).filter((a) => a.clase !== 'noConvencional' && a.clase !== 'exploratorio');
  return propios.reduce((s, a) => s + a.pozos, 0) / datosPet().pozosPorOperario;
}

function semanaPetroleo(p: EstadoPartida, e: Empresa, o: EstadoEnergia, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const P = datosPet();
  const D = datosEne(e);
  const aj = D.ajusteSegmento[e.segmento];
  const moneda = monedaDe(e.pais);
  const necesarios = operariosNecesarios(o);
  const capCampo = capacidadArea(p, e, 'campo').valor;
  const cobertura = necesarios > 0 ? limitar(capCampo / necesarios, 0.2, 1.3) : 1;
  const mant = o.mantenimiento === 'preventivo' ? 0.6 : o.mantenimiento === 'minimo' ? 1.6 : 1;
  const ger = bonusCargo(e, 'operaciones');
  const probFalla = P.fallaSemana * aj.fallas * mant * (1 - ger * 0.5) * (cobertura < 1 ? 1 / cobertura : 1);
  const probArreglo = limitar(0.45 * o.equipos * Math.min(1, cobertura) * (1 + ger), 0.05, 0.95);
  const gas = precioGasUSD(p, e);
  let barrilesTot = 0;
  let precioPond = 0;
  for (const a of o.activos) {
    a.ventasSemana = 0;
    a.produccionSemana = 0;
    if (a.etapa === 'operacion') {
      const ajeno = a.clase === 'noConvencional';
      // Fallas y reparaciones (los no convencionales los opera el socio).
      if (!ajeno) {
        let nuevas = 0;
        for (let i = 0; i < a.pozos - a.parados; i++) if (sucede(az, probFalla)) nuevas++;
        a.parados += nuevas;
        let arreglados = 0;
        for (let i = 0; i < a.parados - nuevas; i++) if (sucede(az, probArreglo)) arreglados++;
        if (arreglados > 0) {
          a.parados -= arreglados;
          const costo = redondear(deUSD(p, e.pais, P.reparacionUSD[e.pais] * arreglados / o.equipos ** 0.5));
          gastar(p, e, 'costoVentas', costo, `Reparación de ${arreglados} pozo(s) en ${a.nombre} (equipo de pulling)`, { iva: true, plazoSemanas: 4 });
          o.semana.costo += costo;
        }
      }
      const activos = a.pozos - a.parados;
      const huelga = o.huelga > 0 && e.pais === 'AR' ? 0 : 1;
      const barrilesDia = activos * a.porPozo * huelga;
      const barriles = Math.min(a.reservas, barrilesDia * 7);
      a.reservas = Math.max(0, a.reservas - barriles);
      a.porPozo *= Math.pow(1 - a.declinacion, 1 / 52);
      a.declinacion = a.declinacionFinal + (a.declinacion - a.declinacionFinal) * Math.pow(0.5, 1 / 52);
      a.produccionSemana = barriles;
      const propios = barriles * a.parte;
      if (propios > 0) {
        const precio = precioBarrilUSD(e, o, a.calidad);
        const usd = propios * (precio + P.gasPorBarril * gas);
        venderEnergia(p, e, o, a, usd, `Crudo y gas de ${a.nombre}`);
        barrilesTot += propios;
        precioPond += propios * precio;
      }
      // Costo de operar: fijo por pozo (aunque esté parado se recorre) y por barril.
      const mantCosto = o.mantenimiento === 'preventivo' ? 1.2 : o.mantenimiento === 'minimo' ? 0.85 : 1;
      const fijoUSD = ajeno ? 0 : (a.pozos * P.costoPozoMesUSD[e.pais] * aj.costo * mantCosto) / 4.33;
      const variableUSD = propios * (ajeno ? P.noConvencional.costoBarrilUSD[e.pais] : P.costoBarrilUSD[e.pais]);
      const costo = redondear(deUSD(p, e.pais, fijoUSD + variableUSD));
      if (costo > 0) {
        gastar(p, e, 'costoVentas', costo, ajeno ? `Costos del operador en ${a.nombre} (tu parte)` : `Operación de los pozos de ${a.nombre}`, { iva: true, plazoSemanas: 4 });
        o.semana.costo += costo;
      }
      // Estimulación en curso.
      if (a.clase === 'maduro' && a.semanasObra > 0 && --a.semanasObra <= 0) sucesos.push(...terminarEstimulacion(p, e, o, a, az));
      if (a.reservas <= 0 && a.pozos > 0) {
        sucesos.push({ tipo: 'alerta', titulo: `Se agotaron las reservas de ${a.nombre}`, texto: 'Los pozos ya no dan nada: hay que taparlos (abandono). Mientras tanto siguen costando.', frena: true });
        a.reservas = 0;
      }
    } else if (a.etapa === 'perforacion' || a.etapa === 'exploracion') {
      // Espera del equipo de perforación y después la obra (se paga a medida que se perfora).
      if (a.semanasConexion > 0) {
        a.semanasConexion--;
        continue;
      }
      const pago = Math.min(a.capex - a.gastado, redondear(a.capex / Math.max(1, a.semanasObraTotal)));
      if (pago > 0) {
        if (e.libro.saldos.caja < pago) {
          if (a.semanasObra === a.semanasObraTotal || p.semana % 4 === 0) sucesos.push({ tipo: 'alerta', titulo: `Falta plata para ${a.nombre}`, texto: `Esta semana hay que pagar ${formatoMoneda(pago, moneda)} y no hay caja: el equipo espera (y cobra igual el día parado).`, frena: false });
          gastar(p, e, 'costoVentas', redondear(pago * 0.05), `Equipo parado en ${a.nombre}`, { iva: true });
          continue;
        }
        mover(e.libro, p.semana, `Perforación de ${a.nombre}`, 'inventario', 'caja', pago, 'inversion');
        a.gastado += pago;
      }
      if (--a.semanasObra <= 0) sucesos.push(...terminarPozo(p, e, o, a, az));
    } else if (a.etapa === 'construccion') {
      // Desarrollo de un hallazgo: obra de un año.
      const pago = Math.min(a.capex - a.gastado, redondear(a.capex / Math.max(1, a.semanasObraTotal)));
      if (pago > 0 && e.libro.saldos.caja < pago) {
        if (p.semana % 4 === 0) sucesos.push({ tipo: 'alerta', titulo: `Falta plata para desarrollar ${a.nombre}`, texto: `Esta semana hay que pagar ${formatoMoneda(pago, moneda)}: la obra se frena hasta que haya caja.`, frena: false });
        continue;
      }
      if (pago > 0) {
        mover(e.libro, p.semana, `Desarrollo de ${a.nombre}`, 'inventario', 'caja', pago, 'inversion');
        a.gastado += pago;
      }
      if (--a.semanasObra <= 0) {
        activarActivo(p, e, a, `Pozos de ${a.nombre}`, Math.round(datosPet().reservasAnios * 12));
        a.etapa = 'operacion';
        a.semanaInicio = p.semana;
        o.experiencia += a.pozos * a.parte;
        sucesos.push({ tipo: 'empresa', titulo: `${a.nombre} empieza a producir`, texto: `Terminó el desarrollo: ${a.pozos} pozos dan ${formatoNumero(a.porPozo * a.pozos, 0)} barriles por día (tu parte: ${formatoPorcentaje(a.parte, 0)}).`, frena: false });
      }
    }
  }
  // Cobertura: la diferencia entre el precio fijado y el del mercado, sobre la parte cubierta.
  if (o.cobertura.semanas > 0) {
    const precioHoy = precioBarrilUSD(e, o, 1) / Math.max(0.01, o.congelado.semanas > 0 ? o.congelado.factor : 1);
    const barrilesCubiertos = barrilesTot * o.cobertura.parte;
    const dif = redondear(deUSD(p, e.pais, (o.cobertura.precioUSD - precioHoy) * barrilesCubiertos));
    if (dif > 0) mover(e.libro, p.semana, 'Cobertura del precio: el banco te paga la diferencia', 'caja', 'otrosIngresos', dif);
    // (se le paga al banco a las dos semanas, como cualquier otra cuenta)
    else if (dif < 0) gastar(p, e, 'otrosGastos', -dif, 'Cobertura del precio: le pagás la diferencia al banco', { plazoSemanas: 2 });
    o.mesActual.cobertura += dif;
    if (--o.cobertura.semanas <= 0) {
      o.cobertura = { parte: 0, precioUSD: 0, semanas: 0 };
      sucesos.push({ tipo: 'mercado', titulo: 'Se terminó la cobertura', texto: 'Desde ahora cobrás el precio del mercado por todo lo que producís.', frena: false });
    }
  }
  o.semana.produccion = barrilesTot;
  if (barrilesTot > 0) o.mesActual.precioUSD = precioPond / barrilesTot;
  // Oficina, depósito y seguro ambiental.
  const pozos = pozosTotales(o);
  gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, 500 + 25 * pozos, 'alquileres') * MESES_POR_SEMANA), 'Oficina y depósito en el yacimiento', { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(deUSD(p, e.pais, 300 + 40 * pozos) * MESES_POR_SEMANA), 'Seguro ambiental, monitoreo y permisos', { iva: true });
  return sucesos;
}

function terminarEstimulacion(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: ActivoEnergia, az: EstadoAzar): Suceso[] {
  void p;
  void o;
  const P = datosPet();
  const exito = limitar(P.estimulacion.exito + bonusCargo(e, 'geologia') * 0.4, 0.2, 0.92);
  if (!sucede(az, exito)) return [{ tipo: 'empresa', titulo: `La estimulación en ${a.nombre} no funcionó`, texto: 'El pozo quedó igual que antes: la plata se perdió.', frena: false }];
  const mejora = entre(az, P.estimulacion.mejora[0], P.estimulacion.mejora[1]);
  const extra = a.porPozo * (mejora - 1);
  a.porPozo += extra / Math.max(1, a.pozos);
  a.reservas += extra * 365 * P.reservasAnios * 0.6;
  return [{ tipo: 'empresa', titulo: `Funcionó la estimulación en ${a.nombre}`, texto: `El pozo pasó a dar ${formatoNumero(mejora, 1)} veces lo de antes: ${formatoNumero(extra, 1)} barriles más por día.`, frena: false }];
}

function terminarPozo(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: ActivoEnergia, az: EstadoAzar): Suceso[] {
  const P = datosPet();
  const moneda = monedaDe(e.pais);
  const geo = bonusCargo(e, 'geologia');
  if (a.clase === 'exploratorio') {
    const exito = limitar(P.exploracion.exito + geo * 0.3, 0.05, 0.5);
    if (!sucede(az, exito)) {
      mover(e.libro, p.semana, `Pozo exploratorio seco en ${a.nombre}`, 'otrosGastos', 'inventario', a.gastado);
      a.gastado = 0;
      a.etapa = 'cerrado';
      return [{ tipo: 'alerta', titulo: `Pozo seco en ${a.nombre}`, texto: `No había petróleo (pasa en tres de cada cuatro pozos exploratorios). Se pierden los ${formatoMoneda(a.capex, moneda)} que pusiste.`, frena: true }];
    }
    a.reservas = Math.round(entre(az, P.exploracion.reservas[0], P.exploracion.reservas[1]));
    a.etapa = 'listo';
    // Lo invertido queda como parte del hallazgo hasta que se desarrolle o se venda.
    return [{ tipo: 'empresa', titulo: `¡Encontraron petróleo en ${a.nombre}!`, texto: `El pozo exploratorio encontró unos ${formatoNumero(a.reservas / 1_000_000, 1)} millones de barriles (tu parte: ${formatoPorcentaje(a.parte, 0)}). Ahora hay que decidir: desarrollarlo (perforar los pozos de producción) o vender tu parte.`, frena: true }];
  }
  const D = a.clase === 'noConvencional' ? P.noConvencional : P.relleno;
  const exito = a.clase === 'noConvencional' ? 0.97 : limitar(P.relleno.exito + geo * 0.2, 0.5, 0.98);
  if (!sucede(az, exito)) {
    mover(e.libro, p.semana, `Pozo seco en ${a.nombre}`, 'otrosGastos', 'inventario', a.gastado);
    a.gastado = 0;
    a.etapa = 'cerrado';
    return [{ tipo: 'alerta', titulo: `El pozo nuevo en ${a.nombre} salió seco`, texto: `No dio petróleo que valga la pena sacar. Se pierden ${formatoMoneda(a.capex, moneda)}.`, frena: true }];
  }
  a.pozos = 1;
  a.porPozo = entre(az, D.porPozo[0], D.porPozo[1]) * (1 + geo * 0.2);
  a.declinacion = D.declinacion;
  a.declinacionFinal = a.clase === 'noConvencional' ? 0.12 : 0.1;
  a.reservas = a.porPozo * 365 * D.reservasAnios;
  a.etapa = 'operacion';
  a.semanaInicio = p.semana;
  activarActivo(p, e, a, `Pozo ${a.nombre}`, Math.round(D.reservasAnios * 12 * 1.5));
  o.experiencia += a.parte;
  return [{ tipo: 'empresa', titulo: `Nuevo pozo en producción: ${a.nombre}`, texto: `Arrancó dando ${formatoNumero(a.porPozo, 0)} barriles por día${a.parte < 1 ? ` (tu parte: ${formatoPorcentaje(a.parte, 0)})` : ''}. Los primeros meses cae rápido.`, frena: false }];
}

/** Pasa la obra en curso (inventario) a un bien de uso que se amortiza. */
function activarActivo(p: EstadoPartida, e: Empresa, a: ActivoEnergia, nombre: string, meses: number): void {
  if (a.gastado <= 0) return;
  mover(e.libro, p.semana, `Terminado: ${nombre}`, 'activoFijo', 'inventario', a.gastado);
  const id = nuevoId(p, 'b');
  e.bienes.push({ id, nombre, costo: a.gastado, vidaMeses: Math.max(12, meses), mesesUsados: 0 });
  a.bienId = id;
  a.gastado = 0;
}

// ---------------- Solar y baterías: semana ----------------

/** Demanda de instalaciones en techos de empresas (técnicos por semana). */
export function demandaInstalacion(p: EstadoPartida, e: Empresa, o: EstadoEnergia): number {
  const R = datosRen(e);
  if (!R.instalacion) return 0;
  const ep = p.mundo.paises[e.pais];
  return R.instalacion.maximo * (1 + Math.min(20, o.experiencia) * 0.05 + e.marketing.conocimiento * 3) * efectoEconomia(ep, 0.8) * mercadoEpoca(p, e.rubro) * o.golpe.factor;
}

/** Técnicos que hacen falta para mantener los parques andando. */
export function tecnicosNecesarios(e: Empresa, o: EstadoEnergia): number {
  return enOperacion(o).reduce((s, a) => s + a.mw, 0) / datosRen(e).mwPorTecnico;
}

function semanaRenovable(p: EstadoPartida, e: Empresa, o: EstadoEnergia, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const R = datosRen(e);
  const D = datosEne(e);
  const moneda = monedaDe(e.pais);
  const aj = D.ajusteSegmento[e.segmento];
  const esSolar = e.rubro === 'solar';
  // --- Desarrollo: el trabajo del equipo se reparte entre los proyectos en papeles. ---
  const enDes = o.activos.filter((a) => a.etapa === 'desarrollo');
  const capDes = capacidadArea(p, e, 'desarrollo').valor * (1 + bonusCargo(e, 'desarrollo') * 0.6);
  for (const a of enDes) {
    const parte = capDes / enDes.length;
    const antes = a.trabajo;
    a.trabajo = Math.min(a.trabajoTotal, a.trabajo + parte * o.golpe.factor ** 0);
    // 30% del desarrollo de afuera se paga a medida que avanza.
    const total = desarrolloTotal(p, e, a.mw);
    const pago = redondear(total * 0.3 * ((a.trabajo - antes) / Math.max(1, a.trabajoTotal)));
    if (pago > 0) {
      gastar(p, e, 'gastosGenerales', pago, `Desarrollo de ${a.nombre}: estudios y permisos`, { iva: true, plazoSemanas: 4 });
      a.desarrolloGastado += pago;
    }
    // Permiso ambiental a mitad de camino.
    if (!a.ambiental && a.trabajo >= a.trabajoTotal * 0.5) {
      if (sucede(az, R.probAmbiental)) {
        a.ambiental = true;
        a.probabilidad = R.probConexion[e.pais];
      } else {
        a.etapa = 'cerrado';
        sucesos.push({ tipo: 'alerta', titulo: `Rechazaron el permiso ambiental de ${a.nombre}`, texto: `El proyecto se cae: había aves migratorias, un humedal o vecinos con buenos abogados. Se pierde lo gastado (${formatoMoneda(a.desarrolloGastado, moneda)}).`, frena: true });
        continue;
      }
    }
    if (a.trabajo >= a.trabajoTotal - 1e-9) {
      // Se pide la conexión: estudios de la red y depósito (una quinta parte del desarrollo).
      const r = R.conexionSemanas[e.pais];
      a.etapa = 'conexion';
      a.semanasConexion = Math.round(entre(az, r[0], r[1]) * (1 - bonusCargo(e, 'desarrollo') * 0.4));
      const deposito = redondear(total * 0.2);
      gastar(p, e, 'gastosGenerales', deposito, `Pedido de conexión de ${a.nombre}: estudios de la red y depósito`, { iva: true, plazoSemanas: 2 });
      a.desarrolloGastado += deposito;
      sucesos.push({ tipo: 'empresa', titulo: `${a.nombre}: se pidió la conexión a la red`, texto: `Terminaron los papeles. Ahora la red estudia si hay lugar: tarda unas ${a.semanasConexion} semanas y no siempre dice que sí (${formatoPorcentaje(a.probabilidad, 0)} de chances).`, frena: false });
    }
  }
  // --- Conexión: espera y respuesta de la red. ---
  for (const a of o.activos.filter((x) => x.etapa === 'conexion')) {
    if (--a.semanasConexion > 0) continue;
    const prob = limitar(a.probabilidad + bonusCargo(e, 'desarrollo') * 0.25, 0.2, 0.97);
    if (sucede(az, prob)) {
      a.etapa = 'listo';
      a.probabilidad = 1;
      sucesos.push({ tipo: 'empresa', titulo: `${a.nombre} está listo para construir`, texto: 'La red aprobó la conexión. Ahora podés venderlo, construirlo con un préstamo del proyecto o buscar un contrato primero (con contrato, el banco presta más y vale más).', frena: true });
    } else {
      a.etapa = 'cerrado';
      sucesos.push({ tipo: 'alerta', titulo: `La red no tiene lugar para ${a.nombre}`, texto: `Las líneas de la zona están llenas: el proyecto se cae. Se pierde lo gastado en desarrollarlo (${formatoMoneda(a.desarrolloGastado, moneda)}).`, frena: true });
    }
  }
  // --- Obra ---
  for (const a of o.activos.filter((x) => x.etapa === 'construccion')) {
    const pago = Math.min(a.capex - a.gastado, redondear(a.capex / Math.max(1, a.semanasObraTotal)));
    if (pago > 0 && e.libro.saldos.caja < pago) {
      if (p.semana % 4 === 0) sucesos.push({ tipo: 'alerta', titulo: `Falta plata para la obra de ${a.nombre}`, texto: `Esta semana hay que pagar ${formatoMoneda(pago, moneda)} y no alcanza la caja: la obra se frena (y el préstamo cobra intereses igual).`, frena: false });
      continue;
    }
    if (pago > 0) {
      mover(e.libro, p.semana, `Obra de ${a.nombre}`, 'inventario', 'caja', pago, 'inversion');
      a.gastado += pago;
    }
    if (--a.semanasObra <= 0) sucesos.push(...terminarObra(p, e, o, a));
  }
  // --- Operación ---
  const necesarios = tecnicosNecesarios(e, o);
  const capOp = capacidadArea(p, e, 'operacion').valor * (1 + bonusCargo(e, 'tecnico') * 0.3);
  const enInst = esSolar ? Math.max(0, Math.min(o.instalacion, capOp - necesarios, demandaInstalacion(p, e, o))) : 0;
  const coberturaTec = necesarios > 0 ? limitar((capOp - enInst) / necesarios, 0, 1.2) : 1;
  const mant = o.mantenimiento === 'preventivo' ? 0.5 : o.mantenimiento === 'minimo' ? 1.8 : 1;
  const disponibilidad = limitar(0.995 - (1 - Math.min(1, coberturaTec)) * 0.15 - 0.004 * mant * aj.fallas, 0.6, 0.998);
  const clima = esSolar ? limitar(1 + 0.12 * normal(az), 0.6, 1.3) : 1;
  const est = estacional(p, e, R.estacionalidad);
  let mwhTot = 0;
  let precioPond = 0;
  for (const a of o.activos) {
    a.ventasSemana = 0;
    a.produccionSemana = 0;
    if (a.etapa !== 'operacion') continue;
    // Averías chicas (inversores, celdas): más con mantenimiento mínimo y equipos baratos.
    if (a.semanasAveria > 0 && --a.semanasAveria <= 0) a.averiado = 0;
    if (a.averiado === 0 && sucede(az, 0.006 * mant * aj.fallas)) {
      a.averiado = entre(az, 0.05, 0.2);
      a.semanasAveria = Math.round(entre(az, 2, 5));
      const arreglo = redondear(deUSD(p, e.pais, a.mw * 600 * a.averiado * 10));
      gastar(p, e, 'costoVentas', arreglo, `Reparación en ${a.nombre} (inversores y repuestos)`, { iva: true, plazoSemanas: 4 });
      o.semana.costo += arreglo;
    }
    const disp = disponibilidad * (1 - a.averiado) * (o.huelga > 0 ? 0.9 : 1);
    let usd = 0;
    let mwh: number;
    let precioMWh: number;
    if (esSolar) {
      mwh = a.mw * 168 * R.factorCapacidad[e.pais] * (a.seguimiento ? R.seguimiento.produccion : 1) * est * clima * a.salud * disp;
      precioMWh = a.contrato ? a.contrato.precioUSD * (o.congelado.semanas > 0 ? o.congelado.factor : 1) : R.mercadoUSD[e.pais] * o.precio * (2 - est) ** 0.5;
      usd = mwh * precioMWh;
      a.salud *= Math.pow(1 - R.degradacion, 1 / 52);
    } else {
      const ef = R.eficiencia ?? 0.87;
      mwh = a.mw * a.horas * a.salud * ef * o.ciclos * 7 * disp;
      const spread = R.mercadoUSD[e.pais] * o.precio * est * (a.horas > 2 ? 0.85 : 1) * (o.ciclos > 1 ? 0.8 : 1);
      precioMWh = spread * capturaBaterias(p, e);
      const capacidad = a.contrato ? (a.contrato.precioUSD * (o.congelado.semanas > 0 ? o.congelado.factor : 1) * a.mw * disp) / 4.33 : ((R.disponibilidadUSD?.[e.pais] ?? 0) * o.precio * a.mw * disp) / 4.33;
      usd = mwh * precioMWh + capacidad;
      a.salud = Math.max(0.5, a.salud - (R.degradacion * o.ciclos * (o.ciclos > 1 ? 0.9 : 1)) / 52);
    }
    a.produccionSemana = mwh;
    const propios = usd * a.parte;
    if (propios > 0) venderEnergia(p, e, o, a, propios, esSolar ? `Energía de ${a.nombre}` : `Baterías ${a.nombre}: diferencia de precios y capacidad`);
    mwhTot += mwh * a.parte;
    precioPond += mwh * a.parte * (usd / Math.max(1, mwh));
    // Operación y mantenimiento (seguros, limpieza, vigilancia, repuestos).
    const om = redondear(deUSD(p, e.pais, (R.omUSD[e.pais] * a.mw * a.parte * (o.mantenimiento === 'preventivo' ? 1.15 : o.mantenimiento === 'minimo' ? 0.85 : 1)) / 52));
    gastar(p, e, 'costoVentas', om, `Operación y mantenimiento de ${a.nombre}`, { iva: true, plazoSemanas: 4 });
    o.semana.costo += om;
    // Contrato que vence.
    if (a.contrato && --a.contrato.semanas <= 0) {
      a.contrato = null;
      sucesos.push({ tipo: 'mercado', titulo: `Venció el contrato de ${a.nombre}`, texto: 'Desde ahora vende al precio del mercado (o buscás otro contrato).', frena: true });
    }
    // Crédito fiscal (se vende a un banco unos meses después de terminar).
    if (a.subsidioPorCobrar > 0 && p.semana >= a.semanaSubsidio) {
      mover(e.libro, p.semana, `Crédito fiscal de ${a.nombre} (vendido a un banco)`, 'caja', 'otrosIngresos', a.subsidioPorCobrar);
      sucesos.push({ tipo: 'empresa', titulo: `Cobraste el crédito fiscal de ${a.nombre}`, texto: `Entraron ${formatoMoneda(a.subsidioPorCobrar, moneda)}.`, frena: false });
      a.subsidioPorCobrar = 0;
    }
  }
  o.semana.produccion = mwhTot;
  if (mwhTot > 0) o.mesActual.precioUSD = precioPond / mwhTot;
  // Techos solares para empresas.
  if (esSolar && enInst > 0 && R.instalacion) {
    const monto = redondear(deUSD(p, e.pais, R.instalacion.semanaUSD[e.pais] * enInst) * (e.pais === 'AR' ? 1 : 1));
    vender(p, e, monto, 'Instalaciones en techos de empresas', { plazoSemanas: 5, origen: 'instalaciones' });
    gastar(p, e, 'costoVentas', redondear(monto * R.instalacion.materiales), 'Paneles, inversores y estructuras de los techos', { iva: true, plazoSemanas: 3 });
    o.semana.ventas += monto;
    o.semana.instalaciones += monto;
  }
  const gente = e.equipo.areas.reduce((s, x) => s + personas(x), 0) + 1;
  gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, 300 * Math.max(2, gente), 'alquileres') * MESES_POR_SEMANA), 'Oficina', { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 400 + 60 * vigentes(o).length, 'servicios') * MESES_POR_SEMANA), 'Abogados, ingeniería externa y seguros', { iva: true });
  return sucesos;
}

function terminarObra(p: EstadoPartida, e: Empresa, o: EstadoEnergia, a: ActivoEnergia): Suceso[] {
  const R = datosRen(e);
  const moneda = monedaDe(e.pais);
  activarActivo(p, e, a, e.rubro === 'solar' ? `Parque solar ${a.nombre}` : `Baterías ${a.nombre}`, R.vidaAnios * 12);
  a.etapa = 'operacion';
  a.semanaInicio = p.semana;
  a.salud = 1;
  o.experiencia += a.mw * a.parte / 10 + 1;
  // Termina el período de gracia: la cuota pasa a pagar capital.
  const pr = a.prestamoId ? e.financiamiento.prestamos.find((x) => x.id === a.prestamoId) : undefined;
  if (pr) {
    pr.mesesRestantes = datosEne(e).deuda.anios * 12;
    pr.cuotaMensual = cuotaFrancesa(pr.saldo, pr.tasaAnual, pr.mesesRestantes);
  }
  if (o.subsidio > 0) {
    a.subsidioPorCobrar = redondear(a.capex * o.subsidio * a.parte * 0.92);
    a.semanaSubsidio = p.semana + 13;
  }
  return [{
    tipo: 'empresa',
    titulo: `${a.nombre} ya produce`,
    texto: `Terminó la obra: ${formatoNumero(a.mw, 0)} MW${e.rubro === 'baterias' ? ` y ${formatoNumero(a.horas, 0)} horas` : ''} conectados a la red${a.contrato ? ', con contrato' : ', vendiendo al precio del mercado'}.${a.subsidioPorCobrar > 0 ? ` En unos tres meses entra el crédito fiscal (${formatoMoneda(a.subsidioPorCobrar, moneda)}).` : ''}`,
    frena: false,
  }];
}

// ---------------- Cierre del mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const D = datosEne(e);
  const sucesos: Suceso[] = [];
  const tipo = tipoEnergia(e);
  o.meses.push(o.mesActual);
  if (o.meses.length > 36) o.meses.shift();
  o.mesActual = mesVacio();
  // Precios: el petróleo se mueve mucho; la electricidad menos; la diferencia entre horas baja a medida que se instalan baterías.
  if (tipo === 'petroleo') {
    o.precio = limitar(Math.exp(Math.log(o.precio) * 0.93 + 0.085 * normal(az)), 0.35, 2.2);
    o.equipos = limitar(o.equipos * 0.7 + (1 / (1 + Math.max(0, o.precio - 1) * 0.9)) * 0.3, 0.4, 1.2);
  } else if (tipo === 'solar') {
    o.precio = limitar(Math.exp(Math.log(o.precio) * 0.9 + 0.05 * normal(az)), 0.6, 1.6);
    o.costoEquipos = Math.max(0.6, o.costoEquipos * Math.pow(0.97, 1 / 12));
  } else {
    const anios = (p.semana - e.semanaFundacion) / 52;
    const objetivo = Math.max(0.6, 1 - (e.pais === 'US' ? 0.03 : 0.01) * anios);
    o.precio = limitar(Math.exp(Math.log(o.precio) * 0.85 + Math.log(objetivo) * 0.15 + 0.08 * normal(az)), 0.4, 2);
    o.costoEquipos = Math.max(0.55, o.costoEquipos * Math.pow(0.96, 1 / 12));
  }
  // Deuda en dólares: en la Argentina, el saldo en pesos sigue al tipo de cambio.
  const tc = p.mundo.paises[e.pais].tipoDeCambio;
  for (const pr of e.financiamiento.prestamos) {
    if (!pr.dolares) continue;
    const ratio = tc / pr.dolares.tipoDeCambio;
    pr.dolares.tipoDeCambio = tc;
    if (Math.abs(ratio - 1) < 1e-6 || pr.saldo <= 0) continue;
    const ajuste = redondear(pr.saldo * (ratio - 1));
    if (ajuste === 0) continue;
    if (ajuste > 0) mover(e.libro, p.semana, 'Diferencia de cambio de la deuda en dólares', 'otrosGastos', 'deudaBancaria', ajuste);
    else mover(e.libro, p.semana, 'Diferencia de cambio de la deuda en dólares', 'deudaBancaria', 'otrosIngresos', -ajuste);
    pr.saldo += ajuste;
    pr.capitalInicial = redondear(pr.capitalInicial * ratio);
    pr.cuotaMensual = redondear(pr.cuotaMensual * ratio);
  }
  // Ofertas del mes.
  sucesos.push(...ofertasDelMes(p, e, o, az));
  // Competidores.
  const m = e.mercados[0];
  if (m) {
    const ult = o.meses[o.meses.length - 1];
    const ventasUSD = aUSD(p, e.pais, ult?.ventas ?? 0) * 12;
    m.participacion = limitar(ventasUSD / Math.max(1, D.mercadoUSD * (e.pais === 'US' ? 0.01 : 0.002)), 0, 1);
    for (const c of competidoresActivos(m)) c.ventasSemana = (D.mercadoUSD * 0.0001 * c.participacion) / 52;
    sucesos.push(...mesCompetidores(p, m, {
      precioRelativo: 1,
      calidad: 50 + Math.min(30, o.experiencia),
      participacion: m.participacion,
      participacionHaceUnAnio: m.participacion,
      ventasSemanaUSDReferencia: 20_000,
    }, az, D.nombresCompetidores, D.calidadCompetidores, 0, e.pais === 'US' ? 5_000_000 : 2_000_000));
  }
  return sucesos;
}

function ofertasDelMes(p: EstadoPartida, e: Empresa, o: EstadoEnergia, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const conocido = e.marketing.conocimiento;
  if (e.rubro === 'petroleo') {
    const P = datosPet();
    // Pozos en venta: de otros productores que se achican o se van.
    if (o.ofertas.filter((x) => x.tipo === 'yacimiento').length < 2 && sucede(az, 0.3 + conocido * 0.6 + Math.min(0.2, o.experiencia / 200))) {
      const escala = Math.max(4, pozosTotales(o));
      const pozos = Math.max(2, Math.round(escala * entre(az, 0.4, 1.4)));
      const porPozo = entre(az, 1.5, 7);
      const calidad = elegir(az, [0.82, 0.93, 0.93, 0.99]);
      const reservas = pozos * porPozo * 365 * entre(az, 6, 11);
      const base = { clase: 'maduro' as const, porPozo, calidad, pozos, declinacion: P.declinacionMaduro, declinacionFinal: P.declinacionMaduro, reservas, parte: 1 };
      const precio = redondear(precioYacimiento(p, e, o, base) * entre(az, 0.85, 1.2));
      if (precio > 0) {
        const nombre = nombreNuevo(p, e, o, az);
        o.ofertas.push({ id: nuevoId(p, 'of'), tipo: 'yacimiento', nombre, pozos, porPozo, calidad, reservas, precio, semanasVence: 8 });
        sucesos.push({ tipo: 'mercado', titulo: `Se venden pozos en ${nombre}`, texto: `${pozos} pozos que dan ${formatoNumero(porPozo, 1)} barriles por día cada uno. Piden ${formatoMoneda(precio, moneda)}. La oferta vence en 8 semanas.`, frena: false });
      }
    }
    // Entrar como socio en un pozo no convencional o en uno exploratorio.
    const quiere = e.modelo === 'exploracion' ? 0.3 : 0.12;
    if (o.ofertas.filter((x) => x.tipo === 'socio').length < 1 && sucede(az, quiere + conocido * 0.2)) {
      const clase = sucede(az, 0.6) ? 'noConvencional' : 'exploratorio';
      const costo = clase === 'noConvencional' ? P.noConvencional.costoUSD[e.pais] : P.exploracion.costoUSD[e.pais];
      const precio = redondear(deUSD(p, e.pais, costo) * o.costoEquipos);
      const nombre = nombreNuevo(p, e, o, az);
      o.ofertas.push({ id: nuevoId(p, 'of'), tipo: 'socio', nombre, clase, precio, semanasVence: 8 });
      sucesos.push({
        tipo: 'mercado',
        titulo: clase === 'noConvencional' ? `Te ofrecen entrar como socio en un pozo no convencional (${nombre})` : `Buscan socios para un pozo exploratorio (${nombre})`,
        texto: clase === 'noConvencional'
          ? `El pozo cuesta ${formatoMoneda(precio, moneda)} y suele dar mucho petróleo el primer año. Podés poner una parte (desde el 5%).`
          : `El pozo cuesta ${formatoMoneda(precio, moneda)} y la mayoría sale seco; si encuentra, vale muchas veces lo puesto. Podés poner una parte (desde el 5%).`,
        frena: false,
      });
    }
    return sucesos;
  }
  const R = datosRen(e);
  for (const a of vigentes(o)) {
    // Contratos para proyectos listos, en obra o andando sin contrato.
    if (!a.contrato && (a.etapa === 'listo' || a.etapa === 'construccion' || a.etapa === 'operacion') && !o.ofertas.some((x) => x.tipo === 'contrato' && x.activoId === a.id)) {
      const base = e.cliente === 'mercado' ? 0.12 : 0.3;
      if (sucede(az, base + conocido * 0.4 + bonusCargo(e, 'finanzas') * 0.3)) {
        const cli = e.cliente === 'empresas' ? 1.06 : e.cliente === 'distribuidoras' || e.cliente === 'red' ? 0.95 : 1;
        const rango = R.aniosContrato[e.pais];
        const anios = Math.round(e.cliente === 'empresas' ? rango[0] : entre(az, rango[0], rango[1]));
        const precioUSD = R.contratoUSD[e.pais] * cli * entre(az, 0.9, 1.1) * Math.pow(o.precio, 0.4) * (e.rubro === 'baterias' ? factorHoras(a.horas) : 1);
        o.ofertas.push({ id: nuevoId(p, 'of'), tipo: 'contrato', nombre: a.nombre, activoId: a.id, precio: 0, precioUSD, anios, semanasVence: 6 });
        sucesos.push({ tipo: 'mercado', titulo: `Ofrecen un contrato para ${a.nombre}`, texto: `${formatoNumero(precioUSD, e.rubro === 'baterias' ? 0 : 1)} dólares ${e.rubro === 'baterias' ? 'por MW por mes' : 'por MWh'} durante ${anios} años. Vence en 6 semanas.`, frena: false });
      }
    }
    // Compradores para proyectos listos para construir.
    if (a.etapa === 'listo' && !o.ofertas.some((x) => x.tipo === 'compra' && x.activoId === a.id) && sucede(az, 0.3 + conocido * 0.3)) {
      const precio = redondear(valorProyectoListo(p, e, o, a) * a.parte * entre(az, 0.85, 1.2));
      o.ofertas.push({ id: nuevoId(p, 'of'), tipo: 'compra', nombre: a.nombre, activoId: a.id, precio, semanasVence: 8 });
      sucesos.push({ tipo: 'mercado', titulo: `Quieren comprarte ${a.nombre}`, texto: `Un fondo ofrece ${formatoMoneda(precio, moneda)} por el proyecto listo para construir. Vence en 8 semanas.`, frena: false });
    }
  }
  return sucesos;
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const activo = () => o.activos.find((x) => x.id === a.activoId);
  const tipo = tipoEnergia(e);
  switch (a.tipo) {
    case 'mantenimiento': {
      const v = a.valor;
      if (v !== 'minimo' && v !== 'normal' && v !== 'preventivo') return { ok: false, mensaje: 'Elegí un tipo de mantenimiento.' };
      o.mantenimiento = v;
      return { ok: true, mensaje: v === 'preventivo' ? 'Mantenimiento preventivo: cuesta más, pero se rompe menos.' : v === 'minimo' ? 'Mantenimiento mínimo: ahorrás, pero vas a tener más equipos parados.' : 'Mantenimiento normal.' };
    }
    // ---------- Petróleo ----------
    case 'comprarYacimiento': {
      if (tipo !== 'petroleo') return { ok: false, mensaje: 'Solo en petróleo.' };
      const of = o.ofertas.find((x) => x.id === a.ofertaId && x.tipo === 'yacimiento');
      if (!of) return { ok: false, mensaje: 'La oferta ya no está.' };
      const P = datosPet();
      const x = activoBase(p, of.nombre, 'maduro', 'operacion');
      x.pozos = of.pozos ?? 1;
      x.porPozo = of.porPozo ?? 1;
      x.calidad = of.calidad ?? 0.93;
      x.reservas = of.reservas ?? 0;
      x.declinacion = P.declinacionMaduro;
      x.declinacionFinal = P.declinacionMaduro;
      x.capex = of.precio;
      const pidoDeuda = limitar(num('deuda') || 0, 0, 1);
      const dp = deudaPosible(p, e, o, x, of.precio, valorPozosUSD(p, e, o, x, 1) / 4);
      const deuda = redondear(Math.min(dp.maximo, of.precio * pidoDeuda));
      const propio = of.precio - deuda;
      if (e.libro.saldos.caja + deuda < of.precio) return { ok: false, mensaje: `Te faltan ${formatoMoneda(of.precio - deuda - e.libro.saldos.caja, moneda)}: el banco presta hasta ${formatoMoneda(dp.maximo, moneda)} con los pozos como garantía.` };
      o.activos.push(x);
      o.siguienteNumero++;
      if (deuda > 0) {
        crearDeuda(p, e, x, deuda, dp.tasa, false);
      }
      comprarBien(p, e, `Pozos de ${x.nombre}`, of.precio, P.reservasAnios * 12, { iva: false });
      x.bienId = e.bienes[e.bienes.length - 1].id;
      gastar(p, e, 'gastosGenerales', redondear(of.precio * 0.02), `Abogados, escribanía e ingeniería de la compra de ${x.nombre}`, { iva: true });
      o.ofertas = o.ofertas.filter((y) => y !== of);
      o.experiencia += x.pozos * 0.2;
      return { ok: true, mensaje: `Compraste ${x.pozos} pozos en ${x.nombre} por ${formatoMoneda(of.precio, moneda)} (${formatoMoneda(propio, moneda)} tuyos${deuda > 0 ? ` y ${formatoMoneda(deuda, moneda)} del banco` : ''}).` };
    }
    case 'estimular': {
      if (tipo !== 'petroleo') return { ok: false, mensaje: 'Solo en petróleo.' };
      const x = activo();
      if (!x || x.etapa !== 'operacion' || x.clase === 'noConvencional') return { ok: false, mensaje: 'Elegí pozos tuyos que estén produciendo.' };
      if (x.semanasObra > 0) return { ok: false, mensaje: 'Ya hay una estimulación en marcha en esos pozos.' };
      const P = datosPet();
      const externo = trabajosIngenieria(o) >= Math.floor(capacidadIngenieria(p, e));
      if (externo && trabajosIngenieria(o) >= Math.floor(capacidadIngenieria(p, e)) + 1) return { ok: false, mensaje: 'Tus ingenieros están ocupados (y ya contrataste uno de afuera): esperá a que termine algo o sumá ingenieros.' };
      const costo = redondear(deUSD(p, e.pais, P.estimulacion.costoUSD[e.pais]) * o.costoEquipos * (externo ? 1.15 : 1) / Math.sqrt(o.equipos));
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Cuesta ${formatoMoneda(costo, moneda)} y no hay caja.` };
      comprarBien(p, e, `Estimulación de un pozo en ${x.nombre}`, costo, 60, { iva: true });
      x.semanasObra = P.estimulacion.semanas;
      return { ok: true, mensaje: `Se estimula un pozo de ${x.nombre} por ${formatoMoneda(costo, moneda)}${externo ? ' (con un ingeniero de afuera, 15% más caro)' : ''}. En ${P.estimulacion.semanas} semanas se sabe si funcionó (${formatoPorcentaje(limitar(P.estimulacion.exito + bonusCargo(e, 'geologia') * 0.4, 0.2, 0.92), 0)} de chances).` };
    }
    case 'perforar': {
      if (tipo !== 'petroleo') return { ok: false, mensaje: 'Solo en petróleo.' };
      const base = activo();
      if (!base || base.etapa !== 'operacion' || base.clase !== 'maduro') return { ok: false, mensaje: 'Se perfora en un yacimiento tuyo que ya produce.' };
      if (base.reservas < 50_000) return { ok: false, mensaje: 'Al yacimiento le quedan pocas reservas: no conviene perforar ahí.' };
      const P = datosPet();
      const externo = trabajosIngenieria(o) >= Math.floor(capacidadIngenieria(p, e));
      if (externo && trabajosIngenieria(o) >= Math.floor(capacidadIngenieria(p, e)) + 1) return { ok: false, mensaje: 'Tus ingenieros están ocupados: esperá a que termine algo o sumá ingenieros.' };
      const costo = redondear(deUSD(p, e.pais, P.relleno.costoUSD[e.pais]) * o.costoEquipos * (externo ? 1.1 : 1));
      if (e.libro.saldos.caja < costo * 0.3) return { ok: false, mensaje: `El pozo cuesta ${formatoMoneda(costo, moneda)}: necesitás tener al menos un 30% en caja para que arranque el equipo.` };
      const x = activoBase(p, `${base.nombre} ${o.siguienteNumero}`, 'relleno', 'perforacion');
      x.capex = costo;
      x.calidad = base.calidad;
      x.semanasConexion = Math.round(entre(az, 2, 8) / o.equipos);
      x.semanasObra = P.relleno.semanas;
      x.semanasObraTotal = P.relleno.semanas;
      x.probabilidad = limitar(P.relleno.exito + bonusCargo(e, 'geologia') * 0.2, 0.5, 0.98);
      // El pozo nuevo saca parte de las reservas del yacimiento.
      base.reservas = Math.max(0, base.reservas - 30_000);
      o.activos.push(x);
      o.siguienteNumero++;
      return { ok: true, mensaje: `Se contrató el equipo para perforar en ${base.nombre}: llega en unas ${x.semanasConexion} semanas y perfora ${P.relleno.semanas}. Cuesta ${formatoMoneda(costo, moneda)} (se paga a medida que perfora).` };
    }
    case 'entrarSocio': {
      if (tipo !== 'petroleo') return { ok: false, mensaje: 'Solo en petróleo.' };
      const of = o.ofertas.find((x) => x.id === a.ofertaId && x.tipo === 'socio');
      if (!of) return { ok: false, mensaje: 'La oferta ya no está.' };
      const parte = num('parte');
      if (!(parte >= 0.05 && parte <= 0.5)) return { ok: false, mensaje: 'Podés poner entre el 5% y el 50%.' };
      const P = datosPet();
      const costo = redondear(of.precio * parte);
      if (e.libro.saldos.caja < costo * 0.4) return { ok: false, mensaje: `Tu parte cuesta ${formatoMoneda(costo, moneda)}: el operador pide tener al menos un 40% a mano.` };
      const clase = of.clase ?? 'noConvencional';
      const x = activoBase(p, of.nombre, clase, clase === 'exploratorio' ? 'exploracion' : 'perforacion');
      x.parte = parte;
      x.capex = costo;
      x.calidad = 0.99;
      const sem = clase === 'exploratorio' ? P.exploracion.semanas : P.noConvencional.semanas;
      x.semanasConexion = Math.round(entre(az, 4, 12) / o.equipos);
      x.semanasObra = sem;
      x.semanasObraTotal = sem;
      x.probabilidad = clase === 'exploratorio' ? limitar(P.exploracion.exito + bonusCargo(e, 'geologia') * 0.3, 0.05, 0.5) : 0.97;
      o.activos.push(x);
      o.ofertas = o.ofertas.filter((y) => y !== of);
      o.siguienteNumero++;
      return { ok: true, mensaje: `Entraste con el ${formatoPorcentaje(parte, 0)} en ${x.nombre}: ponés ${formatoMoneda(costo, moneda)} a medida que se perfora (en unas ${x.semanasConexion + sem} semanas se sabe el resultado).` };
    }
    case 'desarrollarHallazgo': {
      const x = activo();
      if (!x || x.clase !== 'exploratorio' || x.etapa !== 'listo') return { ok: false, mensaje: 'Solo para un hallazgo que todavía no se desarrolló.' };
      const P = datosPet();
      const costo = redondear(deUSD(p, e.pais, x.reservas * x.parte * P.exploracion.desarrolloBarrilUSD) * o.costoEquipos);
      if (e.libro.saldos.caja < costo * 0.25) return { ok: false, mensaje: `Desarrollarlo te cuesta ${formatoMoneda(costo, moneda)} en un año: necesitás al menos un 25% en caja para empezar.` };
      x.capex = x.gastado + costo;
      x.etapa = 'construccion';
      x.semanasObra = 52;
      x.semanasObraTotal = 52;
      x.pozos = Math.max(4, Math.round(x.reservas / 400_000));
      x.porPozo = x.reservas / (365 * 7) / x.pozos;
      x.declinacion = 0.2;
      x.declinacionFinal = 0.1;
      return { ok: true, mensaje: `Se desarrolla ${x.nombre}: ${x.pozos} pozos de producción, plantas y ductos. Tu parte cuesta ${formatoMoneda(costo, moneda)} durante un año.` };
    }
    case 'cobertura': {
      if (tipo !== 'petroleo') return { ok: false, mensaje: 'Solo en petróleo.' };
      const parte = num('parte');
      const semanas = num('semanas');
      if (!(parte >= 0 && parte <= 0.8)) return { ok: false, mensaje: 'Podés cubrir hasta el 80% de lo que producís.' };
      if (parte === 0) {
        o.cobertura = { parte: 0, precioUSD: 0, semanas: 0 };
        return { ok: true, mensaje: 'Sin cobertura: cobrás el precio del mercado.' };
      }
      if (!(semanas === 26 || semanas === 52)) return { ok: false, mensaje: 'Se cubre por 6 meses o por un año.' };
      if (o.cobertura.semanas > 0) return { ok: false, mensaje: 'Ya tenés una cobertura vigente: esperá a que termine.' };
      // El banco fija un precio un poco por debajo del de hoy (más abajo cuanto más largo).
      const prima = (semanas === 52 ? 0.05 : 0.03) * (1 - bonusCargo(e, 'finanzas') * 0.5);
      const hoy = datosPet().precioBarrilUSD * o.precio * datosPet().precioPais[e.pais] * (1 - o.retenciones);
      o.cobertura = { parte, precioUSD: hoy * (1 - prima), semanas };
      return { ok: true, mensaje: `Fijaste el precio del ${formatoPorcentaje(parte, 0)} de tu producción en ${formatoNumero(o.cobertura.precioUSD, 1)} dólares el barril durante ${semanas === 52 ? 'un año' : 'seis meses'}. Si el petróleo baja, el banco te paga la diferencia; si sube, se la pagás vos.` };
    }
    case 'abandonar': {
      const x = activo();
      if (!x || x.etapa !== 'operacion' || tipo !== 'petroleo') return { ok: false, mensaje: 'Elegí pozos que estén produciendo.' };
      const P = datosPet();
      const costo = x.clase === 'noConvencional' ? 0 : redondear(deUSD(p, e.pais, P.abandonoUSD[e.pais] * x.pozos * x.parte));
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Taparlos cuesta ${formatoMoneda(costo, moneda)} y no hay caja.` };
      if (costo > 0) gastar(p, e, 'otrosGastos', costo, `Abandono de los pozos de ${x.nombre} (taparlos y limpiar el terreno)`, { iva: true });
      darDeBaja(p, e, x);
      devolverDeuda(p, e, x, 1);
      x.etapa = 'cerrado';
      return { ok: true, mensaje: `Se taparon los pozos de ${x.nombre}${costo > 0 ? ` (costó ${formatoMoneda(costo, moneda)})` : ''}.` };
    }
    // ---------- Solar y baterías ----------
    case 'nuevoProyecto': {
      if (tipo === 'petroleo') return { ok: false, mensaje: 'En petróleo se compran pozos o se perfora.' };
      const R = datosRen(e);
      const mw = num('mw');
      if (!R.tamanos.includes(mw)) return { ok: false, mensaje: 'Elegí un tamaño.' };
      const horas = tipo === 'baterias' ? num('horas') : 0;
      if (tipo === 'baterias' && horas !== 2 && horas !== 4) return { ok: false, mensaje: 'Elegí 2 o 4 horas.' };
      const x = nuevoProyecto(p, e, o, az, mw, a.seguimiento === true, horas);
      const primera = redondear(desarrolloTotal(p, e, mw) * 0.2);
      if (e.libro.saldos.caja < primera) return { ok: false, mensaje: `Para arrancar hay que pagar la opción sobre el terreno y los primeros estudios: ${formatoMoneda(primera, moneda)}.` };
      gastar(p, e, 'gastosGenerales', primera, `Desarrollo de ${x.nombre}: opción sobre el terreno y estudios`, { iva: true });
      x.desarrolloGastado += primera;
      o.activos.push(x);
      o.siguienteNumero++;
      return { ok: true, mensaje: `Arrancó el desarrollo de ${x.nombre} (${formatoNumero(mw, 0)} MW${horas ? `, ${horas} horas` : ''}). Lleva unas ${formatoNumero(x.trabajoTotal, 0)} semanas de trabajo antes de pedir la conexión.` };
    }
    case 'cancelar': {
      const x = activo();
      if (!x || (x.etapa !== 'desarrollo' && x.etapa !== 'conexion')) return { ok: false, mensaje: 'Solo se cancelan proyectos en papeles.' };
      x.etapa = 'cerrado';
      return { ok: true, mensaje: `Se abandonó ${x.nombre}. Lo gastado no se recupera.` };
    }
    case 'aceptarContrato': {
      const of = o.ofertas.find((y) => y.id === a.ofertaId && y.tipo === 'contrato');
      const x = of ? o.activos.find((y) => y.id === of.activoId) : undefined;
      if (!of || !x || x.etapa === 'cerrado' || x.etapa === 'vendido') return { ok: false, mensaje: 'La oferta ya no está.' };
      x.contrato = { precioUSD: of.precioUSD ?? 0, semanas: (of.anios ?? 10) * 52, anios: of.anios ?? 10 };
      o.ofertas = o.ofertas.filter((y) => y.activoId !== x.id || y.tipo !== 'contrato');
      return { ok: true, mensaje: `Firmaste: ${x.nombre} vende a ${formatoNumero(x.contrato.precioUSD, 1)} dólares ${tipo === 'baterias' ? 'por MW por mes' : 'por MWh'} durante ${x.contrato.anios} años.` };
    }
    case 'rechazar': {
      const of = o.ofertas.find((y) => y.id === a.ofertaId);
      if (!of) return { ok: false, mensaje: 'La oferta ya no está.' };
      o.ofertas = o.ofertas.filter((y) => y !== of);
      return { ok: true, mensaje: 'Rechazaste la oferta.' };
    }
    case 'construir': {
      const x = activo();
      if (!x || x.etapa !== 'listo' || tipo === 'petroleo') return { ok: false, mensaje: 'Solo se construyen proyectos listos para construir.' };
      const capex = capexActivo(p, e, o, x);
      const ganancia = gananciaAnualUSD(p, e, o, x, x.contrato, x.contrato ? o.precio : 0.5 + o.precio * 0.5).ebitdaUSD;
      const dp = deudaPosible(p, e, o, x, capex, ganancia);
      const deuda = redondear(Math.min(dp.maximo, capex * limitar(num('deuda') || 0, 0, 1)));
      const propio = capex - deuda;
      if (e.libro.saldos.caja + deuda < propio * 0.3 + deuda) return { ok: false, mensaje: `Construirlo cuesta ${formatoMoneda(capex, moneda)}; el banco presta ${formatoMoneda(deuda, moneda)}. Para arrancar necesitás tener al menos un 30% de tu parte (${formatoMoneda(redondear(propio * 0.3), moneda)}); el resto se paga durante la obra.` };
      x.capex = capex;
      x.etapa = 'construccion';
      x.semanasObra = semanasObra(e, x.mw);
      x.semanasObraTotal = x.semanasObra;
      if (deuda > 0) crearDeuda(p, e, x, deuda, dp.tasa, true);
      o.ofertas = o.ofertas.filter((y) => !(y.tipo === 'compra' && y.activoId === x.id));
      return { ok: true, mensaje: `Arrancó la obra de ${x.nombre}: ${formatoMoneda(capex, moneda)} en ${x.semanasObra} semanas${deuda > 0 ? `, con ${formatoMoneda(deuda, moneda)} prestados (durante la obra pagás solo intereses)` : ', todo con plata propia'}.` };
    }
    case 'venderActivo': {
      const x = activo();
      if (!x || x.etapa === 'cerrado' || x.etapa === 'vendido') return { ok: false, mensaje: 'Elegí un activo.' };
      const of = o.ofertas.find((y) => y.tipo === 'compra' && y.activoId === x.id);
      const vendible = x.etapa === 'listo' || x.etapa === 'operacion' || x.etapa === 'construccion';
      if (!vendible) return { ok: false, mensaje: 'Todavía no se puede vender: nadie compra un proyecto sin la conexión aprobada (o un pozo que no se terminó).' };
      const precio = of ? of.precio : redondear(valorActivo(p, e, o, x) * (x.etapa === 'operacion' ? 0.92 : 0.85));
      venderActivo(p, e, o, x, precio, 1);
      o.ofertas = o.ofertas.filter((y) => y.activoId !== x.id);
      return { ok: true, mensaje: `Vendiste ${x.nombre} por ${formatoMoneda(precio, moneda)}${deudaActivo(e, x) > 0 ? '' : ''}.` };
    }
    case 'venderParte': {
      const x = activo();
      const f = num('fraccion');
      if (!x || !(x.etapa === 'listo' || x.etapa === 'operacion' || x.etapa === 'construccion')) return { ok: false, mensaje: 'Se vende una parte de un proyecto listo, en obra o andando.' };
      if (!(f >= 0.1 && f <= 0.9) || x.parte - f * x.parte < 0.1) return { ok: false, mensaje: 'Podés vender entre el 10% y el 90% de tu parte.' };
      const precio = redondear((valorActivo(p, e, o, x) / Math.max(0.01, x.parte)) * x.parte * f * 0.95);
      venderActivo(p, e, o, x, precio, f);
      return { ok: true, mensaje: `Vendiste el ${formatoPorcentaje(f, 0)} de tu parte de ${x.nombre} a un fondo por ${formatoMoneda(precio, moneda)}. Ahora tenés el ${formatoPorcentaje(x.parte, 0)}.` };
    }
    case 'ciclos': {
      if (tipo !== 'baterias') return { ok: false, mensaje: 'Solo en baterías.' };
      const c = num('valor');
      if (c !== 1 && c !== 2) return { ok: false, mensaje: 'Una o dos veces por día.' };
      o.ciclos = c;
      return { ok: true, mensaje: c === 2 ? 'Dos ciclos por día: más plata, pero se gastan casi el doble de rápido.' : 'Un ciclo por día: la mejor hora de cada día y menos desgaste.' };
    }
    case 'reponerCeldas': {
      if (tipo !== 'baterias') return { ok: false, mensaje: 'Solo en baterías.' };
      const x = activo();
      if (!x || x.etapa !== 'operacion') return { ok: false, mensaje: 'Elegí baterías que estén andando.' };
      if (x.salud > 0.95) return { ok: false, mensaje: 'Todavía tienen casi toda su capacidad.' };
      const R = datosRen(e);
      const costo = redondear(deUSD(p, e.pais, (1 - x.salud) * x.mw * x.horas * R.capexUSD[e.pais] * 0.7) * o.costoEquipos * x.parte);
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Cuesta ${formatoMoneda(costo, moneda)} y no hay caja.` };
      comprarBien(p, e, `Celdas nuevas para ${x.nombre}`, costo, 120, { iva: true });
      x.salud = 1;
      return { ok: true, mensaje: `Se sumaron celdas nuevas a ${x.nombre} por ${formatoMoneda(costo, moneda)}: vuelve a tener toda su capacidad.` };
    }
    case 'instalacion': {
      if (tipo !== 'solar') return { ok: false, mensaje: 'Solo en solar.' };
      const n = num('cantidad');
      if (!(n >= 0 && n <= 50) || Math.round(n) !== n) return { ok: false, mensaje: 'Elegí cuántos técnicos instalan.' };
      o.instalacion = n;
      return { ok: true, mensaje: n === 0 ? 'No hacés más techos: los técnicos se dedican a los parques.' : `${n} técnicos instalan paneles en techos de empresas (si hay trabajo y no los necesitan los parques).` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

/** Da de baja (o reduce) el bien y la obra en curso de un activo. */
function darDeBaja(p: EstadoPartida, e: Empresa, x: ActivoEnergia, fraccion = 1): Centavos {
  let libros = 0;
  const b = x.bienId ? e.bienes.find((y) => y.id === x.bienId) : undefined;
  if (b) {
    const amortizado = Math.min(b.costo, Math.floor(b.costo / b.vidaMeses) * b.mesesUsados);
    const costoBaja = redondear(b.costo * fraccion);
    const amortBaja = redondear(amortizado * fraccion);
    libros += costoBaja - amortBaja;
    registrar(e.libro, p.semana, `Baja de ${b.nombre}${fraccion < 1 ? ` (${formatoPorcentaje(fraccion, 0)})` : ''}`, [
      { cuenta: 'amortizacionAcumulada', monto: amortBaja },
      { cuenta: 'otrosGastos', monto: costoBaja - amortBaja },
      { cuenta: 'activoFijo', monto: -costoBaja },
    ]);
    if (fraccion >= 0.999) {
      e.bienes = e.bienes.filter((y) => y !== b);
      x.bienId = null;
    } else {
      b.costo -= costoBaja;
    }
  }
  if (x.gastado > 0) {
    const baja = redondear(x.gastado * fraccion);
    mover(e.libro, p.semana, `Baja de la obra en curso de ${x.nombre}`, 'otrosGastos', 'inventario', baja);
    x.gastado -= baja;
    libros += baja;
  }
  return libros;
}

/** Vende todo o una parte (de tu parte) de un activo: cobra, devuelve esa parte de la deuda y registra la diferencia. */
function venderActivo(p: EstadoPartida, e: Empresa, o: EstadoEnergia, x: ActivoEnergia, precio: Centavos, fraccion: number): void {
  // Lo que vale en libros se da de baja como gasto y el precio entra como otro ingreso (la diferencia es la ganancia).
  // Un proyecto en papeles (gastado como desarrollo) vendido entero es la venta propia de un desarrollador.
  const enPapeles = x.etapa === 'listo' && e.rubro !== 'petroleo';
  darDeBaja(p, e, x, fraccion);
  if (enPapeles && fraccion >= 0.999) vender(p, e, precio, `Venta del proyecto ${x.nombre} listo para construir`, { plazoSemanas: 2, origen: 'proyectos' });
  else mover(e.libro, p.semana, `Venta de ${fraccion < 0.999 ? `${formatoPorcentaje(fraccion, 0)} de ` : ''}${x.nombre}`, 'caja', 'otrosIngresos', precio, 'inversion');
  devolverDeuda(p, e, x, fraccion);
  if (fraccion >= 0.999) {
    x.etapa = 'vendido';
    o.experiencia += e.rubro === 'petroleo' ? 1 : 1 + x.mw / 20;
  } else {
    x.parte *= 1 - fraccion;
    x.capex = redondear(x.capex * (1 - fraccion));
    x.subsidioPorCobrar = redondear(x.subsidioPorCobrar * (1 - fraccion));
  }
}

// ---------------- Métricas ----------------

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const tipo = tipoEnergia(e);
  const ult = o.meses.slice(-3);
  const ventasMes = ult.reduce((s, m) => s + m.ventas, 0) / Math.max(1, ult.length);
  const ops = enOperacion(o);
  const deuda = vigentes(o).reduce((s, a) => s + deudaActivo(e, a), 0);
  const ebitda = ebitdaAnual(e);
  const res: Metrica[] = [];
  if (tipo === 'petroleo') {
    const P = datosPet();
    const barrilesDia = ops.reduce((s, a) => s + (a.pozos - a.parados) * a.porPozo * a.parte, 0);
    const reservas = ops.reduce((s, a) => s + a.reservas * a.parte, 0);
    const parados = ops.reduce((s, a) => s + a.parados, 0);
    const maduro = ops.find((a) => a.clase === 'maduro') ?? ops[0];
    const mb = maduro ? margenBarril(p, e, o, maduro) : null;
    res.push(
      metrica('produccion', 'Producción (barriles por día)', barrilesDia, 'numero', ops.map((a) => `${a.nombre}: ${a.pozos - a.parados} de ${a.pozos} pozos andando × ${formatoNumero(a.porPozo, 1)} barriles${a.parte < 1 ? ` × tu parte ${formatoPorcentaje(a.parte, 0)}` : ''}`).concat(['Cae cada año: los pozos maduros, un 7%; los nuevos, mucho más al principio.']), { decimales: 1 }),
      metrica('precio', 'Precio del barril', precioBarrilUSD(e, o, 1), 'numero', [`Referencia internacional: ${formatoNumero(P.precioBarrilUSD * o.precio, 1)} dólares (lo pone el mundo).`, e.pais === 'AR' ? 'En la Argentina se cobra un poco menos que afuera.' : 'Lo que pagan las refinerías de la zona.', ...(o.congelado.semanas > 0 ? [`El gobierno congeló el precio por ${o.congelado.semanas} semanas más.`] : []), ...(o.cobertura.semanas > 0 ? [`Tenés cubierto el ${formatoPorcentaje(o.cobertura.parte, 0)} a ${formatoNumero(o.cobertura.precioUSD, 1)} dólares por ${o.cobertura.semanas} semanas más.`] : [])], { decimales: 1, termino: 'barril' }),
      metrica('costoBarril', 'Costo por barril (dólares)', mb ? mb.costo : 0, 'numero', mb ? mb.pasos : ['Sin pozos andando.'], { decimales: 1, termino: 'costoExtraccion' }),
      metrica('reservas', 'Reservas (barriles)', reservas, 'numero', [`Lo que queda por sacar (tu parte). Al ritmo de hoy, unos ${formatoNumero(barrilesDia > 0 ? reservas / (barrilesDia * 365) : 0, 1)} años.`, 'Cuando se agotan, hay que tapar los pozos: eso también cuesta.'], { termino: 'reservas' }),
      metrica('parados', 'Pozos parados', parados, 'numero', [`Esperando reparación. Operarios: ${formatoNumero(capacidadArea(p, e, 'campo').valor, 1)} para ${formatoNumero(operariosNecesarios(o), 1)} necesarios.`, `Mantenimiento ${o.mantenimiento}; equipos de reparación ${o.equipos < 0.8 ? 'escasos (el petróleo caro los acapara)' : 'disponibles'}.`], { tono: parados > 0 ? 'alerta' : 'neutro' }),
    );
  } else {
    const mw = ops.reduce((s, a) => s + a.mw * a.parte, 0);
    const enCamino = vigentes(o).filter((a) => a.etapa !== 'operacion');
    const ult1 = o.meses[o.meses.length - 1];
    res.push(
      metrica('mw', tipo === 'solar' ? 'MW andando' : 'MW de baterías andando', mw, 'numero', ops.map((a) => `${a.nombre}: ${formatoNumero(a.mw, 0)} MW${tipo === 'baterias' ? ` × ${a.horas} h` : ''}${a.parte < 1 ? ` (tuyo ${formatoPorcentaje(a.parte, 0)})` : ''}, ${a.contrato ? `contrato a ${formatoNumero(a.contrato.precioUSD, 1)} por ${formatoNumero(a.contrato.semanas / 52, 1)} años más` : 'sin contrato'}`).concat(ops.length === 0 ? ['Todavía no hay nada andando.'] : []), { termino: 'mw' }),
      metrica('proyectos', 'Proyectos en camino', enCamino.length, 'numero', enCamino.map((a) => `${a.nombre} (${formatoNumero(a.mw, 0)} MW): ${textoEtapa(a)}`).concat(['De cada 10 proyectos que se empiezan, varios se caen por el permiso o por la red.']), { termino: 'listoConstruir' }),
      metrica('precioMWh', tipo === 'solar' ? 'Precio obtenido por MWh' : 'Ingreso por MWh movido', ult1?.precioUSD ?? 0, 'numero', [tipo === 'solar' ? `Contrato o precio del mercado al mediodía (hoy el mercado está a ${formatoPorcentaje(o.precio, 0)} de lo normal).` : `Diferencia entre horas (hoy a ${formatoPorcentaje(o.precio, 0)} de lo normal) por lo que se aprovecha, más el pago por capacidad.`], { decimales: 1 }),
    );
    if (tipo === 'baterias' && ops.length > 0) {
      const salud = ops.reduce((s, a) => s + a.salud * a.mw, 0) / Math.max(1, ops.reduce((s, a) => s + a.mw, 0));
      res.push(metrica('salud', 'Capacidad que queda', salud, 'porcentaje', [`Cada ciclo gasta un poco las celdas: con ${o.ciclos} ciclo(s) por día pierden ~${formatoPorcentaje(datosRen(e).degradacion * o.ciclos, 1)} por año.`, 'Se pueden reponer celdas para recuperar la capacidad.'], { decimales: 0, tono: salud < 0.8 ? 'alerta' : 'neutro' }));
      res.push(metrica('captura', 'Diferencia de precios aprovechada', capturaBaterias(p, e), 'porcentaje', ['Sin operadores de mercado, las baterías siguen un horario fijo y aprovechan poco. Cada operador suma.'], { decimales: 0, termino: 'arbitraje' }));
    }
    if (tipo === 'solar' && o.instalacion > 0) res.push(metrica('instalaciones', 'Techos por mes', o.meses.slice(-3).reduce((s, m) => s + m.instalaciones, 0) / Math.max(1, Math.min(3, o.meses.length)), 'dinero', [`${o.instalacion} técnicos asignados; hoy hay trabajo para ${formatoNumero(demandaInstalacion(p, e, o), 1)}.`, `Se cobra ${formatoMoneda(redondear(deUSD(p, e.pais, datosRen(e).instalacion!.semanaUSD[e.pais])), moneda)} por técnico por semana; ${formatoPorcentaje(datosRen(e).instalacion!.materiales, 0)} se va en equipos.`], { moneda }));
  }
  res.push(
    metrica('ventasMes', 'Ventas por mes', ventasMes, 'dinero', ['Promedio de los últimos 3 meses.'], { moneda }),
  );
  // (sin deuda de proyectos no se muestra: un 0 confunde)
  if (deuda > 0) res.push(
    metrica('deudaEbitda', 'Deuda sobre ganancia', ebitda > 0 ? deuda / ebitda : 0, 'numero', [`Deuda de los proyectos: ${formatoMoneda(deuda, moneda)}`, `Ganancia antes de intereses (EBITDA) del último año: ${formatoMoneda(ebitda, moneda)}`, 'Más de 5 veces es mucho para petróleo; con contratos largos, los parques aguantan hasta 7 u 8.'], { decimales: 1, tono: ebitda > 0 && deuda / ebitda > 6 ? 'alerta' : 'neutro', termino: 'deudaEbitda' }));
  return res;
}

export function textoEtapa(a: ActivoEnergia): string {
  switch (a.etapa) {
    case 'desarrollo':
      return `papeles ${formatoPorcentaje(a.trabajo / Math.max(1, a.trabajoTotal), 0)}${a.ambiental ? ' (permiso ambiental aprobado)' : ''}`;
    case 'conexion':
      return `esperando a la red (${a.semanasConexion} semanas)`;
    case 'listo':
      return a.clase === 'exploratorio' ? 'petróleo encontrado: desarrollar o vender' : 'listo para construir';
    case 'construccion':
      return `en obra (${a.semanasObra} semanas)`;
    case 'perforacion':
      return a.semanasConexion > 0 ? `esperando el equipo (${a.semanasConexion} semanas)` : `perforando (${a.semanasObra} semanas)`;
    case 'exploracion':
      return a.semanasConexion > 0 ? `esperando el equipo (${a.semanasConexion} semanas)` : `perforando el pozo exploratorio (${a.semanasObra} semanas)`;
    case 'operacion':
      return 'andando';
    case 'cerrado':
      return 'cerrado';
    case 'vendido':
      return 'vendido';
  }
}

function ebitdaAnual(e: Empresa): Centavos {
  const ult = e.historial.slice(-12);
  if (ult.length === 0) return 0;
  return redondear((estadoResultados(sumarMovimientos(ult)).ebitda * 12) / ult.length);
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ar = e.pais === 'AR' ? 0.8 : 1;
  const humor = p.mundo.paises[e.pais].humorInversor;
  const pasos: string[] = [];
  let total = 0;
  for (const a of vigentes(o)) {
    const v = valorActivo(p, e, o, a);
    const d = deudaActivo(e, a);
    if (v <= 0 && d <= 0) continue;
    total += v;
    pasos.push(`${a.nombre} (${textoEtapa(a)}): ${formatoMoneda(v, moneda)}${d > 0 ? ` (debe ${formatoMoneda(d, moneda)})` : ''}`);
  }
  pasos.unshift(e.rubro === 'petroleo' ? 'Lo que van a dejar los pozos hasta agotarse, descontado al 10% por año (con un precio a mitad de camino entre el de hoy y el normal):' : 'Lo que van a dejar los parques en su vida útil, descontado; los proyectos según lo avanzado:');
  let abandono = 0;
  if (e.rubro === 'petroleo') {
    abandono = redondear(deUSD(p, e.pais, enOperacion(o).filter((a) => a.clase !== 'noConvencional').reduce((s, a) => s + a.pozos * a.parte, 0) * datosPet().abandonoUSD[e.pais]));
    if (abandono > 0) pasos.push(`− tapar los pozos al final: ${formatoMoneda(abandono, moneda)}`);
  }
  const deuda = e.financiamiento.prestamos.reduce((s, x) => s + x.saldo, 0);
  const neto = Math.max(0, total - abandono) * humor * ar;
  pasos.push(`× humor de los inversores${ar < 1 ? ' y riesgo país' : ''}: ${formatoMoneda(redondear(neto), moneda)}`);
  const caja = Math.max(0, e.libro.saldos.caja);
  pasos.push(`+ caja ${formatoMoneda(caja, moneda)} − deudas ${formatoMoneda(deuda, moneda)}`);
  const valor = Math.max(0, redondear(neto + caja - deuda));
  const piso = Math.max(0, redondear(caja - deuda));
  pasos.push(`Valuación: ${formatoMoneda(Math.max(valor, piso), moneda)}`);
  return { valor: Math.max(valor, piso), pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const tipo = tipoEnergia(e);
  const f = fechaDe(p);
  const ops = enOperacion(o);
  if (tipo === 'petroleo') {
    const pozos = ops.reduce((s, a) => s + a.pozos, 0);
    const parados = ops.reduce((s, a) => s + a.parados, 0);
    const perforando = o.activos.some((a) => (a.etapa === 'perforacion' || a.etapa === 'exploracion') && a.semanasConexion <= 0);
    const barriles = ops.reduce((s, a) => s + (a.pozos - a.parados) * a.porPozo * a.parte, 0);
    const etapa = pozos < 10 ? 0 : pozos < 30 ? 1 : barriles < 500 ? 2 : barriles < 3_000 ? 3 : 4;
    return {
      familia: 'energia',
      etapa,
      lugar: ['Un puñado de pozos viejos en la meseta', 'Un yacimiento maduro', 'Varios yacimientos', 'Una petrolera mediana', 'Una petrolera grande'][etapa],
      personas: [
        { rol: 'campo', cantidad: personas(area(e, 'campo')) + 1, ocupacion: 1 },
        { rol: 'ingenieria', cantidad: personas(area(e, 'ingenieria')), ocupacion: trabajosIngenieria(o) > 0 ? 1 : 0.4 },
      ],
      vehiculos: Math.min(6, 1 + Math.floor(pozos / 15)),
      vehiculosAfuera: 1,
      actividad: limitar(barriles / 200, 0.1, 1),
      luces: f.semanaDelMes % 2 === 0,
      temporada: 'normal',
      alerta: o.huelga > 0 ? 'paroPetrolero' : parados > 0 ? 'pozosParados' : null,
      tablero: [
        { etiqueta: 'Barriles por día', valor: formatoNumero(barriles, 0) },
        { etiqueta: 'Barril', valor: `US$ ${formatoNumero(precioBarrilUSD(e, o, 1), 0)}` },
      ],
      extras: { energia: 0, pozos, parados, perforando: perforando ? 1 : 0, precio: o.precio },
    };
  }
  const mw = ops.reduce((s, a) => s + a.mw, 0);
  const obra = o.activos.some((a) => a.etapa === 'construccion');
  const etapa = mw === 0 ? 0 : mw < 10 ? 1 : mw < 50 ? 2 : mw < 200 ? 3 : 4;
  const semanaAnio = f.semanaDelAnio;
  return {
    familia: 'energia',
    etapa,
    lugar: tipo === 'solar' ? ['Una oficina con planos de un parque', 'Un parque solar chico', 'Un parque solar', 'Varios parques solares', 'Una generadora'][etapa] : ['Una oficina con planos', 'Unos contenedores de baterías', 'Un parque de baterías', 'Varios parques de baterías', 'Una operadora de almacenamiento'][etapa],
    personas: [
      { rol: 'desarrollo', cantidad: personas(area(e, 'desarrollo')) + 1, ocupacion: o.activos.some((a) => a.etapa === 'desarrollo') ? 1 : 0.4 },
      { rol: 'operacion', cantidad: personas(area(e, 'operacion')), ocupacion: 0.8 },
    ],
    vehiculos: obra ? 2 : 1,
    vehiculosAfuera: 0,
    actividad: limitar(mw / 50, 0.1, 1),
    luces: false,
    temporada: estacional(p, e, 0.3) > 1.1 ? 'alta' : estacional(p, e, 0.3) < 0.9 ? 'baja' : 'normal',
    alerta: ops.some((a) => a.averiado > 0) ? 'equiposAveriados' : null,
    tablero: [
      { etiqueta: tipo === 'solar' ? 'MW' : 'MW · horas', valor: tipo === 'solar' ? formatoNumero(mw, 0) : `${formatoNumero(mw, 0)} · ${formatoNumero(ops.reduce((s, a) => s + a.mw * a.horas, 0), 0)} MWh` },
      { etiqueta: 'Proyectos', valor: formatoNumero(vigentes(o).filter((a) => a.etapa !== 'operacion').length, 0) },
    ],
    extras: { energia: tipo === 'solar' ? 1 : 2, mw, obra: obra ? 1 : 0, semanaAnio, paneles: Math.min(60, Math.round(mw * 3)), contenedores: Math.min(16, Math.ceil(ops.reduce((s, a) => s + a.mw * a.horas, 0) / 10)) },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  const ops = enOperacion(o);
  return {
    ventasUSD: aUSD(p, e.pais, m.ventas),
    participacion: e.mercados[0]?.participacion ?? 0,
    produccion: m.produccion,
    precioUSD: m.precioUSD,
    pozos: ops.reduce((s, a) => s + a.pozos, 0),
    mw: ops.reduce((s, a) => s + a.mw * a.parte, 0),
    proyectos: vigentes(o).filter((a) => a.etapa !== 'operacion').length,
    precioIndice: o.precio,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  if (e.rubro === 'petroleo') {
    const nec = operariosNecesarios(o);
    const cap = capacidadArea(p, e, 'campo').valor;
    const ing = capacidadIngenieria(p, e);
    return { campo: nec > 0 ? nec / Math.max(0.5, cap) : 0.2, ingenieria: trabajosIngenieria(o) > 0 ? trabajosIngenieria(o) / Math.max(0.5, ing) : 0.2, administracion: 0.8 };
  }
  const enDes = o.activos.filter((a) => a.etapa === 'desarrollo').length;
  const nec = tecnicosNecesarios(e, o) + (e.rubro === 'solar' ? Math.min(o.instalacion, demandaInstalacion(p, e, o)) : 0);
  const res: Record<string, number> = { desarrollo: enDes > 0 ? 1 : 0.2, operacion: nec > 0 ? nec / Math.max(0.5, capacidadArea(p, e, 'operacion').valor) : 0.2, administracion: 0.8 };
  if (e.rubro === 'baterias') res.mercado = enOperacion(o).length > 0 ? 1 : 0.2;
  return res;
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ops = enOperacion(o);
  return {
    petroleo: e.rubro === 'petroleo' ? 1 : 0,
    solar: e.rubro === 'solar' ? 1 : 0,
    baterias: e.rubro === 'baterias' ? 1 : 0,
    pozos: ops.reduce((s, a) => s + (a.clase === 'noConvencional' ? 0 : a.pozos), 0),
    mw: ops.reduce((s, a) => s + a.mw, 0),
    parques: ops.length,
    enDesarrollo: o.activos.filter((a) => a.etapa === 'desarrollo').length,
    enConexion: o.activos.filter((a) => a.etapa === 'conexion').length,
    enObra: o.activos.filter((a) => a.etapa === 'construccion').length,
    sinContrato: ops.filter((a) => !a.contrato).length,
    subsidio: o.subsidio,
    precioIndice: o.precio,
    congelado: o.congelado.semanas > 0 ? 1 : 0,
    expropiable: e.pais === 'AR' && ops.length > 0 && aUSD(p, e.pais, ops.reduce((s, a) => s + valorActivo(p, e, o, a), 0)) > 5_000_000 ? 1 : 0,
    esArgentina: e.pais === 'AR' ? 1 : 0,
    huelgaEnCurso: o.huelga > 0 ? 1 : 0,
    inflacionAlta: p.mundo.paises[e.pais].inflacionAnual > 0.3 ? 1 : 0,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ops = enOperacion(o);
  switch (efecto) {
    case 'precio':
      o.precio = limitar(o.precio * (1 + valor), 0.3, 2.5);
      return e.rubro === 'petroleo' ? `El barril queda en ${formatoNumero(datosPet().precioBarrilUSD * o.precio, 0)} dólares.` : null;
    case 'congelar':
      o.congelado = { semanas: 26, factor: valor };
      return `Por seis meses cobrás ${formatoPorcentaje(valor, 0)} de lo que corresponde.`;
    case 'retenciones':
      o.retenciones = limitar(o.retenciones + valor, 0, 0.3);
      return `Retenciones y regalías extra: ${formatoPorcentaje(o.retenciones, 0)} del precio.`;
    case 'subsidio':
      o.subsidio = limitar(valor < 0 ? o.subsidio * (1 + valor) : o.subsidio + valor, 0, 0.4);
      return `Desde ahora el Estado devuelve ${formatoPorcentaje(o.subsidio, 0)} del costo de los proyectos nuevos.`;
    case 'costoEquipos':
      o.costoEquipos = limitar(o.costoEquipos * (1 + valor), 0.4, 1.5);
      return null;
    case 'demoraConexion': {
      const x = o.activos.find((a) => a.etapa === 'conexion');
      if (!x) return null;
      x.semanasConexion += Math.round(valor);
      return `${x.nombre}: ${Math.round(valor)} semanas más de espera.`;
    }
    case 'averia': {
      const x = ops.length > 0 ? elegir(az, ops) : undefined;
      if (!x) return null;
      x.averiado = limitar(valor, 0, 1);
      x.semanasAveria = Math.round(6 + valor * 14);
      const costo = redondear(deUSD(p, e.pais, (e.rubro === 'baterias' ? x.mw * x.horas * datosRen(e).capexUSD[e.pais] : x.mw * datosRen(e).capexUSD[e.pais]) * valor * 0.3 * x.parte));
      gastar(p, e, 'otrosGastos', costo, `Reparación de ${x.nombre} (lo que no cubre el seguro)`, { iva: true, plazoSemanas: 6 });
      return `${x.nombre}: ${formatoPorcentaje(valor, 0)} fuera de servicio por ${x.semanasAveria} semanas. Lo que no cubre el seguro: ${formatoMoneda(costo, moneda)}.`;
    }
    case 'pozosParados': {
      let n = 0;
      for (const a of ops) {
        if (a.clase === 'noConvencional') continue;
        const k = Math.min(a.pozos - a.parados, Math.ceil(a.pozos * valor));
        a.parados += k;
        n += k;
      }
      return n > 0 ? `${n} pozos parados hasta que se reparen.` : null;
    }
    case 'huelga':
      o.huelga = Math.max(o.huelga, Math.round(valor));
      return `Por ${Math.round(valor)} semanas no se produce.`;
    case 'picoPrecio': {
      // Ola de calor: precios altísimos unos días. Las baterías (y el solar sin contrato) ganan.
      let usd = 0;
      for (const a of ops) {
        if (e.rubro === 'baterias') usd += a.mw * a.horas * a.salud * 3 * datosRen(e).mercadoUSD[e.pais] * valor * capturaBaterias(p, e) * a.parte;
        else if (!a.contrato) usd += a.mw * 30 * datosRen(e).mercadoUSD[e.pais] * valor * a.parte;
      }
      if (usd <= 0) return null;
      const monto = redondear(deUSD(p, e.pais, usd));
      vender(p, e, monto, 'Precios altísimos durante la ola de calor', { plazoSemanas: datosEne(e).plazoCobro[e.pais], origen: 'energia' });
      o.semana.ventas += monto;
      o.mesActual.ventas += monto;
      return `Esos días se vendió por ${formatoMoneda(monto, moneda)}.`;
    }
    case 'expropiar': {
      const x = ops.sort((a, b) => valorActivo(p, e, o, b) - valorActivo(p, e, o, a))[0];
      if (!x) return null;
      const valorX = valorActivo(p, e, o, x);
      const comp = redondear(valorX * valor);
      darDeBaja(p, e, x);
      devolverDeuda(p, e, x, 0);
      x.etapa = 'cerrado';
      if (comp > 0) mover(e.libro, p.semana, `Compensación por la expropiación de ${x.nombre}`, 'caja', 'otrosIngresos', comp);
      return `Te quitan ${x.nombre}. La compensación: ${formatoMoneda(comp, moneda)} (menos de lo que valía). La deuda del proyecto sigue siendo tuya.`;
    }
    case 'ofertaCompra': {
      const x = vigentes(o).filter((a) => a.etapa === 'operacion' || a.etapa === 'listo').sort((a, b) => valorActivo(p, e, o, b) - valorActivo(p, e, o, a))[0];
      if (!x) return null;
      const precio = redondear(valorActivo(p, e, o, x) * valor);
      o.ofertas = o.ofertas.filter((y) => !(y.tipo === 'compra' && y.activoId === x.id));
      o.ofertas.push({ id: nuevoId(p, 'of'), tipo: 'compra', nombre: x.nombre, activoId: x.id, precio, semanasVence: 8 });
      return `Ofrecen ${formatoMoneda(precio, moneda)} por ${x.nombre} (está en tus ofertas por 8 semanas).`;
    }
    case 'vecinos': {
      const x = o.activos.find((a) => a.etapa === 'desarrollo');
      if (!x) return null;
      x.trabajoTotal += x.trabajoTotal * valor;
      return `${x.nombre}: ${formatoPorcentaje(valor, 0)} más de trabajo de permisos.`;
    }
  }
  void az;
  return null;
}

function costoCierre(p: EstadoPartida, e: Empresa): number {
  const o = op(e);
  let total = 0;
  for (const a of e.equipo.areas) for (const c of a.personas) total += c.cantidad * indemnizacion(e, sueldoArea(p, e, a), c.semanasExperiencia);
  for (const x of e.equipo.ejecutivos) total += indemnizacion(e, x.sueldo, p.semana - x.semanaIngreso);
  // Tapar los pozos (obligación del concesionario).
  if (e.rubro === 'petroleo') total += deUSD(p, e.pais, enOperacion(o).filter((a) => a.clase !== 'noConvencional').reduce((s, a) => s + a.pozos * a.parte, 0) * datosPet().abandonoUSD[e.pais]);
  return redondear(total);
}

function cambiarMoneda(e: Empresa, r: (x: number) => number): void {
  const o = op(e);
  for (const a of o.activos) {
    a.capex = r(a.capex);
    a.gastado = r(a.gastado);
    a.desarrolloGastado = r(a.desarrolloGastado);
    a.subsidioPorCobrar = r(a.subsidioPorCobrar);
    a.ventasSemana = r(a.ventasSemana);
    a.ingresos = r(a.ingresos);
  }
  for (const x of o.ofertas) x.precio = r(x.precio);
  for (const k of ['ventas', 'costo', 'instalaciones'] as const) o.semana[k] = r(o.semana[k]);
  for (const m of [...o.meses, o.mesActual]) for (const k of ['ventas', 'costoOperacion', 'instalaciones', 'cobertura'] as const) m[k] = r(m[k]);
  // El tipo de cambio de referencia de las deudas en dólares también pierde los ceros.
  const factor = r(1_000_000_000) / 1_000_000_000;
  for (const pr of e.financiamiento.prestamos) if (pr.dolares) pr.dolares.tipoDeCambio *= factor;
}

function publicidadArranque(): { presupuestos: Record<string, Centavos>; texto: string } {
  return { presupuestos: {}, texto: 'sin publicidad (la energía no se vende con anuncios)' };
}

export const FAMILIA_ENERGIA: ModuloFamilia = {
  id: 'energia',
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
  semanasPrevision: (e) => (e.rubro === 'petroleo' ? 30 : 52),
};
