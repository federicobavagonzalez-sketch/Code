// Forma del estado de una partida. Todo es un objeto simple (JSON): sin clases ni funciones
// adentro, así se guarda, se copia y se migra fácil.

import type { EstadoAzar, FlujoAzar } from './nucleo/azar';
import type { Centavos } from './nucleo/dinero';
import type { CierreMensual, Libro } from './contabilidad/libro';
import type { ClienteServicio, CobroServicio, EtapaRonda, FamiliaId, Habilidad, HorarioSalud, Instrumento, NivelServicio, PagadorId, PaisId, PersonalidadMagnate, RubroId, SectorBolsaId, Segmento } from '../datos/tipos';

export type { ClienteServicio, CobroServicio, EtapaRonda, FamiliaId, Habilidad, Instrumento, NivelServicio, PaisId, RubroId, Segmento };

export const VERSION_FORMATO = 23;

// ---------------- Mundo ----------------

export type FaseCiclo = 'crecimiento' | 'enfriamiento' | 'recesion' | 'recuperacion';

export interface EstadoPais {
  id: PaisId;
  inflacionAnual: number;
  /** Nivel de precios: 1 al empezar la partida. Los montos de los datos (año base) se multiplican por esto. */
  indicePrecios: number;
  /** Índice de precios de EE. UU. no aplica: cada país lleva el suyo. */
  tipoDeCambio: number;
  /** Por cuánto se dividió la moneda en los cambios de moneda (1 = nunca; 1000 = se le sacaron 3 ceros). */
  escalaMoneda?: number;
  /** Índice de precios al empezar la partida (1 si empezaste en el presente; menos si empezaste antes). */
  indiceInicio?: number;
  /** Nombre de la moneda vigente (cambia con los cambios de moneda históricos). */
  nombreMoneda?: string;
  tasaBase: number;
  /** Actividad económica: −1 recesión fuerte, 0 normal, +1 auge. */
  ciclo: number;
  fase: FaseCiclo;
  semanasEnFase: number;
  duracionFase: number;
  /** Ánimo de los inversores: multiplica valuaciones (1 = normal). */
  humorInversor: number;
  /** Precio relativo de los alimentos respecto de la inflación general (1 = normal). */
  indiceAlimentos: number;
  historial: { semana: number; inflacion: number; tipoDeCambio: number; tasa: number; ciclo: number }[];
}

export interface EstadoMundo {
  paises: Record<PaisId, EstadoPais>;
  /** Clima de mercado para empresas de software (euforia > 1, sequía < 1). */
  humorSoftware: number;
  /** Clima por ciudad: anomalía de temperatura (desvíos) y ola de calor en curso (semanas). */
  clima: Record<string, { anomalia: number; olaDeCalor: number }>;
  /** Si la economía sigue la historia aproximada: hasta qué año (después sigue aleatoria). */
  historia?: { hasta: number };
}

// ---------------- Personas ----------------

export interface Fundador {
  nombre: string;
  edadInicial: number;
  pais: PaisId;
  trasfondo: string;
  habilidades: Record<Habilidad, number>;
  conocimiento: Record<FamiliaId, number>;
  contactos: { inversores: number; proveedores: number; talento: number };
  reputacion: number;
  /** Plata personal (moneda de su país). Separada de la caja de las empresas. */
  caja: Centavos;
  deuda: Centavos;
  costoDeVidaMensual: Centavos; // en moneda del año base; se ajusta por inflación
  /** Qué parte de ese costo de vida gastás hoy (1 = tu nivel de siempre; baja si te endeudás). */
  nivelDeVida?: number;
  /** Semana en que pediste tu quiebra personal (si la pediste): por unos años los bancos no te prestan con tu firma. */
  quiebraPersonal?: number;
  /** Lo que tu familia y amigos todavía estarían dispuestos a poner (moneda local, año base). */
  amigosFamiliaDisponible: Centavos;
  /** Relación con quienes te prestaron o invirtieron (0..100). */
  relacionAmigos: number;
  empresasFundadas: number;
  quiebras: number;
  ingresosAcumulados: Centavos;
  historial: { semana: number; patrimonio: Centavos; caja: Centavos }[];
  /** Movimientos personales del mes en curso y del anterior, para mostrar. */
  mes: MovimientosFundador;
  mesAnterior: MovimientosFundador;
  /** Trabajo en relación de dependencia (cuando no tenés una empresa propia operando). */
  trabajo: null | { puesto: string; sueldoBase: Centavos };
  /** Acciones de empresas que cotizan en bolsa (Fase 4). */
  cartera: PosicionBolsa[];
  /** Plazos fijos, bonos, oro e inmuebles (Fase 5). */
  inversiones?: InversionPersonal[];
  /** Casas, autos, yates, aviones, arte, islas y equipos deportivos (Fase 5). */
  lujos?: TenenciaLujo[];
  /** Reputación y contactos que ya te dieron los lujos (tienen tope). */
  prestigioLujos?: number;
  contactosLujos?: number;
  /** Préstamo del banco con tus acciones como garantía (moneda de tu país). */
  prestamoAcciones?: { monto: Centavos; semana: number } | null;
}

/** Plata a plazo fijo en un banco de tu país: no se puede sacar hasta que vence. */
export interface PlazoFijo {
  tipo: 'plazoFijo';
  id: string;
  /** Lo que pusiste (moneda de tu país). */
  monto: Centavos;
  tasa: number;
  semana: number;
  vence: number;
  /** Renovar solo al vencer. */
  renovar: boolean;
}

/** Una tenencia de bonos: su valor de mercado se mueve con las tasas y si el que los emitió deja de pagar. */
export interface TenenciaBono {
  tipo: 'bono';
  id: string;
  bonoId: string;
  /** Valor de mercado hoy, en la moneda del bono (centavos de la moneda local o de dólar). */
  valor: number;
  /** Rendimiento al que se valuó por última vez (para saber cuánto se movió el precio). */
  tasaRef: number;
  /** Lo que te costó (moneda de tu país). */
  costo: Centavos;
  semana: number;
  /** Semana del último impago que sufriste (para mostrarlo). */
  impago?: number;
}

export interface TenenciaOro {
  tipo: 'oro';
  id: string;
  onzas: number;
  costo: Centavos;
  semana: number;
}

/** Un inmueble para alquilar. Su valor está en dólares (así se compran y venden casas en los dos países). */
export interface TenenciaInmueble {
  tipo: 'inmueble';
  id: string;
  inmuebleId: string;
  /** Valor de tendencia en dólares de hoy (sin el ciclo). El valor de mercado le suma el momento económico. */
  valorUSD: number;
  costo: Centavos;
  semana: number;
  /** Vacío hasta esta semana (sin inquilino). */
  vacioHasta?: number;
  /** Puesto en venta desde esta semana: se vende cuando aparece un comprador. */
  enVenta?: number;
  /** Semana en que se cierra la venta. */
  ventaEn?: number;
}

/** Un bien de lujo tuyo. Su valor está en dólares. */
export interface TenenciaLujo {
  id: string;
  lujoId: string;
  valorUSD: number;
  costo: Centavos;
  semana: number;
  /** Reputación y contactos que te dio al comprarlo (para saber cuánto se pierde al venderlo). */
  prestigio: number;
  contactos: number;
  /** Equipo deportivo: cómo le fue en la última temporada (−1 a 1). */
  temporada?: number;
}

export type InversionPersonal = PlazoFijo | TenenciaBono | TenenciaOro | TenenciaInmueble;

/** Acciones de una empresa de la bolsa que tenés a tu nombre. */
export interface PosicionBolsa {
  empresaId: string;
  acciones: number;
  /** Lo que te costaron, con comisiones (en la moneda de tu país). */
  costo: Centavos;
  /** Semana de la primera compra. */
  semana: number;
}

/** Lo que entró y salió de tu bolsillo en un mes. Caja final = inicial + sueldo + dividendos − costo de vida − intereses + otros. */
export interface MovimientosFundador {
  sueldoNeto: Centavos;
  dividendosNetos: Centavos;
  costoDeVida: Centavos;
  intereses: Centavos;
  otros: Centavos;
  /** Compras (negativo) y ventas (positivo) de acciones en la bolsa, ya con comisiones e impuestos. */
  inversiones?: Centavos;
  /** Intereses de plazos fijos y bonos, alquileres netos de gastos e impuestos (positivo = cobraste). */
  rentas?: Centavos;
  /** Mantenimiento de tus lujos y resultado de tu equipo deportivo (negativo = pagaste). */
  lujos?: Centavos;
  /** Préstamo con tus acciones: lo que te prestaron (positivo) y lo que devolviste o pagaste de intereses (negativo). */
  prestamos?: Centavos;
  cajaInicial: Centavos;
}

export type CargoId = string;

export interface Ejecutivo {
  id: string;
  nombre: string;
  edad: number;
  cargo: CargoId;
  habilidad: number; // 0..100 en lo que importa para su cargo
  sueldo: Centavos; // mensual, moneda corriente
  opciones: number; // acciones del pool de opciones que se le otorgaron
  ambicion: number;
  lealtad: number;
  moral: number;
  trayectoria: string;
  semanaIngreso: number;
  /** Semana en que pidió aumento por última vez (para no insistir cada semana). */
  ultimoPedido: number;
}

export interface Candidato {
  id: string;
  nombre: string;
  edad: number;
  cargo: CargoId;
  habilidad: number;
  pretension: Centavos; // sueldo mensual pretendido (moneda corriente)
  pretensionOpciones: number; // fracción de la empresa que pide en opciones (0..0.05)
  ambicion: number;
  lealtad: number;
  trayectoria: string;
  vence: number; // semana hasta la que espera tu respuesta
}

export interface CohortePersonas {
  cantidad: number;
  semanasExperiencia: number;
}

export interface Area {
  id: string;
  personas: CohortePersonas[];
  /** Dotación que querés tener (decisión). */
  objetivo: number;
  /** Sueldo respecto del mercado (1 = mercado). */
  nivelSueldo: number;
  moral: number; // 0..100
  capacitacion: boolean;
  vacantes: { cantidad: number; semanasRestantes: number }[];
  altasAnio: number;
  bajasAnio: number;
  despidosAnio: number;
}

export interface EstadoEquipo {
  ejecutivos: Ejecutivo[];
  candidatos: Candidato[];
  areas: Area[];
  /** Horas extra en curso (semanas restantes) — sube capacidad y baja la moral. */
  horasExtra: number;
}

// ---------------- Marketing y mercado ----------------

export interface EstadoMarketing {
  /** Presupuesto mensual por canal (moneda corriente). */
  presupuestos: Record<string, Centavos>;
  /** Gasto efectivo suavizado por canal (los canales tardan en rendir). */
  gastoEfectivo: Record<string, number>;
  /** Cuánta gente del mercado te conoce (0..1). */
  conocimiento: number;
}

export type Personalidad = 'barato' | 'premium' | 'copion' | 'quemador' | 'establecido';

export interface Competidor {
  id: string;
  nombre: string;
  personalidad: Personalidad;
  /** Precio respecto del precio de referencia del segmento (1 = igual). */
  precio: number;
  calidad: number; // 0..100
  conocimiento: number; // 0..1
  /** Capacidad semanal en unidades del rubro (clientes, trabajos, cubiertos). */
  capacidad: number;
  participacion: number;
  ventasSemana: number;
  /** Caja en dólares (para saber si aguanta una guerra de precios). */
  cajaUSD: number;
  margen: number;
  estado: 'activo' | 'cerrado';
  semanaEntrada: number;
}

export interface Mercado {
  id: string;
  nombre: string;
  ciudadId?: string;
  competidores: Competidor[];
  /** Tu participación la última semana. */
  participacion: number;
}

// ---------------- Financiamiento ----------------

export interface Prestamo {
  id: string;
  banco: string;
  capitalInicial: Centavos;
  saldo: Centavos;
  tasaAnual: number;
  plazoMeses: number;
  cuotaMensual: Centavos;
  mesesRestantes: number;
  garantiaPersonal: boolean;
  /** Hasta cuánto responde el fundador (80% de su plata neta al pedirlo). Partidas viejas: todo el saldo. */
  montoGarantizado?: Centavos;
  cuotasImpagas: number;
  semanaOtorgado: number;
  /** banco (Fase 1) o deuda para startups (venture debt, con warrants). */
  tipo?: 'banco' | 'venture';
  /** Préstamo de obra de un proyecto inmobiliario: solo intereses por mes; el capital se devuelve con las ventas. */
  proyectoId?: string;
  /** Deuda en dólares (proyectos de energía): el saldo en pesos se ajusta cada mes con el tipo de cambio. */
  dolares?: { tipoDeCambio: number };
}

export type TipoAccionista = 'fundador' | 'amigosFamilia' | 'pool' | 'empleado' | 'inversor';

export interface Accionista {
  id: string;
  nombre: string;
  tipo: TipoAccionista;
  acciones: number;
  aportado: Centavos;
  /** Clase de acciones: 'ordinarias' o el id de una serie de preferidas. */
  clase?: string;
  /** Si es un inversor del juego (datos), cuál. */
  inversorId?: string;
}

/**
 * Una serie de acciones preferidas (Seed, Serie A...). Las preferidas votan y cuentan como
 * ordinarias (1 a 1), pero en una venta cobran primero su preferencia.
 */
export interface Serie {
  id: string;
  nombre: string;
  etapa: EtapaRonda | 'puente';
  semana: number;
  /** Precio por acción al que entraron (centavos, con decimales). */
  precioOriginal: number;
  /** Plata invertida en la serie: la base de la preferencia de liquidación. */
  monto: Centavos;
  /** Preferencia de liquidación: múltiplo de lo invertido que cobran antes que los demás. 0 = ordinarias. */
  preferencia: number;
  /** Si además de la preferencia participan del resto (doble cobro). */
  participativa: boolean;
  /** Tope de lo que cobra una serie participativa (múltiplo de lo invertido); null = sin tope. */
  topeParticipacion: number | null;
  /** Protección si después entran inversores a un precio menor. */
  antidilucion: 'ninguna' | 'promedio' | 'total';
  /** Prioridad para cobrar en una venta: mayor cobra antes; iguales, a la par. */
  senioridad: number;
  /** Derechos de veto sobre decisiones grandes. */
  vetos: boolean;
  /** Derecho a poner su parte en las rondas siguientes. */
  proRata?: boolean;
  /** Obligación de acompañar una venta que aprueben la mayoría y esta serie. */
  dragAlong?: boolean;
  /** Fondo que lideró la serie. */
  inversorLider?: string;
}

/** SAFE o nota convertible: plata que entra hoy y se convierte en acciones en la próxima ronda con precio. */
export interface Convertible {
  id: string;
  tipo: 'safe' | 'nota';
  inversorId: string;
  nombre: string;
  monto: Centavos;
  /** Notas: intereses acumulados (se convierten junto con el capital). */
  interesAcumulado: Centavos;
  tasaAnual: number;
  /** Tope de valuación post-money (centavos). null = sin tope. */
  tope: Centavos | null;
  /** Descuento sobre el precio de la ronda (0..0,3). */
  descuento: number;
  semana: number;
  /** Notas: semana de vencimiento. */
  vence: number | null;
}

export interface Ronda {
  id: string;
  tipo: 'amigosFamilia' | 'aporteFundador' | 'pool' | 'ronda' | 'safe' | 'nota' | 'conversion' | 'aceleradora' | 'crowdfunding' | 'secundaria' | 'recompra' | 'warrants' | 'salida' | 'emision' | 'ventaBolsa';
  semana: number;
  monto: Centavos;
  accionesNuevas: number;
  precioPorAccion: number; // centavos por acción (puede tener decimales)
  preMoney: Centavos;
  postMoney: Centavos;
  detalle: string;
  etapa?: EtapaRonda | 'puente';
  /** Quiénes pusieron plata. */
  inversores?: string[];
  pasos?: string[];
}

export interface Director {
  id: string;
  nombre: string;
  /** fundador · comunes (elegido por los accionistas comunes, alineado con vos) · inversor · independiente. */
  rol: 'fundador' | 'comunes' | 'inversor' | 'independiente';
  inversorId?: string;
  desde: number;
}

export interface EstadoDirectorio {
  directores: Director[];
  /** Confianza del directorio en vos como gerente general (0..100). */
  confianza: number;
  ultimaReunion: number;
  /** Lo que prometiste al cerrar la última ronda (con qué se te va a medir). */
  plan: null | { metrica: string; nombre: string; inicial: number; objetivo: number; desde: number; hasta: number };
  advertencias: number;
  actas: { semana: number; texto: string; confianza: number; pasos?: string[] }[];
  /** Lo que prometiste cuando te advirtieron (por ejemplo, bajar el consumo de caja). */
  compromiso?: { consumo: Centavos; hasta: number } | null;
}

/** Acciones del fundador sujetas a vesting: si te vas (o te echan) antes, la empresa recompra lo no ganado. */
export interface VestingFundador {
  acciones: number;
  desde: number;
  semanas: number;
  cliff: number;
}

export interface TermSheet {
  id: string;
  inversorId: string;
  etapa: EtapaRonda | 'puente';
  instrumento: Instrumento;
  monto: Centavos;
  /** Valuación antes de la plata. En un SAFE, el tope post-money es preMoney + monto. */
  preMoney: Centavos;
  descuento: number;
  tasaAnual: number;
  /** Parte del pool de opciones después de la ronda (se crea antes de la plata: diluye a los de antes). */
  pool: number;
  preferencia: number;
  participativa: boolean;
  antidilucion: 'ninguna' | 'promedio' | 'total';
  asientos: number;
  independiente: boolean;
  vetos: boolean;
  proRata: boolean;
  vestingFundador: boolean;
  /** Acciones tuyas que el inversor compra (plata para vos). */
  secundaria: Centavos;
  /** La serie nueva cobra antes que las anteriores en una venta (si no, a la par). */
  senior: boolean;
  /** Obligación de acompañar una venta (drag-along). */
  dragAlong: boolean;
  /** El pool nuevo se crea antes de la plata (te diluye solo a vos y a los de antes) o después (diluye a todos). */
  poolAntes: boolean;
  vence: number;
  estado: 'ofrecido' | 'diligencia' | 'cerrado' | 'retirado' | 'rechazado' | 'vencido';
  negociaciones: number;
  finDiligencia: number | null;
  /** Inversores que acompañan con parte del monto en las mismas condiciones. */
  coinversores: { inversorId: string; monto: Centavos }[];
  pasos: string[];
  /** Avisado que vence pronto. */
  avisado?: boolean;
  /** Cómo presentaste los números y qué mostraste (lo revisa la due diligence). */
  presentacion: 'honesta' | 'optimista' | 'maquillada';
  mostrado: Record<string, number>;
  /** Puntaje de la empresa cuando se ofreció (0..1). */
  puntaje: number;
  /** Ya pasó la due diligence (por ejemplo, después de que bajaran la oferta): se cierra al aceptar. */
  revisado?: boolean;
}

