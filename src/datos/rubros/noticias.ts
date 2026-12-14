// Rubro V3 — Medio de noticias. Nicho: diario digital.
// Valores de referencia: 2026, en dólares de EE. UU. En la Argentina la publicidad paga mucho menos por página y la
// suscripción es más barata.
// Lo propio: la audiencia sale de lo que publicás (cuánto y qué tan bueno) y de buscadores y redes que no controlás
// (un cambio del algoritmo te puede bajar el tráfico de golpe); la publicidad paga por página vista y poco; el muro de
// pago convierte lectores fieles en suscriptores pero espanta al resto; lo escandaloso atrae tráfico pero baja la
// credibilidad, ahuyenta a los anunciantes y trae juicios; las elecciones suben la audiencia.

import type { DatosRubroMedios } from '../tipos';

export const RUBRO_NOTICIAS: DatosRubroMedios = {
  id: 'noticias',
  familia: 'medios',
  tipo: 'noticias',
  nombre: 'Medio de noticias',
  nicho: 'Diario digital',
  descripcion:
    'Un diario en internet: tus periodistas publican, la gente llega por buscadores, redes y boletines, y vivís de la publicidad (que paga poco por página) y de las suscripciones (si ponés un muro de pago). Lo escandaloso atrae tráfico pero quema la credibilidad; un cambio en las redes te puede sacar media audiencia de un día para el otro.',
  modelos: [
    { id: 'gratis', nombre: 'Gratis con publicidad', descripcion: 'Todo abierto: más lectores, pero la publicidad paga poco y depende de las redes.' },
    { id: 'muro', nombre: 'Muro de pago', descripcion: 'Algunas notas solo para suscriptores: menos lectores, pero ingresos que se repiten y no dependen de los anunciantes.' },
  ],
  clientes: [
    { id: 'general', nombre: 'Público general', descripcion: 'Noticias de todo: mucha audiencia posible y mucha competencia.' },
    { id: 'nicho', nombre: 'Economía y negocios', descripcion: 'Menos lectores, pero que pagan más por suscribirse y que los anunciantes buscan.' },
  ],
  elasticidad: { barato: -1.5, intermedio: -1.2, premium: -0.9 },
  pesoSegmento: { barato: 0.4, intermedio: 0.4, premium: 0.2 },
  sensibilidad: { economia: 0.5, tasas: 0.2, tipoDeCambio: 0.1, modas: 0.6 },
  recurrente: false,
  canales: [
    { id: 'redes', nombre: 'Redes sociales pagas', descripcion: 'Notas promocionadas en redes: tráfico rápido y caro, que se va cuando dejás de pagar.', costoPorContactoUSD: 0.08, techo: 0.2, demora: 1, construyeMarca: 0.35, nivelPrecio: 'servicios' },
    { id: 'buscadores', nombre: 'Buscadores', descripcion: 'Aparecer arriba cuando alguien busca una noticia: lectores decididos.', costoPorContactoUSD: 0.25, techo: 0.1, demora: 1, construyeMarca: 0.3, nivelPrecio: 'servicios' },
    { id: 'marca', nombre: 'Campañas de marca', descripcion: 'Vía pública, radio y podcasts: tarda, pero hace que te busquen por tu nombre.', costoPorContactoUSD: 0.2, techo: 0.1, demora: 6, construyeMarca: 1, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'editorial', nombre: 'Director periodístico', puesto: 'directorPeriodistico', habilidad: 'gestion', descripcion: 'Decide qué se publica y lo revisa antes de que salga.', efecto: 'Más calidad, más credibilidad y menos juicios.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Publicidad directa con marcas, auspicios y eventos.', efecto: 'Cada página vista se paga mejor.' },
    { id: 'marketing', nombre: 'Director de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'Marca, suscripciones y boletines.', efecto: 'Más suscriptores y cada peso en publicidad rinde más.' },
  ],
  areas: [
    { id: 'periodistas', nombre: 'Redacción', puesto: 'periodista', descripcion: 'Periodistas y editores: cada uno publica unas 12 notas por semana (más con línea escandalosa, menos con investigación).', rotacionAnual: 0.2, semanasContratar: 4, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 0.15 },
    { id: 'audiencia', nombre: 'Audiencia y redes', puesto: 'especialistaAudiencia', descripcion: 'Posicionan las notas en buscadores, las mueven en redes y arman los boletines por correo.', rotacionAnual: 0.25, semanasContratar: 4, semanasAprendizaje: 8, productividadInicial: 0.6, escasez: 0.25 },
    { id: 'comercial', nombre: 'Venta de publicidad', puesto: 'vendedorPublicidad', descripcion: 'Venden espacios directamente a marcas (pagan varias veces lo de la publicidad automática) y consiguen auspicios.', rotacionAnual: 0.25, semanasContratar: 5, semanasAprendizaje: 12, productividadInicial: 0.5, escasez: 0.25 },
  ],
  valuacion: {
    metodo: 'Múltiplo de ingresos',
    descripcion: 'Entre 1 y 3 veces lo que vende por año: más si buena parte son suscripciones.',
  },
  escala: ['Una redacción chica', 'Un sitio con audiencia propia', 'Un diario digital conocido', 'Medio nacional', 'Grupo de medios'],
  nombresCompetidores: ['El Faro Digital', 'Diario del Plata', 'La Crónica Hoy', 'Portal Noticias', 'El Observador Sur', 'Agenda Pública', 'Último Momento', 'Página Abierta'],
  ajusteSegmento: {
    barato: { precio: 0.7, costo: 0.8, calidadEsperada: 45 },
    intermedio: { precio: 1, costo: 1, calidadEsperada: 58 },
    premium: { precio: 1.5, costo: 1.3, calidadEsperada: 70 },
  },
  lectoresPais: { AR: 28_000_000, US: 210_000_000 },
  // (en dólares de referencia: en la Argentina se multiplican por el nivel de precios de los medios, 0,4: unos 1,1 dólares por mil páginas)
  cpmUSD: { AR: 2.75, US: 7 },
  // Pauta oficial: en la Argentina, nación, provincias y municipios ponen avisos en los medios (y a muchos los sostiene).
  pautaOficialUSD: { AR: { fijo: 800, porLector: 0.015 } },
  suscripcionMesUSD: { AR: 10, US: 12 },
  lineas: [
    { id: 'seria', nombre: 'Seria e investigación', descripcion: 'Menos notas y más trabajadas: credibilidad, anunciantes que pagan más y suscriptores fieles, pero menos tráfico.', trafico: 0.8, calidad: 12, cpm: 1.2, notas: 0.7, riesgoJuicio: 0.0004 },
    { id: 'equilibrada', nombre: 'Equilibrada', descripcion: 'Un poco de todo: lo que hacen la mayoría de los diarios.', trafico: 1, calidad: 0, cpm: 1, notas: 1, riesgoJuicio: 0.0008 },
    { id: 'sensacionalista', nombre: 'Escandalosa', descripcion: 'Títulos que piden el clic, muchas notas cortas: mucho tráfico, poca credibilidad, anunciantes que pagan menos y más juicios.', trafico: 1.45, calidad: -18, cpm: 0.7, notas: 1.5, riesgoJuicio: 0.003 },
  ],
  muros: [
    { id: 'gratis', nombre: 'Sin muro', descripcion: 'Todo abierto (algunos lectores igual se hacen socios para apoyar).', audiencia: 1, conversion: 0.0015, publicidad: 1 },
    { id: 'poroso', nombre: 'Muro poroso', descripcion: 'Unas notas gratis por mes y después pide suscribirse: se pierde poca audiencia.', audiencia: 0.93, conversion: 0.007, publicidad: 0.93 },
    { id: 'duro', nombre: 'Muro cerrado', descripcion: 'Casi todo para suscriptores: muchos más se suscriben, pero se pierde media audiencia (y la publicidad).', audiencia: 0.55, conversion: 0.022, publicidad: 0.5 },
  ],
  notasPorPeriodista: 12,
  mercadoUSD: 25_000_000_000,
  calidadCompetidores: [45, 78],
};
