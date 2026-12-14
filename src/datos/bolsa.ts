// La bolsa del mundo del juego: sectores, las dos bolsas y las empresas que cotizan al empezar.
// Todas las empresas son inventadas. Los números son aproximados a empresas reales de su tamaño y rubro.

import type { DatosEmpresaPublica, DatosMercadoBolsa, DatosSectorBolsa, PaisId, SectorBolsaId } from './tipos';

export const SECTORES_BOLSA: DatosSectorBolsa[] = [
  { id: 'tecnologia', nombre: 'Tecnología', descripcion: 'Software, apps, plataformas y aparatos. Crecen rápido y se pagan caras; cuando suben las tasas, son las primeras en caer.', familias: ['software', 'plataformas', 'hardware'], multiploGanancia: 27, multiploVentas: 5, crecimiento: 0.09, margen: 0.17, ciclo: 1.2, tasas: 1.8, volatilidad: 0.034 },
  { id: 'consumo', nombre: 'Consumo', descripcion: 'Supermercados, tiendas, restaurantes y marcas. Ganan poco por peso vendido, pero la gente come y se viste igual.', familias: ['gastronomia', 'comercio', 'online'], multiploGanancia: 20, multiploVentas: 1, crecimiento: 0.04, margen: 0.06, ciclo: 0.7, tasas: 0.8, volatilidad: 0.024 },
  { id: 'industria', nombre: 'Industria', descripcion: 'Fábricas: sufren mucho las recesiones y se recuperan con ellas.', familias: ['industria'], multiploGanancia: 16, multiploVentas: 0.8, crecimiento: 0.03, margen: 0.08, ciclo: 1.4, tasas: 1, volatilidad: 0.027 },
  { id: 'salud', nombre: 'Salud', descripcion: 'Laboratorios, clínicas y biotecnológicas. La gente se enferma igual en las crisis; las biotecnológicas viven de sus ensayos.', familias: ['biotec', 'salud'], multiploGanancia: 21, multiploVentas: 6, crecimiento: 0.06, margen: 0.13, ciclo: 0.4, tasas: 1.3, volatilidad: 0.03 },
  { id: 'finanzas', nombre: 'Finanzas', descripcion: 'Bancos, financieras y pagos. Ganan con las tasas, pero en las recesiones la gente deja de pagar.', familias: ['fintech'], multiploGanancia: 12, multiploVentas: 3, crecimiento: 0.05, margen: 0.2, ciclo: 1.3, tasas: 0.5, volatilidad: 0.027 },
  { id: 'energia', nombre: 'Energía', descripcion: 'Petróleo, gas y renovables. Se mueven con el precio de la energía y reparten mucho dividendo.', familias: ['energia'], multiploGanancia: 11, multiploVentas: 2, crecimiento: 0.03, margen: 0.12, ciclo: 1, tasas: 1, volatilidad: 0.033 },
  { id: 'inmobiliario', nombre: 'Construcción e inmobiliario', descripcion: 'Desarrolladoras y constructoras: dependen del crédito y de la economía más que nadie.', familias: ['inmobiliaria'], multiploGanancia: 13, multiploVentas: 1, crecimiento: 0.04, margen: 0.1, ciclo: 1.6, tasas: 1.6, volatilidad: 0.03 },
  { id: 'servicios', nombre: 'Servicios', descripcion: 'Consultoras, agencias, educación y servicios para el hogar: venden el tiempo de su gente.', familias: ['servicios', 'educacion', 'hogar'], multiploGanancia: 19, multiploVentas: 1.5, crecimiento: 0.05, margen: 0.1, ciclo: 0.9, tasas: 0.9, volatilidad: 0.024 },
  { id: 'transporte', nombre: 'Transporte y turismo', descripcion: 'Aerolíneas, camiones, paquetería y hoteles: muchos costos fijos, y se hunden cuando la gente deja de viajar.', familias: ['logistica', 'turismo'], multiploGanancia: 13, multiploVentas: 0.8, crecimiento: 0.04, margen: 0.06, ciclo: 1.5, tasas: 1.1, volatilidad: 0.031 },
  { id: 'medios', nombre: 'Medios y entretenimiento', descripcion: 'Estudios de juegos, productoras y diarios: viven de los éxitos.', familias: ['medios'], multiploGanancia: 17, multiploVentas: 2, crecimiento: 0.03, margen: 0.09, ciclo: 1, tasas: 1.1, volatilidad: 0.03 },
];

