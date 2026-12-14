// Cambio de moneda: cuando la inflación acumulada deja la moneda con demasiados ceros, el país le
// saca ceros (como hizo la Argentina en 1970, 1983, 1985 y 1992). Todo lo que estaba en esa moneda
// se divide por el mismo número: precios, sueldos, saldos, deudas, valuaciones y la historia.
// Nada cambia de valor; solo se escribe con menos ceros.
//
// Además de ser realista, evita que los montos en centavos crezcan sin límite: con la inflación
// argentina, una partida de 30 años pasaría el máximo que la computadora suma sin errores.

import { EVENTOS } from '../../datos/eventos';
import { BONOS } from '../../datos/inversiones';
import { PAISES } from '../../datos/paises';
import type { PaisId } from '../../datos/tipos';
import { TODAS_LAS_CUENTAS, type Cuenta, type Libro } from '../contabilidad/libro';
import { formatoNumero } from '../nucleo/dinero';
import { fecha } from '../nucleo/calendario';
import { cambioMonedaHistorico, siguiendoHistoria } from './historia';
import { PREFIJO_EVENTO } from '../financiamiento/directorio';
import { PREFIJO_OFERTA } from '../adquisiciones/venta';
import { familiaDe } from '../familias';
import type { Empresa, EstadoPartida, EstadoPais, MovimientosFundador, Suceso } from '../tipos';

/** Cuánto más caros están los precios desde que empezó la partida (1 = igual), sin contar los ceros que se le sacaron a la moneda. */
export function indiceDesdeElInicio(ep: EstadoPais): number {
  return (ep.indicePrecios * (ep.escalaMoneda ?? 1)) / (ep.indiceInicio ?? 1);
}

/** Revisa (a fin de mes) si algún país cambia de moneda, y lo aplica. */
export function revisarCambioDeMoneda(p: EstadoPartida): Suceso[] {
  const sucesos: Suceso[] = [];
  const f = fecha(p.semana, p.anioInicio);
  if (siguiendoHistoria(p.mundo, f)) {
    // Con la historia, los cambios de moneda llegan en sus fechas de verdad (1983, 1985 y 1992 en la Argentina).
    for (const id of Object.keys(p.mundo.paises) as PaisId[]) {
      const c = cambioMonedaHistorico(id, f);
      if (!c) continue;
      const ep = p.mundo.paises[id];
      const antes = ep.nombreMoneda ?? 'pesos';
      const dolarAntes = ep.tipoDeCambio;
      cambiarMoneda(p, id, c.factor);
      ep.nombreMoneda = c.nombre;
      const tuyo = p.fundador.pais === id || p.empresas.some((e) => e.pais === id && (e.estado === 'operando' || e.estado === 'sinVos'));
      sucesos.push({
        tipo: 'mundo',
        titulo: `${PAISES[id].nombre} cambia de moneda: nacen los ${c.nombre}`,
        texto:
          `Desde el mes que viene, ${formatoNumero(c.factor, 0)} ${antes} son 1 de los nuevos ${c.nombre}. ` +
          `Todos los precios, sueldos, saldos, deudas y valuaciones se dividen por ${formatoNumero(c.factor, 0)} (también los números de meses pasados, para poder compararlos). ` +
          `No cambia lo que vale nada: el dólar pasa de ${formatoNumero(dolarAntes, 0)} a ${formatoNumero(ep.tipoDeCambio, 2)}.`,
        frena: tuyo,
      });
    }
    return sucesos;
  }
  for (const id of Object.keys(p.mundo.paises) as PaisId[]) {
    const regla = PAISES[id].cambioDeMoneda;
    const ep = p.mundo.paises[id];
    if (!regla || ep.tipoDeCambio < regla.umbralTipoDeCambio) continue;
    const factor = Math.pow(10, regla.ceros);
    const dolarAntes = ep.tipoDeCambio;
    cambiarMoneda(p, id, factor);
    if (ep.nombreMoneda) ep.nombreMoneda = 'pesos';
    const tuyo = p.fundador.pais === id || p.empresas.some((e) => e.pais === id && (e.estado === 'operando' || e.estado === 'sinVos'));
    const d = PAISES[id];
    sucesos.push({
      tipo: 'mundo',
      titulo: `${d.nombre} cambia de moneda: se le sacan ${regla.ceros} ceros`,
      texto:
        `Con tanta inflación los billetes ya no alcanzaban. Desde hoy, ${formatoNumero(factor, 0)} pesos viejos son 1 peso nuevo. ` +
        `Todos los precios, sueldos, saldos, deudas y valuaciones se dividen por ${formatoNumero(factor, 0)} (también los números de meses pasados, para poder compararlos). ` +
        `No cambia lo que vale nada: el dólar pasa de ${formatoNumero(dolarAntes, 0)} a ${formatoNumero(ep.tipoDeCambio, 2)} pesos.`,
      frena: tuyo,
    });
  }
  return sucesos;
}

