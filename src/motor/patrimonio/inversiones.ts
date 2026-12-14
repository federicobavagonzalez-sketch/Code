// Tu patrimonio personal y lo que hacés con tu plata además de tus empresas: plazos fijos, bonos, oro, inmuebles
// para alquilar y un préstamo del banco con tus acciones como garantía. Todo se paga con tu plata personal y todo
// lo que entra o sale queda en los movimientos de tu bolsillo (no se crea plata de la nada).

import { MERCADOS_BOLSA } from '../../datos/bolsa';
import { BONOS, INMUEBLES, INMUEBLES_PAIS, ORO, PLAZO_FIJO, PRESTAMO_ACCIONES, type DatosBono, type DatosInmueble } from '../../datos/inversiones';
import { PAISES } from '../../datos/paises';
import type { PaisId } from '../../datos/tipos';
import { aMonedaFundador, empresaPublica, valorCartera, venderAcciones } from '../bolsa/cartera';
import { venderEnBolsa } from '../bolsa/cotizada';
import { valorLujos } from './lujos';
import { valorStartups, valorTusFondos } from './startups';
import { empresaPublicaDe } from '../bolsa/salida';
import { limitar, monedaDe, nuevoId } from '../contexto';
import { valuacion } from '../empresa/valuacion';
import { parteFundador } from '../financiamiento/waterfall';
import { entre, normal, sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Empresa, EstadoPartida, InversionPersonal, PlazoFijo, Suceso, TenenciaBono, TenenciaInmueble, TenenciaOro } from '../tipos';

export interface Resultado {
  ok: boolean;
  mensaje: string;
  pasos?: string[];
  sucesos?: Suceso[];
}

const SEMANAS_POR_MES = 52 / 12;

// ---------------- Monedas ----------------

/** Pasa centavos de la moneda de un país a la de otro, al tipo de cambio de hoy (US = dólares). */
export function convertir(p: EstadoPartida, desde: PaisId, hacia: PaisId, monto: number): number {
  return (monto * p.mundo.paises[hacia].tipoDeCambio) / p.mundo.paises[desde].tipoDeCambio;
}

/** Dólares de hoy (no de 2026) a la moneda de tu país. */
function usdATuMoneda(p: EstadoPartida, usd: number): Centavos {
  return aMonedaFundador(p, 'US', usd * 100);
}

function inversiones(p: EstadoPartida): InversionPersonal[] {
  if (!p.fundador.inversiones) p.fundador.inversiones = [];
  return p.fundador.inversiones;
}

/** Suma (o resta) plata en tu bolsillo; lo que no alcanza para pagar pasa a tu deuda personal. */
export function moverCaja(p: EstadoPartida, monto: Centavos, campo: 'rentas' | 'prestamos' | 'inversiones'): void {
  const f = p.fundador;
  if (monto >= 0) {
    f.caja += monto;
    f.mes[campo] = (f.mes[campo] ?? 0) + monto;
    return;
  }
  const pagado = Math.min(Math.max(0, f.caja), -monto);
  f.caja -= pagado;
  f.mes[campo] = (f.mes[campo] ?? 0) - pagado;
  f.deuda += -monto - pagado;
}

// ---------------- Datos ----------------

export function datosBono(id: string): DatosBono {
  const b = BONOS.find((x) => x.id === id);
  if (!b) throw new Error(`Bono desconocido: ${id}`);
  return b;
}

export function datosInmueble(id: string): DatosInmueble {
  const x = INMUEBLES.find((i) => i.id === id);
  if (!x) throw new Error(`Inmueble desconocido: ${id}`);
  return x;
}

// ---------------- Plazo fijo ----------------

export function tasaPlazoFijo(p: EstadoPartida, semanas: number): number {
  const pf = PLAZO_FIJO[p.fundador.pais];
  return Math.max(0.001, p.mundo.paises[p.fundador.pais].tasaBase + (pf.primaPorPlazo[semanas] ?? 0));
}

/** Lo que rinde por año la plata que dejás quieta en tu cuenta (después de impuestos). */
export function tasaCuenta(p: EstadoPartida): number {
  const pf = PLAZO_FIJO[p.fundador.pais];
  return Math.max(0, p.mundo.paises[p.fundador.pais].tasaBase + pf.cuentaRemunerada) * (1 - pf.impuestoIntereses);
}

function minimoInversion(p: EstadoPartida): Centavos {
  return usdATuMoneda(p, PLAZO_FIJO[p.fundador.pais].minimoUSD * p.mundo.paises.US.indicePrecios);
}

function interesPlazo(p: EstadoPartida, x: PlazoFijo, hasta: number): { bruto: Centavos; impuesto: Centavos; neto: Centavos } {
  const semanas = Math.max(0, Math.min(hasta, x.vence) - x.semana);
  const bruto = redondear((x.monto * x.tasa * semanas) / 52);
  const impuesto = redondear(bruto * PLAZO_FIJO[p.fundador.pais].impuestoIntereses);
  return { bruto, impuesto, neto: bruto - impuesto };
}

