// Familia 9 · Marketplaces y plataformas: compraventa online y delivery de comida.
// Hay que conseguir dos (o tres) lados a la vez, en cada categoría o ciudad ("nodo"). La liquidez es la chance
// de que el que busca encuentre: sale de cuánta oferta tenés contra la que hace falta. Sin liquidez el
// comprador se va; sin compradores el vendedor se va. Al principio se subsidia (cupones, premios a vendedores)
// y el que primero llega a tener suficiente de los dos se lleva casi todo.
//
// Contabilidad: el comprador te paga todo; lo del vendedor (venta menos tu comisión y su IVA) queda como
// "plata de clientes" (pasivo) hasta que se le paga, una o dos semanas después. Tu ingreso es la comisión, el
// envío, la publicidad y las suscripciones; los cupones son marketing; los repartidores, costo de cada pedido.

import { mercadoEpoca } from '../mundo/tecnologias';
import type { DatosNodoPlataforma, DatosRubroPlataforma, DatosServicioPlataforma } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, ciudad, datosPais, desdeUSD, fechaDe, limitar, monedaDe, RUBROS } from '../contexto';
import { sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, gastar, pagarPasivo, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { Empresa, EstadoPartida, EstadoPlataforma, MesPlataforma, NodoPlataforma, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const SEMANAS_MES = 52 / 12;
/** De cada contacto de un canal, cuántos se vuelven compradores (con todo lo demás igual). */
const CONVERSION: Record<string, number> = { buscadores: 0.1, redes: 0.035, marca: 0.015, referidos: 0.45 };
/**
 * Parte de los compradores posibles que puede llegar a usarte (los demás están con otros o no compran online).
 * En compraventa competís con los gigantes del comercio online de todo el país; en delivery, ciudad por ciudad.
 */
function techoCompradores(e: Empresa): number {
  return esDelivery(e) ? 0.35 : 0.15;
}
const TECHO_OFERTA = 0.6;

export function datosPlataforma(e: Empresa): DatosRubroPlataforma {
  return RUBROS[e.rubro] as DatosRubroPlataforma;
}

function op(e: Empresa): EstadoPlataforma {
  if (e.operacion.tipo !== 'plataforma') throw new Error('La empresa no es una plataforma');
  return e.operacion;
}

export function esDelivery(e: Empresa): boolean {
  return datosPlataforma(e).tipo === 'delivery';
}

/** Los datos del nodo: la categoría, o el modelo de ciudad en delivery. */
export function datosNodo(e: Empresa, n: NodoPlataforma): DatosNodoPlataforma {
  const D = datosPlataforma(e);
  return D.nodos.find((x) => x.id === n.id) ?? D.nodos[0];
}

export function datosServicio(e: Empresa, id: string): DatosServicioPlataforma | undefined {
  return datosPlataforma(e).servicios.find((x) => x.id === id);
}

export function servicioActivo(o: EstadoPlataforma, id: string): boolean {
  return o.servicios[id]?.estado === 'si';
}

export function nodosAbiertos(o: EstadoPlataforma): NodoPlataforma[] {
  return o.nodos.filter((n) => n.estado === 'abierto');
}

/** Adultos que alcanza el nodo: la ciudad (delivery) o todo el país (compraventa). */
function adultosNodo(e: Empresa, n: NodoPlataforma): number {
  return (n.ciudadId ? ciudad(e.pais, n.ciudadId).poblacion : datosPais(e.pais).poblacion) * 0.7;
}

/** Compradores y vendedores (o restaurantes) que podrían usarte en el nodo. */
export function mercadoNodo(e: Empresa, n: NodoPlataforma): { compradores: number; oferta: number; repartidores: number } {
  const D = datosPlataforma(e);
  const d = datosNodo(e, n);
  const ad = adultosNodo(e, n);
  const pen = D.penetracion[e.pais];
  return {
    compradores: (ad * d.compradoresPorMil * pen) / 1000,
    oferta: (ad * d.vendedoresPorMil * (0.5 + pen * 0.5)) / 1000,
    repartidores: (ad * (D.repartidoresPorMil ?? 0)) / 1000,
  };
}

/**
 * Oferta que hace falta para que la mitad de lo que se busca aparezca. Crece con el mercado, pero menos que él:
 * un catálogo el doble de grande no necesita el doble de vendedores para cubrir lo que se busca.
 */
export function ofertaNecesaria(e: Empresa, n: NodoPlataforma): number {
  return Math.max(15, Math.sqrt(mercadoNodo(e, n).oferta) * datosNodo(e, n).ofertaNecesaria * 100);
}

/** Liquidez: la chance de que el que busca encuentre (0–1). Las exclusivas suman oferta. */
export function liquidez(e: Empresa, n: NodoPlataforma): number {
  const K = ofertaNecesaria(e, n);
  const ef = n.oferta + n.exclusivas * datosPlataforma(e).exclusivaOferta * K;
  return ef / (ef + K);
}

export function ticket(p: EstadoPartida, e: Empresa, n: NodoPlataforma): Centavos {
  const rel = n.ciudadId ? ciudad(e.pais, n.ciudadId).ingresoRelativo : 1;
  return redondear(desdeUSD(p, e.pais, datosNodo(e, n).ticketUSD, 'consumo') * rel);
}

export function envioMercado(p: EstadoPartida, e: Empresa): Centavos {
  return desdeUSD(p, e.pais, datosPlataforma(e).envioMercadoUSD ?? 0, 'gastronomia');
}

export function pagoRepartidorMercado(p: EstadoPartida, e: Empresa): Centavos {
  return desdeUSD(p, e.pais, datosPlataforma(e).pagoRepartidorUSD ?? 0, 'gastronomia');
}

function mesVacio(): MesPlataforma {
  return { gmv: 0, pedidos: 0, perdidos: 0, comisiones: 0, envios: 0, publicidad: 0, suscripciones: 0, cupones: 0, premios: 0, repartidores: 0, cobros: 0, fraude: 0, compradoresNuevos: 0, compradoresBajas: 0, ofertaNueva: 0, ofertaBajas: 0 };
}

function nodoNuevo(id: string, nombre: string, ciudadId: string | null, comision: number, rival: number): NodoPlataforma {
  return { id, nombre, ciudadId, estado: 'cerrado', semanasRestantes: 0, compradores: 0, oferta: 0, repartidores: 0, comision, cupon: 0, premioVendedor: 0, exclusivas: 0, rival, liquidez: 0, tiempoEntrega: 0, pedidos: 0, perdidos: 0, gmv: 0 };
}

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoPlataforma {
  const D = datosPlataforma(e);
  const escala = e.pais === 'US' ? 1 : 0.06;
  e.mercados.push(crearMercado(p, az, `${D.nombre} en ${datosPais(e.pais).nombre}`, D.nombresCompetidores, 5, D.calidadCompetidores, 0, (D.mercadoUSD / 50_000_000) * escala, opc.ciudadId));
  const porSeg = { barato: 0.85, intermedio: 1, premium: 1.12 }[e.segmento] ?? 1;
  const nodos: NodoPlataforma[] = [];
  if (D.tipo === 'delivery') {
    const d = D.nodos[0];
    for (const c of datosPais(e.pais).ciudades) {
      const n = nodoNuevo(c.id, c.nombre, c.id, Math.round(d.comisionMercado * porSeg * 100) / 100, Math.round((0.7 + sucesoNumero(az) * 0.7) * 100) / 100);
      if (c.id === opc.ciudadId) n.estado = 'abierto';
      nodos.push(n);
    }
  } else {
    const inicial = e.modelo === 'usados' ? 'usados' : 'electronica';
    for (const d of D.nodos) {
      const n = nodoNuevo(d.id, d.nombre, null, Math.round(d.comisionMercado * porSeg * 100) / 100, Math.round((0.7 + sucesoNumero(az) * 0.7) * 100) / 100);
      if (d.id === inicial) n.estado = 'abierto';
      nodos.push(n);
    }
  }
  const servicios: EstadoPlataforma['servicios'] = {};
  for (const s of D.servicios) servicios[s.id] = { estado: 'no', semanasRestantes: 0 };
  if (D.tipo === 'delivery' && e.modelo === 'suscripcion') servicios.suscripcion = { estado: 'si', semanasRestantes: 0 };
  const o: EstadoPlataforma = {
    tipo: 'plataforma',
    nodos,
    tarifaEnvio: redondear(envioMercado(p, e) * porSeg),
    pagoRepartidor: pagoRepartidorMercado(p, e),
    repartidoresEmpleados: false,
    recargoLaboral: 0,
    proteccion: D.tipo === 'compraventa' ? 1 : 0,
    servicios,
    cuotaSuscripcion: desdeUSD(p, e.pais, D.tipo === 'delivery' ? 9 : 7, 'software'),
    suscriptores: 0,
    porPagar: [],
    reputacion: limitar(40 + p.fundador.reputacion * 0.2 + (p.fundador.conocimiento.plataformas - 25) / 6, 25, 65),
    satisfaccion: 60,
    satisfaccionOferta: 60,
    confiabilidad: 96,
    semanasHuelga: 0,
    shockFraude: 1,
    semanasShockFraude: 0,
    competencia: 1,
    semana: { pedidos: 0, perdidos: 0, gmv: 0, usoSistema: 0 },
    mesActual: mesVacio(),
    meses: [],
  };
  e.operacion = o;
  return o;
}

/** Un número entre 0 y 1 del azar de la partida (para la fuerza de los rivales en cada nodo). */
function sucesoNumero(az: EstadoAzar): number {
  let x = 0;
  for (let i = 0; i < 8; i++) if (sucede(az, 0.5)) x += 1 / (1 << (i + 1));
  return x;
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const D = datosPlataforma(e);
  gastar(p, e, 'gastosGenerales', desdeUSD(p, e.pais, D.inversionInicialUSD, 'software'), 'Puesta en marcha: la app, el sitio, los pagos y los términos legales', { iva: false });
  comprarBien(p, e, 'Computadoras y oficina', desdeUSD(p, e.pais, 6_000, 'consumo'), 36, { iva: false });
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const D = datosPlataforma(e);
  const moneda = monedaDe(e.pais);
  const delivery = D.tipo === 'delivery';

  // Primero se les paga a vendedores y restaurantes lo que vence (lo de la semana pasada ya está en la caja).
  const vence = o.porPagar.filter((x) => x.semana < p.semana).reduce((s, x) => s + x.monto, 0);
  o.porPagar = o.porPagar.filter((x) => x.semana >= p.semana);
  if (vence > 0) {
    const resto = pagarPasivo(p, e, 'fondosClientes', vence, delivery ? 'Pago a los restaurantes' : 'Pago a los vendedores', 'operativo');
    if (resto > 0) {
      o.porPagar.push({ semana: p.semana, monto: resto });
      o.satisfaccionOferta = limitar(o.satisfaccionOferta - 6, 0, 100);
      o.reputacion = limitar(o.reputacion - 2, 0, 100);
      sucesos.push({ tipo: 'alerta', titulo: delivery ? 'No pudiste pagarles a los restaurantes' : 'No pudiste pagarles a los vendedores', texto: `Faltaron ${formatoMoneda(resto, moneda)}: es plata de ellos que pasó por tu caja. Si se repite, se van y se corre la voz.`, frena: true });
    }
  }

  // Aperturas y servicios en marcha.
  for (const n of o.nodos) {
    if (n.estado === 'abriendo' && --n.semanasRestantes <= 0) {
      n.estado = 'abierto';
      sucesos.push({ tipo: 'empresa', titulo: `Abriste ${delivery ? 'en' : 'la categoría'} ${n.nombre}`, texto: delivery ? 'Ya se puede pedir. Ahora hacen falta restaurantes, comensales y repartidores a la vez.' : 'Ya se puede publicar y comprar. Ahora hay que llenarla de vendedores.', frena: false });
    }
    // Los rivales de cada nodo pelean más fuerte cuanto más mercado tenés (bajan comisiones, regalan cupones);
    // después de una guerra de cupones vuelven de a poco a ese nivel.
    if (n.estado === 'abierto') {
      const cuota = n.compradores / Math.max(1, mercadoNodo(e, n).compradores * techoCompradores(e));
      const objetivoRival = 1 + 2.5 * Math.min(1, cuota);
      n.rival += (objetivoRival - n.rival) * (n.rival > objetivoRival ? 0.01 : 0.02);
    }
  }
  for (const [id, s] of Object.entries(o.servicios)) {
    if (s.estado === 'armando' && --s.semanasRestantes <= 0) {
      s.estado = 'si';
      sucesos.push({ tipo: 'empresa', titulo: `Ya funciona: ${datosServicio(e, id)?.nombre.toLowerCase() ?? id}`, texto: 'Lo vas a ver en los números desde esta semana.', frena: false });
    }
  }
  if (o.semanasHuelga > 0) o.semanasHuelga--;
  if (o.semanasShockFraude > 0 && --o.semanasShockFraude <= 0) o.shockFraude = 1;

  const abiertos = nodosAbiertos(o);
  o.semana = { pedidos: 0, perdidos: 0, gmv: 0, usoSistema: 0 };
  const econ = efectoEconomia(p.mundo.paises[e.pais], D.sensibilidad.economia) * mercadoEpoca(p, e.rubro);
  const f = fechaDe(p);
  const estacion = delivery
    ? (f.mes >= 5 && f.mes <= 7) === (e.pais === 'AR') ? 1.1 : 0.94 // en invierno se pide más
    : f.mes >= 10 ? 1.3 : f.mes === 0 ? 0.85 : 1;
  const clima = delivery ? 0.9 + sucesoNumero(az) * 0.2 : 1;

  // Marketing: los contactos de los canales se reparten entre los nodos abiertos según su tamaño.
  // (en delivery, la publicidad llega a las ciudades donde estás; en compraventa, a todo el país)
  const adultosPais = delivery ? Math.max(1, abiertos.reduce((s, n) => s + adultosNodo(e, n), 0)) : datosPais(e.pais).poblacion * 0.7;
  let alcance = 0;
  let convertidos = 0;
  for (const canal of D.canales) {
    const ef = efectoCanal(p, e, canal, adultosPais / 52 / 20, 1 - bonusCargo(e, 'comercial') * 0.15);
    convertidos += ef.contactos * (CONVERSION[canal.id] ?? 0.03);
    alcance += (ef.contactos / Math.max(1, adultosPais / 20)) * canal.construyeMarca * 0.6;
  }
  const totalComp = o.nodos.reduce((s, n) => s + n.compradores, 0);
  alcance += ((totalComp * 2 * Math.max(0, (o.satisfaccion - 45) / 55)) / Math.max(1, adultosPais)) * 0.4;
  actualizarConocimiento(e, alcance, 0.01);
  const pesoTotal = abiertos.reduce((s, n) => s + mercadoNodo(e, n).compradores, 0);

  // Gente que atiende y modera: si no alcanza, sube el fraude y baja la satisfacción.
  const capModeracion = delivery ? 1 : (capacidadArea(p, e, 'confianza', bonusCargo(e, 'operaciones')).valor + 0.3) * D.vendedoresPorModerador;
  const ofertaTotal = abiertos.reduce((s, n) => s + n.oferta, 0);
  const moderacion = delivery ? 1 : limitar(capModeracion / Math.max(1, ofertaTotal), 0.3, 1);
  const subsShare = servicioActivo(o, 'suscripcion') && totalComp > 0 ? limitar(o.suscriptores / totalComp, 0, 0.8) : 0;
  const costoCobro = D.costoCobro[e.pais] * (servicioActivo(o, 'pagos') ? 0.6 : 1) * (1 - bonusCargo(e, 'finanzas') * 0.1);

  // Repartidores empleados: su capacidad se reparte entre las ciudades según los pedidos.
  const capEmpleados = delivery && o.repartidoresEmpleados ? capacidadArea(p, e, 'repartidores').valor * (D.pedidosPorRepartidor ?? 50) * 1.15 : 0;
  const capOps = delivery ? capacidadArea(p, e, 'operaciones', bonusCargo(e, 'operaciones')).valor + 0.5 : 1;
  const deseadosPrevios = abiertos.reduce((s, n) => s + Math.max(1, n.pedidos + n.perdidos), 0);

  // Comerciales: firman vendedores donde más falta hace.
  const capCom = capacidadArea(p, e, 'comerciales', bonusCargo(e, 'comercial')).valor * D.ofertaPorComercial * (1 + bonusCargo(e, 'comercial') * 0.3);
  const necesidad = abiertos.map((n) => (1 - liquidez(e, n)) * Math.sqrt(mercadoNodo(e, n).oferta));
  const necesidadTotal = necesidad.reduce((s, x) => s + x, 0);

  let ingresosSemana = 0;
  abiertos.forEach((n, i) => {
    const d = datosNodo(e, n);
    const mer = mercadoNodo(e, n);
    const L = liquidez(e, n);
    const tk = ticket(p, e, n);
    // Lo que paga el comprador contra lo que pagaría en otro lado.
    let precioRel = 1 - n.cupon;
    if (delivery) precioRel = (tk * (1 - n.cupon) + o.tarifaEnvio * (1 - subsShare)) / Math.max(1, tk + envioMercado(p, e));
    else precioRel *= 1 + (n.comision - d.comisionMercado) * 0.5; // los vendedores trasladan parte de la comisión al precio
    const porPrecio = limitar(Math.pow(Math.max(0.3, precioRel), D.elasticidadComprador), 0.4, 2.5);
    const proteccion = delivery ? 1 : 0.85 + o.proteccion * 0.07;
    const confianza = (0.6 + (o.reputacion / 100) * 0.6) * proteccion;
    const sat = Math.sqrt(Math.max(0.2, o.satisfaccion / 60));
    const atrComp = Math.pow(L, 0.6) * porPrecio * confianza * sat * o.competencia / Math.sqrt(Math.max(0.3, n.rival));

    // Pedidos que la gente quiere hacer.
    const frecSem = (d.frecuenciaMes / SEMANAS_MES) * (1 + 0.6 * subsShare) * (servicioActivo(o, 'envios') ? 1.15 : 1);
    let deseados = n.compradores * frecSem * (0.15 + 0.85 * L) * Math.sqrt(Math.min(1.5, porPrecio)) * confianza * econ * estacion * clima;
    if (e.cliente === 'empresas' || e.cliente === 'pymes') deseados *= 1.12;
    // Delivery: los repartidores ponen el techo en la hora pico.
    let pedidos = deseados;
    let tiempo = 0;
    if (delivery) {
      const ppr = (D.pedidosPorRepartidor ?? 50) * (1 + bonusCargo(e, 'operaciones') * 0.2) * (1 + bonusCargo(e, 'tecnologia') * 0.1);
      const porOps = limitar(capOps / Math.max(1, abiertos.length), 0.6, 1);
      let cap = o.repartidoresEmpleados ? (capEmpleados * Math.max(1, n.pedidos + n.perdidos)) / deseadosPrevios : n.repartidores * ppr;
      if (o.semanasHuelga > 0 && !o.repartidoresEmpleados) cap *= 0.45;
      cap *= porOps;
      pedidos = Math.min(deseados, cap * 1.05);
      const carga = deseados / Math.max(1, cap);
      tiempo = limitar(28 + Math.max(0, carga - 0.8) * 45 + (1 - porOps) * 25, 25, 90);
      // Repartidores independientes: se suman si hay pedidos y si se les paga bien.
      if (!o.repartidoresEmpleados) {
        const relPago = (o.pagoRepartidor * (1 + o.recargoLaboral)) / Math.max(1, pagoRepartidorMercado(p, e));
        const objetivo = Math.min(mer.repartidores, (deseados / ppr) * 1.15 * Math.pow(limitar(relPago, 0.3, 2), 1.4));
        n.repartidores = Math.max(0, n.repartidores + (objetivo - n.repartidores) * 0.25);
      }
    }
    const perdidos = Math.max(0, deseados - pedidos);
    n.pedidos = pedidos;
    n.perdidos = perdidos;
    n.liquidez = L;
    n.tiempoEntrega = tiempo;
    const gmv = redondear(pedidos * tk);
    n.gmv = gmv;

    // La plata: comisión (con su IVA), envío, lo del vendedor por pagar, cupones, repartidores, cobros y fraude.
    const comision = redondear(gmv * n.comision);
    if (comision > 0) vender(p, e, comision, delivery ? 'Comisiones de los restaurantes' : 'Comisiones de los vendedores', { origen: 'clientes' });
    const ivaCom = redondear(comision * (e.pais === 'AR' ? 0.21 : 0));
    const aPagar = gmv - comision - ivaCom;
    if (aPagar > 0) {
      mover(e.libro, p.semana, delivery ? 'Pedidos cobrados para los restaurantes' : 'Ventas cobradas para los vendedores', 'caja', 'fondosClientes', aPagar, 'operativo');
      o.porPagar.push({ semana: p.semana + D.plazoPago - 1, monto: aPagar });
    }
    let envios = 0;
    if (delivery) {
      envios = redondear(pedidos * (1 - subsShare) * o.tarifaEnvio);
      if (envios > 0) vender(p, e, envios, 'Envíos cobrados a los comensales', { origen: 'clientes' });
    }
    const cupones = redondear(gmv * n.cupon);
    if (cupones > 0) gastar(p, e, 'marketing', cupones, `Cupones (${n.nombre})`, { iva: false });
    let costoRep = 0;
    if (delivery && !o.repartidoresEmpleados) {
      costoRep = redondear(pedidos * o.pagoRepartidor * (1 + o.recargoLaboral));
      gastar(p, e, 'costoVentas', costoRep, `Repartidores (${n.nombre})`, { iva: false });
    }
    if (servicioActivo(o, 'envios')) gastar(p, e, 'costoVentas', redondear(pedidos * desdeUSD(p, e.pais, 1.2, 'consumo')), 'Envíos subsidiados', { iva: false });
    const cobros = redondear((gmv + envios) * costoCobro);
    gastar(p, e, 'comisiones', cobros, 'Procesamiento de los cobros', { iva: false });
    const fraude = redondear(gmv * d.fraude * (1 - 0.22 * o.proteccion) * (1.6 - 0.6 * moderacion) * o.shockFraude);
    gastar(p, e, 'otrosGastos', fraude, 'Fraude, contracargos y devoluciones que pagás vos', { iva: false });
    let publicidad = 0;
    const sp = datosServicio(e, 'publicidad');
    if (servicioActivo(o, 'publicidad') && sp && n.oferta >= (sp.ofertaMinima ?? 0) * 0.3) {
      publicidad = redondear(gmv * 0.02 * limitar(n.oferta / ((sp.ofertaMinima ?? 100) * 3), 0.1, 1));
      vender(p, e, publicidad, 'Publicidad de vendedores', { origen: 'clientes' });
    }
    const m = o.mesActual;
    m.gmv += gmv;
    m.pedidos += pedidos;
    m.perdidos += perdidos;
    m.comisiones += comision;
    m.envios += envios;
    m.publicidad += publicidad;
    m.cupones += cupones;
    m.repartidores += costoRep;
    m.cobros += cobros;
    m.fraude += fraude;
    o.semana.pedidos += pedidos;
    o.semana.perdidos += perdidos;
    o.semana.gmv += gmv;
    ingresosSemana += comision + envios + publicidad;

    // Compradores que llegan y que se van.
    const libre = limitar(1 - n.compradores / Math.max(1, mer.compradores * techoCompradores(e)), 0, 1);
    const parte = pesoTotal > 0 ? mer.compradores / pesoTotal : 0;
    let nuevos = convertidos * parte * Math.min(2, atrComp) * libre;
    // Boca a boca: el que encontró lo que buscaba lo cuenta (es el efecto red).
    nuevos += n.compradores * 0.007 * L * Math.max(0, (o.satisfaccion - 25) / 35) * libre * libre;
    // Los que ya te conocen y un día prueban (en una ciudad, la app que ves en las motos y en las vidrieras).
    nuevos += mer.compradores * e.marketing.conocimiento * (delivery ? 0.002 : 0.0006) * atrComp * libre * libre;
    nuevos += mer.compradores * n.cupon * 0.004 * libre; // los que vienen por el cupón
    const tarde = delivery ? Math.max(0, tiempo - 35) / 200 : 0;
    const fuga = 0.022 + (1 - L) * 0.06 + n.cupon * 0.15 + Math.max(0, 50 - o.satisfaccion) / 400 + tarde;
    const bajas = n.compradores * (fuga / SEMANAS_MES) * Math.pow(Math.max(0.3, n.rival), 0.7) / Math.sqrt(Math.max(0.5, o.competencia)) * (1 - subsShare * 0.5);
    n.compradores = Math.max(0, n.compradores + nuevos - bajas);
    m.compradoresNuevos += nuevos;
    m.compradoresBajas += bajas;

    // Vendedores (o restaurantes): los firma el equipo comercial y llegan solos donde hay compradores.
    const refPorVendedor = (mer.compradores * 0.05 * frecSem) / ofertaNecesaria(e, n);
    const relVentas = n.oferta > 0 ? pedidos / n.oferta / Math.max(1e-6, refPorVendedor) : 1;
    const porComision = limitar(Math.pow(n.comision / Math.max(0.01, d.comisionMercado), D.elasticidadVendedor), 0.3, 3);
    const premio = 1 + Math.min(1.5, aUSD(p, e.pais, n.premioVendedor) / Math.max(20, d.ticketUSD * 3));
    const atrVend = porComision * Math.pow(limitar(relVentas, 0.2, 3), 0.4) * (0.7 + o.satisfaccionOferta / 200) * premio;
    const libreOf = limitar(1 - n.oferta / Math.max(1, mer.oferta * TECHO_OFERTA), 0, 1);
    let nuevosOf = necesidadTotal > 0 ? (capCom * necesidad[i]) / necesidadTotal * Math.min(2, atrVend) * libreOf : 0;
    nuevosOf += mer.oferta * 0.0012 * Math.pow(limitar(n.compradores / Math.max(1, mer.compradores * 0.05), 0, 4), 0.7) * atrVend * libreOf;
    nuevosOf += mer.oferta * e.marketing.conocimiento * 0.0003 * libreOf;
    const premios = redondear(nuevosOf * n.premioVendedor);
    if (premios > 0) {
      gastar(p, e, 'marketing', premios, `Premios a ${delivery ? 'restaurantes' : 'vendedores'} nuevos (${n.nombre})`, { iva: false });
      m.premios += premios;
    }
    const fugaOf = 0.02 + (relVentas < 0.4 ? (0.4 - relVentas) * 0.12 : 0) + Math.max(0, 50 - o.satisfaccionOferta) / 500;
    const bajasOf = n.oferta * (fugaOf / SEMANAS_MES) / Math.sqrt(porComision);
    n.oferta = Math.max(0, n.oferta + nuevosOf - bajasOf);
    m.ofertaNueva += nuevosOf;
    m.ofertaBajas += bajasOf;
  });

  // Servidores según los pedidos.
  const servidores = redondear((o.semana.pedidos / 1000) * desdeUSD(p, e.pais, D.servidoresPorMilPedidosUSD, 'software'));
  gastar(p, e, 'servidores', servidores, 'Servidores (según los pedidos)', { iva: false });

  // Sistema: carga contra lo que aguantan tus desarrolladores (la plataforma en la nube aguanta algo sola).
  const capTec = (capacidadArea(p, e, 'tecnologia', bonusCargo(e, 'tecnologia')).valor + 0.6) * (1 + bonusCargo(e, 'tecnologia') * 0.4);
  const uso = o.semana.pedidos / D.pedidosPorDesarrollador / Math.max(0.1, capTec);
  o.semana.usoSistema = uso;
  const objetivoConf = limitar(99 - Math.max(0, uso - 0.85) * 60, 40, 99.5);
  o.confiabilidad = limitar(o.confiabilidad + (objetivoConf - o.confiabilidad) * 0.2, 0, 100);
  if (uso > 1.15 && sucede(az, Math.min(0.5, (uso - 1.15) * 0.8))) {
    o.reputacion = limitar(o.reputacion - 1.5, 0, 100);
    sucesos.push({ tipo: 'empresa', titulo: 'Se cayó la app en el peor momento', texto: `${delivery ? 'A la hora de la cena' : 'En plena tarde de compras'} no se podía comprar. El sistema está al ${formatoPorcentaje(uso, 0)} de lo que aguanta: hacen falta más desarrolladores.`, frena: false });
  }

  // Satisfacción de compradores y vendedores, y reputación.
  const usuarios = usuariosActivos(o);
  const capAt = (capacidadArea(p, e, 'atencion').valor + 1) * D.usuariosPorAtencion;
  const Lprom = abiertos.length > 0 ? abiertos.reduce((s, n) => s + n.liquidez * (n.pedidos + 1), 0) / abiertos.reduce((s, n) => s + n.pedidos + 1, 0) : 0;
  const tiempoProm = delivery && o.semana.pedidos > 0 ? abiertos.reduce((s, n) => s + n.tiempoEntrega * n.pedidos, 0) / o.semana.pedidos : 0;
  let objetivo = 72 - (1 - Lprom) * 20 - Math.min(25, Math.max(0, usuarios / capAt - 1) * 20) - (100 - o.confiabilidad) * 0.8;
  if (delivery) objetivo -= Math.max(0, tiempoProm - 32) * 0.6;
  else objetivo += o.proteccion * 2.5 - (1 - moderacion) * 15;
  if (servicioActivo(o, 'publicidad')) objetivo -= 3;
  o.satisfaccion = limitar(o.satisfaccion + (objetivo - o.satisfaccion) * 0.1, 0, 100);
  const comPromedio = abiertos.length > 0 ? abiertos.reduce((s, n) => s + n.comision - datosNodo(e, n).comisionMercado, 0) / abiertos.length : 0;
  const ventasVend = abiertos.length > 0 ? abiertos.reduce((s, n) => s + n.liquidez, 0) / abiertos.length : 0.5;
  const objOf = 62 + (ventasVend - 0.5) * 30 - comPromedio * 120 - Math.min(20, Math.max(0, usuarios / capAt - 1) * 15);
  o.satisfaccionOferta = limitar(o.satisfaccionOferta + (objOf - o.satisfaccionOferta) * 0.08, 0, 100);
  const objRep = (o.satisfaccion * 0.6 + o.satisfaccionOferta * 0.4) * 0.9 + 8;
  o.reputacion = limitar(o.reputacion + (objRep - o.reputacion) * 0.02, 0, 100);

  // Rendimiento de la plata de los vendedores mientras pasa por tu caja.
  const libreCaja = Math.max(0, e.libro.saldos.caja);
  const rinde = redondear((libreCaja * Math.max(0.005, p.mundo.paises[e.pais].tasaBase) * 0.6) / 52);
  if (rinde > 0) vender(p, e, rinde, 'Rendimiento de la caja invertida a corto plazo', { exento: true, origen: 'inversiones' });
  void ingresosSemana;
  return sucesos;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const D = datosPlataforma(e);
  gastar(p, e, 'servidores', desdeUSD(p, e.pais, D.plataformaMesUSD, 'software'), 'Plataforma en la nube, mapas y herramientas', { iva: false });
  if (o.proteccion > 0) gastar(p, e, 'otrosGastos', costoProteccion(p, e, o, o.proteccion), 'Protección al comprador (verificación, mediación y garantía)', { iva: false });
  for (const [id, s] of Object.entries(o.servicios)) {
    const d = datosServicio(e, id);
    if (s.estado === 'si' && d && d.mensualUSD > 0) gastar(p, e, 'servidores', desdeUSD(p, e.pais, d.mensualUSD, 'software'), `Mantener: ${d.nombre.toLowerCase()}`, { iva: false });
  }
  // Suscripción: la cuota de los que ya están, y cuántos se suman o se van.
  if (servicioActivo(o, 'suscripcion')) {
    const comp = o.nodos.reduce((s, n) => s + n.compradores, 0);
    const ref = desdeUSD(p, e.pais, esDelivery(e) ? 9 : 7, 'software');
    const porPrecio = limitar(Math.pow(o.cuotaSuscripcion / Math.max(1, ref), -1.4), 0.2, 3);
    const objetivo = comp * (0.05 + 0.15 * limitar(o.satisfaccion / 70, 0, 1.3)) * porPrecio;
    o.suscriptores = Math.max(0, o.suscriptores + (objetivo - o.suscriptores) * 0.25);
    const cuotas = redondear(o.suscriptores * o.cuotaSuscripcion);
    if (cuotas > 0) {
      vender(p, e, cuotas, 'Cuotas de la suscripción', { origen: 'clientes' });
      o.mesActual.suscripciones += cuotas;
    }
  } else o.suscriptores = 0;

  o.meses.push(o.mesActual);
  if (o.meses.length > 36) o.meses.shift();
  o.mesActual = mesVacio();

  // Competencia: cómo te ven al lado de los demás.
  const m = e.mercados[0];
  const elasticidad = D.elasticidad[e.segmento];
  const cal = calidadServicio(o);
  const precioRel = precioRelativo(p, e, o);
  let atrComp = 0;
  const comps = competidoresActivos(m);
  for (const c of comps) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
  const atrUs = atractivo({ calidad: cal, precioRelativo: precioRel, conocimiento: Math.max(0.05, e.marketing.conocimiento) }, elasticidad);
  m.participacion = atrUs / Math.max(1e-9, atrUs + atrComp);
  const calComp = comps.reduce((s, c) => s + c.calidad, 0) / Math.max(1, comps.length) || 60;
  o.competencia = limitar(Math.pow(atractivo({ calidad: cal, precioRelativo: precioRel, conocimiento: 0.3 }, elasticidad) / Math.max(1e-9, atractivo({ calidad: calComp, precioRelativo: 1, conocimiento: 0.3 }, elasticidad)), 0.35), 0.6, 1.4);
  for (const c of comps) {
    c.participacion = atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad) / Math.max(1e-9, atrUs + atrComp);
    c.ventasSemana = c.participacion * 300;
  }
  const haceUnAnio = e.historial.length >= 12 ? e.historial[e.historial.length - 12].indicadores['participacion'] ?? 0 : 0;
  const escala = e.pais === 'US' ? 1 : 0.06;
  sucesos.push(...mesCompetidores(p, m, { precioRelativo: precioRel, calidad: cal, participacion: m.participacion, participacionHaceUnAnio: haceUnAnio, ventasSemanaUSDReferencia: (D.mercadoUSD * escala) / 52 / 50_000_000 }, az, D.nombresCompetidores, D.calidadCompetidores, 0, (D.mercadoUSD / 50_000_000) * escala));
  return sucesos;
}

/** Los que usaron la plataforma en el mes (los que compraron y los que venden): los que pueden reclamar. */
export function usuariosActivos(o: EstadoPlataforma): number {
  return o.semana.pedidos * SEMANAS_MES + nodosAbiertos(o).reduce((s, n) => s + n.oferta, 0);
}

/** Lo que ven los usuarios del servicio (0–100). */
export function calidadServicio(o: EstadoPlataforma): number {
  const L = nodosAbiertos(o).reduce((s, n) => Math.max(s, n.liquidez), 0);
  return limitar(o.reputacion * 0.4 + o.satisfaccion * 0.3 + L * 30 + (o.confiabilidad - 85) * 0.5, 5, 98);
}

/** Tu precio frente al del mercado (lo que paga el comprador). */
export function precioRelativo(p: EstadoPartida, e: Empresa, o: EstadoPlataforma): number {
  const ab = nodosAbiertos(o);
  if (ab.length === 0) return 1;
  const cupon = ab.reduce((s, n) => s + n.cupon, 0) / ab.length;
  if (!esDelivery(e)) {
    const com = ab.reduce((s, n) => s + n.comision - datosNodo(e, n).comisionMercado, 0) / ab.length;
    return (1 - cupon) * (1 + com * 0.5);
  }
  const tk = ticket(p, e, ab[0]);
  return (tk * (1 - cupon) + o.tarifaEnvio) / Math.max(1, tk + envioMercado(p, e));
}

/**
 * Lo que cuesta por mes la protección al comprador: una parte fija (el equipo que verifica y media) y otra que
 * crece con lo que se vende (las garantías que se pagan).
 */
export function costoProteccion(p: EstadoPartida, e: Empresa, o: EstadoPlataforma, nivel: number): Centavos {
  const D = datosPlataforma(e);
  const gmvMes = sumaMeses(o, 'gmv', 1);
  return redondear(nivel * (desdeUSD(p, e.pais, D.proteccionMesUSD * 0.2, 'servicios') + gmvMes * 0.003));
}

// ---------------- Decisiones ----------------

export function costoApertura(p: EstadoPartida, e: Empresa, n: NodoPlataforma): Centavos {
  const D = datosPlataforma(e);
  const rel = n.ciudadId ? limitar(ciudad(e.pais, n.ciudadId).poblacion / 5_000_000, 0.5, 2) : 1;
  return redondear(desdeUSD(p, e.pais, D.aperturaUSD, 'servicios') * rel);
}

export function costoExclusiva(p: EstadoPartida, e: Empresa, n: NodoPlataforma): Centavos {
  const D = datosPlataforma(e);
  return redondear(desdeUSD(p, e.pais, D.exclusivaUSD, 'servicios') * (1 + n.exclusivas * 0.5) * (1 - bonusCargo(e, 'comercial') * 0.2));
}

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, _az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const D = datosPlataforma(e);
  const moneda = monedaDe(e.pais);
  const delivery = D.tipo === 'delivery';
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const nodosPedidos = (): NodoPlataforma[] | null => {
    if (a.nodo === 'todos') return nodosAbiertos(o).length > 0 ? nodosAbiertos(o) : o.nodos;
    const n = o.nodos.find((x) => x.id === a.nodo);
    return n ? [n] : null;
  };
  switch (a.tipo) {
    case 'abrir': {
      const n = o.nodos.find((x) => x.id === a.nodo);
      if (!n) return { ok: false, mensaje: 'No existe.' };
      if (n.estado !== 'cerrado') return { ok: false, mensaje: 'Ya está abierto o abriendo.' };
      const costo = costoApertura(p, e, n);
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Abrir cuesta ${formatoMoneda(costo, moneda)} y no alcanza la caja.` };
      gastar(p, e, 'gastosGenerales', costo, `Lanzamiento: ${n.nombre}`, { iva: false });
      n.estado = 'abriendo';
      n.semanasRestantes = D.semanasApertura;
      const ref = nodosAbiertos(o)[0];
      if (ref) {
        n.comision = ref.comision;
        n.cupon = ref.cupon;
        n.premioVendedor = ref.premioVendedor;
      }
      return { ok: true, mensaje: `En ${formatoNumero(D.semanasApertura)} semanas abre ${n.nombre}. ${delivery ? 'Conviene tener comerciales para firmar restaurantes y pagar bien a los repartidores al principio.' : 'Conviene tener comerciales para llenarla de vendedores antes de traer compradores.'}` };
    }
    case 'comision': {
      const ns = nodosPedidos();
      const v = num('valor');
      if (!ns || !Number.isFinite(v) || v < 0 || v > 0.45) return { ok: false, mensaje: 'Comisión inválida.' };
      for (const n of ns) n.comision = Math.round(v * 1000) / 1000;
      const ref = datosNodo(e, ns[0]).comisionMercado;
      return { ok: true, mensaje: v > ref * 1.1 ? 'Comisión más alta que la de los demás: ganás más por venta, pero los vendedores se van o suben sus precios.' : v < ref * 0.9 ? 'Comisión más baja que la de los demás: atraés vendedores, pero cada venta te deja menos.' : 'Comisión parecida a la del mercado.' };
    }
    case 'cupon': {
      const ns = nodosPedidos();
      const v = num('valor');
      if (!ns || !Number.isFinite(v) || v < 0 || v > 0.4) return { ok: false, mensaje: 'Cupón inválido.' };
      for (const n of ns) n.cupon = Math.round(v * 100) / 100;
      return { ok: true, mensaje: v > 0 ? `Pagás ${formatoPorcentaje(v, 0)} de cada compra: llegan más compradores (y muchos se van cuando se termina).` : 'Sin cupones.' };
    }
    case 'premio': {
      const ns = nodosPedidos();
      const v = num('valor');
      if (!ns || !Number.isFinite(v) || v < 0) return { ok: false, mensaje: 'Premio inválido.' };
      for (const n of ns) n.premioVendedor = redondear(v);
      return { ok: true, mensaje: v > 0 ? `Cada ${delivery ? 'restaurante' : 'vendedor'} nuevo cobra ${formatoMoneda(v, moneda)} por sumarse: llegan más rápido.` : 'Sin premio por sumarse.' };
    }
    case 'exclusiva': {
      const n = o.nodos.find((x) => x.id === a.nodo);
      if (!n || n.estado !== 'abierto') return { ok: false, mensaje: 'Tiene que estar abierto.' };
      const costo = costoExclusiva(p, e, n);
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Cuesta ${formatoMoneda(costo, moneda)} y no alcanza la caja.` };
      gastar(p, e, 'marketing', costo, `Exclusiva con ${delivery ? 'una cadena' : 'un vendedor grande'} (${n.nombre})`, { iva: false });
      n.exclusivas++;
      return { ok: true, mensaje: delivery ? `Una cadena conocida vende solo con vos en ${n.nombre}: la gente la busca y te encuentra a vos.` : `Un vendedor grande publica todo su catálogo solo con vos en ${n.nombre}.` };
    }
    case 'tarifaEnvio': {
      const v = num('valor');
      if (!delivery || !Number.isFinite(v) || v < 0) return { ok: false, mensaje: 'Inválido.' };
      o.tarifaEnvio = redondear(v);
      return { ok: true, mensaje: v < envioMercado(p, e) * 0.9 ? 'Envío más barato que el de los demás: más pedidos, menos margen.' : v > envioMercado(p, e) * 1.1 ? 'Envío más caro: cada pedido deja más, pero piden menos.' : 'Envío como el de los demás.' };
    }
    case 'pagoRepartidor': {
      const v = num('valor');
      if (!delivery || !Number.isFinite(v) || v <= 0) return { ok: false, mensaje: 'Inválido.' };
      o.pagoRepartidor = redondear(v);
      return { ok: true, mensaje: v < pagoRepartidorMercado(p, e) * 0.9 ? 'Pagás menos que los demás: se van a la competencia y faltan en la hora pico.' : 'Pagás bien: aparecen más repartidores.' };
    }
    case 'repartidores': {
      if (!delivery) return { ok: false, mensaje: 'Solo en delivery.' };
      o.repartidoresEmpleados = a.empleados === true;
      return { ok: true, mensaje: o.repartidoresEmpleados ? 'Los repartidores pasan a ser empleados: sueldo fijo aunque no haya pedidos, pero no dependés de que aparezcan ni de una ley nueva. Contratalos en Equipo.' : 'Los repartidores trabajan por su cuenta: les pagás por pedido.' };
    }
    case 'proteccion': {
      const v = num('nivel');
      if (!Number.isFinite(v) || v < 0 || v > 3) return { ok: false, mensaje: 'Nivel inválido.' };
      o.proteccion = Math.round(v);
      return { ok: true, mensaje: o.proteccion === 0 ? 'Sin protección: ahorrás, pero el fraude lo pagás vos y la gente desconfía.' : `Protección nivel ${o.proteccion}: unos ${formatoMoneda(costoProteccion(p, e, o, o.proteccion), moneda)} por mes con lo que vendés hoy (crece con las ventas), menos fraude y más confianza.` };
    }
    case 'servicio': {
      const d = datosServicio(e, String(a.id));
      const s = o.servicios[String(a.id)];
      if (!d || !s) return { ok: false, mensaje: 'No existe.' };
      if (a.activo === false) {
        s.estado = 'no';
        return { ok: true, mensaje: `Dejaste ${d.nombre.toLowerCase()}.` };
      }
      if (s.estado !== 'no') return { ok: false, mensaje: 'Ya lo tenés o se está armando.' };
      if (d.id === 'suscripcion' && !delivery && !servicioActivo(o, 'envios')) return { ok: false, mensaje: 'Primero hacen falta los envíos con tu marca.' };
      const costo = desdeUSD(p, e.pais, d.costoUSD, 'software');
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Cuesta ${formatoMoneda(costo, moneda)} y no alcanza la caja.` };
      gastar(p, e, 'investigacion', costo, `Desarrollo: ${d.nombre.toLowerCase()}`, { iva: false });
      s.estado = 'armando';
      s.semanasRestantes = d.semanas;
      return { ok: true, mensaje: `Listo en ${formatoNumero(d.semanas)} semanas.` };
    }
    case 'cuota': {
      const v = num('valor');
      if (!Number.isFinite(v) || v <= 0) return { ok: false, mensaje: 'Cuota inválida.' };
      o.cuotaSuscripcion = redondear(v);
      return { ok: true, mensaje: 'Cuota actualizada.' };
    }
    default:
      return { ok: false, mensaje: 'Acción desconocida.' };
  }
}

// ---------------- Métricas ----------------

function doce(e: Empresa): { ventas: Centavos; ebitda: Centavos; meses: number; movs: ReturnType<typeof sumarMovimientos> } {
  const ult = e.historial.slice(-12);
  const movs = sumarMovimientos(ult);
  const er = estadoResultados(movs);
  return { ventas: er.ventas, ebitda: er.ebitda, meses: ult.length, movs };
}

export function sumaMeses(o: EstadoPlataforma, k: keyof MesPlataforma, n = 12): number {
  return o.meses.slice(-n).reduce((s, m) => s + m[k], 0);
}

/** Ingresos netos del año: lo que te queda de lo vendido (comisión, envíos, publicidad, suscripciones). */
export function ingresosNetos(o: EstadoPlataforma, n = 12): Centavos {
  return sumaMeses(o, 'comisiones', n) + sumaMeses(o, 'envios', n) + sumaMeses(o, 'publicidad', n) + sumaMeses(o, 'suscripciones', n);
}

/** Lo que deja cada pedido después de sus costos variables (repartidor, cobro, fraude, cupones). */
export function contribucionPorPedido(o: EstadoPlataforma, n = 3): number {
  const pedidos = sumaMeses(o, 'pedidos', n);
  if (pedidos <= 0) return 0;
  return (ingresosNetos(o, n) - sumaMeses(o, 'repartidores', n) - sumaMeses(o, 'cobros', n) - sumaMeses(o, 'fraude', n) - sumaMeses(o, 'cupones', n) - sumaMeses(o, 'premios', n)) / pedidos;
}

function metricas(_p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const D = datosPlataforma(e);
  const moneda = monedaDe(e.pais);
  const delivery = D.tipo === 'delivery';
  const gmv = sumaMeses(o, 'gmv');
  const netos = ingresosNetos(o);
  const pedidos = sumaMeses(o, 'pedidos');
  const comp = o.nodos.reduce((s, n) => s + n.compradores, 0);
  const of = o.nodos.reduce((s, n) => s + n.oferta, 0);
  const ab = nodosAbiertos(o);
  const L = ab.length > 0 ? ab.reduce((s, n) => s + n.liquidez * (n.pedidos + 1), 0) / ab.reduce((s, n) => s + n.pedidos + 1, 0) : 0;
  const bajas = sumaMeses(o, 'compradoresBajas', 3);
  const contrib = contribucionPorPedido(o);
  const lista: Metrica[] = [
    metrica('gmv', 'Volumen vendido (GMV, 12 meses)', gmv, 'dinero', [`Todo lo que se compró por tu ${delivery ? 'app' : 'sitio'}: ${formatoNumero(pedidos, 0)} pedidos.`, 'No es tuyo: casi todo es de los vendedores. Lo tuyo es la comisión.'], { moneda }),
    metrica('tomas', 'Te quedás de cada venta', gmv > 0 ? netos / gmv : 0, 'porcentaje', [
      `Comisiones ${formatoMoneda(sumaMeses(o, 'comisiones'), moneda)}${delivery ? `, envíos ${formatoMoneda(sumaMeses(o, 'envios'), moneda)}` : ''}, publicidad ${formatoMoneda(sumaMeses(o, 'publicidad'), moneda)} y suscripciones ${formatoMoneda(sumaMeses(o, 'suscripciones'), moneda)}, sobre lo vendido.`,
      'Es la "comisión efectiva" (take rate) que miran los inversores.',
    ], { decimales: 1 }),
    metrica('netos', 'Ingresos netos (12 meses)', netos, 'dinero', ['Lo que te queda de lo vendido antes de pagar repartidores, cobros, fraude, sueldos y todo lo demás.'], { moneda }),
    metrica('liquidez', 'Liquidez', L, 'porcentaje', [
      delivery ? 'La chance de que el que abre la app encuentre lo que quiere comer cerca.' : 'La chance de que el que busca algo lo encuentre publicado.',
      `Sale de cuántos ${delivery ? 'restaurantes' : 'vendedores'} tenés contra los que hacen falta en cada ${delivery ? 'ciudad' : 'categoría'}. Con menos de 50%, los compradores se van.`,
    ], { decimales: 0, tono: L < 0.4 && ab.length > 0 ? 'alerta' : 'neutro' }),
    metrica('contribucion', 'Contribución por pedido', contrib, 'dinero', [
      'Lo que deja cada pedido después de lo que cuesta ese pedido: repartidor, cobro, fraude, cupones y premios (últimos 3 meses).',
      contrib < 0 ? 'Negativa: cada pedido pierde plata. Al principio es normal; si dura, crecer te funde.' : 'Positiva: más pedidos pagan los costos fijos.',
    ], { moneda, termino: 'contribucionPedido', tono: contrib < 0 ? 'alerta' : 'neutro' }),
    metrica('compradores', delivery ? 'Comensales activos' : 'Compradores activos', comp, 'numero', [`En los últimos 3 meses se fueron ${formatoNumero(bajas, 0)}.`, `Retención mensual: ${formatoPorcentaje(comp > 0 ? 1 - bajas / 3 / comp : 0, 0)}.`], { decimales: 0 }),
    metrica('oferta', delivery ? 'Restaurantes' : 'Vendedores', of, 'numero', ab.map((n) => `${n.nombre}: ${formatoNumero(n.oferta, 0)}${n.exclusivas > 0 ? ` (+${n.exclusivas} en exclusiva)` : ''}`), { decimales: 0 }),
    metrica('frecuencia', 'Compras por comprador al mes', comp > 0 ? sumaMeses(o, 'pedidos', 3) / 3 / comp : 0, 'numero', ['Cuántas veces por mes compra cada uno. La suscripción la sube mucho.'], { decimales: 2 }),
  ];
  if (delivery) {
    const rep = ab.reduce((s, n) => s + n.repartidores, 0);
    const tiempo = o.semana.pedidos > 0 ? ab.reduce((s, n) => s + n.tiempoEntrega * n.pedidos, 0) / o.semana.pedidos : 0;
    lista.push(
      metrica('tiempo', 'Tiempo de entrega', tiempo, 'numero', ['Minutos promedio desde que piden hasta que llega. Con pocos repartidores en la hora pico, se dispara y la gente deja de pedir.', `Pedidos perdidos esta semana: ${formatoNumero(o.semana.perdidos, 0)}.`], { decimales: 0, tono: tiempo > 45 ? 'alerta' : 'neutro', ...(o.semana.pedidos <= 0 ? { textoValor: '—' } : {}) }),
      metrica('repartidores', 'Repartidores', o.repartidoresEmpleados ? personas(area(e, 'repartidores')) : rep, 'numero', [o.repartidoresEmpleados ? 'Empleados con sueldo fijo.' : `Trabajan por su cuenta; les pagás ${formatoMoneda(o.pagoRepartidor * (1 + o.recargoLaboral), moneda)} por pedido.`], { decimales: 0 }),
    );
  } else {
    lista.push(metrica('fraude', 'Fraude y reclamos', gmv > 0 ? sumaMeses(o, 'fraude') / gmv : 0, 'porcentaje', ['Estafas, contracargos y devoluciones que terminás pagando vos, sobre lo vendido.', `Lo bajan la protección al comprador (nivel ${o.proteccion}) y los moderadores.`], { decimales: 2 }));
  }
  return lista;
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const delivery = esDelivery(e);
  const pasos: string[] = [];
  const v = doce(e);
  const caja = Math.max(0, e.libro.saldos.caja + e.libro.saldos.fondosClientes);
  const meses = Math.max(1, Math.min(12, o.meses.length));
  const gmv = (sumaMeses(o, 'gmv') * 12) / meses;
  const netos = (ingresosNetos(o) * 12) / meses;
  if (netos <= 0) {
    pasos.push('Todavía no vende: vale lo que tiene (caja propia y sistemas).');
    return { valor: redondear(caja + valorLibrosBienes(e)), pasos };
  }
  const ult = o.meses.slice(-12);
  const ant = o.meses.slice(-24, -12);
  const gAhora = ult.reduce((s, m) => s + m.gmv, 0);
  const gAntes = ant.reduce((s, m) => s + m.gmv, 0);
  const crec = ant.length >= 12 && gAntes > 0 ? gAhora / gAntes - 1 : 0;
  const m = e.mercados[0];
  const lider = m && competidoresActivos(m).every((c) => c.participacion < m.participacion);
  const margen = netos > 0 ? (v.ebitda * (12 / Math.max(1, v.meses))) / netos : 0;
  const humor = p.mundo.paises[e.pais].humorInversor * (p.mundo.humorSoftware ?? 1);
  let valor: number;
  if (!delivery) {
    let mult = 0.35;
    pasos.push(`Un marketplace se compra por lo que se vende en él: base 0,35 veces el volumen anual (${formatoMoneda(redondear(gmv), moneda)}).`);
    const porCrec = limitar(crec * 0.6, -0.2, 0.5);
    mult += porCrec;
    if (ant.length >= 12) pasos.push(`${porCrec >= 0 ? '+' : ''}${formatoNumero(porCrec, 2)} por el crecimiento (${formatoPorcentaje(crec, 0)} en el año)`);
    if (lider) {
      mult += 0.2;
      pasos.push('+0,2 por ser el número uno (el efecto red lo protege)');
    }
    const porMargen = limitar(margen * 0.3, -0.15, 0.2);
    mult += porMargen;
    pasos.push(`${porMargen >= 0 ? '+' : ''}${formatoNumero(porMargen, 2)} por el margen (${formatoPorcentaje(margen, 0)} de los ingresos netos)`);
    mult *= humor;
    pasos.push(`× ${formatoNumero(humor, 2)} por el humor de los inversores con la tecnología`);
    if (e.pais === 'AR') {
      mult *= 0.6;
      pasos.push('× 0,6 por riesgo país');
    }
    mult = limitar(mult, 0.1, 0.8);
    pasos.push(`Múltiplo final: ${formatoNumero(mult, 2)} × volumen anual`);
    valor = gmv * mult;
  } else {
    let mult = 2.5;
    pasos.push(`Una app de delivery se compra por sus ingresos netos: base 2,5 veces (${formatoMoneda(redondear(netos), moneda)} por año).`);
    const porCrec = limitar(crec * 3, -1, 2.5);
    mult += porCrec;
    if (ant.length >= 12) pasos.push(`${porCrec >= 0 ? '+' : ''}${formatoNumero(porCrec, 1)} por el crecimiento (${formatoPorcentaje(crec, 0)} en el año)`);
    if (lider) {
      mult += 0.5;
      pasos.push('+0,5 por ser el número uno en tus ciudades');
    }
    const porMargen = limitar(margen * 2, -1, 1);
    mult += porMargen;
    pasos.push(`${porMargen >= 0 ? '+' : ''}${formatoNumero(porMargen, 1)} por el margen (${formatoPorcentaje(margen, 0)})`);
    mult *= humor;
    pasos.push(`× ${formatoNumero(humor, 2)} por el humor de los inversores con la tecnología`);
    if (e.pais === 'AR') {
      mult *= 0.6;
      pasos.push('× 0,6 por riesgo país');
    }
    mult = limitar(mult, 0.8, 4);
    pasos.push(`Múltiplo final: ${formatoNumero(mult, 1)} × ingresos netos`);
    valor = netos * mult;
  }
  pasos.push(`Más la caja propia (${formatoMoneda(caja, moneda)}): la de los vendedores no cuenta.`);
  return { valor: redondear(Math.max(valor + caja, caja + valorLibrosBienes(e))), pasos };
}

// ---------------- Escena ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const delivery = esDelivery(e);
  const gente = e.equipo.areas.reduce((s, a) => s + (a.id === 'repartidores' ? 0 : personas(a)), 0) + e.equipo.ejecutivos.length;
  const etapa = gente <= 3 ? 0 : gente <= 12 ? 1 : gente <= 40 ? 2 : gente <= 120 ? 3 : 4;
  const lugares = ['Un departamento con dos computadoras', 'Una oficina chica con un mapa en la pared', 'Oficina con sala de operaciones', 'Varios pisos y un mapa gigante', 'Una sede propia'];
  const carga = sobrecarga(p, e);
  const roles = e.equipo.areas.filter((a) => a.id !== 'repartidores').map((a) => ({ rol: rolEscena(a.id), cantidad: personas(a), ocupacion: limitar(carga[a.id] ?? 0.6, 0, 1) }));
  roles.push({ rol: 'administracion', cantidad: e.equipo.ejecutivos.length, ocupacion: 0.7 });
  const ab = nodosAbiertos(o);
  const rep = delivery ? (o.repartidoresEmpleados ? personas(area(e, 'repartidores')) : ab.reduce((s, n) => s + n.repartidores, 0)) : 0;
  const L = ab.length > 0 ? ab.reduce((s, n) => s + n.liquidez, 0) / ab.length : 0;
  const moneda = monedaDe(e.pais);
  const extras: Record<string, number> = { tipo: delivery ? 1 : 0, nodos: o.nodos.length, abiertos: ab.length, liquidez: L, cajas: delivery ? 0 : Math.min(8, Math.round(Math.log10(1 + o.semana.pedidos) * 2)) };
  o.nodos.forEach((n, i) => {
    extras[`nodo${i}`] = n.estado === 'abierto' ? 1 + n.liquidez : n.estado === 'abriendo' ? 0.5 : 0;
  });
  return {
    familia: 'plataformas',
    etapa,
    lugar: lugares[etapa],
    personas: roles,
    vehiculos: Math.min(8, Math.round(Math.log10(1 + rep) * 3)),
    vehiculosAfuera: Math.min(6, Math.round(Math.log10(1 + o.semana.pedidos / 50) * 2)),
    actividad: limitar(0.3 + o.semana.usoSistema * 0.6, 0.2, 1),
    luces: true,
    temporada: 'normal',
    alerta: o.semana.usoSistema > 1.1 || o.confiabilidad < 85 ? 'sistemaCaido' : delivery && o.semana.perdidos > o.semana.pedidos * 0.15 ? 'faltanRepartidores' : ab.length > 0 && L < 0.25 ? (delivery ? 'pocosRestaurantes' : 'pocaOferta') : null,
    tablero: [
      { etiqueta: 'Pedidos por semana', valor: formatoNumero(o.semana.pedidos, 0) },
      { etiqueta: 'Vendido por semana', valor: formatoMonedaCorto(o.semana.gmv, moneda) },
      { etiqueta: 'Liquidez', valor: formatoPorcentaje(L, 0) },
    ],
    extras,
  };
}

function rolEscena(id: string): string {
  return { comerciales: 'ventas', atencion: 'soporte', tecnologia: 'ingenieria', confianza: 'analistas', operaciones: 'administracion' }[id] ?? 'administracion';
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ventasMes = e.libro.mes.movimientos.ventas ? -e.libro.mes.movimientos.ventas : 0;
  const ultimo = o.meses[o.meses.length - 1];
  const ab = nodosAbiertos(o);
  // Los inversores miran a un marketplace por sus ingresos netos: los toman como "recurrentes" (ARR).
  const netosMes = ultimo ? ultimo.comisiones + ultimo.envios + ultimo.publicidad + ultimo.suscripciones : 0;
  return {
    ventasUSD: aUSD(p, e.pais, Math.max(0, ventasMes || netosMes)),
    mrr: netosMes,
    arrUSD: aUSD(p, e.pais, netosMes * 12),
    clientes: o.nodos.reduce((s, n) => s + n.compradores, 0),
    gmvUSD: aUSD(p, e.pais, ultimo?.gmv ?? 0),
    pedidos: ultimo?.pedidos ?? 0,
    compradores: o.nodos.reduce((s, n) => s + n.compradores, 0),
    oferta: o.nodos.reduce((s, n) => s + n.oferta, 0),
    liquidez: ab.length > 0 ? ab.reduce((s, n) => s + n.liquidez, 0) / ab.length : 0,
    abiertos: ab.length,
    repartidores: ab.reduce((s, n) => s + n.repartidores, 0),
    satisfaccion: o.satisfaccion,
    participacion: e.mercados[0]?.participacion ?? 0,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const D = datosPlataforma(e);
  const r: Record<string, number> = {};
  const ab = nodosAbiertos(o);
  const usuarios = usuariosActivos(o);
  r.atencion = usuarios / ((capacidadArea(p, e, 'atencion').valor + 1) * D.usuariosPorAtencion);
  r.tecnologia = o.semana.usoSistema;
  // Los comerciales siempre tienen a quién llamar mientras falte oferta.
  r.comerciales = ab.some((n) => n.liquidez < 0.7) ? 1 : 0.5;
  if (e.equipo.areas.some((a) => a.id === 'confianza')) r.confianza = ab.reduce((s, n) => s + n.oferta, 0) / ((capacidadArea(p, e, 'confianza').valor + 0.3) * D.vendedoresPorModerador);
  if (e.equipo.areas.some((a) => a.id === 'operaciones')) r.operaciones = ab.length / (capacidadArea(p, e, 'operaciones').valor + 0.5);
  if (e.equipo.areas.some((a) => a.id === 'repartidores')) {
    const deseados = ab.reduce((s, n) => s + n.pedidos + n.perdidos, 0);
    r.repartidores = o.repartidoresEmpleados ? deseados / Math.max(1, capacidadArea(p, e, 'repartidores').valor * (D.pedidosPorRepartidor ?? 50) * 1.15) : 0;
  }
  return r;
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ab = nodosAbiertos(o);
  const gmvUSD = aUSD(p, e.pais, sumaMeses(o, 'gmv', 1));
  const gmvAnual = aUSD(p, e.pais, sumaMeses(o, 'gmv'));
  const cupon = ab.length > 0 ? ab.reduce((s, n) => s + n.cupon, 0) / ab.length : 0;
  return {
    vende: o.semana.pedidos > 0 ? 1 : 0,
    esDelivery: esDelivery(e) ? 1 : 0,
    esCompraventa: esDelivery(e) ? 0 : 1,
    independientes: esDelivery(e) && !o.repartidoresEmpleados && o.recargoLaboral < 0.2 ? 1 : 0,
    abiertos: ab.length,
    gmvMesUSD: gmvUSD,
    escala: limitar(Math.log10(1 + gmvAnual / 1_000_000), 0, 4),
    grande: gmvAnual > 20_000_000 ? 1 : 0,
    cuponesAltos: cupon > 0.1 ? 1 : 0,
    sinProteccion: !esDelivery(e) && o.proteccion === 0 ? 1 : 0,
    proteccionBaja: !esDelivery(e) && o.proteccion <= 1 ? 1 : 0,
    exclusivas: ab.reduce((s, n) => s + n.exclusivas, 0),
    sistemaCargado: Math.max(0, o.semana.usoSistema - 0.9) * 5,
    reputacionAlta: o.reputacion > 65 ? 1 : 0,
    esArgentina: e.pais === 'AR' ? 1 : 0,
    lider: (() => {
      const m = e.mercados[0];
      return m && competidoresActivos(m).every((c) => c.participacion < m.participacion) ? 1 : 0;
    })(),
  };
}

function efectoEvento(_p: EstadoPartida, e: Empresa, efecto: string, valor: number, _az: EstadoAzar): string | null {
  const o = op(e);
  const ab = nodosAbiertos(o);
  const mayor = [...ab].sort((a, b) => b.gmv - a.gmv)[0];
  switch (efecto) {
    case 'reputacion':
      o.reputacion = limitar(o.reputacion + valor, 0, 100);
      return null;
    case 'guerraCupones':
      if (mayor) {
        mayor.rival = Math.min(3, mayor.rival + valor);
        return mayor.nombre;
      }
      return null;
    case 'gigante':
      for (const n of o.nodos) n.rival = Math.min(3, n.rival + valor);
      return null;
    case 'recargoLaboral':
      if (esDelivery(e) && !o.repartidoresEmpleados) o.recargoLaboral += valor;
      return null;
    case 'huelga':
      o.semanasHuelga = Math.max(o.semanasHuelga, Math.round(valor));
      return null;
    case 'shockFraude':
      o.shockFraude = Math.max(o.shockFraude, 1 + valor);
      o.semanasShockFraude = 8;
      return null;
    case 'pierdeOferta':
      for (const n of ab) {
        if (n.exclusivas > 0 && valor >= 1) n.exclusivas--;
        n.oferta *= 1 - Math.min(0.5, valor * 0.05);
      }
      return null;
    case 'satisfaccionOferta':
      o.satisfaccionOferta = limitar(o.satisfaccionOferta + valor, 0, 100);
      return null;
    case 'confiabilidad':
      o.confiabilidad = limitar(o.confiabilidad + valor, 0, 100);
      return null;
    case 'compradoresExtra':
      for (const n of ab) n.compradores *= 1 + valor;
      return null;
    default:
      return null;
  }
}

function costoCierre(p: EstadoPartida, e: Empresa): number {
  let total = 0;
  for (const a of e.equipo.areas) for (const c of a.personas) total += c.cantidad * indemnizacion(e, sueldoArea(p, e, a), c.semanasExperiencia);
  for (const x of e.equipo.ejecutivos) total += indemnizacion(e, x.sueldo, p.semana - x.semanaIngreso);
  return total;
}

function cambiarMoneda(e: Empresa, r: (x: number) => number): void {
  const o = op(e);
  o.tarifaEnvio = r(o.tarifaEnvio);
  o.pagoRepartidor = r(o.pagoRepartidor);
  o.cuotaSuscripcion = r(o.cuotaSuscripcion);
  for (const n of o.nodos) {
    n.premioVendedor = r(n.premioVendedor);
    n.gmv = r(n.gmv);
  }
  for (const x of o.porPagar) x.monto = r(x.monto);
  o.semana.gmv = r(o.semana.gmv);
  for (const m of [...o.meses, o.mesActual]) {
    for (const k of ['gmv', 'comisiones', 'envios', 'publicidad', 'suscripciones', 'cupones', 'premios', 'repartidores', 'cobros', 'fraude'] as const) m[k] = r(m[k]);
  }
}

/** Sin un comercial no llega oferta y sin oferta no hay ventas: es lo que se supone al fundar. */
function publicidadArranque(p: EstadoPartida, e: Empresa): { presupuestos: Record<string, Centavos>; texto: string } {
  const D = datosPlataforma(e);
  const canal = D.canales[0];
  return { presupuestos: { [canal.id]: desdeUSD(p, e.pais, 1_000, 'software') }, texto: `${formatoMoneda(desdeUSD(p, e.pais, 1_000, 'software'), monedaDe(e.pais))} por mes en ${canal.nombre.toLowerCase()} para que lleguen los primeros compradores` };
}

export const FAMILIA_PLATAFORMAS: ModuloFamilia = {
  id: 'plataformas',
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
  publicidadArranque,
};
