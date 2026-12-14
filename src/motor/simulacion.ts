// La simulación: crear una partida, fundar una empresa, aplicar tus decisiones y avanzar el
// tiempo. Todo es determinista: con la misma semilla y las mismas decisiones, pasa lo mismo.

import { cobrarDividendos, comprarAcciones, venderAcciones } from './bolsa/cartera';
import {
  cambiarRenovacion,
  cancelarVentaInmueble,
  comprarBono,
  comprarInmueble,
  comprarOro,
  devolverPrestamoAcciones,
  invertirPlazoFijo,
  mesPatrimonio,
  patrimonioEnEmpresas,
  patrimonioNeto,
  semanaPatrimonio,
  tomarPrestamoAcciones,
  venderInversion,
} from './patrimonio/inversiones';
import { comprarLujo, mesLujos, venderLujo } from './patrimonio/lujos';
import { crearMagnates, mesMagnates } from './magnates/magnates';
import { crearMercadoEmpresas, mesMercadoEmpresas } from './adquisiciones/mercado';
import { aceptarContraoferta, mesCompras, ofertarEmpresa, revisarEmpresa } from './adquisiciones/compra';
import { mesOfertasRecibidas } from './adquisiciones/venta';
import { lanzarOPA } from './adquisiciones/hostil';
import { comprarCompetidor, fusionar } from './adquisiciones/integracion';
import { aportarHolding, cambiarGerente, cambiarRumbo, delegarEmpresa, mesHolding, venderDelHolding, type RumboGerencia } from './empresa/holding';
import { cambiarAutomatico, invertirConFondo, invertirEnStartup, levantarFondo, mesStartups, semanaStartups, sembrarStartups, venderStartup } from './patrimonio/startups';
import { crearBolsa, semanaBolsa } from './bolsa/mercado';
import { dividendoCotizada, semanaVidaBolsa } from './bolsa/cotizada';
import { costosBolsaMes, semanaCotizada } from './bolsa/salida';
import { LOGROS } from '../datos/logros';
import { PAISES } from '../datos/paises';
import { TRASFONDOS } from '../datos/trasfondos';
import type { RubroId, Segmento } from '../datos/tipos';
import { cerrarMes, crearLibro, CUENTAS_GASTO, estadoResultados, mover, registrar, sumarMovimientos, type Cuenta } from './contabilidad/libro';
import { aUSD, ciudad, desdeUSD, empresasActivas, fechaDe, limitar, localHoy, monedaDe, nuevoId, RUBROS } from './contexto';
import {
  ampliarPool,
  aporteFundador as hacerAporteFundador,
  cerrarAmigosFamilia,
  evaluarAmigosFamilia,
  porcentajeFundador,
  totalAcciones,
} from './empresa/accionistas';
import { area, buscarCandidatos, crearEquipo, ofrecerPuesto, salidaEjecutivo, semanaEquipo } from './empresa/equipo';
import {
  adelantable,
  adelantarCobros,
  cancelarPrestamo,
  cierreAnualFinanzas,
  COMISION_ADELANTO,
  cierreMensualFinanzas,
  evaluarPrestamo,
  gananciasDistribuibles,
  gastar,
  liquidar,
  otorgarPrestamo,
  repartoEntreAccionistas,
  tesoreriaSemanal,
} from './empresa/finanzas';
import { crearMarketing, semanaMarketing } from './empresa/marketing';
import { responderEvento, semanaEventos, variablesEmpresa, vencerEventos } from './eventos/eventos';
import { familiaDe } from './familias';
import { accionFinanciamiento, semanaFinanciamiento, type AccionFinanciamiento } from './financiamiento/acciones';
import { crearFinanciamiento } from './financiamiento/capital';
import { aprobacion, mesExterna, semanaDirectorio } from './financiamiento/directorio';
import { marcaVigente, mesesDeCaja, valuacion } from './empresa/valuacion';
import { cierreMesFundador, crearFundador, movimientosVacios, trabajoPosible } from './fundador';
import { avanzarClima, avanzarEconomia, crearMundo } from './mundo/economia';
import { revisarCambioDeMoneda } from './mundo/moneda';
import { aplicarEpoca } from './mundo/historia';
import { noticiasTecnologia, rubroDisponible } from './mundo/tecnologias';
import { EPOCAS } from '../datos/epocas';
import { crearFlujos } from './nucleo/azar';
import { textoFecha } from './nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from './nucleo/dinero';
import { VERSION_FORMATO, type Empresa, type EstadoOperacion, type EstadoPartida, type Logo, type PaisId, type Suceso } from './tipos';

export const ANIO_INICIO = 2026;
const MAX_NOTICIAS = 300;
const MAX_HISTORIAL = 720;

// ---------------- Partida ----------------

export interface ConfigPartida {
  semilla: string;
  nombre: string;
  pais: PaisId;
  trasfondo: string;
  edad?: number;
  /** Año en que empieza la partida (una de las épocas; si falta, el presente). */
  anio?: number;
  /** Si la economía sigue la historia aproximada hasta el presente (si falta, sí) o es aleatoria desde el principio. */
  historia?: boolean;
}

export function nuevaPartida(c: ConfigPartida): EstadoPartida {
  if (!PAISES[c.pais]) throw new Error('País desconocido');
  if (!TRASFONDOS.some((t) => t.id === c.trasfondo)) throw new Error('Trasfondo desconocido');
  const anio = c.anio ?? ANIO_INICIO;
  if (!EPOCAS.some((x) => x.anio === anio)) throw new Error('Época desconocida');
  const azar = crearFlujos(c.semilla);
  const fundador = crearFundador(c.nombre, c.pais, c.trasfondo, c.edad);
  const mundo = crearMundo(azar.mundo);
  aplicarEpoca(mundo, anio, c.historia ?? true);
  // Los ahorros y las deudas del trasfondo están en plata de 2026: se llevan a los precios de la época.
  const indice = mundo.paises[c.pais].indicePrecios;
  if (indice !== 1) {
    fundador.caja = redondear(fundador.caja * indice);
    fundador.deuda = redondear(fundador.deuda * indice);
    fundador.mes = movimientosVacios(fundador.caja);
    fundador.mesAnterior = movimientosVacios(fundador.caja);
  }
  const p: EstadoPartida = {
    formato: 'capitalist',
    version: VERSION_FORMATO,
    semilla: c.semilla,
    anioInicio: anio,
    semana: 0,
    azar,
    mundo,
    bolsa: { empresas: [], indices: [] },
    fundador,
    empresas: [],
    noticias: [],
    pendientes: [],
    logros: [],
    ultimosEventos: {},
    contador: 0,
    ajustes: [],
  };
  p.bolsa = crearBolsa(p.mundo, azar.bolsa);
  crearMagnates(p);
  sembrarStartups(p, p.azar.startups);
  crearMercadoEmpresas(p, p.azar.adquisiciones);
  agregarNoticias(p, [
    {
      tipo: 'empresa',
      titulo: `Empieza tu historia en ${PAISES[c.pais].nombre}`,
      texto: `Tenés ${formatoMoneda(fundador.caja, monedaDe(c.pais))} ahorrados${fundador.deuda > 0 ? ` y ${formatoMoneda(fundador.deuda, monedaDe(c.pais))} de deudas` : ''}. Tu costo de vida es de ${formatoMoneda(fundador.costoDeVidaMensual, monedaDe(c.pais))} por mes. El primer paso: fundar tu empresa.`,
      frena: false,
    },
  ]);
  return p;
}

// ---------------- Fundar una empresa ----------------

export interface ConfigEmpresa {
  nombre: string;
  logo: Logo;
  rubro: RubroId;
  modelo: string;
  cliente: string;
  segmento: Segmento;
  ciudad: string;
  nicho?: string;
  ubicacion?: string;
  /** Mesas del primer local (solo restaurantes). */
  mesas?: number;
  /** Habitaciones del primer hotel. */
  habitaciones?: number;
  /** Formato del primer local (comida rápida). */
  formato?: string;
  sociedad: string;
  /** Plata tuya que ponés como capital. */
  aporte: Centavos;
  sueldoFundador?: Centavos;
  /** Plata de amigos y familia al arrancar, a cambio de una parte de la empresa. */
  amigos?: { monto: Centavos; fraccion: number };
  /** Préstamo bancario al arrancar (sin historia, el banco pide tu garantía personal). */
  prestamo?: { monto: Centavos; plazoMeses: number; garantiaPersonal: boolean };
}