export function invertirPlazoFijo(p: EstadoPartida, monto: Centavos, semanas: number, renovar: boolean): Resultado {
  const f = p.fundador;
  const pf = PLAZO_FIJO[f.pais];
  const moneda = monedaDe(f.pais);
  monto = Math.floor(monto);
  if (!pf.plazos.includes(semanas)) return { ok: false, mensaje: 'Elegí uno de los plazos que ofrece el banco.' };
  if (!(monto >= minimoInversion(p))) return { ok: false, mensaje: `El mínimo es ${formatoMoneda(minimoInversion(p), moneda)}.` };
  if (monto > f.caja) return { ok: false, mensaje: `No te alcanza: tenés ${formatoMoneda(Math.max(0, f.caja), moneda)}.` };
  const tasa = tasaPlazoFijo(p, semanas);
  const x: PlazoFijo = { tipo: 'plazoFijo', id: nuevoId(p, 'pf'), monto, tasa, semana: p.semana, vence: p.semana + semanas, renovar };
  moverCaja(p, -monto, 'inversiones');
  inversiones(p).push(x);
  const i = interesPlazo(p, x, x.vence);
  return {
    ok: true,
    mensaje: `Pusiste ${formatoMoneda(monto, moneda)} a plazo fijo por ${semanas} semanas al ${formatoPorcentaje(tasa, 1)} anual.`,
    pasos: [
      `Al vencer cobrás ${formatoMoneda(i.bruto, moneda)} de intereses${i.impuesto > 0 ? `, menos ${formatoMoneda(i.impuesto, moneda)} de impuesto` : ''}.`,
      'Hasta que venza no lo podés sacar: si necesitás la plata antes, no está.',
      renovar ? 'Al vencer se renueva solo con la tasa de ese momento; los intereses van a tu cuenta.' : 'Al vencer, todo vuelve a tu cuenta.',
    ],
  };
}

export function cambiarRenovacion(p: EstadoPartida, id: string, renovar: boolean): Resultado {
  const x = inversiones(p).find((i) => i.id === id);
  if (!x || x.tipo !== 'plazoFijo') return { ok: false, mensaje: 'No encontré ese plazo fijo.' };
  x.renovar = renovar;
  return { ok: true, mensaje: renovar ? 'Se va a renovar solo al vencer.' : 'Al vencer, la plata vuelve a tu cuenta.' };
}

// ---------------- Bonos ----------------

/** Rendimiento anual que el mercado le pide hoy a un bono: la tasa de referencia más su margen, que sube en las crisis. */
export function rendimientoBono(p: EstadoPartida, b: DatosBono): number {
  const ref = b.moneda === 'USD' ? p.mundo.paises.US.tasaBase : p.mundo.paises[b.pais].tasaBase;
  const fase = p.mundo.paises[b.pais].fase;
  const miedo = fase === 'recesion' ? 0.8 : fase === 'enfriamiento' ? 0.25 : 0;
  return Math.max(0.001, ref + b.margen * (1 + miedo));
}

/** País cuya moneda usa el bono (para convertir). */
function paisMonedaBono(b: DatosBono): PaisId {
  return b.moneda === 'USD' ? 'US' : b.pais;
}

export function comprarBono(p: EstadoPartida, bonoId: string, monto: Centavos): Resultado {
  const b = BONOS.find((x) => x.id === bonoId);
  if (!b) return { ok: false, mensaje: 'Ese bono no existe.' };
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  monto = Math.floor(monto);
  if (!(monto >= minimoInversion(p))) return { ok: false, mensaje: `El mínimo es ${formatoMoneda(minimoInversion(p), moneda)}.` };
  if (monto > f.caja) return { ok: false, mensaje: `No te alcanza: tenés ${formatoMoneda(Math.max(0, f.caja), moneda)}.` };
  const comision = redondear(monto * b.comision);
  const valor = convertir(p, f.pais, paisMonedaBono(b), monto - comision);
  const tasa = rendimientoBono(p, b);
  moverCaja(p, -monto, 'inversiones');
  const previa = inversiones(p).find((x): x is TenenciaBono => x.tipo === 'bono' && x.bonoId === b.id);
  if (previa) {
    previa.valor += valor;
    previa.costo += monto;
  } else inversiones(p).push({ tipo: 'bono', id: nuevoId(p, 'bo'), bonoId: b.id, valor, tasaRef: tasa, costo: monto, semana: p.semana });
  return {
    ok: true,
    mensaje: `Compraste ${b.nombre} por ${formatoMoneda(monto, moneda)}.`,
    pasos: [
      `Comisión del agente (${formatoPorcentaje(b.comision, 1)}): ${formatoMoneda(comision, moneda)}.`,
      `Hoy rinde ${formatoPorcentaje(tasa, 1)} por año: lo cobrás todos los meses como intereses${PLAZO_FIJO[f.pais].impuestoIntereses > 0 ? ' (con impuesto)' : ''}.`,
      `Si las tasas suben, el precio baja: cada punto de suba le saca más o menos ${formatoPorcentaje(b.duracion / 100, 0)} a su valor.`,
      b.riesgoImpago > 0 ? `Puede no pagar: en una recesión es bastante más probable. Si pasa, recuperás más o menos el ${formatoPorcentaje(b.recupero, 0)}.` : 'No hay riesgo de que no pague.',
    ],
  };
}

// ---------------- Oro ----------------

/** Precio de la onza hoy, en dólares. */
export function precioOro(p: EstadoPartida): number {
  return p.bolsa.oro?.precioUSD ?? ORO.precioInicialUSD * p.mundo.paises.US.indicePrecios;
}

export function comprarOro(p: EstadoPartida, monto: Centavos): Resultado {
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  monto = Math.floor(monto);
  if (!(monto >= minimoInversion(p))) return { ok: false, mensaje: `El mínimo es ${formatoMoneda(minimoInversion(p), moneda)}.` };
  if (monto > f.caja) return { ok: false, mensaje: `No te alcanza: tenés ${formatoMoneda(Math.max(0, f.caja), moneda)}.` };
  const comision = redondear(monto * ORO.comision);
  const usd = convertir(p, f.pais, 'US', monto - comision) / 100;
  const precio = precioOro(p);
  const onzas = usd / precio;
  moverCaja(p, -monto, 'inversiones');
  const previa = inversiones(p).find((x): x is TenenciaOro => x.tipo === 'oro');
  if (previa) {
    previa.onzas += onzas;
    previa.costo += monto;
  } else inversiones(p).push({ tipo: 'oro', id: nuevoId(p, 'or'), onzas, costo: monto, semana: p.semana });
  return {
    ok: true,
    mensaje: `Compraste ${formatoNumero(onzas, 2)} onzas de oro a US$ ${formatoNumero(precio, 0)} la onza.`,
    pasos: [
      `Comisión (${formatoPorcentaje(ORO.comision, 1)}): ${formatoMoneda(comision, moneda)}.`,
      `Guardarlo cuesta ${formatoPorcentaje(ORO.custodiaAnual, 1)} por año. No paga intereses ni alquiler: solo ganás si sube.`,
      'Suele subir cuando hay miedo (recesiones) y quedarse quieto cuando todo va bien.',
    ],
  };
}

