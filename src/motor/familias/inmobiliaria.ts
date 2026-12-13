// Familia 11 · Inmobiliaria y construcción: desarrolladora y constructora.
//
// Desarrolladora: comprás un terreno (o lo pagás con departamentos: canje), sacás los permisos, vendés en pozo y
// construís. Cada proyecto dura años y se financia con la preventa, un fideicomiso con inversores o un préstamo
// de obra. Las tasas y la economía deciden si se vende. En la Argentina los departamentos se venden en dólares y la
// obra se paga en pesos: si el dólar sube más que los costos, construir sale más barato en dólares (y al revés).
//
// Contabilidad: el terreno, los honorarios y la obra son "mercadería" (inventario) hasta que se vende. Lo que pagan
// los compradores en pozo (anticipo y cuotas) queda como "cobrado por adelantado" hasta la entrega: ahí se reconoce
// la venta y sale de la mercadería el costo de las unidades vendidas. Lo que se vende terminado, al venderlo.
// El fideicomiso es una deuda con los inversores (fondeo) que corre con la inflación más una tasa; el préstamo de
// obra es un préstamo del banco que solo paga intereses: el capital se devuelve con lo que se cobra.
//
// Constructora: te presentás a licitaciones con un margen sobre lo que estimás que cuesta (gana la oferta más baja,
// y si ofertás de menos perdés plata). La obra avanza con capataces y jefes de obra; se cobra por certificados de
// avance a semanas (el Estado, a meses) con una retención hasta el final; la caución limita cuánto podés tener
// contratado; los contratos a precio fijo los come la inflación.

import { PAISES } from '../../datos/paises';
import type { DatosProductoInmobiliario, DatosRubroInmobiliaria, DatosTipoObra } from '../../datos/tipos';
import { CUENTAS_ACTIVO, estadoResultados, mover, registrar, sumarMovimientos, totalPasivo } from '../contabilidad/libro';
import { aUSD, ciudad, datosPais, desdeUSD, fechaDe, limitar, monedaDe, nuevoId, RUBROS } from '../contexto';
import { elegir, enteroEntre, entre, normal, poisson, sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, devengarDiferido, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { Empresa, EstadoInmobiliaria, EstadoPartida, LicitacionInmo, MesInmobiliaria, ObraInmo, Prestamo, ProyectoInmo, Suceso, TerrenoInmo } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const SEMANAS_MES = 52 / 12;
/** Lento, normal y rápido: cuánto dura la obra y cuánto más cuesta cada m². */
export const RITMOS = [
  { nombre: 'Lento', duracion: 1.35, costo: 0.98, descripcion: 'Menos gente en la obra: gastás menos por semana, pero tarda más (y la inflación de la construcción corre).' },
  { nombre: 'Normal', duracion: 1, costo: 1, descripcion: 'El ritmo de siempre.' },
  { nombre: 'Rápido', duracion: 0.8, costo: 1.07, descripcion: 'Doble turno y más cuadrillas: terminás antes (cobrás antes el saldo), pero cada m² cuesta más.' },
];
const MAX_PROYECTOS = 8;
const MAX_TERRENOS = 6;
const MAX_LICITACIONES = 8;
const BARRIOS = ['Villa Norte', 'Parque Sur', 'Las Acacias', 'Barrio del Puerto', 'Los Álamos', 'La Estación', 'Altos del Río', 'Plaza Mayor', 'El Molino', 'San Telmo Nuevo', 'Barrio Jardín', 'Los Tilos', 'La Loma', 'Costa Azul', 'Villa del Parque', 'Centro Viejo'];
const CLIENTES_PRIVADOS = ['Familia Ferreyra', 'Estudio Arenas', 'Grupo Nogal', 'Comercial Quintana', 'Familia Duarte', 'Desarrollos Lumbre', 'Inversiones Cardo', 'Familia Ibarra', 'Local Malvón', 'Grupo Ombú'];
const CLIENTES_EMPRESA = ['Logística Ceibo', 'Frigorífico Pampa', 'Metalúrgica Tala', 'Distribuidora Aromo', 'Textil Junco', 'Supermercados Brisa'];
const CLIENTES_GOBIERNO = ['Ministerio de Educación', 'Municipalidad', 'Ministerio de Salud', 'Gobierno provincial', 'Secretaría de Obras Públicas'];

export function datosInmo(e: Pick<Empresa, 'rubro'>): DatosRubroInmobiliaria {
  return RUBROS[e.rubro] as DatosRubroInmobiliaria;
}

function op(e: Empresa): EstadoInmobiliaria {
  if (e.operacion.tipo !== 'inmobiliaria') throw new Error('La empresa no es inmobiliaria');
  return e.operacion;
}

export function esDesarrolladora(e: Pick<Empresa, 'rubro'>): boolean {
  return datosInmo(e).tipo === 'desarrolladora';
}

export function datosProducto(e: Pick<Empresa, 'rubro'>, id: string): DatosProductoInmobiliario {
  const d = (datosInmo(e).productos ?? []).find((x) => x.id === id);
  if (!d) throw new Error(`Producto desconocido: ${id}`);
  return d;
}

export function datosTipoObra(e: Pick<Empresa, 'rubro'>, id: string): DatosTipoObra {
  const d = (datosInmo(e).tiposObra ?? []).find((x) => x.id === id);
  if (!d) throw new Error(`Tipo de obra desconocido: ${id}`);
  return d;
}

function mesVacio(): MesInmobiliaria {
  return { ventas: 0, unidades: 0, costo: 0, cobrado: 0, m2Obra: 0, alquileres: 0, certificados: 0, ofertas: 0, ganadas: 0 };
}

/** Qué tan cara es la ciudad (los terrenos y los departamentos de Nueva York o Buenos Aires valen más). */
function factorCiudad(e: Empresa): number {
  return ciudad(e.pais, e.ciudad).alquilerRelativo;
}

function invierno(e: Empresa, sda: number): boolean {
  return datosPais(e.pais).hemisferio === 'norte' ? sda < 9 || sda >= 48 : sda >= 22 && sda < 35;
}

// ---------------- Precios y costos ----------------

/**
 * Lo que vale hoy un m² terminado: en dólares (en la Argentina las propiedades se venden en dólares), llevado a
 * la moneda del país con el tipo de cambio de hoy.
 */
export function precioM2Mercado(p: EstadoPartida, e: Empresa, productoId: string): Centavos {
  const d = datosProducto(e, productoId);
  const ep = p.mundo.paises[e.pais];
  return redondear(d.precioM2USD[e.pais] * factorCiudad(e) * 100 * ep.tipoDeCambio * p.mundo.paises.US.indicePrecios);
}

/** Lo que cuesta construir un m² hoy: se paga en la moneda del país y sube con su inflación y con el índice de la construcción. */
export function costoM2(p: EstadoPartida, e: Empresa, usdBase: number): Centavos {
  const o = op(e);
  const ep = p.mundo.paises[e.pais];
  const ciudadF = 0.85 + 0.15 * factorCiudad(e);
  return redondear(usdBase * ciudadF * 100 * PAISES[e.pais].tipoDeCambio * ep.indicePrecios * o.indiceCosto * (1 - bonusCargo(e, 'operaciones') * 0.06));
}

export function costoObraM2(p: EstadoPartida, e: Empresa, productoId: string): Centavos {
  return costoM2(p, e, datosProducto(e, productoId).costoM2USD[e.pais]);
}

/** Precio de lista de una unidad (en pozo, con el descuento que corresponde al avance). */
export function precioUnidad(p: EstadoPartida, e: Empresa, pr: ProyectoInmo, enPozo = pr.estado !== 'terminado'): Centavos {
  const D = datosInmo(e);
  const d = datosProducto(e, pr.productoId);
  const m2u = pr.m2 / Math.max(1, pr.unidades);
  const descuento = enPozo ? D.preventa.descuentoPozo * (1 - (pr.estado === 'obra' ? pr.avance : 0)) : 0;
  return redondear(m2u * precioM2Mercado(p, e, d.id) * pr.precioRelativo * (1 - descuento));
}

export function vendibles(pr: ProyectoInmo): number {
  return pr.unidades - pr.unidadesCanje;
}

/** Unidades que todavía se pueden vender (sin las que alquilás). */
export function disponibles(pr: ProyectoInmo): number {
  return Math.max(0, vendibles(pr) - pr.vendidas - pr.alquiladas);
}

/** Semanas que le faltan al proyecto para entregarse (permisos y obra al ritmo elegido). */
export function semanasRestantes(pr: ProyectoInmo): number {
  if (pr.estado === 'terminado' || pr.estado === 'cerrado') return 0;
  return Math.max(0, pr.semanasPermisos) + (1 - pr.avance) * pr.semanasObra * RITMOS[pr.ritmo].duracion;
}

/** Cuánto falta gastar en obra (a precios de hoy). */
export function obraRestante(p: EstadoPartida, e: Empresa, pr: ProyectoInmo): Centavos {
  if (pr.estado === 'terminado' || pr.estado === 'cerrado') return 0;
  return redondear(pr.m2 * costoObraM2(p, e, pr.productoId) * (1 - pr.avance) * RITMOS[pr.ritmo].costo);
}

/**
 * Lo que falta ganar con un proyecto si se vende todo a los precios de hoy (antes de impuestos): lo vendido en pozo
 * que todavía no se reconoció, más lo que queda por vender, menos lo que costó (y no se vendió todavía), lo que
 * falta construir y las comisiones.
 */
export function margenProyecto(p: EstadoPartida, e: Empresa, pr: ProyectoInmo): { ingresos: Centavos; costos: Centavos; margen: number } {
  const D = datosInmo(e);
  const quedan = disponibles(pr) + pr.alquiladas;
  const precioTerminado = precioUnidad(p, e, pr, false);
  const terminado = pr.estado === 'terminado' || pr.estado === 'cerrado';
  const ingresos = (terminado ? 0 : pr.valorVendido) + quedan * precioTerminado;
  const comisiones = redondear(quedan * precioTerminado * D.inmobiliarias.comision * 0.6);
  const costos = pr.costoTotal + obraRestante(p, e, pr) + comisiones;
  return { ingresos, costos, margen: ingresos > 0 ? (ingresos - costos) / ingresos : 0 };
}

/** Lo que se le debe a los inversores del fideicomiso y al banco por un proyecto. */
export function deudaProyecto(e: Empresa, pr: ProyectoInmo): Centavos {
  const prestamo = pr.prestamoId ? e.financiamiento.prestamos.find((x) => x.id === pr.prestamoId)?.saldo ?? 0 : 0;
  return pr.fideicomisoDeuda + prestamo;
}

/** Patrimonio neto según los libros (activos menos deudas). */
function patrimonioContable(e: Empresa): Centavos {
  return CUENTAS_ACTIVO.reduce((s, c) => s + e.libro.saldos[c], 0) - totalPasivo(e.libro);
}

// ---------------- Constructora: capacidad, caución ----------------

/** Hasta cuánto te da caución la aseguradora (lo que falta de tus contratos más tus ofertas no puede pasarlo). */
export function capacidadCaucion(p: EstadoPartida, e: Empresa): Centavos {
  const C = datosInmo(e).constructora;
  if (!C) return 0;
  const minimo = desdeUSD(p, e.pais, C.caucionMinimaUSD, 'obras');
  return redondear(Math.max(minimo, C.caucionVeces * Math.max(0, patrimonioContable(e))) * (1 + bonusCargo(e, 'finanzas') * 0.3));
}

/** Lo que vale lo que falta hacer de una obra, a precios de hoy (con el ajuste si tiene). */
export function precioActual(p: EstadoPartida, e: Empresa, ob: Pick<ObraInmo, 'precio' | 'indiceFirma' | 'ajuste'>): Centavos {
  if (ob.ajuste === 'fijo') return ob.precio;
  return redondear((ob.precio * p.mundo.paises[e.pais].indicePrecios) / Math.max(1e-9, ob.indiceFirma));
}

export function caucionUsada(p: EstadoPartida, e: Empresa): Centavos {
  const o = op(e);
  const obras = o.obras.filter((x) => !x.terminada).reduce((s, x) => s + precioActual(p, e, x) * (1 - x.avance), 0);
  const ofertas = o.licitaciones.reduce((s, l) => s + (l.oferta ?? 0), 0);
  return redondear(obras + ofertas);
}

export function maxOfertas(p: EstadoPartida, e: Empresa): number {
  const C = datosInmo(e).constructora;
  if (!C) return 0;
  // (el fundador arma dos a la vez; cada presupuestista suma las suyas)
  return 2 + Math.floor(capacidadArea(p, e, 'presupuestos').valor * C.ofertasPorPresupuestista + 0.25);
}

/** Cuánto se equivocan (desvío típico) los presupuestos: menos con presupuestistas y con experiencia. */
export function errorPresupuesto(p: EstadoPartida, e: Empresa): number {
  const C = datosInmo(e).constructora;
  if (!C) return 0;
  const cap = capacidadArea(p, e, 'presupuestos').valor;
  const exp = Math.min(1, op(e).m2Construidos / 20_000);
  return C.errorPresupuesto / (1 + 1.2 * cap + exp) + (p.fundador.conocimiento.inmobiliaria < 40 ? 0.02 : 0);
}

/** m² por semana que pueden hacer las cuadrillas (una por capataz; el fundador, si está en la obra). */
export function capacidadCuadrillas(p: EstadoPartida, e: Empresa): number {
  return capacidadArea(p, e, 'capataces', bonusCargo(e, 'operaciones')).valor;
}

/** Qué tan bien dirigidas están las obras (1 = alcanzan los jefes de obra). */
export function coberturaJefes(p: EstadoPartida, e: Empresa): number {
  const o = op(e);
  const D = datosInmo(e);
  if (esDesarrolladora(e)) {
    const necesarios = o.proyectos.filter((x) => x.estado === 'obra').reduce((s, x) => s + Math.max(0.3, x.m2 / 3_000), 0);
    if (necesarios <= 0) return 1;
    return limitar(capacidadArea(p, e, 'direccionObra', bonusCargo(e, 'operaciones')).valor / necesarios, 0, 1);
  }
  const C = D.constructora!;
  const necesarios = o.obras.filter((x) => !x.terminada).reduce((s, x) => s + Math.max(0.3, x.m2 / C.m2PorJefe), 0);
  if (necesarios <= 0) return 1;
  return limitar(capacidadArea(p, e, 'ingenieros', bonusCargo(e, 'operaciones')).valor / necesarios, 0, 1);
}

// ---------------- Terrenos y licitaciones ----------------

/** chico: un lote de hasta 450 m² (o del tope que se pase). */
function nuevoTerreno(p: EstadoPartida, e: Empresa, az: EstadoAzar, chico: boolean | number = false): TerrenoInmo {
  const D = datosInmo(e);
  const productos = D.productos ?? [];
  const pesos = [D.pesoSegmento.barato, D.pesoSegmento.intermedio, D.pesoSegmento.premium, 0.12];
  let r = entre(az, 0, pesos.reduce((s, x) => s + x, 0));
  let i = 0;
  while (i < pesos.length - 1 && r > pesos[i]) r -= pesos[i++];
  const prod = productos[Math.min(i, productos.length - 1)];
  const [min, max] = D.m2Terrenos;
  const tope = typeof chico === 'number' ? Math.max(min + 10, chico) : chico ? Math.min(max, 450) : max;
  const m2 = Math.round(Math.exp(entre(az, Math.log(min), Math.log(tope))) / 10) * 10;
  const incidencia = entre(az, D.incidenciaTerreno[0], D.incidenciaTerreno[1]);
  return {
    id: nuevoId(p, 'te'),
    barrio: elegir(az, BARRIOS),
    productoId: prod.id,
    m2,
    precioUSD: Math.round((m2 * prod.precioM2USD[e.pais] * factorCiudad(e) * incidencia) / 1000) * 1000,
    // (los dueños de lotes chicos, casi siempre familias, suelen aceptar departamentos a cambio)
    aceptaCanje: sucede(az, chico !== false ? 0.75 : 0.4),
    semanasRestantes: enteroEntre(az, 6, 20),
  };
}

/** Lo que sale un terreno hoy en la moneda del país (sin los gastos de escritura). */
export function precioTerreno(p: EstadoPartida, e: Empresa, t: TerrenoInmo): Centavos {
  return redondear(t.precioUSD * 100 * p.mundo.paises[e.pais].tipoDeCambio * p.mundo.paises.US.indicePrecios);
}

export function unidadesTerreno(e: Empresa, t: Pick<TerrenoInmo, 'm2' | 'productoId'>): number {
  return Math.max(2, Math.round(t.m2 / datosProducto(e, t.productoId).m2Unidad));
}

function nuevaLicitacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, tipo: DatosTipoObra): LicitacionInmo {
  const C = datosInmo(e).constructora!;
  const m2 = Math.round(Math.exp(entre(az, Math.log(tipo.m2[0]), Math.log(tipo.m2[1]))) / 10) * 10;
  const costoReal = redondear(m2 * costoM2(p, e, tipo.costoM2USD[e.pais]) * Math.exp(normal(az) * 0.07));
  const err = errorPresupuesto(p, e);
  const costoEstimado = redondear(costoReal * (1 + limitar(normal(az) * err, -0.3, 0.3)));
  const cliente = tipo.cliente === 'gobierno' ? elegir(az, CLIENTES_GOBIERNO) : tipo.cliente === 'empresa' ? elegir(az, CLIENTES_EMPRESA) : elegir(az, CLIENTES_PRIVADOS);
  void C;
  return {
    id: nuevoId(p, 'li'),
    tipoObraId: tipo.id,
    cliente,
    m2,
    semanasPlazo: Math.round(tipo.semanasBase + m2 / tipo.m2PorSemanaPlazo),
    costoEstimado,
    costoReal,
    presupuestoOficial: redondear(costoReal * (1 + tipo.margenRivales + entre(az, 0.03, 0.1))),
    rivales: enteroEntre(az, tipo.rivales[0], tipo.rivales[1]),
    semanasCierre: enteroEntre(az, 2, 5),
    oferta: null,
    ajuste: tipo.ajuste,
  };
}