export interface ContactoInversor {
  inversorId: string;
  paso: 'primera' | 'socios' | 'decision' | 'termino';
  proxima: number;
  /** Interés del inversor (0..1); define si avanza y cuánto ofrece. */
  interes: number;
  recomendado: boolean;
  resultado: null | 'termSheet' | 'paso';
  motivo: string;
  /** Semana en que se lo contactó. */
  desde: number;
}

export interface ProcesoRonda {
  etapa: EtapaRonda | 'puente';
  instrumento: Instrumento;
  montoObjetivo: Centavos;
  presentacion: 'honesta' | 'optimista' | 'maquillada';
  inicio: number;
  vence: number;
  contactos: ContactoInversor[];
  /** Números que mostraste en la presentación (pueden diferir de los reales si maquillaste). */
  mostrado: Record<string, number>;
  gastos: Centavos;
}

export interface EstadoFinanciamiento {
  prestamos: Prestamo[];
  accionistas: Accionista[];
  rondas: Ronda[];
  /** Historial crediticio: cuotas pagadas a tiempo y atrasos. */
  cuotasPagadas: number;
  atrasos: number;
  /** Semana del último pedido de préstamo rechazado (para no insistir cada semana). */
  ultimoRechazo: number;
  // --- Fase 2 ---
  series: Serie[];
  convertibles: Convertible[];
  proceso: ProcesoRonda | null;
  termSheets: TermSheet[];
  directorio: EstadoDirectorio;
  vestingFundador: VestingFundador | null;
  /** Valuación de la última ronda con precio (la "marca"). */
  marca: null | { postMoney: Centavos; semana: number; etapa: string };
  /** Qué pasó con cada inversor la última vez (para no volver a molestar enseguida). */
  historialInversores: Record<string, { semana: number; resultado: 'invirtio' | 'paso' | 'retiro' | 'rechazaste'; motivo?: string }>;
  /** Hasta qué semana dura el impulso de una aceleradora o un concurso (los fondos te atienden más). */
  impulsoHasta: number;
  postulaciones: { programaId: string; semana: number; respuesta: number; estado: 'esperando' | 'aceptado' | 'rechazado' | 'enCurso' | 'terminado'; fin?: number }[];
  /** Semana de la última ronda fallida (los fondos se enteran). */
  rondaFallida: number;
  /** Campaña de crowdfunding de acciones en curso. */
  campania: CampaniaCrowdfunding | null;
  /** Salida a bolsa en preparación o en curso (Fase 4). */
  salida?: ProcesoSalida | null;
  /** Si la empresa cotiza: dónde, desde cuándo y hasta cuándo dura el bloqueo. */
  cotizacion?: Cotizacion | null;
}

export type TipoSalida = 'ipo' | 'directo' | 'spac';

/** Tareas para estar lista para la bolsa: semana en que terminan (null = no hace falta en este camino). */
export interface TareasSalida {
  auditoria: number | null;
  finanzas: number | null;
  independientes: number | null;
  controles: number | null;
}

export interface ProcesoSalida {
  tipo: TipoSalida;
  /** Bolsa elegida (en qué país cotiza). */
  pais: PaisId;
  /**
   * preparacion: auditoría, director de finanzas, directores independientes, controles.
   * lista: preparada, falta presentar el prospecto. regulador: el organismo revisa el prospecto.
   * roadshow: gira con inversores. precio: hay que fijar el precio. fusion: votación de la SPAC.
   */
  etapa: 'preparacion' | 'lista' | 'regulador' | 'roadshow' | 'precio' | 'fusion';
  inicio: number;
  tareas: TareasSalida;
  bancoId: string | null;
  spacId: string | null;
  /** Parte de la empresa (después de salir) que se vende en acciones nuevas, y acciones tuyas que vendés. */
  fraccionNueva: number;
  fraccionFundador: number;
  /** Valor de la empresa que estiman los bancos (moneda de la bolsa) y el rango de precio por acción (centavos). */
  valorEstimado: Centavos | null;
  rango: [number, number] | null;
  /** Interés de los inversores en la gira: veces que pedirían lo ofrecido, al medio del rango. */
  interes: number | null;
  /** Semana en que termina la etapa en curso. */
  finEtapa: number | null;
  /** SPAC: valuación acordada antes de la plata (moneda de la bolsa). */
  valuacionSpac?: Centavos | null;
  gastos: Centavos;
  /** Intentos de fijar precio que fracasaron (los inversores se enteran). */
  fracasos: number;
  /** Tus acciones salen con más votos (doble clase). */
  votoMultiple?: boolean;
}

export interface Cotizacion {
  tipo: TipoSalida;
  pais: PaisId;
  /** Id de la empresa en la bolsa del juego. */
  publicaId: string;
  ticker: string;
  semana: number;
  /** Precio de salida por acción (centavos de la moneda de la bolsa). */
  precioSalida: number;
  /** Cuánto se movió el primer día. */
  primerDia: number;
  /** Plata nueva que entró a la empresa (moneda de la empresa, neta de comisiones). */
  recaudado: Centavos;
  /** Hasta qué semana vos y los inversores de antes no pueden vender. */
  lockUpHasta: number;
  /** Votos por acción de las acciones del fundador (doble clase); sin esto, 1. */
  votoMultiple?: number;
  /** Si la empresa adoptó una píldora venenosa contra compras hostiles. */
  pildora?: boolean;
  /** Proyección que das al mercado: cambia lo que esperan los analistas. */
  guia?: GuiaBolsa;
  /** Semana en que cambiaste la proyección por última vez. */
  guiaSemana?: number;
  /** Acciones en la bolsa por cada acción de la tabla (cambia con los splits). */
  factorAcciones?: number;
  /** Precio más alto desde que cotiza (moneda de la bolsa). */
  maximo?: number;
  /** Desde qué semana está por debajo del mínimo para seguir cotizando (null = está bien). */
  debajoDesde?: number | null;
  /** Un fondo activista compró acciones y pide cambios. */
  activista?: Activista | null;
  /** Ventas tuyas en la bolsa (para el aviso de los próximos meses). */
  ventasFundador?: { semana: number; acciones: number; monto: Centavos }[];
}

export type GuiaBolsa = 'prudente' | 'realista' | 'optimista';

export type PedidoActivista = 'recompra' | 'costos' | 'directorio';

export interface Activista {
  nombre: string;
  /** Parte de la empresa que compró. */
  fraccion: number;
  semana: number;
  pedido: PedidoActivista;
  /** Hasta cuándo espera tu respuesta antes de ir a la asamblea. */
  hasta: number;
  /** 'pide' = espera respuesta; 'acuerdo' = le diste lo que pedía (vigila); 'pelea' = votación en la asamblea. */
  estado: 'pide' | 'acuerdo' | 'pelea';
  /** Semana de la asamblea si hay pelea. */
  asamblea?: number;
  /** Lo que se comprometió (para controlar que se cumpla). */
  compromiso?: { hasta: number; margen?: number; monto?: Centavos };
}

export interface CampaniaCrowdfunding {
  plataformaId: string;
  /** Meta (si no se llega al mínimo, no se cobra nada). */
  meta: Centavos;
  minimo: Centavos;
  /** Parte de la empresa que se ofrece si se llega a la meta. */
  fraccion: number;
  inicio: number;
  fin: number;
  recaudado: Centavos;
  inversores: number;
}

// ---------------- Familias (operación propia de cada rubro) ----------------

// Software (SaaS)
export interface FuncionProducto {
  id: string;
  progreso: number; // semanas-ingeniero hechas
  estado: 'pendiente' | 'lanzada';
  semanaLanzada?: number;
}

export interface CohorteClientes {
  semana: number;
  clientes: number;
  /** Ingreso mensual por cliente (moneda corriente, ya con descuento si es anual). */
  mrrCliente: Centavos;
  anual: boolean;
  usuarios: number; // promedio por cliente
}

export interface CuentaGrande {
  id: string;
  nombre: string;
  usuarios: number;
  mrr: Centavos; // moneda corriente
  semanaAlta: number;
  salud: number; // 0..100
  anual: boolean;
  aMedida: boolean;
}

export interface Oportunidad {
  id: string;
  nombre: string;
  usuarios: number;
  mrr: Centavos;
  semanasCiclo: number;
  semanasTranscurridas: number;
  etapa: 'calificacion' | 'demo' | 'propuesta' | 'negociacion';
}

export interface EstadoSoftware {
  tipo: 'software';
  /** A quién le vendés: pymes (autoservicio) y/o grandes cuentas (vendedores). */
  vendeA: { pymes: boolean; grandes: boolean };
  funciones: FuncionProducto[];
  /** Orden de construcción (hoja de ruta). */
  hojaDeRuta: string[];
  deudaTecnica: number; // 0..100
  velocidad: number; // 0 calidad .. 1 velocidad
  asignacionDeuda: number; // fracción del tiempo de ingeniería a pagar deuda técnica
  precios: {
    modelo: 'niveles' | 'porUsuario';
    basico: Centavos;
    pro: Centavos;
    porUsuario: Centavos;
    empresa: Centavos; // precio de lista mensual por usuario para grandes cuentas
    descuentoAnual: number;
    prueba: 'ninguna' | 'prueba14' | 'prueba30' | 'gratis';
    descuentoNegociacion: number; // descuento máximo que aceptás dar en grandes cuentas
  };
  infra: { modo: 'demanda' | 'reservada'; reservada: number };
  certificacion: { estado: 'no' | 'enCurso' | 'vigente'; semanasRestantes: number; vence: number };
  cohortes: CohorteClientes[];
  cuentas: CuentaGrande[];
  oportunidades: Oportunidad[];
  usuariosGratis: number;
  /** Semanas-ingeniero comprometidas en un desarrollo a medida. */
  aMedidaPendiente: number;
  caida: number; // semanas de caída en curso
  disponibilidad: number[]; // últimas 13 semanas (0..1)
  semana: {
    contactos: number;
    pruebas: number;
    nuevosPyme: number;
    nuevosGrandes: number;
    bajasPyme: number;
    bajasGrandes: number;
    mrrNuevo: Centavos;
    mrrPerdido: Centavos;
    mrrExpansion: Centavos;
    usoServidores: number;
  };
  /** Acumulados de los últimos meses para CAC, churn y retención. */
  meses: { nuevos: number; bajas: number; clientesInicio: number; mrrInicio: Centavos; mrrPerdido: Centavos; mrrExpansion: Centavos; gastoAdquisicion: Centavos }[];
  mesActual: { nuevos: number; bajas: number; clientesInicio: number; mrrInicio: Centavos; mrrPerdido: Centavos; mrrExpansion: Centavos; gastoAdquisicion: Centavos };
  gigante: number; // semanas que quedan de un gigante regalando lo mismo
  costoAnuncios: number; // multiplicador del costo de anuncios (cambios de plataforma)
}

// Servicios para el hogar (climatización)
export interface Sucursal {
  id: string;
  ciudadId: string;
  estado: 'habilitando' | 'operando';
  semanasHabilitacion: number;
  semanaApertura: number;
  zonas: number;
  alquilerMensual: Centavos; // moneda corriente
  tecnicosObjetivo: number;
  camionetasPropias: number;
  camionetasAlquiladas: number;
  /** Trabajos pendientes de hacer (agenda). */
  agenda: { instalaciones: number; services: number; urgencias: number; mantenimientos: number };
  mercadoId: string;
}

// Software con licencia (S1)
export interface ClienteLicencia {
  id: string;
  nombre: string;
  puestos: number;
  grande: boolean;
  /** Mantenimiento anual que paga (moneda corriente). */
  mantenimientoAnual: Centavos;
  semanaAlta: number;
  /** Semana en la que vence el mantenimiento (se renueva o se da de baja). */
  renovacion: number;
  conMantenimiento: boolean;
  /** Ya terminó la implementación y usa el sistema. */
  instalado: boolean;
  /** 0..100: cómo le fue con la implementación y el soporte. */
  satisfaccion: number;
}

export interface ProyectoImplementacion {
  id: string;
  clienteId: string;
  nombre: string;
  horasPresupuestadas: number;
  /** Las que de verdad va a llevar (no se sabe hasta que se pasa del presupuesto). */
  horasNecesarias: number;
  horasHechas: number;
  precioFijo: boolean;
  /** Precio por hora (por hora) o total (precio fijo), moneda corriente. */
  tarifa: Centavos;
  montoFijo: Centavos;
  /** Lo facturado hasta ahora. */
  facturado: Centavos;
  semanaInicio: number;
}

export interface OportunidadLicencia {
  id: string;
  nombre: string;
  puestos: number;
  grande: boolean;
  semanasCiclo: number;
  semanasTranscurridas: number;
  etapa: 'calificacion' | 'demo' | 'propuesta' | 'negociacion';
  /** Llegó por un revendedor (se queda con una parte de la licencia). */
  revendedor: boolean;
}

export interface MesLicencias {
  cierres: number;
  perdidas: number;
  licencias: Centavos;
  mantenimiento: Centavos;
  servicios: Centavos;
  bajasMantenimiento: number;
  clientesInicio: number;
  horasPasadas: number;
  horasHechas: number;
  gastoAdquisicion: Centavos;
}

export interface EstadoLicencias {
  tipo: 'licencias';
  funciones: FuncionProducto[];
  hojaDeRuta: string[];
  deudaTecnica: number;
  velocidad: number;
  asignacionDeuda: number;
  precios: {
    /** Licencia por puesto (moneda corriente). */
    puesto: Centavos;
    /** Mantenimiento anual como parte del precio de la licencia. */
    mantenimiento: number;
    /** Precio de una hora de implementación. */
    hora: Centavos;
    implementacion: 'porHora' | 'precioFijo';
    /** Descuento máximo que aceptás dar para cerrar. */
    descuentoMaximo: number;
  };
  /** A quién le vendés: concesionarias chicas y medianas y/o grupos grandes. */
  vendeA: { pymes: boolean; grandes: boolean };
  /** Vender también con revendedores (más oportunidades; se quedan con una parte). */
  revendedores: boolean;
  /** Semanas-ingeniero comprometidas en adaptaciones obligatorias o a medida. */
  aMedidaPendiente: number;
  /** 0–100: cuánto se atrasó el sistema en actualizaciones (impuestos, normas, versiones) por falta de programadores. */
  desactualizacion: number;
  clientes: ClienteLicencia[];
  proyectos: ProyectoImplementacion[];
  oportunidades: OportunidadLicencia[];
  caida: number;
  gigante: number;
  /** Clientes que se pasaron a la nube por un evento (acelera la caída del mercado). */
  nube: number;
  costoAnuncios: number;
  semana: { leads: number; oportunidades: number; cierres: number; perdidas: number; licencias: Centavos; servicios: Centavos; horasHechas: number; horasPedidas: number };
  meses: MesLicencias[];
  mesActual: MesLicencias;
}

// App de consumo (S3)
export interface CohorteApp {
  semana: number;
  suscriptores: number;
  /** Lo que paga cada suscriptor por mes (anual: el precio del año dividido 12). */
  precioMes: Centavos;
  anual: boolean;
}

export interface MesApp {
  instalaciones: number;
  instalacionesPagas: number;
  nuevos: number;
  bajas: number;
  suscriptoresInicio: number;
  mrrInicio: Centavos;
  mrrPerdido: Centavos;
  gastoAdquisicion: Centavos;
  comisionTienda: Centavos;
  ventasBrutas: Centavos;
}

export interface EstadoApp {
  tipo: 'app';
  funciones: FuncionProducto[];
  hojaDeRuta: string[];
  deudaTecnica: number;
  velocidad: number;
  asignacionDeuda: number;
  /** 0–100: cuánto se atrasó la app en actualizaciones (versiones nuevas de los sistemas, celulares nuevos). */
  desactualizacion: number;
  precios: {
    mensual: Centavos;
    /** Precio del plan anual (se cobra todo junto). */
    anual: Centavos;
    prueba: 'ninguna' | 'prueba7' | 'gratis';
    /** Mostrar publicidad a los usuarios gratis. */
    publicidad: boolean;
  };
  /** Cuánto insistís con notificaciones: suben las conversiones, bajan las reseñas (0..1). */
  notificaciones: number;
  cohortes: CohorteApp[];
  usuariosGratis: number;
  /** Calificación en la tienda (1 a 5) y cantidad de reseñas. */
  calificacion: number;
  resenas: number;
  /** Semanas que quedan de app destacada en la tienda. */
  destacada: number;
  /** Semanas que quedan de un momento viral. */
  viral: number;
  caida: number;
  disponibilidad: number[];
  costoAnuncios: number;
  gigante: number;
  /** Cambio de comisión de la tienda (puntos que se suman o restan). */
  ajusteComision: number;
  /** Facturación bruta de los últimos 12 meses en dólares (para saber si pagás la comisión chica). */
  ventasAnualesUSD: number;
  semana: { instalaciones: number; pagas: number; organicas: number; recomendaciones: number; pruebas: number; nuevos: number; bajas: number; mrrNuevo: Centavos; mrrPerdido: Centavos; activos: number };
  meses: MesApp[];
  mesActual: MesApp;
}

export interface EstadoHogar {
  tipo: 'hogar';
  sucursales: Sucursal[];
  precios: {
    margenEquipo: number; // sobre el costo del equipo
    manoDeObra: Centavos; // por instalación (moneda corriente)
    visita: Centavos; // visita técnica / diagnóstico
    service: Centavos; // reparación promedio
    recargoUrgencia: number;
    abonoAnual: Centavos; // contrato de mantenimiento
    garantiaExtendida: Centavos;
  };
  stock: {
    equipos: number;
    costoPromedio: Centavos; // por equipo, moneda local corriente
    pedidos: { cantidad: number; semanasRestantes: number; costoUnitario: Centavos }[];
    objetivo: number; // reponer automáticamente hasta esta cantidad
  };
  contratos: number; // contratos de mantenimiento activos
  garantiasActivas: number;
  calefaccion: { estado: 'no' | 'capacitando' | 'si'; semanasRestantes: number };
  camionetasDeTecnicos: boolean;
  alianza: null | { nombre: string; restantes: number; descuento: number; diasCobro: number; semanasRestantes: number };
  /** Cobros pendientes de la constructora (para el riesgo de que no pague). */
  porCobrarAlianza: Centavos;
  resenas: { promedio: number; cantidad: number };
  esperaDias: number;
  semana: {
    pedidos: number;
    presupuestos: number;
    aceptados: number;
    instalaciones: number;
    services: number;
    urgencias: number;
    mantenimientos: number;
    calefaccion: number;
    perdidos: number;
    capacidadDias: number;
    usoDias: number;
    sinStock: number;
    reclamos: number;
    ticketPromedio: Centavos;
  };
  mesActual: { presupuestos: number; aceptados: number; reclamos: number; trabajos: number; ingresoContratos: Centavos; ingresoTotal: Centavos };
  meses: { presupuestos: number; aceptados: number; reclamos: number; trabajos: number; ingresoContratos: Centavos; ingresoTotal: Centavos }[];
}