/** Valor que se le reconoce a una empresa que recién arranca: tu aporte más tu idea y tu trabajo. */
export function valuacionInicial(p: EstadoPartida, aporte: Centavos): Centavos {
  const f = p.fundador;
  return redondear(aporte + localHoy(p, f.pais, PAISES[f.pais].sueldos.administrativo * 6 * (0.5 + f.reputacion / 100)));
}

export function validarEmpresa(p: EstadoPartida, c: ConfigEmpresa): string | null {
  const f = p.fundador;
  const rubro = RUBROS[c.rubro];
  if (!rubro) return 'Elegí un rubro.';
  const disponible = rubroDisponible(p, c.rubro);
  if (!disponible.ok) return disponible.motivo;
  if (empresasActivas(p).length >= 1) return 'Ya manejás una empresa: para fundar otra, cerrala, vendela o dejala a cargo de un gerente (pantalla Holding).';
  const nombre = (c.nombre ?? '').trim();
  if (nombre.length < 2 || nombre.length > 40) return 'El nombre tiene que tener entre 2 y 40 letras.';
  if (p.empresas.some((e) => e.nombre.toLowerCase() === nombre.toLowerCase())) return 'Ya usaste ese nombre en otra empresa.';
  if (!rubro.modelos.some((m) => m.id === c.modelo)) return 'Elegí un modelo de negocio.';
  if (!rubro.clientes.some((m) => m.id === c.cliente)) return 'Elegí a quién le vendés.';
  if (!['barato', 'intermedio', 'premium'].includes(c.segmento)) return 'Elegí un segmento.';
  if (!PAISES[f.pais].ciudades.some((x) => x.id === c.ciudad)) return 'Elegí una ciudad.';
  if (!PAISES[f.pais].sociedades.some((s) => s.id === c.sociedad)) return 'Elegí un tipo de sociedad.';
  if (!Number.isFinite(c.aporte) || c.aporte <= 0) return 'Tenés que poner algo de plata como capital inicial.';
  if (c.aporte > f.caja) return `No tenés tanta plata: tus ahorros son ${formatoMoneda(f.caja, monedaDe(f.pais))}.`;
  return null;
}

export interface PrevisionFundacion {
  ok: boolean;
  motivo: string;
  /** Lo que se gasta al fundar (alta, equipos, obra, depósitos). */
  inversion: Centavos;
  /** Pagos ya comprometidos en las próximas 8 semanas (cuotas de obra, etc.). */
  compromisos: Centavos;
  cajaInicial: Centavos;
  pasos: string[];
  /** Si amigos y familia piden más porcentaje: lo mínimo que aceptarían. */
  fraccionMinimaAmigos?: number;
  /** Si el banco no presta tanto: lo máximo que ofrece. */
  montoMaximoPrestamo?: Centavos;
  /** Gasto promedio por semana ya en marcha, con lo mínimo (simulado en una copia de la partida). */
  gastoSemanal: Centavos;
  /** Semanas de gastos que cubre la caja inicial (descontando lo comprometido), sin contar ventas. */
  semanasDeCaja: number;
  /** Advertencia si el colchón es chico (se puede fundar igual). */
  aviso?: string;
}

/** Semanas de colchón recomendadas al arrancar: un negocio nuevo tarda meses en vender lo suficiente. */
export const SEMANAS_COLCHON = 13;

/** Prueba la fundación en una copia, para mostrar cuánto se gasta antes de confirmar. */
export function preverFundacion(p0: EstadoPartida, c: ConfigEmpresa): PrevisionFundacion {
  const invalida = validarEmpresa(p0, c);
  if (invalida) return { ok: false, motivo: invalida, inversion: 0, compromisos: 0, cajaInicial: 0, pasos: [], gastoSemanal: 0, semanasDeCaja: 0 };
  const p = clonarPartida(p0);
  let fundada: { empresa: Empresa; diario: string[] };
  try {
    fundada = fundarEmpresa(p, c);
  } catch (err) {
    const extra = err as { fraccionMinimaAmigos?: number; montoMaximoPrestamo?: number };
    return {
      ok: false,
      motivo: err instanceof Error ? err.message : String(err),
      inversion: 0,
      compromisos: 0,
      cajaInicial: 0,
      pasos: [],
      gastoSemanal: 0,
      semanasDeCaja: 0,
      ...(extra.fraccionMinimaAmigos != null ? { fraccionMinimaAmigos: extra.fraccionMinimaAmigos } : {}),
      ...(extra.montoMaximoPrestamo != null ? { montoMaximoPrestamo: extra.montoMaximoPrestamo } : {}),
    };
  }
  const { empresa: e, diario } = fundada;
  const moneda = monedaDe(e.pais);
  const caja = e.libro.saldos.caja;
  const financiado = (c.amigos?.monto ?? 0) + (c.prestamo?.monto ?? 0);
  const inversion = c.aporte + financiado - caja;
  const compromisos = e.tesoreria.aPagar.filter((x) => x.semana <= p.semana + 8).reduce((s, x) => s + x.monto, 0);
  const pasos = [
    `Ponés ${formatoMoneda(c.aporte, moneda)} de tus ahorros como capital.`,
    ...(c.amigos && c.amigos.monto > 0 ? [`Amigos y familia ponen ${formatoMoneda(c.amigos.monto, moneda)} por el ${formatoPorcentaje(c.amigos.fraccion)} de la empresa.`] : []),
    ...(c.prestamo && c.prestamo.monto > 0 ? [`El banco presta ${formatoMoneda(c.prestamo.monto, moneda)} a ${c.prestamo.plazoMeses} meses.`] : []),
    `Al fundar se gastan ${formatoMoneda(inversion, moneda)} (alta de la sociedad, equipos, obra, depósitos).`,
    ...diario,
    compromisos > 0 ? `Además quedan ${formatoMoneda(compromisos, moneda)} por pagar en las próximas 8 semanas (cuotas).` : 'No quedan pagos comprometidos para las próximas semanas.',
    `Caja inicial de la empresa: ${formatoMoneda(caja, moneda)}.`,
  ];
  let ok = caja - compromisos > 0;
  let motivo = ok
    ? ''
    : `Con esa plata no alcanza ni para pagar lo comprometido: te faltan al menos ${formatoMoneda(compromisos - caja, moneda)}, y conviene sumar un colchón para los primeros meses (sueldos, alquiler, mercadería). Poné más plata, conseguí socios o un préstamo, o elegí algo más chico.`;
  // Cuánto se gasta por semana ya en marcha: se simulan hasta 30 semanas en la copia (con el mundo completo,
  // sin contratar a nadie más ni hacer publicidad; en los rubros que sin anuncios casi no venden, con lo mínimo). El gasto se mide en las semanas 13 a 16, cuando ya
  // terminó la obra, la habilitación o el desarrollo inicial; el resto sirve para ver si la caja llega
  // hasta que se empieza a vender (las cuotas de una obra pueden vencer antes de abrir).
  let gastoSemanal = 0;
  let semanasDeCaja = 0;
  let aviso: string | undefined;
  if (ok) {
    const pagosFundacion = e.tesoreria.aPagar.map((x) => ({ semana: x.semana, monto: x.monto }));
    let gasto = 0;
    let n = 0;
    let gastoPrevio = 0;
    let semanasPrevias = 0;
    let gastoResto = 0;
    let nResto = 0;
    let semanaVenta = -1;
    let semanaSinCaja = -1;
    let cajaMinima = e.libro.saldos.caja;
    const fam = familiaDe(e);
    let textoPublicidad = '';
    const horizonte = (typeof fam.semanasPrevision === 'function' ? fam.semanasPrevision(e) : fam.semanasPrevision) ?? 30;
    for (let i = 0; i < horizonte && e.estado === 'operando'; i++) {
      const antes = { ...e.libro.saldos };
      const pub = fam.publicidadArranque?.(p, e);
      if (pub) {
        textoPublicidad = pub.texto;
        for (const c of Object.keys(e.marketing.presupuestos)) e.marketing.presupuestos[c] = pub.presupuestos[c] ?? 0;
      }
      semanaEnEstado(p);
      if (semanaVenta < 0 && e.primeraVenta != null && !fam.previsionHastaCobrar) semanaVenta = i;
      // Casi sin caja también cuenta: las fábricas viven adelantando cobros y quedan con lo justo.
      if (semanaSinCaja < 0 && e.libro.saldos.caja <= caja * 0.01) semanaSinCaja = i;
      if (semanaVenta < 0) cajaMinima = Math.min(cajaMinima, e.libro.saldos.caja);
      const dif: Partial<Record<Cuenta, Centavos>> = {};
      for (const k of CUENTAS_GASTO) dif[k] = e.libro.saldos[k] - antes[k];
      const er = estadoResultados(dif);
      // (sin el costo de la mercadería vendida: la cuenta es "sin vender nada")
      const g = er.costoDirecto - (dif.costoVentas ?? 0) + er.gastosOperativos;
      if (semanaVenta < 0 && g > 0) {
        gastoPrevio += g;
        semanasPrevias++;
      }
      if (i >= 4 && g >= 0 && e.estado === 'operando') {
        gastoResto += g;
        nResto++;
      }
      // (Con una previsión más corta, las últimas 4 semanas.)
      const desde = Math.min(12, horizonte - 4);
      if (i < desde || i >= desde + 4) continue;
      if (g < 0) continue; // semana con cierre de ejercicio: no sirve para medir
      if (e.estado !== 'operando') continue; // (si en la copia quebró, la liquidación no es gasto de una semana normal)
      gasto += g;
      n++;
    }
    // (Si en la copia la empresa no llegó a esas semanas, el promedio desde la quinta semana.)
    gastoSemanal = n >= 4 ? redondear(gasto / n) : nResto > 0 ? redondear(gastoResto / nResto) : n > 0 ? redondear(gasto / n) : 0;
    semanasDeCaja = gastoSemanal > 0 ? (caja - compromisos) / gastoSemanal : 999;
    if (semanaSinCaja >= 0) semanasDeCaja = Math.min(semanasDeCaja, semanaSinCaja);
    if (gastoSemanal > 0) {
      pasos.push(
        `Ya en marcha y con lo mínimo (sin contratar más gente ${textoPublicidad ? `y con ${textoPublicidad}` : 'ni hacer publicidad'}), la empresa gastaría unos ${formatoMoneda(gastoSemanal, moneda)} por semana. Con la caja inicial, descontando lo comprometido, eso alcanza para unas ${formatoNumero(Math.max(0, semanasDeCaja), 0)} semanas sin vender nada.`,
      );
    }
    if (semanaSinCaja >= 0 && (semanaVenta < 0 || semanaSinCaja < semanaVenta)) {
      // Se queda sin plata antes de vender: no tiene sentido fundar así.
      const hasta = (semanaVenta < 0 ? horizonte : semanaVenta) + 4;
      const pagos = pagosFundacion.filter((x) => x.semana <= p0.semana + hasta).reduce((a, x) => a + x.monto, 0);
      const previo = semanasPrevias > 0 ? gastoPrevio / semanasPrevias : gastoSemanal;
      // (o lo que llegó a faltar en la simulación: mercadería o insumos que se pagan al llegar)
      let faltan = Math.max(redondear(pagos + previo * hasta - caja), -cajaMinima);
      // Si sin plata nunca llega a vender (no puede comprar insumos ni pagar sueldos), la cuenta de arriba
      // supone meses sin ventas y exagera: se prueba de nuevo con caja de sobra y se mide cuánto baja de verdad.
      if (semanaVenta < 0) {
        const caida = caidaDeCaja(p0, c, horizonte);
        if (caida != null) faltan = caida - caja;
      }
      ok = false;
      motivo = `Con esa plata la empresa se queda sin caja en la semana ${semanaSinCaja + 1}, antes de ${fam.previsionHastaCobrar ? 'que lo que cobrás alcance para los gastos (los seguros pagan semanas después de atender)' : semanaVenta < 0 ? 'empezar a vender' : 'abrir'}: las cuotas y los gastos de arranque vencen antes de que entre plata. Te faltan unos ${formatoMoneda(Math.max(faltan, 0), moneda)} más un colchón para los primeros meses. Poné más plata, conseguí socios o un préstamo, o elegí algo más chico.`;
    } else if (semanaSinCaja >= 0) {
      aviso = `Ojo: con lo mínimo, la empresa se queda sin caja en la semana ${semanaSinCaja + 1}: ya vende, pero al principio poco (o cobra mucho después de pagar). Conviene tener al menos ${SEMANAS_COLCHON} semanas (3 meses) de colchón. Podés poner más plata, sumar amigos y familia, pedir un préstamo o elegir algo más chico.`;
    } else if (semanasDeCaja < SEMANAS_COLCHON) {
      aviso = `Ojo: con esta caja cubrís unas ${formatoNumero(Math.max(0, semanasDeCaja), 0)} semanas de gastos. Un negocio nuevo tarda meses en vender lo suficiente: conviene tener al menos ${SEMANAS_COLCHON} semanas (3 meses) de colchón. Podés poner más plata, sumar amigos y familia, pedir un préstamo o elegir algo más chico.`;
    }
  }
  return {
    ok,
    gastoSemanal,
    semanasDeCaja,
    ...(aviso ? { aviso } : {}),
    motivo,
    inversion,
    compromisos,
    cajaInicial: caja,
    pasos,
  };
}

