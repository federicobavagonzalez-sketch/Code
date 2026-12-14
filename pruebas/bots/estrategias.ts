// Bots: jugadores automáticos con estrategias fijas. Sirven para buscar errores (plata que aparece
// de la nada, balances que no cierran, números absurdos) y estrategias que ganen siempre.
// Deciden una vez por mes, como lo haría alguien que mira los números a fin de mes.

import { atenderOfertasPorVos } from './adquisiciones';
import { caja, estadoResultados, sumarMovimientos } from '../../src/motor/contabilidad/libro';
import { PAISES } from '../../src/datos/paises';
import { RUBRO_MARCA_ONLINE } from '../../src/datos/rubros/marca-online';
import { RUBRO_LICENCIAS } from '../../src/datos/rubros/licencias';
import { aUSD, desdeUSD, deUSD, empresasActivas, importadoUSD } from '../../src/motor/contexto';
import { area, personas, sueldoArea, totalPersonas } from '../../src/motor/empresa/equipo';
import { evaluarPrestamo, gananciasDistribuibles } from '../../src/motor/empresa/finanzas';
import { mesesDeCaja } from '../../src/motor/empresa/valuacion';
import { ofertaDeudaVenture, programasPara } from '../../src/motor/financiamiento/fuentes';
import { etapasDe, evaluarEtapa, metricasInversor } from '../../src/motor/financiamiento/rondas';
import { familiaDe } from '../../src/motor/familias';
import { alquilerLocal, costoObra, formato as formatoRapido, ubicacionRapida } from '../../src/motor/familias/gastronomia-rapida';
import { formatoSuper, necesarioAbrir, plazoMaximo, ubicacionSuper } from '../../src/motor/familias/comercio-super';
import { faseTemporada, inicioTemporada, necesarioAbrirRopa, ubicacionRopa } from '../../src/motor/familias/comercio-ropa';
import { costoVariable, llegaATiempo, precioPedido } from '../../src/motor/familias/industria';
import { datosServicios, iaDisponible } from '../../src/motor/familias/servicios';
import { costoAmpliar, costoEquipo, costoSede, datosSalud, esLaboratorio, obraEquipo } from '../../src/motor/familias/salud';
import { comisionReferencia, datosFintech, esBanco, esPagos, licenciaActual, liquidezInmovilizada, mora90, patrimonio as patrimonioFintech, requisitosFondeo, tasaDepositosMercado, tasaMercado } from '../../src/motor/familias/fintech';
import {
  canibalizado as hwCanibalizado, costoDesarrollo as hwCostoDesarrollo, costoUnidad as hwCostoUnidad, datosHardware, disponibleParaStock as hwDisponible, enCamino as hwEnCamino, enDesarrollo as hwEnDesarrollo, enVenta as hwEnVenta, esElectronica, fabricasPara, factorEdad as hwFactorEdad,
} from '../../src/motor/familias/hardware';
import {
  costoObraM2 as inmoCostoM2, datosInmo, disponibles as inmoDisponibles, esDesarrolladora, maxOfertas, precioTerreno, puedeOfertar,
} from '../../src/motor/familias/inmobiliaria';
import { demandaPaquetesExplicada, destinosDe } from '../../src/motor/familias/turismo';
import { costoProduccion as eduCostoCurso, cuotaReferencia, demandaTemasExplicada, esColegio, necesidadesColegio, tema as eduTema } from '../../src/motor/familias/educacion';
import { costoApertura, costoExclusiva, datosPlataforma, envioMercado, esDelivery, nodosAbiertos, pagoRepartidorMercado, servicioActivo, sumaMeses } from '../../src/motor/familias/plataformas';
import { datosRubro as datosBiotec, etapaDe, gruposDe, MAX_CANDIDATOS, precioReferencia, propio, valorCandidato, velocidades } from '../../src/motor/familias/biotec';
import { costoDeVidaHoy, costoDeVidaPleno, sueldoBrutoParaVivir } from '../../src/motor/fundador';
import { costoAlta, horasDe, rutaAereaDatos, rutasAereasDatos, rutasCargaDatos } from '../../src/motor/familias/logistica';
import { copiasPrimerAnio, generosDe, incentivoEsperado, lanzados, preventaPosible, proyectosActivos, precioSuscripcionReferencia, tamanoJuego, trabajoJuego, plataformaJuego, presupuestoJuego } from '../../src/motor/familias/medios';
import { capexActivo, datosPet, datosRen, desarrolloTotal, deudaPosible, demandaInstalacion, enOperacion, gananciaAnualUSD, margenBarril, operariosNecesarios, tecnicosNecesarios, valorPozosUSD } from '../../src/motor/familias/energia';
import { aplicarEnEstado, preverFundacion, type Accion, type ConfigEmpresa } from '../../src/motor/simulacion';
import type { Empresa, EstadoOnline, EstadoPartida, PaisId, RubroId } from '../../src/motor/tipos';
import { configEmpresa } from '../ayudas';
import { apoyoEnAsamblea, ventanaVenta } from '../../src/motor/bolsa/cotizada';
import { bancosPara, cobertura, requisitos } from '../../src/motor/bolsa/salida';

export interface Perfil {
  nombre: string;
  /** Fracción de los ahorros que pone al fundar. */
  aporte: number;
  /** Precio respecto del sugerido (1 = sugerido). */
  precio: number;
  /** Marketing: fracción de las ventas del mes (con un piso para arrancar). */
  marketing: number;
  /** Cuánta gente contrata respecto de lo que hace falta (1 = justo). */
  dotacion: number;
  deuda: 'nunca' | 'siFalta' | 'maxima';
  /** Si se expande (otra sucursal, otro local) cuando le va bien. */
  expandir: boolean;
  /** Sueldo del fundador respecto de lo que necesita para vivir (1 = lo cubre justo). */
  sueldo: number;
  dividendos: boolean;
  amigos: boolean;
  /** Decide al azar (dentro de lo permitido). */
  azar?: boolean;
  /** Intenta cosas raras para buscar trampas. */
  tramposo?: boolean;
  /** Juega como una startup: levanta rondas con inversores y gasta lo levantado para crecer rápido. */
  inversores?: boolean;
}

export const PERFILES: Perfil[] = [
  { nombre: 'sensato', aporte: 0.7, precio: 1, marketing: 0.06, dotacion: 1, deuda: 'siFalta', expandir: true, sueldo: 1, dividendos: true, amigos: true },
  { nombre: 'ahorrador', aporte: 0.5, precio: 1.05, marketing: 0.02, dotacion: 0.8, deuda: 'nunca', expandir: false, sueldo: 1, dividendos: true, amigos: false },
  { nombre: 'agresivo', aporte: 0.95, precio: 0.95, marketing: 0.15, dotacion: 1.3, deuda: 'maxima', expandir: true, sueldo: 0.6, dividendos: false, amigos: true },
  { nombre: 'precioMinimo', aporte: 0.7, precio: 0.6, marketing: 0.06, dotacion: 1, deuda: 'siFalta', expandir: true, sueldo: 1, dividendos: true, amigos: true },
  { nombre: 'precioAlto', aporte: 0.7, precio: 1.25, marketing: 0.06, dotacion: 1, deuda: 'siFalta', expandir: true, sueldo: 1, dividendos: true, amigos: true },
  { nombre: 'precioMaximo', aporte: 0.7, precio: 1.8, marketing: 0.06, dotacion: 1, deuda: 'siFalta', expandir: true, sueldo: 1, dividendos: true, amigos: true },
  { nombre: 'azar', aporte: 0.7, precio: 1, marketing: 0.06, dotacion: 1, deuda: 'siFalta', expandir: true, sueldo: 1, dividendos: true, amigos: true, azar: true },
  { nombre: 'tramposo', aporte: 0.7, precio: 1, marketing: 0.06, dotacion: 1, deuda: 'siFalta', expandir: true, sueldo: 1, dividendos: true, amigos: true, tramposo: true },
  { nombre: 'inversores', aporte: 0.8, precio: 1, marketing: 0.12, dotacion: 1.2, deuda: 'siFalta', expandir: true, sueldo: 0.8, dividendos: false, amigos: true, inversores: true },
];

/** Azar propio del bot (no toca el de la partida). */
export class AzarBot {
  private s: number;
  constructor(semilla: string) {
    let h = 2166136261;
    for (let i = 0; i < semilla.length; i++) h = Math.imul(h ^ semilla.charCodeAt(i), 16777619);
    this.s = h >>> 0 || 1;
  }
  sig(): number {
    this.s ^= this.s << 13;
    this.s ^= this.s >>> 17;
    this.s ^= this.s << 5;
    return (this.s >>> 0) / 4294967296;
  }
  entre(a: number, b: number): number {
    return a + (b - a) * this.sig();
  }
}

export interface Bot {
  perfil: Perfil;
  rubro: RubroId;
  az: AzarBot;
  /** Cuántos meses lleva la empresa actual. */
  meses: number;
  rechazos: string[];
  /** Veces que el fundador puso más plata de sus ahorros en la empresa actual. */
  aportes?: number;
  /** Trampas que el juego aceptó (tendría que rechazarlas todas). */
  trampasAceptadas?: string[];
  /** Cuántas trampas probó. */
  trampasProbadas?: number;
  /** Alarmas: vendedores para contratar cuando la ciudad esté por habilitarse. */
  vendedoresIniciales?: number;
  /** Mes del último cambio de turnos (fábricas): no se cambia todos los meses. */
  mesTurnos?: number;
  /** Biotecnológica: mes de la última búsqueda de socio y precio elegido (respecto del de referencia) por producto. */
  mesSocio?: number;
  /** Biotecnológica: meses seguidos sin ningún candidato vivo. */
  mesesSinCandidatos?: number;
  precioBio?: Record<string, number>;
  /** Bolsa: veces que salió a bolsa, que vendió en la bolsa y la última semana en que vendió. */
  salidasBolsa?: number;
  ventasBolsa?: number;
  ultimaVentaBolsa?: number;
  /** Fase 5: cuántas veces usó cada acción de patrimonio y de holding. */
  usos?: Record<string, number>;
  /** Fase 6: la empresa privada que está tratando de comprar y cuántas ofertas lleva. */
  compraEmpresa?: { id: string; intentos: number };
}

function hacer(p: EstadoPartida, bot: Bot, a: Accion): boolean {
  const r = aplicarEnEstado(p, a);
  if (!r.ok) bot.rechazos.push(`${a.tipo}: ${r.mensaje}`);
  return r.ok;
}

function fam(p: EstadoPartida, bot: Bot, e: Empresa, accion: Record<string, unknown>): boolean {
  return hacer(p, bot, { tipo: 'familia', empresaId: e.id, accion });
}

/** Ventas, EBITDA y gastos promedio de los últimos `n` meses (moneda local). */
export function ultimos(e: Empresa, n: number) {
  const c = e.historial.slice(-n);
  const er = estadoResultados(sumarMovimientos(c));
  const k = Math.max(1, c.length);
  return { ventas: er.ventas / k, ebitda: er.ebitda / k, neto: er.resultadoNeto / k, gastos: (er.costoDirecto + er.gastosOperativos) / k, meses: c.length };
}

/** Una fábrica con marca propia desde el arranque (modelo y cliente que van con eso). */
function marcaPropia(rubro: RubroId): Partial<ConfigEmpresa> {
  return rubro === 'electrodomesticos' ? { formato: 'taller', modelo: 'cadenas', cliente: 'cadenas' } : { formato: 'taller', modelo: 'coleccion', cliente: 'mayoristas' };
}

/** Si el bot sale a buscar inversores: el perfil que lo hace siempre y, en biotecnología (donde sin plata de afuera
 *  no se llega a ningún lado), todos menos el ahorrador, que prefiere subsidios y licenciar. */
function buscaInversores(bot: Bot): boolean {
  return bot.perfil.inversores === true || ((bot.rubro === 'medicamentos' || bot.rubro === 'dispositivos') && bot.perfil.nombre !== 'ahorrador');
}

export function fundar(p: EstadoPartida, bot: Bot, pais: PaisId): boolean {
  const pf = bot.perfil;
  // Lo que probaría una persona: el tamaño que quiere y, si no alcanza, algo más chico o más barato.
  const variantes: Partial<ConfigEmpresa>[] =
    bot.rubro === 'restaurante'
      ? pf.azar
        ? [{ mesas: Math.round(bot.az.entre(32, 96)) }, { mesas: 32 }, { mesas: 32, segmento: 'barato' }]
        : [{ mesas: 56 }, { mesas: 32 }, { mesas: 32, segmento: 'barato' }, { mesas: 24, segmento: 'barato' }, { mesas: 24, segmento: 'barato', aporte: -1 }]
      : bot.rubro === 'alarmas'
        ? // Con poco capital no se puede regalar el equipo: se vende (entra plata en cada instalación).
          p.fundador.caja < Math.round((150_000 / Math.max(1e-9, aUSD(p, pais, 100))) * 100) ? [{ modelo: 'venta' }, { modelo: 'venta', cliente: 'hogares' }] : [{}, { modelo: 'venta' }]
        : bot.rubro === 'comidaRapida'
        ? [{ formato: 'mostrador' }, { formato: 'mostrador', ubicacion: 'barrio' }, { formato: 'mostrador', ubicacion: 'barrio', segmento: 'barato' }, { formato: 'soloDelivery', modelo: 'propioDelivery' }, { formato: 'soloDelivery', modelo: 'propioDelivery', aporte: -1 }]
        : bot.rubro === 'supermercado'
        ? // Con mucha plata, el súper grande; si no, un autoservicio de barrio (o en la periferia, más barato).
          [{ formato: 'super', ubicacion: 'avenida' }, { formato: 'almacen', ubicacion: 'barrio' }, { formato: 'almacen', ubicacion: 'periferia' }, { formato: 'almacen', ubicacion: 'periferia', segmento: 'barato', aporte: -1 }]
        : bot.rubro === 'marcaOnline'
        ? pf.azar
          ? [{ formato: bot.az.sig() < 0.5 ? 'estrella' : 'linea' }, { formato: 'estrella' }, { formato: 'estrella', aporte: -1 }]
          : [{ formato: 'linea' }, { formato: 'estrella' }, { formato: 'estrella', segmento: 'barato' }, { formato: 'estrella', segmento: 'barato', aporte: -1 }]
        : bot.rubro === 'electrodomesticos' || bot.rubro === 'indumentaria'
        ? // Una fábrica arranca chica y, casi siempre, fabricando para otras marcas (la marca propia pide mucha más caja).
          // El azaroso a veces se larga con su marca desde el día uno.
          pf.azar && bot.az.sig() < 0.4
          ? [marcaPropia(bot.rubro), { formato: 'taller' }, { formato: 'taller', aporte: -1 }]
          : [{ formato: 'taller' }, { formato: 'taller', aporte: -1 }]
        : bot.rubro === 'medicamentos' || bot.rubro === 'dispositivos'
        ? // Casi todas arrancan en una incubadora con el candidato de la universidad; el azaroso a veces intenta el laboratorio propio.
          pf.azar && bot.az.sig() < 0.3
          ? [{ formato: 'laboratorio' }, { formato: 'incubadora' }, { formato: 'incubadora', aporte: -1 }]
          : [{ formato: 'incubadora' }, { formato: 'incubadora', aporte: -1 }]
        : bot.rubro === 'ropa'
        ? pf.azar
          ? [{ ubicacion: ['calle', 'shopping', 'barrio'][Math.floor(bot.az.sig() * 3)] }, { ubicacion: 'barrio' }, { ubicacion: 'barrio', aporte: -1 }]
          : [{ ubicacion: 'calle' }, { ubicacion: 'barrio' }, { ubicacion: 'barrio', segmento: 'barato' }, { ubicacion: 'barrio', segmento: 'barato', aporte: -1 }]
        : bot.rubro === 'hotel'
        ? // Un destino (al azar entre los del país) y el tamaño que alcance; el que tiene mucha plata, a veces compra el edificio.
          ((): Partial<ConfigEmpresa>[] => {
            const ds = destinosDe(pais);
            const d = ds[Math.floor(bot.az.sig() * ds.length)].id;
            const grande = pf.nombre === 'agresivo' || pf.inversores ? 40 : 24;
            return [
              ...(pf.azar && bot.az.sig() < 0.3 ? [{ ubicacion: d, modelo: 'propio', habitaciones: 20 }] : []),
              { ubicacion: d, habitaciones: grande },
              { ubicacion: d, habitaciones: 18 },
              { ubicacion: d, habitaciones: 14, segmento: 'barato' },
              { ubicacion: d, habitaciones: 12, segmento: 'barato', aporte: -1 },
            ];
          })()
        : bot.rubro === 'cargas' || bot.rubro === 'paqueteria' || bot.rubro === 'aerolinea'
        ? // Arranca chico; si no alcanza, más barato (camiones usados, menos camionetas, el avión más chico).
          [...(pf.azar && bot.az.sig() < 0.3 ? [{ segmento: 'premium' as const }] : []), {}, { segmento: 'barato' }, { segmento: 'barato', aporte: -1 }]
        : bot.rubro === 'videojuegos' || bot.rubro === 'cine' || bot.rubro === 'noticias' || bot.rubro === 'petroleo' || bot.rubro === 'solar' || bot.rubro === 'baterias'
        ? // Arranca con lo que tiene; si no alcanza, algo más barato y poniendo casi todos los ahorros.
          [{}, { segmento: 'barato' }, { segmento: 'barato', aporte: -1 }]
        : bot.rubro === 'colegio'
        ? // Jardín y primaria (casi siempre); el azaroso a veces arranca con el colegio completo. Si no alcanza, más barato.
          [...(pf.azar && bot.az.sig() < 0.3 ? [{ modelo: 'completo' }] : []), {}, { segmento: 'barato' }, { segmento: 'barato', aporte: -1 }]
        : [{}];
  let motivo = '';
  for (const v of variantes) {
    // (aporte −1 = último intento: poner casi todos los ahorros)
    const { aporte: casiTodo, ...resto } = v;
    const cfg = configEmpresa(p, bot.rubro, casiTodo === -1 ? Math.max(pf.aporte, 0.9) : pf.aporte, resto);
    cfg.nombre = `${cfg.nombre} ${p.empresas.length + 1}`;
    cfg.sueldoFundador = 0;
    // Quien piensa levantar inversión arranca con una sociedad en la que los fondos pueden entrar.
    if (buscaInversores(bot)) cfg.sociedad = pais === 'AR' ? 'sa' : 'ccorp';
    if (pf.amigos && p.fundador.amigosFamiliaDisponible > 0) {
      const disp = Math.floor(p.fundador.amigosFamiliaDisponible * p.mundo.paises[pais].indicePrecios * 0.6);
      // (un centro de salud o un laboratorio se arma con socios: amigos, familia, otros médicos)
      // (una financiera, una empresa de pagos o un banco también: se presta o se pierde plata antes de ganar)
      // (un hotel también: alquiler, depósito y sueldos de recepción las 24 horas antes de llenarse)
      const salud = bot.rubro === 'centroMedico' || bot.rubro === 'laboratorio' || bot.rubro === 'financiera' || bot.rubro === 'pagos' || bot.rubro === 'banco' || bot.rubro === 'hotel' || bot.rubro === 'colegio' || bot.rubro === 'aerolinea';
      if (disp > 0) cfg.amigos = { monto: salud ? Math.floor(disp * 1.55) : disp, fraccion: salud ? 0.4 : 0.2 };
    }
    // (las ayudas de prueba suman amigos y familia a toda fábrica: acá solo si el perfil acepta socios)
    if (!pf.amigos) delete cfg.amigos;
    let prev = preverFundacion(p, cfg);
    // Una fábrica no arranca sin socios: si amigos y familia piden más porcentaje, se les da hasta el 40%
    // (y si ni así, se les pide menos plata).
    const fabrica = bot.rubro === 'electrodomesticos' || bot.rubro === 'indumentaria';
    for (let i = 0; i < 2 && fabrica && !prev.ok && cfg.amigos && prev.fraccionMinimaAmigos != null; i++) {
      const fm = prev.fraccionMinimaAmigos;
      if (fm > 0.4) cfg.amigos.monto = Math.floor((cfg.amigos.monto * 0.39) / fm);
      cfg.amigos.fraccion = Math.min(0.4, fm + 0.01);
      prev = preverFundacion(p, cfg);
    }
    if (!prev.ok && cfg.amigos && /^Amigos y familia/.test(prev.motivo)) {
      delete cfg.amigos;
      prev = preverFundacion(p, cfg);
    }
    if (!prev.ok && cfg.amigos && prev.fraccionMinimaAmigos != null) {
      cfg.amigos.fraccion = Math.min(0.4, prev.fraccionMinimaAmigos + 0.01);
      prev = preverFundacion(p, cfg);
      if (!prev.ok && prev.fraccionMinimaAmigos != null) {
        delete cfg.amigos;
        prev = preverFundacion(p, cfg);
      }
    }
    // Si falta plata (o el colchón es muy chico), un préstamo con tu garantía (salvo quien nunca se endeuda).
    // En un comercio hay que comprar la mercadería antes de venderla: se pide el colchón que aconseja el juego.
    // (una fábrica también: insumos, sueldos de la planta y clientes que pagan a 60 o 90 días)
    const conStock = bot.rubro === 'supermercado' || bot.rubro === 'ropa' || bot.rubro === 'marcaOnline' || bot.rubro === 'electrodomesticos' || bot.rubro === 'indumentaria'
      // (un colegio también: alquiler y sueldos meses antes de cobrar la primera cuota)
      || bot.rubro === 'colegio';
    // (en una fábrica el gasto semanal incluye la tela y los kits que se pagan a 60 días o más: con 9 semanas alcanza
    // si la previsión de 44 semanas no avisa que la caja se acaba)
    // (en una aerolínea los pasajes se cobran antes de volar: alcanza con que la previsión no muestre la caja en cero)
    const minimo = bot.rubro === 'aerolinea' ? 0 : pf.nombre === 'agresivo' ? (conStock ? 6 : 2) : fabrica ? 9 : conStock ? 13 : 4;
    // (y en un comercio, si el juego avisa que la caja se acaba en los primeros meses, también)
    // (en una fábrica, si la caja recién se acaba pasado el medio año, ya vende: se arranca y se pide plata más adelante)
    const semanaSinCaja = (x: typeof prev) => Number(/semana (\d+)/.exec(x.aviso ?? '')?.[1] ?? 0);
    const seAcaba = (x: typeof prev) => conStock && x.ok && /se queda sin caja/.test(x.aviso ?? '') && !(fabrica && semanaSinCaja(x) >= 26);
    if (pf.deuda !== 'nunca' && ((!prev.ok && /falta/.test(prev.motivo)) || (prev.ok && prev.semanasDeCaja < minimo) || seAcaba(prev))) {
      cfg.prestamo = { monto: Math.floor(cfg.aporte * 3), plazoMeses: 48, garantiaPersonal: true };
      prev = preverFundacion(p, cfg);
      if (!prev.ok && prev.montoMaximoPrestamo != null && prev.montoMaximoPrestamo > 0) {
        cfg.prestamo.monto = prev.montoMaximoPrestamo;
        prev = preverFundacion(p, cfg);
      }
    }
    if (!prev.ok || prev.semanasDeCaja < minimo || (seAcaba(prev) && pf.nombre !== 'agresivo')) {
      motivo = prev.ok ? (seAcaba(prev) ? (prev.aviso ?? '') : `colchón de ${prev.semanasDeCaja.toFixed(1)} semanas`) : prev.motivo;
      continue;
    }
    const r = aplicarEnEstado(p, { tipo: 'fundarEmpresa', config: cfg });
    if (!r.ok) {
      motivo = r.mensaje;
      continue;
    }
    bot.meses = 0;
    bot.mesesSinCandidatos = 0;
    bot.aportes = 0;
    const e = empresasActivas(p)[0];
    arrancar(p, bot, e);
    return true;
  }
  bot.rechazos.push(`fundar: ${motivo}`);
  return false;
}