// Gastronomía (restaurante)
export interface PlatoEnCarta {
  id: string;
  precio: Centavos; // moneda corriente
  activo: boolean;
}

export interface Local {
  id: string;
  nombre: string;
  ciudadId: string;
  ubicacion: string;
  estado: 'enObra' | 'habilitando' | 'abierto';
  semanasRestantes: number;
  semanaApertura: number;
  mesas: number; // cubiertos (sillas)
  alquilerMensual: Centavos; // moneda corriente
  alquilerPorcentaje: number; // en shoppings: parte de las ventas
  horario: 'cena' | 'almuerzoYCena';
  dias: 6 | 7;
  cocinerosPorTurno: number;
  mozosPorTurno: number;
  /** El encargado ajusta cocineros y mozos por turno según la demanda. */
  dotacionAuto: boolean;
  /** Demanda promedio del turno más cargado (cubiertos por turno), suavizada. */
  demandaTurno: number;
  delivery: boolean;
  menuDelDia: boolean;
  ambientacion: number; // 0..100, se gasta con el tiempo
  resenas: { promedio: number; cantidad: number };
  conocimiento: number; // cuánta gente de la zona lo conoce (0..1)
  obrasEnLaCalle: number; // semanas
  clausura: number; // semanas cerrado por inspección
  semanasParaRenovar: number; // contrato de alquiler
  mercadoId: string;
  semana: { cubiertos: number; cubiertosAlmuerzo: number; cubiertosCena: number; delivery: number; perdidos: number; ventas: Centavos; costoComida: Centavos; capacidadCubiertos: number; ocupacion: number; ticket: Centavos };
  mes: { ventas: Centavos; costoComida: Centavos; personal: Centavos; alquiler: Centavos; otros: Centavos; cubiertos: number };
  ebitdaMeses: Centavos[]; // últimos 12 meses
}

export interface EstadoGastronomia {
  tipo: 'gastronomia';
  nicho: string;
  locales: Local[];
  carta: PlatoEnCarta[];
  precioMenuDelDia: Centavos;
  cubierto: Centavos; // cargo por persona
  proveedores: 'economico' | 'estandar' | 'premium';
  plazoProveedores: 7 | 15 | 30;
  cocinaCentral: { estado: 'no' | 'enObra' | 'operando'; semanasRestantes: number };
  /** Precio de los ingredientes respecto del año base (sube con la inflación de alimentos). */
  indiceIngredientes: number;
  apps: { comision: number };
  semana: { cubiertos: number; delivery: number; ventas: Centavos; costoComida: Centavos; perdidos: number };
  mesActual: { cubiertos: number; ventasComida: Centavos; costoComida: Centavos; personal: Centavos };
  meses: { cubiertos: number; ventasComida: Centavos; costoComida: Centavos; personal: Centavos }[];
}

// Alarmas y monitoreo (H2)
export interface CarteraAlarmas {
  hogares: number;
  comercios: number;
  /** Cuentas que suman cámaras. */
  camaras: number;
  /** Cuentas que suman respuesta con guardia. */
  guardia: number;
}

export interface CiudadAlarmas {
  id: string;
  ciudadId: string;
  estado: 'habilitando' | 'operando';
  semanasHabilitacion: number;
  /** Zonas de la ciudad que cubrís: más mercado, más viaje y más móviles para la respuesta con guardia. */
  zonas: number;
  /** Móviles de respuesta con guardias (0 = no ofrecés respuesta con guardia en esta ciudad). */
  moviles: number;
  alquilerMensual: Centavos;
  mercadoId: string;
  cartera: CarteraAlarmas;
  /** Ventas que esperan que las instalen. */
  pendientes: { hogares: number; comercios: number; camaras: number };
  /** Respuesta con guardia: minutos que tarda en llegar un móvil (promedio). */
  llegadaMin: number;
}

/** Abonados que todavía están en su permanencia mínima. */
export interface PermanenciaAlarmas {
  semanaFin: number;
  ciudadId: string;
  hogares: number;
  comercios: number;
}

export interface MesAlarmas {
  altas: number;
  bajas: number;
  abonadosInicio: number;
  /** Abono mensual total al empezar el mes y el que se perdió por bajas. */
  rmrInicio: Centavos;
  rmrPerdido: Centavos;
  abonos: Centavos;
  instalaciones: Centavos;
  /** Equipos, comisiones y materiales de las instalaciones del mes. */
  costoInstalaciones: Centavos;
  gastoAdquisicion: Centavos;
  multas: Centavos;
  falsas: number;
  robos: number;
}

export interface EstadoAlarmas {
  tipo: 'alarmas';
  ciudades: CiudadAlarmas[];
  /** Precios para los clientes nuevos. */
  precios: {
    instalacionHogar: Centavos;
    instalacionComercio: Centavos;
    abonoHogar: Centavos;
    abonoComercio: Centavos;
    camaras: Centavos;
    guardia: Centavos;
    /** Meses de permanencia mínima (si se van antes, pagan una multa). */
    permanencia: 0 | 12 | 24 | 36;
  };
  /** Lo que paga hoy la cartera (promedio): cambia cuando entran abonados nuevos o cuando aplicás un aumento. */
  abonoCartera: { hogar: Centavos; comercio: Centavos; camaras: Centavos; guardia: Centavos };
  vendeA: { hogares: boolean; comercios: boolean };
  central: { tipo: 'tercerizada' | 'propia'; obraSemanas: number };
  permanencias: PermanenciaAlarmas[];
  resenas: { promedio: number; cantidad: number };
  /** Minutos promedio que tarda la central en verificar una señal y avisar (suavizado). */
  respuestaMin: number;
  /** Falsas alarmas por cuenta por mes (suavizado). */
  falsasPorCuenta: number;
  /** Equipos instalados en comodato este mes (se suman a los bienes al cerrar el mes). */
  comodatoMes: Centavos;
  semana: {
    contactos: number;
    visitas: number;
    ventas: number;
    instalaciones: number;
    bajas: number;
    cancelaciones: number;
    senales: number;
    falsas: number;
    robos: number;
    robosEvitados: number;
    capacidadDias: number;
    usoDias: number;
  };
  meses: MesAlarmas[];
  mesActual: MesAlarmas;
}

// Comida rápida (G2)
export interface LocalRapido {
  id: string;
  nombre: string;
  ciudadId: string;
  ubicacion: string;
  formato: string;
  estado: 'enObra' | 'habilitando' | 'abierto';
  semanasRestantes: number;
  semanaApertura: number;
  alquilerMensual: Centavos;
  alquilerPorcentaje: number;
  /** Personas en la línea (cocina, caja y mostrador) en las horas pico y en el resto del día. */
  equipoPico: number;
  equipoValle: number;
  /** El encargado ajusta la gente por turno según la demanda. */
  dotacionAuto: boolean;
  delivery: boolean;
  resenas: { promedio: number; cantidad: number };
  conocimiento: number;
  clausura: number;
  /** Semanas con la calle rota (pasa menos gente). */
  obrasEnLaCalle: number;
  semanasParaRenovar: number;
  mercadoId: string;
  semana: {
    pedidos: number;
    perdidos: number;
    delivery: number;
    autoservicio: number;
    ventas: Centavos;
    costoComida: Centavos;
    /** Minutos de espera en la hora pico y pedidos por hora: lo que llega y lo que se puede despachar. */
    esperaPico: number;
    demandaPicoHora: number;
    capacidadPicoHora: number;
    ticket: Centavos;
  };
  mes: { ventas: Centavos; costoComida: Centavos; personal: Centavos; alquiler: Centavos; otros: Centavos; pedidos: number };
  ebitdaMeses: Centavos[];
}

/** Un local de un franquiciado: lo pone y lo maneja otro; vos cobrás regalías. */
export interface FranquiciaRapida {
  id: string;
  franquiciado: string;
  ciudadId: string;
  formato: string;
  ubicacion: string;
  estado: 'enObra' | 'abierto';
  semanasRestantes: number;
  /** Qué tan bien lo maneja (0–100): cae si nadie lo supervisa. */
  calidad: number;
  /** Ventas de la última semana y meses seguidos perdiendo plata. */
  ventasSemana: Centavos;
  mesesPerdiendo: number;
  semanaApertura: number;
}

export interface MesRapida {
  pedidos: number;
  ventasComida: Centavos;
  costoComida: Centavos;
  personal: Centavos;
  regalias: Centavos;
  derechos: Centavos;
  ventasRed: Centavos;
}

export interface EstadoRapida {
  tipo: 'rapida';
  locales: LocalRapido[];
  /** Precio de cada producto (moneda corriente) y si está en la carta. */
  carta: PlatoEnCarta[];
  precioAgrandado: Centavos;
  /** Promo de los días flojos: descuento en los combos dos días por semana. */
  promo: { activa: boolean; descuento: number };
  /** Cuánto más caro se cobra en las apps de delivery (para cubrir la comisión). */
  recargoApps: number;
  proveedores: 'economico' | 'estandar' | 'premium';
  indiceIngredientes: number;
  apps: { comision: number };
  franquicias: {
    manual: 'no' | 'escribiendo' | 'listo';
    semanasManual: number;
    /** Si estás vendiendo franquicias, a qué precio y con qué exigencia elegís a los franquiciados. */
    abiertas: boolean;
    derecho: Centavos;
    regalias: number;
    exigencia: 'baja' | 'media' | 'alta';
    locales: FranquiciaRapida[];
    /** Interesados que esperan respuesta (se firman solos si las franquicias están abiertas). */
    cerradas: number;
  };
  semana: { pedidos: number; perdidos: number; delivery: number; ventas: Centavos; costoComida: Centavos; regalias: Centavos };
  mesActual: MesRapida;
  meses: MesRapida[];
}

// Supermercado (C1)
export interface LocalSuper {
  id: string;
  nombre: string;
  ciudadId: string;
  ubicacion: string;
  formato: string;
  estado: 'enObra' | 'habilitando' | 'abierto';
  semanasRestantes: number;
  semanaApertura: number;
  alquilerMensual: Centavos;
  /** Cajas abiertas en la hora pico (el resto del día, la mitad). */
  cajasPico: number;
  cajasAuto: boolean;
  seguridad: 'nada' | 'camaras' | 'guardia';
  /** Mercadería en góndola y depósito, a costo. */
  stock: Centavos;
  resenas: { promedio: number; cantidad: number };
  conocimiento: number;
  clausura: number;
  obrasEnLaCalle: number;
  semanasParaRenovar: number;
  mercadoId: string;
  semana: {
    ventas: Centavos;
    compras: number;
    ticket: Centavos;
    costo: Centavos;
    merma: Centavos;
    robo: Centavos;
    /** Parte de lo que se quiso comprar y no estaba en la góndola. */
    quiebre: number;
    /** Compras por hora en la hora pico, las que pueden pasar las cajas y minutos de fila. */
    demandaPicoHora: number;
    capacidadPicoHora: number;
    esperaPico: number;
    perdidos: number;
    participacion: number;
    calidad: number;
  };
  mes: { ventas: Centavos; costo: Centavos; merma: Centavos; personal: Centavos; alquiler: Centavos; otros: Centavos; compras: number };
  ebitdaMeses: Centavos[];
}

export interface MesSuper {
  ventas: Centavos;
  costo: Centavos;
  merma: Centavos;
  compras: number;
  personal: Centavos;
}

export interface EstadoSuper {
  tipo: 'super';
  locales: LocalSuper[];
  /** Precio de cada categoría respecto del precio de referencia del mercado (1 = igual). */
  precios: Record<string, number>;
  surtido: 'acotado' | 'normal' | 'amplio';
  stockPolitica: 'justo' | 'normal' | 'holgado';
  horario: 'reducido' | 'normal' | 'extendido';
  /** Días a los que le pagás a los proveedores (30, 45 o 60) y semanas que te exigen pagar al contado. */
  plazoProveedores: number;
  contadoSemanas: number;
  ofertas: { activa: boolean; descuento: number };
  puntos: { activo: boolean; semanas: number };
  marcasPropias: { estado: 'no' | 'desarrollando' | 'si'; semanas: number };
  centro: { estado: 'no' | 'enObra' | 'si'; semanas: number; stock: Centavos };
  /** Índice de los precios de los proveedores respecto de la referencia (sube con la inflación de alimentos). */
  indiceProveedores: number;
  semana: { ventas: Centavos; costo: Centavos; merma: Centavos; compras: number; perdidos: number };
  mesActual: MesSuper;
  meses: MesSuper[];
}

// Tienda de ropa (C2)
export interface LocalRopa {
  id: string;
  nombre: string;
  ciudadId: string;
  ubicacion: string;
  estado: 'enObra' | 'habilitando' | 'abierto';
  semanasRestantes: number;
  semanaApertura: number;
  alquilerMensual: Centavos;
  alquilerPorcentaje: number;
  /** Vidriera: 1 recién armada; se gasta con las semanas. */
  vidriera: number;
  resenas: { promedio: number; cantidad: number };
  conocimiento: number;
  clausura: number;
  obrasEnLaCalle: number;
  semanasParaRenovar: number;
  mercadoId: string;
  semana: {
    peatones: number;
    entran: number;
    compran: number;
    prendas: number;
    basicos: number;
    moda: number;
    ventas: Centavos;
    costo: Centavos;
    /** Parte de los que querían algo y no encontraron su talle o color. */
    sinTalle: number;
    /** Clientes que se fueron sin comprar porque el local estaba lleno (probadores y caja). */
    lleno: number;
    atencion: number;
  };
  mes: { ventas: Centavos; costo: Centavos; personal: Centavos; alquiler: Centavos; otros: Centavos; prendas: number };
  ebitdaMeses: Centavos[];
}

/** Prendas en stock de una línea y lo que costaron en total. */
export interface LineaStockRopa {
  unidades: number;
  valor: Centavos;
}

export interface PedidoRopa {
  id: string;
  /** Temporada para la que se compró (número correlativo) y de dónde viene. */
  temporada: number;
  origen: 'taller' | 'importado' | 'mayorista' | 'reposicion';
  basicos: number;
  moda: number;
  costoBasico: Centavos;
  costoModa: Centavos;
  semanaLlegada: number;
  /** Lo pagado de seña (queda como mercadería en camino). */
  sena: Centavos;
}

export interface TemporadaRopa {
  n: number;
  /** 'oi' otoño-invierno, 'pv' primavera-verano. */
  nombre: 'oi' | 'pv';
  semanaInicio: number;
  /** Qué tanto gustó la moda (1 = lo normal); se sabe a las pocas semanas. */
  acierto: number;
  revelado: boolean;
  /** Sin colección propia: se le compra a mayoristas de a poco. */
  deMayorista: boolean;
  modaComprada: number;
  modaVendida: number;
  basicosVendidos: number;
  ventas: Centavos;
  liquidado: number;
  perdidaOutlet: Centavos;
}

export interface MesRopa {
  ventas: Centavos;
  costo: Centavos;
  prendas: number;
  /** Prendas que se pedirían en una semana común (sin fiestas ni rebajas, a precio de lista, colección "normal"). */
  pedidas: number;
  personal: Centavos;
  rebajas: Centavos;
}

export interface EstadoRopa {
  tipo: 'ropa';
  locales: LocalRopa[];
  /** Precio de lista de cada línea (moneda corriente). */
  precios: { basico: Centavos; moda: Centavos };
  rebajas: { descuento: number; liquidacion: number; adelantadas: boolean };
  proveedor: 'taller' | 'importado';
  stock: { basicos: LineaStockRopa; moda: LineaStockRopa };
  pedidos: PedidoRopa[];
  temporada: TemporadaRopa;
  /** Plan de compra de la próxima temporada (prendas). Con `auto`, el encargado de compras lo calcula. */
  plan: { auto: boolean; basicos: number; moda: number; pedido: boolean };
  curva: { sistema: boolean; semanasDatos: number };
  vidrieraAuto: boolean;
  historiaTemporadas: TemporadaRopa[];
  semana: { ventas: Centavos; costo: Centavos; prendas: number; entran: number; compran: number };
  mesActual: MesRopa;
  meses: MesRopa[];
}

// ---------- Marca propia online (E2) ----------

export interface ProductoOnline {
  id: string;
  /** En desarrollo (fórmula, registro, fotos), a la venta o sacado del catálogo. */
  estado: 'desarrollo' | 'activo' | 'pausado';
  semanasDesarrollo: number;
  precio: Centavos;
  stock: { unidades: number; valor: Centavos };
  resenas: { promedio: number; cantidad: number };
  /** Última semana: unidades que se quisieron comprar y las que se vendieron. */
  pedidas: number;
  vendidas: number;
  /** Unidades que se piden en una semana común (promedio móvil; para planear el stock). */
  ritmo: number;
  /** Semanas seguidas sin stock. */
  sinStock: number;
  /** Semanas que le quedan a un lote fallado (se devuelve mucho más). */
  loteFallado: number;
  /** Para no avisar dos veces que no alcanzó la caja para el lote. */
  avisoCaja: boolean;
}

export interface PedidoLaboratorio {
  id: string;
  productoId: string;
  origen: 'local' | 'exterior';
  unidades: number;
  costoUnitario: Centavos;
  semanaLlegada: number;
  /** Lo pagado por adelantado (queda como mercadería en camino). */
  adelanto: Centavos;
}

export interface CanalSemanaOnline {
  visitas: number;
  gasto: Centavos;
  /** Lo que costó, en la subasta, la última visita que se compró. */
  ultima: Centavos;
  maximo: number;
}

export interface SemanaOnline {
  visitasPagas: number;
  visitasOrganicas: number;
  visitasMarketplace: number;
  conversion: number;
  pedidosNuevos: number;
  recompras: number;
  pedidosSuscripcion: number;
  pedidosMarketplace: number;
  unidades: number;
  pedidas: number;
  ventas: Centavos;
  devoluciones: Centavos;
  unidadesDevueltas: number;
  envios: Centavos;
  costo: Centavos;
  /** Días que tarda en llegar un pedido. */
  demora: number;
  /** Parte de las consultas que se contestan bien. */
  atencion: number;
  oferta: boolean;
  canales: Record<string, CanalSemanaOnline>;
}

export interface MesOnline {
  ventas: Centavos;
  costo: Centavos;
  envios: Centavos;
  devoluciones: Centavos;
  comisiones: Centavos;
  anuncios: Centavos;
  pedidos: number;
  pedidosNuevos: number;
  recompras: number;
  unidades: number;
  visitas: number;
  marketplace: number;
}

