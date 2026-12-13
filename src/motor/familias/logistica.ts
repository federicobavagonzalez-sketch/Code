// Familia 18 · Logística — rubros Transporte de cargas, Paquetería y Aerolínea regional.
// Cargas: camiones entre ciudades; el margen es chico, el combustible y el chofer son dos tercios del costo, lo que
// mata es volver vacío; tarifas del día que suben y bajan contra contratos a precio fijo; camión viejo que se rompe.
// Paquetería: última milla para tiendas online; la clave es la densidad (paquetes por parada); el centro pone el techo;
// Black Friday y Navidad duplican el volumen; los repartidores por paquete cubren los picos; si no llegás, se van.
// Aerolínea: asientos que se pierden si salen vacíos, equilibrio en 75-80% de ocupación, pasajes cobrados antes de
// volar, aviones y combustible en dólares, y al principio aviones alquilados con tripulación hasta tener certificado.

import { RUBRO_AEROLINEA } from '../../datos/rubros/aerolinea';
import { RUBRO_CARGAS } from '../../datos/rubros/cargas';
import { RUBRO_PAQUETERIA } from '../../datos/rubros/paqueteria';
import type { DatosRubroLogistica, DatosRutaAerea, DatosRutaCarga, DatosVehiculoLogistica, DatosZonaReparto, PaisId } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, deUSD, desdeUSD, fechaDe, importadoUSD, limitar, monedaDe, nuevoId } from '../contexto';
import { entre, normal, poisson, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, areaDelFundador, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, comprarBienEnCuotas, gastar, valorLibrosBienes, vender, venderBien } from '../empresa/finanzas';
import type { Empresa, EstadoLogistica, EstadoPartida, MesLogistica, RutaAereaEstado, Suceso, VehiculoLogistica } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

// ---------------- Datos y ayudas ----------------

export function datosLog(e: Empresa): DatosRubroLogistica {
  return e.rubro === 'cargas' ? RUBRO_CARGAS : e.rubro === 'paqueteria' ? RUBRO_PAQUETERIA : RUBRO_AEROLINEA;
}

export function opLog(e: Empresa): EstadoLogistica {
  if (e.operacion.tipo !== 'logistica') throw new Error('La empresa no es de logística');
  return e.operacion;
}
const op = opLog;

export function vehiculoDatos(e: Empresa, tipo: string): DatosVehiculoLogistica {
  const vs = datosLog(e).vehiculos;
  return vs.find((v) => v.id === tipo) ?? vs[0];
}

export function rutasCargaDatos(pais: PaisId): DatosRutaCarga[] {
  return RUBRO_CARGAS.rutasCarga?.[pais] ?? [];
}

export function rutaCargaDatos(pais: PaisId, id: string): DatosRutaCarga {
  const rs = rutasCargaDatos(pais);
  return rs.find((r) => r.id === id) ?? rs[0];
}

export function zonasDatos(pais: PaisId): DatosZonaReparto[] {
  return RUBRO_PAQUETERIA.zonas?.[pais] ?? [];
}

export function zonaDatos(pais: PaisId, id: string): DatosZonaReparto {
  const zs = zonasDatos(pais);
  return zs.find((z) => z.id === id) ?? zs[0];
}

export function rutasAereasDatos(pais: PaisId): DatosRutaAerea[] {
  return RUBRO_AEROLINEA.rutasAereas?.[pais] ?? [];
}

export function rutaAereaDatos(pais: PaisId, id: string): DatosRutaAerea {
  const rs = rutasAereasDatos(pais);
  return rs.find((r) => r.id === id) ?? rs[0];
}

function mesVacio(): MesLogistica {
  return { ventas: 0, combustible: 0, mantenimiento: 0, otrosVariables: 0, unidades: 0, km: 0, vacios: 0, capacidad: 0, aTiempo: 0, accidentes: 0 };
}

function semanaVacia(): EstadoLogistica['semana'] {
  return { ventas: 0, unidades: 0, km: 0, vacios: 0, capacidad: 0, demorados: 0, aTiempo: 1, costoVariable: 0 };
}

/** Índice del combustible que pagás hoy (el fijado, si tenés cobertura). */
export function indiceCombustible(o: EstadoLogistica): number {
  return o.cobertura.semanas > 0 ? o.cobertura.precio : o.combustible;
}

/** Precio del litro hoy (sigue al dólar). */
export function precioLitro(p: EstadoPartida, e: Empresa, o: EstadoLogistica): Centavos {
  return deUSD(p, e.pais, datosLog(e).combustibleLitroUSD[e.pais] * indiceCombustible(o));
}

/** Costo de mantenimiento por km (u hora) de un vehículo: sube con los años; el preventivo cuesta más pero rompe menos. */
export function mantenimientoUnidad(p: EstadoPartida, e: Empresa, o: EstadoLogistica, v: VehiculoLogistica): Centavos {
  const d = vehiculoDatos(e, v.tipo);
  if (v.propiedad === 'acmi') return 0;
  const factor = (1 + 0.07 * v.edad) * (o.mantenimiento === 'preventivo' ? 1.15 : 0.85) * datosLog(e).ajusteSegmento[e.segmento].costo;
  return deUSD(p, e.pais, d.mantenimientoUSD * factor);
}

/** Lo que vale hoy un vehículo en el mercado de usados (dólares). */
export function valorVehiculoUSD(e: Empresa, v: VehiculoLogistica): number {
  const d = vehiculoDatos(e, v.tipo);
  const anual = e.rubro === 'aerolinea' ? 0.93 : 0.88;
  return d.precioNuevoUSD * Math.pow(anual, v.edad) * (0.65 + 0.35 * v.estado / 100);
}

export function vehiculosActivos(o: EstadoLogistica): VehiculoLogistica[] {
  return o.vehiculos.filter((v) => v.taller <= 0);
}

/** Factor de la temporada en un mes (0 = enero) para un país y un tipo de temporada. */
function factorTemporada(pais: PaisId, tipo: 'verano' | 'invierno' | 'pareja', mes: number): number {
  if (tipo === 'pareja') return [0.9, 0.85, 0.95, 1, 0.95, 0.95, 1.15, 1.05, 1, 1.05, 1, 1.1][mes];
  const veranoAR = [1.7, 1.6, 0.9, 0.75, 0.6, 0.6, 0.8, 0.7, 0.75, 0.85, 0.9, 1.3];
  const inviernoAR = [0.8, 0.75, 0.6, 0.55, 0.6, 0.9, 1.9, 1.7, 1.1, 0.7, 0.6, 0.7];
  const tabla = tipo === 'verano' ? (pais === 'AR' ? veranoAR : inviernoAR.map((_, i) => veranoAR[(i + 6) % 12])) : pais === 'AR' ? inviernoAR : veranoAR.map((_, i) => inviernoAR[(i + 6) % 12]);
  return tabla[mes];
}

/** Cosecha: viajes del campo por mes. */
function factorCosecha(pais: PaisId, mes: number): number {
  const ar = [0.8, 0.75, 1.1, 1.7, 1.8, 1.6, 1.3, 0.9, 0.8, 0.8, 0.85, 0.9];
  const us = [0.8, 0.8, 0.85, 0.9, 0.9, 1, 1.1, 1.2, 1.7, 1.8, 1.5, 0.9];
  return (pais === 'AR' ? ar : us)[mes];
}

/** Volumen de paquetes según la semana del año (Hot Sale, Cyber Monday, Black Friday, Navidad). */
export function factorPaquetes(pais: PaisId, mes: number, semanaDelMes: number): { factor: number; motivo: string } {
  if (mes === 11 && semanaDelMes <= 2) return { factor: 1.8, motivo: 'Navidad' };
  if (mes === 11) return { factor: 1.2, motivo: 'Fin de año' };
  if (pais === 'US' && mes === 10 && semanaDelMes >= 3) return { factor: 2.4, motivo: 'Black Friday' };
  if (pais === 'AR' && mes === 10 && semanaDelMes <= 1) return { factor: 2, motivo: 'Cyber Monday' };
  if (pais === 'AR' && mes === 4 && semanaDelMes === 1) return { factor: 1.8, motivo: 'Hot Sale' };
  if (mes === 0) return { factor: 0.82, motivo: 'Enero' };
  if (mes === 1) return { factor: 0.9, motivo: '' };
  return { factor: 1, motivo: '' };
}

function nuevoVehiculo(p: EstadoPartida, e: Empresa, o: EstadoLogistica, tipo: string, propiedad: VehiculoLogistica['propiedad'], usado: boolean, destino: string | null, llegada = 0): VehiculoLogistica {
  const d = vehiculoDatos(e, tipo);
  const n = o.siguienteNumero++;
  const nombre = e.rubro === 'aerolinea' ? `${d.id === 'jet' ? 'Jet' : 'Turbohélice'} ${String.fromCharCode(64 + ((n - 1) % 26) + 1)}${n > 26 ? Math.floor((n - 1) / 26) : ''}` : `${e.rubro === 'cargas' ? 'Camión' : 'Camioneta'} ${n}`;
  return {
    id: nuevoId(p, 'veh'),
    tipo,
    nombre,
    propiedad,
    edad: usado ? d.edadUsado : propiedad === 'acmi' ? 9 : 0,
    uso: 0,
    estado: usado ? 72 : propiedad === 'acmi' ? 85 : 100,
    destino,
    taller: llegada,
    cuotaUSD: propiedad === 'leasing' ? d.leasingMesUSD * (usado ? 0.6 : 1) : 0,
    bienId: null,
    semanaAlta: p.semana,
    usoSemana: 0,
  };
}

/** Compra un vehículo propio: se paga al dólar de hoy (en la Argentina, con los recargos de lo importado). */
const ANTICIPO_PRENDA = 0.3;

function pagarVehiculo(p: EstadoPartida, e: Empresa, v: VehiculoLogistica, usado: boolean, financiado = false): Centavos {
  const d = vehiculoDatos(e, v.tipo);
  const costo = redondear(precioVehiculo(p, e, usado ? d.precioUsadoUSD : d.precioNuevoUSD));
  const vida = Math.max(24, Math.round((d.vidaUtilAnios - (usado ? d.edadUsado * 0.6 : 0)) * 12));
  const nombre = `${d.nombre}${usado ? ' usado' : ' nuevo'} (${v.nombre})`;
  // Financiado con prenda: 30% al contado y el resto en 36 cuotas mensuales; los intereses van aparte, mes a mes.
  if (financiado) {
    comprarBienEnCuotas(p, e, nombre, costo, vida, ANTICIPO_PRENDA, 36, 4);
    v.prenda = { meses: 36, interesMes: redondear((costo * (1 - ANTICIPO_PRENDA) * p.mundo.paises[e.pais].tasaBase * 1.3) / 2 / 12) };
  } else comprarBien(p, e, nombre, costo, vida, { iva: true });
  v.bienId = e.bienes[e.bienes.length - 1]?.id ?? null;
  return costo;
}

