// Levantar una ronda: qué miran los inversores en tu rubro, a quién podés contactar, las
// reuniones semana a semana, los term sheets, la negociación punto por punto, la due diligence
// (donde aparece lo que escondiste) y el cierre (entra la plata, cambia la tabla de accionistas y
// entran directores nuevos).
//
// Todo número sale de algo explicable: el puntaje de la empresa se arma con las métricas de su
// rubro comparadas con lo que se espera en esa etapa, y la valuación con los rangos de la etapa,
// el humor del mercado, el país y cuántos fondos compiten por entrar.

import { INVERSORES } from '../../datos/inversores';
import { PAISES } from '../../datos/paises';
import { AJUSTE_PAIS_INVERSION, ETAPAS } from '../../datos/rondas';
import type { DatosEtapa, DatosInversor, EtapaRonda, Instrumento } from '../../datos/tipos';
import { estadoResultados, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, deUSD, fechaDe, limitar, monedaDe, nombrePersona, nuevoId } from '../contexto';

export { deUSD };
import { gastar } from '../empresa/finanzas';
import { mesesDeCaja } from '../empresa/valuacion';
import { esRecurrente, familiaDe } from '../familias';
import { datosRubro as datosBiotec } from '../familias/biotec';
import { humorBiotec } from '../mundo/economia';
import { elegir, enteroEntre, normal, sucede } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { ContactoInversor, Director, Empresa, EstadoPartida, ProcesoRonda, Suceso, TermSheet } from '../tipos';
import { aplicarRonda, calcularRonda, devengarNotas, emitirConvertible, iniciarVestingFundador, nombreSerie, registrarGastosRonda, type ParamsRonda } from './capital';

export const MAX_CONTACTOS = 12;
/** Semanas que la ronda queda "en el mercado" antes de enfriarse. */
export const SEMANAS_PROCESO = 16;
/** Semanas que los fondos recuerdan una ronda que no salió. */
export const MEMORIA_FALLIDA = 26;
/** Semanas que un inversor que te dijo que no tarda en volver a mirar. */
export const MEMORIA_INVERSOR = 26;

const TIPOS_FONDO = new Set(['semilla', 'capitalRiesgo', 'crecimiento', 'privateEquity']);

// ---------------- Utilidades ----------------

/** Dólares de 2026 a dólares de hoy. */
function usdHoy(p: EstadoPartida, usd: number): number {
  return usd * p.mundo.paises.US.indicePrecios;
}

export function ajustePais(e: Empresa): (typeof AJUSTE_PAIS_INVERSION)['US'] {
  return AJUSTE_PAIS_INVERSION[e.pais as 'AR' | 'US'] ?? AJUSTE_PAIS_INVERSION.US;
}

/** Si al inversor le interesa el rubro (su familia, salvo los rubros que excluye). */
export function invierteEnRubro(inv: Pick<DatosInversor, 'familias' | 'excluyeRubros'>, e: Pick<Empresa, 'familia' | 'rubro'>): boolean {
  return inv.familias.includes(e.familia) && !(inv.excluyeRubros ?? []).includes(e.rubro);
}

/** Humor del mercado para tu rubro: el de los inversores del país y, en software y biotecnología, el del sector. */
export function humorPara(p: EstadoPartida, e: Empresa): number {
  const pais = p.mundo.paises[e.pais].humorInversor;
  return e.familia === 'software' ? pais * p.mundo.humorSoftware : e.familia === 'biotec' ? pais * humorBiotec(p.mundo) : pais;
}

/** 0,5 justo en el mínimo; sube a 0,85 al doble y baja a 0,15 a la mitad. */
function nivel(x: number, minimo: number, pendiente = 0.35): number {
  if (minimo <= 0) return 0.5;
  if (x <= 0) return 0;
  return limitar(0.5 + pendiente * Math.log2(x / minimo), 0, 1);
}

function usd(n: number): string {
  return `US$ ${formatoNumero(n, 0)}`;
}

function datosInversor(id: string): DatosInversor | undefined {
  return INVERSORES.find((x) => x.id === id);
}

function textoEtapa(etapa: EtapaRonda | 'puente'): string {
  return etapa === 'puente' ? 'ronda puente' : ETAPAS[etapa].nombre;
}

// ---------------- Lo que miran los inversores ----------------

export interface MetricasInversor {
  productoLanzado: boolean;
  /** Ingresos recurrentes anuales (software), en dólares de hoy. */
  arrUSD: number;
  /** Crecimiento anual de los ingresos (ARR en software; ventas en los demás). */
  crecimiento: number;
  crecimientoConocido: boolean;
  /** Ventas y EBITDA de los últimos 12 meses (anualizados si hay menos), en dólares de hoy. */
  ventasUSD: number;
  ebitdaUSD: number;
  margenEbitda: number;
  /** Retención neta de ingresos (software). 0 si no aplica. */
  nrr: number;
  /**
   * Software: plata quemada en los últimos 12 meses por cada dólar nuevo de ingresos recurrentes
   * ("burn multiple"). 0 si no quema plata; 9 si quema sin sumar ingresos.
   */
  multiploQuema: number;
  mesesCaja: number;
  meses: number;
  clientes: number;
  enMora: boolean;
  /** Biotecnología: qué tan avanzado está el mejor candidato (0 a 1), lo que vale el pipeline (dólares de hoy), candidatos vivos y reputación científica. */
  madurez: number;
  pipelineUSD: number;
  candidatos: number;
  reputacion: number;
}

/** Crecimiento anual a partir de una serie mensual (en dólares, para no confundir inflación con crecimiento). */
function crecimientoDeSerie(serie: number[], estacional: boolean): { valor: number; conocido: boolean } {
  const n = serie.length;
  if (n < 4) return { valor: 0, conocido: false };
  if (estacional) {
    // Con estacionalidad (los aires se venden en verano) se compara con el mismo trimestre del año anterior.
    if (n >= 15) {
      const ahora = serie.slice(-3).reduce((s, x) => s + x, 0);
      const antes = serie.slice(-15, -12).reduce((s, x) => s + x, 0);
      if (antes <= 0) return { valor: ahora > 0 ? 3 : 0, conocido: true };
      return { valor: limitar(ahora / antes - 1, -0.95, 5), conocido: true };
    }
    if (n < 6) return { valor: 0, conocido: false };
    const ahora = serie.slice(-3).reduce((s, x) => s + x, 0);
    const antes = serie.slice(-6, -3).reduce((s, x) => s + x, 0);
    if (antes <= 0) return { valor: ahora > 0 ? 2 : 0, conocido: true };
    return { valor: limitar(Math.pow(ahora / antes, 2) - 1, -0.9, 3), conocido: true };
  }
  const k = Math.min(6, n - 1);
  const ahora = serie[n - 1];
  const antes = serie[n - 1 - k];
  if (ahora <= 0) return { valor: antes > 0 ? -0.95 : 0, conocido: antes > 0 };
  if (antes <= ahora * 0.02) return { valor: 6, conocido: true };
  const mensual = Math.pow(ahora / antes, 1 / k) - 1;
  return { valor: limitar(Math.pow(1 + mensual, 12) - 1, -0.95, 6), conocido: true };
}

export function metricasInversor(p: EstadoPartida, e: Empresa): MetricasInversor {
  const fam = familiaDe(e);
  const h = e.historial;
  const ult = h.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const anualizar = ult.length > 0 ? 12 / ult.length : 0;
  const ind = fam.indicadores(p, e);
  const vars = fam.variables(p, e);
  const caja = mesesDeCaja(e);
  let crec: { valor: number; conocido: boolean };
  let ventasUSD: number;
  let arrUSD = 0;
  let nrr = 0;
  let clientes = 0;
  let multiploQuema = 0;
  if (esRecurrente(e)) {
    arrUSD = ind.arrUSD ?? 0;
    // Quema: lo que salió de la caja por operar e invertir (sin contar lo que pusieron los socios).
    const quemaUSD = -ult.reduce((s, c) => s + aUSD(p, e.pais, c.flujo.operativo + c.flujo.inversion), 0) * anualizar;
    const arrAntes = h.length > ult.length ? (h[h.length - ult.length - 1].indicadores.arrUSD ?? 0) : 0;
    const nuevoArr = (arrUSD - arrAntes) * anualizar;
    multiploQuema = quemaUSD <= 0 ? 0 : nuevoArr <= 0 ? 9 : Math.min(9, quemaUSD / nuevoArr);
    crec = crecimientoDeSerie([...h.map((x) => x.indicadores.arrUSD ?? 0)], false);
    ventasUSD = aUSD(p, e.pais, er.ventas) * anualizar;
    nrr = fam.metricas(p, e).find((m) => m.id === 'nrr')?.valor ?? 0;
    clientes = ind.clientes ?? 0;
  } else {
    const clave = e.familia === 'hogar' ? 'ingresoUSD' : 'ventasUSD';
    const serie = h.map((x) => x.indicadores[clave] ?? 0);
    crec = crecimientoDeSerie(serie, e.rubro === 'climatizacion');
    ventasUSD = serie.slice(-12).reduce((s, x) => s + x, 0) * (serie.length > 0 ? 12 / Math.min(12, serie.length) : 0);
    clientes = e.rubro === 'alarmas' ? (ind.abonados ?? 0) : e.rubro === 'comidaRapida' ? (ind.pedidos ?? 0) / 20 : e.rubro === 'supermercado' ? (ind.compras ?? 0) / 12 : e.rubro === 'ropa' ? (ind.prendas ?? 0) / 4 : e.familia === 'hogar' ? (ind.contratos ?? 0) + (ind.trabajos ?? 0) : e.familia === 'gastronomia' ? (ind.cubiertos ?? 0) / 30 : (ind.clientes ?? 0);
  }
  const margen = er.ventas > 0 ? er.ebitda / er.ventas : 0;
  return {
    productoLanzado: e.familia === 'software' ? (vars.lanzado ?? 0) > 0 : e.primeraVenta != null,
    arrUSD,
    crecimiento: crec.valor,
    crecimientoConocido: crec.conocido,
    ventasUSD,
    ebitdaUSD: ventasUSD * margen,
    margenEbitda: margen,
    nrr,
    multiploQuema,
    mesesCaja: Number.isFinite(caja.meses) ? caja.meses : 99,
    meses: h.length,
    clientes,
    enMora: e.mora.vencido > 0,
    madurez: e.familia === 'biotec' ? (ind.etapaMax ?? 0) : 0,
    pipelineUSD: e.familia === 'biotec' ? (ind.pipelineUSD ?? 0) : 0,
    candidatos: e.familia === 'biotec' ? (ind.candidatos ?? 0) : 0,
    reputacion: e.familia === 'biotec' ? (ind.reputacion ?? 0) : 0,
  };
}

/** Lo que mostrás en la presentación. Maquillar mejora la primera impresión, pero la due diligence revisa. */
export function numerosMostrados(m: MetricasInversor, presentacion: ProcesoRonda['presentacion']): MetricasInversor {
  if (presentacion === 'honesta') return { ...m };
  if (presentacion === 'optimista') {
    // Proyectar el mes en curso y contar contratos firmados que todavía no facturan (en biotecnología: suponer el mejor escenario del ensayo).
    return { ...m, arrUSD: m.arrUSD * 1.08, crecimiento: m.crecimiento > 0 ? m.crecimiento * 1.25 : m.crecimiento, ventasUSD: m.ventasUSD * 1.05, pipelineUSD: m.pipelineUSD * 1.15 };
  }
  // Maquillar: contar clientes en prueba como pagos, esconder cancelaciones, correr gastos de mes.
  return {
    ...m,
    arrUSD: m.arrUSD * 1.35,
    crecimiento: m.crecimiento > 0 ? m.crecimiento * 1.6 : 0.3,
    ventasUSD: m.ventasUSD * 1.3,
    ebitdaUSD: m.ebitdaUSD + Math.abs(m.ventasUSD) * 0.08,
    margenEbitda: m.margenEbitda + 0.08,
    nrr: m.nrr > 0 ? m.nrr + 0.12 : 0,
    multiploQuema: m.multiploQuema * 0.7,
    // Biotecnología: mostrar solo los pacientes a los que les fue bien y un mercado inflado.
    pipelineUSD: m.pipelineUSD * 1.45,
  };
}

