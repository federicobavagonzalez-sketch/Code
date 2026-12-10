// Familia 4 · Industria manufacturera — Fábrica de aires acondicionados (I1) y Taller de confección (I2).
// Lo propio de la familia: una planta con líneas que tienen una capacidad máxima (minutos de trabajo
// por semana); el costo por unidad baja cuanto más se usa, porque la gente de cada línea cobra igual
// aunque la línea esté parada. Turnos que agregan capacidad sin invertir, con desgaste y recargo de noche.
// Insumos que tardan en llegar y siguen el precio de las materias primas (con contratos a precio fijo).
// Dos maneras de vender: con marca propia (fabricar para stock, cadenas y mayoristas que pagan a 60–90
// días, y la temporada) o para otras marcas (pedidos con fecha de entrega y multa si llegás tarde).

import { PAISES } from '../../datos/paises';
import type { DatosAbastecimiento, DatosLineaIndustria, DatosProductoIndustria, DatosRubroIndustria, MateriaId } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, datosPais, deUSD, desdeUSD, fechaDe, importadoUSD, limitar, monedaDe, nuevoId, RUBROS, sueldoMercado } from '../contexto';
import { elegirConPeso, entre, enteroEntre, normal, poisson, siguiente, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA, SEMANAS_POR_ANIO } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia, factorVerano } from '../mundo/economia';
import { area, areaDelFundador, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento } from '../empresa/marketing';
import { adelantable, adelantarCobros, comprarBien, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { CompraInsumo, Empresa, EstadoIndustria, EstadoPartida, LineaIndustria, MesIndustria, PedidoCliente, ProductoIndustria, SemanaIndustria, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

/** Minutos de trabajo de una persona en un turno por semana (40 horas). */
export const MINUTOS_TURNO = 2_400;

export function datosRubro(e: Empresa): DatosRubroIndustria {
  return RUBROS[e.rubro] as DatosRubroIndustria;
}

function op(e: Empresa): EstadoIndustria {
  if (e.operacion.tipo !== 'industria') throw new Error('La empresa no es una fábrica');
  return e.operacion;
}

export function datosProducto(e: Empresa, id: string): DatosProductoIndustria {
  const d = datosRubro(e).productos.find((x) => x.id === id);
  if (!d) throw new Error(`Producto desconocido: ${id}`);
  return d;
}

export function datosAbastecimiento(e: Empresa, id: string): DatosAbastecimiento {
  const D = datosRubro(e);
  return D.abastecimiento.find((x) => x.id === id) ?? D.abastecimiento[0];
}

export function datosLinea(e: Empresa, l: LineaIndustria): DatosLineaIndustria {
  return datosRubro(e).lineas[l.tipo];
}

export function activos(o: EstadoIndustria): ProductoIndustria[] {
  return o.productos.filter((x) => x.estado === 'activo');
}

/** Líneas terminadas (aunque estén paradas por una rotura). */
export function lineasListas(o: EstadoIndustria): LineaIndustria[] {
  return o.lineas.filter((l) => l.semanasObra <= 0);
}

function mesVacio(): MesIndustria {
  return { ventas: 0, costoMateriales: 0, garantias: 0, energia: 0, sueldosPlanta: 0, unidades: 0, fabricadas: 0, fallas: 0, minutosDisponibles: 0, minutosUsados: 0, pedidosEntregados: 0, pedidosATiempo: 0, liquidado: 0 };
}

function semanaVacia(): SemanaIndustria {
  return { minutosDisponibles: 0, minutosUsados: 0, fabricadas: 0, vendidas: 0, pedidas: 0, ventas: 0, costoMateriales: 0, garantias: 0, energia: 0, fallas: 0, dotacion: 1, temporada: 'normal', porCanal: {} };
}

function sdaDe(semana: number): number {
  return ((semana % SEMANAS_POR_ANIO) + SEMANAS_POR_ANIO) % SEMANAS_POR_ANIO;
}

// ---------------- Precios y costos ----------------

/** Precio de lista de las otras marcas (lo que se considera "normal" para ese producto en el país). */
export function precioReferencia(p: EstadoPartida, e: Empresa, id: string): Centavos {
  const D = datosRubro(e);
  const usd = datosProducto(e, id).precioUSD * D.ajusteSegmento[e.segmento].precio * D.precioPais[e.pais];
  return redondear(D.precioComo === 'importado' ? importadoUSD(p, e.pais, usd) : desdeUSD(p, e.pais, usd, 'indumentaria'));
}

/** Precio de cada materia prima hoy, con la parte que está fijada por contrato. */
export function indiceMateria(o: EstadoIndustria, m: MateriaId): number {
  const spot = o.materias[m] ?? 1;
  const f = o.cobertura.semanas > 0 ? o.cobertura.fraccion : 0;
  return f > 0 ? f * (o.cobertura.precios[m] ?? spot) + (1 - f) * spot : spot;
}

/** Cuánto cambia el costo del insumo de un producto por las materias primas (1 = precio de referencia). */
export function factorMaterias(o: EstadoIndustria, d: DatosProductoIndustria, ab: DatosAbastecimiento): number {
  let f = 1;
  for (const [m, parte] of Object.entries(d.materias) as [MateriaId, number][]) f += parte * ab.materias * (indiceMateria(o, m) - 1);
  return Math.max(0.3, f);
}

/** Costo del insumo principal por unidad (kit o tela), según de dónde se compra. */
export function costoInsumo(p: EstadoPartida, e: Empresa, id: string, abId?: string): Centavos {
  const o = op(e);
  const D = datosRubro(e);
  const d = datosProducto(e, id);
  const ab = datosAbastecimiento(e, abId ?? o.abastecimiento);
  const usd = d.insumoUSD * D.ajusteSegmento[e.segmento].insumo * ab.costo * factorMaterias(o, d, ab) * (1 - bonusCargo(e, 'finanzas') * 0.03) * (1 - p.fundador.contactos.proveedores / 2500);
  const importado = ab.importado > 0 ? importadoUSD(p, e.pais, usd * ab.importado) * D.arancelInsumos[e.pais] * (1 + o.efectos.arancel) : 0;
  const local = ab.importado < 1 ? desdeUSD(p, e.pais, usd * (1 - ab.importado), D.nivelLocal) : 0;
  return redondear(importado + local);
}

/** Otros materiales por unidad (gas, caños, embalaje, avíos), que se compran acá a medida que se usan. */
export function costoOtros(p: EstadoPartida, e: Empresa, id: string): Centavos {
  const D = datosRubro(e);
  return redondear(desdeUSD(p, e.pais, datosProducto(e, id).otrosUSD * D.ajusteSegmento[e.segmento].insumo, D.nivelLocal));
}

/** Minutos de trabajo de una unidad (en una línea manual con gente con experiencia). */
export function minutosUnidad(e: Empresa, id: string): number {
  const o = op(e);
  const D = datosRubro(e);
  const ab = datosAbastecimiento(e, o.abastecimiento);
  return datosProducto(e, id).minutos * D.ajusteSegmento[e.segmento].minutos + (o.integrado && ab.minutosExtra > 0 ? ab.minutosExtra : 0);
}

/** Lo que cuesta la energía: un kWh hoy. */
function precioKwh(p: EstadoPartida, e: Empresa): Centavos {
  return deUSD(p, e.pais, datosRubro(e).energiaKwhUSD[e.pais]);
}

/**
 * Lo que le cuesta armar una unidad a una planta típica del país con una línea manual (sin los kits, que manda
 * el cliente): la gente de la línea y de control, el galpón, la luz, el mantenimiento y los materiales chicos.
 * Es la base de la tarifa de fasón.
 */
export function costoFason(p: EstadoPartida, e: Empresa, id: string): { insumo: Centavos; mano: Centavos; planta: Centavos; otros: Centavos; total: Centavos; unidadesMes: number } {
  const D = datosRubro(e);
  const dl = D.lineas.manual;
  // Una planta típica no está llena todo el año: se toma un 85% de uso.
  const unidadesMes = Math.max(1, (dl.personasPorTurno * dl.rinde * MINUTOS_TURNO * SEMANAS_POR_ANIO * 0.85) / 12 / Math.max(1, minutosUnidad(e, id)));
  const pais = PAISES[e.pais];
  const sueldo = sueldoMercado(p, e.pais, D.areas[0].puesto) * (1 + pais.impuestos.cargasSociales) * (pais.aguinaldo ? 13 / 12 : 1);
  const mano = redondear(((dl.personasPorTurno + D.controlCalidad.normal.personasPorLinea) * sueldo) / unidadesMes);
  const fijos =
    desdeUSD(p, e.pais, D.arranques[0].alquilerUSD, 'alquileres') +
    deUSD(p, e.pais, dl.energiaMesUSD * (D.energiaKwhUSD[e.pais] / D.energiaKwhUSD.US)) +
    desdeUSD(p, e.pais, D.mantenimiento.preventivoMesUSD + D.seguroMesUSD, 'servicios');
  const planta = redondear(fijos / unidadesMes);
  const otros = costoOtros(p, e, id);
  // Si la fábrica pone el insumo, se cobra lo que cuesta comprado en el país (la forma típica de abastecerse).
  const insumo = D.pedidos.insumoDelCliente ? 0 : costoInsumo(p, e, id, D.abastecimiento[0].id);
  return { insumo, mano, planta, otros, total: insumo + mano + planta + otros, unidadesMes };
}

/** Lo que cobra la fábrica por un pedido de otra marca (precio por unidad, antes de lo que ajusta cada cliente). */
export function precioPedido(p: EstadoPartida, e: Empresa, id: string): Centavos {
  return redondear(costoFason(p, e, id).total * (1 + datosRubro(e).pedidos.margenFason[e.pais]));
}

// ---------------- Calidad y fallas ----------------

/** Calidad de lo que sale de la planta (0 a 100). */
export function calidadPlanta(p: EstadoPartida, e: Empresa): { valor: number; pasos: string[] } {
  const o = op(e);
  const D = datosRubro(e);
  const base = 55 + D.ajusteSegmento[e.segmento].calidad;
  const control = o.control === 'estricto' ? 5 : o.control === 'basico' ? -5 : 0;
  const jefe = bonusCargo(e, 'calidad') * 6;
  const auto = lineasListas(o).some((l) => l.tipo === 'automatica') ? 3 : 0;
  const rep = (o.reputacion - 0.5) * 10;
  let diseno = 0;
  if (o.modo === 'stock' && e.rubro === 'indumentaria') {
    const cap = capacidadArea(p, e, 'diseno').valor;
    diseno = limitar(cap * 3, 0, 8) - 3;
  }
  const sabe = e.politicas.fundadorEnOperacion ? limitar((p.fundador.conocimiento.industria - 40) / 10, -2, 4) : 0;
  // Pagar menos que el mercado en la planta: la gente rota más y trabaja con menos cuidado.
  const sueldo = -Math.round(sueldoBajoPlanta(e) * 25);
  const valor = limitar(base + control + jefe + auto + rep + diseno + sabe + sueldo, 20, 95);
  const pasos = [
    `Producto ${e.segmento}: ${formatoNumero(base, 0)}`,
    ...(control !== 0 ? [`${control > 0 ? '+' : '−'} ${Math.abs(control)} por el control de calidad ${o.control}`] : []),
    ...(jefe > 0 ? [`+ ${formatoNumero(jefe, 0)} por tu jefe de calidad`] : []),
    ...(auto > 0 ? ['+ 3 por la línea automática (sale todo más parejo)'] : []),
    ...(Math.abs(rep) >= 0.5 ? [`${rep > 0 ? '+' : '−'} ${formatoNumero(Math.abs(rep), 0)} por lo que se dice de tu fábrica (fallas y entregas)`] : []),
    ...(diseno !== 0 ? [`${diseno > 0 ? '+' : '−'} ${formatoNumero(Math.abs(diseno), 0)} por el diseño de la colección`] : []),
    ...(sabe !== 0 ? [`${sabe > 0 ? '+' : '−'} ${formatoNumero(Math.abs(sabe), 0)} por lo que sabés del oficio`] : []),
    ...(sueldo < 0 ? [`− ${formatoNumero(-sueldo, 0)} porque en la planta pagás menos que el mercado (la gente rota y trabaja con menos cuidado; salen más fallas)`] : []),
    `Calidad: ${formatoNumero(valor, 0)} (las otras marcas tienen entre ${D.calidadCompetidores[0]} y ${D.calidadCompetidores[1]})`,
  ];
  return { valor, pasos };
}

/** Personas de control de calidad que hacen falta y cuántas hay. */
function coberturaCalidad(p: EstadoPartida, e: Empresa): number {
  const o = op(e);
  const nec = lineasListas(o).length * datosRubro(e).controlCalidad[o.control].personasPorLinea * o.turnos;
  if (nec <= 0) return 1;
  return limitar(capacidadArea(p, e, 'calidad').valor / nec, 0, 1);
}

/** Cuánto por debajo del mercado se le paga a la gente de la planta (0 si se paga lo que corresponde o más). */
export function sueldoBajoPlanta(e: Empresa): number {
  const a = e.equipo.areas.find((x) => x.id === 'produccion');
  return a ? Math.max(0, 1 - a.nivelSueldo) : 0;
}

/** Parte de lo vendido que vuelve en garantía. */
export function tasaFalla(p: EstadoPartida, e: Empresa, id: string): number {
  const o = op(e);
  const D = datosRubro(e);
  const listas = lineasListas(o);
  const fLinea = listas.length > 0 ? listas.reduce((s, l) => s + datosLinea(e, l).falla * (1 + l.desgaste * 0.8), 0) / listas.length : 1;
  const cob = coberturaCalidad(p, e);
  return Math.min(0.5, datosProducto(e, id).falla * D.controlCalidad[o.control].falla * fLinea * (1 + (1 - cob) * 0.8) * (1 - bonusCargo(e, 'calidad') * 0.25) * (o.efectos.retiro > 0 ? 2 : 1) * (o.turnos === 3 ? 1.1 : 1) * (1 + sueldoBajoPlanta(e) * 2));
}

function costoGarantia(p: EstadoPartida, e: Empresa, id: string): Centavos {
  return redondear(desdeUSD(p, e.pais, datosProducto(e, id).garantiaUSD * datosRubro(e).ajusteSegmento[e.segmento].insumo, 'servicios'));
}

// ---------------- Capacidad ----------------

function factorTurnos(e: Empresa, turnos: number): number {
  const noche = datosRubro(e).turnoNoche.rinde;
  return Math.min(turnos, 2) + (turnos >= 3 ? noche : 0);
}

/** Gente que hace falta en las líneas (todas las de cada turno). */
export function genteNecesaria(o: EstadoIndustria, e: Empresa, incluirObra = false): number {
  return o.lineas.filter((l) => l.semanasObra <= (incluirObra ? 3 : 0)).reduce((s, l) => s + datosLinea(e, l).personasPorTurno, 0) * o.turnos;
}

/** Minutos de trabajo útil por semana que da la planta (con la gente que hay de verdad). */
export function capacidad(p: EstadoPartida, e: Empresa): { minutos: number; dotacion: number; pasos: string[] } {
  const o = op(e);
  const nec = genteNecesaria(o, e);
  const gente = capacidadArea(p, e, 'produccion', bonusCargo(e, 'planta')).valor;
  const dotacion = nec > 0 ? limitar(gente / nec, 0, 1.1) : 0;
  const ft = factorTurnos(e, o.turnos);
  let minutos = 0;
  const pasos: string[] = [];
  for (const l of lineasListas(o)) {
    const dl = datosLinea(e, l);
    const m = l.parada > 0 ? 0 : dl.personasPorTurno * dl.rinde * MINUTOS_TURNO * ft * (1 - l.desgaste * 0.15);
    minutos += m;
    pasos.push(`${dl.nombre}${l.parada > 0 ? ' (parada por una rotura)' : ''}: ${dl.personasPorTurno} personas × ${formatoNumero(MINUTOS_TURNO)} minutos × rinde ${formatoNumero(dl.rinde, 2)} × ${formatoNumero(ft, 2)} turnos${l.desgaste > 0.05 ? ` × desgaste ${formatoNumero(1 - l.desgaste * 0.15, 2)}` : ''} = ${formatoNumero(m)} minutos`);
  }
  const ef = o.efectos;
  const extra = (ef.huelga > 0 ? 0.15 : 1) * (ef.corte > 0 ? 0.6 : 1);
  minutos *= Math.min(1, dotacion) * extra;
  pasos.push(`× gente que hay (${formatoNumero(gente, 1)} de ${formatoNumero(nec)} que hacen falta, contando la experiencia): ${formatoNumero(Math.min(1, dotacion), 2)}`);
  if (ef.huelga > 0) pasos.push('× 0,15 por la huelga');
  if (ef.corte > 0) pasos.push('× 0,6 por los cortes de energía');
  pasos.push(`= ${formatoNumero(minutos)} minutos por semana`);
  return { minutos, dotacion, pasos };
}

/** Minutos por semana que va a tener la planta (para prometer fechas): las líneas en obra cuentan desde que terminan. */
function capacidadFutura(e: Empresa, o: EstadoIndustria, semanasDesdeHoy: number): number {
  const ft = factorTurnos(e, o.turnos);
  let m = 0;
  for (const l of o.lineas) {
    if (l.semanasObra > semanasDesdeHoy - 3) continue; // tres semanas para arrancar después de la obra
    const dl = datosLinea(e, l);
    m += dl.personasPorTurno * dl.rinde * MINUTOS_TURNO * ft * 0.8;
  }
  return m;
}

/** Unidades por semana de un producto que saca una línea a un turno. */
function unidadesLineaTurno(e: Empresa, o: EstadoIndustria, id: string): number {
  const tipo = o.lineas[0]?.tipo ?? 'manual';
  const dl = datosRubro(e).lineas[tipo];
  return (dl.personasPorTurno * dl.rinde * MINUTOS_TURNO) / Math.max(1, minutosUnidad(e, id));
}

// ---------------- Demanda (marca propia) ----------------

const NORMA_VERANO: Record<'norte' | 'sur', number> = { norte: 0, sur: 0 };

function curvaVerano(v: number): number {
  return 0.45 + 1.6 * Math.pow(v, 1.5);
}

/** Ventanas de venta de cada temporada (ropa): semana del año en que empieza y termina. */
export function ventanaTemporada(e: Empresa, t: 'frio' | 'calor'): [number, number] {
  const sur = PAISES[e.pais].hemisferio === 'sur';
  if (t === 'frio') return sur ? [6, 22] : [30, 46];
  return sur ? [30, 46] : [4, 20];
}

function enVentana(sda: number, v: [number, number]): boolean {
  return sda >= v[0] && sda <= v[1];
}

/** Cuánto se vende de un producto según la semana del año (1 = semana promedio). */
export function estacionalidad(e: Empresa, d: DatosProductoIndustria, sda: number): number {
  const D = datosRubro(e);
  if (D.estacionalidad === 'verano') {
    const h = PAISES[e.pais].hemisferio;
    if (NORMA_VERANO[h] === 0) {
      let s = 0;
      for (let k = 0; k < SEMANAS_POR_ANIO; k++) s += curvaVerano(factorVerano(h, k));
      NORMA_VERANO[h] = s / SEMANAS_POR_ANIO;
    }
    return curvaVerano(factorVerano(h, sda)) / NORMA_VERANO[h];
  }
  if (!d.temporada) return 1;
  return enVentana(sda, ventanaTemporada(e, d.temporada)) ? 2.8 : 0.12;
}

/** Cuánto te ven los compradores: la marca, estar en las cadenas o mayoristas y tus vendedores. */
export function conocimientoEfectivo(p: EstadoPartida, e: Empresa): number {
  const o = op(e);
  const D = datosRubro(e);
  let k = e.marketing.conocimiento;
  for (const c of D.canalesVenta) if (o.canales[c.id]?.estado === 'activo') k += c.presencia;
  k += Math.min(0.08, capacidadArea(p, e, 'ventas', bonusCargo(e, 'comercial')).valor * 0.015) + bonusCargo(e, 'comercial') * 0.03;
  return limitar(k, 0.001, 1);
}

/** Parte del mercado a la que llegan tus canales activos. */
export function alcanceCanales(e: Empresa): number {
  const o = op(e);
  return Math.min(0.95, datosRubro(e).canalesVenta.reduce((s, c) => s + (o.canales[c.id]?.estado === 'activo' ? c.alcance : 0), 0));
}

/** Atractivo de las otras marcas (más el de las importadas y las que no seguimos de cerca). */
function atractivoCompetencia(e: Empresa): number {
  const o = op(e);
  const D = datosRubro(e);
  let s = 0;
  for (const c of competidoresActivos(e.mercados[0])) s += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, D.elasticidad[e.segmento]);
  return s * 2 * (1 + o.efectos.importados);
}

/** Ventas esperadas de un producto en una semana del año (sin el azar). */
export function demandaEsperada(p: EstadoPartida, e: Empresa, prod: ProductoIndustria, sda: number, k?: number, atrComp?: number): number {
  const o = op(e);
  const D = datosRubro(e);
  const d = datosProducto(e, prod.id);
  const ep = p.mundo.paises[e.pais];
  const alc = alcanceCanales(e);
  if (alc <= 0) return 0;
  const cal = calidadPlanta(p, e).valor;
  const atrUs = atractivo({ calidad: cal, precioRelativo: prod.precio / Math.max(1, precioReferencia(p, e, prod.id)), conocimiento: k ?? conocimientoEfectivo(p, e) }, D.elasticidad[e.segmento]);
  const comp = atrComp ?? atractivoCompetencia(e);
  const parte = atrUs / Math.max(1e-9, atrUs + comp);
  const moda = d.temporada && o.efectos.semanasModa > 0 ? 1 + o.efectos.moda : 1;
  const cert = o.efectos.certificacion > 0 ? 0.7 : 1;
  return (D.mercadoAnual[e.pais] / SEMANAS_POR_ANIO) * D.pesoSegmento[e.segmento] * d.peso * estacionalidad(e, d, sda) * efectoEconomia(ep, D.sensibilidad.economia) * alc * parte * moda * cert;
}

/** Ventas esperadas de un producto entre dos semanas. */
export function esperadas(p: EstadoPartida, e: Empresa, prod: ProductoIndustria, desde: number, semanas: number): number {
  const k = conocimientoEfectivo(p, e);
  const comp = atractivoCompetencia(e);
  const base = demandaEsperada(p, e, prod, sdaDe(desde), k, comp);
  const d = datosProducto(e, prod.id);
  const est0 = Math.max(0.05, estacionalidad(e, d, sdaDe(desde)));
  let total = 0;
  for (let s = 0; s < semanas; s++) total += (base / est0) * estacionalidad(e, d, sdaDe(desde + s));
  return total;
}

// ---------------- Stock e insumos ----------------

function agregar(x: { unidades: number; valor: Centavos }, unidades: number, valor: Centavos): void {
  x.unidades += unidades;
  x.valor += valor;
}

function sacar(x: { unidades: number; valor: Centavos }, unidades: number): Centavos {
  if (unidades <= 0 || x.unidades <= 0) return 0;
  const u = Math.min(unidades, x.unidades);
  const v = u === x.unidades ? x.valor : redondear((x.valor * u) / x.unidades);
  x.unidades -= u;
  x.valor -= v;
  return v;
}

export function enCamino(o: EstadoIndustria, id: string): number {
  return o.compras.filter((x) => x.productoId === id).reduce((s, x) => s + x.unidades, 0);
}

/** Gasto mensual de la empresa (promedio de los últimos 3 meses). */
function gastoMensual(e: Empresa): Centavos {
  const meses = e.historial.slice(-3);
  return meses.length ? estadoResultados(sumarMovimientos(meses)).gastosOperativos / meses.length : 0;
}

let partidaActual: EstadoPartida | null = null;
function adelantableNeto(e: Empresa): Centavos {
  return partidaActual ? adelantable(partidaActual, e).neto * 0.9 : 0;
}

/** Plata que se puede comprometer en insumos sin quedarse sin caja. */
export function disponibleParaInsumos(e: Empresa): Centavos {
  const o = op(e);
  const sal = e.libro.saldos;
  const aPagar = Math.max(0, -(sal.cuentasPorPagar + sal.sueldosAPagar + sal.cargasAPagar + sal.aguinaldoAPagar + sal.impuestosAPagar + sal.ivaAPagar));
  const restos = o.compras.reduce((s, x) => s + x.unidades * x.costoUnitario - x.adelanto, 0);
  // Lo que van a pagar los clientes también cuenta: entero si el banco lo adelanta, a medias si no.
  const aCobrar = e.politicas.adelantarCobros ? adelantableNeto(e) : Math.max(0, sal.cuentasPorCobrar) * 0.5;
  return redondear(Math.max(0, sal.caja - aPagar - restos - gastoMensual(e) * (e.politicas.adelantarCobros ? 0.6 : 1.2) + aCobrar));
}

function comprar(p: EstadoPartida, e: Empresa, o: EstadoIndustria, id: string, unidades: number, alCierre = false): CompraInsumo | null {
  unidades = Math.max(0, Math.round(unidades));
  if (unidades <= 0) return null;
  const ab = datosAbastecimiento(e, o.abastecimiento);
  const costoUnitario = costoInsumo(p, e, id);
  const adelanto = redondear(unidades * costoUnitario * ab.adelanto);
  const D = datosRubro(e);
  const que = D.nivelLocal === 'indumentaria' ? 'tela' : 'kits';
  if (adelanto > 0 && e.politicas.adelantarCobros && e.libro.saldos.caja < adelanto * 1.3) adelantarCobros(p, e, redondear(adelanto * 1.3 - e.libro.saldos.caja));
  if (adelanto > 0) gastar(p, e, 'inventario', adelanto, `${ab.adelanto >= 1 ? 'Pago' : 'Adelanto'} de ${que}: ${formatoNumero(unidades)} ${datosProducto(e, id).corto} (en camino)`, { iva: true });
  const c: CompraInsumo = { id: nuevoId(p, 'ci'), productoId: id, unidades, costoUnitario, semanaLlegada: p.semana + ab.semanas + (alCierre ? 1 : 0), adelanto, abastecimiento: ab.id };
  o.compras.push(c);
  return c;
}

function recibir(p: EstadoPartida, e: Empresa, o: EstadoIndustria, c: CompraInsumo): void {
  const prod = o.productos.find((x) => x.id === c.productoId);
  if (!prod) return;
  const ab = datosAbastecimiento(e, c.abastecimiento);
  const total = c.unidades * c.costoUnitario;
  const resto = total - c.adelanto;
  const D = datosRubro(e);
  const que = D.nivelLocal === 'indumentaria' ? 'la tela' : 'los kits';
  if (resto > 0 && ab.plazoSemanas <= 0 && e.politicas.adelantarCobros && e.libro.saldos.caja < resto * 1.3) adelantarCobros(p, e, redondear(resto * 1.3 - e.libro.saldos.caja));
  if (resto > 0) gastar(p, e, 'inventario', resto, `Llegan ${que}: ${formatoNumero(c.unidades)} ${datosProducto(e, c.productoId).corto}${ab.plazoSemanas > 0 ? ` (se paga a ${ab.plazoSemanas * 7} días)` : ''}`, { iva: true, plazoSemanas: ab.plazoSemanas });
  agregar(prod.insumo, c.unidades, total);
  prod.avisoCaja = false;
}

/** Compra mínima de insumo de un producto. */
export function minimoCompra(e: Empresa, o: EstadoIndustria, id: string): number {
  const ab = datosAbastecimiento(e, o.abastecimiento);
  return Math.max(50, Math.round((unidadesLineaTurno(e, o, id) * ab.minimoSemanas) / 50) * 50);
}

/** Unidades por semana que se quieren fabricar de cada producto (antes de ver si alcanzan los minutos y el insumo). */
export function planSemana(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const plan: Record<string, number> = {};
  if (o.modo === 'pedido') {
    // Se fabrica lo que falta de los pedidos aceptados, del que vence primero al último.
    const falta: Record<string, number> = {};
    for (const x of o.pedidos) if (x.estado === 'aceptado') falta[x.productoId] = (falta[x.productoId] ?? 0) + x.unidades;
    for (const prod of o.productos) plan[prod.id] = Math.max(0, (falta[prod.id] ?? 0) - prod.stock.unidades);
    return plan;
  }
  for (const prod of activos(o)) {
    if (!o.plan.auto) {
      plan[prod.id] = Math.max(0, Math.round(prod.plan));
      continue;
    }
    const objetivo = esperadas(p, e, prod, p.semana + 1, o.plan.cobertura);
    const ahora = esperadas(p, e, prod, p.semana, 1);
    plan[prod.id] = Math.max(0, Math.round(objetivo - prod.stock.unidades + ahora));
  }
  return plan;
}

/** Lo que conviene encargar de insumo de un producto (0 si alcanza). */
export function sugerenciaCompra(p: EstadoPartida, e: Empresa, prod: ProductoIndustria): number {
  const o = op(e);
  const ab = datosAbastecimiento(e, o.abastecimiento);
  const hay = prod.insumo.unidades + enCamino(o, prod.id);
  if (o.modo === 'pedido') {
    const falta = o.pedidos.filter((x) => x.estado === 'aceptado' && x.productoId === prod.id).reduce((s, x) => s + x.unidades, 0) - prod.stock.unidades;
    const u = falta - hay;
    return u > 0 ? Math.max(u, Math.min(minimoCompra(e, o, prod.id), u * 1.5)) : 0;
  }
  // Ritmo de fabricación: lo que se vende en promedio en el próximo medio año, sin pasarse de lo que da la planta.
  const cap = capacidadFutura(e, o, ab.semanas) / Math.max(1, minutosUnidad(e, prod.id));
  const parte = activos(o).length > 0 ? 1 / activos(o).length : 1;
  const ritmo = Math.min(cap * Math.max(parte, 0.5), esperadas(p, e, prod, p.semana, 26) / 26);
  const sobra = Math.max(0, prod.stock.unidades - esperadas(p, e, prod, p.semana, ab.semanas + 4));
  // Mientras la línea está en obra no se gasta insumo: no tiene sentido llenar el galpón de cajas.
  const arranca = o.lineas.length > 0 ? Math.min(...o.lineas.map((l) => Math.max(0, l.semanasObra))) : 0;
  const punto = ritmo * Math.max(0, ab.semanas + 2 - arranca) - sobra;
  if (hay >= punto) return 0;
  return Math.max(minimoCompra(e, o, prod.id), Math.round(ritmo * Math.max(0, ab.semanas + 6 - arranca) - hay - sobra));
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoIndustria {
  const D = datosRubro(e);
  const arranque = D.arranques.find((x) => x.id === opc.formato) ?? D.arranques[0];
  const modo = e.modelo === D.modeloStock ? 'stock' : 'pedido';
  e.mercados.push(crearMercado(p, az, `${D.nombre} en ${datosPais(e.pais).nombre}`, D.nombresCompetidores, D.competidores, D.calidadCompetidores, 0, e.pais === 'US' ? 30_000_000 : 5_000_000));
  const iniciales = D.productosIniciales[modo];
  const productos: ProductoIndustria[] = D.productos.map((d) => ({
    id: d.id,
    estado: iniciales.includes(d.id) ? 'activo' : 'pausado',
    semanasDesarrollo: iniciales.includes(d.id) ? 0 : -1,
    precio: precioReferenciaInicial(p, e, D, d),
    stock: { unidades: 0, valor: 0 },
    insumo: { unidades: 0, valor: 0 },
    plan: 0,
    ritmo: 0,
    fabricadas: 0,
    vendidas: 0,
    pedidas: 0,
    sinStock: 0,
    avisoCaja: false,
  }));
  const materias: Partial<Record<string, number>> = {};
  for (const m of D.materias) materias[m.id] = 1;
  const canales: EstadoIndustria['canales'] = {};
  D.canalesVenta.forEach((c, i) => {
    canales[c.id] = modo === 'stock' && i < 2 ? { estado: i === 0 ? 'negociando' : 'activo', semanas: i === 0 ? c.negociacion : 0 } : { estado: 'no', semanas: 0 };
  });
  const dl = D.lineas[arranque.linea];
  return {
    tipo: 'industria',
    modo,
    arranque: arranque.id,
    lineas: [{ id: nuevoId(p, 'li'), tipo: arranque.linea, semanasObra: dl.semanasObra, desgaste: 0, parada: 0 }],
    galpon: { maxLineas: arranque.maxLineas, alquilerUSD: arranque.alquilerUSD, semanasObra: 0 },
    turnos: 1,
    mantenimiento: true,
    control: 'normal',
    abastecimiento: D.abastecimiento[0].id,
    semanasIntegracion: 0,
    integrado: false,
    materias,
    cobertura: { fraccion: 0, precios: {}, semanas: 0, renovar: false },
    productos,
    compras: [],
    pedidos: [],
    canales,
    autoAceptar: true,
    plan: { auto: true, cobertura: D.estacionalidad === 'verano' ? 16 : 8 },
    comprasAuto: true,
    reputacion: 0.5,
    tasaFallas: 0,
    efectos: { huelga: 0, corte: 0, retiro: 0, descuentoCadena: 0, semanasDescuento: 0, certificacion: 0, arancel: 0, moda: 0, semanasModa: 0, importados: 0 },
    semana: semanaVacia(),
    mesActual: mesVacio(),
    meses: [],
  };
}

function precioReferenciaInicial(p: EstadoPartida, e: Empresa, D: DatosRubroIndustria, d: DatosProductoIndustria): Centavos {
  const usd = d.precioUSD * D.ajusteSegmento[e.segmento].precio * D.precioPais[e.pais];
  return redondear(D.precioComo === 'importado' ? importadoUSD(p, e.pais, usd) : desdeUSD(p, e.pais, usd, 'indumentaria'));
}

export function costoLinea(p: EstadoPartida, e: Empresa, tipo: 'manual' | 'automatica'): { maquinas: Centavos; obra: Centavos } {
  const dl = datosRubro(e).lineas[tipo];
  return { maquinas: redondear(importadoUSD(p, e.pais, dl.maquinasUSD)), obra: redondear(desdeUSD(p, e.pais, dl.obraUSD, 'obras')) };
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const o = op(e);
  const D = datosRubro(e);
  const l = o.lineas[0];
  const c = costoLinea(p, e, l.tipo);
  comprarBien(p, e, D.lineas[l.tipo].nombre, c.maquinas, 120, { iva: true });
  comprarBien(p, e, 'Obra en el galpón (instalación eléctrica, piso y oficinas)', c.obra, 120, { iva: true });
  area(e, 'ventas').objetivo = D.vendedoresIniciales;
  // Las fábricas viven adelantando lo que les deben las cadenas y los mayoristas (descuento de facturas).
  e.politicas.adelantarCobros = true;
  if (o.modo === 'stock' && e.rubro === 'indumentaria') area(e, 'diseno').objetivo = 1;
  // Marca propia: se encarga el primer insumo para que llegue cuando termina la obra.
  if (o.modo === 'stock') for (const prod of activos(o)) comprar(p, e, o, prod.id, minimoCompra(e, o, prod.id));
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  partidaActual = p;
  const sucesos: Suceso[] = [];
  const o = op(e);
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const sda = fechaDe(p).semanaDelAnio;
  const ef = o.efectos;

  // 1) Obras, productos en desarrollo, piezas propias y efectos que se van pasando.
  for (const l of o.lineas) {
    if (l.semanasObra > 0 && --l.semanasObra === 0) {
      sucesos.push({ tipo: 'empresa', titulo: `Lista la ${datosLinea(e, l).nombre.toLowerCase()}`, texto: o.modo === 'stock' ? 'La línea ya puede fabricar. La gente de producción se contrata sola con los turnos; si no hay insumos, la línea espera.' : 'La línea ya puede fabricar los pedidos que aceptaste. La gente de producción se contrata sola con los turnos.', frena: e.primeraVenta === null });
    }
    if (l.parada > 0) l.parada--;
  }
  if (o.galpon.semanasObra > 0 && --o.galpon.semanasObra === 0) sucesos.push({ tipo: 'empresa', titulo: 'Terminó la ampliación del galpón', texto: `Ahora entran ${o.galpon.maxLineas} líneas.`, frena: false });
  if (o.semanasIntegracion > 0 && --o.semanasIntegracion === 0) {
    o.integrado = true;
    sucesos.push({ tipo: 'empresa', titulo: 'Ya fabricás tus piezas', texto: 'Las máquinas para doblar caños, armar serpentinas y estampar gabinetes están funcionando. Podés pasar a comprar solo compresores y plaquetas.', frena: false });
  }
  for (const prod of o.productos) {
    if (prod.estado !== 'desarrollo') continue;
    if (--prod.semanasDesarrollo <= 0) {
      prod.semanasDesarrollo = 0;
      prod.estado = 'activo';
      sucesos.push({ tipo: 'empresa', titulo: `Listo: ${datosProducto(e, prod.id).nombre.toLowerCase()}`, texto: o.modo === 'stock' ? `Ya se puede fabricar y vender. ${o.comprasAuto ? 'Se encargan solos los insumos' : 'Encargá los insumos'}.` : 'Ya lo podés ofrecer: empiezan a llegar pedidos de este producto.', frena: false });
    }
  }
  for (const k of ['huelga', 'corte', 'retiro', 'certificacion', 'semanasModa'] as const) if (ef[k] > 0) ef[k]--;
  if (ef.semanasDescuento > 0 && --ef.semanasDescuento === 0) ef.descuentoCadena = 0;
  if (ef.importados > 0) ef.importados = Math.max(0, ef.importados - 0.004);
  if (o.cobertura.semanas > 0 && --o.cobertura.semanas === 0) {
    if (o.cobertura.renovar && o.cobertura.fraccion > 0) {
      fijarPrecios(e, o, o.cobertura.fraccion);
      sucesos.push({ tipo: 'empresa', titulo: 'Se renovó el contrato de materias primas', texto: `El precio quedó fijo otras 26 semanas al de hoy (${formatoPorcentaje(D.primaCobertura, 0)} más caro que el del día).`, frena: false });
    } else if (o.cobertura.fraccion > 0) {
      o.cobertura.fraccion = 0;
      sucesos.push({ tipo: 'alerta', titulo: 'Se venció el contrato de materias primas', texto: 'Desde ahora pagás las materias primas al precio del día. Lo podés volver a fijar en la Planta.', frena: false });
    }
  }
  for (const [id, c] of Object.entries(o.canales)) {
    if (c.estado === 'negociando' && --c.semanas <= 0) {
      c.estado = 'activo';
      c.semanas = 0;
      const dc = D.canalesVenta.find((x) => x.id === id);
      if (dc) sucesos.push({ tipo: 'empresa', titulo: `Cerraste con ${dc.nombre.toLowerCase()}`, texto: `Ya vendés por ese canal: llega a más compradores, se queda con ${dc.descuento > 0 ? formatoPorcentaje(dc.descuento, 0) : 'nada'} y paga a ${dc.plazoSemanas * 7} días.`, frena: false });
    }
  }

  // 2) Insumos que llegan.
  const llegan = o.compras.filter((x) => x.semanaLlegada <= p.semana + 1);
  for (const c of llegan) recibir(p, e, o, c);
  o.compras = o.compras.filter((x) => x.semanaLlegada > p.semana + 1);

  // 3) Pedidos de otras marcas: ofertas nuevas, aceptar, vencer.
  if (o.modo === 'pedido') sucesos.push(...semanaPedidos(p, e, o, az));

  // 4) Capacidad y producción.
  const cap = capacidad(p, e);
  const plan = planSemana(p, e);
  let minutos = cap.minutos;
  let usados = 0;
  let fabricadasTotal = 0;
  let otrosTotal = 0;
  let kwh = 0;
  const orden = o.modo === 'pedido' ? ordenPedidos(o) : activos(o).map((x) => x.id);
  // Modo stock: si no alcanzan los minutos, se reparte en proporción al plan.
  const pedidoMin = orden.reduce((s, id) => s + (plan[id] ?? 0) * minutosUnidad(e, id), 0);
  const escala = o.modo === 'stock' && pedidoMin > minutos ? minutos / pedidoMin : 1;
  for (const prod of o.productos) prod.fabricadas = 0;
  for (const id of orden) {
    const prod = o.productos.find((x) => x.id === id);
    if (!prod || minutos <= 0) continue;
    const mu = minutosUnidad(e, id);
    const quiere = Math.max(0, (plan[id] ?? 0) - prod.fabricadas) * escala;
    const u = Math.floor(Math.min(quiere, prod.insumo.unidades, minutos / mu));
    if (u <= 0) continue;
    const valorInsumo = sacar(prod.insumo, u);
    const otros = costoOtros(p, e, id) * u;
    agregar(prod.stock, u, valorInsumo + otros);
    otrosTotal += otros;
    prod.fabricadas += u;
    minutos -= u * mu;
    usados += u * mu;
    fabricadasTotal += u;
    kwh += u * datosProducto(e, id).kwh;
  }
  if (otrosTotal > 0) gastar(p, e, 'inventario', otrosTotal, D.nivelLocal === 'indumentaria' ? 'Avíos, hilos y embalaje' : 'Gas refrigerante, caños, cables y embalaje', { iva: true, plazoSemanas: 4 });

  // 5) Ventas.
  const s: SemanaIndustria = { ...semanaVacia(), minutosDisponibles: cap.minutos, minutosUsados: usados, fabricadas: fabricadasTotal, dotacion: cap.dotacion };
  let garantias = 0;
  let fallas = 0;
  let vendidasTotal = 0;
  let ventasTotal = 0;
  let costoTotal = 0;
  if (o.modo === 'stock') {
    const r = ventasStock(p, e, o, az, sda);
    vendidasTotal = r.unidades;
    ventasTotal = r.ventas;
    costoTotal = r.costo;
    garantias = r.garantias;
    fallas = r.fallas;
    s.pedidas = r.pedidas;
    s.porCanal = r.porCanal;
    sucesos.push(...r.sucesos);
  } else {
    const r = entregarPedidos(p, e, o);
    vendidasTotal = r.unidades;
    ventasTotal = r.ventas;
    costoTotal = r.costo;
    garantias = r.garantias;
    fallas = r.fallas;
    s.pedidas = r.unidades;
    sucesos.push(...r.sucesos);
  }
  s.vendidas = vendidasTotal;
  s.ventas = ventasTotal;
  s.costoMateriales = costoTotal;
  s.garantias = garantias;
  s.fallas = fallas;
  if (vendidasTotal > 0) o.tasaFallas = o.tasaFallas * 0.92 + (fallas / vendidasTotal) * 0.08;

  // 6) Gastos de la planta: alquiler, energía, mantenimiento, seguro y turno noche.
  const listas = lineasListas(o);
  gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, o.galpon.alquilerUSD, 'alquileres') * MESES_POR_SEMANA), 'Alquiler del galpón', { iva: true });
  const energiaFijaUSD = listas.reduce((t, l) => t + datosLinea(e, l).energiaMesUSD, 0) * (0.5 + 0.5 * o.turnos) * MESES_POR_SEMANA;
  const energia = redondear(deUSD(p, e.pais, energiaFijaUSD * (D.energiaKwhUSD[e.pais] / D.energiaKwhUSD.US)) + kwh * precioKwh(p, e));
  if (energia > 0) gastar(p, e, 'costoVentas', energia, 'Energía de la planta', { iva: true, plazoSemanas: 4 });
  s.energia = energia;
  if (listas.length > 0) {
    if (o.mantenimiento) gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.mantenimiento.preventivoMesUSD * listas.length, 'servicios') * MESES_POR_SEMANA), 'Mantenimiento preventivo de las máquinas', { iva: true, plazoSemanas: 4 });
    gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.seguroMesUSD * listas.length, 'servicios') * MESES_POR_SEMANA), 'Seguro de la planta', { iva: true });
  }
  if (o.turnos === 3) {
    const noche = (personas(area(e, 'produccion')) + personas(area(e, 'calidad'))) / 3;
    const extra = redondear(noche * sueldoArea(p, e, area(e, 'produccion')) * D.turnoNoche.recargo * MESES_POR_SEMANA);
    if (extra > 0) gastar(p, e, 'sueldos', extra, 'Adicional por trabajo nocturno', {});
  }

  // 7) Desgaste y roturas.
  const jefe = bonusCargo(e, 'planta');
  for (const l of listas) {
    l.desgaste = limitar(l.desgaste * (o.mantenimiento ? 0.96 : 0.995) + D.mantenimiento.desgasteSemanal * o.turnos * (o.mantenimiento ? 0.3 : 1) * (1 - jefe * 0.3), 0, 1);
    if (l.parada > 0) continue;
    const prob = 0.001 + 0.05 * l.desgaste * l.desgaste;
    if (siguiente(az) < prob) {
      l.parada = enteroEntre(az, 1, 3);
      const arreglo = redondear(importadoUSD(p, e.pais, D.mantenimiento.arregloUSD * (0.5 + l.desgaste)));
      gastar(p, e, 'otrosGastos', arreglo, 'Arreglo de una máquina rota', { iva: true, plazoSemanas: 2 });
      l.desgaste *= 0.5;
      sucesos.push({ tipo: 'alerta', titulo: 'Se rompió una máquina', texto: `La ${datosLinea(e, l).nombre.toLowerCase()} queda parada ${l.parada} semana${l.parada > 1 ? 's' : ''}. El arreglo sale ${formatoMoneda(arreglo, moneda)}.${o.mantenimiento ? '' : ' Sin mantenimiento preventivo, las máquinas se gastan más rápido y se rompen más.'}`, frena: false });
    }
  }

  // 8) Gente: producción y control según las líneas y los turnos; administración según el tamaño.
  const fa = areaDelFundador(p, e);
  const menos = (id: string) => (fa?.area === id ? 1 : 0);
  area(e, 'produccion').objetivo = Math.max(0, genteNecesaria(o, e, true) - menos('produccion'));
  area(e, 'calidad').objetivo = Math.ceil(o.lineas.filter((l) => l.semanasObra <= 3).length * D.controlCalidad[o.control].personasPorLinea * o.turnos);
  const total = e.equipo.areas.reduce((t, a) => t + personas(a), 0);
  area(e, 'administracion').objetivo = total >= 25 ? Math.ceil(total / 50) : 0;

  // 9) Las compras de insumos: el encargado pide antes de quedarse sin nada.
  if (o.comprasAuto && !(D.pedidos.insumoDelCliente && o.modo === 'pedido')) {
    const ab = datosAbastecimiento(e, o.abastecimiento);
    for (const prod of activos(o)) {
      if (o.compras.some((y) => y.productoId === prod.id && y.semanaLlegada - p.semana > ab.semanas - 2)) continue;
      const sug = sugerenciaCompra(p, e, prod);
      if (sug <= 0) continue;
      const cu = costoInsumo(p, e, prod.id);
      let u = sug;
      const dispo = disponibleParaInsumos(e);
      if (u * cu > dispo) u = Math.floor(dispo / Math.max(1, cu));
      const minimo = o.modo === 'pedido' ? Math.min(minimoCompra(e, o, prod.id), sug) : minimoCompra(e, o, prod.id);
      const cajaAdelanto = e.libro.saldos.caja + (e.politicas.adelantarCobros ? adelantableNeto(e) : 0) - gastoMensual(e) * 0.5;
      if (u < minimo || u * cu * ab.adelanto > Math.max(0, cajaAdelanto)) {
        if (!prod.avisoCaja && prod.insumo.unidades <= 0) {
          prod.avisoCaja = true;
          sucesos.push({ tipo: 'alerta', titulo: `No alcanza la caja para ${D.nivelLocal === 'indumentaria' ? 'la tela' : 'los kits'} de ${datosProducto(e, prod.id).corto}`, texto: `La compra mínima es de ${formatoNumero(minimo)} unidades (${formatoMoneda(redondear(minimo * cu), moneda)}${ab.adelanto > 0 ? `, ${formatoPorcentaje(ab.adelanto, 0)} por adelantado` : ''}). Sin insumos, la línea se para: conseguí plata, cobrá antes o fabricá menos productos.`, frena: true });
        }
        continue;
      }
      comprar(p, e, o, prod.id, u, true);
    }
  }

  // 10) Marca: canales, publicidad (la suma el módulo de marketing) y clientes contentos.
  actualizarConocimiento(e, (vendidasTotal * 0.02) / Math.max(1, D.mercadoAnual[e.pais] / SEMANAS_POR_ANIO), 0.01);
  // Reputación: fallas y entregas a tiempo.
  const objetivoRep = limitar(0.75 - (o.tasaFallas - 0.025) * 8 + bonusCargo(e, 'calidad') * 0.1, 0.05, 0.98);
  o.reputacion = limitar(o.reputacion * 0.985 + objetivoRep * 0.015, 0, 1);

  // Lo de la semana y del mes.
  s.temporada = temporadaDe(e, sda);
  o.semana = s;
  const m = o.mesActual;
  m.ventas += ventasTotal;
  m.costoMateriales += costoTotal;
  m.garantias += garantias;
  m.energia += energia;
  m.unidades += vendidasTotal;
  m.fabricadas += fabricadasTotal;
  m.fallas += fallas;
  m.minutosDisponibles += cap.minutos;
  m.minutosUsados += usados;
  return sucesos;
}