export interface EstadoOnline {
  tipo: 'online';
  productos: ProductoOnline[];
  pedidos: PedidoLaboratorio[];
  laboratorio: 'local' | 'exterior';
  envio: 'cliente' | 'desde' | 'gratis';
  devoluciones: 'estricta' | 'normal' | 'generosa';
  /** Depósito tercerizado o propio (mientras se instala, sigue el tercerizado). */
  logistica: 'tercerizada' | 'propia';
  semanasInstalacion: number;
  marketplace: boolean;
  email: boolean;
  suscripcion: { activa: boolean; descuento: number };
  /** Descuento en las fechas de ofertas (Black Friday, Hot Sale). */
  descuentoOfertas: number;
  /** El encargado de stock pide solo; cobertura: semanas de ventas que quiere tener (además de lo que tarda el laboratorio). */
  compras: { auto: boolean; cobertura: number };
  /** Clientes que compraron y pueden volver; suscriptores; los que compraron alguna vez. */
  clientes: number;
  suscriptores: number;
  totalClientes: number;
  /** Efectos que duran unas semanas (eventos). */
  efectos: { costoAnuncios: number; semanasCostoAnuncios: number; medicion: number; viral: number; viralProducto: string; huelga: number; copia: number; recargoImportacion: number };
  semana: SemanaOnline;
  mesActual: MesOnline;
  meses: MesOnline[];
}

// ---------------- Industria (familia 4) ----------------

export interface ProductoIndustria {
  id: string;
  /** activo: se fabrica y se vende · desarrollo: en ensayos o muestras · pausado: fuera del catálogo. */
  estado: 'activo' | 'desarrollo' | 'pausado';
  /** Semanas que faltan de desarrollo; −1 si nunca se desarrolló. */
  semanasDesarrollo: number;
  /** Precio de lista de la fábrica. */
  precio: Centavos;
  /** Producto terminado en el depósito (a costo de materiales). */
  stock: { unidades: number; valor: Centavos };
  /** Insumo principal en el depósito (kits o tela para tantas unidades). */
  insumo: { unidades: number; valor: Centavos };
  /** Unidades por semana que se quieren fabricar (modo stock, plan manual). */
  plan: number;
  /** Ventas por semana sin las épocas del año (promedio que se va ajustando). */
  ritmo: number;
  fabricadas: number;
  vendidas: number;
  pedidas: number;
  sinStock: number;
  /** Para no avisar dos veces que no alcanzó la caja. */
  avisoCaja: boolean;
}

export interface LineaIndustria {
  id: string;
  tipo: 'manual' | 'automatica';
  /** Semanas que faltan de obra (0 = funcionando). */
  semanasObra: number;
  /** Desgaste de las máquinas (0 nuevas · 1 muy gastadas): más fallas y más roturas. */
  desgaste: number;
  /** Semanas que sigue parada por una rotura. */
  parada: number;
}

export interface CompraInsumo {
  id: string;
  productoId: string;
  unidades: number;
  costoUnitario: Centavos;
  semanaLlegada: number;
  /** Lo pagado al encargar (queda como mercadería en camino). */
  adelanto: Centavos;
  abastecimiento: string;
}

export interface PedidoCliente {
  id: string;
  cliente: string;
  productoId: string;
  unidades: number;
  /** Precio por unidad (si el cliente manda los kits, es lo que paga por armarlos). */
  precio: Centavos;
  semanaEntrega: number;
  /** Hasta cuándo se puede aceptar (si está ofrecido). */
  vence: number;
  estado: 'ofrecido' | 'aceptado' | 'entregado' | 'cancelado' | 'rechazado' | 'vencido';
  /** Si es urgente (paga más, con menos plazo). */
  urgente: boolean;
  multas: Centavos;
}

export interface SemanaIndustria {
  /** Minutos de trabajo disponibles y usados. */
  minutosDisponibles: number;
  minutosUsados: number;
  fabricadas: number;
  vendidas: number;
  pedidas: number;
  ventas: Centavos;
  costoMateriales: Centavos;
  garantias: Centavos;
  energia: Centavos;
  fallas: number;
  /** Parte de la gente que hace falta en las líneas que hay de verdad. */
  dotacion: number;
  temporada: 'alta' | 'normal' | 'baja';
  porCanal: Record<string, number>;
}

export interface MesIndustria {
  ventas: Centavos;
  costoMateriales: Centavos;
  garantias: Centavos;
  energia: Centavos;
  sueldosPlanta: Centavos;
  unidades: number;
  fabricadas: number;
  fallas: number;
  minutosDisponibles: number;
  minutosUsados: number;
  pedidosEntregados: number;
  pedidosATiempo: number;
  liquidado: Centavos;
}

export interface EstadoIndustria {
  tipo: 'industria';
  /** stock: marca propia (se fabrica para vender) · pedido: se fabrica lo que encargan otras marcas. */
  modo: 'stock' | 'pedido';
  arranque: string;
  lineas: LineaIndustria[];
  turnos: 1 | 2 | 3;
  mantenimiento: boolean;
  control: 'basico' | 'normal' | 'estricto';
  abastecimiento: string;
  /** Semanas que faltan para fabricar tus piezas (si se está instalando). */
  semanasIntegracion: number;
  integrado: boolean;
  /** Precio de las materias primas (1 = el de referencia) y la cobertura contratada. */
  materias: Partial<Record<string, number>>;
  cobertura: { fraccion: number; precios: Partial<Record<string, number>>; semanas: number; renovar: boolean };
  productos: ProductoIndustria[];
  compras: CompraInsumo[];
  pedidos: PedidoCliente[];
  canales: Record<string, { estado: 'no' | 'negociando' | 'activo'; semanas: number }>;
  autoAceptar: boolean;
  /** El jefe de planta arma el plan solo; cobertura: semanas de ventas que quiere tener en stock. */
  plan: { auto: boolean; cobertura: number };
  comprasAuto: boolean;
  /** Lo que se sabe de la fábrica entre los clientes: calidad y entregas a tiempo (0..1). */
  reputacion: number;
  /** Fallas en garantía de los últimos meses (parte de lo vendido). */
  tasaFallas: number;
  /** Efectos que duran unas semanas (eventos): huelga, corte de energía, retiro de producto, descuento que exige una cadena,
   *  norma nueva (certificación), arancel extra a los insumos, cambio de moda e importaciones baratas. */
  efectos: { huelga: number; corte: number; retiro: number; descuentoCadena: number; semanasDescuento: number; certificacion: number; arancel: number; moda: number; semanasModa: number; importados: number };
  /** Galpón: cuántas líneas entran y el alquiler por mes (dólares de 2026); semanas de obra si se está ampliando. */
  galpon: { maxLineas: number; alquilerUSD: number; semanasObra: number };
  semana: SemanaIndustria;
  mesActual: MesIndustria;
  meses: MesIndustria[];
}

// ---------------- Biotecnología ----------------

export interface ResultadoEtapaBiotec {
  etapa: string;
  semana: number;
  exito: boolean;
  /** Qué tan claro salió: un resultado fuerte convence más (más chances en la etapa siguiente y más ventas). */
  fuerza: 'fuerte' | 'justo' | null;
  /** Probabilidad que tenía. */
  probabilidad: number;
}

/** Un acuerdo con una farmacéutica (o una empresa grande de equipos médicos) por un candidato. */
export interface AcuerdoBiotec {
  /** licencia: el socio sigue y paga todo (vos cobrás al firmar, hitos y regalías) · sociedad: comparten costos y
   *  ganancias · venta: se lo queda el socio por un pago único. */
  tipo: 'licencia' | 'sociedad' | 'venta';
  socio: string;
  semana: number;
  inicial: Centavos;
  /** Pago por cada etapa que sale bien (id de la etapa → monto). */
  hitos: Record<string, Centavos>;
  regalia: number;
  /** En sociedad: parte de los costos y de las ganancias que pone el socio. */
  parteSocio: number;
}

export interface OfertaBiotec extends AcuerdoBiotec {
  id: string;
  candidatoId: string;
  vence: number;
  /** Lo que vale el acuerdo para vos (esperado, traído a hoy), para comparar con seguir solo. */
  valorEsperado: Centavos;
}

export interface CandidatoBiotec {
  id: string;
  /** Código del candidato (como en la industria: letras de la empresa y un número). */
  nombre: string;
  indicacion: string;
  /** Índice de la etapa en curso dentro de las etapas que le tocan (las de alto riesgo solo si corresponde). */
  etapa: number;
  estado: 'activo' | 'pausado' | 'fracasado' | 'abandonado' | 'mercado' | 'vendido';
  /** Semanas de trabajo hechas y necesarias en la etapa en curso. */
  avance: number;
  semanasEtapa: number;
  /** Costo externo de la etapa en curso (fijado al empezarla) y lo ya gastado. */
  costoEtapa: Centavos;
  gastado: Centavos;
  diseno: 'chico' | 'normal' | 'grande';
  /** Cómo salió la etapa anterior: multiplica las chances de la que sigue y, al final, las ventas. */
  impulso: number;
  resultados: ResultadoEtapaBiotec[];
  /** Semana en que se presentó la patente (vence a los 20 años). */
  patente: number;
  /** Viene de tu universidad: paga una regalía y parte de las licencias. */
  universidad: boolean;
  /** Países donde está aprobado (semana de aprobación). */
  aprobado: Partial<Record<PaisId, number>>;
  /** Trámites de aprobación en otro país. */
  tramites: { pais: PaisId; avance: number; semanas: number; costo: Centavos; gastado: Centavos }[];
  acuerdo: AcuerdoBiotec | null;
  /** Adopción en cada país (0..1 del techo) y lo que se lleva vendido (dispositivos: hospitales con el equipo). */
  adopcion: Partial<Record<PaisId, number>>;
  instalados: Partial<Record<PaisId, number>>;
  /** Precio por año de tratamiento (medicamentos) o del equipamiento (dispositivos), y del descartable. */
  precio: Partial<Record<PaisId, Centavos>>;
  precioDescartable: Partial<Record<PaisId, Centavos>>;
  /** Competidores que llegaron antes con algo parecido (1 = nadie; baja el techo). */
  competencia: number;
  /** Semanas que sigue frenado (efecto adverso, pocos pacientes, pedido de la agencia) y por qué. */
  frenado: number;
  motivoFrenado: string;
  /** Multiplica la probabilidad de la etapa en curso por algo que pasó en ella (un evento). */
  ajusteEtapa: number;
  /** Cómo lo recibieron médicos y hospitales frente a lo que ya existe (se sabe al aprobarlo; multiplica el techo). */
  acogida?: number;
}

export interface MesBiotec {
  investigacion: Centavos;
  ventas: Centavos;
  licencias: Centavos;
  regalias: Centavos;
  /** Pacientes en tratamiento (medicamentos) u hospitales con el equipo (dispositivos), al cierre. */
  unidades: number;
  descartables: number;
}

export interface EstadoBiotec {
  tipo: 'biotec';
  arranque: string;
  /** Lugar de trabajo: cuántos científicos entran, alquiler (US$ de 2026) y semanas de obra si se está mudando. */
  laboratorio: { id: string; maxCientificos: number; alquilerUSD: number; porPuesto: boolean; semanasObra: number };
  candidatos: CandidatoBiotec[];
  ofertas: OfertaBiotec[];
  /** Asesores buscando un socio para un candidato, hasta tal semana. */
  buscandoSocio: { candidatoId: string; hasta: number } | null;
  /** Hacia dónde apuntan los científicos libres (grupo de indicaciones). */
  enfoque: string;
  /** Lo que lleva acumulado la búsqueda de candidatos nuevos (al llegar a 1 aparece uno). */
  plataforma: number;
  siguienteNumero: number;
  /** El último resultado (para el "día del resultado"). */
  ultimoResultado: { candidatoId: string; semana: number; exito: boolean; etapa: string } | null;
  /** Lo que se dice de la empresa entre médicos, fondos y farmacéuticas (0..1). */
  reputacion: number;
  /** Lo gastado esta semana en investigación y lo vendido (para la pantalla). */
  semana: { investigacion: Centavos; ventas: Centavos; regalias: Centavos };
  mesActual: MesBiotec;
  meses: MesBiotec[];
}

// ---------------- Consultoras y agencias (servicios profesionales) ----------------

export interface PropuestaServicio {
  id: string;
  cliente: string;
  /** Si es un cliente que vuelve, su id. */
  clienteId: string | null;
  tipo: string;
  origen: ClienteServicio;
  /** Horas totales del proyecto (por mes, si es una cuenta o un equipo dedicado). */
  horas: number;
  /** Semanas que dura (meses de contrato, si es recurrente). */
  duracion: number;
  /** Horas de preparación que faltan y las totales (las hacen gerentes y seniors, sin cobrarlas). */
  prepFaltan: number;
  prepTotal: number;
  estado: 'preparando' | 'presentada';
  /** Semanas desde que se presentó, y las que tarda el cliente en decidir. */
  semanasEspera: number;
  semanasDecision: number;
  /** Semanas que llevás preparándola (si pasan muchas, el cliente elige a otro). */
  semanasPreparando: number;
}

export interface ProyectoServicio {
  id: string;
  clienteId: string;
  cliente: string;
  tipo: string;
  origen: ClienteServicio;
  cobro: CobroServicio;
  /** Cobra en dólares (cliente del exterior): los montos de abajo están en centavos de dólar. */
  enDolares: boolean;
  recurrente: boolean;
  /** Horas presupuestadas (por mes, si es recurrente). */
  horasPresupuestadas: number;
  /** Las que de verdad lleva (no se sabe hasta que se pasa). */
  horasNecesarias: number;
  /** Horas hechas (en el mes, si es recurrente). */
  horasHechas: number;
  horasPasadas: number;
  mezcla: Record<NivelServicio, number>;
  /** Semanas que debería durar (o meses de contrato) y semana de inicio. */
  semanasPlan: number;
  semanaInicio: number;
  /** Tarifa por hora acordada por nivel (moneda del proyecto). */
  tarifas: Record<NivelServicio, Centavos>;
  /** Precio cerrado (fijo o por resultado) o abono mensual (moneda del proyecto). */
  monto: Centavos;
  facturado: Centavos;
  /** Calidad del trabajo (0–100): sube si cada tarea la hace el nivel que corresponde. */
  calidad: number;
  satisfaccion: number;
  /** Recurrente: cuándo vence el contrato y cuándo se factura el próximo abono. */
  vence?: number;
  proximoAbono?: number;
  /** Agencia: inversión en medios por mes que compra la agencia y le cobra al cliente (moneda local). */
  medios?: Centavos;
}

export interface ClienteServicioEstado {
  id: string;
  nombre: string;
  origen: ClienteServicio;
  satisfaccion: number;
  proyectos: number;
  /** Lo facturado en los últimos 12 meses (se recalcula cada mes). */
  facturado12: Centavos;
  facturadoMes: Centavos;
  historia: Centavos[];
  ultimaSemana: number;
}

export interface MesServicios {
  ganadas: number;
  perdidas: number;
  vencidas: number;
  ingresosPropios: Centavos;
  medios: Centavos;
  horasFacturables: number;
  horasDisponibles: number;
  horasPasadas: number;
  terminados: number;
  bajasCuentas: number;
  gastoAdquisicion: Centavos;
}

export interface EstadoServicios {
  tipo: 'servicios';
  /** Tarifa por hora de cada nivel (moneda local, clientes del país). */
  tarifas: Record<NivelServicio, Centavos>;
  /** Tarifa por hora para clientes del exterior, en dólares (software a medida desde la Argentina). */
  tarifasUSD: Record<NivelServicio, number>;
  /** Cómo cobrás los proyectos nuevos. */
  cobro: CobroServicio;
  /** Descuento que das para ganar propuestas. */
  descuento: number;
  especialidad: string | null;
  /** No te presentás a pedidos de menos horas que esto (0 = a todos). */
  minimoHoras: number;
  /** Lo que se dice de vos entre los clientes (0–100). */
  reputacion: number;
  /** Cuánto trabajo de juniors ya hace la IA (0–0,4): menos horas por proyecto y precios que bajan. */
  automatizacion: number;
  propuestas: PropuestaServicio[];
  proyectos: ProyectoServicio[];
  clientes: ClienteServicioEstado[];
  semana: {
    pedidos: number;
    ganadas: number;
    perdidas: number;
    ingresos: Centavos;
    /** Horas por nivel: las que se pueden facturar, las que pidieron los proyectos, las trabajadas y las de preparar propuestas. */
    horas: Record<NivelServicio, { disponibles: number; pedidas: number; facturables: number; preparacion: number }>;
    /** Horas que se hicieron con alguien de otro nivel (un junior haciendo trabajo de senior, un gerente haciendo planillas). */
    sustituidas: number;
    /** Calidad del trabajo de la semana (la del equipo menos lo que se pierde por sustituir y no dirigir). */
    calidad: number;
    /** Horas de los gerentes que no se facturan (vender y preparar propuestas). */
    libresGerentes: number;
  };
  /** Tipos de trabajo que aceptás (los pedidos de otros tipos se rechazan). */
  tiposActivos: string[];
  /** Agencia: comprás vos los anuncios de tus clientes (comisión completa y bonificación de los medios, pero ponés la plata antes de cobrar). */
  compraMedios: boolean;
  /** Aceleración de la IA por eventos (se suma a la tendencia del mundo). */
  iaExtra: number;
  /** Semanas que quedan de recorte de presupuestos de los clientes (llegan menos pedidos). */
  recorte: number;
  /** Pedidos extra por un evento (se suman a los de la semana siguiente). */
  pedidosExtra: number;
  mesActual: MesServicios;
  meses: MesServicios[];
}

// ---------------- Salud (centro médico y laboratorio) ----------------

export interface SedeSalud {
  id: string;
  nombre: string;
  ciudadId: string;
  /** Centro (con consultorios, o el laboratorio central) o punto de extracción (solo toma muestras). */
  tipo: 'centro' | 'punto';
  consultorios: number;
  estado: 'enObra' | 'habilitando' | 'abierta';
  semanasRestantes: number;
  /** Consultorios que se están sumando (obra de ampliación) y semanas que faltan. */
  ampliando: number;
  semanasAmpliacion: number;
  semanaApertura: number | null;
}

export interface EquipoSaludEstado {
  id: string;
  tipo: string;
  /** Prestado por el proveedor a cambio de comprarle los reactivos con recargo. */
  comodato: boolean;
  /** Semanas hasta que queda instalado. */
  semanasRestantes: number;
  /** Semanas que sigue roto. */
  roto: number;
  bienId: string | null;
  semanaCompra: number;
}

export interface ConvenioSalud {
  estado: 'no' | 'tramite' | 'si';
  semanasRestantes: number;
  /** Arancel que paga hoy respecto del de referencia (se atrasa con la inflación y se renegocia una vez por año). */
  ajuste: number;
}

/** Médicos que atienden por prestación (no son empleados): vienen unas horas por semana y se llevan parte de lo que facturan. */
export interface PrestadoresSalud {
  cantidad: number;
  /** Cuántos más querés (se buscan de a uno). */
  objetivo: number;
  semanasBusqueda: number;
  /** Lo que ganó cada uno el último mes (para ver si les conviene quedarse). */
  ingresoMes: Centavos;
}

