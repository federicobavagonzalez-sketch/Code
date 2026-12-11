// Familia 3 · Gastronomía — rubro Comida rápida (G2).
// Lo que se vende depende de cuántos pedidos se despachan por hora en el pico del mediodía y de la
// noche: con poca gente en la línea la espera crece y la gente se va. Combos, agrandados, promos,
// delivery y, cuando la marca funciona, franquicias que pagan regalías.

import { PAISES } from '../../datos/paises';
import { RUBRO_COMIDA_RAPIDA } from '../../datos/rubros/comida-rapida';
import type { DatosFormatoRapido, DatosProductoRapido, DatosUbicacion } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, ciudad, desdeUSD, fechaDe, limitar, monedaDe, nombrePersona, nuevoId } from '../contexto';
import { entre, normal, poisson, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBienEnCuotas, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { Empresa, EstadoPartida, EstadoRapida, FranquiciaRapida, LocalRapido, Mercado, MesRapida, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const D = RUBRO_COMIDA_RAPIDA;
const FACTOR_PROVEEDOR = { economico: 0.87, estandar: 1, premium: 1.2 };
const CALIDAD_PROVEEDOR = { economico: -10, estandar: 0, premium: 10 };
/** Personas por pedido (un pedido suele ser de una o dos personas). */
const PERSONAS_POR_PEDIDO = 1.4;
/** Combos y productos sueltos por pedido. */
const COMBOS_POR_PEDIDO = 1.1;
const SUELTOS_POR_PEDIDO = 0.5;
/** Horas pico por día: dos al mediodía y dos a la noche. */
const HORAS_PICO = 4;

function op(e: Empresa): EstadoRapida {
  if (e.operacion.tipo !== 'rapida') throw new Error('La empresa no es de comida rápida');
  return e.operacion;
}

export function formato(id: string): DatosFormatoRapido {
  return D.formatos.find((f) => f.id === id) ?? D.formatos[0];
}

export function ubicacionRapida(id: string): DatosUbicacion {
  return D.ubicaciones.find((u) => u.id === id) ?? D.ubicaciones[0];
}

function mercadoDe(e: Empresa, l: LocalRapido): Mercado {
  const m = e.mercados.find((x) => x.id === l.mercadoId);
  if (!m) throw new Error('Mercado del local no encontrado');
  return m;
}

function mesVacio(): MesRapida {
  return { pedidos: 0, ventasComida: 0, costoComida: 0, personal: 0, regalias: 0, derechos: 0, ventasRed: 0 };
}

function semanaLocalVacia(): LocalRapido['semana'] {
  return { pedidos: 0, perdidos: 0, delivery: 0, autoservicio: 0, ventas: 0, costoComida: 0, esperaPico: 0, demandaPicoHora: 0, capacidadPicoHora: 0, ticket: 0 };
}

// ---------------- Carta y precios ----------------

export function precioReferencia(p: EstadoPartida, e: Empresa, d: DatosProductoRapido): Centavos {
  return redondear(desdeUSD(p, e.pais, d.precioUSD * D.ajusteSegmento[e.segmento].precio, 'gastronomia'));
}

export function costoProducto(p: EstadoPartida, e: Empresa, o: EstadoRapida, d: DatosProductoRapido): Centavos {
  const bonusFin = bonusCargo(e, 'finanzas');
  return redondear(desdeUSD(p, e.pais, d.costoUSD * D.ajusteSegmento[e.segmento].costo, 'gastronomia') * o.indiceIngredientes * FACTOR_PROVEEDOR[o.proveedores] * (1 - bonusFin * 0.1) * (1 - p.fundador.contactos.proveedores / 2000));
}

export interface FilaCartaRapida {
  id: string;
  nombre: string;
  tipo: DatosProductoRapido['tipo'];
  activo: boolean;
  precio: Centavos;
  referencia: Centavos;
  costo: Centavos;
  porcentajeCosto: number;
  /** Cuántos se venden cada 100 pedidos. */
  cada100: number;
}

export interface EconomiaRapida {
  ticket: Centavos;
  costo: Centavos;
  ticketReferencia: Centavos;
  /** Cuánto más (o menos) vienen por la promo de los días flojos. */
  factorPromo: number;
  agrandados: number;
  filas: FilaCartaRapida[];
  pasos: string[];
}

/** Ticket y costo de comida por pedido según los precios de la carta, el agrandado y la promo. */
export function economiaRapida(p: EstadoPartida, e: Empresa, o: EstadoRapida): EconomiaRapida {
  const moneda = monedaDe(e.pais);
  const filas: FilaCartaRapida[] = [];
  let ticket = 0;
  let costo = 0;
  let ticketRef = 0;
  // Promo dos días por semana: esos días vienen más, pero los combos salen más baratos.
  const d = o.promo.activa ? limitar(o.promo.descuento, 0, 0.5) : 0;
  const extraDias = (2 / 7) * 2.5 * d;
  const pesoPromo = d > 0 ? ((2 / 7) * (1 + 2.5 * d)) / (1 + extraDias) : 0;
  const factorCombo = 1 - pesoPromo * d;
  for (const tipo of ['combo', 'suelto'] as const) {
    const productos = D.productos.filter((x) => x.tipo === tipo);
    const porPedido = tipo === 'combo' ? COMBOS_POR_PEDIDO : SUELTOS_POR_PEDIDO;
    const refProm = productos.reduce((s, x) => s + precioReferencia(p, e, x) * x.popularidad, 0) / productos.reduce((s, x) => s + x.popularidad, 0);
    ticketRef += porPedido * refProm;
    const activos = productos.filter((x) => o.carta.find((c) => c.id === x.id)?.activo);
    const pesos = activos.map((x) => x.popularidad * Math.pow(Math.max(0.05, (o.carta.find((c) => c.id === x.id)?.precio ?? 1) / Math.max(1, precioReferencia(p, e, x))), -2.2));
    const total = pesos.reduce((s, x) => s + x, 0);
    let precioProm = 0;
    let costoProm = 0;
    activos.forEach((x, i) => {
      const parte = total > 0 ? pesos[i] / total : 0;
      precioProm += parte * (o.carta.find((c) => c.id === x.id)?.precio ?? 0);
      costoProm += parte * costoProducto(p, e, o, x);
    });
    // Si los sueltos están caros, se piden menos (el combo se pide igual).
    const tasa = tipo === 'combo' ? porPedido : porPedido * limitar(Math.pow(Math.max(0.1, precioProm / Math.max(1, refProm)), -0.8), 0.2, 1.6);
    ticket += tasa * precioProm * (tipo === 'combo' ? factorCombo : 1);
    costo += tasa * costoProm;
    for (const x of productos) {
      const c = o.carta.find((y) => y.id === x.id);
      const i = activos.indexOf(x);
      const cst = costoProducto(p, e, o, x);
      filas.push({ id: x.id, nombre: x.nombre, tipo, activo: !!c?.activo, precio: c?.precio ?? 0, referencia: precioReferencia(p, e, x), costo: cst, porcentajeCosto: c && c.precio > 0 ? cst / c.precio : 0, cada100: i >= 0 && total > 0 ? (tasa * pesos[i] * 100) / total : 0 });
    }
  }
  // Agrandar el combo: poco costo, mucho margen.
  const refAgr = desdeUSD(p, e.pais, D.agrandado.precioUSD * D.ajusteSegmento[e.segmento].precio, 'gastronomia');
  const agrandados = COMBOS_POR_PEDIDO * limitar(D.agrandado.tasa * Math.pow(Math.max(0.1, o.precioAgrandado / Math.max(1, refAgr)), -1.5), 0, 0.6);
  ticket += agrandados * o.precioAgrandado;
  costo += agrandados * desdeUSD(p, e.pais, D.agrandado.costoUSD, 'gastronomia') * o.indiceIngredientes;
  ticketRef += COMBOS_POR_PEDIDO * D.agrandado.tasa * refAgr;
  // Envases y servilletas.
  costo *= 1.04;
  const factorPromo = 1 + extraDias * 0.7;
  return {
    ticket: redondear(ticket),
    costo: redondear(costo),
    ticketReferencia: redondear(ticketRef),
    factorPromo,
    agrandados,
    filas,
    pasos: [
      `Por pedido: ${formatoNumero(COMBOS_POR_PEDIDO, 1)} combos y algún producto suelto; ${formatoPorcentaje(agrandados / COMBOS_POR_PEDIDO, 0)} de los combos se agrandan`,
      `Ticket promedio: ${formatoMoneda(redondear(ticket), moneda)} (referencia del segmento: ${formatoMoneda(redondear(ticketRef), moneda)})`,
      d > 0 ? `Promo de los días flojos: ${formatoPorcentaje(d, 0)} de descuento dos días por semana (vienen ${formatoPorcentaje(extraDias * 0.7, 0)} más pedidos en la semana)` : 'Sin promo de días flojos.',
      `Costo de comida y envases por pedido: ${formatoMoneda(redondear(costo), moneda)}; proveedores ${o.proveedores}`,
    ],
  };
}

// ---------------- Locales ----------------

/** Si en una ciudad hay más locales de la marca (propios y franquicias) que zonas, cada uno se queda con una parte de los clientes. */
export function repartoCiudad(e: Empresa, o: EstadoRapida, ciudadId: string): number {
  const zonas = ciudad(e.pais, ciudadId).poblacion / D.poblacionZona;
  const n = o.locales.filter((l) => l.estado === 'abierto' && l.ciudadId === ciudadId).length + o.franquicias.locales.filter((x) => x.estado === 'abierto' && x.ciudadId === ciudadId).length;
  return n <= zonas ? 1 : zonas / n;
}

/** Personas de jornada completa que necesita un local con su gente por turno. */
export function dotacionLocal(l: LocalRapido): number {
  const horas = l.equipoPico * HORAS_PICO + l.equipoValle * (D.horasAbierto - HORAS_PICO);
  return (horas * 7) / 44;
}

function competidoresZona(e: Empresa, ub: DatosUbicacion): number {
  return Math.max(3, Math.round(8 * ub.competencia * (PAISES[e.pais].salidasRestaurantePorSemana / 0.9)));
}

/** La cocina y el mobiliario se financian con el proveedor (leasing de equipamiento): 30% al firmar y el resto en 12 cuotas mensuales. */
const ANTICIPO_OBRA = 0.3;
const CUOTAS_OBRA = 12;

export function costoObra(p: EstadoPartida, e: Empresa, fmt: DatosFormatoRapido): Centavos {
  return redondear(desdeUSD(p, e.pais, fmt.obraUSD * D.ajusteSegmento[e.segmento].obra, 'obras'));
}

export function alquilerLocal(p: EstadoPartida, e: Empresa, ciudadId: string, ub: DatosUbicacion, fmt: DatosFormatoRapido): Centavos {
  const c = ciudad(e.pais, ciudadId);
  return redondear(desdeUSD(p, e.pais, fmt.alquilerUSD * (fmt.soloDelivery ? 1 : ub.alquiler) * c.alquilerRelativo, 'alquileres'));
}

function nuevoLocal(p: EstadoPartida, e: Empresa, az: EstadoAzar, ciudadId: string, ub: DatosUbicacion, fmt: DatosFormatoRapido, numero: number): LocalRapido {
  const c = ciudad(e.pais, ciudadId);
  const mercado = crearMercado(p, az, `Hamburguesas en ${c.nombre} (${fmt.soloDelivery ? 'apps de delivery' : ub.nombre.toLowerCase()})`, D.nombresCompetidores, Math.min(9, competidoresZona(e, ub)), D.calidadCompetidores, 1500, e.pais === 'US' ? 3_000_000 : 400_000, ciudadId);
  // Las cadenas grandes son muy conocidas.
  for (const k of mercado.competidores.slice(0, 2)) k.conocimiento = Math.max(k.conocimiento, 0.6);
  e.mercados.push(mercado);
  const obra = fmt.soloDelivery ? 6 : D.semanasObra;
  const habil = e.pais === 'AR' ? 6 : 4;
  return {
    id: nuevoId(p, 'l'),
    nombre: numero === 1 ? e.nombre : `${e.nombre} ${c.nombre}${numero > 2 ? ` ${numero}` : ''}`,
    ciudadId,
    ubicacion: ub.id,
    formato: fmt.id,
    estado: 'enObra',
    semanasRestantes: obra + habil,
    semanaApertura: p.semana + obra + habil,
    alquilerMensual: alquilerLocal(p, e, ciudadId, ub, fmt),
    alquilerPorcentaje: fmt.soloDelivery ? 0 : ub.alquilerPorcentaje,
    equipoPico: fmt.soloDelivery ? 2 : fmt.autoservicio > 0 ? 6 : 4,
    equipoValle: fmt.soloDelivery ? 1 : D.minimoPorTurno,
    dotacionAuto: true,
    delivery: fmt.soloDelivery || e.modelo === 'propioDelivery',
    resenas: { promedio: 4.0, cantidad: 0 },
    conocimiento: 0.02,
    clausura: 0,
    obrasEnLaCalle: 0,
    semanasParaRenovar: 104,
    mercadoId: mercado.id,
    semana: semanaLocalVacia(),
    mes: { ventas: 0, costoComida: 0, personal: 0, alquiler: 0, otros: 0, pedidos: 0 },
    ebitdaMeses: [],
  };
}

function registrarDeposito(p: EstadoPartida, e: Empresa, monto: Centavos): void {
  if (monto <= 0) return;
  mover(e.libro, p.semana, 'Depósito del alquiler del local', 'depositos', 'caja', monto, 'inversion');
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoRapida {
  const fmt = formato(opc.formato ?? 'mostrador');
  const ub = ubicacionRapida(opc.ubicacion ?? 'avenida');
  const local = nuevoLocal(p, e, az, opc.ciudadId, ub, fmt, 1);
  return {
    tipo: 'rapida',
    locales: [local],
    carta: D.productos.map((x) => ({ id: x.id, precio: precioReferencia(p, e, x), activo: x.id !== 'comboVeggie' || e.segmento !== 'barato' })),
    precioAgrandado: redondear(desdeUSD(p, e.pais, D.agrandado.precioUSD * D.ajusteSegmento[e.segmento].precio, 'gastronomia')),
    promo: { activa: false, descuento: 0.2 },
    recargoApps: 0.15,
    proveedores: 'estandar',
    indiceIngredientes: 1,
    apps: { comision: D.comisionApps },
    franquicias: {
      manual: 'no',
      semanasManual: 0,
      abiertas: false,
      derecho: redondear(desdeUSD(p, e.pais, D.franquicia.derechoUSD, 'obras')),
      regalias: D.franquicia.regalias,
      exigencia: 'media',
      locales: [],
      cerradas: 0,
    },
    semana: { pedidos: 0, perdidos: 0, delivery: 0, ventas: 0, costoComida: 0, regalias: 0 },
    mesActual: mesVacio(),
    meses: [],
  };
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const l = op(e).locales[0];
  const costo = costoObra(p, e, formato(l.formato));
  comprarBienEnCuotas(p, e, `Obra y equipamiento (${l.nombre})`, costo, 96, ANTICIPO_OBRA, CUOTAS_OBRA, 4);
  registrarDeposito(p, e, Math.min(Math.max(0, e.libro.saldos.caja), l.alquilerMensual * (e.pais === 'AR' ? 3 : 2)));
}

// ---------------- Semana ----------------

/** Ventas de una semana de un local típico de la marca (para estimar las franquicias). */
function ventasTipicas(p: EstadoPartida, e: Empresa, o: EstadoRapida): Centavos {
  const propios = o.locales.filter((l) => l.estado === 'abierto' && !formato(l.formato).soloDelivery && p.semana - l.semanaApertura > 12);
  if (propios.length > 0) return redondear(propios.reduce((s, l) => s + l.semana.ventas, 0) / propios.length);
  const ref = D.productos.find((x) => x.id === 'comboClasico')!;
  return redondear(precioReferencia(p, e, ref) * COMBOS_POR_PEDIDO * 1.2 * 1_400 * (PAISES[e.pais].salidasRestaurantePorSemana / 0.9));
}

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const ep = p.mundo.paises[e.pais];
  const dp = PAISES[e.pais];
  o.semana = { pedidos: 0, perdidos: 0, delivery: 0, ventas: 0, costoComida: 0, regalias: 0 };

  // Obras y habilitaciones.
  for (const l of o.locales) {
    if (l.estado === 'abierto') continue;
    l.semanasRestantes--;
    const habil = e.pais === 'AR' ? 6 : 4;
    if (l.estado === 'enObra' && l.semanasRestantes <= habil) l.estado = 'habilitando';
    if (l.semanasRestantes <= 0) {
      l.estado = 'abierto';
      l.semanaApertura = p.semana;
      l.conocimiento = Math.max(l.conocimiento, 0.2);
      sucesos.push({ tipo: 'empresa', titulo: `¡Abrió ${l.nombre}!`, texto: 'Las primeras semanas pocos lo conocen. Mirá la espera en la hora pico: si la fila es larga, la gente se va.', frena: o.locales.length === 1 });
    }
  }

  // Gente necesaria en los locales abiertos o por abrir en un mes.
  let necesarios = 0;
  for (const l of o.locales) if (l.estado === 'abierto' || l.semanasRestantes <= 4) necesarios += dotacionLocal(l);
  const fundador = e.politicas.fundadorEnOperacion ? 1 : 0;
  area(e, 'equipo').objetivo = Math.max(0, Math.ceil(necesarios - fundador));
  const capEquipo = capacidadArea(p, e, 'equipo', bonusCargo(e, 'operaciones')).valor;
  const cobertura = necesarios > 0 ? limitar(capEquipo / necesarios, 0, 1.3) : 1;

  const econ = economiaRapida(p, e, o);
  const precioRel = econ.ticket / Math.max(1, econ.ticketReferencia);
  const elasticidad = D.elasticidad[e.segmento];
  const fundCocina = e.politicas.fundadorEnOperacion && p.fundador.conocimiento.gastronomia >= 50;
  const comida = limitar(56 + CALIDAD_PROVEEDOR[o.proveedores] + bonusCargo(e, 'operaciones') * 25 + (fundCocina ? (p.fundador.conocimiento.gastronomia - 50) / 5 : 0) - Math.max(0, 1 - cobertura) * 25, 5, 95);
  const crisis = Math.max(0, -ep.ciclo);
  const comidasPorPersona = D.comidasPorPersonaSemana * (dp.salidasRestaurantePorSemana / 0.9) * efectoEconomia(ep, D.sensibilidad.economia) * (1 + 0.12 * crisis);
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const presupuestoPorLocal = 1 / Math.max(1, abiertos.length);
  const prodLinea = D.pedidosPorPersonaHora * Math.min(1, cobertura) * (1 + bonusCargo(e, 'operaciones') * 0.3) * (0.9 + area(e, 'equipo').moral / 600);

  for (const l of o.locales) {
    if (l.estado !== 'abierto') {
      l.semana = semanaLocalVacia();
      continue;
    }
    const c = ciudad(e.pais, l.ciudadId);
    const ub = ubicacionRapida(l.ubicacion);
    const fmt = formato(l.formato);
    const m = mercadoDe(e, l);
    const poblacion = D.poblacionZona * (fmt.soloDelivery ? 1.4 : ub.trafico) * Math.sqrt(c.ingresoRelativo);
    // Con más locales de tu marca que zonas en la ciudad, se reparten los mismos clientes.
    const potencialPedidos = ((poblacion * comidasPorPersona * D.fraccionNicho * D.pesoSegmento[e.segmento]) / PERSONAS_POR_PEDIDO) * repartoCiudad(e, o, l.ciudadId);

    // Marketing y boca en boca.
    let alcance = 0;
    let visApps = 0;
    for (const canal of D.canales) {
      const ef = efectoCanal(p, e, canal, canal.id === 'apps' ? potencialPedidos : poblacion / 4, 1);
      const contactos = ef.contactos * presupuestoPorLocal;
      if (canal.id === 'apps') visApps = contactos / Math.max(1, potencialPedidos);
      else alcance += (contactos / Math.max(1, poblacion / 4)) * canal.construyeMarca * 0.03;
    }
    const satisfaccion = (l.resenas.promedio - 3) / 2;
    alcance += ((l.semana.pedidos * PERSONAS_POR_PEDIDO * 2 * Math.max(0, satisfaccion)) / Math.max(1, poblacion)) * 1.2;
    if (!fmt.soloDelivery) alcance += 0.02 * ub.trafico;
    l.conocimiento = limitar(l.conocimiento * (1 - 0.012) + (1 - l.conocimiento) * limitar(alcance, 0, 0.4), 0.01, 0.95);
    const marca = e.marketing.conocimiento * 0.8;
    const visResenas = Math.min(0.4, l.resenas.cantidad / 600) * limitar((l.resenas.promedio - 2.5) / 2.5, 0, 1);
    const visibilidad = 1 - (1 - l.conocimiento) * (1 - marca) * (1 - visResenas);

    // La espera de la semana pasada espanta a algunos (ya saben que hay fila).
    const servicio = limitar(72 - Math.max(0, l.semana.esperaPico - 5) * 3.5, 10, 90);
    const calidad = 0.6 * comida + 0.4 * servicio;
    const atrUs = atractivo({ calidad, precioRelativo: precioRel, conocimiento: visibilidad, resenas: l.resenas.promedio }, elasticidad) * econ.factorPromo;
    const comps = competidoresActivos(m);
    let atrComp = 0;
    for (const k of comps) atrComp += atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: k.conocimiento, resenas: 4.1 }, elasticidad);
    const atrNo = 0.5 * competidoresZona(e, ub);
    const parte = atrUs / (atrUs + atrComp + atrNo);
    m.participacion = parte;
    for (const k of comps) {
      k.participacion = atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: k.conocimiento, resenas: 4.1 }, elasticidad) / (atrUs + atrComp + atrNo);
      k.ventasSemana = potencialPedidos * k.participacion;
    }
    const abierto = (l.clausura > 0 ? 0 : 1) * (l.obrasEnLaCalle > 0 && !fmt.soloDelivery ? 0.6 : 1);
    // Mostrador y autos: con autoservicio vienen además los que no se bajan del auto.
    const mostrador = fmt.soloDelivery ? 0 : poisson(az, potencialPedidos * parte * abierto);
    const autos = fmt.autoservicio > 0 ? poisson(az, potencialPedidos * parte * abierto * (ub.id === 'ruta' ? 0.9 : 0.45)) : 0;
    // Delivery por apps: más caro en la app, menos pedidos.
    let pedidosApp = 0;
    if ((l.delivery || fmt.soloDelivery) && abierto) {
      const visDel = 1 - (1 - visibilidad) * (1 - limitar(visApps, 0, 0.6));
      const parteDel = atractivo({ calidad, precioRelativo: precioRel * (1 + o.recargoApps) / 1.15, conocimiento: visDel, resenas: l.resenas.promedio }, elasticidad) / (atrUs / Math.max(1e-9, econ.factorPromo) + atrComp + atrNo);
      pedidosApp = poisson(az, poblacion * D.deliveryPorPersonaSemana * D.pesoSegmento[e.segmento] * parteDel * (fmt.soloDelivery ? 1.6 : 1));
    }

    // La hora pico: pedidos por hora que llegan contra los que se pueden despachar.
    const norm = (D.fraccionPico.almuerzo * ub.almuerzo + D.fraccionPico.cena * ub.cena) / (D.fraccionPico.almuerzo + D.fraccionPico.cena);
    const picoAlm = (D.fraccionPico.almuerzo * ub.almuerzo) / norm;
    const picoCena = (D.fraccionPico.cena * ub.cena) / norm;
    const fraccionPico = picoAlm + picoCena;
    const presencial = mostrador + autos;
    const lambda = (((presencial * Math.max(picoAlm, picoCena)) / 7 + (pedidosApp * 0.25) / 7) / 2);
    const mu = l.equipoPico * prodLinea * (fmt.autoservicio > 0 ? 1.25 : 1);
    const rho = mu > 0 ? lambda / mu : 9;
    const espera = rho < 0.95 ? 2 + (4 * rho) / (1 - rho) : 30;
    const esperaPico = Math.min(30, espera);
    // Se pierden los que no entran y los que ven la fila y se van.
    const llegaPico = presencial * fraccionPico + pedidosApp * 0.5;
    const noEntran = Math.max(0, lambda - mu * 0.95) * 2 * 7 * (llegaPico / Math.max(1, lambda * 2 * 7));
    const seVan = llegaPico * limitar((esperaPico - 8) / 25, 0, 0.5);
    const perdidosPico = Math.min(llegaPico, Math.round(noEntran + seVan));
    const horasValle = D.horasAbierto - HORAS_PICO;
    const llegaValle = presencial * (1 - fraccionPico) + pedidosApp * 0.5;
    const lambdaValle = llegaValle / 7 / horasValle;
    const muValle = l.equipoValle * prodLinea;
    const perdidosValle = Math.min(llegaValle, Math.round(Math.max(0, lambdaValle - muValle * 0.95) * horasValle * 7));
    const total = presencial + pedidosApp;
    const perdidos = Math.min(total, perdidosPico + perdidosValle);
    const fServidos = total > 0 ? (total - perdidos) / total : 0;
    const servidosApp = Math.round(pedidosApp * fServidos);
    const servidosPres = Math.max(0, Math.round(presencial * fServidos));
    const servidos = servidosApp + servidosPres;

    // Ventas y costos.
    const ventasPres = servidosPres * econ.ticket;
    const ventasApp = redondear(servidosApp * econ.ticket * (1 + o.recargoApps));
    if (ventasPres > 0) vender(p, e, ventasPres, `Ventas del mostrador (${l.nombre})`, { comision: 0.025 });
    if (ventasApp > 0) vender(p, e, ventasApp, `Pedidos por apps (${l.nombre})`, { comision: o.apps.comision, plazoSemanas: 2, origen: 'apps' });
    const costoComida = redondear(servidos * econ.costo * 1.0 + servidosApp * econ.costo * 0.03);
    if (costoComida > 0) gastar(p, e, 'costoVentas', costoComida, `Mercadería y envases (${l.nombre})`, { iva: true, plazoSemanas: 2 });
    const ventas = ventasPres + ventasApp;
    const alquiler = redondear(l.alquilerMensual * MESES_POR_SEMANA + ventasPres * l.alquilerPorcentaje);
    gastar(p, e, 'alquileres', alquiler, `Alquiler (${l.nombre})`, { iva: true });
    const servicios = redondear(desdeUSD(p, e.pais, D.serviciosMensualesUSD * (fmt.soloDelivery ? 0.55 : fmt.autoservicio > 0 ? 1.4 : 1), 'gastronomia') * MESES_POR_SEMANA);
    gastar(p, e, 'gastosGenerales', servicios, `Luz, gas, limpieza y mantenimiento (${l.nombre})`, { iva: true });
    const varios = redondear(ventas * 0.035);
    gastar(p, e, 'gastosGenerales', varios, `Insumos, uniformes y reparaciones (${l.nombre})`, { iva: true, plazoSemanas: 2 });

    // Reseñas: la comida, la espera y el precio.
    if (servidos > 0) {
      const nota = limitar(1.9 + (calidad / 100) * 3 - Math.max(0, esperaPico - 6) * 0.05 - Math.max(0, precioRel - 1.2) * 0.8 + (precioRel < 0.85 ? 0.1 : 0), 1, 5);
      const nuevas = Math.max(1, Math.round(servidos * 0.006));
      const peso = Math.min(l.resenas.cantidad, 400);
      l.resenas.promedio = (l.resenas.promedio * peso + nota * nuevas) / (peso + nuevas);
      l.resenas.cantidad += nuevas;
    }
    if (l.clausura > 0) l.clausura--;
    if (l.obrasEnLaCalle > 0) l.obrasEnLaCalle--;
    if (l.semanasParaRenovar > 0) l.semanasParaRenovar--;

    // El encargado ajusta la gente por turno (de a una persona por semana).
    if (l.dotacionAuto) {
      // Una cocina sin salón se arregla con dos personas en el pico y una el resto del día.
      const minimo = fmt.soloDelivery ? 2 : D.minimoPorTurno;
      const minimoValle = fmt.soloDelivery ? 1 : D.minimoPorTurno;
      const prodRef = Math.max(4, prodLinea);
      const deseadoPico = Math.round(limitar(Math.ceil((lambda * 1.15) / (prodRef * (fmt.autoservicio > 0 ? 1.25 : 1))), minimo, 30));
      const deseadoValle = Math.round(limitar(Math.ceil((lambdaValle * 1.25) / prodRef), minimoValle, 15));
      if (deseadoPico > l.equipoPico) l.equipoPico++;
      else if (deseadoPico < l.equipoPico - 1) l.equipoPico--;
      if (deseadoValle > l.equipoValle) l.equipoValle++;
      else if (deseadoValle < l.equipoValle - 1) l.equipoValle--;
      l.equipoValle = Math.min(l.equipoValle, l.equipoPico);
    }

    l.semana = { pedidos: servidos, perdidos, delivery: servidosApp, autoservicio: autos, ventas, costoComida, esperaPico, demandaPicoHora: lambda, capacidadPicoHora: mu, ticket: econ.ticket };
    l.mes.ventas += ventas;
    l.mes.costoComida += costoComida;
    l.mes.alquiler += alquiler;
    l.mes.otros += servicios + varios + redondear(ventasApp * o.apps.comision) + redondear(ventasPres * 0.025);
    l.mes.pedidos += servidos;
    o.semana.pedidos += servidos;
    o.semana.perdidos += perdidos;
    o.semana.delivery += servidosApp;
    o.semana.ventas += ventas;
    o.semana.costoComida += costoComida;
  }
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 400 + 250 * o.locales.length, 'gastronomia') * MESES_POR_SEMANA), 'Sistema de caja, seguros y contador', { iva: true });

  // Franquicias.
  const fr = o.franquicias;
  if (fr.manual === 'escribiendo' && --fr.semanasManual <= 0) {
    fr.manual = 'listo';
    sucesos.push({ tipo: 'empresa', titulo: 'Tenés el manual de franquicia', texto: 'Recetas, procesos, proveedores, diseño del local y contrato. Ya podés salir a vender franquicias (en Operación, "Franquicias").', frena: true });
  }
  let alcanceRed = 0;
  if (fr.manual === 'listo') {
    const abiertasRed = fr.locales.filter((x) => x.estado === 'abierto');
    // Supervisores: cuántos locales pueden controlar bien.
    area(e, 'supervisores').objetivo = Math.ceil(fr.locales.length / D.franquicia.localesPorSupervisor);
    const capSup = capacidadArea(p, e, 'supervisores', bonusCargo(e, 'franquicias') * 0.5).valor;
    const coberturaSup = abiertasRed.length > 0 ? (capSup * D.franquicia.localesPorSupervisor) / abiertasRed.length : 1;
    const tipica = ventasTipicas(p, e, o);
    let regalias = 0;
    let fondo = 0;
    for (const x of fr.locales) {
      if (x.estado === 'enObra') {
        if (--x.semanasRestantes <= 0) {
          x.estado = 'abierto';
          x.semanaApertura = p.semana;
        }
        continue;
      }
      const base = calidadBase(fr.exigencia);
      if (coberturaSup >= 1) x.calidad += (base - x.calidad) * 0.02;
      else x.calidad -= 0.25 * (1 - coberturaSup);
      x.calidad = limitar(x.calidad + normal(az) * 0.3, 15, 95);
      const ub = ubicacionRapida(x.ubicacion);
      const madurez = limitar((p.semana - x.semanaApertura) / 26, 0.4, 1);
      const factor = Math.pow(x.calidad / 70, 1.5) * (0.85 + 0.3 * e.marketing.conocimiento) * Math.sqrt(ub.trafico) * (formato(x.formato).autoservicio > 0 ? 1.5 : 1) * madurez * repartoCiudad(e, o, x.ciudadId) * (1 + normal(az) * 0.06);
      x.ventasSemana = redondear(Math.max(0, tipica * factor));
      regalias += x.ventasSemana * fr.regalias;
      fondo += x.ventasSemana * D.franquicia.fondoPublicidad;
      o.mesActual.ventasRed += x.ventasSemana;
    }
    regalias = redondear(regalias);
    fondo = redondear(fondo);
    if (regalias > 0) {
      vender(p, e, regalias, 'Regalías de las franquicias', { plazoSemanas: 2, origen: 'franquicias' });
      o.mesActual.regalias += regalias;
      o.semana.regalias = regalias;
    }
    if (fondo > 0) {
      // El fondo de publicidad lo ponen los franquiciados y se gasta en publicidad de toda la red.
      vender(p, e, fondo, 'Fondo de publicidad de la red (aportes de los franquiciados)', { plazoSemanas: 2, origen: 'franquicias' });
      gastar(p, e, 'marketing', fondo, 'Publicidad de la red (fondo de los franquiciados)', { iva: true });
      alcanceRed = ((aUSD(p, e.pais, fondo) / 0.03) / Math.max(1, dp.poblacion / 52)) * 1.4 * 0.02;
    }
    // Calidad baja de la red: la marca se resiente (también en tus locales).
    if (abiertasRed.length > 0) {
      const calRed = abiertasRed.reduce((s, x) => s + x.calidad, 0) / abiertasRed.length;
      if (calRed < 58) for (const l of abiertos) l.resenas.promedio = limitar(l.resenas.promedio - 0.003 * ((58 - calRed) / 10) * Math.min(1, abiertasRed.length / 10), 1, 5);
    }
    // Interesados en abrir una franquicia: dependen de la marca, de lo que gana un local y del precio.
    if (fr.abiertas) {
      const margenLocal = margenLocalesPropios(o);
      const refDerecho = desdeUSD(p, e.pais, D.franquicia.derechoUSD, 'obras');
      const exig = fr.exigencia === 'baja' ? 1.6 : fr.exigencia === 'alta' ? 0.5 : 1;
      // Las buenas esquinas se acaban: una marca llega a cubrir un local cada ~150.000 habitantes.
      const plazas = PAISES[e.pais].ciudades.reduce((a, c) => a + c.poblacion, 0) / 150_000;
      const saturacion = limitar(1 - (fr.locales.length + o.locales.length) / Math.max(1, plazas), 0, 1);
      const tasa = saturacion * (D.franquicia.interesadosAnio / 52) * Math.pow(e.marketing.conocimiento, 0.8) * limitar(0.4 + margenLocal * 5, 0.1, 2) * Math.pow(Math.max(0.2, fr.derecho / Math.max(1, refDerecho)), -1.2) * Math.pow(Math.max(0.3, fr.regalias / D.franquicia.regalias), -1.5) * exig * (1 + bonusCargo(e, 'franquicias') * 0.8) * efectoEconomia(ep, 0.8);
      const nuevos = poisson(az, tasa);
      for (let i = 0; i < nuevos; i++) {
        const ciudadId = elegirCiudad(e, az);
        const fmtId = entre(az, 0, 1) < 0.2 ? 'autoservicio' : 'mostrador';
        const ubId = fmtId === 'autoservicio' ? (entre(az, 0, 1) < 0.6 ? 'ruta' : 'avenida') : D.ubicaciones[Math.floor(entre(az, 0, 2.999))].id;
        fr.locales.push({
          id: nuevoId(p, 'f'),
          franquiciado: nombrePersona(az, e.pais),
          ciudadId,
          formato: fmtId,
          ubicacion: ubId,
          estado: 'enObra',
          semanasRestantes: D.semanasObra + (e.pais === 'AR' ? 6 : 4),
          calidad: limitar(calidadBase(fr.exigencia) + normal(az) * 8, 25, 92),
          ventasSemana: 0,
          mesesPerdiendo: 0,
          semanaApertura: p.semana,
        });
        vender(p, e, fr.derecho, `Derecho de entrada de franquicia (${ciudad(e.pais, ciudadId).nombre})`, { comision: 0 });
        o.mesActual.derechos += fr.derecho;
      }
      if (nuevos > 0) sucesos.push({ tipo: 'empresa', titulo: nuevos === 1 ? 'Vendiste una franquicia' : `Vendiste ${nuevos} franquicias`, texto: `Cobraste ${formatoMoneda(fr.derecho * nuevos, monedaDe(e.pais))} de derecho de entrada. El local abre en unos meses; desde entonces cobrás ${formatoPorcentaje(fr.regalias, 0)} de sus ventas.`, frena: false });
    }
  }
  actualizarConocimiento(e, abiertos.reduce((s, l) => s + l.conocimiento, 0) * 0.002 + alcanceRed + fr.locales.filter((x) => x.estado === 'abierto').length * 0.0006, 0.01);

  o.mesActual.pedidos += o.semana.pedidos;
  o.mesActual.ventasComida += o.semana.ventas;
  o.mesActual.costoComida += o.semana.costoComida;
  return sucesos;
}