function temporadaDe(e: Empresa, sda: number): 'alta' | 'normal' | 'baja' {
  const D = datosRubro(e);
  if (D.estacionalidad === 'verano') {
    const v = factorVerano(PAISES[e.pais].hemisferio, sda);
    return v > 0.7 ? 'alta' : v < 0.3 ? 'baja' : 'normal';
  }
  return enVentana(sda, ventanaTemporada(e, 'frio')) || enVentana(sda, ventanaTemporada(e, 'calor')) ? 'alta' : 'normal';
}

/** Ventas de la marca propia: cuánto piden los canales, cuánto hay en stock y lo que se cobra (y cuándo). */
function ventasStock(p: EstadoPartida, e: Empresa, o: EstadoIndustria, az: EstadoAzar, sda: number) {
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const sucesos: Suceso[] = [];
  const k = conocimientoEfectivo(p, e);
  const comp = atractivoCompetencia(e);
  const alc = alcanceCanales(e);
  const canales = D.canalesVenta.filter((c) => o.canales[c.id]?.estado === 'activo');
  let unidades = 0;
  let ventas = 0;
  let costo = 0;
  let garantias = 0;
  let fallas = 0;
  let pedidas = 0;
  const porCanal: Record<string, number> = {};
  const montos: Record<string, number> = {};
  let fletes = 0;
  for (const prod of activos(o)) {
    const d = datosProducto(e, prod.id);
    const esperada = demandaEsperada(p, e, prod, sda, k, comp);
    const pide = poisson(az, esperada);
    const vend = Math.min(prod.stock.unidades, pide);
    prod.pedidas = pide;
    prod.vendidas = vend;
    prod.sinStock = prod.stock.unidades <= 0 && pide > 0 ? prod.sinStock + 1 : 0;
    const neutro = esperada / Math.max(0.05, estacionalidad(e, d, sda));
    prod.ritmo = prod.ritmo <= 0 ? neutro : prod.ritmo * 0.9 + neutro * 0.1;
    pedidas += pide;
    if (vend <= 0) continue;
    costo += sacar(prod.stock, vend);
    unidades += vend;
    for (const c of canales) {
      const u = (vend * c.alcance) / Math.max(1e-9, alc);
      const desc = c.descuento + (c.id === 'cadenas' ? o.efectos.descuentoCadena : 0);
      montos[c.id] = (montos[c.id] ?? 0) + u * prod.precio * (1 - desc);
      porCanal[c.id] = (porCanal[c.id] ?? 0) + u;
      fletes += u * desdeUSD(p, e.pais, c.costoUnidadUSD, 'servicios');
    }
    const tf = tasaFalla(p, e, prod.id);
    const f = vend * tf;
    fallas += f;
    garantias += f * costoGarantia(p, e, prod.id);
  }
  for (const c of canales) {
    const monto = redondear(montos[c.id] ?? 0);
    if (monto > 0) vender(p, e, monto, `Ventas a ${c.nombre.toLowerCase()}`, { plazoSemanas: c.plazoSemanas, origen: c.id });
    ventas += monto;
  }
  if (costo > 0) mover(e.libro, p.semana, 'Costo de los materiales de lo vendido', 'costoVentas', 'inventario', costo);
  if (fletes > 0) gastar(p, e, 'costoVentas', redondear(fletes), 'Fletes, promotoras y envíos', { iva: true, plazoSemanas: 4 });
  garantias = redondear(garantias);
  if (garantias > 0) gastar(p, e, 'costoVentas', garantias, `Garantías (${formatoNumero(fallas, 0)} ${fallas >= 0.5 && fallas < 1.5 ? 'unidad' : 'unidades'} que vuelven)`, { iva: true, plazoSemanas: 4 });

  // Ropa de temporada: lo que sobra cuando termina la ventana se liquida.
  for (const prod of o.productos) {
    const d = datosProducto(e, prod.id);
    if (!d.temporada || prod.stock.unidades <= 0) continue;
    const v = ventanaTemporada(e, d.temporada);
    if (sda !== v[1] + 1) continue;
    const u = prod.stock.unidades;
    const valor = sacar(prod.stock, u);
    const cobro = redondear(valor * D.liquidacion);
    mover(e.libro, p.semana, `Liquidación: ${formatoNumero(u)} ${d.corto} que pasaron de temporada`, 'costoVentas', 'inventario', valor);
    if (cobro > 0) vender(p, e, cobro, `Liquidación de ${d.corto} a outlets`, { plazoSemanas: 4, origen: 'liquidacion' });
    ventas += cobro;
    o.mesActual.liquidado += valor - cobro;
    sucesos.push({ tipo: 'alerta', titulo: `Terminó la temporada: se liquidan ${formatoNumero(u)} ${d.corto}`, texto: `Lo que no se vendió se va a outlets por ${formatoMoneda(cobro, moneda)}: se pierden ${formatoMoneda(valor - cobro, moneda)} de lo que costaron los materiales. La próxima temporada conviene fabricar más justo.`, frena: false });
  }
  return { unidades, ventas, costo, garantias, fallas, pedidas, porCanal, sucesos };
}