/** Costo por salida de un avión (tasas, aterrizaje, atención en tierra): crece con el tamaño. */
function tasasSalida(p: EstadoPartida, e: Empresa, r: DatosRutaAerea, avion: DatosVehiculoLogistica): Centavos {
  return desdeUSD(p, e.pais, r.tasasSalidaUSD * Math.pow(avion.capacidad / 100, 0.7), 'logistica');
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoLogistica {
  const D = datosLog(e);
  const o: EstadoLogistica = {
    tipo: 'logistica',
    vehiculos: [],
    mantenimiento: 'preventivo',
    combustible: 1,
    cobertura: { semanas: 0, precio: 1 },
    tarifaMercado: 1,
    reputacion: 50,
    aTiempo: 0.92,
    rutasCarga: [],
    contratos: [],
    buscarContratos: true,
    precioContratos: 1.04,
    fleteros: false,
    zonas: [],
    capacidadCentro: 0,
    ampliacion: { paquetes: 0, semanas: 0 },
    precioPaquete: 1,
    tiendas: 0,
    paquetesTienda: 12,
    rutasAereas: [],
    certificado: 'ajeno',
    semanasCertificado: 0,
    anticipos: 0,
    horasAcmiMes: 0,
    golpe: { factor: 1, semanas: 0, motivo: '' },
    paro: 0,
    semana: semanaVacia(),
    mesActual: mesVacio(),
    meses: [],
    siniestros: [],
    siguienteNumero: 1,
  };
  const nombreMercado = e.rubro === 'cargas' ? 'Transportistas de la zona' : e.rubro === 'paqueteria' ? 'Empresas de envíos de la ciudad' : 'Aerolíneas de cabotaje';
  e.mercados.push(crearMercado(p, az, nombreMercado, D.nombresCompetidores, 6, D.calidadCompetidores, 0, e.pais === 'US' ? 5_000_000 : 1_000_000, opc.ciudadId));

  if (e.rubro === 'cargas') {
    // Rutas: las dos con más carga para empezar (la del campo si tus clientes son del agro).
    const rutas = [...rutasCargaDatos(e.pais)];
    const elegidas = e.cliente === 'agro' ? [rutas.find((r) => r.agro) ?? rutas[0], rutas[0]] : [rutas[0], rutas[2] ?? rutas[1]];
    for (const r of elegidas) if (!o.rutasCarga.some((x) => x.id === r.id)) o.rutasCarga.push({ id: r.id, precio: 1, semana: semanaRutaCargaVacia() });
    const camiones = e.segmento === 'premium' ? 2 : 1;
    for (let i = 0; i < camiones; i++) {
      const premium = e.segmento === 'premium';
      o.vehiculos.push(nuevoVehiculo(p, e, o, 'semi', premium ? 'leasing' : 'propio', !premium, o.rutasCarga[i % o.rutasCarga.length].id));
    }
    o.reputacion = 50 + (e.segmento === 'premium' ? 6 : 0);
    o.mantenimiento = e.segmento === 'barato' ? 'correctivo' : 'preventivo';
    if (e.modelo === 'dedicado') {
      // El cliente que te hace arrancar: viajes fijos todas las semanas, a precio fijo por un año.
      const r = rutaCargaDatos(e.pais, o.rutasCarga[0].id);
      const viajes = Math.max(1, Math.floor(camiones * viajesPorCamion(r, 0) * 0.8));
      const tarifa = redondear(tarifaViaje(p, e, o, r) * 1.02);
      o.contratos.push({ id: nuevoId(p, 'ctr'), cliente: 'Distribuidora Los Álamos', rutaId: r.id, volumen: viajes, tarifa, semanaInicio: p.semana, semanaFin: p.semana + 52, cumplimiento: 1, plazoCobro: e.cliente === 'agro' ? 4 : 8 });
    }
    return o;
  }

  if (e.rubro === 'paqueteria') {
    const D2 = RUBRO_PAQUETERIA;
    const zs = zonasDatos(e.pais);
    o.zonas = zs.map((z, i) => ({ id: z.id, activa: i < 2, semana: semanaZonaVacia() }));
    o.capacidadCentro = D2.centro?.capacidadInicial[e.segmento] ?? 2_500;
    const camionetas = e.segmento === 'barato' ? 2 : e.segmento === 'premium' ? 4 : 3;
    for (let i = 0; i < camionetas; i++) o.vehiculos.push(nuevoVehiculo(p, e, o, 'camioneta', e.segmento === 'barato' ? 'propio' : 'leasing', e.segmento === 'barato', zs[i % 2].id));
    // Las primeras tiendas: conocidos y la integración con las plataformas.
    o.tiendas = e.cliente === 'grandes' ? 10 : 22;
    o.paquetesTienda = 12;
    o.reputacion = 50;
    o.aTiempo = 0.93;
    if (e.cliente === 'grandes') {
      const vol = e.pais === 'US' ? 260 : 200;
      o.contratos.push({ id: nuevoId(p, 'ctr'), cliente: 'Tienda Mundo Hogar', rutaId: '', volumen: vol, tarifa: redondear(precioPaqueteBase(p, e, o) * 0.78), semanaInicio: p.semana, semanaFin: p.semana + 52, cumplimiento: 1, plazoCobro: 4 });
    }
    return o;
  }

  // Aerolínea: un avión alquilado con tripulación y una ruta (dos con el segmento más caro).
  const avion = e.segmento === 'premium' ? 'jet' : 'turbohelice';
  o.vehiculos.push(nuevoVehiculo(p, e, o, avion, 'acmi', false, null, 4));
  if (e.segmento === 'premium') o.vehiculos.push(nuevoVehiculo(p, e, o, 'turbohelice', 'acmi', false, null, 4));
  const primera = planRutaInicial(p, e, o, avion, null);
  o.rutasAereas.push(nuevaRutaAerea(p, primera.ruta, avion, primera.frecuencias));
  if (e.segmento === 'premium') {
    const segunda = planRutaInicial(p, e, o, 'turbohelice', primera.ruta.id);
    o.rutasAereas.push(nuevaRutaAerea(p, segunda.ruta, 'turbohelice', segunda.frecuencias));
  }
  o.reputacion = 50 + (e.segmento === 'premium' ? 5 : 0);
  o.aTiempo = 0.88;
  return o;
}

/** La ruta y las frecuencias con que arranca alguien sensato: la que deja más margen con el avión que tiene. */
function planRutaInicial(p: EstadoPartida, e: Empresa, o: EstadoLogistica, avion: string, excluir: string | null): { ruta: DatosRutaAerea; frecuencias: number } {
  const av = vehiculoDatos(e, avion);
  const D = RUBRO_AEROLINEA;
  let mejor: { ruta: DatosRutaAerea; frecuencias: number; margen: number } | null = null;
  for (const r of rutasAereasDatos(e.pais)) {
    if (r.id === excluir || r.horas > (avion === 'jet' ? 3 : 2.2)) continue;
    const maxFrec = Math.round(horasDe(e, avion) / (2 * r.horas) * 0.85);
    const tarifa = r.tarifaUSD * D.ajusteSegmento[e.segmento].precio * (e.modelo === 'lowcost' ? 0.82 : 1);
    const costoVuelo = r.horas * av.consumo * D.combustibleLitroUSD[e.pais] + r.tasasSalidaUSD * Math.pow(av.capacidad / 100, 0.7);
    // (Las horas del avión alquilado se pagan aunque no se vuelen: hay un mínimo por mes.)
    const minimoSemana = (D.acmiHorasMinimasMes ?? 200) * 12 / 52;
    for (let fr = 7; fr <= maxFrec; fr += 7) {
      const pax = r.pasajerosSemana * parteRuta(e, o, { id: r.id, avion, frecuencias: fr, precio: 1, ocupacion: 0, semanaApertura: p.semana, semana: semanaRutaAereaVacia() }, r, fr);
      // (con la temporada de cada mes: una ruta de verano se vacía el resto del año)
      let volados = 0;
      for (let m = 0; m < 12; m++) volados += Math.min(pax * factorTemporada(e.pais, r.temporada, m), fr * av.capacidad * 0.85) / 12;
      let margen = 2 * (volados * tarifa - fr * costoVuelo) - Math.max(2 * fr * r.horas, minimoSemana) * (av.acmiHoraUSD ?? 2_000);
      // (alguien prudente arranca con una ruta pareja todo el año: las de temporada pierden plata medio año)
      if (r.temporada !== 'pareja' && margen > 0) margen *= 0.5;
      if (!mejor || margen > mejor.margen) mejor = { ruta: r, frecuencias: fr, margen };
    }
  }
  const r = mejor?.ruta ?? rutasAereasDatos(e.pais)[0];
  return { ruta: r, frecuencias: mejor?.frecuencias ?? 7 };
}

function semanaRutaCargaVacia(): EstadoLogistica['rutasCarga'][number]['semana'] {
  return { viajes: 0, contrato: 0, sueltos: 0, vueltaCargada: 0, tercerizados: 0, incumplidos: 0, ingresos: 0, km: 0 };
}

function semanaZonaVacia(): EstadoLogistica['zonas'][number]['semana'] {
  return { paquetes: 0, propios: 0, flex: 0, demorados: 0, porParada: 0, capacidadCamioneta: 0, camionetas: 0 };
}

function semanaRutaAereaVacia(): RutaAereaEstado['semana'] {
  return { vuelos: 0, asientos: 0, pasajeros: 0, demanda: 0, tarifaMedia: 0, ingresos: 0, costo: 0, cancelados: 0 };
}

function nuevaRutaAerea(p: EstadoPartida, r: DatosRutaAerea, avion: string, frecuencias: number): RutaAereaEstado {
  return { id: r.id, avion, frecuencias: Math.max(1, frecuencias), precio: 1, ocupacion: 0, semanaApertura: p.semana, semana: semanaRutaAereaVacia() };
}

/** Horas de vuelo por semana de un avión del tipo (las low cost los hacen volar más). */
export function horasDe(e: Empresa, tipo: string): number {
  return vehiculoDatos(e, tipo).usoSemanaMax * (e.modelo === 'lowcost' ? 1.08 : 1);
}

/** Depósito de un avión alquilado con tripulación: una semana de las horas mínimas del mes. */
function depositoAcmi(p: EstadoPartida, e: Empresa, tipo: string): Centavos {
  const d = vehiculoDatos(e, tipo);
  return deUSD(p, e.pais, (d.acmiHoraUSD ?? 2_000) * (RUBRO_AEROLINEA.acmiHorasMinimasMes ?? 200) * 0.25);
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const o = op(e);
  if (e.rubro === 'cargas') {
    for (const v of o.vehiculos) {
      if (v.propiedad === 'propio') pagarVehiculo(p, e, v, true, true);
      else mover(e.libro, p.semana, `Depósito del leasing (${v.nombre})`, 'depositos', 'caja', Math.min(Math.max(0, e.libro.saldos.caja), deUSD(p, e.pais, v.cuotaUSD)), 'inversion');
    }
    gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 3_000, 'servicios')), 'Habilitaciones, seguro de carga y rastreo satelital', { iva: true });
    return;
  }
  if (e.rubro === 'paqueteria') {
    for (const v of o.vehiculos) {
      if (v.propiedad === 'propio') pagarVehiculo(p, e, v, v.edad > 0, true);
      else mover(e.libro, p.semana, `Depósito del leasing (${v.nombre})`, 'depositos', 'caja', Math.min(Math.max(0, e.libro.saldos.caja), deUSD(p, e.pais, v.cuotaUSD)), 'inversion');
    }
    const C = RUBRO_PAQUETERIA.centro!;
    comprarBien(p, e, 'Centro de distribución: estanterías, mesas y lectores', redondear(desdeUSD(p, e.pais, C.ampliacionMilUSD * 0.3 * o.capacidadCentro / 1000, 'obras')), 60, { iva: true });
    comprarBien(p, e, 'Sistema de ruteo y seguimiento', redondear(desdeUSD(p, e.pais, 6_000, 'software')), 36, { iva: true });
    const deposito = redondear(alquilerCentro(p, e, o) * 2);
    mover(e.libro, p.semana, 'Depósito del alquiler del centro (2 meses)', 'depositos', 'caja', Math.min(Math.max(0, e.libro.saldos.caja), deposito), 'inversion');
    return;
  }
  // Aerolínea: sistema de reservas, oficinas en los aeropuertos y el depósito de los aviones alquilados.
  comprarBien(p, e, 'Sistema de reservas, sitio y venta de pasajes', redondear(desdeUSD(p, e.pais, 45_000, 'software')), 48, { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 30_000, 'servicios')), 'Mostradores, oficinas en los aeropuertos y permisos de rutas', { iva: true });
  for (const v of o.vehiculos) mover(e.libro, p.semana, `Depósito del avión alquilado (${v.nombre})`, 'depositos', 'caja', Math.min(Math.max(0, e.libro.saldos.caja), depositoAcmi(p, e, v.tipo)), 'inversion');
}

export function alquilerCentro(p: EstadoPartida, e: Empresa, o: EstadoLogistica): Centavos {
  const C = RUBRO_PAQUETERIA.centro!;
  return redondear(desdeUSD(p, e.pais, C.alquilerMilMesUSD * o.capacidadCentro / 1000, 'alquileres'));
}

/** Lo que te darían hoy por un vehículo propio, en la moneda local. */
export function valorVehiculo(p: EstadoPartida, e: Empresa, v: VehiculoLogistica): Centavos {
  return redondear(precioVehiculo(p, e, valorVehiculoUSD(e, v)) / (e.pais === 'AR' && e.rubro === 'aerolinea' ? 1.15 : 1));
}

/** Precio en pesos de un vehículo: camiones y camionetas se arman en el país; los aviones se importan. */
function precioVehiculo(p: EstadoPartida, e: Empresa, usd: number): number {
  return e.rubro === 'aerolinea' ? importadoUSD(p, e.pais, usd) : deUSD(p, e.pais, usd);
}

// ---------------- Cargas ----------------

/** Km "perdidos" por viaje en cargar, descargar y esperar: los baja un buen tráfico. */
export function esperaViaje(cobTrafico: number, bonusOps: number): number {
  return limitar(320 - 90 * Math.min(1, cobTrafico) - 70 * bonusOps, 160, 320);
}

/** Viajes de ida y vuelta por semana que hace un camión en la ruta. */
export function viajesPorCamion(r: DatosRutaCarga, bonusOps: number, cobTrafico = 1): number {
  return RUBRO_CARGAS.vehiculos[0].usoSemanaMax / (2 * r.km + esperaViaje(cobTrafico, bonusOps));
}

/** Lo que se cobra por cargar y descargar, en km equivalentes: pesa más en los viajes cortos. */
export const KM_CARGA_DESCARGA = 150;

/** Tarifa del mercado por un viaje (ida con carga) en la ruta, hoy. */
export function tarifaViaje(p: EstadoPartida, e: Empresa, o: EstadoLogistica, r: DatosRutaCarga): Centavos {
  const D = RUBRO_CARGAS;
  return redondear(desdeUSD(p, e.pais, (D.tarifaKmUSD?.[e.pais] ?? 1.5) * (r.km + KM_CARGA_DESCARGA) * D.ajusteSegmento[e.segmento].precio, 'logistica') * o.tarifaMercado);
}

/** Cargas que salen esta semana en la ruta (cosecha, fin de año, economía). */
export function cargasRuta(p: EstadoPartida, e: Empresa, o: EstadoLogistica, r: DatosRutaCarga): { cargas: number; pasos: string[] } {
  const f = fechaDe(p);
  const ep = p.mundo.paises[e.pais];
  const cosecha = r.agro ? factorCosecha(e.pais, f.mes) : 1;
  const anio = f.mes === 11 ? 1.1 : f.mes === 0 ? 0.85 : 1;
  const econ = efectoEconomia(ep, RUBRO_CARGAS.sensibilidad.economia);
  const cargas = r.cargasSemana * cosecha * anio * econ * o.golpe.factor;
  return {
    cargas,
    pasos: [
      `Viajes por semana en la ruta que puede pelear una empresa chica: ${formatoNumero(r.cargasSemana)}`,
      r.agro ? `× cosecha (${formatoNumero(cosecha, 2)})` : '',
      anio !== 1 ? `× época del año (${formatoNumero(anio, 2)})` : '',
      `× economía (${formatoNumero(econ, 2)})`,
      o.golpe.factor !== 1 ? `× ${o.golpe.motivo.toLowerCase()} (${formatoNumero(o.golpe.factor, 2)})` : '',
      `= ${formatoNumero(cargas, 0)} viajes`,
    ].filter(Boolean),
  };
}