/** El equipo: tus habilidades, tu experiencia en el rubro, tu reputación y los directores que sumaste. */
export function puntajeEquipo(p: EstadoPartida, e: Empresa): { valor: number; pasos: string[] } {
  const f = p.fundador;
  const h = f.habilidades;
  const pesos: Record<string, number> =
    e.familia === 'software'
      ? { tecnica: 0.3, ventas: 0.25, gestion: 0.2, liderazgo: 0.15, finanzas: 0.1 }
      : e.familia === 'biotec'
        ? { tecnica: 0.45, gestion: 0.2, finanzas: 0.15, liderazgo: 0.1, ventas: 0.1 }
        : { gestion: 0.3, ventas: 0.25, tecnica: 0.15, liderazgo: 0.15, finanzas: 0.15 };
  let base = 0;
  for (const [k, w] of Object.entries(pesos)) base += (w * h[k as keyof typeof h]) / 100;
  const conoc = f.conocimiento[e.familia] / 100;
  const rep = f.reputacion / 100;
  const ejecutivos = Math.min(0.15, e.equipo.ejecutivos.length * 0.05);
  const quiebras = Math.min(0.15, f.quiebras * 0.05);
  const valor = limitar(0.5 * base + 0.2 * conoc + 0.2 * rep + ejecutivos - quiebras + 0.05, 0, 1);
  const pasos = [
    `Tus habilidades, pesadas por lo que importa en el rubro: ${formatoNumero(base * 100, 0)}/100 (la mitad del puntaje).`,
    `Experiencia en el rubro: ${formatoNumero(f.conocimiento[e.familia], 0)}/100. Reputación: ${formatoNumero(f.reputacion, 0)}/100.`,
  ];
  if (ejecutivos > 0) pasos.push(`+${formatoNumero(ejecutivos * 100, 0)} por ${e.equipo.ejecutivos.length} ejecutivos en el equipo.`);
  if (quiebras > 0) pasos.push(`−${formatoNumero(quiebras * 100, 0)} por empresas que quebraron antes.`);
  pasos.push(`Puntaje del equipo: ${formatoNumero(valor * 100, 0)}/100.`);
  return { valor, pasos };
}

export interface ComponentePuntaje {
  id: string;
  nombre: string;
  valor: number;
  peso: number;
  texto: string;
  /** Lo que dice un inversor que pasa por esto. */
  motivo: string;
}

export interface EvaluacionEtapa {
  etapa: EtapaRonda;
  nombre: string;
  /** La etapa tiene sentido para tu rubro. */
  disponible: boolean;
  cumple: boolean;
  faltan: string[];
  puntaje: number;
  componentes: ComponentePuntaje[];
  montoMin: Centavos;
  montoMax: Centavos;
  montoSugerido: Centavos;
  /** Valuación antes de la plata orientativa (la que proponen los inversores sale de acá). */
  preMoney: Centavos;
  pasos: string[];
}

/** Cómo está tu empresa para una etapa: mínimos, puntaje y valuación orientativa. */
export function evaluarEtapa(p: EstadoPartida, e: Empresa, etapa: EtapaRonda, m: MetricasInversor = metricasInversor(p, e)): EvaluacionEtapa {
  const d = ETAPAS[etapa];
  const aj = ajustePais(e);
  const moneda = monedaDe(e.pais);
  const exig = (x: number) => usdHoy(p, x * aj.exigencias);
  const eq = puntajeEquipo(p, e);
  const comp: ComponentePuntaje[] = [];
  const faltan: string[] = [];
  const biotec = e.familia === 'biotec' ? d.biotec : undefined;
  // En biotecnología no se pide vender: se pide que la ciencia haya avanzado.
  const min = e.familia === 'biotec' ? {} : d.minimos;
  const add = (id: string, nombre: string, valor: number, peso: number, texto: string, motivo: string) => comp.push({ id, nombre, valor: limitar(valor, 0, 1), peso, texto, motivo });

  if (min.productoLanzado && !m.productoLanzado) faltan.push(e.familia === 'software' ? 'Tener el producto lanzado y clientes usándolo.' : 'Estar vendiendo.');
  if (min.arrUSD && m.arrUSD < exig(min.arrUSD)) faltan.push(`Ingresos recurrentes anuales (ARR) de al menos ${usd(exig(min.arrUSD))} (hoy: ${usd(m.arrUSD)}).`);
  if (min.crecimiento) {
    if (!m.crecimientoConocido) faltan.push('Al menos seis meses de números para mostrar cuánto crecés.');
    else if (m.crecimiento < min.crecimiento) faltan.push(`Crecer al menos ${formatoPorcentaje(min.crecimiento, 0)} por año (hoy: ${formatoPorcentaje(m.crecimiento, 0)}).`);
  }
  if (min.ventasUSD && m.ventasUSD < exig(min.ventasUSD)) faltan.push(`Ventas anuales de al menos ${usd(exig(min.ventasUSD))} (hoy: ${usd(m.ventasUSD)}).`);
  if (min.ebitdaUSD && m.ebitdaUSD < exig(min.ebitdaUSD)) faltan.push(`EBITDA anual de al menos ${usd(exig(min.ebitdaUSD))} (hoy: ${usd(m.ebitdaUSD)}).`);
  if (min.margenEbitda && m.margenEbitda < min.margenEbitda) faltan.push(`Margen EBITDA de al menos ${formatoPorcentaje(min.margenEbitda, 0)} (hoy: ${formatoPorcentaje(m.margenEbitda, 0)}).`);

  if (biotec && m.madurez < biotec.madurez) faltan.push(`Tener un candidato que haya llegado al menos a: ${etapaParaMadurez(e, biotec.madurez)}.`);

  const crecTxt = m.crecimientoConocido ? formatoPorcentaje(m.crecimiento, 0) : 'sin datos';
  const nivelCrec = (minimo: number) => (m.crecimientoConocido ? limitar(0.5 + 0.5 * Math.log2(Math.max(0.01, 1 + m.crecimiento) / (1 + minimo)), 0, 1) : 0.3);
  const equipoMotivo = 'Todavía no los convence el equipo: quieren ver más experiencia en el rubro o alguien fuerte al lado tuyo.';
  if (biotec) {
    const temprana = d.orden <= 2;
    const ref = exig(biotec.pipelineUSD);
    const masAvanzado = etapaParaMadurez(e, Math.max(m.madurez, 0));
    add(
      'ciencia',
      'Etapa de la ciencia',
      0.5 + (m.madurez - biotec.madurez) * 3,
      0.3,
      `Tu candidato más avanzado está en: ${m.madurez >= 1 ? 'el mercado' : masAvanzado} (para una ${d.nombre} se espera al menos: ${etapaParaMadurez(e, biotec.madurez)}).`,
      'Les parece temprano: quieren ver un candidato más avanzado antes de poner esta plata.',
    );
    add('pipeline', 'Valor esperado', nivel(m.pipelineUSD, ref), temprana ? 0.2 : 0.35, `Lo que valen tus candidatos, pesado por las chances de llegar: ${usd(m.pipelineUSD)} (lo típico en esta etapa: ${usd(ref)}).`, 'Les parece que lo que tenés vale poco para el tamaño de la ronda: el mercado es chico o las chances, bajas.');
    add('cartera', 'Cartera', nivel(m.candidatos, 3), 0.1, `${formatoNumero(m.candidatos, 0)} candidatos en curso.`, 'Todo depende de un solo candidato: si falla un ensayo, no queda nada.');
    add('resultados', 'Resultados', m.reputacion / 100, 0.1, `Reputación científica: ${formatoNumero(m.reputacion, 0)}/100 (sube con ensayos que salen bien y publicaciones).`, 'Todavía no tienen resultados tuyos para mirar.');
    add('equipo', 'Equipo', limitar(eq.valor + (temprana ? 0 : Math.min(0.2, e.equipo.ejecutivos.length * 0.06)), 0, 1), temprana ? 0.3 : 0.15, `Equipo: ${formatoNumero(eq.valor * 100, 0)}/100${temprana ? '' : ` y ${e.equipo.ejecutivos.length} ejecutivos`}.`, temprana ? equipoMotivo : 'Quieren un equipo directivo armado: alguien que haya llevado ensayos y hablado con la agencia.');
  } else
  switch (etapa) {
    case 'preseed': {
      add('equipo', 'Equipo', eq.valor, 0.6, `Equipo: ${formatoNumero(eq.valor * 100, 0)}/100.`, equipoMotivo);
      add('producto', 'Producto', m.productoLanzado ? 0.85 : 0.35, 0.25, m.productoLanzado ? 'El producto ya está lanzado.' : 'El producto todavía no está lanzado.', 'Quieren ver el producto funcionando antes de poner plata.');
      add('usuarios', 'Primeros usuarios', nivel(m.clientes, 20), 0.15, `${formatoNumero(m.clientes, 0)} clientes.`, 'Quieren ver los primeros usuarios.');
      break;
    }
    case 'seed': {
      add('equipo', 'Equipo', eq.valor, 0.35, `Equipo: ${formatoNumero(eq.valor * 100, 0)}/100.`, equipoMotivo);
      add('arr', 'Ingresos recurrentes', nivel(m.arrUSD, exig(150_000)), 0.35, `ARR: ${usd(m.arrUSD)} (lo esperable para una seed: unos ${usd(exig(150_000))}).`, 'Todavía hay pocos clientes que paguen: quieren ver más demanda.');
      add('crecimiento', 'Crecimiento', nivelCrec(2), 0.3, `Crecimiento anual: ${crecTxt} (en esta etapa se espera que los ingresos se tripliquen).`, 'Crece despacio para una empresa que recién empieza.');
      break;
    }
    case 'serieA':
    case 'serieB':
    case 'serieC':
    case 'serieD': {
      const arrMin = exig(min.arrUSD ?? 1);
      add('arr', 'Ingresos recurrentes', nivel(m.arrUSD, arrMin), 0.4, `ARR: ${usd(m.arrUSD)} (mínimo esperable: ${usd(arrMin)}).`, `Los ingresos recurrentes son chicos para una ${d.nombre}.`);
      add('crecimiento', 'Crecimiento', nivelCrec(min.crecimiento ?? 0.5), 0.4, `Crecimiento anual: ${crecTxt} (se espera ${formatoPorcentaje(min.crecimiento ?? 0.5, 0)} o más).`, `Les parece poco el crecimiento para una ${d.nombre} (${crecTxt} por año).`);
      add('retencion', 'Retención', m.nrr > 0 ? limitar(0.5 + (m.nrr - 1) * 2.5, 0, 1) : 0.35, 0.1, m.nrr > 0 ? `Retención neta de ingresos: ${formatoPorcentaje(m.nrr, 0)}.` : 'Sin datos de retención todavía.', 'Les preocupa cuántos clientes se van: la retención es baja.');
      add('equipo', 'Equipo', limitar(eq.valor + Math.min(0.2, e.equipo.ejecutivos.length * 0.06), 0, 1), 0.1, `Equipo: ${formatoNumero(eq.valor * 100, 0)}/100 y ${e.equipo.ejecutivos.length} ejecutivos.`, 'Quieren ver un equipo directivo más armado (directores de cada área).');
      // Eficiencia: cuánta plata quemás por cada dólar nuevo de ingresos recurrentes. Cuanto más
      // avanzada la ronda, menos se tolera (y más pesa).
      const tolera = d.quemaTolerada ?? 3;
      const efic = m.multiploQuema <= 0 ? 1 : limitar(0.5 + 0.5 * Math.log2(tolera / Math.max(0.05, m.multiploQuema)), 0, 1);
      add(
        'eficiencia',
        'Eficiencia',
        efic,
        0.05 + 0.05 * d.orden - 0.1,
        m.multiploQuema <= 0 ? 'No estás quemando plata.' : `Quemás ${formatoNumero(m.multiploQuema, 1)} dólares por cada dólar nuevo de ingresos recurrentes (en una ${d.nombre} se tolera hasta ${formatoNumero(tolera, 1)}).`,
        `Queman mucha plata para lo que crecen: ${formatoNumero(m.multiploQuema, 1)} dólares por cada dólar nuevo de ingresos recurrentes.`,
      );
      break;
    }
    case 'angeles': {
      add('equipo', 'Equipo', eq.valor, 0.4, `Equipo: ${formatoNumero(eq.valor * 100, 0)}/100.`, equipoMotivo);
      add('ventas', 'Ventas', nivel(m.ventasUSD, exig(150_000)), 0.3, `Ventas anuales: ${usd(m.ventasUSD)}.`, 'Vende poco todavía: quieren ver que el negocio camina.');
      add('margen', 'Margen', m.ventasUSD > 0 ? limitar(0.5 + (m.margenEbitda - 0.08) * 4, 0, 1) : 0.3, 0.3, `Margen EBITDA: ${formatoPorcentaje(m.margenEbitda, 0)}.`, 'No les cierran los márgenes: gana poco por cada peso que vende.');
      break;
    }
    case 'privada':
    case 'crecimiento': {
      const vMin = exig(min.ventasUSD ?? 1);
      const eMin = exig(min.ebitdaUSD ?? 1);
      add('ventas', 'Ventas', nivel(m.ventasUSD, vMin), 0.25, `Ventas anuales: ${usd(m.ventasUSD)} (mínimo: ${usd(vMin)}).`, `Es chica para una ${d.nombre.toLowerCase()}.`);
      add('ebitda', 'EBITDA', nivel(m.ebitdaUSD, eMin), 0.35, `EBITDA anual: ${usd(m.ebitdaUSD)} (mínimo: ${usd(eMin)}).`, 'Gana poca plata para el tamaño de la inversión.');
      add('margen', 'Margen', limitar(0.5 + (m.margenEbitda - (min.margenEbitda ?? 0.08)) * 4, 0, 1), etapa === 'crecimiento' ? 0.2 : 0.15, `Margen EBITDA: ${formatoPorcentaje(m.margenEbitda, 0)}.`, 'Los márgenes no se sostienen.');
      add('crecimiento', 'Crecimiento', nivelCrec(0.15), etapa === 'crecimiento' ? 0.2 : 0.25, `Crecimiento anual: ${crecTxt}.`, 'No ven un plan creíble para crecer: las ventas están quietas.');
      break;
    }
  }
  let puntaje = comp.reduce((s, c) => s + c.valor * c.peso, 0) / Math.max(0.0001, comp.reduce((s, c) => s + c.peso, 0));
  const pasos = [`Qué miran en una ${d.nombre}: ${biotec?.queMiran ?? d.queMiran}`, ...comp.map((c) => `${c.texto} → ${formatoNumero(c.valor * 100, 0)}/100 (pesa ${formatoPorcentaje(c.peso, 0)}).`)];
  pasos.push(`Puntaje por tus números: ${formatoNumero(puntaje * 100, 0)}/100.`);
  if (m.mesesCaja < 3) {
    puntaje -= 0.08;
    pasos.push('−8 porque quedan menos de 3 meses de caja: negociás desde la necesidad.');
  }
  if (m.enMora) {
    puntaje -= 0.15;
    pasos.push('−15 por pagos atrasados.');
  }
  const fallida = p.semana - e.financiamiento.rondaFallida;
  if (fallida >= 0 && fallida < MEMORIA_FALLIDA) {
    puntaje -= 0.1;
    pasos.push('−10 porque hace poco intentaste levantar y no salió: los fondos se enteran.');
  }
  const cumple = faltan.length === 0;
  if (!cumple) {
    puntaje *= 0.6;
    pasos.push('No llegás a los mínimos de la etapa: el puntaje se multiplica por 0,6 (la mayoría va a pasar).');
  }
  puntaje = limitar(puntaje, 0, 1);

  // Montos y valuación.
  const [mMin, mMax] = d.montoUSD;
  const [fMin, fMax] = d.fraccion;
  const montoMin = deUSD(p, e.pais, mMin * aj.montos);
  const montoMax = deUSD(p, e.pais, mMax * aj.montos);
  const montoSugerido = redondear(montoMin * Math.pow(montoMax / montoMin, puntaje));
  const preBajo = mMin * ((1 - fMax) / fMax);
  const preAlto = mMax * ((1 - fMin) / fMin);
  const humor = humorPara(p, e);
  let preMoney: Centavos;
  const fundamental = familiaDe(e).valuar(p, e).valor;
  if (esRecurrente(e)) {
    const norma = preBajo * Math.pow(preAlto / preBajo, puntaje);
    preMoney = deUSD(p, e.pais, norma * aj.valuacion * humor);
    pasos.push(
      `Las ${d.nombre} se hacen a valuaciones (antes de la plata) de ${usd(usdHoy(p, preBajo))} a ${usd(usdHoy(p, preAlto))}; con tu puntaje te toca alrededor de ${usd(usdHoy(p, norma))}.`,
    );
    if (aj.valuacion !== 1) pasos.push(`× ${formatoNumero(aj.valuacion, 2)} por el país (riesgo y mercado más chico).`);
    pasos.push(`× ${formatoNumero(humor, 2)} por el humor de los inversores (euforia > 1, sequía < 1).`);
    // En las rondas tardías se paga por los números (un múltiplo de los ingresos recurrentes), no por la etapa.
    const w = d.pesoNumeros ?? 0;
    if (w > 0 && fundamental > 0) {
      const porEtapa = preMoney;
      preMoney = redondear(Math.exp((1 - w) * Math.log(porEtapa) + w * Math.log(fundamental)));
      pasos.push(
        `En una ${d.nombre} pesan sobre todo tus números: ${formatoPorcentaje(w, 0)} lo que vale la empresa por sus métricas (${formatoMoneda(fundamental, moneda)}) y ${formatoPorcentaje(1 - w, 0)} lo típico de la etapa (${formatoMoneda(porEtapa, moneda)}) → ${formatoMoneda(preMoney, moneda)}.`,
      );
    }
    if (fundamental * 0.9 > preMoney) {
      preMoney = redondear(fundamental * 0.9);
      pasos.push(`Pero tus números ya valen más: se toma el 90% de la valuación por métricas (${formatoMoneda(fundamental, moneda)}).`);
    }
  } else {
    const piso = deUSD(p, e.pais, preBajo * aj.valuacion * 0.5);
    const techo = deUSD(p, e.pais, preAlto * aj.valuacion);
    // Biotecnología: los fondos pagan una parte de lo que valen los candidatos (necesitan ganar mucho con los
    // que salen bien para cubrir los que fallan); cuanto más avanzada la ronda, más se acerca a ese valor.
    const parteBio = e.familia === 'biotec' ? limitar(0.35 + 0.1 * d.orden, 0.4, 0.95) : 1;
    const porNumeros = fundamental * parteBio * (0.8 + 0.5 * puntaje) * humor;
    preMoney = redondear(limitar(porNumeros, piso, techo));
    pasos.push(`Lo que vale el negocio por sus números: ${formatoMoneda(fundamental, moneda)}.`);
    if (parteBio < 1) pasos.push(`× ${formatoNumero(parteBio, 2)}: en una ${d.nombre} los fondos de biotecnología pagan esa parte de lo que valen tus candidatos, porque con los que salen bien tienen que cubrir los muchos que fallan.`);
    pasos.push(`× ${formatoNumero(0.8 + 0.5 * puntaje, 2)} por tu puntaje y × ${formatoNumero(humor, 2)} por el humor de los inversores.`);
    if (porNumeros < piso) pasos.push(`Como mínimo, lo que se paga por un negocio de esta etapa: ${formatoMoneda(piso, moneda)}.`);
    if (porNumeros > techo) pasos.push(`Como máximo, lo que se paga en esta etapa: ${formatoMoneda(techo, moneda)}.`);
  }
  pasos.push(`Valuación orientativa antes de la plata: ${formatoMoneda(preMoney, moneda)}. Monto típico: ${formatoMoneda(montoMin, moneda)} a ${formatoMoneda(montoMax, moneda)}.`);
  return {
    etapa,
    nombre: d.nombre,
    disponible: d.familias.includes(e.familia),
    cumple,
    faltan,
    puntaje,
    componentes: comp,
    montoMin,
    montoMax,
    montoSugerido,
    preMoney,
    pasos: [...pasos, ...eq.pasos.map((x) => `Equipo: ${x}`)],
  };
}