/** Si te podés presentar a una licitación y, si no, por qué. */
export function puedeOfertar(_p: EstadoPartida, e: Empresa, l: LicitacionInmo): string | null {
  const o = op(e);
  const t = datosTipoObra(e, l.tipoObraId);
  if (o.m2Construidos < t.antecedentesM2) return `Piden antecedentes: haber construido ${formatoNumero(t.antecedentesM2)} m² (llevás ${formatoNumero(o.m2Construidos)}).`;
  if (t.cliente === 'gobierno' && !o.obraPublica) return 'No te presentás a obra pública (lo cambiás abajo).';
  return null;
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoInmobiliaria {
  const D = datosInmo(e);
  e.mercados.push(crearMercado(p, az, `${D.nombre} en ${ciudad(e.pais, opc.ciudadId).nombre}`, D.nombresCompetidores, 5, D.calidadCompetidores, 0, e.pais === 'US' ? 40 : 4, opc.ciudadId));
  const o: EstadoInmobiliaria = {
    tipo: 'inmobiliaria',
    indiceCosto: 1,
    terrenos: [],
    proyectos: [],
    licitaciones: [],
    obras: [],
    m2Construidos: 0,
    entregados: 0,
    reputacion: limitar(50 + (p.fundador.reputacion - 50) * 0.2 + (p.fundador.conocimiento.inmobiliaria - 30) / 6, 35, 65),
    inmobiliarias: true,
    obraPublica: e.modelo === 'publica',
    semanasFreno: 0,
    semanasHuelga: 0,
    semana: { unidades: 0, m2: 0, ventas: 0 },
    mesActual: mesVacio(),
    meses: [],
    siguienteNumero: 1,
  };
  e.operacion = o;
  if (D.tipo === 'desarrolladora') {
    // Siempre hay algún lote chico para empezar (un PH, un dúplex).
    o.terrenos.push(nuevoTerreno(p, e, az, 260), nuevoTerreno(p, e, az, true), nuevoTerreno(p, e, az, true));
    // (para arrancar siempre hay un lote chico por canje: así empiezan casi todas las desarrolladoras)
    o.terrenos[0].aceptaCanje = true;
    for (let i = 0; i < 2; i++) o.terrenos.push(nuevoTerreno(p, e, az));
    for (const t of o.terrenos) t.semanasRestantes += 8;
  } else {
    const tipos = D.tiposObra ?? [];
    for (let i = 0; i < 3; i++) o.licitaciones.push(nuevaLicitacion(p, e, az, tipos[0]));
    o.licitaciones.push(nuevaLicitacion(p, e, az, tipos[1]));
    for (const l of o.licitaciones) l.semanasCierre += 2;
  }
  return o;
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const D = datosInmo(e);
  if (D.tipo === 'desarrolladora') {
    comprarBien(p, e, 'Oficina, computadoras y programas de planos', redondear(desdeUSD(p, e.pais, D.inversionInicialUSD * 0.6, 'servicios')), 36, { iva: true });
    gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.inversionInicialUSD * 0.4, 'servicios')), 'Marca, página web y renders', { iva: true });
  } else {
    comprarBien(p, e, 'Hormigonera, andamios, herramientas y una camioneta', redondear(desdeUSD(p, e.pais, D.inversionInicialUSD * 0.8, 'obras')), 60, { iva: true });
    gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.inversionInicialUSD * 0.2, 'obras')), 'Registro de constructores, seguros y obrador', { iva: true });
  }
}

// ---------------- Desarrolladora: semana ----------------

function nombreProyecto(o: EstadoInmobiliaria, t: Pick<TerrenoInmo, 'barrio'>): string {
  const n = o.siguienteNumero++;
  return `Edificio ${t.barrio}${n > 1 ? ` ${n}` : ''}`;
}

/** Cobra a los compradores en pozo y, con lo que entra, devuelve deuda del proyecto. */
function cobrarCuotas(p: EstadoPartida, e: Empresa, pr: ProyectoInmo): void {
  if (pr.cuotasPendientes <= 0) return;
  const cuota = redondear(pr.cuotasPendientes / Math.max(4, semanasRestantes(pr)));
  if (cuota <= 0) return;
  vender(p, e, cuota, `Cuotas de los compradores de ${pr.nombre}`, { diferido: true, exento: true });
  pr.cuotasPendientes -= cuota;
  pr.cobrado += cuota;
  op(e).mesActual.cobrado += cuota;
}

/** Con lo que entra de un proyecto se devuelve primero el fideicomiso y después el préstamo de obra. */
function devolverDeuda(p: EstadoPartida, e: Empresa, pr: ProyectoInmo, disponible: Centavos): Centavos {
  // (se deja en la caja lo que vence en las próximas 4 semanas y un mes de gastos: devolver todo y no poder pagar sueldos sería peor)
  const vence = e.tesoreria.aPagar.filter((x) => x.semana <= p.semana + 4).reduce((s, x) => s + x.monto, 0);
  const gastosMes = e.historial.length > 0 ? estadoResultados(e.historial[e.historial.length - 1].movimientos).gastosOperativos : 0;
  disponible = Math.min(disponible, Math.max(0, e.libro.saldos.caja - vence - Math.max(0, gastosMes)));
  let usado = 0;
  if (pr.fideicomisoDeuda > 0 && disponible > 0) {
    const x = Math.floor(Math.min(pr.fideicomisoDeuda, disponible, Math.max(0, e.libro.saldos.caja)));
    if (x > 0) {
      mover(e.libro, p.semana, `Devolución a los inversores del fideicomiso (${pr.nombre})`, 'fondeo', 'caja', x, 'financiacion');
      pr.fideicomisoDeuda -= x;
      usado += x;
    }
  }
  const pres = pr.prestamoId ? e.financiamiento.prestamos.find((x) => x.id === pr.prestamoId) : undefined;
  if (pres && disponible - usado > 0) {
    const x = Math.floor(Math.min(pres.saldo, disponible - usado, Math.max(0, e.libro.saldos.caja)));
    if (x > 0) {
      registrar(e.libro, p.semana, `Devolución del préstamo de obra (${pr.nombre})`, [
        { cuenta: 'deudaBancaria', monto: x },
        { cuenta: 'caja', monto: -x },
      ], 'financiacion');
      pres.saldo -= x;
      pres.cuotaMensual = redondear((pres.saldo * pres.tasaAnual) / 12);
      usado += x;
    }
    if (pres.saldo <= 0) {
      e.financiamiento.prestamos = e.financiamiento.prestamos.filter((x) => x !== pres);
      pr.prestamoId = null;
    }
  }
  return usado;
}

