// Familia 2 · Servicios para el hogar — rubro Alarmas y monitoreo (H2).
// El negocio es la cartera de abonados: la instalación se cobra poco (o se regala) y se recupera
// con el abono de cada mes durante años. Lo que mueve todo: cuántos abonados se suman, cuántos se
// van, qué tan rápido responde la central y cuántos abonados hay por zona (densidad).

import { PAISES } from '../../datos/paises';
import { RUBRO_ALARMAS } from '../../datos/rubros/alarmas';
import { estadoResultados, registrar, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, ciudad, desdeUSD, fechaDe, importadoUSD, limitar, monedaDe, nuevoId } from '../contexto';
import { poisson, redondeoAleatorio, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia, factorVerano } from '../mundo/economia';
import { area, bonusCargo, capacidadArea, datosArea, indemnizacion, personas, productividadPorExperiencia, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, comprarBienEnCuotas, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { CiudadAlarmas, Empresa, EstadoAlarmas, EstadoPartida, Mercado, MesAlarmas, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const D = RUBRO_ALARMAS;

function op(e: Empresa): EstadoAlarmas {
  if (e.operacion.tipo !== 'alarmas') throw new Error('La empresa no es de alarmas y monitoreo');
  return e.operacion;
}

function mercadoDe(e: Empresa, c: CiudadAlarmas): Mercado {
  const m = e.mercados.find((x) => x.id === c.mercadoId);
  if (!m) throw new Error('Mercado de la ciudad no encontrado');
  return m;
}

function mesVacio(): MesAlarmas {
  return { altas: 0, bajas: 0, abonadosInicio: 0, rmrInicio: 0, rmrPerdido: 0, abonos: 0, instalaciones: 0, costoInstalaciones: 0, gastoAdquisicion: 0, multas: 0, falsas: 0, robos: 0 };
}

function semanaVacia(): EstadoAlarmas['semana'] {
  return { contactos: 0, visitas: 0, ventas: 0, instalaciones: 0, bajas: 0, cancelaciones: 0, senales: 0, falsas: 0, robos: 0, robosEvitados: 0, capacidadDias: 0, usoDias: 0 };
}

// ---------------- Precios y cuentas ----------------

/** Precio de referencia del mercado, en moneda local de hoy, para el segmento de la empresa. */
export function referencia(p: EstadoPartida, e: Empresa, k: keyof typeof D.referencia): Centavos {
  const base = desdeUSD(p, e.pais, D.referencia[k] * D.ajusteSegmento[e.segmento], 'servicios');
  // Si el cliente compra el equipo, la instalación de referencia incluye el equipo.
  if (e.modelo === 'venta' && (k === 'instalacionHogar' || k === 'instalacionComercio')) {
    return redondear(base + costoKit(p, e, k === 'instalacionHogar' ? 'hogar' : 'comercio') * 1.8);
  }
  return base;
}

export function costoKit(p: EstadoPartida, e: Empresa, tipo: keyof typeof D.kitUSD): Centavos {
  const descuento = bonusCargo(e, 'finanzas') * 0.1 + p.fundador.contactos.proveedores / 2000;
  return redondear(importadoUSD(p, e.pais, D.kitUSD[tipo]) * (1 - descuento));
}

export function cuentasCiudad(c: CiudadAlarmas): number {
  return c.cartera.hogares + c.cartera.comercios;
}

export function totalCuentas(o: EstadoAlarmas): number {
  return o.ciudades.reduce((s, c) => s + cuentasCiudad(c), 0);
}

/** Abono mensual total de la cartera (lo que se factura por mes en abonos). */
export function abonoMensualTotal(o: EstadoAlarmas): Centavos {
  let t = 0;
  for (const c of o.ciudades) {
    t += c.cartera.hogares * o.abonoCartera.hogar + c.cartera.comercios * o.abonoCartera.comercio + c.cartera.camaras * o.abonoCartera.camaras + c.cartera.guardia * o.abonoCartera.guardia;
  }
  return redondear(t);
}

function hogaresZona(e: Empresa, c: CiudadAlarmas): number {
  const cd = ciudad(e.pais, c.ciudadId);
  return (cd.hogares * Math.min(c.zonas, cd.zonas)) / cd.zonas;
}

function comerciosZona(e: Empresa, c: CiudadAlarmas): number {
  const cd = ciudad(e.pais, c.ciudadId);
  const dp = PAISES[e.pais];
  return ((dp.pymes * cd.poblacion) / dp.poblacion) * (Math.min(c.zonas, cd.zonas) / cd.zonas);
}

function factorPermanencia(meses: number): number {
  return meses === 0 ? 1.12 : meses === 12 ? 1 : meses === 24 ? 0.92 : 0.8;
}

/** Abonados en permanencia en una ciudad. */
function enPermanencia(o: EstadoAlarmas, ciudadId: string): { hogares: number; comercios: number } {
  let h = 0;
  let k = 0;
  for (const x of o.permanencias) if (x.ciudadId === ciudadId) {
    h += x.hogares;
    k += x.comercios;
  }
  return { hogares: h, comercios: k };
}

/** Productividad promedio de los instaladores (por experiencia): baja = más falsas alarmas. */
function productividadInstaladores(e: Empresa): number {
  const a = area(e, 'instaladores');
  const d = datosArea(e, 'instaladores');
  const n = personas(a);
  if (n === 0) return 0.8;
  const acel = 1 + bonusCargo(e, 'jefeTecnico') * 1.5 + (a.capacitacion ? 0.4 : 0);
  return a.personas.reduce((s, c) => s + c.cantidad * productividadPorExperiencia(d, c.semanasExperiencia, acel), 0) / n;
}

/** Capacidad de la central propia (cuentas que puede vigilar bien) y su carga. */
export function cargaCentral(p: EstadoPartida, e: Empresa, o: EstadoAlarmas): { capacidad: number; carga: number; pasos: string[] } {
  if (o.central.tipo !== 'propia') return { capacidad: Infinity, carga: 0, pasos: ['Central tercerizada: vigila tus cuentas otra empresa, que cobra por cuenta.'] };
  const cap = capacidadArea(p, e, 'operadores', bonusCargo(e, 'jefeCentral'));
  const capacidad = cap.valor * D.centralPropia.cuentasPorOperador;
  const cuentas = totalCuentas(o);
  return {
    capacidad,
    carga: capacidad > 0 ? cuentas / capacidad : cuentas > 0 ? 3 : 0,
    pasos: [...cap.pasos, `Cada operador (turnos de las 24 horas incluidos) vigila bien unas ${formatoNumero(D.centralPropia.cuentasPorOperador)} cuentas: capacidad ${formatoNumero(capacidad, 0)} cuentas`],
  };
}

/** Minutos que tarda la central en verificar una señal y avisar. */
function respuestaCentral(p: EstadoPartida, e: Empresa, o: EstadoAlarmas): number {
  if (o.central.tipo !== 'propia') return 3;
  const { carga } = cargaCentral(p, e, o);
  return limitar(1.3 - bonusCargo(e, 'jefeCentral') * 0.6 + Math.pow(Math.max(0, carga - 0.8), 1.4) * 9, 0.8, 20);
}

/** Calidad del servicio (0–100) tal como la perciben los clientes y la comparan con otros. */
export function calidadServicio(o: EstadoAlarmas): number {
  const guardia = o.ciudades.some((c) => c.moviles > 0) ? 4 : 0;
  return limitar(62 - (o.respuestaMin - 2) * 6 - (o.falsasPorCuenta - 0.25) * 45 + (o.resenas.promedio - 4) * 8 + guardia, 10, 95);
}

// ---------------- Creación ----------------

function nuevaCiudad(p: EstadoPartida, e: Empresa, az: EstadoAzar, ciudadId: string, semanasHabilitacion: number): CiudadAlarmas {
  const cd = ciudad(e.pais, ciudadId);
  const mercado = crearMercado(p, az, `Alarmas en ${cd.nombre}`, D.nombresCompetidores, 6, D.calidadCompetidores, 25, e.pais === 'US' ? 2_500_000 : 500_000, ciudadId);
  // Las grandes nacionales son muy conocidas.
  for (const k of mercado.competidores.slice(0, 2)) k.conocimiento = Math.max(k.conocimiento, 0.55);
  e.mercados.push(mercado);
  return {
    id: nuevoId(p, 'z'),
    ciudadId,
    estado: 'habilitando',
    semanasHabilitacion,
    zonas: 1,
    moviles: 0,
    alquilerMensual: redondear(desdeUSD(p, e.pais, D.alquilerOficinaUSD * cd.alquilerRelativo, 'alquileres')),
    mercadoId: mercado.id,
    cartera: { hogares: 0, comercios: 0, camaras: 0, guardia: 0 },
    pendientes: { hogares: 0, comercios: 0, camaras: 0 },
    llegadaMin: 0,
  };
}

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoAlarmas {
  const ciudadIni = nuevaCiudad(p, e, az, opc.ciudadId, D.semanasHabilitacion + (e.pais === 'AR' ? 4 : 0));
  const o: EstadoAlarmas = {
    tipo: 'alarmas',
    ciudades: [ciudadIni],
    precios: { instalacionHogar: 0, instalacionComercio: 0, abonoHogar: 0, abonoComercio: 0, camaras: 0, guardia: 0, permanencia: e.modelo === 'venta' ? 0 : 24 },
    abonoCartera: { hogar: 0, comercio: 0, camaras: 0, guardia: 0 },
    vendeA: { hogares: true, comercios: e.cliente === 'hogaresComercios' },
    central: { tipo: 'tercerizada', obraSemanas: 0 },
    permanencias: [],
    resenas: { promedio: 4.0, cantidad: 0 },
    respuestaMin: 3,
    falsasPorCuenta: 0.25,
    comodatoMes: 0,
    semana: semanaVacia(),
    meses: [],
    mesActual: mesVacio(),
  };
  e.operacion = o;
  o.precios.instalacionHogar = referencia(p, e, 'instalacionHogar');
  o.precios.instalacionComercio = referencia(p, e, 'instalacionComercio');
  o.precios.abonoHogar = referencia(p, e, 'abonoHogar');
  o.precios.abonoComercio = referencia(p, e, 'abonoComercio');
  o.precios.camaras = referencia(p, e, 'camaras');
  o.precios.guardia = referencia(p, e, 'guardia');
  o.abonoCartera = { hogar: o.precios.abonoHogar, comercio: o.precios.abonoComercio, camaras: o.precios.camaras, guardia: o.precios.guardia };
  return o;
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const c = op(e).ciudades[0];
  gastar(p, e, 'gastosGenerales', desdeUSD(p, e.pais, 4_000, 'servicios'), 'Habilitación como empresa de seguridad, seguros y sistema de gestión', { iva: true });
  // Herramientas de los instaladores y el primer mes de la oficina.
  comprarBien(p, e, 'Herramientas, escaleras y equipos de prueba', desdeUSD(p, e.pais, 6_000, 'servicios'), 60);
  gastar(p, e, 'alquileres', c.alquilerMensual, 'Primer mes de alquiler de la oficina', { iva: true });
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const f = fechaDe(p);
  const ep = p.mundo.paises[e.pais];
  const dp = PAISES[e.pais];
  const s = (o.semana = semanaVacia());

  for (const c of o.ciudades) {
    if (c.estado === 'habilitando' && --c.semanasHabilitacion <= 0) {
      c.estado = 'operando';
      sucesos.push({ tipo: 'empresa', titulo: `Habilitada en ${ciudad(e.pais, c.ciudadId).nombre}`, texto: 'Ya podés vender e instalar alarmas. Hacen falta vendedores (o salir a vender vos) e instaladores.', frena: o.ciudades.length === 1 });
    }
  }
  if (o.central.obraSemanas > 0 && --o.central.obraSemanas <= 0) {
    o.central.tipo = 'propia';
    sucesos.push({ tipo: 'empresa', titulo: 'Funciona tu central de monitoreo', texto: 'Dejás de pagar por cuenta a la central tercerizada. Ahora la respuesta depende de tus operadores: tiene que haber gente las 24 horas.', frena: false });
  }

  const cuentasIni = totalCuentas(o);
  // Operadores: lo que necesita la central propia (o la que está por abrir).
  area(e, 'operadores').objetivo = o.central.tipo === 'propia' || (o.central.obraSemanas > 0 && o.central.obraSemanas <= 4)
    ? Math.max(D.centralPropia.minimoOperadores, Math.ceil((cuentasIni * 1.1) / D.centralPropia.cuentasPorOperador))
    : 0;

  const respuestaHoy = respuestaCentral(p, e, o);
  o.respuestaMin = o.respuestaMin * 0.7 + respuestaHoy * 0.3;
  const calidad = calidadServicio(o);
  const elasticidad = D.elasticidad[e.segmento];
  const refAH = referencia(p, e, 'abonoHogar');
  const refAC = referencia(p, e, 'abonoComercio');
  const precioRelH = o.precios.abonoHogar / Math.max(1, refAH);
  const precioRelC = o.precios.abonoComercio / Math.max(1, refAC);
  const instRelH = o.precios.instalacionHogar / Math.max(1, referencia(p, e, 'instalacionHogar'));
  const instRelC = o.precios.instalacionComercio / Math.max(1, referencia(p, e, 'instalacionComercio'));
  // La instalación pesa menos que el abono, pero una instalación gratis atrae.
  const factorInst = (r: number) => limitar(Math.pow(Math.max(0.15, r), -0.3), 0.75, 1.5);
  const perm = factorPermanencia(o.precios.permanencia) * (e.modelo === 'venta' ? 0.78 : 1);
  const verano = factorVerano(dp.hemisferio, f.semanaDelAnio);
  // Las crisis suben la inseguridad: más gente busca alarma (aunque cueste pagarla).
  const crisis = Math.max(0, -ep.ciclo);
  const factorDemanda = (1 + 0.25 * crisis) * efectoEconomia(ep, D.sensibilidad.economia) * (1 + 0.15 * (verano - 0.5));
  const bonusCom = bonusCargo(e, 'comercial');
  const notaRes = limitar((o.resenas.promedio - 3) / 1.2, 0.35, 1.3);

  // Vendedores puerta a puerta: se reparten entre ciudades según los hogares que cubren.
  const capVentas = capacidadArea(p, e, 'ventas', bonusCom).valor;
  const operando = o.ciudades.filter((c) => c.estado === 'operando');
  const totalHogaresCub = operando.reduce((a, c) => a + hogaresZona(e, c), 0);
  const capInst = capacidadArea(p, e, 'instaladores', bonusCargo(e, 'jefeTecnico')).valor;
  const totalCartera = Math.max(1, cuentasIni);
  const prod = productividadInstaladores(e);
  let alcance = 0;
  let ventasSemana = 0;
  let comisiones = 0;
  let abonoSemana = 0;
  let instalacionesMonto = 0;
  let costoInst = 0;
  let serviciosPendientes = 0;
  let serviciosNecesarios = 0;

  for (const c of operando) {
    const cd = ciudad(e.pais, c.ciudadId);
    const m = mercadoDe(e, c);
    const hog = hogaresZona(e, c);
    const com = comerciosZona(e, c);
    const pen = dp.penetracionAlarmas;
    const prospH = ((hog * (pen * D.cambioAnual + (1 - pen) * D.adopcionAnual * dp.riesgos.inseguridad * cd.ingresoRelativo)) / 52) * factorDemanda;
    const prospC = o.vendeA.comercios ? ((com * (D.penetracionComercios * D.cambioAnual + (1 - D.penetracionComercios) * D.adopcionAnual * 2 * dp.riesgos.inseguridad)) / 52) * factorDemanda : 0;
    const prospTotal = (o.vendeA.hogares ? prospH : 0) + prospC;
    // Visibilidad: te conocen (marca) o te encuentran (buscadores, aseguradoras).
    let pagos = 0;
    const parteCiudad = hog / Math.max(1, totalHogaresCub);
    for (const canal of D.canales) {
      const busca = canal.id === 'buscadores' || canal.id === 'aseguradoras';
      const ef = efectoCanal(p, e, canal, busca ? prospTotal : hog / 52, 1);
      if (busca) pagos += (ef.contactos * parteCiudad) / Math.max(1, prospTotal);
      else alcance += ((ef.contactos * parteCiudad) / Math.max(1, hog / 52)) * canal.construyeMarca * 0.02 * parteCiudad;
      s.contactos += ef.contactos * parteCiudad;
    }
    const visibilidad = 1 - (1 - e.marketing.conocimiento) * (1 - limitar(pagos, 0, 0.9));
    const precioRel = o.vendeA.hogares ? precioRelH : precioRelC;
    const atrUs = atractivo({ calidad, precioRelativo: precioRel, conocimiento: visibilidad, resenas: o.resenas.promedio }, elasticidad);
    const comps = competidoresActivos(m);
    let atrComp = 0;
    for (const k of comps) atrComp += atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: k.conocimiento, resenas: 4.1 }, elasticidad);
    // Otras opciones: cámaras que se instalan solas, la seguridad privada del barrio, no hacer nada.
    const atrNo = 2.2;
    const parte = atrUs / (atrUs + atrComp + atrNo);
    m.participacion = parte;
    const totalCuentasMercado = hog * pen + com * D.penetracionComercios;
    for (const k of comps) {
      k.participacion = atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: k.conocimiento, resenas: 4.1 }, elasticidad) / (atrUs + atrComp + atrNo);
      k.ventasSemana = (totalCuentasMercado * k.participacion) / 4.33;
    }
    // Cuanto más grande sos en la ciudad, menos queda para sumar: los que se van casi nunca vuelven a la misma
    // empresa y los vecinos que querían alarma ya la tienen. Cerca de la cuota máxima ya casi no se suman abonados.
    const cuota = totalCuentasMercado > 0 ? cuentasCiudad(c) / totalCuentasMercado : 0;
    const saturacion = limitar(1 - cuota / D.cuotaMaxima, 0, 1);
    // Los que llaman (por anuncios, recomendaciones o la marca).
    const ventasH = o.vendeA.hogares ? poisson(az, prospH * parte * perm * factorInst(instRelH) * saturacion) : 0;
    const ventasC = poisson(az, prospC * parte * perm * factorInst(instRelC) * saturacion);
    // Puerta a puerta: muchas casas ya tienen alarma; los comercios compran algo menos por visita.
    const visitas = capVentas * D.visitasPorVendedor * (1 + bonusCom * 0.4) * (hog / Math.max(1, totalHogaresCub));
    s.visitas += visitas;
    const conv = saturacion * D.conversionVisita * notaRes * perm * (1 - pen * 0.5) * (0.85 + 0.3 * e.marketing.conocimiento) * (0.9 + p.fundador.habilidades.ventas / 500);
    const visH = o.vendeA.hogares ? (o.vendeA.comercios ? 0.75 : 1) : 0;
    const visC = o.vendeA.comercios ? 1 - visH : 0;
    const pp = (r: number) => limitar(Math.pow(Math.max(0.2, r), elasticidad * 0.8), 0.15, 2.5);
    const puertaH = poisson(az, visitas * visH * conv * pp(precioRelH) * factorInst(instRelH));
    const puertaC = poisson(az, visitas * visC * conv * 0.7 * pp(precioRelC) * factorInst(instRelC));
    const nuevasH = ventasH + puertaH;
    const nuevasC = ventasC + puertaC;
    const nuevas = nuevasH + nuevasC;
    if (nuevas > 0) {
      const fracCam = (base: number) => limitar(base * Math.pow(Math.max(0.2, o.precios.camaras / Math.max(1, referencia(p, e, 'camaras'))), -1.2), 0, 0.85);
      c.pendientes.hogares += nuevasH;
      c.pendientes.comercios += nuevasC;
      c.pendientes.camaras += redondeoAleatorio(az, nuevasH * fracCam(0.3) + nuevasC * fracCam(0.55));
      // Comisión de los vendedores: lo que venden puerta a puerta y la visita de cotización a los que llaman
      // (alguien tiene que ir a la casa a ver qué hace falta y cerrar el contrato).
      const com = desdeUSD(p, e.pais, D.comisionVentaUSD, 'servicios') * (puertaH + puertaC + D.comisionCotizacion * (ventasH + ventasC));
      if (com > 0) {
        gastar(p, e, 'comisiones', com, 'Comisiones de los vendedores');
        comisiones += com;
      }
    }
    ventasSemana += nuevas;

    // Instalaciones y visitas técnicas, con los instaladores repartidos según la cartera y lo pendiente.
    const pendDias = c.pendientes.hogares * D.dias.hogar + c.pendientes.comercios * D.dias.comercio + c.pendientes.camaras * D.dias.camaras;
    const serviceDias = ((cuentasCiudad(c) * D.servicesPorCuentaAnio) / 52) * D.dias.service;
    const totalPendDias = operando.reduce((a, x) => a + x.pendientes.hogares * D.dias.hogar + x.pendientes.comercios * D.dias.comercio + x.pendientes.camaras * D.dias.camaras + ((cuentasCiudad(x) * D.servicesPorCuentaAnio) / 52) * D.dias.service, 0);
    const parteInst = totalPendDias > 0 ? (pendDias + serviceDias) / totalPendDias : 1 / operando.length;
    const viaje = limitar(0.08 + 0.025 * c.zonas, 0.08, 0.4);
    let dias = capInst * parteInst * 5 * (1 - viaje);
    s.capacidadDias += dias;
    const diasIni = dias;
    const serv = Math.min(serviceDias, dias);
    dias -= serv;
    serviciosNecesarios += serviceDias;
    serviciosPendientes += serviceDias - serv;
    const hacer = (cant: number, porTrabajo: number) => {
      const n = Math.min(cant, Math.floor(dias / porTrabajo + 1e-9));
      dias -= n * porTrabajo;
      return n;
    };
    const instC = hacer(c.pendientes.comercios, D.dias.comercio);
    const instH = hacer(c.pendientes.hogares, D.dias.hogar);
    const instCam = hacer(Math.min(c.pendientes.camaras, (instC + instH) + Math.max(0, c.pendientes.camaras - c.pendientes.hogares - c.pendientes.comercios)), D.dias.camaras);
    s.usoDias += diasIni - dias;
    c.pendientes.comercios -= instC;
    c.pendientes.hogares -= instH;
    c.pendientes.camaras -= instCam;
    const inst = instC + instH;
    if (inst > 0) {
      // Cobro de la instalación y costo de los equipos (en comodato quedan como bienes de la empresa).
      const monto = o.precios.instalacionHogar * instH + o.precios.instalacionComercio * instC;
      if (monto > 0) vender(p, e, monto, `Instalaciones de alarmas (${inst})`, { comision: 0.02 });
      instalacionesMonto += monto;
      const kits = costoKit(p, e, 'hogar') * instH + costoKit(p, e, 'comercio') * instC + costoKit(p, e, 'camaras') * instCam;
      if (e.modelo === 'venta') gastar(p, e, 'costoVentas', kits, 'Equipos vendidos e instalados', { iva: true, plazoSemanas: 4 });
      else {
        gastar(p, e, 'activoFijo', kits, 'Equipos instalados en comodato', { iva: true, plazoSemanas: 4, flujo: 'inversion' });
        o.comodatoMes += kits;
      }
      const materiales = desdeUSD(p, e.pais, 25, 'servicios') * inst;
      gastar(p, e, 'costoVentas', materiales, 'Cables, baterías y materiales de instalación', { iva: true });
      costoInst += kits + materiales;
      // Altas en la cartera: el abono que pagan se promedia con el de la cartera.
      const n0h = c.cartera.hogares;
      const n0c = c.cartera.comercios;
      const totH = o.ciudades.reduce((a, x) => a + x.cartera.hogares, 0);
      const totC = o.ciudades.reduce((a, x) => a + x.cartera.comercios, 0);
      const totCam = o.ciudades.reduce((a, x) => a + x.cartera.camaras, 0);
      o.abonoCartera.hogar = totH + instH > 0 ? redondear((o.abonoCartera.hogar * totH + o.precios.abonoHogar * instH) / (totH + instH)) : o.precios.abonoHogar;
      o.abonoCartera.comercio = totC + instC > 0 ? redondear((o.abonoCartera.comercio * totC + o.precios.abonoComercio * instC) / (totC + instC)) : o.precios.abonoComercio;
      o.abonoCartera.camaras = totCam + instCam > 0 ? redondear((o.abonoCartera.camaras * totCam + o.precios.camaras * instCam) / (totCam + instCam)) : o.precios.camaras;
      c.cartera.hogares = n0h + instH;
      c.cartera.comercios = n0c + instC;
      c.cartera.camaras += instCam;
      // Respuesta con guardia: la suman si hay móviles en la ciudad.
      if (c.moviles > 0) {
        const fg = limitar(0.32 * Math.pow(Math.max(0.2, o.precios.guardia / Math.max(1, referencia(p, e, 'guardia'))), -1.3), 0, 0.8);
        const g = redondeoAleatorio(az, instH * fg + instC * fg * 1.4);
        const totG = o.ciudades.reduce((a, x) => a + x.cartera.guardia, 0);
        o.abonoCartera.guardia = totG + g > 0 ? redondear((o.abonoCartera.guardia * totG + o.precios.guardia * g) / (totG + g)) : o.precios.guardia;
        c.cartera.guardia = Math.min(cuentasCiudad(c), c.cartera.guardia + g);
      }
      if (o.precios.permanencia > 0) {
        const fin = p.semana + Math.round((o.precios.permanencia * 52) / 12);
        const bloque = Math.ceil(fin / 4) * 4;
        const x = o.permanencias.find((y) => y.semanaFin === bloque && y.ciudadId === c.ciudadId);
        if (x) {
          x.hogares += instH;
          x.comercios += instC;
        } else o.permanencias.push({ semanaFin: bloque, ciudadId: c.ciudadId, hogares: instH, comercios: instC });
      }
      s.instalaciones += inst;
      o.mesActual.altas += inst;
    }
    // Si la instalación tarda mucho, algunos cancelan y llaman a otro.
    const capSemana = Math.max(0.1, diasIni);
    const esperaSem = (c.pendientes.hogares * D.dias.hogar + c.pendientes.comercios * D.dias.comercio) / capSemana;
    if (esperaSem > 2) {
      const fr = limitar((esperaSem - 2) / 12, 0, 0.3);
      const ch = redondeoAleatorio(az, c.pendientes.hogares * fr);
      const cc = redondeoAleatorio(az, c.pendientes.comercios * fr);
      c.pendientes.hogares -= ch;
      c.pendientes.comercios -= cc;
      c.pendientes.camaras = Math.min(c.pendientes.camaras, c.pendientes.hogares + c.pendientes.comercios);
      s.cancelaciones += ch + cc;
    }
    // Respuesta con guardia: tiempo de llegada según los móviles, las zonas y las cuentas que atienden.
    c.llegadaMin = c.moviles > 0 ? 6 + 6 * (c.zonas / c.moviles) + 2 * (c.cartera.guardia / (c.moviles * 600)) : 0;
  }
  // Marca: los carteles de cada casa protegida también hacen conocer la empresa.
  actualizarConocimiento(e, alcance + (cuentasIni / Math.max(1, totalHogaresCub)) * 0.05 + (s.visitas * 0.3) / Math.max(1, totalHogaresCub), 0.012);
  s.ventas = ventasSemana;

  // Atraso en las visitas técnicas: sensores y baterías que nadie revisa disparan falsas alarmas.
  const atraso = serviciosNecesarios > 0 ? serviciosPendientes / serviciosNecesarios : 0;
  const falsasHoy = limitar(0.16 + 0.25 * (1 - prod) + 0.45 * atraso - bonusCargo(e, 'jefeTecnico') * 0.08, 0.06, 1.2);
  o.falsasPorCuenta = o.falsasPorCuenta * 0.85 + falsasHoy * 0.15;
  s.falsas = poisson(az, (totalCartera * o.falsasPorCuenta * 12) / 52);
  s.senales = s.falsas + poisson(az, (totalCartera * 0.1 * 12) / 52);

  // Robos e intentos: la central, la guardia y las cámaras evitan la mayoría.
  let robos = 0;
  let evitados = 0;
  for (const c of operando) {
    const n = cuentasCiudad(c);
    if (n === 0) continue;
    const intentos = poisson(az, n * 0.0005 * dp.riesgos.inseguridad * (1 + 0.6 * (c.cartera.comercios / n)) * (1 + 0.3 * crisis));
    if (intentos === 0) continue;
    const conGuardia = c.cartera.guardia / n;
    const conCamaras = c.cartera.camaras / n;
    const pEvita = limitar(0.62 - 0.05 * (o.respuestaMin - 2) + conGuardia * limitar(0.35 - (c.llegadaMin - 8) * 0.02, 0.05, 0.35) + conCamaras * 0.1, 0.15, 0.95);
    const ev = redondeoAleatorio(az, intentos * pEvita);
    evitados += ev;
    robos += intentos - ev;
  }
  s.robos = robos;
  s.robosEvitados = evitados;

  // Bajas (con multa si estaban en permanencia).
  const bonusFin = bonusCargo(e, 'finanzas');
  const fCal = limitar(1 + (60 - calidad) / 55, 0.6, 2.2);
  const fEcon = 1 + crisis * 0.45;
  const fModelo = e.modelo === 'venta' ? 1.15 : 1;
  let bajasTot = 0;
  let multas = 0;
  for (const c of o.ciudades) {
    const n = cuentasCiudad(c);
    if (n === 0) continue;
    const relH = o.abonoCartera.hogar / Math.max(1, refAH);
    const relC = o.abonoCartera.comercio / Math.max(1, refAC);
    const fp = (r: number) => limitar(Math.pow(Math.max(0.3, r), 1.4), 0.7, 2.5);
    const tH = ((D.bajaMensual.hogar * 12) / 52) * fp(relH) * fCal * fEcon * fModelo;
    const tC = ((D.bajaMensual.comercio * 12) / 52) * fp(relC) * fCal * fEcon * fModelo;
    const enP = enPermanencia(o, c.ciudadId);
    const libresH = Math.max(0, c.cartera.hogares - enP.hogares);
    const libresC = Math.max(0, c.cartera.comercios - enP.comercios);
    const bPH = redondeoAleatorio(az, enP.hogares * tH * (1 - D.efectoPermanencia));
    const bPC = redondeoAleatorio(az, enP.comercios * tC * (1 - D.efectoPermanencia));
    // Un robo no evitado casi siempre termina en baja.
    const robosAqui = operando.length > 0 ? Math.round((robos * n) / Math.max(1, totalCartera)) : 0;
    const bLH = Math.min(libresH, redondeoAleatorio(az, libresH * tH) + Math.round(robosAqui * 0.5));
    const bLC = Math.min(libresC, redondeoAleatorio(az, libresC * tC));
    const bH = Math.min(c.cartera.hogares, bPH + bLH);
    const bC = Math.min(c.cartera.comercios, bPC + bLC);
    // Sacar de las permanencias a los que se fueron antes de tiempo y cobrarles la multa (se cobra una parte).
    let restoH = bPH;
    let restoC = bPC;
    for (const x of o.permanencias) {
      if (x.ciudadId !== c.ciudadId) continue;
      const qh = Math.min(x.hogares, restoH);
      const qc = Math.min(x.comercios, restoC);
      x.hogares -= qh;
      x.comercios -= qc;
      restoH -= qh;
      restoC -= qc;
      const meses = Math.max(0, (x.semanaFin - p.semana) / 4.33);
      multas += redondear((qh * o.abonoCartera.hogar + qc * o.abonoCartera.comercio) * meses * 0.5 * 0.4);
    }
    const antes = n;
    const fr = (bH + bC) / Math.max(1, antes);
    const perdido = bH * o.abonoCartera.hogar + bC * o.abonoCartera.comercio;
    const camB = Math.min(c.cartera.camaras, Math.round(c.cartera.camaras * fr));
    const guaB = Math.min(c.cartera.guardia, Math.round(c.cartera.guardia * fr));
    o.mesActual.rmrPerdido += perdido + camB * o.abonoCartera.camaras + guaB * o.abonoCartera.guardia;
    c.cartera.hogares -= bH;
    c.cartera.comercios -= bC;
    c.cartera.camaras -= camB;
    c.cartera.guardia -= guaB;
    bajasTot += bH + bC;
  }
  o.permanencias = o.permanencias.filter((x) => x.semanaFin > p.semana && x.hogares + x.comercios > 0);
  s.bajas = bajasTot;
  o.mesActual.bajas += bajasTot;
  if (multas > 0) {
    vender(p, e, multas, 'Multas por baja anticipada (cobradas)', { comision: 0.02 });
    o.mesActual.multas += multas;
  }

  // Abonos de la semana (débito automático; una parte rebota y no se cobra).
  const mora = limitar(dp.moraAbonos * (1 + crisis * 0.8) * (1 - bonusFin * 0.3), 0, 0.2);
  const rmr = abonoMensualTotal(o);
  abonoSemana = redondear(((rmr * 12) / 52) * (1 - mora));
  if (abonoSemana > 0) vender(p, e, abonoSemana, 'Abonos de monitoreo', { comision: 0.015 });

  // Costos de la central, los móviles, las cámaras en la nube, las oficinas y los viajes.
  const cuentas = totalCuentas(o);
  const ct = D.centralTercerizada;
  if (o.central.tipo === 'tercerizada') {
    const mensual = Math.max(desdeUSD(p, e.pais, ct.minimoUSD, 'servicios'), desdeUSD(p, e.pais, ct.porCuentaUSD, 'servicios') * cuentas);
    gastar(p, e, 'costoVentas', redondear(mensual * MESES_POR_SEMANA), 'Central de monitoreo tercerizada', { iva: true, plazoSemanas: 4 });
  } else {
    gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.centralPropia.fijoMensualUSD, 'servicios') * MESES_POR_SEMANA), 'Central propia: líneas, sistemas y mantenimiento', { iva: true });
  }
  for (const c of o.ciudades) {
    gastar(p, e, 'alquileres', redondear(c.alquilerMensual * MESES_POR_SEMANA), `Alquiler de la oficina (${ciudad(e.pais, c.ciudadId).nombre})`, { iva: true });
    if (c.moviles > 0) gastar(p, e, 'costoVentas', redondear(desdeUSD(p, e.pais, D.movilUSD, 'servicios') * c.moviles * MESES_POR_SEMANA), `Móviles de respuesta con guardias (${ciudad(e.pais, c.ciudadId).nombre})`, { iva: true, plazoSemanas: 4 });
  }
  const camaras = o.ciudades.reduce((a, c) => a + c.cartera.camaras, 0);
  if (camaras > 0) gastar(p, e, 'servidores', redondear(desdeUSD(p, e.pais, D.nubeCamarasUSD, 'software') * camaras * MESES_POR_SEMANA), 'Grabaciones de las cámaras en la nube', { iva: true });
  if (s.usoDias > 0) gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 22, 'servicios') * s.usoDias), 'Combustible y viáticos de los instaladores', { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 500 + 150 * o.ciudades.length, 'servicios') * MESES_POR_SEMANA), 'Seguros, teléfonos y sistema de facturación', { iva: true });

  // Reseñas: instalaciones, respuesta, falsas alarmas y robos.
  const eventosResena = s.instalaciones + s.robos * 3 + s.robosEvitados * 2;
  if (eventosResena > 0 || cuentas > 0) {
    const nota = limitar(2.2 + (calidad / 100) * 2.8 - (s.robos / Math.max(1, s.robos + s.robosEvitados)) * 1.2 + (s.cancelaciones > 0 ? -0.2 : 0), 1, 5);
    const nuevas = Math.max(1, Math.round(eventosResena * 0.1 + cuentas * 0.0015));
    const peso = Math.min(o.resenas.cantidad, 300);
    o.resenas.promedio = (o.resenas.promedio * peso + nota * nuevas) / (peso + nuevas);
    o.resenas.cantidad += nuevas;
  }

  o.mesActual.abonos += abonoSemana;
  o.mesActual.instalaciones += instalacionesMonto;
  o.mesActual.costoInstalaciones += costoInst + comisiones;
  o.mesActual.falsas += s.falsas;
  o.mesActual.robos += s.robos;
  if (robos >= 2 && cuentas < 2000) {
    sucesos.push({ tipo: 'empresa', titulo: 'Robaron a abonados tuyos', texto: `Esta semana hubo ${formatoNumero(robos)} robos que la alarma no evitó. Se habla en el barrio: más bajas y peores reseñas. Respuesta de la central: ${formatoNumero(o.respuestaMin, 1)} minutos.`, frena: false });
  }
  return sucesos;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const sucesos: Suceso[] = [];
  o.mesActual.gastoAdquisicion += Object.values(e.marketing.presupuestos).reduce((a, x) => a + x, 0);
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.mesActual = mesVacio();
  o.mesActual.abonadosInicio = totalCuentas(o);
  o.mesActual.rmrInicio = abonoMensualTotal(o);
  // Los equipos instalados en comodato del mes pasan a ser bienes de uso (se amortizan en 5 años).
  if (o.comodatoMes > 0) {
    const f = fechaDe(p);
    e.bienes.push({ id: nuevoId(p, 'b'), nombre: `Equipos en comodato (${f.mes + 1}/${f.anio})`, costo: o.comodatoMes, vidaMeses: 60, mesesUsados: 0 });
    o.comodatoMes = 0;
  }
  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + p.mundo.paises[e.pais].inflacionAnual, 1 / 12);
    const pr = o.precios;
    pr.instalacionHogar = redondear(pr.instalacionHogar * inf);
    pr.instalacionComercio = redondear(pr.instalacionComercio * inf);
    pr.abonoHogar = redondear(pr.abonoHogar * inf);
    pr.abonoComercio = redondear(pr.abonoComercio * inf);
    pr.camaras = redondear(pr.camaras * inf);
    pr.guardia = redondear(pr.guardia * inf);
    // Los contratos se ajustan por inflación: la cartera también.
    for (const k of ['hogar', 'comercio', 'camaras', 'guardia'] as const) o.abonoCartera[k] = redondear(o.abonoCartera[k] * inf);
    for (const c of o.ciudades) c.alquilerMensual = redondear(c.alquilerMensual * inf);
  }
  const ref = referencia(p, e, 'abonoHogar');
  for (const c of o.ciudades) {
    const m = mercadoDe(e, c);
    const hace = e.historial.length >= 12 ? e.historial[e.historial.length - 12].indicadores['participacion'] ?? 0 : 0;
    sucesos.push(
      ...mesCompetidores(p, m, {
        precioRelativo: o.precios.abonoHogar / Math.max(1, ref),
        calidad: calidadServicio(o),
        participacion: m.participacion,
        participacionHaceUnAnio: hace,
        ventasSemanaUSDReferencia: D.referencia.abonoHogar * (e.pais === 'AR' ? 0.45 : 1),
      }, az, D.nombresCompetidores, D.calidadCompetidores, 25, e.pais === 'US' ? 2_500_000 : 500_000),
    );
  }
  return sucesos;
}

