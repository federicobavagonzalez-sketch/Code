// Familia 13 · Salud: centro médico y laboratorio de análisis.
// Los pacientes llegan sobre todo por la cartilla de los seguros, que pagan un arancel fijo, a meses y con rechazos.
// Centro médico: consultas por especialidad (médicos de planta con sueldo o por prestación) y estudios con equipos
// caros; los médicos son el cuello de botella y tus propios médicos te llenan los equipos (derivaciones).
// Laboratorio: se saca sangre en los puntos de extracción y se procesa todo en un lugar; los controles y el service
// de los equipos se pagan igual, así que cuantos más estudios, menos cuesta cada uno. Lo que no podés hacer, lo derivás.

import type { DatosEquipoSalud, DatosPrestacion, DatosRubroSalud, HorarioSalud, PagadorId } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, ciudad, datosPais, desdeUSD, fechaDe, limitar, monedaDe, nuevoId, RUBROS } from '../contexto';
import { sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia, factorVerano } from '../mundo/economia';
import { area, areaDelFundador, bonusCargo, capacidadArea, datosArea, indemnizacion, personas, productividadPorExperiencia, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, comprarBienEnCuotas, gastar, valorLibrosBienes, venderBien, vender } from '../empresa/finanzas';
import type { Empresa, EstadoPartida, EstadoSalud, MesSalud, SedeSalud, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

export const PAGADORES: PagadorId[] = ['particular', 'seguros', 'estado', 'terceros'];
/** Horas por semana que atiende un médico de planta (el resto: reuniones, informes, vacaciones) y uno por prestación. */
export const HORAS_PLANTA = 34;
export const HORAS_PRESTADOR = 20;
/** Un médico con sueldo fijo atiende algo más lento que uno que cobra por paciente. */
const RITMO_PLANTA = 1.15;
const FACTOR_PRECIO: Record<string, number> = { barato: 0.75, intermedio: 1, premium: 1.5 };

export function datosSalud(e: Empresa): DatosRubroSalud {
  return RUBROS[e.rubro] as DatosRubroSalud;
}

function op(e: Empresa): EstadoSalud {
  if (e.operacion.tipo !== 'salud') throw new Error('La empresa no es de salud');
  return e.operacion;
}

export function esLaboratorio(e: Empresa): boolean {
  return e.rubro === 'laboratorio';
}

export function prestacion(e: Empresa, id: string): DatosPrestacion {
  const x = datosSalud(e).prestaciones.find((y) => y.id === id);
  if (!x) throw new Error(`Prestación desconocida: ${id}`);
  return x;
}

export function datosEquipo(e: Empresa, id: string): DatosEquipoSalud {
  const x = datosSalud(e).equipos.find((y) => y.id === id);
  if (!x) throw new Error(`Equipo desconocido: ${id}`);
  return x;
}

export function pagadoresDe(e: Empresa) {
  return datosSalud(e).pagadores;
}

/** Horas por semana que está abierto (el laboratorio extrae solo a la mañana). */
export function horasAbierto(e: Empresa, h: HorarioSalud): number {
  if (esLaboratorio(e)) return h === 'comercial' ? 30 : 50;
  return h === 'comercial' ? 50 : h === 'extendido' ? 72 : 168;
}

/** Precio de referencia de una prestación para quien paga de su bolsillo (moneda local de hoy). */
export function arancelReferencia(p: EstadoPartida, e: Empresa, pr: DatosPrestacion): Centavos {
  return desdeUSD(p, e.pais, pr.arancelUSD, 'salud');
}

export function precioPara(p: EstadoPartida, e: Empresa, o: EstadoSalud, pr: DatosPrestacion, g: PagadorId): Centavos {
  const ref = arancelReferencia(p, e, pr);
  if (g === 'particular') return redondear(ref * o.precio);
  const d = pagadoresDe(e).find((x) => x.id === g);
  if (!d) return 0;
  // Con acreditación los seguros pagan un poco más (es una de las cosas que se negocian).
  return redondear(ref * d.arancel[e.pais] * o.convenios[g].ajuste * (o.acreditacion.estado === 'vigente' ? 1.05 : 1));
}

/** Insumos o reactivos por prestación (los reactivos de laboratorio se pagan casi a precio internacional). */
export function costoInsumo(p: EstadoPartida, e: Empresa, o: EstadoSalud, pr: DatosPrestacion): Centavos {
  const base = desdeUSD(p, e.pais, pr.costoUSD, esLaboratorio(e) ? 'consumo' : 'salud');
  const eq = pr.equipo ? o.equipos.find((x) => x.tipo === pr.equipo && x.semanasRestantes <= 0 && x.roto <= 0) : undefined;
  const recargo = eq?.comodato ? datosEquipo(e, eq.tipo).comodato ?? 0 : 0;
  return redondear(base * (1 + recargo));
}

/** Equipos importados: el precio internacional más impuestos y fletes. */
export function costoEquipo(p: EstadoPartida, e: Empresa, d: DatosEquipoSalud): Centavos {
  return redondear(desdeUSD(p, e.pais, d.costoUSD, 'consumo') * datosPais(e.pais).recargoImportados);
}

export function obraEquipo(p: EstadoPartida, e: Empresa, d: DatosEquipoSalud): Centavos {
  return desdeUSD(p, e.pais, d.obraUSD, 'obras');
}

export function costoSede(p: EstadoPartida, e: Empresa, tipo: 'centro' | 'punto', consultorios: number): Centavos {
  const D = datosSalud(e);
  if (tipo === 'punto' && D.punto) return desdeUSD(p, e.pais, D.punto.obraUSD, 'obras');
  return desdeUSD(p, e.pais, D.sede.obraUSD + D.sede.obraPorConsultorioUSD * consultorios, 'obras');
}

export function costoAmpliar(p: EstadoPartida, e: Empresa, cantidad: number): Centavos {
  return desdeUSD(p, e.pais, datosSalud(e).sede.obraPorConsultorioUSD * 1.2 * cantidad, 'obras');
}

export function alquilerSede(p: EstadoPartida, e: Empresa, s: SedeSalud): Centavos {
  const D = datosSalud(e);
  const usd = s.tipo === 'punto' && D.punto ? D.punto.alquilerMesUSD : D.sede.alquilerMesUSD + D.sede.alquilerPorConsultorioUSD * s.consultorios;
  return redondear(desdeUSD(p, e.pais, usd, 'alquileres') * ciudad(e.pais, s.ciudadId).alquilerRelativo);
}

export function mantenimientoEquipo(p: EstadoPartida, e: Empresa, d: DatosEquipoSalud, comodato: boolean): Centavos {
  // En comodato el service lo paga el proveedor (por eso los reactivos salen más caros).
  return comodato ? 0 : desdeUSD(p, e.pais, d.mantenimientoMesUSD, 'consumo');
}

export function sedesAbiertas(o: EstadoSalud): SedeSalud[] {
  return o.sedes.filter((s) => s.estado === 'abierta');
}

function equiposAndando(o: EstadoSalud, tipo: string): number {
  return o.equipos.filter((x) => x.tipo === tipo && x.semanasRestantes <= 0 && x.roto <= 0).length;
}

/** Ofrecés una prestación si tenés quién la haga (consultas) o el equipo (estudios del centro). El laboratorio deriva lo que no hace. */
export function ofrece(p: EstadoPartida, e: Empresa, o: EstadoSalud, pr: DatosPrestacion): boolean {
  if (pr.guardia) return o.horario === 'guardia';
  if (pr.tipo === 'consulta') {
    const esp = pr.especialidad ?? '';
    return (o.planta[esp] ?? 0) + (o.prestadores[esp]?.cantidad ?? 0) > 0 || (esp === 'clinica' && areaDelFundador(p, e)?.area === 'medicos');
  }
  if (esLaboratorio(e)) return true;
  return equiposAndando(o, pr.equipo ?? '') > 0;
}

function mesVacio(): MesSalud {
  return { ingresos: 0, porPagador: { particular: 0, seguros: 0, estado: 0, terceros: 0 }, rechazado: 0, atendidas: 0, demanda: 0, perdidas: 0, insumos: 0, honorarios: 0, derivado: 0, horasMedico: 0, horasUsadas: 0, satisfaccion: 0 };
}

function semanaVacia(): EstadoSalud['semana'] {
  return { porPrestacion: {}, ingresos: 0, calidad: 0, espera: 0, entrega: 0, usoMedicos: 0, usoConsultorios: 0, usoEquipos: 0, rechazo: 0, pacientes: 0 };
}

// ---------------- Capacidad ----------------

export interface CapacidadSalud {
  /** Prestaciones por semana que se pueden hacer (sin contar enfermería ni extracción). */
  porPrestacion: Record<string, number>;
  /** Horas de médico por especialidad: de planta y por prestación. */
  horasMedico: Record<string, { planta: number; prestadores: number }>;
  horasMedicoTotal: number;
  consultorioHoras: number;
  /** Horas de guardia cubiertas por semana (168 = las 24 horas). */
  guardia: number;
  equipoHoras: Record<string, number>;
  tecnicoHoras: number;
  /** Pacientes por semana que pueden recibir enfermería y recepción (o los extraccionistas). */
  enfermeria: number;
  /** Laboratorio: pacientes que se pueden extraer por semana y estudios que pueden validar los bioquímicos. */
  extraccion: number;
  validacion: number;
  /** Productividad de los médicos de planta por su experiencia y moral (0–1,2). */
  rindePlanta: number;
}

export function capacidad(p: EstadoPartida, e: Empresa, o: EstadoSalud = op(e)): CapacidadSalud {
  const D = datosSalud(e);
  const abiertas = sedesAbiertas(o);
  const horas = horasAbierto(e, o.horario);
  const consultorios = abiertas.reduce((s, x) => s + x.consultorios, 0);
  const bonusOp = bonusCargo(e, 'operaciones');
  const consultorioHoras = consultorios * horas * (0.85 + bonusOp * 0.1);
  const fund = areaDelFundador(p, e);
  const horasMedico: CapacidadSalud['horasMedico'] = {};
  let rindePlanta = 1;
  let guardia = 0;
  let horasMedicoTotal = 0;
  if (!esLaboratorio(e)) {
    const totalPlanta = Object.values(o.planta).reduce((s, x) => s + x, 0);
    const capMed = capacidadArea(p, e, 'medicos', bonusCargo(e, 'directorMedico')).valor - (fund?.area === 'medicos' ? fund.rendimiento : 0);
    rindePlanta = totalPlanta > 0 ? limitar(capMed / totalPlanta, 0, 1.2) : 1;
    for (const esp of D.especialidades) {
      const planta = (o.planta[esp.id] ?? 0) * rindePlanta * HORAS_PLANTA + (esp.id === 'clinica' && fund?.area === 'medicos' ? fund.rendimiento * HORAS_PLANTA : 0);
      const prest = (o.prestadores[esp.id]?.cantidad ?? 0) * HORAS_PRESTADOR;
      horasMedico[esp.id] = { planta, prestadores: prest };
    }
    // La guardia se cubre primero, con clínicos, aunque no venga nadie.
    if (o.horario === 'guardia') {
      const cl = horasMedico['clinica'] ?? { planta: 0, prestadores: 0 };
      guardia = Math.min(168, cl.planta + cl.prestadores);
      const deLaPlanta = Math.min(cl.planta, guardia);
      cl.planta -= deLaPlanta;
      cl.prestadores -= guardia - deLaPlanta;
    }
    // Las consultas necesitan consultorio: si hay más médicos que horas de consultorio, se reparten.
    const total = Object.values(horasMedico).reduce((s, x) => s + x.planta + x.prestadores, 0);
    if (total > consultorioHoras && total > 0) {
      const k = consultorioHoras / total;
      for (const h of Object.values(horasMedico)) {
        h.planta *= k;
        h.prestadores *= k;
      }
    }
    horasMedicoTotal = Object.values(horasMedico).reduce((s, x) => s + x.planta + x.prestadores, 0);
  }
  // Equipos: las horas que está abierto (los analizadores, casi todo el día), si hay técnicos.
  const equipoHoras: Record<string, number> = {};
  for (const d of D.equipos) {
    const n = equiposAndando(o, d.id);
    if (n > 0) equipoHoras[d.id] = n * Math.min(d.horasMax ?? horas, esLaboratorio(e) ? d.horasMax ?? 100 : horas) * 0.85;
  }
  const tecnicoHoras = capacidadArea(p, e, 'tecnicos', bonusOp).valor * 36;
  if (!esLaboratorio(e)) {
    // En imágenes, cada hora de equipo necesita un técnico.
    const tot = Object.values(equipoHoras).reduce((s, x) => s + x, 0);
    if (tot > tecnicoHoras && tot > 0) for (const k of Object.keys(equipoHoras)) equipoHoras[k] *= tecnicoHoras / tot;
  }
  const areaEnf = esLaboratorio(e) ? 'extraccionistas' : 'enfermeria';
  const enfermeria = capacidadArea(p, e, areaEnf, bonusOp).valor * 36 * D.pacientesHoraEnfermeria;
  const extraccion = esLaboratorio(e) ? Math.min(consultorioHoras * D.pacientesHoraEnfermeria, enfermeria) : 0;
  const validacion = esLaboratorio(e) ? capacidadArea(p, e, 'bioquimicos', bonusCargo(e, 'directorMedico')).valor * (D.validacionesBioquimico ?? 0) : 0;

  const porPrestacion: Record<string, number> = {};
  for (const pr of D.prestaciones) {
    if (!ofrece(p, e, o, pr)) {
      porPrestacion[pr.id] = 0;
      continue;
    }
    if (pr.guardia) porPrestacion[pr.id] = (guardia * 60 * 0.6) / pr.minutos;
    else if (pr.tipo === 'consulta') {
      const h = horasMedico[pr.especialidad ?? ''] ?? { planta: 0, prestadores: 0 };
      porPrestacion[pr.id] = (h.planta * 60) / (pr.minutos * RITMO_PLANTA) + (h.prestadores * 60) / pr.minutos;
    } else porPrestacion[pr.id] = ((equipoHoras[pr.equipo ?? ''] ?? 0) * 60) / pr.minutos;
  }
  return { porPrestacion, horasMedico, horasMedicoTotal, consultorioHoras, guardia, equipoHoras, tecnicoHoras, enfermeria, extraccion, validacion, rindePlanta };
}

// ---------------- Calidad y atractivo ----------------

export function calidadSalud(p: EstadoPartida, e: Empresa, o: EstadoSalud, cap: CapacidadSalud = capacidad(p, e, o)): { valor: number; pasos: string[] } {
  const pasos: string[] = ['Base: 50'];
  let v = 50;
  const sum = (x: number, texto: string) => {
    if (Math.abs(x) < 0.5) return;
    v += x;
    pasos.push(`${x >= 0 ? '+' : ''}${formatoNumero(x, 0)} ${texto}`);
  };
  const lab = esLaboratorio(e);
  const prof = lab ? area(e, 'bioquimicos') : area(e, 'medicos');
  const dProf = datosArea(e, prof.id);
  const gente = personas(prof);
  if (gente > 0) {
    const rinde = prof.personas.reduce((s, c) => s + c.cantidad * productividadPorExperiencia(dProf, c.semanasExperiencia), 0) / gente;
    sum((rinde - 0.8) * 40 + (prof.moral - 60) / 8, lab ? 'por la experiencia y el ánimo de los bioquímicos' : 'por la experiencia y el ánimo de los médicos de planta');
  }
  if (!lab) {
    const prest = Object.values(o.prestadores).reduce((s, x) => s + x.cantidad, 0);
    if (prest > 0) sum(3, 'porque los médicos por prestación ya traen años de consultorio');
  }
  sum(bonusCargo(e, 'directorMedico') * 20, lab ? 'por tu director técnico' : 'por tu director médico');
  if (o.acreditacion.estado === 'vigente') sum(7, 'por la acreditación de calidad');
  const fund = areaDelFundador(p, e);
  if (fund && (fund.area === 'medicos' || fund.area === 'bioquimicos')) sum((p.fundador.conocimiento.salud - 50) / 6, 'porque atendés vos');
  const uso = o.semana.usoMedicos;
  if (!lab && uso > 0.92) sum(-(uso - 0.92) * 80, 'porque los médicos atienden apurados (agenda llena)');
  const pac = o.semana.pacientes;
  const enfCap = lab ? cap.extraccion : cap.enfermeria;
  if (pac > 0 && enfCap < pac) sum(-limitar(1 - enfCap / pac, 0, 1) * 25, lab ? 'por las colas en la extracción' : 'porque no alcanza la enfermería y la recepción');
  if (o.horario === 'guardia' && cap.guardia < 168) sum(-(1 - cap.guardia / 168) * 15, 'porque la guardia tiene horas sin médico');
  const rotos = o.equipos.filter((x) => x.roto > 0).length;
  if (rotos > 0) sum(-rotos * 4, 'por equipos rotos');
  if (lab) {
    if (cap.validacion <= 0) sum(-20, 'porque no tenés bioquímico que firme: todo se deriva');
    if (o.semana.entrega > 2) sum(-(o.semana.entrega - 2) * 4, 'porque los resultados tardan');
  }
  v = limitar(v, 5, 98);
  pasos.push(`= ${formatoNumero(v, 0)}/100`);
  return { valor: v, pasos };
}

/** Cuánto pesa la espera en lo que ve el paciente (puntos de calidad que pierde). */
function castigoEspera(e: Empresa, o: EstadoSalud): number {
  return esLaboratorio(e) ? Math.max(0, o.semana.entrega - 1) * 5 : Math.min(25, o.semana.espera * 7);
}

/** Lo que ve el paciente antes de venir: mitad lo que se dice del lugar y mitad cómo atienden; la espera, el horario. */
export function calidadPercibida(e: Empresa, o: EstadoSalud, cal: number): number {
  const horario = o.horario === 'extendido' ? 3 : o.horario === 'guardia' ? 5 : 0;
  return cal * 0.45 + o.reputacion * 0.55 + horario - castigoEspera(e, o);
}

/** Población que llega a tus sedes (dos sedes en la misma ciudad se pisan un poco). */
export function poblacionAlcance(e: Empresa, o: EstadoSalud): number {
  const D = datosSalud(e);
  const porCiudad: Record<string, number> = {};
  let total = 0;
  for (const s of sedesAbiertas(o)) {
    const k = porCiudad[s.ciudadId] ?? 0;
    porCiudad[s.ciudadId] = k + 1;
    const base = s.tipo === 'punto' && D.punto ? D.punto.poblacion : D.sede.poblacion;
    const c = ciudad(e.pais, s.ciudadId);
    total += Math.min(base, c.poblacion * 0.3) * Math.pow(0.85, k);
  }
  return total;
}

function estacion(p: EstadoPartida, e: Empresa, pr: DatosPrestacion): number {
  const f = fechaDe(p);
  const verano = factorVerano(datosPais(e.pais).hemisferio, f.semanaDelAnio);
  // En invierno, gripes y bronquitis; en pleno verano, vacaciones (menos controles).
  return Math.max(0.3, 1 + pr.invierno * (0.5 - verano) * 2 * 0.5 - (verano > 0.85 ? 0.1 : 0));
}

/** Chance de que un paciente del pagador te elija frente a los demás de la zona. */
export function participacionPagador(_p: EstadoPartida, e: Empresa, o: EstadoSalud, g: PagadorId, cal: number): number {
  const D = datosSalud(e);
  const comps = competidoresActivos(e.mercados[0]);
  const elasticidad = g === 'particular' ? D.elasticidad[e.segmento] : -0.3;
  const atrComp = comps.length > 0 ? comps.reduce((s, c) => s + atractivo({ calidad: c.calidad, precioRelativo: g === 'particular' ? c.precio : 1, conocimiento: 1 }, elasticidad), 0) / comps.length : 1;
  const atrUs = atractivo({ calidad: calidadPercibida(e, o, cal), precioRelativo: g === 'particular' ? o.precio : 1, conocimiento: 1 }, elasticidad);
  const conoc = e.marketing.conocimiento;
  // Estar en la cartilla del seguro te hace visible para sus afiliados (es lo que más pesa).
  const vis = g === 'particular' ? conoc : g === 'terceros' ? limitar(0.12 + o.reputacion / 300 + bonusCargo(e, 'comercial') * 0.2, 0, 0.6) : 1 - (1 - conoc) * 0.45;
  return (vis * atrUs) / (vis * atrUs + D.competidoresZona * atrComp * 0.5);
}

function afiliadosCapita(e: Empresa, o: EstadoSalud): number {
  const seg = pagadoresDe(e).find((x) => x.id === 'seguros');
  return Math.round(poblacionAlcance(e, o) * (seg?.cobertura[e.pais] ?? 0) * 0.2);
}

/** Lo que paga por mes el seguro por cada afiliado: lo que se espera que use de lo que ofrecés, con un descuento por la previsibilidad. */
export function valorCapita(p: EstadoPartida, e: Empresa, o: EstadoSalud): Centavos {
  let total = 0;
  for (const pr of datosSalud(e).prestaciones) {
    if (!ofrece(p, e, o, pr)) continue;
    total += (pr.demanda / 1000 / 12) * precioPara(p, e, o, pr, 'seguros');
  }
  return redondear(total * 0.95);
}

function actualizarCapita(p: EstadoPartida, e: Empresa, o: EstadoSalud): void {
  if (e.modelo !== 'capita' || o.convenios.seguros.estado !== 'si' || sedesAbiertas(o).length === 0) {
    o.capita = null;
    return;
  }
  o.capita = { afiliados: afiliadosCapita(e, o), porAfiliado: valorCapita(p, e, o) };
}

// ---------------- Creación ----------------

function nuevaSede(p: EstadoPartida, e: Empresa, ciudadId: string, tipo: 'centro' | 'punto', numero: number): SedeSalud {
  const D = datosSalud(e);
  const c = ciudad(e.pais, ciudadId);
  const obra = tipo === 'punto' && D.punto ? D.punto.semanasObra : D.sede.semanasObra;
  const nombreBase = tipo === 'punto' && D.punto ? D.punto.nombre : D.sede.nombre;
  return {
    id: nuevoId(p, 'sd'),
    nombre: `${nombreBase} ${c.nombre}${numero > 1 ? ` ${numero}` : ''}`,
    ciudadId,
    tipo,
    consultorios: tipo === 'punto' && D.punto ? D.punto.consultorios : D.sede.consultorios,
    estado: 'enObra',
    semanasRestantes: obra + D.habilitacionSemanas[e.pais],
    ampliando: 0,
    semanasAmpliacion: 0,
    semanaApertura: null,
  };
}

function pagarSede(p: EstadoPartida, e: Empresa, s: SedeSalud): void {
  comprarBienEnCuotas(p, e, `Obra y equipamiento (${s.nombre})`, costoSede(p, e, s.tipo, s.consultorios), 120, 0.25, 9, 4);
  mover(e.libro, p.semana, 'Depósito del alquiler', 'depositos', 'caja', Math.min(Math.max(0, e.libro.saldos.caja), alquilerSede(p, e, s)), 'inversion');
}

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoSalud {
  const D = datosSalud(e);
  const escala = e.pais === 'US' ? 1 : 0.08;
  e.mercados.push(crearMercado(p, az, `${D.nombre} en ${ciudad(e.pais, opc.ciudadId).nombre}`, D.nombresCompetidores, 5, D.calidadCompetidores, 0, (D.mercadoUSD / 2_000_000) * escala, opc.ciudadId));
  const conv = (estado: 'no' | 'tramite' | 'si', g: PagadorId) => ({ estado, semanasRestantes: estado === 'tramite' ? tiempoAlta(p, e, g) : 0, ajuste: 1 });
  const quiere = (g: PagadorId) => g === 'seguros' ? e.cliente !== 'particulares' : g === 'estado' ? e.cliente === 'todos' : g === 'terceros' ? e.modelo === 'convenios' : false;
  const o: EstadoSalud = {
    tipo: 'salud',
    sedes: [],
    equipos: [],
    planta: {},
    prestadores: {},
    honorarios: 0.5,
    convenios: { particular: conv('si', 'particular'), seguros: conv('no', 'seguros'), estado: conv('no', 'estado'), terceros: conv('no', 'terceros') },
    precio: FACTOR_PRECIO[e.segmento] ?? 1,
    horario: 'comercial',
    acreditacion: { estado: 'no', semanasRestantes: 0 },
    reputacion: limitar(35 + p.fundador.reputacion * 0.25 + (p.fundador.conocimiento.salud - 30) / 5, 20, 70),
    satisfaccion: 60,
    pendientes: {},
    epidemia: 0,
    capita: null,
    semana: semanaVacia(),
    mesActual: mesVacio(),
    meses: [],
  };
  e.operacion = o;
  for (const g of PAGADORES) if (g !== 'particular' && quiere(g) && D.pagadores.some((x) => x.id === g)) o.convenios[g] = conv('tramite', g);
  // Médicos por prestación para arrancar (no hay sueldos que pagar mientras dura la obra).
  for (const esp of D.especialidades) o.prestadores[esp.id] = { cantidad: 0, objetivo: D.medicosIniciales[esp.id] ?? 0, semanasBusqueda: 0, ingresoMes: 0 };
  o.sedes.push(nuevaSede(p, e, opc.ciudadId, 'centro', 1));
  // Gente para el día que abre: enfermería o extracción y, en el laboratorio, un bioquímico que firme y un técnico.
  // (se contratan solos unas semanas antes de abrir)
  return o;
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const o = op(e);
  const D = datosSalud(e);
  pagarSede(p, e, o.sedes[0]);
  for (const id of D.equiposIniciales) {
    const d = datosEquipo(e, id);
    o.equipos.push({ id: nuevoId(p, 'eq'), tipo: id, comodato: d.comodato != null, semanasRestantes: o.sedes[0].semanasRestantes, roto: 0, bienId: null, semanaCompra: p.semana });
  }
  comprarBien(p, e, 'Muebles, computadoras y sistema de turnos', desdeUSD(p, e.pais, 4_000, 'consumo'), 60, { iva: false });
}

function tiempoAlta(p: EstadoPartida, e: Empresa, g: PagadorId): number {
  const d = pagadoresDe(e).find((x) => x.id === g);
  if (!d) return 0;
  const conocido = p.fundador.conocimiento.salud >= 60 ? 0.75 : 1;
  return Math.max(2, Math.round(d.semanasAlta[e.pais] * (1 - bonusCargo(e, 'comercial') * 0.4) * conocido));
}

// ---------------- Semana ----------------

/** Antes de abrir, la gente mínima para el primer día (si no la pediste ya). */
function dotacionApertura(p: EstadoPartida, e: Empresa, o: EstadoSalud, faltan: number): void {
  const lab = esLaboratorio(e);
  // (un bioquímico tarda dos meses en aparecer: se lo busca antes; el resto, unas semanas antes de abrir)
  if (lab) {
    const bio = area(e, 'bioquimicos');
    if (bio.objetivo === 0 && personas(bio) === 0 && areaDelFundador(p, e)?.area !== 'bioquimicos') bio.objetivo = 1;
  }
  if (faltan > 3) return;
  const enf = area(e, lab ? 'extraccionistas' : 'enfermeria');
  if (enf.objetivo === 0 && personas(enf) === 0) enf.objetivo = lab ? 1 : 2;
  // Alguien que facture a los seguros (salvo que lo hagas vos).
  const adm = area(e, 'administracion');
  if (adm.objetivo === 0 && personas(adm) === 0 && areaDelFundador(p, e)?.area !== 'administracion' && o.sedes.length > 0 && PAGADORES.some((g) => g !== 'particular' && o.convenios[g].estado !== 'no')) adm.objetivo = 1;
  if (lab) {
    const tec = area(e, 'tecnicos');
    if (tec.objetivo === 0 && personas(tec) === 0) tec.objetivo = 1;
  }
}

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const D = datosSalud(e);
  const moneda = monedaDe(e.pais);
  const lab = esLaboratorio(e);

  // Obras y habilitaciones.
  for (const s of o.sedes) {
    if (s.ampliando > 0 && --s.semanasAmpliacion <= 0) {
      s.consultorios += s.ampliando;
      sucesos.push({ tipo: 'empresa', titulo: `Terminó la ampliación de ${s.nombre}`, texto: `Ya tenés ${formatoNumero(s.consultorios)} ${lab ? 'boxes de extracción' : 'consultorios'} en esa sede.`, frena: false });
      s.ampliando = 0;
    }
    if (s.estado === 'abierta') continue;
    s.semanasRestantes--;
    if (s.semanasRestantes <= (esLaboratorio(e) ? 8 : 3)) dotacionApertura(p, e, o, s.semanasRestantes);
    if (s.estado === 'enObra' && s.semanasRestantes <= D.habilitacionSemanas[e.pais]) {
      s.estado = 'habilitando';
      sucesos.push({ tipo: 'empresa', titulo: `Terminó la obra de ${s.nombre}`, texto: `Ahora falta la habilitación: inspecciones, planos aprobados y registros. Unas ${formatoNumero(s.semanasRestantes)} semanas más.`, frena: false });
    }
    if (s.semanasRestantes <= 0) {
      s.estado = 'abierta';
      s.semanaApertura = p.semana;
      sucesos.push({ tipo: 'empresa', titulo: `¡Abrió ${s.nombre}!`, texto: lab ? 'Ya se puede extraer. Los médicos de la zona tardan en mandarte pacientes: hay que visitarlos.' : 'Las primeras semanas casi nadie te conoce: los pacientes llegan por la cartilla de los seguros, los médicos que derivan y el boca en boca.', frena: true });
      actualizarCapita(p, e, o);
    }
  }
  for (const x of o.equipos) {
    if (x.semanasRestantes > 0 && --x.semanasRestantes === 0) {
      const d = datosEquipo(e, x.tipo);
      sucesos.push({ tipo: 'empresa', titulo: `Ya funciona: ${d.nombre.toLowerCase()}`, texto: lab ? 'Los estudios de ese tipo se hacen en casa en vez de derivarlos.' : 'Tus médicos ya pueden pedir esos estudios acá mismo.', frena: false });
    }
    if (x.roto > 0) x.roto--;
  }
  for (const g of PAGADORES) {
    const c = o.convenios[g];
    if (c.estado === 'tramite' && --c.semanasRestantes <= 0) {
      c.estado = 'si';
      const d = pagadoresDe(e).find((y) => y.id === g);
      sucesos.push({ tipo: 'empresa', titulo: `Entraste en la cartilla: ${d?.nombre[e.pais] ?? g}`, texto: 'Sus afiliados ya te ven entre los lugares donde atenderse. Les facturás a ellos, a su arancel, y te pagan a su plazo.', frena: false });
      if (g === 'seguros') actualizarCapita(p, e, o);
    }
  }
  if (o.acreditacion.estado === 'enCurso' && --o.acreditacion.semanasRestantes <= 0) {
    o.acreditacion.estado = 'vigente';
    sucesos.push({ tipo: 'empresa', titulo: 'Conseguiste la acreditación de calidad', texto: 'Los seguros pagan un poco mejor, te rechazan menos y los pacientes confían más.', frena: false });
  }
  if (o.epidemia > 0) o.epidemia--;

  // Médicos: los de planta los contrata el área; los de prestación se buscan de a uno.
  if (!lab) {
    area(e, 'medicos').objetivo = Object.values(o.planta).reduce((s, x) => s + x, 0);
    for (const esp of D.especialidades) {
      const pr = o.prestadores[esp.id];
      if (!pr) continue;
      if (pr.cantidad > pr.objetivo) pr.cantidad = pr.objetivo;
      if (pr.cantidad < pr.objetivo) {
        pr.semanasBusqueda++;
        // Vienen más rápido si les dejás más de lo que facturan y si el lugar tiene buen nombre.
        const chance = limitar(0.1 * Math.pow(o.honorarios / 0.5, 2) * (0.6 + o.reputacion / 100) * (1 + bonusCargo(e, 'directorMedico')) / esp.escasez, 0.01, 0.6);
        if (sucede(az, chance)) {
          pr.cantidad++;
          pr.semanasBusqueda = 0;
        }
      } else pr.semanasBusqueda = 0;
    }
  }

  const abiertas = sedesAbiertas(o);
  // (la semana pasada: para los estudios que piden tus propios médicos)
  const previa = o.semana.porPrestacion;
  o.semana = semanaVacia();
  if (abiertas.length === 0) {
    o.semana.calidad = calidadSalud(p, e, o).valor;
    return sucesos;
  }
  const cap = capacidad(p, e, o);
  const cal = calidadSalud(p, e, o, cap).valor;
  o.semana.calidad = cal;

  // Marketing y boca en boca: la marca se construye entre la gente de la zona.
  const poblacion = poblacionAlcance(e, o);
  let alcance = 0;
  for (const canal of D.canales) {
    const ef = efectoCanal(p, e, canal, poblacion / 6, 1);
    alcance += (ef.contactos / Math.max(1, poblacion / 6)) * canal.construyeMarca * 0.04;
  }
  const ult = o.meses[o.meses.length - 1];
  const pacientesSemana = ult ? ult.atendidas / 4.33 / D.estudiosPorPaciente : 0;
  alcance += ((pacientesSemana * 2.5 * Math.max(0, (o.satisfaccion - 50) / 50)) / Math.max(1, poblacion)) * 1.5;
  actualizarConocimiento(e, alcance, 0.01);

  // Demanda de la semana por prestación y pagador.
  const econ = efectoEconomia(p.mundo.paises[e.pais], D.sensibilidad.economia);
  const partes: Record<PagadorId, number> = { particular: 0, seguros: 0, estado: 0, terceros: 0 };
  for (const g of PAGADORES) if (o.convenios[g].estado === 'si' && D.pagadores.some((x) => x.id === g)) partes[g] = participacionPagador(p, e, o, g, cal);
  const capita = o.capita;
  const porPrest: Record<string, Record<PagadorId, number>> = {};
  for (const pr of D.prestaciones) {
    const fila: Record<PagadorId, number> = { particular: 0, seguros: 0, estado: 0, terceros: 0 };
    porPrest[pr.id] = fila;
    if (!ofrece(p, e, o, pr)) continue;
    const base = (poblacion * pr.demanda) / 1000 / 52 * estacion(p, e, pr) * (o.epidemia > 0 ? pr.epidemia ?? 1 : 1);
    for (const d of D.pagadores) {
      const g = d.id;
      if (partes[g] <= 0) continue;
      if (capita && g === 'seguros') continue;
      const amplio = g === 'terceros' ? 3 : 1;
      fila[g] = base * d.cobertura[e.pais] * amplio * partes[g] * (g === 'particular' ? econ : 1);
    }
    // Afiliados por cápita: todos se atienden con vos.
    if (capita) fila.seguros = (capita.afiliados * pr.demanda) / 1000 / 52 * estacion(p, e, pr) * (o.epidemia > 0 ? pr.epidemia ?? 1 : 1);
    // Estudios que piden tus propios médicos: casi todos se hacen acá si tenés el equipo.
    if (pr.derivacion) {
      for (const [desde, k] of Object.entries(pr.derivacion)) {
        const antes = previa[desde];
        if (!antes || antes.atendidas <= 0) continue;
        for (const g of PAGADORES) fila[g] += antes.atendidas * k * 0.8 * (antes.mezcla[g] ?? 0);
      }
    }
  }

  // Atender: lo que llega más lo que estaba esperando turno, hasta donde da la capacidad.
  const atendidas: Record<string, number> = {};
  const demandaTotal: Record<string, number> = {};
  let pacientes = 0;
  for (const pr of D.prestaciones) {
    const nueva = PAGADORES.reduce((s, g) => s + porPrest[pr.id][g], 0);
    const total = nueva + (o.pendientes[pr.id] ?? 0);
    demandaTotal[pr.id] = total;
    // En el laboratorio, lo que no se hace en casa se deriva: el límite es la extracción.
    const c = lab ? Infinity : cap.porPrestacion[pr.id] ?? 0;
    atendidas[pr.id] = Math.min(total, c);
    pacientes += (atendidas[pr.id] - (lab ? Math.min(atendidas[pr.id], porPrest[pr.id].terceros) : 0)) / D.estudiosPorPaciente;
  }
  // Enfermería y recepción (o la extracción): si no dan abasto, se atiende menos.
  const enfCap = lab ? cap.extraccion : cap.enfermeria;
  // (sin nadie en la recepción los médicos igual atienden, pero mucho más lento)
  const kEnf = pacientes > enfCap && pacientes > 0 ? limitar(0.35 + 0.65 * (enfCap / pacientes), 0, 1) : 1;
  if (kEnf < 1) {
    for (const pr of D.prestaciones) {
      const deTerceros = lab ? Math.min(atendidas[pr.id], porPrest[pr.id].terceros) : 0;
      atendidas[pr.id] = deTerceros + (atendidas[pr.id] - deTerceros) * kEnf;
    }
    pacientes *= kEnf;
  }
  o.semana.pacientes = pacientes;

  // Lo que queda esperando turno (una parte se cansa y se va a otro lado).
  const retiene = lab ? 0.25 : 0.55;
  let perdidas = 0;
  let esperaPond = 0;
  let pesoEspera = 0;
  for (const pr of D.prestaciones) {
    const resto = Math.max(0, demandaTotal[pr.id] - atendidas[pr.id]);
    o.pendientes[pr.id] = ofrece(p, e, o, pr) ? resto * retiene : 0;
    perdidas += resto * (1 - retiene);
    const c = lab ? atendidas[pr.id] : cap.porPrestacion[pr.id] ?? 0;
    if (c > 0 && demandaTotal[pr.id] > 0) {
      esperaPond += (o.pendientes[pr.id] / c) * demandaTotal[pr.id];
      pesoEspera += demandaTotal[pr.id];
    }
  }
  o.semana.espera = lab ? 0 : pesoEspera > 0 ? esperaPond / pesoEspera : 0;

  // Laboratorio: lo que se procesa en casa (si hay equipo y quien valide) y lo que se deriva.
  let derivadoCosto = 0;
  const enCasa: Record<string, number> = {};
  if (lab) {
    let totalCasa = 0;
    for (const pr of D.prestaciones) {
      const capEq = cap.porPrestacion[pr.id] ?? 0;
      enCasa[pr.id] = Math.min(atendidas[pr.id], capEq);
      totalCasa += enCasa[pr.id];
    }
    // Los técnicos: reciben y cargan cada muestra y hacen el trabajo manual de los cultivos.
    // (cada tubo se recibe, centrifuga, separa y carga: un minuto y pico por estudio, más el trabajo de cada equipo)
    const horasTec = pacientes * (2 / 60) + D.prestaciones.reduce((s, pr) => s + (enCasa[pr.id] * (1.2 + pr.minutos * (pr.equipo === 'microbiologia' ? 1 : 0.3))) / 60, 0);
    const kTec = horasTec > cap.tecnicoHoras && horasTec > 0 ? cap.tecnicoHoras / horasTec : 1;
    // Los bioquímicos validan todo lo que se hace en casa: si no dan abasto, los resultados se atrasan.
    const procesable = Math.min(totalCasa * kTec, cap.validacion);
    const atraso = (o.pendientes['proceso'] ?? 0) + totalCasa * kTec - procesable;
    o.pendientes['proceso'] = Math.max(0, atraso);
    o.semana.entrega = 1 + (cap.validacion > 0 ? (o.pendientes['proceso'] / cap.validacion) * 6 : 0);
    const kCasa = totalCasa > 0 ? (totalCasa * kTec) / totalCasa : 1;
    for (const pr of D.prestaciones) {
      const casa = cap.validacion > 0 ? enCasa[pr.id] * kCasa : 0;
      const derivados = atendidas[pr.id] - casa;
      enCasa[pr.id] = casa;
      derivadoCosto += derivados * arancelReferencia(p, e, pr) * D.derivarTerceros;
    }
    o.semana.usoEquipos = Object.keys(cap.equipoHoras).length > 0 ? D.prestaciones.reduce((s, pr) => s + (enCasa[pr.id] * pr.minutos) / 60, 0) / Math.max(1, Object.values(cap.equipoHoras).reduce((s, x) => s + x, 0)) : 0;
  } else {
    const horasEq = D.prestaciones.filter((pr) => pr.tipo === 'estudio').reduce((s, pr) => s + (atendidas[pr.id] * pr.minutos) / 60, 0);
    const capEq = Object.values(cap.equipoHoras).reduce((s, x) => s + x, 0);
    o.semana.usoEquipos = capEq > 0 ? horasEq / capEq : 0;
  }

  // Facturación por pagador.
  const factPagador: Record<PagadorId, number> = { particular: 0, seguros: 0, estado: 0, terceros: 0 };
  let insumos = 0;
  let honorarios = 0;
  let horasUsadas = 0;
  let prestacionesSeguros = 0;
  for (const pr of D.prestaciones) {
    const at = atendidas[pr.id];
    const mezcla = mezclaFila(porPrest[pr.id]);
    o.semana.porPrestacion[pr.id] = { demanda: demandaTotal[pr.id], atendidas: at, capacidad: lab ? cap.porPrestacion[pr.id] ?? 0 : cap.porPrestacion[pr.id] ?? 0, mezcla, enCasa: lab ? enCasa[pr.id] : at };
    if (at <= 0) continue;
    let facturadoPr = 0;
    for (const g of PAGADORES) {
      const n = at * mezcla[g];
      if (n <= 0) continue;
      const precio = precioPara(p, e, o, pr, g);
      if (capita && g === 'seguros') {
        facturadoPr += n * precio;
        continue;
      }
      factPagador[g] += n * precio;
      facturadoPr += n * precio;
      if (g !== 'particular') prestacionesSeguros += n;
    }
    insumos += (lab ? enCasa[pr.id] : at) * costoInsumo(p, e, o, pr);
    if (pr.tipo === 'consulta') {
      const h = cap.horasMedico[pr.especialidad ?? ''];
      const usadas = (at * pr.minutos) / 60;
      horasUsadas += usadas;
      // La parte que atendieron los médicos por prestación: se llevan su porcentaje de lo que se cobra.
      if (h && !pr.guardia) {
        const prestH = h.prestadores * 60 / pr.minutos;
        const plantaH = (h.planta * 60) / (pr.minutos * RITMO_PLANTA);
        const parte = prestH + plantaH > 0 ? prestH / (prestH + plantaH) : 0;
        const hon = facturadoPr * parte * o.honorarios * (1 - 0.05);
        honorarios += hon;
        const pd = o.prestadores[pr.especialidad ?? ''];
        if (pd && pd.cantidad > 0) pd.ingresoMes += hon / pd.cantidad;
      } else if (pr.guardia) {
        const cl = o.prestadores['clinica'];
        const totalCl = (o.planta['clinica'] ?? 0) + (cl?.cantidad ?? 0);
        const parte = totalCl > 0 ? (cl?.cantidad ?? 0) / totalCl : 0;
        const hon = facturadoPr * parte * o.honorarios;
        honorarios += hon;
        if (cl && cl.cantidad > 0) cl.ingresoMes += hon / cl.cantidad;
      }
    }
  }
  // Lo que te rechazan: errores de facturación, autorizaciones que faltan. Baja con buena administración.
  const capAdm = capacidadArea(p, e, 'administracion', bonusCargo(e, 'finanzas')).valor * D.facturasAdministrativo;
  const cobAdm = prestacionesSeguros > 0 ? capAdm / prestacionesSeguros : 2;
  const factorRechazo = limitar(1.6 - cobAdm * 0.6, 0.5, 2.5) * (o.acreditacion.estado === 'vigente' ? 0.8 : 1) * (1 - bonusCargo(e, 'finanzas') * 0.3);
  let rechazado = 0;
  let ingresos = 0;
  for (const d of D.pagadores) {
    const bruto = redondear(factPagador[d.id]);
    if (bruto <= 0) continue;
    const rech = redondear(bruto * d.rechazo * factorRechazo);
    const neto = bruto - rech;
    rechazado += rech;
    ingresos += neto;
    o.mesActual.porPagador[d.id] += neto;
    vender(p, e, neto, `Prestaciones: ${d.nombre[e.pais]}`, { plazoSemanas: d.semanasCobro[e.pais], exento: true, comision: d.id === 'particular' ? 0.015 : 0, origen: 'clientes' });
  }
  o.semana.rechazo = ingresos + rechazado > 0 ? rechazado / (ingresos + rechazado) : 0;
  if (insumos > 0) gastar(p, e, 'costoVentas', redondear(insumos), lab ? 'Reactivos' : 'Insumos médicos e informes', { plazoSemanas: 4 });
  // Los médicos por prestación cobran cuando cobra el centro (lo usual): su plazo es el promedio del de los pagadores.
  const totalFact = D.pagadores.reduce((s, d) => s + factPagador[d.id], 0);
  const plazoProm = totalFact > 0 ? Math.round(D.pagadores.reduce((s, d) => s + factPagador[d.id] * d.semanasCobro[e.pais], 0) / totalFact) + 1 : 3;
  if (honorarios > 0) gastar(p, e, 'costoVentas', redondear(honorarios), 'Honorarios de médicos por prestación', { plazoSemanas: Math.max(2, plazoProm) });
  if (derivadoCosto > 0) gastar(p, e, 'costoVentas', redondear(derivadoCosto), 'Estudios derivados a otro laboratorio', { plazoSemanas: 6 });

  // Uso de los médicos y de los consultorios.
  const horasMed = cap.horasMedicoTotal;
  o.semana.usoMedicos = horasMed > 0 ? limitar(horasUsadas / horasMed, 0, 1.5) : 0;
  o.semana.usoConsultorios = cap.consultorioHoras > 0 ? (lab ? pacientes / Math.max(1, cap.consultorioHoras * D.pacientesHoraEnfermeria) : horasUsadas / cap.consultorioHoras) : 0;
  o.semana.ingresos = ingresos;

  // Satisfacción y reputación.
  const objetivo = cal - castigoEspera(e, o) * 0.8;
  o.satisfaccion = limitar(o.satisfaccion + (objetivo - o.satisfaccion) * 0.15, 0, 100);
  o.reputacion = limitar(o.reputacion + (o.satisfaccion - o.reputacion) * 0.012, 0, 100);

  const m = o.mesActual;
  const atTotal = Object.values(atendidas).reduce((s, x) => s + x, 0);
  m.ingresos += ingresos;
  m.rechazado += rechazado;
  m.atendidas += atTotal;
  m.demanda += D.prestaciones.reduce((s, pr) => s + PAGADORES.reduce((t, g) => t + porPrest[pr.id][g], 0), 0);
  m.perdidas += perdidas;
  m.insumos += redondear(insumos);
  m.honorarios += redondear(honorarios);
  m.derivado += redondear(derivadoCosto);
  m.horasMedico += horasMed;
  m.horasUsadas += horasUsadas;
  m.satisfaccion = o.satisfaccion;
  if (o.semana.rechazo > 0.14 && o.mesActual.rechazado > 0 && fechaDe(p).semanaDelMes === 2) {
    sucesos.push({ tipo: 'empresa', titulo: 'Te rechazan mucho de lo facturado', texto: `Los seguros rechazaron el ${formatoPorcentaje(o.semana.rechazo, 0)} de lo que les facturaste (${formatoMoneda(rechazado, moneda)} esta semana). Falta gente en facturación o un buen CFO.`, frena: false });
  }
  return sucesos;
}

