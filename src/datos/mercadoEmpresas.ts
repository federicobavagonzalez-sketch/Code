// Mercado de empresas (Fase 6): las empresas privadas del mundo que se pueden comprar.
// Solo datos: cuántas hay, de qué tamaño, quiénes son sus dueños, la gente clave y los problemas que esconden.

import type { PaisId } from './tipos';

/** Cuántas empresas privadas hay a la venta (o se podrían comprar) por país, y cada cuánto nace una nueva. */
export const EMPRESAS_PRIVADAS: Record<PaisId, { cantidad: number; nuevasPorMes: number; ventasMinUSD: number; ventasMaxUSD: number }> = {
  US: { cantidad: 70, nuevasPorMes: 0.6, ventasMinUSD: 400_000, ventasMaxUSD: 600_000_000 },
  AR: { cantidad: 50, nuevasPorMes: 0.4, ventasMinUSD: 150_000, ventasMaxUSD: 180_000_000 },
};

/** Descuento por ser privada: no se puede vender en un día como una acción. */
export const DESCUENTO_PRIVADA = 0.75;

/** Quiénes pueden ser los dueños, con su peso y cómo se comportan al vender. */
export const DUENIOS_PRIVADA = [
  { tipo: 'familia', peso: 0.4, nombre: 'Familia', apego: 0.25, texto: 'Una familia que la maneja hace años. Les importa quién la compra y si se mantiene el nombre.' },
  { tipo: 'fundador', peso: 0.3, nombre: 'Su fundador', apego: 0.15, texto: 'La fundó una persona que todavía la maneja. Si vende, quiere quedarse un tiempo o cobrar algo más si sale bien.' },
  { tipo: 'fondo', peso: 0.2, nombre: 'Un fondo de inversión', apego: 0, texto: 'Un fondo que la compró para venderla en unos años: vende al que pague más, sin vueltas.' },
  { tipo: 'magnate', peso: 0.1, nombre: 'Un magnate', apego: 0.35, texto: 'Es de uno de los 100 más ricos. Vende solo si el precio es muy bueno (o si le hace falta plata).' },
] as const;

/** Cargos de la gente clave (si se van después de la compra, la empresa pierde algo). */
export const CARGOS_CLAVE = ['Gerente general', 'Directora comercial', 'Jefe de operaciones', 'Directora de producto', 'Jefe de finanzas', 'Responsable de los clientes grandes'];

/** Problemas escondidos: la due diligence los puede descubrir. Probabilidad de que una empresa tenga cada uno. */
export const PROBLEMAS_OCULTOS = [
  { tipo: 'deuda', prob: 0.18, texto: 'Deudas que no figuran en los números: con proveedores, con el fisco o garantías firmadas.', efecto: 'Una deuda extra de entre 5% y 25% de las ventas de un año.' },
  { tipo: 'juicio', prob: 0.14, texto: 'Un juicio laboral o comercial en curso que puede terminar en una indemnización grande.', efecto: 'Se pierde entre 3% y 15% de las ventas de un año, en un pago.' },
  { tipo: 'cliente', prob: 0.16, texto: 'Un cliente muy grande que está por irse (o un contrato que vence y no se renueva).', efecto: 'Las ventas caen entre 10% y 30% de golpe.' },
  { tipo: 'contable', prob: 0.1, texto: 'Números inflados: ventas adelantadas o gastos escondidos.', efecto: 'El margen real es entre 3 y 8 puntos más bajo que el que muestra.' },
] as const;

/** La due diligence: cuánto cuesta (fracción del precio, con un mínimo en dólares), cuánto tarda y qué tanto encuentra. */
export const DUE_DILIGENCE = { costo: 0.012, minimoUSD: 15_000, semanas: 6, encuentra: 0.85 };

/** Prima típica sobre el valor estimado que piden los dueños para vender, según su tipo (antes del apego). */
export const PRIMA_BASE = 0.15;

/** Sufijos para los nombres de las empresas familiares y de fundador. */
export const SUFIJOS_PRIVADA: Record<PaisId, string[]> = {
  AR: ['e Hijos', 'Hnos.', 'S.A.', 'y Asociados', 'Grupo', 'S.R.L.'],
  US: ['& Sons', 'Brothers', 'Inc.', 'Group', '& Co.', 'Holdings'],
};

/** Abogados, contadores y bancos que arman la compra: fracción del precio, con un mínimo en dólares. */
export const HONORARIOS_COMPRA = { fraccion: 0.02, minimoUSD: 25_000 };

/** Cuánto vale para cada tipo de dueño un peso de earn-out (pago futuro si le va bien): menos que un peso hoy. */
export const PESO_EARNOUT: Record<'familia' | 'fundador' | 'fondo' | 'magnate', number> = { familia: 0.6, fundador: 0.8, fondo: 0.3, magnate: 0.5 };

/** Negociación: desde qué fracción de lo que piden contraofertan, cuántos rechazos aguantan y por cuánto dejan de atender. */
export const NEGOCIACION = { contraoferta: 0.85, ofensiva: 0.6, rechazos: 3, semanasBloqueo: 52, semanasContraoferta: 8 };