/** Divide por `factor` todo lo que está en la moneda del país `pais`. */
export function cambiarMoneda(p: EstadoPartida, pais: PaisId, factor: number): void {
  const ep = p.mundo.paises[pais];
  ep.indicePrecios /= factor;
  ep.tipoDeCambio /= factor;
  ep.escalaMoneda = (ep.escalaMoneda ?? 1) * factor;
  for (const h of ep.historial) h.tipoDeCambio /= factor;

  for (const e of p.empresas) if (e.pais === pais) cambiarEmpresa(p, e, factor);
  if (p.fundador.pais === pais) cambiarFundador(p, factor);
  cambiarBonos(p, pais, factor);
  if (p.magnates) p.magnates.ref.tc[pais] /= factor;
  cambiarBolsa(p, pais, factor);
  for (const x of p.mercadoEmpresas?.privadas ?? []) {
    if (x.pais !== pais) continue;
    x.ventas = r(x.ventas, factor);
    x.deuda = r(x.deuda, factor);
    x.caja = r(x.caja, factor);
    for (const h of x.historial) {
      h.valor = r(h.valor, factor);
      h.ventas = r(h.ventas, factor);
    }
  }
  // Lo que pagaste por las revisiones va en tu moneda.
  if (p.fundador.pais === pais) for (const v of p.mercadoEmpresas?.revisiones ?? []) v.costo = r(v.costo, factor);
  for (const n of p.mercadoEmpresas?.negociaciones ?? []) {
    const x = p.mercadoEmpresas!.privadas.find((y) => y.id === n.empresaId);
    if (!x || x.pais !== pais) continue;
    for (const o of n.ofertas) {
      o.precio = r(o.precio, factor);
      o.deuda = r(o.deuda, factor);
      o.earnout = r(o.earnout, factor);
      if (o.contraoferta != null) o.contraoferta = r(o.contraoferta, factor);
    }
  }
  for (const eo of p.mercadoEmpresas?.earnouts ?? []) {
    if (p.empresas.find((y) => y.id === eo.empresaId)?.pais !== pais) continue;
    eo.monto = r(eo.monto, factor);
    eo.ventasObjetivo = r(eo.ventasObjetivo, factor);
  }
  for (const o of p.mercadoEmpresas?.recibidas ?? []) {
    if (p.empresas.find((y) => y.id === o.empresaId)?.pais === pais) o.precio = r(o.precio, factor);
  }
  const moneda = PAISES[pais].moneda;
  for (const a of p.ajustes) if (a.moneda === moneda) a.monto = r(a.monto, factor);
}

// ---------------------------------------------------------------------------

/** Divide y redondea al centavo. */
function r(monto: number, factor: number): number {
  return Math.round(monto / factor);
}

/** Divide sin redondear (precios por acción, gastos suavizados: tienen decimales). */
function d(monto: number, factor: number): number {
  return monto / factor;
}

/** Saldos divididos y redondeados; lo que no cierra por el redondeo (centavos) va a resultados acumulados. */
function escalarSaldos(saldos: Record<Cuenta, number>, factor: number): void {
  for (const c of TODAS_LAS_CUENTAS) saldos[c] = r(saldos[c] ?? 0, factor);
  cuadrar(saldos);
}

function cuadrar(saldos: Record<Cuenta, number>): void {
  let suma = 0;
  for (const c of TODAS_LAS_CUENTAS) suma += saldos[c];
  saldos.resultadosAcumulados -= suma;
}

function escalarRegistro<K extends string>(o: Partial<Record<K, number>>, factor: number): void {
  for (const k of Object.keys(o) as K[]) o[k] = r(o[k] ?? 0, factor);
}

