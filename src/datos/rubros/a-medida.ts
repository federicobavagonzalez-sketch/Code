// Rubro K3 — Software a medida. Nicho: desarrollo para empresas del exterior (exportación de servicios).
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Desde la Argentina se cobra en dólares y se paga en pesos: el tipo de cambio decide el margen.

import type { DatosRubroServicios } from '../tipos';

export const RUBRO_A_MEDIDA: DatosRubroServicios = {
  id: 'aMedida',
  familia: 'servicios',
  nombre: 'Software a medida',
  nicho: 'Desarrollo de sistemas para empresas (también del exterior)',
  descripcion:
    'Hacés sistemas y apps a pedido, o alquilás equipos de programadores por mes. Desde la Argentina se le vende sobre todo al exterior: cobrás en dólares y pagás sueldos en pesos. Los programadores buenos escasean y se van seguido.',
  modelos: [
    { id: 'proyectos', nombre: 'Proyectos a medida', descripcion: 'Cada sistema con su presupuesto, por hora o a precio cerrado.' },
    { id: 'equipos', nombre: 'Proyectos y equipos dedicados', descripcion: 'Además, equipos que trabajan para un cliente por un abono mensual.' },
  ],
  clientes: [
    { id: 'pymes', nombre: 'Pymes del país', descripcion: 'Sistemas chicos; pagan en moneda local.' },
    { id: 'exterior', nombre: 'Empresas del exterior', descripcion: 'Desde la Argentina: cobrás en dólares (en EE. UU., empresas de otros estados).' },
    { id: 'todos', nombre: 'Del país y del exterior', descripcion: 'Las dos cosas.' },
  ],
  elasticidad: { barato: -1.6, intermedio: -1.2, premium: -0.7 },
  pesoSegmento: { barato: 0.4, intermedio: 0.4, premium: 0.2 },
  sensibilidad: { economia: 0.6, tasas: 0.2, tipoDeCambio: 0.8, modas: 0.4 },
  canales: [
    { id: 'plataformas', nombre: 'Plataformas de trabajo remoto', descripcion: 'Sitios donde las empresas buscan programadores. Muchos pedidos, pero se compite por precio.', costoPorContactoUSD: 250, techo: 0.15, demora: 2, construyeMarca: 0.2, nivelPrecio: 'software' },
    { id: 'vendedor', nombre: 'Vendedor en el exterior', descripcion: 'Alguien que visita empresas afuera y consigue reuniones. Caro, pero trae clientes grandes.', costoPorContactoUSD: 1_800, techo: 0.08, demora: 8, construyeMarca: 0.8, nivelPrecio: 'servicios' },
    { id: 'contenido', nombre: 'Casos y artículos técnicos', descripcion: 'Mostrar lo que hiciste y escribir sobre tecnología.', costoPorContactoUSD: 700, techo: 0.1, demora: 8, construyeMarca: 1.1, nivelPrecio: 'software' },
  ],
  cargos: [
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Consigue clientes y negocia los contratos.', efecto: 'Más pedidos y más propuestas ganadas.' },
    { id: 'operaciones', nombre: 'Director de entrega', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Planifica los equipos y controla las horas.', efecto: 'Los proyectos se pasan menos de horas y salen mejor.' },
    { id: 'cto', nombre: 'Director de tecnología (CTO)', puesto: 'cto', habilidad: 'tecnica', descripcion: 'Arquitectura, buenas prácticas y entrevistas técnicas.', efecto: 'Trabajos de más calidad y programadores que aprenden más rápido.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Cobros del exterior, caja y bancos.', efecto: 'Mejor tasa en los préstamos y cobranzas más rápidas.' },
  ],
  areas: [
    { id: 'juniors', nombre: 'Programadores juniors', puesto: 'desarrolladorJunior', descripcion: 'Hacen las tareas más simples. Aprenden rápido si hay seniors cerca.', rotacionAnual: 0.3, semanasContratar: 4, semanasAprendizaje: 16, productividadInicial: 0.45, escasez: 0.8 },
    { id: 'seniors', nombre: 'Programadores seniors', puesto: 'desarrollador', descripcion: 'Resuelven lo difícil. Escasos: los buscan todas las empresas del mundo.', rotacionAnual: 0.24, semanasContratar: 8, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 1.5 },
    { id: 'gerentes', nombre: 'Líderes técnicos', puesto: 'liderTecnico', descripcion: 'Dirigen cada equipo, hablan con el cliente y estiman las propuestas.', rotacionAnual: 0.16, semanasContratar: 10, semanasAprendizaje: 12, productividadInicial: 0.6, escasez: 1.4 },
    { id: 'administracion', nombre: 'Administración', puesto: 'administrativo', descripcion: 'Facturación al exterior, cobranzas y contabilidad.', rotacionAnual: 0.15, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo de EBITDA',
    descripcion: 'Entre 5 y 8 veces la ganancia operativa (EBITDA). Vale más con equipos dedicados de contratos largos y clientes repartidos.',
  },
  escala: [
    'Vos y un par de programadores',
    'Equipos dedicados para clientes del exterior',
    'Un vendedor afuera y clientes grandes',
    'Especializarte en un sector',
    'Oficinas en otras ciudades y países',
    'Convertir lo que hacés en un producto propio o que te compre una empresa global (Fase 6)',
  ],
  nombresCompetidores: ['Bytes del Sur', 'Código Austral', 'DevFactory', 'Hornero Software', 'Nodo Labs', 'Pampa Dev', 'Ribera Tech', 'Tango Systems'],
  tiposProyecto: [
    { id: 'sistema', nombre: 'Sistema o app a medida', descripcion: 'Un sistema con su presupuesto y su fecha.', cliente: 'pyme', peso: 2.5, horas: [500, 2500], semanas: [8, 26], mezcla: { junior: 0.45, senior: 0.4, gerente: 0.15 }, especialidad: 'comercio' },
    { id: 'producto', nombre: 'Producto para una startup del exterior', descripcion: 'La primera versión de su producto. Cobrás en dólares.', cliente: 'exterior', peso: 2, horas: [800, 3000], semanas: [10, 30], mezcla: { junior: 0.4, senior: 0.45, gerente: 0.15 }, especialidad: 'fintech' },
    { id: 'equipo', nombre: 'Equipo dedicado', descripcion: 'Programadores que trabajan para el cliente por un abono mensual.', cliente: 'exterior', peso: 3, horas: [320, 1300], semanas: [6, 18], mezcla: { junior: 0.35, senior: 0.5, gerente: 0.15 }, recurrente: true, especialidad: 'fintech' },
    { id: 'integracion', nombre: 'Integración para una empresa grande', descripcion: 'Conectar sistemas viejos con nuevos. Largo y con muchas sorpresas.', cliente: 'grande', peso: 1.2, horas: [1500, 6000], semanas: [16, 40], mezcla: { junior: 0.35, senior: 0.45, gerente: 0.2 }, especialidad: 'salud' },
    { id: 'mantenimiento', nombre: 'Mantenimiento y mejoras', descripcion: 'Unas horas por mes para un sistema que ya funciona.', cliente: 'pyme', peso: 1.5, horas: [40, 160], semanas: [12, 12], mezcla: { junior: 0.5, senior: 0.4, gerente: 0.1 }, recurrente: true, especialidad: 'comercio' },
  ],
  tarifaHoraUSD: { junior: 120, senior: 185, gerente: 230 },
  tarifaExportacionUSD: { junior: 30, senior: 48, gerente: 65 },
  fraccionExterior: 0.7,
  factorSegmento: { barato: 0.7, intermedio: 1, premium: 1.45 },
  nivelPais: { AR: 0.6, US: 1 },
  horasSemana: 40,
  facturableMax: { junior: 0.75, senior: 0.72, gerente: 0.5 },
  rindeJunior: 0.5,
  cobros: [
    { id: 'hora', nombre: 'Por hora', descripcion: 'El cliente paga las horas trabajadas. Si se pasa, paga más, pero se enoja.' },
    { id: 'fijo', nombre: 'Precio cerrado', descripcion: 'Un precio por todo el sistema (con 15% de margen de seguridad). Si se pasa de horas, las ponés vos.' },
  ],
  especialidades: [
    { id: 'fintech', nombre: 'Finanzas y pagos', descripcion: 'Bancos, billeteras, startups de finanzas.' },
    { id: 'salud', nombre: 'Salud', descripcion: 'Historias clínicas, turnos, integraciones con hospitales.' },
    { id: 'comercio', nombre: 'Comercio y logística', descripcion: 'Tiendas online, stock, envíos.' },
  ],
  fraccionEspecialidad: 0.4,
  pedidosPorSocioMes: 2.8,
  cicloSemanas: [3, 12],
  preparacion: { fraccion: 0.025, minimo: 8, maximo: 70 },
  cierreBase: 0.38,
  riesgoPasarse: 0.4,
  excesoPromedio: 0.35,
  semanasCobro: { pyme: 6, grande: 9, gobierno: 17, exterior: 5 },
  estacionalidad: [0.9, 0.95, 1.0, 1.0, 1.0, 1.0, 0.95, 0.95, 1.05, 1.05, 1.05, 1.0],
  calidadCompetidores: [40, 75],
  vuelveAnual: 0.4,
  bajaRenovacion: 0.22,
  mercadoUSD: 40_000_000_000,
};
