// Finanzas de una empresa: ventas, gastos, IVA, pagos con fecha, sueldos, préstamos,
// impuestos, dividendos y quiebra. Todo pasa por el libro de partida doble.

import { BANCOS } from '../../datos/nombres';
import { PAISES } from '../../datos/paises';
import {
  cerrarEjercicio,
  estadoResultados,
  mover,
  registrar,
  resultadoDelEjercicio,
  sumarMovimientos,
  totalPasivo,
  type Cuenta,
  type CuentaActivo,
  type CuentaGasto,
} from '../contabilidad/libro';
import { aUSD, datosPais, deUSD, fechaDe, limitar, localHoy, monedaDe, nuevoId } from '../contexto';
import { elegir, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Empresa, EstadoPartida, Prestamo, Suceso } from '../tipos';
import { waterfall } from '../financiamiento/waterfall';

// ---------------- Ventas y gastos ----------------

export interface OpcionesGasto {
  /** Si la compra lleva IVA (en países con IVA). */
  iva?: boolean;
  /** Semanas hasta pagar (0 = al contado). */
  plazoSemanas?: number;
  flujo?: 'operativo' | 'inversion' | 'financiacion';
}

function tasaIVA(e: Empresa): number {
  return PAISES[e.pais].impuestos.iva;
}

/**
 * Registra un gasto (o la compra de un activo). Si se paga al contado y no alcanza la caja,
 * lo que falta queda como deuda vencida con el proveedor (mora).
 */
export function gastar(
  p: EstadoPartida,
  e: Empresa,
  cuenta: CuentaGasto | CuentaActivo,
  montoNeto: Centavos,
  concepto: string,
  op: OpcionesGasto = {},
): void {
  montoNeto = redondear(montoNeto);
  if (montoNeto <= 0) return;
  const iva = op.iva ? redondear(montoNeto * tasaIVA(e)) : 0;
  const total = montoNeto + iva;
  const flujo = op.flujo ?? (cuenta === 'activoFijo' ? 'inversion' : 'operativo');
  const plazo = op.plazoSemanas ?? 0;
  if (plazo > 0) {
    registrar(e.libro, p.semana, concepto, [
      { cuenta, monto: montoNeto },
      { cuenta: 'ivaCredito', monto: iva },
      { cuenta: 'cuentasPorPagar', monto: -total },
    ]);
    e.tesoreria.aPagar.push({ semana: p.semana + plazo, monto: total, concepto, cuenta: 'cuentasPorPagar' });
    return;
  }
  const pagado = Math.max(0, Math.min(e.libro.saldos.caja, total));
  const resto = total - pagado;
  registrar(
    e.libro,
    p.semana,
    concepto,
    [
      { cuenta, monto: montoNeto },
      { cuenta: 'ivaCredito', monto: iva },
      { cuenta: 'caja', monto: -pagado },
      { cuenta: 'cuentasPorPagar', monto: -resto },
    ],
    flujo,
  );
  if (resto > 0) {
    e.tesoreria.aPagar.push({ semana: p.semana, monto: resto, concepto: `${concepto} (impago)`, cuenta: 'cuentasPorPagar' });
  }
}

export interface OpcionesVenta {
  plazoSemanas?: number;
  origen?: string;
  /** Cobrado por adelantado: va a "ingresos diferidos" y se reconoce como venta mes a mes. */
  diferido?: boolean;
  /** Comisión que se queda un tercero (tarjeta, app) sobre el total cobrado. */
  comision?: number;
  /** Exportación de servicios: no lleva IVA ni ingresos brutos. */
  exportacion?: boolean;
  /** Exento de IVA (prestaciones de salud). Sí paga ingresos brutos. */
  exento?: boolean;
  /** Los ingresos brutos se pagan aparte, sobre otra base (las agencias de viajes, sobre su margen). */
  sinBrutos?: boolean;
}

export function vender(p: EstadoPartida, e: Empresa, montoNeto: Centavos, concepto: string, op: OpcionesVenta = {}): void {
  montoNeto = redondear(montoNeto);
  if (montoNeto <= 0) return;
  const iva = op.exportacion || op.exento ? 0 : redondear(montoNeto * tasaIVA(e));
  const total = montoNeto + iva;
  const comision = redondear(total * (op.comision ?? 0));
  const cuentaIngreso: Cuenta = op.diferido ? 'ingresosDiferidos' : 'ventas';
  if ((op.plazoSemanas ?? 0) > 0) {
    registrar(e.libro, p.semana, concepto, [
      { cuenta: 'cuentasPorCobrar', monto: total - comision },
      { cuenta: 'comisiones', monto: comision },
      { cuenta: cuentaIngreso, monto: -montoNeto },
      { cuenta: 'ivaAPagar', monto: -iva },
    ]);
    e.tesoreria.aCobrar.push({ semana: p.semana + (op.plazoSemanas ?? 0), monto: total - comision, concepto, origen: op.origen ?? 'clientes' });
  } else {
    registrar(e.libro, p.semana, concepto, [
      { cuenta: 'caja', monto: total - comision },
      { cuenta: 'comisiones', monto: comision },
      { cuenta: cuentaIngreso, monto: -montoNeto },
      { cuenta: 'ivaAPagar', monto: -iva },
    ]);
  }
  if (e.primeraVenta === null) e.primeraVenta = p.semana;
  // Impuestos sobre lo facturado (ingresos brutos y tasas municipales, donde existen).
  const brutos = op.exportacion || op.sinBrutos ? 0 : redondear(montoNeto * PAISES[e.pais].impuestos.brutos);
  if (brutos > 0) mover(e.libro, p.semana, 'Ingresos brutos y tasas', 'impuestosVentas', 'impuestosAPagar', brutos);
}

