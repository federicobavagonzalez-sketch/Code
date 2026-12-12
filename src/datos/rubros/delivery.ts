// Rubro M2 — Delivery de comida. Nicho: app de pedidos a restaurantes.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Lo propio: tres lados (comensales, restaurantes y repartidores) y todo se juega ciudad por ciudad. El cuello
// de botella son los repartidores en la hora pico: si faltan, el pedido llega frío o no llega. Al principio
// cada pedido pierde plata; se gana cuando la ciudad tiene muchos pedidos por repartidor.

import type { DatosRubroPlataforma } from '../tipos';

export const RUBRO_DELIVERY: DatosRubroPlataforma = {
  id: 'delivery',
  familia: 'plataformas',
  // (los inversores lo miran por sus ingresos netos, como a una startup de software)
  recurrente: true,
  tipo: 'delivery',
  nombre: 'Delivery de comida',
  nicho: 'App de pedidos a restaurantes',
  descripcion:
    'Una app donde la gente pide comida a restaurantes y un repartidor se la lleva. Cobrás una comisión al restaurante y un envío al que pide. Se arranca en una ciudad y hay que tener restaurantes, comensales y repartidores a la vez.',
  modelos: [
    { id: 'comision', nombre: 'Comisión y envío', descripcion: 'El restaurante paga una comisión por pedido y el comensal, el envío. Lo clásico.' },
    { id: 'suscripcion', nombre: 'Con suscripción desde el día uno', descripcion: 'Envíos gratis por una cuota mensual: los suscriptores piden mucho más, pero el envío lo pagás vos.' },
  ],
  clientes: [
    { id: 'personas', nombre: 'Comensales', descripcion: 'Gente que pide en su casa o en la oficina.' },
    { id: 'empresas', nombre: 'También oficinas', descripcion: 'Empresas que pagan el almuerzo de su gente: pedidos grandes al mediodía y pago a fin de mes.' },
  ],
  elasticidad: { barato: -2, intermedio: -1.6, premium: -1.1 },
  pesoSegmento: { barato: 0.45, intermedio: 0.4, premium: 0.15 },
  sensibilidad: { economia: 0.6, tasas: 0.9, tipoDeCambio: 0.3, modas: 0.4 },
  canales: [
    { id: 'redes', nombre: 'Anuncios en redes', descripcion: 'Promociones para que bajen la app en tu ciudad.', costoPorContactoUSD: 0.9, techo: 0.18, demora: 1, construyeMarca: 0.5, nivelPrecio: 'software' },
    { id: 'referidos', nombre: 'Invitá a un amigo', descripcion: 'Crédito para el que invita y para el invitado: caro por cabeza, pero llegan los que más piden.', costoPorContactoUSD: 9, techo: 0.04, demora: 3, construyeMarca: 0.6, nivelPrecio: 'gastronomia' },
    { id: 'marca', nombre: 'Marca (vía pública y televisión)', descripcion: 'Que tu color se vea en la calle: caro, lento y hace que te elijan sin pensar.', costoPorContactoUSD: 0.25, techo: 0.3, demora: 6, construyeMarca: 1.3, nivelPrecio: 'software' },
  ],
  cargos: [
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Restaurantes, cadenas y acuerdos con empresas.', efecto: 'Más restaurantes firmados por comercial y cadenas más baratas.' },
    { id: 'operaciones', nombre: 'Director de operaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Repartidores, tiempos de entrega y reclamos.', efecto: 'Cada repartidor hace más pedidos por semana y se pierden menos.' },
    { id: 'tecnologia', nombre: 'Director de tecnología (CTO)', puesto: 'cto', habilidad: 'tecnica', descripcion: 'La app, la asignación de pedidos y que no se caiga a la hora de la cena.', efecto: 'Mejor asignación de pedidos (entregas más rápidas) y más pedidos sin caídas.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Cobros, pagos a restaurantes y relación con inversores.', efecto: 'Cobrar te cuesta menos y la plata de los restaurantes rinde más.' },
  ],
  areas: [
    { id: 'comerciales', nombre: 'Comerciales', puesto: 'ejecutivoCuentas', descripcion: 'Recorren restaurantes para que se sumen, les cargan el menú y les llevan la tablet.', rotacionAnual: 0.3, semanasContratar: 4, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.7 },
    { id: 'operaciones', nombre: 'Operaciones de ciudad', puesto: 'gerenteCiudad', descripcion: 'Un equipo por ciudad que maneja a los repartidores, las zonas y los problemas del día. Sin ellos, los tiempos se disparan.', rotacionAnual: 0.2, semanasContratar: 6, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 0.9 },
    { id: 'atencion', nombre: 'Atención', puesto: 'soporte', descripcion: 'Contestan a comensales, restaurantes y repartidores: el pedido que llegó mal, el pago trabado.', rotacionAnual: 0.35, semanasContratar: 3, semanasAprendizaje: 4, productividadInicial: 0.65, escasez: 0.5 },
    { id: 'tecnologia', nombre: 'Tecnología', puesto: 'desarrollador', descripcion: 'La app, la asignación de pedidos a repartidores y que aguante el pico de la cena.', rotacionAnual: 0.15, semanasContratar: 8, semanasAprendizaje: 12, productividadInicial: 0.5, escasez: 1.3 },
    { id: 'repartidores', nombre: 'Repartidores en relación de dependencia', puesto: 'repartidor', descripcion: 'Solo si los contratás como empleados: sueldo fijo, más confiables y sin riesgo de que una ley cambie las reglas. Si trabajan por su cuenta, se les paga por pedido y no figuran acá.', rotacionAnual: 0.6, semanasContratar: 2, semanasAprendizaje: 3, productividadInicial: 0.75, escasez: 0.4 },
  ],
  valuacion: {
    metodo: 'Múltiplo de los ingresos',
    descripcion: 'Entre 2 y 5 veces lo que te queda por año (comisiones, envíos, suscripciones y publicidad): más si crece y si sos el número uno en tus ciudades.',
  },
  escala: [
    'Una ciudad con suficientes restaurantes y repartidores',
    'Copiar el manual en la ciudad siguiente',
    'Suscripción de envíos gratis',
    'Publicidad para restaurantes',
    'Supermercados y farmacias (más adelante)',
  ],
  nombresCompetidores: ['PedíYa', 'Rapidito', 'Comé en Casa', 'Moto Express', 'Llevalo', 'Hambre Cero', 'Delivery Sur', 'Al Toque'],
  // Un modelo de ciudad: el motor lo copia para cada ciudad del país.
  nodos: [
    { id: 'ciudad', nombre: 'Ciudad', descripcion: 'Restaurantes, comensales y repartidores de la ciudad.', ticketUSD: 30, comisionMercado: 0.25, compradoresPorMil: 220, vendedoresPorMil: 1.6, frecuenciaMes: 2.2, fraude: 0.002, ofertaNecesaria: 0.03 },
  ],
  penetracion: { AR: 0.6, US: 1 },
  costoCobro: { AR: 0.035, US: 0.029 },
  plazoPago: 1,
  envioMercadoUSD: 5,
  pagoRepartidorUSD: 6.5,
  pedidosPorRepartidor: 55,
  repartidoresPorMil: 5,
  elasticidadComprador: -1.8,
  elasticidadVendedor: -1,
  servicios: [
    { id: 'suscripcion', nombre: 'Suscripción de envíos gratis', descripcion: 'Una cuota mensual a cambio de envíos gratis: los suscriptores piden mucho más seguido y no se van a la competencia.', costoUSD: 40_000, semanas: 8, mensualUSD: 2_000 },
    { id: 'publicidad', nombre: 'Publicidad para restaurantes', descripcion: 'Los restaurantes pagan por aparecer primero. Plata fácil, pero la app se llena de anuncios.', costoUSD: 35_000, semanas: 8, mensualUSD: 1_500, ofertaMinima: 400 },
    { id: 'pagos', nombre: 'Pagos propios', descripcion: 'Cobrás vos: te ahorrás parte de lo que cobra el procesador.', costoUSD: 100_000, semanas: 14, mensualUSD: 5_000 },
  ],
  aperturaUSD: 60_000,
  semanasApertura: 8,
  exclusivaUSD: 30_000,
  exclusivaOferta: 0.12,
  proteccionMesUSD: 1_500,
  plataformaMesUSD: 2_500,
  servidoresPorMilPedidosUSD: 20,
  pedidosPorDesarrollador: 30_000,
  usuariosPorAtencion: 3_500,
  vendedoresPorModerador: 800,
  ofertaPorComercial: 12,
  inversionInicialUSD: 20_000,
  mercadoUSD: 90_000_000_000,
  calidadCompetidores: [50, 85],
};
