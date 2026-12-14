// Que te compren a vos (Fase 6, parte 4): ofertas de magnates y empresas por tus empresas (toda, una parte de tus
// acciones o solo el equipo) y ofertas hostiles si tu empresa cotiza y no tenés la mayoría de los votos.
//
// Cada oferta llega como una decisión pendiente (aceptar, pedir más o rechazar). Al vender, la plata se reparte con
// la tabla de accionistas y las preferencias de los inversores (waterfall), y a tu bolsillo llega después del
// impuesto a la ganancia de capital.

import { OFERTAS_RECIBIDAS, OPA_RECIBIDA } from '../../datos/mercadoEmpresas';
import { PAISES } from '../../datos/paises';
import { agregarPunto, sectorDeRubro, tipoDeCambioDe } from '../bolsa/mercado';
import { aBolsa, empresaPublicaDe, sincronizarCotizada } from '../bolsa/salida';
import { aUSD, deUSD, limitar, monedaDe, nuevoId } from '../contexto';
import { totalAcciones } from '../empresa/accionistas';
import { totalPersonas } from '../empresa/equipo';
import { gastar } from '../empresa/finanzas';
import { parteAcciones } from '../empresa/holding';
import { valuacion } from '../empresa/valuacion';
import { venderSecundaria, votosFundador } from '../financiamiento/capital';
import { crearExterna, venderSinVos } from '../financiamiento/directorio';
import { waterfall } from '../financiamiento/waterfall';
import { elegir, entre, sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Empresa, EventoPendiente, EstadoPartida, OfertaRecibida, Suceso } from '../tipos';
import { mercadoEmpresas } from './mercado';

/** Prefijo de las decisiones pendientes de este módulo. */
export const PREFIJO_OFERTA = 'oferta.';

type Respuesta = { ok: boolean; mensaje: string; sucesos?: Suceso[] };

// ---------------- Lo que vale tu empresa para un comprador ----------------

/** Lo que vale hoy (moneda de la empresa): en la bolsa, lo que vale en la bolsa; si no, la valuación o su valor sin vos. */
export function valorDeTuEmpresa(p: EstadoPartida, e: Empresa): Centavos {
  const pub = empresaPublicaDe(p, e);
  if (pub && pub.estado === 'cotiza') return redondear(aBolsa(p, e, pub.pais, pub.precio * pub.acciones, true));
  if (e.estado === 'sinVos') return Math.max(0, e.externa?.valor ?? 0);
  return Math.max(0, valuacion(p, e).valor);
}

function cotiza(p: EstadoPartida, e: Empresa): boolean {
  const pub = empresaPublicaDe(p, e);
  return !!e.financiamiento.cotizacion && !!pub && pub.estado === 'cotiza';
}

/** Cuánto cayó la acción desde lo más alto del último año (0 a 1). */
function caidaDelAnio(p: EstadoPartida, e: Empresa): number {
  const pub = empresaPublicaDe(p, e);
  if (!pub) return 0;
  const h = pub.historial;
  let max = pub.precio;
  for (let i = 0; i + 1 < h.length; i += 3) if (h[i] >= p.semana - 52) max = Math.max(max, h[i + 1]);
  return max > 0 ? Math.max(0, 1 - pub.precio / max) : 0;
}

export function ofertasRecibidas(p: EstadoPartida): OfertaRecibida[] {
  return p.mercadoEmpresas?.recibidas ?? [];
}

function ultimaOferta(p: EstadoPartida, empresaId: string): OfertaRecibida | undefined {
  return ofertasRecibidas(p).filter((o) => o.empresaId === empresaId).at(-1);
}

// ---------------- Los compradores ----------------

function compradorEmpresa(p: EstadoPartida, e: Empresa, az: EstadoAzar): string | null {
  const sector = sectorDeRubro(e.rubro);
  const propia = e.financiamiento.cotizacion?.publicaId;
  const vale = aUSD(p, e.pais, valorDeTuEmpresa(p, e));
  // Una empresa del sector varias veces más grande (para que le alcance la plata).
  const grandes = p.bolsa.empresas.filter((x) => x.estado === 'cotiza' && x.sector === sector && x.id !== propia && !x.empresaId && (x.precio * x.acciones) / 100 / tipoDeCambioDe(p.mundo, x.pais) > vale * 3);
  if (grandes.length === 0) return null;
  const mismoPais = grandes.filter((x) => x.pais === e.pais);
  return elegir(az, mismoPais.length > 0 && sucede(az, 0.7) ? mismoPais : grandes).nombre;
}