/** Reconoce como venta una parte de lo cobrado por adelantado. */
export function devengarDiferido(p: EstadoPartida, e: Empresa, monto: Centavos, concepto: string): void {
  monto = Math.min(redondear(monto), -e.libro.saldos.ingresosDiferidos);
  if (monto <= 0) return;
  mover(e.libro, p.semana, concepto, 'ingresosDiferidos', 'ventas', monto);
}

/** Paga una deuda registrada (pasivo) con la caja disponible. Devuelve lo que no se pudo pagar. */
export function pagarPasivo(
  p: EstadoPartida,
  e: Empresa,
  cuenta: Cuenta,
  monto: Centavos,
  concepto: string,
  flujo: 'operativo' | 'inversion' | 'financiacion' = 'operativo',
): Centavos {
  monto = redondear(monto);
  if (monto <= 0) return 0;
  const pagado = Math.max(0, Math.min(e.libro.saldos.caja, monto));
  if (pagado > 0) mover(e.libro, p.semana, concepto, cuenta, 'caja', pagado, flujo);
  return monto - pagado;
}

// ---------------- Adelanto de cobros (descuento de facturas) ----------------

/** Comisión fija del banco por adelantar una factura (sobre lo adelantado). */
export const COMISION_ADELANTO = 0.005;

/** Tasa anual con la que el banco adelanta lo que te deben tus clientes. */
export function tasaAdelanto(p: EstadoPartida, e: Empresa): number {
  const cfo = e.equipo.ejecutivos.find((x) => x.cargo === 'finanzas');
  return p.mundo.paises[e.pais].tasaBase + datosPais(e.pais).spreadBancario + 0.02 - (cfo ? 0.01 : 0);
}

/** Lo que te deben tus clientes y todavía no venció: lo que se puede adelantar y cuánto te darían hoy. */
export function adelantable(p: EstadoPartida, e: Empresa): { monto: Centavos; neto: Centavos; tasa: number } {
  const tasa = tasaAdelanto(p, e);
  let monto = 0;
  let neto = 0;
  for (const c of e.tesoreria.aCobrar) {
    if (c.semana <= p.semana || c.monto <= 0) continue;
    monto += c.monto;
    neto += c.monto * Math.max(0, 1 - COMISION_ADELANTO - (tasa * (c.semana - p.semana)) / 52);
  }
  return { monto, neto: redondear(neto), tasa };
}

/**
 * El banco te adelanta lo que te deben (empezando por lo que vence antes) hasta conseguir `buscado` de caja.
 * Lo que descuenta (interés y comisión) es un gasto financiero. Devuelve la plata que entró.
 */
export function adelantarCobros(p: EstadoPartida, e: Empresa, buscado: Centavos): Centavos {
  buscado = redondear(buscado);
  if (buscado <= 0) return 0;
  const tasa = tasaAdelanto(p, e);
  e.tesoreria.aCobrar.sort((a, b) => a.semana - b.semana);
  let entro = 0;
  let descuento = 0;
  let adelantado = 0;
  const quedan: typeof e.tesoreria.aCobrar = [];
  for (const c of e.tesoreria.aCobrar) {
    if (entro >= buscado || c.semana <= p.semana || c.monto <= 0) {
      quedan.push(c);
      continue;
    }
    const factor = Math.max(0.05, 1 - COMISION_ADELANTO - (tasa * (c.semana - p.semana)) / 52);
    const falta = buscado - entro;
    const parte = Math.min(c.monto, redondear(falta / factor) + 1);
    const neto = redondear(parte * factor);
    entro += neto;
    descuento += parte - neto;
    adelantado += parte;
    if (parte < c.monto) quedan.push({ ...c, monto: c.monto - parte });
  }
  e.tesoreria.aCobrar = quedan;
  if (adelantado <= 0) return 0;
  mover(e.libro, p.semana, 'Adelanto de cobros (el banco te paga hoy lo que te deben tus clientes)', 'caja', 'cuentasPorCobrar', adelantado - descuento);
  if (descuento > 0) mover(e.libro, p.semana, 'Interés y comisión por adelantar cobros', 'intereses', 'cuentasPorCobrar', descuento);
  return entro;
}

/** Si está la política activada y no alcanza la caja para lo que vence, adelanta cobros. */
function adelantarSiHaceFalta(p: EstadoPartida, e: Empresa, necesita: Centavos): void {
  if (!e.politicas.adelantarCobros) return;
  const falta = necesita - e.libro.saldos.caja;
  if (falta > 0) adelantarCobros(p, e, redondear(falta * 1.05));
}

// ---------------- Tesorería semanal ----------------

export function tesoreriaSemanal(p: EstadoPartida, e: Empresa): void {
  // Cobros que vencen esta semana.
  const pendientesCobro: typeof e.tesoreria.aCobrar = [];
  for (const c of e.tesoreria.aCobrar) {
    if (c.semana <= p.semana) mover(e.libro, p.semana, `Cobro: ${c.concepto}`, 'caja', 'cuentasPorCobrar', c.monto);
    else pendientesCobro.push(c);
  }
  e.tesoreria.aCobrar = pendientesCobro;
  if (e.politicas.adelantarCobros) {
    let vence = 0;
    for (const d of e.tesoreria.aPagar) if (d.semana <= p.semana) vence += d.monto;
    if (e.mora.vencido > 0) for (const cuenta of ['sueldosAPagar', 'cargasAPagar'] as const) vence += Math.max(0, -e.libro.saldos[cuenta] - devengadoDelMes(e, cuenta));
    adelantarSiHaceFalta(p, e, vence);
  }

  // Pagos que vencen (y los vencidos de antes), en orden de antigüedad.
  e.tesoreria.aPagar.sort((a, b) => a.semana - b.semana);
  const pendientesPago: typeof e.tesoreria.aPagar = [];
  for (const d of e.tesoreria.aPagar) {
    if (d.semana > p.semana) {
      pendientesPago.push(d);
      continue;
    }
    const resto = pagarPasivo(p, e, d.cuenta, d.monto, `Pago: ${d.concepto}`);
    if (resto > 0) pendientesPago.push({ ...d, monto: resto });
  }
  e.tesoreria.aPagar = pendientesPago;

  // Sueldos y cargas atrasados (de meses anteriores) se pagan apenas entra plata.
  if (e.mora.vencido > 0) {
    for (const cuenta of ['sueldosAPagar', 'cargasAPagar'] as const) {
      const deuda = -e.libro.saldos[cuenta] - devengadoDelMes(e, cuenta);
      if (deuda > 0) pagarPasivo(p, e, cuenta, deuda, 'Pago de sueldos atrasados');
    }
  }
  actualizarMora(p, e);
}