/** `fijos`: saldos que tienen que quedar iguales a su detalle ya convertido (cobros pendientes, préstamos...). */
function cambiarLibro(libro: Libro, factor: number, fijos: { cuenta: Cuenta; valor: number }[]): void {
  escalarSaldos(libro.saldos, factor);
  for (const x of fijos) libro.saldos[x.cuenta] = x.valor;
  cuadrar(libro.saldos);

  const m = libro.mes;
  escalarRegistro(m.movimientos, factor);
  m.flujo.operativo = r(m.flujo.operativo, factor);
  m.flujo.inversion = r(m.flujo.inversion, factor);
  m.flujo.financiacion = r(m.flujo.financiacion, factor);
  // La caja inicial del mes se recalcula para que caja inicial + flujos = caja de hoy.
  m.cajaInicial = libro.saldos.caja - m.flujo.operativo - m.flujo.inversion - m.flujo.financiacion;

  for (const a of libro.diario) {
    let suma = 0;
    for (const l of a.lineas) {
      l.monto = r(l.monto, factor);
      suma += l.monto;
    }
    // El asiento tiene que seguir sumando cero: el centavo que sobra va a la línea más grande.
    if (suma !== 0 && a.lineas.length > 0) {
      const mayor = a.lineas.reduce((x, y) => (Math.abs(y.monto) > Math.abs(x.monto) ? y : x));
      mayor.monto -= suma;
    }
  }
}

/** Un saldo del libro que es la suma de una lista de la empresa (signo: +1 activos, −1 pasivos). */
interface Vinculo {
  cuenta: Cuenta;
  signo: 1 | -1;
  detalle: () => number;
}

function vinculosDe(e: Empresa): Vinculo[] {
  const t = e.tesoreria;
  const f = e.financiamiento;
  const suma = <T>(xs: T[], fn: (x: T) => number) => xs.reduce((s, x) => s + fn(x), 0);
  return [
    { cuenta: 'cuentasPorCobrar', signo: 1, detalle: () => suma(t.aCobrar, (x) => x.monto) },
    { cuenta: 'cuentasPorPagar', signo: -1, detalle: () => suma(t.aPagar.filter((x) => x.cuenta === 'cuentasPorPagar'), (x) => x.monto) },
    { cuenta: 'impuestosAPagar', signo: -1, detalle: () => suma(t.aPagar.filter((x) => x.cuenta === 'impuestosAPagar'), (x) => x.monto) },
    { cuenta: 'deudaBancaria', signo: -1, detalle: () => suma(f.prestamos, (x) => x.saldo) },
    { cuenta: 'notasConvertibles', signo: -1, detalle: () => suma(f.convertibles.filter((x) => x.tipo === 'nota'), (x) => x.monto + x.interesAcumulado) },
    { cuenta: 'activoFijo', signo: 1, detalle: () => suma(e.bienes, (x) => x.costo) },
  ];
}