function semanaCargas(p: EstadoPartida, e: Empresa, o: EstadoLogistica, az: EstadoAzar): Suceso[] {
  const D = RUBRO_CARGAS;
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const camion = D.vehiculos[0];
  const elast = D.elasticidad[e.segmento];
  const litro = precioLitro(p, e, o);
  const bonusOps = bonusCargo(e, 'operaciones');

  // Choferes: uno por camión (vos manejás el primero si tenés pocos).
  const fund = areaDelFundador(p, e);
  const activos = vehiculosActivos(o);
  area(e, 'choferes').objetivo = Math.max(0, o.vehiculos.length - (fund?.area === 'choferes' ? 1 : 0));
  const capChoferes = capacidadArea(p, e, 'choferes').valor;
  const cobChoferes = activos.length > 0 ? limitar(capChoferes / activos.length, 0, 1) : 1;
  const capTrafico = capacidadArea(p, e, 'trafico', bonusOps).valor + (o.vehiculos.length <= 3 ? 0.4 : 0);
  const cobTrafico = limitar(capTrafico / Math.max(1, o.vehiculos.length / 8), 0, 1.3);
  const paro = o.paro > 0;

  let ventas = 0;
  let km = 0;
  let vacios = 0;
  let viajesTot = 0;
  let combustible = 0;
  let mant = 0;
  let otros = 0;
  let incumplidosTot = 0;
  let pedidosContrato = 0;
  let peajesTot = 0;
  for (const v of o.vehiculos) v.usoSemana = 0;

  for (const rs of o.rutasCarga) {
    rs.semana = semanaRutaCargaVacia();
    const r = rutaCargaDatos(e.pais, rs.id);
    const camiones = activos.filter((v) => v.destino === rs.id);
    const contratos = o.contratos.filter((k) => k.rutaId === rs.id);
    const pedidos = contratos.reduce((s, k) => s + k.volumen * (r.agro && e.cliente === 'agro' ? factorCosecha(e.pais, fechaDe(p).mes) : 1), 0);
    pedidosContrato += pedidos;
    // Viajes que pueden hacer tus camiones esta semana (con choferes y sin paro).
    const porCamion = paro ? 0 : viajesPorCamion(r, bonusOps, cobTrafico) * cobChoferes;
    const posibles = camiones.length * porCamion;
    const propiosContrato = Math.min(pedidos, posibles);
    const resto = pedidos - propiosContrato;
    const tercerizados = o.fleteros ? resto : 0;
    const incumplidos = o.fleteros ? 0 : resto;
    // Viajes sueltos: los que te ofrecen al precio que pedís.
    const mercado = cargasRuta(p, e, o, r).cargas;
    const conoc = 0.6 + 0.8 * e.marketing.conocimiento + (o.reputacion - 50) / 200;
    const ofrecidos = mercado * 0.2 * Math.pow(Math.max(0.5, rs.precio), elast) * limitar(conoc, 0.3, 1.6);
    const sueltos = Math.min(Math.max(0, posibles - propiosContrato), poisson(az, ofrecidos));
    const viajes = propiosContrato + sueltos;
    // La vuelta: la consigue tráfico, si hay carga en la otra punta (más barata).
    const pVuelta = limitar(r.vuelta * Math.pow(Math.max(0.5, rs.precio), elast * 0.6) * (0.65 + 0.35 * Math.min(1, cobTrafico)) * (1 + bonusOps * 0.3) * (o.golpe.factor < 1 ? o.golpe.factor : 1), 0, 0.95);
    const vuelta = Math.min(Math.floor(viajes), poisson(az, viajes * pVuelta));
    const tarifa = tarifaViaje(p, e, o, r);
    const ingContrato = contratos.length > 0 && pedidos > 0 ? contratos.reduce((s, k) => s + k.tarifa * k.volumen, 0) / Math.max(0.01, contratos.reduce((s, k) => s + k.volumen, 0)) * (propiosContrato + tercerizados) : 0;
    const ingSueltos = sueltos * tarifa * rs.precio;
    const ingVuelta = vuelta * tarifa * rs.precio * 0.85;
    const kmRuta = viajes * 2 * r.km;
    rs.semana = { viajes, contrato: propiosContrato, sueltos, vueltaCargada: vuelta, tercerizados, incumplidos, ingresos: redondear(ingContrato + ingSueltos + ingVuelta), km: kmRuta };
    // Contratos: cuánto cumpliste y cobro a su plazo.
    for (const k of contratos) {
      const parte = pedidos > 0 ? (propiosContrato + tercerizados) / pedidos : 1;
      k.cumplimiento = k.cumplimiento * 0.85 + parte * 0.15;
      const monto = redondear(k.tarifa * k.volumen * (pedidos > 0 ? (propiosContrato + tercerizados) / Math.max(0.01, contratos.reduce((s, x) => s + x.volumen, 0)) : 0));
      if (monto > 0) vender(p, e, monto, `Viajes para ${k.cliente} (${r.nombre})`, { plazoSemanas: Math.max(1, k.plazoCobro - Math.round(bonusCargo(e, 'finanzas') * 2)), origen: 'clientes' });
    }
    const sueltosMonto = redondear(ingSueltos + ingVuelta);
    if (sueltosMonto > 0) vender(p, e, sueltosMonto, `Viajes sueltos en ${r.nombre} (${formatoNumero(sueltos + vuelta, 0)})`, { plazoSemanas: 4, origen: 'clientes' });
    if (tercerizados > 0) {
      const costoF = redondear(tercerizados * (ingContrato / Math.max(0.01, propiosContrato + tercerizados)) * 0.93);
      gastar(p, e, 'costoVentas', costoF, `Fleteros para ${formatoNumero(tercerizados, 1)} viajes en ${r.nombre}`, { plazoSemanas: 3 });
      otros += costoF;
    }
    // Costos de los viajes propios: combustible, peajes y mantenimiento.
    const fuel = redondear(kmRuta * camion.consumo * litro * D.ajusteSegmento[e.segmento].costo);
    const peajes = redondear(viajes * desdeUSD(p, e.pais, r.peajesUSD, 'logistica'));
    let mantR = 0;
    if (camiones.length > 0 && kmRuta > 0) {
      const kmC = kmRuta / camiones.length;
      for (const v of camiones) {
        v.usoSemana = kmC;
        v.uso += kmC;
        mantR += kmC * mantenimientoUnidad(p, e, o, v);
      }
    }
    combustible += fuel;
    mant += mantR;
    otros += peajes;
    peajesTot += peajes;
    ventas += rs.semana.ingresos;
    km += kmRuta;
    vacios += (viajes - vuelta) * r.km;
    viajesTot += viajes + tercerizados;
    incumplidosTot += incumplidos;
  }
  if (combustible > 0) gastar(p, e, 'costoVentas', combustible, 'Gasoil', {});
  if (mant > 0) gastar(p, e, 'costoVentas', redondear(mant), 'Mantenimiento y cubiertas', { iva: true, plazoSemanas: 2 });
  if (peajesTot > 0) gastar(p, e, 'costoVentas', redondear(peajesTot), 'Peajes', { iva: true });
  if (incumplidosTot > 0.5 && pedidosContrato > 0) {
    sucesos.push({ tipo: 'alerta', titulo: 'No llegaste a cumplir con los contratos', texto: `Faltaron ${formatoNumero(incumplidosTot, 0)} viajes de los ${formatoNumero(pedidosContrato, 0)} que pedían tus clientes. Si se repite, se van. Sumá camiones a esas rutas o activá los fleteros.`, frena: false });
  }

  // Marca: las bolsas de cargas y las visitas.
  const poblacion = rutasCargaDatos(e.pais).reduce((s, r) => s + r.cargasSemana, 0) * 30;
  let alcance = 0;
  for (const c of D.canales) {
    const ef = efectoCanal(p, e, c, poblacion, 1);
    alcance += (ef.contactos / poblacion) * c.construyeMarca;
  }
  actualizarConocimiento(e, alcance + (viajesTot / poblacion) * 0.5, 0.01);

  // Contratos nuevos: los consigue ventas (y vos, al principio).
  if (o.buscarContratos && o.rutasCarga.length > 0) {
    const vend = capacidadArea(p, e, 'comercial', bonusCargo(e, 'comercial')).valor + 0.25;
    const econ = efectoEconomia(p.mundo.paises[e.pais], D.sensibilidad.economia);
    const media = vend * 0.09 * econ * (0.5 + o.reputacion / 100) * Math.pow(o.precioContratos / 1.04, -7) * (0.6 + e.marketing.conocimiento) * o.golpe.factor;
    const capacidad = o.rutasCarga.reduce((s, rs) => s + activos.filter((v) => v.destino === rs.id).length * viajesPorCamion(rutaCargaDatos(e.pais, rs.id), bonusOps), 0);
    const comprometido = o.contratos.reduce((s, k) => s + k.volumen, 0);
    for (let i = poisson(az, media); i > 0; i--) {
      const rs = o.rutasCarga[Math.floor(entre(az, 0, o.rutasCarga.length)) % o.rutasCarga.length];
      const r = rutaCargaDatos(e.pais, rs.id);
      const volumen = Math.max(1, Math.round(entre(az, 0.6, 3.4) * (r.km < 600 ? 1.6 : 1)));
      if (!o.fleteros && comprometido + volumen > capacidad * 1.05) break;
      const tarifa = redondear(desdeUSD(p, e.pais, (D.tarifaKmUSD?.[e.pais] ?? 1.5) * (r.km + KM_CARGA_DESCARGA) * D.ajusteSegmento[e.segmento].precio, 'logistica') * (0.5 + 0.5 * o.tarifaMercado) * o.precioContratos * (1 + bonusCargo(e, 'comercial') * 0.04));
      const cliente = CLIENTES_CARGAS[Math.floor(entre(az, 0, CLIENTES_CARGAS.length)) % CLIENTES_CARGAS.length];
      o.contratos.push({ id: nuevoId(p, 'ctr'), cliente, rutaId: r.id, volumen, tarifa, semanaInicio: p.semana, semanaFin: p.semana + 52, cumplimiento: 1, plazoCobro: e.cliente === 'agro' ? 4 : 8 });
      sucesos.push({ tipo: 'empresa', titulo: `Contrato con ${cliente}`, texto: `${formatoNumero(volumen)} viaje${volumen > 1 ? 's' : ''} por semana en ${r.nombre} por un año, a ${formatoMoneda(tarifa, moneda)} cada uno. Pagan a ${e.cliente === 'agro' ? 30 : 60} días.`, frena: false });
      break;
    }
  }
  // Vencimientos y bajas por incumplimiento.
  for (const k of [...o.contratos]) {
    const r = rutaCargaDatos(e.pais, k.rutaId);
    const sinRuta = !o.rutasCarga.some((x) => x.id === k.rutaId);
    if (k.cumplimiento < 0.75 && entre(az, 0, 1) < 0.08) {
      o.contratos = o.contratos.filter((x) => x.id !== k.id);
      o.reputacion = limitar(o.reputacion - 4, 0, 100);
      sucesos.push({ tipo: 'alerta', titulo: `${k.cliente} cortó el contrato`, texto: `No le cumpliste con los viajes en ${r.nombre}: busca otro transportista.`, frena: false });
      continue;
    }
    if (p.semana >= k.semanaFin || sinRuta) {
      o.contratos = o.contratos.filter((x) => x.id !== k.id);
      const renueva = !sinRuta && entre(az, 0, 1) < limitar(0.35 + (k.cumplimiento - 0.85) * 2 + (o.reputacion - 50) / 100 + bonusCargo(e, 'comercial') * 0.2, 0.05, 0.9);
      if (renueva) {
        const nueva = redondear(desdeUSD(p, e.pais, (D.tarifaKmUSD?.[e.pais] ?? 1.5) * (r.km + KM_CARGA_DESCARGA) * D.ajusteSegmento[e.segmento].precio, 'logistica') * (0.5 + 0.5 * o.tarifaMercado) * o.precioContratos);
        o.contratos.push({ ...k, id: nuevoId(p, 'ctr'), tarifa: nueva, semanaInicio: p.semana, semanaFin: p.semana + 52 });
        sucesos.push({ tipo: 'empresa', titulo: `${k.cliente} renovó`, texto: `Otro año de ${formatoNumero(k.volumen)} viajes por semana, a ${formatoMoneda(nueva, moneda)} cada uno.`, frena: false });
      } else if (!sinRuta) {
        sucesos.push({ tipo: 'empresa', titulo: `Terminó el contrato con ${k.cliente}`, texto: 'No renovó: esos camiones vuelven a buscar viajes sueltos.', frena: false });
      }
    }
  }

  const cumplido = pedidosContrato > 0 ? 1 - incumplidosTot / pedidosContrato : 1;
  const semanaATiempo = limitar(0.96 - (1 - cumplido) * 0.5 - (o.mantenimiento === 'correctivo' ? 0.03 : 0) + bonusOps * 0.02, 0.4, 0.995);
  o.aTiempo = o.aTiempo * 0.85 + semanaATiempo * 0.15;
  const calidad = 40 + (o.aTiempo - 0.8) * 150 + bonusOps * 8 + (o.mantenimiento === 'preventivo' ? 3 : 0);
  o.reputacion = limitar(o.reputacion + (calidad - o.reputacion) * 0.02, 0, 100);

  o.semana = { ventas, unidades: viajesTot, km, vacios, capacidad: 0, demorados: incumplidosTot, aTiempo: semanaATiempo, costoVariable: combustible + redondear(mant) + otros };
  o.mesActual.combustible += combustible;
  o.mesActual.mantenimiento += redondear(mant);
  o.mesActual.otrosVariables += otros;
  o.mesActual.unidades += viajesTot;
  o.mesActual.km += km;
  o.mesActual.vacios += vacios;
  void moneda;
  return sucesos;
}

const CLIENTES_CARGAS = ['Molinos del Oeste', 'Frigorífico La Pradera', 'Química del Paraná', 'Cerealera San Martín', 'Bebidas Cumbre', 'Supermercados Norte', 'Papelera Austral', 'Aceitera Los Robles', 'Cementos del Centro', 'Alimentos Ombú', 'Autopartes Delta', 'Textil Mirador'];

// ---------------- Paquetería ----------------

/** Precio de lista por paquete (tiendas chicas, zona base), sin tu factor de precio. */
export function precioPaqueteBase(p: EstadoPartida, e: Empresa, o: EstadoLogistica): Centavos {
  const D = RUBRO_PAQUETERIA;
  void o;
  return redondear(desdeUSD(p, e.pais, (D.precioPaqueteUSD?.[e.pais] ?? 5) * D.ajusteSegmento[e.segmento].precio * (e.modelo === 'mismoDia' ? 1 + (D.recargoMismoDia ?? 0.5) : 1), 'logistica'));
}

/** Parte de los paquetes de la ciudad que cae en las zonas que cubrís. */
export function coberturaZonas(e: Empresa, o: EstadoLogistica): number {
  const zs = zonasDatos(e.pais);
  const total = zs.reduce((s, z) => s + z.paquetesDia, 0);
  const act = o.zonas.filter((z) => z.activa).reduce((s, z) => s + zonaDatos(e.pais, z.id).paquetesDia, 0);
  return total > 0 ? act / total : 0;
}

/** Paquetes por día que te mandan hoy las tiendas (antes de la temporada). */
export function paquetesBaseDia(e: Empresa, o: EstadoLogistica): { chicas: number; grandes: number } {
  const cob = coberturaZonas(e, o);
  return { chicas: o.tiendas * o.paquetesTienda * cob, grandes: o.contratos.reduce((s, k) => s + k.volumen, 0) * cob };
}

/** Capacidad de una camioneta en la zona: paradas por jornada × paquetes por parada (densidad). */
export function capacidadCamioneta(e: Empresa, zona: DatosZonaReparto, paquetesZona: number): { porParada: number; capacidad: number; paradasHora: number } {
  const cam = RUBRO_PAQUETERIA.vehiculos[0];
  const mismoDia = e.modelo === 'mismoDia';
  const densidad = paquetesZona / Math.max(1, zona.paquetesDia);
  const porParada = (1.15 + 0.65 * Math.min(1, densidad / 0.12)) * (mismoDia ? 0.85 : 1);
  const paradasHora = zona.paradasHora * (1 + 0.1 * bonusCargo(e, 'operaciones') + 0.08 * bonusCargo(e, 'tecnologia')) * (mismoDia ? 0.85 : 1);
  return { porParada, capacidad: Math.min(cam.capacidad, 9 * paradasHora * porParada), paradasHora };
}

function semanaPaqueteria(p: EstadoPartida, e: Empresa, o: EstadoLogistica, az: EstadoAzar): Suceso[] {
  const D = RUBRO_PAQUETERIA;
  const C = D.centro!;
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const f = fechaDe(p);
  const ep = p.mundo.paises[e.pais];
  const cam = D.vehiculos[0];
  const dias = cam.usoSemanaMax;
  const est = factorPaquetes(e.pais, f.mes, f.semanaDelMes);
  const econ = efectoEconomia(ep, D.sensibilidad.economia);
  const litro = precioLitro(p, e, o);

  // Ampliación del centro en obra.
  if (o.ampliacion.semanas > 0 && --o.ampliacion.semanas <= 0) {
    o.capacidadCentro += o.ampliacion.paquetes;
    sucesos.push({ tipo: 'empresa', titulo: 'Terminó la ampliación del centro', texto: `Ahora clasificás hasta ${formatoNumero(o.capacidadCentro)} paquetes por día.`, frena: false });
    o.ampliacion = { paquetes: 0, semanas: 0 };
  }

  const base = paquetesBaseDia(e, o);
  const baseTotal = base.chicas + base.grandes;
  const totalDia = baseTotal * est.factor * (0.85 + 0.15 * econ) * o.golpe.factor;
  const parteChicas = baseTotal > 0 ? base.chicas / baseTotal : 1;

  // Centro de distribución: lo que no se clasifica sale tarde.
  area(e, 'deposito').objetivo = Math.max(1, Math.ceil(Math.max(baseTotal * 1.1, est.factor > 1.3 ? totalDia * 0.9 : 0) / C.paquetesPorOperario) - (areaDelFundador(p, e)?.area === 'deposito' ? 1 : 0));
  const capOperarios = (capacidadArea(p, e, 'deposito', bonusCargo(e, 'operaciones')).valor + 0.2) * C.paquetesPorOperario;
  const capCentro = Math.min(o.capacidadCentro, capOperarios);
  const procesados = Math.min(totalDia, capCentro);
  const tardeCentro = totalDia - procesados;

  // Repartidores: uno por camioneta.
  const activas = vehiculosActivos(o);
  area(e, 'repartidores').objetivo = o.vehiculos.length;
  const cobRep = activas.length > 0 ? limitar(capacidadArea(p, e, 'repartidores').valor / activas.length, 0, 1) : 1;
  const paro = o.paro > 0;

  const zonasAct = o.zonas.filter((z) => z.activa);
  const pesoTotal = zonasAct.reduce((s, z) => s + zonaDatos(e.pais, z.id).paquetesDia, 0);
  const precioChica = redondear(precioPaqueteBase(p, e, o) * o.precioPaquete);
  const volGrandes = o.contratos.reduce((s, k) => s + k.volumen, 0);
  const tarifaGrandes = volGrandes > 0 ? o.contratos.reduce((s, k) => s + k.tarifa * k.volumen, 0) / volGrandes : 0;
  let ventasChicas = 0;
  let ventasGrandes = 0;
  let flexTot = 0;
  let costoFlex = 0;
  let demorados = 0;
  let km = 0;
  let combustible = 0;
  let mant = 0;
  let paquetes = 0;
  for (const v of o.vehiculos) v.usoSemana = 0;
  for (const zs of o.zonas) {
    zs.semana = semanaZonaVacia();
    if (!zs.activa) continue;
    const z = zonaDatos(e.pais, zs.id);
    const V = pesoTotal > 0 ? procesados * z.paquetesDia / pesoTotal : 0;
    const cap = capacidadCamioneta(e, z, V);
    const vans = activas.filter((v) => v.destino === zs.id);
    const capPropia = paro ? 0 : vans.length * cap.capacidad * cobRep;
    const propios = Math.min(V, capPropia);
    const resto = V - propios;
    const flex = o.fleteros ? resto : 0;
    const tarde = resto - flex;
    const jornadas = cap.capacidad > 0 ? propios / cap.capacidad : 0;
    const kmDia = (propios / Math.max(0.5, cap.porParada)) * z.kmParada + 25 * jornadas;
    zs.semana = { paquetes: V * dias, propios: propios * dias, flex: flex * dias, demorados: (tarde + (pesoTotal > 0 ? tardeCentro * z.paquetesDia / pesoTotal : 0)) * dias, porParada: cap.porParada, capacidadCamioneta: cap.capacidad, camionetas: vans.length };
    // Cobro: lo que se entrega (aunque sea tarde) se cobra.
    const entregados = V * dias;
    ventasChicas += entregados * parteChicas * precioChica * z.recargo;
    ventasGrandes += entregados * (1 - parteChicas) * tarifaGrandes * z.recargo;
    costoFlex += flex * dias * desdeUSD(p, e.pais, (D.flexPaqueteUSD?.[e.pais] ?? 4) * z.recargo, 'logistica');
    flexTot += flex * dias;
    demorados += zs.semana.demorados;
    paquetes += entregados;
    const kmSem = kmDia * dias;
    km += kmSem;
    combustible += kmSem * cam.consumo * litro;
    if (vans.length > 0) {
      for (const v of vans) {
        v.usoSemana = (jornadas * dias) / vans.length;
        v.uso += kmSem / vans.length;
        mant += (kmSem / vans.length) * mantenimientoUnidad(p, e, o, v);
      }
    }
  }
  // Lo que el centro no llegó a clasificar también sale tarde (y se cobra igual).
  if (tardeCentro > 0 && pesoTotal <= 0) demorados += tardeCentro * dias;
  const ventas = redondear(ventasChicas + ventasGrandes);
  if (ventasChicas > 0) vender(p, e, redondear(ventasChicas), `Envíos de tiendas (${formatoNumero(paquetes * parteChicas, 0)} paquetes)`, { plazoSemanas: 2, origen: 'clientes' });
  if (ventasGrandes > 0) vender(p, e, redondear(ventasGrandes), `Envíos de grandes tiendas (${formatoNumero(paquetes * (1 - parteChicas), 0)} paquetes)`, { plazoSemanas: Math.max(2, 4 - Math.round(bonusCargo(e, 'comercial'))), origen: 'clientes' });
  if (costoFlex > 0) gastar(p, e, 'costoVentas', redondear(costoFlex), `Repartidores por paquete (${formatoNumero(flexTot, 0)} paquetes)`, { plazoSemanas: 1 });
  if (combustible > 0) gastar(p, e, 'costoVentas', redondear(combustible), 'Combustible de las camionetas', {});
  if (mant > 0) gastar(p, e, 'costoVentas', redondear(mant), 'Mantenimiento de las camionetas', { iva: true, plazoSemanas: 2 });
  const devoluciones = redondear(paquetes * desdeUSD(p, e.pais, 0.12, 'logistica'));
  if (devoluciones > 0) gastar(p, e, 'costoVentas', devoluciones, 'Paquetes perdidos, rotos y reclamos', {});

  const total = totalDia * dias;
  const aTiempoSem = total > 0 ? limitar(0.975 - demorados / total - (o.mantenimiento === 'correctivo' ? 0.01 : 0) + bonusCargo(e, 'operaciones') * 0.01, 0.3, 0.995) : o.aTiempo;
  o.aTiempo = o.aTiempo * 0.7 + aTiempoSem * 0.3;
  if (est.factor > 1.4 && demorados > total * 0.1) {
    sucesos.push({ tipo: 'alerta', titulo: `${est.motivo}: no das abasto`, texto: `Esta semana salieron tarde ${formatoNumero(demorados, 0)} de ${formatoNumero(total, 0)} paquetes. Las tiendas lo notan: sumá camionetas, activá los repartidores por paquete o ampliá el centro.`, frena: false });
  }
  for (const k of o.contratos) k.cumplimiento = k.cumplimiento * 0.85 + aTiempoSem * 0.15;

  // Marca y tiendas chicas: llegan si te conocen, si llegás a tiempo y por el precio; se van si fallás.
  const zs = zonasDatos(e.pais);
  const mercadoTiendas = zs.reduce((s, z) => s + z.paquetesDia, 0) * 0.35 / 12;
  let alcance = 0;
  for (const c of D.canales) {
    const ef = efectoCanal(p, e, c, mercadoTiendas, 1);
    alcance += (ef.contactos / mercadoTiendas) * c.construyeMarca;
  }
  actualizarConocimiento(e, alcance + (o.tiendas / mercadoTiendas) * 0.01, 0.01);
  const cob = coberturaZonas(e, o);
  const atr = Math.exp((o.reputacion - 60) / 25) * Math.pow(Math.max(0.4, o.precioPaquete), D.elasticidad[e.segmento]) * (0.15 + e.marketing.conocimiento) * cob;
  const altas = poisson(az, mercadoTiendas * 0.0022 * atr * econ * (e.cliente === 'pymes' ? 1.3 : 0.8) + capacidadArea(p, e, 'comercial', bonusCargo(e, 'comercial')).valor * 0.25);
  const pBaja = 0.004 + Math.max(0, 0.95 - aTiempoSem) * 0.1 + Math.max(0, o.precioPaquete - 1) * 0.015;
  const bajas = Math.min(o.tiendas, poisson(az, o.tiendas * pBaja));
  o.tiendas = Math.max(0, o.tiendas + altas - bajas);
  // El tamaño de cada tienda acompaña el crecimiento de las ventas por internet.
  o.paquetesTienda = limitar(o.paquetesTienda * (1 + 0.06 / 52), 8, 30);

  // Grandes tiendas: las consiguen los vendedores (y quieren puntualidad).
  const vend = capacidadArea(p, e, 'comercial', bonusCargo(e, 'comercial')).valor;
  if (vend > 0.2 && cob >= 0.4) {
    const media = vend * 0.035 * econ * Math.exp((o.reputacion - 60) / 20) * Math.pow(Math.max(0.4, o.precioPaquete), D.elasticidad[e.segmento]) * (e.cliente === 'grandes' ? 1.5 : 1) * limitar((o.aTiempo - 0.85) * 8, 0, 1.2);
    if (poisson(az, media) > 0) {
      const volumen = Math.round(entre(az, 150, 1_400) * (e.pais === 'US' ? 1.2 : 0.8));
      const tarifa = redondear(precioPaqueteBase(p, e, o) * o.precioPaquete * 0.76);
      const cliente = GRANDES_TIENDAS[Math.floor(entre(az, 0, GRANDES_TIENDAS.length)) % GRANDES_TIENDAS.length];
      o.contratos.push({ id: nuevoId(p, 'ctr'), cliente, rutaId: '', volumen, tarifa, semanaInicio: p.semana, semanaFin: p.semana + 52, cumplimiento: o.aTiempo, plazoCobro: 4 });
      sucesos.push({ tipo: 'empresa', titulo: `${cliente} te da sus envíos`, texto: `Unos ${formatoNumero(volumen)} paquetes por día a ${formatoMoneda(tarifa, moneda)} cada uno (un 24% menos que la lista), por un año. Exigen que el 95% llegue a tiempo.`, frena: false });
    }
  }
  for (const k of [...o.contratos]) {
    if (k.cumplimiento < 0.9 && entre(az, 0, 1) < 0.04) {
      o.contratos = o.contratos.filter((x) => x.id !== k.id);
      o.reputacion = limitar(o.reputacion - 3, 0, 100);
      sucesos.push({ tipo: 'alerta', titulo: `${k.cliente} se lleva sus envíos`, texto: `Llegaban tarde demasiados paquetes. Perdés unos ${formatoNumero(k.volumen)} por día.`, frena: false });
      continue;
    }
    if (p.semana >= k.semanaFin) {
      o.contratos = o.contratos.filter((x) => x.id !== k.id);
      if (entre(az, 0, 1) < limitar(0.4 + (k.cumplimiento - 0.93) * 6 + bonusCargo(e, 'comercial') * 0.2 - Math.max(0, o.precioPaquete - 1), 0.05, 0.92)) {
        const tarifa = redondear(precioPaqueteBase(p, e, o) * o.precioPaquete * 0.76);
        o.contratos.push({ ...k, id: nuevoId(p, 'ctr'), tarifa, volumen: Math.round(k.volumen * entre(az, 0.9, 1.3)), semanaInicio: p.semana, semanaFin: p.semana + 52 });
        sucesos.push({ tipo: 'empresa', titulo: `${k.cliente} renovó`, texto: `Otro año con sus envíos, a ${formatoMoneda(tarifa, moneda)} por paquete.`, frena: false });
      } else {
        sucesos.push({ tipo: 'empresa', titulo: `${k.cliente} no renovó`, texto: `Se fue con otra empresa de envíos: perdés unos ${formatoNumero(k.volumen)} paquetes por día.`, frena: false });
      }
    }
  }
  const calidad = 40 + (o.aTiempo - 0.85) * 220 + bonusCargo(e, 'operaciones') * 6;
  o.reputacion = limitar(o.reputacion + (calidad - o.reputacion) * 0.03, 0, 100);

  const costoVar = redondear(combustible + mant + costoFlex + devoluciones);
  o.semana = { ventas, unidades: paquetes, km, vacios: 0, capacidad: capCentro * dias, demorados, aTiempo: aTiempoSem, costoVariable: costoVar };
  o.mesActual.combustible += redondear(combustible);
  o.mesActual.mantenimiento += redondear(mant);
  o.mesActual.otrosVariables += redondear(costoFlex + devoluciones);
  o.mesActual.unidades += paquetes;
  o.mesActual.km += km;
  o.mesActual.capacidad += demorados;
  return sucesos;
}

