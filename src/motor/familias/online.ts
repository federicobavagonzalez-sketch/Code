// Familia 6 · Comercio electrónico y marcas propias — rubro Marca propia online (E2).
// Una marca de cosmética natural que fabrica un laboratorio y se vende en una tienda online.
// Lo propio del rubro: los anuncios son una subasta que se encarece cuanto más querés crecer; el
// laboratorio cobra por adelantado y tarda meses (la plata queda atrapada en stock); cada pedido
// paga envío, empaque y armado; parte se devuelve; y la ganancia está en los clientes que vuelven.

import { mercadoEpoca } from '../mundo/tecnologias';
import { PAISES } from '../../datos/paises';
import { RUBRO_MARCA_ONLINE } from '../../datos/rubros/marca-online';
import type { DatosProductoOnline } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, datosPais, desdeUSD, fechaDe, importadoUSD, limitar, monedaDe, nuevoId } from '../contexto';
import { poisson, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA, SEMANAS_POR_ANIO } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, areaDelFundador, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal, presupuestoMensualTotal } from '../empresa/marketing';
import { comprarBien, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { CanalSemanaOnline, Empresa, EstadoOnline, EstadoPartida, MesOnline, PedidoLaboratorio, ProductoOnline, SemanaOnline, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const D = RUBRO_MARCA_ONLINE;

function op(e: Empresa): EstadoOnline {
  if (e.operacion.tipo !== 'online') throw new Error('La empresa no es una marca online');
  return e.operacion;
}

export function datosProducto(id: string): DatosProductoOnline {
  const d = D.productos.find((x) => x.id === id);
  if (!d) throw new Error(`Producto desconocido: ${id}`);
  return d;
}

export function activos(o: EstadoOnline): ProductoOnline[] {
  return o.productos.filter((x) => x.estado === 'activo');
}

function mesVacio(): MesOnline {
  return { ventas: 0, costo: 0, envios: 0, devoluciones: 0, comisiones: 0, anuncios: 0, pedidos: 0, pedidosNuevos: 0, recompras: 0, unidades: 0, visitas: 0, marketplace: 0 };
}

function semanaVacia(): SemanaOnline {
  return { visitasPagas: 0, visitasOrganicas: 0, visitasMarketplace: 0, conversion: 0, pedidosNuevos: 0, recompras: 0, pedidosSuscripcion: 0, pedidosMarketplace: 0, unidades: 0, pedidas: 0, ventas: 0, devoluciones: 0, unidadesDevueltas: 0, envios: 0, costo: 0, demora: 3, atencion: 1, oferta: false, canales: {} };
}

// ---------------- Precios, costos y calidad ----------------

export function precioReferencia(p: EstadoPartida, e: Empresa, id: string): Centavos {
  return redondear(desdeUSD(p, e.pais, datosProducto(id).precioUSD * D.ajusteSegmento[e.segmento].precio, 'consumo'));
}

/** Costo por unidad según el laboratorio. El de afuera cobra en dólares, con aranceles y flete. */
export function costoUnidad(p: EstadoPartida, e: Empresa, id: string, origen: 'local' | 'exterior'): Centavos {
  const o = op(e);
  const usd = datosProducto(id).costoUSD * D.ajusteSegmento[e.segmento].costo * (1 - bonusCargo(e, 'finanzas') * 0.03) * (1 - p.fundador.contactos.proveedores / 2500);
  if (origen === 'exterior') return redondear(importadoUSD(p, e.pais, usd * D.laboratorio.exterior.costo) * (1 + o.efectos.recargoImportacion));
  return redondear(desdeUSD(p, e.pais, usd * D.laboratorio.local.costo, 'consumo'));
}

/** Qué tan buenos son los productos (0 a 100): segmento, gerente de producto, laboratorio y lo que sabe el fundador. */
export function calidadMarca(p: EstadoPartida, e: Empresa): { valor: number; pasos: string[] } {
  const o = op(e);
  const base = 55 + D.ajusteSegmento[e.segmento].calidad;
  const gerente = bonusCargo(e, 'producto') * 10;
  const lab = o.laboratorio === 'exterior' ? -3 : 0;
  const sabe = e.politicas.fundadorEnOperacion ? limitar((p.fundador.conocimiento.online - 40) / 10, -2, 4) : 0;
  const valor = limitar(base + gerente + lab + sabe, 20, 95);
  const pasos = [
    `Fórmulas de un producto ${e.segmento}: ${formatoNumero(base, 0)}`,
    ...(gerente > 0 ? [`+ ${formatoNumero(gerente, 0)} por tu gerente de producto`] : []),
    ...(lab < 0 ? ['− 3 porque el laboratorio de afuera controla menos cada lote'] : []),
    ...(sabe !== 0 ? [`${sabe > 0 ? '+' : '−'} ${formatoNumero(Math.abs(sabe), 0)} por lo que sabés de vender por internet`] : []),
    `Calidad: ${formatoNumero(valor, 0)} (las marcas de la competencia tienen entre ${D.calidadCompetidores[0]} y ${D.calidadCompetidores[1]})`,
  ];
  return { valor, pasos };
}

/** Lo que se quedan la tarjeta y la plataforma de pagos (en Argentina, también las cuotas sin interés). */
export function comisionPagos(e: Empresa): number {
  const d = PAISES[e.pais];
  return d.comisionTarjetas + D.pasarela + d.costoCuotasSinInteres * 0.4;
}

/** Lo que cobra el servicio de emails por mes, en dólares: un fijo más un poco por cada cliente de la lista. */
export function costoEmailUSD(o: EstadoOnline): number {
  return D.email.baseUSD + D.email.porContactoUSD * (o.clientes + o.suscriptores);
}

function envioLocal(p: EstadoPartida, e: Empresa): Centavos {
  return redondear(desdeUSD(p, e.pais, D.logistica.envioUSD * (1 - bonusCargo(e, 'operaciones') * 0.1), 'servicios'));
}

// ---------------- Calendario ----------------

function sur(e: Empresa): boolean {
  return PAISES[e.pais].hemisferio === 'sur';
}

/** Gente mirando cosmética según la semana del año: fiestas, Día de la Madre, enero flojo. */
export function estacionalidadAudiencia(e: Empresa, sda: number): number {
  let f = 1;
  if (sda >= 44 && sda <= 51) f *= 1.3;
  else if (sda <= 3) f *= 0.85;
  if (e.pais === 'US' && (sda === 18 || sda === 19)) f *= 1.3;
  if (e.pais === 'AR' && (sda === 41 || sda === 42)) f *= 1.3;
  return f;
}

export function estacionalidadProducto(e: Empresa, d: DatosProductoOnline, sda: number): number {
  if (d.estacional === 'verano') {
    const verano = sur(e) ? sda >= 46 || sda <= 8 : sda >= 20 && sda <= 33;
    return verano ? 2.2 : 0.45;
  }
  if (d.estacional === 'regalo') {
    if (sda >= 44 && sda <= 51) return 4;
    if ((e.pais === 'US' && (sda === 18 || sda === 19)) || (e.pais === 'AR' && (sda === 41 || sda === 42))) return 3;
    return 0.4;
  }
  return 1;
}

export function semanasOfertas(e: Empresa): number[] {
  return e.pais === 'AR' ? D.ofertas.semanasAR : D.ofertas.semanasUS;
}

export function nombreOfertas(e: Empresa, sda: number): string {
  if (e.pais === 'US') return 'Black Friday';
  return sda < 30 ? 'Hot Sale' : 'Cyber Monday';
}

function sdaDe(semana: number): number {
  return ((semana % SEMANAS_POR_ANIO) + SEMANAS_POR_ANIO) % SEMANAS_POR_ANIO;
}

/** Unidades que se esperan vender de un producto entre dos semanas (con las épocas del año y las ofertas). */
export function esperadas(e: Empresa, prod: ProductoOnline, desde: number, semanas: number): number {
  const d = datosProducto(prod.id);
  const of = semanasOfertas(e);
  let total = 0;
  for (let k = 0; k < semanas; k++) {
    const sda = sdaDe(desde + k);
    total += prod.ritmo * estacionalidadProducto(e, d, sda) * estacionalidadAudiencia(e, sda) * (of.includes(sda) ? 2.5 : 1);
  }
  return total;
}

// ---------------- Stock y laboratorio ----------------

function agregarStock(prod: ProductoOnline, unidades: number, costo: Centavos): void {
  prod.stock.unidades += unidades;
  prod.stock.valor += unidades * costo;
}

function sacarStock(prod: ProductoOnline, unidades: number): Centavos {
  if (unidades <= 0 || prod.stock.unidades <= 0) return 0;
  const u = Math.min(unidades, prod.stock.unidades);
  const costo = u === prod.stock.unidades ? prod.stock.valor : redondear((prod.stock.valor * u) / prod.stock.unidades);
  prod.stock.unidades -= u;
  prod.stock.valor -= costo;
  return costo;
}

export function costoMedio(prod: ProductoOnline): Centavos {
  return prod.stock.unidades > 0 ? redondear(prod.stock.valor / prod.stock.unidades) : 0;
}

export function enCamino(o: EstadoOnline, id: string): number {
  return o.pedidos.filter((x) => x.productoId === id).reduce((s, x) => s + x.unidades, 0);
}

/** Lo que gasta la empresa por mes en sueldos, alquileres y demás (promedio de los últimos 3 meses). */
function gastoMensual(e: Empresa): Centavos {
  const meses = e.historial.slice(-3);
  return meses.length ? estadoResultados(sumarMovimientos(meses)).gastosOperativos / meses.length : 0;
}

/** Plata que se puede comprometer en stock sin quedarse sin caja: lo que hay, menos lo que se debe y un mes de gastos. */
export function disponibleParaStock(_p: EstadoPartida, e: Empresa): Centavos {
  const o = op(e);
  const sal = e.libro.saldos;
  const aPagar = Math.max(0, -(sal.cuentasPorPagar + sal.sueldosAPagar + sal.cargasAPagar + sal.aguinaldoAPagar + sal.impuestosAPagar + sal.ivaAPagar));
  const restos = o.pedidos.reduce((s, x) => s + x.unidades * x.costoUnitario - x.adelanto, 0);
  const meses = e.historial.slice(-3);
  const er = estadoResultados(sumarMovimientos(meses));
  // Lo que deja la operación por mes (ventas − costos directos − gastos): entra mientras el laboratorio fabrica.
  const contribucionMes = meses.length ? (er.ventas - er.costoDirecto - er.gastosOperativos) / meses.length : 0;
  const lab = D.laboratorio[o.laboratorio];
  const entra = Math.max(0, contribucionMes) * ((lab.semanas + lab.plazoSemanas) / 4.33) * 0.5;
  return redondear(Math.max(0, sal.caja - aPagar - restos - gastoMensual(e) + entra));
}

/** `alCierre`: lo pide el encargado de stock al terminar la semana (las semanas del laboratorio cuentan desde la siguiente). */
function pedir(p: EstadoPartida, e: Empresa, o: EstadoOnline, id: string, unidades: number, origen: 'local' | 'exterior', alCierre = false): PedidoLaboratorio | null {
  unidades = Math.max(0, Math.round(unidades));
  if (unidades <= 0) return null;
  const lab = D.laboratorio[origen];
  const costoUnitario = costoUnidad(p, e, id, origen);
  const adelanto = redondear(unidades * costoUnitario * lab.adelanto);
  const d = datosProducto(id);
  if (adelanto > 0) gastar(p, e, 'inventario', adelanto, `Adelanto al laboratorio: ${formatoNumero(unidades)} unidades de ${d.nombre.toLowerCase()} (mercadería en camino)`, { iva: true });
  const ped: PedidoLaboratorio = { id: nuevoId(p, 'pl'), productoId: id, origen, unidades, costoUnitario, semanaLlegada: p.semana + lab.semanas + (alCierre ? 1 : 0), adelanto };
  o.pedidos.push(ped);
  return ped;
}

function recibir(p: EstadoPartida, e: Empresa, o: EstadoOnline, ped: PedidoLaboratorio): void {
  const prod = o.productos.find((x) => x.id === ped.productoId);
  if (!prod) return;
  const total = ped.unidades * ped.costoUnitario;
  const resto = total - ped.adelanto;
  const lab = D.laboratorio[ped.origen];
  if (resto > 0) gastar(p, e, 'inventario', resto, `Llega el lote del laboratorio: ${formatoNumero(ped.unidades)} ${datosProducto(ped.productoId).nombre.toLowerCase()}${lab.plazoSemanas > 0 ? ` (el resto, a ${lab.plazoSemanas * 7} días)` : ''}`, { iva: true, plazoSemanas: lab.plazoSemanas });
  agregarStock(prod, ped.unidades, ped.costoUnitario);
  prod.avisoCaja = false;
}

/** Lo que pediría el encargado de stock de cada producto: lo que se vende mientras el laboratorio fabrica, más la cobertura. */
export function sugerenciaLote(p: EstadoPartida, e: Empresa, prod: ProductoOnline): { unidades: number; urgente: boolean } {
  const o = op(e);
  const lab = D.laboratorio[o.laboratorio];
  const hay = prod.stock.unidades + enCamino(o, prod.id);
  const punto = esperadas(e, prod, p.semana, lab.semanas + 2);
  const objetivo = esperadas(e, prod, p.semana, lab.semanas + o.compras.cobertura);
  if (prod.ritmo <= 0 && hay <= 0) return { unidades: lab.minimo, urgente: true };
  if (hay >= punto) return { unidades: 0, urgente: false };
  return { unidades: Math.max(lab.minimo, Math.round(objetivo - hay)), urgente: prod.stock.unidades < esperadas(e, prod, p.semana, 3) };
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoOnline {
  const arranque = D.arranques.find((x) => x.id === opc.formato) ?? D.arranques[0];
  e.mercados.push(crearMercado(p, az, `Cosmética natural online en ${datosPais(e.pais).nombre}`, D.nombresCompetidores, 6, D.calidadCompetidores, 0, e.pais === 'US' ? 2_000_000 : 300_000));
  const productos: ProductoOnline[] = D.productos.map((d) => ({
    id: d.id,
    estado: arranque.productos.includes(d.id) ? 'activo' : 'pausado',
    semanasDesarrollo: arranque.productos.includes(d.id) ? 0 : -1,
    precio: precioReferencia(p, e, d.id),
    stock: { unidades: 0, valor: 0 },
    resenas: { promedio: 4.2, cantidad: 0 },
    pedidas: 0,
    vendidas: 0,
    ritmo: 0,
    sinStock: 0,
    loteFallado: 0,
    avisoCaja: false,
  }));
  return {
    tipo: 'online',
    productos,
    pedidos: [],
    laboratorio: 'local',
    envio: 'desde',
    devoluciones: 'normal',
    logistica: 'tercerizada',
    semanasInstalacion: 0,
    marketplace: false,
    email: true,
    suscripcion: { activa: false, descuento: 0.15 },
    descuentoOfertas: 0.2,
    compras: { auto: true, cobertura: 10 },
    clientes: 0,
    suscriptores: 0,
    totalClientes: 0,
    efectos: { costoAnuncios: 1, semanasCostoAnuncios: 0, medicion: 1, viral: 0, viralProducto: '', huelga: 0, copia: 0, recargoImportacion: 0 },
    semana: semanaVacia(),
    mesActual: mesVacio(),
    meses: [],
  };
}

/** Si un producto nunca se desarrolló, cuesta su desarrollo; los del arranque ya vienen hechos (se pagan al fundar). */
export function desarrollado(prod: ProductoOnline): boolean {
  return prod.semanasDesarrollo >= 0;
}

export function costoDesarrollo(p: EstadoPartida, e: Empresa, id: string): Centavos {
  return redondear(desdeUSD(p, e.pais, datosProducto(id).desarrolloUSD, 'servicios'));
}

export function semanasDesarrollo(e: Empresa, id: string): number {
  // El registro de cosméticos tarda más donde hay más burocracia.
  return Math.round(datosProducto(id).semanasDesarrollo * (1 + (PAISES[e.pais].riesgos.burocracia - 1) * 0.5));
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const o = op(e);
  const arranque = D.arranques.find((x) => o.productos.filter((y) => y.estado === 'activo').every((y) => x.productos.includes(y.id)) && x.productos.length === activos(o).length) ?? D.arranques[0];
  comprarBien(p, e, 'Tienda online, fotos y diseño de la marca', redondear(desdeUSD(p, e.pais, D.tiendaUSD, 'servicios')), 36, { iva: true });
  const desarrollo = arranque.productos.reduce((s, id) => s + costoDesarrollo(p, e, id), 0);
  gastar(p, e, 'gastosGenerales', desarrollo, `Desarrollo y registro de las fórmulas (${arranque.productos.length === 1 ? datosProducto(arranque.productos[0]).nombre.toLowerCase() : `${arranque.productos.length} productos`})`, { iva: true });
  for (const id of arranque.productos) pedir(p, e, o, id, arranque.primerLote, 'local');
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const dp = PAISES[e.pais];
  const ep = p.mundo.paises[e.pais];
  const moneda = monedaDe(e.pais);
  const sda = fechaDe(p).semanaDelAnio;
  const elasticidad = D.elasticidad[e.segmento];

  // 1) Productos en desarrollo y depósito propio que se instala.
  for (const prod of o.productos) {
    if (prod.estado !== 'desarrollo') continue;
    prod.semanasDesarrollo--;
    if (prod.semanasDesarrollo <= 0) {
      prod.semanasDesarrollo = 0;
      prod.estado = 'activo';
      const otros = activos(o).filter((x) => x !== prod);
      const sumaAtr = otros.reduce((s, x) => s + datosProducto(x.id).atractivo, 0);
      prod.ritmo = sumaAtr > 0 ? (otros.reduce((s, x) => s + x.ritmo, 0) * datosProducto(prod.id).atractivo) / sumaAtr : 0;
      sucesos.push({ tipo: 'empresa', titulo: `Listo: ${datosProducto(prod.id).nombre.toLowerCase()}`, texto: `La fórmula está aprobada y registrada. ${o.compras.auto ? 'El encargado de stock le pide el primer lote al laboratorio' : 'Pedile el primer lote al laboratorio'}: se vende cuando llega.`, frena: false });
    }
  }
  if (o.semanasInstalacion > 0) {
    o.semanasInstalacion--;
    if (o.semanasInstalacion === 0) sucesos.push({ tipo: 'empresa', titulo: 'Depósito propio en marcha', texto: 'Los pedidos ya se arman en tu depósito: cada uno sale más barato, pero hace falta gente para armarlos (se contrata sola en Equipo).', frena: false });
  }
  const propia = o.logistica === 'propia' && o.semanasInstalacion === 0;

  // 2) Lotes que llegan.
  // Un lote que llega en N semanas está en el depósito al terminar la N-ésima semana.
  const llegan = o.pedidos.filter((x) => x.semanaLlegada <= p.semana + 1);
  for (const ped of llegan) recibir(p, e, o, ped);
  o.pedidos = o.pedidos.filter((x) => x.semanaLlegada > p.semana + 1);
  if (llegan.length > 0 && e.primeraVenta === null) {
    sucesos.push({ tipo: 'empresa', titulo: '¡Llegó el primer lote!', texto: 'Ya tenés productos para vender. Ahora hay que traer gente a la tienda: anuncios (en Marketing), influencers y, cuando te conozcan, búsquedas por tu nombre.', frena: true });
  }

  // 3) Efectos que se van pasando.
  const ef = o.efectos;
  if (ef.semanasCostoAnuncios > 0 && --ef.semanasCostoAnuncios === 0) ef.costoAnuncios = 1;
  if (ef.medicion < 1) ef.medicion = Math.min(1, ef.medicion + 0.012);
  if (ef.viral > 0) ef.viral--;
  if (ef.huelga > 0) ef.huelga--;
  if (ef.copia > 0) ef.copia--;

  // 4) Gente que está mirando cosmética esta semana.
  const of = semanasOfertas(e);
  const oferta = of.includes(sda);
  if (oferta && !of.includes(sdaDe(sda - 1)) && activos(o).length > 0) {
    sucesos.push({ tipo: 'empresa', titulo: `Empieza el ${nombreOfertas(e, sda)}`, texto: `Esta semana muchísima gente sale a comprar con descuento${o.descuentoOfertas > 0 ? ` y tu tienda tiene ${formatoPorcentaje(o.descuentoOfertas, 0)} en todo` : ', pero tu tienda no tiene descuento'}. Los anuncios también salen más caros: todas las marcas pujan a la vez.`, frena: false });
  }
  const audiencia = dp.poblacion * D.fraccionNicho * D.enMercadoSemanal * D.pesoSegmento[e.segmento] * dp.comprasOnlineRelativas * estacionalidadAudiencia(e, sda) * efectoEconomia(ep, D.sensibilidad.economia) * mercadoEpoca(p, e.rubro) * (oferta ? D.ofertas.audiencia : 1);
  const k = e.marketing.conocimiento;

  // 5) Anuncios: la subasta. Sin fotos y videos nuevos la gente se cansa y cada visita sale más cara.
  const anunciosMesUSD = aUSD(p, e.pais, presupuestoMensualTotal(e));
  const necesitaContenido = anunciosMesUSD / D.anunciosPorCreadorUSD;
  const capContenido = capacidadArea(p, e, 'contenido').valor;
  const cobContenido = necesitaContenido <= 0.05 ? 1 : limitar(capContenido / necesitaContenido, 0, 1);
  const fatiga = 1 + 0.4 * (1 - cobContenido);
  const multCosto = (oferta ? D.ofertas.costoAnuncios : sda >= 44 && sda <= 51 ? 1.3 : 1) * ef.costoAnuncios * fatiga / Math.max(0.3, ef.medicion);
  const canales: Record<string, CanalSemanaOnline> = {};
  let pagas = 0;
  let alcanceMarca = 0;
  for (const c of D.canales) {
    const pob = c.id === 'buscadores' ? audiencia * (0.3 + 3 * k) : audiencia;
    const r = efectoCanal(p, e, c, pob, multCosto);
    const ultima = r.maximo > 0 ? redondear(r.costoContacto / Math.max(0.05, 1 - r.contactos / r.maximo)) : r.costoContacto;
    canales[c.id] = { visitas: r.contactos, gasto: redondear(e.marketing.gastoEfectivo[c.id] ?? 0), ultima, maximo: r.maximo };
    pagas += r.contactos;
    alcanceMarca += (r.contactos / Math.max(1, audiencia)) * c.construyeMarca * 0.12;
  }

  // 6) La tienda: precio, calidad, reseñas, envío, devoluciones y competencia.
  const act = activos(o);
  const cal = calidadMarca(p, e).valor;
  const atrProd = act.map((x) => {
    const d = datosProducto(x.id);
    const rel = x.precio / Math.max(1, precioReferencia(p, e, x.id));
    return d.atractivo * estacionalidadProducto(e, d, sda) * Math.pow(Math.max(0.2, rel), elasticidad * 0.6) * (ef.viral > 0 && ef.viralProducto === x.id ? 4 : 1);
  });
  const sumaAtr = atrProd.reduce((s, x) => s + x, 0);
  const parte = act.map((_, i) => (sumaAtr > 0 ? atrProd[i] / sumaAtr : 0));
  const dispo = act.reduce((s, x, i) => s + (x.stock.unidades > 0 ? parte[i] : 0), 0);
  const precioRel = act.reduce((s, x, i) => s + parte[i] * (x.precio / Math.max(1, precioReferencia(p, e, x.id))), 0) || 1;
  const resenas = act.length > 0 ? act.reduce((s, x, i) => s + parte[i] * x.resenas.promedio, 0) : 4.2;
  const resFactor = Math.exp(0.6 * (resenas - 4.2));
  const descuento = oferta ? o.descuentoOfertas : 0;
  const mercado = e.mercados[0];
  const comps = competidoresActivos(mercado);
  let atrComp = 0;
  for (const c of comps) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
  const atrUs = atractivo({ calidad: cal, precioRelativo: precioRel * (1 - descuento), conocimiento: 1, resenas }, elasticidad);
  const elegido = atrUs / (atrUs + atrComp * 0.5 + 1);
  const x = elegido / 0.3;
  const fElegido = (2 * x) / (1 + x);
  const vendiendo = act.some((y) => y.stock.unidades > 0);
  // Además de compararte, la gente mira el precio en el carrito: caro respecto de lo habitual, más carritos abandonados
  // y menos clientes que vuelven (a precio de referencia da 1).
  const pagaPrecio = Math.pow(Math.max(0.2, precioRel * (1 - descuento)), elasticidad * 0.6);
  const vuelvenPrecio = Math.pow(Math.max(0.2, precioRel * (1 - descuento)), elasticidad * 0.5);
  const conv = vendiendo ? pagaPrecio * D.conversionBase * D.ajusteSegmento[e.segmento].conversion * fElegido * D.envio[o.envio].conversion * D.devoluciones[o.devoluciones].conversion * (1 + k * 0.4) * (0.3 + 0.7 * dispo) * (ef.huelga > 0 ? 0.75 : 1) * (1 + descuento * 2) : 0;
  const organicas = audiencia * k * 0.03 * resFactor * (o.marketplace ? 1 - D.marketplace.canibaliza : 1);
  const visitasMp = o.marketplace && vendiendo ? audiencia * D.marketplace.visitas * (0.08 + k) * resFactor * (1 - (ef.copia > 0 ? 0.4 : 0)) : 0;

  // 7) Pedidos: clientes nuevos, los que vuelven, los suscriptos y el marketplace.
  const durables = act.filter((y) => datosProducto(y.id).duraSemanas > 0);
  const pesoDur = durables.reduce((s, y) => s + parte[act.indexOf(y)], 0);
  const dura = pesoDur > 0 ? durables.reduce((s, y) => s + parte[act.indexOf(y)] * datosProducto(y.id).duraSemanas, 0) / pesoDur : 8;
  const calFactor = Math.exp((cal - 55) / 60);
  let pedidosNuevos = vendiendo ? poisson(az, (pagas + organicas) * conv) : 0;
  const tasaRecompra = vuelvenPrecio * D.recompra * (o.email ? D.email.recompra : 1) * calFactor * (resenas / 4.2) * (0.5 + 0.5 * dispo) * (oferta ? 1.6 : 1);
  let recompras = vendiendo ? poisson(az, (o.clientes * tasaRecompra) / dura) : 0;
  let pedidosSus = vendiendo ? poisson(az, o.suscriptores / dura) : 0;
  let pedidosMp = vendiendo ? poisson(az, visitasMp * D.marketplace.conversion * Math.pow(Math.max(0.2, precioRel * (1 - descuento)), elasticidad * 1.2) * calFactor * dispo) : 0;
  let pedidos = pedidosNuevos + recompras + pedidosSus + pedidosMp;
  const conStock = act.filter((y) => y.stock.unidades > 0).length;
  const items = Math.min(D.itemsPorPedido.maximo, D.itemsPorPedido.base + D.itemsPorPedido.porProducto * Math.max(0, conStock - 1)) * D.envio[o.envio].items * D.ajusteSegmento[e.segmento].items;
  const frSus = pedidos > 0 ? pedidosSus / pedidos : 0;
  const frMp = pedidos > 0 ? pedidosMp / pedidos : 0;

  // 8) Unidades por producto, ventas y devoluciones.
  const s: SemanaOnline = { ...semanaVacia(), oferta, canales };
  const descSus = o.suscripcion.descuento;
  let brutas = 0;
  let costo = 0;
  let reembolsos = 0;
  let devueltas = 0;
  let recuperado = 0;
  let pedidasTotal = 0;
  const lotesTerminados: string[] = [];
  const politica = D.devoluciones[o.devoluciones].tasa;
  act.forEach((prod, i) => {
    const d = datosProducto(prod.id);
    const pedidas = pedidos * items * parte[i];
    const vend = Math.min(prod.stock.unidades, Math.round(pedidas));
    const precioMedio = prod.precio * (1 - descuento * (1 - frSus)) * (1 - descSus * frSus);
    const c = sacarStock(prod, vend);
    const ventas = redondear(vend * precioMedio);
    // Devoluciones: según el producto, la política, la atención y si salió un lote fallado.
    const tasa = Math.min(0.6, d.devolucion * politica * (1 + (1 - o.semana.atencion) * 0.3) * (o.semana.demora > 5 ? 1.2 : 1) * (prod.loteFallado > 0 ? 5 : 1) * (1 - bonusCargo(e, 'producto') * 0.3));
    const dev = Math.min(vend, Math.round(vend * tasa));
    const rec = Math.round(dev * D.recuperoDevolucion);
    const costoRec = vend > 0 ? redondear((c * rec) / vend) : 0;
    if (rec > 0) agregarStock(prod, rec, vend > 0 ? redondear(c / vend) : 0);
    if (prod.loteFallado > 0 && --prod.loteFallado === 0) lotesTerminados.push(d.nombre.toLowerCase());
    brutas += ventas;
    costo += c;
    reembolsos += redondear(dev * precioMedio);
    devueltas += dev;
    recuperado += costoRec;
    pedidasTotal += pedidas;
    prod.pedidas = pedidas;
    prod.vendidas = vend;
    prod.sinStock = prod.stock.unidades <= 0 && pedidas > 0.5 ? prod.sinStock + 1 : 0;
    // El ritmo "común": sin las épocas del año ni las ofertas.
    const neutro = pedidas / Math.max(0.2, estacionalidadProducto(e, d, sda) * estacionalidadAudiencia(e, sda) * (oferta ? 2.5 : 1));
    prod.ritmo = prod.ritmo <= 0 ? neutro : prod.ritmo * 0.88 + neutro * 0.12;
  });
  // Los pedidos que no se pudieron armar por falta de stock se pierden: el cliente compra otra cosa o en otro lado.
  const vendidasTotal = act.reduce((t, y) => t + y.vendidas, 0);
  const cumplido = pedidasTotal > 0.5 ? Math.min(1, vendidasTotal / pedidasTotal) : 1;
  if (cumplido < 1) {
    pedidosNuevos = Math.round(pedidosNuevos * cumplido);
    recompras = Math.round(recompras * cumplido);
    pedidosSus = Math.round(pedidosSus * cumplido);
    pedidosMp = Math.round(pedidosMp * cumplido);
    pedidos = pedidosNuevos + recompras + pedidosSus + pedidosMp;
  }
  const neto = Math.max(0, brutas - reembolsos);
  const netoMp = redondear(neto * frMp);
  const netoTienda = neto - netoMp;
  if (netoTienda > 0) vender(p, e, netoTienda, 'Ventas de la tienda online (menos devoluciones)', { comision: comisionPagos(e) });
  if (netoMp > 0) vender(p, e, netoMp, 'Ventas en el marketplace (menos devoluciones)', { comision: D.marketplace.comision, plazoSemanas: 2, origen: 'marketplace' });
  if (costo > 0) mover(e.libro, p.semana, 'Costo de los productos vendidos', 'costoVentas', 'inventario', costo);
  if (recuperado > 0) mover(e.libro, p.semana, 'Productos devueltos que vuelven al stock', 'inventario', 'costoVentas', recuperado);

  // 9) Envíos, empaque y armado (los del marketplace los manda el marketplace, con su cargo).
  const pedidosTienda = pedidos - pedidosMp;
  const envio = envioLocal(p, e);
  // Las suscripciones viajan siempre gratis; el resto, según quién paga el envío.
  const pagaEnvio = (pedidosNuevos + recompras) * D.envio[o.envio].pagaEmpresa + pedidosSus;
  const armado = propia ? D.logistica.propiaPedidoUSD : D.logistica.tercerizadaPedidoUSD;
  const unidadesStock = o.productos.reduce((t, y) => t + y.stock.unidades, 0);
  const guarda = propia ? 0 : unidadesStock * D.logistica.tercerizadaUnidadMesUSD * MESES_POR_SEMANA;
  const envios = redondear(Math.max(0, pagaEnvio) * envio + desdeUSD(p, e.pais, (D.logistica.empaqueUSD + armado * (1 - bonusCargo(e, 'operaciones') * 0.1)) * pedidosTienda + guarda, 'servicios'));
  if (envios > 0) gastar(p, e, 'costoVentas', envios, `Envíos, empaque y armado de pedidos (${formatoNumero(pedidosTienda)} pedidos)`, { iva: true, plazoSemanas: 2 });
  const cargoMp = redondear(desdeUSD(p, e.pais, D.marketplace.cargoPedidoUSD, 'servicios') * pedidosMp);
  if (cargoMp > 0) gastar(p, e, 'costoVentas', cargoMp, `Cargo del marketplace por envío (${formatoNumero(pedidosMp)} pedidos)`, { iva: true, plazoSemanas: 2 });
  const pedidosDevueltos = items > 0 ? devueltas / items : 0;
  const envioDev = o.devoluciones === 'estricta' ? 0 : redondear(pedidosDevueltos * (1 - frMp) * envio);
  if (envioDev > 0) gastar(p, e, 'costoVentas', envioDev, 'Envíos de las devoluciones', { iva: true, plazoSemanas: 2 });
  if (o.logistica === 'propia') gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, D.logistica.propiaAlquilerUSD, 'alquileres') * MESES_POR_SEMANA), 'Alquiler del depósito', { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.plataformaMensualUSD + (o.email ? costoEmailUSD(o) : 0), 'servicios') * MESES_POR_SEMANA), `Tienda online y apps${o.email ? ', emails de reposición' : ''}`, { iva: true });

  // 10) Atención, depósito y cuánto tarda en llegar un pedido.
  const tickets = pedidosTienda * D.ticketsPorPedido + pedidosDevueltos;
  const fa = areaDelFundador(p, e);
  const capAtencion = capacidadArea(p, e, 'atencion').valor * D.ticketsPorPersonaSemana;
  const atencion = tickets > 0 ? Math.min(1, capAtencion / tickets) : 1;
  const capDeposito = capacidadArea(p, e, 'deposito', bonusCargo(e, 'operaciones')).valor * D.logistica.pedidosPorPersonaSemana;
  const carga = propia ? pedidosTienda / Math.max(1, capDeposito) : 0;
  const demora = Math.max(1.5, (propia ? 2 + Math.max(0, carga - 1) * 8 : 3) + (ef.huelga > 0 ? 6 : 0) - bonusCargo(e, 'operaciones') * 0.5);
  // El equipo se calcula solo con los pedidos (la persona que hace el fundador se descuenta).
  const ritmoPedidos = Math.max(pedidosTienda, o.semana.pedidosNuevos + o.semana.recompras + o.semana.pedidosSuscripcion);
  const menos = (id: string) => (fa?.area === id ? 1 : 0);
  area(e, 'atencion').objetivo = Math.max(0, Math.ceil((ritmoPedidos * D.ticketsPorPedido * 1.2) / D.ticketsPorPersonaSemana - menos('atencion') - 0.2));
  area(e, 'contenido').objetivo = Math.max(0, Math.ceil(necesitaContenido - menos('contenido') - 0.25));
  area(e, 'deposito').objetivo = o.logistica === 'propia' ? Math.max(1, Math.ceil((ritmoPedidos * 1.15) / D.logistica.pedidosPorPersonaSemana)) : 0;
  area(e, 'administracion').objetivo = ritmoPedidos > 1500 ? Math.ceil(ritmoPedidos / 3000) : 0;

  // 11) Reseñas de cada producto.
  for (const prod of act) {
    if (prod.vendidas <= 0) continue;
    const rel = prod.precio / Math.max(1, precioReferencia(p, e, prod.id));
    const nota = limitar(4.3 + (cal - 55) / 35 - 0.15 * Math.max(0, demora - 3) - (1 - atencion) * 1.2 - (prod.loteFallado > 0 ? 1.2 : 0) - Math.max(0, rel - 1.3) * 0.8, 1, 5);
    const nuevas = Math.max(1, Math.round(prod.vendidas * 0.02));
    const peso = Math.min(prod.resenas.cantidad, 400);
    prod.resenas.promedio = (prod.resenas.promedio * peso + nota * nuevas) / (peso + nuevas);
    prod.resenas.cantidad += nuevas;
  }

  // 12) Clientes: los nuevos entran a la lista (o se suscriben); los que no compran hace mucho se olvidan.
  const nuevosSus = o.suscripcion.activa ? pedidosNuevos * Math.min(0.5, D.suscripcion.baseAdhesion + D.suscripcion.porDescuento * o.suscripcion.descuento) : 0;
  const bajaSus = 1 - Math.pow(1 - D.suscripcion.bajaMensual, MESES_POR_SEMANA) * (dispo < 0.5 ? 0.98 : 1);
  o.suscriptores = Math.max(0, o.suscriptores * (1 - bajaSus) + nuevosSus);
  o.clientes = Math.max(0, o.clientes * (1 - D.olvidoClientesSemanal) + pedidosNuevos - nuevosSus);
  o.totalClientes += pedidosNuevos;

  // 13) Lo que se vence: más de un año de stock de un producto se empieza a vencer.
  for (const prod of o.productos) {
    const anio = esperadas(e, prod, p.semana, 52);
    const exceso = prod.stock.unidades - Math.max(anio, prod.estado === 'activo' ? 500 : 0);
    if (exceso > 50) {
      const u = Math.max(1, Math.round(exceso * 0.01));
      const c = sacarStock(prod, u);
      if (c > 0) mover(e.libro, p.semana, `Vencidos: ${formatoNumero(u)} ${datosProducto(prod.id).nombre.toLowerCase()}`, 'otrosGastos', 'inventario', c);
    }
  }

  // 14) El encargado de stock le pide al laboratorio antes de quedarse sin nada.
  if (o.compras.auto) {
    for (const prod of act) {
      if (o.pedidos.some((y) => y.productoId === prod.id && y.semanaLlegada - p.semana > D.laboratorio[o.laboratorio].semanas - 2)) continue;
      const sug = sugerenciaLote(p, e, prod);
      if (sug.unidades <= 0) continue;
      const lab = D.laboratorio[o.laboratorio];
      const cu = costoUnidad(p, e, prod.id, o.laboratorio);
      const disponible = disponibleParaStock(p, e);
      let u = sug.unidades;
      if (u * cu > disponible) u = Math.floor(disponible / Math.max(1, cu));
      if (u < lab.minimo || u * cu * lab.adelanto > Math.max(0, e.libro.saldos.caja - gastoMensual(e) * 0.5)) {
        if (!prod.avisoCaja && (prod.stock.unidades <= 0 || sug.urgente)) {
          prod.avisoCaja = true;
          sucesos.push({ tipo: 'alerta', titulo: `No alcanza la caja para un lote de ${datosProducto(prod.id).nombre.toLowerCase()}`, texto: `El laboratorio pide un mínimo de ${formatoNumero(lab.minimo)} unidades y ${formatoPorcentaje(lab.adelanto, 0)} por adelantado (${formatoMoneda(redondear(lab.minimo * cu * lab.adelanto), moneda)}). Sin lote nuevo, te vas a quedar sin stock: bajá anuncios, conseguí plata o pausá el producto.`, frena: true });
        }
        continue;
      }
      pedir(p, e, o, prod.id, u, o.laboratorio, true);
    }
  }

  // 15) La marca: anuncios, influencers y gente que recomienda.
  alcanceMarca += ((pedidosNuevos + recompras) * 0.01) / Math.max(1, audiencia);
  actualizarConocimiento(e, alcanceMarca, 0.012);

  // Lo de la semana.
  s.visitasPagas = pagas;
  s.visitasOrganicas = organicas;
  s.visitasMarketplace = visitasMp;
  s.conversion = conv;
  s.pedidosNuevos = pedidosNuevos;
  s.recompras = recompras;
  s.pedidosSuscripcion = pedidosSus;
  s.pedidosMarketplace = pedidosMp;
  s.unidades = act.reduce((t, y) => t + y.vendidas, 0);
  s.pedidas = pedidasTotal;
  s.ventas = brutas;
  s.devoluciones = reembolsos;
  s.unidadesDevueltas = devueltas;
  s.envios = envios + cargoMp + envioDev;
  s.costo = costo - recuperado;
  s.demora = demora;
  s.atencion = atencion;
  o.semana = s;
  const m = o.mesActual;
  m.ventas += neto;
  m.costo += costo - recuperado;
  m.envios += envios + cargoMp + envioDev;
  m.devoluciones += reembolsos;
  m.comisiones += redondear(netoTienda * comisionPagos(e) + netoMp * D.marketplace.comision);
  m.pedidos += pedidos;
  m.pedidosNuevos += pedidosNuevos;
  m.recompras += recompras + pedidosSus;
  m.unidades += s.unidades;
  m.visitas += pagas + organicas + visitasMp;
  m.marketplace += pedidosMp;
  if (lotesTerminados.length > 0) {
    sucesos.push({ tipo: 'empresa', titulo: 'Se terminó el lote fallado', texto: `Ya no quedan unidades del lote con problemas (${lotesTerminados.join(', ')}): las devoluciones vuelven a lo normal.`, frena: false });
  }
  return sucesos;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const ep = p.mundo.paises[e.pais];
  o.mesActual.anuncios = e.libro.mes.movimientos.marketing ?? 0;
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.mesActual = mesVacio();
  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + ep.inflacionAnual, 1 / 12);
    for (const prod of o.productos) prod.precio = redondear(prod.precio * inf);
  }
  const m = e.mercados[0];
  const haceUnAnio = m.participacion;
  const act = activos(o);
  const ref = act.length > 0 ? act.reduce((s, x) => s + x.precio / Math.max(1, precioReferencia(p, e, x.id)), 0) / act.length : 1;
  // Participación: tus pedidos frente a los de las marcas de la competencia (estimados por su atractivo).
  const elasticidad = D.elasticidad[e.segmento];
  const atrUs = atractivo({ calidad: calidadMarca(p, e).valor, precioRelativo: ref, conocimiento: e.marketing.conocimiento }, elasticidad);
  let atrComp = 0;
  for (const c of competidoresActivos(m)) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
  m.participacion = act.length > 0 && e.primeraVenta !== null ? atrUs / Math.max(1e-9, atrUs + atrComp) : 0;
  return mesCompetidores(p, m, {
    precioRelativo: ref,
    calidad: calidadMarca(p, e).valor,
    participacion: m.participacion,
    participacionHaceUnAnio: haceUnAnio,
    ventasSemanaUSDReferencia: datosProducto('crema').precioUSD * 300,
  }, az, D.nombresCompetidores, D.calidadCompetidores, 0, e.pais === 'US' ? 2_000_000 : 300_000);
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, _az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const prod = typeof a.productoId === 'string' ? o.productos.find((x) => x.id === a.productoId) : undefined;
  switch (a.tipo) {
    case 'precio': {
      if (!prod) return { ok: false, mensaje: 'Producto desconocido.' };
      const v = num('precio');
      if (!(v > 0)) return { ok: false, mensaje: 'Precio inválido.' };
      prod.precio = redondear(v);
      return { ok: true, mensaje: `${datosProducto(prod.id).nombre}: ${formatoMoneda(prod.precio, moneda)}.` };
    }
    case 'desarrollar': {
      if (!prod) return { ok: false, mensaje: 'Producto desconocido.' };
      if (prod.estado !== 'pausado') return { ok: false, mensaje: 'Ese producto ya está en el catálogo o en desarrollo.' };
      if (desarrollado(prod)) {
        prod.estado = 'activo';
        return { ok: true, mensaje: `${datosProducto(prod.id).nombre} vuelve al catálogo.${prod.stock.unidades <= 0 ? ' Hace falta pedir un lote al laboratorio.' : ''}` };
      }
      const costo = costoDesarrollo(p, e, prod.id);
      if (e.libro.saldos.caja < costo * (1 + PAISES[e.pais].impuestos.iva)) return { ok: false, mensaje: `Desarrollar la fórmula, registrarla y fotografiarla cuesta ${formatoMoneda(costo, moneda)}. No alcanza la caja.` };
      gastar(p, e, 'gastosGenerales', costo, `Desarrollo y registro: ${datosProducto(prod.id).nombre.toLowerCase()}`, { iva: true });
      prod.estado = 'desarrollo';
      prod.semanasDesarrollo = semanasDesarrollo(e, prod.id);
      return { ok: true, mensaje: `El laboratorio empieza a desarrollar ${datosProducto(prod.id).nombre.toLowerCase()}: listo en ${prod.semanasDesarrollo} semanas (con el registro).` };
    }
    case 'pausar': {
      if (!prod || prod.estado !== 'activo') return { ok: false, mensaje: 'Ese producto no está a la venta.' };
      if (activos(o).length <= 1) return { ok: false, mensaje: 'Es el único producto de la tienda: no se puede sacar.' };
      prod.estado = 'pausado';
      return { ok: true, mensaje: `${datosProducto(prod.id).nombre} sale del catálogo. El stock que queda espera en el depósito (y se puede vencer).` };
    }
    case 'pedir': {
      if (!prod || prod.estado !== 'activo') return { ok: false, mensaje: 'Solo se fabrican productos que están en el catálogo.' };
      const u = Math.round(num('unidades'));
      const lab = D.laboratorio[o.laboratorio];
      if (!(u >= lab.minimo)) return { ok: false, mensaje: `El laboratorio ${o.laboratorio === 'local' ? 'del país' : 'de afuera'} fabrica como mínimo ${formatoNumero(lab.minimo)} unidades por lote.` };
      if (u > 200_000) return { ok: false, mensaje: 'El laboratorio no puede fabricar tanto de una vez.' };
      const adelanto = redondear(u * costoUnidad(p, e, prod.id, o.laboratorio) * lab.adelanto * (1 + PAISES[e.pais].impuestos.iva));
      if (adelanto > e.libro.saldos.caja) return { ok: false, mensaje: `El laboratorio pide ${formatoMoneda(adelanto, moneda)} por adelantado (${formatoPorcentaje(lab.adelanto, 0)} más IVA) y la caja no alcanza.` };
      const ped = pedir(p, e, o, prod.id, u, o.laboratorio);
      return ped ? { ok: true, mensaje: `Encargaste ${formatoNumero(u)} unidades; llegan en ${lab.semanas} semanas. Pagaste ${formatoMoneda(ped.adelanto, moneda)} de adelanto.` } : { ok: false, mensaje: 'Cantidad inválida.' };
    }
    case 'laboratorio': {
      if (a.valor !== 'local' && a.valor !== 'exterior') return { ok: false, mensaje: 'Opción inválida.' };
      o.laboratorio = a.valor;
      const lab = D.laboratorio[o.laboratorio];
      return { ok: true, mensaje: o.laboratorio === 'exterior' ? `Los próximos lotes se fabrican afuera: más baratos, pero tardan ${lab.semanas} semanas, el mínimo es de ${formatoNumero(lab.minimo)} unidades y se pagan al dólar del día.` : `Los próximos lotes se fabrican en el país: más caros, pero llegan en ${lab.semanas} semanas y el mínimo es más chico.` };
    }
    case 'envio': {
      if (a.valor !== 'cliente' && a.valor !== 'desde' && a.valor !== 'gratis') return { ok: false, mensaje: 'Opción inválida.' };
      o.envio = a.valor;
      return { ok: true, mensaje: a.valor === 'cliente' ? 'El envío lo paga el cliente: menos gente termina la compra.' : a.valor === 'gratis' ? 'Envío siempre gratis: compra más gente, y cada envío lo pagás vos.' : 'Envío gratis desde un monto: la gente suma un producto más para no pagarlo.' };
    }
    case 'devoluciones': {
      if (a.valor !== 'estricta' && a.valor !== 'normal' && a.valor !== 'generosa') return { ok: false, mensaje: 'Opción inválida.' };
      o.devoluciones = a.valor;
      return { ok: true, mensaje: a.valor === 'generosa' ? 'Devolución sin preguntas: compra más gente, y devuelve más.' : a.valor === 'estricta' ? 'Solo se devuelve lo cerrado y el cliente paga el envío: se devuelve menos, pero compra menos gente.' : 'Política normal de devoluciones.' };
    }
    case 'logistica': {
      if (a.valor === 'tercerizada') {
        if (o.logistica === 'tercerizada') return { ok: false, mensaje: 'Ya usás un depósito tercerizado.' };
        o.logistica = 'tercerizada';
        o.semanasInstalacion = 0;
        return { ok: true, mensaje: 'Los pedidos vuelven a un depósito tercerizado: sin alquiler ni gente propia, pero cada pedido cuesta más.' };
      }
      if (a.valor === 'propia') {
        if (o.logistica === 'propia') return { ok: false, mensaje: 'Ya tenés depósito propio.' };
        const inst = redondear(desdeUSD(p, e.pais, D.logistica.propiaInstalacionUSD, 'obras'));
        if (e.libro.saldos.caja < inst * (1 + PAISES[e.pais].impuestos.iva)) return { ok: false, mensaje: `Instalar el depósito (estanterías, mesa de empaque, sistema) cuesta ${formatoMoneda(inst, moneda)}. No alcanza la caja.` };
        comprarBien(p, e, 'Depósito: estanterías, mesa de empaque y sistema', inst, 60, { iva: true });
        o.logistica = 'propia';
        o.semanasInstalacion = D.logistica.semanasInstalacion;
        return { ok: true, mensaje: `Se instala el depósito propio: en ${D.logistica.semanasInstalacion} semanas empieza a armar los pedidos.` };
      }
      return { ok: false, mensaje: 'Opción inválida.' };
    }
    case 'marketplace': {
      o.marketplace = a.activo === true;
      return { ok: true, mensaje: o.marketplace ? `Tus productos también están en el marketplace: más gente te encuentra, pero se queda ${formatoPorcentaje(D.marketplace.comision, 0)} y esos clientes no son tuyos (no reciben tus emails).` : 'Saliste del marketplace.' };
    }
    case 'email': {
      o.email = a.activo === true;
      return { ok: true, mensaje: o.email ? 'Emails de reposición: a cada cliente le llega un aviso cuando se le está por terminar el producto.' : 'Sin emails: los clientes vuelven solos (o no).' };
    }
    case 'suscripcion': {
      if (typeof a.activa === 'boolean') o.suscripcion.activa = a.activa;
      if (Number.isFinite(num('descuento'))) o.suscripcion.descuento = limitar(num('descuento'), 0, 0.3);
      return { ok: true, mensaje: o.suscripcion.activa ? `Suscripción con ${formatoPorcentaje(o.suscripcion.descuento, 0)} de descuento y envío gratis: el producto llega solo cada vez que se termina.` : 'Sin suscripción nueva (los suscriptos que ya están siguen).' };
    }
    case 'ofertas': {
      if (!Number.isFinite(num('descuento'))) return { ok: false, mensaje: 'Descuento inválido.' };
      o.descuentoOfertas = limitar(num('descuento'), 0, 0.5);
      return { ok: true, mensaje: `Descuento en las fechas de ofertas: ${formatoPorcentaje(o.descuentoOfertas, 0)}.` };
    }
    case 'compras': {
      if (typeof a.auto === 'boolean') o.compras.auto = a.auto;
      if (Number.isFinite(num('cobertura'))) o.compras.cobertura = Math.round(limitar(num('cobertura'), 4, 26));
      return { ok: true, mensaje: o.compras.auto ? `El encargado de stock pide para ${o.compras.cobertura} semanas de ventas, además de lo que tarda el laboratorio.` : 'Los lotes los pedís vos.' };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = o.meses.slice(-3);
  const ventas = ult.reduce((s, m) => s + m.ventas, 0);
  const costo = ult.reduce((s, m) => s + m.costo, 0);
  const envios = ult.reduce((s, m) => s + m.envios, 0);
  const devol = ult.reduce((s, m) => s + m.devoluciones, 0);
  const comis = ult.reduce((s, m) => s + m.comisiones, 0);
  const anuncios = ult.reduce((s, m) => s + m.anuncios, 0);
  const pedidos = ult.reduce((s, m) => s + m.pedidos, 0);
  const nuevos = ult.reduce((s, m) => s + m.pedidosNuevos, 0);
  const vuelven = ult.reduce((s, m) => s + m.recompras, 0);
  const visitas = ult.reduce((s, m) => s + m.visitas, 0);
  const s = o.semana;
  const cac = nuevos > 0 ? redondear(anuncios / nuevos) : 0;
  const ticket = pedidos > 0 ? redondear((ventas + devol) / pedidos) : 0;
  const contribucion = pedidos > 0 ? redondear((ventas - costo - envios - comis) / pedidos) : 0;
  const roas = anuncios > 0 ? ventas / anuncios : 0;
  const stockU = o.productos.reduce((t, x) => t + x.stock.unidades, 0);
  const stockV = o.productos.reduce((t, x) => t + x.stock.valor, 0);
  const ritmo = Math.max(1, activos(o).reduce((t, x) => t + x.ritmo, 0));
  const conv = visitas > 0 ? (pedidos - ult.reduce((t, m) => t + m.recompras + m.marketplace, 0)) / visitas : 0;
  const tasaDev = ventas + devol > 0 ? devol / (ventas + devol) : 0;
  const vuelvenFr = pedidos > 0 ? vuelven / pedidos : 0;
  const repeticiones = D.olvidoClientesSemanal > 0 ? (D.recompra * (o.email ? D.email.recompra : 1)) / 8 / D.olvidoClientesSemanal : 0;
  return [
    metrica('cac', 'Costo por cliente nuevo (CAC)', cac, 'dinero', [
      `Anuncios de los últimos 3 meses ${formatoMoneda(anuncios, moneda)} ÷ ${formatoNumero(nuevos)} clientes nuevos`,
      `Lo que deja un pedido (contribución): ${formatoMoneda(contribucion, moneda)}. Un cliente vuelve a comprar, en promedio, unas ${formatoNumero(repeticiones, 1)} veces más.`,
      'Si un cliente nuevo cuesta más de lo que deja con todas sus compras, crecer con anuncios hace perder plata.',
    ], { moneda, termino: 'cac', tono: cac > 0 && contribucion > 0 && cac > contribucion * (1 + repeticiones) ? 'alerta' : cac > 0 ? 'neutro' : 'neutro', ...(cac <= 0 ? { textoValor: '—' } : {}) }),
    metrica('conversion', 'Conversión (visitas que compran)', conv, 'porcentaje', [
      `${formatoNumero(nuevos)} pedidos de clientes nuevos de ${formatoNumero(visitas)} visitas (3 meses)`,
      `Última semana: ${formatoNumero(s.visitasPagas)} visitas por anuncios, ${formatoNumero(s.visitasOrganicas)} solas${o.marketplace ? ` y ${formatoNumero(s.visitasMarketplace)} en el marketplace` : ''}`,
      'Sube con buen precio, buenas reseñas, envío gratis y stock de lo que la gente busca. Lo normal: 2% a 3%.',
    ], { termino: 'conversion', decimales: 1, ...(visitas <= 0 ? { textoValor: '—' } : {}) }),
    metrica('ticket', 'Valor del pedido', ticket, 'dinero', [`${formatoNumero(pedidos)} pedidos en 3 meses por ${formatoMoneda(ventas + devol, moneda)} antes de devoluciones`, 'Sube con más productos en el catálogo (la gente suma uno más) y con envío gratis desde un monto.'], { moneda, termino: 'ticket', ...(pedidos <= 0 ? { textoValor: '—' } : {}) }),
    metrica('contribucion', 'Lo que deja cada pedido', contribucion, 'dinero', [
      `Ventas ${formatoMoneda(ventas, moneda)} − productos ${formatoMoneda(costo, moneda)} − envíos y armado ${formatoMoneda(envios, moneda)} − comisiones ${formatoMoneda(comis, moneda)}, ÷ ${formatoNumero(pedidos)} pedidos`,
      'Antes de anuncios, sueldos y alquiler. Con esto se pagan los anuncios que trajeron al cliente.',
    ], { moneda, termino: 'contribucion', tono: pedidos > 0 && contribucion <= 0 ? 'alerta' : 'neutro', ...(pedidos <= 0 ? { textoValor: '—' } : {}) }),
    metrica('recompra', 'Pedidos de clientes que vuelven', vuelvenFr, 'porcentaje', [
      `${formatoNumero(vuelven)} de ${formatoNumero(pedidos)} pedidos (3 meses), contando suscripciones`,
      `Clientes que pueden volver: ${formatoNumero(o.clientes)}${o.suscriptores >= 1 ? `; suscriptos: ${formatoNumero(o.suscriptores)}` : ''}`,
      `Vuelven más con buenos productos, buenas reseñas${o.email ? ' y los emails de reposición (los tenés)' : ' y emails de reposición (no los tenés)'}.`,
    ], { termino: 'recompra', decimales: 0, tono: pedidos > 0 && vuelvenFr > 0.35 ? 'bien' : 'neutro', ...(pedidos <= 0 ? { textoValor: '—' } : {}) }),
    metrica('devoluciones', 'Devoluciones', tasaDev, 'porcentaje', [
      `${formatoMoneda(devol, moneda)} devueltos de ${formatoMoneda(ventas + devol, moneda)} vendidos (3 meses)`,
      `Política: ${o.devoluciones === 'generosa' ? 'sin preguntas' : o.devoluciones === 'estricta' ? 'estricta (solo cerrado, envío a cargo del cliente)' : 'normal'}. De lo devuelto, solo ${formatoPorcentaje(D.recuperoDevolucion, 0)} se puede volver a vender.`,
    ], { termino: 'devoluciones', decimales: 1, tono: tasaDev > 0.12 ? 'alerta' : 'neutro', ...(pedidos <= 0 ? { textoValor: '—' } : {}) }),
    metrica('roas', 'Retorno de los anuncios (ROAS)', roas, 'numero', [`Ventas ${formatoMoneda(ventas, moneda)} ÷ anuncios ${formatoMoneda(anuncios, moneda)} (3 meses)`, 'Cuántos pesos vendés por cada peso de anuncios, contando a los que vuelven solos. Con menos de 2 o 3, los anuncios casi no se pagan.'], { termino: 'roas', decimales: 1, ...(anuncios <= 0 ? { textoValor: '—' } : {}) }),
    metrica('stockSemanas', 'Semanas de stock', stockU / ritmo, 'numero', [
      `${formatoNumero(stockU)} unidades en el depósito (${formatoMoneda(stockV, moneda)} a costo)`,
      ...o.pedidos.map((x) => `En camino: ${formatoNumero(x.unidades)} ${datosProducto(x.productoId).nombre.toLowerCase()}, llegan en ${Math.max(0, x.semanaLlegada - p.semana)} semanas`),
      'Pocas semanas: te podés quedar sin lo que más se vende. Muchas: plata atrapada y productos que se vencen.',
    ], { termino: 'diasStock', decimales: 0, tono: activos(o).some((x) => x.sinStock > 0) ? 'alerta' : 'neutro' }),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const ventas = ult.length > 0 ? redondear((er.ventas * 12) / ult.length) : 0;
  const margen = er.ventas > 0 ? er.ebitda / er.ventas : 0;
  const a = sumarMovimientos(e.historial.slice(-6));
  const b = sumarMovimientos(e.historial.slice(-12, -6));
  const va = estadoResultados(a).ventas;
  const vb = estadoResultados(b).ventas;
  const crec = vb > 0 ? limitar(va / vb - 1, -0.5, 2) : 0;
  const vuelven = o.meses.slice(-6).reduce((s, m) => s + m.recompras, 0) / Math.max(1, o.meses.slice(-6).reduce((s, m) => s + m.pedidos, 0));
  const mult = limitar(0.5 + 1.6 * Math.max(0, crec) + 5 * Math.max(0, margen) + 0.8 * vuelven, 0.3, 3);
  const ajuste = p.mundo.paises[e.pais].humorInversor * (e.pais === 'AR' ? 0.75 : 1);
  const porVentas = redondear(Math.max(0, ventas) * mult * ajuste);
  const pasos = [
    `Ventas de los últimos 12 meses (llevadas a un año): ${formatoMoneda(ventas, moneda)}`,
    `Múltiplo: ${formatoNumero(mult, 2)} veces las ventas (0,5 de base + crecimiento de ${formatoPorcentaje(crec, 0)} en medio año + margen de ${formatoPorcentaje(margen, 0)} + ${formatoPorcentaje(vuelven, 0)} de pedidos de clientes que vuelven)`,
    `× humor de los inversores${e.pais === 'AR' ? ' y riesgo país' : ''} (${formatoNumero(ajuste, 2)})`,
    `Por ventas: ${formatoMoneda(porVentas, moneda)}`,
  ];
  const stock = o.productos.reduce((s, x) => s + x.stock.valor, 0) + o.pedidos.reduce((s, x) => s + x.adelanto, 0);
  const activosNetos = Math.max(0, redondear(valorLibrosBienes(e) * 0.2 + stock * 0.5) + e.libro.saldos.caja - -e.libro.saldos.deudaBancaria - -e.libro.saldos.cuentasPorPagar);
  pasos.push(`Piso por activos (stock a mitad de su costo, más caja, menos deudas y proveedores): ${formatoMoneda(activosNetos, moneda)}`);
  const valor = Math.max(porVentas, activosNetos);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(_p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const s = o.semana;
  const pedidos = s.pedidosNuevos + s.recompras + s.pedidosSuscripcion + s.pedidosMarketplace;
  const etapa = e.primeraVenta === null ? 0 : pedidos >= 3000 ? 4 : pedidos >= 800 ? 3 : pedidos >= 150 || o.logistica === 'propia' ? 2 : 1;
  const lugares = ['Esperando el primer lote', 'Una marca que vende por internet', 'Un depósito que despacha todos los días', 'Una marca conocida', 'Una marca con miles de pedidos por semana'];
  const stockU = o.productos.reduce((t, x) => t + x.stock.unidades, 0);
  const ocupacion = Math.min(1, pedidos / 600);
  return {
    familia: 'online',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'empaque', cantidad: Math.max(1, Math.min(8, personas(area(e, 'deposito')) + Math.round(pedidos / 400))), ocupacion },
      { rol: 'atencion', cantidad: Math.max(0, Math.min(6, personas(area(e, 'atencion')))), ocupacion: s.atencion < 1 ? 1 : 0.5 },
      { rol: 'contenido', cantidad: Math.max(0, Math.min(4, personas(area(e, 'contenido')))), ocupacion: 0.6 },
    ],
    vehiculos: pedidos > 0 ? Math.min(3, 1 + Math.floor(pedidos / 1000)) : 0,
    vehiculosAfuera: o.efectos.huelga > 0 ? 0 : pedidos > 0 ? 1 : 0,
    actividad: ocupacion,
    luces: true,
    temporada: s.oferta ? 'alta' : 'normal',
    alerta: o.efectos.huelga > 0 ? 'huelga' : activos(o).some((x) => x.sinStock > 0) ? 'faltaProducto' : s.oferta ? 'ofertas' : null,
    tablero: [
      { etiqueta: 'Pedidos/semana', valor: formatoNumero(pedidos) },
      { etiqueta: 'Stock', valor: formatoNumero(stockU) },
    ],
    extras: { cajas: Math.min(1, stockU / 20_000), ofertas: s.oferta ? 1 : 0, propia: o.logistica === 'propia' ? 1 : 0, productos: activos(o).length },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  return {
    pedidos: m.pedidos,
    clientes: Math.round(o.clientes + o.suscriptores),
    suscriptores: Math.round(o.suscriptores),
    ventasUSD: aUSD(p, e.pais, m.ventas),
    margen: m.ventas > 0 ? 1 - m.costo / m.ventas : 0,
    devoluciones: m.ventas + m.devoluciones > 0 ? m.devoluciones / (m.ventas + m.devoluciones) : 0,
    cacUSD: m.pedidosNuevos > 0 ? aUSD(p, e.pais, m.anuncios) / m.pedidosNuevos : 0,
    anunciosUSD: aUSD(p, e.pais, m.anuncios),
    productos: activos(o).length,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const s = o.semana;
  const pedidosTienda = s.pedidosNuevos + s.recompras + s.pedidosSuscripcion;
  const tickets = pedidosTienda * D.ticketsPorPedido + s.unidadesDevueltas;
  const capAt = capacidadArea(p, e, 'atencion').valor * D.ticketsPorPersonaSemana;
  const nec = aUSD(p, e.pais, presupuestoMensualTotal(e)) / D.anunciosPorCreadorUSD;
  const capCont = capacidadArea(p, e, 'contenido').valor;
  const capDep = capacidadArea(p, e, 'deposito').valor * D.logistica.pedidosPorPersonaSemana;
  return {
    atencion: capAt > 0 ? tickets / capAt : tickets > 0 ? 2 : 0,
    contenido: capCont > 0 ? nec / capCont : nec > 0.05 ? 2 : 0,
    deposito: o.logistica === 'propia' ? (capDep > 0 ? pedidosTienda / capDep : pedidosTienda > 0 ? 2 : 0) : 0,
    administracion: 0.8,
  };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const act = activos(o);
  const s = o.semana;
  return {
    vendiendo: e.primeraVenta !== null && act.some((x) => x.stock.unidades > 0) ? 1 : 0,
    anunciosUSD: aUSD(p, e.pais, presupuestoMensualTotal(e)),
    exterior: o.pedidos.some((x) => x.origen === 'exterior') ? 1 : 0,
    labExterior: o.laboratorio === 'exterior' ? 1 : 0,
    pedidosSemana: s.pedidosNuevos + s.recompras + s.pedidosSuscripcion + s.pedidosMarketplace,
    stockUSD: aUSD(p, e.pais, o.productos.reduce((t, x) => t + x.stock.valor, 0)),
    marketplace: o.marketplace ? 1 : 0,
    resenas: act.length > 0 ? act.reduce((t, x) => t + x.resenas.promedio, 0) / act.length : 0,
    modas: 1,
    cicloNegativoMult: 1 + Math.max(0, -p.mundo.paises[e.pais].ciclo) * 3,
  };
}

/** El producto que más se vende (al que le pasan las cosas buenas y malas). */
function estrella(o: EstadoOnline): ProductoOnline | undefined {
  return activos(o).sort((a, b) => b.ritmo - a.ritmo)[0];
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, _az: EstadoAzar): string | null {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ef = o.efectos;
  switch (efecto) {
    case 'costoAnuncios':
      ef.costoAnuncios = 1 + valor;
      ef.semanasCostoAnuncios = 26;
      return null;
    case 'medicion':
      ef.medicion = limitar(1 + valor, 0.4, 1);
      return null;
    case 'viral': {
      const x = estrella(o);
      if (!x) return null;
      ef.viral = Math.round(valor);
      ef.viralProducto = x.id;
      return `El que se volvió viral: ${datosProducto(x.id).nombre.toLowerCase()} (te quedan ${formatoNumero(x.stock.unidades)} unidades).`;
    }
    case 'demoraImportacion': {
      const ext = o.pedidos.filter((x) => x.origen === 'exterior');
      for (const x of ext) x.semanaLlegada += Math.round(valor);
      return ext.length > 0 ? `Los lotes de afuera llegan ${Math.round(valor)} semanas más tarde.` : null;
    }
    case 'copia':
      ef.copia = Math.round(valor);
      return null;
    case 'huelga':
      ef.huelga = Math.round(valor);
      return null;
    case 'loteFallado': {
      const x = estrella(o);
      if (!x) return null;
      x.loteFallado = Math.round(valor);
      const u = Math.round(x.stock.unidades * 0.15);
      const c = sacarStock(x, u);
      if (c > 0) mover(e.libro, p.semana, `Lote fallado: ${formatoNumero(u)} unidades que se tiran`, 'otrosGastos', 'inventario', c);
      return `Afecta a ${datosProducto(x.id).nombre.toLowerCase()}: se tiraron ${formatoNumero(u)} unidades (${formatoMoneda(c, moneda)} a costo).`;
    }
    case 'recargoImportacion':
      ef.recargoImportacion = limitar(ef.recargoImportacion + valor, 0, 1);
      return null;
    case 'conocimiento':
      e.marketing.conocimiento = limitar(e.marketing.conocimiento + valor, 0.001, 0.95);
      return null;
    case 'resenas':
      for (const x of activos(o)) x.resenas.promedio = limitar(x.resenas.promedio + valor, 1, 5);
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
  for (const x of o.productos) {
    x.precio = r(x.precio);
    x.stock.valor = r(x.stock.valor);
  }
  for (const x of o.pedidos) {
    x.costoUnitario = r(x.costoUnitario);
    x.adelanto = r(x.adelanto);
  }
  const s = o.semana;
  s.ventas = r(s.ventas);
  s.devoluciones = r(s.devoluciones);
  s.envios = r(s.envios);
  s.costo = r(s.costo);
  for (const c of Object.values(s.canales)) {
    c.gasto = r(c.gasto);
    c.ultima = r(c.ultima);
  }
  for (const m of [...o.meses, o.mesActual]) {
    m.ventas = r(m.ventas);
    m.costo = r(m.costo);
    m.envios = r(m.envios);
    m.devoluciones = r(m.devoluciones);
    m.comisiones = r(m.comisiones);
    m.anuncios = r(m.anuncios);
  }
}

/** Para la previsión al fundar: sin anuncios, una marca nueva casi no vende; se cuentan desde que llega el primer lote. */
function publicidadArranque(p: EstadoPartida, e: Empresa): { presupuestos: Record<string, Centavos>; texto: string } {
  const total = redondear(desdeUSD(p, e.pais, D.publicidadArranqueUSD, 'servicios'));
  const hayStock = activos(op(e)).some((x) => x.stock.unidades > 0);
  const redes = redondear(total * 0.7);
  return {
    presupuestos: hayStock ? { redes, buscadores: total - redes } : {},
    texto: `unos ${formatoMoneda(total, monedaDe(e.pais))} por mes de anuncios desde que llega el primer lote, porque sin anuncios una marca nueva casi no vende`,
  };
}

export const FAMILIA_ONLINE: ModuloFamilia = {
  id: 'online',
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
};
