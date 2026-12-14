// Tipos de los archivos de datos. Solo describen la forma de los datos: no hay lógica acá.

export type PaisId = 'AR' | 'US';
export type FamiliaId = 'software' | 'hogar' | 'gastronomia' | 'comercio' | 'online' | 'industria' | 'biotec' | 'servicios' | 'salud' | 'fintech' | 'plataformas' | 'hardware' | 'inmobiliaria' | 'turismo' | 'educacion' | 'logistica' | 'medios' | 'energia';
export type RubroId =
  | 'saas'
  | 'licencias'
  | 'app'
  | 'climatizacion'
  | 'alarmas'
  | 'restaurante'
  | 'comidaRapida'
  | 'supermercado'
  | 'ropa'
  | 'marcaOnline'
  | 'electrodomesticos'
  | 'indumentaria'
  | 'medicamentos'
  | 'dispositivos'
  // --- Fase 3 (tanda B) ---
  | 'consultora'
  | 'agencia'
  | 'aMedida'
  | 'centroMedico'
  | 'laboratorio'
  | 'financiera'
  | 'pagos'
  | 'banco'
  | 'compraventa'
  | 'delivery'
  | 'computadoras'
  | 'electronica'
  | 'desarrolladora'
  | 'constructora'
  | 'hotel'
  | 'agenciaViajes'
  | 'colegio'
  | 'cursosOnline'
  | 'cargas'
  | 'paqueteria'
  | 'aerolinea'
  | 'videojuegos'
  | 'cine'
  | 'noticias'
  | 'petroleo'
  | 'solar'
  | 'baterias'
  // --- Fase 7 (rubros de época) ---
  | 'videoclub'
  | 'fotos'
  | 'catalogo';
export type Segmento = 'barato' | 'intermedio' | 'premium';
export type Habilidad = 'tecnica' | 'ventas' | 'gestion' | 'finanzas' | 'liderazgo';
export type MonedaId = 'ARS' | 'USD';

/** Sueldos de mercado (mensuales, brutos, en moneda local, año base 2026). */
export type PuestoId =
  | 'desarrollador'
  | 'vendedorEmpresas'
  | 'soporte'
  | 'administrativo'
  | 'tecnicoClima'
  | 'aprendizClima'
  | 'telefonista'
  | 'cocinero'
  | 'mozo'
  | 'cto'
  | 'directorComercial'
  | 'directorMarketing'
  | 'directorFinanzas'
  | 'jefeTecnico'
  | 'chefEjecutivo'
  | 'gerenteOperaciones'
  // --- Fase 3 (tanda A) ---
  | 'consultorImplementacion'
  | 'creadorContenido'
  | 'instaladorSeguridad'
  | 'operadorMonitoreo'
  | 'empleadoComidaRapida'
  | 'vendedorTienda'
  | 'operarioDeposito'
  | 'operarioPlanta'
  | 'costurera'
  | 'ingenieroCalidad'
  | 'disenador'
  | 'investigador'
  | 'especialistaRegulatorio'
  | 'directorCientifico'
  | 'visitadorMedico'
  | 'vendedorClinico'
  // --- Fase 3 (tanda B) ---
  | 'analistaConsultoria'
  | 'consultorSenior'
  | 'gerenteConsultoria'
  | 'disenadorJunior'
  | 'creativoSenior'
  | 'ejecutivoCuentas'
  | 'desarrolladorJunior'
  | 'liderTecnico'
  | 'medico'
  | 'bioquimico'
  | 'tecnicoImagenes'
  | 'tecnicoLaboratorio'
  | 'enfermero'
  | 'extraccionista'
  | 'directorMedico'
  | 'analistaRiesgo'
  | 'gestorCobranzas'
  | 'oficialCumplimiento'
  | 'oficialCuentas'
  | 'directorRiesgo'
  | 'repartidor'
  | 'moderador'
  | 'gerenteCiudad'
  | 'ingenieroHardware'
  | 'tecnicoArmado'
  | 'compradorComponentes'
  | 'arquitecto'
  | 'jefeObra'
  | 'vendedorInmobiliario'
  | 'presupuestista'
  | 'capataz'
  | 'recepcionista'
  | 'mucama'
  | 'mantenimientoHotel'
  | 'gerenteRevenue'
  | 'agenteViajes'
  | 'docente'
  | 'preceptor'
  | 'directorAcademico'
  | 'editorContenidos'
  | 'tutorOnline'
  | 'chofer'
  | 'operadorTrafico'
  | 'choferReparto'
  | 'tripulante'
  | 'tecnicoAeronautico'
  | 'agenteAeropuerto'
  | 'desarrolladorJuegos'
  | 'communityManager'
  | 'directorCreativo'
  | 'guionista'
  | 'productorAudiovisual'
  | 'agenteVentasCine'
  | 'productorEjecutivo'
  | 'periodista'
  | 'vendedorPublicidad'
  | 'especialistaAudiencia'
  | 'directorPeriodistico'
  | 'operarioPetrolero'
  | 'ingenieroPetrolero'
  | 'geologo'
  | 'desarrolladorEnergia'
  | 'tecnicoRenovables'
  | 'operadorMercadoElectrico'
  | 'directorDesarrolloEnergia'
  | 'jefeTrading';

export interface DatosCiudad {
  id: string;
  nombre: string;
  poblacion: number; // área metropolitana
  hogares: number;
  /** Intensidad del verano para climatización: 1 = típico; más alto = más calor. */
  calor: number;
  /** Penetración de aires acondicionados en hogares (0..1). */
  penetracionAires: number;
  /** Zonas en que dividimos la ciudad para cubrir con técnicos. */
  zonas: number;
  /** Ajuste de alquileres respecto del promedio del país (1 = promedio). */
  alquilerRelativo: number;
  /** Ajuste del poder adquisitivo respecto del promedio del país. */
  ingresoRelativo: number;
}

export interface DatosPais {
  id: PaisId;
  nombre: string;
  gentilicio: string;
  moneda: MonedaId;
  hemisferio: 'norte' | 'sur';
  poblacion: number;
  hogares: number;
  /** Empresas con empleados (pymes), y medianas y grandes. */
  pymes: number;
  empresasGrandes: number;
  /** Tipo de cambio inicial: unidades de moneda local por dólar. */
  tipoDeCambio: number;
  inflacionAnual: number;
  /** Inflación hacia la que tiende a volver la economía a largo plazo. */
  inflacionLargoPlazo: number;
  tasaBase: number;
  /** Diferencia de tasa que cobra un banco a una pyme sobre la tasa base. */
  spreadBancario: number;
  /** Volatilidad de la economía (1 = normal; más alto = crisis más frecuentes y fuertes). */
  volatilidad: number;
  /** Precios locales relativos a EE. UU., en dólares (servicios, comida, software, alquileres, obras y ropa). */
  nivelPrecios: { servicios: number; gastronomia: number; software: number; alquileres: number; obras: number; indumentaria: number; consumo: number; salud: number; turismo: number; educacion: number; logistica: number; medios: number };
  /** Cuánto más caro (en dólares) sale un bien importado por impuestos y fletes. */
  recargoImportados: number;
  impuestos: {
    iva: number; // 0 si no se modela (EE. UU.: impuesto a las ventas estatal no incluido)
    ganancias: number;
    cargasSociales: number; // sobre el sueldo bruto, las paga la empresa (incluye seguros y salud)
    personal: number; // tasa efectiva aproximada sobre el sueldo del fundador
    dividendos: number;
    gananciasCapital: number;
    /** Impuestos sobre lo que facturás (en Argentina: ingresos brutos y tasas municipales). */
    brutos: number;
  };
  aguinaldo: boolean; // sueldo anual complementario (medio sueldo en junio y en diciembre)
  /** Indemnización por despido: meses de sueldo por año trabajado (mínimo 1 mes si corresponde). */
  indemnizacionMesesPorAnio: number;
  preavisoMeses: number;
  sueldos: Record<PuestoId, number>;
  /** Costo de vida mensual de una persona de clase media (moneda local). */
  costoDeVida: number;
  /** Tasa anual de un préstamo personal. */
  tasaPersonal: number;
  sociedades: DatosSociedad[];
  ciudades: DatosCiudad[];
  /** Frecuencia de comidas en restaurantes de servicio completo, por persona por semana. */
  salidasRestaurantePorSemana: number;
  /** Prendas que compra una persona por año, relativo a EE. UU. (la ropa cara y los sueldos bajos hacen comprar menos). */
  comprasRopaRelativas: number;
  /** Cosmética y cuidado personal comprados por internet por persona, relativo a EE. UU. */
  comprasOnlineRelativas: number;
  /** Lo que cobran las tarjetas al comercio por cada venta (fracción del total cobrado). */
  comisionTarjetas: number;
  /** Lo que le cuesta al comercio vender en cuotas sin interés (fracción de lo vendido así). */
  costoCuotasSinInteres: number;
  /** Fracción de empresas que ya usan o están dispuestas a usar software en la nube. */
  adopcionNube: number;
  /** Fracción de la población con un celular inteligente (apps de consumo). */
  adopcionCelular: number;
  /** De los celulares, la parte que son iPhone (el resto, Android). */
  cuotaIphone: number;
  /** Parte de los hogares con alarma monitoreada. */
  penetracionAlarmas: number;
  /** Parte de los abonos del mes que no se cobran (débitos rechazados, clientes que dejan de pagar). */
  moraAbonos: number;
  /** Riesgos del país que mueven la probabilidad de algunos eventos (1 = normal). */
  riesgos: { juicios: number; inseguridad: number; burocracia: number };
  /** Cambio de moneda: cuando el dólar llega a este valor, se le sacan `ceros` ceros a la moneda. */
  cambioDeMoneda?: { umbralTipoDeCambio: number; ceros: number };
}

export interface DatosSociedad {
  id: string;
  nombre: string;
  descripcion: string;
  costoAlta: number; // en moneda local
  semanasAlta: number;
  costoMensual: number; // contador, libros, presentaciones
  /** Si los fondos de inversión grandes la aceptan (importa en la Fase 2). */
  aptaFondos: boolean;
  responsabilidadLimitada: boolean;
}

export interface DatosTrasfondo {
  id: string;
  nombre: string;
  descripcion: string;
  edad: number;
  /** Ahorros y deudas en dólares (se convierten al país con el nivel de precios). */
  ahorrosUSD: number;
  deudaUSD: number;
  habilidades: Record<Habilidad, number>;
  conocimiento: Record<FamiliaId, number>;
  contactos: { inversores: number; proveedores: number; talento: number };
  reputacion: number;
  /** Cuánta plata podrían poner tus amigos y familia, en dólares. */
  amigosFamiliaUSD: number;
  /** Factor de estilo de vida sobre el costo de vida típico. */
  estiloDeVida: number;
  ventaja: string;
  desventaja: string;
}

export interface DatosCanal {
  id: string;
  nombre: string;
  descripcion: string;
  /** Costo de llegar a un interesado (contacto, visita, lead) con poco gasto, en dólares de EE. UU. */
  costoPorContactoUSD: number;
  /** Fracción del mercado disponible por semana a la que este canal puede llegar como máximo. */
  techo: number;
  /** Semanas hasta que el canal rinde del todo. */
  demora: number;
  /** Cuánto suma a que te conozcan (0..1 por cada contacto relativo al mercado). */
  construyeMarca: number;
  /** Qué tipo de nivel de precios aplica al costo en otros países. */
  nivelPrecio: 'servicios' | 'software' | 'gastronomia';
}

export interface DatosCargo {
  id: string;
  nombre: string;
  puesto: PuestoId;
  habilidad: Habilidad;
  descripcion: string;
  /** Qué hace en este rubro, en una línea. */
  efecto: string;
}

export interface DatosArea {
  id: string;
  nombre: string;
  puesto: PuestoId;
  descripcion: string;
  /** Rotación anual base (fracción de la gente que se va por año). */
  rotacionAnual: number;
  /** Semanas promedio para cubrir una vacante. */
  semanasContratar: number;
  /** Semanas de experiencia para llegar al 63% de la curva de aprendizaje. */
  semanasAprendizaje: number;
  /** Productividad de alguien recién llegado (0..1). */
  productividadInicial: number;
  /** Escasez del perfil: más alto = más difícil contratar. */
  escasez: number;
}

export interface DatosRubroBase {
  id: RubroId;
  familia: FamiliaId;
  nombre: string;
  nicho: string;
  descripcion: string;
  modelos: { id: string; nombre: string; descripcion: string }[];
  clientes: { id: string; nombre: string; descripcion: string }[];
  /** Sensibilidad al precio por segmento (elasticidad). */
  elasticidad: Record<Segmento, number>;
  /** Peso de cada segmento en el mercado. */
  pesoSegmento: Record<Segmento, number>;
  /** Sensibilidades: economía, tasas, tipo de cambio, modas (0..1). */
  sensibilidad: { economia: number; tasas: number; tipoDeCambio: number; modas: number };
  canales: DatosCanal[];
  cargos: DatosCargo[];
  areas: DatosArea[];
  valuacion: { metodo: string; descripcion: string };
  escala: string[];
  /** Nombres inventados de competidores. */
  nombresCompetidores: string[];
  /** Los inversores lo miran por sus ingresos recurrentes (ARR) y lo valúan como startup. */
  recurrente?: boolean;
}

// ---------- Datos propios de cada familia ----------

export interface DatosFuncion {
  id: string;
  nombre: string;
  descripcion: string;
  /** Semanas-ingeniero para construirla. */
  esfuerzo: number;
  valorPyme: number;
  valorGrande: number;
  /** Las grandes empresas la exigen para comprar. */
  exigidaPorGrandes?: boolean;
  /** Efecto especial además del valor. */
  efecto?: 'cobranzas' | 'expansion' | 'segundoProducto' | 'masServidores' | 'menosSoporte' | 'menosHoras' | 'web';
  requiere?: string[];
}

export interface DatosRubroSoftware extends DatosRubroBase {
  funciones: DatosFuncion[];
  /** Fracción de las pymes con software en la nube que necesita este nicho. */
  fraccionNicho: number;
  /** Fracción de los clientes potenciales que busca o cambia de sistema cada año. */
  enMercadoAnual: number;
  /** Precio de referencia del plan profesional por empresa, por mes (dólares de EE. UU.). */
  precioPyme: Record<Segmento, number>;
  /** Precio de referencia por usuario por mes. */
  precioUsuario: Record<Segmento, number>;
  /** Precio de lista por usuario por mes para grandes cuentas. */
  precioEmpresa: Record<Segmento, number>;
  usuariosPorPyme: number;
  usuariosGrande: [number, number];
  churnPyme: number; // mensual
  churnGrande: number; // mensual
  expansionGrande: number; // mensual
  conversionBase: number; // de prueba a pago, con producto y precio promedio
  costoServidorUnidadUSD: number; // por unidad de uso por mes, a demanda
  descuentoReservada: number;
  comisionCobro: number;
  certificacion: { costoUSD: number; semanas: number; renovacionUSD: number };
  oportunidadesPorVendedorMes: number;
  /** Fracción de las empresas grandes del nicho que revisa o cambia de sistema cada año. */
  enMercadoAnualGrandes: number;
  /** De las que están buscando, la parte que como mucho llega a hablar con vos (el resto ya tiene proveedor elegido). */
  alcanceMaximoGrandes: number;
  /** Años durante los que una cuenta grande sigue sumando usuarios (después se estabiliza). */
  aniosExpansionGrande: number;
  cicloVentaSemanas: [number, number];
  cierreBase: number;
  clientesPorAgente: { pyme: number; grande: number };
  calidadCompetidores: [number, number];
}

/** Una función de una app de consumo: cuánto la valora la gente y qué cambia. */
export interface DatosFuncionApp {
  id: string;
  nombre: string;
  descripcion: string;
  /** Semanas-ingeniero para construirla. */
  esfuerzo: number;
  /** Cuánto suma a la calidad que percibe la gente (0..100 entre todas). */
  valor: number;
  /** Efecto especial: más recomendaciones, llega a Android, retiene más, más servidores. */
  efecto?: 'social' | 'android' | 'retencion' | 'masServidores' | 'compras';
  requiere?: string[];
}

