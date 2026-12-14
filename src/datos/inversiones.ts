// Inversiones personales simples: plazo fijo, bonos, oro, inmuebles para alquilar y préstamos con tus acciones como
// garantía. Números aproximados a los reales de 2026 (tasas, comisiones de escribanos e inmobiliarias, rentas de
// alquiler en dólares). Los inmuebles son ejemplos típicos de cada país, sin direcciones reales.

import type { PaisId } from './tipos';

export interface DatosPlazoFijo {
  /** Plazos posibles en semanas. */
  plazos: number[];
  /** Tasa anual = tasa de referencia del país + esto (los plazos largos pagan un poco más). */
  primaPorPlazo: Record<number, number>;
  /** Lo que rinde la plata quieta en la cuenta (fondo de liquidez), sobre la tasa de referencia. */
  cuentaRemunerada: number;
  /** Impuesto a los intereses para una persona. */
  impuestoIntereses: number;
  minimoUSD: number;
}

export interface DatosBono {
  id: string;
  pais: PaisId;
  nombre: string;
  descripcion: string;
  /** Moneda en que paga: la del país o dólares. */
  moneda: 'local' | 'USD';
  /** Rendimiento anual = tasa de referencia (del país o de EE. UU. si es en dólares) + este margen. */
  margen: number;
  /** Años hasta que vence (cuánto se mueve el precio si cambian las tasas). */
  duracion: number;
  /** Probabilidad por año de que no pague (y cuánto se recupera si pasa). Sube en recesión. */
  riesgoImpago: number;
  recupero: number;
  comision: number;
}

export interface DatosOro {
  precioInicialUSD: number; // por onza
  /** Lo que sube por año además de la inflación de EE. UU., y cuánto se sacude. */
  realAnual: number;
  volatilidadAnual: number;
  /** Comisión de compra y venta (lingotes y certificados). */
  comision: number;
  /** Lo que cuesta guardarlo por año. */
  custodiaAnual: number;
}

export interface DatosInmueble {
  id: string;
  pais: PaisId;
  nombre: string;
  descripcion: string;
  /** Precio en dólares de 2026. */
  precioUSD: number;
  /** Alquiler por año sobre el precio (antes de gastos). */
  rentaBruta: number;
  /** Meses que suele estar vacío por año. */
  vacanciaMeses: number;
  /** Cuánto sube su valor por año además de la inflación en dólares, y cuánto se sacude con el ciclo. */
  realAnual: number;
  sensibilidadCiclo: number;
}

export interface DatosInmueblesPais {
  /** Escritura, impuestos de sellos y comisión al comprar; comisión e impuestos al vender. */
  costoCompra: number;
  costoVenta: number;
  /** Impuestos, expensas, seguro y mantenimiento por año, sobre el valor. */
  gastosAnuales: number;
  /** Impuesto a los alquileres cobrados. */
  impuestoAlquiler: number;
}

export interface DatosPrestamoAcciones {
  /** Tasa anual = tasa de referencia del país + este margen. */
  margen: number;
  /** Qué parte del valor de tus acciones te prestan: las que cotizan y las de empresas privadas (0 = no aceptan). */
  cotizantes: number;
  privadas: number;
  /** Si la deuda pasa esta parte de la garantía, el banco vende tus acciones (llamado de margen). */
  limite: number;
}

export const PLAZO_FIJO: Record<PaisId, DatosPlazoFijo> = {
  AR: { plazos: [4, 13, 26, 52], primaPorPlazo: { 4: -0.02, 13: -0.01, 26: 0, 52: 0.005 }, cuentaRemunerada: -0.05, impuestoIntereses: 0, minimoUSD: 50 },
  US: { plazos: [13, 26, 52, 104], primaPorPlazo: { 13: 0, 26: 0.002, 52: 0.004, 104: 0.006 }, cuentaRemunerada: -0.01, impuestoIntereses: 0.24, minimoUSD: 500 },
};

export const BONOS: DatosBono[] = [
  { id: 'ar-pesos', pais: 'AR', nombre: 'Bono del Tesoro en pesos', descripcion: 'Le prestás al Estado en pesos a dos años. Paga más que un plazo fijo, pero si suben las tasas su precio cae.', moneda: 'local', margen: 0.02, duracion: 2, riesgoImpago: 0.01, recupero: 0.6, comision: 0.005 },
  { id: 'ar-dolares', pais: 'AR', nombre: 'Bono argentino en dólares 2035', descripcion: 'Le prestás al Estado en dólares. Paga mucho más que el Tesoro de EE. UU. porque la Argentina ya dejó de pagar varias veces: en una crisis vale la mitad.', moneda: 'USD', margen: 0.065, duracion: 6, riesgoImpago: 0.03, recupero: 0.45, comision: 0.006 },
  { id: 'us-tesoro', pais: 'US', nombre: 'Bono del Tesoro a 10 años', descripcion: 'Le prestás al gobierno de EE. UU. Es lo más seguro que hay, pero si las tasas suben su precio cae.', moneda: 'USD', margen: 0.005, duracion: 8, riesgoImpago: 0, recupero: 1, comision: 0.001 },
  { id: 'us-empresas', pais: 'US', nombre: 'Bonos de empresas de alto rendimiento', descripcion: 'Un fondo con deuda de muchas empresas endeudadas. Paga bastante más, y en una recesión varias dejan de pagar.', moneda: 'USD', margen: 0.035, duracion: 4, riesgoImpago: 0.035, recupero: 0.4, comision: 0.003 },
];

