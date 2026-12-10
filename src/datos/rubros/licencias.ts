// Rubro S1 — Software con licencia. Nicho: sistema de gestión para concesionarias, instalado en la compu del cliente.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Se vende una vez (la licencia), se instala con un proyecto de horas y se cobra mantenimiento todos los años.
// Desde que llegó la nube, este mercado se achica un poco cada año.

import type { DatosRubroLicencias } from '../tipos';

export const RUBRO_LICENCIAS: DatosRubroLicencias = {
  id: 'licencias',
  familia: 'software',
  nombre: 'Software con licencia',
  nicho: 'Sistema de gestión para concesionarias',
  descripcion:
    'Vendés licencias por puesto, las instalás con un proyecto de horas y cobrás mantenimiento todos los años. Ventas largas, cobros a 60–90 días y proyectos que se pueden pasar de horas. Un mercado que se achica de a poco.',
  modelos: [
    { id: 'licencia', nombre: 'Licencia + mantenimiento anual', descripcion: 'El cliente paga la licencia una vez y un porcentaje por año para tener soporte y actualizaciones.' },
    { id: 'implementacion', nombre: 'Licencia + implementación llave en mano', descripcion: 'Además vendés el proyecto de instalación, migración de datos y capacitación.' },
  ],
  clientes: [
    { id: 'pymes', nombre: 'Concesionarias chicas y medianas', descripcion: 'Entre 4 y 30 puestos. Deciden en meses y miran mucho el precio.' },
    { id: 'grandes', nombre: 'Grupos de concesionarias', descripcion: 'Muchas sucursales y cientos de puestos. Ventas de casi un año que exigen funciones de grande.' },
    { id: 'ambos', nombre: 'Chicas y grupos', descripcion: 'Las dos cosas, con vendedores para cada una.' },
  ],
  elasticidad: { barato: -1.2, intermedio: -0.8, premium: -0.5 },
  pesoSegmento: { barato: 0.35, intermedio: 0.45, premium: 0.2 },
  sensibilidad: { economia: 0.6, tasas: 0.3, tipoDeCambio: 0.3, modas: 0 },
  canales: [
    {
      id: 'ferias',
      nombre: 'Ferias y congresos del sector',
      descripcion: 'Donde se juntan los dueños de concesionarias. Caro, pero trae interesados serios y marca.',
      costoPorContactoUSD: 900,
      techo: 0.12,
      demora: 4,
      construyeMarca: 1.2,
      nivelPrecio: 'software',
    },
    {
      id: 'revistas',
      nombre: 'Revistas y sitios del sector automotor',
      descripcion: 'Avisos donde leen los concesionarios. Barato por contacto, pero pocos están listos para comprar.',
      costoPorContactoUSD: 260,
      techo: 0.1,
      demora: 6,
      construyeMarca: 0.6,
      nivelPrecio: 'software',
    },
    {
      id: 'llamados',
      nombre: 'Llamados y visitas en frío',
      descripcion: 'Un equipo que llama a concesionarias una por una para conseguir reuniones.',
      costoPorContactoUSD: 420,
      techo: 0.15,
      demora: 2,
      construyeMarca: 0.15,
      nivelPrecio: 'software',
    },
  ],
  cargos: [
    { id: 'cto', nombre: 'Director de tecnología (CTO)', puesto: 'cto', habilidad: 'tecnica', descripcion: 'Dirige ingeniería y el producto.', efecto: 'Más velocidad de ingeniería y menos deuda técnica.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Arma el equipo de ventas y los revendedores.', efecto: 'Más oportunidades, ventas más cortas y más cierres.' },
    { id: 'operaciones', nombre: 'Gerente de implementaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Planifica los proyectos y controla las horas.', efecto: 'Los proyectos se pasan menos de horas y los clientes quedan más contentos.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Cobranzas, caja y bancos.', efecto: 'Mejor tasa en los préstamos y cobranzas más rápidas.' },
  ],
  areas: [
    { id: 'ingenieria', nombre: 'Ingeniería', puesto: 'desarrollador', descripcion: 'Construye y mantiene el sistema.', rotacionAnual: 0.12, semanasContratar: 6, semanasAprendizaje: 14, productividadInicial: 0.35, escasez: 1.2 },
    { id: 'ventas', nombre: 'Vendedores', puesto: 'vendedorEmpresas', descripcion: 'Visitan concesionarias, hacen demos y cierran licencias.', rotacionAnual: 0.22, semanasContratar: 5, semanasAprendizaje: 16, productividadInicial: 0.25, escasez: 1.0 },
    { id: 'implementacion', nombre: 'Consultores de implementación', puesto: 'consultorImplementacion', descripcion: 'Instalan el sistema, migran los datos y capacitan a la gente del cliente. Cada uno rinde unas 30 horas por semana.', rotacionAnual: 0.2, semanasContratar: 5, semanasAprendizaje: 12, productividadInicial: 0.45, escasez: 1.0 },
    { id: 'soporte', nombre: 'Soporte', puesto: 'soporte', descripcion: 'Atiende a los clientes con mantenimiento. Sin soporte, dejan de renovar.', rotacionAnual: 0.25, semanasContratar: 3, semanasAprendizaje: 8, productividadInicial: 0.5, escasez: 0.6 },
    { id: 'administracion', nombre: 'Administración', puesto: 'administrativo', descripcion: 'Facturación, cobranzas y contabilidad.', rotacionAnual: 0.15, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo de EBITDA',
    descripcion: 'Se paga entre 10 y 15 veces la ganancia operativa (EBITDA), algo menos si el mercado se achica rápido. El mantenimiento que se renueva todos los años vale más que las licencias de una sola vez.',
  },
  escala: [
    'Primeras concesionarias, vendidas por vos',
    'Vendedores propios y consultores de implementación',
    'Revendedores en otras provincias o estados',
    'Grupos de concesionarias con muchas sucursales',
    'Versión web para no quedar viejo frente a la nube',
    'Comprar competidores (Fase 6)',
  ],
  nombresCompetidores: ['AutoGestor', 'Concesys', 'DealerPro', 'Motora Software', 'Ruedas ERP', 'Kilómetro Cero Sistemas', 'Torque Gestión', 'Patente Soft'],
  funciones: [
    { id: 'mvp', nombre: 'Stock de vehículos y ventas (primera versión)', descripcion: 'Unidades en stock, reservas, ventas y comisiones. Sin esto no hay nada para vender.', esfuerzo: 30, valorPyme: 40, valorGrande: 10 },
    { id: 'taller', nombre: 'Taller y repuestos', descripcion: 'Órdenes de trabajo, turnos del taller y stock de repuestos.', esfuerzo: 30, valorPyme: 14, valorGrande: 10, requiere: ['mvp'] },
    { id: 'contable', nombre: 'Contabilidad e impuestos integrados', descripcion: 'Asientos automáticos, libros de IVA y facturas.', esfuerzo: 26, valorPyme: 9, valorGrande: 9, requiere: ['mvp'] },
    { id: 'financiacion', nombre: 'Créditos, prendas y seguros', descripcion: 'Arma la financiación del auto con bancos y aseguradoras.', esfuerzo: 20, valorPyme: 8, valorGrande: 6, requiere: ['mvp'] },
    { id: 'crm', nombre: 'Seguimiento de clientes (CRM)', descripcion: 'Interesados, pruebas de manejo y avisos de service.', esfuerzo: 18, valorPyme: 7, valorGrande: 7, requiere: ['mvp'] },
    { id: 'multisucursal', nombre: 'Varias sucursales y empresas', descripcion: 'Los grupos de concesionarias no compran sin esto.', esfuerzo: 24, valorPyme: 3, valorGrande: 16, exigidaPorGrandes: true, requiere: ['mvp'] },
    { id: 'automotrices', nombre: 'Conexión con las automotrices', descripcion: 'Pedidos de unidades y garantías directo con la fábrica. Los grupos grandes lo exigen.', esfuerzo: 28, valorPyme: 8, valorGrande: 12, exigidaPorGrandes: true, requiere: ['mvp'] },
    { id: 'reportes', nombre: 'Reportes para la gerencia', descripcion: 'Rentabilidad por unidad, por vendedor y por sucursal.', esfuerzo: 12, valorPyme: 5, valorGrande: 8, requiere: ['mvp'] },
    { id: 'instalador', nombre: 'Instalador y migración automática', descripcion: 'Instalar y pasar los datos del sistema viejo lleva menos horas (un 30% menos por proyecto).', esfuerzo: 16, valorPyme: 3, valorGrande: 3, efecto: 'menosHoras', requiere: ['mvp'] },
    { id: 'web', nombre: 'Versión web (acceso desde cualquier lado)', descripcion: 'El sistema se usa desde el navegador y el celular. Menos clientes se van a la nube.', esfuerzo: 45, valorPyme: 8, valorGrande: 10, efecto: 'web', requiere: ['mvp'] },
    { id: 'ayuda', nombre: 'Centro de ayuda y capacitación en video', descripcion: 'Los usuarios resuelven solos: menos consultas al soporte.', esfuerzo: 10, valorPyme: 3, valorGrande: 2, efecto: 'menosSoporte', requiere: ['mvp'] },
  ],
  fraccionNicho: 0.0072,
  fraccionGrandes: 0.012,
  enMercadoAnual: 0.09,
  caidaMercadoAnual: 0.05,
  precioPuesto: { barato: 700, intermedio: 1_500, premium: 3_000 },
  puestos: { pyme: [4, 30], grande: [40, 250] },
  mantenimientoTipico: 0.2,
  comisionRevendedor: 0.3,
  alcanceRevendedores: 0.06,
  horasPorPuesto: 10,
  tarifaHoraUSD: { barato: 90, intermedio: 150, premium: 220 },
  horasConsultorSemana: 30,
  riesgoPasarse: 0.35,
  excesoPromedio: 0.35,
  // Un vendedor de campo arma unas 5 oportunidades por mes; una concesionaria chica decide en 1,5 a 5 meses.
  oportunidadesPorVendedorMes: 5,
  cicloVentaSemanas: [6, 20],
  fraccionDemo: 0.5,
  // El mantenimiento que pagan los clientes es para recibir actualizaciones: cambios de impuestos y normas,
  // versiones nuevas de Windows, bancos y automotrices que cambian sus sistemas. Un cuarto de programador fijo
  // más uno cada 120 clientes; si no alcanza, el sistema envejece.
  actualizacion: { base: 0.25, clientesPorProgramador: 120 },
  cierreBase: 0.4,
  bajaMantenimientoAnual: 0.1,
  // Una concesionaria chica paga a 30–45 días; un grupo grande, a 60–90.
  semanasCobro: { pyme: 6, grande: 10 },
  // Las concesionarias compran más a fin de año (cierre de ejercicio y presupuesto que hay que usar).
  estacionalidad: [0.8, 0.85, 0.95, 0.9, 0.95, 1.0, 0.85, 0.9, 1.0, 1.05, 1.15, 1.6],
  clientesPorAgente: 60,
  calidadCompetidores: [40, 65],
};