/** S3 — App de consumo: instalaciones → prueba → pago, y la tienda se queda una parte. */
export interface DatosRubroApp extends DatosRubroBase {
  funciones: DatosFuncionApp[];
  /** Parte de la gente con celular a la que le interesa el nicho. */
  fraccionNicho: number;
  /** Parte de los interesados que prueba una app nueva del nicho cada año. */
  enMercadoAnual: number;
  /** Precio de referencia de la suscripción mensual (dólares de EE. UU.). */
  precioMensual: Record<Segmento, number>;
  /** La tienda se queda con una parte: menos si facturás poco por año. */
  comisionTienda: { chica: number; grande: number; umbralAnualUSD: number };
  /** Semanas que tarda la tienda en pagarte. */
  semanasCobroTienda: number;
  /** De cada 100 instalaciones, cuántas empiezan la prueba gratis (paywall al entrar). */
  tasaPrueba: number;
  /** De cada 100 pruebas, cuántas pasan a pagar (con producto y precio promedio). */
  conversionPrueba: number;
  /** Sin prueba (pagás para usarla): de cada 100 instalaciones, cuántas pagan. */
  conversionDirecta: number;
  /** Versión gratis: parte de los usuarios gratis activos que pasa a pagar cada mes. */
  conversionGratisMensual: number;
  /** Bajas mensuales de suscriptores mensuales (con producto promedio). */
  churnMensual: number;
  /** Parte de los suscriptores anuales que renueva al año. */
  renovacionAnual: number;
  /** Parte de los usuarios gratis que deja de usar la app cada mes. */
  bajaGratisMensual: number;
  /** Ingreso por publicidad por usuario gratis activo por mes (dólares). */
  publicidadUSD: number;
  /** Servidores: costo por usuario activo por mes (dólares). */
  servidorUsuarioUSD: number;
  /** Instalaciones por mes del año (1 = normal; enero alto por los propósitos de año nuevo). */
  estacionalidad: number[];
  /** Costo de los anuncios por mes del año (diciembre caro). */
  estacionalidadAnuncios: number[];
  /** Calificación en la tienda de una app tan buena como la mejor de la categoría (1 a 5). */
  calificacionBase: number;
  /** Mantener la app al día (versiones nuevas de iPhone y Android, celulares nuevos, errores): base, cuánto suma cada función y un programador cada tantos usuarios activos. */
  actualizacion: { base: number; porFuncion: number; usuariosPorProgramador: number };
  /** El plan anual cuesta lo mismo que estos meses del plan mensual. */
  mesesPlanAnual: number;
  /** Compras dentro de la app: gasto por usuario activo por mes (dólares). */
  comprasUSD: number;
  /** Suscriptores que atiende una persona de atención (consultas y reseñas). */
  suscriptoresPorAgente: number;
  calidadCompetidores: [number, number];
}

/** S1 — Software con licencia: se vende una vez, se instala con un proyecto y se cobra mantenimiento cada año. */
export interface DatosRubroLicencias extends DatosRubroBase {
  funciones: DatosFuncion[];
  /** Parte de las pymes del país que son clientes posibles (concesionarias). */
  fraccionNicho: number;
  /** Grandes cuentas posibles (grupos con muchas sucursales), sobre las empresas grandes del país. */
  fraccionGrandes: number;
  /** Parte de los clientes posibles que cambia de sistema cada año. */
  enMercadoAnual: number;
  /** Cuánto se achica el mercado por año (la nube deja vieja la licencia). */
  caidaMercadoAnual: number;
  /** Precio de lista de la licencia por puesto (dólares de EE. UU.). */
  precioPuesto: Record<Segmento, number>;
  /** Puestos por cliente: pyme y grande. */
  puestos: { pyme: [number, number]; grande: [number, number] };
  /** Mantenimiento anual típico, como parte del precio de la licencia. */
  mantenimientoTipico: number;
  /** Parte de la licencia que se queda un revendedor. */
  comisionRevendedor: number;
  /** Parte de los compradores de cada semana que te acercan los revendedores. */
  alcanceRevendedores: number;
  /** Horas de implementación por puesto (con producto promedio). */
  horasPorPuesto: number;
  /** Tarifa de referencia por hora de implementación (dólares). */
  tarifaHoraUSD: Record<Segmento, number>;
  /** Horas que rinde un consultor por semana. */
  horasConsultorSemana: number;
  /** Probabilidad base de que un proyecto se pase de horas, y cuánto se pasa en promedio. */
  riesgoPasarse: number;
  excesoPromedio: number;
  /** Oportunidades que genera un vendedor por mes (con marca promedio). */
  oportunidadesPorVendedorMes: number;
  /** Semanas que tarda una concesionaria chica en decidir (los grupos grandes, el doble). */
  cicloVentaSemanas: [number, number];
  /** Con qué parte de la primera versión hecha ya se puede mostrar una demo y empezar a vender. */
  fraccionDemo: number;
  /** Mantener el sistema al día (impuestos, normas, versiones nuevas): una base fija más un programador cada tantos clientes. */
  actualizacion: { base: number; clientesPorProgramador: number };
  cierreBase: number;
  /** Bajas anuales de mantenimiento con producto y servicio promedio. */
  bajaMantenimientoAnual: number;
  /** Semanas de cobro de las facturas (los clientes pagan a 60–90 días). */
  semanasCobro: { pyme: number; grande: number };
  /** Ventas por mes del año (cierre de año fiscal alto). */
  estacionalidad: number[];
  clientesPorAgente: number;
  calidadCompetidores: [number, number];
}

export interface DatosRubroHogar extends DatosRubroBase {
  /** Costo de un equipo split típico, en dólares, antes de recargos de importación. */
  costoEquipoUSD: number;
  costoMaterialesUSD: number;
  /** Mano de obra de referencia por instalación (dólares de EE. UU.). */
  manoDeObra: Record<Segmento, number>;
  margenEquipo: Record<Segmento, number>;
  visitaUSD: number;
  serviceUSD: number;
  abonoAnualUSD: number;
  garantiaUSD: number;
  /** Técnico-días que lleva cada tipo de trabajo. */
  dias: { instalacion: number; service: number; urgencia: number; mantenimiento: number; presupuesto: number; calefaccion: number };
  /** Reposición de equipos por año, sobre hogares con aire. */
  reemplazoAnual: number;
  adopcionNuevos: number;
  servicesPorHogarAnio: number;
  urgenciaFraccion: number;
  calefaccionPorHogarAnio: number;
  aceptacionContrato: number;
  bajaContratosAnual: number;
  costoCamionetaUSD: number;
  alquilerCamionetaUSD: number;
  viaticoCamionetaTecnicoUSD: number;
  alquilerTallerUSD: number;
  semanasHabilitacion: number;
  semanasPedidoEquipos: number;
  capacitacionCalefaccionUSD: number;
  calidadCompetidores: [number, number];
}

/** Alarmas y monitoreo (H2): cartera de abonados con abono mensual. */
export interface DatosRubroAlarmas extends DatosRubroBase {
  /** Costo del equipo (panel, sensores, sirena y comunicador), en dólares, antes de recargos de importación. */
  kitUSD: { hogar: number; comercio: number; camaras: number };
  /** Precios de referencia del mercado (dólares de EE. UU.; en otros países siguen el nivel de servicios). */
  referencia: { instalacionHogar: number; instalacionComercio: number; abonoHogar: number; abonoComercio: number; camaras: number; guardia: number };
  /** Ajuste de los precios de referencia por segmento. */
  ajusteSegmento: Record<Segmento, number>;
  /** Instalador-días que lleva cada trabajo. */
  dias: { hogar: number; comercio: number; camaras: number; service: number };
  /** Visitas técnicas por cuenta por año (baterías, sensores, reparaciones). */
  servicesPorCuentaAnio: number;
  /** Parte de los que ya tienen alarma que cambia de empresa o se muda y contrata de nuevo, por año. */
  cambioAnual: number;
  /** Parte de los que no tienen alarma que contrata por primera vez, por año (con inseguridad normal). */
  adopcionAnual: number;
  /** Comercios con alarma monitoreada (parte del total). */
  penetracionComercios: number;
  /** Bajas mensuales de base (incluye mudanzas y cierres de comercios). */
  bajaMensual: { hogar: number; comercio: number };
  /** Qué parte de las bajas se evita mientras dura la permanencia mínima. */
  efectoPermanencia: number;
  /** Visitas por semana de un vendedor puerta a puerta y la parte que compra con precio y reseñas promedio. */
  visitasPorVendedor: number;
  conversionVisita: number;
  /** Comisión que se lleva el vendedor por cada venta (dólares de referencia). */
  comisionVentaUSD: number;
  /** Visita de cotización a los que llaman, como fracción de la comisión de una venta puerta a puerta. */
  comisionCotizacion: number;
  /** Parte máxima de las cuentas con alarma de una ciudad que puede tener una sola empresa. */
  cuotaMaxima: number;
  /** Central tercerizada: un mínimo por mes y un costo por cuenta por mes (dólares). */
  centralTercerizada: { minimoUSD: number; porCuentaUSD: number };
  /** Central propia: inversión, semanas de obra y habilitación, gastos fijos por mes y cuentas que vigila un operador. */
  centralPropia: { inversionUSD: number; semanas: number; fijoMensualUSD: number; cuentasPorOperador: number; minimoOperadores: number };
  /** Costo por mes de un móvil de respuesta con guardias (24 horas, tercerizado). */
  movilUSD: number;
  /** Costo por mes de guardar las grabaciones de las cámaras, por cuenta. */
  nubeCamarasUSD: number;
  alquilerOficinaUSD: number;
  semanasHabilitacion: number;
  /** Venta de parte de la cartera a una empresa grande: múltiplo del abono mensual que paga y mínimo de abonados. */
  ventaCartera: { multiplo: number; minimoAbonados: number };
  calidadCompetidores: [number, number];
}

/** Un combo o producto de la comida rápida. */
export interface DatosProductoRapido {
  id: string;
  nombre: string;
  tipo: 'combo' | 'suelto';
  costoUSD: number;
  precioUSD: number;
  /** Cuánto se elige frente a los demás a precios de referencia. */
  popularidad: number;
}

export interface DatosFormatoRapido {
  id: string;
  nombre: string;
  descripcion: string;
  obraUSD: number;
  alquilerUSD: number;
  /** Pedidos por hora que puede despachar el autoservicio para autos (0 si no tiene). */
  autoservicio: number;
  /** Solo delivery: sin salón ni mostrador. */
  soloDelivery: boolean;
}

/** Comida rápida (G2): mostrador, combos, hora pico, delivery y franquicias. */
export interface DatosRubroRapida extends DatosRubroBase {
  productos: DatosProductoRapido[];
  formatos: DatosFormatoRapido[];
  ubicaciones: DatosUbicacion[];
  ajusteSegmento: Record<Segmento, { precio: number; costo: number; obra: number }>;
  /** Agrandar el combo: precio extra y costo extra de referencia (dólares). */
  agrandado: { precioUSD: number; costoUSD: number; tasa: number };
  semanasObra: number;
  /** Habitantes alcanzables desde un local y comidas rápidas por persona por semana. */
  poblacionZona: number;
  comidasPorPersonaSemana: number;
  /** Parte de la comida rápida que es hamburguesa (el resto: pizza, pollo, sándwiches...). */
  fraccionNicho: number;
  /** Parte de las comidas del día que caen en las dos horas pico de almuerzo y de cena. */
  fraccionPico: { almuerzo: number; cena: number };
  horasAbierto: number;
  /** Pedidos por hora que despacha una persona en la línea (cocina y mostrador juntos). */
  pedidosPorPersonaHora: number;
  /** Personas mínimas por turno para abrir un local. */
  minimoPorTurno: number;
  deliveryPorPersonaSemana: number;
  comisionApps: number;
  serviciosMensualesUSD: number;
  /** Franquicias: escribir el manual, derecho de entrada, regalías, fondo de publicidad y cuántos locales controla un supervisor. */
  franquicia: { manualUSD: number; semanasManual: number; derechoUSD: number; regalias: number; fondoPublicidad: number; localesPorSupervisor: number; interesadosAnio: number };
  calidadCompetidores: [number, number];
}

// ---------- Comercio físico (familia 4) ----------

/** Dónde está un local de comercio: cuánta gente pasa o vive cerca, cuánto cuesta y cuánta competencia hay. */
export interface DatosUbicacionComercio {
  id: string;
  nombre: string;
  descripcion: string;
  /** Gente que pasa o que vive cerca, relativa a la ubicación típica (1). */
  trafico: number;
  alquiler: number;
  /** Parte de las ventas que se lleva el dueño del local (shoppings). */
  alquilerPorcentaje: number;
  competencia: number;
  /** Horas por día que está abierto (los shoppings abren más). */
  horas?: number;
}

/** Una categoría de la góndola del supermercado. */
export interface DatosCategoriaSuper {
  id: string;
  nombre: string;
  descripcion: string;
  /** Parte de lo que compra un hogar en el súper que es de esta categoría. */
  participacion: number;
  /** Margen bruto con el precio de referencia del mercado. */
  margen: number;
  /** Mermas (vencimientos, roturas) como parte del costo de lo que se vende, sin contar robos. */
  merma: number;
  /** Parte (a costo) de lo que se vende que se pierde por robos si no hay seguridad. */
  robo: number;
  /** Días de stock que hay que tener en la góndola y el depósito. */
  diasStock: number;
  /** Cuánto mira la gente el precio de esta categoría para decidir dónde comprar (los "productos gancho"). */
  pesoImagen: number;
}

export interface DatosFormatoSuper {
  id: string;
  nombre: string;
  descripcion: string;
  m2: number;
  /** Cajas que entran en el local. */
  cajas: number;
  obraUSD: number;
  alquilerUSD: number;
  /** Hogares que tiene cerca y qué parte de sus compras puede hacer acá como máximo (el resto lo compra en otro lado). */
  hogaresZona: number;
  techo: number;
  /** Compra promedio por visita, en dólares. */
  ticketUSD: number;
  /** Luz (heladeras y frío), limpieza y mantenimiento por mes. */
  serviciosUSD: number;
  /** Personas mínimas en frescos y en administración. */
  minimoFrescos: number;
  administracion: number;
  semanasObra: number;
}

/** Supermercado (C1): góndola por categoría, mermas, cajas en la hora pico y capital de trabajo a favor. */
export interface DatosRubroSuper extends DatosRubroBase {
  categorias: DatosCategoriaSuper[];
  formatos: DatosFormatoSuper[];
  ubicaciones: DatosUbicacionComercio[];
  ajusteSegmento: Record<Segmento, { precio: number; obra: number; alcance: number; calidad: number }>;
  /** Lo que gasta un hogar por semana en el súper (comida, bebidas, limpieza), en dólares de EE. UU. */
  gastoHogarSemanaUSD: number;
  /** Compras por hora que pasa una caja y parte de las compras de la semana que caen en la hora más cargada. */
  comprasPorCajaHora: number;
  fraccionHoraPico: number;
  /** Ventas por semana que repone una persona y ventas de frescos que atiende una persona (dólares). */
  ventasPorRepositorUSD: number;
  ventasFrescosPorPersonaUSD: number;
  /** Cuánto cuesta (más) pagarle a los proveedores a 45 o a 60 días. */
  /** Lo que cobra el proveedor por los días de más (sobre 30): la tasa del país más este margen anual. */
  recargoPlazo: { margenAnual: number };
  seguridad: { camarasUSD: number; camarasMensualUSD: number; guardiaMensualUSD: number };
  puntos: { costoVentas: number; mensualUSD: number };
  marcasPropias: { desarrolloUSD: number; semanas: number; parte: number; ahorroCosto: number; descuento: number };
  centroDistribucion: { obraUSD: number; alquilerUSD: number; semanas: number; ahorroCosto: number; personas: number; personasPorLocal: number };
  calidadCompetidores: [number, number];
}

/** Una línea de prendas de la tienda de ropa. */
export interface DatosLineaRopa {
  costoUSD: number;
  precioUSD: number;
}

/** Tienda de ropa (C2): temporadas, colecciones compradas por adelantado, curva de talles y rebajas. */
export interface DatosRubroRopa extends DatosRubroBase {
  ubicaciones: DatosUbicacionComercio[];
  /** Por segmento: precio, costo y obra relativos; prendas por compra, conversión y clientes que atiende cada vendedor (lo barato es más autoservicio). */
  ajusteSegmento: Record<Segmento, { precio: number; costo: number; obra: number; prendas: number; conversion: number; atencion: number }>;
  m2: number;
  obraUSD: number;
  alquilerUSD: number;
  semanasObra: number;
  horasAbierto: number;
  /** Gente que pasa por la puerta por semana en una calle comercial de una ciudad de ~2 millones. */
  peatonesSemana: number;
  /** De los que pasan, cuántos entran; de los que entran, cuántos compran; y prendas por compra. */
  entradaBase: number;
  conversionBase: number;
  prendasPorTicket: number;
  /** Parte de las ventas que se cobra en cuotas sin interés (donde existen). */
  ventasEnCuotas: number;
  basicos: DatosLineaRopa;
  moda: DatosLineaRopa;
  /** Parte de lo que se vende que es moda (el resto, básicos que se venden todo el año). */
  fraccionModa: number;
  /** Cómo se compra: taller nacional, importado o mayorista (de urgencia), con su costo relativo y demora. */
  compra: {
    /** pagosSemanas: a cuántas semanas de que llega la colección se paga cada parte del resto (después de la seña). */
    taller: { costo: number; semanas: number; pagosSemanas: number[] };
    importado: { costo: number; semanas: number };
    mayorista: { costo: number; semanas: number; acierto: number };
    reposicion: { costo: number; semanas: number };
    sena: number;
  };
  /** Semanas de la temporada a precio lleno, de rebajas y de liquidación. */
  fases: { lleno: number; rebajas: number; liquidacion: number };
  /** Lo que se recupera de la moda que sobra al final de la temporada (se vende a un outlet). */
  recuperoOutlet: number;
  /** Parte de los clientes que encuentra su talle con la curva estándar y con la ajustada por datos de ventas. */
  curva: { estandar: number; datos: number; sistemaUSD: number; mensualUSD: number };
  vidrieraUSD: number;
  /** Visitantes por hora que atiende bien un vendedor. */
  visitantesPorVendedorHora: number;
  /** Clientes por hora que entran cómodos por cada m² (probadores, caja); más que eso, se van sin comprar. */
  clientesPorHoraM2: number;
  serviciosUSD: number;
  calidadCompetidores: [number, number];
}

