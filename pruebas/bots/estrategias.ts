// Bots: jugadores automáticos con estrategias fijas. Sirven para buscar errores (plata que aparece
// de la nada, balances que no cierran, números absurdos) y estrategias que ganen siempre.
// Deciden una vez por mes, como lo haría alguien que mira los números a fin de mes.

import { caja, estadoResultados, sumarMovimientos } from '../../src/motor/contabilidad/libro';
import { PAISES } from '../../src/datos/paises';
import { aUSD, empresasActivas } from '../../src/motor/contexto';
import { area, personas, sueldoArea } from '../../src/motor/empresa/equipo';
import { evaluarPrestamo, gananciasDistribuibles } from '../../src/motor/empresa/finanzas';
import { familiaDe } from '../../src/motor/familias';
import { costoDeVidaHoy, costoDeVidaPleno, sueldoBrutoParaVivir } from '../../src/motor/fundador';
import { aplicarEnEstado, preverFundacion, type Accion, type ConfigEmpresa } from '../../src/motor/simulacion';
import type { Empresa, EstadoPartida, PaisId, RubroId } from '../../src/motor/tipos';
import { configEmpresa } from '../ayudas';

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
  /** Trampas que el juego aceptó (tendría que rechazarlas todas). */
  trampasAceptadas?: string[];
  /** Cuántas trampas probó. */
  trampasProbadas?: number;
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

export function fundar(p: EstadoPartida, bot: Bot, pais: PaisId): boolean {
  const pf = bot.perfil;
  // Lo que probaría una persona: el tamaño que quiere y, si no alcanza, algo más chico o más barato.
  const variantes: Partial<ConfigEmpresa>[] =
    bot.rubro === 'restaurante'
      ? pf.azar
        ? [{ mesas: Math.round(bot.az.entre(32, 96)) }, { mesas: 32 }, { mesas: 32, segmento: 'barato' }]
        : [{ mesas: 56 }, { mesas: 32 }, { mesas: 32, segmento: 'barato' }, { mesas: 24, segmento: 'barato' }, { mesas: 24, segmento: 'barato', aporte: -1 }]
      : [{}];
  let motivo = '';
  for (const v of variantes) {
    // (aporte −1 = último intento: poner casi todos los ahorros)
    const { aporte: casiTodo, ...resto } = v;
    const cfg = configEmpresa(p, bot.rubro, casiTodo === -1 ? Math.max(pf.aporte, 0.9) : pf.aporte, resto);
    cfg.nombre = `${cfg.nombre} ${p.empresas.length + 1}`;
    cfg.sueldoFundador = 0;
    if (pf.amigos && p.fundador.amigosFamiliaDisponible > 0) {
      const disp = Math.floor(p.fundador.amigosFamiliaDisponible * p.mundo.paises[pais].indicePrecios * 0.6);
      if (disp > 0) cfg.amigos = { monto: disp, fraccion: 0.2 };
    }
    let prev = preverFundacion(p, cfg);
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
    const minimo = pf.nombre === 'agresivo' ? 2 : 4;
    if (pf.deuda !== 'nunca' && ((!prev.ok && /falta/.test(prev.motivo)) || (prev.ok && prev.semanasDeCaja < minimo))) {
      cfg.prestamo = { monto: Math.floor(cfg.aporte * 3), plazoMeses: 48, garantiaPersonal: true };
      prev = preverFundacion(p, cfg);
      if (!prev.ok && prev.montoMaximoPrestamo != null && prev.montoMaximoPrestamo > 0) {
        cfg.prestamo.monto = prev.montoMaximoPrestamo;
        prev = preverFundacion(p, cfg);
      }
    }
    if (!prev.ok || prev.semanasDeCaja < minimo) {
      motivo = prev.ok ? `colchón de ${prev.semanasDeCaja.toFixed(1)} semanas` : prev.motivo;
      continue;
    }
    const r = aplicarEnEstado(p, { tipo: 'fundarEmpresa', config: cfg });
    if (!r.ok) {
      motivo = r.mensaje;
      continue;
    }
    bot.meses = 0;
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
  } else {
    fam(p, bot, e, { tipo: 'carta', factor: pf.precio });
  }
  marketing(p, bot, e, true);
}