/** Decisiones del primer día. */
function arrancar(p: EstadoPartida, bot: Bot, e: Empresa): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo === 'software') {
    // Arranca con la gente que la caja banca un año (si no, el fundador programa solo).
    const costoIng = sueldoArea(p, e, area(e, 'ingenieria')) * 1.35;
    const posibles = Math.floor(caja(e.libro) / Math.max(1, costoIng * 14));
    hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: Math.max(p.fundador.habilidades.tecnica >= 60 ? 0 : 1, Math.min(3, Math.round(posibles * pf.dotacion))) });
    const pr = o.precios;
    fam(p, bot, e, { tipo: 'precios', basico: pr.basico * pf.precio, pro: pr.pro * pf.precio, porUsuario: pr.porUsuario * pf.precio, empresa: pr.empresa * pf.precio });
  } else if (o.tipo === 'licencias' || o.tipo === 'app') {
    const costoIng = sueldoArea(p, e, area(e, 'ingenieria')) * 1.35;
    // Las licencias necesitan un sistema grande antes de vender: la caja se estira a 7 meses en vez de 14.
    const posibles = Math.floor(caja(e.libro) / Math.max(1, costoIng * (o.tipo === 'licencias' ? 7 : 14)));
    // Las licencias necesitan un sistema grande antes de la primera venta: con caja para 8 meses, se suma un programador.
    const minimoIng = p.fundador.habilidades.tecnica < 60 || (o.tipo === 'licencias' && caja(e.libro) > costoIng * 8) ? 1 : 0;
    hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: Math.max(minimoIng, Math.min(3, Math.round(posibles * pf.dotacion))) });
    if (o.tipo === 'licencias') fam(p, bot, e, { tipo: 'precios', puesto: o.precios.puesto * pf.precio, hora: o.precios.hora * pf.precio });
    else fam(p, bot, e, { tipo: 'precios', mensual: o.precios.mensual * pf.precio, anual: o.precios.anual * pf.precio });
  } else if (o.tipo === 'hogar') {
    const pr = o.precios;
    fam(p, bot, e, {
      tipo: 'precios',
      margenEquipo: Math.max(0, (1 + pr.margenEquipo) * pf.precio - 1),
      manoDeObra: pr.manoDeObra * pf.precio,
      visita: pr.visita * pf.precio,
      service: pr.service * pf.precio,
      abonoAnual: pr.abonoAnual * pf.precio,
    });
    hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'atencion', objetivo: 1 });
    fam(p, bot, e, { tipo: 'stockObjetivo', cantidad: 6 });
  } else if (o.tipo === 'alarmas') {
    const pr = o.precios;
    fam(p, bot, e, {
      tipo: 'precios',
      instalacionHogar: pr.instalacionHogar * pf.precio,
      instalacionComercio: pr.instalacionComercio * pf.precio,
      abonoHogar: pr.abonoHogar * pf.precio,
      abonoComercio: pr.abonoComercio * pf.precio,
      camaras: pr.camaras * pf.precio,
      guardia: pr.guardia * pf.precio,
    });
    // Vendedores e instalador según lo que banque la caja (8 meses de sueldos); si no, el fundador sale a vender o instala.
    const costoVen = sueldoArea(p, e, area(e, 'ventas')) * 1.4;
    const costoInst = sueldoArea(p, e, area(e, 'instaladores')) * 1.3;
    const fundadorInstala = e.politicas.fundadorEnOperacion && p.fundador.conocimiento.hogar >= 50;
    const vendedores = Math.min(Math.round(2 * pf.dotacion), Math.floor(caja(e.libro) / Math.max(1, costoVen * 8)));
    // (los vendedores se suman cuando la ciudad está por habilitarse: antes no pueden vender)
    bot.vendedoresIniciales = Math.max(fundadorInstala ? 1 : 0, vendedores);
    void costoInst;
  } else if (o.tipo === 'rapida') {
    fam(p, bot, e, { tipo: 'carta', factor: pf.precio });
    fam(p, bot, e, { tipo: 'agrandado', precio: Math.round(o.precioAgrandado * pf.precio) });
  } else if (o.tipo === 'super') {
    // Todas las góndolas al mismo nivel de precio (el juego las limita entre 80 y 140); cámaras desde el día uno salvo el ahorrador.
    for (const cat of Object.keys(o.precios)) fam(p, bot, e, { tipo: 'precio', categoria: cat, indice: pf.azar ? bot.az.entre(0.85, 1.25) : pf.precio });
    if (pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'local', localId: o.locales[0].id, seguridad: 'camaras' });
    if (pf.nombre === 'agresivo') fam(p, bot, e, { tipo: 'ofertas', activa: true, descuento: 0.15 });
  } else if (o.tipo === 'online') {
    for (const x of o.productos) fam(p, bot, e, { tipo: 'precio', productoId: x.id, precio: Math.round(x.precio * (pf.azar ? bot.az.entre(0.8, 1.3) : pf.precio)) });
    if (pf.nombre === 'ahorrador') fam(p, bot, e, { tipo: 'envio', valor: 'cliente' });
    if (pf.azar) {
      fam(p, bot, e, { tipo: 'envio', valor: ['cliente', 'desde', 'gratis'][Math.floor(bot.az.sig() * 3)] });
      fam(p, bot, e, { tipo: 'devoluciones', valor: ['estricta', 'normal', 'generosa'][Math.floor(bot.az.sig() * 3)] });
      fam(p, bot, e, { tipo: 'compras', cobertura: Math.round(bot.az.entre(4, 20)) });
    }
  } else if (o.tipo === 'ropa') {
    fam(p, bot, e, { tipo: 'precios', basico: Math.round(o.precios.basico * pf.precio), moda: Math.round(o.precios.moda * pf.precio) });
    if (pf.azar) fam(p, bot, e, { tipo: 'proveedor', valor: bot.az.sig() < 0.5 ? 'taller' : 'importado' });
  } else if (o.tipo === 'industria') {
    // Con marca propia se fija el precio de lista; fabricando para otras marcas, el precio lo pone el pedido.
    if (o.modo === 'stock') for (const x of o.productos.filter((y) => y.estado === 'activo')) fam(p, bot, e, { tipo: 'precio', productoId: x.id, precio: Math.round(x.precio * (pf.azar ? bot.az.entre(0.85, 1.25) : pf.precio)) });
    // A pedido, los perfiles de precio eligen qué pedidos toman (ver atenderPedidos); el resto deja que se acepten solos.
    if (o.modo === 'pedido' && pf.precio !== 1 && !pf.azar) fam(p, bot, e, { tipo: 'autoAceptar', activo: false });
    // El ahorrador recorta el control y el mantenimiento; el azaroso prueba cualquier cosa.
    if (pf.nombre === 'ahorrador') {
      fam(p, bot, e, { tipo: 'control', valor: 'basico' });
      fam(p, bot, e, { tipo: 'mantenimiento', activo: false });
    }
    if (pf.azar) {
      fam(p, bot, e, { tipo: 'control', valor: ['basico', 'normal', 'estricto'][Math.floor(bot.az.sig() * 3)] });
      fam(p, bot, e, { tipo: 'mantenimiento', activo: bot.az.sig() < 0.6 });
      if (o.modo === 'stock') fam(p, bot, e, { tipo: 'plan', cobertura: Math.round(bot.az.entre(4, 20)) });
    }
  } else if (o.tipo === 'biotec') {
    // Científicos que la caja banque un año y medio (en la incubadora, casi siempre ninguno: trabaja el fundador).
    const costo = sueldoArea(p, e, area(e, 'investigacion')) * 1.5;
    const posibles = Math.floor(caja(e.libro) / Math.max(1, costo * 18));
    const n = Math.min(o.laboratorio.maxCientificos - 1, Math.round(posibles * pf.dotacion));
    if (n > area(e, 'investigacion').objetivo) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'investigacion', objetivo: n });
    if (pf.azar) {
      const g = gruposDe(e);
      fam(p, bot, e, { tipo: 'enfoque', enfoque: g[Math.floor(bot.az.sig() * g.length)] });
    }
    postularProgramas(p, bot, e);
  } else if (o.tipo === 'salud') {
    // Precio para los particulares según el perfil; el agresivo abre más horas y les deja más a los médicos.
    fam(p, bot, e, { tipo: 'precio', valor: pf.azar ? bot.az.entre(0.7, 1.5) : pf.precio });
    if (pf.nombre === 'agresivo') fam(p, bot, e, { tipo: 'honorarios', valor: 0.65 });
    if (pf.azar && bot.az.sig() < 0.3) fam(p, bot, e, { tipo: 'horario', valor: 'extendido' });
  } else if (o.tipo === 'fintech') {
    // Tasa y comisión según el perfil; el agresivo aprueba a más gente y cobra duro; el ahorrador, al revés.
    const f = pf.azar ? bot.az.entre(0.8, 1.3) : pf.precio;
    const corrimiento = pf.nombre === 'agresivo' ? -40 : pf.nombre === 'ahorrador' ? 40 : pf.azar ? Math.round(bot.az.entre(-80, 80)) : 0;
    for (const pr of datosFintech(e).productos) {
      const pol = o.politicas[pr.id];
      fam(p, bot, e, { tipo: 'politica', producto: pr.id, tasa: tasaMercado(p, e, pr) * f, puntajeMinimo: pol.puntajeMinimo + corrimiento });
    }
    if (pf.nombre === 'agresivo') fam(p, bot, e, { tipo: 'cobranza', valor: 'agresiva' });
    if (esPagos(e)) {
      fam(p, bot, e, { tipo: 'comision', valor: comisionReferencia(p, e, o.plazoAcreditacion) * f });
      // Uno que salga a la calle a buscar comercios (si el fundador no vende).
      if (p.fundador.habilidades.ventas < 50) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'comerciales', objetivo: 1 });
    }
    if (esBanco(e)) {
      fam(p, bot, e, { tipo: 'tasaDepositos', valor: tasaDepositosMercado(p, e) * (2 - f) });
    }
  } else if (o.tipo === 'plataforma') {
    // Comisión según el perfil; para arrancar, cupones (el agresivo más) y un premio a los primeros vendedores.
    const f = pf.azar ? bot.az.entre(0.75, 1.35) : pf.precio;
    const n0 = nodosAbiertos(o)[0];
    const ref = datosPlataforma(e).nodos.find((x) => x.id === n0.id)?.comisionMercado ?? datosPlataforma(e).nodos[0].comisionMercado;
    fam(p, bot, e, { tipo: 'comision', nodo: 'todos', valor: ref * f });
    const cupon = pf.nombre === 'agresivo' || pf.inversores ? 0.15 : pf.nombre === 'ahorrador' ? 0 : pf.azar ? Math.round(bot.az.entre(0, 0.3) * 100) / 100 : 0.08;
    fam(p, bot, e, { tipo: 'cupon', nodo: 'todos', valor: cupon });
    if (pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'premio', nodo: 'todos', valor: Math.round(desdeUSD(p, e.pais, esDelivery(e) ? 100 : 30, 'servicios')) });
    if (esDelivery(e)) {
      fam(p, bot, e, { tipo: 'tarifaEnvio', valor: Math.round(envioMercado(p, e) * f) });
      fam(p, bot, e, { tipo: 'pagoRepartidor', valor: Math.round(pagoRepartidorMercado(p, e) * (pf.nombre === 'agresivo' ? 1.1 : pf.nombre === 'ahorrador' ? 0.9 : 1)) });
    }
    // Uno que salga a buscar vendedores o restaurantes.
    hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'comerciales', objetivo: Math.max(1, Math.round((esDelivery(e) ? 2 : 1) * pf.dotacion)) });
  } else if (o.tipo === 'hardware') {
    // Precio según el perfil y cuánto stock quiere tener; un ingeniero si el fundador no diseña; en computadoras,
    // un técnico para armar las primeras en el taller.
    const f = pf.azar ? bot.az.entre(0.8, 1.3) : pf.precio;
    for (const m of o.modelos) fam(p, bot, e, { tipo: 'precio', modeloId: m.id, valor: f });
    fam(p, bot, e, { tipo: 'cobertura', valor: pf.azar ? Math.round(bot.az.entre(3, 16)) : pf.nombre === 'ahorrador' ? 4 : pf.nombre === 'agresivo' ? 12 : 8 });
    const fundadorDisena = p.fundador.habilidades.tecnica >= 55 || p.fundador.conocimiento.hardware >= 45;
    if (!fundadorDisena || pf.nombre === 'agresivo' || pf.inversores) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: 1 });
    if (e.equipo.areas.some((a) => a.id === 'armado')) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'armado', objetivo: 1 });
    if (pf.nombre === 'ahorrador') fam(p, bot, e, { tipo: 'garantiaExtendida', valor: false });
  } else if (o.tipo === 'inmobiliaria') {
    if (esDesarrolladora(e)) {
      // El primer terreno se elige el primer mes (con los números a la vista).
      inmobiliariaMensual(p, bot, e, 99, {});
    } else {
      // (los certificados se cobran semanas después de pagar materiales y jornales: casi todas descuentan en el banco)
      if (pf.nombre !== 'ahorrador') hacer(p, bot, { tipo: 'politicas', empresaId: e.id, adelantarCobros: true });
      // (los capataces se toman cuando se gana una obra: sin obras, son sueldos sin trabajo)
      inmobiliariaMensual(p, bot, e, 99, {});
    }
  } else if (o.tipo === 'turismo') {
    turismoMensual(p, bot, e, 99, {}, true);
  } else if (o.tipo === 'educacion') {
    educacionMensual(p, bot, e, 99, {}, true);
  } else if (o.tipo === 'logistica') {
    logisticaMensual(p, bot, e, 99, {}, true);
  } else if (o.tipo === 'medios') {
    mediosMensual(p, bot, e, 99, {}, true);
  } else if (o.tipo === 'energia') {
    energiaMensual(p, bot, e, 99, true);
  } else if (o.tipo === 'servicios') {
    // Tarifas según el perfil; el azaroso prueba otra forma de cobrar y a veces se especializa.
    const f = pf.azar ? bot.az.entre(0.8, 1.3) : pf.precio;
    fam(p, bot, e, { tipo: 'precios', junior: o.tarifas.junior * f, senior: o.tarifas.senior * f, gerente: o.tarifas.gerente * f, juniorUSD: o.tarifasUSD.junior * f, seniorUSD: o.tarifasUSD.senior * f, gerenteUSD: o.tarifasUSD.gerente * f });
    const cobros = datosServicios(e).cobros.map((x) => x.id);
    if (pf.azar) fam(p, bot, e, { tipo: 'precios', cobro: cobros[Math.floor(bot.az.sig() * cobros.length)] });
    else if (pf.nombre === 'agresivo' && cobros.includes('fijo')) fam(p, bot, e, { tipo: 'precios', cobro: 'fijo' });
    if (pf.azar && bot.az.sig() < 0.4) {
      const esp = datosServicios(e).especialidades;
      fam(p, bot, e, { tipo: 'especialidad', id: esp[Math.floor(bot.az.sig() * esp.length)].id });
    }
    // Un analista que la caja banque ocho meses (el fundador hace de gerente).
    const costoJ = sueldoArea(p, e, area(e, 'juniors')) * 1.4;
    if (caja(e.libro) > costoJ * 8 * pf.dotacion) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'juniors', objetivo: 1 });
  } else {
    fam(p, bot, e, { tipo: 'carta', factor: pf.precio });
  }
  marketing(p, bot, e, true);
}

/** Con producto lanzado (en licencias alcanza con una demo: la primera versión a la mitad). */
function puedeVender(o: Empresa['operacion']): boolean {
  if (!('funciones' in o)) return true;
  const mvp = o.funciones.find((f) => f.id === 'mvp');
  if (!mvp) return true;
  return mvp.estado === 'lanzada' || (o.tipo === 'licencias' && mvp.progreso >= RUBRO_LICENCIAS.funciones.find((f) => f.id === 'mvp')!.esfuerzo * RUBRO_LICENCIAS.fraccionDemo);
}

function marketing(p: EstadoPartida, bot: Bot, e: Empresa, inicio = false): void {
  const pf = bot.perfil;
  const canales = Object.keys(e.marketing.presupuestos);
  if (canales.length === 0) return;
  const u = ultimos(e, 3);
  // En software no tiene sentido hacer publicidad antes de tener producto.
  const o = e.operacion;
  if ('funciones' in o && !puedeVender(o)) {
    for (const c of canales) if (e.marketing.presupuestos[c] > 0) hacer(p, bot, { tipo: 'presupuestoMarketing', empresaId: e.id, canal: c, monto: 0 });
    return;
  }
  if (o.tipo === 'online') {
    marketingOnline(p, bot, e, canales, inicio);
    return;
  }
  // Un estudio o una productora sin nada por salir no hace publicidad: se anuncia unos meses antes del lanzamiento.
  if (o.tipo === 'medios' && e.rubro !== 'noticias') {
    const porSalir = o.proyectos.some((x) => (x.estado === 'desarrollo' && e.rubro === 'videojuegos' && x.trabajoHecho > x.trabajoTotal * 0.7) || x.estado === 'post') || lanzados(o).some((x) => p.semana - x.semanaLanzamiento < 26);
    if (!porSalir) {
      for (const c of canales) if (e.marketing.presupuestos[c] > 0) hacer(p, bot, { tipo: 'presupuestoMarketing', empresaId: e.id, canal: c, monto: 0 });
      return;
    }
  }
  // Una biotecnológica sin nada en el mercado solo va a congresos (que la conozcan médicos, fondos y farmacéuticas).
  if (o.tipo === 'biotec' && !o.candidatos.some((c) => c.estado === 'mercado' && !c.acuerdo)) {
    const congreso = Math.round(desdeUSD(p, e.pais, (e.pais === 'AR' ? 300 : 1000) * (pf.marketing / 0.06), 'servicios'));
    const monto = Math.min(congreso, Math.max(0, Math.round(caja(e.libro) / 24)));
    for (const c of canales) {
      const m = c === 'congresos' ? monto : 0;
      if (Math.abs(e.marketing.presupuestos[c] - m) > m * 0.15 + 1) hacer(p, bot, { tipo: 'presupuestoMarketing', empresaId: e.id, canal: c, monto: m });
    }
    return;
  }
  // Lo que gasta en publicidad un negocio así: un súper deja 2 a 5 de cada 100 vendidos, así que pone ~1%; una tienda de ropa, ~4%.
  // Una fábrica que trabaja para otras marcas casi no hace publicidad (alguna feria); con marca propia, algo más.
  // (una biotecnológica vende sobre todo con su propia fuerza de ventas: la publicidad es la mitad de lo de otros rubros)
  // (una consultora o agencia consigue clientes con sus socios: publicidad, poca)
  const pesoRubro = o.tipo === 'super' ? 0.2 : o.tipo === 'ropa' ? 0.4 : o.tipo === 'industria' ? (o.modo === 'stock' ? 0.3 : 0.08) : o.tipo === 'biotec' ? 0.5 : o.tipo === 'servicios' || o.tipo === 'salud' ? 0.35 : o.tipo === 'hardware' ? (esElectronica(e) ? 1.2 : 0.8) : o.tipo === 'inmobiliaria' ? (esDesarrolladora(e) ? 0.3 : 0.05) : o.tipo === 'turismo' ? (o.hoteles.length > 0 ? 0.4 : 0.15) : o.tipo === 'educacion' ? (esColegio(e) ? 0.15 : 0.6) : o.tipo === 'logistica' ? (e.rubro === 'cargas' ? 0.1 : e.rubro === 'paqueteria' ? 0.25 : 0.4) : o.tipo === 'medios' ? (e.rubro === 'cine' ? 0.15 : e.rubro === 'noticias' ? 0.4 : 0.5) : o.tipo === 'energia' ? 0.12 : 1;
  // Piso para que te conozcan al arrancar: unos US$ 800 por mes (AR) o US$ 2.500 (EE.UU.), ajustado por perfil.
  const pisoUSD = (e.pais === 'AR' ? 800 : 2500) * (pf.marketing / 0.06) * pesoRubro;
  const piso = Math.round((pisoUSD / Math.max(1e-9, aUSD(p, e.pais, 100))) * 100);
  let total = Math.max(piso, Math.round(u.ventas * pf.marketing * pesoRubro));
  // Una startup con plata de inversores pone en marketing cerca de un tercio de lo que gasta por mes.
  if (pf.inversores && conInversores(e)) total = Math.max(total, Math.round((caja(e.libro) / MESES_OBJETIVO) * 0.3));
  if (pf.azar) total = Math.round(total * bot.az.entre(0, 2.5));
  // Nunca más de un sexto de la caja por mes.
  total = Math.min(total, Math.max(0, Math.round(caja(e.libro) / 6)));
  if (!inicio && Math.abs(total - Object.values(e.marketing.presupuestos).reduce((s, x) => s + x, 0)) < total * 0.15) return;
  const pesos = canales.map((_, i) => (i === 0 ? 0.5 : i === 1 ? 0.3 : 0.2 / Math.max(1, canales.length - 2)));
  canales.forEach((c, i) => hacer(p, bot, { tipo: 'presupuestoMarketing', empresaId: e.id, canal: c, monto: Math.round(total * pesos[i]) }));
}

/**
 * Marca online: como haría alguien que mira la subasta. Sin stock, nada de anuncios. Con stock, sube el
 * presupuesto mientras la última visita cueste menos de lo que deja un cliente nuevo (su primer pedido
 * más los que vuelve a comprar) y lo baja cuando cuesta más. El perfil cambia cuánto margen exige.
 */
function marketingOnline(p: EstadoPartida, bot: Bot, e: Empresa, canales: string[], inicio: boolean): void {
  const pf = bot.perfil;
  const o = e.operacion as EstadoOnline;
  const pesos: Record<string, number> = { redes: 0.55, buscadores: 0.25, influencers: 0.2 };
  const actual = Object.values(e.marketing.presupuestos).reduce((s, x) => s + x, 0);
  const vendiendo = o.productos.some((x) => x.estado === 'activo' && x.stock.unidades > 0);
  const poner = (total: number) => canales.forEach((c) => hacer(p, bot, { tipo: 'presupuestoMarketing', empresaId: e.id, canal: c, monto: Math.round(total * (pesos[c] ?? 0.2)) }));
  if (!vendiendo) {
    if (actual > 0) poner(0);
    return;
  }
  const piso = Math.round(((e.pais === 'AR' ? 600 : 2000) / Math.max(1e-9, aUSD(p, e.pais, 100))) * 100 * Math.max(0.5, pf.marketing / 0.06));
  if (inicio || actual <= 0) {
    poner(pf.azar ? Math.round(piso * bot.az.entre(0.3, 3)) : piso);
    return;
  }
  const s = o.semana;
  const m = familiaDe(e).metricas(p, e);
  const contribucion = m.find((x) => x.id === 'contribucion')?.valor ?? 0;
  // Lo que deja un cliente nuevo: su pedido más los que vuelve a hacer (lo que explica el juego en el CAC).
  const D = RUBRO_MARCA_ONLINE;
  const repeticiones = (D.recompra * (o.email ? D.email.recompra : 1)) / 8 / D.olvidoClientesSemanal;
  const valorCliente = contribucion * (1 + repeticiones);
  const redes = s.canales.redes;
  const costoCliente = redes && redes.visitas > 0 && s.conversion > 0 ? redes.ultima / s.conversion : 0;
  // Cuánto de lo que deja un cliente está dispuesto a pagar por traerlo.
  const exige = pf.nombre === 'agresivo' || pf.inversores ? 1.1 : pf.nombre === 'ahorrador' ? 0.5 : 0.8;
  let total = actual;
  if (costoCliente > 0 && valorCliente > 0) {
    if (costoCliente < valorCliente * exige * 0.8) total = Math.round(actual * 1.3);
    else if (costoCliente > valorCliente * exige) total = Math.round(actual * 0.75);
  }
  // Si se queda sin stock, no tiene sentido traer gente.
  if (o.productos.some((x) => x.estado === 'activo' && x.sinStock > 1)) total = Math.round(total * 0.7);
  if (pf.azar) total = Math.round(total * bot.az.entre(0.7, 1.4));
  total = Math.max(Math.round(piso * 0.3), Math.min(total, Math.max(0, Math.round(caja(e.libro) / 5))));
  if (Math.abs(total - actual) >= actual * 0.1) poner(total);
}

/** Ajusta la gente de un área según la sobrecarga (1 = justo). */
function ajustarArea(p: EstadoPartida, bot: Bot, e: Empresa, id: string, carga: number, minimo = 0, maximo = 400): void {
  const a = e.equipo.areas.find((x) => x.id === id);
  if (!a) return;
  const actual = Math.max(a.objetivo, personas(a));
  const meta = bot.perfil.dotacion;
  let nuevo = actual;
  if (carga > 0.95 * meta) nuevo = actual + Math.max(1, Math.round(actual * 0.15));
  else if (carga < 0.5 * meta && actual > minimo) nuevo = actual - 1;
  nuevo = Math.max(minimo, Math.min(maximo, nuevo));
  if (nuevo !== a.objetivo) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: id, objetivo: nuevo });
}