function compradorMagnate(p: EstadoPartida, e: Empresa, az: EstadoAzar): string | null {
  const vale = aUSD(p, e.pais, valorDeTuEmpresa(p, e));
  const lista = (p.magnates?.lista ?? []).filter((m) => m.estado === 'activo' && m.diversificadoUSD * 1e6 > vale * 0.5);
  if (lista.length === 0) return null;
  const mismoPais = lista.filter((m) => m.pais === e.pais);
  return elegir(az, mismoPais.length > 0 && sucede(az, 0.7) ? mismoPais : lista).nombre;
}

// ---------------- El mes: llegan ofertas ----------------

/** Tus empresas por las que te pueden ofertar: la que manejás y las del holding que controlás. */
function candidatas(p: EstadoPartida): Empresa[] {
  return p.empresas.filter((e) => (e.estado === 'operando' || (e.estado === 'sinVos' && !!e.gerencia && !!e.externa && parteAcciones(e) >= 0.5)) && !e.financiamiento.proceso && !e.financiamiento.salida);
}

/** Una vez por mes: a veces alguien quiere comprar una de tus empresas. */
export function mesOfertasRecibidas(p: EstadoPartida, az: EstadoAzar): Suceso[] {
  const s: Suceso[] = [];
  for (const e of candidatas(p)) {
    if (p.pendientes.some((x) => x.empresaId === e.id && x.defId.startsWith(PREFIJO_OFERTA))) continue;
    const ult = ultimaOferta(p, e.id);
    const desde = e.estado === 'operando' ? e.semanaFundacion : (e.externa?.compra?.semana ?? e.semanaFundacion);
    if (p.semana - desde < OFERTAS_RECIBIDAS.semanasPrimera) continue;
    if (cotiza(p, e)) {
      const espera = ult?.tipo === 'hostil' ? OPA_RECIBIDA.semanasEspera : OFERTAS_RECIBIDAS.semanasEspera;
      if (ult && p.semana - ult.semana < espera) continue;
      // Sin la mayoría de los votos, te pueden comprar sin tu acuerdo (más si la acción cayó y está barata).
      if (votosFundador(e) < 0.5) {
        const caida = caidaDelAnio(p, e);
        if (sucede(az, OPA_RECIBIDA.porMes * (caida > OPA_RECIBIDA.caida ? 3 : 1))) {
          const o = nuevaHostil(p, e, az);
          if (o) s.push(o);
          continue;
        }
      }
    } else if (ult && p.semana - ult.semana < OFERTAS_RECIBIDAS.semanasEspera) continue;
    const vale = valorDeTuEmpresa(p, e);
    const valeUSD = aUSD(p, e.pais, vale);
    const personas = e.estado === 'operando' ? totalPersonas(e) : 0;
    // Solo el equipo: una empresa que vale poco pero tiene gente buena (pierde plata o recién arranca).
    const equipoUSD = personas * entre(az, ...OFERTAS_RECIBIDAS.equipoPorPersonaUSD);
    const porEquipo = e.estado === 'operando' && !cotiza(p, e) && personas >= OFERTAS_RECIBIDAS.equipoMinimoPersonas && equipoUSD > valeUSD * 1.2;
    if (valeUSD < OFERTAS_RECIBIDAS.minimoUSD && !porEquipo) continue;
    // Las que crecen o ganan bien atraen más compradores.
    const x = e.externa;
    const crece = e.estado === 'sinVos' ? (x?.crecimiento ?? 0) : 0;
    const atractivo = 1 + (crece > 0.15 ? 0.5 : 0) + (valeUSD > 20e6 ? 0.3 : 0);
    if (!sucede(az, OFERTAS_RECIBIDAS.porMes * atractivo)) continue;
    const o = porEquipo && sucede(az, OFERTAS_RECIBIDAS.chanceEquipo) ? nuevaEquipo(p, e, az, deUSD(p, e.pais, equipoUSD)) : nuevaAmistosa(p, e, az, vale);
    if (o) s.push(o);
  }
  return s;
}

