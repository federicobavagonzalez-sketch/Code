// Startups del mundo: nacen, crecen (o no), levantan rondas, se quedan sin plata y cierran, las compran o salen a bolsa.
// Vos podés poner plata como ángel si te invitan a sus rondas, y armar tu propio fondo de capital de riesgo con plata
// de terceros: cobrás una comisión por año y una parte de las ganancias (carry). Montos de las startups en dólares.

import { rubroDisponible } from '../mundo/tecnologias';
import { PAISES } from '../../datos/paises';
import {
  AJUSTE_PAIS_STARTUP,
  CHEQUE_MINIMO_USD,
  ETAPAS_STARTUP,
  FONDO,
  NOMBRES_FONDO,
  NOMBRES_STARTUP,
  NUEVAS_POR_MES,
  ORDEN_STARTUP,
  RUBROS_STARTUP,
} from '../../datos/startups';
import { NOMBRES } from '../../datos/nombres';
import { aMonedaFundador } from '../bolsa/cartera';
import { limitar, monedaDe } from '../contexto';
import { elegir, entre, enteroEntre, normal, poisson, sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { EstadoPartida, EstadoStartups, EtapaStartupId, FondoPropio, PaisId, RondaStartup, Startup, Suceso, TenenciaStartup } from '../tipos';
import { moverCaja, type Resultado } from './inversiones';

const SEMANAS_POR_MES = 52 / 12;
const ACCIONES_INICIALES = 10_000_000;

// ---------------- Ayudas ----------------

function usdATuMoneda(p: EstadoPartida, usd: number): Centavos {
  return aMonedaFundador(p, 'US', usd * 100);
}

function tuMonedaAUSD(p: EstadoPartida, monto: Centavos): number {
  return monto / 100 / p.mundo.paises[p.fundador.pais].tipoDeCambio;
}

export function usdCorto(usd: number): string {
  const a = Math.abs(usd);
  if (a >= 1e9) return `US$ ${formatoNumero(usd / 1e9, 1)} mil M`;
  if (a >= 1e6) return `US$ ${formatoNumero(usd / 1e6, 1)} M`;
  return `US$ ${formatoNumero(usd, 0)}`;
}

function anotar(s: Startup, semana: number, texto: string): void {
  s.vida.push({ semana, texto });
  if (s.vida.length > 16) s.vida.splice(0, s.vida.length - 16);
}

export function estadoStartups(p: EstadoPartida): EstadoStartups {
  if (!p.startups) {
    p.startups = {
      lista: [],
      proximoId: 1,
      reputacion: Math.round(limitar(8 + p.fundador.contactos.inversores * 0.2, 5, 30)),
      tuyas: [],
      fondos: [],
      resultados: [],
    };
  }
  return p.startups;
}

/** Tu reputación como inversor: la que ganaste invirtiendo, más algo de tu fama como empresario. */
export function reputacionInversor(p: EstadoPartida): number {
  return limitar(estadoStartups(p).reputacion + Math.max(0, p.fundador.reputacion - 30) * 0.4, 0, 100);
}

export function startup(p: EstadoPartida, id: string): Startup | undefined {
  return p.startups?.lista.find((s) => s.id === id);
}

/** Valuación hoy (la de la última ronda; las startups no tienen precio de mercado). */
export function valuacionStartup(s: Startup): number {
  if (s.estado === 'cerrada') return 0;
  if (s.estado !== 'activa') return s.salidaUSD ?? 0;
  return s.precioUSD * s.acciones;
}

function siguienteEtapa(s: Startup): EtapaStartupId {
  if (s.etapa === null) return 'preseed';
  const i = ORDEN_STARTUP.indexOf(s.etapa);
  return ORDEN_STARTUP[Math.min(ORDEN_STARTUP.length - 1, i + 1)];
}

/** Clima para levantar plata: ánimo de los inversores del país y del software. */
function humor(p: EstadoPartida, pais: PaisId): number {
  return limitar(p.mundo.paises[pais].humorInversor * (0.5 + 0.5 * p.mundo.humorSoftware), 0.4, 1.8);
}

// ---------------- Nacer ----------------

function nombreNuevo(p: EstadoPartida, az: EstadoAzar): string {
  const usados = new Set(estadoStartups(p).lista.map((s) => s.nombre));
  for (let i = 0; i < 40; i++) {
    const n = `${elegir(az, NOMBRES_STARTUP.raices)}${elegir(az, NOMBRES_STARTUP.finales)}`;
    if (!usados.has(n)) return n;
  }
  return `${elegir(az, NOMBRES_STARTUP.raices)} ${estadoStartups(p).proximoId}`;
}

function crearStartup(p: EstadoPartida, az: EstadoAzar, pais: PaisId, etapa: EtapaStartupId | null): Startup {
  const st = estadoStartups(p);
  const posibles = RUBROS_STARTUP.filter((x) => rubroDisponible(p, x.rubro).ok);
  const r = elegir(az, posibles.length ? posibles : RUBROS_STARTUP);
  const n = NOMBRES[pais];
  const persona = () => `${elegir(az, n.nombres)} ${elegir(az, n.apellidos)}`;
  const uno = persona();
  let dos = persona();
  if (dos === uno) dos = persona();
  const calidad = limitar(0.45 + 0.2 * normal(az), 0.03, 0.97);
  const s: Startup = {
    id: `st${st.proximoId++}`,
    nombre: nombreNuevo(p, az),
    pais,
    rubro: r.rubro,
    idea: elegir(az, r.ideas),
    fundadores: sucede(az, 0.35) ? uno : `${uno} y ${dos}`,
    calidad,
    etapa,
    arrUSD: 0,
    crecimiento: 0,
    acciones: ACCIONES_INICIALES,
    precioUSD: 0,
    invertidoUSD: 0,
    plataHasta: p.semana,
    ronda: null,
    estado: 'activa',
    nacio: p.semana,
    vida: [],
    rondas: [],
  };
  if (etapa !== null) {
    // Una startup que ya tiene historia: su última ronda, sus ingresos y la plata que le queda.
    const e = ETAPAS_STARTUP[etapa];
    const aj = AJUSTE_PAIS_STARTUP[pais];
    const pre = entre(az, e.preUSD[0], e.preUSD[1]) * aj.valuacion * (0.7 + 0.6 * calidad);
    const f = entre(az, e.fraccion[0], e.fraccion[1]);
    const monto = (pre * f) / (1 - f);
    s.acciones = Math.round(ACCIONES_INICIALES / (1 - f));
    s.precioUSD = (pre + monto) / s.acciones;
    s.invertidoUSD = monto * 1.4;
    s.arrUSD = e.arrEsperadoUSD * aj.valuacion * entre(az, 0.6, 1.6) * (0.5 + calidad);
    s.crecimiento = 0.5 + calidad;
    s.plataHasta = p.semana + Math.round(entre(az, 3, e.mesesDePlata[1]) * SEMANAS_POR_MES);
    s.nacio = p.semana - Math.round((ORDEN_STARTUP.indexOf(etapa) + 1) * 70 * entre(az, 0.7, 1.3));
    s.rondas.push({ semana: p.semana - enteroEntre(az, 4, 60), etapa, montoUSD: monto, postUSD: pre + monto, baja: false });
  }
  st.lista.push(s);
  return s;
}

// ---------------- Rondas ----------------

/** Probabilidad de que te inviten a vos (o a tu fondo) a una ronda: contactos, reputación y qué tan buscada es. */
export function probabilidadInvitacion(p: EstadoPartida, s: Startup, etapa: EtapaStartupId, fondo: boolean): number {
  const temprana = etapa === 'preseed' || etapa === 'seed';
  let x = 0.15 + p.fundador.contactos.inversores / 250 + reputacionInversor(p) / 180;
  if (!temprana) x *= fondo ? 0.8 : 0.35;
  if (fondo) x += 0.1;
  // Las mejores se llenan con los fondos conocidos: cuesta más entrar.
  x *= 1.25 - s.calidad * 0.5;
  if (s.pais !== p.fundador.pais) x *= p.fundador.pais === 'AR' ? 0.6 : 0.4;
  return limitar(x, 0.03, 0.92);
}

function tenencia(p: EstadoPartida, id: string): TenenciaStartup | undefined {
  return p.startups?.tuyas.find((t) => t.startupId === id);
}

function fondoActivo(p: EstadoPartida): FondoPropio | undefined {
  return p.startups?.fondos.find((f) => f.estado === 'invirtiendo');
}

function abrirRonda(p: EstadoPartida, az: EstadoAzar, s: Startup, baja: boolean): Suceso[] {
  const etapa = baja && s.etapa ? s.etapa : siguienteEtapa(s);
  const e = ETAPAS_STARTUP[etapa];
  const aj = AJUSTE_PAIS_STARTUP[s.pais];
  const post0 = s.precioUSD * s.acciones;
  let pre: number;
  if (s.etapa === null || post0 <= 0) pre = entre(az, e.preUSD[0], e.preUSD[1]) * aj.valuacion * (0.7 + 0.6 * s.calidad);
  else if (baja) pre = post0 * entre(az, 0.35, 0.8);
  else {
    const esperado = Math.max(1, e.arrEsperadoUSD * aj.valuacion);
    const traccion = e.arrEsperadoUSD > 0 ? s.arrUSD / esperado : 1;
    const salto = limitar(0.8 + 1.2 * Math.sqrt(traccion) * (0.6 + s.calidad), 1.1, 3.5);
    pre = limitar(post0 * salto, e.preUSD[0] * aj.valuacion * 0.5, e.preUSD[1] * aj.valuacion * 2.5);
  }
  pre *= limitar(humor(p, s.pais), 0.6, 1.5);
  const f = entre(az, e.fraccion[0], e.fraccion[1]);
  const montoUSD = (pre * f) / (1 - f);
  const tuya = tenencia(p, s.id);
  const fondo = fondoActivo(p);
  const enFondo = p.startups!.fondos.some((x) => x.estado !== 'cerrado' && x.tenencias.some((t) => t.startupId === s.id));
  const ronda: RondaStartup = {
    etapa,
    montoUSD,
    preUSD: pre,
    desde: p.semana,
    cierra: p.semana + Math.round(enteroEntre(az, 5, 9) * AJUSTE_PAIS_STARTUP[s.pais].cierre),
    paraVos: !!tuya || sucede(az, probabilidadInvitacion(p, s, etapa, false)),
    paraFondo: enFondo || (!!fondo && sucede(az, probabilidadInvitacion(p, s, etapa, true))),
    tuyoUSD: 0,
    fondoUSD: 0,
    baja,
  };
  s.ronda = ronda;
  anotar(s, p.semana, `Salió a levantar ${usdCorto(montoUSD)} (${e.nombre}) valiendo ${usdCorto(pre)} antes de la plata nueva${baja ? ', menos que en su ronda anterior' : ''}.`);
  const sucesos: Suceso[] = [];
  if (tuya || enFondo) {
    sucesos.push({
      tipo: 'mercado',
      titulo: `${s.nombre} levanta su ${e.nombre}${baja ? ' (para abajo)' : ''}`,
      texto: `Como ya sos inversor, te invitan a poner tu parte: piden ${usdCorto(montoUSD)} valiendo ${usdCorto(pre)}. Cierra en ${ronda.cierra - p.semana} semanas. Lo ves en Startups.`,
      frena: false,
    });
  }
  return sucesos;
}

function cerrarRonda(p: EstadoPartida, s: Startup): Suceso[] {
  const r = s.ronda!;
  const precio = r.preUSD / s.acciones;
  // Además de las acciones de la ronda, se agranda el pool de opciones para el equipo (diluye a todos).
  const nuevas = r.montoUSD / precio + s.acciones * 0.04;
  const anterior = s.precioUSD;
  s.acciones += nuevas;
  s.precioUSD = precio;
  s.invertidoUSD += r.montoUSD;
  s.etapa = r.etapa;
  const e = ETAPAS_STARTUP[r.etapa];
  s.plataHasta = p.semana + Math.round(((e.mesesDePlata[0] + e.mesesDePlata[1]) / 2) * SEMANAS_POR_MES * (0.8 + 0.4 * s.calidad));
  s.rondas.push({ semana: p.semana, etapa: r.etapa, montoUSD: r.montoUSD, postUSD: r.preUSD + r.montoUSD, baja: r.baja });
  s.ronda = null;
  anotar(s, p.semana, `Cerró su ${e.nombre}: ${usdCorto(r.montoUSD)}, vale ${usdCorto(r.preUSD + r.montoUSD)}.`);
  const sucesos: Suceso[] = [];
  const t = tenencia(p, s.id);
  if (t && anterior > 0) {
    const cambio = precio / anterior - 1;
    sucesos.push({
      tipo: 'mercado',
      titulo: `${s.nombre} cerró su ${e.nombre}`,
      texto: `Tu parte ${cambio >= 0 ? 'vale' : 'bajó a'} ${usdCorto(t.acciones * precio)} (${cambio >= 0 ? '+' : ''}${formatoPorcentaje(cambio, 0)} por acción). Ahora tenés el ${formatoPorcentaje(t.acciones / s.acciones, 2)}.`,
      frena: false,
    });
  }
  return sucesos;
}

/** Lo que podés poner vos en la ronda abierta: el cupo de los ángeles (o tu parte, si ya sos inversor). */
export function cupoRonda(p: EstadoPartida, s: Startup, conFondo: boolean): { maximoUSD: number; minimoUSD: number; proRataUSD: number } {
  const r = s.ronda;
  if (!r) return { maximoUSD: 0, minimoUSD: 0, proRataUSD: 0 };
  const e = ETAPAS_STARTUP[r.etapa];
  let accionesYa = 0;
  if (conFondo) {
    const f = fondoParaInvertir(p, s.id);
    accionesYa = f?.tenencias.find((t) => t.startupId === s.id)?.acciones ?? 0;
  } else accionesYa = tenencia(p, s.id)?.acciones ?? 0;
  const proRataUSD = (accionesYa / s.acciones) * r.montoUSD;
  const cupo = Math.max(r.montoUSD * (conFondo ? e.cupoFondo : e.cupoAngel), proRataUSD);
  const ya = conFondo ? r.fondoUSD : r.tuyoUSD;
  return { maximoUSD: Math.max(0, cupo - ya), minimoUSD: conFondo ? 50_000 : CHEQUE_MINIMO_USD[p.fundador.pais], proRataUSD };
}

/** Invertir con tu plata en la ronda abierta de una startup. */
export function invertirEnStartup(p: EstadoPartida, id: string, montoUSD: number): Resultado {
  const s = startup(p, id);
  if (!s || s.estado !== 'activa' || !s.ronda) return { ok: false, mensaje: 'Esa startup no tiene una ronda abierta.' };
  if (!s.ronda.paraVos) return { ok: false, mensaje: 'No te invitaron a esta ronda.' };
  const c = cupoRonda(p, s, false);
  if (!(montoUSD >= c.minimoUSD)) return { ok: false, mensaje: `El cheque mínimo es ${usdCorto(c.minimoUSD)}.` };
  if (montoUSD > c.maximoUSD + 1) return { ok: false, mensaje: `En esta ronda te dejan poner hasta ${usdCorto(c.maximoUSD)}.` };
  const costo = usdATuMoneda(p, montoUSD);
  if (costo > p.fundador.caja) return { ok: false, mensaje: `No te alcanza: son ${formatoMoneda(costo, monedaDe(p.fundador.pais))} y tenés ${formatoMoneda(Math.max(0, p.fundador.caja), monedaDe(p.fundador.pais))}.` };
  const acciones = montoUSD / (s.ronda.preUSD / s.acciones);
  moverCaja(p, -costo, 'inversiones');
  const st = estadoStartups(p);
  const t = tenencia(p, id);
  if (t) {
    t.acciones += acciones;
    t.costo += costo;
    t.costoUSD += montoUSD;
  } else st.tuyas.push({ startupId: id, acciones, costo, costoUSD: montoUSD, semana: p.semana });
  s.ronda.tuyoUSD += montoUSD;
  anotar(s, p.semana, `Pusiste ${usdCorto(montoUSD)} en su ${ETAPAS_STARTUP[s.ronda.etapa].nombre}.`);
  const parte = acciones / (s.acciones + s.ronda.montoUSD / (s.ronda.preUSD / s.acciones));
  return {
    ok: true,
    mensaje: `Pusiste ${usdCorto(montoUSD)} en ${s.nombre}: vas a tener el ${formatoPorcentaje(parte, 2)} cuando cierre la ronda.`,
    pasos: [
      `Valuación antes de la plata nueva: ${usdCorto(s.ronda.preUSD)}; precio por acción: US$ ${formatoNumero(s.ronda.preUSD / s.acciones, 4)}.`,
      `Con ${usdCorto(montoUSD)} comprás ${formatoNumero(acciones, 0)} acciones.`,
      `En tu moneda: ${formatoMoneda(costo, monedaDe(p.fundador.pais))}.`,
    ],
  };
}

/** Vender tu parte a otro inversor (mercado secundario): solo desde la Serie A, con descuento. */
export const DESCUENTO_SECUNDARIO = 0.3;

export function simularVentaStartup(p: EstadoPartida, id: string): { brutoUSD: number; neto: Centavos; impuesto: Centavos; pasos: string[] } | null {
  const s = startup(p, id);
  const t = tenencia(p, id);
  if (!s || !t || s.estado !== 'activa') return null;
  const brutoUSD = t.acciones * s.precioUSD * (1 - DESCUENTO_SECUNDARIO);
  const bruto = usdATuMoneda(p, brutoUSD);
  const tasa = PAISES[p.fundador.pais].impuestos.gananciasCapital;
  const impuesto = redondear(Math.max(0, bruto - t.costo) * tasa);
  const moneda = monedaDe(p.fundador.pais);
  return {
    brutoUSD,
    neto: bruto - impuesto,
    impuesto,
    pasos: [
      `Tu parte vale ${usdCorto(t.acciones * s.precioUSD)} a la valuación de la última ronda.`,
      `Quien te la compra pide ${formatoPorcentaje(DESCUENTO_SECUNDARIO, 0)} de descuento: ${usdCorto(brutoUSD)} (${formatoMoneda(bruto, moneda)}).`,
      `Te había costado ${formatoMoneda(t.costo, moneda)}. ${impuesto > 0 ? `Impuesto a la ganancia (${formatoPorcentaje(tasa, 0)}): − ${formatoMoneda(impuesto, moneda)}.` : 'No hay ganancia: no pagás impuesto.'}`,
      `Te quedan ${formatoMoneda(bruto - impuesto, moneda)}.`,
    ],
  };
}

export function venderStartup(p: EstadoPartida, id: string): Resultado {
  const s = startup(p, id);
  const t = tenencia(p, id);
  if (!s || !t) return { ok: false, mensaje: 'No tenés acciones de esa startup.' };
  if (s.etapa === null || ORDEN_STARTUP.indexOf(s.etapa) < ORDEN_STARTUP.indexOf('serieA')) return { ok: false, mensaje: 'Todavía es muy chica: nadie compra partes de una startup antes de su Serie A.' };
  const v = simularVentaStartup(p, id)!;
  moverCaja(p, v.neto, 'inversiones');
  const st = estadoStartups(p);
  st.tuyas = st.tuyas.filter((x) => x !== t);
  st.resultados.push({ startupId: s.id, nombre: s.nombre, semana: p.semana, costoUSD: t.costoUSD, cobradoUSD: v.brutoUSD, como: 'vendiste' });
  anotar(s, p.semana, `Vendiste tu parte por ${usdCorto(v.brutoUSD)}.`);
  return { ok: true, mensaje: `Vendiste tu parte de ${s.nombre}: te quedan ${formatoMoneda(v.neto, monedaDe(p.fundador.pais))} limpios.`, pasos: v.pasos };
}

// ---------------- Salidas y cierres ----------------

/** Lo que le toca a un inversor de una venta: si no alcanza para devolver lo invertido, se reparte por lo que puso cada uno (preferencia); si sobra, por acciones. */
export function partePorSalida(s: Startup, valorUSD: number, acciones: number, invertidoUSD: number): number {
  if (valorUSD <= s.invertidoUSD) return s.invertidoUSD > 0 ? (valorUSD * invertidoUSD) / s.invertidoUSD : 0;
  return (valorUSD * acciones) / s.acciones;
}

function cobrarTuParte(p: EstadoPartida, s: Startup, valorUSD: number, como: 'cerro' | 'vendida' | 'bolsa'): Suceso | null {
  const st = estadoStartups(p);
  const t = tenencia(p, s.id);
  if (!t) return null;
  const cobradoUSD = partePorSalida(s, valorUSD, t.acciones, t.costoUSD) * (como === 'bolsa' ? 0.85 : 1);
  const bruto = usdATuMoneda(p, cobradoUSD);
  const tasa = PAISES[p.fundador.pais].impuestos.gananciasCapital;
  const impuesto = redondear(Math.max(0, bruto - t.costo) * tasa);
  if (bruto > 0) moverCaja(p, bruto - impuesto, 'inversiones');
  st.tuyas = st.tuyas.filter((x) => x !== t);
  st.resultados.push({ startupId: s.id, nombre: s.nombre, semana: p.semana, costoUSD: t.costoUSD, cobradoUSD, como });
  const multiplo = t.costoUSD > 0 ? cobradoUSD / t.costoUSD : 0;
  st.reputacion = limitar(st.reputacion + (como === 'cerro' ? -0.6 : limitar(Math.log2(Math.max(0.25, multiplo)) * 3, -2, 12)), 0, 100);
  const moneda = monedaDe(p.fundador.pais);
  if (como === 'cerro') {
    return { tipo: 'alerta', titulo: `${s.nombre} cerró`, texto: `Se quedó sin plata y no consiguió otra ronda. Perdiste lo que pusiste (${usdCorto(t.costoUSD)}). Así es invertir en startups: la mayoría no llega.`, frena: false };
  }
  return {
    tipo: 'logro',
    titulo: como === 'bolsa' ? `${s.nombre} salió a bolsa` : `Compraron ${s.nombre}`,
    texto: `Por ${usdCorto(valorUSD)}. Cobraste ${usdCorto(cobradoUSD)}${como === 'bolsa' ? ' (vendiste al terminar el período de espera, con algo de descuento)' : ''}: ${formatoNumero(multiplo, 1)} veces lo que pusiste. Te quedan ${formatoMoneda(bruto - impuesto, moneda)} limpios.`,
    frena: false,
    pasos: [
      `Pusiste ${usdCorto(t.costoUSD)} y tenías el ${formatoPorcentaje(t.acciones / s.acciones, 2)}.`,
      valorUSD <= s.invertidoUSD ? `La venta no alcanzó para devolver todo lo invertido (${usdCorto(s.invertidoUSD)}): se reparte según lo que puso cada inversor.` : 'Se reparte según las acciones de cada uno.',
      impuesto > 0 ? `Impuesto a la ganancia (${formatoPorcentaje(tasa, 0)}): − ${formatoMoneda(impuesto, moneda)}.` : 'Sin ganancia, sin impuesto.',
    ],
  };
}

function terminar(p: EstadoPartida, s: Startup, como: 'cerro' | 'vendida' | 'bolsa', valorUSD: number): Suceso[] {
  const sucesos: Suceso[] = [];
  s.estado = como === 'cerro' ? 'cerrada' : como;
  s.fin = p.semana;
  s.salidaUSD = valorUSD;
  s.ronda = null;
  anotar(s, p.semana, como === 'cerro' ? 'Se quedó sin plata y cerró.' : como === 'bolsa' ? `Salió a bolsa valiendo ${usdCorto(valorUSD)}.` : `La compró una empresa grande por ${usdCorto(valorUSD)}.`);
  const tuyo = cobrarTuParte(p, s, valorUSD, como);
  if (tuyo) sucesos.push(tuyo);
  for (const f of p.startups!.fondos) {
    const t = f.tenencias.find((x) => x.startupId === s.id);
    if (!t) continue;
    f.tenencias = f.tenencias.filter((x) => x !== t);
    const cobrado = partePorSalida(s, valorUSD, t.acciones, t.invertidoUSD) * (como === 'bolsa' ? 0.85 : 1);
    if (cobrado > 0) sucesos.push(...distribuir(p, f, cobrado, `${como === 'bolsa' ? 'la salida a bolsa' : 'la venta'} de ${s.nombre}`));
    else sucesos.push({ tipo: 'alerta', titulo: `${s.nombre} cerró`, texto: `Tu fondo ${f.nombre} pierde lo que había puesto (${usdCorto(t.invertidoUSD)}).`, frena: false });
  }
  return sucesos;
}

// ---------------- Tu fondo ----------------

function fondoParaInvertir(p: EstadoPartida, startupId: string): FondoPropio | undefined {
  const fs = p.startups?.fondos ?? [];
  // Primero el fondo que ya tiene esa startup (para seguir poniendo), si no el que está invirtiendo.
  return fs.find((f) => (f.estado === 'invirtiendo' || f.estado === 'cosechando') && f.tenencias.some((t) => t.startupId === startupId)) ?? fs.find((f) => f.estado === 'invirtiendo');
}

/** Lo que el fondo tiene que guardar para pagar las comisiones que faltan. */
function reservaComisiones(p: EstadoPartida, f: FondoPropio): number {
  const anios = Math.max(0, (f.finInversion - p.semana) / 52);
  return f.tamanoUSD * FONDO.comision * anios + f.tamanoUSD * FONDO.comisionDespues * 0.5 * FONDO.aniosInversion;
}

export function disponibleFondo(p: EstadoPartida, f: FondoPropio): number {
  return Math.max(0, f.cajaUSD - reservaComisiones(p, f));
}

export function valorFondo(p: EstadoPartida, f: FondoPropio): number {
  let v = f.cajaUSD;
  for (const t of f.tenencias) {
    const s = startup(p, t.startupId);
    if (s && s.estado === 'activa') v += t.acciones * s.precioUSD;
  }
  return v;
}

/** Múltiplo del fondo: lo devuelto más lo que vale hoy, sobre su tamaño. */
export function multiploFondo(p: EstadoPartida, f: FondoPropio): number {
  if (f.tamanoUSD <= 0) return 0;
  return (f.distribuidoUSD + f.carryUSD + valorFondo(p, f)) / f.tamanoUSD;
}

/** Tu parte del fondo hoy (lo que pusiste, 2%), y el carry que cobrarías si se vendiera todo a este valor. */
export function tuParteFondo(p: EstadoPartida, f: FondoPropio): { parteUSD: number; carryUSD: number } {
  if (f.estado === 'levantando' || f.estado === 'fracasado' || f.estado === 'cerrado') return { parteUSD: 0, carryUSD: 0 };
  const v = valorFondo(p, f);
  const pendiente = Math.max(0, f.tamanoUSD - f.distribuidoUSD);
  const ganancia = Math.max(0, v - pendiente);
  return { parteUSD: v * FONDO.aporte, carryUSD: ganancia * FONDO.carry };
}

function distribuir(p: EstadoPartida, f: FondoPropio, usd: number, origen: string): Suceso[] {
  const devolver = Math.min(usd, Math.max(0, f.tamanoUSD - f.distribuidoUSD));
  const resto = usd - devolver;
  const carry = resto * FONDO.carry;
  const aTodos = usd - carry;
  f.distribuidoUSD += aTodos;
  f.carryUSD += carry;
  const tuyoUSD = aTodos * FONDO.aporte + carry;
  const tasa = PAISES[p.fundador.pais].impuestos.gananciasCapital;
  const gravado = carry + aTodos * FONDO.aporte * (usd > 0 ? resto / usd : 0);
  const bruto = usdATuMoneda(p, tuyoUSD);
  const impuesto = redondear(usdATuMoneda(p, gravado) * tasa);
  moverCaja(p, bruto - impuesto, 'inversiones');
  const moneda = monedaDe(p.fundador.pais);
  return [{
    tipo: 'logro',
    titulo: `Tu fondo ${f.nombre} cobra ${usdCorto(usd)}`,
    texto: `Por ${origen}. ${carry > 0 ? `Los inversores ya recuperaron su plata: te llevás ${usdCorto(carry)} de carry. ` : `Va a devolver la plata a los inversores (falta ${usdCorto(Math.max(0, f.tamanoUSD - f.distribuidoUSD))} para empezar a cobrar carry). `}A tu bolsillo: ${formatoMoneda(bruto - impuesto, moneda)} limpios.`,
    frena: false,
  }];
}

/** Lo máximo que razonablemente podés levantar según tu reputación como inversor. */
export function tamanoMaximoFondo(p: EstadoPartida): number {
  const rep = reputacionInversor(p);
  const t = FONDO.tamanos;
  if (rep < t[0].reputacion) return 0;
  for (let i = t.length - 1; i >= 0; i--) {
    if (rep >= t[i].reputacion) {
      const sig = t[i + 1];
      if (!sig) return t[i].maximoUSD;
      const x = (rep - t[i].reputacion) / (sig.reputacion - t[i].reputacion);
      return t[i].maximoUSD + x * (sig.maximoUSD - t[i].maximoUSD);
    }
  }
  return 0;
}

export function requisitosFondo(p: EstadoPartida): { ok: boolean; motivos: string[] } {
  const st = estadoStartups(p);
  const motivos: string[] = [];
  const rep = reputacionInversor(p);
  if (rep < FONDO.reputacionMinima) motivos.push(`Necesitás reputación como inversor de ${FONDO.reputacionMinima} (tenés ${Math.round(rep)}). Sube invirtiendo como ángel y con buenas salidas.`);
  const inversiones = st.tuyas.length + st.resultados.length;
  if (inversiones < 3) motivos.push(`Los inversores quieren ver que ya invertiste en al menos 3 startups (llevás ${inversiones}).`);
  if (st.fondos.some((f) => f.estado === 'levantando')) motivos.push('Ya estás levantando un fondo.');
  const activo = st.fondos.find((f) => f.estado === 'invirtiendo');
  if (activo && activo.invertidoUSD < activo.tamanoUSD * 0.6) motivos.push(`Tu fondo ${activo.nombre} todavía no invirtió el 60% de su plata: nadie te da otro antes.`);
  return { ok: motivos.length === 0, motivos };
}

export function levantarFondo(p: EstadoPartida, az: EstadoAzar, metaUSD: number): Resultado {
  const req = requisitosFondo(p);
  if (!req.ok) return { ok: false, mensaje: req.motivos[0] };
  if (!(metaUSD >= 5_000_000)) return { ok: false, mensaje: 'Un fondo de menos de US$ 5 M no tiene sentido: no alcanza para pagar el equipo.' };
  const st = estadoStartups(p);
  const costoUSD = limitar(metaUSD * 0.004, FONDO.costoLevantar[0], FONDO.costoLevantar[1]);
  const aporteMeta = usdATuMoneda(p, metaUSD * FONDO.aporte + costoUSD);
  if (p.fundador.caja < aporteMeta) return { ok: false, mensaje: `Necesitás tener a mano ${formatoMoneda(aporteMeta, monedaDe(p.fundador.pais))}: el ${formatoPorcentaje(FONDO.aporte, 0)} que ponés vos más los abogados y viajes.` };
  moverCaja(p, -usdATuMoneda(p, costoUSD), 'inversiones');
  const numero = st.fondos.length + 1;
  const apellido = p.fundador.nombre.split(' ').slice(-1)[0];
  const romano = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][numero - 1] ?? String(numero);
  const meses = enteroEntre(az, FONDO.mesesLevantar[0], FONDO.mesesLevantar[1]);
  st.fondos.push({
    id: `fondo${numero}`,
    nombre: `${apellido} ${elegir(az, NOMBRES_FONDO)} ${romano}`,
    numero,
    estado: 'levantando',
    metaUSD,
    tamanoUSD: 0,
    desde: p.semana,
    cierre: p.semana + Math.round(meses * SEMANAS_POR_MES),
    finInversion: 0,
    fin: 0,
    cajaUSD: 0,
    invertidoUSD: 0,
    distribuidoUSD: 0,
    carryUSD: 0,
    comisionesUSD: 0,
    automatico: true,
    tenencias: [],
    aporteCosto: 0,
    historial: [],
  });
  return { ok: true, mensaje: `Saliste a levantar un fondo de ${usdCorto(metaUSD)}. En unos ${meses} meses sabés cuánto conseguiste. Pagaste ${usdCorto(costoUSD)} de abogados y viajes.` };
}

