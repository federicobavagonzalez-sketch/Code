// Rubro K1 — Consultora de gestión. Nicho: estrategia y operaciones para empresas medianas y grandes.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Se venden horas de gente: crecer es contratar, y el margen depende de cuántas horas se facturan.

import type { DatosRubroServicios } from '../tipos';

export const RUBRO_CONSULTORA: DatosRubroServicios = {
  id: 'consultora',
  familia: 'servicios',
  nombre: 'Consultora de gestión',
  nicho: 'Estrategia y operaciones para empresas medianas',
  descripcion:
    'Vendés horas de gente que sabe: diagnósticos, planes y proyectos para bajar costos. Crecer es contratar, el margen depende de cuántas horas se facturan y los clientes siguen a los socios que los atienden.',
  modelos: [
    { id: 'proyectos', nombre: 'Proyectos', descripcion: 'Cada trabajo con su propuesta, su equipo y su precio: por hora, cerrado o atado al resultado.' },
    { id: 'abonos', nombre: 'Proyectos y abonos', descripcion: 'Además, asesoría mensual a directorios: menos horas, pero se repite.' },
  ],
  clientes: [
    { id: 'pymes', nombre: 'Empresas medianas', descripcion: 'Proyectos chicos y cortos; deciden rápido y pagan a 30–45 días.' },
    { id: 'grandes', nombre: 'Empresas grandes', descripcion: 'Proyectos de meses con equipos grandes. Deciden lento y pagan a 60 días.' },
    { id: 'todos', nombre: 'Empresas y gobierno', descripcion: 'También organismos públicos: proyectos grandes que se pagan a 4 meses.' },
  ],
  elasticidad: { barato: -1.1, intermedio: -0.8, premium: -0.5 },
  pesoSegmento: { barato: 0.3, intermedio: 0.45, premium: 0.25 },
  sensibilidad: { economia: 0.8, tasas: 0.25, tipoDeCambio: 0, modas: 0.2 },
  canales: [
    { id: 'publicaciones', nombre: 'Informes y artículos', descripcion: 'Estudios del sector y notas en medios de negocios. Construyen reputación; tardan en traer clientes.', costoPorContactoUSD: 1_400, techo: 0.1, demora: 10, construyeMarca: 1.4, nivelPrecio: 'servicios' },
    { id: 'eventos', nombre: 'Desayunos y congresos', descripcion: 'Reunir a gerentes en un desayuno o hablar en un congreso. Caro, pero trae conversaciones serias.', costoPorContactoUSD: 2_200, techo: 0.08, demora: 4, construyeMarca: 0.9, nivelPrecio: 'servicios' },
    { id: 'redes', nombre: 'Redes profesionales', descripcion: 'Publicaciones y mensajes en redes de negocios. Barato por contacto, pero pocos están por contratar.', costoPorContactoUSD: 600, techo: 0.12, demora: 3, construyeMarca: 0.4, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'comercial', nombre: 'Socio comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Un socio que trae clientes con sus contactos.', efecto: 'Muchos más pedidos y más propuestas ganadas.' },
    { id: 'operaciones', nombre: 'Socio de entrega', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Arma los equipos y controla las horas de cada proyecto.', efecto: 'Los proyectos se pasan menos de horas y salen mejor.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Cobranzas, caja y bancos.', efecto: 'Mejor tasa en los préstamos y cobranzas más rápidas.' },
    { id: 'marketing', nombre: 'Director de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'Publicaciones, eventos y la marca de la consultora.', efecto: 'Los canales traen más contactos por el mismo gasto.' },
  ],
  areas: [
    { id: 'juniors', nombre: 'Analistas (juniors)', puesto: 'analistaConsultoria', descripcion: 'Recién recibidos: arman las planillas, las entrevistas y las presentaciones. Baratos, pero solos se equivocan.', rotacionAnual: 0.22, semanasContratar: 4, semanasAprendizaje: 20, productividadInicial: 0.5, escasez: 0.7 },
    { id: 'seniors', nombre: 'Consultores (seniors)', puesto: 'consultorSenior', descripcion: 'Saben del tema y le dan forma al trabajo. Son la calidad del proyecto.', rotacionAnual: 0.16, semanasContratar: 8, semanasAprendizaje: 16, productividadInicial: 0.6, escasez: 1.2 },
    { id: 'gerentes', nombre: 'Gerentes de proyecto', puesto: 'gerenteConsultoria', descripcion: 'Dirigen los proyectos, preparan propuestas y venden. Facturan menos horas, pero sin ellos los proyectos se desordenan.', rotacionAnual: 0.12, semanasContratar: 10, semanasAprendizaje: 14, productividadInicial: 0.6, escasez: 1.4 },
    { id: 'administracion', nombre: 'Administración', puesto: 'administrativo', descripcion: 'Facturación, cobranzas y contabilidad.', rotacionAnual: 0.15, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo de EBITDA',
    descripcion: 'Entre 6 y 10 veces la ganancia operativa (EBITDA). Vale más si hay abonos que se repiten, si los clientes no dependen de una sola persona y si ningún cliente pesa demasiado.',
  },
  escala: [
    'Vos solo con tus contactos',
    'Una pirámide: analistas, consultores y gerentes',
    'Socios que traen clientes propios',
    'Especializarte y cobrar más',
    'Oficinas en otras ciudades',
    'Comprar consultoras chicas o que te compre una red global (Fase 6)',
  ],
  nombresCompetidores: ['Altura Consultores', 'Brújula Gestión', 'Cimiento Partners', 'Delta Estrategia', 'Eje Asesores', 'Faro & Asociados', 'Grupo Vértice', 'Horizonte Consulting'],
  tiposProyecto: [
    { id: 'diagnostico', nombre: 'Diagnóstico de operaciones', descripcion: 'Entender dónde se pierde plata y qué cambiar primero.', cliente: 'pyme', peso: 3, horas: [160, 480], semanas: [4, 8], mezcla: { junior: 0.45, senior: 0.35, gerente: 0.2 }, especialidad: 'operaciones' },
    { id: 'estrategia', nombre: 'Plan estratégico', descripcion: 'Dónde competir, qué comprar, qué cerrar. Lo presenta un socio ante el directorio.', cliente: 'grande', peso: 2, horas: [600, 1800], semanas: [8, 16], mezcla: { junior: 0.4, senior: 0.35, gerente: 0.25 }, especialidad: 'finanzas' },
    { id: 'transformacion', nombre: 'Mejora de procesos y costos', descripcion: 'Un equipo varios meses en el cliente, rediseñando cómo trabaja.', cliente: 'grande', peso: 2, horas: [1500, 5000], semanas: [16, 36], mezcla: { junior: 0.55, senior: 0.32, gerente: 0.13 }, especialidad: 'operaciones' },
    { id: 'digital', nombre: 'Transformación digital', descripcion: 'Elegir sistemas, ordenar datos y acompañar el cambio.', cliente: 'grande', peso: 1.5, horas: [800, 3000], semanas: [12, 30], mezcla: { junior: 0.5, senior: 0.35, gerente: 0.15 }, especialidad: 'tecnologia' },
    { id: 'gobierno', nombre: 'Asesoría a un organismo público', descripcion: 'Proyectos grandes por licitación. Se paga a 4 meses.', cliente: 'gobierno', peso: 1, horas: [800, 3000], semanas: [12, 30], mezcla: { junior: 0.5, senior: 0.35, gerente: 0.15 }, especialidad: 'operaciones' },
    { id: 'abono', nombre: 'Asesoría mensual al directorio', descripcion: 'Unas horas por mes de un socio y su equipo. Poco, pero se repite.', cliente: 'pyme', peso: 1, horas: [40, 120], semanas: [6, 12], mezcla: { junior: 0.2, senior: 0.4, gerente: 0.4 }, recurrente: true, especialidad: 'finanzas' },
  ],
  tarifaHoraUSD: { junior: 180, senior: 350, gerente: 550 },
  factorSegmento: { barato: 0.6, intermedio: 1, premium: 1.6 },
  nivelPais: { AR: 0.65, US: 1 },
  horasSemana: 40,
  facturableMax: { junior: 0.72, senior: 0.68, gerente: 0.4 },
  rindeJunior: 0.6,
  cobros: [
    { id: 'hora', nombre: 'Por hora', descripcion: 'El cliente paga cada hora trabajada. Si el proyecto se pasa, paga más, pero se enoja.' },
    { id: 'fijo', nombre: 'Precio cerrado', descripcion: 'Un precio por todo el proyecto (con 15% de margen de seguridad). Si se pasa de horas, las ponés vos.' },
    { id: 'exito', nombre: 'Atado al resultado', descripcion: 'Cobrás 70% del precio cerrado y un bono si se logra el objetivo. Los clientes lo prefieren; si el trabajo sale bien, ganás más.' },
  ],
  especialidades: [
    { id: 'operaciones', nombre: 'Operaciones y costos', descripcion: 'Fábricas, logística, compras: el ahorro se mide.' },
    { id: 'finanzas', nombre: 'Finanzas y estrategia', descripcion: 'Planes, presupuestos, compras de empresas.' },
    { id: 'tecnologia', nombre: 'Tecnología', descripcion: 'Sistemas, datos y transformación digital.' },
  ],
  fraccionEspecialidad: 0.4,
  pedidosPorSocioMes: 2.4,
  cicloSemanas: [4, 18],
  preparacion: { fraccion: 0.03, minimo: 10, maximo: 60 },
  cierreBase: 0.4,
  riesgoPasarse: 0.3,
  excesoPromedio: 0.3,
  semanasCobro: { pyme: 6, grande: 9, gobierno: 17, exterior: 6 },
  // Los presupuestos se aprueban a principio de año: el primer trimestre es lento.
  estacionalidad: [0.65, 0.8, 0.95, 1.05, 1.05, 1.05, 0.95, 1.0, 1.1, 1.15, 1.1, 0.9],
  calidadCompetidores: [45, 75],
  vuelveAnual: 0.45,
  bajaRenovacion: 0.25,
  bonoExito: 0.6,
  mercadoUSD: 300_000_000_000,
};