export const ORO: DatosOro = { precioInicialUSD: 4000, realAnual: 0.01, volatilidadAnual: 0.15, comision: 0.015, custodiaAnual: 0.002 };

export const INMUEBLES_PAIS: Record<PaisId, DatosInmueblesPais> = {
  AR: { costoCompra: 0.07, costoVenta: 0.04, gastosAnuales: 0.012, impuestoAlquiler: 0.15 },
  US: { costoCompra: 0.04, costoVenta: 0.07, gastosAnuales: 0.02, impuestoAlquiler: 0.24 },
};

export const INMUEBLES: DatosInmueble[] = [
  { id: 'ar-mono', pais: 'AR', nombre: 'Monoambiente para alquilar', descripcion: 'Un monoambiente en un barrio con estudiantes y gente joven. Se alquila rápido; rinde poco en dólares.', precioUSD: 85_000, rentaBruta: 0.05, vacanciaMeses: 1, realAnual: 0.005, sensibilidadCiclo: 0.06 },
  { id: 'ar-tres', pais: 'AR', nombre: 'Departamento de tres ambientes', descripcion: 'Para una familia, en un barrio residencial. El clásico ladrillo argentino: guarda valor en dólares.', precioUSD: 210_000, rentaBruta: 0.04, vacanciaMeses: 1, realAnual: 0.01, sensibilidadCiclo: 0.06 },
  { id: 'ar-local', pais: 'AR', nombre: 'Local comercial a la calle', descripcion: 'En una avenida comercial de una ciudad del interior. Rinde más, pero si cae el consumo queda vacío meses.', precioUSD: 160_000, rentaBruta: 0.07, vacanciaMeses: 2.5, realAnual: 0, sensibilidadCiclo: 0.12 },
  { id: 'ar-galpon', pais: 'AR', nombre: 'Galpón logístico en el conurbano', descripcion: 'Un depósito grande cerca de una autopista. Lo alquilan empresas de logística por varios años.', precioUSD: 650_000, rentaBruta: 0.075, vacanciaMeses: 2, realAnual: 0.005, sensibilidadCiclo: 0.1 },
  { id: 'ar-oficinas', pais: 'AR', nombre: 'Piso de oficinas en el centro', descripcion: 'Un piso entero de oficinas. Desde que se trabaja desde casa, cuesta alquilarlas.', precioUSD: 1_200_000, rentaBruta: 0.06, vacanciaMeses: 3, realAnual: -0.005, sensibilidadCiclo: 0.15 },
  { id: 'ar-edificio', pais: 'AR', nombre: 'Edificio de departamentos', descripcion: 'Veinte departamentos para alquilar. Hay que administrarlo, pero el riesgo se reparte.', precioUSD: 3_400_000, rentaBruta: 0.05, vacanciaMeses: 1.2, realAnual: 0.01, sensibilidadCiclo: 0.07 },
  { id: 'us-condo', pais: 'US', nombre: 'Departamento en Florida', descripcion: 'Un departamento de dos dormitorios cerca de la playa. Se alquila bien; los seguros contra huracanes son caros.', precioUSD: 420_000, rentaBruta: 0.065, vacanciaMeses: 1, realAnual: 0.01, sensibilidadCiclo: 0.08 },
  { id: 'us-casa', pais: 'US', nombre: 'Casa para alquilar en Texas', descripcion: 'Una casa de tres dormitorios en un suburbio que crece. Alquiler estable a familias.', precioUSD: 360_000, rentaBruta: 0.07, vacanciaMeses: 0.8, realAnual: 0.012, sensibilidadCiclo: 0.07 },
  { id: 'us-edificio', pais: 'US', nombre: 'Edificio de doce unidades en el Medio Oeste', descripcion: 'Departamentos para alquilar en una ciudad mediana. Rinde más que en la costa; se valoriza menos.', precioUSD: 2_600_000, rentaBruta: 0.08, vacanciaMeses: 1, realAnual: 0.003, sensibilidadCiclo: 0.08 },
  { id: 'us-local', pais: 'US', nombre: 'Locales en un centro comercial', descripcion: 'Una tira de locales con estacionamiento. Si cierran los comercios, queda vacío.', precioUSD: 1_800_000, rentaBruta: 0.085, vacanciaMeses: 2, realAnual: -0.002, sensibilidadCiclo: 0.14 },
  { id: 'us-deposito', pais: 'US', nombre: 'Depósito logístico', descripcion: 'Un centro de distribución alquilado a una empresa de envíos por diez años.', precioUSD: 7_500_000, rentaBruta: 0.065, vacanciaMeses: 1, realAnual: 0.01, sensibilidadCiclo: 0.09 },
  { id: 'us-oficinas', pais: 'US', nombre: 'Torre de oficinas en una gran ciudad', descripcion: 'Un edificio de oficinas entero. Vale mucho, pero desde el trabajo remoto cuesta llenarlo.', precioUSD: 45_000_000, rentaBruta: 0.07, vacanciaMeses: 3, realAnual: -0.01, sensibilidadCiclo: 0.18 },
];

export const PRESTAMO_ACCIONES: Record<PaisId, DatosPrestamoAcciones> = {
  AR: { margen: 0.06, cotizantes: 0.4, privadas: 0, limite: 0.6 },
  US: { margen: 0.025, cotizantes: 0.5, privadas: 0.2, limite: 0.7 },
};
