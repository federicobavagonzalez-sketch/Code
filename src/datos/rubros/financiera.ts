// Rubro F1 — Financiera. Nicho: préstamos personales online.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Lo propio: el producto es plata. Ganás si te devuelven; aprobar más trae volumen y más mora,
// y para prestar más que tu capital necesitás que alguien te preste a vos.

import type { DatosBandaPuntaje, DatosFondeo, DatosRubroFintech } from '../tipos';

/** Quienes piden un préstamo, por puntaje crediticio, y la chance de que no paguen en un año (EE. UU.). */
export const BANDAS_PUNTAJE: DatosBandaPuntaje[] = [
  { desde: 300, parte: 0.08, incumplimiento: 0.4 },
  { desde: 500, parte: 0.12, incumplimiento: 0.22 },
  { desde: 580, parte: 0.15, incumplimiento: 0.12 },
  { desde: 640, parte: 0.17, incumplimiento: 0.07 },
  { desde: 690, parte: 0.17, incumplimiento: 0.04 },
  { desde: 740, parte: 0.16, incumplimiento: 0.022 },
  { desde: 800, parte: 0.15, incumplimiento: 0.01 },
];

export const FONDEOS_CREDITO: DatosFondeo[] = [
  {
    id: 'linea',
    nombre: 'Línea de un banco',
    descripcion: 'Un banco te presta para que vos prestes, con tu cartera como garantía. Pide unos meses de historia y que la mora no se dispare.',
    multiploPatrimonio: 2,
    spread: { AR: 0.08, US: 0.035 },
    carteraMinimaUSD: 25_000,
    mesesHistoria: 4,
    moraMaxima: 0.12,
    costoUSD: 5_000,
  },
  {
    id: 'fideicomiso',
    nombre: 'Fideicomiso financiero',
    descripcion: 'Empaquetás préstamos y se los vendés a inversores en el mercado de capitales. Más barato y más grande, pero necesitás una cartera con historia y mora baja.',
    multiploPatrimonio: 4,
    spread: { AR: 0.05, US: 0.02 },
    carteraMinimaUSD: 2_500_000,
    mesesHistoria: 12,
    moraMaxima: 0.08,
    costoUSD: 120_000,
  },
];

