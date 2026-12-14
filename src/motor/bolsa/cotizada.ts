// La vida de tu empresa en la bolsa: vender tus acciones (con bloqueo y ventanas), recomprar, emitir acciones nuevas,
// dividir o agrupar acciones, la proyección que das a los analistas, los fondos activistas y la bolsa que te saca si
// la acción se hunde. El precio semanal y los resultados trimestrales están en salida.ts (semanaCotizada).

import { ACTIVISTAS } from '../../datos/salidaBolsa';
import { MERCADOS_BOLSA } from '../../datos/bolsa';
import { PAISES } from '../../datos/paises';
import type { PaisId } from '../../datos/tipos';
import { mover } from '../contabilidad/libro';
import { deUSD, limitar, monedaDe, nuevoId } from '../contexto';
import { totalAcciones } from '../empresa/accionistas';
import { mesesDeCaja } from '../empresa/valuacion';
import { agregarTenencia, ORDINARIAS, venderSecundaria, votosFundador } from '../financiamiento/capital';
import { aprobacion } from '../financiamiento/directorio';
import { elegir, normal, sucede } from '../nucleo/azar';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Activista, Cotizacion, Empresa, EmpresaPublica, EstadoPartida, GuiaBolsa, PedidoActivista, Suceso } from '../tipos';
import { agregarPunto, dividir, sector, sectorDeRubro } from './mercado';
import { AJUSTE_GUIA, aBolsa, datosSalida, empresaPublicaDe, esperadoTrimestre, numerosBolsa, sincronizarCotizada } from './salida';

type Resultado = { ok: boolean; mensaje: string; pasos?: string[]; sucesos?: Suceso[] };

/** Quien tiene las acciones que se compran y venden todos los días. */
export const PUBLICO = 'Inversores de la bolsa';
/** Semanas después de los resultados en que la ventana para vender está abierta. */
const VENTANA_DESDE = 1;
const VENTANA_HASTA = 8;
/** Cuánto baja el precio por vender el 1% de la empresa de golpe (bolsa grande y bolsa chica). */
const IMPACTO_POR_FRACCION: Record<string, number> = { US: 1.2, AR: 4 };
/** Comisión del corredor en una venta grande (colocación en bloque). */
const COMISION_VENTA = 0.01;
/** Semanas que tiene la empresa para contestarle a un activista, y hasta la asamblea si hay pelea. */
const SEMANAS_RESPUESTA = 8;
const SEMANAS_ASAMBLEA = 8;

function cotizando(p: EstadoPartida, e: Empresa): { c: Cotizacion; pub: EmpresaPublica } | null {
  const c = e.financiamiento.cotizacion;
  const pub = empresaPublicaDe(p, e);
  return c && pub && pub.estado === 'cotiza' ? { c, pub } : null;
}

/** Acciones que están en manos de otros (no tuyas ni del pool): las que se compran en la bolsa. */
function accionesDeOtros(e: Empresa): number {
  return e.financiamiento.accionistas.filter((a) => a.tipo !== 'fundador' && a.tipo !== 'pool').reduce((t, a) => t + a.acciones, 0);
}

/** Saca acciones de los demás accionistas en proporción a lo que tienen (lo que se compra en la bolsa viene de todos). */
function tomarDeOtros(e: Empresa, acciones: number): number {
  const otros = e.financiamiento.accionistas.filter((a) => a.tipo !== 'fundador' && a.tipo !== 'pool' && a.acciones > 0);
  const total = otros.reduce((t, a) => t + a.acciones, 0);
  if (total <= 0) return 0;
  acciones = Math.min(acciones, total);
  let resto = acciones;
  otros.forEach((a, i) => {
    const n = i === otros.length - 1 ? Math.min(a.acciones, resto) : Math.min(a.acciones, resto, Math.round((acciones * a.acciones) / total));
    const costo = a.acciones > 0 ? redondear((a.aportado * n) / a.acciones) : 0;
    a.acciones -= n;
    a.aportado -= costo;
    resto -= n;
  });
  const tomadas = acciones - resto;
  e.financiamiento.accionistas = e.financiamiento.accionistas.filter((a) => a.acciones > 0 || a.tipo === 'fundador' || a.tipo === 'pool');
  return tomadas;
}

function capitalizacion(pub: EmpresaPublica): number {
  return pub.precio * pub.acciones;
}

// ---------------- Vender tus acciones ----------------

/** Si podés vender hoy: bloqueo después de salir y ventanas (no se vende cerca de los resultados). */
export function ventanaVenta(p: EstadoPartida, e: Empresa): { abierta: boolean; texto: string } {
  const x = cotizando(p, e);
  if (!x) return { abierta: false, texto: 'La empresa no cotiza.' };
  const { c, pub } = x;
  if (p.semana < c.lockUpHasta) return { abierta: false, texto: `Bloqueo (lock-up): no podés vender hasta dentro de ${c.lockUpHasta - p.semana} semanas.` };
  // Si ya no la manejás, no sabés los números antes que nadie: podés vender cuando quieras.
  if (e.estado === 'sinVos') return { abierta: true, texto: 'Ya no sos gerente: podés vender cuando quieras.' };
  const base = pub.ultimoResultado?.semana ?? c.semana;
  const desde = p.semana - base;
  if (desde >= VENTANA_DESDE && desde <= VENTANA_HASTA) return { abierta: true, texto: `Ventana abierta: podés vender ${VENTANA_HASTA - desde + 1} semanas más, hasta que se acerquen los próximos resultados.` };
  const faltan = desde < VENTANA_DESDE ? VENTANA_DESDE - desde : 13 - desde + VENTANA_DESDE;
  return { abierta: false, texto: `Ventana cerrada: los que manejan la empresa no pueden vender cerca de los resultados (saben los números antes que nadie). Se abre en ${faltan} semana${faltan === 1 ? '' : 's'}.` };
}