// ---------------- Inmuebles ----------------

/** Precio de lista hoy de un inmueble del catálogo, en dólares (con la inflación en dólares y el momento económico). */
export function precioInmuebleUSD(p: EstadoPartida, d: DatosInmueble): number {
  return d.precioUSD * p.mundo.paises.US.indicePrecios * (1 + d.sensibilidadCiclo * p.mundo.paises[d.pais].ciclo);
}

/** Valor de mercado hoy de un inmueble tuyo, en dólares. */
export function valorInmuebleUSD(p: EstadoPartida, x: TenenciaInmueble): number {
  const d = datosInmueble(x.inmuebleId);
  return x.valorUSD * (1 + d.sensibilidadCiclo * p.mundo.paises[d.pais].ciclo);
}

export function costoCompraInmueble(p: EstadoPartida, d: DatosInmueble): { precio: Centavos; gastos: Centavos; total: Centavos } {
  const precio = usdATuMoneda(p, precioInmuebleUSD(p, d));
  const gastos = redondear(precio * INMUEBLES_PAIS[d.pais].costoCompra);
  return { precio, gastos, total: precio + gastos };
}

export function comprarInmueble(p: EstadoPartida, inmuebleId: string): Resultado {
  const d = INMUEBLES.find((x) => x.id === inmuebleId);
  if (!d) return { ok: false, mensaje: 'Ese inmueble no existe.' };
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const c = costoCompraInmueble(p, d);
  if (c.total > f.caja) return { ok: false, mensaje: `No te alcanza: cuesta ${formatoMoneda(c.total, moneda)} con gastos y tenés ${formatoMoneda(Math.max(0, f.caja), moneda)}.` };
  moverCaja(p, -c.total, 'inversiones');
  // Recién comprado hay que buscar inquilino: un mes vacío, más en una recesión.
  const vacio = Math.round(SEMANAS_POR_MES * (1 + Math.max(0, -p.mundo.paises[d.pais].ciclo)));
  const valorUSD = precioInmuebleUSD(p, d) / (1 + d.sensibilidadCiclo * p.mundo.paises[d.pais].ciclo);
  inversiones(p).push({ tipo: 'inmueble', id: nuevoId(p, 'in'), inmuebleId: d.id, valorUSD, costo: c.total, semana: p.semana, vacioHasta: p.semana + vacio });
  const ip = INMUEBLES_PAIS[d.pais];
  return {
    ok: true,
    mensaje: `Compraste: ${d.nombre.toLowerCase()} por ${formatoMoneda(c.total, moneda)} con gastos.`,
    pasos: [
      `Precio: ${formatoMoneda(c.precio, moneda)}. Escritura, impuestos y comisión (${formatoPorcentaje(ip.costoCompra, 0)}): ${formatoMoneda(c.gastos, moneda)}.`,
      `Alquiler esperado: ${formatoPorcentaje(d.rentaBruta, 1)} del valor por año, menos ${formatoPorcentaje(ip.gastosAnuales, 1)} de impuestos, expensas y arreglos, y ${formatoPorcentaje(ip.impuestoAlquiler, 0)} de impuesto sobre lo que queda.`,
      `Suele estar vacío ${formatoNumero(d.vacanciaMeses, 1)} meses por año. Ahora hay que buscar el primer inquilino.`,
      `Venderlo tarda meses y cuesta ${formatoPorcentaje(ip.costoVenta, 0)} del precio.`,
    ],
  };
}

function semanasParaVender(p: EstadoPartida, d: DatosInmueble): number {
  const base = d.pais === 'AR' ? 14 : 9;
  const fase = p.mundo.paises[d.pais].fase;
  return Math.round(base * (fase === 'recesion' ? 1.8 : fase === 'enfriamiento' ? 1.3 : 1) * (d.precioUSD > 2_000_000 ? 1.5 : 1));
}

export function venderInmueble(p: EstadoPartida, id: string): Resultado {
  const x = inversiones(p).find((i): i is TenenciaInmueble => i.id === id && i.tipo === 'inmueble');
  if (!x) return { ok: false, mensaje: 'No encontré ese inmueble.' };
  if (x.enVenta !== undefined) return { ok: false, mensaje: 'Ya está en venta.' };
  const d = datosInmueble(x.inmuebleId);
  const semanas = semanasParaVender(p, d);
  x.enVenta = p.semana;
  x.ventaEn = p.semana + semanas;
  return {
    ok: true,
    mensaje: `Lo pusiste en venta: una inmobiliaria busca comprador. Calcula unas ${semanas} semanas.`,
    pasos: ['Se vende al precio de mercado del día en que aparece el comprador (si la economía empeora, por menos).', `Al vender pagás comisión e impuestos (${formatoPorcentaje(INMUEBLES_PAIS[d.pais].costoVenta, 0)}) y el impuesto a la ganancia.`, 'Mientras tanto sigue alquilado. Podés sacarlo de la venta cuando quieras.'],
  };
}

