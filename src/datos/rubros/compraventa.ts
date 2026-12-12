// Rubro M1 — Compraventa online. Nicho: marketplace de productos nuevos y usados.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Lo propio: hay que conseguir vendedores y compradores a la vez, categoría por categoría. Sin oferta, el que
// busca no encuentra y se va; sin compradores, el vendedor no vende y se va. El que llega primero a tener
// suficiente de los dos se lleva casi todo. La confianza (fraude, reclamos) es lo que más cuesta sostener.

import type { DatosRubroPlataforma } from '../tipos';

export const RUBRO_COMPRAVENTA: DatosRubroPlataforma = {
  id: 'compraventa',
  familia: 'plataformas',
  // (los inversores lo miran por sus ingresos netos, como a una startup de software)
  recurrente: true,
  tipo: 'compraventa',
  nombre: 'Compraventa online',
  nicho: 'Marketplace de productos nuevos y usados',
  descripcion:
    'Un sitio y una app donde otros venden y otros compran. Vos no tenés stock: cobrás una comisión por cada venta. Se arranca con una categoría y hay que llenarla de vendedores antes de que los compradores se aburran.',
  modelos: [
    { id: 'nuevos', nombre: 'Productos nuevos de tiendas', descripcion: 'Tiendas y marcas que venden por tu sitio: menos fraude, comisión más alta, pero cada tienda cuesta conseguirla.' },
    { id: 'usados', nombre: 'Usados entre personas', descripcion: 'Cualquiera publica lo que ya no usa: muchísimos vendedores, tickets chicos y más fraude.' },
  ],
  clientes: [
    { id: 'personas', nombre: 'Compradores particulares', descripcion: 'Gente que busca un precio o algo que no encuentra en otro lado.' },
    { id: 'pymes', nombre: 'También pymes', descripcion: 'Negocios que compran insumos y repuestos: compran más seguido, pero piden factura y cuenta corriente.' },
  ],
  elasticidad: { barato: -1.8, intermedio: -1.5, premium: -1.1 },
  pesoSegmento: { barato: 0.4, intermedio: 0.4, premium: 0.2 },
  sensibilidad: { economia: 0.6, tasas: 0.4, tipoDeCambio: 0.3, modas: 0.4 },
  canales: [
    { id: 'buscadores', nombre: 'Buscadores y comparadores', descripcion: 'Aparecer cuando alguien busca un producto. Trae gente con ganas de comprar, pero cada clic se paga.', costoPorContactoUSD: 1.4, techo: 0.12, demora: 1, construyeMarca: 0.3, nivelPrecio: 'software' },
    { id: 'redes', nombre: 'Anuncios en redes', descripcion: 'Barato y masivo; trae curiosos que no siempre vuelven.', costoPorContactoUSD: 0.7, techo: 0.18, demora: 1, construyeMarca: 0.5, nivelPrecio: 'software' },
    { id: 'marca', nombre: 'Marca (televisión y vía pública)', descripcion: 'Caro y lento, pero hace que te busquen por tu nombre y que los vendedores te tomen en serio.', costoPorContactoUSD: 0.25, techo: 0.3, demora: 6, construyeMarca: 1.3, nivelPrecio: 'software' },
  ],
  cargos: [
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Arma el equipo que sale a buscar tiendas y marcas.', efecto: 'Cada comercial consigue más vendedores y las grandes firman más barato.' },
    { id: 'tecnologia', nombre: 'Director de tecnología (CTO)', puesto: 'cto', habilidad: 'tecnica', descripcion: 'El buscador, la app y que no se caiga en las fechas grandes.', efecto: 'Más compradores encuentran lo que buscan y el sistema aguanta más pedidos.' },
    { id: 'operaciones', nombre: 'Director de confianza y operaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Fraude, reclamos, reseñas y devoluciones.', efecto: 'Menos fraude y vendedores más contentos.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Cobros, pagos a vendedores, impuestos y relación con inversores.', efecto: 'Cobrar te cuesta menos y la plata de los vendedores rinde más.' },
  ],
  areas: [
    { id: 'comerciales', nombre: 'Comerciales', puesto: 'ejecutivoCuentas', descripcion: 'Salen a buscar tiendas y marcas para que vendan en tu sitio, y las ayudan a publicar bien.', rotacionAnual: 0.25, semanasContratar: 5, semanasAprendizaje: 8, productividadInicial: 0.55, escasez: 0.8 },
    { id: 'atencion', nombre: 'Atención a usuarios', puesto: 'soporte', descripcion: 'Contestan a compradores y vendedores: un paquete que no llegó, un pago trabado, una cuenta bloqueada.', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 4, productividadInicial: 0.65, escasez: 0.5 },
    { id: 'confianza', nombre: 'Moderación y fraude', puesto: 'moderador', descripcion: 'Revisan publicaciones y cuentas raras, y median en los reclamos. Sin ellos, crecen el fraude y las estafas.', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.6 },
    { id: 'tecnologia', nombre: 'Tecnología', puesto: 'desarrollador', descripcion: 'El buscador, la app, los pagos y que todo aguante. Con más pedidos, hace falta más gente.', rotacionAnual: 0.15, semanasContratar: 8, semanasAprendizaje: 12, productividadInicial: 0.5, escasez: 1.3 },
  ],
  valuacion: {
    metodo: 'Parte del volumen vendido (GMV)',
    descripcion: 'Entre 0,3 y 1 vez lo que se vende por año en el sitio: más si crece rápido, si sos el primero en tus categorías y si gana plata.',
  },
  escala: [
    'Una categoría con suficientes vendedores',
    'Copiar el manual en la siguiente categoría',
    'Publicidad para vendedores y pagos propios',
    'Envíos y suscripción',
    'Otros países (más adelante)',
  ],
  nombresCompetidores: ['MercaTodo', 'Vendelo Ya', 'Feria Digital', 'Compralo', 'El Trueque', 'Tienda Abierta', 'Mercado Sur', 'Usadito'],
  nodos: [
    { id: 'electronica', nombre: 'Electrónica y celulares', descripcion: 'Tickets altos y compradores que comparan precio. Atrae fraude.', ticketUSD: 180, comisionMercado: 0.1, compradoresPorMil: 60, vendedoresPorMil: 0.8, frecuenciaMes: 0.15, fraude: 0.012, ofertaNecesaria: 0.012, inicial: true },
    { id: 'usados', nombre: 'Usados de todo', descripcion: 'Lo que la gente ya no usa: muchísimos vendedores chicos que hay que juntar.', ticketUSD: 55, comisionMercado: 0.08, compradoresPorMil: 80, vendedoresPorMil: 6, frecuenciaMes: 0.2, fraude: 0.015, ofertaNecesaria: 0.006 },
    { id: 'moda', nombre: 'Ropa y calzado', descripcion: 'Compran seguido, devuelven mucho y siguen las modas.', ticketUSD: 45, comisionMercado: 0.13, compradoresPorMil: 70, vendedoresPorMil: 1, frecuenciaMes: 0.25, fraude: 0.006, ofertaNecesaria: 0.012 },
    { id: 'hogar', nombre: 'Casa y jardín', descripcion: 'Muebles, deco y herramientas: tickets medianos y envíos caros.', ticketUSD: 90, comisionMercado: 0.12, compradoresPorMil: 50, vendedoresPorMil: 0.6, frecuenciaMes: 0.12, fraude: 0.005, ofertaNecesaria: 0.012 },
    { id: 'repuestos', nombre: 'Repuestos de autos', descripcion: 'El que busca un repuesto lo necesita ya: si no aparece, se va al taller.', ticketUSD: 70, comisionMercado: 0.11, compradoresPorMil: 25, vendedoresPorMil: 0.3, frecuenciaMes: 0.1, fraude: 0.004, ofertaNecesaria: 0.02 },
    { id: 'coleccionables', nombre: 'Coleccionables', descripcion: 'Nicho chico y fiel: pocos vendedores alcanzan, pero hay falsificaciones.', ticketUSD: 120, comisionMercado: 0.12, compradoresPorMil: 10, vendedoresPorMil: 0.4, frecuenciaMes: 0.12, fraude: 0.02, ofertaNecesaria: 0.01 },
  ],
  penetracion: { AR: 0.55, US: 1 },
  costoCobro: { AR: 0.035, US: 0.029 },
  plazoPago: 2,
  elasticidadComprador: -1.5,
  elasticidadVendedor: -1.2,
  servicios: [
    { id: 'publicidad', nombre: 'Publicidad para vendedores', descripcion: 'Los vendedores pagan por aparecer primero. Deja mucha plata con poco costo, pero los compradores ven más anuncios y menos lo que buscaban.', costoUSD: 40_000, semanas: 10, mensualUSD: 2_000, ofertaMinima: 800 },
    { id: 'pagos', nombre: 'Pagos propios', descripcion: 'Cobrás vos en lugar de un procesador: te ahorrás parte de lo que cobra y la plata de los vendedores queda más tiempo con vos.', costoUSD: 120_000, semanas: 16, mensualUSD: 6_000 },
    { id: 'envios', nombre: 'Envíos con tu marca', descripcion: 'Arreglás con un correo y el comprador ve el envío en el mismo lugar. Compran más, pero cada envío te cuesta algo.', costoUSD: 60_000, semanas: 12, mensualUSD: 4_000 },
    { id: 'suscripcion', nombre: 'Suscripción de envíos gratis', descripcion: 'Una cuota mensual a cambio de envíos gratis: los suscriptores compran mucho más seguido. Pide tener envíos propios.', costoUSD: 30_000, semanas: 8, mensualUSD: 1_500 },
  ],
  aperturaUSD: 25_000,
  semanasApertura: 6,
  exclusivaUSD: 40_000,
  exclusivaOferta: 0.15,
  proteccionMesUSD: 2_500,
  plataformaMesUSD: 1_500,
  servidoresPorMilPedidosUSD: 25,
  pedidosPorDesarrollador: 25_000,
  usuariosPorAtencion: 4_000,
  vendedoresPorModerador: 600,
  ofertaPorComercial: 6,
  inversionInicialUSD: 15_000,
  mercadoUSD: 700_000_000_000,
  calidadCompetidores: [50, 85],
};
