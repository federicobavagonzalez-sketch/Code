// Familia 17 · Educación — rubros Colegio privado y Cursos online.
// Colegio: se vende una vez por año (la inscripción), los alumnos se quedan años y cada año pasan de grado; los
// docentes se toman por división; la reputación tarda años en construirse; el Estado habilita y pone topes.
// Cursos online: el catálogo es el producto (se graba una vez y se vende muchas veces, pero envejece); casi nadie
// termina lo que compra; las plataformas gigantes venden barato; las empresas compran licencias por empleado.

import { mercadoEpoca } from '../mundo/tecnologias';
import { RUBRO_COLEGIO } from '../../datos/rubros/colegio';
import { RUBRO_CURSOS_ONLINE } from '../../datos/rubros/cursos-online';
import type { DatosRubroEducacion, DatosTemaCurso, NivelEscolar } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, desdeUSD, fechaDe, limitar, monedaDe, nuevoId } from '../contexto';
import { entre, poisson, type EstadoAzar } from '../nucleo/azar';
import { fecha, MESES_POR_SEMANA, type Fecha } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, areaDelFundador, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, comprarBienEnCuotas, devengarDiferido, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { ContratoEmpresaCursos, CursoOnline, Empresa, EstadoEducacion, EstadoPartida, GradoColegio, MesEducacion, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

// ---------------- Datos y ayudas ----------------

export function esColegio(e: Empresa): boolean {
  return e.rubro === 'colegio';
}

export function datosEdu(e: Empresa): DatosRubroEducacion {
  return esColegio(e) ? RUBRO_COLEGIO : RUBRO_CURSOS_ONLINE;
}

export function opEdu(e: Empresa): EstadoEducacion {
  if (e.operacion.tipo !== 'educacion') throw new Error('La empresa no es de educación');
  return e.operacion;
}
const op = opEdu;

export const NOMBRE_NIVEL: Record<NivelEscolar, string> = { inicial: 'Jardín', primaria: 'Primaria', secundaria: 'Secundaria' };
export const MES_NOMBRE = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function temas(): DatosTemaCurso[] {
  return RUBRO_CURSOS_ONLINE.temas ?? [];
}

export function tema(id: string): DatosTemaCurso {
  const ts = temas();
  return ts.find((t) => t.id === id) ?? ts[0];
}

function mesVacio(): MesEducacion {
  return { ventas: 0, cuotas: 0, impago: 0, matriculas: 0, alumnos: 0, nuevos: 0, bajas: 0, cursosVendidos: 0, suscriptores: 0, reparto: 0, empresas: 0 };
}

function semanaVacia(): EstadoEducacion['semana'] {
  return { nuevos: 0, ventas: 0, sinLugar: 0, bajas: 0, cursosVendidos: 0, altasSuscripcion: 0, bajasSuscripcion: 0 };
}

// ---------------- Colegio: calendario ----------------

export function calendarioDe(e: Empresa): { inicioClases: number; cuotas: number; inscripcionDesde: number } {
  return RUBRO_COLEGIO.calendario![e.pais];
}

/** Semanas que faltan para que empiecen las próximas clases (0 = empiezan esta semana). */
export function semanasHastaClases(p: EstadoPartida, e: Empresa): number {
  const cal = calendarioDe(e);
  for (let s = p.semana; s < p.semana + 60; s++) {
    const f = fecha(s, p.anioInicio);
    if (f.mes === cal.inicioClases && f.semanaDelMes === 0) return s - p.semana;
  }
  return 52;
}

/** La inscripción está abierta desde el mes de inscripción hasta el primer mes de clases (inclusive). */
export function enInscripcion(e: Empresa, f: Fecha): boolean {
  const cal = calendarioDe(e);
  const desde = (f.mes - cal.inscripcionDesde + 12) % 12;
  const hasta = (cal.inicioClases - cal.inscripcionDesde + 12) % 12;
  return desde <= hasta;
}

function semanasDeInscripcion(e: Empresa): number {
  const cal = calendarioDe(e);
  return (((cal.inicioClases - cal.inscripcionDesde + 12) % 12) + 1) * 4.33;
}

export function cuotaReferencia(p: EstadoPartida, e: Empresa, propuestas: string[]): Centavos {
  const D = RUBRO_COLEGIO;
  const extra = (D.propuestas ?? []).filter((x) => propuestas.includes(x.id)).reduce((s, x) => s + x.precioExtra, 0);
  return redondear(desdeUSD(p, e.pais, (D.cuotaMesUSD ?? 1650) * D.ajusteSegmento[e.segmento].precio * (1 + extra), 'educacion'));
}

export function alumnosTotales(o: EstadoEducacion): number {
  return o.grados.reduce((s, g) => s + g.alumnos, 0);
}

export function divisionesTotales(o: EstadoEducacion): number {
  return o.grados.reduce((s, g) => s + g.divisiones, 0);
}

/** Divisiones que hacen falta el año que viene si se llena lo que planeaste (al menos lo que ya está anotado). */
export function divisionesProximoAnio(o: EstadoEducacion): number {
  let total = 0;
  for (const g of o.grados) {
    if (!g.abierto && g.continuan + g.inscriptos === 0) continue;
    const anotados = g.continuan + g.inscriptos;
    const plan = g.abierto && o.niveles.includes(g.nivel) ? o.divisiones[g.nivel] : 0;
    total += Math.max(anotados > 0 ? Math.ceil(anotados / (RUBRO_COLEGIO.maxAlumnosAula ?? 32)) : 0, anotados > 0 ? Math.min(plan, Math.max(1, Math.ceil(anotados / Math.max(1, o.alumnosPorAula)))) : 0);
  }
  return total;
}

/** Vacantes para el año que viene en un grado. */
export function vacantes(o: EstadoEducacion, g: GradoColegio): number {
  if (!g.abierto || !o.niveles.includes(g.nivel)) return 0;
  return Math.max(0, o.divisiones[g.nivel] * o.alumnosPorAula - g.continuan - g.inscriptos);
}

/** Docentes que necesitan unas divisiones (por nivel) con las propuestas actuales. */
function docentesPara(o: EstadoEducacion, divisionesPorGrado: { nivel: NivelEscolar; divisiones: number }[]): number {
  const D = RUBRO_COLEGIO;
  const extra = (D.propuestas ?? []).filter((x) => o.propuestas.includes(x.id)).reduce((s, x) => s + x.docentesExtra, 0);
  return divisionesPorGrado.reduce((s, g) => s + g.divisiones * ((D.docentesPorDivision ?? { inicial: 1.7, primaria: 1.9, secundaria: 2.3 })[g.nivel] + extra), 0);
}

export function necesidadesColegio(o: EstadoEducacion): { docentes: number; noDocentes: number; proximo: number } {
  const ahora = docentesPara(o, o.grados);
  const prox = docentesPara(
    o,
    o.grados.map((g) => {
      const anotados = g.continuan + g.inscriptos;
      return { nivel: g.nivel, divisiones: anotados > 0 ? Math.max(1, Math.min(o.divisiones[g.nivel], Math.ceil(anotados / Math.max(1, o.alumnosPorAula)))) : 0 };
    }),
  );
  const div = divisionesTotales(o);
  return { docentes: ahora, noDocentes: div > 0 ? div * (RUBRO_COLEGIO.noDocentesPorDivision ?? 0.55) + 1 : 0, proximo: prox };
}

// ---------------- Cursos online: precios y demanda ----------------

export function precioCurso(p: EstadoPartida, e: Empresa, t: DatosTemaCurso, o: EstadoEducacion, c?: CursoOnline): Centavos {
  const aj = RUBRO_CURSOS_ONLINE.ajusteSegmento[e.segmento];
  return redondear(desdeUSD(p, e.pais, t.precioUSD * aj.precio * o.factorPrecio * (c?.nivel === 'profesional' ? 1.4 : 1), 'servicios'));
}

export function costoProduccion(p: EstadoPartida, e: Empresa, t: DatosTemaCurso, propio: boolean, nivel: 'basico' | 'profesional'): Centavos {
  const aj = RUBRO_CURSOS_ONLINE.ajusteSegmento[e.segmento];
  const base = t.costoProduccionUSD * aj.costo * (nivel === 'profesional' ? 1.8 : 1) * (propio ? 1 : 0.15);
  return redondear(desdeUSD(p, e.pais, base, 'servicios'));
}

export function trabajoProduccion(t: DatosTemaCurso, propio: boolean, nivel: 'basico' | 'profesional'): number {
  return t.semanasProduccion * (nivel === 'profesional' ? 1.6 : 1) * (propio ? 1 : 0.3);
}

function aniosDesdeInicio(p: EstadoPartida): number {
  return p.semana / 52;
}

export interface DemandaTema {
  temaId: string;
  mercado: number;
  parte: number;
  pedidos: number;
  pasos: string[];
}

function demandaTemas(p: EstadoPartida, e: Empresa, o: EstadoEducacion): DemandaTema[] {
  const D = RUBRO_CURSOS_ONLINE;
  const aj = D.ajusteSegmento[e.segmento];
  const ep = p.mundo.paises[e.pais];
  const m = e.mercados[0];
  const comps = m ? competidoresActivos(m) : [];
  const res: DemandaTema[] = [];
  const activos = o.cursos.filter((c) => c.estado === 'activo');
  for (const t of temas()) {
    const cursos = activos.filter((c) => c.temaId === t.id);
    if (cursos.length === 0) continue;
    const mejor = cursos.reduce((a, c) => Math.max(a, c.calidad), 0);
    const calif = cursos.reduce((s, c) => s + c.calificacion, 0) / cursos.length;
    const profundidad = 1 + 0.12 * (cursos.length - 1);
    const precioRel = o.factorPrecio * (e.modelo === 'suscripcion' ? 0.9 : 1);
    const elast = D.elasticidad[e.segmento];
    // Quien busca un curso de un tema lo busca en Google o en YouTube: aunque no conozca tu marca, a veces te encuentra.
    const visible = 0.015 + e.marketing.conocimiento;
    const atrUs = atractivo({ calidad: mejor, precioRelativo: precioRel, conocimiento: visible, resenas: calif }, elast) * profundidad;
    let atrComp = 0;
    for (const c of comps) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elast);
    // Las plataformas gigantes: conocidas por todos y con descuentos enormes, pero cursos genéricos.
    const gigantes = (e.pais === 'US' ? 5 : 3) * atractivo({ calidad: 58, precioRelativo: 0.45, conocimiento: 0.85, resenas: 4.3 }, elast);
    const parte = atrUs / Math.max(1e-9, atrUs + atrComp + gigantes);
    // (lo que está de moda crece rápido unos años y después se estabiliza: como mucho se duplica)
    const crecimiento = Math.min(2, Math.pow(1 + t.tendencia, aniosDesdeInicio(p)));
    const economia = efectoEconomia(ep, D.sensibilidad.economia) * mercadoEpoca(p, e.rubro);
    const mercado = t.demandaSemanal[e.pais] * crecimiento * economia * o.golpe.factor * (D.pesoSegmento[e.segmento] / 0.4);
    res.push({
      temaId: t.id,
      mercado,
      parte,
      pedidos: mercado * parte,
      pasos: [
        `Gente por semana que compra un curso de ${t.nombre.toLowerCase()} (${e.pais === 'AR' ? 'en español, de la Argentina y el resto de Latinoamérica' : 'EE. UU.'}): ${formatoNumero(mercado, 0)}`,
        `Tu parte: ${formatoPorcentaje(parte, 1)} (mejor curso: calidad ${formatoNumero(mejor, 0)}, ${formatoNumero(calif, 1)} ★, te conoce ${formatoPorcentaje(e.marketing.conocimiento, 0)}; compiten ${comps.length} plataformas y las gigantes)`,
        `Calidad que esperan tus alumnos: ${aj.calidadEsperada}`,
      ],
    });
  }
  return res;
}