export function cancelarVentaInmueble(p: EstadoPartida, id: string): Resultado {
  const x = inversiones(p).find((i): i is TenenciaInmueble => i.id === id && i.tipo === 'inmueble');
  if (!x || x.enVenta === undefined) return { ok: false, mensaje: 'Ese inmueble no está en venta.' };
  delete x.enVenta;
  delete x.ventaEn;
  return { ok: true, mensaje: 'Lo sacaste de la venta.' };
}

function cerrarVentaInmueble(p: EstadoPartida, x: TenenciaInmueble): Suceso {
  const f = p.fundador;
  const d = datosInmueble(x.inmuebleId);
  const moneda = monedaDe(f.pais);
  const venta = venderTenencia(p, x);
  return {
    tipo: 'empresa',
    titulo: `Vendiste ${d.nombre.toLowerCase()}`,
    texto: `Apareció un comprador: cobraste ${formatoMoneda(venta.neto, moneda)} limpios.`,
    frena: false,
    pasos: venta.pasos,
  };
}

// ---------------- Vender bonos, oro o inmuebles ----------------

export interface ValorVenta {
  bruto: Centavos;
  costos: Centavos;
  impuesto: Centavos;
  neto: Centavos;
  pasos: string[];
}

/** Lo que cobrarías hoy si vendés esta inversión (después de comisiones e impuestos). */
export function simularVentaInversion(p: EstadoPartida, x: InversionPersonal, parte = 1): ValorVenta {
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const reglas = MERCADOS_BOLSA[f.pais].impuestos;
  const bruto = redondear(valorInversion(p, x) * parte);
  const costoOriginal = redondear(x.tipo === 'plazoFijo' ? x.monto * parte : x.costo * parte);
  let comision = 0;
  let tasa = 0;
  let nombre = '';
  if (x.tipo === 'bono') {
    const b = datosBono(x.bonoId);
    comision = b.comision;
    tasa = b.pais === f.pais ? reglas.gananciaLocal : reglas.gananciaAfuera;
    nombre = 'Comisión del agente';
  } else if (x.tipo === 'oro') {
    comision = ORO.comision;
    tasa = reglas.gananciaAfuera;
    nombre = 'Comisión';
  } else if (x.tipo === 'inmueble') {
    const d = datosInmueble(x.inmuebleId);
    comision = INMUEBLES_PAIS[d.pais].costoVenta;
    tasa = PAISES[d.pais].impuestos.gananciasCapital;
    nombre = 'Comisión de la inmobiliaria e impuestos de la venta';
  }
  const costos = redondear(bruto * comision);
  const ganancia = bruto - costos - costoOriginal;
  const impuesto = redondear(Math.max(0, ganancia) * tasa);
  const neto = bruto - costos - impuesto;
  const pasos = [
    `Vale hoy ${formatoMoneda(bruto, moneda)}.`,
    `${nombre} (${formatoPorcentaje(comision, 1)}): − ${formatoMoneda(costos, moneda)}.`,
    `Te había costado ${formatoMoneda(costoOriginal, moneda)}: ${ganancia >= 0 ? 'ganancia' : 'pérdida'} de ${formatoMoneda(Math.abs(ganancia), moneda)}.`,
    tasa > 0 && ganancia > 0 ? `Impuesto a la ganancia (${formatoPorcentaje(tasa, 0)}): − ${formatoMoneda(impuesto, moneda)}.` : 'No pagás impuesto a la ganancia.',
    `Te quedan ${formatoMoneda(neto, moneda)}.`,
  ];
  return { bruto, costos, impuesto, neto, pasos };
}

function venderTenencia(p: EstadoPartida, x: InversionPersonal, parte = 1): ValorVenta {
  const v = simularVentaInversion(p, x, parte);
  moverCaja(p, v.neto, 'inversiones');
  if (parte >= 0.9999) p.fundador.inversiones = inversiones(p).filter((i) => i !== x);
  else if (x.tipo === 'bono') {
    x.valor *= 1 - parte;
    x.costo = redondear(x.costo * (1 - parte));
  } else if (x.tipo === 'oro') {
    x.onzas *= 1 - parte;
    x.costo = redondear(x.costo * (1 - parte));
  }
  return v;
}

/** Vende bonos u oro (todo o una parte). Los plazos fijos no se pueden cortar; los inmuebles se ponen en venta. */
export function venderInversion(p: EstadoPartida, id: string, parte = 1): Resultado {
  const x = inversiones(p).find((i) => i.id === id);
  if (!x) return { ok: false, mensaje: 'No encontré esa inversión.' };
  if (x.tipo === 'plazoFijo') return { ok: false, mensaje: 'Un plazo fijo no se puede cortar antes de que venza.' };
  if (!(parte > 0 && parte <= 1)) return { ok: false, mensaje: 'Elegí qué parte vender.' };
  if (x.tipo === 'inmueble') return parte === 1 ? venderInmueble(p, id) : { ok: false, mensaje: 'Un inmueble se vende entero.' };
  const v = venderTenencia(p, x, parte);
  return { ok: true, mensaje: `Vendiste: te quedan ${formatoMoneda(v.neto, monedaDe(p.fundador.pais))} limpios.`, pasos: v.pasos };
}

// ---------------- Valores ----------------

/** Lo que vale hoy una inversión, en tu moneda (a precio de mercado, antes de comisiones e impuestos). */
export function valorInversion(p: EstadoPartida, x: InversionPersonal): Centavos {
  switch (x.tipo) {
    case 'plazoFijo':
      return x.monto + interesPlazo(p, x, p.semana).neto;
    case 'bono':
      return redondear(convertir(p, paisMonedaBono(datosBono(x.bonoId)), p.fundador.pais, x.valor));
    case 'oro':
      return usdATuMoneda(p, x.onzas * precioOro(p));
    case 'inmueble':
      return usdATuMoneda(p, valorInmuebleUSD(p, x));
  }
}