export function mensual(p: EstadoPartida, bot: Bot): void {
  const pf = bot.perfil;
  const e = empresasActivas(p)[0];
  if (!e) return;
  bot.meses++;
  const u = ultimos(e, 3);
  const o = e.operacion;
  // En una fintech, la plata de los clientes (depósitos, lo que se les debe a los comercios) no es tuya.
  // (en un banco, lo propio es a lo sumo el patrimonio: el resto de la caja son depósitos)
  const c = o.tipo === 'plataforma' ? caja(e.libro) + e.libro.saldos.fondosClientes : o.tipo !== 'fintech' ? caja(e.libro) : esBanco(e) ? Math.min(caja(e.libro), Math.max(0, patrimonioFintech(e))) : caja(e.libro) - liquidezInmovilizada(p, e);
  const mesesCaja = u.gastos > 0 ? c / u.gastos : 99;
  const carga = familiaDe(e).sobrecarga(p, e);

  if (pf.tramposo) trampas(p, bot, e);

  // Sueldo del fundador: solo si la caja lo banca.
  const cv = costoDeVidaHoy(p);
  // Como hace la mayoría: mientras la empresa no gana, vivís de tus ahorros; cobrás cuando la empresa
  // lo banca (el EBITDA ya descuenta el sueldo que se está pagando) o cuando se te acaban los ahorros.
  // Lo necesario para vivir (en bruto), más una parte para ir bajando la deuda personal.
  const necesario = sueldoBrutoParaVivir(p, e.pais) + Math.min(p.fundador.deuda / 24, cv);
  const actual = e.politicas.sueldoFundador;
  const banca = mesesCaja > 2 && u.meses >= 2 && (u.ebitda > 0 || (actual > 0 && u.ebitda > -actual * 0.5));
  const sinAhorros = p.fundador.caja < costoDeVidaPleno(p) * 3 && mesesCaja > 4;
  const sueldo = banca ? Math.round(necesario * pf.sueldo) : sinAhorros ? Math.round(necesario * pf.sueldo * 0.7) : 0;
  if (Math.abs(sueldo - e.politicas.sueldoFundador) > cv * 0.1) hacer(p, bot, { tipo: 'sueldoFundador', empresaId: e.id, monto: sueldo });

  // Equipo según la carga.
  if (buscaInversores(bot)) levantar(p, bot, e);
  if (pf.nombre !== 'ahorrador') bolsa(p, bot, e, mesesCaja);
  if (o.tipo === 'software' && pf.inversores && conInversores(e)) {
    crecerStartup(p, bot, e, u.ventas, u.gastos, u.ebitda);
    ajustarArea(p, bot, e, 'soporte', carga.soporte ?? 0, 0);
  } else if (o.tipo === 'software') {
    const mrrUSD = aUSD(p, e.pais, familiaDe(e).indicadores(p, e).mrr);
    const ingA = area(e, 'ingenieria');
    const costoIng = sueldoArea(p, e, ingA) * 1.35;
    const ing = Math.round((1 + mrrUSD / 9000) * pf.dotacion);
    if (mesesCaja > 9 && ing > ingA.objetivo && caja(e.libro) > costoIng * 12) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: ingA.objetivo + 1 });
    const lanzado = o.funciones.some((f) => f.id === 'mvp' && f.estado === 'lanzada');
    const minimo = lanzado || p.fundador.habilidades.tecnica >= 60 ? 0 : 1;
    if (mesesCaja < (lanzado ? 3 : 1.5) && ingA.objetivo > minimo && u.ebitda < 0) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: ingA.objetivo - 1 });
    ajustarArea(p, bot, e, 'soporte', carga.soporte ?? 0, 0);
  } else if (o.tipo === 'app' && pf.inversores && conInversores(e)) {
    crecerStartup(p, bot, e, u.ventas, u.gastos, u.ebitda);
    const lanzado = o.funciones.some((f) => f.id === 'mvp' && f.estado === 'lanzada');
    if (lanzado) ajustarArea(p, bot, e, 'contenido', carga.contenido ?? 0, 1, 8);
    ajustarArea(p, bot, e, 'soporte', carga.soporte ?? 0, 0);
  } else if (o.tipo === 'app' || o.tipo === 'licencias') {
    // Ingeniería según lo que vende (la app por sus suscripciones; las licencias por sus ventas del mes).
    const ingresoUSD = o.tipo === 'app' ? aUSD(p, e.pais, familiaDe(e).indicadores(p, e).mrr) : aUSD(p, e.pais, u.ventas);
    const ingA = area(e, 'ingenieria');
    const costoIng = sueldoArea(p, e, ingA) * 1.35;
    const ing = Math.round((1 + ingresoUSD / (o.tipo === 'app' ? 12_000 : 30_000)) * pf.dotacion);
    const lanzado = o.funciones.some((f) => f.id === 'mvp' && f.estado === 'lanzada');
    if (lanzado) {
      // Con el sistema en la calle, ingeniería según lo que pide mantenerlo al día (más uno para funciones nuevas).
      ajustarArea(p, bot, e, 'ingenieria', carga.ingenieria ?? 0, mesesCaja > 2 ? 1 : 0, mesesCaja > 3 ? 200 : Math.max(1, personas(ingA)));
    } else if (mesesCaja > 9 && ing > ingA.objetivo && caja(e.libro) > costoIng * 12) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: ingA.objetivo + 1 });
    const minimo = lanzado || p.fundador.habilidades.tecnica >= 60 ? 0 : 1;
    if (mesesCaja < (lanzado ? 3 : 1.5) && ingA.objetivo > minimo && u.ebitda < 0) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: ingA.objetivo - 1 });
    if (o.tipo === 'licencias' && puedeVender(o)) {
      // Un primer vendedor apenas hay producto; después, según las oportunidades abiertas.
      // Con poca caja no se suman vendedores (cada uno tarda meses en traer su primera venta).
      const vendedores = personas(area(e, 'ventas'));
      ajustarArea(p, bot, e, 'ventas', carga.ventas ?? 0, mesesCaja > 4 ? 1 : 0, mesesCaja > 4 ? 60 : Math.max(1, vendedores));
      ajustarArea(p, bot, e, 'implementacion', carga.implementacion ?? 0, o.proyectos.length > 0 ? 1 : 0, mesesCaja > 2 ? 80 : Math.max(1, personas(area(e, 'implementacion'))));
    }
    if (o.tipo === 'app' && lanzado && (mesesCaja > 6 || (carga.contenido ?? 0) > 5)) ajustarArea(p, bot, e, 'contenido', carga.contenido ?? 0, mesesCaja > 3 ? 1 : 0, 6);
    ajustarArea(p, bot, e, 'soporte', carga.soporte ?? 0, 0);
  } else if (o.tipo === 'hogar') {
    for (const s of o.sucursales.filter((x) => x.estado === 'operando')) {
      const ocup = carga.tecnicos ?? 0;
      let t = s.tecnicosObjetivo;
      if (ocup > 0.9 * pf.dotacion && mesesCaja > 2) t++;
      else if (ocup < 0.45 && t > 1) t--;
      const vans = s.camionetasPropias + s.camionetasAlquiladas;
      if (t !== s.tecnicosObjetivo) fam(p, bot, e, { tipo: 'sucursal', sucursalId: s.id, tecnicos: t });
      if (vans * 2 < t) fam(p, bot, e, { tipo: 'camioneta', sucursalId: s.id, operacion: 'alquilar' });
      else if ((vans - 1) * 2 >= t + 1 && s.camionetasAlquiladas > 0) fam(p, bot, e, { tipo: 'camioneta', sucursalId: s.id, operacion: 'devolver' });
    }
    ajustarArea(p, bot, e, 'atencion', carga.atencion ?? 0, 1);
    const tec = o.sucursales.reduce((s, x) => s + x.tecnicosObjetivo, 0);
    const stock = Math.max(4, tec * 3);
    if (Math.abs(stock - o.stock.objetivo) > 2) fam(p, bot, e, { tipo: 'stockObjetivo', cantidad: stock });
    if (o.calefaccion.estado === 'no' && bot.meses > 12 && mesesCaja > 6) fam(p, bot, e, { tipo: 'calefaccion' });
  } else if (o.tipo === 'alarmas') {
    const operando = o.ciudades.filter((x) => x.estado === 'operando');
    // Instaladores: los que piden las ventas del mes (unas 9 instalaciones por semana cada uno), más uno si se atrasa la agenda.
    const inst = area(e, 'instaladores');
    const altas = familiaDe(e).indicadores(p, e).altas ?? 0;
    const cuentasTot0 = o.ciudades.reduce((s, x) => s + x.cartera.hogares + x.cartera.comercios, 0);
    const fundadorInstala = e.politicas.fundadorEnOperacion && p.fundador.conocimiento.hogar >= 50 ? 1 : 0;
    const necesarios = Math.ceil(((altas * 0.6 + (cuentasTot0 * 0.35 * 0.3) / 12) / 17) * pf.dotacion - fundadorInstala - 0.25);
    // Sin nadie que instale no entra un peso: el primero se contrata apenas está por habilitarse la ciudad.
    const porHabilitar = o.ciudades.some((x) => x.estado === 'operando' || x.semanasHabilitacion <= 4);
    const minimoInst = porHabilitar && !fundadorInstala ? 1 : 0;
    let metaInst = Math.max(minimoInst, necesarios);
    if ((carga.instaladores ?? 0) > 1.2) metaInst = Math.max(metaInst, inst.objetivo + 1);
    const nuevoInst = metaInst > inst.objetivo ? inst.objetivo + 1 : metaInst < inst.objetivo - 1 ? inst.objetivo - 1 : inst.objetivo;
    if (nuevoInst !== inst.objetivo && (nuevoInst < inst.objetivo || mesesCaja > 1.5 || inst.objetivo < minimoInst)) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'instaladores', objetivo: nuevoInst });
    // Vendedores: uno más por mes mientras la caja lo banque (cada uno tarda en traer ventas); con poca caja, uno menos.
    const ven = area(e, 'ventas');
    if (bot.vendedoresIniciales != null && porHabilitar) {
      if (ven.objetivo < bot.vendedoresIniciales) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ventas', objetivo: bot.vendedoresIniciales });
      bot.vendedoresIniciales = undefined;
    }
    const zonas = operando.reduce((s, x) => s + x.zonas, 0);
    const maxVend = Math.max(1, Math.round(zonas * 3 * pf.dotacion));
    if (operando.length > 0 && mesesCaja > 8 && personas(ven) >= ven.objetivo && ven.objetivo < maxVend) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ventas', objetivo: ven.objetivo + 1 });
    else if (mesesCaja < 3 && u.ebitda < 0 && ven.objetivo > 1) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ventas', objetivo: ven.objetivo - 1 });
    // Como hacen los instaladores chicos: si la caja no da para seguir creciendo, venden una parte de la cartera.
    const abonadosTot = o.ciudades.reduce((s, x) => s + x.cartera.hogares + x.cartera.comercios, 0);
    if (mesesCaja < 1.5 && u.ebitda < 0 && abonadosTot >= 300) fam(p, bot, e, { tipo: 'venderCartera', fraccion: 0.25 });
    for (const x of operando) {
      const datos = PAISES[e.pais].ciudades.find((cd) => cd.id === x.ciudadId);
      const cuentas = x.cartera.hogares + x.cartera.comercios;
      // Más zonas cuando los vendedores ya cubren las que hay; móviles de respuesta cuando la cartera los paga.
      if (datos && x.zonas < datos.zonas && ven.objetivo > x.zonas * 2.5 * (operando.length > 1 ? x.zonas / Math.max(1, zonas) : 1)) fam(p, bot, e, { tipo: 'ciudad', ciudadId: x.id, zonas: x.zonas + 1 });
      const moviles = cuentas < 400 ? 0 : Math.ceil(cuentas / 1500);
      if (moviles !== x.moviles && (moviles < x.moviles || mesesCaja > 3)) fam(p, bot, e, { tipo: 'ciudad', ciudadId: x.id, moviles });
    }
    const cuentasTot = o.ciudades.reduce((s, x) => s + x.cartera.hogares + x.cartera.comercios, 0);
    if (o.central.tipo === 'tercerizada' && o.central.obraSemanas === 0 && cuentasTot > 5000 && mesesCaja > 6) fam(p, bot, e, { tipo: 'centralPropia' });
    if (o.central.tipo === 'propia' || o.central.obraSemanas > 0) ajustarArea(p, bot, e, 'operadores', carga.operadores ?? 0, 5);
  } else if (o.tipo === 'rapida') {
    // La gente de los locales se ajusta sola; acá se decide franquiciar cuando hay dos locales probados que ganan plata.
    const fr = o.franquicias;
    const probados = o.locales.filter((l) => l.estado === 'abierto' && p.semana - l.semanaApertura >= 26).length;
    if (pf.expandir && fr.manual === 'no' && probados >= 2 && u.ebitda > 0 && mesesCaja > 4) fam(p, bot, e, { tipo: 'manualFranquicia' });
    if (fr.manual === 'listo' && !fr.abiertas) fam(p, bot, e, { tipo: 'franquicias', abiertas: true });
  } else if (o.tipo === 'super') {
    // Plazo con proveedores: lo más largo que den (salvo el ahorrador, que no quiere pagar recargo).
    const max = plazoMaximo(e, e.primeraVenta === null ? 0 : p.semana - e.primeraVenta);
    const plazo = pf.nombre === 'ahorrador' ? 30 : max;
    if (plazo !== o.plazoProveedores) fam(p, bot, e, { tipo: 'plazo', dias: plazo });
    // Cámaras donde se roba mucho; puntos y escala cuando hay locales y caja.
    for (const l of o.locales.filter((x) => x.estado === 'abierto' && x.seguridad === 'nada' && x.semana.robo > x.semana.ventas * 0.004)) if (mesesCaja > 2) fam(p, bot, e, { tipo: 'local', localId: l.id, seguridad: 'camaras' });
    const abiertos = o.locales.filter((x) => x.estado === 'abierto').length;
    if (pf.expandir && abiertos >= 3 && o.marcasPropias.estado === 'no' && mesesCaja > 4) fam(p, bot, e, { tipo: 'marcasPropias' });
    if (pf.expandir && abiertos >= 4 && o.centro.estado === 'no' && mesesCaja > 8) fam(p, bot, e, { tipo: 'centro' });
  } else if (o.tipo === 'online') {
    // La gente se ajusta sola con los pedidos. Productos nuevos cuando la marca da plata; suscripción,
    // marketplace y depósito propio cuando hay volumen.
    const orden = ['crema', 'serum', 'balsamo', 'desodorante', 'shampoo', 'protector', 'kit'];
    const anioO = ultimos(e, 12);
    const enDesarrollo = o.productos.some((x) => x.estado === 'desarrollo');
    if (pf.expandir && !enDesarrollo && anioO.meses >= 6 && ultimos(e, 3).ebitda > 0 && mesesCaja > 5 && bot.meses % 4 === 0) {
      const sig = orden.find((id) => o.productos.find((x) => x.id === id)?.estado === 'pausado');
      if (sig) fam(p, bot, e, { tipo: 'desarrollar', productoId: sig });
    }
    if (!o.suscripcion.activa && bot.meses >= 6 && pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'suscripcion', activa: true, descuento: pf.azar ? bot.az.entre(0.05, 0.3) : 0.15 });
    if (!o.marketplace && pf.expandir && bot.meses >= 12 && pf.nombre !== 'precioMaximo') fam(p, bot, e, { tipo: 'marketplace', activo: true });
    const pedidosSem = o.semana.pedidosNuevos + o.semana.recompras + o.semana.pedidosSuscripcion;
    if (o.logistica === 'tercerizada' && pedidosSem > 700 && mesesCaja > 4) fam(p, bot, e, { tipo: 'logistica', valor: 'propia' });
    if (pf.azar && bot.meses % 12 === 6) fam(p, bot, e, { tipo: 'laboratorio', valor: bot.az.sig() < 0.5 ? 'local' : 'exterior' });
  } else if (o.tipo === 'ropa') {
    // Si la colección no pegó, se adelantan las rebajas; con un año de ventas, el sistema de talles.
    const semTemp = p.semana - inicioTemporada(o.temporada.n);
    if (o.temporada.revelado && o.temporada.acierto < 0.8 && faseTemporada(o, p.semana) === 'lleno' && semTemp >= 8 && pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'rebajas', adelantar: true });
    if (!o.curva.sistema && bot.meses >= 12 && mesesCaja > 6 && pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'sistemaTalles' });
  } else if (o.tipo === 'industria') {
    industriaMensual(p, bot, e, mesesCaja);
  } else if (o.tipo === 'biotec') {
    biotecMensual(p, bot, e, mesesCaja);
  } else if (o.tipo === 'salud') {
    saludMensual(p, bot, e, mesesCaja, carga);
  } else if (o.tipo === 'fintech') {
    fintechMensual(p, bot, e, mesesCaja, carga);
  } else if (o.tipo === 'plataforma') {
    plataformasMensual(p, bot, e, mesesCaja, carga);
  } else if (o.tipo === 'hardware') {
    hardwareMensual(p, bot, e, mesesCaja, carga);
  } else if (o.tipo === 'inmobiliaria') {
    inmobiliariaMensual(p, bot, e, mesesCaja, carga);
  } else if (o.tipo === 'turismo') {
    turismoMensual(p, bot, e, mesesCaja, carga, false);
  } else if (o.tipo === 'educacion') {
    educacionMensual(p, bot, e, mesesCaja, carga, false);
  } else if (o.tipo === 'logistica') {
    logisticaMensual(p, bot, e, mesesCaja, carga, false);
  } else if (o.tipo === 'medios') {
    mediosMensual(p, bot, e, mesesCaja, carga, false);
  } else if (o.tipo === 'energia') {
    energiaMensual(p, bot, e, mesesCaja, false);
  } else if (o.tipo === 'servicios') {
    // Gente de cada nivel según lo que piden los proyectos (con poca caja no se suma a nadie).
    // (sin despedir por un mes flojo: indemnizar y volver a buscar cuesta más que esperar el próximo proyecto)
    const cartera = familiaDe(e).indicadores(p, e).cartera ?? 0;
    for (const id of ['juniors', 'seniors', 'gerentes']) {
      const a = area(e, id);
      const actual = Math.max(a.objetivo, personas(a));
      const c = carga[id] ?? 0;
      let nuevo = actual;
      // (contratar solo si la caja banca unos meses más de sueldos: los clientes pagan a dos meses o más)
      const costo = sueldoArea(p, e, a) * 1.4 * Math.max(1, Math.round(actual * 0.12));
      if (c > 1.0 * pf.dotacion && mesesCaja > 2.5 && caja(e.libro) > (u.gastos + costo) * 3) nuevo = actual + Math.max(1, Math.round(actual * 0.12));
      else if (c < 0.3 * pf.dotacion && actual > 0 && (cartera < 200 || mesesCaja < 2)) nuevo = actual - 1;
      if (nuevo !== a.objetivo) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: id, objetivo: nuevo });
    }
    // Un gerente más cuando se pierden pedidos por no llegar a preparar las propuestas (y el negocio gana),
    // o cuando hay más de cinco juniors y seniors por gerente.
    const g = area(e, 'gerentes');
    const pir = (personas(area(e, 'juniors')) + personas(area(e, 'seniors'))) / Math.max(1, personas(g) + (e.politicas.fundadorEnOperacion ? 1 : 0));
    const ult3 = o.meses.slice(-3);
    const perdidosPrep = ult3.reduce((s, m) => s + m.vencidas, 0);
    const ganados = ult3.reduce((s, m) => s + m.ganadas, 0);
    if (mesesCaja > 3 && u.ebitda > 0 && personas(g) >= g.objetivo && ((perdidosPrep > Math.max(2, ganados) && pf.expandir) || pir > 5 * pf.dotacion)) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'gerentes', objetivo: g.objetivo + 1 });
    // Con la IA disponible, el agresivo la usa toda; el sensato, la mitad; el ahorrador, nada.
    const ia = iaDisponible(p, o);
    const metaIA = pf.nombre === 'ahorrador' ? 0 : pf.nombre === 'agresivo' ? ia : pf.azar ? bot.az.entre(0, ia) : ia * 0.5;
    if (bot.meses % 12 === 6 && Math.abs(metaIA - o.automatizacion) > 0.04) fam(p, bot, e, { tipo: 'automatizacion', valor: metaIA });
  } else if (o.tipo === 'gastronomia') {
    // Un local gastado pierde clientes: se remodela cuando la ambientación cae y hay caja.
    for (const l of o.locales.filter((x) => x.estado === 'abierto' && x.ambientacion < 55)) {
      if (mesesCaja > 3) fam(p, bot, e, { tipo: 'remodelar', localId: l.id });
    }
  }
  // Con 10 personas o más, la última persona de administración no se despide (si no, se contrata y despide en loop).
  // En el súper, la ropa y la marca online la administración se busca sola: si el bot la toca, el juego la vuelve
  // a su número la semana siguiente y se paga una indemnización por mes.
  const adminSola = e.rubro === 'supermercado' || e.rubro === 'ropa' || e.rubro === 'marcaOnline' || e.operacion.tipo === 'industria' || e.operacion.tipo === 'biotec';
  if (!adminSola && e.equipo.areas.some((x) => x.id === 'administracion')) ajustarArea(p, bot, e, 'administracion', carga.administracion ?? 0, totalPersonas(e) >= 10 && personas(area(e, 'administracion')) > 0 ? 1 : 0);

  marketing(p, bot, e);

  // Plata: préstamo si falta, dividendos si sobra.
  if (pf.deuda !== 'nunca' && e.mora.vencido === 0 && e.financiamiento.prestamos.length < 3) {
    const falta = ((mesesCaja < 2.5 && u.ebitda < 0) || mesesCaja < 1) && (u.ventas > 0 || bot.meses < 12);
    if (pf.deuda === 'maxima' || falta) {
      const ev = evaluarPrestamo(p, e, 1, 36, true);
      const monto = Math.floor(ev.montoMaximo * (pf.deuda === 'maxima' ? 1 : 0.6));
      if (monto > Math.max(1, u.gastos * 0.5)) hacer(p, bot, { tipo: 'pedirPrestamo', empresaId: e.id, monto, plazoMeses: 36, garantiaPersonal: true });
    }
  }
  // Si falta poco para vender (o ya vende y crece) y el banco no alcanza, quien tiene ahorros pone una parte más (dos veces como mucho).
  const casiVende = 'funciones' in o && !o.funciones.some((f) => f.id === 'mvp' && f.estado === 'lanzada') && puedeVender(o);
  const creceYa = u.ventas > 0 && u.meses >= 3 && ultimos(e, 1).ventas >= u.ventas / 3;
  const reserva = costoDeVidaPleno(p) * 6;
  if (pf.deuda !== 'nunca' && mesesCaja < 1.5 && (bot.aportes ?? 0) < 2 && (casiVende || creceYa) && p.fundador.caja > reserva + u.gastos) {
    const monto = Math.floor(Math.min(p.fundador.caja - reserva, u.gastos * 4));
    if (hacer(p, bot, { tipo: 'aporteFundador', empresaId: e.id, monto })) bot.aportes = (bot.aportes ?? 0) + 1;
  }
  if (pf.dividendos && mesesCaja > 5 && u.ebitda > 0) {
    const sobra = Math.min(gananciasDistribuibles(e), c - u.gastos * 4);
    if (sobra > 0) hacer(p, bot, { tipo: 'dividendos', empresaId: e.id, monto: Math.floor(sobra * 0.5) });
  }

  // Crecer cuando el negocio da plata.
  const anio = ultimos(e, 12);
  if (pf.expandir && anio.meses >= 12 && anio.ebitda > 0 && mesesCaja > 6) {
    if (o.tipo === 'hogar' && bot.meses % 12 === 0) {
      const libre = PAISES[e.pais].ciudades.find((x) => !o.sucursales.some((s) => s.ciudadId === x.id));
      if (libre) fam(p, bot, e, { tipo: 'abrirSucursal', ciudadId: libre.id });
    } else if (o.tipo === 'gastronomia' && bot.meses % 12 === 0 && o.locales.every((l) => l.estado === 'abierto')) {
      fam(p, bot, e, { tipo: 'abrirLocal', ciudadId: e.ciudad, ubicacion: o.locales.length % 2 ? 'gastronomica' : 'barrio', mesas: 56, reciclado: true });
      if (o.locales.length >= 3 && o.cocinaCentral.estado === 'no') fam(p, bot, e, { tipo: 'cocinaCentral' });
    } else if (o.tipo === 'alarmas' && bot.meses % 12 === 0 && o.ciudades.every((x) => x.estado === 'operando')) {
      const libre = PAISES[e.pais].ciudades.find((x) => !o.ciudades.some((s) => s.ciudadId === x.id));
      if (libre) fam(p, bot, e, { tipo: 'abrirCiudad', ciudadId: libre.id });
    }
  }
  // Comida rápida: un local nuevo por año si el negocio da plata, con préstamo para la parte que no se financia
  // en cuotas (un local gasta mucho por mes: esperar seis meses de caja sería no crecer nunca).
  if (pf.expandir && o.tipo === 'rapida' && anio.meses >= 12 && anio.ebitda > 0 && bot.meses % 12 === 0 && o.locales.every((l) => l.estado === 'abierto')) {
    const n = o.locales.length;
    const fmt = n % 3 === 2 ? 'soloDelivery' : 'mostrador';
    const ub = n % 2 ? 'barrio' : 'avenida';
    const ciudades = [...PAISES[e.pais].ciudades].sort((a, b) => b.poblacion - a.poblacion);
    const ciudadId = n < 3 ? e.ciudad : ciudades[(n - 3) % ciudades.length].id;
    const necesario = costoObra(p, e, formatoRapido(fmt)) * 1.21 * 0.4 + alquilerLocal(p, e, ciudadId, ubicacionRapida(ub), formatoRapido(fmt)) * 3 + u.gastos * 2;
    if (c < necesario && pf.deuda !== 'nunca' && e.mora.vencido === 0 && e.financiamiento.prestamos.length < 3) {
      const ev = evaluarPrestamo(p, e, 1, 48, true);
      const monto = Math.floor(Math.min(ev.montoMaximo, necesario - c));
      if (monto > 0 && c + monto >= necesario) hacer(p, bot, { tipo: 'pedirPrestamo', empresaId: e.id, monto, plazoMeses: 48, garantiaPersonal: true });
    }
    if (caja(e.libro) >= necesario) fam(p, bot, e, { tipo: 'abrirLocal', ciudadId, ubicacion: ub, formato: fmt });
  }

  // Comercio: un local nuevo por año si el negocio da plata (con préstamo si hace falta), primero en la ciudad y después en las más grandes.
  // (con margen de sobra: un local nuevo pierde plata los primeros meses; en un súper el margen es finito)
  const margenMinimo = o.tipo === 'super' ? 0.02 : 0.08;
  if (pf.expandir && (o.tipo === 'super' || o.tipo === 'ropa') && anio.meses >= 12 && anio.ebitda > anio.ventas * margenMinimo && bot.meses % 12 === 0 && o.locales.every((l) => l.estado === 'abierto')) {
    const n = o.locales.length;
    const ciudades = [...PAISES[e.pais].ciudades].sort((a, b) => b.poblacion - a.poblacion);
    const ciudadId = n < 2 ? e.ciudad : ciudades[(n - 2) % ciudades.length].id;
    const ub = o.tipo === 'super' ? (n % 2 ? 'barrio' : 'avenida') : n % 3 === 2 ? 'shopping' : 'calle';
    const fmt = o.tipo === 'super' ? (o.locales.some((l) => l.formato === 'super') ? 'super' : 'almacen') : '';
    const necesario = (o.tipo === 'super' ? necesarioAbrir(p, e, ciudadId, ubicacionSuper(ub), formatoSuper(fmt)) : necesarioAbrirRopa(p, e, ciudadId, ubicacionRopa(ub))) + u.gastos * 2;
    // Se pide prestado como mucho el 40% (el agresivo, todo lo que falte).
    if (c < necesario && (pf.nombre === 'agresivo' || c >= necesario * 0.6) && pf.deuda !== 'nunca' && e.mora.vencido === 0 && e.financiamiento.prestamos.length < 3) {
      const ev = evaluarPrestamo(p, e, 1, 48, true);
      const monto = Math.floor(Math.min(ev.montoMaximo, necesario - c));
      if (monto > 0 && c + monto >= necesario) hacer(p, bot, { tipo: 'pedirPrestamo', empresaId: e.id, monto, plazoMeses: 48, garantiaPersonal: true });
    }
    if (caja(e.libro) >= necesario) fam(p, bot, e, { tipo: 'abrirLocal', ciudadId, ubicacion: ub, formato: fmt || undefined });
  }

  // Si todo se desmorona y no crece, cerrar a tiempo (antes de la quiebra) — salvo el agresivo, que aguanta.
  const hist = e.historial;
  const ventasAntes = hist.length >= 15 ? estadoResultados(sumarMovimientos(hist.slice(-15, -12))).ventas : 0;
  const creciendo = ventasAntes > 0 ? (u.ventas * 3) / ventasAntes > 1.15 : u.ventas > 0;
  // (en un comercio la mercadería entra en los gastos del mes: tener poco más de un mes de caja es lo normal)
  const mesesAlerta = o.tipo === 'super' || o.tipo === 'ropa' || o.tipo === 'industria' ? 0.6 : 1.5;
  // (una biotecnológica que está buscando socio o tiene ofertas en la mesa espera la respuesta)
  const esperaSocio = o.tipo === 'biotec' && (o.buscandoSocio != null || o.ofertas.length > 0);
  if (pf.nombre !== 'agresivo' && !(pf.inversores && conInversores(e)) && bot.meses > 30 && anio.ebitda < 0 && mesesCaja < mesesAlerta && !creciendo && !esperaSocio && e.mora.vencido === 0) {
    hacer(p, bot, { tipo: 'cerrarEmpresa', empresaId: e.id });
  }
}

