// Familia 4 · Comercio físico — rubros de época: videoclub (C3) y casa de fotos (C4).
// Un local de barrio con su zona de hogares, competidores alrededor y un mercado que un día empieza a
// desaparecer: el streaming se lleva los alquileres y la cámara digital, los rollos.
// Videoclub: estrenos que todos quieren el mismo fin de semana (copias caras, cola de reservas),
// catálogo, recargos por devolución tardía y club de socios.
// Casa de fotos: rollos que se revelan con una máquina cara, "en 1 hora", rollos, fotos carnet y,
// cuando llega lo digital, la impresión digital.

import { PAISES } from '../../datos/paises';
import { RUBRO_FOTOS } from '../../datos/rubros/fotos';
import { RUBRO_VIDEOCLUB } from '../../datos/rubros/videoclub';
import type { DatosRubroBarrio, DatosUbicacionComercio } from '../../datos/tipos';
import { estadoResultados, mover, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, ciudad, desdeUSD, fechaDe, importadoUSD, limitar, monedaDe, nuevoId } from '../contexto';
import { entre, normal, poisson, sucede, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA, SEMANAS_POR_ANIO } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { aniosDesdeReemplazo, anioActual, interpolar, mercadoEpocaPais } from '../mundo/tecnologias';
import { area, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBienEnCuotas, gastar, valorLibrosBienes, vender } from '../empresa/finanzas';
import type { Empresa, EstadoFotos, EstadoPartida, EstadoVideoclub, LocalBarrio, LoteEstreno, Mercado, MesBarrio, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const V = RUBRO_VIDEOCLUB;
const F = RUBRO_FOTOS;
const ANTICIPO_OBRA = 0.4;
const CUOTAS_OBRA = 6;
/** Habitantes por local: más locales tuyos en la misma ciudad se reparten los clientes. */
export const HABITANTES_POR_LOCAL_BARRIO = 250_000;

type Operacion = EstadoVideoclub | EstadoFotos;

function op(e: Empresa): Operacion {
  if (e.operacion.tipo !== 'videoclub' && e.operacion.tipo !== 'fotos') throw new Error('La empresa no es un videoclub ni una casa de fotos');
  return e.operacion;
}

export function opVideoclub(e: Empresa): EstadoVideoclub {
  if (e.operacion.tipo !== 'videoclub') throw new Error('La empresa no es un videoclub');
  return e.operacion;
}

export function opFotos(e: Empresa): EstadoFotos {
  if (e.operacion.tipo !== 'fotos') throw new Error('La empresa no es una casa de fotos');
  return e.operacion;
}

function datos(e: Empresa): DatosRubroBarrio {
  return e.rubro === 'videoclub' ? V : F;
}

export function ubicacionBarrio(e: Empresa, id: string): DatosUbicacionComercio {
  const d = datos(e);
  return d.ubicaciones.find((u) => u.id === id) ?? d.ubicaciones[0];
}

function mercadoDe(e: Empresa, l: LocalBarrio): Mercado {
  const m = e.mercados.find((x) => x.id === l.mercadoId);
  if (!m) throw new Error('Mercado del local no encontrado');
  return m;
}

function mesVacio(): MesBarrio {
  return { ventas: 0, costo: 0, personal: 0, unidades: 0, clientes: 0, perdidos: 0, extra1: 0, extra2: 0 };
}

function semanaLocalVacia(): LocalBarrio['semana'] {
  return { clientes: 0, perdidos: 0, lleno: 0, ventas: 0, costo: 0, unidades: 0 };
}

export function abiertosBarrio(o: Operacion): LocalBarrio[] {
  return o.locales.filter((l) => l.estado === 'abierto');
}

// ---------------- Época ----------------

/** El mercado del rubro hoy en el país, respecto de su mejor momento. */
export function mercadoHoy(p: EstadoPartida, e: Empresa): number {
  return mercadoEpocaPais(p, e.rubro, e.pais);
}

/** Lo que va a quedar del mercado en unos años (para valuar y para el aviso). */
export function mercadoEn(p: EstadoPartida, e: Empresa, anios: number): number {
  const desde = aniosDesdeReemplazo(p, e.rubro, e.pais);
  if (desde === null) return 1;
  const sim = { ...p, semana: p.semana + anios * 52 } as EstadoPartida;
  return mercadoEpocaPais(sim, e.rubro, e.pais);
}

/** Si los videoclubes trabajan con DVD (copias mucho más baratas) en el país. */
export function eraDVD(p: EstadoPartida, e: Empresa): boolean {
  return anioActual(p) >= V.anioDVD + (e.pais === 'AR' ? 3 : 0);
}

/** Copias digitales que se imprimen por hogar y semana (desde que llegó la cámara digital). */
function copiasDigitalesHogar(p: EstadoPartida, e: Empresa): number {
  const desde = aniosDesdeReemplazo(p, 'fotos', e.pais) ?? 0;
  if (desde < 0) return 0;
  return F.digital.copiasHogarSemana * interpolar(F.digital.curva, desde);
}

// ---------------- Precios y costos ----------------

export function precioRefVideoclub(p: EstadoPartida, e: Empresa, tipo: 'estreno' | 'catalogo'): Centavos {
  return redondear(desdeUSD(p, e.pais, (tipo === 'estreno' ? V.precioEstrenoUSD : V.precioCatalogoUSD) * V.ajusteSegmento[e.segmento].precio, 'medios'));
}

export function costoCopia(p: EstadoPartida, e: Empresa): Centavos {
  const usd = (eraDVD(p, e) ? V.copiaUSD.dvd : V.copiaUSD.casete) * (1 - bonusCargo(e, 'finanzas') * 0.03);
  return redondear(desdeUSD(p, e.pais, usd, 'medios'));
}

export function precioRefFotos(p: EstadoPartida, e: Empresa, k: keyof EstadoFotos['precios']): Centavos {
  const aj = F.ajusteSegmento[e.segmento].precio;
  const usd = k === 'revelado' ? F.precioReveladoUSD * aj : k === 'copia' ? F.precioCopiaUSD * aj : k === 'rollo' ? F.rollos.precioUSD : k === 'carnet' ? F.carnet.precioUSD * aj : F.digital.precioCopiaUSD * aj;
  return redondear(k === 'rollo' ? importadoUSD(p, e.pais, usd / PAISES[e.pais].recargoImportados) * 1.25 : desdeUSD(p, e.pais, usd, 'servicios'));
}

/** Químicos y papel de un rollo revelado (importados: siguen al dólar). */
function insumosRollo(p: EstadoPartida, e: Empresa): Centavos {
  return redondear(importadoUSD(p, e.pais, F.insumosRolloUSD * (1 - bonusCargo(e, 'finanzas') * 0.03)));
}

function costoRollo(p: EstadoPartida, e: Empresa): Centavos {
  return redondear(importadoUSD(p, e.pais, F.rollos.costoUSD / PAISES[e.pais].recargoImportados));
}

export function costoObraBarrio(p: EstadoPartida, e: Empresa): Centavos {
  const d = datos(e);
  return redondear(desdeUSD(p, e.pais, d.obraUSD * d.ajusteSegmento[e.segmento].obra, 'obras'));
}

export function costoMinilab(p: EstadoPartida, e: Empresa): Centavos {
  return redondear(importadoUSD(p, e.pais, F.minilab.costoUSD));
}

export function costoDigital(p: EstadoPartida, e: Empresa): Centavos {
  return redondear(importadoUSD(p, e.pais, F.digital.costoUSD));
}

export function alquilerBarrio(p: EstadoPartida, e: Empresa, ciudadId: string, ub: DatosUbicacionComercio): Centavos {
  return redondear(desdeUSD(p, e.pais, datos(e).alquilerUSD * ub.alquiler * ciudad(e.pais, ciudadId).alquilerRelativo, 'alquileres'));
}

function tamCiudad(e: Empresa, ciudadId: string): number {
  return limitar(Math.pow(ciudad(e.pais, ciudadId).poblacion / 2_000_000, 0.25), 0.75, 1.5);
}

function reparto(e: Empresa, o: Operacion, l: LocalBarrio): number {
  const plazas = ciudad(e.pais, l.ciudadId).poblacion / HABITANTES_POR_LOCAL_BARRIO;
  const n = o.locales.filter((x) => x.estado === 'abierto' && x.ciudadId === l.ciudadId).length;
  return n <= plazas ? 1 : plazas / n;
}

/** Hogares de la zona del local que usan el servicio (cambia con la época y la economía). */
function hogaresZona(p: EstadoPartida, e: Empresa, o: Operacion, l: LocalBarrio): number {
  const d = datos(e);
  const ub = ubicacionBarrio(e, l.ubicacion);
  const ep = p.mundo.paises[e.pais];
  return d.hogaresZona * ub.trafico * tamCiudad(e, l.ciudadId) * efectoEconomia(ep, d.sensibilidad.economia) * reparto(e, o, l) * (l.obrasEnLaCalle > 0 ? 0.75 : 1) * (l.clausura > 0 ? 0 : 1);
}

function horasSemana(e: Empresa, l: LocalBarrio): number {
  const ub = ubicacionBarrio(e, l.ubicacion);
  return (ub.horas ?? datos(e).horasAbierto) * (e.rubro === 'videoclub' ? 7 : 6.5);
}

/** Estacionalidad: el videoclub trabaja más en invierno; la casa de fotos, después de las vacaciones y las fiestas. */
function estacionalidad(e: Empresa, sda: number): number {
  const sur = PAISES[e.pais].hemisferio === 'sur';
  if (e.rubro === 'videoclub') {
    const invierno = sur ? sda >= 22 && sda <= 35 : sda >= 48 || sda <= 8;
    const verano = sur ? sda <= 8 || sda >= 49 : sda >= 24 && sda <= 34;
    return (invierno ? 1.15 : verano ? 0.88 : 1) * (sda >= 50 ? 1.1 : 1);
  }
  const vacaciones = sur ? sda >= 4 && sda <= 11 : sda >= 28 && sda <= 37;
  const fiestas = sda >= 51 || sda <= 1;
  return vacaciones ? F.temporadaAlta : fiestas ? 1.35 : 0.88;
}

// ---------------- Locales ----------------

function nuevoLocal(p: EstadoPartida, e: Empresa, az: EstadoAzar, ciudadId: string, ub: DatosUbicacionComercio, numero: number): LocalBarrio {
  const d = datos(e);
  const c = ciudad(e.pais, ciudadId);
  const n = Math.max(2, Math.min(7, Math.round(d.competidores * ub.competencia)));
  const mercado = crearMercado(p, az, `${d.nombre} en ${c.nombre} (${ub.nombre.toLowerCase()})`, d.nombresCompetidores, n, d.calidadCompetidores, 600, e.pais === 'US' ? 120_000 : 40_000, ciudadId);
  e.mercados.push(mercado);
  const habil = e.pais === 'AR' ? 3 : 2;
  return {
    id: nuevoId(p, 'l'),
    nombre: numero === 1 ? e.nombre : `${e.nombre} ${c.nombre}${numero > 2 ? ` ${numero}` : ''}`,
    ciudadId,
    ubicacion: ub.id,
    estado: 'enObra',
    semanasRestantes: d.semanasObra + habil,
    semanaApertura: p.semana + d.semanasObra + habil,
    alquilerMensual: alquilerBarrio(p, e, ciudadId, ub),
    alquilerPorcentaje: ub.alquilerPorcentaje,
    resenas: { promedio: 4.0, cantidad: 0 },
    conocimiento: 0.05,
    clausura: 0,
    obrasEnLaCalle: 0,
    semanasParaRenovar: 156,
    mercadoId: mercado.id,
    maquinas: e.rubro === 'fotos' ? 1 : 0,
    digital: false,
    maquinaRota: 0,
    semana: semanaLocalVacia(),
    mes: { ventas: 0, costo: 0, personal: 0, alquiler: 0, otros: 0, unidades: 0 },
    ebitdaMeses: [],
  };
}

function arrancarObra(p: EstadoPartida, e: Empresa, l: LocalBarrio): void {
  comprarBienEnCuotas(p, e, `Obra, estanterías y mostrador (${l.nombre})`, costoObraBarrio(p, e), 72, ANTICIPO_OBRA, CUOTAS_OBRA, 4);
  if (e.rubro === 'fotos') comprarBienEnCuotas(p, e, `Máquina de revelado (${l.nombre})`, costoMinilab(p, e), 84, 0.3, 24, 4);
  const deposito = Math.min(Math.max(0, e.libro.saldos.caja), l.alquilerMensual * (e.pais === 'AR' ? 3 : 2));
  if (deposito > 0) mover(e.libro, p.semana, 'Depósito del alquiler del local', 'depositos', 'caja', deposito, 'inversion');
}

/** Lo que hace falta en caja para abrir otro local (anticipo de la obra, depósito y, en el videoclub, el catálogo). */
export function necesarioAbrirBarrio(p: EstadoPartida, e: Empresa, ciudadId: string, ub: DatosUbicacionComercio): Centavos {
  const iva = 1 + PAISES[e.pais].impuestos.iva;
  const catalogo = e.rubro === 'videoclub' ? catalogoInicialCosto(p, e) * 0.6 : costoMinilab(p, e) * 0.3;
  return redondear(costoObraBarrio(p, e) * iva * ANTICIPO_OBRA + alquilerBarrio(p, e, ciudadId, ub) * 3 + catalogo * iva);
}

function catalogoInicialCosto(p: EstadoPartida, e: Empresa): Centavos {
  return redondear(V.catalogoInicial * desdeUSD(p, e.pais, V.catalogoUSD, 'medios'));
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, opc: OpcionesCreacion): Operacion {
  const ub = ubicacionBarrio(e, opc.ubicacion ?? 'barrio');
  const local = nuevoLocal(p, e, az, opc.ciudadId, ub, 1);
  if (e.rubro === 'videoclub') {
    return {
      tipo: 'videoclub',
      locales: [local],
      precios: { estreno: precioRefVideoclub(p, e, 'estreno'), catalogo: precioRefVideoclub(p, e, 'catalogo') },
      recargo: 1,
      club: false,
      socios: 0,
      compras: { auto: true, copias: 4 },
      estrenos: [],
      catalogo: { titulos: 0, valor: 0 },
      semana: { alquileres: 0, estrenos: 0, ventas: 0, clientes: 0, faltaron: 0, reservas: 0 },
      mesActual: mesVacio(),
      meses: [],
    };
  }
  return {
    tipo: 'fotos',
    locales: [local],
    precios: { revelado: precioRefFotos(p, e, 'revelado'), copia: precioRefFotos(p, e, 'copia'), rollo: precioRefFotos(p, e, 'rollo'), carnet: precioRefFotos(p, e, 'carnet'), digital: precioRefFotos(p, e, 'digital') },
    unaHora: true,
    atrasados: 0,
    semana: { rollos: 0, digitales: 0, carnet: 0, ventas: 0, clientes: 0, atrasados: 0, demoraHoras: 0 },
    mesActual: mesVacio(),
    meses: [],
  };
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  const o = op(e);
  arrancarObra(p, e, o.locales[0]);
  if (o.tipo === 'videoclub') comprarCatalogo(p, e, o, V.catalogoInicial, 'Catálogo para abrir');
}

function comprarCatalogo(p: EstadoPartida, e: Empresa, o: EstadoVideoclub, titulos: number, motivo: string): Centavos {
  const costo = redondear(titulos * desdeUSD(p, e.pais, V.catalogoUSD, 'medios'));
  gastar(p, e, 'inventario', costo, `${motivo}: ${formatoNumero(titulos)} películas usadas`, { iva: true, plazoSemanas: 4 });
  o.catalogo.titulos += titulos;
  o.catalogo.valor += costo;
  return costo;
}

// ---------------- Videoclub: estrenos ----------------

const TITULOS = ['La noche del cometa', 'Persecución en el puerto', 'Mi familia en vacaciones', 'El último round', 'Amor en Venecia', 'La casa del lago', 'Comando Delta', 'Risas en la oficina', 'El secreto del faraón', 'Corazones salvajes', 'Velocidad extrema', 'El perro que habla', 'Fuga de medianoche', 'La herencia', 'Planeta rojo', 'Dos detectives', 'Bajo la lluvia', 'El campeón', 'Terror en el bosque', 'La gran estafa', 'Aventura en la selva', 'El club de los viernes', 'Hermanos de sangre', 'Ciudad de cristal'];

/** Alquileres de estreno por semana que pide un título común en su primera semana, en un local. */
function demandaPrimeraSemana(p: EstadoPartida, e: Empresa, o: EstadoVideoclub): number {
  const ab = abiertosBarrio(o);
  const ult = o.meses.slice(-3);
  let porSemana: number;
  if (ult.length >= 2 && ab.length > 0) {
    porSemana = (ult.reduce((s, m) => s + m.unidades, 0) / (ult.length * 4.33)) * V.fraccionEstrenos;
  } else {
    const l = ab[0] ?? o.locales[0];
    porSemana = hogaresZona(p, e, o, l) * V.alquileresHogarSemana * mercadoHoy(p, e) * (1 / (V.competidores + 1)) * V.fraccionEstrenos * Math.max(1, ab.length);
  }
  // En régimen hay ~semanasEstreno títulos por cada estreno de la semana, con la demanda que cae con los meses.
  return porSemana / Math.max(1, ab.length) / (V.estrenosPorSemana * V.vidaEstreno);
}

/** Copias por local que pediría el encargado para un estreno de esta fuerza. */
export function copiasSugeridas(p: EstadoPartida, e: Empresa, o: EstadoVideoclub, fuerza: number): number {
  const d1 = demandaPrimeraSemana(p, e, o) * fuerza;
  // Una copia de casete se paga con ~17 alquileres: no conviene cubrir el pico; con DVD, sí.
  const cobertura = eraDVD(p, e) ? 0.9 : 0.55;
  return Math.max(1, Math.round((d1 / V.vueltasCopia) * cobertura));
}

function comprarEstrenos(p: EstadoPartida, e: Empresa, o: EstadoVideoclub, az: EstadoAzar): void {
  const n = abiertosBarrio(o).length || (o.locales.some((l) => l.semanasRestantes <= 1) ? 1 : 0);
  if (n === 0) return;
  const costo = costoCopia(p, e);
  // El encargado conoce la taquilla: estima la fuerza de cada estreno, con error.
  const errorEstimacion = Math.max(0.1, 0.35 - bonusCargo(e, 'producto') * 0.2);
  for (let i = 0; i < V.estrenosPorSemana; i++) {
    const fuerza = limitar(Math.exp(normal(az) * 0.6 - 0.18), 0.2, 4);
    const estimada = fuerza * Math.exp(normal(az) * errorEstimacion);
    const porLocal = o.compras.auto ? copiasSugeridas(p, e, o, estimada) : o.compras.copias;
    const copias = Math.max(0, Math.round(porLocal * n));
    const total = copias * costo;
    if (copias > 0) gastar(p, e, 'inventario', total, `Copias de estreno (${copias})`, { iva: true, plazoSemanas: 4 });
    o.estrenos.push({ id: nuevoId(p, 'est'), titulo: TITULOS[Math.floor(entre(az, 0, TITULOS.length)) % TITULOS.length], semana: p.semana, fuerza, copias, valor: total, reservas: 0, alquileres: 0, pedidos: 0, faltaron: 0 });
  }
}

/** Peso de un estreno en la demanda según su fuerza y las semanas que pasaron. */
function pesoEstreno(p: EstadoPartida, x: LoteEstreno): number {
  return x.fuerza * Math.exp(-(p.semana - x.semana) / V.vidaEstreno);
}

/** Suma de los pesos en régimen (para repartir la demanda de estrenos entre los títulos). */
function pesoRegimen(): number {
  let s = 0;
  for (let k = 0; k < V.semanasEstreno; k++) s += Math.exp(-k / V.vidaEstreno);
  return s * V.estrenosPorSemana;
}

/** Cuánto más (o menos) se alquila el catálogo según cuántos títulos tiene. */
export function factorCatalogo(titulos: number): number {
  return (1 - Math.exp(-titulos / V.catalogoSaturacion)) / (1 - Math.exp(-3000 / V.catalogoSaturacion));
}

/** Parte de los alquileres que se devuelven tarde, según el recargo (con recargo alto, la gente se apura). */
export function devueltasTarde(recargo: number): number {
  return V.devolucionTarde * limitar(1.3 - 0.3 * recargo, 0.5, 1.4);
}

/** Estrenos que dejan de serlo: se guardan algunas copias para el catálogo y las demás se venden usadas. */
function pasarAlCatalogo(p: EstadoPartida, e: Empresa, o: EstadoVideoclub): Centavos {
  const n = Math.max(1, o.locales.filter((l) => l.estado === 'abierto').length);
  let vendido = 0;
  const viejos = o.estrenos.filter((x) => p.semana - x.semana >= V.semanasEstreno);
  for (const x of viejos) {
    const quedan = Math.min(x.copias, V.copiasQueQuedan * n);
    const usadas = x.copias - quedan;
    const valorQueda = x.copias > 0 ? redondear((x.valor * quedan) / x.copias) : 0;
    const valorUsadas = x.valor - valorQueda;
    if (quedan > 0) {
      o.catalogo.titulos += 1;
      o.catalogo.valor += valorQueda;
    }
    if (usadas > 0) {
      const cobro = redondear(usadas * desdeUSD(p, e.pais, V.usadaUSD, 'medios') * (eraDVD(p, e) ? 0.5 : 1));
      if (cobro > 0) vender(p, e, cobro, 'Copias usadas vendidas', { origen: 'usadas' });
      if (valorUsadas > 0) mover(e.libro, p.semana, 'Costo de las copias usadas vendidas', 'costoVentas', 'inventario', valorUsadas);
      vendido += cobro;
    }
  }
  o.estrenos = o.estrenos.filter((x) => p.semana - x.semana < V.semanasEstreno);
  return vendido;
}

function semanaVideoclub(p: EstadoPartida, e: Empresa, o: EstadoVideoclub, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  o.semana = { alquileres: 0, estrenos: 0, ventas: 0, clientes: 0, faltaron: 0, reservas: 0 };
  const usadas = pasarAlCatalogo(p, e, o);
  comprarEstrenos(p, e, o, az);
  const ab = abiertosBarrio(o);
  const n = ab.length;
  // Desgaste de las copias: un estreno pierde valor rápido; el catálogo, de a poco.
  let desgaste = 0;
  for (const x of o.estrenos) {
    const d = redondear(x.valor * 0.085);
    x.valor -= d;
    desgaste += d;
  }
  const dc = redondear(o.catalogo.valor * 0.0035);
  o.catalogo.valor -= dc;
  desgaste += dc;
  if (desgaste > 0) mover(e.libro, p.semana, 'Desgaste de las copias', 'costoVentas', 'inventario', desgaste);
  if (n === 0) {
    o.mesActual.costo += desgaste;
    o.mesActual.extra2 += usadas;
    for (const l of o.locales) l.semana = semanaLocalVacia();
    return sucesos;
  }

  const sda = fechaDe(p).semanaDelAnio;
  const estac = estacionalidad(e, sda);
  const mercado = mercadoHoy(p, e);
  const elast = V.elasticidad[e.segmento];
  const relE = o.precios.estreno / Math.max(1, precioRefVideoclub(p, e, 'estreno'));
  const relC = o.precios.catalogo / Math.max(1, precioRefVideoclub(p, e, 'catalogo'));
  const precioRel = V.fraccionEstrenos * relE + (1 - V.fraccionEstrenos) * relC;
  const fCat = factorCatalogo(o.catalogo.titulos / Math.max(1, n));
  const club = o.club ? 1 + V.club.adhesion * (V.club.frecuencia - 1) : 1;
  const tarde = devueltasTarde(o.recargo);
  // Cuántos encuentran el estreno que buscan (de la semana anterior): suma a la calidad del local.
  const ultPedidos = o.estrenos.reduce((s, x) => s + x.pedidos, 0);
  const ultFaltaron = o.estrenos.reduce((s, x) => s + x.faltaron, 0);
  const encuentran = ultPedidos > 0 ? 1 - ultFaltaron / ultPedidos : 0.8;
  const capMostrador = capacidadArea(p, e, 'mostrador', bonusCargo(e, 'comercial')).valor + (e.politicas.fundadorEnOperacion ? 1 : 0);
  let necesarios = 0;
  const pedidosEstreno: { l: LocalBarrio; estrenos: number; catalogo: number }[] = [];
  for (const l of o.locales) {
    if (l.estado !== 'abierto') {
      l.semana = semanaLocalVacia();
      continue;
    }
    const m = mercadoDe(e, l);
    const hogares = hogaresZona(p, e, o, l) * mercado * estac;
    // Marketing y boca en boca.
    let alcance = 0;
    for (const canal of V.canales) {
      const ef = efectoCanal(p, e, canal, hogares, 1);
      alcance += ((ef.contactos / n) / Math.max(1, hogares)) * canal.construyeMarca * 0.05;
    }
    alcance += ((l.semana.clientes * Math.max(0, (l.resenas.promedio - 3) / 2)) / Math.max(1, hogares)) * 0.6 + 0.015;
    l.conocimiento = limitar(l.conocimiento * 0.992 + (1 - l.conocimiento) * limitar(alcance, 0, 0.3), 0.02, 0.95);
    const visibilidad = 1 - (1 - l.conocimiento) * (1 - e.marketing.conocimiento * 0.8);
    const calidad = limitar(45 + 20 * (fCat - 0.6) + 25 * (encuentran - 0.7) + bonusCargo(e, 'producto') * 6 + (o.club ? 4 : 0), 10, 95);
    const atrUs = atractivo({ calidad, precioRelativo: precioRel, conocimiento: 0.3 + 0.7 * visibilidad, resenas: l.resenas.promedio }, elast) * V.ajusteSegmento[e.segmento].atraccion;
    const comps = competidoresActivos(m);
    const atrK = comps.map((k) => atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: 0.3 + 0.7 * k.conocimiento, resenas: 4 }, elast));
    const total = atrUs + atrK.reduce((s, x) => s + x, 0);
    const parte = atrUs / Math.max(1e-9, total);
    m.participacion = parte;
    const demandaZona = hogares * V.alquileresHogarSemana;
    comps.forEach((k, i) => {
      k.participacion = atrK[i] / Math.max(1e-9, total);
      k.ventasSemana = demandaZona * k.participacion;
    });
    const quieren = demandaZona * parte * club;
    // El viernes a la noche: si falta gente en el mostrador, se arma fila y algunos se van.
    const nec = Math.max(1.5, ((quieren / horasSemana(e, l)) * 2.2) / V.alquileresPorHora) * (horasSemana(e, l) / 44);
    necesarios += nec;
    const estrenos = quieren * V.fraccionEstrenos * Math.pow(Math.max(0.3, relE), elast * 0.5);
    const catalogo = quieren * (1 - V.fraccionEstrenos) * fCat * Math.pow(Math.max(0.3, relC), elast * 0.5);
    pedidosEstreno.push({ l, estrenos, catalogo });
  }
  area(e, 'mostrador').objetivo = Math.max(0, Math.ceil(necesarios - (e.politicas.fundadorEnOperacion ? 1 : 0) - 0.15));
  area(e, 'administracion').objetivo = Math.ceil(Math.max(0, o.locales.length - 1) * 0.5);
  const cobertura = necesarios > 0 ? limitar(capMostrador / necesarios, 0, 1.2) : 1;
  const lleno = cobertura < 1 ? 1 - Math.pow(cobertura, 0.7) : 0;

  // Estrenos: la demanda se reparte entre los títulos según su fuerza y lo nuevos que son;
  // los que reservaron la semana pasada vuelven primero.
  const totEstrenos = pedidosEstreno.reduce((s, x) => s + x.estrenos, 0) * (1 - lleno);
  const pr = pesoRegimen();
  let alquilados = 0;
  let faltaron = 0;
  let reservas = 0;
  let catalogoExtra = 0;
  for (const x of o.estrenos) {
    const pedidos = poisson(az, (totEstrenos * pesoEstreno(p, x)) / pr) + x.reservas;
    const capacidad = Math.floor(x.copias * V.vueltasCopia);
    const sirven = Math.min(capacidad, pedidos);
    const falta = pedidos - sirven;
    const edad = p.semana - x.semana;
    x.reservas = edad < 10 ? Math.round((falta - x.reservas * 0.5 > 0 ? falta : falta * 0.5) * V.reservan) : 0;
    catalogoExtra += falta * V.seLlevanOtra;
    x.alquileres += sirven;
    x.pedidos = pedidos;
    x.faltaron = falta;
    alquilados += sirven;
    faltaron += falta;
    reservas += x.reservas;
  }
  const totCatalogo = pedidosEstreno.reduce((s, x) => s + x.catalogo, 0) * (1 - lleno) + catalogoExtra;
  const catalogo = poisson(az, totCatalogo);
  const socioCatalogo = o.club ? (V.club.adhesion * V.club.frecuencia) / club : 0;
  const ingresoEstrenos = alquilados * o.precios.estreno;
  const ingresoCatalogo = redondear(catalogo * o.precios.catalogo * (1 - socioCatalogo));
  const precioMedio = (alquilados * o.precios.estreno + catalogo * o.precios.catalogo) / Math.max(1, alquilados + catalogo);
  const recargos = redondear((alquilados + catalogo) * tarde * o.recargo * precioMedio * 2);
  const clientes = Math.round((alquilados + catalogo) / 1.6);
  // Socios del club: pagan la cuota mes a mes.
  const sociosObjetivo = o.club ? clientes * 2.2 * V.club.adhesion : 0;
  o.socios = Math.round(o.socios + (sociosObjetivo - o.socios) * 0.08);
  const cuotas = o.club ? redondear(o.socios * desdeUSD(p, e.pais, V.club.cuotaUSD, 'medios') * MESES_POR_SEMANA) : 0;
  const ventas = ingresoEstrenos + ingresoCatalogo + recargos + cuotas;
  if (ingresoEstrenos + ingresoCatalogo > 0) vender(p, e, ingresoEstrenos + ingresoCatalogo, 'Alquileres de películas', { comision: PAISES[e.pais].comisionTarjetas * 0.3 });
  if (recargos > 0) vender(p, e, recargos, 'Recargos por devolución tardía', { origen: 'recargos' });
  if (cuotas > 0) vender(p, e, cuotas, 'Cuotas del club de socios', { origen: 'socios' });

  // Reparto entre locales (para el EBITDA de cada uno) y gastos del local.
  const totPed = pedidosEstreno.reduce((s, x) => s + x.estrenos + x.catalogo, 0);
  for (const x of pedidosEstreno) {
    const l = x.l;
    const parte = totPed > 0 ? (x.estrenos + x.catalogo) / totPed : 1 / n;
    const ub = ubicacionBarrio(e, l.ubicacion);
    const v = redondear(ventas * parte);
    const alquiler = redondear(l.alquilerMensual * MESES_POR_SEMANA + v * l.alquilerPorcentaje);
    gastar(p, e, 'alquileres', alquiler, `Alquiler (${l.nombre})`, { iva: true });
    const servicios = redondear(desdeUSD(p, e.pais, V.serviciosUSD * ((ub.horas ?? V.horasAbierto) / V.horasAbierto), 'servicios') * MESES_POR_SEMANA);
    gastar(p, e, 'gastosGenerales', servicios, `Luz, limpieza y seguro (${l.nombre})`, { iva: true });
    const unidades = Math.round((alquilados + catalogo) * parte);
    const perdidos = Math.round(((faltaron * (1 - V.reservan - V.seLlevanOtra)) + totPed * lleno) * parte);
    if (unidades > 0) {
      const nota = limitar(4.2 + (encuentran - 0.8) * 1.5 - lleno * 2 - Math.max(0, o.recargo - 1.2) * 0.6 - Math.max(0, precioRel - 1.2) + (fCat - 1) * 0.3, 1, 5);
      const nuevas = Math.max(1, Math.round(unidades * 0.004));
      const peso = Math.min(l.resenas.cantidad, 300);
      l.resenas.promedio = (l.resenas.promedio * peso + nota * nuevas) / (peso + nuevas);
      l.resenas.cantidad += nuevas;
    }
    if (l.clausura > 0) l.clausura--;
    if (l.obrasEnLaCalle > 0) l.obrasEnLaCalle--;
    if (l.semanasParaRenovar > 0) l.semanasParaRenovar--;
    const costo = redondear(desgaste * parte);
    l.semana = { clientes: Math.round(clientes * parte), perdidos, lleno, ventas: v, costo, unidades };
    l.mes.ventas += v;
    l.mes.costo += costo;
    l.mes.alquiler += alquiler;
    l.mes.otros += servicios;
    l.mes.unidades += unidades;
  }
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 250 + 150 * o.locales.length, 'servicios') * MESES_POR_SEMANA), 'Fichas de socios, seguros y contador', { iva: true });
  actualizarConocimiento(e, ab.reduce((s, l) => s + l.conocimiento, 0) * 0.002, 0.012);
  o.semana = { alquileres: alquilados + catalogo, estrenos: alquilados, ventas: ventas + usadas, clientes, faltaron, reservas };
  o.mesActual.ventas += ventas + usadas;
  o.mesActual.costo += desgaste;
  o.mesActual.unidades += alquilados + catalogo;
  o.mesActual.clientes += clientes;
  o.mesActual.perdidos += Math.round(faltaron * (1 - V.reservan - V.seLlevanOtra) + totPed * lleno);
  o.mesActual.extra1 += recargos;
  o.mesActual.extra2 += usadas;
  return sucesos;
}

