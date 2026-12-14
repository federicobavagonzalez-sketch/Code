// Familia 6 · Comercio a distancia — rubro de época: venta por catálogo (E1).
// Tres catálogos por año (dos temporadas y Navidad) impresos y mandados por correo. A la lista propia
// (los que ya compraron) le responde uno de cada diez; a una lista alquilada, uno o dos de cada cien:
// salir a buscar clientes nuevos pierde plata y la ganancia está en la lista. La mercadería se compra
// antes de saber cuánto se va a pedir; el teléfono y el depósito tienen que dar abasto en las semanas
// fuertes. Con internet, cada vez menos gente pide por catálogo.

import { PAISES } from '../../datos/paises';
import { RUBRO_CATALOGO } from '../../datos/rubros/catalogo';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, desdeUSD, fechaDe, limitar, monedaDe } from '../contexto';
import { normal, poisson, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA, SEMANAS_POR_ANIO } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { efectoEconomia } from '../mundo/economia';
import { mercadoEpocaPais } from '../mundo/tecnologias';
import { area, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { Empresa, EstadoCatalogo, EstadoPartida, Suceso, TemporadaCatalogo } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const D = RUBRO_CATALOGO;

function op(e: Empresa): EstadoCatalogo {
  if (e.operacion.tipo !== 'catalogo') throw new Error('La empresa no es de venta por catálogo');
  return e.operacion;
}

export function opCatalogo(e: Empresa): EstadoCatalogo {
  return op(e);
}

/** Pedidos por catálogo en el país respecto de su mejor época (internet se los va llevando). */
export function mercadoCatalogo(p: EstadoPartida, e: Empresa): number {
  return mercadoEpocaPais(p, 'catalogo', e.pais);
}

/** Nombre de cada temporada en el país (en el sur, la primera es la de otoño-invierno). */
export function nombreTemporadaCatalogo(e: Empresa, indice: number): string {
  if (D.temporadas[indice].id === 'navidad') return 'Navidad';
  const primera = indice === 0;
  const sur = PAISES[e.pais].hemisferio === 'sur';
  return primera === sur ? 'otoño-invierno' : 'primavera-verano';
}

/** Semana (de la partida) en que empieza la próxima temporada después de `desde`. */
export function proximaTemporada(p: EstadoPartida, desde: number): { indice: number; semana: number } {
  const sda = fechaDe(p).semanaDelAnio;
  const inicioAnio = p.semana - sda;
  let mejor = { indice: 0, semana: Infinity };
  for (const y of [0, 1, 2]) {
    D.temporadas.forEach((t, i) => {
      const s = inicioAnio + y * SEMANAS_POR_ANIO + t.semanaInicio;
      if (s > desde && s < mejor.semana) mejor = { indice: i, semana: s };
    });
  }
  return mejor;
}

/** Ticket de un pedido (precio de lista) y el envío que se cobra. */
export function ticket(p: EstadoPartida, e: Empresa, o: EstadoCatalogo): Centavos {
  return redondear(desdeUSD(p, e.pais, D.ticketUSD * ajuste(e).precio, 'indumentaria') * o.precio);
}

function ajuste(e: Empresa): { precio: number; respuesta: number } {
  return e.segmento === 'barato' ? { precio: 0.7, respuesta: 1.15 } : e.segmento === 'premium' ? { precio: 1.6, respuesta: 0.7 } : { precio: 1, respuesta: 1 };
}

function envioCobrado(p: EstadoPartida, e: Empresa, o: EstadoCatalogo): Centavos {
  return o.envioGratis ? 0 : redondear(desdeUSD(p, e.pais, D.envioCobradoUSD, 'logistica'));
}

function costoEnvio(p: EstadoPartida, e: Empresa): Centavos {
  return redondear(desdeUSD(p, e.pais, D.envioUSD, 'logistica'));
}

/** Lo que cuesta la mercadería de un pedido. */
export function costoPedido(p: EstadoPartida, e: Empresa): Centavos {
  return redondear(desdeUSD(p, e.pais, D.ticketUSD * ajuste(e).precio * D.costoMercaderia * (1 - bonusCargo(e, 'finanzas') * 0.03), 'indumentaria'));
}

/** Respuesta de cada lista esta temporada (parte de los que reciben el catálogo y compran). */
export function respuestas(p: EstadoPartida, e: Empresa, o: EstadoCatalogo, indice: number): { propia: number; alquilada: number; avisos: number; factor: number } {
  const ep = p.mundo.paises[e.pais];
  const elast = D.elasticidad[e.segmento];
  const factor = mercadoCatalogo(p, e) * D.temporadas[indice].peso * efectoEconomia(ep, D.sensibilidad.economia) * Math.pow(Math.max(0.3, o.precio), elast) * (o.envioGratis ? 1.15 : 1) * ajuste(e).respuesta * (0.9 + o.conocimientoMarca * 0.4) * (1 + bonusCargo(e, 'producto') * 0.08);
  const listas = 1 + bonusCargo(e, 'comercial') * 0.1;
  return { propia: D.respuesta.propia * factor, alquilada: D.respuesta.alquilada * factor * listas, avisos: D.respuesta.avisos * factor, factor };
}

/** Pedidos que se esperan en la próxima temporada (para comprar el stock). */
export function pedidosEsperados(p: EstadoPartida, e: Empresa, o: EstadoCatalogo, indice: number, alquiladaMiles: number): number {
  const r = respuestas(p, e, o, indice);
  return o.lista * r.propia + alquiladaMiles * 1000 * r.alquilada + o.interesados * r.avisos;
}

/** Lo que cuesta mandar la tirada: diseño e impresión, cada catálogo con su correo y las listas alquiladas. */
export function costoTirada(p: EstadoPartida, e: Empresa, catalogos: number, alquiladaMiles: number): Centavos {
  return redondear(desdeUSD(p, e.pais, D.catalogoFijoUSD + catalogos * D.catalogoUnidadUSD + alquiladaMiles * D.listaMilUSD, 'servicios'));
}

// ---------------- Creación ----------------

function crearOperacion(_p: EstadoPartida, e: Empresa, _az: EstadoAzar, _opc: OpcionesCreacion): EstadoCatalogo {
  return {
    tipo: 'catalogo',
    lista: D.listaInicial,
    interesados: 0,
    temporada: null,
    historia: [],
    plan: { alquilada: e.pais === 'AR' ? 25 : 40, stock: 1, auto: true, pedido: false },
    stock: 0,
    enCamino: null,
    precio: 1,
    envioGratis: false,
    pendientes: 0,
    conocimientoMarca: 0.05,
    depositoAbierto: false,
    semanasObra: 6,
    semana: { llamadas: 0, pedidos: 0, perdidos: 0, ventas: 0, devoluciones: 0 },
    mesActual: { ventas: 0, costo: 0, pedidos: 0, personal: 0, catalogos: 0 },
    meses: [],
  };
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  comprarBien(p, e, 'Depósito, estanterías, centralita telefónica y computadoras', redondear(desdeUSD(p, e.pais, D.obraUSD, 'obras')), 60, { iva: true });
  // La lista con la que se arranca: compradores de un catálogo que cerró.
  gastar(p, e, 'marketing', redondear(desdeUSD(p, e.pais, (D.listaInicial / 1000) * D.listaMilUSD * 4, 'servicios')), `Lista de ${formatoNumero(D.listaInicial)} compradores por catálogo`, { iva: true });
}

// ---------------- Temporada ----------------

function lanzarTemporada(p: EstadoPartida, e: Empresa, o: EstadoCatalogo, indice: number, az: EstadoAzar): Suceso[] {
  const t = D.temporadas[indice];
  const alq = Math.max(0, Math.round(o.plan.alquilada));
  const propia = Math.round(o.lista);
  const avisos = Math.round(o.interesados);
  const total = propia + alq * 1000 + avisos;
  const costo = costoTirada(p, e, total, alq);
  gastar(p, e, 'marketing', costo, `Catálogo de ${nombreTemporadaCatalogo(e, indice)}: ${formatoNumero(total)} enviados`, { iva: true, plazoSemanas: 4 });
  const r = respuestas(p, e, o, indice);
  const ef = limitar(0.95 + capacidadArea(p, e, 'administracion').valor * 0.01 + bonusCargo(e, 'producto') * 0.1, 0.9, 1.1);
  const acierto = limitar(ef + normal(az) * Math.max(0.1, 0.2 - bonusCargo(e, 'producto') * 0.08), 0.55, 1.5);
  o.temporada = {
    n: (o.temporada?.n ?? o.historia.length) + 1,
    indice,
    semanaInicio: p.semana,
    largo: t.largo,
    propia,
    alquilada: alq * 1000,
    avisos,
    acierto,
    revelado: false,
    esperados: propia * r.propia + alq * 1000 * r.alquilada + avisos * r.avisos,
    pedidos: 0,
    perdidos: 0,
    nuevos: 0,
    ventas: 0,
    costoCatalogos: costo,
    sobrante: 0,
  };
  o.interesados = 0;
  o.plan.pedido = false;
  o.mesActual.catalogos += costo;
  return [{ tipo: 'empresa', titulo: `Salió el catálogo de ${nombreTemporadaCatalogo(e, indice)}`, texto: `Se mandaron ${formatoNumero(total)} catálogos (${formatoNumero(propia)} a tu lista, ${formatoNumero(alq * 1000)} a listas alquiladas${avisos > 0 ? `, ${formatoNumero(avisos)} a los que lo pidieron` : ''}) por ${formatoMoneda(costo, monedaDe(e.pais))}. Los pedidos empiezan a llegar en una o dos semanas.`, frena: false }];
}

function cerrarTemporada(p: EstadoPartida, e: Empresa, o: EstadoCatalogo): Suceso[] {
  const t = o.temporada;
  if (!t) return [];
  const sucesos: Suceso[] = [];
  // Lo que sobra de la temporada se liquida (lo de Navidad, peor).
  const sobrante = o.stock;
  if (sobrante > 0) {
    const cobro = redondear(sobrante * D.recuperoSobrante * (D.temporadas[t.indice].id === 'navidad' ? 0.7 : 1));
    if (cobro > 0) vender(p, e, cobro, 'Sobrante de la temporada vendido a un liquidador', { plazoSemanas: 4, origen: 'liquidacion' });
    mover(e.libro, p.semana, 'Costo del sobrante liquidado', 'costoVentas', 'inventario', sobrante);
    o.mesActual.costo += sobrante;
    o.mesActual.ventas += cobro;
    t.sobrante = sobrante - cobro;
    o.stock = 0;
  }
  const margen = t.ventas - t.costoCatalogos;
  sucesos.push({
    tipo: 'empresa',
    titulo: `Terminó la temporada de ${nombreTemporadaCatalogo(e, t.indice)}`,
    texto: `${formatoNumero(t.pedidos)} pedidos por ${formatoMoneda(t.ventas, monedaDe(e.pais))} (los catálogos costaron ${formatoMoneda(t.costoCatalogos, monedaDe(e.pais))}). ${formatoNumero(t.nuevos)} clientes nuevos entraron a tu lista.${t.perdidos > 0 ? ` Se perdieron ${formatoNumero(t.perdidos)} pedidos (teléfono ocupado o sin stock).` : ''}${t.sobrante > 0 ? ` Sobró mercadería: se perdieron ${formatoMoneda(t.sobrante, monedaDe(e.pais))} al liquidarla.` : ''}${margen < 0 ? '' : ''}`,
    frena: false,
  });
  o.historia.push(t);
  if (o.historia.length > 9) o.historia.shift();
  o.temporada = null;
  return sucesos;
}

/** Compra el stock de la próxima temporada: la mitad al pedirlo y el resto a 30 días de que llega. */
function pedirStock(p: EstadoPartida, e: Empresa, o: EstadoCatalogo, indice: number, llegada: number): Centavos {
  const esperados = pedidosEsperados(p, e, o, indice, o.plan.alquilada);
  let valor = redondear(esperados * costoPedido(p, e) * o.plan.stock);
  // Si la caja no da para la seña (dejando un mes de gastos), se pide menos.
  const sena = valor * 0.4;
  const reserva = gastoMensual(e);
  const caja = Math.max(0, e.libro.saldos.caja - reserva);
  if (sena > caja) valor = redondear((caja / 0.4) * 0.95);
  if (valor <= 0) return 0;
  gastar(p, e, 'inventario', redondear(valor * 0.4), `Seña de la mercadería de ${nombreTemporadaCatalogo(e, indice)}`, { iva: true });
  gastar(p, e, 'inventario', valor - redondear(valor * 0.4), `Saldo de la mercadería de ${nombreTemporadaCatalogo(e, indice)}`, { iva: true, plazoSemanas: Math.max(1, llegada - p.semana) + 4 });
  o.enCamino = { valor, semanaLlegada: llegada };
  o.plan.pedido = true;
  return valor;
}

function gastoMensual(e: Empresa): Centavos {
  const meses = e.historial.slice(-3);
  return meses.length ? estadoResultados(sumarMovimientos(meses)).gastosOperativos / meses.length : 0;
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const sucesos: Suceso[] = [];
  o.semana = { llamadas: 0, pedidos: 0, perdidos: 0, ventas: 0, devoluciones: 0 };
  if (!o.depositoAbierto) {
    o.semanasObra--;
    if (o.semanasObra <= 0) {
      o.depositoAbierto = true;
      sucesos.push({ tipo: 'empresa', titulo: 'Depósito y teléfonos listos', texto: 'Con la lista de clientes y los catálogos, empieza la primera temporada. Mirá la respuesta de cada lista y si el teléfono da abasto.', frena: true });
    }
  }
  // Mercadería que llega.
  if (o.enCamino && o.enCamino.semanaLlegada <= p.semana) {
    o.stock += o.enCamino.valor;
    o.enCamino = null;
  }
  // Fin y comienzo de temporada.
  if (o.temporada && p.semana - o.temporada.semanaInicio >= o.temporada.largo) sucesos.push(...cerrarTemporada(p, e, o));
  const prox = proximaTemporada(p, p.semana - 1);
  if (o.depositoAbierto && prox.semana === p.semana) {
    if (o.temporada) sucesos.push(...cerrarTemporada(p, e, o));
    if (!o.enCamino && o.stock <= 0 && !o.plan.pedido) pedirStock(p, e, o, prox.indice, p.semana + 2);
    sucesos.push(...lanzarTemporada(p, e, o, prox.indice, az));
  }
  // El stock de la temporada que viene se encarga con tiempo.
  const siguiente = proximaTemporada(p, p.semana);
  if (o.plan.auto && !o.plan.pedido && !o.enCamino && siguiente.semana - p.semana === D.semanasStock) {
    const v = pedirStock(p, e, o, siguiente.indice, siguiente.semana);
    if (v > 0) sucesos.push({ tipo: 'empresa', titulo: `Se encargó la mercadería de ${nombreTemporadaCatalogo(e, siguiente.indice)}`, texto: `${formatoMoneda(v, monedaDe(e.pais))} al costo: lo que el gerente espera vender${o.plan.stock !== 1 ? ` × ${formatoNumero(o.plan.stock, 2)}` : ''}. Pagaste 40% de seña; el resto, a 30 días de que llega.`, frena: false });
  }

  // Marketing: avisos y televisión hacen que la gente pida el catálogo y conozca la marca.
  const hogares = PAISES[e.pais].hogares * 0.05;
  let pidieron = 0;
  for (const c of D.canales) {
    const ef = efectoCanal(p, e, c, hogares, 1);
    pidieron += ef.contactos * (c.id === 'revistas' ? 0.03 : 0.006) * mercadoCatalogo(p, e);
    o.conocimientoMarca = limitar(o.conocimientoMarca + (ef.contactos / Math.max(1, hogares)) * c.construyeMarca * 0.02, 0, 0.9);
  }
  o.conocimientoMarca = limitar(o.conocimientoMarca * 0.995, 0.02, 0.9);
  o.interesados += pidieron;
  // La lista se gasta: gente que se muda, que deja de comprar; con internet, más rápido.
  const baja = (D.bajaLista * (1 - bonusCargo(e, 'comercial') * 0.2) + (1 - mercadoCatalogo(p, e)) * 0.15) / SEMANAS_POR_ANIO;
  o.lista = Math.max(0, o.lista * (1 - baja));

  // Pedidos de la semana.
  const t = o.temporada;
  let pedidos = 0;
  let perdidos = 0;
  let nuevos = 0;
  if (t) {
    const k = p.semana - t.semanaInicio;
    const curva = D.curvaPedidos[k] ?? 0;
    if (!t.revelado && k >= 3) {
      t.revelado = true;
      sucesos.push({ tipo: 'empresa', titulo: t.acierto >= 1.15 ? '¡El catálogo gustó!' : t.acierto <= 0.85 ? 'El catálogo no gustó' : 'El catálogo responde como se esperaba', texto: t.acierto >= 1.15 ? 'Llegan más pedidos que los esperados. Si el stock no alcanza, se puede reponer de urgencia (más caro).' : t.acierto <= 0.85 ? 'Llegan menos pedidos que los esperados: va a sobrar mercadería.' : 'Los pedidos vienen como se esperaban.', frena: t.acierto >= 1.15 || t.acierto <= 0.85 });
    }
    const quieren = poisson(az, t.esperados * curva * t.acierto) + Math.round(o.pendientes * 0.5);
    o.pendientes = 0;
    // El teléfono: cada pedido son ~1,4 llamadas (consultas, cambios).
    const capTel = (capacidadArea(p, e, 'telefonistas').valor + (e.politicas.fundadorEnOperacion ? 0.5 : 0)) * D.llamadasPorTelefonista;
    const llamadas = quieren * 1.4;
    const atendidas = llamadas > 0 ? Math.min(1, capTel / llamadas) : 1;
    const tomados = Math.round(quieren * (atendidas + (1 - atendidas) * 0.3));
    const perdTel = quieren - tomados;
    // Stock: cada pedido se lleva mercadería; si no hay, la mitad espera y la otra mitad cancela.
    const cp = costoPedido(p, e);
    const conStock = cp > 0 ? Math.min(tomados, Math.floor(o.stock / cp)) : tomados;
    const sinStock = tomados - conStock;
    o.pendientes = Math.round(sinStock * 0.5);
    // Depósito: lo que no se arma esta semana sale la que viene (y algunos cancelan).
    const capDep = (capacidadArea(p, e, 'deposito').valor + (e.politicas.fundadorEnOperacion ? 0.5 : 0)) * D.pedidosPorOperario;
    const despachados = Math.min(conStock, Math.round(capDep));
    const demorados = conStock - despachados;
    o.pendientes += Math.round(demorados * 0.8);
    pedidos = despachados;
    perdidos = perdTel + (sinStock - Math.round(sinStock * 0.5)) + (demorados - Math.round(demorados * 0.8));
    // La parte de los compradores que no estaba en la lista entra a la lista.
    const deNuevos = t.esperados > 0 ? (t.alquilada * D.respuesta.alquilada + t.avisos * D.respuesta.avisos) / Math.max(1e-9, t.propia * D.respuesta.propia + t.alquilada * D.respuesta.alquilada + t.avisos * D.respuesta.avisos) : 0;
    nuevos = Math.round(pedidos * deNuevos * 0.9);
    o.lista += nuevos;
    t.nuevos += nuevos;
    // Lleva el área de cada uno a lo que hace falta en el pico de la temporada.
    o.semana.llamadas = Math.round(llamadas);
    t.perdidos += perdidos;
  }
  // Gente: lo que hace falta en el pico de la temporada en curso (o de la próxima).
  const ref = t ?? null;
  const pico = ref ? ref.esperados * Math.max(...D.curvaPedidos) * 1.1 : pedidosEsperados(p, e, o, proximaTemporada(p, p.semana).indice, o.plan.alquilada) * Math.max(...D.curvaPedidos);
  area(e, 'telefonistas').objetivo = Math.max(1, Math.ceil((pico * 1.4) / D.llamadasPorTelefonista - (e.politicas.fundadorEnOperacion ? 0.5 : 0) - 0.2));
  area(e, 'deposito').objetivo = Math.max(1, Math.ceil(pico / D.pedidosPorOperario - (e.politicas.fundadorEnOperacion ? 0.5 : 0) - 0.2));
  area(e, 'administracion').objetivo = o.lista > 60_000 ? 2 : o.lista > 20_000 ? 1 : 0;

  // Ventas, devoluciones y envíos.
  if (pedidos > 0 && t) {
    const tk = ticket(p, e, o);
    const devol = Math.round(pedidos * D.devoluciones);
    const neto = pedidos * tk - devol * tk + pedidos * envioCobrado(p, e, o);
    vender(p, e, neto, `Pedidos por catálogo (${formatoNumero(pedidos)})`, { plazoSemanas: 2, comision: PAISES[e.pais].comisionTarjetas * 0.6 });
    const cp = costoPedido(p, e);
    const costo = Math.min(o.stock, pedidos * cp) - Math.min(o.stock, redondear(devol * cp * 0.8));
    const costoNeto = Math.max(0, costo);
    if (costoNeto > 0) mover(e.libro, p.semana, 'Costo de la mercadería vendida', 'costoVentas', 'inventario', costoNeto);
    o.stock -= costoNeto;
    const envios = redondear((pedidos + devol * 0.5) * costoEnvio(p, e));
    gastar(p, e, 'costoVentas', envios, 'Correo y empaque de los pedidos', { iva: true, plazoSemanas: 2 });
    t.pedidos += pedidos;
    t.ventas += neto;
    o.semana.ventas = neto;
    o.semana.devoluciones = devol;
    o.mesActual.ventas += neto;
    o.mesActual.costo += costoNeto + envios;
    o.mesActual.pedidos += pedidos;
  }
  o.semana.pedidos = pedidos;
  o.semana.perdidos = perdidos;
  // Fijos: depósito, oficina, luz, teléfono.
  if (o.depositoAbierto || o.semanasObra <= 2) {
    gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, D.depositoUSD, 'alquileres') * MESES_POR_SEMANA), 'Alquiler del depósito y la oficina', { iva: true });
    gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.serviciosUSD + o.lista * 0.01, 'servicios') * MESES_POR_SEMANA), 'Teléfono, luz, sistema de la lista y contador', { iva: true });
  }
  actualizarConocimiento(e, o.conocimientoMarca * 0.01, 0.01);
  return sucesos;
}