/** Un producto de la marca propia online: fórmula, costo, precio y cada cuánto se vuelve a comprar. */
export interface DatosProductoOnline {
  id: string;
  nombre: string;
  descripcion: string;
  /** Costo por unidad en un laboratorio del país (segmento intermedio). */
  costoUSD: number;
  /** Precio de referencia de las marcas parecidas (segmento intermedio). */
  precioUSD: number;
  /** Cuánta gente lo busca, frente a la crema (1). */
  atractivo: number;
  /** Semanas que dura: cada cuánto se vuelve a comprar (0 si no se repite, como un regalo). */
  duraSemanas: number;
  /** Parte de lo vendido que se devuelve con la política normal. */
  devolucion: number;
  /** Desarrollar la fórmula, registrarla y fotografiarla. */
  desarrolloUSD: number;
  semanasDesarrollo: number;
  /** Se vende mucho más en una época del año. */
  estacional?: 'verano' | 'regalo';
}

/** Marca propia online (E2): anuncios que se encarecen, laboratorio con adelanto, envíos, devoluciones y recompra. */
export interface DatosRubroOnline extends DatosRubroBase {
  productos: DatosProductoOnline[];
  /** Con qué productos se puede arrancar (ya desarrollados al fundar). */
  arranques: { id: string; nombre: string; descripcion: string; productos: string[]; primerLote: number }[];
  /** Por segmento: precio, costo y calidad relativos; cuánto más compran por impulso y cuántos productos llevan por pedido. */
  ajusteSegmento: Record<Segmento, { precio: number; costo: number; calidad: number; conversion: number; items: number }>;
  /** Parte de la población que compra cosmética natural por internet, y parte de ellos que está mirando en una semana común. */
  fraccionNicho: number;
  enMercadoSemanal: number;
  /** De cada 100 visitas a la tienda, cuántas compran (con precio, producto y envío como los del resto). */
  conversionBase: number;
  /** Productos por pedido con un solo producto en el catálogo, cuánto suma cada producto más y el tope. */
  itemsPorPedido: { base: number; porProducto: number; maximo: number };
  /** Laboratorio que fabrica: costo relativo, semanas de demora, adelanto, mínimo por producto y plazo para pagar el resto. */
  laboratorio: Record<'local' | 'exterior', { costo: number; semanas: number; adelanto: number; minimo: number; plazoSemanas: number }>;
  logistica: {
    /** Lo que cobra el correo por un paquete chico. */
    envioUSD: number;
    /** Caja, relleno, etiqueta. */
    empaqueUSD: number;
    /** Depósito tercerizado: armado de cada pedido y guarda de cada unidad por mes. */
    tercerizadaPedidoUSD: number;
    tercerizadaUnidadMesUSD: number;
    /** Depósito propio: materiales por pedido, alquiler, instalación y pedidos que arma una persona por semana. */
    propiaPedidoUSD: number;
    propiaAlquilerUSD: number;
    propiaInstalacionUSD: number;
    semanasInstalacion: number;
    pedidosPorPersonaSemana: number;
  };
  /** Quién paga el envío: cuánto cambia la conversión, los productos por pedido y la parte de los envíos que paga la empresa. */
  envio: Record<'cliente' | 'desde' | 'gratis', { conversion: number; items: number; pagaEmpresa: number }>;
  /** Política de devoluciones: cuánto cambia la conversión y cuánto más (o menos) se devuelve. */
  devoluciones: Record<'estricta' | 'normal' | 'generosa', { conversion: number; tasa: number }>;
  /** Parte de lo devuelto que se puede volver a vender (lo abierto se tira). */
  recuperoDevolucion: number;
  /** Probabilidad de volver a comprar cuando se termina el producto; parte de los clientes que se olvida de la marca por semana. */
  recompra: number;
  olvidoClientesSemanal: number;
  /** Emails y avisos de reposición: costo mensual y cuánto sube la recompra. */
  email: { baseUSD: number; porContactoUSD: number; recompra: number };
  /** Suscripción de reposición: parte de los clientes nuevos que se suscribe (más con más descuento) y bajas por mes. */
  suscripcion: { baseAdhesion: number; porDescuento: number; bajaMensual: number };
  /** Vender también en un marketplace: comisión, cargo por pedido (ellos envían), conversión y visitas que trae. */
  marketplace: { comision: number; cargoPedidoUSD: number; conversion: number; visitas: number; canibaliza: number };
  /** Comisión de la plataforma de pagos (además de la de la tarjeta). */
  pasarela: number;
  plataformaMensualUSD: number;
  /** Anuncios por mes que la previsión al fundar supone desde que llega el primer lote (sin anuncios, una marca nueva casi no vende). */
  publicidadArranqueUSD: number;
  /** Diseño de la tienda y fotos al arrancar. */
  tiendaUSD: number;
  /** Consultas de atención por pedido y las que contesta bien una persona por semana. */
  ticketsPorPedido: number;
  ticketsPorPersonaSemana: number;
  /** Plata de anuncios por mes que puede sostener una persona haciendo fotos y videos nuevos. */
  anunciosPorCreadorUSD: number;
  /** Fechas de ofertas (Black Friday, Hot Sale): semanas del año, cuánta más gente mira y cuánto más caros los anuncios. */
  ofertas: { semanasUS: number[]; semanasAR: number[]; audiencia: number; costoAnuncios: number };
  calidadCompetidores: [number, number];
}

// ---------- Industria (familia 4): electrodomésticos e indumentaria ----------

export type MateriaId = 'cobre' | 'aluminio' | 'acero' | 'algodon' | 'poliester';

/** Un producto de la fábrica: cuánto trabajo lleva, qué insumos usa y a cuánto se vende. */
export interface DatosProductoIndustria {
  id: string;
  nombre: string;
  /** Nombre corto para tablas y pedidos, en plural si es un sustantivo ("split 3000", "jeans"). */
  corto: string;
  descripcion: string;
  /** Minutos de trabajo por unidad en una línea manual, con gente con experiencia. */
  minutos: number;
  /** Insumo principal por unidad (el kit importado o la tela), en dólares de 2026. */
  insumoUSD: number;
  /** Otros materiales que se compran acá a medida que se usan (gas, caños, embalaje, avíos). */
  otrosUSD: number;
  /** Parte del costo del insumo principal que sigue el precio de cada materia prima. */
  materias: Partial<Record<MateriaId, number>>;
  /** Energía por unidad (kWh). */
  kwh: number;
  /** Precio de lista de la fábrica (segmento intermedio), en dólares de EE. UU. */
  precioUSD: number;
  /** Parte de la demanda del rubro que es de este producto. */
  peso: number;
  /** Parte de lo vendido que vuelve en garantía con control normal, y lo que cuesta cada arreglo. */
  falla: number;
  garantiaUSD: number;
  /** Ensayos y etiqueta de eficiencia (electrodomésticos) o moldes y muestras (ropa) antes de venderlo. */
  desarrollo: { semanas: number; costoUSD: number };
  /** Ropa de una temporada: se vende en la suya y lo que sobra al terminarla se liquida. */
  temporada?: 'frio' | 'calor';
  /** Pedidos de otras marcas: unidades mínima y máxima de un pedido. */
  pedido: { minimo: number; maximo: number };
}

export interface DatosLineaIndustria {
  nombre: string;
  descripcion: string;
  personasPorTurno: number;
  /** Minutos de trabajo útil por minuto de cada persona: las máquinas multiplican lo que hace la gente. */
  rinde: number;
  /** Máquinas e instalación (dólares de 2026, importadas). */
  maquinasUSD: number;
  /** Obra en el galpón (dólares de 2026, nivel de precios de obras). */
  obraUSD: number;
  semanasObra: number;
  /** Fallas respecto de una línea manual (1). */
  falla: number;
  /** Energía fija por mes (dólares de 2026). */
  energiaMesUSD: number;
}

export interface DatosArranqueIndustria {
  id: string;
  nombre: string;
  descripcion: string;
  linea: 'manual' | 'automatica';
  /** Galpón: metros, alquiler por mes (dólares de 2026) y cuántas líneas entran. */
  m2: number;
  alquilerUSD: number;
  maxLineas: number;
}

/** De dónde sale el insumo principal: importado, hecho acá o mitad y mitad. */
export interface DatosAbastecimiento {
  id: string;
  nombre: string;
  descripcion: string;
  /** Costo del insumo principal respecto del de referencia. */
  costo: number;
  /** Parte del insumo que se paga en dólares (con aranceles y al tipo de cambio del día). */
  importado: number;
  semanas: number;
  /** Parte que se paga al encargar; el resto, a tantas semanas de que llega. */
  adelanto: number;
  plazoSemanas: number;
  /** Compra mínima: semanas de producción de una línea a un turno. */
  minimoSemanas: number;
  /** Minutos de trabajo extra por unidad (piezas que se hacen acá) y máquinas que hacen falta. */
  minutosExtra: number;
  inversionUSD: number;
  semanasInstalacion: number;
  /** Cuánto más pesan las materias primas en el costo (los caños de cobre se compran acá). */
  materias: number;
}

/** A quién le vende la fábrica su propia marca: cadenas, distribuidores, directo. */
export interface DatosCanalIndustria {
  id: string;
  nombre: string;
  descripcion: string;
  /** Parte del mercado a la que llega. */
  alcance: number;
  /** Lo que descuentan de tu lista (bonificaciones, rappel); negativo si vendés más caro (directo). */
  descuento: number;
  /** Semanas que tardan en pagar. */
  plazoSemanas: number;
  /** Cuánto te ven los compradores por estar ahí (suma al conocimiento de la marca). */
  presencia: number;
  /** Semanas de negociación para entrar. */
  negociacion: number;
  /** Costos por unidad vendida por este canal (fletes, promotoras), en dólares de 2026. */
  costoUnidadUSD: number;
}

export interface DatosRubroIndustria extends DatosRubroBase {
  productos: DatosProductoIndustria[];
  /** Productos con los que se arranca, con marca propia y fabricando a pedido (los demás se desarrollan después). */
  productosIniciales: { stock: string[]; pedido: string[] };
  arranques: DatosArranqueIndustria[];
  lineas: Record<'manual' | 'automatica', DatosLineaIndustria>;
  abastecimiento: DatosAbastecimiento[];
  /** Nivel de precios de lo que se compra acá (otros materiales e insumo nacional). */
  nivelLocal: 'consumo' | 'indumentaria';
  /** Cómo se forma el precio de las otras marcas: como un producto importado o con los precios locales. */
  precioComo: 'importado' | 'indumentaria';
  /** Precios del país respecto de EE. UU. (además del tipo de cambio). */
  precioPais: Record<PaisId, number>;
  /** Arancel a los insumos importados, respecto del recargo general a lo importado (Tierra del Fuego paga menos). */
  arancelInsumos: Record<PaisId, number>;
  /** Canales de la marca propia (modo stock). */
  canalesVenta: DatosCanalIndustria[];
  /** Con qué modelo se vende con marca propia (stock) y con cuál se fabrica a pedido. */
  modeloStock: string;
  /** Pedidos de otras marcas. */
  pedidos: {
    /** Pedidos que llegan por semana por cada persona de ventas (con reputación media). */
    porVendedorSemana: number;
    semanasEntrega: [number, number];
    /** El cliente manda el insumo principal (kits) y paga solo el trabajo; si no, la fábrica lo compra y lo cobra. */
    insumoDelCliente: boolean;
    /**
     * Lo que pagan las marcas por unidad: lo que le cuesta a una planta típica del país (el insumo si lo pone la
     * fábrica, gente, galpón, luz, mantenimiento y materiales chicos) más este margen. En la Argentina es mayor:
     * importar es caro y lento, y las marcas pagan más por fabricar en el país.
     */
    margenFason: Record<PaisId, number>;
    /** Tamaño de un pedido: semanas de producción de tus líneas a un turno. */
    semanasPedido: [number, number];
    /** Multa por semana de atraso (parte del valor del pedido) y semanas de atraso hasta que lo cancelan. */
    multaSemanal: number;
    cancelaTras: number;
    plazoSemanas: number;
    clientes: string[];
  };
  materias: { id: MateriaId; nombre: string; volatilidad: number }[];
  /** Mercado del país: unidades por año de todas las marcas (antes de repartir por segmento). */
  mercadoAnual: Record<PaisId, number>;
  /** Cómo se mueve la demanda en el año: con el calor, o en dos temporadas. */
  estacionalidad: 'verano' | 'temporadas';
  /** Por segmento: precio, insumo y trabajo relativos, y calidad. */
  ajusteSegmento: Record<Segmento, { precio: number; insumo: number; minutos: number; calidad: number }>;
  calidadCompetidores: [number, number];
  competidores: number;
  /** Control de calidad: personas por línea y turno, y cuánto cambian las fallas. */
  controlCalidad: Record<'basico' | 'normal' | 'estricto', { personasPorLinea: number; falla: number }>;
  /** Mantenimiento preventivo por línea y por mes (dólares), cuánto se gasta una línea por semana y turno, y arreglar una rotura. */
  mantenimiento: { preventivoMesUSD: number; desgasteSemanal: number; arregloUSD: number };
  /** Recargo del turno noche sobre el sueldo, y lo que rinde de menos. */
  turnoNoche: { recargo: number; rinde: number };
  energiaKwhUSD: Record<PaisId, number>;
  /** Parte del costo que se recupera al liquidar lo que pasó de moda. */
  liquidacion: number;
  /** Prima por fijar el precio de las materias primas por 26 semanas. */
  primaCobertura: number;
  /** Seguro de la planta por mes, por línea (dólares). */
  seguroMesUSD: number;
  /** Personas de ventas con las que se arranca. */
  vendedoresIniciales: number;
}

// ---------- Biotecnología (medicamentos y dispositivos médicos) ----------

export type DisenoEnsayo = 'chico' | 'normal' | 'grande';

/** Una etapa del camino de un candidato: descubrimiento, preclínico, fases, aprobación. */
export interface DatosEtapaBiotec {
  id: string;
  nombre: string;
  /** Nombre corto para la columna del tablero. */
  corto: string;
  descripcion: string;
  /** Semanas con el diseño normal: [desarrollo más chico, más grande] (lo elige la escala de la indicación). */
  semanas: [number, number];
  /** Costo externo total (laboratorios contratados, centros, empresa que corre el ensayo, tasas), US$ de 2026. */
  costoUSD: [number, number];
  /** Probabilidad base de que salga bien (promedios de la industria). */
  exito: number;
  /** Gente propia que hace falta mientras dura: científicos (o ingenieros) y equipo clínico y regulatorio. */
  cientificos: number;
  clinica: number;
  /** Ensayo con pacientes: el diseño (chico, normal, grande) cambia costo, tiempo y claridad del resultado. */
  ensayo?: boolean;
  /** Solo para productos de alto riesgo (dispositivos que van adentro del cuerpo). */
  soloAltoRiesgo?: boolean;
  /** Es el trámite ante la agencia que aprueba (se pide país por país). */
  aprobacion?: boolean;
  textoExito: string;
  textoFracaso: string;
}

/** Medicamentos: una enfermedad. Dispositivos: un producto. Define el mercado y qué tan difícil es. */
export interface DatosIndicacion {
  id: string;
  nombre: string;
  descripcion: string;
  /** Medicamentos: 'rara' o 'masiva'. Dispositivos: 'moderado' (se aprueba por equivalencia) o 'alto' (ensayo clínico). */
  grupo: 'rara' | 'masiva' | 'moderado' | 'alto';
  /** Pacientes por año que lo podrían usar (medicamentos) u hospitales y clínicas que lo usarían (dispositivos), en EE. UU. */
  mercadoUS: number;
  /** 0 = el desarrollo más chico y barato del rango de cada etapa; 1 = el más grande (más pacientes en los ensayos). */
  escala: number;
  /** Multiplica la probabilidad de los ensayos: biología conocida (más) o enfermedad difícil (menos). */
  exitoMult: number;
  /** Parte del mercado que se puede llevar un producto que funciona bien (el resto queda para la competencia). */
  techo: number;
  /** Precio en EE. UU. (US$ de 2026): por año de tratamiento (medicamentos) o del equipamiento por hospital (dispositivos). */
  precioUSD: number;
  /** Costo de fabricarlo (tercerizado), como parte del precio. */
  costo: number;
  /** Dispositivos: precio del descartable por uso, su costo (parte del precio) y usos por semana en cada hospital. */
  descartableUSD?: number;
  costoDescartable?: number;
  usosSemana?: number;
  /** Visitadores médicos o vendedores clínicos que hacen falta para cubrir todo EE. UU. */
  vendedoresUS: number;
  /** Medicamento huérfano (enfermedad rara): exclusividad extra después de aprobado. */
  huerfana?: boolean;
}

export interface DatosArranqueBiotec {
  id: string;
  nombre: string;
  descripcion: string;
  equiposUSD: number;
  obraUSD: number;
  alquilerUSD: number;
  /** El alquiler es por puesto ocupado (en las incubadoras se paga cada mesada): alquilerUSD por cada uno. */
  porPuesto?: boolean;
  semanasObra: number;
  /** Científicos o ingenieros que entran. */
  maxCientificos: number;
  /** Con cuántos candidatos se arranca y cuántos científicos se buscan al fundar. */
  candidatos: number;
  cientificosIniciales: number;
}