/** Lo que se devengó este mes y todavía no venció (no cuenta como atraso). */
function devengadoDelMes(e: Empresa, cuenta: 'sueldosAPagar' | 'cargasAPagar'): Centavos {
  return Math.max(0, -(e.libro.mes.movimientos[cuenta] ?? 0));
}

function actualizarMora(p: EstadoPartida, e: Empresa): void {
  let vencido = 0;
  for (const d of e.tesoreria.aPagar) if (d.semana <= p.semana) vencido += d.monto;
  for (const cuenta of ['sueldosAPagar', 'cargasAPagar'] as const) {
    vencido += Math.max(0, -e.libro.saldos[cuenta] - devengadoDelMes(e, cuenta));
  }
  for (const pr of e.financiamiento.prestamos) if (pr.cuotasImpagas > 0) vencido += pr.cuotaMensual * pr.cuotasImpagas;
  e.mora.vencido = vencido;
  e.mora.semanas = vencido > 0 ? e.mora.semanas + 1 : 0;
}

// ---------------- Cierre de mes ----------------

/** Bienes de uso: compra y amortización mensual. */
export function comprarBien(p: EstadoPartida, e: Empresa, nombre: string, costo: Centavos, vidaMeses: number, op: OpcionesGasto = {}): void {
  gastar(p, e, 'activoFijo', costo, `Compra: ${nombre}`, { iva: op.iva ?? true, plazoSemanas: op.plazoSemanas ?? 0, flujo: 'inversion' });
  e.bienes.push({ id: nuevoId(p, 'b'), nombre, costo: redondear(costo), vidaMeses, mesesUsados: 0 });
}

function amortizar(p: EstadoPartida, e: Empresa): void {
  let total = 0;
  for (const b of e.bienes) {
    if (b.mesesUsados >= b.vidaMeses) continue;
    b.mesesUsados++;
    total += Math.floor(b.costo / b.vidaMeses) + (b.mesesUsados === b.vidaMeses ? b.costo % b.vidaMeses : 0);
  }
  if (total > 0) mover(e.libro, p.semana, 'Amortización de bienes de uso', 'amortizaciones', 'amortizacionAcumulada', total);
}

/** Compra un bien pagando una parte al contado y el resto en cuotas (por ejemplo, una obra). */
export function comprarBienEnCuotas(p: EstadoPartida, e: Empresa, nombre: string, costo: Centavos, vidaMeses: number, anticipo: number, cuotas: number, cadaSemanas: number): void {
  costo = redondear(costo);
  const iva = redondear(costo * tasaIVA(e));
  const total = costo + iva;
  const contado = Math.min(e.libro.saldos.caja, redondear(total * anticipo));
  const financiado = total - contado;
  registrar(e.libro, p.semana, `Compra: ${nombre}`, [
    { cuenta: 'activoFijo', monto: costo },
    { cuenta: 'ivaCredito', monto: iva },
    { cuenta: 'caja', monto: -contado },
    { cuenta: 'cuentasPorPagar', monto: -financiado },
  ], 'inversion');
  let asignado = 0;
  for (let i = 1; i <= cuotas; i++) {
    const m = i === cuotas ? financiado - asignado : Math.floor(financiado / cuotas);
    asignado += m;
    if (m > 0) e.tesoreria.aPagar.push({ semana: p.semana + i * cadaSemanas, monto: m, concepto: `${nombre} (cuota ${i} de ${cuotas})`, cuenta: 'cuentasPorPagar' });
  }
  e.bienes.push({ id: nuevoId(p, 'b'), nombre, costo, vidaMeses, mesesUsados: 0 });
}

/** Vende (o da de baja) un bien de uso: cobra `factor` de su valor en libros y registra la diferencia. */
export function venderBien(p: EstadoPartida, e: Empresa, bienId: string, factor: number): Centavos {
  const b = e.bienes.find((x) => x.id === bienId);
  if (!b) return 0;
  const amortizado = Math.min(b.costo, Math.floor(b.costo / b.vidaMeses) * b.mesesUsados);
  const libros = b.costo - amortizado;
  const precio = redondear(libros * Math.max(0, factor));
  registrar(e.libro, p.semana, `Venta de ${b.nombre}`, [
    { cuenta: 'caja', monto: precio },
    { cuenta: 'amortizacionAcumulada', monto: amortizado },
    { cuenta: 'otrosGastos', monto: libros - precio },
    { cuenta: 'activoFijo', monto: -b.costo },
  ], 'inversion');
  e.bienes = e.bienes.filter((x) => x.id !== bienId);
  return precio;
}

export function valorLibrosBienes(e: Empresa): Centavos {
  return e.libro.saldos.activoFijo + e.libro.saldos.amortizacionAcumulada;
}