export const RUBRO_FINANCIERA: DatosRubroFintech = {
  id: 'financiera',
  familia: 'fintech',
  tipo: 'financiera',
  nombre: 'Financiera de préstamos',
  nicho: 'Préstamos personales online',
  descripcion:
    'Prestás plata a personas desde una app. Elegís a quién aprobar, a qué tasa y a cuánto plazo. Ganás la diferencia entre lo que cobrás y lo que te cuesta la plata, menos lo que no te devuelven.',
  modelos: [
    { id: 'personales', nombre: 'Préstamos personales', descripcion: 'Plata en la cuenta del cliente, que la devuelve en cuotas fijas.' },
    { id: 'comercios', nombre: 'Crédito en comercios', descripcion: 'Financiás compras en cuotas en negocios de electrodomésticos y celulares: montos chicos y más riesgo.' },
  ],
  clientes: [{ id: 'personas', nombre: 'Personas', descripcion: 'Gente que necesita plata para algo puntual o para llegar a fin de mes.' }],
  elasticidad: { barato: -1.8, intermedio: -1.4, premium: -1.0 },
  pesoSegmento: { barato: 0.4, intermedio: 0.4, premium: 0.2 },
  sensibilidad: { economia: 0.5, tasas: 0.8, tipoDeCambio: 0.3, modas: 0 },
  canales: [
    { id: 'comparadores', nombre: 'Comparadores de préstamos', descripcion: 'Sitios donde la gente compara tasas. Traen solicitudes listas, pero solo te eligen si tu tasa es buena.', costoPorContactoUSD: 30, techo: 0.1, demora: 2, construyeMarca: 0.3, nivelPrecio: 'software' },
    { id: 'redes', nombre: 'Anuncios en redes', descripcion: 'Barato y masivo. Llega a mucha gente que nunca te habría buscado (y a mucha que no paga).', costoPorContactoUSD: 9, techo: 0.15, demora: 1, construyeMarca: 0.5, nivelPrecio: 'software' },
    { id: 'agencias', nombre: 'Agencias y comercios amigos', descripcion: 'Puntos en la calle donde te recomiendan. Lento de armar, pero arma marca en los barrios.', costoPorContactoUSD: 40, techo: 0.05, demora: 8, construyeMarca: 0.9, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'riesgo', nombre: 'Director de riesgo', puesto: 'directorRiesgo', habilidad: 'finanzas', descripcion: 'Arma el modelo que decide a quién prestar y vigila la cartera.', efecto: 'Aprobás mejor (menos mora con la misma aprobación) y el modelo propio avanza más rápido.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Consigue y negocia el fondeo con bancos e inversores.', efecto: 'Líneas más grandes y más baratas, y el fideicomiso sale antes.' },
    { id: 'tecnologia', nombre: 'Director de tecnología (CTO)', puesto: 'cto', habilidad: 'tecnica', descripcion: 'La app, la integración con los burós y la seguridad.', efecto: 'Más gente termina la solicitud y el sistema aguanta más clientes.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Comparadores, alianzas y comercios.', efecto: 'Más solicitudes por cada peso de marketing.' },
  ],
  areas: [
    { id: 'riesgo', nombre: 'Análisis de riesgo', puesto: 'analistaRiesgo', descripcion: 'Revisan las solicitudes que el sistema no decide solo y mejoran el modelo. Si no dan abasto, se pierden solicitudes.', rotacionAnual: 0.15, semanasContratar: 6, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 1.2 },
    { id: 'cobranzas', nombre: 'Cobranzas', puesto: 'gestorCobranzas', descripcion: 'Llaman y negocian con los que se atrasan. Sin ellos, casi nadie se pone al día.', rotacionAnual: 0.35, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.6 },
    { id: 'atencion', nombre: 'Atención al cliente', puesto: 'soporte', descripcion: 'Contestan dudas, reclamos y pedidos de los clientes.', rotacionAnual: 0.25, semanasContratar: 3, semanasAprendizaje: 4, productividadInicial: 0.65, escasez: 0.5 },
    { id: 'tecnologia', nombre: 'Tecnología', puesto: 'desarrollador', descripcion: 'Mantienen la app y los sistemas. Con más clientes, hace falta más gente para que no se caiga.', rotacionAnual: 0.15, semanasContratar: 8, semanasAprendizaje: 12, productividadInicial: 0.5, escasez: 1.3 },
  ],
  valuacion: {
    metodo: 'Múltiplo del patrimonio',
    descripcion: 'Entre 0,5 y 2,5 veces el patrimonio, según cuánto gana sobre ese patrimonio (la rentabilidad) y cómo viene la mora.',
  },
  escala: [
    'Prestar con tu propio capital',
    'Una línea de un banco para prestar más',
    'Fideicomisos en el mercado de capitales',
    'Más productos: crédito en comercios, tarjeta',
    'Licencia bancaria (más adelante)',
  ],
  nombresCompetidores: ['Prestamos Ya', 'CrediRápido', 'Finanzas del Plata', 'Cuotas Fácil', 'Dinero Hoy', 'Monte Crédito', 'Pronto Plata', 'Crédito Norte'],
  productos: [
    { id: 'personales', nombre: 'Préstamos personales', descripcion: 'La plata va a la cuenta del cliente y la devuelve en cuotas fijas.', montoUSD: 3_000, plazos: [6, 12, 24, 36], plazoInicial: 12, spreadMercado: { AR: 0.45, US: 0.18 }, riesgoRelativo: 1, cargoOtorgamiento: 0.03, solicitudesPorMil: 60, solicitudesAnalista: 150, inicial: true },
    { id: 'comercios', nombre: 'Crédito en comercios', descripcion: 'Financiás compras en cuotas en negocios amigos. Montos chicos, más riesgo, y el comercio te trae al cliente.', montoUSD: 800, plazos: [3, 6, 12], plazoInicial: 6, spreadMercado: { AR: 0.55, US: 0.22 }, riesgoRelativo: 1.25, cargoOtorgamiento: 0.02, solicitudesPorMil: 45, solicitudesAnalista: 250, inicial: false },
  ],
  bandas: BANDAS_PUNTAJE,
  fondeos: FONDEOS_CREDITO,
  licencias: [
    { id: 'socio', nombre: 'Con un banco socio', descripcion: 'El banco figura como el que presta y vos hacés todo lo demás. Arrancás ya, pero se queda con una parte de la cartera cada año.', costoUSD: { AR: 0, US: 10_000 }, semanas: { AR: 0, US: 0 }, capitalMinimoUSD: 0, comisionSocio: 0.02, confianza: 0.8 },
    { id: 'propia', nombre: 'Licencias propias', descripcion: 'En EE. UU., una licencia de prestamista en cada estado; en la Argentina, la inscripción en el Banco Central. Trámite, abogados y capital mínimo, pero no le pagás a nadie.', costoUSD: { AR: 4_000, US: 120_000 }, semanas: { AR: 10, US: 40 }, capitalMinimoUSD: 250_000, comisionSocio: 0, confianza: 1 },
  ],
  licenciaInicial: { AR: 'propia', US: 'socio' },
  riesgoPais: { AR: 1.5, US: 1 },
  capitalExigido: { AR: 0, US: 0 },
  plataformaMesUSD: 500,
  plataformaPorClienteUSD: 0.6,
  consultaBuroUSD: 2.5,
  clientesPorAtencion: 500,
  cuentasPorGestor: 220,
  volumenPorDesarrollador: 3_000_000,
  clientesPorDesarrollador: 15_000,
  clientesPorCumplimiento: 6_000,
  inversionInicialUSD: 15_000,
  puntajeInicial: 620,
  mercadoUSD: 250_000_000_000,
  calidadCompetidores: [45, 80],
};
