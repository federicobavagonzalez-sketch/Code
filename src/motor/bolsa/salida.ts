// Salir a bolsa: requisitos, preparación (auditoría, director de finanzas, directores independientes, controles),
// prospecto ante el organismo de control, gira con inversores, precio, primer día y bloqueo. También el listado
// directo (sin bancos ni plata nueva) y la fusión con una SPAC (una empresa vacía que ya cotiza).
// Una vez que cotiza, la empresa aparece en la bolsa del juego con sus números de verdad.

import { BANCOS_COLOCADORES, SALIDA_BOLSA, SPACS } from '../../datos/salidaBolsa';
import { MERCADOS_BOLSA } from '../../datos/bolsa';
import { PAISES } from '../../datos/paises';
import type { DatosBancoColocador, DatosSalidaBolsa, DatosSpac, PaisId } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, deUSD, limitar, monedaDe, nombrePersona, nuevoId } from '../contexto';
import { totalAcciones } from '../empresa/accionistas';
import { deudaBancaria } from '../empresa/finanzas';
import { calcularRonda, aplicarRonda, claseDe, ORDINARIAS, registrarGastosRonda } from '../financiamiento/capital';
import { metricasInversor } from '../financiamiento/rondas';
import { normal } from '../nucleo/azar';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Cotizacion, Empresa, GuiaBolsa, EmpresaPublica, EstadoPartida, ProcesoSalida, Suceso, TareasSalida, TipoSalida } from '../tipos';
import { agregarPunto, sector, sectorDeRubro, valorFondo } from './mercado';

type Resultado = { ok: boolean; mensaje: string; pasos?: string[]; sucesos?: Suceso[] };

export const NOMBRE_TIPO_SALIDA: Record<TipoSalida, string> = {
  ipo: 'Salida a bolsa con bancos',
  directo: 'Listado directo',
  spac: 'Fusión con una SPAC',
};

/** Semanas de la gira con inversores y plazo para fijar el precio después. */
const SEMANAS_ROADSHOW = 2;
const SEMANAS_PARA_PRECIO = 3;
/** Semanas desde que se firma con la SPAC hasta la votación de sus accionistas. */
const SEMANAS_FUSION = 16;
/** Precio por acción de una SPAC (10 dólares, como en la realidad). */
const PRECIO_SPAC_USD = 10;

export function datosSalida(pais: PaisId): DatosSalidaBolsa {
  return SALIDA_BOLSA[pais];
}

export function bancosPara(pais: PaisId): DatosBancoColocador[] {
  return BANCOS_COLOCADORES.filter((b) => b.paises.includes(pais));
}

export function spacsPara(e: Empresa): DatosSpac[] {
  const s = sectorDeRubro(e.rubro);
  return SPACS.filter((x) => x.sectores.length === 0 || x.sectores.includes(s));
}

/** Pasa un monto de la moneda de la empresa a la de la bolsa (y al revés con `inverso`). */
export function aBolsa(p: EstadoPartida, e: Empresa, pais: PaisId, monto: number, inverso = false): number {
  const te = p.mundo.paises[e.pais].tipoDeCambio;
  const tb = p.mundo.paises[pais].tipoDeCambio;
  return inverso ? (monto * te) / tb : (monto * tb) / te;
}

// ---------------- Números de la empresa vistos desde la bolsa ----------------

export interface NumerosBolsa {
  ventas: Centavos; // moneda de la empresa, último año
  ventasUSD: number;
  margen: number; // ganancia neta / ventas, último año
  crecimiento: number;
  deuda: Centavos;
  caja: Centavos;
  madurez: number;
  pipelineUSD: number;
}

export function numerosBolsa(p: EstadoPartida, e: Empresa): NumerosBolsa {
  if (e.estado === 'sinVos' && e.externa) {
    const x = e.externa;
    return { ventas: x.ventasAnuales, ventasUSD: aUSD(p, e.pais, x.ventasAnuales), margen: x.margen, crecimiento: x.crecimiento, deuda: 0, caja: x.caja, madurez: 0, pipelineUSD: x.biotec ? aUSD(p, e.pais, x.biotec.pipeline) : 0 };
  }
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const anualizar = ult.length > 0 ? 12 / ult.length : 0;
  const ventas = redondear(er.ventas * anualizar);
  const m = metricasInversor(p, e);
  return {
    ventas,
    ventasUSD: aUSD(p, e.pais, ventas),
    margen: er.ventas > 0 ? limitar(er.resultadoNeto / er.ventas, -2, 0.6) : 0,
    crecimiento: limitar(m.crecimientoConocido ? m.crecimiento : 0, -0.5, 1.5),
    deuda: deudaBancaria(e),
    caja: Math.max(0, e.libro.saldos.caja),
    madurez: m.madurez,
    pipelineUSD: m.pipelineUSD,
  };
}

/** Lo que valdría la empresa en esa bolsa (moneda de la bolsa), con los mismos múltiplos que las que ya cotizan. */
export function valorEnBolsa(p: EstadoPartida, e: Empresa, pais: PaisId): { valor: Centavos; pasos: string[] } {
  const n = numerosBolsa(p, e);
  const v = valorFondo(p.mundo, {
    pais,
    sector: sectorDeRubro(e.rubro),
    ventas: redondear(aBolsa(p, e, pais, n.ventas)),
    margen: n.margen,
    crecimiento: n.crecimiento,
    deuda: redondear(aBolsa(p, e, pais, n.deuda)),
    acciones: Math.max(1, totalAcciones(e)),
    cajaNeta: redondear(aBolsa(p, e, pais, n.caja)),
  });
  let valor = v.valor;
  const pasos = [...v.pasos];
  const mb = PAISES[pais].moneda;
  if (e.familia === 'biotec' && n.pipelineUSD > 0) {
    const pipe = redondear(n.pipelineUSD * 0.8 * 100 * p.mundo.paises[pais].tipoDeCambio * (pais === 'US' ? 1 : p.mundo.paises.US.indicePrecios));
    if (pipe > valor) {
      valor = pipe;
      pasos.push(`En una biotecnológica pesa lo que valen sus candidatos (según sus chances): ${formatoMoneda(pipe, mb)}.`);
    }
  }
  if (e.pais !== pais && e.pais === 'AR') {
    valor = redondear(valor * 0.8);
    pasos.push('Opera en la Argentina: aunque cotice en Nueva York, los inversores descuentan el riesgo del país (× 0,8).');
  }
  return { valor, pasos };
}

// ---------------- Requisitos ----------------

export interface Requisito {
  texto: string;
  ok: boolean;
  /** Llega a la mitad: alcanza para empezar a prepararse. */
  cerca: boolean;
}

