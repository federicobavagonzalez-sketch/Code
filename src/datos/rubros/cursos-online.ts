// Rubro D2 — Cursos online. Nicho: plataforma de cursos para profesionales.
// Valores de referencia: 2026, en dólares de EE. UU. En la Argentina los precios siguen el nivel de precios de los
// servicios (un curso cuesta bastante menos dólares).
// Lo propio: el catálogo es el producto (cada curso se graba una vez y se vende muchas veces, pero envejece), la
// mayoría de los que compran no lo termina, las plataformas gigantes venden con descuentos enormes, el boom de 2020
// ya pasó, y las empresas compran licencias por empleado (ventas grandes, lentas y que hay que renovar).

import type { DatosRubroEducacion } from '../tipos';

export const RUBRO_CURSOS_ONLINE: DatosRubroEducacion = {
  id: 'cursosOnline',
  familia: 'educacion',
  tipo: 'online',
  nombre: 'Cursos online',
  nicho: 'Plataforma de cursos para profesionales',
  descripcion:
    'Grabás cursos (con tu equipo o con instructores que se llevan una parte) y los vendés por internet, o cobrás una suscripción a todo el catálogo. Cada curso se graba una vez y se vende muchas veces, pero se desactualiza. Casi nadie termina lo que compra, y las plataformas gigantes venden con descuentos enormes.',
  modelos: [
    { id: 'porCurso', nombre: 'Venta por curso', descripcion: 'Cada curso tiene su precio: plata al contado por cada venta, pero hay que vender todos los meses de nuevo.' },
    { id: 'suscripcion', nombre: 'Suscripción', descripcion: 'Un pago mensual por todo el catálogo: ingresos que se repiten, pero si el catálogo no se renueva la gente se da de baja.' },
  ],
  clientes: [
    { id: 'personas', nombre: 'Profesionales', descripcion: 'Pagan de su bolsillo para conseguir un trabajo mejor: miran el precio y las reseñas.' },
    { id: 'empresas', nombre: 'También empresas', descripcion: 'Licencias por empleado por año: ventas grandes y lentas que hay que renovar.' },
  ],
  elasticidad: { barato: -2.5, intermedio: -1.8, premium: -1.2 },
  pesoSegmento: { barato: 0.45, intermedio: 0.4, premium: 0.15 },
  sensibilidad: { economia: 0.4, tasas: 0.6, tipoDeCambio: 0.3, modas: 1 },
  recurrente: true,
  canales: [
    { id: 'anuncios', nombre: 'Anuncios en redes', descripcion: 'Videos cortos y anuncios a quien busca trabajo o quiere cambiar de carrera: rinden rápido, pero hay que pagar siempre.', costoPorContactoUSD: 0.6, techo: 0.2, demora: 1, construyeMarca: 0.35, nivelPrecio: 'servicios' },
    { id: 'contenido', nombre: 'Clases gratis y videos', descripcion: 'Contenido gratis en internet que atrae gente: tarda en rendir, pero construye marca.', costoPorContactoUSD: 0.25, techo: 0.08, demora: 8, construyeMarca: 1, nivelPrecio: 'servicios' },
    { id: 'buscadores', nombre: 'Buscadores', descripcion: 'Aparecer cuando alguien busca "curso de análisis de datos": gente decidida, pero cara.', costoPorContactoUSD: 2.2, techo: 0.05, demora: 1, construyeMarca: 0.2, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'contenido', nombre: 'Dirección de contenidos', puesto: 'directorAcademico', habilidad: 'gestion', descripcion: 'Qué cursos grabar, con quién y con qué calidad.', efecto: 'Cursos mejores, que se graban más rápido y que más gente termina.' },
    { id: 'marketing', nombre: 'Director de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'Anuncios, lanzamientos y la marca.', efecto: 'Cada peso en anuncios rinde más.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Ventas a empresas: licencias para sus empleados.', efecto: 'Más contratos con empresas y más renovaciones.' },
  ],
  areas: [
    { id: 'produccion', nombre: 'Equipo de contenidos', puesto: 'editorContenidos', descripcion: 'Diseño de cada curso, guiones, grabación y edición. Un curso lleva entre 6 y 12 semanas de una persona (más si es de nivel profesional).', rotacionAnual: 0.2, semanasContratar: 5, semanasAprendizaje: 12, productividadInicial: 0.6, escasez: 0.35 },
    { id: 'tutores', nombre: 'Tutores y soporte', puesto: 'tutorOnline', descripcion: 'Responden dudas, corrigen trabajos y empujan a que los alumnos terminen. Uno cada unos 600 alumnos activos.', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.7, escasez: 0.2 },
    { id: 'ventas', nombre: 'Ventas a empresas', puesto: 'vendedorEmpresas', descripcion: 'Le venden licencias a empresas para capacitar a sus empleados. Ventas lentas (meses).', rotacionAnual: 0.25, semanasContratar: 6, semanasAprendizaje: 16, productividadInicial: 0.4, escasez: 0.4 },
  ],
  valuacion: {
    metodo: 'Múltiplo de los ingresos',
    descripcion: 'Entre 2 y 6 veces lo que vende por año, según cuánto crece y cuánto se repite (suscripciones y empresas valen más).',
  },
  escala: ['Un par de cursos', 'Un catálogo con varios temas', 'Suscripción y empresas', 'Plataforma regional', 'Educación online internacional'],
  nombresCompetidores: ['Aprendé Ya', 'Campus Digital', 'Clase Abierta', 'SaberMás', 'Academia Nube', 'Pizarra Online', 'Ruta Profesional', 'Escuela Remota'],
  ajusteSegmento: {
    barato: { precio: 0.6, costo: 0.7, inversion: 0.7, calidadEsperada: 50 },
    intermedio: { precio: 1, costo: 1, inversion: 1, calidadEsperada: 62 },
    premium: { precio: 1.8, costo: 1.5, inversion: 1.5, calidadEsperada: 75 },
  },
  temas: [
    { id: 'programacion', nombre: 'Programación', descripcion: 'Desarrollo web y de aplicaciones: mucha demanda, mucha competencia y se desactualiza rápido.', demandaSemanal: { AR: 5200, US: 26_000 }, precioUSD: 90, tendencia: 0.05, vejez: 0.3, finalizacionTipica: 0.12, costoProduccionUSD: 4_000, semanasProduccion: 10, empresas: 1 },
    { id: 'datos', nombre: 'Datos e inteligencia artificial', descripcion: 'Análisis de datos e IA aplicada: lo que más crece y lo que más rápido envejece.', demandaSemanal: { AR: 3000, US: 19_000 }, precioUSD: 110, tendencia: 0.18, vejez: 0.4, finalizacionTipica: 0.1, costoProduccionUSD: 5_000, semanasProduccion: 12, empresas: 1.2 },
    { id: 'marketing', nombre: 'Marketing digital', descripcion: 'Redes, anuncios y ventas por internet: se graba rápido.', demandaSemanal: { AR: 4000, US: 15_000 }, precioUSD: 60, tendencia: 0.02, vejez: 0.25, finalizacionTipica: 0.15, costoProduccionUSD: 2_500, semanasProduccion: 6, empresas: 0.6 },
    { id: 'diseno', nombre: 'Diseño de producto (UX)', descripcion: 'Diseño de pantallas y experiencia de usuario.', demandaSemanal: { AR: 2200, US: 10_000 }, precioUSD: 80, tendencia: 0.03, vejez: 0.15, finalizacionTipica: 0.14, costoProduccionUSD: 3_000, semanasProduccion: 8, empresas: 0.7 },
    { id: 'finanzas', nombre: 'Finanzas e inversiones', descripcion: 'Finanzas personales, inversiones y Excel para el trabajo: dura años sin cambiar.', demandaSemanal: { AR: 3600, US: 12_000 }, precioUSD: 50, tendencia: 0.01, vejez: 0.08, finalizacionTipica: 0.2, costoProduccionUSD: 2_000, semanasProduccion: 6, empresas: 0.8 },
    { id: 'ingles', nombre: 'Inglés para el trabajo', descripcion: 'Conversación y entrevistas en inglés: en la Argentina lo busca mucha gente; en EE. UU., casi nadie.', demandaSemanal: { AR: 6000, US: 2_500 }, precioUSD: 70, tendencia: 0, vejez: 0.05, finalizacionTipica: 0.08, costoProduccionUSD: 3_500, semanasProduccion: 10, empresas: 0.9 },
    { id: 'liderazgo', nombre: 'Liderazgo y gestión', descripcion: 'Dirigir equipos y proyectos: lo compran mucho las empresas.', demandaSemanal: { AR: 1600, US: 9_000 }, precioUSD: 70, tendencia: 0.01, vejez: 0.08, finalizacionTipica: 0.18, costoProduccionUSD: 2_200, semanasProduccion: 6, empresas: 1.5 },
  ],
  plataformaAlumnoMesUSD: 0.4,
  repartoInstructor: 0.4,
  suscripcionMesUSD: 29,
  licenciaAsientoAnioUSD: 240,
  alumnosPorTutor: 600,
  mercadoUSD: 50_000_000_000,
  calidadCompetidores: [45, 80],
};