/** Pago de sueldos, cargas, IVA, cuotas, sueldo del fundador y gastos fijos. Se llama a fin de mes. */
export function cierreMensualFinanzas(p: EstadoPartida, e: Empresa): Suceso[] {
  const sucesos: Suceso[] = [];
  const f = fechaDe(p);
  const dp = datosPais(e.pais);
  const moneda = monedaDe(e.pais);

  // Gastos fijos de la sociedad (contador, libros, presentaciones).
  const soc = dp.sociedades.find((s) => s.id === e.sociedad);
  if (soc) gastar(p, e, 'gastosGenerales', localHoy(p, e.pais, soc.costoMensual), 'Contador y gastos de la sociedad', { iva: true });
  // La sociedad de Delaware (si operás en otro país): agente registrado, impuestos de franquicia y contador en EE. UU.
  if (e.delaware && e.pais !== 'US') gastar(p, e, 'gastosGenerales', deUSD(p, e.pais, 900), 'Mantenimiento de la sociedad en Delaware');

  amortizar(p, e);

  // Sueldos y cargas del mes (si hace falta y está la política, se adelantan cobros para pagarlos).
  if (e.politicas.adelantarCobros) {
    const cuotas = e.financiamiento.prestamos.reduce((s, x) => s + x.cuotaMensual, 0);
    adelantarSiHaceFalta(p, e, -e.libro.saldos.sueldosAPagar - e.libro.saldos.cargasAPagar + Math.max(0, -e.libro.saldos.ivaAPagar - e.libro.saldos.ivaCredito) + cuotas);
  }
  const sinPagarSueldos = pagarPasivo(p, e, 'sueldosAPagar', -e.libro.saldos.sueldosAPagar, 'Pago de sueldos');
  const sinPagarCargas = pagarPasivo(p, e, 'cargasAPagar', -e.libro.saldos.cargasAPagar, 'Pago de cargas sociales');
  if (sinPagarSueldos > 0) {
    sucesos.push({
      tipo: 'alerta',
      titulo: 'No alcanzó la caja para pagar todos los sueldos',
      texto: `Quedaron ${formatoMoneda(sinPagarSueldos, moneda)} de sueldos sin pagar. La moral del equipo se derrumba y la gente empieza a irse. Si la deuda sigue, es el camino a la quiebra.`,
      frena: true,
    });
  } else if (sinPagarCargas > 0) {
    sucesos.push({ tipo: 'alerta', titulo: 'Cargas sociales impagas', texto: `Debés ${formatoMoneda(sinPagarCargas, moneda)} de cargas sociales. Se acumulan como deuda vencida.`, frena: false });
  }
  // Aguinaldo: medio sueldo en junio y en diciembre (países que lo tienen).
  if (dp.aguinaldo && (f.mes === 5 || f.mes === 11)) {
    const resto = pagarPasivo(p, e, 'aguinaldoAPagar', -e.libro.saldos.aguinaldoAPagar, 'Pago de aguinaldo');
    // Lo que no se pudo pagar pasa a sueldos adeudados (cuenta como atraso).
    if (resto > 0) mover(e.libro, p.semana, 'Aguinaldo impago', 'aguinaldoAPagar', 'sueldosAPagar', resto);
  }

  // IVA: se compensa el IVA de las compras con el de las ventas; la diferencia se paga.
  const debito = -e.libro.saldos.ivaAPagar;
  const credito = e.libro.saldos.ivaCredito;
  const compensa = Math.min(debito, credito);
  if (compensa > 0) mover(e.libro, p.semana, 'Compensación de IVA', 'ivaAPagar', 'ivaCredito', compensa);
  const ivaNeto = -e.libro.saldos.ivaAPagar;
  if (ivaNeto > 0) {
    const resto = pagarPasivo(p, e, 'ivaAPagar', ivaNeto, 'Pago de IVA del mes');
    if (resto > 0) sucesos.push({ tipo: 'alerta', titulo: 'IVA impago', texto: `No alcanzó para pagar ${formatoMoneda(resto, moneda)} de IVA. El fisco suma intereses y es deuda vencida.`, frena: false });
  }

  // Ingresos brutos del mes.
  const brutos = e.libro.mes.movimientos.impuestosVentas ?? 0;
  if (brutos > 0) {
    const resto = pagarPasivo(p, e, 'impuestosAPagar', brutos, 'Pago de ingresos brutos y tasas');
    if (resto > 0) e.tesoreria.aPagar.push({ semana: p.semana, monto: resto, concepto: 'Ingresos brutos impagos', cuenta: 'impuestosAPagar' });
  }

  // Cuotas de préstamos.
  sucesos.push(...pagarCuotas(p, e));

  // Sueldo del fundador: solo si hay caja después de las obligaciones.
  pagarSueldoFundador(p, e, sucesos);

  // Indexación por inflación (si está activada).
  if (e.politicas.indexarPrecios) {
    const ep = p.mundo.paises[e.pais];
    const inflMes = Math.pow(1 + ep.inflacionAnual, 1 / 12);
    e.politicas.sueldoFundador = redondear(e.politicas.sueldoFundador * inflMes);
    for (const k of Object.keys(e.marketing.presupuestos)) e.marketing.presupuestos[k] = redondear(e.marketing.presupuestos[k] * inflMes);
  }
  return sucesos;
}

function pagarSueldoFundador(p: EstadoPartida, e: Empresa, sucesos: Suceso[]): void {
  const bruto = e.politicas.sueldoFundador;
  if (bruto <= 0) return;
  const dp = datosPais(e.pais);
  const cargas = redondear(bruto * dp.impuestos.cargasSociales * 0.5); // el fundador-director paga menos cargas
  const total = bruto + cargas;
  if (e.libro.saldos.caja - total < 0 || e.mora.vencido > 0) {
    sucesos.push({
      tipo: 'empresa',
      titulo: 'Este mes no cobraste tu sueldo',
      texto: 'La empresa no tenía caja suficiente (o tenía pagos atrasados) y el sueldo del fundador va último. Vivís de tus ahorros.',
      frena: false,
    });
    return;
  }
  registrar(e.libro, p.semana, 'Sueldo del fundador', [
    { cuenta: 'sueldos', monto: bruto },
    { cuenta: 'cargasSociales', monto: cargas },
    { cuenta: 'caja', monto: -total },
  ]);
  const neto = redondear(bruto * (1 - dp.impuestos.personal));
  p.fundador.caja += neto;
  p.fundador.mes.sueldoNeto += neto;
  p.fundador.ingresosAcumulados += neto;
}