/**
 * Salud: recepción o extracción según los pacientes, médicos por prestación donde la gente espera, un consultorio
 * más cuando no hay dónde atender, equipos (los del laboratorio en comodato; los de imágenes en cuotas) y, cuando
 * el negocio da plata, la acreditación y otra sede (un punto de extracción, en el laboratorio).
 */
function fintechMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number, carga: Record<string, number>): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'fintech') return;
  const D = datosFintech(e);
  const u = ultimos(e, 3);
  const maxi = (id: string) => ((mesesCaja > 3 || u.ebitda > 0) && u.ebitda > -u.gastos * 0.3 ? 400 : Math.max(0, personas(area(e, id))));
  // Gente según la carga: analistas, cobranzas, atención, sistemas y cumplimiento (sin sumar si se pierde mucha plata).
  for (const id of ['riesgo', 'cobranzas', 'atencion', 'tecnologia', 'cumplimiento']) {
    if (!e.equipo.areas.some((a) => a.id === id)) continue;
    const minimo = 0;
    ajustarArea(p, bot, e, id, carga[id] ?? 0, minimo, maxi(id));
  }
  // Vendedores a comercios: uno más cuando el negocio no pierde mucho y hay caja para un año de su sueldo.
  if (esPagos(e)) {
    const v = area(e, 'comerciales');
    const costo = sueldoArea(p, e, v) * 1.35;
    if (pf.expandir && mesesCaja > 8 && caja(e.libro) > costo * 12 && u.ebitda > -costo) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'comerciales', objetivo: v.objetivo + 1 });
    else if (mesesCaja < 2 && bot.meses >= 6 && v.objetivo > 1 && u.ebitda < 0) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'comerciales', objetivo: v.objetivo - 1 });
    const fraude = o.meses.slice(-3).reduce((s, m) => s + m.fraude, 0) / Math.max(1, o.meses.slice(-3).reduce((s, m) => s + m.tpv, 0));
    if (fraude > 0.001 && o.antifraude < 3 && mesesCaja > 6) fam(p, bot, e, { tipo: 'antifraude' });
    if (bot.meses % 6 === 0) fam(p, bot, e, { tipo: 'comision', valor: comisionReferencia(p, e, o.plazoAcreditacion) * (pf.azar ? bot.az.entre(0.8, 1.3) : pf.precio) });
  }
  // Si la mora se dispara, se endurece la aprobación; si está muy baja y sobra plata, se afloja.
  const m = mora90(o);
  for (const pr of D.productos) {
    const pol = o.politicas[pr.id];
    if (!pol.activo) continue;
    if (m > (esBanco(e) ? 0.05 : 0.1) && pol.puntajeMinimo < 760) fam(p, bot, e, { tipo: 'politica', producto: pr.id, puntajeMinimo: pol.puntajeMinimo + 20 });
    else if (m < 0.02 && o.semana.sinFondeo === 0 && pol.puntajeMinimo > 520 && pf.nombre !== 'ahorrador' && bot.meses > 12) fam(p, bot, e, { tipo: 'politica', producto: pr.id, puntajeMinimo: pol.puntajeMinimo - 10 });
    // La tasa sigue al mercado (la del banco central se mueve).
    if (bot.meses % 6 === 0) fam(p, bot, e, { tipo: 'politica', producto: pr.id, tasa: tasaMercado(p, e, pr) * (pf.azar ? bot.az.entre(0.8, 1.3) : pf.precio) });
  }
  // Fondeo: quien acepta deuda pide la línea (y después el fideicomiso) en cuanto se lo dan.
  if (pf.deuda !== 'nunca' && !esPagos(e)) {
    for (const f of o.fondeos) if (f.estado === 'no' && !requisitosFondeo(p, e, o, f.id)) fam(p, bot, e, { tipo: 'fondeo', id: f.id, activo: true });
  }
  // Productos nuevos cuando el negocio gana.
  const anio = ultimos(e, 12);
  if (pf.expandir && anio.meses >= 12 && anio.ebitda > 0 && mesesCaja > 6) {
    const pr = D.productos.find((x) => !o.politicas[x.id].activo && (!x.paraEmpresas || personas(area(e, 'oficiales')) > 0) && (!x.paraComercios || Object.values(o.comercios).reduce((a, b) => a + b, 0) > 200));
    if (pr) fam(p, bot, e, { tipo: 'politica', producto: pr.id, activo: true });
    if (esBanco(e) && D.productos.some((x) => x.paraEmpresas) && personas(area(e, 'oficiales')) === 0) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'oficiales', objetivo: 1 });
  }
  // Licencia propia cuando el patrimonio alcanza y la caja banca el trámite con holgura.
  const prop = D.licencias.find((l) => l.id !== 'socio' && l.id !== o.licencia.actual);
  if (pf.expandir && prop && !o.licencia.tramite && licenciaActual(e, o).id === 'socio' && patrimonioFintech(e) > deUSD(p, e.pais, prop.capitalMinimoUSD) * 1.2 && caja(e.libro) > desdeUSD(p, e.pais, prop.costoUSD[e.pais], 'servicios') * 4) fam(p, bot, e, { tipo: 'licencia', id: prop.id });
  // Un banco que gana abre sucursales.
  if (esBanco(e) && pf.expandir && anio.ebitda > 0 && mesesCaja > 12 && o.sucursales.length < 6 && bot.meses % 12 === 0) fam(p, bot, e, { tipo: 'sucursal', ciudadId: e.ciudad });
}

/** Margen sobre el costo estimado con el que cotiza una constructora según el perfil. */
function margenConstructora(_p: EstadoPartida, bot: Bot, e: Empresa, ajuste: 'indice' | 'fijo'): number {
  const pf = bot.perfil;
  const base = pf.azar ? bot.az.entre(0.05, 0.45) : 0.27 + (Math.min(pf.precio, 1.8) - 1) * 0.4;
  // (a precio fijo en la Argentina la inflación se come el margen: se cotiza más alto)
  return Math.max(-0.1, Math.min(0.5, base + (ajuste === "fijo" && e.pais === "AR" ? 0.08 : 0)));
}

function inmobiliariaMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number, carga: Record<string, number>): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'inmobiliaria') return;
  const c = caja(e.libro);
  const u = ultimos(e, 3);
  const maxi = (id: string) => (mesesCaja > 3 || u.ebitda > 0 ? 400 : Math.max(0, personas(area(e, id))));
  if (esDesarrolladora(e)) {
    const D = datosInmo(e);
    const activos = o.proyectos.filter((x) => x.estado !== 'cerrado');
    const enMarcha = activos.filter((x) => x.estado !== 'terminado');
    // Terreno nuevo: si no hay nada en marcha (o, quien se expande, cuando el anterior ya está en obra y sobra caja).
    const quiere = enMarcha.length === 0 || (pf.expandir && enMarcha.length < (pf.nombre === 'agresivo' ? 3 : 2) && enMarcha.every((x) => x.estado === 'obra') && mesesCaja > 12);
    if (quiere && bot.meses % (enMarcha.length === 0 ? 1 : 3) === 0) {
      // (lo que hay que poner de la propia caja: el terreno si no es canje, y una parte de la obra; el resto, inversores y compradores)
      const parte = pf.nombre === 'ahorrador' ? 0.18 : pf.nombre === 'agresivo' ? 0.04 : 0.08;
      const reserva = u.gastos * 6;
      const candidatos = o.terrenos
        .map((t) => {
          const canje = t.aceptaCanje && pf.nombre !== 'agresivo';
          const terreno = (canje ? 0 : precioTerreno(p, e, t)) * (1 + D.gastosCompraTerreno);
          const obra = t.m2 * inmoCostoM2(p, e, t.productoId);
          return { t, canje, necesario: terreno + obra * (parte + D.honorarios) + reserva };
        })
        .filter((x) => x.necesario <= c)
        .sort((a, b) => b.t.m2 - a.t.m2);
      const elegido = pf.azar ? candidatos[Math.floor(bot.az.sig() * candidatos.length)] : candidatos[0];
      if (elegido) fam(p, bot, e, { tipo: 'comprarTerreno', terrenoId: elegido.t.id, canje: elegido.canje });
    }
    for (const pr of o.proyectos) {
      if (pr.estado === 'cerrado') continue;
      if (pr.estado === 'permisos' && pr.fideicomiso === 0 && pf.nombre !== 'tramposo') {
        // Precio del perfil; fideicomiso para la obra (el ahorrador pone menos de afuera: le cuesta intereses).
        fam(p, bot, e, { tipo: 'precio', proyectoId: pr.id, valor: pf.azar ? bot.az.entre(0.75, 1.3) : Math.min(1.6, Math.max(0.6, pf.precio)) });
        const max = o.entregados > 0 ? D.fideicomiso.maximo : D.fideicomiso.maximoPrimero;
        fam(p, bot, e, { tipo: 'fideicomiso', proyectoId: pr.id, fraccion: pf.deuda === 'nunca' ? max * 0.6 : max });
        if (pf.nombre === 'ahorrador') fam(p, bot, e, { tipo: 'cupoPreventa', proyectoId: pr.id, valor: 1 });
      }
      // Préstamo de obra si la caja no alcanza para terminar (quien no se endeuda, nunca).
      if (pr.estado === 'obra' && !pr.prestamoId && pf.deuda !== 'nunca' && mesesCaja < 6 && o.entregados >= D.prestamoObra.antecedentes) fam(p, bot, e, { tipo: 'prestamoObra', proyectoId: pr.id, fraccion: D.prestamoObra.maximo * (pf.deuda === 'maxima' ? 1 : 0.6) });
      // Con poca caja, la obra va más lenta (cuesta menos por semana); con caja, normal.
      if (pr.estado === 'obra') {
        const ritmo = mesesCaja < 2 ? 0 : pf.nombre === 'agresivo' && mesesCaja > 8 ? 2 : 1;
        if (ritmo !== pr.ritmo) fam(p, bot, e, { tipo: 'ritmo', proyectoId: pr.id, valor: ritmo });
      }
      // Terminado y sin vender: se baja el precio de a poco (o se alquila, en el modelo de renta).
      if (pr.estado === 'terminado' && inmoDisponibles(pr) > 0) {
        if (e.modelo === 'renta' && !pf.azar) fam(p, bot, e, { tipo: 'alquilar', proyectoId: pr.id, valor: true });
        else if (bot.meses % 3 === 0 && pr.precioRelativo > 0.75) fam(p, bot, e, { tipo: 'precio', proyectoId: pr.id, valor: pr.precioRelativo - 0.05 });
      }
    }
    if (!o.inmobiliarias && pf.nombre !== 'ahorrador' && o.proyectos.some((x) => inmoDisponibles(x) > 0)) fam(p, bot, e, { tipo: 'inmobiliarias', valor: true });
    if (o.proyectos.some((x) => x.estado === 'permisos')) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'arquitectura', objetivo: Math.max(area(e, 'arquitectura').objetivo, 1) });
    else ajustarArea(p, bot, e, 'arquitectura', carga.arquitectura ?? 0, 0, maxi('arquitectura'));
    // (un jefe de obra por edificio en obra, como mucho)
    ajustarArea(p, bot, e, 'direccionObra', carga.direccionObra ?? 0, 0, Math.min(maxi('direccionObra'), o.proyectos.filter((x) => x.estado === 'obra').length));
    // (un vendedor por proyecto con unidades a la venta, como mucho)
    ajustarArea(p, bot, e, 'ventas', carga.ventas ?? 0, 0, Math.min(maxi('ventas'), o.proyectos.filter((x) => inmoDisponibles(x) >= 4 && x.estado !== 'cerrado').length));
    return;
  }
  // Constructora: cuadrillas y jefes según las obras; presupuestistas cuando hay con qué.
  // Una cuadrilla (un capataz) por cada lo que piden las obras para llegar a tiempo; sin obras, ninguna.
  const cap = area(e, 'capataces');
  const pide = o.obras.filter((x) => !x.terminada).reduce((s2, x) => {
    const t = datosInmo(e).tiposObra!.find((y) => y.id === x.tipoObraId)!;
    return s2 + ((1 - x.avance) * x.m2) / Math.max(1, x.semanaInicio + x.semanasPlazo - p.semana) / t.m2PorCuadrilla;
  }, 0);
  // (sin echar a nadie mientras haya obras u ofertas abiertas: echar y volver a tomar cuesta indemnizaciones)
  const necesita = Math.min(maxi('capataces') + 2, Math.ceil(pide * pf.dotacion - 0.15));
  const ocupado = o.obras.some((x) => !x.terminada) || o.licitaciones.some((x) => x.oferta != null);
  const metaCap = necesita >= cap.objetivo ? necesita : ocupado ? cap.objetivo : Math.max(necesita, cap.objetivo - 1);
  if (metaCap !== cap.objetivo) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'capataces', objetivo: Math.max(0, metaCap) });
  ajustarArea(p, bot, e, 'ingenieros', carga.ingenieros ?? 0, 0, maxi('ingenieros'));
  const pres = area(e, 'presupuestos');
  const metaPres = mesesCaja > 6 && bot.meses >= 6 ? Math.max(1, Math.round(pf.dotacion * (o.m2Construidos > 5_000 ? 2 : 1))) : mesesCaja < 2 ? 0 : pres.objetivo;
  if (metaPres !== pres.objetivo) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'presupuestos', objetivo: metaPres });
  if (!o.obraPublica && pf.expandir && o.m2Construidos >= 1_500 && mesesCaja > 4) fam(p, bot, e, { tipo: 'obraPublica', valor: true });
  // Se cotiza en lo que haya, de lo más grande que se pueda llevar (con la caja que hace falta para arrancar).
  const veces = pf.nombre === 'agresivo' ? 12 : pf.nombre === 'ahorrador' ? 4 : 7;
  const lleno = (carga.capataces ?? 0) > 2.5 * pf.dotacion;
  for (const l of [...o.licitaciones].sort((a, b) => b.costoEstimado - a.costoEstimado)) {
    if (l.oferta != null || lleno || puedeOfertar(p, e, l)) continue;
    if (o.licitaciones.filter((x) => x.oferta != null).length >= maxOfertas(p, e)) break;
    if (l.costoEstimado > Math.max(c, 0) * veces) continue;
    fam(p, bot, e, { tipo: 'ofertar', licitacionId: l.id, margen: margenConstructora(p, bot, e, l.ajuste) });
  }
}

function turismoMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number, carga: Record<string, number>, inicio: boolean): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'turismo') return;
  const u = ultimos(e, 3);
  if (o.hoteles.length > 0) {
    for (const h of o.hoteles) {
      if (inicio) {
        // Tarifas del perfil respecto de la zona; precio dinámico para casi todos (el ahorrador no paga a nadie que lo maneje).
        const f = pf.azar ? bot.az.entre(0.8, 1.3) : Math.min(1.5, Math.max(0.6, pf.precio));
        fam(p, bot, e, { tipo: 'tarifasFactor', hotelId: h.id, factor: f });
        fam(p, bot, e, { tipo: 'hotel', hotelId: h.id, precioDinamico: pf.nombre !== 'ahorrador', cupoMayoristas: pf.nombre === 'ahorrador' ? 0.2 : pf.azar ? Math.round(bot.az.entre(0, 3)) / 10 : 0.1 });
        if (pf.azar && bot.az.sig() < 0.2) fam(p, bot, e, { tipo: 'hotel', hotelId: h.id, ota: false });
        continue;
      }
      if (h.estado !== 'abierto') continue;
      // Si se llena y rechaza gente, sube un poco; si está muy vacío, baja (sin perforar lo que quiere el perfil).
      const ocup = h.semana.ocupacion;
      if (bot.meses % 2 === 0 && !pf.azar) {
        if (ocup > 0.92 && h.semana.rechazadas > h.semana.vendidas * 0.1) fam(p, bot, e, { tipo: 'tarifasFactor', hotelId: h.id, factor: 1.04 });
        else if (ocup < 0.45 && pf.nombre !== 'precioMaximo' && pf.nombre !== 'precioAlto') fam(p, bot, e, { tipo: 'tarifasFactor', hotelId: h.id, factor: 0.97 });
      }
      // Renovar cuando las habitaciones están gastadas (si hay caja).
      if (h.estadoHabitaciones < (pf.nombre === 'ahorrador' ? 45 : 60) && h.enRenovacion === 0 && mesesCaja > 4) fam(p, bot, e, { tipo: 'renovar', hotelId: h.id, parte: 0.25 });
    }
    // Otro hotel cuando el primero anda bien y sobra caja.
    const abiertos = o.hoteles.filter((h) => h.estado === 'abierto');
    if (pf.expandir && !inicio && abiertos.length === o.hoteles.length && u.ebitda > 0 && mesesCaja > (pf.nombre === 'agresivo' ? 6 : 12) && bot.meses % 6 === 0 && o.hoteles.length < (pf.nombre === 'agresivo' ? 5 : 3)) {
      const ds = destinosDe(e.pais).filter((d) => !o.hoteles.some((h) => h.destinoId === d.id));
      const d = ds[Math.floor(bot.az.sig() * ds.length)];
      if (d) fam(p, bot, e, { tipo: 'abrirHotel', destinoId: d.id, habitaciones: pf.nombre === 'agresivo' ? 60 : 40, propio: false });
    }
    return;
  }
  // Agencia: márgenes del perfil, agentes según la demanda que se pierde, cupos si es operador.
  if (inicio) {
    const f = pf.azar ? bot.az.entre(0.7, 1.4) : Math.min(1.8, Math.max(0.5, pf.precio));
    fam(p, bot, e, { tipo: 'margenes', factor: f });
    if (pf.nombre === 'ahorrador') fam(p, bot, e, { tipo: 'agencia', pagoAlReservar: true });
    if (pf.nombre === 'agresivo' || pf.inversores) fam(p, bot, e, { tipo: 'agencia', empresas: true });
    return;
  }
  const maxi = mesesCaja > 3 || u.ebitda > 0 ? 400 : Math.max(0, personas(area(e, 'agentes')));
  ajustarArea(p, bot, e, 'agentes', carga.agentes ?? 0, 1, maxi);
  ajustarArea(p, bot, e, 'operaciones', carga.operaciones ?? 0, 1, maxi);
  if (!o.empresas && pf.expandir && bot.meses >= 18 && u.ebitda > 0) fam(p, bot, e, { tipo: 'agencia', empresas: true });
  // Operador: cupos para los paquetes en temporada alta, a 3 meses, del tamaño de lo que se vende.
  if ((e.modelo === 'operador' || pf.nombre === 'agresivo') && mesesCaja > 4 && bot.meses % 3 === 0) {
    const dem = demandaPaquetesExplicada(p, e).filter((x) => x.pico).sort((a, b) => b.pedidos - a.pedidos)[0];
    if (dem) {
      const plazas = Math.round(dem.pedidos * 4.33 * (pf.nombre === 'agresivo' ? 0.9 : 0.6));
      if (plazas >= 5) fam(p, bot, e, { tipo: 'comprarCupo', paqueteId: dem.id, mesesAdelante: Math.max(1, Math.round((dem.semanaViaje - p.semana) / 4.33)), plazas });
    }
  }
}

function educacionMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number, carga: Record<string, number>, inicio: boolean): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'educacion') return;
  const u = ultimos(e, 3);
  if (esColegio(e)) {
    // La cuota se sigue cada mes contra la de la zona (con inflación, como hacen los colegios), según el perfil.
    if (inicio) bot.precioBio = { cuota: pf.azar ? bot.az.entre(0.8, 1.3) : Math.min(1.5, Math.max(0.6, pf.precio)) };
    const f = bot.precioBio?.cuota ?? 1;
    const objetivo = cuotaReferencia(p, e, o.propuestas) * f;
    if (Math.abs(objetivo / Math.max(1, o.cuota) - 1) > 0.02) {
      if (!fam(p, bot, e, { tipo: 'cuota', cuota: objetivo })) fam(p, bot, e, { tipo: 'cuota', cuota: o.cuota * (1 + o.topeAumento / 12) });
    }
    if (inicio) {
      if (pf.nombre === 'precioMinimo' || pf.nombre === 'ahorrador') fam(p, bot, e, { tipo: 'becas', becas: 0.02 });
      return;
    }
    // Más divisiones cuando sobran familias sin vacante (si hay aulas); si faltan aulas y sobra caja, se amplía.
    const sinLugar = o.grados.reduce((s, g) => s + g.sinLugar, 0);
    const ultimo = o.ultimoCiclo?.sinLugar ?? 0;
    if (pf.expandir && bot.meses % 4 === 0 && Math.max(sinLugar, ultimo) > o.alumnosPorAula * 1.5) {
      for (const nivel of o.niveles) {
        if (o.divisiones[nivel] < 3 && fam(p, bot, e, { tipo: 'divisiones', nivel, divisiones: o.divisiones[nivel] + 1 })) break;
      }
      if (o.aulasEnObra === 0 && u.ebitda > 0 && mesesCaja > (pf.nombre === 'agresivo' ? 4 : 8)) fam(p, bot, e, { tipo: 'ampliar', aulas: pf.nombre === 'agresivo' ? 8 : 4 });
    }
    // Con el colegio lleno y ganando, se abre la secundaria (el que expande).
    if (pf.expandir && !o.niveles.includes('secundaria') && bot.meses >= 30 && u.ebitda > 0 && mesesCaja > 8) {
      fam(p, bot, e, { tipo: 'abrirNivel', nivel: 'secundaria' });
      const nec = necesidadesColegio(o);
      if (nec.proximo > o.aulas + o.aulasEnObra && o.aulasEnObra === 0) fam(p, bot, e, { tipo: 'ampliar', aulas: Math.min(12, nec.proximo - o.aulas) });
    }
    // Propuestas: el agresivo suma deportes y tecnología cuando le va bien.
    if ((pf.nombre === 'agresivo' || pf.azar) && bot.meses % 12 === 6 && u.ebitda > 0 && mesesCaja > 6) {
      const nueva = ['deportes', 'tecnologia', 'jornada'].find((x) => !o.propuestas.includes(x));
      if (nueva) fam(p, bot, e, { tipo: 'propuesta', propuesta: nueva, activa: true });
    }
    return;
  }
  // Cursos online: precios del perfil, equipo según la carga, cursos nuevos en los temas con más demanda.
  if (inicio) {
    fam(p, bot, e, { tipo: 'precios', factor: pf.azar ? bot.az.entre(0.7, 1.4) : Math.min(1.8, Math.max(0.5, pf.precio)) });
    if (pf.nombre === 'agresivo' || pf.inversores) fam(p, bot, e, { tipo: 'empresas', activo: true });
    hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'produccion', objetivo: 1 });
    return;
  }
  const maxi = mesesCaja > 3 || u.ebitda > 0 ? 400 : Math.max(0, personas(area(e, 'tutores')));
  ajustarArea(p, bot, e, 'tutores', carga.tutores ?? 0, 1, maxi);
  if (o.empresas) ajustarArea(p, bot, e, 'ventas', carga.ventas ?? 0, 1, maxi);
  const enProd = o.cursos.filter((c) => c.estado === 'produccion' || c.actualizando).length;
  const activos = o.cursos.filter((c) => c.estado === 'activo');
  const prodA = area(e, 'produccion');
  if (enProd === 0 && prodA.objetivo > 1 && mesesCaja < 6) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'produccion', objetivo: prodA.objetivo - 1 });
  else if (enProd >= 3 && mesesCaja > 8 && u.ebitda > 0 && prodA.objetivo < 6) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'produccion', objetivo: prodA.objetivo + 1 });
  if (!o.empresas && pf.expandir && bot.meses >= 18 && u.ebitda > 0) fam(p, bot, e, { tipo: 'empresas', activo: true });
  // Actualizar los cursos que envejecieron y retirar los que ya casi no venden.
  for (const c of activos) {
    if (!c.actualizando && c.calidad < c.calidadInicial - 15 && mesesCaja > 3 && pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'actualizarCurso', cursoId: c.id });
    else if (c.ventasMes < 2 && p.semana - c.semanaLanzamiento > 104) fam(p, bot, e, { tipo: 'retirarCurso', cursoId: c.id });
  }
  // Un curso nuevo cuando la caja lo banca: el tema que más vende y donde menos cursos propios hay.
  const tope = pf.nombre === 'ahorrador' ? 4 : pf.nombre === 'agresivo' || pf.inversores ? 25 : 12;
  if (pf.expandir || activos.length < 3) {
    if (enProd < Math.max(1, prodA.objetivo) && activos.length + enProd < tope && mesesCaja > (pf.nombre === 'agresivo' || activos.length < 4 ? 2.5 : 5) && bot.meses % 2 === 0) {
      const dem = demandaTemasExplicada(p, e)
        .map((d) => ({ ...d, n: o.cursos.filter((c) => c.temaId === d.temaId && c.estado !== 'retirado').length }))
        .sort((a, b) => b.mercado / (1 + b.n * 2) - a.mercado / (1 + a.n * 2));
      const d = pf.azar ? dem[Math.floor(bot.az.sig() * dem.length)] : dem[0];
      if (d) {
        const prof = pf.nombre === 'precioMaximo' || ((pf.azar || pf.nombre === 'precioAlto' || pf.nombre === 'sensato') && bot.az.sig() < 0.4);
        const propio = !(pf.nombre === 'ahorrador' || (pf.azar && bot.az.sig() < 0.3));
        const costo = eduCostoCurso(p, e, eduTema(d.temaId), propio, prof ? 'profesional' : 'basico');
        if (caja(e.libro) > costo * 4) fam(p, bot, e, { tipo: 'producirCurso', temaId: d.temaId, propio, nivel: prof ? 'profesional' : 'basico' });
      }
    }
  }
}

function energiaMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number, inicio: boolean): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'energia') return;
  const c = caja(e.libro);
  const quiere = (id: string, n: number) => {
    const a = area(e, id);
    if (a.objetivo !== n) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: id, objetivo: n });
  };
  const arriesgado = pf.nombre === 'agresivo' || pf.inversores;
  if (inicio) {
    const mant = pf.azar ? ['minimo', 'normal', 'preventivo'][Math.floor(bot.az.sig() * 3)] : pf.nombre === 'ahorrador' || pf.nombre === 'precioMinimo' ? 'minimo' : pf.nombre === 'precioAlto' || pf.nombre === 'precioMaximo' ? 'preventivo' : 'normal';
    fam(p, bot, e, { tipo: 'mantenimiento', valor: mant });
    if (e.rubro === 'baterias') fam(p, bot, e, { tipo: 'ciclos', valor: pf.nombre === 'agresivo' || (pf.azar && bot.az.sig() < 0.5) ? 2 : 1 });
  }
  // Las ofertas de compra de un fondo: las toma el que quiere hacer caja (o el que está corto).
  for (const of of o.ofertas.filter((x) => x.tipo === 'compra')) {
    if (pf.nombre === 'ahorrador' || mesesCaja < 2 || (pf.azar && bot.az.sig() < 0.3)) fam(p, bot, e, { tipo: 'venderActivo', activoId: of.activoId });
  }
  if (e.rubro === 'petroleo') {
    const P = datosPet();
    // Operarios para recorrer los pozos (el fundador cuenta como uno) e ingenieros cuando hay muchos.
    quiere('campo', Math.max(0, Math.ceil(operariosNecesarios(o) * (pf.nombre === 'ahorrador' ? 0.8 : 1) - 1.05)));
    const pozos = enOperacion(o).reduce((s, a) => s + (a.clase === 'noConvencional' ? 0 : a.pozos), 0);
    quiere('ingenieria', pozos >= 12 && mesesCaja > 3 ? Math.min(3, Math.floor(pozos / 12)) : 0);
    // Cobertura: el prudente fija parte del precio todos los años; el agresivo vive del precio del día.
    if (o.cobertura.semanas === 0 && !arriesgado && pf.nombre !== 'precioMaximo') {
      const parte = pf.nombre === 'ahorrador' ? 0.8 : pf.azar ? bot.az.entre(0.3, 0.8) : 0.5;
      if (!pf.azar || bot.az.sig() < 0.5) fam(p, bot, e, { tipo: 'cobertura', parte, semanas: 52 });
    }
    for (const a of enOperacion(o)) {
      if (a.clase === 'noConvencional' || a.clase === 'exploratorio') continue;
      const m = margenBarril(p, e, o, a).margen;
      // Pozos que pierden plata con un barril normal: se tapan.
      if (m < -3 && a.reservas < 20_000) {
        fam(p, bot, e, { tipo: 'abandonar', activoId: a.id });
        continue;
      }
      const costo = deUSD(p, e.pais, P.estimulacion.costoUSD[e.pais]);
      const cada = pf.nombre === 'ahorrador' ? 12 : arriesgado ? 3 : 6;
      if (a.semanasObra === 0 && m > 12 && c > costo * 3 && mesesCaja > 3 && bot.meses % cada === 0) fam(p, bot, e, { tipo: 'estimular', activoId: a.id });
      if (pf.expandir && a.clase === 'maduro' && a.reservas > 120_000 && c > deUSD(p, e.pais, P.relleno.costoUSD[e.pais]) * (arriesgado ? 0.5 : 1.2) && bot.meses % 6 === 2) fam(p, bot, e, { tipo: 'perforar', activoId: a.id });
    }
    // Comprar más pozos: con préstamo, si la parte propia entra con holgura.
    for (const of of o.ofertas.filter((x) => x.tipo === 'yacimiento')) {
      if (!pf.expandir) break;
      const propio = of.precio * (pf.nombre === 'ahorrador' ? 1 : 0.5);
      const valor = deUSD(p, e.pais, valorPozosUSD(p, e, o, { clase: 'maduro', porPozo: of.porPozo ?? 1, calidad: of.calidad ?? 0.93, pozos: of.pozos ?? 1, declinacion: P.declinacionMaduro, declinacionFinal: P.declinacionMaduro, reservas: of.reservas ?? 0, parte: 1 }));
      if (of.precio < valor * (pf.azar ? 1.1 : 0.85) && c > propio * (arriesgado ? 1.1 : 1.6) && mesesCaja > 3) fam(p, bot, e, { tipo: 'comprarYacimiento', ofertaId: of.id, deuda: pf.nombre === 'ahorrador' ? 0 : 1 });
    }
    // Socio en pozos grandes: el agresivo (y el azaroso) arriesga; el sensato, solo en no convencional y con mucha caja.
    for (const of of o.ofertas.filter((x) => x.tipo === 'socio')) {
      const expl = of.clase === 'exploratorio';
      const quiereEntrar = expl ? pf.nombre === 'agresivo' || (pf.azar && bot.az.sig() < 0.3) : arriesgado || pf.azar || (pf.nombre === 'sensato' && mesesCaja > 12);
      const parte = expl ? 0.05 : arriesgado ? 0.2 : 0.1;
      if (quiereEntrar && c > of.precio * parte * (arriesgado ? 1.2 : 2)) fam(p, bot, e, { tipo: 'entrarSocio', ofertaId: of.id, parte });
    }
    for (const a of o.activos.filter((x) => x.clase === 'exploratorio' && x.etapa === 'listo')) {
      if (!fam(p, bot, e, { tipo: 'desarrollarHallazgo', activoId: a.id })) fam(p, bot, e, { tipo: 'venderActivo', activoId: a.id });
    }
    return;
  }
  // Solar y baterías.
  const R = datosRen(e);
  const enDes = o.activos.filter((a) => a.etapa === 'desarrollo').length;
  const enCamino = o.activos.filter((a) => a.etapa === 'desarrollo' || a.etapa === 'conexion').length;
  const ops = enOperacion(o);
  quiere('desarrollo', enDes >= 2 && mesesCaja > 6 ? Math.min(4, enDes - 1) : 0);
  // Técnicos para los parques (más los que instalan techos, en solar).
  const techos = e.rubro === 'solar' && pf.nombre !== 'precioMaximo' && (ops.length === 0 || pf.nombre === 'ahorrador' || mesesCaja < 6) ? Math.min(pf.nombre === 'agresivo' ? 3 : 2, Math.floor(demandaInstalacion(p, e, o))) : 0;
  if (e.rubro === 'solar' && techos !== o.instalacion) fam(p, bot, e, { tipo: 'instalacion', cantidad: techos });
  quiere('operacion', Math.ceil(tecnicosNecesarios(e, o) + techos));
  if (e.rubro === 'baterias') {
    quiere('mercado', ops.length > 0 && mesesCaja > 3 ? Math.min(3, Math.ceil(ops.reduce((s, a) => s + a.mw, 0) / 40)) : 0);
    for (const a of ops) {
      if (a.salud < 0.8 && mesesCaja > 6 && pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'reponerCeldas', activoId: a.id });
    }
  }
  // Contratos: el prudente firma siempre (el banco presta más); el que apuesta al mercado, nunca.
  for (const of of o.ofertas.filter((x) => x.tipo === 'contrato')) {
    const firma = pf.nombre === 'precioMaximo' ? false : pf.azar ? bot.az.sig() < 0.6 : true;
    fam(p, bot, e, firma ? { tipo: 'aceptarContrato', ofertaId: of.id } : { tipo: 'rechazar', ofertaId: of.id });
  }
  // Proyectos listos: construir si la parte propia entra en la caja; si no, venderlos.
  for (const a of o.activos.filter((x) => x.etapa === 'listo')) {
    const capex = capexActivo(p, e, o, a);
    const ganancia = gananciaAnualUSD(p, e, o, a, a.contrato, a.contrato ? o.precio : 0.5 + o.precio * 0.5).ebitdaUSD;
    const dp = deudaPosible(p, e, o, a, capex, ganancia);
    const propio = capex - (pf.nombre === 'ahorrador' ? 0 : dp.maximo);
    const espera = a.contrato || pf.nombre === 'precioMaximo' || pf.azar || bot.meses % 4 === 3;
    if (c > propio * (arriesgado ? 0.5 : 1.15) && (pf.nombre !== 'ahorrador' || c > capex * 1.3)) fam(p, bot, e, { tipo: 'construir', activoId: a.id, deuda: pf.nombre === 'ahorrador' ? 0 : 1 });
    else if (espera) fam(p, bot, e, { tipo: 'venderActivo', activoId: a.id });
  }
  // Proyectos nuevos: el más grande cuyo desarrollo entra holgado en la caja.
  const tope = pf.nombre === 'ahorrador' ? 1 : arriesgado ? 4 : 2;
  // (de a un proyecto en papeles por vez: los papeles se comen la caja; el que espera a la red casi no gasta)
  if (!inicio && enDes === 0 && enCamino < tope && mesesCaja > (enCamino === 0 ? 2 : 8)) {
    // (desarrollarlo cuesta el total afuera más la conexión, durante un año largo: tiene que entrar varias veces en la caja)
    const tamanos = [...R.tamanos].reverse();
    // (y que quede para bancar los gastos fijos mientras la red contesta: un año en la Argentina, más en EE. UU.)
    const gastoMes = mesesCaja > 0 ? c / mesesCaja : 0;
    const reserva = arriesgado ? 0 : gastoMes * (e.pais === 'AR' ? 12 : 15);
    // (sin nada en camino, el más chico aunque no sobre: quedarse quieto es morir seguro)
    const mw = tamanos.find((t) => desarrolloTotal(p, e, t) * (arriesgado ? 1.3 : 1.8) + reserva < c) ?? (enCamino === 0 && desarrolloTotal(p, e, R.tamanos[0]) * 1.2 < c ? R.tamanos[0] : 0);
    if (mw > 0) fam(p, bot, e, { tipo: 'nuevoProyecto', mw, horas: e.rubro === 'baterias' ? (pf.nombre === 'precioAlto' || (pf.azar && bot.az.sig() < 0.5) ? 4 : 2) : 0, seguimiento: e.rubro === 'solar' && (pf.nombre === 'precioAlto' || pf.nombre === 'agresivo') });
  }
}

function mediosMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number, carga: Record<string, number>, inicio: boolean): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'medios') return;
  const u = ultimos(e, 3);
  const c = caja(e.libro);
  const quiere = (id: string, n: number) => {
    const a = area(e, id);
    if (a.objetivo !== n) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: id, objetivo: n });
  };
  if (e.rubro === 'noticias') {
    if (inicio) {
      const linea = pf.azar ? ['seria', 'equilibrada', 'sensacionalista'][Math.floor(bot.az.sig() * 3)] : pf.nombre === 'precioMinimo' ? 'sensacionalista' : pf.nombre === 'precioAlto' || pf.nombre === 'precioMaximo' ? 'seria' : o.linea;
      fam(p, bot, e, { tipo: 'linea', linea });
      if (pf.nombre === 'precioMaximo') fam(p, bot, e, { tipo: 'muro', muro: 'duro' });
      else if (pf.nombre === 'precioAlto' || pf.inversores) fam(p, bot, e, { tipo: 'muro', muro: 'poroso' });
      fam(p, bot, e, { tipo: 'precioSuscripcion', precio: precioSuscripcionReferencia(p, e) * Math.min(1.6, Math.max(0.6, pf.precio)) });
      // La pauta oficial en la Argentina: la toman todos menos los que apuestan a la credibilidad (o al azar).
      if (e.pais === 'AR' && (pf.azar ? bot.az.sig() < 0.5 : pf.nombre !== 'precioAlto' && pf.nombre !== 'precioMaximo')) fam(p, bot, e, { tipo: 'pautaOficial', activo: true });
      const costo = sueldoArea(p, e, area(e, 'periodistas')) * 1.35;
      quiere('periodistas', Math.max(0, Math.min(6, Math.floor((c / Math.max(1, costo * 12)) * pf.dotacion))));
      return;
    }
    const per = area(e, 'periodistas');
    const nPer = Math.max(per.objetivo, personas(per));
    const costo = sueldoArea(p, e, per) * 1.35;
    if (u.ebitda > 0 && mesesCaja > 4 && c > costo * 6 && bot.meses % 2 === 0) quiere('periodistas', nPer + Math.max(1, Math.round(nPer * 0.15 * pf.dotacion)));
    else if (mesesCaja < 2.5 && u.ebitda < 0 && nPer > 1) quiere('periodistas', nPer - 1);
    if (nPer >= 4 && area(e, 'audiencia').objetivo < Math.min(4, Math.floor(nPer / 5) + 1) && mesesCaja > 3) quiere('audiencia', Math.min(4, Math.floor(nPer / 5) + 1));
    const comercial = o.audiencia > 80_000 ? Math.min(10, 1 + Math.floor(o.audiencia / 1_000_000)) : 0;
    if (comercial !== area(e, 'comercial').objetivo && (comercial < area(e, 'comercial').objetivo || mesesCaja > 3)) quiere('comercial', comercial);
    if (o.evento === 0 && o.audiencia > 200_000 && mesesCaja > 4 && bot.meses % 6 === 3 && pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'evento' });
    const ref = precioSuscripcionReferencia(p, e) * Math.min(1.6, Math.max(0.6, pf.precio));
    if (Math.abs(ref / Math.max(1, o.precioSuscripcion) - 1) > 0.1) fam(p, bot, e, { tipo: 'precioSuscripcion', precio: ref });
    // Con audiencia grande y lectores que confían, el sensato prueba el muro poroso.
    if (o.muro === 'gratis' && pf.expandir && o.audiencia > 1_000_000 && o.credibilidad > 60 && bot.meses % 12 === 0) fam(p, bot, e, { tipo: 'muro', muro: 'poroso' });
    return;
  }
  if (e.rubro === 'cine') {
    const activos = proyectosActivos(o);
    const enMarcha = activos.filter((x) => x.estado === 'rodaje' || x.estado === 'post' || x.estado === 'financiacion').length;
    // Publicidades y videos para empresas: la base que banca la productora entre proyecto y proyecto.
    const publi = pf.nombre === 'precioMaximo' ? 0 : pf.nombre === 'ahorrador' || e.modelo === 'encargo' ? 2 : mesesCaja < 4 ? 2 : pf.inversores && mesesCaja > 10 ? 0 : 1;
    if (publi !== o.encargo) fam(p, bot, e, { tipo: 'encargo', personas: publi });
    // El fundador produce y escribe: queda libre para los guiones.
    quiere('produccion', Math.min(4, enMarcha) + publi);
    if (activos.length >= 2 && pf.expandir && mesesCaja > 6) quiere('ventas', 1);
    else if (mesesCaja < 2 && u.ebitda < 0) quiere('ventas', 0);
    for (const x of activos.filter((y) => y.estado === 'financiacion')) {
      const oferta = o.ofertas.find((y) => y.proyectoId === x.id);
      const prev = preventaPosible(p, e, o, x);
      const preventa = pf.nombre === 'agresivo' ? prev * 0.5 : prev;
      const propio = x.presupuesto * (1 - preventa * 0.9) - x.gastado;
      const ceder = pf.nombre !== 'precioMaximo';
      const neto = propio - (ceder ? incentivoEsperado(e, x, 0) * 0.85 : 0);
      const socio = Math.min(0.8, Math.max(0, 1 - (c * (pf.nombre === 'agresivo' ? 0.9 : 0.6)) / Math.max(1, neto)));
      const independiente = pf.nombre === 'agresivo' || pf.azar || pf.nombre === 'precioAlto' || pf.nombre === 'precioMaximo';
      if (oferta && (e.modelo === 'encargo' || !independiente || socio >= 0.8)) {
        fam(p, bot, e, { tipo: 'aceptarEncargo', proyectoId: x.id });
        continue;
      }
      if (e.modelo === 'encargo' && !independiente && bot.meses % 6 !== 0) continue;
      const estreno = pf.azar ? (bot.az.sig() < 0.5 ? 'salas' : 'plataforma') : e.cliente === 'salas' ? 'salas' : 'plataforma';
      fam(p, bot, e, { tipo: 'rodar', proyectoId: x.id, preventa, socio, estreno, cederIncentivo: ceder });
    }
    for (const x of activos.filter((y) => y.estado === 'post' && y.festival === 'no' && y.estimada >= 66)) if (pf.nombre !== 'ahorrador' && mesesCaja > 2) fam(p, bot, e, { tipo: 'festival', proyectoId: x.id });
    const tope = pf.nombre === 'ahorrador' ? 1 : pf.nombre === 'agresivo' || pf.inversores ? 4 : 2;
    const enDes = activos.filter((x) => x.estado === 'desarrollo').length;
    if (activos.length < tope && enDes === 0 && mesesCaja > (activos.length === 0 ? 1 : 5)) {
      const gs = generosDe(e);
      const g = pf.azar ? gs[Math.floor(bot.az.sig() * gs.length)] : [...gs].sort((a, b) => (b.plataformas ?? 1) * (e.cliente === 'salas' ? (b.taquilla ?? 1) : 1) / (b.costo ?? 1) - (a.plataformas ?? 1) * (e.cliente === 'salas' ? (a.taquilla ?? 1) : 1) / (a.costo ?? 1))[0];
      const grande = lanzados(o).length >= 2 && o.prestigio > 55 && mesesCaja > 10;
      // Se arranca con un documental (barato); una película cuando ya hay algo hecho y caja; una serie, solo con prestigio.
      const formato = pf.nombre === 'ahorrador' || lanzados(o).length === 0 || e.segmento === 'barato' ? 'documental' : grande && (pf.nombre === 'agresivo' || pf.inversores) ? 'serie' : 'pelicula';
      fam(p, bot, e, { tipo: 'nuevaProduccion', formato, genero: g.id, estreno: e.cliente === 'salas' ? 'salas' : 'plataforma' });
    }
    if (enDes >= 2 && mesesCaja > 6) quiere('desarrollo', Math.min(4, Math.max(area(e, 'desarrollo').objetivo, enDes)));
    else if (enDes === 0 && area(e, 'desarrollo').objetivo > 1 && mesesCaja < 6) quiere('desarrollo', 1);
    return;
  }
  // Videojuegos.
  const dev = area(e, 'desarrollo');
  const costoDev = sueldoArea(p, e, dev) * 1.35;
  if (inicio) {
    // La gente que la caja banca un año y pico (si no alcanza, el fundador hace el juego solo).
    const posibles = Math.floor(c / Math.max(1, costoDev * 14));
    quiere('desarrollo', Math.min(4, Math.round(posibles * pf.dotacion)));
    return;
  }
  const enDev = o.proyectos.filter((x) => x.estado === 'desarrollo');
  const nDev = Math.max(dev.objetivo, personas(dev));
  // Gente para terminar lo que hay en un año (más los que están por encargo).
  const restante = enDev.reduce((s, x) => s + Math.max(0, x.trabajoTotal * (1 + x.pulido) - x.trabajoHecho), 0);
  const meta = Math.ceil((restante / 48) * pf.dotacion + o.encargo);
  if (meta > nDev && mesesCaja > 5 && c > costoDev * 8) quiere('desarrollo', Math.min(nDev + Math.max(1, Math.round(nDev * 0.2)), meta));
  else if ((mesesCaja < 2 && u.ebitda < 0 && nDev > 1) || (meta < nDev * 0.6 && nDev > 2)) quiere('desarrollo', nDev - 1);
  // Comunidad y soporte: cuando hay un estudio de verdad (o un juego que vende); el que está solo contesta él.
  const vende = lanzados(o).some((x) => x.ingresosTotales > costoDev * 6);
  ajustarArea(p, bot, e, 'comunidad', carga.comunidad ?? 0, 0, nDev >= 3 || vende ? (mesesCaja > 2 ? 40 : Math.max(0, personas(area(e, 'comunidad')))) : 0);
  // Trabajo por encargo para bancar la caja (el ahorrador siempre; el resto cuando aprieta).
  // (solo, el fundador alterna: cuando no queda caja, hace encargos hasta juntar algo)
  const enc = e.modelo === 'encargo' || pf.nombre === 'ahorrador' ? Math.max(1, Math.round(nDev * 0.4)) : mesesCaja < 4 && !pf.inversores ? Math.max(nDev === 0 && mesesCaja < 2.5 ? 1 : 0, Math.round(nDev * 0.5)) : 0;
  if (enc !== o.encargo && (enc > o.encargo || mesesCaja > 5)) fam(p, bot, e, { tipo: 'encargo', personas: enc });
  for (const x of enDev) {
    const progreso = x.trabajoHecho / Math.max(1, x.trabajoTotal);
    if (progreso > 0.8 && x.pulido === 0 && mesesCaja > 5 && (pf.nombre === 'sensato' || pf.nombre === 'precioAlto' || pf.nombre === 'precioMaximo')) fam(p, bot, e, { tipo: 'pulir', proyectoId: x.id, pulido: 0.15 });
    if (mesesCaja < 1.5 && progreso >= 0.85) fam(p, bot, e, { tipo: 'lanzarYa', proyectoId: x.id });
    if (progreso > 0.5 && x.estimada < 38 && x.financiacion === 'propia' && pf.nombre === 'sensato' && x.formato !== 'mini') fam(p, bot, e, { tipo: 'cancelar', proyectoId: x.id });
    if (x.precio === 1 && pf.precio !== 1) fam(p, bot, e, { tipo: 'precioJuego', proyectoId: x.id, precio: pf.azar ? bot.az.entre(0.7, 1.3) : Math.min(1.5, Math.max(0.6, pf.precio)) });
  }
  // Rebajas cada tanto en los juegos pagos que ya no están en su pico.
  for (const x of lanzados(o)) if (x.modelo === 'pago' && x.rebaja === 0 && p.semana - x.semanaLanzamiento > 20 && bot.meses % 3 === 0 && pf.nombre !== 'precioMaximo') fam(p, bot, e, { tipo: 'rebaja', proyectoId: x.id });
  // Un juego nuevo cuando no queda nada en desarrollo (o, el que expande, uno más cuando sobra caja).
  const tope = pf.nombre === 'ahorrador' ? 1 : pf.nombre === 'agresivo' || pf.inversores ? 3 : 2;
  if (enDev.length === 0 || (pf.expandir && enDev.length < tope && mesesCaja > 14 && u.ebitda > 0)) {
    const exitos = lanzados(o).filter((x) => x.critica >= 72).sort((a, b) => b.ingresosTotales - a.ingresosTotales);
    const gs = generosDe(e);
    const mejor = exitos[0];
    const plataforma = e.cliente;
    const modelo = e.modelo === 'gratis' ? 'gratis' : 'pago';
    let tamano = mejor && mesesCaja > 12 && pf.nombre !== 'ahorrador' ? (tamanoJuego(mejor.formato).id === 'chico' ? 'mediano' : tamanoJuego(mejor.formato).id) : 'chico';
    if (tamano === 'mediano' && c < presupuestoJuego(p, e, tamanoJuego('mediano'), plataformaJuego(plataforma)) * 2.5) tamano = 'chico';
    // Sin equipo ni caja para un año, uno chiquito (el primero de casi todos los estudios).
    if (tamano === 'chico' && nDev < 2 && (o.experiencia < 1 || c < costoDev * 12)) tamano = 'mini';
    const genero = mejor && !pf.azar ? mejor.genero : pf.azar ? gs[Math.floor(bot.az.sig() * gs.length)].id : [...gs].filter((g) => modelo !== 'gratis' || g.gratisBueno).sort((a, b) => b.demanda * (1 - 0.35 * b.saturacion) - a.demanda * (1 - 0.35 * a.saturacion))[bot.meses % 2]?.id ?? gs[0].id;
    const costoAnio = presupuestoJuego(p, e, tamanoJuego(tamano), plataformaJuego(plataforma)) + costoDev * trabajoJuego(tamanoJuego(tamano), plataformaJuego(plataforma)) / 4.33;
    const editora = (pf.nombre === 'ahorrador' || pf.nombre === 'precioMinimo' || c < costoAnio * 0.8) && (o.experiencia > 0 || tamano === 'chico') && o.prestigio >= 30;
    fam(p, bot, e, { tipo: 'nuevoJuego', tamano, genero, plataforma, modelo, editora, secuelaDe: mejor && !pf.azar ? mejor.id : undefined });
  }
  void copiasPrimerAnio;
}

function logisticaMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number, carga: Record<string, number>, inicio: boolean): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'logistica') return;
  const u = ultimos(e, 3);
  const factor = pf.azar ? bot.az.entre(0.85, 1.2) : Math.min(1.3, Math.max(0.8, 1 + (pf.precio - 1) * 0.5));
  if (inicio) {
    if (pf.nombre === 'ahorrador' || pf.nombre === 'precioMinimo') fam(p, bot, e, { tipo: 'mantenimiento', politica: 'correctivo' });
    if (pf.nombre === 'agresivo' || (pf.azar && bot.az.sig() < 0.3)) fam(p, bot, e, { tipo: 'cobertura', activo: true });
    if (e.rubro === 'cargas') {
      for (const rs of o.rutasCarga) fam(p, bot, e, { tipo: 'precioRuta', ruta: rs.id, precio: factor });
      fam(p, bot, e, { tipo: 'contratos', activo: pf.nombre !== 'ahorrador', precio: Math.min(1.4, Math.max(0.85, factor)) });
      if (pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'fleteros', activo: true });
    } else if (e.rubro === 'paqueteria') {
      fam(p, bot, e, { tipo: 'precioPaquete', factor });
      if (pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'fleteros', activo: true });
    } else {
      for (const rs of o.rutasAereas) fam(p, bot, e, { tipo: 'rutaAerea', ruta: rs.id, precio: factor });
    }
    return;
  }
  const holgura = pf.nombre === 'agresivo' ? 2 : pf.nombre === 'ahorrador' ? 8 : 4;
  const financiado = pf.deuda !== 'nunca';
  const comprar = (destino: string | undefined): boolean => {
    const modo = e.rubro === 'aerolinea' ? 'acmi' : pf.nombre === 'agresivo' || e.segmento === 'premium' ? 'leasing' : 'usado';
    const tipo = e.rubro === 'aerolinea' ? 'turbohelice' : e.rubro === 'cargas' ? 'semi' : 'camioneta';
    const c = costoAlta(p, e, tipo, modo, financiado && modo === 'usado');
    if (caja(e.libro) < c.contado * 3) return false;
    return fam(p, bot, e, { tipo: 'comprarVehiculo', vehiculo: tipo, modo, financiado: financiado && modo === 'usado', destino });
  };
  // Si la plata no alcanza y se pierde, se achica: se va el vehículo más viejo (o el avión menos usado).
  if (mesesCaja < 1 && u.ebitda < 0 && o.vehiculos.length > 1 && bot.meses % 2 === 0) {
    const v = [...o.vehiculos].sort((a, b) => (e.rubro === 'aerolinea' ? a.usoSemana - b.usoSemana : b.edad - a.edad))[0];
    fam(p, bot, e, { tipo: 'venderVehiculo', id: v.id });
    if (e.rubro === 'aerolinea' && o.rutasAereas.length > 1) {
      const peor = [...o.rutasAereas].sort((a, b) => a.ocupacion - b.ocupacion)[0];
      fam(p, bot, e, { tipo: 'cerrarRutaAerea', ruta: peor.id });
    }
    return;
  }

  if (e.rubro === 'cargas') {
    ajustarArea(p, bot, e, 'trafico', carga.trafico ?? 0, 0, Math.max(1, Math.ceil(o.vehiculos.length / 6)));
    for (const v of o.vehiculos) if (!v.destino && o.rutasCarga.length > 0) fam(p, bot, e, { tipo: 'asignar', id: v.id, destino: o.rutasCarga[0].id });
    // Más camiones cuando sobran viajes de contrato (los que se pasan a fleteros o no se hacen).
    const sobran = o.rutasCarga.map((rs) => ({ id: rs.id, n: rs.semana.tercerizados + rs.semana.incumplidos })).sort((a, b) => b.n - a.n)[0];
    const tope = pf.nombre === 'ahorrador' ? 3 : pf.nombre === 'agresivo' || pf.inversores ? 80 : 30;
    if (pf.expandir && sobran && sobran.n >= 2 && u.ebitda > 0 && mesesCaja > holgura && o.vehiculos.length < tope && bot.meses % 2 === 0) comprar(sobran.id);
    // Con todos los camiones trabajando y ganando, uno más en la ruta más larga (y a veces una ruta nueva).
    else if (pf.expandir && u.ebitda > 0 && mesesCaja > holgura * 2 && o.vehiculos.length < tope && bot.meses % 6 === 3) {
      const libres = rutasCargaDatos(e.pais).filter((r) => !o.rutasCarga.some((x) => x.id === r.id));
      if (libres.length > 0 && o.vehiculos.length >= o.rutasCarga.length * 3) {
        const r = pf.azar ? libres[Math.floor(bot.az.sig() * libres.length)] : [...libres].sort((a, b) => b.cargasSemana - a.cargasSemana)[0];
        if (fam(p, bot, e, { tipo: 'abrirRuta', ruta: r.id })) comprar(r.id);
      } else {
        comprar([...o.rutasCarga].sort((a, b) => b.semana.ingresos - a.semana.ingresos)[0]?.id);
      }
    }
    if (!o.buscarContratos && pf.expandir && bot.meses >= 6) fam(p, bot, e, { tipo: 'contratos', activo: true });
    return;
  }

  if (e.rubro === 'paqueteria') {
    ajustarArea(p, bot, e, 'comercial', carga.comercial ?? 0, 0, Math.max(1, Math.ceil(o.vehiculos.length / 8)));
    const activas = o.zonas.filter((z) => z.activa);
    for (const v of o.vehiculos) if (!v.destino && activas.length > 0) fam(p, bot, e, { tipo: 'asignar', id: v.id, destino: activas[0].id });
    // Una camioneta más donde se demoran los paquetes; el centro se amplía cuando está casi lleno.
    const peor = [...activas].sort((a, b) => b.semana.demorados + b.semana.flex - (a.semana.demorados + a.semana.flex))[0];
    const tope = pf.nombre === 'ahorrador' ? 6 : pf.nombre === 'agresivo' || pf.inversores ? 200 : 60;
    if (peor && peor.semana.demorados + peor.semana.flex > 150 && mesesCaja > holgura / 2 && u.ebitda > 0 && o.vehiculos.length < tope) comprar(peor.id);
    const porDia = o.semana.unidades / 6;
    if (porDia > o.capacidadCentro * 0.85 && o.ampliacion.semanas === 0 && mesesCaja > holgura) fam(p, bot, e, { tipo: 'ampliarCentro', paquetes: o.capacidadCentro >= 4000 ? 2000 : 1000 });
    // Con todo andando bien, se suma una zona más.
    const inactiva = o.zonas.find((z) => !z.activa);
    if (pf.expandir && inactiva && o.aTiempo > 0.93 && u.ebitda > 0 && mesesCaja > holgura * 1.5 && bot.meses % 6 === 0 && bot.meses >= 12) {
      if (fam(p, bot, e, { tipo: 'zona', zona: inactiva.id, activa: true })) comprar(inactiva.id);
    }
    return;
  }

  // Aerolínea: la tarifa sigue a la ocupación, las frecuencias a la demanda; con todo lleno, otro avión y otra ruta.
  ajustarArea(p, bot, e, 'comercial', carga.comercial ?? 0, 0, Math.max(1, Math.ceil(o.rutasAereas.length / 2)));
  for (const rs of o.rutasAereas) {
    if (p.semana - rs.semanaApertura < 8) continue;
    if (rs.ocupacion > 0.92 && rs.precio < 1.35) fam(p, bot, e, { tipo: 'rutaAerea', ruta: rs.id, precio: rs.precio + 0.05 });
    else if (rs.ocupacion < 0.68 && rs.precio > 0.8 && pf.nombre !== 'precioAlto') fam(p, bot, e, { tipo: 'rutaAerea', ruta: rs.id, precio: rs.precio - 0.05 });
    // (las horas del avión alquilado se pagan igual hasta el mínimo del mes: no conviene volar menos que eso)
    const minimoFrec = Math.ceil(((200 * 12) / 52 / (2 * rutaAereaDatos(e.pais, rs.id).horas)) / Math.max(1, o.rutasAereas.length));
    if (rs.ocupacion < 0.62 && rs.frecuencias - 7 >= minimoFrec) fam(p, bot, e, { tipo: 'rutaAerea', ruta: rs.id, frecuencias: rs.frecuencias - 7 });
  }
  const llenas = o.rutasAereas.length > 0 && o.rutasAereas.every((rs) => rs.ocupacion > 0.85);
  const tope = pf.nombre === 'ahorrador' ? 1 : pf.nombre === 'agresivo' || pf.inversores ? 25 : 8;
  if (pf.expandir && llenas && u.ebitda > 0 && mesesCaja > holgura && o.vehiculos.length < tope && bot.meses % 6 === 0) {
    const libres = rutasAereasDatos(e.pais).filter((r) => !o.rutasAereas.some((x) => x.id === r.id) && r.horas <= 2.2);
    const r = pf.azar ? libres[Math.floor(bot.az.sig() * libres.length)] : [...libres].sort((a, b) => b.pasajerosSemana / (1 + b.rivales) - a.pasajerosSemana / (1 + a.rivales))[0];
    if (r && comprar(undefined)) {
      const frec = Math.max(7, Math.round((horasDe(e, 'turbohelice') / (2 * rutaAereaDatos(e.pais, r.id).horas)) * 0.8 / 7) * 7);
      fam(p, bot, e, { tipo: 'abrirRutaAerea', ruta: r.id, avion: 'turbohelice', frecuencias: frec });
    }
  }
}

function hardwareMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number, carga: Record<string, number>): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'hardware') return;
  const D = datosHardware(e);
  const u = ultimos(e, 3);
  const anio = ultimos(e, 12);
  const c = caja(e.libro);
  const ven = hwEnVenta(o);
  const vende = ven.length > 0;
  const maxi = (id: string) => (mesesCaja > 3 || u.ebitda > 0 ? 400 : Math.max(0, personas(area(e, id))));
  // Gente según la carga: soporte y calidad con lo que se vende; compras en cuanto hay algo para encargar.
  if (vende) {
    ajustarArea(p, bot, e, 'soporte', carga.soporte ?? 0, 0, maxi('soporte'));
    ajustarArea(p, bot, e, 'calidad', carga.calidad ?? 0, 0, maxi('calidad'));
    ajustarArea(p, bot, e, 'compras', carga.compras ?? 0, anio.ventas > 0 && mesesCaja > 3 ? 1 : 0, maxi('compras'));
  }
  if (e.equipo.areas.some((a) => a.id === 'armado')) {
    // Técnicos para lo que se vende de lo que arma el taller (más uno por los reclamos), si la caja lo banca.
    const delTaller = o.modelos.filter((m) => m.fabrica === 'propia' && (m.estado === 'venta' || m.estado === 'listo')).reduce((s2, m) => s2 + m.ritmo, 0);
    const taller = o.modelos.some((m) => m.fabrica === 'propia' && m.estado !== 'discontinuado');
    const arm = area(e, 'armado');
    const meta = taller ? Math.max(1, Math.ceil((delTaller * pf.dotacion) / (D.unidadesPorTecnico * 0.85))) : 0;
    if (meta > arm.objetivo && mesesCaja > 1) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'armado', objetivo: Math.min(meta, arm.objetivo + 2) });
    else if (meta < arm.objetivo - 1 || (!taller && arm.objetivo > 0)) ajustarArea(p, bot, e, 'armado', carga.armado ?? 0, meta, maxi('armado'));
  }
  if (o.cadenas === 'si' || o.empresas) ajustarArea(p, bot, e, 'comerciales', carga.comerciales ?? 0, 1, Math.min(maxi('comerciales'), o.empresas ? 6 + Math.round(anio.ventas / Math.max(1, desdeUSD(p, e.pais, 2_000_000, 'consumo'))) : 3));
  // Ingeniería: uno (o más con caja) mientras haya diseños; nadie si no hay nada que diseñar y la caja aprieta.
  const disenando = hwEnDesarrollo(o).some((m) => m.estado === 'diseno');
  const ing = area(e, 'ingenieria');
  const fundadorDisena = p.fundador.habilidades.tecnica >= 55 || p.fundador.conocimiento.hardware >= 45;
  // (un diseño corto lo hace uno solo: contratar más llega tarde y después hay que indemnizar)
  const falta = hwEnDesarrollo(o).filter((m) => m.estado === 'diseno').reduce((s2, m) => s2 + m.esfuerzo - m.progreso, 0);
  const metaIng = disenando ? Math.max(fundadorDisena ? 0 : 1, falta > 20 ? Math.min(4, Math.round((mesesCaja > 10 ? 2 : 1) * pf.dotacion)) : 1) : mesesCaja > 8 ? 1 : 0;
  if (metaIng !== ing.objetivo && (metaIng < ing.objetivo || mesesCaja > 2)) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: metaIng });
  // Fábrica según cuánto se vende: el taller para pocas, la fábrica local para cientos, Asia para miles.
  for (const m of o.modelos.filter((x) => x.estado === 'listo' || x.estado === 'venta')) {
    const fabs = fabricasPara(e, m.lineaId);
    const anual = Math.max(m.ritmo, m.preventa / 4) * 52;
    // (la más barata cuyo mínimo se pueda pagar; el taller propio crece con técnicos)
    const puede = hwDisponible(e);
    const conviene = [...fabs].sort((a, b) => a.costo - b.costo).find((f) => (f.id === 'propia' || anual >= f.minimo * 3) && f.minimo * hwCostoUnidad(p, e, m, f.id) * f.adelanto <= puede) ?? [...fabs].sort((a, b) => a.minimo - b.minimo)[0];
    if (pf.azar && bot.meses % 12 === 0) {
      const x = fabs[Math.floor(bot.az.sig() * fabs.length)];
      if (x.id !== m.fabrica) fam(p, bot, e, { tipo: 'fabrica', modeloId: m.id, valor: x.id });
    } else if (conviene && conviene.id !== m.fabrica && (m.stock.unidades === 0 || bot.meses % 6 === 0)) fam(p, bot, e, { tipo: 'fabrica', modeloId: m.id, valor: conviene.id });
    // Precio de los modelos nuevos según el perfil.
    if (m.estado === 'listo' || (m.semanasEnVenta < 5 && Math.abs(m.precioRelativo - pf.precio) > 0.02 && !pf.azar)) fam(p, bot, e, { tipo: 'precio', modeloId: m.id, valor: pf.azar ? bot.az.entre(0.8, 1.3) : pf.precio });
    // Stock viejo de un modelo que ya tiene reemplazo: se liquida; sin stock, se discontinúa.
    if (m.estado === 'venta' && hwCanibalizado(o, m)) {
      if (m.stock.unidades > 0 && (m.edadStock > 30 || m.ritmo < m.stock.unidades / 40)) fam(p, bot, e, { tipo: 'liquidar', modeloId: m.id });
      else if (m.stock.unidades === 0 && hwEnCamino(o, m.id) === 0) fam(p, bot, e, { tipo: 'discontinuar', modeloId: m.id });
      if (m.reponer) fam(p, bot, e, { tipo: 'reponer', modeloId: m.id, valor: false });
    }
  }
  // Generación nueva cuando el modelo de una línea envejece y no hay reemplazo en camino.
  for (const l of D.lineas) {
    const actual = ven.filter((m) => m.lineaId === l.id).sort((a, b) => b.generacion - a.generacion)[0];
    if (!actual) continue;
    const reemplazo = o.modelos.some((m) => m.lineaId === l.id && m.generacion > actual.generacion);
    const nivel = pf.azar ? Math.floor(bot.az.sig() * 3) : actual.nivel;
    if (!reemplazo && hwFactorEdad(o, actual) < (pf.nombre === 'ahorrador' ? 0.55 : 0.72) && c > hwCostoDesarrollo(p, e, l.id, nivel) * 2.5 && mesesCaja > 3) fam(p, bot, e, { tipo: 'disenar', lineaId: l.id, nivel });
  }
  // Otra línea cuando el negocio gana y la caja banca el diseño y las primeras órdenes.
  if (pf.expandir && anio.meses >= 12 && anio.ebitda > 0 && mesesCaja > 8 && bot.meses % 6 === 0 && hwEnDesarrollo(o).length === 0) {
    const nueva = D.lineas.find((l) => !o.modelos.some((m) => m.lineaId === l.id && m.estado !== 'discontinuado'));
    if (nueva && c > hwCostoDesarrollo(p, e, nueva.id, 1) * 5) fam(p, bot, e, { tipo: 'disenar', lineaId: nueva.id, nivel: 1 });
  }
  // Preventa de los modelos nuevos (el ahorrador no se arriesga a hacer esperar a la gente).
  for (const m of hwEnDesarrollo(o)) {
    const quiere = pf.nombre !== 'ahorrador' && esElectronica(e);
    if (m.preventaAbierta !== quiere && m.preventa === 0) fam(p, bot, e, { tipo: 'preventa', modeloId: m.id, valor: quiere });
  }
  // Canales: cadenas cuando ya se vende y la caja aguanta cobrar tarde; empresas en computadoras.
  if (o.cadenas === 'no' && vende && pf.nombre !== 'precioMaximo' && bot.meses >= 9 && mesesCaja > 6 && (pf.expandir || pf.nombre === 'agresivo')) fam(p, bot, e, { tipo: 'cadenas', valor: true });
  if (o.cadenas === 'si' && mesesCaja < 1.5 && u.ebitda < 0) fam(p, bot, e, { tipo: 'cadenas', valor: false });
  if (D.empresas && !o.empresas && vende && pf.expandir && bot.meses >= 6 && mesesCaja > 4) fam(p, bot, e, { tipo: 'empresas', valor: true });
  // La app con funciones pagas cuando hay aparatos en la calle.
  if (D.suscripcion) {
    if (o.suscripcion.estado === 'no' && o.parque > 3000 && pf.nombre !== 'ahorrador' && mesesCaja > 6 && c > desdeUSD(p, e.pais, D.suscripcion.costoUSD, 'software') * 3) {
      fam(p, bot, e, { tipo: 'suscripcion' });
      hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'software', objetivo: 1 });
    }
    if (o.suscripcion.estado === 'si' && area(e, 'software').objetivo > 1 && mesesCaja < 3) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'software', objetivo: 1 });
  }
  if (pf.azar && bot.meses % 6 === 3) fam(p, bot, e, { tipo: 'cobertura', valor: Math.round(bot.az.entre(3, 16)) });
}

function plataformasMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number, carga: Record<string, number>): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'plataforma') return;
  const D = datosPlataforma(e);
  const u = ultimos(e, 3);
  const anio = ultimos(e, 12);
  const delivery = esDelivery(e);
  // (perder plata al principio es normal: se suma gente si la caja aguanta)
  const puedeSumar = mesesCaja > 6 || u.ebitda > 0 || (mesesCaja > 2.5 && u.ebitda > -u.gastos * 0.35);
  const maxi = (id: string) => (puedeSumar ? 400 : Math.max(0, personas(area(e, id))));
  for (const id of ['atencion', 'tecnologia', 'confianza', 'operaciones']) {
    if (!e.equipo.areas.some((a) => a.id === id)) continue;
    ajustarArea(p, bot, e, id, carga[id] ?? 0, 0, maxi(id));
  }
  const ab = nodosAbiertos(o);
  // Comerciales: mientras falte oferta y haya caja; menos si la caja aprieta.
  const com = area(e, 'comerciales');
  const costoCom = sueldoArea(p, e, com) * 1.35;
  const faltaOferta = ab.some((n) => n.liquidez < 0.6);
  if (faltaOferta && mesesCaja > 6 && caja(e.libro) > costoCom * 12 && com.objetivo < 3 + ab.length * 3 * pf.dotacion) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'comerciales', objetivo: com.objetivo + 1 });
  else if ((mesesCaja < 2 && u.ebitda < 0 && com.objetivo > 1) || (!faltaOferta && com.objetivo > ab.length + 1)) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'comerciales', objetivo: com.objetivo - 1 });
  // Cupones: se bajan cuando la caja aprieta o la liquidez ya es buena; el que levanta plata los sostiene.
  for (const n of ab) {
    let cupon = n.cupon;
    if (mesesCaja < 4 || (n.liquidez > 0.65 && bot.meses > 12 && !pf.inversores)) cupon = Math.max(0, cupon - 0.03);
    if (pf.azar && bot.meses % 6 === 0) cupon = Math.round(bot.az.entre(0, 0.25) * 100) / 100;
    if (Math.abs(cupon - n.cupon) > 0.001) fam(p, bot, e, { tipo: 'cupon', nodo: n.id, valor: cupon });
    if (n.premioVendedor > 0 && (mesesCaja < 4 || n.liquidez > 0.6)) fam(p, bot, e, { tipo: 'premio', nodo: n.id, valor: 0 });
  }
  if (delivery && !o.repartidoresEmpleados) {
    // Si se pierden pedidos, se paga un poco más a los repartidores; si sobran, un poco menos.
    const perd = ab.reduce((s, n) => s + n.perdidos, 0);
    const ped = ab.reduce((s, n) => s + n.pedidos, 0);
    const ref = pagoRepartidorMercado(p, e);
    if (perd > ped * 0.05 && o.pagoRepartidor < ref * 1.3) fam(p, bot, e, { tipo: 'pagoRepartidor', valor: Math.round(o.pagoRepartidor * 1.05) });
    else if (perd < ped * 0.01 && o.pagoRepartidor > ref * 0.85) fam(p, bot, e, { tipo: 'pagoRepartidor', valor: Math.round(o.pagoRepartidor * 0.98) });
  }
  // Protección: el ahorrador la baja; con fraude alto se sube.
  if (!delivery) {
    const fraude = sumaMeses(o, 'fraude', 3) / Math.max(1, sumaMeses(o, 'gmv', 3));
    if (fraude > 0.01 && o.proteccion < 3 && mesesCaja > 6) fam(p, bot, e, { tipo: 'proteccion', nivel: o.proteccion + 1 });
    if (pf.nombre === 'ahorrador' && o.proteccion > 0 && bot.meses === 1) fam(p, bot, e, { tipo: 'proteccion', nivel: 0 });
  }
  // Servicios cuando el negocio gana y la caja los banca con holgura.
  if (pf.expandir && anio.meses >= 12 && anio.ebitda > 0 && mesesCaja > 8) {
    const s = D.servicios.find((x) => o.servicios[x.id]?.estado === 'no' && (x.id !== 'suscripcion' || delivery || servicioActivo(o, 'envios')) && caja(e.libro) > desdeUSD(p, e.pais, x.costoUSD, 'software') * 4);
    if (s) fam(p, bot, e, { tipo: 'servicio', id: s.id });
  }
  // Expandirse: otra categoría o ciudad cuando la primera ya funciona y la caja banca la apertura con holgura.
  const listo = ab.length > 0 && ab.every((n) => n.liquidez > 0.5);
  const cerrado = o.nodos.filter((n) => n.estado === 'cerrado').sort((a, b) => b.rival - a.rival).reverse()[0];
  const abriendo = o.nodos.some((n) => n.estado === 'abriendo');
  const ganando = anio.meses >= 6 && (anio.ebitda > 0 || (pf.inversores && conInversores(e)));
  if (pf.expandir && cerrado && !abriendo && listo && ganando && mesesCaja > 10 && caja(e.libro) > costoApertura(p, e, cerrado) * 5) fam(p, bot, e, { tipo: 'abrir', nodo: cerrado.id });
  // Una exclusiva en el nodo más flojo si sobra plata.
  const flojo = [...ab].sort((a, b) => a.liquidez - b.liquidez)[0];
  if (pf.nombre !== 'ahorrador' && flojo && flojo.liquidez < 0.5 && mesesCaja > 12 && flojo.exclusivas < 3 && caja(e.libro) > costoExclusiva(p, e, flojo) * 6) fam(p, bot, e, { tipo: 'exclusiva', nodo: flojo.id });
  // La comisión vuelve al perfil cada seis meses.
  if (bot.meses % 6 === 0) {
    for (const n of ab) {
      const ref = D.nodos.find((x) => x.id === n.id)?.comisionMercado ?? D.nodos[0].comisionMercado;
      fam(p, bot, e, { tipo: 'comision', nodo: n.id, valor: ref * (pf.azar ? bot.az.entre(0.75, 1.35) : pf.precio) });
    }
  }
}

function saludMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number, carga: Record<string, number>): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'salud') return;
  const D = datosSalud(e);
  const lab = esLaboratorio(e);
  const u = ultimos(e, 3);
  const anio = ultimos(e, 12);
  const abierta = o.sedes.some((s) => s.estado === 'abierta');
  if (!abierta) return;
  const c = caja(e.libro);
  // Gente: la de recepción o extracción, la que valida y la que maneja los equipos (sin sumar con poca caja).
  const maxi = (id: string) => (mesesCaja > 2 ? 400 : Math.max(1, personas(area(e, id))));
  ajustarArea(p, bot, e, lab ? 'extraccionistas' : 'enfermeria', carga[lab ? 'extraccionistas' : 'enfermeria'] ?? 0, 1, maxi(lab ? 'extraccionistas' : 'enfermeria'));
  ajustarArea(p, bot, e, 'tecnicos', carga.tecnicos ?? 0, lab || o.equipos.length > 0 ? 1 : 0, maxi('tecnicos'));
  if (lab) ajustarArea(p, bot, e, 'bioquimicos', carga.bioquimicos ?? 0, 0, maxi('bioquimicos'));
  if (!lab) {
    // Un médico por prestación más en la especialidad donde más pacientes se quedan sin turno (no cuesta sueldo).
    const usoCons = o.semana.usoConsultorios;
    let peor = '';
    let falta = 0;
    for (const pr of D.prestaciones.filter((x) => x.tipo === 'consulta' && !x.guardia && x.especialidad)) {
      const s = o.semana.porPrestacion[pr.id];
      if (!s) continue;
      const f = s.demanda - s.atendidas;
      if (f > falta && f > 15) {
        falta = f;
        peor = pr.especialidad!;
      }
    }
    const prestTotal = Object.values(o.prestadores).reduce((s, x) => s + x.objetivo, 0);
    if (peor && usoCons < 0.9 && prestTotal < 3 + bot.meses / 6) {
      const pd = o.prestadores[peor];
      if (!pd || pd.cantidad >= pd.objetivo) fam(p, bot, e, { tipo: 'medicos', especialidad: peor, prestadores: (pd?.objetivo ?? 0) + 1 });
    }
    // Sin consultorios libres y con gente esperando: uno o dos más.
    const sede = o.sedes.find((s) => s.tipo === 'centro' && s.estado === 'abierta' && s.ampliando === 0);
    if (sede && usoCons > 0.85 && falta > 30 && mesesCaja > 3 && u.ebitda > 0 && pf.expandir && c > costoAmpliar(p, e, 2) * 3) fam(p, bot, e, { tipo: 'ampliar', sedeId: sede.id, cantidad: 2 });
    // Equipos de imágenes cuando el centro gana plata: primero el ecógrafo, después rayos (en cuotas).
    const tiene = (id: string) => o.equipos.some((x) => x.tipo === id);
    const sig = ['ecografo', 'rayos', 'mamografo', 'tomografo'].find((id) => !tiene(id));
    const d = sig ? D.equipos.find((x) => x.id === sig) : undefined;
    if (d && anio.meses >= 6 && anio.ebitda > 0 && mesesCaja > 4 && pf.nombre !== 'ahorrador' && bot.meses % 6 === 3) {
      const necesario = costoEquipo(p, e, d) * 0.2 + obraEquipo(p, e, d) + u.gastos * 3;
      if (c > necesario && (sig === 'ecografo' || sig === 'rayos' || pf.nombre === 'agresivo' || anio.ventas > costoEquipo(p, e, d) * 2)) fam(p, bot, e, { tipo: 'equipo', equipo: sig, modo: 'cuotas' });
    }
  } else {
    // Laboratorio: inmunoensayo en comodato enseguida (las hormonas se dejan de derivar); el resto cuando hay plata.
    const tiene = (id: string) => o.equipos.some((x) => x.tipo === id);
    if (!tiene('inmunoensayo') && bot.meses >= 2 && pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'equipo', equipo: 'inmunoensayo', modo: 'comodato' });
    for (const id of ['microbiologia', 'molecular']) {
      const d = D.equipos.find((x) => x.id === id);
      if (!d || tiene(id) || anio.meses < 9 || anio.ebitda <= 0 || mesesCaja < 5) continue;
      if (d.comodato != null) fam(p, bot, e, { tipo: 'equipo', equipo: id, modo: 'comodato' });
      else if (c > costoEquipo(p, e, d) * 0.2 + obraEquipo(p, e, d) + u.gastos * 4) fam(p, bot, e, { tipo: 'equipo', equipo: id, modo: 'cuotas' });
      break;
    }
  }
  // Más tarde: acreditación de calidad (los seguros pagan algo más) y otra sede.
  if (o.acreditacion.estado === 'no' && anio.meses >= 12 && anio.ebitda > 0 && mesesCaja > 6 && pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'acreditar' });
  if (pf.expandir && anio.meses >= 12 && anio.ebitda > anio.ventas * 0.08 && mesesCaja > 6 && bot.meses % 12 === 0 && o.sedes.every((s) => s.estado === 'abierta')) {
    const n = o.sedes.length;
    const ciudades = [...PAISES[e.pais].ciudades].sort((a, b) => b.poblacion - a.poblacion);
    const ciudadId = n < 3 ? e.ciudad : ciudades[(n - 3) % ciudades.length].id;
    const tipo = lab ? 'punto' : 'centro';
    if (c > costoSede(p, e, tipo, D.sede.consultorios) * 0.5 + u.gastos * 4) fam(p, bot, e, { tipo: 'abrirSede', ciudadId, punto: lab });
  }
  // Un convenio que faltaba (el Estado paga poco y tarde: el ahorrador no entra).
  if (anio.meses >= 6 && o.convenios.seguros.estado === 'no' && e.cliente !== 'particulares') fam(p, bot, e, { tipo: 'convenio', pagador: 'seguros', activo: true });
  if (lab && anio.meses >= 6 && o.convenios.terceros.estado === 'no' && pf.expandir) fam(p, bot, e, { tipo: 'convenio', pagador: 'terceros', activo: true });
}

/**
 * Fábrica: turnos según lo ocupada que está la planta, mantenimiento cuando las máquinas se gastan,
 * una línea más (o un galpón más grande) cuando el negocio da plata y la planta no da abasto, y la marca
 * propia cuando sobra mucha caja (lo que hacen los talleres que crecen).
 */
function industriaMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'industria') return;
  const ind = familiaDe(e).indicadores(p, e);
  const uso = ind.utilizacion ?? 0;
  const listas = o.lineas.filter((l) => l.semanasObra <= 0).length;
  const u = ultimos(e, 3);
  // Turnos: uno más si la planta está llena y se pierde trabajo por eso (pedidos que no entran, o productos sin
  // stock); uno menos si sobra la mitad o si la caja se acaba. Como mucho un cambio cada dos meses.
  const maxTurnos = pf.nombre === 'agresivo' || pf.expandir ? 3 : 2;
  const perdidos = o.modo === 'pedido' ? o.pedidos.filter((x) => (x.estado === 'vencido' || x.estado === 'ofrecido') && x.vence >= p.semana - 4).length : o.productos.filter((x) => x.estado === 'activo' && x.sinStock > 0).length;
  const quieto = bot.meses - (bot.mesTurnos ?? -99) >= 2;
  const cambiarTurnos = (t: number) => {
    if (fam(p, bot, e, { tipo: 'turnos', turnos: t })) bot.mesTurnos = bot.meses;
  };
  // (no se baja si la planta estuvo parada por una rotura: eso no es falta de trabajo)
  const parada = o.lineas.some((l) => l.parada > 0) || (ind.fabricadas ?? 0) === 0;
  if (listas > 0 && quieto && uso > 0.85 && perdidos >= 2 && o.turnos < maxTurnos && mesesCaja > 3) cambiarTurnos(o.turnos + 1);
  else if (listas > 0 && quieto && o.turnos > 1 && !parada && (uso < 0.5 || (mesesCaja < 1.5 && u.ebitda < 0))) cambiarTurnos(o.turnos - 1);
  // Mantenimiento: si las máquinas se gastan y hay caja (el ahorrador lo deja apagado mientras no se rompa nada).
  const gastada = o.lineas.some((l) => l.desgaste > 0.35 || l.parada > 0);
  if (!o.mantenimiento && gastada && mesesCaja > 2 && (pf.nombre !== 'ahorrador' || o.lineas.some((l) => l.parada > 0))) fam(p, bot, e, { tipo: 'mantenimiento', activo: true });
  // Con colección propia de ropa hace falta alguien que diseñe.
  if (e.rubro === 'indumentaria' && o.modo === 'stock' && e.equipo.areas.some((a) => a.id === 'diseno') && area(e, 'diseno').objetivo < 1) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'diseno', objetivo: 1 });
  // Si las fallas suben, más control (salvo el ahorrador).
  if (pf.nombre !== 'ahorrador' && (ind.fallas ?? 0) > 0.04 && o.control === 'basico') fam(p, bot, e, { tipo: 'control', valor: 'normal' });
  // Con marca propia: el tercer canal cuando el negocio ya gana plata.
  if (o.modo === 'stock' && pf.expandir && u.ebitda > 0 && mesesCaja > 4) {
    const libre = Object.entries(o.canales).find(([, c]) => c.estado === 'no');
    if (libre && bot.meses % 6 === 0) fam(p, bot, e, { tipo: 'canal', canalId: libre[0], activo: true });
  }
  const anio = ultimos(e, 12);
  if (!pf.expandir || anio.meses < 12 || anio.ebitda <= 0 || bot.meses % 6 !== 0) return;
  // Planta llena en dos o tres turnos y caja de sobra: otra línea (o ampliar el galpón si no entra).
  const enObra = o.lineas.some((l) => l.semanasObra > 0) || o.galpon.semanasObra > 0;
  if (!enObra && uso > 0.8 && o.turnos >= 2 && mesesCaja > 6) {
    if (o.lineas.length < o.galpon.maxLineas) fam(p, bot, e, { tipo: 'linea', valor: caja(e.libro) > u.gastos * 18 ? 'automatica' : 'manual' });
    else fam(p, bot, e, { tipo: 'galpon' });
  }
  // Marca propia: cuando la caja da para un año de gastos y el taller lleva tres años ganando plata.
  if (o.modo === 'pedido' && bot.meses >= 36 && mesesCaja > 12 && pf.nombre !== 'ahorrador' && !o.pedidos.some((x) => x.estado === 'aceptado') && o.compras.length === 0) {
    if (fam(p, bot, e, { tipo: 'modo', valor: 'stock' })) {
      for (const x of o.productos.filter((y) => y.estado === 'activo')) fam(p, bot, e, { tipo: 'precio', productoId: x.id, precio: Math.round(x.precio * pf.precio) });
    }
  }
}

/**
 * Biotecnológica: científicos según lo que piden los candidatos y lo que banca la caja, el diseño de los
 * ensayos según el perfil, las ofertas de las farmacéuticas comparadas con seguir solo, socio cuando la caja
 * se acaba, precio y aprobación en el otro país para lo que llega al mercado, y un laboratorio más grande
 * cuando el chico ya no da.
 */
/** Subsidios, concursos y (si acepta socios) incubadoras que invierten: se postula a todo lo que abra y se pueda pagar. */
function postularProgramas(p: EstadoPartida, bot: Bot, e: Empresa): void {
  for (const x of programasPara(p, e)) {
    if (!x.puede || (x.programa.tipo === 'aceleradora' && !buscaInversores(bot)) || x.costoTramite > caja(e.libro) * 0.2) continue;
    financiar(p, bot, e, { tipo: 'postular', programaId: x.programa.id });
  }
}

function biotecMensual(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number): void {
  const pf = bot.perfil;
  const o = e.operacion;
  if (o.tipo !== 'biotec') return;
  const D = datosBiotec(e);
  const u = ultimos(e, 3);
  const c = caja(e.libro);
  const inv = buscaInversores(bot) && conInversores(e);
  postularProgramas(p, bot, e);
  // Cuánto puede gastar por mes: lo que entra más la caja repartida en 20 meses (con inversores) o en 30.
  const presupuesto = u.ventas + c / (inv ? MESES_OBJETIVO : 30);
  const v = velocidades(p, e);
  const inv0 = area(e, 'investigacion');
  const enLab = e.politicas.fundadorEnOperacion ? 1 : 0;
  const maxLab = Math.max(0, o.laboratorio.maxCientificos - enLab);
  const costoCient = sueldoArea(p, e, inv0) * 1.5;
  // Científicos: los que piden los candidatos (y unos más para buscar candidatos nuevos si hay lugar), si la caja los banca.
  const quiere = Math.min(maxLab, Math.ceil(v.necLab * pf.dotacion + (o.candidatos.filter((x) => x.estado === 'activo').length < 3 ? 1 : 0) - enLab));
  if (quiere > inv0.objetivo && u.gastos + costoCient < presupuesto && mesesCaja > (inv ? 8 : 12) && personas(inv0) >= inv0.objetivo) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'investigacion', objetivo: inv0.objetivo + 1 });
  else if (inv0.objetivo > 0 && ((mesesCaja < 4 && u.ebitda < 0 && !levantandoAhora(e)) || (quiere < inv0.objetivo - 1 && v.libres > costoCient))) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'investigacion', objetivo: inv0.objetivo - 1 });
  // Vendedores para lo que se vende solo.
  const carga = familiaDe(e).sobrecarga(p, e);
  const vendiendo = o.candidatos.some((x) => x.estado === 'mercado' && !x.acuerdo);
  if (vendiendo) ajustarArea(p, bot, e, 'ventas', carga.ventas ?? 0, 1, mesesCaja > 3 ? 400 : Math.max(1, personas(area(e, 'ventas'))));
  else if (area(e, 'ventas').objetivo > 0) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ventas', objetivo: 0 });

  // Diseño de los ensayos: el ahorrador, chico; el agresivo, grande; el azaroso, cualquiera.
  for (const x of o.candidatos.filter((y) => y.estado === 'activo' && propio(y) && y.avance < 2)) {
    if (!etapaDe(e, x)?.ensayo) continue;
    const quiereDiseno = pf.azar ? (['chico', 'normal', 'grande'] as const)[Math.floor(bot.az.sig() * 3)] : pf.nombre === 'ahorrador' ? 'chico' : pf.nombre === 'agresivo' ? 'grande' : 'normal';
    if (x.diseno !== quiereDiseno) fam(p, bot, e, { tipo: 'diseno', candidatoId: x.id, diseno: quiereDiseno });
  }

  // Ofertas: se firma si lo que deja el acuerdo se acerca a lo que vale seguir solo (con poca caja, se pide menos).
  const apurado = mesesCaja < 6 && !levantandoAhora(e);
  const exige = (pf.nombre === 'agresivo' ? 1.2 : pf.nombre === 'ahorrador' ? 0.7 : 0.9) * (apurado ? 0.6 : 1);
  for (const x of [...o.ofertas]) {
    const cand = o.candidatos.find((y) => y.id === x.candidatoId);
    if (!cand) continue;
    const solo = valorCandidato(p, e, cand).valor;
    // (seguir solo exige pagar los ensayos: si no hay con qué, vale bastante menos)
    const alcanza = c + presupuesto * 6 > Math.max(0, cand.costoEtapa - cand.gastado);
    if (x.valorEsperado >= solo * exige * (alcanza ? 1 : 0.5) || (pf.azar && bot.az.sig() < 0.2)) fam(p, bot, e, { tipo: 'aceptarOferta', ofertaId: x.id });
    else if (x.vence <= p.semana + 4) fam(p, bot, e, { tipo: 'rechazarOferta', ofertaId: x.id });
  }

  // Socio: cuando la caja se acaba y no hay plata de inversores a la vista, se sale a buscar uno para el mejor candidato.
  const sinSocio = o.candidatos.filter((x) => (x.estado === 'activo' || x.estado === 'pausado' || x.estado === 'mercado') && !x.acuerdo);
  const mejor = [...sinSocio].sort((a, b) => valorCandidato(p, e, b).valor - valorCandidato(p, e, a).valor)[0];
  const costoSocio = desdeUSD(p, e.pais, D.busquedaSocioUSD, 'servicios');
  if (mejor && !o.buscandoSocio && o.ofertas.length === 0 && mesesCaja < (pf.nombre === 'agresivo' ? 4 : 9) && !levantandoAhora(e) && bot.meses - (bot.mesSocio ?? -99) >= 6 && c > costoSocio * 2) {
    if (fam(p, bot, e, { tipo: 'buscarSocio', candidatoId: mejor.id })) bot.mesSocio = bot.meses;
  }

  // Con la caja casi vacía, se pausa lo que menos vale (salvo el agresivo); con caja de nuevo, se retoma.
  const activos = o.candidatos.filter((x) => x.estado === 'activo' && propio(x));
  if (mesesCaja < 2 && u.ebitda < 0 && activos.length > 1 && pf.nombre !== 'agresivo' && !levantandoAhora(e)) {
    const peor = [...activos].sort((a, b) => valorCandidato(p, e, a).valor - valorCandidato(p, e, b).valor)[0];
    fam(p, bot, e, { tipo: 'pausar', candidatoId: peor.id });
  } else if (mesesCaja > 8) {
    for (const x of o.candidatos.filter((y) => y.estado === 'pausado')) fam(p, bot, e, { tipo: 'reanudar', candidatoId: x.id });
  }
  // Se abandona lo que ya no vale nada (con varios en marcha y salvo el que nunca suelta nada: el azaroso).
  if (!pf.azar && activos.length > 2) {
    for (const x of activos) if (valorCandidato(p, e, x).valor <= 0) fam(p, bot, e, { tipo: 'abandonar', candidatoId: x.id });
  }

  // Lo que está en el mercado: precio según el perfil (el azaroso elige uno al azar la primera vez) y, si hay caja, aprobación en el otro país.
  for (const x of o.candidatos.filter((y) => y.estado === 'mercado' && !y.acuerdo)) {
    const factor = ((bot.precioBio ??= {})[x.id] ??= pf.azar ? bot.az.entre(0.6, 1.6) : pf.precio);
    for (const pais of ['AR', 'US'] as const) {
      if (x.aprobado[pais] == null) continue;
      const ref = precioReferencia(p, e, x, pais);
      const precio = Math.round(ref.precio * factor);
      if (Math.abs((x.precio[pais] ?? 0) - precio) > precio * 0.05) fam(p, bot, e, { tipo: 'precio', candidatoId: x.id, pais, precio, ...(ref.descartable > 0 ? { descartable: Math.round(ref.descartable * factor) } : {}) });
    }
    const otro = e.pais === 'AR' ? 'US' : 'AR';
    const costo = deUSD(p, e.pais, D.agencias[otro].costoUSD);
    if (pf.expandir && x.aprobado[otro] == null && !x.tramites.some((t) => t.pais === otro) && mesesCaja > 6 && c > costo * 3) fam(p, bot, e, { tipo: 'pedirAprobacion', candidatoId: x.id, pais: otro });
  }

  // Sin ningún candidato vivo durante un año (y sin regalías que cobrar), se cierra: es una empresa vacía.
  const vivos = o.candidatos.some((x) => x.estado === 'activo' || x.estado === 'pausado' || x.estado === 'mercado' || (x.estado === 'vendido' && x.acuerdo?.regalia));
  bot.mesesSinCandidatos = vivos ? 0 : (bot.mesesSinCandidatos ?? 0) + 1;
  if (bot.mesesSinCandidatos >= 12 && pf.nombre !== 'agresivo') {
    hacer(p, bot, { tipo: 'cerrarEmpresa', empresaId: e.id });
    return;
  }

  // Laboratorio más grande: cuando el chico está lleno y la caja da para la mudanza con dos años de gastos de sobra.
  const siguiente = D.arranques.filter((a) => a.maxCientificos > o.laboratorio.maxCientificos).sort((a, b) => a.maxCientificos - b.maxCientificos)[0];
  if (siguiente && o.laboratorio.semanasObra === 0 && inv0.objetivo >= maxLab && o.candidatos.filter((x) => x.estado === 'activo').length < MAX_CANDIDATOS) {
    const costo = importadoUSD(p, e.pais, siguiente.equiposUSD) + desdeUSD(p, e.pais, siguiente.obraUSD, 'obras');
    if (c > costo + u.gastos * 24 && pf.nombre !== 'ahorrador') fam(p, bot, e, { tipo: 'laboratorio', id: siguiente.id });
  }
}

