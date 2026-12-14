// Tu plata personal: separada de la de tus empresas. Pagás tu costo de vida, cobrás tu sueldo
// (si la empresa puede pagarlo) o un sueldo de empleo, y tus deudas personales generan intereses.

import { PAISES } from '../datos/paises';
import { TRASFONDOS } from '../datos/trasfondos';
import type { DatosTrasfondo, PuestoId } from '../datos/tipos';
import { centavosHoy, limitar, monedaDe } from './contexto';
import { entregarInversiones, tasaCuenta, valorInversion } from './patrimonio/inversiones';
import { entregarLujos, factorVivienda, valorLujo } from './patrimonio/lujos';
import { entregarStartups } from './patrimonio/startups';
import { centavos, formatoMoneda, formatoPorcentaje, redondear, type Centavos } from './nucleo/dinero';
import type { EstadoPartida, Fundador, MovimientosFundador, PaisId, Suceso } from './tipos';

/** Descuento de una venta apurada para pagar deudas (remate). */
const DESCUENTO_REMATE = 0.1;

/**
 * Vende de apuro inversiones y lujos (de los más fáciles de vender a los más difíciles) hasta juntar para pagar la
 * deuda. Solo si todo junto alcanza; si no, no vende nada (queda la quiebra). Devuelve lo que entró a la cuenta.
 */
function rematarParaPagar(p: EstadoPartida, deuda: Centavos): Centavos {
  const f = p.fundador;
  const orden = { plazoFijo: 0, bono: 1, oro: 2, inmueble: 3 } as Record<string, number>;
  const inversiones = [...(f.inversiones ?? [])].sort((a, b) => (orden[a.tipo] ?? 9) - (orden[b.tipo] ?? 9));
  const lujos = [...(f.lujos ?? [])];
  const neto = (v: Centavos) => redondear(v * (1 - DESCUENTO_REMATE));
  const total = Math.max(0, f.caja) + inversiones.reduce((t, x) => t + neto(valorInversion(p, x)), 0) + lujos.reduce((t, x) => t + neto(valorLujo(p, x)), 0);
  if (total < deuda) return 0;
  let entro = 0;
  for (const x of inversiones) {
    if (f.caja >= deuda) break;
    const v = neto(valorInversion(p, x));
    f.inversiones = (f.inversiones ?? []).filter((y) => y !== x);
    f.caja += v;
    f.mes.otros += v;
    entro += v;
  }
  for (const x of lujos) {
    if (f.caja >= deuda) break;
    const v = neto(valorLujo(p, x));
    f.lujos = (f.lujos ?? []).filter((y) => y !== x);
    f.caja += v;
    f.mes.otros += v;
    entro += v;
  }
  const pago = Math.min(f.caja, deuda);
  f.caja -= pago;
  f.deuda -= pago;
  f.mes.otros -= pago;
  return entro;
}

export function trasfondo(id: string): DatosTrasfondo {
  const t = TRASFONDOS.find((x) => x.id === id);
  if (!t) throw new Error(`Trasfondo desconocido: ${id}`);
  return t;
}

/** Dólares de referencia de un trasfondo, llevados a moneda local (con el nivel de precios del país). */
function usdAPais(usd: number, pais: PaisId): Centavos {
  const d = PAISES[pais];
  return centavos(usd * d.nivelPrecios.servicios * d.tipoDeCambio);
}

export function movimientosVacios(cajaInicial: Centavos): MovimientosFundador {
  return { sueldoNeto: 0, dividendosNetos: 0, costoDeVida: 0, intereses: 0, otros: 0, inversiones: 0, rentas: 0, prestamos: 0, lujos: 0, cajaInicial };
}