export interface DatosRubroBiotec extends DatosRubroBase {
  /** Cómo se dice cada cosa: "candidato" o "producto", "científicos" o "ingenieros". */
  palabras: { candidato: string; candidatos: string; cientificos: string; vendedores: string; paciente: string };
  etapas: DatosEtapaBiotec[];
  indicaciones: DatosIndicacion[];
  arranques: DatosArranqueBiotec[];
  disenos: Record<DisenoEnsayo, { nombre: string; descripcion: string; costo: number; semanas: number; exito: number; claridad: number }>;
  /** Candidatos nuevos por año por cada científico libre (que no está en un candidato). */
  candidatosPorCientificoAnio: number;
  /** Lo que se ofrece por una licencia según la etapa: regalía y parte del valor bruto del candidato. */
  licencias: { regalia: Record<string, number>; parte: Record<string, number> };
  /** Mercado y precios de cada país respecto de EE. UU. */
  mercadoPais: Record<'AR' | 'US', number>;
  precioPais: Record<'AR' | 'US', number>;
  /** Pedir la aprobación en el otro país: agencia, semanas, costo y probabilidad (ya aprobado en uno). */
  agencias: Record<'AR' | 'US', { nombre: string; semanas: number; costoUSD: number; exito: number }>;
  patenteAnios: number;
  exclusividadHuerfana: number;
  /** Semanas que tarda la adopción en acercarse a su techo (constante de la curva). */
  rampaSemanas: number;
  /** Cuando vence la patente: parte de las ventas que queda y en cuántas semanas cae. */
  genericos: { queda: number; semanas: number };
  cobroSemanas: number;
  /** El primer candidato viene de tu universidad: regalía sobre ventas y parte de lo que cobres por licencias. */
  universidad: { regalia: number; parteLicencias: number };
  ajusteSegmento: Record<Segmento, { precio: number; techo: number }>;
  /** Lo que queda de cada peso vendido después de fabricar, vender y administrar (para valuar). */
  margenOperativo: number;
  /** Tasa a la que se traen a hoy las ganancias futuras (más alta donde hay más riesgo). */
  tasaDescuento: Record<'AR' | 'US', number>;
  /** Reactivos, animales de laboratorio y materiales por científico por mes (US$). */
  materialesMesUSD: number;
  /** Asesores que salen a buscar socio para un candidato (US$). */
  busquedaSocioUSD: number;
  /** Competidores (otras biotecnológicas) y su calidad. */
  competidores: number;
  calidadCompetidores: [number, number];
  /** Farmacéuticas o empresas grandes que pueden licenciar o comprar (inventadas). */
  socios: string[];
  /** Dispositivos en comodato: el descartable sale más caro y los hospitales se animan más rápido. */
  comodato?: { recargoDescartable: number; rapidez: number };
  /** Distribuidores: se quedan con parte del precio, pero cubren sin vendedores propios. */
  distribuidores?: { margen: number; cobertura: number };
}

// ---------- Consultoras y agencias (servicios profesionales) ----------

/** Los tres niveles de la pirámide: quien ejecuta, quien sabe y quien dirige (y vende). */
export type NivelServicio = 'junior' | 'senior' | 'gerente';
export type ClienteServicio = 'pyme' | 'grande' | 'gobierno' | 'exterior';
export type CobroServicio = 'hora' | 'fijo' | 'abono' | 'exito';

export interface DatosTipoProyecto {
  id: string;
  nombre: string;
  descripcion: string;
  cliente: ClienteServicio;
  /** Peso entre los pedidos que llegan. */
  peso: number;
  /** Horas totales del proyecto (o por mes, si es recurrente). */
  horas: [number, number];
  /** Semanas que dura (o meses de contrato, si es recurrente). */
  semanas: [number, number];
  /** Parte de las horas que hace cada nivel. */
  mezcla: Record<NivelServicio, number>;
  /** Una cuenta o un equipo dedicado: se cobra un abono por mes y se renueva (o no) al terminar el contrato. */
  recurrente?: boolean;
  /** Agencia: inversión en medios por mes, como múltiplo del abono (la agencia la compra y se la cobra al cliente). */
  medios?: number;
  /** Concurso: preparar la propuesta lleva mucho más trabajo (piezas de muestra) y compiten varias agencias. */
  concurso?: boolean;
  /** Especialidad a la que pertenece (si no dice, cualquiera). */
  especialidad?: string;
}

export interface DatosRubroServicios extends DatosRubroBase {
  tiposProyecto: DatosTipoProyecto[];
  /** Tarifa por hora de referencia (EE. UU., segmento intermedio). */
  tarifaHoraUSD: Record<NivelServicio, number>;
  /** Software a medida desde Argentina: lo que se cobra afuera, en dólares, por hora. */
  tarifaExportacionUSD?: Record<NivelServicio, number>;
  /** Parte de los pedidos que vienen del exterior cuando la empresa está en la Argentina (cobra en dólares). */
  fraccionExterior?: number;
  /** Cuánto se cobra según el posicionamiento (barato, intermedio, premium). */
  factorSegmento: Record<Segmento, number>;
  /** Cuánto se cobra en cada país además del nivel de precios de los servicios (en la Argentina la consultoría se paga menos). */
  nivelPais: Record<PaisId, number>;
  horasSemana: number;
  /** Parte de las horas que puede facturar cada nivel (el resto: capacitarse, vender, dirigir, vacaciones). */
  facturableMax: Record<NivelServicio, number>;
  /** Una hora de junior rinde esto de una de senior cuando hace trabajo de senior. */
  rindeJunior: number;
  cobros: { id: CobroServicio; nombre: string; descripcion: string }[];
  especialidades: { id: string; nombre: string; descripcion: string }[];
  /** Parte de los pedidos que son de tu especialidad (si te especializás, solo te llegan esos). */
  fraccionEspecialidad: number;
  /** Pedidos por mes que genera un socio que vende (con marca promedio). */
  pedidosPorSocioMes: number;
  /** Semanas que tarda el cliente en decidir. */
  cicloSemanas: [number, number];
  /** Horas de preparar la propuesta, como parte de las horas del proyecto (mínimo y máximo). */
  preparacion: { fraccion: number; minimo: number; maximo: number };
  cierreBase: number;
  riesgoPasarse: number;
  excesoPromedio: number;
  /** Semanas de cobro según quién paga. */
  semanasCobro: Record<ClienteServicio, number>;
  /** Pedidos por mes del año. */
  estacionalidad: number[];
  calidadCompetidores: [number, number];
  /** Probabilidad de que un cliente contento vuelva con otro proyecto en el año. */
  vuelveAnual: number;
  /** Bajas al renovar una cuenta o un equipo con un cliente promedio. */
  bajaRenovacion: number;
  /** Agencia: lo que se cobra sobre la inversión en medios. */
  comisionMedios?: number;
  /** Agencia: semanas en que se les paga a los medios. */
  semanasPagoMedios?: number;
  /** Bono por resultado (consultora): parte del honorario que se cobra solo si se logra el objetivo. */
  bonoExito?: number;
  /** Mercado del país en dólares por año (EE. UU.; en la Argentina se escala), para dar escala a los competidores. */
  mercadoUSD: number;
}

// ---------- Salud (centro médico y laboratorio) ----------

export type PagadorId = 'particular' | 'seguros' | 'estado' | 'terceros';
export type HorarioSalud = 'comercial' | 'extendido' | 'guardia';

/** Una consulta o un estudio: lo que se atiende, quién o qué lo hace y lo que se cobra. */
export interface DatosPrestacion {
  id: string;
  nombre: string;
  descripcion: string;
  /** Consulta (la hace un médico de una especialidad) o estudio (lo hace un equipo). */
  tipo: 'consulta' | 'estudio';
  especialidad?: string;
  equipo?: string;
  /** Minutos de médico o de equipo por prestación. */
  minutos: number;
  /** Precio de referencia para quien paga de su bolsillo (EE. UU., US$). */
  arancelUSD: number;
  /** Insumos o reactivos por prestación (US$). */
  costoUSD: number;
  /** Prestaciones por cada mil habitantes por año. */
  demanda: number;
  /** Cuánto sube en invierno (0,3 = 30% más en pleno invierno; la mitad menos en verano). */
  invierno: number;
  /** Estudios que piden tus propios médicos: por cada consulta de estas especialidades. */
  derivacion?: Record<string, number>;
  /** Cuánto se multiplica en una epidemia. */
  epidemia?: number;
  /** Solo con guardia abierta (urgencias). */
  guardia?: boolean;
}

export interface DatosEspecialidad {
  id: string;
  nombre: string;
  descripcion: string;
  /** Qué tan difícil es conseguir quien la haga (1 = promedio). */
  escasez: number;
}

export interface DatosEquipoSalud {
  id: string;
  nombre: string;
  descripcion: string;
  costoUSD: number;
  /** Obra para instalarlo (blindaje, refuerzos, aire). */
  obraUSD: number;
  semanasInstalar: number;
  /** Service, controles y calibración por mes (US$): fijos, se use mucho o poco. */
  mantenimientoMesUSD: number;
  vidaMeses: number;
  /** Horas por semana que puede trabajar como mucho (los analizadores corren casi todo el día). */
  horasMax?: number;
  /** El proveedor lo presta si le comprás los reactivos con este recargo. */
  comodato?: number;
}

export interface DatosPagador {
  id: PagadorId;
  nombre: Record<PaisId, string>;
  descripcion: Record<PaisId, string>;
  /** Parte de la población que se atiende con este pagador. */
  cobertura: Record<PaisId, number>;
  /** Arancel que paga, respecto del precio de referencia para particulares. */
  arancel: Record<PaisId, number>;
  semanasCobro: Record<PaisId, number>;
  /** Parte de lo facturado que te rechazan (débitos) con una administración promedio. */
  rechazo: number;
  /** Semanas para entrar en su cartilla. */
  semanasAlta: Record<PaisId, number>;
  /** Cuánto de la inflación pasa a los aranceles cada mes. */
  actualizacion: Record<PaisId, number>;
}

export interface DatosRubroSalud extends DatosRubroBase {
  prestaciones: DatosPrestacion[];
  especialidades: DatosEspecialidad[];
  equipos: DatosEquipoSalud[];
  pagadores: DatosPagador[];
  /** Equipos con los que se arranca (en comodato si se puede). */
  equiposIniciales: string[];
  /** Especialidades con las que se arranca y cuántos médicos en cada una. */
  medicosIniciales: Record<string, number>;
  /** Sede: consultorios (o boxes de extracción), obra, alquiler y habitantes que llegan. */
  sede: { nombre: string; consultorios: number; obraUSD: number; obraPorConsultorioUSD: number; alquilerMesUSD: number; alquilerPorConsultorioUSD: number; poblacion: number; semanasObra: number };
  /** Punto de extracción (laboratorio): un local chico que solo toma muestras. */
  punto?: { nombre: string; consultorios: number; obraUSD: number; alquilerMesUSD: number; poblacion: number; semanasObra: number };
  habilitacionSemanas: Record<PaisId, number>;
  /** Competidores que atienden en la zona de cada sede. */
  competidoresZona: number;
  calidadCompetidores: [number, number];
  /** Acreditación de calidad: lo que cuesta, cuánto tarda y lo que cuesta mantenerla. */
  acreditacion: { costoUSD: number; semanas: number; mantenimientoMesUSD: number };
  /** Pacientes que atiende por hora un enfermero o extraccionista. */
  pacientesHoraEnfermeria: number;
  /** Estudios que valida un bioquímico por semana (laboratorio). */
  validacionesBioquimico?: number;
  /** Estudios por paciente (laboratorio: un pedido trae varios). */
  estudiosPorPaciente: number;
  /** Prestaciones que factura un administrativo por semana sin errores. */
  facturasAdministrativo: number;
  /** Seguro de mala praxis por médico por mes (US$). */
  malaPraxisMesUSD: number;
  /** Insumos generales, limpieza, residuos patológicos y sistemas por consultorio por mes (US$). */
  gastosConsultorioMesUSD: number;
  /** Lo que cobra un laboratorio de afuera por hacerte un estudio que no podés hacer (parte del arancel particular). */
  derivarTerceros: number;
  mercadoUSD: number;
}

// ---------- Fintech y bancos ----------

/** Una franja de puntaje crediticio de quienes piden un préstamo. */
export interface DatosBandaPuntaje {
  /** Puntaje desde el que empieza la franja (300 a 850). */
  desde: number;
  /** Parte de los que piden que cae en esta franja. */
  parte: number;
  /** Probabilidad de que no pague en un año, con la economía normal (EE. UU.). */
  incumplimiento: number;
}

/** Un producto de crédito: préstamos personales, a empresas o a comercios. */
export interface DatosProductoCredito {
  id: string;
  nombre: string;
  descripcion: string;
  /** Monto promedio de cada préstamo (US$ de 2026). */
  montoUSD: number;
  /** Plazos que se pueden ofrecer, en meses. */
  plazos: number[];
  plazoInicial: number;
  /** Tasa anual de mercado: la tasa de referencia del país más esta diferencia. */
  spreadMercado: Record<PaisId, number>;
  /** Cuántas veces el riesgo de la tabla de puntajes (los comercios que pagan con sus ventas, menos). */
  riesgoRelativo: number;
  /** Cargo de otorgamiento (parte del préstamo que se cobra al darlo). */
  cargoOtorgamiento: number;
  /** Solicitudes por año cada mil adultos (o comercios) que te conocen. */
  solicitudesPorMil: number;
  /** Solicitudes que revisa un analista por semana (sin modelo automático). */
  solicitudesAnalista: number;
  /** Si es para tus comercios (pagos): se ofrece a los comercios que cobran con vos. */
  paraComercios?: boolean;
  /** Para empresas: necesita oficiales de cuentas que las visiten. */
  paraEmpresas?: boolean;
  /** Lo que ya está disponible al fundar. */
  inicial: boolean;
}

/** Cómo se fondea la cartera además del capital propio. */
export interface DatosFondeo {
  id: 'linea' | 'fideicomiso';
  nombre: string;
  descripcion: string;
  /** Hasta cuántas veces el patrimonio de la empresa presta este fondeo. */
  multiploPatrimonio: number;
  /** Tasa: la de referencia más esto. */
  spread: Record<PaisId, number>;
  /** Cartera mínima para conseguirlo (US$) y meses de historia. */
  carteraMinimaUSD: number;
  mesesHistoria: number;
  /** Mora a 90 días máxima que acepta. */
  moraMaxima: number;
  /** Costo de armarlo (US$). */
  costoUSD: number;
}

/** Licencia con la que trabajás: la de otro (socio) o la tuya. */
export interface DatosLicencia {
  id: 'socio' | 'propia' | 'banco';
  nombre: string;
  descripcion: string;
  /** Costo del trámite (abogados, auditorías, sistemas) en US$. */
  costoUSD: Record<PaisId, number>;
  semanas: Record<PaisId, number>;
  /** Capital mínimo que exige el regulador (US$). */
  capitalMinimoUSD: number;
  /** Lo que se queda el socio: parte de lo prestado o de lo cobrado, por año sobre los saldos. */
  comisionSocio: number;
  /** Cuánto más confían los clientes (depósitos, comercios grandes). */
  confianza: number;
}

/** Comercios que cobran con vos (pagos). */
export interface DatosSegmentoComercio {
  id: string;
  nombre: string;
  descripcion: string;
  /** Lo que cobra cada comercio por mes con tarjeta y QR (US$). */
  tpvMesUSD: number;
  /** Comercios de este tipo cada mil habitantes. */
  porMil: number;
  /** Cuánto le importa la comisión (elasticidad) y que la plata llegue rápido. */
  elasticidad: number;
  sensibilidadPlazo: number;
  /** Se ganan con vendedores en la calle (con terminal) o integrándose a su tienda online. */
  canal: 'calle' | 'online' | 'grandes';
  /** Se van por mes con una comisión de mercado. */
  bajaMensual: number;
}

