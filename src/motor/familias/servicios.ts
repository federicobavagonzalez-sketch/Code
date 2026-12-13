// Familia 8 · Consultoras y agencias (servicios profesionales): consultora de gestión, agencia de
// publicidad y software a medida. Se venden horas de gente: cada pedido pide una propuesta (que se
// prepara sin cobrar), el cliente decide, y el proyecto lo hacen juniors, seniors y gerentes en una
// mezcla propia de cada trabajo. Si falta un nivel, otro lo cubre: un senior haciendo planillas cobra
// tarifa de junior; un junior haciendo trabajo de senior rinde menos y baja la calidad.
// El margen depende de cuántas horas se facturan (la ocupación) y de no pasarse del presupuesto.

import type { ClienteServicio, CobroServicio, DatosRubroServicios, DatosTipoProyecto, NivelServicio } from '../../datos/tipos';
import { estadoResultados, registrar, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, ciudad, datosPais, desdeUSD, fechaDe, limitar, monedaDe, nombreEmpresaCliente, nuevoId, RUBROS, type TipoPrecio } from '../contexto';
import { elegirConPeso, entre, poisson, sucede, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, areaDelFundador, bonusCargo, capacidadArea, ejecutivo, indemnizacion, personas, sueldoArea, totalPersonas } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, gastar, vender } from '../empresa/finanzas';
import type { ClienteServicioEstado, Empresa, EstadoPartida, EstadoServicios, MesServicios, PropuestaServicio, ProyectoServicio, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

export const NIVELES: NivelServicio[] = ['junior', 'senior', 'gerente'];
export const AREA_NIVEL: Record<NivelServicio, string> = { junior: 'juniors', senior: 'seniors', gerente: 'gerentes' };
const SEMANAS_MES = 52 / 12;

export function datosServicios(e: Empresa): DatosRubroServicios {
  return RUBROS[e.rubro] as DatosRubroServicios;
}

function op(e: Empresa): EstadoServicios {
  if (e.operacion.tipo !== 'servicios') throw new Error('La empresa no es una consultora ni una agencia');
  return e.operacion;
}

export function tipoProyecto(e: Empresa, id: string): DatosTipoProyecto {
  const t = datosServicios(e).tiposProyecto.find((x) => x.id === id);
  if (!t) throw new Error(`Tipo de proyecto desconocido: ${id}`);
  return t;
}

function mesVacio(): MesServicios {
  return { ganadas: 0, perdidas: 0, vencidas: 0, ingresosPropios: 0, medios: 0, horasFacturables: 0, horasDisponibles: 0, horasPasadas: 0, terminados: 0, bajasCuentas: 0, gastoAdquisicion: 0 };
}

function horasVacias(): EstadoServicios['semana']['horas'] {
  return {
    junior: { disponibles: 0, pedidas: 0, facturables: 0, preparacion: 0 },
    senior: { disponibles: 0, pedidas: 0, facturables: 0, preparacion: 0 },
    gerente: { disponibles: 0, pedidas: 0, facturables: 0, preparacion: 0 },
  };
}

function semanaVacia(): EstadoServicios['semana'] {
  return { pedidos: 0, ganadas: 0, perdidas: 0, ingresos: 0, horas: horasVacias(), sustituidas: 0, calidad: 0, libresGerentes: 0 };
}

/** El software a medida sigue los precios del software; consultoras y agencias, los de los servicios. */
function tipoPrecio(e: Empresa): TipoPrecio {
  return e.rubro === 'aMedida' ? 'software' : 'servicios';
}

/** Desde la Argentina, los clientes del exterior pagan en dólares (exportación de servicios). */
function cobraEnDolares(e: Empresa, origen: ClienteServicio): boolean {
  return e.pais === 'AR' && origen === 'exterior';
}

function aniosDeJuego(p: EstadoPartida): number {
  return Math.max(0, p.semana / 52);
}

/** Cuánto trabajo de juniors ya puede hacer la IA en el mundo (crece con los años). */
export function iaDisponible(p: EstadoPartida, o: EstadoServicios): number {
  return limitar(0.1 + 0.02 * aniosDeJuego(p) + o.iaExtra, 0, 0.4);
}

/** Presión de la IA sobre los precios del mercado: lo que hacen los juniors se paga cada vez menos. */
function presionIA(p: EstadoPartida, o: EstadoServicios, n: NivelServicio): number {
  const ia = limitar(0.015 * aniosDeJuego(p) + o.iaExtra, 0, 0.4);
  return ia * (n === 'junior' ? 0.35 : n === 'senior' ? 0.12 : 0.04);
}

/** Horas reales por hora de avance: con IA los juniors (y un poco los seniors) hacen lo mismo en menos tiempo. */
function factorIA(o: EstadoServicios, n: NivelServicio): number {
  return n === 'junior' ? 1 - o.automatizacion : n === 'senior' ? 1 - o.automatizacion * 0.3 : 1;
}

/** Tarifa por hora de mercado de un nivel (moneda local; clientes del país, posicionamiento intermedio). */
export function tarifaReferencia(p: EstadoPartida, e: Empresa, n: NivelServicio): Centavos {
  const D = datosServicios(e);
  const o = op(e);
  return desdeUSD(p, e.pais, D.tarifaHoraUSD[n] * D.nivelPais[e.pais] * (1 - presionIA(p, o, n)), tipoPrecio(e));
}

/** Tarifa por hora que se paga afuera (dólares de hoy) por un programador desde la Argentina. */
export function tarifaReferenciaUSD(p: EstadoPartida, e: Empresa, n: NivelServicio): number {
  const D = datosServicios(e);
  const o = op(e);
  const base = D.tarifaExportacionUSD?.[n] ?? D.tarifaHoraUSD[n];
  return base * p.mundo.paises.US.indicePrecios * (1 - presionIA(p, o, n));
}

function semanasCobro(e: Empresa, origen: ClienteServicio): number {
  const D = datosServicios(e);
  // Un buen director de finanzas persigue las facturas.
  return Math.max(2, Math.round(D.semanasCobro[origen] * (1 - bonusCargo(e, 'finanzas') * 0.5)));
}

/** Pasa un monto del proyecto a moneda local (si cobra en dólares, al tipo de cambio de hoy). */
function aLocal(p: EstadoPartida, e: Empresa, pr: { enDolares: boolean }, monto: number): Centavos {
  return pr.enDolares ? redondear(monto * p.mundo.paises[e.pais].tipoDeCambio) : redondear(monto);
}

function horasTotales(t: { recurrente?: boolean }, horas: number, duracion: number): number {
  return t.recurrente ? horas * duracion : horas;
}

// ---------------- Capacidad del equipo ----------------

export interface Capacidad {
  /** Horas por semana que se pueden dedicar a preparar propuestas. */
  preparacion: number;
  /** Horas por semana de cada nivel (personas equivalentes × 40). */
  horas: Record<NivelServicio, number>;
  /** Las que se pueden facturar. */
  facturables: Record<NivelServicio, number>;
  /** Horas de los gerentes para vender y preparar propuestas (no se facturan). */
  libresGerentes: number;
  /** Socios que venden (personas equivalentes). */
  fuerzaVenta: number;
}

/**
 * Con pocos socios, cada uno trae sus propios contactos. Con muchos, los contactos se superponen
 * (conocen a las mismas empresas, que ya son clientes tuyos): cada socio nuevo suma menos.
 */
export function redSuperpuesta(socios: number): number {
  return socios <= 4 ? socios : 4 * Math.pow(socios / 4, 0.7);
}

export function capacidad(p: EstadoPartida, e: Empresa): Capacidad {
  const D = datosServicios(e);
  const bonusOp = bonusCargo(e, 'operaciones');
  const horas = {} as Record<NivelServicio, number>;
  const facturables = {} as Record<NivelServicio, number>;
  for (const n of NIVELES) {
    horas[n] = capacidadArea(p, e, AREA_NIVEL[n], n === 'gerente' ? bonusOp : 0).valor * D.horasSemana;
    facturables[n] = horas[n] * D.facturableMax[n];
  }
  const libresGerentes = horas.gerente - facturables.gerente;
  const fund = areaDelFundador(p, e);
  const ventasF = p.fundador.habilidades.ventas / 100;
  // Los gerentes venden con su tiempo libre y sus contactos: uno recién llegado casi no trae clientes; a los tres años, todos los suyos.
  const g = area(e, 'gerentes');
  let contactos = 0;
  for (const c of g.personas) contactos += c.cantidad * Math.min(1, 0.15 + c.semanasExperiencia / 156);
  const gerentesEq = Math.max(1e-9, personas(g));
  const libresContratados = Math.max(0, libresGerentes - (fund ? fund.rendimiento * D.horasSemana * (1 - D.facturableMax.gerente) : 0));
  // Vos, según lo que sabés vender; el socio comercial, a tiempo completo.
  let fuerzaVenta = (libresContratados / D.horasSemana) * 0.8 * (personas(g) > 0 ? contactos / gerentesEq : 0);
  if (fund) fuerzaVenta += fund.rendimiento * (0.6 + ventasF * 1.2);
  const com = ejecutivo(e, 'comercial');
  if (com) fuerzaVenta += 1 + bonusCargo(e, 'comercial') * 2;
  const preparacion = libresGerentes * 0.7 + facturables.senior * 0.1;
  return { horas, facturables, libresGerentes, fuerzaVenta: redSuperpuesta(Math.max(0, fuerzaVenta)), preparacion };
}

/** Calidad del trabajo que puede hacer el equipo (0–100). */
export function calidadServicio(p: EstadoPartida, e: Empresa, o: EstadoServicios, cap?: Capacidad): { valor: number; pasos: string[] } {
  const c = cap ?? capacidad(p, e);
  const total = c.horas.junior + c.horas.senior + c.horas.gerente;
  const experimentados = total > 0 ? (c.horas.senior + c.horas.gerente) / total : 0;
  const porEquipo = total > 0 ? limitar((experimentados - 0.45) * 40, -12, 12) : 0;
  const bonusOp = bonusCargo(e, 'operaciones');
  const porDirector = bonusOp * 25 + bonusCargo(e, 'cto') * 15;
  const porEsp = o.especialidad ? 8 : 0;
  const fund = areaDelFundador(p, e);
  const porFundador = fund ? (Math.max(p.fundador.conocimiento.servicios, p.fundador.habilidades.gestion) - 50) * 0.12 : 0;
  const capacitacion = NIVELES.some((n) => area(e, AREA_NIVEL[n]).capacitacion) ? 4 : 0;
  // Crecer muy rápido diluye: mucha gente recién llegada que todavía no conoce los métodos ni a los clientes.
  let nuevos = 0;
  let todos = 0;
  for (const n of NIVELES) for (const g of area(e, AREA_NIVEL[n]).personas) {
    todos += g.cantidad;
    if (g.semanasExperiencia < 26) nuevos += g.cantidad;
  }
  // En una firma chica que recién arranca todos son nuevos y arman los métodos juntos: pesa cuando ya hay un núcleo que enseñar.
  const fraccionNuevos = todos >= 8 ? nuevos / todos : 0;
  const porNuevos = -limitar((fraccionNuevos - 0.25) * 40, 0, 15) * (capacitacion > 0 ? 0.6 : 1);
  const valor = limitar(50 + porEquipo + porDirector + porEsp + porFundador + capacitacion + porNuevos, 5, 98);
  const pasos = [
    'Base: 50',
    `${porEquipo >= 0 ? '+' : ''}${formatoNumero(porEquipo, 1)} por la experiencia del equipo (${formatoPorcentaje(experimentados, 0)} de las horas son de seniors y gerentes)`,
  ];
  if (porDirector > 0) pasos.push(`+${formatoNumero(porDirector, 1)} por quien dirige la entrega`);
  if (porEsp > 0) pasos.push('+8 por estar especializado');
  if (capacitacion > 0) pasos.push('+4 por capacitar al equipo');
  if (porNuevos < 0) pasos.push(`${formatoNumero(porNuevos, 1)} porque el ${formatoPorcentaje(fraccionNuevos, 0)} del equipo entró hace menos de seis meses`);
  if (fund) pasos.push(`${porFundador >= 0 ? '+' : ''}${formatoNumero(porFundador, 1)} por lo que sabés vos del oficio`);
  pasos.push(`= ${formatoNumero(valor, 0)}/100`);
  return { valor, pasos };
}

/** Precio relativo al mercado de lo que cobrás por un tipo de trabajo (1 = lo normal). */
export function precioRelativo(p: EstadoPartida, e: Empresa, o: EstadoServicios, t: DatosTipoProyecto, cobro: CobroServicio): number {
  const exterior = cobraEnDolares(e, t.cliente);
  let tuyo = 0;
  let ref = 0;
  for (const n of NIVELES) {
    tuyo += t.mezcla[n] * (exterior ? o.tarifasUSD[n] : o.tarifas[n]);
    ref += t.mezcla[n] * (exterior ? tarifaReferenciaUSD(p, e, n) : tarifaReferencia(p, e, n));
  }
  const base = ref > 0 ? (tuyo / ref) * (1 - o.descuento) : 1;
  // Precio cerrado: 15% más que las horas estimadas. Por resultado: se cobra el 70% fijo (más un bono si sale bien).
  return base * (t.recurrente ? 1 : cobro === 'fijo' ? 1.15 : cobro === 'exito' ? 1.15 * 0.7 : 1);
}

function cobroDe(o: EstadoServicios, t: DatosTipoProyecto): CobroServicio {
  return t.recurrente ? 'abono' : o.cobro;
}

/** Probabilidad de ganar una propuesta presentada. */
export function probabilidadCierre(p: EstadoPartida, e: Empresa, o: EstadoServicios, t: DatosTipoProyecto, vuelve: boolean, calidad: number): { valor: number; pasos: string[] } {
  const D = datosServicios(e);
  const cobro = cobroDe(o, t);
  const precio = precioRelativo(p, e, o, t, cobro);
  const enEsp = o.especialidad != null && t.especialidad === o.especialidad;
  const elasticidad = D.elasticidad[e.segmento] * (enEsp ? 0.75 : 1) * (t.cliente === 'gobierno' ? 1.4 : 1);
  const comps = competidoresActivos(e.mercados[0]);
  // Los que compiten por el mismo trabajo ya están en la lista corta del cliente: se los compara por calidad y precio.
  const atrProm = comps.length > 0 ? comps.reduce((s, c) => s + atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: 1 }, elasticidad), 0) / comps.length : 1;
  // El cliente no ve la calidad de tu trabajo antes de contratarte: se guía por lo que se dice de vos.
  const percibida = calidad * 0.5 + o.reputacion * 0.5 + (enEsp ? 4 : 0);
  const atrUs = atractivo({ calidad: percibida, precioRelativo: 1, conocimiento: 1 }, elasticidad);
  const rivales = t.concurso ? 3 : 1.5;
  const share = atrUs / (atrUs + atrProm * rivales + 0.4);
  // El presupuesto: aunque el trabajo les guste, cuanto más caro que lo habitual, más dicen que no.
  // (y si cobrás mucho más que las firmas más caras del mercado, casi nadie lo aprueba)
  const presupuesto = limitar(Math.pow(Math.max(0.3, precio), elasticidad * 1.5) * Math.exp(-4 * Math.max(0, precio - 1.4)), 0.01, 3);
  const fCobro = cobro === 'fijo' ? 1.3 : 1;
  const fVuelve = vuelve ? 1.5 : 1;
  // A las marcas les gusta que la agencia les compre los anuncios (una sola factura, mejores precios).
  const fMedios = t.medios && o.compraMedios ? 1.15 : 1;
  const fEsp = enEsp ? 1.25 : 1;
  const bonusCom = bonusCargo(e, 'comercial');
  const fund = areaDelFundador(p, e);
  const fVendedor = (1 + bonusCom * 0.6) * (fund ? 0.85 + (p.fundador.habilidades.ventas / 100) * 0.3 : 0.92);
  const valor = limitar(D.cierreBase * (0.45 + share) * presupuesto * fCobro * fVuelve * fEsp * fVendedor * fMedios, 0.02, 0.92);
  const pasos = [
    `Base: ${formatoPorcentaje(D.cierreBase, 0)} de las propuestas se ganan`,
    `× ${formatoNumero(0.45 + share, 2)} por cómo te comparan con ${t.concurso ? 'las otras agencias del concurso' : 'los demás'} (te ven en ${formatoNumero(percibida, 0)}/100: mitad la calidad de tu equipo, mitad tu reputación)`,
    `× ${formatoNumero(presupuesto, 2)} por el precio (${formatoPorcentaje(precio, 0)} de lo habitual${o.descuento > 0 ? `, con ${formatoPorcentaje(o.descuento, 0)} de descuento` : ''})`,
  ];
  if (fCobro > 1) pasos.push('× 1,3 porque el precio cerrado le da certeza al cliente');
  if (vuelve) pasos.push('× 1,5 porque es un cliente que vuelve');
  if (fEsp > 1) pasos.push('× 1,25 porque es de tu especialidad');
  if (fMedios > 1) pasos.push('× 1,15 porque le comprás vos los anuncios');
  pasos.push(`× ${formatoNumero(fVendedor, 2)} por quién vende`);
  pasos.push(`= ${formatoPorcentaje(valor, 0)}`);
  return { valor, pasos };
}

