// Economía de cada país: ciclo (crecimiento, enfriamiento, recesión, recuperación), inflación,
// tipo de cambio, tasas de interés y ánimo de los inversores. En la Fase 1 la economía es
// aleatoria con semilla (la historia aproximada llega con las épocas, en la Fase 7).

import { PAISES } from '../../datos/paises';
import type { DatosPais, PaisId } from '../../datos/tipos';
import { entre, normal, sucede, type EstadoAzar } from '../nucleo/azar';
import type { Fecha } from '../nucleo/calendario';
import { formatoNumero, formatoPorcentaje } from '../nucleo/dinero';
import type { EstadoMundo, EstadoPais, FaseCiclo, Suceso } from '../tipos';
import { cierreMensualHistorico, faseHistorica, hitosDelMes, humorTecnologiaHistorico, siguiendoHistoria } from './historia';

const OBJETIVO_CICLO: Record<FaseCiclo, number> = {
  crecimiento: 0.35,
  enfriamiento: 0.0,
  recesion: -0.65,
  recuperacion: -0.1,
};

const SIGUIENTE_FASE: Record<FaseCiclo, FaseCiclo> = {
  crecimiento: 'enfriamiento',
  enfriamiento: 'recesion',
  recesion: 'recuperacion',
  recuperacion: 'crecimiento',
};

const NOMBRE_FASE: Record<FaseCiclo, string> = {
  crecimiento: 'crecimiento',
  enfriamiento: 'enfriamiento',
  recesion: 'recesión',
  recuperacion: 'recuperación',
};

/** Duración (en semanas) de cada fase: los países volátiles tienen ciclos más cortos y bruscos. */
function duracionFase(fase: FaseCiclo, datos: DatosPais, az: EstadoAzar): number {
  const v = datos.volatilidad;
  const rangos: Record<FaseCiclo, [number, number]> = {
    crecimiento: [130 / v, 330 / v],
    enfriamiento: [20, 52],
    recesion: [26, 52 + 26 * v],
    recuperacion: [26, 60],
  };
  const [a, b] = rangos[fase];
  return Math.round(entre(az, a, b));
}

export function crearPais(id: PaisId, az: EstadoAzar): EstadoPais {
  const d = PAISES[id];
  const fase: FaseCiclo = 'crecimiento';
  return {
    id,
    inflacionAnual: d.inflacionAnual,
    indicePrecios: 1,
    tipoDeCambio: d.tipoDeCambio,
    tasaBase: d.tasaBase,
    ciclo: 0.15,
    fase,
    semanasEnFase: Math.round(entre(az, 0, 60)),
    duracionFase: duracionFase(fase, d, az),
    humorInversor: 1,
    indiceAlimentos: 1,
    historial: [],
  };
}

export function crearMundo(az: EstadoAzar): EstadoMundo {
  const clima: EstadoMundo['clima'] = {};
  for (const p of Object.values(PAISES)) for (const c of p.ciudades) clima[c.id] = { anomalia: 0, olaDeCalor: 0 };
  return {
    paises: { AR: crearPais('AR', az), US: crearPais('US', az) },
    humorSoftware: 1,
    clima,
  };
}

