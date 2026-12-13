// Rubro T2 — Agencia de viajes. Nicho: agencia y operador de paquetes (aéreo, hotel y traslados).
// Valores de referencia: 2026, en dólares de EE. UU. Los paquetes al exterior se pagan en dólares: en la Argentina,
// si el peso se devalúa, viajar afuera se encarece de golpe (y lo nacional se llena).
// Lo propio: cobrás antes de pagar (la plata de los pasajeros trabaja para vos hasta que viajan); el margen es
// fino; los cupos garantizados son más baratos pero si no los vendés los perdés; si quiebra un proveedor, el
// problema es tuyo.

import type { DatosRubroTurismo } from '../tipos';

export const RUBRO_AGENCIA_VIAJES: DatosRubroTurismo = {
  id: 'agenciaViajes',
  familia: 'turismo',
  tipo: 'agencia',
  nombre: 'Agencia de viajes',
  nicho: 'Agencia y operador de paquetes turísticos',
  descripcion:
    'Armás y vendés paquetes (pasaje, hotel y traslados). Cobrás al reservar y le pagás a los proveedores después, cerca del viaje: esa plata trabaja para vos. El margen es fino, los cupos garantizados son más baratos pero hay que venderlos, y el dólar decide si la gente viaja afuera.',
  modelos: [
    { id: 'pedido', nombre: 'Vender a pedido', descripcion: 'Comprás cada viaje cuando alguien lo reserva: sin riesgo, pero en temporada alta a veces no hay lugar.' },
    { id: 'operador', nombre: 'Operador con cupos', descripcion: 'Comprás lugares por adelantado más baratos y los vendés: más margen y lugar asegurado, pero lo que no vendés se pierde.' },
  ],
  clientes: [
    { id: 'familias', nombre: 'Familias y parejas', descripcion: 'Vacaciones: comparan con las agencias online y viajan en temporada.' },
    { id: 'empresas', nombre: 'También empresas', descripcion: 'Viajes de trabajo todo el año: poco margen pero constantes.' },
  ],
  elasticidad: { barato: -2.2, intermedio: -1.6, premium: -0.9 },
  pesoSegmento: { barato: 0.4, intermedio: 0.42, premium: 0.18 },
  sensibilidad: { economia: 1, tasas: 0.3, tipoDeCambio: 1, modas: 0.3 },
  canales: [
    { id: 'redes', nombre: 'Redes y anuncios', descripcion: 'Ofertas y videos de destinos: llegan a mucha gente, pocos compran.', costoPorContactoUSD: 0.7, techo: 0.12, demora: 2, construyeMarca: 0.5, nivelPrecio: 'servicios' },
    { id: 'buscadores', nombre: 'Buscadores', descripcion: 'Aparecer cuando alguien busca "paquete a Bariloche": compiten con las agencias online gigantes.', costoPorContactoUSD: 2.5, techo: 0.06, demora: 1, construyeMarca: 0.3, nivelPrecio: 'servicios' },
    { id: 'eventos', nombre: 'Charlas y ferias de viajes', descripcion: 'Presentaciones de destinos y ferias: pocos, pero vienen decididos y te recomiendan.', costoPorContactoUSD: 18, techo: 0.02, demora: 4, construyeMarca: 0.9, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'operaciones', nombre: 'Gerente de operaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Proveedores, cupos y que cada viaje salga bien.', efecto: 'Mejores descuentos por cupo y menos problemas en los viajes.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Agentes, empresas y grupos.', efecto: 'Más cuentas de empresas y agentes que venden más.' },
    { id: 'marketing', nombre: 'Director de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'La marca y las promociones.', efecto: 'Cada peso en anuncios rinde más.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'La plata de los pasajeros, el dólar y los bancos.', efecto: 'Rinde mejor la plata cobrada por adelantado y se cubre del dólar.' },
  ],
  areas: [
    { id: 'agentes', nombre: 'Agentes de viajes', puesto: 'agenteViajes', descripcion: 'Atienden, cotizan y venden. Un agente con experiencia vende unos 40 pasajeros por mes (65 en EE. UU.); sin agentes, solo vendés lo que entra por la web.', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 10, productividadInicial: 0.5, escasez: 0.35 },
    { id: 'operaciones', nombre: 'Operaciones y reservas', puesto: 'administrativo', descripcion: 'Emiten pasajes y vouchers, reconfirman y resuelven problemas. Uno cada 150 pasajeros por mes; si faltan, hay más reclamos.', rotacionAnual: 0.2, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.3 },
  ],
  valuacion: {
    metodo: 'Múltiplo del EBITDA',
    descripcion: 'Entre 6 y 10 veces lo que gana por año (menos en la Argentina); la plata de los pasajeros no es tuya.',
  },
  escala: ['Una agencia de barrio', 'Agencia con cuentas de empresas', 'Operador con cupos propios', 'Mayorista que vende a otras agencias', 'Agencia online'],
  nombresCompetidores: ['Viajes Cruz del Sur', 'Horizonte Tours', 'Brújula Viajes', 'Pasaporte Azul', 'Destinos del Mundo', 'Aeroviajes', 'Vuelta al Mundo', 'Mochila y Valija'],
  paquetes: [
    { id: 'bariloche', nombre: 'Bariloche, una semana', pais: 'AR', tipo: 'nacional', publico: 'familias', descripcion: 'Aéreo, hotel y excursiones. Pico en julio (esquí) y en enero.', costoUSD: 900, margenTipico: 0.14, pasajerosMes: [1600, 1100, 500, 400, 350, 900, 2600, 1500, 500, 450, 500, 900], anticipacion: 8, elasticidad: -1.6, descuentoCupo: 0.16 },
    { id: 'norte', nombre: 'Salta y Jujuy', pais: 'AR', tipo: 'nacional', publico: 'familias', descripcion: 'Circuito por el norte: todo el año, con picos en vacaciones de invierno y Semana Santa.', costoUSD: 700, margenTipico: 0.15, pasajerosMes: [700, 600, 650, 800, 450, 400, 1100, 650, 700, 750, 600, 550], anticipacion: 6, elasticidad: -1.7, descuentoCupo: 0.14 },
    { id: 'brasil', nombre: 'Playas de Brasil', pais: 'AR', tipo: 'exterior', publico: 'familias', descripcion: 'Florianópolis y el nordeste: enero y febrero llenos. Se paga en dólares.', costoUSD: 1100, margenTipico: 0.12, pasajerosMes: [3400, 2600, 700, 450, 300, 300, 600, 350, 400, 600, 900, 2000], anticipacion: 10, elasticidad: -1.9, descuentoCupo: 0.15 },
    { id: 'caribe', nombre: 'Caribe todo incluido', pais: 'AR', tipo: 'exterior', publico: 'familias', descripcion: 'Punta Cana y Cancún, todo incluido: viajes caros que se planean con meses.', costoUSD: 1900, margenTipico: 0.11, pasajerosMes: [1300, 1000, 650, 600, 450, 400, 900, 550, 550, 750, 800, 1100], anticipacion: 12, elasticidad: -1.6, descuentoCupo: 0.18 },
    { id: 'europa', nombre: 'Europa en 15 días', pais: 'AR', tipo: 'exterior', publico: 'lujo', descripcion: 'Circuitos por Europa: caros, con muchos meses de anticipación.', costoUSD: 4200, margenTipico: 0.1, pasajerosMes: [350, 300, 350, 550, 750, 650, 700, 550, 750, 650, 400, 300], anticipacion: 16, elasticidad: -1.1, descuentoCupo: 0.12 },
    { id: 'egresados', nombre: 'Viaje de egresados', pais: 'AR', tipo: 'nacional', publico: 'egresados', descripcion: 'Bariloche con los chicos de quinto año: se contrata con un año de anticipación, en grupo y pagando en cuotas.', costoUSD: 1000, margenTipico: 0.18, pasajerosMes: [150, 100, 50, 50, 50, 150, 900, 1100, 1000, 700, 300, 150], anticipacion: 30, elasticidad: -1.2, descuentoCupo: 0.2 },
    { id: 'orlando', nombre: 'Orlando y los parques', pais: 'US', tipo: 'nacional', publico: 'familias', descripcion: 'Parques temáticos: familias todo el año, con picos en vacaciones.', costoUSD: 1600, margenTipico: 0.12, pasajerosMes: [850, 950, 1400, 1200, 950, 1550, 1650, 1150, 650, 850, 1000, 1350], anticipacion: 8, elasticidad: -1.6, descuentoCupo: 0.14 },
    { id: 'vegas', nombre: 'Las Vegas fin de semana', pais: 'US', tipo: 'nacional', publico: 'jovenes', descripcion: 'Vuelo y hotel en el Strip: compra rápida, muy sensible al precio.', costoUSD: 700, margenTipico: 0.1, pasajerosMes: [1050, 1200, 1400, 1350, 1350, 1200, 1150, 1100, 1250, 1400, 1200, 1150], anticipacion: 3, elasticidad: -2.2, descuentoCupo: 0.12 },
    { id: 'cancun', nombre: 'Cancún todo incluido', pais: 'US', tipo: 'exterior', publico: 'familias', descripcion: 'El viaje al exterior más vendido: invierno y vacaciones de primavera.', costoUSD: 1700, margenTipico: 0.12, pasajerosMes: [1400, 1550, 2000, 1450, 950, 1050, 1150, 850, 600, 750, 950, 1250], anticipacion: 9, elasticidad: -1.8, descuentoCupo: 0.16 },
    { id: 'europaUS', nombre: 'Europa en 12 días', pais: 'US', tipo: 'exterior', publico: 'lujo', descripcion: 'Circuitos y cruceros por Europa en primavera y verano.', costoUSD: 4800, margenTipico: 0.11, pasajerosMes: [150, 200, 300, 500, 750, 850, 800, 650, 600, 350, 200, 150], anticipacion: 16, elasticidad: -1.1, descuentoCupo: 0.12 },
    { id: 'crucero', nombre: 'Crucero por el Caribe', pais: 'US', tipo: 'exterior', publico: 'familias', descripcion: 'Una semana en barco desde Miami: se vende con meses y con cupos de las navieras.', costoUSD: 1400, margenTipico: 0.14, pasajerosMes: [1200, 1250, 1400, 1150, 850, 950, 1100, 900, 650, 750, 900, 1200], anticipacion: 14, elasticidad: -1.5, descuentoCupo: 0.2 },
  ],
  ajusteSegmento: {
    barato: { tarifa: 0.85, costo: 0.85, inversion: 0.7, personal: 0.85, estrellas: 2 },
    intermedio: { tarifa: 1, costo: 1, inversion: 1, personal: 1, estrellas: 3 },
    premium: { tarifa: 1.5, costo: 1.45, inversion: 1.5, personal: 1.3, estrellas: 5 },
  },
  costoNocheUSD: 0,
  fijoHabitacionMesUSD: 0,
  alquilerHabitacionMesUSD: 0,
  compraHabitacionUSD: 0,
  equipamientoHabitacionUSD: 0,
  renovacionHabitacionUSD: 0,
  productividad: { mucama: 1, mantenimiento: 1, recepcionMinima: 0, recepcionPorHabitaciones: 1 },
  comisionOTA: { AR: 0, US: 0 },
  mayoristas: { descuento: 0, plazoSemanas: 0 },
  desayuno: { costoUSD: 0, valor: 0 },
  restaurante: { gastoHuespedUSD: 0, costo: 0, fijoMesUSD: 0 },
  semanasApertura: { AR: 4, US: 3 },
  pasajerosPorAgente: { AR: 40, US: 65 },
  localMesUSD: 2_400,
  cargoEmpresaUSD: 35,
  mercadoUSD: 50_000_000_000,
  calidadCompetidores: [45, 75],
};
