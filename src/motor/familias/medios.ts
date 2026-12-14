// Familia 18 · Medios, entretenimiento y videojuegos — rubros Videojuegos, Cine y series, Medio de noticias.
// Videojuegos: el juego se hace con el equipo durante uno o dos años (casi siempre se atrasa); su calidad no se sabe
// hasta que sale (la estimación mejora con el avance); las ventas son un pico que se apaga y una cola larga; la tienda
// se queda el 30%; una editora adelanta la plata a cambio de buena parte de lo que venda; los éxitos dan secuelas.
// Cine y series: desarrollo del guion, financiación (ventas por adelantado, socios, incentivo del Estado o encargo de
// una plataforma), rodaje con riesgo de pasarse, posproducción, estreno (salas o plataforma) y catálogo.
// Noticias: periodistas que publican; la audiencia llega por buscadores y redes (que cambian sin aviso); la
// publicidad paga poco por página; las suscripciones, si hay muro; la credibilidad tarda en ganarse y se pierde rápido.

import { mercadoEpoca } from '../mundo/tecnologias';
import { RUBRO_CINE } from '../../datos/rubros/cine';
import { RUBRO_NOTICIAS } from '../../datos/rubros/noticias';
import { RUBRO_VIDEOJUEGOS } from '../../datos/rubros/videojuegos';
import type { DatosFormatoAudiovisual, DatosGeneroMedios, DatosLineaEditorial, DatosMuroPago, DatosPlataformaJuego, DatosRubroMedios, DatosTamanoJuego } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, deUSD, desdeUSD, fechaDe, limitar, monedaDe, nuevoId, sueldoMercado } from '../contexto';
import { entre, normal, poisson, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, devengarDiferido, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { Empresa, EstadoMedios, EstadoPartida, MesMedios, ProyectoMedios, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

// ---------------- Datos y ayudas ----------------

export type TipoMedios = 'videojuegos' | 'cine' | 'noticias';

export function tipoMedios(e: Empresa): TipoMedios {
  return e.rubro === 'cine' ? 'cine' : e.rubro === 'noticias' ? 'noticias' : 'videojuegos';
}

export function datosMed(e: Empresa): DatosRubroMedios {
  return e.rubro === 'cine' ? RUBRO_CINE : e.rubro === 'noticias' ? RUBRO_NOTICIAS : RUBRO_VIDEOJUEGOS;
}

export function opMed(e: Empresa): EstadoMedios {
  if (e.operacion.tipo !== 'medios') throw new Error('La empresa no es de medios');
  return e.operacion;
}
const op = opMed;

export function generosDe(e: Empresa): DatosGeneroMedios[] {
  return datosMed(e).generos ?? [];
}

export function generoDe(e: Empresa, id: string): DatosGeneroMedios {
  const gs = generosDe(e);
  return gs.find((g) => g.id === id) ?? gs[0];
}

export function tamanoJuego(id: string): DatosTamanoJuego {
  const ts = RUBRO_VIDEOJUEGOS.tamanos ?? [];
  return ts.find((t) => t.id === id) ?? ts[0];
}

export function plataformaJuego(id: string): DatosPlataformaJuego {
  const ps = RUBRO_VIDEOJUEGOS.plataformas ?? [];
  return ps.find((x) => x.id === id) ?? ps[0];
}

export function formatoCine(id: string): DatosFormatoAudiovisual {
  const fs = RUBRO_CINE.formatos ?? [];
  return fs.find((x) => x.id === id) ?? fs[0];
}

export function lineaEditorial(id: string): DatosLineaEditorial {
  const ls = RUBRO_NOTICIAS.lineas ?? [];
  return ls.find((x) => x.id === id) ?? ls[1] ?? ls[0];
}

export function muroDePago(id: string): DatosMuroPago {
  const ms = RUBRO_NOTICIAS.muros ?? [];
  return ms.find((x) => x.id === id) ?? ms[0];
}

function mesVacio(): MesMedios {
  return { ventas: 0, unidades: 0, publicidad: 0, suscripciones: 0, encargo: 0, audiencia: 0, paginas: 0, suscriptores: 0, jugadores: 0 };
}

function semanaVacia(): EstadoMedios['semana'] {
  return { ventas: 0, unidades: 0, publicidad: 0, suscripciones: 0, paginas: 0, altas: 0, bajas: 0 };
}

/** Lo que crece un género con los años (como mucho se duplica). */
function crecimientoGenero(p: EstadoPartida, g: DatosGeneroMedios): number {
  return limitar(Math.pow(1 + g.tendencia, p.semana / 52), 0.5, 2);
}

/** Curva de ventas de un lanzamiento: un pico que se apaga en semanas y una cola larga (suma ~7,7 en el primer año). */
export function curvaLanzamiento(k: number): number {
  return Math.pow(0.82, k) + 0.06 * Math.pow(0.985, k);
}
const SUMA_PRIMER_ANIO = 7.72;

export function proyectosActivos(o: EstadoMedios): ProyectoMedios[] {
  return o.proyectos.filter((x) => x.estado !== 'lanzado' && x.estado !== 'cancelado');
}

export function lanzados(o: EstadoMedios): ProyectoMedios[] {
  return o.proyectos.filter((x) => x.estado === 'lanzado');
}

const NOMBRES_JUEGOS = ['Ecos del Sur', 'Ruta 40', 'Faro Perdido', 'Brasas', 'Nómades', 'Pampa Profunda', 'Vigía', 'Cielo de Plomo', 'Raíces', 'Hielo Azul', 'Tormenta de Arena', 'Laberinto Norte', 'Último Tren', 'Mareas', 'Ciudad Dormida', 'Lumbre', 'Cometa', 'Zonda'];
const NOMBRES_PELIS = ['La última función', 'Casa de viento', 'El silencio del río', 'Noches de diciembre', 'Los herederos', 'Puerto escondido', 'Fuera de campo', 'La mitad de todo', 'Tierra de nadie', 'El año del perro', 'Cenizas', 'La frontera', 'Vidas paralelas', 'El testigo', 'Agua dulce', 'Distancia'];

function nombreNuevo(o: EstadoMedios, lista: string[], az: EstadoAzar): string {
  const usados = new Set(o.proyectos.map((x) => x.franquicia));
  const libres = lista.filter((n) => !usados.has(n));
  if (libres.length > 0) return libres[Math.floor(entre(az, 0, libres.length)) % libres.length];
  return `${lista[o.siguienteNumero % lista.length]} ${Math.floor(o.siguienteNumero / lista.length) + 1}`;
}

function proyectoBase(p: EstadoPartida, nombre: string, formato: string, genero: string, plataforma: string, modelo: string): ProyectoMedios {
  return {
    id: nuevoId(p, 'pry'),
    nombre,
    formato,
    genero,
    plataforma,
    modelo,
    estado: 'desarrollo',
    trabajoPlaneado: 0,
    trabajoTotal: 0,
    trabajoHecho: 0,
    pulido: 0,
    semanasFase: 0,
    calidad: 50,
    estimada: 50,
    margen: 20,
    presupuesto: 0,
    gastado: 0,
    bienId: null,
    franquicia: nombre,
    secuelaDe: null,
    financiacion: 'propia',
    adelanto: 0,
    adelantoCobrado: 0,
    porRecuperar: 0,
    parteSocio: 0,
    preventa: 0,
    incentivo: 0,
    semanaIncentivo: 0,
    precio: 1,
    rebaja: 0,
    semanaLanzamiento: 0,
    pico: 0,
    ventasSemana: 0,
    ventasTotales: 0,
    ingresosTotales: 0,
    jugadores: 0,
    critica: 0,
    publico: 0,
    derechosVendidos: false,
    festival: 'no',
    semanaFestival: 0,
  };
}

/** Calidad real de un proyecto nuevo: la visión del director creativo, la experiencia y el azar del género. */
function sortearCalidad(e: Empresa, o: EstadoMedios, g: DatosGeneroMedios, secuela: boolean, az: EstadoAzar): { calidad: number; estimada: number; margen: number } {
  const D = datosMed(e);
  const aj = D.ajusteSegmento[e.segmento];
  const creativo = bonusCargo(e, 'creativo');
  const base = 52 + (aj.calidadEsperada - 60) * 0.4 + creativo * 30 + Math.min(10, o.experiencia) * 0.9 + (secuela ? 3 : 0);
  const sigma = 12 * g.azar * (secuela ? 0.6 : 1);
  const calidad = limitar(base + normal(az) * sigma, 8, 97);
  const margen = 25 * (1 - creativo * 1.5);
  return { calidad, estimada: limitar(calidad + entre(az, -1, 1) * margen, 5, 99), margen };
}

/** La estimación de la calidad se afina a medida que el proyecto avanza (y con un buen director creativo). */
function afinarEstimacion(e: Empresa, x: ProyectoMedios, progreso: number): void {
  const nuevo = Math.max(2, 3 + 22 * (1 - limitar(progreso, 0, 1)) * (1 - bonusCargo(e, 'creativo') * 1.5));
  if (x.margen > 0) x.estimada = x.calidad + (x.estimada - x.calidad) * (nuevo / x.margen);
  x.margen = nuevo;
}

// ---------------- Videojuegos: costos, precios y ventas esperadas ----------------

export function trabajoJuego(t: DatosTamanoJuego, pl: DatosPlataformaJuego): number {
  return t.trabajo * (1 + pl.trabajoExtra);
}

export function presupuestoJuego(p: EstadoPartida, e: Empresa, t: DatosTamanoJuego, pl: DatosPlataformaJuego): Centavos {
  const aj = RUBRO_VIDEOJUEGOS.ajusteSegmento[e.segmento];
  // El arte y la música tercerizados se pagan a precios locales; los kits de consola, en dólares.
  return redondear(desdeUSD(p, e.pais, t.externoUSD * aj.costo, 'medios') + deUSD(p, e.pais, pl.costoUSD));
}

/** Lo que cuesta el equipo propio que hace el juego (sueldos de mercado), para dimensionar el adelanto de una editora. */
export function costoEquipoJuego(p: EstadoPartida, e: Empresa, trabajo: number): Centavos {
  return redondear(trabajo * sueldoMercado(p, e.pais, 'desarrolladorJuegos') * MESES_POR_SEMANA * 1.3);
}

export function precioJuego(p: EstadoPartida, e: Empresa, x: ProyectoMedios): Centavos {
  const aj = RUBRO_VIDEOJUEGOS.ajusteSegmento[e.segmento];
  const t = tamanoJuego(x.formato);
  const pl = plataformaJuego(x.plataforma);
  // Las tiendas venden en dólares en todo el mundo.
  return redondear(deUSD(p, e.pais, t.precioUSD * pl.precio * aj.precio * x.precio));
}

/** Empuje de una secuela: cuanto más vendió (y mejor le fue con la crítica) el original, más gente la espera. */
function empujeFranquicia(o: EstadoMedios, x: ProyectoMedios): number {
  if (!x.secuelaDe) return 1;
  const orig = o.proyectos.find((y) => y.id === x.secuelaDe);
  if (!orig) return 1;
  const base = Math.max(1, tamanoJuego(orig.formato).copiasBase);
  const fama = orig.modelo === 'gratis' ? orig.ventasTotales / (base * 6) : orig.ventasTotales / base;
  return limitar((0.6 + 0.5 * Math.log2(1 + fama)) * (orig.critica >= 70 ? 1.1 : orig.critica < 50 ? 0.7 : 1), 0.5, 2);
}

export interface VentasEsperadas {
  primerAnio: number;
  pasos: string[];
}

/** Copias (o jugadores nuevos, si es gratis) del primer año, con una calidad dada. */
export function copiasPrimerAnio(p: EstadoPartida, e: Empresa, o: EstadoMedios, x: ProyectoMedios, calidad: number): VentasEsperadas {
  const D = RUBRO_VIDEOJUEGOS;
  const t = tamanoJuego(x.formato);
  const g = generoDe(e, x.genero);
  const pl = plataformaJuego(x.plataforma);
  const conoc = e.marketing.conocimiento;
  const editora = x.financiacion === 'editora' ? (D.editora?.empuje ?? 0.6) : 0;
  const franq = empujeFranquicia(o, x);
  const hype = (0.55 + 3 * conoc + editora + bonusCargo(e, 'marketing') * 1.2) * franq;
  const elast = D.elasticidad[e.segmento];
  const precioEf = x.modelo === 'gratis' ? 1 : Math.pow(Math.max(0.2, x.precio), elast);
  const sat = 1 - 0.35 * g.saturacion;
  const crec = crecimientoGenero(p, g);
  const econ = efectoEconomia(p.mundo.paises.US, D.sensibilidad.economia) * mercadoEpoca(p, e.rubro);
  const calidadF = Math.exp((calidad - 60) / 10.5);
  const bruto = t.copiasBase * g.demanda * crec * pl.ventas * calidadF * hype * precioEf * sat * econ * o.golpe.factor;
  // Un techo suave: ni el éxito más grande vende más que una parte de la gente que juega ese género en esa plataforma.
  const techo = 6_000_000 * g.demanda * pl.ventas;
  const v = bruto / (1 + bruto / techo);
  return {
    primerAnio: v,
    pasos: [
      `Copias de un juego ${t.nombre.toLowerCase().replace('juego ', '')} de calidad 60 en PC el primer año: ${formatoNumero(t.copiasBase)}`,
      `× género ${g.nombre.toLowerCase()} ${formatoNumero(g.demanda * crec, 2)} × plataforma ${formatoNumero(pl.ventas, 2)} × competencia del género ${formatoNumero(sat, 2)}`,
      `× calidad ${formatoNumero(calidad, 0)} → ${formatoNumero(calidadF, 2)} (cada 10 puntos de calidad, unas 2,6 veces más)`,
      `× expectativa ${formatoNumero(hype, 2)} (te conoce ${formatoPorcentaje(conoc, 0)}${editora > 0 ? ', empuje de la editora' : ''}${franq !== 1 ? `, franquicia ×${formatoNumero(franq, 2)}` : ''})`,
      x.modelo === 'gratis' ? 'Gratis: no hay precio que frene' : `× precio ${formatoPorcentaje(x.precio, 0)} del normal → ${formatoNumero(precioEf, 2)}`,
      ...(bruto > techo * 0.1 ? [`Techo: no hay más de ${formatoNumero(techo, 0)} compradores posibles para un juego así (cuanto más cerca, menos rinde cada punto)`] : []),
      `= ${formatoNumero(v, 0)} ${x.modelo === 'gratis' ? 'copias equivalentes (cada una trae varios jugadores)' : 'copias'}`,
    ],
  };
}

// ---------------- Cine: costos ----------------

export function presupuestoCine(p: EstadoPartida, e: Empresa, f: DatosFormatoAudiovisual, g: DatosGeneroMedios): Centavos {
  const aj = RUBRO_CINE.ajusteSegmento[e.segmento];
  return redondear(desdeUSD(p, e.pais, f.presupuestoUSD * aj.costo * (g.costo ?? 1), 'medios'));
}

/** Parte del presupuesto que se puede vender por adelantado a distribuidores de otros países. */
export function preventaPosible(p: EstadoPartida, e: Empresa, o: EstadoMedios, x: ProyectoMedios): number {
  const f = formatoCine(x.formato);
  const ventas = capacidadArea(p, e, 'ventas', bonusCargo(e, 'comercial')).valor;
  return f.preventaMax * limitar(0.3 + ventas * 0.2 + o.prestigio / 150 + (x.estimada - 60) / 60, 0.1, 1);
}

/** Lo que pagaría una plataforma por los derechos de un proyecto terminado. */
export function valorDerechos(p: EstadoPartida, e: Empresa, o: EstadoMedios, x: ProyectoMedios, calidad: number): Centavos {
  const f = formatoCine(x.formato);
  const g = generoDe(e, x.genero);
  const premio = x.festival === 'premiado' ? 1.25 : 1;
  const salas = x.plataforma === 'salas' ? 0.7 : 1;
  const econ = efectoEconomia(p.mundo.paises[e.pais], RUBRO_CINE.sensibilidad.economia);
  return redondear(x.presupuesto * f.derechos * (g.plataformas ?? 1) * Math.exp((calidad - 60) / 20) * (1 + bonusCargo(e, 'comercial')) * (1 - x.preventa) * premio * salas * econ * (1 + o.prestigio / 400));
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): EstadoMedios {
  const D = datosMed(e);
  const o: EstadoMedios = {
    tipo: 'medios',
    proyectos: [],
    encargo: 0,
    experiencia: 0,
    prestigio: 40,
    ofertas: [],
    audiencia: 0,
    credibilidad: 50,
    linea: 'equilibrada',
    muro: 'gratis',
    precioSuscripcion: 0,
    suscriptores: 0,
    boletin: 0,
    algoritmo: 1,
    notasSemana: 0,
    evento: 0,
    pautaOficial: false,
    golpe: { factor: 1, semanas: 0, motivo: '' },
    huelga: 0,
    semana: semanaVacia(),
    mesActual: mesVacio(),
    meses: [],
    siguienteNumero: 1,
  };
  const tipo = tipoMedios(e);
  if (tipo === 'videojuegos') {
    const genero = e.cliente === 'celular' ? 'casual' : e.cliente === 'consola' ? 'accion' : e.segmento === 'premium' ? 'rol' : 'roguelike';
    const modelo = e.modelo === 'gratis' ? 'gratis' : 'pago';
    o.proyectos.push(nuevoJuego(p, e, o, az, e.segmento === 'premium' ? 'chico' : 'mini', genero, e.cliente, modelo, 'propia', null));
    if (e.modelo === 'encargo') o.encargo = 2;
    e.mercados.push(crearMercado(p, az, 'Estudios independientes', D.nombresCompetidores, 6, D.calidadCompetidores, 0, e.pais === 'US' ? 1_500_000 : 300_000, opc.ciudadId));
  } else if (tipo === 'cine') {
    // (casi todas las productoras arrancan con un documental: barato y rápido)
    const formato = e.segmento === 'premium' ? 'pelicula' : 'documental';
    const genero = e.cliente === 'salas' ? 'comedia' : 'policial';
    o.proyectos.push(nuevaProduccion(p, e, o, az, formato, genero, e.cliente === 'salas' ? 'salas' : 'plataforma'));
    o.prestigio = 35 + (e.segmento === 'premium' ? 8 : 0);
    e.mercados.push(crearMercado(p, az, 'Productoras', D.nombresCompetidores, 6, D.calidadCompetidores, 0, e.pais === 'US' ? 3_000_000 : 500_000, opc.ciudadId));
  } else {
    o.linea = e.segmento === 'premium' ? 'seria' : e.segmento === 'barato' ? 'sensacionalista' : 'equilibrada';
    o.muro = e.modelo === 'muro' ? 'poroso' : 'gratis';
    o.precioSuscripcion = precioSuscripcionReferencia(p, e);
    o.credibilidad = 45 + lineaEditorial(o.linea).calidad * 0.5;
    o.audiencia = 5_000;
    e.mercados.push(crearMercado(p, az, 'Medios digitales', D.nombresCompetidores, 6, D.calidadCompetidores, 0, e.pais === 'US' ? 2_000_000 : 300_000, opc.ciudadId));
  }
  return o;
}

export function precioSuscripcionReferencia(p: EstadoPartida, e: Empresa): Centavos {
  const D = RUBRO_NOTICIAS;
  const nicho = e.cliente === 'nicho' ? 1.6 : 1;
  return redondear(desdeUSD(p, e.pais, (D.suscripcionMesUSD?.[e.pais] ?? 10) * D.ajusteSegmento[e.segmento].precio * nicho, 'medios'));
}

function nuevoJuego(p: EstadoPartida, e: Empresa, o: EstadoMedios, az: EstadoAzar, tamano: string, generoId: string, plataformaId: string, modelo: string, financiacion: 'propia' | 'editora', secuelaDe: string | null): ProyectoMedios {
  const t = tamanoJuego(tamano);
  const pl = plataformaJuego(plataformaId);
  const g = generoDe(e, generoId);
  const orig = secuelaDe ? o.proyectos.find((y) => y.id === secuelaDe) : undefined;
  const nombre = orig ? `${orig.franquicia} ${o.proyectos.filter((y) => y.franquicia === orig.franquicia).length + 1}` : nombreNuevo(o, NOMBRES_JUEGOS, az);
  const x = proyectoBase(p, nombre, t.id, g.id, pl.id, modelo);
  if (orig) {
    x.franquicia = orig.franquicia;
    x.secuelaDe = orig.id;
  }
  x.trabajoPlaneado = trabajoJuego(t, pl);
  x.trabajoTotal = x.trabajoPlaneado;
  x.presupuesto = presupuestoJuego(p, e, t, pl);
  Object.assign(x, sortearCalidad(e, o, g, !!orig, az));
  x.financiacion = financiacion;
  o.siguienteNumero++;
  return x;
}

function nuevaProduccion(p: EstadoPartida, e: Empresa, o: EstadoMedios, az: EstadoAzar, formatoId: string, generoId: string, estreno: string): ProyectoMedios {
  const f = formatoCine(formatoId);
  const g = generoDe(e, generoId);
  const x = proyectoBase(p, nombreNuevo(o, NOMBRES_PELIS, az), f.id, g.id, f.taquillaUSD > 0 ? estreno : 'plataforma', '');
  x.trabajoPlaneado = f.desarrollo;
  x.trabajoTotal = f.desarrollo;
  x.presupuesto = presupuestoCine(p, e, f, g);
  x.financiacion = 'independiente';
  Object.assign(x, sortearCalidad(e, o, g, false, az));
  o.siguienteNumero++;
  return x;
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const tipo = tipoMedios(e);
  const aj = datosMed(e).ajusteSegmento[e.segmento];
  if (tipo === 'videojuegos') {
    comprarBien(p, e, 'Computadoras potentes, licencias del motor y herramientas', redondear(desdeUSD(p, e.pais, 9_000 * aj.costo, 'software')), 36, { iva: true });
    return;
  }
  if (tipo === 'cine') {
    comprarBien(p, e, 'Computadoras, sala de edición y software de guion', redondear(desdeUSD(p, e.pais, 5_000 * aj.costo, 'obras')), 48, { iva: true });
    return;
  }
  comprarBien(p, e, 'Sitio, sistema de publicación y equipos de la redacción', redondear(desdeUSD(p, e.pais, 10_000 * aj.costo, 'software')), 36, { iva: true });
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  o.semana = semanaVacia();
  const tipo = tipoMedios(e);
  const sucesos = tipo === 'videojuegos' ? semanaJuegos(p, e, o, az) : tipo === 'cine' ? semanaCine(p, e, o, az) : semanaNoticias(p, e, o, az);
  if (o.golpe.semanas > 0 && --o.golpe.semanas <= 0) {
    o.golpe = { factor: 1, semanas: 0, motivo: '' };
    sucesos.push({ tipo: 'mercado', titulo: 'Las cosas vuelven a la normalidad', texto: 'Pasó el golpe: la gente vuelve a comprar, mirar y leer como siempre.', frena: false });
  }
  if (o.huelga > 0 && --o.huelga <= 0) sucesos.push({ tipo: 'mercado', titulo: 'Terminó la huelga', texto: 'Se firmó el acuerdo: se vuelve a escribir y a rodar.', frena: false });
  return sucesos;
}

/** Marca: publicidad propia y lo que se habla de lo que sacaste. */
function marcaSemana(p: EstadoPartida, e: Empresa, poblacion: number, boca: number, olvido: number): void {
  const D = datosMed(e);
  let alcance = 0;
  for (const canal of D.canales) {
    const ef = efectoCanal(p, e, canal, poblacion, 1);
    alcance += (ef.contactos / poblacion) * canal.construyeMarca * 0.6;
  }
  actualizarConocimiento(e, alcance + boca, olvido);
}

/** Pasa lo producido (en curso, como si fuera stock) a un bien de uso que se amortiza mientras se vende. */
function activarProyecto(p: EstadoPartida, e: Empresa, x: ProyectoMedios, nombre: string, meses: number): void {
  if (x.gastado <= 0) return;
  mover(e.libro, p.semana, `Terminado: ${nombre}`, 'activoFijo', 'inventario', x.gastado);
  const id = nuevoId(p, 'b');
  e.bienes.push({ id, nombre, costo: x.gastado, vidaMeses: meses, mesesUsados: 0 });
  x.bienId = id;
}

function semanaJuegos(p: EstadoPartida, e: Empresa, o: EstadoMedios, az: EstadoAzar): Suceso[] {
  const D = RUBRO_VIDEOJUEGOS;
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const f = fechaDe(p);

  // Capacidad del equipo: primero los trabajos por encargo comprometidos, el resto a los juegos propios.
  const cap = capacidadArea(p, e, 'desarrollo', bonusCargo(e, 'produccion') * 0.3).valor;
  const demandaEncargo = (D.encargoMaximo ?? 12) * (1 + Math.min(10, o.experiencia) * 0.1) * efectoEconomia(p.mundo.paises.US, 0.6);
  const enEncargo = Math.min(o.encargo, cap, demandaEncargo);
  if (enEncargo > 0.05) {
    const monto = redondear(enEncargo * deUSD(p, e.pais, D.encargoSemanaUSD?.[e.pais] ?? 1_100));
    vender(p, e, monto, `Trabajo por encargo para otros estudios (${formatoNumero(enEncargo, 1)} personas)`, { exportacion: e.pais === 'AR', plazoSemanas: 6, origen: 'encargo' });
    o.mesActual.encargo += monto;
    o.semana.ventas += monto;
  }
  const enDesarrollo = o.proyectos.filter((x) => x.estado === 'desarrollo');
  const resto = Math.max(0, cap - enEncargo);
  const sumaPeso = enDesarrollo.reduce((s, x) => s + Math.sqrt(x.trabajoPlaneado), 0);
  for (const x of enDesarrollo) {
    const parte = sumaPeso > 0 ? (resto * Math.sqrt(x.trabajoPlaneado)) / sumaPeso : 0;
    x.trabajoHecho += parte;
    // El alcance crece: siempre aparece algo más que hacer (un buen productor lo frena).
    if (x.trabajoHecho < x.trabajoTotal && x.trabajoTotal < x.trabajoPlaneado * 1.6 && parte > 0) {
      const crece = x.trabajoPlaneado * 0.0055 * entre(az, 0, 2) * Math.max(0.2, 1 - bonusCargo(e, 'produccion') * 2.2) * Math.min(1, parte / Math.max(0.1, x.trabajoPlaneado / 52));
      x.presupuesto = redondear(x.presupuesto * (1 + crece / Math.max(1, x.trabajoTotal)));
      x.trabajoTotal += crece;
    }
    // Lo tercerizado se paga a medida que avanza.
    if (parte > 0 && x.gastado < x.presupuesto) {
      const gasto = Math.min(x.presupuesto - x.gastado, redondear((x.presupuesto * parte) / Math.max(1, x.trabajoTotal)) + (x.gastado === 0 ? redondear(deUSD(p, e.pais, plataformaJuego(x.plataforma).costoUSD)) : 0));
      if (gasto > 0) {
        gastar(p, e, 'inventario', gasto, `Arte, música y pruebas tercerizadas: ${x.nombre}`, { iva: true, plazoSemanas: 4 });
        x.gastado += gasto;
      }
    }
    // La editora paga por hitos: al firmar, a un tercio, a dos tercios y al lanzar.
    if (x.financiacion === 'editora') cobrarHitosEditora(p, e, x);
    const progreso = x.trabajoHecho / Math.max(1, x.trabajoTotal);
    afinarEstimacion(e, x, progreso);
    if (x.trabajoHecho >= x.trabajoTotal * (1 + x.pulido)) sucesos.push(...lanzarJuego(p, e, o, x, az, 0));
  }

  // Ventas de los juegos en la calle (y jugadores de los gratis).
  const recientes = lanzados(o).filter((x) => p.semana - x.semanaLanzamiento < 26).length;
  const jugadoresTotales = lanzados(o).reduce((s, x) => s + x.jugadores, 0);
  const necComunidad = recientes + jugadoresTotales / 150_000;
  const capCom = capacidadArea(p, e, 'comunidad').valor;
  const cobertura = necComunidad > 0 ? limitar(capCom / necComunidad, 0, 1.3) : 1;
  const q4 = f.mes >= 10 ? 1.35 : 1;
  for (const x of lanzados(o)) {
    const k = p.semana - x.semanaLanzamiento;
    const pl = plataformaJuego(x.plataforma);
    const enRebaja = x.rebaja > 0;
    // Una rebaja dura dos semanas; después, las tiendas no dejan repetirla por 10 semanas.
    if (x.rebaja > 0) x.rebaja = x.rebaja === 1 ? -10 : x.rebaja - 1;
    else if (x.rebaja < 0) x.rebaja++;
    const cola = 0.8 + 0.4 * Math.min(1, cobertura);
    if (x.modelo === 'gratis') {
      const G = D.gratis!;
      const nuevos = x.pico * curvaLanzamiento(k) * G.jugadoresPorCopia * q4 * o.golpe.factor * (k > 8 ? cola : 1);
      const gBueno = generoDe(e, x.genero).gratisBueno ? 0 : 0.025;
      const ret = limitar(G.retencionSemanal + (x.calidad - 60) / 2000 + (Math.min(1, cobertura) - 1) * 0.03 - gBueno, 0.6, 0.985);
      x.jugadores = x.jugadores * ret + nuevos;
      const ingresoUSD = x.jugadores * G.ingresoJugadorSemanaUSD * Math.exp((x.calidad - 60) / 30) * D.ajusteSegmento[e.segmento].precio * (enRebaja ? 1.5 : 1);
      const monto = redondear(deUSD(p, e.pais, ingresoUSD));
      if (monto > 0) cobrarJuego(p, e, o, x, monto, pl.comision, `Compras dentro de ${x.nombre} (${formatoNumero(x.jugadores, 0)} jugadores)`);
      x.ventasSemana = nuevos;
      x.ventasTotales += nuevos;
      gastar(p, e, 'costoVentas', redondear(deUSD(p, e.pais, x.jugadores * G.servidorJugadorSemanaUSD)), `Servidores de ${x.nombre}`, { plazoSemanas: 4 });
      continue;
    }
    const media = x.pico * curvaLanzamiento(k) * q4 * o.golpe.factor * (k > 8 ? cola : 1) * (enRebaja && k > 6 ? 2.8 : 1);
    const n = media < 200 ? poisson(az, media) : Math.round(media * entre(az, 0.9, 1.1));
    x.ventasSemana = n;
    if (n <= 0) continue;
    const precio = redondear(precioJuego(p, e, x) * (enRebaja ? 0.5 : 1));
    const bruto = n * precio;
    x.ventasTotales += n;
    o.semana.unidades += n;
    o.mesActual.unidades += n;
    cobrarJuego(p, e, o, x, bruto, pl.comision, `Ventas de ${x.nombre} (${formatoNumero(n)} copias${enRebaja ? ', en rebaja' : ''})`);
  }

  // Marca: lo que se habla de los juegos que salieron (y los streamers que los juegan).
  const poblacion = 5_000_000;
  const habla = lanzados(o).reduce((s, x) => s + x.ventasSemana * limitar((x.critica - 50) / 30, 0, 1.5), 0) / poblacion;
  marcaSemana(p, e, poblacion, habla * 0.3, 0.006);

  // Oficina, licencias del motor y herramientas.
  const gente = personas(area(e, 'desarrollo')) + personas(area(e, 'comunidad'));
  gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, 250 * Math.max(2, gente), 'alquileres') * MESES_POR_SEMANA), 'Oficina del estudio', { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(deUSD(p, e.pais, 60 * Math.max(1, gente)) * MESES_POR_SEMANA), 'Licencias del motor, herramientas y servidores de prueba', { iva: true });
  void moneda;
  return sucesos;
}