export function crearFundador(nombre: string, pais: PaisId, trasfondoId: string, edad?: number): Fundador {
  const t = trasfondo(trasfondoId);
  const d = PAISES[pais];
  const caja = usdAPais(t.ahorrosUSD, pais);
  return {
    nombre: nombre.trim() || 'Sin nombre',
    edadInicial: Math.round(limitar(edad ?? t.edad, 18, 70)),
    pais,
    trasfondo: t.id,
    habilidades: { ...t.habilidades },
    conocimiento: { ...t.conocimiento },
    contactos: { ...t.contactos },
    reputacion: t.reputacion,
    caja,
    deuda: usdAPais(t.deudaUSD, pais),
    costoDeVidaMensual: centavos(d.costoDeVida * t.estiloDeVida),
    amigosFamiliaDisponible: usdAPais(t.amigosFamiliaUSD, pais),
    relacionAmigos: 70,
    empresasFundadas: 0,
    quiebras: 0,
    ingresosAcumulados: 0,
    historial: [],
    mes: movimientosVacios(caja),
    mesAnterior: movimientosVacios(caja),
    trabajo: null,
    cartera: [],
    inversiones: [],
    prestamoAcciones: null,
  };
}

export function edadFundador(p: EstadoPartida): number {
  return p.fundador.edadInicial + Math.floor(p.semana / 52);
}

/** Tu costo de vida de siempre, en pesos (o dólares) de hoy. */
export function costoDeVidaPleno(p: EstadoPartida): Centavos {
  return centavosHoy(p, p.fundador.pais, p.fundador.costoDeVidaMensual);
}

/** Lo que gastás por mes para vivir hoy: tu costo de vida por tu nivel de vida actual. */
export function costoDeVidaHoy(p: EstadoPartida): Centavos {
  // Si vivís en una casa propia no pagás alquiler.
  return redondear(costoDeVidaPleno(p) * (p.fundador.nivelDeVida ?? 1) * factorVivienda(p));
}

/** El sueldo bruto que tu empresa tendría que pagarte para cubrir tu costo de vida de siempre. */
export function sueldoBrutoParaVivir(p: EstadoPartida, paisEmpresa: PaisId): Centavos {
  const imp = PAISES[paisEmpresa].impuestos.personal;
  return redondear(costoDeVidaPleno(p) / Math.max(0.2, 1 - imp));
}

/** Hasta cuántos meses de tu costo de vida te prestan tarjetas y bancos para vivir. */
const LIMITE_CREDITO_MESES = 24;

/** Tasa de tu deuda personal: la de tarjetas y préstamos; si pasaste el límite, la de un plan de pagos. */
export function tasaDeudaPersonal(p: EstadoPartida): number {
  const f = p.fundador;
  const d = PAISES[f.pais];
  const limite = costoDeVidaPleno(p) * LIMITE_CREDITO_MESES;
  if (f.deuda <= limite) return d.tasaPersonal;
  return Math.min(d.tasaPersonal, p.mundo.paises[f.pais].tasaBase + 0.02);
}

/** Vida austera (mudarte, cortar salidas, vender el auto): esta fracción del costo de vida típico del país. */
const NIVEL_MINIMO = 0.45;

/** El puesto que conseguirías si buscás trabajo, según lo que sabés hacer. */
export function trabajoPosible(p: EstadoPartida): { puesto: string; sueldoBase: Centavos } {
  const f = p.fundador;
  const d = PAISES[f.pais];
  const opciones: { puesto: PuestoId; nombre: string; nivel: number }[] = [
    { puesto: 'desarrollador', nombre: 'Desarrollo de software', nivel: f.habilidades.tecnica * 0.6 + f.conocimiento.software * 0.4 },
    { puesto: 'vendedorEmpresas', nombre: 'Ventas a empresas', nivel: f.habilidades.ventas },
    { puesto: 'tecnicoClima', nombre: 'Técnica en climatización', nivel: f.conocimiento.hogar },
    { puesto: 'cocinero', nombre: 'Cocina', nivel: f.conocimiento.gastronomia },
    { puesto: 'vendedorTienda', nombre: 'Atención en un comercio', nivel: (f.conocimiento.comercio ?? 0) * 0.7 + f.habilidades.ventas * 0.3 },
    { puesto: 'administrativo', nombre: 'Administración', nivel: (f.habilidades.gestion + f.habilidades.finanzas) / 2 },
  ];
  // El mejor sueldo que te pagarían: el de mercado ajustado por lo que sabés. Para un puesto
  // especializado tenés que saber hacerlo (nivel 50 o más); de administración consigue cualquiera.
  let mejor = { puesto: 'Administración', sueldoBase: 0 };
  for (const o of opciones) {
    if (o.puesto !== 'administrativo' && o.nivel < 50) continue;
    const sueldo = centavos(d.sueldos[o.puesto] * Math.max(0.6, 0.3 + o.nivel / 100));
    if (sueldo > mejor.sueldoBase) mejor = { puesto: o.nombre, sueldoBase: sueldo };
  }
  return mejor;
}