export function requisitos(p: EstadoPartida, e: Empresa, pais: PaisId, tipo: TipoSalida): { lista: Requisito[]; cumple: boolean; puedePreparar: boolean } {
  const D = datosSalida(pais);
  const n = numerosBolsa(p, e);
  const valorUSD = valorEnBolsa(p, e, pais).valor / 100 / p.mundo.paises[pais].tipoDeCambio;
  const lista: Requisito[] = [];
  const esSpac = tipo === 'spac';
  const ventasMin = tipo === 'directo' ? D.directoVentasMinUSD : esSpac ? D.ventasMinUSD / 4 : D.ventasMinUSD;
  const valorMin = esSpac ? D.valorMinUSD / 2 : D.valorMinUSD;
  const viaBiotec = e.familia === 'biotec' && n.madurez >= D.biotec.madurez && n.pipelineUSD >= D.biotec.pipelineUSD;
  if (e.familia === 'biotec' && tipo !== 'directo') {
    lista.push({
      texto: `Vender al menos US$ ${formatoNumero(ventasMin / 1e6, 0)} millones por año (tenés US$ ${formatoNumero(n.ventasUSD / 1e6, 1)} millones), o tener un candidato en etapa avanzada con un pipeline de US$ ${formatoNumero(D.biotec.pipelineUSD / 1e6, 0)} millones o más (el tuyo: US$ ${formatoNumero(n.pipelineUSD / 1e6, 0)} millones)`,
      ok: n.ventasUSD >= ventasMin || viaBiotec,
      cerca: n.ventasUSD >= ventasMin / 2 || (n.pipelineUSD >= D.biotec.pipelineUSD / 2 && n.madurez >= D.biotec.madurez * 0.5),
    });
  } else {
    lista.push({ texto: `Vender al menos US$ ${formatoNumero(ventasMin / 1e6, 0)} millones por año (tenés US$ ${formatoNumero(n.ventasUSD / 1e6, 1)} millones)`, ok: n.ventasUSD >= ventasMin, cerca: n.ventasUSD >= ventasMin / 2 });
  }
  lista.push({ texto: `Que la empresa valga al menos US$ ${formatoNumero(valorMin / 1e6, 0)} millones (los bancos la estiman en US$ ${formatoNumero(valorUSD / 1e6, 0)} millones)`, ok: valorUSD >= valorMin, cerca: valorUSD >= valorMin / 2 });
  lista.push({ texto: 'Que no esté en mora con nadie', ok: e.mora.vencido <= 0, cerca: true });
  lista.push({ texto: 'Al menos dos años de historia (balances para auditar)', ok: e.historial.length >= 24, cerca: e.historial.length >= 12 });
  const cumple = lista.every((x) => x.ok);
  return { lista, cumple, puedePreparar: lista.every((x) => x.cerca) };
}

/** Qué tareas hacen falta en cada camino (la SPAC pide menos al principio). */
function tareasDe(tipo: TipoSalida): (keyof TareasSalida)[] {
  return tipo === 'spac' ? ['auditoria', 'finanzas'] : ['auditoria', 'finanzas', 'independientes', 'controles'];
}

export const NOMBRE_TAREA: Record<keyof TareasSalida, string> = {
  auditoria: 'Balances auditados de los últimos dos años',
  finanzas: 'Director de finanzas con experiencia en empresas que cotizan',
  independientes: 'Directores independientes y comité de auditoría',
  controles: 'Controles internos (que los números no se puedan tocar a mano)',
};

export function independientesActuales(e: Empresa): number {
  return e.financiamiento.directorio.directores.filter((d) => d.rol === 'independiente').length;
}

/** Lo que cuesta por mes lo que pide la bolsa: director de finanzas, directores independientes y, si cotiza, ser pública. */
export function costoMensualBolsa(p: EstadoPartida, e: Empresa): { monto: Centavos; pasos: string[] } {
  const fin = e.financiamiento;
  const pais = fin.cotizacion?.pais ?? fin.salida?.pais;
  if (!pais) return { monto: 0, pasos: [] };
  const D = datosSalida(pais);
  const t = fin.salida?.tareas;
  const pasos: string[] = [];
  let usd = 0;
  const conFinanzas = !!fin.cotizacion || (t?.finanzas != null && p.semana >= t.finanzas - D.finanzas.semanas);
  if (conFinanzas) {
    usd += D.finanzas.sueldoAnualUSD / 12;
    pasos.push(`Director de finanzas: US$ ${formatoNumero(D.finanzas.sueldoAnualUSD / 12, 0)} por mes.`);
  }
  const indep = Math.min(independientesActuales(e), D.independientes.cantidad);
  if (indep > 0) {
    usd += (indep * D.independientes.costoAnualUSD) / 12;
    pasos.push(`${indep} directores independientes: US$ ${formatoNumero((indep * D.independientes.costoAnualUSD) / 12, 0)} por mes.`);
  }
  if (fin.cotizacion) {
    usd += D.costoAnualUSD / 12;
    pasos.push(`Ser una empresa que cotiza (auditoría anual, bolsa, relación con inversores, seguros de directores): US$ ${formatoNumero(D.costoAnualUSD / 12, 0)} por mes.`);
  }
  return { monto: deUSD(p, e.pais, usd), pasos };
}

/** A fin de mes: se paga lo que pide la bolsa (director de finanzas, independientes, costos de cotizar). */
export function costosBolsaMes(p: EstadoPartida, e: Empresa): void {
  const c = costoMensualBolsa(p, e);
  if (c.monto > 0) registrarGastosRonda(p, e, c.monto, e.financiamiento.cotizacion ? 'Costos de cotizar en la bolsa' : 'Preparación para la bolsa: director de finanzas e independientes');
  if (e.financiamiento.salida) e.financiamiento.salida.gastos += c.monto;
}

// ---------------- Acciones del jugador ----------------

