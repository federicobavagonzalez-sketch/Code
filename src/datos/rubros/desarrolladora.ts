// Rubro R1 — Desarrolladora inmobiliaria. Nicho: edificios residenciales chicos y medianos.
// Valores de referencia: 2026, en dólares, por país (en la Argentina las propiedades se venden en dólares y la
// obra se paga en pesos: si el dólar sube más que los costos, construir sale más barato en dólares).
// Lo propio: todo se financia con preventa, fideicomisos o deuda; un proyecto dura años (terreno, permisos,
// obra y entrega) y las tasas deciden si se vende.

import type { DatosRubroInmobiliaria } from '../tipos';

export const RUBRO_DESARROLLADORA: DatosRubroInmobiliaria = {
  id: 'desarrolladora',
  familia: 'inmobiliaria',
  tipo: 'desarrolladora',
  nombre: 'Desarrolladora inmobiliaria',
  nicho: 'Edificios de departamentos de 4 a 60 unidades',
  descripcion:
    'Comprás un terreno (o lo pagás con departamentos), sacás los permisos, vendés en pozo y construís. Cada edificio dura dos a cuatro años y se financia con la preventa, con inversores o con un préstamo. Las tasas y la economía deciden si se vende.',
  modelos: [
    { id: 'venta', nombre: 'Construir para vender', descripcion: 'Vendés en pozo y al terminar. La plata vuelve al entregar.' },
    { id: 'renta', nombre: 'Vender y quedarte con algunas para alquilar', descripcion: 'Lo que no se vende al terminar lo alquilás: renta todos los meses, pero la plata queda atada al edificio.' },
  ],
  clientes: [
    { id: 'familias', nombre: 'Familias que se mudan', descripcion: 'Compran para vivir: dependen del crédito y de las tasas.' },
    { id: 'inversores', nombre: 'También inversores', descripcion: 'Compran en pozo para revender o alquilar: entran antes y piden descuento.' },
  ],
  elasticidad: { barato: -1.5, intermedio: -1, premium: -0.5 },
  pesoSegmento: { barato: 0.4, intermedio: 0.42, premium: 0.18 },
  sensibilidad: { economia: 1, tasas: 1, tipoDeCambio: 0.9, modas: 0 },
  canales: [
    { id: 'portales', nombre: 'Portales inmobiliarios', descripcion: 'Publicar las unidades con fotos y planos en los portales: el que busca departamento mira ahí.', costoPorContactoUSD: 6, techo: 0.08, demora: 2, construyeMarca: 0.3, nivelPrecio: 'servicios' },
    { id: 'redes', nombre: 'Anuncios en redes', descripcion: 'Renders y videos del proyecto: llegan a mucha gente, pocos compran.', costoPorContactoUSD: 2, techo: 0.12, demora: 1, construyeMarca: 0.5, nivelPrecio: 'servicios' },
    { id: 'showroom', nombre: 'Showroom y departamento modelo', descripcion: 'Un lugar para ver terminaciones y planos: caro, pero el que va está decidido.', costoPorContactoUSD: 40, techo: 0.02, demora: 4, construyeMarca: 0.8, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'operaciones', nombre: 'Director de obra', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Contratistas, materiales, plazos y costos de obra.', efecto: 'La obra cuesta menos y se atrasa menos.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Precios, inmobiliarias y preventa.', efecto: 'Se vende más rápido y las inmobiliarias cobran menos.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Fideicomisos, bancos y cobranzas de las cuotas.', efecto: 'Fideicomisos y préstamos más baratos.' },
    { id: 'marketing', nombre: 'Director de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'La marca de la desarrolladora y los lanzamientos.', efecto: 'Cada peso en anuncios rinde más.' },
  ],
  areas: [
    { id: 'arquitectura', nombre: 'Arquitectura y permisos', puesto: 'arquitecto', descripcion: 'Proyectan los edificios y hacen los trámites: sin ellos, los permisos tardan mucho más.', rotacionAnual: 0.12, semanasContratar: 6, semanasAprendizaje: 12, productividadInicial: 0.6, escasez: 0.7 },
    { id: 'direccionObra', nombre: 'Dirección de obra', puesto: 'jefeObra', descripcion: 'Controlan cada obra: avance, calidad, contratistas. Uno por obra mediana; sin ellos, se atrasa y se encarece.', rotacionAnual: 0.15, semanasContratar: 6, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 0.9 },
    { id: 'ventas', nombre: 'Vendedores', puesto: 'vendedorInmobiliario', descripcion: 'Atienden a los interesados y cierran las ventas. Venden más que solo con avisos, sin pagar comisión a una inmobiliaria.', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 8, productividadInicial: 0.5, escasez: 0.4 },
  ],
  valuacion: {
    metodo: 'Activos netos',
    descripcion: 'Lo que valen los terrenos y los proyectos a precio de mercado, menos las deudas; entre 0,6 y 1,2 veces eso.',
  },
  escala: ['Un dúplex o un PH', 'Un edificio chico', 'Varios edificios a la vez', 'Banco de tierras y edificios grandes', 'Torres y edificios para alquilar'],
  nombresCompetidores: ['Altos del Sur', 'Grupo Ladrillo', 'Torres Andinas', 'Horizonte Urbano', 'Pilar Desarrollos', 'Vértice', 'Casco Viejo', 'Nivel Cero'],
  productos: [
    { id: 'economico', nombre: 'Departamentos económicos', corto: 'departamentos económicos', descripcion: 'Uno y dos ambientes en barrios en crecimiento: más gente que los busca, pero muy sensible al crédito y al precio.', precioM2USD: { AR: 1_750, US: 3_500 }, costoM2USD: { AR: 820, US: 1_450 }, m2Unidad: 45, elasticidad: -4, absorcionMes: 2.6, economia: 1 },
    { id: 'medio', nombre: 'Departamentos medios', corto: 'departamentos medios', descripcion: 'Dos y tres ambientes con amenities: lo más común.', precioM2USD: { AR: 2_600, US: 5_100 }, costoM2USD: { AR: 1_080, US: 2_100 }, m2Unidad: 62, elasticidad: -3, absorcionMes: 2, economia: 1 },
    { id: 'premium', nombre: 'Departamentos premium', corto: 'departamentos premium', descripcion: 'En las mejores zonas: pocos compradores, que miran menos el precio y más la terminación.', precioM2USD: { AR: 4_100, US: 8_400 }, costoM2USD: { AR: 1_600, US: 3_400 }, m2Unidad: 100, elasticidad: -2, absorcionMes: 1, economia: 0.8 },
    { id: 'oficinas', nombre: 'Oficinas', corto: 'oficinas', descripcion: 'Las compran empresas e inversores para alquilar: siguen a la economía más que nadie.', precioM2USD: { AR: 2_700, US: 5_400 }, costoM2USD: { AR: 1_150, US: 2_350 }, m2Unidad: 80, elasticidad: -3, absorcionMes: 1.2, economia: 1.6 },
  ],
  permisosSemanas: { AR: [26, 52], US: [16, 40] },
  obraSemanasBase: 26,
  obraM2PorSemana: 90,
  incidenciaTerreno: [0.14, 0.24],
  m2Terrenos: [180, 6_000],
  preventa: { anticipo: 0.3, cuotas: 0.5, descuentoPozo: 0.12 },
  inmobiliarias: { comision: 0.04, alcance: 0.8 },
  gastosCompraTerreno: 0.04,
  honorarios: 0.07,
  canje: 0.2,
  fideicomiso: { maximoPrimero: 0.45, maximo: 0.7, tasaReal: 0.1 },
  prestamoObra: { maximo: 0.5, antecedentes: 1 },
  alquiler: { rendimiento: { AR: 0.035, US: 0.055 }, gastos: 0.012 },
  fijoMesUSD: 2_000,
  inversionInicialUSD: 8_000,
  mercadoUSD: 650_000_000_000,
  calidadCompetidores: [45, 80],
};
