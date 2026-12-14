// Contabilidad de partida doble. Cada movimiento es un asiento que suma en una cuenta y resta
// en otra: la plata no se crea, solo se mueve. El estado de resultados, el balance y el flujo
// de caja salen del mismo libro, así que siempre cierran.
//
// Convención: saldos "deudores positivos". Activos y gastos suman (+); pasivos, patrimonio e
// ingresos restan (−). La suma de todos los saldos es siempre 0.

import type { Centavos } from '../nucleo/dinero';

export const CUENTAS_ACTIVO = [
  'caja',
  'cuentasPorCobrar',
  'inventario',
  'ivaCredito',
  'depositos',
  'activoFijo',
  'amortizacionAcumulada', // resta del activo fijo (saldo negativo)
  'cartera', // préstamos dados a clientes (fintech y bancos)
  'previsiones', // lo que se calcula que no se va a cobrar de la cartera (saldo negativo)
  'llave', // valor llave: lo pagado por negocios comprados (competidores) por encima de sus bienes
] as const;

export const CUENTAS_PASIVO = [
  'cuentasPorPagar',
  'sueldosAPagar',
  'cargasAPagar',
  'aguinaldoAPagar',
  'ivaAPagar',
  'impuestosAPagar',
  'ingresosDiferidos',
  'deudaBancaria',
  'notasConvertibles',
  'fondosClientes', // plata de clientes que tenés vos: depósitos, billeteras, ventas de comercios por acreditar
  'fondeo', // líneas de bancos y fideicomisos que fondean la cartera
] as const;

export const CUENTAS_PATRIMONIO = ['capital', 'resultadosAcumulados'] as const;

export const CUENTAS_INGRESO = ['ventas', 'otrosIngresos'] as const;

export const CUENTAS_GASTO = [
  'costoVentas',
  'servidores',
  'comisiones',
  'costoFondeo',
  'incobrables',
  'impuestosVentas',
  'sueldos',
  'cargasSociales',
  'alquileres',
  'marketing',
  'investigacion',
  'gastosGenerales',
  'capacitacion',
  'indemnizaciones',
  'amortizaciones',
  'intereses',
  'otrosGastos',
  'impuestoGanancias',
] as const;

export type CuentaActivo = (typeof CUENTAS_ACTIVO)[number];
export type CuentaPasivo = (typeof CUENTAS_PASIVO)[number];
export type CuentaPatrimonio = (typeof CUENTAS_PATRIMONIO)[number];
export type CuentaIngreso = (typeof CUENTAS_INGRESO)[number];
export type CuentaGasto = (typeof CUENTAS_GASTO)[number];
export type Cuenta = CuentaActivo | CuentaPasivo | CuentaPatrimonio | CuentaIngreso | CuentaGasto;

export const TODAS_LAS_CUENTAS: readonly Cuenta[] = [
  ...CUENTAS_ACTIVO,
  ...CUENTAS_PASIVO,
  ...CUENTAS_PATRIMONIO,
  ...CUENTAS_INGRESO,
  ...CUENTAS_GASTO,
];

export const NOMBRE_CUENTA: Record<Cuenta, string> = {
  caja: 'Caja y bancos',
  cuentasPorCobrar: 'Cuentas por cobrar',
  inventario: 'Mercadería y stock',
  ivaCredito: 'IVA a favor',
  depositos: 'Depósitos en garantía',
  activoFijo: 'Bienes de uso (equipos, obra, vehículos)',
  amortizacionAcumulada: 'Amortización acumulada',
  cartera: 'Préstamos a clientes (cartera)',
  previsiones: 'Previsión por incobrables',
  llave: 'Valor llave (negocios comprados)',
  cuentasPorPagar: 'Proveedores a pagar',
  sueldosAPagar: 'Sueldos a pagar',
  cargasAPagar: 'Cargas sociales a pagar',
  aguinaldoAPagar: 'Aguinaldo a pagar',
  ivaAPagar: 'IVA a pagar',
  impuestosAPagar: 'Impuesto a las ganancias a pagar',
  ingresosDiferidos: 'Cobrado por adelantado (servicio a prestar)',
  deudaBancaria: 'Préstamos bancarios',
  notasConvertibles: 'Notas convertibles (deuda que se vuelve acciones)',
  fondosClientes: 'Plata de clientes (depósitos, billeteras, comercios por acreditar)',
  fondeo: 'Fondeo de la cartera (líneas y fideicomisos)',
  capital: 'Capital aportado',
  resultadosAcumulados: 'Resultados de años anteriores',
  ventas: 'Ventas',
  otrosIngresos: 'Otros ingresos',
  costoVentas: 'Costo de lo vendido',
  servidores: 'Servidores e infraestructura',
  comisiones: 'Comisiones (tarjetas, apps)',
  costoFondeo: 'Costo del fondeo (intereses de depósitos y líneas)',
  incobrables: 'Cargo por incobrables',
  impuestosVentas: 'Ingresos brutos y tasas',
  sueldos: 'Sueldos',
  cargasSociales: 'Cargas sociales y beneficios',
  alquileres: 'Alquileres',
  marketing: 'Marketing',
  investigacion: 'Investigación y desarrollo (laboratorios y ensayos)',
  gastosGenerales: 'Gastos generales',
  capacitacion: 'Capacitación',
  indemnizaciones: 'Indemnizaciones',
  amortizaciones: 'Amortizaciones',
  intereses: 'Intereses',
  otrosGastos: 'Otros gastos',
  impuestoGanancias: 'Impuesto a las ganancias',
};

