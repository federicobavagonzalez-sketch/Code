// Startups inventadas del mundo (para invertir como ángel o con tu fondo) y las reglas de un fondo de capital de
// riesgo propio. Referencias aproximadas: EE. UU., 2026, en dólares; la Argentina con cheques y valuaciones más chicos.
// Solo datos: la lógica está en el motor (patrimonio, startups).

import type { RubroId } from './tipos';

export type EtapaStartup = 'preseed' | 'seed' | 'serieA' | 'serieB' | 'serieC' | 'serieD';

export interface DatosEtapaStartup {
  nombre: string;
  /** Valuación antes de la plata nueva (pre-money), en dólares, para EE. UU. */
  preUSD: [number, number];
  /** Qué parte de la empresa se vende en la ronda. */
  fraccion: [number, number];
  /** Ingresos anuales (ARR) que se esperan para levantar esta ronda, en dólares (EE. UU.). */
  arrEsperadoUSD: number;
  /** Meses que dura la plata de la ronda (después, necesitan otra o cierran). */
  mesesDePlata: [number, number];
  /** Qué parte de la ronda pueden poner ángeles (vos con tu plata) y un fondo chico como el tuyo. */
  cupoAngel: number;
  cupoFondo: number;
  /** Probabilidad por mes de que la compren (si la cosa va bien) y de que salga a bolsa. */
  venta: number;
  bolsa: number;
  /** Cuánto paga un comprador o la bolsa, en veces los ingresos anuales. */
  multiploSalida: [number, number];
}

export const ETAPAS_STARTUP: Record<EtapaStartup, DatosEtapaStartup> = {
  preseed: { nombre: 'Pre-seed', preUSD: [4_000_000, 12_000_000], fraccion: [0.1, 0.15], arrEsperadoUSD: 0, mesesDePlata: [12, 18], cupoAngel: 0.4, cupoFondo: 0.6, venta: 0, bolsa: 0, multiploSalida: [0, 0] },
  seed: { nombre: 'Seed', preUSD: [12_000_000, 30_000_000], fraccion: [0.15, 0.22], arrEsperadoUSD: 150_000, mesesDePlata: [15, 22], cupoAngel: 0.2, cupoFondo: 0.5, venta: 0.002, bolsa: 0, multiploSalida: [3, 8] },
  serieA: { nombre: 'Serie A', preUSD: [35_000_000, 90_000_000], fraccion: [0.15, 0.22], arrEsperadoUSD: 1_500_000, mesesDePlata: [18, 26], cupoAngel: 0.06, cupoFondo: 0.35, venta: 0.004, bolsa: 0, multiploSalida: [5, 12] },
  serieB: { nombre: 'Serie B', preUSD: [90_000_000, 220_000_000], fraccion: [0.12, 0.2], arrEsperadoUSD: 8_000_000, mesesDePlata: [20, 28], cupoAngel: 0.02, cupoFondo: 0.2, venta: 0.006, bolsa: 0.001, multiploSalida: [6, 14] },
  serieC: { nombre: 'Serie C', preUSD: [300_000_000, 700_000_000], fraccion: [0.1, 0.16], arrEsperadoUSD: 30_000_000, mesesDePlata: [22, 30], cupoAngel: 0.01, cupoFondo: 0.1, venta: 0.007, bolsa: 0.005, multiploSalida: [7, 15] },
  serieD: { nombre: 'Serie D', preUSD: [900_000_000, 2_500_000_000], fraccion: [0.08, 0.13], arrEsperadoUSD: 90_000_000, mesesDePlata: [24, 34], cupoAngel: 0.005, cupoFondo: 0.06, venta: 0.007, bolsa: 0.012, multiploSalida: [8, 16] },
};

export const ORDEN_STARTUP: EtapaStartup[] = ['preseed', 'seed', 'serieA', 'serieB', 'serieC', 'serieD'];

/** En la Argentina las rondas son más chicas y las valuaciones más bajas (más riesgo, menos fondos). */
export const AJUSTE_PAIS_STARTUP: Record<'AR' | 'US', { valuacion: number; cierre: number }> = {
  US: { valuacion: 1, cierre: 1 },
  AR: { valuacion: 0.45, cierre: 1.25 },
};

