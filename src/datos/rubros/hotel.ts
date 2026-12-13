// Rubro T1 — Hotel. Nicho: hotel urbano, de playa o de montaña de 10 a 200 habitaciones.
// Valores de referencia: 2026, en dólares de EE. UU. (en la Argentina las tarifas se ajustan con el nivel de precios
// del turismo; los sueldos y alquileres, con los del país).
// Lo propio: la habitación que no vendiste hoy se perdió para siempre; la temporada decide la ocupación; las agencias
// online te traen huéspedes pero se quedan con 15–20%; el tipo de cambio decide si vienen extranjeros.

import type { DatosRubroTurismo } from '../tipos';

export const RUBRO_HOTEL: DatosRubroTurismo = {
  id: 'hotel',
  familia: 'turismo',
  tipo: 'hotel',
  nombre: 'Hotel',
  nicho: 'Hotel urbano, de playa o de montaña de 10 a 200 habitaciones',
  descripcion:
    'Alquilás (o comprás) un edificio, lo equipás y vendés noches. La habitación que no se vendió hoy se perdió para siempre: el negocio es la tarifa de cada día y la ocupación. Las temporadas mandan y las agencias online te llenan, pero se quedan con una buena parte.',
  modelos: [
    { id: 'alquilado', nombre: 'Alquilar el edificio y operarlo', descripcion: 'Poca inversión (equipar y adecuar), pero pagás alquiler todos los meses, llueva o haya sol.' },
    { id: 'propio', nombre: 'Comprar el edificio', descripcion: 'Mucha plata al principio (o deuda), sin alquiler; el edificio vale aunque el hotel ande mal.' },
  ],
  clientes: [
    { id: 'turistas', nombre: 'Turistas', descripcion: 'Vacaciones y fines de semana: miran el precio y las reseñas.' },
    { id: 'empresas', nombre: 'También empresas', descripcion: 'Viajes de trabajo entre semana: pagan más y vuelven, en las ciudades.' },
  ],
  elasticidad: { barato: -1.8, intermedio: -1.4, premium: -0.9 },
  pesoSegmento: { barato: 0.35, intermedio: 0.45, premium: 0.2 },
  sensibilidad: { economia: 0.9, tasas: 0.4, tipoDeCambio: 0.9, modas: 0.2 },
  canales: [
    { id: 'buscadores', nombre: 'Buscadores y metabuscadores', descripcion: 'Anuncios donde la gente compara hoteles: los que llegan reservan directo, sin comisión.', costoPorContactoUSD: 1.2, techo: 0.1, demora: 2, construyeMarca: 0.5, nivelPrecio: 'servicios' },
    { id: 'redes', nombre: 'Redes e influencers de viajes', descripcion: 'Fotos y videos del hotel: te conocen y algunos reservan directo.', costoPorContactoUSD: 0.5, techo: 0.15, demora: 3, construyeMarca: 0.6, nivelPrecio: 'servicios' },
    { id: 'ferias', nombre: 'Ferias de turismo y agencias', descripcion: 'Viajar a ferias y visitar agencias y mayoristas: más grupos y paquetes.', costoPorContactoUSD: 25, techo: 0.02, demora: 8, construyeMarca: 0.9, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'operaciones', nombre: 'Gerente del hotel', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Recepción, limpieza, mantenimiento y la experiencia del huésped.', efecto: 'Mejor servicio y reseñas; las habitaciones se gastan menos.' },
    { id: 'revenue', nombre: 'Gerente de revenue', puesto: 'gerenteRevenue', habilidad: 'finanzas', descripcion: 'Decide la tarifa de cada día según lo que se viene reservando.', efecto: 'El precio dinámico sube y baja mejor: más ingreso por habitación.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Mayoristas, empresas y eventos.', efecto: 'Los mayoristas llenan más su cupo y pagan mejor.' },
    { id: 'marketing', nombre: 'Director de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'La marca y las reservas directas.', efecto: 'Más reservas directas (sin comisión) y cada peso en anuncios rinde más.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Costos, bancos y compras.', efecto: 'Préstamos más baratos y compras mejor negociadas.' },
  ],
  areas: [
    { id: 'recepcion', nombre: 'Recepción y reservas', puesto: 'recepcionista', descripcion: 'Las 24 horas: check-in, reservas y huéspedes. Con menos gente de la que hace falta, el servicio y las reseñas caen.', rotacionAnual: 0.35, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.3 },
    { id: 'habitaciones', nombre: 'Limpieza de habitaciones', puesto: 'mucama', descripcion: 'Cada mucama limpia unas 14 habitaciones ocupadas por día. Lo que falta se cubre con personal eventual de agencia: más caro y peor.', rotacionAnual: 0.45, semanasContratar: 2, semanasAprendizaje: 4, productividadInicial: 0.7, escasez: 0.3 },
    { id: 'mantenimiento', nombre: 'Mantenimiento', puesto: 'mantenimientoHotel', descripcion: 'Arreglan lo que se rompe: sin ellos, las habitaciones se gastan mucho más rápido.', rotacionAnual: 0.2, semanasContratar: 3, semanasAprendizaje: 8, productividadInicial: 0.6, escasez: 0.4 },
    { id: 'gastronomia', nombre: 'Desayuno y restaurante', puesto: 'cocinero', descripcion: 'Hacen falta si das desayuno o tenés restaurante: unas 2 personas cada 40 huéspedes.', rotacionAnual: 0.4, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.65, escasez: 0.35 },
  ],
  valuacion: {
    metodo: 'Múltiplo del EBITDA o valor del edificio',
    descripcion: 'Un hotel alquilado vale 5 a 7 veces lo que gana por año; con edificio propio, 8 a 12 veces o lo que vale el inmueble.',
  },
  escala: ['Un hotel chico', 'Un hotel grande', 'Segundo hotel en otro destino', 'Cadena con marca', 'Administrar y franquiciar hoteles de otros'],
  nombresCompetidores: ['Hotel Plaza Real', 'Gran Hotel del Lago', 'Posada del Viento', 'Hotel Bristol Sur', 'Costa Serena', 'Hotel Continental', 'Altos del Valle', 'Hotel Alameda'],
  destinos: [
    { id: 'buenos-aires', nombre: 'Buenos Aires', pais: 'AR', ciudadId: 'buenos-aires', tipo: 'ciudad', descripcion: 'Turismo todo el año, congresos y viajes de trabajo; mucho extranjero cuando el peso está barato.', ocupacion: [0.56, 0.55, 0.66, 0.66, 0.6, 0.56, 0.62, 0.64, 0.7, 0.72, 0.72, 0.62], tarifaUSD: 95, negocios: 0.35, extranjeros: 0.45, inmueble: 1.25, competidores: 9 },
    { id: 'mendoza', nombre: 'Mendoza', pais: 'AR', ciudadId: 'mendoza', tipo: 'ciudad', descripcion: 'Bodegas, montaña y vendimia: picos en el verano y en marzo.', ocupacion: [0.6, 0.74, 0.74, 0.62, 0.48, 0.46, 0.6, 0.52, 0.58, 0.64, 0.62, 0.55], tarifaUSD: 85, negocios: 0.2, extranjeros: 0.35, inmueble: 0.85, competidores: 7 },
    { id: 'mar-del-plata', nombre: 'Mar del Plata', pais: 'AR', ciudadId: 'buenos-aires', tipo: 'playa', descripcion: 'Playa: enero y febrero llenos; el resto del año, fines de semana largos y congresos.', ocupacion: [0.9, 0.82, 0.44, 0.34, 0.24, 0.2, 0.36, 0.24, 0.26, 0.32, 0.36, 0.6], tarifaUSD: 80, negocios: 0.08, extranjeros: 0.04, inmueble: 0.85, competidores: 10 },
    { id: 'bariloche', nombre: 'Bariloche', pais: 'AR', ciudadId: 'mendoza', tipo: 'montana', descripcion: 'Dos temporadas: el esquí en julio (con brasileños) y el verano; viajes de egresados.', ocupacion: [0.8, 0.7, 0.44, 0.34, 0.28, 0.52, 0.92, 0.8, 0.46, 0.38, 0.42, 0.56], tarifaUSD: 110, negocios: 0.04, extranjeros: 0.3, inmueble: 1.05, competidores: 8 },
    { id: 'nueva-york', nombre: 'Nueva York', pais: 'US', ciudadId: 'nueva-york', tipo: 'ciudad', descripcion: 'Lleno casi todo el año, carísimo y con muchísima competencia; enero y febrero flojos.', ocupacion: [0.68, 0.72, 0.8, 0.85, 0.88, 0.9, 0.88, 0.87, 0.9, 0.9, 0.88, 0.9], tarifaUSD: 270, negocios: 0.35, extranjeros: 0.25, inmueble: 1.9, competidores: 10 },
    { id: 'miami-beach', nombre: 'Miami Beach', pais: 'US', ciudadId: 'miami', tipo: 'playa', descripcion: 'Playa con temporada en el invierno del norte; el verano y los huracanes, flojos.', ocupacion: [0.85, 0.88, 0.88, 0.8, 0.7, 0.66, 0.7, 0.64, 0.54, 0.62, 0.72, 0.78], tarifaUSD: 230, negocios: 0.1, extranjeros: 0.4, inmueble: 1.35, competidores: 10 },
    { id: 'orlando', nombre: 'Orlando', pais: 'US', ciudadId: 'atlanta', tipo: 'parques', descripcion: 'Parques temáticos: familias todo el año, con picos en vacaciones; tarifas medias y mucha oferta.', ocupacion: [0.7, 0.78, 0.86, 0.8, 0.72, 0.82, 0.85, 0.72, 0.6, 0.68, 0.72, 0.76], tarifaUSD: 155, negocios: 0.15, extranjeros: 0.25, inmueble: 0.9, competidores: 10 },
    { id: 'scottsdale', nombre: 'Scottsdale', pais: 'US', ciudadId: 'phoenix', tipo: 'montana', descripcion: 'Golf y desierto: lleno en el invierno, vacío en el verano de 45 grados.', ocupacion: [0.78, 0.86, 0.88, 0.76, 0.6, 0.44, 0.4, 0.44, 0.56, 0.72, 0.76, 0.68], tarifaUSD: 210, negocios: 0.2, extranjeros: 0.06, inmueble: 1, competidores: 8 },
  ],
  ajusteSegmento: {
    barato: { tarifa: 0.6, costo: 0.7, inversion: 0.6, personal: 0.7, estrellas: 2 },
    intermedio: { tarifa: 1, costo: 1, inversion: 1, personal: 1, estrellas: 3 },
    premium: { tarifa: 2, costo: 1.8, inversion: 2.2, personal: 1.8, estrellas: 5 },
  },
  costoNocheUSD: 14,
  fijoHabitacionMesUSD: 110,
  alquilerHabitacionMesUSD: 560,
  compraHabitacionUSD: 160_000,
  equipamientoHabitacionUSD: 9_000,
  renovacionHabitacionUSD: 7_000,
  productividad: { mucama: 14, mantenimiento: 35, recepcionMinima: 3.6, recepcionPorHabitaciones: 30 },
  comisionOTA: { AR: 0.17, US: 0.18 },
  mayoristas: { descuento: 0.3, plazoSemanas: 6 },
  desayuno: { costoUSD: 6, valor: 0.08 },
  restaurante: { gastoHuespedUSD: 22, costo: 0.62, fijoMesUSD: 9_000 },
  semanasApertura: { AR: 12, US: 10 },
  mercadoUSD: 250_000_000_000,
  calidadCompetidores: [45, 80],
};