// ---------------- Mes ----------------

function cierreMes(_p: EstadoPartida, e: Empresa, _az: EstadoAzar): Suceso[] {
  const o = op(e);
  const mov = e.libro.mes.movimientos;
  o.mesActual.personal = (mov.sueldos ?? 0) + (mov.cargasSociales ?? 0);
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.mesActual = { ventas: 0, costo: 0, pedidos: 0, personal: 0, catalogos: 0 };
  return [];
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, _az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  switch (a.tipo) {
    case 'plan': {
      if (Number.isFinite(num('alquilada'))) o.plan.alquilada = Math.round(limitar(num('alquilada'), 0, 2000));
      if (Number.isFinite(num('stock'))) o.plan.stock = limitar(num('stock'), 0.3, 2);
      if (typeof a.auto === 'boolean') o.plan.auto = a.auto;
      return { ok: true, mensaje: `Próximo catálogo: tu lista más ${formatoNumero(o.plan.alquilada * 1000)} direcciones alquiladas; stock ${formatoNumero(o.plan.stock * 100, 0)}% de lo esperado${o.plan.auto ? ' (lo encarga el gerente)' : ''}.` };
    }
    case 'precio': {
      if (Number.isFinite(num('valor'))) o.precio = limitar(num('valor'), 0.6, 1.6);
      if (typeof a.envioGratis === 'boolean') o.envioGratis = a.envioGratis;
      return { ok: true, mensaje: `Precios del catálogo: ${formatoNumero(o.precio * 100, 0)}% de lo habitual${o.envioGratis ? ', envío gratis' : ''}. Se aplica desde el próximo catálogo.` };
    }
    case 'pedirStock': {
      if (o.enCamino) return { ok: false, mensaje: 'Ya hay mercadería en camino.' };
      const sig = proximaTemporada(p, p.semana);
      const llegada = Math.max(sig.semana, p.semana + D.semanasStock);
      const v = pedirStock(p, e, o, sig.indice, llegada);
      return v > 0 ? { ok: true, mensaje: `Encargaste ${formatoMoneda(v, moneda)} de mercadería; llega en ${llegada - p.semana} semanas.` } : { ok: false, mensaje: 'La caja no alcanza para la seña.' };
    }
    case 'reponer': {
      if (!o.temporada) return { ok: false, mensaje: 'No hay una temporada en curso.' };
      if (o.enCamino) return { ok: false, mensaje: 'Ya hay mercadería en camino.' };
      const pedidosMas = Math.round(num('pedidos'));
      if (!(pedidosMas > 0)) return { ok: false, mensaje: 'Cantidad inválida.' };
      const valor = redondear(pedidosMas * costoPedido(p, e) * 1.25);
      if (e.libro.saldos.caja < valor * 0.5) return { ok: false, mensaje: `La reposición cuesta ${formatoMoneda(valor, moneda)} (25% más cara por urgente) y la caja no alcanza.` };
      gastar(p, e, 'inventario', valor, 'Reposición urgente de mercadería', { iva: true, plazoSemanas: 4 });
      o.enCamino = { valor, semanaLlegada: p.semana + 3 };
      return { ok: true, mensaje: `Reposición por ${formatoMoneda(valor, moneda)}: llega en 3 semanas.` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const t = o.temporada ?? o.historia[o.historia.length - 1] ?? null;
  const prox = proximaTemporada(p, p.semana);
  const r = respuestas(p, e, o, t?.indice ?? prox.indice);
  const ult = o.meses.slice(-12);
  const ventas = ult.reduce((s, m) => s + m.ventas, 0);
  const costo = ult.reduce((s, m) => s + m.costo, 0);
  const catalogos = ult.reduce((s, m) => s + m.catalogos, 0);
  const tk = ticket(p, e, o);
  const contrib = tk * (1 - D.devoluciones) + envioCobrado(p, e, o) - costoPedido(p, e) * (1 - D.devoluciones * 0.8) - costoEnvio(p, e) * (1 + D.devoluciones * 0.5);
  const costoUnidad = desdeUSD(p, e.pais, D.catalogoUnidadUSD, 'servicios');
  const porMilPropia = 1000 * r.propia * contrib - 1000 * costoUnidad;
  const porMilAlq = 1000 * r.alquilada * contrib - 1000 * costoUnidad - desdeUSD(p, e.pais, D.listaMilUSD, 'servicios');
  const cac = r.alquilada > 0 ? Math.max(0, -porMilAlq) / (1000 * r.alquilada) : 0;
  return [
    metrica('epoca', 'Compras por catálogo en el país (respecto de la mejor época)', mercadoCatalogo(p, e), 'porcentaje', ['Con el comercio electrónico, cada año menos gente pide por catálogo y la lista se gasta más rápido.'], { decimales: 0, tono: mercadoCatalogo(p, e) < 0.5 ? 'alerta' : 'neutro' }),
    metrica('lista', 'Clientes en tu lista', o.lista, 'numero', [`Se gasta ${formatoPorcentaje(D.bajaLista, 0)} por año (mudanzas, gente que deja de comprar); crece con los compradores de listas alquiladas y avisos.`, `Interesados que pidieron el catálogo: ${formatoNumero(o.interesados)}`], { decimales: 0 }),
    metrica('respuesta', 'Respuesta de tu lista', r.propia, 'porcentaje', [`Lista propia: ${formatoPorcentaje(r.propia, 1)} · alquilada: ${formatoPorcentaje(r.alquilada, 1)} · avisos: ${formatoPorcentaje(r.avisos, 1)}`, 'Sube con buenos precios, envío gratis y en Navidad; baja con la crisis y con internet.'], { decimales: 1 }),
    metrica('porMil', 'Ganancia por cada mil catálogos', porMilPropia, 'dinero', [`A tu lista: ${formatoMoneda(redondear(porMilPropia), moneda)}`, `A una lista alquilada: ${formatoMoneda(redondear(porMilAlq), moneda)} (cada cliente nuevo cuesta ~${formatoMoneda(redondear(cac), moneda)})`, `Cada pedido deja ${formatoMoneda(redondear(contrib), moneda)} después de mercadería, envío y devoluciones.`], { moneda, tono: porMilPropia > 0 ? 'bien' : 'alerta' }),
    metrica('temporada', t ? `Pedidos de ${nombreTemporadaCatalogo(e, t.indice)}` : 'Pedidos de la temporada', t?.pedidos ?? 0, 'numero', t ? [`Esperados: ${formatoNumero(t.esperados * (t.revelado ? t.acierto : 1))}`, `Perdidos (teléfono ocupado, sin stock): ${formatoNumero(t.perdidos)}`, `Clientes nuevos: ${formatoNumero(t.nuevos)}`] : ['Todavía no salió ningún catálogo.'], { decimales: 0 }),
    metrica('stock', 'Mercadería en el depósito', o.stock, 'dinero', [o.enCamino ? `En camino: ${formatoMoneda(o.enCamino.valor, moneda)}, llega en ${Math.max(0, o.enCamino.semanaLlegada - p.semana)} semanas` : 'Nada en camino.', `Próximo catálogo: ${nombreTemporadaCatalogo(e, prox.indice)}, en ${prox.semana - p.semana} semanas.`, 'Lo que sobra al final de la temporada se liquida a 40% del costo.'], { moneda }),
    metrica('margenBruto', 'Margen después de catálogos', ventas > 0 ? 1 - (costo + catalogos) / ventas : 0, 'porcentaje', [ventas > 0 ? `Últimos 12 meses: ventas ${formatoMoneda(ventas, moneda)} − mercadería y envíos ${formatoMoneda(costo, moneda)} − catálogos ${formatoMoneda(catalogos, moneda)}` : 'Sin ventas todavía.', 'Lo normal: 40% a 50% antes de los catálogos.'], { termino: 'margenBruto', decimales: 0 }),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const ventas = ult.length > 0 ? redondear((er.ventas * 12) / ult.length) : 0;
  const ebitda = ult.length > 0 ? redondear((er.ebitda * 12) / ult.length) : 0;
  const futuro = limitar(mercadoEpocaPais({ ...p, semana: p.semana + 4 * 52 } as EstadoPartida, 'catalogo', e.pais) / Math.max(0.01, mercadoCatalogo(p, e)), 0, 1.1);
  const margen = ventas > 0 ? ebitda / ventas : 0;
  const mult = limitar(0.5 + margen * 3, 0.2, 1.1) * futuro;
  const ajuste = p.mundo.paises[e.pais].humorInversor * (e.pais === 'AR' ? 0.75 : 1);
  const porVentas = redondear(Math.max(0, ventas) * mult * ajuste);
  const lista = redondear(o.lista * desdeUSD(p, e.pais, 4, 'servicios') * futuro);
  const activos = Math.max(0, redondear(valorLibrosBienes(e) * 0.3 + o.stock * 0.4) + e.libro.saldos.caja - -e.libro.saldos.deudaBancaria - -e.libro.saldos.cuentasPorPagar);
  const pasos = [
    `Ventas anualizadas: ${formatoMoneda(ventas, moneda)}, margen EBITDA ${formatoPorcentaje(margen, 0)}`,
    `Múltiplo de ventas: ${formatoNumero(mult, 2)} (0,5 a 1 según el margen, × lo que va a quedar del mercado en cuatro años: ${formatoNumero(futuro, 2)})`,
    `× humor de los inversores${e.pais === 'AR' ? ' y riesgo país' : ''} (${formatoNumero(ajuste, 2)})`,
    `Por ventas: ${formatoMoneda(porVentas, moneda)}`,
    `Por la lista de clientes (${formatoNumero(o.lista)} a lo que se paga un comprador): ${formatoMoneda(lista, moneda)}`,
    `Piso por activos (depósito, mercadería a 40%, caja, menos deudas): ${formatoMoneda(activos, moneda)}`,
  ];
  const valor = Math.max(porVentas, Math.min(lista, porVentas * 2 + lista * 0.3), activos);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const ocup = limitar(o.semana.pedidos / Math.max(1, (personas(area(e, 'deposito')) || 1) * D.pedidosPorOperario), 0, 1);
  const etapa = !o.depositoAbierto ? 0 : o.lista > 150_000 ? 4 : o.lista > 60_000 ? 3 : o.lista > 20_000 ? 2 : 1;
  return {
    familia: 'online',
    etapa,
    lugar: ['Armando el depósito', 'Un depósito con teléfonos', 'Un depósito grande', 'Un centro de distribución', 'Un gigante del catálogo'][etapa],
    personas: [
      { rol: 'operario', cantidad: Math.max(1, personas(area(e, 'deposito'))), ocupacion: ocup },
      { rol: 'atencion', cantidad: Math.max(1, personas(area(e, 'telefonistas'))), ocupacion: limitar(o.semana.llamadas / Math.max(1, personas(area(e, 'telefonistas')) * D.llamadasPorTelefonista), 0, 1) },
    ],
    vehiculos: o.semana.pedidos > 0 ? 1 : 0,
    vehiculosAfuera: o.semana.pedidos > 300 ? 1 : 0,
    actividad: ocup,
    luces: true,
    temporada: o.temporada && D.temporadas[o.temporada.indice].id === 'navidad' ? 'alta' : o.temporada ? 'normal' : 'baja',
    alerta: o.semana.perdidos > o.semana.pedidos * 0.2 && o.semana.pedidos > 0 ? 'sinStock' : null,
    tablero: [
      { etiqueta: 'Pedidos/sem', valor: formatoNumero(o.semana.pedidos, 0) },
      { etiqueta: 'Lista', valor: formatoNumero(o.lista, 0) },
    ],
    extras: { cajas: limitar(o.stock / Math.max(1, costoPedido(p, e) * 300), 0, 1), catalogo: 1, pedidos: o.semana.pedidos },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  return { pedidos: m.pedidos, clientes: o.lista, ventasUSD: aUSD(p, e.pais, m.ventas), mercadoEpoca: mercadoCatalogo(p, e) };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const tel = capacidadArea(p, e, 'telefonistas').valor * D.llamadasPorTelefonista;
  const dep = capacidadArea(p, e, 'deposito').valor * D.pedidosPorOperario;
  return { telefonistas: tel > 0 ? limitar(o.semana.llamadas / tel, 0, 2) : 1, deposito: dep > 0 ? limitar(o.semana.pedidos / dep, 0, 2) : 1, administracion: 0.8 };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  return {
    abiertos: o.depositoAbierto ? 1 : 0,
    enObra: o.depositoAbierto ? 0 : 1,
    temporada: o.temporada ? 1 : 0,
    navidad: o.temporada && D.temporadas[o.temporada.indice].id === 'navidad' ? 1 : 0,
    stockUSD: aUSD(p, e.pais, o.stock),
    lista: o.lista,
    mercadoEpoca: mercadoCatalogo(p, e),
    cicloNegativoMult: 1 + Math.max(0, -p.mundo.paises[e.pais].ciclo) * 2,
  };
}

function efectoEvento(_p: EstadoPartida, e: Empresa, efecto: string, valor: number, _az: EstadoAzar): string | null {
  const o = op(e);
  switch (efecto) {
    case 'acierto':
      if (o.temporada) o.temporada.acierto = limitar(o.temporada.acierto + valor, 0.4, 1.8);
      return null;
    case 'demoraStock':
      if (o.enCamino) o.enCamino.semanaLlegada += Math.round(valor);
      return o.enCamino ? `La mercadería llega ${Math.round(valor)} semanas más tarde.` : null;
    case 'lista':
      o.lista = Math.max(0, o.lista * (1 + valor));
      return null;
    case 'conocimiento':
      o.conocimientoMarca = limitar(o.conocimientoMarca + valor, 0, 0.9);
      return null;
  }
  return null;
}

function costoCierre(p: EstadoPartida, e: Empresa): number {
  let total = 0;
  for (const a of e.equipo.areas) for (const c of a.personas) total += c.cantidad * indemnizacion(e, sueldoArea(p, e, a), c.semanasExperiencia);
  for (const x of e.equipo.ejecutivos) total += indemnizacion(e, x.sueldo, p.semana - x.semanaIngreso);
  return total;
}

function cambiarMoneda(e: Empresa, r: (x: number) => number): void {
  const o = op(e);
  o.stock = r(o.stock);
  if (o.enCamino) o.enCamino.valor = r(o.enCamino.valor);
  for (const t of [...o.historia, ...(o.temporada ? [o.temporada] : [])] as TemporadaCatalogo[]) {
    t.ventas = r(t.ventas);
    t.costoCatalogos = r(t.costoCatalogos);
    t.sobrante = r(t.sobrante);
  }
  o.semana.ventas = r(o.semana.ventas);
  for (const m of [...o.meses, o.mesActual]) {
    m.ventas = r(m.ventas);
    m.costo = r(m.costo);
    m.personal = r(m.personal);
    m.catalogos = r(m.catalogos);
  }
}

export const RUBRO_MODULO_CATALOGO: ModuloFamilia = {
  id: 'online',
  crearOperacion,
  inversionInicial,
  semana,
  cierreMes,
  accion,
  metricas,
  valuar,
  escena,
  indicadores,
  sobrecarga,
  variables,
  efectoEvento,
  costoCierre,
  cambiarMoneda,
  semanasPrevision: 40,
  areaAutomatica: (e, a) => (e.rubro === 'catalogo' && (a === 'telefonistas' || a === 'deposito') ? 'Se calcula sola con los pedidos que se esperan en las semanas fuertes de la temporada.' : null),
};