function cerrarLevantamiento(p: EstadoPartida, az: EstadoAzar, f: FondoPropio): Suceso[] {
  const maximo = tamanoMaximoFondo(p);
  const st = estadoStartups(p);
  const anteriores = st.fondos.filter((x) => x !== f && x.tamanoUSD > 0);
  const historia = anteriores.length > 0 ? limitar(multiploFondo(p, anteriores[anteriores.length - 1]) / 1.5, 0.5, 1.4) : 1;
  const ratio = maximo > 0 ? Math.min(1.1, maximo / f.metaUSD) : 0.2;
  const fraccion = limitar((0.35 + 0.65 * ratio) * historia * limitar(humor(p, 'US'), 0.6, 1.3) + 0.1 * normal(az), 0, 1.15);
  const moneda = monedaDe(p.fundador.pais);
  if (fraccion < 0.4) {
    f.estado = 'fracasado';
    st.reputacion = limitar(st.reputacion - 3, 0, 100);
    return [{ tipo: 'alerta', titulo: `No se pudo armar ${f.nombre}`, texto: `Solo conseguiste compromisos por ${usdCorto(f.metaUSD * fraccion)} de los ${usdCorto(f.metaUSD)} que buscabas: no alcanza para arrancar. Los inversores te ven todavía muy verde (o el clima no ayuda).`, frena: false }];
  }
  let tamano = f.metaUSD * Math.min(1.1, fraccion);
  // Tu parte la ponés de tu bolsillo; si no te alcanza, el fondo se achica a lo que podés acompañar.
  const puedo = tuMonedaAUSD(p, Math.max(0, p.fundador.caja)) / FONDO.aporte;
  tamano = Math.min(tamano, puedo);
  if (tamano < 5_000_000) {
    f.estado = 'fracasado';
    return [{ tipo: 'alerta', titulo: `No se pudo armar ${f.nombre}`, texto: `No tenés la plata para poner tu ${formatoPorcentaje(FONDO.aporte, 0)} del fondo.`, frena: false }];
  }
  const aporte = usdATuMoneda(p, tamano * FONDO.aporte);
  moverCaja(p, -aporte, 'inversiones');
  f.aporteCosto = aporte;
  f.tamanoUSD = tamano;
  f.cajaUSD = tamano;
  f.estado = 'invirtiendo';
  f.cierre = p.semana;
  f.finInversion = p.semana + FONDO.aniosInversion * 52;
  f.fin = p.semana + FONDO.aniosVida * 52;
  st.reputacion = limitar(st.reputacion + 3, 0, 100);
  return [{
    tipo: 'logro',
    titulo: `Cerraste ${f.nombre}: ${usdCorto(tamano)}`,
    texto: `Tenés ${FONDO.aniosInversion} años para invertirlo y ${FONDO.aniosVida} para devolverlo. Cobrás ${formatoPorcentaje(FONDO.comision, 0)} por año de comisión (menos el costo del equipo) y ${formatoPorcentaje(FONDO.carry, 0)} de las ganancias. Pusiste ${formatoMoneda(aporte, moneda)} (tu ${formatoPorcentaje(FONDO.aporte, 0)}).`,
    frena: false,
  }];
}