function etapasBiotecMasLargas(e: Empresa): { nombre: string }[] {
  return e.familia === 'biotec' ? datosBiotec(e).etapas : [];
}

/** El nombre de la etapa de los candidatos que corresponde a un grado de avance (0 a 1). */
export function etapaParaMadurez(e: Empresa, madurez: number): string {
  const et = etapasBiotecMasLargas(e);
  if (madurez >= 1 || et.length === 0) return 'en el mercado';
  const i = Math.min(et.length - 1, Math.ceil(madurez * et.length - 1e-9));
  return et[i].nombre;
}

/** Etapas que tienen sentido para el rubro, en orden. */
export function etapasDe(e: Empresa): DatosEtapa[] {
  return Object.values(ETAPAS)
    .filter((d) => d.familias.includes(e.familia))
    .sort((a, b) => a.orden - b.orden);
}

// ---------------- Inversores: encaje y acceso ----------------

export interface EncajeInversor {
  inversor: DatosInversor;
  encaja: boolean;
  motivo: string;
  accesible: boolean;
  recomendado: boolean;
  nota: string;
  /** Qué tan bien encaja (para ordenar): especialista, mismo país, cheque justo. */
  afinidad: number;
  yaEsSocio: boolean;
}

function recomendacion(p: EstadoPartida, e: Empresa, inv: DatosInversor): string | null {
  const fin = e.financiamiento;
  for (const a of fin.accionistas) {
    if (!a.inversorId || a.acciones <= 0) continue;
    const socio = datosInversor(a.inversorId);
    if (socio && socio.id !== inv.id && socio.personalidad.ayuda >= 0.6) return `${socio.nombre}, que ya invirtió en tu empresa, te presenta.`;
  }
  if (fin.impulsoHasta >= p.semana) return 'Llegás recomendado por tu aceleradora.';
  if (p.fundador.contactos.inversores >= 60 && inv.sede === p.fundador.pais) return 'Te conocen por tu red de contactos.';
  return null;
}

export function encajeInversor(p: EstadoPartida, e: Empresa, inv: DatosInversor, etapa: EtapaRonda, monto: Centavos, puntaje: number): EncajeInversor {
  const fin = e.financiamiento;
  const yaEsSocio = fin.accionistas.some((a) => a.inversorId === inv.id && a.acciones > 0) || fin.convertibles.some((c) => c.inversorId === inv.id);
  const r: EncajeInversor = { inversor: inv, encaja: true, motivo: '', accesible: true, recomendado: false, nota: '', afinidad: 0.5, yaEsSocio };
  const no = (motivo: string) => ({ ...r, encaja: false, accesible: false, motivo });
  if (inv.tipo === 'crowdfunding') return no('Es una plataforma de crowdfunding: se usa con una campaña, no en una ronda.');
  if (inv.tipo === 'deudaVenture') return no('Presta plata: no compra acciones.');
  if (!inv.paises.includes(e.pais)) return no(`No invierte en ${PAISES[e.pais].nombre}.`);
  if (!invierteEnRubro(inv, e)) return no('No invierte en tu rubro.');
  if (!inv.etapas.includes(etapa)) return no(`No hace ${ETAPAS[etapa].nombre}.`);
  if (inv.sede !== e.pais && inv.pideSociedadApta && !e.delaware) return no(`Invierte en ${PAISES[e.pais].nombre} solo a través de una sociedad en Delaware (EE. UU.).`);
  const soc = PAISES[e.pais].sociedades.find((s) => s.id === e.sociedad);
  if (inv.pideSociedadApta && soc && !soc.aptaFondos && !e.delaware) return no(`Pide una sociedad apta para fondos (${PAISES[e.pais].sociedades.filter((s) => s.aptaFondos).map((s) => s.id.toUpperCase()).join(' o ')}); hoy la tuya es ${soc.id.toUpperCase()}.`);
  const montoUSD = aUSD(p, e.pais, monto);
  const [cMin, cMax] = inv.chequeUSD.map((x) => usdHoy(p, x));
  if (montoUSD < cMin * 0.5) return no(`La ronda es chica para su fondo: invierte desde ${usd(cMin)}.`);
  if (montoUSD > cMax * 3) return no(`La ronda es grande para su fondo: sus cheques llegan a ${usd(cMax)}.`);
  const h = fin.historialInversores[inv.id];
  if (h && h.resultado !== 'invirtio' && p.semana - h.semana < MEMORIA_INVERSOR) {
    return no(`${h.resultado === 'paso' ? 'Te dijo que no' : h.resultado === 'retiro' ? 'Se retiró de tu ronda' : 'Rechazaste su oferta'} hace poco; vuelve a mirar en ${Math.ceil((MEMORIA_INVERSOR - (p.semana - h.semana)) / 4.33)} meses.`);
  }
  const rec = recomendacion(p, e, inv);
  r.recomendado = rec != null;
  const topAcel = fin.impulsoHasta >= p.semana && fin.postulaciones.some((x) => x.estado !== 'rechazado' && x.estado !== 'esperando' && x.programaId === 'acel-us-foundry');
  if (inv.nivel === 3) {
    r.accesible = (r.recomendado && (rec?.includes('ya invirtió') || topAcel || p.fundador.contactos.inversores >= 60)) || puntaje >= 0.75 || yaEsSocio;
    r.nota = r.accesible ? (puntaje >= 0.75 ? 'Tus números abren la puerta.' : (rec ?? 'Ya es socio.')) : 'Es de los mejores fondos: solo atiende a quien llega recomendado o con números excelentes.';
  } else {
    r.nota = rec ?? (inv.nivel === 2 ? 'Llegás sin recomendación: cuesta un poco más que te presten atención.' : 'Atiende a cualquiera que tenga un buen negocio.');
  }
  // Afinidad: especialista en el rubro, mismo país, el cheque cae en su rango.
  let af = 0.5;
  if (inv.familias.length === 1) af += 0.1;
  if (inv.sede === e.pais) af += 0.08;
  if (montoUSD >= cMin && montoUSD <= cMax * 1.5) af += 0.12;
  if (r.recomendado) af += 0.1;
  if (yaEsSocio) af += 0.08;
  af += (inv.nivel - 2) * 0.04;
  r.afinidad = limitar(af, 0, 1);
  return r;
}

