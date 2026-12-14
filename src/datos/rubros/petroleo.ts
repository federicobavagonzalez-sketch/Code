// Rubro N1 — Petróleo y gas. Nicho: pozos viejos de un yacimiento maduro para empezar; después, pozos nuevos,
// participaciones en no convencional (Vaca Muerta, Permian) y exploración.
// Valores de referencia: 2026, en dólares. El precio del barril no lo ponés vos: lo pone el mundo (y en la Argentina,
// a veces, el gobierno). Lo propio: los pozos producen cada año menos (declinación), se rompen y hay que repararlos,
// las reservas se agotan, cada pozo nuevo es una apuesta y al final hay que taparlos (abandono), que también cuesta.

import type { DatosRubroEnergia } from '../tipos';

export const RUBRO_PETROLEO: DatosRubroEnergia = {
  id: 'petroleo',
  familia: 'energia',
  tipo: 'petroleo',
  nombre: 'Petróleo y gas',
  nicho: 'Pozos de un yacimiento maduro',
  descripcion:
    'Comprás pozos viejos que todavía producen unos pocos barriles por día, los mantenés andando y le vendés el crudo a una refinería al precio del mundo. Cada año sacan un poco menos. Para crecer: estimular los pozos, perforar nuevos, entrar como socio en pozos no convencionales o arriesgarte a explorar.',
  modelos: [
    { id: 'maduros', nombre: 'Yacimientos maduros', descripcion: 'Comprar pozos que ya producen y exprimirlos: plata desde el primer mes y poco riesgo, pero la producción cae cada año.' },
    { id: 'exploracion', nombre: 'Socio en exploración y no convencional', descripcion: 'Además de los pozos viejos, buscás entrar como socio en pozos nuevos: mucha plata y mucho riesgo; si sale bien, mucho premio.' },
  ],
  clientes: [
    { id: 'refinerias', nombre: 'Refinerías', descripcion: 'Te compran todo con contrato: pagan el precio de referencia a 30 días.' },
    { id: 'traders', nombre: 'Comercializadoras', descripcion: 'Te pagan en dos semanas, pero un 3% menos.' },
  ],
  elasticidad: { barato: -0.1, intermedio: -0.1, premium: -0.1 },
  pesoSegmento: { barato: 0.3, intermedio: 0.5, premium: 0.2 },
  sensibilidad: { economia: 0.5, tasas: 0.5, tipoDeCambio: 0.7, modas: 0.1 },
  canales: [
    { id: 'industria', nombre: 'Relaciones con la industria', descripcion: 'Congresos, cámaras y almuerzos con operadores: así te enteran de los pozos que se venden y te ofrecen entrar como socio.', costoPorContactoUSD: 4, techo: 0.05, demora: 8, construyeMarca: 1, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'operaciones', nombre: 'Gerente de operaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Organiza las recorridas, el mantenimiento y las reparaciones.', efecto: 'Menos pozos parados y reparaciones más rápidas.' },
    { id: 'geologia', nombre: 'Geólogo jefe', puesto: 'geologo', habilidad: 'tecnica', descripcion: 'Elige dónde perforar y qué pozos estimular.', efecto: 'Más chances de que los pozos nuevos y las estimulaciones salgan bien.' },
    { id: 'finanzas', nombre: 'Director financiero', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Negocia con los bancos y arma las coberturas.', efecto: 'Deuda más barata y coberturas con menos costo.' },
  ],
  areas: [
    { id: 'campo', nombre: 'Operarios de campo', puesto: 'operarioPetrolero', descripcion: 'Recorren los pozos, miden, arreglan lo chico y avisan cuando algo se rompe. Uno cada 8 pozos: con menos, se rompen más y tardan en arreglarse.', rotacionAnual: 0.12, semanasContratar: 4, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 0.3 },
    { id: 'ingenieria', nombre: 'Ingeniería', puesto: 'ingenieroPetrolero', descripcion: 'Ingenieros de reservorio y de perforación: hace falta uno por cada estimulación o pozo nuevo en marcha.', rotacionAnual: 0.12, semanasContratar: 8, semanasAprendizaje: 16, productividadInicial: 0.5, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Reservas (valor presente al 10%)',
    descripcion: 'Lo que van a dejar los pozos hasta agotarse, descontado al 10% por año, menos la deuda y lo que cuesta taparlos. Suele dar entre 3 y 6 veces lo que gana por año.',
  },
  escala: ['Un puñado de pozos viejos', 'Un yacimiento maduro', 'Varios yacimientos y pozos nuevos', 'Socio en no convencional', 'Petrolera mediana'],
  nombresCompetidores: ['Petrosur', 'Cuenca Austral Energía', 'Patagonia Oil', 'Lone Star Crude', 'Río Colorado Petróleo', 'Meseta Energy', 'Andes Upstream', 'Permian Ridge'],
  ajusteSegmento: {
    barato: { precio: 0.82, costo: 1.15, fallas: 1.2 },
    intermedio: { precio: 0.93, costo: 1, fallas: 1 },
    premium: { precio: 0.99, costo: 0.95, fallas: 0.9 },
  },
  // Regalías a la provincia (12–15% más extensiones) o al dueño de la tierra en EE. UU. (18,75%) más el impuesto a la producción.
  regalias: { AR: 0.15, US: 0.22 },
  plazoCobro: { AR: 4, US: 4 },
  // Préstamo con las reservas como garantía: se presta según lo que van a dejar los pozos.
  deuda: { conContrato: 0.65, sinContrato: { AR: 0.5, US: 0.6 }, anios: 6, tasaUSD: { AR: 0.11, US: 0.08 }, cobertura: 1.4 },
  petroleo: {
    precioBarrilUSD: 65,
    precioPais: { AR: 0.93, US: 1 },
    gasPorBarril: 2,
    precioGasUSD: { AR: 3.2, US: 3.3 },
    inviernoGas: 1.4,
    costoPozoMesUSD: { AR: 1_150, US: 1_500 },
    costoBarrilUSD: { AR: 8, US: 8 },
    fallaSemana: 0.012,
    reparacionUSD: { AR: 8_000, US: 9_000 },
    abandonoUSD: { AR: 45_000, US: 30_000 },
    pozosPorOperario: 8,
    arranque: {
      barato: { pozos: 4, porPozo: 2 },
      intermedio: { pozos: 6, porPozo: 3 },
      premium: { pozos: 8, porPozo: 4 },
    },
    declinacionMaduro: 0.07,
    reservasAnios: 9,
    multiploCompra: 0.5,
    estimulacion: { costoUSD: { AR: 45_000, US: 40_000 }, exito: 0.6, mejora: [1.4, 2.2], semanas: 3 },
    relleno: { costoUSD: { AR: 1_200_000, US: 900_000 }, exito: 0.88, porPozo: [15, 40], declinacion: 0.35, reservasAnios: 5, semanas: 4 },
    noConvencional: { costoUSD: { AR: 13_000_000, US: 8_500_000 }, porPozo: [700, 1_100], declinacion: 0.65, reservasAnios: 2.8, semanas: 12, costoBarrilUSD: { AR: 9, US: 6 } },
    exploracion: { costoUSD: { AR: 9_000_000, US: 6_000_000 }, exito: 0.22, reservas: [2_000_000, 20_000_000], semanas: 26, desarrolloBarrilUSD: 9, ventaBarrilUSD: 3.5 },
  },
  mercadoUSD: 400_000_000_000,
  calidadCompetidores: [40, 75],
};
