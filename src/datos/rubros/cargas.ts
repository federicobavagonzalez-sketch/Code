// Rubro L1 — Transporte de cargas. Nicho: camiones con semirremolque entre ciudades.
// Valores de referencia: 2026, en dólares de EE. UU. El camión, el leasing y el combustible siguen al dólar; las
// tarifas, a los precios del país.
// Lo propio: el margen es finito (3% a 8%); el combustible y el chofer son dos tercios del costo; lo que mata es volver
// vacío; las tarifas del día suben y bajan con la economía y la cosecha; los contratos dan estabilidad a cambio de
// precio; el camión viejo es barato pero se rompe; y los clientes pagan a 30 o 60 días mientras el gasoil se paga ya.

import type { DatosRubroLogistica } from '../tipos';

export const RUBRO_CARGAS: DatosRubroLogistica = {
  id: 'cargas',
  familia: 'logistica',
  tipo: 'cargas',
  nombre: 'Transporte de cargas',
  nicho: 'Camiones entre ciudades',
  descripcion:
    'Llevás mercadería de una ciudad a otra con camiones con semirremolque. Cobrás por viaje (al precio del día) o con contratos dedicados (precio fijo por un año). El combustible y los choferes son dos tercios del costo, el margen es chico y lo que te come la ganancia es volver vacío. Los clientes pagan a 30 o 60 días; el gasoil, al contado.',
  modelos: [
    { id: 'viajes', nombre: 'Viajes sueltos', descripcion: 'Tomás cargas al precio del día en las bolsas de cargas: ganás más cuando hay mucha carga y sufrís cuando no.' },
    { id: 'dedicado', nombre: 'Contratos dedicados', descripcion: 'Arrancás con un cliente que te da viajes todas las semanas a precio fijo por un año: menos riesgo, menos margen.' },
  ],
  clientes: [
    { id: 'empresas', nombre: 'Fábricas y comercios', descripcion: 'Cargas todo el año, sin grandes picos. Pagan a 60 días.' },
    { id: 'agro', nombre: 'Campo y acopios', descripcion: 'Granos y alimentos: picos fuertes en la cosecha y meses flojos. Pagan a 30 días.' },
  ],
  elasticidad: { barato: -5, intermedio: -4, premium: -3 },
  pesoSegmento: { barato: 0.45, intermedio: 0.4, premium: 0.15 },
  sensibilidad: { economia: 1, tasas: 0.5, tipoDeCambio: 0.6, modas: 0 },
  canales: [
    { id: 'bolsas', nombre: 'Bolsas de cargas', descripcion: 'Aplicaciones y sitios donde las empresas publican viajes: te ven los que cargan seguido.', costoPorContactoUSD: 3, techo: 0.15, demora: 2, construyeMarca: 0.4, nivelPrecio: 'servicios' },
    { id: 'visitas', nombre: 'Visitas a empresas', descripcion: 'Ir a ver a los jefes de logística de fábricas y acopios: lento, pero de ahí salen los contratos.', costoPorContactoUSD: 40, techo: 0.05, demora: 6, construyeMarca: 1, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'operaciones', nombre: 'Jefe de tráfico', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Arma los viajes, busca cargas para la vuelta y planifica el taller.', efecto: 'Menos kilómetros vacíos y menos camiones parados.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Contratos con fábricas, acopios y cadenas.', efecto: 'Más contratos, a mejor precio, y más renovaciones.' },
    { id: 'finanzas', nombre: 'Director de finanzas', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Cobranzas, combustible y financiación de la flota.', efecto: 'Cobrás antes y el combustible fijado sale más barato.' },
  ],
  areas: [
    { id: 'choferes', nombre: 'Choferes', puesto: 'chofer', descripcion: 'Uno por camión. Cuando falta un chofer, el camión queda parado. Están en el convenio del gremio de camioneros.', rotacionAnual: 0.3, semanasContratar: 4, semanasAprendizaje: 8, productividadInicial: 0.8, escasez: 0.5 },
    { id: 'trafico', nombre: 'Tráfico y despacho', puesto: 'operadorTrafico', descripcion: 'Arman los viajes, consiguen cargas de vuelta y siguen a cada camión. Uno cada unos 8 camiones.', rotacionAnual: 0.2, semanasContratar: 4, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 0.3 },
    { id: 'comercial', nombre: 'Ventas', puesto: 'vendedorEmpresas', descripcion: 'Buscan contratos con empresas: ventas lentas pero de un año.', rotacionAnual: 0.25, semanasContratar: 6, semanasAprendizaje: 16, productividadInicial: 0.4, escasez: 0.35 },
  ],
  valuacion: {
    metodo: 'Múltiplo del EBITDA',
    descripcion: 'Entre 4 y 6 veces lo que gana antes de amortizaciones; nunca menos que lo que valen los camiones.',
  },
  escala: ['Vos y un camión', 'Una flota chica', 'Transporte con contratos', 'Empresa de transporte regional', 'Una de las grandes del país'],
  nombresCompetidores: ['Transportes del Litoral', 'Rutas Australes', 'Expreso Ceibo', 'Cargas Pampeanas', 'Expreso Andino', 'Logística Quebracho', 'Fletes del Centro', 'Transportes La Huella'],
  ajusteSegmento: {
    barato: { precio: 0.94, costo: 0.92, calidadEsperada: 55 },
    intermedio: { precio: 1, costo: 1, calidadEsperada: 65 },
    premium: { precio: 1.22, costo: 1.18, calidadEsperada: 78 },
  },
  vehiculos: [
    { id: 'semi', nombre: 'Camión con semirremolque', descripcion: 'Tractor y semirremolque de 28 toneladas. Hace hasta unos 3.300 km por semana con un chofer (las horas de manejo tienen límite).', capacidad: 28, precioNuevoUSD: 170_000, precioUsadoUSD: 68_000, edadUsado: 8, leasingMesUSD: 3_300, consumo: 0.36, mantenimientoUSD: 0.12, seguroMesUSD: 1_000, usoSemanaMax: 3_300, vidaUtilAnios: 12, personal: 1 },
  ],
  combustibleLitroUSD: { AR: 1.05, US: 1.0 },
  volatilidadCombustible: 0.03,
  primaCobertura: 0.05,
  tarifaKmUSD: { AR: 1.45, US: 1.55 },
  rutasCarga: {
    AR: [
      { id: 'ba-rosario', nombre: 'Buenos Aires – Rosario', km: 300, cargasSemana: 90, vuelta: 0.75, peajesUSD: 25, agro: false, descripcion: 'Corta y con mucha carga en los dos sentidos: muchos viajes por semana, mucha competencia.' },
      { id: 'pergamino-rosario', nombre: 'Pergamino – puertos de Rosario', km: 180, cargasSemana: 130, vuelta: 0.15, peajesUSD: 8, agro: true, descripcion: 'Granos al puerto: explota en la cosecha y se vuelve vacío casi siempre.' },
      { id: 'ba-cordoba', nombre: 'Buenos Aires – Córdoba', km: 700, cargasSemana: 60, vuelta: 0.6, peajesUSD: 45, agro: false, descripcion: 'Industria en las dos puntas: buena carga de vuelta.' },
      { id: 'ba-mendoza', nombre: 'Buenos Aires – Mendoza', km: 1_050, cargasSemana: 40, vuelta: 0.55, peajesUSD: 60, agro: false, descripcion: 'Larga: vino y frutas de vuelta, consumo de ida.' },
      { id: 'ba-neuquen', nombre: 'Buenos Aires – Neuquén (Vaca Muerta)', km: 1_150, cargasSemana: 35, vuelta: 0.25, peajesUSD: 50, agro: false, descripcion: 'Equipos y arena para el petróleo: pagan bien la ida, pero de allá casi no hay nada para traer.' },
      { id: 'ba-tucuman', nombre: 'Buenos Aires – Tucumán', km: 1_250, cargasSemana: 25, vuelta: 0.5, peajesUSD: 55, agro: true, descripcion: 'Azúcar y limones de vuelta en la zafra.' },
    ],
    US: [
      { id: 'dallas-houston', nombre: 'Dallas – Houston', km: 385, cargasSemana: 120, vuelta: 0.7, peajesUSD: 0, agro: false, descripcion: 'Corta y llena en los dos sentidos: mucha competencia.' },
      { id: 'chicago-detroit', nombre: 'Chicago – Detroit', km: 450, cargasSemana: 100, vuelta: 0.65, peajesUSD: 20, agro: false, descripcion: 'Autopartes: cargas regulares de las fábricas.' },
      { id: 'iowa-chicago', nombre: 'Iowa – Chicago (granos y carne)', km: 500, cargasSemana: 70, vuelta: 0.35, peajesUSD: 15, agro: true, descripcion: 'Del campo a la ciudad: picos en la cosecha y vuelta floja.' },
      { id: 'la-phoenix', nombre: 'Los Ángeles – Phoenix', km: 600, cargasSemana: 90, vuelta: 0.45, peajesUSD: 0, agro: false, descripcion: 'Lo que llega al puerto va al desierto; de vuelta, poco.' },
      { id: 'atlanta-miami', nombre: 'Atlanta – Miami', km: 1_060, cargasSemana: 60, vuelta: 0.3, peajesUSD: 30, agro: false, descripcion: 'Florida consume mucho y produce poco: se vuelve vacío.' },
      { id: 'chicago-atlanta', nombre: 'Chicago – Atlanta', km: 1_150, cargasSemana: 50, vuelta: 0.6, peajesUSD: 25, agro: false, descripcion: 'Larga y pareja: buena para contratos.' },
    ],
  },
  mercadoUSD: 30_000_000_000,
  calidadCompetidores: [50, 75],
};