function cambiarEmpresa(p: EstadoPartida, e: Empresa, factor: number): void {
  // Primero se fija qué saldos coincidían con su detalle, después se escala todo.
  const vinculos = vinculosDe(e);
  const coincidian = vinculos.map((v) => v.detalle() === v.signo * e.libro.saldos[v.cuenta]);

  // Listas que respaldan saldos del libro.
  for (const x of e.tesoreria.aPagar) x.monto = r(x.monto, factor);
  for (const x of e.tesoreria.aCobrar) x.monto = r(x.monto, factor);
  for (const b of e.bienes) b.costo = r(b.costo, factor);
  const fin = e.financiamiento;
  for (const pr of fin.prestamos) {
    pr.capitalInicial = r(pr.capitalInicial, factor);
    pr.saldo = r(pr.saldo, factor);
    pr.cuotaMensual = r(pr.cuotaMensual, factor);
  }
  for (const c of fin.convertibles) {
    c.monto = r(c.monto, factor);
    c.interesAcumulado = r(c.interesAcumulado, factor);
    if (c.tope != null) c.tope = r(c.tope, factor);
  }

  // Los saldos que coincidían con su detalle siguen coincidiendo (el redondeo no los separa).
  const fijos = vinculos.filter((_, i) => coincidian[i]).map((v) => ({ cuenta: v.cuenta, valor: v.signo * v.detalle() }));
  cambiarLibro(e.libro, factor, fijos);
  for (const h of e.historial) {
    escalarRegistro(h.movimientos, factor);
    escalarSaldos(h.saldos, factor);
    h.flujo.operativo = r(h.flujo.operativo, factor);
    h.flujo.inversion = r(h.flujo.inversion, factor);
    h.flujo.financiacion = r(h.flujo.financiacion, factor);
    h.cajaFinal = h.saldos.caja;
    h.cajaInicial = h.cajaFinal - h.flujo.operativo - h.flujo.inversion - h.flujo.financiacion;
    // Indicadores en moneda local (los que están en dólares o son cantidades no cambian).
    if (typeof h.indicadores.mrr === 'number') h.indicadores.mrr = r(h.indicadores.mrr, factor);
  }

  // Accionistas, series, rondas y procesos.
  for (const a of fin.accionistas) a.aportado = r(a.aportado, factor);
  for (const s of fin.series) {
    s.monto = r(s.monto, factor);
    s.precioOriginal = d(s.precioOriginal, factor);
  }
  for (const x of fin.rondas) {
    x.monto = r(x.monto, factor);
    x.precioPorAccion = d(x.precioPorAccion, factor);
    x.preMoney = r(x.preMoney, factor);
    x.postMoney = r(x.postMoney, factor);
  }
  for (const t of fin.termSheets) {
    t.monto = r(t.monto, factor);
    t.preMoney = r(t.preMoney, factor);
    t.secundaria = r(t.secundaria, factor);
    for (const c of t.coinversores) c.monto = r(c.monto, factor);
  }
  if (fin.proceso) {
    fin.proceso.montoObjetivo = r(fin.proceso.montoObjetivo, factor);
    fin.proceso.gastos = r(fin.proceso.gastos, factor);
  }
  if (fin.marca) fin.marca.postMoney = r(fin.marca.postMoney, factor);
  if (fin.salida) fin.salida.gastos = r(fin.salida.gastos, factor);
  if (fin.cotizacion) fin.cotizacion.recaudado = r(fin.cotizacion.recaudado, factor);
  if (fin.campania) {
    fin.campania.meta = r(fin.campania.meta, factor);
    fin.campania.minimo = r(fin.campania.minimo, factor);
    fin.campania.recaudado = r(fin.campania.recaudado, factor);
  }
  if (fin.directorio.compromiso) fin.directorio.compromiso.consumo = r(fin.directorio.compromiso.consumo, factor);

  // Equipo, marketing y políticas.
  for (const x of e.equipo.ejecutivos) x.sueldo = r(x.sueldo, factor);
  for (const x of e.equipo.candidatos) x.pretension = r(x.pretension, factor);
  escalarRegistro(e.marketing.presupuestos, factor);
  for (const k of Object.keys(e.marketing.gastoEfectivo)) e.marketing.gastoEfectivo[k] = d(e.marketing.gastoEfectivo[k], factor);
  e.politicas.sueldoFundador = r(e.politicas.sueldoFundador, factor);
  e.mora.vencido = r(e.mora.vencido, factor);
  e.quebrantos = r(e.quebrantos, factor);

  if (e.gerencia) {
    const g = e.gerencia;
    g.gerente.sueldoAnual = r(g.gerente.sueldoAnual, factor);
    g.dividendosCobrados = r(g.dividendosCobrados, factor);
    g.inicio.ventasAnuales = r(g.inicio.ventasAnuales, factor);
    g.inicio.valor = r(g.inicio.valor, factor);
  }
  if (e.externa) {
    const x = e.externa;
    x.ventasAnuales = r(x.ventasAnuales, factor);
    x.caja = r(x.caja, factor);
    x.valor = r(x.valor, factor);
    if (x.deuda != null) x.deuda = r(x.deuda, factor);
    if (x.compra) {
      x.compra.precio = r(x.compra.precio, factor);
      x.compra.deudaCompra = r(x.compra.deudaCompra, factor);
    }
    // (una biotecnológica sin vos: lo que valen sus candidatos y lo que gasta por mes)
    if (x.biotec) {
      x.biotec.pipeline = r(x.biotec.pipeline, factor);
      x.biotec.gastoMensual = r(x.biotec.gastoMensual, factor);
    }
    for (const h of x.historial) {
      h.valor = r(h.valor, factor);
      h.ventasAnuales = r(h.ventasAnuales, factor);
    }
  }

  const modulo = familiaDe(e);
  if (modulo.cambiarMoneda) modulo.cambiarMoneda(e, (x) => r(x, factor));
  else cambiarOperacion(e, factor);

  // Eventos pendientes de esta empresa: los montos del caso.
  for (const ev of p.pendientes) {
    if (ev.empresaId !== e.id) continue;
    const claves = new Set(Object.keys(EVENTOS.find((x) => x.id === ev.defId)?.montos ?? {}));
    if (ev.defId.startsWith(PREFIJO_EVENTO)) claves.add('consumo');
    if (ev.defId.startsWith(PREFIJO_OFERTA)) claves.add('precio');
    for (const k of claves) {
      const v = ev.datos[k];
      if (typeof v === 'number') ev.datos[k] = r(v, factor);
    }
  }
}

