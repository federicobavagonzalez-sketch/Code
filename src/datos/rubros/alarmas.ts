// Rubro H2 — Alarmas y monitoreo: alarmas y cámaras con monitoreo las 24 horas para casas y comercios.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país (el equipo es
// importado y se paga al dólar del día; abonos, sueldos y móviles siguen los precios locales).

import type { DatosRubroAlarmas } from '../tipos';

export const RUBRO_ALARMAS: DatosRubroAlarmas = {
  id: 'alarmas',
  familia: 'hogar',
  nombre: 'Alarmas y monitoreo',
  nicho: 'Alarmas y cámaras con monitoreo 24 horas para casas y comercios',
  descripcion:
    'Instalás la alarma casi a costo (o regalada) y la recuperás con el abono de cada mes durante años. El negocio es la cartera: cuántos abonados juntás, cuántos se van y qué tan rápido responde tu central.',
  modelos: [
    { id: 'comodato', nombre: 'Instalación subsidiada + abono', descripcion: 'El equipo sigue siendo tuyo (comodato): cobrás poco por instalar, pedís permanencia mínima y lo recuperás con el abono.' },
    { id: 'venta', nombre: 'Venta del equipo + abono', descripcion: 'El cliente compra el equipo: entra plata enseguida, pero vendés menos y se van más fácil.' },
  ],
  clientes: [
    { id: 'hogares', nombre: 'Casas', descripcion: 'Abonos más baratos; se dan de baja sobre todo cuando se mudan.' },
    { id: 'hogaresComercios', nombre: 'Casas y comercios', descripcion: 'Los comercios pagan más y suman cámaras, pero cierran más seguido y exigen respuesta rápida.' },
  ],
  // La gente compara el abono mensual: si el tuyo es bastante más caro que el de las grandes, se va con ellas.
  elasticidad: { barato: -3.2, intermedio: -2.4, premium: -1.5 },
  pesoSegmento: { barato: 0.4, intermedio: 0.45, premium: 0.15 },
  // En las crisis sube la inseguridad (más demanda), pero también los que dejan de pagar.
  sensibilidad: { economia: 0.3, tasas: 0.3, tipoDeCambio: 0.6, modas: 0 },
  canales: [
    {
      id: 'buscadores',
      nombre: 'Mapas y buscadores',
      descripcion: 'Aparecés cuando alguien busca "alarma con monitoreo" en tu zona, casi siempre después de un robo en el barrio.',
      costoPorContactoUSD: 38,
      techo: 0.4,
      demora: 1,
      construyeMarca: 0.15,
      nivelPrecio: 'servicios',
    },
    {
      id: 'aseguradoras',
      nombre: 'Aseguradoras e inmobiliarias',
      descripcion: 'El seguro de hogar hace descuento si tenés alarma monitoreada y te recomienda. Lento de armar, clientes que se quedan.',
      costoPorContactoUSD: 65,
      techo: 0.15,
      demora: 12,
      construyeMarca: 0.3,
      nivelPrecio: 'servicios',
    },
    {
      id: 'carteles',
      nombre: 'Carteles y vía pública',
      descripcion: 'El cartel con tu marca en cada casa protegida y en la calle: el barrio te va conociendo.',
      costoPorContactoUSD: 0.08,
      techo: 0.45,
      demora: 6,
      construyeMarca: 1,
      nivelPrecio: 'servicios',
    },
    {
      id: 'redes',
      nombre: 'Redes y grupos de vecinos',
      descripcion: 'Anuncios locales y los grupos de seguridad del barrio.',
      costoPorContactoUSD: 0.05,
      techo: 0.35,
      demora: 3,
      construyeMarca: 0.8,
      nivelPrecio: 'servicios',
    },
  ],
  cargos: [
    { id: 'jefeTecnico', nombre: 'Jefe técnico', puesto: 'jefeTecnico', habilidad: 'tecnica', descripcion: 'Organiza a los instaladores y revisa las instalaciones.', efecto: 'Los instaladores aprenden más rápido y hay menos falsas alarmas.' },
    { id: 'jefeCentral', nombre: 'Jefe de la central', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Arma los turnos de los operadores y los protocolos.', efecto: 'La central propia responde más rápido y los operadores rinden más.' },
    { id: 'comercial', nombre: 'Gerente comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Entrena y organiza a los vendedores.', efecto: 'Cada vendedor cierra más ventas.' },
    { id: 'marketing', nombre: 'Responsable de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'Anuncios, carteles y acuerdos con aseguradoras.', efecto: 'Cada peso de marketing rinde más.' },
    { id: 'finanzas', nombre: 'Administrador financiero', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Cobranzas, compras de equipos y bancos.', efecto: 'Menos abonos impagos, mejor tasa en préstamos y mejores precios de los equipos.' },
  ],
  areas: [
    { id: 'instaladores', nombre: 'Instaladores', puesto: 'instaladorSeguridad', descripcion: 'Instalan las alarmas y las cámaras y hacen las visitas técnicas.', rotacionAnual: 0.3, semanasContratar: 3, semanasAprendizaje: 14, productividadInicial: 0.5, escasez: 0.8 },
    { id: 'ventas', nombre: 'Vendedores puerta a puerta', puesto: 'vendedorTienda', descripcion: 'Recorren las zonas que cubrís tocando timbres. Cobran sueldo más una comisión por venta.', rotacionAnual: 0.7, semanasContratar: 2, semanasAprendizaje: 6, productividadInicial: 0.45, escasez: 0.4 },
    { id: 'operadores', nombre: 'Operadores de la central', puesto: 'operadorMonitoreo', descripcion: 'Solo con central propia: miran las señales las 24 horas, llaman al cliente y a la policía.', rotacionAnual: 0.4, semanasContratar: 3, semanasAprendizaje: 8, productividadInicial: 0.6, escasez: 0.5 },
    { id: 'administracion', nombre: 'Administración', puesto: 'administrativo', descripcion: 'Facturación, débitos, cobranzas y atención de los abonados.', rotacionAnual: 0.15, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo del abono mensual',
    descripcion: 'Una cartera de abonados se compra y se vende: se paga de 30 a 45 veces lo que factura por mes en abonos (más si se van pocos), o sea unas 8 a 12 veces su ganancia operativa.',
  },
  escala: [
    'Más vendedores y más zonas en tu ciudad (densidad: más abonados por zona, más barato atenderlos)',
    'Central de monitoreo propia',
    'Otras ciudades',
    'Comprar carteras de abonados de otras empresas (Fase 6)',
  ],
  nombresCompetidores: ['Centinela 24', 'Guardián Hogar', 'Alerta Total', 'Vigía Seguridad', 'Escudo Monitoreo', 'Faro Alarmas', 'Torre Segura', 'Ojo Atento', 'Candado Express', 'Prisma Seguridad'],
  kitUSD: { hogar: 420, comercio: 750, camaras: 260 },
  // Instalar suele cobrarse por debajo del costo: lo que importa es el abono.
  referencia: { instalacionHogar: 99, instalacionComercio: 299, abonoHogar: 42, abonoComercio: 79, camaras: 15, guardia: 18 },
  ajusteSegmento: { barato: 0.75, intermedio: 1, premium: 1.4 },
  dias: { hogar: 0.5, comercio: 1.0, camaras: 0.35, service: 0.3 },
  servicesPorCuentaAnio: 0.35,
  cambioAnual: 0.14,
  adopcionAnual: 0.012,
  penetracionComercios: 0.35,
  // ~13% por año en casas (la mitad, mudanzas) y ~17% en comercios.
  bajaMensual: { hogar: 0.011, comercio: 0.015 },
  efectoPermanencia: 0.6,
  // Un vendedor toca ~90 timbres por semana; con precio y reseñas promedio, compra ~1 de cada 55
  // (unas 7 ventas por mes). Sumando sueldo, comisión, equipo e instalación, conseguir un abonado cuesta
  // unas 25–35 veces el abono mensual, como en el mercado: crecer rápido quema mucha caja.
  visitasPorVendedor: 90,
  conversionVisita: 0.018,
  comisionVentaUSD: 250,
  // A los que llaman también hay que ir a cotizarles: esa visita se paga como 60% de una venta puerta a puerta.
  comisionCotizacion: 0.6,
  // Una sola empresa difícilmente pasa de un tercio de las casas y comercios con alarma de una ciudad.
  cuotaMaxima: 0.35,
  centralTercerizada: { minimoUSD: 300, porCuentaUSD: 7 },
  centralPropia: { inversionUSD: 180_000, semanas: 14, fijoMensualUSD: 5_000, cuentasPorOperador: 700, minimoOperadores: 5 },
  movilUSD: 16_000,
  nubeCamarasUSD: 3,
  alquilerOficinaUSD: 1_800,
  semanasHabilitacion: 10,
  // Las empresas grandes compran carteras de instaladores chicos a 25-40 veces el abono mensual (programas de "dealers").
  ventaCartera: { multiplo: 30, minimoAbonados: 50 },
  calidadCompetidores: [45, 75],
};