/**
 * Cuánto llega a bajar la caja en el arranque si a la empresa le sobrara plata (en una copia): es lo que hace
 * falta tener al fundar para no quedarse sin caja antes de empezar a vender (y unas semanas más). Null si con
 * plata de sobra tampoco vende en el horizonte: ahí no hay una cifra honesta para dar.
 */
function caidaDeCaja(p0: EstadoPartida, c: ConfigEmpresa, horizonte: number): Centavos | null {
  const p = clonarPartida(p0);
  let e: Empresa;
  try {
    e = fundarEmpresa(p, c).empresa;
  } catch {
    return null;
  }
  const sobra = desdeUSD(p, e.pais, 200_000_000, 'servicios');
  mover(e.libro, p.semana, 'Plata de prueba (solo para la previsión)', 'caja', 'capital', sobra);
  const inicio = e.libro.saldos.caja;
  let minima = inicio;
  let hasta = horizonte;
  for (let i = 0; i < hasta && e.estado === 'operando'; i++) {
    semanaEnEstado(p);
    minima = Math.min(minima, e.libro.saldos.caja);
    if (e.primeraVenta != null && hasta === horizonte && !familiaDe(e).previsionHastaCobrar) hasta = Math.min(horizonte, i + 9);
  }
  if (e.primeraVenta == null) return null;
  return inicio - minima;
}