export function iniciarSalida(p: EstadoPartida, e: Empresa, tipo: TipoSalida, pais: PaisId): Resultado {
  const fin = e.financiamiento;
  if (e.estado !== 'operando') return { ok: false, mensaje: 'La empresa tiene que estar operando.' };
  if (fin.cotizacion) return { ok: false, mensaje: 'La empresa ya cotiza en la bolsa.' };
  if (fin.salida) return { ok: false, mensaje: 'Ya estás preparando la salida a bolsa.' };
  if (fin.proceso) return { ok: false, mensaje: 'Terminá o cancelá la ronda que estás levantando antes de prepararte para la bolsa.' };
  const D = datosSalida(pais);
  if (!D) return { ok: false, mensaje: 'Esa bolsa no existe.' };
  if (tipo === 'directo' && !D.listadoDirecto) return { ok: false, mensaje: `En la ${MERCADOS_BOLSA[pais].nombre} no existe el listado directo.` };
  if (tipo === 'spac' && !D.spac) return { ok: false, mensaje: `En la ${MERCADOS_BOLSA[pais].nombre} no hay SPAC.` };
  const r = requisitos(p, e, pais, tipo);
  if (!r.puedePreparar) return { ok: false, mensaje: 'Todavía estás lejos de los requisitos: prepararse ahora sería gastar plata de más. Crecé hasta estar cerca (la mitad de cada uno).' };
  const tareas: TareasSalida = { auditoria: null, finanzas: null, independientes: null, controles: null };
  for (const k of tareasDe(tipo)) {
    const sem = k === 'independientes' ? (independientesActuales(e) >= D.independientes.cantidad ? 0 : D.independientes.semanas) : D[k].semanas;
    tareas[k] = p.semana + sem;
  }
  // La auditoría y los controles se pagan al empezar; el director de finanzas y los independientes, por mes.
  const usd = D.auditoria.costoUSD + (tareas.controles != null ? D.controles.costoUSD : 0);
  const gasto = deUSD(p, e.pais, usd);
  if (e.libro.saldos.caja < gasto) return { ok: false, mensaje: `Prepararse cuesta ${formatoMoneda(gasto, monedaDe(e.pais))} de entrada (auditoría${tareas.controles != null ? ' y controles internos' : ''}) y la empresa no tiene esa plata.` };
  registrarGastosRonda(p, e, gasto, `Preparación para la bolsa: auditoría${tareas.controles != null ? ' y controles internos' : ''}`);
  fin.salida = {
    tipo,
    pais,
    etapa: 'preparacion',
    inicio: p.semana,
    tareas,
    bancoId: null,
    spacId: null,
    fraccionNueva: 0.15,
    fraccionFundador: 0,
    valorEstimado: null,
    rango: null,
    interes: null,
    finEtapa: Math.max(...Object.values(tareas).filter((x): x is number => x != null)),
    gastos: gasto,
    fracasos: 0,
  };
  const meses = Math.round(((fin.salida.finEtapa ?? p.semana) - p.semana) / 4.33);
  return { ok: true, mensaje: `Empezaste a preparar la empresa para la ${MERCADOS_BOLSA[pais].nombre}: unos ${meses} meses de trabajo. Pagaste ${formatoMoneda(gasto, monedaDe(e.pais))} de auditoría${tareas.controles != null ? ' y controles' : ''}; el director de finanzas y los independientes se pagan por mes.` };
}

export function cancelarSalida(_p: EstadoPartida, e: Empresa): Resultado {
  const s = e.financiamiento.salida;
  if (!s) return { ok: false, mensaje: 'No hay una salida a bolsa en preparación.' };
  if (s.etapa === 'fusion') return { ok: false, mensaje: 'Ya firmaste con la SPAC: la fusión sigue hasta la votación.' };
  e.financiamiento.salida = null;
  return { ok: true, mensaje: `Cancelaste la salida a bolsa. Lo gastado (${formatoMoneda(s.gastos, monedaDe(e.pais))}) no se recupera; los directores independientes que sumaste se quedan.` };
}

/** Presentar el prospecto: elegís bancos y cuánto vendés (o la SPAC). Pagás abogados y tasas. */
export function presentarProspecto(p: EstadoPartida, e: Empresa, prm: { bancoId?: string; fraccionNueva?: number; fraccionFundador?: number; spacId?: string; votoMultiple?: boolean }): Resultado {
  const s = e.financiamiento.salida;
  if (!s) return { ok: false, mensaje: 'Primero hay que prepararse.' };
  if (s.etapa !== 'lista') return { ok: false, mensaje: s.etapa === 'preparacion' ? 'Todavía no terminaste de prepararte.' : 'El prospecto ya está presentado.' };
  const r = requisitos(p, e, s.pais, s.tipo);
  if (!r.cumple) return { ok: false, mensaje: `Todavía no cumplís lo que pide la bolsa: ${r.lista.filter((x) => !x.ok).map((x) => x.texto.split(' (')[0].toLowerCase()).join('; ')}.` };
  const D = datosSalida(s.pais);
  const moneda = monedaDe(e.pais);
  if (s.tipo === 'ipo') {
    const banco = BANCOS_COLOCADORES.find((b) => b.id === prm.bancoId && b.paises.includes(s.pais));
    if (!banco) return { ok: false, mensaje: 'Elegí los bancos que van a colocar las acciones.' };
    const fn = Number(prm.fraccionNueva);
    const ff = Number(prm.fraccionFundador ?? 0);
    if (!(fn >= 0.05 && fn <= 0.4)) return { ok: false, mensaje: 'Las acciones nuevas tienen que ser entre el 5% y el 40% de la empresa.' };
    if (!(ff >= 0 && ff <= 0.15)) return { ok: false, mensaje: 'Podés vender hasta el 15% de la empresa en acciones tuyas.' };
    const fundador = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
    const parte = fundador ? fundador.acciones / totalAcciones(e) : 0;
    if (ff > parte * 0.5) return { ok: false, mensaje: `Podés vender a lo sumo la mitad de lo tuyo (${formatoPorcentaje(parte * 0.5, 1)} de la empresa).` };
    const valorUSD = (valorEnBolsa(p, e, s.pais).valor / 100 / p.mundo.paises[s.pais].tipoDeCambio) * (fn + ff);
    if (valorUSD < banco.minimoUSD) return { ok: false, mensaje: `${banco.nombre} no se ocupa de colocaciones de menos de US$ ${formatoNumero(banco.minimoUSD / 1e6, 0)} millones (la tuya sería de unos US$ ${formatoNumero(valorUSD / 1e6, 0)} millones).` };
    s.bancoId = banco.id;
    s.fraccionNueva = fn;
    s.fraccionFundador = ff;
  } else if (s.tipo === 'spac') {
    const spac = spacsPara(e).find((x) => x.id === prm.spacId);
    if (!spac) return { ok: false, mensaje: 'Elegí con qué SPAC fusionarte.' };
    s.spacId = spac.id;
  }
  s.votoMultiple = !!prm.votoMultiple && D.votosMultiples > 1;
  const legalesUSD = s.tipo === 'directo' ? D.directoCostoUSD : s.tipo === 'spac' ? D.legalesUSD * 1.5 : D.legalesUSD;
  const gasto = deUSD(p, e.pais, legalesUSD);
  if (e.libro.saldos.caja < gasto) return { ok: false, mensaje: `Los abogados, el prospecto y las tasas cuestan ${formatoMoneda(gasto, moneda)} y la empresa no tiene esa plata.` };
  registrarGastosRonda(p, e, gasto, s.tipo === 'spac' ? 'Fusión con la SPAC: abogados, auditoría y asesores' : 'Prospecto para la bolsa: abogados, tasas e imprenta');
  s.gastos += gasto;
  if (s.tipo === 'spac') {
    const spac = SPACS.find((x) => x.id === s.spacId)!;
    const valor = valorEnBolsa(p, e, s.pais).valor;
    // Las SPAC suelen pagar más que el mercado (para cerrar el trato): el patrocinador cobra igual.
    s.valuacionSpac = redondear(valor * limitar(1.05 + 0.15 * p.mundo.paises.US.humorInversor, 1, 1.35));
    s.etapa = 'fusion';
    s.finEtapa = p.semana + SEMANAS_FUSION;
    return { ok: true, mensaje: `Firmaste la fusión con ${spac.nombre}: te valúan en ${formatoMoneda(s.valuacionSpac, PAISES[s.pais].moneda)}. En unas ${SEMANAS_FUSION} semanas votan sus accionistas: los que no quieran quedarse pueden pedir su plata de vuelta.` };
  }
  s.etapa = 'regulador';
  s.finEtapa = p.semana + D.semanasRegulador;
  return { ok: true, mensaje: `Presentaste el prospecto. El organismo que controla la bolsa tarda unas ${D.semanasRegulador} semanas en revisarlo. Pagaste ${formatoMoneda(gasto, moneda)}.` };
}