/** Probabilidad de que un trabajo cobrado por resultado logre el objetivo (y se cobre el bono). */
export function probabilidadExito(calidad: number): number {
  return limitar(0.25 + calidad / 120, 0.2, 0.9);
}

export function abonoMensual(_p: EstadoPartida, e: Empresa, o: EstadoServicios, t: DatosTipoProyecto, horas: number): number {
  const exterior = cobraEnDolares(e, t.cliente);
  let monto = 0;
  for (const n of NIVELES) monto += horas * t.mezcla[n] * (exterior ? o.tarifasUSD[n] * 100 : o.tarifas[n]);
  return monto * (1 - o.descuento);
}

/** Horas de trabajo que faltan en los proyectos (las cuentas recurrentes cuentan lo que queda del mes). */
export function horasCartera(o: EstadoServicios): number {
  let total = 0;
  for (const pr of o.proyectos) {
    if (pr.recurrente) continue;
    total += Math.max(0, pr.horasNecesarias - pr.horasHechas);
  }
  return total;
}

/** Ingreso mensual de las cuentas y equipos con abono (moneda local de hoy). */
export function ingresosRecurrentesMes(p: EstadoPartida, e: Empresa, o: EstadoServicios): Centavos {
  return o.proyectos.reduce((s, pr) => s + (pr.recurrente ? aLocal(p, e, pr, pr.monto) : 0), 0);
}

export function mediosMes(o: EstadoServicios): Centavos {
  return o.proyectos.reduce((s, pr) => s + (pr.recurrente ? pr.medios ?? 0 : 0), 0);
}

/** Máximo de pedidos por semana: las empresas que te conocen y confían en vos. */
/**
 * Cuántos pedidos por semana pueden llegarte como mucho. Una firma de servicios no vende a desconocidos:
 * te piden propuesta las empresas que conocen tu marca, las que conocen a tus socios y las que te recomiendan tus clientes.
 */
export function techoPedidos(p: EstadoPartida, e: Empresa, o: EstadoServicios, compradores: number): { valor: number; marca: number; red: number; referencias: number } {
  const marca = compradores * e.marketing.conocimiento * 0.03 * (0.4 + o.reputacion / 80);
  // La red de contactos: la tuya (según tu reputación) y la de tus gerentes (tarda unos años en armarse).
  let contactosGerentes = 0;
  for (const c of area(e, 'gerentes').personas) contactosGerentes += c.cantidad * Math.min(1, 0.15 + c.semanasExperiencia / 156);
  const red = 0.4 + (p.fundador.reputacion / 100) * 0.6 + redSuperpuesta(contactosGerentes) * 0.07;
  // Cada cliente contento de los últimos tres años te recomienda de vez en cuando.
  let referencias = 0;
  for (const c of o.clientes) if (p.semana - c.ultimaSemana <= 156) referencias += 0.006 * limitar(c.satisfaccion / 75, 0, 1.4);
  // Y el mercado tiene un tamaño: aunque te conozcan todos, solo una parte de las empresas contrata afuera en el año.
  const mercado = Math.max(1, compradores * (0.002 + e.marketing.conocimiento * 0.012));
  return { valor: Math.min(mercado, marca + red + referencias), marca, red, referencias };
}

// ---------------- Creación ----------------

function tiposIniciales(e: Empresa, D: DatosRubroServicios): string[] {
  const origenes: ClienteServicio[] =
    e.cliente === 'pymes' ? ['pyme'] : e.cliente === 'grandes' ? ['grande'] : e.cliente === 'exterior' ? ['exterior'] : ['pyme', 'grande', 'gobierno', 'exterior'];
  // El primer modelo de cada rubro es el más simple: la agencia solo con cuentas; los demás solo con proyectos.
  const basico = e.modelo === D.modelos[0].id;
  const soloRecurrente = basico && e.rubro === 'agencia';
  const sinRecurrente = basico && e.rubro !== 'agencia';
  let tipos = D.tiposProyecto.filter((t) => origenes.includes(t.cliente) && !(soloRecurrente && !t.recurrente) && !(sinRecurrente && t.recurrente));
  if (tipos.length === 0) tipos = D.tiposProyecto.filter((t) => origenes.includes(t.cliente));
  if (tipos.length === 0) tipos = D.tiposProyecto;
  return tipos.map((t) => t.id);
}

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, _op: OpcionesCreacion): EstadoServicios {
  const D = RUBROS[e.rubro] as DatosRubroServicios;
  const escala = e.pais === 'US' ? 1 : 0.08;
  e.mercados.push(crearMercado(p, az, `${D.nombre} en ${datosPais(e.pais).nombre}`, D.nombresCompetidores, 5, D.calidadCompetidores, 0, (D.mercadoUSD / 20_000) * escala));
  const o: EstadoServicios = {
    tipo: 'servicios',
    tarifas: { junior: 0, senior: 0, gerente: 0 },
    tarifasUSD: { junior: 0, senior: 0, gerente: 0 },
    cobro: D.cobros[0].id,
    descuento: 0,
    especialidad: null,
    minimoHoras: 0,
    reputacion: limitar(32 + p.fundador.reputacion * 0.3, 20, 70),
    automatizacion: 0,
    propuestas: [],
    proyectos: [],
    clientes: [],
    semana: semanaVacia(),
    tiposActivos: tiposIniciales(e, D),
    compraMedios: false,
    iaExtra: 0,
    recorte: 0,
    pedidosExtra: 0,
    mesActual: mesVacio(),
    meses: [],
  };
  e.operacion = o;
  for (const n of NIVELES) {
    o.tarifas[n] = redondear(tarifaReferencia(p, e, n) * D.factorSegmento[e.segmento]);
    o.tarifasUSD[n] = Math.round(tarifaReferenciaUSD(p, e, n) * D.factorSegmento[e.segmento]);
  }
  return o;
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  comprarBien(p, e, 'Computadoras, proyector y muebles de oficina', desdeUSD(p, e.pais, e.rubro === 'agencia' ? 7_000 : 4_000, tipoPrecio(e)), 36);
}