// ---------------- Préstamos ----------------

/** Cuota fija mensual (sistema francés). */
export function cuotaFrancesa(capital: Centavos, tasaAnual: number, meses: number): Centavos {
  const i = tasaAnual / 12;
  if (i <= 0) return redondear(capital / meses);
  return redondear((capital * i) / (1 - Math.pow(1 + i, -meses)));
}

function pagarCuotas(p: EstadoPartida, e: Empresa): Suceso[] {
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  for (const pr of e.financiamiento.prestamos) {
    if (pr.saldo <= 0) continue;
    const interes = redondear((pr.saldo * pr.tasaAnual) / 12);
    const cuota = Math.min(pr.cuotaMensual, pr.saldo + interes);
    const capital = cuota - interes;
    if (e.libro.saldos.caja >= cuota) {
      registrar(e.libro, p.semana, `Cuota del préstamo (${pr.banco})`, [
        { cuenta: 'intereses', monto: interes },
        { cuenta: 'deudaBancaria', monto: capital },
        { cuenta: 'caja', monto: -cuota },
      ], 'financiacion');
      // El interés se paga como operativo en la vida real; lo dejamos en financiación por simplicidad y lo decimos en la ayuda.
      pr.saldo -= capital;
      pr.mesesRestantes = Math.max(0, pr.mesesRestantes - 1);
      pr.cuotasImpagas = 0;
      e.financiamiento.cuotasPagadas++;
    } else {
      // No se paga: el interés se suma a la deuda (y un punitorio).
      const punitorio = redondear(interes * 0.5);
      registrar(e.libro, p.semana, `Cuota impaga: intereses y punitorios (${pr.banco})`, [
        { cuenta: 'intereses', monto: interes + punitorio },
        { cuenta: 'deudaBancaria', monto: -(interes + punitorio) },
      ]);
      pr.saldo += interes + punitorio;
      pr.cuotasImpagas++;
      e.financiamiento.atrasos++;
      sucesos.push({
        tipo: 'alerta',
        titulo: `No pudiste pagar la cuota del préstamo (${pr.banco})`,
        texto:
          pr.cuotasImpagas >= 3
            ? 'Tres cuotas impagas: el banco exige la devolución de todo el préstamo. Si no podés pagar, la empresa quiebra.'
            : `Llevás ${pr.cuotasImpagas} cuota(s) impaga(s). Con 3, el banco pide todo el préstamo de golpe. La deuda creció a ${formatoMoneda(pr.saldo, moneda)}.`,
        frena: true,
      });
    }
  }
  e.financiamiento.prestamos = e.financiamiento.prestamos.filter((pr) => pr.saldo > 0);
  return sucesos;
}

export interface OfertaPrestamo {
  aprobado: boolean;
  tasaAnual: number;
  montoMaximo: Centavos;
  cuotaMensual: Centavos;
  /** Hasta cuánto respondés vos si la empresa no paga (0 sin garantía personal). */
  montoGarantizado: Centavos;
  pasos: string[];
  motivo: string;
}

/** Lo que el fundador ya garantizó con su plata en los préstamos vigentes de la empresa. */
export function garantiasVigentes(e: Empresa): Centavos {
  return e.financiamiento.prestamos.filter((x) => x.garantiaPersonal).reduce((a, x) => a + Math.min(x.saldo, x.montoGarantizado ?? x.saldo), 0);
}

/** Lo que gana la empresa por mes, promedio de los últimos meses (EBITDA). */
export function ebitdaUltimosMeses(e: Empresa, meses = 12): { total: Centavos; meses: number } {
  const ult = e.historial.slice(-meses);
  return { total: estadoResultados(sumarMovimientos(ult)).ebitda, meses: ult.length };
}

export function deudaBancaria(e: Empresa): Centavos {
  return e.financiamiento.prestamos.reduce((s, pr) => s + pr.saldo, 0);
}