/** Cuántas veces piden lo ofrecido a un precio dado (la demanda baja si el precio sube). */
export function cobertura(s: ProcesoSalida, precio: number): number {
  if (!s.rango || !s.interes) return 0;
  const medio = (s.rango[0] + s.rango[1]) / 2;
  return s.interes * Math.pow(medio / Math.max(1e-9, precio), 3);
}

/** Fija el precio de la salida y sale a cotizar. */
export function fijarPrecio(p: EstadoPartida, e: Empresa, precio: number): Resultado {
  const s = e.financiamiento.salida;
  if (!s || s.etapa !== 'precio' || !s.rango) return { ok: false, mensaje: 'No hay una salida esperando precio.' };
  if (!(precio > 0)) return { ok: false, mensaje: 'Elegí un precio.' };
  if (precio < s.rango[0] * 0.6 || precio > s.rango[1] * 1.5) return { ok: false, mensaje: 'Ese precio está demasiado lejos del rango: los bancos no lo aceptan.' };
  const c = cobertura(s, precio);
  if (c < 1) return { ok: false, mensaje: `A ese precio los inversores piden ${formatoNumero(c, 2)} veces lo que vendés: no alcanza. Bajá el precio o posterga la salida.` };
  return ejecutarSalida(p, e, precio);
}

export function posponerSalida(_p: EstadoPartida, e: Empresa): Resultado {
  const s = e.financiamiento.salida;
  if (!s || (s.etapa !== 'precio' && s.etapa !== 'roadshow' && s.etapa !== 'regulador')) return { ok: false, mensaje: 'No hay una salida en curso para posponer.' };
  volverALista(s);
  return { ok: true, mensaje: 'Pospusiste la salida. Seguís preparada: cuando quieras, presentás un prospecto nuevo (se vuelven a pagar abogados y tasas). Los inversores se acuerdan de las salidas que no se hicieron.' };
}

function volverALista(s: ProcesoSalida): void {
  s.etapa = 'lista';
  s.fracasos += 1;
  s.rango = null;
  s.interes = null;
  s.valorEstimado = null;
  s.finEtapa = null;
}

// ---------------- Semana ----------------

export function semanaSalida(p: EstadoPartida, e: Empresa): Suceso[] {
  const s = e.financiamiento.salida;
  if (!s || e.estado !== 'operando') return [];
  const sucesos: Suceso[] = [];
  const D = datosSalida(s.pais);
  const mb = PAISES[s.pais].moneda;
  if (s.etapa === 'preparacion') {
    if (s.tareas.independientes != null && p.semana >= s.tareas.independientes) sumarIndependientes(p, e, D.independientes.cantidad);
    const pendientes = Object.values(s.tareas).filter((x): x is number => x != null && p.semana < x);
    if (pendientes.length === 0) {
      s.etapa = 'lista';
      s.finEtapa = null;
      const r = requisitos(p, e, s.pais, s.tipo);
      sucesos.push({
        tipo: 'empresa',
        titulo: `${e.nombre} está lista para la bolsa`,
        texto: r.cumple
          ? `Balances auditados, director de finanzas${s.tipo !== 'spac' ? ', directores independientes y controles' : ''}: todo en orden. Ahora presentás el prospecto${s.tipo === 'ipo' ? ' y elegís los bancos' : s.tipo === 'spac' ? ' y elegís la SPAC' : ''} (en Inversores y socios).`
          : 'La preparación terminó, pero todavía no cumplís todos los requisitos de la bolsa. Cuando los cumplas, presentás el prospecto.',
        frena: true,
      });
    }
    return sucesos;
  }
  if (s.finEtapa == null || p.semana < s.finEtapa) return sucesos;
  if (s.etapa === 'regulador') {
    const { valor } = valorEnBolsa(p, e, s.pais);
    s.valorEstimado = valor;
    if (s.tipo === 'directo') return [...sucesos, ...ejecutarSalida(p, e, 0).sucesos!];
    // Rango de precio: valor antes de la plata nueva por acción, con el descuento de costumbre para que el primer día suba.
    const porAccion = valor / Math.max(1, totalAcciones(e));
    s.rango = [porAccion * D.descuentoRango * 0.93, porAccion * D.descuentoRango * 1.07];
    s.etapa = 'roadshow';
    s.finEtapa = p.semana + SEMANAS_ROADSHOW;
    sucesos.push({
      tipo: 'empresa',
      titulo: 'Aprobaron tu prospecto: empieza la gira con inversores',
      texto: `Los bancos estiman que ${e.nombre} vale ${formatoMonedaCorto(valor, mb)} y proponen un rango de ${formatoMoneda(redondear(s.rango[0]), mb, true)} a ${formatoMoneda(redondear(s.rango[1]), mb, true)} por acción. Durante ${SEMANAS_ROADSHOW} semanas presentás la empresa a fondos de todo el país y se anotan pedidos.`,
      frena: false,
    });
    return sucesos;
  }
  if (s.etapa === 'roadshow') {
    const i = interesInversores(p, e, s);
    s.interes = i.valor;
    s.etapa = 'precio';
    s.finEtapa = p.semana + SEMANAS_PARA_PRECIO;
    const c = cobertura(s, s.rango![1]);
    sucesos.push({
      tipo: 'empresa',
      titulo: c >= 3 ? 'La gira fue un éxito: piden muchas más acciones de las que hay' : c >= 1 ? 'Terminó la gira: hay pedidos para cubrir la oferta' : 'La gira fue floja: no alcanzan los pedidos',
      texto: `Al medio del rango, los inversores piden ${formatoNumero(s.interes, 1)} veces lo que vendés. Ahora fijás el precio: más alto, más plata pero menos demanda y un primer día más flojo. Tenés ${SEMANAS_PARA_PRECIO} semanas.`,
      frena: true,
      pasos: i.pasos,
    });
    return sucesos;
  }
  if (s.etapa === 'precio') {
    volverALista(s);
    sucesos.push({ tipo: 'alerta', titulo: 'Se cerró la ventana para salir a bolsa', texto: 'Pasó el plazo sin fijar el precio: los pedidos de los inversores vencieron. Seguís preparada, pero para intentarlo de nuevo hay que presentar otro prospecto.', frena: false });
    return sucesos;
  }
  if (s.etapa === 'fusion') return [...sucesos, ...ejecutarSalida(p, e, 0).sucesos!];
  return sucesos;
}