// ---------------- Semana ----------------

function elegirTipo(az: EstadoAzar, e: Empresa, o: EstadoServicios, D: DatosRubroServicios): DatosTipoProyecto | null {
  let tipos = D.tiposProyecto.filter((t) => o.tiposActivos.includes(t.id));
  if (o.especialidad) {
    const esp = tipos.filter((t) => !t.especialidad || t.especialidad === o.especialidad);
    if (esp.length > 0) tipos = esp;
  }
  // Desde la Argentina, la mayoría de los pedidos de software a medida viene de afuera (si los aceptás).
  const pesoExterior = e.pais === 'AR' && D.fraccionExterior != null ? D.fraccionExterior / (1 - D.fraccionExterior) : 1;
  if (tipos.length === 0) return null;
  return elegirConPeso(az, tipos.map((t) => ({ valor: t, peso: t.peso * (t.cliente === 'exterior' ? pesoExterior : 1) })));
}

function nuevaPropuesta(p: EstadoPartida, e: Empresa, o: EstadoServicios, t: DatosTipoProyecto, az: EstadoAzar, cliente: ClienteServicioEstado | null): PropuestaServicio | null {
  const D = datosServicios(e);
  // En la Argentina las empresas son más chicas: los proyectos locales llevan menos horas.
  const escala = e.pais === 'AR' && t.cliente !== 'exterior' ? 0.7 : 1;
  const [hmin, hmax] = t.horas;
  const horas = Math.round(Math.exp(Math.log(hmin) + (Math.log(hmax) - Math.log(hmin)) * Math.pow(entre(az, 0, 1), 1.3)) * escala);
  const duracion = Math.round(entre(az, t.semanas[0], t.semanas[1]));
  if (horasTotales(t, horas, duracion) < o.minimoHoras) return null;
  // (para una cuenta o un equipo con abono, la propuesta se arma sobre unos cuatro meses de trabajo)
  const prep = limitar((t.recurrente ? horas * 4 : horas) * D.preparacion.fraccion, D.preparacion.minimo, D.preparacion.maximo) * (t.concurso ? 2.2 : 1) * (cliente ? 0.5 : 1);
  const nombre = cliente?.nombre ?? (t.cliente === 'gobierno' ? `Ministerio de ${nombreEmpresaCliente(az)}` : t.cliente === 'exterior' ? `${nombreEmpresaCliente(az)} Inc.` : nombreEmpresaCliente(az));
  const [cmin, cmax] = D.cicloSemanas;
  const lento = t.cliente === 'gobierno' ? 1.6 : t.cliente === 'grande' ? 1.3 : 1;
  // Un trabajo chico se decide en pocas semanas; uno grande pasa por comités.
  const tamanio = hmax > hmin ? limitar((Math.log(horas / escala) - Math.log(hmin)) / (Math.log(hmax) - Math.log(hmin)), 0, 1) : 0.5;
  return {
    id: nuevoId(p, 'ps'),
    cliente: nombre,
    clienteId: cliente?.id ?? null,
    tipo: t.id,
    origen: t.cliente,
    horas,
    duracion,
    prepFaltan: prep,
    prepTotal: prep,
    estado: 'preparando',
    semanasEspera: 0,
    semanasDecision: Math.max(1, Math.round((cmin + (cmax - cmin) * tamanio * entre(az, 0.5, 1.2)) * lento * (cliente ? 0.6 : 1))),
    semanasPreparando: 0,
  };
}

/** Lo que quiere avanzar un proyecto esta semana (horas de avance, antes de repartir por nivel). */
function ritmoSemana(p: EstadoPartida, pr: ProyectoServicio): number {
  if (pr.recurrente) {
    const mes = pr.horasNecesarias / SEMANAS_MES;
    return Math.max(0, Math.min(mes * 1.3, pr.horasNecesarias - pr.horasHechas));
  }
  const falta = Math.max(0, pr.horasNecesarias - pr.horasHechas);
  const plan = pr.horasPresupuestadas / Math.max(1, pr.semanasPlan);
  // Si va atrasado se pone más gente, pero no se puede duplicar el equipo de un día para el otro.
  const esperado = plan * (p.semana - pr.semanaInicio);
  return Math.min(falta, plan * (pr.horasHechas < esperado ? 1.4 : 1));
}