/** Invertir con tu fondo en una ronda a la que lo invitaron. */
export function invertirConFondo(p: EstadoPartida, id: string, montoUSD: number): Resultado {
  const s = startup(p, id);
  if (!s || s.estado !== 'activa' || !s.ronda) return { ok: false, mensaje: 'Esa startup no tiene una ronda abierta.' };
  if (!s.ronda.paraFondo) return { ok: false, mensaje: 'No invitaron a tu fondo a esta ronda.' };
  const f = fondoParaInvertir(p, id);
  if (!f) return { ok: false, mensaje: 'No tenés un fondo invirtiendo.' };
  const c = cupoRonda(p, s, true);
  if (!(montoUSD >= c.minimoUSD)) return { ok: false, mensaje: `El cheque mínimo del fondo es ${usdCorto(c.minimoUSD)}.` };
  if (montoUSD > c.maximoUSD + 1) return { ok: false, mensaje: `En esta ronda tu fondo puede poner hasta ${usdCorto(c.maximoUSD)}.` };
  if (montoUSD > disponibleFondo(p, f) + 1) return { ok: false, mensaje: `Al fondo le quedan ${usdCorto(disponibleFondo(p, f))} para invertir (el resto se guarda para las comisiones).` };
  aplicarInversionFondo(p, f, s, montoUSD);
  return { ok: true, mensaje: `${f.nombre} puso ${usdCorto(montoUSD)} en ${s.nombre}.` };
}