export interface SimulacionVenta {
  acciones: number;
  precioMedio: number; // moneda de la bolsa, por acción de la bolsa
  caida: number;
  bruto: Centavos; // moneda de la empresa
  comision: Centavos;
  impuesto: Centavos;
  neto: Centavos;
  parteDespues: number;
  pasos: string[];
}

/** Lo que pasaría si vendés esta parte de tus acciones (0 a 1). */
export function simularVenta(p: EstadoPartida, e: Empresa, parte: number): SimulacionVenta | null {
  const x = cotizando(p, e);
  const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  if (!x || !f || f.acciones <= 0) return null;
  const { c, pub } = x;
  const mb = PAISES[pub.pais].moneda;
  const me = monedaDe(e.pais);
  const total = totalAcciones(e);
  const acciones = Math.max(1, Math.min(f.acciones, Math.round(f.acciones * limitar(parte, 0, 1))));
  const fraccionEmpresa = acciones / total;
  const fraccionTuya = acciones / f.acciones;
  const k = IMPACTO_POR_FRACCION[pub.pais] ?? 4;
  // Vender mucho de golpe baja el precio (hay que encontrar compradores), y el mercado lo lee como una mala señal.
  const mecanico = Math.min(0.4, k * fraccionEmpresa);
  const senal = Math.min(0.15, 0.15 * fraccionTuya);
  const caida = Math.min(0.5, mecanico + senal);
  const precioMedio = pub.precio * (1 - mecanico / 2);
  const brutoBolsa = precioMedio * acciones * (c.factorAcciones ?? 1);
  const bruto = redondear(aBolsa(p, e, pub.pais, brutoBolsa, true));
  const comision = redondear(bruto * COMISION_VENTA);
  const costo = f.acciones > 0 ? (f.aportado * acciones) / f.acciones : 0;
  const tasa = PAISES[e.pais].impuestos.gananciasCapital;
  const impuesto = redondear(Math.max(0, bruto - comision - costo) * tasa);
  const neto = bruto - comision - impuesto;
  const parteDespues = (f.acciones - acciones) / total;
  const pasos = [
    `Vendés ${formatoNumero(acciones * (c.factorAcciones ?? 1))} acciones (${formatoPorcentaje(fraccionTuya, 0)} de las tuyas, ${formatoPorcentaje(fraccionEmpresa, 1)} de la empresa).`,
    `Hay que encontrar compradores: el precio baja mientras vendés (${formatoPorcentaje(mecanico, 1)}${pub.pais === 'AR' ? '; la bolsa porteña es chica y se nota más' : ''}). Precio promedio: ${formatoMoneda(redondear(precioMedio), mb, true)}.`,
    `El mercado se entera (se publica en el día) y lo lee como que no confiás en tu empresa: ${formatoPorcentaje(senal, 1)} más de caída.`,
    `Cobrás ${formatoMoneda(bruto, me)}, menos ${formatoMoneda(comision, me)} de comisión del corredor.`,
    `Impuesto a la ganancia (${formatoPorcentaje(tasa, 0)} sobre lo que ganaste frente a lo que habías puesto): ${formatoMoneda(impuesto, me)}.`,
    `Te quedan ${formatoMoneda(neto, me)} en tu bolsillo y el ${formatoPorcentaje(parteDespues, 1)} de la empresa.`,
  ];
  if (c.votoMultiple && parteDespues > 0) pasos.push(`Lo que vendés pasa a votar una vez por acción: tus votos bajan más rápido que tu parte.`);
  return { acciones, precioMedio, caida, bruto, comision, impuesto, neto, parteDespues, pasos };
}

/** `forzada`: la vende el banco que te prestó con esas acciones de garantía (no respeta ventanas ni bloqueo). */
export function venderEnBolsa(p: EstadoPartida, e: Empresa, parte: number, forzada = false): Resultado {
  const x = cotizando(p, e);
  if (!x) return { ok: false, mensaje: 'La empresa no cotiza.' };
  if (!(parte > 0 && parte <= 1)) return { ok: false, mensaje: 'Elegí qué parte de tus acciones vender.' };
  const v = ventanaVenta(p, e);
  if (!v.abierta && !forzada) return { ok: false, mensaje: v.texto };
  const sim = simularVenta(p, e, parte);
  if (!sim) return { ok: false, mensaje: 'No tenés acciones para vender.' };
  const { c, pub } = x;
  const antes = votosFundador(e);
  venderSecundaria(p, e, PUBLICO, undefined, sim.acciones, sim.bruto - sim.comision);
  const r = e.financiamiento.rondas[e.financiamiento.rondas.length - 1];
  r.tipo = 'ventaBolsa';
  r.detalle = `Vendiste ${formatoNumero(sim.acciones * (c.factorAcciones ?? 1))} acciones en la bolsa a ${formatoMoneda(redondear(sim.precioMedio), PAISES[pub.pais].moneda, true)} promedio. Te quedaron ${formatoMoneda(sim.neto, monedaDe(e.pais))} después de comisión e impuestos.`;
  pub.precio = Math.max(0.01, pub.precio * (1 - sim.caida));
  agregarPunto(pub.historial, p.semana, pub.precio, false);
  c.ventasFundador = [...(c.ventasFundador ?? []), { semana: p.semana, acciones: sim.acciones, monto: sim.bruto }].slice(-8);
  sincronizarCotizada(p, e);
  const despues = votosFundador(e);
  const pasos = [...sim.pasos];
  if (antes > 0.5 && despues <= 0.5) pasos.push('Ojo: ya no tenés la mayoría de los votos. El directorio y la asamblea pueden decidir sin vos.');
  return {
    ok: true,
    mensaje: `Vendiste acciones por ${formatoMoneda(sim.bruto, monedaDe(e.pais))}: te quedan ${formatoMoneda(sim.neto, monedaDe(e.pais))} después de comisión e impuestos. La acción cae ${formatoPorcentaje(sim.caida, 1)}.`,
    pasos,
    sucesos: [{ tipo: 'mercado', titulo: `El fundador de ${e.nombre} vende acciones`, texto: `Se publicó tu venta: ${formatoPorcentaje(sim.acciones / (sim.acciones + (e.financiamiento.accionistas.find((a) => a.tipo === 'fundador')?.acciones ?? 0)), 0)} de lo que tenías. La acción de ${pub.ticker} cae ${formatoPorcentaje(sim.caida, 1)}.`, frena: false, pasos }],
  };
}