const GRANDES_TIENDAS = ['Tienda Mundo Hogar', 'Moda Norte Online', 'Electro Rápido', 'Mercado Barrial', 'Juguetería Planeta', 'Deportes Cumbre', 'Farmacia Online Sol', 'Libros y Más', 'Belleza Ya', 'Tecnología Faro'];

// ---------------- Aerolínea ----------------

/** Tarifa del mercado en la ruta hoy (por tramo), sin tu factor. */
export function tarifaRuta(p: EstadoPartida, e: Empresa, r: DatosRutaAerea): Centavos {
  const aj = RUBRO_AEROLINEA.ajusteSegmento[e.segmento];
  // (Las tarifas de todos siguen al mercado: economía, combustible, crisis. Tu precio es relativo a eso.)
  return redondear(desdeUSD(p, e.pais, r.tarifaUSD * aj.precio * (e.modelo === 'lowcost' ? 0.82 : 1), 'logistica') * op(e).tarifaMercado);
}

/** Pasajeros por semana y por sentido que quieren volar la ruta hoy (todas las aerolíneas). */
export function demandaRuta(p: EstadoPartida, e: Empresa, o: EstadoLogistica, r: DatosRutaAerea): { pasajeros: number; pasos: string[] } {
  const f = fechaDe(p);
  const ep = p.mundo.paises[e.pais];
  const temp = factorTemporada(e.pais, r.temporada, f.mes);
  const econ = efectoEconomia(ep, RUBRO_AEROLINEA.sensibilidad.economia);
  const pax = r.pasajerosSemana * temp * econ * o.golpe.factor;
  return {
    pasajeros: pax,
    pasos: [
      `Pasajeros por semana en cada sentido (todas las aerolíneas): ${formatoNumero(r.pasajerosSemana)}`,
      `× temporada (${formatoNumero(temp, 2)})`,
      `× economía (${formatoNumero(econ, 2)})`,
      o.golpe.factor !== 1 ? `× ${o.golpe.motivo.toLowerCase()} (${formatoNumero(o.golpe.factor, 2)})` : '',
      `= ${formatoNumero(pax, 0)}`,
    ].filter(Boolean),
  };
}

/** Parte de los pasajeros de la ruta que te elige: tus vuelos contra los de los rivales, servicio, precio y cuánto te conocen. */
export function parteRuta(e: Empresa, o: EstadoLogistica, rs: RutaAereaEstado, r: DatosRutaAerea, vuelos: number): number {
  const elast = RUBRO_AEROLINEA.elasticidad[e.segmento];
  // Los que viajan por trabajo eligen por horario: las frecuencias pesan más cuanto más negocios tiene la ruta.
  const alfa = 1 + 0.2 * r.negocios;
  // (Un pasaje se parece mucho a otro: el precio pesa muchísimo y el servicio, algo.)
  const calidad = limitar(Math.exp((o.reputacion - 60) / 40), 0.6, 1.5) * (e.modelo === 'tradicional' ? 1.08 : 1);
  const precio = Math.pow(Math.max(0.4, rs.precio), elast);
  // (Los pasajes se comparan en buscadores: que te conozcan pesa menos que en otros rubros.)
  const conoc = 0.7 + e.marketing.conocimiento * 0.5;
  const nuestro = Math.pow(Math.max(0, vuelos), alfa) * calidad * precio * conoc;
  // Los rivales vuelan lo que la ruta llena (aviones de ~130 asientos al 80%), menos donde hay poca competencia.
  const vuelosRivales = (r.pasajerosSemana / 104) * Math.min(1, r.rivales / 1.5);
  const rivales = Math.pow(vuelosRivales, alfa) * (r.lowCost && e.modelo !== 'lowcost' ? 1.15 : 1);
  return nuestro / (nuestro + rivales + 1);
}

/** Horas de vuelo que tenés por tipo de avión esta semana (los alquilados con tripulación y los propios con tripulación). */
export function horasDisponibles(p: EstadoPartida, e: Empresa, o: EstadoLogistica): Record<string, { horas: number; acmi: number; propias: number; aviones: number }> {
  const res: Record<string, { horas: number; acmi: number; propias: number; aviones: number }> = {};
  const propios = o.vehiculos.filter((v) => v.propiedad !== 'acmi' && v.taller <= 0);
  const necTrip = propios.reduce((s, v) => s + vehiculoDatos(e, v.tipo).personal, 0);
  const necTec = propios.reduce((s, v) => s + (vehiculoDatos(e, v.tipo).tecnicos ?? 5), 0);
  const cobTrip = necTrip > 0 ? limitar(capacidadArea(p, e, 'tripulacion').valor / necTrip, 0, 1) : 1;
  const cobTec = necTec > 0 ? limitar(capacidadArea(p, e, 'tecnicos').valor / necTec + 0.15, 0, 1) : 1;
  for (const v of o.vehiculos) {
    if (v.taller > 0) continue;
    const x = (res[v.tipo] ??= { horas: 0, acmi: 0, propias: 0, aviones: 0 });
    const h = horasDe(e, v.tipo) * (o.paro > 0 ? 0 : 1);
    x.aviones++;
    if (v.propiedad === 'acmi') {
      x.acmi += h;
      x.horas += h;
    } else {
      const hp = h * Math.min(cobTrip, cobTec);
      x.propias += hp;
      x.horas += hp;
    }
  }
  return res;
}