/** Alquiler neto por mes que deja un inmueble ocupado hoy (en tu moneda), con sus pasos. */
export function alquilerMensual(p: EstadoPartida, x: TenenciaInmueble): { bruto: Centavos; gastos: Centavos; impuesto: Centavos; neto: Centavos; ocupado: boolean } {
  const d = datosInmueble(x.inmuebleId);
  const ip = INMUEBLES_PAIS[d.pais];
  const ocupado = (x.vacioHasta ?? 0) <= p.semana;
  const bruto = ocupado ? usdATuMoneda(p, (valorInmuebleUSD(p, x) * d.rentaBruta) / 12) : 0;
  const gastos = usdATuMoneda(p, (x.valorUSD * ip.gastosAnuales) / 12);
  const impuesto = redondear(Math.max(0, bruto - gastos) * ip.impuestoAlquiler);
  return { bruto, gastos, impuesto, neto: bruto - gastos - impuesto, ocupado };
}

// ---------------- Lo que pasa cada semana y cada mes ----------------

/** Cada semana: vencen plazos fijos, se cierran ventas de inmuebles y el banco mira tu garantía. */
export function semanaPatrimonio(p: EstadoPartida): Suceso[] {
  const f = p.fundador;
  const sucesos: Suceso[] = [];
  if (!f.inversiones?.length && !f.prestamoAcciones) return sucesos;
  const moneda = monedaDe(f.pais);
  for (const x of [...inversiones(p)]) {
    if (x.tipo === 'plazoFijo' && p.semana >= x.vence) {
      const i = interesPlazo(p, x, x.vence);
      moverCaja(p, i.neto, 'rentas');
      const plazo = x.vence - x.semana;
      if (x.renovar && PLAZO_FIJO[f.pais].plazos.includes(plazo)) {
        x.semana = p.semana;
        x.vence = p.semana + plazo;
        x.tasa = tasaPlazoFijo(p, plazo);
      } else {
        moverCaja(p, x.monto, 'inversiones');
        f.inversiones = inversiones(p).filter((y) => y !== x);
        sucesos.push({ tipo: 'empresa', titulo: 'Venció tu plazo fijo', texto: `Volvieron a tu cuenta ${formatoMoneda(x.monto, moneda)} más ${formatoMoneda(i.neto, moneda)} de intereses.`, frena: false });
      }
    } else if (x.tipo === 'inmueble' && x.ventaEn !== undefined && p.semana >= x.ventaEn) {
      sucesos.push(cerrarVentaInmueble(p, x));
    }
  }
  if (f.prestamoAcciones) sucesos.push(...revisarGarantia(p));
  return sucesos;
}

/** El precio del oro se mueve todos los meses: sube con la inflación en dólares y cuando hay miedo. */
export function mesOro(p: EstadoPartida, az: EstadoAzar): void {
  const us = p.mundo.paises.US;
  if (!p.bolsa.oro) p.bolsa.oro = { precioUSD: precioOro(p), historial: [] };
  const o = p.bolsa.oro;
  const miedo = us.fase === 'recesion' ? 0.08 : us.fase === 'enfriamiento' ? 0.03 : us.fase === 'crecimiento' ? -0.02 : 0;
  const deriva = us.inflacionAnual + ORO.realAnual + miedo;
  const vol = ORO.volatilidadAnual;
  o.precioUSD *= Math.exp((deriva - (vol * vol) / 2) / 12 + (vol / Math.sqrt(12)) * normal(az));
  o.historial.push({ semana: p.semana, precio: o.precioUSD });
  if (o.historial.length > 360) o.historial.splice(0, o.historial.length - 360);
}

/** Cierre de mes de tus inversiones: intereses de bonos, alquileres, valor de los inmuebles, custodia del oro, préstamo. */
export function mesPatrimonio(p: EstadoPartida, az: EstadoAzar): Suceso[] {
  mesOro(p, az);
  const f = p.fundador;
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(f.pais);
  const impInteres = PLAZO_FIJO[f.pais].impuestoIntereses;
  for (const x of inversiones(p)) {
    if (x.tipo === 'bono') {
      const b = datosBono(x.bonoId);
      const tasa = rendimientoBono(p, b);
      // Si el mercado pide más rendimiento que cuando lo valuaste, el precio baja (y al revés).
      x.valor *= Math.max(0.3, 1 - b.duracion * (tasa - x.tasaRef));
      x.tasaRef = tasa;
      const fase = p.mundo.paises[b.pais].fase;
      const prob = (b.riesgoImpago / 12) * (fase === 'recesion' ? 3 : fase === 'enfriamiento' ? 1.5 : 0.6);
      if (prob > 0 && sucede(az, prob)) {
        const antes = valorInversion(p, x);
        x.valor *= b.recupero;
        x.impago = p.semana;
        sucesos.push({
          tipo: 'alerta',
          titulo: `${b.nombre}: dejó de pagar`,
          texto: `${b.pais === 'AR' && b.moneda === 'USD' ? 'El Estado' : 'El que emitió el bono'} no pudo pagar y se reestructuró la deuda: tu bono pasó de ${formatoMoneda(antes, moneda)} a ${formatoMoneda(valorInversion(p, x), moneda)}. Sigue pagando intereses sobre lo que quedó.`,
          frena: true,
        });
        continue;
      }
      const cupon = redondear(convertir(p, paisMonedaBono(b), f.pais, (x.valor * tasa) / 12));
      moverCaja(p, cupon - redondear(cupon * impInteres), 'rentas');
    } else if (x.tipo === 'oro') {
      moverCaja(p, -redondear((valorInversion(p, x) * ORO.custodiaAnual) / 12), 'rentas');
    } else if (x.tipo === 'inmueble') {
      const d = datosInmueble(x.inmuebleId);
      const ep = p.mundo.paises[d.pais];
      x.valorUSD *= 1 + (p.mundo.paises.US.inflacionAnual + d.realAnual) / 12;
      const a = alquilerMensual(p, x);
      moverCaja(p, a.neto, 'rentas');
      // El inquilino se va (contratos de dos años en promedio; en una recesión, antes) y tarda en llegar otro.
      if (a.ocupado && sucede(az, (1 / 24) * (1 + Math.max(0, -ep.ciclo)))) {
        const meses = d.vacanciaMeses * 2 * entre(az, 0.5, 1.5) * (1 + Math.max(0, -ep.ciclo));
        x.vacioHasta = p.semana + Math.max(2, Math.round(meses * SEMANAS_POR_MES));
        sucesos.push({ tipo: 'empresa', titulo: `Se fue el inquilino: ${d.nombre.toLowerCase()}`, texto: `Hay que buscar otro. Mientras está vacío pagás los gastos sin cobrar alquiler (calculá unos ${formatoNumero(meses, 0)} meses).`, frena: false });
      }
    }
  }
  // Intereses del préstamo con tus acciones: se pagan de tu cuenta; si no alcanza, se suman a lo que debés.
  const pr = f.prestamoAcciones;
  if (pr && pr.monto > 0) {
    const interes = redondear((pr.monto * tasaPrestamoAcciones(p)) / 12);
    const pagado = Math.min(Math.max(0, f.caja), interes);
    f.caja -= pagado;
    f.mes.prestamos = (f.mes.prestamos ?? 0) - pagado;
    pr.monto += interes - pagado;
  }
  return sucesos;
}

