// Rubro V2 — Cine y series. Nicho: productora de películas y series.
// Valores de referencia: 2026, en dólares de EE. UU. En la Argentina producir cuesta bastante menos (sigue al nivel
// de precios de los medios), las salas recaudan mucho menos y el incentivo del Estado pesa más.
// Lo propio: armar la financiación antes de rodar (preventas a otros países, incentivo fiscal, coproducción o un
// encargo de una plataforma que paga el costo más un margen pero se queda con los derechos); el guion lleva meses y
// todavía no sabés si va a funcionar; el rodaje se puede pasar de días y de plata; las salas, los festivales y la
// venta de derechos a las plataformas son las ventanas por donde entra la plata, y el catálogo sigue rindiendo.

import type { DatosRubroMedios } from '../tipos';

export const RUBRO_CINE: DatosRubroMedios = {
  id: 'cine',
  familia: 'medios',
  tipo: 'cine',
  nombre: 'Cine y series',
  nicho: 'Productora de películas y series',
  descripcion:
    'Desarrollás guiones, armás la plata para rodar (ventas por adelantado a otros países, incentivo del Estado, socios o el encargo de una plataforma) y producís. Una película tarda dos años desde la idea hasta el estreno y nadie sabe si va a funcionar. Lo que queda (el catálogo) sigue rindiendo años.',
  modelos: [
    { id: 'independiente', nombre: 'Productora independiente', descripcion: 'Los derechos son tuyos: si la película funciona, ganás mucho (salas, plataformas, catálogo); si no, perdés lo que pusiste.' },
    { id: 'encargo', nombre: 'Producción por encargo', descripcion: 'Producís para plataformas que te pagan el costo más un margen. Menos riesgo y menos premio: los derechos son de ellas.' },
  ],
  clientes: [
    { id: 'plataformas', nombre: 'Plataformas de streaming', descripcion: 'Les vendés los derechos (o te encargan la producción): pagan bien por lo que les sirve para sumar suscriptores.' },
    { id: 'salas', nombre: 'Salas de cine', descripcion: 'Estrenás en cines: si funciona, la taquilla y después la venta a plataformas multiplican; si no, perdiste el lanzamiento.' },
  ],
  elasticidad: { barato: -1.2, intermedio: -1, premium: -0.8 },
  pesoSegmento: { barato: 0.35, intermedio: 0.45, premium: 0.2 },
  sensibilidad: { economia: 0.5, tasas: 0.6, tipoDeCambio: 0.6, modas: 1 },
  canales: [
    { id: 'prensa', nombre: 'Prensa y críticos', descripcion: 'Funciones privadas, notas y entrevistas: barato y construye el nombre de la productora.', costoPorContactoUSD: 0.4, techo: 0.06, demora: 4, construyeMarca: 1, nivelPrecio: 'servicios' },
    { id: 'anuncios', nombre: 'Trailers, afiches y redes', descripcion: 'Lo que llena las salas el primer fin de semana: caro y hay que pagarlo antes de saber si funciona.', costoPorContactoUSD: 0.8, techo: 0.25, demora: 1, construyeMarca: 0.4, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'creativo', nombre: 'Director creativo', puesto: 'directorCreativo', habilidad: 'tecnica', descripcion: 'Elige y trabaja los guiones y los directores de cada proyecto.', efecto: 'Proyectos mejores y una estimación más certera de cómo van a salir.' },
    { id: 'produccion', nombre: 'Productor ejecutivo', puesto: 'productorEjecutivo', habilidad: 'gestion', descripcion: 'Arma la financiación y controla el rodaje.', efecto: 'Menos días de rodaje de más y mejores condiciones con socios y plataformas.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Ventas a otros países, festivales y plataformas.', efecto: 'Más preventas y mejores precios por los derechos.' },
  ],
  areas: [
    { id: 'desarrollo', nombre: 'Guion y desarrollo', puesto: 'guionista', descripcion: 'Guionistas y productores que desarrollan los proyectos: una película lleva unas 40 semanas de trabajo antes de poder salir a buscar la plata.', rotacionAnual: 0.2, semanasContratar: 5, semanasAprendizaje: 12, productividadInicial: 0.6, escasez: 0.3 },
    { id: 'produccion', nombre: 'Producción', puesto: 'productorAudiovisual', descripcion: 'Los que llevan cada rodaje y su posproducción (el equipo técnico y los actores se contratan por proyecto, dentro del presupuesto). Uno por proyecto que se está rodando o terminando.', rotacionAnual: 0.2, semanasContratar: 4, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 0.3 },
    { id: 'ventas', nombre: 'Ventas internacionales', puesto: 'agenteVentasCine', descripcion: 'Venden los proyectos a otros países antes de rodar (preventas), los llevan a festivales y negocian con plataformas.', rotacionAnual: 0.2, semanasContratar: 6, semanasAprendizaje: 16, productividadInicial: 0.4, escasez: 0.4 },
  ],
  valuacion: {
    metodo: 'Catálogo + múltiplo de ingresos',
    descripcion: 'Entre 1 y 2 veces lo que vende por año, más lo que vale el catálogo de películas y series con derechos propios.',
  },
  escala: ['Un proyecto en desarrollo', 'Una productora con un estreno', 'Varios proyectos por año', 'Distribuidora propia', 'Catálogo y franquicias'],
  nombresCompetidores: ['Río Films', 'Cuadro Negro', 'Contraluz Producciones', 'La Toma', 'Sur Audiovisual', 'Plano Secuencia', 'Fotograma', 'Encuadre Cine'],
  recurrente: false,
  ajusteSegmento: {
    barato: { precio: 0.8, costo: 0.6, calidadEsperada: 50 },
    intermedio: { precio: 1, costo: 1, calidadEsperada: 60 },
    premium: { precio: 1.25, costo: 1.6, calidadEsperada: 70 },
  },
  generos: [
    { id: 'drama', nombre: 'Drama', descripcion: 'Lo que buscan los festivales: poca taquilla, mucho prestigio.', demanda: 1, saturacion: 0.6, tendencia: 0, azar: 1, taquilla: 0.7, plataformas: 1, prestigio: 1.6, costo: 0.9 },
    { id: 'comedia', nombre: 'Comedia', descripcion: 'Llena salas en el país, viaja poco a otros.', demanda: 1, saturacion: 0.5, tendencia: 0, azar: 1.1, taquilla: 1.3, plataformas: 1, prestigio: 0.6, costo: 0.85 },
    { id: 'policial', nombre: 'Policial y suspenso', descripcion: 'Lo que más compran las plataformas.', demanda: 1, saturacion: 0.6, tendencia: 0.03, azar: 1, taquilla: 1, plataformas: 1.35, prestigio: 0.9, costo: 1 },
    { id: 'terror', nombre: 'Terror', descripcion: 'Barato y con público fiel en las salas: cuando pega, multiplica la inversión.', demanda: 0.8, saturacion: 0.5, tendencia: 0.03, azar: 1.35, taquilla: 1.5, plataformas: 0.9, prestigio: 0.4, costo: 0.55 },
    { id: 'accion', nombre: 'Acción', descripcion: 'Cara de filmar; si funciona, se vende en todo el mundo.', demanda: 1.1, saturacion: 0.5, tendencia: 0.01, azar: 1.1, taquilla: 1.5, plataformas: 1.15, prestigio: 0.35, costo: 1.8 },
    { id: 'animacion', nombre: 'Animación e infantil', descripcion: 'Para toda la familia: cara y lenta, pero dura años en el catálogo.', demanda: 0.9, saturacion: 0.4, tendencia: 0.02, azar: 0.9, taquilla: 1.3, plataformas: 1.25, prestigio: 0.7, costo: 1.5 },
  ],
  formatos: [
    { id: 'documental', nombre: 'Documental', descripcion: 'Chico y rápido: poca plata, poco riesgo, buenos festivales.', presupuestoUSD: 180_000, desarrollo: 16, semanasRodaje: 5, semanasPost: 12, derechos: 1.05, taquillaUSD: 500_000, preventaMax: 0.2 },
    { id: 'pelicula', nombre: 'Película', descripcion: 'Una película independiente: dos años desde la idea hasta el estreno.', presupuestoUSD: 2_500_000, desarrollo: 40, semanasRodaje: 7, semanasPost: 20, derechos: 0.85, taquillaUSD: 6_000_000, preventaMax: 0.4 },
    { id: 'serie', nombre: 'Serie (8 capítulos)', descripcion: 'Cara y larga de filmar; casi siempre la compra o la encarga una plataforma.', presupuestoUSD: 7_000_000, desarrollo: 60, semanasRodaje: 16, semanasPost: 22, derechos: 1.15, taquillaUSD: 0, preventaMax: 0.3 },
  ],
  incentivo: { AR: { parte: 0.35, semanas: 40 }, US: { parte: 0.25, semanas: 30 } },
  margenEncargo: 0.15,
  // Publicidades y videos institucionales: lo que banca a casi todas las productoras chicas entre proyecto y proyecto.
  // Por persona de producción por semana (lo que se cobra; un tercio se va en equipos, técnicos y edición).
  encargoSemanaUSD: { AR: 1_200, US: 4_200 },
  encargoMaximo: 6,
  mercadoPais: { AR: 0.04, US: 1 },
  mercadoUSD: 100_000_000_000,
  calidadCompetidores: [45, 80],
};