export interface DatosRubroFintech extends DatosRubroBase {
  tipo: 'financiera' | 'pagos' | 'banco';
  productos: DatosProductoCredito[];
  bandas: DatosBandaPuntaje[];
  fondeos: DatosFondeo[];
  licencias: DatosLicencia[];
  /** Licencia con la que se arranca en cada país. */
  licenciaInicial: Record<PaisId, 'socio' | 'propia'>;
  /** Cuánto más riesgosos son los deudores del país que los de la tabla (EE. UU. = 1). */
  riesgoPais: Record<PaisId, number>;
  /** Pagos: comercios, lo que cobran las tarjetas, el procesador y lo que tarda en pagarte la red. */
  comercios?: DatosSegmentoComercio[];
  costoRed?: Record<PaisId, number>;
  /** Comisión de mercado al comercio para el plazo típico del país. */
  comisionMercado?: Record<PaisId, number>;
  /** Plazo típico en que acreditan los demás (semanas) y en que te paga la red. */
  plazoMercado?: Record<PaisId, number>;
  semanasRed?: Record<PaisId, number>;
  procesadorPorTransaccion?: number;
  /** Venta promedio con tarjeta (US$) para contar transacciones. */
  ticketUSD?: number;
  /** Terminal que se entrega a cada comercio nuevo de la calle (US$) y lo que se cobra por mes de alquiler. */
  terminalUSD?: number;
  alquilerTerminalUSD?: number;
  /** Fraude como parte de lo cobrado, sin prevención. */
  fraudeBase?: number;
  /** Saldo que dejan los usuarios en la billetera, como parte de lo que se cobra por mes. */
  saldoBilletera?: Record<PaisId, number>;
  /** Banco: clientes, saldo promedio de cada cuenta y lo que se paga a los ahorristas. */
  saldoCuentaUSD?: number;
  /** Parte de los depósitos que hay que dejar inmovilizada en el banco central (encaje). */
  encaje?: Record<PaisId, number>;
  /** Sucursal: lo que cuesta abrirla, su alquiler y la gente que atrae. */
  sucursal?: { obraUSD: number; alquilerMesUSD: number; semanasObra: number; clientesMes: number };
  /** Capital sobre activos que exige el regulador. */
  capitalExigido: Record<PaisId, number>;
  /** Sistema central (préstamos, cuentas o pagos) que se alquila: por mes y por cliente activo (US$). */
  plataformaMesUSD: number;
  plataformaPorClienteUSD: number;
  /** Lo que cuesta consultar el historial crediticio de cada solicitud (US$). */
  consultaBuroUSD: number;
  /** Clientes (deudores o comercios) que atiende por semana una persona de atención. */
  clientesPorAtencion: number;
  /** Cuentas en mora que maneja un gestor de cobranzas. */
  cuentasPorGestor: number;
  /** Volumen (US$ por mes) que sostiene cada desarrollador sin caídas (pagos) y clientes por desarrollador (préstamos y cuentas). */
  volumenPorDesarrollador: number;
  clientesPorDesarrollador: number;
  /** Banco: comisiones por cliente por mes (mantenimiento y lo que cobra la tarjeta de débito), US$. */
  comisionesClienteMesUSD?: number;
  /** Lo que se les paga a los usuarios por la plata que dejan en la billetera, como parte de la tasa de referencia. */
  remuneracionBilletera?: Record<PaisId, number>;
  /** Clientes por cada persona de cumplimiento (antilavado) que el regulador espera. */
  clientesPorCumplimiento: number;
  /** Inversión inicial: sistemas, programa antilavado, abogados (US$). */
  inversionInicialUSD: number;
  /** Puntaje y tasa con que se arranca. */
  puntajeInicial: number;
  mercadoUSD: number;
  calidadCompetidores: [number, number];
}

export interface DatosPlato {
  id: string;
  nombre: string;
  categoria: 'entrada' | 'principal' | 'postre' | 'bebida' | 'vino';
  costoUSD: number;
  precioUSD: number;
  popularidad: number;
}

export interface DatosNicho {
  id: string;
  nombre: string;
  descripcion: string;
  platos: DatosPlato[];
}

export interface DatosUbicacion {
  id: string;
  nombre: string;
  descripcion: string;
  trafico: number;
  alquiler: number;
  /** Parte de las ventas que se lleva el dueño del local (shoppings). */
  alquilerPorcentaje: number;
  almuerzo: number;
  cena: number;
  competencia: number;
}

export interface DatosRubroGastronomia extends DatosRubroBase {
  nichos: DatosNicho[];
  ubicaciones: DatosUbicacion[];
  /** Pedidos por persona por categoría. */
  consumo: Record<DatosPlato['categoria'], number>;
  /** Ajuste de precios y costos de la carta por segmento. */
  ajusteSegmento: Record<Segmento, { precio: number; costo: number; mesas: number; obra: number }>;
  obraUSD: number;
  semanasObra: number;
  alquilerUSD: number;
  /** Habitantes alcanzables desde un local. */
  poblacionZona: number;
  /** Parte de las salidas a comer que van a este tipo de cocina. */
  fraccionNicho: number;
  rotacion: { almuerzo: number; cena: number };
  cubiertosPorCocinero: number;
  cubiertosPorMozo: number;
  deliveryPorPersonaSemana: number;
  comisionApps: number;
  remodelacionUSD: number;
  cocinaCentralUSD: number;
  serviciosMensualesUSD: number;
  calidadCompetidores: [number, number];
}

// ---------- Eventos ----------

export type TipoPrecioDato = 'servicios' | 'gastronomia' | 'software' | 'alquileres' | 'obras' | 'salud' | 'turismo' | 'educacion' | 'logistica' | 'medios';

/** Un monto del evento: dólares de referencia convertidos al país, o una parte de las ventas del mes. */
export interface DatoMonto {
  usd?: number;
  precio?: TipoPrecioDato;
  /** Fracción de las ventas del último mes (se usa el mayor entre esto y `usd`). */
  ventasMes?: number;
  /** Se multiplica por esta variable (por ejemplo, la cantidad de empleados). */
  por?: string;
  /** Variación al azar (0.3 = ±30%). */
  variacion?: number;
}

export type EfectoEvento =
  | { tipo: 'gasto'; monto: string; cuenta?: 'otrosGastos' | 'gastosGenerales' | 'indemnizaciones' | 'costoVentas' | 'marketing' | 'investigacion'; plazoSemanas?: number; concepto: string }
  | { tipo: 'ingreso'; monto: string; concepto: string }
  | { tipo: 'moral'; valor: number; area?: string }
  | { tipo: 'conocimiento'; valor: number }
  | { tipo: 'reputacion'; valor: number }
  | { tipo: 'relacionAmigos'; valor: number }
  | { tipo: 'familia'; efecto: string; valor: number }
  | { tipo: 'perderEjecutivo' }
  | { tipo: 'aumentoEjecutivo'; fraccion: number }
  | { tipo: 'incobrable'; fraccion: number }
  | { tipo: 'pagoFundador'; monto: string; concepto: string }
  | { tipo: 'azar'; probabilidad: number | string; si: EfectoEvento[]; no: EfectoEvento[]; textoSi: string; textoNo: string }
  | { tipo: 'texto'; texto: string };

export interface OpcionEventoDatos {
  id: string;
  texto: string;
  /** Qué implica (costos, riesgos). Puede usar {monto} y otros datos. */
  detalle: string;
  efectos: EfectoEvento[];
}

/**
 * Probabilidad semanal: (base + Σ peso × variable) × Π variables de `multiplica`.
 * Las variables las aporta el motor (empresa, mundo) y cada familia.
 */
export interface ProbabilidadEvento {
  base: number;
  suma?: { variable: string; peso: number }[];
  multiplica?: string[];
}

export interface DatosEvento {
  id: string;
  /** A qué empresas aplica: todas o una familia. */
  ambito: 'empresa' | FamiliaId;
  /** Si se indica, solo para estos rubros de la familia. */
  rubros?: RubroId[];
  titulo: string;
  texto: string;
  probabilidad: ProbabilidadEvento;
  /** Condiciones para que pueda pasar (variable entre min y max). */
  condiciones?: { variable: string; min?: number; max?: number }[];
  /** Semanas mínimas entre una vez y la siguiente en la misma empresa. */
  enfriamiento: number;
  /** Necesita un ejecutivo (de un cargo, si se indica) para protagonizarlo. */
  requiereEjecutivo?: boolean | string;
  montos?: Record<string, DatoMonto>;
  /** Si no hay opciones, los efectos se aplican apenas pasa. */
  efectos?: EfectoEvento[];
  opciones?: OpcionEventoDatos[];
  /** Opción que se aplica si no respondés a tiempo. */
  porDefecto?: string;
  /** Semanas para responder. */
  plazo?: number;
  urgente?: boolean;
  tipoNoticia?: 'empresa' | 'mercado' | 'alerta' | 'equipo' | 'competencia';
}

export interface DatosLogro {
  id: string;
  nombre: string;
  descripcion: string;
  /** Variable que se mira (de la empresa, del fundador o de la familia) y el mínimo a alcanzar. */
  variable: string;
  min: number;
  /** Si está, el logro es solo de estos rubros (por ejemplo, "cien clientes" no significa lo mismo en una app). */
  rubros?: RubroId[];
}

export interface EntradaGlosario {
  id: string;
  termino: string;
  definicion: string;
  ejemplo?: string;
}

// ---------- Financiamiento (Fase 2) ----------

/** Etapas de una ronda. Software: de pre-seed a Serie D. Negocios tradicionales: ángeles, privada y crecimiento. */
export type EtapaRonda = 'preseed' | 'seed' | 'serieA' | 'serieB' | 'serieC' | 'serieD' | 'angeles' | 'privada' | 'crecimiento';

export type Instrumento = 'safe' | 'nota' | 'acciones';

export type TipoInversor = 'angel' | 'redAngeles' | 'aceleradora' | 'semilla' | 'capitalRiesgo' | 'crecimiento' | 'familyOffice' | 'privateEquity' | 'deudaVenture' | 'crowdfunding';

export interface PersonalidadInversor {
  /** Cuánto espera antes de presionar si los números no llegan (0 apurado .. 1 paciente). */
  paciencia: number;
  /** Cuánto ayuda con contactos, contrataciones y clientes (0 nada .. 1 mucho). */
  ayuda: number;
  /** Qué tan duro negocia (0 blando .. 1 durísimo). */
  dureza: number;
  /** Cuánto control pide: asientos, vetos, preferencias (0 poco .. 1 mucho). */
  control: number;
}

export interface DatosInversor {
  id: string;
  nombre: string;
  tipo: TipoInversor;
  /** Dónde está (de dónde son sus contactos). */
  sede: PaisId;
  /** Países donde invierte. */
  paises: PaisId[];
  /** Familias de rubros que le interesan. */
  familias: FamiliaId[];
  /** Rubros de esas familias que no le interesan. */
  excluyeRubros?: RubroId[];
  etapas: EtapaRonda[];
  /** Cheque típico como líder (dólares de 2026). */
  chequeUSD: [number, number];
  /** 1 chico · 2 mediano · 3 de los mejores (solo con recomendación o números excelentes). */
  nivel: 1 | 2 | 3;
  personalidad: PersonalidadInversor;
  /** Pide una sociedad apta para fondos (SA, C-Corp) o, si es de EE. UU. e invierte afuera, una sociedad en Delaware. */
  pideSociedadApta: boolean;
  descripcion: string;
}

export interface DatosEtapa {
  id: EtapaRonda;
  nombre: string;
  /** Para qué familias tiene sentido esta etapa. */
  familias: FamiliaId[];
  orden: number;
  /** Monto típico (dólares de 2026, EE. UU.). */
  montoUSD: [number, number];
  /** Parte de la empresa que se cede, típica. */
  fraccion: [number, number];
  instrumentos: Instrumento[];
  queMiran: string;
  /** Mínimos para que la ronda sea creíble (dólares de EE. UU.; en otros países se ajustan). */
  minimos: {
    productoLanzado?: boolean;
    arrUSD?: number;
    crecimiento?: number;
    ventasUSD?: number;
    ebitdaUSD?: number;
    margenEbitda?: number;
  };
  /** Términos típicos que propone el líder. */
  terminos: {
    preferencia: number;
    participativa: boolean;
    asientos: number;
    independiente: boolean;
    vetos: boolean;
    vestingFundador: boolean;
    pool: number;
  };
  /** Semanas de due diligence. */
  semanasDiligencia: number;
  /** Abogados, auditoría y viajes, en dólares. */
  gastosUSD: number;
  /**
   * Software: cuánto pesan tus números (múltiplo de los ingresos recurrentes) frente a la valuación
   * típica de la etapa (0 = solo la etapa, 1 = solo los números). Las rondas tardías se valúan por números.
   */
  pesoNumeros?: number;
  /** Software: cuánta plata quemada por cada dólar nuevo de ingresos recurrentes se tolera en esta etapa. */
  quemaTolerada?: number;
  /**
   * Biotecnología: qué tan avanzado tiene que estar tu mejor candidato (0 = descubriendo, 1 = en el
   * mercado; es la etapa en curso sobre el total de etapas) y cuánto suele valer el pipeline en esta etapa.
   */
  biotec?: { madurez: number; pipelineUSD: number; queMiran: string };
}

export type TipoPrograma = 'aceleradora' | 'subsidio' | 'concurso';

export interface DatosPrograma {
  id: string;
  nombre: string;
  tipo: TipoPrograma;
  pais: PaisId;
  familias: FamiliaId[];
  descripcion: string;
  /** Plata que da, en dólares de 2026. */
  montoUSD: number;
  /** Parte de la empresa que pide (0 si no pide acciones). */
  fraccion: number;
  /** Semanas desde que te postulás hasta la respuesta. */
  semanasRespuesta: number;
  /** Semanas que dura el programa (aceleradora) o hasta que llega la plata (subsidio). */
  semanasPrograma: number;
  /** Puntaje mínimo esperado (0..1) para entrar: más alto = más difícil. */
  exigencia: number;
  /** Lo que te da además de la plata. */
  beneficios: string;
  /** Cada cuántas semanas abre la convocatoria. */
  convocatoriaCadaSemanas: number;
  /** Horas de trámites e informes: costo administrativo en dólares. */
  costoTramiteUSD: number;
}

// ---------- Familia 9 · Marketplaces y plataformas ----------

/** Un lugar donde la plataforma junta oferta y demanda: una categoría (compraventa) o una ciudad (delivery). */
export interface DatosNodoPlataforma {
  id: string;
  nombre: string;
  descripcion: string;
  /** Compra promedio (US$). */
  ticketUSD: number;
  /** Comisión que cobran los demás en esta categoría (al vendedor o al restaurante). */
  comisionMercado: number;
  /** Compradores posibles por cada mil adultos, y vendedores posibles por cada mil adultos. */
  compradoresPorMil: number;
  vendedoresPorMil: number;
  /** Compras por mes de un comprador activo. */
  frecuenciaMes: number;
  /** Fraude como parte de lo vendido, sin protección. */
  fraude: number;
  /** Vendedores que hacen falta (como parte de los posibles) para que casi todo lo que se busca aparezca. */
  ofertaNecesaria: number;
  /** Se abre al fundar. */
  inicial?: boolean;
}

export interface DatosServicioPlataforma {
  id: 'publicidad' | 'pagos' | 'suscripcion' | 'envios';
  nombre: string;
  descripcion: string;
  /** Lo que cuesta armarlo (US$) y cuánto tarda (semanas), y lo que cuesta por mes después. */
  costoUSD: number;
  semanas: number;
  mensualUSD: number;
  /** Vendedores mínimos para que tenga sentido (publicidad). */
  ofertaMinima?: number;
}

export interface DatosRubroPlataforma extends DatosRubroBase {
  tipo: 'compraventa' | 'delivery';
  /** Compraventa: categorías. Delivery: un modelo de ciudad (se copia para cada ciudad del país). */
  nodos: DatosNodoPlataforma[];
  /** Ajuste de compradores y vendedores posibles por país (la Argentina compra menos online). */
  penetracion: Record<PaisId, number>;
  /** Lo que cobra el que procesa los pagos, como parte de lo vendido. */
  costoCobro: Record<PaisId, number>;
  /** Semanas hasta que se le paga al vendedor o al restaurante. */
  plazoPago: number;
  /** Delivery: lo que cobran los demás por el envío, lo que se paga por pedido a un repartidor y cuántos pedidos hace uno por semana. */
  envioMercadoUSD?: number;
  pagoRepartidorUSD?: number;
  pedidosPorRepartidor?: number;
  /** Repartidores dispuestos a trabajar por cada mil adultos de la ciudad. */
  repartidoresPorMil?: number;
  /** Elasticidad de los compradores al precio (envío y cupones) y de los vendedores a la comisión. */
  elasticidadComprador: number;
  elasticidadVendedor: number;
  servicios: DatosServicioPlataforma[];
  /** Abrir una categoría o una ciudad: equipo local, lanzamiento y semanas. */
  aperturaUSD: number;
  semanasApertura: number;
  /** Firmar a un vendedor o una cadena grande en exclusiva (US$) y cuánta oferta suma (como parte de la necesaria). */
  exclusivaUSD: number;
  exclusivaOferta: number;
  /** Protección al comprador: costo mensual por nivel (US$) y cuánto baja el fraude cada nivel. */
  proteccionMesUSD: number;
  /** Sistema: plataforma en la nube por mes y por cada mil pedidos (US$). */
  plataformaMesUSD: number;
  servidoresPorMilPedidosUSD: number;
  /** Pedidos por semana que sostiene cada desarrollador sin caídas. */
  pedidosPorDesarrollador: number;
  /** Usuarios activos que atiende una persona de atención; publicaciones que revisa un moderador por semana. */
  usuariosPorAtencion: number;
  vendedoresPorModerador: number;
  /** Vendedores o restaurantes que firma un comercial por semana. */
  ofertaPorComercial: number;
  inversionInicialUSD: number;
  mercadoUSD: number;
  calidadCompetidores: [number, number];
}

// ---------- Familia 8 · Hardware y electrónica ----------