export function fundarEmpresa(p: EstadoPartida, c: ConfigEmpresa): { empresa: Empresa; diario: string[] } {
  const motivo = validarEmpresa(p, c);
  if (motivo) throw new Error(motivo);
  const f = p.fundador;
  const rubro = RUBROS[c.rubro];
  const e: Empresa = {
    id: nuevoId(p, 'e'),
    nombre: c.nombre.trim(),
    logo: c.logo,
    familia: rubro.familia,
    rubro: c.rubro,
    nicho: c.nicho ?? rubro.nicho,
    modelo: c.modelo,
    cliente: c.cliente,
    segmento: c.segmento,
    pais: f.pais,
    ciudad: c.ciudad,
    sociedad: c.sociedad,
    semanaFundacion: p.semana,
    estado: 'operando',
    libro: crearLibro(),
    historial: [],
    equipo: crearEquipo({ rubro: c.rubro }),
    marketing: crearMarketing({ rubro: c.rubro }),
    financiamiento: crearFinanciamiento(p, f.nombre),
    mercados: [],
    politicas: { sueldoFundador: Math.max(0, redondear(c.sueldoFundador ?? 0)), indexarPrecios: true, fundadorEnOperacion: true },
    mora: { vencido: 0, semanas: 0 },
    tesoreria: { aPagar: [], aCobrar: [] },
    bienes: [],
    quebrantos: 0,
    primeraVenta: null,
    operacion: undefined as unknown as EstadoOperacion,
  };
  const fam = familiaDe(e);
  e.operacion = fam.crearOperacion(p, e, p.azar.operacion, { ciudadId: c.ciudad, nicho: c.nicho, ubicacion: c.ubicacion, mesas: c.mesas, habitaciones: c.habitaciones, formato: c.formato });
  p.empresas.push(e);
  // Capital.
  const aporte = redondear(c.aporte);
  f.caja -= aporte;
  f.mes.otros -= aporte;
  e.financiamiento.accionistas[0].aportado = aporte;
  mover(e.libro, p.semana, 'Aporte de capital inicial', 'caja', 'capital', aporte, 'financiacion');
  if (c.amigos && c.amigos.monto > 0) {
    const oferta = evaluarAmigosFamilia(p, e, redondear(c.amigos.monto), c.amigos.fraccion, valuacionInicial(p, aporte));
    if (!oferta.aceptan) throw Object.assign(new Error(`Amigos y familia: ${oferta.motivo}`), { fraccionMinimaAmigos: oferta.fraccionMinima });
    cerrarAmigosFamilia(p, e, redondear(c.amigos.monto), oferta);
  }
  if (c.prestamo && c.prestamo.monto > 0) {
    const ev = evaluarPrestamo(p, e, redondear(c.prestamo.monto), c.prestamo.plazoMeses, c.prestamo.garantiaPersonal);
    if (!ev.aprobado) throw Object.assign(new Error(`Banco: ${ev.motivo}`), { montoMaximoPrestamo: ev.montoMaximo });
    otorgarPrestamo(p, e, redondear(c.prestamo.monto), c.prestamo.plazoMeses, c.prestamo.garantiaPersonal, p.azar.nombres);
  }
  // Alta de la sociedad e inversiones iniciales.
  const soc = PAISES[e.pais].sociedades.find((s) => s.id === c.sociedad)!;
  gastar(p, e, 'gastosGenerales', localHoy(p, e.pais, soc.costoAlta), `Alta de la sociedad (${soc.nombre})`, { iva: true });
  const antes = e.libro.diario.length;
  fam.inversionInicial(p, e);
  const moneda = monedaDe(e.pais);
  const diario = e.libro.diario.slice(antes).map((a) => {
    const monto = a.lineas.reduce((t, l) => t + Math.max(0, l.monto), 0);
    const contado = -a.lineas.filter((l) => l.cuenta === 'caja').reduce((t, l) => t + l.monto, 0);
    return monto > contado && contado >= 0
      ? `${a.concepto}: ${formatoMoneda(monto, moneda)} en total; ahora se pagan ${formatoMoneda(contado, moneda)} y el resto en cuotas.`
      : `${a.concepto}: ${formatoMoneda(monto, moneda)}.`;
  });
  f.empresasFundadas++;
  f.trabajo = null;
  agregarNoticias(p, [
    {
      tipo: 'empresa',
      titulo: `Fundaste ${e.nombre}`,
      texto: `${rubro.nombre} en ${ciudad(e.pais, c.ciudad).nombre}. Caja inicial: ${formatoMoneda(e.libro.saldos.caja, monedaDe(e.pais))}. ${soc.semanasAlta > 1 ? `El alta de la sociedad tarda unas ${soc.semanasAlta} semanas, pero ya podés ir armando el equipo.` : ''}`,
      frena: false,
    },
  ]);
  return { empresa: e, diario };
}

// ---------------- Acciones ----------------

export type Accion =
  | { tipo: 'fundarEmpresa'; config: ConfigEmpresa }
  | { tipo: 'sueldoFundador'; empresaId: string; monto: number }
  | { tipo: 'politicas'; empresaId: string; indexarPrecios?: boolean; fundadorEnOperacion?: boolean; adelantarCobros?: boolean }
  | { tipo: 'adelantarCobros'; empresaId: string; monto: number }
  | { tipo: 'presupuestoMarketing'; empresaId: string; canal: string; monto: number }
  | { tipo: 'area'; empresaId: string; area: string; objetivo?: number; nivelSueldo?: number; capacitacion?: boolean }
  | { tipo: 'horasExtra'; empresaId: string; semanas: number }
  | { tipo: 'buscarCandidatos'; empresaId: string; cargo: string }
  | { tipo: 'ofrecerPuesto'; empresaId: string; candidatoId: string; sueldo: number; opciones: number }
  | { tipo: 'despedirEjecutivo'; empresaId: string; ejecutivoId: string }
  | { tipo: 'sueldoEjecutivo'; empresaId: string; ejecutivoId: string; sueldo: number }
  | { tipo: 'pedirPrestamo'; empresaId: string; monto: number; plazoMeses: number; garantiaPersonal: boolean }
  | { tipo: 'cancelarPrestamo'; empresaId: string; prestamoId: string }
  | { tipo: 'amigosFamilia'; empresaId: string; monto: number; fraccion: number }
  | { tipo: 'aporteFundador'; empresaId: string; monto: number }
  | { tipo: 'poolOpciones'; empresaId: string; fraccion: number }
  | { tipo: 'dividendos'; empresaId: string; monto: number }
  | { tipo: 'cerrarEmpresa'; empresaId: string }
  | { tipo: 'responderEvento'; eventoId: string; opcionId: string }
  | { tipo: 'buscarTrabajo' }
  | { tipo: 'bolsa'; operacion: 'comprar' | 'vender'; empresaId: string; acciones: number }
  | { tipo: 'dejarTrabajo' }
  | { tipo: 'patrimonio'; accion: AccionPatrimonio }
  | { tipo: 'holding'; empresaId: string; accion: AccionHolding }
  | { tipo: 'comprarEmpresa'; accion: AccionCompra }
  | { tipo: 'familia'; empresaId: string; accion: Record<string, unknown> }
  | { tipo: 'financiamiento'; empresaId: string; accion: AccionFinanciamiento };

/** Tus inversiones personales (Fase 5). Los montos van en tu moneda, en centavos. */
export type AccionPatrimonio =
  | { tipo: 'plazoFijo'; monto: number; semanas: number; renovar: boolean }
  | { tipo: 'renovar'; id: string; renovar: boolean }
  | { tipo: 'bono'; bonoId: string; monto: number }
  | { tipo: 'oro'; monto: number }
  | { tipo: 'inmueble'; inmuebleId: string }
  | { tipo: 'vender'; id: string; parte?: number }
  | { tipo: 'cancelarVenta'; id: string }
  | { tipo: 'tomarPrestamo'; monto: number }
  | { tipo: 'devolverPrestamo'; monto: number }
  | { tipo: 'comprarLujo'; lujoId: string }
  | { tipo: 'venderLujo'; id: string }
  | { tipo: 'invertirStartup'; startupId: string; montoUSD: number }
  | { tipo: 'invertirFondo'; startupId: string; montoUSD: number }
  | { tipo: 'venderStartup'; startupId: string }
  | { tipo: 'levantarFondo'; metaUSD: number }
  | { tipo: 'fondoAutomatico'; fondoId: string; automatico: boolean };

/** Comprar empresas privadas (Fase 6). Montos en la moneda de la empresa, en centavos. */
export type AccionCompra =
  | { tipo: 'revisar'; empresaId: string }
  | { tipo: 'ofertar'; empresaId: string; precio: number; deuda: number; earnout: number; acciones?: number; accionesDe?: string; socio?: number }
  | { tipo: 'aceptarContraoferta'; empresaId: string }
  | { tipo: 'opa'; empresaId: string; prima: number; deuda: number }
  | { tipo: 'competidor'; empresaId: string; mercadoId: string; competidorId: string }
  | { tipo: 'fusionar'; empresaId: string; conId: string };

/** Tu holding: delegar la empresa que manejás en un gerente y fijar el rumbo de las que ya delegaste. */
export type AccionHolding =
  | ({ tipo: 'delegar'; candidato: number } & RumboGerencia)
  | ({ tipo: 'rumbo' } & RumboGerencia)
  | { tipo: 'cambiarGerente'; candidato: number }
  | { tipo: 'vender' }
  | { tipo: 'aportar'; monto: number };

function accionHolding(p: EstadoPartida, empresaId: string, a: AccionHolding): ResultadoAccion & { sucesos?: Suceso[] } {
  const e = p.empresas.find((x) => x.id === empresaId);
  if (!e) return { ok: false, mensaje: 'No encontré esa empresa.' };
  const rumbo = (x: RumboGerencia): RumboGerencia => ({ objetivo: x.objetivo, presupuesto: x.presupuesto, riesgo: x.riesgo, reparto: esNumero(x.reparto) ? x.reparto : -1 });
  switch (a.tipo) {
    case 'delegar':
      return delegarEmpresa(p, e, a.candidato, rumbo(a));
    case 'rumbo':
      return cambiarRumbo(e, rumbo(a));
    case 'cambiarGerente':
      return cambiarGerente(p, e, a.candidato);
    case 'vender':
      return venderDelHolding(p, e);
    case 'aportar':
      return esNumero(a.monto) ? aportarHolding(p, e, Math.round(a.monto)) : { ok: false, mensaje: 'Monto inválido.' };
    default:
      return { ok: false, mensaje: 'Acción desconocida.' };
  }
}