export interface MesSalud {
  ingresos: Centavos;
  porPagador: Record<PagadorId, Centavos>;
  rechazado: Centavos;
  atendidas: number;
  demanda: number;
  /** Pacientes que se fueron a otro lado por la espera o porque no atendés eso. */
  perdidas: number;
  insumos: Centavos;
  honorarios: Centavos;
  derivado: Centavos;
  horasMedico: number;
  horasUsadas: number;
  satisfaccion: number;
}

export interface EstadoSalud {
  tipo: 'salud';
  sedes: SedeSalud[];
  equipos: EquipoSaludEstado[];
  /** Médicos de planta por especialidad (empleados con sueldo; el área "médicos" se arma con la suma). */
  planta: Record<string, number>;
  prestadores: Record<string, PrestadoresSalud>;
  /** Parte de lo que factura cada médico por prestación que se lleva él. */
  honorarios: number;
  convenios: Record<PagadorId, ConvenioSalud>;
  /** Precio para quien paga de su bolsillo, respecto del de referencia. */
  precio: number;
  horario: HorarioSalud;
  acreditacion: { estado: 'no' | 'enCurso' | 'vigente'; semanasRestantes: number };
  /** Lo que se dice del lugar (0–100) y satisfacción de los pacientes (0–100). */
  reputacion: number;
  satisfaccion: number;
  /** Pacientes esperando turno por prestación. */
  pendientes: Record<string, number>;
  /** Semanas que quedan de epidemia. */
  epidemia: number;
  /** Por cápita: afiliados de un seguro que se atienden con vos y lo que te paga por cada uno por mes. */
  capita: { afiliados: number; porAfiliado: Centavos } | null;
  semana: {
    porPrestacion: Record<string, { demanda: number; atendidas: number; capacidad: number; mezcla: Record<PagadorId, number>; enCasa: number }>;
    ingresos: Centavos;
    calidad: number;
    /** Semanas de espera promedio para un turno (centro) o días hasta entregar resultados (laboratorio). */
    espera: number;
    entrega: number;
    usoMedicos: number;
    usoConsultorios: number;
    usoEquipos: number;
    rechazo: number;
    pacientes: number;
  };
  mesActual: MesSalud;
  meses: MesSalud[];
}

// ---------------- Fintech y bancos ----------------

/** Préstamos dados en un mes, de un producto: cómo se van pagando y cuánto cae en mora. */
export interface CohorteCredito {
  id: string;
  producto: string;
  /** Semana del primer préstamo de la tanda (el mes de origen). */
  semana: number;
  anio: number;
  mes: number;
  otorgado: Centavos;
  prestamos: number;
  /** Tasa anual y plazo (semanas que faltan, promedio). */
  tasa: number;
  semanasRestantes: number;
  /** Probabilidad anual de no pagar de esta tanda, con la economía normal. */
  riesgo: number;
  /** Saldos: al día, con 1–30, 31–60 y más de 60 días de atraso (la "mora a 90" cuenta los dos últimos). */
  alDia: Centavos;
  mora30: Centavos;
  mora60: Centavos;
  mora90: Centavos;
  castigado: Centavos;
  recuperado: Centavos;
  interesCobrado: Centavos;
  /** La peor mora a 90 días que tuvo, como parte de lo prestado. */
  pico90: number;
}

export interface PoliticaCredito {
  activo: boolean;
  puntajeMinimo: number;
  /** Tasa anual que cobrás. */
  tasa: number;
  plazoMeses: number;
}

export type Cobranza = 'amable' | 'firme' | 'agresiva';

export interface FondeoEstado {
  id: 'linea' | 'fideicomiso';
  estado: 'no' | 'tramite' | 'si';
  semanasRestantes: number;
  limite: Centavos;
  usado: Centavos;
  tasa: number;
  /** Te lo cortaron: hay que devolverlo en estas semanas. */
  cortado: number;
}

export interface SucursalBanco {
  id: string;
  nombre: string;
  ciudadId: string;
  estado: 'enObra' | 'abierta';
  semanasRestantes: number;
}

export interface MesFintech {
  otorgado: Centavos;
  solicitudes: number;
  aprobadas: number;
  rechazadasCapacidad: number;
  sinFondeo: Centavos;
  intereses: Centavos;
  cargos: Centavos;
  comisiones: Centavos;
  costoFondeo: Centavos;
  incobrables: Centavos;
  castigos: Centavos;
  recuperos: Centavos;
  tpv: Centavos;
  fraude: Centavos;
  costoRed: Centavos;
  comerciosNuevos: number;
  comerciosBajas: number;
  clientesNuevos: number;
  caidas: number;
}

export interface EstadoFintech {
  tipo: 'fintech';
  licencia: { actual: 'socio' | 'propia' | 'banco'; tramite: 'propia' | 'banco' | null; semanasRestantes: number };
  politicas: Record<string, PoliticaCredito>;
  cohortes: CohorteCredito[];
  cobranza: Cobranza;
  /** Modelo de riesgo propio (0 = el del buró; 3 = con años de datos). Se construye con analistas y tiempo. */
  modeloRiesgo: number;
  /** Prevención de fraude (0–3). */
  antifraude: number;
  fondeos: FondeoEstado[];
  /** Pagos: comercios por tipo, comisión, plazo de acreditación, billetera. */
  comercios: Record<string, number>;
  comision: number;
  plazoAcreditacion: number;
  billetera: boolean;
  saldoBilletera: Centavos;
  /** Banco: clientes con cuenta, lo que les pagás por sus depósitos (tasa anual) y sus saldos. */
  clientes: number;
  tasaDepositos: number;
  depositos: Centavos;
  sucursales: SucursalBanco[];
  /** Semanas con el sistema caído este año y confiabilidad (0–100). */
  confiabilidad: number;
  reputacion: number;
  satisfaccion: number;
  /** Golpes que duran unas semanas: más mora, más fraude, tope de tasas, capital extra exigido. */
  shockMora: number;
  semanasShockMora: number;
  shockFraude: number;
  semanasShockFraude: number;
  topeTasa: number | null;
  capitalExtra: number;
  /** Semanas seguidas debajo del capital exigido. */
  semanasSinCapital: number;
  /** Semanas seguidas con el patrimonio negativo y plata de clientes adentro (a las 26, el regulador cierra). */
  semanasPatrimonioNegativo: number;
  /** Pagos: lo que hay que acreditarles a los comercios (semana en que vence) y lo que quedó sin pagar. */
  porAcreditar: { semana: number; monto: Centavos }[];
  atrasoComercios: Centavos;
  /** Recuperos de préstamos castigados que van a entrar (las agencias de cobranza cobran de a poco). */
  recuperos: { semana: number; monto: Centavos }[];
  /** Cómo te ven frente a la competencia (1 = igual que el promedio). */
  competencia: number;
  semana: {
    solicitudes: number;
    /** Solicitudes que se podrían prestar con la plata que hay (las que vale la pena revisar). */
    revisables: number;
    aprobadas: number;
    otorgado: Centavos;
    tpv: Centavos;
    capacidadRevision: number;
    usoSistema: number;
    sinFondeo: Centavos;
    aprobacion: number;
  };
  mesActual: MesFintech;
  meses: MesFintech[];
}


// ---------------- Familia 9 · Marketplaces y plataformas ----------------

/** Una categoría (compraventa) o una ciudad (delivery) donde la plataforma junta compradores y vendedores. */
export interface NodoPlataforma {
  id: string;
  nombre: string;
  /** Delivery: la ciudad. */
  ciudadId: string | null;
  estado: 'cerrado' | 'abriendo' | 'abierto';
  semanasRestantes: number;
  /** Compradores activos, vendedores (o restaurantes) activos y repartidores disponibles. */
  compradores: number;
  oferta: number;
  repartidores: number;
  /** Comisión al vendedor o al restaurante; cupón para el comprador (parte del ticket que pagás vos); premio por vendedor nuevo (US$). */
  comision: number;
  cupon: number;
  premioVendedor: number;
  /** Vendedores grandes o cadenas firmados en exclusiva. */
  exclusivas: number;
  /** El rival más fuerte acá (1 = como vos al empezar): cupones, oferta propia. */
  rival: number;
  /** Lo que pasó esta semana. */
  liquidez: number;
  tiempoEntrega: number;
  pedidos: number;
  perdidos: number;
  gmv: Centavos;
}

export interface MesPlataforma {
  gmv: Centavos;
  pedidos: number;
  perdidos: number;
  comisiones: Centavos;
  envios: Centavos;
  publicidad: Centavos;
  suscripciones: Centavos;
  cupones: Centavos;
  premios: Centavos;
  repartidores: Centavos;
  cobros: Centavos;
  fraude: Centavos;
  compradoresNuevos: number;
  compradoresBajas: number;
  ofertaNueva: number;
  ofertaBajas: number;
}

export interface EstadoPlataforma {
  tipo: 'plataforma';
  nodos: NodoPlataforma[];
  /** Delivery: lo que paga el comprador por el envío y lo que se le paga al repartidor por pedido (moneda local). */
  tarifaEnvio: Centavos;
  pagoRepartidor: Centavos;
  repartidoresEmpleados: boolean;
  /** Recargo por pedido que impone una regulación laboral a los repartidores independientes (parte del pago). */
  recargoLaboral: number;
  /** Protección al comprador (0–3): verificación, reseñas, devolución garantizada. */
  proteccion: number;
  servicios: Record<string, { estado: 'no' | 'armando' | 'si'; semanasRestantes: number }>;
  /** Suscripción: cuota mensual (moneda local) y suscriptores. */
  cuotaSuscripcion: Centavos;
  suscriptores: number;
  /** Lo que se les debe a vendedores y restaurantes (semana en que vence). */
  porPagar: { semana: number; monto: Centavos }[];
  reputacion: number;
  /** Cómo están compradores y vendedores (0–100) y el sistema. */
  satisfaccion: number;
  satisfaccionOferta: number;
  confiabilidad: number;
  /** Golpes que duran unas semanas. */
  semanasHuelga: number;
  shockFraude: number;
  semanasShockFraude: number;
  competencia: number;
  semana: { pedidos: number; perdidos: number; gmv: Centavos; usoSistema: number };
  mesActual: MesPlataforma;
  meses: MesPlataforma[];
}

// ---------------- Familia 8 · Hardware y electrónica ----------------

/** Un modelo que diseñaste (una generación de una línea): pasa por diseño, certificación y venta. */
export interface ModeloHardware {
  id: string;
  lineaId: string;
  nombre: string;
  /** Generación dentro de su línea (1, 2, 3…): el modelo nuevo le roba ventas al anterior. */
  generacion: number;
  /** Prestaciones: 0 básicas, 1 medias, 2 de punta. */
  nivel: number;
  estado: 'diseno' | 'certificacion' | 'listo' | 'venta' | 'discontinuado';
  /** Diseño: semanas-ingeniero hechas y necesarias. */
  progreso: number;
  esfuerzo: number;
  /** Lo que falta pagar del desarrollo (moldes y prototipos, al terminar el diseño). */
  desarrolloPendiente: Centavos;
  /** Certificación: semanas que faltan; intentos (si la rechazan, se repite). */
  semanasRestantes: number;
  intentos: number;
  fabrica: 'asia' | 'local' | 'propia';
  precio: Centavos;
  stock: { unidades: number; valor: Centavos };
  /** Semanas promedio que lleva en el depósito lo que hay en stock. */
  edadStock: number;
  semanasEnVenta: number;
  /** Desde que salió a la venta (para la frescura). */
  semanaLanzamiento: number | null;
  vendidas: number;
  /** Unidades por semana que se vienen vendiendo (o que se venderían, si faltó stock). */
  ritmo: number;
  perdidas: number;
  /** Preventa: si está abierta, cuántas unidades se vendieron por adelantado y su valor sin entregar. */
  preventaAbierta: boolean;
  preventa: number;
  preventaValor: Centavos;
  /** Desde cuándo hay preventa cobrada sin entregar. */
  semanaPreventa?: number | null;
  /** Reposición automática (el encargado de compras encarga solo cuando hace falta). */
  reponer: boolean;
  /** Puntos de calidad que le dio la ingeniería al terminar el diseño. */
  ingenieria: number;
  /** Índice de componentes al empezar el diseño: con las mismas prestaciones, cada mes sale más barato. */
  indiceBase: number;
  /** Precio respecto del de mercado (1 = igual); el precio sigue al mercado cuando bajan los componentes. */
  precioRelativo: number;
  avisoCaja?: boolean;
  avisoViejo?: boolean;
}

export interface OrdenHardware {
  id: string;
  modeloId: string;
  fabrica: 'asia' | 'local' | 'propia';
  unidades: number;
  costoUnitario: Centavos;
  adelanto: Centavos;
  semanaLlegada: number;
}

export interface MesHardware {
  ventas: Centavos;
  unidades: number;
  unidadesCadenas: number;
  unidadesEmpresas: number;
  perdidas: number;
  costo: Centavos;
  garantias: Centavos;
  desvalorizacion: Centavos;
  fallas: number;
  suscripciones: Centavos;
  preventa: Centavos;
}

export interface EstadoHardware {
  tipo: 'hardware';
  modelos: ModeloHardware[];
  ordenes: OrdenHardware[];
  /** Precio de los componentes respecto del de hoy (baja todos los meses; sube con la escasez). */
  indiceComponentes: number;
  /** Aranceles nuevos a la importación (parte del costo). */
  recargoImportacion: number;
  /** Cadenas de electrónica: si estás, negociando (semanas que faltan) o no. */
  cadenas: 'no' | 'negociando' | 'si';
  semanasCadenas: number;
  /** Computadoras: ventas a empresas, escuelas y gobierno. */
  empresas: boolean;
  garantiaExtendida: boolean;
  suscripcion: { estado: 'no' | 'armando' | 'si'; semanasRestantes: number; cuota: Centavos; suscriptores: number };
  /** Aparatos tuyos en uso (los que pueden pagar la suscripción). */
  parque: number;
  /** Lo que dicen las reseñas de tu marca (0–100). */
  reputacion: number;
  /** Semanas de ventas que el encargado de compras quiere tener (además de lo que tarda la fábrica). */
  cobertura: number;
  /** Golpes que duran unas semanas. */
  competenciaExtra: number;
  semanasCompetencia: number;
  semanasEscasez: number;
  viral: { modeloId: string; semanas: number };
  semana: { unidades: number; perdidas: number; ventas: Centavos; reclamos: number };
  mesActual: MesHardware;
  meses: MesHardware[];
  /** Para ponerles nombre a los modelos nuevos. */
  siguienteNumero: number;
}

// ---------------- Familia 11 · Inmobiliaria y construcción ----------------

/** Un terreno que se ofrece en la ciudad (desarrolladora). */
export interface TerrenoInmo {
  id: string;
  /** Barrio inventado, para reconocerlo. */
  barrio: string;
  /** Qué conviene construir ahí (la zona). */
  productoId: string;
  /** m² vendibles que permite el código de edificación. */
  m2: number;
  /** Precio en dólares (en la Argentina los terrenos se venden en dólares). */
  precioUSD: number;
  /** El dueño acepta que le pagues con departamentos del edificio terminado. */
  aceptaCanje: boolean;
  /** Semanas que le quedan publicado. */
  semanasRestantes: number;
}

export interface ProyectoInmo {
  id: string;
  nombre: string;
  barrio: string;
  productoId: string;
  estado: 'permisos' | 'obra' | 'terminado' | 'cerrado';
  m2: number;
  /** Unidades del edificio, las que son del dueño del terreno (canje) y las que alquilás. */
  unidades: number;
  unidadesCanje: number;
  alquiladas: number;
  /** Semanas de permisos que faltan; semanas de obra en total (a ritmo normal) y avance (0..1). */
  semanasPermisos: number;
  semanasObra: number;
  avance: number;
  /** 0 lento, 1 normal, 2 rápido. */
  ritmo: number;
  /** Obra frenada por falta de plata (semanas seguidas). */
  semanasFrenada: number;
  /** Presupuesto de obra al empezar (a precios de ese momento) y lo gastado en obra. */
  presupuesto: Centavos;
  gastadoObra: Centavos;
  /** Lo que costó el proyecto (terreno, honorarios, obra) y todavía no se vendió: está en "mercadería". */
  costoTotal: Centavos;
  /** Lo que se pagó por el terreno (con los gastos) y si fue por canje. */
  costoTerreno: Centavos;
  canje: boolean;
  /** Precio de lista de un m² terminado respecto del mercado (1 = lo que vale la zona). */
  precioRelativo: number;
  /** Hasta qué parte de las unidades se vende antes de terminar (el resto, terminado). */
  cupoPreventa: number;
  /** Cuotas de la preventa: fijas o ajustadas por el índice de la construcción. */
  ajuste: 'fijo' | 'indice';
  vendidas: number;
  vendidasPozo: number;
  /** Lo que firmaron los compradores en pozo (en total) y lo que todavía deben: cuotas durante la obra y saldo a la entrega. */
  valorVendido: Centavos;
  cuotasPendientes: Centavos;
  saldoEntrega: Centavos;
  /** Quedarse con lo que no se vendió al terminar y alquilarlo. */
  alquilar: boolean;
  /** Lo que cobraste hasta ahora de los compradores de este proyecto. */
  cobrado: Centavos;
  /** Ganancia reconocida al entregar y lo vendido después. */
  ganancia: Centavos;
  /** Fideicomiso: lo que pusieron los inversores y lo que se les debe (con lo que corre). */
  fideicomiso: Centavos;
  fideicomisoDeuda: Centavos;
  /** Préstamo de obra del banco (id del préstamo en finanzas). */
  prestamoId: string | null;
  semanaInicio: number;
  semanaEntrega: number | null;
  avisoFrenada?: boolean;
}

/** Una licitación abierta (constructora). */
export interface LicitacionInmo {
  id: string;
  tipoObraId: string;
  cliente: string;
  m2: number;
  /** Plazo de obra que pide el cliente. */
  semanasPlazo: number;
  /** Lo que estiman tus presupuestistas que cuesta (el costo real se sabe haciéndola). */
  costoEstimado: Centavos;
  costoReal: Centavos;
  /** Presupuesto oficial del cliente (lo que espera pagar). */
  presupuestoOficial: Centavos;
  rivales: number;
  /** Semanas hasta que cierra la presentación de ofertas. */
  semanasCierre: number;
  /** Tu oferta (margen sobre tu costo estimado), si te presentaste. */
  oferta: Centavos | null;
  ajuste: 'indice' | 'fijo';
}