export function evaluarPrestamo(p: EstadoPartida, e: Empresa, monto: Centavos, plazoMeses: number, garantiaPersonal: boolean): OfertaPrestamo {
  const dp = datosPais(e.pais);
  const ep = p.mundo.paises[e.pais];
  const moneda = monedaDe(e.pais);
  const pasos: string[] = [];
  const antig = p.semana - e.semanaFundacion;
  const eb = ebitdaUltimosMeses(e);
  const ebitdaAnual = eb.meses > 0 ? redondear((eb.total * 12) / eb.meses) : 0;
  const deuda = deudaBancaria(e);
  const cfo = e.equipo.ejecutivos.find((x) => x.cargo === 'finanzas');

  // Cuánto presta el banco.
  const porGanancias = antig >= 26 && ebitdaAnual > 0 ? Math.max(0, redondear(2.5 * ebitdaAnual) - deuda) : 0;
  pasos.push(
    antig >= 26 && ebitdaAnual > 0
      ? `Por lo que gana la empresa: 2,5 × EBITDA anual (${formatoMoneda(ebitdaAnual, moneda)}) − deuda actual (${formatoMoneda(deuda, moneda)}) = ${formatoMoneda(porGanancias, moneda)}`
      : 'Por lo que gana la empresa: nada (tiene menos de 6 meses o no gana plata). Sin historia, el banco solo presta con garantías.',
  );
  const bienesNetos = Math.max(0, valorLibrosBienes(e));
  const porBienes = redondear(bienesNetos * 0.5);
  pasos.push(`Con los bienes de la empresa como garantía: 50% de ${formatoMoneda(bienesNetos, moneda)} = ${formatoMoneda(porBienes, moneda)}`);
  const patrimonioPersonal = Math.max(0, p.fundador.caja - p.fundador.deuda);
  const conQuiebra = p.fundador.quiebraPersonal !== undefined && p.semana - p.fundador.quiebraPersonal < 52 * 5;
  const porGarantia = garantiaPersonal && !conQuiebra ? redondear(patrimonioPersonal * 0.8) : 0;
  pasos.push(
    garantiaPersonal && conQuiebra
      ? 'Tu garantía personal no cuenta: pediste tu quiebra personal hace menos de cinco años.'
      : garantiaPersonal
      ? `Con tu garantía personal: 80% de tu plata personal neta (${formatoMoneda(patrimonioPersonal, moneda)}) = ${formatoMoneda(porGarantia, moneda)}. Si la empresa no paga, respondés hasta ese monto`
      : 'Sin tu garantía personal: tu plata no cuenta. (Si la ponés, y la empresa no paga, el banco te la cobra a vos.)',
  );
  const tope = localHoy(p, e.pais, (dp.id === 'US' ? 5_000_000 : 1_000_000) * dp.tipoDeCambio);
  const montoMaximo = Math.min(tope, porGanancias + porBienes + porGarantia);
  pasos.push(`Máximo que presta el banco: ${formatoMoneda(montoMaximo, moneda)}`);

  // Tasa.
  let tasa = ep.tasaBase + dp.spreadBancario;
  pasos.push(`Tasa base del país ${formatoPorcentaje(ep.tasaBase)} + margen del banco para pymes ${formatoPorcentaje(dp.spreadBancario)}`);
  if (antig < 52) {
    tasa += 0.035;
    pasos.push('+3,5 puntos: la empresa tiene menos de un año');
  }
  if (ebitdaAnual <= 0) {
    tasa += 0.03;
    pasos.push('+3 puntos: la empresa todavía pierde plata');
  } else if (deuda > 2 * ebitdaAnual) {
    tasa += 0.02;
    pasos.push('+2 puntos: ya tiene mucha deuda para lo que gana');
  }
  if (conQuiebra) {
    tasa += 0.04;
    pasos.push('+4 puntos: quiebra personal del fundador hace menos de cinco años');
  } else if (garantiaPersonal) {
    tasa -= 0.015;
    pasos.push('−1,5 puntos: con tu garantía personal');
  }
  if (e.financiamiento.atrasos > 0) {
    const r = Math.min(0.06, 0.015 * e.financiamiento.atrasos);
    tasa += r;
    pasos.push(`+${formatoNumero(r * 100, 1)} puntos: atrasos anteriores con bancos`);
  }
  if (p.fundador.quiebras > 0) {
    tasa += 0.02 * Math.min(2, p.fundador.quiebras);
    pasos.push('+puntos: ya tuviste una empresa quebrada');
  }
  if (cfo) {
    const r = 0.012 * (cfo.habilidad / 100);
    tasa -= r;
    pasos.push(`−${formatoNumero(r * 100, 1)} puntos: tu director de finanzas presenta los números en orden`);
  }
  const rep = (p.fundador.reputacion - 50) / 2000;
  tasa -= rep;
  tasa = Math.max(0.02, tasa);
  pasos.push(`Tasa final: ${formatoPorcentaje(tasa)} anual`);

  const plazo = Math.round(limitar(plazoMeses, 6, 60));
  const cuota = cuotaFrancesa(monto, tasa, plazo);
  let motivo = '';
  if (e.mora.vencido > 0) motivo = 'El banco no presta a empresas con pagos atrasados.';
  else if (monto <= 0) motivo = 'Elegí un monto.';
  else if (monto > montoMaximo) motivo = `El banco ofrece como máximo ${formatoMoneda(montoMaximo, moneda)}.`;
  const aprobado = motivo === '';
  if (aprobado) pasos.push(`Cuota mensual (sistema francés, ${plazo} meses): ${formatoMoneda(cuota, moneda)}`);
  return { aprobado, tasaAnual: tasa, montoMaximo, cuotaMensual: cuota, montoGarantizado: garantiaPersonal ? Math.min(Math.max(0, monto), porGarantia) : 0, pasos, motivo };
}

export function otorgarPrestamo(p: EstadoPartida, e: Empresa, monto: Centavos, plazoMeses: number, garantiaPersonal: boolean, az: EstadoAzar): Prestamo {
  const ev = evaluarPrestamo(p, e, monto, plazoMeses, garantiaPersonal);
  if (!ev.aprobado) throw new Error(ev.motivo);
  const plazo = Math.round(limitar(plazoMeses, 6, 60));
  const pr: Prestamo = {
    id: nuevoId(p, 'pr'),
    banco: elegir(az, BANCOS[e.pais]),
    capitalInicial: monto,
    saldo: monto,
    tasaAnual: ev.tasaAnual,
    plazoMeses: plazo,
    cuotaMensual: ev.cuotaMensual,
    mesesRestantes: plazo,
    garantiaPersonal,
    montoGarantizado: ev.montoGarantizado,
    cuotasImpagas: 0,
    semanaOtorgado: p.semana,
  };
  mover(e.libro, p.semana, `Préstamo de ${pr.banco}`, 'caja', 'deudaBancaria', monto, 'financiacion');
  e.financiamiento.prestamos.push(pr);
  return pr;
}

