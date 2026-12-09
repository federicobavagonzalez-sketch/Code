// Familia 3 · Gastronomía — rubro Restaurante.
// Margen fino por local: la mercadería se pudre, el personal se organiza por turnos y la
// ubicación y las reseñas mandan. Se crece de a un local.

import { PAISES } from '../../datos/paises';
import { RUBRO_RESTAURANTE } from '../../datos/rubros/restaurante';
import type { DatosNicho, DatosPlato, DatosUbicacion } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, ciudad, desdeUSD, fechaDe, limitar, monedaDe, nuevoId } from '../contexto';
import { poisson, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia, factorVerano } from '../mundo/economia';
import { area, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { efectoCanal } from '../empresa/marketing';
import { comprarBienEnCuotas, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { Empresa, EstadoGastronomia, EstadoPartida, Local, Mercado, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const D = RUBRO_RESTAURANTE;
const DESCUENTO_RECICLADO = 0.25;

function op(e: Empresa): EstadoGastronomia {
  if (e.operacion.tipo !== 'gastronomia') throw new Error('La empresa no es gastronómica');
  return e.operacion;
}

export function nicho(o: EstadoGastronomia): DatosNicho {
  return D.nichos.find((n) => n.id === o.nicho) ?? D.nichos[0];
}

export function ubicacion(id: string): DatosUbicacion {
  return D.ubicaciones.find((u) => u.id === id) ?? D.ubicaciones[0];
}

function mercadoDe(e: Empresa, l: Local): Mercado {
  const m = e.mercados.find((x) => x.id === l.mercadoId);
  if (!m) throw new Error('Mercado del local no encontrado');
  return m;
}

const FACTOR_PROVEEDOR = { economico: 0.86, estandar: 1, premium: 1.22 };
const CALIDAD_PROVEEDOR = { economico: -12, estandar: 0, premium: 12 };

function costoPlato(p: EstadoPartida, e: Empresa, o: EstadoGastronomia, d: DatosPlato): Centavos {
  const aj = D.ajusteSegmento[e.segmento];
  const central = o.cocinaCentral.estado === 'operando' ? 0.92 : 1;
  const bonusFin = bonusCargo(e, 'finanzas');
  return redondear(desdeUSD(p, e.pais, d.costoUSD * aj.costo, 'gastronomia') * o.indiceIngredientes * FACTOR_PROVEEDOR[o.proveedores] * central * (1 - bonusFin * 0.1) * (1 - p.fundador.contactos.proveedores / 2000));
}

function precioSugerido(p: EstadoPartida, e: Empresa, d: DatosPlato): Centavos {
  return redondear(desdeUSD(p, e.pais, d.precioUSD * D.ajusteSegmento[e.segmento].precio, 'gastronomia'));
}

export interface FilaCarta {
  id: string;
  nombre: string;
  categoria: DatosPlato['categoria'];
  activo: boolean;
  precio: Centavos;
  costo: Centavos;
  porcentajeCosto: number;
  margen: Centavos;
  /** Pedidos por cada 100 personas. */
  pedidosCada100: number;
  clase: 'estrella' | 'caballo' | 'rompecabezas' | 'perro' | 'inactivo';
}

export interface EconomiaCarta {
  ticket: Centavos;
  costo: Centavos;
  ticketReferencia: Centavos;
  filas: FilaCarta[];
  desperdicio: number;
  pasos: string[];
}

/** Calcula el ticket y el costo de comida por persona a partir de la carta (ingeniería de menú). */
export function economiaCarta(p: EstadoPartida, e: Empresa, o: EstadoGastronomia): EconomiaCarta {
  const n = nicho(o);
  const moneda = monedaDe(e.pais);
  const categorias: DatosPlato['categoria'][] = ['entrada', 'principal', 'postre', 'bebida', 'vino'];
  const filas: FilaCarta[] = [];
  let ticket = 0;
  let costo = 0;
  let ticketRef = 0;
  const activos = o.carta.filter((x) => x.activo).length;
  const desperdicio = limitar(0.04 + Math.max(0, activos - 8) * 0.006 - (o.cocinaCentral.estado === 'operando' ? 0.015 : 0) - bonusCargo(e, 'chef') * 0.05, 0.015, 0.15);
  for (const cat of categorias) {
    const platos = n.platos.filter((x) => x.categoria === cat);
    const enCarta = platos.map((d) => ({ d, c: o.carta.find((x) => x.id === d.id) })).filter((x) => x.c && x.c.activo);
    // Referencia: todos los platos a precio sugerido.
    const refPrecio = platos.reduce((s, d) => s + precioSugerido(p, e, d) * d.popularidad, 0) / Math.max(1e-9, platos.reduce((s, d) => s + d.popularidad, 0));
    ticketRef += D.consumo[cat] * refPrecio;
    if (enCarta.length === 0) {
      for (const d of platos) filas.push({ id: d.id, nombre: d.nombre, categoria: cat, activo: false, precio: o.carta.find((x) => x.id === d.id)?.precio ?? 0, costo: costoPlato(p, e, o, d), porcentajeCosto: 0, margen: 0, pedidosCada100: 0, clase: 'inactivo' });
      continue;
    }
    const pesos = enCarta.map(({ d, c }) => d.popularidad * Math.pow(Math.max(0.05, c!.precio / Math.max(1, precioSugerido(p, e, d))), -1.3));
    const totalPeso = pesos.reduce((s, x) => s + x, 0);
    let precioProm = 0;
    let costoProm = 0;
    enCarta.forEach(({ d, c }, i) => {
      const parte = pesos[i] / totalPeso;
      precioProm += parte * c!.precio;
      costoProm += parte * costoPlato(p, e, o, d);
    });
    // Si la categoría es cara, se pide menos (salvo el plato principal).
    const tasa = cat === 'principal' ? D.consumo[cat] : D.consumo[cat] * limitar(Math.pow(precioProm / Math.max(1, refPrecio), -0.6), 0.3, 1.5) * (e.segmento === 'premium' && cat === 'vino' ? 1.3 : 1);
    ticket += tasa * precioProm;
    costo += tasa * costoProm;
    enCarta.forEach(({ d, c }, i) => {
      const parte = pesos[i] / totalPeso;
      const cst = costoPlato(p, e, o, d);
      filas.push({ id: d.id, nombre: d.nombre, categoria: cat, activo: true, precio: c!.precio, costo: cst, porcentajeCosto: c!.precio > 0 ? cst / c!.precio : 0, margen: c!.precio - cst, pedidosCada100: tasa * parte * 100, clase: 'perro' });
    });
    for (const d of platos) if (!enCarta.some((x) => x.d.id === d.id)) filas.push({ id: d.id, nombre: d.nombre, categoria: cat, activo: false, precio: o.carta.find((x) => x.id === d.id)?.precio ?? 0, costo: costoPlato(p, e, o, d), porcentajeCosto: 0, margen: 0, pedidosCada100: 0, clase: 'inactivo' });
  }
  // Clasificación de ingeniería de menú: popularidad y margen contra el promedio de su categoría.
  for (const cat of categorias) {
    const act = filas.filter((f) => f.categoria === cat && f.activo);
    if (act.length === 0) continue;
    const popProm = act.reduce((s, f) => s + f.pedidosCada100, 0) / act.length;
    const margenProm = act.reduce((s, f) => s + f.margen, 0) / act.length;
    for (const f of act) {
      const popular = f.pedidosCada100 >= popProm * 0.7;
      const rentable = f.margen >= margenProm;
      f.clase = popular && rentable ? 'estrella' : popular ? 'caballo' : rentable ? 'rompecabezas' : 'perro';
    }
  }
  ticket += o.cubierto;
  costo *= 1 + desperdicio;
  const pasos = [
    `Ticket por persona: suma de lo que se pide de cada categoría × su precio promedio, más el cubierto (${formatoMoneda(o.cubierto, moneda)})`,
    `= ${formatoMoneda(redondear(ticket), moneda)} (referencia del segmento: ${formatoMoneda(redondear(ticketRef), moneda)})`,
    `Costo de comida por persona: ${formatoMoneda(redondear(costo), moneda)}, incluye ${formatoPorcentaje(desperdicio, 1)} de desperdicio (más platos en carta = más desperdicio)`,
    `Proveedores ${o.proveedores}; índice de precios de ingredientes ${formatoNumero(o.indiceIngredientes, 2)}`,
  ];
  return { ticket: redondear(ticket), costo: redondear(costo), ticketReferencia: redondear(ticketRef), filas, desperdicio, pasos };
}

function turnos(l: Local): number {
  return l.horario === 'cena' ? 1 : 2;
}

/** Personas necesarias (jornada completa) para los turnos de un local. */
function dotacionLocal(l: Local): { cocina: number; salon: number } {
  const jornadas = turnos(l) * l.dias;
  return { cocina: (l.cocinerosPorTurno * jornadas) / 5.5, salon: (l.mozosPorTurno * jornadas) / 5.5 };
}

/** Cuántos restaurantes parecidos hay cerca: más donde la gente sale más a comer y en zonas gastronómicas. */
function competidoresZona(e: Empresa, ub: DatosUbicacion): number {
  return Math.max(2, Math.round(6 * ub.competencia * (PAISES[e.pais].salidasRestaurantePorSemana / 0.45)));
}

function costoObra(p: EstadoPartida, e: Empresa, mesas: number, reciclado: boolean): Centavos {
  const aj = D.ajusteSegmento[e.segmento];
  return redondear(desdeUSD(p, e.pais, D.obraUSD * (mesas / 80) * aj.obra * (reciclado ? DESCUENTO_RECICLADO : 1), 'obras'));
}

function alquilerLocal(p: EstadoPartida, e: Empresa, ciudadId: string, ub: DatosUbicacion, mesas: number): Centavos {
  const c = ciudad(e.pais, ciudadId);
  return redondear(desdeUSD(p, e.pais, D.alquilerUSD * (mesas / 80) * ub.alquiler * c.alquilerRelativo * (e.segmento === 'premium' ? 1.25 : e.segmento === 'barato' ? 0.8 : 1), 'alquileres'));
}

function nuevoLocal(p: EstadoPartida, e: Empresa, az: EstadoAzar, ciudadId: string, ub: DatosUbicacion, mesas: number, reciclado: boolean, numero: number): Local {
  const c = ciudad(e.pais, ciudadId);
  const mercado = crearMercado(p, az, `Restaurantes de la zona (${c.nombre}, ${ub.nombre.toLowerCase()})`, D.nombresCompetidores, Math.min(10, competidoresZona(e, ub)), D.calidadCompetidores, mesas * 12, e.pais === 'US' ? 250_000 : 60_000, ciudadId);
  e.mercados.push(mercado);
  const obra = reciclado ? 6 : D.semanasObra;
  const habil = e.pais === 'AR' ? 6 : 4;
  return {
    id: nuevoId(p, 'l'),
    nombre: numero === 1 ? e.nombre : `${e.nombre} ${c.nombre}${numero > 2 ? ` ${numero}` : ''}`,
    ciudadId,
    ubicacion: ub.id,
    estado: 'enObra',
    semanasRestantes: obra + habil,
    semanaApertura: p.semana + obra + habil,
    mesas,
    alquilerMensual: alquilerLocal(p, e, ciudadId, ub, mesas),
    alquilerPorcentaje: ub.alquilerPorcentaje,
    horario: 'almuerzoYCena',
    dias: 7,
    // Arranca con lo mínimo: el encargado suma gente a medida que se llena.
    cocinerosPorTurno: 2,
    mozosPorTurno: 2,
    dotacionAuto: true,
    demandaTurno: 0,
    delivery: e.modelo === 'propioDelivery',
    menuDelDia: false,
    ambientacion: reciclado ? 72 : 90,
    resenas: { promedio: 4.0, cantidad: 0 },
    conocimiento: 0.02,
    obrasEnLaCalle: 0,
    clausura: 0,
    semanasParaRenovar: 104,
    mercadoId: mercado.id,
    semana: { cubiertos: 0, cubiertosAlmuerzo: 0, cubiertosCena: 0, delivery: 0, perdidos: 0, ventas: 0, costoComida: 0, capacidadCubiertos: 0, ocupacion: 0, ticket: 0 },
    mes: { ventas: 0, costoComida: 0, personal: 0, alquiler: 0, otros: 0, cubiertos: 0 },
    ebitdaMeses: [],
  };
}

function pagarObra(p: EstadoPartida, e: Empresa, l: Local, reciclado: boolean): void {
  const costo = costoObra(p, e, l.mesas, reciclado);
  comprarBienEnCuotas(p, e, `Obra y equipamiento (${l.nombre})`, costo, 96, 0.4, 3, 4);
  mover(e.libro, p.semana, 'Depósito del alquiler del local', 'depositos', 'caja', Math.min(Math.max(0, e.libro.saldos.caja), l.alquilerMensual * (e.pais === 'AR' ? 3 : 2)), 'inversion');
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoGastronomia {
  const n = D.nichos.find((x) => x.id === opc.nicho) ?? D.nichos[0];
  const ub = ubicacion(opc.ubicacion ?? 'barrio');
  const mesas = opc.mesas != null && Number.isFinite(opc.mesas) ? Math.round(limitar(opc.mesas, 24, 160)) : Math.round(56 * D.ajusteSegmento[e.segmento].mesas);
  const local = nuevoLocal(p, e, az, opc.ciudadId, ub, mesas, true, 1);
  const carta = n.platos.map((d) => ({ id: d.id, precio: precioSugerido(p, e, d), activo: true }));
  return {
    tipo: 'gastronomia',
    nicho: n.id,
    locales: [local],
    carta,
    precioMenuDelDia: redondear(desdeUSD(p, e.pais, 18 * D.ajusteSegmento[e.segmento].precio, 'gastronomia')),
    cubierto: e.pais === 'AR' ? redondear(desdeUSD(p, e.pais, 2.5 * D.ajusteSegmento[e.segmento].precio, 'gastronomia')) : 0,
    proveedores: 'estandar',
    plazoProveedores: 15,
    cocinaCentral: { estado: 'no', semanasRestantes: 0 },
    indiceIngredientes: 1,
    apps: { comision: D.comisionApps },
    semana: { cubiertos: 0, delivery: 0, ventas: 0, costoComida: 0, perdidos: 0 },
    mesActual: { cubiertos: 0, ventasComida: 0, costoComida: 0, personal: 0 },
    meses: [],
  };
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const o = op(e);
  pagarObra(p, e, o.locales[0], true);
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const f = fechaDe(p);
  const ep = p.mundo.paises[e.pais];
  const dp = PAISES[e.pais];
  o.semana = { cubiertos: 0, delivery: 0, ventas: 0, costoComida: 0, perdidos: 0 };

  // Obras, habilitaciones y cocina central.
  for (const l of o.locales) {
    if (l.estado === 'abierto') continue;
    l.semanasRestantes--;
    const habil = e.pais === 'AR' ? 6 : 4;
    if (l.estado === 'enObra' && l.semanasRestantes <= habil) l.estado = 'habilitando';
    if (l.semanasRestantes <= 0) {
      l.estado = 'abierto';
      l.semanaApertura = p.semana;
      // La inauguración y la curiosidad de los vecinos.
      l.conocimiento = Math.max(l.conocimiento, 0.06);
      sucesos.push({ tipo: 'empresa', titulo: `¡Abrió ${l.nombre}!`, texto: 'Las primeras semanas el local es desconocido: hay que llenarlo. Las reseñas y el boca en boca tardan unos meses.', frena: true });
    }
  }
  if (o.cocinaCentral.estado === 'enObra' && --o.cocinaCentral.semanasRestantes <= 0) {
    o.cocinaCentral.estado = 'operando';
    sucesos.push({ tipo: 'empresa', titulo: 'Funciona la cocina central', texto: 'Comprás en volumen y preparás todo en un lugar: baja el costo de la comida y el desperdicio.', frena: false });
  }

  // Dotación necesaria (locales abiertos o por abrir en 2 semanas).
  let necCocina = 0;
  let necSalon = 0;
  for (const l of o.locales) {
    if (l.estado === 'abierto' || l.semanasRestantes <= 4) {
      const d = dotacionLocal(l);
      necCocina += d.cocina;
      necSalon += d.salon;
    }
  }
  const fundCocina = e.politicas.fundadorEnOperacion && p.fundador.conocimiento.gastronomia >= 50 ? 1 : 0;
  area(e, 'cocina').objetivo = Math.max(0, Math.ceil(necCocina - fundCocina));
  area(e, 'salon').objetivo = Math.max(0, Math.ceil(necSalon - (e.politicas.fundadorEnOperacion && !fundCocina ? 1 : 0)));
  const capCocina = capacidadArea(p, e, 'cocina', bonusCargo(e, 'chef')).valor;
  const capSalon = capacidadArea(p, e, 'salon', bonusCargo(e, 'operaciones')).valor;
  const cobCocina = necCocina > 0 ? limitar(capCocina / necCocina, 0, 1.3) : 1;
  const cobSalon = necSalon > 0 ? limitar(capSalon / necSalon, 0, 1.3) : 1;

  const econ = economiaCarta(p, e, o);
  const ticket = econ.ticket;
  const precioRel = ticket / Math.max(1, econ.ticketReferencia);
  const elasticidad = D.elasticidad[e.segmento];
  const comida = limitar(54 + CALIDAD_PROVEEDOR[o.proveedores] + bonusCargo(e, 'chef') * 40 + (fundCocina ? (p.fundador.conocimiento.gastronomia - 50) / 4 : 0) - Math.max(0, 1 - cobCocina) * 30 + (o.cocinaCentral.estado === 'operando' ? 3 : 0), 5, 98);
  const servicioBase = limitar(58 + bonusCargo(e, 'operaciones') * 35 - Math.max(0, 1 - cobSalon) * 40 + (area(e, 'salon').moral - 60) / 4, 5, 98);
  const verano = factorVerano(dp.hemisferio, f.semanaDelAnio);
  // Estacionalidad suave: fiestas de fin de año altas; vacaciones de verano más bajas en la ciudad.
  const fiestas = f.mes === 11 ? 1.15 : 1;
  const vacaciones = 1 - 0.1 * Math.max(0, verano - 0.6) / 0.4;
  const presupuestoPorLocal = 1 / Math.max(1, o.locales.filter((l) => l.estado === 'abierto').length);

  for (const l of o.locales) {
    if (l.estado !== 'abierto') {
      l.semana = { cubiertos: 0, cubiertosAlmuerzo: 0, cubiertosCena: 0, delivery: 0, perdidos: 0, ventas: 0, costoComida: 0, capacidadCubiertos: 0, ocupacion: 0, ticket: 0 };
      continue;
    }
    const c = ciudad(e.pais, l.ciudadId);
    const ub = ubicacion(l.ubicacion);
    const m = mercadoDe(e, l);
    const cl = p.mundo.clima[l.ciudadId];
    const poblacion = D.poblacionZona * ub.trafico * c.ingresoRelativo;
    const salidas = dp.salidasRestaurantePorSemana * efectoEconomia(ep, D.sensibilidad.economia);
    const potencial = poblacion * salidas * D.pesoSegmento[e.segmento] * D.fraccionNicho * fiestas * vacaciones;

    // Marketing (el presupuesto se reparte entre locales) y boca en boca.
    let alcance = 0;
    let visReservas = 0;
    for (const canal of D.canales) {
      const ef = efectoCanal(p, e, canal, canal.id === 'reservas' ? potencial : poblacion / 4, 1);
      const contactos = ef.contactos * presupuestoPorLocal;
      if (canal.id === 'reservas') visReservas = contactos / Math.max(1, potencial);
      else alcance += (contactos / Math.max(1, poblacion / 4)) * canal.construyeMarca * 0.03;
    }
    const satisfaccion = (l.resenas.promedio - 3) / 2;
    alcance += ((l.semana.cubiertos * 3 * Math.max(0, satisfaccion)) / Math.max(1, poblacion)) * 1.2;
    // Vidriera: la gente que pasa por la puerta se entera de que existís.
    alcance += 0.006 * ub.trafico;
    l.conocimiento = limitar(l.conocimiento * (1 - 0.012) + (1 - l.conocimiento) * limitar(alcance, 0, 0.4), 0.01, 0.95);
    const visResenas = Math.min(0.45, l.resenas.cantidad / 500) * limitar((l.resenas.promedio - 2.5) / 2.5, 0, 1);
    const visibilidad = 1 - (1 - l.conocimiento) * (1 - visResenas) * (1 - limitar(visReservas, 0, 0.5));

    const servicio = servicioBase;
    const calidad = 0.5 * comida + 0.25 * servicio + 0.25 * l.ambientacion;
    // Si la semana pasada no había lugar, parte de la gente ni lo intenta (sabe que hay que esperar).
    const esperaPrevia = l.semana.perdidos / Math.max(1, l.semana.cubiertos + l.semana.perdidos);
    const atrUs = atractivo({ calidad, precioRelativo: precioRel, conocimiento: visibilidad, resenas: l.resenas.promedio }, elasticidad) * Math.exp(-1.5 * esperaPrevia);
    const comps = competidoresActivos(m);
    let atrComp = 0;
    for (const k of comps) atrComp += atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: k.conocimiento, resenas: 4.1 }, elasticidad);
    // "Otras opciones": comer en casa u otros lugares que no compiten directo.
    const atrNo = 0.45 * competidoresZona(e, ub);
    const parte = atrUs / (atrUs + atrComp + atrNo);
    m.participacion = parte;
    for (const k of comps) {
      const a = atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: k.conocimiento, resenas: 4.1 }, elasticidad);
      k.participacion = a / (atrUs + atrComp + atrNo);
      k.ventasSemana = potencial * k.participacion;
    }
    const abiertoFactor = (l.dias === 7 ? 1 : 0.9) * (l.obrasEnLaCalle > 0 ? 0.6 : 1) * (l.clausura > 0 ? 0 : 1);
    const olaMediodia = cl.olaDeCalor > 0 ? 0.85 : 1;
    let demAlm = l.horario === 'almuerzoYCena' ? potencial * 0.38 * ub.almuerzo * parte * abiertoFactor * olaMediodia * (l.menuDelDia ? 1.35 : 1) : 0;
    let demCena = potencial * 0.62 * ub.cena * parte * abiertoFactor;
    demAlm = poisson(az, demAlm);
    demCena = poisson(az, demCena);
    // Capacidad: mesas × rotación × días, limitada por la gente en cocina y salón.
    const capMesasAlm = l.mesas * D.rotacion.almuerzo * l.dias;
    const capMesasCena = l.mesas * D.rotacion.cena * l.dias;
    const capCocinaServ = l.cocinerosPorTurno * D.cubiertosPorCocinero * Math.min(1, cobCocina) * l.dias;
    const capSalonServ = l.mozosPorTurno * D.cubiertosPorMozo * Math.min(1, cobSalon) * l.dias;
    const capAlm = l.horario === 'almuerzoYCena' ? Math.min(capMesasAlm, capCocinaServ, capSalonServ) : 0;
    const capCena = Math.min(capMesasCena, capCocinaServ, capSalonServ);
    const cubAlm = Math.min(demAlm, Math.floor(capAlm));
    const cubCena = Math.min(demCena, Math.floor(capCena));
    const perdidos = demAlm - cubAlm + demCena - cubCena;
    // Delivery: usa la cocina que sobra.
    let pedidos = 0;
    if (l.delivery && l.clausura <= 0) {
      const demDel = poisson(az, poblacion * D.deliveryPorPersonaSemana * D.pesoSegmento[e.segmento] * parte * 1.6 * (cl.olaDeCalor > 0 ? 1.2 : 1));
      const sobraCocina = Math.max(0, capCocinaServ * turnos(l) - cubAlm - cubCena);
      pedidos = Math.min(demDel, Math.floor(sobraCocina));
    }
    const cubiertos = cubAlm + cubCena;
    // Ventas.
    const menuDia = l.menuDelDia ? Math.round(cubAlm * 0.6) : 0;
    const ventasSalon = (cubiertos - menuDia) * ticket + menuDia * o.precioMenuDelDia;
    const ticketDelivery = redondear((ticket - o.cubierto) * 0.75 * 1.15);
    const ventasDelivery = pedidos * ticketDelivery;
    if (ventasSalon > 0) vender(p, e, ventasSalon, `Ventas del salón (${l.nombre})`, { comision: 0.025 });
    if (ventasDelivery > 0) vender(p, e, ventasDelivery, `Pedidos por apps (${l.nombre})`, { comision: o.apps.comision, plazoSemanas: 2, origen: 'apps' });
    // Costo de comida (se compra a proveedores con plazo).
    const costoMenuDia = redondear(o.precioMenuDelDia * 0.32 * o.indiceIngredientes);
    const costoComida = (cubiertos - menuDia) * econ.costo + menuDia * costoMenuDia + redondear(pedidos * econ.costo * 0.8 * 1.05);
    if (costoComida > 0) gastar(p, e, 'costoVentas', costoComida, `Mercadería (${l.nombre})`, { iva: true, plazoSemanas: Math.round(o.plazoProveedores / 7) });
    // Alquiler, servicios y mantenimiento.
    const alquiler = redondear(l.alquilerMensual * MESES_POR_SEMANA + (ventasSalon + ventasDelivery) * l.alquilerPorcentaje);
    gastar(p, e, 'alquileres', alquiler, `Alquiler (${l.nombre})`, { iva: true });
    const servicios = redondear(desdeUSD(p, e.pais, D.serviciosMensualesUSD * (l.mesas / 80), 'gastronomia') * MESES_POR_SEMANA * (l.horario === 'cena' ? 0.8 : 1));
    gastar(p, e, 'gastosGenerales', servicios, `Luz, gas, limpieza y mantenimiento (${l.nombre})`, { iva: true });
    // Descartables, vajilla que se rompe, lavandería, seguros y arreglos: crecen con lo que vendés.
    const varios = redondear((ventasSalon + ventasDelivery) * 0.045);
    gastar(p, e, 'gastosGenerales', varios, `Insumos, reposición y seguros (${l.nombre})`, { iva: true, plazoSemanas: 2 });

    // Reseñas.
    if (cubiertos > 0) {
      const espera = perdidos / Math.max(1, cubiertos + perdidos);
      const nota = limitar(2 + (calidad / 100) * 3 - espera * 0.8 - Math.max(0, precioRel - 1.25) * 0.8 + (precioRel < 0.85 ? 0.15 : 0), 1, 5);
      const nuevas = Math.max(1, Math.round(cubiertos * 0.015));
      const peso = Math.min(l.resenas.cantidad, 300);
      l.resenas.promedio = (l.resenas.promedio * peso + nota * nuevas) / (peso + nuevas);
      l.resenas.cantidad += nuevas;
    }
    l.ambientacion = Math.max(20, l.ambientacion - 0.15);
    if (l.obrasEnLaCalle > 0) l.obrasEnLaCalle--;
    if (l.clausura > 0) l.clausura--;
    if (l.semanasParaRenovar > 0) l.semanasParaRenovar--;

    // El encargado ajusta la dotación por turno según la demanda (de a una persona por semana).
    const demandaCena = (cubCena + perdidos * 0.62) / l.dias;
    const demandaAlm = (cubAlm + perdidos * 0.38) / l.dias;
    l.demandaTurno = l.demandaTurno * 0.75 + Math.max(demandaCena, demandaAlm) * 0.25;
    if (l.dotacionAuto) {
      const maxMesas = l.mesas * D.rotacion.cena;
      const ajustar = (actual: number, productividad: number) => {
        const deseado = Math.round(limitar(Math.ceil((Math.min(l.demandaTurno, maxMesas) * 1.1) / productividad), 2, Math.ceil(maxMesas / productividad)));
        if (deseado > actual) return actual + 1;
        if (deseado < actual - 1) return actual - 1;
        return actual;
      };
      l.cocinerosPorTurno = ajustar(l.cocinerosPorTurno, D.cubiertosPorCocinero);
      l.mozosPorTurno = ajustar(l.mozosPorTurno, D.cubiertosPorMozo);
    }

    const capTotal = capAlm + capCena;
    l.semana = {
      cubiertos,
      cubiertosAlmuerzo: cubAlm,
      cubiertosCena: cubCena,
      delivery: pedidos,
      perdidos,
      ventas: ventasSalon + ventasDelivery,
      costoComida,
      capacidadCubiertos: capTotal,
      ocupacion: capTotal > 0 ? cubiertos / capTotal : 0,
      ticket,
    };
    l.mes.ventas += ventasSalon + ventasDelivery;
    l.mes.costoComida += costoComida;
    l.mes.alquiler += alquiler;
    l.mes.otros += servicios + varios + redondear(ventasDelivery * o.apps.comision);
    l.mes.cubiertos += cubiertos;
    o.semana.cubiertos += cubiertos;
    o.semana.delivery += pedidos;
    o.semana.ventas += ventasSalon + ventasDelivery;
    o.semana.costoComida += costoComida;
    o.semana.perdidos += perdidos;
  }
  if (o.cocinaCentral.estado === 'operando') {
    gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, D.serviciosMensualesUSD * 0.9, 'gastronomia') * MESES_POR_SEMANA), 'Cocina central: alquiler y servicios', { iva: true });
  }
  o.mesActual.cubiertos += o.semana.cubiertos;
  o.mesActual.ventasComida += o.semana.ventas;
  o.mesActual.costoComida += o.semana.costoComida;
  return sucesos;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const sucesos: Suceso[] = [];
  const ep = p.mundo.paises[e.pais];
  // Personal del mes (para el costo de personal %): lo que se devengó en sueldos y cargas.
  const mov = e.libro.mes.movimientos;
  const personal = (mov.sueldos ?? 0) + (mov.cargasSociales ?? 0);
  o.mesActual.personal = personal;
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.mesActual = { cubiertos: 0, ventasComida: 0, costoComida: 0, personal: 0 };
  // EBITDA por local: ventas − comida − su parte del personal − alquiler − otros.
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const totalCub = abiertos.reduce((s, l) => s + l.mes.cubiertos, 0);
  for (const l of abiertos) {
    const parte = totalCub > 0 ? l.mes.cubiertos / totalCub : 1 / abiertos.length;
    l.mes.personal = redondear(personal * parte);
    const ebitda = l.mes.ventas - l.mes.costoComida - l.mes.personal - l.mes.alquiler - l.mes.otros;
    l.ebitdaMeses.push(ebitda);
    if (l.ebitdaMeses.length > 12) l.ebitdaMeses.shift();
    l.mes = { ventas: 0, costoComida: 0, personal: 0, alquiler: 0, otros: 0, cubiertos: 0 };
  }
  // Ingredientes: siguen a la inflación del país y al precio relativo de los alimentos.
  o.indiceIngredientes = limitar(ep.indiceAlimentos * (0.97 + 0.03 * ep.ciclo) * (o.indiceIngredientes > 0 ? 1 : 1), 0.6, 2) * (o.indiceIngredientes / Math.max(0.6, o.indiceIngredientes));
  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + ep.inflacionAnual, 1 / 12);
    for (const c of o.carta) c.precio = redondear(c.precio * inf);
    o.precioMenuDelDia = redondear(o.precioMenuDelDia * inf);
    o.cubierto = redondear(o.cubierto * inf);
  }
  // Alquileres: se ajustan al renovar el contrato (o cada año por inflación en países con inflación alta).
  for (const l of o.locales) {
    if (e.pais === 'AR' && fechaDe(p).mes % 4 === 3) l.alquilerMensual = redondear(l.alquilerMensual * Math.pow(1 + ep.inflacionAnual, 1 / 3));
    else if (e.pais === 'US' && fechaDe(p).mes === 11) l.alquilerMensual = redondear(l.alquilerMensual * (1 + ep.inflacionAnual));
  }
  // Competidores de cada local.
  const econ = economiaCarta(p, e, o);
  for (const l of o.locales) {
    const m = mercadoDe(e, l);
    sucesos.push(
      ...mesCompetidores(p, m, {
        precioRelativo: econ.ticket / Math.max(1, econ.ticketReferencia),
        calidad: 60,
        participacion: m.participacion,
        participacionHaceUnAnio: m.participacion,
        ventasSemanaUSDReferencia: D.nichos[0].platos[3].precioUSD * 1.6,
      }, az, D.nombresCompetidores, D.calidadCompetidores, l.mesas * 12, e.pais === 'US' ? 250_000 : 60_000),
    );
  }
  return sucesos;
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const local = typeof a.localId === 'string' ? o.locales.find((x) => x.id === a.localId) : undefined;
  switch (a.tipo) {
    case 'plato': {
      const c = o.carta.find((x) => x.id === a.platoId);
      if (!c) return { ok: false, mensaje: 'Plato desconocido.' };
      if (Number.isFinite(num('precio')) && num('precio') > 0) c.precio = redondear(num('precio'));
      if (typeof a.activo === 'boolean') {
        const d = nicho(o).platos.find((x) => x.id === c.id)!;
        const otrosPrincipales = o.carta.filter((x) => x.activo && x.id !== c.id && nicho(o).platos.find((y) => y.id === x.id)?.categoria === 'principal').length;
        if (!a.activo && d.categoria === 'principal' && otrosPrincipales === 0) return { ok: false, mensaje: 'Tiene que quedar al menos un plato principal.' };
        c.activo = a.activo;
      }
      return { ok: true, mensaje: 'Carta actualizada.' };
    }
    case 'carta': {
      // Ajuste general de precios (por ejemplo, +5% a toda la carta).
      const f = num('factor');
      if (!Number.isFinite(f) || f <= 0.3 || f > 3) return { ok: false, mensaje: 'Factor inválido.' };
      for (const c of o.carta) c.precio = redondear(c.precio * f);
      return { ok: true, mensaje: `Precios de la carta × ${formatoNumero(f, 2)}.` };
    }
    case 'menuDelDia': {
      if (Number.isFinite(num('precio')) && num('precio') > 0) o.precioMenuDelDia = redondear(num('precio'));
      return { ok: true, mensaje: 'Precio del menú del día actualizado.' };
    }
    case 'cubierto': {
      const v = num('monto');
      if (!Number.isFinite(v) || v < 0) return { ok: false, mensaje: 'Monto inválido.' };
      o.cubierto = redondear(v);
      return { ok: true, mensaje: 'Cubierto actualizado.' };
    }
    case 'proveedores': {
      if (a.nivel === 'economico' || a.nivel === 'estandar' || a.nivel === 'premium') o.proveedores = a.nivel;
      if (a.plazo === 7 || a.plazo === 15 || a.plazo === 30) {
        // Pagar a más días tiene su costo: el proveedor cobra un poco más.
        o.plazoProveedores = a.plazo;
      }
      return { ok: true, mensaje: 'Proveedores actualizados.' };
    }
    case 'local': {
      if (!local) return { ok: false, mensaje: 'Local desconocido.' };
      if (a.horario === 'cena' || a.horario === 'almuerzoYCena') local.horario = a.horario;
      if (a.dias === 6 || a.dias === 7) local.dias = a.dias;
      if (Number.isFinite(num('cocineros'))) local.cocinerosPorTurno = Math.round(limitar(num('cocineros'), 1, 30));
      if (Number.isFinite(num('mozos'))) local.mozosPorTurno = Math.round(limitar(num('mozos'), 1, 40));
      if (typeof a.delivery === 'boolean') local.delivery = a.delivery;
      if (typeof a.dotacionAuto === 'boolean') local.dotacionAuto = a.dotacionAuto;
      if (Number.isFinite(num('cocineros')) || Number.isFinite(num('mozos'))) local.dotacionAuto = a.dotacionAuto === true;
      if (typeof a.menuDelDia === 'boolean') local.menuDelDia = a.menuDelDia;
      return { ok: true, mensaje: 'Local actualizado.' };
    }
    case 'remodelar': {
      if (!local || local.estado !== 'abierto') return { ok: false, mensaje: 'Solo se puede remodelar un local abierto.' };
      const costo = redondear(desdeUSD(p, e.pais, D.remodelacionUSD * (local.mesas / 80) * D.ajusteSegmento[e.segmento].obra, 'obras'));
      if (e.libro.saldos.caja < costo * 0.5) return { ok: false, mensaje: `La remodelación cuesta ${formatoMoneda(costo, moneda)}. Necesitás al menos la mitad en caja.` };
      comprarBienEnCuotas(p, e, `Remodelación (${local.nombre})`, costo, 60, 0.5, 2, 4);
      local.ambientacion = 92;
      local.clausura = 2;
      return { ok: true, mensaje: 'Remodelación en marcha: el local cierra 2 semanas.' };
    }
    case 'abrirLocal': {
      const ciudadId = typeof a.ciudadId === 'string' ? a.ciudadId : '';
      if (!PAISES[e.pais].ciudades.some((x) => x.id === ciudadId)) return { ok: false, mensaje: 'Ciudad desconocida.' };
      const ub = ubicacion(typeof a.ubicacion === 'string' ? a.ubicacion : 'barrio');
      const mesas = Math.round(limitar(Number.isFinite(num('mesas')) ? num('mesas') : 60, 24, 160));
      const reciclado = a.reciclado !== false;
      const costo = costoObra(p, e, mesas, reciclado);
      const alquiler = alquilerLocal(p, e, ciudadId, ub, mesas);
      const necesario = redondear(costo * 1.21 * 0.4 + alquiler * 3);
      if (e.libro.saldos.caja < necesario) return { ok: false, mensaje: `Para arrancar la obra necesitás ${formatoMoneda(necesario, moneda)} en caja (40% de la obra + depósito). Obra total: ${formatoMoneda(costo, moneda)}.` };
      const l = nuevoLocal(p, e, az, ciudadId, ub, mesas, reciclado, o.locales.length + 1);
      o.locales.push(l);
      pagarObra(p, e, l, reciclado);
      return { ok: true, mensaje: `Empieza la obra de ${l.nombre}: abre en unas ${l.semanasRestantes} semanas.` };
    }
    case 'cocinaCentral': {
      if (o.cocinaCentral.estado !== 'no') return { ok: false, mensaje: 'Ya tenés cocina central o está en obra.' };
      if (o.locales.length < 2) return { ok: false, mensaje: 'La cocina central tiene sentido desde el segundo local.' };
      const costo = redondear(desdeUSD(p, e.pais, D.cocinaCentralUSD, 'obras'));
      if (e.libro.saldos.caja < costo * 0.5) return { ok: false, mensaje: `La cocina central cuesta ${formatoMoneda(costo, moneda)}. Necesitás al menos la mitad en caja.` };
      comprarBienEnCuotas(p, e, 'Cocina central', costo, 96, 0.5, 2, 6);
      o.cocinaCentral = { estado: 'enObra', semanasRestantes: 12 };
      return { ok: true, mensaje: 'Empieza la obra de la cocina central (12 semanas).' };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const econ = economiaCarta(p, e, o);
  const ult = o.meses.slice(-3);
  const ventas = ult.reduce((s, m) => s + m.ventasComida, 0);
  const comida = ult.reduce((s, m) => s + m.costoComida, 0);
  const personal = ult.reduce((s, m) => s + m.personal, 0);
  const pComida = ventas > 0 ? comida / ventas : econ.ticket > 0 ? econ.costo / econ.ticket : 0;
  const pPersonal = ventas > 0 ? personal / ventas : 0;
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const cubDia = abiertos.reduce((s, l) => s + l.semana.cubiertos, 0) / 7;
  const mesas = abiertos.reduce((s, l) => s + l.mesas, 0);
  const diasAbiertos = abiertos.reduce((s, l) => s + l.dias, 0) / Math.max(1, abiertos.length);
  const rotacion = mesas > 0 ? abiertos.reduce((s, l) => s + l.semana.cubiertos, 0) / (mesas * diasAbiertos) : 0;
  const resena = abiertos.length > 0 ? abiertos.reduce((s, l) => s + l.resenas.promedio, 0) / abiertos.length : 0;
  const ebitdaLocal = abiertos.length > 0 ? abiertos.reduce((s, l) => s + (l.ebitdaMeses.length > 0 ? (l.ebitdaMeses.reduce((a, x) => a + x, 0) / l.ebitdaMeses.length) * 12 : 0), 0) / abiertos.length : 0;
  const ocup = abiertos.length > 0 ? abiertos.reduce((s, l) => s + l.semana.ocupacion, 0) / abiertos.length : 0;
  return [
    metrica('costoComida', 'Costo de la comida', pComida, 'porcentaje', [
      ventas > 0 ? `Últimos 3 meses: mercadería ${formatoMoneda(comida, moneda)} ÷ ventas ${formatoMoneda(ventas, moneda)}` : 'Sin ventas todavía: se muestra lo que da la carta actual.',
      ...econ.pasos,
      'Lo sano en un restaurante: 28% a 35%.',
    ], { termino: 'costoComida', tono: pComida > 0.38 ? 'alerta' : pComida < 0.33 ? 'bien' : 'neutro', decimales: 1 }),
    metrica('costoPersonal', 'Costo de personal', pPersonal, 'porcentaje', [`Sueldos y cargas de los últimos 3 meses ÷ ventas`, 'Lo sano: 25% a 35%. Si da mucho más, sobra gente para lo que vendés (o vendés poco).'], { tono: pPersonal > 0.4 ? 'alerta' : 'neutro', decimales: 1 }),
    metrica('costoPrimo', 'Costo primo (comida + personal)', pComida + pPersonal, 'porcentaje', ['Costo de comida % + costo de personal %', 'Por encima de 65% es muy difícil ganar plata.'], { termino: 'costoPrimo', tono: pComida + pPersonal > 0.68 ? 'alerta' : pComida + pPersonal < 0.6 ? 'bien' : 'neutro', decimales: 1 }),
    metrica('cubiertos', 'Cubiertos por día', cubDia, 'numero', [`Personas atendidas por día (promedio de la última semana), sumando ${abiertos.length} local(es)`, `Se perdieron ${formatoNumero(o.semana.perdidos)} por falta de lugar o de personal`, `Pedidos de delivery: ${formatoNumero(o.semana.delivery)} en la semana`]),
    metrica('ticket', 'Ticket promedio por persona', econ.ticket, 'dinero', econ.pasos, { moneda, termino: 'ticket' }),
    metrica('rotacion', 'Rotación de mesas', rotacion, 'veces', [`Cubiertos de la semana ÷ (sillas × días abiertos)`, 'Cuántas veces por día se ocupa cada silla, sumando almuerzo y cena.'], { decimales: 2 }),
    metrica('ocupacion', 'Ocupación', ocup, 'porcentaje', ['Cubiertos ÷ capacidad (sillas, cocina y salón) de la semana'], { decimales: 0 }),
    metrica('resenas', 'Reseñas', resena, 'estrellas', abiertos.map((l) => `${l.nombre}: ${formatoNumero(l.resenas.promedio, 2)} ★ (${formatoNumero(l.resenas.cantidad)} reseñas)`).concat(['Dependen de la comida, el servicio, la ambientación, la espera y el precio.']), { tono: resena >= 4.4 ? 'bien' : resena > 0 && resena < 3.8 ? 'alerta' : 'neutro' }),
    metrica('ebitdaLocal', 'EBITDA anual por local', ebitdaLocal, 'dinero', [
      'Ventas − comida − personal del local − alquiler − servicios y comisiones, de los últimos meses, llevado a un año y promediado entre locales.',
      ...abiertos.map((l) => `${l.nombre}: ${formatoMoneda(l.ebitdaMeses.length > 0 ? redondear((l.ebitdaMeses.reduce((a, x) => a + x, 0) / l.ebitdaMeses.length) * 12) : 0, moneda)} por año`),
      'Un restaurante bien llevado gana entre 5% y 12% de lo que vende.',
    ], { moneda, termino: 'ebitda', tono: ebitdaLocal > 0 ? 'bien' : abiertos.length > 0 ? 'alerta' : 'neutro' }),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const ebitda = ult.length > 0 ? redondear((er.ebitda * 12) / ult.length) : 0;
  const n = o.locales.filter((l) => l.estado === 'abierto').length;
  const pasos: string[] = [];
  let mult = n <= 1 ? 3 : n <= 3 ? 4.5 : n <= 6 ? 6 : 7.5;
  pasos.push(n <= 1 ? 'Un restaurante independiente: 3 veces su EBITDA anual.' : `Una cadena de ${n} locales: ${formatoNumero(mult, 1)} veces el EBITDA (una marca que se repite vale más).`);
  mult *= p.mundo.paises[e.pais].humorInversor * (e.pais === 'AR' ? 0.75 : 1);
  pasos.push(`× humor de los inversores${e.pais === 'AR' ? ' y riesgo país' : ''} → ${formatoNumero(mult, 1)}`);
  pasos.push(`EBITDA anualizado: ${formatoMoneda(ebitda, moneda)}`);
  const porGanancia = redondear(Math.max(0, ebitda) * mult);
  const activos = Math.max(0, redondear(valorLibrosBienes(e) * 0.35) + e.libro.saldos.caja - -e.libro.saldos.deudaBancaria);
  pasos.push(`Piso por activos (obra y equipos usados valen ~35% de lo invertido, más caja neta de deuda): ${formatoMoneda(activos, moneda)}`);
  const valor = Math.max(porGanancia, activos);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(_p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const l = o.locales.find((x) => x.estado === 'abierto') ?? o.locales[0];
  const coc = personas(area(e, 'cocina'));
  const sal = personas(area(e, 'salon'));
  const n = o.locales.length;
  const etapa = l.estado !== 'abierto' ? 0 : n >= 5 ? 4 : n >= 3 ? 3 : n === 2 ? 2 : 1;
  const lugares = ['Local en obra', 'Un restaurante', 'Dos locales', 'Una cadena chica', 'Una cadena de restaurantes'];
  return {
    familia: 'gastronomia',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'cocina', cantidad: coc, ocupacion: l.semana.ocupacion },
      { rol: 'salon', cantidad: sal, ocupacion: l.semana.ocupacion },
    ],
    vehiculos: l.delivery ? Math.min(4, Math.ceil(l.semana.delivery / 60)) : 0,
    vehiculosAfuera: 0,
    actividad: l.semana.ocupacion,
    luces: l.estado === 'abierto' && l.clausura <= 0,
    temporada: 'normal',
    alerta: l.clausura > 0 ? 'clausura' : l.estado !== 'abierto' ? 'obra' : l.semana.perdidos > l.semana.cubiertos * 0.15 ? 'fila' : null,
    tablero: [
      { etiqueta: 'Cubiertos/día', valor: formatoNumero(l.semana.cubiertos / 7, 0) },
      { etiqueta: 'Reseñas', valor: `${formatoNumero(l.resenas.promedio, 1)} ★` },
    ],
    extras: { mesas: l.mesas, ocupacion: l.semana.ocupacion, locales: n, delivery: l.semana.delivery, ambientacion: l.ambientacion, obra: l.estado === 'abierto' ? 0 : 1 },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  return {
    cubiertos: m.cubiertos,
    locales: abiertos.length,
    resenas: abiertos.length > 0 ? abiertos.reduce((s, l) => s + l.resenas.promedio, 0) / abiertos.length : 0,
    costoComida: m.ventasComida > 0 ? m.costoComida / m.ventasComida : 0,
    participacion: e.mercados[0]?.participacion ?? 0,
    ventasUSD: aUSD(p, e.pais, m.ventasComida),
  };
}

function sobrecarga(_p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const ocup = abiertos.length > 0 ? abiertos.reduce((s, l) => s + l.semana.ocupacion, 0) / abiertos.length : 0;
  const perd = o.semana.perdidos / Math.max(1, o.semana.cubiertos);
  return { cocina: ocup + perd * 0.5, salon: ocup + perd * 0.5, administracion: 0.8 };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const econ = economiaCarta(p, e, o);
  return {
    abiertos: abiertos.length,
    enObra: o.locales.filter((l) => l.estado !== 'abierto').length,
    proveedoresEconomicos: o.proveedores === 'economico' ? 1.8 : o.proveedores === 'premium' ? 0.6 : 1,
    calidadBaja: abiertos.length > 0 && abiertos.some((l) => l.resenas.promedio < 3.8) ? 1.8 : 1,
    tieneChef: e.equipo.ejecutivos.some((x) => x.cargo === 'chef') ? 1 : 0,
    carne: o.nicho === 'parrilla' ? 1.6 : 1,
    cubiertosSemana: o.semana.cubiertos,
    renovacionPendiente: o.locales.some((l) => l.estado === 'abierto' && l.semanasParaRenovar <= 0) ? 1 : 0,
    costoComida: econ.ticket > 0 ? econ.costo / econ.ticket : 0,
    resenas: abiertos.length > 0 ? abiertos.reduce((s, l) => s + l.resenas.promedio, 0) / abiertos.length : 0,
    /** Chance de que un crítico salga contento (depende de la calidad que muestran las reseñas). */
    notaCritico: abiertos.length > 0 ? limitar((abiertos.reduce((s, l) => s + l.resenas.promedio, 0) / abiertos.length - 3.2) / 1.6, 0.05, 0.95) : 0.5,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, _az: EstadoAzar): string | null {
  const o = op(e);
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const elegido = abiertos[p.semana % Math.max(1, abiertos.length)];
  switch (efecto) {
    case 'clausura':
      if (elegido) elegido.clausura = Math.max(elegido.clausura, Math.round(valor));
      return elegido ? `${elegido.nombre} queda cerrado ${Math.round(valor)} semana(s).` : null;
    case 'resenas':
      for (const l of abiertos) l.resenas.promedio = limitar(l.resenas.promedio + valor, 1, 5);
      return null;
    case 'conocimiento':
      for (const l of abiertos) l.conocimiento = limitar(l.conocimiento + valor, 0.01, 0.95);
      return null;
    case 'ingredientes':
      o.indiceIngredientes = limitar(o.indiceIngredientes * (1 + valor), 0.5, 3);
      return null;
    case 'alquiler':
      for (const l of abiertos) if (l.semanasParaRenovar <= 0) {
        l.alquilerMensual = redondear(l.alquilerMensual * (1 + valor));
        l.semanasParaRenovar = 104;
      }
      return null;
    case 'renovarSinAumento':
      for (const l of abiertos) if (l.semanasParaRenovar <= 0) l.semanasParaRenovar = 104;
      return null;
    case 'obras':
      if (elegido) elegido.obrasEnLaCalle = Math.round(valor);
      return null;
    case 'demoraHabilitacion':
      for (const l of o.locales) if (l.estado !== 'abierto') l.semanasRestantes += Math.round(valor);
      return null;
    case 'ambientacion':
      for (const l of abiertos) l.ambientacion = limitar(l.ambientacion + valor, 0, 100);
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

export const FAMILIA_GASTRONOMIA: ModuloFamilia = {
  id: 'gastronomia',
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

export function costoObraEstimado(p: EstadoPartida, e: Empresa, mesas: number, reciclado: boolean): Centavos {
  return costoObra(p, e, mesas, reciclado);
}