/** Compra apalancada: un banco presta a la empresa comprada hasta tantas veces lo que gana por año (contando su deuda). */
export const DEUDA_COMPRA = { vecesEbitda: 3.5 };

/** Earn-out: como mucho esta fracción del precio, a cobrar en tantas semanas si las ventas llegan al objetivo. */
export const EARNOUT = { maximo: 0.5, semanas: 104, crecimientoObjetivo: 0.1 };

/** Probabilidad de que cada persona clave se vaya al cambiar de dueño (más si era de una familia). */
export const SE_VA_GENTE = { base: 0.22, familia: 0.12 };

/** Comprar un competidor con tu empresa: prima que piden sus dueños y cómo se estima lo que vale. */
export const COMPRA_COMPETIDOR = { prima: 0.25, vecesEbitda: 5, vecesVentasSiPierde: 0.3, semanasEspera: 26 };

/**
 * Fusionar dos empresas de tu holding del mismo sector: ahorro de costos (puntos de margen), costo de juntarlas
 * (fracción de las ventas sumadas) y el riesgo de que las culturas choquen (frena el crecimiento y el margen).
 */
export const FUSION = { sinergia: 0.02, costo: 0.03, choque: 0.35, choqueCrecimiento: 0.04, choqueMargen: 0.02 };

/**
 * Oferta pública por una empresa que cotiza (compra hostil): prima mínima que suelen pedir los accionistas, cuánto
 * más piden si tiene píldora venenosa, cuántas la tienen, la chance de que aparezca un comprador amigo del
 * directorio (y cuánto más paga) y cuánto hay que esperar para volver a intentarlo.
 */
export const OPA = { primaBase: 0.25, pildora: 0.15, conPildora: 0.3, caballero: 0.3, caballeroExtra: 0.08, semanasEspera: 52, amistosaExtra: 0.1 };

// ---------------- Que te compren a vos (Fase 6, parte 4) ----------------

/**
 * Ofertas por tus empresas (la que manejás y las de tu holding): chance por mes de cada una, tamaño mínimo para que
 * alguien se interese, cuánto tiene que tener la empresa, cuánto esperan después de un no, semanas para contestar,
 * primas (una empresa del sector paga más que un magnate porque ahorra costos al juntarlas), la compra de una parte
 * y la compra solo del equipo (cuánto pagan por persona), y la chance de que mejoren la oferta si pedís más.
 */
export const OFERTAS_RECIBIDAS = {
  porMes: 1 / 30,
  minimoUSD: 300_000,
  semanasPrimera: 52,
  semanasEspera: 26,
  plazo: 4,
  primaEmpresa: [0.15, 0.45] as [number, number],
  primaMagnate: [0.0, 0.25] as [number, number],
  chanceEmpresa: 0.55,
  chanceParcial: 0.3,
  parcialParte: [0.1, 0.25] as [number, number],
  parcialPrima: [-0.05, 0.12] as [number, number],
  equipoPorPersonaUSD: [40_000, 110_000] as [number, number],
  equipoMinimoPersonas: 5,
  chanceEquipo: 0.4,
  mejora: 0.5,
  mejoraSuba: [0.05, 0.15] as [number, number],
};

/**
 * Oferta hostil por tu empresa que cotiza (solo si no tenés la mayoría de los votos): chance por mes, cuánto más
 * probable si la acción cayó, la prima, qué tanto piden los accionistas para vender, el costo de pelear (bancos y
 * abogados, fracción de lo que vale en la bolsa) y cuánto suben la vara pelear y la píldora venenosa; y el comprador amigo.
 */
export const OPA_RECIBIDA = {
  porMes: 1 / 60,
  caida: 0.25,
  prima: [0.25, 0.5] as [number, number],
  necesita: 0.3,
  pesoVotos: 0.8,
  escala: 0.06,
  costoPelear: 0.005,
  pelear: 0.1,
  pildora: 0.15,
  pildoraCaida: 0.05,
  caballero: 0.5,
  caballeroExtra: [0.05, 0.12] as [number, number],
  semanasEspera: 52,
};

/** Cuánto vale para cada tipo de dueño un peso pagado con acciones tuyas que cotizan (en vez de plata). */
export const PESO_ACCIONES: Record<'familia' | 'fundador' | 'fondo' | 'magnate', number> = { familia: 0.8, fundador: 0.9, fondo: 0.85, magnate: 0.9 };

/** Comprar en sociedad: un fondo pone parte de la plata (como mucho esta fracción), solo en compras grandes, y armar la sociedad cuesta. */
export const SOCIO_COMPRA = { maximo: 0.49, minimoUSD: 1_000_000, honorariosUSD: 20_000 };

/** Fondos que se asocian con vos para comprar (inventados). */
export const FONDOS_SOCIOS: Record<'AR' | 'US', string[]> = {
  AR: ['Pampa Capital', 'Cordillera Inversiones', 'Río de la Plata Partners', 'Andes Equity'],
  US: ['Northfield Capital', 'Bluestone Equity', 'Harbor Lane Partners', 'Granite Peak Capital'],
};
