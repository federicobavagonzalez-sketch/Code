// Rubro V1 — Videojuegos. Nicho: estudio de juegos independientes.
// Valores de referencia: 2026, en dólares de EE. UU. Los juegos se venden en tiendas digitales de todo el mundo, en
// dólares: un estudio argentino cobra lo mismo por copia que uno de EE. UU., pero paga sueldos más bajos.
// Lo propio: no sabés si el juego es bueno hasta que sale (la calidad se estima cada vez mejor a medida que avanza);
// el desarrollo se alarga casi siempre; pocos éxitos pagan muchos fracasos; la tienda se queda el 30%; una editora
// adelanta la plata a cambio de una parte grande de lo que venda; los juegos viejos siguen vendiendo (catálogo) y
// una secuela de un éxito es más segura que una idea nueva.

import type { DatosRubroMedios } from '../tipos';

export const RUBRO_VIDEOJUEGOS: DatosRubroMedios = {
  id: 'videojuegos',
  familia: 'medios',
  tipo: 'videojuegos',
  nombre: 'Videojuegos',
  nicho: 'Estudio de juegos independientes',
  descripcion:
    'Hacés juegos con tu equipo y los vendés en las tiendas digitales de todo el mundo (que se quedan el 30%). Un juego tarda uno o dos años y casi siempre se atrasa; no sabés si es bueno hasta que sale. Pocos éxitos pagan muchos fracasos. Podés financiarte con una editora (adelanta la plata y se queda con buena parte) o haciendo trabajos por encargo para otros.',
  modelos: [
    { id: 'pago', nombre: 'Pago único', descripcion: 'Se compra una vez: lo grueso entra en las primeras semanas y después sigue con rebajas. Lo que gana un juego depende casi todo de lo bueno que salga.' },
    { id: 'gratis', nombre: 'Gratis con compras', descripcion: 'Se baja gratis y cobrás compras adentro: muchos más jugadores, ingresos que duran mientras sigan jugando, pero hay que mantenerlo vivo (comunidad y servidores).' },
    { id: 'encargo', nombre: 'Por encargo y propios', descripcion: 'Arrancás haciendo partes de juegos de otros estudios (pagan por semana de trabajo) para financiar tu primer juego propio.' },
  ],
  clientes: [
    { id: 'pc', nombre: 'Jugadores de PC', descripcion: 'Tiendas digitales de computadora: el lugar natural de los juegos independientes.' },
    { id: 'consola', nombre: 'Jugadores de consola', descripcion: 'Venden un poco más caro, pero hay que pagar kits de desarrollo y pasar la certificación de cada consola.' },
    { id: 'celular', nombre: 'Jugadores de celular', descripcion: 'Muchísima gente, pero casi nadie paga por un juego: funciona el gratis con compras.' },
  ],
  elasticidad: { barato: -1.8, intermedio: -1.5, premium: -1.1 },
  pesoSegmento: { barato: 0.4, intermedio: 0.4, premium: 0.2 },
  sensibilidad: { economia: 0.2, tasas: 0.6, tipoDeCambio: 0.2, modas: 1 },
  canales: [
    { id: 'streamers', nombre: 'Streamers y creadores', descripcion: 'Les mandás el juego a quienes juegan en vivo: si les gusta, lo ve muchísima gente. Barato, pero solo rinde con juegos que se disfrutan mirando.', costoPorContactoUSD: 0.12, techo: 0.15, demora: 2, construyeMarca: 0.8, nivelPrecio: 'software' },
    { id: 'anuncios', nombre: 'Anuncios en redes y tiendas', descripcion: 'Anuncios y lugares destacados en las tiendas: rinden rápido, pero hay que pagar siempre.', costoPorContactoUSD: 0.5, techo: 0.2, demora: 1, construyeMarca: 0.35, nivelPrecio: 'software' },
    { id: 'ferias', nombre: 'Ferias y prensa especializada', descripcion: 'Mostrar el juego en ferias y conseguir notas en sitios de juegos: tarda, pero arma el nombre del estudio.', costoPorContactoUSD: 0.9, techo: 0.05, demora: 6, construyeMarca: 1, nivelPrecio: 'software' },
  ],
  cargos: [
    { id: 'creativo', nombre: 'Director creativo', puesto: 'directorCreativo', habilidad: 'tecnica', descripcion: 'La visión del juego: qué se hace, qué se corta y cuándo está listo.', efecto: 'Juegos mejores y una estimación de la calidad más certera.' },
    { id: 'produccion', nombre: 'Productor ejecutivo', puesto: 'productorEjecutivo', habilidad: 'gestion', descripcion: 'Plan, hitos y presupuesto: que el juego salga.', efecto: 'Menos atrasos (el alcance crece menos).' },
    { id: 'marketing', nombre: 'Director de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'Lanzamientos, ferias, streamers y la comunidad.', efecto: 'Cada peso en publicidad rinde más y los lanzamientos pegan más fuerte.' },
  ],
  areas: [
    { id: 'desarrollo', nombre: 'Desarrollo (programación y arte)', puesto: 'desarrolladorJuegos', descripcion: 'Programadores, artistas y diseñadores: hacen los juegos (y los trabajos por encargo). Un juego chico es el trabajo de unas 3 personas por un año.', rotacionAnual: 0.18, semanasContratar: 6, semanasAprendizaje: 16, productividadInicial: 0.5, escasez: 0.4 },
    { id: 'comunidad', nombre: 'Comunidad y soporte', puesto: 'communityManager', descripcion: 'Atienden a los jugadores, arman la comunidad y los eventos de los juegos gratis. Hace falta uno por cada juego recién lanzado (y más con muchos jugadores).', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.7, escasez: 0.15 },
  ],
  valuacion: {
    metodo: 'Catálogo y propiedad intelectual + múltiplo de ingresos',
    descripcion: 'Entre 2 y 6 veces lo que vende por año, según cuánto vende el catálogo y si hay franquicias que valen secuelas.',
  },
  escala: ['Un juego en desarrollo', 'Un estudio con un juego en la calle', 'Varios equipos y un catálogo', 'Editora propia', 'Franquicias y licencias'],
  nombresCompetidores: ['Pixel Austral', 'Estudio Faro', 'Nube Roja Games', 'Lobo Blanco', 'Cometa Interactive', 'Patagonia Play', 'Cuarto Oscuro', 'Tormenta Studios'],
  recurrente: false,
  ajusteSegmento: {
    barato: { precio: 0.7, costo: 0.75, calidadEsperada: 50 },
    intermedio: { precio: 1, costo: 1, calidadEsperada: 60 },
    premium: { precio: 1.3, costo: 1.35, calidadEsperada: 70 },
  },
  generos: [
    { id: 'accion', nombre: 'Acción y aventura', descripcion: 'Lo que más se vende, y donde más juegos compiten.', demanda: 1.3, saturacion: 0.7, tendencia: 0.01, azar: 1 },
    { id: 'rol', nombre: 'Rol', descripcion: 'Juegos largos con historia: el público es fiel y las secuelas rinden.', demanda: 1.1, saturacion: 0.5, tendencia: 0.02, azar: 1.1 },
    { id: 'estrategia', nombre: 'Estrategia', descripcion: 'Público chico pero que juega años y compra expansiones.', demanda: 0.7, saturacion: 0.35, tendencia: 0.01, azar: 0.9 },
    { id: 'terror', nombre: 'Terror', descripcion: 'Barato de hacer y muy de streamers: cuando pega, pega mucho.', demanda: 0.6, saturacion: 0.4, tendencia: 0.04, azar: 1.3 },
    { id: 'simulacion', nombre: 'Simulación y granjas', descripcion: 'Construir, cultivar, administrar: crece hace años.', demanda: 0.9, saturacion: 0.45, tendencia: 0.05, azar: 0.9 },
    { id: 'roguelike', nombre: 'Roguelike', descripcion: 'Partidas cortas que nunca son iguales: la moda de los independientes.', demanda: 0.8, saturacion: 0.6, tendencia: 0.06, azar: 1.1 },
    { id: 'casual', nombre: 'Casual y puzzles', descripcion: 'Para todo el mundo, sobre todo en el celular. Funciona gratis con compras.', demanda: 1.2, saturacion: 0.8, tendencia: 0, azar: 0.8, gratisBueno: true },
    { id: 'multijugador', nombre: 'Multijugador competitivo', descripcion: 'Si la gente se queda, rinde por años; si no, queda vacío y muere. Lo más arriesgado.', demanda: 1.5, saturacion: 0.9, tendencia: 0.03, azar: 1.5, gratisBueno: true },
  ],
  tamanos: [
    { id: 'mini', nombre: 'Juego chiquito', descripcion: 'Una o dos personas durante unos meses: el primer juego de casi todos. Vende poco, pero se aprende y se arma nombre.', trabajo: 30, externoUSD: 3_000, precioUSD: 8, copiasBase: 3_000 },
    { id: 'chico', nombre: 'Juego chico', descripcion: 'Unas 3 personas durante un año. Barato, pero tiene que destacarse entre miles.', trabajo: 150, externoUSD: 15_000, precioUSD: 15, copiasBase: 8_000 },
    { id: 'mediano', nombre: 'Juego mediano', descripcion: 'Unas 12 personas durante un año: más contenido y mejor terminación.', trabajo: 650, externoUSD: 220_000, precioUSD: 30, copiasBase: 55_000 },
    { id: 'grande', nombre: 'Juego grande', descripcion: 'Unas 40 personas durante un año y medio, con presupuesto de estudio grande. Arriesgadísimo.', trabajo: 3_000, externoUSD: 3_500_000, precioUSD: 60, copiasBase: 320_000 },
  ],
  plataformas: [
    { id: 'pc', nombre: 'PC', descripcion: 'Tiendas digitales de computadora: sin costo para publicar.', comision: 0.3, ventas: 1, trabajoExtra: 0, costoUSD: 0, precio: 1 },
    { id: 'consola', nombre: 'Consolas', descripcion: 'Kits de desarrollo y certificación; se vende un poco más caro y más.', comision: 0.3, ventas: 1.15, trabajoExtra: 0.2, costoUSD: 35_000, precio: 1.15 },
    { id: 'celular', nombre: 'Celular', descripcion: 'Mucha gente, precios muy bajos: casi todo lo que gana es gratis con compras.', comision: 0.3, ventas: 1.5, trabajoExtra: 0.05, costoUSD: 0, precio: 0.3 },
  ],
  gratis: { jugadoresPorCopia: 12, ingresoJugadorSemanaUSD: 0.05, servidorJugadorSemanaUSD: 0.004, retencionSemanal: 0.93 },
  editora: { adelanto: 0.8, parteHastaRecuperar: 0.7, parteDespues: 0.5, empuje: 0.6 },
  // (un estudio argentino que exporta horas de desarrollo cobra bastante menos que uno de EE. UU.)
  encargoSemanaUSD: { AR: 1_100, US: 3_200 },
  encargoMaximo: 12,
  mercadoUSD: 60_000_000_000,
  calidadCompetidores: [45, 82],
};
