// Forma del estado de una partida. Todo es un objeto simple (JSON): sin clases ni funciones
// adentro, así se guarda, se copia y se migra fácil.

import type { EstadoAzar, FlujoAzar } from './nucleo/azar';
import type { Centavos } from './nucleo/dinero';
import type { CierreMensual, Libro } from './contabilidad/libro';
import type { FamiliaId, Habilidad, PaisId, RubroId, Segmento } from '../datos/tipos';

export type { FamiliaId, Habilidad, PaisId, RubroId, Segmento };

export const VERSION_FORMATO = 1;

// ---------------- Mundo ----------------

export type FaseCiclo = 'crecimiento' | 'enfriamiento' | 'recesion' | 'recuperacion';

export interface EstadoPais {
  id: PaisId;
  inflacionAnual: number;
  /** Nivel de precios: 1 al empezar la partida. Los montos de los datos (año base) se multiplican por esto. */
  indicePrecios: number;
  /** Índice de precios de EE. UU. no aplica: cada país lleva el suyo. */
  tipoDeCambio: number;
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
}

/** Lo que entró y salió de tu bolsillo en un mes. Caja final = inicial + sueldo + dividendos − costo de vida − intereses + otros. */
export interface MovimientosFundador {
  sueldoNeto: Centavos;
  dividendosNetos: Centavos;
  costoDeVida: Centavos;
  intereses: Centavos;
  otros: Centavos;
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
  cuotasImpagas: number;
  semanaOtorgado: number;
}

export type TipoAccionista = 'fundador' | 'amigosFamilia' | 'pool' | 'empleado';

export interface Accionista {
  id: string;
  nombre: string;
  tipo: TipoAccionista;
  acciones: number;
  aportado: Centavos;
}

export interface Ronda {
  id: string;
  tipo: 'amigosFamilia' | 'aporteFundador' | 'pool';
  semana: number;
  monto: Centavos;
  accionesNuevas: number;
  precioPorAccion: number; // centavos por acción (puede tener decimales)
  preMoney: Centavos;
  postMoney: Centavos;
  detalle: string;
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

export type EstadoOperacion = EstadoSoftware | EstadoHogar | EstadoGastronomia;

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
  estado: 'operando' | 'quebrada' | 'cerrada' | 'vendida';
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

export interface EstadoPartida {
  formato: 'capitalist';
  version: number;
  semilla: string;
  anioInicio: number;
  semana: number;
  azar: Record<FlujoAzar, EstadoAzar>;
  mundo: EstadoMundo;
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
