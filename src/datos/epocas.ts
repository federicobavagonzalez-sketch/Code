// Épocas: años en que se puede empezar y la historia económica aproximada de cada país desde 1980.
// Valores redondeados a propósito, de órdenes de magnitud públicos (índices de precios, tipo de cambio
// oficial a fin de año, tasa de la Reserva Federal, recesiones fechadas). No son exactos: alcanzan para
// que cada época se sienta como fue. Desde 2026 en adelante la economía sigue sola (aleatoria con semilla).

import type { PaisId } from './tipos';

export interface DatosEpoca {
  anio: number;
  nombre: string;
  descripcion: string;
}

/** Años en que se puede empezar una partida. */
export const EPOCAS: DatosEpoca[] = [
  { anio: 1980, nombre: '1980', descripcion: 'Sin internet ni celulares. En EE. UU., tasas altísimas para frenar la inflación; en la Argentina, inflación alta y una crisis de deuda en camino.' },
  { anio: 1990, nombre: '1990', descripcion: 'La Argentina sale de la hiperinflación y en 1991 ata el peso al dólar. Las computadoras personales se vuelven comunes; internet está por llegar.' },
  { anio: 2000, nombre: '2000', descripcion: 'Explota la burbuja de las punto com. La Argentina entra en su peor crisis: corralito y devaluación en 2002.' },
  { anio: 2010, nombre: '2010', descripcion: 'Smartphones, nube y redes sociales. Tasas en cero en EE. UU.; en la Argentina, inflación de 25% y cepo al dólar.' },
  { anio: 2026, nombre: 'Hoy (2026)', descripcion: 'El presente: inteligencia artificial, autos eléctricos y energía solar barata. La economía de acá en adelante no la conoce nadie.' },
];

export const ANIO_PRESENTE = 2026;

/** Datos de un año (valores de diciembre, salvo que se diga otra cosa). */
export interface AnioHistorico {
  anio: number;
  /** Inflación de ese año (diciembre contra diciembre). */
  inflacion: number;
  /** Tasa de interés base promedio del año. */
  tasa?: number;
  /** Clima de mercado para empresas tecnológicas (solo EE. UU.; 1 = normal, > 1 euforia, < 1 sequía). */
  humorTecnologia?: number;
}

/** Punto del tipo de cambio: unidades de la moneda de ese momento por dólar. Entre dos puntos, el dólar sube parejo. */
export interface PuntoDolar {
  anio: number;
  /** 0 = enero … 11 = diciembre. */
  mes: number;
  valor: number;
}

/** Cambio de moneda histórico: desde ese mes, `factor` unidades viejas son 1 nueva. */
export interface CambioMonedaHistorico {
  anio: number;
  mes: number;
  factor: number;
  /** Nombre de la moneda nueva. */
  nombre: string;
}

/** Recesión fechada (de mes a mes, incluidos). `fuerza` 1 = normal, 2 = muy profunda. */
export interface RecesionHistorica {
  desde: { anio: number; mes: number };
  hasta: { anio: number; mes: number };
  fuerza: number;
  titulo: string;
  texto: string;
}

/** Suceso histórico que sale en el diario en su fecha (y a veces mueve algo). */
export interface HitoHistorico {
  anio: number;
  mes: number;
  titulo: string;
  texto: string;
  /** Golpe al ánimo de los inversores del país (negativo = se asustan). */
  humor?: number;
}

export interface HistoriaPais {
  /** Moneda vigente en cada año de inicio posible (la del 1 de enero). */
  monedaEn: { desde: number; nombre: string }[];
  /** Inflación, tasa y clima de cada año. */
  anios: AnioHistorico[];
  dolar?: PuntoDolar[];
  cambiosDeMoneda?: CambioMonedaHistorico[];
  recesiones: RecesionHistorica[];
  hitos: HitoHistorico[];
  /**
   * Qué tan caro está el país en dólares, respecto de 2026 (1 = igual; 1,5 = 50% más caro). Con esto se arma
   * el nivel de precios inicial de cada época (por ejemplo, la Argentina de la convertibilidad era cara en dólares).
   */
  caroEnDolares: Record<number, number>;
}