function aplicarInversionFondo(p: EstadoPartida, f: FondoPropio, s: Startup, montoUSD: number): void {
  const acciones = montoUSD / (s.ronda!.preUSD / s.acciones);
  const t = f.tenencias.find((x) => x.startupId === s.id);
  if (t) {
    t.acciones += acciones;
    t.invertidoUSD += montoUSD;
  } else f.tenencias.push({ startupId: s.id, acciones, invertidoUSD: montoUSD, semana: p.semana });
  f.cajaUSD -= montoUSD;
  f.invertidoUSD += montoUSD;
  s.ronda!.fondoUSD += montoUSD;
  anotar(s, p.semana, `${f.nombre} puso ${usdCorto(montoUSD)}.`);
}

export function cambiarAutomatico(p: EstadoPartida, fondoId: string, automatico: boolean): Resultado {
  const f = p.startups?.fondos.find((x) => x.id === fondoId);
  if (!f) return { ok: false, mensaje: 'No encontré ese fondo.' };
  f.automatico = automatico;
  return { ok: true, mensaje: automatico ? 'El equipo del fondo va a invertir solo en las rondas a las que lo invitan.' : 'El fondo solo invierte cuando vos decidís.' };
}

/** El equipo del fondo elige: mira cómo crecen (no sabe cuán buenas son de verdad) y pone un cheque parejo. */
function invertirSolo(p: EstadoPartida, az: EstadoAzar, f: FondoPropio): void {
  if (!f.automatico) return;
  for (const s of p.startups!.lista) {
    const r = s.ronda;
    if (!r || s.estado !== 'activa' || !r.paraFondo || r.fondoUSD > 0) continue;
    if (f.estado !== 'invirtiendo' && !f.tenencias.some((t) => t.startupId === s.id)) continue;
    const yaTiene = f.tenencias.find((t) => t.startupId === s.id);
    const c = cupoRonda(p, s, true);
    const disponible = disponibleFondo(p, f);
    if (c.maximoUSD < c.minimoUSD || disponible < c.minimoUSD) continue;
    let monto: number;
    if (yaTiene) {
      // Seguir poniendo en las que andan bien; en las rondas para abajo, solo a veces.
      if (r.baja && !sucede(az, 0.3)) continue;
      if (s.crecimiento < 0.3 && !sucede(az, 0.4)) continue;
      monto = c.proRataUSD;
    } else {
      // Ritmo: un fondo reparte sus inversiones nuevas a lo largo de los años de inversión (y guarda para seguir poniendo).
      const avance = Math.min(1, (p.semana - f.cierre) / (FONDO.aniosInversion * 52) + 0.15);
      if (f.invertidoUSD > f.tamanoUSD * 0.7 * avance) continue;
      // Señales visibles: cuánto crece y lo que se ve del equipo (con ruido).
      const senal = s.crecimiento * 0.5 + s.calidad * 0.6 + 0.25 * normal(az);
      if (senal < 0.75) continue;
      monto = f.tamanoUSD / 30;
    }
    monto = Math.min(monto, c.maximoUSD, disponible);
    if (monto >= c.minimoUSD) aplicarInversionFondo(p, f, s, monto);
  }
}