function entregar(p: EstadoPartida, e: Empresa, o: EstadoInmobiliaria, pr: ProyectoInmo, sucesos: Suceso[]): void {
  const moneda = monedaDe(e.pais);
  // El saldo de los que compraron en pozo y lo que quedaba de cuotas se paga al escriturar.
  const saldo = pr.cuotasPendientes + pr.saldoEntrega;
  if (saldo > 0) vender(p, e, saldo, `Saldo de escritura de los compradores de ${pr.nombre}`, { diferido: true, exento: true });
  pr.cobrado += saldo;
  o.mesActual.cobrado += saldo;
  pr.cuotasPendientes = 0;
  pr.saldoEntrega = 0;
  // Se reconoce la venta de lo vendido en pozo y sale de la mercadería su costo.
  devengarDiferido(p, e, pr.valorVendido, `Entrega de ${pr.nombre}: ${formatoNumero(pr.vendidas)} unidades vendidas en pozo`);
  const costo = vendibles(pr) > 0 ? redondear((pr.costoTotal * pr.vendidas) / vendibles(pr)) : pr.costoTotal;
  if (costo > 0) mover(e.libro, p.semana, `Costo de las unidades entregadas (${pr.nombre})`, 'costoVentas', 'inventario', costo);
  pr.costoTotal -= costo;
  pr.ganancia += pr.valorVendido - costo;
  o.mesActual.ventas += pr.valorVendido;
  o.mesActual.costo += costo;
  pr.estado = 'terminado';
  pr.semanaEntrega = p.semana;
  o.entregados++;
  o.m2Construidos += pr.m2;
  // Cumplir el plazo prometido hace la marca (las semanas con la obra frenada son atraso).
  const atraso = Math.max(0, pr.semanasFrenada);
  o.reputacion = limitar(o.reputacion + (atraso <= 4 ? 4 : -Math.min(10, atraso / 4)), 0, 100);
  devolverDeuda(p, e, pr, saldo);
  sucesos.push({
    tipo: 'empresa',
    titulo: `Entregaste ${pr.nombre}`,
    texto: `${formatoNumero(pr.vendidas)} unidades vendidas en pozo pasan a ser de sus dueños: se reconocen ${formatoMoneda(pr.valorVendido, moneda)} de ventas. ${pr.unidadesCanje > 0 ? `El dueño del terreno recibe sus ${formatoNumero(pr.unidadesCanje)}. ` : ''}${disponibles(pr) > 0 ? `Quedan ${formatoNumero(disponibles(pr))} para vender terminadas (o alquilar).` : 'No queda nada por vender.'}${atraso > 4 ? ' La obra se atrasó y la gente lo nota.' : ''}`,
    frena: true,
  });
}

function semanaDesarrolladora(p: EstadoPartida, e: Empresa, az: EstadoAzar, sucesos: Suceso[]): void {
  const o = op(e);
  const D = datosInmo(e);
  const ep = p.mundo.paises[e.pais];
  const moneda = monedaDe(e.pais);
  const sda = fechaDe(p).semanaDelAnio;

  // 1) Permisos: los arquitectos hacen los trámites (sin ellos tarda mucho más).
  const enPermisos = o.proyectos.filter((x) => x.estado === 'permisos');
  const arq = capacidadArea(p, e, 'arquitectura').valor;
  const ritmoPermisos = enPermisos.length > 0 ? 0.45 + 0.55 * limitar(arq / (0.5 * enPermisos.length), 0, 1) : 1;
  for (const pr of enPermisos) {
    pr.semanasPermisos -= ritmoPermisos;
    if (pr.semanasPermisos <= 0) {
      pr.semanasPermisos = 0;
      pr.estado = 'obra';
      pr.presupuesto = redondear(pr.m2 * costoObraM2(p, e, pr.productoId) * RITMOS[pr.ritmo].costo);
      const hon = redondear(pr.presupuesto * D.honorarios * 0.5);
      gastar(p, e, 'inventario', hon, `Permisos aprobados: planos de obra y honorarios (${pr.nombre})`, { plazoSemanas: 4 });
      pr.costoTotal += hon;
      sucesos.push({ tipo: 'empresa', titulo: `Permisos aprobados: ${pr.nombre}`, texto: `Empieza la obra: unas ${formatoNumero(pr.semanasObra * RITMOS[pr.ritmo].duracion / SEMANAS_MES, 0)} meses y unos ${formatoMoneda(pr.presupuesto, moneda)} a precios de hoy. Se paga semana a semana: si no hay plata, la obra se frena.`, frena: false });
    }
  }

  // 2) Obra: avanza si hay plata para pagarla y alguien que la dirija.
  const cob = coberturaJefes(p, e);
  const efic = 0.55 + 0.45 * cob;
  const clima = invierno(e, sda) ? 0.88 : 1;
  for (const pr of o.proyectos) {
    if (pr.estado !== 'obra') continue;
    const r = RITMOS[pr.ritmo];
    const paso = Math.min(1 - pr.avance, (efic * clima * (o.semanasHuelga > 0 ? 0 : 1)) / Math.max(1, pr.semanasObra * r.duracion));
    if (paso <= 0) continue;
    const costo = redondear(pr.m2 * costoObraM2(p, e, pr.productoId) * paso * r.costo * (1 + (1 - cob) * 0.15));
    // Se paga a dos semanas: si no hay caja para lo que viene, la constructora para.
    const comprometido = e.tesoreria.aPagar.filter((x) => x.semana <= p.semana + 2).reduce((s, x) => s + x.monto, 0);
    if (e.libro.saldos.caja - comprometido < costo) {
      pr.semanasFrenada++;
      // Una obra parada también cuesta: seguridad, alquiler de equipos.
      gastar(p, e, 'gastosGenerales', redondear(costo * 0.08), `Obra parada: seguridad y equipos (${pr.nombre})`, {});
      if (!pr.avisoFrenada) {
        pr.avisoFrenada = true;
        sucesos.push({ tipo: 'alerta', titulo: `Se frenó la obra de ${pr.nombre}`, texto: `No hay plata para pagar la semana de obra (${formatoMoneda(costo, moneda)}). Mientras esté parada no avanza, cuesta igual cuidarla y los compradores se ponen nerviosos. Opciones: vender más en pozo, un fideicomiso con inversores, un préstamo de obra o poner plata.`, frena: true });
      }
      continue;
    }
    pr.avisoFrenada = false;
    gastar(p, e, 'inventario', costo, `Obra de ${pr.nombre}: ${formatoPorcentaje(paso, 1)} de avance`, { plazoSemanas: 2 });
    pr.costoTotal += costo;
    pr.gastadoObra += costo;
    pr.avance += paso;
    o.semana.m2 += pr.m2 * paso;
    o.mesActual.m2Obra += pr.m2 * paso;
    if (pr.avance >= 1 - 1e-9) {
      pr.avance = 1;
      entregar(p, e, o, pr, sucesos);
    }
  }

  // 3) Marketing: la marca de la desarrolladora (los carteles de obra también cuentan).
  const c = ciudad(e.pais, e.ciudad);
  const pob = c.hogares * 0.06;
  let alcance = 0;
  for (const ca of D.canales) {
    const ef = efectoCanal(p, e, ca, pob / 52, 1);
    alcance += (ef.contactos / Math.max(1, pob / 52)) * ca.construyeMarca * 0.5;
  }
  const carteles = o.proyectos.filter((x) => x.estado === 'obra' || x.estado === 'permisos').length * 0.0015;
  actualizarConocimiento(e, alcance + carteles + o.entregados * 0.0004, 0.012);

  // 4) Ventas de cada proyecto.
  const dp = PAISES[e.pais];
  const tasaReal = ep.tasaBase - ep.inflacionAnual;
  const tasaNormal = dp.tasaBase - dp.inflacionAnual;
  const porTasas = limitar(Math.exp(-6 * D.sensibilidad.tasas * (tasaReal - tasaNormal)), 0.35, 1.6);
  const tamanio = Math.pow(c.poblacion / 5_000_000, 0.35);
  const k = e.marketing.conocimiento;
  const porMarca = limitar(0.55 + k * 4, 0.55, 2.2);
  const porReputacion = limitar(0.6 + o.reputacion / 125, 0.6, 1.4);
  const activos = o.proyectos.filter((x) => disponibles(x) > 0 && x.estado !== 'cerrado').length;
  const porVendedores = 1 + 0.45 * limitar(capacidadArea(p, e, 'ventas', bonusCargo(e, 'comercial')).valor / Math.max(1, activos), 0, 1.5);
  const porInmobiliarias = o.inmobiliarias ? 1 + D.inmobiliarias.alcance : 1;
  const freno = o.semanasFreno > 0 ? 0.5 : 1;
  const comision = D.inmobiliarias.comision * (1 - bonusCargo(e, 'comercial') * 0.3);
  for (const pr of o.proyectos) {
    if (pr.estado === 'cerrado') continue;
    let quedan = disponibles(pr);
    if (pr.estado !== 'terminado') quedan = Math.min(quedan, Math.max(0, Math.ceil(pr.cupoPreventa * vendibles(pr) - 1e-9) - pr.vendidas));
    if (quedan <= 0) continue;
    const d = datosProducto(e, pr.productoId);
    const etapa = pr.estado === 'permisos' ? 0.45 : pr.estado === 'obra' ? 0.7 + 0.5 * pr.avance : 1.2;
    // (muy por encima del mercado, la gente compra en el edificio de al lado: la demanda se desploma)
    const porPrecio = Math.pow(Math.max(0.3, pr.precioRelativo), d.elasticidad) * Math.exp(-8 * Math.max(0, pr.precioRelativo - 1.05));
    const porEconomia = efectoEconomia(ep, d.economia * D.sensibilidad.economia);
    const porAjuste = pr.estado !== 'terminado' && pr.ajuste === 'fijo' && e.pais === 'AR' ? 1.3 : 1;
    const porTamanio = Math.pow(Math.max(2, pr.unidades) / 20, 0.3);
    const media = (d.absorcionMes / SEMANAS_MES) * tamanio * porTamanio * etapa * porPrecio * porEconomia * porTasas * porMarca * porReputacion * porVendedores * porInmobiliarias * porAjuste * freno * (pr.semanasFrenada > 0 && pr.avisoFrenada ? 0.4 : 1);
    const n = Math.min(quedan, poisson(az, media));
    for (let i = 0; i < n; i++) {
      const precio = precioUnidad(p, e, pr);
      if (o.inmobiliarias) gastar(p, e, 'comisiones', redondear(precio * comision), `Comisión de la inmobiliaria (${pr.nombre})`, {});
      if (pr.estado === 'terminado') {
        vender(p, e, precio, `Venta de una unidad terminada de ${pr.nombre}`, { exento: true });
        const costo = redondear(pr.costoTotal / Math.max(1, disponibles(pr)));
        if (costo > 0) mover(e.libro, p.semana, `Costo de la unidad vendida (${pr.nombre})`, 'costoVentas', 'inventario', costo);
        pr.costoTotal -= costo;
        pr.ganancia += precio - costo;
        pr.vendidas++;
        pr.cobrado += precio;
        o.mesActual.ventas += precio;
        o.mesActual.costo += costo;
        o.mesActual.cobrado += precio;
        devolverDeuda(p, e, pr, precio);
      } else {
        const anticipo = redondear(precio * D.preventa.anticipo);
        vender(p, e, anticipo, `Anticipo de una unidad en pozo de ${pr.nombre}`, { diferido: true, exento: true });
        pr.valorVendido += precio;
        pr.cuotasPendientes += redondear(precio * D.preventa.cuotas);
        pr.saldoEntrega += precio - anticipo - redondear(precio * D.preventa.cuotas);
        pr.cobrado += anticipo;
        pr.vendidas++;
        pr.vendidasPozo++;
        o.mesActual.cobrado += anticipo;
      }
      o.semana.unidades++;
      o.semana.ventas += precio;
      o.mesActual.unidades++;
    }
    if (pr.estado === 'terminado' && disponibles(pr) === 0 && pr.alquiladas === 0 && deudaProyecto(e, pr) <= 0) {
      pr.estado = 'cerrado';
      sucesos.push({ tipo: 'logro', titulo: `Vendiste todo ${pr.nombre}`, texto: `Ganancia del proyecto: ${formatoMoneda(pr.ganancia, moneda)} (antes de impuestos y de los gastos de la empresa).`, frena: false });
    }
  }
  // 5) Cuotas de los que compraron en pozo.
  for (const pr of o.proyectos) if (pr.estado === 'permisos' || pr.estado === 'obra') cobrarCuotas(p, e, pr);
}