// ---------------- Recompra de acciones ----------------

/** Lo máximo que se puede usar para recomprar: la caja menos seis meses de lo que consume la empresa. */
export function maximoRecompra(e: Empresa): Centavos {
  const caja = Math.max(0, e.libro.saldos.caja);
  const reserva = mesesDeCaja(e).consumoMensual * 6;
  return Math.max(0, redondear(Math.min(caja * 0.8, caja - reserva)));
}

export function simularRecompra(p: EstadoPartida, e: Empresa, monto: Centavos): { acciones: number; precio: number; suba: number; parteDespues: number; pasos: string[] } | null {
  const x = cotizando(p, e);
  if (!x) return null;
  const { c, pub } = x;
  const precio = pub.precio * 1.02;
  const porAccion = aBolsa(p, e, pub.pais, precio * (c.factorAcciones ?? 1), true);
  const acciones = Math.min(accionesDeOtros(e), Math.floor(monto / Math.max(1e-9, porAccion)));
  const total = totalAcciones(e);
  const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  const parteDespues = f ? f.acciones / Math.max(1, total - acciones) : 0;
  const fraccionCap = aBolsa(p, e, pub.pais, monto) / Math.max(1, capitalizacion(pub));
  const suba = Math.min(0.06, 0.02 + fraccionCap * 0.3);
  const mb = PAISES[pub.pais].moneda;
  return {
    acciones,
    precio,
    suba,
    parteDespues,
    pasos: [
      `La empresa compra ${formatoNumero(acciones * (c.factorAcciones ?? 1))} acciones a unos ${formatoMoneda(redondear(precio), mb, true)} (un poco más que hoy: comprar sube el precio) y las anula.`,
      `Quedan menos acciones: cada una es dueña de una parte más grande. La tuya pasa a ${formatoPorcentaje(parteDespues, 1)}.`,
      `El mercado lo lee como que la empresa cree que su acción está barata: +${formatoPorcentaje(suba, 1)}. Pero esa plata ya no está para crecer.`,
    ],
  };
}

export function recomprarAcciones(p: EstadoPartida, e: Empresa, monto: Centavos, motivo = 'Recompra de acciones en la bolsa'): Resultado {
  const x = cotizando(p, e);
  if (!x) return { ok: false, mensaje: 'La empresa no cotiza.' };
  const me = monedaDe(e.pais);
  monto = redondear(monto);
  if (!(monto > 0)) return { ok: false, mensaje: 'Elegí cuánto usar.' };
  const max = maximoRecompra(e);
  if (monto > max) return { ok: false, mensaje: `Como mucho podés usar ${formatoMoneda(max, me)}: hay que dejar en la caja al menos seis meses de lo que gasta la empresa.` };
  const ap = aprobacion(p, e, 'dividendos');
  if (ap && !ap.aprobado) return { ok: false, mensaje: ap.texto.replace('los dividendos', 'la recompra').replace('El directorio aprobó el reparto', 'El directorio aprobó la recompra') };
  const sim = simularRecompra(p, e, monto);
  if (!sim || sim.acciones <= 0) return { ok: false, mensaje: 'No alcanza para comprar ni una acción.' };
  const { c, pub } = x;
  const tomadas = tomarDeOtros(e, sim.acciones);
  const pagado = redondear(tomadas * aBolsa(p, e, pub.pais, sim.precio * (c.factorAcciones ?? 1), true));
  mover(e.libro, p.semana, motivo, 'capital', 'caja', pagado, 'financiacion');
  e.financiamiento.rondas.push({ id: nuevoId(p, 'r'), tipo: 'recompra', semana: p.semana, monto: pagado, accionesNuevas: -tomadas, precioPorAccion: pagado / Math.max(1, tomadas), preMoney: 0, postMoney: 0, detalle: `${motivo}: ${formatoNumero(tomadas * (c.factorAcciones ?? 1))} acciones por ${formatoMoneda(pagado, me)}.` });
  pub.precio *= 1 + sim.suba;
  sincronizarCotizada(p, e);
  return { ok: true, mensaje: `La empresa recompró acciones por ${formatoMoneda(pagado, me)}. Tu parte sube a ${formatoPorcentaje(sim.parteDespues, 1)} y la acción ${formatoPorcentaje(sim.suba, 1)}.`, pasos: sim.pasos };
}

// ---------------- Emitir acciones nuevas ----------------