/** Lo que debería avanzar por semana según el plan (para medir si va atrasado). */
function ritmoPlan(pr: ProyectoServicio): number {
  if (pr.recurrente) return pr.horasNecesarias / SEMANAS_MES;
  return Math.min(Math.max(0, pr.horasNecesarias - pr.horasHechas), pr.horasPresupuestadas / Math.max(1, pr.semanasPlan));
}

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const D = datosServicios(e);
  const ep = p.mundo.paises[e.pais];
  const dp = datosPais(e.pais);
  const f = fechaDe(p);
  const moneda = monedaDe(e.pais);
  const sucesos: Suceso[] = [];
  const s = (o.semana = semanaVacia());
  const cap = capacidad(p, e);
  const cal = calidadServicio(p, e, o, cap).valor;
  for (const n of NIVELES) s.horas[n].disponibles = cap.facturables[n];
  s.libresGerentes = cap.libresGerentes;

  // 1) Pedidos: los traen los socios que venden, los canales, la marca y los clientes que vuelven.
  const econ = efectoEconomia(ep, D.sensibilidad.economia);
  const estac = D.estacionalidad[f.mes] ?? 1;
  const recorte = o.recorte > 0 ? 0.6 : 1;
  const exterior = e.pais === 'AR' && o.tiposActivos.some((id) => tipoProyecto(e, id).cliente === 'exterior') ? 20_000 : 0;
  const compradores = ((dp.empresasGrandes * 0.25 + dp.pymes * 0.012 + exterior) / 52) * econ * estac * recorte;
  let alcanceMarca = 0;
  let contactos = 0;
  for (const c of D.canales) {
    const ef = efectoCanal(p, e, c, compradores);
    contactos += ef.contactos;
    alcanceMarca += (ef.contactos / Math.max(0.5, compradores)) * c.construyeMarca * 0.08;
  }
  const marca = 0.4 + e.marketing.conocimiento * 1.2 + (o.reputacion / 100) * 0.6;
  const fEsp = o.especialidad ? D.fraccionEspecialidad * 1.6 : 1;
  const ritmoBase = (cap.fuerzaVenta * D.pedidosPorSocioMes * MESES_POR_SEMANA * marca + contactos * 0.08) * econ * estac * recorte * fEsp;
  // Solo te piden propuestas las empresas que te conocen: con poca marca, el techo es bajo.
  const techo = techoPedidos(p, e, o, compradores).valor;
  const ritmo = ritmoBase / Math.cbrt(1 + Math.pow(ritmoBase / Math.max(1e-6, techo), 3));
  actualizarConocimiento(e, alcanceMarca + (o.reputacion > 60 ? 0.0008 : 0), 0.008);
  // No te presentás si no llegás a prepararla en un mes y medio (el pedido se pierde).
  const topePrep = cap.preparacion * 6;
  let pendientePrep = o.propuestas.reduce((s2, x) => s2 + (x.estado === 'preparando' ? x.prepFaltan : 0), 0);
  let nuevos = poisson(az, ritmo) + o.pedidosExtra;
  o.pedidosExtra = 0;
  // Los clientes contentos vuelven con otro trabajo.
  const activos = new Set(o.proyectos.map((x) => x.clienteId));
  const enCurso = new Set(o.propuestas.map((x) => x.clienteId));
  const vuelven: ClienteServicioEstado[] = [];
  for (const c of o.clientes) {
    if (activos.has(c.id) || enCurso.has(c.id) || c.satisfaccion < 50) continue;
    if (sucede(az, (D.vuelveAnual * Math.pow(c.satisfaccion / 75, 2) * recorte) / 52)) vuelven.push(c);
  }
  const agregar = (pr: PropuestaServicio | null, vuelve: boolean) => {
    if (!pr) return;
    s.pedidos++;
    // A un cliente que vuelve no se le dice que no (se prepara igual, aunque tarde).
    if (!vuelve && pendientePrep + pr.prepTotal > topePrep) {
      o.mesActual.vencidas++;
      return;
    }
    pendientePrep += pr.prepTotal;
    o.propuestas.push(pr);
  };
  for (const c of vuelven) {
    const t = elegirTipo(az, e, o, D);
    if (!t) break;
    agregar(nuevaPropuesta(p, e, o, t, az, c), true);
  }
  while (nuevos-- > 0) {
    const t = elegirTipo(az, e, o, D);
    if (!t) break;
    agregar(nuevaPropuesta(p, e, o, t, az, null), false);
  }

  // 2) Preparar propuestas con el tiempo libre de los gerentes (lo que no se factura).
  let libres = cap.libresGerentes * 0.7;
  const preparar = (horas: Record<NivelServicio, number>) => {
    for (const pr of o.propuestas) {
      if (pr.estado !== 'preparando' || pr.prepFaltan <= 0) continue;
      // Una propuesta lleva al menos dos semanas.
      let quiere = Math.min(pr.prepFaltan, pr.prepTotal * 0.6);
      for (const n of ['gerente', 'senior'] as NivelServicio[]) {
        const usa = Math.min(quiere, horas[n]);
        horas[n] -= usa;
        quiere -= usa;
        pr.prepFaltan -= usa;
        s.horas[n].preparacion += usa;
      }
    }
  };
  const libresRec = { junior: 0, senior: 0, gerente: libres };
  preparar(libresRec);
  libres = libresRec.gerente;

  // 3) Repartir las horas: cada nivel hace lo suyo y, si falta, otro lo cubre.
  const pedidas = new Map<string, Record<NivelServicio, number>>();
  const demanda = { junior: 0, senior: 0, gerente: 0 };
  for (const pr of o.proyectos) {
    const ritmoPr = ritmoSemana(p, pr);
    const d = {} as Record<NivelServicio, number>;
    for (const n of NIVELES) {
      d[n] = ritmoPr * pr.mezcla[n] * factorIA(o, n);
      demanda[n] += d[n];
    }
    pedidas.set(pr.id, d);
  }
  for (const n of NIVELES) s.horas[n].pedidas = demanda[n];
  const sobra = { ...cap.facturables };
  const falta = { ...demanda };
  const hecho = { junior: 0, senior: 0, gerente: 0 };
  const directo = (n: NivelServicio) => {
    const x = Math.min(falta[n], sobra[n]);
    falta[n] -= x;
    sobra[n] -= x;
    hecho[n] += x;
  };
  for (const n of NIVELES) directo(n);
  let malHecho = 0;
  let sustituidas = 0;
  const cubrir = (quien: NivelServicio, que: NivelServicio, rinde: number, penal: number) => {
    const x = Math.min(falta[que], sobra[quien] * rinde);
    if (x <= 0) return;
    falta[que] -= x;
    sobra[quien] -= x / rinde;
    hecho[que] += x;
    malHecho += x * penal;
    sustituidas += x;
  };
  cubrir('senior', 'junior', 1, 0);
  cubrir('gerente', 'senior', 1, 0);
  cubrir('gerente', 'junior', 1, 0);
  cubrir('junior', 'senior', D.rindeJunior, 1);
  cubrir('senior', 'gerente', 1, 0.5);
  s.sustituidas = sustituidas;
  const servido = {} as Record<NivelServicio, number>;
  for (const n of NIVELES) servido[n] = demanda[n] > 0 ? hecho[n] / demanda[n] : 1;
  const totalHecho = hecho.junior + hecho.senior + hecho.gerente;
  // Calidad de la semana: lo que hace un junior en lugar de un senior sale peor; un proyecto sin quien lo dirija, también.
  const calSemana = limitar(cal - (totalHecho > 0 ? (malHecho / totalHecho) * 35 : 0) - (1 - servido.gerente) * 15, 0, 100);
  s.calidad = calSemana;
  for (const n of NIVELES) {
    s.horas[n].facturables = cap.facturables[n] - sobra[n];
  }
  // Lo que sobra de gerentes y seniors también sirve para preparar propuestas.
  preparar({ junior: 0, senior: sobra.senior * 0.7, gerente: sobra.gerente + libres });

  // 4) Avance, facturación y satisfacción de cada proyecto.
  const terminados: ProyectoServicio[] = [];
  for (const pr of o.proyectos) {
    const d = pedidas.get(pr.id)!;
    let avance = 0;
    let horasReales = 0;
    let facturar = 0;
    for (const n of NIVELES) {
      const h = d[n] * servido[n];
      horasReales += h;
      avance += h / Math.max(0.05, factorIA(o, n));
      facturar += h * pr.tarifas[n];
    }
    const antes = pr.horasHechas;
    const plan = ritmoPlan(pr);
    pr.horasHechas += avance;
    const pasadas = pr.recurrente ? 0 : Math.max(0, pr.horasHechas - pr.horasPresupuestadas) - Math.max(0, antes - pr.horasPresupuestadas);
    if (pasadas > 0) {
      pr.horasPasadas += pasadas;
      o.mesActual.horasPasadas += pasadas;
    }
    pr.calidad += (calSemana - pr.calidad) * 0.12;
    // Si el proyecto avanza más lento de lo que pide, el cliente se impacienta.
    const cumplido = plan > 0 ? Math.min(1, avance / plan) : 1;
    pr.satisfaccion = limitar(pr.satisfaccion + (pr.calidad - 55) * 0.02 - (cumplido < 0.9 ? (1 - cumplido) * 2.2 : -0.05), 0, 100);
    o.mesActual.horasFacturables += horasReales;
    const cliente = o.clientes.find((c) => c.id === pr.clienteId);
    if (pr.cobro === 'hora' && facturar > 0) {
      const local = aLocal(p, e, pr, facturar);
      facturarA(p, e, o, pr, cliente, local, 'Horas facturadas');
      pr.facturado += redondear(facturar);
      // Las horas de más las paga el cliente, pero se enoja.
      if (pasadas > 0) pr.satisfaccion = limitar(pr.satisfaccion - (pasadas / Math.max(1, pr.horasPresupuestadas)) * 60, 0, 100);
    } else if ((pr.cobro === 'fijo' || pr.cobro === 'exito') && !pr.recurrente) {
      // Se factura por avance (hasta el 90% antes de entregar); el resto, al terminar.
      const objetivo = pr.monto * Math.min(0.9, pr.horasHechas / Math.max(1, pr.horasPresupuestadas));
      const tramo = objetivo - pr.facturado;
      if (tramo >= pr.monto * 0.2) {
        facturarA(p, e, o, pr, cliente, aLocal(p, e, pr, tramo), 'Avance del proyecto (precio cerrado)');
        pr.facturado += redondear(tramo);
      }
    }
    if (!pr.recurrente && pr.horasHechas >= pr.horasNecesarias - 1e-6) terminados.push(pr);
  }

  // 5) Proyectos terminados: se factura lo que falta, el cliente opina y la reputación se mueve.
  for (const pr of terminados) terminarProyecto(p, e, o, pr, az, sucesos);
  if (terminados.length > 0) o.proyectos = o.proyectos.filter((x) => !terminados.includes(x));

  // 6) Cuentas y equipos con abono: al vencer el contrato, el cliente renueva o se va.
  const quedan: ProyectoServicio[] = [];
  for (const pr of o.proyectos) {
    if (pr.recurrente && pr.vence != null && pr.vence <= p.semana) {
      const baja = bajaRenovacion(p, e, o, pr);
      if (sucede(az, baja.valor)) {
        o.mesActual.bajasCuentas++;
        const cli = o.clientes.find((c) => c.id === pr.clienteId);
        if (cli) cli.satisfaccion = pr.satisfaccion;
        if (aUSD(p, e.pais, aLocal(p, e, pr, pr.monto)) > 15_000) {
          sucesos.push({ tipo: 'empresa', titulo: `${pr.cliente} no renueva`, texto: `Se termina el contrato de ${tipoProyecto(e, pr.tipo).nombre.toLowerCase()} (${formatoMoneda(aLocal(p, e, pr, pr.monto), moneda)} por mes). La gente que trabajaba ahí queda libre.`, frena: false });
        }
        continue;
      }
      pr.vence = p.semana + Math.round(pr.semanasPlan * SEMANAS_MES);
    }
    quedan.push(pr);
  }
  o.proyectos = quedan;

  // 7) Propuestas: las listas se presentan; el cliente decide cuando le toca.
  const restantes: PropuestaServicio[] = [];
  for (const pr of o.propuestas) {
    if (pr.estado === 'preparando') {
      pr.semanasPreparando++;
      if (pr.prepFaltan <= 0.01) {
        pr.estado = 'presentada';
      } else if (pr.semanasPreparando > (tipoProyecto(e, pr.tipo).concurso ? 6 : 4)) {
        // No llegaste a presentarla: el cliente eligió a otro.
        o.mesActual.vencidas++;
        continue;
      }
      restantes.push(pr);
      continue;
    }
    pr.semanasEspera++;
    if (pr.semanasEspera < pr.semanasDecision) {
      restantes.push(pr);
      continue;
    }
    const t = tipoProyecto(e, pr.tipo);
    const prob = probabilidadCierre(p, e, o, t, pr.clienteId != null, cal).valor;
    if (sucede(az, prob)) ganarPropuesta(p, e, o, pr, t, cal, az, sucesos);
    else {
      s.perdidas++;
      o.mesActual.perdidas++;
    }
  }
  o.propuestas = restantes;

  // 8) Costos: oficina, viáticos y herramientas (los sueldos los paga el equipo).
  const gente = totalPersonas(e) + 1;
  const oficina = desdeUSD(p, e.pais, gente <= 2 ? 0 : 650 * gente * ciudad(e.pais, e.ciudad).alquilerRelativo, 'alquileres');
  // La gente es el producto: búsquedas, capacitación, seguros y bonos se llevan una parte de los sueldos.
  let sueldosProf = 0;
  for (const n of NIVELES) sueldosProf += personas(area(e, AREA_NIVEL[n])) * sueldoArea(p, e, area(e, AREA_NIVEL[n]));
  if (sueldosProf > 0) gastar(p, e, 'gastosGenerales', redondear(sueldosProf * 0.12 * MESES_POR_SEMANA), 'Búsquedas, capacitación y beneficios del equipo', { iva: true });
  if (oficina > 0) gastar(p, e, 'alquileres', redondear(oficina * MESES_POR_SEMANA), 'Alquiler de oficina', { iva: true });
  // Una firma grande necesita estructura que no factura: socios por área, oficinas en varias ciudades, reclutamiento
  // masivo, sistemas, calidad y legales. Con decenas de personas casi no pesa; con miles, se come buena parte del margen.
  const estructura = limitar(0.4 * Math.log10(Math.max(1, gente / 30)), 0, 0.9);
  if (sueldosProf > 0 && estructura > 0) gastar(p, e, 'gastosGenerales', redondear(sueldosProf * estructura * MESES_POR_SEMANA), 'Estructura de firma grande: socios, oficinas regionales y sistemas', { iva: true });
  const herramientas = 120 + 70 * gente + (o.automatizacion > 0 ? (o.automatizacion / 0.1) * 60 * (personas(area(e, 'juniors')) + personas(area(e, 'seniors'))) : 0);
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, herramientas, 'software') * MESES_POR_SEMANA), o.automatizacion > 0 ? 'Herramientas, licencias de IA y gastos varios' : 'Herramientas, licencias y gastos varios', { iva: true });
  if (e.rubro === 'consultora' && totalHecho > 0) gastar(p, e, 'gastosGenerales', redondear((totalHecho / D.horasSemana) * desdeUSD(p, e.pais, 110, 'servicios')), 'Viáticos en los clientes', { iva: true });

  // 9) Con el tiempo, lo que se dice de vos se acerca a lo que de verdad sabe hacer tu equipo.
  o.reputacion = limitar(o.reputacion + (cal - o.reputacion) * 0.004, 0, 100);
  if (o.recorte > 0) o.recorte--;
  o.mesActual.horasDisponibles += cap.facturables.junior + cap.facturables.senior + cap.facturables.gerente;
  return sucesos;
}

function facturarA(p: EstadoPartida, e: Empresa, o: EstadoServicios, pr: ProyectoServicio, cliente: ClienteServicioEstado | undefined, local: Centavos, concepto: string): void {
  if (local <= 0) return;
  vender(p, e, local, `${concepto}: ${pr.cliente}`, { plazoSemanas: semanasCobro(e, pr.origen), origen: 'clientes', ...(pr.enDolares ? { exportacion: true } : {}) });
  o.semana.ingresos += local;
  o.mesActual.ingresosPropios += local;
  if (cliente) cliente.facturadoMes += local;
}

function bajaRenovacion(p: EstadoPartida, e: Empresa, o: EstadoServicios, pr: ProyectoServicio): { valor: number; pasos: string[] } {
  const D = datosServicios(e);
  const t = tipoProyecto(e, pr.tipo);
  const fSat = limitar(1.7 - (pr.satisfaccion / 100) * 1.5, 0.35, 1.8);
  const precio = precioRelativo(p, e, o, t, 'abono');
  const fPrecio = limitar(Math.pow(precio, 1.3), 0.6, 2.5);
  const fCom = 1 - bonusCargo(e, 'comercial') * 0.6;
  const valor = limitar(D.bajaRenovacion * fSat * fPrecio * fCom, 0.02, 0.95);
  return {
    valor,
    pasos: [
      `Base: ${formatoPorcentaje(D.bajaRenovacion, 0)} no renueva al terminar el contrato`,
      `× ${formatoNumero(fSat, 2)} por lo contento que está (${formatoNumero(pr.satisfaccion, 0)}/100)`,
      `× ${formatoNumero(fPrecio, 2)} por el precio (${formatoPorcentaje(precio, 0)} de lo habitual)`,
      ...(fCom < 1 ? [`× ${formatoNumero(fCom, 2)} por quien cuida las cuentas`] : []),
      `= ${formatoPorcentaje(valor, 0)}`,
    ],
  };
}