/** Cobra lo que vende un juego: la tienda se queda su parte y, si hay editora, también la suya. */
function cobrarJuego(p: EstadoPartida, e: Empresa, o: EstadoMedios, x: ProyectoMedios, bruto: Centavos, comision: number, concepto: string): void {
  const neto = redondear(bruto * (1 - comision));
  let propio = neto;
  if (x.financiacion === 'editora') {
    const ed = RUBRO_VIDEOJUEGOS.editora!;
    const parte = x.porRecuperar > 0 ? ed.parteHastaRecuperar : ed.parteDespues;
    const deEditora = redondear(neto * parte);
    x.porRecuperar = Math.max(0, x.porRecuperar - deEditora);
    propio = neto - deEditora;
  }
  x.ingresosTotales += propio;
  if (propio <= 0) return;
  // Las tiendas pagan a fin del mes siguiente (unas 5 semanas); para el estudio argentino es exportación.
  vender(p, e, propio, concepto + (x.financiacion === 'editora' ? ' (tu parte, después de la editora)' : ''), { exportacion: true, plazoSemanas: 5, origen: 'tiendas' });
  o.semana.ventas += propio;
  o.mesActual.ventas += propio;
}

function cobrarHitosEditora(p: EstadoPartida, e: Empresa, x: ProyectoMedios): void {
  const progreso = x.trabajoHecho / Math.max(1, x.trabajoTotal);
  const hitos = progreso >= 1 ? 4 : progreso >= 2 / 3 ? 3 : progreso >= 1 / 3 ? 2 : 1;
  const debido = redondear((x.adelanto * hitos) / 4);
  const falta = debido - x.adelantoCobrado;
  if (falta <= 0) return;
  vender(p, e, falta, `Adelanto de la editora por ${x.nombre} (hito ${hitos} de 4)`, { diferido: true, exportacion: true, plazoSemanas: 2, origen: 'editora' });
  x.adelantoCobrado += falta;
}