export function simularEmision(p: EstadoPartida, e: Empresa, fraccion: number): { nuevas: number; precio: number; monto: Centavos; comision: Centavos; caida: number; parteDespues: number; pasos: string[] } | null {
  const x = cotizando(p, e);
  if (!x) return null;
  const { c, pub } = x;
  const D = datosSalida(pub.pais);
  const total = totalAcciones(e);
  const nuevas = Math.max(1, Math.round((total * fraccion) / (1 - fraccion)));
  const precio = pub.precio * (1 - D.emision.descuento);
  const monto = redondear(aBolsa(p, e, pub.pais, precio * nuevas * (c.factorAcciones ?? 1), true));
  const comision = redondear(monto * D.emision.comision);
  // Con descuento y más acciones en venta, el precio baja (más si la empresa pierde plata: el mercado sospecha que la necesita).
  const caida = D.emision.descuento * 0.6 + (pub.margen < 0 ? 0.03 : 0);
  const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  const parteDespues = f ? f.acciones / (total + nuevas) : 0;
  const mb = PAISES[pub.pais].moneda;
  const me = monedaDe(e.pais);
  return {
    nuevas,
    precio,
    monto,
    comision,
    caida,
    parteDespues,
    pasos: [
      `Se emiten ${formatoNumero(nuevas * (c.factorAcciones ?? 1))} acciones nuevas (${formatoPorcentaje(fraccion, 1)} de la empresa después) a ${formatoMoneda(redondear(precio), mb, true)}: ${formatoPorcentaje(D.emision.descuento, 0)} menos que hoy, para que las compren rápido.`,
      `Entran ${formatoMoneda(monto, me)}, menos ${formatoMoneda(comision, me)} de los bancos (${formatoPorcentaje(D.emision.comision, 1)}).`,
      `Tu parte baja a ${formatoPorcentaje(parteDespues, 1)}.`,
      `La acción cae ${formatoPorcentaje(caida, 1)} (el descuento${pub.margen < 0 ? ', y como la empresa pierde plata, el mercado sospecha que la necesita' : ''}).`,
    ],
  };
}

export function emitirEnBolsa(p: EstadoPartida, e: Empresa, fraccion: number): Resultado {
  const x = cotizando(p, e);
  if (!x) return { ok: false, mensaje: 'La empresa no cotiza.' };
  if (!(fraccion >= 0.02 && fraccion <= 0.25)) return { ok: false, mensaje: 'Las acciones nuevas tienen que ser entre el 2% y el 25% de la empresa.' };
  const { c, pub } = x;
  const humor = p.mundo.paises[pub.pais].humorInversor;
  if (humor < 0.6) return { ok: false, mensaje: 'Los bancos no consiguen compradores: con este ánimo del mercado nadie quiere acciones nuevas. Esperá a que mejore.' };
  if (pub.precio < c.precioSalida * 0.25) return { ok: false, mensaje: 'La acción cayó demasiado desde la salida: los bancos no se animan a colocar acciones nuevas.' };
  const ap = aprobacion(p, e, 'acciones');
  if (ap && !ap.aprobado) return { ok: false, mensaje: ap.texto };
  const sim = simularEmision(p, e, fraccion)!;
  const me = monedaDe(e.pais);
  agregarTenencia(p, e, { nombre: PUBLICO, tipo: 'inversor', acciones: sim.nuevas, aportado: sim.monto, clase: ORDINARIAS });
  mover(e.libro, p.semana, 'Emisión de acciones nuevas en la bolsa', 'caja', 'capital', sim.monto - sim.comision, 'financiacion');
  e.financiamiento.rondas.push({ id: nuevoId(p, 'r'), tipo: 'emision', semana: p.semana, monto: sim.monto - sim.comision, accionesNuevas: sim.nuevas, precioPorAccion: sim.monto / sim.nuevas, preMoney: 0, postMoney: 0, detalle: `Emisión en la bolsa: ${formatoMoneda(sim.monto, me)} por el ${formatoPorcentaje(fraccion, 1)} (${formatoMoneda(sim.comision, me)} de comisión).`, inversores: [PUBLICO] });
  pub.precio = Math.max(0.01, pub.precio * (1 - sim.caida));
  sincronizarCotizada(p, e);
  return { ok: true, mensaje: `Entraron ${formatoMoneda(sim.monto - sim.comision, me)} a la caja. Tu parte baja a ${formatoPorcentaje(sim.parteDespues, 1)} y la acción cae ${formatoPorcentaje(sim.caida, 1)}.`, pasos: sim.pasos };
}

// ---------------- Split ----------------

export const FACTORES_SPLIT = [10, 5, 4, 3, 2, 0.5, 0.2, 0.1];

export function dividirAcciones(p: EstadoPartida, e: Empresa, factor: number): Resultado {
  const x = cotizando(p, e);
  if (!x) return { ok: false, mensaje: 'La empresa no cotiza.' };
  if (!FACTORES_SPLIT.includes(factor)) return { ok: false, mensaje: 'Factor inválido.' };
  const { c, pub } = x;
  const mb = PAISES[pub.pais].moneda;
  const nuevo = pub.precio / factor;
  if (factor > 1 && aBolsa(p, e, pub.pais, nuevo) / 100 / p.mundo.paises[e.pais].tipoDeCambio < 1) return { ok: false, mensaje: 'Cada acción quedaría valiendo menos de un dólar: dividí menos.' };
  dividir(pub, factor);
  c.factorAcciones = (c.factorAcciones ?? 1) * factor;
  c.precioSalida /= factor;
  if (c.maximo) c.maximo /= factor;
  // No cambia lo que vale la empresa; pero dividir se lee como confianza y agrupar como un problema.
  const mov = factor > 1 ? 0.01 : -0.04;
  pub.precio *= 1 + mov;
  const texto = factor > 1
    ? `Cada acción pasa a ser ${factor}: ahora valen ${formatoMoneda(redondear(pub.precio), mb, true)}. La empresa vale lo mismo, pero a muchos pequeños inversores les gusta comprar acciones más baratas (+${formatoPorcentaje(mov, 0)}).`
    : `Cada ${formatoNumero(1 / factor)} acciones pasan a ser una: ahora valen ${formatoMoneda(redondear(pub.precio), mb, true)}. Sirve para no quedar debajo del mínimo de la bolsa, pero el mercado lo lee como una señal de problemas (${formatoPorcentaje(mov, 0)}).`;
  return { ok: true, mensaje: texto };
}