// ---------------- Préstamo con tus acciones como garantía ----------------

export function tasaPrestamoAcciones(p: EstadoPartida): number {
  return p.mundo.paises[p.fundador.pais].tasaBase + PRESTAMO_ACCIONES[p.fundador.pais].margen;
}

export interface LineaGarantia {
  nombre: string;
  valor: Centavos;
  /** Qué parte de su valor te prestan. */
  parte: number;
}

/** Lo que el banco acepta como garantía y cuánto te presta como máximo (en tu moneda). */
export function garantia(p: EstadoPartida): { lineas: LineaGarantia[]; valor: Centavos; capacidad: Centavos; umbral: Centavos; pasos: string[] } {
  const f = p.fundador;
  const d = PRESTAMO_ACCIONES[f.pais];
  const moneda = monedaDe(f.pais);
  const lineas: LineaGarantia[] = [];
  const cartera = valorCartera(p);
  if (cartera > 0) lineas.push({ nombre: 'Acciones de otras empresas en la bolsa', valor: cartera, parte: d.cotizantes });
  for (const e of p.empresas) {
    if (e.estado !== 'operando' && e.estado !== 'sinVos') continue;
    const tuya = parteFundador(e, valuacion(p, e).valor, p.semana);
    if (tuya <= 0) continue;
    const cotiza = !!e.financiamiento.cotizacion && empresaPublicaDe(p, e)?.estado === 'cotiza';
    lineas.push({ nombre: `Tus acciones de ${e.nombre}${cotiza ? ' (cotiza)' : ' (privada)'}`, valor: aMonedaFundador(p, e.pais, tuya), parte: cotiza ? d.cotizantes : d.privadas });
  }
  const valor = lineas.reduce((t, l) => t + l.valor, 0);
  const capacidad = redondear(lineas.reduce((t, l) => t + l.valor * l.parte, 0));
  const umbral = redondear((capacidad * d.limite) / d.cotizantes);
  const pasos = [
    ...lineas.map((l) => `${l.nombre}: ${formatoMoneda(l.valor, moneda)} × ${formatoPorcentaje(l.parte, 0)} = ${formatoMoneda(redondear(l.valor * l.parte), moneda)}.`),
    `Te prestan hasta ${formatoMoneda(capacidad, moneda)}.`,
    `Si lo que debés pasa ${formatoMoneda(umbral, moneda)} (porque bajan tus acciones o se suman intereses), el banco vende tus acciones para cobrarse: es el llamado de margen.`,
  ];
  if (d.privadas === 0) pasos.push('En la Argentina los bancos no aceptan acciones de empresas que no cotizan.');
  return { lineas, valor, capacidad, umbral, pasos };
}

export function tomarPrestamoAcciones(p: EstadoPartida, monto: Centavos): Resultado {
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  monto = Math.floor(monto);
  if (f.quiebraPersonal !== undefined && p.semana - f.quiebraPersonal < 52 * 5) return { ok: false, mensaje: 'Después de tu quiebra personal, los bancos no te prestan por cinco años.' };
  if (!(monto > 0)) return { ok: false, mensaje: 'Elegí cuánto pedir.' };
  const g = garantia(p);
  const debe = f.prestamoAcciones?.monto ?? 0;
  if (debe + monto > g.capacidad) return { ok: false, mensaje: `Con tus acciones te prestan hasta ${formatoMoneda(g.capacidad, moneda)}${debe > 0 ? ` y ya debés ${formatoMoneda(debe, moneda)}` : ''}.`, pasos: g.pasos };
  f.prestamoAcciones = { monto: debe + monto, semana: f.prestamoAcciones?.semana ?? p.semana };
  f.caja += monto;
  f.mes.prestamos = (f.mes.prestamos ?? 0) + monto;
  return {
    ok: true,
    mensaje: `El banco te prestó ${formatoMoneda(monto, moneda)} con tus acciones de garantía.`,
    pasos: [`Paga ${formatoPorcentaje(tasaPrestamoAcciones(p), 1)} por año; los intereses se cobran de tu cuenta todos los meses.`, 'No tenés que vender acciones ni pagar impuestos por la venta: por eso lo hacen los ricos.', ...g.pasos.slice(-2)],
  };
}

