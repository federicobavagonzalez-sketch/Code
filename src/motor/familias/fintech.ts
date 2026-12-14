// Familia 10 · Fintech y bancos: financiera, pagos y banco.
// El producto es plata. Una financiera presta su capital (y lo que le prestan) y gana si le devuelven:
// aprobar más trae volumen y más mora. Una empresa de pagos se queda con una parte chica de cada venta de
// sus comercios (lo grueso es de las tarjetas), y la plata de los comercios pasa por su caja. Un banco presta
// la plata de sus ahorristas, pero el regulador le exige capital y una parte de los depósitos quieta.
//
// Contabilidad: los préstamos son "cartera" (activo) y se les resta una "previsión" por lo que no se va a
// cobrar; lo que debés a ahorristas, usuarios de la billetera y comercios es "plata de clientes" (pasivo);
// las líneas de bancos y los fideicomisos, "fondeo".

import { mercadoEpoca } from '../mundo/tecnologias';
import type { DatosBandaPuntaje, DatosLicencia, DatosProductoCredito, DatosRubroFintech, DatosSegmentoComercio } from '../../datos/tipos';
import { estadoResultados, mover, registrar, sumarMovimientos, totalActivo, totalPatrimonio } from '../contabilidad/libro';
import { aUSD, ciudad, datosPais, desdeUSD, deUSD, fechaDe, limitar, monedaDe, nuevoId, RUBROS } from '../contexto';
import { sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { areaDelFundador, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, gastar, pagarPasivo, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { Cobranza, CohorteCredito, Empresa, EstadoFintech, EstadoPartida, FondeoEstado, MesFintech, PoliticaCredito, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const SEMANAS_MES = 52 / 12;
/** Previsión que se exige por cada tramo de atraso (lo que se espera perder). */
const PREVISION = { mora30: 0.2, mora60: 0.5, mora90: 0.85 };
/** De los que se atrasan, cuántos se ponen al día cada mes según cómo cobrás (en el primer tramo; después, menos). */
const CURA: Record<Cobranza, number> = { amable: 0.38, firme: 0.48, agresiva: 0.56 };
/** De lo castigado, cuánto se recupera después con agencias y juicios. */
const RECUPERO: Record<Cobranza, number> = { amable: 0.05, firme: 0.1, agresiva: 0.16 };
const SEGMENTO_PUNTAJE: Record<string, number> = { barato: 540, intermedio: 620, premium: 700 };
const SEGMENTO_TASA: Record<string, number> = { barato: 1.25, intermedio: 1, premium: 0.82 };

export function datosFintech(e: Empresa): DatosRubroFintech {
  return RUBROS[e.rubro] as DatosRubroFintech;
}

function op(e: Empresa): EstadoFintech {
  if (e.operacion.tipo !== 'fintech') throw new Error('La empresa no es una fintech');
  return e.operacion;
}

export function esPagos(e: Empresa): boolean {
  return datosFintech(e).tipo === 'pagos';
}

export function esBanco(e: Empresa): boolean {
  return datosFintech(e).tipo === 'banco';
}

export function producto(e: Empresa, id: string): DatosProductoCredito {
  const x = datosFintech(e).productos.find((y) => y.id === id);
  if (!x) throw new Error(`Producto desconocido: ${id}`);
  return x;
}

export function datosLicencia(e: Empresa, id: string): DatosLicencia | undefined {
  return datosFintech(e).licencias.find((x) => x.id === id);
}

export function licenciaActual(e: Empresa, o: EstadoFintech = op(e)): DatosLicencia {
  return datosLicencia(e, o.licencia.actual) ?? datosFintech(e).licencias[0];
}

/** Tasa de referencia del país (la del banco central) hoy. */
export function tasaReferencia(p: EstadoPartida, e: Empresa): number {
  return Math.max(0.005, p.mundo.paises[e.pais].tasaBase);
}

/** Tasa anual a la que prestan los demás este producto. */
export function tasaMercado(p: EstadoPartida, e: Empresa, pr: DatosProductoCredito): number {
  return tasaReferencia(p, e) + pr.spreadMercado[e.pais];
}

/** Lo que pagan los demás bancos por los depósitos. */
export function tasaDepositosMercado(p: EstadoPartida, e: Empresa): number {
  return tasaReferencia(p, e) * (e.pais === 'AR' ? 0.75 : 0.55);
}

export function montoPrestamo(p: EstadoPartida, e: Empresa, pr: DatosProductoCredito): Centavos {
  return desdeUSD(p, e.pais, pr.montoUSD, pr.paraEmpresas || pr.paraComercios ? 'consumo' : 'servicios');
}

/** Comisión que cobran los demás al comercio si le acreditan en `plazo` semanas (más rápido, más caro). */
export function comisionReferencia(p: EstadoPartida, e: Empresa, plazo: number): number {
  const D = datosFintech(e);
  const base = D.comisionMercado?.[e.pais] ?? 0.03;
  const tipico = D.plazoMercado?.[e.pais] ?? 1;
  return Math.max(0.005, base + (tasaReferencia(p, e) * (tipico - plazo)) / 52 * 1.3);
}

// ---------------- Cartera ----------------

export function saldoCohorte(c: CohorteCredito): Centavos {
  return c.alDia + c.mora30 + c.mora60 + c.mora90;
}

export function carteraTotal(o: EstadoFintech, productoId?: string): Centavos {
  return o.cohortes.filter((c) => !productoId || c.producto === productoId).reduce((s, c) => s + saldoCohorte(c), 0);
}

/** Mora a 90 días: lo que tiene más de 60 días de atraso, sobre la cartera (como lo miden los bancos, con el tramo de 61–90 incluido). */
export function mora90(o: EstadoFintech): number {
  const total = carteraTotal(o);
  if (total <= 0) return 0;
  return o.cohortes.reduce((s, c) => s + c.mora60 + c.mora90, 0) / total;
}

export function enMora(o: EstadoFintech): Centavos {
  return o.cohortes.reduce((s, c) => s + c.mora30 + c.mora60 + c.mora90, 0);
}

/** Préstamos vivos (aproximado: los de cada tanda, en proporción a lo que queda). */
export function prestamosVivos(o: EstadoFintech): number {
  return o.cohortes.reduce((s, c) => s + (c.otorgado > 0 ? (c.prestamos * saldoCohorte(c)) / c.otorgado : 0), 0);
}

/** Clientes que hay que atender: deudores, comercios o cuentas. */
export function clientesActivos(e: Empresa, o: EstadoFintech = op(e)): number {
  if (esPagos(e)) return Object.values(o.comercios).reduce((s, x) => s + x, 0);
  if (esBanco(e)) return o.clientes;
  return prestamosVivos(o);
}

function fraccionSobre(b: DatosBandaPuntaje, hasta: number, umbral: number): number {
  if (umbral <= b.desde) return 1;
  if (umbral >= hasta) return 0;
  return (hasta - umbral) / (hasta - b.desde);
}

export interface EvaluacionPolitica {
  /** Parte de las solicitudes que se aprueban. */
  aprobacion: number;
  /** Probabilidad anual de no pagar de los aprobados (con la economía normal). */
  riesgo: number;
  pasos: string[];
}

/** Qué pasa con una política: a cuántos aprobás y qué tan riesgosos son. */
export function evaluarPolitica(p: EstadoPartida, e: Empresa, o: EstadoFintech, pr: DatosProductoCredito, pol: PoliticaCredito): EvaluacionPolitica {
  const D = datosFintech(e);
  let aprob = 0;
  let pond = 0;
  D.bandas.forEach((b, i) => {
    const hasta = D.bandas[i + 1]?.desde ?? 851;
    const f = fraccionSobre(b, hasta, pol.puntajeMinimo) * b.parte;
    aprob += f;
    pond += f * b.incumplimiento;
  });
  const pasos: string[] = [];
  if (aprob <= 0) return { aprobacion: 0, riesgo: 0, pasos: ['Con ese puntaje mínimo no aprobás a nadie.'] };
  let riesgo = pond / aprob;
  pasos.push(`Aprobás al ${formatoPorcentaje(aprob, 0)} de los que piden (puntaje ${formatoNumero(pol.puntajeMinimo)} o más). Según el buró, ${formatoPorcentaje(riesgo, 1)} de ellos no paga en un año.`);
  if (pr.riesgoRelativo !== 1) {
    riesgo *= pr.riesgoRelativo;
    pasos.push(`× ${formatoNumero(pr.riesgoRelativo, 2)} por el tipo de préstamo (${pr.nombre.toLowerCase()})`);
  }
  const pais = D.riesgoPais[e.pais];
  if (pais !== 1) {
    riesgo *= pais;
    pasos.push(`× ${formatoNumero(pais, 1)} porque en ${datosPais(e.pais).nombre} se paga peor (ingresos que cambian, menos historial)`);
  }
  // Selección adversa: si cobrás más caro que el resto, los que te aceptan son los que nadie más aprueba.
  const rel = pol.tasa / Math.max(0.01, tasaMercado(p, e, pr));
  const adversa = limitar(Math.pow(rel, 0.7), 0.75, 1.8);
  if (Math.abs(adversa - 1) > 0.01) {
    riesgo *= adversa;
    pasos.push(`× ${formatoNumero(adversa, 2)} porque tu tasa es ${formatoPorcentaje(rel, 0)} de la del mercado (${rel > 1 ? 'los buenos pagadores se van a otro lado' : 'te eligen los mejores'})`);
  }
  const modelo = 1 - o.modeloRiesgo * 0.07 - bonusCargo(e, 'riesgo') * 0.08;
  if (modelo < 0.999) {
    riesgo *= modelo;
    pasos.push(`× ${formatoNumero(modelo, 2)} por tu modelo de riesgo (nivel ${formatoNumero(o.modeloRiesgo, 1)}) y quien lo dirige`);
  }
  const fund = areaDelFundador(p, e);
  if (fund?.area === 'riesgo' && p.fundador.conocimiento.fintech >= 60) {
    riesgo *= 0.93;
    pasos.push('× 0,93 porque aprobás vos, que sabés de crédito');
  }
  return { aprobacion: aprob, riesgo: limitar(riesgo, 0.002, 0.8), pasos };
}

/** De cada 100 que se atrasan, cuántos terminan sin pagar, según cómo cobrás. */
function caminoAlIncumplimiento(cura: number): number {
  return (1 - cura) * (1 - cura * 0.5) * (1 - cura * 0.2);
}

function factorEconomiaMora(p: EstadoPartida, e: Empresa): number {
  const ep = p.mundo.paises[e.pais];
  // En una recesión la mora se dispara (hasta el doble); en un auge baja un poco.
  return limitar(1 - ep.ciclo * 0.6, 0.75, 2.2);
}

// ---------------- Creación ----------------

function mesVacio(): MesFintech {
  return { otorgado: 0, solicitudes: 0, aprobadas: 0, rechazadasCapacidad: 0, sinFondeo: 0, intereses: 0, cargos: 0, comisiones: 0, costoFondeo: 0, incobrables: 0, castigos: 0, recuperos: 0, tpv: 0, fraude: 0, costoRed: 0, comerciosNuevos: 0, comerciosBajas: 0, clientesNuevos: 0, caidas: 0 };
}

function semanaVacia(): EstadoFintech['semana'] {
  return { solicitudes: 0, revisables: 0, aprobadas: 0, otorgado: 0, tpv: 0, capacidadRevision: 0, usoSistema: 0, sinFondeo: 0, aprobacion: 0 };
}

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoFintech {
  const D = datosFintech(e);
  const escala = e.pais === 'US' ? 1 : 0.08;
  e.mercados.push(crearMercado(p, az, `${D.nombre} en ${datosPais(e.pais).nombre}`, D.nombresCompetidores, 6, D.calidadCompetidores, 0, (D.mercadoUSD / 50_000_000) * escala, opc.ciudadId));
  const politicas: Record<string, PoliticaCredito> = {};
  for (const pr of D.productos) {
    let activo = pr.inicial;
    if (D.tipo === 'financiera') activo = e.modelo === 'comercios' ? pr.id === 'comercios' : pr.id === 'personales';
    if (D.tipo === 'banco' && pr.paraEmpresas) activo = e.cliente === 'todos';
    const tasaBase = tasaReferencia(p, e) + pr.spreadMercado[e.pais];
    politicas[pr.id] = {
      activo,
      puntajeMinimo: (SEGMENTO_PUNTAJE[e.segmento] ?? D.puntajeInicial) + (D.tipo === 'banco' ? 30 : 0),
      tasa: Math.round(tasaBase * (SEGMENTO_TASA[e.segmento] ?? 1) * 200) / 200,
      plazoMeses: pr.plazoInicial,
    };
  }
  const comercios: Record<string, number> = {};
  for (const s of D.comercios ?? []) comercios[s.id] = 0;
  const comisionBase = D.comisionMercado?.[e.pais] ?? 0;
  const o: EstadoFintech = {
    tipo: 'fintech',
    licencia: { actual: D.licenciaInicial[e.pais], tramite: null, semanasRestantes: 0 },
    politicas,
    cohortes: [],
    cobranza: 'firme',
    modeloRiesgo: 0,
    antifraude: 0,
    fondeos: D.fondeos.map((f) => ({ id: f.id, estado: 'no', semanasRestantes: 0, limite: 0, usado: 0, tasa: 0, cortado: 0 })),
    comercios,
    comision: Math.round(comisionBase * ({ barato: 0.85, intermedio: 1, premium: 1.15 }[e.segmento] ?? 1) * 1000) / 1000,
    plazoAcreditacion: Math.round(D.plazoMercado?.[e.pais] ?? 0),
    billetera: e.modelo === 'billetera',
    saldoBilletera: 0,
    clientes: 0,
    tasaDepositos: Math.round(tasaDepositosMercado(p, e) * 400) / 400,
    depositos: 0,
    sucursales: [],
    confiabilidad: 95,
    reputacion: limitar(35 + p.fundador.reputacion * 0.2 + (p.fundador.conocimiento.fintech - 30) / 6, 20, 65),
    satisfaccion: 60,
    shockMora: 1,
    semanasShockMora: 0,
    shockFraude: 1,
    semanasShockFraude: 0,
    topeTasa: null,
    capitalExtra: 0,
    semanasSinCapital: 0,
    semanasPatrimonioNegativo: 0,
    porAcreditar: [],
    atrasoComercios: 0,
    recuperos: [],
    competencia: 1,
    semana: semanaVacia(),
    mesActual: mesVacio(),
    meses: [],
  };
  e.operacion = o;
  if (D.tipo === 'banco' && e.modelo === 'sucursales') o.sucursales.push(nuevaSucursal(p, e, opc.ciudadId, 1));
  return o;
}

function nuevaSucursal(p: EstadoPartida, e: Empresa, ciudadId: string, numero: number): { id: string; nombre: string; ciudadId: string; estado: 'enObra'; semanasRestantes: number } {
  const D = datosFintech(e);
  return { id: nuevoId(p, 'su'), nombre: `Sucursal ${ciudad(e.pais, ciudadId).nombre}${numero > 1 ? ` ${numero}` : ''}`, ciudadId, estado: 'enObra', semanasRestantes: D.sucursal?.semanasObra ?? 20 };
}

export function costoSucursal(p: EstadoPartida, e: Empresa): Centavos {
  return desdeUSD(p, e.pais, datosFintech(e).sucursal?.obraUSD ?? 0, 'obras');
}

export function alquilerSucursal(p: EstadoPartida, e: Empresa, ciudadId: string): Centavos {
  return redondear(desdeUSD(p, e.pais, datosFintech(e).sucursal?.alquilerMesUSD ?? 0, 'alquileres') * ciudad(e.pais, ciudadId).alquilerRelativo);
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const o = op(e);
  const D = datosFintech(e);
  gastar(p, e, 'gastosGenerales', desdeUSD(p, e.pais, D.inversionInicialUSD, 'servicios'), 'Puesta en marcha: abogados, sistemas, programa antilavado y alta en los burós', { iva: false });
  const lic = licenciaActual(e, o);
  if (lic.costoUSD[e.pais] > 0) gastar(p, e, 'gastosGenerales', desdeUSD(p, e.pais, lic.costoUSD[e.pais], 'servicios'), `Licencia: ${lic.nombre.toLowerCase()}`, { iva: false });
  for (const s of o.sucursales) comprarBien(p, e, `Obra y bóveda (${s.nombre})`, costoSucursal(p, e), 120, { iva: false });
  comprarBien(p, e, 'Computadoras y oficina', desdeUSD(p, e.pais, 4_000, 'consumo'), 36, { iva: false });
}

// ---------------- Capital y liquidez ----------------

export function patrimonio(e: Empresa): Centavos {
  return totalPatrimonio(e.libro);
}

/** Capital exigido sobre la cartera (activos ponderados por riesgo). */
export function capitalExigido(e: Empresa, o: EstadoFintech = op(e)): number {
  const base = datosFintech(e).capitalExigido[e.pais];
  return base > 0 ? base + o.capitalExtra : 0;
}

/** Capital sobre activos ponderados por riesgo (la cartera, neta de previsiones). */
export function ratioCapital(e: Empresa, o: EstadoFintech = op(e)): number {
  const pond = carteraTotal(o) + e.libro.saldos.previsiones;
  return pond > 0 ? patrimonio(e) / pond : 9;
}

/** Plata que no se puede prestar: el encaje sobre los depósitos y lo que se les debe a los comercios. */
export function liquidezInmovilizada(p: EstadoPartida, e: Empresa, o: EstadoFintech = op(e)): Centavos {
  const D = datosFintech(e);
  if (esBanco(e)) return redondear(o.depositos * (D.encaje?.[e.pais] ?? 0));
  if (esPagos(e)) {
    // Lo que les debés a los comercios y a los usuarios, menos lo que te va a pagar la red.
    const red = e.tesoreria.aCobrar.filter((x) => x.origen === 'red').reduce((s, x) => s + x.monto, 0);
    return Math.max(0, -e.libro.saldos.fondosClientes - red);
  }
  void p;
  return 0;
}

/** Gasto fijo aproximado de un mes (sueldos, plataforma, alquileres): el colchón de caja que no se presta. */
function gastoFijoMes(p: EstadoPartida, e: Empresa, o: EstadoFintech): Centavos {
  const D = datosFintech(e);
  let total = desdeUSD(p, e.pais, D.plataformaMesUSD, 'software');
  for (const a of e.equipo.areas) total += Math.max(personas(a), a.objetivo) * sueldoArea(p, e, a) * 1.3;
  for (const m of Object.values(e.marketing.presupuestos)) total += m;
  for (const x of e.equipo.ejecutivos) total += x.sueldo * 1.3;
  total += e.politicas.sueldoFundador * 1.3;
  for (const s of o.sucursales) total += alquilerSucursal(p, e, s.ciudadId);
  return total;
}

/** Colchón de caja que no se presta: dos meses de gastos fijos y de cuotas, y los impuestos que se deben. */
export function colchonCaja(p: EstadoPartida, e: Empresa, o: EstadoFintech = op(e)): Centavos {
  // Más las cuotas de los préstamos de la empresa y los impuestos que ya se deben.
  const cuotas = e.financiamiento.prestamos.reduce((t, x) => t + (x.saldo > 0 ? x.cuotaMensual : 0), 0);
  return gastoFijoMes(p, e, o) * 2 + cuotas * 2 + Math.max(0, -(e.libro.saldos.impuestosAPagar ?? 0));
}

/** Caja libre para prestar: lo que hay menos lo inmovilizado y el colchón. */
export function cajaPrestable(p: EstadoPartida, e: Empresa, o: EstadoFintech = op(e)): Centavos {
  return Math.max(0, e.libro.saldos.caja - liquidezInmovilizada(p, e, o) - colchonCaja(p, e, o));
}

/** Cuánta cartera más deja el capital (bancos) o el contrato con el socio. */
export function margenCapital(e: Empresa, o: EstadoFintech = op(e)): Centavos {
  const exig = capitalExigido(e, o);
  if (exig <= 0) return Number.MAX_SAFE_INTEGER;
  return Math.max(0, redondear(patrimonio(e) / exig - (carteraTotal(o) + e.libro.saldos.previsiones)));
}

function usarFondeo(p: EstadoPartida, e: Empresa, o: EstadoFintech, necesario: Centavos): Centavos {
  necesario = redondear(necesario);
  let conseguido = 0;
  const orden = [...o.fondeos].filter((f) => f.estado === 'si' && f.cortado <= 0).sort((a, b) => a.tasa - b.tasa);
  for (const f of orden) {
    if (conseguido >= necesario) break;
    const libre = Math.max(0, f.limite - f.usado);
    const toma = redondear(Math.min(libre, necesario - conseguido));
    if (toma <= 0) continue;
    f.usado += toma;
    mover(e.libro, p.semana, `Fondeo: ${nombreFondeo(e, f)}`, 'caja', 'fondeo', toma, 'financiacion');
    conseguido += toma;
  }
  return conseguido;
}

function devolverFondeo(p: EstadoPartida, e: Empresa, f: FondeoEstado, monto: Centavos): void {
  const m = redondear(Math.min(monto, f.usado, Math.max(0, e.libro.saldos.caja)));
  if (m <= 0) return;
  f.usado -= m;
  mover(e.libro, p.semana, `Devolución: ${nombreFondeo(e, f)}`, 'fondeo', 'caja', m, 'financiacion');
}

export function nombreFondeo(e: Empresa, f: FondeoEstado): string {
  return datosFintech(e).fondeos.find((x) => x.id === f.id)?.nombre ?? f.id;
}

/** Si se puede pedir un fondeo y, si no, por qué. */
export function requisitosFondeo(p: EstadoPartida, e: Empresa, o: EstadoFintech, id: string): string | null {
  const d = datosFintech(e).fondeos.find((x) => x.id === id);
  if (!d) return 'No existe.';
  const cart = aUSD(p, e.pais, carteraTotal(o));
  if (cart < d.carteraMinimaUSD) return `Piden una cartera de al menos ${formatoMoneda(deUSD(p, e.pais, d.carteraMinimaUSD), monedaDe(e.pais))}.`;
  if (e.historial.length < d.mesesHistoria) return `Piden ${formatoNumero(d.mesesHistoria)} meses de historia.`;
  if (mora90(o) > d.moraMaxima) return `Con la mora a 90 días arriba de ${formatoPorcentaje(d.moraMaxima, 0)} no te fondean.`;
  if (patrimonio(e) <= 0) return 'Con el patrimonio negativo nadie te presta.';
  return null;
}

function limiteFondeo(p: EstadoPartida, e: Empresa, id: string): { limite: Centavos; tasa: number } {
  const d = datosFintech(e).fondeos.find((x) => x.id === id);
  if (!d) return { limite: 0, tasa: 0 };
  const cfo = bonusCargo(e, 'finanzas');
  const conoce = p.fundador.conocimiento.fintech >= 60 ? 1.1 : 1;
  return {
    limite: redondear(Math.max(0, patrimonio(e)) * d.multiploPatrimonio * (1 + cfo * 0.3) * conoce),
    tasa: tasaReferencia(p, e) + d.spread[e.pais] - cfo * 0.01,
  };
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const D = datosFintech(e);
  const moneda = monedaDe(e.pais);

  // Trámites: licencia, fondeos y sucursales.
  if (o.licencia.tramite && --o.licencia.semanasRestantes <= 0) {
    o.licencia.actual = o.licencia.tramite;
    o.licencia.tramite = null;
    const l = licenciaActual(e, o);
    sucesos.push({ tipo: 'empresa', titulo: `Tenés licencia propia: ${l.nombre.toLowerCase()}`, texto: 'Dejás de pagarle al socio y los clientes grandes confían más en vos.', frena: true });
  }
  for (const f of o.fondeos) {
    if (f.estado === 'tramite' && --f.semanasRestantes <= 0) {
      const l = limiteFondeo(p, e, f.id);
      f.estado = 'si';
      f.limite = l.limite;
      f.tasa = l.tasa;
      sucesos.push({ tipo: 'empresa', titulo: `Conseguiste fondeo: ${nombreFondeo(e, f)}`, texto: `Podés usar hasta ${formatoMoneda(f.limite, moneda)} a una tasa de ${formatoPorcentaje(f.tasa, 1)} por año. Se usa solo cuando tu caja no alcanza para prestar.`, frena: false });
    }
    if (f.cortado > 0) {
      // Te lo cortaron: se devuelve en cuotas semanales.
      const cuota = redondear(f.usado / Math.max(1, f.cortado));
      devolverFondeo(p, e, f, cuota);
      f.cortado--;
      if (f.cortado <= 0) {
        f.estado = 'no';
        f.limite = 0;
      }
    }
    if (f.usado > 0) {
      const int = redondear((f.usado * f.tasa) / 52);
      gastar(p, e, 'costoFondeo', int, `Intereses: ${nombreFondeo(e, f)}`, { iva: false });
      o.mesActual.costoFondeo += int;
    }
  }
  for (const s of o.sucursales) {
    if (s.estado === 'enObra' && --s.semanasRestantes <= 0) {
      s.estado = 'abierta';
      sucesos.push({ tipo: 'empresa', titulo: `¡Abrió ${s.nombre}!`, texto: 'La gente de la zona puede abrir su cuenta en persona: confían más en lo que ven.', frena: false });
    }
  }
  if (o.semanasShockMora > 0 && --o.semanasShockMora <= 0) o.shockMora = 1;
  if (o.semanasShockFraude > 0 && --o.semanasShockFraude <= 0) o.shockFraude = 1;

  o.semana = semanaVacia();
  const econ = efectoEconomia(p.mundo.paises[e.pais], D.sensibilidad.economia) * mercadoEpoca(p, e.rubro);

  // Marca: canales, boca en boca.
  const adultos = datosPais(e.pais).poblacion * 0.7;
  let alcance = 0;
  const contactos: Record<string, number> = {};
  for (const canal of D.canales) {
    const ef = efectoCanal(p, e, canal, adultos / 52 / 20, 1 - bonusCargo(e, 'comercial') * 0.2);
    contactos[canal.id] = ef.contactos;
    alcance += (ef.contactos / Math.max(1, adultos / 20)) * canal.construyeMarca * 0.6;
  }
  alcance += (clientesActivos(e, o) * 2 * Math.max(0, (o.satisfaccion - 45) / 55)) / Math.max(1, adultos) * 0.5;
  actualizarConocimiento(e, alcance, 0.008);

  sucesos.push(...semanaCartera(p, e, o, az));
  if (esPagos(e)) sucesos.push(...semanaPagos(p, e, o, az, contactos, econ));
  if (esBanco(e)) sucesos.push(...semanaBanco(p, e, o, az, contactos, adultos));
  sucesos.push(...originar(p, e, o, contactos, adultos, econ));

  // Rendimiento de la caja: lo que sobra se invierte a corto plazo (letras, cauciones, fondos de dinero).
  // (en un banco, el encaje queda quieto en el banco central y no rinde)
  const libre = Math.max(0, e.libro.saldos.caja - gastoFijoMes(p, e, o) * 0.5 - (esBanco(e) ? liquidezInmovilizada(p, e, o) : 0));
  const rinde = redondear((libre * tasaReferencia(p, e) * (0.75 + bonusCargo(e, 'finanzas') * 0.1)) / 52);
  if (rinde > 0) vender(p, e, rinde, 'Rendimiento de la caja invertida a corto plazo', { exento: true, origen: 'inversiones' });

  // Lo que se queda el socio que te presta la licencia.
  const lic = licenciaActual(e, o);
  if (lic.comisionSocio > 0) {
    const base = esPagos(e) ? 0 : carteraTotal(o) + (esBanco(e) ? o.depositos : 0);
    const fee = redondear((base * lic.comisionSocio) / 52);
    if (fee > 0) gastar(p, e, 'comisiones', fee, 'Lo que se queda el socio que pone la licencia', { iva: false });
  }

  // Sistema: carga contra lo que aguantan tus desarrolladores (la plataforma alquilada aguanta algo sola).
  const capTec = (capacidadArea(p, e, 'tecnologia', bonusCargo(e, 'tecnologia')).valor + 0.6) * (1 + bonusCargo(e, 'tecnologia') * 0.4);
  const carga = esPagos(e) ? aUSD(p, e.pais, o.semana.tpv * SEMANAS_MES) / D.volumenPorDesarrollador : clientesActivos(e, o) / D.clientesPorDesarrollador;
  const uso = carga / Math.max(0.1, capTec);
  o.semana.usoSistema = uso;
  const objetivoConf = limitar(99 - Math.max(0, uso - 0.85) * 60, 40, 99.5);
  o.confiabilidad = limitar(o.confiabilidad + (objetivoConf - o.confiabilidad) * 0.2, 0, 100);
  if (uso > 1 && sucede(az, limitar((uso - 1) * 0.15, 0, 0.5))) {
    o.mesActual.caidas++;
    o.confiabilidad = limitar(o.confiabilidad - 5, 0, 100);
    o.reputacion = limitar(o.reputacion - 1, 0, 100);
    sucesos.push({ tipo: 'empresa', titulo: 'Se cayó el sistema unas horas', texto: `Tus clientes no pudieron ${esPagos(e) ? 'cobrar' : 'operar'} un rato. El sistema está al ${formatoPorcentaje(uso, 0)} de lo que aguanta: hacen falta más desarrolladores.`, frena: false });
  }

  // Plataforma: cada cliente activo cuesta algo por mes.
  const plataforma = redondear((desdeUSD(p, e.pais, D.plataformaPorClienteUSD, 'software') * clientesActivos(e, o)) / SEMANAS_MES);
  if (plataforma > 0) gastar(p, e, 'servidores', plataforma, 'Plataforma y servidores (por cliente)', { iva: false });

  // Satisfacción y reputación: atención, caídas, cobranza dura, comercios sin cobrar.
  // La app y la ayuda en línea resuelven solas una parte de las consultas.
  const capAt = capacidadArea(p, e, 'atencion').valor * D.clientesPorAtencion + Math.max(50, D.clientesPorAtencion * 0.4);
  const cliAct = clientesActivos(e, o);
  let objetivo = 70 - Math.min(35, Math.max(0, cliAct / capAt - 1) * 25) - (100 - o.confiabilidad) * 0.8;
  if (o.cobranza === 'agresiva') objetivo -= 8;
  if (o.atrasoComercios > 0) objetivo -= 25;
  o.satisfaccion = limitar(o.satisfaccion + (objetivo - o.satisfaccion) * 0.1, 0, 100);
  o.reputacion = limitar(o.reputacion + (o.satisfaccion - o.reputacion) * 0.01, 0, 100);

  // Capital: el regulador (o el socio) mira el capital sobre la cartera.
  const exig = capitalExigido(e, o);
  if (exig > 0 && carteraTotal(o) > 0) {
    const r = ratioCapital(e, o);
    if (r < exig) {
      o.semanasSinCapital++;
      if (o.semanasSinCapital === 1) sucesos.push({ tipo: 'empresa', titulo: 'Estás debajo del capital exigido', texto: `Tu capital es el ${formatoPorcentaje(r, 1)} de la cartera y se exige ${formatoPorcentaje(exig, 1)}. Hasta que pongas capital (o achiques la cartera) no podés prestar más.`, frena: true });
    } else o.semanasSinCapital = 0;
  }
  // Con plata de clientes adentro, el patrimonio negativo no se tolera: a los seis meses, el regulador cierra.
  if (e.libro.saldos.fondosClientes < 0 && patrimonio(e) < 0) {
    o.semanasPatrimonioNegativo++;
    if (o.semanasPatrimonioNegativo === 1 || o.semanasPatrimonioNegativo === 13 || o.semanasPatrimonioNegativo === 22) {
      const quedan = 26 - o.semanasPatrimonioNegativo;
      sucesos.push({ tipo: 'empresa', titulo: 'El regulador te advierte: patrimonio negativo', texto: `Las pérdidas ya superan lo que pusieron los dueños y estás manejando plata de clientes. Si en ${formatoNumero(quedan)} semanas no ponés capital (socios o inversores) o volvés a ganar, te cierran.`, frena: true });
    }
  } else o.semanasPatrimonioNegativo = 0;
  return sucesos;
}

/** Cobros, atrasos, castigos y previsiones de la cartera. */
function semanaCartera(p: EstadoPartida, e: Empresa, o: EstadoFintech, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  if (o.cohortes.length === 0 && o.recuperos.length === 0) return sucesos;
  const D = datosFintech(e);
  // Los gestores de cobranza: si no alcanzan, se cura menos.
  // Sin área de cobranzas (los préstamos a comercios se cobran reteniendo parte de sus ventas), la cobranza es automática.
  const conGestores = e.equipo.areas.some((a) => a.id === 'cobranzas');
  // Los mensajes y recordatorios automáticos del sistema cubren una parte de las cuentas atrasadas.
  const capGest = conGestores ? (capacidadArea(p, e, 'cobranzas').valor + 0.3) * D.cuentasPorGestor : Number.MAX_SAFE_INTEGER;
  const cuentasMora = o.cohortes.reduce((s, c) => s + (c.otorgado > 0 ? (c.prestamos * (c.mora30 + c.mora60 + c.mora90)) / c.otorgado : 0), 0);
  const cobertura = cuentasMora > 0 ? limitar(capGest / cuentasMora, 0, 1) : 1;
  const cura = CURA[o.cobranza] * (0.45 + 0.55 * cobertura);
  const camino = caminoAlIncumplimiento(CURA.firme);
  const economia = factorEconomiaMora(p, e) * o.shockMora;
  let interes = 0;
  let capital = 0;
  let castigo = 0;
  for (const c of o.cohortes) {
    if (saldoCohorte(c) <= 0) continue;
    // Tramos de atraso: cada semana una parte de lo atrasado avanza de tramo o se pone al día.
    const pasa = 1 / SEMANAS_MES;
    const m30 = c.mora30 * pasa;
    const m60 = c.mora60 * pasa;
    const m90 = c.mora90 / 13;
    const cura30 = redondear(m30 * cura);
    const cura60 = redondear(m60 * cura * 0.5);
    const cura90 = redondear(m90 * cura * 0.2);
    const a60 = redondear(m30) - cura30;
    const a90 = redondear(m60) - cura60;
    const cast = redondear(m90) - cura90;
    // Los que se atrasan por primera vez.
    const h = (c.riesgo * economia) / 52 / camino;
    const nuevos = redondear(c.alDia * limitar(h, 0, 0.2));
    c.alDia += cura30 + cura60 + cura90 - nuevos;
    c.mora30 += nuevos - redondear(m30);
    c.mora60 += a60 - redondear(m60);
    c.mora90 += a90 - redondear(m90);
    c.castigado += cast;
    castigo += cast;
    // Los que están al día pagan su cuota: interés y capital.
    const int = redondear((c.alDia * c.tasa) / 52);
    const cap = c.semanasRestantes > 0 ? redondear(c.alDia / c.semanasRestantes) : c.alDia;
    c.alDia -= cap;
    c.interesCobrado += int;
    interes += int;
    capital += cap;
    if (c.semanasRestantes > 0) c.semanasRestantes--;
    if (c.otorgado > 0) c.pico90 = Math.max(c.pico90, (c.mora60 + c.mora90) / c.otorgado);
    // Redondeos: nada negativo.
    for (const k of ['alDia', 'mora30', 'mora60', 'mora90'] as const) if (c[k] < 0) c[k] = 0;
  }
  if (capital > 0) mover(e.libro, p.semana, 'Cobro de cuotas: capital', 'caja', 'cartera', capital);
  if (interes > 0) {
    vender(p, e, interes, 'Cobro de cuotas: intereses', { exento: true, origen: 'clientes' });
    o.mesActual.intereses += interes;
  }
  if (castigo > 0) {
    mover(e.libro, p.semana, 'Castigo de préstamos incobrables', 'previsiones', 'cartera', castigo);
    o.mesActual.castigos += castigo;
    o.recuperos.push({ semana: p.semana + 12, monto: redondear(castigo * RECUPERO[o.cobranza] * (0.6 + 0.4 * cobertura)) });
  }
  // Recuperos de lo castigado (agencias y juicios).
  const quedan: typeof o.recuperos = [];
  for (const r of o.recuperos) {
    if (r.semana <= p.semana) {
      if (r.monto > 0) {
        mover(e.libro, p.semana, 'Recupero de préstamos castigados', 'caja', 'incobrables', r.monto);
        o.mesActual.recuperos += r.monto;
      }
    } else quedan.push(r);
  }
  o.recuperos = quedan;
  // Cuadrar la cuenta de cartera con las tandas (los redondeos se acumulan).
  const dif = carteraTotal(o) - e.libro.saldos.cartera;
  if (dif !== 0 && Math.abs(dif) < 1000) mover(e.libro, p.semana, 'Ajuste de redondeo de la cartera', dif > 0 ? 'cartera' : 'incobrables', dif > 0 ? 'incobrables' : 'cartera', Math.abs(dif));
  ajustarPrevision(p, e, o);
  // Se borran las tandas terminadas (se guardan las últimas para la tabla).
  if (o.cohortes.length > 40) o.cohortes = o.cohortes.filter((c, i) => saldoCohorte(c) > 0 || i >= o.cohortes.length - 24);
  void az;
  return sucesos;
}

export function previsionExigida(o: EstadoFintech): Centavos {
  let total = 0;
  for (const c of o.cohortes) total += c.alDia * Math.min(0.5, c.riesgo * 0.5) + c.mora30 * PREVISION.mora30 + c.mora60 * PREVISION.mora60 + c.mora90 * PREVISION.mora90;
  return redondear(total);
}

function ajustarPrevision(p: EstadoPartida, e: Empresa, o: EstadoFintech): void {
  const exigida = previsionExigida(o);
  const actual = -e.libro.saldos.previsiones;
  const dif = exigida - actual;
  if (dif > 0) mover(e.libro, p.semana, 'Previsión por incobrables', 'incobrables', 'previsiones', dif);
  else if (dif < 0) mover(e.libro, p.semana, 'Previsión por incobrables (liberada)', 'previsiones', 'incobrables', -dif);
  o.mesActual.incobrables += dif;
}

/** Solicitudes de crédito de la semana para un producto. */
export function solicitudesSemana(p: EstadoPartida, e: Empresa, o: EstadoFintech, pr: DatosProductoCredito, pol: PoliticaCredito, contactos: Record<string, number>, adultos: number, econ: number): number {
  const elasticidad = datosFintech(e).elasticidad[e.segmento];
  const rel = pol.tasa / Math.max(0.01, tasaMercado(p, e, pr));
  const porTasa = limitar(Math.pow(rel, elasticidad), 0.15, 3);
  const porPlazo = 0.85 + 0.15 * Math.min(2, pol.plazoMeses / Math.max(1, pr.plazoInicial));
  let base: number;
  if (pr.paraComercios) base = (Object.values(o.comercios).reduce((s, x) => s + x, 0) * pr.solicitudesPorMil) / 1000 / 52;
  else if (pr.paraEmpresas) {
    const empresas = o.clientes * 0.04;
    const capOf = capacidadArea(p, e, 'oficiales', bonusCargo(e, 'comercial')).valor * 3;
    base = Math.min(capOf, (empresas * pr.solicitudesPorMil) / 1000 / 52 * 4);
  } else if (esBanco(e)) base = (o.clientes * pr.solicitudesPorMil) / 1000 / 52;
  else {
    // Los que te conocen y necesitan plata, más los que llegan por los canales.
    const organico = (adultos * 0.012 * e.marketing.conocimiento * pr.solicitudesPorMil) / 1000 / 52;
    const pagos = (contactos['comparadores'] ?? 0) * 0.3 * Math.min(2, porTasa) + (contactos['redes'] ?? 0) * 0.02 + (contactos['agencias'] ?? 0) * 0.05;
    base = organico + pagos * (pr.id === 'comercios' ? 0.6 : 1);
  }
  const estacion = fechaDe(p).mes === 11 || fechaDe(p).mes === 2 ? 1.2 : 1;
  return Math.max(0, base * porTasa * porPlazo * econ * estacion * o.competencia);
}

function originar(p: EstadoPartida, e: Empresa, o: EstadoFintech, contactos: Record<string, number>, adultos: number, econ: number): Suceso[] {
  const sucesos: Suceso[] = [];
  const D = datosFintech(e);
  const activos = D.productos.filter((pr) => o.politicas[pr.id]?.activo);
  if (activos.length === 0) return sucesos;
  // Capacidad de revisión: analistas (o vos), multiplicada por el modelo automático. Sin nadie, solo lo que decide el buró.
  const capRiesgo = capacidadArea(p, e, 'riesgo', bonusCargo(e, 'riesgo')).valor;
  const automatico = 1 + o.modeloRiesgo * 0.8;
  let capacidadTotal = 0;
  const pedidos: { pr: DatosProductoCredito; pol: PoliticaCredito; sol: number; ev: EvaluacionPolitica }[] = [];
  for (const pr of activos) {
    const pol = o.politicas[pr.id];
    if (o.topeTasa != null && pol.tasa > o.topeTasa) pol.tasa = o.topeTasa;
    const sol = solicitudesSemana(p, e, o, pr, pol, contactos, adultos, econ);
    pedidos.push({ pr, pol, sol, ev: evaluarPolitica(p, e, o, pr, pol) });
  }
  const totalSol = pedidos.reduce((s, x) => s + x.sol, 0);
  for (const x of pedidos) capacidadTotal += (30 + capRiesgo * x.pr.solicitudesAnalista) * automatico * (totalSol > 0 ? x.sol / totalSol : 1 / pedidos.length);
  o.semana.capacidadRevision = capacidadTotal;
  const revisadas = Math.min(totalSol, capacidadTotal);
  const k = totalSol > 0 ? revisadas / totalSol : 0;
  // Plata disponible: caja libre, lo que deja el capital y el fondeo.
  const bloqueado = o.semanasSinCapital > 0 || patrimonio(e) <= 0;
  let quiere = 0;
  for (const x of pedidos) quiere += x.sol * k * x.ev.aprobacion * montoPrestamo(p, e, x.pr);
  let disponible = bloqueado ? 0 : Math.min(quiere, margenCapital(e, o));
  // La caja libre se presta de a poco (las solicitudes llegan durante el mes, no todas juntas).
  const libre = redondear(cajaPrestable(p, e, o) * 0.35);
  if (disponible > libre) disponible = libre + usarFondeo(p, e, o, disponible - libre);
  const kFondeo = quiere > 0 ? limitar(disponible / quiere, 0, 1) : 0;
  const sinFondeo = redondear(quiere * (1 - kFondeo));
  o.semana.sinFondeo = sinFondeo;
  // Las que valdría la pena revisar: las que se podrían prestar con la plata que hay.
  o.semana.revisables = totalSol * (quiere > 0 ? limitar(disponible / quiere, 0, 1) : 1);
  o.mesActual.sinFondeo += sinFondeo;
  const f = fechaDe(p);
  for (const x of pedidos) {
    // Si no hay plata para prestarles, las solicitudes se cierran sin consultar al buró.
    const revis = x.sol * k * kFondeo;
    const aprobadas = revis * x.ev.aprobacion;
    const monto = redondear(aprobadas * montoPrestamo(p, e, x.pr));
    o.semana.solicitudes += x.sol;
    o.semana.aprobadas += aprobadas;
    o.mesActual.solicitudes += x.sol;
    o.mesActual.aprobadas += aprobadas;
    o.mesActual.rechazadasCapacidad += x.sol * (1 - k);
    // Consultas al buró: se pagan todas las revisadas.
    const buro = redondear(revis * desdeUSD(p, e.pais, D.consultaBuroUSD, 'software'));
    if (buro > 0) gastar(p, e, 'costoVentas', buro, 'Consultas a los burós de crédito', { iva: false });
    if (monto <= 0) continue;
    // La tanda del mes: si ya hay una de este producto, se suma (con tasa y plazo promedio).
    let c = o.cohortes.find((y) => y.producto === x.pr.id && y.anio === f.anio && y.mes === f.mes);
    const plazoSem = Math.round(x.pol.plazoMeses * SEMANAS_MES);
    if (!c) {
      c = { id: nuevoId(p, 'co'), producto: x.pr.id, semana: p.semana, anio: f.anio, mes: f.mes, otorgado: 0, prestamos: 0, tasa: x.pol.tasa, semanasRestantes: plazoSem, riesgo: x.ev.riesgo, alDia: 0, mora30: 0, mora60: 0, mora90: 0, castigado: 0, recuperado: 0, interesCobrado: 0, pico90: 0 };
      o.cohortes.push(c);
    }
    const peso = c.alDia + monto > 0 ? monto / (c.alDia + monto) : 1;
    c.tasa = c.tasa * (1 - peso) + x.pol.tasa * peso;
    c.riesgo = c.riesgo * (1 - peso) + x.ev.riesgo * peso;
    c.semanasRestantes = Math.round(c.semanasRestantes * (1 - peso) + plazoSem * peso);
    c.otorgado += monto;
    c.prestamos += aprobadas;
    c.alDia += monto;
    mover(e.libro, p.semana, `Préstamos otorgados: ${x.pr.nombre.toLowerCase()}`, 'cartera', 'caja', monto);
    const cargo = redondear(monto * x.pr.cargoOtorgamiento);
    if (cargo > 0) {
      vender(p, e, cargo, 'Cargos de otorgamiento', { exento: true, origen: 'clientes' });
      o.mesActual.cargos += cargo;
    }
    o.semana.otorgado += monto;
    o.mesActual.otorgado += monto;
  }
  // Aprobación según la política (aunque falte plata para darlos todos).
  o.semana.aprobacion = totalSol > 0 ? pedidos.reduce((s, x) => s + x.sol * x.ev.aprobacion, 0) / totalSol : pedidos.length > 0 ? pedidos.reduce((s, x) => s + x.ev.aprobacion, 0) / pedidos.length : 0;
  ajustarPrevision(p, e, o);
  return sucesos;
}

// ---------------- Pagos ----------------

export function atractivoComercio(p: EstadoPartida, e: Empresa, o: EstadoFintech, s: DatosSegmentoComercio): number {
  const D = datosFintech(e);
  const ref = comisionReferencia(p, e, o.plazoAcreditacion);
  const porComision = limitar(Math.pow(o.comision / Math.max(0.001, ref), s.elasticidad), 0.1, 4);
  const tipico = D.plazoMercado?.[e.pais] ?? 1;
  const porPlazo = Math.exp((-s.sensibilidadPlazo * (o.plazoAcreditacion - tipico)) / 4);
  const confianza = 0.6 + (o.reputacion / 100) * 0.8;
  const sistema = limitar(o.confiabilidad / 95, 0.3, 1.05);
  return porComision * porPlazo * confianza * sistema * o.competencia * (o.atrasoComercios > 0 ? 0.3 : 1);
}

export function segmentosObjetivo(e: Empresa, o: EstadoFintech = op(e)): DatosSegmentoComercio[] {
  const D = datosFintech(e);
  return (D.comercios ?? []).filter((s) => (s.canal === 'calle' ? e.cliente !== 'online' : s.canal === 'online' ? e.cliente !== 'chicos' : o.licencia.actual === 'propia'));
}

export function tpvMensualComercio(p: EstadoPartida, e: Empresa, s: DatosSegmentoComercio): Centavos {
  return desdeUSD(p, e.pais, s.tpvMesUSD, 'consumo');
}

function semanaPagos(p: EstadoPartida, e: Empresa, o: EstadoFintech, az: EstadoAzar, contactos: Record<string, number>, econ: number): Suceso[] {
  const sucesos: Suceso[] = [];
  const D = datosFintech(e);
  const moneda = monedaDe(e.pais);
  const poblacion = datosPais(e.pais).poblacion;
  // Primero se acredita a los comercios lo que vence (lo de la semana se paga a partir de la próxima, cuando ya pagó la tarjeta). Si no alcanza la caja, se usa el fondeo; si tampoco, quedan sin cobrar.
  // Lo que vence la semana N se paga al empezar la N+1: así, con el mismo plazo que la tarjeta, ya entró su plata.
  const vence = o.porAcreditar.filter((x) => x.semana < p.semana).reduce((s, x) => s + x.monto, 0) + o.atrasoComercios;
  o.porAcreditar = o.porAcreditar.filter((x) => x.semana >= p.semana);
  if (vence > 0) {
    if (e.libro.saldos.caja < vence) usarFondeo(p, e, o, vence - Math.max(0, e.libro.saldos.caja));
    const resto = pagarPasivo(p, e, 'fondosClientes', vence, 'Acreditación a los comercios', 'operativo');
    const antes = o.atrasoComercios;
    o.atrasoComercios = resto;
    if (resto > 0 && antes === 0) {
      sucesos.push({ tipo: 'empresa', titulo: 'No pudiste acreditarles a los comercios', texto: `Faltaron ${formatoMoneda(resto, moneda)} para pagarles lo que cobraron. Si no se arregla ya, se van todos y aparecen las denuncias.`, frena: true });
      o.reputacion = limitar(o.reputacion - 10, 0, 100);
    }
  }
  // Comercios nuevos y los que se van.
  let nuevosCalle = 0;
  for (const s of segmentosObjetivo(e, o)) {
    const mercado = (poblacion * s.porMil) / 1000;
    const tenes = o.comercios[s.id] ?? 0;
    // Los grandes que ya están (y los bancos) se quedan con la mayor parte: lo que podés ganar es una porción.
    const libre = limitar(1 - tenes / Math.max(1, mercado * 0.25), 0, 1);
    const atr = atractivoComercio(p, e, o, s);
    let nuevos = 0;
    if (s.canal === 'calle') {
      const vend = capacidadArea(p, e, 'comerciales', bonusCargo(e, 'comercial')).valor;
      nuevos = vend * 40 * 0.2 * Math.min(2, atr) * libre * (1 + bonusCargo(e, 'comercial') * 0.3);
      nuevos += ((contactos['redes'] ?? 0) * 0.02 + (contactos['marca'] ?? 0) * 0.002) * atr * libre;
      nuevosCalle += nuevos;
    } else if (s.canal === 'online') {
      nuevos = ((contactos['integraciones'] ?? 0) * 0.06 + (contactos['redes'] ?? 0) * 0.01 + (contactos['marca'] ?? 0) * 0.001) * Math.min(2, atr) * libre;
      nuevos += mercado * e.marketing.conocimiento * 0.0005 * atr * libre;
    } else {
      // Cadenas: las negocia el director comercial, de a una y con suerte.
      const chance = bonusCargo(e, 'comercial') * 0.04 * Math.min(1.5, atr) * libre;
      if (sucede(az, chance)) {
        nuevos = 1;
        sucesos.push({ tipo: 'empresa', titulo: 'Una cadena grande cobra con vos', texto: `Cerraste con una cadena que cobra unos ${formatoMoneda(tpvMensualComercio(p, e, s), moneda)} por mes. Pagan poco de comisión, pero es muchísimo volumen.`, frena: false });
      }
    }
    // Boca en boca entre comercios.
    nuevos += tenes * 0.002 * Math.min(1.5, atr) * libre * (o.satisfaccion / 60);
    const bajas = tenes * (s.bajaMensual / SEMANAS_MES) * limitar(Math.pow(1 / Math.max(0.1, atr), 0.6), 0.4, 4);
    o.comercios[s.id] = Math.max(0, tenes + nuevos - bajas);
    o.mesActual.comerciosNuevos += nuevos;
    o.mesActual.comerciosBajas += bajas;
  }
  // Terminales para los comercios de la calle.
  if (nuevosCalle > 0 && D.terminalUSD) gastar(p, e, 'costoVentas', redondear(nuevosCalle * importadoTerminal(p, e)), 'Terminales para comercios nuevos', { iva: false });

  // Volumen de la semana.
  const f = fechaDe(p);
  const estacion = f.mes >= 10 ? 1.15 : f.mes === 0 ? 0.9 : 1;
  let tpv = 0;
  for (const s of D.comercios ?? []) tpv += ((o.comercios[s.id] ?? 0) * tpvMensualComercio(p, e, s)) / SEMANAS_MES;
  tpv = redondear(tpv * econ * estacion);
  o.semana.tpv = tpv;
  o.mesActual.tpv += tpv;
  if (tpv > 0) {
    // Comisión ponderada: las cadenas pagan menos.
    const grandes = D.comercios?.find((s) => s.canal === 'grandes');
    const tpvGrandes = grandes ? ((o.comercios[grandes.id] ?? 0) * tpvMensualComercio(p, e, grandes)) / SEMANAS_MES * econ * estacion : 0;
    const comision = redondear((tpv - tpvGrandes) * o.comision + tpvGrandes * Math.max(0.004, o.comision * 0.55));
    const red = redondear(tpv * (D.costoRed?.[e.pais] ?? 0.02));
    const iva = redondear(comision * datosPais(e.pais).impuestos.iva);
    const aComercios = tpv - comision - iva;
    // La red te paga lo cobrado menos lo suyo; vos les debés a los comercios lo cobrado menos tu comisión.
    registrar(e.libro, p.semana, 'Cobros de los comercios con tarjeta y QR', [
      { cuenta: 'cuentasPorCobrar', monto: tpv - red },
      { cuenta: 'comisiones', monto: red },
      { cuenta: 'fondosClientes', monto: -aComercios },
      { cuenta: 'ventas', monto: -comision },
      { cuenta: 'ivaAPagar', monto: -iva },
    ]);
    e.tesoreria.aCobrar.push({ semana: p.semana + (D.semanasRed?.[e.pais] ?? 0), monto: tpv - red, concepto: 'Liquidación de las tarjetas', origen: 'red' });
    o.porAcreditar.push({ semana: p.semana + o.plazoAcreditacion, monto: aComercios });
    if (e.primeraVenta === null) e.primeraVenta = p.semana;
    const brutos = redondear(comision * datosPais(e.pais).impuestos.brutos);
    if (brutos > 0) mover(e.libro, p.semana, 'Ingresos brutos y tasas', 'impuestosVentas', 'impuestosAPagar', brutos);
    o.mesActual.comisiones += comision;
    o.mesActual.costoRed += red;
    // Procesador y socio.
    const proc = redondear(tpv * (D.procesadorPorTransaccion ?? 0));
    const lic = licenciaActual(e, o);
    const socio = redondear(tpv * lic.comisionSocio);
    if (proc + socio > 0) gastar(p, e, 'comisiones', proc + socio, lic.comisionSocio > 0 ? 'Procesador y banco patrocinador' : 'Procesador de pagos', { iva: false });
    // Fraude y contracargos: baja con prevención y con gente que revisa.
    const capFraude = capacidadArea(p, e, 'riesgo', bonusCargo(e, 'riesgo')).valor * D.clientesPorCumplimiento + 200;
    const comTotal = Object.values(o.comercios).reduce((s, x) => s + x, 0);
    const falta = limitar(comTotal / capFraude - 1, 0, 2);
    const fraude = redondear(tpv * (D.fraudeBase ?? 0) * (1 - o.antifraude * 0.22) * (1 - bonusCargo(e, 'riesgo') * 0.2) * (1 + falta * 0.6) * o.shockFraude);
    if (fraude > 0) {
      gastar(p, e, 'costoVentas', fraude, 'Contracargos y fraude', { iva: false });
      o.mesActual.fraude += fraude;
    }
  }
  // Billetera: la plata que dejan los usuarios.
  if (o.billetera) {
    const objetivo = redondear(o.mesActual.tpv > 0 ? (tpv * SEMANAS_MES * (D.saldoBilletera?.[e.pais] ?? 0)) : 0);
    const cambio = redondear((objetivo - o.saldoBilletera) * 0.1);
    if (cambio > 0) mover(e.libro, p.semana, 'Plata que dejan los usuarios en la billetera', 'caja', 'fondosClientes', cambio, 'operativo');
    else if (cambio < 0) pagarPasivo(p, e, 'fondosClientes', -cambio, 'Retiros de la billetera', 'operativo');
    o.saldoBilletera = Math.max(0, o.saldoBilletera + cambio);
    const rem = redondear((o.saldoBilletera * tasaReferencia(p, e) * (D.remuneracionBilletera?.[e.pais] ?? 0)) / 52);
    if (rem > 0) {
      mover(e.libro, p.semana, 'Rendimiento que se paga a los usuarios de la billetera', 'costoFondeo', 'fondosClientes', rem);
      o.saldoBilletera += rem;
      o.mesActual.costoFondeo += rem;
    }
  }
  return sucesos;
}

function importadoTerminal(p: EstadoPartida, e: Empresa): Centavos {
  return redondear(deUSD(p, e.pais, datosFintech(e).terminalUSD ?? 0) * datosPais(e.pais).recargoImportados);
}

// ---------------- Banco ----------------

export function atractivoDepositos(p: EstadoPartida, e: Empresa, o: EstadoFintech): number {
  const rel = o.tasaDepositos / Math.max(0.002, tasaDepositosMercado(p, e));
  const confianza = licenciaActual(e, o).confianza;
  return limitar(Math.pow(rel, 0.8), 0.2, 2.5) * confianza * (0.6 + o.reputacion / 125) * o.competencia;
}

export function saldoPorCliente(p: EstadoPartida, e: Empresa): Centavos {
  return desdeUSD(p, e.pais, datosFintech(e).saldoCuentaUSD ?? 0, 'servicios');
}

function semanaBanco(p: EstadoPartida, e: Empresa, o: EstadoFintech, _az: EstadoAzar, contactos: Record<string, number>, adultos: number): Suceso[] {
  const sucesos: Suceso[] = [];
  const D = datosFintech(e);
  const moneda = monedaDe(e.pais);
  const atr = atractivoDepositos(p, e, o);
  const abiertas = o.sucursales.filter((s) => s.estado === 'abierta').length;
  let nuevos = ((contactos['redes'] ?? 0) * 0.1 + (contactos['beneficios'] ?? 0) * 0.12 + (contactos['empresas'] ?? 0) * 0.4) * Math.min(2, atr);
  nuevos += (abiertas * (D.sucursal?.clientesMes ?? 0)) / SEMANAS_MES * Math.min(1.5, atr);
  nuevos += o.clientes * 0.002 * (o.satisfaccion / 60) * Math.min(1.5, atr);
  nuevos += adultos * e.marketing.conocimiento * 0.00002 * atr;
  const bajas = o.clientes * (0.012 / SEMANAS_MES) * limitar(Math.pow(1 / Math.max(0.2, atr), 0.4), 0.6, 2) * (o.satisfaccion < 45 ? 1.6 : 1);
  o.clientes = Math.max(0, o.clientes + nuevos - bajas);
  o.mesActual.clientesNuevos += nuevos;
  // Depósitos: se acercan de a poco a lo que la gente quiere tener con vos.
  const porEmpresas = e.cliente === 'todos' ? 1.35 : 1;
  const objetivo = redondear(o.clientes * saldoPorCliente(p, e) * Math.pow(Math.min(2.5, atr), 0.5) * porEmpresas);
  const cambio = redondear((objetivo - o.depositos) * 0.06);
  if (cambio > 0) mover(e.libro, p.semana, 'Depósitos de los clientes', 'caja', 'fondosClientes', cambio, 'operativo');
  else if (cambio < 0) retirarDepositos(p, e, o, -cambio, sucesos);
  o.depositos = Math.max(0, -e.libro.saldos.fondosClientes);
  // Intereses a los ahorristas (se suman a sus saldos).
  const int = redondear((o.depositos * o.tasaDepositos * 0.6) / 52);
  if (int > 0) {
    mover(e.libro, p.semana, 'Intereses pagados a los ahorristas', 'costoFondeo', 'fondosClientes', int);
    o.mesActual.costoFondeo += int;
    o.depositos += int;
  }
  // Comisiones: mantenimiento de cuenta y lo que cobra la tarjeta de débito.
  const com = redondear((o.clientes * desdeUSD(p, e.pais, D.comisionesClienteMesUSD ?? 0, 'servicios')) / SEMANAS_MES);
  if (com > 0) {
    vender(p, e, com, 'Comisiones de cuentas y tarjetas', { exento: true, origen: 'clientes' });
    o.mesActual.comisiones += com;
  }
  void moneda;
  return sucesos;
}

/** Los ahorristas retiran: si la caja no alcanza, se usa el fondeo y, si tampoco, se vende cartera con descuento. */
function retirarDepositos(p: EstadoPartida, e: Empresa, o: EstadoFintech, monto: Centavos, sucesos: Suceso[]): void {
  const moneda = monedaDe(e.pais);
  if (e.libro.saldos.caja < monto) usarFondeo(p, e, o, monto - Math.max(0, e.libro.saldos.caja));
  if (e.libro.saldos.caja < monto) {
    const falta = monto - Math.max(0, e.libro.saldos.caja);
    const vendido = venderCartera(p, e, o, falta / 0.82, 0.18);
    if (vendido > 0) sucesos.push({ tipo: 'empresa', titulo: 'Tuviste que vender préstamos con descuento', texto: `Los retiros superaron la caja: vendiste cartera a otro banco y recibiste ${formatoMoneda(vendido, moneda)}, un 18% menos de lo que valía.`, frena: false });
  }
  const resto = pagarPasivo(p, e, 'fondosClientes', monto, 'Retiros de los ahorristas', 'operativo');
  if (resto > 0) {
    o.reputacion = limitar(o.reputacion - 15, 0, 100);
    sucesos.push({ tipo: 'empresa', titulo: 'No pudiste devolver depósitos', texto: `Faltaron ${formatoMoneda(resto, moneda)} para pagarles a los ahorristas que querían retirar. El regulador interviene si esto sigue.`, frena: true });
    e.tesoreria.aPagar.push({ semana: p.semana, monto: 0, concepto: 'Depósitos sin devolver', cuenta: 'cuentasPorPagar' });
    o.semanasSinCapital = Math.max(o.semanasSinCapital, 1);
  }
}

/** Vende parte de la cartera al día con un descuento. Devuelve lo que entró a la caja. */
export function venderCartera(p: EstadoPartida, e: Empresa, o: EstadoFintech, saldoAVender: Centavos, descuento: number): Centavos {
  const alDia = o.cohortes.reduce((s, c) => s + c.alDia, 0);
  if (alDia <= 0 || saldoAVender <= 0) return 0;
  const k = limitar(saldoAVender / alDia, 0, 1);
  let total = 0;
  for (const c of o.cohortes) {
    const v = redondear(c.alDia * k);
    c.alDia -= v;
    total += v;
  }
  const cobrado = redondear(total * (1 - descuento));
  registrar(e.libro, p.semana, 'Venta de cartera a otro banco', [
    { cuenta: 'caja', monto: cobrado },
    { cuenta: 'otrosGastos', monto: total - cobrado },
    { cuenta: 'cartera', monto: -total },
  ], 'inversion');
  ajustarPrevision(p, e, o);
  return cobrado;
}

// ---------------- Cierre de mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const D = datosFintech(e);
  const moneda = monedaDe(e.pais);
  gastar(p, e, 'servidores', desdeUSD(p, e.pais, D.plataformaMesUSD, 'software'), 'Sistema central alquilado (préstamos, cuentas o pagos)', { iva: false });
  for (const s of o.sucursales) gastar(p, e, 'alquileres', alquilerSucursal(p, e, s.ciudadId), `Alquiler: ${s.nombre}`, { iva: false });
  if (o.antifraude > 0) gastar(p, e, 'servidores', desdeUSD(p, e.pais, 1_500 * o.antifraude, 'software'), 'Sistemas de prevención de fraude', { iva: false });
  // El modelo de riesgo mejora con analistas trabajando en él y con datos (préstamos que ya se vieron pagar o no).
  const analistas = capacidadArea(p, e, 'riesgo').valor;
  const datos = o.cohortes.filter((c) => p.semana - c.semana > 26).length;
  if (o.cohortes.length > 0 && analistas > 0.5) {
    const tope = Math.min(3, 0.5 + datos * 0.15);
    o.modeloRiesgo = Math.min(tope, o.modeloRiesgo + 0.03 * Math.min(3, analistas) * (1 + bonusCargo(e, 'riesgo')));
  }
  // Fondeo: los bancos revisan el límite cada mes; si la mora se dispara, cortan.
  for (const f of o.fondeos) {
    if (f.estado !== 'si' || f.cortado > 0) continue;
    const d = D.fondeos.find((x) => x.id === f.id);
    if (d && mora90(o) > d.moraMaxima * 1.4) {
      f.cortado = 8;
      sucesos.push({ tipo: 'empresa', titulo: `Te cortaron el fondeo: ${d.nombre.toLowerCase()}`, texto: `Con la mora a 90 días en ${formatoPorcentaje(mora90(o), 1)}, no te renuevan. Hay que devolver ${formatoMoneda(f.usado, moneda)} en dos meses.`, frena: true });
      continue;
    }
    const l = limiteFondeo(p, e, f.id);
    f.limite = l.limite;
    f.tasa = l.tasa;
  }
  // Si sobra caja, se devuelve el fondeo más caro.
  const sobra = cajaPrestable(p, e, o) - gastoFijoMes(p, e, o);
  if (sobra > 0) for (const f of [...o.fondeos].sort((a, b) => b.tasa - a.tasa)) if (f.usado > 0) devolverFondeo(p, e, f, sobra);
  // Si la cartera supera mucho el capital, el regulador interviene.
  if (o.semanasSinCapital >= 26 && esBanco(e) && sucede(az, 0.3)) {
    sucesos.push({ tipo: 'empresa', titulo: 'El regulador te obliga a vender cartera', texto: 'Seis meses debajo del capital exigido: tenés que achicar la cartera ya.', frena: true });
    venderCartera(p, e, o, carteraTotal(o) * 0.2, 0.12);
  }
  o.meses.push(o.mesActual);
  if (o.meses.length > 36) o.meses.shift();
  o.mesActual = mesVacio();

  // Competencia: cómo te ven al lado de los demás.
  const m = e.mercados[0];
  const elasticidad = D.elasticidad[e.segmento];
  const cal = calidadServicio(e, o);
  const precioRel = precioRelativo(p, e, o);
  let atrComp = 0;
  const comps = competidoresActivos(m);
  for (const c of comps) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
  const atrUs = atractivo({ calidad: cal, precioRelativo: precioRel, conocimiento: Math.max(0.05, e.marketing.conocimiento) }, elasticidad);
  m.participacion = atrUs / Math.max(1e-9, atrUs + atrComp);
  const promComp = comps.length > 0 ? atrComp / comps.length : atrUs;
  o.competencia = limitar(Math.pow(atractivo({ calidad: cal, precioRelativo: precioRel, conocimiento: 0.3 }, elasticidad) / Math.max(1e-9, atractivo({ calidad: comps.reduce((s, c) => s + c.calidad, 0) / Math.max(1, comps.length) || 60, precioRelativo: 1, conocimiento: 0.3 }, elasticidad)), 0.35), 0.6, 1.4);
  void promComp;
  for (const c of comps) {
    c.participacion = atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad) / Math.max(1e-9, atrUs + atrComp);
    c.ventasSemana = c.participacion * 300;
  }
  const haceUnAnio = e.historial.length >= 12 ? e.historial[e.historial.length - 12].indicadores['participacion'] ?? 0 : 0;
  const escala = e.pais === 'US' ? 1 : 0.08;
  sucesos.push(...mesCompetidores(p, m, { precioRelativo: precioRel, calidad: cal, participacion: m.participacion, participacionHaceUnAnio: haceUnAnio, ventasSemanaUSDReferencia: (D.mercadoUSD * escala) / 52 / 50_000_000 }, az, D.nombresCompetidores, D.calidadCompetidores, 0, (D.mercadoUSD / 50_000_000) * escala));
  return sucesos;
}

/** Lo que ven los clientes del servicio (0–100): reputación, sistema y atención. */
export function calidadServicio(e: Empresa, o: EstadoFintech): number {
  return limitar(o.reputacion * 0.5 + o.satisfaccion * 0.3 + (o.confiabilidad - 80) * 0.8 + licenciaActual(e, o).confianza * 15, 5, 98);
}

/** Tu precio frente al del mercado (tasa, comisión o, en un banco, lo que pagás por los depósitos al revés). */
export function precioRelativo(p: EstadoPartida, e: Empresa, o: EstadoFintech): number {
  if (esPagos(e)) return o.comision / Math.max(0.001, comisionReferencia(p, e, o.plazoAcreditacion));
  if (esBanco(e)) return tasaDepositosMercado(p, e) / Math.max(0.002, o.tasaDepositos);
  const D = datosFintech(e);
  const pr = D.productos.find((x) => o.politicas[x.id]?.activo) ?? D.productos[0];
  return o.politicas[pr.id].tasa / Math.max(0.01, tasaMercado(p, e, pr));
}

// ---------------- Decisiones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, _az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const D = datosFintech(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  switch (a.tipo) {
    case 'politica': {
      const pr = D.productos.find((x) => x.id === a.producto);
      if (!pr) return { ok: false, mensaje: 'Producto inválido.' };
      const pol = o.politicas[pr.id];
      const msj: string[] = [];
      if (Number.isFinite(num('puntajeMinimo'))) {
        pol.puntajeMinimo = Math.round(limitar(num('puntajeMinimo'), 300, 850));
        const ev = evaluarPolitica(p, e, o, pr, pol);
        msj.push(`Aprobás desde ${formatoNumero(pol.puntajeMinimo)} puntos: ${formatoPorcentaje(ev.aprobacion, 0)} de los que piden, y se espera que ${formatoPorcentaje(ev.riesgo, 1)} no pague en un año.`);
      }
      if (Number.isFinite(num('tasa'))) {
        let t = limitar(num('tasa'), 0.01, 3);
        if (o.topeTasa != null && t > o.topeTasa) {
          t = o.topeTasa;
          msj.push(`Hay un tope de ${formatoPorcentaje(o.topeTasa, 0)}.`);
        }
        pol.tasa = t;
        msj.push(`Cobrás ${formatoPorcentaje(t, 1)} por año (el mercado, ${formatoPorcentaje(tasaMercado(p, e, pr), 1)}).`);
      }
      if (Number.isFinite(num('plazoMeses'))) {
        const pl = num('plazoMeses');
        if (!pr.plazos.includes(pl)) return { ok: false, mensaje: 'Plazo inválido.' };
        pol.plazoMeses = pl;
        msj.push(`Plazo: ${formatoNumero(pl)} meses. Más plazo: cuotas más chicas (más gente las puede pagar), pero la plata vuelve más lento.`);
      }
      if (typeof a.activo === 'boolean') {
        if (a.activo && !pol.activo && !pr.inicial && !o.cohortes.some((c) => c.producto === pr.id)) {
          const costo = desdeUSD(p, e.pais, 20_000, 'servicios');
          if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Lanzarlo cuesta ${formatoMoneda(costo, moneda)} y no alcanza la caja.` };
          gastar(p, e, 'gastosGenerales', costo, `Lanzamiento: ${pr.nombre.toLowerCase()}`, { iva: false });
        }
        pol.activo = a.activo;
        msj.push(a.activo ? `Empezás a dar ${pr.nombre.toLowerCase()}.` : `Dejás de dar ${pr.nombre.toLowerCase()} nuevos (los que ya diste se siguen cobrando).`);
      }
      return { ok: true, mensaje: msj.join(' ') || 'Sin cambios.' };
    }
    case 'cobranza': {
      const v = a.valor as Cobranza;
      if (!['amable', 'firme', 'agresiva'].includes(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.cobranza = v;
      return { ok: true, mensaje: v === 'agresiva' ? 'Cobranza agresiva: recuperás más, pero los clientes se quejan, se habla mal de vos y hay riesgo de multas.' : v === 'amable' ? 'Cobranza amable: menos quejas, pero menos gente se pone al día.' : 'Cobranza firme: llamados, refinanciaciones y agencias cuando hace falta.' };
    }
    case 'fondeo': {
      const f = o.fondeos.find((x) => x.id === a.id);
      const d = D.fondeos.find((x) => x.id === a.id);
      if (!f || !d) return { ok: false, mensaje: 'Fondeo inválido.' };
      if (a.activo === false) {
        if (f.usado > Math.max(0, e.libro.saldos.caja)) return { ok: false, mensaje: `Para cancelarlo tenés que devolver ${formatoMoneda(f.usado, moneda)} y no alcanza la caja.` };
        devolverFondeo(p, e, f, f.usado);
        f.estado = 'no';
        f.limite = 0;
        return { ok: true, mensaje: `Cancelaste ${d.nombre.toLowerCase()}.` };
      }
      if (f.estado !== 'no') return { ok: false, mensaje: 'Ya lo tenés o está en trámite.' };
      const req = requisitosFondeo(p, e, o, d.id);
      if (req) return { ok: false, mensaje: req };
      const costo = desdeUSD(p, e.pais, d.costoUSD, 'servicios');
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Armarlo cuesta ${formatoMoneda(costo, moneda)} y no alcanza la caja.` };
      gastar(p, e, 'gastosGenerales', costo, `Armado: ${d.nombre.toLowerCase()}`, { iva: false });
      f.estado = 'tramite';
      f.semanasRestantes = Math.round((d.id === 'fideicomiso' ? 14 : 5) * (1 - bonusCargo(e, 'finanzas') * 0.3));
      return { ok: true, mensaje: `Empezaste a armar ${d.nombre.toLowerCase()}: tarda unas ${formatoNumero(f.semanasRestantes)} semanas.` };
    }
    case 'licencia': {
      const l = D.licencias.find((x) => x.id === a.id);
      if (!l || l.id === 'socio') return { ok: false, mensaje: 'Licencia inválida.' };
      if (o.licencia.actual === l.id || o.licencia.tramite) return { ok: false, mensaje: 'Ya la tenés o está en trámite.' };
      const minimo = deUSD(p, e.pais, l.capitalMinimoUSD);
      if (patrimonio(e) < minimo) return { ok: false, mensaje: `El regulador exige un patrimonio de al menos ${formatoMoneda(minimo, moneda)} (tenés ${formatoMoneda(patrimonio(e), moneda)}). Hace falta capital: socios o inversores.` };
      const costo = desdeUSD(p, e.pais, l.costoUSD[e.pais], 'servicios');
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `El trámite cuesta ${formatoMoneda(costo, moneda)} y no alcanza la caja.` };
      gastar(p, e, 'gastosGenerales', costo, `Trámite: ${l.nombre.toLowerCase()}`, { iva: false });
      o.licencia.tramite = l.id as 'propia' | 'banco';
      o.licencia.semanasRestantes = Math.round(l.semanas[e.pais] * (p.fundador.conocimiento.fintech >= 60 ? 0.85 : 1));
      return { ok: true, mensaje: `Presentaste el pedido de ${l.nombre.toLowerCase()}: unas ${formatoNumero(o.licencia.semanasRestantes)} semanas de trámite.` };
    }
    case 'antifraude': {
      if (o.antifraude >= 3) return { ok: false, mensaje: 'Ya tenés el mejor sistema.' };
      const costo = desdeUSD(p, e.pais, 40_000 * (o.antifraude + 1), 'software');
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Cuesta ${formatoMoneda(costo, moneda)} y no alcanza la caja.` };
      gastar(p, e, 'gastosGenerales', costo, 'Sistema de prevención de fraude', { iva: false });
      o.antifraude++;
      return { ok: true, mensaje: `Prevención de fraude nivel ${formatoNumero(o.antifraude)}: el fraude baja cerca de un ${formatoPorcentaje(o.antifraude * 0.22, 0)}, con un costo mensual de mantenimiento.` };
    }
    case 'comision': {
      const v = num('valor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.comision = limitar(v, 0.003, 0.12);
      return { ok: true, mensaje: `Cobrás ${formatoPorcentaje(o.comision, 2)} de cada venta. A los demás, acreditando en ese plazo, les cobran ${formatoPorcentaje(comisionReferencia(p, e, o.plazoAcreditacion), 2)}.` };
    }
    case 'plazo': {
      const v = num('valor');
      if (![0, 1, 2, 4].includes(v)) return { ok: false, mensaje: 'Plazo inválido.' };
      o.plazoAcreditacion = v;
      return { ok: true, mensaje: v === 0 ? 'Acreditás en el momento: los comercios lo valoran, pero ponés vos la plata hasta que paga la tarjeta.' : `Acreditás a ${formatoNumero(v)} semana${v === 1 ? '' : 's'}: mientras tanto, la plata queda en tu caja.` };
    }
    case 'billetera': {
      if (a.activo === true && !o.billetera) {
        const costo = desdeUSD(p, e.pais, 60_000, 'software');
        if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Lanzarla cuesta ${formatoMoneda(costo, moneda)} y no alcanza la caja.` };
        gastar(p, e, 'gastosGenerales', costo, 'Lanzamiento de la billetera', { iva: false });
      }
      o.billetera = a.activo === true;
      return { ok: true, mensaje: o.billetera ? 'Lanzaste la billetera: comercios y usuarios dejan plata, que se invierte a corto plazo.' : 'Cerrás la billetera: los usuarios retiran su plata de a poco.' };
    }
    case 'tasaDepositos': {
      const v = num('valor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.tasaDepositos = limitar(v, 0, 2);
      return { ok: true, mensaje: `Les pagás ${formatoPorcentaje(o.tasaDepositos, 2)} por año a los ahorristas (los demás, ${formatoPorcentaje(tasaDepositosMercado(p, e), 2)}).` };
    }
    case 'sucursal': {
      if (!esBanco(e)) return { ok: false, mensaje: 'Solo para bancos.' };
      const c = typeof a.ciudadId === 'string' ? a.ciudadId : '';
      if (!datosPais(e.pais).ciudades.some((x) => x.id === c)) return { ok: false, mensaje: 'Ciudad inválida.' };
      const costo = costoSucursal(p, e);
      if (e.libro.saldos.caja - liquidezInmovilizada(p, e, o) < costo) return { ok: false, mensaje: `La obra cuesta ${formatoMoneda(costo, moneda)} y no alcanza la caja libre.` };
      const s = nuevaSucursal(p, e, c, o.sucursales.filter((x) => x.ciudadId === c).length + 1);
      o.sucursales.push(s);
      comprarBien(p, e, `Obra y bóveda (${s.nombre})`, costo, 120, { iva: false });
      return { ok: true, mensaje: `Empezó la obra de ${s.nombre}: abre en unas ${formatoNumero(s.semanasRestantes)} semanas.` };
    }
    case 'venderCartera': {
      const fr = limitar(num('fraccion'), 0, 1);
      if (!(fr > 0)) return { ok: false, mensaje: 'Valor inválido.' };
      const alDia = o.cohortes.reduce((s, c) => s + c.alDia, 0);
      const cobrado = venderCartera(p, e, o, alDia * fr, 0.06 + mora90(o) * 0.5);
      return { ok: cobrado > 0, mensaje: cobrado > 0 ? `Vendiste préstamos al día y entraron ${formatoMoneda(cobrado, moneda)} (con un descuento por la mora y la ganancia del comprador).` : 'No hay cartera al día para vender.' };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function doce(e: Empresa): { ventas: Centavos; ebitda: Centavos; neto: Centavos; meses: number; movs: ReturnType<typeof sumarMovimientos> } {
  const ult = e.historial.slice(-12);
  const movs = sumarMovimientos(ult);
  const er = estadoResultados(movs);
  return { ventas: er.ventas, ebitda: er.ebitda, neto: er.resultadoNeto, meses: ult.length, movs };
}

/** Rentabilidad sobre el patrimonio (últimos 12 meses, anualizada). */
export function roe(e: Empresa): number {
  const v = doce(e);
  const pat = patrimonio(e);
  if (v.meses < 6 || pat <= 0) return 0;
  return (v.neto * (12 / v.meses)) / pat;
}

function sumaMeses(o: EstadoFintech, k: keyof MesFintech, n = 12): number {
  return o.meses.slice(-n).reduce((s, m) => s + m[k], 0);
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const D = datosFintech(e);
  const moneda = monedaDe(e.pais);
  const cart = carteraTotal(o);
  const v = doce(e);
  const lista: Metrica[] = [];
  if (esPagos(e)) {
    const tpv = sumaMeses(o, 'tpv');
    const com = sumaMeses(o, 'comisiones');
    const red = sumaMeses(o, 'costoRed');
    const fraude = sumaMeses(o, 'fraude');
    lista.push(
      metrica('tpv', 'Volumen procesado (12 meses)', tpv, 'dinero', [`Lo que cobraron tus ${formatoNumero(clientesActivos(e, o), 0)} comercios con tarjeta y QR en el año.`], { moneda }),
      metrica('margenPago', 'Te queda de cada venta', tpv > 0 ? (com - red) / tpv : 0, 'porcentaje', [
        `Cobrás ${formatoPorcentaje(tpv > 0 ? com / tpv : o.comision, 2)} y las tarjetas se llevan ${formatoPorcentaje(tpv > 0 ? red / tpv : D.costoRed?.[e.pais] ?? 0, 2)}.`,
        'De eso salen el procesador, el fraude, los sueldos y todo lo demás: por eso los pagos viven de la escala.',
      ], { decimales: 2 }),
      metrica('fraude', 'Fraude y contracargos', tpv > 0 ? fraude / tpv : 0, 'porcentaje', [
        'Ventas que resultaron fraudulentas o que el comprador desconoció, y que pagás vos.',
        `Baja con prevención (nivel ${formatoNumero(o.antifraude)}) y con gente que revisa comercios.`,
      ], { decimales: 2, tono: tpv > 0 && fraude / tpv > 0.0015 ? 'alerta' : 'neutro' }),
      metrica('comercios', 'Comercios', clientesActivos(e, o), 'numero', (D.comercios ?? []).map((s) => `${s.nombre}: ${formatoNumero(o.comercios[s.id] ?? 0, 0)}`), { decimales: 0 }),
    );
    if (o.billetera) lista.push(metrica('billetera', 'Plata en la billetera', o.saldoBilletera, 'dinero', ['Lo que dejan comercios y usuarios. Se invierte a corto plazo y deja intereses.'], { moneda }));
  }
  if (cart > 0 || !esPagos(e)) {
    const m90 = mora90(o);
    const ingFin = sumaMeses(o, 'intereses') + sumaMeses(o, 'cargos');
    const costoF = sumaMeses(o, 'costoFondeo');
    const incob = Math.max(0, v.movs.incobrables ?? 0);
    const promCart = o.meses.length > 0 ? cart : 0;
    lista.push(
      metrica('cartera', 'Cartera de préstamos', cart, 'dinero', [`${formatoNumero(prestamosVivos(o), 0)} préstamos vivos.`, `Previsión por lo que no se va a cobrar: ${formatoMoneda(-e.libro.saldos.previsiones, moneda)}.`], { moneda }),
      metrica('mora90', 'Mora a 90 días', m90, 'porcentaje', [
        'La parte de la cartera con más de dos meses de atraso. Casi todo eso no se cobra.',
        `Un prestamista sano la tiene debajo de ${esBanco(e) ? '3%' : '8%'}.`,
      ], { decimales: 1, tono: m90 > (esBanco(e) ? 0.04 : 0.1) ? 'alerta' : 'neutro' }),
      metrica('margenFinanciero', 'Margen financiero', promCart > 0 ? (ingFin - costoF) / promCart : 0, 'porcentaje', [
        `Intereses y cargos cobrados (${formatoMoneda(ingFin, moneda)}) menos lo que te costó la plata (${formatoMoneda(costoF, moneda)}) en el año, sobre la cartera.`,
      ], { decimales: 1 }),
      metrica('costoRiesgo', 'Costo del riesgo', promCart > 0 ? incob / promCart : 0, 'porcentaje', [
        'Lo que se fue en incobrables (previsiones y castigos, menos recuperos) en el año, sobre la cartera.',
        'Si es más alto que el margen financiero, cada préstamo pierde plata.',
      ], { decimales: 1, tono: promCart > 0 && incob > ingFin - costoF ? 'alerta' : 'neutro' }),
    );
    lista.push(metrica('aprobacion', 'Aprobación', o.semana.aprobacion, 'porcentaje', [
      'Qué parte de los que piden pasa tu política (puntaje mínimo), esta semana.',
      sumaMeses(o, 'rechazadasCapacidad', 3) > 1 ? `${formatoNumero(sumaMeses(o, 'rechazadasCapacidad', 3), 0)} solicitudes no se llegaron a revisar: faltan analistas.` : 'Se revisaron todas las solicitudes.',
      sumaMeses(o, 'sinFondeo', 3) > 0 ? `Quedaron ${formatoMoneda(sumaMeses(o, 'sinFondeo', 3), moneda)} sin prestar por falta de plata.` : 'No faltó plata para prestar.',
    ], { decimales: 0 }));
  }
  if (esBanco(e)) {
    lista.push(
      metrica('depositos', 'Depósitos', o.depositos, 'dinero', [`${formatoNumero(o.clientes, 0)} clientes con cuenta. Les pagás ${formatoPorcentaje(o.tasaDepositos, 2)} por año.`], { moneda }),
      metrica('capital', 'Capital sobre cartera', ratioCapital(e, o), 'porcentaje', [
        `El regulador exige ${formatoPorcentaje(capitalExigido(e, o), 1)}: si bajás de ahí, no podés prestar más.`,
        `Patrimonio ${formatoMoneda(patrimonio(e), moneda)}; cartera neta de previsiones ${formatoMoneda(cart + e.libro.saldos.previsiones, moneda)}.`,
      ], { decimales: 1, tono: ratioCapital(e, o) < capitalExigido(e, o) * 1.1 ? 'alerta' : 'neutro' }),
    );
  } else {
    const act = totalActivo(e.libro);
    lista.push(metrica('capital', 'Capital sobre activos', act > 0 ? patrimonio(e) / act : 0, 'porcentaje', ['Qué parte de lo que tenés es tuyo y no prestado. Con menos capital, ganás más sobre lo tuyo, pero aguantás menos golpes.'], { decimales: 0 }));
  }
  const fondeoUsado = o.fondeos.reduce((s, f) => s + f.usado, 0);
  const costoProm = fondeoUsado > 0 ? o.fondeos.reduce((s, f) => s + f.usado * f.tasa, 0) / fondeoUsado : esBanco(e) ? o.tasaDepositos * 0.6 : 0;
  if (!esPagos(e) || fondeoUsado > 0) lista.push(metrica('costoFondeo', 'Costo del fondeo', costoProm, 'porcentaje', [esBanco(e) ? 'Lo que pagás por la plata que prestás: depósitos (una parte no cobra interés) y préstamos de otros bancos.' : 'Tasa promedio de las líneas y fideicomisos que usás.', `Tasa de referencia del país: ${formatoPorcentaje(tasaReferencia(p, e), 1)}.`], { decimales: 1 }));
  lista.push(metrica('roe', 'Rentabilidad sobre el patrimonio', roe(e), 'porcentaje', ['La ganancia del año sobre lo que pusieron los dueños (y lo que ganó y no repartió). Es lo que mira cualquiera que compre una financiera o un banco.', e.historial.length < 6 ? 'Se calcula con al menos seis meses de historia.' : patrimonio(e) <= 0 ? 'Con el patrimonio negativo no tiene sentido.' : 'Anualizada con los últimos 12 meses.'], { decimales: 0 }));
  return lista;
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const pasos: string[] = [];
  const pat = Math.max(0, patrimonio(e));
  const v = doce(e);
  if (esPagos(e)) {
    const red = v.movs.comisiones ?? 0;
    const netos = redondear((v.ventas - red) * (v.meses > 0 ? 12 / v.meses : 0));
    if (netos <= 0) {
      pasos.push('Todavía no procesa: vale lo que tiene (caja y sistemas).');
      return { valor: redondear(pat * 0.8 + valorLibrosBienes(e) * 0.2), pasos };
    }
    let mult = 4;
    pasos.push('Una empresa de pagos se compra por sus ingresos netos de lo que se llevan las tarjetas: 4 veces de base.');
    const ult = o.meses.slice(-12);
    const ant = o.meses.slice(-24, -12);
    const tAhora = ult.reduce((s, m) => s + m.tpv, 0);
    const tAntes = ant.reduce((s, m) => s + m.tpv, 0);
    const crec = ant.length >= 12 && tAntes > 0 ? tAhora / tAntes - 1 : 0;
    const porCrec = limitar(crec * 5, -2, 4);
    mult += porCrec;
    if (ant.length >= 12) pasos.push(`${porCrec >= 0 ? '+' : ''}${formatoNumero(porCrec, 1)} por el crecimiento del volumen (${formatoPorcentaje(crec, 0)} en el año)`);
    const margen = netos > 0 ? (v.ebitda * (12 / Math.max(1, v.meses))) / netos : 0;
    const porMargen = limitar(margen * 4, -1.5, 2);
    mult += porMargen;
    pasos.push(`${porMargen >= 0 ? '+' : ''}${formatoNumero(porMargen, 1)} por el margen operativo (${formatoPorcentaje(margen, 0)})`);
    if (o.licencia.actual === 'propia') {
      mult += 0.5;
      pasos.push('+0,5 por la licencia propia');
    }
    const humor = p.mundo.paises[e.pais].humorInversor * (p.mundo.humorSoftware ?? 1);
    mult *= humor;
    pasos.push(`× ${formatoNumero(humor, 2)} por el humor de los inversores con la tecnología`);
    if (e.pais === 'AR') {
      mult *= 0.6;
      pasos.push('× 0,6 por riesgo país');
    }
    mult = limitar(mult, 1.5, 12);
    pasos.push(`Múltiplo final: ${formatoNumero(mult, 1)} × ingresos netos ${formatoMoneda(netos, moneda)}`);
    return { valor: Math.max(redondear(netos * mult), redondear(pat * 0.8)), pasos };
  }
  // Financieras y bancos: por su patrimonio, según cuánto ganan sobre él.
  const r = roe(e);
  const inflacion = e.pais === 'AR' ? p.mundo.paises.AR.inflacionAnual : 0;
  const real = r - inflacion;
  const costoCapital = e.pais === 'AR' ? 0.16 : 0.1;
  let mult = 1 + (real - costoCapital) * 5;
  pasos.push(`Se compra por su patrimonio (${formatoMoneda(pat, moneda)}). Base: 1 vez, más o menos según cuánto gana sobre ese patrimonio.`);
  pasos.push(`Rentabilidad sobre el patrimonio ${formatoPorcentaje(r, 0)}${e.pais === 'AR' ? ` (${formatoPorcentaje(real, 0)} descontada la inflación)` : ''} contra ${formatoPorcentaje(costoCapital, 0)} que pide un comprador: ${formatoNumero(mult, 2)} veces.`);
  if (v.meses < 12) {
    mult = Math.min(mult, 1);
    pasos.push('Todavía no tiene un año de historia: no más de 1 vez el patrimonio.');
  }
  const m90 = mora90(o);
  if (m90 > (esBanco(e) ? 0.04 : 0.1)) {
    const x = -(m90 - (esBanco(e) ? 0.04 : 0.1)) * 5;
    mult += x;
    pasos.push(`${formatoNumero(x, 2)} por la mora alta (${formatoPorcentaje(m90, 1)})`);
  }
  if (o.licencia.actual !== 'socio') {
    mult += esBanco(e) ? 0.3 : 0.15;
    pasos.push(`+${esBanco(e) ? '0,3' : '0,15'} por la licencia propia`);
  }
  const humor = p.mundo.paises[e.pais].humorInversor;
  mult *= humor;
  pasos.push(`× ${formatoNumero(humor, 2)} por el humor de los compradores`);
  mult = limitar(mult, esBanco(e) ? 0.6 : 0.4, esBanco(e) ? 2.2 : 2.6);
  pasos.push(`Múltiplo final: ${formatoNumero(mult, 2)} × patrimonio`);
  return { valor: redondear(pat * mult), pasos };
}

// ---------------- Escena ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const D = datosFintech(e);
  const tipo = D.tipo === 'financiera' ? 0 : D.tipo === 'pagos' ? 1 : 2;
  const gente = e.equipo.areas.reduce((s, a) => s + personas(a), 0) + e.equipo.ejecutivos.length;
  const abiertas = o.sucursales.filter((s) => s.estado === 'abierta').length;
  const etapa = gente <= 3 ? 0 : gente <= 12 ? 1 : gente <= 40 ? 2 : gente <= 120 ? 3 : 4;
  const lugares = tipo === 2
    ? ['Banco digital en una oficina chica', 'Banco digital', 'Banco con sucursales', 'Banco con sucursales en varias ciudades', 'Un banco grande']
    : ['Una oficina chica con pantallas', 'Oficina con pantallas de datos', 'Sala de control', 'Varios pisos de operaciones', 'Una torre propia'];
  const ocup = (id: string) => limitar((sobrecarga(p, e)[id] ?? 0.6), 0, 1);
  const roles = e.equipo.areas.map((a) => ({ rol: rolEscena(a.id), cantidad: personas(a), ocupacion: ocup(a.id) }));
  roles.push({ rol: 'administracion', cantidad: e.equipo.ejecutivos.length, ocupacion: 0.7 });
  const m90 = mora90(o);
  const tablero = esPagos(e)
    ? [
        { etiqueta: 'Cobros por semana', valor: formatoMonedaCorto(o.semana.tpv, monedaDe(e.pais)) },
        { etiqueta: 'Comercios', valor: formatoNumero(clientesActivos(e, o), 0) },
        { etiqueta: 'Sistema', valor: `${formatoNumero(o.confiabilidad, 0)}%` },
      ]
    : esBanco(e)
      ? [
          { etiqueta: 'Depósitos', valor: formatoMonedaCorto(o.depositos, monedaDe(e.pais)) },
          { etiqueta: 'Préstamos', valor: formatoMonedaCorto(carteraTotal(o), monedaDe(e.pais)) },
          { etiqueta: 'Mora 90', valor: formatoPorcentaje(m90, 1) },
        ]
      : [
          { etiqueta: 'Prestado por semana', valor: formatoMonedaCorto(o.semana.otorgado, monedaDe(e.pais)) },
          { etiqueta: 'Cartera', valor: formatoMonedaCorto(carteraTotal(o), monedaDe(e.pais)) },
          { etiqueta: 'Mora 90', valor: formatoPorcentaje(m90, 1) },
        ];
  return {
    familia: 'fintech',
    etapa,
    lugar: lugares[etapa],
    personas: roles,
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: limitar(0.3 + o.semana.usoSistema * 0.6, 0.2, 1),
    luces: true,
    temporada: 'normal',
    alerta: o.semana.usoSistema > 1 || o.confiabilidad < 85 ? 'sistemaCaido' : m90 > (esBanco(e) ? 0.05 : 0.12) ? 'mora' : o.semanasSinCapital > 0 ? 'capital' : null,
    tablero,
    extras: {
      tipo,
      sucursales: Math.min(4, abiertas),
      obraSucursal: o.sucursales.some((s) => s.estado === 'enObra') ? 1 : 0,
      mora: limitar(m90 / 0.15, 0, 1),
      pantallas: Math.min(6, 1 + Math.floor(gente / 6)),
      comercios: Math.min(9, Math.round(Math.log10(1 + clientesActivos(e, o)) * 2.5)),
      billetera: o.billetera ? 1 : 0,
      boveda: tipo === 2 && abiertas > 0 ? 1 : 0,
    },
  };
}

function rolEscena(id: string): string {
  return { riesgo: 'analistas', cobranzas: 'cobranzas', atencion: 'soporte', tecnologia: 'ingenieria', comerciales: 'ventas', oficiales: 'ventas', cumplimiento: 'administracion' }[id] ?? 'administracion';
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ventasMes = e.libro.mes.movimientos.ventas ? -e.libro.mes.movimientos.ventas : 0;
  const ultimo = o.meses[o.meses.length - 1];
  return {
    ventasUSD: aUSD(p, e.pais, Math.max(0, ventasMes)),
    carteraUSD: aUSD(p, e.pais, carteraTotal(o)),
    otorgadoUSD: aUSD(p, e.pais, ultimo?.otorgado ?? 0),
    mora90: mora90(o),
    tpvUSD: aUSD(p, e.pais, ultimo?.tpv ?? 0),
    comercios: esPagos(e) ? clientesActivos(e, o) : 0,
    clientes: clientesActivos(e, o),
    depositosUSD: aUSD(p, e.pais, o.depositos),
    reputacion: o.reputacion,
    satisfaccion: o.satisfaccion,
    participacion: e.mercados[0]?.participacion ?? 0,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const D = datosFintech(e);
  const r: Record<string, number> = {};
  const capRiesgo = o.semana.capacidadRevision;
  r.riesgo = capRiesgo > 0 ? o.semana.revisables / capRiesgo : o.semana.revisables > 0 ? 2 : 0;
  if (esPagos(e)) {
    const capFraude = capacidadArea(p, e, 'riesgo').valor * D.clientesPorCumplimiento + 200;
    r.riesgo = Math.max(r.riesgo, clientesActivos(e, o) / capFraude);
  }
  const cuentasMora = o.cohortes.reduce((s, c) => s + (c.otorgado > 0 ? (c.prestamos * (c.mora30 + c.mora60 + c.mora90)) / c.otorgado : 0), 0);
  if (e.equipo.areas.some((a) => a.id === 'cobranzas')) {
    r.cobranzas = cuentasMora / ((capacidadArea(p, e, 'cobranzas').valor + 0.3) * D.cuentasPorGestor);
  }
  const capAt = capacidadArea(p, e, 'atencion').valor * D.clientesPorAtencion + Math.max(50, D.clientesPorAtencion * 0.4);
  r.atencion = clientesActivos(e, o) / capAt;
  r.tecnologia = o.semana.usoSistema;
  if (e.equipo.areas.some((a) => a.id === 'cumplimiento')) {
    const cap = capacidadArea(p, e, 'cumplimiento').valor * D.clientesPorCumplimiento;
    r.cumplimiento = cap > 0 ? clientesActivos(e, o) / cap : clientesActivos(e, o) > 200 ? 3 : 0;
  }
  if (e.equipo.areas.some((a) => a.id === 'comerciales')) r.comerciales = 0.9;
  if (e.equipo.areas.some((a) => a.id === 'oficiales')) r.oficiales = o.politicas['empresas']?.activo ? 1 : 0.3;
  return r;
}

/** Falta de gente en cumplimiento (antilavado): 0 = alcanza; 1 = falta la mitad o más. */
export function deficitCumplimiento(p: EstadoPartida, e: Empresa, o: EstadoFintech = op(e)): number {
  const D = datosFintech(e);
  const areaId = esBanco(e) ? 'cumplimiento' : 'riesgo';
  // Con la licencia de un socio, el socio hace parte de los controles (conocer al cliente, reportes).
  const socio = licenciaActual(e, o).comisionSocio > 0 ? 0.25 : 0;
  const cap = (capacidadArea(p, e, areaId).valor + socio) * D.clientesPorCumplimiento + 300;
  return limitar(clientesActivos(e, o) / cap - 1, 0, 1);
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const cart = carteraTotal(o);
  return {
    presta: cart > 0 ? 1 : 0,
    carteraUSD: aUSD(p, e.pais, cart),
    mora90: mora90(o),
    moraAlta: Math.max(0, mora90(o) - 0.06) * 10,
    esPagos: esPagos(e) ? 1 : 0,
    esBanco: esBanco(e) ? 1 : 0,
    comercios: esPagos(e) ? clientesActivos(e, o) : 0,
    clientes: clientesActivos(e, o),
    depositos: o.depositos > 0 ? 1 : 0,
    fondeoUsado: o.fondeos.some((f) => f.usado > 0) ? 1 : 0,
    licenciaPropia: o.licencia.actual !== 'socio' ? 1 : 0,
    deficitCumplimiento: deficitCumplimiento(p, e, o),
    cobranzaAgresiva: o.cobranza === 'agresiva' ? 1 : 0,
    tasaAlta: (() => {
      const pr = datosFintech(e).productos.find((x) => o.politicas[x.id]?.activo);
      return pr ? Math.max(0, o.politicas[pr.id].tasa / tasaMercado(p, e, pr) - 1) : 0;
    })(),
    sistemaCargado: Math.max(0, o.semana.usoSistema - 0.9) * 5,
    capitalJusto: capitalExigido(e, o) > 0 && ratioCapital(e, o) < capitalExigido(e, o) * 1.3 ? 1 : 0,
    antifraude: o.antifraude,
    sinAntifraude: 1 - o.antifraude * 0.25,
    comerciosMuchos: esPagos(e) ? Math.min(3, clientesActivos(e, o) / 2000) : 0,
    hayTope: o.topeTasa != null ? 1 : 0,
    escalaMulta: limitar(Math.sqrt(clientesActivos(e, o) / 2000), 0.3, 5),
    reputacionAlta: limitar(o.reputacion / 100, 0.1, 0.9),
    reputacionRelativa: limitar(o.reputacion / 50, 0.3, 2),
    reputacion: o.reputacion,
    esArgentina: e.pais === 'AR' ? 1 : 0,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, _az: EstadoAzar): string | null {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  switch (efecto) {
    case 'reputacion':
      o.reputacion = limitar(o.reputacion + valor, 0, 100);
      return null;
    case 'shockMora':
      o.shockMora = Math.max(o.shockMora, 1 + valor);
      o.semanasShockMora = Math.max(o.semanasShockMora, 26);
      return `Durante unos seis meses se atrasa ${formatoPorcentaje(valor, 0)} más gente de lo normal.`;
    case 'shockFraude':
      o.shockFraude = Math.max(o.shockFraude, 1 + valor);
      o.semanasShockFraude = Math.max(o.semanasShockFraude, 8);
      return `El fraude se multiplica por ${formatoNumero(1 + valor, 1)} unas semanas.`;
    case 'topeTasa': {
      const D = datosFintech(e);
      const pr = D.productos.find((x) => o.politicas[x.id]?.activo) ?? D.productos[0];
      const tope = tasaMercado(p, e, pr) * (1 + valor);
      o.topeTasa = tope;
      for (const pol of Object.values(o.politicas)) if (pol.tasa > tope) pol.tasa = tope;
      return `Nadie puede cobrar más de ${formatoPorcentaje(tope, 0)} por año.`;
    }
    case 'liberaTasa':
      o.topeTasa = null;
      return null;
    case 'capitalExtra':
      o.capitalExtra = Math.max(o.capitalExtra, valor);
      return `Ahora se exige ${formatoPorcentaje(capitalExigido(e, o), 1)} de capital sobre la cartera.`;
    case 'corrida': {
      const monto = redondear(o.depositos * valor);
      const sucesos: Suceso[] = [];
      retirarDepositos(p, e, o, monto, sucesos);
      o.depositos = Math.max(0, -e.libro.saldos.fondosClientes);
      o.clientes *= 1 - valor * 0.5;
      return `Retiraron ${formatoMoneda(monto, moneda)} en pocos días.${sucesos.length > 0 ? ' ' + sucesos.map((s) => s.texto).join(' ') : ''}`;
    }
    case 'cortaFondeo': {
      const f = o.fondeos.find((x) => x.estado === 'si' && x.cortado <= 0 && x.id === 'linea') ?? o.fondeos.find((x) => x.estado === 'si' && x.cortado <= 0);
      if (!f) return null;
      f.cortado = 8;
      return `Hay que devolver ${formatoMoneda(f.usado, moneda)} en dos meses y no podés usarlo más.`;
    }
    case 'pierdeComercios': {
      for (const k of Object.keys(o.comercios)) o.comercios[k] *= 1 - valor;
      return null;
    }
    case 'clientesExtra':
      if (esPagos(e)) for (const k of Object.keys(o.comercios)) o.comercios[k] *= 1 + valor;
      else o.clientes *= 1 + valor;
      return null;
    case 'confiabilidad':
      o.confiabilidad = limitar(o.confiabilidad + valor, 0, 100);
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
  for (const c of o.cohortes) {
    c.otorgado = r(c.otorgado);
    c.alDia = r(c.alDia);
    c.mora30 = r(c.mora30);
    c.mora60 = r(c.mora60);
    c.mora90 = r(c.mora90);
    c.castigado = r(c.castigado);
    c.recuperado = r(c.recuperado);
    c.interesCobrado = r(c.interesCobrado);
  }
  for (const f of o.fondeos) {
    f.limite = r(f.limite);
    f.usado = r(f.usado);
  }
  for (const x of o.porAcreditar) x.monto = r(x.monto);
  for (const x of o.recuperos) x.monto = r(x.monto);
  o.atrasoComercios = r(o.atrasoComercios);
  o.saldoBilletera = r(o.saldoBilletera);
  o.depositos = r(o.depositos);
  o.semana.otorgado = r(o.semana.otorgado);
  o.semana.tpv = r(o.semana.tpv);
  o.semana.sinFondeo = r(o.semana.sinFondeo);
  for (const m of [...o.meses, o.mesActual]) {
    for (const k of ['otorgado', 'sinFondeo', 'intereses', 'cargos', 'comisiones', 'costoFondeo', 'incobrables', 'castigos', 'recuperos', 'tpv', 'fraude', 'costoRed'] as const) m[k] = r(m[k]);
  }
}

/** La gente nueva que hace falta para empezar: alguien que atienda y, en pagos, un vendedor. */
export function semanasPrevisionFintech(): number {
  return 30;
}

export const FAMILIA_FINTECH: ModuloFamilia = {
  id: 'fintech',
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