export function cancelarPrestamo(p: EstadoPartida, e: Empresa, id: string): string | null {
  const pr = e.financiamiento.prestamos.find((x) => x.id === id);
  if (!pr) return 'Ese préstamo no existe.';
  const comision = redondear(pr.saldo * 0.02);
  if (e.libro.saldos.caja < pr.saldo + comision) return 'No hay caja suficiente para cancelarlo (saldo + 2% de comisión).';
  registrar(e.libro, p.semana, `Cancelación anticipada (${pr.banco})`, [
    { cuenta: 'deudaBancaria', monto: pr.saldo },
    { cuenta: 'intereses', monto: comision },
    { cuenta: 'caja', monto: -(pr.saldo + comision) },
  ], 'financiacion');
  pr.saldo = 0;
  e.financiamiento.prestamos = e.financiamiento.prestamos.filter((x) => x.saldo > 0);
  return null;
}

// ---------------- Impuestos (cierre anual) ----------------

export function cierreAnualFinanzas(p: EstadoPartida, e: Empresa): Suceso[] {
  const sucesos: Suceso[] = [];
  const dp = datosPais(e.pais);
  const moneda = monedaDe(e.pais);
  const resultado = resultadoDelEjercicio(e.libro);
  if (resultado > 0) {
    const usado = Math.min(e.quebrantos, resultado);
    e.quebrantos -= usado;
    const base = resultado - usado;
    const impuesto = redondear(base * dp.impuestos.ganancias);
    if (impuesto > 0) {
      mover(e.libro, p.semana, 'Impuesto a las ganancias del año', 'impuestoGanancias', 'impuestosAPagar', impuesto);
      e.tesoreria.aPagar.push({ semana: p.semana + 13, monto: impuesto, concepto: 'Impuesto a las ganancias', cuenta: 'impuestosAPagar' });
      sucesos.push({
        tipo: 'empresa',
        titulo: 'Cierre del año: impuesto a las ganancias',
        texto: `Ganancia del año ${formatoMoneda(resultado, moneda)}${usado > 0 ? ` − pérdidas de años anteriores ${formatoMoneda(usado, moneda)}` : ''} × ${formatoPorcentaje(dp.impuestos.ganancias, 0)} = ${formatoMoneda(impuesto, moneda)}. Se paga en 3 meses: reservá la caja.`,
        frena: false,
      });
    }
  } else if (resultado < 0) {
    e.quebrantos += -resultado;
  }
  cerrarEjercicio(e.libro, p.semana);
  return sucesos;
}

// ---------------- Dividendos ----------------

export function gananciasDistribuibles(e: Empresa): Centavos {
  return Math.max(0, -e.libro.saldos.resultadosAcumulados + resultadoDelEjercicio(e.libro));
}

// ---------------- Quiebra y cierre ----------------

export interface ResultadoLiquidacion {
  recuperado: Centavos;
  pagadoAcreedores: Centavos;
  deudaSinPagar: Centavos;
  alFundador: Centavos;
  cobradoAlFundador: Centavos;
  pasos: string[];
}

/**
 * Liquida la empresa: vende lo que tiene (a precio de remate si es una quiebra), paga a los
 * acreedores en orden (empleados, fisco, bancos, proveedores) y reparte lo que sobra.
 */