function mesFondo(p: EstadoPartida, az: EstadoAzar, f: FondoPropio): Suceso[] {
  const sucesos: Suceso[] = [];
  if (f.estado === 'levantando') {
    if (p.semana >= f.cierre) sucesos.push(...cerrarLevantamiento(p, az, f));
    return sucesos;
  }
  if (f.estado !== 'invirtiendo' && f.estado !== 'cosechando') return sucesos;
  // Comisión del mes (sale de la plata del fondo) menos lo que cuesta el equipo.
  const base = f.estado === 'invirtiendo' ? f.tamanoUSD * FONDO.comision : f.tenencias.reduce((t, x) => t + x.invertidoUSD, 0) * FONDO.comisionDespues;
  const comision = Math.min(f.cajaUSD, base / 12);
  const equipo = (f.tamanoUSD * FONDO.costoEquipo * (f.estado === 'invirtiendo' ? 1 : 0.5)) / 12;
  f.cajaUSD -= comision;
  const neto = Math.max(0, comision - equipo);
  if (neto > 0) {
    f.comisionesUSD += neto;
    const bruto = usdATuMoneda(p, neto);
    const impuesto = redondear(bruto * PAISES[p.fundador.pais].impuestos.personal);
    moverCaja(p, bruto - impuesto, 'rentas');
  }
  invertirSolo(p, az, f);
  if (f.estado === 'invirtiendo' && p.semana >= f.finInversion) {
    f.estado = 'cosechando';
    sucesos.push({ tipo: 'mercado', titulo: `${f.nombre} terminó de invertir`, texto: `Ahora solo acompaña a las que ya tiene. Invirtió ${usdCorto(f.invertidoUSD)} de ${usdCorto(f.tamanoUSD)}.`, frena: false });
  }
  if (p.semana >= f.fin) {
    // Al terminar su vida, lo que queda se vende a otro fondo con descuento.
    let venta = 0;
    for (const t of f.tenencias) {
      const s = startup(p, t.startupId);
      if (s && s.estado === 'activa') venta += t.acciones * s.precioUSD * (1 - FONDO.descuentoFinal);
    }
    f.tenencias = [];
    venta += f.cajaUSD;
    f.cajaUSD = 0;
    if (venta > 0) sucesos.push(...distribuir(p, f, venta, 'la venta de lo que le quedaba al cerrar'));
    f.estado = 'cerrado';
    const m = (f.distribuidoUSD + f.carryUSD) / Math.max(1, f.tamanoUSD);
    const st = estadoStartups(p);
    st.reputacion = limitar(st.reputacion + limitar((m - 1.2) * 15, -15, 20), 0, 100);
    sucesos.push({ tipo: m >= 1.5 ? 'logro' : 'mercado', titulo: `Cerró ${f.nombre}`, texto: `Devolvió ${formatoNumero(m, 2)} veces la plata de sus inversores. Cobraste ${usdCorto(f.carryUSD)} de carry y ${usdCorto(f.comisionesUSD)} de comisiones netas en total.`, frena: false });
  }
  return sucesos;
}