/** Rubros donde nacen startups, con qué hacen (para la ficha) y cuánto pueden crecer. */
export const RUBROS_STARTUP: { rubro: RubroId; ideas: string[]; crecimiento: number }[] = [
  { rubro: 'saas', crecimiento: 1, ideas: ['Software para que los estudios contables cierren el mes en un día', 'Un sistema de turnos y facturación para clínicas chicas', 'Una herramienta para que los equipos de ventas sepan a quién llamar primero', 'Software de seguridad para empresas medianas'] },
  { rubro: 'app', crecimiento: 1.15, ideas: ['Una app para armar planes con amigos y dividir gastos', 'Una app de entrenamiento con un coach que se adapta', 'Una app para aprender idiomas hablando'] },
  { rubro: 'pagos', crecimiento: 1.1, ideas: ['Cobros con QR para comercios de barrio', 'Pagos internacionales para trabajadores independientes', 'Una billetera para cobrar sueldos en dólares'] },
  { rubro: 'compraventa', crecimiento: 1, ideas: ['Compra y venta de autos usados con garantía', 'Un mercado de repuestos industriales', 'Ropa de segunda mano verificada'] },
  { rubro: 'delivery', crecimiento: 0.9, ideas: ['Supermercado en 15 minutos', 'Envíos el mismo día para tiendas online'] },
  { rubro: 'videojuegos', crecimiento: 1.2, ideas: ['Un juego de estrategia para celular', 'Herramientas para hacer juegos más rápido'] },
  { rubro: 'cursosOnline', crecimiento: 0.9, ideas: ['Cursos de programación con trabajo asegurado', 'Clases particulares en vivo para secundaria'] },
  { rubro: 'medicamentos', crecimiento: 1.25, ideas: ['Un tratamiento nuevo para una enfermedad rara', 'Un anticuerpo contra un tipo de cáncer'] },
  { rubro: 'dispositivos', crecimiento: 1.05, ideas: ['Un monitor de glucosa sin pinchazos', 'Un parche que mide el corazón en casa'] },
  { rubro: 'baterias', crecimiento: 1.15, ideas: ['Baterías para guardar la energía de la red', 'Celdas más baratas para autos eléctricos'] },
  { rubro: 'solar', crecimiento: 0.9, ideas: ['Paneles solares para techos con alquiler mensual', 'Software para manejar parques solares'] },
  { rubro: 'financiera', crecimiento: 1, ideas: ['Préstamos para pymes con datos de sus ventas', 'Crédito para comprar en cuotas sin tarjeta'] },
];

/** Partes para inventar nombres de startups. */
export const NOMBRES_STARTUP = {
  raices: ['Nubo', 'Kova', 'Lumen', 'Brava', 'Pampa', 'Zeta', 'Orbi', 'Tandem', 'Quanta', 'Vela', 'Ruta', 'Faro', 'Nimbo', 'Alto', 'Moka', 'Trama', 'Kuro', 'Sendo', 'Pulso', 'Ondo', 'Brisa', 'Cardo', 'Hilo', 'Rumbo', 'Yerba', 'Talo', 'Volta', 'Lince', 'Grano', 'Ceibo', 'Astra', 'Mira'],
  finales: ['', 'ly', 'io', 'Labs', 'Pay', 'Hub', 'AI', 'Go', 'Bio', 'Works', 'Health', 'Energy', 'Data', 'Box'],
};

/** Startups nuevas que aparecen por mes en cada país (media). */
export const NUEVAS_POR_MES: Record<'AR' | 'US', number> = { US: 1.6, AR: 0.8 };

/** Cheque mínimo para un ángel, en dólares. */
export const CHEQUE_MINIMO_USD: Record<'AR' | 'US', number> = { US: 25_000, AR: 10_000 };

// ---------------- Tu fondo de capital de riesgo ----------------

export const FONDO = {
  /** Comisión anual sobre el tamaño del fondo durante los años de inversión, y después sobre lo invertido que queda. */
  comision: 0.02,
  comisionDespues: 0.015,
  /** Parte de las ganancias que se lleva quien maneja el fondo (carry), una vez devuelta la plata a los inversores. */
  carry: 0.2,
  /** Lo que ponés vos de tu bolsillo (parte del fondo). */
  aporte: 0.02,
  /** Años para invertir y años de vida total. */
  aniosInversion: 5,
  aniosVida: 10,
  /** Lo que cuesta el equipo y la oficina del fondo, por año, en parte del tamaño (sale de la comisión). */
  costoEquipo: 0.009,
  /** Abogados y viajes para levantar el fondo, en dólares (los pagás vos aunque no cierre). */
  costoLevantar: [80_000, 250_000] as [number, number],
  /** Meses que tarda levantarlo. */
  mesesLevantar: [6, 12] as [number, number],
  /** Al terminar, lo que queda se vende a otro fondo con descuento. */
  descuentoFinal: 0.3,
  /** Reputación como inversor que se necesita, y tamaño máximo razonable según la reputación (dólares). */
  reputacionMinima: 25,
  tamanos: [
    { reputacion: 25, maximoUSD: 15_000_000 },
    { reputacion: 40, maximoUSD: 50_000_000 },
    { reputacion: 55, maximoUSD: 150_000_000 },
    { reputacion: 70, maximoUSD: 400_000_000 },
    { reputacion: 85, maximoUSD: 1_000_000_000 },
  ],
};

export const NOMBRES_FONDO = ['Capital', 'Ventures', 'Partners', 'Ventures', 'Fund'];
