// Rubro W2 — Electrónica de consumo. Nicho: auriculares y parlantes inteligentes con app.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Lo propio: diseñar un aparato lleva un año y cientos de miles en moldes; la fábrica pide mínimos de miles de
// unidades y la mitad por adelantado; casi la mitad del año se vende en las fiestas; y cada modelo nuevo le
// roba ventas al anterior. Se puede vender por adelantado (preventa) y cobrar una suscripción por la app.

import type { DatosRubroHardware } from '../tipos';

export const RUBRO_ELECTRONICA: DatosRubroHardware = {
  id: 'electronica',
  familia: 'hardware',
  tipo: 'electronica',
  nombre: 'Electrónica de consumo',
  nicho: 'Auriculares y parlantes inteligentes con app',
  descripcion:
    'Diseñás aparatos con tu marca (auriculares, parlantes, relojes) que fabrica otro. El primero tarda un año y cuesta cientos de miles en moldes y pruebas; la fábrica pide miles de unidades y cobra la mitad por adelantado. Se puede vender por adelantado y cobrar por funciones de la app.',
  modelos: [
    { id: 'venta', nombre: 'Venta única', descripcion: 'Vendés el aparato y listo.' },
    { id: 'suscripcion', nombre: 'Aparato más suscripción', descripcion: 'Desde el principio armás funciones pagas en la app: más ingresos que se repiten, pero más gente de software y más tiempo antes de vender.' },
  ],
  clientes: [{ id: 'personas', nombre: 'Personas', descripcion: 'Gente que compra para sí o para regalar.' }],
  elasticidad: { barato: -2.4, intermedio: -1.8, premium: -1.2 },
  pesoSegmento: { barato: 0.45, intermedio: 0.4, premium: 0.15 },
  sensibilidad: { economia: 0.7, tasas: 0.3, tipoDeCambio: 0.9, modas: 0.8 },
  canales: [
    { id: 'redes', nombre: 'Anuncios en redes', descripcion: 'Videos cortos mostrando el aparato. Barato por persona.', costoPorContactoUSD: 0.35, techo: 0.12, demora: 1, construyeMarca: 0.5, nivelPrecio: 'software' },
    { id: 'influencers', nombre: 'Influencers y reseñas', descripcion: 'Les mandás el aparato a los que la gente escucha: lento, pero arma la marca.', costoPorContactoUSD: 0.7, techo: 0.07, demora: 5, construyeMarca: 1.3, nivelPrecio: 'software' },
    { id: 'marca', nombre: 'Marca (vía pública y televisión)', descripcion: 'Carteles y comerciales: caro, sirve cuando ya estás en las cadenas.', costoPorContactoUSD: 0.2, techo: 0.3, demora: 6, construyeMarca: 1, nivelPrecio: 'software' },
  ],
  cargos: [
    { id: 'cto', nombre: 'Director de ingeniería', puesto: 'cto', habilidad: 'tecnica', descripcion: 'El diseño, el sonido, la batería y las certificaciones.', efecto: 'Diseñás más rápido y fallan menos aparatos.' },
    { id: 'operaciones', nombre: 'Director de operaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'La fábrica, los componentes y los barcos.', efecto: 'Componentes más baratos y órdenes que llegan antes.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Cadenas y tiendas en todo el país.', efecto: 'Las cadenas se quedan menos.' },
    { id: 'marketing', nombre: 'Director de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'La marca, los lanzamientos y los influencers.', efecto: 'Cada peso en anuncios rinde más.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Caja, importaciones, bancos y cobranzas a las cadenas.', efecto: 'Mejor tasa en préstamos y menos plata parada.' },
  ],
  areas: [
    { id: 'ingenieria', nombre: 'Ingeniería', puesto: 'ingenieroHardware', descripcion: 'Diseñan el aparato: electrónica, sonido, batería, plásticos. Son los que más tardan en conseguirse.', rotacionAnual: 0.15, semanasContratar: 8, semanasAprendizaje: 12, productividadInicial: 0.5, escasez: 1.2 },
    { id: 'software', nombre: 'Software y app', puesto: 'desarrollador', descripcion: 'El programa del aparato y la app. Ayudan a terminar cada diseño y hacen falta para las funciones pagas.', rotacionAnual: 0.15, semanasContratar: 8, semanasAprendizaje: 12, productividadInicial: 0.5, escasez: 1.3 },
    { id: 'compras', nombre: 'Compras', puesto: 'compradorComponentes', descripcion: 'Negocian con la fábrica y consiguen los chips. Sin ellos pagás más caro.', rotacionAnual: 0.15, semanasContratar: 5, semanasAprendizaje: 8, productividadInicial: 0.6, escasez: 0.8 },
    { id: 'calidad', nombre: 'Calidad', puesto: 'ingenieroCalidad', descripcion: 'Viajan a la fábrica y prueban cada lote. Si no alcanzan, salen más aparatos fallados.', rotacionAnual: 0.12, semanasContratar: 5, semanasAprendizaje: 8, productividadInicial: 0.6, escasez: 0.8 },
    { id: 'comerciales', nombre: 'Comerciales', puesto: 'ejecutivoCuentas', descripcion: 'Atienden a las cadenas: espacio en las góndolas, promociones y pedidos.', rotacionAnual: 0.25, semanasContratar: 5, semanasAprendizaje: 10, productividadInicial: 0.5, escasez: 0.8 },
    { id: 'soporte', nombre: 'Soporte y garantías', puesto: 'soporte', descripcion: 'Atienden los reclamos, los cambios y la app. Si no dan abasto, caen las reseñas.', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 4, productividadInicial: 0.65, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo de las ventas',
    descripcion: 'Entre 1 y 3 veces lo que vendés por año: más si crece, si gana plata y si tiene suscripciones.',
  },
  escala: ['Un aparato en preventa', 'El primer lote vendido', 'Cadenas en todo el país', 'Una línea con varios modelos', 'Suscripción y ecosistema'],
  nombresCompetidores: ['Sonora', 'Pulso', 'Eco Audio', 'Kumo', 'Vibra', 'Altavoz', 'Brisa Tech', 'Nimbo'],
  lineas: [
    { id: 'auriculares', nombre: 'Auriculares inalámbricos', corto: 'auriculares', descripcion: 'Lo que más se vende; muchísima competencia y copias baratas.', precioUSD: 130, componentesUSD: 56, mercadoAnualUS: 70_000_000, esfuerzoDiseno: 30, desarrolloUSD: 120_000, semanasCertificacion: 10, certificacionUSD: 30_000, vidaSemanas: 60, falla: 0.04, reparacionUSD: 45, temporada: 'fiestas' },
    { id: 'parlante', nombre: 'Parlante inteligente', corto: 'parlantes', descripcion: 'Se vende mucho para regalar y dura más en el mercado.', precioUSD: 110, componentesUSD: 50, mercadoAnualUS: 25_000_000, esfuerzoDiseno: 28, desarrolloUSD: 100_000, semanasCertificacion: 10, certificacionUSD: 30_000, vidaSemanas: 72, falla: 0.03, reparacionUSD: 40, temporada: 'fiestas' },
    { id: 'reloj', nombre: 'Reloj deportivo', corto: 'relojes', descripcion: 'El más difícil de diseñar, el de más margen y el que más necesita la app.', precioUSD: 220, componentesUSD: 100, mercadoAnualUS: 30_000_000, esfuerzoDiseno: 48, desarrolloUSD: 220_000, semanasCertificacion: 12, certificacionUSD: 40_000, vidaSemanas: 55, falla: 0.05, reparacionUSD: 80, temporada: 'fiestas' },
  ],
  fabricas: [
    { id: 'asia', nombre: 'Fabricante en Asia', descripcion: 'Lo más barato, pero pide miles de unidades por orden, cobra 40% por adelantado y entre fabricación y barco pasan más de tres meses. Paga aranceles al entrar.', costo: 1, minimo: 3_000, semanas: 14, adelanto: 0.4, plazoSemanas: 4, falla: 1, importado: true },
    { id: 'local', nombre: 'Fábrica local', descripcion: 'Arma en el país con piezas importadas: más caro por unidad, mínimos más chicos y la mitad del tiempo.', costo: 1.35, minimo: 1_000, semanas: 8, adelanto: 0.5, plazoSemanas: 4, falla: 0.9, importado: false },
  ],
  caidaComponentesMes: 0.008,
  escalaPais: { AR: 0.035, US: 1 },
  pesoGigantes: 110,
  cadenas: { margen: 0.35, plazoSemanas: 9, devoluciones: 0.05, semanasAcuerdo: 8, acuerdoUSD: 25_000, conocimientoMinimo: 0.03, calidadMinima: 52, alcance: 0.3 },
  suscripcion: { costoUSD: 120_000, semanas: 16, cuotaUSD: 4, adopcion: 0.12, bajaMensual: 0.04, mensualUSD: 3_000 },
  preventa: { descuento: 0.2, interes: 0.35 },
  envioUSD: 7,
  comisionCobro: 0.03,
  unidadesPorTecnico: 0,
  unidadesPorCalidad: 1_500,
  reclamosPorSoporte: 25,
  fijoMesUSD: 3_000,
  inversionInicialUSD: 15_000,
  mercadoUSD: 500_000_000_000,
  calidadCompetidores: [45, 82],
};