function sumarIndependientes(p: EstadoPartida, e: Empresa, cantidad: number): void {
  const dir = e.financiamiento.directorio;
  while (independientesActuales(e) < cantidad) {
    dir.directores.push({ id: nuevoId(p, 'dir'), nombre: nombrePersona(p.azar.bolsa, e.pais), rol: 'independiente', desde: p.semana });
  }
}

/** Cuántas veces piden los inversores lo que se ofrece (al medio del rango), con su porqué. */
export function interesInversores(p: EstadoPartida, e: Empresa, s: ProcesoSalida): { valor: number; pasos: string[] } {
  const n = numerosBolsa(p, e);
  const S = sector(sectorDeRubro(e.rubro));
  const banco = BANCOS_COLOCADORES.find((b) => b.id === s.bancoId);
  const ep = p.mundo.paises[s.pais];
  const pasos: string[] = [];
  let calidad = 1.3 + 2.5 * (n.crecimiento - S.crecimiento) + 3 * limitar(n.margen, -0.3, 0.3) + 0.35 * Math.log10(Math.max(0.1, n.ventasUSD / 50e6));
  if (e.familia === 'biotec' && n.pipelineUSD > 0) calidad = Math.max(calidad, 1 + 0.4 * Math.log10(n.pipelineUSD / 100e6));
  calidad = limitar(calidad, 0.3, 4);
  pasos.push(`Lo que ven en la empresa (crece ${formatoPorcentaje(n.crecimiento, 0)} por año, ${n.margen >= 0 ? 'gana' : 'pierde'} ${formatoPorcentaje(Math.abs(n.margen), 0)} de lo que vende, vende US$ ${formatoNumero(n.ventasUSD / 1e6, 0)} millones): ${formatoNumero(calidad, 2)}.`);
  const humor = ep.humorInversor * (S.id === 'tecnologia' ? Math.sqrt(p.mundo.humorSoftware) : 1);
  pasos.push(`Ánimo de los inversores: × ${formatoNumero(humor, 2)}.`);
  const fBanco = banco?.demanda ?? 1;
  if (banco) pasos.push(`${banco.nombre} llega a sus clientes: × ${formatoNumero(fBanco, 2)}.`);
  // Una colocación grande para el tamaño de la bolsa cuesta más venderla (Buenos Aires es chica).
  const montoUSD = ((s.valorEstimado ?? 0) / 100 / ep.tipoDeCambio) * (s.fraccionNueva + s.fraccionFundador);
  const profundidad = s.pais === 'AR' ? Math.min(1, Math.pow(60e6 / Math.max(1, montoUSD), 0.5)) : Math.min(1, Math.pow(4e9 / Math.max(1, montoUSD), 0.5));
  if (profundidad < 1) pasos.push(`Es mucha plata para esta bolsa: × ${formatoNumero(profundidad, 2)}.`);
  if (s.votoMultiple) {
    const f = 1 - 2 * datosSalida(s.pais).descuentoVotoMultiple;
    pasos.push(`Tus acciones con voto múltiple: algunos fondos no compran empresas donde no pueden cambiar nada × ${formatoNumero(f, 2)}.`);
  }
  const fVoto = s.votoMultiple ? 1 - 2 * datosSalida(s.pais).descuentoVotoMultiple : 1;
  const fracasos = Math.pow(0.8, s.fracasos);
  if (s.fracasos > 0) pasos.push(`Ya postergaste ${s.fracasos} vez${s.fracasos > 1 ? 'es' : ''}: × ${formatoNumero(fracasos, 2)}.`);
  const ruido = Math.exp(normal(p.azar.bolsa) * 0.25);
  pasos.push(`Lo que no se puede prever (cómo cayó cada reunión): × ${formatoNumero(ruido, 2)}.`);
  const valor = limitar(calidad * humor * fBanco * profundidad * fVoto * fracasos * ruido, 0.2, 30);
  pasos.push(`Pedidos al medio del rango: ${formatoNumero(valor, 1)} veces lo ofrecido.`);
  return { valor, pasos };
}

// ---------------- El día de la salida ----------------

function nuevoTicker(p: EstadoPartida, nombre: string): string {
  const letras = nombre.normalize('NFD').replace(/[^A-Za-z ]/g, '').split(' ').filter((x) => x.length > 0);
  let t = (letras.length > 1 ? letras.map((x) => x[0]).join('') + letras[letras.length - 1].slice(1) : letras[0] ?? 'EMP').toUpperCase().slice(0, 4);
  let i = 0;
  while (p.bolsa.empresas.some((x) => x.ticker === t)) t = t.slice(0, 3) + String.fromCharCode(65 + (i++ % 26));
  return t;
}

/** Pasa todas las acciones a ordinarias (las preferidas convierten al salir a bolsa) y junta filas repetidas. */
function convertirAOrdinarias(e: Empresa): void {
  const fin = e.financiamiento;
  const juntas = new Map<string, (typeof fin.accionistas)[number]>();
  for (const a of fin.accionistas) {
    const clave = `${a.tipo}|${a.nombre}|${a.inversorId ?? ''}`;
    const ya = juntas.get(clave);
    if (ya) {
      ya.acciones += a.acciones;
      ya.aportado += a.aportado;
    } else juntas.set(clave, { ...a, clase: ORDINARIAS });
  }
  fin.accionistas = [...juntas.values()].filter((a) => a.acciones > 0 || a.tipo === 'fundador' || a.tipo === 'pool');
  fin.series = [];
}