// ---------------- Proyección (guidance) ----------------

export const NOMBRE_GUIA: Record<GuiaBolsa, string> = { prudente: 'Prudente', realista: 'Realista', optimista: 'Optimista' };
export const TEXTO_GUIA: Record<GuiaBolsa, string> = {
  prudente: 'Prometés menos de lo que creés que vas a hacer. La acción baja un poco hoy, pero es más fácil superar lo esperado.',
  realista: 'Decís lo que de verdad esperás. Los analistas esperan lo que muestran tus números.',
  optimista: 'Prometés más. La acción sube hoy, pero si no llegás, la caída es más fuerte.',
};

export function cambiarGuia(p: EstadoPartida, e: Empresa, guia: GuiaBolsa): Resultado {
  const x = cotizando(p, e);
  if (!x) return { ok: false, mensaje: 'La empresa no cotiza.' };
  if (!(guia in AJUSTE_GUIA)) return { ok: false, mensaje: 'Proyección inválida.' };
  const { c, pub } = x;
  const actual = c.guia ?? 'realista';
  if (guia === actual) return { ok: false, mensaje: 'Ya es tu proyección.' };
  if (c.guiaSemana != null && p.semana - c.guiaSemana < 13) return { ok: false, mensaje: 'Cambiaste la proyección hace menos de un trimestre: cambiarla seguido hace que nadie te crea.' };
  const antes = pub.esperado;
  c.guia = guia;
  c.guiaSemana = p.semana;
  pub.esperado = esperadoTrimestre(p, pub, guia);
  const mov = (AJUSTE_GUIA[guia] - AJUSTE_GUIA[actual]) * 0.3;
  pub.precio = Math.max(0.01, pub.precio * (1 + mov));
  const mb = PAISES[pub.pais].moneda;
  return {
    ok: true,
    mensaje: `Nueva proyección: ${NOMBRE_GUIA[guia].toLowerCase()}. Los analistas pasan de esperar ${formatoMonedaCorto(antes, mb)} a ${formatoMonedaCorto(pub.esperado, mb)} el próximo trimestre; la acción ${mov >= 0 ? 'sube' : 'baja'} ${formatoPorcentaje(Math.abs(mov), 1)}.`,
  };
}

// ---------------- Dividendos ----------------

/** Cuando una empresa que cotiza reparte dividendos: el precio baja lo repartido por acción y queda en el historial. */
export function dividendoCotizada(p: EstadoPartida, e: Empresa, monto: Centavos): void {
  const x = cotizando(p, e);
  if (!x) return;
  const { pub } = x;
  const porAccion = aBolsa(p, e, pub.pais, monto) / Math.max(1, pub.acciones);
  pub.dividendos = [...pub.dividendos, porAccion].slice(-4);
  pub.precio = Math.max(0.01, pub.precio - porAccion);
  sincronizarCotizada(p, e);
}

// ---------------- Activistas ----------------

const NOMBRE_PEDIDO: Record<PedidoActivista, string> = {
  recompra: 'que la empresa use la plata que tiene quieta para recomprar acciones',
  costos: 'que recortes gastos hasta ganar lo que ganan las del sector',
  directorio: 'dos lugares en el directorio para cambiar la estrategia',
};

/** Qué tan atractiva es la empresa para un activista (y qué pediría). */
function miradaActivista(p: EstadoPartida, e: Empresa, c: Cotizacion, pub: EmpresaPublica): { prob: number; pedido: PedidoActivista; motivos: string[] } {
  const S = sector(sectorDeRubro(e.rubro));
  const n = numerosBolsa(p, e);
  const caida = c.maximo ? 1 - pub.precio / c.maximo : 0;
  const cap = capitalizacion(pub);
  const cajaSobreValor = aBolsa(p, e, pub.pais, n.caja) / Math.max(1, cap);
  const brecha = S.margen - n.margen;
  const motivos: string[] = [];
  let prob = 0.004;
  if (caida > 0.3) {
    prob += 0.05 * (caida - 0.3);
    motivos.push(`la acción cayó ${formatoPorcentaje(caida, 0)} desde su mejor momento`);
  }
  if (brecha > 0.05 && n.ventas > 0) {
    prob += 0.01;
    motivos.push(`gana ${formatoPorcentaje(Math.max(0, n.margen), 0)} de lo que vende y las del sector ${formatoPorcentaje(S.margen, 0)}`);
  }
  if (cajaSobreValor > 0.25) {
    prob += 0.012;
    motivos.push(`la caja es ${formatoPorcentaje(cajaSobreValor, 0)} de lo que vale en la bolsa`);
  }
  // Si controlás los votos, casi no vale la pena: no pueden ganar una asamblea.
  if (votosFundador(e) > 0.5) prob *= 0.15;
  const pedido: PedidoActivista = cajaSobreValor > 0.25 ? 'recompra' : brecha > 0.05 ? 'costos' : 'directorio';
  return { prob: Math.min(0.05, prob), pedido, motivos };
}