export function demandaTemasExplicada(p: EstadoPartida, e: Empresa): DemandaTema[] {
  return demandaTemas(p, e, op(e));
}

// ---------------- Colegio: demanda de inscripción ----------------

export interface DemandaInscripcion {
  porAnio: number;
  parte: number;
  pasos: string[];
}

/** Familias por año que quieren entrar a un grado de entrada (sala de 3, primer grado, primer año). */
export function demandaInscripcion(p: EstadoPartida, e: Empresa): DemandaInscripcion {
  const o = op(e);
  const D = RUBRO_COLEGIO;
  const ep = p.mundo.paises[e.pais];
  const m = e.mercados[0];
  const comps = m ? competidoresActivos(m) : [];
  const elast = D.elasticidad[e.segmento];
  const atrPropuestas = (D.propuestas ?? []).filter((x) => o.propuestas.includes(x.id)).reduce((s, x) => s + x.atractivo, 0);
  const ref = cuotaReferencia(p, e, o.propuestas);
  const precioRel = (o.cuota * (1 - o.becas * 0.5)) / Math.max(1, ref);
  const visible = o.reputacion + atrPropuestas * 0.6 + bonusCargo(e, 'marketing') * 6;
  const conoc = Math.max(0.05, e.marketing.conocimiento);
  // Una familia que busca colegio recorre los del barrio (los encuentra en el mapa o pasando por la puerta):
  // conocerte por publicidad ayuda, pero no hace falta para entrar en la lista.
  const busqueda = (c: number) => 0.2 + 0.8 * c;
  const atrUs = atractivo({ calidad: visible, precioRelativo: precioRel, conocimiento: busqueda(conoc) }, elast);
  let atrComp = 0;
  for (const c of comps) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: busqueda(c.conocimiento) }, elast);
  const parte = atrUs / Math.max(1e-9, atrUs + atrComp);
  const pool = (D.ninosPorGrado?.[e.pais] ?? 500) * efectoEconomia(ep, D.sensibilidad.economia) * o.golpe.factor;
  return {
    porAnio: pool * parte,
    parte,
    pasos: [
      `Chicos por grado en la zona que van a colegios privados: ${formatoNumero(pool, 0)}`,
      `Tu parte: ${formatoPorcentaje(parte, 1)} (reputación ${formatoNumero(o.reputacion, 0)}${atrPropuestas > 0 ? ` + propuesta` : ''}, te conoce ${formatoPorcentaje(conoc, 0)}, cuota ${formatoPorcentaje(precioRel, 0)} de la de la zona; compiten ${comps.length} colegios)`,
      'En los otros grados entran muchos menos (pocas familias cambian de colegio): alrededor de un décimo; si el grado todavía no tiene alumnos, cerca de un tercio.',
    ],
  };
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoEducacion {
  const base: EstadoEducacion = {
    tipo: 'educacion',
    grados: [],
    niveles: [],
    aulas: 0,
    aulasEnObra: 0,
    semanasObra: 0,
    semanasHabilitacion: 0,
    abierto: false,
    enClases: false,
    cuotasRestantes: 0,
    cuota: 0,
    matricula: 0,
    cuotaAnioAnterior: 0,
    indiceAnioAnterior: p.mundo.paises[e.pais].indicePrecios,
    ultimoCiclo: null,
    becas: 0.05,
    alumnosPorAula: 25,
    divisiones: { inicial: 1, primaria: 1, secundaria: 1 },
    propuestas: [],
    calidad: 55,
    resultados: 50,
    reputacion: 45,
    morosidad: 0.04,
    deudaFamilias: 0,
    topeAumento: 0,
    semanasTope: 0,
    paro: 0,
    matriculaDiferida: 0,
    cursos: [],
    factorPrecio: 1,
    precioSuscripcion: 0,
    suscriptores: 0,
    empresas: e.cliente === 'empresas',
    contratos: [],
    golpe: { factor: 1, semanas: 0, motivo: '' },
    semana: semanaVacia(),
    mesActual: mesVacio(),
    meses: [],
    siguienteNumero: 1,
  };
  if (esColegio(e)) {
    const D = RUBRO_COLEGIO;
    base.niveles = e.modelo === 'completo' ? ['inicial', 'primaria', 'secundaria'] : ['inicial', 'primaria'];
    const grados = D.grados![e.pais];
    base.grados = grados.map((g, i) => {
      const primeroDelNivel = i === 0 || grados[i - 1].nivel !== g.nivel;
      // Se abre todo el jardín y el primer grado de cada nivel que ofrecés; el resto se abre a medida que pasan de grado.
      const abierto = base.niveles.includes(g.nivel) && (g.nivel === 'inicial' || primeroDelNivel);
      return { abierto, nivel: g.nivel, nombre: g.nombre, alumnos: 0, divisiones: 0, continuan: 0, inscriptos: 0, sinLugar: 0 };
    });
    base.aulas = (D.aulasIniciales?.[e.segmento] ?? 8) + (e.modelo === 'completo' ? 2 : 0);
    base.semanasHabilitacion = D.semanasHabilitacion?.[e.pais] ?? 20;
    base.alumnosPorAula = D.alumnosPorAula?.[e.pais] ?? 25;
    base.propuestas = e.segmento === 'barato' ? [] : e.segmento === 'premium' ? ['bilingue', 'deportes'] : ['bilingue'];
    base.cuota = cuotaReferencia(p, e, base.propuestas);
    base.matricula = redondear(base.cuota * (D.matriculaCuotas ?? 1));
    base.cuotaAnioAnterior = base.cuota;
    base.reputacion = 47 + (e.segmento === 'premium' ? 5 : 0);
    base.resultados = 50;
    base.morosidad = e.pais === 'AR' ? 0.05 : 0.02;
    base.becas = e.segmento === 'barato' ? 0.08 : 0.05;
    e.mercados.push(crearMercado(p, az, 'Colegios privados de la zona', D.nombresCompetidores, 6, D.calidadCompetidores, 0, e.pais === 'US' ? 1_500_000 : 300_000, opc.ciudadId));
    return base;
  }
  const D = RUBRO_CURSOS_ONLINE;
  base.precioSuscripcion = redondear(desdeUSD(p, e.pais, (D.suscripcionMesUSD ?? 29) * D.ajusteSegmento[e.segmento].precio, 'servicios'));
  base.reputacion = 50;
  // Los dos primeros cursos, ya en producción (según a quién le vendés).
  const iniciales = e.segmento === 'barato' ? ['marketing', 'finanzas'] : e.segmento === 'premium' ? ['datos', 'liderazgo'] : ['programacion', 'marketing'];
  for (const id of iniciales) base.cursos.push(nuevoCurso(p, e, base, az, tema(id), true, 'basico'));
  e.mercados.push(crearMercado(p, az, 'Plataformas de cursos', D.nombresCompetidores, 6, D.calidadCompetidores, 0, e.pais === 'US' ? 2_000_000 : 300_000, opc.ciudadId));
  return base;
}

function nuevoCurso(p: EstadoPartida, e: Empresa, o: EstadoEducacion, az: EstadoAzar, t: DatosTemaCurso, propio: boolean, nivel: 'basico' | 'profesional'): CursoOnline {
  const aj = RUBRO_CURSOS_ONLINE.ajusteSegmento[e.segmento];
  const calidad = propio
    ? limitar(57 + (nivel === 'profesional' ? 8 : 0) + (aj.calidadEsperada - 62) * 0.6 + bonusCargo(e, 'contenido') * 22 + entre(az, -7, 7), 20, 97)
    : limitar(entre(az, 38, 84) + bonusCargo(e, 'contenido') * 10, 20, 95);
  const iguales = o.cursos.filter((c) => c.temaId === t.id).length;
  return {
    id: nuevoId(p, 'cur'),
    temaId: t.id,
    nombre: `${t.nombre}${nivel === 'profesional' ? ' (profesional)' : ''}${iguales > 0 ? ` ${iguales + 1}` : ''}`,
    propio,
    nivel,
    estado: 'produccion',
    trabajoRestante: trabajoProduccion(t, propio, nivel),
    calidad,
    calidadInicial: calidad,
    semanaLanzamiento: 0,
    alumnosActivos: 0,
    ventasSemana: 0,
    ventasMes: 0,
    ventasTotales: 0,
    ingresosTotales: 0,
    costoProduccion: costoProduccion(p, e, t, propio, nivel),
    finalizacion: t.finalizacionTipica,
    calificacion: 4,
    actualizando: false,
  };
}

function pagarCurso(p: EstadoPartida, e: Empresa, c: CursoOnline): void {
  if (c.costoProduccion <= 0) return;
  // El curso es un activo (se graba una vez y se vende dos años): se amortiza en 24 meses.
  comprarBien(p, e, `Producción del curso ${c.nombre}${c.propio ? '' : ' (edición del de un instructor)'}`, c.costoProduccion, 24, { iva: true, plazoSemanas: 4 });
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const o = op(e);
  if (!esColegio(e)) {
    for (const c of o.cursos) pagarCurso(p, e, c);
    comprarBien(p, e, 'Estudio de grabación: cámaras, luces y micrófonos', redondear(desdeUSD(p, e.pais, 9_000 * RUBRO_CURSOS_ONLINE.ajusteSegmento[e.segmento].inversion, 'obras')), 48, { iva: true });
    return;
  }
  const D = RUBRO_COLEGIO;
  const aj = D.ajusteSegmento[e.segmento];
  const adecuacion = redondear(desdeUSD(p, e.pais, (D.adecuacionAulaUSD ?? 9_000) * aj.inversion * o.aulas, 'obras'));
  comprarBienEnCuotas(p, e, 'Adecuación del edificio: aulas, baños, matafuegos y mobiliario', adecuacion, 120, 0.4, 6, 4);
  const props = (D.propuestas ?? []).filter((x) => o.propuestas.includes(x.id)).reduce((s, x) => s + x.inversionUSD, 0);
  if (props > 0) comprarBienEnCuotas(p, e, 'Equipos de la propuesta (laboratorio, campo, idiomas)', redondear(desdeUSD(p, e.pais, props * aj.inversion, 'obras')), 60, 0.4, 6, 4);
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 3_500, 'servicios')), 'Trámites de habilitación, planos y proyecto educativo', { iva: true });
  const deposito = redondear(alquilerColegio(p, e, o) * 2);
  mover(e.libro, p.semana, 'Depósito del alquiler del edificio (2 meses)', 'depositos', 'caja', Math.min(Math.max(0, e.libro.saldos.caja), deposito), 'inversion');
}

export function alquilerColegio(p: EstadoPartida, e: Empresa, o: EstadoEducacion): Centavos {
  const D = RUBRO_COLEGIO;
  return redondear(desdeUSD(p, e.pais, (D.alquilerAulaMesUSD ?? 1500) * D.ajusteSegmento[e.segmento].costo * o.aulas, 'alquileres'));
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  o.semana = semanaVacia();
  const sucesos = esColegio(e) ? semanaColegio(p, e, o, az) : semanaOnline(p, e, o, az);
  if (o.golpe.semanas > 0 && --o.golpe.semanas <= 0) {
    o.golpe = { factor: 1, semanas: 0, motivo: '' };
    sucesos.push({ tipo: 'mercado', titulo: 'La demanda se normaliza', texto: 'Pasó el golpe: las familias y los alumnos vuelven a comportarse como siempre.', frena: false });
  }
  return sucesos;
}