/** Inversores para una ronda, los que encajan primero. */
export function inversoresPara(p: EstadoPartida, e: Empresa, etapa: EtapaRonda, monto: Centavos): EncajeInversor[] {
  const ev = evaluarEtapa(p, e, etapa);
  return INVERSORES.map((inv) => encajeInversor(p, e, inv, etapa, monto, ev.puntaje)).sort(
    (a, b) => Number(b.encaja) - Number(a.encaja) || Number(b.accesible) - Number(a.accesible) || b.afinidad - a.afinidad,
  );
}

// ---------------- Iniciar la ronda ----------------

export interface PedidoRonda {
  etapa: EtapaRonda;
  instrumento: Instrumento;
  monto: Centavos;
  presentacion: ProcesoRonda['presentacion'];
  /** A quiénes contactás (si va vacío, los que mejor encajan). */
  inversores?: string[];
}

export interface Resultado {
  ok: boolean;
  mensaje: string;
  pasos?: string[];
}

function rondaAbierta(e: Empresa): boolean {
  const fin = e.financiamiento;
  return fin.proceso != null || fin.termSheets.some((t) => t.estado === 'ofrecido' || t.estado === 'diligencia');
}

export function iniciarRonda(p: EstadoPartida, e: Empresa, pedido: PedidoRonda): Resultado {
  const fin = e.financiamiento;
  const moneda = monedaDe(e.pais);
  const d = ETAPAS[pedido.etapa];
  if (!d) return { ok: false, mensaje: 'Etapa desconocida.' };
  if (!d.familias.includes(e.familia)) return { ok: false, mensaje: `Una ${d.nombre} no tiene sentido para tu rubro.` };
  if (rondaAbierta(e)) return { ok: false, mensaje: 'Ya tenés una ronda en marcha: terminala o cancelala antes de empezar otra.' };
  if (fin.campania) return { ok: false, mensaje: 'Tenés una campaña de crowdfunding en curso.' };
  if (!d.instrumentos.includes(pedido.instrumento)) return { ok: false, mensaje: `En una ${d.nombre} se usa ${d.instrumentos.map((i) => (i === 'acciones' ? 'acciones con precio' : i === 'safe' ? 'SAFE' : 'nota convertible')).join(' o ')}.` };
  if (!['honesta', 'optimista', 'maquillada'].includes(pedido.presentacion)) return { ok: false, mensaje: 'Elegí cómo presentás tus números.' };
  const real = metricasInversor(p, e);
  const mostrado = numerosMostrados(real, pedido.presentacion);
  const ev = evaluarEtapa(p, e, pedido.etapa, mostrado);
  const monto = redondear(pedido.monto);
  if (!Number.isFinite(monto) || monto < ev.montoMin * 0.5 || monto > ev.montoMax * 1.5) {
    return { ok: false, mensaje: `Para una ${d.nombre} el monto tiene que estar entre ${formatoMoneda(redondear(ev.montoMin * 0.5), moneda)} y ${formatoMoneda(redondear(ev.montoMax * 1.5), moneda)}.` };
  }
  const lista = inversoresPara(p, e, pedido.etapa, monto);
  let elegidos: string[];
  if (pedido.inversores && pedido.inversores.length > 0) {
    elegidos = [...new Set(pedido.inversores)];
    if (elegidos.length > MAX_CONTACTOS) return { ok: false, mensaje: `Como máximo podés contactar ${MAX_CONTACTOS} inversores a la vez.` };
    for (const id of elegidos) {
      const x = lista.find((y) => y.inversor.id === id);
      if (!x) return { ok: false, mensaje: 'Inversor desconocido.' };
      if (!x.encaja) return { ok: false, mensaje: `${x.inversor.nombre}: ${x.motivo}` };
    }
  } else {
    elegidos = lista.filter((x) => x.encaja && x.accesible).slice(0, 6).map((x) => x.inversor.id);
  }
  if (elegidos.length === 0) {
    // Lo que más se repite entre los que podrían invertir en tu rubro y país.
    const cercanos = lista.filter((x) => x.inversor.paises.includes(e.pais) && invierteEnRubro(x.inversor, e) && x.inversor.etapas.includes(pedido.etapa));
    const motivos = new Map<string, number>();
    for (const x of cercanos) {
      const m = x.encaja ? x.nota : x.motivo;
      motivos.set(m, (motivos.get(m) ?? 0) + 1);
    }
    const top = [...motivos.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    return { ok: false, mensaje: `No hay inversores que encajen con esta ronda.${top ? ` Lo que más se repite: ${top}` : ' Nadie hace esta etapa en tu país y tu rubro.'}` };
  }
  const az = p.azar.inversion;
  const contactos: ContactoInversor[] = elegidos.map((id) => {
    const x = lista.find((y) => y.inversor.id === id)!;
    return { inversorId: id, paso: 'primera', proxima: p.semana + enteroEntre(az, 1, 3), interes: 0, recomendado: x.recomendado, resultado: null, motivo: '', desde: p.semana };
  });
  fin.proceso = {
    etapa: pedido.etapa,
    instrumento: pedido.instrumento,
    montoObjetivo: monto,
    presentacion: pedido.presentacion,
    inicio: p.semana,
    vence: p.semana + SEMANAS_PROCESO,
    contactos,
    mostrado: aRegistro(mostrado),
    gastos: 0,
  };
  const pasos = [...ev.pasos];
  if (pedido.presentacion === 'optimista') pasos.unshift('Presentación optimista: proyectás el mes en curso y contás contratos que todavía no facturan. Mejora un poco la impresión; si la revisión lo nota, pueden bajar la oferta.');
  if (pedido.presentacion === 'maquillada') pasos.unshift('Presentación maquillada: contás clientes en prueba como pagos y escondés cancelaciones. La primera impresión es mucho mejor, pero en la due diligence casi siempre aparece: te bajan la oferta o se van, y tu reputación sufre.');
  return {
    ok: true,
    mensaje: `Empezaste a levantar una ${d.nombre} de ${formatoMoneda(monto, moneda)}. Contactaste a ${contactos.length} inversores; las primeras reuniones son en 1 a 3 semanas. Mientras levantás, rendís la mitad en la operación.`,
    pasos,
  };
}

function aRegistro(m: MetricasInversor): Record<string, number> {
  return {
    arrUSD: m.arrUSD,
    crecimiento: m.crecimiento,
    crecimientoConocido: m.crecimientoConocido ? 1 : 0,
    ventasUSD: m.ventasUSD,
    ebitdaUSD: m.ebitdaUSD,
    margenEbitda: m.margenEbitda,
    nrr: m.nrr,
    multiploQuema: m.multiploQuema,
    clientes: m.clientes,
    productoLanzado: m.productoLanzado ? 1 : 0,
    pipelineUSD: m.pipelineUSD,
  };
}

function deRegistro(r: Record<string, number>, real: MetricasInversor): MetricasInversor {
  return {
    ...real,
    arrUSD: r.arrUSD ?? real.arrUSD,
    crecimiento: r.crecimiento ?? real.crecimiento,
    crecimientoConocido: (r.crecimientoConocido ?? (real.crecimientoConocido ? 1 : 0)) > 0,
    ventasUSD: r.ventasUSD ?? real.ventasUSD,
    ebitdaUSD: r.ebitdaUSD ?? real.ebitdaUSD,
    margenEbitda: r.margenEbitda ?? real.margenEbitda,
    nrr: r.nrr ?? real.nrr,
    multiploQuema: r.multiploQuema ?? real.multiploQuema,
    clientes: r.clientes ?? real.clientes,
    productoLanzado: (r.productoLanzado ?? 0) > 0 || real.productoLanzado,
    pipelineUSD: r.pipelineUSD ?? real.pipelineUSD,
  };
}

/** Sumar un inversor a la ronda en marcha. */
export function contactarInversor(p: EstadoPartida, e: Empresa, inversorId: string): Resultado {
  const pr = e.financiamiento.proceso;
  if (!pr || pr.etapa === 'puente') return { ok: false, mensaje: 'No hay una ronda en marcha.' };
  if (pr.contactos.some((c) => c.inversorId === inversorId)) return { ok: false, mensaje: 'Ya lo contactaste en esta ronda.' };
  if (pr.contactos.length >= MAX_CONTACTOS) return { ok: false, mensaje: `Ya contactaste ${MAX_CONTACTOS} inversores en esta ronda.` };
  const inv = datosInversor(inversorId);
  if (!inv) return { ok: false, mensaje: 'Inversor desconocido.' };
  const ev = evaluarEtapa(p, e, pr.etapa, deRegistro(pr.mostrado, metricasInversor(p, e)));
  const x = encajeInversor(p, e, inv, pr.etapa, pr.montoObjetivo, ev.puntaje);
  if (!x.encaja) return { ok: false, mensaje: `${inv.nombre}: ${x.motivo}` };
  pr.contactos.push({ inversorId, paso: 'primera', proxima: p.semana + enteroEntre(p.azar.inversion, 1, 3), interes: 0, recomendado: x.recomendado, resultado: null, motivo: '', desde: p.semana });
  return { ok: true, mensaje: `Le escribiste a ${inv.nombre}.` };
}

export function cancelarRonda(p: EstadoPartida, e: Empresa): Resultado {
  const fin = e.financiamiento;
  if (!rondaAbierta(e)) return { ok: false, mensaje: 'No hay una ronda en marcha.' };
  let enDiligencia = false;
  for (const t of fin.termSheets) {
    if (t.estado === 'ofrecido') marcarRechazo(p, e, t);
    if (t.estado === 'diligencia') {
      t.estado = 'rechazado';
      enDiligencia = true;
      fin.historialInversores[t.inversorId] = { semana: p.semana, resultado: 'rechazaste', motivo: 'Te bajaste en plena due diligence.' };
    }
  }
  fin.proceso = null;
  // Cancelar a tiempo cuesta menos que fracasar: el mercado lo recuerda la mitad del tiempo.
  fin.rondaFallida = p.semana - Math.round(MEMORIA_FALLIDA / 2);
  if (enDiligencia) p.fundador.reputacion = limitar(p.fundador.reputacion - 3, 0, 100);
  return { ok: true, mensaje: enDiligencia ? 'Cancelaste la ronda en plena due diligence: el fondo no lo va a olvidar y tu reputación baja un poco.' : 'Cancelaste la ronda.' };
}

function marcarRechazo(p: EstadoPartida, e: Empresa, t: TermSheet): void {
  t.estado = 'rechazado';
  e.financiamiento.historialInversores[t.inversorId] = { semana: p.semana, resultado: 'rechazaste' };
}

// ---------------- Las reuniones, semana a semana ----------------

const UMBRAL: Record<ContactoInversor['paso'], number> = { primera: 0.36, socios: 0.46, decision: 0.54, termino: 1 };

function gastoReunion(p: EstadoPartida, e: Empresa, inv: DatosInversor): Centavos {
  const pr = e.financiamiento.proceso!;
  const monto = deUSD(p, e.pais, (inv.sede !== e.pais ? 1500 : 250) * ajustePais(e).montos);
  gastar(p, e, 'gastosGenerales', monto, 'Viajes y reuniones con inversores');
  pr.gastos += monto;
  return monto;
}

function interesDe(p: EstadoPartida, e: Empresa, c: ContactoInversor, inv: DatosInversor, puntaje: number, ruido: number): number {
  const fin = e.financiamiento;
  const pr = fin.proceso!;
  let x = puntaje;
  if (inv.familias.length === 1) x += 0.04;
  if (inv.sede === e.pais) x += 0.03;
  if (c.recomendado) x += 0.08;
  if (fin.impulsoHasta >= p.semana) x += 0.05;
  if (pr.presentacion === 'optimista') x += 0.04;
  if (pr.presentacion === 'maquillada') x += 0.08;
  x += (humorPara(p, e) - 1) * 0.25;
  x += ((p.fundador.reputacion - 50) / 100) * 0.15;
  x += inv.nivel === 3 ? -0.08 : inv.nivel === 1 ? 0.04 : 0;
  if (fin.accionistas.some((a) => a.inversorId === inv.id && a.acciones > 0)) x += 0.06; // ya es socio: conoce la empresa
  // Si otros fondos están avanzando, el resto se apura (miedo a quedarse afuera).
  const avanzados = pr.contactos.filter((o) => o !== c && (o.paso === 'decision' || o.resultado === 'termSheet')).length;
  x += Math.min(0.09, avanzados * 0.03);
  x += normal(p.azar.inversion) * ruido;
  return limitar(x, 0, 1);
}

function motivoPaso(p: EstadoPartida, e: Empresa, inv: DatosInversor, ev: EvaluacionEtapa): string {
  const az = p.azar.inversion;
  if (!ev.cumple && ev.faltan.length > 0) return `Todavía no: ${ev.faltan[0].charAt(0).toLowerCase()}${ev.faltan[0].slice(1)}`;
  if (humorPara(p, e) < 0.8 && sucede(az, 0.4)) return 'Están invirtiendo muy poco: el mercado está en sequía.';
  if (sucede(az, 0.12)) return 'Ya invirtieron en una empresa parecida a la tuya.';
  if (inv.nivel === 3 && sucede(az, 0.3)) return 'Les gustó, pero buscan empresas que puedan valer cien veces más: no ven ese tamaño todavía.';
  const peor = [...ev.componentes].sort((a, b) => a.valor - b.valor)[0];
  return peor ? peor.motivo : 'No les terminó de convencer.';
}

function semanaRonda(p: EstadoPartida, e: Empresa): Suceso[] {
  const fin = e.financiamiento;
  const pr = fin.proceso;
  if (!pr || pr.etapa === 'puente') return [];
  const s: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const real = metricasInversor(p, e);
  const visto = deRegistro(pr.mostrado, real);
  const ev = evaluarEtapa(p, e, pr.etapa, visto);
  const vencido = p.semana >= pr.vence;
  for (const c of pr.contactos) {
    if (c.resultado) continue;
    const inv = datosInversor(c.inversorId);
    if (!inv) {
      c.resultado = 'paso';
      continue;
    }
    if (vencido) {
      c.resultado = 'paso';
      c.motivo = 'La ronda se enfrió: pasaron muchas semanas sin definirse.';
      continue;
    }
    if (c.proxima > p.semana) continue;
    const enc = encajeInversor(p, e, inv, pr.etapa, pr.montoObjetivo, ev.puntaje);
    if (!enc.encaja) {
      c.resultado = 'paso';
      c.motivo = enc.motivo;
      continue;
    }
    if (c.paso === 'primera' && !enc.accesible) {
      c.resultado = 'paso';
      c.motivo = 'No te contestaron: los fondos de primer nivel solo atienden a quien llega recomendado o con números excelentes.';
      fin.historialInversores[inv.id] = { semana: p.semana, resultado: 'paso', motivo: c.motivo };
      continue;
    }
    gastoReunion(p, e, inv);
    const ruido = c.paso === 'primera' ? 0.08 : c.paso === 'socios' ? 0.05 : 0.04;
    c.interes = interesDe(p, e, c, inv, ev.puntaje, ruido);
    const umbral = UMBRAL[c.paso] + (inv.nivel === 3 ? 0.05 : 0);
    if (c.interes < umbral) {
      c.resultado = 'paso';
      c.motivo = motivoPaso(p, e, inv, ev);
      fin.historialInversores[inv.id] = { semana: p.semana, resultado: 'paso', motivo: c.motivo };
      s.push({ tipo: 'empresa', titulo: `${inv.nombre} pasa`, texto: c.motivo, frena: false });
      continue;
    }
    if (c.paso === 'primera') {
      c.paso = 'socios';
      c.proxima = p.semana + enteroEntre(p.azar.inversion, 1, 2);
      s.push({ tipo: 'empresa', titulo: `Buena primera reunión con ${inv.nombre}`, texto: 'Te piden más números y una reunión con todos sus socios.', frena: false });
    } else if (c.paso === 'socios') {
      c.paso = 'decision';
      c.proxima = p.semana + enteroEntre(p.azar.inversion, 1, 2);
      s.push({ tipo: 'empresa', titulo: `${inv.nombre} pasa a la etapa de decisión`, texto: 'Están armando una propuesta para su comité de inversión.', frena: false });
    } else {
      c.paso = 'termino';
      c.resultado = 'termSheet';
      const ts = generarTermSheet(p, e, pr, c, inv, ev);
      fin.termSheets.push(ts);
      const post = ts.preMoney + ts.monto;
      s.push({
        tipo: 'logro',
        titulo: `¡Term sheet de ${inv.nombre}!`,
        texto: `Ofrecen ${formatoMoneda(ts.monto, moneda)} a una valuación de ${formatoMoneda(ts.preMoney, moneda)} antes de la plata (${formatoMoneda(post, moneda)} después): se quedarían con el ${formatoPorcentaje(ts.monto / post, 1)}. Tenés hasta ${ts.vence - p.semana} semanas para contestar.`,
        frena: true,
        pasos: ts.pasos,
      });
    }
  }
  // ¿Terminó? Si nadie sigue en carrera y no hay ofertas abiertas, la ronda no salió.
  const enCarrera = pr.contactos.some((c) => !c.resultado);
  const ofertas = fin.termSheets.some((t) => t.estado === 'ofrecido' || t.estado === 'diligencia');
  if (!enCarrera && !ofertas) {
    fin.proceso = null;
    fin.rondaFallida = p.semana;
    const motivos = pr.contactos.filter((c) => c.motivo).map((c) => `${datosInversor(c.inversorId)?.nombre ?? c.inversorId}: ${c.motivo}`);
    s.push({
      tipo: 'alerta',
      titulo: `La ${textoEtapa(pr.etapa)} no salió`,
      texto: `Ningún inversor hizo una oferta. Gastaste ${formatoMoneda(pr.gastos, moneda)} en viajes y reuniones. Los fondos se enteran: conviene esperar unos meses y mejorar los números antes de volver a intentar.`,
      frena: true,
      pasos: motivos,
    });
  }
  return s;
}

// ---------------- El term sheet ----------------

function durezaEfectiva(p: EstadoPartida, e: Empresa, inv: DatosInversor, puntaje: number): number {
  return limitar(inv.personalidad.dureza + (0.5 - puntaje) * 0.6 + (1 - humorPara(p, e)) * 0.5, 0, 1);
}

function generarTermSheet(p: EstadoPartida, e: Empresa, pr: ProcesoRonda, c: ContactoInversor, inv: DatosInversor, ev: EvaluacionEtapa): TermSheet {
  const fin = e.financiamiento;
  const moneda = monedaDe(e.pais);
  const d = ETAPAS[pr.etapa as EtapaRonda];
  const az = p.azar.inversion;
  const pasos: string[] = [];
  const dureza = durezaEfectiva(p, e, inv, ev.puntaje);
  const competencia = fin.termSheets.filter((t) => t.estado === 'ofrecido').length;
  // Precio.
  const porInteres = 0.92 + (0.16 * (c.interes - 0.55)) / 0.45;
  const porDureza = 1 - 0.12 * (dureza - 0.5);
  const porCompetencia = 1 + Math.min(0.3, 0.08 * competencia);
  let pre = redondear(ev.preMoney * porInteres * porDureza * porCompetencia);
  pasos.push(`Valuación de referencia para tu empresa en esta etapa: ${formatoMoneda(ev.preMoney, moneda)}.`);
  pasos.push(`× ${formatoNumero(porInteres, 2)} por cuánto les gustó (interés ${formatoNumero(c.interes * 100, 0)}/100).`);
  pasos.push(`× ${formatoNumero(porDureza, 2)} por cómo negocian (dureza ${formatoNumero(dureza * 100, 0)}/100: suben si la empresa está floja o el mercado está en sequía).`);
  if (competencia > 0) pasos.push(`× ${formatoNumero(porCompetencia, 2)} porque ya tenés ${competencia} oferta${competencia > 1 ? 's' : ''} sobre la mesa: compiten por entrar.`);
  // Monto: lo que pediste, dentro de lo que la etapa y el fondo permiten.
  let monto = redondear(limitar(pr.montoObjetivo, ev.montoMin * 0.5, ev.montoMax * 1.2));
  const [fMin, fMax] = d.fraccion;
  const esFondo = TIPOS_FONDO.has(inv.tipo);
  let f = monto / (pre + monto);
  if (esFondo && f < fMin * 0.8) {
    const montoNecesario = redondear((pre * fMin) / (1 - fMin));
    if (montoNecesario <= ev.montoMax * 1.2) {
      monto = montoNecesario;
      pasos.push(`Un fondo así necesita quedarse con al menos ${formatoPorcentaje(fMin, 0)}: proponen poner más plata (${formatoMoneda(monto, moneda)}).`);
    } else {
      pre = redondear((monto * (1 - fMin)) / fMin);
      pasos.push(`Un fondo así necesita quedarse con al menos ${formatoPorcentaje(fMin, 0)}: bajan la valuación para llegar.`);
    }
  }
  f = monto / (pre + monto);
  if (f > fMax + 0.05) {
    monto = redondear((pre * fMax) / (1 - fMax));
    pasos.push(`A esa valuación no ponen tanta plata: te quedarías con muy poco. Ofrecen ${formatoMoneda(monto, moneda)} (el ${formatoPorcentaje(fMax, 0)}).`);
  }
  // Quién pone cuánto: el líder hasta su cheque; el resto, fondos que suelen acompañarlo.
  const cheque = deUSD(p, e.pais, inv.chequeUSD[1]);
  const coinversores: TermSheet['coinversores'] = [];
  let resto = monto - Math.min(monto, cheque);
  if (resto > 0) {
    const candidatos = INVERSORES.filter((x) => x.id !== inv.id && x.etapas.includes(pr.etapa as EtapaRonda) && invierteEnRubro(x, e) && x.paises.includes(e.pais) && x.tipo !== 'crowdfunding' && x.tipo !== 'deudaVenture');
    for (let i = 0; i < 2 && resto > 0 && candidatos.length > 0; i++) {
      const x = elegir(az, candidatos);
      candidatos.splice(candidatos.indexOf(x), 1);
      const pone = Math.min(resto, deUSD(p, e.pais, x.chequeUSD[1]));
      coinversores.push({ inversorId: x.id, monto: pone });
      resto -= pone;
    }
    if (resto > 0) {
      monto -= resto;
      pasos.push(`Entre ${inv.nombre} y quienes lo acompañan llegan a ${formatoMoneda(monto, moneda)}.`);
    }
    if (coinversores.length > 0) pasos.push(`Acompañan: ${coinversores.map((x) => `${datosInversor(x.inversorId)?.nombre} (${formatoMoneda(x.monto, moneda)})`).join(', ')}.`);
  }
  // Términos según la etapa y la personalidad del fondo.
  const t = d.terminos;
  const ctrl = inv.personalidad.control;
  const conPrecio = pr.instrumento === 'acciones';
  let preferencia = t.preferencia;
  if (conPrecio && preferencia > 0 && dureza > 0.85) preferencia = 2;
  else if (conPrecio && preferencia > 0 && dureza > 0.7) preferencia = 1.5;
  const participativa = conPrecio && preferencia > 0 && (t.participativa || (dureza > 0.75 && ctrl > 0.5));
  const antidilucion: TermSheet['antidilucion'] = !conPrecio || preferencia === 0 ? 'ninguna' : dureza > 0.88 ? 'total' : 'promedio';
  const asientos = conPrecio ? t.asientos + (ctrl > 0.75 && d.orden >= 3 && t.asientos > 0 ? 1 : 0) : 0;
  const tasaNota = p.mundo.paises[e.pais].tasaBase + 0.03;
  const ts: TermSheet = {
    id: nuevoId(p, 'ts'),
    inversorId: inv.id,
    etapa: pr.etapa,
    instrumento: pr.instrumento,
    monto,
    preMoney: pre,
    descuento: conPrecio ? 0 : pr.instrumento === 'nota' || dureza > 0.55 ? 0.2 : 0,
    tasaAnual: pr.instrumento === 'nota' ? tasaNota : 0,
    pool: conPrecio ? t.pool : 0,
    preferencia: conPrecio ? preferencia : 1,
    participativa,
    antidilucion,
    asientos,
    independiente: conPrecio && t.independiente,
    vetos: conPrecio && (t.vetos || ctrl > 0.7),
    proRata: esFondo || inv.tipo === 'redAngeles',
    vestingFundador: conPrecio && (t.vestingFundador || (ctrl > 0.7 && d.orden <= 3)),
    secundaria: 0,
    senior: conPrecio && fin.series.length > 0 && dureza > 0.7,
    dragAlong: conPrecio && esFondo,
    poolAntes: true,
    vence: p.semana + 2,
    estado: 'ofrecido',
    negociaciones: 0,
    finDiligencia: null,
    coinversores,
    pasos,
    presentacion: pr.presentacion,
    mostrado: { ...pr.mostrado },
    puntaje: ev.puntaje,
  };
  pasos.push(...describirTerminos(ts, e));
  return ts;
}

/** Los términos en castellano, uno por uno. */
export function describirTerminos(ts: TermSheet, e: Empresa): string[] {
  const moneda = monedaDe(e.pais);
  const post = ts.preMoney + ts.monto;
  const r: string[] = [];
  if (ts.instrumento !== 'acciones') {
    r.push(
      `${ts.instrumento === 'safe' ? 'SAFE' : 'Nota convertible'} por ${formatoMoneda(ts.monto, moneda)} con tope de valuación de ${formatoMoneda(post, moneda)} (después de la plata)${ts.descuento > 0 ? ` y ${formatoPorcentaje(ts.descuento, 0)} de descuento` : ''}${ts.instrumento === 'nota' ? `, con interés del ${formatoPorcentaje(ts.tasaAnual, 0)} anual que se suma a lo que convierte` : ''}. No tiene precio hoy: se convierte en acciones en la próxima ronda con precio.`,
    );
    if (ts.proRata) r.push('Derecho a poner su parte en la próxima ronda (pro-rata).');
    return r;
  }
  r.push(`Ponen ${formatoMoneda(ts.monto, moneda)} a ${formatoMoneda(ts.preMoney, moneda)} antes de la plata: ${formatoPorcentaje(ts.monto / post, 1)} de la empresa (sin contar el pool).`);
  if (ts.pool > 0) r.push(`Pool de opciones: ${formatoPorcentaje(ts.pool, 0)} después de la ronda, creado ${ts.poolAntes ? 'antes de la plata (te diluye a vos y a los de antes, no a ellos)' : 'después de la plata (diluye a todos por igual)'}.`);
  if (ts.preferencia > 0) {
    r.push(`Preferencia de liquidación ${formatoNumero(ts.preferencia, 1)}x ${ts.participativa ? 'participativa (cobran primero lo suyo y además su parte del resto, hasta 3 veces lo invertido)' : 'no participativa (cobran primero lo invertido o convierten, lo que les convenga más)'}.`);
  } else r.push('Acciones ordinarias: sin preferencia, cobran a la par tuyo.');
  if (ts.senior) r.push('Cobran antes que las series anteriores en una venta (senior).');
  if (ts.antidilucion !== 'ninguna') r.push(`Protección si después entran inversores a un precio menor: ${ts.antidilucion === 'total' ? 'total (su precio baja al nuevo, la más dura)' : 'promedio ponderado (la habitual)'}.`);
  if (ts.asientos > 0) r.push(`${ts.asientos} ${ts.asientos === 1 ? 'asiento' : 'asientos'} en el directorio${ts.independiente ? ' y un director independiente elegido entre todos' : ''}.`);
  if (ts.vetos) r.push('Derechos de veto: tienen que aprobar dividendos, deuda grande, vender la empresa, emitir acciones y subir tu sueldo.');
  if (ts.proRata) r.push('Pro-rata: pueden poner su parte en las rondas siguientes.');
  if (ts.dragAlong) r.push('Drag-along: si la mayoría y esta serie aprueban vender la empresa, todos tienen que vender.');
  if (ts.vestingFundador) r.push('Vesting del fundador: una parte de tus acciones se vuelve a ganar con el tiempo; si te vas o te echan antes, la empresa la recompra.');
  if (ts.secundaria > 0) r.push(`Te compran acciones por ${formatoMoneda(ts.secundaria, moneda)} (plata para vos).`);
  return r;
}

// ---------------- Negociar ----------------

export interface PedidoNegociacion {
  preMoney?: number;
  monto?: number;
  preferencia?: number;
  participativa?: boolean;
  antidilucion?: TermSheet['antidilucion'];
  asientos?: number;
  pool?: number;
  poolAntes?: boolean;
  vestingFundador?: boolean;
  secundaria?: number;
  senior?: boolean;
  dragAlong?: boolean;
  descuento?: number;
}

export const MAX_NEGOCIACIONES = 3;

interface Cambio {
  texto: string;
  costo: number;
  aplicar: (t: TermSheet) => void;
  /** Se puede aceptar a medias (por ejemplo, la mitad de la suba de valuación). */
  parcial?: (t: TermSheet) => void;
  /** Cómo se dice lo que se acepta a medias. */
  textoParcial?: string;
}

/** Palanca para negociar: otras ofertas, tus números, tu habilidad y si te queda caja. */
export function palancaNegociacion(p: EstadoPartida, e: Empresa, ts: TermSheet): { valor: number; pasos: string[] } {
  const otras = e.financiamiento.termSheets.filter((t) => t !== ts && t.estado === 'ofrecido').length;
  const caja = mesesDeCaja(e).meses;
  const cfo = e.equipo.ejecutivos.some((x) => x.cargo === 'finanzas');
  let v = 0.2 + 0.18 * Math.min(2, otras) + 0.45 * (ts.puntaje - 0.5) + (0.1 * p.fundador.habilidades.finanzas) / 100 + (cfo ? 0.05 : 0);
  const pasos = [`Base: 20.`];
  if (otras > 0) pasos.push(`+${18 * Math.min(2, otras)} por ${otras} oferta${otras > 1 ? 's' : ''} más sobre la mesa.`);
  pasos.push(`${ts.puntaje >= 0.5 ? '+' : '−'}${formatoNumero(Math.abs(45 * (ts.puntaje - 0.5)), 0)} por tus números.`);
  pasos.push(`+${formatoNumero((10 * p.fundador.habilidades.finanzas) / 100, 0)} por tu habilidad en finanzas${cfo ? ' y +5 por tu director de finanzas' : ''}.`);
  if (caja < 4) {
    v -= 0.15;
    pasos.push('−15 porque te quedan menos de 4 meses de caja (saben que necesitás la plata).');
  }
  v = limitar(v, 0, 1);
  pasos.push(`Palanca: ${formatoNumero(v * 100, 0)}/100.`);
  return { valor: v, pasos };
}

export function negociarTermSheet(p: EstadoPartida, e: Empresa, tsId: string, pedido: PedidoNegociacion): Resultado {
  const fin = e.financiamiento;
  const ts = fin.termSheets.find((t) => t.id === tsId);
  if (!ts || ts.estado !== 'ofrecido') return { ok: false, mensaje: 'Ese term sheet ya no está abierto.' };
  const inv = datosInversor(ts.inversorId);
  if (!inv) return { ok: false, mensaje: 'Inversor desconocido.' };
  if (ts.negociaciones >= MAX_NEGOCIACIONES) return { ok: false, mensaje: `Ya negociaron ${MAX_NEGOCIACIONES} veces: ahora es tomalo o dejalo.` };
  const moneda = monedaDe(e.pais);
  const d = ETAPAS[ts.etapa as EtapaRonda];
  const cambios: Cambio[] = [];
  const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  if (num(pedido.preMoney) && Math.abs(pedido.preMoney - ts.preMoney) >= 1) {
    const nuevo = redondear(Math.max(1, pedido.preMoney));
    const delta = nuevo / ts.preMoney - 1;
    // En un SAFE o una nota se habla del tope (después de la plata); en una ronda con precio, de la valuación antes de la plata.
    const nombre = (pre: number) => (ts.instrumento === 'acciones' ? `valuación de ${formatoMoneda(pre, moneda)} antes de la plata` : `tope de ${formatoMoneda(pre + ts.monto, moneda)}`);
    if (delta > 0) {
      const medio = redondear(ts.preMoney * (1 + delta / 2));
      cambios.push({ texto: nombre(nuevo), costo: delta, aplicar: (t) => (t.preMoney = nuevo), parcial: (t) => (t.preMoney = medio), textoParcial: `${nombre(medio)} (a mitad de camino de lo que pediste)` });
    } else cambios.push({ texto: nombre(nuevo), costo: 0, aplicar: (t) => (t.preMoney = nuevo) });
  }
  if (num(pedido.monto) && Math.abs(pedido.monto - ts.monto) >= 1) {
    const nuevo = redondear(Math.max(1, pedido.monto));
    const tope = deUSD(p, e.pais, inv.chequeUSD[1]) + ts.coinversores.reduce((s, c) => s + c.monto, 0);
    if (nuevo > tope * 1.2) return { ok: false, mensaje: `${inv.nombre} y quienes lo acompañan no pueden poner más de ${formatoMoneda(redondear(tope * 1.2), moneda)}.` };
    const delta = Math.abs(nuevo / ts.monto - 1);
    cambios.push({
      texto: `monto de ${formatoMoneda(nuevo, moneda)}`,
      costo: delta * 0.25,
      aplicar: (t) => {
        const factor = nuevo / t.monto;
        t.monto = nuevo;
        for (const c of t.coinversores) c.monto = redondear(c.monto * factor);
      },
    });
  }
  if (ts.instrumento === 'acciones') {
    if (num(pedido.preferencia) && pedido.preferencia < ts.preferencia) {
      const nuevo = Math.max(d.terminos.preferencia > 0 ? 1 : 0, Math.round(pedido.preferencia * 2) / 2);
      if (nuevo < ts.preferencia) cambios.push({ texto: `preferencia ${formatoNumero(nuevo, 1)}x`, costo: (ts.preferencia - nuevo) * 0.12, aplicar: (t) => (t.preferencia = nuevo) });
    }
    if (pedido.participativa === false && ts.participativa) cambios.push({ texto: 'preferencia no participativa', costo: 0.08, aplicar: (t) => (t.participativa = false) });
    if (pedido.antidilucion && pedido.antidilucion !== ts.antidilucion) {
      const orden = { ninguna: 0, promedio: 1, total: 2 };
      const baja = orden[ts.antidilucion] - orden[pedido.antidilucion];
      const nuevo = pedido.antidilucion;
      if (baja > 0) cambios.push({ texto: nuevo === 'ninguna' ? 'sin protección antidilución' : 'antidilución por promedio ponderado', costo: baja === 2 ? 0.12 : nuevo === 'ninguna' ? 0.07 : 0.05, aplicar: (t) => (t.antidilucion = nuevo) });
    }
    if (num(pedido.asientos) && pedido.asientos < ts.asientos) {
      const nuevo = Math.max(0, Math.round(pedido.asientos));
      cambios.push({ texto: `${nuevo} asiento${nuevo === 1 ? '' : 's'} en el directorio`, costo: (ts.asientos - nuevo) * (0.06 + 0.06 * inv.personalidad.control), aplicar: (t) => (t.asientos = nuevo) });
    }
    if (num(pedido.pool) && pedido.pool < ts.pool) {
      const nuevo = limitar(pedido.pool, 0, 0.3);
      cambios.push({ texto: `pool de ${formatoPorcentaje(nuevo, 0)}`, costo: (ts.pool - nuevo) * 1.2, aplicar: (t) => (t.pool = nuevo) });
    }
    if (pedido.poolAntes === false && ts.poolAntes && ts.pool > 0) cambios.push({ texto: 'pool creado después de la plata', costo: 0.05, aplicar: (t) => (t.poolAntes = false) });
    if (pedido.vestingFundador === false && ts.vestingFundador) cambios.push({ texto: 'sin vesting del fundador', costo: 0.08 + 0.08 * inv.personalidad.control, aplicar: (t) => (t.vestingFundador = false) });
    if (num(pedido.secundaria) && pedido.secundaria > ts.secundaria) {
      if (d.orden < 3) return { ok: false, mensaje: 'En una ronda tan temprana nadie compra acciones del fundador: la plata tiene que ir a la empresa.' };
      const nuevo = redondear(Math.min(pedido.secundaria, ts.monto * 0.2));
      cambios.push({ texto: `que te compren acciones por ${formatoMoneda(nuevo, moneda)}`, costo: ((nuevo - ts.secundaria) / ts.monto) * 0.8, aplicar: (t) => (t.secundaria = nuevo) });
    }
    if (pedido.senior === false && ts.senior) cambios.push({ texto: 'cobrar a la par de las series anteriores', costo: 0.04, aplicar: (t) => (t.senior = false) });
    if (pedido.dragAlong === false && ts.dragAlong) cambios.push({ texto: 'sin drag-along', costo: 0.06, aplicar: (t) => (t.dragAlong = false) });
  } else if (num(pedido.descuento) && pedido.descuento < ts.descuento) {
    const nuevo = limitar(pedido.descuento, 0, 0.3);
    cambios.push({ texto: `descuento del ${formatoPorcentaje(nuevo, 0)}`, costo: (ts.descuento - nuevo) * 0.5, aplicar: (t) => (t.descuento = nuevo) });
  }
  if (cambios.length === 0) return { ok: false, mensaje: 'No pediste ningún cambio a tu favor (por ejemplo, más valuación, menos preferencia o menos asientos).' };

  const pal = palancaNegociacion(p, e, ts);
  const dureza = inv.personalidad.dureza;
  const total = cambios.reduce((s, c) => s + c.costo, 0) * (0.8 + 0.4 * dureza);
  const tolerancia = Math.max(0.01, 0.04 + 0.22 * pal.valor - 0.06 * dureza);
  ts.negociaciones++;
  ts.vence = Math.max(ts.vence, p.semana + 1);
  const pasos = [
    ...pal.pasos,
    `Lo que pediste les cuesta ${formatoNumero(total * 100, 0)} puntos (más si el fondo negocia duro); aceptan sin chistar hasta ${formatoNumero(tolerancia * 100, 0)}.`,
  ];
  const az = p.azar.inversion;
  if (total <= tolerancia) {
    for (const c of cambios) c.aplicar(ts);
    actualizarPasos(ts, e);
    return { ok: true, mensaje: `${inv.nombre} aceptó: ${cambios.map((c) => c.texto).join(', ')}.`, pasos };
  }
  if (total <= tolerancia * 2.2) {
    // Contraoferta: aceptan lo que menos les cuesta, hasta su margen.
    const orden = [...cambios].sort((a, b) => a.costo - b.costo);
    let usado = 0;
    const si: string[] = [];
    const no: string[] = [];
    for (const c of orden) {
      const costo = c.costo * (0.8 + 0.4 * dureza);
      if (usado + costo <= tolerancia) {
        c.aplicar(ts);
        usado += costo;
        si.push(c.texto);
      } else if (c.parcial && usado + costo / 2 <= tolerancia) {
        c.parcial(ts);
        usado += costo / 2;
        si.push(c.textoParcial ?? `${c.texto} (a mitad de camino)`);
      } else no.push(c.texto);
    }
    actualizarPasos(ts, e);
    return {
      ok: true,
      mensaje: si.length > 0 ? `${inv.nombre} contraofertó: acepta ${si.join(', ')}; en ${no.join(', ') || 'lo demás'} no se mueve.` : `${inv.nombre} no aceptó ningún cambio.`,
      pasos,
    };
  }
  const pRetiro = limitar((total - tolerancia * 2.2) * 1.2 + 0.08 * (ts.negociaciones - 1) - 0.1 * pal.valor, 0.05, 0.6);
  pasos.push(`Pediste mucho más de lo que pueden dar: hay ${formatoPorcentaje(pRetiro, 0)} de chances de que se levanten de la mesa.`);
  if (sucede(az, pRetiro)) {
    ts.estado = 'retirado';
    fin.historialInversores[inv.id] = { semana: p.semana, resultado: 'retiro', motivo: 'Pediste demasiado en la negociación.' };
    cerrarSiNoQuedaNada(p, e);
    return { ok: true, mensaje: `${inv.nombre} retiró la oferta: pediste demasiado.`, pasos };
  }
  return { ok: true, mensaje: `${inv.nombre} no aceptó ningún cambio. Si insistís mucho, se pueden ir.`, pasos };
}

function actualizarPasos(ts: TermSheet, e: Empresa): void {
  const i = ts.pasos.findIndex((x) => x.startsWith('Ponen ') || x.startsWith('SAFE ') || x.startsWith('Nota convertible '));
  const base = i >= 0 ? ts.pasos.slice(0, i) : ts.pasos;
  ts.pasos = [...base, ...describirTerminos(ts, e)];
}

/** Si ya no hay ofertas ni inversores en carrera, la ronda termina sin plata. */
function cerrarSiNoQuedaNada(p: EstadoPartida, e: Empresa): Suceso[] {
  const fin = e.financiamiento;
  const pr = fin.proceso;
  if (fin.termSheets.some((t) => t.estado === 'ofrecido' || t.estado === 'diligencia')) return [];
  if (pr && pr.contactos.some((c) => !c.resultado)) return [];
  if (!pr) return [];
  fin.proceso = null;
  fin.rondaFallida = p.semana;
  return [{ tipo: 'alerta', titulo: `La ${textoEtapa(pr.etapa)} no salió`, texto: 'No quedan ofertas ni inversores interesados. Los fondos se enteran: conviene esperar y mejorar los números.', frena: true }];
}

// ---------------- Aceptar, due diligence y cierre ----------------

export function aceptarTermSheet(p: EstadoPartida, e: Empresa, tsId: string): Resultado & { sucesos?: Suceso[] } {
  const fin = e.financiamiento;
  const ts = fin.termSheets.find((t) => t.id === tsId);
  if (!ts || ts.estado !== 'ofrecido') return { ok: false, mensaje: 'Ese term sheet ya no está abierto.' };
  const inv = datosInversor(ts.inversorId);
  for (const t of fin.termSheets) if (t !== ts && t.estado === 'ofrecido') marcarRechazo(p, e, t);
  fin.proceso = null; // exclusividad: dejás de hablar con los demás
  if (ts.revisado) {
    const sucesos = cerrarRonda(p, e, ts);
    return { ok: true, mensaje: sucesos[0]?.titulo ?? 'Ronda cerrada.', pasos: sucesos[0]?.pasos, sucesos };
  }
  const d = ETAPAS[ts.etapa as EtapaRonda];
  const cfo = e.equipo.ejecutivos.some((x) => x.cargo === 'finanzas');
  const semanas = ts.instrumento === 'acciones' ? Math.max(1, Math.round(d.semanasDiligencia * (cfo ? 0.75 : 1))) : 1;
  ts.estado = 'diligencia';
  ts.finDiligencia = p.semana + semanas;
  return {
    ok: true,
    mensaje: `Firmaste el term sheet de ${inv?.nombre ?? 'el inversor'}. Empieza la due diligence: ${semanas} semana${semanas > 1 ? 's' : ''} revisando tus números, contratos y cuentas${cfo ? ' (tu director de finanzas lo acelera)' : ''}. Mientras tanto no podés hablar con otros fondos.`,
  };
}

export function rechazarTermSheet(p: EstadoPartida, e: Empresa, tsId: string): Resultado & { sucesos?: Suceso[] } {
  const ts = e.financiamiento.termSheets.find((t) => t.id === tsId);
  if (!ts || ts.estado !== 'ofrecido') return { ok: false, mensaje: 'Ese term sheet ya no está abierto.' };
  marcarRechazo(p, e, ts);
  const sucesos = cerrarSiNoQuedaNada(p, e);
  return { ok: true, mensaje: `Rechazaste la oferta de ${datosInversor(ts.inversorId)?.nombre ?? 'el inversor'}.`, sucesos };
}

function semanaTermSheets(p: EstadoPartida, e: Empresa): Suceso[] {
  const fin = e.financiamiento;
  const s: Suceso[] = [];
  for (const ts of fin.termSheets) {
    const inv = datosInversor(ts.inversorId);
    if (ts.estado === 'ofrecido') {
      if (p.semana >= ts.vence) {
        ts.estado = 'vencido';
        fin.historialInversores[ts.inversorId] = { semana: p.semana, resultado: 'rechazaste', motivo: 'Dejaste vencer la oferta.' };
        s.push({ tipo: 'alerta', titulo: `Venció el term sheet de ${inv?.nombre ?? 'un inversor'}`, texto: 'No contestaste a tiempo y la oferta caducó.', frena: false });
      } else if (p.semana === ts.vence - 1 && !ts.avisado) {
        ts.avisado = true;
        s.push({ tipo: 'alerta', titulo: `El term sheet de ${inv?.nombre ?? 'un inversor'} vence la semana que viene`, texto: 'Aceptalo, negocialo o rechazalo: si no contestás, se cae.', frena: true });
      }
    } else if (ts.estado === 'diligencia' && ts.finDiligencia != null && p.semana >= ts.finDiligencia) {
      s.push(...revisarDiligencia(p, e, ts));
    }
  }
  s.push(...cerrarSiNoQuedaNada(p, e));
  // Se guardan solo los últimos 20 term sheets terminados.
  const abiertos = fin.termSheets.filter((t) => t.estado === 'ofrecido' || t.estado === 'diligencia');
  const cerrados = fin.termSheets.filter((t) => !(t.estado === 'ofrecido' || t.estado === 'diligencia')).slice(-20);
  fin.termSheets = [...cerrados, ...abiertos];
  return s;
}

function revisarDiligencia(p: EstadoPartida, e: Empresa, ts: TermSheet): Suceso[] {
  const fin = e.financiamiento;
  const az = p.azar.inversion;
  const inv = datosInversor(ts.inversorId);
  const nombre = inv?.nombre ?? 'El inversor';
  const moneda = monedaDe(e.pais);
  const real = metricasInversor(p, e);
  const mostrado = deRegistro(ts.mostrado, real);
  let baja = 0;
  let pRetiro = 0;
  const hallazgos: string[] = [];
  if (ts.presentacion === 'maquillada' && sucede(az, 0.85)) {
    hallazgos.push('Descubrieron que maquillaste los números: había clientes en prueba contados como pagos y cancelaciones escondidas.');
    baja = Math.max(baja, 0.25);
    pRetiro = Math.max(pRetiro, 0.55);
    p.fundador.reputacion = limitar(p.fundador.reputacion - 12, 0, 100);
  } else if (ts.presentacion === 'optimista' && sucede(az, 0.25)) {
    hallazgos.push('Los números reales son algo más bajos que los de la presentación.');
    baja = Math.max(baja, 0.08);
  }
  if (real.enMora) {
    hallazgos.push('La empresa tiene pagos atrasados.');
    baja = Math.max(baja, 0.2);
    pRetiro = Math.max(pRetiro, 0.5);
  }
  if (real.mesesCaja < 1) {
    hallazgos.push('A la empresa casi no le queda caja.');
    baja = Math.max(baja, 0.15);
    pRetiro = Math.max(pRetiro, 0.25);
  }
  const caida = esRecurrente(e)
    ? mostrado.arrUSD > 0
      ? real.arrUSD / mostrado.arrUSD
      : 1
    : e.familia === 'biotec'
      ? mostrado.pipelineUSD > 0
        ? real.pipelineUSD / mostrado.pipelineUSD
        : 1
      : mostrado.ventasUSD > 0
        ? real.ventasUSD / mostrado.ventasUSD
        : 1;
  if (ts.presentacion === 'honesta' && caida < 0.85) {
    hallazgos.push('Los números empeoraron mientras negociaban.');
    baja = Math.max(baja, 0.15);
  }
  if (sucede(az, 0.05 * PAISES[e.pais].riesgos.juicios)) {
    hallazgos.push('Apareció un problema legal (un juicio laboral o un contrato mal hecho) que hay que arreglar antes de cerrar.');
    baja = Math.max(baja, 0.05);
    registrarGastosRonda(p, e, deUSD(p, e.pais, 8000 * ajustePais(e).montos), 'Abogados: arreglo de un problema legal antes del cierre');
  }
  if (hallazgos.length === 0) return cerrarRonda(p, e, ts);
  if (sucede(az, pRetiro)) {
    ts.estado = 'retirado';
    fin.historialInversores[ts.inversorId] = { semana: p.semana, resultado: 'retiro', motivo: hallazgos[0] };
    fin.rondaFallida = p.semana;
    return [{ tipo: 'alerta', titulo: `${nombre} se retiró después de revisar`, texto: `${hallazgos.join(' ')} No hay ronda. Los demás fondos se enteran.`, frena: true, pasos: hallazgos }];
  }
  const preAntes = ts.preMoney;
  ts.preMoney = redondear(ts.preMoney * (1 - baja));
  if (ts.presentacion === 'maquillada' && hallazgos[0].startsWith('Descubrieron')) {
    ts.vestingFundador = ts.instrumento === 'acciones';
    if (ts.instrumento === 'acciones' && ts.preferencia > 0) ts.preferencia = Math.min(2, ts.preferencia + 0.5);
  }
  ts.estado = 'ofrecido';
  ts.revisado = true;
  ts.vence = p.semana + 2;
  ts.avisado = false;
  actualizarPasos(ts, e);
  return [
    {
      tipo: 'alerta',
      titulo: `${nombre} baja la oferta después de revisar`,
      texto: `${hallazgos.join(' ')} Ahora ofrecen ${formatoMoneda(ts.preMoney, moneda)} antes de la plata (antes: ${formatoMoneda(preAntes, moneda)}). Si aceptás, se cierra enseguida; tenés 2 semanas.`,
      frena: true,
      pasos: ts.pasos,
    },
  ];
}

/** Cierra la ronda: entra la plata, cambia la tabla de accionistas y entran directores. */
export function cerrarRonda(p: EstadoPartida, e: Empresa, ts: TermSheet): Suceso[] {
  const fin = e.financiamiento;
  const moneda = monedaDe(e.pais);
  const inv = datosInversor(ts.inversorId)!;
  const d = ETAPAS[ts.etapa as EtapaRonda];
  const az = p.azar.inversion;
  const pasos: string[] = [];
  const co = ts.coinversores.reduce((s, c) => s + c.monto, 0);
  const aportes: ParamsRonda['aportes'] = [{ nombre: inv.nombre, inversorId: inv.id, monto: ts.monto - co }];
  for (const c of ts.coinversores) aportes.push({ nombre: datosInversor(c.inversorId)?.nombre ?? c.inversorId, inversorId: c.inversorId, monto: c.monto });
  // Pro-rata: los socios con ese derecho ponen su parte (si todavía creen en la empresa).
  let proRata = 0;
  const conDerecho = new Map<string, number>();
  for (const s of fin.series) {
    if (!s.proRata) continue;
    for (const a of fin.accionistas) if (a.clase === s.id && a.inversorId) conDerecho.set(a.inversorId, (conDerecho.get(a.inversorId) ?? 0) + a.acciones);
  }
  for (const c of fin.convertibles) {
    const x = datosInversor(c.inversorId);
    if (x && TIPOS_FONDO.has(x.tipo)) conDerecho.set(c.inversorId, conDerecho.get(c.inversorId) ?? 0);
  }
  const total = fin.accionistas.reduce((s, a) => s + a.acciones, 0);
  for (const [id, acciones] of conDerecho) {
    if (aportes.some((a) => a.inversorId === id)) continue;
    const x = datosInversor(id);
    if (!x) continue;
    if (!sucede(az, ts.puntaje >= 0.45 ? 0.75 : 0.35)) {
      pasos.push(`${x.nombre} no ejerció su pro-rata.`);
      continue;
    }
    const parte = total > 0 ? acciones / total : 0.05;
    const monto = redondear(Math.min(ts.monto * 0.3 - proRata, ts.monto * Math.max(parte, 0.03)));
    if (monto <= 0) continue;
    proRata += monto;
    aportes.push({ nombre: x.nombre, inversorId: id, monto });
    pasos.push(`${x.nombre} ejerce su pro-rata: pone ${formatoMoneda(monto, moneda)}.`);
  }
  const montoTotal = aportes.reduce((s, a) => s + a.monto, 0);
  // Gastos legales y de auditoría.
  const gastos = deUSD(p, e.pais, d.gastosUSD * ajustePais(e).montos * (ts.instrumento === 'acciones' ? 1 : 0.3));
  registrarGastosRonda(p, e, gastos, `Abogados y auditoría de la ${d.nombre}`);
  pasos.push(`Abogados y auditoría: ${formatoMoneda(gastos, moneda)} (los paga la empresa).`);
  let titulo: string;
  let texto: string;
  if (ts.instrumento !== 'acciones') {
    for (const a of aportes) emitirConvertible(p, e, ts, a.nombre, a.inversorId!, a.monto);
    titulo = `Cerraste tu ${d.nombre}: ${formatoMoneda(montoTotal, moneda)} en ${ts.instrumento === 'safe' ? 'SAFE' : 'notas convertibles'}`;
    pasos.unshift(...describirTerminos(ts, e));
    const tope = ts.preMoney + ts.monto;
    texto = `Lidera ${inv.nombre}. Hoy tu parte no cambia: ${ts.instrumento === 'safe' ? 'los SAFE' : 'las notas'} se convierten en acciones en la próxima ronda con precio. Si convirtieran al tope, se quedarían con alrededor del ${formatoPorcentaje(montoTotal / tope, 1)}.`;
  } else {
    const prm: ParamsRonda = {
      etapa: ts.etapa,
      nombreSerie: nombreSerie(e, ts.etapa),
      preMoney: ts.preMoney,
      aportes,
      pool: ts.pool,
      preferencia: ts.preferencia,
      participativa: ts.participativa,
      antidilucion: ts.antidilucion,
      vetos: ts.vetos,
      senior: ts.senior,
      secundaria: ts.secundaria,
      convertir: true,
      poolDespues: !ts.poolAntes,
      proRata: ts.proRata,
      dragAlong: ts.dragAlong,
      inversorLider: inv.id,
    };
    const c = calcularRonda(e, prm);
    aplicarRonda(p, e, prm, c);
    titulo = `Cerraste la ${prm.nombreSerie}: ${formatoMoneda(montoTotal, moneda)}`;
    pasos.unshift(...c.pasos);
    texto = `Lidera ${inv.nombre}, a ${formatoMoneda(ts.preMoney, moneda)} antes de la plata. Tu parte pasa de ${formatoPorcentaje(c.fundadorAntes, 1)} a ${formatoPorcentaje(c.fundadorDespues, 1)}.`;
    pasos.push(...agregarDirectores(p, e, ts, inv));
  }
  if (ts.vestingFundador) {
    const v = iniciarVestingFundador(p, e);
    if (v) pasos.push(v);
  }
  if (ts.asientos > 0) pasos.push(...fijarPlan(p, e, ts));
  ts.estado = 'cerrado';
  fin.historialInversores[inv.id] = { semana: p.semana, resultado: 'invirtio' };
  for (const c of ts.coinversores) fin.historialInversores[c.inversorId] = { semana: p.semana, resultado: 'invirtio' };
  fin.directorio.confianza = ts.revisado ? 60 : 70;
  p.fundador.reputacion = limitar(p.fundador.reputacion + (inv.nivel === 3 ? 5 : 2), 0, 100);
  p.fundador.contactos.inversores = limitar(p.fundador.contactos.inversores + 4, 0, 100);
  return [{ tipo: 'logro', titulo, texto, frena: true, pasos }];
}

function agregarDirectores(p: EstadoPartida, e: Empresa, ts: TermSheet, inv: DatosInversor): string[] {
  const dir = e.financiamiento.directorio;
  const az = p.azar.inversion;
  const pasos: string[] = [];
  const nuevo = (nombre: string, rol: Director['rol'], inversorId?: string): Director => ({ id: nuevoId(p, 'dir'), nombre, rol, desde: p.semana, ...(inversorId ? { inversorId } : {}) });
  if (!dir.directores.some((x) => x.rol === 'fundador')) dir.directores.push(nuevo(p.fundador.nombre, 'fundador'));
  if (ts.asientos > 0 && !dir.directores.some((x) => x.rol === 'comunes')) {
    const n = nombrePersona(az, e.pais);
    dir.directores.push(nuevo(n, 'comunes'));
    pasos.push(`Directorio: se suma ${n}, elegido por los accionistas comunes (vota con vos mientras tengas la mayoría de las acciones comunes).`);
  }
  for (let i = 0; i < ts.asientos; i++) {
    const n = `${nombrePersona(az, inv.sede)} (${inv.nombre})`;
    dir.directores.push(nuevo(n, 'inversor', inv.id));
    pasos.push(`Directorio: entra ${n}.`);
  }
  if (ts.independiente) {
    const n = nombrePersona(az, e.pais);
    dir.directores.push(nuevo(n, 'independiente'));
    pasos.push(`Directorio: entra ${n} como director independiente (no responde a nadie; vota según cómo va la empresa).`);
  }
  // Como máximo 9: sale el director de inversor más antiguo.
  while (dir.directores.length > 9) {
    const i = dir.directores.findIndex((x) => x.rol === 'inversor');
    if (i < 0) break;
    pasos.push(`Directorio: deja su lugar ${dir.directores[i].nombre} (el directorio no puede pasar de 9).`);
    dir.directores.splice(i, 1);
  }
  const inv2 = dir.directores.filter((x) => x.rol === 'inversor' || x.rol === 'independiente').length;
  const tuyos = dir.directores.length - inv2;
  pasos.push(`El directorio queda con ${dir.directores.length} miembros: ${tuyos} de tu lado y ${inv2} de los inversores o independientes.`);
  return pasos;
}

/** Lo que prometiste: con eso te va a medir el directorio el año que viene. */
function fijarPlan(p: EstadoPartida, e: Empresa, ts: TermSheet): string[] {
  const real = metricasInversor(p, e);
  const mostrado = deRegistro(ts.mostrado, real);
  const software = esRecurrente(e);
  if (e.familia === 'biotec') {
    // En biotecnología no hay ventas que prometer: se promete que la ciencia avance y que los candidatos valgan más.
    const inicial = real.pipelineUSD;
    const base = Math.max(mostrado.pipelineUSD, real.pipelineUSD);
    const objetivo = Math.max(base * 1.3, inicial * 1.15, 1);
    e.financiamiento.directorio.plan = { metrica: 'pipelineUSD', nombre: 'Valor esperado de tus candidatos', inicial, objetivo, desde: p.semana, hasta: p.semana + 52 };
    return [
      `El plan que aprobó el directorio: que tus candidatos valgan ${usd(objetivo)} en un año (hoy: ${usd(inicial)}), pesando cada uno por sus chances de llegar. Se logra avanzando de etapa y con resultados buenos; un ensayo que falla lo baja de golpe.${ts.presentacion === 'maquillada' ? ' Ojo: el objetivo sale de los números que mostraste.' : ''}`,
    ];
  }
  // Lo que mostraste, con un techo: nadie firma triplicar más de una vez por año.
  const crec = software ? limitar(mostrado.crecimiento * 0.8, 0.5, 2) : limitar(mostrado.crecimiento * 0.8, 0.15, 0.6);
  const inicial = software ? real.arrUSD : real.ventasUSD;
  const base = software ? Math.max(mostrado.arrUSD, real.arrUSD) : Math.max(mostrado.ventasUSD, real.ventasUSD);
  const objetivo = Math.max(base * (1 + crec), inicial * 1.1);
  e.financiamiento.directorio.plan = {
    metrica: software ? 'arrUSD' : 'ventasUSD',
    nombre: software ? 'Ingresos recurrentes anuales (ARR)' : 'Ventas anuales',
    inicial,
    objetivo,
    desde: p.semana,
    hasta: p.semana + 52,
  };
  return [
    `El plan que aprobó el directorio: llegar a ${usd(objetivo)} de ${software ? 'ARR' : 'ventas anuales'} en un año (hoy: ${usd(inicial)}). Con eso te van a medir.${ts.presentacion === 'maquillada' ? ' Ojo: el objetivo sale de los números que mostraste.' : ''}`,
  ];
}

// ---------------- Semana ----------------

/** Todo lo de financiamiento que pasa en la semana (rondas, ofertas, programas, campañas, notas). */
export function semanaRondas(p: EstadoPartida, e: Empresa): Suceso[] {
  const s: Suceso[] = [];
  s.push(...semanaRonda(p, e));
  s.push(...semanaTermSheets(p, e));
  if (fechaDe(p).esFinDeMes) devengarNotas(p, e);
  return s;
}

/** Si estás levantando plata (reuniones o due diligence), rendís la mitad en la operación. */
export function levantandoPlata(e: Empresa): boolean {
  return rondaAbierta(e);
}