// ---------------- Constructora: semana ----------------

function semanaConstructora(p: EstadoPartida, e: Empresa, az: EstadoAzar, sucesos: Suceso[]): void {
  const o = op(e);
  const D = datosInmo(e);
  const ep = p.mundo.paises[e.pais];
  const moneda = monedaDe(e.pais);
  const sda = fechaDe(p).semanaDelAnio;
  const c = ciudad(e.pais, e.ciudad);

  // 1) Marketing: las relaciones con desarrolladoras y empresas.
  const pob = c.poblacion * 0.002;
  let alcance = 0;
  for (const ca of D.canales) {
    const ef = efectoCanal(p, e, ca, pob / 52, 1);
    alcance += (ef.contactos / Math.max(1, pob / 52)) * ca.construyeMarca * 0.5;
  }
  actualizarConocimiento(e, alcance + o.obras.filter((x) => !x.terminada).length * 0.001, 0.01);

  // 2) Licitaciones nuevas (las privadas, más si te conocen; las públicas, si te presentás).
  const tamanio = Math.pow(c.poblacion / 5_000_000, 0.5);
  const porMarca = limitar(0.6 + e.marketing.conocimiento * 4, 0.6, 2);
  for (const t of D.tiposObra ?? []) {
    if (o.licitaciones.length >= MAX_LICITACIONES) break;
    const econ = t.cliente === 'gobierno' ? 1 : efectoEconomia(ep, D.sensibilidad.economia * (t.id === 'edificio' ? 1.5 : 1));
    const media = (t.porMes / SEMANAS_MES) * tamanio * econ * (t.cliente === 'gobierno' ? 1 : porMarca);
    if (sucede(az, Math.min(0.9, media))) o.licitaciones.push(nuevaLicitacion(p, e, az, t));
  }

  // 3) Cierre de las licitaciones: gana la oferta más baja (los clientes castigan a las constructoras con mala fama).
  for (const l of [...o.licitaciones]) {
    l.semanasCierre--;
    if (l.semanasCierre > 0) continue;
    o.licitaciones = o.licitaciones.filter((x) => x !== l);
    if (l.oferta == null) continue;
    const t = datosTipoObra(e, l.tipoObraId);
    let mejorRival = Infinity;
    for (let i = 0; i < l.rivales; i++) mejorRival = Math.min(mejorRival, l.costoReal * (1 + t.margenRivales + (l.ajuste === 'fijo' && e.pais === 'AR' ? 0.08 : 0) + normal(az) * 0.03) * (1 + normal(az) * 0.03));
    const efectiva = l.oferta * (1 + (55 - o.reputacion) / 400);
    o.mesActual.ofertas++;
    if (l.oferta > l.presupuestoOficial * 1.15) {
      sucesos.push({ tipo: 'empresa', titulo: `Licitación perdida: ${t.nombre.toLowerCase()} de ${l.cliente}`, texto: `Tu oferta (${formatoMoneda(l.oferta, moneda)}) pasaba demasiado el presupuesto oficial (${formatoMoneda(l.presupuestoOficial, moneda)}).`, frena: false });
      continue;
    }
    if (efectiva < mejorRival) {
      o.mesActual.ganadas++;
      const ob: ObraInmo = {
        id: nuevoId(p, 'ob'),
        nombre: `${t.nombre} ${l.cliente} (${formatoNumero(l.m2)} m²)`,
        tipoObraId: t.id,
        cliente: t.cliente,
        m2: l.m2,
        precio: l.oferta,
        indiceFirma: ep.indicePrecios,
        ajuste: l.ajuste,
        costoM2: redondear(l.costoReal / Math.max(1, l.m2)),
        semanasPlazo: l.semanasPlazo,
        semanaInicio: p.semana,
        avance: 0,
        certificado: 0,
        gastado: 0,
        facturado: 0,
        retenido: 0,
        anticipo: 0,
        anticipoPendiente: 0,
        multas: 0,
        adicionales: 0,
        terminada: false,
      };
      o.obras.push(ob);
      // El cliente adelanta una parte al firmar (se descuenta de los certificados): con eso arranca la obra.
      const C = datosInmo(e).constructora!;
      const ant = redondear(l.oferta * C.anticipo[t.cliente]);
      if (ant > 0) {
        vender(p, e, ant, `Anticipo financiero: ${ob.nombre}`, { diferido: true });
        ob.anticipo = ant;
        ob.anticipoPendiente = ant;
      }
      const margen = l.oferta / Math.max(1, l.costoEstimado) - 1;
      sucesos.push({ tipo: 'empresa', titulo: `¡Ganaste la licitación! ${t.nombre} de ${l.cliente}`, texto: `${formatoNumero(l.m2)} m² en ${formatoNumero(l.semanasPlazo)} semanas por ${formatoMoneda(l.oferta, moneda)} (${formatoPorcentaje(margen, 0)} sobre lo que estimaste que cuesta). La segunda oferta fue ${formatoMoneda(redondear(mejorRival), moneda)}. ${l.ajuste === 'indice' ? 'Tiene ajuste por inflación.' : 'Es a precio fijo: si los costos suben, perdés vos.'}${capacidadCuadrillas(p, e) <= 0 ? ' Ojo: no tenés capataces. Sin cuadrillas la obra no avanza: contratalos en Equipo.' : ''}`, frena: true });
    } else {
      sucesos.push({ tipo: 'empresa', titulo: `Licitación perdida: ${t.nombre.toLowerCase()} de ${l.cliente}`, texto: `Ganó una oferta de ${formatoMoneda(redondear(mejorRival), moneda)}; la tuya era ${formatoMoneda(l.oferta, moneda)}.`, frena: false });
    }
  }

  // 4) Obras: las cuadrillas se reparten según lo que pide cada obra.
  const activas = o.obras.filter((x) => !x.terminada);
  const cob = coberturaJefes(p, e);
  const efic = (0.55 + 0.45 * cob) * (invierno(e, sda) ? 0.85 : 1) * (o.semanasHuelga > 0 ? 0 : 1);
  const cuadrillas = capacidadCuadrillas(p, e);
  const pide = activas.map((x) => {
    const t = datosTipoObra(e, x.tipoObraId);
    const restantes = Math.max(1, x.semanaInicio + x.semanasPlazo - p.semana);
    return { x, t, m2: Math.max(0, (1 - x.avance) * x.m2) / restantes, cuadrillas: 0 };
  });
  const cuadrillasPedidas = pide.reduce((s, q) => s + q.m2 / q.t.m2PorCuadrilla, 0);
  for (const q of pide) q.cuadrillas = cuadrillasPedidas > 0 ? cuadrillas * ((q.m2 / q.t.m2PorCuadrilla) / cuadrillasPedidas) : 0;
  for (const q of pide) {
    const ob = q.x;
    const hecho = Math.min((1 - ob.avance) * ob.m2, q.cuadrillas * q.t.m2PorCuadrilla * efic, q.m2 * 1.6 + 1);
    if (hecho <= 0) continue;
    const factorPrecios = ep.indicePrecios / Math.max(1e-9, ob.indiceFirma);
    const costo = redondear(hecho * ob.costoM2 * factorPrecios * o.indiceCosto * (1 + (1 - cob) * 0.2) * (1 - bonusCargo(e, 'operaciones') * 0.05));
    // (los corralones dan 30 días; los jornales se pagan la semana siguiente)
    const materiales = redondear(costo * 0.55);
    gastar(p, e, 'costoVentas', materiales, `Materiales: ${ob.nombre}`, { iva: true, plazoSemanas: 4 });
    gastar(p, e, 'costoVentas', costo - materiales, `Jornales y subcontratos: ${ob.nombre}`, { plazoSemanas: 1 });
    ob.gastado += costo;
    ob.avance = Math.min(1, ob.avance + hecho / ob.m2);
    o.semana.m2 += hecho;
    o.mesActual.m2Obra += hecho;
    o.mesActual.costo += costo;
    if (ob.avance >= 1 - 1e-9) terminarObra(p, e, o, ob, sucesos);
  }
}

function certificar(p: EstadoPartida, e: Empresa, o: EstadoInmobiliaria, ob: ObraInmo): void {
  const C = datosInmo(e).constructora!;
  const delta = ob.avance - ob.certificado;
  if (delta <= 1e-9) return;
  const monto = redondear(delta * (precioActual(p, e, ob) + ob.adicionales));
  ob.certificado = ob.avance;
  if (monto <= 0) return;
  const plazo = C.plazoSemanas[ob.cliente as 'privado' | 'empresa' | 'gobierno'][e.pais];
  const ret = redondear(monto * C.retencion);
  // (lo que el cliente adelantó al firmar se descuenta de cada certificado, en proporción)
  const desc = ob.terminada || ob.avance >= 1 - 1e-9 ? ob.anticipoPendiente : Math.min(ob.anticipoPendiente, redondear(delta * ob.anticipo));
  if (desc > 0) {
    devengarDiferido(p, e, desc, `Anticipo descontado del certificado: ${ob.nombre}`);
    ob.anticipoPendiente -= desc;
  }
  vender(p, e, monto - ret - desc, `Certificado de avance: ${ob.nombre}`, { plazoSemanas: plazo, origen: ob.cliente });
  vender(p, e, ret, `Retención: ${ob.nombre}`, { plazoSemanas: 520, origen: 'retencion' });
  ob.facturado += monto;
  ob.retenido += ret;
  o.mesActual.certificados += monto;
  o.mesActual.ventas += monto;
}

function terminarObra(p: EstadoPartida, e: Empresa, o: EstadoInmobiliaria, ob: ObraInmo, sucesos: Suceso[]): void {
  const C = datosInmo(e).constructora!;
  const moneda = monedaDe(e.pais);
  certificar(p, e, o, ob);
  ob.terminada = true;
  // La retención se cobra con la recepción de la obra.
  for (const x of e.tesoreria.aCobrar) if (x.concepto === `Retención: ${ob.nombre}`) x.semana = p.semana + 8;
  const atraso = Math.max(0, p.semana - (ob.semanaInicio + ob.semanasPlazo));
  if (atraso > 0) {
    const multa = redondear(precioActual(p, e, ob) * C.multaSemanal * atraso);
    gastar(p, e, 'otrosGastos', multa, `Multa por atraso (${atraso} semanas): ${ob.nombre}`, {});
    ob.multas += multa;
  }
  o.reputacion = limitar(o.reputacion + (atraso <= 2 ? 3 : -Math.min(10, atraso / 3)), 0, 100);
  o.m2Construidos += ob.m2;
  const resultado = ob.facturado - ob.gastado - ob.multas;
  sucesos.push({
    tipo: 'empresa',
    titulo: `Terminaste la obra: ${ob.nombre}`,
    texto: `${atraso > 0 ? `Con ${atraso} semanas de atraso (multa de ${formatoMoneda(ob.multas, moneda)}). ` : 'A tiempo. '}Facturaste ${formatoMoneda(ob.facturado, moneda)} y gastaste ${formatoMoneda(ob.gastado, moneda)}: ${resultado >= 0 ? 'ganaste' : 'perdiste'} ${formatoMoneda(Math.abs(resultado), moneda)}. La retención (${formatoMoneda(ob.retenido, moneda)}) se cobra en unas 8 semanas. Ya llevás ${formatoNumero(o.m2Construidos)} m² construidos.`,
    frena: false,
  });
}

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  o.semana = { unidades: 0, m2: 0, ventas: 0 };
  if (o.semanasFreno > 0) o.semanasFreno--;
  if (o.semanasHuelga > 0) o.semanasHuelga--;
  // El costo de construir se acomoda de a poco a la inflación general (los golpes de cemento o de gremio se diluyen).
  o.indiceCosto += (1 - o.indiceCosto) * 0.004;
  if (esDesarrolladora(e)) semanaDesarrolladora(p, e, az, sucesos);
  else semanaConstructora(p, e, az, sucesos);
  return sucesos;
}