export const MERCADOS_BOLSA: Record<PaisId, DatosMercadoBolsa> = {
  AR: {
    pais: 'AR',
    nombre: 'Bolsa de Buenos Aires',
    indice: 'Índice General de Buenos Aires',
    volatilidad: 0.045,
    // El riesgo país: por la misma ganancia, el mercado paga bastante menos que en EE. UU.
    descuento: 0.6,
    comision: 0.006,
    // Persona que vive en la Argentina: las acciones de la bolsa local no pagan ganancia al venderlas; las de afuera, 15%; los dividendos, 7%.
    impuestos: { gananciaLocal: 0, gananciaAfuera: 0.15, dividendos: 0.07 },
  },
  US: {
    pais: 'US',
    nombre: 'Bolsa de Nueva York',
    indice: 'Índice de Nueva York',
    volatilidad: 0.021,
    descuento: 1,
    comision: 0.001,
    // Persona que vive en EE. UU.: ganancia de largo plazo (simplificado), 15%; dividendos, 15%.
    impuestos: { gananciaLocal: 0.15, gananciaAfuera: 0.15, dividendos: 0.15 },
  },
};

export const EMPRESAS_PUBLICAS: DatosEmpresaPublica[] = [
  // ---------------- Argentina ----------------
  { id: 'ar-cordillera', nombre: 'Banco Cordillera', ticker: 'CORD', pais: 'AR', rubro: 'banco', descripcion: 'Uno de los bancos privados grandes del país: cuentas, tarjetas y préstamos a empresas.', ventasUSD: 2_300, crecimiento: 0.04, margen: 0.21, deuda: 0, reparto: 0.3, precioUSD: 5.2 },
  { id: 'ar-riohondo', nombre: 'Grupo Financiero Río Hondo', ticker: 'RHON', pais: 'AR', rubro: 'banco', descripcion: 'Banco del interior con sucursales en todo el norte, seguros y una billetera digital.', ventasUSD: 1_400, crecimiento: 0.05, margen: 0.18, deuda: 0, reparto: 0.25, precioUSD: 2.8 },
  { id: 'ar-limay', nombre: 'Hidrocarburos del Limay', ticker: 'HLIM', pais: 'AR', rubro: 'petroleo', descripcion: 'Petrolera con pozos convencionales viejos y una apuesta grande al no convencional.', ventasUSD: 2_600, crecimiento: 0.07, margen: 0.15, deuda: 0.6, reparto: 0.15, precioUSD: 16 },
  { id: 'ar-puna', nombre: 'Generadora Puna Solar', ticker: 'PUNA', pais: 'AR', rubro: 'solar', descripcion: 'Parques solares en el norte con contratos de largo plazo en dólares.', ventasUSD: 380, crecimiento: 0.09, margen: 0.17, deuda: 2, reparto: 0.3, precioUSD: 1.9 },
  { id: 'ar-friolitoral', nombre: 'Frío Litoral', ticker: 'FLIT', pais: 'AR', rubro: 'electrodomesticos', descripcion: 'Fábrica de heladeras, lavarropas y aires en Santa Fe; vende en todas las cadenas.', ventasUSD: 720, crecimiento: 0.03, margen: 0.06, deuda: 0.3, reparto: 0.2, precioUSD: 1.4 },
  { id: 'ar-estancia', nombre: 'Supermercados La Estancia', ticker: 'ESTA', pais: 'AR', rubro: 'supermercado', descripcion: 'Cadena de supermercados con casi doscientas sucursales y marca propia.', ventasUSD: 2_100, crecimiento: 0.03, margen: 0.025, deuda: 0.15, reparto: 0.3, precioUSD: 2.2 },
  { id: 'ar-textil', nombre: 'Textil Mediterránea', ticker: 'TXME', pais: 'AR', rubro: 'indumentaria', descripcion: 'Hilandería y confección en Córdoba: fabrica para marcas de ropa y uniformes.', ventasUSD: 290, crecimiento: 0.02, margen: 0.05, deuda: 0.35, reparto: 0.1, precioUSD: 0.9 },
  { id: 'ar-riachuelo', nombre: 'Constructora Riachuelo', ticker: 'RIAC', pais: 'AR', rubro: 'constructora', descripcion: 'Obras públicas: rutas, puentes y represas. Vive de las licitaciones del Estado.', ventasUSD: 880, crecimiento: 0.04, margen: 0.07, deuda: 0.4, reparto: 0.15, precioUSD: 1.6 },
  { id: 'ar-costanera', nombre: 'Desarrollos Costanera', ticker: 'DCOS', pais: 'AR', rubro: 'desarrolladora', descripcion: 'Torres de departamentos y oficinas en Buenos Aires y Rosario, vendidas en pozo.', ventasUSD: 240, crecimiento: 0.05, margen: 0.13, deuda: 0.8, reparto: 0.1, precioUSD: 1.1 },
  { id: 'ar-patagonicos', nombre: 'Vuelos Patagónicos', ticker: 'VPAT', pais: 'AR', rubro: 'aerolinea', descripcion: 'Aerolínea de vuelos baratos dentro del país y a países vecinos.', ventasUSD: 610, crecimiento: 0.08, margen: 0.03, deuda: 0.9, reparto: 0, precioUSD: 1.2 },
  { id: 'ar-cuyo', nombre: 'Transportes Cuyo Norte', ticker: 'TCNO', pais: 'AR', rubro: 'cargas', descripcion: 'Camiones de larga distancia: vino, granos y frutas hacia los puertos.', ventasUSD: 330, crecimiento: 0.03, margen: 0.05, deuda: 0.5, reparto: 0.2, precioUSD: 0.8 },
  { id: 'ar-nandubay', nombre: 'Laboratorio Ñandubay', ticker: 'NAND', pais: 'AR', rubro: 'medicamentos', descripcion: 'Laboratorio de medicamentos con marca propia y una planta de biotecnología.', ventasUSD: 820, crecimiento: 0.05, margen: 0.14, deuda: 0.2, reparto: 0.35, precioUSD: 3.4 },
  { id: 'ar-pampeana', nombre: 'Red de Salud Pampeana', ticker: 'RSPA', pais: 'AR', rubro: 'centroMedico', descripcion: 'Clínicas y centros médicos en la provincia de Buenos Aires y La Pampa.', ventasUSD: 470, crecimiento: 0.04, margen: 0.05, deuda: 0.4, reparto: 0.1, precioUSD: 1.3 },
  { id: 'ar-comprafacil', nombre: 'Comprá Fácil', ticker: 'CFAC', pais: 'AR', rubro: 'compraventa', descripcion: 'Sitio de compraventa con millones de usuarios y su propia billetera.', ventasUSD: 950, crecimiento: 0.22, margen: 0.07, deuda: 0.1, reparto: 0, precioUSD: 9.5 },
  { id: 'ar-pagalo', nombre: 'Pagalo Hoy', ticker: 'PGLO', pais: 'AR', rubro: 'pagos', descripcion: 'Posnets, links de pago y cobros con código QR para comercios.', ventasUSD: 260, crecimiento: 0.3, margen: -0.04, deuda: 0.1, reparto: 0, precioUSD: 2.6 },
  { id: 'ar-horizonte', nombre: 'Diario El Horizonte', ticker: 'HORI', pais: 'AR', rubro: 'noticias', descripcion: 'Diario centenario con radio, revista de domingo y un sitio con muro de pago.', ventasUSD: 85, crecimiento: 0, margen: 0.04, deuda: 0.3, reparto: 0.2, precioUSD: 0.5 },
  { id: 'ar-lagoazul', nombre: 'Hoteles Lago Azul', ticker: 'LAZU', pais: 'AR', rubro: 'hotel', descripcion: 'Hoteles en Bariloche, Mendoza y las Cataratas.', ventasUSD: 130, crecimiento: 0.05, margen: 0.09, deuda: 0.9, reparto: 0.2, precioUSD: 0.7 },
  { id: 'ar-cruzdelsur', nombre: 'Colegios Cruz del Sur', ticker: 'CSUR', pais: 'AR', rubro: 'colegio', descripcion: 'Red de colegios privados bilingües en el conurbano y Córdoba.', ventasUSD: 65, crecimiento: 0.03, margen: 0.08, deuda: 0.4, reparto: 0.3, precioUSD: 0.6 },

  // ---------------- Estados Unidos ----------------
  { id: 'us-meridian', nombre: 'Meridian Cloud Systems', ticker: 'MRDN', pais: 'US', rubro: 'saas', descripcion: 'Una de las tecnológicas más grandes del mundo: software para empresas en la nube.', ventasUSD: 120_000, crecimiento: 0.13, margen: 0.3, deuda: 0.4, reparto: 0.25, precioUSD: 310 },
  { id: 'us-orrery', nombre: 'Orrery Devices', ticker: 'ORRY', pais: 'US', rubro: 'electronica', descripcion: 'Teléfonos, auriculares y relojes que medio mundo lleva en el bolsillo.', ventasUSD: 260_000, crecimiento: 0.05, margen: 0.24, deuda: 0.4, reparto: 0.2, precioUSD: 190 },
  { id: 'us-copperleaf', nombre: 'Copperleaf Software', ticker: 'CPLF', pais: 'US', rubro: 'licencias', descripcion: 'Programas de diseño y contabilidad que se instalan en millones de computadoras.', ventasUSD: 18_000, crecimiento: 0.06, margen: 0.26, deuda: 0.3, reparto: 0.2, precioUSD: 145 },
  { id: 'us-glasswing', nombre: 'Glasswing Apps', ticker: 'GLSW', pais: 'US', rubro: 'app', descripcion: 'Apps de citas, fotos y juegos casuales que viven de la publicidad y las suscripciones.', ventasUSD: 9_000, crecimiento: 0.18, margen: 0.11, deuda: 0.2, reparto: 0, precioUSD: 62 },
  { id: 'us-fairhaven', nombre: 'Fairhaven Computers', ticker: 'FRHV', pais: 'US', rubro: 'computadoras', descripcion: 'Computadoras para oficinas y servidores, armadas en Texas y en México.', ventasUSD: 60_000, crecimiento: 0.03, margen: 0.06, deuda: 0.3, reparto: 0.3, precioUSD: 48 },
  { id: 'us-stackwell', nombre: 'Stackwell Systems', ticker: 'STKW', pais: 'US', rubro: 'aMedida', descripcion: 'Desarrolla y mantiene los sistemas de bancos, aseguradoras y gobiernos.', ventasUSD: 14_000, crecimiento: 0.06, margen: 0.11, deuda: 0.3, reparto: 0.3, precioUSD: 74 },
  { id: 'us-kestrel', nombre: 'Kestrel Pay', ticker: 'KSTP', pais: 'US', rubro: 'pagos', descripcion: 'Procesa pagos con tarjeta para comercios chicos y tiendas online.', ventasUSD: 30_000, crecimiento: 0.12, margen: 0.18, deuda: 0.4, reparto: 0, precioUSD: 88 },
  { id: 'us-tollgate', nombre: 'Tollgate Bank', ticker: 'TLGT', pais: 'US', rubro: 'banco', descripcion: 'Banco con miles de sucursales, tarjetas de crédito e hipotecas.', ventasUSD: 90_000, crecimiento: 0.04, margen: 0.24, deuda: 0, reparto: 0.35, precioUSD: 58 },
  { id: 'us-prairie', nombre: 'Prairie Lending', ticker: 'PRLN', pais: 'US', rubro: 'financiera', descripcion: 'Préstamos personales y para comprar autos usados, a quienes los bancos no les prestan.', ventasUSD: 6_000, crecimiento: 0.05, margen: 0.14, deuda: 0, reparto: 0.2, precioUSD: 34 },
  { id: 'us-bramble', nombre: 'Bramble Market', ticker: 'BRMB', pais: 'US', rubro: 'compraventa', descripcion: 'El sitio donde todo el país compra y vende: millones de vendedores y envíos en dos días.', ventasUSD: 300_000, crecimiento: 0.1, margen: 0.06, deuda: 0.2, reparto: 0, precioUSD: 165 },
  { id: 'us-swiftplate', nombre: 'Swiftplate Delivery', ticker: 'SWFP', pais: 'US', rubro: 'delivery', descripcion: 'Comida a domicilio en cuatrocientas ciudades. Todavía no gana plata.', ventasUSD: 12_000, crecimiento: 0.17, margen: -0.03, deuda: 0.2, reparto: 0, precioUSD: 41 },
  { id: 'us-greenacre', nombre: 'Greenacre Markets', ticker: 'GRNA', pais: 'US', rubro: 'supermercado', descripcion: 'Supermercados en todo el Medio Oeste, con farmacia y estación de servicio.', ventasUSD: 140_000, crecimiento: 0.03, margen: 0.025, deuda: 0.2, reparto: 0.4, precioUSD: 72 },
  { id: 'us-bayline', nombre: 'Bayline Apparel', ticker: 'BYLN', pais: 'US', rubro: 'ropa', descripcion: 'Tiendas de ropa en los centros comerciales, con su propia marca.', ventasUSD: 15_000, crecimiento: 0.02, margen: 0.06, deuda: 0.3, reparto: 0.3, precioUSD: 27 },
  { id: 'us-loomcraft', nombre: 'Loomcraft Industries', ticker: 'LOOM', pais: 'US', rubro: 'indumentaria', descripcion: 'Fabrica ropa de trabajo y deportiva en Carolina del Norte y en Centroamérica.', ventasUSD: 8_000, crecimiento: 0.02, margen: 0.08, deuda: 0.3, reparto: 0.35, precioUSD: 39 },
  { id: 'us-frostline', nombre: 'Frostline Appliances', ticker: 'FRST', pais: 'US', rubro: 'electrodomesticos', descripcion: 'Heladeras, hornos y aires acondicionados que se venden en todas las grandes tiendas.', ventasUSD: 20_000, crecimiento: 0.03, margen: 0.07, deuda: 0.35, reparto: 0.3, precioUSD: 95 },
  { id: 'us-coolwave', nombre: 'Coolwave Air Services', ticker: 'CLWV', pais: 'US', rubro: 'climatizacion', descripcion: 'Instala y repara aires y calefacción con técnicos propios en treinta estados.', ventasUSD: 7_000, crecimiento: 0.07, margen: 0.1, deuda: 0.4, reparto: 0.15, precioUSD: 120 },
  { id: 'us-watchpost', nombre: 'Watchpost Security', ticker: 'WTCH', pais: 'US', rubro: 'alarmas', descripcion: 'Alarmas monitoreadas para casas y comercios: millones de abonados.', ventasUSD: 5_000, crecimiento: 0.05, margen: 0.11, deuda: 1.2, reparto: 0.4, precioUSD: 22 },
  { id: 'us-oakember', nombre: 'Oak & Ember Restaurants', ticker: 'OAKE', pais: 'US', rubro: 'restaurante', descripcion: 'Cadenas de restaurantes de carne a la parrilla y comida italiana.', ventasUSD: 9_000, crecimiento: 0.04, margen: 0.07, deuda: 0.4, reparto: 0.4, precioUSD: 64 },
  { id: 'us-bunrun', nombre: 'Bun & Run', ticker: 'BNRN', pais: 'US', rubro: 'comidaRapida', descripcion: 'Hamburguesas en miles de locales, casi todos franquicias.', ventasUSD: 25_000, crecimiento: 0.05, margen: 0.19, deuda: 1.4, reparto: 0.55, precioUSD: 230 },
  { id: 'us-wildmoss', nombre: 'Wildmoss Goods', ticker: 'WLDM', pais: 'US', rubro: 'marcaOnline', descripcion: 'Marca de ropa y cosas para la casa que vende solo por internet.', ventasUSD: 3_000, crecimiento: 0.14, margen: 0.04, deuda: 0.1, reparto: 0, precioUSD: 18 },
  { id: 'us-verdane', nombre: 'Verdane Therapeutics', ticker: 'VRDN', pais: 'US', rubro: 'medicamentos', descripcion: 'Farmacéutica grande: medicamentos para el corazón, la diabetes y el cáncer.', ventasUSD: 45_000, crecimiento: 0.05, margen: 0.22, deuda: 0.5, reparto: 0.45, precioUSD: 128 },
  { id: 'us-cellara', nombre: 'Cellara Bio', ticker: 'CLRB', pais: 'US', rubro: 'medicamentos', descripcion: 'Biotecnológica con un tratamiento para una enfermedad rara recién aprobado y otros en ensayo.', ventasUSD: 300, crecimiento: 0.5, margen: -0.8, deuda: 0, reparto: 0, precioUSD: 24 },
  { id: 'us-pulsewave', nombre: 'Pulsewave Medical', ticker: 'PLSW', pais: 'US', rubro: 'dispositivos', descripcion: 'Marcapasos, bombas de insulina y equipos de diagnóstico.', ventasUSD: 28_000, crecimiento: 0.06, margen: 0.16, deuda: 0.4, reparto: 0.3, precioUSD: 104 },
  { id: 'us-mendwell', nombre: 'Mendwell Clinics', ticker: 'MNDW', pais: 'US', rubro: 'centroMedico', descripcion: 'Clínicas de atención rápida y centros de diagnóstico en los suburbios.', ventasUSD: 18_000, crecimiento: 0.06, margen: 0.05, deuda: 0.5, reparto: 0, precioUSD: 46 },
  { id: 'us-quillon', nombre: 'Quillon Labs', ticker: 'QLLN', pais: 'US', rubro: 'laboratorio', descripcion: 'Análisis clínicos: millones de muestras por semana para médicos y hospitales.', ventasUSD: 10_000, crecimiento: 0.04, margen: 0.11, deuda: 0.4, reparto: 0.25, precioUSD: 152 },
  { id: 'us-mesquite', nombre: 'Mesquite Oil & Gas', ticker: 'MSQT', pais: 'US', rubro: 'petroleo', descripcion: 'Petrolera de Texas con miles de pozos en la cuenca del Pérmico.', ventasUSD: 70_000, crecimiento: 0.02, margen: 0.14, deuda: 0.3, reparto: 0.4, precioUSD: 105 },
  { id: 'us-sunvale', nombre: 'Sunvale Power', ticker: 'SNVL', pais: 'US', rubro: 'solar', descripcion: 'Parques solares y eólicos con contratos a veinte años con las eléctricas.', ventasUSD: 9_000, crecimiento: 0.09, margen: 0.14, deuda: 2.5, reparto: 0.5, precioUSD: 57 },
  { id: 'us-voltcache', nombre: 'Voltcache Storage', ticker: 'VLTC', pais: 'US', rubro: 'baterias', descripcion: 'Baterías gigantes conectadas a la red en California y Texas. Crece rápido y gana poco.', ventasUSD: 2_500, crecimiento: 0.24, margen: 0.02, deuda: 1.5, reparto: 0, precioUSD: 31 },
  { id: 'us-granitehollow', nombre: 'Granite Hollow Homes', ticker: 'GRHL', pais: 'US', rubro: 'desarrolladora', descripcion: 'Construye y vende barrios enteros de casas en el sur del país.', ventasUSD: 20_000, crecimiento: 0.05, margen: 0.12, deuda: 0.3, reparto: 0.1, precioUSD: 112 },
  { id: 'us-ridgeway', nombre: 'Ridgeway Builders', ticker: 'RDGW', pais: 'US', rubro: 'constructora', descripcion: 'Constructora de autopistas, aeropuertos y hospitales.', ventasUSD: 15_000, crecimiento: 0.04, margen: 0.04, deuda: 0.3, reparto: 0.2, precioUSD: 66 },
  { id: 'us-bluehaven', nombre: 'Bluehaven Hotels', ticker: 'BLHV', pais: 'US', rubro: 'hotel', descripcion: 'Cadena de hoteles para viajes de trabajo, casi todos franquiciados.', ventasUSD: 12_000, crecimiento: 0.05, margen: 0.12, deuda: 0.8, reparto: 0.3, precioUSD: 135 },
  { id: 'us-roamwise', nombre: 'Roamwise Travel', ticker: 'RMWS', pais: 'US', rubro: 'agenciaViajes', descripcion: 'Agencia de viajes online: pasajes, hoteles y paquetes.', ventasUSD: 14_000, crecimiento: 0.09, margen: 0.14, deuda: 0.5, reparto: 0, precioUSD: 150 },
  { id: 'us-ashgrove', nombre: 'Ashgrove Academies', ticker: 'ASHG', pais: 'US', rubro: 'colegio', descripcion: 'Colegios privados y jardines en veinte estados.', ventasUSD: 3_000, crecimiento: 0.04, margen: 0.09, deuda: 0.6, reparto: 0.2, precioUSD: 44 },
  { id: 'us-skillforge', nombre: 'Skillforge Online', ticker: 'SKFG', pais: 'US', rubro: 'cursosOnline', descripcion: 'Cursos online de programación, diseño y negocios. Crece, pero todavía pierde plata.', ventasUSD: 1_500, crecimiento: 0.12, margen: -0.06, deuda: 0.1, reparto: 0, precioUSD: 12 },
  { id: 'us-longhaul', nombre: 'Longhaul Freight', ticker: 'LNGH', pais: 'US', rubro: 'cargas', descripcion: 'Miles de camiones que cruzan el país de costa a costa.', ventasUSD: 11_000, crecimiento: 0.03, margen: 0.06, deuda: 0.4, reparto: 0.25, precioUSD: 53 },
  { id: 'us-parcelwise', nombre: 'Parcelwise', ticker: 'PRCW', pais: 'US', rubro: 'paqueteria', descripcion: 'Paquetes puerta a puerta en todo el país, con aviones y centros propios.', ventasUSD: 70_000, crecimiento: 0.04, margen: 0.07, deuda: 0.4, reparto: 0.4, precioUSD: 140 },
  { id: 'us-corvia', nombre: 'Corvia Airways', ticker: 'CRVA', pais: 'US', rubro: 'aerolinea', descripcion: 'Una de las grandes aerolíneas del país, con vuelos a todo el mundo.', ventasUSD: 50_000, crecimiento: 0.04, margen: 0.05, deuda: 0.7, reparto: 0, precioUSD: 47 },
  { id: 'us-pixelbound', nombre: 'Pixelbound Games', ticker: 'PXBG', pais: 'US', rubro: 'videojuegos', descripcion: 'Estudio de videojuegos con tres sagas que venden millones en cada entrega.', ventasUSD: 7_000, crecimiento: 0.07, margen: 0.15, deuda: 0.2, reparto: 0, precioUSD: 118 },
  { id: 'us-marquee', nombre: 'Marquee Lane Pictures', ticker: 'MRQL', pais: 'US', rubro: 'cine', descripcion: 'Estudio de cine con un catálogo de cien años y su propia plataforma.', ventasUSD: 25_000, crecimiento: 0.03, margen: 0.07, deuda: 1, reparto: 0.2, precioUSD: 28 },
  { id: 'us-ledger', nombre: 'The Daily Ledger', ticker: 'LDGR', pais: 'US', rubro: 'noticias', descripcion: 'Diario nacional con millones de suscriptores digitales.', ventasUSD: 2_500, crecimiento: 0.02, margen: 0.07, deuda: 0.1, reparto: 0.25, precioUSD: 51 },
  { id: 'us-larkspur', nombre: 'Larkspur Advisors', ticker: 'LRKS', pais: 'US', rubro: 'consultora', descripcion: 'Consultora de estrategia y tecnología para grandes empresas.', ventasUSD: 20_000, crecimiento: 0.06, margen: 0.13, deuda: 0.2, reparto: 0.35, precioUSD: 260 },
  { id: 'us-loudhouse', nombre: 'Loudhouse Partners', ticker: 'LDHS', pais: 'US', rubro: 'agencia', descripcion: 'Grupo de agencias de publicidad y compra de medios.', ventasUSD: 12_000, crecimiento: 0.03, margen: 0.11, deuda: 0.4, reparto: 0.4, precioUSD: 82 },
];