/** Cierre de mes personal: sueldo de empleo, costo de vida, intereses y pago de deudas. `patrimonio` calcula tu patrimonio neto al cerrar. */
export function cierreMesFundador(p: EstadoPartida, patrimonio: () => Centavos): Suceso[] {
  const f = p.fundador;
  const d = PAISES[f.pais];
  const moneda = monedaDe(f.pais);
  const sucesos: Suceso[] = [];

  // Sueldo de empleo (si tenés trabajo).
  if (f.trabajo) {
    const bruto = centavosHoy(p, f.pais, f.trabajo.sueldoBase);
    const neto = redondear(bruto * (1 - d.impuestos.personal) * (d.aguinaldo ? 13 / 12 : 1));
    f.caja += neto;
    f.mes.sueldoNeto += neto;
    f.ingresosAcumulados += neto;
  }

  // Costo de vida.
  const pleno = costoDeVidaPleno(p);
  const limite = pleno * LIMITE_CREDITO_MESES;
  const costo = costoDeVidaHoy(p);
  const pagado = Math.min(Math.max(0, f.caja), costo);
  f.caja -= pagado;
  f.mes.costoDeVida += pagado;
  if (costo > pagado) {
    // Lo que falta se cubre con tarjeta y préstamos personales (caros), hasta un límite.
    const falta = costo - pagado;
    const tomado = Math.max(0, Math.min(falta, limite - f.deuda));
    f.deuda += tomado;
    if (tomado === falta) {
      if (f.deuda > costo * 3) {
        sucesos.push({
          tipo: 'alerta',
          titulo: 'Te estás endeudando para vivir',
          texto: `No te alcanza para tu costo de vida (${formatoMoneda(costo, moneda)} por mes). Tu deuda personal ya es de ${formatoMoneda(f.deuda, moneda)} y paga ${Math.round(d.tasaPersonal * 100)}% anual. Pensá en cobrar un sueldo de tu empresa o en buscar un trabajo.`,
          frena: false,
        });
      }
    } else {
      // Sin más crédito: lo básico te lo cubren familia y amigos, y la relación se resiente.
      f.relacionAmigos = limitar(f.relacionAmigos - 2, 0, 100);
      if (tomado > 0) {
        sucesos.push({
          tipo: 'alerta',
          titulo: 'Te cortaron el crédito',
          texto: `Tu deuda personal llegó a ${formatoMoneda(f.deuda, moneda)}, el máximo que te prestan (${LIMITE_CREDITO_MESES} meses de tu costo de vida). Negociaste un plan de pagos: la deuda pasa a pagar una tasa cercana a la de referencia. Para vivir dependés de la ayuda de familia y amigos, y eso desgasta la relación. Conseguí un ingreso: un sueldo de tu empresa o un trabajo.`,
          frena: false,
        });
      }
    }
  }

  // Nivel de vida: si las deudas te superan, ajustás gastos (de a poco); si te sobra, volvés a tu nivel.
  const nivel = f.nivelDeVida ?? 1;
  if (f.deuda > pleno * 2) {
    const sueldoNeto = f.trabajo ? redondear(centavosHoy(p, f.pais, f.trabajo.sueldoBase) * (1 - d.impuestos.personal) * (d.aguinaldo ? 13 / 12 : 1)) : 0;
    // Bajás hasta una vida austera para ese país (no importa cuál era tu estilo de vida).
    const austera = centavosHoy(p, f.pais, d.costoDeVida) * NIVEL_MINIMO;
    const sinTrabajo = Math.min(1, austera / Math.max(1, pleno));
    // Con trabajo, hasta vivir con el 65% de lo que cobrás (lo demás va a pagar deudas), sin bajar de lo indispensable.
    const objetivo = f.trabajo ? Math.min(sinTrabajo, Math.max(sueldoNeto * 0.65, austera * 0.8) / Math.max(1, pleno)) : sinTrabajo;
    if (nivel > objetivo + 1e-9) {
      f.nivelDeVida = Math.max(objetivo, nivel - 0.05);
      if (nivel >= 0.999) {
        sucesos.push({
          tipo: 'alerta',
          titulo: 'Ajustás tu nivel de vida',
          texto: 'Las deudas personales te superan: empezás a recortar gastos (mudanza, menos salidas, sin auto). Tu costo de vida va a bajar de a poco hasta que puedas pagar lo que debés.',
          frena: false,
        });
      }
    }
  } else if (nivel < 1 && f.deuda === 0 && f.caja > pleno * 6) {
    f.nivelDeVida = Math.min(1, nivel + 0.02);
  }

  // Intereses: la deuda personal cuesta caro; los ahorros rinden algo (plazo fijo o bonos cortos).
  if (f.deuda > 0) {
    const interes = redondear((f.deuda * tasaDeudaPersonal(p)) / 12);
    f.deuda += interes;
  }
  if (f.caja > 0) {
    // La plata quieta en la cuenta rinde algo (fondo de liquidez o cuenta remunerada), ya con impuestos.
    const rendimiento = redondear((f.caja * tasaCuenta(p)) / 12);
    f.caja += rendimiento;
    f.mes.intereses -= rendimiento;
  }
  // Quiebra personal: si la deuda ya no se puede pagar ni con diez años del mejor sueldo que conseguirías,
  // la ley te deja pedir tu propia quiebra: entregás lo que tenés, la deuda se cancela y por unos años
  // ningún banco te presta con tu firma (Argentina: concurso o quiebra de persona; EE. UU.: el "Chapter 7").
  if (f.deuda > limite) {
    const netoAnual = centavosHoy(p, f.pais, trabajoPosible(p).sueldoBase) * (1 - d.impuestos.personal) * 12;
    // Antes de la quiebra: si lo que tenés alcanza, los acreedores cobran rematando tus inversiones y lujos.
    const debia = f.deuda;
    const remate = f.deuda > netoAnual * 10 ? rematarParaPagar(p, f.deuda) : 0;
    if (remate > 0) {
      sucesos.push({
        tipo: 'alerta',
        titulo: 'Remataron parte de tus bienes para pagar tus deudas',
        texto: `Debías ${formatoMoneda(debia, moneda)}. Como lo que tenías alcanzaba, los acreedores cobraron vendiendo inversiones y lujos tuyos de apuro (${formatoPorcentaje(DESCUENTO_REMATE, 0)} menos de lo que valían): entraron ${formatoMoneda(remate, moneda)}.`,
        frena: true,
      });
    }
    if (f.deuda > netoAnual * 10 && f.caja < f.deuda) {
      const enCuenta = Math.max(0, f.caja);
      const cancelada = f.deuda;
      f.caja -= enCuenta;
      // También se entregan plazos fijos, bonos, oro e inmuebles (se venden para pagarles a los acreedores).
      const entregado = enCuenta + entregarInversiones(p) + entregarLujos(p) + entregarStartups(p);
      f.mes.otros -= enCuenta;
      f.deuda = 0;
      f.quiebraPersonal = p.semana;
      f.relacionAmigos = limitar(f.relacionAmigos - 10, 0, 100);
      sucesos.push({
        tipo: 'alerta',
        titulo: 'Pediste tu quiebra personal',
        texto: `Debías ${formatoMoneda(cancelada, moneda)}, más de lo que podrías pagar en diez años de trabajo. Pediste tu propia quiebra: entregaste lo que tenías (${formatoMoneda(entregado, moneda)}) y la deuda se canceló. Durante cinco años los bancos no te van a prestar con tu garantía, y los que te conocen lo saben.`,
        frena: true,
      });
    }
  }

  // Si sobra plata, se paga la deuda (dejando tres meses de colchón).
  if (f.deuda > 0) {
    const disponible = Math.max(0, f.caja - costo * 3);
    const pago = Math.min(disponible, f.deuda);
    if (pago > 0) {
      f.caja -= pago;
      f.deuda -= pago;
      f.mes.otros -= pago; // pago de deuda personal
    }
  }

  f.historial.push({ semana: p.semana, patrimonio: patrimonio(), caja: f.caja });
  if (f.historial.length > 720) f.historial.splice(0, f.historial.length - 720);
  f.mesAnterior = f.mes;
  f.mes = movimientosVacios(f.caja);
  return sucesos;
}