function accionPatrimonio(p: EstadoPartida, a: AccionPatrimonio): ResultadoAccion {
  const montoOk = (x: unknown) => esNumero(x) && x > 0;
  switch (a.tipo) {
    case 'plazoFijo':
      return montoOk(a.monto) ? invertirPlazoFijo(p, a.monto, a.semanas, !!a.renovar) : { ok: false, mensaje: 'Monto inválido.' };
    case 'renovar':
      return cambiarRenovacion(p, a.id, !!a.renovar);
    case 'bono':
      return montoOk(a.monto) ? comprarBono(p, a.bonoId, a.monto) : { ok: false, mensaje: 'Monto inválido.' };
    case 'oro':
      return montoOk(a.monto) ? comprarOro(p, a.monto) : { ok: false, mensaje: 'Monto inválido.' };
    case 'inmueble':
      return comprarInmueble(p, a.inmuebleId);
    case 'vender':
      return venderInversion(p, a.id, a.parte === undefined ? 1 : esNumero(a.parte) ? a.parte : -1);
    case 'cancelarVenta':
      return cancelarVentaInmueble(p, a.id);
    case 'tomarPrestamo':
      return montoOk(a.monto) ? tomarPrestamoAcciones(p, a.monto) : { ok: false, mensaje: 'Monto inválido.' };
    case 'devolverPrestamo':
      return montoOk(a.monto) ? devolverPrestamoAcciones(p, a.monto) : { ok: false, mensaje: 'Monto inválido.' };
    case 'comprarLujo':
      return comprarLujo(p, a.lujoId);
    case 'venderLujo':
      return venderLujo(p, a.id);
    case 'invertirStartup':
      return montoOk(a.montoUSD) ? invertirEnStartup(p, a.startupId, a.montoUSD) : { ok: false, mensaje: 'Monto inválido.' };
    case 'invertirFondo':
      return montoOk(a.montoUSD) ? invertirConFondo(p, a.startupId, a.montoUSD) : { ok: false, mensaje: 'Monto inválido.' };
    case 'venderStartup':
      return venderStartup(p, a.startupId);
    case 'levantarFondo':
      return montoOk(a.metaUSD) ? levantarFondo(p, p.azar.startups, a.metaUSD) : { ok: false, mensaje: 'Monto inválido.' };
    case 'fondoAutomatico':
      return cambiarAutomatico(p, a.fondoId, !!a.automatico);
    default:
      return { ok: false, mensaje: 'Acción desconocida.' };
  }
}

export interface ResultadoAccion {
  ok: boolean;
  mensaje: string;
  pasos?: string[];
}

function esNumero(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}