function lanzarJuego(p: EstadoPartida, e: Empresa, o: EstadoMedios, x: ProyectoMedios, az: EstadoAzar, penalidad: number): Suceso[] {
  const moneda = monedaDe(e.pais);
  if (x.financiacion === 'editora') {
    cobrarHitosEditora(p, e, { ...x, trabajoHecho: x.trabajoTotal } as ProyectoMedios);
    const deuda = Math.min(x.adelanto, Math.max(0, -e.libro.saldos.ingresosDiferidos));
    x.adelantoCobrado = x.adelanto;
    // El adelanto no se devuelve: al lanzar el juego queda ganado.
    if (deuda > 0) devengarDiferido(p, e, deuda, `Adelanto de la editora por ${x.nombre} (ya ganado)`);
  }
  const pulido = 15 * (1 - Math.exp(-4 * x.pulido));
  x.calidad = limitar(x.calidad + pulido - penalidad, 5, 99);
  x.estado = 'lanzado';
  x.semanaLanzamiento = p.semana;
  x.critica = limitar(x.calidad + normal(az) * 4, 5, 99);
  x.publico = limitar(1.2 + x.calidad / 26 + normal(az) * 0.2, 1, 5);
  x.estimada = x.calidad;
  x.margen = 0;
  const esperado = copiasPrimerAnio(p, e, o, x, x.calidad);
  x.pico = esperado.primerAnio / SUMA_PRIMER_ANIO;
  activarProyecto(p, e, x, `Juego ${x.nombre} (desarrollo tercerizado)`, 24);
  o.experiencia++;
  o.prestigio = limitar(o.prestigio + (x.critica - o.prestigio) * 0.25, 0, 100);
  const tono = x.critica >= 80 ? '¡La crítica lo adora!' : x.critica >= 70 ? 'Buenas críticas.' : x.critica >= 55 ? 'Críticas tibias.' : 'La crítica lo destrozó.';
  return [{
    tipo: x.critica >= 75 ? 'logro' : 'empresa',
    titulo: `Salió ${x.nombre}`,
    texto: `${tono} Puntaje ${formatoNumero(x.critica, 0)} de 100 y ${formatoNumero(x.publico, 1)} ★ de los jugadores. ${x.modelo === 'gratis' ? `Esperamos unos ${formatoNumero(esperado.primerAnio * (RUBRO_VIDEOJUEGOS.gratis?.jugadoresPorCopia ?? 12), 0)} jugadores el primer año.` : `Esperamos unas ${formatoNumero(esperado.primerAnio, 0)} copias el primer año, a ${formatoMoneda(precioJuego(p, e, x), moneda)}.`}${penalidad > 0 ? ' Salió antes de tiempo: se notan los errores.' : ''}`,
    frena: true,
    pasos: esperado.pasos,
  }];
}

// ---------------- Cine ----------------

function semanaCine(p: EstadoPartida, e: Empresa, o: EstadoMedios, az: EstadoAzar): Suceso[] {
  const D = RUBRO_CINE;
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const huelga = o.huelga > 0;

  // Desarrollo de guiones: los guionistas y, en sus ratos libres, la gente de producción (en una productora chica, todos escriben).
  const capProdTotal = capacidadArea(p, e, 'produccion', bonusCargo(e, 'produccion')).valor;
  const ocupadosProd = Math.min(o.encargo, capProdTotal) + o.proyectos.filter((x) => x.estado === 'rodaje' || x.estado === 'post').length;
  const capDes = huelga ? 0 : capacidadArea(p, e, 'desarrollo', bonusCargo(e, 'creativo') * 0.5).valor + Math.max(0, capProdTotal - ocupadosProd) * 0.6;
  const enDes = o.proyectos.filter((x) => x.estado === 'desarrollo');
  for (const x of enDes) {
    const parte = capDes / enDes.length;
    x.trabajoHecho += parte;
    const gasto = Math.min(redondear(x.presupuesto * 0.015) - x.gastado, redondear((x.presupuesto * 0.015 * parte) / Math.max(1, x.trabajoTotal)));
    if (gasto > 0) {
      gastar(p, e, 'inventario', gasto, `Derechos y desarrollo del guion: ${x.nombre}`, { iva: true, plazoSemanas: 4 });
      x.gastado += gasto;
    }
    afinarEstimacion(e, x, (x.trabajoHecho / Math.max(1, x.trabajoTotal)) * 0.4);
    if (x.trabajoHecho >= x.trabajoTotal) {
      x.estado = 'financiacion';
      sucesos.push({ tipo: 'empresa', titulo: `${x.nombre}: guion terminado`, texto: `Ahora hay que armar la plata para rodar (${formatoMoneda(x.presupuesto, moneda)}): ventas por adelantado a otros países, un socio, el incentivo del Estado o el encargo de una plataforma.`, frena: false });
    }
  }

  // Ofertas de las plataformas por proyectos listos para rodar.
  for (const oferta of [...o.ofertas]) if (--oferta.semanasVence <= 0) o.ofertas = o.ofertas.filter((y) => y !== oferta);
  const capVentas = capacidadArea(p, e, 'ventas', bonusCargo(e, 'comercial')).valor;
  for (const x of o.proyectos.filter((y) => y.estado === 'financiacion')) {
    if (o.ofertas.some((y) => y.proyectoId === x.id)) continue;
    const g = generoDe(e, x.genero);
    const prob = 0.035 * (1 + o.prestigio / 50) * (g.plataformas ?? 1) * Math.exp((x.estimada - 60) / 15) * (1 + capVentas * 0.2) * (e.modelo === 'encargo' ? 1.6 : 1) * efectoEconomia(p.mundo.paises[e.pais], D.sensibilidad.economia) * o.golpe.factor;
    if (entre(az, 0, 1) < prob) {
      const monto = redondear(x.presupuesto * (1 + (D.margenEncargo ?? 0.15) + bonusCargo(e, 'produccion') * 0.2 + entre(az, -0.04, 0.06)));
      const plataforma = ['Pantalla Global', 'StreamSur', 'Cinemax Digital', 'Ola Play', 'Visión+'][Math.floor(entre(az, 0, 5)) % 5];
      o.ofertas.push({ proyectoId: x.id, plataforma, monto, semanasVence: 8 });
      sucesos.push({ tipo: 'empresa', titulo: `${plataforma} quiere ${x.nombre}`, texto: `Te ofrece producirlo por encargo: te paga ${formatoMoneda(monto, moneda)} (el costo más un margen), en tres pagos. Los derechos serían de ella. La oferta vence en 8 semanas.`, frena: true });
    }
  }

  // Publicidades y videos institucionales con la gente de producción que no está en un rodaje.
  const demandaEncargo = (D.encargoMaximo ?? 6) * (1 + Math.min(10, o.experiencia) * 0.08 + o.prestigio / 200) * efectoEconomia(p.mundo.paises[e.pais], D.sensibilidad.economia) * o.golpe.factor;
  const enEncargo = huelga ? 0 : Math.min(o.encargo, capProdTotal, demandaEncargo);
  if (enEncargo > 0.05) {
    const monto = redondear(enEncargo * deUSD(p, e.pais, D.encargoSemanaUSD?.[e.pais] ?? 2_300));
    vender(p, e, monto, `Publicidades y videos para empresas (${formatoNumero(enEncargo, 1)} personas)`, { plazoSemanas: 6, origen: 'encargo' });
    gastar(p, e, 'costoVentas', redondear(monto * 0.33), 'Equipos, técnicos y edición de las publicidades', { iva: true, plazoSemanas: 2 });
    o.mesActual.encargo += monto;
    o.semana.ventas += monto;
  }

  // Rodaje y posproducción: un productor por proyecto en marcha.
  const enMarcha = o.proyectos.filter((x) => x.estado === 'rodaje' || x.estado === 'post');
  const capProd = Math.max(0, capProdTotal - enEncargo);
  const cob = enMarcha.length > 0 ? limitar(capProd / enMarcha.length, 0.25, 1.2) : 1;
  for (const x of enMarcha) {
    const f = formatoCine(x.formato);
    const nuestro = x.financiacion === 'encargo' ? 1 : 1 - x.parteSocio;
    if (x.estado === 'rodaje') {
      const semanal = redondear(((x.presupuesto * 0.7) / f.semanasRodaje) * nuestro * (huelga ? 0.3 : 1));
      gastar(p, e, 'inventario', semanal, `Rodaje de ${x.nombre}${huelga ? ' (parado por la huelga)' : ''}`, { iva: true, plazoSemanas: 2 });
      x.gastado += semanal;
      if (huelga) continue;
      // Días de más: lluvia, un actor enfermo, una locación que se cae. Con poca gente de producción, más.
      if (entre(az, 0, 1) < 0.06 * (1.6 - Math.min(1.2, cob)) * Math.max(0.2, 1 - bonusCargo(e, 'produccion') * 2.2)) {
        x.semanasFase += 1;
        x.presupuesto = redondear(x.presupuesto + (x.presupuesto * 0.7) / f.semanasRodaje);
        sucesos.push({ tipo: 'alerta', titulo: `${x.nombre}: una semana más de rodaje`, texto: `Se atrasó el plan de filmación: el presupuesto sube a ${formatoMoneda(x.presupuesto, moneda)}.`, frena: false });
      }
      x.semanasFase -= Math.min(1, cob);
      x.trabajoHecho = x.trabajoTotal * 0.4 + x.trabajoTotal * 0.4 * (1 - Math.max(0, x.semanasFase) / f.semanasRodaje);
      afinarEstimacion(e, x, 0.4 + 0.4 * (1 - Math.max(0, x.semanasFase) / f.semanasRodaje));
      if (x.semanasFase <= 0) {
        x.estado = 'post';
        x.semanasFase = f.semanasPost;
        if (x.financiacion === 'independiente' && x.semanaIncentivo >= 0) {
          const inc = D.incentivo?.[e.pais];
          if (inc) {
            x.incentivo = redondear(x.presupuesto * inc.parte * nuestro * 0.85);
            x.semanaIncentivo = p.semana + inc.semanas;
          }
        }
        if (x.financiacion === 'encargo') cobrarEncargo(p, e, x, 0.8, 'segundo pago: terminó el rodaje');
        sucesos.push({ tipo: 'empresa', titulo: `${x.nombre}: terminó el rodaje`, texto: `Empieza la posproducción (montaje, sonido, efectos): unas ${f.semanasPost} semanas.${x.incentivo > 0 ? ` El Estado te va a devolver ${formatoMoneda(x.incentivo, moneda)} de incentivo en unas ${D.incentivo?.[e.pais].semanas ?? 40} semanas.` : ''}`, frena: false });
      }
    } else {
      const semanal = redondear(((x.presupuesto * 0.3) / f.semanasPost) * nuestro);
      gastar(p, e, 'inventario', semanal, `Posproducción de ${x.nombre}`, { iva: true, plazoSemanas: 2 });
      x.gastado += semanal;
      x.semanasFase -= Math.min(1, cob);
      afinarEstimacion(e, x, 0.8 + 0.2 * (1 - Math.max(0, x.semanasFase) / f.semanasPost));
      if (x.semanasFase <= 0) sucesos.push(...estrenar(p, e, o, x, az));
    }
  }

  // Festivales.
  for (const x of o.proyectos) {
    if (x.festival !== 'enviado' || p.semana < x.semanaFestival) continue;
    const g = generoDe(e, x.genero);
    const prob = limitar(0.04 + ((x.calidad - 62) / 45) * (g.prestigio ?? 1) + o.prestigio / 500, 0.02, 0.7);
    if (entre(az, 0, 1) < prob) {
      x.festival = 'premiado';
      o.prestigio = limitar(o.prestigio + 10, 0, 100);
      if (x.estado === 'lanzado') x.critica = limitar(x.critica + 4, 0, 100);
      sucesos.push({ tipo: 'logro', titulo: `¡${x.nombre} ganó un premio en un festival!`, texto: 'La productora gana prestigio y las plataformas pagan más por los derechos (y, si todavía no se estrenó, va a llevar más gente).', frena: true });
    } else {
      x.festival = 'sinPremio';
      sucesos.push({ tipo: 'empresa', titulo: `${x.nombre} no ganó en el festival`, texto: 'Se proyectó y se habló un poco, pero se fue sin premio.', frena: false });
    }
  }

  // Taquilla, derechos, catálogo e incentivos.
  const f0 = fechaDe(p);
  for (const x of lanzados(o)) {
    const k = p.semana - x.semanaLanzamiento;
    const nuestro = 1 - x.parteSocio;
    if (x.financiacion === 'encargo') continue;
    if (x.plataforma === 'salas' && k < 12 && x.pico > 0) {
      const bruto = redondear(x.pico * 0.38 * Math.pow(0.62, k) * (f0.mes === 0 || f0.mes === 6 ? 1.15 : 1));
      // De la entrada, la mitad se queda el cine y una parte el distribuidor: a la productora le llega ~40%.
      const propio = redondear(bruto * 0.4 * nuestro);
      x.ventasSemana = bruto;
      x.ventasTotales += bruto;
      x.ingresosTotales += propio;
      if (propio > 0) {
        vender(p, e, propio, `Taquilla de ${x.nombre} (tu parte)`, { exento: true, plazoSemanas: 8, origen: 'salas' });
        o.semana.ventas += propio;
        o.mesActual.ventas += propio;
      }
    } else x.ventasSemana = 0;
    if (!x.derechosVendidos && (x.plataforma !== 'salas' || k >= 12)) {
      const valor = redondear(valorDerechos(p, e, o, x, x.calidad) * nuestro);
      x.derechosVendidos = true;
      x.ingresosTotales += valor;
      if (valor > 0) {
        vender(p, e, valor, `Derechos de ${x.nombre} para una plataforma`, { exportacion: e.pais === 'AR', plazoSemanas: 6, origen: 'plataformas' });
        o.semana.ventas += valor;
        o.mesActual.ventas += valor;
      }
      sucesos.push({ tipo: 'empresa', titulo: `Vendiste los derechos de ${x.nombre}`, texto: `Una plataforma paga ${formatoMoneda(valor, moneda)} por tenerla unos años${x.parteSocio > 0 ? ' (tu parte, después del socio)' : ''}.`, frena: false });
    }
    // El catálogo: cuando vence la licencia, se vuelve a vender (cada vez por menos).
    if (k >= 104) {
      const anios = (k - 104) / 52;
      const semanal = redondear(((x.presupuesto * 0.05) / 52) * nuestro * Math.exp((x.calidad - 60) / 20) * Math.pow(0.88, anios));
      if (semanal > 0) {
        vender(p, e, semanal, `Catálogo: ${x.nombre}`, { exportacion: e.pais === 'AR', plazoSemanas: 6, origen: 'plataformas' });
        x.ingresosTotales += semanal;
        o.semana.ventas += semanal;
        o.mesActual.ventas += semanal;
      }
    }
  }
  for (const x of o.proyectos) {
    if (x.incentivo > 0 && p.semana >= x.semanaIncentivo) {
      mover(e.libro, p.semana, `Incentivo del Estado por ${x.nombre}`, 'caja', 'otrosIngresos', x.incentivo);
      sucesos.push({ tipo: 'empresa', titulo: 'Cobraste el incentivo', texto: `El Estado devolvió ${formatoMoneda(x.incentivo, moneda)} por haber filmado ${x.nombre} en el país.`, frena: false });
      x.incentivo = 0;
    }
  }

  const poblacion = e.pais === 'US' ? 30_000_000 : 4_000_000;
  const habla = lanzados(o).filter((x) => p.semana - x.semanaLanzamiento < 12).length * limitar((o.prestigio - 40) / 40, 0, 1) * 0.002;
  marcaSemana(p, e, poblacion, habla, 0.005);
  const gente = personas(area(e, 'desarrollo')) + personas(area(e, 'produccion')) + personas(area(e, 'ventas'));
  gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, 350 * Math.max(2, gente), 'alquileres') * MESES_POR_SEMANA), 'Oficina de la productora', { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 300 + 150 * activosCine(o), 'servicios') * MESES_POR_SEMANA), 'Abogados, seguros y contadores de producción', { iva: true });
  return sucesos;
}