/** Una obra contratada (constructora). */
export interface ObraInmo {
  id: string;
  nombre: string;
  tipoObraId: string;
  cliente: string;
  m2: number;
  /** Precio del contrato (a precios de la firma) e índice de precios al firmar (para ajustar). */
  precio: Centavos;
  indiceFirma: number;
  ajuste: 'indice' | 'fijo';
  /** Costo real por m² a precios de la firma (lo que se gasta depende de la inflación y del índice de costos). */
  costoM2: Centavos;
  semanasPlazo: number;
  semanaInicio: number;
  avance: number;
  /** Avance ya certificado (cobrado o por cobrar). */
  certificado: number;
  gastado: Centavos;
  facturado: Centavos;
  retenido: Centavos;
  /** Anticipo que pagó el cliente al firmar y lo que falta descontar de los certificados. */
  anticipo: Centavos;
  anticipoPendiente: Centavos;
  multas: Centavos;
  adicionales: Centavos;
  terminada: boolean;
}

export interface MesInmobiliaria {
  ventas: Centavos;
  unidades: number;
  costo: Centavos;
  cobrado: Centavos;
  m2Obra: number;
  alquileres: Centavos;
  certificados: Centavos;
  ofertas: number;
  ganadas: number;
}

export interface EstadoInmobiliaria {
  tipo: 'inmobiliaria';
  /** Costo de construir respecto de la inflación general (sube con el cemento y el hierro, con huelgas). */
  indiceCosto: number;
  terrenos: TerrenoInmo[];
  proyectos: ProyectoInmo[];
  licitaciones: LicitacionInmo[];
  obras: ObraInmo[];
  /** m² construidos y entregados (antecedentes) y proyectos entregados. */
  m2Construidos: number;
  entregados: number;
  /** Lo que dicen de la empresa (entregas a tiempo, calidad). */
  reputacion: number;
  /** Desarrolladora: vende con inmobiliarias (comisión) o solo con sus vendedores. */
  inmobiliarias: boolean;
  /** Constructora: se presenta también a obra pública. */
  obraPublica: boolean;
  /** Golpes de unas semanas: ventas frenadas por las tasas, huelga. */
  semanasFreno: number;
  semanasHuelga: number;
  semana: { unidades: number; m2: number; ventas: Centavos };
  mesActual: MesInmobiliaria;
  meses: MesInmobiliaria[];
  siguienteNumero: number;
}

// ---------------- Familia 18 · Turismo y hotelería ----------------

export interface TarifasHotel {
  alta: Centavos;
  media: Centavos;
  baja: Centavos;
}

export interface SemanaHotel {
  disponibles: number;
  vendidas: number;
  directas: number;
  ota: number;
  mayoristas: number;
  /** Noches que se pidieron y no hubo lugar. */
  rechazadas: number;
  tarifa: Centavos;
  ingresoHabitaciones: Centavos;
  ocupacion: number;
}

export interface MesHotel {
  disponibles: number;
  vendidas: number;
  ingresoHabitaciones: Centavos;
  otros: Centavos;
  comisiones: Centavos;
  costos: Centavos;
}

export interface HotelTur {
  id: string;
  nombre: string;
  destinoId: string;
  estado: 'adecuacion' | 'abierto';
  semanasRestantes: number;
  /** Edificio propio (comprado) o alquilado. */
  propio: boolean;
  habitaciones: number;
  /** Habitaciones fuera de servicio por renovación y semanas que faltan. */
  enRenovacion: number;
  semanasRenovacion: number;
  /** Estado de las habitaciones (0..100): baja con el uso, sube con mantenimiento y renovación. */
  estadoHabitaciones: number;
  tarifas: TarifasHotel;
  precioDinamico: boolean;
  /** Vende por agencias online (comisión, pero te ven muchos más). */
  ota: boolean;
  /** Parte de las habitaciones que se dan a mayoristas a tarifa neta. */
  cupoMayoristas: number;
  desayuno: boolean;
  restaurante: boolean;
  resenas: { promedio: number; cantidad: number };
  /** Huéspedes que reservan directo (te conocen, vuelven o te recomiendan): 0..1. */
  directo: number;
  alquilerMensual: Centavos;
  /** Semanas cerrado (inspección, clausura). */
  clausura: number;
  /** Habitaciones ocupadas por día, suavizado (para decidir cuánta gente contratar). */
  ocupadasSuavizado: number;
  mercadoId: string;
  semana: SemanaHotel;
  mes: MesHotel;
  ebitdaMeses: Centavos[];
}

export interface CupoViaje {
  id: string;
  paqueteId: string;
  /** Primera semana del mes de viaje (los viajes de ese mes usan el cupo). */
  semanaDesde: number;
  semanaHasta: number;
  plazas: number;
  vendidas: number;
  /** Lo pagado por plaza (ya está pagado: queda como stock hasta que viaja alguien). */
  costoPlaza: Centavos;
}

export interface ReservaViaje {
  paqueteId: string;
  semanaViaje: number;
  pasajeros: number;
  /** Lo cobrado al pasajero, sin IVA (se reconoce como venta al viajar). */
  cobrado: Centavos;
  /** Costo ya pagado (cupo o pago al reservar); lo que falta se paga al viajar, al precio de ese día. */
  costoPagado: Centavos;
  plazasCupo: number;
  /** Pasajeros que todavía no se le pagaron al proveedor: se pagan al viajar, al precio de ese día. */
  pasajerosPendientes: number;
  /** Empresa: viaje de trabajo (cobra un cargo por reserva). */
  empresa?: boolean;
}

export interface PaqueteAgencia {
  id: string;
  activo: boolean;
  /** Margen sobre el costo que cobrás. */
  margen: number;
}

export interface MesTurismo {
  /** Hotel. */
  disponibles: number;
  vendidas: number;
  ingresoHabitaciones: Centavos;
  otros: Centavos;
  comisiones: Centavos;
  /** Agencia: pasajeros vendidos, lo cobrado a pasajeros (bruto), lo que viajó y el margen. */
  pasajeros: number;
  vendido: Centavos;
  viajaron: number;
  margen: Centavos;
  cupoPerdido: Centavos;
  /** Ventas reconocidas en el mes (los dos). */
  ventas: Centavos;
}

export interface EstadoTurismo {
  tipo: 'turismo';
  hoteles: HotelTur[];
  paquetes: PaqueteAgencia[];
  cupos: CupoViaje[];
  reservas: ReservaViaje[];
  /** Agencia: pagar a los proveedores al reservar (sin riesgo de cambio) o al viajar (la plata trabaja para vos). */
  pagoAlReservar: boolean;
  /** Agencia: cuentas de empresas (viajes de trabajo con cargo por reserva). */
  empresas: boolean;
  /** Agencia: local a la calle (lo ve el que pasa) o solo oficina y web. */
  localCalle: boolean;
  /** Agencia: conocimiento de la marca y reputación (0..100). */
  reputacion: number;
  /** Golpes al turismo por unas semanas (pandemia, clima, huelga): multiplica la demanda. */
  golpe: { factor: number; semanas: number; motivo: string };
  /** Puntos extra que cobran las agencias online (si subieron la comisión). */
  comisionOTAExtra: number;
  semana: { noches: number; pasajeros: number; ventas: Centavos; perdidos: number; sinLugar: number; reclamos: number };
  mesActual: MesTurismo;
  meses: MesTurismo[];
  siguienteNumero: number;
}


// ---------------- Educación (colegio y cursos online) ----------------

export interface GradoColegio {
  /** Grado abierto: recibe alumnos nuevos (se abre solo cuando llegan los que pasan de grado). */
  abierto: boolean;
  nivel: 'inicial' | 'primaria' | 'secundaria';
  nombre: string;
  alumnos: number;
  divisiones: number;
  /** Los que ya se reinscribieron (o pasan de grado) para el año que viene, y los nuevos anotados. */
  continuan: number;
  inscriptos: number;
  /** Los que pidieron lugar este año y no había vacante. */
  sinLugar: number;
}

export interface CursoOnline {
  id: string;
  temaId: string;
  nombre: string;
  /** Propio (grabado por tu equipo, pagado de entrada) o de un instructor (se lleva una parte de cada venta). */
  propio: boolean;
  nivel: 'basico' | 'profesional';
  estado: 'produccion' | 'activo' | 'retirado';
  /** Semanas-persona que faltan para terminarlo (en producción) o de actualización en curso. */
  trabajoRestante: number;
  calidad: number;
  calidadInicial: number;
  semanaLanzamiento: number;
  alumnosActivos: number;
  ventasSemana: number;
  ventasMes: number;
  ventasTotales: number;
  ingresosTotales: Centavos;
  costoProduccion: Centavos;
  /** Parte de los alumnos que lo termina y calificación (1 a 5). */
  finalizacion: number;
  calificacion: number;
  actualizando: boolean;
}

export interface ContratoEmpresaCursos {
  id: string;
  empresa: string;
  asientos: number;
  precioAnual: Centavos;
  semanaInicio: number;
  semanaFin: number;
  /** Lo que falta reconocer como venta (se cobró por adelantado). */
  pendiente: Centavos;
}

export interface MesEducacion {
  ventas: Centavos;
  /** Colegio: cuotas facturadas, lo que no se pudo cobrar, matrículas cobradas. Online: ventas de cursos. */
  cuotas: Centavos;
  impago: Centavos;
  matriculas: Centavos;
  alumnos: number;
  nuevos: number;
  bajas: number;
  /** Online. */
  cursosVendidos: number;
  suscriptores: number;
  reparto: Centavos;
  empresas: Centavos;
}

export interface EstadoEducacion {
  tipo: 'educacion';
  // --- Colegio ---
  grados: GradoColegio[];
  niveles: ('inicial' | 'primaria' | 'secundaria')[];
  aulas: number;
  aulasEnObra: number;
  semanasObra: number;
  /** Semanas que faltan de habilitación (0 = habilitado). */
  semanasHabilitacion: number;
  /** Ya empezó al menos un año de clases. */
  abierto: boolean;
  /** Clases en curso (entre el inicio y el final del año lectivo). */
  enClases: boolean;
  /** Cuotas que faltan cobrar en este año lectivo. */
  cuotasRestantes: number;
  cuota: Centavos;
  matricula: Centavos;
  /** Cuota e índice de precios al empezar el año lectivo pasado (para medir el aumento real). */
  cuotaAnioAnterior: Centavos;
  indiceAnioAnterior: number;
  /** Cómo terminó el último cambio de año: cuántos siguieron, cuántos entraron, cuántos egresaron. */
  ultimoCiclo: { retencion: number; nuevos: number; egresados: number; sinLugar: number; aumentoReal: number } | null;
  /** Parte de los alumnos con beca (descuento de la mitad de la cuota). */
  becas: number;
  /** Alumnos por aula que aceptás como máximo. */
  alumnosPorAula: number;
  /** Divisiones por grado que abrís el año que viene, por nivel. */
  divisiones: Record<'inicial' | 'primaria' | 'secundaria', number>;
  propuestas: string[];
  /** Calidad de lo que se enseña hoy, resultados (lo que se ve) y reputación (lo que se dice). */
  calidad: number;
  resultados: number;
  reputacion: number;
  /** Parte de las cuotas que no se cobra. */
  morosidad: number;
  /** Deudas de familias de años anteriores (se cobran al reinscribir). */
  deudaFamilias: Centavos;
  /** Tope de aumento de cuotas por ley (0 = sin tope) y semanas que dura. */
  topeAumento: number;
  semanasTope: number;
  /** Semanas de paro docente en curso. */
  paro: number;
  /** Matrícula cobrada por adelantado para el año que viene. */
  matriculaDiferida: Centavos;
  // --- Cursos online ---
  cursos: CursoOnline[];
  /** Precio de un curso (factor sobre el de referencia de cada tema) y de la suscripción. */
  factorPrecio: number;
  precioSuscripcion: Centavos;
  suscriptores: number;
  empresas: boolean;
  contratos: ContratoEmpresaCursos[];
  // --- Los dos ---
  /** Golpe o empujón a la demanda por unas semanas (pandemia, boom, plataforma gratis). */
  golpe: { factor: number; semanas: number; motivo: string };
  semana: { nuevos: number; ventas: Centavos; sinLugar: number; bajas: number; cursosVendidos: number; altasSuscripcion: number; bajasSuscripcion: number };
  mesActual: MesEducacion;
  meses: MesEducacion[];
  siguienteNumero: number;
}

// ---------------- Medios (videojuegos, cine y series, noticias) ----------------

export type EstadoProyectoMedios = 'desarrollo' | 'financiacion' | 'rodaje' | 'post' | 'lanzado' | 'cancelado';

/** Un juego o una película/serie: se desarrolla, se financia, se produce, sale y queda en el catálogo. */
export interface ProyectoMedios {
  id: string;
  nombre: string;
  /** Videojuegos: tamaño (chiquito, chico, mediano, grande). Cine: formato (documental, película, serie). */
  formato: string;
  genero: string;
  /** Videojuegos: plataforma. Cine: dónde se estrena (salas o plataforma). */
  plataforma: string;
  /** Videojuegos: pago o gratis. */
  modelo: string;
  estado: EstadoProyectoMedios;
  /** Trabajo (persona-semanas) planeado al aprobarlo, el que hace falta hoy (crece con los atrasos) y el hecho. */
  trabajoPlaneado: number;
  trabajoTotal: number;
  trabajoHecho: number;
  /** Pulido pedido más allá de lo planeado (fracción del trabajo planeado). */
  pulido: number;
  /** Cine: semanas que faltan de rodaje o de posproducción. */
  semanasFase: number;
  /** Calidad real (no la ves hasta que sale), lo que estimás hoy y el margen de esa estimación. */
  calidad: number;
  estimada: number;
  margen: number;
  /** Presupuesto de afuera (arte tercerizado, rodaje, posproducción) y lo gastado hasta hoy (se activa como bien). */
  presupuesto: Centavos;
  gastado: Centavos;
  bienId: string | null;
  /** Franquicia (el nombre de la saga) y el proyecto del que es secuela. */
  franquicia: string;
  secuelaDe: string | null;
  /** Cómo se financia: propia, editora (juegos), encargo de una plataforma o independiente (cine). */
  financiacion: 'propia' | 'editora' | 'encargo' | 'independiente';
  /** Adelanto prometido por la editora o la plataforma, lo cobrado y lo que falta recuperar (la editora se cobra de las ventas). */
  adelanto: Centavos;
  adelantoCobrado: Centavos;
  porRecuperar: Centavos;
  /** Cine: socio coproductor (su parte de los ingresos), preventas (parte del presupuesto) e incentivo del Estado por cobrar. */
  parteSocio: number;
  preventa: number;
  incentivo: Centavos;
  semanaIncentivo: number;
  /** Precio (factor sobre el de referencia) y semanas de rebaja que quedan. */
  precio: number;
  rebaja: number;
  /** Después de salir. */
  semanaLanzamiento: number;
  /** Copias (juegos) o espectadores (salas) de la semana de estreno, para la curva. */
  pico: number;
  ventasSemana: number;
  ventasTotales: number;
  ingresosTotales: Centavos;
  /** Juegos gratis: jugadores activos. */
  jugadores: number;
  /** Crítica (0 a 100) y público (1 a 5 estrellas). */
  critica: number;
  publico: number;
  /** Cine: ya se vendieron los derechos a una plataforma; festival (enviado, premiado o sin premio). */
  derechosVendidos: boolean;
  festival: 'no' | 'enviado' | 'premiado' | 'sinPremio';
  semanaFestival: number;
}

/** Oferta de una plataforma para producir un proyecto por encargo (cine). */
export interface OfertaEncargo {
  proyectoId: string;
  plataforma: string;
  monto: Centavos;
  semanasVence: number;
}

export interface MesMedios {
  ventas: Centavos;
  unidades: number;
  publicidad: Centavos;
  suscripciones: Centavos;
  encargo: Centavos;
  audiencia: number;
  paginas: number;
  suscriptores: number;
  jugadores: number;
}

export interface EstadoMedios {
  tipo: 'medios';
  proyectos: ProyectoMedios[];
  /** Videojuegos: desarrolladores dedicados a trabajos por encargo. */
  encargo: number;
  /** Títulos lanzados (la experiencia del estudio) y prestigio (lo que la industria piensa de vos, 0 a 100). */
  experiencia: number;
  prestigio: number;
  /** Cine: ofertas de encargo de plataformas. */
  ofertas: OfertaEncargo[];
  // --- Noticias ---
  /** Lectores únicos por mes y la credibilidad (0 a 100). */
  audiencia: number;
  credibilidad: number;
  linea: string;
  muro: string;
  precioSuscripcion: Centavos;
  suscriptores: number;
  /** Lectores anotados a los boletines por correo. */
  boletin: number;
  /** Cuánto te mandan las redes y los buscadores (1 = normal; un cambio del algoritmo lo baja). */
  algoritmo: number;
  notasSemana: number;
  /** Evento en preparación: semanas que faltan (0 = ninguno). */
  evento: number;
  /** Noticias: acepta pauta oficial (publicidad del Estado): plata fija, a cambio de credibilidad. */
  pautaOficial: boolean;
  /** Golpe o empujón a la demanda por unas semanas (huelga, crisis de la publicidad, elecciones). */
  golpe: { factor: number; semanas: number; motivo: string };
  /** Semanas de huelga de guionistas y actores (no se rueda ni se escribe). */
  huelga: number;
  semana: { ventas: Centavos; unidades: number; publicidad: Centavos; suscripciones: Centavos; paginas: number; altas: number; bajas: number };
  mesActual: MesMedios;
  meses: MesMedios[];
  siguienteNumero: number;
}

// ---------------- Logística (cargas, paquetería y aerolínea) ----------------

export interface VehiculoLogistica {
  id: string;
  /** Tipo (id del vehículo en los datos del rubro). */
  tipo: string;
  nombre: string;
  /** Propio, en leasing o alquilado con tripulación (aviones, ACMI). */
  propiedad: 'propio' | 'leasing' | 'acmi';
  /** Años. */
  edad: number;
  /** Km recorridos (u horas de vuelo) desde que lo tenés. */
  uso: number;
  /** Estado mecánico, 0 a 100. */
  estado: number;
  /** Ruta (cargas) o zona (paquetería) donde trabaja; null = sin asignar. En la aerolínea no se usa. */
  destino: string | null;
  /** Semanas que le faltan de taller (o hasta que llega, si es nuevo). */
  taller: number;
  /** Leasing por mes, en dólares (se paga al dólar del día). */
  cuotaUSD: number;
  /** Bien de uso en el libro, si es propio. */
  bienId: string | null;
  /** Comprado en cuotas con prenda: meses que faltan e intereses por mes. */
  prenda?: { meses: number; interesMes: Centavos };
  semanaAlta: number;
  /** Uso de esta semana (km, jornadas u horas). */
  usoSemana: number;
}

export interface RutaCargaEstado {
  id: string;
  /** Factor sobre la tarifa del mercado para los viajes sueltos. */
  precio: number;
  semana: { viajes: number; contrato: number; sueltos: number; vueltaCargada: number; tercerizados: number; incumplidos: number; ingresos: Centavos; km: number };
}