/** Calidad de lo que se enseña hoy (0..100). */
export function calidadColegio(e: Empresa, o: EstadoEducacion, cobDocentes: number): { valor: number; pasos: string[] } {
  const D = RUBRO_COLEGIO;
  const ideal = D.alumnosPorAula?.[e.pais] ?? 25;
  const div = divisionesTotales(o);
  const promedio = div > 0 ? alumnosTotales(o) / div : o.alumnosPorAula;
  const hacinamiento = promedio / ideal;
  const aula = hacinamiento > 1 ? -28 * (hacinamiento - 1) : 9 * (1 - hacinamiento);
  const doc = area(e, 'docentes');
  const sueldo = (doc.nivelSueldo - 1) * 45;
  const moral = (doc.moral - 60) / 4;
  const falta = -50 * Math.max(0, 1 - cobDocentes);
  const dir = bonusCargo(e, 'academico') * 25;
  const prop = (D.propuestas ?? []).filter((x) => o.propuestas.includes(x.id)).reduce((s, x) => s + x.atractivo * 0.5, 0);
  const seg = e.segmento === 'premium' ? 6 : e.segmento === 'barato' ? -5 : 0;
  const paro = o.paro > 0 ? -15 : 0;
  const valor = limitar(50 + aula + sueldo + moral + falta + dir + prop + seg + paro, 5, 98);
  return {
    valor,
    pasos: [
      `Base 50`,
      `Alumnos por división: ${formatoNumero(promedio, 1)} (lo normal: ${ideal}) → ${aula >= 0 ? '+' : ''}${formatoNumero(aula, 1)}`,
      `Sueldo docente ${formatoPorcentaje(doc.nivelSueldo, 0)} del mercado → ${sueldo >= 0 ? '+' : ''}${formatoNumero(sueldo, 1)}; moral ${formatoNumero(doc.moral, 0)} → ${moral >= 0 ? '+' : ''}${formatoNumero(moral, 1)}`,
      falta < 0 ? `Faltan docentes (cubrís ${formatoPorcentaje(cobDocentes, 0)}) → ${formatoNumero(falta, 1)}` : 'Docentes completos',
      dir > 0 ? `Dirección de estudios → +${formatoNumero(dir, 1)}` : 'Sin dirección de estudios',
      prop > 0 ? `Propuesta (${o.propuestas.length}) → +${formatoNumero(prop, 1)}` : 'Sin propuesta especial',
      paro < 0 ? 'Paro docente en curso → −15' : '',
      `= ${formatoNumero(valor, 0)}`,
    ].filter(Boolean),
  };
}

function semanaColegio(p: EstadoPartida, e: Empresa, o: EstadoEducacion, az: EstadoAzar): Suceso[] {
  const D = RUBRO_COLEGIO;
  const sucesos: Suceso[] = [];
  const f = fechaDe(p);
  const cal = calendarioDe(e);
  const moneda = monedaDe(e.pais);
  const aj = D.ajusteSegmento[e.segmento];
  const ep = p.mundo.paises[e.pais];

  // Habilitación y obras.
  if (o.semanasHabilitacion > 0 && --o.semanasHabilitacion <= 0) {
    const hasta = semanasHastaClases(p, e);
    sucesos.push({ tipo: 'empresa', titulo: '¡Colegio habilitado!', texto: `Ya tenés la habilitación. Las clases empiezan en ${MES_NOMBRE[cal.inicioClases]} (en ${formatoNumero(hasta)} semanas): ahora hay que llenar las vacantes. Las familias se anotan desde ${MES_NOMBRE[cal.inscripcionDesde]}.`, frena: true });
  }
  if (o.aulasEnObra > 0 && --o.semanasObra <= 0) {
    o.aulas += o.aulasEnObra;
    sucesos.push({ tipo: 'empresa', titulo: 'Terminó la obra', texto: `Tenés ${o.aulasEnObra} aulas más (en total ${o.aulas}).`, frena: false });
    o.aulasEnObra = 0;
  }
  if (o.paro > 0) o.paro--;
  if (o.semanasTope > 0 && --o.semanasTope <= 0) {
    o.topeAumento = 0;
    sucesos.push({ tipo: 'mercado', titulo: 'Se levantó el tope a las cuotas', texto: 'Ya podés volver a ajustar la cuota libremente.', frena: false });
  }

  // Comienzo de la inscripción: las familias que siguen se reinscriben (y pagan la matrícula).
  if (f.mes === cal.inscripcionDesde && f.semanaDelMes === 0) sucesos.push(...reinscripcion(p, e, o));
  // Inicio de clases: pasan de grado, egresan los últimos y entran los nuevos.
  if (f.mes === cal.inicioClases && f.semanaDelMes === 0) sucesos.push(...inicioDeClases(p, e, o));

  // Inscripción de familias nuevas (solo si vas a estar habilitado cuando empiecen las clases).
  const hasta = semanasHastaClases(p, e);
  const puedeInscribir = enInscripcion(e, f) && o.semanasHabilitacion <= hasta && !(f.mes === cal.inicioClases && f.semanaDelMes > 2);
  const poblacion = (D.ninosPorGrado?.[e.pais] ?? 500) * o.grados.length;
  let alcance = 0;
  for (const canal of D.canales) {
    const ef = efectoCanal(p, e, canal, poblacion, 1);
    alcance += (ef.contactos / poblacion) * canal.construyeMarca * 0.5;
  }
  // Boca a boca de las familias contentas (y el edificio, que se ve).
  alcance += (alumnosTotales(o) / poblacion) * 0.04 * limitar((o.reputacion - 40) / 40, 0, 1.3) + 0.0015;
  actualizarConocimiento(e, alcance, 0.006);
  if (puedeInscribir) {
    const dem = demandaInscripcion(p, e);
    // En el primer mes de clases entran pocos (los que se mudaron o cambiaron a último momento).
    const porSemana = dem.porAnio / semanasDeInscripcion(e) * (f.mes === cal.inicioClases ? 0.4 : 1);
    o.grados.forEach((g, i) => {
      if (!g.abierto || !o.niveles.includes(g.nivel)) return;
      const entrada = i === 0 || o.grados[i - 1].nivel !== g.nivel;
      // (a un grado que todavía no tiene alumnos se pasan más familias: un colegio nuevo atrae a las que buscaban cambiar)
      const pedidos = poisson(az, porSemana * (entrada ? 1 : g.alumnos + g.continuan > 0 ? 0.1 : 0.3) * (1 + bonusCargo(e, 'marketing') * 0.3));
      if (pedidos <= 0) return;
      const lugar = f.mes === cal.inicioClases && f.semanaDelMes <= 2 ? Math.max(0, g.divisiones * o.alumnosPorAula - g.alumnos) : vacantes(o, g);
      const entran = Math.min(pedidos, lugar);
      g.sinLugar += pedidos - entran;
      o.semana.sinLugar += pedidos - entran;
      if (entran <= 0) return;
      const cobro = entran * o.matricula;
      if (f.mes === cal.inicioClases && f.semanaDelMes <= 2) {
        // Ya empezaron las clases: entran directo al grado y la matrícula se reconoce enseguida.
        g.alumnos += entran;
        if (g.divisiones === 0) g.divisiones = 1;
        vender(p, e, cobro, `Matrículas de alumnos nuevos (${g.nombre})`, { exento: true, sinBrutos: true, comision: 0.01 });
      } else {
        g.inscriptos += entran;
        vender(p, e, cobro, `Matrículas de alumnos nuevos para el año que viene (${g.nombre})`, { diferido: true, exento: true, sinBrutos: true, comision: 0.01 });
        o.matriculaDiferida += cobro;
      }
      o.semana.nuevos += entran;
      o.mesActual.nuevos += entran;
      o.mesActual.matriculas += cobro;
    });
  }

  // Docentes y personal: el colegio toma lo que piden las divisiones (y unas semanas antes de empezar, las del año que viene).
  const nec = necesidadesColegio(o);
  const fund = areaDelFundador(p, e);
  const prepararse = hasta <= 6 && o.semanasHabilitacion <= hasta;
  const objetivoDoc = Math.max(nec.docentes, prepararse ? nec.proximo : 0) - (fund?.area === 'docentes' ? 0.5 : 0);
  area(e, 'docentes').objetivo = Math.max(0, Math.ceil(objetivoDoc - 0.15));
  const objetivoNo = Math.max(nec.noDocentes, prepararse && nec.proximo > 0 ? nec.proximo / 2 * (D.noDocentesPorDivision ?? 0.55) + 1 : 0);
  area(e, 'noDocentes').objetivo = Math.max(0, Math.ceil(objetivoNo - 0.2));
  const capDoc = capacidadArea(p, e, 'docentes', bonusCargo(e, 'academico')).valor;
  const cobDoc = nec.docentes > 0 ? limitar(capDoc / nec.docentes, 0, 1.3) : 1;

  // Calidad, resultados y reputación.
  const cal1 = calidadColegio(e, o, cobDoc);
  o.calidad = cal1.valor;
  if (o.enClases) o.resultados = limitar(o.resultados + (o.calidad - o.resultados) * 0.02, 0, 100);
  const velRep = o.resultados < o.reputacion ? 0.01 : 0.005;
  if (o.abierto) o.reputacion = limitar(o.reputacion + (o.resultados - o.reputacion) * velRep, 0, 100);

  // Cuotas: se cobran el primer día de cada mes de clases. Una parte no se cobra (morosidad).
  if (o.cuotasRestantes > 0 && f.semanaDelMes === 0 && !(f.mes === cal.inicioClases && o.cuotasRestantes < cal.cuotas)) {
    const alumnos = alumnosTotales(o);
    const bruto = redondear(alumnos * o.cuota * (1 - o.becas * 0.5));
    const crisis = 1 - efectoEconomia(ep, 1);
    const objetivoMora = limitar((e.pais === 'AR' ? 0.05 : 0.02) + Math.max(0, crisis) * 0.4 - bonusCargo(e, 'finanzas') * 0.04 + (o.golpe.factor < 0.8 ? 0.06 : 0), 0.005, 0.4);
    o.morosidad = limitar(o.morosidad + (objetivoMora - o.morosidad) * 0.3, 0, 0.5);
    const impago = redondear(bruto * o.morosidad);
    const cobrado = bruto - impago;
    if (cobrado > 0) vender(p, e, cobrado, `Cuotas de ${MES_NOMBRE[f.mes]} (${alumnos} alumnos)`, { exento: true, sinBrutos: true, plazoSemanas: 1, comision: 0.01 });
    o.deudaFamilias += impago;
    o.cuotasRestantes--;
    o.mesActual.cuotas += cobrado;
    o.mesActual.impago += impago;
    o.semana.ventas += cobrado;
    if (o.cuotasRestantes === 0) {
      o.enClases = false;
      sucesos.push({ tipo: 'empresa', titulo: 'Terminaron las clases', texto: `Cerró el año lectivo. Hasta ${MES_NOMBRE[cal.inicioClases]} no entran cuotas, pero los sueldos siguen: la matrícula del año que viene ayuda a cruzar las vacaciones.`, frena: false });
    }
  }
  // Durante el año, algunas familias se mudan o se van.
  if (o.enClases && f.semanaDelMes === 0) {
    for (const g of o.grados) {
      const bajas = Math.min(g.alumnos, poisson(az, g.alumnos * (0.003 + Math.max(0, 50 - o.reputacion) / 4000)));
      g.alumnos -= bajas;
      o.semana.bajas += bajas;
      o.mesActual.bajas += bajas;
    }
  }

  // Costos del edificio (desde la habilitación), materiales y propuesta.
  if (o.semanasHabilitacion <= 0) {
    gastar(p, e, 'alquileres', redondear(alquilerColegio(p, e, o) * MESES_POR_SEMANA), 'Alquiler del edificio', { iva: true });
    gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, (D.fijoAulaMesUSD ?? 600) * aj.costo * o.aulas, 'servicios') * MESES_POR_SEMANA), 'Luz, gas, limpieza, seguros y mantenimiento', { iva: true });
    const fijoProp = (D.propuestas ?? []).filter((x) => o.propuestas.includes(x.id)).reduce((s, x) => s + x.fijoMesUSD, 0);
    if (fijoProp > 0 && o.abierto) gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, fijoProp * aj.costo, 'servicios') * MESES_POR_SEMANA), 'Campo de deportes, laboratorio y micros', { iva: true });
  }
  if (o.enClases) {
    const alumnos = alumnosTotales(o);
    const porAlumno = (D.materialAlumnoMesUSD ?? 25) + (D.propuestas ?? []).filter((x) => o.propuestas.includes(x.id)).reduce((s, x) => s + x.costoAlumnoMesUSD, 0);
    gastar(p, e, 'costoVentas', redondear(alumnos * desdeUSD(p, e.pais, porAlumno * aj.costo, 'educacion') * MESES_POR_SEMANA), 'Materiales, comedor, seguros escolares y salidas', { iva: true, plazoSemanas: 2 });
  }
  void moneda;
  return sucesos;
}