function mezclaFila(f: Record<PagadorId, number>): Record<PagadorId, number> {
  const t = PAGADORES.reduce((s, g) => s + f[g], 0);
  const r: Record<PagadorId, number> = { particular: 0, seguros: 0, estado: 0, terceros: 0 };
  if (t <= 0) return { ...r, particular: 1 };
  for (const g of PAGADORES) r[g] = f[g] / t;
  return r;
}

// ---------------- Cierre de mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const D = datosSalud(e);
  const moneda = monedaDe(e.pais);
  const lab = esLaboratorio(e);
  // Alquileres (desde que se firma el contrato, aunque esté en obra).
  const alquiler = o.sedes.reduce((s, x) => s + alquilerSede(p, e, x), 0);
  if (alquiler > 0) gastar(p, e, 'alquileres', alquiler, 'Alquiler de las sedes', { iva: false });
  const abiertas = sedesAbiertas(o);
  // Service, controles de calidad y calibración: se pagan igual se use mucho o poco.
  const mant = o.equipos.filter((x) => x.semanasRestantes <= 0).reduce((s, x) => s + mantenimientoEquipo(p, e, datosEquipo(e, x.tipo), x.comodato), 0);
  if (mant > 0) gastar(p, e, 'gastosGenerales', mant, 'Service y controles de los equipos', { iva: false });
  if (abiertas.length > 0) {
    const consultorios = abiertas.reduce((s, x) => s + x.consultorios, 0);
    gastar(p, e, 'gastosGenerales', desdeUSD(p, e.pais, D.gastosConsultorioMesUSD * consultorios, 'servicios'), 'Limpieza, residuos patológicos, sistemas e insumos generales', { iva: false });
    const medicos = lab ? personas(area(e, 'bioquimicos')) : personas(area(e, 'medicos'));
    if (medicos > 0) gastar(p, e, 'gastosGenerales', desdeUSD(p, e.pais, D.malaPraxisMesUSD * medicos, 'salud'), 'Seguro de mala praxis', { iva: false });
  }
  if (o.acreditacion.estado === 'vigente') gastar(p, e, 'gastosGenerales', desdeUSD(p, e.pais, D.acreditacion.mantenimientoMesUSD, 'servicios'), 'Auditorías y mantenimiento de la acreditación', { iva: false });
  // Por cápita: el seguro paga por cada afiliado, se atienda mucho o poco.
  if (o.capita && o.convenios.seguros.estado === 'si') {
    const monto = redondear(o.capita.afiliados * o.capita.porAfiliado * o.convenios.seguros.ajuste);
    const seg = pagadoresDe(e).find((x) => x.id === 'seguros');
    if (monto > 0) {
      vender(p, e, monto, `Cápita: ${formatoNumero(o.capita.afiliados)} afiliados`, { plazoSemanas: seg?.semanasCobro[e.pais] ?? 6, exento: true, origen: 'clientes' });
      o.mesActual.ingresos += monto;
      o.mesActual.porPagador.seguros += monto;
    }
  }

  // Los aranceles de los seguros y del Estado se atrasan con la inflación; en enero se renegocian.
  const inf = p.mundo.paises[e.pais].inflacionAnual;
  const infMes = Math.pow(1 + Math.max(-0.5, inf), 1 / 12) - 1;
  const f = fechaDe(p);
  for (const d of D.pagadores) {
    if (d.id === 'particular') continue;
    const c = o.convenios[d.id];
    c.ajuste *= (1 + infMes * d.actualizacion[e.pais]) / (1 + infMes);
    if (f.mes === 0 && c.estado === 'si') {
      const k = limitar(0.3 + bonusCargo(e, 'comercial') * 0.5 + (o.acreditacion.estado === 'vigente' ? 0.1 : 0) + (o.reputacion - 50) / 250, 0.1, 0.9);
      c.ajuste += (1 - c.ajuste) * k;
    }
    c.ajuste = limitar(c.ajuste, 0.4, 1.2);
  }
  if (f.mes === 0) actualizarCapita(p, e, o);

  // Médicos por prestación: si con lo que facturan no les alcanza, se van a otro lado.
  if (!lab) {
    const mercado = sueldoArea(p, e, { ...area(e, 'medicos'), nivelSueldo: 1 }) * (HORAS_PRESTADOR / 40);
    for (const esp of D.especialidades) {
      const pd = o.prestadores[esp.id];
      if (!pd || pd.cantidad <= 0) continue;
      const r = pd.ingresoMes / Math.max(1, mercado);
      const meses = abiertas.length > 0 ? p.semana - (abiertas[0].semanaApertura ?? p.semana) : 0;
      if (meses > 8 && r < 0.8) {
        let se = 0;
        for (let i = 0; i < pd.cantidad; i++) if (sucede(az, 0.3 * (0.8 - r) / 0.8)) se++;
        if (se > 0) {
          pd.cantidad -= se;
          sucesos.push({ tipo: 'equipo', titulo: `Se ${se === 1 ? 'fue un médico' : `fueron ${se} médicos`} de ${esp.nombre.toLowerCase()}`, texto: `Atendían por prestación y con lo que facturaban (${formatoMoneda(pd.ingresoMes, moneda)} por mes cada uno) no les convenía venir. Con más pacientes o un porcentaje mayor se quedan.`, frena: false });
        }
      }
      pd.ingresoMes = 0;
    }
  }

  o.meses.push(o.mesActual);
  if (o.meses.length > 36) o.meses.shift();
  o.mesActual = mesVacio();

  // Competencia de la zona.
  const m = e.mercados[0];
  const cal = o.semana.calidad || calidadSalud(p, e, o).valor;
  const elasticidad = D.elasticidad[e.segmento];
  let atrComp = 0;
  for (const c of competidoresActivos(m)) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
  const atrUs = abiertas.length > 0 ? atractivo({ calidad: calidadPercibida(e, o, cal), precioRelativo: o.precio, conocimiento: Math.max(e.marketing.conocimiento, o.convenios.seguros.estado === 'si' ? 0.4 : 0) }, elasticidad) : 0;
  m.participacion = atrUs / Math.max(1e-9, atrUs + atrComp);
  for (const c of competidoresActivos(m)) {
    c.participacion = atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad) / Math.max(1e-9, atrUs + atrComp);
    c.ventasSemana = c.participacion * 300;
  }
  const haceUnAnio = e.historial.length >= 12 ? e.historial[e.historial.length - 12].indicadores['participacion'] ?? 0 : 0;
  const escala = e.pais === 'US' ? 1 : 0.08;
  sucesos.push(...mesCompetidores(p, m, { precioRelativo: o.precio, calidad: cal, participacion: m.participacion, participacionHaceUnAnio: haceUnAnio, ventasSemanaUSDReferencia: (D.mercadoUSD * escala) / 52 / 2_000_000 }, az, D.nombresCompetidores, D.calidadCompetidores, 0, (D.mercadoUSD / 2_000_000) * escala));
  return sucesos;
}