export function liquidar(p: EstadoPartida, e: Empresa, quiebra: boolean, indemnizacionTotal: Centavos): ResultadoLiquidacion {
  const moneda = monedaDe(e.pais);
  const pasos: string[] = [];
  const s = e.libro.saldos;
  const fCobro = quiebra ? 0.6 : 0.9;
  const fStock = quiebra ? 0.3 : 0.6;
  const fBienes = quiebra ? 0.2 : 0.4;

  // 1) Indemnizaciones del personal (se reconocen como gasto y deuda laboral).
  if (indemnizacionTotal > 0) mover(e.libro, p.semana, 'Indemnizaciones por cierre', 'indemnizaciones', 'sueldosAPagar', indemnizacionTotal);

  // 2) Se convierte todo en caja (con pérdida).
  const realizar = (cuenta: 'cuentasPorCobrar' | 'inventario' | 'depositos' | 'ivaCredito', factor: number, nombre: string) => {
    const v = s[cuenta];
    if (v <= 0) return;
    const obtenido = redondear(v * factor);
    registrar(e.libro, p.semana, `Liquidación: ${nombre}`, [
      { cuenta: 'caja', monto: obtenido },
      { cuenta: 'otrosGastos', monto: v - obtenido },
      { cuenta, monto: -v },
    ]);
    pasos.push(`${nombre}: ${formatoMoneda(v, moneda)} en libros → se obtienen ${formatoMoneda(obtenido, moneda)}`);
  };
  realizar('cuentasPorCobrar', fCobro, 'cobranzas pendientes');
  realizar('inventario', fStock, 'stock');
  realizar('depositos', 0.9, 'depósitos en garantía');
  realizar('ivaCredito', 0, 'IVA a favor (se pierde)');
  const bienes = valorLibrosBienes(e);
  if (s.activoFijo !== 0) {
    const obtenido = redondear(Math.max(0, bienes) * fBienes);
    registrar(e.libro, p.semana, 'Liquidación: venta de bienes de uso', [
      { cuenta: 'caja', monto: obtenido },
      { cuenta: 'amortizacionAcumulada', monto: -s.amortizacionAcumulada },
      { cuenta: 'otrosGastos', monto: bienes - obtenido },
      { cuenta: 'activoFijo', monto: -s.activoFijo },
    ], 'inversion');
    pasos.push(`Bienes de uso: ${formatoMoneda(bienes, moneda)} en libros → se venden por ${formatoMoneda(obtenido, moneda)}`);
    e.bienes = [];
  }
  const recuperado = s.caja;
  pasos.push(`Caja disponible para pagar: ${formatoMoneda(recuperado, moneda)}`);

  // 3) Pagos en orden de prioridad.
  let pagadoAcreedores = 0;
  const pagar = (cuenta: Cuenta, nombre: string) => {
    const deuda = -s[cuenta];
    if (deuda <= 0) return;
    const resto = pagarPasivo(p, e, cuenta, deuda, `Liquidación: ${nombre}`, cuenta === 'deudaBancaria' ? 'financiacion' : 'operativo');
    pagadoAcreedores += deuda - resto;
    pasos.push(`${nombre}: se deben ${formatoMoneda(deuda, moneda)}, se pagan ${formatoMoneda(deuda - resto, moneda)}`);
  };
  pagar('sueldosAPagar', 'Sueldos e indemnizaciones');
  pagar('cargasAPagar', 'Cargas sociales');
  pagar('aguinaldoAPagar', 'Aguinaldo');
  pagar('ivaAPagar', 'IVA');
  pagar('impuestosAPagar', 'Impuestos');
  pagar('deudaBancaria', 'Bancos');
  pagar('notasConvertibles', 'Notas convertibles');
  pagar('cuentasPorPagar', 'Proveedores');
  // Las notas ya cobraron como acreedores: dejan de ser convertibles.
  e.financiamiento.convertibles = e.financiamiento.convertibles.filter((c) => c.tipo !== 'nota');
  // Lo cobrado por adelantado a clientes ya no se puede prestar: se reconoce (se pierde para ellos).
  if (s.ingresosDiferidos < 0) {
    const d = -s.ingresosDiferidos;
    registrar(e.libro, p.semana, 'Servicios prepagos que no se prestarán', [
      { cuenta: 'ingresosDiferidos', monto: d },
      { cuenta: 'otrosIngresos', monto: -d },
    ]);
  }
  e.tesoreria.aPagar = [];
  e.tesoreria.aCobrar = [];

  // 4) Deuda bancaria impaga con garantía personal: la paga el fundador.
  let cobradoAlFundador = 0;
  const deudaBancoRestante = -s.deudaBancaria;
  let deudaSinPagar = totalPasivo(e.libro);
  if (deudaBancoRestante > 0) {
    const garantizado = garantiasVigentes(e);
    const reclamable = Math.min(deudaBancoRestante, Math.max(0, garantizado));
    if (reclamable > 0) {
      const desdeCaja = Math.min(p.fundador.caja, reclamable);
      p.fundador.caja -= desdeCaja;
      p.fundador.deuda += reclamable - desdeCaja;
      p.fundador.mes.otros -= desdeCaja;
      cobradoAlFundador = reclamable;
      // La empresa queda sin esa deuda: la asumió el fundador. Para la empresa es un aporte.
      mover(e.libro, p.semana, 'Deuda bancaria pagada por el garante (fundador)', 'deudaBancaria', 'capital', reclamable, 'financiacion');
      pasos.push(`Tu garantía personal: el banco te cobra ${formatoMoneda(reclamable, moneda)} (${formatoMoneda(desdeCaja, moneda)} de tus ahorros y el resto queda como deuda tuya)`);
    }
    deudaSinPagar = totalPasivo(e.libro);
  }
  e.financiamiento.prestamos = [];

  // 5) Lo que sobra se reparte entre los accionistas, respetando las preferencias (waterfall).
  let alFundador = 0;
  const sobrante = s.caja;
  if (sobrante > 0 && deudaSinPagar <= 0) {
    const w = waterfall(e, sobrante, p.semana);
    for (const r of w.filas) {
      if (r.monto <= 0) continue;
      if (r.tipo === 'fundador') {
        const aportado = e.financiamiento.accionistas.filter((a) => a.tipo === 'fundador').reduce((t, a) => t + a.aportado, 0);
        const ganancia = Math.max(0, r.monto - aportado);
        const impuesto = redondear(ganancia * datosPais(e.pais).impuestos.gananciasCapital);
        alFundador += r.monto - impuesto;
        p.fundador.caja += r.monto - impuesto;
        p.fundador.mes.otros += r.monto - impuesto;
      }
      mover(e.libro, p.semana, `Reparto final a ${r.nombre}`, 'capital', 'caja', r.monto, 'financiacion');
    }
    e.financiamiento.convertibles = [];
    pasos.push(`Sobran ${formatoMoneda(sobrante, moneda)}: se reparten entre los accionistas (primero las preferencias de los inversores, si hay). Te tocan ${formatoMoneda(alFundador, moneda)} (después de impuestos).`);
    if (e.financiamiento.series.length > 0) pasos.push(...w.pasos);
  } else if (deudaSinPagar > 0) {
    pasos.push(`Quedan deudas sin pagar por ${formatoMoneda(deudaSinPagar, moneda)}: los acreedores pierden esa plata. Los accionistas no reciben nada.`);
  }
  return { recuperado, pagadoAcreedores, deudaSinPagar, alFundador, cobradoAlFundador, pasos };
}

/** Reparte un monto entre accionistas por acciones emitidas (el pool sin asignar no cobra). */
export function repartoEntreAccionistas(e: Empresa, monto: Centavos): { id: string; nombre: string; tipo: string; monto: Centavos; aportado: Centavos }[] {
  const conDerecho = e.financiamiento.accionistas.filter((a) => a.tipo !== 'pool' && a.acciones > 0);
  const total = conDerecho.reduce((s, a) => s + a.acciones, 0);
  if (total <= 0) return [];
  let asignado = 0;
  const res = conDerecho.map((a, i) => {
    const m = i === conDerecho.length - 1 ? monto - asignado : Math.floor((monto * a.acciones) / total);
    asignado += m;
    return { id: a.id, nombre: a.nombre, tipo: a.tipo, monto: m, aportado: a.aportado };
  });
  return res;
}

export function usdDeEmpresa(p: EstadoPartida, e: Empresa, monto: Centavos): number {
  return aUSD(p, e.pais, monto);
}