function cambiarOperacion(e: Empresa, factor: number): void {
  const o = e.operacion;
  if (o.tipo === 'software') {
    const pr = o.precios;
    pr.basico = r(pr.basico, factor);
    pr.pro = r(pr.pro, factor);
    pr.porUsuario = r(pr.porUsuario, factor);
    pr.empresa = r(pr.empresa, factor);
    for (const c of o.cohortes) c.mrrCliente = r(c.mrrCliente, factor);
    for (const c of o.cuentas) c.mrr = r(c.mrr, factor);
    for (const c of o.oportunidades) c.mrr = r(c.mrr, factor);
    o.semana.mrrNuevo = r(o.semana.mrrNuevo, factor);
    o.semana.mrrPerdido = r(o.semana.mrrPerdido, factor);
    o.semana.mrrExpansion = r(o.semana.mrrExpansion, factor);
    for (const m of [...o.meses, o.mesActual]) {
      m.mrrInicio = r(m.mrrInicio, factor);
      m.mrrPerdido = r(m.mrrPerdido, factor);
      m.mrrExpansion = r(m.mrrExpansion, factor);
      m.gastoAdquisicion = r(m.gastoAdquisicion, factor);
    }
  } else if (o.tipo === 'hogar') {
    for (const s of o.sucursales) s.alquilerMensual = r(s.alquilerMensual, factor);
    const pr = o.precios;
    pr.manoDeObra = r(pr.manoDeObra, factor);
    pr.visita = r(pr.visita, factor);
    pr.service = r(pr.service, factor);
    pr.abonoAnual = r(pr.abonoAnual, factor);
    pr.garantiaExtendida = r(pr.garantiaExtendida, factor);
    o.stock.costoPromedio = r(o.stock.costoPromedio, factor);
    for (const x of o.stock.pedidos) x.costoUnitario = r(x.costoUnitario, factor);
    o.porCobrarAlianza = r(o.porCobrarAlianza, factor);
    o.semana.ticketPromedio = r(o.semana.ticketPromedio, factor);
    for (const m of [...o.meses, o.mesActual]) {
      m.ingresoContratos = r(m.ingresoContratos, factor);
      m.ingresoTotal = r(m.ingresoTotal, factor);
    }
  } else if (o.tipo === 'gastronomia') {
    for (const c of o.carta) c.precio = r(c.precio, factor);
    o.precioMenuDelDia = r(o.precioMenuDelDia, factor);
    o.cubierto = r(o.cubierto, factor);
    for (const l of o.locales) {
      l.alquilerMensual = r(l.alquilerMensual, factor);
      l.semana.ventas = r(l.semana.ventas, factor);
      l.semana.costoComida = r(l.semana.costoComida, factor);
      l.semana.ticket = r(l.semana.ticket, factor);
      l.mes.ventas = r(l.mes.ventas, factor);
      l.mes.costoComida = r(l.mes.costoComida, factor);
      l.mes.personal = r(l.mes.personal, factor);
      l.mes.alquiler = r(l.mes.alquiler, factor);
      l.mes.otros = r(l.mes.otros, factor);
      l.ebitdaMeses = l.ebitdaMeses.map((x) => r(x, factor));
    }
    o.semana.ventas = r(o.semana.ventas, factor);
    o.semana.costoComida = r(o.semana.costoComida, factor);
    for (const m of [...o.meses, o.mesActual]) {
      m.ventasComida = r(m.ventasComida, factor);
      m.costoComida = r(m.costoComida, factor);
      m.personal = r(m.personal, factor);
    }
  }
}

function escalarMovimientosFundador(m: MovimientosFundador, factor: number): void {
  m.sueldoNeto = r(m.sueldoNeto, factor);
  m.dividendosNetos = r(m.dividendosNetos, factor);
  m.costoDeVida = r(m.costoDeVida, factor);
  m.intereses = r(m.intereses, factor);
  m.otros = r(m.otros, factor);
  if (m.inversiones) m.inversiones = r(m.inversiones, factor);
  if (m.rentas) m.rentas = r(m.rentas, factor);
  if (m.prestamos) m.prestamos = r(m.prestamos, factor);
  if (m.lujos) m.lujos = r(m.lujos, factor);
  m.cajaInicial = r(m.cajaInicial, factor);
}