/** Una línea de productos (notebooks, auriculares…): cada modelo que diseñás es de una línea. */
export interface DatosLineaHardware {
  id: string;
  nombre: string;
  /** En plural y en minúscula, para los textos ("notebooks"). */
  corto: string;
  descripcion: string;
  /** Precio al público de un modelo de prestaciones medias (US$, hoy). */
  precioUSD: number;
  /** Lo que cuestan sus componentes y el armado en Asia (US$ por unidad, hoy). */
  componentesUSD: number;
  /** Unidades que se venden por año en EE. UU., de todas las marcas. */
  mercadoAnualUS: number;
  /** Semanas-ingeniero para diseñar un modelo de prestaciones medias. */
  esfuerzoDiseno: number;
  /** Prototipos, moldes y herramientas de un modelo (US$). */
  desarrolloUSD: number;
  /** Semanas de ensayos y trámites de certificación (seguridad eléctrica, radio). */
  semanasCertificacion: number;
  certificacionUSD: number;
  /** Semanas hasta que un modelo vale la mitad que uno recién salido (la competencia lanza cosas nuevas). */
  vidaSemanas: number;
  /** Parte de las unidades que falla durante la garantía, y lo que cuesta arreglar o cambiar una (US$). */
  falla: number;
  reparacionUSD: number;
  /** Cuándo se vende más: vuelta a clases o fiestas de fin de año. */
  temporada: 'clases' | 'fiestas';
  /** Se puede armar en un taller propio con piezas compradas (una notebook, no). */
  armable?: boolean;
}

export interface DatosFabricaHardware {
  id: 'asia' | 'local' | 'propia';
  nombre: string;
  descripcion: string;
  /** Costo por unidad respecto de armarlo en Asia. */
  costo: number;
  /** Mínimo de unidades por orden. */
  minimo: number;
  /** Semanas desde la orden hasta tenerlo en el depósito (fabricación y flete). */
  semanas: number;
  /** Parte que se paga al encargar; el resto, al recibir (a plazo). */
  adelanto: number;
  plazoSemanas: number;
  /** Multiplica las fallas. */
  falla: number;
  /** Paga aranceles de importación sobre todo el aparato (si no, solo sobre parte de los componentes). */
  importado: boolean;
}

export interface DatosRubroHardware extends DatosRubroBase {
  tipo: 'computadoras' | 'electronica';
  lineas: DatosLineaHardware[];
  fabricas: DatosFabricaHardware[];
  /** Cuánto baja por mes el costo de los componentes (y con él, los precios del mercado). */
  caidaComponentesMes: number;
  /** Tamaño del mercado de cada país respecto de EE. UU. */
  escalaPais: Record<PaisId, number>;
  /**
   * Las marcas grandes que no se modelan una por una (en "marcas conocidas que compiten de igual a igual"):
   * cuanto más alto, más cuesta que te elijan.
   */
  pesoGigantes: number;
  /** Cadenas de electrónica: lo que se quedan, a cuántas semanas pagan, cuánto devuelven y qué piden para aceptarte. */
  cadenas: { margen: number; plazoSemanas: number; devoluciones: number; semanasAcuerdo: number; acuerdoUSD: number; conocimientoMinimo: number; calidadMinima: number; alcance: number };
  /** Computadoras: ventas a empresas, escuelas y gobierno (unidades por semana que consigue un comercial). */
  empresas?: { unidadesPorComercial: number; descuento: number; plazoSemanas: number; plazoGobiernoAR: number };
  /** Electrónica: funciones pagas en la app. */
  suscripcion?: { costoUSD: number; semanas: number; cuotaUSD: number; adopcion: number; bajaMensual: number; mensualUSD: number };
  /** Computadoras: garantía extendida (precio como parte del aparato, cuántos la toman, cuánto cuesta cumplirla). */
  garantiaExtendida?: { precio: number; toman: number; costo: number };
  /** Preventa (de lo que todavía no llegó): descuento y cuánta gente se anima a esperar. */
  preventa: { descuento: number; interes: number };
  /** Envío y empaque de una venta online (US$ por unidad) y lo que cobra la tarjeta. */
  envioUSD: number;
  comisionCobro: number;
  /** Armado propio: computadoras que arma un técnico por semana. */
  unidadesPorTecnico: number;
  /** Unidades por semana que controla un ingeniero de calidad; reclamos por semana que atiende una persona de soporte. */
  unidadesPorCalidad: number;
  reclamosPorSoporte: number;
  /** Oficina, depósito y herramientas por mes (US$), según el tamaño. */
  fijoMesUSD: number;
  inversionInicialUSD: number;
  mercadoUSD: number;
  calidadCompetidores: [number, number];
}

// ---------- Familia 11 · Inmobiliaria y construcción ----------

/** Lo que construye una desarrolladora: cada proyecto es de un tipo (económico, medio, premium, oficinas). */
export interface DatosProductoInmobiliario {
  id: string;
  nombre: string;
  /** En minúscula, para los textos ("departamentos económicos"). */
  corto: string;
  descripcion: string;
  /** Precio de venta de un m² terminado, en dólares de hoy, por país (en la Argentina se vende en dólares). */
  precioM2USD: Record<PaisId, number>;
  /** Costo de obra de un m² (materiales, mano de obra y la constructora), en dólares de hoy al cambio inicial. */
  costoM2USD: Record<PaisId, number>;
  /** m² de una unidad típica. */
  m2Unidad: number;
  /** Sensibilidad de las ventas al precio. */
  elasticidad: number;
  /** Unidades que vende por mes un proyecto típico, a precio de mercado y con la economía normal. */
  absorcionMes: number;
  /** Cuánto le pega la economía (las oficinas, más). */
  economia: number;
}

/** Un tipo de obra a la que se presenta una constructora. */
export interface DatosTipoObra {
  id: string;
  nombre: string;
  descripcion: string;
  cliente: 'privado' | 'empresa' | 'gobierno';
  /** Rango de m² de las obras de este tipo. */
  m2: [number, number];
  /** Costo real de un m² (materiales y jornales), en dólares de hoy al cambio inicial. */
  costoM2USD: Record<PaisId, number>;
  /** m² que hace por semana una cuadrilla con su capataz. */
  m2PorCuadrilla: number;
  /** Semanas de obra: base más una por cada tantos m². */
  semanasBase: number;
  m2PorSemanaPlazo: number;
  /** m² que hay que haber construido antes para que te dejen presentarte. */
  antecedentesM2: number;
  /** Margen con el que suelen ofertar los competidores. */
  margenRivales: number;
  /** Cuántas constructoras se presentan. */
  rivales: [number, number];
  /** Cuántas aparecen por mes en una ciudad grande. */
  porMes: number;
  /** Contrato con ajuste por inflación (redeterminación de precios) o a precio fijo. */
  ajuste: 'indice' | 'fijo';
}

export interface DatosRubroInmobiliaria extends DatosRubroBase {
  tipo: 'desarrolladora' | 'constructora';
  /** Desarrolladora: lo que se puede construir. */
  productos?: DatosProductoInmobiliario[];
  /** Constructora: las obras a las que se presenta. */
  tiposObra?: DatosTipoObra[];
  /** Semanas que tardan los permisos de obra, por país (mínimo y máximo). */
  permisosSemanas: Record<PaisId, [number, number]>;
  /** Obra de un proyecto propio: semanas base más una por cada tantos m². */
  obraSemanasBase: number;
  obraM2PorSemana: number;
  /** Lo que vale un terreno: parte del precio de venta de lo que se puede construir encima (incidencia). */
  incidenciaTerreno: [number, number];
  /** Rango de m² construibles de los terrenos que aparecen. */
  m2Terrenos: [number, number];
  /** Preventa: lo que se paga al firmar, lo que se paga en cuotas durante la obra (el resto, al entregar) y el descuento "en pozo". */
  preventa: { anticipo: number; cuotas: number; descuentoPozo: number };
  /** Lo que cobra una inmobiliaria por vender (sobre el precio) y cuánto más se vende con ellas. */
  inmobiliarias: { comision: number; alcance: number };
  /** Escritura e impuestos al comprar un terreno; permisos, planos y honorarios sobre el costo de obra. */
  gastosCompraTerreno: number;
  honorarios: number;
  /** Canje: parte de las unidades que se le dan al dueño del terreno en vez de pagarlo. */
  canje: number;
  /** Fideicomiso con inversores: hasta qué parte del costo ponen (el primero y con antecedentes) y lo que cobran por año sobre la inflación. */
  fideicomiso: { maximoPrimero: number; maximo: number; tasaReal: number };
  /** Préstamo de obra del banco: hasta qué parte del costo de obra y desde cuántos proyectos entregados. */
  prestamoObra: { maximo: number; antecedentes: number };
  /** Alquilar lo que no se vende: rendimiento por año sobre lo que vale, y expensas e impuestos. */
  alquiler: { rendimiento: Record<PaisId, number>; gastos: number };
  /** Constructora: certificados (retención y a cuántas semanas paga cada cliente), caución y multas. */
  constructora?: {
    retencion: number;
    /** Anticipo financiero que paga el cliente al firmar (se descuenta de cada certificado). */
    anticipo: Record<'privado' | 'empresa' | 'gobierno', number>;
    plazoSemanas: Record<'privado' | 'empresa' | 'gobierno', Record<PaisId, number>>;
    caucionAnual: number;
    /** La aseguradora da caución hasta tantas veces el patrimonio de la empresa (o un mínimo, en dólares). */
    caucionVeces: number;
    caucionMinimaUSD: number;
    multaSemanal: number;
    /** Obras que supervisa bien un jefe de obra a la vez (en m² equivalentes). */
    m2PorJefe: number;
    /** Ofertas que prepara un presupuestista a la vez y cuánto se equivoca sin ellos. */
    ofertasPorPresupuestista: number;
    errorPresupuesto: number;
  };
  /** Oficina, obrador y seguros por mes (US$). */
  fijoMesUSD: number;
  inversionInicialUSD: number;
  mercadoUSD: number;
  calidadCompetidores: [number, number];
}

// ---------- Familia 18 · Turismo y hotelería ----------

/** Un destino donde se puede abrir un hotel. */
export interface DatosDestinoHotel {
  id: string;
  nombre: string;
  pais: PaisId;
  /** Ciudad (para el clima y el país); puede ser un destino que no es una de las ciudades grandes. */
  ciudadId: string;
  tipo: 'ciudad' | 'playa' | 'montana' | 'parques';
  descripcion: string;
  /** Ocupación de los hoteles parecidos a la tarifa de referencia, de enero a diciembre. */
  ocupacion: number[];
  /** Tarifa promedio por noche de un hotel intermedio, en dólares de 2026. */
  tarifaUSD: number;
  /** Parte de los huéspedes que viaja por trabajo (miran poco el precio; solo días de semana). */
  negocios: number;
  /** Parte de huéspedes extranjeros (vienen más cuando la moneda del país está barata). */
  extranjeros: number;
  /** Alquiler y precio de los edificios respecto del promedio del país (1 = promedio). */
  inmueble: number;
  /** Hoteles parecidos en el destino. */
  competidores: number;
}

/** Un paquete que vende una agencia de viajes. */
export interface DatosPaqueteViaje {
  id: string;
  nombre: string;
  pais: PaisId;
  /** Nacional (se paga en moneda local) o al exterior (se paga en dólares). */
  tipo: 'nacional' | 'exterior';
  /** Para quién: cambia la sensibilidad al precio y la anticipación. */
  publico: 'familias' | 'jovenes' | 'lujo' | 'egresados';
  descripcion: string;
  /** Lo que cuestan el pasaje, el hotel y los traslados por pasajero (lo que se le paga a los proveedores), en dólares de 2026. */
  costoUSD: number;
  /** Margen sobre el costo que cobra una agencia típica. */
  margenTipico: number;
  /** Pasajeros por mes que se van a ese destino desde la ciudad con agencias chicas (de enero a diciembre). */
  pasajerosMes: number[];
  /** Semanas antes del viaje en que se compra. */
  anticipacion: number;
  /** Sensibilidad al precio. */
  elasticidad: number;
  /** Descuento del proveedor si comprás un cupo garantizado (y riesgo de que sobre). */
  descuentoCupo: number;
}

export interface DatosRubroTurismo extends DatosRubroBase {
  tipo: 'hotel' | 'agencia';
  /** Hotel. */
  destinos?: DatosDestinoHotel[];
  /** Por segmento: tarifa y costos respecto del intermedio, estrellas y calidad que esperan los huéspedes. */
  ajusteSegmento: Record<Segmento, { tarifa: number; costo: number; inversion: number; personal: number; estrellas: number }>;
  /** Amenities, lavandería y energía por noche ocupada (dólares de 2026, hotel intermedio). */
  costoNocheUSD: number;
  /** Luz, gas, internet, seguros y mantenimiento por habitación por mes. */
  fijoHabitacionMesUSD: number;
  /** Alquiler del edificio por habitación por mes (hotel intermedio, destino promedio). */
  alquilerHabitacionMesUSD: number;
  /** Precio de comprar el edificio por habitación. */
  compraHabitacionUSD: number;
  /** Amoblar y equipar una habitación (camas, baño, televisor, aire). */
  equipamientoHabitacionUSD: number;
  /** Renovar una habitación (cada 6 a 8 años). */
  renovacionHabitacionUSD: number;
  /** Habitaciones ocupadas por día que limpia una mucama; habitaciones por persona de mantenimiento; recepción mínima (24 h). */
  productividad: { mucama: number; mantenimiento: number; recepcionMinima: number; recepcionPorHabitaciones: number };
  /** Comisión de las agencias online por país. */
  comisionOTA: Record<PaisId, number>;
  /** Tarifa neta que pagan los mayoristas (descuento sobre la tarifa) y a cuántas semanas. */
  mayoristas: { descuento: number; plazoSemanas: number };
  /** Desayuno: costo por huésped y cuánto más están dispuestos a pagar. */
  desayuno: { costoUSD: number; valor: number };
  /** Restaurante y eventos: gasto por huésped, costo de la comida y lo fijo por mes. */
  restaurante: { gastoHuespedUSD: number; costo: number; fijoMesUSD: number };
  /** Semanas para abrir (adecuación y habilitación) por país. */
  semanasApertura: Record<PaisId, number>;
  /** Agencia. */
  paquetes?: DatosPaqueteViaje[];
  /** Pasajeros por mes que atiende un agente con experiencia (en EE. UU. venden más: más herramientas y viajes más simples). */
  pasajerosPorAgente?: Record<PaisId, number>;
  /** Local a la calle por mes y equipamiento inicial. */
  localMesUSD?: number;
  /** Ingresos por servicios a empresas (viajes corporativos): cargo por reserva. */
  cargoEmpresaUSD?: number;
  mercadoUSD: number;
  calidadCompetidores: [number, number];
}

// ---------- Educación (colegio y cursos online) ----------

export type NivelEscolar = 'inicial' | 'primaria' | 'secundaria';

export interface DatosGradoEscolar {
  nivel: NivelEscolar;
  nombre: string;
}

/** Una propuesta del colegio: cuesta docentes y equipos, y la valoran las familias. */
export interface DatosPropuestaColegio {
  id: string;
  nombre: string;
  descripcion: string;
  /** Docentes de más por división. */
  docentesExtra: number;
  /** Costo por alumno por mes (comedor, equipos) en dólares de 2026 (EE. UU.). */
  costoAlumnoMesUSD: number;
  /** Costo fijo por mes (campo de deportes, laboratorio) en dólares de 2026 (EE. UU.). */
  fijoMesUSD: number;
  /** Inversión para empezar (equipos, obra). */
  inversionUSD: number;
  /** Cuánto la valoran las familias: suma a la calidad que perciben. */
  atractivo: number;
  /** Cuánto más se puede cobrar de cuota (0,3 = 30% más) sin perder familias. */
  precioExtra: number;
}

/** Un tema de cursos online: cuánta gente lo busca, a qué precio y qué tan rápido envejece. */
export interface DatosTemaCurso {
  id: string;
  nombre: string;
  descripcion: string;
  /** Gente por semana que compra un curso del tema. Desde la Argentina, los cursos en español se venden en toda Latinoamérica. */
  demandaSemanal: Record<PaisId, number>;
  /** Precio de referencia de un curso (dólares de EE. UU. de 2026; en la Argentina, con el nivel de precios de servicios). */
  precioUSD: number;
  /** Crecimiento anual de la demanda (0,15 = 15% por año). */
  tendencia: number;
  /** Cuánto pierde un curso de calidad por año porque se desactualiza (0,3 = 30%). */
  vejez: number;
  /** Parte de los alumnos que lo termina, en un curso promedio. */
  finalizacionTipica: number;
  /** Lo que cuesta grabarlo (experto, guion, edición) y las semanas de trabajo del equipo de contenidos. */
  costoProduccionUSD: number;
  semanasProduccion: number;
  /** Lo valoran las empresas (para licencias). */
  empresas: number;
}