export function devolverPrestamoAcciones(p: EstadoPartida, monto: Centavos): Resultado {
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const pr = f.prestamoAcciones;
  if (!pr || pr.monto <= 0) return { ok: false, mensaje: 'No tenés un préstamo con tus acciones.' };
  const pago = Math.min(Math.floor(monto), pr.monto, Math.max(0, f.caja));
  if (!(pago > 0)) return { ok: false, mensaje: 'No tenés plata para devolver.' };
  f.caja -= pago;
  f.mes.prestamos = (f.mes.prestamos ?? 0) - pago;
  pr.monto -= pago;
  if (pr.monto <= 0) f.prestamoAcciones = null;
  return { ok: true, mensaje: pr.monto <= 0 ? `Devolviste todo el préstamo (${formatoMoneda(pago, moneda)}).` : `Devolviste ${formatoMoneda(pago, moneda)}; todavía debés ${formatoMoneda(pr.monto, moneda)}.` };
}

/** Si tus acciones cayeron y la deuda pasó el límite, el banco te pide plata o vende tus acciones. */
function revisarGarantia(p: EstadoPartida): Suceso[] {
  const f = p.fundador;
  const pr = f.prestamoAcciones;
  if (!pr || pr.monto <= 0) return [];
  const g = garantia(p);
  if (pr.monto <= g.umbral) return [];
  const moneda = monedaDe(f.pais);
  const d = PRESTAMO_ACCIONES[f.pais];
  const pasos = [`Debés ${formatoMoneda(pr.monto, moneda)} y tus acciones en garantía valen ${formatoMoneda(g.valor, moneda)}: pasaste el límite (${formatoMoneda(g.umbral, moneda)}).`];
  // Hay que bajar la deuda hasta lo que te prestarían hoy. Vender acciones también baja la garantía.
  const objetivo = () => Math.max(0, (pr.monto - garantia(p).capacidad) / (1 - d.cotizantes));
  // Primero, la plata que tenés en la cuenta.
  const deCaja = Math.min(Math.max(0, f.caja), redondear(pr.monto - g.capacidad));
  if (deCaja > 0) {
    f.caja -= deCaja;
    f.mes.prestamos = (f.mes.prestamos ?? 0) - deCaja;
    pr.monto -= deCaja;
    pasos.push(`El banco tomó ${formatoMoneda(deCaja, moneda)} de tu cuenta.`);
  }
  // Después vende acciones de otras empresas.
  for (const pos of [...f.cartera]) {
    const falta = objetivo();
    if (falta <= 0) break;
    const e = empresaPublica(p, pos.empresaId);
    if (!e || e.estado !== 'cotiza') continue;
    const porAccion = aMonedaFundador(p, e.pais, e.precio) * (1 - MERCADOS_BOLSA[e.pais].comision);
    const n = Math.min(pos.acciones, Math.ceil(falta / Math.max(1, porAccion)));
    const antes = f.caja;
    const r = venderAcciones(p, pos.empresaId, n);
    if (!r.ok) continue;
    const cobrado = Math.min(f.caja - antes, pr.monto);
    f.caja -= cobrado;
    f.mes.prestamos = (f.mes.prestamos ?? 0) - cobrado;
    pr.monto -= cobrado;
    pasos.push(`Vendió ${formatoNumero(n, 0)} acciones de ${e.nombre} y se cobró ${formatoMoneda(cobrado, moneda)}.`);
  }
  // Y si no alcanza, acciones de tus empresas que cotizan.
  for (const e of p.empresas) {
    const falta = objetivo();
    if (falta <= 0) break;
    if ((e.estado !== 'operando' && e.estado !== 'sinVos') || !e.financiamiento.cotizacion) continue;
    const tuya = aMonedaFundador(p, e.pais, parteFundador(e, valuacion(p, e).valor, p.semana));
    if (tuya <= 0) continue;
    const antes = f.caja;
    const r = venderEnBolsa(p, e, limitar((falta * 1.15) / tuya, 0.01, 1), true);
    if (!r.ok) continue;
    const cobrado = Math.min(f.caja - antes, pr.monto);
    f.caja -= cobrado;
    f.mes.prestamos = (f.mes.prestamos ?? 0) - cobrado;
    pr.monto -= cobrado;
    pasos.push(`Vendió acciones de ${e.nombre} en la bolsa y se cobró ${formatoMoneda(cobrado, moneda)}. La venta forzada hizo caer la acción.`);
  }
  // Lo que no se pudo cubrir con la garantía pasa a ser deuda personal (más cara).
  if (pr.monto > garantia(p).umbral) {
    const resto = pr.monto;
    f.deuda += resto;
    pr.monto = 0;
    pasos.push(`No alcanzó: los ${formatoMoneda(resto, moneda)} que faltan pasan a tu deuda personal, a una tasa mucho más alta.`);
  }
  if (pr.monto <= 0) f.prestamoAcciones = null;
  return [{ tipo: 'alerta', titulo: 'Llamado de margen: el banco vendió tus acciones', texto: 'Tus acciones en garantía cayeron demasiado frente a lo que debés y el banco se cobró como pudo.', frena: true, pasos }];
}

// ---------------- Balance personal ----------------

export interface LineaBalance {
  id: string;
  nombre: string;
  valor: Centavos;
  /** Si se puede convertir en plata en pocos días. */
  liquido: boolean;
  nota?: string;
}

export interface BalancePersonal {
  activos: LineaBalance[];
  deudas: LineaBalance[];
  totalActivos: Centavos;
  totalDeudas: Centavos;
  neto: Centavos;
  /** Plata que podrías tener en la mano en pocos días. */
  liquido: Centavos;
  pasos: string[];
}