/** Aplica una decisión sobre el estado (lo modifica). Usada por aplicarAccion y por los bots. */
export function aplicarEnEstado(p: EstadoPartida, a: Accion): ResultadoAccion {
  if (a.tipo === 'fundarEmpresa') {
    const prev = preverFundacion(p, a.config);
    if (!prev.ok) return { ok: false, mensaje: prev.motivo, pasos: prev.pasos };
    const { empresa } = fundarEmpresa(p, a.config);
    return { ok: true, mensaje: `¡Fundaste ${empresa.nombre}!`, pasos: prev.pasos };
  }
  if (a.tipo === 'responderEvento') {
    const ev = p.pendientes.find((x) => x.id === a.eventoId);
    const r = responderEvento(p, a.eventoId, a.opcionId, p.azar.eventos);
    if (r.sucesos && r.sucesos.length > 0) agregarNoticias(p, r.sucesos, ev?.empresaId ?? undefined);
    return { ok: r.ok, mensaje: r.mensaje };
  }
  if (a.tipo === 'bolsa') {
    if (!esNumero(a.acciones)) return { ok: false, mensaje: 'Cantidad inválida.' };
    return a.operacion === 'comprar' ? comprarAcciones(p, a.empresaId, a.acciones) : venderAcciones(p, a.empresaId, a.acciones);
  }
  if (a.tipo === 'patrimonio') {
    const r = accionPatrimonio(p, a.accion);
    return r;
  }
  if (a.tipo === 'comprarEmpresa') {
    const c = a.accion;
    const r = c.tipo === 'revisar' ? revisarEmpresa(p, c.empresaId) : c.tipo === 'ofertar' ? ofertarEmpresa(p, c.empresaId, { precio: c.precio, deuda: c.deuda, earnout: c.earnout, acciones: c.acciones, accionesDe: c.accionesDe, socio: c.socio }) : c.tipo === 'aceptarContraoferta' ? aceptarContraoferta(p, c.empresaId) : c.tipo === 'opa' ? lanzarOPA(p, c.empresaId, c.prima, c.deuda) : c.tipo === 'competidor' ? comprarCompetidor(p, c.empresaId, c.mercadoId, c.competidorId) : c.tipo === 'fusionar' ? fusionar(p, c.empresaId, c.conId) : { ok: false, mensaje: 'Acción desconocida.' };
    if (r.ok && r.sucesos) agregarNoticias(p, r.sucesos, c.tipo === 'competidor' ? c.empresaId : undefined);
    return r;
  }
  if (a.tipo === 'holding') {
    const r = accionHolding(p, a.empresaId, a.accion);
    if (r.ok && r.sucesos) agregarNoticias(p, r.sucesos, a.empresaId);
    return r;
  }
  if (a.tipo === 'buscarTrabajo') {
    if (empresasActivas(p).length > 0) return { ok: false, mensaje: 'Mientras manejás tu empresa no podés tener otro trabajo de tiempo completo.' };
    if (p.fundador.trabajo) return { ok: false, mensaje: 'Ya tenés trabajo.' };
    p.fundador.trabajo = trabajoPosible(p);
    return { ok: true, mensaje: `Conseguiste trabajo en ${p.fundador.trabajo.puesto.toLowerCase()}. Cobrás a fin de mes.` };
  }
  if (a.tipo === 'dejarTrabajo') {
    p.fundador.trabajo = null;
    return { ok: true, mensaje: 'Dejaste tu trabajo.' };
  }
  const e = p.empresas.find((x) => x.id === a.empresaId);
  if (!e) return { ok: false, mensaje: 'Empresa desconocida.' };
  if (e.estado !== 'operando') return { ok: false, mensaje: 'Esa empresa ya no opera.' };
  const moneda = monedaDe(e.pais);
  switch (a.tipo) {
    case 'sueldoFundador': {
      if (!esNumero(a.monto) || a.monto < 0) return { ok: false, mensaje: 'Monto inválido.' };
      const ap = aprobacion(p, e, 'sueldo', { monto: redondear(a.monto), anterior: e.politicas.sueldoFundador });
      if (ap && !ap.aprobado) return { ok: false, mensaje: ap.texto };
      e.politicas.sueldoFundador = redondear(a.monto);
      return { ok: true, mensaje: `Tu sueldo bruto pasa a ser ${formatoMoneda(e.politicas.sueldoFundador, moneda)} por mes.${ap ? ` ${ap.texto}` : ''}` };
    }
    case 'politicas':
      if (typeof a.indexarPrecios === 'boolean') e.politicas.indexarPrecios = a.indexarPrecios;
      if (typeof a.fundadorEnOperacion === 'boolean') e.politicas.fundadorEnOperacion = a.fundadorEnOperacion;
      if (typeof a.adelantarCobros === 'boolean') e.politicas.adelantarCobros = a.adelantarCobros;
      return { ok: true, mensaje: 'Listo.' };
    case 'adelantarCobros': {
      const ad = adelantable(p, e);
      if (ad.neto <= 0) return { ok: false, mensaje: 'Tus clientes no te deben nada que se pueda adelantar.' };
      const buscado = Number.isFinite(a.monto) && a.monto > 0 ? Math.min(redondear(a.monto), ad.neto) : ad.neto;
      const entro = adelantarCobros(p, e, buscado);
      return { ok: true, mensaje: `El banco te adelantó ${formatoMoneda(entro, monedaDe(e.pais))} de lo que te deben tus clientes, cobrándote ${formatoPorcentaje(ad.tasa)} anual más ${formatoPorcentaje(COMISION_ADELANTO, 1)} de comisión.` };
    }
    case 'presupuestoMarketing': {
      if (!(a.canal in e.marketing.presupuestos)) return { ok: false, mensaje: 'Canal desconocido.' };
      if (!esNumero(a.monto) || a.monto < 0) return { ok: false, mensaje: 'Monto inválido.' };
      e.marketing.presupuestos[a.canal] = redondear(a.monto);
      return { ok: true, mensaje: 'Presupuesto actualizado.' };
    }
    case 'area': {
      const ar = e.equipo.areas.find((x) => x.id === a.area);
      if (!ar) return { ok: false, mensaje: 'Área desconocida.' };
      const auto = esNumero(a.objetivo) ? familiaDe(e).areaAutomatica?.(e, ar.id) : null;
      if (auto) return { ok: false, mensaje: auto };
      const piso = esNumero(a.nivelSueldo) ? familiaDe(e).sueldoMinimoArea?.(e, ar.id) : null;
      if (piso && esNumero(a.nivelSueldo) && a.nivelSueldo < piso.minimo - 1e-9) return { ok: false, mensaje: piso.motivo };
      const tope = esNumero(a.objetivo) ? familiaDe(e).maximoArea?.(e, ar.id) : null;
      if (tope && esNumero(a.objetivo) && Math.round(a.objetivo) > tope.maximo) {
        ar.objetivo = tope.maximo;
        return { ok: false, mensaje: tope.motivo };
      }
      if (esNumero(a.objetivo)) ar.objetivo = Math.round(limitar(a.objetivo, 0, 2000));
      if (esNumero(a.nivelSueldo)) ar.nivelSueldo = limitar(a.nivelSueldo, 0.7, 1.6);
      if (typeof a.capacitacion === 'boolean') ar.capacitacion = a.capacitacion;
      return { ok: true, mensaje: 'Área actualizada.' };
    }
    case 'horasExtra':
      e.equipo.horasExtra = Math.round(limitar(esNumero(a.semanas) ? a.semanas : 0, 0, 8));
      return { ok: true, mensaje: e.equipo.horasExtra > 0 ? `Horas extra por ${e.equipo.horasExtra} semanas: más capacidad, sueldos +25% y la moral baja.` : 'Sin horas extra.' };
    case 'buscarCandidatos': {
      if (!RUBROS[e.rubro].cargos.some((c) => c.id === a.cargo)) return { ok: false, mensaje: 'Cargo desconocido.' };
      const costo = localHoy(p, e.pais, PAISES[e.pais].sueldos.administrativo * 0.5);
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: 'No hay caja para pagar la búsqueda.' };
      gastar(p, e, 'gastosGenerales', costo, 'Búsqueda de personal (consultora)', { iva: true });
      const nuevos = buscarCandidatos(p, e, a.cargo, p.azar.nombres);
      return { ok: true, mensaje: `Aparecieron ${nuevos.length} candidatos. La búsqueda costó ${formatoMoneda(costo, moneda)}.` };
    }
    case 'ofrecerPuesto': {
      if (!esNumero(a.sueldo) || a.sueldo <= 0) return { ok: false, mensaje: 'Sueldo inválido.' };
      const r = ofrecerPuesto(p, e, a.candidatoId, redondear(a.sueldo), esNumero(a.opciones) ? limitar(a.opciones, 0, 0.1) : 0, p.azar.equipo);
      return { ok: r.acepta, mensaje: r.texto };
    }
    case 'despedirEjecutivo': {
      const x = e.equipo.ejecutivos.find((y) => y.id === a.ejecutivoId);
      if (!x) return { ok: false, mensaje: 'No existe.' };
      const costo = salidaEjecutivo(p, e, x, true);
      return { ok: true, mensaje: `${x.nombre} deja la empresa. Indemnización: ${formatoMoneda(costo, moneda)}.` };
    }
    case 'sueldoEjecutivo': {
      const x = e.equipo.ejecutivos.find((y) => y.id === a.ejecutivoId);
      if (!x || !esNumero(a.sueldo) || a.sueldo <= 0) return { ok: false, mensaje: 'Datos inválidos.' };
      if (a.sueldo < x.sueldo) {
        x.moral = limitar(x.moral - 25, 0, 100);
        x.lealtad = limitar(x.lealtad - 15, 0, 100);
      }
      x.sueldo = redondear(a.sueldo);
      return { ok: true, mensaje: `Nuevo sueldo de ${x.nombre}: ${formatoMoneda(x.sueldo, moneda)}.` };
    }
    case 'pedirPrestamo': {
      if (!esNumero(a.monto) || !esNumero(a.plazoMeses)) return { ok: false, mensaje: 'Datos inválidos.' };
      const apr = aprobacion(p, e, 'prestamo', { monto: redondear(a.monto) });
      if (apr && !apr.aprobado) return { ok: false, mensaje: apr.texto };
      const ev = evaluarPrestamo(p, e, redondear(a.monto), a.plazoMeses, !!a.garantiaPersonal);
      if (!ev.aprobado) {
        e.financiamiento.ultimoRechazo = p.semana;
        return { ok: false, mensaje: ev.motivo, pasos: ev.pasos };
      }
      const pr = otorgarPrestamo(p, e, redondear(a.monto), a.plazoMeses, !!a.garantiaPersonal, p.azar.nombres);
      return { ok: true, mensaje: `${pr.banco} te prestó ${formatoMoneda(pr.capitalInicial, moneda)} al ${formatoPorcentaje(pr.tasaAnual)} anual. Cuota: ${formatoMoneda(pr.cuotaMensual, moneda)} por mes.`, pasos: ev.pasos };
    }
    case 'cancelarPrestamo': {
      const err = cancelarPrestamo(p, e, a.prestamoId);
      return err ? { ok: false, mensaje: err } : { ok: true, mensaje: 'Préstamo cancelado.' };
    }
    case 'amigosFamilia': {
      if (!esNumero(a.monto) || !esNumero(a.fraccion)) return { ok: false, mensaje: 'Datos inválidos.' };
      const apa = aprobacion(p, e, 'acciones');
      if (apa && !apa.aprobado) return { ok: false, mensaje: apa.texto };
      const ref = valuacion(p, e).valor;
      const oferta = evaluarAmigosFamilia(p, e, redondear(a.monto), a.fraccion, ref);
      if (!oferta.aceptan) return { ok: false, mensaje: oferta.motivo, pasos: oferta.pasos };
      cerrarAmigosFamilia(p, e, redondear(a.monto), oferta);
      return { ok: true, mensaje: `Tus amigos y familia pusieron ${formatoMoneda(redondear(a.monto), moneda)}. Ahora tenés el ${formatoPorcentaje(porcentajeFundador(e))} de la empresa.`, pasos: oferta.pasos };
    }
    case 'aporteFundador': {
      if (!esNumero(a.monto) || a.monto <= 0) return { ok: false, mensaje: 'Monto inválido.' };
      if (a.monto > p.fundador.caja) return { ok: false, mensaje: 'No tenés tanta plata personal.' };
      const apf = aprobacion(p, e, 'acciones');
      if (apf && !apf.aprobado) return { ok: false, mensaje: apf.texto };
      const ref = valuacion(p, e).valor;
      const r = hacerAporteFundador(p, e, redondear(a.monto), ref);
      return { ok: true, mensaje: `Pusiste ${formatoMoneda(r.monto, moneda)} y recibiste ${formatoNumero(r.accionesNuevas)} acciones nuevas. Tenés el ${formatoPorcentaje(porcentajeFundador(e))}.` };
    }
    case 'poolOpciones': {
      if (!esNumero(a.fraccion) || a.fraccion <= 0 || a.fraccion > 0.25) return { ok: false, mensaje: 'El pool tiene que ser entre 1% y 25%.' };
      const app = aprobacion(p, e, 'acciones');
      if (app && !app.aprobado) return { ok: false, mensaje: app.texto };
      const r = ampliarPool(p, e, a.fraccion);
      return { ok: r.nuevas > 0, mensaje: r.texto };
    }
    case 'dividendos': {
      if (!esNumero(a.monto) || a.monto <= 0) return { ok: false, mensaje: 'Monto inválido.' };
      const monto = redondear(a.monto);
      const max = Math.min(gananciasDistribuibles(e), Math.max(0, e.libro.saldos.caja));
      if (e.mora.vencido > 0) return { ok: false, mensaje: 'No se pueden repartir dividendos con pagos atrasados.' };
      if (monto > max) return { ok: false, mensaje: `Como máximo podés repartir ${formatoMoneda(max, moneda)}: las ganancias acumuladas (sin contar el capital) y la caja disponible.` };
      const apd = aprobacion(p, e, 'dividendos');
      if (apd && !apd.aprobado) return { ok: false, mensaje: apd.texto };
      return repartirDividendos(p, e, monto);
    }
    case 'cerrarEmpresa': {
      const apc = aprobacion(p, e, 'cierre');
      if (apc && !apc.aprobado) return { ok: false, mensaje: apc.texto };
      const sucesos = cerrarOQuebrar(p, e, false);
      return { ok: true, mensaje: sucesos.map((s) => s.texto).join(' ') };
    }
    case 'familia': {
      const r = familiaDe(e).accion(p, e, a.accion ?? {}, p.azar.operacion);
      return r;
    }
    case 'financiamiento': {
      const r = accionFinanciamiento(p, e, a.accion);
      if (r.sucesos && r.sucesos.length > 0) agregarNoticias(p, r.sucesos, e.id);
      return { ok: r.ok, mensaje: r.mensaje, ...(r.pasos ? { pasos: r.pasos } : {}) };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

function repartirDividendos(p: EstadoPartida, e: Empresa, monto: Centavos): ResultadoAccion {
  const moneda = monedaDe(e.pais);
  const tasa = PAISES[e.pais].impuestos.dividendos;
  const reparto = repartoEntreAccionistas(e, monto);
  registrar(e.libro, p.semana, 'Dividendos', [
    { cuenta: 'resultadosAcumulados', monto },
    { cuenta: 'caja', monto: -monto },
  ], 'financiacion');
  dividendoCotizada(p, e, monto);
  let tuyo = 0;
  for (const r of reparto) {
    if (r.tipo !== 'fundador') continue;
    tuyo = redondear(r.monto * (1 - tasa));
    p.fundador.caja += tuyo;
    p.fundador.mes.dividendosNetos += tuyo;
    p.fundador.ingresosAcumulados += tuyo;
  }
  const otros = reparto.filter((r) => r.tipo === 'amigosFamilia').reduce((s, r) => s + r.monto, 0);
  if (otros > 0) p.fundador.relacionAmigos = limitar(p.fundador.relacionAmigos + 5, 0, 100);
  return {
    ok: true,
    mensaje: `Se repartieron ${formatoMoneda(monto, moneda)}. Te tocan ${formatoMoneda(tuyo, moneda)} después del ${formatoPorcentaje(tasa, 0)} de impuesto a los dividendos.`,
  };
}

/**
 * Copia la partida entera (el motor no toca el estado que recibe). Los historiales de precios de la bolsa son listas
 * largas de números: se copian aparte con slice, que es mucho más rápido que la copia general.
 */
export function clonarPartida(p0: EstadoPartida): EstadoPartida {
  const series = [...p0.bolsa.empresas, ...p0.bolsa.indices];
  const guardados = series.map((x) => x.historial);
  for (const x of series) x.historial = [];
  try {
    const p = structuredClone(p0);
    const nuevas = [...p.bolsa.empresas, ...p.bolsa.indices];
    nuevas.forEach((x, i) => { x.historial = guardados[i].slice(); });
    return p;
  } finally {
    series.forEach((x, i) => { x.historial = guardados[i]; });
  }
}

/** Aplica una decisión sobre una copia del estado (no toca el original). */
export function aplicarAccion(p0: EstadoPartida, a: Accion): { estado: EstadoPartida; resultado: ResultadoAccion } {
  const p = clonarPartida(p0);
  const resultado = aplicarEnEstado(p, a);
  if (!resultado.ok) return { estado: p0, resultado };
  return { estado: p, resultado };
}

// ---------------- Cierre y quiebra ----------------

function cerrarOQuebrar(p: EstadoPartida, e: Empresa, quiebra: boolean): Suceso[] {
  const f = p.fundador;
  const moneda = monedaDe(e.pais);
  const amigos = e.financiamiento.accionistas.some((x) => x.tipo === 'amigosFamilia' && x.acciones > 0);
  const r = liquidar(p, e, quiebra, familiaDe(e).costoCierre(p, e));
  for (const a of e.equipo.areas) {
    a.personas = [];
    a.vacantes = [];
    a.objetivo = 0;
  }
  e.equipo.ejecutivos = [];
  e.equipo.candidatos = [];
  e.estado = quiebra ? 'quebrada' : 'cerrada';
  e.semanaFin = p.semana;
  e.motivoFin = quiebra ? 'Quiebra' : 'Cierre voluntario';
  p.pendientes = p.pendientes.filter((x) => x.empresaId !== e.id);
  if (quiebra) {
    f.quiebras++;
    f.reputacion = limitar(f.reputacion - 15, 0, 100);
    if (amigos) f.relacionAmigos = limitar(f.relacionAmigos - 30, 0, 100);
  } else if (amigos && r.alFundador <= 0) {
    f.relacionAmigos = limitar(f.relacionAmigos - 10, 0, 100);
  }
  return [
    {
      tipo: 'alerta',
      titulo: quiebra ? `${e.nombre} quebró` : `Cerraste ${e.nombre}`,
      texto: `${quiebra ? 'La empresa no pudo pagar sus deudas y un juez ordenó liquidarla.' : 'Se vendió todo lo que tenía la empresa y se pagaron las deudas.'}${r.cobradoAlFundador > 0 ? ` Por tu garantía personal te reclamaron ${formatoMoneda(r.cobradoAlFundador, moneda)}.` : ''} La partida sigue: podés fundar otra empresa o buscar trabajo.`,
      frena: true,
      pasos: r.pasos,
    },
  ];
}

function debeQuebrar(e: Empresa): string | null {
  if (e.mora.semanas >= 10 && e.mora.vencido > 0) return 'Más de dos meses sin poder pagar sus deudas.';
  if (e.financiamiento.prestamos.some((x) => x.cuotasImpagas >= 3)) return 'El banco pidió la quiebra por tres cuotas impagas.';
  // Quien maneja plata de clientes (pagos, bancos) no puede seguir con el patrimonio negativo: el regulador la cierra.
  if (e.operacion.tipo === 'fintech' && e.operacion.semanasPatrimonioNegativo >= 26) return 'El regulador la cerró: llevaba seis meses con el patrimonio negativo y manejando plata de clientes.';
  return null;
}

// ---------------- Avanzar el tiempo ----------------

function agregarNoticias(p: EstadoPartida, sucesos: Suceso[], empresaId?: string): void {
  for (const s of sucesos) {
    p.contador++;
    p.noticias.push({ id: `n${p.contador}`, semana: p.semana, titulo: s.titulo, texto: s.texto, tipo: s.tipo, empresaId, ...(s.pasos ? { pasos: s.pasos } : {}) });
  }
  if (p.noticias.length > MAX_NOTICIAS) p.noticias.splice(0, p.noticias.length - MAX_NOTICIAS);
}

/** Empresas donde tenés acciones (la que manejás y las que siguen sin vos). */
export function empresasConAcciones(p: EstadoPartida): Empresa[] {
  return p.empresas.filter((e) => e.estado === 'operando' || e.estado === 'sinVos');
}

/** Variables para los logros: las de la empresa, más algunas de toda la partida. */
function variablesLogros(p: EstadoPartida, e: Empresa): Record<string, number> {
  const v: Record<string, number> = { ...variablesEmpresa(p, e), ...familiaDe(e).indicadores(p, e) };
  const ult = e.historial.slice(-12);
  v.ventasAnioUSD = aUSD(p, e.pais, estadoResultados(sumarMovimientos(ult)).ventas) * (ult.length > 0 ? 12 / ult.length : 0);
  if (ult.length < 12) v.ventasAnioUSD = aUSD(p, e.pais, estadoResultados(sumarMovimientos(ult)).ventas);
  let racha = 0;
  for (let i = e.historial.length - 1; i >= 0; i--) {
    if (estadoResultados(e.historial[i].movimientos).resultadoNeto > 0) racha++;
    else break;
  }
  v.mesesGanando = racha;
  v.sucursales = e.operacion.tipo === 'hogar' ? e.operacion.sucursales.filter((s) => s.estado === 'operando').length : 0;
  const op = e.operacion;
  v.locales = op.tipo === 'gastronomia' || op.tipo === 'rapida' || op.tipo === 'super' || op.tipo === 'ropa' ? (op.locales as { estado: string }[]).filter((l) => l.estado === 'abierto').length : 0;
  v.cotiza = e.financiamiento.cotizacion ? 1 : 0;
  return v;
}

/** Variables personales de los logros (valen aunque no tengas empresa). */
function variablesPersonales(p: EstadoPartida): Record<string, number> {
  const puesto = p.magnates?.tuPuesto ?? null;
  return { patrimonioFundadorUSD: aUSD(p, p.fundador.pais, patrimonioNeto(p)), rankingInvertido: puesto === null ? 0 : 101 - puesto };
}

function revisarLogros(p: EstadoPartida): Suceso[] {
  const sucesos: Suceso[] = [];
  const personales = variablesPersonales(p);
  const fuentes: { v: Record<string, number>; rubro: string | null }[] = empresasActivas(p).map((e) => ({ v: { ...variablesLogros(p, e), ...personales }, rubro: e.rubro }));
  if (fuentes.length === 0) fuentes.push({ v: personales, rubro: null });
  for (const { v, rubro } of fuentes) {
    for (const l of LOGROS) {
      if (p.logros.some((x) => x.id === l.id)) continue;
      if (l.rubros && (!rubro || !l.rubros.includes(rubro as RubroId))) continue;
      if ((v[l.variable] ?? 0) >= l.min) {
        p.logros.push({ id: l.id, semana: p.semana });
        sucesos.push({ tipo: 'logro', titulo: `Logro: ${l.nombre}`, texto: l.descripcion, frena: false });
      }
    }
  }
  return sucesos;
}

function alertasMensuales(e: Empresa): Suceso[] {
  const { meses, consumoMensual } = mesesDeCaja(e);
  if (meses < 3 && consumoMensual > 0) {
    return [
      {
        tipo: 'alerta',
        titulo: `${e.nombre}: quedan ${formatoNumero(meses, 1)} meses de caja`,
        texto: `La empresa consume ${formatoMoneda(consumoMensual, monedaDe(e.pais))} por mes. Opciones: bajar gastos, subir precios, pedir un préstamo, sumar socios o poner plata propia.`,
        frena: meses < 1.5,
      },
    ];
  }
  return [];
}

/** Una semana de simulación sobre el estado (lo modifica). */
export function semanaEnEstado(p: EstadoPartida): Suceso[] {
  const todos: Suceso[] = [];
  const f = fechaDe(p);
  // El clima de cada ciudad se simula siempre; la noticia solo aparece donde operás un negocio que lo siente.
  const tuyas = new Set<string>();
  for (const e of empresasActivas(p)) {
    if (e.familia === 'software') continue;
    tuyas.add(e.ciudad);
    for (const m of e.mercados) if (m.ciudadId) tuyas.add(m.ciudadId);
  }
  const clima = avanzarClima(p.mundo, f, p.azar.mundo).filter((s) => !s.ciudadId || tuyas.has(s.ciudadId));
  const mundo = [...avanzarEconomia(p.mundo, f, p.azar.mundo), ...clima, ...noticiasTecnologia(p, f)];
  // La bolsa: precios de la semana y, a fin de trimestre, resultados y dividendos (los tuyos se cobran).
  const bolsa = semanaBolsa(p.mundo, p.bolsa, f, p.azar.bolsa, new Set(p.fundador.cartera.map((x) => x.empresaId)));
  mundo.push(...bolsa.sucesos, ...cobrarDividendos(p, bolsa.dividendos));
  agregarNoticias(p, mundo);
  todos.push(...mundo);

  for (const e of empresasActivas(p)) {
    const s: Suceso[] = [];
    const fam = familiaDe(e);
    const carga = fam.sobrecarga(p, e);
    s.push(...semanaEquipo(p, e, p.azar.equipo, carga));
    semanaMarketing(p, e);
    s.push(...fam.semana(p, e, p.azar.operacion));
    tesoreriaSemanal(p, e);
    s.push(...semanaFinanciamiento(p, e));
    s.push(...semanaEventos(p, e, p.azar.eventos));
    if (f.esFinDeMes) {
      costosBolsaMes(p, e);
      s.push(...fam.cierreMes(p, e, p.azar.competidores));
      s.push(...cierreMensualFinanzas(p, e));
      if (f.esFinDeAnio) {
        s.push(...cierreAnualFinanzas(p, e));
        for (const a of e.equipo.areas) {
          a.altasAnio = 0;
          a.bajasAnio = 0;
          a.despidosAnio = 0;
        }
      }
      e.historial.push(cerrarMes(e.libro, p.semana, f.anio, f.mes, fam.indicadores(p, e)));
      if (e.historial.length > MAX_HISTORIAL) e.historial.splice(0, e.historial.length - MAX_HISTORIAL);
      s.push(...alertasMensuales(e));
    }
    s.push(...semanaDirectorio(p, e, f.esFinDeTrimestre));
    s.push(...semanaCotizada(p, e, f.esFinDeMes, f.esFinDeTrimestre));
    s.push(...semanaVidaBolsa(p, e, f.esFinDeMes));
    if (e.estado === 'operando' && debeQuebrar(e)) s.push(...cerrarOQuebrar(p, e, true));
    agregarNoticias(p, s, e.id);
    todos.push(...s);
  }

  if (f.esFinDeMes) {
    for (const e of p.empresas) {
      if (e.estado !== 'sinVos') continue;
      const s = [...mesExterna(p, e), ...mesHolding(p, e, f.esFinDeTrimestre), ...semanaCotizada(p, e, true, f.esFinDeTrimestre), ...semanaVidaBolsa(p, e, true)];
      agregarNoticias(p, s, e.id);
      todos.push(...s);
    }
  }

  const vencidos = vencerEventos(p, p.azar.eventos);
  agregarNoticias(p, vencidos);
  todos.push(...vencidos);

  const patrimonio = [...semanaPatrimonio(p), ...semanaStartups(p)];
  agregarNoticias(p, patrimonio);
  todos.push(...patrimonio);

  if (f.esFinDeMes) {
    const personales = [...mesPatrimonio(p, p.azar.patrimonio), ...mesLujos(p, p.azar.patrimonio, f.esFinDeAnio, () => patrimonioNeto(p)), ...mesStartups(p, p.azar.startups), ...mesMagnates(p, p.azar.magnates, () => patrimonioNeto(p), f.esFinDeTrimestre), ...mesMercadoEmpresas(p, p.azar.adquisiciones, f.esFinDeTrimestre), ...mesCompras(p, p.azar.adquisiciones), ...mesOfertasRecibidas(p, p.azar.adquisiciones), ...cierreMesFundador(p, () => patrimonioNeto(p)), ...revisarLogros(p)];
    agregarNoticias(p, personales);
    todos.push(...personales);
    // Con el mes ya cerrado en todos los libros, si algún país le saca ceros a su moneda, es ahora.
    const moneda = revisarCambioDeMoneda(p);
    agregarNoticias(p, moneda);
    todos.push(...moneda);
  }
  p.semana++;
  return todos;
}

/** Avanza una semana sobre una copia del estado, aplicando antes tus decisiones. */
export function avanzarSemana(p0: EstadoPartida, acciones: Accion[] = []): { estado: EstadoPartida; sucesos: Suceso[]; resultados: ResultadoAccion[] } {
  const p = clonarPartida(p0);
  const resultados = acciones.map((a) => aplicarEnEstado(p, a));
  const sucesos = semanaEnEstado(p);
  return { estado: p, sucesos, resultados };
}

/**
 * Avanza varias semanas seguidas. Frena antes si pasa algo que requiere tu decisión
 * (un evento urgente, una alerta grave) y devuelve cuántas semanas avanzó.
 */
export function avanzar(p0: EstadoPartida, semanas: number, frenar = true): { estado: EstadoPartida; sucesos: Suceso[]; semanas: number } {
  const p = clonarPartida(p0);
  const sucesos: Suceso[] = [];
  let n = 0;
  while (n < semanas) {
    const s = semanaEnEstado(p);
    sucesos.push(...s);
    n++;
    if (frenar && (s.some((x) => x.frena) || p.pendientes.some((x) => x.urgente))) break;
  }
  return { estado: p, sucesos, semanas: n };
}

export function textoSemana(p: EstadoPartida): string {
  return textoFecha(fechaDe(p));
}

/** Resumen de los movimientos de tu bolsillo (para el control de "plata que no sale de la nada"). */
export function controlFundador(p: EstadoPartida): Centavos {
  const m = p.fundador.mes;
  return m.cajaInicial + m.sueldoNeto + m.dividendosNetos - m.costoDeVida - m.intereses + m.otros + (m.inversiones ?? 0) + (m.rentas ?? 0) + (m.prestamos ?? 0) + (m.lujos ?? 0) - p.fundador.caja;
}

export { area, marcaVigente, mesesDeCaja, movimientosVacios, patrimonioEnEmpresas, patrimonioNeto, totalAcciones, valuacion };