/** Avanza la economía una semana. Cambios grandes (inflación, tasas) se recalculan a fin de mes. */
export function avanzarEconomia(mundo: EstadoMundo, f: Fecha, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  // Al llegar al presente, la historia se termina y la economía sigue sola.
  if (mundo.historia && f.anio > mundo.historia.hasta) {
    delete mundo.historia;
    for (const p of Object.values(mundo.paises)) {
      p.semanasEnFase = 0;
      p.duracionFase = duracionFase(p.fase, PAISES[p.id], az);
    }
    sucesos.push({ tipo: 'mundo', titulo: 'Llegaste al presente', texto: 'Desde acá, la economía ya no sigue la historia: nadie sabe qué viene.', frena: false });
  }
  const historia = siguiendoHistoria(mundo, f);
  if (historia && f.semanaDelMes === 0) sucesos.push(...hitosDelMes(mundo, f));
  for (const p of Object.values(mundo.paises)) {
    const d = PAISES[p.id];
    if (historia) {
      semanaHistorica(p, d, f, az, sucesos);
      if (f.esFinDeMes) {
        cierreMensualHistorico(mundo, p.id, f);
        sucesos.push(...cierreMensualPais(p, d, f, az, mundo.paises.US.indicePrecios, true));
      }
      continue;
    }
    // Ciclo: se mueve suave hacia el objetivo de la fase.
    p.semanasEnFase++;
    const objetivo = OBJETIVO_CICLO[p.fase] * (p.fase === 'recesion' ? Math.sqrt(d.volatilidad) : 1);
    p.ciclo += (objetivo - p.ciclo) * 0.04 + normal(az) * 0.01 * d.volatilidad;
    p.ciclo = Math.max(-1, Math.min(1, p.ciclo));
    if (p.semanasEnFase >= p.duracionFase) {
      const nueva = SIGUIENTE_FASE[p.fase];
      // A veces el enfriamiento no termina en recesión ("aterrizaje suave").
      const saltaRecesion = nueva === 'recesion' && sucede(az, 0.35 / d.volatilidad);
      p.fase = saltaRecesion ? 'crecimiento' : nueva;
      p.semanasEnFase = 0;
      p.duracionFase = duracionFase(p.fase, d, az);
      if (p.fase === 'recesion') {
        sucesos.push({
          tipo: 'mundo',
          titulo: `${d.nombre} entra en recesión`,
          texto: `La actividad cae: la gente gasta menos, los bancos prestan con más cuidado y los inversores se ponen nerviosos. En las recesiones conviene cuidar la caja.`,
          frena: false,
        });
      } else if (p.fase === 'recuperacion') {
        sucesos.push({ tipo: 'mundo', titulo: `${d.nombre}: la economía empieza a recuperarse`, texto: 'Lo peor de la recesión parece haber pasado. La demanda vuelve de a poco.', frena: false });
      } else if (p.fase === 'enfriamiento') {
        sucesos.push({ tipo: 'mundo', titulo: `${d.nombre}: la economía se enfría`, texto: 'El crecimiento se frena. Puede ser un aterrizaje suave o el anticipo de una recesión.', frena: false });
      } else if (saltaRecesion) {
        sucesos.push({ tipo: 'mundo', titulo: `${d.nombre} esquiva la recesión`, texto: 'El enfriamiento no terminó en crisis: la economía vuelve a crecer.', frena: false });
      }
    }
    if (f.esFinDeMes) sucesos.push(...cierreMensualPais(p, d, f, az, mundo.paises.US.indicePrecios));
  }
  // Humor del mercado para software: oscila con más fuerza (euforias y sequías).
  const us = mundo.paises.US;
  const objetivoHumor = historia ? humorTecnologiaHistorico(f.anio, f.mes) : 1 + 0.5 * us.ciclo;
  mundo.humorSoftware += (objetivoHumor - mundo.humorSoftware) * (historia ? 0.06 : 0.02) + normal(az) * 0.025;
  mundo.humorSoftware = Math.max(0.35, Math.min(2.2, mundo.humorSoftware));
  return sucesos;
}

/** Una semana de un país siguiendo la historia: la fase del ciclo sale de las recesiones fechadas. */
function semanaHistorica(p: EstadoPais, d: DatosPais, f: Fecha, az: EstadoAzar, sucesos: Suceso[]): void {
  const h = faseHistorica(p.id, f.anio, f.mes);
  if (h.fase !== p.fase) {
    p.fase = h.fase;
    p.semanasEnFase = 0;
    if (h.recesion) sucesos.push({ tipo: 'mundo', titulo: h.recesion.titulo, texto: h.recesion.texto, frena: false });
    else if (h.fase === 'recuperacion') sucesos.push({ tipo: 'mundo', titulo: `${d.nombre}: la economía empieza a recuperarse`, texto: 'Lo peor de la recesión parece haber pasado. La demanda vuelve de a poco.', frena: false });
  } else p.semanasEnFase++;
  p.duracionFase = p.semanasEnFase + 52;
  const objetivo = Math.max(-1, OBJETIVO_CICLO[p.fase] * (p.fase === 'recesion' ? Math.sqrt(d.volatilidad) * h.fuerza : 1));
  p.ciclo += (objetivo - p.ciclo) * 0.06 + normal(az) * 0.01 * d.volatilidad;
  p.ciclo = Math.max(-1, Math.min(1, p.ciclo));
}