export type CategoriaFlujo = 'operativo' | 'inversion' | 'financiacion';

export interface LineaAsiento {
  cuenta: Cuenta;
  /** Positivo = debe, negativo = haber. */
  monto: Centavos;
}

export interface Asiento {
  semana: number;
  concepto: string;
  lineas: LineaAsiento[];
}

export interface Periodo {
  /** Movimiento neto de cada cuenta en el período (misma convención de signos). */
  movimientos: Partial<Record<Cuenta, Centavos>>;
  flujo: Record<CategoriaFlujo, Centavos>;
  cajaInicial: Centavos;
}

export interface Libro {
  saldos: Record<Cuenta, Centavos>;
  mes: Periodo;
  /** Últimos asientos, para mostrar el libro diario. */
  diario: Asiento[];
}

export interface CierreMensual {
  semana: number;
  anio: number;
  mes: number;
  movimientos: Partial<Record<Cuenta, Centavos>>;
  saldos: Record<Cuenta, Centavos>;
  flujo: Record<CategoriaFlujo, Centavos>;
  cajaInicial: Centavos;
  cajaFinal: Centavos;
  /** Indicadores propios del rubro en ese mes (para gráficos e historia). */
  indicadores: Record<string, number>;
}

const MAX_DIARIO = 80;

function saldosEnCero(): Record<Cuenta, Centavos> {
  const s = {} as Record<Cuenta, Centavos>;
  for (const c of TODAS_LAS_CUENTAS) s[c] = 0;
  return s;
}

function periodoNuevo(cajaInicial: Centavos): Periodo {
  return { movimientos: {}, flujo: { operativo: 0, inversion: 0, financiacion: 0 }, cajaInicial };
}

export function crearLibro(): Libro {
  return { saldos: saldosEnCero(), mes: periodoNuevo(0), diario: [] };
}

export class ErrorContable extends Error {}

/**
 * Registra un asiento. Las líneas tienen que sumar cero y ser montos enteros.
 * Si no, es un error de programación y cortamos todo (mejor que crear plata de la nada).
 */
export function registrar(
  libro: Libro,
  semana: number,
  concepto: string,
  lineas: LineaAsiento[],
  flujo: CategoriaFlujo = 'operativo',
): void {
  let suma = 0;
  const limpias: LineaAsiento[] = [];
  for (const l of lineas) {
    if (!Number.isInteger(l.monto)) throw new ErrorContable(`Monto no entero en "${concepto}": ${l.monto} (${l.cuenta})`);
    if (l.monto === 0) continue;
    suma += l.monto;
    limpias.push(l);
  }
  if (suma !== 0) throw new ErrorContable(`Asiento desbalanceado en "${concepto}": diferencia ${suma}`);
  if (limpias.length === 0) return;
  for (const l of limpias) {
    libro.saldos[l.cuenta] += l.monto;
    libro.mes.movimientos[l.cuenta] = (libro.mes.movimientos[l.cuenta] ?? 0) + l.monto;
    if (l.cuenta === 'caja') libro.mes.flujo[flujo] += l.monto;
  }
  libro.diario.push({ semana, concepto, lineas: limpias });
  if (libro.diario.length > MAX_DIARIO) libro.diario.splice(0, libro.diario.length - MAX_DIARIO);
}

/** Asiento simple de dos líneas: debe en `debe`, haber en `haber`. */
export function mover(
  libro: Libro,
  semana: number,
  concepto: string,
  debe: Cuenta,
  haber: Cuenta,
  monto: Centavos,
  flujo: CategoriaFlujo = 'operativo',
): void {
  if (monto === 0) return;
  if (monto < 0) {
    registrar(libro, semana, concepto, [{ cuenta: haber, monto: -monto }, { cuenta: debe, monto }], flujo);
    return;
  }
  registrar(libro, semana, concepto, [{ cuenta: debe, monto }, { cuenta: haber, monto: -monto }], flujo);
}

// ---------- Lecturas ----------

export function caja(libro: Libro): Centavos {
  return libro.saldos.caja;
}

export function totalActivo(libro: Libro): Centavos {
  return CUENTAS_ACTIVO.reduce((s, c) => s + libro.saldos[c], 0);
}

/** Pasivo como número positivo. */
export function totalPasivo(libro: Libro): Centavos {
  return -CUENTAS_PASIVO.reduce((s, c) => s + libro.saldos[c], 0);
}

