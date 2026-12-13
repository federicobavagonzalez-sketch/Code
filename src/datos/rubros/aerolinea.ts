// Rubro L3 — Aerolínea regional. Nicho: vuelos de cabotaje cortos y medianos.
// Valores de referencia: 2026, en dólares de EE. UU. Los aviones, el alquiler, el mantenimiento y el combustible se
// pagan en dólares; los pasajes, a los precios del país (en la Argentina, una devaluación aprieta).
// Lo propio: cada asiento que sale vacío se pierde; el punto de equilibrio está en 75-80% de ocupación; los pasajes se
// cobran antes de volar (la caja ayuda) pero el costo fijo es enorme; arrancar con un certificado propio lleva más de un
// año, así que se empieza alquilando aviones con tripulación (ACMI), que es caro; y una low cost en tu ruta te baja las
// tarifas de un día para el otro.

import type { DatosRubroLogistica } from '../tipos';

export const RUBRO_AEROLINEA: DatosRubroLogistica = {
  id: 'aerolinea',
  familia: 'logistica',
  tipo: 'aerolinea',
  nombre: 'Aerolínea regional',
  nicho: 'Vuelos de cabotaje',
  descripcion:
    'Vendés pasajes en rutas de cabotaje. Arrancás alquilando aviones con tripulación a otra aerolínea (caro, pero sin esperar); con el certificado propio (más de un año de trámite) alquilás el avión solo y ponés tus pilotos y técnicos. Cada asiento vacío se pierde: el equilibrio está en 75-80% de ocupación. Los pasajes se cobran antes de volar; el combustible y los aviones se pagan en dólares.',
  modelos: [
    { id: 'tradicional', nombre: 'Tradicional', descripcion: 'Equipaje y servicio a bordo incluidos: tarifas más altas y pasajeros que vuelven.' },
    { id: 'lowcost', nombre: 'Low cost', descripcion: 'Tarifa baja y todo lo demás se cobra aparte. Aviones que vuelan más horas por día y más pasajeros que nunca habían volado.' },
  ],
  clientes: [
    { id: 'turistas', nombre: 'Turistas', descripcion: 'Reservan con tiempo y buscan precio. Llenan los aviones en temporada.' },
    { id: 'negocios', nombre: 'Gente de negocios', descripcion: 'Pagan más y a último momento, pero quieren horarios: varias frecuencias por día.' },
  ],
  elasticidad: { barato: -6, intermedio: -5, premium: -4 },
  pesoSegmento: { barato: 0.5, intermedio: 0.38, premium: 0.12 },
  sensibilidad: { economia: 1, tasas: 0.4, tipoDeCambio: 1, modas: 0.2 },
  canales: [
    { id: 'buscadores', nombre: 'Buscadores de vuelos', descripcion: 'Aparecer primero cuando alguien busca la ruta: rinde rápido, pero hay que pagar siempre.', costoPorContactoUSD: 1.2, techo: 0.2, demora: 1, construyeMarca: 0.3, nivelPrecio: 'servicios' },
    { id: 'campanas', nombre: 'Campañas y promociones', descripcion: 'Publicidad de la marca y tarifas de lanzamiento: tarda, pero la gente empieza a buscarte.', costoPorContactoUSD: 0.8, techo: 0.12, demora: 6, construyeMarca: 1, nivelPrecio: 'servicios' },
    { id: 'empresasViajes', nombre: 'Convenios con empresas', descripcion: 'Acuerdos con empresas para que sus empleados vuelen con vos: pasajeros que pagan tarifa completa.', costoPorContactoUSD: 25, techo: 0.04, demora: 8, construyeMarca: 0.6, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'operaciones', nombre: 'Director de operaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Programación de vuelos, tripulaciones y aeropuertos.', efecto: 'Más puntualidad y menos vuelos cancelados.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Tarifas, ventas y gestión de ingresos (cuánto cobrar cada asiento según cuántos quedan).', efecto: 'Más plata por asiento con los mismos pasajeros.' },
    { id: 'finanzas', nombre: 'Director de finanzas', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Combustible, dólares y alquiler de los aviones.', efecto: 'El combustible fijado sale más barato.' },
  ],
  areas: [
    { id: 'tripulacion', nombre: 'Tripulaciones', puesto: 'tripulante', descripcion: 'Pilotos y tripulantes de cabina: unos 12 por avión turbohélice y 16 por jet. Solo con el certificado propio (con los aviones alquilados con tripulación vienen incluidos).', rotacionAnual: 0.12, semanasContratar: 10, semanasAprendizaje: 12, productividadInicial: 0.85, escasez: 0.6 },
    { id: 'tecnicos', nombre: 'Mantenimiento', puesto: 'tecnicoAeronautico', descripcion: 'Técnicos aeronáuticos: 5 por turbohélice y 7 por jet, con el certificado propio.', rotacionAnual: 0.1, semanasContratar: 10, semanasAprendizaje: 16, productividadInicial: 0.7, escasez: 0.6 },
    { id: 'aeropuertos', nombre: 'Aeropuertos', puesto: 'agenteAeropuerto', descripcion: 'Check-in, embarque y rampa: más gente cuantas más salidas por semana.', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 4, productividadInicial: 0.8, escasez: 0.2 },
    { id: 'comercial', nombre: 'Ventas y tarifas', puesto: 'gerenteRevenue', descripcion: 'Arman las tarifas de cada vuelo según cuántos asientos quedan y cuánto falta para salir.', rotacionAnual: 0.2, semanasContratar: 6, semanasAprendizaje: 12, productividadInicial: 0.5, escasez: 0.4 },
  ],
  valuacion: {
    metodo: 'Múltiplo del EBITDA',
    descripcion: 'Entre 4 y 6 veces lo que gana antes de amortizaciones (las aerolíneas son el negocio más riesgoso del transporte).',
  },
  escala: ['Un avión alquilado', 'Una aerolínea chica', 'Certificado propio y varias rutas', 'Aerolínea regional', 'Una de las grandes del país'],
  nombresCompetidores: ['Aerolíneas del Plata', 'Vuelos Cóndor', 'Alas del Sur', 'Andes Air', 'Cielo Austral', 'Aerovía Norte', 'Vuelo Fácil', 'Jet Pampa'],
  ajusteSegmento: {
    barato: { precio: 0.82, costo: 0.9, calidadEsperada: 55 },
    intermedio: { precio: 1, costo: 1, calidadEsperada: 66 },
    premium: { precio: 1.25, costo: 1.15, calidadEsperada: 78 },
  },
  vehiculos: [
    { id: 'turbohelice', nombre: 'Turbohélice de 70 asientos', descripcion: 'Ideal para rutas de hasta dos horas y aeropuertos chicos: gasta poco por hora pero lleva poca gente.', capacidad: 70, precioNuevoUSD: 26_000_000, precioUsadoUSD: 11_000_000, edadUsado: 10, leasingMesUSD: 140_000, acmiHoraUSD: 1_900, consumo: 750, mantenimientoUSD: 430, seguroMesUSD: 15_000, usoSemanaMax: 60, vidaUtilAnios: 25, personal: 12, tecnicos: 5 },
    { id: 'jet', nombre: 'Jet de 180 asientos', descripcion: 'Para rutas largas y con mucha gente: el costo por asiento es el más bajo, si lo llenás.', capacidad: 180, precioNuevoUSD: 105_000_000, precioUsadoUSD: 32_000_000, edadUsado: 12, leasingMesUSD: 330_000, acmiHoraUSD: 3_800, consumo: 2_600, mantenimientoUSD: 950, seguroMesUSD: 30_000, usoSemanaMax: 75, vidaUtilAnios: 25, personal: 16, tecnicos: 7 },
  ],
  combustibleLitroUSD: { AR: 0.8, US: 0.68 },
  costoPasajeroUSD: { AR: 16, US: 28 },
  volatilidadCombustible: 0.035,
  primaCobertura: 0.05,
  rutasAereas: {
    AR: [
      { id: 'aep-cor', nombre: 'Buenos Aires – Córdoba', km: 650, horas: 1.3, pasajerosSemana: 9_000, tarifaUSD: 105, rivales: 2.5, lowCost: true, temporada: 'pareja', negocios: 0.45, tasasSalidaUSD: 1_350 },
      { id: 'aep-mdz', nombre: 'Buenos Aires – Mendoza', km: 1_000, horas: 1.8, pasajerosSemana: 7_000, tarifaUSD: 120, rivales: 2, lowCost: true, temporada: 'pareja', negocios: 0.35, tasasSalidaUSD: 1_450 },
      { id: 'aep-brc', nombre: 'Buenos Aires – Bariloche', km: 1_330, horas: 2.2, pasajerosSemana: 6_500, tarifaUSD: 155, rivales: 2, lowCost: true, temporada: 'invierno', negocios: 0.1, tasasSalidaUSD: 1_550 },
      { id: 'aep-igr', nombre: 'Buenos Aires – Iguazú', km: 1_100, horas: 1.9, pasajerosSemana: 4_500, tarifaUSD: 140, rivales: 1.5, lowCost: true, temporada: 'pareja', negocios: 0.05, tasasSalidaUSD: 1_450 },
      { id: 'aep-sla', nombre: 'Buenos Aires – Salta', km: 1_270, horas: 2.1, pasajerosSemana: 4_000, tarifaUSD: 140, rivales: 1.5, lowCost: true, temporada: 'pareja', negocios: 0.25, tasasSalidaUSD: 1_450 },
      { id: 'aep-nqn', nombre: 'Buenos Aires – Neuquén', km: 990, horas: 1.8, pasajerosSemana: 5_000, tarifaUSD: 145, rivales: 1.5, lowCost: false, temporada: 'pareja', negocios: 0.6, tasasSalidaUSD: 1_450 },
      { id: 'aep-mdq', nombre: 'Buenos Aires – Mar del Plata', km: 380, horas: 0.9, pasajerosSemana: 2_000, tarifaUSD: 80, rivales: 0.5, lowCost: false, temporada: 'verano', negocios: 0.15, tasasSalidaUSD: 1_150 },
      { id: 'cor-mdz', nombre: 'Córdoba – Mendoza (sin pasar por Buenos Aires)', km: 470, horas: 1.1, pasajerosSemana: 1_200, tarifaUSD: 105, rivales: 0.3, lowCost: false, temporada: 'pareja', negocios: 0.4, tasasSalidaUSD: 1_250 },
    ],
    US: [
      { id: 'dal-hou', nombre: 'Dallas – Houston', km: 385, horas: 1.1, pasajerosSemana: 22_000, tarifaUSD: 85, rivales: 3, lowCost: true, temporada: 'pareja', negocios: 0.6, tasasSalidaUSD: 3_200 },
      { id: 'sea-pdx', nombre: 'Seattle – Portland', km: 230, horas: 0.9, pasajerosSemana: 6_000, tarifaUSD: 75, rivales: 1.5, lowCost: true, temporada: 'pareja', negocios: 0.5, tasasSalidaUSD: 3_000 },
      { id: 'den-ase', nombre: 'Denver – Aspen', km: 210, horas: 0.9, pasajerosSemana: 2_200, tarifaUSD: 145, rivales: 1.5, lowCost: false, temporada: 'invierno', negocios: 0.2, tasasSalidaUSD: 3_300 },
      { id: 'ord-msn', nombre: 'Chicago – Madison', km: 200, horas: 0.8, pasajerosSemana: 2_200, tarifaUSD: 75, rivales: 0.8, lowCost: false, temporada: 'pareja', negocios: 0.55, tasasSalidaUSD: 3_000 },
      { id: 'lax-sba', nombre: 'Los Ángeles – Santa Bárbara', km: 140, horas: 0.7, pasajerosSemana: 2_500, tarifaUSD: 70, rivales: 0.8, lowCost: false, temporada: 'pareja', negocios: 0.45, tasasSalidaUSD: 3_100 },
      { id: 'bos-ack', nombre: 'Boston – Nantucket', km: 150, horas: 0.8, pasajerosSemana: 3_500, tarifaUSD: 110, rivales: 1, lowCost: false, temporada: 'verano', negocios: 0.15, tasasSalidaUSD: 3_100 },
      { id: 'mia-eyw', nombre: 'Miami – Key West', km: 205, horas: 0.9, pasajerosSemana: 3_000, tarifaUSD: 90, rivales: 1, lowCost: false, temporada: 'invierno', negocios: 0.1, tasasSalidaUSD: 3_000 },
      { id: 'atl-sav', nombre: 'Atlanta – Savannah', km: 400, horas: 1.1, pasajerosSemana: 4_000, tarifaUSD: 85, rivales: 1.5, lowCost: false, temporada: 'pareja', negocios: 0.4, tasasSalidaUSD: 3_000 },
    ],
  },
  certificado: { costoUSD: { AR: 1_500_000, US: 3_500_000 }, semanas: { AR: 65, US: 52 } },
  acmiHorasMinimasMes: 200,
  mercadoUSD: 40_000_000_000,
  calidadCompetidores: [50, 78],
};
