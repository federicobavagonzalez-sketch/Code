// Rubro W1 — Computadoras. Nicho: armado y venta de computadoras con tu marca.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Lo propio: el precio de los componentes baja todos los meses (el stock pierde plata), el margen es finito
// (10–20%) y gana el que rota rápido. Las de escritorio y las gamer se pueden armar en un taller propio;
// las notebooks las fabrica un ensamblador. Se vende online, en cadenas y a empresas, escuelas y gobierno.

import type { DatosRubroHardware } from '../tipos';

export const RUBRO_COMPUTADORAS: DatosRubroHardware = {
  id: 'computadoras',
  familia: 'hardware',
  tipo: 'computadoras',
  nombre: 'Computadoras',
  nicho: 'Armado y venta de computadoras con tu marca',
  descripcion:
    'Diseñás computadoras con tu marca: las de escritorio y las gamer las podés armar en tu taller con piezas que comprás; las notebooks las fabrica un ensamblador. Los componentes bajan de precio todos los meses: el stock que no se vende pierde plata.',
  modelos: [
    { id: 'venta', nombre: 'Venta con tu marca', descripcion: 'Vendés cada equipo una vez. Lo clásico.' },
    { id: 'servicio', nombre: 'Venta con servicio técnico', descripcion: 'Además ofrecés garantía extendida y reparaciones: más ingresos por equipo, pero más reclamos que atender.' },
  ],
  clientes: [
    { id: 'personas', nombre: 'Personas', descripcion: 'Gente que compra online o en las cadenas.' },
    { id: 'empresas', nombre: 'También empresas, escuelas y gobierno', descripcion: 'Pedidos grandes con descuento que consiguen tus comerciales; pagan a 45 días (el gobierno argentino, a 90).' },
  ],
  elasticidad: { barato: -5, intermedio: -4, premium: -2.6 },
  pesoSegmento: { barato: 0.45, intermedio: 0.4, premium: 0.15 },
  sensibilidad: { economia: 0.9, tasas: 0.3, tipoDeCambio: 0.9, modas: 0.2 },
  canales: [
    { id: 'buscadores', nombre: 'Buscadores y comparadores', descripcion: 'Aparecer cuando alguien busca "notebook" o compara precios. Caro por clic, pero el que llega quiere comprar.', costoPorContactoUSD: 1.8, techo: 0.05, demora: 1, construyeMarca: 0.3, nivelPrecio: 'software' },
    { id: 'redes', nombre: 'Anuncios en redes', descripcion: 'Avisos con tus equipos y ofertas: barato por persona, pocos compran en el momento.', costoPorContactoUSD: 0.5, techo: 0.1, demora: 1, construyeMarca: 0.5, nivelPrecio: 'software' },
    { id: 'resenas', nombre: 'Reseñas y videos de especialistas', descripcion: 'Les mandás equipos a los que hacen reseñas: lento, pero te vuelve una marca conocida y creíble.', costoPorContactoUSD: 0.9, techo: 0.06, demora: 6, construyeMarca: 1.3, nivelPrecio: 'software' },
  ],
  cargos: [
    { id: 'cto', nombre: 'Director de ingeniería', puesto: 'cto', habilidad: 'tecnica', descripcion: 'El diseño de los modelos, las pruebas y las certificaciones.', efecto: 'Diseñás más rápido y fallan menos equipos.' },
    { id: 'operaciones', nombre: 'Director de operaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Proveedores, fábricas, depósito y fletes.', efecto: 'Componentes más baratos y órdenes que llegan antes.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Cadenas, empresas y licitaciones.', efecto: 'Las cadenas se quedan menos y los comerciales consiguen más pedidos.' },
    { id: 'marketing', nombre: 'Director de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'La marca, las reseñas y los lanzamientos.', efecto: 'Cada peso en anuncios rinde más.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Caja, importaciones, bancos y cobranzas a las cadenas.', efecto: 'Mejor tasa en préstamos y menos plata parada.' },
  ],
  areas: [
    { id: 'ingenieria', nombre: 'Ingeniería', puesto: 'ingenieroHardware', descripcion: 'Diseñan cada modelo: qué piezas lleva, que no se caliente, que pase las pruebas.', rotacionAnual: 0.15, semanasContratar: 7, semanasAprendizaje: 10, productividadInicial: 0.55, escasez: 1.1 },
    { id: 'compras', nombre: 'Compras', puesto: 'compradorComponentes', descripcion: 'Consiguen los componentes y negocian con las fábricas. Sin ellos pagás más caro cada pieza.', rotacionAnual: 0.15, semanasContratar: 5, semanasAprendizaje: 8, productividadInicial: 0.6, escasez: 0.8 },
    { id: 'armado', nombre: 'Taller de armado', puesto: 'tecnicoArmado', descripcion: 'Arman y prueban las computadoras que hacés en tu taller (unas 30 por semana cada uno) y reparan las que vuelven.', rotacionAnual: 0.25, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.5 },
    { id: 'calidad', nombre: 'Calidad', puesto: 'ingenieroCalidad', descripcion: 'Prueban cada lote antes de venderlo. Si no alcanzan, salen más equipos fallados.', rotacionAnual: 0.12, semanasContratar: 5, semanasAprendizaje: 8, productividadInicial: 0.6, escasez: 0.8 },
    { id: 'comerciales', nombre: 'Comerciales', puesto: 'ejecutivoCuentas', descripcion: 'Atienden a las cadenas y consiguen pedidos de empresas, escuelas y gobierno.', rotacionAnual: 0.25, semanasContratar: 5, semanasAprendizaje: 10, productividadInicial: 0.5, escasez: 0.8 },
    { id: 'soporte', nombre: 'Soporte y garantías', puesto: 'soporte', descripcion: 'Atienden los reclamos y las garantías. Si no dan abasto, caen las reseñas.', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 4, productividadInicial: 0.65, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo de las ventas',
    descripcion: 'Entre 0,3 y 1 vez lo que vendés por año: es un negocio de margen finito. Más si crece y gana plata.',
  },
  escala: ['Un modelo armado en tu taller', 'Una línea completa', 'Cadenas y empresas', 'Notebooks con un ensamblador', 'Licitaciones grandes y servicio técnico'],
  nombresCompetidores: ['Núcleo', 'Bytex', 'Andina PC', 'Kronos', 'Volta', 'Orbis', 'Pixar Sur', 'Titanio'],
  lineas: [
    { id: 'escritorio', nombre: 'PC de escritorio', corto: 'computadoras de escritorio', descripcion: 'Para la casa y la oficina. Fácil de armar y de diseñar.', precioUSD: 750, componentesUSD: 535, mercadoAnualUS: 14_000_000, esfuerzoDiseno: 5, desarrolloUSD: 6_000, semanasCertificacion: 3, certificacionUSD: 2_500, vidaSemanas: 52, falla: 0.04, reparacionUSD: 90, temporada: 'clases', armable: true },
    { id: 'gamer', nombre: 'PC gamer', corto: 'PC gamer', descripcion: 'Para jugar: placas de video caras, gente que compara cada número y mucha venta en las fiestas.', precioUSD: 1_700, componentesUSD: 1_210, mercadoAnualUS: 5_000_000, esfuerzoDiseno: 8, desarrolloUSD: 30_000, semanasCertificacion: 4, certificacionUSD: 8_000, vidaSemanas: 40, falla: 0.05, reparacionUSD: 160, temporada: 'fiestas', armable: true },
    { id: 'notebook', nombre: 'Notebook', corto: 'notebooks', descripcion: 'Lo que más se vende, pero la fabrica un ensamblador (no se arma en un taller) y el diseño lleva meses.', precioUSD: 950, componentesUSD: 700, mercadoAnualUS: 45_000_000, esfuerzoDiseno: 26, desarrolloUSD: 120_000, semanasCertificacion: 8, certificacionUSD: 25_000, vidaSemanas: 45, falla: 0.05, reparacionUSD: 140, temporada: 'clases' },
  ],
  fabricas: [
    { id: 'propia', nombre: 'Taller propio', descripcion: 'Comprás las piezas a un mayorista y tus técnicos las arman. Órdenes chicas y rápidas; cuánto sale depende de cuántos técnicos tengas.', costo: 0.95, minimo: 5, semanas: 2, adelanto: 1, plazoSemanas: 0, falla: 1.15, importado: false },
    { id: 'local', nombre: 'Ensamblador local', descripcion: 'Una fábrica del país las arma con tu marca. Más caro por equipo, mínimos medianos, unas cinco semanas.', costo: 1.12, minimo: 100, semanas: 5, adelanto: 0.4, plazoSemanas: 4, falla: 0.95, importado: false },
    { id: 'asia', nombre: 'Ensamblador en Asia', descripcion: 'Lo más barato por equipo, pero con mínimos grandes, tres meses entre fabricación y barco, y aranceles al entrar.', costo: 1, minimo: 500, semanas: 12, adelanto: 0.3, plazoSemanas: 4, falla: 1, importado: true },
  ],
  caidaComponentesMes: 0.018,
  escalaPais: { AR: 0.03, US: 1 },
  pesoGigantes: 30,
  cadenas: { margen: 0.15, plazoSemanas: 8, devoluciones: 0.03, semanasAcuerdo: 6, acuerdoUSD: 15_000, conocimientoMinimo: 0.02, calidadMinima: 48, alcance: 0.22 },
  empresas: { unidadesPorComercial: 4, descuento: 0.1, plazoSemanas: 6, plazoGobiernoAR: 13 },
  garantiaExtendida: { precio: 0.08, toman: 0.2, costo: 0.45 },
  preventa: { descuento: 0.1, interes: 0.15 },
  envioUSD: 35,
  comisionCobro: 0.03,
  unidadesPorTecnico: 30,
  unidadesPorCalidad: 400,
  reclamosPorSoporte: 25,
  fijoMesUSD: 1_800,
  inversionInicialUSD: 12_000,
  mercadoUSD: 60_000_000_000,
  calidadCompetidores: [45, 80],
};