function semanaAerolinea(p: EstadoPartida, e: Empresa, o: EstadoLogistica, az: EstadoAzar): Suceso[] {
  const D = RUBRO_AEROLINEA;
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const f = fechaDe(p);
  const litro = precioLitro(p, e, o);

  // Certificado propio en trámite.
  if (o.certificado === 'tramite' && --o.semanasCertificado <= 0) {
    o.certificado = 'propio';
    o.semanasCertificado = 0;
    gastar(p, e, 'gastosGenerales', redondear(deUSD(p, e.pais, (D.certificado?.costoUSD[e.pais] ?? 2_000_000) * 0.4)), 'Certificado de explotación: inspecciones finales y vuelos de prueba', { iva: true });
    sucesos.push({ tipo: 'logro', titulo: 'Tenés certificado de explotación propio', texto: 'Ya podés alquilar aviones sin tripulación (o comprarlos) y volar con tus pilotos y técnicos: la hora de vuelo sale mucho más barata. Los aviones alquilados con tripulación los podés devolver.', frena: true });
  }

  // Personal: tripulaciones y técnicos según los aviones propios; aeropuertos según las salidas.
  const propios = o.vehiculos.filter((v) => v.propiedad !== 'acmi');
  area(e, 'tripulacion').objetivo = propios.reduce((s, v) => s + vehiculoDatos(e, v.tipo).personal, 0);
  area(e, 'tecnicos').objetivo = propios.reduce((s, v) => s + (vehiculoDatos(e, v.tipo).tecnicos ?? 5), 0) + (o.certificado === 'tramite' ? 3 : 0);
  const salidasPlan = o.rutasAereas.reduce((s, rs) => s + rs.frecuencias * 2, 0);
  area(e, 'aeropuertos').objetivo = Math.max(2, Math.ceil(salidasPlan / 9));
  const cobAero = limitar((capacidadArea(p, e, 'aeropuertos').valor + 0.5) / Math.max(1, salidasPlan / 9), 0, 1.2);

  // Programa: si las horas pedidas superan las que tenés, se cancelan vuelos.
  const disp = horasDisponibles(p, e, o);
  const pedidas: Record<string, number> = {};
  for (const rs of o.rutasAereas) pedidas[rs.avion] = (pedidas[rs.avion] ?? 0) + rs.frecuencias * 2 * rutaAereaDatos(e.pais, rs.id).horas;
  const escala: Record<string, number> = {};
  const programado: Record<string, number> = {};
  const vendido: Record<string, number> = {};
  let utilizacion = 0;
  let horasTot = 0;
  for (const [tipo, h] of Object.entries(pedidas)) {
    const d = disp[tipo]?.horas ?? 0;
    escala[tipo] = h > 0 ? Math.min(1, d / h) : 1;
    // Los aviones que todavía no llegaron no cancelan vuelos (esos vuelos no se vendieron), pero sí se venden
    // pasajes por adelantado para cuando lleguen. Los que están en el taller sí cancelan.
    const enCamino = o.vehiculos.filter((v) => v.tipo === tipo && v.taller > 0 && v.uso === 0).reduce((s, v) => s + horasDe(e, v.tipo), 0);
    const enTaller = o.vehiculos.filter((v) => v.tipo === tipo && v.taller > 0 && v.uso > 0).reduce((s, v) => s + horasDe(e, v.tipo), 0);
    vendido[tipo] = h > 0 ? Math.min(1, (d + enTaller) / h) : 1;
    programado[tipo] = h > 0 ? Math.min(1, (d + enTaller + enCamino) / h) : 1;
    utilizacion = Math.max(utilizacion, d > 0 ? h / d : h > 0 ? 2 : 0);
  }
  // Puntualidad: un programa apretado, poco personal en tierra, invierno y el mantenimiento correctivo la bajan.
  const invierno = e.pais === 'AR' ? [5, 6, 7].includes(f.mes) : [11, 0, 1].includes(f.mes);
  const aTiempoSem = limitar(0.9 - Math.max(0, utilizacion - 0.85) * 0.6 - Math.max(0, 1 - cobAero) * 0.2 - (invierno ? 0.03 : 0) - (o.mantenimiento === 'correctivo' ? 0.03 : 0) + bonusCargo(e, 'operaciones') * 0.04 + entre(az, -0.02, 0.02), 0.4, 0.98);

  const comercial = capacidadArea(p, e, 'comercial', bonusCargo(e, 'comercial')).valor;
  const rendimiento = 1 + Math.min(0.06, comercial * 0.02) + bonusCargo(e, 'comercial') * 0.04;
  let ventas = 0;
  let pax = 0;
  let asientos = 0;
  let combustible = 0;
  let acmi = 0;
  let reservas = 0;
  let tasas = 0;
  let porPax = 0;
  let cancelados = 0;
  let plan = 0;
  const horasAcmiTipo: Record<string, number> = {};
  for (const v of o.vehiculos) v.usoSemana = 0;
  for (const rs of o.rutasAereas) {
    const r = rutaAereaDatos(e.pais, rs.id);
    const av = vehiculoDatos(e, rs.avion);
    const vuelos = Math.floor(rs.frecuencias * (escala[rs.avion] ?? 0) + 1e-9);
    const cancel = Math.max(0, Math.floor(rs.frecuencias * (vendido[rs.avion] ?? 0) + 1e-9) - vuelos);
    cancelados += cancel;
    const asientosR = vuelos * av.capacidad;
    const dem = demandaRuta(p, e, o, r).pasajeros;
    const parte = parteRuta(e, o, rs, r, vuelos);
    const quieren = dem * parte;
    // Por sentido: los asientos que se venden (algo de gente no se presenta: ya pagó).
    const ida = Math.min(asientosR * 0.98, poisson(az, quieren));
    const vuelta = Math.min(asientosR * 0.98, poisson(az, quieren));
    const paxR = ida + vuelta;
    const ocup = asientosR > 0 ? paxR / (2 * asientosR) : 0;
    // Gestión de ingresos: con el avión lleno se venden los últimos asientos más caros; vacío, se rematan.
    const tarifa = tarifaRuta(p, e, r) * rs.precio * (0.86 + 0.24 * ocup * ocup) * (1 + 0.15 * r.negocios) * rendimiento * (e.modelo === 'lowcost' ? 1.14 : 1);
    const ingresos = redondear(paxR * tarifa);
    const horas = vuelos * 2 * r.horas;
    const fuel = redondear(horas * av.consumo * litro * (e.segmento === 'premium' ? 1.02 : 1));
    const tasa = redondear(vuelos * 2 * tasasSalida(p, e, r, av));
    const costoPax = redondear(paxR * desdeUSD(p, e.pais, (D.costoPasajeroUSD?.[e.pais] ?? 10) + (e.modelo === 'tradicional' ? 3 : 0) + (e.segmento === 'premium' ? 4 : 0), 'logistica'));
    plan += rs.frecuencias * (programado[rs.avion] ?? 0) * 2 * av.capacidad * Math.max(0.55, rs.ocupacion) * tarifaRuta(p, e, r) * rs.precio;
    rs.ocupacion = vuelos > 0 ? rs.ocupacion * 0.75 + ocup * 0.25 : rs.ocupacion;
    // Horas: primero vuelan los propios (más baratos por hora), el resto los alquilados con tripulación.
    const dt = disp[rs.avion];
    const parteAcmi = dt && dt.horas > 0 ? dt.acmi / dt.horas : 1;
    horasAcmiTipo[rs.avion] = (horasAcmiTipo[rs.avion] ?? 0) + horas * parteAcmi;
    const horasPropias = horas * (1 - parteAcmi);
    const costoAcmi = redondear(horas * parteAcmi * deUSD(p, e.pais, av.acmiHoraUSD ?? 2_000));
    const reservaMant = redondear(horasPropias * deUSD(p, e.pais, av.mantenimientoUSD * (1 + 0.03 * edadPromedio(o, rs.avion)) * (o.mantenimiento === 'preventivo' ? 1.1 : 0.9)));
    rs.semana = { vuelos, asientos: asientosR * 2, pasajeros: paxR, demanda: quieren * 2, tarifaMedia: redondear(tarifa), ingresos, costo: fuel + tasa + costoPax + costoAcmi + reservaMant, cancelados: cancel };
    ventas += ingresos;
    pax += paxR;
    asientos += asientosR * 2;
    combustible += fuel;
    tasas += tasa;
    porPax += costoPax;
    acmi += costoAcmi;
    reservas += reservaMant;
    horasTot += horas;
  }
  // Uso de cada avión (para el desgaste) y horas de los alquilados.
  for (const [tipo, x] of Object.entries(disp)) {
    const h = (pedidas[tipo] ?? 0) * (escala[tipo] ?? 0);
    const avs = o.vehiculos.filter((v) => v.tipo === tipo && v.taller <= 0);
    for (const v of avs) {
      v.usoSemana = x.aviones > 0 ? h / x.aviones : 0;
      v.uso += v.usoSemana;
    }
  }
  o.horasAcmiMes += Object.values(horasAcmiTipo).reduce((s, h) => s + h, 0);
  if (ventas > 0) vender(p, e, ventas, `Pasajes (${formatoNumero(pax, 0)} pasajeros)`, { comision: 0.025 });
  // Los pasajes se cobran semanas antes de volar: la plata de los que todavía no volaron es un pasivo.
  // (Se venden con unas 4 semanas de anticipación, también antes del primer vuelo.)
  const objetivoAnticipos = redondear(Math.max(ventas, plan) * 1.12 * 4);
  const delta = redondear((objetivoAnticipos - o.anticipos) * 0.35);
  if (delta > 0) {
    mover(e.libro, p.semana, 'Pasajes vendidos para vuelos de las próximas semanas', 'caja', 'ingresosDiferidos', delta);
    o.anticipos += delta;
  } else if (delta < 0) {
    const baja = Math.min(-delta, Math.max(0, e.libro.saldos.caja), o.anticipos);
    if (baja > 0) {
      mover(e.libro, p.semana, 'Vuelos ya cobrados que salieron esta semana', 'ingresosDiferidos', 'caja', baja);
      o.anticipos -= baja;
    }
  }
  if (combustible > 0) gastar(p, e, 'costoVentas', combustible, 'Combustible de aviación', {});
  if (acmi > 0) gastar(p, e, 'costoVentas', acmi, 'Aviones alquilados con tripulación (por hora de vuelo)', { plazoSemanas: 2 });
  if (reservas > 0) gastar(p, e, 'costoVentas', reservas, 'Reservas de mantenimiento de motores y trenes', { plazoSemanas: 2 });
  if (tasas > 0) gastar(p, e, 'costoVentas', tasas, 'Tasas de aterrizaje, navegación y atención en tierra', { iva: true, plazoSemanas: 2 });
  if (porPax > 0) gastar(p, e, 'costoVentas', porPax, 'Reservas, cobros, seguridad y atención a pasajeros', { iva: true });
  if (cancelados > 0) {
    const reembolso = redondear(cancelados * 2 * 70 * desdeUSD(p, e.pais, 40, 'logistica'));
    gastar(p, e, 'otrosGastos', reembolso, `Reubicación y reintegros por ${cancelados} vuelos cancelados`, {});
    sucesos.push({ tipo: 'alerta', titulo: `Cancelaste ${cancelados} vuelo${cancelados > 1 ? 's' : ''}`, texto: 'No alcanzan los aviones (o las tripulaciones) para el programa: los pasajeros se reubican y se enojan. Bajá las frecuencias o sumá aviones.', frena: false });
  }

  // Marca: buscadores, campañas y convenios.
  const poblacion = rutasAereasDatos(e.pais).reduce((s, r) => s + r.pasajerosSemana, 0) * 4;
  let alcance = 0;
  for (const c of D.canales) {
    const ef = efectoCanal(p, e, c, poblacion, 1);
    alcance += (ef.contactos / poblacion) * c.construyeMarca;
  }
  actualizarConocimiento(e, alcance + (pax / poblacion) * 0.25, 0.012);

  o.aTiempo = o.aTiempo * 0.8 + aTiempoSem * 0.2;
  const calidad = D.ajusteSegmento[e.segmento].calidadEsperada - 6 + (o.aTiempo - 0.82) * 120 + (e.modelo === 'tradicional' ? 4 : -2) - (cancelados > 0 ? 6 : 0);
  o.reputacion = limitar(o.reputacion + (calidad - o.reputacion) * 0.03, 0, 100);
  const costoVar = combustible + acmi + reservas + tasas + porPax;
  o.semana = { ventas, unidades: pax, km: horasTot, vacios: asientos - pax, capacidad: asientos, demorados: cancelados, aTiempo: aTiempoSem, costoVariable: costoVar };
  o.mesActual.combustible += combustible;
  o.mesActual.mantenimiento += reservas + acmi;
  o.mesActual.otrosVariables += tasas + porPax;
  o.mesActual.unidades += pax;
  o.mesActual.km += horasTot;
  o.mesActual.vacios += asientos - pax;
  o.mesActual.capacidad += asientos;
  void moneda;
  return sucesos;
}

function edadPromedio(o: EstadoLogistica, tipo: string): number {
  const vs = o.vehiculos.filter((v) => v.tipo === tipo);
  return vs.length > 0 ? vs.reduce((s, v) => s + v.edad, 0) / vs.length : 0;
}

// ---------------- Semana (lo común) ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const D = datosLog(e);
  const ep = p.mundo.paises[e.pais];
  const sucesos: Suceso[] = [];
  // Combustible: sube y baja con el petróleo (vuelve despacio a su nivel).
  o.combustible = limitar(Math.exp(Math.log(o.combustible) * 0.985 + D.volatilidadCombustible * normal(az)), 0.5, 2.5);
  if (o.cobertura.semanas > 0 && --o.cobertura.semanas <= 0) {
    sucesos.push({ tipo: 'alerta', titulo: 'Se venció el precio fijo del combustible', texto: 'Desde ahora pagás el combustible al precio del día. Lo podés volver a fijar.', frena: false });
  }
  // Tarifas del mercado: con la economía y el combustible (los transportistas trasladan una parte).
  const objetivo = 1 + 0.18 * ep.ciclo + 0.3 * (o.combustible - 1) + (o.golpe.factor < 1 ? (o.golpe.factor - 1) * 0.5 : 0);
  o.tarifaMercado = limitar(o.tarifaMercado + (objetivo - o.tarifaMercado) * 0.08 + 0.008 * normal(az), 0.6, 1.7);

  sucesos.push(...(e.rubro === 'cargas' ? semanaCargas(p, e, o, az) : e.rubro === 'paqueteria' ? semanaPaqueteria(p, e, o, az) : semanaAerolinea(p, e, o, az)));
  sucesos.push(...semanaVehiculos(p, e, o, az));

  if (o.paro > 0) o.paro--;
  if (o.golpe.semanas > 0 && --o.golpe.semanas <= 0) {
    o.golpe = { factor: 1, semanas: 0, motivo: '' };
    sucesos.push({ tipo: 'mercado', titulo: 'El mercado se normaliza', texto: 'Pasó el golpe: la demanda vuelve a lo de siempre.', frena: false });
  }
  o.siniestros = o.siniestros.filter((s) => p.semana - s < 52);
  o.mesActual.ventas += o.semana.ventas;
  o.mesActual.aTiempo = o.aTiempo;
  return sucesos;
}

/** Desgaste, roturas, accidentes y vehículos que llegan. */
function semanaVehiculos(p: EstadoPartida, e: Empresa, o: EstadoLogistica, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const aerolinea = e.rubro === 'aerolinea';
  const preventivo = o.mantenimiento === 'preventivo';
  const moralChoferes = e.rubro === 'aerolinea' ? 70 : area(e, e.rubro === 'cargas' ? 'choferes' : 'repartidores').moral;
  for (const v of [...o.vehiculos]) {
    const d = vehiculoDatos(e, v.tipo);
    v.edad += 1 / 52;
    if (v.taller > 0) {
      v.taller--;
      if (v.taller === 0 && v.uso === 0 && p.semana - v.semanaAlta < 30) sucesos.push({ tipo: 'empresa', titulo: `Llegó ${v.nombre}`, texto: aerolinea ? 'Ya está listo para volar.' : 'Ya está listo para salir a trabajar.', frena: false });
      continue;
    }
    const usoRel = limitar(v.usoSemana / d.usoSemanaMax, 0, 1.3);
    // Estado: el preventivo lo mantiene cerca de lo que permite la edad; el correctivo lo deja gastarse.
    if (v.propiedad === 'acmi') v.estado = 85;
    else if (preventivo) v.estado = limitar(v.estado + (100 - 2.2 * v.edad - v.estado) * 0.08, 20, 100);
    else v.estado = limitar(v.estado - 0.35 * usoRel * (1 + v.edad / 12), 5, 100);
    if (v.propiedad === 'acmi' || usoRel <= 0) continue;
    const pRotura = (aerolinea ? 0.004 : 0.006) + (aerolinea ? 0.03 : 0.07) * Math.pow((100 - v.estado) / 100, 2) * usoRel * (preventivo ? 0.6 : 1);
    if (entre(az, 0, 1) < pRotura) {
      const semanas = aerolinea ? Math.round(entre(az, 1, 4)) : Math.round(entre(az, 1, 3));
      const costoUSD = (aerolinea ? 70_000 : e.rubro === 'cargas' ? 4_500 : 1_200) * (1 + v.edad / 10) * entre(az, 0.6, 1.6);
      const costo = redondear(deUSD(p, e.pais, costoUSD));
      gastar(p, e, 'otrosGastos', costo, `Reparación de ${v.nombre}`, { iva: true, plazoSemanas: 2 });
      o.mesActual.mantenimiento += costo;
      v.taller = semanas;
      v.estado = Math.max(v.estado, 75);
      o.siniestros.push(p.semana);
      sucesos.push({ tipo: 'alerta', titulo: `Se rompió ${v.nombre}`, texto: `${semanas} semana${semanas > 1 ? 's' : ''} en el taller y ${formatoMoneda(costo, moneda)} de reparación.${preventivo ? '' : ' Con mantenimiento preventivo se rompería menos.'}`, frena: false });
      continue;
    }
    // Accidentes en la ruta (los aviones van por eventos aparte).
    if (!aerolinea) {
      const pAcc = (e.rubro === 'cargas' ? 0.0016 : 0.0009) * usoRel * (preventivo ? 1 : 1.5) * (1.4 - moralChoferes / 150) * (v.estado < 40 ? 1.5 : 1);
      if (entre(az, 0, 1) < pAcc) {
        const grave = entre(az, 0, 1) < 0.1;
        const deducible = redondear(deUSD(p, e.pais, (e.rubro === 'cargas' ? 15_000 : 4_000) * (grave ? 2 : 1)));
        gastar(p, e, 'otrosGastos', deducible, `Accidente de ${v.nombre}: franquicia del seguro y daños`, { plazoSemanas: 2 });
        o.mesActual.accidentes++;
        o.siniestros.push(p.semana);
        o.reputacion = limitar(o.reputacion - (grave ? 6 : 2), 0, 100);
        if (grave) {
          // Destrucción total: el seguro paga lo que valía (y, si era de leasing, lo cubre).
          if (v.bienId) {
            const libros = e.bienes.find((b) => b.id === v.bienId);
            const valor = libros ? redondear(precioVehiculo(p, e, valorVehiculoUSD(e, v)) * 0.9) : 0;
            const librosNeto = libros ? libros.costo - Math.min(libros.costo, Math.floor(libros.costo / libros.vidaMeses) * libros.mesesUsados) : 0;
            venderBien(p, e, v.bienId, librosNeto > 0 ? valor / librosNeto : 0);
          }
          o.vehiculos = o.vehiculos.filter((x) => x.id !== v.id);
          sucesos.push({ tipo: 'alerta', titulo: `Accidente grave: ${v.nombre} quedó destruido`, texto: `El chofer está bien. El seguro paga lo que valía${v.propiedad === 'leasing' ? ' (y cancela el leasing)' : ''}; vos pagás la franquicia (${formatoMoneda(deducible, moneda)}). Tus clientes se enteran.`, frena: true });
        } else {
          v.taller = Math.round(entre(az, 2, 6));
          sucesos.push({ tipo: 'alerta', titulo: `Accidente de ${v.nombre}`, texto: `Nadie salió herido. ${v.taller} semanas de taller y ${formatoMoneda(deducible, moneda)} de franquicia.`, frena: false });
        }
      }
    }
  }
  return sucesos;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const D = datosLog(e);
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  // Lo fijo de cada vehículo: seguro y leasing (en dólares).
  let seguros = 0;
  let leasing = 0;
  for (const v of o.vehiculos) {
    const d = vehiculoDatos(e, v.tipo);
    if (v.propiedad !== 'acmi') seguros += deUSD(p, e.pais, d.seguroMesUSD * (e.rubro === 'aerolinea' ? 1 : 0.8 + 0.2 * (v.estado < 50 ? 1.5 : 1)));
    if (v.propiedad === 'leasing') leasing += deUSD(p, e.pais, v.cuotaUSD);
  }
  if (seguros > 0) gastar(p, e, 'gastosGenerales', redondear(seguros), 'Seguros de la flota', { iva: true });
  if (leasing > 0) gastar(p, e, 'gastosGenerales', redondear(leasing), 'Cuotas de leasing', { iva: true });
  let intereses = 0;
  for (const v of o.vehiculos) {
    if (!v.prenda || v.prenda.meses <= 0) continue;
    intereses += v.prenda.interesMes;
    v.prenda.meses--;
  }
  if (intereses > 0) gastar(p, e, 'intereses', intereses, 'Intereses de las prendas de la flota', {});
  // Aviones alquilados con tripulación: se pagan las horas mínimas aunque no vuelen.
  if (e.rubro === 'aerolinea') {
    const minimas = o.vehiculos.filter((v) => v.propiedad === 'acmi').reduce((s, v) => s + (RUBRO_AEROLINEA.acmiHorasMinimasMes ?? 200) * (deUSD(p, e.pais, vehiculoDatos(e, v.tipo).acmiHoraUSD ?? 2_000)), 0);
    const pagadas = o.vehiculos.filter((v) => v.propiedad === 'acmi').length > 0 ? o.horasAcmiMes : 0;
    const prom = o.vehiculos.filter((v) => v.propiedad === 'acmi').reduce((s, v) => s + deUSD(p, e.pais, vehiculoDatos(e, v.tipo).acmiHoraUSD ?? 2_000), 0) / Math.max(1, o.vehiculos.filter((v) => v.propiedad === 'acmi').length);
    const faltante = redondear(minimas - pagadas * prom);
    if (faltante > 0) {
      gastar(p, e, 'costoVentas', faltante, 'Horas mínimas de los aviones alquilados que no volaron', { plazoSemanas: 2 });
      o.mesActual.mantenimiento += faltante;
    }
    o.horasAcmiMes = 0;
    const fijo = desdeUSD(p, e.pais, 25_000 + 4_000 * o.rutasAereas.length, 'servicios');
    gastar(p, e, 'gastosGenerales', redondear(fijo), 'Oficinas, mostradores en los aeropuertos y sistemas', { iva: true });
  } else if (e.rubro === 'paqueteria') {
    gastar(p, e, 'gastosGenerales', alquilerCentro(p, e, o), 'Alquiler del centro de distribución', { iva: true });
    gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 1_200 + 15 * o.vehiculos.length, 'software')), 'Sistema de ruteo, seguimiento y etiquetas', { iva: true });
  } else {
    gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 500 + 90 * o.vehiculos.length, 'servicios')), 'Rastreo satelital, playa de camiones y oficina', { iva: true });
  }

  const mov = e.libro.mes.movimientos;
  o.mesActual.ventas = -(mov.ventas ?? 0) + 0;
  o.mesActual.aTiempo = o.aTiempo;
  o.meses.push(o.mesActual);
  if (o.meses.length > 36) o.meses.shift();
  o.mesActual = mesVacio();

  // Competidores: precio, servicio y tamaño.
  const m = e.mercados[0];
  if (m) {
    const ult = o.meses[o.meses.length - 1];
    const tam = e.rubro === 'cargas' ? rutasCargaDatos(e.pais).reduce((s, r) => s + r.cargasSemana, 0) * 4.33 : e.rubro === 'paqueteria' ? zonasDatos(e.pais).reduce((s, z) => s + z.paquetesDia, 0) * 26 : rutasAereasDatos(e.pais).reduce((s, r) => s + r.pasajerosSemana * 2, 0) * 4.33;
    const nuestro = ult?.unidades ?? 0;
    m.participacion = limitar(nuestro / Math.max(1, tam), 0, 1);
    for (const c of competidoresActivos(m)) c.ventasSemana = (tam / 4.33) * c.participacion;
    const precioRel = e.rubro === 'cargas' ? (o.rutasCarga.length > 0 ? o.rutasCarga.reduce((s, r) => s + r.precio, 0) / o.rutasCarga.length : 1) : e.rubro === 'paqueteria' ? o.precioPaquete : o.rutasAereas.length > 0 ? o.rutasAereas.reduce((s, r) => s + r.precio, 0) / o.rutasAereas.length : 1;
    sucesos.push(...mesCompetidores(p, m, {
      precioRelativo: precioRel,
      calidad: o.reputacion,
      participacion: m.participacion,
      participacionHaceUnAnio: m.participacion,
      ventasSemanaUSDReferencia: e.rubro === 'aerolinea' ? 400_000 : e.rubro === 'paqueteria' ? 60_000 : 30_000,
    }, az, D.nombresCompetidores, D.calidadCompetidores, 0, e.pais === 'US' ? 5_000_000 : 1_000_000));
  }
  void moneda;
  return sucesos;
}