function llegaActivista(p: EstadoPartida, e: Empresa, c: Cotizacion, pub: EmpresaPublica): Suceso[] {
  if (c.activista || p.semana - c.semana < 26) return [];
  const m = miradaActivista(p, e, c, pub);
  if (m.motivos.length === 0 || !sucede(p.azar.bolsa, m.prob)) return [];
  const opciones = ACTIVISTAS.filter((a) => a.paises.includes(pub.pais));
  const fondo = elegir(p.azar.bolsa, opciones);
  const fraccion = limitar(0.05 + Math.abs(normal(p.azar.bolsa)) * 0.02, 0.04, 0.1);
  const acciones = tomarDeOtros(e, Math.round(totalAcciones(e) * fraccion));
  if (acciones <= 0) return [];
  const pagado = redondear(aBolsa(p, e, pub.pais, pub.precio * acciones * (c.factorAcciones ?? 1), true));
  agregarTenencia(p, e, { nombre: fondo.nombre, tipo: 'inversor', acciones, aportado: pagado, clase: ORDINARIAS });
  const act: Activista = { nombre: fondo.nombre, fraccion: acciones / totalAcciones(e), semana: p.semana, pedido: m.pedido, hasta: p.semana + SEMANAS_RESPUESTA, estado: 'pide' };
  c.activista = act;
  // El mercado suele festejar: alguien va a sacudir a la empresa.
  pub.precio *= 1.05;
  return [
    {
      tipo: 'alerta',
      titulo: `Un fondo activista compró el ${formatoPorcentaje(act.fraccion, 1)} de ${e.nombre}`,
      texto: `${fondo.nombre} (${fondo.estilo.toLowerCase()}) pide ${NOMBRE_PEDIDO[act.pedido]}. Dice que ${m.motivos.join(' y ')}. La acción sube 5%. Tenés ${SEMANAS_RESPUESTA} semanas para contestar en Financiamiento → En la bolsa; si no, lleva la pelea a la asamblea de accionistas.`,
      frena: true,
    },
  ];
}

/** Votos que apoyarían a la gerencia en una asamblea contra el activista. */
export function apoyoEnAsamblea(p: EstadoPartida, e: Empresa): { apoyo: number; pasos: string[] } {
  const x = cotizando(p, e);
  if (!x) return { apoyo: 0, pasos: [] };
  const { c, pub } = x;
  const tuyos = votosFundador(e);
  const act = c.activista;
  const fAct = act?.fraccion ?? 0;
  const resto = Math.max(0, 1 - tuyos - fAct);
  const desempeno = c.maximo ? pub.precio / c.maximo : 1;
  const conf = e.financiamiento.directorio.confianza;
  const simpatia = limitar(0.25 + 0.4 * desempeno + 0.004 * (conf - 50), 0.1, 0.85);
  const apoyo = tuyos + resto * simpatia;
  return {
    apoyo,
    pasos: [
      `Tus votos: ${formatoPorcentaje(tuyos, 1)}${c.votoMultiple ? ' (con el voto múltiple)' : ''}.`,
      `${act?.nombre ?? 'El activista'}: ${formatoPorcentaje(fAct, 1)}.`,
      `El resto (${formatoPorcentaje(resto, 0)}) vota según cómo le fue: la acción está al ${formatoPorcentaje(desempeno, 0)} de su mejor precio y la confianza del directorio en ${formatoNumero(conf, 0)}/100 → te apoyaría el ${formatoPorcentaje(simpatia, 0)}.`,
      `Votos a tu favor: ${formatoPorcentaje(apoyo, 1)} (hace falta más de la mitad).`,
    ],
  };
}

function costoPelea(p: EstadoPartida, e: Empresa, pais: PaisId): Centavos {
  return deUSD(p, e.pais, pais === 'US' ? 3_000_000 : 250_000);
}

function sumarDirectoresActivista(p: EstadoPartida, e: Empresa, nombre: string, cantidad: number): void {
  for (let i = 0; i < cantidad; i++) {
    e.financiamiento.directorio.directores.push({ id: nuevoId(p, 'dir'), nombre: `${i === 0 ? 'Socia' : 'Socio'} de ${nombre}`, rol: 'inversor', desde: p.semana });
  }
}