function cambiarFundador(p: EstadoPartida, factor: number): void {
  const f = p.fundador;
  // costoDeVidaMensual, amigosFamiliaDisponible y el sueldo del trabajo están en moneda del año
  // base: se multiplican por el índice de precios, que ya se dividió.
  f.caja = r(f.caja, factor);
  f.deuda = r(f.deuda, factor);
  f.ingresosAcumulados = r(f.ingresosAcumulados, factor);
  for (const h of f.historial) {
    h.patrimonio = r(h.patrimonio, factor);
    h.caja = r(h.caja, factor);
  }
  escalarMovimientosFundador(f.mesAnterior, factor);
  const m = f.mes;
  escalarMovimientosFundador(m, factor);
  // Caja inicial del mes = caja de hoy − lo que entró + lo que salió (así el control sigue en cero).
  m.cajaInicial = f.caja - m.sueldoNeto - m.dividendosNetos + m.costoDeVida + m.intereses - m.otros - (m.inversiones ?? 0) - (m.rentas ?? 0) - (m.prestamos ?? 0) - (m.lujos ?? 0);
  for (const x of f.cartera) x.costo = r(x.costo, factor);
  // Plazos fijos, lo que te costaron tus inversiones y el préstamo con tus acciones están en tu moneda.
  for (const x of f.inversiones ?? []) {
    if (x.tipo === 'plazoFijo') x.monto = r(x.monto, factor);
    else x.costo = r(x.costo, factor);
  }
  for (const x of f.lujos ?? []) x.costo = r(x.costo, factor);
  if (f.prestamoAcciones) f.prestamoAcciones.monto = r(f.prestamoAcciones.monto, factor);
  for (const t of p.startups?.tuyas ?? []) t.costo = r(t.costo, factor);
  for (const x of p.startups?.fondos ?? []) x.aporteCosto = r(x.aporteCosto, factor);
}

/** Los bonos en pesos de ese país valen menos pesos nuevos (los tengas viviendo donde vivas). */
function cambiarBonos(p: EstadoPartida, pais: PaisId, factor: number): void {
  for (const x of p.fundador.inversiones ?? []) {
    if (x.tipo !== 'bono') continue;
    const b = BONOS.find((y) => y.id === x.bonoId);
    if (b && b.moneda === 'local' && b.pais === pais) x.valor /= factor;
  }
}

/** Las empresas que cotizan en la bolsa de ese país: precios, ventas, deudas y gráficos. */
function cambiarBolsa(p: EstadoPartida, pais: PaisId, factor: number): void {
  // Tus salidas a bolsa y cotizaciones en esa bolsa (montos en su moneda).
  for (const x of p.empresas) {
    const sa = x.financiamiento.salida;
    if (sa && sa.pais === pais) {
      if (sa.valorEstimado != null) sa.valorEstimado = r(sa.valorEstimado, factor);
      if (sa.valuacionSpac != null) sa.valuacionSpac = r(sa.valuacionSpac, factor);
      if (sa.rango) sa.rango = [d(sa.rango[0], factor), d(sa.rango[1], factor)];
    }
    const co = x.financiamiento.cotizacion;
    if (co && co.pais === pais) co.precioSalida = d(co.precioSalida, factor);
  }
  for (const e of p.bolsa.empresas) {
    if (e.pais !== pais) continue;
    e.precio = d(e.precio, factor);
    e.precioSemanaAnterior = d(e.precioSemanaAnterior, factor);
    e.ventas = r(e.ventas, factor);
    e.deuda = r(e.deuda, factor);
    e.esperado = r(e.esperado, factor);
    e.dividendos = e.dividendos.map((x) => d(x, factor));
    if (e.cajaNeta != null) e.cajaNeta = r(e.cajaNeta, factor);
    for (let i = 1; i < e.historial.length; i += 3) e.historial[i] = d(e.historial[i], factor);
    if (e.ultimoResultado) {
      e.ultimoResultado.ganancia = r(e.ultimoResultado.ganancia, factor);
      e.ultimoResultado.esperado = r(e.ultimoResultado.esperado, factor);
      e.ultimoResultado.ventas = r(e.ultimoResultado.ventas, factor);
    }
  }
}