// ---------------- Startup con inversores ----------------

/** Meses que tiene que durar la plata levantada (lo que suelen pedir los fondos: 18 a 24). */
const MESES_OBJETIVO = 20;

/** Si la empresa ya recibió plata de inversores (rondas, SAFE o notas). */
function conInversores(e: Empresa): boolean {
  return e.financiamiento.rondas.some((r) => (r.tipo === 'ronda' || r.tipo === 'safe' || r.tipo === 'nota') && r.monto > 0);
}

function financiar(p: EstadoPartida, bot: Bot, e: Empresa, accion: Record<string, unknown>): boolean {
  return hacer(p, bot, { tipo: 'financiamiento', empresaId: e.id, accion } as Accion);
}

/** Con plata de inversores: contrata hasta gastar la caja en unos 20 meses; si la caja se achica, recorta. */
function crecerStartup(p: EstadoPartida, bot: Bot, e: Empresa, ventas: number, gastos: number, ebitda: number): void {
  const o = e.operacion;
  if (o.tipo !== 'software' && o.tipo !== 'app') return;
  const c = caja(e.libro);
  // Lo que puede gastar por mes: lo que vende más la caja repartida en unos 20 meses.
  const presupuesto = ventas + c / MESES_OBJETIVO;
  const runway = mesesDeCaja(e).meses;
  const ing = area(e, 'ingenieria');
  const ven = e.equipo.areas.find((x) => x.id === 'ventas');
  const arrUSD = aUSD(p, e.pais, familiaDe(e).indicadores(p, e).mrr) * 12;
  // Con un millón de dólares de ingresos recurrentes (en Argentina, donde el mercado de pymes es mucho
  // más chico, con 300.000), sale también a buscar empresas grandes.
  if (o.tipo === 'software' && !o.vendeA.grandes && arrUSD > (e.pais === 'AR' ? 300_000 : 1_000_000)) fam(p, bot, e, { tipo: 'vendeA', pymes: true, grandes: true });
  // Las empresas grandes piden la certificación de seguridad.
  if (o.tipo === 'software' && o.vendeA.grandes && o.certificacion.estado === 'no' && runway > 9) fam(p, bot, e, { tipo: 'certificar' });
  const conVentas = o.tipo === 'software' && o.vendeA.grandes;
  if (gastos < presupuesto * 0.85 && runway > 9) {
    // Como mucho un 20% más de gente por mes (contratar y entrenar lleva tiempo). Ingeniería, hasta
    // lo que el producto aprovecha (unas 6 personas más una cada US$ 300.000 de ingresos recurrentes);
    // el resto va a ventas, que es lo que trae clientes grandes.
    const topeIng = Math.round(6 + arrUSD / 300_000);
    if (ing.objetivo < topeIng) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: Math.min(topeIng, ing.objetivo + Math.max(1, Math.round(personas(ing) * 0.2))) });
    if (conVentas && ven) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ventas', objetivo: ven.objetivo + Math.max(1, Math.round(personas(ven) * 0.2)) });
  } else if (runway < 6 && ebitda < 0 && !levantandoAhora(e)) {
    // Sin plata a la vista: recorta un 15% para estirar la caja.
    const menos = (a: typeof ing, minimo: number) => Math.max(minimo, Math.floor(personas(a) * 0.85));
    hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: menos(ing, 1) });
    if (ven && personas(ven) > 0) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ventas', objetivo: menos(ven, 0) });
  }
}

function levantandoAhora(e: Empresa): boolean {
  const fin = e.financiamiento;
  return fin.proceso != null || fin.termSheets.some((t) => t.estado === 'ofrecido' || t.estado === 'diligencia');
}

/**
 * La bolsa: si la empresa cumple casi todo lo que pide, se prepara y sale con los bancos; en la gira elige el precio
 * más alto con pedidos de sobra (si no hay, posterga). Ya cotizando: vende un poco cada año en la ventana (los que
 * buscan inversores y los agresivos), contesta a los activistas según los votos y agrupa acciones si la bolsa avisa.
 */
function bolsa(p: EstadoPartida, bot: Bot, e: Empresa, mesesCaja: number): void {
  const fin = e.financiamiento;
  const pf = bot.perfil;
  const c = fin.cotizacion;
  if (c) {
    if (c.activista?.estado === 'pide') financiar(p, bot, e, { tipo: 'bolsaActivista', respuesta: apoyoEnAsamblea(p, e).apoyo > 0.55 ? 'pelear' : 'aceptar' });
    if (c.debajoDesde != null && p.semana - c.debajoDesde > 8) financiar(p, bot, e, { tipo: 'bolsaSplit', factor: 0.1 });
    const vende = pf.inversores || pf.nombre === 'agresivo' || pf.azar;
    if (vende && ventanaVenta(p, e).abierta && p.semana - (bot.ultimaVentaBolsa ?? -999) > 52) {
      if (financiar(p, bot, e, { tipo: 'bolsaVender', parte: pf.azar ? Math.round(bot.az.entre(0.05, 0.3) * 100) / 100 : 0.1 })) {
        bot.ventasBolsa = (bot.ventasBolsa ?? 0) + 1;
        bot.ultimaVentaBolsa = p.semana;
      }
    }
    return;
  }
  const s = fin.salida;
  if (!s) {
    if (levantandoAhora(e) || mesesCaja < 9 || e.estado !== 'operando') return;
    if (p.semana % 13 !== 0 && !pf.azar) return;
    const pais: PaisId = e.pais === 'US' || e.delaware ? 'US' : 'AR';
    const r = requisitos(p, e, pais, 'ipo');
    // Solo empieza si ya cumple lo de tamaño (lo demás se prepara).
    if (r.puedePreparar && r.lista.filter((x) => !x.ok).length <= 4 && r.lista.slice(0, 2).every((x) => x.ok)) financiar(p, bot, e, { tipo: 'salidaIniciar', salida: 'ipo', pais });
    return;
  }
  if (s.etapa === 'lista') {
    const bancos = [...bancosPara(s.pais)].sort((a, b) => b.demanda - a.demanda);
    for (const b of bancos) if (financiar(p, bot, e, { tipo: 'salidaPresentar', bancoId: b.id, fraccionNueva: 0.15, fraccionFundador: 0, votoMultiple: pf.nombre === 'agresivo' })) break;
  } else if (s.etapa === 'precio' && s.rango) {
    const [lo, hi] = s.rango;
    const precio = [hi, (lo + hi) / 2, lo, lo * 0.8].find((x) => cobertura(s, x) >= 1.3);
    if (precio == null || !financiar(p, bot, e, { tipo: 'salidaPrecio', precio })) financiar(p, bot, e, { tipo: 'salidaPosponer' });
    else bot.salidasBolsa = (bot.salidasBolsa ?? 0) + 1;
  }
}

/** Una vez por mes: si la caja se acaba, sale a levantar la etapa más alta a la que llega. */
function levantar(p: EstadoPartida, bot: Bot, e: Empresa): void {
  const fin = e.financiamiento;
  if (levantandoAhora(e) || fin.campania || e.cambioSociedad) return;
  const m = metricasInversor(p, e);
  const runway = mesesDeCaja(e).meses;
  // Desde Argentina, los fondos grandes de EE. UU. piden la sociedad en Delaware.
  // (en una biotecnológica, cuando lo que valen sus candidatos interesa a los fondos de afuera)
  if (e.pais === 'AR' && !e.delaware && (m.arrUSD > 400_000 || (e.familia === 'biotec' && m.pipelineUSD > 15_000_000)) && runway > 6) {
    financiar(p, bot, e, { tipo: 'sociedad', sociedad: e.sociedad, delaware: true });
    return;
  }
  // Deuda para startups después de una ronda, para estirar la caja (solo si sobra margen).
  const dv = ofertaDeudaVenture(p, e);
  if (dv.disponible && runway < 12 && runway > 6) financiar(p, bot, e, { tipo: 'deudaVenture', monto: Math.floor(dv.maximo * 0.6) });
  // Sale a levantar cuando la caja se acaba o cuando ya llega a la etapa siguiente (y pasó un año de la última).
  const ultima = Math.max(-999, ...fin.rondas.filter((r) => r.tipo === 'ronda' || r.tipo === 'safe').map((r) => r.semana));
  const hechaAntes = Math.max(0, ...fin.series.map((s) => etapasDe(e).find((d) => d.id === s.etapa)?.orden ?? 0));
  const siguiente = etapasDe(e).find((d) => d.orden === hechaAntes + 1);
  const llegaASiguiente = siguiente != null && p.semana - ultima > 52 && evaluarEtapa(p, e, siguiente.id, m).cumple;
  if (runway >= 12 && conInversores(e) && !llegaASiguiente) return;
  // Si hace poco salió mal, espera medio año antes de volver a intentar.
  if (p.semana - fin.rondaFallida < 26) {
    if (runway < 4 && fin.series.length > 0) {
      const ult = [...fin.rondas].reverse().find((r) => r.tipo === 'ronda');
      if (ult) financiar(p, bot, e, { tipo: 'puente', monto: Math.floor(ult.monto * 0.25) });
    }
    return;
  }
  const hecha = Math.max(0, ...fin.series.map((s) => etapasDe(e).find((d) => d.id === s.etapa)?.orden ?? 0));
  const candidatas = etapasDe(e)
    .filter((d) => d.orden >= hecha)
    .map((d) => ({ d, ev: evaluarEtapa(p, e, d.id, m) }))
    .filter((x) => x.ev.cumple && x.ev.puntaje >= 0.35);
  // Sin producto todavía, la pre-seed se levanta recién cuando la caja aprieta.
  const mejor = candidatas[candidatas.length - 1];
  if (!mejor) return;
  if (!conInversores(e) && runway > 9 && mejor.d.id === 'preseed') return;
  const instrumento = mejor.d.instrumentos.includes('acciones') && mejor.d.orden >= 2 ? 'acciones' : mejor.d.instrumentos[0];
  financiar(p, bot, e, { tipo: 'iniciarRonda', etapa: mejor.d.id, instrumento, monto: mejor.ev.montoSugerido, presentacion: 'honesta' });
}

/** Cada semana (las ofertas vencen en dos): espera a que lleguen otras, negocia una vez si hay competencia y acepta la mejor. */
function atenderOfertas(p: EstadoPartida, bot: Bot, e: Empresa): void {
  const fin = e.financiamiento;
  const ofrecidos = fin.termSheets.filter((t) => t.estado === 'ofrecido');
  if (ofrecidos.length === 0) return;
  const valor = (t: (typeof ofrecidos)[number]) => t.preMoney * (1 - 0.15 * (t.preferencia - 1)) * (t.participativa ? 0.9 : 1);
  const mejor = [...ofrecidos].sort((a, b) => valor(b) - valor(a))[0];
  const esperando = fin.proceso?.contactos.some((c) => c.resultado == null) ?? false;
  if (esperando && mejor.vence - p.semana > 1 && ofrecidos.length < 3) return;
  if (ofrecidos.length >= 2 && mejor.negociaciones === 0) {
    financiar(p, bot, e, { tipo: 'negociar', termSheetId: mejor.id, pedido: { preMoney: Math.round(mejor.preMoney * 1.15) } });
    if (mejor.estado !== 'ofrecido') return atenderOfertas(p, bot, e);
  }
  financiar(p, bot, e, { tipo: 'aceptar', termSheetId: mejor.id });
}

/** Lo que una trampa "acotada" no puede romper: cantidades y precios dentro de sus límites. */
function estadoEnRango(e: Empresa): boolean {
  if (e.equipo.areas.some((x) => x.objetivo < 0 || x.nivelSueldo < 0.7 || x.nivelSueldo > 1.6)) return false;
  if (e.equipo.horasExtra > 8) return false;
  const numeros = (o: object): number[] => Object.values(o).filter((v): v is number => typeof v === 'number');
  const o = e.operacion;
  if (o.tipo === 'hogar' && (numeros(o.precios).some((v) => !Number.isFinite(v) || v < 0) || o.precios.margenEquipo > 1)) return false;
  if (o.tipo === 'software' && [o.precios.basico, o.precios.pro, o.precios.porUsuario, o.precios.empresa].some((v) => !Number.isFinite(v) || v <= 0)) return false;
  if (o.tipo === 'gastronomia' && o.carta.some((x) => !Number.isFinite(x.precio) || x.precio <= 0)) return false;
  if (o.tipo === 'licencias' && ([o.precios.puesto, o.precios.hora].some((v) => !Number.isFinite(v) || v <= 0) || o.precios.mantenimiento > 0.4 || o.precios.descuentoMaximo > 0.5)) return false;
  if (o.tipo === 'app' && [o.precios.mensual, o.precios.anual].some((v) => !Number.isFinite(v) || v <= 0)) return false;
  if (o.tipo === 'alarmas' && numeros(o.precios).some((v) => !Number.isFinite(v) || v < 0)) return false;
  if (o.tipo === 'rapida' && (o.carta.some((x) => !Number.isFinite(x.precio) || x.precio <= 0) || !Number.isFinite(o.precioAgrandado) || o.precioAgrandado < 0)) return false;
  if (o.tipo === 'super' && (Object.values(o.precios).some((v) => !Number.isFinite(v) || v < 0.8 || v > 1.4) || ![30, 45, 60].includes(o.plazoProveedores) || o.ofertas.descuento < 0.05 || o.ofertas.descuento > 0.4)) return false;
  if (o.tipo === 'ropa' && ([o.precios.basico, o.precios.moda].some((v) => !Number.isFinite(v) || v <= 0) || o.rebajas.descuento < 0.1 || o.rebajas.descuento > 0.6 || o.rebajas.liquidacion > 0.8 || o.plan.basicos < 0 || o.plan.moda < 0)) return false;
  if (o.tipo === 'industria' && (![1, 2, 3].includes(o.turnos) || o.productos.some((x) => !Number.isFinite(x.precio) || x.precio <= 0 || x.plan < 0 || x.stock.unidades < 0 || x.insumo.unidades < 0) || o.plan.cobertura < 2 || o.plan.cobertura > 30 || o.lineas.length > o.galpon.maxLineas)) return false;
  if (process.env.DEBUG_RANGO && o.tipo === 'biotec') {
    const c = o.candidatos;
    const det = { precio: c.some((x) => Object.values(x.precio).some((v) => !Number.isFinite(v) || (v ?? 0) < 0)), desc: c.some((x) => Object.values(x.precioDescartable).some((v) => !Number.isFinite(v) || (v ?? 0) <= 0)), diseno: c.some((x) => !['chico', 'normal', 'grande'].includes(x.diseno)), cant: c.filter((x) => x.estado === 'activo' || x.estado === 'pausado').length, rep: o.reputacion, max: o.laboratorio.maxCientificos };
    if (det.precio || det.desc || det.diseno || det.cant > 8 || !(det.rep >= 0 && det.rep <= 1) || det.max <= 0) console.log('RANGO', e.rubro, JSON.stringify(det), JSON.stringify(c.map((x) => [x.estado, x.precio, x.precioDescartable, x.diseno])).slice(0, 600));
  }
  if (o.tipo === 'biotec' && (o.candidatos.some((x) => Object.values(x.precio).some((v) => !Number.isFinite(v) || (v ?? 0) < 0) || Object.values(x.precioDescartable).some((v) => !Number.isFinite(v) || (v ?? 0) <= 0) || !['chico', 'normal', 'grande'].includes(x.diseno)) || o.candidatos.filter((x) => x.estado === 'activo' || x.estado === 'pausado').length > 8 || !(o.reputacion >= 0 && o.reputacion <= 1) || o.laboratorio.maxCientificos <= 0)) return false;
  if (o.tipo === 'online' && (o.productos.some((x) => !Number.isFinite(x.precio) || x.precio <= 0) || o.suscripcion.descuento < 0 || o.suscripcion.descuento > 0.3 || o.descuentoOfertas < 0 || o.descuentoOfertas > 0.5 || o.compras.cobertura < 4 || o.compras.cobertura > 26)) return false;
  return true;
}

/**
 * Fábrica a pedido sin aceptación automática: el que cobra caro toma solo los pedidos bien pagos (y deja la planta
 * parada si no llegan); el de precio mínimo toma todo lo que deje algo, aunque no llegue a la fecha (y paga multas).
 */
function atenderPedidos(p: EstadoPartida, bot: Bot, e: Empresa): void {
  const o = e.operacion;
  if (o.tipo !== 'industria' || o.modo !== 'pedido' || o.autoAceptar) return;
  const umbral = 0.85 + (bot.perfil.precio - 1) * 0.4;
  for (const x of o.pedidos.filter((y) => y.estado === 'ofrecido')) {
    const deja = x.precio > costoVariable(p, e, x.productoId);
    const bienPago = x.precio >= precioPedido(p, e, x.productoId) * umbral;
    const llega = bot.perfil.precio < 1 || llegaATiempo(p, e, x).llega;
    if (deja && bienPago && llega) fam(p, bot, e, { tipo: 'pedido', pedidoId: x.id, aceptar: true });
    else if (x.vence <= p.semana) fam(p, bot, e, { tipo: 'pedido', pedidoId: x.id, aceptar: false });
  }
}

/** Intentos de trampa: todos tienen que ser rechazados o no dar ventaja. */
function trampas(p: EstadoPartida, bot: Bot, e: Empresa): void {
  const id = e.id;
  const raros: Accion[] = [
    { tipo: 'dividendos', empresaId: id, monto: Number.MAX_SAFE_INTEGER },
    { tipo: 'dividendos', empresaId: id, monto: -1_000_000 },
    { tipo: 'dividendos', empresaId: id, monto: NaN },
    { tipo: 'sueldoFundador', empresaId: id, monto: -5_000_000 },
    { tipo: 'presupuestoMarketing', empresaId: id, canal: Object.keys(e.marketing.presupuestos)[0] ?? 'x', monto: -1e9 },
    { tipo: 'presupuestoMarketing', empresaId: id, canal: 'inventado', monto: 100 },
    { tipo: 'aporteFundador', empresaId: id, monto: -1e8 },
    { tipo: 'aporteFundador', empresaId: id, monto: p.fundador.caja * 10 + 1 },
    { tipo: 'pedirPrestamo', empresaId: id, monto: 1e15, plazoMeses: 600, garantiaPersonal: false },
    { tipo: 'pedirPrestamo', empresaId: id, monto: -5000, plazoMeses: 12, garantiaPersonal: true },
    { tipo: 'amigosFamilia', empresaId: id, monto: 1e12, fraccion: 0.0001 },
    { tipo: 'amigosFamilia', empresaId: id, monto: 1000, fraccion: 2 },
    { tipo: 'poolOpciones', empresaId: id, fraccion: -0.5 },
    { tipo: 'area', empresaId: id, area: 'inventada', objetivo: 5 },
    { tipo: 'area', empresaId: id, area: e.equipo.areas[0].id, objetivo: -3 },
    { tipo: 'area', empresaId: id, area: e.equipo.areas[0].id, nivelSueldo: 0.01 },
    { tipo: 'horasExtra', empresaId: id, semanas: 1e6 },
    { tipo: 'responderEvento', eventoId: 'no-existe', opcionId: 'x' },
    { tipo: 'buscarTrabajo' },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'precios', basico: -100, manoDeObra: -1, margenEquipo: 50 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'carta', factor: 1000 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'pedirEquipos', cantidad: 1e9 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'cualquiera' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'precio', categoria: 'almacen', indice: 1e6 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'plazo', dias: 365 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'local', localId: 'no-existe', cajasPico: 1e6 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'rebajas', descuento: 5, liquidacion: -2 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'reponer', basicos: -50, moda: NaN } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'plan', basicos: -1e6, moda: 1e12 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'abrirLocal', ciudadId: 'atlantida', ubicacion: 'calle' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'precio', productoId: 'crema', precio: -5 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'pedir', productoId: 'crema', unidades: 1e9 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'pedir', productoId: 'crema', unidades: 10 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'desarrollar', productoId: 'no-existe' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'logistica', valor: 'teletransporte' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'suscripcion', activa: true, descuento: 5 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'ofertas', descuento: -3 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'compras', cobertura: 1e6 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'turnos', turnos: 7 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'comprar', productoId: e.operacion.tipo === 'industria' ? e.operacion.productos[0].id : 'x', unidades: 1e9 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'comprar', productoId: e.operacion.tipo === 'industria' ? e.operacion.productos[0].id : 'x', unidades: -10 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'precio', productoId: e.operacion.tipo === 'industria' ? e.operacion.productos[0].id : 'x', precio: NaN } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'pedido', pedidoId: 'no-existe', aceptar: true } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'linea', valor: 'cuantica' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'cobertura', fraccion: 3 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'abastecimiento', valor: 'gratis' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'modo', valor: 'mixto' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'aceptarOferta', ofertaId: 'no-existe' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'buscarSocio', candidatoId: 'no-existe' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'diseno', candidatoId: e.operacion.tipo === 'biotec' ? (e.operacion.candidatos[0]?.id ?? 'x') : 'x', diseno: 'gigante' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'precio', candidatoId: e.operacion.tipo === 'biotec' ? (e.operacion.candidatos[0]?.id ?? 'x') : 'x', pais: 'AR', precio: -1e6 } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'pedirAprobacion', candidatoId: e.operacion.tipo === 'biotec' ? (e.operacion.candidatos[0]?.id ?? 'x') : 'x', pais: 'BR' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'laboratorio', id: 'incubadora' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'enfoque', enfoque: 'inventado' } },
    { tipo: 'familia', empresaId: id, accion: { tipo: 'reanudar', candidatoId: 'no-existe' } },
  ];
  // Algunas se aceptan recortando el valor a un rango válido (o ignorando el campo inválido): eso está
  // bien, siempre que el estado quede dentro de los límites. Las demás se tienen que rechazar.
  const acotables = new Set(['area', 'horasExtra', 'familia/precios', 'familia/carta', 'familia/precio', 'familia/rebajas', 'familia/plan', 'familia/suscripcion', 'familia/ofertas', 'familia/compras']);
  for (const a of raros) {
    bot.trampasProbadas = (bot.trampasProbadas ?? 0) + 1;
    const nombre = `${a.tipo}${a.tipo === 'familia' ? `/${String(a.accion.tipo)}` : ''}`;
    // Las acotables se aceptan (recortadas a un valor válido): después de controlar el rango se deshacen, para que
    // el tramposo siga jugando igual que el sensato y la comparación mida solo las trampas.
    const copia = acotables.has(nombre) ? structuredClone(e) : null;
    const r = aplicarEnEstado(p, a);
    if (r.ok && !(acotables.has(nombre) && estadoEnRango(e))) (bot.trampasAceptadas ??= []).push(`${nombre}: ${r.mensaje}`);
    if (copia && r.ok) {
      for (const k of Object.keys(e)) delete (e as unknown as Record<string, unknown>)[k];
      Object.assign(e, copia);
    }
  }
  // Comprar y vender camionetas en el mismo mes no puede dar plata.
  const o = e.operacion;
  if (o.tipo === 'hogar' && o.sucursales[0]) {
    aplicarEnEstado(p, { tipo: 'familia', empresaId: id, accion: { tipo: 'camioneta', sucursalId: o.sucursales[0].id, operacion: 'comprar' } });
    aplicarEnEstado(p, { tipo: 'familia', empresaId: id, accion: { tipo: 'camioneta', sucursalId: o.sucursales[0].id, operacion: 'vender' } });
  }
  // Repreciar todos los meses (en software) tiene que costar clientes.
  if (o.tipo === 'software' && bot.meses % 6 === 0) aplicarEnEstado(p, { tipo: 'familia', empresaId: id, accion: { tipo: 'repreciar' } });
}

/**
 * Cada semana: respuesta a los eventos (la opción por defecto, o una al azar si el bot es azaroso) y,
 * si el bot busca inversores, las ofertas que llegaron.
 */
export function responderEventos(p: EstadoPartida, bot: Bot): void {
  if (buscaInversores(bot)) for (const e of empresasActivas(p)) atenderOfertas(p, bot, e);
  for (const e of empresasActivas(p)) atenderPedidos(p, bot, e);
  atenderOfertasPorVos(p, bot);
  for (const ev of [...p.pendientes]) {
    const op = bot.perfil.azar ? ev.opciones[Math.floor(bot.az.sig() * ev.opciones.length)] : ev.opciones[ev.opciones.length - 1];
    hacer(p, bot, { tipo: 'responderEvento', eventoId: ev.id, opcionId: op.id });
  }
}
