// Rubro N2 — Parque solar. Nicho: desarrollar parques de 1 a 200 MW (y, para pagar las cuentas mientras tanto,
// instalar paneles en techos de empresas).
// Valores de referencia: 2026, en dólares. Lo propio: años de papeles (terreno, permiso ambiental, conexión a la red,
// que es el cuello de botella), y recién después construir con deuda del proyecto o vender el proyecto listo. Una vez
// andando casi no tiene costos: produce más en verano, nada de noche, y cobra lo que dice el contrato o el precio del día.

import type { DatosRubroEnergia } from '../tipos';

export const RUBRO_SOLAR: DatosRubroEnergia = {
  id: 'solar',
  familia: 'energia',
  tipo: 'solar',
  nombre: 'Parque solar',
  nicho: 'Desarrollo y operación de parques solares',
  descripcion:
    'Conseguís el terreno, los permisos y el lugar en la red para un parque solar; después lo vendés listo para construir o lo construís con un préstamo que paga el propio parque. Mientras tanto, podés instalar paneles en techos de empresas. Un parque andando casi no tiene costos y produce 30 años, pero llegar ahí lleva años.',
  modelos: [
    { id: 'desarrollar', nombre: 'Desarrollar y vender', descripcion: 'Armás los proyectos y los vendés listos para construir: plata antes, sin deuda, pero te quedás sin la renta de 30 años.' },
    { id: 'operar', nombre: 'Construir y quedártelos', descripcion: 'Construís con deuda del proyecto y vivís de lo que producen: renta larga y estable, pero hay que poner capital y esperar.' },
  ],
  clientes: [
    { id: 'distribuidoras', nombre: 'Licitaciones y distribuidoras', descripcion: 'Contratos largos (hasta 20 años) a un precio más bajo. En la Argentina paga el administrador del mercado, y a veces tarde.' },
    { id: 'empresas', nombre: 'Industrias y empresas', descripcion: 'Contratos con grandes consumidores que quieren energía limpia: mejor precio, plazos más cortos.' },
    { id: 'mercado', nombre: 'Mercado (sin contrato)', descripcion: 'Vendés al precio de cada hora: el del mediodía, cuando todos los paneles producen, suele ser bajo.' },
  ],
  elasticidad: { barato: -1.5, intermedio: -1.5, premium: -1.5 },
  pesoSegmento: { barato: 0.4, intermedio: 0.45, premium: 0.15 },
  sensibilidad: { economia: 0.3, tasas: 1, tipoDeCambio: 0.6, modas: 0.5 },
  canales: [
    { id: 'industria', nombre: 'Relaciones con la industria', descripcion: 'Ferias, cámaras y reuniones con compradores de energía y fondos: más ofertas de contrato y por tus proyectos.', costoPorContactoUSD: 4, techo: 0.05, demora: 8, construyeMarca: 1, nivelPrecio: 'servicios' },
    { id: 'techos', nombre: 'Publicidad de techos solares', descripcion: 'Anuncios y visitas a empresas que quieren bajar la cuenta de luz: más trabajos de instalación.', costoPorContactoUSD: 6, techo: 0.2, demora: 4, construyeMarca: 0.5, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'desarrollo', nombre: 'Director de desarrollo', puesto: 'directorDesarrolloEnergia', habilidad: 'gestion', descripcion: 'Lleva los terrenos, los permisos y los pedidos de conexión.', efecto: 'Proyectos que avanzan más rápido y más chances de que la red los apruebe.' },
    { id: 'tecnico', nombre: 'Jefe técnico', puesto: 'jefeTecnico', habilidad: 'tecnica', descripcion: 'Diseña los parques y controla la obra y el mantenimiento.', efecto: 'Obras más cortas y parques que pasan menos tiempo parados.' },
    { id: 'finanzas', nombre: 'Director financiero', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Arma la deuda de cada proyecto y vende los proyectos y los créditos fiscales.', efecto: 'Deuda más barata y mejores precios cuando vendés.' },
  ],
  areas: [
    { id: 'desarrollo', nombre: 'Desarrollo de proyectos', puesto: 'desarrolladorEnergia', descripcion: 'Consiguen los terrenos, hacen los estudios y tramitan los permisos: un parque de 10 MW lleva unas 40 semanas de trabajo antes de pedir la conexión.', rotacionAnual: 0.15, semanasContratar: 6, semanasAprendizaje: 16, productividadInicial: 0.5, escasez: 0.4 },
    { id: 'operacion', nombre: 'Técnicos', puesto: 'tecnicoRenovables', descripcion: 'Mantienen los parques (uno cada 30 MW) y, si les sobra tiempo, instalan paneles en techos de empresas.', rotacionAnual: 0.18, semanasContratar: 4, semanasAprendizaje: 8, productividadInicial: 0.6, escasez: 0.25 },
  ],
  valuacion: {
    metodo: 'Valor presente de cada parque',
    descripcion: 'Lo que van a dejar los parques en su vida útil, descontado, menos la deuda. Con contrato largo, entre 8 y 12 veces lo que ganan por año. Los proyectos en desarrollo valen según lo avanzado.',
  },
  escala: ['Un proyecto en papeles', 'Instalador y desarrollador', 'Primer parque propio', 'Cartera de parques', 'Generadora'],
  nombresCompetidores: ['Sol de Cuyo', 'Helios Renovables', 'Puna Solar', 'Sunbelt Power', 'Mesa Verde Energy', 'Llanura Solar', 'Brightfield', 'Cielo Abierto Energía'],
  ajusteSegmento: {
    barato: { precio: 1, costo: 0.92, fallas: 1.4 },
    intermedio: { precio: 1, costo: 1, fallas: 1 },
    premium: { precio: 1, costo: 1.08, fallas: 0.7 },
  },
  regalias: { AR: 0.02, US: 0 },
  plazoCobro: { AR: 8, US: 4 },
  deuda: { conContrato: 0.7, sinContrato: { AR: 0.2, US: 0.45 }, anios: 18, tasaUSD: { AR: 0.095, US: 0.065 }, cobertura: 1.3 },
  renovable: {
    factorCapacidad: { AR: 0.26, US: 0.22 },
    estacionalidad: 0.28,
    seguimiento: { capex: 1.08, produccion: 1.2 },
    capexUSD: { AR: 900_000, US: 1_100_000 },
    desarrolloUSD: { AR: 18_000, US: 30_000 },
    trabajo: { base: 15, porRaizMW: 8 },
    conexionSemanas: { AR: [12, 40], US: [26, 78] },
    probConexion: { AR: 0.65, US: 0.75 },
    probAmbiental: 0.9,
    obraSemanas: { base: 16, porMW: 0.4, maximo: 60 },
    omUSD: { AR: 17_000, US: 20_000 },
    degradacion: 0.005,
    contratoUSD: { AR: 58, US: 52 },
    aniosContrato: { AR: [10, 20], US: [10, 15] },
    mercadoUSD: { AR: 38, US: 32 },
    ventaProyectoUSD: { AR: 40_000, US: 80_000 },
    // EE. UU.: crédito fiscal a la inversión (30%). Argentina: beneficios de la ley de renovables (amortización acelerada, IVA).
    subsidio: { AR: 0.04, US: 0.3 },
    tamanos: [1, 3, 10, 30, 100, 200],
    vidaAnios: 30,
    instalacion: { semanaUSD: { AR: 2_000, US: 5_000 }, materiales: 0.5, maximo: 4 },
    mwPorTecnico: 30,
  },
  mercadoUSD: 40_000_000_000,
  calidadCompetidores: [45, 80],
};