function cierreMensualPais(p: EstadoPais, d: DatosPais, f: Fecha, az: EstadoAzar, indiceUS: number, historico = false): Suceso[] {
  const sucesos: Suceso[] = [];
  if (!historico) sucesos.push(...cierreMensualAleatorio(p, d, az, indiceUS));
  cierreMensualComun(p, d, f, az);
  return sucesos;
}

/** Inflación, tasas y dólar cuando la economía sigue sola (sin historia). */
function cierreMensualAleatorio(p: EstadoPais, d: DatosPais, az: EstadoAzar, indiceUS: number): Suceso[] {
  const sucesos: Suceso[] = [];
  const vol = d.volatilidad;
  // Inflación: vuelve despacio a su nivel de largo plazo, baja en recesión, con ruido.
  const ruido = normal(az) * 0.006 * vol * vol;
  p.inflacionAnual += (d.inflacionLargoPlazo - p.inflacionAnual) * 0.03 + p.ciclo * 0.002 * vol + ruido;
  const piso = d.id === 'AR' ? 0.03 : -0.005;
  p.inflacionAnual = Math.max(piso, Math.min(1.5, p.inflacionAnual));
  const inflacionMensual = Math.pow(1 + p.inflacionAnual, 1 / 12) - 1;
  p.indicePrecios *= 1 + inflacionMensual;

  // Tasas: inflación + tasa real (más alta en países riesgosos) + ajuste por ciclo.
  const tasaReal = d.id === 'AR' ? 0.05 : 0.012;
  const tasaObjetivo = Math.max(0.005, p.inflacionAnual + tasaReal + p.ciclo * 0.01);
  const tasaAntes = p.tasaBase;
  p.tasaBase += (tasaObjetivo - p.tasaBase) * 0.15;
  if (p.tasaBase - tasaAntes > 0.01 && d.id === 'US') {
    sucesos.push({
      tipo: 'mundo',
      titulo: 'Suben las tasas de interés',
      texto: `La tasa base de ${d.nombre} sube a ${formatoPorcentaje(p.tasaBase)}. La deuda nueva sale más cara y bajan las valuaciones de las empresas que todavía no ganan plata.`,
      frena: false,
    });
  }

  // Tipo de cambio: acompaña la diferencia de inflación con el dólar y a veces salta (devaluación).
  if (d.id !== 'US') {
    const inflUS = 0.025;
    p.tipoDeCambio *= Math.pow((1 + p.inflacionAnual) / (1 + inflUS), 1 / 12) * (1 + normal(az) * 0.01 * vol);
    // Después de una devaluación, los precios de a poco alcanzan al dólar (y si el dólar quedó barato, sube):
    // el tipo de cambio real vuelve despacio a su nivel histórico (la mitad de la distancia en unos dos años).
    const real = p.tipoDeCambio / Math.max(1e-12, (d.tipoDeCambio * p.indicePrecios) / Math.max(1e-12, indiceUS));
    if (Number.isFinite(real) && real > 0) p.tipoDeCambio *= Math.exp(-Math.log(real) * 0.028);
    const probDevaluacion = 0.004 * vol * (p.fase === 'recesion' ? 2.5 : 1);
    if (sucede(az, probDevaluacion)) {
      const salto = entre(az, 0.2, 0.6);
      p.tipoDeCambio *= 1 + salto;
      p.inflacionAnual = Math.min(1.5, p.inflacionAnual + salto * 0.5);
      p.humorInversor = Math.max(0.4, p.humorInversor - 0.15);
      sucesos.push({
        tipo: 'mundo',
        titulo: `Devaluación en ${d.nombre}: el dólar sube ${formatoPorcentaje(salto, 0)}`,
        texto: `El dólar pasa a ${formatoNumero(p.tipoDeCambio, 0)} por unidad. Todo lo importado se encarece y la inflación se acelera. Si vendés en pesos y pagás en dólares, te golpea.`,
        frena: false,
      });
    }
  }

  return sucesos;
}

