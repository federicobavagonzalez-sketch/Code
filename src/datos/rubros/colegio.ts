// Rubro D1 — Colegio privado. Nicho: colegio bilingüe (inicial, primaria y secundaria).
// Valores de referencia: 2026, en dólares de EE. UU. En la Argentina la cuota y los materiales siguen el nivel de
// precios de educación (una cuota típica de un colegio intermedio de la ciudad); los sueldos docentes, los del país.
// Lo propio: se vende una vez por año (la inscripción), los alumnos se quedan años (cada año pasan de grado y los
// que terminan se van), los docentes son la mitad o más de los costos, la reputación tarda años en construirse y se
// pierde rápido, y el Estado habilita, inspecciona y a veces pone topes a las cuotas.

import type { DatosRubroEducacion } from '../tipos';

export const RUBRO_COLEGIO: DatosRubroEducacion = {
  id: 'colegio',
  familia: 'educacion',
  tipo: 'colegio',
  nombre: 'Colegio privado',
  nicho: 'Colegio bilingüe de jardín, primaria y secundaria',
  descripcion:
    'Alquilás un edificio, lo habilitás y abrís la inscripción. Las familias se anotan una vez por año y se quedan años: cada año los chicos pasan de grado. Los docentes son más de la mitad del costo, las cuotas se ajustan una vez por año (y a veces el Estado pone topes), y la reputación tarda años en construirse.',
  modelos: [
    { id: 'jardinPrimaria', nombre: 'Jardín y primaria', descripcion: 'Dos niveles: menos aulas y docentes. Al terminar la primaria los chicos se van (hasta que abras la secundaria).' },
    { id: 'completo', nombre: 'Los tres niveles', descripcion: 'Jardín, primaria y secundaria desde el principio: más aulas y docentes, pero las familias se quedan hasta el final.' },
  ],
  clientes: [
    { id: 'barrio', nombre: 'Familias del barrio', descripcion: 'Eligen por cercanía y por lo que dicen otras familias; miran la cuota.' },
    { id: 'exigentes', nombre: 'Familias exigentes', descripcion: 'Buscan excelencia: pagan más, miran los resultados y se van rápido si algo falla.' },
  ],
  elasticidad: { barato: -2.2, intermedio: -1.7, premium: -1.1 },
  pesoSegmento: { barato: 0.4, intermedio: 0.4, premium: 0.2 },
  sensibilidad: { economia: 0.6, tasas: 0.2, tipoDeCambio: 0.1, modas: 0 },
  canales: [
    { id: 'jornadas', nombre: 'Jornadas abiertas y visitas', descripcion: 'Las familias recorren el colegio y conocen a los docentes: pocas, pero las que vienen se anotan y lo cuentan.', costoPorContactoUSD: 30, techo: 0.05, demora: 3, construyeMarca: 1, nivelPrecio: 'servicios' },
    { id: 'redes', nombre: 'Redes y anuncios en el barrio', descripcion: 'Fotos de actos, proyectos y salidas: te conocen, pero no alcanza para que te elijan.', costoPorContactoUSD: 1.2, techo: 0.12, demora: 2, construyeMarca: 0.5, nivelPrecio: 'servicios' },
    { id: 'carteles', nombre: 'Carteles y folletos', descripcion: 'En la puerta de los jardines y en las plazas del barrio: barato y local.', costoPorContactoUSD: 0.5, techo: 0.08, demora: 2, construyeMarca: 0.3, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'academico', nombre: 'Dirección de estudios', puesto: 'directorAcademico', habilidad: 'gestion', descripcion: 'Planes de estudio, docentes y resultados.', efecto: 'Mejores resultados y docentes más contentos (menos paros y menos rotación).' },
    { id: 'marketing', nombre: 'Admisiones y comunicación', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'Jornadas abiertas, entrevistas y la relación con las familias.', efecto: 'Más inscriptos por cada familia que visita y menos que se van.' },
    { id: 'finanzas', nombre: 'Dirección de administración', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Cuotas, cobranza y la plata de la matrícula.', efecto: 'Menos morosidad y mejor rinde la plata cobrada por adelantado.' },
  ],
  areas: [
    { id: 'docentes', nombre: 'Docentes', puesto: 'docente', descripcion: 'Maestras, maestros, profesores y especiales (inglés, música, educación física). Se necesitan entre 1,5 y 2 por división; el colegio los toma según las divisiones que abre cada año.', rotacionAnual: 0.12, semanasContratar: 4, semanasAprendizaje: 20, productividadInicial: 0.7, escasez: 0.3 },
    { id: 'noDocentes', nombre: 'Preceptores y personal', puesto: 'preceptor', descripcion: 'Preceptores, secretaría y maestranza: uno cada dos divisiones, más o menos.', rotacionAnual: 0.15, semanasContratar: 3, semanasAprendizaje: 8, productividadInicial: 0.7, escasez: 0.2 },
  ],
  valuacion: {
    metodo: 'Múltiplo del EBITDA',
    descripcion: 'Entre 7 y 10 veces lo que gana por año: los ingresos son muy previsibles (las familias se quedan años).',
  },
  escala: ['Un jardín y primaria', 'Colegio con los tres niveles', 'Colegio con varias divisiones por grado', 'Red de colegios', 'Instituto o universidad'],
  nombresCompetidores: ['Colegio Los Álamos', 'Instituto del Sol', 'Escuela Nueva Esperanza', 'Colegio Los Robles', 'Instituto Belgrano Norte', 'Escuela del Parque', 'Colegio Santa Lucía del Valle', 'Escuela Integral Arcoíris', 'Instituto Horizonte', 'Colegio del Lago'],
  ajusteSegmento: {
    barato: { precio: 0.6, costo: 0.85, inversion: 0.8, calidadEsperada: 45 },
    intermedio: { precio: 1, costo: 1, inversion: 1, calidadEsperada: 58 },
    premium: { precio: 1.7, costo: 1.25, inversion: 1.4, calidadEsperada: 72 },
  },
  grados: {
    AR: [
      { nivel: 'inicial', nombre: 'Sala de 3' }, { nivel: 'inicial', nombre: 'Sala de 4' }, { nivel: 'inicial', nombre: 'Sala de 5' },
      { nivel: 'primaria', nombre: '1.er grado' }, { nivel: 'primaria', nombre: '2.º grado' }, { nivel: 'primaria', nombre: '3.er grado' }, { nivel: 'primaria', nombre: '4.º grado' }, { nivel: 'primaria', nombre: '5.º grado' }, { nivel: 'primaria', nombre: '6.º grado' },
      { nivel: 'secundaria', nombre: '1.er año' }, { nivel: 'secundaria', nombre: '2.º año' }, { nivel: 'secundaria', nombre: '3.er año' }, { nivel: 'secundaria', nombre: '4.º año' }, { nivel: 'secundaria', nombre: '5.º año' },
    ],
    US: [
      { nivel: 'inicial', nombre: 'Pre-K 3' }, { nivel: 'inicial', nombre: 'Pre-K 4' },
      { nivel: 'primaria', nombre: 'Kinder' }, { nivel: 'primaria', nombre: 'Grado 1' }, { nivel: 'primaria', nombre: 'Grado 2' }, { nivel: 'primaria', nombre: 'Grado 3' }, { nivel: 'primaria', nombre: 'Grado 4' }, { nivel: 'primaria', nombre: 'Grado 5' },
      { nivel: 'secundaria', nombre: 'Grado 6' }, { nivel: 'secundaria', nombre: 'Grado 7' }, { nivel: 'secundaria', nombre: 'Grado 8' }, { nivel: 'secundaria', nombre: 'Grado 9' }, { nivel: 'secundaria', nombre: 'Grado 10' }, { nivel: 'secundaria', nombre: 'Grado 11' }, { nivel: 'secundaria', nombre: 'Grado 12' },
    ],
  },
  // Argentina: clases de marzo a diciembre, inscripción desde agosto. EE. UU.: de septiembre a junio, inscripción desde enero.
  calendario: {
    AR: { inicioClases: 2, cuotas: 10, inscripcionDesde: 7 },
    US: { inicioClases: 8, cuotas: 10, inscripcionDesde: 0 },
  },
  cuotaMesUSD: 1250,
  matriculaCuotas: 1,
  alumnosPorAula: { AR: 25, US: 18 },
  maxAlumnosAula: 32,
  docentesPorDivision: { inicial: 1.4, primaria: 1.6, secundaria: 2.0 },
  noDocentesPorDivision: 0.55,
  ninosPorGrado: { AR: 600, US: 450 },
  alquilerAulaMesUSD: 1200,
  fijoAulaMesUSD: 600,
  adecuacionAulaUSD: 10_000,
  materialAlumnoMesUSD: 25,
  semanasHabilitacion: { AR: 22, US: 16 },
  aulasIniciales: { barato: 6, intermedio: 8, premium: 10 },
  propuestas: [
    { id: 'bilingue', nombre: 'Bilingüe', descripcion: 'Inglés intensivo todos los días, con docentes de inglés en cada grado.', docentesExtra: 0.5, costoAlumnoMesUSD: 0, fijoMesUSD: 0, inversionUSD: 5_000, atractivo: 8, precioExtra: 0.2 },
    { id: 'jornada', nombre: 'Doble jornada', descripcion: 'Los chicos se quedan todo el día: comedor, talleres y más horas de clase. Las familias que trabajan lo valoran mucho.', docentesExtra: 0.6, costoAlumnoMesUSD: 90, fijoMesUSD: 0, inversionUSD: 20_000, atractivo: 5, precioExtra: 0.35 },
    { id: 'deportes', nombre: 'Deportes y campo propio', descripcion: 'Campo de deportes, micros y torneos con otros colegios.', docentesExtra: 0.15, costoAlumnoMesUSD: 0, fijoMesUSD: 3_500, inversionUSD: 10_000, atractivo: 5, precioExtra: 0.08 },
    { id: 'tecnologia', nombre: 'Tecnología y robótica', descripcion: 'Laboratorio, computadoras y robótica desde el jardín.', docentesExtra: 0.1, costoAlumnoMesUSD: 6, fijoMesUSD: 300, inversionUSD: 25_000, atractivo: 4, precioExtra: 0.06 },
  ],
  mercadoUSD: 70_000_000_000,
  calidadCompetidores: [40, 80],
};