// ---------------- El mes de las startups ----------------

/** Crea el mundo de startups al empezar (o al cargar una partida vieja). */
export function sembrarStartups(p: EstadoPartida, az: EstadoAzar): void {
  const st = estadoStartups(p);
  if (st.lista.length > 0) return;
  const reparto: [EtapaStartupId | null, number][] = [[null, 10], ['preseed', 10], ['seed', 10], ['serieA', 7], ['serieB', 5], ['serieC', 3], ['serieD', 2]];
  for (const [etapa, n] of reparto) {
    for (let i = 0; i < n; i++) {
      const s = crearStartup(p, az, sucede(az, 0.38) ? 'AR' : 'US', etapa);
      if (etapa === null) abrirRonda(p, az, s, false);
    }
  }
}

function crecer(p: EstadoPartida, az: EstadoAzar, s: Startup): void {
  const rubro = RUBROS_STARTUP.find((x) => x.rubro === s.rubro);
  const recesion = p.mundo.paises[s.pais].fase === 'recesion' ? 0.25 : 0;
  const etapaIdx = s.etapa === null ? -1 : ORDEN_STARTUP.indexOf(s.etapa);
  // Las chicas crecen más rápido (en porcentaje); las grandes, más despacio.
  const escala = limitar(1.2 - etapaIdx * 0.12, 0.5, 1.2);
  // Cuanto más grande, más cuesta crecer: el mercado se termina.
  const saturacion = 1 / (1 + s.arrUSD / 80_000_000);
  const g = ((0.05 + 1.8 * s.calidad ** 1.8) * escala * (rubro?.crecimiento ?? 1) * saturacion - recesion) * limitar(p.mundo.humorSoftware, 0.7, 1.3);
  if (s.arrUSD <= 0) {
    if (sucede(az, 0.12 + 0.2 * s.calidad)) {
      s.arrUSD = 15_000 + 60_000 * s.calidad * AJUSTE_PAIS_STARTUP[s.pais].valuacion;
      anotar(s, p.semana, 'Empezó a vender: primeros clientes que pagan.');
    }
    return;
  }
  const mensual = Math.pow(Math.max(0.2, 1 + g), 1 / 12) * Math.exp(0.05 * normal(az));
  s.arrUSD *= mensual;
  s.crecimiento = 0.9 * s.crecimiento + 0.1 * (Math.pow(mensual, 12) - 1);
}