/** Para armar los nombres de las empresas que salen a bolsa con los años. */
export const NOMBRES_BOLSA: Record<PaisId, { primeros: string[]; segundos: Record<SectorBolsaId, string[]> }> = {
  AR: {
    primeros: ['Andina', 'Austral', 'del Plata', 'Pampa', 'Litoral', 'Patagonia', 'Cuyana', 'del Norte', 'Paraná', 'Aconcagua', 'Tandil', 'Chaco', 'Iguazú', 'Fueguina', 'Serrana', 'Atlántica'],
    segundos: {
      tecnologia: ['Sistemas', 'Software', 'Tecnología', 'Digital'],
      consumo: ['Alimentos', 'Comercial', 'Mercados', 'Consumo'],
      industria: ['Industrias', 'Metalúrgica', 'Manufacturas', 'Química'],
      salud: ['Laboratorios', 'Salud', 'Biotecnología', 'Farma'],
      finanzas: ['Financiera', 'Banco', 'Inversiones', 'Seguros'],
      energia: ['Energía', 'Petrolera', 'Gas', 'Generación'],
      inmobiliario: ['Desarrollos', 'Construcciones', 'Inmobiliaria', 'Cementos'],
      servicios: ['Servicios', 'Consultores', 'Educación', 'Gestión'],
      transporte: ['Transportes', 'Logística', 'Turismo', 'Líneas Aéreas'],
      medios: ['Medios', 'Contenidos', 'Producciones', 'Comunicación'],
    },
  },
  US: {
    primeros: ['Summit', 'Harbor', 'Cedar', 'Beacon', 'Granite', 'Silver', 'Prairie', 'Lakeshore', 'Northgate', 'Redwood', 'Ironwood', 'Bluestone', 'Clearwater', 'Highland', 'Westbrook', 'Evergreen', 'Falcon', 'Pioneer'],
    segundos: {
      tecnologia: ['Software', 'Systems', 'Networks', 'Labs', 'Devices'],
      consumo: ['Brands', 'Foods', 'Stores', 'Goods'],
      industria: ['Industries', 'Manufacturing', 'Materials', 'Works'],
      salud: ['Therapeutics', 'Health', 'Biosciences', 'Medical'],
      finanzas: ['Financial', 'Bancorp', 'Capital', 'Payments'],
      energia: ['Energy', 'Power', 'Resources', 'Petroleum'],
      inmobiliario: ['Homes', 'Builders', 'Realty', 'Properties'],
      servicios: ['Group', 'Partners', 'Services', 'Learning'],
      transporte: ['Logistics', 'Airlines', 'Freight', 'Hotels'],
      medios: ['Media', 'Studios', 'Entertainment', 'Games'],
    },
  },
};