// ---------------- Casa de fotos ----------------

/** Rollos por semana que puede revelar el local (máquinas y gente del laboratorio). */
export function capacidadRollos(p: EstadoPartida, e: Empresa, o: EstadoFotos): { maquina: number; gente: number } {
  let maquina = 0;
  for (const l of abiertosBarrio(o)) if (l.maquinaRota <= 0) maquina += l.maquinas * F.minilab.rollosHora * horasSemana(e, l) * (1 + bonusCargo(e, 'producto') * 0.1);
  const gente = (capacidadArea(p, e, 'laboratorio', bonusCargo(e, 'producto')).valor + (e.politicas.fundadorEnOperacion ? 0.5 : 0)) * F.rollosPorLaboratorista;
  return { maquina, gente };
}

function semanaFotos(p: EstadoPartida, e: Empresa, o: EstadoFotos, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  o.semana = { rollos: 0, digitales: 0, carnet: 0, ventas: 0, clientes: 0, atrasados: 0, demoraHoras: 0 };
  const ab = abiertosBarrio(o);
  const n = ab.length;
  for (const l of o.locales) if (l.maquinaRota > 0) l.maquinaRota--;
  if (n === 0) {
    for (const l of o.locales) l.semana = semanaLocalVacia();
    return sucesos;
  }
  const sda = fechaDe(p).semanaDelAnio;
  const estac = estacionalidad(e, sda);
  const mercado = mercadoHoy(p, e);
  const digitalHogar = copiasDigitalesHogar(p, e);
  const elast = F.elasticidad[e.segmento];
  const recargo = o.unaHora ? 1 + F.unaHora.recargo : 1;
  const precioRollo = o.precios.revelado + o.precios.copia * F.copiasPorRollo;
  const refRollo = precioRefFotos(p, e, 'revelado') + precioRefFotos(p, e, 'copia') * F.copiasPorRollo;
  const precioRel = (precioRollo / Math.max(1, refRollo)) * recargo / (o.unaHora ? 1 + F.unaHora.recargo * 0.5 : 1);
  const relCarnet = o.precios.carnet / Math.max(1, precioRefFotos(p, e, 'carnet'));
  const relDigital = o.precios.digital / Math.max(1, precioRefFotos(p, e, 'digital'));
  // Si la semana pasada quedaron rollos atrasados, "en 1 hora" no se cumplió: la gente lo nota.
  const atrasoPrevio = o.atrasados;
  let demandaRollos = 0;
  let demandaDigital = 0;
  let demandaCarnet = 0;
  let necesariosMostrador = 0;
  const porLocal: { l: LocalBarrio; rollos: number; digital: number; carnet: number }[] = [];
  for (const l of o.locales) {
    if (l.estado !== 'abierto') {
      l.semana = semanaLocalVacia();
      continue;
    }
    const m = mercadoDe(e, l);
    const ub = ubicacionBarrio(e, l.ubicacion);
    const hogares = hogaresZona(p, e, o, l);
    let alcance = 0;
    for (const canal of F.canales) {
      const ef = efectoCanal(p, e, canal, hogares, 1);
      alcance += ((ef.contactos / n) / Math.max(1, hogares)) * canal.construyeMarca * 0.05;
    }
    alcance += ((l.semana.clientes * Math.max(0, (l.resenas.promedio - 3) / 2)) / Math.max(1, hogares)) * 0.6 + 0.015 * ub.trafico;
    l.conocimiento = limitar(l.conocimiento * 0.992 + (1 - l.conocimiento) * limitar(alcance, 0, 0.3), 0.02, 0.95);
    const visibilidad = 1 - (1 - l.conocimiento) * (1 - e.marketing.conocimiento * 0.8);
    const calidad = limitar(50 + bonusCargo(e, 'producto') * 8 + (l.maquinas > 1 ? 3 : 0) + (l.digital ? 3 : 0) - (atrasoPrevio > 0 ? 8 : 0), 10, 95);
    const atrUs = atractivo({ calidad, precioRelativo: precioRel, conocimiento: 0.3 + 0.7 * visibilidad, resenas: l.resenas.promedio }, elast) * (o.unaHora ? F.unaHora.atraccion : 1) * F.ajusteSegmento[e.segmento].atraccion;
    const comps = competidoresActivos(m);
    const atrK = comps.map((k) => atractivo({ calidad: k.calidad, precioRelativo: k.precio, conocimiento: 0.3 + 0.7 * k.conocimiento, resenas: 4 }, elast) * 1.1);
    const total = atrUs + atrK.reduce((s, x) => s + x, 0);
    const parte = atrUs / Math.max(1e-9, total);
    m.participacion = parte;
    const zona = hogares * F.rollosHogarSemana * mercado * estac;
    comps.forEach((k, i) => {
      k.participacion = atrK[i] / Math.max(1e-9, total);
      k.ventasSemana = zona * k.participacion;
    });
    const rollos = zona * parte;
    // Lo digital: solo si el local tiene la impresora; las fotos carnet siguen (documentos).
    const digital = l.digital ? hogares * digitalHogar * parte * 1.3 * Math.pow(Math.max(0.3, relDigital), elast) : 0;
    const carnet = F.carnet.porSemana * ub.trafico * tamCiudad(e, l.ciudadId) * Math.min(1, parte * 3) * Math.pow(Math.max(0.3, relCarnet), elast * 0.6);
    demandaRollos += rollos;
    demandaDigital += digital;
    demandaCarnet += carnet;
    const clientesEst = rollos * 1.6 + digital / 25 + carnet;
    necesariosMostrador += Math.max(1, ((clientesEst / horasSemana(e, l)) * 2) / F.clientesPorHora) * (horasSemana(e, l) / 44);
    porLocal.push({ l, rollos, digital, carnet });
  }
  area(e, 'mostrador').objetivo = Math.max(0, Math.ceil(necesariosMostrador - (e.politicas.fundadorEnOperacion ? 1 : 0) - 0.15));
  const equivalente = demandaRollos + demandaDigital / F.copiasPorRollo;
  area(e, 'laboratorio').objetivo = Math.max(1, Math.ceil((equivalente * 1.1) / F.rollosPorLaboratorista - 0.1));
  area(e, 'administracion').objetivo = Math.ceil(Math.max(0, o.locales.length - 1) * 0.5);
  const capMostrador = capacidadArea(p, e, 'mostrador', bonusCargo(e, 'comercial')).valor + (e.politicas.fundadorEnOperacion ? 1 : 0);
  const cobertura = necesariosMostrador > 0 ? limitar(capMostrador / necesariosMostrador, 0, 1.2) : 1;
  const lleno = cobertura < 1 ? 1 - Math.pow(cobertura, 0.7) : 0;

  // El laboratorio: lo atrasado primero, después lo nuevo. Lo digital usa la impresora, que también la maneja la gente.
  const cap = capacidadRollos(p, e, o);
  const capacidad = Math.min(cap.maquina, cap.gente);
  const llegan = poisson(az, demandaRollos * (1 - lleno));
  const digitalesPedidas = Math.round(demandaDigital * (1 - lleno));
  const carnet = poisson(az, demandaCarnet * (1 - lleno));
  const pendientes = o.atrasados + llegan;
  const capRollos = Math.max(0, capacidad - digitalesPedidas / F.copiasPorRollo);
  const revelados = Math.min(pendientes, Math.floor(capRollos));
  const digitales = Math.min(digitalesPedidas, Math.floor(Math.max(0, capacidad - revelados) * F.copiasPorRollo + digitalesPedidas * 0.5));
  // Lo que no se reveló queda para la semana que viene; si se acumula mucho, la gente se lo lleva a otro lado.
  const quedan = pendientes - revelados;
  o.atrasados = Math.round(quedan * 0.7);
  const perdidosLab = quedan - o.atrasados;
  // En las horas pico, "en 1 hora" puede volverse "en 3 horas" si la máquina no da abasto.
  const horas = porLocal.reduce((s, x) => s + horasSemana(e, x.l), 0) / Math.max(1, n);
  const pico = (llegan / Math.max(1, n) / Math.max(1, horas)) * 2.5;
  const porHora = F.minilab.rollosHora * Math.max(1, ab.reduce((s, l) => s + l.maquinas, 0) / n);
  const demoraHoras = Math.max(1, pico / Math.max(1, porHora)) * (o.atrasados > 0 ? 24 : 1);
  const rollosVendidos = Math.round(revelados * F.rollos.porRevelado * Math.max(0.4, mercado));
  const ingRevelado = redondear(revelados * precioRollo * recargo);
  const ingDigital = digitales * o.precios.digital;
  const ingCarnet = carnet * o.precios.carnet;
  const ingRollos = rollosVendidos * o.precios.rollo;
  const ventas = ingRevelado + ingDigital + ingCarnet + ingRollos;
  if (ventas > 0) vender(p, e, ventas, 'Revelado, copias, rollos y fotos carnet', { comision: PAISES[e.pais].comisionTarjetas * 0.3 });
  const insumos = redondear(revelados * insumosRollo(p, e) + digitales * importadoUSD(p, e.pais, F.digital.insumoCopiaUSD) + carnet * desdeUSD(p, e.pais, F.carnet.costoUSD, 'servicios'));
  const costoRollos = rollosVendidos * costoRollo(p, e);
  gastar(p, e, 'costoVentas', insumos + costoRollos, 'Químicos, papel, rollos y tinta', { iva: true, plazoSemanas: 4 });
  const costo = insumos + costoRollos;

  const totDem = porLocal.reduce((s, x) => s + x.rollos + x.digital / F.copiasPorRollo + x.carnet, 0);
  for (const x of porLocal) {
    const l = x.l;
    const parte = totDem > 0 ? (x.rollos + x.digital / F.copiasPorRollo + x.carnet) / totDem : 1 / n;
    const ub = ubicacionBarrio(e, l.ubicacion);
    const v = redondear(ventas * parte);
    const alquiler = redondear(l.alquilerMensual * MESES_POR_SEMANA + v * l.alquilerPorcentaje);
    gastar(p, e, 'alquileres', alquiler, `Alquiler (${l.nombre})`, { iva: true });
    const servicios = redondear(desdeUSD(p, e.pais, F.serviciosUSD * ((ub.horas ?? F.horasAbierto) / F.horasAbierto), 'servicios') * MESES_POR_SEMANA);
    const mantenimiento = redondear(importadoUSD(p, e.pais, F.minilab.mantenimientoUSD * l.maquinas + (l.digital ? 300 : 0)) * MESES_POR_SEMANA);
    gastar(p, e, 'gastosGenerales', servicios + mantenimiento, `Luz, seguro y service de la máquina (${l.nombre})`, { iva: true });
    const unidades = Math.round(revelados * parte);
    const clientesLocal = Math.round((revelados * 1.6 + digitales / 25 + carnet) * parte / 1.6);
    if (clientesLocal > 0) {
      const promesaRota = o.unaHora && (demoraHoras > 2 || atrasoPrevio > 0) ? 0.8 : o.atrasados > 0 ? 0.4 : 0;
      const nota = limitar(4.3 + bonusCargo(e, 'producto') * 0.3 - promesaRota - lleno * 2 - Math.max(0, precioRel - 1.25), 1, 5);
      const nuevas = Math.max(1, Math.round(clientesLocal * 0.006));
      const peso = Math.min(l.resenas.cantidad, 300);
      l.resenas.promedio = (l.resenas.promedio * peso + nota * nuevas) / (peso + nuevas);
      l.resenas.cantidad += nuevas;
    }
    if (l.clausura > 0) l.clausura--;
    if (l.obrasEnLaCalle > 0) l.obrasEnLaCalle--;
    if (l.semanasParaRenovar > 0) l.semanasParaRenovar--;
    const c = redondear(costo * parte);
    l.semana = { clientes: clientesLocal, perdidos: Math.round((perdidosLab + totDem * lleno) * parte), lleno, ventas: v, costo: c, unidades };
    l.mes.ventas += v;
    l.mes.costo += c;
    l.mes.alquiler += alquiler;
    l.mes.otros += servicios + mantenimiento;
    l.mes.unidades += unidades;
  }
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 250 + 150 * o.locales.length, 'servicios') * MESES_POR_SEMANA), 'Tratamiento de residuos químicos, seguros y contador', { iva: true });
  actualizarConocimiento(e, ab.reduce((s, l) => s + l.conocimiento, 0) * 0.002, 0.012);
  const clientes = Math.round(revelados * 1.0 + digitales / 25 + carnet);
  o.semana = { rollos: revelados, digitales, carnet, ventas, clientes, atrasados: o.atrasados, demoraHoras };
  o.mesActual.ventas += ventas;
  o.mesActual.costo += costo;
  o.mesActual.unidades += revelados;
  o.mesActual.clientes += clientes;
  o.mesActual.perdidos += perdidosLab;
  o.mesActual.extra1 += ingDigital;
  o.mesActual.extra2 += ingCarnet;
  if (o.atrasados > capacidad * 0.5 && atrasoPrevio <= capacidad * 0.5) {
    sucesos.push({ tipo: 'alerta', titulo: 'Se acumulan los rollos', texto: `Quedaron ${formatoNumero(o.atrasados)} rollos sin revelar: ${cap.maquina < cap.gente ? 'la máquina no da abasto (una segunda máquina o menos horas pico)' : 'falta gente en el laboratorio'}. ${o.unaHora ? 'El cartel de "en 1 hora" está mintiendo y los clientes lo notan.' : ''}`, frena: false });
  }
  return sucesos;
}