// ---------------- Acciones ----------------

/** Lo que cuesta sumar un vehículo hoy (lo que sale de la caja en el momento). */
export function costoAlta(p: EstadoPartida, e: Empresa, tipo: string, modo: string, financiado = false): { contado: Centavos; mensual: Centavos; texto: string } {
  const d = vehiculoDatos(e, tipo);
  if (modo === 'acmi') return { contado: depositoAcmi(p, e, tipo), mensual: deUSD(p, e.pais, (d.acmiHoraUSD ?? 2_000) * (RUBRO_AEROLINEA.acmiHorasMinimasMes ?? 200)), texto: `depósito de una semana de horas mínimas; después ${formatoMoneda(deUSD(p, e.pais, d.acmiHoraUSD ?? 2_000), monedaDe(e.pais))} por hora de vuelo` };
  if (modo === 'leasing') {
    const cuota = deUSD(p, e.pais, d.leasingMesUSD);
    const meses = e.rubro === 'aerolinea' ? 3 : 1;
    return { contado: cuota * meses, mensual: cuota, texto: `depósito de ${meses} cuota${meses > 1 ? 's' : ''}; después ${formatoMoneda(cuota, monedaDe(e.pais))} por mes` };
  }
  const precio = precioVehiculo(p, e, modo === 'usado' ? d.precioUsadoUSD : d.precioNuevoUSD);
  const total = redondear(precio * (1 + (PAISES_IVA[e.pais] ?? 0)));
  if (financiado && e.rubro !== 'aerolinea') return { contado: redondear(total * ANTICIPO_PRENDA), mensual: redondear(total * (1 - ANTICIPO_PRENDA) / 36), texto: `30% al contado y 36 cuotas de ${formatoMoneda(redondear(total * (1 - ANTICIPO_PRENDA) / 36), monedaDe(e.pais))} (más intereses)` };
  return { contado: total, mensual: 0, texto: 'al contado (más IVA)' };
}