// ---------------- Pedidos de otras marcas ----------------

/** Productos en el orden en que se fabrican: el del pedido que vence primero, primero. */
function ordenPedidos(o: EstadoIndustria): string[] {
  const ids: string[] = [];
  for (const x of o.pedidos.filter((y) => y.estado === 'aceptado').sort((a, b) => a.semanaEntrega - b.semanaEntrega)) if (!ids.includes(x.productoId)) ids.push(x.productoId);
  return ids;
}

/** Minutos que ya están comprometidos con pedidos aceptados que vencen antes de una semana dada. */
function minutosComprometidos(e: Empresa, o: EstadoIndustria, hasta: number): number {
  const falta: Record<string, number> = {};
  for (const x of o.pedidos) if (x.estado === 'aceptado' && x.semanaEntrega <= hasta) falta[x.productoId] = (falta[x.productoId] ?? 0) + x.unidades;
  let m = 0;
  for (const [id, u] of Object.entries(falta)) {
    const prod = o.productos.find((y) => y.id === id);
    m += Math.max(0, u - (prod?.stock.unidades ?? 0)) * minutosUnidad(e, id);
  }
  return m;
}

/** ¿Se llega a fabricar este pedido a tiempo con lo que ya está comprometido? */
export function llegaATiempo(p: EstadoPartida, e: Empresa, x: PedidoCliente): { llega: boolean; libres: number; necesita: number } {
  const o = op(e);
  const D = datosRubro(e);
  const ab = datosAbastecimiento(e, o.abastecimiento);
  // Si hay que comprar la tela, se fabrica desde que llega.
  const desde = D.pedidos.insumoDelCliente ? 0 : ab.semanas;
  let libres = 0;
  for (let k = desde; k < x.semanaEntrega - p.semana; k++) libres += capacidadFutura(e, o, k);
  libres -= minutosComprometidos(e, o, x.semanaEntrega);
  const necesita = x.unidades * minutosUnidad(e, x.productoId);
  return { llega: libres >= necesita, libres: Math.max(0, libres), necesita };
}