// ---------------- Cierre de mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const D = datosInmo(e);
  const ep = p.mundo.paises[e.pais];
  const moneda = monedaDe(e.pais);
  const gente = e.equipo.areas.reduce((s, a) => s + personas(a), 0) + e.equipo.ejecutivos.length;
  gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, D.fijoMesUSD * (1 + gente / 15), 'alquileres')), D.tipo === 'desarrolladora' ? 'Oficina, seguros y estudio contable' : 'Oficina, obrador, seguros y mantenimiento de equipos', { iva: true });

  if (D.tipo === 'desarrolladora') {
    for (const pr of o.proyectos) {
      // Cuotas ajustadas por el índice de la construcción.
      if (pr.ajuste === 'indice' && (pr.cuotasPendientes > 0 || pr.saldoEntrega > 0)) {
        const f = ep.inflacionAnual / 12;
        const suba = redondear((pr.cuotasPendientes + pr.saldoEntrega) * f);
        pr.cuotasPendientes = redondear(pr.cuotasPendientes * (1 + f));
        pr.saldoEntrega = redondear(pr.saldoEntrega * (1 + f));
        pr.valorVendido += suba;
      }
      // Fideicomiso: la deuda con los inversores corre con la inflación más una tasa.
      if (pr.fideicomisoDeuda > 0) {
        const tasa = ep.inflacionAnual + D.fideicomiso.tasaReal * (1 - bonusCargo(e, 'finanzas') * 0.3);
        const interes = redondear((pr.fideicomisoDeuda * Math.max(0.02, tasa)) / 12);
        mover(e.libro, p.semana, `Rendimiento del fideicomiso (${pr.nombre})`, 'intereses', 'fondeo', interes);
        pr.fideicomisoDeuda += interes;
      }
      // Lo que se alquila: renta todos los meses (y paga expensas e impuestos).
      if (pr.alquiladas > 0) {
        const valor = precioUnidad(p, e, pr, false) * pr.alquiladas;
        const renta = redondear((valor * D.alquiler.rendimiento[e.pais]) / 12);
        vender(p, e, renta, `Alquileres de ${pr.nombre} (${formatoNumero(pr.alquiladas)} unidades)`, { exento: true });
        gastar(p, e, 'gastosGenerales', redondear((valor * D.alquiler.gastos) / 12), `Expensas e impuestos de lo alquilado (${pr.nombre})`, {});
        o.mesActual.alquileres += renta;
        o.mesActual.ventas += renta;
      }
      // Con la caja que sobra se sigue devolviendo deuda de los proyectos terminados.
      if (pr.estado === 'terminado' && deudaProyecto(e, pr) > 0) devolverDeuda(p, e, pr, Math.max(0, e.libro.saldos.caja * 0.5));
      if (pr.estado === 'terminado' && disponibles(pr) === 0 && pr.alquiladas === 0 && deudaProyecto(e, pr) <= 0) pr.estado = 'cerrado';
    }
    // Terrenos: se venden (a otros) y aparecen nuevos.
    for (const t of o.terrenos) t.semanasRestantes -= SEMANAS_MES;
    o.terrenos = o.terrenos.filter((t) => t.semanasRestantes > 0);
    const chicos = o.terrenos.filter((t) => t.m2 <= 600).length;
    while (o.terrenos.length < MAX_TERRENOS - 1) o.terrenos.push(nuevoTerreno(p, e, az, chicos + o.terrenos.length < 2));
    // Los proyectos cerrados viejos se archivan.
    const cerrados = o.proyectos.filter((x) => x.estado === 'cerrado');
    if (cerrados.length > 6) o.proyectos = o.proyectos.filter((x) => x.estado !== 'cerrado' || cerrados.slice(-6).includes(x));
  } else {
    const C = D.constructora!;
    for (const ob of o.obras) if (!ob.terminada) certificar(p, e, o, ob);
    // La caución: un seguro sobre lo que falta de cada contrato.
    const caucion = redondear((caucionUsada(p, e) * C.caucionAnual) / 12);
    if (caucion > 0) gastar(p, e, 'gastosGenerales', caucion, 'Seguros de caución de las obras', {});
    const terminadas = o.obras.filter((x) => x.terminada);
    if (terminadas.length > 8) o.obras = o.obras.filter((x) => !x.terminada || terminadas.slice(-8).includes(x));
    // Avisos de obras atrasadas.
    for (const ob of o.obras) {
      if (ob.terminada) continue;
      const esperado = limitar((p.semana - ob.semanaInicio) / ob.semanasPlazo, 0, 1);
      if (esperado - ob.avance > 0.15 && sucede(az, 0.5)) {
        sucesos.push({ tipo: 'alerta', titulo: `Obra atrasada: ${ob.nombre}`, texto: `Va ${formatoPorcentaje(ob.avance, 0)} y debería ir ${formatoPorcentaje(esperado, 0)}. Si terminás tarde hay multa (${formatoPorcentaje(C.multaSemanal, 2)} del contrato por semana). Más capataces y jefes de obra la apuran.`, frena: false });
      }
    }
  }

  o.meses.push(o.mesActual);
  if (o.meses.length > 36) o.meses.shift();
  o.mesActual = mesVacio();

  // Competencia: se mueven para que la lista tenga vida (su peso en la demanda está en la absorción del mercado).
  const m0 = e.mercados[0];
  const ultimo = o.meses[o.meses.length - 1];
  m0.participacion = limitar((ultimo?.ventas ?? 0) / Math.max(1, desdeUSD(p, e.pais, (D.mercadoUSD / 12) * (e.pais === 'US' ? 0.02 : 0.01), 'obras')), 0, 0.5);
  const haceUnAnio = e.historial.length >= 12 ? e.historial[e.historial.length - 12].indicadores['participacion'] ?? 0 : 0;
  sucesos.push(...mesCompetidores(p, m0, { precioRelativo: 1, calidad: 50 + (o.reputacion - 50) * 0.5, participacion: m0.participacion, participacionHaceUnAnio: haceUnAnio, ventasSemanaUSDReferencia: e.pais === 'US' ? 400_000 : 60_000 }, az, D.nombresCompetidores, D.calidadCompetidores, 0, e.pais === 'US' ? 40 : 4));
  void competidoresActivos;
  void moneda;
  return sucesos;
}