function intentarRonda(p: EstadoPartida, az: EstadoAzar, s: Startup): Suceso[] {
  const etapa = siguienteEtapa(s);
  const e = ETAPAS_STARTUP[etapa];
  const esperado = e.arrEsperadoUSD * AJUSTE_PAIS_STARTUP[s.pais].valuacion;
  const traccion = esperado > 0 ? s.arrUSD / esperado : 0.5 + s.calidad;
  const prob = limitar((traccion - 0.35) * 0.9 + s.calidad * 0.35, 0.02, 0.97) * limitar(humor(p, s.pais), 0.5, 1.3);
  if (sucede(az, prob)) return abrirRonda(p, az, s, false);
  if (s.etapa !== null && sucede(az, 0.45)) return abrirRonda(p, az, s, true);
  return [];
}

export function semanaStartups(p: EstadoPartida): Suceso[] {
  const st = p.startups;
  if (!st) return [];
  const sucesos: Suceso[] = [];
  for (const s of st.lista) {
    if (s.estado === 'activa' && s.ronda && p.semana >= s.ronda.cierra) sucesos.push(...cerrarRonda(p, s));
  }
  return sucesos;
}

export function mesStartups(p: EstadoPartida, az: EstadoAzar): Suceso[] {
  const st = estadoStartups(p);
  if (st.lista.length === 0) sembrarStartups(p, az);
  const sucesos: Suceso[] = [];
  for (const s of st.lista) {
    if (s.estado !== 'activa') continue;
    crecer(p, az, s);
    if (s.ronda) continue;
    const e = s.etapa ? ETAPAS_STARTUP[s.etapa] : null;
    // Salidas: que la compren o que salga a bolsa (si le va bien).
    if (e && s.crecimiento > 0.15) {
      const h = humor(p, s.pais);
      // Las argentinas se venden con descuento (riesgo país), salvo que compre alguien de afuera.
      const ajusteSalida = s.pais === 'AR' ? 0.6 : 1;
      if (s.arrUSD > 40_000_000 && sucede(az, e.bolsa * h * (0.5 + s.calidad))) {
        sucesos.push(...terminar(p, s, 'bolsa', s.arrUSD * entre(az, e.multiploSalida[0], e.multiploSalida[1]) * limitar(h, 0.7, 1.4) * ajusteSalida));
        continue;
      }
      if (sucede(az, e.venta * h * (0.4 + s.calidad))) {
        sucesos.push(...terminar(p, s, 'vendida', Math.max(s.arrUSD * entre(az, e.multiploSalida[0], e.multiploSalida[1]) * limitar(h, 0.7, 1.4) * ajusteSalida, 1_000_000)));
        continue;
      }
    }
    // Se le acaba la plata: sale a buscar más tres meses antes.
    if (p.semana >= s.plataHasta - 13 && p.semana < s.plataHasta && sucede(az, 0.45)) {
      sucesos.push(...intentarRonda(p, az, s));
      continue;
    }
    if (p.semana >= s.plataHasta) {
      if (sucede(az, 0.35)) {
        // Los inversores ponen un puente para que llegue a la próxima ronda; a veces la venden barata.
        if (s.etapa && ORDEN_STARTUP.indexOf(s.etapa) >= 2 && sucede(az, 0.35)) {
          sucesos.push(...terminar(p, s, 'vendida', s.arrUSD * entre(az, 0.8, 2.5)));
          continue;
        }
        s.plataHasta = p.semana + 26;
        anotar(s, p.semana, 'Se quedaba sin plata: sus inversores pusieron un puente de seis meses.');
        continue;
      }
      sucesos.push(...terminar(p, s, 'cerro', 0));
    }
  }
  // Startups nuevas.
  for (const pais of ['US', 'AR'] as const) {
    const n = poisson(az, NUEVAS_POR_MES[pais] * limitar(humor(p, pais), 0.5, 1.5));
    for (let i = 0; i < n; i++) abrirRonda(p, az, crearStartup(p, az, pais, null), false);
  }
  for (const f of st.fondos) sucesos.push(...mesFondo(p, az, f));
  // Rondas nuevas a las que te invitaron (un aviso por mes, no uno por ronda).
  const invitaciones = st.lista.filter((s) => s.ronda && s.ronda.paraVos && !tenencia(p, s.id) && p.semana - s.ronda.desde < 5).length;
  if (invitaciones > 0 && st.tuyas.length + st.resultados.length < 40) {
    sucesos.push({ tipo: 'mercado', titulo: `${invitaciones === 1 ? 'Te invitaron a una ronda' : `Te invitaron a ${invitaciones} rondas`}`, texto: 'Startups que buscan plata y te ofrecen entrar como ángel. Las ves en la pantalla Startups.', frena: false });
  }
  // Olvidar las que terminaron hace más de dos años (si nadie tuyo las tiene).
  st.lista = st.lista.filter((s) => s.estado === 'activa' || p.semana - (s.fin ?? p.semana) < 104 || st.tuyas.some((t) => t.startupId === s.id));
  for (const f of st.fondos) {
    if (f.estado === 'invirtiendo' || f.estado === 'cosechando') {
      f.historial.push({ semana: p.semana, valorUSD: valorFondo(p, f), multiplo: multiploFondo(p, f) });
      if (f.historial.length > 160) f.historial.shift();
    }
  }
  return sucesos;
}

// ---------------- Para el balance ----------------

/** Lo que valen tus startups (con tu plata) a la valuación de su última ronda, en tu moneda. */
export function valorStartups(p: EstadoPartida): Centavos {
  let usd = 0;
  for (const t of p.startups?.tuyas ?? []) {
    const s = startup(p, t.startupId);
    if (s && s.estado === 'activa') usd += t.acciones * s.precioUSD;
  }
  return usdATuMoneda(p, usd);
}

/** Tu parte de tus fondos (el 2% que pusiste), en tu moneda. El carry recién cuenta cuando se cobra. */
export function valorTusFondos(p: EstadoPartida): Centavos {
  let usd = 0;
  for (const f of p.startups?.fondos ?? []) usd += tuParteFondo(p, f).parteUSD;
  return usdATuMoneda(p, usd);
}

/** En una quiebra personal se entregan tus startups. */
export function entregarStartups(p: EstadoPartida): Centavos {
  const v = valorStartups(p);
  if (p.startups) p.startups.tuyas = [];
  return v;
}
