// Rubro C1 — Supermercado (de barrio, que puede volverse cadena).
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.

import type { DatosRubroSuper } from '../tipos';

export const RUBRO_SUPERMERCADO: DatosRubroSuper = {
  id: 'supermercado',
  familia: 'comercio',
  nombre: 'Supermercado',
  nicho: 'Supermercado de barrio que puede volverse cadena',
  descripcion:
    'Margen chico y mucho volumen: ganás entre 3 y 6 centavos por cada peso que vendés. La plata está en la góndola (qué margen le ponés a cada categoría), en no tirar mercadería, en tener cajas suficientes el sábado a la mañana y en cobrar al contado mientras le pagás a los proveedores a 30 o 60 días.',
  modelos: [
    { id: 'autoservicio', nombre: 'Autoservicio propio', descripcion: 'Tu local, tu surtido y tus precios. Con varios locales llegan las marcas propias y el centro de distribución.' },
  ],
  clientes: [{ id: 'hogares', nombre: 'Hogares del barrio', descripcion: 'Compran todas las semanas: comparan precios de lo que más compran y vuelven si encuentran todo.' }],
  // Entre supermercados del mismo barrio la gente compara mucho el precio de lo que compra seguido.
  // Cuánto cambia a qué súper va la gente según el precio que percibe (en el súper se compara mucho).
  elasticidad: { barato: -4.8, intermedio: -3.6, premium: -2.2 },
  pesoSegmento: { barato: 0.45, intermedio: 0.43, premium: 0.12 },
  // Comer se come siempre: sufre poco en las crisis (la gente pasa a marcas más baratas).
  sensibilidad: { economia: 0.15, tasas: 0, tipoDeCambio: 0.3, modas: 0 },
  canales: [
    {
      id: 'volantes',
      nombre: 'Volantes de ofertas en el barrio',
      descripcion: 'Las ofertas de la semana en los buzones y en la puerta. Lo que más trae gente a un súper de barrio.',
      costoPorContactoUSD: 0.08,
      techo: 0.7,
      demora: 1,
      construyeMarca: 1,
      nivelPrecio: 'servicios',
    },
    {
      id: 'redes',
      nombre: 'Redes y grupos del barrio',
      descripcion: 'Ofertas por redes y por los grupos de vecinos. Barato; llega a los más jóvenes.',
      costoPorContactoUSD: 0.05,
      techo: 0.4,
      demora: 2,
      construyeMarca: 0.6,
      nivelPrecio: 'servicios',
    },
    {
      id: 'masiva',
      nombre: 'Radio, TV y vía pública',
      descripcion: 'Lo que hacen las cadenas grandes: carísimo, solo tiene sentido con muchos locales en la ciudad.',
      costoPorContactoUSD: 0.03,
      techo: 0.8,
      demora: 6,
      construyeMarca: 1.3,
      nivelPrecio: 'servicios',
    },
  ],
  cargos: [
    { id: 'operaciones', nombre: 'Gerente de operaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Turnos, reposición, frescos y control de mermas.', efecto: 'Menos mermas, menos góndolas vacías y cajeros que rinden más.' },
    { id: 'compras', nombre: 'Gerente de compras', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Negocia con los proveedores: precios, plazos y ofertas pagadas por las marcas.', efecto: 'La mercadería sale más barata.' },
    { id: 'marketing', nombre: 'Responsable de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'Volantes, ofertas y el programa de puntos.', efecto: 'Cada peso de marketing rinde más.' },
    { id: 'finanzas', nombre: 'Administrador financiero', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Caja, proveedores y bancos.', efecto: 'Mejor tasa en préstamos y mejores precios con proveedores.' },
  ],
  areas: [
    { id: 'cajas', nombre: 'Cajeros', puesto: 'vendedorTienda', descripcion: 'Atienden las cajas. Si faltan en la hora pico, se arma fila y la gente se va.', rotacionAnual: 0.6, semanasContratar: 1, semanasAprendizaje: 3, productividadInicial: 0.7, escasez: 0.5 },
    { id: 'reposicion', nombre: 'Repositores y depósito', puesto: 'operarioDeposito', descripcion: 'Reciben la mercadería y llenan las góndolas. Si faltan, hay góndolas vacías.', rotacionAnual: 0.45, semanasContratar: 2, semanasAprendizaje: 4, productividadInicial: 0.7, escasez: 0.5 },
    { id: 'frescos', nombre: 'Frescos (carnicería, fiambrería y verdulería)', puesto: 'cocinero', descripcion: 'Cortan, pesan y cuidan lo que se vence rápido. Si faltan, se tira más y la calidad baja.', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 8, productividadInicial: 0.6, escasez: 0.7 },
    { id: 'administracion', nombre: 'Administración', puesto: 'administrativo', descripcion: 'Pagos a proveedores, caja diaria y sueldos. Hace falta en un súper grande o desde el segundo local.', rotacionAnual: 0.15, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo de EBITDA',
    descripcion: 'Un supermercado solo vale 4 a 5 veces su ganancia operativa anual (EBITDA); una cadena con centro de distribución y marcas propias, de 6 a 9. Además vale el stock que tiene en las góndolas.',
  },
  escala: [
    'Más locales en otros barrios y ciudades',
    'Centro de distribución: comprar directo a las fábricas',
    'Marcas propias con más margen',
    'Formatos distintos: autoservicio de barrio o supermercado grande',
  ],
  nombresCompetidores: ['Súper Delta', 'La Canasta', 'MaxiAhorro', 'Despensa Sol', 'Mercado Norte', 'El Surtidor', 'Precio Firme', 'Autoservicio Lin', 'Valle Market', 'Frescor', 'Gran Almacén Sur', 'Mercadito Verde', 'Hiper Nova', 'Ahorro Total'],
  categorias: [
    { id: 'almacen', nombre: 'Almacén (secos)', descripcion: 'Fideos, arroz, aceite, galletitas, conservas. Se vence poco; mucha competencia de precio.', participacion: 0.4, margen: 0.28, merma: 0.01, robo: 0.005, diasStock: 25, pesoImagen: 0.9 },
    { id: 'bebidas', nombre: 'Bebidas', descripcion: 'Gaseosas, aguas, cervezas y vinos. Los "productos gancho": la gente compara su precio entre súpers.', participacion: 0.17, margen: 0.24, merma: 0.006, robo: 0.01, diasStock: 20, pesoImagen: 1.4 },
    { id: 'frescos', nombre: 'Frescos', descripcion: 'Carne, fiambres, lácteos, frutas y verduras. El mejor margen, pero se vencen en días: hay que comprar justo y cuidarlos.', participacion: 0.3, margen: 0.36, merma: 0.07, robo: 0.003, diasStock: 5, pesoImagen: 1.0 },
    { id: 'limpieza', nombre: 'Limpieza y perfumería', descripcion: 'Detergentes, shampoo, pañales. Buen margen; es lo que más se roba.', participacion: 0.13, margen: 0.32, merma: 0.005, robo: 0.02, diasStock: 35, pesoImagen: 0.7 },
  ],
  formatos: [
    { id: 'almacen', nombre: 'Autoservicio de barrio', descripcion: 'Unos 220 m², dos o tres cajas y la gente del barrio que va caminando. Barato de abrir; la gente hace acá las compras de todos los días, no la grande del mes.', m2: 220, cajas: 3, obraUSD: 90_000, alquilerUSD: 4_000, hogaresZona: 3_000, techo: 0.45, ticketUSD: 19, serviciosUSD: 2_400, minimoFrescos: 1, administracion: 0, semanasObra: 8 },
    { id: 'super', nombre: 'Supermercado', descripcion: 'Unos 1.200 m², estacionamiento y diez cajas: la compra grande de la semana de todo el barrio. Inversión fuerte, mucha gente.', m2: 1_200, cajas: 10, obraUSD: 1_500_000, alquilerUSD: 18_000, hogaresZona: 7_500, techo: 0.9, ticketUSD: 42, serviciosUSD: 13_000, minimoFrescos: 3, administracion: 1, semanasObra: 16 },
  ],
  ubicaciones: [
    { id: 'barrio', nombre: 'Barrio residencial', descripcion: 'Los vecinos vienen caminando. Alquiler razonable y competencia de almacenes chicos.', trafico: 1.0, alquiler: 1.0, alquilerPorcentaje: 0, competencia: 1.0 },
    { id: 'avenida', nombre: 'Avenida comercial', descripcion: 'Más gente de paso y de otros barrios; alquiler más caro y las cadenas grandes cerca.', trafico: 1.3, alquiler: 1.4, alquilerPorcentaje: 0, competencia: 1.35 },
    { id: 'periferia', nombre: 'Afuera del centro, con estacionamiento', descripcion: 'Terreno barato y lugar para autos: la gente viene a hacer la compra grande. A pie no llega nadie.', trafico: 0.85, alquiler: 0.65, alquilerPorcentaje: 0, competencia: 0.75 },
  ],
  ajusteSegmento: {
    barato: { precio: 0.88, obra: 0.85, alcance: 1.0, calidad: -6 },
    intermedio: { precio: 1, obra: 1, alcance: 1.0, calidad: 0 },
    premium: { precio: 1.3, obra: 1.3, alcance: 0.45, calidad: 10 },
  },
  gastoHogarSemanaUSD: 170,
  comprasPorCajaHora: 25,
  fraccionHoraPico: 0.02,
  ventasPorRepositorUSD: 24_000,
  ventasFrescosPorPersonaUSD: 8_000,
  recargoPlazo: { margenAnual: 0.06 },
  seguridad: { camarasUSD: 6_000, camarasMensualUSD: 120, guardiaMensualUSD: 4_200 },
  puntos: { costoVentas: 0.01, mensualUSD: 800 },
  marcasPropias: { desarrolloUSD: 80_000, semanas: 12, parte: 0.18, ahorroCosto: 0.3, descuento: 0.15 },
  centroDistribucion: { obraUSD: 700_000, alquilerUSD: 25_000, semanas: 20, ahorroCosto: 0.035, personas: 8, personasPorLocal: 1.5 },
  calidadCompetidores: [45, 72],
};