// ---------------- Decisiones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const D = datosInmo(e);
  const ep = p.mundo.paises[e.pais];
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const proyecto = () => o.proyectos.find((x) => x.id === a.proyectoId);
  switch (a.tipo) {
    case 'comprarTerreno': {
      const t = o.terrenos.find((x) => x.id === a.terrenoId);
      if (!t) return { ok: false, mensaje: 'Ese terreno ya no está.' };
      if (o.proyectos.filter((x) => x.estado !== 'cerrado').length >= MAX_PROYECTOS) return { ok: false, mensaje: `Ya tenés ${MAX_PROYECTOS} proyectos en marcha.` };
      const canje = a.canje === true;
      if (canje && !t.aceptaCanje) return { ok: false, mensaje: 'El dueño no acepta canje: quiere la plata.' };
      const precio = precioTerreno(p, e, t);
      const gastos = redondear(precio * D.gastosCompraTerreno * (canje ? 0.5 : 1));
      const total = (canje ? 0 : precio) + gastos;
      const d = datosProducto(e, t.productoId);
      const m2 = t.m2;
      const presupuesto = redondear(m2 * costoObraM2(p, e, t.productoId));
      const hon = redondear(presupuesto * D.honorarios * 0.5);
      if (e.libro.saldos.caja < total + hon) return { ok: false, mensaje: `Hacen falta ${formatoMoneda(total + hon, moneda)} (${canje ? 'escritura' : 'terreno y escritura'} y la primera parte de los planos) y no alcanza la caja.` };
      gastar(p, e, 'inventario', total, canje ? `Escritura del terreno en ${t.barrio} (por canje)` : `Compra del terreno en ${t.barrio} (${formatoNumero(m2)} m² construibles)`, {});
      gastar(p, e, 'inventario', hon, `Anteproyecto y planos para permisos (${t.barrio})`, {});
      const unidades = unidadesTerreno(e, t);
      const [pmin, pmax] = D.permisosSemanas[e.pais];
      const pr: ProyectoInmo = {
        id: nuevoId(p, 'pi'),
        nombre: nombreProyecto(o, t),
        barrio: t.barrio,
        productoId: t.productoId,
        estado: 'permisos',
        m2,
        unidades,
        unidadesCanje: canje ? Math.max(1, Math.round(unidades * D.canje)) : 0,
        alquiladas: 0,
        semanasPermisos: Math.round(entre(az, pmin, pmax) * (m2 > 3_000 ? 1.2 : 1)),
        semanasObra: Math.round(D.obraSemanasBase + m2 / D.obraM2PorSemana),
        avance: 0,
        ritmo: 1,
        semanasFrenada: 0,
        presupuesto,
        gastadoObra: 0,
        costoTotal: total + hon,
        costoTerreno: total,
        canje,
        precioRelativo: 1,
        cupoPreventa: 0.8,
        ajuste: e.pais === 'AR' ? 'indice' : 'fijo',
        vendidas: 0,
        vendidasPozo: 0,
        valorVendido: 0,
        cuotasPendientes: 0,
        saldoEntrega: 0,
        alquilar: e.modelo === 'renta',
        cobrado: 0,
        ganancia: 0,
        fideicomiso: 0,
        fideicomisoDeuda: 0,
        prestamoId: null,
        semanaInicio: p.semana,
        semanaEntrega: null,
      };
      o.proyectos.push(pr);
      o.terrenos = o.terrenos.filter((x) => x !== t);
      return { ok: true, mensaje: `${pr.nombre}: ${formatoNumero(unidades)} ${d.corto}${canje ? ` (${formatoNumero(pr.unidadesCanje)} son del dueño del terreno)` : ''}. Ahora van los permisos: unas ${formatoNumero(pr.semanasPermisos)} semanas. Ya podés vender en pozo.` };
    }
    case 'precio': {
      const pr = proyecto();
      const v = num('valor');
      if (!pr || !Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      pr.precioRelativo = limitar(v, 0.6, 1.6);
      return { ok: true, mensaje: `${pr.nombre}: precio en ${formatoPorcentaje(pr.precioRelativo, 0)} del mercado (${formatoMoneda(precioUnidad(p, e, pr), moneda)} por unidad hoy).` };
    }
    case 'cupoPreventa': {
      const pr = proyecto();
      const v = num('valor');
      if (!pr || !Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      pr.cupoPreventa = limitar(v, 0, 1);
      return { ok: true, mensaje: `${pr.nombre}: hasta ${formatoPorcentaje(pr.cupoPreventa, 0)} de las unidades se vende en pozo.` };
    }
    case 'ritmo': {
      const pr = proyecto();
      const v = Math.round(num('valor'));
      if (!pr || !(v >= 0 && v <= 2)) return { ok: false, mensaje: 'Valor inválido.' };
      pr.ritmo = v;
      return { ok: true, mensaje: `${pr.nombre}: obra a ritmo ${RITMOS[v].nombre.toLowerCase()}.` };
    }
    case 'ajuste': {
      const pr = proyecto();
      if (!pr) return { ok: false, mensaje: 'Proyecto desconocido.' };
      pr.ajuste = a.valor === 'fijo' ? 'fijo' : 'indice';
      return { ok: true, mensaje: pr.ajuste === 'fijo' ? 'Las cuotas de los que compren desde ahora son fijas: se vende más, pero la inflación se las come.' : 'Las cuotas de los que compren desde ahora se ajustan por el índice de la construcción.' };
    }
    case 'alquilar': {
      const pr = proyecto();
      if (!pr || (pr.estado !== 'terminado' && pr.estado !== 'cerrado')) return { ok: false, mensaje: 'Solo se alquila lo terminado.' };
      if (a.valor === true) {
        const n = disponibles(pr);
        if (n <= 0) return { ok: false, mensaje: 'No quedan unidades sin vender.' };
        pr.alquiladas += n;
        pr.estado = 'terminado';
        return { ok: true, mensaje: `Te quedás con ${formatoNumero(n)} unidades para alquilar: rentan todos los meses, pero la plata queda en el edificio.` };
      }
      pr.alquiladas = 0;
      return { ok: true, mensaje: 'Las unidades alquiladas vuelven a estar a la venta (cuando se van los inquilinos).' };
    }
    case 'fideicomiso': {
      const pr = proyecto();
      const f = num('fraccion');
      if (!pr || pr.estado === 'terminado' || pr.estado === 'cerrado') return { ok: false, mensaje: 'Solo para proyectos sin terminar.' };
      if (pr.fideicomiso > 0) return { ok: false, mensaje: 'Este proyecto ya tiene su fideicomiso.' };
      const maximo = o.entregados > 0 ? D.fideicomiso.maximo : D.fideicomiso.maximoPrimero;
      if (!(f > 0 && f <= maximo + 1e-9)) return { ok: false, mensaje: `Los inversores ponen hasta ${formatoPorcentaje(maximo, 0)} del costo de obra${o.entregados > 0 ? '' : ' (es tu primer edificio)'}.` };
      if (o.reputacion < 40) return { ok: false, mensaje: 'Con la fama que tiene la empresa, nadie quiere poner plata.' };
      const monto = redondear(f * Math.max(pr.presupuesto, pr.m2 * costoObraM2(p, e, pr.productoId)));
      mover(e.libro, p.semana, `Fideicomiso con inversores (${pr.nombre})`, 'caja', 'fondeo', monto, 'financiacion');
      gastar(p, e, 'gastosGenerales', redondear(monto * 0.01), `Armado del fideicomiso: abogados y escribanía (${pr.nombre})`, {});
      pr.fideicomiso = monto;
      pr.fideicomisoDeuda = monto;
      const tasa = ep.inflacionAnual + D.fideicomiso.tasaReal * (1 - bonusCargo(e, 'finanzas') * 0.3);
      return { ok: true, mensaje: `Los inversores ponen ${formatoMoneda(monto, moneda)}. Se les devuelve con lo que se cobre al entregar, más ${formatoPorcentaje(tasa, 0)} por año (la inflación y ${formatoPorcentaje(D.fideicomiso.tasaReal, 0)}).` };
    }
    case 'prestamoObra': {
      const pr = proyecto();
      const f = num('fraccion');
      if (!pr || pr.estado === 'terminado' || pr.estado === 'cerrado') return { ok: false, mensaje: 'Solo para proyectos sin terminar.' };
      if (pr.prestamoId) return { ok: false, mensaje: 'Este proyecto ya tiene préstamo de obra.' };
      if (o.entregados < D.prestamoObra.antecedentes) return { ok: false, mensaje: `El banco presta para obra a desarrolladoras que ya entregaron ${D.prestamoObra.antecedentes === 1 ? 'un edificio' : `${D.prestamoObra.antecedentes} edificios`}.` };
      if (e.mora.vencido > 0) return { ok: false, mensaje: 'El banco no presta a empresas con pagos atrasados.' };
      if (!(f > 0 && f <= D.prestamoObra.maximo + 1e-9)) return { ok: false, mensaje: `El banco presta hasta ${formatoPorcentaje(D.prestamoObra.maximo, 0)} del costo de obra.` };
      const monto = redondear(f * Math.max(pr.presupuesto, pr.m2 * costoObraM2(p, e, pr.productoId)));
      const dp = PAISES[e.pais];
      const tasa = Math.max(0.03, ep.tasaBase + dp.spreadBancario - 0.01 - bonusCargo(e, 'finanzas') * 0.012);
      const pres: Prestamo = {
        id: nuevoId(p, 'pr'),
        banco: e.pais === 'US' ? 'First Builders Bank' : 'Banco de la Construcción',
        capitalInicial: monto,
        saldo: monto,
        tasaAnual: tasa,
        plazoMeses: 60,
        cuotaMensual: redondear((monto * tasa) / 12),
        mesesRestantes: 60,
        garantiaPersonal: false,
        cuotasImpagas: 0,
        semanaOtorgado: p.semana,
        tipo: 'banco',
        proyectoId: pr.id,
      };
      mover(e.libro, p.semana, `Préstamo de obra (${pr.nombre})`, 'caja', 'deudaBancaria', monto, 'financiacion');
      e.financiamiento.prestamos.push(pres);
      pr.prestamoId = pres.id;
      return { ok: true, mensaje: `El banco presta ${formatoMoneda(monto, moneda)} al ${formatoPorcentaje(tasa, 1)} anual, con el edificio como garantía. Pagás los intereses por mes; el capital se devuelve con las ventas.` };
    }
    case 'inmobiliarias':
      o.inmobiliarias = a.valor === true;
      return { ok: true, mensaje: o.inmobiliarias ? 'Vendés también con inmobiliarias: llegan muchos más interesados, pero se quedan una comisión.' : 'Vendés solo con tus vendedores y los avisos: sin comisión, pero llegan menos.' };
    case 'obraPublica':
      o.obraPublica = a.valor === true;
      return { ok: true, mensaje: o.obraPublica ? 'Te presentás también a obra pública: contratos grandes con ajuste, pero cobrás con atraso.' : 'Solo obra privada.' };
    case 'ofertar': {
      const l = o.licitaciones.find((x) => x.id === a.licitacionId);
      const margen = num('margen');
      if (!l) return { ok: false, mensaje: 'Esa licitación ya cerró.' };
      if (!(margen >= -0.15 && margen <= 0.5)) return { ok: false, mensaje: 'Elegí un margen entre −15% y 50%.' };
      const no = puedeOfertar(p, e, l);
      if (no) return { ok: false, mensaje: no };
      const nuevas = l.oferta == null ? 1 : 0;
      if (o.licitaciones.filter((x) => x.oferta != null).length + nuevas > maxOfertas(p, e)) return { ok: false, mensaje: `Tus presupuestistas no llegan a preparar más de ${maxOfertas(p, e)} ofertas a la vez.` };
      const oferta = redondear(l.costoEstimado * (1 + margen));
      const libre = capacidadCaucion(p, e) - caucionUsada(p, e) + (l.oferta ?? 0);
      if (oferta > libre) return { ok: false, mensaje: `La aseguradora no te da caución por tanto: te quedan ${formatoMoneda(Math.max(0, libre), moneda)} (depende del patrimonio de la empresa).` };
      if (l.oferta == null) gastar(p, e, 'gastosGenerales', redondear(Math.min(oferta * 0.002, desdeUSD(p, e.pais, 3_000, 'servicios'))), `Pliego y armado de la oferta (${l.cliente})`, {});
      l.oferta = oferta;
      return { ok: true, mensaje: `Ofertaste ${formatoMoneda(oferta, moneda)} (${margen >= 0 ? '+' : ''}${formatoPorcentaje(margen, 0)} sobre lo que estimás que cuesta). Cierra en ${l.semanasCierre} semana${l.semanasCierre === 1 ? '' : 's'}.` };
    }
    case 'retirarOferta': {
      const l = o.licitaciones.find((x) => x.id === a.licitacionId);
      if (!l || l.oferta == null) return { ok: false, mensaje: 'No ofertaste en esa licitación.' };
      l.oferta = null;
      return { ok: true, mensaje: 'Retiraste la oferta.' };
    }
    default:
      return { ok: false, mensaje: 'Acción desconocida.' };
  }
}

// ---------------- Métricas ----------------

function doce(e: Empresa, n = 12) {
  const ult = e.historial.slice(-n);
  const er = estadoResultados(sumarMovimientos(ult));
  return { er, meses: ult.length };
}

export function sumaMeses(o: EstadoInmobiliaria, k: keyof MesInmobiliaria, n = 12): number {
  return o.meses.slice(-n).reduce((s, m) => s + m[k], 0);
}

/** Cartera de obras contratadas: lo que falta facturar. */
export function cartera(p: EstadoPartida, e: Empresa): Centavos {
  return op(e).obras.filter((x) => !x.terminada).reduce((s, x) => s + redondear((precioActual(p, e, x) + x.adicionales) * (1 - x.certificado)), 0);
}

/** Margen que se espera ganar en lo que falta de cada obra (con los costos de hoy). */
export function margenCartera(p: EstadoPartida, e: Empresa): Centavos {
  const o = op(e);
  const ep = p.mundo.paises[e.pais];
  return o.obras.filter((x) => !x.terminada).reduce((s, x) => {
    const falta = 1 - x.avance;
    const ingreso = (precioActual(p, e, x) + x.adicionales) * (1 - x.certificado);
    const costo = falta * x.m2 * x.costoM2 * (ep.indicePrecios / Math.max(1e-9, x.indiceFirma)) * o.indiceCosto;
    return s + redondear(ingreso - costo);
  }, 0);
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const { er } = doce(e);
  const margenBruto = er.ventas > 0 ? (er.ventas - er.costoDirecto) / er.ventas : 0;
  if (esDesarrolladora(e)) {
    const activos = o.proyectos.filter((x) => x.estado !== 'cerrado');
    const enMarcha = activos.filter((x) => x.estado !== 'terminado');
    const m2 = enMarcha.reduce((s, x) => s + x.m2, 0);
    const totalU = activos.reduce((s, x) => s + vendibles(x), 0);
    const vendU = activos.reduce((s, x) => s + x.vendidas, 0);
    const margenes = activos.map((x) => margenProyecto(p, e, x));
    const ing = margenes.reduce((s, x) => s + x.ingresos, 0);
    const cos = margenes.reduce((s, x) => s + x.costos, 0);
    const deuda = activos.reduce((s, x) => s + deudaProyecto(e, x), 0);
    const meses = enMarcha.length > 0 ? Math.max(...enMarcha.map((x) => semanasRestantes(x))) / SEMANAS_MES : 0;
    const costoM = costoObraM2(p, e, 'medio');
    const precioM = precioM2Mercado(p, e, 'medio');
    const unidades3 = sumaMeses(o, 'unidades', 3);
    return [
      metrica('m2', 'm² en desarrollo', m2, 'numero', [`${enMarcha.length} proyecto${enMarcha.length === 1 ? '' : 's'} en permisos u obra.`, 'Lo que estás construyendo (o por construir) para vender.'], { decimales: 0 }),
      metrica('vendido', '% vendido', totalU > 0 ? vendU / totalU : 0, 'porcentaje', [`${formatoNumero(vendU)} de ${formatoNumero(totalU)} unidades a la venta de los proyectos abiertos.`, 'Vender en pozo baja el riesgo (y la plata que tenés que poner), pero se vende más barato.'], { decimales: 0, ...(totalU === 0 ? { textoValor: '—' } : {}) }),
      metrica('margenProyecto', 'Margen por proyecto', ing > 0 ? (ing - cos) / ing : 0, 'porcentaje', ['Lo que se espera ganar con lo que falta vender, si se vende todo a los precios de hoy: ventas menos terreno, obra (lo hecho y lo que falta), honorarios y comisiones.', 'Lo normal: 15–30% de las ventas.'], { decimales: 0, termino: 'margenProyecto', ...(ing <= 0 ? { textoValor: '—' } : {}), tono: ing > 0 && (ing - cos) / ing < 0.08 ? 'alerta' : 'neutro' }),
      metrica('costoM2', 'Costo por m²', costoM, 'dinero', [`Lo que cuesta construir hoy un m² de departamentos medios (se vende a ${formatoMoneda(precioM, moneda)}).`, `El costo de la construcción está en ${formatoPorcentaje(o.indiceCosto, 0)} de lo normal${e.pais === 'AR' ? '; en la Argentina se paga en pesos y se vende en dólares: si el dólar sube más que los costos, sale más barato construir' : ''}.`], { moneda, termino: 'costoM2' }),
      metrica('deuda', 'Deuda sobre valor', ing > 0 ? deuda / ing : 0, 'porcentaje', [`Fideicomisos y préstamos de obra: ${formatoMoneda(deuda, moneda)}.`, 'Sobre lo que se espera cobrar de los proyectos. Más de 50%: poco margen si las ventas se frenan.'], { decimales: 0, tono: ing > 0 && deuda / ing > 0.5 ? 'alerta' : 'neutro' }),
      metrica('mesesObra', 'Meses de obra restantes', meses, 'numero', enMarcha.length > 0 ? ['Hasta entregar el proyecto que más tarda (permisos y obra al ritmo elegido).'] : ['No hay obras en marcha: comprá un terreno para el próximo.'], { decimales: 0, ...(enMarcha.length === 0 ? { textoValor: '—' } : {}) }),
      metrica('unidadesMes', 'Unidades vendidas por mes', unidades3 / Math.max(1, Math.min(3, o.meses.length)), 'numero', ['Promedio de los últimos 3 meses (en pozo y terminadas).'], { decimales: 1 }),
      metrica('ventas', 'Ventas reconocidas (12 meses)', er.ventas, 'dinero', ['Lo vendido en pozo se reconoce al entregar; lo terminado, al venderlo; y los alquileres, cada mes.'], { moneda }),
      metrica('reputacion', 'Fama de la desarrolladora', o.reputacion, 'numero', ['Entregar a tiempo la sube; las obras frenadas y los atrasos la bajan. Con buena fama se vende más y los inversores ponen plata.'], { decimales: 0, tono: o.reputacion < 45 ? 'alerta' : 'neutro' }),
    ];
  }
  const activas = o.obras.filter((x) => !x.terminada);
  const ofertas = sumaMeses(o, 'ofertas');
  const ganadas = sumaMeses(o, 'ganadas');
  const porCobrar = e.tesoreria.aCobrar.filter((x) => x.origen !== 'retencion').reduce((s, x) => s + x.monto, 0);
  const retenido = e.tesoreria.aCobrar.filter((x) => x.origen === 'retencion').reduce((s, x) => s + x.monto, 0);
  const cap = capacidadCaucion(p, e);
  const usada = caucionUsada(p, e);
  const atrasadas = activas.filter((x) => limitar((p.semana - x.semanaInicio) / x.semanasPlazo, 0, 1.5) - x.avance > 0.1).length;
  return [
    metrica('cartera', 'Cartera de obras contratadas', cartera(p, e), 'dinero', [`${activas.length} obra${activas.length === 1 ? '' : 's'} en curso.`, `Margen que se espera de lo que falta: ${formatoMoneda(margenCartera(p, e), moneda)} (con los costos de hoy).`], { moneda, termino: 'carteraObras' }),
    metrica('m2Semana', 'm² por semana', o.semana.m2, 'numero', [`Lo que hacen tus cuadrillas: ${formatoNumero(capacidadCuadrillas(p, e), 1)} capataces con su gente.`, `Jefes de obra: alcanzan para ${formatoPorcentaje(coberturaJefes(p, e), 0)} de lo que hay que dirigir.`], { decimales: 0 }),
    metrica('margenBruto', 'Margen bruto', margenBruto, 'porcentaje', ['Lo facturado menos materiales y jornales de las obras (12 meses).', 'Lo normal en una constructora: 8–15%.'], { termino: 'margenBruto', tono: er.ventas > 0 && margenBruto < 0.05 ? 'alerta' : 'neutro' }),
    metrica('ganadas', 'Licitaciones ganadas', ofertas > 0 ? ganadas / ofertas : 0, 'porcentaje', [`${ganadas} de ${ofertas} en 12 meses.`, 'Si ganás todas, quizás estás ofertando demasiado barato.'], { decimales: 0, ...(ofertas === 0 ? { textoValor: '—' } : {}) }),
    metrica('porCobrar', 'Certificados por cobrar', porCobrar, 'dinero', [`Más la retención hasta terminar cada obra: ${formatoMoneda(retenido, moneda)}.`, 'Los privados pagan a semanas; el Estado, a meses.'], { moneda, termino: 'certificado' }),
    metrica('caucion', 'Caución usada', cap > 0 ? usada / cap : 0, 'porcentaje', [`${formatoMoneda(usada, moneda)} de ${formatoMoneda(cap, moneda)} (lo que falta de tus contratos y tus ofertas abiertas).`, 'La aseguradora te da caución según el patrimonio de la empresa: para crecer hay que dejar ganancias adentro.'], { decimales: 0, termino: 'caucion', tono: cap > 0 && usada / cap > 0.9 ? 'alerta' : 'neutro' }),
    metrica('antecedentes', 'm² construidos', o.m2Construidos, 'numero', ['Tus antecedentes: las obras grandes piden haber hecho otras antes.'], { decimales: 0 }),
    metrica('atrasadas', 'Obras atrasadas', atrasadas, 'numero', ['Obras que van más de 10 puntos por detrás de lo que deberían. Terminar tarde tiene multa y baja tu fama.'], { decimales: 0, tono: atrasadas > 0 ? 'alerta' : 'neutro' }),
    metrica('reputacion', 'Fama de la constructora', o.reputacion, 'numero', ['Terminar a tiempo la sube; los atrasos la bajan. Con mala fama, los clientes te piden ofertas más baratas.'], { decimales: 0, tono: o.reputacion < 45 ? 'alerta' : 'neutro' }),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const humor = p.mundo.paises[e.pais].humorInversor;
  const caja = Math.max(0, e.libro.saldos.caja);
  const pasos: string[] = [];
  if (esDesarrolladora(e)) {
    const patrimonio = patrimonioContable(e);
    pasos.push(`Patrimonio según los libros (todo lo que tiene menos lo que debe): ${formatoMoneda(patrimonio, moneda)}.`);
    let plus = 0;
    for (const pr of o.proyectos) {
      if (pr.estado === 'cerrado' && pr.alquiladas === 0) continue;
      const m = margenProyecto(p, e, pr);
      const ganancia = m.ingresos - m.costos;
      // Lo que falta construir es riesgo: se cuenta menos.
      const riesgo = pr.estado === 'terminado' ? 0.85 : pr.estado === 'obra' ? 0.5 + 0.3 * pr.avance : 0.35;
      plus += ganancia * riesgo;
    }
    if (plus !== 0) pasos.push(`Más la ganancia que falta reconocer de los proyectos (a precio de mercado, menos lo que falta construir), descontada por el riesgo: ${formatoMoneda(redondear(plus), moneda)}.`);
    let valor = patrimonio + plus;
    valor *= humor;
    pasos.push(`× ${formatoNumero(humor, 2)} por el humor de los inversores`);
    if (e.pais === 'AR') {
      valor *= 0.75;
      pasos.push('× 0,75 por riesgo país');
    }
    return { valor: redondear(Math.max(valor, caja * 0.5)), pasos };
  }
  const { er, meses } = doce(e);
  const ebitda = meses > 0 ? (er.ebitda * 12) / meses : 0;
  let mult = 5;
  pasos.push(`Una constructora se compra por lo que gana: base 5 veces el EBITDA del año (${formatoMoneda(redondear(ebitda), moneda)}).`);
  const porFama = limitar((o.reputacion - 50) / 25, -1, 1);
  mult += porFama;
  pasos.push(`${porFama >= 0 ? '+' : ''}${formatoNumero(porFama, 1)} por su fama`);
  mult *= humor;
  if (e.pais === 'AR') mult *= 0.7;
  pasos.push(`× humor de los inversores${e.pais === 'AR' ? ' y riesgo país' : ''}: múltiplo ${formatoNumero(mult, 1)}`);
  const porGanancias = Math.max(0, ebitda) * mult;
  const porCartera = Math.max(0, margenCartera(p, e)) * 0.6;
  pasos.push(`Más el 60% del margen que se espera de las obras contratadas: ${formatoMoneda(redondear(porCartera), moneda)}.`);
  const patrimonio = patrimonioContable(e);
  pasos.push(`Como mínimo, lo que vale lo que tiene (patrimonio ${formatoMoneda(patrimonio, moneda)}).`);
  return { valor: redondear(Math.max(porGanancias + porCartera + caja * 0.5, patrimonio * 0.8, caja * 0.5 + valorLibrosBienes(e) * 0.5)), pasos };
}

// ---------------- Escena ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const gente = e.equipo.areas.reduce((s, a) => s + personas(a), 0) + e.equipo.ejecutivos.length;
  const etapa = gente <= 3 ? 0 : gente <= 10 ? 1 : gente <= 30 ? 2 : gente <= 80 ? 3 : 4;
  const carga = sobrecarga(p, e);
  const rol: Record<string, string> = { arquitectura: 'ingenieria', direccionObra: 'tecnicos', ventas: 'ventas', presupuestos: 'analistas', ingenieros: 'tecnicos', capataces: 'tecnicos' };
  const roles = e.equipo.areas.map((a) => ({ rol: rol[a.id] ?? 'administracion', cantidad: personas(a), ocupacion: limitar(carga[a.id] ?? 0.6, 0, 1) }));
  roles.push({ rol: 'administracion', cantidad: e.equipo.ejecutivos.length, ocupacion: 0.7 });
  const sda = fechaDe(p).semanaDelAnio;
  if (esDesarrolladora(e)) {
    const lugares = ['Un escritorio con planos', 'Una oficina chica con maquetas', 'Oficina con showroom', 'Varios pisos y showroom', 'Sede propia'];
    const vivos = o.proyectos.filter((x) => x.estado !== 'cerrado');
    const principal = vivos.find((x) => x.estado === 'obra') ?? vivos.find((x) => x.estado === 'permisos') ?? vivos.find((x) => x.estado === 'terminado') ?? null;
    const pisos = principal ? limitar(Math.round(principal.m2 / Math.max(120, principal.m2 / 12)), 1, 12) : 0;
    const frenada = o.proyectos.some((x) => x.estado === 'obra' && x.avisoFrenada);
    return {
      familia: 'inmobiliaria',
      etapa,
      lugar: lugares[etapa],
      personas: roles,
      vehiculos: o.proyectos.filter((x) => x.estado === 'obra').length,
      vehiculosAfuera: 0,
      actividad: limitar(o.semana.m2 / 40, 0, 1),
      luces: true,
      temporada: invierno(e, sda) ? 'baja' : 'normal',
      alerta: frenada ? 'obraFrenada' : o.semanasHuelga > 0 ? 'huelgaObra' : o.semanasFreno > 0 ? 'ventasFrenadas' : null,
      tablero: [
        { etiqueta: 'Proyectos en marcha', valor: formatoNumero(vivos.filter((x) => x.estado !== 'terminado').length) },
        { etiqueta: 'Vendidas este mes', valor: formatoNumero(o.mesActual.unidades) },
        { etiqueta: principal ? principal.nombre.slice(0, 22) : 'Sin proyectos', valor: principal ? (principal.estado === 'permisos' ? 'Permisos' : principal.estado === 'obra' ? formatoPorcentaje(principal.avance, 0) : 'Terminado') : '—' },
      ],
      extras: {
        tipo: 0,
        pisos,
        avance: principal ? (principal.estado === 'obra' ? principal.avance : principal.estado === 'terminado' ? 1 : 0) : 0,
        estado: principal ? (principal.estado === 'permisos' ? 1 : principal.estado === 'obra' ? 2 : 3) : 0,
        vendidas: principal ? limitar((principal.vendidas + principal.unidadesCanje + principal.alquiladas) / Math.max(1, principal.unidades), 0, 1) : 0,
        proyectos: Math.min(4, vivos.length),
      },
    };
  }
  const lugares = ['Un galpón con herramientas', 'Un obrador y una oficina', 'Oficina técnica y depósito', 'Varias obras y un depósito grande', 'Sede propia y equipos pesados'];
  const activas = o.obras.filter((x) => !x.terminada);
  const principal = [...activas].sort((a, b) => b.m2 - a.m2)[0] ?? null;
  const atrasada = activas.some((x) => limitar((p.semana - x.semanaInicio) / x.semanasPlazo, 0, 1.5) - x.avance > 0.15);
  return {
    familia: 'inmobiliaria',
    etapa,
    lugar: lugares[etapa],
    personas: roles,
    vehiculos: Math.min(4, activas.length + 1),
    vehiculosAfuera: Math.min(4, activas.length),
    actividad: limitar(o.semana.m2 / Math.max(1, capacidadCuadrillas(p, e) * 15), 0, 1),
    luces: true,
    temporada: invierno(e, sda) ? 'baja' : 'normal',
    alerta: o.semanasHuelga > 0 ? 'huelgaObra' : atrasada ? 'obraAtrasada' : null,
    tablero: [
      { etiqueta: 'Obras en curso', valor: formatoNumero(activas.length) },
      { etiqueta: 'm² esta semana', valor: formatoNumero(o.semana.m2, 0) },
      { etiqueta: 'Ofertas abiertas', valor: formatoNumero(o.licitaciones.filter((x) => x.oferta != null).length) },
      ...(cartera(p, e) > 0 ? [{ etiqueta: 'Cartera', valor: formatoMoneda(cartera(p, e), moneda) }] : []),
    ].slice(0, 3),
    extras: {
      tipo: 1,
      pisos: principal ? limitar(Math.round(principal.m2 / 400), 1, 10) : 0,
      avance: principal ? principal.avance : 0,
      estado: principal ? 2 : 0,
      vendidas: 0,
      proyectos: Math.min(4, activas.length),
    },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ultimo = o.meses[o.meses.length - 1];
  return {
    ventasUSD: aUSD(p, e.pais, Math.max(0, ultimo?.ventas ?? 0)),
    unidades: ultimo?.unidades ?? 0,
    clientes: ultimo?.unidades ?? 0,
    m2Obra: ultimo?.m2Obra ?? 0,
    proyectos: o.proyectos.filter((x) => x.estado !== 'cerrado').length,
    obras: o.obras.filter((x) => !x.terminada).length,
    carteraUSD: esDesarrolladora(e) ? 0 : aUSD(p, e.pais, cartera(p, e)),
    reputacion: o.reputacion,
    participacion: e.mercados[0]?.participacion ?? 0,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const r: Record<string, number> = {};
  if (esDesarrolladora(e)) {
    const permisos = o.proyectos.filter((x) => x.estado === 'permisos').length;
    r.arquitectura = permisos > 0 ? (0.5 * permisos) / Math.max(0.3, capacidadArea(p, e, 'arquitectura').valor) : 0.3;
    const obras = o.proyectos.filter((x) => x.estado === 'obra').reduce((s, x) => s + Math.max(0.3, x.m2 / 3_000), 0);
    r.direccionObra = obras > 0 ? obras / Math.max(0.3, capacidadArea(p, e, 'direccionObra').valor) : 0.2;
    const conStock = o.proyectos.filter((x) => disponibles(x) > 0 && x.estado !== 'cerrado').length;
    r.ventas = conStock > 0 ? conStock / Math.max(0.5, capacidadArea(p, e, 'ventas').valor) * 0.7 : 0.2;
    return r;
  }
  const C = datosInmo(e).constructora!;
  const activas = o.obras.filter((x) => !x.terminada);
  r.presupuestos = o.licitaciones.filter((x) => x.oferta != null).length / Math.max(1, maxOfertas(p, e));
  r.ingenieros = activas.length > 0 ? activas.reduce((s, x) => s + Math.max(0.3, x.m2 / C.m2PorJefe), 0) / Math.max(0.3, capacidadArea(p, e, 'ingenieros').valor) : 0.2;
  const pide = activas.reduce((s, x) => {
    const t = datosTipoObra(e, x.tipoObraId);
    const restantes = Math.max(1, x.semanaInicio + x.semanasPlazo - p.semana);
    return s + ((1 - x.avance) * x.m2) / restantes / t.m2PorCuadrilla;
  }, 0);
  r.capataces = activas.length > 0 ? pide / Math.max(0.3, capacidadCuadrillas(p, e)) : 0.2;
  return r;
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const des = esDesarrolladora(e);
  return {
    esDesarrolladora: des ? 1 : 0,
    esConstructora: des ? 0 : 1,
    enPermisos: o.proyectos.some((x) => x.estado === 'permisos' && x.semanasPermisos > 4) ? 1 : 0,
    enObra: (des ? o.proyectos.some((x) => x.estado === 'obra') : o.obras.some((x) => !x.terminada)) ? 1 : 0,
    preventa: o.proyectos.some((x) => (x.estado === 'obra' || x.estado === 'permisos') && x.vendidasPozo > 0 && x.cuotasPendientes + x.saldoEntrega > 0) ? 1 : 0,
    conStock: o.proyectos.some((x) => disponibles(x) > 0 && x.estado !== 'cerrado') ? 1 : 0,
    obraPublica: o.obras.some((x) => !x.terminada && x.cliente === 'gobierno') ? 1 : 0,
    obraPrivada: o.obras.some((x) => !x.terminada && x.cliente !== 'gobierno') ? 1 : 0,
    esArgentina: e.pais === 'AR' ? 1 : 0,
    reputacionAlta: o.reputacion > 65 ? 1 : 0,
    escala: limitar(Math.log10(1 + aUSD(p, e.pais, sumaMeses(o, 'ventas')) / 1_000_000), 0, 4),
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  switch (efecto) {
    case 'reputacion':
      o.reputacion = limitar(o.reputacion + valor, 0, 100);
      return null;
    case 'costo':
      o.indiceCosto = limitar(o.indiceCosto * (1 + valor), 0.6, 1.8);
      return null;
    case 'freno':
      o.semanasFreno = Math.max(o.semanasFreno, Math.round(valor));
      return null;
    case 'huelga':
      o.semanasHuelga = Math.max(o.semanasHuelga, Math.round(valor));
      return null;
    case 'demoraPermisos': {
      const pr = o.proyectos.filter((x) => x.estado === 'permisos').sort((a, b) => b.semanasPermisos - a.semanasPermisos)[0];
      if (!pr) return null;
      pr.semanasPermisos += Math.round(valor);
      return `Es ${pr.nombre}: los permisos tardan unas ${Math.round(valor)} semanas más.`;
    }
    case 'hallazgo': {
      // Un hallazgo (restos arqueológicos, suelo contaminado) frena la obra y cuesta estudios.
      const pr = o.proyectos.find((x) => x.estado === 'obra' && x.avance < 0.3) ?? o.proyectos.find((x) => x.estado === 'obra');
      if (pr) {
        pr.semanasObra += Math.round(valor);
        const costo = redondear(pr.presupuesto * 0.015);
        gastar(p, e, 'inventario', costo, `Estudios y remediación del suelo (${pr.nombre})`, { plazoSemanas: 4 });
        pr.costoTotal += costo;
        return `En ${pr.nombre}: la obra se alarga unas ${Math.round(valor)} semanas y los estudios cuestan ${formatoMoneda(costo, moneda)}.`;
      }
      const ob = o.obras.find((x) => !x.terminada);
      if (!ob) return null;
      ob.semanasPlazo += Math.round(valor);
      return `En ${ob.nombre}: el cliente amplía el plazo ${Math.round(valor)} semanas, pero la obra se frena.`;
    }
    case 'accidente': {
      o.semanasHuelga = Math.max(o.semanasHuelga, 1);
      o.reputacion = limitar(o.reputacion - 4, 0, 100);
      const costo = desdeUSD(p, e.pais, valor, 'obras');
      gastar(p, e, 'otrosGastos', costo, 'Accidente en obra: atención, seguro e indemnización', {});
      return `La obra se para una semana y cuesta ${formatoMoneda(costo, moneda)} entre médicos, la aseguradora y abogados.`;
    }
    case 'impago': {
      // Compradores en pozo que dejan de pagar: la unidad vuelve a la venta y se quedan con lo que pagaron (penalidad).
      const pr = o.proyectos.filter((x) => (x.estado === 'obra' || x.estado === 'permisos') && x.vendidasPozo > 0).sort((a, b) => b.vendidasPozo - a.vendidasPozo)[0];
      if (!pr) return null;
      const n = Math.max(1, Math.round(pr.vendidasPozo * valor));
      const f = n / Math.max(1, pr.vendidasPozo);
      const pierde = redondear((pr.cuotasPendientes + pr.saldoEntrega) * f);
      pr.cuotasPendientes -= redondear(pr.cuotasPendientes * f);
      pr.saldoEntrega -= redondear(pr.saldoEntrega * f);
      pr.valorVendido -= pierde;
      pr.vendidas -= n;
      pr.vendidasPozo -= n;
      return `En ${pr.nombre}: ${n} comprador${n === 1 ? '' : 'es'} dejan de pagar. Las unidades vuelven a la venta y lo que pagaron queda como penalidad, pero dejan de entrar ${formatoMoneda(pierde, moneda)}.`;
    }
    case 'atrasoEstado': {
      let total = 0;
      for (const x of e.tesoreria.aCobrar) {
        if (x.origen !== 'gobierno') continue;
        x.semana += Math.round(valor);
        total += x.monto;
      }
      if (total <= 0) return null;
      return `Hay ${formatoMoneda(total, moneda)} de certificados del Estado que se cobran unas ${Math.round(valor)} semanas más tarde.`;
    }
    case 'adicional': {
      const ob = o.obras.filter((x) => !x.terminada && x.avance < 0.8).sort((a, b) => b.m2 - a.m2)[0];
      if (!ob) return null;
      const extra = redondear(precioActual(p, e, ob) * valor);
      ob.adicionales += redondear(extra / Math.max(0.05, 1 - ob.avance));
      // Hacerlo cuesta (un poco menos de lo que se cobra).
      ob.costoM2 = redondear(ob.costoM2 + (extra * 0.8) / Math.max(1, ob.m2 * Math.max(0.05, 1 - ob.avance)) * (ob.indiceFirma / p.mundo.paises[e.pais].indicePrecios));
      ob.semanasPlazo += 2;
      return `${ob.nombre}: el cliente pide trabajos extra por unos ${formatoMoneda(extra, moneda)} (y dos semanas más de plazo).`;
    }
    case 'terrenoCodigo': {
      for (const t of o.terrenos) t.m2 = Math.round(t.m2 * (1 + valor));
      return null;
    }
    default:
      void az;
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
  for (const pr of o.proyectos) {
    pr.presupuesto = r(pr.presupuesto);
    pr.gastadoObra = r(pr.gastadoObra);
    pr.costoTotal = r(pr.costoTotal);
    pr.costoTerreno = r(pr.costoTerreno);
    pr.valorVendido = r(pr.valorVendido);
    pr.cuotasPendientes = r(pr.cuotasPendientes);
    pr.saldoEntrega = r(pr.saldoEntrega);
    pr.cobrado = r(pr.cobrado);
    pr.ganancia = r(pr.ganancia);
    pr.fideicomiso = r(pr.fideicomiso);
    pr.fideicomisoDeuda = r(pr.fideicomisoDeuda);
  }
  for (const l of o.licitaciones) {
    l.costoEstimado = r(l.costoEstimado);
    l.costoReal = r(l.costoReal);
    l.presupuestoOficial = r(l.presupuestoOficial);
    if (l.oferta != null) l.oferta = r(l.oferta);
  }
  for (const ob of o.obras) {
    ob.precio = r(ob.precio);
    ob.costoM2 = r(ob.costoM2);
    ob.gastado = r(ob.gastado);
    ob.facturado = r(ob.facturado);
    ob.retenido = r(ob.retenido);
    ob.multas = r(ob.multas);
    ob.adicionales = r(ob.adicionales);
  }
  o.semana.ventas = r(o.semana.ventas);
  for (const m of [...o.meses, o.mesActual]) {
    for (const k of ['ventas', 'costo', 'cobrado', 'alquileres', 'certificados'] as const) m[k] = r(m[k]);
  }
}

export const FAMILIA_INMOBILIARIA: ModuloFamilia = {
  id: 'inmobiliaria',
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
  // (la desarrolladora pasa meses de permisos sin vender; la constructora cobra el primer certificado al mes de ganar una obra)
  semanasPrevision: (e: Empresa) => (esDesarrolladora(e) ? 40 : 16),
};