/** Lo que te toca de cada empresa donde tenés acciones (en tu moneda). */
export function patrimonioEnEmpresas(p: EstadoPartida): Centavos {
  let total = 0;
  for (const e of empresasConAcciones(p)) total += aMonedaFundador(p, e.pais, parteFundador(e, valuacion(p, e).valor, p.semana));
  return total;
}

function empresasConAcciones(p: EstadoPartida): Empresa[] {
  return p.empresas.filter((e) => e.estado === 'operando' || e.estado === 'sinVos');
}

export function nombreInversion(x: InversionPersonal): string {
  switch (x.tipo) {
    case 'plazoFijo':
      return 'Plazo fijo';
    case 'bono':
      return datosBono(x.bonoId).nombre;
    case 'oro':
      return 'Oro';
    case 'inmueble':
      return datosInmueble(x.inmuebleId).nombre;
  }
}

export function balancePersonal(p: EstadoPartida): BalancePersonal {
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const activos: LineaBalance[] = [{ id: 'caja', nombre: 'Plata en tu cuenta', valor: Math.max(0, f.caja), liquido: true }];
  const porTipo: Record<InversionPersonal['tipo'], { nombre: string; valor: Centavos; liquido: boolean; nota: string }> = {
    plazoFijo: { nombre: 'Plazos fijos', valor: 0, liquido: false, nota: 'No se pueden sacar hasta que vencen.' },
    bono: { nombre: 'Bonos', valor: 0, liquido: true, nota: 'Se venden en el día, al precio de mercado.' },
    oro: { nombre: 'Oro', valor: 0, liquido: true, nota: 'Se vende en el día.' },
    inmueble: { nombre: 'Inmuebles', valor: 0, liquido: false, nota: 'Venderlos tarda meses.' },
  };
  for (const x of f.inversiones ?? []) porTipo[x.tipo].valor += valorInversion(p, x);
  for (const [id, l] of Object.entries(porTipo)) if (l.valor > 0) activos.push({ id, ...l });
  const enLujos = valorLujos(p);
  if (enLujos > 0) activos.push({ id: 'lujos', nombre: 'Lujos (casas, autos, arte…)', valor: enLujos, liquido: false, nota: 'Venderlos lleva tiempo y comisiones; casi todos pierden valor.' });
  const enStartups = valorStartups(p);
  if (enStartups > 0) activos.push({ id: 'startups', nombre: 'Startups (como ángel)', valor: enStartups, liquido: false, nota: 'A la valuación de su última ronda. Solo se cobran si las venden o salen a bolsa; muchas cierran.' });
  const enFondos = valorTusFondos(p);
  if (enFondos > 0) activos.push({ id: 'fondos', nombre: 'Tu parte de tu fondo', valor: enFondos, liquido: false, nota: 'Lo que pusiste vos en tu fondo, a lo que vale hoy. El carry cuenta recién cuando se cobra.' });
  const cartera = valorCartera(p);
  if (cartera > 0) activos.push({ id: 'cartera', nombre: 'Acciones en la bolsa', valor: cartera, liquido: true, nota: 'Se venden en el día.' });
  for (const e of empresasConAcciones(p)) {
    const tuya = aMonedaFundador(p, e.pais, parteFundador(e, valuacion(p, e).valor, p.semana));
    if (tuya <= 0) continue;
    const cotiza = !!e.financiamiento.cotizacion && empresaPublicaDe(p, e)?.estado === 'cotiza';
    activos.push({ id: `emp-${e.id}`, nombre: `Tu parte de ${e.nombre}`, valor: tuya, liquido: false, nota: cotiza ? 'Cotiza, pero vender mucho baja el precio y hay ventanas.' : 'Para cobrarla hay que vender la empresa o parte de tus acciones.' });
  }
  const deudas: LineaBalance[] = [];
  if (f.caja < 0) deudas.push({ id: 'descubierto', nombre: 'Cuenta en rojo', valor: -f.caja, liquido: true });
  if (f.deuda > 0) deudas.push({ id: 'deuda', nombre: 'Deudas personales (tarjetas y préstamos)', valor: f.deuda, liquido: true });
  if (f.prestamoAcciones && f.prestamoAcciones.monto > 0) deudas.push({ id: 'prestamoAcciones', nombre: 'Préstamo con tus acciones de garantía', valor: f.prestamoAcciones.monto, liquido: true });
  const totalActivos = activos.reduce((t, l) => t + l.valor, 0);
  const totalDeudas = deudas.reduce((t, l) => t + l.valor, 0);
  const neto = totalActivos - totalDeudas;
  const liquido = activos.filter((l) => l.liquido).reduce((t, l) => t + l.valor, 0);
  const pasos = [
    ...activos.map((l) => `+ ${l.nombre}: ${formatoMoneda(l.valor, moneda)}`),
    ...deudas.map((l) => `− ${l.nombre}: ${formatoMoneda(l.valor, moneda)}`),
    `= ${formatoMoneda(neto, moneda)}`,
  ];
  if (f.pais !== 'US') pasos.push(`En dólares: US$ ${formatoNumero(neto / 100 / p.mundo.paises[f.pais].tipoDeCambio, 0)}`);
  return { activos, deudas, totalActivos, totalDeudas, neto, liquido, pasos };
}

/** Tu patrimonio neto: todo lo que tenés menos todo lo que debés (en tu moneda). */
export function patrimonioNeto(p: EstadoPartida): Centavos {
  return balancePersonal(p).neto;
}

/** En una quiebra personal se entrega todo lo que se puede vender: vuelve el valor entregado. */
export function entregarInversiones(p: EstadoPartida): Centavos {
  let total = 0;
  for (const x of p.fundador.inversiones ?? []) total += valorInversion(p, x);
  p.fundador.inversiones = [];
  return total;
}