function registrar(p: EstadoPartida, o: Omit<OfertaRecibida, 'id' | 'semana' | 'resultado'>): OfertaRecibida {
  const m = mercadoEmpresas(p);
  m.recibidas ??= [];
  const r: OfertaRecibida = { id: nuevoId(p, 'or'), semana: p.semana, resultado: 'pendiente', ...o };
  m.recibidas.push(r);
  if (m.recibidas.length > 60) m.recibidas.splice(0, m.recibidas.length - 60);
  return r;
}

function pendiente(p: EstadoPartida, e: Empresa, o: OfertaRecibida, titulo: string, texto: string, opciones: EventoPendiente['opciones']): void {
  p.pendientes.push({
    id: nuevoId(p, 'ev'),
    defId: `${PREFIJO_OFERTA}${o.tipo}`,
    empresaId: e.id,
    semana: p.semana,
    vence: p.semana + OFERTAS_RECIBIDAS.plazo,
    urgente: false,
    titulo,
    texto,
    opciones,
    datos: { ofertaId: o.id, precio: o.precio },
  });
}

/** Lo que te tocaría a vos si se vende toda la empresa a `precio` (moneda de la empresa, antes de impuestos). */
export function teTocaria(p: EstadoPartida, e: Empresa, precio: Centavos): Centavos {
  return waterfall(e, precio, p.semana).fundador;
}

function nuevaAmistosa(p: EstadoPartida, e: Empresa, az: EstadoAzar, vale: Centavos, forzar?: 'total' | 'parcial'): Suceso | null {
  const moneda = monedaDe(e.pais);
  const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  const lockUp = cotiza(p, e) && p.semana < (e.financiamiento.cotizacion?.lockUpHasta ?? 0);
  const parcial = forzar ? forzar === 'parcial' : !!f && parteAcciones(e) >= 0.2 && !lockUp && sucede(az, OFERTAS_RECIBIDAS.chanceParcial);
  const esEmpresa = !parcial && sucede(az, OFERTAS_RECIBIDAS.chanceEmpresa);
  const comprador = (esEmpresa ? compradorEmpresa(p, e, az) : null) ?? compradorMagnate(p, e, az);
  if (!comprador) return null;
  const tipoComprador = esEmpresa && comprador !== compradorMagnate(p, e, az) ? 'empresa' : 'magnate';
  if (parcial) {
    const parte = limitar(entre(az, ...OFERTAS_RECIBIDAS.parcialParte), 0.05, parteAcciones(e) * 0.8);
    const precio = redondear(vale * (1 + entre(az, ...OFERTAS_RECIBIDAS.parcialPrima)));
    const o = registrar(p, { empresaId: e.id, nombreEmpresa: e.nombre, comprador, tipoComprador: 'magnate', tipo: 'parcial', precio, parte });
    const tuParte = parteAcciones(e);
    pendiente(p, e, o, `${comprador} quiere comprar parte de ${e.nombre}`, `Ofrece ${formatoMoneda(redondear(precio * parte), moneda)} por el ${formatoPorcentaje(parte, 0)} de la empresa (sale de tus acciones: la empresa vale así ${formatoMoneda(precio, moneda)}). Te quedarías con el ${formatoPorcentaje(tuParte - parte, 0)}.${tuParte >= 0.5 && tuParte - parte < 0.5 ? ' Ojo: perderías la mayoría.' : ''}`, [
      { id: 'aceptar', texto: 'Vender esa parte', detalle: 'Cobrás hoy (menos el impuesto a la ganancia) y seguís con el resto. Entra un socio nuevo.' },
      { id: 'pedirMas', texto: 'Pedir un precio mejor', detalle: 'Puede subir la oferta o cansarse y retirarla.' },
      { id: 'rechazar', texto: 'Rechazar', detalle: 'Te quedás con todas tus acciones.' },
    ]);
    return { tipo: 'empresa', titulo: `Oferta por parte de ${e.nombre}`, texto: `${comprador} quiere comprar el ${formatoPorcentaje(parte, 0)} de ${e.nombre}. Tenés ${OFERTAS_RECIBIDAS.plazo} semanas para contestar (en Noticias y decisiones).`, frena: true };
  }
  const prima = entre(az, ...(tipoComprador === 'empresa' ? OFERTAS_RECIBIDAS.primaEmpresa : OFERTAS_RECIBIDAS.primaMagnate));
  const precio = redondear(vale * (1 + prima));
  const o = registrar(p, { empresaId: e.id, nombreEmpresa: e.nombre, comprador, tipoComprador, tipo: 'total', precio });
  const tuyo = teTocaria(p, e, precio);
  pendiente(p, e, o, `${comprador} quiere comprar ${e.nombre}`, `Ofrece ${formatoMoneda(precio, moneda)} por toda la empresa (${prima >= 0 ? `${formatoPorcentaje(prima, 0)} más` : `${formatoPorcentaje(-prima, 0)} menos`} de lo que vale hoy${tipoComprador === 'empresa' ? '; es del mismo sector y ahorraría costos al juntarlas' : ''}). Según tus acciones y las preferencias de los inversores, te tocarían ${formatoMoneda(tuyo, moneda)} antes de impuestos.`, [
    { id: 'aceptar', texto: 'Vender la empresa', detalle: e.estado === 'operando' ? 'Cobrás tu parte y dejás de manejarla: podés fundar otra.' : 'Cobrás tu parte y sale de tu holding.' },
    { id: 'pedirMas', texto: 'Pedir un precio mejor', detalle: 'Puede subir la oferta o cansarse y retirarla.' },
    { id: 'rechazar', texto: 'Rechazar', detalle: 'Seguís con tu empresa. Por un tiempo no vuelven a ofertar.' },
  ]);
  return { tipo: 'empresa', titulo: `Oferta por ${e.nombre}`, texto: `${comprador} ofrece ${formatoMoneda(precio, moneda)} por ${e.nombre}. Tenés ${OFERTAS_RECIBIDAS.plazo} semanas para contestar (en Noticias y decisiones).`, frena: true };
}

