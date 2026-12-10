// Rubro G2 — Comida rápida (hamburguesería).
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.

import type { DatosRubroRapida } from '../tipos';

export const RUBRO_COMIDA_RAPIDA: DatosRubroRapida = {
  id: 'comidaRapida',
  familia: 'gastronomia',
  nombre: 'Comida rápida',
  nicho: 'Hamburguesería de mostrador',
  descripcion:
    'Combos, mostrador y hora pico: lo que se vende depende de cuántos pedidos despachás por hora al mediodía y a la noche. Margen mejor que un restaurante, y se crece con locales propios y franquicias.',
  modelos: [
    { id: 'propio', nombre: 'Locales propios', descripcion: 'Tu marca y tus locales. Más adelante, con un manual, podés vender franquicias.' },
    { id: 'propioDelivery', nombre: 'Locales propios + delivery', descripcion: 'Sumás las apps de delivery desde el primer día: más pedidos, comisión alta.' },
  ],
  clientes: [{ id: 'consumidores', nombre: 'Consumidores', descripcion: 'Vienen por impulso, por la marca y por el precio del combo.' }],
  // Entre hamburgueserías la gente compara el precio del combo más que en un restaurante.
  elasticidad: { barato: -3.6, intermedio: -2.8, premium: -1.8 },
  pesoSegmento: { barato: 0.5, intermedio: 0.38, premium: 0.12 },
  // En las crisis mucha gente pasa del restaurante a la comida rápida: sufre menos que un restaurante.
  sensibilidad: { economia: 0.35, tasas: 0, tipoDeCambio: 0.2, modas: 0.6 },
  canales: [
    {
      id: 'redes',
      nombre: 'Redes sociales e influencers',
      descripcion: 'Fotos de la hamburguesa y promos del día. Rápido y barato si el producto está bueno.',
      costoPorContactoUSD: 0.07,
      techo: 0.6,
      demora: 2,
      construyeMarca: 1,
      nivelPrecio: 'gastronomia',
    },
    {
      id: 'apps',
      nombre: 'Destacados en apps de delivery',
      descripcion: 'Pagás para salir primero cuando alguien abre la app con hambre. Rinde enseguida; se corta cuando dejás de pagar.',
      costoPorContactoUSD: 1.1,
      techo: 0.35,
      demora: 1,
      construyeMarca: 0.2,
      nivelPrecio: 'gastronomia',
    },
    {
      id: 'viaPublica',
      nombre: 'Carteles y vía pública',
      descripcion: 'Que te vean los que pasan por la avenida o la ruta.',
      costoPorContactoUSD: 0.05,
      techo: 0.4,
      demora: 4,
      construyeMarca: 0.7,
      nivelPrecio: 'gastronomia',
    },
    {
      id: 'masiva',
      nombre: 'Publicidad masiva (TV, radio y vía pública grande)',
      descripcion: 'Lo que hacen las cadenas: carísimo, pero construye una marca que conoce todo el país. Solo tiene sentido con muchos locales.',
      costoPorContactoUSD: 0.03,
      techo: 0.8,
      demora: 8,
      construyeMarca: 1.4,
      nivelPrecio: 'gastronomia',
    },
  ],
  cargos: [
    { id: 'operaciones', nombre: 'Gerente de operaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Arma los procesos de la línea, los turnos y las compras.', efecto: 'Cada persona despacha más pedidos por hora y hay menos rotación.' },
    { id: 'franquicias', nombre: 'Gerente de franquicias', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Busca franquiciados y los acompaña.', efecto: 'Más interesados en tus franquicias y franquiciados mejor elegidos.' },
    { id: 'marketing', nombre: 'Responsable de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'Redes, promociones y campañas.', efecto: 'Cada peso de marketing rinde más.' },
    { id: 'finanzas', nombre: 'Administrador financiero', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Costos, proveedores y bancos.', efecto: 'Mejor tasa en préstamos y mejores precios con proveedores.' },
  ],
  areas: [
    { id: 'equipo', nombre: 'Equipo de los locales', puesto: 'empleadoComidaRapida', descripcion: 'Cocina, caja y mostrador. Mucha rotación: se aprende rápido y se va rápido.', rotacionAnual: 1.0, semanasContratar: 1, semanasAprendizaje: 4, productividadInicial: 0.65, escasez: 0.6 },
    { id: 'supervisores', nombre: 'Supervisores de franquicias', puesto: 'gerenteOperaciones', descripcion: 'Visitan a los franquiciados y controlan que cumplan el manual. Sin ellos, la calidad de la marca se cae.', rotacionAnual: 0.15, semanasContratar: 5, semanasAprendizaje: 12, productividadInicial: 0.6, escasez: 0.8 },
    { id: 'administracion', nombre: 'Administración', puesto: 'administrativo', descripcion: 'Compras, caja, sueldos y regalías. Hace falta desde el segundo local.', rotacionAnual: 0.15, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo de EBITDA (cadena o franquiciante)',
    descripcion: 'Un local solo vale 3 a 4 veces su ganancia operativa anual (EBITDA); una cadena que funciona, de 8 a 12. Si gran parte de la ganancia viene de regalías de franquicias, de 15 a 20: casi sin activos y con ingresos que pagan otros.',
  },
  escala: [
    'Más locales propios (cuidado con robarte clientes a vos mismo)',
    'Locales solo de delivery',
    'Franquicias: derecho de entrada y regalías',
    'Publicidad masiva cuando la marca está en muchas ciudades',
  ],
  nombresCompetidores: ['Burger Rayo', 'Doble Queso', 'Mr. Pan', 'Combo Loco', 'Pollo Dorado', 'Smash Club', 'Patty Bros', 'Rueda de Fuego', 'Sabor Rápido', 'Mostrador 21', 'Mordida', 'Big Fuego'],
  productos: [
    { id: 'comboClasico', nombre: 'Combo clásico (hamburguesa, papas y gaseosa)', tipo: 'combo', costoUSD: 2.9, precioUSD: 10.5, popularidad: 1.4 },
    { id: 'comboDoble', nombre: 'Combo doble', tipo: 'combo', costoUSD: 3.8, precioUSD: 12.9, popularidad: 1.0 },
    { id: 'comboPollo', nombre: 'Combo de pollo', tipo: 'combo', costoUSD: 3.1, precioUSD: 11.0, popularidad: 0.8 },
    { id: 'comboVeggie', nombre: 'Combo vegetariano', tipo: 'combo', costoUSD: 3.0, precioUSD: 11.0, popularidad: 0.3 },
    { id: 'hamburguesa', nombre: 'Hamburguesa sola', tipo: 'suelto', costoUSD: 1.6, precioUSD: 6.5, popularidad: 0.6 },
    { id: 'papas', nombre: 'Papas fritas', tipo: 'suelto', costoUSD: 0.45, precioUSD: 3.9, popularidad: 0.5 },
    { id: 'bebida', nombre: 'Gaseosa', tipo: 'suelto', costoUSD: 0.3, precioUSD: 2.9, popularidad: 0.5 },
    { id: 'helado', nombre: 'Helado', tipo: 'suelto', costoUSD: 0.5, precioUSD: 3.5, popularidad: 0.35 },
  ],
  formatos: [
    { id: 'mostrador', nombre: 'Local con mostrador', descripcion: 'A la calle, con mostrador y unas mesas. El formato clásico.', obraUSD: 240_000, alquilerUSD: 7_000, autoservicio: 0, soloDelivery: false },
    { id: 'autoservicio', nombre: 'Con autoservicio para autos', descripcion: 'Terreno grande con carril para autos: mucha más capacidad en la hora pico, el doble de inversión.', obraUSD: 750_000, alquilerUSD: 12_000, autoservicio: 70, soloDelivery: false },
    { id: 'soloDelivery', nombre: 'Cocina solo para delivery', descripcion: 'Sin salón: una cocina que vende por las apps. Barata de abrir, vive de la comisión de las apps.', obraUSD: 60_000, alquilerUSD: 4_000, autoservicio: 0, soloDelivery: true },
  ],
  ubicaciones: [
    { id: 'avenida', nombre: 'Avenida con mucho paso', descripcion: 'Mucha gente pasa por la puerta. Alquiler caro y competencia en cada cuadra.', trafico: 1.3, alquiler: 1.25, alquilerPorcentaje: 0, almuerzo: 1.1, cena: 1.0, competencia: 1.3 },
    { id: 'barrio', nombre: 'Barrio residencial', descripcion: 'Alquiler accesible y clientes de la zona; poca gente de paso. Va bien con delivery.', trafico: 0.8, alquiler: 0.8, alquilerPorcentaje: 0, almuerzo: 0.7, cena: 1.15, competencia: 0.8 },
    { id: 'shopping', nombre: 'Patio de comidas de un shopping', descripcion: 'Muchísima gente de paso. El alquiler es fijo más un porcentaje de lo que vendés.', trafico: 1.6, alquiler: 0.6, alquilerPorcentaje: 0.1, almuerzo: 1.3, cena: 0.9, competencia: 1.4 },
    { id: 'ruta', nombre: 'Ruta o acceso a la ciudad', descripcion: 'Autos que pasan: ideal para el autoservicio. A pie no llega casi nadie.', trafico: 1.0, alquiler: 0.7, alquilerPorcentaje: 0, almuerzo: 1.0, cena: 0.9, competencia: 0.7 },
  ],
  ajusteSegmento: {
    barato: { precio: 0.8, costo: 0.85, obra: 0.85 },
    intermedio: { precio: 1, costo: 1, obra: 1 },
    premium: { precio: 1.45, costo: 1.4, obra: 1.3 },
  },
  agrandado: { precioUSD: 1.2, costoUSD: 0.25, tasa: 0.3 },
  semanasObra: 12,
  poblacionZona: 120_000,
  // Comidas rápidas por persona por semana en EE. UU. (en otros países, según cuánto sale a comer la gente).
  comidasPorPersonaSemana: 1.5,
  fraccionNicho: 0.35,
  fraccionPico: { almuerzo: 0.3, cena: 0.32 },
  horasAbierto: 14,
  // Una persona en la línea (plancha, armado, caja) despacha ~14 pedidos por hora en el pico.
  pedidosPorPersonaHora: 14,
  minimoPorTurno: 3,
  deliveryPorPersonaSemana: 0.12,
  comisionApps: 0.28,
  serviciosMensualesUSD: 5_500,
  franquicia: { manualUSD: 80_000, semanasManual: 20, derechoUSD: 40_000, regalias: 0.06, fondoPublicidad: 0.03, localesPorSupervisor: 12, interesadosAnio: 30 },
  calidadCompetidores: [45, 75],
};