// ---------------- Decisiones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, _az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const D = datosSalud(e);
  const moneda = monedaDe(e.pais);
  const lab = esLaboratorio(e);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  switch (a.tipo) {
    case 'precio': {
      const v = num('valor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.precio = limitar(v, 0.4, 3);
      return { ok: true, mensaje: `Los particulares pagan ${formatoPorcentaje(o.precio, 0)} del precio habitual de la zona. Los seguros y el Estado pagan su arancel, no el tuyo.` };
    }
    case 'horario': {
      const h = a.valor as HorarioSalud;
      if (!['comercial', 'extendido', 'guardia'].includes(h) || (lab && h === 'guardia')) return { ok: false, mensaje: 'Horario inválido.' };
      o.horario = h;
      return { ok: true, mensaje: h === 'guardia' ? 'Abrís guardia las 24 horas: necesitás clínicos que la cubran todo el tiempo, aunque no venga nadie.' : h === 'extendido' ? 'Abrís más horas: los consultorios y los equipos rinden más, y hace falta más gente.' : 'Horario comercial.' };
    }
    case 'convenio': {
      const g = a.pagador as PagadorId;
      const d = D.pagadores.find((x) => x.id === g);
      if (!d || g === 'particular') return { ok: false, mensaje: 'Pagador inválido.' };
      const c = o.convenios[g];
      if (a.activo === true) {
        if (c.estado !== 'no') return { ok: false, mensaje: 'Ya estás en trámite o adentro.' };
        c.estado = 'tramite';
        c.semanasRestantes = tiempoAlta(p, e, g);
        return { ok: true, mensaje: `Presentaste los papeles para entrar en la cartilla de ${d.nombre[e.pais]}: tarda unas ${formatoNumero(c.semanasRestantes)} semanas.` };
      }
      c.estado = 'no';
      c.semanasRestantes = 0;
      if (g === 'seguros') o.capita = null;
      return { ok: true, mensaje: `Dejás de atender a ${d.nombre[e.pais]}. Sus afiliados se van a otro lado (y volver a entrar lleva meses).` };
    }
    case 'medicos': {
      const esp = String(a.especialidad ?? '');
      if (!D.especialidades.some((x) => x.id === esp)) return { ok: false, mensaje: 'Especialidad inválida.' };
      const planta = num('planta');
      const prest = num('prestadores');
      if (Number.isFinite(planta)) o.planta[esp] = Math.max(0, Math.round(planta));
      if (Number.isFinite(prest)) {
        const pd = (o.prestadores[esp] ??= { cantidad: 0, objetivo: 0, semanasBusqueda: 0, ingresoMes: 0 });
        pd.objetivo = Math.max(0, Math.round(prest));
        if (pd.cantidad > pd.objetivo) pd.cantidad = pd.objetivo;
      }
      area(e, 'medicos').objetivo = Object.values(o.planta).reduce((s, x) => s + x, 0);
      return { ok: true, mensaje: 'Listo. Los médicos de planta se buscan desde Equipo (tardan); los de prestación se suman de a uno cuando aceptan.' };
    }
    case 'honorarios': {
      const v = num('valor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.honorarios = limitar(v, 0.3, 0.75);
      return { ok: true, mensaje: `Los médicos por prestación se llevan el ${formatoPorcentaje(o.honorarios, 0)} de lo que se cobra por cada paciente que atienden.` };
    }
    case 'equipo': {
      const tipo = String(a.equipo ?? '');
      const d = D.equipos.find((x) => x.id === tipo);
      if (!d) return { ok: false, mensaje: 'Equipo desconocido.' };
      if (o.sedes.every((s) => s.tipo !== 'centro')) return { ok: false, mensaje: 'Necesitás una sede donde ponerlo.' };
      const modo = a.modo === 'comodato' ? 'comodato' : a.modo === 'cuotas' ? 'cuotas' : 'compra';
      if (modo === 'comodato' && d.comodato == null) return { ok: false, mensaje: 'Ese equipo no se consigue prestado.' };
      const costo = costoEquipo(p, e, d);
      const obra = obraEquipo(p, e, d);
      if (modo !== 'comodato' && e.libro.saldos.caja < (modo === 'cuotas' ? costo * 0.2 : costo) + obra) return { ok: false, mensaje: `No alcanza la caja: necesitás ${formatoMoneda((modo === 'cuotas' ? costo * 0.2 : costo) + obra, moneda)}.` };
      let bienId: string | null = null;
      if (modo === 'compra') comprarBien(p, e, d.nombre, costo, d.vidaMeses, { iva: false });
      else if (modo === 'cuotas') comprarBienEnCuotas(p, e, d.nombre, costo, d.vidaMeses, 0.2, 36, 4);
      if (modo !== 'comodato') bienId = e.bienes[e.bienes.length - 1]?.id ?? null;
      if (obra > 0) comprarBien(p, e, `Obra para ${d.nombre.toLowerCase()}`, obra, 120, { iva: false });
      const enObra = o.sedes.find((s) => s.tipo === 'centro' && s.estado !== 'abierta');
      o.equipos.push({ id: nuevoId(p, 'eq'), tipo, comodato: modo === 'comodato', semanasRestantes: Math.max(d.semanasInstalar, enObra?.semanasRestantes ?? 0), roto: 0, bienId, semanaCompra: p.semana });
      return { ok: true, mensaje: modo === 'comodato' ? `El proveedor te presta ${d.nombre.toLowerCase()}: no pagás el equipo, pero cada reactivo te sale ${formatoPorcentaje(d.comodato ?? 0, 0)} más caro.` : `${d.nombre}: queda instalado en ${formatoNumero(d.semanasInstalar)} semanas.` };
    }
    case 'quitarEquipo': {
      const x = o.equipos.find((y) => y.id === a.id);
      if (!x) return { ok: false, mensaje: 'No encontré ese equipo.' };
      let recupero = 0;
      if (x.bienId) recupero = venderBien(p, e, x.bienId, 0.45);
      o.equipos = o.equipos.filter((y) => y.id !== x.id);
      return { ok: true, mensaje: x.comodato ? 'Le devolviste el equipo al proveedor.' : `Vendiste el equipo usado por ${formatoMoneda(recupero, moneda)}.` };
    }
    case 'abrirSede': {
      const ciudadId = String(a.ciudadId ?? '');
      if (!datosPais(e.pais).ciudades.some((c) => c.id === ciudadId)) return { ok: false, mensaje: 'Ciudad inválida.' };
      const tipo = lab && a.punto !== false ? 'punto' : 'centro';
      const s = nuevaSede(p, e, ciudadId, tipo, o.sedes.filter((x) => x.ciudadId === ciudadId).length + 1);
      const costo = costoSede(p, e, tipo, s.consultorios);
      if (e.libro.saldos.caja < costo * 0.45) return { ok: false, mensaje: `No alcanza la caja para el anticipo de la obra (${formatoMoneda(redondear(costo * 0.45), moneda)}).` };
      o.sedes.push(s);
      pagarSede(p, e, s);
      return { ok: true, mensaje: `Empieza la obra de ${s.nombre}: abre en unas ${formatoNumero(s.semanasRestantes)} semanas, con la habilitación.` };
    }
    case 'ampliar': {
      const s = o.sedes.find((x) => x.id === a.sedeId);
      const n = Math.max(1, Math.round(num('cantidad') || 1));
      if (!s) return { ok: false, mensaje: 'No encontré esa sede.' };
      if (s.ampliando > 0) return { ok: false, mensaje: 'Ya se está ampliando.' };
      const costo = costoAmpliar(p, e, n);
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `No alcanza la caja (${formatoMoneda(costo, moneda)}).` };
      comprarBien(p, e, `Ampliación de ${s.nombre}`, costo, 120, { iva: false });
      s.ampliando = n;
      s.semanasAmpliacion = 6;
      return { ok: true, mensaje: `En seis semanas tenés ${formatoNumero(n)} ${lab ? 'boxes' : 'consultorios'} más (y más alquiler).` };
    }
    case 'acreditar': {
      if (o.acreditacion.estado !== 'no') return { ok: false, mensaje: 'Ya está en curso o vigente.' };
      const costo = desdeUSD(p, e.pais, D.acreditacion.costoUSD, 'servicios');
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `No alcanza la caja (${formatoMoneda(costo, moneda)}).` };
      gastar(p, e, 'gastosGenerales', costo, 'Acreditación de calidad: consultores, auditorías y cambios', { iva: false });
      o.acreditacion = { estado: 'enCurso', semanasRestantes: D.acreditacion.semanas };
      return { ok: true, mensaje: `Empezás el proceso de acreditación: unas ${formatoNumero(D.acreditacion.semanas)} semanas de protocolos, registros y auditorías.` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function ventas12(e: Empresa): { ventas: Centavos; ebitda: Centavos; meses: number } {
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  return { ventas: er.ventas, ebitda: er.ebitda, meses: ult.length };
}

function crecimientoVentas(e: Empresa): number {
  const h = e.historial;
  if (h.length < 24) return 0;
  const ahora = estadoResultados(sumarMovimientos(h.slice(-12))).ventas;
  const antes = estadoResultados(sumarMovimientos(h.slice(-24, -12))).ventas;
  return antes > 0 ? ahora / antes - 1 : 0;
}

/** Días promedio que tardás en cobrar (ponderado por lo que factura cada pagador). */
export function diasCobro(e: Empresa, o: EstadoSalud): number {
  const ult = o.meses.slice(-6);
  let total = 0;
  let pond = 0;
  for (const d of pagadoresDe(e)) {
    const f = ult.reduce((s, m) => s + m.porPagador[d.id], 0);
    total += f;
    pond += f * d.semanasCobro[e.pais] * 7;
  }
  return total > 0 ? pond / total : 0;
}

/** Parte de lo facturado que viene del pagador más grande. */
export function concentracionPagador(e: Empresa, o: EstadoSalud): { parte: number; nombre: string } {
  const ult = o.meses.slice(-12);
  let total = 0;
  let mayor = 0;
  let nombre = '';
  for (const d of pagadoresDe(e)) {
    const f = ult.reduce((s, m) => s + m.porPagador[d.id], 0);
    total += f;
    if (f > mayor) {
      mayor = f;
      nombre = d.nombre[e.pais];
    }
  }
  return { parte: total > 0 ? mayor / total : 0, nombre };
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const D = datosSalud(e);
  const moneda = monedaDe(e.pais);
  const lab = esLaboratorio(e);
  const ult = o.meses.slice(-12);
  const sum = (k: 'ingresos' | 'atendidas' | 'demanda' | 'perdidas' | 'insumos' | 'rechazado' | 'horasMedico' | 'horasUsadas' | 'derivado' | 'honorarios') => ult.reduce((s, m) => s + m[k], 0);
  const ingresos = sum('ingresos');
  const atendidas = sum('atendidas');
  const rech = sum('rechazado');
  const v = ventas12(e);
  const margen = v.ventas > 0 ? v.ebitda / v.ventas : 0;
  const cap = capacidad(p, e, o);
  const cal = calidadSalud(p, e, o, cap);
  const dias = diasCobro(e, o);
  const lista: Metrica[] = [
    metrica('ingresos', 'Facturado (12 meses)', ingresos, 'dinero', [
      `${formatoNumero(atendidas, 0)} ${lab ? 'estudios' : 'consultas y estudios'} en el año`,
      'Ya descontado lo que te rechazaron los seguros.',
    ], { moneda }),
    metrica('porPrestacion', lab ? 'Ingreso por estudio' : 'Ingreso por prestación', atendidas > 0 ? ingresos / atendidas : 0, 'dinero', [
      'Lo facturado dividido las prestaciones atendidas. Baja si crece la parte de seguros y del Estado, que pagan menos que un particular.',
    ], { moneda }),
  ];
  if (lab) {
    const costoEstudio = atendidas > 0 ? (sum('insumos') + sum('derivado') + ult.length * o.equipos.reduce((s, x) => s + mantenimientoEquipo(p, e, datosEquipo(e, x.tipo), x.comodato), 0)) / atendidas : 0;
    lista.push(metrica('costoEstudio', 'Costo por estudio', costoEstudio, 'dinero', [
      'Reactivos, estudios derivados y el service de los equipos, dividido los estudios hechos.',
      'Los controles y el service se pagan igual: con más volumen, cada estudio cuesta menos.',
    ], { moneda }));
    lista.push(metrica('entrega', 'Días hasta el resultado', o.semana.entrega, 'dias', [
      'Un día si los bioquímicos validan todo lo que entra; más si se acumula.',
    ], { decimales: 1, tono: o.semana.entrega > 2 ? 'alerta' : 'neutro' }));
  } else {
    const usoAgenda = sum('horasMedico') > 0 ? sum('horasUsadas') / sum('horasMedico') : 0;
    lista.push(metrica('agenda', 'Ocupación de la agenda', usoAgenda, 'porcentaje', [
      `Horas de médico atendiendo sobre las que estuvieron disponibles (${formatoNumero(sum('horasUsadas'), 0)} de ${formatoNumero(sum('horasMedico'), 0)} en el año)`,
      'Un médico de planta cobra lo mismo con la agenda vacía; uno por prestación, no.',
    ], { decimales: 0, tono: usoAgenda < 0.5 && ult.length >= 3 ? 'alerta' : 'neutro' }));
    lista.push(metrica('espera', 'Espera para un turno', o.semana.espera, 'semanas', [
      'Semanas que tarda en conseguir turno un paciente nuevo (promedio de todas las especialidades).',
      'Con más de una o dos semanas, la gente se va a otro lado.',
    ], { decimales: 1, tono: o.semana.espera > 2 ? 'alerta' : 'neutro' }));
  }
  lista.push(
    metrica('dias', 'Días de cobro', dias, 'dias', [
      'Cuánto tardás en cobrar en promedio, según lo que factura cada pagador. Los particulares pagan en el momento; los seguros y el Estado, a meses.',
    ], { decimales: 0 }),
    metrica('rechazo', 'Facturación rechazada', ingresos + rech > 0 ? rech / (ingresos + rech) : 0, 'porcentaje', [
      'Lo que los seguros no te pagan por errores, autorizaciones que faltan o prestaciones que no reconocen.',
      'Baja con más gente en facturación, un CFO y la acreditación.',
    ], { decimales: 1, tono: rech / Math.max(1, ingresos + rech) > 0.1 ? 'alerta' : 'neutro' }),
    metrica('satisfaccion', 'Satisfacción de los pacientes', o.satisfaccion, 'numero', [
      `Sigue a la calidad de la atención (${formatoNumero(cal.valor, 0)}/100) menos lo que molesta la espera.`,
      ...cal.pasos,
    ], { decimales: 0 }),
    metrica('margen', 'Margen operativo (EBITDA)', margen, 'porcentaje', [
      'Lo que queda de cada peso facturado después de médicos, insumos, sueldos y alquileres.',
      lab ? 'Un laboratorio con escala deja 15 a 25 de cada 100.' : 'Un centro médico deja 8 a 15 de cada 100.',
    ], { decimales: 0, tono: margen < 0 && v.meses >= 6 ? 'alerta' : 'neutro' }),
  );
  if (!lab) {
    const prof = D.especialidades.map((esp) => `${esp.nombre}: ${formatoNumero((o.planta[esp.id] ?? 0))} de planta y ${formatoNumero(o.prestadores[esp.id]?.cantidad ?? 0)} por prestación`).filter((_, i) => (o.planta[D.especialidades[i].id] ?? 0) + (o.prestadores[D.especialidades[i].id]?.cantidad ?? 0) > 0);
    lista.push(metrica('medicos', 'Médicos', Object.values(o.planta).reduce((s, x) => s + x, 0) + Object.values(o.prestadores).reduce((s, x) => s + x.cantidad, 0), 'numero', prof.length > 0 ? prof : ['Todavía no tenés médicos.'], { decimales: 0 }));
  }
  return lista;
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const pasos: string[] = [];
  const bienes = valorLibrosBienes(e);
  const activosNetos = Math.max(0, e.libro.saldos.caja - -e.libro.saldos.deudaBancaria) + bienes;
  const v = ventas12(e);
  const anualizar = v.meses > 0 ? 12 / v.meses : 0;
  const ventas = redondear(v.ventas * anualizar);
  const ebitda = redondear(v.ebitda * anualizar);
  if (ventas <= 0) {
    pasos.push('Todavía no atendiste: vale lo que costaron la obra y los equipos (lo que se podría recuperar), más la caja.');
    pasos.push(`Caja neta de deuda y bienes: ${formatoMoneda(activosNetos, moneda)}`);
    return { valor: redondear(activosNetos * 0.8), pasos };
  }
  if (ebitda <= 0) {
    const valor = Math.max(redondear(ventas * 0.5), redondear(activosNetos * 0.8));
    pasos.push('Todavía pierde plata: un comprador paga por los pacientes que ya vienen y por las instalaciones habilitadas.');
    pasos.push(`Ventas por año ${formatoMoneda(ventas, moneda)} × 0,5, o los bienes y la caja: ${formatoMoneda(valor, moneda)}`);
    return { valor, pasos };
  }
  let mult = 9;
  pasos.push('Múltiplo base de un negocio de salud: 9 veces la ganancia operativa anual (EBITDA). Es estable: la gente se enferma igual.');
  const crec = crecimientoVentas(e);
  const porCrec = limitar(crec * 4, -1.5, 2);
  mult += porCrec;
  if (e.historial.length >= 24) pasos.push(`${porCrec >= 0 ? '+' : ''}${formatoNumero(porCrec, 1)} por el crecimiento de las ventas (${formatoPorcentaje(crec, 0)} en el año)`);
  if (o.acreditacion.estado === 'vigente') {
    mult += 1;
    pasos.push('+1 por la acreditación de calidad');
  }
  const conc = concentracionPagador(e, o);
  if (conc.parte > 0.7) {
    const x = -(conc.parte - 0.7) * 6;
    mult += x;
    pasos.push(`${formatoNumero(x, 1)} porque ${conc.nombre} paga el ${formatoPorcentaje(conc.parte, 0)} de lo que facturás`);
  }
  const porRep = (o.reputacion - 50) / 30;
  mult += porRep;
  pasos.push(`${porRep >= 0 ? '+' : ''}${formatoNumero(porRep, 1)} por la reputación (${formatoNumero(o.reputacion, 0)}/100)`);
  const humor = p.mundo.paises[e.pais].humorInversor;
  mult *= humor;
  pasos.push(`× ${formatoNumero(humor, 2)} por el humor de los compradores de empresas`);
  if (e.pais === 'AR') {
    mult *= 0.6;
    pasos.push('× 0,6 por riesgo país');
  }
  mult = limitar(mult, 3, 13);
  const valor = Math.max(redondear(ebitda * mult), redondear(activosNetos * 0.8));
  pasos.push(`Múltiplo final: ${formatoNumero(mult, 1)} × EBITDA ${formatoMoneda(ebitda, moneda)} = ${formatoMoneda(redondear(ebitda * mult), moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena ----------------

function escena(_p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const lab = esLaboratorio(e);
  const abiertas = sedesAbiertas(o);
  const consultorios = abiertas.reduce((s, x) => s + x.consultorios, 0);
  const equiposCaros = o.equipos.filter((x) => ['tomografo', 'resonador', 'secuenciador'].includes(x.tipo)).length;
  const etapa = abiertas.length === 0 ? 0 : abiertas.length >= 4 ? 4 : abiertas.length >= 2 ? 3 : consultorios > 5 || equiposCaros > 0 ? 2 : 1;
  const lugares = lab
    ? ['Laboratorio en obra', 'Un laboratorio chico', 'Laboratorio con equipos propios', 'Laboratorio y puntos de extracción', 'Una red de laboratorios']
    : ['Centro en obra', 'Un centro chico', 'Centro médico con imágenes', 'Varios centros', 'Una red de salud'];
  const uso = limitar(o.semana.usoConsultorios, 0, 1);
  const prest = Object.values(o.prestadores).reduce((s, x) => s + x.cantidad, 0);
  const roles = lab
    ? [
        { rol: 'bioquimicos', cantidad: personas(area(e, 'bioquimicos')), ocupacion: limitar(o.semana.usoEquipos, 0, 1) },
        { rol: 'tecnicos', cantidad: personas(area(e, 'tecnicos')), ocupacion: limitar(o.semana.usoEquipos * 2, 0, 1) },
        { rol: 'extraccionistas', cantidad: personas(area(e, 'extraccionistas')), ocupacion: uso },
        { rol: 'administracion', cantidad: personas(area(e, 'administracion')) + e.equipo.ejecutivos.length, ocupacion: 0.7 },
      ]
    : [
        { rol: 'medicos', cantidad: personas(area(e, 'medicos')) + prest, ocupacion: limitar(o.semana.usoMedicos, 0, 1) },
        { rol: 'enfermeria', cantidad: personas(area(e, 'enfermeria')), ocupacion: uso },
        { rol: 'tecnicos', cantidad: personas(area(e, 'tecnicos')), ocupacion: limitar(o.semana.usoEquipos, 0, 1) },
        { rol: 'administracion', cantidad: personas(area(e, 'administracion')) + e.equipo.ejecutivos.length, ocupacion: 0.7 },
      ];
  const tiene = (t: string) => (o.equipos.some((x) => x.tipo === t && x.semanasRestantes <= 0) ? 1 : 0);
  return {
    familia: 'salud',
    etapa,
    lugar: lugares[etapa],
    personas: roles,
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: limitar(0.2 + uso * 0.8, 0.2, 1),
    luces: true,
    temporada: o.epidemia > 0 ? 'alta' : 'normal',
    alerta: o.equipos.some((x) => x.roto > 0) ? 'equipoRoto' : !lab && o.semana.espera > 2 ? 'colas' : lab && o.semana.entrega > 2.5 ? 'colas' : null,
    tablero: lab
      ? [
          { etiqueta: 'Estudios por semana', valor: formatoNumero(Object.values(o.semana.porPrestacion).reduce((s, x) => s + x.atendidas, 0), 0) },
          { etiqueta: 'Resultados en', valor: `${formatoNumero(o.semana.entrega, 1)} días` },
          { etiqueta: 'Puntos', valor: formatoNumero(o.sedes.filter((x) => x.tipo === 'punto' && x.estado === 'abierta').length) },
        ]
      : [
          { etiqueta: 'Pacientes por semana', valor: formatoNumero(o.semana.pacientes, 0) },
          { etiqueta: 'Espera', valor: `${formatoNumero(o.semana.espera, 1)} sem.` },
          { etiqueta: 'Consultorios', valor: formatoNumero(consultorios) },
        ],
    extras: {
      rubro: lab ? 1 : 0,
      consultorios: Math.min(8, consultorios),
      sala: Math.min(12, Math.round(o.semana.pacientes / Math.max(1, horasAbierto(e, o.horario)) * 1.5)),
      ecografo: tiene('ecografo'),
      rayos: tiene('rayos') + tiene('mamografo'),
      tomografo: tiene('tomografo'),
      resonador: tiene('resonador'),
      analizadores: o.equipos.filter((x) => x.semanasRestantes <= 0).length,
      guardia: o.horario === 'guardia' ? 1 : 0,
      obra: abiertas.length === 0 ? 1 : 0,
    },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ultimo = o.meses[o.meses.length - 1];
  const ventasMes = e.libro.mes.movimientos.ventas ? -e.libro.mes.movimientos.ventas : 0;
  return {
    ventasUSD: aUSD(p, e.pais, Math.max(0, ventasMes)),
    atendidas: ultimo?.atendidas ?? 0,
    demanda: ultimo?.demanda ?? 0,
    agenda: ultimo && ultimo.horasMedico > 0 ? ultimo.horasUsadas / ultimo.horasMedico : 0,
    satisfaccion: o.satisfaccion,
    reputacion: o.reputacion,
    participacion: e.mercados[0]?.participacion ?? 0,
    espera: o.semana.espera,
    entrega: o.semana.entrega,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const D = datosSalud(e);
  const cap = capacidad(p, e, o);
  const lab = esLaboratorio(e);
  const pac = o.semana.pacientes;
  const demandaPac = Object.values(o.semana.porPrestacion).reduce((s, x) => s + x.demanda, 0) / D.estudiosPorPaciente;
  const r: Record<string, number> = {
    administracion: (() => {
      const capAdm = capacidadArea(p, e, 'administracion').valor * D.facturasAdministrativo;
      const n = Object.values(o.semana.porPrestacion).reduce((s, x) => s + x.atendidas * (1 - (x.mezcla.particular ?? 0)), 0);
      return capAdm > 0 ? n / capAdm : n > 0 ? 3 : 0;
    })(),
  };
  if (lab) {
    r.extraccionistas = cap.enfermeria > 0 ? Math.max(pac, demandaPac * 0.8) / cap.enfermeria : demandaPac > 0 ? 3 : 0;
    const casa = Object.values(o.semana.porPrestacion).reduce((s, x) => s + x.enCasa, 0);
    r.bioquimicos = cap.validacion > 0 ? (casa + (o.pendientes['proceso'] ?? 0)) / cap.validacion : casa > 0 ? 3 : 0;
    const horasTec = pac * (2 / 60) + D.prestaciones.reduce((s, pr) => s + ((o.semana.porPrestacion[pr.id]?.enCasa ?? 0) * (1.2 + pr.minutos * (pr.equipo === 'microbiologia' ? 1 : 0.3))) / 60, 0);
    r.tecnicos = cap.tecnicoHoras > 0 ? horasTec / cap.tecnicoHoras : 3;
  } else {
    r.enfermeria = cap.enfermeria > 0 ? Math.max(pac, demandaPac * 0.8) / cap.enfermeria : demandaPac > 0 ? 3 : 0;
    const totalEq = Object.values(cap.equipoHoras).reduce((s, x) => s + x, 0);
    const necesario = D.equipos.reduce((s, d) => s + equiposAndando(o, d.id) * horasAbierto(e, o.horario) * 0.85, 0);
    r.tecnicos = cap.tecnicoHoras > 0 ? necesario / cap.tecnicoHoras : necesario > 0 ? 3 : 0;
    void totalEq;
    r.medicos = o.semana.usoMedicos;
  }
  return r;
}

function variables(_p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const lab = esLaboratorio(e);
  const prest = Object.values(o.prestadores).reduce((s, x) => s + x.cantidad, 0);
  const planta = personas(area(e, lab ? 'bioquimicos' : 'medicos'));
  const ult = o.meses.slice(-3);
  const atendidas = ult.reduce((s, m) => s + m.atendidas, 0) / Math.max(1, ult.length);
  return {
    abierto: sedesAbiertas(o).length > 0 ? 1 : 0,
    sedes: sedesAbiertas(o).length,
    medicos: planta + prest,
    medicosPlanta: planta,
    prestadores: prest,
    equipos: o.equipos.filter((x) => x.semanasRestantes <= 0).length,
    equiposCaros: o.equipos.filter((x) => x.semanasRestantes <= 0 && ['tomografo', 'resonador', 'secuenciador', 'mamografo', 'rayos'].includes(x.tipo)).length,
    convenioSeguros: o.convenios.seguros.estado === 'si' ? 1 : 0,
    convenioEstado: o.convenios.estado.estado === 'si' ? 1 : 0,
    atendidasMes: atendidas,
    calidad: o.semana.calidad,
    calidadBaja: Math.max(0, (60 - o.semana.calidad) / 40),
    sobrecargaMedicos: Math.max(0, o.semana.usoMedicos - 0.9) * 5,
    acreditado: o.acreditacion.estado === 'vigente' ? 1 : 0,
    epidemia: o.epidemia > 0 ? 1 : 0,
    guardia: o.horario === 'guardia' ? 1 : 0,
    esArgentina: e.pais === 'AR' ? 1 : 0,
    reputacion: o.reputacion,
    satisfaccion: o.satisfaccion,
    enfermeria: personas(area(e, lab ? 'extraccionistas' : 'enfermeria')),
    capita: o.capita ? 1 : 0,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const D = datosSalud(e);
  switch (efecto) {
    case 'reputacion':
      o.reputacion = limitar(o.reputacion + valor, 0, 100);
      return null;
    case 'satisfaccion':
      o.satisfaccion = limitar(o.satisfaccion + valor, 0, 100);
      return null;
    case 'bajaArancel': {
      const c = o.convenios.seguros;
      if (c.estado !== 'si') return null;
      c.ajuste = limitar(c.ajuste * (1 - valor), 0.4, 1.2);
      if (o.capita) o.capita.porAfiliado = redondear(o.capita.porAfiliado * (1 - valor));
      return `El arancel de los seguros baja ${formatoPorcentaje(valor, 0)}.`;
    }
    case 'arancelesAtrasados':
      for (const g of ['seguros', 'estado'] as PagadorId[]) o.convenios[g].ajuste = limitar(o.convenios[g].ajuste * (1 - valor), 0.4, 1.2);
      return null;
    case 'pierdeConvenio': {
      const c = o.convenios.seguros;
      if (c.estado !== 'si') return null;
      c.estado = 'no';
      o.capita = null;
      return 'Ya no estás en su cartilla: sus afiliados dejan de venir. Podés volver a pedir el alta, pero lleva meses.';
    }
    case 'epidemia':
      o.epidemia = Math.max(o.epidemia, Math.round(valor));
      return null;
    case 'equipoRoto': {
      const candidatos = o.equipos.filter((x) => x.semanasRestantes <= 0 && x.roto <= 0).sort((a, b) => datosEquipo(e, b.tipo).costoUSD - datosEquipo(e, a.tipo).costoUSD);
      const x = candidatos[0];
      if (!x) return null;
      x.roto = Math.round(valor);
      return `Se rompió ${datosEquipo(e, x.tipo).nombre.toLowerCase()}: ${formatoNumero(x.roto)} semanas sin usarlo${x.comodato ? ' (lo arregla el proveedor)' : ''}.`;
    }
    case 'renunciaMedico': {
      // Se va el médico que más pacientes atrae: un prestador de la especialidad con más gente, o uno de planta.
      const esp = D.especialidades.map((x) => x.id).sort((a, b) => (o.prestadores[b]?.cantidad ?? 0) + (o.planta[b] ?? 0) - ((o.prestadores[a]?.cantidad ?? 0) + (o.planta[a] ?? 0)))[0];
      if (!esp) return null;
      const pd = o.prestadores[esp];
      if (pd && pd.cantidad > 0) {
        pd.cantidad--;
      } else if ((o.planta[esp] ?? 0) > 0) {
        const a = area(e, 'medicos');
        const c = [...a.personas].sort((x, y) => y.semanasExperiencia - x.semanasExperiencia)[0];
        if (c) c.cantidad--;
        a.personas = a.personas.filter((x) => x.cantidad > 0);
        a.bajasAnio++;
      } else return null;
      // Algunos pacientes lo siguen.
      for (const pr of D.prestaciones) if (pr.especialidad === esp) o.pendientes[pr.id] = (o.pendientes[pr.id] ?? 0) * 0.5;
      o.reputacion = limitar(o.reputacion - 3, 0, 100);
      return `Se fue de ${D.especialidades.find((x) => x.id === esp)?.nombre.toLowerCase()}, y algunos pacientes se van con él.`;
    }
    case 'faltaEnfermeria': {
      const a = area(e, esLaboratorio(e) ? 'extraccionistas' : 'enfermeria');
      const total = personas(a);
      let quitar = Math.min(total - 0, Math.max(1, Math.round(total * valor)));
      if (total <= 1) return null;
      quitar = Math.min(quitar, total - 1);
      for (const c of a.personas) {
        const q = Math.min(c.cantidad, quitar);
        c.cantidad -= q;
        quitar -= q;
        a.bajasAnio += q;
        if (quitar <= 0) break;
      }
      a.personas = a.personas.filter((x) => x.cantidad > 0);
      return 'Se fue parte de enfermería: hasta que contrates, se forman colas.';
    }
    case 'clausura': {
      const s = sedesAbiertas(o)[0];
      if (!s) return null;
      s.estado = 'habilitando';
      s.semanasRestantes = Math.round(valor);
      return `${s.nombre} queda cerrada ${formatoNumero(s.semanasRestantes)} semanas hasta que corrijas lo que pidió la inspección.`;
    }
    case 'pacientesExtra':
      for (const pr of D.prestaciones) if (ofrece(p, e, o, pr)) o.pendientes[pr.id] = (o.pendientes[pr.id] ?? 0) + valor * (pr.demanda / 1000);
      return null;
  }
  void az;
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
  for (const pd of Object.values(o.prestadores)) pd.ingresoMes = r(pd.ingresoMes);
  if (o.capita) o.capita.porAfiliado = r(o.capita.porAfiliado);
  o.semana.ingresos = r(o.semana.ingresos);
  for (const m of [...o.meses, o.mesActual]) {
    m.ingresos = r(m.ingresos);
    m.rechazado = r(m.rechazado);
    m.insumos = r(m.insumos);
    m.honorarios = r(m.honorarios);
    m.derivado = r(m.derivado);
    for (const g of PAGADORES) m.porPagador[g] = r(m.porPagador[g]);
  }
}

function areaAutomatica(e: Empresa, areaId: string): string | null {
  if (!esLaboratorio(e) && areaId === 'medicos') return 'Los médicos de planta se eligen por especialidad en la pantalla del centro.';
  return null;
}

export const FAMILIA_SALUD: ModuloFamilia = {
  id: 'salud',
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
  semanasPrevision: 40,
  previsionHastaCobrar: true,
};