function nuevaEquipo(p: EstadoPartida, e: Empresa, az: EstadoAzar, precio: Centavos): Suceso | null {
  const comprador = compradorEmpresa(p, e, az);
  if (!comprador) return null;
  const moneda = monedaDe(e.pais);
  const o = registrar(p, { empresaId: e.id, nombreEmpresa: e.nombre, comprador, tipoComprador: 'empresa', tipo: 'equipo', precio: redondear(precio) });
  const tuyo = teTocaria(p, e, o.precio);
  pendiente(p, e, o, `${comprador} quiere a tu equipo`, `No le interesa tanto el negocio como la gente: ofrece ${formatoMoneda(o.precio, moneda)} por la empresa para sumar a sus ${totalPersonas(e)} personas (unos ${formatoMoneda(redondear(o.precio / Math.max(1, totalPersonas(e))), moneda)} por persona). El negocio se cierra y el equipo pasa a trabajar para ellos. Te tocarían ${formatoMoneda(tuyo, moneda)} antes de impuestos.`, [
    { id: 'aceptar', texto: 'Aceptar', detalle: 'Se vende la empresa, el producto se apaga y tu gente pasa a trabajar para ellos. Podés fundar otra.' },
    { id: 'pedirMas', texto: 'Pedir un precio mejor', detalle: 'Puede subir la oferta o cansarse y retirarla.' },
    { id: 'rechazar', texto: 'Rechazar', detalle: 'Seguís con tu empresa.' },
  ]);
  return { tipo: 'empresa', titulo: `${comprador} quiere comprar tu equipo`, texto: `Ofrece ${formatoMoneda(o.precio, moneda)} por ${e.nombre}, sobre todo por su gente. Tenés ${OFERTAS_RECIBIDAS.plazo} semanas para contestar.`, frena: true };
}