// ---------------- Acciones ----------------

/** Lo que paga una empresa grande por una parte de la cartera (con sus equipos en comodato). */
export function ofertaCartera(p: EstadoPartida, e: Empresa, fraccion: number): { precio: Centavos; abonados: number; rmr: Centavos; multiplo: number; pasos: string[] } {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const f = limitar(fraccion, 0, 1);
  const abonados = Math.round(totalCuentas(o) * f);
  const rmr = redondear(abonoMensualTotal(o) * f);
  const ult = o.meses.slice(-12);
  const bajas = ult.reduce((a, m) => a + m.bajas, 0);
  const inicio = ult.reduce((a, m) => a + m.abonadosInicio, 0);
  const churnAnual = inicio > 0 ? (bajas / inicio) * 12 : 0.13;
  const pasos = [`El comprador paga un múltiplo del abono mensual que se lleva: base ${D.ventaCartera.multiplo} veces.`];
  let mult = D.ventaCartera.multiplo;
  const fChurn = limitar(1 - (churnAnual - 0.13) * 2.5, 0.5, 1.15);
  mult *= fChurn;
  pasos.push(`× ${formatoNumero(fChurn, 2)} por las bajas de tu cartera (${formatoPorcentaje(churnAnual, 0)} por año)`);
  const fFalsas = limitar(1.1 - o.falsasPorCuenta * 0.6, 0.7, 1.05);
  mult *= fFalsas;
  pasos.push(`× ${formatoNumero(fFalsas, 2)} por las falsas alarmas (${formatoNumero(o.falsasPorCuenta, 2)} por abonado al mes): instalaciones prolijas valen más`);
  const fTam = abonados < 200 ? 0.8 : abonados < 1_000 ? 0.9 : 1;
  if (fTam < 1) {
    mult *= fTam;
    pasos.push(`× ${formatoNumero(fTam, 2)} porque es un paquete chico (${formatoNumero(abonados)} abonados)`);
  }
  mult *= p.mundo.paises[e.pais].humorInversor * (e.pais === 'AR' ? 0.6 : 1);
  pasos.push(`× humor del mercado${e.pais === 'AR' ? ' y riesgo país' : ''} → ${formatoNumero(mult, 1)} veces`);
  const precio = redondear(rmr * mult);
  pasos.push(`${formatoNumero(abonados)} abonados con ${formatoMoneda(rmr, moneda)} de abono mensual × ${formatoNumero(mult, 1)} = ${formatoMoneda(precio, moneda)}`);
  return { precio, abonados, rmr, multiplo: mult, pasos };
}

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const c = typeof a.ciudadId === 'string' ? o.ciudades.find((x) => x.id === a.ciudadId) : undefined;
  switch (a.tipo) {
    case 'precios': {
      const pr = o.precios;
      const pos = (k: string) => (Number.isFinite(num(k)) && num(k) >= 0 ? redondear(num(k)) : null);
      pr.instalacionHogar = pos('instalacionHogar') ?? pr.instalacionHogar;
      pr.instalacionComercio = pos('instalacionComercio') ?? pr.instalacionComercio;
      for (const k of ['abonoHogar', 'abonoComercio', 'camaras', 'guardia'] as const) {
        const v = pos(k);
        if (v != null && v > 0) pr[k] = v;
      }
      if (a.permanencia === 0 || a.permanencia === 12 || a.permanencia === 24 || a.permanencia === 36) pr.permanencia = a.permanencia;
      return { ok: true, mensaje: 'Precios actualizados: rigen para los clientes nuevos.' };
    }
    case 'aplicarPrecios': {
      // Llevar a toda la cartera al precio de lista: entra más plata, pero algunos se van.
      const subaH = o.precios.abonoHogar / Math.max(1, o.abonoCartera.hogar) - 1;
      const subaC = o.precios.abonoComercio / Math.max(1, o.abonoCartera.comercio) - 1;
      let bajas = 0;
      for (const x of o.ciudades) {
        const enP = enPermanencia(o, x.ciudadId);
        const bh = redondeoAleatorio(az, Math.max(0, x.cartera.hogares - enP.hogares) * limitar((subaH - 0.03) * 0.8, 0, 0.3));
        const bc = redondeoAleatorio(az, Math.max(0, x.cartera.comercios - enP.comercios) * limitar((subaC - 0.03) * 0.8, 0, 0.3));
        const fr = (bh + bc) / Math.max(1, cuentasCiudad(x));
        x.cartera.camaras -= Math.round(x.cartera.camaras * fr);
        x.cartera.guardia -= Math.round(x.cartera.guardia * fr);
        x.cartera.hogares -= bh;
        x.cartera.comercios -= bc;
        bajas += bh + bc;
      }
      o.abonoCartera = { hogar: o.precios.abonoHogar, comercio: o.precios.abonoComercio, camaras: o.precios.camaras, guardia: o.precios.guardia };
      o.mesActual.bajas += bajas;
      return { ok: true, mensaje: bajas > 0 ? `Toda la cartera paga el precio nuevo. ${formatoNumero(bajas)} abonados no lo aceptaron y se dieron de baja.` : 'Toda la cartera paga el precio nuevo.' };
    }
    case 'vendeA': {
      const h = typeof a.hogares === 'boolean' ? a.hogares : o.vendeA.hogares;
      const k = typeof a.comercios === 'boolean' ? a.comercios : o.vendeA.comercios;
      if (!h && !k) return { ok: false, mensaje: 'Tenés que venderle a alguien.' };
      o.vendeA = { hogares: h, comercios: k };
      return { ok: true, mensaje: 'Actualizado a quién le vendés.' };
    }
    case 'ciudad': {
      if (!c) return { ok: false, mensaje: 'Ciudad desconocida.' };
      const cd = ciudad(e.pais, c.ciudadId);
      if (Number.isFinite(num('zonas'))) c.zonas = Math.round(limitar(num('zonas'), 1, cd.zonas));
      if (Number.isFinite(num('moviles'))) {
        const v = Math.round(limitar(num('moviles'), 0, c.zonas * 4));
        if (v === 0) c.cartera.guardia = 0;
        c.moviles = v;
      }
      return { ok: true, mensaje: c.moviles > 0 ? `${cd.nombre}: ${c.zonas} zona(s), ${c.moviles} móvil(es) de respuesta.` : `${cd.nombre}: ${c.zonas} zona(s), sin respuesta con guardia.` };
    }
    case 'centralPropia': {
      if (o.central.tipo === 'propia' || o.central.obraSemanas > 0) return { ok: false, mensaje: 'Ya tenés central propia o se está armando.' };
      const costo = desdeUSD(p, e.pais, D.centralPropia.inversionUSD, 'obras');
      if (e.libro.saldos.caja < costo * 0.5) return { ok: false, mensaje: `Armar la central cuesta ${formatoMoneda(costo, moneda)}. Necesitás al menos la mitad en caja.` };
      comprarBienEnCuotas(p, e, 'Central de monitoreo (sala, equipos y software)', costo, 96, 0.5, 2, 6);
      o.central.obraSemanas = D.centralPropia.semanas;
      return { ok: true, mensaje: `Se arma la central (${D.centralPropia.semanas} semanas, con su habilitación). Unas semanas antes se empiezan a buscar operadores: hacen falta al menos ${D.centralPropia.minimoOperadores} para cubrir las 24 horas.` };
    }
    case 'centralTercerizada': {
      if (o.central.tipo !== 'propia') return { ok: false, mensaje: 'Ya usás una central tercerizada.' };
      o.central.tipo = 'tercerizada';
      return { ok: true, mensaje: 'Volvés a la central tercerizada. Los operadores quedan sin tarea: si no los reubicás, hay que despedirlos (en Equipo).' };
    }
    case 'venderCartera': {
      const f = num('fraccion');
      if (!Number.isFinite(f) || f < 0.05 || f > 1) return { ok: false, mensaje: 'Elegí qué parte de la cartera vender (entre 5% y 100%).' };
      const of = ofertaCartera(p, e, f);
      if (of.abonados < D.ventaCartera.minimoAbonados) return { ok: false, mensaje: `Los compradores no se interesan por menos de ${D.ventaCartera.minimoAbonados} abonados.` };
      // Se van los abonados (y sus permanencias) en esa proporción, con sus equipos en comodato.
      for (const c of o.ciudades) {
        for (const k of ['hogares', 'comercios', 'camaras', 'guardia'] as const) c.cartera[k] -= Math.round(c.cartera[k] * f);
      }
      for (const x of o.permanencias) {
        x.hogares -= Math.round(x.hogares * f);
        x.comercios -= Math.round(x.comercios * f);
      }
      o.permanencias = o.permanencias.filter((x) => x.hogares + x.comercios > 0);
      let costoBaja = 0;
      let amortBaja = 0;
      for (const b of e.bienes) {
        if (!b.nombre.startsWith('Equipos en comodato')) continue;
        const amortizado = Math.min(b.costo, Math.floor(b.costo / b.vidaMeses) * b.mesesUsados);
        const c = Math.round(b.costo * f);
        costoBaja += c;
        amortBaja += Math.min(c, Math.round(amortizado * f));
        b.costo -= c;
      }
      e.bienes = e.bienes.filter((b) => b.costo > 0);
      const delMes = Math.round(o.comodatoMes * f);
      o.comodatoMes -= delMes;
      costoBaja += delMes;
      const libros = costoBaja - amortBaja;
      const resultado = of.precio - libros;
      registrar(e.libro, p.semana, `Venta de ${formatoNumero(of.abonados)} abonados a una empresa grande`, [
        { cuenta: 'caja', monto: of.precio },
        { cuenta: 'amortizacionAcumulada', monto: amortBaja },
        { cuenta: 'activoFijo', monto: -costoBaja },
        resultado >= 0 ? { cuenta: 'otrosIngresos', monto: -resultado } : { cuenta: 'otrosGastos', monto: -resultado },
      ], 'inversion');
      return { ok: true, mensaje: `Vendiste ${formatoNumero(of.abonados)} abonados (${formatoMoneda(of.rmr, moneda)} de abono mensual) por ${formatoMoneda(of.precio, moneda)}, ${formatoNumero(of.multiplo, 1)} veces el abono. Se llevan también sus equipos.` };
    }
    case 'abrirCiudad': {
      const ciudadId = typeof a.ciudadId === 'string' ? a.ciudadId : '';
      if (!PAISES[e.pais].ciudades.some((x) => x.id === ciudadId)) return { ok: false, mensaje: 'Ciudad desconocida.' };
      if (o.ciudades.some((x) => x.ciudadId === ciudadId)) return { ok: false, mensaje: 'Ya estás en esa ciudad.' };
      const costo = desdeUSD(p, e.pais, 8_000, 'servicios');
      if (e.libro.saldos.caja < costo * 1.5) return { ok: false, mensaje: `Abrir en otra ciudad cuesta unos ${formatoMoneda(costo, moneda)} (habilitación, oficina y herramientas). No alcanza la caja.` };
      const nueva = nuevaCiudad(p, e, az, ciudadId, Math.round(D.semanasHabilitacion * 0.6));
      o.ciudades.push(nueva);
      gastar(p, e, 'gastosGenerales', costo, `Habilitación y oficina en ${ciudad(e.pais, ciudadId).nombre}`, { iva: true });
      return { ok: true, mensaje: `En ${nueva.semanasHabilitacion} semanas podés empezar a vender en ${ciudad(e.pais, ciudadId).nombre}. La central (tercerizada o propia) atiende a todas las ciudades.` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

/** Meses de abono que hacen falta para recuperar lo que cuesta sumar un abonado (equipo, instalación y venta). */
export function recuperoInstalacion(p: EstadoPartida, e: Empresa, o: EstadoAlarmas): { meses: number; pasos: string[] } {
  const moneda = monedaDe(e.pais);
  const kit = e.modelo === 'venta' ? 0 : costoKit(p, e, 'hogar');
  const costoKitVenta = e.modelo === 'venta' ? costoKit(p, e, 'hogar') : 0;
  const mano = redondear((sueldoArea(p, e, area(e, 'instaladores')) / 21) * D.dias.hogar * 1.3);
  const comision = desdeUSD(p, e.pais, D.comisionVentaUSD, 'servicios');
  const neto = kit + costoKitVenta + mano + comision - o.precios.instalacionHogar;
  const cuentas = Math.max(1, totalCuentas(o));
  const central = o.central.tipo === 'tercerizada'
    ? Math.max(desdeUSD(p, e.pais, D.centralTercerizada.minimoUSD, 'servicios') / cuentas, desdeUSD(p, e.pais, D.centralTercerizada.porCuentaUSD, 'servicios'))
    : desdeUSD(p, e.pais, D.centralPropia.fijoMensualUSD, 'servicios') / cuentas + sueldoArea(p, e, area(e, 'operadores')) * 1.3 / D.centralPropia.cuentasPorOperador;
  const margen = o.precios.abonoHogar * (1 - PAISES[e.pais].moraAbonos) - central;
  const meses = neto <= 0 ? 0 : margen > 0 ? neto / margen : 999;
  return {
    meses,
    pasos: [
      e.modelo === 'venta' ? `Equipo: lo paga el cliente (${formatoMoneda(costoKitVenta, moneda)} de costo, incluido en la instalación)` : `Equipo en comodato: ${formatoMoneda(kit, moneda)} (al dólar de hoy)`,
      `Instalación (medio día de un instalador): ${formatoMoneda(mano, moneda)}; comisión del vendedor: ${formatoMoneda(comision, moneda)}`,
      `Menos lo que cobrás por instalar: ${formatoMoneda(o.precios.instalacionHogar, moneda)} → hay que recuperar ${formatoMoneda(Math.max(0, neto), moneda)}`,
      `Cada mes deja el abono (${formatoMoneda(o.precios.abonoHogar, moneda)}) menos lo que no se cobra y la central (${formatoMoneda(redondear(central), moneda)} por cuenta): ${formatoMoneda(redondear(margen), moneda)}`,
      neto <= 0 ? 'La instalación ya se paga sola.' : margen > 0 ? `= ${formatoNumero(meses, 1)} meses para recuperar cada abonado nuevo` : 'Con este abono no se recupera nunca.',
    ],
  };
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const cuentas = totalCuentas(o);
  const rmr = abonoMensualTotal(o);
  const ult = o.meses.slice(-3);
  const altas = ult.reduce((a, m) => a + m.altas, 0);
  const bajas = ult.reduce((a, m) => a + m.bajas, 0);
  const inicio = ult.reduce((a, m) => a + m.abonadosInicio, 0);
  const churn = inicio > 0 ? bajas / inicio : 0;
  const gastoAdq = ult.reduce((a, m) => a + m.gastoAdquisicion + m.costoInstalaciones - m.instalaciones, 0);
  const cac = altas > 0 ? gastoAdq / altas : 0;
  const rec = recuperoInstalacion(p, e, o);
  const zonas = o.ciudades.reduce((a, c) => a + c.zonas, 0);
  const pendientes = o.ciudades.reduce((a, c) => a + c.pendientes.hogares + c.pendientes.comercios, 0);
  const capSem = o.semana.capacidadDias > 0 ? o.semana.capacidadDias : 0;
  const esperaSem = capSem > 0 ? (pendientes * D.dias.hogar) / capSem : pendientes > 0 ? 9 : 0;
  const central = cargaCentral(p, e, o);
  const ult1 = o.meses[o.meses.length - 1];
  const crecimiento = ult1 && ult1.abonadosInicio > 0 ? (ult1.altas - ult1.bajas) / ult1.abonadosInicio : 0;
  const hog = o.ciudades.reduce((a, c) => a + c.cartera.hogares, 0);
  const com = o.ciudades.reduce((a, c) => a + c.cartera.comercios, 0);
  return [
    metrica('abonados', 'Abonados', cuentas, 'numero', [`${formatoNumero(hog)} casas y ${formatoNumero(com)} comercios`, `${formatoNumero(o.ciudades.reduce((a, c) => a + c.cartera.camaras, 0))} con cámaras; ${formatoNumero(o.ciudades.reduce((a, c) => a + c.cartera.guardia, 0))} con respuesta con guardia`, `Esperan instalación: ${formatoNumero(pendientes)}`], { termino: 'abonados' }),
    metrica('rmr', 'Abono mensual total', rmr, 'dinero', [`Casas: ${formatoMoneda(o.abonoCartera.hogar, moneda)} por mes en promedio; comercios: ${formatoMoneda(o.abonoCartera.comercio, moneda)}`, `Extras: cámaras ${formatoMoneda(o.abonoCartera.camaras, moneda)} y guardia ${formatoMoneda(o.abonoCartera.guardia, moneda)} por mes`, 'Es lo que se factura por mes en abonos: lo que mira quien quiere comprar la cartera.'], { moneda, termino: 'abonoMensual' }),
    metrica('crecimiento', 'Crecimiento de la cartera (mes)', crecimiento, 'porcentaje', ult1 ? [`Altas ${formatoNumero(ult1.altas)} − bajas ${formatoNumero(ult1.bajas)} sobre ${formatoNumero(ult1.abonadosInicio)} abonados al empezar el mes`] : ['Todavía no cerró ningún mes.'], { decimales: 1, tono: crecimiento < 0 ? 'alerta' : 'neutro' }),
    metrica('bajas', 'Bajas mensuales', churn / Math.max(1, ult.length), 'porcentaje', [`Últimos ${ult.length} meses: ${formatoNumero(bajas)} bajas sobre ${formatoNumero(inicio)} abonados (suma de los meses)`, 'Lo normal: 1% a 1,5% por mes (la mitad, mudanzas). Suben con un abono caro, una central lenta, falsas alarmas y robos; bajan con permanencia.'], { termino: 'churn', decimales: 2, tono: churn / Math.max(1, ult.length) > 0.018 ? 'alerta' : churn > 0 && churn / Math.max(1, ult.length) < 0.011 ? 'bien' : 'neutro' }),
    metrica('cac', 'Costo neto de sumar un abonado', cac, 'dinero', [`Últimos 3 meses: marketing ${formatoMoneda(ult.reduce((a, m) => a + m.gastoAdquisicion, 0), moneda)} + equipos, materiales y comisiones ${formatoMoneda(ult.reduce((a, m) => a + m.costoInstalaciones, 0), moneda)} − lo cobrado por instalar ${formatoMoneda(ult.reduce((a, m) => a + m.instalaciones, 0), moneda)}`, `÷ ${formatoNumero(altas)} abonados nuevos`, 'No incluye el sueldo de los vendedores ni de los instaladores.', ...(cac < 0 ? ['Da negativo: lo que cobrás por instalar ya paga el equipo, los materiales y la publicidad (pasa cuando vendés el equipo).'] : [])], { moneda, termino: 'cac' }),
    metrica('recupero', 'Meses para recuperar la instalación', rec.meses, 'meses', rec.pasos, { decimales: 1, termino: 'recuperoInstalacion', tono: rec.meses > 36 ? 'alerta' : rec.meses < 18 ? 'bien' : 'neutro' }),
    metrica('respuesta', 'Respuesta de la central (minutos)', o.respuestaMin, 'numero', [...central.pasos, `Minutos promedio desde que salta la alarma hasta que la central verifica y avisa: ${formatoNumero(o.respuestaMin, 1)}`, 'La tercerizada tarda ~3 minutos. Una central propia bien dotada, ~1; si le faltan operadores, mucho más.'], { decimales: 1, tono: o.respuestaMin > 4 ? 'alerta' : o.respuestaMin < 2 ? 'bien' : 'neutro' }),
    metrica('falsas', 'Falsas alarmas por cuenta por mes', o.falsasPorCuenta, 'numero', ['Suben con instaladores sin experiencia y con visitas técnicas atrasadas (sensores y baterías que nadie revisa).', 'Cada falsa alarma molesta al cliente y ocupa a la central.'], { decimales: 2, termino: 'falsasAlarmas', tono: o.falsasPorCuenta > 0.45 ? 'alerta' : 'neutro' }),
    metrica('espera', 'Espera para instalar', esperaSem * 7, 'dias', [`${formatoNumero(pendientes)} ventas esperan instalación; los instaladores hacen ~${formatoNumero(capSem / Math.max(0.01, D.dias.hogar), 0)} casas por semana`, 'Con más de dos semanas de espera, algunos cancelan.'], { tono: esperaSem > 2 ? 'alerta' : 'neutro' }),
    metrica('densidad', 'Abonados por zona', zonas > 0 ? cuentas / zonas : 0, 'numero', [`${formatoNumero(cuentas)} abonados en ${formatoNumero(zonas)} zona(s)`, 'Más abonados por zona: menos viaje para los instaladores y móviles de guardia que se pagan solos.'], { termino: 'densidad' }),
    metrica('resenas', 'Reseñas', o.resenas.promedio, 'estrellas', [`${formatoNumero(o.resenas.cantidad)} reseñas`, `Robos que la alarma no evitó (3 meses): ${formatoNumero(ult.reduce((a, m) => a + m.robos, 0))}`], { tono: o.resenas.promedio >= 4.4 ? 'bien' : o.resenas.promedio < 3.8 ? 'alerta' : 'neutro' }),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const rmr = abonoMensualTotal(o);
  const cuentas = totalCuentas(o);
  const ult = o.meses.slice(-12);
  const bajas = ult.reduce((a, m) => a + m.bajas, 0);
  const inicio = ult.reduce((a, m) => a + m.abonadosInicio, 0);
  const churnAnual = inicio > 0 ? (bajas / inicio) * 12 : 0.13;
  const pasos: string[] = ['Una cartera de abonados se valúa como múltiplo del abono mensual total.'];
  let mult = 38;
  const fChurn = limitar(1 - (churnAnual - 0.13) * 2.5, 0.55, 1.2);
  mult *= fChurn;
  pasos.push(`Base 38 veces el abono mensual × ${formatoNumero(fChurn, 2)} por las bajas (${formatoPorcentaje(churnAnual, 0)} por año)`);
  const fTam = cuentas < 300 ? 0.55 : cuentas < 1_500 ? 0.75 : cuentas < 8_000 ? 0.9 : 1;
  if (fTam < 1) pasos.push(`× ${formatoNumero(fTam, 2)} porque la cartera es chica (${formatoNumero(cuentas)} abonados): menos compradores interesados`);
  mult *= fTam * p.mundo.paises[e.pais].humorInversor;
  if (e.pais === 'AR') mult *= 0.6;
  pasos.push(`× humor de los inversores${e.pais === 'AR' ? ' y riesgo país' : ''} → ${formatoNumero(mult, 1)} veces`);
  pasos.push(`Abono mensual total: ${formatoMoneda(rmr, moneda)}`);
  const porCartera = redondear(rmr * mult);
  pasos.push(`Por la cartera: ${formatoMoneda(porCartera, moneda)}`);
  const er = estadoResultados(sumarMovimientos(e.historial.slice(-12)));
  const meses = Math.min(12, e.historial.length);
  const ebitda = meses > 0 ? redondear((er.ebitda * 12) / meses) : 0;
  const porGanancia = redondear(Math.max(0, ebitda) * 6 * (e.pais === 'AR' ? 0.7 : 1));
  pasos.push(`Por ganancias (6 veces el EBITDA anual de ${formatoMoneda(ebitda, moneda)}): ${formatoMoneda(porGanancia, moneda)}`);
  const activos = Math.max(0, valorLibrosBienes(e) * 0.3 + e.libro.saldos.caja - -e.libro.saldos.deudaBancaria);
  pasos.push(`Piso por activos (equipos instalados a 30%, caja neta de deuda): ${formatoMoneda(redondear(activos), moneda)}`);
  const valor = redondear(Math.max(porCartera, porGanancia, activos));
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const inst = personas(area(e, 'instaladores'));
  const vend = personas(area(e, 'ventas'));
  const oper = personas(area(e, 'operadores'));
  const s = o.semana;
  const ocup = s.capacidadDias > 0 ? s.usoDias / s.capacidadDias : 0;
  const moviles = o.ciudades.reduce((a, c) => a + c.moviles, 0);
  const vans = Math.ceil(inst / 2) + moviles;
  const cuentas = totalCuentas(o);
  const etapa = o.ciudades.length >= 3 ? 4 : o.ciudades.length >= 2 || o.central.tipo === 'propia' ? 3 : cuentas >= 1_000 ? 2 : cuentas >= 100 ? 1 : 0;
  const lugares = ['Una oficina chica', 'Una oficina con instaladores', 'Una base con muchas cuadrillas', 'Una central de monitoreo propia', 'Una red en varias ciudades'];
  const verano = factorVerano(PAISES[e.pais].hemisferio, fechaDe(p).semanaDelAnio);
  return {
    familia: 'hogar',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'tecnicos', cantidad: inst, ocupacion: ocup },
      { rol: 'atencion', cantidad: oper + vend, ocupacion: 0.8 },
      { rol: 'administracion', cantidad: personas(area(e, 'administracion')) + e.equipo.ejecutivos.length, ocupacion: 0.6 },
    ],
    vehiculos: vans,
    vehiculosAfuera: Math.round(Math.ceil(inst / 2) * Math.min(1, ocup)) + moviles,
    actividad: Math.max(ocup, 0.4),
    luces: true,
    temporada: 'normal',
    alerta: s.robos > 0 ? 'robo' : o.respuestaMin > 5 ? 'centralLenta' : null,
    tablero: [
      { etiqueta: 'Abonados', valor: formatoNumero(cuentas) },
      { etiqueta: 'Respuesta', valor: `${formatoNumero(o.respuestaMin, 1)} min` },
    ],
    extras: { alarmas: 1, sucursales: o.ciudades.length, stock: 0, verano, abonados: cuentas, centralPropia: o.central.tipo === 'propia' ? 1 : 0 },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  return {
    abonados: totalCuentas(o),
    rmrUSD: aUSD(p, e.pais, abonoMensualTotal(o)),
    bajas: m.abonadosInicio > 0 ? m.bajas / m.abonadosInicio : 0,
    altas: m.altas,
    resenas: o.resenas.promedio,
    participacion: e.mercados[0]?.participacion ?? 0,
    ciudades: o.ciudades.length,
    ingresoUSD: aUSD(p, e.pais, m.abonos + m.instalaciones),
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const s = o.semana;
  const pendientes = o.ciudades.reduce((a, c) => a + c.pendientes.hogares * D.dias.hogar + c.pendientes.comercios * D.dias.comercio, 0);
  const inst = s.capacidadDias > 0 ? s.usoDias / s.capacidadDias + Math.min(1, pendientes / Math.max(1, s.capacidadDias)) * 0.3 : pendientes > 0 ? 1.5 : 0;
  const adm = personas(area(e, 'administracion'));
  return {
    instaladores: inst,
    ventas: 0.9,
    operadores: o.central.tipo === 'propia' ? cargaCentral(p, e, o).carga : 0,
    administracion: totalCuentas(o) / Math.max(1_000, adm * 2_500),
  };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const cuentas = totalCuentas(o);
  return {
    operando: o.ciudades.some((c) => c.estado === 'operando') ? 1 : 0,
    abonados: cuentas,
    milesAbonados: cuentas / 1000,
    comercios: o.ciudades.reduce((a, c) => a + c.cartera.comercios, 0),
    camaras: o.ciudades.reduce((a, c) => a + c.cartera.camaras, 0),
    moviles: o.ciudades.reduce((a, c) => a + c.moviles, 0),
    centralPropia: o.central.tipo === 'propia' ? 1 : 0,
    respuestaLenta: o.respuestaMin > 4 ? 1 : 0,
    falsas: o.falsasPorCuenta,
    instaladores: personas(area(e, 'instaladores')),
    vendedores: personas(area(e, 'ventas')),
    inseguridad: PAISES[e.pais].riesgos.inseguridad,
    importa: 1,
    resenas: o.resenas.promedio,
    abonoMensualUSD: aUSD(p, e.pais, abonoMensualTotal(o)),
  };
}

function efectoEvento(_p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  switch (efecto) {
    case 'perderAbonados': {
      let q = 0;
      for (const c of o.ciudades) {
        const bh = redondeoAleatorio(az, c.cartera.hogares * valor);
        const bc = redondeoAleatorio(az, c.cartera.comercios * valor);
        const fr = (bh + bc) / Math.max(1, cuentasCiudad(c));
        c.cartera.camaras -= Math.round(c.cartera.camaras * fr);
        c.cartera.guardia -= Math.round(c.cartera.guardia * fr);
        c.cartera.hogares -= bh;
        c.cartera.comercios -= bc;
        q += bh + bc;
      }
      o.mesActual.bajas += q;
      return `Se dieron de baja ${formatoNumero(q)} abonados.`;
    }
    case 'resenas':
      o.resenas.promedio = limitar(o.resenas.promedio + valor, 1, 5);
      return null;
    case 'respuesta':
      o.respuestaMin = Math.max(o.respuestaMin, valor);
      return null;
    case 'falsas':
      o.falsasPorCuenta = limitar(o.falsasPorCuenta + valor, 0.05, 1.5);
      return null;
    case 'ventasExtra': {
      const c = o.ciudades.find((x) => x.estado === 'operando');
      if (c) c.pendientes.hogares += Math.round(valor);
      return null;
    }
    case 'comerciosExtra': {
      const c = o.ciudades.find((x) => x.estado === 'operando');
      if (c) c.pendientes.comercios += Math.round(valor);
      return null;
    }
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
  const pr = o.precios;
  pr.instalacionHogar = r(pr.instalacionHogar);
  pr.instalacionComercio = r(pr.instalacionComercio);
  pr.abonoHogar = r(pr.abonoHogar);
  pr.abonoComercio = r(pr.abonoComercio);
  pr.camaras = r(pr.camaras);
  pr.guardia = r(pr.guardia);
  for (const k of ['hogar', 'comercio', 'camaras', 'guardia'] as const) o.abonoCartera[k] = r(o.abonoCartera[k]);
  for (const c of o.ciudades) c.alquilerMensual = r(c.alquilerMensual);
  o.comodatoMes = r(o.comodatoMes);
  for (const m of [...o.meses, o.mesActual]) {
    m.rmrInicio = r(m.rmrInicio);
    m.rmrPerdido = r(m.rmrPerdido);
    m.abonos = r(m.abonos);
    m.instalaciones = r(m.instalaciones);
    m.costoInstalaciones = r(m.costoInstalaciones);
    m.gastoAdquisicion = r(m.gastoAdquisicion);
    m.multas = r(m.multas);
  }
}

export const RUBRO_MODULO_ALARMAS: ModuloFamilia = {
  id: 'hogar',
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
};