function ganarPropuesta(p: EstadoPartida, e: Empresa, o: EstadoServicios, pr: PropuestaServicio, t: DatosTipoProyecto, cal: number, az: EstadoAzar, sucesos: Suceso[]): void {
  const D = datosServicios(e);
  const moneda = monedaDe(e.pais);
  let cliente = pr.clienteId ? o.clientes.find((c) => c.id === pr.clienteId) : undefined;
  if (!cliente) {
    cliente = { id: nuevoId(p, 'cs'), nombre: pr.cliente, origen: pr.origen, satisfaccion: 70, proyectos: 0, facturado12: 0, facturadoMes: 0, historia: [], ultimaSemana: p.semana };
    o.clientes.push(cliente);
  }
  cliente.proyectos++;
  cliente.ultimaSemana = p.semana;
  const enDolares = cobraEnDolares(e, pr.origen);
  const tarifas = {} as Record<NivelServicio, Centavos>;
  for (const n of NIVELES) tarifas[n] = redondear((enDolares ? o.tarifasUSD[n] * 100 : o.tarifas[n]) * (1 - o.descuento));
  const cobro = cobroDe(o, t);
  // Las horas que de verdad va a llevar: a veces el proyecto se complica.
  const riesgo = limitar(D.riesgoPasarse * (1 - bonusCargo(e, 'operaciones') * 1.2 - bonusCargo(e, 'cto') * 0.6) * (pr.origen === 'gobierno' || pr.origen === 'grande' ? 1.2 : 1) * (1.15 - cal / 200), 0.04, 0.85);
  const necesarias = pr.horas * (sucede(az, riesgo) ? 1 + D.excesoPromedio * entre(az, 0.4, 1.8) : 1 + entre(az, -0.1, 0.05));
  let costoHoras = 0;
  for (const n of NIVELES) costoHoras += pr.horas * t.mezcla[n] * tarifas[n];
  const monto = t.recurrente ? redondear(costoHoras) : cobro === 'fijo' ? redondear(costoHoras * 1.15) : cobro === 'exito' ? redondear(costoHoras * 1.15 * 0.7) : 0;
  const proyecto: ProyectoServicio = {
    id: nuevoId(p, 'pv'),
    clienteId: cliente.id,
    cliente: pr.cliente,
    tipo: t.id,
    origen: pr.origen,
    cobro,
    enDolares,
    recurrente: t.recurrente === true,
    horasPresupuestadas: pr.horas,
    horasNecesarias: t.recurrente ? pr.horas * (sucede(az, riesgo) ? 1 + D.excesoPromedio * entre(az, 0.2, 1) : 1) : necesarias,
    horasHechas: 0,
    horasPasadas: 0,
    mezcla: { ...t.mezcla },
    semanasPlan: pr.duracion,
    semanaInicio: p.semana,
    tarifas,
    monto,
    facturado: 0,
    calidad: cal,
    satisfaccion: cliente.proyectos > 1 ? Math.max(65, cliente.satisfaccion) : 70,
  };
  if (t.recurrente) {
    proyecto.vence = p.semana + Math.round(pr.duracion * SEMANAS_MES);
    if (t.medios) proyecto.medios = redondear(aLocal(p, e, proyecto, monto) * t.medios * (e.pais === 'AR' ? 0.8 : 1));
  } else if (cobro === 'fijo' || cobro === 'exito') {
    // Anticipo del 30% al firmar.
    const anticipo = redondear(monto * 0.3);
    facturarA(p, e, o, proyecto, cliente, aLocal(p, e, proyecto, anticipo), 'Anticipo');
    proyecto.facturado = anticipo;
  }
  o.proyectos.push(proyecto);
  o.semana.ganadas++;
  o.mesActual.ganadas++;
  o.reputacion = limitar(o.reputacion + 0.3, 0, 100);
  const total = t.recurrente ? aLocal(p, e, proyecto, monto) * pr.duracion : aLocal(p, e, proyecto, monto > 0 ? monto : costoHoras);
  if (o.mesActual.ganadas === 1 && o.clientes.length === 1 && cliente.proyectos === 1) {
    sucesos.push({
      tipo: 'empresa',
      titulo: `¡Primer cliente! ${pr.cliente}`,
      texto: `${t.nombre}: unas ${formatoNumero(pr.horas, 0)} horas${t.recurrente ? ' por mes' : ''} (${formatoMoneda(total, moneda)}${t.recurrente ? ' en todo el contrato' : ''}). Ahora hay que hacerlo con la gente que tenés.`,
      frena: true,
    });
  } else if (aUSD(p, e.pais, total) > 400_000) {
    sucesos.push({ tipo: 'empresa', titulo: `Ganaste un trabajo grande: ${pr.cliente}`, texto: `${t.nombre} por ${formatoMoneda(total, moneda)}. Fijate si te alcanza la gente.`, frena: false });
  }
}

function terminarProyecto(p: EstadoPartida, e: Empresa, o: EstadoServicios, pr: ProyectoServicio, az: EstadoAzar, sucesos: Suceso[]): void {
  const D = datosServicios(e);
  const moneda = monedaDe(e.pais);
  const cliente = o.clientes.find((c) => c.id === pr.clienteId);
  if (pr.cobro === 'fijo' || pr.cobro === 'exito') {
    const resto = pr.monto - pr.facturado;
    if (resto > 0) facturarA(p, e, o, pr, cliente, aLocal(p, e, pr, resto), 'Proyecto entregado');
    pr.facturado = pr.monto;
    if (pr.cobro === 'exito') {
      const bono = redondear((pr.monto / 0.7) * (D.bonoExito ?? 0.5));
      if (sucede(az, probabilidadExito(pr.calidad))) {
        facturarA(p, e, o, pr, cliente, aLocal(p, e, pr, bono), 'Bono por resultado logrado');
        pr.satisfaccion = limitar(pr.satisfaccion + 8, 0, 100);
        sucesos.push({ tipo: 'empresa', titulo: `${pr.cliente}: se logró el objetivo`, texto: `Cobrás el bono por resultado: ${formatoMoneda(aLocal(p, e, pr, bono), moneda)}.`, frena: false });
      } else {
        pr.satisfaccion = limitar(pr.satisfaccion - 10, 0, 100);
        sucesos.push({ tipo: 'empresa', titulo: `${pr.cliente}: no se llegó al objetivo`, texto: 'El trabajo se entregó, pero el resultado no apareció: no hay bono.', frena: false });
      }
    }
  }
  const demora = Math.max(0, (p.semana - pr.semanaInicio) / Math.max(1, pr.semanasPlan) - 1);
  const sat = limitar(pr.satisfaccion - demora * 12 + (pr.calidad - 55) * 0.25, 0, 100);
  if (cliente) {
    cliente.satisfaccion = sat;
    cliente.ultimaSemana = p.semana;
  }
  // Cada trabajo terminado mueve la reputación hacia lo contento que quedó el cliente (más si era grande).
  const peso = limitar(pr.horasPresupuestadas / 6000, 0.02, 0.12);
  o.reputacion = limitar(o.reputacion + (sat - o.reputacion) * peso, 0, 100);
  o.mesActual.terminados++;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const D = datosServicios(e);
  // Abonos del mes (cuentas y equipos dedicados) y, en la agencia, los medios que compra para sus clientes.
  for (const pr of o.proyectos) {
    if (!pr.recurrente) continue;
    const cliente = o.clientes.find((c) => c.id === pr.clienteId);
    // El abono paga un equipo trabajando: si tu gente no hizo las horas, el cliente descuenta las que faltaron
    // (el primer mes, solo se esperan las de las semanas que ya corrieron).
    const esperadas = pr.horasPresupuestadas * limitar((p.semana - pr.semanaInicio) / SEMANAS_MES, 0.25, 1);
    const cumplido = esperadas > 0 ? pr.horasHechas / esperadas : 1;
    const parte = cumplido >= 0.9 ? 1 : Math.max(0, cumplido);
    const monto = redondear(pr.monto * parte);
    if (monto > 0) {
      facturarA(p, e, o, pr, cliente, aLocal(p, e, pr, monto), parte < 1 ? 'Abono mensual (con descuento por horas no trabajadas)' : 'Abono mensual');
      pr.facturado += monto;
    }
    // Lo que se trabajó de más (el cliente pide cosas fuera del abono) lo ponés vos.
    const pasadas = Math.max(0, pr.horasHechas - pr.horasPresupuestadas);
    pr.horasPasadas += pasadas;
    o.mesActual.horasPasadas += pasadas;
    const servido = pr.horasNecesarias > 0 ? pr.horasHechas / pr.horasNecesarias : 1;
    if (servido < 0.85 && p.semana - pr.semanaInicio >= 5) pr.satisfaccion = limitar(pr.satisfaccion - (1 - servido) * 25, 0, 100);
    pr.horasHechas = 0;
    if (pr.medios && pr.medios > 0) comprarMedios(p, e, o, pr, D);
  }
  const mov = e.libro.mes.movimientos;
  const gerentes = personas(area(e, 'gerentes')) * sueldoArea(p, e, area(e, 'gerentes'));
  o.mesActual.gastoAdquisicion = (mov.marketing ?? 0) + redondear(gerentes * 0.3);
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.mesActual = mesVacio();

  // Clientes: lo facturado en los últimos 12 meses (y se olvida a los que no vuelven hace años).
  for (const c of o.clientes) {
    c.historia.push(c.facturadoMes);
    if (c.historia.length > 12) c.historia.shift();
    c.facturado12 = c.historia.reduce((s, x) => s + x, 0);
    c.facturadoMes = 0;
  }
  const activos = new Set(o.proyectos.map((x) => x.clienteId));
  o.clientes = o.clientes.filter((c) => activos.has(c.id) || p.semana - c.ultimaSemana < 156 || c.facturado12 > 0);

  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + p.mundo.paises[e.pais].inflacionAnual, 1 / 12);
    for (const n of NIVELES) o.tarifas[n] = redondear(o.tarifas[n] * inf);
    for (const pr of o.proyectos) {
      if (pr.enDolares) continue;
      // Las horas y los abonos se actualizan; los precios cerrados, no (por eso son un riesgo con inflación).
      if (pr.cobro === 'hora') for (const n of NIVELES) pr.tarifas[n] = redondear(pr.tarifas[n] * inf);
      if (pr.recurrente) {
        pr.monto = redondear(pr.monto * inf);
        if (pr.medios) pr.medios = redondear(pr.medios * inf);
      }
    }
  }

  const m = e.mercados[0];
  const cal = calidadServicio(p, e, o).valor;
  const t0 = tipoProyecto(e, o.tiposActivos[0] ?? D.tiposProyecto[0].id);
  const precio = precioRelativo(p, e, o, t0, cobroDe(o, t0));
  const elasticidad = D.elasticidad[e.segmento];
  let atrComp = 0;
  for (const c of competidoresActivos(m)) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
  const atrUs = o.proyectos.length > 0 || o.clientes.length > 0 ? atractivo({ calidad: cal, precioRelativo: precio, conocimiento: e.marketing.conocimiento }, elasticidad) : 0;
  m.participacion = atrUs / Math.max(1e-9, atrUs + atrComp);
  for (const c of competidoresActivos(m)) {
    c.participacion = atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad) / Math.max(1e-9, atrUs + atrComp);
    c.ventasSemana = c.participacion * 40;
  }
  const haceUnAnio = e.historial.length >= 12 ? e.historial[e.historial.length - 12].indicadores['participacion'] ?? 0 : 0;
  const escala = e.pais === 'US' ? 1 : 0.08;
  return mesCompetidores(p, m, { precioRelativo: precio, calidad: cal, participacion: m.participacion, participacionHaceUnAnio: haceUnAnio, ventasSemanaUSDReferencia: (D.mercadoUSD * escala) / 52 / 100_000 }, az, D.nombresCompetidores, D.calidadCompetidores, 0, (D.mercadoUSD / 20_000) * escala);
}