function calidadBase(exigencia: 'baja' | 'media' | 'alta'): number {
  return exigencia === 'alta' ? 74 : exigencia === 'media' ? 66 : 57;
}

function elegirCiudad(e: Empresa, az: EstadoAzar): string {
  const cs = PAISES[e.pais].ciudades;
  const total = cs.reduce((s, c) => s + c.poblacion, 0);
  let r = entre(az, 0, total);
  for (const c of cs) {
    r -= c.poblacion;
    if (r <= 0) return c.id;
  }
  return cs[0].id;
}

/** Margen EBITDA promedio de los locales propios en los últimos meses (lo que mira un futuro franquiciado). */
export function margenLocalesPropios(o: EstadoRapida): number {
  let ventas = 0;
  let ebitda = 0;
  for (const l of o.locales) {
    if (l.estado !== 'abierto' || l.ebitdaMeses.length === 0) continue;
    ebitda += l.ebitdaMeses.reduce((s, x) => s + x, 0);
    ventas += l.ebitdaMeses.length * l.semana.ventas * 4.33;
  }
  return ventas > 0 ? ebitda / ventas : 0;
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
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const totalPed = abiertos.reduce((s, l) => s + l.mes.pedidos, 0);
  // El personal de supervisión de franquicias no es de los locales.
  const supervisores = sueldoArea(p, e, area(e, 'supervisores')) * personas(area(e, 'supervisores')) * 1.3;
  const personalLocales = Math.max(0, personal - supervisores);
  for (const l of abiertos) {
    const parte = totalPed > 0 ? l.mes.pedidos / totalPed : 1 / abiertos.length;
    l.mes.personal = redondear(personalLocales * parte);
    l.ebitdaMeses.push(l.mes.ventas - l.mes.costoComida - l.mes.personal - l.mes.alquiler - l.mes.otros);
    if (l.ebitdaMeses.length > 12) l.ebitdaMeses.shift();
    l.mes = { ventas: 0, costoComida: 0, personal: 0, alquiler: 0, otros: 0, pedidos: 0 };
  }
  o.indiceIngredientes = limitar(ep.indiceAlimentos * (0.97 + 0.03 * ep.ciclo), 0.6, 2);
  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + ep.inflacionAnual, 1 / 12);
    for (const c of o.carta) c.precio = redondear(c.precio * inf);
    o.precioAgrandado = redondear(o.precioAgrandado * inf);
    o.franquicias.derecho = redondear(o.franquicias.derecho * inf);
  }
  for (const l of o.locales) {
    if (e.pais === 'AR' && fechaDe(p).mes % 4 === 3) l.alquilerMensual = redondear(l.alquilerMensual * Math.pow(1 + ep.inflacionAnual, 1 / 3));
    else if (e.pais === 'US' && fechaDe(p).mes === 11) l.alquilerMensual = redondear(l.alquilerMensual * (1 + ep.inflacionAnual));
  }
  // Franquiciados: si su local pierde plata muchos meses, cierran (y la marca lo sufre).
  const fr = o.franquicias;
  const tipica = ventasTipicas(p, e, o);
  const cerrados: FranquiciaRapida[] = [];
  for (const x of fr.locales) {
    if (x.estado !== 'abierto') continue;
    const rel = x.ventasSemana / Math.max(1, tipica);
    const margen = 0.3 - 0.1 / Math.max(0.2, rel) - fr.regalias - D.franquicia.fondoPublicidad;
    x.mesesPerdiendo = margen < 0 ? x.mesesPerdiendo + 1 : Math.max(0, x.mesesPerdiendo - 1);
    if (x.mesesPerdiendo >= 6) cerrados.push(x);
  }
  if (cerrados.length > 0) {
    fr.locales = fr.locales.filter((x) => !cerrados.includes(x));
    fr.cerradas += cerrados.length;
    for (const l of abiertos) l.resenas.promedio = limitar(l.resenas.promedio - 0.04 * cerrados.length, 1, 5);
    sucesos.push({ tipo: 'empresa', titulo: cerrados.length === 1 ? 'Cerró un franquiciado' : `Cerraron ${cerrados.length} franquiciados`, texto: `${cerrados.map((x) => `${x.franquiciado} (${ciudad(e.pais, x.ciudadId).nombre})`).join(', ')}: su local perdía plata hace meses. Dejás de cobrar sus regalías y la marca queda mal en la zona.`, frena: false });
  }
  // Competidores de cada local.
  const econ = economiaRapida(p, e, o);
  for (const l of o.locales) {
    const m = mercadoDe(e, l);
    sucesos.push(
      ...mesCompetidores(p, m, {
        precioRelativo: econ.ticket / Math.max(1, econ.ticketReferencia),
        calidad: 60,
        participacion: m.participacion,
        participacionHaceUnAnio: m.participacion,
        ventasSemanaUSDReferencia: D.productos[0].precioUSD * COMBOS_POR_PEDIDO,
      }, az, D.nombresCompetidores, D.calidadCompetidores, 1500, e.pais === 'US' ? 3_000_000 : 400_000),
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
    case 'producto': {
      const c = o.carta.find((x) => x.id === a.productoId);
      if (!c) return { ok: false, mensaje: 'Producto desconocido.' };
      if (Number.isFinite(num('precio')) && num('precio') > 0) c.precio = redondear(num('precio'));
      if (typeof a.activo === 'boolean') {
        const d = D.productos.find((x) => x.id === c.id)!;
        const otrosCombos = o.carta.filter((x) => x.activo && x.id !== c.id && D.productos.find((y) => y.id === x.id)?.tipo === 'combo').length;
        if (!a.activo && d.tipo === 'combo' && otrosCombos === 0) return { ok: false, mensaje: 'Tiene que quedar al menos un combo.' };
        c.activo = a.activo;
      }
      return { ok: true, mensaje: 'Carta actualizada.' };
    }
    case 'carta': {
      const f = num('factor');
      if (!Number.isFinite(f) || f <= 0.3 || f > 3) return { ok: false, mensaje: 'Factor inválido.' };
      for (const c of o.carta) c.precio = redondear(c.precio * f);
      o.precioAgrandado = redondear(o.precioAgrandado * f);
      return { ok: true, mensaje: `Precios de la carta × ${formatoNumero(f, 2)}.` };
    }
    case 'agrandado': {
      if (!Number.isFinite(num('precio')) || num('precio') < 0) return { ok: false, mensaje: 'Precio inválido.' };
      o.precioAgrandado = redondear(num('precio'));
      return { ok: true, mensaje: 'Precio del agrandado actualizado.' };
    }
    case 'promo': {
      if (typeof a.activa === 'boolean') o.promo.activa = a.activa;
      if (Number.isFinite(num('descuento'))) o.promo.descuento = limitar(num('descuento'), 0.05, 0.5);
      return { ok: true, mensaje: o.promo.activa ? `Promo de días flojos: ${formatoPorcentaje(o.promo.descuento, 0)} de descuento en combos dos días por semana.` : 'Sin promo de días flojos.' };
    }
    case 'recargoApps': {
      if (!Number.isFinite(num('valor'))) return { ok: false, mensaje: 'Valor inválido.' };
      o.recargoApps = limitar(num('valor'), 0, 0.5);
      return { ok: true, mensaje: `En las apps cobrás ${formatoPorcentaje(o.recargoApps, 0)} más que en el mostrador.` };
    }
    case 'proveedores': {
      if (a.nivel === 'economico' || a.nivel === 'estandar' || a.nivel === 'premium') o.proveedores = a.nivel;
      return { ok: true, mensaje: 'Proveedores actualizados.' };
    }
    case 'local': {
      if (!local) return { ok: false, mensaje: 'Local desconocido.' };
      if (Number.isFinite(num('equipoPico'))) local.equipoPico = Math.round(limitar(num('equipoPico'), 1, 40));
      if (Number.isFinite(num('equipoValle'))) local.equipoValle = Math.round(limitar(num('equipoValle'), 1, 30));
      if (Number.isFinite(num('equipoPico')) || Number.isFinite(num('equipoValle'))) local.dotacionAuto = a.dotacionAuto === true;
      else if (typeof a.dotacionAuto === 'boolean') local.dotacionAuto = a.dotacionAuto;
      if (typeof a.delivery === 'boolean' && !formato(local.formato).soloDelivery) local.delivery = a.delivery;
      return { ok: true, mensaje: 'Local actualizado.' };
    }
    case 'abrirLocal': {
      const ciudadId = typeof a.ciudadId === 'string' ? a.ciudadId : '';
      if (!PAISES[e.pais].ciudades.some((x) => x.id === ciudadId)) return { ok: false, mensaje: 'Ciudad desconocida.' };
      const ub = ubicacionRapida(typeof a.ubicacion === 'string' ? a.ubicacion : 'avenida');
      const fmt = formato(typeof a.formato === 'string' ? a.formato : 'mostrador');
      const costo = costoObra(p, e, fmt);
      const alquiler = alquilerLocal(p, e, ciudadId, ub, fmt);
      const necesario = redondear(costo * 1.21 * 0.4 + alquiler * 3);
      if (e.libro.saldos.caja < necesario) return { ok: false, mensaje: `Para arrancar la obra necesitás ${formatoMoneda(necesario, moneda)} en caja (40% de la obra + depósito). Obra total: ${formatoMoneda(costo, moneda)}.` };
      const l = nuevoLocal(p, e, az, ciudadId, ub, fmt, o.locales.length + 1);
      o.locales.push(l);
      comprarBienEnCuotas(p, e, `Obra y equipamiento (${l.nombre})`, costo, 96, ANTICIPO_OBRA, CUOTAS_OBRA, 4);
      registrarDeposito(p, e, Math.min(Math.max(0, e.libro.saldos.caja), l.alquilerMensual * (e.pais === 'AR' ? 3 : 2)));
      return { ok: true, mensaje: `Empieza la obra de ${l.nombre}: abre en unas ${l.semanasRestantes} semanas.` };
    }
    case 'manualFranquicia': {
      if (o.franquicias.manual !== 'no') return { ok: false, mensaje: 'El manual ya está hecho o en marcha.' };
      const abiertos = o.locales.filter((l) => l.estado === 'abierto' && p.semana - l.semanaApertura >= 26);
      if (abiertos.length < 2) return { ok: false, mensaje: 'Para franquiciar hace falta demostrar que funciona: al menos dos locales propios con medio año abiertos.' };
      const costo = desdeUSD(p, e.pais, D.franquicia.manualUSD, 'servicios');
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Escribir el manual y el contrato (abogados, consultores, diseño) cuesta ${formatoMoneda(costo, moneda)}. No alcanza la caja.` };
      gastar(p, e, 'gastosGenerales', costo, 'Manual de franquicia, contrato y registro de la marca', { iva: true });
      o.franquicias.manual = 'escribiendo';
      o.franquicias.semanasManual = D.franquicia.semanasManual;
      return { ok: true, mensaje: `Se escribe el manual de franquicia (${D.franquicia.semanasManual} semanas).` };
    }
    case 'franquicias': {
      const fr = o.franquicias;
      if (fr.manual !== 'listo') return { ok: false, mensaje: 'Primero hace falta el manual de franquicia.' };
      if (typeof a.abiertas === 'boolean') fr.abiertas = a.abiertas;
      if (Number.isFinite(num('derecho')) && num('derecho') >= 0) fr.derecho = redondear(num('derecho'));
      if (Number.isFinite(num('regalias'))) fr.regalias = limitar(num('regalias'), 0.02, 0.12);
      if (a.exigencia === 'baja' || a.exigencia === 'media' || a.exigencia === 'alta') fr.exigencia = a.exigencia;
      return { ok: true, mensaje: fr.abiertas ? `Vendés franquicias: derecho ${formatoMoneda(fr.derecho, moneda)}, regalías ${formatoPorcentaje(fr.regalias, 1)}, exigencia ${fr.exigencia}.` : 'No estás vendiendo franquicias nuevas.' };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const econ = economiaRapida(p, e, o);
  const ult = o.meses.slice(-3);
  const ventas = ult.reduce((s, m) => s + m.ventasComida, 0);
  const comida = ult.reduce((s, m) => s + m.costoComida, 0);
  const personal = ult.reduce((s, m) => s + m.personal, 0);
  const pComida = ventas > 0 ? comida / ventas : econ.ticket > 0 ? econ.costo / econ.ticket : 0;
  const pPersonal = ventas > 0 ? personal / ventas : 0;
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const pedDia = o.semana.pedidos / 7;
  const esperaMax = abiertos.reduce((s, l) => Math.max(s, l.semana.esperaPico), 0);
  const resena = abiertos.length > 0 ? abiertos.reduce((s, l) => s + l.resenas.promedio, 0) / abiertos.length : 0;
  const ebitdaLocal = abiertos.length > 0 ? abiertos.reduce((s, l) => s + (l.ebitdaMeses.length > 0 ? (l.ebitdaMeses.reduce((a, x) => a + x, 0) / l.ebitdaMeses.length) * 12 : 0), 0) / abiertos.length : 0;
  const fr = o.franquicias;
  const red = fr.locales.filter((x) => x.estado === 'abierto');
  const calRed = red.length > 0 ? red.reduce((s, x) => s + x.calidad, 0) / red.length : 0;
  const regaliasMes = o.meses.length > 0 ? o.meses[o.meses.length - 1].regalias : 0;
  const lista: Metrica[] = [
    metrica('costoComida', 'Costo de la comida', pComida, 'porcentaje', [
      ventas > 0 ? `Últimos 3 meses: mercadería ${formatoMoneda(comida, moneda)} ÷ ventas ${formatoMoneda(ventas, moneda)}` : 'Sin ventas todavía: se muestra lo que da la carta actual.',
      ...econ.pasos,
      'Lo sano en comida rápida: 25% a 32%.',
    ], { termino: 'costoComida', tono: pComida > 0.35 ? 'alerta' : pComida < 0.3 ? 'bien' : 'neutro', decimales: 1 }),
    metrica('costoPersonal', 'Costo de personal', pPersonal, 'porcentaje', ['Sueldos y cargas de los últimos 3 meses ÷ ventas', 'Lo sano: 25% a 30%. Mucho más: sobra gente fuera del pico (o vendés poco).'], { tono: pPersonal > 0.36 ? 'alerta' : 'neutro', decimales: 1 }),
    metrica('pedidos', 'Pedidos por día', pedDia, 'numero', [`Pedidos despachados por día (última semana), sumando ${abiertos.length} local(es)`, `Se perdieron ${formatoNumero(o.semana.perdidos)} en la semana (fila larga o falta de gente)`, `Por apps: ${formatoNumero(o.semana.delivery)} en la semana`]),
    metrica('ticket', 'Ticket promedio por pedido', econ.ticket, 'dinero', econ.pasos, { moneda, termino: 'ticket' }),
    metrica('espera', 'Espera en la hora pico', esperaMax, 'numero', [
      ...abiertos.map((l) => `${l.nombre}: llegan ${formatoNumero(l.semana.demandaPicoHora, 0)} pedidos por hora y se pueden despachar ${formatoNumero(l.semana.capacidadPicoHora, 0)} (${formatoNumero(l.equipoPico)} personas en la línea): ${formatoNumero(l.semana.esperaPico, 0)} minutos`),
      'Minutos que espera alguien en el pico más cargado. Con más de 8, la gente ve la fila y se va.',
    ], { decimales: 0, termino: 'horaPico', tono: esperaMax > 8 ? 'alerta' : esperaMax > 0 && esperaMax < 5 ? 'bien' : 'neutro' }),
    metrica('resenas', 'Reseñas', resena, 'estrellas', abiertos.map((l) => `${l.nombre}: ${formatoNumero(l.resenas.promedio, 2)} ★ (${formatoNumero(l.resenas.cantidad)} reseñas)`).concat(['Dependen de la comida, la espera y el precio; con franquicias, también de cómo atienden los franquiciados.']), { tono: resena >= 4.3 ? 'bien' : resena > 0 && resena < 3.8 ? 'alerta' : 'neutro' }),
    metrica('ebitdaLocal', 'EBITDA anual por local', ebitdaLocal, 'dinero', [
      'Ventas − comida − personal del local − alquiler − servicios y comisiones, de los últimos meses, llevado a un año y promediado entre locales.',
      ...abiertos.map((l) => `${l.nombre}: ${formatoMoneda(l.ebitdaMeses.length > 0 ? redondear((l.ebitdaMeses.reduce((a, x) => a + x, 0) / l.ebitdaMeses.length) * 12) : 0, moneda)} por año`),
      'Un local de comida rápida bien llevado gana entre 12% y 20% de lo que vende.',
    ], { moneda, termino: 'ebitda', tono: ebitdaLocal > 0 ? 'bien' : abiertos.length > 0 ? 'alerta' : 'neutro' }),
  ];
  if (fr.manual !== 'no') {
    lista.push(metrica('franquicias', 'Locales franquiciados', fr.locales.length, 'numero', [
      `${formatoNumero(red.length)} abiertos y ${formatoNumero(fr.locales.length - red.length)} en obra; ${formatoNumero(fr.cerradas)} cerraron`,
      `Regalías del último mes: ${formatoMoneda(regaliasMes, moneda)} (${formatoPorcentaje(fr.regalias, 1)} de sus ventas)`,
      red.length > 0 ? `Calidad promedio de la red: ${formatoNumero(calRed, 0)}/100 (baja si faltan supervisores)` : 'Todavía no abrió ningún franquiciado.',
    ], { termino: 'franquicia', tono: red.length > 0 && calRed < 55 ? 'alerta' : 'neutro' }));
  }
  return lista;
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const ebitda = ult.length > 0 ? redondear((er.ebitda * 12) / ult.length) : 0;
  const n = o.locales.filter((l) => l.estado === 'abierto').length;
  const reg = o.meses.slice(-12).reduce((s, m) => s + m.regalias, 0) * (12 / Math.max(1, Math.min(12, o.meses.length)));
  const ebitdaFranq = Math.min(Math.max(0, ebitda), redondear(reg * 0.8));
  const ebitdaPropio = ebitda - ebitdaFranq;
  const pasos: string[] = [];
  const multPropio = n <= 1 ? 3.5 : n <= 3 ? 5 : n <= 9 ? 7.5 : 9.5;
  pasos.push(n <= 1 ? 'Un local solo: 3,5 veces su EBITDA anual.' : `Una cadena de ${n} locales: ${formatoNumero(multPropio, 1)} veces el EBITDA de los locales propios.`);
  const ajuste = p.mundo.paises[e.pais].humorInversor * (e.pais === 'AR' ? 0.75 : 1);
  if (ebitdaFranq > 0) pasos.push(`Regalías de franquicias: ${formatoMoneda(ebitdaFranq, moneda)} de EBITDA por año, a 16 veces (ingresos que pagan otros, casi sin activos).`);
  pasos.push(`× humor de los inversores${e.pais === 'AR' ? ' y riesgo país' : ''} (${formatoNumero(ajuste, 2)})`);
  pasos.push(`EBITDA anualizado: ${formatoMoneda(ebitda, moneda)}`);
  const porGanancia = redondear((Math.max(0, ebitdaPropio) * multPropio + ebitdaFranq * 16) * ajuste);
  const activos = Math.max(0, redondear(valorLibrosBienes(e) * 0.35) + e.libro.saldos.caja - -e.libro.saldos.deudaBancaria);
  pasos.push(`Por ganancias: ${formatoMoneda(porGanancia, moneda)}`);
  pasos.push(`Piso por activos (obra y equipos usados valen ~35% de lo invertido, más caja neta de deuda): ${formatoMoneda(activos, moneda)}`);
  const valor = Math.max(porGanancia, activos);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(_p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const l = o.locales.find((x) => x.estado === 'abierto') ?? o.locales[0];
  const n = o.locales.length + o.franquicias.locales.length;
  const etapa = l.estado !== 'abierto' ? 0 : n >= 10 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : 1;
  const lugares = ['Local en obra', 'Una hamburguesería', 'Dos locales', 'Una cadena', 'Una cadena con franquicias'];
  const ocup = l.semana.capacidadPicoHora > 0 ? Math.min(1.2, l.semana.demandaPicoHora / l.semana.capacidadPicoHora) : 0;
  return {
    familia: 'gastronomia',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'cocina', cantidad: Math.ceil(l.equipoPico / 2), ocupacion: ocup },
      { rol: 'salon', cantidad: Math.floor(l.equipoPico / 2), ocupacion: ocup },
    ],
    vehiculos: Math.min(4, Math.ceil(l.semana.delivery / 80)) + (formato(l.formato).autoservicio > 0 ? 2 : 0),
    vehiculosAfuera: 0,
    actividad: Math.min(1, ocup),
    luces: l.estado === 'abierto' && l.clausura <= 0,
    temporada: 'normal',
    alerta: l.clausura > 0 ? 'clausura' : l.estado !== 'abierto' ? 'obra' : l.semana.esperaPico > 8 ? 'filaMostrador' : null,
    tablero: [
      { etiqueta: 'Pedidos/día', valor: formatoNumero(l.semana.pedidos / 7, 0) },
      { etiqueta: 'Espera pico', valor: `${formatoNumero(l.semana.esperaPico, 0)} min` },
    ],
    extras: { rapida: 1, mesas: 20, ocupacion: Math.min(1, ocup), locales: n, delivery: l.semana.delivery, ambientacion: 80, obra: l.estado === 'abierto' ? 0 : 1, franquicias: o.franquicias.locales.length },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  return {
    pedidos: m.pedidos,
    locales: abiertos.length,
    franquicias: o.franquicias.locales.filter((x) => x.estado === 'abierto').length,
    resenas: abiertos.length > 0 ? abiertos.reduce((s, l) => s + l.resenas.promedio, 0) / abiertos.length : 0,
    costoComida: m.ventasComida > 0 ? m.costoComida / m.ventasComida : 0,
    participacion: e.mercados[0]?.participacion ?? 0,
    ventasUSD: aUSD(p, e.pais, m.ventasComida),
    regaliasUSD: aUSD(p, e.pais, m.regalias),
  };
}

function sobrecarga(_p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const rho = abiertos.length > 0 ? abiertos.reduce((s, l) => s + (l.semana.capacidadPicoHora > 0 ? l.semana.demandaPicoHora / l.semana.capacidadPicoHora : 0), 0) / abiertos.length : 0;
  const red = o.franquicias.locales.length;
  const sup = personas(area(e, 'supervisores'));
  return { equipo: rho, supervisores: red > 0 ? red / Math.max(1, sup * D.franquicia.localesPorSupervisor) : 0, administracion: 0.8 };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const econ = economiaRapida(p, e, o);
  const resenas = abiertos.length > 0 ? abiertos.reduce((s, l) => s + l.resenas.promedio, 0) / abiertos.length : 0;
  return {
    abiertos: abiertos.length,
    enObra: o.locales.filter((l) => l.estado !== 'abierto').length,
    proveedoresEconomicos: o.proveedores === 'economico' ? 1.8 : o.proveedores === 'premium' ? 0.6 : 1,
    calidadBaja: abiertos.some((l) => l.resenas.promedio < 3.8) ? 1.8 : 1,
    carne: 1.3,
    pedidosSemana: o.semana.pedidos,
    cubiertosSemana: o.semana.pedidos * PERSONAS_POR_PEDIDO,
    renovacionPendiente: o.locales.some((l) => l.estado === 'abierto' && l.semanasParaRenovar <= 0) ? 1 : 0,
    costoComida: econ.ticket > 0 ? econ.costo / econ.ticket : 0,
    resenas,
    franquicias: o.franquicias.locales.filter((x) => x.estado === 'abierto').length,
    sinSupervision: o.franquicias.locales.length > 0 && personas(area(e, 'supervisores')) * D.franquicia.localesPorSupervisor < o.franquicias.locales.length ? 1 : 0,
    sinSupervisionMult: o.franquicias.locales.length > 0 && personas(area(e, 'supervisores')) * D.franquicia.localesPorSupervisor < o.franquicias.locales.length ? 3 : 1,
    cicloNegativoMult: 1 + Math.max(0, -p.mundo.paises[e.pais].ciclo) * 3,
    delivery: o.locales.some((l) => l.delivery || formato(l.formato).soloDelivery) ? 1 : 0,
    esperaLarga: abiertos.some((l) => l.semana.esperaPico > 10) ? 1 : 0,
    notaCritico: abiertos.length > 0 ? limitar((resenas - 3.2) / 1.6, 0.05, 0.95) : 0.5,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const elegido = abiertos[p.semana % Math.max(1, abiertos.length)];
  switch (efecto) {
    case 'obras':
      if (elegido) elegido.obrasEnLaCalle = Math.round(valor);
      return elegido ? `Afecta a ${elegido.nombre}.` : null;
    case 'clausura':
      if (elegido) elegido.clausura = Math.max(elegido.clausura, Math.round(valor));
      return elegido ? `${elegido.nombre} queda cerrado ${Math.round(valor)} semana(s).` : null;
    case 'resenas':
      for (const l of abiertos) l.resenas.promedio = limitar(l.resenas.promedio + valor, 1, 5);
      return null;
    case 'conocimiento':
      for (const l of abiertos) l.conocimiento = limitar(l.conocimiento + valor, 0.01, 0.95);
      return null;
    case 'ingredientes':
      o.indiceIngredientes = limitar(o.indiceIngredientes * (1 + valor), 0.5, 3);
      return null;
    case 'alquiler':
      for (const l of abiertos) if (l.semanasParaRenovar <= 0) {
        l.alquilerMensual = redondear(l.alquilerMensual * (1 + valor));
        l.semanasParaRenovar = 104;
      }
      return null;
    case 'renovarSinAumento':
      for (const l of abiertos) if (l.semanasParaRenovar <= 0) l.semanasParaRenovar = 104;
      return null;
    case 'demoraHabilitacion':
      for (const l of o.locales) if (l.estado !== 'abierto') l.semanasRestantes += Math.round(valor);
      return null;
    case 'calidadRed':
      for (const x of o.franquicias.locales) x.calidad = limitar(x.calidad + valor, 15, 95);
      return null;
    case 'cerrarFranquicia': {
      const abiertas = o.franquicias.locales.filter((x) => x.estado === 'abierto');
      if (abiertas.length === 0) return null;
      const x = abiertas[Math.floor(entre(az, 0, abiertas.length - 0.001))];
      o.franquicias.locales = o.franquicias.locales.filter((y) => y !== x);
      o.franquicias.cerradas++;
      return `Se rescindió el contrato de ${x.franquiciado} (${ciudad(e.pais, x.ciudadId).nombre}).`;
    }
    case 'apps':
      o.apps.comision = limitar(o.apps.comision + valor, 0.1, 0.4);
      return null;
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
  for (const c of o.carta) c.precio = r(c.precio);
  o.precioAgrandado = r(o.precioAgrandado);
  o.franquicias.derecho = r(o.franquicias.derecho);
  for (const x of o.franquicias.locales) x.ventasSemana = r(x.ventasSemana);
  for (const l of o.locales) {
    l.alquilerMensual = r(l.alquilerMensual);
    l.semana.ventas = r(l.semana.ventas);
    l.semana.costoComida = r(l.semana.costoComida);
    l.semana.ticket = r(l.semana.ticket);
    for (const k of ['ventas', 'costoComida', 'personal', 'alquiler', 'otros'] as const) l.mes[k] = r(l.mes[k]);
    l.ebitdaMeses = l.ebitdaMeses.map(r);
  }
  o.semana.ventas = r(o.semana.ventas);
  o.semana.costoComida = r(o.semana.costoComida);
  o.semana.regalias = r(o.semana.regalias);
  for (const m of [...o.meses, o.mesActual]) {
    m.ventasComida = r(m.ventasComida);
    m.costoComida = r(m.costoComida);
    m.personal = r(m.personal);
    m.regalias = r(m.regalias);
    m.derechos = r(m.derechos);
    m.ventasRed = r(m.ventasRed);
  }
}

export const RUBRO_MODULO_RAPIDA: ModuloFamilia = {
  id: 'gastronomia',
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
