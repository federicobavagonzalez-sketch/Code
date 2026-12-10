// Tipos de los archivos de datos. Solo describen la forma de los datos: no hay lógica acá.

export type PaisId = 'AR' | 'US';
export type FamiliaId = 'software' | 'hogar' | 'gastronomia';
export type RubroId = 'saas' | 'climatizacion' | 'restaurante';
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
  | 'gerenteOperaciones';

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
  /** Precios locales relativos a EE. UU., en dólares (servicios, comida, software, alquileres). */
  nivelPrecios: { servicios: number; gastronomia: number; software: number; alquileres: number; obras: number };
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
  /** Fracción de empresas que ya usan o están dispuestas a usar software en la nube. */
  adopcionNube: number;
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
  efecto?: 'cobranzas' | 'expansion' | 'segundoProducto' | 'masServidores' | 'menosSoporte';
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

export type TipoPrecioDato = 'servicios' | 'gastronomia' | 'software' | 'alquileres' | 'obras';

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
  | { tipo: 'gasto'; monto: string; cuenta?: 'otrosGastos' | 'gastosGenerales' | 'indemnizaciones' | 'costoVentas' | 'marketing'; plazoSemanas?: number; concepto: string }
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