export interface DatosRubroEducacion extends DatosRubroBase {
  tipo: 'colegio' | 'online';
  /** Por segmento: precio y costos respecto del intermedio y la calidad que esperan las familias o los alumnos. */
  ajusteSegmento: Record<Segmento, { precio: number; costo: number; inversion: number; calidadEsperada: number }>;
  /** Colegio: grados por país (en orden), calendario y vacantes. */
  grados?: Record<PaisId, DatosGradoEscolar[]>;
  /** Mes (0 = enero) en que empiezan las clases, cuotas que se cobran y meses en que se inscribe. */
  calendario?: Record<PaisId, { inicioClases: number; cuotas: number; inscripcionDesde: number }>;
  /** Cuota mensual del colegio intermedio (dólares de EE. UU.; en la Argentina, con el nivel de precios de educación). */
  cuotaMesUSD?: number;
  /** Matrícula anual, en cuotas. */
  matriculaCuotas?: number;
  /** Alumnos por aula típicos por país y máximo que entra en un aula. */
  alumnosPorAula?: Record<PaisId, number>;
  maxAlumnosAula?: number;
  /** Docentes por división según el nivel (maestra de grado, especiales, profesores por hora). */
  docentesPorDivision?: Record<NivelEscolar, number>;
  /** Preceptores, secretaría y maestranza por división. */
  noDocentesPorDivision?: number;
  /** Chicos por grado en la zona que van a colegios privados (el mercado de cada grado). */
  ninosPorGrado?: Record<PaisId, number>;
  /** Edificio: alquiler, gastos fijos y adecuación por aula (dólares de 2026). */
  alquilerAulaMesUSD?: number;
  fijoAulaMesUSD?: number;
  adecuacionAulaUSD?: number;
  /** Útiles, fotocopias, seguros por alumno por mes. */
  materialAlumnoMesUSD?: number;
  /** Semanas de habilitación por país. */
  semanasHabilitacion?: Record<PaisId, number>;
  /** Aulas del primer edificio según el segmento. */
  aulasIniciales?: Record<Segmento, number>;
  propuestas?: DatosPropuestaColegio[];
  /** Cursos online. */
  temas?: DatosTemaCurso[];
  /** Hosting y video por alumno activo por mes (dólares). */
  plataformaAlumnoMesUSD?: number;
  /** Parte de lo que cobra un curso que se lleva el instructor (si no es propio). */
  repartoInstructor?: number;
  /** Suscripción mensual a todo el catálogo (dólares de EE. UU., nivel servicios). */
  suscripcionMesUSD?: number;
  /** Licencia por empleado por año para empresas. */
  licenciaAsientoAnioUSD?: number;
  /** Alumnos activos que atiende un tutor. */
  alumnosPorTutor?: number;
  mercadoUSD: number;
  calidadCompetidores: [number, number];
}

// ---------- Logística (cargas, paquetería y aerolínea) ----------

/** Un vehículo: camión, camioneta de reparto o avión. */
export interface DatosVehiculoLogistica {
  id: string;
  nombre: string;
  descripcion: string;
  /** Lo que lleva: toneladas (camión), paquetes por jornada (camioneta) o asientos (avión). */
  capacidad: number;
  /** Precio nuevo y usado (con su edad en años), en dólares: se pagan al dólar del día. */
  precioNuevoUSD: number;
  precioUsadoUSD: number;
  edadUsado: number;
  /** Leasing por mes de uno nuevo (dólares). En la aerolínea, el avión solo, sin tripulación. */
  leasingMesUSD: number;
  /** Aerolínea: alquiler por hora de vuelo con tripulación, mantenimiento y seguro (ACMI). */
  acmiHoraUSD?: number;
  /** Combustible: litros por km (camión, camioneta) o por hora de vuelo (avión). */
  consumo: number;
  /** Mantenimiento y cubiertas por km (o reservas de mantenimiento por hora de vuelo), en dólares, con el vehículo nuevo. */
  mantenimientoUSD: number;
  seguroMesUSD: number;
  /** Km por semana con un chofer (horas de manejo), jornadas por semana (camioneta) u horas de vuelo por semana. */
  usoSemanaMax: number;
  vidaUtilAnios: number;
  /** Gente por vehículo: choferes o tripulantes (y técnicos, en los aviones). */
  personal: number;
  tecnicos?: number;
}

/** Una ruta de cargas entre dos ciudades. */
export interface DatosRutaCarga {
  id: string;
  nombre: string;
  km: number;
  /** Viajes por semana que salen en la ruta y puede pelear una empresa chica (la ida). */
  cargasSemana: number;
  /** Cuánta carga hay para la vuelta (0,4 = 40% de los viajes vuelve cargado si cobrás lo del mercado). */
  vuelta: number;
  /** Peajes de ida y vuelta (dólares). */
  peajesUSD: number;
  /** Ruta del campo: picos en la cosecha. */
  agro: boolean;
  descripcion: string;
}

/** Una zona de reparto de paquetes. */
export interface DatosZonaReparto {
  id: string;
  nombre: string;
  descripcion: string;
  /** Paquetes por día de las tiendas online de la zona. */
  paquetesDia: number;
  /** Paradas por hora que hace un repartidor y km entre paradas. */
  paradasHora: number;
  kmParada: number;
  /** Cuánto más se cobra por entregar ahí (las zonas lejanas pagan más). */
  recargo: number;
}

/** Una ruta aérea. */
export interface DatosRutaAerea {
  id: string;
  nombre: string;
  km: number;
  /** Horas de vuelo por tramo (de calzas a calzas). */
  horas: number;
  /** Pasajeros por semana en cada sentido (todas las aerolíneas). */
  pasajerosSemana: number;
  /** Tarifa promedio por tramo (dólares). */
  tarifaUSD: number;
  /** Cuánta oferta tienen los rivales (1 = una aerolínea con buena frecuencia) y si ya hay una low cost. */
  rivales: number;
  lowCost: boolean;
  temporada: 'verano' | 'invierno' | 'pareja';
  /** Gente de negocios (0..1): paga más y quiere frecuencias. */
  negocios: number;
  /** Tasas de aeropuerto, navegación aérea y atención en tierra por salida, para un avión de 100 asientos (en dólares). */
  tasasSalidaUSD: number;
}

export interface DatosRubroLogistica extends DatosRubroBase {
  tipo: 'cargas' | 'paqueteria' | 'aerolinea';
  /** Por segmento: precio y costos respecto del intermedio y el servicio que esperan los clientes. */
  ajusteSegmento: Record<Segmento, { precio: number; costo: number; calidadEsperada: number }>;
  vehiculos: DatosVehiculoLogistica[];
  /** Combustible: litro en dólares por país (sigue al dólar), cuánto se mueve por semana y lo que cuesta fijarlo. */
  combustibleLitroUSD: Record<PaisId, number>;
  volatilidadCombustible: number;
  primaCobertura: number;
  /** Cargas. */
  rutasCarga?: Record<PaisId, DatosRutaCarga[]>;
  /** Tarifa del mercado por km con carga (dólares). */
  tarifaKmUSD?: Record<PaisId, number>;
  /** Paquetería. */
  zonas?: Record<PaisId, DatosZonaReparto[]>;
  /** Precio de referencia por paquete (entrega estándar) y recargo por entregar en el día. */
  precioPaqueteUSD?: Record<PaisId, number>;
  recargoMismoDia?: number;
  /** Repartidores por paquete (apps de reparto): lo que cobran por paquete. */
  flexPaqueteUSD?: Record<PaisId, number>;
  /** Centro de distribución: paquetes por día del primero según el segmento, alquiler por mes cada 1.000 paquetes, obra por cada 1.000 más. */
  centro?: { capacidadInicial: Record<Segmento, number>; alquilerMilMesUSD: number; ampliacionMilUSD: number; semanasAmpliacion: number; paquetesPorOperario: number };
  /** Aerolínea. */
  rutasAereas?: Record<PaisId, DatosRutaAerea[]>;
  /** Costos por pasajero: reservas, cobro con tarjeta, seguridad y atención (dólares). */
  costoPasajeroUSD?: Record<PaisId, number>;
  /** Certificado de explotación propio: costo y semanas de trámite. */
  certificado?: { costoUSD: Record<PaisId, number>; semanas: Record<PaisId, number> };
  /** Horas por mes que se pagan de cada avión alquilado con tripulación aunque no vuele. */
  acmiHorasMinimasMes?: number;
  mercadoUSD: number;
  calidadCompetidores: [number, number];
}

// ---------- Medios, entretenimiento y videojuegos (Fase 3, tanda C) ----------

/** Un género: de juegos o de películas y series. */
export interface DatosGeneroMedios {
  id: string;
  nombre: string;
  descripcion: string;
  /** Cuánta gente lo compra o lo mira respecto de un género promedio (1). */
  demanda: number;
  /** Cuántos títulos parecidos salen (0 casi ninguno, 1 muchísimos): baja la parte de cada uno. */
  saturacion: number;
  /** Crecimiento por año del género (se frena: como mucho se duplica). */
  tendencia: number;
  /** Cuánto se mueve la calidad final alrededor de lo esperado (más alto = más imprevisible). */
  azar: number;
  /** Videojuegos: el gratis con compras funciona (multijugador, casual). */
  gratisBueno?: boolean;
  /** Cine: cuánto lleva a la gente a las salas, cuánto les interesa a las plataformas y a los festivales. */
  taquilla?: number;
  plataformas?: number;
  prestigio?: number;
  /** Cine: presupuesto respecto del promedio del formato (el terror es barato, la acción cara). */
  costo?: number;
}

export interface DatosTamanoJuego {
  id: string;
  nombre: string;
  descripcion: string;
  /** Persona-semanas de desarrollo (programadores y artistas) que se planean. */
  trabajo: number;
  /** Lo que se paga afuera: música, arte tercerizado, voces, licencias, pruebas (dólares). */
  externoUSD: number;
  precioUSD: number;
  /** Copias que vende en el primer año un juego de calidad 60, en PC, de un género promedio y sin publicidad fuerte. */
  copiasBase: number;
}

export interface DatosPlataformaJuego {
  id: string;
  nombre: string;
  descripcion: string;
  /** Lo que se queda la tienda de cada venta. */
  comision: number;
  /** Cuánto vende respecto de PC. */
  ventas: number;
  /** Trabajo extra (adaptar controles, certificar) sobre el planeado. */
  trabajoExtra: number;
  /** Kits de desarrollo y certificación (dólares). */
  costoUSD: number;
  /** Precio respecto del de PC (en el celular se paga mucho menos). */
  precio: number;
}

export interface DatosFormatoAudiovisual {
  id: string;
  nombre: string;
  descripcion: string;
  /** Presupuesto de producción típico (dólares de EE. UU.). */
  presupuestoUSD: number;
  /** Persona-semanas de guion y desarrollo. */
  desarrollo: number;
  semanasRodaje: number;
  semanasPost: number;
  /** Lo que paga una plataforma por los derechos, en veces el presupuesto, para calidad 60. */
  derechos: number;
  /** Taquilla bruta total en EE. UU. con calidad 60 y un género promedio (dólares); 0 si no va a salas. */
  taquillaUSD: number;
  /** Parte del presupuesto que se puede vender por adelantado en otros países. */
  preventaMax: number;
}

export interface DatosLineaEditorial {
  id: string;
  nombre: string;
  descripcion: string;
  /** Cuánto tráfico atrae respecto de la equilibrada. */
  trafico: number;
  /** Lo que suma o resta a la calidad de lo que publicás. */
  calidad: number;
  /** Cuánto pagan los anunciantes respecto de lo normal (las marcas evitan lo escandaloso). */
  cpm: number;
  /** Notas por periodista respecto de la equilibrada. */
  notas: number;
  /** Riesgo de juicios por difamación (por semana, base). */
  riesgoJuicio: number;
}

export interface DatosMuroPago {
  id: string;
  nombre: string;
  descripcion: string;
  /** Lectores que se quedan respecto de sin muro. */
  audiencia: number;
  /** Parte de los lectores fieles que se suscribe por mes (con precio de referencia). */
  conversion: number;
  /** Páginas con publicidad respecto de sin muro. */
  publicidad: number;
}

export interface DatosRubroMedios extends DatosRubroBase {
  tipo: 'videojuegos' | 'cine' | 'noticias';
  ajusteSegmento: Record<Segmento, { precio: number; costo: number; calidadEsperada: number }>;
  generos?: DatosGeneroMedios[];
  // --- Videojuegos ---
  tamanos?: DatosTamanoJuego[];
  plataformas?: DatosPlataformaJuego[];
  /** Gratis con compras: jugadores por cada copia que se vendería pagando, ingreso y servidor por jugador activo por semana, retención semanal. */
  gratis?: { jugadoresPorCopia: number; ingresoJugadorSemanaUSD: number; servidorJugadorSemanaUSD: number; retencionSemanal: number };
  /** Editora: parte del presupuesto que adelanta, su parte de los ingresos hasta recuperar y después, y cuánto empuja el lanzamiento. */
  editora?: { adelanto: number; parteHastaRecuperar: number; parteDespues: number; empuje: number };
  /** Trabajo por encargo: lo que se cobra por semana por desarrollador (dólares, según el país) y cuántos pide el mercado como mucho. */
  encargoSemanaUSD?: Record<PaisId, number>;
  /** Noticias: pauta oficial por mes en dólares (fijo más una parte por lector); falta en los países donde casi no hay. */
  pautaOficialUSD?: Partial<Record<PaisId, { fijo: number; porLector: number }>>;
  encargoMaximo?: number;
  // --- Cine y series ---
  formatos?: DatosFormatoAudiovisual[];
  /** Incentivo fiscal: parte del gasto que devuelve el Estado y semanas que tarda en pagarlo después del rodaje. */
  incentivo?: Record<PaisId, { parte: number; semanas: number }>;
  /** Encargo de una plataforma: margen sobre el costo que te pagan. */
  margenEncargo?: number;
  /** Taquilla del país respecto de la de EE. UU. */
  mercadoPais?: Record<PaisId, number>;
  // --- Noticias ---
  /** Personas por mes que leen noticias online en el país (en el idioma del medio). */
  lectoresPais?: Record<PaisId, number>;
  /** Precio por mil páginas vistas de la publicidad automática (dólares de referencia: se ajustan al nivel de precios del país). */
  cpmUSD?: Record<PaisId, number>;
  /** Suscripción digital de referencia por mes (dólares de referencia, como el precio de la publicidad). */
  suscripcionMesUSD?: Record<PaisId, number>;
  lineas?: DatosLineaEditorial[];
  muros?: DatosMuroPago[];
  /** Notas por semana de un periodista con la línea equilibrada. */
  notasPorPeriodista?: number;
  mercadoUSD: number;
  calidadCompetidores: [number, number];
}

// ---------- Energía (Fase 3, tanda C) ----------

/** Petróleo y gas: precios, costos de cada pozo y lo que cuesta cada forma de crecer (todo en dólares). */
export interface DatosPetroleo {
  /** Precio de referencia del barril (dólares) y cuánto se paga en cada país respecto del internacional. */
  precioBarrilUSD: number;
  precioPais: Record<PaisId, number>;
  /** Gas que sale junto con cada barril (millones de BTU) y su precio (dólares por millón de BTU). */
  gasPorBarril: number;
  precioGasUSD: Record<PaisId, number>;
  /** Cuánto más vale el gas en invierno. */
  inviernoGas: number;
  /** Costo fijo de cada pozo en marcha por mes (luz del aparato de bombeo, químicos, recorrida). */
  costoPozoMesUSD: Record<PaisId, number>;
  /** Costo por barril (agua de purga, tratamiento, camiones a la refinería). */
  costoBarrilUSD: Record<PaisId, number>;
  /** Probabilidad por semana de que un pozo se pare (se rompe la bomba o las varillas). */
  fallaSemana: number;
  /** Reparar un pozo parado (equipo de pulling) y taparlo para siempre al abandonarlo. */
  reparacionUSD: Record<PaisId, number>;
  abandonoUSD: Record<PaisId, number>;
  /** Pozos que atiende un operario de campo. */
  pozosPorOperario: number;
  /** Los pozos con los que se arranca según el segmento: cuántos y cuántos barriles por día da cada uno. */
  arranque: Record<Segmento, { pozos: number; porPozo: number }>;
  /** Caída de la producción por año de un yacimiento maduro. */
  declinacionMaduro: number;
  /** Reservas de un yacimiento maduro: años de la producción de hoy. */
  reservasAnios: number;
  /** Lo que se paga por un yacimiento respecto de su valor presente al 10%. */
  multiploCompra: number;
  /** Estimular un pozo (fractura chica, limpieza, cambio de sistema de extracción). */
  estimulacion: { costoUSD: Record<PaisId, number>; exito: number; mejora: [number, number]; semanas: number };
  /** Pozo nuevo en un yacimiento que ya produce (convencional). */
  relleno: { costoUSD: Record<PaisId, number>; exito: number; porPozo: [number, number]; declinacion: number; reservasAnios: number; semanas: number };
  /** Pozo horizontal no convencional (Vaca Muerta, Permian), como socio del operador. */
  noConvencional: { costoUSD: Record<PaisId, number>; porPozo: [number, number]; declinacion: number; reservasAnios: number; semanas: number; costoBarrilUSD: Record<PaisId, number> };
  /** Pozo exploratorio como socio: costo total, chance de encontrar, barriles que se encuentran, desarrollo y venta del hallazgo por barril. */
  exploracion: { costoUSD: Record<PaisId, number>; exito: number; reservas: [number, number]; semanas: number; desarrolloBarrilUSD: number; ventaBarrilUSD: number };
}