/** Ejecuta la salida (precio por acción en moneda de la bolsa; 0 = lo pone el mercado: listado directo o SPAC). */
function ejecutarSalida(p: EstadoPartida, e: Empresa, precio: number): Resultado {
  const s = e.financiamiento.salida!;
  const fin = e.financiamiento;
  const D = datosSalida(s.pais);
  const mb = PAISES[s.pais].moneda;
  const me = monedaDe(e.pais);
  const pasos: string[] = [];
  const az = p.azar.bolsa;
  const totalAntes = totalAcciones(e);
  const valorPre = s.valorEstimado ?? valorEnBolsa(p, e, s.pais).valor;
  let precioSalida = precio;
  let primerDiaPrecio: number;
  let recaudadoEmpresa = 0;
  let accionesPublico = 0;

  if (s.tipo === 'ipo') {
    const banco = BANCOS_COLOCADORES.find((b) => b.id === s.bancoId)!;
    // Plata nueva: la parte elegida de la empresa después de salir, al precio fijado.
    const pre = precio * totalAntes; // moneda de la bolsa
    const monto = (pre * s.fraccionNueva) / (1 - s.fraccionNueva);
    const montoEmpresa = redondear(aBolsa(p, e, s.pais, monto, true));
    const secundaria = redondear(aBolsa(p, e, s.pais, (pre + monto) * s.fraccionFundador, true));
    // Precio por acción en moneda de la empresa: se busca la valuación previa que da ese precio contando lo que convierte.
    const objetivo = aBolsa(p, e, s.pais, precio, true);
    let V = redondear(objetivo * totalAntes);
    let c = calcularRonda(e, prmSalida(V, montoEmpresa, secundaria));
    for (let i = 0; i < 8 && Math.abs(c.precio / objetivo - 1) > 1e-6; i++) {
      V = redondear((V * objetivo) / c.precio);
      c = calcularRonda(e, prmSalida(V, montoEmpresa, secundaria));
    }
    aplicarRonda(p, e, prmSalida(V, montoEmpresa, secundaria), c);
    const ronda = fin.rondas[fin.rondas.length - 1];
    ronda.tipo = 'salida';
    ronda.detalle = `Salida a la ${MERCADOS_BOLSA[s.pais].nombre}: ${formatoMoneda(montoEmpresa, me)} de plata nueva a ${formatoMoneda(redondear(precio), mb, true)} por acción.`;
    pasos.push(...c.pasos);
    // Comisión de los bancos: sale de la plata que entra (y de lo que vendés vos).
    const comision = redondear(montoEmpresa * banco.comision);
    if (comision > 0) mover(e.libro, p.semana, `Comisión de ${banco.nombre} por colocar las acciones`, 'capital', 'caja', Math.min(comision, e.libro.saldos.caja), 'financiacion');
    const comisionTuya = redondear(c.secundaria.monto * banco.comision);
    if (comisionTuya > 0) {
      const enTuMoneda = redondear((comisionTuya * p.mundo.paises[p.fundador.pais].tipoDeCambio) / p.mundo.paises[e.pais].tipoDeCambio);
      p.fundador.caja -= enTuMoneda;
      p.fundador.mes.otros -= enTuMoneda;
      p.fundador.ingresosAcumulados -= enTuMoneda;
    }
    pasos.push(`Comisión de ${banco.nombre} (${formatoPorcentaje(banco.comision, 1)}): ${formatoMoneda(comision + comisionTuya, me)}.`);
    recaudadoEmpresa = montoEmpresa - comision;
    accionesPublico = c.nuevas.reduce((t, n) => t + n.acciones, 0) + c.secundaria.acciones;
    const cob = cobertura(s, precio);
    // Primer día: el mercado paga lo que cree que vale (con el entusiasmo de la gira); el precio de salida tenía descuento.
    const fondoPost = (valorPre + monto) / Math.max(1, totalAcciones(e));
    const entusiasmo = 1 + 0.12 * Math.log(Math.max(0.5, cob));
    primerDiaPrecio = Math.max(precio * 0.6, fondoPost * entusiasmo * Math.exp(normal(az) * 0.08));
    pasos.push(`Los inversores pidieron ${formatoNumero(cob, 1)} veces lo ofrecido a ese precio: el entusiasmo empuja el primer día (× ${formatoNumero(entusiasmo, 2)}).`);
  } else if (s.tipo === 'directo') {
    // Sin bancos ni plata nueva: el primer precio sale de las órdenes del día, sin descuento y con mucho más ruido.
    convertirConvertibles(p, e, valorPre);
    const porAccion = valorPre / Math.max(1, totalAcciones(e));
    primerDiaPrecio = porAccion * Math.exp(normal(az) * 0.2);
    precioSalida = porAccion;
    pasos.push(`Listado directo: no entra plata nueva ni hay bancos. Los accionistas pueden vender desde el primer día (sin bloqueo). El precio de referencia (${formatoMoneda(redondear(porAccion), mb, true)}) sale de lo que vale; el primer día lo deciden las órdenes.`);
  } else {
    // SPAC: la empresa vacía tenía plata de inversores a 10 dólares por acción; los que no quieren quedarse la piden de vuelta.
    const spac = SPACS.find((x) => x.id === s.spacId)!;
    const V = s.valuacionSpac ?? valorPre;
    const tcb = p.mundo.paises[s.pais].tipoDeCambio;
    const ip = p.mundo.paises.US.indicePrecios;
    const cajaSpac = spac.cajaUSD * 100 * tcb * ip;
    const precio10 = PRECIO_SPAC_USD * 100 * tcb * ip;
    const rescate = limitar(0.85 - 0.3 * (p.mundo.paises[s.pais].humorInversor - 1) + normal(az) * 0.1, 0.2, 0.97);
    const quedan = cajaSpac * (1 - rescate);
    const accSpacPublico = quedan / precio10;
    const accSponsor = (cajaSpac / precio10) * (spac.promote / (1 - spac.promote));
    convertirConvertibles(p, e, V);
    const N = totalAcciones(e);
    const porAccionEmpresa = V / N; // cada acción de la empresa vale esto (moneda de la bolsa)
    // Se emiten acciones de la empresa para los de la SPAC: las del público a 10 dólares, y el regalo del patrocinador.
    const nuevasPublico = Math.round((accSpacPublico * precio10) / porAccionEmpresa);
    const nuevasSponsor = Math.round((accSponsor * precio10) / porAccionEmpresa);
    const montoEmpresa = redondear(aBolsa(p, e, s.pais, quedan * 0.95, true));
    if (nuevasPublico > 0) {
      fin.accionistas.push({ id: nuevoId(p, 'acc'), nombre: `Accionistas de ${spac.nombre}`, tipo: 'inversor', acciones: nuevasPublico, aportado: montoEmpresa, clase: ORDINARIAS });
      if (montoEmpresa > 0) mover(e.libro, p.semana, `Fusión con ${spac.nombre}: la plata que quedó en la SPAC`, 'caja', 'capital', montoEmpresa, 'financiacion');
    }
    fin.accionistas.push({ id: nuevoId(p, 'acc'), nombre: `Patrocinador de ${spac.nombre}`, tipo: 'inversor', acciones: Math.max(1, nuevasSponsor), aportado: 0, clase: ORDINARIAS });
    fin.rondas.push({ id: nuevoId(p, 'r'), tipo: 'salida', semana: p.semana, monto: montoEmpresa, accionesNuevas: nuevasPublico + nuevasSponsor, precioPorAccion: montoEmpresa / Math.max(1, nuevasPublico), preMoney: redondear(aBolsa(p, e, s.pais, V, true)), postMoney: 0, detalle: `Fusión con ${spac.nombre}: entraron ${formatoMoneda(montoEmpresa, me)} (el ${formatoPorcentaje(rescate, 0)} de los inversores de la SPAC pidió su plata de vuelta).` });
    recaudadoEmpresa = montoEmpresa;
    accionesPublico = nuevasPublico;
    precioSalida = porAccionEmpresa;
    pasos.push(`${spac.nombre} te valuó en ${formatoMoneda(V, mb)}: ${formatoMoneda(redondear(porAccionEmpresa), mb, true)} por acción.`);
    pasos.push(`Sus inversores tenían ${formatoMoneda(redondear(cajaSpac), mb)}; el ${formatoPorcentaje(rescate, 0)} pidió la plata de vuelta. Entran ${formatoMoneda(montoEmpresa, me)} (menos 5% de comisiones).`);
    pasos.push(`El patrocinador (${spac.patrocinador}) se queda con ${formatoNumero(nuevasSponsor)} acciones casi gratis: es lo que cobra por armar la SPAC, y diluye a todos.`);
    // El mercado no paga lo que pagó la SPAC: valora la empresa por sus números, con la plata nueva.
    const fondo = (valorPre + aBolsa(p, e, s.pais, montoEmpresa)) / Math.max(1, totalAcciones(e));
    primerDiaPrecio = Math.max(porAccionEmpresa * 0.4, (fondo * 0.7 + porAccionEmpresa * 0.3) * Math.exp(normal(az) * 0.12));
    pasos.push(`El primer día el mercado mira tus números (y la dilución del patrocinador), no lo que pagó la SPAC.`);
  }
  convertirAOrdinarias(e);
  const N = totalAcciones(e);
  const ticker = nuevoTicker(p, e.nombre);
  const id = `jug-${e.id}`;
  const prev = p.bolsa.empresas.findIndex((x) => x.id === id);
  if (prev >= 0) p.bolsa.empresas.splice(prev, 1);
  const pub: EmpresaPublica = {
    id,
    nombre: e.nombre,
    ticker,
    pais: s.pais,
    sector: sectorDeRubro(e.rubro),
    rubro: e.rubro,
    descripcion: `Tu empresa: ${e.nicho}.`,
    estado: 'cotiza',
    semanaListada: p.semana,
    acciones: N,
    precio: primerDiaPrecio,
    ventas: 0,
    crecimiento: 0,
    crecimientoBase: 0,
    margen: 0,
    margenBase: 0,
    deuda: 0,
    reparto: 0,
    esperado: 0,
    ultimoResultado: null,
    dividendos: [],
    historial: [],
    precioSemanaAnterior: precioSalida,
    empresaId: e.id,
    ...(s.votoMultiple ? { descuento: D.descuentoVotoMultiple } : {}),
  };
  p.bolsa.empresas.push(pub);
  agregarPunto(pub.historial, p.semana, primerDiaPrecio, true);
  const primerDia = primerDiaPrecio / precioSalida - 1;
  const cot: Cotizacion = {
    tipo: s.tipo,
    pais: s.pais,
    publicaId: id,
    ticker,
    semana: p.semana,
    precioSalida,
    primerDia,
    recaudado: recaudadoEmpresa,
    lockUpHasta: s.tipo === 'directo' ? p.semana : p.semana + D.lockUpSemanas,
    guia: 'realista',
    factorAcciones: 1,
    maximo: primerDiaPrecio,
    debajoDesde: null,
    activista: null,
    ventasFundador: [],
    ...(s.votoMultiple ? { votoMultiple: D.votosMultiples } : {}),
  };
  fin.cotizacion = cot;
  fin.salida = null;
  sincronizarCotizada(p, e);
  pub.esperado = esperadoTrimestre(p, pub);
  const valor = primerDiaPrecio * N;
  fin.marca = { postMoney: redondear(aBolsa(p, e, s.pais, valor, true)), semana: p.semana, etapa: 'Bolsa' };
  const fundador = fin.accionistas.find((a) => a.tipo === 'fundador');
  const tuParte = fundador ? fundador.acciones / N : 0;
  const tuValor = aBolsa(p, e, s.pais, valor * tuParte, true);
  pasos.push(`${e.nombre} cotiza con el símbolo ${ticker}: ${formatoNumero(N)} acciones, ${formatoNumero(accionesPublico)} en manos del público.`);
  pasos.push(`Tu parte: ${formatoPorcentaje(tuParte, 1)}, que hoy vale ${formatoMoneda(redondear(tuValor), me)}.`);
  if (cot.votoMultiple) pasos.push(`Tus acciones votan ${cot.votoMultiple} veces cada una: mientras no las vendas, controlás la asamblea. Las que vendas pasan a votar una vez.`);
  if (cot.lockUpHasta > p.semana) pasos.push(`Bloqueo (lock-up): vos y los inversores de antes no pueden vender acciones durante ${D.lockUpSemanas} semanas.`);
  const titulo = `${e.nombre} sale a la ${MERCADOS_BOLSA[s.pais].nombre}: ${primerDia >= 0 ? 'sube' : 'cae'} ${formatoPorcentaje(Math.abs(primerDia), 0)} el primer día`;
  const suceso: Suceso = {
    tipo: 'logro',
    titulo,
    texto: `${s.tipo === 'ipo' ? `Salió a ${formatoMoneda(redondear(precioSalida), mb, true)} por acción` : s.tipo === 'spac' ? 'Se completó la fusión con la SPAC' : 'Empezó a cotizar por listado directo'} y terminó el día en ${formatoMoneda(redondear(primerDiaPrecio), mb, true)}. La empresa vale ${formatoMonedaCorto(redondear(valor), mb)}${recaudadoEmpresa > 0 ? ` y entraron ${formatoMoneda(recaudadoEmpresa, me)} a la caja` : ''}. Desde hoy tu fortuna se mueve con el precio de la acción.`,
    frena: true,
    pasos,
  };
  return { ok: true, mensaje: titulo, pasos, sucesos: [suceso] };
}