export interface ZonaRepartoEstado {
  id: string;
  activa: boolean;
  semana: { paquetes: number; propios: number; flex: number; demorados: number; porParada: number; capacidadCamioneta: number; camionetas: number };
}

export interface RutaAereaEstado {
  id: string;
  /** Tipo de avión que la vuela. */
  avion: string;
  /** Vuelos de ida y vuelta por semana. */
  frecuencias: number;
  /** Factor sobre la tarifa del mercado. */
  precio: number;
  /** Ocupación promedio de las últimas semanas. */
  ocupacion: number;
  semanaApertura: number;
  semana: { vuelos: number; asientos: number; pasajeros: number; demanda: number; tarifaMedia: Centavos; ingresos: Centavos; costo: Centavos; cancelados: number };
}

export interface ContratoLogistica {
  id: string;
  cliente: string;
  /** Cargas: la ruta. Paquetería: vacío. */
  rutaId: string;
  /** Viajes por semana (cargas) o paquetes por día (paquetería). */
  volumen: number;
  /** Lo que se cobra por viaje (cargas) o por paquete (paquetería). */
  tarifa: Centavos;
  semanaInicio: number;
  semanaFin: number;
  /** Parte de lo pedido que cumpliste (promedio de las últimas semanas). */
  cumplimiento: number;
  /** Semanas que tarda en pagar. */
  plazoCobro: number;
}

export interface MesLogistica {
  ventas: Centavos;
  /** Combustible, mantenimiento, peajes y tasas, alquiler por hora y tercerizados del mes. */
  combustible: Centavos;
  mantenimiento: Centavos;
  otrosVariables: Centavos;
  /** Viajes (cargas), paquetes (paquetería) o pasajeros (aerolínea). */
  unidades: number;
  /** Km (u horas de vuelo) y km vacíos (o asientos vacíos). */
  km: number;
  vacios: number;
  /** Asientos ofrecidos (aerolínea) o paquetes demorados (paquetería). */
  capacidad: number;
  aTiempo: number;
  accidentes: number;
}

export interface EstadoLogistica {
  tipo: 'logistica';
  vehiculos: VehiculoLogistica[];
  mantenimiento: 'preventivo' | 'correctivo';
  /** Precio del combustible (1 = el de referencia) y el precio fijado con su plazo. */
  combustible: number;
  cobertura: { semanas: number; precio: number };
  /** Tarifas del mercado (1 = normales): suben con la economía, la cosecha y el combustible. */
  tarifaMercado: number;
  /** Lo que se dice de vos (puntualidad, cumplimiento, seguridad) y la parte que llega a tiempo. */
  reputacion: number;
  aTiempo: number;
  // --- Cargas ---
  rutasCarga: RutaCargaEstado[];
  contratos: ContratoLogistica[];
  buscarContratos: boolean;
  /** Factor sobre la tarifa del mercado que pedís en los contratos nuevos. */
  precioContratos: number;
  /** Tercerizar en fleteros lo que tus camiones (o camionetas) no llegan a llevar. */
  fleteros: boolean;
  // --- Paquetería ---
  zonas: ZonaRepartoEstado[];
  capacidadCentro: number;
  ampliacion: { paquetes: number; semanas: number };
  /** Factor sobre el precio de referencia por paquete. */
  precioPaquete: number;
  /** Tiendas chicas y paquetes por día de cada una. */
  tiendas: number;
  paquetesTienda: number;
  // --- Aerolínea ---
  rutasAereas: RutaAereaEstado[];
  certificado: 'ajeno' | 'tramite' | 'propio';
  semanasCertificado: number;
  /** Pasajes cobrados de vuelos que todavía no salieron. */
  anticipos: Centavos;
  /** Horas voladas este mes por los aviones alquilados con tripulación (para el mínimo). */
  horasAcmiMes: number;
  // --- Los tres ---
  golpe: { factor: number; semanas: number; motivo: string };
  paro: number;
  semana: { ventas: Centavos; unidades: number; km: number; vacios: number; capacidad: number; demorados: number; aTiempo: number; costoVariable: Centavos };
  mesActual: MesLogistica;
  meses: MesLogistica[];
  /** Accidentes y roturas en las últimas 52 semanas (semana en que pasaron). */
  siniestros: number[];
  siguienteNumero: number;
}

export type EstadoOperacion =
  | EstadoSoftware
  | EstadoLicencias
  | EstadoApp
  | EstadoHogar
  | EstadoGastronomia
  | EstadoAlarmas
  | EstadoRapida
  | EstadoSuper
  | EstadoRopa
  | EstadoOnline
  | EstadoIndustria
  | EstadoBiotec
  | EstadoServicios
  | EstadoSalud
  | EstadoFintech
  | EstadoPlataforma
  | EstadoHardware
  | EstadoInmobiliaria
  | EstadoTurismo
  | EstadoEducacion
  | EstadoLogistica
  | EstadoMedios
  | EstadoEnergia
  | EstadoVideoclub
  | EstadoFotos
  | EstadoCatalogo;

// ---------------- Energía (petróleo y gas, parque solar, baterías) ----------------

export type EtapaActivoEnergia = 'exploracion' | 'perforacion' | 'desarrollo' | 'conexion' | 'listo' | 'construccion' | 'operacion' | 'cerrado' | 'vendido';

/** Un activo: un grupo de pozos, un pozo nuevo, una participación, un parque solar o un parque de baterías. */
export interface ActivoEnergia {
  id: string;
  nombre: string;
  clase: 'maduro' | 'relleno' | 'noConvencional' | 'exploratorio' | 'parque' | 'bateria';
  etapa: EtapaActivoEnergia;
  /** Parte del activo que es tuya (el resto es de socios). */
  parte: number;
  // --- Petróleo ---
  pozos: number;
  /** Pozos parados esperando reparación. */
  parados: number;
  /** Barriles por día de cada pozo y caída por año. */
  porPozo: number;
  declinacion: number;
  /** A qué caída por año tiende (los pozos nuevos caen rápido al principio y después más lento). */
  declinacionFinal: number;
  /** Barriles que quedan por sacar (todo el activo). */
  reservas: number;
  /** Precio del crudo respecto del de referencia (pesado, medio, liviano). */
  calidad: number;
  // --- Solar y baterías ---
  mw: number;
  /** Baterías: horas de almacenamiento. */
  horas: number;
  seguimiento: boolean;
  /** Capacidad que queda (1 = nueva). */
  salud: number;
  /** Parte fuera de servicio (granizo, robo, incendio) y semanas que faltan para arreglarla. */
  averiado: number;
  semanasAveria: number;
  /** Desarrollo: persona-semanas hechas y necesarias; permiso ambiental; semanas de espera de la red. */
  trabajo: number;
  trabajoTotal: number;
  ambiental: boolean;
  semanasConexion: number;
  /** Obra, perforación o exploración: semanas que faltan y totales. */
  semanasObra: number;
  semanasObraTotal: number;
  /** Costo total de construir (o la parte tuya de perforar) y lo pagado hasta hoy (obra en curso). */
  capex: Centavos;
  gastado: Centavos;
  /** Desarrollo pagado afuera (estudios, terreno, depósito de conexión). */
  desarrolloGastado: Centavos;
  /** Chances de que salga bien (pozos, exploración, conexión). */
  probabilidad: number;
  bienId: string | null;
  prestamoId: string | null;
  /** Contrato de venta: precio en dólares (por MWh, o por MW por mes en baterías) y semanas que quedan. */
  contrato: { precioUSD: number; semanas: number; anios: number } | null;
  /** Crédito fiscal por cobrar y cuándo llega. */
  subsidioPorCobrar: Centavos;
  semanaSubsidio: number;
  /** Última semana: producción (barriles o MWh, todo el activo) y lo vendido (tu parte). */
  produccionSemana: number;
  ventasSemana: Centavos;
  /** Acumulado de ventas (tu parte) y semana en que arrancó a producir. */
  ingresos: Centavos;
  semanaInicio: number;
}

/** Algo que te ofrecen: pozos en venta, un contrato para un proyecto, comprarte un proyecto o entrar como socio. */
export interface OfertaEnergia {
  id: string;
  tipo: 'yacimiento' | 'contrato' | 'compra' | 'socio';
  nombre: string;
  /** Contrato o compra: para qué activo. */
  activoId?: string;
  /** Yacimiento en venta. */
  pozos?: number;
  porPozo?: number;
  calidad?: number;
  reservas?: number;
  /** Lo que se paga (yacimiento) o te pagan (compra de tu proyecto). */
  precio: Centavos;
  /** Contrato: precio en dólares y años. */
  precioUSD?: number;
  anios?: number;
  /** Socio: no convencional o exploración. */
  clase?: 'noConvencional' | 'exploratorio';
  semanasVence: number;
}

export interface MesEnergia {
  ventas: Centavos;
  /** Barriles o MWh vendidos (tu parte). */
  produccion: number;
  /** Precio promedio obtenido en dólares (por barril o por MWh). */
  precioUSD: number;
  costoOperacion: Centavos;
  instalaciones: Centavos;
  cobertura: Centavos;
}

export interface EstadoEnergia {
  tipo: 'energia';
  activos: ActivoEnergia[];
  ofertas: OfertaEnergia[];
  /** Precio del petróleo, de la electricidad o de la diferencia de precio entre horas (1 = el de referencia). */
  precio: number;
  /** Equipos de perforación disponibles (1 = normal; con el petróleo caro escasean y las reparaciones tardan). */
  equipos: number;
  /** Cobertura: parte de la producción vendida a precio fijo (en dólares) y semanas que quedan. */
  cobertura: { parte: number; precioUSD: number; semanas: number };
  mantenimiento: 'minimo' | 'normal' | 'preventivo';
  /** Baterías: ciclos por día (1 o 2). */
  ciclos: number;
  /** Solar: técnicos que instalan paneles en techos de empresas. */
  instalacion: number;
  /** Parte del costo que devuelve el Estado hoy, y costo de los equipos (paneles, celdas) respecto del de referencia. */
  subsidio: number;
  costoEquipos: number;
  /** Argentina: semanas de precio congelado (y a qué parte del precio), retenciones o regalías extra. */
  congelado: { semanas: number; factor: number };
  retenciones: number;
  /** Pozos operados, MW construidos y proyectos vendidos: lo que conocen de vos los bancos y los compradores. */
  experiencia: number;
  golpe: { factor: number; semanas: number; motivo: string };
  /** Semanas de paro (no se produce). */
  huelga: number;
  semana: { ventas: Centavos; produccion: number; costo: Centavos; instalaciones: Centavos };
  mesActual: MesEnergia;
  meses: MesEnergia[];
  siguienteNumero: number;
}

// ---------------- Empresa ----------------

export interface Logo {
  forma: 'circulo' | 'cuadrado' | 'triangulo' | 'hexagono' | 'rombo' | 'hoja';
  color: string;
  colorFondo: string;
  inicial: string;
}

export interface Empresa {
  id: string;
  nombre: string;
  logo: Logo;
  familia: FamiliaId;
  rubro: RubroId;
  nicho: string;
  modelo: string;
  cliente: string;
  segmento: Segmento;
  pais: PaisId;
  ciudad: string;
  sociedad: string;
  semanaFundacion: number;
  /** sinVos: te echaron del directorio y la empresa sigue sin vos (seguís como accionista). */
  estado: 'operando' | 'quebrada' | 'cerrada' | 'vendida' | 'sinVos';
  semanaFin?: number;
  motivoFin?: string;
  libro: Libro;
  historial: CierreMensual[];
  equipo: EstadoEquipo;
  marketing: EstadoMarketing;
  financiamiento: EstadoFinanciamiento;
  mercados: Mercado[];
  politicas: {
    sueldoFundador: Centavos; // mensual, moneda corriente
    /** Ajustar cada mes por inflación los precios, los presupuestos y tu sueldo. */
    indexarPrecios: boolean;
    /** El fundador trabaja en el área principal del rubro (cuenta como una persona más). */
    fundadorEnOperacion: boolean;
    /** Si no alcanza la caja para lo que vence, el banco adelanta lo que te deben tus clientes (con interés). */
    adelantarCobros?: boolean;
  };
  /** Pagos que no se pudieron hacer por falta de caja. */
  mora: { vencido: Centavos; semanas: number };
  /** Pagos a proveedores y cobros a clientes con fecha (capital de trabajo). */
  tesoreria: {
    aPagar: { semana: number; monto: Centavos; concepto: string; cuenta: 'cuentasPorPagar' | 'impuestosAPagar' }[];
    aCobrar: { semana: number; monto: Centavos; concepto: string; origen: string }[];
  };
  /** Bienes de uso (camionetas, obra, equipos) que se amortizan mes a mes. */
  bienes: { id: string; nombre: string; costo: Centavos; vidaMeses: number; mesesUsados: number }[];
  /** Pérdidas de años anteriores que se descuentan del impuesto a las ganancias. */
  quebrantos: Centavos;
  /** Primera semana con ventas. */
  primeraVenta: number | null;
  operacion: EstadoOperacion;
  /** Tiene una sociedad en Delaware arriba (para inversores de EE. UU. si opera en otro país). */
  delaware?: boolean;
  /** Cambio de sociedad en trámite. */
  cambioSociedad?: { hacia: string; delaware: boolean; listo: number } | null;
  /** Cuando sigue sin vos: un modelo simple, mensual (ventas, crecimiento, margen, caja). */
  externa?: EmpresaExterna | null;
  /** Si la maneja un gerente que pusiste vos (tu holding): quién es y el rumbo que le fijaste. */
  gerencia?: Gerencia | null;
  /** Semanas en que compró a un competidor (Fase 6). */
  compras?: number[];
}

/** Un gerente general que contratás para que maneje una de tus empresas. Sueldo por año, en la moneda de la empresa. */
export interface GerenteHolding {
  nombre: string;
  edad: number;
  /** 0..100: qué tan bueno es (se nota en el crecimiento, el margen y los errores). */
  habilidad: number;
  estilo: 'cauteloso' | 'equilibrado' | 'agresivo';
  lealtad: number;
  sueldoAnual: Centavos;
  trayectoria: string;
  desde: number;
}

export interface Gerencia {
  gerente: GerenteHolding;
  objetivo: 'crecer' | 'equilibrio' | 'ganancias';
  presupuesto: 'chico' | 'normal' | 'grande';
  riesgo: 'bajo' | 'medio' | 'alto';
  /** Qué parte de la plata que sobra se reparte como dividendos cada trimestre. */
  reparto: number;
  /** Dividendos que ya te tocaron (en la moneda de la empresa, antes de impuestos). */
  dividendosCobrados: Centavos;
  /** Cómo le fue con este gerente: crecimiento y margen al tomarla. */
  inicio: { semana: number; ventasAnuales: Centavos; valor: Centavos };
}

export interface EmpresaExterna {
  desde: number;
  ventasAnuales: Centavos;
  crecimiento: number;
  margen: number;
  caja: Centavos;
  valor: Centavos;
  /** Recurrente (software) o no. */
  recurrente: boolean;
  /** Ajuste para que el valor siga desde donde estaba cuando dejaste de manejarla (sin saltos por cambiar de cuenta). */
  ajuste?: number;
  /** Margen al que tiende sin vos (el que tenía con vos, entre 3% y 12%): un supermercado no pasa a ganar como un software. */
  margenBase?: number;
  /** Deuda con bancos (empresas compradas, sobre todo si la compra fue apalancada): paga intereses y se va devolviendo. */
  deuda?: Centavos;
  /** Crecimiento propio al que tiende (empresas compradas: el de su mercado). */
  crecimientoBase?: number;
  /** Si la compraste: cuándo y cuánto pagaste por el 100% (precio al cerrar, en su moneda). */
  compra?: { semana: number; precio: Centavos; deudaCompra: Centavos };
  /** Biotecnología: lo que valen sus candidatos (pesados por sus chances) y lo que gasta por mes. */
  biotec?: { pipeline: Centavos; gastoMensual: Centavos };
  historial: { semana: number; valor: Centavos; ventasAnuales: Centavos }[];
}

// ---------------- Eventos, noticias y logros ----------------

export interface OpcionEvento {
  id: string;
  texto: string;
  detalle: string;
}

export interface EventoPendiente {
  id: string;
  defId: string;
  empresaId: string | null;
  semana: number;
  vence: number;
  urgente: boolean;
  titulo: string;
  texto: string;
  opciones: OpcionEvento[];
  /** Números del caso (montos, porcentajes) para aplicar la opción elegida. */
  datos: Record<string, number | string>;
}

export type TipoNoticia = 'empresa' | 'mercado' | 'mundo' | 'logro' | 'alerta' | 'competencia' | 'equipo';

export interface Noticia {
  id: string;
  semana: number;
  titulo: string;
  texto: string;
  tipo: TipoNoticia;
  empresaId?: string;
  /** Detalle paso a paso (por ejemplo, cómo se repartió la plata en un cierre). */
  pasos?: string[];
}

// ---------------- Bolsa (Fase 4) ----------------

/**
 * Historial de precios guardado en tríos planos [semana, valor, finDeMes (0/1), ...]: semanal los últimos dos años y
 * uno por mes antes. Plano y no como objetos porque la partida se copia entera cada semana y así cuesta cinco veces menos.
 */
export type HistorialPrecio = number[];

/** Un punto de un gráfico de precios (para leer el historial). */
export interface PuntoPrecio {
  s: number;
  v: number;
  m?: 1;
}

/** Una empresa que cotiza en la bolsa del mundo del juego (simulada con pocos números, una vez por mes). */
export interface EmpresaPublica {
  id: string;
  nombre: string;
  ticker: string;
  pais: PaisId;
  sector: SectorBolsaId;
  rubro: RubroId;
  descripcion: string;
  /** 'retirada': la bolsa la sacó (vale poco o es muy chica); sigue existiendo como empresa privada. */
  estado: 'cotiza' | 'quebrada' | 'retirada';
  semanaListada: number;
  semanaFin?: number;
  acciones: number;
  /** Precio por acción (centavos de la moneda del país, con decimales). */
  precio: number;
  /** Ventas anuales al ritmo de hoy (moneda del país). */
  ventas: Centavos;
  crecimiento: number;
  /** Crecimiento al que vuelve con los años (se acerca de a poco al del sector). */
  crecimientoBase: number;
  margen: number;
  margenBase: number;
  deuda: Centavos;
  reparto: number;
  /** Lo que el mercado espera que gane el trimestre que viene. */
  esperado: Centavos;
  ultimoResultado: null | { semana: number; ganancia: Centavos; esperado: Centavos; ventas: Centavos; movimiento: number };
  /** Dividendos por acción pagados en los últimos cuatro trimestres. */
  dividendos: number[];
  historial: HistorialPrecio;
  /** Divisiones de acciones que hizo (4 = cada acción pasó a ser 4). */
  splits?: number[];
  /** Precio al empezar la semana (para la variación). */
  precioSemanaAnterior: number;
  /** Si es tu empresa: su id (sus números salen de la empresa de verdad, no de la simulación de la bolsa). */
  empresaId?: string;
  /** Tu empresa: la caja que tiene (suma a lo que vale). */
  cajaNeta?: Centavos;
  /** Descuento que aplica el mercado (por ejemplo, acciones con voto múltiple). */
  descuento?: number;
}