/** Lo que cuesta fabricar una unidad sin contar la gente (insumo si lo ponés vos, otros materiales y energía). */
export function costoVariable(p: EstadoPartida, e: Empresa, id: string): Centavos {
  const D = datosRubro(e);
  const insumo = D.pedidos.insumoDelCliente && op(e).modo === 'pedido' ? 0 : costoInsumo(p, e, id);
  return insumo + costoOtros(p, e, id) + redondear(datosProducto(e, id).kwh * precioKwh(p, e)) + redondear(tasaFalla(p, e, id) * costoGarantia(p, e, id));
}

function aceptar(e: Empresa, o: EstadoIndustria, x: PedidoCliente): void {
  x.estado = 'aceptado';
  const D = datosRubro(e);
  // Cuando el cliente manda los kits, llegan a la planta al aceptar (son del cliente: no se pagan).
  if (D.pedidos.insumoDelCliente) {
    const prod = o.productos.find((y) => y.id === x.productoId);
    if (prod) prod.insumo.unidades += x.unidades;
  }
}

function semanaPedidos(p: EstadoPartida, e: Empresa, o: EstadoIndustria, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const ep = p.mundo.paises[e.pais];
  const sda = fechaDe(p).semanaDelAnio;
  // Ofertas viejas que nadie contestó.
  for (const x of o.pedidos) if (x.estado === 'ofrecido' && x.vence < p.semana) x.estado = 'vencido';
  // Ofertas nuevas: dependen de los vendedores, de lo que se dice de tu fábrica y de la economía.
  const act = activos(o);
  if (act.length > 0) {
    const vendedores = capacidadArea(p, e, 'ventas', bonusCargo(e, 'comercial')).valor;
    const temporada = D.estacionalidad === 'verano' ? 0.6 + 0.8 * factorVerano(PAISES[e.pais].hemisferio, sdaDe(sda + 16)) : 1;
    const lambda = (0.15 + vendedores * D.pedidos.porVendedorSemana) * (0.4 + o.reputacion * 1.2) * (0.7 + e.marketing.conocimiento * 3) * efectoEconomia(ep, D.sensibilidad.economia) * temporada;
    const n = poisson(az, lambda);
    for (let i = 0; i < n; i++) {
      const prod = elegirConPeso(az, act.map((y) => ({ valor: y, peso: datosProducto(e, y.id).peso })));
      const d = datosProducto(e, prod.id);
      const urgente = siguiente(az) < 0.15;
      const [s0, s1] = D.pedidos.semanasEntrega;
      // Los clientes encargan según el tamaño de tu planta (semanas de producción a un turno) y lo que confían en vos.
      const porSemana = o.lineas.reduce((t, l) => t + (datosLinea(e, l).personasPorTurno * datosLinea(e, l).rinde * MINUTOS_TURNO) / Math.max(1, minutosUnidad(e, prod.id)), 0);
      const [a0, a1] = D.pedidos.semanasPedido;
      const unidades = limitar(Math.round((porSemana * entre(az, a0, a1) * (0.7 + o.reputacion * 0.6)) / 50) * 50, d.pedido.minimo, d.pedido.maximo);
      // La fecha de entrega deja tiempo para coser el pedido (y comprar la tela si la pone la fábrica); los urgentes, justo.
      // (el cliente calcula como la fábrica: la planta rinde un 80% de lo que da en teoría)
      const trabajo = unidades / Math.max(1, porSemana * 0.8);
      const espera = D.pedidos.insumoDelCliente ? 1 : datosAbastecimiento(e, o.abastecimiento).semanas;
      const semanas = Math.max(s0, Math.min(s1 + 6, Math.ceil(trabajo * (urgente ? 1.1 : entre(az, 1.4, 2.4)) + espera)));
      const precio = redondear(precioPedido(p, e, prod.id) * entre(az, 0.9, 1.08) * (1 + (o.reputacion - 0.5) * 0.15) * (urgente ? 1.15 : 1));
      const cliente = D.pedidos.clientes[enteroEntre(az, 0, D.pedidos.clientes.length - 1)];
      const x: PedidoCliente = { id: nuevoId(p, 'pc'), cliente, productoId: prod.id, unidades, precio, semanaEntrega: p.semana + semanas, vence: p.semana + 2, estado: 'ofrecido', urgente, multas: 0 };
      o.pedidos.push(x);
      if (o.autoAceptar) {
        const margen = precio - costoVariable(p, e, prod.id);
        if (margen > 0 && llegaATiempo(p, e, x).llega) aceptar(e, o, x);
      }
    }
  }
  // Atrasos: multa por semana y, después de un tiempo, el cliente cancela.
  for (const x of o.pedidos) {
    if (x.estado !== 'aceptado' || p.semana <= x.semanaEntrega) continue;
    const atraso = p.semana - x.semanaEntrega;
    x.multas += redondear(x.unidades * x.precio * D.pedidos.multaSemanal);
    o.reputacion = limitar(o.reputacion - 0.012, 0, 1);
    if (atraso === 1) sucesos.push({ tipo: 'alerta', titulo: `Pedido atrasado: ${x.cliente}`, texto: `${formatoNumero(x.unidades)} ${datosProducto(e, x.productoId).corto} tenían que salir la semana pasada. Cada semana de atraso cuesta ${formatoPorcentaje(D.pedidos.multaSemanal, 0)} del pedido; a las ${D.pedidos.cancelaTras} semanas lo cancelan.`, frena: false });
    if (atraso >= D.pedidos.cancelaTras) {
      x.estado = 'cancelado';
      o.reputacion = limitar(o.reputacion - 0.08, 0, 1);
      const prod = o.productos.find((y) => y.id === x.productoId);
      if (prod && D.pedidos.insumoDelCliente) {
        // Se llevan sus kits (y los equipos que estaban armados) sin pagar nada.
        const hechos = Math.min(prod.stock.unidades, x.unidades);
        const c = sacar(prod.stock, hechos);
        if (c > 0) mover(e.libro, p.semana, 'Materiales de un pedido cancelado', 'otrosGastos', 'inventario', c);
        prod.insumo.unidades = Math.max(0, prod.insumo.unidades - (x.unidades - hechos));
      }
      sucesos.push({ tipo: 'alerta', titulo: `${x.cliente} canceló el pedido`, texto: `Después de ${atraso} semanas de atraso, se llevan el pedido a otra fábrica y no pagan nada. Lo que se dice de tu fábrica empeora: van a llegar menos pedidos.${D.pedidos.insumoDelCliente ? ' Se llevaron también sus kits.' : ''}`, frena: true });
    }
  }
  // Se guarda la historia corta.
  o.pedidos = o.pedidos.filter((x) => x.estado === 'ofrecido' || x.estado === 'aceptado' || p.semana - x.semanaEntrega < 13);
  if (o.pedidos.length > 60) o.pedidos = o.pedidos.slice(-60);
  void moneda;
  return sucesos;
}