function prmSalida(preMoney: Centavos, monto: Centavos, secundaria: Centavos) {
  return {
    etapa: 'puente' as const,
    nombreSerie: 'Salida a bolsa',
    preMoney,
    aportes: [{ nombre: 'Inversores de la bolsa', monto }],
    pool: 0,
    preferencia: 0,
    participativa: false,
    antidilucion: 'ninguna' as const,
    vetos: false,
    senior: false,
    secundaria,
    convertir: true,
    poolDespues: true,
  };
}

/** SAFE y notas pendientes convierten al valor de la salida (listado directo y SPAC, sin ronda). */
function convertirConvertibles(p: EstadoPartida, e: Empresa, valorBolsa: Centavos): void {
  if (e.financiamiento.convertibles.length === 0) return;
  const s = e.financiamiento.salida!;
  const V = redondear(aBolsa(p, e, s.pais, valorBolsa, true));
  const prm = { ...prmSalida(V, 0, 0), aportes: [] };
  const c = calcularRonda(e, prm);
  aplicarRonda(p, e, prm, c);
  const r = e.financiamiento.rondas[e.financiamiento.rondas.length - 1];
  r.tipo = 'conversion';
  r.detalle = 'Los SAFE y las notas convierten en acciones al salir a bolsa.';
}