/** Comienzo de la inscripción: cada familia decide si sigue. La matrícula de los que siguen se cobra ahora. */
function reinscripcion(p: EstadoPartida, e: Empresa, o: EstadoEducacion): Suceso[] {
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  if (!o.abierto || alumnosTotales(o) === 0) return sucesos;
  const ep = p.mundo.paises[e.pais];
  const aumentoReal = (o.cuota / Math.max(1, o.cuotaAnioAnterior)) / (ep.indicePrecios / Math.max(1e-9, o.indiceAnioAnterior)) - 1;
  const crisis = Math.max(0, 1 - efectoEconomia(ep, 1));
  const esperada = RUBRO_COLEGIO.ajusteSegmento[e.segmento].calidadEsperada;
  const ret = limitar(
    0.955 - Math.max(0, aumentoReal) * 0.5 - crisis * 0.3 + (o.reputacion - 60) / 300 - Math.max(0, esperada - o.resultados) / 150 + bonusCargo(e, 'marketing') * 0.03 - (o.paro > 0 ? 0.02 : 0),
    0.55,
    0.99,
  );
  let siguen = 0;
  let total = 0;
  for (let i = o.grados.length - 1; i >= 0; i--) {
    const g = o.grados[i];
    total += g.alumnos;
    const sig = o.grados[i + 1];
    if (!sig) continue;
    let r = ret;
    if (sig.nivel !== g.nivel) r *= o.niveles.includes(sig.nivel) ? (sig.nivel === 'primaria' ? 0.88 : 0.75) : 0;
    const n = Math.round(g.alumnos * r);
    sig.continuan = n;
    siguen += n;
  }
  const cobro = siguen * o.matricula;
  if (cobro > 0) {
    vender(p, e, cobro, `Matrículas de reinscripción (${siguen} alumnos)`, { diferido: true, exento: true, sinBrutos: true, comision: 0.01 });
    o.matriculaDiferida += cobro;
    o.mesActual.matriculas += cobro;
  }
  // Para reinscribirse hay que estar al día: se recupera parte de la deuda de las familias.
  const recupero = redondear(o.deudaFamilias * 0.5);
  if (recupero > 0) vender(p, e, recupero, 'Cuotas atrasadas que pagaron al reinscribirse', { exento: true, sinBrutos: true });
  o.deudaFamilias = 0;
  o.ultimoCiclo = { retencion: total > 0 ? siguen / total : ret, nuevos: 0, egresados: 0, sinLugar: 0, aumentoReal };
  sucesos.push({
    tipo: 'empresa',
    titulo: 'Abrió la inscripción',
    texto: `Se reinscribieron ${formatoNumero(siguen)} alumnos (${formatoPorcentaje(total > 0 ? siguen / total : 0, 0)}) y pagaron ${formatoMoneda(cobro, moneda)} de matrícula${aumentoReal > 0.03 ? `; el aumento de la cuota (${formatoPorcentaje(aumentoReal, 0)} por encima de la inflación) espantó a algunas familias` : ''}. Ahora hay que llenar las vacantes.`,
    frena: false,
  });
  return sucesos;
}

function inicioDeClases(p: EstadoPartida, e: Empresa, o: EstadoEducacion): Suceso[] {
  const sucesos: Suceso[] = [];
  const cal = calendarioDe(e);
  const moneda = monedaDe(e.pais);
  if (o.semanasHabilitacion > 0) {
    // Sin habilitación no se puede abrir: se devuelve la matrícula.
    const devolver = Math.min(o.matriculaDiferida, -e.libro.saldos.ingresosDiferidos);
    if (devolver > 0) mover(e.libro, p.semana, 'Devolución de matrículas (sin habilitación)', 'ingresosDiferidos', 'caja', Math.min(devolver, Math.max(0, e.libro.saldos.caja)));
    const habia = o.grados.reduce((t, g) => t + g.inscriptos, 0);
    o.matriculaDiferida = 0;
    for (const g of o.grados) g.inscriptos = 0;
    // (si nadie se había anotado, no hay nada que avisar: el colegio abre el año que viene, como estaba previsto)
    if (habia > 0) sucesos.push({ tipo: 'empresa', titulo: 'No llegaste a abrir este año', texto: `La habilitación no salió a tiempo: les devolviste la matrícula a ${formatoNumero(habia)} familias y abrís el año que viene.`, frena: true });
    return sucesos;
  }
  const egresados = o.grados[o.grados.length - 1]?.alumnos ?? 0;
  let nuevos = 0;
  let sinLugar = 0;
  const maxAula = RUBRO_COLEGIO.maxAlumnosAula ?? 32;
  for (const g of o.grados) {
    const alumnos = g.continuan + g.inscriptos;
    nuevos += g.inscriptos;
    sinLugar += g.sinLugar;
    g.alumnos = alumnos;
    if (alumnos > 0) g.abierto = true;
    const plan = Math.max(1, o.divisiones[g.nivel]);
    g.divisiones = alumnos > 0 ? Math.max(Math.ceil(alumnos / maxAula), Math.min(plan, Math.ceil(alumnos / Math.max(1, o.alumnosPorAula)))) : 0;
    g.continuan = 0;
    g.inscriptos = 0;
    g.sinLugar = 0;
  }
  // Si no alcanzan las aulas, se juntan divisiones (más alumnos por aula).
  let exceso = divisionesTotales(o) - o.aulas;
  for (const g of [...o.grados].sort((a, b) => b.divisiones - a.divisiones)) {
    while (exceso > 0 && g.divisiones > 1 && Math.ceil(g.alumnos / (g.divisiones - 1)) <= maxAula + 4) {
      g.divisiones--;
      exceso--;
    }
  }
  const devengar = Math.min(o.matriculaDiferida, -e.libro.saldos.ingresosDiferidos);
  if (devengar > 0) devengarDiferido(p, e, devengar, 'Matrículas del año lectivo que empieza');
  o.matriculaDiferida = 0;
  o.cuotasRestantes = cal.cuotas;
  o.enClases = alumnosTotales(o) > 0;
  const primero = !o.abierto;
  o.abierto = o.abierto || o.enClases;
  o.cuotaAnioAnterior = o.cuota;
  o.indiceAnioAnterior = p.mundo.paises[e.pais].indicePrecios;
  if (o.ultimoCiclo) {
    o.ultimoCiclo.nuevos = nuevos;
    o.ultimoCiclo.egresados = egresados;
    o.ultimoCiclo.sinLugar = sinLugar;
  } else o.ultimoCiclo = { retencion: 1, nuevos, egresados, sinLugar, aumentoReal: 0 };
  const total = alumnosTotales(o);
  sucesos.push({
    tipo: 'empresa',
    titulo: primero ? '¡Empezaron las primeras clases!' : 'Empezó el año lectivo',
    texto: `${formatoNumero(total)} alumnos en ${formatoNumero(divisionesTotales(o))} divisiones (${formatoNumero(nuevos)} nuevos${egresados > 0 ? `, ${formatoNumero(egresados)} egresaron` : ''}${sinLugar > 0 ? `; ${formatoNumero(sinLugar)} familias se quedaron sin vacante` : ''}). Cuota: ${formatoMoneda(o.cuota, moneda)} por mes, ${cal.cuotas} cuotas.`,
    frena: primero,
  });
  return sucesos;
}