/** Respuesta al activista: aceptar lo que pide, o pelear en la asamblea. */
export function responderActivista(p: EstadoPartida, e: Empresa, respuesta: 'aceptar' | 'pelear'): Resultado {
  const x = cotizando(p, e);
  if (!x || !x.c.activista) return { ok: false, mensaje: 'No hay ningún activista esperando respuesta.' };
  const { c, pub } = x;
  const act = c.activista!;
  if (act.estado !== 'pide') return { ok: false, mensaje: 'Ya le contestaste.' };
  const me = monedaDe(e.pais);
  if (respuesta === 'pelear') {
    const costo = costoPelea(p, e, pub.pais);
    mover(e.libro, p.semana, `Abogados y asesores para la asamblea contra ${act.nombre}`, 'gastosGenerales', 'caja', Math.min(costo, Math.max(0, e.libro.saldos.caja)));
    act.estado = 'pelea';
    act.asamblea = p.semana + SEMANAS_ASAMBLEA;
    return { ok: true, mensaje: `Vas a la pelea: en ${SEMANAS_ASAMBLEA} semanas vota la asamblea. Abogados, asesores y campaña cuestan ${formatoMoneda(costo, me)}.`, pasos: apoyoEnAsamblea(p, e).pasos };
  }
  switch (act.pedido) {
    case 'recompra': {
      const monto = redondear(maximoRecompra(e) * 0.6);
      if (monto <= 0) return { ok: false, mensaje: 'La empresa no tiene caja libre para recomprar.' };
      const r = recomprarAcciones(p, e, monto, `Recompra acordada con ${act.nombre}`);
      if (!r.ok) return r;
      act.estado = 'acuerdo';
      act.compromiso = { hasta: p.semana + 26 };
      return { ok: true, mensaje: `Aceptaste: ${r.mensaje} ${act.nombre} se queda unos meses mirando y después vende.`, pasos: r.pasos };
    }
    case 'costos': {
      const objetivo = Math.min(sector(sectorDeRubro(e.rubro)).margen, numerosBolsa(p, e).margen + 0.06);
      act.estado = 'acuerdo';
      act.compromiso = { hasta: p.semana + 52, margen: objetivo };
      return { ok: true, mensaje: `Aceptaste: te comprometés a ganar al menos ${formatoPorcentaje(objetivo, 0)} de lo que vendés dentro de un año. Si no llegás, ${act.nombre} vuelve con todo a la asamblea.` };
    }
    case 'directorio': {
      sumarDirectoresActivista(p, e, act.nombre, 2);
      e.financiamiento.directorio.confianza = limitar(e.financiamiento.directorio.confianza - 5, 0, 100);
      act.estado = 'acuerdo';
      act.compromiso = { hasta: p.semana + 104 };
      return { ok: true, mensaje: `Aceptaste: ${act.nombre} suma dos directores. Van a mirar todo con lupa (la confianza del directorio baja 5).` };
    }
  }
}

/** Cada semana: plazos del activista (respuesta, asamblea, compromisos). */
function semanaActivista(p: EstadoPartida, e: Empresa, c: Cotizacion, pub: EmpresaPublica): Suceso[] {
  const act = c.activista;
  if (!act) return [];
  if (act.estado === 'pide' && p.semana >= act.hasta) {
    const costo = costoPelea(p, e, pub.pais);
    mover(e.libro, p.semana, `Abogados y asesores para la asamblea contra ${act.nombre}`, 'gastosGenerales', 'caja', Math.min(costo, Math.max(0, e.libro.saldos.caja)));
    act.estado = 'pelea';
    act.asamblea = p.semana + SEMANAS_ASAMBLEA;
    return [{ tipo: 'alerta', titulo: `${act.nombre} va a la asamblea`, texto: `No contestaste: el fondo pide a los accionistas que voten a sus candidatos al directorio. Defenderte cuesta ${formatoMoneda(costo, monedaDe(e.pais))}. La votación es en ${SEMANAS_ASAMBLEA} semanas.`, frena: false }];
  }
  if (act.estado === 'pelea' && act.asamblea != null && p.semana >= act.asamblea) {
    const a = apoyoEnAsamblea(p, e);
    const ganas = a.apoyo + normal(p.azar.bolsa) * 0.03 > 0.5;
    c.activista = null;
    if (ganas) {
      e.financiamiento.directorio.confianza = limitar(e.financiamiento.directorio.confianza + 5, 0, 100);
      pub.precio *= 0.97;
      return [{ tipo: 'mercado', titulo: `Ganaste la asamblea contra ${act.nombre}`, texto: `Los accionistas te apoyaron. El fondo va a vender sus acciones de a poco (la acción baja 3%). El directorio te tiene más confianza.`, frena: true, pasos: a.pasos }];
    }
    sumarDirectoresActivista(p, e, act.nombre, 2);
    e.financiamiento.directorio.confianza = limitar(e.financiamiento.directorio.confianza - 20, 0, 100);
    pub.precio *= 1.03;
    return [{ tipo: 'alerta', titulo: `Perdiste la asamblea: ${act.nombre} entra al directorio`, texto: `Los accionistas votaron a los candidatos del fondo: suma dos directores y la confianza del directorio en vos cae 20. Si las cosas no mejoran, te pueden echar.`, frena: true, pasos: a.pasos }];
  }
  if (act.estado === 'acuerdo' && act.compromiso && p.semana >= act.compromiso.hasta) {
    if (act.compromiso.margen != null) {
      const margen = numerosBolsa(p, e).margen;
      const objetivo = act.compromiso.margen;
      if (margen < objetivo) {
        act.estado = 'pelea';
        act.asamblea = p.semana + SEMANAS_ASAMBLEA;
        act.compromiso = undefined;
        return [{ tipo: 'alerta', titulo: `No cumpliste con ${act.nombre}`, texto: `Prometiste ganar ${formatoPorcentaje(objetivo, 0)} de lo que vendés y la empresa gana ${formatoPorcentaje(margen, 0)}. El fondo lleva la pelea a la asamblea: vota en ${SEMANAS_ASAMBLEA} semanas.`, frena: true }];
      }
    }
    c.activista = null;
    return [{ tipo: 'mercado', titulo: `${act.nombre} vende y se va`, texto: 'El fondo consiguió lo que quería y vendió sus acciones.', frena: false }];
  }
  return [];
}

// ---------------- Salir de la bolsa (te sacan) ----------------