function marketing(p: EstadoPartida, bot: Bot, e: Empresa, inicio = false): void {
  const pf = bot.perfil;
  const canales = Object.keys(e.marketing.presupuestos);
  if (canales.length === 0) return;
  const u = ultimos(e, 3);
  // En software no tiene sentido hacer publicidad antes de tener producto.
  const o = e.operacion;
  if (o.tipo === 'software' && !o.funciones.some((f) => f.id === 'mvp' && f.estado === 'lanzada')) {
    for (const c of canales) if (e.marketing.presupuestos[c] > 0) hacer(p, bot, { tipo: 'presupuestoMarketing', empresaId: e.id, canal: c, monto: 0 });
    return;
  }
  // Piso para que te conozcan al arrancar: unos US$ 800 por mes (AR) o US$ 2.500 (EE.UU.), ajustado por perfil.
  const pisoUSD = (e.pais === 'AR' ? 800 : 2500) * (pf.marketing / 0.06);
  const piso = Math.round((pisoUSD / Math.max(1e-9, aUSD(p, e.pais, 100))) * 100);
  let total = Math.max(piso, Math.round(u.ventas * pf.marketing));
  if (pf.azar) total = Math.round(total * bot.az.entre(0, 2.5));
  // Nunca más de un sexto de la caja por mes.
  total = Math.min(total, Math.max(0, Math.round(caja(e.libro) / 6)));
  if (!inicio && Math.abs(total - Object.values(e.marketing.presupuestos).reduce((s, x) => s + x, 0)) < total * 0.15) return;
  const pesos = canales.map((_, i) => (i === 0 ? 0.5 : i === 1 ? 0.3 : 0.2 / Math.max(1, canales.length - 2)));
  canales.forEach((c, i) => hacer(p, bot, { tipo: 'presupuestoMarketing', empresaId: e.id, canal: c, monto: Math.round(total * pesos[i]) }));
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
  const c = caja(e.libro);
  const mesesCaja = u.gastos > 0 ? c / u.gastos : 99;
  const o = e.operacion;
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
  if (o.tipo === 'software') {
    const mrrUSD = aUSD(p, e.pais, familiaDe(e).indicadores(p, e).mrr);
    const ingA = area(e, 'ingenieria');
    const costoIng = sueldoArea(p, e, ingA) * 1.35;
    const ing = Math.round((1 + mrrUSD / 9000) * pf.dotacion);
    if (mesesCaja > 9 && ing > ingA.objetivo && caja(e.libro) > costoIng * 12) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: ingA.objetivo + 1 });
    const lanzado = o.funciones.some((f) => f.id === 'mvp' && f.estado === 'lanzada');
    const minimo = lanzado || p.fundador.habilidades.tecnica >= 60 ? 0 : 1;
    if (mesesCaja < (lanzado ? 3 : 1.5) && ingA.objetivo > minimo && u.ebitda < 0) hacer(p, bot, { tipo: 'area', empresaId: e.id, area: 'ingenieria', objetivo: ingA.objetivo - 1 });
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
  } else if (o.tipo === 'gastronomia') {
    // Un local gastado pierde clientes: se remodela cuando la ambientación cae y hay caja.
    for (const l of o.locales.filter((x) => x.estado === 'abierto' && x.ambientacion < 55)) {
      if (mesesCaja > 3) fam(p, bot, e, { tipo: 'remodelar', localId: l.id });
    }
  }
  if (e.equipo.areas.some((x) => x.id === 'administracion')) ajustarArea(p, bot, e, 'administracion', carga.administracion ?? 0, 0);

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
    }
  }

  // Si todo se desmorona y no crece, cerrar a tiempo (antes de la quiebra) — salvo el agresivo, que aguanta.
  const hist = e.historial;
  const ventasAntes = hist.length >= 15 ? estadoResultados(sumarMovimientos(hist.slice(-15, -12))).ventas : 0;
  const creciendo = ventasAntes > 0 ? (u.ventas * 3) / ventasAntes > 1.15 : u.ventas > 0;
  if (pf.nombre !== 'agresivo' && bot.meses > 30 && anio.ebitda < 0 && mesesCaja < 1.5 && !creciendo && e.mora.vencido === 0) {
    hacer(p, bot, { tipo: 'cerrarEmpresa', empresaId: e.id });
  }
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
  return true;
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
  ];
  // Algunas se aceptan recortando el valor a un rango válido (o ignorando el campo inválido): eso está
  // bien, siempre que el estado quede dentro de los límites. Las demás se tienen que rechazar.
  const acotables = new Set(['area', 'horasExtra', 'familia/precios', 'familia/carta']);
  for (const a of raros) {
    bot.trampasProbadas = (bot.trampasProbadas ?? 0) + 1;
    const r = aplicarEnEstado(p, a);
    const nombre = `${a.tipo}${a.tipo === 'familia' ? `/${String(a.accion.tipo)}` : ''}`;
    if (r.ok && !(acotables.has(nombre) && estadoEnRango(e))) (bot.trampasAceptadas ??= []).push(`${nombre}: ${r.mensaje}`);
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

/** Respuesta a los eventos: la opción por defecto (o una al azar si el bot es azaroso). */
export function responderEventos(p: EstadoPartida, bot: Bot): void {
  for (const ev of [...p.pendientes]) {
    const op = bot.perfil.azar ? ev.opciones[Math.floor(bot.az.sig() * ev.opciones.length)] : ev.opciones[ev.opciones.length - 1];
    hacer(p, bot, { tipo: 'responderEvento', eventoId: ev.id, opcionId: op.id });
  }
}
