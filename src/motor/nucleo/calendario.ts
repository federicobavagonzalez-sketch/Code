// Calendario 4-4-5: cada trimestre tiene 13 semanas, repartidas en meses de 4, 4 y 5 semanas.
// Así el año tiene exactamente 52 semanas y no quedan restos. Lo usan muchas empresas de verdad.

export const SEMANAS_POR_ANIO = 52;
export const SEMANAS_POR_TRIMESTRE = 13;
export const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
] as const;

export interface Fecha {
  semanaAbsoluta: number; // semanas desde el inicio de la partida
  anio: number;
  semanaDelAnio: number; // 0..51
  trimestre: number; // 0..3
  mes: number; // 0..11
  semanaDelMes: number; // 0..3 o 0..4
  semanasDelMes: number; // 4 o 5
  esFinDeMes: boolean;
  esFinDeTrimestre: boolean;
  esFinDeAnio: boolean;
}

export function fecha(semanaAbsoluta: number, anioInicio: number): Fecha {
  const semanaDelAnio = ((semanaAbsoluta % SEMANAS_POR_ANIO) + SEMANAS_POR_ANIO) % SEMANAS_POR_ANIO;
  const anio = anioInicio + Math.floor(semanaAbsoluta / SEMANAS_POR_ANIO);
  const trimestre = Math.floor(semanaDelAnio / SEMANAS_POR_TRIMESTRE);
  const semanaDelTrim = semanaDelAnio % SEMANAS_POR_TRIMESTRE;
  let mesDelTrim: number;
  let semanaDelMes: number;
  let semanasDelMes: number;
  if (semanaDelTrim < 4) {
    mesDelTrim = 0;
    semanaDelMes = semanaDelTrim;
    semanasDelMes = 4;
  } else if (semanaDelTrim < 8) {
    mesDelTrim = 1;
    semanaDelMes = semanaDelTrim - 4;
    semanasDelMes = 4;
  } else {
    mesDelTrim = 2;
    semanaDelMes = semanaDelTrim - 8;
    semanasDelMes = 5;
  }
  return {
    semanaAbsoluta,
    anio,
    semanaDelAnio,
    trimestre,
    mes: trimestre * 3 + mesDelTrim,
    semanaDelMes,
    semanasDelMes,
    esFinDeMes: semanaDelMes === semanasDelMes - 1,
    esFinDeTrimestre: semanaDelTrim === SEMANAS_POR_TRIMESTRE - 1,
    esFinDeAnio: semanaDelAnio === SEMANAS_POR_ANIO - 1,
  };
}

export function textoFecha(f: Fecha): string {
  return `semana ${f.semanaDelMes + 1} de ${MESES[f.mes]} ${f.anio}`;
}

export function textoMes(f: Fecha): string {
  return `${MESES[f.mes]} ${f.anio}`;
}

/** Semanas que faltan para el próximo cierre de mes (0 si esta semana cierra el mes). */
export function semanasHastaFinDeMes(f: Fecha): number {
  return f.semanasDelMes - 1 - f.semanaDelMes;
}

/** Fracción de año que representa una semana. */
export const FRACCION_ANIO_SEMANA = 1 / SEMANAS_POR_ANIO;
/** Un sueldo mensual se devenga 12/52 por semana. */
export const MESES_POR_SEMANA = 12 / SEMANAS_POR_ANIO;