// ---------------- Semana y mes ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const sucesos: Suceso[] = [];
  for (const l of o.locales) {
    if (l.estado === 'abierto') continue;
    l.semanasRestantes--;
    const habil = e.pais === 'AR' ? 3 : 2;
    if (l.estado === 'enObra' && l.semanasRestantes <= habil) l.estado = 'habilitando';
    if (l.semanasRestantes <= 0) {
      l.estado = 'abierto';
      l.semanaApertura = p.semana;
      l.conocimiento = Math.max(l.conocimiento, 0.12);
      if (o.tipo === 'videoclub' && o.locales.length > 1) comprarCatalogo(p, e, o, Math.round(V.catalogoInicial * 0.6), `Catálogo para ${l.nombre}`);
      sucesos.push({
        tipo: 'empresa',
        titulo: `¡Abrió ${l.nombre}!`,
        texto: o.tipo === 'videoclub' ? 'Mirá cuántos alquileres hacés, cuántos se van sin el estreno que buscaban y cuánto rinde cada copia. El encargado compra los estrenos de cada semana; podés fijar las copias a mano.' : 'Mirá cuántos rollos llegan, si la máquina y la gente del laboratorio dan abasto y si se cumple "en 1 hora".',
        frena: o.locales.length === 1,
      });
    }
  }
  sucesos.push(...(o.tipo === 'videoclub' ? semanaVideoclub(p, e, o, az) : semanaFotos(p, e, o, az)));
  // Aviso de época: cuando el mercado empieza a caer de verdad.
  const ahora = mercadoHoy(p, e);
  const antes = mercadoEpocaPais({ ...p, semana: p.semana - 1 } as EstadoPartida, e.rubro, e.pais);
  for (const umbral of [0.8, 0.5, 0.25, 0.1]) {
    if (ahora < umbral && antes >= umbral && p.semana > 0) {
      const tec = e.rubro === 'videoclub' ? (umbral >= 0.8 ? 'el DVD a la venta y el cable' : 'el streaming') : 'las cámaras digitales';
      sucesos.push({ tipo: 'alerta', titulo: e.rubro === 'videoclub' ? 'Cada vez se alquilan menos películas' : 'Cada vez se revelan menos rollos', texto: `Con ${tec}, el mercado ya es ${formatoPorcentaje(ahora, 0)} de lo que fue y en tres años va a ser ${formatoPorcentaje(mercadoEn(p, e, 3), 0)}. ${e.rubro === 'fotos' && !o.locales.some((l) => l.digital) ? 'Podés comprar una impresora digital para las fotos de las cámaras nuevas, ' : ''}Achicar el local, cerrar sucursales o vender a tiempo también son decisiones.`, frena: umbral <= 0.5 });
    }
  }
  return sucesos;
}

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const sucesos: Suceso[] = [];
  const ep = p.mundo.paises[e.pais];
  const mov = e.libro.mes.movimientos;
  const personal = (mov.sueldos ?? 0) + (mov.cargasSociales ?? 0);
  o.mesActual.personal = personal;
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.mesActual = mesVacio();
  const ab = abiertosBarrio(o);
  const total = ab.reduce((s, l) => s + l.mes.ventas, 0);
  for (const l of ab) {
    const parte = total > 0 ? l.mes.ventas / total : 1 / ab.length;
    l.mes.personal = redondear(personal * parte);
    l.ebitdaMeses.push(l.mes.ventas - l.mes.costo - l.mes.personal - l.mes.alquiler - l.mes.otros);
    if (l.ebitdaMeses.length > 12) l.ebitdaMeses.shift();
    l.mes = { ventas: 0, costo: 0, personal: 0, alquiler: 0, otros: 0, unidades: 0 };
  }
  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + ep.inflacionAnual, 1 / 12);
    if (o.tipo === 'videoclub') {
      o.precios.estreno = redondear(o.precios.estreno * inf);
      o.precios.catalogo = redondear(o.precios.catalogo * inf);
    } else {
      for (const k of Object.keys(o.precios) as (keyof EstadoFotos['precios'])[]) o.precios[k] = redondear(o.precios[k] * inf);
    }
  }
  for (const l of o.locales) {
    if (e.pais === 'AR' && fechaDe(p).mes % 4 === 3) l.alquilerMensual = redondear(l.alquilerMensual * Math.pow(1 + ep.inflacionAnual, 1 / 3));
    else if (e.pais === 'US' && fechaDe(p).mes === 11) l.alquilerMensual = redondear(l.alquilerMensual * (1 + ep.inflacionAnual));
  }
  const refUSD = e.rubro === 'videoclub' ? V.precioEstrenoUSD * 0.7 : F.precioReveladoUSD + F.precioCopiaUSD * F.copiasPorRollo;
  const precioRel = o.tipo === 'videoclub' ? o.precios.estreno / Math.max(1, precioRefVideoclub(p, e, 'estreno')) : o.precios.revelado / Math.max(1, precioRefFotos(p, e, 'revelado'));
  for (const l of o.locales) {
    const m = mercadoDe(e, l);
    sucesos.push(...mesCompetidores(p, m, { precioRelativo: precioRel, calidad: 55, participacion: m.participacion, participacionHaceUnAnio: m.participacion, ventasSemanaUSDReferencia: refUSD * mercadoHoy(p, e) }, az, datos(e).nombresCompetidores, datos(e).calidadCompetidores, 600, e.pais === 'US' ? 120_000 : 40_000));
  }
  // La máquina de revelado a veces se rompe (más si trabaja al límite).
  if (o.tipo === 'fotos') {
    for (const l of abiertosBarrio(o)) {
      if (l.maquinaRota <= 0 && sucede(az, 0.015 + (o.atrasados > 0 ? 0.02 : 0))) {
        l.maquinaRota = 1 + Math.floor(entre(az, 0, 2));
        gastar(p, e, 'gastosGenerales', redondear(importadoUSD(p, e.pais, 2_500)), `Reparación de la máquina de revelado (${l.nombre})`, { iva: true, plazoSemanas: 4 });
        sucesos.push({ tipo: 'alerta', titulo: `Se rompió la máquina de ${l.nombre}`, texto: `El técnico tarda ${l.maquinaRota === 1 ? 'una semana' : `${l.maquinaRota} semanas`} en conseguir el repuesto. ${l.maquinas > 1 ? 'Con la otra máquina se sigue revelando.' : 'Los rollos se acumulan.'}`, frena: false });
      }
    }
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
    case 'precios': {
      if (o.tipo === 'videoclub') {
        if (num('estreno') > 0) o.precios.estreno = redondear(num('estreno'));
        if (num('catalogo') > 0) o.precios.catalogo = redondear(num('catalogo'));
      } else {
        for (const k of Object.keys(o.precios) as (keyof EstadoFotos['precios'])[]) if (num(k) > 0) o.precios[k] = redondear(num(k));
      }
      return { ok: true, mensaje: 'Precios actualizados.' };
    }
    case 'recargo': {
      if (o.tipo !== 'videoclub') break;
      if (!Number.isFinite(num('valor'))) return { ok: false, mensaje: 'Recargo inválido.' };
      o.recargo = limitar(num('valor'), 0, 2);
      return { ok: true, mensaje: `Recargo por día de atraso: ${formatoPorcentaje(o.recargo, 0)} del alquiler. ${o.recargo > 1.2 ? 'Rinde, pero a los clientes no les gusta.' : ''}` };
    }
    case 'club': {
      if (o.tipo !== 'videoclub') break;
      o.club = a.valor === true;
      return { ok: true, mensaje: o.club ? `Club de socios: ${formatoMoneda(desdeUSD(p, e.pais, V.club.cuotaUSD, 'medios'), moneda)} por mes con el catálogo sin cargo. Los socios vienen más seguido.` : 'Sin club de socios: se cobra cada alquiler.' };
    }
    case 'copias': {
      if (o.tipo !== 'videoclub') break;
      if (typeof a.auto === 'boolean') o.compras.auto = a.auto;
      if (Number.isFinite(num('copias'))) {
        o.compras.copias = Math.round(limitar(num('copias'), 0, 40));
        o.compras.auto = a.auto === true;
      }
      return { ok: true, mensaje: o.compras.auto ? 'El encargado elige cuántas copias comprar de cada estreno, según lo que promete en la taquilla.' : `Se compran ${o.compras.copias} copias de cada estreno por local.` };
    }
    case 'comprarCatalogo': {
      if (o.tipo !== 'videoclub') break;
      const t = Math.round(num('titulos'));
      if (!(t > 0) || t > 5000) return { ok: false, mensaje: 'Entre 1 y 5.000 películas.' };
      const costo = t * desdeUSD(p, e.pais, V.catalogoUSD, 'medios');
      if (e.libro.saldos.caja < costo * 0.3) return { ok: false, mensaje: `Cuestan ${formatoMoneda(costo, moneda)} y la caja no alcanza.` };
      comprarCatalogo(p, e, o, t, 'Compra de catálogo');
      return { ok: true, mensaje: `Compraste ${formatoNumero(t)} películas usadas (${formatoMoneda(costo, moneda)}, a 30 días). El catálogo ahora tiene ${formatoNumero(o.catalogo.titulos)} títulos.` };
    }
    case 'unaHora': {
      if (o.tipo !== 'fotos') break;
      o.unaHora = a.valor === true;
      return { ok: true, mensaje: o.unaHora ? `"En 1 hora", con ${formatoPorcentaje(F.unaHora.recargo, 0)} de recargo: atrae más clientes, pero la máquina tiene que dar abasto en las horas pico.` : 'Revelado para el día siguiente: más barato y sin apuros.' };
    }
    case 'maquina': {
      if (o.tipo !== 'fotos' || !local) break;
      if (local.maquinas >= 2) return { ok: false, mensaje: 'El local ya tiene dos máquinas: no entra otra.' };
      const costo = costoMinilab(p, e);
      if (e.libro.saldos.caja < costo * 0.35) return { ok: false, mensaje: `La máquina cuesta ${formatoMoneda(costo, moneda)} (30% al contado y el resto en 24 cuotas). No alcanza la caja.` };
      comprarBienEnCuotas(p, e, `Segunda máquina de revelado (${local.nombre})`, costo, 84, 0.3, 24, 4);
      local.maquinas++;
      return { ok: true, mensaje: `Segunda máquina en ${local.nombre}: el doble de rollos por hora.` };
    }
    case 'digital': {
      if (o.tipo !== 'fotos' || !local) break;
      if (local.digital) return { ok: false, mensaje: 'Ese local ya imprime fotos digitales.' };
      if ((aniosDesdeReemplazo(p, 'fotos', e.pais) ?? -1) < -1) return { ok: false, mensaje: 'Todavía no hay cámaras digitales para el público: la impresora no tendría qué imprimir.' };
      const costo = costoDigital(p, e);
      if (e.libro.saldos.caja < costo * 0.45) return { ok: false, mensaje: `La impresión digital cuesta ${formatoMoneda(costo, moneda)} (40% al contado). No alcanza la caja.` };
      comprarBienEnCuotas(p, e, `Impresión digital y kiosco (${local.nombre})`, costo, 60, 0.4, 12, 4);
      local.digital = true;
      return { ok: true, mensaje: `${local.nombre} ya imprime fotos de cámaras digitales y de tarjetas de memoria.` };
    }
    case 'abrirLocal': {
      const ciudadId = typeof a.ciudadId === 'string' ? a.ciudadId : '';
      if (!PAISES[e.pais].ciudades.some((x) => x.id === ciudadId)) return { ok: false, mensaje: 'Ciudad desconocida.' };
      const ub = ubicacionBarrio(e, typeof a.ubicacion === 'string' ? a.ubicacion : 'barrio');
      const necesario = necesarioAbrirBarrio(p, e, ciudadId, ub);
      if (e.libro.saldos.caja < necesario) return { ok: false, mensaje: `Para abrir necesitás ${formatoMoneda(necesario, moneda)} en caja.` };
      const l = nuevoLocal(p, e, az, ciudadId, ub, o.locales.length + 1);
      o.locales.push(l);
      arrancarObra(p, e, l);
      return { ok: true, mensaje: `Empieza la obra de ${l.nombre}: abre en unas ${l.semanasRestantes} semanas.` };
    }
    case 'cerrarLocal': {
      if (!local) return { ok: false, mensaje: 'Local desconocido.' };
      if (o.locales.length <= 1) return { ok: false, mensaje: 'Es tu único local: para cerrar todo, cerrá la empresa.' };
      o.locales = o.locales.filter((x) => x !== local);
      e.mercados = e.mercados.filter((m) => m.id !== local.mercadoId);
      gastar(p, e, 'otrosGastos', local.alquilerMensual * 2, `Cierre de ${local.nombre} (rescisión del alquiler)`, { iva: true });
      return { ok: true, mensaje: `Cerraste ${local.nombre}: pagaste dos meses de alquiler para rescindir. La gente del local se reubica o se va.` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function ebitdaLocalAnual(l: LocalBarrio): Centavos {
  return l.ebitdaMeses.length > 0 ? redondear((l.ebitdaMeses.reduce((a, x) => a + x, 0) / l.ebitdaMeses.length) * 12) : 0;
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ab = abiertosBarrio(o);
  const ult = o.meses.slice(-6);
  const ventas = ult.reduce((s, m) => s + m.ventas, 0);
  const costo = ult.reduce((s, m) => s + m.costo, 0);
  const merc = mercadoHoy(p, e);
  const ebitdaLocal = ab.length > 0 ? ab.reduce((s, l) => s + ebitdaLocalAnual(l), 0) / ab.length : 0;
  const lista: Metrica[] = [];
  lista.push(metrica('epoca', e.rubro === 'videoclub' ? 'Alquileres en el país (respecto de la mejor época)' : 'Rollos en el país (respecto de la mejor época)', merc, 'porcentaje', [
    `Hoy: ${formatoPorcentaje(merc, 0)}. En tres años: ${formatoPorcentaje(mercadoEn(p, e, 3), 0)}.`,
    e.rubro === 'videoclub' ? 'Sube con las videocaseteras en las casas; baja con el DVD a la venta, el cable y, sobre todo, el streaming.' : 'Los rollos se derrumban cuando las cámaras digitales se vuelven baratas; quedan las copias digitales y las fotos carnet.',
  ], { decimales: 0, tono: merc < 0.5 ? 'alerta' : 'neutro' }));
  if (o.tipo === 'videoclub') {
    const s = o.semana;
    const copiasEstreno = o.estrenos.reduce((a, x) => a + x.copias, 0);
    const rinde = o.estrenos.filter((x) => p.semana - x.semana >= 8);
    const porCopia = rinde.length > 0 ? rinde.reduce((a, x) => a + x.alquileres, 0) / Math.max(1, rinde.reduce((a, x) => a + x.copias, 0)) : 0;
    lista.push(
      metrica('alquileres', 'Alquileres por semana', s.alquileres, 'numero', [`Estrenos: ${formatoNumero(s.estrenos)} · catálogo: ${formatoNumero(s.alquileres - s.estrenos)}`, `Clientes: ${formatoNumero(s.clientes)}`], { decimales: 0 }),
      metrica('sinEstreno', 'Se fueron sin el estreno', s.estrenos + s.faltaron > 0 ? s.faltaron / (s.estrenos + s.faltaron) : 0, 'porcentaje', [`${formatoNumero(s.faltaron)} pedidos de estreno sin copia libre la última semana`, `${formatoNumero(s.reservas)} quedaron en la cola de reservas; ${formatoPorcentaje(V.seLlevanOtra, 0)} se lleva otra del catálogo y el resto se va.`], { decimales: 0, tono: s.faltaron > s.estrenos * 0.3 ? 'alerta' : 'neutro' }),
      metrica('porCopia', 'Alquileres por copia de estreno', porCopia, 'numero', [`Cada copia cuesta ${formatoMoneda(costoCopia(p, e), moneda)} (${eraDVD(p, e) ? 'DVD' : 'casete'}); se paga con ${formatoNumero(costoCopia(p, e) / Math.max(1, o.precios.estreno), 0)} alquileres.`, `Copias de estreno en los estantes: ${formatoNumero(copiasEstreno)}`, 'Pocas copias: se pierde gente; muchas: copias que nadie alquila.'], { decimales: 1 }),
      metrica('catalogo', 'Títulos de catálogo', o.catalogo.titulos, 'numero', [`Con ${formatoNumero(V.catalogoSaturacion)} títulos o más por local, la gente encuentra casi siempre algo.`, `Valor en libros: ${formatoMoneda(o.catalogo.valor, moneda)}`], { decimales: 0 }),
      metrica('recargos', 'Recargos del último mes', o.meses[o.meses.length - 1]?.extra1 ?? 0, 'dinero', [`${formatoPorcentaje(devueltasTarde(o.recargo), 0)} de los alquileres vuelve tarde, con ${formatoPorcentaje(o.recargo, 0)} del precio por día.`], { moneda }),
    );
  } else {
    const s = o.semana;
    const cap = capacidadRollos(p, e, o);
    lista.push(
      metrica('rollos', 'Rollos revelados por semana', s.rollos, 'numero', [`Capacidad: máquina ${formatoNumero(cap.maquina)} rollos, laboratorio ${formatoNumero(cap.gente)}`, `Quedaron sin revelar: ${formatoNumero(s.atrasados)}`], { decimales: 0, tono: s.atrasados > 0 ? 'alerta' : 'neutro' }),
      metrica('demora', o.unaHora ? 'Demora en las horas pico ("en 1 hora")' : 'Demora en las horas pico', s.demoraHoras, 'numero', [o.unaHora ? 'Más de 2 horas: la promesa no se cumple y bajan las reseñas.' : 'Sin "en 1 hora" no importa tanto.'], { decimales: 1, tono: o.unaHora && s.demoraHoras > 2 ? 'alerta' : 'neutro' }),
      metrica('digitales', 'Copias digitales por semana', s.digitales, 'numero', [ab.some((l) => l.digital) ? 'Fotos de cámaras digitales y tarjetas de memoria.' : 'Ningún local tiene impresión digital.'], { decimales: 0 }),
      metrica('carnet', 'Fotos carnet por semana', s.carnet, 'numero', ['Documentos, escuela y trámites: no dependen de los rollos.'], { decimales: 0 }),
    );
  }
  lista.push(
    metrica('margenBruto', 'Margen bruto', ventas > 0 ? 1 - costo / ventas : 0, 'porcentaje', [ventas > 0 ? `Últimos 6 meses: ventas ${formatoMoneda(ventas, moneda)} − ${e.rubro === 'videoclub' ? 'desgaste de las copias' : 'químicos, papel y rollos'} ${formatoMoneda(costo, moneda)}` : 'Sin ventas todavía.', e.rubro === 'videoclub' ? 'Lo normal: 60% a 70%.' : 'Lo normal: 50% a 65% en el revelado; 20% a 30% en los rollos.'], { termino: 'margenBruto', decimales: 0 }),
    metrica('ebitdaLocal', 'EBITDA por local, al año', ebitdaLocal, 'dinero', ['Ventas − costos − personal − alquiler − servicios, promedio de los últimos 12 meses, llevado a un año.', ...ab.map((l) => `${l.nombre}: ${formatoMoneda(ebitdaLocalAnual(l), moneda)} por año`)], { moneda, termino: 'ebitda', tono: ebitdaLocal > 0 ? 'bien' : ab.length > 0 ? 'alerta' : 'neutro' }),
  );
  return lista;
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  const ebitda = ult.length > 0 ? redondear((er.ebitda * 12) / ult.length) : 0;
  const n = abiertosBarrio(o).length;
  const base = n <= 1 ? 3.5 : n <= 4 ? 4.2 : 5;
  // Nadie paga por un futuro que se ve venir: el múltiplo se achica con lo que va a quedar del mercado.
  const futuro = limitar(mercadoEn(p, e, 4) / Math.max(0.01, mercadoHoy(p, e)), 0, 1.1);
  const mult = base * futuro;
  const ajuste = p.mundo.paises[e.pais].humorInversor * (e.pais === 'AR' ? 0.75 : 1);
  const pasos: string[] = [`${n <= 1 ? 'Un local' : `${n} locales`}: ${formatoNumero(base, 1)} veces el EBITDA anual.`];
  pasos.push(`× lo que va a quedar del mercado en cuatro años (${formatoNumero(futuro, 2)}): ${formatoNumero(mult, 2)} veces.`);
  pasos.push(`× humor de los inversores${e.pais === 'AR' ? ' y riesgo país' : ''} (${formatoNumero(ajuste, 2)})`);
  pasos.push(`EBITDA anualizado: ${formatoMoneda(ebitda, moneda)}`);
  const porGanancia = redondear(Math.max(0, ebitda) * mult * ajuste);
  const inventario = o.tipo === 'videoclub' ? o.catalogo.valor + o.estrenos.reduce((s, x) => s + x.valor, 0) : 0;
  const activos = Math.max(0, redondear(valorLibrosBienes(e) * 0.25 * futuro + inventario * 0.3) + e.libro.saldos.caja - -e.libro.saldos.deudaBancaria - -e.libro.saldos.cuentasPorPagar);
  pasos.push(`Por ganancias: ${formatoMoneda(porGanancia, moneda)}`);
  pasos.push(`Piso por activos (${e.rubro === 'videoclub' ? 'copias a 30%' : 'máquinas'} y obra a lo que valen usadas, más caja, menos deudas): ${formatoMoneda(activos, moneda)}`);
  const valor = Math.max(porGanancia, activos);
  pasos.push(`Valuación: ${formatoMoneda(valor, moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena, indicadores y eventos ----------------

function escena(p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const l = o.locales.find((x) => x.estado === 'abierto') ?? o.locales[0];
  const n = o.locales.length;
  const etapa = l.estado !== 'abierto' ? 0 : n >= 10 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : 1;
  const nombre = e.rubro === 'videoclub' ? 'videoclub' : 'casa de fotos';
  const lugares = ['Local en obra', `Un ${nombre === 'videoclub' ? 'videoclub' : 'local de fotos'} de barrio`, 'Dos locales', `Una cadena de ${nombre === 'videoclub' ? 'videoclubes' : 'casas de fotos'}`, 'Locales en todo el país'];
  const ocupacion = Math.min(1, l.semana.clientes / 800);
  const sda = fechaDe(p).semanaDelAnio;
  return {
    familia: 'comercio',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'vendedor', cantidad: Math.max(1, Math.round(personas(area(e, 'mostrador')) / Math.max(1, n) / 2)), ocupacion },
      { rol: 'cliente', cantidad: Math.min(10, Math.round(l.semana.clientes / 80)), ocupacion },
      { rol: 'peaton', cantidad: Math.min(12, Math.round(l.semana.clientes / 60) + 2), ocupacion: 0.5 },
    ],
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: ocupacion,
    luces: l.estado === 'abierto' && l.clausura <= 0,
    temporada: estacionalidad(e, sda) > 1.05 ? 'alta' : estacionalidad(e, sda) < 0.95 ? 'baja' : 'normal',
    alerta: l.clausura > 0 ? 'clausura' : l.estado !== 'abierto' ? 'obra' : l.maquinaRota > 0 ? 'averia' : null,
    tablero: o.tipo === 'videoclub'
      ? [{ etiqueta: 'Alquileres/día', valor: formatoNumero(o.semana.alquileres / 7, 0) }, { etiqueta: 'Reservas', valor: formatoNumero(o.semana.reservas, 0) }]
      : [{ etiqueta: 'Rollos/día', valor: formatoNumero(o.semana.rollos / 6.5, 0) }, { etiqueta: o.unaHora ? 'En 1 hora' : 'Demora', valor: `${formatoNumero(o.semana.demoraHoras, 1)} h` }],
    extras: { tienda: 1, super: 0, videoclub: e.rubro === 'videoclub' ? 1 : 0, fotos: e.rubro === 'fotos' ? 1 : 0, vidriera: 0.8, rebajas: 0, locales: n, obra: l.estado === 'abierto' ? 0 : 1, mercadoEpoca: mercadoHoy(p, e), digital: l.digital ? 1 : 0 },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const m = o.meses[o.meses.length - 1] ?? o.mesActual;
  const ab = abiertosBarrio(o);
  return {
    unidades: m.unidades,
    clientes: m.clientes,
    locales: ab.length,
    ventasUSD: aUSD(p, e.pais, m.ventas),
    margen: m.ventas > 0 ? 1 - m.costo / m.ventas : 0,
    mercadoEpoca: mercadoHoy(p, e),
    resenas: ab.length > 0 ? ab.reduce((s, l) => s + l.resenas.promedio, 0) / ab.length : 0,
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const r: Record<string, number> = { mostrador: abiertosBarrio(o).some((l) => l.semana.lleno > 0.05) ? 1.15 : 0.85, administracion: 0.8 };
  if (o.tipo === 'fotos') {
    const cap = capacidadRollos(p, e, o);
    r.laboratorio = cap.gente > 0 ? limitar((o.semana.rollos + o.semana.atrasados + o.semana.digitales / F.copiasPorRollo) / cap.gente, 0, 2) : 1;
  }
  return r;
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ab = abiertosBarrio(o);
  return {
    abiertos: ab.length,
    enObra: o.locales.filter((l) => l.estado !== 'abierto').length,
    renovacionPendiente: o.locales.some((l) => l.estado === 'abierto' && l.semanasParaRenovar <= 0) ? 1 : 0,
    shopping: o.locales.some((l) => l.ubicacion === 'shopping') ? 1 : 0,
    resenas: ab.length > 0 ? ab.reduce((s, l) => s + l.resenas.promedio, 0) / ab.length : 0,
    mercadoEpoca: mercadoHoy(p, e),
    importado: e.rubro === 'fotos' ? 1 : 0,
    stockUSD: o.tipo === 'videoclub' ? aUSD(p, e.pais, o.catalogo.valor) : 0,
    sinSeguridadMult: 1,
    cicloNegativoMult: 1 + Math.max(0, -p.mundo.paises[e.pais].ciclo) * 2,
  };
}

function efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, _az: EstadoAzar): string | null {
  const o = op(e);
  const ab = abiertosBarrio(o);
  const elegido = ab[p.semana % Math.max(1, ab.length)];
  switch (efecto) {
    case 'obras':
      if (elegido) elegido.obrasEnLaCalle = Math.round(valor);
      return elegido ? `Afecta a ${elegido.nombre}.` : null;
    case 'clausura':
      if (elegido) elegido.clausura = Math.max(elegido.clausura, Math.round(valor));
      return elegido ? `${elegido.nombre} queda cerrado ${Math.round(valor)} semana(s).` : null;
    case 'resenas':
      for (const l of ab) l.resenas.promedio = limitar(l.resenas.promedio + valor, 1, 5);
      return null;
    case 'conocimiento':
      for (const l of ab) l.conocimiento = limitar(l.conocimiento + valor, 0.01, 0.95);
      return null;
    case 'alquiler':
      for (const l of ab) if (l.semanasParaRenovar <= 0) {
        l.alquilerMensual = redondear(l.alquilerMensual * (1 + valor));
        l.semanasParaRenovar = 156;
      }
      return null;
    case 'renovarSinAumento':
      for (const l of ab) if (l.semanasParaRenovar <= 0) l.semanasParaRenovar = 156;
      return null;
    case 'demoraHabilitacion':
      for (const l of o.locales) if (l.estado !== 'abierto') l.semanasRestantes += Math.round(valor);
      return null;
    case 'robo': {
      if (o.tipo !== 'videoclub') return null;
      const t = Math.round(o.catalogo.titulos * valor);
      if (t <= 0) return null;
      const costo = o.catalogo.titulos > 0 ? redondear((o.catalogo.valor * t) / o.catalogo.titulos) : 0;
      o.catalogo.titulos -= t;
      o.catalogo.valor -= costo;
      if (costo > 0) mover(e.libro, p.semana, 'Películas que no volvieron', 'otrosGastos', 'inventario', costo);
      return `Faltan ${formatoNumero(t)} películas (${formatoMoneda(costo, monedaDe(e.pais))} a costo).`;
    }
    case 'maquinaRota': {
      if (o.tipo !== 'fotos' || !elegido) return null;
      elegido.maquinaRota = Math.max(elegido.maquinaRota, Math.round(valor));
      return `La máquina de ${elegido.nombre} queda parada ${Math.round(valor)} semana(s).`;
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
  if (o.tipo === 'videoclub') {
    o.precios.estreno = r(o.precios.estreno);
    o.precios.catalogo = r(o.precios.catalogo);
    o.catalogo.valor = r(o.catalogo.valor);
    for (const x of o.estrenos) x.valor = r(x.valor);
    o.semana.ventas = r(o.semana.ventas);
  } else {
    for (const k of Object.keys(o.precios) as (keyof EstadoFotos['precios'])[]) o.precios[k] = r(o.precios[k]);
    o.semana.ventas = r(o.semana.ventas);
  }
  for (const l of o.locales) {
    l.alquilerMensual = r(l.alquilerMensual);
    l.semana.ventas = r(l.semana.ventas);
    l.semana.costo = r(l.semana.costo);
    for (const k of ['ventas', 'costo', 'personal', 'alquiler', 'otros'] as const) l.mes[k] = r(l.mes[k]);
    l.ebitdaMeses = l.ebitdaMeses.map(r);
  }
  for (const m of [...o.meses, o.mesActual]) {
    m.ventas = r(m.ventas);
    m.costo = r(m.costo);
    m.personal = r(m.personal);
    m.extra1 = r(m.extra1);
    m.extra2 = r(m.extra2);
  }
}

/** Semanas del año en que se ven más clientes (para el panel). */
export function semanaDelAnioAlta(e: Empresa): number[] {
  const r: number[] = [];
  for (let s = 0; s < SEMANAS_POR_ANIO; s++) if (estacionalidad(e, s) > 1.05) r.push(s);
  return r;
}

export const RUBRO_MODULO_EPOCA: ModuloFamilia = {
  id: 'comercio',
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