const PAISES_IVA: Record<PaisId, number> = { AR: 0.21, US: 0 };

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const D = datosLog(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  void az;
  switch (a.tipo) {
    case 'mantenimiento': {
      if (a.politica !== 'preventivo' && a.politica !== 'correctivo') return { ok: false, mensaje: 'Política desconocida.' };
      o.mantenimiento = a.politica;
      return { ok: true, mensaje: a.politica === 'preventivo' ? 'Mantenimiento preventivo: cuesta más por km, pero se rompe menos y hay menos accidentes.' : 'Mantenimiento correctivo: se arregla lo que se rompe. Más barato por km, pero más roturas, más días parados y más riesgo.' };
    }
    case 'cobertura': {
      if (typeof a.activo !== 'boolean') return { ok: false, mensaje: 'Falta si fijás el precio o no.' };
      if (a.activo === false) {
        o.cobertura = { semanas: 0, precio: 1 };
        return { ok: true, mensaje: 'Sin precio fijo: el combustible se paga al precio del día.' };
      }
      const prima = D.primaCobertura - bonusCargo(e, 'finanzas') * 0.02;
      o.cobertura = { semanas: 26, precio: o.combustible * (1 + prima) };
      return { ok: true, mensaje: `Fijaste el combustible por 26 semanas, ${formatoPorcentaje(prima, 0)} arriba del precio de hoy. Si sube, no te afecta; si baja, pagás de más.` };
    }
    case 'fleteros': {
      o.fleteros = a.activo === true;
      if (e.rubro === 'paqueteria') return { ok: true, mensaje: o.fleteros ? 'Lo que tus camionetas no llegan a repartir lo llevan repartidores que cobran por paquete (más caro, pero llega).' : 'Sin repartidores por paquete: lo que no llegás a repartir sale tarde.' };
      return { ok: true, mensaje: o.fleteros ? 'Los viajes de contrato que tus camiones no llegan a hacer los llevan fleteros (te quedás con un 7%).' : 'Sin fleteros: si no llegás con tus camiones, el viaje no se hace y el cliente se enoja.' };
    }
    case 'comprarVehiculo': {
      const tipo = typeof a.vehiculo === 'string' ? a.vehiculo : D.vehiculos[0].id;
      if (!D.vehiculos.some((v) => v.id === tipo)) return { ok: false, mensaje: 'Vehículo desconocido.' };
      const modo = String(a.modo ?? 'usado');
      if (e.rubro === 'aerolinea') {
        if (modo !== 'acmi' && o.certificado !== 'propio') return { ok: false, mensaje: 'Sin certificado de explotación propio solo podés alquilar aviones con tripulación.' };
        if (modo !== 'acmi' && modo !== 'leasing' && modo !== 'nuevo' && modo !== 'usado') return { ok: false, mensaje: 'Modo desconocido.' };
      } else if (modo !== 'nuevo' && modo !== 'usado' && modo !== 'leasing') return { ok: false, mensaje: 'Modo desconocido.' };
      const financiado = a.financiado === true && e.rubro !== 'aerolinea' && (modo === 'nuevo' || modo === 'usado');
      const c = costoAlta(p, e, tipo, modo, financiado);
      if (e.libro.saldos.caja < c.contado) return { ok: false, mensaje: `No alcanza la caja: necesitás ${formatoMoneda(c.contado, moneda)} (${c.texto}).` };
      const destino = typeof a.destino === 'string' ? a.destino : e.rubro === 'cargas' ? o.rutasCarga[0]?.id ?? null : e.rubro === 'paqueteria' ? o.zonas.find((z) => z.activa)?.id ?? null : null;
      const llegada = e.rubro === 'aerolinea' ? (modo === 'acmi' ? 4 : modo === 'leasing' ? 10 : 16) : modo === 'nuevo' || modo === 'leasing' ? 3 : 1;
      const propiedad: VehiculoLogistica['propiedad'] = modo === 'acmi' ? 'acmi' : modo === 'leasing' ? 'leasing' : 'propio';
      const v = nuevoVehiculo(p, e, o, tipo, propiedad, modo === 'usado', destino, llegada);
      o.vehiculos.push(v);
      if (propiedad === 'propio') pagarVehiculo(p, e, v, modo === 'usado', financiado);
      else mover(e.libro, p.semana, `Depósito: ${v.nombre}`, 'depositos', 'caja', c.contado, 'inversion');
      return { ok: true, mensaje: `${v.nombre}: ${modo === 'acmi' ? 'alquilado con tripulación' : modo === 'leasing' ? 'en leasing' : modo === 'usado' ? 'comprado usado' : 'comprado nuevo'}${financiado ? ' en cuotas' : ''}. Llega en ${llegada} semana${llegada > 1 ? 's' : ''}.` };
    }
    case 'venderVehiculo': {
      const v = o.vehiculos.find((x) => x.id === a.id);
      if (!v) return { ok: false, mensaje: 'Vehículo desconocido.' };
      if (v.propiedad === 'propio') {
        const b = e.bienes.find((x) => x.id === v.bienId);
        const valor = redondear(precioVehiculo(p, e, valorVehiculoUSD(e, v)) / (e.pais === 'AR' && e.rubro === 'aerolinea' ? 1.15 : 1));
        const libros = b ? b.costo - Math.min(b.costo, Math.floor(b.costo / b.vidaMeses) * b.mesesUsados) : 0;
        const cobrado = v.bienId && libros > 0 ? venderBien(p, e, v.bienId, valor / libros) : 0;
        if (!b && valor > 0) mover(e.libro, p.semana, `Venta de ${v.nombre}`, 'caja', 'otrosGastos', valor, 'inversion');
        o.vehiculos = o.vehiculos.filter((x) => x.id !== v.id);
        return { ok: true, mensaje: `Vendiste ${v.nombre} por ${formatoMoneda(b ? cobrado : valor, moneda)}.` };
      }
      if (v.propiedad === 'leasing') {
        const meses = p.semana - v.semanaAlta < 156 ? 3 : 1;
        const multa = redondear(deUSD(p, e.pais, v.cuotaUSD) * meses);
        gastar(p, e, 'otrosGastos', multa, `Devolución anticipada del leasing de ${v.nombre}`, {});
        o.vehiculos = o.vehiculos.filter((x) => x.id !== v.id);
        return { ok: true, mensaje: `Devolviste ${v.nombre}: ${formatoMoneda(multa, moneda)} de penalidad (${meses} cuota${meses > 1 ? 's' : ''}).` };
      }
      const dep = Math.min(e.libro.saldos.depositos ?? 0, depositoAcmi(p, e, v.tipo));
      if (dep > 0) mover(e.libro, p.semana, `Devolución del depósito de ${v.nombre}`, 'caja', 'depositos', dep, 'inversion');
      o.vehiculos = o.vehiculos.filter((x) => x.id !== v.id);
      return { ok: true, mensaje: `Devolviste ${v.nombre} a su dueño y recuperaste el depósito.` };
    }
    case 'asignar': {
      const v = o.vehiculos.find((x) => x.id === a.id);
      if (!v) return { ok: false, mensaje: 'Vehículo desconocido.' };
      const destino = a.destino == null || a.destino === '' ? null : String(a.destino);
      if (destino && e.rubro === 'cargas' && !o.rutasCarga.some((r) => r.id === destino)) return { ok: false, mensaje: 'Primero abrí esa ruta.' };
      if (destino && e.rubro === 'paqueteria' && !o.zonas.some((z) => z.id === destino && z.activa)) return { ok: false, mensaje: 'Primero empezá a repartir en esa zona.' };
      v.destino = destino;
      return { ok: true, mensaje: destino ? `${v.nombre} trabaja en ${e.rubro === 'cargas' ? rutaCargaDatos(e.pais, destino).nombre : zonaDatos(e.pais, destino).nombre}.` : `${v.nombre} queda parado.` };
    }
    case 'abrirRuta': {
      if (e.rubro !== 'cargas') return { ok: false, mensaje: 'Solo en cargas.' };
      const r = rutasCargaDatos(e.pais).find((x) => x.id === a.ruta);
      if (!r) return { ok: false, mensaje: 'Ruta desconocida.' };
      if (o.rutasCarga.some((x) => x.id === r.id)) return { ok: false, mensaje: 'Ya trabajás en esa ruta.' };
      o.rutasCarga.push({ id: r.id, precio: 1, semana: semanaRutaCargaVacia() });
      return { ok: true, mensaje: `Abriste ${r.nombre}. Asignale camiones para empezar a tomar viajes.` };
    }
    case 'cerrarRuta': {
      if (e.rubro !== 'cargas') return { ok: false, mensaje: 'Solo en cargas.' };
      if (!o.rutasCarga.some((x) => x.id === a.ruta)) return { ok: false, mensaje: 'No trabajás en esa ruta.' };
      o.rutasCarga = o.rutasCarga.filter((x) => x.id !== a.ruta);
      for (const v of o.vehiculos) if (v.destino === a.ruta) v.destino = o.rutasCarga[0]?.id ?? null;
      const perdidos = o.contratos.filter((k) => k.rutaId === a.ruta).length;
      o.contratos = o.contratos.filter((k) => k.rutaId !== a.ruta);
      if (perdidos > 0) o.reputacion = limitar(o.reputacion - 3 * perdidos, 0, 100);
      return { ok: true, mensaje: `Dejaste la ruta${perdidos > 0 ? ` y ${perdidos} contrato${perdidos > 1 ? 's' : ''} (los clientes no quedan contentos)` : ''}.` };
    }
    case 'precioRuta': {
      const rs = o.rutasCarga.find((x) => x.id === a.ruta);
      const v = num('precio');
      if (!rs || !Number.isFinite(v)) return { ok: false, mensaje: 'Ruta o precio inválido.' };
      rs.precio = limitar(v, 0.7, 1.5);
      return { ok: true, mensaje: `Pedís ${formatoPorcentaje(rs.precio, 0)} de la tarifa del día en ${rutaCargaDatos(e.pais, rs.id).nombre}.` };
    }
    case 'contratos': {
      if (typeof a.activo === 'boolean') o.buscarContratos = a.activo;
      const v = num('precio');
      if (Number.isFinite(v)) o.precioContratos = limitar(v, 0.85, 1.4);
      return { ok: true, mensaje: o.buscarContratos ? `Buscás contratos nuevos a ${formatoPorcentaje(o.precioContratos, 0)} de la tarifa promedio.` : 'No buscás contratos nuevos.' };
    }
    case 'zona': {
      const zs = o.zonas.find((z) => z.id === a.zona);
      if (!zs) return { ok: false, mensaje: 'Zona desconocida.' };
      if (typeof a.activa !== 'boolean') return { ok: false, mensaje: 'Falta si la activás o no.' };
      if (!a.activa && o.zonas.filter((z) => z.activa).length <= 1) return { ok: false, mensaje: 'Tenés que repartir en al menos una zona.' };
      zs.activa = a.activa;
      if (!zs.activa) for (const v of o.vehiculos) if (v.destino === zs.id) v.destino = o.zonas.find((z) => z.activa)?.id ?? null;
      return { ok: true, mensaje: zs.activa ? `Empezás a repartir en ${zonaDatos(e.pais, zs.id).nombre}: asignale camionetas.` : `Dejás de repartir en ${zonaDatos(e.pais, zs.id).nombre}: las tiendas mandan menos paquetes.` };
    }
    case 'precioPaquete': {
      const v = num('factor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Precio inválido.' };
      o.precioPaquete = limitar(v, 0.6, 1.6);
      return { ok: true, mensaje: `Precio de lista: ${formatoMoneda(redondear(precioPaqueteBase(p, e, o) * o.precioPaquete), moneda)} por paquete (las grandes tiendas pagan un 24% menos).` };
    }
    case 'ampliarCentro': {
      if (e.rubro !== 'paqueteria') return { ok: false, mensaje: 'Solo en paquetería.' };
      if (o.ampliacion.semanas > 0) return { ok: false, mensaje: 'Ya hay una ampliación en obra.' };
      const paquetes = Math.round(limitar(num('paquetes'), 500, 20_000) / 500) * 500;
      if (!Number.isFinite(paquetes)) return { ok: false, mensaje: 'Cantidad inválida.' };
      const C = RUBRO_PAQUETERIA.centro!;
      const costo = redondear(desdeUSD(p, e.pais, C.ampliacionMilUSD * paquetes / 1000, 'obras'));
      if (e.libro.saldos.caja < costo * 0.5) return { ok: false, mensaje: `La ampliación cuesta ${formatoMoneda(costo, moneda)}: no alcanza la caja.` };
      comprarBien(p, e, `Ampliación del centro (${formatoNumero(paquetes)} paquetes por día más)`, costo, 96, { iva: true, plazoSemanas: 4 });
      o.ampliacion = { paquetes, semanas: C.semanasAmpliacion };
      return { ok: true, mensaje: `Ampliás el centro: ${formatoNumero(paquetes)} paquetes por día más en ${C.semanasAmpliacion} semanas (el alquiler sube con el tamaño).` };
    }
    case 'abrirRutaAerea': {
      if (e.rubro !== 'aerolinea') return { ok: false, mensaje: 'Solo en la aerolínea.' };
      const r = rutasAereasDatos(e.pais).find((x) => x.id === a.ruta);
      if (!r) return { ok: false, mensaje: 'Ruta desconocida.' };
      if (o.rutasAereas.some((x) => x.id === r.id)) return { ok: false, mensaje: 'Ya volás esa ruta.' };
      const avion = typeof a.avion === 'string' && D.vehiculos.some((v) => v.id === a.avion) ? a.avion : 'turbohelice';
      const frec = Math.round(limitar(Number.isFinite(num('frecuencias')) ? num('frecuencias') : 7, 1, 60));
      const lanzamiento = redondear(desdeUSD(p, e.pais, 30_000, 'servicios'));
      if (e.libro.saldos.caja < lanzamiento) return { ok: false, mensaje: `Abrir una ruta cuesta ${formatoMoneda(lanzamiento, moneda)} (permisos, mostradores y lanzamiento).` };
      gastar(p, e, 'marketing', lanzamiento, `Lanzamiento de la ruta ${r.nombre}`, { iva: true });
      o.rutasAereas.push(nuevaRutaAerea(p, r, avion, frec));
      return { ok: true, mensaje: `Abriste ${r.nombre}: ${frec} vuelos de ida y vuelta por semana.` };
    }
    case 'cerrarRutaAerea': {
      if (!o.rutasAereas.some((x) => x.id === a.ruta)) return { ok: false, mensaje: 'No volás esa ruta.' };
      o.rutasAereas = o.rutasAereas.filter((x) => x.id !== a.ruta);
      return { ok: true, mensaje: 'Dejaste de volar esa ruta: los pasajes vendidos se reubican.' };
    }
    case 'rutaAerea': {
      const rs = o.rutasAereas.find((x) => x.id === a.ruta);
      if (!rs) return { ok: false, mensaje: 'No volás esa ruta.' };
      if (Number.isFinite(num('frecuencias'))) rs.frecuencias = Math.round(limitar(num('frecuencias'), 1, 60));
      if (Number.isFinite(num('precio'))) rs.precio = limitar(num('precio'), 0.6, 1.6);
      if (typeof a.avion === 'string' && D.vehiculos.some((v) => v.id === a.avion)) rs.avion = a.avion;
      return { ok: true, mensaje: `${rutaAereaDatos(e.pais, rs.id).nombre}: ${rs.frecuencias} vuelos por semana con ${vehiculoDatos(e, rs.avion).nombre.toLowerCase()}, a ${formatoPorcentaje(rs.precio, 0)} de la tarifa del mercado.` };
    }
    case 'certificado': {
      if (e.rubro !== 'aerolinea') return { ok: false, mensaje: 'Solo en la aerolínea.' };
      if (o.certificado !== 'ajeno') return { ok: false, mensaje: o.certificado === 'tramite' ? 'El trámite ya está en curso.' : 'Ya tenés certificado propio.' };
      const C = RUBRO_AEROLINEA.certificado!;
      const costo = redondear(deUSD(p, e.pais, C.costoUSD[e.pais] * 0.6));
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Empezar el trámite cuesta ${formatoMoneda(costo, moneda)} (manuales, directores técnicos, simuladores y auditorías).` };
      gastar(p, e, 'gastosGenerales', costo, 'Certificado de explotación aérea: manuales, auditorías y directores técnicos', { iva: true });
      o.certificado = 'tramite';
      o.semanasCertificado = C.semanas[e.pais];
      return { ok: true, mensaje: `Empezó el trámite del certificado: unas ${C.semanas[e.pais]} semanas. Al final hay otro pago por las inspecciones.` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function ultimos(o: EstadoLogistica, n: number): MesLogistica[] {
  return o.meses.slice(-n);
}

function sumar(ms: MesLogistica[], k: keyof MesLogistica): number {
  return ms.reduce((s, m) => s + (m[k] as number), 0);
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = ultimos(o, 3);
  const ventas = sumar(ult, 'ventas');
  const fuel = sumar(ult, 'combustible');
  const mant = sumar(ult, 'mantenimiento');
  const otros = sumar(ult, 'otrosVariables');
  const unidades = sumar(ult, 'unidades');
  const km = sumar(ult, 'km');
  const edad = o.vehiculos.length > 0 ? o.vehiculos.reduce((s, v) => s + v.edad, 0) / o.vehiculos.length : 0;
  const siniestros = o.siniestros.length;
  const comunes = [
    metrica('edadFlota', e.rubro === 'aerolinea' ? 'Edad de la flota' : 'Edad de la flota', edad, 'numero', [
      `${formatoNumero(o.vehiculos.length)} ${e.rubro === 'aerolinea' ? 'aviones' : e.rubro === 'cargas' ? 'camiones' : 'camionetas'}: ${o.vehiculos.filter((v) => v.propiedad === 'propio').length} propios, ${o.vehiculos.filter((v) => v.propiedad === 'leasing').length} en leasing${e.rubro === 'aerolinea' ? `, ${o.vehiculos.filter((v) => v.propiedad === 'acmi').length} alquilados con tripulación` : ''}`,
      'Más años: más mantenimiento, más roturas y menos valor de reventa.',
      `Mantenimiento ${o.mantenimiento}.`,
    ], { decimales: 1, tono: edad > 12 ? 'alerta' : 'neutro' }),
    metrica('siniestros', 'Roturas y accidentes (12 meses)', siniestros, 'numero', ['Vehículos que se rompieron o chocaron en el último año.', 'Bajan con mantenimiento preventivo, flota nueva y choferes contentos.'], { termino: 'mantenimientoPreventivo', tono: siniestros > Math.max(2, o.vehiculos.length * 0.6) ? 'alerta' : 'neutro' }),
  ];
  if (e.rubro === 'cargas') {
    const vacios = sumar(ult, 'vacios');
    const costoKm = km > 0 ? (fuel + mant + otros) / km : 0;
    const ingresoKm = km > 0 ? ventas / km : 0;
    const trabajando = o.vehiculos.length > 0 ? o.vehiculos.filter((v) => v.usoSemana > 0).length / o.vehiculos.length : 0;
    return [
      metrica('kmVacios', 'Km vacíos', km > 0 ? vacios / km : 0, 'porcentaje', [`${formatoNumero(vacios)} km sin carga de ${formatoNumero(km)} km en los últimos 3 meses`, 'Es lo que más come el margen: el camión gasta lo mismo lleno que vacío.', 'Lo bajan un buen tráfico, rutas con carga en las dos puntas y cobrar lo del mercado en la vuelta.'], { termino: 'kmVacios', decimales: 0, tono: km > 0 && vacios / km > 0.35 ? 'alerta' : km > 0 && vacios / km < 0.2 ? 'bien' : 'neutro' }),
      metrica('ingresoKm', 'Ingreso por km', ingresoKm, 'dinero', [`Ventas ÷ km recorridos (últimos 3 meses)`, `Costo variable por km (combustible, mantenimiento, peajes, fleteros): ${formatoMoneda(redondear(costoKm), moneda)}`, 'A eso hay que sumarle choferes, seguros, leasing y la estructura.'], { moneda }),
      metrica('costoKm', 'Combustible por km', km > 0 ? fuel / km : 0, 'dinero', [`Litro hoy: ${formatoMoneda(precioLitro(p, e, o), moneda)}${o.cobertura.semanas > 0 ? ` (fijado por ${o.cobertura.semanas} semanas más)` : ' (al precio del día)'}`, `Un camión gasta ${formatoNumero(RUBRO_CARGAS.vehiculos[0].consumo * 100, 0)} litros cada 100 km.`], { moneda }),
      metrica('utilizacion', 'Camiones trabajando', trabajando, 'porcentaje', [`Camiones que hicieron viajes la última semana: ${o.vehiculos.filter((v) => v.usoSemana > 0).length} de ${o.vehiculos.length}`, 'Un camión parado igual paga chofer, seguro y cuota.'], { decimales: 0, tono: trabajando < 0.7 ? 'alerta' : 'neutro' }),
      metrica('contratos', 'Viajes de contrato', o.contratos.reduce((s, k) => s + k.volumen, 0), 'numero', o.contratos.map((k) => `${k.cliente}: ${k.volumen} por semana en ${rutaCargaDatos(e.pais, k.rutaId).nombre} (cumplido ${formatoPorcentaje(k.cumplimiento, 0)}, vence en ${Math.max(0, k.semanaFin - p.semana)} semanas)`).concat(['Precio fijo por un año: estabilidad, pero si la tarifa del día sube, te quedás atrás.'])),
      metrica('tarifaMercado', 'Tarifas del mercado', o.tarifaMercado, 'numero', ['1 = lo normal. Suben con la economía, la cosecha y el gasoil; bajan en las crisis.'], { decimales: 2 }),
      ...comunes,
    ];
  }
  if (e.rubro === 'paqueteria') {
    const dias = 26 * ult.length;
    const porDia = dias > 0 ? unidades / dias : 0;
    const zonasAct = o.zonas.filter((z) => z.activa && z.semana.propios > 0);
    const porParada = zonasAct.length > 0 ? zonasAct.reduce((s, z) => s + z.semana.porParada * z.semana.propios, 0) / zonasAct.reduce((s, z) => s + z.semana.propios, 0) : 0;
    const costoPaq = unidades > 0 ? (fuel + mant + otros) / unidades : 0;
    return [
      metrica('paquetesDia', 'Paquetes por día', porDia, 'numero', [`Promedio de los últimos 3 meses (${formatoNumero(unidades)} paquetes)`, `Tiendas chicas: ${formatoNumero(o.tiendas)} (unos ${formatoNumero(o.paquetesTienda, 0)} paquetes por día cada una)`, `Grandes tiendas: ${o.contratos.length}`, `El centro clasifica hasta ${formatoNumero(o.capacidadCentro)} por día${o.ampliacion.semanas > 0 ? ` (+${formatoNumero(o.ampliacion.paquetes)} en ${o.ampliacion.semanas} semanas)` : ''}`]),
      metrica('aTiempo', 'Entregas a tiempo', o.aTiempo, 'porcentaje', ['Paquetes que llegan el día prometido (promedio de las últimas semanas).', 'Bajan si faltan camionetas o repartidores, si el centro no da abasto o en los picos. Las grandes tiendas exigen 95%.'], { termino: 'aTiempo', decimales: 1, tono: o.aTiempo >= 0.95 ? 'bien' : o.aTiempo < 0.9 ? 'alerta' : 'neutro' }),
      metrica('porParada', 'Paquetes por parada', porParada, 'numero', ['Cuantos más paquetes tuyos haya en la misma cuadra, más rinde cada camioneta.', ...o.zonas.filter((z) => z.activa).map((z) => `${zonaDatos(e.pais, z.id).nombre}: ${formatoNumero(z.semana.porParada, 2)} por parada, hasta ${formatoNumero(z.semana.capacidadCamioneta, 0)} paquetes por camioneta`)], { decimales: 2 }),
      metrica('costoPaquete', 'Costo variable por paquete', costoPaq, 'dinero', ['Combustible, mantenimiento, repartidores por paquete y reclamos ÷ paquetes', 'Sin contar los sueldos de los repartidores propios, el alquiler y la estructura.'], { termino: 'ultimaMilla', moneda }),
      metrica('ingresoPaquete', 'Ingreso por paquete', unidades > 0 ? ventas / unidades : 0, 'dinero', [`Lista: ${formatoMoneda(redondear(precioPaqueteBase(p, e, o) * o.precioPaquete), moneda)} (zonas lejanas, más)`, 'Las grandes tiendas pagan 24% menos.'], { moneda }),
      ...comunes,
    ];
  }
  const asientos = sumar(ult, 'capacidad');
  const ocup = asientos > 0 ? unidades / asientos : 0;
  const costoTotal = ult.length > 0 ? estadoResultados(sumarMovimientos(e.historial.slice(-ult.length))) : null;
  const gastos = costoTotal ? costoTotal.ventas - costoTotal.ebitda : 0;
  const equilibrio = ventas > 0 && unidades > 0 && asientos > 0 ? limitar(gastos / (ventas / unidades) / asientos, 0, 2) : 0;
  const horas = sumar(ult, 'km');
  const avionesH = Object.values(horasDisponibles(p, e, o)).reduce((s, x) => s + x.horas, 0);
  return [
    metrica('ocupacion', 'Ocupación', ocup, 'porcentaje', [`${formatoNumero(unidades)} pasajeros en ${formatoNumero(asientos)} asientos (últimos 3 meses)`, `Para no perder plata hace falta llenar alrededor del ${formatoPorcentaje(equilibrio, 0)}.`, ...o.rutasAereas.map((r) => `${rutaAereaDatos(e.pais, r.id).nombre}: ${formatoPorcentaje(r.ocupacion, 0)}`)], { termino: 'factorOcupacion', decimales: 0, tono: equilibrio > 0 && ocup > equilibrio ? 'bien' : ocup > 0 && ocup < equilibrio ? 'alerta' : 'neutro' }),
    metrica('equilibrio', 'Ocupación de equilibrio', equilibrio, 'porcentaje', ['Gastos de los últimos 3 meses (sin amortizaciones) ÷ tarifa promedio ÷ asientos ofrecidos.', 'Lo típico en aerolíneas: 75% a 80%. Baja con aviones propios, más horas de vuelo por avión y tarifas mejores.'], { decimales: 0 }),
    metrica('tarifaMedia', 'Tarifa promedio', unidades > 0 ? ventas / unidades : 0, 'dinero', ['Lo que pagó en promedio cada pasajero por tramo.', 'Con el avión lleno se venden los últimos asientos más caros; vacío, se rematan.'], { moneda }),
    metrica('puntualidad', 'Puntualidad', o.aTiempo, 'porcentaje', ['Vuelos que salen a horario (promedio de las últimas semanas).', 'Baja con un programa apretado, poco personal en los aeropuertos, el invierno y el mantenimiento correctivo.'], { termino: 'aTiempo', decimales: 0, tono: o.aTiempo > 0.88 ? 'bien' : o.aTiempo < 0.78 ? 'alerta' : 'neutro' }),
    metrica('horasAvion', 'Horas de vuelo por avión', o.vehiculos.length > 0 ? horas / Math.max(1, ult.length * 4.33) / o.vehiculos.length : 0, 'numero', [`Horas voladas por semana por avión (últimos 3 meses). Disponibles esta semana: ${formatoNumero(avionesH, 0)} horas.`, 'Un avión que vuela más horas reparte su costo fijo entre más asientos.'], { decimales: 0 }),
    metrica('certificado', 'Certificado propio', o.certificado === 'propio' ? 1 : o.certificado === 'tramite' ? limitar(1 - o.semanasCertificado / Math.max(1, (RUBRO_AEROLINEA.certificado?.semanas[e.pais] ?? 65)), 0, 0.99) : 0, 'porcentaje', [o.certificado === 'propio' ? 'Certificado propio: podés alquilar aviones sin tripulación y volar con tu gente.' : o.certificado === 'tramite' ? `Trámite en curso: faltan ${o.semanasCertificado} semanas.` : 'Volás con aviones alquilados con tripulación (ACMI): caro por hora, pero sin trámites.'], { termino: 'certificadoAereo' }),
    ...comunes,
  ];
}

// ---------------- Valuación ----------------

/** Lo que valen los vehículos propios en el mercado de usados (moneda local). */
export function valorFlota(p: EstadoPartida, e: Empresa, o: EstadoLogistica): Centavos {
  return redondear(o.vehiculos.filter((v) => v.propiedad === 'propio').reduce((s, v) => s + precioVehiculo(p, e, valorVehiculoUSD(e, v)), 0) / (e.pais === 'AR' && e.rubro === 'aerolinea' ? 1.15 : 1));
}

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const ebitda = ult.length > 0 ? redondear((er.ebitda * 12) / ult.length) : 0;
  const pasos: string[] = [];
  const ar = e.pais === 'AR' ? 0.75 : 1;
  const humor = p.mundo.paises[e.pais].humorInversor;
  let mult = e.rubro === 'paqueteria' ? 6 : e.rubro === 'cargas' ? 5 : 4.5;
  pasos.push(e.rubro === 'paqueteria' ? 'Paquetería: ~6 veces el EBITDA (crece con las ventas por internet).' : e.rubro === 'cargas' ? 'Transporte de cargas: ~5 veces el EBITDA.' : 'Aerolínea: ~4,5 veces el EBITDA (el negocio más riesgoso del transporte).');
  if (e.rubro === 'cargas' && o.contratos.length > 0) {
    const parte = o.contratos.reduce((s, k) => s + k.volumen, 0) / Math.max(1, (o.meses.slice(-3).reduce((s, m) => s + m.unidades, 0) / Math.max(1, o.meses.slice(-3).length)) / 4.33);
    if (parte > 0.5) {
      mult += 0.5;
      pasos.push('Más de la mitad de los viajes con contrato: +0,5 veces.');
    }
  }
  if (e.rubro === 'paqueteria' && o.aTiempo > 0.95) {
    mult += 0.5;
    pasos.push('Entregás a tiempo más del 95%: +0,5 veces.');
  }
  if (e.rubro === 'aerolinea' && o.certificado === 'propio') {
    mult += 0.5;
    pasos.push('Certificado propio: +0,5 veces.');
  }
  mult *= humor * ar;
  pasos.push(`× humor de los inversores${ar < 1 ? ' y riesgo país' : ''} → ${formatoNumero(mult, 1)}`);
  pasos.push(`EBITDA anualizado: ${formatoMoneda(ebitda, moneda)}`);
  const porGanancia = redondear(Math.max(0, ebitda) * mult);
  const flota = valorFlota(p, e, o);
  const piso = Math.max(0, redondear(e.libro.saldos.caja + e.libro.saldos.deudaBancaria + e.libro.saldos.ingresosDiferidos + flota + (valorLibrosBienes(e) - 0) * 0));
  pasos.push(`Piso: caja, menos deuda${e.rubro === 'aerolinea' ? ' y pasajes cobrados por adelantado' : ''}, más lo que valen tus vehículos usados (${formatoMoneda(flota, moneda)}): ${formatoMoneda(piso, moneda)}`);
  const valor = Math.max(porGanancia, piso);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const n = o.vehiculos.length;
  const enUso = o.vehiculos.filter((v) => v.usoSemana > 0 && v.taller <= 0).length;
  const enTaller = o.vehiculos.filter((v) => v.taller > 0).length;
  const alerta = o.paro > 0 ? 'paroLogistica' : o.golpe.factor < 0.75 ? 'caeDemanda' : enTaller > 0 && enTaller >= Math.max(1, n / 3) ? 'taller' : null;
  if (e.rubro === 'aerolinea') {
    const etapa = n <= 1 ? 0 : n <= 3 ? 1 : n <= 8 ? 2 : n <= 20 ? 3 : 4;
    return {
      familia: 'logistica',
      etapa,
      lugar: ['Un avión alquilado y un mostrador', 'Una aerolínea chica', 'Hangar propio y varias rutas', 'Aerolínea regional', 'Una de las grandes del país'][etapa],
      personas: [
        { rol: 'tripulacion', cantidad: personas(area(e, 'tripulacion')), ocupacion: limitar(o.semana.km / Math.max(1, n * 60), 0, 1.2) },
        { rol: 'aeropuertos', cantidad: personas(area(e, 'aeropuertos')), ocupacion: 0.8 },
      ],
      vehiculos: n,
      vehiculosAfuera: enUso,
      actividad: o.semana.capacidad > 0 ? limitar(o.semana.unidades / o.semana.capacidad, 0, 1.2) : 0.1,
      luces: true,
      temporada: 'normal',
      alerta,
      tablero: [
        { etiqueta: 'Pasajeros/sem', valor: formatoNumero(o.semana.unidades, 0) },
        { etiqueta: 'Ocupación', valor: formatoPorcentaje(o.semana.capacidad > 0 ? o.semana.unidades / o.semana.capacidad : 0, 0) },
      ],
      extras: { rubro: 3, aviones: n, jets: o.vehiculos.filter((v) => v.tipo === 'jet').length, volando: enUso, taller: enTaller, rutas: o.rutasAereas.length, propio: o.certificado === 'propio' ? 1 : 0 },
    };
  }
  if (e.rubro === 'paqueteria') {
    const etapa = n <= 3 ? 0 : n <= 8 ? 1 : n <= 20 ? 2 : n <= 50 ? 3 : 4;
    const f = fechaDe(p);
    const pico = factorPaquetes(e.pais, f.mes, f.semanaDelMes).factor > 1.3;
    return {
      familia: 'logistica',
      etapa,
      lugar: ['Un galpón y unas camionetas', 'Reparto en varias zonas', 'Centro de distribución con cinta', 'Paquetería de toda la ciudad', 'La red de las grandes tiendas'][etapa],
      personas: [
        { rol: 'deposito', cantidad: personas(area(e, 'deposito')), ocupacion: limitar(o.semana.unidades / Math.max(1, o.semana.capacidad), 0, 1.3) },
        { rol: 'repartidores', cantidad: personas(area(e, 'repartidores')), ocupacion: 1 },
      ],
      vehiculos: n,
      vehiculosAfuera: enUso,
      actividad: limitar(o.semana.unidades / Math.max(1, o.semana.capacidad), 0.1, 1.3),
      luces: true,
      temporada: pico ? 'alta' : f.mes === 0 ? 'baja' : 'normal',
      alerta: alerta ?? (o.semana.demorados > o.semana.unidades * 0.1 ? 'demoras' : null),
      tablero: [
        { etiqueta: 'Paquetes/día', valor: formatoNumero(o.semana.unidades / 6, 0) },
        { etiqueta: 'A tiempo', valor: formatoPorcentaje(o.aTiempo, 0) },
      ],
      extras: { rubro: 2, camionetas: n, afuera: enUso, cinta: o.capacidadCentro >= 3_000 ? 1 : 0, paquetes: o.semana.unidades / 6, obra: o.ampliacion.semanas > 0 ? 1 : 0 },
    };
  }
  const etapa = n <= 1 ? 0 : n <= 4 ? 1 : n <= 12 ? 2 : n <= 30 ? 3 : 4;
  return {
    familia: 'logistica',
    etapa,
    lugar: ['Vos y un camión', 'Una playa con algunos camiones', 'Transporte con taller propio', 'Empresa de transporte regional', 'Una de las grandes del país'][etapa],
    personas: [
      { rol: 'choferes', cantidad: personas(area(e, 'choferes')), ocupacion: n > 0 ? enUso / n : 0 },
      { rol: 'trafico', cantidad: personas(area(e, 'trafico')), ocupacion: 0.8 },
    ],
    vehiculos: n,
    vehiculosAfuera: enUso,
    actividad: n > 0 ? enUso / n : 0,
    luces: true,
    temporada: 'normal',
    alerta,
    tablero: [
      { etiqueta: 'Viajes/sem', valor: formatoNumero(o.semana.unidades, 0) },
      { etiqueta: 'Km vacíos', valor: formatoPorcentaje(o.semana.km > 0 ? o.semana.vacios / o.semana.km : 0, 0) },
    ],
    extras: { rubro: 1, camiones: n, enRuta: enUso, taller: enTaller },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  return {
    unidades: m.unidades,
    km: m.km,
    vacios: m.km > 0 ? m.vacios / m.km : 0,
    ocupacion: m.capacidad > 0 && e.rubro === 'aerolinea' ? m.unidades / m.capacidad : 0,
    aTiempo: o.aTiempo,
    flota: o.vehiculos.length,
    participacion: e.mercados[0]?.participacion ?? 0,
    ventasUSD: aUSD(p, e.pais, m.ventas),
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  if (e.rubro === 'cargas') return { choferes: 1, trafico: limitar(o.vehiculos.length / 8 / Math.max(0.5, capacidadArea(p, e, 'trafico').valor), 0, 2), comercial: o.buscarContratos ? 0.8 : 0.3 };
  if (e.rubro === 'paqueteria') return { repartidores: 1, deposito: limitar(o.semana.unidades / 6 / Math.max(1, capacidadArea(p, e, 'deposito').valor * (RUBRO_PAQUETERIA.centro?.paquetesPorOperario ?? 450)), 0, 2), comercial: 0.8 };
  const salidas = o.rutasAereas.reduce((s, r) => s + r.frecuencias * 2, 0);
  return { tripulacion: 1, tecnicos: 1, aeropuertos: limitar(salidas / 9 / Math.max(0.5, capacidadArea(p, e, 'aeropuertos').valor), 0, 2), comercial: 0.8 };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ep = p.mundo.paises[e.pais];
  const f = fechaDe(p);
  return {
    cargas: e.rubro === 'cargas' ? 1 : 0,
    paqueteria: e.rubro === 'paqueteria' ? 1 : 0,
    aerolinea: e.rubro === 'aerolinea' ? 1 : 0,
    flota: o.vehiculos.length,
    trabajando: o.semana.unidades > 0 ? 1 : 0,
    combustible: o.combustible,
    cubierto: o.cobertura.semanas > 0 ? 1 : 0,
    correctivo: o.mantenimiento === 'correctivo' ? 1 : 0,
    edadFlota: o.vehiculos.length > 0 ? o.vehiculos.reduce((s, v) => s + v.edad, 0) / o.vehiculos.length : 0,
    contratos: o.contratos.length,
    moralChoferes: e.rubro === 'aerolinea' ? area(e, 'tripulacion').moral : area(e, e.rubro === 'cargas' ? 'choferes' : 'repartidores').moral,
    sueldoChoferes: e.rubro === 'aerolinea' ? area(e, 'tripulacion').nivelSueldo : area(e, e.rubro === 'cargas' ? 'choferes' : 'repartidores').nivelSueldo,
    aTiempo: o.aTiempo,
    rutasAereas: o.rutasAereas.length,
    certificadoPropio: o.certificado === 'propio' ? 1 : 0,
    acmi: o.vehiculos.filter((v) => v.propiedad === 'acmi').length,
    rutaSinLowCost: o.rutasAereas.some((r) => !rutaAereaDatos(e.pais, r.id).lowCost) ? 1 : 0,
    pico: factorPaquetes(e.pais, f.mes, f.semanaDelMes).factor > 1.3 ? 1 : 0,
    inflacionAlta: ep.inflacionAnual > 0.3 ? 1 : 0,
    esArgentina: e.pais === 'AR' ? 1 : 0,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  switch (efecto) {
    case 'combustible': {
      o.combustible = limitar(o.combustible * (1 + valor), 0.5, 2.5);
      return o.cobertura.semanas > 0 ? `Tenés el precio fijado por ${o.cobertura.semanas} semanas más: por ahora no te toca.` : `El combustible queda ${formatoPorcentaje(Math.abs(valor), 0)} ${valor > 0 ? 'más caro' : 'más barato'}.`;
    }
    case 'golpeLogistica': {
      const semanas = valor > 1 ? 10 : valor < 0.6 ? 20 : 12;
      o.golpe = { factor: valor, semanas, motivo: valor > 1 ? 'Más demanda' : 'Menos demanda' };
      return null;
    }
    case 'paroLogistica':
      o.paro = Math.max(o.paro, Math.round(valor));
      return `Durante ${Math.round(valor)} semana${Math.round(valor) > 1 ? 's' : ''} no sale nada.`;
    case 'reputacionLog':
      o.reputacion = limitar(o.reputacion + valor, 0, 100);
      return null;
    case 'vehiculoParado': {
      const vs = o.vehiculos.filter((v) => v.taller <= 0);
      if (vs.length === 0) return null;
      const v = vs[Math.floor(entre(az, 0, vs.length)) % vs.length];
      v.taller = Math.max(v.taller, Math.round(valor));
      return `${v.nombre} queda ${Math.round(valor)} semanas sin trabajar.`;
    }
    case 'roboCarga': {
      const costo = redondear(desdeUSD(p, e.pais, valor, 'logistica'));
      gastar(p, e, 'otrosGastos', costo, 'Carga robada: lo que no cubre el seguro', {});
      o.reputacion = limitar(o.reputacion - 2, 0, 100);
      return `Pagás ${formatoMoneda(costo, moneda)} de lo que el seguro no cubre.`;
    }
    case 'pierdeContrato': {
      const k = [...o.contratos].sort((a, b) => b.volumen - a.volumen)[0];
      if (!k) return null;
      o.contratos = o.contratos.filter((x) => x.id !== k.id);
      return `${k.cliente} se va: ${e.rubro === 'cargas' ? `${k.volumen} viajes por semana` : `unos ${formatoNumero(k.volumen)} paquetes por día`} menos.`;
    }
    case 'subeSueldoChoferes': {
      const a = area(e, e.rubro === 'aerolinea' ? 'tripulacion' : e.rubro === 'cargas' ? 'choferes' : 'repartidores');
      a.nivelSueldo = limitar(a.nivelSueldo / (1 + valor), 0.7, 1.6);
      a.moral = limitar(a.moral - 4, 0, 100);
      return `El gremio consiguió ${formatoPorcentaje(valor, 0)} de aumento: tus sueldos quedaron ${formatoPorcentaje(a.nivelSueldo, 0)} del mercado.`;
    }
    case 'lowCost': {
      // Una low cost entra en tus rutas: más rivales y tarifas más bajas por un tiempo.
      o.tarifaMercado = limitar(o.tarifaMercado * 1.25, 0.6, 1.7);
      return 'Durante meses vas a tener que pelear cada pasajero.';
    }
    case 'tiendasBoom': {
      o.tiendas = Math.round(o.tiendas * (1 + valor));
      return null;
    }
  }
  return null;
}

function costoCierre(p: EstadoPartida, e: Empresa): number {
  const o = op(e);
  let total = 0;
  for (const a of e.equipo.areas) for (const c of a.personas) total += c.cantidad * indemnizacion(e, sueldoArea(p, e, a), c.semanasExperiencia);
  for (const x of e.equipo.ejecutivos) total += indemnizacion(e, x.sueldo, p.semana - x.semanaIngreso);
  // Devolver leasing antes de tiempo y reintegrar los pasajes cobrados.
  const leasing = o.vehiculos.filter((v) => v.propiedad === 'leasing').reduce((s, v) => s + deUSD(p, e.pais, v.cuotaUSD) * 3, 0);
  return redondear(total + leasing + Math.max(0, -e.libro.saldos.ingresosDiferidos));
}

function cambiarMoneda(e: Empresa, r: (x: number) => number): void {
  const o = op(e);
  o.anticipos = r(o.anticipos);
  for (const k of o.contratos) k.tarifa = r(k.tarifa);
  for (const v of o.vehiculos) if (v.prenda) v.prenda.interesMes = r(v.prenda.interesMes);
  for (const rs of o.rutasCarga) rs.semana.ingresos = r(rs.semana.ingresos);
  for (const rs of o.rutasAereas) {
    rs.semana.ingresos = r(rs.semana.ingresos);
    rs.semana.costo = r(rs.semana.costo);
    rs.semana.tarifaMedia = r(rs.semana.tarifaMedia);
  }
  o.semana.ventas = r(o.semana.ventas);
  o.semana.costoVariable = r(o.semana.costoVariable);
  for (const m of [...o.meses, o.mesActual]) for (const k of ['ventas', 'combustible', 'mantenimiento', 'otrosVariables'] as const) m[k] = r(m[k]);
}

function areaAutomatica(e: Empresa, areaId: string): string | null {
  if (e.rubro === 'cargas' && areaId === 'choferes') return 'Un chofer por camión: se toman o se van con la flota. Lo que decidís es cuánto les pagás.';
  if (e.rubro === 'paqueteria' && areaId === 'repartidores') return 'Un repartidor por camioneta: se toman o se van con la flota.';
  if (e.rubro === 'paqueteria' && areaId === 'deposito') return 'El centro toma gente según los paquetes que entran (y suma para los picos).';
  if (e.rubro === 'aerolinea' && (areaId === 'tripulacion' || areaId === 'tecnicos')) return 'Se toman según los aviones propios (con los alquilados con tripulación vienen incluidos).';
  if (e.rubro === 'aerolinea' && areaId === 'aeropuertos') return 'Se toman según las salidas por semana.';
  return null;
}

function sueldoMinimoArea(e: Empresa, areaId: string): { minimo: number; motivo: string } | null {
  if ((e.rubro === 'cargas' && areaId === 'choferes') || (e.rubro === 'aerolinea' && areaId === 'tripulacion')) {
    return { minimo: e.pais === 'AR' ? 1 : 0.85, motivo: e.pais === 'AR' ? 'El sueldo lo fija el convenio del gremio: no se puede pagar menos.' : 'Por menos del 85% del mercado no conseguís a nadie.' };
  }
  return null;
}

function publicidadArranque(p: EstadoPartida, e: Empresa): { presupuestos: Record<string, Centavos>; texto: string } {
  if (e.rubro === 'aerolinea') return { presupuestos: { buscadores: redondear(desdeUSD(p, e.pais, 25_000, 'servicios')), campanas: redondear(desdeUSD(p, e.pais, 15_000, 'servicios')) }, texto: 'anuncios en buscadores de vuelos y una campaña de lanzamiento' };
  if (e.rubro === 'paqueteria') return { presupuestos: { integraciones: redondear(desdeUSD(p, e.pais, 1_200, 'software')) }, texto: 'la integración con las plataformas de tiendas online' };
  return { presupuestos: { bolsas: redondear(desdeUSD(p, e.pais, 300, 'servicios')) }, texto: 'la suscripción a las bolsas de cargas' };
}

export const FAMILIA_LOGISTICA: ModuloFamilia = {
  id: 'logistica',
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
  areaAutomatica,
  sueldoMinimoArea,
  publicidadArranque,
  semanasPrevision: (e) => (e.rubro === 'aerolinea' ? 40 : 30),
};