export interface IndiceBolsa {
  id: string;
  nombre: string;
  pais?: PaisId;
  sector?: SectorBolsaId;
  valor: number;
  historial: HistorialPrecio;
}

export interface EstadoBolsa {
  empresas: EmpresaPublica[];
  indices: IndiceBolsa[];
  /** Precio de la onza de oro en dólares, y su historia a fin de cada mes (Fase 5). */
  oro?: { precioUSD: number; historial: { semana: number; precio: number }[] };
}

// ---------------- Magnates y ranking (Fase 5) ----------------

/** Montos de los magnates en millones de dólares de hoy. */
export type TenenciaMagnate =
  | { tipo: 'bolsa'; empresaId: string; parte: number }
  | { tipo: 'privada'; id: string; nombre: string; rubro: RubroId; sector: SectorBolsaId; valorUSD: number };

export interface Magnate {
  id: string;
  nombre: string;
  pais: PaisId;
  /** Año en que nació. */
  nacimiento: number;
  personalidad: PersonalidadMagnate;
  origen: 'fundador' | 'heredero' | 'comprador' | 'inversor';
  historia: string;
  empresas: TenenciaMagnate[];
  diversificadoUSD: number;
  deudaUSD: number;
  estado: 'activo' | 'quebrado' | 'murio';
  puesto: number | null;
  puestoAnterior: number | null;
  /** Fortuna (millones de dólares) a fin de cada trimestre, desde la semana `desde`. */
  historial: number[];
  desde: number;
  /** Lo que le fue pasando (compras, ventas, herencias). */
  vida: { semana: number; texto: string }[];
  /** Relación con vos (0 a 100). */
  relacion: number;
}

export interface EstadoMagnates {
  lista: Magnate[];
  /** Valores de los índices y del dólar en la última actualización (para mover las fortunas). */
  ref: { indices: Record<string, number>; tc: Record<PaisId, number> };
  tuPuesto: number | null;
  tuPuestoAnterior: number | null;
  mejorPuesto: number | null;
}

// ---------------- Startups para invertir y tu fondo (Fase 5) ----------------

export type EtapaStartupId = 'preseed' | 'seed' | 'serieA' | 'serieB' | 'serieC' | 'serieD';

/** Una ronda abierta de una startup del mundo. Montos en dólares. */
export interface RondaStartup {
  etapa: EtapaStartupId;
  montoUSD: number;
  preUSD: number;
  /** Semana en que abrió y en que cierra. */
  desde: number;
  cierra: number;
  /** Si te invitaron a vos (con tu plata) y a tu fondo. */
  paraVos: boolean;
  paraFondo: boolean;
  /** Lo que ya pusiste vos y tu fondo en esta ronda (dólares). */
  tuyoUSD: number;
  fondoUSD: number;
  /** Si es una ronda para abajo (valuación más baja que la anterior). */
  baja: boolean;
}

/** Una startup inventada que evoluciona sola. Montos en dólares. */
export interface Startup {
  id: string;
  nombre: string;
  pais: PaisId;
  rubro: RubroId;
  idea: string;
  fundadores: string;
  /** Qué tan buena es de verdad (0..1). No se muestra: se intuye por cómo crece. */
  calidad: number;
  etapa: EtapaStartupId | null;
  /** Ingresos anuales recurrentes (ARR) y crecimiento del último año. */
  arrUSD: number;
  crecimiento: number;
  acciones: number;
  /** Precio por acción de la última ronda. */
  precioUSD: number;
  /** Plata que pusieron todos los inversores (para la preferencia de liquidación). */
  invertidoUSD: number;
  /** Semana en que se le acaba la plata de la última ronda. */
  plataHasta: number;
  ronda: RondaStartup | null;
  estado: 'activa' | 'cerrada' | 'vendida' | 'bolsa';
  nacio: number;
  /** Semana en que terminó (cerró, la vendieron o salió a bolsa). */
  fin?: number;
  salidaUSD?: number;
  vida: { semana: number; texto: string }[];
  /** Valuación (post-money) en cada ronda. */
  rondas: { semana: number; etapa: EtapaStartupId; montoUSD: number; postUSD: number; baja: boolean }[];
}

/** Tu parte de una startup (con tu plata). `costo` en tu moneda; `costoUSD` en dólares. */
export interface TenenciaStartup {
  startupId: string;
  acciones: number;
  costo: Centavos;
  costoUSD: number;
  semana: number;
}

export interface FondoPropio {
  id: string;
  nombre: string;
  numero: number;
  estado: 'levantando' | 'invirtiendo' | 'cosechando' | 'cerrado' | 'fracasado';
  /** Meta al salir a levantar y tamaño final (dólares). */
  metaUSD: number;
  tamanoUSD: number;
  /** Semana en que salió a levantar, en que cerró (empieza a invertir) y en que termina. */
  desde: number;
  cierre: number;
  finInversion: number;
  fin: number;
  /** Plata sin invertir (dólares). */
  cajaUSD: number;
  invertidoUSD: number;
  /** Distribuciones a los inversores (incluye tu parte) y tu carry cobrado. */
  distribuidoUSD: number;
  carryUSD: number;
  /** Comisiones que te quedaron (netas del costo del equipo), en dólares. */
  comisionesUSD: number;
  /** Si el equipo invierte solo en las rondas a las que lo invitan. */
  automatico: boolean;
  tenencias: { startupId: string; acciones: number; invertidoUSD: number; semana: number }[];
  /** Lo que te costó tu parte (2%), en tu moneda. */
  aporteCosto: Centavos;
  historial: { semana: number; valorUSD: number; multiplo: number }[];
}

export interface EstadoStartups {
  lista: Startup[];
  proximoId: number;
  /** Tu reputación como inversor (0..100). */
  reputacion: number;
  tuyas: TenenciaStartup[];
  fondos: FondoPropio[];
  /** Lo que ganaste o perdiste en cada startup que terminó (para la historia y la reputación). */
  resultados: { startupId: string; nombre: string; semana: number; costoUSD: number; cobradoUSD: number; como: 'cerro' | 'vendida' | 'bolsa' | 'vendiste' }[];
}

// ---------------- Mercado de empresas (Fase 6) ----------------

export type TipoDuenioPrivada = 'familia' | 'fundador' | 'fondo' | 'magnate';
export type TipoProblemaOculto = 'deuda' | 'juicio' | 'cliente' | 'contable';

export interface ProblemaOculto {
  tipo: TipoProblemaOculto;
  /** Qué tan grave (fracción de las ventas de un año; en "contable", puntos de margen). */
  gravedad: number;
  /** Ya lo sabés (por la due diligence o porque explotó). */
  conocido: boolean;
}

export interface PersonaClave {
  nombre: string;
  cargo: string;
  /** Cuánto pesa en la empresa (0..1): si se va, se pierde algo de eso. */
  peso: number;
}

/** Una empresa privada del mundo (no la manejás vos): se simula una vez por mes con pocos números. */
export interface EmpresaPrivada {
  id: string;
  nombre: string;
  pais: PaisId;
  rubro: RubroId;
  sector: SectorBolsaId;
  anioFundacion: number;
  duenio: { tipo: TipoDuenioPrivada; nombre: string; magnateId?: string };
  /** Ventas anuales al ritmo de hoy, en la moneda del país. */
  ventas: Centavos;
  crecimiento: number;
  crecimientoBase: number;
  /** Margen que muestra (EBITDA sobre ventas). */
  margen: number;
  margenBase: number;
  deuda: Centavos;
  caja: Centavos;
  empleados: number;
  gente: PersonaClave[];
  problemas: ProblemaOculto[];
  estado: 'activa' | 'cerrada' | 'comprada';
  /** Si la compraste: el id de la empresa en tu holding. */
  empresaId?: string;
  /** Valor estimado a fin de cada trimestre (moneda del país). */
  historial: { semana: number; valor: Centavos; ventas: Centavos }[];
  semanaFin?: number;
}

export interface EstadoMercadoEmpresas {
  privadas: EmpresaPrivada[];
  /** Due diligence en curso o terminadas (por empresa). El costo va en tu moneda. */
  revisiones: { empresaId: string; desde: number; hasta: number; costo: Centavos }[];
  /** Tus negociaciones para comprar empresas privadas (Fase 6, parte 2). */
  negociaciones?: NegociacionCompra[];
  /** Pagos extra prometidos si a la empresa comprada le va bien (earn-out). */
  earnouts?: EarnOut[];
  /** Tus ofertas públicas por empresas que cotizan (compras hostiles). */
  opas?: { empresaId: string; semana: number; resultado: 'exito' | 'fracaso' | 'caballero' }[];
  /** Ofertas que te hicieron por tus empresas (Fase 6, parte 4). */
  recibidas?: OfertaRecibida[];
}

/** Una oferta que te hacen por una de tus empresas. Montos en la moneda de la empresa. */
export interface OfertaRecibida {
  id: string;
  empresaId: string;
  nombreEmpresa: string;
  semana: number;
  comprador: string;
  tipoComprador: 'empresa' | 'magnate';
  /** total: toda la empresa; parcial: una parte de tus acciones; equipo: solo la gente; hostil: oferta pública sin tu acuerdo. */
  tipo: 'total' | 'parcial' | 'equipo' | 'hostil';
  /** Lo que pagan por el 100% de la empresa. */
  precio: Centavos;
  /** En una compra parcial, qué parte de la empresa quieren (0 a 1). */
  parte?: number;
  /** Si ya la mejoraron una vez (no la mejoran de nuevo). */
  mejorada?: boolean;
  resultado: 'pendiente' | 'aceptada' | 'rechazada' | 'retirada' | 'vendida' | 'fracaso' | 'caballero' | 'noAprobaron';
}

/** Una oferta tuya por una empresa privada. Montos en la moneda de la empresa. */
export interface OfertaCompra {
  semana: number;
  /** Precio por el 100% que se paga al cerrar (con tu plata más la deuda). */
  precio: Centavos;
  /** Parte del precio que presta un banco a la empresa comprada (compra apalancada). */
  deuda: Centavos;
  /** Pago extra si en dos años las ventas llegan al objetivo. */
  earnout: Centavos;
  respuesta: 'acepta' | 'contraoferta' | 'rechaza';
  /** Parte del precio que pagás con acciones tuyas de una empresa que cotiza (Fase 6, parte 4). */
  acciones?: Centavos;
  /** De qué empresa tuya son esas acciones. */
  accionesDe?: string;
  /** Parte de la plata (sin la deuda) que pone un fondo socio, que se queda con esa parte de la empresa. */
  socio?: number;
  /** Lo que piden si contraofertan (precio al cerrar, con la misma deuda y earn-out). */
  contraoferta?: Centavos;
}

export interface NegociacionCompra {
  empresaId: string;
  ofertas: OfertaCompra[];
  /** Ofertas rechazadas: con tres se cansan y no atienden por un año. */
  rechazos: number;
  bloqueadaHasta?: number;
  estado: 'abierta' | 'comprada' | 'cerrada';
}

export interface EarnOut {
  /** La empresa comprada (en tu holding). */
  empresaId: string;
  nombre: string;
  /** En la moneda de la empresa. */
  monto: Centavos;
  ventasObjetivo: Centavos;
  vence: number;
  beneficiario: string;
  estado: 'pendiente' | 'pagado' | 'no alcanzo';
}

export interface EstadoPartida {
  formato: 'capitalist';
  version: number;
  semilla: string;
  anioInicio: number;
  semana: number;
  azar: Record<FlujoAzar, EstadoAzar>;
  mundo: EstadoMundo;
  bolsa: EstadoBolsa;
  /** Los magnates del mundo y el ranking (Fase 5). */
  magnates?: EstadoMagnates;
  /** Startups del mundo, tus inversiones de ángel y tu fondo (Fase 5). */
  startups?: EstadoStartups;
  /** Empresas privadas del mundo que se pueden comprar, y tus compras en curso (Fase 6). */
  mercadoEmpresas?: EstadoMercadoEmpresas;
  fundador: Fundador;
  empresas: Empresa[];
  noticias: Noticia[];
  pendientes: EventoPendiente[];
  logros: { id: string; semana: number }[];
  /** Última semana en que ocurrió cada evento (para no repetirlos seguido). */
  ultimosEventos: Record<string, number>;
  contador: number;
  /** Plata que salió del mundo del juego hacia afuera y entró desde afuera (para el control de "plata de la nada"). */
  ajustes: { moneda: string; monto: Centavos; motivo: string }[];
}

export interface Suceso {
  tipo: TipoNoticia;
  titulo: string;
  texto: string;
  /** Si frena el avance del tiempo hasta que decidas. */
  frena: boolean;
  /** Detalle paso a paso, opcional. */
  pasos?: string[];
  /** Ciudad a la que se refiere (para mostrar solo lo que te toca). */
  ciudadId?: string;
}

// ---------------- Rubros de época: videoclub, casa de fotos y venta por catálogo ----------------

/** Un local de barrio (videoclub o casa de fotos). */
export interface LocalBarrio {
  id: string;
  nombre: string;
  ciudadId: string;
  ubicacion: string;
  estado: 'enObra' | 'habilitando' | 'abierto';
  semanasRestantes: number;
  semanaApertura: number;
  alquilerMensual: Centavos;
  alquilerPorcentaje: number;
  resenas: { promedio: number; cantidad: number };
  conocimiento: number;
  clausura: number;
  obrasEnLaCalle: number;
  semanasParaRenovar: number;
  mercadoId: string;
  /** Casa de fotos: máquinas de revelado y si tiene impresión digital. */
  maquinas: number;
  digital: boolean;
  /** Semanas que le quedan a una máquina rota. */
  maquinaRota: number;
  semana: {
    /** Clientes que vinieron, los que se fueron sin lo que buscaban y los que no entraron por la fila. */
    clientes: number;
    perdidos: number;
    lleno: number;
    ventas: Centavos;
    costo: Centavos;
    /** Videoclub: alquileres; fotos: rollos revelados. */
    unidades: number;
  };
  mes: { ventas: Centavos; costo: Centavos; personal: Centavos; alquiler: Centavos; otros: Centavos; unidades: number };
  ebitdaMeses: Centavos[];
}

export interface MesBarrio {
  ventas: Centavos;
  costo: Centavos;
  personal: Centavos;
  /** Videoclub: alquileres; fotos: rollos revelados. */
  unidades: number;
  clientes: number;
  perdidos: number;
  /** Videoclub: recargos cobrados y copias usadas vendidas; fotos: copias digitales y fotos carnet. */
  extra1: Centavos;
  extra2: Centavos;
}

/** Los estrenos que salieron la misma semana (se compran juntos, con su cantidad de copias). */
export interface LoteEstreno {
  id: string;
  titulo: string;
  semana: number;
  /** Qué tan taquillera es (1 = un estreno común). */
  fuerza: number;
  copias: number;
  /** Lo que queda por amortizar de las copias. */
  valor: Centavos;
  /** Gente que la reservó y vuelve la semana que viene. */
  reservas: number;
  alquileres: number;
  /** Última semana: alquileres que se pidieron y los que se perdieron por falta de copias. */
  pedidos: number;
  faltaron: number;
}

export interface EstadoVideoclub {
  tipo: 'videoclub';
  locales: LocalBarrio[];
  precios: { estreno: Centavos; catalogo: Centavos };
  /** Recargo por día de atraso, como parte del precio del alquiler. */
  recargo: number;
  club: boolean;
  socios: number;
  /** Copias de cada estreno por local: las calcula el encargado o se fijan a mano. */
  compras: { auto: boolean; copias: number };
  estrenos: LoteEstreno[];
  catalogo: { titulos: number; valor: Centavos };
  semana: { alquileres: number; estrenos: number; ventas: Centavos; clientes: number; faltaron: number; reservas: number };
  mesActual: MesBarrio;
  meses: MesBarrio[];
}

export interface EstadoFotos {
  tipo: 'fotos';
  locales: LocalBarrio[];
  precios: { revelado: Centavos; copia: Centavos; rollo: Centavos; carnet: Centavos; digital: Centavos };
  unaHora: boolean;
  /** Rollos que quedaron sin revelar de la semana anterior (la máquina o la gente no alcanzó). */
  atrasados: number;
  semana: { rollos: number; digitales: number; carnet: number; ventas: Centavos; clientes: number; atrasados: number; demoraHoras: number };
  mesActual: MesBarrio;
  meses: MesBarrio[];
}

export interface TemporadaCatalogo {
  n: number;
  /** Cuál de las temporadas del año (índice en los datos). */
  indice: number;
  semanaInicio: number;
  largo: number;
  /** Catálogos enviados: a la lista propia, a listas alquiladas y a los que lo pidieron por un aviso. */
  propia: number;
  alquilada: number;
  avisos: number;
  /** Qué tanto gustó (1 = lo normal); se sabe a las pocas semanas. */
  acierto: number;
  revelado: boolean;
  /** Pedidos que se esperan en total, los que llegaron, los que se perdieron (teléfono ocupado o sin stock). */
  esperados: number;
  pedidos: number;
  perdidos: number;
  /** Clientes nuevos que entraron a la lista. */
  nuevos: number;
  ventas: Centavos;
  costoCatalogos: Centavos;
  sobrante: Centavos;
}

export interface EstadoCatalogo {
  tipo: 'catalogo';
  /** Clientes que compraron alguna vez (y siguen en la lista) y los que pidieron el catálogo por un aviso. */
  lista: number;
  interesados: number;
  temporada: TemporadaCatalogo | null;
  historia: TemporadaCatalogo[];
  /** Plan de la próxima temporada: catálogos a listas alquiladas (miles) y cuánto stock comprar (1 = lo esperado). */
  plan: { alquilada: number; stock: number; auto: boolean; pedido: boolean };
  /** Mercadería en el depósito (al costo) y la que viene en camino. */
  stock: Centavos;
  enCamino: { valor: Centavos; semanaLlegada: number } | null;
  /** Precio de la mercadería respecto del catálogo típico, y si el envío es gratis. */
  precio: number;
  envioGratis: boolean;
  /** Pedidos que esperan stock (se cancelan la mitad). */
  pendientes: number;
  conocimientoMarca: number;
  depositoAbierto: boolean;
  semanasObra: number;
  semana: { llamadas: number; pedidos: number; perdidos: number; ventas: Centavos; devoluciones: number };
  mesActual: { ventas: Centavos; costo: Centavos; pedidos: number; personal: Centavos; catalogos: Centavos };
  meses: { ventas: Centavos; costo: Centavos; pedidos: number; personal: Centavos; catalogos: Centavos }[];
}