/**
 * Los anuncios de los clientes de la agencia. Si los compra la agencia, se queda con la comisión entera y con la
 * bonificación por volumen de los medios, pero les paga a los medios en semanas y cobra mucho después.
 * Si los paga el cliente, la agencia solo cobra un honorario por manejarlos.
 */
function comprarMedios(p: EstadoPartida, e: Empresa, o: EstadoServicios, pr: ProyectoServicio, D: DatosRubroServicios): void {
  const medios = pr.medios ?? 0;
  if (medios <= 0) return;
  const cliente = o.clientes.find((c) => c.id === pr.clienteId);
  o.mesActual.medios += medios;
  if (!o.compraMedios) {
    const honorario = redondear(medios * (D.comisionMedios ?? 0) * 0.6);
    if (honorario > 0) facturarA(p, e, o, pr, cliente, honorario, 'Manejo de los anuncios');
    return;
  }
  const plazoCliente = semanasCobro(e, pr.origen);
  registrar(e.libro, p.semana, `Anuncios comprados para ${pr.cliente}`, [
    { cuenta: 'cuentasPorCobrar', monto: medios },
    { cuenta: 'cuentasPorPagar', monto: -medios },
  ]);
  e.tesoreria.aPagar.push({ semana: p.semana + (D.semanasPagoMedios ?? 4), monto: medios, concepto: `Pago a los medios (${pr.cliente})`, cuenta: 'cuentasPorPagar' });
  e.tesoreria.aCobrar.push({ semana: p.semana + plazoCliente, monto: medios, concepto: `Anuncios a cobrar a ${pr.cliente}`, origen: 'medios' });
  // Comisión sobre lo invertido y la bonificación por volumen que dan los medios (más grande cuanto más comprás).
  const comision = redondear(medios * (D.comisionMedios ?? 0));
  if (comision > 0) facturarA(p, e, o, pr, cliente, comision, 'Comisión sobre los anuncios');
  const bonif = redondear(medios * limitar(0.02 + aUSD(p, e.pais, mediosMes(o)) / 5_000_000, 0.02, 0.06));
  if (bonif > 0) {
    vender(p, e, bonif, 'Bonificación de los medios por volumen', { plazoSemanas: 8, origen: 'medios' });
    o.mesActual.ingresosPropios += bonif;
  }
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, _az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const D = datosServicios(e);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  switch (a.tipo) {
    case 'precios': {
      for (const n of NIVELES) {
        const v = num(n);
        if (Number.isFinite(v) && v > 0) o.tarifas[n] = redondear(v);
        const u = num(`${n}USD`);
        if (Number.isFinite(u) && u > 0) o.tarifasUSD[n] = Math.round(u);
      }
      if (Number.isFinite(num('descuento'))) o.descuento = limitar(num('descuento'), 0, 0.4);
      if (typeof a.cobro === 'string' && D.cobros.some((c) => c.id === a.cobro)) o.cobro = a.cobro as CobroServicio;
      return { ok: true, mensaje: 'Tarifas actualizadas para las propuestas nuevas (los proyectos firmados siguen con las suyas).' };
    }
    case 'especialidad': {
      const id = typeof a.id === 'string' && D.especialidades.some((x) => x.id === a.id) ? a.id : null;
      o.especialidad = id;
      const nombre = D.especialidades.find((x) => x.id === id)?.nombre;
      return { ok: true, mensaje: id ? `Te especializás en ${nombre?.toLowerCase()}: te llegan menos pedidos, pero los ganás más seguido y aceptan mejores precios.` : 'Volvés a aceptar trabajos de todo tipo.' };
    }
    case 'minimoHoras': {
      const v = num('valor');
      o.minimoHoras = Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
      return { ok: true, mensaje: o.minimoHoras > 0 ? `No vas a presentarte a trabajos de menos de ${formatoNumero(o.minimoHoras)} horas.` : 'Te presentás a todos los pedidos.' };
    }
    case 'tipoTrabajo': {
      const id = typeof a.id === 'string' ? a.id : '';
      if (!D.tiposProyecto.some((t) => t.id === id)) return { ok: false, mensaje: 'Ese tipo de trabajo no existe.' };
      if (a.activo === true) {
        if (!o.tiposActivos.includes(id)) o.tiposActivos.push(id);
      } else {
        if (o.tiposActivos.length <= 1 && o.tiposActivos.includes(id)) return { ok: false, mensaje: 'Tenés que aceptar al menos un tipo de trabajo.' };
        o.tiposActivos = o.tiposActivos.filter((x) => x !== id);
      }
      return { ok: true, mensaje: 'Listo.' };
    }
    case 'automatizacion': {
      const v = num('valor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.automatizacion = limitar(v, 0, iaDisponible(p, o));
      return { ok: true, mensaje: o.automatizacion > 0 ? `La IA hace el ${formatoPorcentaje(o.automatizacion, 0)} del trabajo de los juniors.` : 'Dejás de usar herramientas de IA.' };
    }
    case 'compraMedios': {
      if (e.rubro !== 'agencia') return { ok: false, mensaje: 'Solo las agencias compran anuncios para sus clientes.' };
      o.compraMedios = a.activo === true;
      return { ok: true, mensaje: o.compraMedios ? 'Desde el mes que viene les comprás vos los anuncios a tus clientes: cobrás la comisión entera y la bonificación de los medios, pero pagás antes de cobrar.' : 'Desde el mes que viene los anuncios los paga cada cliente: cobrás un honorario por manejarlos y no ponés plata.' };
    }
    case 'descartar': {
      const antes = o.propuestas.length;
      o.propuestas = o.propuestas.filter((x) => x.id !== a.id);
      return antes > o.propuestas.length ? { ok: true, mensaje: 'Propuesta descartada.' } : { ok: false, mensaje: 'No encontré esa propuesta.' };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function ventas12(e: Empresa): { ventas: Centavos; ebitda: Centavos; meses: number } {
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  return { ventas: er.ventas, ebitda: er.ebitda, meses: ult.length };
}

function crecimientoVentas(e: Empresa): number {
  const h = e.historial;
  if (h.length < 24) return 0;
  const ahora = estadoResultados(sumarMovimientos(h.slice(-12))).ventas;
  const antes = estadoResultados(sumarMovimientos(h.slice(-24, -12))).ventas;
  return antes > 0 ? ahora / antes - 1 : 0;
}

/** Parte de lo facturado en el año que viene del cliente más grande. */
export function concentracion(o: EstadoServicios): { parte: number; nombre: string } {
  const total = o.clientes.reduce((s, c) => s + c.facturado12 + c.facturadoMes, 0);
  let mayor: ClienteServicioEstado | null = null;
  for (const c of o.clientes) if (!mayor || c.facturado12 + c.facturadoMes > mayor.facturado12 + mayor.facturadoMes) mayor = c;
  return { parte: total > 0 && mayor ? (mayor.facturado12 + mayor.facturadoMes) / total : 0, nombre: mayor?.nombre ?? '' };
}

/** Cuánto depende el negocio de vos: tu parte de las horas de los gerentes y de las ventas. */
export function dependenciaFundador(p: EstadoPartida, e: Empresa, cap?: Capacidad): number {
  const fund = areaDelFundador(p, e);
  if (!fund) return 0;
  const c = cap ?? capacidad(p, e);
  const D = datosServicios(e);
  const total = c.horas.gerente / D.horasSemana;
  const tuyo = fund.rendimiento;
  return limitar(total > 0 ? tuyo / total : 1, 0, 1);
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const D = datosServicios(e);
  const moneda = monedaDe(e.pais);
  const ult12 = o.meses.slice(-12);
  const sum = (k: keyof MesServicios) => ult12.reduce((s, m) => s + m[k], 0);
  const ingresos = sum('ingresosPropios');
  const ganadas = sum('ganadas');
  const perdidas = sum('perdidas');
  const vencidas = sum('vencidas');
  const fact = sum('horasFacturables');
  const disp = sum('horasDisponibles');
  const pasadas = sum('horasPasadas');
  const medios = sum('medios');
  const cap = capacidad(p, e);
  const cal = calidadServicio(p, e, o, cap);
  const ocupacion = disp > 0 ? fact / disp : 0;
  const tarifaEfectiva = fact > 0 ? ingresos / fact : 0;
  const recurrente = ingresosRecurrentesMes(p, e, o);
  const cartera = horasCartera(o);
  const capSemana = cap.facturables.junior + cap.facturables.senior + cap.facturables.gerente;
  const conc = concentracion(o);
  const dep = dependenciaFundador(p, e, cap);
  const v = ventas12(e);
  const margen = v.ventas > 0 ? v.ebitda / v.ventas : 0;
  const satProm = o.clientes.length > 0 ? o.clientes.reduce((s, c) => s + c.satisfaccion, 0) / o.clientes.length : 0;
  const pj = personas(area(e, 'juniors'));
  const ps = personas(area(e, 'seniors'));
  const pg = personas(area(e, 'gerentes')) + (areaDelFundador(p, e) ? 1 : 0);
  const enDolares = o.proyectos.filter((x) => x.enDolares).length;
  const preparando = o.propuestas.filter((x) => x.estado === 'preparando').length;
  const lista: Metrica[] = [
    metrica('ingresos', 'Honorarios facturados (12 meses)', ingresos, 'dinero', [
      `${formatoNumero(fact, 0)} horas trabajadas para clientes en el año`,
      e.rubro === 'agencia' ? 'Incluye la comisión sobre los anuncios, no los anuncios (esos son plata del cliente que pasa por tu caja).' : 'Lo que cobrás por el trabajo de tu gente.',
    ], { moneda, termino: 'honorarios' }),
    metrica('ocupacion', 'Ocupación facturable', ocupacion, 'porcentaje', [
      `De ${formatoNumero(disp, 0)} horas que tu gente podía facturar en el año, facturó ${formatoNumero(fact, 0)}`,
      `Las horas que se pueden facturar ya descuentan vacaciones, capacitación y gestión: juniors ${formatoPorcentaje(D.facturableMax.junior, 0)}, seniors ${formatoPorcentaje(D.facturableMax.senior, 0)}, gerentes ${formatoPorcentaje(D.facturableMax.gerente, 0)} (el resto venden y preparan propuestas)`,
      'Una hora sin facturar se paga igual: con menos de 65% casi no hay ganancia.',
    ], { termino: 'ocupacion', tono: ocupacion >= 0.75 ? 'bien' : disp > 0 && ocupacion < 0.6 ? 'alerta' : 'neutro', decimales: 0 }),
    metrica('tarifaEfectiva', 'Tarifa efectiva por hora', tarifaEfectiva, 'dinero', [
      'Lo facturado ÷ las horas trabajadas',
      `Tu lista: junior ${formatoMoneda(o.tarifas.junior, moneda)}, senior ${formatoMoneda(o.tarifas.senior, moneda)}, gerente ${formatoMoneda(o.tarifas.gerente, moneda)}`,
      'Baja si los seniors hacen trabajo de juniors (se cobra la tarea, no la persona), si das descuentos o si los precios cerrados se pasan de horas.',
    ], { moneda, ...(fact <= 0 ? { textoValor: '—' } : {}) }),
    metrica('recurrente', e.rubro === 'agencia' ? 'Abonos de las cuentas (por mes)' : 'Abonos mensuales', recurrente, 'dinero', [
      `${formatoNumero(o.proyectos.filter((x) => x.recurrente).length)} contratos con abono`,
      'Se cobra todos los meses mientras el cliente renueve: es lo que más vale de una agencia o consultora.',
    ], { moneda, termino: 'abono' }),
    metrica('cartera', 'Trabajo firmado por hacer', cartera, 'numero', [
      `${formatoNumero(o.proyectos.filter((x) => !x.recurrente).length)} proyectos en curso`,
      capSemana > 0 ? `Con tu equipo, son unas ${formatoNumero(cartera / capSemana, 1)} semanas de trabajo` : 'Sin equipo, no avanza nada.',
      'Poca cartera = gente sin facturar pronto; mucha = proyectos atrasados.',
    ], { termino: 'cartera', textoValor: `${formatoNumero(cartera, 0)} h` }),
    metrica('propuestas', 'Propuestas abiertas', o.propuestas.length, 'numero', [
      `${formatoNumero(preparando)} en preparación y ${formatoNumero(o.propuestas.length - preparando)} esperando la respuesta del cliente`,
      `Esta semana: ${formatoNumero(o.semana.pedidos)} pedidos nuevos`,
      'Las preparan los gerentes (y los seniors si sobra tiempo) sin cobrarlas.',
    ], { termino: 'propuesta' }),
    metrica('ganadas', 'Propuestas ganadas', ganadas + perdidas > 0 ? ganadas / (ganadas + perdidas) : 0, 'porcentaje', [
      `Últimos 12 meses: ${formatoNumero(ganadas)} ganadas y ${formatoNumero(perdidas)} perdidas`,
      vencidas > 0 ? `${formatoNumero(vencidas)} pedidos se perdieron porque no llegaste a preparar la propuesta` : 'Llegaste a presentar todas las propuestas.',
      'Sube con calidad, buen precio, especializarte, precio cerrado y clientes que vuelven.',
    ], { decimales: 0, tono: vencidas > ganadas && vencidas > 2 ? 'alerta' : 'neutro' }),
    metrica('horasPasadas', 'Horas pasadas del presupuesto', fact > 0 ? pasadas / fact : 0, 'porcentaje', [
      `${formatoNumero(pasadas, 0)} de ${formatoNumero(fact, 0)} horas del año fueron por encima de lo presupuestado`,
      'Por hora, las paga el cliente (pero se enoja). Con precio cerrado o abono, las ponés vos.',
      'Bajan con un buen director de entrega y un equipo con experiencia.',
    ], { termino: 'horasPasadas', decimales: 0, tono: fact > 0 && pasadas / fact > 0.15 ? 'alerta' : 'neutro' }),
    metrica('calidad', 'Calidad del trabajo', cal.valor, 'numero', [...cal.pasos, o.semana.sustituidas > 0 ? `Esta semana ${formatoNumero(o.semana.sustituidas, 0)} horas las hizo alguien de otro nivel (calidad real ${formatoNumero(o.semana.calidad, 0)})` : 'Esta semana cada tarea la hizo el nivel que corresponde.'], { tono: cal.valor >= 65 ? 'bien' : cal.valor < 40 ? 'alerta' : 'neutro' }),
    metrica('reputacion', 'Reputación', o.reputacion, 'numero', ['Se mueve con lo contentos que quedan los clientes al terminar cada trabajo (los grandes pesan más).', `Satisfacción promedio de tus clientes: ${formatoNumero(satProm, 0)}/100`], { tono: o.reputacion >= 65 ? 'bien' : o.reputacion < 35 ? 'alerta' : 'neutro' }),
    metrica('piramide', 'Pirámide (juniors y seniors por gerente)', pg > 0 ? (pj + ps) / pg : 0, 'veces', [
      `${formatoNumero(pj)} juniors · ${formatoNumero(ps)} seniors · ${formatoNumero(pg)} gerentes${areaDelFundador(p, e) ? ' (contándote)' : ''}`,
      'Más gente por gerente = más horas facturadas por cada socio (más margen), pero cuidado con la calidad.',
    ], { termino: 'piramide', decimales: 1 }),
    metrica('concentracion', 'Cliente más grande', conc.parte, 'porcentaje', [conc.nombre ? `${conc.nombre}: ${formatoPorcentaje(conc.parte, 0)} de lo facturado en el año` : 'Todavía no hay clientes.', 'Si un cliente pesa más del 30%, perderlo es un golpe fuerte (y los compradores pagan menos por la empresa).'], { termino: 'concentracion', decimales: 0, tono: conc.parte > 0.3 ? 'alerta' : 'neutro' }),
    metrica('dependencia', 'Cuánto depende de vos', dep, 'porcentaje', [
      'Tu parte de las horas de los gerentes (los que dirigen y venden).',
      'Si todo pasa por vos, un comprador paga menos: los clientes podrían irse con vos.',
    ], { decimales: 0, tono: dep > 0.5 && v.ventas > 0 ? 'alerta' : 'neutro' }),
    metrica('margen', 'Margen EBITDA (12 meses)', margen, 'porcentaje', [`Ganancia operativa ÷ ventas de los últimos ${v.meses} meses`, 'Las buenas firmas de servicios ganan entre 15% y 25%.'], { termino: 'ebitda', tono: margen > 0.15 ? 'bien' : margen < 0 ? 'alerta' : 'neutro', decimales: 0 }),
  ];
  if (e.rubro === 'agencia') {
    lista.push(
      metrica('medios', 'Anuncios comprados para clientes (12 meses)', medios, 'dinero', [
        `Por mes: ${formatoMoneda(mediosMes(o), moneda)}. Les pagás a los medios a ${formatoNumero(D.semanasPagoMedios ?? 4)} semanas y los clientes te pagan a ${formatoNumero(D.semanasCobro.pyme)}–${formatoNumero(D.semanasCobro.grande)}: la diferencia la pone tu caja.`,
        `Te quedás con el ${formatoPorcentaje(D.comisionMedios ?? 0, 0)} de comisión.`,
      ], { moneda, termino: 'medios' }),
    );
  }
  if (e.rubro === 'aMedida' && e.pais === 'AR') {
    lista.push(metrica('exportacion', 'Proyectos que cobran en dólares', enDolares, 'numero', ['Clientes del exterior: pagan en dólares, sin IVA ni ingresos brutos.', `Tu tarifa afuera: junior US$ ${formatoNumero(o.tarifasUSD.junior)}, senior US$ ${formatoNumero(o.tarifasUSD.senior)}, líder US$ ${formatoNumero(o.tarifasUSD.gerente)} por hora`], { termino: 'exportacionServicios' }));
  }
  if (o.automatizacion > 0 || iaDisponible(p, o) > 0.15) {
    lista.push(metrica('ia', 'Trabajo de juniors que hace la IA', o.automatizacion, 'porcentaje', [`Hoy la IA puede hacer hasta el ${formatoPorcentaje(iaDisponible(p, o), 0)} del trabajo de un junior.`, 'Con precio cerrado o abono, te quedás con el ahorro; cobrando por hora, facturás menos horas.', 'Los clientes ya pagan menos por el trabajo de juniors (y cada año un poco menos).'], { decimales: 0 }));
  }
  return lista;
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const pasos: string[] = [];
  const activosNetos = Math.max(0, e.libro.saldos.caja - -e.libro.saldos.deudaBancaria);
  const v = ventas12(e);
  const anualizar = v.meses > 0 ? 12 / v.meses : 0;
  const ventas = redondear(v.ventas * anualizar);
  const ebitda = redondear(v.ebitda * anualizar);
  const recurrente = ingresosRecurrentesMes(p, e, o) * 12;
  if (ventas <= 0) {
    const valor = activosNetos + redondear(desdeUSD(p, e.pais, 20_000, tipoPrecio(e)) * (0.5 + o.reputacion / 100));
    pasos.push('Todavía no facturaste: una firma de servicios sin clientes vale poco más que su caja.');
    pasos.push(`Caja neta de deuda: ${formatoMoneda(activosNetos, moneda)}, más el nombre y los contactos.`);
    return { valor, pasos };
  }
  if (ebitda <= 0) {
    const valor = Math.max(redondear(recurrente * 0.8 + (ventas - recurrente) * 0.25), activosNetos);
    pasos.push('Todavía no gana plata: un comprador paga por los contratos con abono y algo por el resto de los clientes.');
    pasos.push(`Abonos por año ${formatoMoneda(recurrente, moneda)} × 0,8 + resto de las ventas × 0,25 = ${formatoMoneda(valor, moneda)}`);
    return { valor, pasos };
  }
  let mult = 7;
  pasos.push('Múltiplo base de una firma de servicios: 7 veces la ganancia operativa anual (EBITDA).');
  const crec = crecimientoVentas(e);
  const porCrec = limitar(crec * 4, -1.5, 2);
  mult += porCrec;
  if (e.historial.length >= 24) pasos.push(`${porCrec >= 0 ? '+' : ''}${formatoNumero(porCrec, 1)} por el crecimiento de las ventas (${formatoPorcentaje(crec, 0)} en el año)`);
  const parteRec = ventas > 0 ? Math.min(1, recurrente / ventas) : 0;
  const porRec = limitar((parteRec - 0.3) * 4, -1, 2);
  mult += porRec;
  pasos.push(`${porRec >= 0 ? '+' : ''}${formatoNumero(porRec, 1)} porque el ${formatoPorcentaje(parteRec, 0)} de lo que facturás son abonos que se repiten`);
  const dep = dependenciaFundador(p, e);
  const porDep = -dep * 3;
  mult += porDep;
  if (dep > 0.05) pasos.push(`${formatoNumero(porDep, 1)} porque el ${formatoPorcentaje(dep, 0)} de la dirección pasa por vos (los clientes podrían irse con vos)`);
  const conc = concentracion(o).parte;
  const porConc = conc > 0.3 ? -(conc - 0.3) * 5 : 0;
  mult += porConc;
  if (porConc < 0) pasos.push(`${formatoNumero(porConc, 1)} porque un cliente es el ${formatoPorcentaje(conc, 0)} de lo facturado`);
  const porRep = (o.reputacion - 50) / 25;
  mult += porRep;
  pasos.push(`${porRep >= 0 ? '+' : ''}${formatoNumero(porRep, 1)} por la reputación (${formatoNumero(o.reputacion, 0)}/100)`);
  const humor = p.mundo.paises[e.pais].humorInversor;
  mult *= humor;
  pasos.push(`× ${formatoNumero(humor, 2)} por el humor de los compradores de empresas`);
  if (e.pais === 'AR') {
    mult *= 0.6;
    pasos.push('× 0,6 por riesgo país');
  }
  mult = limitar(mult, 2.5, 12);
  const valor = Math.max(redondear(ebitda * mult), redondear(recurrente * 0.8), activosNetos);
  pasos.push(`Múltiplo final: ${formatoNumero(mult, 1)} × EBITDA ${formatoMoneda(ebitda, moneda)} = ${formatoMoneda(redondear(ebitda * mult), moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const pj = personas(area(e, 'juniors'));
  const ps = personas(area(e, 'seniors'));
  const pg = personas(area(e, 'gerentes'));
  const adm = personas(area(e, 'administracion'));
  const total = pj + ps + pg + adm + e.equipo.ejecutivos.length + 1;
  const etapa = total <= 2 ? 0 : total <= 8 ? 1 : total <= 30 ? 2 : total <= 150 ? 3 : 4;
  const lugares = ['Un escritorio en casa', 'Una oficina chica', 'Oficina con salas de reunión', 'Varios pisos de oficinas', 'Sede propia'];
  const h = o.semana.horas;
  const ocup = (n: NivelServicio) => (h[n].disponibles > 0 ? limitar(h[n].facturables / h[n].disponibles, 0, 1) : 0);
  const fuera = e.rubro === 'consultora' ? 0.5 : 0;
  return {
    familia: 'servicios',
    etapa,
    lugar: lugares[etapa],
    personas: [
      // En la consultora la mitad del equipo está en las oficinas de los clientes.
      { rol: 'juniors', cantidad: Math.round(pj * (1 - fuera * ocup('junior'))), ocupacion: ocup('junior') },
      { rol: 'seniors', cantidad: Math.round(ps * (1 - fuera * ocup('senior'))), ocupacion: ocup('senior') },
      { rol: 'gerentes', cantidad: pg + (e.politicas.fundadorEnOperacion ? 1 : 0), ocupacion: ocup('gerente') },
      { rol: 'administracion', cantidad: adm + e.equipo.ejecutivos.length, ocupacion: 0.7 },
    ],
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: limitar(0.25 + (o.proyectos.length + o.propuestas.length) / 20, 0.2, 1),
    luces: true,
    temporada: 'normal',
    alerta: o.semana.sustituidas > 40 ? 'faltaGente' : null,
    tablero: [
      { etiqueta: 'Proyectos', valor: formatoNumero(o.proyectos.length) },
      { etiqueta: 'Propuestas', valor: formatoNumero(o.propuestas.length) },
      { etiqueta: 'Abonos', valor: formatoMoneda(ingresosRecurrentesMes(p, e, o), moneda) },
    ],
    extras: {
      rubro: e.rubro === 'consultora' ? 0 : e.rubro === 'agencia' ? 1 : 2,
      reuniones: Math.min(4, o.propuestas.filter((x) => x.estado === 'preparando').length),
      enClientes: e.rubro === 'consultora' ? Math.round((pj + ps) * fuera * ocup('senior')) : 0,
      // Los trofeos en el estante: solo si te presentás a festivales y tu trabajo es reconocido.
      premios: e.rubro === 'agencia' && (e.marketing.presupuestos['premios'] ?? 0) > 0 ? Math.max(0, Math.floor((o.reputacion - 55) / 10)) : 0,
    },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ultimo = o.meses[o.meses.length - 1];
  const ventasMes = e.libro.mes.movimientos.ventas ? -e.libro.mes.movimientos.ventas : 0;
  return {
    ventasUSD: aUSD(p, e.pais, Math.max(0, ventasMes)),
    clientes: o.clientes.length,
    proyectos: o.proyectos.length,
    ocupacion: ultimo && ultimo.horasDisponibles > 0 ? ultimo.horasFacturables / ultimo.horasDisponibles : 0,
    recurrente: ingresosRecurrentesMes(p, e, o),
    participacion: e.mercados[0]?.participacion ?? 0,
    reputacion: o.reputacion,
    cartera: horasCartera(o),
  };
}

function sobrecarga(_p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const h = o.semana.horas;
  // (la preparación de propuestas cuenta solo si se come horas que se podían facturar)
  const libres = o.semana.libresGerentes;
  const prep = (n: NivelServicio) => (n === 'gerente' ? Math.max(0, h[n].preparacion - libres * 0.7) : n === 'senior' ? h[n].preparacion : 0);
  const carga = (n: NivelServicio) => (h[n].disponibles > 0 ? (h[n].pedidas + prep(n)) / h[n].disponibles : h[n].pedidas > 0 ? 3 : 0);
  return {
    juniors: carga('junior'),
    seniors: carga('senior'),
    gerentes: carga('gerente'),
    administracion: totalPersonas(e) / Math.max(10, personas(area(e, 'administracion')) * 30),
  };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const fact = o.meses.slice(-3).reduce((s, m) => s + m.horasFacturables, 0);
  const disp = o.meses.slice(-3).reduce((s, m) => s + m.horasDisponibles, 0);
  return {
    clientes: o.clientes.length,
    proyectos: o.proyectos.length,
    proyectosGobierno: o.proyectos.filter((x) => x.origen === 'gobierno').length,
    proyectosExterior: o.proyectos.filter((x) => x.enDolares).length,
    cuentas: o.proyectos.filter((x) => x.recurrente).length,
    concentracion: concentracion(o).parte,
    reputacion: o.reputacion,
    ocupacion: disp > 0 ? fact / disp : 0,
    ocupacionBaja: disp > 0 ? Math.max(0, 0.65 - fact / disp) : 0,
    gerentes: personas(area(e, 'gerentes')),
    juniors: personas(area(e, 'juniors')),
    seniors: personas(area(e, 'seniors')),
    moralSeniors: area(e, 'seniors').moral,
    descontentoSeniors: Math.max(0, (65 - area(e, 'seniors').moral) / 35),
    clientesConAbono: o.proyectos.filter((x) => x.recurrente).length,
    sinSocioComercial: ejecutivo(e, 'comercial') ? 0 : 1,
    medios: aUSD(p, e.pais, mediosMes(o)),
    gastoPremios: aUSD(p, e.pais, e.marketing.presupuestos['premios'] ?? 0),
    propuestas: o.propuestas.length,
    automatizacion: o.automatizacion,
    precioCerrado: o.proyectos.filter((x) => x.cobro === 'fijo' || x.cobro === 'exito').length,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  switch (efecto) {
    case 'reputacion':
      o.reputacion = limitar(o.reputacion + valor, 0, 100);
      return null;
    case 'satisfaccionTodos':
      for (const c of o.clientes) c.satisfaccion = limitar(c.satisfaccion + valor, 0, 100);
      for (const pr of o.proyectos) pr.satisfaccion = limitar(pr.satisfaccion + valor, 0, 100);
      return null;
    case 'pedidosExtra':
      o.pedidosExtra += Math.max(0, Math.round(valor));
      return null;
    case 'recorte':
      o.recorte = Math.max(o.recorte, Math.round(valor));
      return null;
    case 'ia':
      o.iaExtra = limitar(o.iaExtra + valor, 0, 0.3);
      return null;
    case 'proyectoComplicado': {
      const pr = o.proyectos.filter((x) => !x.recurrente).reduce<ProyectoServicio | null>((m, x) => (!m || x.horasPresupuestadas > m.horasPresupuestadas ? x : m), null);
      if (!pr) return null;
      pr.horasNecesarias = Math.max(pr.horasNecesarias, pr.horasHechas) * (1 + Math.max(0, valor));
      return `El proyecto de ${pr.cliente} va a llevar ${formatoPorcentaje(valor, 0)} más de horas${pr.cobro === 'hora' ? ' (las paga el cliente, pero no le va a gustar)' : ' (y con precio cerrado, las ponés vos)'}.`;
    }
    case 'perderCuenta': {
      // El cliente más grande con abono cambia de proveedor (cambio de gerente, fusión, licitación).
      const pr = o.proyectos.filter((x) => x.recurrente).reduce<ProyectoServicio | null>((m, x) => (!m || x.monto > m.monto ? x : m), null);
      if (!pr) return null;
      o.proyectos = o.proyectos.filter((x) => x !== pr);
      o.mesActual.bajasCuentas++;
      return `Se va ${pr.cliente} (${formatoMoneda(aLocal(p, e, pr, pr.monto), moneda)} por mes).`;
    }
    case 'socioSeVa': {
      // Un gerente se va y se lleva clientes: los proyectos que manejaba se cortan.
      const a = area(e, 'gerentes');
      if (personas(a) <= 0) return null;
      a.personas.sort((x, y) => y.semanasExperiencia - x.semanasExperiencia);
      a.personas[0].cantidad--;
      a.personas = a.personas.filter((c) => c.cantidad > 0);
      a.bajasAnio++;
      let q = 0;
      const lleva = Math.max(1, Math.round(o.proyectos.length * valor));
      const quedan: ProyectoServicio[] = [];
      for (const pr of o.proyectos) {
        if (q < lleva && sucede(az, 0.6)) {
          q++;
          continue;
        }
        quedan.push(pr);
      }
      o.proyectos = quedan;
      return q > 0 ? `Se llevó ${formatoNumero(q)} ${q === 1 ? 'cliente' : 'clientes'}.` : 'No se llevó clientes.';
    }
    case 'perderSeniors': {
      // Un competidor ofrece más plata y se lleva parte del equipo con experiencia.
      const a = area(e, 'seniors');
      const total = personas(a);
      if (total <= 0) return null;
      let lleva = Math.max(1, Math.round(total * valor));
      a.personas.sort((x, y) => y.semanasExperiencia - x.semanasExperiencia);
      const q = lleva;
      for (const c of a.personas) {
        const r = Math.min(c.cantidad, lleva);
        c.cantidad -= r;
        lleva -= r;
        if (lleva <= 0) break;
      }
      a.personas = a.personas.filter((c) => c.cantidad > 0);
      a.bajasAnio += q;
      return `Se ${q === 1 ? 'fue 1 senior' : `fueron ${formatoNumero(q)} seniors`}: hasta que contrates, los proyectos van más lentos.`;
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
  for (const n of NIVELES) o.tarifas[n] = r(o.tarifas[n]);
  for (const pr of o.proyectos) {
    if (pr.medios) pr.medios = r(pr.medios);
    if (pr.enDolares) continue;
    for (const n of NIVELES) pr.tarifas[n] = r(pr.tarifas[n]);
    pr.monto = r(pr.monto);
    pr.facturado = r(pr.facturado);
  }
  for (const c of o.clientes) {
    c.facturado12 = r(c.facturado12);
    c.facturadoMes = r(c.facturadoMes);
    c.historia = c.historia.map(r);
  }
  o.semana.ingresos = r(o.semana.ingresos);
  for (const m of [...o.meses, o.mesActual]) {
    m.ingresosPropios = r(m.ingresosPropios);
    m.medios = r(m.medios);
    m.gastoAdquisicion = r(m.gastoAdquisicion);
  }
}

export const FAMILIA_SERVICIOS: ModuloFamilia = {
  id: 'servicios',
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