/** Índice de precios de EE. UU. (promedio de cada año; 2026 = 1). */
export const PRECIOS_US: Record<number, number> = {
  1980: 0.25, 1981: 0.275, 1982: 0.292, 1983: 0.302, 1984: 0.315, 1985: 0.326, 1986: 0.332, 1987: 0.344, 1988: 0.358, 1989: 0.376,
  1990: 0.396, 1991: 0.413, 1992: 0.425, 1993: 0.438, 1994: 0.449, 1995: 0.462, 1996: 0.475, 1997: 0.486, 1998: 0.494, 1999: 0.505,
  2000: 0.522, 2001: 0.537, 2002: 0.545, 2003: 0.558, 2004: 0.572, 2005: 0.592, 2006: 0.611, 2007: 0.628, 2008: 0.652, 2009: 0.65,
  2010: 0.661, 2011: 0.682, 2012: 0.696, 2013: 0.706, 2014: 0.717, 2015: 0.718, 2016: 0.727, 2017: 0.743, 2018: 0.761, 2019: 0.775,
  2020: 0.784, 2021: 0.821, 2022: 0.887, 2023: 0.923, 2024: 0.951, 2025: 0.976, 2026: 1,
};

export const HISTORIA: Record<PaisId, HistoriaPais> = {
  US: {
    monedaEn: [{ desde: 1980, nombre: 'dólares' }],
    anios: [
      { anio: 1980, inflacion: 0.125, tasa: 0.134, humorTecnologia: 0.6 },
      { anio: 1981, inflacion: 0.089, tasa: 0.164, humorTecnologia: 0.6 },
      { anio: 1982, inflacion: 0.038, tasa: 0.123, humorTecnologia: 0.75 },
      { anio: 1983, inflacion: 0.038, tasa: 0.091, humorTecnologia: 1.2 },
      { anio: 1984, inflacion: 0.039, tasa: 0.102, humorTecnologia: 0.8 },
      { anio: 1985, inflacion: 0.038, tasa: 0.081, humorTecnologia: 0.85 },
      { anio: 1986, inflacion: 0.011, tasa: 0.068, humorTecnologia: 0.95 },
      { anio: 1987, inflacion: 0.044, tasa: 0.067, humorTecnologia: 0.85 },
      { anio: 1988, inflacion: 0.044, tasa: 0.076, humorTecnologia: 0.8 },
      { anio: 1989, inflacion: 0.046, tasa: 0.092, humorTecnologia: 0.9 },
      { anio: 1990, inflacion: 0.061, tasa: 0.081, humorTecnologia: 0.8 },
      { anio: 1991, inflacion: 0.031, tasa: 0.057, humorTecnologia: 1 },
      { anio: 1992, inflacion: 0.029, tasa: 0.035, humorTecnologia: 1 },
      { anio: 1993, inflacion: 0.027, tasa: 0.03, humorTecnologia: 1.1 },
      { anio: 1994, inflacion: 0.027, tasa: 0.042, humorTecnologia: 1 },
      { anio: 1995, inflacion: 0.025, tasa: 0.058, humorTecnologia: 1.3 },
      { anio: 1996, inflacion: 0.033, tasa: 0.053, humorTecnologia: 1.5 },
      { anio: 1997, inflacion: 0.017, tasa: 0.055, humorTecnologia: 1.7 },
      { anio: 1998, inflacion: 0.016, tasa: 0.054, humorTecnologia: 1.9 },
      { anio: 1999, inflacion: 0.027, tasa: 0.05, humorTecnologia: 2.2 },
      { anio: 2000, inflacion: 0.034, tasa: 0.062, humorTecnologia: 1.4 },
      { anio: 2001, inflacion: 0.016, tasa: 0.039, humorTecnologia: 0.6 },
      { anio: 2002, inflacion: 0.024, tasa: 0.017, humorTecnologia: 0.45 },
      { anio: 2003, inflacion: 0.019, tasa: 0.011, humorTecnologia: 0.7 },
      { anio: 2004, inflacion: 0.033, tasa: 0.014, humorTecnologia: 0.9 },
      { anio: 2005, inflacion: 0.034, tasa: 0.032, humorTecnologia: 0.95 },
      { anio: 2006, inflacion: 0.025, tasa: 0.05, humorTecnologia: 1 },
      { anio: 2007, inflacion: 0.041, tasa: 0.05, humorTecnologia: 1.05 },
      { anio: 2008, inflacion: 0.001, tasa: 0.019, humorTecnologia: 0.6 },
      { anio: 2009, inflacion: 0.027, tasa: 0.002, humorTecnologia: 0.65 },
      { anio: 2010, inflacion: 0.015, tasa: 0.002, humorTecnologia: 0.9 },
      { anio: 2011, inflacion: 0.03, tasa: 0.001, humorTecnologia: 1 },
      { anio: 2012, inflacion: 0.017, tasa: 0.001, humorTecnologia: 1 },
      { anio: 2013, inflacion: 0.015, tasa: 0.001, humorTecnologia: 1.2 },
      { anio: 2014, inflacion: 0.008, tasa: 0.001, humorTecnologia: 1.3 },
      { anio: 2015, inflacion: 0.007, tasa: 0.001, humorTecnologia: 1.3 },
      { anio: 2016, inflacion: 0.021, tasa: 0.004, humorTecnologia: 1.2 },
      { anio: 2017, inflacion: 0.021, tasa: 0.01, humorTecnologia: 1.4 },
      { anio: 2018, inflacion: 0.019, tasa: 0.018, humorTecnologia: 1.35 },
      { anio: 2019, inflacion: 0.023, tasa: 0.022, humorTecnologia: 1.45 },
      { anio: 2020, inflacion: 0.014, tasa: 0.004, humorTecnologia: 1.8 },
      { anio: 2021, inflacion: 0.07, tasa: 0.001, humorTecnologia: 2.1 },
      { anio: 2022, inflacion: 0.065, tasa: 0.017, humorTecnologia: 0.8 },
      { anio: 2023, inflacion: 0.034, tasa: 0.05, humorTecnologia: 1.1 },
      { anio: 2024, inflacion: 0.029, tasa: 0.051, humorTecnologia: 1.3 },
      { anio: 2025, inflacion: 0.027, tasa: 0.042, humorTecnologia: 1.2 },
      { anio: 2026, inflacion: 0.025, tasa: 0.036, humorTecnologia: 1 },
    ],
    recesiones: [
      { desde: { anio: 1980, mes: 0 }, hasta: { anio: 1980, mes: 6 }, fuerza: 1, titulo: 'EE. UU. entra en recesión', texto: 'La Reserva Federal subió las tasas por encima del 15% para frenar la inflación y la economía se frena en seco.' },
      { desde: { anio: 1981, mes: 6 }, hasta: { anio: 1982, mes: 10 }, fuerza: 1.5, titulo: 'Recesión dura en EE. UU.', texto: 'Con tasas cerca del 20%, cierran fábricas y el desempleo pasa el 10%. Es el precio de bajar la inflación.' },
      { desde: { anio: 1990, mes: 6 }, hasta: { anio: 1991, mes: 2 }, fuerza: 0.8, titulo: 'EE. UU. entra en recesión', texto: 'La crisis de las cajas de ahorro y la suba del petróleo por la guerra del Golfo frenan la economía.' },
      { desde: { anio: 2001, mes: 2 }, hasta: { anio: 2001, mes: 10 }, fuerza: 0.8, titulo: 'EE. UU. entra en recesión', texto: 'Tras la explosión de la burbuja de las punto com, las empresas recortan inversiones. Los atentados de septiembre agravan el golpe.' },
      { desde: { anio: 2007, mes: 11 }, hasta: { anio: 2009, mes: 5 }, fuerza: 1.8, titulo: 'Gran Recesión: estalla la crisis de las hipotecas', texto: 'Los bancos que prestaron a quien no podía pagar se hunden. El crédito se corta en todo el mundo y la economía cae como no pasaba desde 1930.' },
      { desde: { anio: 2020, mes: 1 }, hasta: { anio: 2020, mes: 4 }, fuerza: 2, titulo: 'Pandemia: la economía se detiene', texto: 'Con la gente encerrada en sus casas, cierran comercios, restaurantes y viajes. Lo digital, el delivery y las compras online se disparan.' },
    ],
    hitos: [
      { anio: 1987, mes: 9, titulo: 'Lunes negro: la bolsa cae 22% en un día', texto: 'La mayor caída diaria de la historia de Wall Street. Los inversores se asustan, aunque la economía sigue creciendo.', humor: -0.25 },
      { anio: 1995, mes: 7, titulo: 'Furor por internet: una empresa de navegadores sale a bolsa y vuela', texto: 'Empieza la fiebre por las empresas de internet. Los inversores ponen plata en cualquier cosa que termine en ".com".', humor: 0.1 },
      { anio: 2000, mes: 2, titulo: 'Explota la burbuja de las punto com', texto: 'Las acciones tecnológicas empiezan a caer y no paran: en dos años pierden casi el 80%. Muchas startups se quedan sin plata.', humor: -0.2 },
      { anio: 2001, mes: 8, titulo: 'Atentados en Nueva York', texto: 'La bolsa cierra cuatro días. Los viajes y el turismo caen fuerte por meses.', humor: -0.15 },
      { anio: 2008, mes: 8, titulo: 'Quiebra uno de los mayores bancos de inversión', texto: 'El pánico se apodera de los mercados: los bancos dejan de prestarse entre sí y las bolsas caen en todo el mundo.', humor: -0.3 },
      { anio: 2022, mes: 2, titulo: 'La Reserva Federal empieza a subir las tasas', texto: 'Con la inflación más alta en 40 años, la tasa pasa de casi 0 a más de 5% en poco más de un año. Las tecnológicas que no ganan plata se desploman.', humor: -0.1 },
    ],
    caroEnDolares: { 1980: 1, 1990: 1, 2000: 1, 2010: 1, 2026: 1 },
  },
  AR: {
    monedaEn: [
      { desde: 1980, nombre: 'pesos ley 18.188' },
      { desde: 1984, nombre: 'pesos argentinos' },
      { desde: 1986, nombre: 'australes' },
      { desde: 1992, nombre: 'pesos' },
    ],
    anios: [
      { anio: 1980, inflacion: 0.88 },
      { anio: 1981, inflacion: 1.31 },
      { anio: 1982, inflacion: 2.09 },
      { anio: 1983, inflacion: 4.34 },
      { anio: 1984, inflacion: 6.88 },
      { anio: 1985, inflacion: 3.85 },
      { anio: 1986, inflacion: 0.82 },
      { anio: 1987, inflacion: 1.75 },
      { anio: 1988, inflacion: 3.88 },
      { anio: 1989, inflacion: 49.2 },
      { anio: 1990, inflacion: 13.4 },
      { anio: 1991, inflacion: 0.84 },
      { anio: 1992, inflacion: 0.175 },
      { anio: 1993, inflacion: 0.074 },
      { anio: 1994, inflacion: 0.039 },
      { anio: 1995, inflacion: 0.016 },
      { anio: 1996, inflacion: 0.001 },
      { anio: 1997, inflacion: 0.003 },
      { anio: 1998, inflacion: 0.007 },
      { anio: 1999, inflacion: -0.018 },
      { anio: 2000, inflacion: -0.007 },
      { anio: 2001, inflacion: -0.015 },
      { anio: 2002, inflacion: 0.41 },
      { anio: 2003, inflacion: 0.037 },
      { anio: 2004, inflacion: 0.061 },
      { anio: 2005, inflacion: 0.123 },
      { anio: 2006, inflacion: 0.098 },
      { anio: 2007, inflacion: 0.2 },
      { anio: 2008, inflacion: 0.23 },
      { anio: 2009, inflacion: 0.15 },
      { anio: 2010, inflacion: 0.25 },
      { anio: 2011, inflacion: 0.23 },
      { anio: 2012, inflacion: 0.25 },
      { anio: 2013, inflacion: 0.28 },
      { anio: 2014, inflacion: 0.38 },
      { anio: 2015, inflacion: 0.27 },
      { anio: 2016, inflacion: 0.4 },
      { anio: 2017, inflacion: 0.25 },
      { anio: 2018, inflacion: 0.48 },
      { anio: 2019, inflacion: 0.54 },
      { anio: 2020, inflacion: 0.36 },
      { anio: 2021, inflacion: 0.51 },
      { anio: 2022, inflacion: 0.95 },
      { anio: 2023, inflacion: 2.11 },
      { anio: 2024, inflacion: 1.18 },
      { anio: 2025, inflacion: 0.31 },
      { anio: 2026, inflacion: 0.24 },
    ],
    // Dólar oficial, en la moneda de cada momento (los cambios de moneda están abajo).
    dolar: [
      { anio: 1979, mes: 11, valor: 1_600 },
      { anio: 1980, mes: 11, valor: 1_990 },
      { anio: 1981, mes: 1, valor: 2_400 },
      { anio: 1981, mes: 3, valor: 4_200 },
      { anio: 1981, mes: 11, valor: 10_500 },
      { anio: 1982, mes: 6, valor: 30_000 },
      { anio: 1982, mes: 11, valor: 50_000 },
      { anio: 1983, mes: 4, valor: 90_000 },
      // junio de 1983: peso argentino (10.000 pesos ley = 1 peso argentino)
      { anio: 1983, mes: 5, valor: 10 },
      { anio: 1983, mes: 11, valor: 23 },
      { anio: 1984, mes: 11, valor: 180 },
      { anio: 1985, mes: 4, valor: 650 },
      // junio de 1985: austral (1.000 pesos argentinos = 1 austral), Plan Austral
      { anio: 1985, mes: 5, valor: 0.8 },
      { anio: 1985, mes: 11, valor: 0.83 },
      { anio: 1986, mes: 11, valor: 1.25 },
      { anio: 1987, mes: 11, valor: 3.8 },
      { anio: 1988, mes: 11, valor: 14 },
      { anio: 1989, mes: 1, valor: 20 },
      { anio: 1989, mes: 4, valor: 200 },
      { anio: 1989, mes: 6, valor: 650 },
      { anio: 1989, mes: 11, valor: 1_800 },
      { anio: 1990, mes: 2, valor: 5_500 },
      { anio: 1990, mes: 11, valor: 5_600 },
      { anio: 1991, mes: 2, valor: 10_000 },
      { anio: 1991, mes: 11, valor: 10_000 },
      // enero de 1992: peso (10.000 australes = 1 peso), uno a uno con el dólar
      { anio: 1992, mes: 0, valor: 1 },
      { anio: 2001, mes: 11, valor: 1 },
      { anio: 2002, mes: 0, valor: 1.4 },
      { anio: 2002, mes: 5, valor: 3.8 },
      { anio: 2002, mes: 11, valor: 3.37 },
      { anio: 2003, mes: 11, valor: 2.93 },
      { anio: 2004, mes: 11, valor: 2.97 },
      { anio: 2005, mes: 11, valor: 3.03 },
      { anio: 2006, mes: 11, valor: 3.06 },
      { anio: 2007, mes: 11, valor: 3.15 },
      { anio: 2008, mes: 11, valor: 3.45 },
      { anio: 2009, mes: 11, valor: 3.8 },
      { anio: 2010, mes: 11, valor: 3.98 },
      { anio: 2011, mes: 11, valor: 4.3 },
      { anio: 2012, mes: 11, valor: 4.9 },
      { anio: 2013, mes: 11, valor: 6.5 },
      { anio: 2014, mes: 0, valor: 8 },
      { anio: 2014, mes: 11, valor: 8.5 },
      { anio: 2015, mes: 10, valor: 9.6 },
      { anio: 2015, mes: 11, valor: 13 },
      { anio: 2016, mes: 11, valor: 15.9 },
      { anio: 2017, mes: 11, valor: 18.6 },
      { anio: 2018, mes: 3, valor: 20.5 },
      { anio: 2018, mes: 8, valor: 39 },
      { anio: 2018, mes: 11, valor: 37.7 },
      { anio: 2019, mes: 6, valor: 43 },
      { anio: 2019, mes: 7, valor: 57 },
      { anio: 2019, mes: 11, valor: 60 },
      { anio: 2020, mes: 11, valor: 84 },
      { anio: 2021, mes: 11, valor: 103 },
      { anio: 2022, mes: 11, valor: 177 },
      { anio: 2023, mes: 10, valor: 360 },
      { anio: 2023, mes: 11, valor: 808 },
      { anio: 2024, mes: 11, valor: 1_032 },
      { anio: 2025, mes: 11, valor: 1_450 },
      { anio: 2026, mes: 11, valor: 1_800 },
    ],
    cambiosDeMoneda: [
      { anio: 1983, mes: 5, factor: 10_000, nombre: 'pesos argentinos' },
      { anio: 1985, mes: 5, factor: 1_000, nombre: 'australes' },
      { anio: 1992, mes: 0, factor: 10_000, nombre: 'pesos' },
    ],
    recesiones: [
      { desde: { anio: 1981, mes: 3 }, hasta: { anio: 1982, mes: 11 }, fuerza: 1.4, titulo: 'Argentina entra en recesión', texto: 'Se termina la "plata dulce": devaluaciones en serie, bancos que quiebran y una deuda externa que no se puede pagar.' },
      { desde: { anio: 1985, mes: 0 }, hasta: { anio: 1985, mes: 8 }, fuerza: 1, titulo: 'Argentina entra en recesión', texto: 'La inflación pasa el 600% anual y la actividad cae. El gobierno prepara un plan para frenarla.' },
      { desde: { anio: 1988, mes: 5 }, hasta: { anio: 1990, mes: 5 }, fuerza: 1.8, titulo: 'Argentina entra en una crisis profunda', texto: 'El plan antiinflacionario se derrumba. Los precios cambian varias veces por día y nadie quiere tener australes.' },
      { desde: { anio: 1995, mes: 0 }, hasta: { anio: 1995, mes: 11 }, fuerza: 1, titulo: 'Efecto Tequila: Argentina entra en recesión', texto: 'La crisis de México hace que se vaya plata de los bancos argentinos. Sube el desempleo, aunque el uno a uno resiste.' },
      { desde: { anio: 1998, mes: 8 }, hasta: { anio: 2002, mes: 5 }, fuerza: 2, titulo: 'Argentina entra en una recesión larga', texto: 'Con el peso atado al dólar y Brasil que devalúa, la Argentina pierde competitividad. La deuda crece y el crédito se corta.' },
      { desde: { anio: 2009, mes: 0 }, hasta: { anio: 2009, mes: 8 }, fuerza: 1, titulo: 'La crisis mundial llega a la Argentina', texto: 'Caen las exportaciones y los precios de los granos. La actividad se frena por unos meses.' },
      { desde: { anio: 2012, mes: 0 }, hasta: { anio: 2012, mes: 8 }, fuerza: 0.7, titulo: 'Argentina entra en recesión', texto: 'Con el cepo al dólar faltan insumos importados y la economía se frena.' },
      { desde: { anio: 2014, mes: 0 }, hasta: { anio: 2014, mes: 11 }, fuerza: 0.9, titulo: 'Argentina entra en recesión', texto: 'Una devaluación en enero acelera la inflación y enfría el consumo.' },
      { desde: { anio: 2016, mes: 0 }, hasta: { anio: 2016, mes: 8 }, fuerza: 0.8, titulo: 'Argentina entra en recesión', texto: 'La salida del cepo y la suba de tarifas golpean el consumo por unos meses.' },
      { desde: { anio: 2018, mes: 3 }, hasta: { anio: 2019, mes: 11 }, fuerza: 1.3, titulo: 'Argentina entra en recesión', texto: 'Una sequía histórica y una corrida contra el peso: el dólar se duplica y el país vuelve a pedir ayuda al FMI.' },
      { desde: { anio: 2020, mes: 2 }, hasta: { anio: 2020, mes: 11 }, fuerza: 2, titulo: 'Pandemia: la Argentina entra en cuarentena', texto: 'Una de las cuarentenas más largas del mundo. Cierran comercios y restaurantes; lo digital y el delivery crecen.' },
      { desde: { anio: 2023, mes: 2 }, hasta: { anio: 2024, mes: 5 }, fuerza: 1.2, titulo: 'Argentina entra en recesión', texto: 'Otra sequía, inflación de tres dígitos y un ajuste fuerte para frenarla.' },
    ],
    hitos: [
      { anio: 1982, mes: 3, titulo: 'Guerra de Malvinas', texto: 'El país entra en guerra con el Reino Unido. Se cortan créditos y el dólar se dispara.', humor: -0.2 },
      { anio: 1983, mes: 9, titulo: 'Vuelve la democracia', texto: 'Asume un gobierno elegido por el voto. Hay esperanza, pero también una deuda enorme y una inflación de cuatro dígitos a la vuelta.', humor: 0.1 },
      { anio: 1985, mes: 5, titulo: 'Plan Austral: nace una moneda nueva', texto: 'Se congelan precios y sueldos y la inflación baja de golpe. Por un tiempo, vuelve el crédito.', humor: 0.15 },
      { anio: 1989, mes: 1, titulo: 'Hiperinflación', texto: 'Los precios suben más del 100% en un mes. Los comercios remarcan varias veces por día y los sueldos no alcanzan. Lo que tengas en australes se evapora.', humor: -0.3 },
      { anio: 1990, mes: 0, titulo: 'Plan Bonex: los plazos fijos se cambian por bonos', texto: 'El gobierno cambia los depósitos a plazo por bonos a diez años. Quien tenía la plata en el banco no la puede sacar.', humor: -0.2 },
      { anio: 1991, mes: 3, titulo: 'Convertibilidad: un peso, un dólar', texto: 'Por ley, la moneda queda atada al dólar. La inflación desaparece en meses, vuelve el crédito y llegan los inversores. Importar se vuelve barato.', humor: 0.3 },
      { anio: 2001, mes: 11, titulo: 'Corralito y caída del gobierno', texto: 'Los bancos no dejan sacar más de 250 pesos por semana. Hay saqueos, cae el gobierno y el país deja de pagar su deuda.', humor: -0.4 },
      { anio: 2002, mes: 0, titulo: 'Fin del uno a uno: el peso se devalúa', texto: 'El dólar pasa de 1 a casi 4 pesos en seis meses. Las deudas en dólares se vuelven impagables y los depósitos se pesifican.', humor: -0.2 },
      { anio: 2011, mes: 9, titulo: 'Cepo al dólar', texto: 'Para comprar dólares hace falta un permiso. Aparece el dólar paralelo ("blue") y se complica importar.', humor: -0.15 },
      { anio: 2015, mes: 11, titulo: 'Se levanta el cepo', texto: 'El dólar oficial salta 40% en un día al unificarse con el paralelo. Los inversores vuelven a mirar a la Argentina.', humor: 0.15 },
      { anio: 2019, mes: 7, titulo: 'Las elecciones primarias sacuden el mercado', texto: 'El dólar sube 30% en un día, las acciones argentinas caen más del 40% y vuelve el cepo.', humor: -0.3 },
      { anio: 2023, mes: 11, titulo: 'Devaluación fuerte y ajuste', texto: 'El dólar oficial pasa de 360 a 800 pesos. La inflación de un mes pasa el 25%, y después empieza a bajar.', humor: 0.1 },
    ],
    // La Argentina de 1980 ("plata dulce") y la de la convertibilidad estaban caras en dólares; la de 1990, muy barata.
    caroEnDolares: { 1980: 1.6, 1990: 0.55, 2000: 1.6, 2010: 1.1, 2026: 1 },
  },
};