function semanaOnline(p: EstadoPartida, e: Empresa, o: EstadoEducacion, az: EstadoAzar): Suceso[] {
  const D = RUBRO_CURSOS_ONLINE;
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const aj = D.ajusteSegmento[e.segmento];

  // Producción: el equipo de contenidos reparte su tiempo entre los cursos que graba o actualiza.
  const trabajos = o.cursos.filter((c) => c.estado === 'produccion' || c.actualizando);
  const cap = capacidadArea(p, e, 'produccion', bonusCargo(e, 'contenido')).valor;
  if (trabajos.length > 0 && cap > 0) {
    const porCurso = cap / trabajos.length;
    for (const c of trabajos) {
      c.trabajoRestante -= porCurso;
      if (c.trabajoRestante > 0) continue;
      c.trabajoRestante = 0;
      if (c.estado === 'produccion') {
        c.estado = 'activo';
        c.semanaLanzamiento = p.semana;
        sucesos.push({ tipo: 'empresa', titulo: `Lanzaste el curso ${c.nombre}`, texto: `Ya está a la venta. Calidad ${formatoNumero(c.calidad, 0)} de 100${c.propio ? '' : ' (es de un instructor: se lleva una parte de cada venta)'}.`, frena: false });
      } else {
        c.actualizando = false;
        c.calidad = c.calidadInicial;
        sucesos.push({ tipo: 'empresa', titulo: `Actualizaste ${c.nombre}`, texto: 'El curso vuelve a estar al día.', frena: false });
      }
    }
  }

  // Marca: anuncios, contenido gratis y los alumnos que recomiendan.
  const poblacion = temas().reduce((s, t) => s + t.demandaSemanal[e.pais], 0) * 20;
  let alcance = 0;
  for (const canal of D.canales) {
    const ef = efectoCanal(p, e, canal, poblacion, 1);
    alcance += (ef.contactos / poblacion) * canal.construyeMarca * 0.7;
  }
  const activos = o.cursos.filter((c) => c.estado === 'activo');
  const califProm = activos.length > 0 ? activos.reduce((s, c) => s + c.calificacion, 0) / activos.length : 4;
  const alumnosActivos = activos.reduce((s, c) => s + c.alumnosActivos, 0);
  alcance += (alumnosActivos / poblacion) * 0.05 * limitar(califProm - 3.6, 0, 1.4);
  actualizarConocimiento(e, alcance, 0.012);

  // Ventas por tema y, dentro de cada tema, por curso según su calidad.
  const dem = demandaTemas(p, e, o);
  const suscripcion = e.modelo === 'suscripcion';
  let ventas = 0;
  let reparto = 0;
  for (const x of dem) {
    const t = tema(x.temaId);
    const cursos = activos.filter((c) => c.temaId === x.temaId);
    const pesos = cursos.map((c) => Math.exp((c.calidad - 60) / 15));
    const sumP = pesos.reduce((s, w) => s + w, 0);
    if (suscripcion) {
      // En la suscripción, los interesados se suscriben (y miran los cursos de ese tema).
      const altas = poisson(az, x.pedidos * 0.55);
      o.suscriptores += altas;
      o.semana.altasSuscripcion += altas;
      cursos.forEach((c, i) => {
        const n = (altas + o.suscriptores * 0.02) * (pesos[i] / sumP);
        c.ventasSemana = n;
        c.alumnosActivos = c.alumnosActivos * 0.9 + n;
      });
      continue;
    }
    cursos.forEach((c, i) => {
      const n = poisson(az, x.pedidos * (pesos[i] / sumP));
      c.ventasSemana = n;
      c.alumnosActivos = c.alumnosActivos * 0.9 + n;
      if (n <= 0) return;
      // Devoluciones: los cursos flojos se devuelven más.
      const devolucion = limitar(0.04 + Math.max(0, aj.calidadEsperada - c.calidad) / 300, 0, 0.3);
      const netos = Math.max(0, Math.round(n * (1 - devolucion)));
      const ingreso = netos * precioCurso(p, e, t, o, c);
      if (ingreso <= 0) return;
      vender(p, e, ingreso, `Ventas del curso ${c.nombre} (${netos})`, { comision: 0.045 });
      c.ventasMes += netos;
      c.ventasTotales += netos;
      c.ingresosTotales += ingreso;
      ventas += ingreso;
      o.semana.cursosVendidos += netos;
      o.mesActual.cursosVendidos += netos;
      if (!c.propio) reparto += redondear(ingreso * (D.repartoInstructor ?? 0.4));
    });
  }
  if (suscripcion) {
    // Bajas: más si el catálogo no se renueva o si los cursos son flojos.
    const nuevosRecientes = activos.filter((c) => p.semana - c.semanaLanzamiento < 26).length;
    const novedad = activos.length > 0 ? nuevosRecientes / activos.length : 0;
    const bajaMes = limitar(0.07 + Math.max(0, 0.25 - novedad) * 0.25 + Math.max(0, aj.calidadEsperada - promedioCalidad(o)) / 250 + Math.max(0, 6 - activos.length) * 0.012, 0.03, 0.4);
    const bajas = Math.min(o.suscriptores, poisson(az, o.suscriptores * bajaMes / 4.33));
    o.suscriptores -= bajas;
    o.semana.bajasSuscripcion += bajas;
    const ingreso = redondear(o.suscriptores * o.precioSuscripcion * MESES_POR_SEMANA);
    if (ingreso > 0) vender(p, e, ingreso, `Suscripciones (${formatoNumero(o.suscriptores)} suscriptores)`, { comision: 0.045 });
    ventas += ingreso;
    // A los instructores se les paga según cuánto se miran sus cursos.
    const minutos = activos.reduce((s, c) => s + c.alumnosActivos, 0);
    const deInstructores = activos.filter((c) => !c.propio).reduce((s, c) => s + c.alumnosActivos, 0);
    if (minutos > 0) reparto += redondear(ingreso * (D.repartoInstructor ?? 0.4) * (deInstructores / minutos));
  }
  if (reparto > 0) {
    gastar(p, e, 'costoVentas', reparto, 'Parte de los instructores', { plazoSemanas: 4 });
    o.mesActual.reparto += reparto;
  }

  // Empresas: licencias por empleado por año (se cobran por adelantado).
  if (o.empresas && activos.length >= 3) {
    const vend = capacidadArea(p, e, 'ventas', bonusCargo(e, 'comercial')).valor;
    const pesoEmpresas = activos.reduce((s, c) => s + tema(c.temaId).empresas, 0) / Math.max(1, activos.length);
    const prob = vend * 0.03 * Math.pow(califProm / 4.3, 2) * Math.min(1.5, activos.length / 6) * pesoEmpresas * efectoEconomia(p.mundo.paises[e.pais], 0.8);
    const n = poisson(az, prob);
    for (let i = 0; i < n; i++) {
      const asientos = Math.round(entre(az, 25, 280) * (e.pais === 'US' ? 1 : 0.6));
      sucesos.push(nuevoContrato(p, e, o, asientos, az));
    }
  }
  for (const k of [...o.contratos]) {
    const sem = redondear(k.precioAnual / 52);
    const monto = Math.min(sem, k.pendiente);
    if (monto > 0) {
      devengarDiferido(p, e, monto, `Licencias de ${k.empresa}`);
      k.pendiente -= monto;
      o.mesActual.empresas += monto;
    }
    if (p.semana >= k.semanaFin) {
      const finProm = activos.length > 0 ? activos.reduce((s, c) => s + c.finalizacion / tema(c.temaId).finalizacionTipica, 0) / activos.length : 0.5;
      const pRenueva = limitar(0.45 + (finProm - 1) * 0.3 + (califProm - 4) * 0.3 + bonusCargo(e, 'comercial') * 0.3, 0.1, 0.92);
      o.contratos = o.contratos.filter((x) => x.id !== k.id);
      if (k.pendiente > 0) {
        devengarDiferido(p, e, k.pendiente, `Licencias de ${k.empresa}`);
        k.pendiente = 0;
      }
      if (entre(az, 0, 1) < pRenueva) {
        const nuevo = nuevoContrato(p, e, o, k.asientos, az, k.empresa);
        sucesos.push({ ...nuevo, titulo: `${k.empresa} renovó sus licencias` });
      } else {
        sucesos.push({ tipo: 'empresa', titulo: `${k.empresa} no renovó`, texto: `Se va un contrato de ${formatoNumero(k.asientos)} licencias (${formatoMoneda(k.precioAnual, moneda)} por año). Sus empleados casi no terminaban los cursos.`, frena: false });
      }
    }
  }

  // Alumnos, tutores y finalización.
  const totalActivos = activos.reduce((s, c) => s + c.alumnosActivos, 0) + o.contratos.reduce((s, k) => s + k.asientos * 0.25, 0);
  const necTut = totalActivos / (D.alumnosPorTutor ?? 600);
  const capTut = capacidadArea(p, e, 'tutores').valor;
  const cobTut = necTut > 0 ? limitar(capTut / necTut, 0, 1.4) : 1;
  for (const c of o.cursos) {
    if (c.estado !== 'activo') continue;
    const t = tema(c.temaId);
    c.calidad = limitar(c.calidad - (c.calidadInicial * t.vejez) / 52, 5, 100);
    c.finalizacion = limitar(t.finalizacionTipica * Math.pow(c.calidad / 62, 1.2) * (0.72 + 0.35 * Math.min(cobTut, 1.2)) * (1 + bonusCargo(e, 'contenido') * 0.3), 0.01, 0.8);
    const objetivo = limitar(2.6 + c.calidad / 40 + (c.finalizacion / t.finalizacionTipica - 1) * 0.4, 1, 5);
    c.calificacion = limitar(c.calificacion + (objetivo - c.calificacion) * 0.05, 1, 5);
  }
  o.reputacion = limitar(o.reputacion + ((califProm - 3) * 40 - o.reputacion) * 0.02, 0, 100);

  // Plataforma: hosting y video por alumno activo, más lo fijo.
  const plataforma = redondear((desdeUSD(p, e.pais, (D.plataformaAlumnoMesUSD ?? 0.4) * totalActivos + 400, 'software')) * MESES_POR_SEMANA);
  gastar(p, e, 'gastosGenerales', plataforma, 'Plataforma, video y herramientas', { iva: true });
  o.semana.ventas += ventas;
  return sucesos;
}

function promedioCalidad(o: EstadoEducacion): number {
  const a = o.cursos.filter((c) => c.estado === 'activo');
  return a.length > 0 ? a.reduce((s, c) => s + c.calidad, 0) / a.length : 0;
}

const NOMBRES_EMPRESAS = ['Logística del Sur', 'Banco Andino', 'Grupo Tierra Alta', 'Seguros La Ribera', 'Química Pampa', 'Telecom Horizonte', 'Alimentos Don Julio', 'Retail Norte', 'Energía Austral', 'Laboratorios Cumbre', 'Constructora Delta', 'Software del Plata'];

