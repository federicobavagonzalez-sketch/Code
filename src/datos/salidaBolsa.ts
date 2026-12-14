// Salir a bolsa: requisitos y costos de cada bolsa, bancos que colocan acciones y SPAC disponibles.
// Números aproximados a los reales (Nueva York: requisitos de cotización, ley de controles internos, comisiones
// de 4% a 7%; Buenos Aires: régimen de oferta pública, mercado chico y comisiones más bajas). Votos múltiples:
// la ley argentina permite hasta 5 votos por acción; en Nueva York se ven hasta 10. La regla del dólar mínimo es la
// de las bolsas de Nueva York (30 ruedas debajo, 180 días para corregir). Bancos y SPAC inventados.

import type { DatosBancoColocador, DatosSalidaBolsa, DatosSpac, PaisId } from './tipos';

export const SALIDA_BOLSA: Record<PaisId, DatosSalidaBolsa> = {
  AR: {
    pais: 'AR',
    ventasMinUSD: 8_000_000,
    valorMinUSD: 20_000_000,
    biotec: { madurez: 0.75, pipelineUSD: 60_000_000 },
    auditoria: { semanas: 16, costoUSD: 150_000 },
    finanzas: { semanas: 6, sueldoAnualUSD: 140_000 },
    independientes: { cantidad: 2, semanas: 6, costoAnualUSD: 30_000 },
    controles: { semanas: 13, costoUSD: 200_000 },
    legalesUSD: 350_000,
    semanasRegulador: 10,
    costoAnualUSD: 450_000,
    votosMultiples: 5,
    descuentoVotoMultiple: 0.04,
    emision: { comision: 0.02, descuento: 0.06 },
    precioMinimoUSD: 0,
    valorMinimoCotizarUSD: 2_000_000,
    semanasParaCorregir: 26,
    lockUpSemanas: 26,
    descuentoRango: 0.82,
    listadoDirecto: false,
    spac: false,
    directoVentasMinUSD: 0,
    directoCostoUSD: 0,
  },
  US: {
    pais: 'US',
    ventasMinUSD: 40_000_000,
    valorMinUSD: 250_000_000,
    biotec: { madurez: 0.5, pipelineUSD: 200_000_000 },
    auditoria: { semanas: 26, costoUSD: 1_500_000 },
    finanzas: { semanas: 8, sueldoAnualUSD: 650_000 },
    independientes: { cantidad: 3, semanas: 8, costoAnualUSD: 280_000 },
    controles: { semanas: 26, costoUSD: 2_500_000 },
    legalesUSD: 4_000_000,
    semanasRegulador: 12,
    costoAnualUSD: 4_000_000,
    votosMultiples: 10,
    descuentoVotoMultiple: 0.06,
    emision: { comision: 0.035, descuento: 0.05 },
    precioMinimoUSD: 1,
    valorMinimoCotizarUSD: 15_000_000,
    semanasParaCorregir: 26,
    lockUpSemanas: 26,
    descuentoRango: 0.85,
    listadoDirecto: true,
    spac: true,
    directoVentasMinUSD: 300_000_000,
    directoCostoUSD: 25_000_000,
  },
};

export const BANCOS_COLOCADORES: DatosBancoColocador[] = [
  { id: 'halberd', nombre: 'Halberd & Crane', descripcion: 'El banco de inversión más grande de Nueva York: sus analistas mueven el mercado y sus clientes compran lo que recomienda.', paises: ['US'], comision: 0.07, demanda: 1.35, minimoUSD: 150_000_000 },
  { id: 'ostrander', nombre: 'Ostrander Brothers', descripcion: 'Banco de inversión grande con mucha historia en salidas de empresas de tecnología y salud.', paises: ['US'], comision: 0.065, demanda: 1.25, minimoUSD: 100_000_000 },
  { id: 'baywater', nombre: 'Baywater Securities', descripcion: 'Banco mediano: se ocupa de empresas más chicas y cobra algo menos, pero llega a menos inversores.', paises: ['US'], comision: 0.055, demanda: 1, minimoUSD: 30_000_000 },
  { id: 'kettering', nombre: 'Kettering Capital Markets', descripcion: 'Banco chico especializado en salidas chicas y biotecnológicas. Barato, pero con poca llegada.', paises: ['US'], comision: 0.045, demanda: 0.78, minimoUSD: 5_000_000 },
  { id: 'cordillera-valores', nombre: 'Cordillera Valores', descripcion: 'La sociedad de bolsa del banco más grande del país: llega a los fondos comunes y a las aseguradoras.', paises: ['AR'], comision: 0.03, demanda: 1.2, minimoUSD: 10_000_000 },
  { id: 'plaza-mayo', nombre: 'Plaza de Mayo Bursátil', descripcion: 'Agente de bolsa mediano con clientes particulares y algunas cajas de jubilación provinciales.', paises: ['AR'], comision: 0.022, demanda: 1, minimoUSD: 2_000_000 },
  { id: 'rio-uruguay', nombre: 'Río Uruguay Inversiones', descripcion: 'Agente chico del Litoral. Cobra poco y acepta cualquier tamaño, pero vende poco.', paises: ['AR'], comision: 0.015, demanda: 0.75, minimoUSD: 0 },
];

export const SPACS: DatosSpac[] = [
  { id: 'meridian-acq', nombre: 'Meridian Acquisition Corp.', patrocinador: 'un ex gerente de un fondo de tecnología', cajaUSD: 250_000_000, promote: 0.2, sectores: ['tecnologia', 'finanzas'] },
  { id: 'northgate', nombre: 'Northgate Growth Holdings', patrocinador: 'un fondo de inversión mediano', cajaUSD: 180_000_000, promote: 0.2, sectores: [] },
  { id: 'helix-bio', nombre: 'Helix Life Sciences Acquisition', patrocinador: 'un grupo de médicos e inversores de salud', cajaUSD: 150_000_000, promote: 0.2, sectores: ['salud'] },
  { id: 'cobalt-energy', nombre: 'Cobalt Transition Partners', patrocinador: 'ex ejecutivos de una petrolera', cajaUSD: 300_000_000, promote: 0.2, sectores: ['energia', 'transporte', 'industria'] },
  { id: 'summit-consumer', nombre: 'Summit Consumer Acquisition', patrocinador: 'una ex directora de una cadena de tiendas', cajaUSD: 120_000_000, promote: 0.2, sectores: ['consumo', 'medios', 'servicios'] },
];

/** Fondos activistas (inventados): compran una parte de empresas que cotizan y presionan para cambiar cosas. */
export const ACTIVISTAS: { nombre: string; paises: PaisId[]; estilo: string }[] = [
  { nombre: 'Ironvale Capital', paises: ['US'], estilo: 'Pide recompras y dividendos cuando ve plata quieta en la caja.' },
  { nombre: 'Starke Partners', paises: ['US'], estilo: 'Busca empresas que gastan de más y exige recortes.' },
  { nombre: 'Pemberton Value', paises: ['US'], estilo: 'Pide lugares en el directorio para cambiar la estrategia.' },
  { nombre: 'Harlan & Voss', paises: ['US'], estilo: 'Pelea en la asamblea sin miedo: hace campañas públicas contra los gerentes.' },
  { nombre: 'Cerro Alto Inversiones', paises: ['AR'], estilo: 'Compra empresas baratas de la bolsa porteña y pide que repartan la caja.' },
  { nombre: 'Fondo Pampa Valor', paises: ['AR'], estilo: 'Exige ordenar los costos y entra al directorio si no le hacen caso.' },
];