/** Parques solares y baterías: desarrollo, construcción, producción y contratos. */
export interface DatosRenovable {
  /** Solar: parte de las horas del año a plena potencia (factor de capacidad), por país. */
  factorCapacidad: Record<PaisId, number>;
  /** Cuánto más produce en verano y menos en invierno (±). */
  estacionalidad: number;
  /** Paneles con seguimiento del sol: cuánto más cuestan y cuánto más producen. */
  seguimiento: { capex: number; produccion: number };
  /** Costo de construir: por MW (solar) o por MWh de almacenamiento (baterías); baterías también por MW de potencia. */
  capexUSD: Record<PaisId, number>;
  capexPotenciaUSD?: Record<PaisId, number>;
  /** Lo que se gasta afuera para desarrollar el proyecto (terreno, estudios, permisos, depósito de conexión), por MW. */
  desarrolloUSD: Record<PaisId, number>;
  /** Persona-semanas de desarrollo: base + por la raíz de los MW. */
  trabajo: { base: number; porRaizMW: number };
  /** Semanas de espera para que la red apruebe la conexión, y chances de que la apruebe. */
  conexionSemanas: Record<PaisId, [number, number]>;
  probConexion: Record<PaisId, number>;
  probAmbiental: number;
  /** Semanas de obra: base + por MW (con un máximo). */
  obraSemanas: { base: number; porMW: number; maximo: number };
  /** Operación y mantenimiento por MW por año. */
  omUSD: Record<PaisId, number>;
  /** Pérdida de capacidad por año (solar) o por ciclo diario por año (baterías). */
  degradacion: number;
  /** Contrato: por MWh (solar) o por MW por mes (baterías, para 4 horas); años. */
  contratoUSD: Record<PaisId, number>;
  aniosContrato: Record<PaisId, [number, number]>;
  /** Sin contrato: precio que se captura por MWh (solar) o diferencia de precio entre horas por MWh (baterías). */
  mercadoUSD: Record<PaisId, number>;
  /** Baterías sin contrato: pago por estar disponible (servicios a la red), por MW por mes. */
  disponibilidadUSD?: Record<PaisId, number>;
  /** Precio de un proyecto listo para construir, por MW, sin contrato (con contrato vale más). */
  ventaProyectoUSD: Record<PaisId, number>;
  /** Parte del costo que devuelve el Estado (crédito fiscal), por país. */
  subsidio: Record<PaisId, number>;
  /** Tamaños que se pueden desarrollar (MW). */
  tamanos: number[];
  /** Vida útil (años) para amortizar. */
  vidaAnios: number;
  /** Solar: techos para empresas (lo que se cobra por técnico por semana, parte que son equipos, cuántos pide el mercado). */
  instalacion?: { semanaUSD: Record<PaisId, number>; materiales: number; maximo: number };
  /** Baterías: energía que vuelve de la que se guarda. */
  eficiencia?: number;
  /** Técnicos de operación por MW. */
  mwPorTecnico: number;
}

export interface DatosRubroEnergia extends DatosRubroBase {
  tipo: 'petroleo' | 'solar' | 'baterias';
  /** Por segmento: precio que se obtiene (calidad del crudo), costo de comprar o construir y fallas. */
  ajusteSegmento: Record<Segmento, { precio: number; costo: number; fallas: number }>;
  /** Regalías e impuestos a la producción (parte de lo vendido). */
  regalias: Record<PaisId, number>;
  /** Semanas que tarda en cobrarse lo vendido. */
  plazoCobro: Record<PaisId, number>;
  /** Deuda de proyecto: parte del costo que presta el banco con contrato y sin él, años, tasa en dólares y cobertura que exige (veces la cuota). */
  deuda: { conContrato: number; sinContrato: Record<PaisId, number>; anios: number; tasaUSD: Record<PaisId, number>; cobertura: number };
  petroleo?: DatosPetroleo;
  renovable?: DatosRenovable;
  mercadoUSD: number;
  calidadCompetidores: [number, number];
}

// ---------------- Bolsa (Fase 4) ----------------

export type SectorBolsaId = 'tecnologia' | 'consumo' | 'industria' | 'salud' | 'finanzas' | 'energia' | 'inmobiliario' | 'servicios' | 'transporte' | 'medios';

export interface DatosSectorBolsa {
  id: SectorBolsaId;
  nombre: string;
  descripcion: string;
  /** Familias de rubros del juego que cotizan en este sector. */
  familias: FamiliaId[];
  /** Cuántas veces su ganancia anual se paga normalmente por una empresa del sector (precio sobre ganancia). */
  multiploGanancia: number;
  /** Para las que todavía no ganan plata: cuántas veces sus ventas anuales. */
  multiploVentas: number;
  /** Crecimiento anual de largo plazo de las ventas (sin inflación). */
  crecimiento: number;
  /** Margen neto normal (ganancia sobre ventas). */
  margen: number;
  /** Cuánto le pega el ciclo económico (1 = promedio). */
  ciclo: number;
  /** Cuánto le pegan las tasas de interés altas (1 = promedio). */
  tasas: number;
  /** Movimiento propio semanal típico de una acción del sector (desvío). */
  volatilidad: number;
}

export interface DatosMercadoBolsa {
  pais: PaisId;
  nombre: string;
  indice: string;
  /** Movimiento semanal típico del mercado entero (desvío). */
  volatilidad: number;
  /** Cuánto paga el mercado por una ganancia respecto de EE. UU. (riesgo país). */
  descuento: number;
  /** Comisión del agente de bolsa (parte de lo operado). */
  comision: number;
  /** Impuestos para una persona que vive en este país: ganancia al vender acciones locales y de afuera, y dividendos. */
  impuestos: { gananciaLocal: number; gananciaAfuera: number; dividendos: number };
}

export interface DatosEmpresaPublica {
  id: string;
  nombre: string;
  ticker: string;
  pais: PaisId;
  rubro: RubroId;
  descripcion: string;
  /** Ventas del último año, en millones de dólares. */
  ventasUSD: number;
  /** Crecimiento anual de las ventas que espera el mercado (sin inflación). */
  crecimiento: number;
  /** Ganancia neta sobre ventas (negativa si pierde plata). */
  margen: number;
  /** Deuda sobre ventas anuales. */
  deuda: number;
  /** Parte de la ganancia que reparte como dividendos. */
  reparto: number;
  /** Precio de la acción al empezar, en dólares. */
  precioUSD: number;
}

// ---------------- Salir a bolsa (Fase 4) ----------------

/** Lo que pide cada bolsa para que una empresa salga a cotizar, y lo que cuesta. */
export interface DatosSalidaBolsa {
  pais: PaisId;
  /** Ventas mínimas del último año (dólares). */
  ventasMinUSD: number;
  /** Valor mínimo que tiene que tener la empresa (dólares). */
  valorMinUSD: number;
  /** Biotecnología: se puede salir sin ventas si el candidato más avanzado llegó a esta etapa (0 a 1) y el pipeline vale al menos esto (dólares). */
  biotec: { madurez: number; pipelineUSD: number };
  /** Preparación: balances auditados, director de finanzas con experiencia, directores independientes y controles internos. */
  auditoria: { semanas: number; costoUSD: number };
  finanzas: { semanas: number; sueldoAnualUSD: number };
  independientes: { cantidad: number; semanas: number; costoAnualUSD: number };
  controles: { semanas: number; costoUSD: number };
  /** Abogados, prospecto y tasas del organismo que controla la bolsa; y cuánto tarda en aprobarlo. */
  legalesUSD: number;
  semanasRegulador: number;
  /** Lo que cuesta por año ser una empresa que cotiza (auditoría, bolsa, relación con inversores, seguros de directores). */
  costoAnualUSD: number;
  /** Semanas que vos y los inversores de antes no pueden vender después de salir. */
  lockUpSemanas: number;
  /** Los bancos fijan el rango de precio con este descuento sobre lo que creen que vale (para que el primer día suba). */
  descuentoRango: number;
  /** Existen el listado directo y la fusión con una SPAC en esta bolsa. */
  listadoDirecto: boolean;
  spac: boolean;
  /** Listado directo: ventas mínimas (sin bancos, la empresa tiene que ser conocida). */
  directoVentasMinUSD: number;
  directoCostoUSD: number;
  /** Votos por acción que pueden tener las acciones del fundador (doble clase); 1 = no se permite. */
  votosMultiples: number;
  /** Cuánto descuenta el mercado a una empresa con acciones de voto múltiple (los fondos no pueden cambiar nada). */
  descuentoVotoMultiple: number;
  /** Emitir acciones nuevas ya cotizando: comisión de los bancos y descuento sobre el precio del día. */
  emision: { comision: number; descuento: number };
  /** La bolsa te saca si la acción vale menos de esto (dólares; 0 = no hay regla) durante las semanas de plazo. */
  precioMinimoUSD: number;
  /** O si toda la empresa vale menos de esto (dólares). */
  valorMinimoCotizarUSD: number;
  semanasParaCorregir: number;
}

export interface DatosBancoColocador {
  id: string;
  nombre: string;
  descripcion: string;
  /** En qué bolsas coloca acciones. */
  paises: PaisId[];
  /** Comisión sobre lo que se vende. */
  comision: number;
  /** Cuánto mejora el interés de los inversores (sus clientes y sus analistas). */
  demanda: number;
  /** Colocación mínima que acepta (dólares). */
  minimoUSD: number;
}

export interface DatosSpac {
  id: string;
  nombre: string;
  patrocinador: string;
  /** Plata que tiene guardada para la fusión (dólares). */
  cajaUSD: number;
  /** Parte de la empresa nueva que se queda el patrocinador por armar la SPAC. */
  promote: number;
  /** Sectores que busca (vacío = cualquiera). */
  sectores: SectorBolsaId[];
}

// ---------------- Magnates (Fase 5) ----------------

export type PersonalidadMagnate = 'visionario' | 'tiburon' | 'conservador' | 'apostador' | 'constructor';

export interface DatosMagnate {
  id: string;
  nombre: string;
  edad: number;
  pais: PaisId;
  personalidad: PersonalidadMagnate;
  origen: 'fundador' | 'heredero' | 'comprador' | 'inversor';
  historia: string;
  /** Una parte de una empresa de la bolsa, o una empresa privada (valor en millones de dólares de 2026). */
  empresas: ({ bolsa: string; parte: number } | { privada: string; rubro: RubroId; valorUSD: number })[];
  /** Acciones de muchas empresas, bonos y efectivo (millones de dólares). */
  diversificadoUSD: number;
  deudaUSD: number;
}

// ---------- Rubros de época (Fase 7): videoclub, casa de fotos y venta por catálogo ----------

/** Lo común de un local de barrio de otra época (videoclub y casa de fotos). */
export interface DatosRubroBarrio extends DatosRubroBase {
  ubicaciones: DatosUbicacionComercio[];
  ajusteSegmento: Record<Segmento, { precio: number; obra: number; atraccion: number }>;
  m2: number;
  obraUSD: number;
  alquilerUSD: number;
  semanasObra: number;
  /** Luz, limpieza, seguro y mantenimiento por mes. */
  serviciosUSD: number;
  horasAbierto: number;
  /** Hogares a los que les queda cómodo el local (unas diez cuadras, en una ciudad de 2 millones). */
  hogaresZona: number;
  /** Competidores típicos en la zona (videoclubes o casas de fotos). */
  competidores: number;
  calidadCompetidores: [number, number];
}

/** Videoclub (C3): estrenos, catálogo, recargos por devolución tardía y cola de reservas. */
export interface DatosRubroVideoclub extends DatosRubroBarrio {
  /** Películas que se alquilan por hogar y por semana en la mejor época (con videocasetera en casa). */
  alquileresHogarSemana: number;
  /** Parte de los alquileres que son estrenos (el resto, catálogo). */
  fraccionEstrenos: number;
  /** Estrenos que salen por semana para alquilar. */
  estrenosPorSemana: number;
  /** Semanas que una película se considera estreno; después pasa al catálogo. */
  semanasEstreno: number;
  /** Cuánto dura el interés por un estreno (semanas para que la demanda caiga a un tercio). */
  vidaEstreno: number;
  /** Veces por semana que se puede alquilar una copia (se devuelve a los 2 o 3 días). */
  vueltasCopia: number;
  /** Precio de una copia para videoclubes: en casete (antes del DVD) y en DVD. */
  copiaUSD: { casete: number; dvd: number };
  /** Año en que el DVD reemplaza al casete (copias mucho más baratas). */
  anioDVD: number;
  /** Copia de catálogo usada (comprada en lote a otro videoclub o a la distribuidora). */
  catalogoUSD: number;
  /** Títulos de catálogo con los que se abre. */
  catalogoInicial: number;
  /** Cuántos títulos hacen falta para que el catálogo "tenga de todo" (la demanda de catálogo sube con el surtido y se satura). */
  catalogoSaturacion: number;
  precioEstrenoUSD: number;
  precioCatalogoUSD: number;
  /** Lo que se cobra por una copia usada cuando el estreno pasa al catálogo. */
  usadaUSD: number;
  /** Copias que se guardan de cada título cuando deja de ser estreno (las demás se venden usadas). */
  copiasQueQuedan: number;
  /** Parte de los alquileres que se devuelven tarde con un recargo igual al precio del alquiler. */
  devolucionTarde: number;
  /** Club de socios: cuota por mes (con catálogo sin cargo) y cuánto más vienen los socios. */
  club: { cuotaUSD: number; adhesion: number; frecuencia: number };
  /** Parte de los que no encuentran el estreno que buscan y lo reservan para la semana siguiente. */
  reservan: number;
  /** Parte de los que no encuentran el estreno y se llevan otra cosa del catálogo. */
  seLlevanOtra: number;
  /** Alquileres que atiende una persona por hora. */
  alquileresPorHora: number;
}

/** Casa de fotos (C4): revelado de rollos, copias, rollos, fotos carnet y el paso a la impresión digital. */
export interface DatosRubroFotos extends DatosRubroBarrio {
  /** Rollos que revela un hogar por semana en la mejor época. */
  rollosHogarSemana: number;
  /** Copias por rollo (de 24 o 36 fotos, no todas salen). */
  copiasPorRollo: number;
  precioReveladoUSD: number;
  precioCopiaUSD: number;
  /** Químicos y papel por rollo revelado y copiado. */
  insumosRolloUSD: number;
  /** Recargo "en 1 hora" sobre el precio y cuánto más atrae. */
  unaHora: { recargo: number; atraccion: number };
  /** Rollos vírgenes que se venden por cada rollo revelado, con su precio y costo. */
  rollos: { porRevelado: number; precioUSD: number; costoUSD: number };
  /** Fotos carnet por semana en la zona (documentos, escuela), con precio y costo. */
  carnet: { porSemana: number; precioUSD: number; costoUSD: number };
  /** Máquina de revelado (minilab): precio, rollos por hora, mantenimiento por mes. */
  minilab: { costoUSD: number; rollosHora: number; mantenimientoUSD: number };
  /** Rollos por semana que maneja una persona en el laboratorio. */
  rollosPorLaboratorista: number;
  /** Impresión digital (kiosco y minilab digital): precio y lo que vale una copia digital. */
  digital: { costoUSD: number; precioCopiaUSD: number; insumoCopiaUSD: number; copiasHogarSemana: number; curva: [number, number][] };
  /** Clientes por hora que atiende una persona en el mostrador. */
  clientesPorHora: number;
  /** Más trabajo en las vacaciones y las fiestas (rollos de los viajes). */
  temporadaAlta: number;
}

/** Venta por catálogo (E1): tiradas por temporada, respuesta, centro de llamadas, depósito y stock. */
export interface DatosRubroCatalogo extends DatosRubroBase {
  /** Diseño, fotos e impresión de la tirada: fijo por temporada y por catálogo enviado (impresión y correo). */
  catalogoFijoUSD: number;
  catalogoUnidadUSD: number;
  /** Respuesta de cada lista (parte de los que reciben el catálogo y compran en la temporada). */
  respuesta: { propia: number; alquilada: number; avisos: number };
  /** Costo de alquilar mil direcciones de otra lista. */
  listaMilUSD: number;
  /** Pedido promedio, en dólares, y su costo de mercadería. */
  ticketUSD: number;
  costoMercaderia: number;
  /** Lo que cuesta mandar un pedido (correo y empaque). */
  envioUSD: number;
  /** Lo que se cobra de envío al cliente. */
  envioCobradoUSD: number;
  devoluciones: number;
  /** Clientes de la lista propia que dejan de comprar por año si no reciben catálogos. */
  bajaLista: number;
  /** Llamadas que atiende una persona por semana y pedidos que arma una persona del depósito. */
  llamadasPorTelefonista: number;
  pedidosPorOperario: number;
  /** Semanas que tarda en llegar el stock pedido para la temporada y lo que se recupera del sobrante. */
  semanasStock: number;
  recuperoSobrante: number;
  /** Cómo se reparten los pedidos en las semanas de una temporada (desde que llega el catálogo). */
  curvaPedidos: number[];
  /** Peso de cada temporada en el año (la de Navidad vende mucho más). */
  temporadas: { id: string; nombre: string; semanaInicio: number; largo: number; peso: number }[];
  /** Depósito y oficina por mes, y la obra para armarlos. */
  depositoUSD: number;
  obraUSD: number;
  serviciosUSD: number;
  /** Clientes de la lista con la que se arranca (comprada a una revista o a otro catálogo). */
  listaInicial: number;
  calidadCompetidores: [number, number];
}