const HONORARIO_PRODUCCION = 0.08;

function activosCine(o: EstadoMedios): number {
  return proyectosActivos(o).length;
}

function cobrarEncargo(p: EstadoPartida, e: Empresa, x: ProyectoMedios, hasta: number, motivo: string): void {
  const debido = redondear(x.adelanto * hasta);
  const falta = debido - x.adelantoCobrado;
  if (falta <= 0) return;
  vender(p, e, falta, `Encargo de ${x.nombre}: ${motivo}`, { diferido: true, exportacion: e.pais === 'AR', plazoSemanas: 3, origen: 'plataformas' });
  x.adelantoCobrado += falta;
}

/** Lo que el Estado devolvería por un rodaje (tu parte), antes de cederlo al banco. */
export function incentivoEsperado(e: Empresa, x: ProyectoMedios, socio = x.parteSocio): Centavos {
  const inc = RUBRO_CINE.incentivo?.[e.pais];
  return inc ? redondear(x.presupuesto * inc.parte * (1 - socio) * 0.85) : 0;
}

/** Empieza el rodaje con la plata que se consiguió. */
function empezarRodaje(p: EstadoPartida, e: Empresa, x: ProyectoMedios, cederIncentivo = false): void {
  const f = formatoCine(x.formato);
  x.estado = 'rodaje';
  x.semanasFase = f.semanasRodaje;
  if (x.financiacion === 'encargo') {
    cobrarEncargo(p, e, x, 0.3, 'primer pago al empezar');
    return;
  }
  if (cederIncentivo) {
    // El banco compra el incentivo que va a pagar el Estado (se queda con un 15%): la plata entra ahora.
    const inc = incentivoEsperado(e, x);
    if (inc > 0) mover(e.libro, p.semana, `Incentivo de ${x.nombre} cedido al banco`, 'caja', 'otrosIngresos', redondear(inc * 0.85));
    x.semanaIncentivo = -1;
  }
  if (x.parteSocio > 0) {
    // Honorario de producción: lo paga la película (la parte de los socios) por armarla y llevarla adelante.
    const honorario = redondear(x.presupuesto * HONORARIO_PRODUCCION * x.parteSocio);
    vender(p, e, honorario, `Honorario de producción de ${x.nombre} (lo pagan los socios)`, { plazoSemanas: 2, origen: 'producciones' });
    x.ingresosTotales += honorario;
  }
  if (x.preventa > 0) {
    // El banco adelanta los contratos de preventa (cobra un 10%): la plata entra al empezar a rodar.
    const monto = redondear(x.presupuesto * x.preventa * (1 - x.parteSocio) * 0.9);
    vender(p, e, monto, `Ventas por adelantado de ${x.nombre} a distribuidores de otros países (descontadas en el banco)`, { diferido: true, exportacion: e.pais === 'AR', origen: 'preventas' });
    x.adelanto = monto;
    x.adelantoCobrado = monto;
  }
}

function estrenar(p: EstadoPartida, e: Empresa, o: EstadoMedios, x: ProyectoMedios, az: EstadoAzar): Suceso[] {
  const D = RUBRO_CINE;
  const moneda = monedaDe(e.pais);
  const f = formatoCine(x.formato);
  const g = generoDe(e, x.genero);
  x.estado = 'lanzado';
  x.semanaLanzamiento = p.semana;
  x.critica = limitar(x.calidad + normal(az) * 5, 5, 99);
  x.publico = limitar(1.2 + x.calidad / 26 + normal(az) * 0.25, 1, 5);
  x.estimada = x.calidad;
  x.margen = 0;
  o.experiencia++;
  o.prestigio = limitar(o.prestigio + (x.critica - o.prestigio) * 0.2, 0, 100);
  const tono = x.critica >= 80 ? '¡La crítica la ama!' : x.critica >= 68 ? 'Buenas críticas.' : x.critica >= 55 ? 'Críticas divididas.' : 'La crítica la destrozó.';
  if (x.financiacion === 'encargo') {
    cobrarEncargo(p, e, x, 1, 'último pago, a la entrega');
    const diferido = Math.min(x.adelantoCobrado, Math.max(0, -e.libro.saldos.ingresosDiferidos));
    if (diferido > 0) devengarDiferido(p, e, diferido, `Encargo de ${x.nombre} entregado`);
    if (x.gastado > 0) mover(e.libro, p.semana, `Costo de producción de ${x.nombre} (entregado)`, 'costoVentas', 'inventario', x.gastado);
    x.ingresosTotales = x.adelanto;
    o.semana.ventas += x.adelanto;
    o.mesActual.encargo += x.adelanto;
    return [{ tipo: 'empresa', titulo: `Entregaste ${x.nombre}`, texto: `${tono} La plataforma la estrena; vos cobraste ${formatoMoneda(x.adelanto, moneda)} en total (costó ${formatoMoneda(x.gastado, moneda)}).`, frena: true }];
  }
  // Lo vendido por adelantado queda ganado al entregar.
  const diferido = Math.min(x.adelantoCobrado, Math.max(0, -e.libro.saldos.ingresosDiferidos));
  if (diferido > 0) devengarDiferido(p, e, diferido, `Ventas por adelantado de ${x.nombre} (entregada)`);
  if (diferido > 0) {
    x.ingresosTotales += diferido;
    o.semana.ventas += diferido;
    o.mesActual.ventas += diferido;
  }
  activarProyecto(p, e, x, `${f.nombre} ${x.nombre} (derechos)`, 36);
  if (x.plataforma === 'salas') {
    // Copias, prensa y avisos del lanzamiento: hay que ponerlos antes de saber si funciona.
    const lanzamiento = redondear(x.presupuesto * 0.18 * (1 - x.parteSocio));
    gastar(p, e, 'marketing', lanzamiento, `Lanzamiento en salas de ${x.nombre}`, { iva: true, plazoSemanas: 2 });
    const conoc = e.marketing.conocimiento;
    const hype = (0.6 + 2.5 * conoc + bonusCargo(e, 'comercial') * 0.8) * (x.festival === 'premiado' ? 1.4 : 1);
    const exterior = e.pais === 'US' ? 0.6 : 0.08;
    const total = desdeUSD(p, e.pais, f.taquillaUSD * ((D.mercadoPais?.[e.pais] ?? 1) + exterior * (1 - x.preventa)) * (g.taquilla ?? 1) * D.ajusteSegmento[e.segmento].precio, 'medios') * Math.exp((x.calidad - 60) / 12) * hype * efectoEconomia(p.mundo.paises[e.pais], D.sensibilidad.economia) * o.golpe.factor;
    x.pico = total;
    return [{ tipo: x.critica >= 75 ? 'logro' : 'empresa', titulo: `Se estrenó ${x.nombre}`, texto: `${tono} Puntaje ${formatoNumero(x.critica, 0)} y ${formatoNumero(x.publico, 1)} ★ del público. Se espera una taquilla de unos ${formatoMoneda(redondear(total), moneda)} (a vos te llega cerca del 40%${x.parteSocio > 0 ? ', menos la parte del socio' : ''}); después se venden los derechos a una plataforma.`, frena: true }];
  }
  return [{ tipo: x.critica >= 75 ? 'logro' : 'empresa', titulo: `Terminaste ${x.nombre}`, texto: `${tono} Puntaje ${formatoNumero(x.critica, 0)}. Ahora se venden los derechos a una plataforma.`, frena: true }];
}

// ---------------- Noticias ----------------

/** Notas por semana que publica la redacción. */
export function notasSemana(p: EstadoPartida, e: Empresa, o: EstadoMedios): number {
  const cap = capacidadArea(p, e, 'periodistas', bonusCargo(e, 'editorial') * 0.3).valor;
  return cap * (RUBRO_NOTICIAS.notasPorPeriodista ?? 12) * lineaEditorial(o.linea).notas * (o.huelga > 0 ? 0.4 : 1);
}

