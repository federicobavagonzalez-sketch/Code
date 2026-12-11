// Rubro K2 — Agencia de publicidad. Nicho: agencia creativa y de marketing digital.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Cuentas con abono mensual que se ganan en concursos y se pierden en revisiones; la agencia compra los
// medios antes de cobrarlos.

import type { DatosRubroServicios } from '../tipos';

export const RUBRO_AGENCIA: DatosRubroServicios = {
  id: 'agencia',
  familia: 'servicios',
  nombre: 'Agencia de publicidad',
  nicho: 'Agencia creativa y de marketing digital',
  descripcion:
    'Cuentas que pagan un abono por mes (redes, contenidos y anuncios), campañas sueltas y concursos para ganar marcas grandes. La agencia compra los medios antes de cobrarlos y cada año el cliente puede llamar a concurso de nuevo.',
  modelos: [
    { id: 'cuentas', nombre: 'Cuentas con abono', descripcion: 'Un abono mensual por cuenta, más lo que el cliente invierte en anuncios (con tu comisión).' },
    { id: 'campanas', nombre: 'Campañas y cuentas', descripcion: 'Además, campañas por proyecto: más plata de golpe, pero hay que volver a venderlas.' },
  ],
  clientes: [
    { id: 'pymes', nombre: 'Pymes y marcas chicas', descripcion: 'Cuentas chicas que deciden rápido y cambian de agencia seguido.' },
    { id: 'grandes', nombre: 'Marcas grandes', descripcion: 'Cuentas grandes que se ganan en concurso contra otras agencias.' },
    { id: 'todos', nombre: 'Chicas y grandes', descripcion: 'Las dos cosas.' },
  ],
  elasticidad: { barato: -1.3, intermedio: -1.0, premium: -0.6 },
  pesoSegmento: { barato: 0.4, intermedio: 0.4, premium: 0.2 },
  sensibilidad: { economia: 0.85, tasas: 0.2, tipoDeCambio: 0, modas: 0.5 },
  canales: [
    { id: 'premios', nombre: 'Festivales y premios de creatividad', descripcion: 'Inscribir trabajos en festivales. Caro; si ganás, las marcas te llaman.', costoPorContactoUSD: 2_500, techo: 0.06, demora: 12, construyeMarca: 1.8, nivelPrecio: 'servicios' },
    { id: 'redes', nombre: 'Tus propias redes y casos', descripcion: 'Mostrar tus trabajos en redes y en tu sitio. Barato, pero llegan sobre todo marcas chicas.', costoPorContactoUSD: 350, techo: 0.14, demora: 4, construyeMarca: 0.5, nivelPrecio: 'servicios' },
    { id: 'eventos', nombre: 'Eventos de marketing', descripcion: 'Charlas y encuentros con gerentes de marketing.', costoPorContactoUSD: 1_200, techo: 0.08, demora: 4, construyeMarca: 0.8, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'comercial', nombre: 'Director de cuentas', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Consigue cuentas y las cuida para que no se vayan.', efecto: 'Más pedidos, más concursos ganados y menos cuentas que se pierden.' },
    { id: 'operaciones', nombre: 'Director creativo', puesto: 'directorMarketing', habilidad: 'liderazgo', descripcion: 'La cabeza creativa: de él dependen los premios y la calidad.', efecto: 'Trabajos mejores, más premios y clientes más contentos.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Cobranzas, pagos a medios y bancos.', efecto: 'Mejor tasa en los préstamos y cobranzas más rápidas.' },
  ],
  areas: [
    { id: 'juniors', nombre: 'Diseñadores y redactores juniors', puesto: 'disenadorJunior', descripcion: 'Hacen las piezas, los posteos y las adaptaciones.', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 14, productividadInicial: 0.55, escasez: 0.6 },
    { id: 'seniors', nombre: 'Creativos seniors', puesto: 'creativoSenior', descripcion: 'Las ideas y la dirección de arte. Son lo que hace ganar concursos.', rotacionAnual: 0.22, semanasContratar: 6, semanasAprendizaje: 12, productividadInicial: 0.6, escasez: 1.1 },
    { id: 'gerentes', nombre: 'Ejecutivos de cuentas', puesto: 'ejecutivoCuentas', descripcion: 'Atienden al cliente, ordenan el trabajo y preparan los concursos.', rotacionAnual: 0.2, semanasContratar: 5, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 0.9 },
    { id: 'administracion', nombre: 'Administración', puesto: 'administrativo', descripcion: 'Facturación, cobranzas y pagos a los medios.', rotacionAnual: 0.15, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo de EBITDA',
    descripcion: 'Entre 5 y 8 veces la ganancia operativa (EBITDA). Vale más con cuentas que pagan abono hace años y menos si una sola cuenta es gran parte de lo que factura.',
  },
  escala: [
    'Cuentas chicas con vos haciendo todo',
    'Un equipo creativo y ejecutivos de cuentas',
    'Ganar concursos de marcas grandes',
    'Premios que traen clientes solos',
    'Oficinas en otras ciudades',
    'Que te compre un holding global (Fase 6)',
  ],
  nombresCompetidores: ['Agencia Bisagra', 'Cráneo Creativos', 'Estudio Ladrillo', 'Faro Publicidad', 'La Usina', 'Mostaza & Pan', 'Ruido Blanco', 'Tinta Roja'],
  tiposProyecto: [
    { id: 'cuenta', nombre: 'Cuenta mensual (redes, contenidos y anuncios)', descripcion: 'Abono por mes y la inversión del cliente en anuncios, con tu comisión.', cliente: 'pyme', peso: 3, horas: [60, 220], semanas: [12, 12], mezcla: { junior: 0.55, senior: 0.3, gerente: 0.15 }, recurrente: true, medios: 1.5, especialidad: 'digital' },
    { id: 'web', nombre: 'Sitio y piezas digitales', descripcion: 'Un proyecto corto de diseño.', cliente: 'pyme', peso: 2, horas: [120, 400], semanas: [3, 8], mezcla: { junior: 0.55, senior: 0.35, gerente: 0.1 }, especialidad: 'digital' },
    { id: 'campana', nombre: 'Campaña de lanzamiento', descripcion: 'Una idea, piezas para todos los medios y la producción.', cliente: 'grande', peso: 3, horas: [250, 900], semanas: [4, 10], mezcla: { junior: 0.45, senior: 0.4, gerente: 0.15 }, especialidad: 'marca' },
    { id: 'cuentaGrande', nombre: 'Cuenta de una marca grande', descripcion: 'Se gana en concurso contra otras agencias: hay que presentar ideas sin cobrar. Si la ganás, es un abono grande por uno o dos años.', cliente: 'grande', peso: 1, horas: [250, 700], semanas: [12, 24], mezcla: { junior: 0.45, senior: 0.35, gerente: 0.2 }, recurrente: true, medios: 3, concurso: true, especialidad: 'marca' },
    { id: 'contenidos', nombre: 'Contenidos para redes', descripcion: 'Producción mensual de videos y posteos.', cliente: 'pyme', peso: 1.5, horas: [80, 200], semanas: [6, 12], mezcla: { junior: 0.6, senior: 0.3, gerente: 0.1 }, recurrente: true, medios: 0.8, especialidad: 'contenidos' },
  ],
  tarifaHoraUSD: { junior: 90, senior: 160, gerente: 200 },
  factorSegmento: { barato: 0.65, intermedio: 1, premium: 1.5 },
  nivelPais: { AR: 0.65, US: 1 },
  horasSemana: 40,
  facturableMax: { junior: 0.75, senior: 0.7, gerente: 0.5 },
  rindeJunior: 0.55,
  cobros: [
    { id: 'hora', nombre: 'Por hora', descripcion: 'Campañas y piezas cobradas por las horas que llevan.' },
    { id: 'fijo', nombre: 'Precio cerrado', descripcion: 'Un precio por campaña (con 15% de margen de seguridad). Si se pasa de horas, las ponés vos.' },
  ],
  especialidades: [
    { id: 'digital', nombre: 'Rendimiento digital', descripcion: 'Anuncios medidos al centavo, sitios, redes.' },
    { id: 'marca', nombre: 'Marca y creatividad', descripcion: 'Campañas grandes e ideas que ganan premios.' },
    { id: 'contenidos', nombre: 'Contenidos', descripcion: 'Videos y posteos todos los meses.' },
  ],
  fraccionEspecialidad: 0.4,
  pedidosPorSocioMes: 3.2,
  cicloSemanas: [2, 10],
  preparacion: { fraccion: 0.04, minimo: 8, maximo: 100 },
  cierreBase: 0.38,
  riesgoPasarse: 0.35,
  excesoPromedio: 0.3,
  semanasCobro: { pyme: 8, grande: 12, gobierno: 17, exterior: 8 },
  // Fin de año: lanzamientos, fiestas y presupuestos que hay que usar.
  estacionalidad: [0.8, 0.85, 0.95, 0.95, 1.0, 1.0, 0.95, 1.0, 1.05, 1.15, 1.2, 1.1],
  calidadCompetidores: [40, 75],
  vuelveAnual: 0.35,
  bajaRenovacion: 0.3,
  comisionMedios: 0.12,
  semanasPagoMedios: 3,
  mercadoUSD: 70_000_000_000,
};