function nuevoContrato(p: EstadoPartida, e: Empresa, o: EstadoEducacion, asientos: number, az: EstadoAzar, nombre?: string): Suceso {
  const D = RUBRO_CURSOS_ONLINE;
  const moneda = monedaDe(e.pais);
  const empresa = nombre ?? NOMBRES_EMPRESAS[Math.floor(entre(az, 0, NOMBRES_EMPRESAS.length)) % NOMBRES_EMPRESAS.length];
  const precioAnual = redondear(asientos * desdeUSD(p, e.pais, (D.licenciaAsientoAnioUSD ?? 240) * D.ajusteSegmento[e.segmento].precio, 'software'));
  vender(p, e, precioAnual, `Licencias anuales para ${empresa} (${asientos} empleados)`, { diferido: true, plazoSemanas: 6, origen: 'empresas' });
  const k: ContratoEmpresaCursos = { id: nuevoId(p, 'lic'), empresa, asientos, precioAnual, semanaInicio: p.semana, semanaFin: p.semana + 52, pendiente: precioAnual };
  o.contratos.push(k);
  return { tipo: 'empresa', titulo: `Contrato con ${empresa}`, texto: `${formatoNumero(asientos)} licencias por un año: ${formatoMoneda(precioAnual, moneda)}, que se cobran ahora y se reconocen mes a mes.`, frena: false };
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const sucesos: Suceso[] = [];
  const ep = p.mundo.paises[e.pais];
  const mov = e.libro.mes.movimientos;
  o.mesActual.ventas = -(mov.ventas ?? 0) + 0;
  o.mesActual.alumnos = esColegio(e) ? alumnosTotales(o) : o.cursos.reduce((s, c) => s + (c.estado === 'activo' ? c.alumnosActivos : 0), 0);
  o.mesActual.suscriptores = o.suscriptores;
  o.meses.push(o.mesActual);
  if (o.meses.length > 36) o.meses.shift();
  o.mesActual = mesVacio();
  for (const c of o.cursos) c.ventasMes = 0;

  if (esColegio(e)) {
    // Ajuste de la cuota por inflación (si lo elegiste), con el tope de la ley si lo hay.
    if (e.politicas.indexarPrecios) {
      const inf = Math.pow(1 + ep.inflacionAnual, 1 / 12) - 1;
      const sube = o.topeAumento > 0 ? Math.min(inf, o.topeAumento / 12) : inf;
      o.cuota = redondear(o.cuota * (1 + sube));
      o.matricula = redondear(o.matricula * (1 + sube));
    }
    const m = e.mercados[0];
    if (m) {
      const total = alumnosTotales(o);
      const mercado = (RUBRO_COLEGIO.ninosPorGrado?.[e.pais] ?? 500) * o.grados.length;
      m.participacion = limitar(total / Math.max(1, mercado), 0, 1);
      for (const c of competidoresActivos(m)) c.ventasSemana = mercado * c.participacion;
      sucesos.push(...mesCompetidores(p, m, {
        precioRelativo: o.cuota / Math.max(1, cuotaReferencia(p, e, o.propuestas)),
        calidad: o.reputacion,
        participacion: m.participacion,
        participacionHaceUnAnio: m.participacion,
        ventasSemanaUSDReferencia: (RUBRO_COLEGIO.cuotaMesUSD ?? 1650) / 4.33,
      }, az, RUBRO_COLEGIO.nombresCompetidores, RUBRO_COLEGIO.calidadCompetidores, 0, e.pais === 'US' ? 1_500_000 : 300_000));
    }
    return sucesos;
  }
  if (e.politicas.indexarPrecios && e.pais === 'AR') {
    const inf = Math.pow(1 + ep.inflacionAnual, 1 / 12);
    o.precioSuscripcion = redondear(o.precioSuscripcion * inf);
  }
  const m = e.mercados[0];
  if (m) {
    const ult = o.meses[o.meses.length - 1];
    const tam = temas().reduce((s, t) => s + t.demandaSemanal[e.pais], 0) * 4.33;
    m.participacion = limitar((ult?.cursosVendidos ?? 0) / Math.max(1, tam) + o.suscriptores / Math.max(1, tam * 3), 0, 1);
    for (const c of competidoresActivos(m)) c.ventasSemana = (tam / 4.33) * c.participacion;
    sucesos.push(...mesCompetidores(p, m, {
      precioRelativo: o.factorPrecio,
      calidad: promedioCalidad(o),
      participacion: m.participacion,
      participacionHaceUnAnio: m.participacion,
      ventasSemanaUSDReferencia: 80,
    }, az, RUBRO_CURSOS_ONLINE.nombresCompetidores, RUBRO_CURSOS_ONLINE.calidadCompetidores, 0, e.pais === 'US' ? 2_000_000 : 300_000));
  }
  return sucesos;
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  switch (a.tipo) {
    case 'cuota': {
      if (!esColegio(e)) return { ok: false, mensaje: 'Solo para colegios.' };
      const v = num('cuota');
      if (!Number.isFinite(v) || v <= 0) return { ok: false, mensaje: 'Cuota inválida.' };
      if (o.topeAumento > 0 && v > o.cuota * (1 + o.topeAumento / 12) + 1) return { ok: false, mensaje: `Hay un tope por ley: este mes la cuota puede subir como mucho ${formatoPorcentaje(o.topeAumento / 12, 1)}.` };
      // Durante las clases, subir de golpe enoja: más bajas en la reinscripción (se mide con el aumento real).
      o.cuota = redondear(v);
      o.matricula = redondear(o.cuota * (RUBRO_COLEGIO.matriculaCuotas ?? 1));
      return { ok: true, mensaje: `Cuota: ${formatoMoneda(o.cuota, moneda)} por mes.` };
    }
    case 'cuotaFactor': {
      if (!esColegio(e)) return { ok: false, mensaje: 'Solo para colegios.' };
      const fct = num('factor');
      if (!Number.isFinite(fct) || fct < 0.5 || fct > 2) return { ok: false, mensaje: 'Factor inválido.' };
      return accion(p, e, { tipo: 'cuota', cuota: o.cuota * fct }, az);
    }
    case 'becas': {
      const v = num('becas');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.becas = limitar(v, 0, 0.3);
      return { ok: true, mensaje: `Becas: ${formatoPorcentaje(o.becas, 0)} de los alumnos (con media cuota).` };
    }
    case 'alumnosPorAula': {
      const v = Math.round(num('alumnos'));
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.alumnosPorAula = limitar(v, 10, RUBRO_COLEGIO.maxAlumnosAula ?? 32);
      return { ok: true, mensaje: `Hasta ${o.alumnosPorAula} alumnos por aula (rige para las vacantes del año que viene).` };
    }
    case 'divisiones': {
      const nivel = a.nivel as NivelEscolar;
      if (!(nivel in o.divisiones)) return { ok: false, mensaje: 'Nivel desconocido.' };
      const v = Math.round(limitar(num('divisiones'), 1, 6));
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      const antes = o.divisiones[nivel];
      o.divisiones[nivel] = v;
      const gradosAbiertos = o.grados.filter((g) => g.abierto && o.niveles.includes(g.nivel));
      const necesarias = gradosAbiertos.reduce((s, g) => s + o.divisiones[g.nivel], 0);
      if (v > antes && necesarias > o.aulas + o.aulasEnObra) {
        o.divisiones[nivel] = antes;
        return { ok: false, mensaje: `No alcanzan las aulas: con ${v} divisiones por grado necesitarías ${necesarias} y tenés ${o.aulas}${o.aulasEnObra > 0 ? ` (más ${o.aulasEnObra} en obra)` : ''}. Ampliá el edificio.` };
      }
      return { ok: true, mensaje: `${NOMBRE_NIVEL[nivel]}: ${v} división${v > 1 ? 'es' : ''} por grado el año que viene.` };
    }
    case 'abrirGrado': {
      const g = o.grados[Math.round(num('indice'))];
      if (!g) return { ok: false, mensaje: 'Grado desconocido.' };
      if (!o.niveles.includes(g.nivel)) return { ok: false, mensaje: `Primero tenés que abrir el nivel ${NOMBRE_NIVEL[g.nivel].toLowerCase()}.` };
      if (typeof a.abierto === 'boolean') {
        if (!a.abierto && (g.alumnos > 0 || g.continuan > 0)) return { ok: false, mensaje: 'No podés cerrar un grado que tiene alumnos.' };
        g.abierto = a.abierto;
      }
      return { ok: true, mensaje: `${g.nombre}: ${g.abierto ? 'recibe alumnos nuevos' : 'no recibe alumnos nuevos'}.` };
    }
    case 'abrirNivel': {
      if (!esColegio(e)) return { ok: false, mensaje: 'Solo para colegios.' };
      const nivel = a.nivel as NivelEscolar;
      if (o.niveles.includes(nivel)) return { ok: false, mensaje: 'Ese nivel ya está abierto.' };
      if (!['inicial', 'primaria', 'secundaria'].includes(nivel)) return { ok: false, mensaje: 'Nivel desconocido.' };
      const costo = redondear(desdeUSD(p, e.pais, 6_000, 'servicios'));
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Los trámites para el nivel nuevo cuestan ${formatoMoneda(costo, moneda)}.` };
      gastar(p, e, 'gastosGenerales', costo, `Habilitación del nivel ${NOMBRE_NIVEL[nivel].toLowerCase()}`, { iva: true });
      o.niveles.push(nivel);
      const i = o.grados.findIndex((g) => g.nivel === nivel);
      if (i >= 0) o.grados[i].abierto = true;
      return { ok: true, mensaje: `Abriste ${NOMBRE_NIVEL[nivel].toLowerCase()}: el primer grado recibe inscriptos y los que terminan el nivel anterior pueden seguir.` };
    }
    case 'propuesta': {
      if (!esColegio(e)) return { ok: false, mensaje: 'Solo para colegios.' };
      const d = (RUBRO_COLEGIO.propuestas ?? []).find((x) => x.id === a.propuesta);
      if (!d) return { ok: false, mensaje: 'Propuesta desconocida.' };
      if (a.activa === true && !o.propuestas.includes(d.id)) {
        const costo = redondear(desdeUSD(p, e.pais, d.inversionUSD * RUBRO_COLEGIO.ajusteSegmento[e.segmento].inversion, 'obras'));
        if (e.libro.saldos.caja < costo * 0.4) return { ok: false, mensaje: `Arrancar cuesta ${formatoMoneda(costo, moneda)} (40% ahora).` };
        comprarBienEnCuotas(p, e, `Equipos para ${d.nombre.toLowerCase()}`, costo, 60, 0.4, 6, 4);
        o.propuestas.push(d.id);
        return { ok: true, mensaje: `Sumaste ${d.nombre.toLowerCase()}: más docentes y más cuota posible.` };
      }
      if (a.activa === false) o.propuestas = o.propuestas.filter((x) => x !== d.id);
      return { ok: true, mensaje: 'Propuesta actualizada.' };
    }
    case 'ampliar': {
      if (!esColegio(e)) return { ok: false, mensaje: 'Solo para colegios.' };
      if (o.aulasEnObra > 0) return { ok: false, mensaje: 'Ya hay una obra en marcha.' };
      const n = Math.round(limitar(num('aulas'), 1, 30));
      if (!Number.isFinite(n)) return { ok: false, mensaje: 'Cantidad inválida.' };
      const costo = redondear(desdeUSD(p, e.pais, (RUBRO_COLEGIO.adecuacionAulaUSD ?? 9_000) * 1.6 * RUBRO_COLEGIO.ajusteSegmento[e.segmento].inversion * n, 'obras'));
      if (e.libro.saldos.caja < costo * 0.4) return { ok: false, mensaje: `La obra cuesta ${formatoMoneda(costo, moneda)}: necesitás el 40% en caja.` };
      comprarBienEnCuotas(p, e, `Ampliación: ${n} aulas nuevas`, costo, 240, 0.4, 8, 4);
      o.aulasEnObra = n;
      o.semanasObra = 20;
      return { ok: true, mensaje: `Empieza la obra de ${n} aulas: unas 20 semanas. El alquiler sube cuando terminen.` };
    }
    case 'producirCurso': {
      if (esColegio(e)) return { ok: false, mensaje: 'Solo para cursos online.' };
      const t = temas().find((x) => x.id === a.temaId);
      if (!t) return { ok: false, mensaje: 'Tema desconocido.' };
      const propio = a.propio !== false;
      const nivel = a.nivel === 'profesional' ? 'profesional' : 'basico';
      const costo = costoProduccion(p, e, t, propio, nivel);
      if (e.libro.saldos.caja < costo * 0.5) return { ok: false, mensaje: `Grabarlo cuesta ${formatoMoneda(costo, moneda)}: necesitás al menos la mitad en caja.` };
      if (o.cursos.filter((c) => c.estado === 'produccion').length >= 8) return { ok: false, mensaje: 'Ya hay 8 cursos en producción: el equipo no da para más.' };
      const c = nuevoCurso(p, e, o, az, t, propio, nivel);
      o.cursos.push(c);
      pagarCurso(p, e, c);
      return { ok: true, mensaje: `Empezó la producción de ${c.nombre} (${formatoNumero(c.trabajoRestante, 0)} semanas de trabajo del equipo).` };
    }
    case 'actualizarCurso': {
      const c = o.cursos.find((x) => x.id === a.cursoId);
      if (!c || c.estado !== 'activo') return { ok: false, mensaje: 'Curso desconocido.' };
      if (c.actualizando) return { ok: false, mensaje: 'Ya se está actualizando.' };
      const t = tema(c.temaId);
      const costo = redondear(costoProduccion(p, e, t, c.propio, c.nivel) * 0.35 + (c.propio ? 0 : desdeUSD(p, e.pais, t.costoProduccionUSD * 0.2, 'servicios')));
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Actualizarlo cuesta ${formatoMoneda(costo, moneda)}.` };
      comprarBien(p, e, `Actualización del curso ${c.nombre}`, costo, 18, { iva: true, plazoSemanas: 4 });
      c.actualizando = true;
      c.trabajoRestante = trabajoProduccion(t, c.propio, c.nivel) * 0.35;
      return { ok: true, mensaje: `Se actualiza ${c.nombre}: unas ${formatoNumero(c.trabajoRestante, 0)} semanas de trabajo.` };
    }
    case 'retirarCurso': {
      const c = o.cursos.find((x) => x.id === a.cursoId);
      if (!c || c.estado !== 'activo') return { ok: false, mensaje: 'Curso desconocido.' };
      c.estado = 'retirado';
      return { ok: true, mensaje: `Retiraste ${c.nombre} del catálogo.` };
    }
    case 'precios': {
      if (esColegio(e)) return { ok: false, mensaje: 'Solo para cursos online.' };
      const fct = num('factor');
      if (Number.isFinite(fct)) o.factorPrecio = limitar(fct, 0.3, 3);
      const sus = num('suscripcion');
      if (Number.isFinite(sus) && sus > 0) o.precioSuscripcion = redondear(sus);
      return { ok: true, mensaje: 'Precios actualizados.' };
    }
    case 'empresas': {
      if (typeof a.activo === 'boolean') o.empresas = a.activo;
      return { ok: true, mensaje: o.empresas ? 'Vendés licencias a empresas.' : 'Dejaste de buscar empresas nuevas.' };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  return esColegio(e) ? metricasColegio(p, e) : metricasOnline(p, e);
}

function metricasColegio(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const total = alumnosTotales(o);
  const div = divisionesTotales(o);
  const lugares = div * o.alumnosPorAula;
  const ult = o.meses.slice(-12);
  const cuotas = ult.reduce((s, m) => s + m.cuotas, 0);
  const impago = ult.reduce((s, m) => s + m.impago, 0);
  const docentes = personas(area(e, 'docentes'));
  const cal = calidadColegio(e, o, 1);
  const anotados = o.grados.reduce((s, g) => s + g.continuan + g.inscriptos, 0);
  return [
    metrica('alumnos', 'Alumnos', total, 'numero', [
      `${formatoNumero(total)} alumnos en ${formatoNumero(div)} divisiones y ${formatoNumero(o.aulas)} aulas`,
      lugares > 0 ? `Vacantes ocupadas: ${formatoPorcentaje(total / lugares, 0)} (hasta ${o.alumnosPorAula} por aula)` : 'Todavía sin clases.',
      anotados > 0 ? `Anotados para el año que viene: ${formatoNumero(anotados)}` : '',
    ].filter(Boolean), { tono: lugares > 0 && total / lugares > 0.85 ? 'bien' : 'neutro' }),
    metrica('retencion', 'Familias que se quedan', o.ultimoCiclo?.retencion ?? 0, 'porcentaje', [
      o.ultimoCiclo ? `En la última reinscripción siguió el ${formatoPorcentaje(o.ultimoCiclo.retencion, 0)} (sin contar a los que egresaron).` : 'Se mide en la primera reinscripción.',
      o.ultimoCiclo ? `Aumento de la cuota por encima de la inflación ese año: ${formatoPorcentaje(o.ultimoCiclo.aumentoReal, 1)}` : '',
      'Bajan si la cuota sube más que la inflación, si hay crisis o si los resultados no alcanzan.',
    ].filter(Boolean), { decimales: 0, tono: o.ultimoCiclo ? (o.ultimoCiclo.retencion > 0.9 ? 'bien' : o.ultimoCiclo.retencion < 0.8 ? 'alerta' : 'neutro') : 'neutro' }),
    metrica('cuota', 'Cuota promedio', o.cuota * (1 - o.becas * 0.5), 'dinero', [`Cuota ${formatoMoneda(o.cuota, moneda)} × (1 − ${formatoPorcentaje(o.becas, 0)} becados × media cuota)`, `La de la zona para un colegio como el tuyo: ${formatoMoneda(cuotaReferencia(p, e, o.propuestas), moneda)}`, `Matrícula: ${formatoMoneda(o.matricula, moneda)} por año`], { moneda }),
    metrica('morosidad', 'Morosidad', o.morosidad, 'porcentaje', [`Cuotas que no se cobraron en los últimos 12 meses: ${formatoMoneda(impago, moneda)} de ${formatoMoneda(cuotas + impago, moneda)}`, 'En la reinscripción se recupera la mitad (para seguir hay que estar al día).', 'Sube con las crisis; un buen director de administración la baja.'], { tono: o.morosidad > 0.1 ? 'alerta' : 'neutro' }),
    metrica('alumnosPorDocente', 'Alumnos por docente', docentes > 0 ? total / docentes : 0, 'numero', [`${formatoNumero(total)} alumnos ÷ ${formatoNumero(docentes)} docentes`, 'Menos alumnos por docente = mejor enseñanza, pero más caro.'], { decimales: 1 }),
    metrica('resultados', 'Resultados académicos', o.resultados, 'numero', ['Se mueven despacio hacia la calidad de lo que se enseña hoy:', ...cal.pasos], { tono: o.resultados > 70 ? 'bien' : o.resultados < 45 ? 'alerta' : 'neutro' }),
    metrica('reputacion', 'Reputación', o.reputacion, 'numero', ['Lo que se dice del colegio en el barrio: sigue a los resultados, pero tarda años en subir y cae rápido.', `Calidad que esperan las familias de un colegio ${e.segmento}: ${RUBRO_COLEGIO.ajusteSegmento[e.segmento].calidadEsperada}`], { tono: o.reputacion > 65 ? 'bien' : o.reputacion < 40 ? 'alerta' : 'neutro' }),
  ];
}

function metricasOnline(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const activos = o.cursos.filter((c) => c.estado === 'activo');
  const alumnos = activos.reduce((s, c) => s + c.alumnosActivos, 0);
  const ult = o.meses.slice(-3);
  const ventas = ult.reduce((s, m) => s + m.ventas, 0) / Math.max(1, ult.length);
  const vendidos = ult.reduce((s, m) => s + m.cursosVendidos, 0) / Math.max(1, ult.length);
  const fin = alumnos > 0 ? activos.reduce((s, c) => s + c.finalizacion * c.alumnosActivos, 0) / alumnos : 0;
  const mov = e.historial.slice(-3);
  const marketing = mov.reduce((s, c) => s + (c.movimientos.marketing ?? 0), 0) / Math.max(1, mov.length);
  const nuevos = e.modelo === 'suscripcion' ? (o.meses.slice(-3).reduce((s, m, i, arr) => s + Math.max(0, m.suscriptores - (arr[i - 1]?.suscriptores ?? m.suscriptores)), 0) / Math.max(1, ult.length) + o.semana.altasSuscripcion * 4.33) / 2 : vendidos;
  const cac = nuevos > 0 ? marketing / nuevos : 0;
  const empresas = o.contratos.reduce((s, k) => s + k.precioAnual, 0);
  const res: Metrica[] = [
    metrica('alumnosActivos', 'Alumnos activos', alumnos, 'numero', [`Gente cursando ahora en tus ${activos.length} cursos`, `Cursos en producción: ${o.cursos.filter((c) => c.estado === 'produccion').length}`]),
    metrica('ventasMes', 'Ventas por mes', ventas, 'dinero', [`Promedio de los últimos 3 meses`, e.modelo === 'suscripcion' ? `${formatoNumero(o.suscriptores)} suscriptores × ${formatoMoneda(o.precioSuscripcion, moneda)}` : `${formatoNumero(vendidos, 0)} cursos vendidos por mes`, empresas > 0 ? `Más licencias de empresas: ${formatoMoneda(empresas, moneda)} por año` : ''].filter(Boolean), { moneda }),
    metrica('finalizacion', 'Terminan el curso', fin, 'porcentaje', ['Parte de los alumnos que llega al final (ponderado por alumnos).', 'Lo típico es 10% a 20%. Sube con cursos buenos y tutores; las empresas renuevan si sus empleados terminan.'], { decimales: 0, tono: fin > 0.18 ? 'bien' : alumnos > 0 && fin < 0.08 ? 'alerta' : 'neutro' }),
    metrica('cac', 'Costo por alumno nuevo', cac, 'dinero', [`Marketing de los últimos 3 meses ÷ ${e.modelo === 'suscripcion' ? 'suscriptores' : 'cursos vendidos'} nuevos`, 'Si es más que lo que deja cada alumno, cada venta te hace perder.'], { moneda }),
    metrica('calificacion', 'Calificación', activos.length > 0 ? activos.reduce((s, c) => s + c.calificacion, 0) / activos.length : 0, 'estrellas', activos.map((c) => `${c.nombre}: ${formatoNumero(c.calificacion, 1)} ★ (calidad ${formatoNumero(c.calidad, 0)})`).slice(0, 8).concat(['Los cursos se desactualizan: hay que actualizarlos o retirarlos.'])),
  ];
  if (e.modelo === 'suscripcion') res.push(metrica('suscriptores', 'Suscriptores', o.suscriptores, 'numero', [`Altas la última semana: ${o.semana.altasSuscripcion}, bajas: ${o.semana.bajasSuscripcion}`, 'Se van si el catálogo no se renueva (cursos nuevos) o si los cursos son flojos.']));
  if (o.contratos.length > 0 || o.empresas) res.push(metrica('empresas', 'Licencias de empresas', o.contratos.reduce((s, k) => s + k.asientos, 0), 'numero', o.contratos.map((k) => `${k.empresa}: ${k.asientos} empleados, vence en ${Math.max(0, k.semanaFin - p.semana)} semanas`).concat(['Se cobran por adelantado y se reconocen semana a semana. Renuevan si los empleados terminan los cursos.'])));
  return res;
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const ebitda = ult.length > 0 ? redondear((er.ebitda * 12) / ult.length) : 0;
  const ventas = ult.length > 0 ? redondear((er.ventas * 12) / ult.length) : 0;
  const pasos: string[] = [];
  const ar = e.pais === 'AR' ? 0.75 : 1;
  const humor = p.mundo.paises[e.pais].humorInversor;
  const pisoActivos = Math.max(0, redondear(e.libro.saldos.caja + e.libro.saldos.deudaBancaria + e.libro.saldos.ingresosDiferidos + valorLibrosBienes(e) * 0.3));
  if (esColegio(e)) {
    let mult = 8;
    pasos.push('Colegio: ~8 veces el EBITDA (las familias se quedan años: ingresos muy previsibles).');
    if (o.niveles.length === 3) {
      mult += 1;
      pasos.push('Con los tres niveles: +1 vez (las familias se quedan hasta el final).');
    }
    if (o.reputacion > 70) {
      mult += 1;
      pasos.push('Reputación alta: +1 vez.');
    }
    mult *= humor * ar;
    pasos.push(`× humor de los inversores${ar < 1 ? ' y riesgo país' : ''} → ${formatoNumero(mult, 1)}`);
    pasos.push(`EBITDA anualizado: ${formatoMoneda(ebitda, moneda)}`);
    const porGanancia = redondear(Math.max(0, ebitda) * mult);
    pasos.push(`Piso: caja, menos deuda y matrículas cobradas por adelantado, más el edificio adecuado a ~30%: ${formatoMoneda(pisoActivos, moneda)}`);
    const valor = Math.max(porGanancia, pisoActivos);
    pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
    return { valor, pasos };
  }
  const ant = e.historial.slice(-24, -12);
  const erAnt = estadoResultados(sumarMovimientos(ant));
  const crec = ant.length >= 6 && erAnt.ventas > 0 ? (er.ventas / Math.max(1, ult.length)) / (erAnt.ventas / ant.length) - 1 : 0;
  const recurrente = ventas > 0 ? limitar((o.suscriptores * o.precioSuscripcion * 12 + o.contratos.reduce((s, k) => s + k.precioAnual, 0)) / ventas, 0, 1) : 0;
  let mult = 2 + limitar(crec, -0.5, 1) * 2 + recurrente * 2;
  mult = limitar(mult, 1, 7);
  pasos.push(`Cursos online: entre 2 y 6 veces lo que vende por año. Crecimiento ${formatoPorcentaje(crec, 0)}, ingresos que se repiten ${formatoPorcentaje(recurrente, 0)} → ${formatoNumero(mult, 1)} veces`);
  if (ebitda < 0) {
    mult *= 0.7;
    pasos.push('Pierde plata: × 0,7');
  }
  mult *= humor * ar;
  pasos.push(`× humor de los inversores${ar < 1 ? ' y riesgo país' : ''} → ${formatoNumero(mult, 1)}`);
  pasos.push(`Ventas anualizadas: ${formatoMoneda(ventas, moneda)}`);
  const porVentas = redondear(Math.max(0, ventas) * mult);
  pasos.push(`Piso: caja, menos deuda y licencias cobradas por adelantado, más los cursos a ~30%: ${formatoMoneda(pisoActivos, moneda)}`);
  const valor = Math.max(porVentas, pisoActivos);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const f = fechaDe(p);
  if (esColegio(e)) {
    const total = alumnosTotales(o);
    const div = divisionesTotales(o);
    const ocup = o.enClases ? limitar(total / Math.max(1, o.aulas * o.alumnosPorAula), 0, 1.2) : 0;
    const etapa = !o.abierto ? 0 : o.niveles.length >= 3 && total > 400 ? 4 : o.niveles.length >= 3 ? 3 : total > 200 ? 2 : 1;
    return {
      familia: 'educacion',
      etapa,
      lugar: [o.semanasHabilitacion > 0 ? 'Edificio en habilitación' : 'Colegio habilitado: esperando el inicio de clases', 'Un colegio chico', 'Un colegio con varias divisiones', 'Colegio de tres niveles', 'Un colegio grande'][etapa],
      personas: [
        { rol: 'docentes', cantidad: personas(area(e, 'docentes')), ocupacion: ocup },
        { rol: 'noDocentes', cantidad: personas(area(e, 'noDocentes')), ocupacion: ocup },
      ],
      vehiculos: o.propuestas.includes('deportes') ? 1 : 0,
      vehiculosAfuera: 0,
      actividad: ocup,
      luces: o.enClases,
      temporada: o.enClases ? 'normal' : 'baja',
      alerta: o.paro > 0 ? 'paro' : o.semanasHabilitacion > 0 ? 'obra' : o.golpe.factor < 0.7 ? 'crisis' : null,
      tablero: [
        { etiqueta: 'Alumnos', valor: formatoNumero(total) },
        { etiqueta: 'Reputación', valor: formatoNumero(o.reputacion, 0) },
      ],
      extras: { colegio: 1, alumnos: total, aulas: o.aulas, divisiones: div, enClases: o.enClases ? 1 : 0, niveles: o.niveles.length, recreo: f.semanaDelMes % 2 === 0 ? 1 : 0, obra: o.aulasEnObra > 0 ? 1 : 0 },
    };
  }
  const activos = o.cursos.filter((c) => c.estado === 'activo');
  const produccion = o.cursos.filter((c) => c.estado === 'produccion' || c.actualizando).length;
  const alumnos = activos.reduce((s, c) => s + c.alumnosActivos, 0);
  const equipo = personas(area(e, 'produccion'));
  const etapa = equipo <= 1 ? 0 : equipo <= 3 ? 1 : equipo <= 8 ? 2 : equipo <= 20 ? 3 : 4;
  return {
    familia: 'educacion',
    etapa,
    lugar: ['Un cuarto con una cámara', 'Un estudio chico', 'Estudio con varias salas', 'Productora de cursos', 'Plataforma regional'][etapa],
    personas: [
      { rol: 'produccion', cantidad: equipo, ocupacion: produccion > 0 ? 1 : 0.4 },
      { rol: 'tutores', cantidad: personas(area(e, 'tutores')), ocupacion: limitar(alumnos / Math.max(1, personas(area(e, 'tutores')) * 600), 0, 1.3) },
    ],
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: limitar(alumnos / 3000, 0.1, 1.2),
    luces: true,
    temporada: 'normal',
    alerta: o.golpe.factor < 0.8 ? 'crisis' : null,
    tablero: [
      { etiqueta: 'Alumnos activos', valor: formatoNumero(alumnos) },
      { etiqueta: 'Cursos', valor: formatoNumero(activos.length) },
    ],
    extras: { colegio: 0, cursos: activos.length, produccion, alumnos, grabando: produccion > 0 ? 1 : 0 },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  if (esColegio(e)) {
    return {
      alumnos: alumnosTotales(o),
      nuevos: m.nuevos,
      reputacion: o.reputacion,
      resultados: o.resultados,
      morosidad: o.morosidad,
      participacion: e.mercados[0]?.participacion ?? 0,
      ventasUSD: aUSD(p, e.pais, m.ventas),
    };
  }
  const activos = o.cursos.filter((c) => c.estado === 'activo');
  return {
    alumnosActivos: activos.reduce((s, c) => s + c.alumnosActivos, 0),
    cursosVendidos: m.cursosVendidos,
    suscriptores: o.suscriptores,
    cursos: activos.length,
    participacion: e.mercados[0]?.participacion ?? 0,
    ventasUSD: aUSD(p, e.pais, m.ventas),
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  if (esColegio(e)) {
    const nec = necesidadesColegio(o);
    const r = (id: string, n: number) => (n > 0 ? n / Math.max(0.5, capacidadArea(p, e, id).valor) : 0);
    return { docentes: r('docentes', nec.docentes), noDocentes: r('noDocentes', nec.noDocentes), administracion: 0.8 };
  }
  const trabajos = o.cursos.filter((c) => c.estado === 'produccion' || c.actualizando).length;
  const alumnos = o.cursos.filter((c) => c.estado === 'activo').reduce((s, c) => s + c.alumnosActivos, 0);
  return {
    produccion: trabajos > 0 ? limitar(0.7 + trabajos * 0.25 / Math.max(0.5, capacidadArea(p, e, 'produccion').valor), 0, 2) : 0.3,
    tutores: alumnos / (RUBRO_CURSOS_ONLINE.alumnosPorTutor ?? 600) / Math.max(0.5, capacidadArea(p, e, 'tutores').valor),
    ventas: o.empresas ? 0.8 : 0.2,
    administracion: 0.8,
  };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  if (esColegio(e)) {
    const ep = p.mundo.paises[e.pais];
    return {
      colegio: 1,
      online: 0,
      abierto: o.abierto ? 1 : 0,
      enClases: o.enClases ? 1 : 0,
      habilitando: o.semanasHabilitacion > 0 ? 1 : 0,
      alumnos: alumnosTotales(o),
      sueldoDocente: area(e, 'docentes').nivelSueldo,
      moralDocente: area(e, 'docentes').moral,
      reputacionColegio: o.reputacion,
      morosidad: o.morosidad,
      aumentoReal: o.ultimoCiclo?.aumentoReal ?? 0,
      tecnologia: o.propuestas.includes('tecnologia') ? 1 : 0,
      inflacionAlta: ep.inflacionAnual > 0.3 ? 1 : 0,
      paroEnCurso: o.paro > 0 ? 1 : 0,
      esArgentina: e.pais === 'AR' ? 1 : 0,
    };
  }
  const activos = o.cursos.filter((c) => c.estado === 'activo');
  return {
    colegio: 0,
    online: 1,
    abierto: activos.length > 0 ? 1 : 0,
    cursosActivos: activos.length,
    alumnosActivos: activos.reduce((s, c) => s + c.alumnosActivos, 0),
    suscripcion: e.modelo === 'suscripcion' ? 1 : 0,
    empresasOn: o.empresas ? 1 : 0,
    contratos: o.contratos.length,
    calificacion: activos.length > 0 ? activos.reduce((s, c) => s + c.calificacion, 0) / activos.length : 0,
    esArgentina: e.pais === 'AR' ? 1 : 0,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  switch (efecto) {
    case 'golpeEducacion': {
      // valor = factor de la demanda; las semanas, según lo fuerte.
      const semanas = valor > 1.3 ? 26 : valor > 1 ? 8 : valor < 0.6 ? 26 : 52;
      o.golpe = { factor: valor, semanas, motivo: valor > 1 ? 'Boom de la educación online' : 'Menos demanda' };
      return null;
    }
    case 'paro':
      o.paro = Math.max(o.paro, Math.round(valor));
      area(e, 'docentes').moral = limitar(area(e, 'docentes').moral - 5, 0, 100);
      return `Las clases se suspenden ${Math.round(valor)} semana(s).`;
    case 'topeCuotas':
      o.topeAumento = valor;
      o.semanasTope = 26;
      return `Por seis meses, la cuota puede subir como mucho ${formatoPorcentaje(valor, 0)} por año.`;
    case 'reputacionEdu':
      o.reputacion = limitar(o.reputacion + valor, 0, 100);
      if (!esColegio(e)) for (const c of o.cursos) if (c.estado === 'activo') c.calificacion = limitar(c.calificacion + valor / 40, 1, 5);
      return null;
    case 'morosidad':
      o.morosidad = limitar(o.morosidad + valor, 0, 0.5);
      return null;
    case 'demoraHabilitacion':
      if (o.semanasHabilitacion > 0) o.semanasHabilitacion += Math.round(valor);
      return null;
    case 'subeSueldoDocente': {
      // Paritaria: el sueldo de mercado sube; si no lo acompañás, la moral cae.
      const a = area(e, 'docentes');
      a.nivelSueldo = limitar(a.nivelSueldo / (1 + valor), 0.7, 1.6);
      a.moral = limitar(a.moral - 4, 0, 100);
      return `Los docentes del país consiguieron un aumento del ${formatoPorcentaje(valor, 0)}: tus sueldos quedaron ${formatoPorcentaje(a.nivelSueldo, 0)} del mercado.`;
    }
    case 'cursoViral': {
      const activos = o.cursos.filter((c) => c.estado === 'activo');
      const c = activos.sort((a, b) => b.calidad - a.calidad)[0];
      if (!c) return null;
      c.calificacion = limitar(c.calificacion + 0.2, 1, 5);
      actualizarConocimiento(e, valor, 0);
      return `El que se hizo conocido es ${c.nombre}.`;
    }
    case 'contratoGrande': {
      if (o.cursos.filter((c) => c.estado === 'activo').length < 2) return null;
      const s = nuevoContrato(p, e, o, Math.round(valor * (e.pais === 'US' ? 1 : 0.6)), az);
      return s.texto;
    }
    case 'docenteEstrella': {
      o.resultados = limitar(o.resultados + valor, 0, 100);
      return null;
    }
  }
  void moneda;
  return null;
}

function costoCierre(p: EstadoPartida, e: Empresa): number {
  let total = 0;
  for (const a of e.equipo.areas) for (const c of a.personas) total += c.cantidad * indemnizacion(e, sueldoArea(p, e, a), c.semanasExperiencia);
  for (const x of e.equipo.ejecutivos) total += indemnizacion(e, x.sueldo, p.semana - x.semanaIngreso);
  // Devolver lo cobrado por adelantado (matrículas, licencias).
  return redondear(total + Math.max(0, -e.libro.saldos.ingresosDiferidos) * 0.5);
}

function cambiarMoneda(e: Empresa, r: (x: number) => number): void {
  const o = op(e);
  o.cuota = r(o.cuota);
  o.matricula = r(o.matricula);
  o.cuotaAnioAnterior = r(o.cuotaAnioAnterior);
  o.deudaFamilias = r(o.deudaFamilias);
  o.matriculaDiferida = r(o.matriculaDiferida);
  o.precioSuscripcion = r(o.precioSuscripcion);
  for (const c of o.cursos) {
    c.ingresosTotales = r(c.ingresosTotales);
    c.costoProduccion = r(c.costoProduccion);
  }
  for (const k of o.contratos) {
    k.precioAnual = r(k.precioAnual);
    k.pendiente = r(k.pendiente);
  }
  o.semana.ventas = r(o.semana.ventas);
  for (const m of [...o.meses, o.mesActual]) for (const k of ['ventas', 'cuotas', 'impago', 'matriculas', 'reparto', 'empresas'] as const) m[k] = r(m[k]);
}

function areaAutomatica(e: Empresa, areaId: string): string | null {
  if (!esColegio(e)) return null;
  if (areaId === 'docentes') return 'El colegio toma docentes según las divisiones que abre (unos 2 por división, más con bilingüe o doble jornada). Lo que decidís es cuántas divisiones y cuánto les pagás.';
  if (areaId === 'noDocentes') return 'Preceptores, secretaría y maestranza se toman según las divisiones (uno cada dos, más o menos).';
  return null;
}

function sueldoMinimoArea(e: Empresa, areaId: string): { minimo: number; motivo: string } | null {
  if (!esColegio(e) || areaId !== 'docentes') return null;
  return {
    minimo: e.pais === 'AR' ? 1 : 0.85,
    motivo: e.pais === 'AR' ? 'Los sueldos docentes los fija el convenio: no se puede pagar menos que el mercado.' : 'Por menos del 85% del mercado no conseguís docentes: se van a las escuelas públicas, que pagan más.',
  };
}

function publicidadArranque(p: EstadoPartida, e: Empresa): { presupuestos: Record<string, Centavos>; texto: string } {
  if (esColegio(e)) return { presupuestos: { jornadas: redondear(desdeUSD(p, e.pais, 900, 'servicios')) }, texto: 'jornadas abiertas para que las familias conozcan el colegio' };
  return { presupuestos: { anuncios: redondear(desdeUSD(p, e.pais, 1_500, 'servicios')) }, texto: 'anuncios para que te conozcan' };
}

export const FAMILIA_EDUCACION: ModuloFamilia = {
  id: 'educacion',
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
  semanasPrevision: (e) => (e.rubro === 'colegio' ? 60 : 30),
};