/** Calidad de lo que se publica hoy (de ahí sale, despacio, la credibilidad). */
export function calidadNotas(e: Empresa, o: EstadoMedios): { valor: number; pasos: string[] } {
  const D = RUBRO_NOTICIAS;
  const l = lineaEditorial(o.linea);
  const a = area(e, 'periodistas');
  const dir = bonusCargo(e, 'editorial') * 30;
  const sueldo = (a.nivelSueldo - 1) * 30;
  const moral = (a.moral - 60) / 4;
  const seg = (D.ajusteSegmento[e.segmento].calidadEsperada - 58) * 0.4;
  const pauta = o.pautaOficial ? -9 : 0;
  const valor = limitar(50 + l.calidad + dir + sueldo + moral + seg + pauta, 5, 97);
  return {
    valor,
    pasos: [
      'Base 50',
      `Línea ${l.nombre.toLowerCase()}: ${l.calidad >= 0 ? '+' : ''}${l.calidad}`,
      ...(pauta ? [`Pauta oficial: ${pauta} (los lectores sospechan que no criticás a quien te paga)`] : []),
      dir > 0 ? `Director periodístico: +${formatoNumero(dir, 1)}` : 'Sin director periodístico',
      `Sueldos ${formatoPorcentaje(a.nivelSueldo, 0)} del mercado: ${sueldo >= 0 ? '+' : ''}${formatoNumero(sueldo, 1)}; moral ${formatoNumero(a.moral, 0)}: ${moral >= 0 ? '+' : ''}${formatoNumero(moral, 1)}`,
      `= ${formatoNumero(valor, 0)}`,
    ],
  };
}

export interface AudienciaObjetivo {
  valor: number;
  parte: number;
  pasos: string[];
}

/** Lectores por mes a los que tiende la audiencia con lo que publicás hoy. */
export function audienciaObjetivo(p: EstadoPartida, e: Empresa, o: EstadoMedios): AudienciaObjetivo {
  const D = RUBRO_NOTICIAS;
  const l = lineaEditorial(o.linea);
  const mu = muroDePago(o.muro);
  const m = e.mercados[0];
  const comps = m ? competidoresActivos(m) : [];
  const elast = D.elasticidad[e.segmento];
  const notas = o.notasSemana;
  // Más notas, más entradas desde buscadores y redes (con rendimientos decrecientes).
  const volumen = Math.pow(Math.max(0, notas) / 60, 0.35);
  const visible = 0.04 + e.marketing.conocimiento;
  const atrUs = atractivo({ calidad: o.credibilidad, precioRelativo: 1, conocimiento: visible }, elast) * volumen;
  let atrComp = 0;
  for (const c of comps) atrComp += atractivo({ calidad: c.calidad, precioRelativo: 1, conocimiento: c.conocimiento }, elast);
  // Los grandes diarios de siempre: conocidos por todos y con redacciones enormes (cientos de notas por día).
  const grandes = (e.pais === 'US' ? 5 : 3) * atractivo({ calidad: 66, precioRelativo: 1, conocimiento: 0.9 }, elast) * 2.5;
  const parte = atrUs / Math.max(1e-9, atrUs + atrComp + grandes);
  const pool = (D.lectoresPais?.[e.pais] ?? 1_000_000) * (e.cliente === 'nicho' ? 0.12 : 1);
  const capAud = capacidadArea(p, e, 'audiencia').valor;
  const equipoAud = 1 + Math.min(0.45, capAud * 0.08);
  const algoritmo = o.algoritmo + (1 - o.algoritmo) * limitar(o.boletin / Math.max(1, o.audiencia), 0, 0.6);
  const valor = pool * parte * l.trafico * equipoAud * algoritmo * mu.audiencia * o.golpe.factor;
  return {
    valor,
    parte,
    pasos: [
      `Gente que lee noticias online${e.cliente === 'nicho' ? ' de economía y negocios' : ''}: ${formatoNumero(pool, 0)} por mes`,
      `Tu parte: ${formatoPorcentaje(parte, 2)} (credibilidad ${formatoNumero(o.credibilidad, 0)}, ${formatoNumero(notas, 0)} notas por semana, te conoce ${formatoPorcentaje(e.marketing.conocimiento, 0)}; compiten ${comps.length} sitios y los grandes diarios)`,
      `× tráfico de la línea ${l.nombre.toLowerCase()} ${formatoNumero(l.trafico, 2)} × equipo de audiencia ${formatoNumero(equipoAud, 2)}`,
      `× redes y buscadores ${formatoNumero(algoritmo, 2)}${o.algoritmo < 0.95 ? ' (un cambio del algoritmo te bajó; los boletines amortiguan)' : ''} × muro ${formatoNumero(mu.audiencia, 2)}${o.golpe.factor !== 1 ? ` × ${o.golpe.motivo.toLowerCase()} ${formatoNumero(o.golpe.factor, 2)}` : ''}`,
      `= ${formatoNumero(valor, 0)} lectores por mes`,
    ],
  };
}

/** Publicidad del mes: la automática (por página vista) y la que el equipo comercial vende directo a las marcas. */
export function publicidadMes(p: EstadoPartida, e: Empresa, o: EstadoMedios, paginasMes: number): { automatica: Centavos; directa: Centavos; rpm: Centavos; pasos: string[] } {
  const D = RUBRO_NOTICIAS;
  const l = lineaEditorial(o.linea);
  const mu = muroDePago(o.muro);
  const f = fechaDe(p);
  const moneda = monedaDe(e.pais);
  const nicho = e.cliente === 'nicho' ? 1.8 : 1;
  const base = desdeUSD(p, e.pais, (D.cpmUSD?.[e.pais] ?? 3) * nicho, 'medios');
  const temporada = f.mes >= 10 ? 1.3 : f.mes <= 1 ? 0.8 : 1;
  const econ = efectoEconomia(p.mundo.paises[e.pais], D.sensibilidad.economia * 1.5);
  const conAvisos = paginasMes * mu.publicidad;
  const automatica = redondear((conAvisos / 1000) * base * l.cpm * temporada * econ);
  // Cada vendedor coloca por mes unos 12.000 dólares de referencia en avisos directos, auspicios y notas pagas;
  // las marcas pagan varias veces lo de la automática, pero el espacio es el que da tu audiencia.
  const capCom = capacidadArea(p, e, 'comercial', bonusCargo(e, 'comercial')).valor;
  const porVendedor = desdeUSD(p, e.pais, 12_000 * nicho, 'medios');
  const credibilidad = limitar(0.4 + o.credibilidad / 100, 0.5, 1.4);
  const techo = (conAvisos / 1000) * base * 3 * l.cpm * credibilidad;
  const directa = redondear(Math.min(capCom * porVendedor * credibilidad, techo) * temporada * econ);
  return {
    automatica,
    directa,
    rpm: conAvisos > 0 ? redondear(((automatica + directa) / conAvisos) * 1000) : 0,
    pasos: [
      `Publicidad automática: ${formatoMoneda(redondear(base), moneda)} cada mil páginas con avisos${e.cliente === 'nicho' ? ' (los lectores de negocios valen más)' : ''} × línea ${formatoNumero(l.cpm, 2)}`,
      `Venta directa: ${formatoNumero(capCom, 1)} vendedores × ${formatoMoneda(porVendedor, moneda)} por mes × credibilidad ${formatoNumero(credibilidad, 2)} (como mucho, tres veces lo que paga la automática por tu espacio)`,
      `× época del año ${formatoNumero(temporada, 2)} × economía ${formatoNumero(econ, 2)}`,
      `Por mes: ${formatoMoneda(automatica, moneda)} automática + ${formatoMoneda(directa, moneda)} directa`,
    ],
  };
}

/** Pauta oficial por mes: un piso fijo más una parte por la audiencia (el Estado reparte según el alcance, y no siempre). */
export function pautaOficialMes(p: EstadoPartida, e: Empresa, o: EstadoMedios): Centavos {
  if (!o.pautaOficial) return 0;
  const P = RUBRO_NOTICIAS.pautaOficialUSD?.[e.pais];
  if (!P) return 0;
  return redondear(deUSD(p, e.pais, P.fijo + o.audiencia * P.porLector) * efectoEconomia(p.mundo.paises[e.pais], 0.8));
}

/** Páginas por mes: los lectores fieles (los de los boletines) entran todos los días. */
export function paginasPorLector(o: EstadoMedios): number {
  return 4 + o.credibilidad / 25 + limitar(o.boletin / Math.max(1, o.audiencia), 0, 1) * 6;
}