// ---------------- Mientras cotiza ----------------

export function empresaPublicaDe(p: EstadoPartida, e: Empresa): EmpresaPublica | undefined {
  const c = e.financiamiento.cotizacion;
  return c ? p.bolsa.empresas.find((x) => x.id === c.publicaId) : undefined;
}

/** Pasa los números de verdad de la empresa a su ficha en la bolsa (ventas, margen, crecimiento, deuda, caja, acciones). */
export function sincronizarCotizada(p: EstadoPartida, e: Empresa): void {
  const pub = empresaPublicaDe(p, e);
  if (!pub || pub.estado !== 'cotiza') return;
  const n = numerosBolsa(p, e);
  pub.acciones = Math.max(1, totalAcciones(e) * (e.financiamiento.cotizacion?.factorAcciones ?? 1));
  pub.ventas = redondear(aBolsa(p, e, pub.pais, n.ventas));
  pub.margen = n.margen;
  pub.margenBase = n.margen;
  pub.crecimiento = n.crecimiento;
  pub.crecimientoBase = n.crecimiento;
  pub.deuda = redondear(aBolsa(p, e, pub.pais, n.deuda));
  pub.cajaNeta = redondear(aBolsa(p, e, pub.pais, n.caja));
}

/** Ajuste de lo esperado según la proyección que diste (sobre una escala que sirve también si hay pérdida). */
export const AJUSTE_GUIA: Record<GuiaBolsa, number> = { prudente: -0.12, realista: 0, optimista: 0.15 };

export function esperadoTrimestre(p: EstadoPartida, pub: EmpresaPublica, guia: GuiaBolsa = 'realista'): Centavos {
  const ep = p.mundo.paises[pub.pais];
  const base = (pub.ventas * pub.margen * Math.pow(1 + pub.crecimiento, 0.25) * Math.pow(1 + ep.inflacionAnual, 0.25)) / 4;
  const escala = Math.max(Math.abs(base), (pub.ventas / 4) * 0.03);
  return redondear(base + AJUSTE_GUIA[guia] * escala);
}

/** Cada semana: si la empresa cerró o quebró, deja de cotizar; a fin de mes y de trimestre, números y resultados. */
export function semanaCotizada(p: EstadoPartida, e: Empresa, finDeMes: boolean, finDeTrimestre: boolean): Suceso[] {
  const pub = empresaPublicaDe(p, e);
  if (!pub || pub.estado !== 'cotiza') return [];
  if (e.estado === 'quebrada' || e.estado === 'cerrada') {
    pub.estado = 'quebrada';
    pub.semanaFin = p.semana;
    pub.precio = Math.max(0.01, pub.precio * 0.02);
    agregarPunto(pub.historial, p.semana, pub.precio, true);
    return [{ tipo: 'alerta', titulo: `${pub.ticker} deja de cotizar`, texto: 'La empresa dejó de operar: sus acciones salen de la bolsa y casi no valen nada.', frena: false }];
  }
  if (!finDeMes) return [];
  sincronizarCotizada(p, e);
  if (!finDeTrimestre) return [];
  // Resultados del trimestre frente a lo que esperaban los analistas.
  const ult = e.estado === 'sinVos' ? [] : e.historial.slice(-3);
  const er = estadoResultados(sumarMovimientos(ult));
  const ganancia = e.estado === 'sinVos' ? redondear((pub.ventas * pub.margen) / 4) : redondear(aBolsa(p, e, pub.pais, er.resultadoNeto));
  const ventasT = e.estado === 'sinVos' ? redondear(pub.ventas / 4) : redondear(aBolsa(p, e, pub.pais, er.ventas));
  const esperado = pub.esperado;
  const escala = Math.max(Math.abs(esperado), (pub.ventas / 4) * 0.01, 1);
  const sorpresa = limitar((ganancia - esperado) / escala, -2, 2);
  const mov = limitar(sorpresa * 0.07, -0.25, 0.25);
  pub.precio = Math.max(0.01, pub.precio * (1 + mov));
  pub.ultimoResultado = { semana: p.semana, ganancia, esperado, ventas: ventasT, movimiento: mov };
  pub.esperado = esperadoTrimestre(p, pub, e.financiamiento.cotizacion?.guia);
  const mb = PAISES[pub.pais].moneda;
  const bien = ganancia >= esperado;
  return [
    {
      tipo: 'mercado',
      titulo: `Resultados de ${e.nombre}: ${bien ? 'superaste' : 'no llegaste a'} lo que esperaba el mercado`,
      texto: `${ganancia >= 0 ? 'Ganaste' : 'Perdiste'} ${formatoMonedaCorto(Math.abs(ganancia), mb)} en el trimestre; los analistas esperaban ${esperado >= 0 ? 'una ganancia' : 'una pérdida'} de ${formatoMonedaCorto(Math.abs(esperado), mb)}. La acción ${mov >= 0 ? 'sube' : 'cae'} ${formatoPorcentaje(Math.abs(mov), 1)}.${!bien && er.ventas > 0 ? ' Aunque hayas crecido, lo que importa es lo que esperaban.' : ''}`,
      frena: false,
      pasos: [
        `Ventas del trimestre: ${formatoMonedaCorto(ventasT, mb)}.`,
        `Ganancia: ${formatoMonedaCorto(ganancia, mb)}; esperada: ${formatoMonedaCorto(esperado, mb)}.`,
        `Sorpresa (diferencia sobre lo esperado, con tope): ${formatoNumero(sorpresa, 2)} → la acción se mueve ${formatoPorcentaje(mov, 1)}.`,
        `Para el próximo trimestre esperan ${formatoMonedaCorto(pub.esperado, mb)}.`,
      ],
    },
  ];
}

/** Lo que vale la empresa en la bolsa hoy (moneda de la empresa), o null si no cotiza. */
export function valorDeMercado(p: EstadoPartida, e: Empresa): { valor: Centavos; pasos: string[] } | null {
  const pub = empresaPublicaDe(p, e);
  if (!pub || pub.estado !== 'cotiza') return null;
  const valor = redondear(aBolsa(p, e, pub.pais, pub.precio * pub.acciones, true));
  return {
    valor,
    pasos: [`${e.nombre} cotiza en la ${MERCADOS_BOLSA[pub.pais].nombre}: ${formatoNumero(pub.acciones)} acciones × ${formatoMoneda(redondear(pub.precio), PAISES[pub.pais].moneda, true)} = ${formatoMoneda(valor, monedaDe(e.pais))}.`, 'Cuando una empresa cotiza, vale lo que dice el precio de la acción, aunque sus números digan otra cosa.'],
  };
}

/** Clases de acciones en la tabla (para no romper las preferidas antes de salir). */
export function clasesActuales(e: Empresa): string[] {
  return [...new Set(e.financiamiento.accionistas.map(claseDe))];
}
