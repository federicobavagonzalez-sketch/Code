// Familia 5 · Biotecnología — Medicamentos (B1) y Dispositivos médicos (B2).
// Lo propio de la familia: años sin vender. Cada candidato pasa por etapas (laboratorio, ensayos con
// pacientes, aprobación) que cuestan cada vez más y pueden salir mal; el "día del resultado" la empresa
// pasa a valer el doble o casi nada. Se valúa por lo que podría pasar (valor esperado del pipeline, rNPV).
// Casi nadie llega solo: se licencian candidatos a farmacéuticas (pago al firmar, hitos y regalías), se
// comparte el desarrollo o se vende. Con un producto aprobado: adopción lenta, vendedores, patentes que
// vencen y genéricos. En dispositivos, el negocio está en los descartables (venta del equipo o comodato).

import type { DatosEtapaBiotec, DatosIndicacion, DatosRubroBiotec, DisenoEnsayo } from '../../datos/tipos';
import { estadoResultados, registrar, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, datosPais, deUSD, desdeUSD, importadoUSD, limitar, monedaDe, nuevoId, RUBROS } from '../contexto';
import { elegir, elegirConPeso, entre, normal, siguiente, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA, SEMANAS_POR_ANIO } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { crearMercado } from '../mercado/demanda';
import { humorBiotec } from '../mundo/economia';
import { area, areaDelFundador, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { AcuerdoBiotec, CandidatoBiotec, Empresa, EstadoBiotec, EstadoPartida, MesBiotec, OfertaBiotec, PaisId, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

/** Un socio grande corre los ensayos un poco más rápido que una biotecnológica chica. */
const VELOCIDAD_SOCIO = 1.1;
/** Candidatos propios en curso como máximo (más no se pueden seguir con cuidado). */
export const MAX_CANDIDATOS = 8;
const SEMANAS_OFERTA = 8;
const SEMANAS_BUSQUEDA = 13;
const PAISES_ID: PaisId[] = ['US', 'AR'];

export function datosRubro(e: Empresa): DatosRubroBiotec {
  return RUBROS[e.rubro] as DatosRubroBiotec;
}

export function op(e: Empresa): EstadoBiotec {
  if (e.operacion.tipo !== 'biotec') throw new Error('La empresa no es una biotecnológica');
  return e.operacion;
}

export function esDispositivo(e: Empresa): boolean {
  return e.rubro === 'dispositivos';
}

export function datosIndicacion(e: Empresa, id: string): DatosIndicacion {
  const d = datosRubro(e).indicaciones.find((x) => x.id === id);
  if (!d) throw new Error(`Indicación desconocida: ${id}`);
  return d;
}

/** Las etapas que le tocan a un candidato (el ensayo clínico de dispositivos, solo si es de alto riesgo). */
export function etapasDe(e: Empresa, c: CandidatoBiotec | string): DatosEtapaBiotec[] {
  const ind = datosIndicacion(e, typeof c === 'string' ? c : c.indicacion);
  return datosRubro(e).etapas.filter((d) => !d.soloAltoRiesgo || ind.grupo === 'alto');
}

export function etapaDe(e: Empresa, c: CandidatoBiotec): DatosEtapaBiotec | null {
  const l = etapasDe(e, c);
  return c.etapa < l.length ? l[c.etapa] : null;
}

/** Lo desarrolla (o lo vende) la empresa: sin acuerdo o en sociedad. Con licencia o vendido, lo hace el socio. */
export function propio(c: CandidatoBiotec): boolean {
  return !c.acuerdo || c.acuerdo.tipo === 'sociedad';
}

export function enCurso(c: CandidatoBiotec): boolean {
  return c.estado === 'activo' || c.estado === 'pausado';
}

export function vivo(c: CandidatoBiotec): boolean {
  return enCurso(c) || c.estado === 'mercado';
}

export function gruposDe(e: Empresa): string[] {
  return [...new Set(datosRubro(e).indicaciones.map((x) => x.grupo))];
}

export function nombreGrupo(grupo: string): string {
  return grupo === 'rara' ? 'enfermedades raras' : grupo === 'masiva' ? 'enfermedades comunes' : grupo === 'alto' ? 'productos de alto riesgo' : 'productos de riesgo moderado';
}

function mesVacio(): MesBiotec {
  return {
    investigacion: 0,
    ventas: 0,
    licencias: 0,
    regalias: 0,
    unidades: 0,
    descartables: 0,
  };
}

function otroPais(pais: PaisId): PaisId {
  return pais === 'US' ? 'AR' : 'US';
}

function descuento(e: Empresa, semanas: number): number {
  return Math.pow(1 + datosRubro(e).tasaDescuento[e.pais], -Math.max(0, semanas) / SEMANAS_POR_ANIO);
}

// ---------------- Etapas: duración, costo y chances ----------------

/** Semanas y costo externo de una etapa (laboratorios contratados, la empresa que corre el ensayo, hospitales, tasas). */
export function planEtapa(p: EstadoPartida, e: Empresa, c: CandidatoBiotec, i: number, diseno: DisenoEnsayo = c.diseno): { semanas: number; costo: Centavos; pasos: string[] } {
  const D = datosRubro(e);
  const d = etapasDe(e, c)[i];
  const ind = datosIndicacion(e, c.indicacion);
  const k = ind.escala;
  let semanas = d.semanas[0] + (d.semanas[1] - d.semanas[0]) * k;
  let usd = d.costoUSD[0] * Math.pow(d.costoUSD[1] / d.costoUSD[0], k);
  const pasos = [`${d.nombre} para ${ind.nombre.toLowerCase()}: unas ${formatoNumero(semanas, 0)} semanas y US$ ${formatoNumero(usd / 1e6, 1)} millones en EE. UU. (más pacientes y más caro cuanto más grande es la enfermedad)`];
  if (d.ensayo) {
    const z = D.disenos[diseno];
    semanas *= z.semanas;
    usd *= z.costo;
    if (diseno !== 'normal') pasos.push(`Diseño ${z.nombre.toLowerCase()}: × ${formatoNumero(z.costo, 2)} el costo y × ${formatoNumero(z.semanas, 2)} el tiempo`);
  }
  const medico = bonusCargo(e, 'medico');
  if ((d.ensayo || d.aprobacion) && medico > 0) {
    semanas *= 1 - medico * 0.4;
    pasos.push(`Tu director médico lo acorta un ${formatoPorcentaje(medico * 0.4, 0)}`);
  }
  const costo = redondear(desdeUSD(p, e.pais, usd, 'servicios'));
  if (e.pais === 'AR') pasos.push('En la Argentina los laboratorios, los hospitales y los médicos cobran bastante menos que en EE. UU.');
  return { semanas: Math.max(4, Math.round(semanas)), costo, pasos };
}

function iniciarEtapa(p: EstadoPartida, e: Empresa, c: CandidatoBiotec): void {
  const pl = planEtapa(p, e, c, c.etapa);
  c.avance = 0;
  c.semanasEtapa = pl.semanas;
  c.costoEtapa = pl.costo;
  c.gastado = 0;
  c.ajusteEtapa = 1;
}

/** Qué tan bien trabaja el laboratorio: el fundador (si sabe), el director científico y la moral. */
export function calidadLaboratorio(p: EstadoPartida, e: Empresa): { valor: number; pasos: string[] } {
  const f = p.fundador;
  const enOp = e.politicas.fundadorEnOperacion;
  const fund = enOp ? f.habilidades.tecnica * 0.0012 + f.conocimiento.biotec * 0.0006 : 0;
  const dir = bonusCargo(e, 'cientifico') * 0.3;
  const moral = (area(e, 'investigacion').moral - 60) / 1000;
  const valor = limitar(0.92 + fund + dir + moral, 0.85, 1.15);
  const pasos = [
    `Base 0,92${enOp ? ` + ${formatoNumero(fund, 2)} por lo que sabés vos de ciencia` : ''}${dir > 0 ? ` + ${formatoNumero(dir, 2)} por tu director científico` : ''} ${moral >= 0 ? '+' : '−'} ${formatoNumero(Math.abs(moral), 2)} por la moral = ${formatoNumero(valor, 2)}`,
  ];
  return { valor, pasos };
}

/** Qué tan bien se diseñan y controlan los ensayos y los expedientes. */
export function calidadClinica(p: EstadoPartida, e: Empresa): { valor: number; pasos: string[] } {
  const enOp = e.politicas.fundadorEnOperacion;
  const fund = enOp ? p.fundador.conocimiento.biotec * 0.0005 : 0;
  const dir = bonusCargo(e, 'medico') * 0.3;
  const moral = (area(e, 'clinica').moral - 60) / 1000;
  const valor = limitar(0.95 + fund + dir + moral, 0.85, 1.15);
  const pasos = [
    `Base 0,95${enOp ? ` + ${formatoNumero(fund, 2)} por tu experiencia` : ''}${dir > 0 ? ` + ${formatoNumero(dir, 2)} por tu director médico` : ''} ${moral >= 0 ? '+' : '−'} ${formatoNumero(Math.abs(moral), 2)} por la moral = ${formatoNumero(valor, 2)}`,
  ];
  return { valor, pasos };
}

/** Probabilidad de que salga bien la etapa i (la en curso trae lo que pasó antes y en ella). */
export function probabilidad(p: EstadoPartida, e: Empresa, c: CandidatoBiotec, i = c.etapa): { valor: number; pasos: string[] } {
  const D = datosRubro(e);
  const d = etapasDe(e, c)[i];
  const ind = datosIndicacion(e, c.indicacion);
  let v = d.exito;
  const pasos = [`Promedio de la industria en ${d.nombre.toLowerCase()}: ${formatoPorcentaje(d.exito, 0)}`];
  if (!d.aprobacion) {
    const m = d.ensayo ? ind.exitoMult : Math.sqrt(ind.exitoMult);
    v *= m;
    if (Math.abs(m - 1) > 0.005) pasos.push(`× ${formatoNumero(m, 2)} por la enfermedad (${m > 1 ? 'biología conocida' : 'difícil: muchos fracasan'})`);
  }
  if (d.ensayo) {
    const z = D.disenos[c.diseno];
    v *= z.exito;
    if (z.exito !== 1) pasos.push(`× ${formatoNumero(z.exito, 2)} por el diseño ${z.nombre.toLowerCase()} del ensayo`);
  }
  if (propio(c)) {
    const cal = d.ensayo || d.aprobacion ? calidadClinica(p, e) : calidadLaboratorio(p, e);
    v *= cal.valor;
    pasos.push(`× ${formatoNumero(cal.valor, 2)} por tu equipo (${d.ensayo || d.aprobacion ? 'clínico' : 'del laboratorio'})`);
  } else pasos.push('Lo corre tu socio, con su equipo');
  if (i === c.etapa) {
    if (Math.abs(c.impulso - 1) > 0.005) {
      v *= c.impulso;
      pasos.push(`× ${formatoNumero(c.impulso, 2)} por cómo salió la etapa anterior (${c.impulso > 1 ? 'resultado claro' : 'resultado justo'})`);
    }
    if (Math.abs(c.ajusteEtapa - 1) > 0.005) {
      v *= c.ajusteEtapa;
      pasos.push(`× ${formatoNumero(c.ajusteEtapa, 2)} por lo que pasó en esta etapa`);
    }
  }
  const valor = limitar(v, 0.02, 0.97);
  pasos.push(`= ${formatoPorcentaje(valor, 0)}`);
  return { valor, pasos };
}

/** Probabilidad de llegar al mercado desde donde está. */
export function probabilidadLlegar(p: EstadoPartida, e: Empresa, c: CandidatoBiotec): number {
  if (c.estado === 'mercado') return 1;
  if (!enCurso(c)) return 0;
  let pr = 1;
  const n = etapasDe(e, c).length;
  for (let i = c.etapa; i < n; i++) pr *= probabilidad(p, e, c, i).valor;
  return pr;
}

// ---------------- Gente y velocidad ----------------

/** Gente trabajando en el laboratorio (con vos, si estás ahí): paga mesada y gasta materiales. */
export function puestosOcupados(p: EstadoPartida, e: Empresa): number {
  return personas(area(e, 'investigacion')) + (areaDelFundador(p, e)?.area === 'investigacion' ? 1 : 0);
}

export function genteNecesaria(o: EstadoBiotec, e: Empresa): { lab: number; clinica: number } {
  let lab = 0;
  let clinica = 0;
  for (const c of o.candidatos) {
    for (const _t of c.tramites) clinica += 1;
    if (c.estado !== 'activo' || !propio(c)) continue;
    const d = etapaDe(e, c);
    if (!d) continue;
    lab += d.cientificos;
    clinica += d.clinica;
  }
  return { lab, clinica };
}

export interface Velocidades {
  lab: number;
  clinica: number;
  capLab: number;
  capClinica: number;
  necLab: number;
  necClinica: number;
  libres: number;
}

export function velocidades(p: EstadoPartida, e: Empresa): Velocidades {
  const o = op(e);
  const nec = genteNecesaria(o, e);
  const capLab = capacidadArea(p, e, 'investigacion', bonusCargo(e, 'cientifico')).valor;
  const capClinica = capacidadArea(p, e, 'clinica', bonusCargo(e, 'medico')).valor;
  // Mientras se arma (o se muda) el laboratorio, se trabaja a medias.
  const obra = o.laboratorio.semanasObra > 0 ? 0.5 : 1;
  const lab = (nec.lab > 0 ? Math.min(1, capLab / nec.lab) : 1) * obra;
  // Los ensayos los corre una empresa contratada: con poca gente propia avanzan, pero más lento.
  const clinica = nec.clinica > 0 ? Math.min(1, 0.3 + (0.7 * capClinica) / nec.clinica) : 1;
  return {
    lab,
    clinica,
    capLab,
    capClinica,
    necLab: nec.lab,
    necClinica: nec.clinica,
    libres: Math.max(0, capLab - nec.lab) * obra,
  };
}

export function velocidadCandidato(c: CandidatoBiotec, d: DatosEtapaBiotec, v: Velocidades): number {
  if (c.estado !== 'activo' || c.frenado > 0) return 0;
  if (!propio(c)) return VELOCIDAD_SOCIO;
  const w = d.cientificos + d.clinica;
  const x = w > 0 ? (d.cientificos * v.lab + d.clinica * v.clinica) / w : 1;
  // En sociedad, el socio pone gente también.
  return c.acuerdo?.tipo === 'sociedad' ? Math.max(x, 0.85) : x;
}

/** Semanas que faltan para el resultado de la etapa en curso, a la velocidad de hoy. */
export function semanasParaResultado(p: EstadoPartida, e: Empresa, c: CandidatoBiotec, v = velocidades(p, e)): number | null {
  const d = etapaDe(e, c);
  if (!d || c.estado !== 'activo') return null;
  const x = velocidadCandidato(c, d, v);
  const falta = Math.max(0, c.semanasEtapa - c.avance);
  if (c.frenado > 0) return c.frenado + falta / Math.max(0.1, propio(c) ? 0.8 : VELOCIDAD_SOCIO);
  return x > 0 ? Math.ceil(falta / x) : null;
}

// ---------------- Mercado: precios, techo y genéricos ----------------

/** Precio de referencia (en la moneda de la empresa): por año de tratamiento o del equipo, y del descartable. */
export function precioReferencia(p: EstadoPartida, e: Empresa, c: CandidatoBiotec | string, pais: PaisId): { precio: Centavos; descartable: Centavos } {
  const D = datosRubro(e);
  const ind = datosIndicacion(e, typeof c === 'string' ? c : c.indicacion);
  const k = D.precioPais[pais] * D.ajusteSegmento[e.segmento].precio;
  const recargo = esDispositivo(e) && e.modelo === 'comodato' ? (D.comodato?.recargoDescartable ?? 1) : 1;
  return {
    precio: redondear(deUSD(p, e.pais, ind.precioUSD * k)),
    descartable: redondear(deUSD(p, e.pais, (ind.descartableUSD ?? 0) * k * recargo)),
  };
}

/** Semana en que termina la exclusividad (patente o, si es huérfano, los años extra después de aprobado). */
export function finExclusividad(e: Empresa, c: CandidatoBiotec): number {
  const D = datosRubro(e);
  const ind = datosIndicacion(e, c.indicacion);
  const porPatente = c.patente + D.patenteAnios * SEMANAS_POR_ANIO;
  const aprob = Object.values(c.aprobado).filter((x): x is number => x != null);
  const huerfano = ind.huerfana && aprob.length > 0 ? Math.min(...aprob) + D.exclusividadHuerfana * SEMANAS_POR_ANIO : 0;
  return Math.max(porPatente, huerfano);
}

/** Qué parte de las ventas queda cuando llegan los genéricos (1 = todavía exclusivo). */
export function factorGenericos(e: Empresa, c: CandidatoBiotec, semana: number): number {
  const D = datosRubro(e);
  const fin = finExclusividad(e, c);
  if (semana < fin) return 1;
  return 1 - (1 - D.genericos.queda) * Math.min(1, (semana - fin) / D.genericos.semanas);
}

/** Pacientes (u hospitales) que puede llegar a tener en un país si lo vende bien. */
/**
 * Cómo reciben los médicos (u hospitales) algo recién aprobado frente a lo que ya usan: se sabe recién al lanzarlo.
 * A la mitad de los lanzamientos les va peor de lo que se esperaba; a unos pocos, mucho mejor. Mientras no se sabe,
 * se valúa con lo que pasa en promedio.
 */
export const ACOGIDA_MEDIA = 0.64;

export function sortearAcogida(az: EstadoAzar): number {
  return limitar(0.55 * Math.exp(0.55 * normal(az)), 0.12, 1.4);
}

export function textoAcogida(a: number): string {
  if (a >= 0.9) return 'Los médicos lo reciben con entusiasmo: es claramente mejor que lo que ya usan.';
  if (a >= 0.5) return 'Lo reciben bien, aunque muchos van a seguir con lo que ya conocen.';
  if (a >= 0.25) return 'Los médicos lo ven apenas mejor que lo que ya existe: va a costar que lo cambien.';
  return 'Casi nadie lo ve mejor que lo que ya usa: va a vender poco.';
}

export function techoUnidades(e: Empresa, c: CandidatoBiotec, pais: PaisId): number {
  const D = datosRubro(e);
  const ind = datosIndicacion(e, c.indicacion);
  return ind.mercadoUS * D.mercadoPais[pais] * ind.techo * D.ajusteSegmento[e.segmento].techo * c.competencia * limitar(c.impulso, 0.88, 1.12) * (c.acogida ?? ACOGIDA_MEDIA);
}

/** Por encima de 1,25 veces el precio de referencia, los seguros, el Estado y los comités de compra lo dejan de cubrir. */
export const TOPE_PRECIO = 1.25;

export function factorTopePrecio(rel: number): number {
  return rel > TOPE_PRECIO ? Math.exp(-4 * (rel - TOPE_PRECIO)) : 1;
}

/** Lo que deja por año cada unidad (paciente u hospital) a precio de referencia, antes del margen. */
function ingresoAnualUnidad(p: EstadoPartida, e: Empresa, c: CandidatoBiotec, pais: PaisId, porSocio: boolean): Centavos {
  const D = datosRubro(e);
  const ind = datosIndicacion(e, c.indicacion);
  const ref = precioReferencia(p, e, c, pais);
  if (!esDispositivo(e)) return ref.precio;
  const desc = ref.descartable * (ind.usosSemana ?? 0) * SEMANAS_POR_ANIO;
  // El equipo dura unos 7 años; en comodato lo pone la empresa (es un costo) y el descartable sale más caro.
  const equipo = e.modelo === 'comodato' && !porSocio ? -ref.precio * ind.costo : ref.precio;
  const bruto = desc + equipo / 7;
  return porSocio || e.cliente !== 'distribuidores' ? bruto : bruto * (1 - (D.distribuidores?.margen ?? 0));
}

/** Cobertura esperada a largo plazo (para valuar): con tus vendedores, con distribuidores o con el socio. */
function coberturaEsperada(e: Empresa, porSocio: boolean, hoy?: number): number {
  if (porSocio) return 0.9;
  if (esDispositivo(e) && e.cliente === 'distribuidores') return datosRubro(e).distribuidores?.cobertura ?? 0.7;
  // Lo que ya se vende cuenta con los vendedores que hay hoy (a medias: se pueden contratar más).
  return hoy != null ? 0.5 * hoy + 0.5 * 0.85 : 0.85;
}

// ---------------- Valuación de un candidato (rNPV) ----------------

export interface ValorCandidato {
  /** Lo que vale para la empresa (esperado, traído a hoy, menos lo que falta gastar). */
  valor: Centavos;
  /** Ganancias esperadas si fuera todo tuyo (sin restar costos), traídas a hoy. */
  bruto: Centavos;
  /** Costos esperados que faltan, traídos a hoy. */
  costos: Centavos;
  /** Probabilidad de llegar al mercado. */
  prob: number;
  /** Semanas hasta poder vender (en el país de la empresa). */
  semanas: number;
  /** Ventas por año cuando llegue a su techo (los dos países). */
  picoAnual: Centavos;
  pasos: string[];
}

/** Ganancias de vender en un país desde dentro de `inicio` semanas, traídas a hoy (año por año, hasta 25 años). */
function flujoPais(p: EstadoPartida, e: Empresa, c: CandidatoBiotec, pais: PaisId, inicio: number, adopcion0: number, porSocio: boolean, hoy?: number): number {
  const D = datosRubro(e);
  const pico = techoUnidades(e, c, pais) * ingresoAnualUnidad(p, e, c, pais, porSocio) * coberturaEsperada(e, porSocio, hoy);
  if (pico <= 0) return 0;
  const rapidez = esDispositivo(e) && e.modelo === 'comodato' && !porSocio ? (D.comodato?.rapidez ?? 1) : 1;
  const tau = D.rampaSemanas / rapidez;
  const margen = D.margenOperativo;
  const lanzamiento = p.semana + inicio;
  let total = 0;
  for (let y = 0; y < 25; y++) {
    const t = (y + 0.5) * SEMANAS_POR_ANIO;
    const a = 1 - (1 - adopcion0) * Math.exp(-t / tau);
    const g = factorGenericos(e, c, lanzamiento + t);
    total += pico * a * g * margen * descuento(e, inicio + t);
    if (g <= D.genericos.queda + 1e-9 && y > 3) {
      // Ya con genéricos: lo que queda, como una cola que se achica.
      total += pico * a * g * margen * descuento(e, inicio + t) * 3;
      break;
    }
  }
  return total;
}

export function valorCandidato(p: EstadoPartida, e: Empresa, c: CandidatoBiotec): ValorCandidato {
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const cero: ValorCandidato = {
    valor: 0,
    bruto: 0,
    costos: 0,
    prob: 0,
    semanas: 0,
    picoAnual: 0,
    pasos: [],
  };
  if (!vivo(c)) return cero;
  const porSocio = c.acuerdo != null && c.acuerdo.tipo !== 'sociedad';
  const etapas = etapasDe(e, c);
  let prob = 1;
  let semanas = 0;
  let costos = 0;
  // Hitos de una licencia: lo que cobra la empresa en cada etapa que sale bien.
  let hitos = 0;
  if (c.estado !== 'mercado') {
    const ritmo = porSocio ? VELOCIDAD_SOCIO : 0.9;
    for (let i = c.etapa; i < etapas.length; i++) {
      const pl =
        i === c.etapa
          ? {
              semanas: Math.max(0, c.semanasEtapa - c.avance) / ritmo + c.frenado,
              costo: Math.max(0, c.costoEtapa - c.gastado),
            }
          : {
              ...planEtapa(p, e, c, i),
              semanas: planEtapa(p, e, c, i).semanas / ritmo,
            };
      costos += prob * pl.costo * descuento(e, semanas + pl.semanas / 2);
      semanas += pl.semanas;
      prob *= probabilidad(p, e, c, i).valor;
      const h = c.acuerdo?.hitos[etapas[i].id] ?? 0;
      if (h > 0) hitos += prob * h * descuento(e, semanas);
    }
  }
  // Ventas: en el país de la empresa por las etapas; en el otro, con el trámite de su agencia (el socio pide los dos).
  let bruto = 0;
  let picoAnual = 0;
  const coberturaHoy = c.estado === 'mercado' && !porSocio ? coberturaVentas(p, e).valor : undefined;
  for (const pais of PAISES_ID) {
    const aprobadoAca = c.aprobado[pais] != null;
    let pPais = 1;
    let extra = 0;
    if (!aprobadoAca && pais !== e.pais && !porSocio) {
      const ag = D.agencias[pais];
      const t = c.tramites.find((x) => x.pais === pais);
      pPais = ag.exito;
      extra = t ? Math.max(0, t.semanas - t.avance) : ag.semanas + (c.estado === 'mercado' ? 0 : 8);
      const costoT = t ? Math.max(0, t.costo - t.gastado) : deUSD(p, e.pais, ag.costoUSD);
      costos += prob * costoT * descuento(e, semanas + extra / 2);
    }
    const inicio = aprobadoAca ? 0 : semanas + extra;
    bruto += prob * pPais * flujoPais(p, e, c, pais, inicio, aprobadoAca ? (c.adopcion[pais] ?? 0) : 0, porSocio, aprobadoAca && !porSocio ? coberturaHoy : undefined);
    picoAnual += techoUnidades(e, c, pais) * ingresoAnualUnidad(p, e, c, pais, porSocio) * coberturaEsperada(e, porSocio);
  }
  let valor = bruto - costos;
  const pasos = [
    `Ventas por año cuando llegue a su techo (EE. UU. y la Argentina): ${formatoMoneda(redondear(picoAnual), moneda)}`,
    c.estado === 'mercado' ? 'Ya está aprobado: no hay más riesgo de ensayos' : `Chances de llegar al mercado: ${formatoPorcentaje(prob, prob < 0.1 ? 1 : 0)}, en unos ${formatoNumero(semanas / SEMANAS_POR_ANIO, 1)} años`,
    `Ganancias esperadas (${formatoPorcentaje(D.margenOperativo, 0)} de las ventas, por las chances, traídas a hoy al ${formatoPorcentaje(D.tasaDescuento[e.pais], 0)} anual): ${formatoMoneda(redondear(bruto), moneda)}`,
  ];
  if (c.acuerdo?.tipo === 'licencia') {
    const reg = (bruto / D.margenOperativo) * c.acuerdo.regalia;
    valor = reg + hitos;
    pasos.push(
      `Licenciado a ${c.acuerdo.socio}: regalías del ${formatoPorcentaje(c.acuerdo.regalia, 0)} (${formatoMoneda(redondear(reg), moneda)}) y hitos esperados (${formatoMoneda(redondear(hitos), moneda)}); los costos los paga el socio`,
    );
  } else if (c.acuerdo?.tipo === 'sociedad') {
    valor = (bruto - costos) * (1 - c.acuerdo.parteSocio);
    pasos.push(`− costos esperados que faltan ${formatoMoneda(redondear(costos), moneda)}`, `En sociedad con ${c.acuerdo.socio}: te toca el ${formatoPorcentaje(1 - c.acuerdo.parteSocio, 0)}`);
  } else pasos.push(`− costos esperados que faltan (ensayos, por las chances de llegar a cada uno): ${formatoMoneda(redondear(costos), moneda)}`);
  if (c.universidad && c.acuerdo?.tipo === 'licencia') valor *= 1 - D.universidad.parteLicencias;
  valor = Math.max(0, valor);
  pasos.push(`= ${formatoMoneda(redondear(valor), moneda)}`);
  return {
    valor: redondear(valor),
    bruto: redondear(bruto),
    costos: redondear(costos),
    prob,
    semanas,
    picoAnual: redondear(picoAnual),
    pasos,
  };
}

export function valorPipeline(p: EstadoPartida, e: Empresa): Centavos {
  return op(e).candidatos.reduce((s, c) => s + valorCandidato(p, e, c).valor, 0);
}

// ---------------- Plata: licencias, regalías y lo de la universidad ----------------

/** Cobro de una licencia, un hito o regalías: es venta de la empresa, sin IVA (se factura al exterior o a la farmacéutica). */
function cobrarAcuerdo(p: EstadoPartida, e: Empresa, c: CandidatoBiotec, monto: Centavos, concepto: string, plazo: number, regalia: boolean): void {
  const o = op(e);
  monto = redondear(monto);
  if (monto <= 0) return;
  registrar(e.libro, p.semana, concepto, [
    { cuenta: 'cuentasPorCobrar', monto },
    { cuenta: 'ventas', monto: -monto },
  ]);
  e.tesoreria.aCobrar.push({
    semana: p.semana + plazo,
    monto,
    concepto,
    origen: 'licencias',
  });
  if (e.primeraVenta === null) e.primeraVenta = p.semana;
  if (regalia) {
    o.mesActual.regalias += monto;
    o.semana.regalias += monto;
  } else o.mesActual.licencias += monto;
  if (c.universidad) {
    const D = datosRubro(e);
    gastar(p, e, 'comisiones', redondear(monto * D.universidad.parteLicencias), `Parte de la universidad: ${concepto.toLowerCase()}`, { plazoSemanas: plazo + 2 });
  }
}

// ---------------- Crear la empresa ----------------

function prefijo(e: Empresa): string {
  const limpio = e.nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase();
  return (limpio + 'BIO').slice(0, 3);
}

function crearCandidato(p: EstadoPartida, e: Empresa, o: EstadoBiotec, indicacion: string, universidad: boolean, avance = 0): CandidatoBiotec {
  const c: CandidatoBiotec = {
    id: nuevoId(p, 'cb'),
    nombre: `${prefijo(e)}-${100 + o.siguienteNumero}`,
    indicacion,
    etapa: 0,
    estado: 'activo',
    avance: 0,
    semanasEtapa: 0,
    costoEtapa: 0,
    gastado: 0,
    diseno: 'normal',
    impulso: 1,
    resultados: [],
    patente: p.semana,
    universidad,
    aprobado: {},
    tramites: [],
    acuerdo: null,
    adopcion: {},
    instalados: {},
    precio: {},
    precioDescartable: {},
    competencia: 1,
    frenado: 0,
    motivoFrenado: '',
    ajusteEtapa: 1,
  };
  o.siguienteNumero += 1;
  iniciarEtapa(p, e, c);
  // El de la universidad: su laboratorio sigue poniendo parte del trabajo de la primera etapa.
  if (universidad) c.costoEtapa = redondear(c.costoEtapa * 0.5);
  if (avance > 0) {
    c.avance = Math.round(c.semanasEtapa * avance);
    c.gastado = redondear(c.costoEtapa * avance);
  }
  return c;
}

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoBiotec {
  const D = datosRubro(e);
  const arr = D.arranques.find((x) => x.id === opc.formato) ?? D.arranques[0];
  e.mercados.push(crearMercado(p, az, `${D.nombre} en ${datosPais(e.pais).nombre}`, D.nombresCompetidores, D.competidores, D.calidadCompetidores, 0, e.pais === 'US' ? 60_000_000 : 8_000_000));
  const enfoque = esDispositivo(e) ? 'moderado' : e.cliente === 'masivas' ? 'masiva' : 'rara';
  const o: EstadoBiotec = {
    tipo: 'biotec',
    arranque: arr.id,
    laboratorio: {
      id: arr.id,
      maxCientificos: arr.maxCientificos,
      alquilerUSD: arr.alquilerUSD,
      porPuesto: arr.porPuesto ?? false,
      semanasObra: arr.semanasObra,
    },
    candidatos: [],
    ofertas: [],
    buscandoSocio: null,
    enfoque,
    plataforma: 0,
    siguienteNumero: 1,
    ultimoResultado: null,
    reputacion: 0.4,
    semana: { investigacion: 0, ventas: 0, regalias: 0 },
    mesActual: mesVacio(),
    meses: [],
  };
  // El primer candidato viene de tu trabajo en la universidad (con la patente licenciada): ya está empezado.
  const grupo = D.indicaciones.filter((x) => x.grupo === enfoque);
  const elegidas: string[] = [];
  for (let i = 0; i < arr.candidatos; i++) {
    const libres = grupo.filter((x) => !elegidas.includes(x.id));
    const ind = esDispositivo(e) ? (libres[0] ?? grupo[0]) : elegir(az, libres.length > 0 ? libres : grupo);
    elegidas.push(ind.id);
    o.candidatos.push(crearCandidato(p, e, o, ind.id, i === 0, i === 0 ? 0.25 : 0));
  }
  return o;
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const o = op(e);
  const D = datosRubro(e);
  const arr = D.arranques.find((x) => x.id === o.arranque) ?? D.arranques[0];
  comprarBien(p, e, esDispositivo(e) ? 'Equipos de medición y prototipado' : 'Equipos de laboratorio (campanas, heladeras, centrífugas)', redondear(importadoUSD(p, e.pais, arr.equiposUSD)), 60, { iva: true });
  if (arr.obraUSD > 0) comprarBien(p, e, 'Obra del laboratorio (instalaciones y sala limpia)', redondear(desdeUSD(p, e.pais, arr.obraUSD, 'obras')), 120, { iva: true });
  area(e, 'investigacion').objetivo = arr.cientificosIniciales;
  e.politicas.adelantarCobros = false;
}

// ---------------- Semana ----------------

/** Resuelve la etapa en curso: el día del resultado. */
function resolverEtapa(p: EstadoPartida, e: Empresa, o: EstadoBiotec, c: CandidatoBiotec, az: EstadoAzar): Suceso[] {
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const d = etapaDe(e, c);
  if (!d) return [];
  const pal = D.palabras;
  const ind = datosIndicacion(e, c.indicacion);
  const antes = valorCandidato(p, e, c).valor;
  const pr = probabilidad(p, e, c).valor;
  const u = siguiente(az);
  const exito = u < pr;
  const claridad = d.ensayo ? D.disenos[c.diseno].claridad : 0.45;
  const fuerza = exito ? (u < pr * claridad ? 'fuerte' : 'justo') : null;
  c.resultados.push({
    etapa: d.id,
    semana: p.semana,
    exito,
    fuerza,
    probabilidad: pr,
  });
  o.ultimoResultado = {
    candidatoId: c.id,
    semana: p.semana,
    exito,
    etapa: d.id,
  };
  const etapas = etapasDe(e, c);
  const socio = c.acuerdo?.socio;
  let texto = exito ? d.textoExito : d.textoFracaso;
  if (exito) {
    c.impulso = fuerza === 'fuerte' ? 1.12 : 0.93;
    o.reputacion = limitar(o.reputacion + (fuerza === 'fuerte' ? 0.06 : 0.03) * (d.ensayo ? 1.5 : 1), 0, 1);
    if (fuerza === 'fuerte') texto += ' El resultado fue muy claro: convence a la agencia, a los médicos y a los inversores.';
    else if (d.ensayo) texto += ' Pasó, pero justo: la próxima etapa arranca con un poco menos de chances.';
    const h = c.acuerdo?.hitos[d.id] ?? 0;
    if (h > 0) {
      cobrarAcuerdo(p, e, c, h, `Hito de ${d.nombre.toLowerCase()} de ${c.nombre} (${socio})`, 6, false);
      texto += ` ${socio} te paga ${formatoMoneda(h, moneda)} por el hito.`;
    }
    if (d.aprobacion) {
      c.estado = 'mercado';
      c.etapa = etapas.length;
      const paises: PaisId[] = c.acuerdo ? PAISES_ID : [e.pais];
      for (const pais of paises) aprobar(p, e, c, pais);
      c.acogida = sortearAcogida(az);
      texto += ` ${textoAcogida(c.acogida)}`;
      if (c.acuerdo?.tipo === 'licencia') texto += ` Lo vende ${socio} en los dos países; vos cobrás el ${formatoPorcentaje(c.acuerdo.regalia, 0)} de las ventas.`;
      else if (c.acuerdo?.tipo === 'sociedad') texto += ` Lo vende ${socio}; te toca el ${formatoPorcentaje(1 - c.acuerdo.parteSocio, 0)} de la ganancia.`;
      else {
        const otro = otroPais(e.pais);
        texto += ` Ahora hay que venderlo: los ${pal.paciente} empiezan de a poco. Para venderlo en ${otro === 'US' ? 'EE. UU.' : 'la Argentina'} hay que pedirle la aprobación a ${D.agencias[otro].nombre}.`;
        const distrib = esDispositivo(e) && e.cliente === 'distribuidores';
        const ventas = area(e, 'ventas');
        if (!distrib && ventas.objetivo === 0) {
          const todos = Math.ceil(vendedoresNecesarios(e, o));
          ventas.objetivo = Math.max(2, Math.ceil(todos * 0.25));
          texto += ` Para cubrir todo hacen falta unos ${todos} ${pal.vendedores}; se empezaron a buscar ${ventas.objetivo} para arrancar (lo cambiás en Equipo).`;
        }
      }
    } else {
      c.etapa += 1;
      iniciarEtapa(p, e, c);
      const sig = etapas[c.etapa];
      texto += ` Sigue ${sig.nombre.toLowerCase()}: unas ${c.semanasEtapa} semanas${propio(c) ? ` y ${formatoMoneda(c.costoEtapa, moneda)}` : ` (la paga ${socio})`}; chances ${formatoPorcentaje(probabilidad(p, e, c).valor, 0)}.`;
      if (sig.ensayo && propio(c)) texto += ' Antes de que arranque podés elegir el diseño del ensayo en el Pipeline.';
    }
  } else {
    c.estado = 'fracasado';
    o.reputacion = limitar(o.reputacion - 0.02, 0, 1);
    o.ofertas = o.ofertas.filter((x) => x.candidatoId !== c.id);
    if (o.buscandoSocio?.candidatoId === c.id) o.buscandoSocio = null;
    if (c.acuerdo) texto += ` ${socio} da por terminado el acuerdo.`;
  }
  const despues = valorCandidato(p, e, c).valor;
  texto += ` Tenía ${formatoPorcentaje(pr, 0)} de chances.`;
  if (Math.abs(despues - antes) > 0) texto += ` Lo que vale para la empresa pasó de ${formatoMoneda(antes, moneda)} a ${formatoMoneda(despues, moneda)}.`;
  return [
    {
      tipo: exito ? 'empresa' : 'alerta',
      titulo: `${c.nombre} (${ind.nombre.toLowerCase()}) · ${d.nombre}: ${exito ? (fuerza === 'fuerte' ? 'salió muy bien' : 'salió bien') : 'salió mal'}`,
      texto,
      frena: true,
    },
  ];
}

function aprobar(p: EstadoPartida, e: Empresa, c: CandidatoBiotec, pais: PaisId): void {
  c.aprobado[pais] = p.semana;
  c.adopcion[pais] = c.adopcion[pais] ?? 0;
  c.instalados[pais] = c.instalados[pais] ?? 0;
  const ref = precioReferencia(p, e, c, pais);
  c.precio[pais] = c.precio[pais] ?? ref.precio;
  c.precioDescartable[pais] = c.precioDescartable[pais] ?? ref.descartable;
}

/** Vendedores (visitadores o vendedores clínicos) que hacen falta para cubrir lo que vendés vos. */
export function vendedoresNecesarios(e: Empresa, o: EstadoBiotec): number {
  if (esDispositivo(e) && e.cliente === 'distribuidores') return 0;
  const D = datosRubro(e);
  let n = 0;
  for (const c of o.candidatos) {
    if (c.estado !== 'mercado' || c.acuerdo) continue;
    const ind = datosIndicacion(e, c.indicacion);
    for (const pais of PAISES_ID) if (c.aprobado[pais] != null) n += ind.vendedoresUS * D.mercadoPais[pais];
  }
  return n;
}

/** Qué parte de los médicos (u hospitales) llegan a conocerlo: tus vendedores, los distribuidores o el socio. */
export function coberturaVentas(p: EstadoPartida, e: Empresa): { valor: number; pasos: string[] } {
  const o = op(e);
  const D = datosRubro(e);
  const pal = D.palabras;
  if (esDispositivo(e) && e.cliente === 'distribuidores') {
    const v = D.distribuidores?.cobertura ?? 0.7;
    return {
      valor: v,
      pasos: [`Los distribuidores llegan al ${formatoPorcentaje(v, 0)} de los hospitales y se quedan con el ${formatoPorcentaje(D.distribuidores?.margen ?? 0, 0)} del precio`],
    };
  }
  const nec = vendedoresNecesarios(e, o);
  const cap = capacidadArea(p, e, 'ventas', bonusCargo(e, 'comercial')).valor;
  const valor = nec > 0 ? Math.pow(Math.min(1, cap / nec), 0.6) : 0;
  return {
    valor,
    pasos: [
      `Para cubrir todo hacen falta unos ${formatoNumero(nec, 0)} ${pal.vendedores}; rinden como ${formatoNumero(cap, 1)}`,
      `Cobertura: (${formatoNumero(cap, 1)} ÷ ${formatoNumero(nec, 0)})^0,6 = ${formatoPorcentaje(valor, 0)} (los primeros van a los ${pal.paciente === 'hospitales' ? 'hospitales' : 'médicos'} que más recetan)`,
    ],
  };
}

function ventasSemana(p: EstadoPartida, e: Empresa, o: EstadoBiotec): void {
  const D = datosRubro(e);
  const disp = esDispositivo(e);
  const cob = coberturaVentas(p, e).valor;
  const rapidezBase = (1 + bonusCargo(e, 'comercial') + e.marketing.conocimiento * 2) / D.rampaSemanas;
  const elast = D.elasticidad[e.segmento];
  const distrib = disp && e.cliente === 'distribuidores' ? (D.distribuidores?.margen ?? 0) : 0;
  const comodato = disp && e.modelo === 'comodato';
  let unidades = 0;
  let descartables = 0;
  for (const c of o.candidatos) {
    if (c.estado !== 'mercado') continue;
    const ind = datosIndicacion(e, c.indicacion);
    const porSocio = c.acuerdo != null;
    for (const pais of PAISES_ID) {
      if (c.aprobado[pais] == null) continue;
      const ref = precioReferencia(p, e, c, pais);
      const precio = c.precio[pais] ?? ref.precio;
      const precioD = c.precioDescartable[pais] ?? ref.descartable;
      let rel = 1;
      if (!porSocio) {
        if (!disp) rel = precio / Math.max(1, ref.precio);
        else rel = ref.precio > 0 ? 0.5 * (precio / ref.precio) + 0.5 * (precioD / Math.max(1, ref.descartable)) : precioD / Math.max(1, ref.descartable);
      }
      const precioFactor = porSocio ? 1 : Math.pow(Math.max(0.05, rel), elast * 1.5) * factorTopePrecio(rel);
      const objetivo = (porSocio ? 0.9 : cob) * factorGenericos(e, c, p.semana) * Math.min(1.3, precioFactor);
      const rapidez = Math.min(1, rapidezBase * (comodato && !porSocio ? (D.comodato?.rapidez ?? 1) : 1));
      const antes = c.adopcion[pais] ?? 0;
      const a = limitar(antes + (objetivo - antes) * rapidez, 0, 1);
      c.adopcion[pais] = a;
      const techo = techoUnidades(e, c, pais);
      const nombrePais = pais === 'US' ? 'EE. UU.' : 'la Argentina';
      if (!disp) {
        const pacientes = a * techo;
        unidades += pacientes;
        if (porSocio) {
          const ventasSocio = (pacientes * ref.precio) / SEMANAS_POR_ANIO;
          cobrarPorSocio(p, e, c, ventasSocio, nombrePais);
        } else {
          const ventas = redondear((pacientes * precio) / SEMANAS_POR_ANIO);
          venderPropio(p, e, o, c, ventas, redondear((pacientes * ref.precio * ind.costo) / SEMANAS_POR_ANIO), `Ventas de ${c.nombre} en ${nombrePais}`, 'Fabricación del medicamento (laboratorio contratado)');
        }
        continue;
      }
      // Dispositivos: hospitales nuevos que compran (o reciben) el equipo y descartables de los que ya lo tienen.
      const objetivoHosp = a * techo;
      const previos = c.instalados[pais] ?? 0;
      const nuevos = Math.max(0, objetivoHosp - previos);
      c.instalados[pais] = objetivoHosp;
      const usos = objetivoHosp * (ind.usosSemana ?? 0);
      unidades += objetivoHosp;
      descartables += usos;
      if (porSocio) {
        const ventasSocio = nuevos * ref.precio + usos * precioReferencia(p, e, c, pais).descartable;
        cobrarPorSocio(p, e, c, ventasSocio, nombrePais);
        continue;
      }
      const ventasEquipos = comodato ? 0 : nuevos * precio;
      const ventas = redondear((ventasEquipos + usos * precioD) * (1 - distrib));
      const costoEquipos = nuevos * ref.precio * ind.costo;
      const refDesc = ref.descartable / (comodato ? (D.comodato?.recargoDescartable ?? 1) : 1);
      const costo = redondear((comodato ? 0 : costoEquipos) + usos * refDesc * (ind.costoDescartable ?? 0));
      venderPropio(p, e, o, c, ventas, costo, `Ventas de ${c.nombre} en ${nombrePais} (equipos y descartables)`, 'Fabricación de equipos y descartables (tercerizada)');
      if (comodato && costoEquipos > 0) gastar(p, e, 'costoVentas', redondear(costoEquipos), 'Equipos prestados a hospitales (comodato)', { iva: true, plazoSemanas: 4 });
    }
  }
  o.mesActual.unidades = unidades;
  o.mesActual.descartables += descartables;
}

function venderPropio(p: EstadoPartida, e: Empresa, o: EstadoBiotec, c: CandidatoBiotec, ventasBrutas: Centavos, costo: Centavos, concepto: string, conceptoCosto: string): void {
  const D = datosRubro(e);
  const parte = c.acuerdo?.tipo === 'sociedad' ? 1 - c.acuerdo.parteSocio : 1;
  if (parte < 1) {
    // En sociedad vende el socio y reparte la ganancia.
    cobrarPorSocio(p, e, c, ventasBrutas, concepto.replace('Ventas de ', '').replace(/ \(.*/, ''));
    return;
  }
  if (ventasBrutas <= 0) return;
  vender(p, e, ventasBrutas, concepto, {
    plazoSemanas: D.cobroSemanas,
    origen: 'clientes',
  });
  o.mesActual.ventas += ventasBrutas;
  o.semana.ventas += ventasBrutas;
  if (costo > 0)
    gastar(p, e, 'costoVentas', costo, conceptoCosto, {
      iva: true,
      plazoSemanas: 4,
    });
  if (c.universidad) gastar(p, e, 'comisiones', redondear(ventasBrutas * D.universidad.regalia), `Regalía a la universidad por ${c.nombre}`, { plazoSemanas: 13 });
}

/** Lo vende el socio: regalías (licencia) o la parte de la ganancia (sociedad). */
function cobrarPorSocio(p: EstadoPartida, e: Empresa, c: CandidatoBiotec, ventasSocio: number, dondeTexto: string): void {
  const a = c.acuerdo;
  if (!a || ventasSocio <= 0) return;
  const D = datosRubro(e);
  if (a.tipo === 'licencia') {
    const monto = redondear(ventasSocio * a.regalia);
    cobrarAcuerdo(p, e, c, monto, `Regalías de ${c.nombre} en ${dondeTexto} (${a.socio})`, D.cobroSemanas, true);
  } else if (a.tipo === 'sociedad') {
    const monto = redondear(ventasSocio * D.margenOperativo * (1 - a.parteSocio));
    cobrarAcuerdo(p, e, c, monto, `Tu parte de la ganancia de ${c.nombre} en ${dondeTexto} (${a.socio})`, D.cobroSemanas, true);
  }
}

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const D = datosRubro(e);
  const pal = D.palabras;
  const sucesos: Suceso[] = [];
  o.semana = { investigacion: 0, ventas: 0, regalias: 0 };

  // 1) El laboratorio en obra (al fundar o al mudarse).
  if (o.laboratorio.semanasObra > 0 && --o.laboratorio.semanasObra === 0) {
    const arr = D.arranques.find((x) => x.id === o.laboratorio.id);
    if (arr && arr.maxCientificos > o.laboratorio.maxCientificos) {
      o.laboratorio.maxCientificos = arr.maxCientificos;
      sucesos.push({
        tipo: 'empresa',
        titulo: 'Listo el laboratorio nuevo',
        texto: `Ya entran ${arr.maxCientificos} ${pal.cientificos}. Contratá más en Equipo para avanzar más rápido o buscar ${pal.candidatos} nuevos.`,
        frena: false,
      });
    } else
      sucesos.push({
        tipo: 'empresa',
        titulo: 'El laboratorio está listo',
        texto: `Ya se trabaja a pleno: los ${pal.cientificos} avanzan con ${pal.candidatos === 'candidatos' ? 'los candidatos' : 'los productos'}.`,
        frena: false,
      });
  }

  // 2) Cada candidato avanza según la gente que tenga; al terminar la etapa, el resultado.
  const vel = velocidades(p, e);
  for (const c of o.candidatos) {
    // Trámites de aprobación en el otro país.
    for (const t of [...c.tramites]) {
      const x = Math.min(1, vel.clinica);
      const frac = Math.min(x, Math.max(0, t.semanas - t.avance));
      const pago = t.semanas > 0 ? redondear((t.costo * frac) / t.semanas) : 0;
      t.avance += x;
      t.gastado += pago;
      if (pago > 0) {
        gastar(p, e, 'investigacion', pago, `Trámite de aprobación de ${c.nombre} en ${t.pais === 'US' ? 'EE. UU.' : 'la Argentina'}`, { iva: true, plazoSemanas: 4 });
        o.semana.investigacion += pago;
        o.mesActual.investigacion += pago;
      }
      if (t.avance >= t.semanas) {
        c.tramites = c.tramites.filter((y) => y !== t);
        const ag = D.agencias[t.pais];
        const pr = limitar(ag.exito * calidadClinica(p, e).valor, 0.05, 0.98);
        const nombrePais = t.pais === 'US' ? 'EE. UU.' : 'la Argentina';
        if (siguiente(az) < pr) {
          aprobar(p, e, c, t.pais);
          sucesos.push({
            tipo: 'empresa',
            titulo: `${c.nombre} aprobado en ${nombrePais}`,
            texto: `${ag.nombre[0].toUpperCase()}${ag.nombre.slice(1)} lo aprobó: ya se puede vender allá. ${esDispositivo(e) && e.cliente === 'distribuidores' ? 'Los distribuidores lo empiezan a ofrecer.' : `Hacen falta más ${pal.vendedores} para cubrir ese mercado.`}`,
            frena: true,
          });
        } else {
          sucesos.push({
            tipo: 'alerta',
            titulo: `${ag.nombre[0].toUpperCase()}${ag.nombre.slice(1)} rechazó ${c.nombre}`,
            texto: `Pidió datos que no estaban (tenía ${formatoPorcentaje(pr, 0)} de chances). Se puede volver a presentar desde el Pipeline, pagando otra vez.`,
            frena: true,
          });
        }
      }
    }
    if (c.frenado > 0) {
      // Frenado (por la agencia, un efecto adverso, pocos pacientes): los centros siguen cobrando una parte.
      const d = etapaDe(e, c);
      if (d && c.estado === 'activo' && propio(c) && c.semanasEtapa > 0) {
        const parte = c.acuerdo?.tipo === 'sociedad' ? 1 - c.acuerdo.parteSocio : 1;
        const pago = redondear((c.costoEtapa / c.semanasEtapa) * 0.3 * parte);
        if (pago > 0) {
          gastar(p, e, 'investigacion', pago, `${c.nombre} frenado: los centros siguen cobrando`, { iva: true, plazoSemanas: 4 });
          c.gastado += pago;
          o.semana.investigacion += pago;
          o.mesActual.investigacion += pago;
        }
      }
      if (--c.frenado === 0 && c.estado === 'activo')
        sucesos.push({
          tipo: 'empresa',
          titulo: `${c.nombre} vuelve a avanzar`,
          texto: `Se resolvió lo que lo tenía frenado (${c.motivoFrenado}).`,
          frena: false,
        });
      continue;
    }
    if (c.estado !== 'activo') continue;
    const d = etapaDe(e, c);
    if (!d) continue;
    const v = velocidadCandidato(c, d, vel);
    if (v <= 0) continue;
    const frac = Math.min(v, Math.max(0, c.semanasEtapa - c.avance));
    const costoSemana = c.semanasEtapa > 0 ? (c.costoEtapa * frac) / c.semanasEtapa : 0;
    c.avance += v;
    if (propio(c)) {
      const parte = c.acuerdo?.tipo === 'sociedad' ? 1 - c.acuerdo.parteSocio : 1;
      const pago = redondear(costoSemana * parte);
      c.gastado += redondear(costoSemana);
      if (pago > 0) {
        gastar(
          p,
          e,
          'investigacion',
          pago,
          `${d.nombre} de ${c.nombre} (${d.ensayo ? 'empresa que corre el ensayo y hospitales' : d.aprobacion ? 'expediente, fábrica y tasas de la agencia' : esDispositivo(e) ? 'prototipos y laboratorios de ensayo' : 'laboratorios contratados'})`,
          { iva: true, plazoSemanas: 4 },
        );
        o.semana.investigacion += pago;
        o.mesActual.investigacion += pago;
      }
    } else c.gastado += redondear(costoSemana);
    if (c.avance >= c.semanasEtapa - 1e-9) sucesos.push(...resolverEtapa(p, e, o, c, az));
  }

  // 3) Los científicos libres buscan candidatos nuevos (hacia el enfoque elegido).
  const calLab = calidadLaboratorio(p, e).valor;
  o.plataforma += (vel.libres * D.candidatosPorCientificoAnio * calLab * (1 + bonusCargo(e, 'cientifico'))) / SEMANAS_POR_ANIO;
  if (o.plataforma >= 1) {
    const propios = o.candidatos.filter((c) => enCurso(c) && propio(c)).length;
    if (propios < MAX_CANDIDATOS) {
      // Algo nuevo para una enfermedad (o un uso) que no tengas ya en curso; si el que tenés ya perdió la
      // exclusividad, se puede buscar la versión siguiente.
      const libre = (x: DatosIndicacion) => !o.candidatos.some((c) => vivo(c) && c.indicacion === x.id && factorGenericos(e, c, p.semana) >= 1 && c.estado !== 'vendido');
      const grupo = D.indicaciones.filter((x) => x.grupo === o.enfoque && libre(x));
      const otras = D.indicaciones.filter(libre);
      const lista = grupo.length > 0 ? grupo : otras;
      if (lista.length === 0) o.plataforma = 1;
      else {
        o.plataforma -= 1;
        const ind = elegir(az, lista);
        const c = crearCandidato(p, e, o, ind.id, false);
        o.candidatos.push(c);
        sucesos.push({
          tipo: 'empresa',
          titulo: `Nuevo ${pal.candidato}: ${c.nombre}`,
          texto: `Tus ${pal.cientificos} encontraron algo prometedor para ${ind.nombre.toLowerCase()}${ind.grupo !== o.enfoque ? ` (no quedaba nada nuevo para ${nombreGrupo(o.enfoque)})` : ''}. Arranca en ${etapasDe(e, c)[0].nombre.toLowerCase()} (unas ${c.semanasEtapa} semanas). Si no lo querés seguir, lo podés abandonar en el Pipeline.`,
          frena: false,
        });
      }
    } else o.plataforma = 1;
  }

  // 4) Ventas de lo aprobado.
  ventasSemana(p, e, o);

  // 5) Gastos del laboratorio: alquiler y materiales (reactivos, animales, prototipos).
  const cientificos = puestosOcupados(p, e);
  const puestos = o.laboratorio.porPuesto ? Math.max(1, cientificos) : 1;
  gastar(
    p,
    e,
    'alquileres',
    redondear(desdeUSD(p, e.pais, o.laboratorio.alquilerUSD * puestos, 'alquileres') * MESES_POR_SEMANA),
    o.laboratorio.porPuesto ? `Alquiler de ${puestos} ${puestos === 1 ? 'puesto' : 'puestos'} en la incubadora` : esDispositivo(e) ? 'Alquiler del laboratorio de desarrollo' : 'Alquiler del laboratorio',
    { iva: true },
  );
  const materiales = redondear(importadoUSD(p, e.pais, cientificos * D.materialesMesUSD) * MESES_POR_SEMANA);
  if (materiales > 0) {
    gastar(p, e, 'investigacion', materiales, esDispositivo(e) ? 'Materiales y componentes para prototipos' : 'Reactivos, animales de laboratorio y materiales', { iva: true, plazoSemanas: 4 });
    o.semana.investigacion += materiales;
    o.mesActual.investigacion += materiales;
  }

  // 6) Búsqueda de socio y ofertas que vencen.
  if (o.buscandoSocio && p.semana >= o.buscandoSocio.hasta) {
    const c = o.candidatos.find((x) => x.id === o.buscandoSocio?.candidatoId);
    o.buscandoSocio = null;
    if (c && !c.acuerdo && !o.ofertas.some((x) => x.candidatoId === c.id))
      sucesos.push({
        tipo: 'empresa',
        titulo: `Terminó la búsqueda de socio para ${c.nombre}`,
        texto: 'Los asesores no consiguieron una oferta. Suele pasar con candidatos muy tempranos: con un buen resultado en la próxima etapa es más fácil.',
        frena: false,
      });
  }
  for (const x of o.ofertas.filter((y) => y.vence <= p.semana)) {
    const c = o.candidatos.find((y) => y.id === x.candidatoId);
    sucesos.push({
      tipo: 'empresa',
      titulo: `Venció la oferta de ${x.socio}`,
      texto: `No contestaste a tiempo la oferta por ${c?.nombre ?? 'el candidato'}: la retiraron.`,
      frena: false,
    });
  }
  o.ofertas = o.ofertas.filter((y) => y.vence > p.semana);

  // 7) Gente: el equipo clínico se arma con los ensayos en curso; los científicos, hasta lo que entra en el laboratorio.
  const fa = areaDelFundador(p, e);
  const menos = (id: string) => (fa?.area === id ? 1 : 0);
  const nec = genteNecesaria(o, e);
  area(e, 'clinica').objetivo = Math.max(0, Math.ceil(nec.clinica - 1e-9) - menos('clinica'));
  const inv = area(e, 'investigacion');
  const maxInv = Math.max(0, o.laboratorio.maxCientificos - menos('investigacion'));
  if (inv.objetivo > maxInv) inv.objetivo = maxInv;
  const total = e.equipo.areas.reduce((t, a) => t + personas(a), 0);
  area(e, 'administracion').objetivo = total >= 15 ? Math.ceil(total / 30) : 0;

  // 8) Lo que se conoce de la empresa entre médicos, fondos y farmacéuticas (congresos y educación médica).
  const poblacion = 30_000 * D.mercadoPais[e.pais];
  let alcance = 0;
  for (const canal of D.canales) alcance += efectoCanal(p, e, canal, poblacion).contactos / poblacion;
  actualizarConocimiento(e, alcance, 0.01);
  o.reputacion = limitar(o.reputacion * 0.998 + 0.4 * 0.002, 0, 1);
  return sucesos;
}

// ---------------- Mes: ofertas de socios ----------------

/** Arma una oferta de una farmacéutica (o empresa grande de equipos) por un candidato. */
export function armarOferta(p: EstadoPartida, e: Empresa, c: CandidatoBiotec, az: EstadoAzar, extra = 0): OfertaBiotec | null {
  const D = datosRubro(e);
  const d = etapaDe(e, c);
  const clave = c.estado === 'mercado' || !d ? 'venta' : d.id;
  const parte = D.licencias.parte[clave] ?? 0.2;
  const regalia = D.licencias.regalia[clave] ?? 0.1;
  const v = valorCandidato(p, e, c);
  if (v.bruto <= 0) return null;
  const T = parte * v.bruto * entre(az, 0.85, 1.15) * (1 + bonusCargo(e, 'comercial') * 0.5) * (1 + extra);
  const tipo: AcuerdoBiotec['tipo'] =
    c.estado === 'mercado'
      ? 'venta'
      : elegirConPeso(az, [
          { valor: 'licencia' as const, peso: 0.6 },
          { valor: 'sociedad' as const, peso: c.etapa >= 2 ? 0.25 : 0.05 },
          { valor: 'venta' as const, peso: 0.15 },
        ]);
  const socio = elegir(az, D.socios);
  const etapas = etapasDe(e, c);
  let inicial = 0;
  const hitos: Record<string, Centavos> = {};
  let reg = 0;
  let parteSocio = 0;
  let valorEsperado = 0;
  const univ = c.universidad ? 1 - D.universidad.parteLicencias : 1;
  if (tipo === 'licencia') {
    reg = regalia;
    const valorRegalias = (v.bruto / D.margenOperativo) * regalia;
    const resto = Math.max(T * 0.25, T - valorRegalias);
    inicial = redondear(resto * 0.4);
    // El resto, en hitos: cuanto menos probable la etapa, más grande el hito (lo esperado suma el 60%).
    const quedan = etapas.slice(c.etapa);
    let pr = 1;
    let esperado = 0;
    for (let i = c.etapa; i < etapas.length; i++) {
      pr *= probabilidad(p, e, c, i).valor;
      const h = redondear((resto * 0.6) / quedan.length / Math.max(0.02, pr));
      hitos[etapas[i].id] = h;
      esperado += pr * h * 0.8;
    }
    valorEsperado = (inicial + esperado + valorRegalias * 0.9) * univ;
  } else if (tipo === 'sociedad') {
    parteSocio = 0.5;
    inicial = redondear(T * 0.15);
    valorEsperado = inicial * univ + v.valor * (1 - parteSocio);
  } else {
    inicial = redondear(Math.max(T * 1.2, v.valor * 0.85 * entre(az, 0.9, 1.1)));
    valorEsperado = inicial * univ;
  }
  return {
    id: nuevoId(p, 'of'),
    candidatoId: c.id,
    tipo,
    socio,
    semana: p.semana,
    inicial,
    hitos,
    regalia: reg,
    parteSocio,
    vence: p.semana + SEMANAS_OFERTA,
    valorEsperado: redondear(valorEsperado),
  };
}

export function textoOferta(e: Empresa, x: OfertaBiotec): string {
  const moneda = monedaDe(e.pais);
  const D = datosRubro(e);
  const hitos = Object.entries(x.hitos);
  const total = hitos.reduce((s, [, h]) => s + h, 0);
  if (x.tipo === 'licencia')
    return `${x.socio} lo licencia: te paga ${formatoMoneda(x.inicial, moneda)} al firmar, hasta ${formatoMoneda(total, moneda)} en hitos (si cada etapa sale bien) y el ${formatoPorcentaje(x.regalia, 0)} de las ventas. Desde ahí, sigue y paga todo ${x.socio}.`;
  if (x.tipo === 'sociedad')
    return `${x.socio} se asocia: te paga ${formatoMoneda(x.inicial, moneda)} al firmar y pone el ${formatoPorcentaje(x.parteSocio, 0)} de los costos de acá en adelante; a cambio, se queda con el ${formatoPorcentaje(x.parteSocio, 0)} de la ganancia y lo vende.`;
  return `${x.socio} lo compra: te paga ${formatoMoneda(x.inicial, moneda)} y se queda con todo (el ${D.palabras.candidato}, la patente y lo que venda).`;
}

function generarOfertas(p: EstadoPartida, e: Empresa, o: EstadoBiotec, az: EstadoAzar): Suceso[] {
  const D = datosRubro(e);
  const sucesos: Suceso[] = [];
  for (const c of o.candidatos) {
    if (o.ofertas.length >= 3) break;
    if (!vivo(c) || c.acuerdo || o.ofertas.some((x) => x.candidatoId === c.id)) continue;
    const d = etapaDe(e, c);
    const clave = c.estado === 'mercado' || !d ? 'venta' : d.id;
    const parte = D.licencias.parte[clave] ?? 0.2;
    let prob = c.estado === 'mercado' ? 0.01 : (0.008 + parte * 0.08) * (0.5 + o.reputacion) * (1 + e.marketing.conocimiento * 5) * (1 + bonusCargo(e, 'comercial'));
    if (o.buscandoSocio?.candidatoId === c.id) prob *= 6;
    const ult = c.resultados[c.resultados.length - 1];
    if (ult && ult.fuerza === 'fuerte' && p.semana - ult.semana < 26) prob *= 1.5;
    if (siguiente(az) >= Math.min(0.6, prob)) continue;
    const x = armarOferta(p, e, c, az);
    if (!x) continue;
    o.ofertas.push(x);
    if (o.buscandoSocio?.candidatoId === c.id) o.buscandoSocio = null;
    sucesos.push({
      tipo: 'empresa',
      titulo: `${x.socio} quiere ${x.tipo === 'venta' ? 'comprar' : x.tipo === 'sociedad' ? 'asociarse en' : 'licenciar'} ${c.nombre}`,
      texto: `${textoOferta(e, x)} Tenés ${SEMANAS_OFERTA} semanas para contestar en el Pipeline.`,
      frena: true,
    });
  }
  return sucesos;
}

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const ep = p.mundo.paises[e.pais];
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  const unidades = o.mesActual.unidades;
  o.mesActual = mesVacio();
  o.mesActual.unidades = unidades;
  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + ep.inflacionAnual, 1 / 12);
    for (const c of o.candidatos) {
      for (const pais of PAISES_ID) {
        if (c.precio[pais] != null) c.precio[pais] = redondear((c.precio[pais] ?? 0) * inf);
        if (c.precioDescartable[pais] != null) c.precioDescartable[pais] = redondear((c.precioDescartable[pais] ?? 0) * inf);
      }
    }
  }
  return generarOfertas(p, e, o, az);
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, _az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const pal = D.palabras;
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const c = typeof a.candidatoId === 'string' ? o.candidatos.find((x) => x.id === a.candidatoId) : undefined;
  switch (a.tipo) {
    case 'diseno': {
      if (!c || !enCurso(c) || !propio(c))
        return {
          ok: false,
          mensaje: `Ese ${pal.candidato} no lo estás desarrollando vos.`,
        };
      const z = a.diseno;
      if (z !== 'chico' && z !== 'normal' && z !== 'grande') return { ok: false, mensaje: 'Diseño desconocido.' };
      const d = etapaDe(e, c);
      if (d?.ensayo && c.avance >= 2)
        return {
          ok: false,
          mensaje: 'El ensayo ya empezó: el diseño se elige antes de arrancar (cambia para el próximo).',
        };
      c.diseno = z;
      if (d?.ensayo) {
        const pl = planEtapa(p, e, c, c.etapa);
        c.semanasEtapa = pl.semanas;
        c.costoEtapa = pl.costo;
      }
      return {
        ok: true,
        mensaje: `${c.nombre}: ensayos de diseño ${D.disenos[z].nombre.toLowerCase()}.`,
      };
    }
    case 'pausar': {
      if (!c || c.estado !== 'activo' || !propio(c)) return { ok: false, mensaje: 'No se puede pausar.' };
      c.estado = 'pausado';
      return {
        ok: true,
        mensaje: `${c.nombre} en pausa: no gasta, pero tampoco avanza.`,
      };
    }
    case 'reanudar': {
      if (!c || c.estado !== 'pausado') return { ok: false, mensaje: 'No está en pausa.' };
      c.estado = 'activo';
      return { ok: true, mensaje: `${c.nombre} vuelve a avanzar.` };
    }
    case 'abandonar': {
      if (!c || !enCurso(c) || (c.acuerdo && c.acuerdo.tipo !== 'sociedad')) return { ok: false, mensaje: 'No se puede abandonar.' };
      c.estado = 'abandonado';
      o.ofertas = o.ofertas.filter((x) => x.candidatoId !== c.id);
      if (o.buscandoSocio?.candidatoId === c.id) o.buscandoSocio = null;
      return {
        ok: true,
        mensaje: `${c.nombre} abandonado. Su gente queda libre.`,
      };
    }
    case 'buscarSocio': {
      if (!c || !vivo(c) || c.acuerdo)
        return {
          ok: false,
          mensaje: `Ese ${pal.candidato} ya tiene socio o no sigue.`,
        };
      if (o.buscandoSocio)
        return {
          ok: false,
          mensaje: 'Ya hay asesores buscando socio para otro.',
        };
      const costo = redondear(desdeUSD(p, e.pais, D.busquedaSocioUSD, 'servicios'));
      if (e.libro.saldos.caja < costo)
        return {
          ok: false,
          mensaje: `No alcanza la caja (${formatoMoneda(costo, moneda)}).`,
        };
      gastar(p, e, 'gastosGenerales', costo, `Asesores para buscar socio para ${c.nombre}`, { iva: true });
      o.buscandoSocio = {
        candidatoId: c.id,
        hasta: p.semana + SEMANAS_BUSQUEDA,
      };
      return {
        ok: true,
        mensaje: `Los asesores salen a mostrar ${c.nombre} a ${esDispositivo(e) ? 'las empresas grandes del sector' : 'las farmacéuticas'} durante ${SEMANAS_BUSQUEDA} semanas (${formatoMoneda(costo, moneda)}).`,
      };
    }
    case 'aceptarOferta': {
      const x = o.ofertas.find((y) => y.id === a.ofertaId);
      if (!x) return { ok: false, mensaje: 'La oferta ya no está.' };
      const cand = o.candidatos.find((y) => y.id === x.candidatoId);
      if (!cand || !vivo(cand)) return { ok: false, mensaje: 'Ese candidato ya no sigue.' };
      cand.acuerdo = {
        tipo: x.tipo,
        socio: x.socio,
        semana: p.semana,
        inicial: x.inicial,
        hitos: x.hitos,
        regalia: x.regalia,
        parteSocio: x.parteSocio,
      };
      cobrarAcuerdo(p, e, cand, x.inicial, `${x.tipo === 'venta' ? 'Venta' : x.tipo === 'sociedad' ? 'Sociedad' : 'Licencia'} de ${cand.nombre} a ${x.socio}`, 4, false);
      if (x.tipo === 'venta') cand.estado = 'vendido';
      o.ofertas = o.ofertas.filter((y) => y.candidatoId !== cand.id);
      if (o.buscandoSocio?.candidatoId === cand.id) o.buscandoSocio = null;
      return {
        ok: true,
        mensaje: `Firmado con ${x.socio}: ${formatoMoneda(x.inicial, moneda)} se cobran en 4 semanas.${cand.universidad ? ` La universidad se queda con el ${formatoPorcentaje(D.universidad.parteLicencias, 0)}.` : ''}`,
      };
    }
    case 'rechazarOferta': {
      const x = o.ofertas.find((y) => y.id === a.ofertaId);
      if (!x) return { ok: false, mensaje: 'La oferta ya no está.' };
      o.ofertas = o.ofertas.filter((y) => y.id !== x.id);
      return { ok: true, mensaje: `Rechazaste la oferta de ${x.socio}.` };
    }
    case 'pedirAprobacion': {
      const pais = a.pais;
      if (pais !== 'US' && pais !== 'AR') return { ok: false, mensaje: 'País desconocido.' };
      if (!c || c.estado !== 'mercado' || c.acuerdo)
        return {
          ok: false,
          mensaje: 'Solo se pide en otro país lo que ya está aprobado y vendés vos.',
        };
      if (c.aprobado[pais] != null || c.tramites.some((t) => t.pais === pais)) return { ok: false, mensaje: 'Ya está aprobado o en trámite ahí.' };
      const ag = D.agencias[pais];
      const costo = redondear(deUSD(p, e.pais, ag.costoUSD));
      const semanas = Math.max(8, Math.round(ag.semanas * (1 - bonusCargo(e, 'medico') * 0.3)));
      c.tramites.push({ pais, avance: 0, semanas, costo, gastado: 0 });
      return {
        ok: true,
        mensaje: `Se presentó ${c.nombre} ante ${ag.nombre}: unas ${semanas} semanas y ${formatoMoneda(costo, moneda)} (estudios puente, traducciones, inspección de la fábrica y tasas).`,
      };
    }
    case 'precio': {
      const pais = a.pais;
      if (!c || (pais !== 'US' && pais !== 'AR')) return { ok: false, mensaje: 'Producto o país desconocido.' };
      if (c.acuerdo) return { ok: false, mensaje: 'El precio lo pone tu socio.' };
      const v = num('precio');
      const vd = num('descartable');
      if (Number.isFinite(v)) {
        if (!(v >= 0)) return { ok: false, mensaje: 'Precio inválido.' };
        c.precio[pais] = redondear(v);
      }
      if (Number.isFinite(vd)) {
        if (!(vd > 0)) return { ok: false, mensaje: 'Precio inválido.' };
        c.precioDescartable[pais] = redondear(vd);
      }
      return {
        ok: true,
        mensaje: `${c.nombre}: precio actualizado en ${pais === 'US' ? 'EE. UU.' : 'la Argentina'}.`,
      };
    }
    case 'enfoque': {
      const g = a.enfoque;
      if (typeof g !== 'string' || !gruposDe(e).includes(g)) return { ok: false, mensaje: 'Enfoque desconocido.' };
      o.enfoque = g;
      return {
        ok: true,
        mensaje: `Los ${pal.cientificos} libres buscan ${pal.candidatos} para ${nombreGrupo(g)}.`,
      };
    }
    case 'laboratorio': {
      const arr = D.arranques.find((x) => x.id === a.id);
      if (!arr || arr.maxCientificos <= o.laboratorio.maxCientificos)
        return {
          ok: false,
          mensaje: 'Ese laboratorio no es más grande que el que tenés.',
        };
      if (o.laboratorio.semanasObra > 0) return { ok: false, mensaje: 'Ya hay una obra en curso.' };
      const equipos = redondear(importadoUSD(p, e.pais, arr.equiposUSD));
      const obra = redondear(desdeUSD(p, e.pais, arr.obraUSD, 'obras'));
      if (e.libro.saldos.caja < equipos + obra)
        return {
          ok: false,
          mensaje: `No alcanza la caja: los equipos y la obra salen ${formatoMoneda(equipos + obra, moneda)}.`,
        };
      comprarBien(p, e, esDispositivo(e) ? 'Equipos del laboratorio nuevo' : 'Equipos del laboratorio nuevo', equipos, 60, { iva: true });
      if (obra > 0)
        comprarBien(p, e, 'Obra del laboratorio nuevo', obra, 120, {
          iva: true,
        });
      o.laboratorio = {
        id: arr.id,
        maxCientificos: o.laboratorio.maxCientificos,
        alquilerUSD: arr.alquilerUSD,
        porPuesto: arr.porPuesto ?? false,
        semanasObra: arr.semanasObra,
      };
      return {
        ok: true,
        mensaje: `Te mudás a ${arr.nombre.toLowerCase()}: ${arr.semanasObra} semanas de obra (mientras tanto se trabaja a medias). Después entran ${arr.maxCientificos} ${pal.cientificos}.`,
      };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function gastoMensual(e: Empresa): Centavos {
  const ult = e.historial.slice(-3);
  if (ult.length === 0) return 0;
  const er = estadoResultados(sumarMovimientos(ult));
  return Math.max(0, redondear((er.ventas - er.ebitda) / ult.length));
}

function ventasMensuales(e: Empresa): Centavos {
  const ult = e.historial.slice(-3);
  if (ult.length === 0) return 0;
  return redondear(estadoResultados(sumarMovimientos(ult)).ventas / ult.length);
}

/** Semanas como se dicen: "12 sem.", "8 meses", "3,5 años". */
export function textoSemanas(s: number): string {
  if (s < 13) return `${Math.max(1, Math.round(s))} sem.`;
  if (s < 78) return `${Math.round(s / 4.33)} meses`;
  return `${formatoNumero(s / SEMANAS_POR_ANIO, 1)} años`;
}

export function mesesDeCaja(e: Empresa): { valor: number; quema: Centavos } {
  const quema = gastoMensual(e) - ventasMensuales(e);
  const caja = e.libro.saldos.caja;
  return { valor: quema > 0 ? caja / quema : 99, quema };
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const pal = D.palabras;
  const vivos = o.candidatos.filter(vivo);
  const valores = vivos.map((c) => ({ c, v: valorCandidato(p, e, c) }));
  const total = valores.reduce((s, x) => s + x.v.valor, 0);
  const vel = velocidades(p, e);
  const proximos = o.candidatos
    .map((c) => ({ c, s: semanasParaResultado(p, e, c, vel) }))
    .filter((x): x is { c: CandidatoBiotec; s: number } => x.s != null)
    .sort((a, b) => a.s - b.s);
  const mc = mesesDeCaja(e);
  const inv = o.meses.slice(-3);
  const invMes = inv.length > 0 ? inv.reduce((s, m) => s + m.investigacion, 0) / inv.length : o.mesActual.investigacion;
  const avanzado = [...vivos].filter((c) => c.estado !== 'mercado').sort((a, b) => b.etapa / etapasDe(e, b).length - a.etapa / etapasDe(e, a).length)[0];
  const lista: Metrica[] = [
    metrica(
      'pipeline',
      `Valor de los ${pal.candidatos}`,
      total,
      'dinero',
      [
        ...valores.map(
          (x) =>
            `${x.c.nombre} (${datosIndicacion(e, x.c.indicacion).nombre.toLowerCase()}, ${x.c.estado === 'mercado' ? 'en el mercado' : etapaDe(e, x.c)?.nombre.toLowerCase()}): ${formatoMoneda(x.v.valor, moneda)}${x.c.estado !== 'mercado' ? ` — ${formatoPorcentaje(x.v.prob, x.v.prob < 0.1 ? 1 : 0)} de llegar` : ''}`,
        ),
        'Cada uno vale lo que dejaría si llega al mercado, por la probabilidad de que llegue, traído a hoy y menos lo que falta gastar (rNPV).',
      ],
      { moneda, termino: 'rnpv', tono: total > 0 ? 'bien' : 'neutro' },
    ),
    metrica(
      'mesesCaja',
      'Meses de caja',
      mc.valor,
      'numero',
      [
        `Caja ${formatoMoneda(e.libro.saldos.caja, moneda)}; se van unos ${formatoMoneda(Math.max(0, mc.quema), moneda)} por mes (gastos menos ventas, últimos 3 meses)`,
        'En biotecnología, la plata se levanta antes de necesitarla: cerrar una ronda tarda meses, y con poca caja se negocia peor.',
      ],
      {
        termino: 'mesesCaja',
        decimales: 0,
        tono: mc.valor < 6 ? 'alerta' : mc.valor > 18 ? 'bien' : 'neutro',
        ...(mc.valor >= 99 ? { textoValor: 'Sin quema' } : {}),
      },
    ),
    metrica(
      'investigacionMes',
      'Investigación por mes',
      invMes,
      'dinero',
      [
        `Laboratorios contratados, ensayos, hospitales y materiales (promedio de 3 meses); los sueldos van aparte`,
        ...vivos
          .filter((c) => c.estado === 'activo' && propio(c))
          .slice(0, 5)
          .map((c) => `${c.nombre}: ${etapaDe(e, c)?.nombre} — ${formatoMoneda(c.costoEtapa, moneda)} en ${c.semanasEtapa} semanas (van ${formatoMoneda(c.gastado, moneda)})`),
      ],
      { moneda, termino: 'investigacion' },
    ),
    metrica(
      'proximoResultado',
      'Próximo resultado',
      proximos[0]?.s ?? 0,
      'numero',
      [
        ...proximos.slice(0, 4).map((x) => `${x.c.nombre}: ${etapaDe(e, x.c)?.nombre.toLowerCase()} en ${textoSemanas(x.s)} (${formatoPorcentaje(probabilidad(p, e, x.c).valor, 0)} de chances)`),
        `Con menos gente de la que hace falta, todo tarda más: ${pal.cientificos} al ${formatoPorcentaje(vel.lab, 0)} y equipo clínico al ${formatoPorcentaje(vel.clinica, 0)} de velocidad.`,
      ],
      {
        termino: 'diaResultado',
        decimales: 0,
        ...(proximos.length === 0 ? { textoValor: '—' } : { textoValor: textoSemanas(proximos[0].s) }),
      },
    ),
  ];
  if (avanzado) {
    const pr = probabilidadLlegar(p, e, avanzado);
    lista.push(
      metrica(
        'chances',
        'Chances del más avanzado',
        pr,
        'porcentaje',
        [
          `${avanzado.nombre}, en ${etapaDe(e, avanzado)?.nombre.toLowerCase()}`,
          ...etapasDe(e, avanzado)
            .slice(avanzado.etapa)
            .map((d, i) => `${d.nombre}: ${formatoPorcentaje(probabilidad(p, e, avanzado, avanzado.etapa + i).valor, 0)}`),
          'Multiplicadas: la chance de llegar a vender.',
        ],
        { termino: 'probabilidadExito', decimales: pr < 0.1 ? 1 : 0 },
      ),
    );
  }
  const enMercado = o.candidatos.filter((c) => c.estado === 'mercado');
  if (enMercado.length > 0) {
    const ventas = o.meses.slice(-3);
    const ventasMes = ventas.length > 0 ? ventas.reduce((s, m) => s + m.ventas + m.regalias, 0) / ventas.length : 0;
    const cob = coberturaVentas(p, e);
    lista.push(
      metrica(
        'ventasAnio',
        'Ventas por año',
        ventasMes * 12,
        'dinero',
        [
          `Ventas y regalías de los últimos 3 meses, llevadas a un año`,
          ...enMercado.map(
            (c) =>
              `${c.nombre}: ${PAISES_ID.filter((x) => c.aprobado[x] != null)
                .map((x) => `${x === 'US' ? 'EE. UU.' : 'Argentina'} ${formatoPorcentaje(c.adopcion[x] ?? 0, 0)} del techo`)
                .join(', ')}`,
          ),
        ],
        { moneda, termino: 'ventas' },
      ),
      metrica(
        'cobertura',
        esDispositivo(e) && e.cliente === 'distribuidores' ? 'Cobertura de distribuidores' : `Cobertura de ${pal.vendedores}`,
        cob.valor,
        'porcentaje',
        [...cob.pasos, 'Con poca cobertura, los médicos no lo conocen y la adopción se queda corta.'],
        {
          termino: 'cobertura',
          decimales: 0,
          tono: cob.valor < 0.5 && enMercado.some((c) => !c.acuerdo) ? 'alerta' : 'neutro',
        },
      ),
      metrica(
        'unidades',
        esDispositivo(e) ? 'Hospitales con tu equipo' : 'Pacientes en tratamiento',
        o.mesActual.unidades,
        'numero',
        [
          esDispositivo(e) ? `Usan ${formatoNumero(o.meses[o.meses.length - 1]?.descartables ?? 0, 0)} descartables por mes` : 'Pacientes que reciben tus medicamentos (o los de tus socios) hoy',
          `La adopción tarda años en llegar a su techo (unas ${D.rampaSemanas} semanas para hacer dos tercios del camino).`,
        ],
        { termino: 'adopcion', decimales: 0 },
      ),
    );
  }
  return lista;
}

// ---------------- Valuación ----------------

/** Ventas propias y regalías del último año (sin los pagos únicos de licencias, ventas de candidatos ni hitos). */
export function ventasRecurrentesAnuales(e: Empresa): Centavos {
  const ms = op(e).meses.slice(-12);
  return ms.length > 0 ? redondear((ms.reduce((t, m) => t + m.ventas + m.regalias, 0) * 12) / ms.length) : 0;
}

/**
 * Qué parte de lo que valen los candidatos (rNPV) pagan los fondos según lo avanzado que esté el mejor: lo que
 * está lejos del mercado se descuenta a tasas mucho más altas (con los pocos que salen bien hay que cubrir los
 * muchos que fallan, y todavía falta poner la plata de los ensayos). Ya aprobado, se paga casi todo.
 */
export function parteFondos(e: Empresa): number {
  const em = etapaMaxima(e);
  const madurez = em.total > 0 ? Math.max(0, em.indice) / em.total : 0;
  return limitar(0.3 + 0.7 * madurez, 0.3, 1);
}

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const pipeline = valorPipeline(p, e);
  const cientificos = personas(area(e, 'investigacion'));
  const plataforma = redondear(deUSD(p, e.pais, cientificos * 150_000 * (0.5 + o.reputacion)));
  // Solo lo que se repite (lo vendido y las regalías): un pago al firmar una licencia no se multiplica.
  const ventas = ventasRecurrentesAnuales(e);
  const suma = (ms: MesBiotec[]) => ms.reduce((t, m) => t + m.ventas + m.regalias, 0);
  const a = suma(o.meses.slice(-6));
  const b = suma(o.meses.slice(-12, -6));
  const crec = b > 0 ? limitar(a / b - 1, -0.5, 1) : 0;
  const [m0, m1] = esDispositivo(e) ? [3, 6] : [3, 8];
  const mult = limitar(m0 + (m1 - m0) * (0.4 + crec * 1.5), m0, m1);
  const porVentas = redondear(ventas * mult);
  const ajuste = p.mundo.paises[e.pais].humorInversor * humorBiotec(p.mundo) * (e.pais === 'AR' ? 0.75 : 1);
  const parte = parteFondos(e);
  const base = Math.max((pipeline + plataforma) * parte, porVentas);
  const neto = e.libro.saldos.caja + e.libro.saldos.deudaBancaria + e.libro.saldos.cuentasPorPagar + Math.max(0, e.libro.saldos.cuentasPorCobrar);
  const activos = Math.max(0, redondear(valorLibrosBienes(e) * 0.4) + neto);
  const valor = Math.max(activos, redondear(base * ajuste) + neto);
  return {
    valor,
    pasos: [
      `${D.palabras.candidatos[0].toUpperCase()}${D.palabras.candidatos.slice(1)} (valor esperado de cada uno, rNPV): ${formatoMoneda(pipeline, moneda)}`,
      `Plataforma (${cientificos} ${D.palabras.cientificos} que pueden encontrar más): ${formatoMoneda(plataforma, moneda)}`,
      `× ${formatoNumero(parte, 2)}: la parte que pagan los fondos por ${D.palabras.candidatos} tan avanzados como el mejor tuyo (lo que está lejos del mercado se paga mucho menos: con los pocos que salen bien se cubren los muchos que fallan, y falta la plata de los ensayos)`,
      ventas > 0 ? `Por ventas: ${formatoMoneda(ventas, moneda)} por año (lo vendido y las regalías, sin pagos únicos de licencias) × ${formatoNumero(mult, 1)} = ${formatoMoneda(porVentas, moneda)} (se toma lo que sea más alto)` : 'Sin ventas todavía: vale por lo que podría pasar',
      `× humor de los inversores con la biotecnología (sube con las tecnológicas y baja cuando suben las tasas)${e.pais === 'AR' ? ' y riesgo país' : ''} (${formatoNumero(ajuste, 2)})`,
      `+ caja y lo que te deben, − deudas y proveedores: ${formatoMoneda(neto, moneda)}`,
      `Valuación: ${formatoMoneda(valor, moneda)}`,
    ],
  };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const D = datosRubro(e);
  const vel = velocidades(p, e);
  const enMercado = o.candidatos.filter((c) => c.estado === 'mercado').length;
  const ensayos = o.candidatos.filter((c) => c.estado === 'activo' && etapaDe(e, c)?.ensayo).length;
  const propioLab = o.laboratorio.maxCientificos > (D.arranques[0]?.maxCientificos ?? 6);
  const etapa = enMercado > 0 ? (o.mesActual.unidades > 2_000 || enMercado > 1 ? 4 : 3) : propioLab ? 2 : ensayos > 0 ? 1 : 0;
  const lugares = esDispositivo(e)
    ? ['Mesas de trabajo en una incubadora', 'Incubadora, con un ensayo en hospitales', 'Laboratorio de desarrollo propio', 'Laboratorio y un producto en hospitales', 'Empresa de dispositivos con varios productos']
    : ['Mesada en una incubadora', 'Incubadora, con ensayos en hospitales', 'Laboratorio propio', 'Laboratorio y un medicamento en la farmacia', 'Biotecnológica con productos en el mercado'];
  const ult = o.ultimoResultado;
  const reciente = ult && p.semana - ult.semana < 3 ? ult : null;
  const proximos = o.candidatos.map((c) => semanasParaResultado(p, e, c, vel)).filter((x): x is number => x != null);
  return {
    familia: 'biotec',
    etapa,
    lugar: lugares[etapa],
    personas: [
      {
        rol: 'cientifico',
        cantidad: Math.min(12, personas(area(e, 'investigacion'))),
        ocupacion: vel.capLab > 0 ? Math.min(1, Math.max(0.35, vel.necLab / vel.capLab)) : 0,
      },
      {
        rol: 'clinica',
        cantidad: Math.min(6, personas(area(e, 'clinica'))),
        ocupacion: vel.capClinica > 0 ? Math.min(1, vel.necClinica / vel.capClinica) : 0,
      },
    ],
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: Math.min(1, vel.lab * 0.6 + (ensayos > 0 ? 0.4 : 0)),
    luces: ensayos > 0 || o.candidatos.some((c) => c.estado === 'activo'),
    temporada: 'normal',
    alerta: reciente && !reciente.exito ? 'fracaso' : o.candidatos.some((c) => c.frenado > 0) ? 'frenado' : o.laboratorio.semanasObra > 0 ? 'obra' : null,
    tablero: [
      {
        etiqueta: D.palabras.candidatos[0].toUpperCase() + D.palabras.candidatos.slice(1),
        valor: formatoNumero(o.candidatos.filter(enCurso).length),
      },
      {
        etiqueta: 'Próximo resultado',
        valor: proximos.length > 0 ? textoSemanas(Math.min(...proximos)) : '—',
      },
      {
        etiqueta: enMercado > 0 ? (esDispositivo(e) ? 'Hospitales' : 'Pacientes') : 'En ensayos',
        valor: enMercado > 0 ? formatoNumero(o.mesActual.unidades, 0) : formatoNumero(ensayos),
      },
    ],
    extras: {
      candidatos: o.candidatos.filter(enCurso).length,
      ensayos,
      mercado: enMercado,
      laboratorio: propioLab ? 1 : 0,
      dispositivo: esDispositivo(e) ? 1 : 0,
      exito: reciente?.exito ? 1 : 0,
      fracaso: reciente && !reciente.exito ? 1 : 0,
      obra: o.laboratorio.semanasObra > 0 ? 1 : 0,
    },
  };
}

/** Índice de la etapa más avanzada (0 = la primera; las etapas que tiene + 1 = en el mercado), sobre candidatos vivos. */
export function etapaMaxima(e: Empresa): {
  indice: number;
  id: string;
  total: number;
} {
  const o = op(e);
  let mejor = { indice: -1, id: '', total: 0 };
  for (const c of o.candidatos) {
    if (!vivo(c)) continue;
    const et = etapasDe(e, c);
    const i = c.estado === 'mercado' ? et.length : c.etapa;
    const rel = i / et.length;
    if (mejor.indice < 0 || rel > mejor.indice / Math.max(1, mejor.total))
      mejor = {
        indice: i,
        id: c.estado === 'mercado' ? 'mercado' : et[i].id,
        total: et.length,
      };
  }
  return mejor;
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  const em = etapaMaxima(e);
  return {
    investigacionUSD: aUSD(p, e.pais, m.investigacion),
    ventasUSD: aUSD(p, e.pais, m.ventas),
    licenciasUSD: aUSD(p, e.pais, m.licencias + m.regalias),
    candidatos: o.candidatos.filter(enCurso).length,
    ensayos: o.candidatos.filter((c) => c.estado === 'activo' && etapaDe(e, c)?.ensayo).length,
    etapaMax: em.total > 0 ? em.indice / em.total : 0,
    pipelineUSD: aUSD(p, e.pais, valorPipeline(p, e)),
    unidades: m.unidades,
    reputacion: o.reputacion,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const v = velocidades(p, e);
  const necV = vendedoresNecesarios(e, o);
  const capV = capacidadArea(p, e, 'ventas').valor;
  return {
    investigacion: v.capLab > 0 ? Math.max(0.6, v.necLab / v.capLab) : v.necLab > 0 ? 2 : 0,
    clinica: v.capClinica > 0 ? v.necClinica / v.capClinica : v.necClinica > 0 ? 2 : 0,
    ventas: necV > 0 ? (capV > 0 ? Math.min(2, necV / capV) : 2) : 0.6,
    administracion: 0.8,
  };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const em = etapaMaxima(e);
  const activos = o.candidatos.filter((c) => c.estado === 'activo');
  const ensayos = activos.filter((c) => propio(c) && etapaDe(e, c)?.ensayo);
  const mercado = o.candidatos.filter((c) => c.estado === 'mercado');
  const pasoFase2 = o.candidatos.some((c) => c.resultados.some((r) => r.exito && (r.etapa === 'fase2' || r.etapa === 'clinico' || r.etapa === 'verificacion')));
  return {
    vendiendo: e.primeraVenta !== null ? 1 : 0,
    candidatos: o.candidatos.filter(enCurso).length,
    enEnsayo: ensayos.length > 0 ? 1 : 0,
    ensayos: ensayos.length,
    enAprobacion: activos.some((c) => propio(c) && etapaDe(e, c)?.aprobacion) || o.candidatos.some((c) => c.tramites.length > 0) ? 1 : 0,
    etapaMax: em.indice,
    etapaMaxRel: em.total > 0 ? em.indice / em.total : 0,
    faseIIPositiva: pasoFase2 ? 1 : 0,
    enMercado: mercado.length,
    enMercadoPropio: mercado.filter((c) => !c.acuerdo).length,
    licenciado: o.candidatos.some((c) => c.acuerdo?.tipo === 'licencia' && vivo(c)) ? 1 : 0,
    altoRiesgo: o.candidatos.some((c) => vivo(c) && datosIndicacion(e, c.indicacion).grupo === 'alto') ? 1 : 0,
    raras: o.candidatos.some((c) => vivo(c) && datosIndicacion(e, c.indicacion).grupo === 'rara') ? 1 : 0,
    masivas: o.candidatos.some((c) => vivo(c) && datosIndicacion(e, c.indicacion).grupo === 'masiva') ? 1 : 0,
    dispositivo: esDispositivo(e) ? 1 : 0,
    comodato: e.modelo === 'comodato' ? 1 : 0,
    reputacion: o.reputacion,
    pipelineUSD: aUSD(p, e.pais, valorPipeline(p, e)),
    modas: 1,
  };
}

/** El candidato más avanzado que cumple la condición (al que le pasan las cosas). */
function masAvanzado(o: EstadoBiotec, f: (c: CandidatoBiotec) => boolean): CandidatoBiotec | undefined {
  return o.candidatos.filter(f).sort((a, b) => (b.estado === 'mercado' ? 99 : b.etapa) - (a.estado === 'mercado' ? 99 : a.etapa) || b.semanasEtapa - a.semanasEtapa)[0];
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const enEnsayo = (c: CandidatoBiotec) => c.estado === 'activo' && propio(c) && !!etapaDe(e, c)?.ensayo;
  switch (efecto) {
    case 'frenarEnsayo': {
      const c = masAvanzado(o, (x) => enEnsayo(x) && x.frenado === 0);
      if (!c) return null;
      c.frenado = Math.round(valor);
      c.motivoFrenado = 'pedido de la agencia';
      return `${c.nombre} queda frenado unas ${c.frenado} semanas. Mientras tanto, los hospitales y la empresa que corre el ensayo siguen cobrando una parte.`;
    }
    case 'efectoAdverso': {
      const c = masAvanzado(o, enEnsayo);
      if (!c) return null;
      c.frenado = Math.max(c.frenado, 8);
      c.motivoFrenado = 'un efecto adverso grave que hubo que investigar';
      c.ajusteEtapa *= 1 + valor;
      return `Afecta a ${c.nombre}: queda frenado ${c.frenado} semanas y sus chances en esta etapa bajan a ${formatoPorcentaje(probabilidad(p, e, c).valor, 0)}.`;
    }
    case 'otroEstudio': {
      const c = masAvanzado(o, (x) => x.estado === 'activo' && propio(x) && !!(etapaDe(e, x)?.ensayo || etapaDe(e, x)?.aprobacion));
      if (!c) return null;
      const extraSem = Math.round(c.semanasEtapa * valor);
      const extraCosto = redondear(c.costoEtapa * valor);
      c.semanasEtapa += extraSem;
      c.costoEtapa += extraCosto;
      return `${c.nombre}: ${extraSem} semanas y ${formatoMoneda(extraCosto, moneda)} más. A cambio, la agencia queda más tranquila.`;
    }
    case 'reclutamiento': {
      const c = masAvanzado(o, enEnsayo);
      if (!c) return null;
      const extra = Math.round((c.semanasEtapa - c.avance) * valor);
      c.semanasEtapa += extra;
      return `El ensayo de ${c.nombre} se estira unas ${extra} semanas. Un director médico con contactos en hospitales ayuda a reclutar más rápido.`;
    }
    case 'chances': {
      const c = masAvanzado(o, (x) => x.estado === 'activo' && propio(x));
      if (!c) return null;
      c.ajusteEtapa = limitar(c.ajusteEtapa * (1 + valor), 0.3, 1.6);
      return `Las chances de ${c.nombre} en ${etapaDe(e, c)?.nombre.toLowerCase()} quedan en ${formatoPorcentaje(probabilidad(p, e, c).valor, 0)}.`;
    }
    case 'fraude': {
      const c = masAvanzado(o, enEnsayo);
      if (!c) return null;
      const perdido = Math.round(c.avance * valor);
      c.avance = Math.max(0, c.avance - perdido);
      const costo = redondear(c.costoEtapa * valor * 0.3);
      if (costo > 0) gastar(p, e, 'investigacion', costo, `${c.nombre}: reemplazar el centro con datos dudosos`, { iva: true, plazoSemanas: 4 });
      return `Se pierden unas ${perdido} semanas del ensayo de ${c.nombre} y hay que pagar ${formatoMoneda(costo, moneda)} para reemplazar el centro.`;
    }
    case 'competidorAprueba': {
      const c = masAvanzado(o, (x) => vivo(x) && x.etapa >= 1);
      if (!c) return null;
      c.competencia = limitar(c.competencia * (1 - valor), 0.3, 1);
      return `${c.nombre} va a tener que compartir el mercado: el techo de ventas baja al ${formatoPorcentaje(c.competencia, 0)} de lo que era.`;
    }
    case 'patente': {
      const c = masAvanzado(o, (x) => vivo(x) && x.etapa >= 1);
      if (!c) return null;
      const costo = redondear(desdeUSD(p, e.pais, 1_500_000 * (esDispositivo(e) ? 0.5 : 1), 'servicios'));
      gastar(p, e, 'gastosGenerales', costo, `Abogados: defensa de la patente de ${c.nombre}`, { iva: true, plazoSemanas: 8 });
      if (siguiente(az) < 0.4) {
        c.patente -= Math.round(valor * SEMANAS_POR_ANIO);
        return `Los abogados costaron ${formatoMoneda(costo, moneda)} y el juez le dio la razón en parte: la exclusividad de ${c.nombre} termina ${Math.round(valor)} años antes.`;
      }
      return `Los abogados costaron ${formatoMoneda(costo, moneda)}, pero la patente de ${c.nombre} se sostuvo.`;
    }
    case 'precioSeguros': {
      const lista = o.candidatos.filter((c) => c.estado === 'mercado' && !c.acuerdo);
      if (lista.length === 0) return null;
      for (const c of lista) for (const pais of PAISES_ID) if (c.precio[pais] != null) c.precio[pais] = redondear((c.precio[pais] ?? 0) * (1 - valor));
      return `Tus precios bajaron un ${formatoPorcentaje(valor, 0)}. Si los volvés a subir, los médicos lo recetan menos.`;
    }
    case 'pruebaGratis': {
      const c = masAvanzado(o, (x) => x.estado === 'mercado' && !x.acuerdo);
      if (!c) return null;
      const pais = c.aprobado[e.pais] != null ? e.pais : otroPais(e.pais);
      c.adopcion[pais] = limitar((c.adopcion[pais] ?? 0) + valor, 0, 1);
      return `Más hospitales conocen ${c.nombre}: la adopción sube ${formatoPorcentaje(valor, 0)}.`;
    }
    case 'retiro': {
      const c = masAvanzado(o, (x) => x.estado === 'mercado' && !x.acuerdo);
      if (!c) return null;
      let costo = 0;
      for (const pais of PAISES_ID) {
        if (c.aprobado[pais] == null) continue;
        const ref = precioReferencia(p, e, c, pais);
        costo += (c.instalados[pais] ?? 0) * (ref.precio * 0.08 + ref.descartable * 20);
        c.adopcion[pais] = (c.adopcion[pais] ?? 0) * (1 - valor);
      }
      costo = redondear(costo);
      if (costo > 0) gastar(p, e, 'otrosGastos', costo, `Retiro y cambio de piezas de ${c.nombre}`, { iva: true, plazoSemanas: 4 });
      o.reputacion = limitar(o.reputacion - 0.1, 0, 1);
      return `Revisar y cambiar piezas en todos los hospitales cuesta ${formatoMoneda(costo, moneda)}, y algunos dejan de usarlo.`;
    }
    case 'ofertaSocio': {
      const c = masAvanzado(o, (x) => vivo(x) && !x.acuerdo && !o.ofertas.some((y) => y.candidatoId === x.id) && x.etapa >= 1);
      if (!c) return null;
      const x = armarOferta(p, e, c, az, valor);
      if (!x) return null;
      x.vence = p.semana + SEMANAS_OFERTA;
      o.ofertas.push(x);
      return `${textoOferta(e, x)} La ves en el Pipeline (vence en ${SEMANAS_OFERTA} semanas).`;
    }
    case 'reputacion':
      o.reputacion = limitar(o.reputacion + valor, 0, 1);
      return null;
    case 'conocimiento':
      e.marketing.conocimiento = limitar(e.marketing.conocimiento + valor, 0.001, 0.95);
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
  const escalarAcuerdo = (a: AcuerdoBiotec) => {
    a.inicial = r(a.inicial);
    for (const k of Object.keys(a.hitos)) a.hitos[k] = r(a.hitos[k]);
  };
  for (const c of o.candidatos) {
    c.costoEtapa = r(c.costoEtapa);
    c.gastado = r(c.gastado);
    for (const pais of PAISES_ID) {
      if (c.precio[pais] != null) c.precio[pais] = r(c.precio[pais] ?? 0);
      if (c.precioDescartable[pais] != null) c.precioDescartable[pais] = r(c.precioDescartable[pais] ?? 0);
    }
    for (const t of c.tramites) {
      t.costo = r(t.costo);
      t.gastado = r(t.gastado);
    }
    if (c.acuerdo) escalarAcuerdo(c.acuerdo);
  }
  for (const x of o.ofertas) {
    escalarAcuerdo(x);
    x.valorEsperado = r(x.valorEsperado);
  }
  o.semana.investigacion = r(o.semana.investigacion);
  o.semana.ventas = r(o.semana.ventas);
  o.semana.regalias = r(o.semana.regalias);
  for (const m of [...o.meses, o.mesActual]) {
    m.investigacion = r(m.investigacion);
    m.ventas = r(m.ventas);
    m.licencias = r(m.licencias);
    m.regalias = r(m.regalias);
  }
}

export const FAMILIA_BIOTEC: ModuloFamilia = {
  id: 'biotec',
  // Una biotecnológica no vende por años: la previsión mira cuántos meses aguanta la caja.
  semanasPrevision: 12,
  areaAutomatica: (_e, id) =>
    id === 'clinica'
      ? 'El equipo clínico y regulatorio se arma solo con los ensayos y trámites que estén en curso (Pipeline).'
      : id === 'administracion'
        ? 'Administración crece sola con el tamaño de la empresa (una persona cada 30, desde las 15).'
        : null,
  maximoArea: (e, id) => {
    if (id !== 'investigacion' || e.operacion.tipo !== 'biotec') return null;
    const o = e.operacion;
    const pal = datosRubro(e).palabras;
    return {
      maximo: o.laboratorio.maxCientificos,
      motivo: `En el laboratorio entran ${o.laboratorio.maxCientificos} ${pal.cientificos} (contándote si trabajás ahí). Para tener más, mudate a uno más grande desde el Pipeline.`,
    };
  },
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