/** Resultado del ejercicio en curso (ganancia positiva). */
export function resultadoDelEjercicio(libro: Libro): Centavos {
  const suma = [...CUENTAS_INGRESO, ...CUENTAS_GASTO].reduce((s, c) => s + libro.saldos[c], 0);
  return suma === 0 ? 0 : -suma;
}

/** Patrimonio neto como número positivo: capital + resultados acumulados + resultado del año. */
export function totalPatrimonio(libro: Libro): Centavos {
  return -(libro.saldos.capital + libro.saldos.resultadosAcumulados) + resultadoDelEjercicio(libro);
}

/** Diferencia de la ecuación contable. Tiene que ser siempre 0. */
export function descuadre(libro: Libro): Centavos {
  return totalActivo(libro) - totalPasivo(libro) - totalPatrimonio(libro);
}

/** Ingreso de un período (positivo). */
export function ingresoDe(mov: Partial<Record<Cuenta, Centavos>>, cuenta: CuentaIngreso): Centavos {
  return -(mov[cuenta] ?? 0);
}

export function gastoDe(mov: Partial<Record<Cuenta, Centavos>>, cuenta: CuentaGasto): Centavos {
  return mov[cuenta] ?? 0;
}

export interface EstadoResultados {
  ventas: Centavos;
  costoDirecto: Centavos; // costo de lo vendido + servidores + comisiones + impuestos sobre ventas + fondeo e incobrables
  margenBruto: Centavos;
  gastosOperativos: Centavos; // sueldos, cargas, alquileres, marketing, generales, capacitación, indemnizaciones, otros
  ebitda: Centavos;
  amortizaciones: Centavos;
  intereses: Centavos;
  otrosIngresos: Centavos;
  resultadoAntesImpuestos: Centavos;
  impuestos: Centavos;
  resultadoNeto: Centavos;
}

export function estadoResultados(mov: Partial<Record<Cuenta, Centavos>>): EstadoResultados {
  const g = (c: CuentaGasto) => gastoDe(mov, c);
  const ventas = ingresoDe(mov, 'ventas');
  const costoDirecto = g('costoVentas') + g('servidores') + g('comisiones') + g('impuestosVentas') + g('costoFondeo') + g('incobrables');
  const margenBruto = ventas - costoDirecto;
  const gastosOperativos =
    g('sueldos') + g('cargasSociales') + g('alquileres') + g('marketing') + g('investigacion') + g('gastosGenerales') +
    g('capacitacion') + g('indemnizaciones') + g('otrosGastos');
  const ebitda = margenBruto - gastosOperativos;
  const amortizaciones = g('amortizaciones');
  const intereses = g('intereses');
  const otrosIngresos = ingresoDe(mov, 'otrosIngresos');
  const resultadoAntesImpuestos = ebitda - amortizaciones - intereses + otrosIngresos;
  const impuestos = g('impuestoGanancias');
  return {
    ventas,
    costoDirecto,
    margenBruto,
    gastosOperativos,
    ebitda,
    amortizaciones,
    intereses,
    otrosIngresos,
    resultadoAntesImpuestos,
    impuestos,
    resultadoNeto: resultadoAntesImpuestos - impuestos,
  };
}

/** Suma de movimientos de varios cierres (por ejemplo, últimos 12 meses). */
export function sumarMovimientos(cierres: CierreMensual[]): Partial<Record<Cuenta, Centavos>> {
  const total: Partial<Record<Cuenta, Centavos>> = {};
  for (const c of cierres) {
    for (const [k, v] of Object.entries(c.movimientos) as [Cuenta, Centavos][]) {
      total[k] = (total[k] ?? 0) + v;
    }
  }
  return total;
}

// ---------- Cierres ----------

export function cerrarMes(libro: Libro, semana: number, anio: number, mes: number, indicadores: Record<string, number>): CierreMensual {
  const cierre: CierreMensual = {
    semana,
    anio,
    mes,
    movimientos: { ...libro.mes.movimientos },
    saldos: { ...libro.saldos },
    flujo: { ...libro.mes.flujo },
    cajaInicial: libro.mes.cajaInicial,
    cajaFinal: libro.saldos.caja,
    indicadores,
  };
  libro.mes = periodoNuevo(libro.saldos.caja);
  return cierre;
}

/** Cierre anual: los resultados del año pasan a "resultados acumulados" (después de impuestos). */
export function cerrarEjercicio(libro: Libro, semana: number): void {
  const lineas: LineaAsiento[] = [];
  let neto = 0;
  for (const c of [...CUENTAS_INGRESO, ...CUENTAS_GASTO]) {
    const s = libro.saldos[c];
    if (s !== 0) {
      lineas.push({ cuenta: c, monto: -s });
      neto += s;
    }
  }
  if (lineas.length === 0) return;
  lineas.push({ cuenta: 'resultadosAcumulados', monto: neto });
  // El cierre no debe contar como movimiento del mes en curso: lo registramos y después lo restamos.
  const antes = { ...libro.mes.movimientos };
  registrar(libro, semana, 'Cierre del ejercicio anual', lineas);
  libro.mes.movimientos = antes;
}