/** Entrega los pedidos que están completos (del que vence primero al último). */
function entregarPedidos(p: EstadoPartida, e: Empresa, o: EstadoIndustria) {
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const sucesos: Suceso[] = [];
  let unidades = 0;
  let ventas = 0;
  let costo = 0;
  let garantias = 0;
  let fallas = 0;
  for (const x of o.pedidos.filter((y) => y.estado === 'aceptado').sort((a, b) => a.semanaEntrega - b.semanaEntrega)) {
    const prod = o.productos.find((y) => y.id === x.productoId);
    if (!prod || prod.stock.unidades < x.unidades) continue;
    const c = sacar(prod.stock, x.unidades);
    const monto = Math.max(0, x.unidades * x.precio - x.multas);
    if (monto > 0) vender(p, e, monto, `Pedido de ${x.cliente}: ${formatoNumero(x.unidades)} ${datosProducto(e, x.productoId).corto}${x.multas > 0 ? ' (menos la multa por atraso)' : ''}`, { plazoSemanas: D.pedidos.plazoSemanas, origen: 'pedidos' });
    if (c > 0) mover(e.libro, p.semana, 'Costo de los materiales de lo entregado', 'costoVentas', 'inventario', c);
    const f = x.unidades * tasaFalla(p, e, x.productoId);
    fallas += f;
    garantias += f * costoGarantia(p, e, x.productoId) * (D.pedidos.insumoDelCliente ? 0.5 : 1);
    unidades += x.unidades;
    ventas += monto;
    costo += c;
    const aTiempo = p.semana <= x.semanaEntrega;
    x.estado = 'entregado';
    o.mesActual.pedidosEntregados++;
    if (aTiempo) {
      o.mesActual.pedidosATiempo++;
      o.reputacion = limitar(o.reputacion + 0.015, 0, 1);
    }
    if (e.primeraVenta === null) sucesos.push({ tipo: 'empresa', titulo: '¡Entregaste el primer pedido!', texto: `${x.cliente} recibió ${formatoNumero(x.unidades)} ${datosProducto(e, x.productoId).corto}. Te paga ${formatoMoneda(monto, moneda)} a ${D.pedidos.plazoSemanas * 7} días. Si entregás a tiempo y con pocas fallas, van a llegar más pedidos.`, frena: true });
  }
  garantias = redondear(garantias);
  if (garantias > 0) gastar(p, e, 'costoVentas', garantias, `Garantías y reclamos (${formatoNumero(fallas, 0)} unidades)`, { iva: true, plazoSemanas: 4 });
  return { unidades, ventas, costo, garantias, fallas, sucesos };
}

// ---------------- Mes ----------------