/** Lo que pasa todos los meses, con historia o sin ella: ánimo de los inversores, alimentos e historial. */
function cierreMensualComun(p: EstadoPais, d: DatosPais, f: Fecha, az: EstadoAzar): void {
  const vol = d.volatilidad;
  // Ánimo de los inversores: sigue al ciclo, con ruido.
  p.humorInversor += (1 + 0.35 * p.ciclo - p.humorInversor) * 0.08 + normal(az) * 0.03;
  p.humorInversor = Math.max(0.4, Math.min(1.8, p.humorInversor));

  // Precio relativo de los alimentos: ruido y vuelta a 1.
  p.indiceAlimentos += (1 - p.indiceAlimentos) * 0.05 + normal(az) * 0.015 * vol;
  p.indiceAlimentos = Math.max(0.75, Math.min(1.5, p.indiceAlimentos));

  p.historial.push({ semana: f.semanaAbsoluta, inflacion: p.inflacionAnual, tipoDeCambio: p.tipoDeCambio, tasa: p.tasaBase, ciclo: p.ciclo });
  if (p.historial.length > 600) p.historial.splice(0, p.historial.length - 600);
}

/** Clima por ciudad: anomalía de temperatura con memoria y olas de calor en verano. */
/**
 * Clima de mercado para la biotecnología (euforia > 1, sequía < 1): acompaña al de las tecnológicas, pero
 * sufre más cuando suben las tasas de EE. UU., porque sus ganancias están a muchos años.
 */
export function humorBiotec(mundo: EstadoMundo): number {
  const tasa = mundo.paises.US.tasaBase;
  return Math.max(0.4, Math.min(2, 0.5 + 0.5 * mundo.humorSoftware - 5 * (tasa - 0.04)));
}

export function avanzarClima(mundo: EstadoMundo, f: Fecha, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  for (const p of Object.values(PAISES)) {
    const verano = factorVerano(p.hemisferio, f.semanaDelAnio);
    for (const c of p.ciudades) {
      const cl = mundo.clima[c.id];
      cl.anomalia = cl.anomalia * 0.8 + normal(az) * 0.45;
      if (cl.olaDeCalor > 0) cl.olaDeCalor--;
      else if (verano > 0.6 && sucede(az, 0.035 * verano * c.calor)) {
        cl.olaDeCalor = 1 + Math.floor(entre(az, 1, 3.99));
        sucesos.push({
          tipo: 'mundo',
          titulo: `Ola de calor en ${c.nombre}`,
          texto: `Se esperan ${cl.olaDeCalor} semanas de temperaturas extremas. Las ventas de aires acondicionados se disparan y los restaurantes con terraza se vacían al mediodía.`,
          frena: false,
          ciudadId: c.id,
        });
      }
    }
  }
  return sucesos;
}

/**
 * Qué tan "verano" es una semana del año (0 = pleno invierno, 1 = pleno verano).
 * En el hemisferio sur el verano es en enero; en el norte, en julio.
 */
export function factorVerano(hemisferio: 'norte' | 'sur', semanaDelAnio: number): number {
  const picoSemana = hemisferio === 'sur' ? 3 : 29;
  const angulo = ((semanaDelAnio - picoSemana) / 52) * 2 * Math.PI;
  return (1 + Math.cos(angulo)) / 2;
}

/** Multiplicador de demanda por la economía: sensibilidad 0 = no le afecta; 1 = mucho. */
export function efectoEconomia(p: EstadoPais, sensibilidad: number): number {
  return Math.max(0.3, 1 + p.ciclo * 0.35 * sensibilidad);
}

/** Pasa un monto del año base (datos) a precios de hoy en ese país. */
export function aPreciosDeHoy(montoBase: number, p: EstadoPais): number {
  return montoBase * p.indicePrecios;
}

export function textoFase(f: FaseCiclo): string {
  return NOMBRE_FASE[f];
}