export function estadoMinimo(p: EstadoPartida, e: Empresa): { debajo: boolean; texto: string } | null {
  const x = cotizando(p, e);
  if (!x) return null;
  const { pub } = x;
  const D = datosSalida(pub.pais);
  const tc = p.mundo.paises[pub.pais].tipoDeCambio;
  const ip = p.mundo.paises.US.indicePrecios;
  const precioUSD = pub.precio / 100 / tc;
  const valorUSD = capitalizacion(pub) / 100 / tc;
  if (D.precioMinimoUSD > 0 && precioUSD < D.precioMinimoUSD) return { debajo: true, texto: `La acción vale menos de US$ ${formatoNumero(D.precioMinimoUSD, 0)} (la ${MERCADOS_BOLSA[pub.pais].nombre} pide al menos eso).` };
  if (valorUSD < D.valorMinimoCotizarUSD * ip) return { debajo: true, texto: `La empresa vale menos de US$ ${formatoNumero((D.valorMinimoCotizarUSD * ip) / 1e6, 0)} millones en la bolsa: es demasiado chica para seguir cotizando.` };
  return { debajo: false, texto: '' };
}

function semanaMinimo(p: EstadoPartida, e: Empresa, c: Cotizacion, pub: EmpresaPublica): Suceso[] {
  const m = estadoMinimo(p, e);
  if (!m) return [];
  const D = datosSalida(pub.pais);
  if (!m.debajo) {
    if (c.debajoDesde != null && p.semana - c.debajoDesde >= 6) {
      c.debajoDesde = null;
      return [{ tipo: 'mercado', titulo: `${pub.ticker} vuelve a cumplir con la bolsa`, texto: 'La acción volvió a estar por encima del mínimo: se levanta el aviso.', frena: false }];
    }
    c.debajoDesde = null;
    return [];
  }
  if (c.debajoDesde == null) {
    c.debajoDesde = p.semana;
    return [];
  }
  const semanas = p.semana - c.debajoDesde;
  // Seis semanas debajo: aviso formal; después hay un plazo para corregir.
  if (semanas === 6) {
    return [{ tipo: 'alerta', titulo: `Aviso de la ${MERCADOS_BOLSA[pub.pais].nombre}`, texto: `${m.texto} Tenés ${D.semanasParaCorregir} semanas para corregirlo o la empresa deja de cotizar.${D.precioMinimoUSD > 0 ? ' Agrupar acciones (contrasplit) sube el precio de cada una, aunque el mercado lo lee mal.' : ''}`, frena: true }];
  }
  if (semanas >= 6 + D.semanasParaCorregir) return retirarDeBolsa(p, e, c, pub, m.texto);
  return [];
}

function retirarDeBolsa(p: EstadoPartida, e: Empresa, c: Cotizacion, pub: EmpresaPublica, motivo: string): Suceso[] {
  pub.estado = 'retirada';
  pub.semanaFin = p.semana;
  pub.precio = Math.max(0.01, pub.precio * 0.7);
  agregarPunto(pub.historial, p.semana, pub.precio, true);
  e.financiamiento.cotizacion = null;
  e.financiamiento.rondas.push({ id: nuevoId(p, 'r'), tipo: 'salida', semana: p.semana, monto: 0, accionesNuevas: 0, precioPorAccion: 0, preMoney: 0, postMoney: 0, detalle: `La ${MERCADOS_BOLSA[c.pais].nombre} sacó a ${e.nombre} de la cotización. ${motivo}` });
  return [
    {
      tipo: 'alerta',
      titulo: `${e.nombre} deja de cotizar`,
      texto: `${motivo} No se corrigió a tiempo y la ${MERCADOS_BOLSA[c.pais].nombre} sacó a la empresa. Sigue funcionando como empresa privada: tus acciones valen, pero ya no se pueden vender en la bolsa. Se terminan los costos de cotizar.`,
      frena: true,
    },
  ];
}

// ---------------- Cada semana ----------------

/** Lo que pasa cada semana mientras la empresa cotiza (después del precio y los resultados). */
export function semanaVidaBolsa(p: EstadoPartida, e: Empresa, finDeMes: boolean): Suceso[] {
  const x = cotizando(p, e);
  if (!x) return [];
  const { c, pub } = x;
  if (e.estado === 'quebrada' || e.estado === 'cerrada') return [];
  c.maximo = Math.max(c.maximo ?? pub.precio, pub.precio);
  const sucesos: Suceso[] = [];
  sucesos.push(...semanaActivista(p, e, c, pub));
  if (finDeMes && e.estado !== 'sinVos') sucesos.push(...llegaActivista(p, e, c, pub));
  if (e.financiamiento.cotizacion) sucesos.push(...semanaMinimo(p, e, c, pub));
  return sucesos;
}

/** Para el directorio: cómo le fue a la acción en el último trimestre frente a la bolsa de su país. */
export function rendimientoRelativo(p: EstadoPartida, e: Empresa): { relativo: number; texto: string } | null {
  const x = cotizando(p, e);
  if (!x) return null;
  const { pub } = x;
  const h = pub.historial;
  const desde = p.semana - 13;
  let antes: number | null = null;
  for (let i = 0; i < h.length; i += 3) if (h[i] <= desde) antes = h[i + 1];
  if (antes == null || antes <= 0) return null;
  const propio = pub.precio / antes - 1;
  const indice = p.bolsa.indices.find((i) => i.pais === pub.pais && !i.sector);
  let mercado = 0;
  if (indice) {
    const hi = indice.historial;
    let a: number | null = null;
    for (let i = 0; i < hi.length; i += 3) if (hi[i] <= desde) a = hi[i + 1];
    if (a && a > 0) mercado = indice.valor / a - 1;
  }
  const relativo = propio - mercado;
  return { relativo, texto: `La acción ${propio >= 0 ? 'subió' : 'cayó'} ${formatoPorcentaje(Math.abs(propio), 0)} en el trimestre y la bolsa ${mercado >= 0 ? 'subió' : 'cayó'} ${formatoPorcentaje(Math.abs(mercado), 0)}` };
}