function fijarPrecios(e: Empresa, o: EstadoIndustria, fraccion: number): void {
  const D = datosRubro(e);
  o.cobertura.fraccion = fraccion;
  o.cobertura.semanas = 26;
  o.cobertura.precios = {};
  for (const m of D.materias) o.cobertura.precios[m.id] = (o.materias[m.id] ?? 1) * (1 + D.primaCobertura);
}

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const D = datosRubro(e);
  const ep = p.mundo.paises[e.pais];
  const moneda = monedaDe(e.pais);
  const sucesos: Suceso[] = [];
  o.mesActual.sueldosPlanta = (personas(area(e, 'produccion')) + personas(area(e, 'calidad'))) * sueldoArea(p, e, area(e, 'produccion'));
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.mesActual = mesVacio();
  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + ep.inflacionAnual, 1 / 12);
    for (const prod of o.productos) prod.precio = redondear(prod.precio * inf);
  }
  // Materias primas: suben y bajan, y con el tiempo vuelven a su precio normal.
  for (const m of D.materias) {
    const x = o.materias[m.id] ?? 1;
    o.materias[m.id] = limitar(Math.exp(Math.log(x) * 0.93 + m.volatilidad * normal(az)), 0.45, 2.5);
  }
  // A pedido: lo fabricado de más (sin pedido que lo use) se liquida.
  if (o.modo === 'pedido' && !D.pedidos.insumoDelCliente) {
    for (const prod of o.productos) {
      const comprometido = o.pedidos.filter((x) => x.estado === 'aceptado' && x.productoId === prod.id).reduce((s, x) => s + x.unidades, 0);
      const sobra = prod.stock.unidades - comprometido;
      if (sobra <= 0) continue;
      const valor = sacar(prod.stock, sobra);
      const cobro = redondear(valor * D.liquidacion);
      mover(e.libro, p.semana, `Liquidación: ${formatoNumero(sobra)} ${datosProducto(e, prod.id).corto} sin pedido`, 'costoVentas', 'inventario', valor);
      if (cobro > 0) vender(p, e, cobro, `Liquidación de ${datosProducto(e, prod.id).corto} sobrantes`, { plazoSemanas: 4, origen: 'liquidacion' });
      sucesos.push({ tipo: 'empresa', titulo: `Se liquidaron ${formatoNumero(sobra)} ${datosProducto(e, prod.id).corto} que sobraron`, texto: `No había pedido para ellas: se vendieron a un outlet por ${formatoMoneda(cobro, moneda)}.`, frena: false });
    }
  }
  const m = e.mercados[0];
  const haceUnAnio = m.participacion;
  const act = activos(o);
  const ref = act.length > 0 ? act.reduce((s, x) => s + x.precio / Math.max(1, precioReferencia(p, e, x.id)), 0) / act.length : 1;
  const cal = calidadPlanta(p, e).valor;
  if (o.modo === 'stock') {
    const atrUs = atractivo({ calidad: cal, precioRelativo: ref, conocimiento: conocimientoEfectivo(p, e) }, D.elasticidad[e.segmento]);
    m.participacion = act.length > 0 && e.primeraVenta !== null ? atrUs / Math.max(1e-9, atrUs + atractivoCompetencia(e)) : 0;
  } else {
    const u = o.meses.slice(-12).reduce((s, x) => s + x.unidades, 0);
    m.participacion = (u / Math.max(1, D.mercadoAnual[e.pais] * D.pesoSegmento[e.segmento])) * 2;
  }
  const ventaRef = datosProducto(e, D.productos[0].id).precioUSD * (D.mercadoAnual[e.pais] / SEMANAS_POR_ANIO) * 0.01;
  sucesos.push(
    ...mesCompetidores(p, m, { precioRelativo: ref, calidad: cal, participacion: m.participacion, participacionHaceUnAnio: haceUnAnio, ventasSemanaUSDReferencia: ventaRef }, az, D.nombresCompetidores, D.calidadCompetidores, 0, e.pais === 'US' ? 30_000_000 : 5_000_000),
  );
  return sucesos;
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, _az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const iva = PAISES[e.pais].impuestos.iva;
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const prod = typeof a.productoId === 'string' ? o.productos.find((x) => x.id === a.productoId) : undefined;
  switch (a.tipo) {
    case 'precio': {
      if (!prod) return { ok: false, mensaje: 'Producto desconocido.' };
      const v = num('precio');
      if (!(v > 0)) return { ok: false, mensaje: 'Precio inválido.' };
      prod.precio = redondear(v);
      return { ok: true, mensaje: `${datosProducto(e, prod.id).nombre}: ${formatoMoneda(prod.precio, moneda)} de lista.` };
    }
    case 'turnos': {
      const t = Math.round(num('turnos'));
      if (t !== 1 && t !== 2 && t !== 3) return { ok: false, mensaje: 'Se puede trabajar en 1, 2 o 3 turnos.' };
      o.turnos = t;
      return { ok: true, mensaje: t === 1 ? 'Un turno: la planta trabaja de día. Si bajaste de turnos, se despide la gente que sobra.' : t === 2 ? 'Dos turnos: el doble de capacidad con las mismas máquinas. Se contrata la gente que falta y las máquinas se gastan más.' : `Tres turnos: la planta no para. La noche cobra ${formatoPorcentaje(D.turnoNoche.recargo, 0)} más, rinde menos y salen más fallas.` };
    }
    case 'mantenimiento': {
      o.mantenimiento = a.activo === true;
      return { ok: true, mensaje: o.mantenimiento ? 'Mantenimiento preventivo: las máquinas se gastan menos y se rompen mucho menos.' : 'Sin mantenimiento preventivo: ahorrás ahora, pero las máquinas se gastan, fallan más y se rompen.' };
    }
    case 'control': {
      if (a.valor !== 'basico' && a.valor !== 'normal' && a.valor !== 'estricto') return { ok: false, mensaje: 'Opción inválida.' };
      o.control = a.valor;
      const c = D.controlCalidad[o.control];
      return { ok: true, mensaje: `Control ${o.control}: ${c.personasPorLinea} persona${c.personasPorLinea > 1 ? 's' : ''} por línea y turno revisando; las fallas quedan en ${formatoNumero(c.falla, 2)} veces las normales.` };
    }
    case 'abastecimiento': {
      const ab = D.abastecimiento.find((x) => x.id === a.valor);
      if (!ab) return { ok: false, mensaje: 'Opción inválida.' };
      if (ab.inversionUSD > 0 && !o.integrado) {
        if (o.semanasIntegracion > 0) return { ok: false, mensaje: `Las máquinas se están instalando: faltan ${o.semanasIntegracion} semanas.` };
        const inv = redondear(importadoUSD(p, e.pais, ab.inversionUSD));
        if (e.libro.saldos.caja < inv * (1 + iva)) return { ok: false, mensaje: `Las máquinas para fabricar tus piezas cuestan ${formatoMoneda(inv, moneda)}. No alcanza la caja.` };
        comprarBien(p, e, 'Máquinas para fabricar serpentinas y gabinetes', inv, 120, { iva: true });
        o.semanasIntegracion = ab.semanasInstalacion;
        return { ok: true, mensaje: `Se compran e instalan las máquinas: en ${ab.semanasInstalacion} semanas podés empezar a fabricar tus piezas.` };
      }
      o.abastecimiento = ab.id;
      return { ok: true, mensaje: `Las próximas compras: ${ab.nombre.toLowerCase()} (tardan ${ab.semanas} semanas).` };
    }
    case 'cobertura': {
      const f = num('fraccion');
      if (typeof a.renovar === 'boolean') o.cobertura.renovar = a.renovar;
      if (Number.isNaN(f)) return { ok: true, mensaje: o.cobertura.renovar ? 'El contrato se renueva solo cuando vence.' : 'El contrato no se renueva solo.' };
      if (f !== 0 && f !== 0.5 && f !== 1) return { ok: false, mensaje: 'Se puede fijar nada, la mitad o todo.' };
      if (f === 0) {
        o.cobertura = { fraccion: 0, precios: {}, semanas: 0, renovar: o.cobertura.renovar };
        return { ok: true, mensaje: 'Sin contrato: las materias primas se pagan al precio del día.' };
      }
      fijarPrecios(e, o, f);
      return { ok: true, mensaje: `Fijaste el precio de ${f === 1 ? 'todas' : 'la mitad de'} las materias primas por 26 semanas, ${formatoPorcentaje(D.primaCobertura, 0)} arriba del precio de hoy. Si suben, no te afecta; si bajan, pagás más.` };
    }
    case 'canal': {
      const c = D.canalesVenta.find((x) => x.id === a.canalId);
      if (!c || o.modo !== 'stock') return { ok: false, mensaje: 'Canal desconocido.' };
      const est = o.canales[c.id] ?? { estado: 'no', semanas: 0 };
      if (a.activo === true) {
        if (est.estado !== 'no') return { ok: false, mensaje: 'Ya estás vendiendo o negociando con ese canal.' };
        o.canales[c.id] = { estado: 'negociando', semanas: Math.max(1, Math.round(c.negociacion * (1 - bonusCargo(e, 'comercial') * 0.3))) };
        return { ok: true, mensaje: `Empezó la negociación con ${c.nombre.toLowerCase()}: unas ${o.canales[c.id].semanas} semanas.` };
      }
      o.canales[c.id] = { estado: 'no', semanas: 0 };
      if (!Object.values(o.canales).some((x) => x.estado !== 'no')) return { ok: true, mensaje: `Dejaste de venderle a ${c.nombre.toLowerCase()}. Ojo: sin canales, no vendés nada.` };
      return { ok: true, mensaje: `Dejaste de venderle a ${c.nombre.toLowerCase()}.` };
    }
    case 'plan': {
      if (typeof a.auto === 'boolean') o.plan.auto = a.auto;
      if (Number.isFinite(num('cobertura'))) o.plan.cobertura = Math.round(limitar(num('cobertura'), 2, 30));
      if (prod && Number.isFinite(num('unidades'))) prod.plan = Math.max(0, Math.round(num('unidades')));
      return { ok: true, mensaje: o.plan.auto ? `El jefe de planta fabrica para tener ${o.plan.cobertura} semanas de ventas en stock.` : 'El plan de cada semana lo definís vos.' };
    }
    case 'comprasAuto': {
      o.comprasAuto = a.activo === true;
      return { ok: true, mensaje: o.comprasAuto ? 'Los insumos se encargan solos antes de quedarse sin nada.' : 'Los insumos los encargás vos.' };
    }
    case 'comprar': {
      if (!prod || prod.estado !== 'activo') return { ok: false, mensaje: 'Solo se compran insumos de productos que se fabrican.' };
      if (D.pedidos.insumoDelCliente && o.modo === 'pedido') return { ok: false, mensaje: 'Fabricando para otras marcas, los kits los mandan ellas.' };
      const u = Math.round(num('unidades'));
      const minimo = minimoCompra(e, o, prod.id);
      if (!(u >= minimo)) return { ok: false, mensaje: `La compra mínima es de ${formatoNumero(minimo)} unidades.` };
      if (u > 500_000) return { ok: false, mensaje: 'Es demasiado para una sola compra.' };
      const ab = datosAbastecimiento(e, o.abastecimiento);
      const adelanto = redondear(u * costoInsumo(p, e, prod.id) * ab.adelanto * (1 + iva));
      if (adelanto > e.libro.saldos.caja) return { ok: false, mensaje: `Hay que pagar ${formatoMoneda(adelanto, moneda)} al encargar y la caja no alcanza.` };
      const c = comprar(p, e, o, prod.id, u);
      return c ? { ok: true, mensaje: `Encargaste insumos para ${formatoNumero(u)} ${datosProducto(e, prod.id).corto}; llegan en ${ab.semanas} semanas.` } : { ok: false, mensaje: 'Cantidad inválida.' };
    }
    case 'desarrollar': {
      if (!prod) return { ok: false, mensaje: 'Producto desconocido.' };
      if (prod.estado !== 'pausado') return { ok: false, mensaje: 'Ese producto ya está en el catálogo o en desarrollo.' };
      if (prod.semanasDesarrollo >= 0) {
        prod.estado = 'activo';
        return { ok: true, mensaje: `${datosProducto(e, prod.id).nombre} vuelve a fabricarse.` };
      }
      const d = datosProducto(e, prod.id);
      const costo = redondear(desdeUSD(p, e.pais, d.desarrollo.costoUSD, 'servicios'));
      if (e.libro.saldos.caja < costo * (1 + iva)) return { ok: false, mensaje: `${e.rubro === 'electrodomesticos' ? 'Diseñarlo, ensayarlo y certificarlo' : 'Los moldes y las muestras'} cuesta${e.rubro === 'electrodomesticos' ? 'n' : 'n'} ${formatoMoneda(costo, moneda)}. No alcanza la caja.` };
      gastar(p, e, 'gastosGenerales', costo, `${e.rubro === 'electrodomesticos' ? 'Diseño, ensayos y certificación' : 'Moldes y muestras'}: ${d.nombre.toLowerCase()}`, { iva: true });
      prod.estado = 'desarrollo';
      const buro = e.rubro === 'electrodomesticos' ? 1 + (PAISES[e.pais].riesgos.burocracia - 1) * 0.5 : 1;
      prod.semanasDesarrollo = Math.max(1, Math.round(d.desarrollo.semanas * buro * (1 - bonusCargo(e, 'calidad') * 0.2)));
      return { ok: true, mensaje: `Empieza el desarrollo de ${d.nombre.toLowerCase()}: listo en ${prod.semanasDesarrollo} semanas.` };
    }
    case 'pausar': {
      if (!prod || prod.estado !== 'activo') return { ok: false, mensaje: 'Ese producto no se está fabricando.' };
      if (activos(o).length <= 1) return { ok: false, mensaje: 'Es el único producto: no se puede sacar.' };
      prod.estado = 'pausado';
      return { ok: true, mensaje: `${datosProducto(e, prod.id).nombre} deja de fabricarse. Lo que queda en stock se sigue vendiendo.` };
    }
    case 'linea': {
      const tipo = a.valor === 'automatica' ? 'automatica' : a.valor === 'manual' ? 'manual' : null;
      if (!tipo) return { ok: false, mensaje: 'Tipo de línea inválido.' };
      if (o.lineas.length >= o.galpon.maxLineas || o.galpon.semanasObra > 0) return { ok: false, mensaje: `En el galpón entran ${o.galpon.maxLineas} líneas. Para otra, hay que ampliarlo.` };
      const c = costoLinea(p, e, tipo);
      if (e.libro.saldos.caja < (c.maquinas + c.obra) * (1 + iva)) return { ok: false, mensaje: `Una ${D.lineas[tipo].nombre.toLowerCase()} cuesta ${formatoMoneda(c.maquinas + c.obra, moneda)} (máquinas y obra). No alcanza la caja.` };
      comprarBien(p, e, D.lineas[tipo].nombre, c.maquinas, 120, { iva: true });
      comprarBien(p, e, `Obra para la ${D.lineas[tipo].nombre.toLowerCase()}`, c.obra, 120, { iva: true });
      o.lineas.push({ id: nuevoId(p, 'li'), tipo, semanasObra: D.lineas[tipo].semanasObra, desgaste: 0, parada: 0 });
      return { ok: true, mensaje: `Se instala una ${D.lineas[tipo].nombre.toLowerCase()}: lista en ${D.lineas[tipo].semanasObra} semanas. La gente se contrata sola un poco antes.` };
    }
    case 'modo': {
      // Pasar de fabricar para otras marcas a tener tu marca (o al revés).
      const nuevo = a.valor === 'stock' || a.valor === 'pedido' ? a.valor : null;
      if (!nuevo) return { ok: false, mensaje: 'Opción inválida.' };
      if (nuevo === o.modo) return { ok: false, mensaje: 'Ya trabajás así.' };
      if (o.pedidos.some((x) => x.estado === 'aceptado')) return { ok: false, mensaje: 'Primero terminá de entregar los pedidos que aceptaste.' };
      if (o.compras.length > 0) return { ok: false, mensaje: `Esperá a que lleguen ${D.nivelLocal === 'indumentaria' ? 'las telas encargadas' : 'los kits encargados'}.` };
      const modelo = D.modelos.find((m) => (m.id === D.modeloStock) === (nuevo === 'stock'));
      if (!modelo) return { ok: false, mensaje: 'Opción inválida.' };
      const cliente = nuevo === 'pedido' ? D.clientes.find((c) => c.id === 'marcas') : D.clientes.find((c) => c.id !== 'marcas');
      // Lo que queda de antes se vende a outlets (los insumos del cliente se devuelven).
      let recupero = 0;
      for (const prod of o.productos) {
        const vs = sacar(prod.stock, prod.stock.unidades);
        const vi = D.pedidos.insumoDelCliente && o.modo === 'pedido' ? 0 : sacar(prod.insumo, prod.insumo.unidades);
        prod.insumo = { unidades: 0, valor: 0 };
        const valor = vs + vi;
        if (valor <= 0) continue;
        const cobro = redondear(valor * D.liquidacion);
        mover(e.libro, p.semana, `Liquidación de ${datosProducto(e, prod.id).corto} por cambio de modelo`, 'costoVentas', 'inventario', valor);
        if (cobro > 0) vender(p, e, cobro, `Liquidación de ${datosProducto(e, prod.id).corto} a outlets`, { plazoSemanas: 4, origen: 'liquidacion' });
        recupero += cobro;
      }
      for (const x of o.pedidos) if (x.estado === 'ofrecido') x.estado = 'rechazado';
      o.modo = nuevo;
      e.modelo = modelo.id;
      if (cliente) e.cliente = cliente.id;
      const iniciales = D.productosIniciales[nuevo];
      for (const prod of o.productos) {
        if (prod.estado === 'desarrollo') continue;
        if (iniciales.includes(prod.id) && prod.semanasDesarrollo <= 0) prod.estado = 'activo';
        prod.avisoCaja = false;
      }
      D.canalesVenta.forEach((c, i) => {
        o.canales[c.id] = nuevo === 'stock' && i < 2 ? { estado: i === 0 ? 'negociando' : 'activo', semanas: i === 0 ? c.negociacion : 0 } : { estado: 'no', semanas: 0 };
      });
      const extra = recupero > 0 ? ` Lo que sobraba se vendió a outlets por ${formatoMoneda(recupero, moneda)}.` : '';
      return {
        ok: true,
        mensaje:
          nuevo === 'stock'
            ? `Lanzás tu marca: ahora compras ${D.nivelLocal === 'indumentaria' ? 'las telas' : 'los kits'}, fabricás para tener stock y vendés por tus canales. Hace falta bastante caja: lo que compres tarda en volver.${extra}`
            : `Volvés a fabricar para otras marcas: te van a llegar pedidos con fecha de entrega.${extra}`,
      };
    }
    case 'galpon': {
      if (o.galpon.semanasObra > 0) return { ok: false, mensaje: 'Ya se está ampliando el galpón.' };
      const arr = D.arranques.find((x) => x.id === o.arranque) ?? D.arranques[0];
      const obra = redondear(desdeUSD(p, e.pais, arr.m2 * (e.rubro === 'electrodomesticos' ? 180 : 120), 'obras'));
      if (e.libro.saldos.caja < obra * (1 + iva)) return { ok: false, mensaje: `Ampliar el galpón (otros ${formatoNumero(arr.m2)} m²) cuesta ${formatoMoneda(obra, moneda)} de obra. No alcanza la caja.` };
      comprarBien(p, e, 'Ampliación del galpón', obra, 240, { iva: true });
      o.galpon.semanasObra = e.rubro === 'electrodomesticos' ? 30 : 10;
      o.galpon.maxLineas += arr.maxLineas;
      o.galpon.alquilerUSD += arr.alquilerUSD;
      return { ok: true, mensaje: `Se amplía el galpón: en ${o.galpon.semanasObra} semanas entran ${o.galpon.maxLineas} líneas. El alquiler sube desde ahora.` };
    }
    case 'pedido': {
      const x = o.pedidos.find((y) => y.id === a.pedidoId);
      if (!x || x.estado !== 'ofrecido') return { ok: false, mensaje: 'Ese pedido ya no está disponible.' };
      if (a.aceptar === true) {
        aceptar(e, o, x);
        const t = llegaATiempo(p, e, x);
        return { ok: true, mensaje: `Aceptaste el pedido de ${x.cliente}.${t.llega ? '' : ' Ojo: con lo que ya tenés comprometido, no llegás a la fecha (más turnos o más gente).'}` };
      }
      x.estado = 'rechazado';
      return { ok: true, mensaje: `Rechazaste el pedido de ${x.cliente}.` };
    }
    case 'autoAceptar': {
      o.autoAceptar = a.activo === true;
      return { ok: true, mensaje: o.autoAceptar ? 'Los pedidos se aceptan solos si llegás a la fecha y dejan algo.' : 'Los pedidos los aceptás vos (vencen en 2 semanas).' };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

/** Costo de una unidad en los últimos 3 meses: materiales, gente de la planta, energía y máquinas. */
export function costoPorUnidad(e: Empresa): { valor: Centavos; pasos: string[]; unidades: number } {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = o.meses.slice(-3);
  const fab = ult.reduce((s, m) => s + m.fabricadas, 0);
  const vend = ult.reduce((s, m) => s + m.unidades, 0);
  const mat = ult.reduce((s, m) => s + m.costoMateriales, 0);
  const gente = ult.reduce((s, m) => s + m.sueldosPlanta, 0) * (1 + PAISES[e.pais].impuestos.cargasSociales);
  const energia = ult.reduce((s, m) => s + m.energia, 0);
  const amort = Math.abs(sumarMovimientos(e.historial.slice(-3)).amortizaciones ?? 0);
  const u = Math.max(1, fab);
  const matU = vend > 0 ? mat / vend : 0;
  const valor = redondear(matU + (gente + energia + amort) / u);
  return {
    valor,
    unidades: fab,
    pasos: [
      `Materiales por unidad: ${formatoMoneda(redondear(matU), moneda)}`,
      `Gente de la planta (con cargas) ${formatoMoneda(gente, moneda)} ÷ ${formatoNumero(fab)} fabricadas = ${formatoMoneda(redondear(gente / u), moneda)}`,
      `Energía ${formatoMoneda(redondear(energia / u), moneda)} y máquinas (amortización) ${formatoMoneda(redondear(amort / u), moneda)} por unidad`,
      'La gente y las máquinas cuestan lo mismo aunque la planta esté parada: cuanto más se fabrica, más barata sale cada unidad.',
    ],
  };
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const ult = o.meses.slice(-3);
  const disp = ult.reduce((s, m) => s + m.minutosDisponibles, 0);
  const usados = ult.reduce((s, m) => s + m.minutosUsados, 0);
  const vend = ult.reduce((s, m) => s + m.unidades, 0);
  const ventas = ult.reduce((s, m) => s + m.ventas, 0);
  const mat = ult.reduce((s, m) => s + m.costoMateriales, 0);
  const gar = ult.reduce((s, m) => s + m.garantias, 0);
  const fallas = ult.reduce((s, m) => s + m.fallas, 0);
  const util = disp > 0 ? usados / disp : 0;
  const cpu = costoPorUnidad(e);
  const cap = capacidad(p, e);
  const listas = lineasListas(o);
  const rinde = listas.length > 0 ? listas.reduce((s, l) => s + datosLinea(e, l).rinde * (1 - l.desgaste * 0.15), 0) / listas.length : 0;
  const stockU = o.productos.reduce((s, x) => s + x.stock.unidades, 0);
  const stockV = o.productos.reduce((s, x) => s + x.stock.valor + x.insumo.valor, 0);
  const ritmo = Math.max(1, vend / 13);
  const cobrar = Math.max(0, e.libro.saldos.cuentasPorCobrar);
  const ventasDia = ventas > 0 ? ventas / 91 : 0;
  const margen = ventas > 0 ? (ventas - mat - gar) / ventas : 0;
  const lista: Metrica[] = [
    metrica('utilizacion', 'Uso de la planta', util, 'porcentaje', [
      `${formatoNumero(usados)} minutos de trabajo usados de ${formatoNumero(disp)} disponibles (3 meses)`,
      ...cap.pasos.slice(0, 3),
      util < 0.6 ? 'Con la planta medio parada, cada unidad carga con más sueldos y máquinas. Vendé más o bajá un turno.' : util > 0.95 ? 'Al tope: para crecer, otro turno u otra línea.' : 'La gente y las máquinas se pagan igual: cuanto más se usa la planta, más barata sale cada unidad.',
    ], { termino: 'utilizacion', decimales: 0, tono: disp > 0 && util < 0.5 ? 'alerta' : util > 0.85 ? 'bien' : 'neutro', ...(disp <= 0 ? { textoValor: '—' } : {}) }),
    metrica('costoUnidad', 'Costo por unidad', cpu.valor, 'dinero', cpu.pasos, { moneda, termino: 'costoUnidad', ...(cpu.unidades <= 0 ? { textoValor: '—' } : {}) }),
    metrica('eficiencia', 'Rinde de la línea', rinde * Math.min(1, cap.dotacion), 'numero', [
      `Cada minuto de una persona rinde ${formatoNumero(rinde, 2)} minutos de trabajo útil (máquinas y desgaste)`,
      `Gente que hay respecto de la que hace falta: ${formatoPorcentaje(Math.min(1, cap.dotacion), 0)} (los nuevos rinden menos hasta que aprenden)`,
      'Las líneas automáticas multiplican lo que hace cada persona; las máquinas gastadas rinden menos.',
    ], { termino: 'eficiencia', decimales: 2 }),
    metrica('fallas', 'Fallas en garantía', vend > 0 ? fallas / vend : o.tasaFallas, 'porcentaje', [
      `${formatoNumero(fallas, 0)} unidades vuelven de ${formatoNumero(vend)} vendidas (3 meses); costaron ${formatoMoneda(gar, moneda)}`,
      `Control de calidad ${o.control}; ${o.mantenimiento ? 'con' : 'sin'} mantenimiento preventivo; ${o.turnos} turno${o.turnos > 1 ? 's' : ''}`,
      'Bajan con más control, máquinas cuidadas y un jefe de calidad. Muchas fallas espantan a los clientes.',
    ], { termino: 'fallas', decimales: 1, tono: vend > 0 && fallas / vend > 0.05 ? 'alerta' : 'neutro', ...(vend <= 0 ? { textoValor: '—' } : {}) }),
    metrica('diasStock', 'Días de stock', (stockU / ritmo) * 7, 'numero', [
      `${formatoNumero(stockU)} unidades terminadas; con insumos, ${formatoMoneda(stockV, moneda)} a costo de materiales`,
      ...o.compras.slice(0, 4).map((x) => `En camino: insumos para ${formatoNumero(x.unidades)} ${datosProducto(e, x.productoId).corto}, llegan en ${Math.max(0, x.semanaLlegada - p.semana)} semanas`),
      D.estacionalidad === 'verano' ? 'Antes del verano conviene tener mucho; en otoño, poco: es plata parada.' : 'Lo de temporada que sobra se liquida barato.',
    ], { termino: 'diasStock', decimales: 0, tono: activos(o).some((x) => x.sinStock > 1) ? 'alerta' : 'neutro', ...(vend <= 0 && stockU <= 0 ? { textoValor: '—' } : {}) }),
    metrica('diasCobro', 'Días de cobro', ventasDia > 0 ? cobrar / ventasDia : 0, 'numero', [
      `Te deben ${formatoMoneda(cobrar, moneda)}; vendés ${formatoMoneda(redondear(ventasDia), moneda)} por día`,
      'Las cadenas y los mayoristas pagan a 60–90 días: mientras tanto, la plata la ponés vos.',
    ], { termino: 'diasCobro', decimales: 0, ...(ventasDia <= 0 ? { textoValor: '—' } : {}) }),
    metrica('margenProducto', 'Margen sobre materiales', margen, 'porcentaje', [
      `Ventas ${formatoMoneda(ventas, moneda)} − materiales ${formatoMoneda(mat, moneda)} − garantías ${formatoMoneda(gar, moneda)} (3 meses)`,
      ...activos(o).map((x) => {
        const pv = o.modo === 'pedido' ? precioPedido(p, e, x.id) : x.precio;
        return `${datosProducto(e, x.id).nombre}: ${formatoMoneda(pv, moneda)} − ${formatoMoneda(costoVariable(p, e, x.id), moneda)} de materiales = ${formatoPorcentaje(pv > 0 ? 1 - costoVariable(p, e, x.id) / pv : 0, 0)}`;
      }),
      'Con esto se pagan la gente de la planta, el alquiler y las máquinas.',
    ], { termino: 'margenBruto', decimales: 0, tono: ventas > 0 && margen < 0.15 ? 'alerta' : 'neutro', ...(ventas <= 0 ? { textoValor: '—' } : {}) }),
  ];
  if (o.modo === 'pedido') {
    const ent = o.meses.slice(-6).reduce((s, m) => s + m.pedidosEntregados, 0);
    const at = o.meses.slice(-6).reduce((s, m) => s + m.pedidosATiempo, 0);
    lista.push(metrica('aTiempo', 'Pedidos entregados a tiempo', ent > 0 ? at / ent : 0, 'porcentaje', [`${at} de ${ent} pedidos (6 meses)`, `Lo que se dice de tu fábrica: ${formatoPorcentaje(o.reputacion, 0)}. Con buena fama llegan más pedidos y mejor pagos.`], { termino: 'aTiempo', decimales: 0, tono: ent > 0 && at / ent < 0.8 ? 'alerta' : 'neutro', ...(ent <= 0 ? { textoValor: '—' } : {}) }));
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
  const a = estadoResultados(sumarMovimientos(e.historial.slice(-6))).ventas;
  const b = estadoResultados(sumarMovimientos(e.historial.slice(-12, -6))).ventas;
  const crec = b > 0 ? limitar(a / b - 1, -0.5, 1) : 0;
  const [m0, m1] = e.rubro === 'electrodomesticos' ? [6, 9] : [4, 7];
  const mult = limitar(m0 + (m1 - m0) * (0.5 + crec * 1.5) + (o.modo === 'stock' ? 0.5 : -0.5), m0 - 1, m1);
  const ajuste = p.mundo.paises[e.pais].humorInversor * (e.pais === 'AR' ? 0.75 : 1);
  const porGanancias = redondear(Math.max(0, ebitda) * mult * ajuste);
  const stock = o.productos.reduce((s, x) => s + x.stock.valor + x.insumo.valor, 0) + o.compras.reduce((s, x) => s + x.adelanto, 0);
  const activosNetos = Math.max(0, redondear(valorLibrosBienes(e) * 0.5 + stock * 0.7 + Math.max(0, e.libro.saldos.cuentasPorCobrar) * 0.9) + e.libro.saldos.caja - -e.libro.saldos.deudaBancaria - -e.libro.saldos.cuentasPorPagar);
  const valor = Math.max(porGanancias, activosNetos);
  return {
    valor,
    pasos: [
      `EBITDA de los últimos 12 meses (llevado a un año): ${formatoMoneda(ebitda, moneda)}`,
      `Múltiplo: ${formatoNumero(mult, 1)} veces (entre ${m0} y ${m1}: más si crece${o.modo === 'stock' ? ' y tiene marca propia' : '; menos porque depende de pedidos de otras marcas'}; crecimiento en medio año ${formatoPorcentaje(crec, 0)})`,
      `× humor de los inversores${e.pais === 'AR' ? ' y riesgo país' : ''} (${formatoNumero(ajuste, 2)})`,
      `Por ganancias: ${formatoMoneda(porGanancias, moneda)}`,
      `Piso por activos (máquinas a la mitad, stock al 70%, lo que te deben, caja, menos deudas y proveedores): ${formatoMoneda(activosNetos, moneda)}`,
      `Valuación: ${formatoMoneda(valor, moneda)}`,
    ],
  };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(_p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const s = o.semana;
  const listas = lineasListas(o);
  const util = s.minutosDisponibles > 0 ? s.minutosUsados / s.minutosDisponibles : 0;
  const etapa = listas.length === 0 ? 0 : listas.length >= 3 ? 4 : listas.length === 2 ? 3 : o.turnos >= 2 ? 2 : 1;
  const lugares = ['Galpón en obra', 'Una línea trabajando de día', 'Una línea trabajando en turnos', 'Dos líneas en el galpón', 'Una planta grande'];
  const stockU = o.productos.reduce((t, x) => t + x.stock.unidades, 0);
  const ef = o.efectos;
  return {
    familia: 'industria',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'operario', cantidad: Math.min(14, Math.round(personas(area(e, 'produccion')) / Math.max(1, o.turnos) / 2)), ocupacion: util },
      { rol: 'calidad', cantidad: Math.min(4, Math.round(personas(area(e, 'calidad')) / Math.max(1, o.turnos))), ocupacion: 0.6 },
    ],
    vehiculos: s.vendidas > 0 ? Math.min(3, 1 + Math.floor(s.vendidas / 400)) : 0,
    vehiculosAfuera: ef.huelga > 0 ? 0 : s.vendidas > 0 ? 1 : 0,
    actividad: ef.huelga > 0 ? 0 : util,
    luces: o.turnos >= 2,
    temporada: s.temporada,
    alerta: ef.huelga > 0 ? 'paroPlanta' : ef.corte > 0 ? 'corte' : o.lineas.some((l) => l.parada > 0) ? 'rotura' : activos(o).some((x) => x.insumo.unidades <= 0 && x.stock.unidades <= 0) && e.primeraVenta !== null ? 'faltaInsumo' : null,
    tablero: [
      { etiqueta: 'Fabricadas/semana', valor: formatoNumero(s.fabricadas) },
      { etiqueta: 'Uso de la planta', valor: formatoPorcentaje(util, 0) },
      { etiqueta: 'Stock', valor: formatoNumero(stockU) },
    ],
    extras: {
      lineas: listas.length,
      enObra: o.lineas.filter((l) => l.semanasObra > 0).length + (o.galpon.semanasObra > 0 ? 1 : 0),
      automatica: listas.some((l) => l.tipo === 'automatica') ? 1 : 0,
      turnos: o.turnos,
      cajas: Math.min(1, stockU / (e.rubro === 'indumentaria' ? 30_000 : 3_000)),
      ropa: e.rubro === 'indumentaria' ? 1 : 0,
      noche: o.turnos === 3 ? 1 : 0,
    },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  return {
    unidades: m.unidades,
    fabricadas: m.fabricadas,
    ventasUSD: aUSD(p, e.pais, m.ventas),
    utilizacion: m.minutosDisponibles > 0 ? m.minutosUsados / m.minutosDisponibles : 0,
    fallas: m.unidades > 0 ? m.fallas / m.unidades : 0,
    margen: m.ventas > 0 ? 1 - (m.costoMateriales + m.garantias) / m.ventas : 0,
    stock: o.productos.reduce((s, x) => s + x.stock.unidades, 0),
    lineas: lineasListas(o).length,
    turnos: o.turnos,
    reputacion: o.reputacion,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const D = datosRubro(e);
  const nec = genteNecesaria(o, e);
  const capP = capacidadArea(p, e, 'produccion').valor;
  const necC = lineasListas(o).length * D.controlCalidad[o.control].personasPorLinea * o.turnos;
  const capC = capacidadArea(p, e, 'calidad').valor;
  const r: Record<string, number> = {
    produccion: capP > 0 ? nec / capP : nec > 0 ? 2 : 0,
    calidad: capC > 0 ? necC / capC : necC > 0 ? 2 : 0,
    ventas: 0.8,
    administracion: 0.8,
  };
  if (e.rubro === 'indumentaria') r.diseno = o.modo === 'stock' ? (capacidadArea(p, e, 'diseno').valor >= 1 ? 0.8 : 1.5) : 0;
  return r;
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const D = datosRubro(e);
  const ab = datosAbastecimiento(e, o.abastecimiento);
  const listas = lineasListas(o);
  const s = o.semana;
  return {
    vendiendo: e.primeraVenta !== null ? 1 : 0,
    fabricando: listas.length > 0 && s.fabricadas > 0 ? 1 : 0,
    lineas: listas.length,
    turnos: o.turnos,
    sinMantenimiento: o.mantenimiento ? 0 : 1,
    desgaste: listas.length > 0 ? listas.reduce((t, l) => t + l.desgaste, 0) / listas.length : 0,
    fallas: o.tasaFallas,
    importa: ab.importado > 0 && !(D.pedidos.insumoDelCliente && o.modo === 'pedido') ? 1 : 0,
    cobre: D.materias.some((m) => m.id === 'cobre') ? 1 : 0,
    algodon: D.materias.some((m) => m.id === 'algodon') ? 1 : 0,
    cubierto: o.cobertura.semanas > 0 ? o.cobertura.fraccion : 0,
    cadenas: o.canales.cadenas?.estado === 'activo' ? 1 : 0,
    modoStock: o.modo === 'stock' ? 1 : 0,
    modoPedido: o.modo === 'pedido' ? 1 : 0,
    temporadaAlta: s.temporada === 'alta' ? 1 : 0,
    reputacion: o.reputacion,
    gente: personas(area(e, 'produccion')),
    stockUSD: aUSD(p, e.pais, o.productos.reduce((t, x) => t + x.stock.valor, 0)),
    modas: 1,
    cicloNegativoMult: 1 + Math.max(0, -p.mundo.paises[e.pais].ciclo) * 3,
    // Con sueldos por debajo del mercado, el gremio reclama mucho más seguido.
    sueldoBajoMult: 1 + sueldoBajoPlanta(e) * 12,
  };
}

/** El producto que más se vende (al que le pasan las cosas buenas y malas). */
function estrella(e: Empresa, o: EstadoIndustria): ProductoIndustria | undefined {
  return [...activos(o)].sort((a, b) => b.vendidas + b.ritmo - (a.vendidas + a.ritmo) || datosProducto(e, b.id).peso - datosProducto(e, a.id).peso)[0];
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const ef = o.efectos;
  switch (efecto) {
    case 'cobre':
    case 'aluminio':
    case 'acero':
    case 'algodon':
    case 'poliester': {
      if (o.materias[efecto] == null) return null;
      o.materias[efecto] = limitar((o.materias[efecto] ?? 1) * (1 + valor), 0.45, 2.5);
      const cub = o.cobertura.semanas > 0 ? o.cobertura.fraccion : 0;
      return cub > 0 ? `Tenés fijado el precio de ${cub >= 1 ? 'todas' : 'la mitad de'} las materias primas por ${o.cobertura.semanas} semanas más.` : 'No tenés el precio fijado: lo pagás al precio del día desde la próxima compra.';
    }
    case 'arancel':
      ef.arancel = limitar(ef.arancel + valor, 0, 1);
      return null;
    case 'huelga':
      ef.huelga = Math.round(valor);
      return null;
    case 'corte':
      ef.corte = Math.round(valor);
      return null;
    case 'retiro': {
      const x = estrella(e, o);
      if (!x) return null;
      ef.retiro = Math.round(valor);
      const vendidas = o.meses.slice(-6).reduce((s, m) => s + m.unidades, 0) * (datosProducto(e, x.id).peso / Math.max(0.01, activos(o).reduce((s, y) => s + datosProducto(e, y.id).peso, 0)));
      const costo = redondear(vendidas * 0.25 * costoGarantia(p, e, x.id));
      if (costo > 0) gastar(p, e, 'otrosGastos', costo, `Retiro de producto: ${datosProducto(e, x.id).nombre.toLowerCase()}`, { iva: true, plazoSemanas: 4 });
      o.reputacion = limitar(o.reputacion - 0.15, 0, 1);
      return `Afecta a ${datosProducto(e, x.id).nombre.toLowerCase()}: revisar y cambiar piezas de unas ${formatoNumero(vendidas * 0.25, 0)} unidades cuesta ${formatoMoneda(costo, moneda)}.`;
    }
    case 'descuentoCadena':
      ef.descuentoCadena = limitar(ef.descuentoCadena + valor, 0, 0.2);
      ef.semanasDescuento = 52;
      return null;
    case 'salirCadena':
      if (o.canales.cadenas) o.canales.cadenas = { estado: 'no', semanas: 0 };
      return null;
    case 'certificacion': {
      ef.certificacion = Math.round(valor);
      const n = activos(o).length;
      const costo = redondear(desdeUSD(p, e.pais, activos(o).reduce((s, x) => s + datosProducto(e, x.id).desarrollo.costoUSD * 0.35, 0), 'servicios'));
      if (costo > 0) gastar(p, e, 'gastosGenerales', costo, 'Rediseño y nuevos ensayos por la norma de eficiencia', { iva: true, plazoSemanas: 4 });
      return `Hay que volver a ensayar ${n} modelo${n > 1 ? 's' : ''}: ${formatoMoneda(costo, moneda)}. Mientras tanto, las cadenas compran menos.`;
    }
    case 'rotura': {
      const listas = lineasListas(o).filter((l) => l.parada <= 0);
      if (listas.length === 0) return null;
      const l = listas[enteroEntre(az, 0, listas.length - 1)];
      l.parada = Math.round(valor);
      const arreglo = redondear(importadoUSD(p, e.pais, D.mantenimiento.arregloUSD * (valor >= 6 ? 6 : 2)));
      gastar(p, e, 'otrosGastos', arreglo, valor >= 6 ? 'Incendio en la planta: máquinas y obra' : 'Arreglo de una máquina clave', { iva: true, plazoSemanas: 2 });
      return `La ${datosLinea(e, l).nombre.toLowerCase()} queda parada ${l.parada} semanas. El arreglo sale ${formatoMoneda(arreglo, moneda)}${valor >= 6 ? ' (el seguro cubre una parte, pero no las ventas perdidas)' : ''}.`;
    }
    case 'moda':
      ef.moda = valor;
      ef.semanasModa = 20;
      return null;
    case 'importados':
      ef.importados = limitar(ef.importados + valor, 0, 0.8);
      return null;
    case 'reputacion':
      o.reputacion = limitar(o.reputacion + valor, 0, 1);
      return null;
    case 'conocimiento':
      e.marketing.conocimiento = limitar(e.marketing.conocimiento + valor, 0.001, 0.95);
      return null;
    case 'pedidoGrande': {
      if (o.modo !== 'pedido') return null;
      const prod = estrella(e, o);
      if (!prod) return null;
      const d = datosProducto(e, prod.id);
      const x: PedidoCliente = { id: nuevoId(p, 'pc'), cliente: D.pedidos.clientes[enteroEntre(az, 0, D.pedidos.clientes.length - 1)], productoId: prod.id, unidades: Math.round((d.pedido.maximo * valor) / 50) * 50, precio: redondear(precioPedido(p, e, prod.id) * 1.05), semanaEntrega: p.semana + D.pedidos.semanasEntrega[1] + 4, vence: p.semana + 2, estado: 'ofrecido', urgente: false, multas: 0 };
      o.pedidos.push(x);
      return `Es por ${formatoNumero(x.unidades)} ${d.corto} para dentro de ${x.semanaEntrega - p.semana} semanas. Lo ves en la Planta, con los pedidos ofrecidos.`;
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
  for (const x of o.productos) {
    x.precio = r(x.precio);
    x.stock.valor = r(x.stock.valor);
    x.insumo.valor = r(x.insumo.valor);
  }
  for (const x of o.compras) {
    x.costoUnitario = r(x.costoUnitario);
    x.adelanto = r(x.adelanto);
  }
  for (const x of o.pedidos) {
    x.precio = r(x.precio);
    x.multas = r(x.multas);
  }
  const s = o.semana;
  s.ventas = r(s.ventas);
  s.costoMateriales = r(s.costoMateriales);
  s.garantias = r(s.garantias);
  s.energia = r(s.energia);
  for (const m of [...o.meses, o.mesActual]) {
    m.ventas = r(m.ventas);
    m.costoMateriales = r(m.costoMateriales);
    m.garantias = r(m.garantias);
    m.energia = r(m.energia);
    m.sueldosPlanta = r(m.sueldosPlanta);
    m.liquidado = r(m.liquidado);
  }
}

export const FAMILIA_INDUSTRIA: ModuloFamilia = {
  id: 'industria',
  semanasPrevision: 44,
  areaAutomatica: (_e, id) =>
    id === 'produccion'
      ? 'La gente de las líneas se contrata y se despide sola con las líneas y los turnos: cambiá los turnos en "Planta".'
      : id === 'calidad'
        ? 'La gente de control sale de las líneas, los turnos y el nivel de control que elijas en "Planta".'
        : id === 'administracion'
          ? 'Administración crece sola con el tamaño de la fábrica (una persona cada 50, desde las 25).'
          : null,
  sueldoMinimoArea: (e, id) =>
    id === 'produccion' || id === 'calidad'
      ? {
          minimo: 0.9,
          motivo:
            e.pais === 'AR'
              ? 'En la planta no se puede pagar menos del 90% del mercado: es lo que fija el convenio del gremio (pagar menos termina en juicios y paros).'
              : 'En la planta no se consigue gente por menos del 90% del mercado: las fábricas de al lado pagan más y se van.',
        }
      : null,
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
