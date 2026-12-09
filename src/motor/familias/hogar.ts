// Familia 2 · Servicios para el hogar — rubro Climatización (instalación y service de aires).
// Se crece de a un técnico por vez: la agenda es el negocio. Temporada alta y baja, equipos
// que se pagan en dólares y reseñas del barrio.

import { PAISES } from '../../datos/paises';
import { RUBRO_CLIMATIZACION } from '../../datos/rubros/climatizacion';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, ciudad, desdeUSD, fechaDe, importadoUSD, limitar, monedaDe, nombreEmpresaCliente, nuevoId } from '../contexto';
import { poisson, redondeoAleatorio, sucede, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia, factorVerano } from '../mundo/economia';
import { area, bonusCargo, capacidadArea, datosArea, indemnizacion, personas, productividadPorExperiencia, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, gastar, valorLibrosBienes, vender, venderBien } from '../empresa/finanzas';
import type { Empresa, EstadoHogar, EstadoPartida, Mercado, Sucursal, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const D = RUBRO_CLIMATIZACION;

function op(e: Empresa): EstadoHogar {
  if (e.operacion.tipo !== 'hogar') throw new Error('La empresa no es de servicios para el hogar');
  return e.operacion;
}

function mercadoDe(e: Empresa, s: Sucursal): Mercado {
  const m = e.mercados.find((x) => x.id === s.mercadoId);
  if (!m) throw new Error('Mercado de sucursal no encontrado');
  return m;
}

/** Estacionalidad: picos en verano (×2 o más con calor) y valle en invierno. */
export function estacionalidad(e: Empresa, ciudadId: string, semanaDelAnio: number): number {
  const c = ciudad(e.pais, ciudadId);
  const v = factorVerano(PAISES[e.pais].hemisferio, semanaDelAnio);
  const base = (0.4 + 2.1 * Math.pow(v, 1.5)) / 1.28;
  return Math.max(0.15, 1 + (base - 1) * c.calor);
}

export function costoEquipoHoy(p: EstadoPartida, e: Empresa): Centavos {
  const bonusFin = bonusCargo(e, 'finanzas');
  return redondear(importadoUSD(p, e.pais, D.costoEquipoUSD) * (1 - bonusFin * 0.15));
}

function precioEquipo(p: EstadoPartida, e: Empresa, o: EstadoHogar): Centavos {
  const costo = o.stock.equipos > 0 && o.stock.costoPromedio > 0 ? o.stock.costoPromedio : costoEquipoHoy(p, e);
  return redondear(costo * (1 + o.precios.margenEquipo));
}

function materiales(p: EstadoPartida, e: Empresa): Centavos {
  return desdeUSD(p, e.pais, D.costoMaterialesUSD, 'servicios');
}

/** Ticket de una instalación: equipo + mano de obra + materiales (cobrados con un 40% de recargo). */
export function ticketInstalacion(p: EstadoPartida, e: Empresa, o: EstadoHogar): { valor: Centavos; pasos: string[] } {
  const moneda = monedaDe(e.pais);
  const eq = precioEquipo(p, e, o);
  const mat = redondear(materiales(p, e) * 1.4);
  const valor = eq + o.precios.manoDeObra + mat;
  return {
    valor,
    pasos: [
      `Equipo: ${formatoMoneda(eq, moneda)} (costo + ${formatoPorcentaje(o.precios.margenEquipo, 0)} de margen)`,
      `Mano de obra: ${formatoMoneda(o.precios.manoDeObra, moneda)}`,
      `Materiales: ${formatoMoneda(mat, moneda)}`,
      `Total: ${formatoMoneda(valor, moneda)}`,
    ],
  };
}

function ticketReferencia(p: EstadoPartida, e: Empresa): Centavos {
  const eq = importadoUSD(p, e.pais, D.costoEquipoUSD) * (1 + D.margenEquipo[e.segmento]);
  return redondear(eq + desdeUSD(p, e.pais, D.manoDeObra[e.segmento], 'servicios') + materiales(p, e) * 1.4);
}

function productividadTecnicos(e: Empresa): number {
  const a = area(e, 'tecnicos');
  const d = datosArea(e, 'tecnicos');
  const n = personas(a);
  if (n === 0) return 0.85;
  const acel = 1 + bonusCargo(e, 'jefeTecnico') * 1.5 + (a.capacitacion ? 0.4 : 0);
  return a.personas.reduce((s, c) => s + c.cantidad * productividadPorExperiencia(d, c.semanasExperiencia, acel), 0) / n;
}

function camionetas(s: Sucursal): number {
  return s.camionetasPropias + s.camionetasAlquiladas;
}

/** Capacidad de la semana (técnico-días) de una sucursal, limitada por camionetas. */
function capacidadSucursal(e: Empresa, o: EstadoHogar, s: Sucursal, totalObjetivo: number, capTotal: number): { dias: number; pasos: string[] } {
  if (s.estado !== 'operando') return { dias: 0, pasos: ['La sucursal todavía se está habilitando.'] };
  const parte = totalObjetivo > 0 ? s.tecnicosObjetivo / totalObjetivo : 1 / Math.max(1, o.sucursales.length);
  const tecnicosEq = capTotal * parte;
  const limiteCamionetas = o.camionetasDeTecnicos ? Infinity : camionetas(s) * 2;
  const efectivos = Math.min(tecnicosEq, limiteCamionetas);
  const c = ciudad(e.pais, s.ciudadId);
  const viaje = limitar(0.08 + 0.025 * s.zonas * (c.zonas > 8 ? 1.2 : 1), 0.08, 0.45);
  const dias = efectivos * 5 * (1 - viaje);
  const pasos = [
    `Técnicos de esta sucursal (equivalentes, por experiencia y moral): ${formatoNumero(tecnicosEq, 1)}`,
    o.camionetasDeTecnicos ? 'Usan sus propias camionetas (se les paga un viático).' : `Camionetas: ${camionetas(s)} (cada una lleva una cuadrilla de 2): tope ${formatoNumero(camionetas(s) * 2)} técnicos`,
    `× 5 días × (1 − ${formatoPorcentaje(viaje, 0)} de tiempo de viaje por cubrir ${s.zonas} zona(s))`,
    `= ${formatoNumero(dias, 1)} técnico-días por semana`,
  ];
  return { dias, pasos };
}

// ---------------- Creación ----------------

function nuevaSucursal(p: EstadoPartida, e: Empresa, az: EstadoAzar, ciudadId: string, semanasHabilitacion: number): Sucursal {
  const c = ciudad(e.pais, ciudadId);
  const mercado = crearMercado(p, az, `Climatización en ${c.nombre}`, D.nombresCompetidores, 5, D.calidadCompetidores, 12, e.pais === 'US' ? 400_000 : 90_000, ciudadId);
  e.mercados.push(mercado);
  return {
    id: nuevoId(p, 's'),
    ciudadId,
    estado: 'habilitando',
    semanasHabilitacion,
    semanaApertura: p.semana + semanasHabilitacion,
    zonas: 1,
    alquilerMensual: redondear(desdeUSD(p, e.pais, D.alquilerTallerUSD * c.alquilerRelativo, 'alquileres')),
    tecnicosObjetivo: 1,
    camionetasPropias: 0,
    camionetasAlquiladas: 0,
    agenda: { instalaciones: 0, services: 0, urgencias: 0, mantenimientos: 0 },
    mercadoId: mercado.id,
  };
}

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoHogar {
  const seg = e.segmento;
  const suc = nuevaSucursal(p, e, az, opc.ciudadId, D.semanasHabilitacion + (e.pais === 'AR' ? 2 : 0));
  suc.camionetasAlquiladas = 1;
  return {
    tipo: 'hogar',
    sucursales: [suc],
    precios: {
      margenEquipo: D.margenEquipo[seg],
      manoDeObra: redondear(desdeUSD(p, e.pais, D.manoDeObra[seg], 'servicios')),
      visita: redondear(desdeUSD(p, e.pais, D.visitaUSD * (seg === 'premium' ? 1.3 : seg === 'barato' ? 0.6 : 1), 'servicios')),
      service: redondear(desdeUSD(p, e.pais, D.serviceUSD * (seg === 'premium' ? 1.3 : seg === 'barato' ? 0.75 : 1), 'servicios')),
      recargoUrgencia: 0.5,
      abonoAnual: redondear(desdeUSD(p, e.pais, D.abonoAnualUSD, 'servicios')),
      garantiaExtendida: redondear(desdeUSD(p, e.pais, D.garantiaUSD, 'servicios')),
    },
    stock: { equipos: 0, costoPromedio: 0, pedidos: [], objetivo: 6 },
    contratos: 0,
    garantiasActivas: 0,
    calefaccion: { estado: 'no', semanasRestantes: 0 },
    camionetasDeTecnicos: false,
    alianza: null,
    porCobrarAlianza: 0,
    resenas: { promedio: 4.0, cantidad: 0 },
    esperaDias: 0,
    semana: { pedidos: 0, presupuestos: 0, aceptados: 0, instalaciones: 0, services: 0, urgencias: 0, mantenimientos: 0, calefaccion: 0, perdidos: 0, capacidadDias: 0, usoDias: 0, sinStock: 0, reclamos: 0, ticketPromedio: 0 },
    mesActual: { presupuestos: 0, aceptados: 0, reclamos: 0, trabajos: 0, ingresoContratos: 0, ingresoTotal: 0 },
    meses: [],
  };
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  comprarBien(p, e, 'Herramientas, manómetros y bomba de vacío', desdeUSD(p, e.pais, 9_000, 'servicios'), 60);
  const s = op(e).sucursales[0];
  // Depósito de garantía del taller: dos meses de alquiler.
  mover(e.libro, p.semana, 'Depósito en garantía del taller', 'depositos', 'caja', Math.min(Math.max(0, e.libro.saldos.caja), s.alquilerMensual * 2), 'inversion');
  gastar(p, e, 'gastosGenerales', desdeUSD(p, e.pais, 2_500, 'servicios'), 'Habilitación, seguros y certificación en refrigerantes', { iva: true });
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const f = fechaDe(p);
  const ep = p.mundo.paises[e.pais];
  const s = (o.semana = { pedidos: 0, presupuestos: 0, aceptados: 0, instalaciones: 0, services: 0, urgencias: 0, mantenimientos: 0, calefaccion: 0, perdidos: 0, capacidadDias: 0, usoDias: 0, sinStock: 0, reclamos: 0, ticketPromedio: 0 });

  // Habilitación de sucursales.
  for (const suc of o.sucursales) {
    if (suc.estado === 'habilitando') {
      suc.semanasHabilitacion--;
      if (suc.semanasHabilitacion <= 0) {
        suc.estado = 'operando';
        sucesos.push({ tipo: 'empresa', titulo: `Habilitada la sucursal de ${ciudad(e.pais, suc.ciudadId).nombre}`, texto: 'Ya podés tomar trabajos. Asegurate de tener técnicos, camioneta y stock de equipos.', frena: o.sucursales.length === 1 });
      }
    }
  }
  // Dotación de técnicos: la suma de lo que pide cada sucursal.
  const totalObjetivo = o.sucursales.reduce((a, x) => a + x.tecnicosObjetivo, 0);
  area(e, 'tecnicos').objetivo = Math.max(0, totalObjetivo - (e.politicas.fundadorEnOperacion && p.fundador.conocimiento.hogar >= 50 ? 1 : 0));

  // Capacitación en calefacción.
  if (o.calefaccion.estado === 'capacitando' && --o.calefaccion.semanasRestantes <= 0) {
    o.calefaccion.estado = 'si';
    sucesos.push({ tipo: 'empresa', titulo: 'Tus técnicos ya instalan calefacción', texto: 'Ahora el invierno tiene trabajo: estufas, calefactores y bombas de calor.', frena: false });
  }

  // Llegan pedidos de equipos.
  for (const ped of o.stock.pedidos) ped.semanasRestantes--;
  for (const ped of o.stock.pedidos.filter((x) => x.semanasRestantes <= 0)) {
    const total = ped.cantidad * ped.costoUnitario;
    gastar(p, e, 'inventario', total, `Llegan ${ped.cantidad} equipos del importador`, { iva: true, plazoSemanas: 5 });
    const valorAntes = o.stock.equipos * o.stock.costoPromedio;
    o.stock.equipos += ped.cantidad;
    o.stock.costoPromedio = redondear((valorAntes + total) / o.stock.equipos);
  }
  o.stock.pedidos = o.stock.pedidos.filter((x) => x.semanasRestantes > 0);

  const bonusJefe = bonusCargo(e, 'jefeTecnico');
  const bonusCom = bonusCargo(e, 'comercial');
  const capTec = capacidadArea(p, e, 'tecnicos', bonusJefe).valor;
  const prod = productividadTecnicos(e);
  const calidad = limitar(40 + prod * 30 + bonusJefe * 40 + (o.resenas.promedio - 4) * 4, 10, 95);
  const ticket = ticketInstalacion(p, e, o).valor;
  const precioRel = ticket / Math.max(1, ticketReferencia(p, e));
  const elasticidad = D.elasticidad[e.segmento];
  const verano = factorVerano(PAISES[e.pais].hemisferio, f.semanaDelAnio);
  // Atención telefónica: sin nadie que atienda, se pierden llamados (el dueño no da abasto).
  const atencion = capacidadArea(p, e, 'atencion').valor;

  let ingresoSemana = 0;
  let trabajosSemana = 0;
  let alcanceTotal = 0;
  let totalHogares = 0;
  for (const suc of o.sucursales) {
    if (suc.estado !== 'operando') continue;
    const c = ciudad(e.pais, suc.ciudadId);
    const cl = p.mundo.clima[suc.ciudadId];
    const m = mercadoDe(e, suc);
    const estac = estacionalidad(e, suc.ciudadId, f.semanaDelAnio);
    const ola = cl.olaDeCalor > 0 ? 2.6 : 1;
    const anomalia = 1 + 0.08 * cl.anomalia * verano;
    const hogares = (c.hogares * Math.min(suc.zonas, c.zonas)) / c.zonas;
    totalHogares += hogares;
    const econ = efectoEconomia(ep, D.sensibilidad.economia);
    const instMercado = ((hogares * (c.penetracionAires * D.reemplazoAnual + (1 - c.penetracionAires) * D.adopcionNuevos * c.ingresoRelativo)) / 52) * estac * ola * anomalia * econ;
    const servMercado = ((hogares * c.penetracionAires * D.servicesPorHogarAnio) / 52) * (0.55 + 0.45 * estac) * (ola > 1 ? 1.8 : 1);
    const calefMercado = o.calefaccion.estado === 'si' ? ((hogares * D.calefaccionPorHogarAnio) / 52) * 2.2 * Math.pow(1 - verano, 1.5) : 0;

    // Visibilidad: te conocen (marca) o te encuentran (anuncios en mapas, inmobiliarias).
    const buscan = instMercado + servMercado + calefMercado;
    let pagos = 0;
    for (const canal of D.canales) {
      const ef = efectoCanal(p, e, canal, canal.id === 'mapas' || canal.id === 'inmobiliarias' ? buscan : hogares / 52, 1);
      const parte = hogares / Math.max(1, totalHogaresEmpresa(e, o));
      if (canal.id === 'mapas' || canal.id === 'inmobiliarias') pagos += (ef.contactos * parte) / Math.max(1, buscan);
      else alcanceTotal += ((ef.contactos * parte) / Math.max(1, hogares / 52)) * canal.construyeMarca * 0.02;
    }
    const visibilidad = 1 - (1 - e.marketing.conocimiento) * (1 - limitar(pagos, 0, 0.9));
    const atrUs = atractivo({ calidad, precioRelativo: precioRel, conocimiento: visibilidad, resenas: o.resenas.promedio }, elasticidad);
    const comps = competidoresActivos(m);
    let atrComp = 0;
    for (const k of comps) atrComp += atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: k.conocimiento, resenas: 4.1 }, elasticidad);
    const atrNo = 4.5; // cientos de técnicos independientes y "el cuñado que sabe"
    const parte = atrUs / (atrUs + atrComp + atrNo);
    m.participacion = parte;
    for (const k of comps) {
      const a = atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: k.conocimiento, resenas: 4.1 }, elasticidad);
      k.participacion = a / (atrUs + atrComp + atrNo);
      k.ventasSemana = instMercado * k.participacion;
    }
    const factorAtencion = limitar(0.55 + atencion * 0.45, 0.55, 1);
    // Cobrar la visita técnica espanta a algunos (los que comparan presupuestos gratis).
    const visitaRel = o.precios.visita / Math.max(1, desdeUSD(p, e.pais, D.visitaUSD, 'servicios'));
    const factorVisita = limitar(1.1 - 0.2 * visitaRel, 0.6, 1.1);
    const pedidosInst = poisson(az, instMercado * parte * factorAtencion * factorVisita);
    // Reparaciones y calefacción: también se comparan precios (el service y la mano de obra pesan solos).
    const seg = e.segmento;
    const serviceRef = desdeUSD(p, e.pais, D.serviceUSD * (seg === 'premium' ? 1.3 : seg === 'barato' ? 0.75 : 1), 'servicios');
    const serviceRel = o.precios.service * (1 + o.precios.recargoUrgencia * D.urgenciaFraccion) / Math.max(1, serviceRef * (1 + 0.5 * D.urgenciaFraccion));
    const manoRel = o.precios.manoDeObra / Math.max(1, desdeUSD(p, e.pais, D.manoDeObra[seg], 'servicios'));
    const pedidosServ = poisson(az, servMercado * parte * 1.15 * factorAtencion * Math.min(1.6, Math.pow(Math.max(0.2, serviceRel / Math.max(0.2, precioRel)), elasticidad)));
    const pedidosCalef = poisson(az, calefMercado * parte * factorAtencion * Math.min(1.6, Math.pow(Math.max(0.2, manoRel / Math.max(0.2, precioRel)), elasticidad * 0.5)));
    s.pedidos += pedidosInst + pedidosServ + pedidosCalef;
    // Presupuestos: la gente compara.
    const aceptacion = limitar(0.62 * Math.pow(precioRel, elasticidad * 0.6) * (o.resenas.promedio / 4.2) * (1 + bonusCom * 0.5) * (0.9 + p.fundador.habilidades.ventas / 500), 0.08, 0.95);
    let aceptados = 0;
    for (let i = 0; i < pedidosInst; i++) if (sucede(az, aceptacion)) aceptados++;
    s.presupuestos += pedidosInst;
    s.aceptados += aceptados;
    o.mesActual.presupuestos += pedidosInst;
    o.mesActual.aceptados += aceptados;
    const urg = redondeoAleatorio(az, pedidosServ * D.urgenciaFraccion);
    suc.agenda.instalaciones += aceptados;
    suc.agenda.urgencias += urg;
    suc.agenda.services += pedidosServ - urg;
    const calefAceptados = redondeoAleatorio(az, pedidosCalef * aceptacion);
    // Mantenimientos por contrato: dos visitas al año, se programan fuera del pico.
    const parteContratos = o.contratos * (hogares / Math.max(1, totalHogaresEmpresa(e, o)));
    suc.agenda.mantenimientos += redondeoAleatorio(az, (parteContratos * 2) / 52);
    // Alianza con constructora: trabajos extra.
    let alianzaHoy = 0;
    if (o.alianza && suc === o.sucursales.find((x) => x.estado === 'operando')) {
      alianzaHoy = Math.min(o.alianza.restantes, Math.ceil(o.alianza.restantes / Math.max(1, o.alianza.semanasRestantes)));
      o.alianza.restantes -= alianzaHoy;
      o.alianza.semanasRestantes--;
      suc.agenda.instalaciones += alianzaHoy;
    }

    // Capacidad y ejecución en orden de prioridad.
    const cap = capacidadSucursal(e, o, suc, totalObjetivo, capTec).dias;
    s.capacidadDias += cap;
    let dias = cap;
    const usarDias = (cantidad: number, porTrabajo: number) => {
      const posibles = Math.min(cantidad, Math.floor(dias / porTrabajo + 1e-9));
      dias -= posibles * porTrabajo;
      return posibles;
    };
    usarDias(pedidosInst + calefAceptados, D.dias.presupuesto); // visitas para presupuestar
    const urgHechas = usarDias(suc.agenda.urgencias, D.dias.urgencia);
    let instPosibles = usarDias(suc.agenda.instalaciones, D.dias.instalacion);
    // Sin equipos en stock no se puede instalar.
    if (instPosibles > o.stock.equipos) {
      s.sinStock += instPosibles - o.stock.equipos;
      dias += (instPosibles - o.stock.equipos) * D.dias.instalacion;
      instPosibles = o.stock.equipos;
    }
    const servHechos = usarDias(suc.agenda.services, D.dias.service);
    const calefHechos = usarDias(calefAceptados, D.dias.calefaccion);
    // Los mantenimientos se hacen en temporada baja si se puede.
    const mantHechos = verano > 0.75 && suc.agenda.mantenimientos < 40 ? 0 : usarDias(suc.agenda.mantenimientos, D.dias.mantenimiento);
    s.usoDias += cap - dias;
    suc.agenda.urgencias -= urgHechas;
    suc.agenda.services -= servHechos;
    suc.agenda.mantenimientos -= mantHechos;

    // Cobros de los trabajos hechos.
    const alianzaHechas = Math.min(alianzaHoy, instPosibles);
    const instParticulares = instPosibles - alianzaHechas;
    suc.agenda.instalaciones -= instPosibles;
    if (instPosibles > 0) {
      const costoEq = o.stock.costoPromedio;
      o.stock.equipos -= instPosibles;
      mover(e.libro, p.semana, `Equipos instalados (${instPosibles})`, 'costoVentas', 'inventario', costoEq * instPosibles);
      gastar(p, e, 'costoVentas', materiales(p, e) * instPosibles, 'Materiales de instalación', { iva: true });
      if (instParticulares > 0) {
        const monto = ticket * instParticulares;
        vender(p, e, monto, `Instalaciones (${instParticulares})`, { comision: 0.02 });
        ingresoSemana += monto;
      }
      if (alianzaHechas > 0 && o.alianza) {
        const monto = redondear(ticket * (1 - o.alianza.descuento) * alianzaHechas);
        vender(p, e, monto, `Instalaciones para ${o.alianza.nombre}`, { plazoSemanas: Math.round(o.alianza.diasCobro / 7), origen: 'alianza' });
        o.porCobrarAlianza += monto;
        ingresoSemana += monto;
      }
      // Garantía extendida y contratos de mantenimiento que se venden con la instalación.
      const garRel = o.precios.garantiaExtendida / Math.max(1, desdeUSD(p, e.pais, D.garantiaUSD, 'servicios'));
      const garantias = redondeoAleatorio(az, instParticulares * limitar(0.28 * Math.pow(garRel, -1.5), 0, 0.6));
      if (garantias > 0) {
        vender(p, e, o.precios.garantiaExtendida * garantias, 'Garantías extendidas', { comision: 0.02 });
        ingresoSemana += o.precios.garantiaExtendida * garantias;
        o.garantiasActivas += garantias;
      }
      const abonoRel = o.precios.abonoAnual / Math.max(1, desdeUSD(p, e.pais, D.abonoAnualUSD, 'servicios'));
      o.contratos += redondeoAleatorio(az, instPosibles * limitar(D.aceptacionContrato * Math.pow(abonoRel, -1.3) * (e.modelo === 'contratos' ? 1.5 : 1), 0, 0.6));
    }
    s.instalaciones += instPosibles;
    s.urgencias += urgHechas;
    s.services += servHechos;
    s.mantenimientos += mantHechos;
    s.calefaccion += calefHechos;
    const montoServ = o.precios.service * servHechos + redondear(o.precios.service * (1 + o.precios.recargoUrgencia)) * urgHechas;
    const montoCalef = redondear(o.precios.manoDeObra * 0.8) * calefHechos;
    const montoVisitas = o.precios.visita * Math.max(0, pedidosInst - aceptados); // la visita se cobra si no compra
    const otros = montoServ + montoCalef + montoVisitas;
    if (otros > 0) {
      vender(p, e, otros, 'Services, urgencias y visitas', { comision: 0.02 });
      gastar(p, e, 'costoVentas', redondear(otros * 0.12), 'Repuestos y gas refrigerante', { iva: true });
      ingresoSemana += otros;
    }
    trabajosSemana += instPosibles + urgHechas + servHechos + mantHechos + calefHechos;
    // Si la espera es muy larga, algunos se cansan y llaman a otro.
    const diasPendientes = suc.agenda.instalaciones * D.dias.instalacion + suc.agenda.services * D.dias.service + suc.agenda.urgencias * D.dias.urgencia;
    const espera = cap > 0 ? (diasPendientes / cap) * 7 : suc.agenda.instalaciones + suc.agenda.services > 0 ? 30 : 0;
    o.esperaDias = espera;
    if (espera > 7) {
      const fraccion = limitar((espera - 7) / 40, 0, 0.5);
      const perdI = redondeoAleatorio(az, suc.agenda.instalaciones * fraccion);
      const perdS = redondeoAleatorio(az, (suc.agenda.services + suc.agenda.urgencias) * fraccion * 1.5);
      suc.agenda.instalaciones -= perdI;
      const ps = Math.min(suc.agenda.services, perdS);
      suc.agenda.services -= ps;
      suc.agenda.urgencias = Math.max(0, suc.agenda.urgencias - (perdS - ps));
      s.perdidos += perdI + perdS;
    }
  }
  actualizarConocimiento(e, alcanceTotal + (trabajosSemana * 6) / Math.max(1, totalHogares), 0.012);

  // Contratos de mantenimiento: se cobran por mes (débito automático) y algunos se dan de baja.
  if (o.contratos > 0) {
    const montoContratos = redondear((o.contratos * o.precios.abonoAnual) / 52);
    vender(p, e, montoContratos, 'Abonos de mantenimiento', { comision: 0.015 });
    o.mesActual.ingresoContratos += montoContratos;
    ingresoSemana += montoContratos;
    o.contratos -= redondeoAleatorio(az, (o.contratos * D.bajaContratosAnual * (o.resenas.promedio < 3.8 ? 1.8 : 1)) / 52);
  }

  // Reclamos de garantía: más si los técnicos son nuevos o no hay jefe técnico.
  const tasaReclamo = 0.06 * (1.6 - prod) * (1 - bonusJefe * 1.2);
  const reclamos = poisson(az, (s.instalaciones * Math.max(0.005, tasaReclamo)) * 1.5 + (o.garantiasActivas * 0.04) / 52);
  if (reclamos > 0) {
    gastar(p, e, 'costoVentas', desdeUSD(p, e.pais, 140, 'servicios') * reclamos, 'Reclamos de garantía (repuestos y horas)', { iva: true });
    s.reclamos = reclamos;
    o.mesActual.reclamos += reclamos;
  }
  o.garantiasActivas = Math.max(0, o.garantiasActivas - redondeoAleatorio(az, o.garantiasActivas / 104));

  // Reseñas: cada trabajo puede dejar una; dependen de la espera, la experiencia y los reclamos.
  const trabajos = s.instalaciones + s.services + s.urgencias + s.mantenimientos + s.calefaccion;
  if (trabajos > 0) {
    const nota = limitar(4.75 - Math.max(0, o.esperaDias - 3) * 0.06 - (1 - prod) * 1.0 - (reclamos / Math.max(1, s.instalaciones)) * 2 + bonusJefe, 1, 5);
    const nuevas = Math.max(1, Math.round(trabajos * 0.12));
    o.resenas.promedio = (o.resenas.promedio * Math.min(o.resenas.cantidad, 200) + nota * nuevas) / (Math.min(o.resenas.cantidad, 200) + nuevas);
    o.resenas.cantidad += nuevas;
  }

  // Costos fijos semanales: talleres, camionetas, combustible y viáticos.
  for (const suc of o.sucursales) {
    gastar(p, e, 'alquileres', redondear(suc.alquilerMensual * MESES_POR_SEMANA), `Alquiler del taller (${ciudad(e.pais, suc.ciudadId).nombre})`, { iva: true });
    if (suc.camionetasAlquiladas > 0) gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, D.alquilerCamionetaUSD, 'servicios') * suc.camionetasAlquiladas * MESES_POR_SEMANA), 'Alquiler de camionetas', { iva: true });
  }
  if (o.camionetasDeTecnicos) gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.viaticoCamionetaTecnicoUSD, 'servicios') * personas(area(e, 'tecnicos')) * MESES_POR_SEMANA), 'Viáticos por uso de camionetas de los técnicos');
  if (s.usoDias > 0) gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 22, 'servicios') * s.usoDias), 'Combustible y peajes', { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 350 + 180 * o.sucursales.length, 'servicios') * MESES_POR_SEMANA), 'Seguros, teléfonos y sistema de agenda', { iva: true });

  // Reposición automática de stock.
  const enCamino = o.stock.pedidos.reduce((a, x) => a + x.cantidad, 0);
  const faltan = o.stock.objetivo - o.stock.equipos - enCamino;
  if (faltan > 0 && e.mora.vencido === 0) pedirEquipos(p, e, o, faltan);

  s.ticketPromedio = s.instalaciones > 0 ? ticket : 0;
  o.mesActual.trabajos += trabajos;
  o.mesActual.ingresoTotal += ingresoSemana;
  if (o.alianza && o.alianza.restantes <= 0) {
    sucesos.push({ tipo: 'empresa', titulo: `Terminaste la obra de ${o.alianza.nombre}`, texto: 'Se completaron todas las instalaciones del acuerdo. Falta cobrar.', frena: false });
    o.alianza = null;
  }
  return sucesos;
}