function semanaNoticias(p: EstadoPartida, e: Empresa, o: EstadoMedios, az: EstadoAzar): Suceso[] {
  const D = RUBRO_NOTICIAS;
  const sucesos: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const l = lineaEditorial(o.linea);
  const mu = muroDePago(o.muro);

  o.notasSemana = notasSemana(p, e, o);
  const cal = calidadNotas(e, o);
  // Sin notas no hay credibilidad que ganar; lo escandaloso la gasta rápido.
  const vel = cal.valor < o.credibilidad ? 0.02 : 0.008;
  if (o.notasSemana > 0) o.credibilidad = limitar(o.credibilidad + (cal.valor - o.credibilidad) * vel, 0, 100);
  o.algoritmo = limitar(o.algoritmo + (1 - o.algoritmo) * 0.006, 0, 1.3);

  // Marca: campañas, boca a boca de los lectores y notas que se comparten.
  const pool = (D.lectoresPais?.[e.pais] ?? 1_000_000) * (e.cliente === 'nicho' ? 0.12 : 1);
  marcaSemana(p, e, pool / 4.33, (o.audiencia / pool) * 0.02 * limitar((o.credibilidad - 30) / 40, 0.2, 1.5), 0.008);
  const obj = audienciaObjetivo(p, e, o);
  o.audiencia = Math.max(0, o.audiencia + (obj.valor - o.audiencia) * (obj.valor > o.audiencia ? 0.03 : 0.06));
  // Los boletines por correo: el equipo de audiencia suma lectores fieles que no dependen de las redes.
  const capAud = capacidadArea(p, e, 'audiencia').valor;
  o.boletin = Math.max(0, o.boletin * 0.995 + o.audiencia * 0.0012 * Math.min(2, capAud) * (0.5 + o.credibilidad / 100));
  o.boletin = Math.min(o.boletin, o.audiencia * 0.6);

  // Páginas vistas y publicidad (las agencias pagan a unos 60 días).
  const paginas = (o.audiencia * paginasPorLector(o)) / 4.33;
  const pub = publicidadMes(p, e, o, paginas * 4.33);
  const publicidad = redondear((pub.automatica + pub.directa) * MESES_POR_SEMANA);
  o.semana.paginas = paginas;
  o.mesActual.paginas += paginas;
  if (publicidad > 0) {
    vender(p, e, publicidad, `Publicidad (${formatoNumero((paginas * mu.publicidad) / 1000, 0)} mil páginas con avisos)`, { plazoSemanas: 5, origen: 'publicidad', comision: 0.08 });
    o.semana.publicidad += publicidad;
    o.mesActual.publicidad += publicidad;
  }

  // Suscripciones: una parte de los lectores fieles paga, según el muro, el precio y la credibilidad.
  const ref = precioSuscripcionReferencia(p, e);
  const precioRel = o.precioSuscripcion / Math.max(1, ref);
  const fieles = o.audiencia * 0.25 + o.boletin * 0.5;
  // (pagan los que confían en vos y conocen la marca: un sitio nuevo casi no consigue suscriptores)
  const marca = 0.25 + Math.min(1, e.marketing.conocimiento * 2.5);
  const conv = mu.conversion * Math.pow(Math.max(0.2, precioRel), -1.4) * limitar(o.credibilidad / 60, 0.2, 1.6) * marca * (1 + bonusCargo(e, 'marketing') * 0.8) * (e.cliente === 'nicho' ? 1.6 : 1);
  const altas = Math.min(Math.max(0, Math.round(fieles - o.suscriptores)), poisson(az, (Math.max(0, fieles - o.suscriptores) * conv) / 4.33));
  const bajaMes = limitar(0.04 + Math.max(0, precioRel - 1) * 0.05 + Math.max(0, 55 - o.credibilidad) / 500 + (o.notasSemana < 30 ? 0.03 : 0), 0.015, 0.4);
  const bajas = Math.min(o.suscriptores, poisson(az, (o.suscriptores * bajaMes) / 4.33));
  o.suscriptores += altas - bajas;
  o.semana.altas = altas;
  o.semana.bajas = bajas;
  const suscripciones = redondear(o.suscriptores * o.precioSuscripcion * MESES_POR_SEMANA);
  if (suscripciones > 0) {
    vender(p, e, suscripciones, `Suscripciones (${formatoNumero(o.suscriptores)} suscriptores)`, { comision: 0.05, origen: 'suscripciones' });
    o.semana.suscripciones += suscripciones;
    o.mesActual.suscripciones += suscripciones;
  }
  o.semana.ventas += publicidad + suscripciones;
  o.mesActual.ventas += publicidad + suscripciones;

  // Pauta oficial: el Estado (nación, provincia, municipio) pone avisos; en la Argentina sostiene a muchos medios.
  const pauta = pautaOficialMes(p, e, o);
  if (pauta > 0) {
    const semanal = redondear(pauta * MESES_POR_SEMANA);
    vender(p, e, semanal, 'Pauta oficial (avisos del Estado)', { plazoSemanas: 10, origen: 'pauta' });
    o.semana.publicidad += semanal;
    o.mesActual.publicidad += semanal;
    o.semana.ventas += semanal;
    o.mesActual.ventas += semanal;
  }

  // Eventos y auspicios: se preparan dos meses y dejan plata según la audiencia y la credibilidad.
  if (o.evento > 0 && --o.evento <= 0) {
    const auspicios = redondear(desdeUSD(p, e.pais, 8_000 + Math.sqrt(Math.max(0, o.audiencia)) * 25, 'medios') * limitar(o.credibilidad / 55, 0.3, 1.6) * (1 + bonusCargo(e, 'comercial')));
    vender(p, e, auspicios, 'Auspicios y entradas del evento', { plazoSemanas: 6, origen: 'eventos' });
    o.semana.ventas += auspicios;
    o.mesActual.ventas += auspicios;
    sucesos.push({ tipo: 'empresa', titulo: 'Se hizo el evento', texto: `Charlas, auspiciantes y público: ${formatoMoneda(auspicios, moneda)} de auspicios y entradas. La marca suma.`, frena: false });
    actualizarConocimiento(e, 0.01, 0);
  }

  // Servidores y oficina de la redacción.
  const gente = personas(area(e, 'periodistas')) + personas(area(e, 'audiencia')) + personas(area(e, 'comercial'));
  gastar(p, e, 'gastosGenerales', redondear((deUSD(p, e.pais, (paginas / 1000) * 0.03) + desdeUSD(p, e.pais, 250 + 100 * gente, 'software') * MESES_POR_SEMANA)), 'Servidores, sistema de publicación y agencias de noticias', { iva: true });
  gastar(p, e, 'alquileres', redondear(desdeUSD(p, e.pais, 220 * Math.max(2, gente), 'alquileres') * MESES_POR_SEMANA), 'Oficina de la redacción', { iva: true });
  void l;
  return sucesos;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const D = datosMed(e);
  const sucesos: Suceso[] = [];
  const ep = p.mundo.paises[e.pais];
  const tipo = tipoMedios(e);
  o.mesActual.audiencia = o.audiencia;
  o.mesActual.suscriptores = o.suscriptores;
  o.mesActual.jugadores = lanzados(o).reduce((s, x) => s + x.jugadores, 0);
  o.meses.push(o.mesActual);
  if (o.meses.length > 36) o.meses.shift();
  o.mesActual = mesVacio();
  if (tipo === 'noticias' && e.politicas.indexarPrecios && e.pais === 'AR') o.precioSuscripcion = redondear(o.precioSuscripcion * Math.pow(1 + ep.inflacionAnual, 1 / 12));
  const m = e.mercados[0];
  if (m) {
    const ult = o.meses[o.meses.length - 1];
    const ventasUSD = aUSD(p, e.pais, ult?.ventas ?? 0) * 12 + aUSD(p, e.pais, ult?.encargo ?? 0) * 12;
    m.participacion = limitar(ventasUSD / Math.max(1, D.mercadoUSD * (e.pais === 'US' ? 0.02 : 0.004)), 0, 1);
    for (const c of competidoresActivos(m)) c.ventasSemana = (D.mercadoUSD * 0.0002 * c.participacion) / 52;
    const calidad = tipo === 'noticias' ? o.credibilidad : o.prestigio;
    sucesos.push(...mesCompetidores(p, m, {
      precioRelativo: 1,
      calidad,
      participacion: m.participacion,
      participacionHaceUnAnio: m.participacion,
      ventasSemanaUSDReferencia: tipo === 'noticias' ? 3_000 : 10_000,
    }, az, D.nombresCompetidores, D.calidadCompetidores, 0, e.pais === 'US' ? 1_500_000 : 300_000));
  }
  return sucesos;
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  const proyecto = () => o.proyectos.find((x) => x.id === a.proyectoId);
  const tipo = tipoMedios(e);
  switch (a.tipo) {
    case 'nuevoJuego': {
      if (tipo !== 'videojuegos') return { ok: false, mensaje: 'Solo para estudios de videojuegos.' };
      const t = (RUBRO_VIDEOJUEGOS.tamanos ?? []).find((x) => x.id === a.tamano);
      const g = generosDe(e).find((x) => x.id === a.genero);
      const pl = (RUBRO_VIDEOJUEGOS.plataformas ?? []).find((x) => x.id === a.plataforma);
      if (!t || !g || !pl) return { ok: false, mensaje: 'Elegí tamaño, género y plataforma.' };
      const modelo = a.modelo === 'gratis' ? 'gratis' : 'pago';
      const editora = a.editora === true;
      const secuela = typeof a.secuelaDe === 'string' ? o.proyectos.find((x) => x.id === a.secuelaDe && x.estado === 'lanzado') : undefined;
      if (typeof a.secuelaDe === 'string' && !secuela) return { ok: false, mensaje: 'Solo se puede hacer la secuela de un juego que ya salió.' };
      if (o.proyectos.filter((x) => x.estado === 'desarrollo').length >= 4) return { ok: false, mensaje: 'Ya hay 4 juegos en desarrollo: el estudio no da para más.' };
      if (editora && o.experiencia === 0 && t.id !== 'chico' && t.id !== 'mini') return { ok: false, mensaje: 'Ninguna editora le financia un juego mediano o grande a un estudio que todavía no sacó nada.' };
      if (editora && o.prestigio < 30) return { ok: false, mensaje: 'Las editoras no confían en el estudio: el último juego salió muy mal.' };
      const x = nuevoJuego(p, e, o, az, t.id, g.id, pl.id, modelo, editora ? 'editora' : 'propia', secuela?.id ?? null);
      if (editora) {
        const ed = RUBRO_VIDEOJUEGOS.editora!;
        x.adelanto = redondear((x.presupuesto + costoEquipoJuego(p, e, x.trabajoPlaneado)) * ed.adelanto * (1 + bonusCargo(e, 'produccion') * 0.3));
        x.porRecuperar = x.adelanto;
        cobrarHitosEditora(p, e, x);
      }
      o.proyectos.push(x);
      return { ok: true, mensaje: `Empezó ${x.nombre}: unas ${formatoNumero(x.trabajoPlaneado, 0)} semanas-persona de trabajo y ${formatoMoneda(x.presupuesto, moneda)} de cosas de afuera${editora ? `; la editora adelanta ${formatoMoneda(x.adelanto, moneda)} en cuatro pagos` : ''}.` };
    }
    case 'pulir': {
      const x = proyecto();
      if (!x || x.estado !== 'desarrollo' || tipo !== 'videojuegos') return { ok: false, mensaje: 'Proyecto desconocido.' };
      const v = num('pulido');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      x.pulido = limitar(v, 0, 0.5);
      return { ok: true, mensaje: x.pulido > 0 ? `${x.nombre}: ${formatoPorcentaje(x.pulido, 0)} más de trabajo para pulirlo antes de salir.` : `${x.nombre} sale apenas esté terminado.` };
    }
    case 'lanzarYa': {
      const x = proyecto();
      if (!x || x.estado !== 'desarrollo' || tipo !== 'videojuegos') return { ok: false, mensaje: 'Proyecto desconocido.' };
      const progreso = x.trabajoHecho / Math.max(1, x.trabajoTotal);
      if (progreso < 0.75) return { ok: false, mensaje: `Está al ${formatoPorcentaje(progreso, 0)}: así no se puede lanzar (como mínimo, 75%).` };
      const penal = progreso >= 1 ? 0 : 45 * (1 - progreso);
      const s = lanzarJuego(p, e, o, x, az, penal);
      return { ok: true, mensaje: s[0]?.texto ?? 'Lanzado.' };
    }
    case 'cancelar': {
      const x = proyecto();
      if (!x || x.estado === 'lanzado' || x.estado === 'cancelado') return { ok: false, mensaje: 'Proyecto desconocido.' };
      if (x.estado === 'rodaje' || x.estado === 'post') return { ok: false, mensaje: 'Con el rodaje empezado ya no se puede cancelar: los contratos están firmados.' };
      x.estado = 'cancelado';
      if (x.gastado > 0) mover(e.libro, p.semana, `Proyecto cancelado: ${x.nombre} (se pierde lo invertido)`, 'otrosGastos', 'inventario', x.gastado);
      if (x.adelantoCobrado > 0) {
        const diferido = Math.min(x.adelantoCobrado, Math.max(0, -e.libro.saldos.ingresosDiferidos));
        // La editora se queda con lo hecho y no pide la plata de vuelta, pero pierde la confianza.
        if (diferido > 0) devengarDiferido(p, e, diferido, `Adelanto de la editora por ${x.nombre} (proyecto cancelado)`);
        o.prestigio = limitar(o.prestigio - 12, 0, 100);
      }
      o.ofertas = o.ofertas.filter((y) => y.proyectoId !== x.id);
      return { ok: true, mensaje: `Cancelaste ${x.nombre}: se pierden ${formatoMoneda(x.gastado, moneda)} invertidos${x.adelantoCobrado > 0 ? ' y las editoras van a desconfiar' : ''}.` };
    }
    case 'precioJuego': {
      const x = proyecto();
      if (!x || tipo !== 'videojuegos') return { ok: false, mensaje: 'Proyecto desconocido.' };
      const v = num('precio');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Precio inválido.' };
      x.precio = limitar(v, 0.4, 1.6);
      return { ok: true, mensaje: `${x.nombre}: ${formatoMoneda(precioJuego(p, e, x), moneda)} por copia.` };
    }
    case 'rebaja': {
      const x = proyecto();
      if (!x || x.estado !== 'lanzado' || tipo !== 'videojuegos') return { ok: false, mensaje: 'Proyecto desconocido.' };
      if (x.rebaja > 0) return { ok: false, mensaje: 'Ya está en rebaja.' };
      if (x.rebaja < 0) return { ok: false, mensaje: `Las tiendas no dejan repetir una rebaja tan seguido: faltan ${-x.rebaja} semanas.` };
      if (p.semana - x.semanaLanzamiento < 8) return { ok: false, mensaje: 'Recién salió: todavía se vende a precio lleno.' };
      x.rebaja = 2;
      // Después, 10 semanas sin poder volver a rebajarlo.
      return { ok: true, mensaje: `${x.nombre} en rebaja por dos semanas: a mitad de precio, se vende casi el triple.` };
    }
    case 'encargo': {
      if (tipo === 'noticias') return { ok: false, mensaje: 'Solo para estudios y productoras.' };
      const v = num('personas');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Cantidad inválida.' };
      o.encargo = Math.round(limitar(v, 0, 60));
      if (tipo === 'cine') return { ok: true, mensaje: o.encargo > 0 ? `${o.encargo} personas de producción hacen publicidades y videos para empresas.` : 'Dejaste las publicidades: producción, solo a tus proyectos.' };
      return { ok: true, mensaje: o.encargo > 0 ? `${o.encargo} personas del equipo trabajan por encargo para otros estudios.` : 'Dejaste los trabajos por encargo: todo el equipo, a los juegos propios.' };
    }
    case 'nuevaProduccion': {
      if (tipo !== 'cine') return { ok: false, mensaje: 'Solo para productoras.' };
      const f = (RUBRO_CINE.formatos ?? []).find((x) => x.id === a.formato);
      const g = generosDe(e).find((x) => x.id === a.genero);
      if (!f || !g) return { ok: false, mensaje: 'Elegí formato y género.' };
      if (proyectosActivos(o).length >= 6) return { ok: false, mensaje: 'Ya hay 6 proyectos en marcha: la productora no da para más.' };
      const x = nuevaProduccion(p, e, o, az, f.id, g.id, a.estreno === 'salas' ? 'salas' : 'plataforma');
      o.proyectos.push(x);
      return { ok: true, mensaje: `Empezó el desarrollo de ${x.nombre} (${f.nombre.toLowerCase()}): unas ${f.desarrollo} semanas de guion. Presupuesto estimado: ${formatoMoneda(x.presupuesto, moneda)}.` };
    }
    case 'aceptarEncargo': {
      const oferta = o.ofertas.find((y) => y.proyectoId === a.proyectoId);
      const x = proyecto();
      if (!oferta || !x || x.estado !== 'financiacion') return { ok: false, mensaje: 'Esa oferta ya no está.' };
      x.financiacion = 'encargo';
      x.adelanto = oferta.monto;
      x.parteSocio = 0;
      x.preventa = 0;
      x.plataforma = 'plataforma';
      o.ofertas = o.ofertas.filter((y) => y !== oferta);
      empezarRodaje(p, e, x);
      return { ok: true, mensaje: `Trato hecho con ${oferta.plataforma}: ${formatoMoneda(oferta.monto, moneda)} por producir ${x.nombre}. Empieza el rodaje.` };
    }
    case 'rechazarEncargo': {
      o.ofertas = o.ofertas.filter((y) => y.proyectoId !== a.proyectoId);
      return { ok: true, mensaje: 'Rechazaste la oferta: el proyecto sigue siendo tuyo.' };
    }
    case 'rodar': {
      const x = proyecto();
      if (!x || x.estado !== 'financiacion' || tipo !== 'cine') return { ok: false, mensaje: 'El proyecto no está listo para rodar.' };
      const preventa = limitar(Number.isFinite(num('preventa')) ? num('preventa') : 0, 0, preventaPosible(p, e, o, x));
      const socio = limitar(Number.isFinite(num('socio')) ? num('socio') : 0, 0, 0.8);
      const ceder = a.cederIncentivo === true;
      const estreno = a.estreno === 'salas' && formatoCine(x.formato).taquillaUSD > 0 ? 'salas' : a.estreno === 'plataforma' ? 'plataforma' : x.plataforma;
      const incentivo = ceder ? redondear(incentivoEsperado(e, x, socio) * 0.85) : 0;
      const propio = redondear(x.presupuesto * (1 - socio) * (1 - preventa * 0.9) - x.gastado - incentivo);
      if (e.libro.saldos.caja < propio * 0.3) return { ok: false, mensaje: `Te faltan fondos: tu parte del rodaje son ${formatoMoneda(propio, moneda)} y necesitás al menos el 30% en caja (${formatoMoneda(redondear(propio * 0.3), moneda)}). Probá con más preventas, socios, ceder el incentivo al banco o el encargo de una plataforma.` };
      x.preventa = preventa;
      x.parteSocio = socio;
      x.plataforma = estreno;
      x.financiacion = 'independiente';
      o.ofertas = o.ofertas.filter((y) => y.proyectoId !== x.id);
      empezarRodaje(p, e, x, ceder);
      return { ok: true, mensaje: `¡A rodar ${x.nombre}!${incentivo > 0 ? ` El banco adelanta el incentivo: ${formatoMoneda(incentivo, moneda)}.` : ''}${preventa > 0 ? ` Vendiste ${formatoPorcentaje(preventa, 0)} por adelantado.` : ''}${socio > 0 ? ` Un socio pone el ${formatoPorcentaje(socio, 0)} y se queda con esa parte.` : ''} Tu parte del costo: ${formatoMoneda(propio, moneda)}.` };
    }
    case 'festival': {
      const x = proyecto();
      if (!x || tipo !== 'cine' || x.festival !== 'no') return { ok: false, mensaje: 'Ese proyecto no puede ir a un festival.' };
      if (!(x.estado === 'post' || (x.estado === 'lanzado' && p.semana - x.semanaLanzamiento < 26))) return { ok: false, mensaje: 'Se manda a festivales cuando está en posproducción o recién estrenado.' };
      const costo = redondear(desdeUSD(p, e.pais, 9_000, 'medios'));
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Inscripción, copias y viaje: ${formatoMoneda(costo, moneda)}.` };
      gastar(p, e, 'marketing', costo, `Festival: ${x.nombre}`, { iva: true });
      x.festival = 'enviado';
      x.semanaFestival = p.semana + 8;
      return { ok: true, mensaje: `${x.nombre} va a un festival: en unas 8 semanas se sabe si gana algo.` };
    }
    case 'linea': {
      if (tipo !== 'noticias') return { ok: false, mensaje: 'Solo para medios de noticias.' };
      const l = (RUBRO_NOTICIAS.lineas ?? []).find((x) => x.id === a.linea);
      if (!l) return { ok: false, mensaje: 'Línea desconocida.' };
      o.linea = l.id;
      return { ok: true, mensaje: `Línea editorial: ${l.nombre.toLowerCase()}. La credibilidad se va a mover de a poco.` };
    }
    case 'muro': {
      if (tipo !== 'noticias') return { ok: false, mensaje: 'Solo para medios de noticias.' };
      const mu = (RUBRO_NOTICIAS.muros ?? []).find((x) => x.id === a.muro);
      if (!mu) return { ok: false, mensaje: 'Opción desconocida.' };
      o.muro = mu.id;
      return { ok: true, mensaje: `${mu.nombre}.` };
    }
    case 'precioSuscripcion': {
      if (tipo !== 'noticias') return { ok: false, mensaje: 'Solo para medios de noticias.' };
      const v = num('precio');
      if (!Number.isFinite(v) || v <= 0) return { ok: false, mensaje: 'Precio inválido.' };
      o.precioSuscripcion = redondear(v);
      return { ok: true, mensaje: `Suscripción: ${formatoMoneda(o.precioSuscripcion, moneda)} por mes.` };
    }
    case 'pautaOficial': {
      if (tipo !== 'noticias') return { ok: false, mensaje: 'Solo para medios de noticias.' };
      if (!RUBRO_NOTICIAS.pautaOficialUSD?.[e.pais]) return { ok: false, mensaje: 'Acá el Estado casi no pone publicidad en los medios.' };
      o.pautaOficial = a.activo === true;
      return { ok: true, mensaje: o.pautaOficial ? 'Aceptás la pauta oficial: entra plata todos los meses, pero tu credibilidad va a bajar de a poco.' : 'Dejaste la pauta oficial: menos plata fija y, con el tiempo, más credibilidad.' };
    }
    case 'evento': {
      if (tipo !== 'noticias') return { ok: false, mensaje: 'Solo para medios de noticias.' };
      if (o.evento > 0) return { ok: false, mensaje: 'Ya hay un evento en preparación.' };
      const costo = redondear(desdeUSD(p, e.pais, 12_000, 'medios'));
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Organizarlo cuesta ${formatoMoneda(costo, moneda)}.` };
      gastar(p, e, 'marketing', costo, 'Organización de un evento del diario (salón, oradores, transmisión)', { iva: true, plazoSemanas: 4 });
      o.evento = 8;
      return { ok: true, mensaje: `Evento en preparación: en 8 semanas. Cuesta ${formatoMoneda(costo, moneda)}; los auspicios dependen de tu audiencia y tu credibilidad.` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const tipo = tipoMedios(e);
  const ult = o.meses.slice(-3);
  const ventasMes = ult.reduce((s, m) => s + m.ventas + m.encargo, 0) / Math.max(1, ult.length);
  if (tipo === 'noticias') {
    const r = publicidadMes(p, e, o, o.audiencia * paginasPorLector(o));
    const obj = audienciaObjetivo(p, e, o);
    const cal = calidadNotas(e, o);
    const pub = ult.reduce((s, m) => s + m.publicidad, 0) / Math.max(1, ult.length);
    const sus = ult.reduce((s, m) => s + m.suscripciones, 0) / Math.max(1, ult.length);
    return [
      metrica('audiencia', 'Lectores por mes', o.audiencia, 'numero', [`Se mueve despacio hacia ${formatoNumero(obj.valor, 0)}:`, ...obj.pasos]),
      metrica('credibilidad', 'Credibilidad', o.credibilidad, 'numero', ['Lo que confían en vos los lectores: sigue a la calidad de lo que publicás, sube despacio y baja rápido.', ...cal.pasos], { tono: o.credibilidad > 65 ? 'bien' : o.credibilidad < 40 ? 'alerta' : 'neutro', termino: 'credibilidad' }),
      metrica('notas', 'Notas por semana', o.notasSemana, 'numero', [`${formatoNumero(personas(area(e, 'periodistas')))} periodistas × ${RUBRO_NOTICIAS.notasPorPeriodista ?? 12} notas × línea ${formatoNumero(lineaEditorial(o.linea).notas, 2)}`, o.huelga > 0 ? 'Hay paro en la redacción: sale menos de la mitad.' : 'Más notas traen más visitas desde buscadores y redes.']),
      metrica('rpm', 'Publicidad cada mil páginas', r.rpm, 'dinero', r.pasos.concat([`Publicidad cobrada por mes (promedio de 3): ${formatoMoneda(pub, moneda)}`]), { moneda, termino: 'cpm' }),
      metrica('suscriptores', 'Suscriptores', o.suscriptores, 'numero', [`Altas la última semana: ${o.semana.altas}, bajas: ${o.semana.bajas}`, `${muroDePago(o.muro).nombre}; precio ${formatoMoneda(o.precioSuscripcion, moneda)} (el de referencia: ${formatoMoneda(precioSuscripcionReferencia(p, e), moneda)})`, `Suscripciones del mes (promedio de 3): ${formatoMoneda(sus, moneda)}`]),
      metrica('boletin', 'Anotados a los boletines', o.boletin, 'numero', ['Lectores que reciben el diario por correo: vuelven todos los días y no dependen de las redes.', 'Los suma el equipo de audiencia.']),
      metrica('ventasMes', 'Ingresos por mes', ventasMes, 'dinero', ['Publicidad, suscripciones y eventos (promedio de los últimos 3 meses).'], { moneda }),
    ];
  }
  const lz = lanzados(o);
  const activos = proyectosActivos(o);
  const catalogo = lz.reduce((s, x) => s + x.ingresosTotales, 0);
  if (tipo === 'videojuegos') {
    const unidades = ult.reduce((s, m) => s + m.unidades, 0) / Math.max(1, ult.length);
    const jugadores = lz.reduce((s, x) => s + x.jugadores, 0);
    const res: Metrica[] = [
      metrica('enDesarrollo', 'Juegos en desarrollo', activos.length, 'numero', activos.map((x) => `${x.nombre}: ${formatoPorcentaje(x.trabajoHecho / Math.max(1, x.trabajoTotal), 0)} hecho, calidad estimada ${formatoNumero(x.estimada, 0)} ± ${formatoNumero(x.margen, 0)}${x.trabajoTotal > x.trabajoPlaneado * 1.05 ? ` (se alargó ${formatoPorcentaje(x.trabajoTotal / x.trabajoPlaneado - 1, 0)})` : ''}`).concat(['La calidad real recién se sabe al salir; la estimación se afina a medida que avanza.'])),
      metrica('ventasMes', 'Ventas por mes', ventasMes, 'dinero', [`Promedio de los últimos 3 meses (lo que te queda después de la tienda${lz.some((x) => x.financiacion === 'editora') ? ' y la editora' : ''})`, unidades > 0 ? `${formatoNumero(unidades, 0)} copias por mes` : '', o.encargo > 0 ? `Incluye el trabajo por encargo (${o.encargo} personas)` : ''].filter(Boolean), { moneda }),
      metrica('catalogo', 'Juegos publicados', lz.length, 'numero', lz.slice(-8).map((x) => `${x.nombre}: ${formatoNumero(x.critica, 0)} de crítica, ${formatoNumero(x.ventasTotales, 0)} ${x.modelo === 'gratis' ? 'jugadores en total' : 'copias'}, te dejó ${formatoMoneda(x.ingresosTotales, moneda)}`).concat([`En total: ${formatoMoneda(catalogo, moneda)}`])),
      metrica('prestigio', 'Prestigio del estudio', o.prestigio, 'numero', ['Lo que la industria y los jugadores piensan del estudio: sigue a las críticas de tus juegos.', 'Con prestigio, las editoras te financian y los nuevos juegos se esperan más.'], { tono: o.prestigio > 65 ? 'bien' : o.prestigio < 35 ? 'alerta' : 'neutro' }),
    ];
    if (jugadores > 0) res.push(metrica('jugadores', 'Jugadores activos', jugadores, 'numero', ['Gente que juega tus juegos gratis cada semana: cada uno deja unos centavos en compras.', 'Se van si no hay comunidad que los atienda o si el juego es flojo.']));
    return res;
  }
  const res: Metrica[] = [
    metrica('enMarcha', 'Proyectos en marcha', activos.length, 'numero', activos.map((x) => `${x.nombre} (${formatoCine(x.formato).nombre.toLowerCase()}): ${({ desarrollo: 'guion', financiacion: 'buscando la plata', rodaje: 'rodando', post: 'posproducción' } as Record<string, string>)[x.estado] ?? x.estado}, calidad estimada ${formatoNumero(x.estimada, 0)} ± ${formatoNumero(x.margen, 0)}`)),
    metrica('ventasMes', 'Ingresos por mes', ventasMes, 'dinero', ['Promedio de los últimos 3 meses: taquilla, derechos, encargos y catálogo. En el cine llegan a los saltos.'], { moneda }),
    metrica('catalogo', 'Catálogo', lz.filter((x) => x.financiacion !== 'encargo').length, 'numero', lz.slice(-8).map((x) => `${x.nombre}: crítica ${formatoNumero(x.critica, 0)}${x.financiacion === 'encargo' ? ' (por encargo: los derechos son de la plataforma)' : ''}, te dejó ${formatoMoneda(x.ingresosTotales, moneda)}`).concat(['Las películas y series con derechos propios se vuelven a vender cuando vencen las licencias.'])),
    metrica('prestigio', 'Prestigio de la productora', o.prestigio, 'numero', ['Sigue a las críticas y a los premios en festivales.', 'Con prestigio llegan más ofertas de plataformas y se vende más por adelantado.'], { tono: o.prestigio > 65 ? 'bien' : o.prestigio < 35 ? 'alerta' : 'neutro' }),
  ];
  const incentivos = o.proyectos.reduce((s, x) => s + x.incentivo, 0);
  if (incentivos > 0) res.push(metrica('incentivos', 'Incentivos por cobrar', incentivos, 'dinero', ['Lo que el Estado te devuelve por haber filmado en el país: tarda meses en llegar.'], { moneda }));
  return res;
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const tipo = tipoMedios(e);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const ventas = ult.length > 0 ? redondear((er.ventas * 12) / ult.length) : 0;
  const ebitda = ult.length > 0 ? redondear((er.ebitda * 12) / ult.length) : 0;
  const ar = e.pais === 'AR' ? 0.75 : 1;
  const humor = p.mundo.paises[e.pais].humorInversor;
  const pasos: string[] = [];
  const pisoActivos = Math.max(0, redondear(e.libro.saldos.caja + e.libro.saldos.deudaBancaria + e.libro.saldos.ingresosDiferidos + valorLibrosBienes(e) * 0.3 + e.libro.saldos.inventario * 0.3));
  let mult: number;
  let extra = 0;
  if (tipo === 'noticias') {
    const ult3 = o.meses.slice(-12);
    const total = ult3.reduce((s, m) => s + m.publicidad + m.suscripciones, 0);
    const recurrente = total > 0 ? ult3.reduce((s, m) => s + m.suscripciones, 0) / total : 0;
    mult = 1 + recurrente * 2 + limitar((o.credibilidad - 50) / 100, -0.3, 0.4);
    pasos.push(`Medio de noticias: entre 1 y 3 veces lo que vende por año. Suscripciones ${formatoPorcentaje(recurrente, 0)} de los ingresos, credibilidad ${formatoNumero(o.credibilidad, 0)} → ${formatoNumero(mult, 1)} veces`);
  } else if (tipo === 'videojuegos') {
    const lz = lanzados(o);
    const exitos = lz.filter((x) => x.critica >= 75).length;
    mult = limitar(2 + Math.min(2, exitos * 0.7) + (o.prestigio - 50) / 50, 1.5, 6);
    pasos.push(`Estudio de videojuegos: entre 2 y 6 veces lo que vende por año. ${exitos} juego(s) muy bien criticado(s) (franquicias para secuelas), prestigio ${formatoNumero(o.prestigio, 0)} → ${formatoNumero(mult, 1)} veces`);
    // Lo que vale lo que está en desarrollo: lo invertido, si se espera que salga bien.
    const enCurso = proyectosActivos(o).reduce((s, x) => s + x.gastado * limitar(Math.exp((x.estimada - 60) / 20), 0.3, 2), 0);
    if (enCurso > 0) {
      extra += redondear(enCurso * 0.5);
      pasos.push(`Juegos en desarrollo (lo invertido, según cómo vienen): ${formatoMoneda(redondear(enCurso * 0.5), moneda)}`);
    }
  } else {
    mult = limitar(1 + (o.prestigio - 40) / 60, 0.8, 2);
    pasos.push(`Productora: entre 1 y 2 veces lo que vende por año (prestigio ${formatoNumero(o.prestigio, 0)}) → ${formatoNumero(mult, 1)} veces`);
    const catalogo = lanzados(o).filter((x) => x.financiacion !== 'encargo').reduce((s, x) => s + x.presupuesto * (1 - x.parteSocio) * 0.25 * Math.exp((x.calidad - 60) / 20) * Math.pow(0.9, (p.semana - x.semanaLanzamiento) / 52), 0);
    if (catalogo > 0) {
      extra += redondear(catalogo);
      pasos.push(`Catálogo con derechos propios (lo que se puede volver a vender): ${formatoMoneda(redondear(catalogo), moneda)}`);
    }
  }
  if (ebitda < 0) {
    mult *= 0.7;
    pasos.push('Pierde plata: × 0,7');
  }
  mult *= humor * ar;
  pasos.push(`× humor de los inversores${ar < 1 ? ' y riesgo país' : ''} → ${formatoNumero(mult, 1)}`);
  pasos.push(`Ventas anualizadas: ${formatoMoneda(ventas, moneda)}`);
  const porVentas = redondear(Math.max(0, ventas) * mult) + extra;
  pasos.push(`Piso: caja, menos deudas y adelantos cobrados, más equipos y producción en curso a ~30%: ${formatoMoneda(pisoActivos, moneda)}`);
  const valor = Math.max(porVentas, pisoActivos);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const tipo = tipoMedios(e);
  const f = fechaDe(p);
  if (tipo === 'noticias') {
    const gente = personas(area(e, 'periodistas'));
    const etapa = o.audiencia < 50_000 ? 0 : o.audiencia < 300_000 ? 1 : o.audiencia < 1_500_000 ? 2 : o.audiencia < 5_000_000 ? 3 : 4;
    return {
      familia: 'medios',
      etapa,
      lugar: ['Una redacción en un departamento', 'Una redacción chica', 'Un diario digital con audiencia propia', 'Una redacción grande', 'Un grupo de medios'][etapa],
      personas: [
        { rol: 'periodistas', cantidad: gente, ocupacion: 1 },
        { rol: 'audiencia', cantidad: personas(area(e, 'audiencia')), ocupacion: 0.8 },
        { rol: 'comercial', cantidad: personas(area(e, 'comercial')), ocupacion: 0.7 },
      ],
      vehiculos: 0,
      vehiculosAfuera: 0,
      actividad: limitar(o.notasSemana / 150, 0.1, 1.2),
      luces: true,
      temporada: 'normal',
      alerta: o.huelga > 0 ? 'paro' : o.algoritmo < 0.8 ? 'crisis' : null,
      tablero: [
        { etiqueta: 'Lectores/mes', valor: formatoNumero(o.audiencia, 0) },
        { etiqueta: 'Credibilidad', valor: formatoNumero(o.credibilidad, 0) },
      ],
      extras: { medios: 2, notas: o.notasSemana, audiencia: o.audiencia, suscriptores: o.suscriptores, evento: o.evento > 0 ? 1 : 0 },
    };
  }
  if (tipo === 'cine') {
    const rodando = o.proyectos.filter((x) => x.estado === 'rodaje').length;
    const post = o.proyectos.filter((x) => x.estado === 'post').length;
    const lz = lanzados(o).length;
    const etapa = lz === 0 && rodando === 0 ? 0 : lz <= 1 ? 1 : lz <= 4 ? 2 : lz <= 10 ? 3 : 4;
    return {
      familia: 'medios',
      etapa,
      lugar: rodando > 0 ? 'Set de filmación' : ['Una oficina con guiones', 'Una productora chica', 'Una productora con varios proyectos', 'Una productora reconocida', 'Un estudio con catálogo'][etapa],
      personas: [
        { rol: 'desarrollo', cantidad: personas(area(e, 'desarrollo')), ocupacion: 0.8 },
        { rol: 'produccion', cantidad: personas(area(e, 'produccion')), ocupacion: rodando + post > 0 || o.encargo > 0 ? 1 : 0.3 },
        { rol: 'ventas', cantidad: personas(area(e, 'ventas')), ocupacion: 0.7 },
      ],
      vehiculos: rodando > 0 ? 2 : 0,
      vehiculosAfuera: 0,
      actividad: rodando > 0 ? 1 : post > 0 ? 0.6 : 0.3,
      luces: true,
      temporada: 'normal',
      alerta: o.huelga > 0 ? 'paro' : null,
      tablero: [
        { etiqueta: 'En marcha', valor: formatoNumero(proyectosActivos(o).length) },
        { etiqueta: 'Prestigio', valor: formatoNumero(o.prestigio, 0) },
      ],
      extras: { medios: 1, rodando, post, catalogo: lz, claqueta: f.semanaDelMes % 2 },
    };
  }
  const dev = personas(area(e, 'desarrollo'));
  const lz = lanzados(o).length;
  const etapa = dev <= 2 ? 0 : dev <= 6 ? 1 : dev <= 15 ? 2 : dev <= 40 ? 3 : 4;
  const enDev = o.proyectos.filter((x) => x.estado === 'desarrollo').length;
  return {
    familia: 'medios',
    etapa,
    lugar: ['Un cuarto con computadoras', 'Un estudio chico', 'Un estudio con varios equipos', 'Un estudio grande', 'Un estudio con editora propia'][etapa],
    personas: [
      { rol: 'desarrollo', cantidad: dev, ocupacion: enDev > 0 || o.encargo > 0 ? 1 : 0.3 },
      { rol: 'comunidad', cantidad: personas(area(e, 'comunidad')), ocupacion: 0.8 },
    ],
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: enDev > 0 ? 1 : 0.4,
    luces: true,
    temporada: f.mes >= 10 ? 'alta' : 'normal',
    alerta: o.golpe.factor < 0.8 ? 'crisis' : null,
    tablero: [
      { etiqueta: 'En desarrollo', valor: formatoNumero(enDev) },
      { etiqueta: 'Publicados', valor: formatoNumero(lz) },
    ],
    extras: { medios: 0, enDesarrollo: enDev, publicados: lz, jugadores: lanzados(o).reduce((s, x) => s + x.jugadores, 0) },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  const base = { ventasUSD: aUSD(p, e.pais, m.ventas + m.encargo), participacion: e.mercados[0]?.participacion ?? 0 };
  const tipo = tipoMedios(e);
  if (tipo === 'noticias') return { ...base, audiencia: o.audiencia, credibilidad: o.credibilidad, suscriptores: o.suscriptores, paginas: m.paginas };
  return { ...base, unidades: m.unidades, jugadores: m.jugadores, prestigio: o.prestigio, proyectos: proyectosActivos(o).length, publicados: lanzados(o).length };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const tipo = tipoMedios(e);
  const r = (id: string, n: number) => (n > 0 ? n / Math.max(0.5, capacidadArea(p, e, id).valor) : 0.2);
  if (tipo === 'noticias') return { periodistas: 0.9, audiencia: 0.8, comercial: 0.8, administracion: 0.8 };
  if (tipo === 'cine') {
    const enMarcha = o.proyectos.filter((x) => x.estado === 'rodaje' || x.estado === 'post').length;
    const enDes = o.proyectos.filter((x) => x.estado === 'desarrollo').length;
    return { desarrollo: enDes > 0 ? 1 : 0.2, produccion: r('produccion', enMarcha + o.encargo), ventas: 0.7, administracion: 0.8 };
  }
  const enDev = o.proyectos.filter((x) => x.estado === 'desarrollo').length;
  const recientes = lanzados(o).filter((x) => p.semana - x.semanaLanzamiento < 26).length + lanzados(o).reduce((s, x) => s + x.jugadores, 0) / 150_000;
  return { desarrollo: enDev > 0 || o.encargo > 0 ? 1 : 0.3, comunidad: r('comunidad', recientes), administracion: 0.8 };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const tipo = tipoMedios(e);
  const lz = lanzados(o);
  const ultimo = lz[lz.length - 1];
  return {
    videojuegos: tipo === 'videojuegos' ? 1 : 0,
    cine: tipo === 'cine' ? 1 : 0,
    noticias: tipo === 'noticias' ? 1 : 0,
    enDesarrollo: o.proyectos.filter((x) => x.estado === 'desarrollo').length,
    rodando: o.proyectos.filter((x) => x.estado === 'rodaje').length,
    enMarcha: proyectosActivos(o).length,
    publicados: lz.length,
    recienLanzado: ultimo && p.semana - ultimo.semanaLanzamiento < 4 ? 1 : 0,
    criticaUltimo: ultimo?.critica ?? 0,
    jugadoresGratis: lz.reduce((s, x) => s + x.jugadores, 0),
    exito: lz.some((x) => x.critica >= 75) ? 1 : 0,
    prestigio: o.prestigio,
    audiencia: o.audiencia,
    credibilidad: o.credibilidad,
    credibilidadFrac: o.credibilidad / 100,
    sensacionalista: o.linea === 'sensacionalista' ? 1 : 0,
    seria: o.linea === 'seria' ? 1 : 0,
    riesgoJuicio: tipo === 'noticias' ? lineaEditorial(o.linea).riesgoJuicio * (1 - bonusCargo(e, 'editorial') * 2) * (o.notasSemana / 100) : 0,
    huelgaEnCurso: o.huelga > 0 ? 1 : 0,
    esArgentina: e.pais === 'AR' ? 1 : 0,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  switch (efecto) {
    case 'golpeMedios': {
      const semanas = valor > 1 ? 10 : valor < 0.7 ? 26 : 16;
      o.golpe = { factor: valor, semanas, motivo: valor > 1 ? 'Empujón de la demanda' : 'Menos demanda' };
      return null;
    }
    case 'atraso': {
      const x = o.proyectos.find((y) => y.estado === 'desarrollo' || y.estado === 'rodaje');
      if (!x) return null;
      if (x.estado === 'rodaje') {
        const f = formatoCine(x.formato);
        x.semanasFase += Math.round(valor * f.semanasRodaje);
        x.presupuesto = redondear(x.presupuesto * (1 + valor * 0.7));
        return `${x.nombre}: el rodaje se alarga y el presupuesto sube a ${formatoMoneda(x.presupuesto, moneda)}.`;
      }
      x.trabajoTotal += x.trabajoPlaneado * valor;
      x.presupuesto = redondear(x.presupuesto * (1 + valor * 0.5));
      return `${x.nombre}: hay que rehacer una parte (${formatoPorcentaje(valor, 0)} más de trabajo).`;
    }
    case 'calidadProyecto': {
      const x = o.proyectos.find((y) => y.estado === 'desarrollo' || y.estado === 'rodaje' || y.estado === 'post');
      if (!x) return null;
      x.calidad = limitar(x.calidad + valor, 5, 99);
      x.estimada = limitar(x.estimada + valor, 5, 99);
      return `${x.nombre}: ${valor > 0 ? 'mejora' : 'empeora'} lo que se espera de él.`;
    }
    case 'viral': {
      const lz = lanzados(o);
      const x = lz.sort((a, b) => b.semanaLanzamiento - a.semanaLanzamiento)[0];
      if (!x) {
        actualizarConocimiento(e, valor * 0.05, 0);
        return null;
      }
      x.pico *= 1 + valor;
      actualizarConocimiento(e, valor * 0.03, 0);
      return `El que se hizo conocido es ${x.nombre}.`;
    }
    case 'prestigio':
      o.prestigio = limitar(o.prestigio + valor, 0, 100);
      return null;
    case 'credibilidad':
      o.credibilidad = limitar(o.credibilidad + valor, 0, 100);
      return null;
    case 'algoritmo':
      o.algoritmo = limitar(o.algoritmo * valor, 0.2, 1.3);
      return `Desde las redes y los buscadores te llega ${formatoPorcentaje(o.algoritmo, 0)} de lo de antes (los boletines por correo amortiguan el golpe).`;
    case 'huelga':
      o.huelga = Math.max(o.huelga, Math.round(valor));
      return `Por ${Math.round(valor)} semanas no se escribe ni se rueda.`;
    case 'audiencia':
      o.audiencia = Math.max(0, o.audiencia * (1 + valor));
      return null;
    case 'pautaOficial': {
      // El gobierno pone publicidad: plata, pero los lectores lo notan.
      const monto = redondear(desdeUSD(p, e.pais, valor, 'medios') * limitar(o.audiencia / 300_000, 0.2, 4));
      vender(p, e, monto, 'Publicidad oficial', { plazoSemanas: 12, origen: 'publicidad' });
      o.credibilidad = limitar(o.credibilidad - 4, 0, 100);
      return `Entran ${formatoMoneda(monto, moneda)} en publicidad oficial (se cobran en unos tres meses).`;
    }
    case 'licencia': {
      // Alguien quiere hacer una película, una serie o un juego con tu historia.
      const x = lanzados(o).sort((a, b) => b.critica - a.critica)[0];
      if (!x) return null;
      const monto = redondear(Math.max(x.ingresosTotales * valor, desdeUSD(p, e.pais, 20_000, 'medios')));
      vender(p, e, monto, `Licencia de ${x.nombre} para una adaptación`, { exportacion: e.pais === 'AR', plazoSemanas: 6, origen: 'licencias' });
      o.prestigio = limitar(o.prestigio + 3, 0, 100);
      return `Por los derechos de ${x.nombre} cobrás ${formatoMoneda(monto, moneda)}.`;
    }
    case 'juicio': {
      const monto = redondear(desdeUSD(p, e.pais, valor, 'medios') * (1 + o.audiencia / 2_000_000));
      gastar(p, e, 'otrosGastos', monto, 'Juicio por difamación (indemnización y abogados)', { plazoSemanas: 8 });
      o.credibilidad = limitar(o.credibilidad - 6, 0, 100);
      return `Hay que pagar ${formatoMoneda(monto, moneda)} entre la indemnización y los abogados.`;
    }
  }
  void az;
  return null;
}

function costoCierre(p: EstadoPartida, e: Empresa): number {
  let total = 0;
  for (const a of e.equipo.areas) for (const c of a.personas) total += c.cantidad * indemnizacion(e, sueldoArea(p, e, a), c.semanasExperiencia);
  for (const x of e.equipo.ejecutivos) total += indemnizacion(e, x.sueldo, p.semana - x.semanaIngreso);
  // Adelantos cobrados (editoras, preventas, plataformas) que habría que devolver en parte.
  return redondear(total + Math.max(0, -e.libro.saldos.ingresosDiferidos) * 0.5);
}

function cambiarMoneda(e: Empresa, r: (x: number) => number): void {
  const o = op(e);
  for (const x of o.proyectos) {
    x.presupuesto = r(x.presupuesto);
    x.gastado = r(x.gastado);
    x.adelanto = r(x.adelanto);
    x.adelantoCobrado = r(x.adelantoCobrado);
    x.porRecuperar = r(x.porRecuperar);
    x.incentivo = r(x.incentivo);
    x.ingresosTotales = r(x.ingresosTotales);
    if (e.rubro === 'cine' && x.plataforma === 'salas') x.pico = r(x.pico);
  }
  for (const oferta of o.ofertas) oferta.monto = r(oferta.monto);
  o.precioSuscripcion = r(o.precioSuscripcion);
  for (const k of ['ventas', 'publicidad', 'suscripciones'] as const) o.semana[k] = r(o.semana[k]);
  for (const m of [...o.meses, o.mesActual]) for (const k of ['ventas', 'publicidad', 'suscripciones', 'encargo'] as const) m[k] = r(m[k]);
}

function publicidadArranque(p: EstadoPartida, e: Empresa): { presupuestos: Record<string, Centavos>; texto: string } {
  const tipo = tipoMedios(e);
  if (tipo === 'videojuegos') return { presupuestos: {}, texto: 'sin publicidad hasta que el juego esté por salir' };
  if (tipo === 'cine') return { presupuestos: {}, texto: 'sin publicidad hasta el estreno' };
  return { presupuestos: { redes: redondear(desdeUSD(p, e.pais, 1_000, 'medios')) }, texto: 'notas promocionadas en redes' };
}

export const FAMILIA_MEDIOS: ModuloFamilia = {
  id: 'medios',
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
  semanasPrevision: (e) => (e.rubro === 'noticias' ? 30 : 52),
};