function nuevaHostil(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso | null {
  const comprador = (sucede(az, 0.6) ? compradorEmpresa(p, e, az) : null) ?? compradorMagnate(p, e, az);
  if (!comprador) return null;
  const moneda = monedaDe(e.pais);
  const prima = entre(az, ...OPA_RECIBIDA.prima);
  const precio = redondear(valorDeTuEmpresa(p, e) * (1 + prima));
  const o = registrar(p, { empresaId: e.id, nombreEmpresa: e.nombre, comprador, tipoComprador: 'empresa', tipo: 'hostil', precio });
  const ch = chanceHostil(p, e, o, false);
  pendiente(p, e, o, `${comprador} lanzó una oferta hostil por ${e.nombre}`, `Ofrece a todos los accionistas ${formatoPorcentaje(prima, 0)} más que el precio de la acción: ${formatoMoneda(precio, moneda)} por toda la empresa. No tenés la mayoría de los votos (${formatoPorcentaje(votosFundador(e), 0)}): si suficientes accionistas venden, se queda con la empresa y te compra tus acciones al mismo precio. Hoy, la chance de que lo logre es de ${formatoPorcentaje(ch.chance, 0)}.`, [
    { id: 'vender', texto: 'Vender tus acciones', detalle: 'Con tus acciones le alcanza: la empresa se vende a ese precio y cobrás tu parte.' },
    { id: 'pelear', texto: 'Pelear', detalle: `La empresa contrata bancos y abogados (cuesta ${formatoPorcentaje(OPA_RECIBIDA.costoPelear, 1)} de lo que vale)${e.financiamiento.cotizacion?.pildora ? '' : ' y adopta una píldora venenosa (la acción baja un poco)'}: es mucho más difícil que lo logre.` },
    { id: 'caballero', texto: 'Buscar un comprador amigo', detalle: 'Si aparece, paga algo más y te deja tranquilo con el trato; vendés igual, pero a mejor precio.' },
    { id: 'nada', texto: 'Dejar que decidan los accionistas', detalle: 'Si suficientes venden, perdés la empresa (y te compran tus acciones al mismo precio).' },
  ]);
  return { tipo: 'alerta', titulo: `Oferta hostil por ${e.nombre}`, texto: `${comprador} quiere quedarse con ${e.nombre} sin tu acuerdo. Tenés ${OFERTAS_RECIBIDAS.plazo} semanas para decidir cómo responder.`, frena: true };
}

/** Hace llegar ya una oferta de un tipo (para probar y para mirar la interfaz). */
export function forzarOferta(p: EstadoPartida, e: Empresa, tipo: OfertaRecibida['tipo']): Suceso | null {
  const az = p.azar.adquisiciones;
  if (tipo === 'hostil') return nuevaHostil(p, e, az);
  if (tipo === 'equipo') return nuevaEquipo(p, e, az, deUSD(p, e.pais, Math.max(1, totalPersonas(e)) * 80_000));
  return nuevaAmistosa(p, e, az, valorDeTuEmpresa(p, e), tipo);
}

/** La chance de que una oferta hostil se quede con tu empresa (con sus pasos). */
export function chanceHostil(p: EstadoPartida, e: Empresa, o: OfertaRecibida, peleando: boolean): { chance: number; pasos: string[] } {
  const vale = Math.max(1, valorDeTuEmpresa(p, e));
  const prima = o.precio / vale - 1;
  const v = votosFundador(e);
  const pildora = !!e.financiamiento.cotizacion?.pildora || peleando;
  const vara = OPA_RECIBIDA.necesita + v * OPA_RECIBIDA.pesoVotos + (peleando ? OPA_RECIBIDA.pelear : 0) + (pildora ? OPA_RECIBIDA.pildora : 0);
  const chance = 1 / (1 + Math.exp(-(prima - vara) / OPA_RECIBIDA.escala));
  return {
    chance,
    pasos: [
      `Ofrecen ${formatoPorcentaje(prima, 0)} más que lo que vale hoy en la bolsa.`,
      `Los accionistas suelen vender con ${formatoPorcentaje(OPA_RECIBIDA.necesita, 0)} más; con tus votos (${formatoPorcentaje(v, 0)}) les cuesta más juntar la mitad: suma ${formatoPorcentaje(v * OPA_RECIBIDA.pesoVotos, 0)}.`,
      ...(peleando ? [`Pelear (bancos, abogados, convencer a los accionistas): ${formatoPorcentaje(OPA_RECIBIDA.pelear, 0)} más.`] : []),
      ...(pildora ? [`Píldora venenosa: ${formatoPorcentaje(OPA_RECIBIDA.pildora, 0)} más.`] : []),
      `Chance de que se queden con la empresa: ${formatoPorcentaje(chance, 0)}.`,
    ],
  };
}

// ---------------- Responder ----------------

function oferta(p: EstadoPartida, ev: EventoPendiente): OfertaRecibida | undefined {
  return ofertasRecibidas(p).find((o) => o.id === ev.datos.ofertaId);
}

/** Respuesta a una oferta (la llama el módulo de eventos). */
export function responderOferta(p: EstadoPartida, ev: EventoPendiente, opcionId: string): Respuesta {
  const o = oferta(p, ev);
  const e = p.empresas.find((x) => x.id === ev.empresaId);
  if (!o || !e || (e.estado !== 'operando' && e.estado !== 'sinVos')) {
    if (o) o.resultado = 'retirada';
    return { ok: true, mensaje: 'La oferta ya no está en pie.' };
  }
  // (el precio puede haber cambiado con la moneda)
  if (typeof ev.datos.precio === 'number') o.precio = ev.datos.precio;
  const moneda = monedaDe(e.pais);
  const az = p.azar.adquisiciones;
  if (o.tipo === 'hostil') return responderHostil(p, e, o, opcionId, az);
  if (opcionId === 'rechazar') {
    o.resultado = 'rechazada';
    return { ok: true, mensaje: `Rechazaste la oferta de ${o.comprador}.` };
  }
  if (opcionId === 'pedirMas') {
    if (o.mejorada || !sucede(az, OFERTAS_RECIBIDAS.mejora)) {
      o.resultado = 'retirada';
      return { ok: true, mensaje: `${o.comprador} no quiso subir la oferta y la retiró.` };
    }
    o.resultado = 'rechazada';
    const nueva = registrar(p, { empresaId: o.empresaId, nombreEmpresa: o.nombreEmpresa, comprador: o.comprador, tipoComprador: o.tipoComprador, tipo: o.tipo, precio: redondear(o.precio * (1 + entre(az, ...OFERTAS_RECIBIDAS.mejoraSuba))), parte: o.parte, mejorada: true });
    const total = o.tipo === 'parcial' ? redondear(nueva.precio * (nueva.parte ?? 0)) : nueva.precio;
    pendiente(p, e, nueva, `${o.comprador} mejoró su oferta por ${e.nombre}`, `Ahora ofrece ${formatoMoneda(total, moneda)}${o.tipo === 'parcial' ? ` por el ${formatoPorcentaje(nueva.parte ?? 0, 0)}` : ''}. Dicen que es la última.`, ev.opciones.filter((x) => x.id !== 'pedirMas'));
    return { ok: true, mensaje: `${o.comprador} subió la oferta a ${formatoMoneda(total, moneda)}. Es la última: decidí en Noticias y decisiones.`, sucesos: [{ tipo: 'empresa', titulo: `${o.comprador} mejoró su oferta`, texto: `Ofrece ${formatoMoneda(total, moneda)} por ${o.tipo === 'parcial' ? `el ${formatoPorcentaje(nueva.parte ?? 0, 0)} de ` : ''}${e.nombre}.`, frena: true }] };
  }
  if (opcionId !== 'aceptar') return { ok: false, mensaje: 'Opción desconocida.' };
  if (o.tipo === 'parcial') return venderParte(p, e, o);
  // Si no tenés la mayoría de los votos, los inversores tienen que aprobar la venta: solo si recuperan lo que pusieron.
  const aprob = aprobacionInversores(p, e, o.precio);
  if (!aprob.ok) {
    o.resultado = 'noAprobaron';
    return { ok: true, mensaje: aprob.texto };
  }
  o.resultado = 'vendida';
  const sucesos = venderTuEmpresa(p, e, o.precio, {
    titulo: o.tipo === 'equipo' ? `${o.comprador} compró el equipo de ${e.nombre}` : `Vendiste ${e.nombre} a ${o.comprador}`,
    intro: o.tipo === 'equipo' ? `${o.comprador} pagó ${formatoMoneda(o.precio, moneda)}: el producto se apaga y tu gente pasa a trabajar para ellos.` : `${o.comprador} pagó ${formatoMoneda(o.precio, moneda)} por toda la empresa y se repartió entre los accionistas.`,
    motivo: o.tipo === 'equipo' ? `Compraron el equipo (${o.comprador})` : `La vendiste a ${o.comprador}`,
  });
  return { ok: true, mensaje: sucesos[0].texto, sucesos };
}

/** Si los demás accionistas aprueban vender a ese precio (cuando no tenés la mayoría). */
export function aprobacionInversores(p: EstadoPartida, e: Empresa, precio: Centavos): { ok: boolean; texto: string } {
  if (votosFundador(e) >= 0.5 || cotiza(p, e)) return { ok: true, texto: '' };
  const w = waterfall(e, precio, p.semana);
  const cobran = w.filas.filter((f) => f.tipo === 'inversor').reduce((t, f) => t + f.monto, 0);
  const pusieron = e.financiamiento.accionistas.filter((a) => a.tipo === 'inversor').reduce((t, a) => t + a.aportado, 0);
  if (cobran >= pusieron) return { ok: true, texto: '' };
  const moneda = monedaDe(e.pais);
  return { ok: false, texto: `No tenés la mayoría de los votos y los inversores no aprueban: a ese precio cobrarían ${formatoMoneda(cobran, moneda)} y pusieron ${formatoMoneda(pusieron, moneda)}. La oferta se cae.` };
}

/** Vender una parte de tus acciones al comprador (secundaria). */
function venderParte(p: EstadoPartida, e: Empresa, o: OfertaRecibida): Respuesta {
  const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  const total = totalAcciones(e);
  const acciones = Math.min(f?.acciones ?? 0, Math.round(total * (o.parte ?? 0)));
  if (!f || acciones <= 0) {
    o.resultado = 'retirada';
    return { ok: true, mensaje: 'Ya no tenés esas acciones: la oferta se cae.' };
  }
  const monto = redondear((o.precio * acciones) / total);
  const neto = venderSecundaria(p, e, o.comprador, undefined, acciones, monto);
  o.resultado = 'aceptada';
  if (cotiza(p, e)) sincronizarCotizada(p, e);
  const moneda = monedaDe(e.pais);
  const texto = `Le vendiste a ${o.comprador} el ${formatoPorcentaje(acciones / total, 0)} de ${e.nombre} por ${formatoMoneda(monto, moneda)}; después del impuesto te quedan ${formatoMoneda(neto, moneda)}. Ahora tenés el ${formatoPorcentaje(parteAcciones(e), 0)}.`;
  return { ok: true, mensaje: texto, sucesos: [{ tipo: 'empresa', titulo: `Vendiste parte de ${e.nombre}`, texto, frena: false }] };
}

function responderHostil(p: EstadoPartida, e: Empresa, o: OfertaRecibida, opcionId: string, az: EstadoAzar): Respuesta {
  const moneda = monedaDe(e.pais);
  const c = e.financiamiento.cotizacion;
  const pub = empresaPublicaDe(p, e);
  if (!c || !pub || pub.estado !== 'cotiza') {
    o.resultado = 'retirada';
    return { ok: true, mensaje: 'La empresa ya no cotiza: la oferta se cae.' };
  }
  const vender = (precio: Centavos, titulo: string, intro: string, resultado: OfertaRecibida['resultado']): Respuesta => {
    o.resultado = resultado;
    const sucesos = venderTuEmpresa(p, e, precio, { titulo, intro, motivo: `La compró ${o.comprador}` });
    return { ok: true, mensaje: sucesos[0].texto, sucesos };
  };
  if (opcionId === 'vender') return vender(o.precio, `${o.comprador} se quedó con ${e.nombre}`, `Vendiste tus acciones en la oferta pública y con eso le alcanzó para quedarse con la empresa, a ${formatoMoneda(o.precio, moneda)} por el 100%.`, 'vendida');
  if (opcionId === 'caballero' && sucede(az, OPA_RECIBIDA.caballero)) {
    const otro = compradorMagnate(p, e, az) ?? 'Un comprador amigo';
    const precio = redondear(o.precio * (1 + entre(az, ...OPA_RECIBIDA.caballeroExtra)));
    return vender(precio, `${otro} compró ${e.nombre}`, `Apareció un comprador amigo, ${otro}, que mejoró la oferta de ${o.comprador}: pagó ${formatoMoneda(precio, moneda)} por toda la empresa.`, 'caballero');
  }
  const peleando = opcionId === 'pelear';
  const pasos: string[] = [];
  if (peleando) {
    const costo = redondear(valorDeTuEmpresa(p, e) * OPA_RECIBIDA.costoPelear);
    if (e.estado === 'operando') gastar(p, e, 'gastosGenerales', costo, `Defensa contra la oferta de ${o.comprador}`);
    else if (e.externa) e.externa.caja -= costo;
    pasos.push(`Bancos y abogados para defenderte: ${formatoMoneda(costo, moneda)} (los pagó la empresa).`);
    if (!c.pildora) {
      c.pildora = true;
      pub.precio = Math.max(0.01, pub.precio * (1 - OPA_RECIBIDA.pildoraCaida));
      agregarPunto(pub.historial, p.semana, pub.precio, false);
      pasos.push(`La empresa adoptó una píldora venenosa: a los inversores no les gusta (la acción baja ${formatoPorcentaje(OPA_RECIBIDA.pildoraCaida, 0)}), pero frena compras como esta.`);
    }
  } else if (opcionId === 'caballero') pasos.push('No apareció ningún comprador amigo.');
  const ch = chanceHostil(p, e, o, peleando);
  pasos.push(...ch.pasos);
  if (sucede(az, ch.chance)) {
    o.resultado = 'vendida';
    const sucesos = venderTuEmpresa(p, e, o.precio, { titulo: `${o.comprador} se quedó con ${e.nombre}`, intro: `Suficientes accionistas vendieron en la oferta pública: ${o.comprador} tiene la mayoría y compró el resto de las acciones (las tuyas también) a ${formatoMoneda(o.precio, moneda)} por el 100%.`, motivo: `La compró ${o.comprador} (oferta hostil)` });
    sucesos[0].pasos = [...pasos, ...(sucesos[0].pasos ?? [])];
    return { ok: true, mensaje: sucesos[0].texto, sucesos };
  }
  o.resultado = 'fracaso';
  const texto = `La oferta de ${o.comprador} no juntó suficientes acciones: ${e.nombre} sigue siendo tuya.`;
  return { ok: true, mensaje: texto, sucesos: [{ tipo: 'empresa', titulo: `Fracasó la oferta hostil por ${e.nombre}`, texto, frena: true, pasos }] };
}

// ---------------- Vender ----------------

/**
 * Vende toda la empresa a `precio` (moneda de la empresa): si la manejabas, pasa a ser una empresa sin vos para
 * repartir la plata; si cotizaba, deja de cotizar. Cobrás según la tabla de accionistas y las preferencias.
 */
export function venderTuEmpresa(p: EstadoPartida, e: Empresa, precio: Centavos, como: { titulo: string; intro: string; motivo: string }): Suceso[] {
  const fin = e.financiamiento;
  if (e.estado === 'operando') {
    e.externa = crearExterna(p, e);
    e.estado = 'sinVos';
    e.politicas.sueldoFundador = 0;
    fin.proceso = null;
    fin.salida = null;
    for (const t of fin.termSheets) if (t.estado === 'ofrecido' || t.estado === 'diligencia') t.estado = 'retirado';
    fin.campania = null;
  }
  p.pendientes = p.pendientes.filter((x) => x.empresaId !== e.id);
  for (const o of ofertasRecibidas(p)) if (o.empresaId === e.id && o.resultado === 'pendiente') o.resultado = 'retirada';
  const pub = empresaPublicaDe(p, e);
  if (fin.cotizacion && pub && pub.estado === 'cotiza') {
    pub.precio = Math.max(0.01, aBolsa(p, e, pub.pais, precio) / Math.max(1, pub.acciones));
    agregarPunto(pub.historial, p.semana, pub.precio, true);
    pub.estado = 'retirada';
    pub.semanaFin = p.semana;
    fin.cotizacion = null;
  }
  const s = venderSinVos(p, e, precio, como);
  const tasa = PAISES[e.pais].impuestos.gananciasCapital;
  s[0].pasos = [...(s[0].pasos ?? []), `Impuesto a la ganancia de capital: ${formatoPorcentaje(tasa, 0)} sobre lo que cobraste por encima de lo que habías puesto.`];
  return s;
}