function totalHogaresEmpresa(e: Empresa, o: EstadoHogar): number {
  let t = 0;
  for (const s of o.sucursales) {
    if (s.estado !== 'operando') continue;
    const c = ciudad(e.pais, s.ciudadId);
    t += (c.hogares * Math.min(s.zonas, c.zonas)) / c.zonas;
  }
  return t;
}

function pedirEquipos(p: EstadoPartida, e: Empresa, o: EstadoHogar, cantidad: number): Centavos {
  const descuento = cantidad >= 50 ? 0.06 : cantidad >= 20 ? 0.03 : 0;
  const costo = redondear(costoEquipoHoy(p, e) * (1 - descuento - (p.fundador.contactos.proveedores / 100) * 0.04));
  o.stock.pedidos.push({ cantidad, semanasRestantes: D.semanasPedidoEquipos, costoUnitario: costo });
  return costo;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const sucesos: Suceso[] = [];
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.mesActual = { presupuestos: 0, aceptados: 0, reclamos: 0, trabajos: 0, ingresoContratos: 0, ingresoTotal: 0 };
  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + p.mundo.paises[e.pais].inflacionAnual, 1 / 12);
    const pr = o.precios;
    pr.manoDeObra = redondear(pr.manoDeObra * inf);
    pr.visita = redondear(pr.visita * inf);
    pr.service = redondear(pr.service * inf);
    pr.abonoAnual = redondear(pr.abonoAnual * inf);
    pr.garantiaExtendida = redondear(pr.garantiaExtendida * inf);
    for (const s of o.sucursales) s.alquilerMensual = redondear(s.alquilerMensual * inf);
  }
  const ticket = ticketInstalacion(p, e, o).valor;
  const ref = ticketReferencia(p, e);
  for (const s of o.sucursales) {
    const m = mercadoDe(e, s);
    const hace = e.historial.length >= 12 ? e.historial[e.historial.length - 12].indicadores['participacion'] ?? 0 : 0;
    sucesos.push(
      ...mesCompetidores(p, m, {
        precioRelativo: ticket / Math.max(1, ref),
        calidad: 60,
        participacion: m.participacion,
        participacionHaceUnAnio: hace,
        ventasSemanaUSDReferencia: D.costoEquipoUSD * 2,
      }, az, D.nombresCompetidores, D.calidadCompetidores, 12, e.pais === 'US' ? 400_000 : 90_000),
    );
  }
  return sucesos;
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const suc = typeof a.sucursalId === 'string' ? o.sucursales.find((x) => x.id === a.sucursalId) : undefined;
  switch (a.tipo) {
    case 'precios': {
      const pr = o.precios;
      const pos = (k: string) => (Number.isFinite(num(k)) && num(k) >= 0 ? redondear(num(k)) : null);
      if (Number.isFinite(num('margenEquipo'))) pr.margenEquipo = limitar(num('margenEquipo'), 0, 1);
      if (Number.isFinite(num('recargoUrgencia'))) pr.recargoUrgencia = limitar(num('recargoUrgencia'), 0, 2);
      pr.manoDeObra = pos('manoDeObra') ?? pr.manoDeObra;
      pr.visita = pos('visita') ?? pr.visita;
      pr.service = pos('service') ?? pr.service;
      pr.abonoAnual = pos('abonoAnual') ?? pr.abonoAnual;
      pr.garantiaExtendida = pos('garantiaExtendida') ?? pr.garantiaExtendida;
      return { ok: true, mensaje: 'Precios actualizados.' };
    }
    case 'sucursal': {
      if (!suc) return { ok: false, mensaje: 'Sucursal desconocida.' };
      const c = ciudad(e.pais, suc.ciudadId);
      if (Number.isFinite(num('tecnicos'))) suc.tecnicosObjetivo = Math.round(limitar(num('tecnicos'), 0, 300));
      if (Number.isFinite(num('zonas'))) suc.zonas = Math.round(limitar(num('zonas'), 1, c.zonas));
      return { ok: true, mensaje: 'Sucursal actualizada.' };
    }
    case 'camioneta': {
      if (!suc) return { ok: false, mensaje: 'Sucursal desconocida.' };
      switch (a.operacion) {
        case 'comprar': {
          const costo = importadoUSD(p, e.pais, D.costoCamionetaUSD);
          if (e.libro.saldos.caja < costo * 1.2) return { ok: false, mensaje: `Una camioneta cuesta ${formatoMoneda(costo, moneda)} (más IVA). No alcanza la caja.` };
          comprarBien(p, e, `Camioneta (${c2(e, suc)})`, costo, 60);
          suc.camionetasPropias++;
          return { ok: true, mensaje: 'Compraste una camioneta.' };
        }
        case 'alquilar':
          suc.camionetasAlquiladas++;
          return { ok: true, mensaje: 'Alquilaste una camioneta (se paga por mes).' };
        case 'devolver':
          if (suc.camionetasAlquiladas <= 0) return { ok: false, mensaje: 'No tenés camionetas alquiladas en esta sucursal.' };
          suc.camionetasAlquiladas--;
          return { ok: true, mensaje: 'Devolviste una camioneta alquilada.' };
        case 'vender': {
          const b = e.bienes.find((x) => x.nombre === `Camioneta (${c2(e, suc)})`);
          if (!b || suc.camionetasPropias <= 0) return { ok: false, mensaje: 'No tenés camionetas propias en esta sucursal.' };
          const precio = venderBien(p, e, b.id, 0.85);
          suc.camionetasPropias--;
          return { ok: true, mensaje: `Vendiste una camioneta por ${formatoMoneda(precio, moneda)}.` };
        }
      }
      return { ok: false, mensaje: 'Operación desconocida.' };
    }
    case 'camionetasDeTecnicos':
      o.camionetasDeTecnicos = a.valor === true;
      return { ok: true, mensaje: o.camionetasDeTecnicos ? 'Los técnicos usan sus camionetas: se les paga un viático. Más barato, peor imagen y más riesgo.' : 'Los técnicos usan las camionetas de la empresa.' };
    case 'stockObjetivo': {
      const v = num('cantidad');
      if (!Number.isFinite(v) || v < 0) return { ok: false, mensaje: 'Cantidad inválida.' };
      o.stock.objetivo = Math.round(limitar(v, 0, 5000));
      return { ok: true, mensaje: 'Política de stock actualizada: se repone automáticamente.' };
    }
    case 'pedirEquipos': {
      const v = Math.round(num('cantidad'));
      if (!Number.isFinite(v) || v <= 0 || v > 5000) return { ok: false, mensaje: 'Cantidad inválida.' };
      if (e.mora.vencido > 0) return { ok: false, mensaje: 'El importador no te vende con pagos atrasados.' };
      const costo = pedirEquipos(p, e, o, v);
      return { ok: true, mensaje: `Pedido de ${v} equipos a ${formatoMoneda(costo, moneda)} cada uno. Llegan en ${D.semanasPedidoEquipos} semanas y se pagan a 5 semanas.` };
    }
    case 'calefaccion': {
      if (o.calefaccion.estado !== 'no') return { ok: false, mensaje: 'Ya está hecho o en curso.' };
      gastar(p, e, 'capacitacion', desdeUSD(p, e.pais, D.capacitacionCalefaccionUSD, 'servicios'), 'Capacitación en calefacción', { iva: true });
      o.calefaccion = { estado: 'capacitando', semanasRestantes: 6 };
      return { ok: true, mensaje: 'Tus técnicos se capacitan en calefacción (6 semanas).' };
    }
    case 'abrirSucursal': {
      const ciudadId = typeof a.ciudadId === 'string' ? a.ciudadId : '';
      if (!PAISES[e.pais].ciudades.some((x) => x.id === ciudadId)) return { ok: false, mensaje: 'Ciudad desconocida.' };
      if (o.sucursales.some((x) => x.ciudadId === ciudadId)) return { ok: false, mensaje: 'Ya tenés una sucursal en esa ciudad.' };
      const cd = ciudad(e.pais, ciudadId);
      const alquiler = redondear(desdeUSD(p, e.pais, D.alquilerTallerUSD * cd.alquilerRelativo, 'alquileres'));
      const costo = alquiler * 2 + desdeUSD(p, e.pais, 6_000, 'servicios');
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Abrir la sucursal cuesta unos ${formatoMoneda(costo, moneda)} (depósito, herramientas y habilitación). No alcanza la caja.` };
      const conMercado = nuevaSucursal(p, e, az, ciudadId, D.semanasHabilitacion + 2);
      conMercado.camionetasAlquiladas = 1;
      conMercado.tecnicosObjetivo = 2;
      o.sucursales.push(conMercado);
      mover(e.libro, p.semana, 'Depósito en garantía del taller', 'depositos', 'caja', Math.min(Math.max(0, e.libro.saldos.caja), conMercado.alquilerMensual * 2), 'inversion');
      comprarBien(p, e, `Herramientas (${ciudad(e.pais, ciudadId).nombre})`, desdeUSD(p, e.pais, 4_500, 'servicios'), 60);
      gastar(p, e, 'gastosGenerales', desdeUSD(p, e.pais, 1_500, 'servicios'), 'Habilitación de la sucursal', { iva: true });
      return { ok: true, mensaje: `Sucursal en ${ciudad(e.pais, ciudadId).nombre}: habilitación en ${conMercado.semanasHabilitacion} semanas. Se buscan 2 técnicos.` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

function c2(e: Empresa, s: Sucursal): string {
  return ciudad(e.pais, s.ciudadId).nombre;
}

// ---------------- Métricas ----------------

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const s = o.semana;
  const tecnicos = personas(area(e, 'tecnicos')) + (e.politicas.fundadorEnOperacion && p.fundador.conocimiento.hogar >= 50 ? 1 : 0);
  const trabajos = s.instalaciones + s.services + s.urgencias + s.mantenimientos + s.calefaccion;
  const porTecnicoDia = tecnicos > 0 ? trabajos / (tecnicos * 5) : 0;
  const ocupacion = s.capacidadDias > 0 ? s.usoDias / s.capacidadDias : 0;
  const ult = o.meses.slice(-3);
  const pres = ult.reduce((a, m) => a + m.presupuestos, 0) + o.mesActual.presupuestos;
  const acep = ult.reduce((a, m) => a + m.aceptados, 0) + o.mesActual.aceptados;
  const tasa = pres > 0 ? acep / pres : 0;
  const ult12 = o.meses.slice(-12);
  const ingContratos = ult12.reduce((a, m) => a + m.ingresoContratos, 0);
  const ingTotal = ult12.reduce((a, m) => a + m.ingresoTotal, 0);
  const fraccionContratos = ingTotal > 0 ? ingContratos / ingTotal : 0;
  const reclamos3 = ult.reduce((a, m) => a + m.reclamos, 0);
  const trabajos3 = ult.reduce((a, m) => a + m.trabajos, 0);
  const tk = ticketInstalacion(p, e, o);
  const capTec = capacidadArea(p, e, 'tecnicos', bonusCargo(e, 'jefeTecnico'));
  const totalObj = o.sucursales.reduce((a, x) => a + x.tecnicosObjetivo, 0);
  const capS = o.sucursales[0] ? capacidadSucursal(e, o, o.sucursales[0], totalObj, capTec.valor) : { dias: 0, pasos: [] };
  const semanasStock = s.instalaciones > 0 ? o.stock.equipos / s.instalaciones : o.stock.equipos > 0 ? 99 : 0;
  return [
    metrica('tecnicos', 'Técnicos activos', tecnicos, 'numero', [...capTec.pasos, ...capS.pasos], { termino: 'cuelloDeBotella' }),
    metrica('trabajosPorTecnico', 'Trabajos por técnico por día', porTecnicoDia, 'numero', [`${formatoNumero(trabajos)} trabajos esta semana ÷ (${formatoNumero(tecnicos)} técnicos × 5 días)`], { decimales: 2 }),
    metrica('ocupacion', 'Ocupación de la agenda', ocupacion, 'porcentaje', [`Técnico-días usados ${formatoNumero(s.usoDias, 1)} ÷ disponibles ${formatoNumero(s.capacidadDias, 1)}`, 'Cerca de 100%: estás perdiendo trabajos. Muy baja: te sobra gente (temporada baja).'], { tono: ocupacion > 0.97 ? 'alerta' : 'neutro', decimales: 0 }),
    metrica('ticket', 'Ticket promedio de instalación', tk.valor, 'dinero', tk.pasos, { moneda, termino: 'ticket' }),
    metrica('aceptacion', 'Presupuestos aceptados', tasa, 'porcentaje', [`Últimos 3 meses: ${formatoNumero(acep)} aceptados de ${formatoNumero(pres)} presupuestos`, 'Baja si tu precio está por encima de la competencia o si tus reseñas son malas.'], { tono: tasa < 0.3 && pres > 10 ? 'alerta' : 'neutro', decimales: 0 }),
    metrica('contratos', 'Ingresos por contratos', fraccionContratos, 'porcentaje', [`${formatoNumero(o.contratos)} contratos de mantenimiento activos`, `Últimos 12 meses: ${formatoMoneda(ingContratos, moneda)} de ${formatoMoneda(ingTotal, moneda)} de ingresos`, 'Más contratos = ingresos estables todo el año y una empresa que vale más.'], { decimales: 1 }),
    metrica('reclamos', 'Reclamos de garantía', trabajos3 > 0 ? reclamos3 / trabajos3 : 0, 'porcentaje', [`${formatoNumero(reclamos3)} reclamos sobre ${formatoNumero(trabajos3)} trabajos (3 meses)`, 'Suben con técnicos sin experiencia y bajan con un buen jefe técnico.'], { tono: trabajos3 > 0 && reclamos3 / trabajos3 > 0.05 ? 'alerta' : 'neutro', decimales: 1 }),
    metrica('resenas', 'Reseñas', o.resenas.promedio, 'estrellas', [`${formatoNumero(o.resenas.cantidad)} reseñas`, 'Bajan con esperas largas, técnicos nuevos y reclamos.'], { tono: o.resenas.promedio >= 4.4 ? 'bien' : o.resenas.promedio < 3.8 ? 'alerta' : 'neutro' }),
    metrica('espera', 'Tiempo de respuesta', o.esperaDias, 'dias', ['Días que tarda en atenderse un pedido nuevo con la agenda actual.', 'Con más de una semana de espera, los clientes empiezan a llamar a otro.'], { tono: o.esperaDias > 7 ? 'alerta' : 'neutro' }),
    metrica('stock', 'Stock de equipos', o.stock.equipos, 'numero', [
      `${formatoNumero(o.stock.equipos)} equipos (costo promedio ${formatoMoneda(o.stock.costoPromedio, moneda)})`,
      `Alcanzan para ~${formatoNumero(Math.min(99, semanasStock), 1)} semanas al ritmo actual`,
      `Reposición automática hasta ${formatoNumero(o.stock.objetivo)} equipos; en camino: ${formatoNumero(o.stock.pedidos.reduce((a, x) => a + x.cantidad, 0))}`,
      `Costo de un equipo hoy: ${formatoMoneda(costoEquipoHoy(p, e), moneda)} (se paga al dólar del día)`,
    ], { tono: s.sinStock > 0 ? 'alerta' : 'neutro' }),
    metrica('demanda', 'Pedidos de la semana', s.pedidos, 'numero', [
      `Pedidos recibidos: ${formatoNumero(s.pedidos)}; presupuestos: ${formatoNumero(s.presupuestos)}; aceptados: ${formatoNumero(s.aceptados)}`,
      `Trabajos perdidos por espera: ${formatoNumero(s.perdidos)}; instalaciones frenadas por falta de equipos: ${formatoNumero(s.sinStock)}`,
    ]),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const ebitda = ult.length > 0 ? redondear((er.ebitda * 12) / ult.length) : 0;
  const activos = Math.max(0, valorLibrosBienes(e) + e.libro.saldos.inventario + e.libro.saldos.caja - -e.libro.saldos.deudaBancaria);
  const pasos: string[] = [];
  const ingContratos = o.meses.slice(-12).reduce((a, m) => a + m.ingresoContratos, 0);
  const ingTotal = o.meses.slice(-12).reduce((a, m) => a + m.ingresoTotal, 0);
  const fc = ingTotal > 0 ? ingContratos / ingTotal : 0;
  let mult = 4 + Math.min(1.5, o.sucursales.length * 0.4) + fc * 12;
  pasos.push(`Múltiplo base del rubro: 4 veces el EBITDA anual.`);
  if (o.sucursales.length > 1) pasos.push(`+${formatoNumero(Math.min(1.5, o.sucursales.length * 0.4), 1)} por tener ${o.sucursales.length} sucursales`);
  if (fc > 0) pasos.push(`+${formatoNumero(fc * 12, 1)} porque el ${formatoPorcentaje(fc, 0)} de los ingresos viene de contratos`);
  mult = Math.min(10, mult) * p.mundo.paises[e.pais].humorInversor;
  if (e.pais === 'AR') mult *= 0.7;
  pasos.push(`× humor de los inversores${e.pais === 'AR' ? ' y riesgo país' : ''} → múltiplo ${formatoNumero(mult, 1)}`);
  pasos.push(`EBITDA de los últimos ${ult.length} meses, anualizado: ${formatoMoneda(ebitda, moneda)}`);
  const porGanancia = redondear(Math.max(0, ebitda) * mult);
  pasos.push(`Por ganancias: ${formatoMoneda(porGanancia, moneda)}`);
  pasos.push(`Piso por activos (caja, stock y bienes, menos deuda): ${formatoMoneda(activos, moneda)}`);
  const valor = Math.max(porGanancia, activos);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const f = fechaDe(p);
  const tec = personas(area(e, 'tecnicos')) + (e.politicas.fundadorEnOperacion && p.fundador.conocimiento.hogar >= 50 ? 1 : 0);
  const at = personas(area(e, 'atencion'));
  const adm = personas(area(e, 'administracion'));
  const s = o.semana;
  const ocup = s.capacidadDias > 0 ? s.usoDias / s.capacidadDias : 0;
  const verano = factorVerano(PAISES[e.pais].hemisferio, f.semanaDelAnio);
  const vans = o.sucursales.reduce((a, x) => a + camionetas(x), 0) + (o.camionetasDeTecnicos ? Math.ceil(tec / 2) : 0);
  const etapa = o.sucursales.length >= 4 ? 4 : o.sucursales.length >= 2 ? 3 : tec >= 8 ? 2 : tec >= 3 ? 1 : 0;
  const lugares = ['Un garaje con herramientas', 'Un taller chico', 'Un taller con varias cuadrillas', 'Talleres en varias ciudades', 'Una red de sucursales'];
  return {
    familia: 'hogar',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'tecnicos', cantidad: tec, ocupacion: ocup },
      { rol: 'atencion', cantidad: at, ocupacion: 0.7 },
      { rol: 'administracion', cantidad: adm + e.equipo.ejecutivos.length, ocupacion: 0.6 },
    ],
    vehiculos: vans,
    vehiculosAfuera: Math.round(vans * Math.min(1, ocup)),
    actividad: ocup,
    luces: ocup > 0.25 || verano > 0.45,
    temporada: verano > 0.7 ? 'alta' : verano < 0.3 ? 'baja' : 'normal',
    alerta: s.sinStock > 0 ? 'sinStock' : o.esperaDias > 10 ? 'agendaColapsada' : null,
    tablero: [
      { etiqueta: 'Agenda', valor: `${formatoNumero(o.sucursales.reduce((a, x) => a + x.agenda.instalaciones + x.agenda.services + x.agenda.urgencias, 0))} pendientes` },
      { etiqueta: 'Reseñas', valor: `${formatoNumero(o.resenas.promedio, 1)} ★` },
    ],
    extras: { sucursales: o.sucursales.length, stock: o.stock.equipos, verano },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  return {
    tecnicos: personas(area(e, 'tecnicos')),
    trabajos: m.trabajos,
    contratos: o.contratos,
    resenas: o.resenas.promedio,
    participacion: e.mercados[0]?.participacion ?? 0,
    sucursales: o.sucursales.length,
    ingresoUSD: aUSD(p, e.pais, m.ingresoTotal),
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const s = o.semana;
  const tec = s.capacidadDias > 0 ? s.usoDias / s.capacidadDias + (s.perdidos > 0 ? 0.15 : 0) : 0;
  const at = capacidadArea(p, e, 'atencion').valor;
  return { tecnicos: tec, atencion: at > 0 ? s.pedidos / (at * 120) : 0, administracion: 0.8 };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const f = fechaDe(p);
  const verano = factorVerano(PAISES[e.pais].hemisferio, f.semanaDelAnio);
  const tec = personas(area(e, 'tecnicos'));
  return {
    operando: o.sucursales.some((s) => s.estado === 'operando') ? 1 : 0,
    tecnicos: tec,
    contratos: o.contratos,
    verano,
    invierno: 1 - verano,
    stock: o.stock.equipos,
    alianza: o.alianza ? 1 : 0,
    porCobrarAlianza: aUSD(p, e.pais, e.tesoreria.aCobrar.filter((x) => x.origen === 'alianza').reduce((a, x) => a + x.monto, 0)),
    sinCapacitacion: area(e, 'tecnicos').capacitacion ? 0.5 : 1,
    camionetas: o.sucursales.reduce((a, x) => a + camionetas(x), 0),
    ocupacion: o.semana.capacidadDias > 0 ? o.semana.usoDias / o.semana.capacidadDias : 0,
    importa: 1,
    resenas: o.resenas.promedio,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  switch (efecto) {
    case 'perderContratos': {
      const q = redondeoAleatorio(az, o.contratos * valor);
      o.contratos -= q;
      return `Se perdieron ${formatoNumero(q)} contratos.`;
    }
    case 'stockDesvalorizado': {
      const perdida = redondear(e.libro.saldos.inventario * valor);
      if (perdida > 0) {
        mover(e.libro, p.semana, 'Equipos con gas refrigerante prohibido: pérdida de valor', 'otrosGastos', 'inventario', perdida);
        o.stock.costoPromedio = o.stock.equipos > 0 ? redondear(e.libro.saldos.inventario / o.stock.equipos) : 0;
      }
      return `Pérdida de ${formatoMoneda(perdida, moneda)} en el stock.`;
    }
    case 'perderCamioneta': {
      for (const s of o.sucursales) {
        if (s.camionetasPropias > 0) {
          const b = e.bienes.find((x) => x.nombre.startsWith('Camioneta'));
          if (b) venderBien(p, e, b.id, valor);
          s.camionetasPropias--;
          return 'Perdiste una camioneta.';
        }
        if (s.camionetasAlquiladas > 0) return 'La camioneta era alquilada: la reemplaza la empresa de alquiler, vos pagás la franquicia.';
      }
      return null;
    }
    case 'alianza': {
      o.alianza = { nombre: nombreEmpresaCliente(az).replace(/^(Grupo|Industrias|Compañía|Distribuidora|Logística|Laboratorios|Servicios|Corporación|Alimentos)/, 'Constructora'), restantes: Math.round(valor), descuento: 0.18, diasCobro: 75, semanasRestantes: 16 };
      return null;
    }
    case 'incobrableAlianza': {
      const pend = e.tesoreria.aCobrar.filter((x) => x.origen === 'alianza');
      const total = pend.reduce((a, x) => a + x.monto, 0);
      const perdida = redondear(total * valor);
      if (perdida > 0) {
        mover(e.libro, p.semana, 'Constructora que no paga: deuda incobrable', 'otrosGastos', 'cuentasPorCobrar', perdida);
        let resto = perdida;
        for (const x of pend) {
          const q = Math.min(x.monto, resto);
          x.monto -= q;
          resto -= q;
        }
        e.tesoreria.aCobrar = e.tesoreria.aCobrar.filter((x) => x.monto > 0);
      }
      return `Se perdieron ${formatoMoneda(perdida, moneda)}.`;
    }
    case 'resenas':
      o.resenas.promedio = limitar(o.resenas.promedio + valor, 1, 5);
      return null;
    case 'agendaExtra': {
      const s = o.sucursales.find((x) => x.estado === 'operando');
      if (s) s.agenda.instalaciones += Math.round(valor);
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

export const FAMILIA_HOGAR: ModuloFamilia = {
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
};

