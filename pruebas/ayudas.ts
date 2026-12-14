// Ayudas para tests y bots: crear partidas con una empresa y revisar invariantes.

import { descuadre, estadoResultados, TODAS_LAS_CUENTAS } from '../src/motor/contabilidad/libro';
import { aUSD } from '../src/motor/contexto';
import { RUBRO_EXISTE } from '../src/datos/tecnologias';
import { totalPersonas } from '../src/motor/empresa/equipo';
import { aplicarEnEstado, controlFundador, nuevaPartida, type Accion, type ConfigEmpresa } from '../src/motor/simulacion';
import { claseDe, ORDINARIAS, votos } from '../src/motor/financiamiento/capital';
import { waterfall } from '../src/motor/financiamiento/waterfall';
import type { Empresa, EstadoInmobiliaria, EstadoPartida, PaisId, RubroId } from '../src/motor/tipos';

export const LOGO = { forma: 'circulo' as const, color: '#1d4ed8', colorFondo: '#dbeafe', inicial: 'P' };

const MODELO_PRUEBA: Record<RubroId, string> = { saas: 'suscripcion', licencias: 'licencia', app: 'suscripcion', climatizacion: 'contratos', alarmas: 'comodato', restaurante: 'propio', comidaRapida: 'propio', supermercado: 'autoservicio', ropa: 'local', marcaOnline: 'tienda', electrodomesticos: 'otrasMarcas', indumentaria: 'pedido', medicamentos: 'licencia', dispositivos: 'venta', consultora: 'abonos', agencia: 'campanas', aMedida: 'equipos', centroMedico: 'prestacion', laboratorio: 'convenios', financiera: 'personales', pagos: 'cobros', banco: 'digital', compraventa: 'nuevos', delivery: 'comision', computadoras: 'venta', electronica: 'venta', desarrolladora: 'venta', constructora: 'privada', hotel: 'alquilado', agenciaViajes: 'pedido', colegio: 'jardinPrimaria', cursosOnline: 'porCurso', cargas: 'viajes', paqueteria: 'estandar', aerolinea: 'tradicional', videojuegos: 'pago', cine: 'independiente', noticias: 'gratis', petroleo: 'maduros', solar: 'desarrollar', baterias: 'desarrollar', videoclub: 'local', fotos: 'local', catalogo: 'catalogo' };
const CLIENTE_PRUEBA: Record<RubroId, string> = { saas: 'pymes', licencias: 'pymes', app: 'consumidores', climatizacion: 'hogares', alarmas: 'hogaresComercios', restaurante: 'consumidores', comidaRapida: 'consumidores', supermercado: 'hogares', ropa: 'consumidores', marcaOnline: 'consumidores', electrodomesticos: 'marcas', indumentaria: 'marcas', medicamentos: 'raras', dispositivos: 'hospitales', consultora: 'todos', agencia: 'todos', aMedida: 'todos', centroMedico: 'todos', laboratorio: 'todos', financiera: 'personas', pagos: 'chicos', banco: 'personas', compraventa: 'personas', delivery: 'personas', computadoras: 'personas', electronica: 'personas', desarrolladora: 'familias', constructora: 'particulares', hotel: 'turistas', agenciaViajes: 'familias', colegio: 'barrio', cursosOnline: 'personas', cargas: 'empresas', paqueteria: 'pymes', aerolinea: 'turistas', videojuegos: 'pc', cine: 'plataformas', noticias: 'general', petroleo: 'refinerias', solar: 'distribuidoras', baterias: 'red', videoclub: 'barrio', fotos: 'familias', catalogo: 'hogares' };

export function configEmpresa(p: EstadoPartida, rubro: RubroId, aporteFraccion = 0.9, extra: Partial<ConfigEmpresa> = {}): ConfigEmpresa {
  const pais = p.fundador.pais;
  const base: ConfigEmpresa = {
    nombre: `Prueba ${rubro}`,
    logo: LOGO,
    rubro,
    modelo: MODELO_PRUEBA[rubro],
    cliente: CLIENTE_PRUEBA[rubro],
    segmento: 'intermedio',
    ciudad: pais === 'AR' ? (rubro === 'climatizacion' ? 'rosario' : 'buenos-aires') : rubro === 'climatizacion' ? 'phoenix' : 'atlanta',
    nicho: rubro === 'restaurante' ? 'parrilla' : undefined,
    ubicacion: rubro === 'hotel' ? (pais === 'AR' ? 'buenos-aires' : 'orlando') : rubro === 'restaurante' || rubro === 'supermercado' || rubro === 'videoclub' || rubro === 'fotos' ? 'barrio' : rubro === 'comidaRapida' ? 'avenida' : rubro === 'ropa' ? 'calle' : undefined,
    formato: rubro === 'comidaRapida' ? 'mostrador' : rubro === 'supermercado' ? 'almacen' : rubro === 'marcaOnline' ? 'estrella' : rubro === 'electrodomesticos' || rubro === 'indumentaria' ? 'taller' : rubro === 'medicamentos' || rubro === 'dispositivos' ? 'incubadora' : undefined,
    sociedad: pais === 'AR' ? 'sas' : 'llc',
    aporte: Math.floor(p.fundador.caja * aporteFraccion),
    // Una fábrica no se arma con los ahorros solos: se suman amigos y familia.
    ...(rubro === 'electrodomesticos' || rubro === 'indumentaria' || rubro === 'centroMedico' || rubro === 'laboratorio' || rubro === 'banco' || rubro === 'financiera' || rubro === 'pagos' || rubro === 'electronica' || rubro === 'hotel' || rubro === 'colegio' || rubro === 'aerolinea' || (rubro === 'petroleo' && pais === 'AR') ? { amigos: { monto: Math.floor(Math.min(p.fundador.amigosFamiliaDisponible * p.mundo.paises[pais].indicePrecios * (rubro === 'laboratorio' || rubro === 'centroMedico' ? 0.95 : 0.6), rubro === 'laboratorio' || rubro === 'centroMedico' ? p.fundador.caja * aporteFraccion * 0.6 : Infinity)), fraccion: 0.4 } } : {}),
  };
  return { ...base, ...extra };
}

/** Año en que empiezan las partidas de prueba de un rubro (los de época, en 1990; los demás, hoy). */
export function anioPrueba(rubro: RubroId): number | undefined {
  return RUBRO_EXISTE[rubro]?.hasta !== undefined ? 1990 : undefined;
}

export function partidaCon(rubro: RubroId, semilla: string, pais: PaisId = 'AR', trasfondo?: string, aporteFraccion = 0.9): EstadoPartida {
  // (un centro de salud o un laboratorio lo arma alguien del rubro)
  const t = trasfondo ?? (rubro === 'centroMedico' || rubro === 'laboratorio' ? 'medico' : rubro === 'banco' ? 'heredero' : rubro === 'hotel' || rubro === 'agenciaViajes' ? 'hotelero' : rubro === 'cursosOnline' ? 'educador' : rubro === 'financiera' || rubro === 'pagos' ? 'banquero' : 'heredero');
  // Los rubros de época (videoclub, fotos, catálogo) ya no se pueden fundar hoy: esas partidas empiezan en 1990.
  const p = nuevaPartida({ semilla, nombre: 'Sam Prueba', pais, trasfondo: t, ...(anioPrueba(rubro) ? { anio: anioPrueba(rubro), historia: true } : {}) });
  const r = aplicarEnEstado(p, { tipo: 'fundarEmpresa', config: configEmpresa(p, rubro, aporteFraccion) });
  if (!r.ok) throw new Error(`No se pudo fundar: ${r.mensaje}`);
  return p;
}

/** Decisiones iniciales razonables para cada rubro (lo que haría alguien que juega con sentido común). */
export function decisionesIniciales(p: EstadoPartida): Accion[] {
  const e = p.empresas[p.empresas.length - 1];
  const id = e.id;
  const sueldo = (base: number) => Math.round(base * (e.pais === 'AR' ? 1650 * 0.42 : 1) * 100);
  switch (e.rubro) {
    case 'saas':
      return [
        { tipo: 'area', empresaId: id, area: 'ingenieria', objetivo: 3 },
        { tipo: 'area', empresaId: id, area: 'soporte', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'buscadores', monto: sueldo(2500) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'contadores', monto: sueldo(800) },
      ];
    case 'licencias':
      return [
        { tipo: 'area', empresaId: id, area: 'ingenieria', objetivo: 3 },
        { tipo: 'area', empresaId: id, area: 'ventas', objetivo: 1 },
        { tipo: 'area', empresaId: id, area: 'implementacion', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'ferias', monto: sueldo(1500) },
      ];
    case 'app':
      return [
        { tipo: 'area', empresaId: id, area: 'ingenieria', objetivo: 2 },
        { tipo: 'area', empresaId: id, area: 'contenido', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(2000) },
      ];
    case 'climatizacion':
      return [
        { tipo: 'area', empresaId: id, area: 'atencion', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'mapas', monto: sueldo(1200) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'volantes', monto: sueldo(500) },
      ];
    case 'alarmas':
      return [
        { tipo: 'area', empresaId: id, area: 'ventas', objetivo: 2 },
        { tipo: 'area', empresaId: id, area: 'instaladores', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'buscadores', monto: sueldo(1500) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'aseguradoras', monto: sueldo(600) },
      ];
    case 'comidaRapida':
      return [
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(2000) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'viaPublica', monto: sueldo(1000) },
      ];
    case 'restaurante':
      return [
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(1500) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'reservas', monto: sueldo(500) },
      ];
    case 'supermercado':
      return [
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'volantes', monto: sueldo(500) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(200) },
      ];
    case 'ropa':
      return [{ tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(900) }];
    case 'marcaOnline':
      return [
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(1500) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'buscadores', monto: sueldo(400) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'influencers', monto: sueldo(400) },
      ];
    case 'electrodomesticos':
      return [
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'promotoras', monto: sueldo(3000) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'publicidad', monto: sueldo(2000) },
      ];
    case 'indumentaria':
      return [{ tipo: 'presupuestoMarketing', empresaId: id, canal: 'ferias', monto: sueldo(800) }];
    case 'consultora':
    case 'agencia':
    case 'aMedida':
      return [
        // Una firma de servicios arranca con vos y una persona; se contrata a medida que llegan proyectos.
        { tipo: 'area', empresaId: id, area: 'juniors', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: e.rubro === 'consultora' ? 'eventos' : e.rubro === 'agencia' ? 'redes' : 'contenido', monto: sueldo(400) },
      ];
    case 'centroMedico':
    case 'laboratorio':
      return [
        // Visitar a los médicos de la zona y que los vecinos sepan que existís (la gente se contrata sola antes de abrir).
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'medicos', monto: sueldo(500) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'barrio', monto: sueldo(200) },
      ];
    case 'financiera':
      // Al principio, presta el fundador solo: la plata es poca y cada sueldo se come los intereses.
      return [{ tipo: 'presupuestoMarketing', empresaId: id, canal: 'comparadores', monto: sueldo(500) }];
    case 'pagos':
      return [
        { tipo: 'area', empresaId: id, area: 'comerciales', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(500) },
      ];
    case 'banco':
      return [
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(3000) },
      ];
    case 'compraventa':
      return [
        { tipo: 'area', empresaId: id, area: 'comerciales', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'buscadores', monto: sueldo(1500) },
      ];
    case 'delivery':
      return [
        { tipo: 'area', empresaId: id, area: 'comerciales', objetivo: 2 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(1500) },
        { tipo: 'familia', empresaId: id, accion: { tipo: 'cupon', nodo: 'todos', valor: 0.1 } },
      ];
    case 'computadoras':
      return [
        { tipo: 'area', empresaId: id, area: 'ingenieria', objetivo: 1 },
        { tipo: 'area', empresaId: id, area: 'armado', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'buscadores', monto: sueldo(800) },
      ];
    case 'electronica':
      return [
        { tipo: 'area', empresaId: id, area: 'ingenieria', objetivo: 2 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(1500) },
      ];
    case 'desarrolladora': {
      // El terreno más chico (por canje si el dueño acepta), un arquitecto para los permisos y avisos en portales.
      const o = e.operacion as EstadoInmobiliaria;
      const t = [...o.terrenos].sort((a, b) => a.m2 - b.m2)[0];
      return [
        ...(t ? [{ tipo: 'familia', empresaId: id, accion: { tipo: 'comprarTerreno', terrenoId: t.id, canje: t.aceptaCanje } } as Accion] : []),
        { tipo: 'area', empresaId: id, area: 'arquitectura', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'portales', monto: sueldo(600) },
      ];
    }
    case 'constructora':
      return [
        { tipo: 'area', empresaId: id, area: 'capataces', objetivo: 2 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'web', monto: sueldo(300) },
      ];
    case 'hotel':
      return [{ tipo: 'presupuestoMarketing', empresaId: id, canal: 'buscadores', monto: sueldo(600) }];
    case 'agenciaViajes':
      return [
        { tipo: 'area', empresaId: id, area: 'agentes', objetivo: 2 },
        { tipo: 'area', empresaId: id, area: 'operaciones', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(1000) },
      ];
    case 'colegio':
      // Los docentes se contratan solos según las divisiones; se arranca haciéndose conocer en el barrio.
      return [
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'jornadas', monto: sueldo(400) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'carteles', monto: sueldo(200) },
      ];
    case 'cursosOnline':
      return [
        { tipo: 'area', empresaId: id, area: 'produccion', objetivo: 1 },
        { tipo: 'area', empresaId: id, area: 'tutores', objetivo: 1 },
        { tipo: 'familia', empresaId: id, accion: { tipo: 'producirCurso', temaId: 'datos', propio: true, nivel: 'basico' } },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'anuncios', monto: sueldo(800) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'contenido', monto: sueldo(300) },
      ];
    case 'cargas':
      // Los choferes vienen con los camiones; se busca carga en las bolsas y algún contrato.
      return [
        { tipo: 'familia', empresaId: id, accion: { tipo: 'contratos', activo: true } },
        { tipo: 'familia', empresaId: id, accion: { tipo: 'fleteros', activo: true } },
      ];
    case 'paqueteria':
      return [
        { tipo: 'area', empresaId: id, area: 'comercial', objetivo: 1 },
        { tipo: 'familia', empresaId: id, accion: { tipo: 'fleteros', activo: true } },
      ];
    case 'aerolinea':
      return [{ tipo: 'area', empresaId: id, area: 'comercial', objetivo: 1 }];
    case 'videojuegos':
      return [{ tipo: 'area', empresaId: id, area: 'desarrollo', objetivo: 1 }];
    case 'cine':
      return [
        { tipo: 'area', empresaId: id, area: 'produccion', objetivo: 1 },
        { tipo: 'familia', empresaId: id, accion: { tipo: 'encargo', personas: 1 } },
      ];
    case 'noticias':
      return [{ tipo: 'area', empresaId: id, area: 'periodistas', objetivo: 1 }];
    case 'solar':
      // Un técnico que instala techos de empresas mientras el primer parque está en papeles.
      return [
        { tipo: 'area', empresaId: id, area: 'operacion', objetivo: 1 },
        { tipo: 'familia', empresaId: id, accion: { tipo: 'instalacion', cantidad: 1 } },
      ];
  }
  return [];
}

function buscarNoFinitos(x: unknown, ruta: string, salida: string[]): void {
  // La ruta se arma solo al encontrar un problema (armarla para cada número hace lentos a los bots).
  if (typeof x === 'number') {
    if (!Number.isFinite(x)) salida.push(`${ruta} = ${x}`);
    return;
  }
  if (Array.isArray(x)) {
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      if (typeof v === 'number') { if (!Number.isFinite(v)) salida.push(`${ruta}[${i}] = ${v}`); }
      else if (v && typeof v === 'object') buscarNoFinitos(v, `${ruta}[${i}]`, salida);
    }
    return;
  }
  if (x && typeof x === 'object') {
    for (const k in x) {
      const v = (x as Record<string, unknown>)[k];
      if (typeof v === 'number') { if (!Number.isFinite(v)) salida.push(`${ruta}.${k} = ${v}`); }
      else if (v && typeof v === 'object') buscarNoFinitos(v, `${ruta}.${k}`, salida);
    }
  }
}

/** Pasada rápida (sin armar rutas): si hay algún número no finito. */
function hayNoFinitos(x: unknown): boolean {
  if (typeof x === 'number') return !Number.isFinite(x);
  if (!x || typeof x !== 'object') return false;
  if (Array.isArray(x)) {
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      if (typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' && hayNoFinitos(v)) return true;
    }
    return false;
  }
  for (const k in x) {
    const v = (x as Record<string, unknown>)[k];
    if (typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' && hayNoFinitos(v)) return true;
  }
  return false;
}

/** Lista de problemas encontrados (vacía si todo está bien). */
export function invariantes(p: EstadoPartida): string[] {
  const problemas: string[] = [];
  if (hayNoFinitos(p)) buscarNoFinitos(p, 'estado', problemas);
  for (const e of p.empresas) {
    const d = descuadre(e.libro);
    if (d !== 0) problemas.push(`${e.nombre}: el balance no cierra por ${d}`);
    for (const c of TODAS_LAS_CUENTAS) {
      const v = e.libro.saldos[c];
      if (!Number.isInteger(v)) problemas.push(`${e.nombre}: ${c} no es entero (${v})`);
      if (Math.abs(v) > Number.MAX_SAFE_INTEGER / 4) problemas.push(`${e.nombre}: ${c} demasiado grande (${v})`);
    }
    if (e.libro.saldos.caja < 0) problemas.push(`${e.nombre}: caja negativa (${e.libro.saldos.caja})`);
    if (e.estado === 'operando' && e.libro.saldos.cuentasPorCobrar < 0) problemas.push(`${e.nombre}: cuentas por cobrar negativas`);
    const pendCobro = e.tesoreria.aCobrar.reduce((s, x) => s + x.monto, 0);
    if (e.estado === 'operando' && pendCobro !== e.libro.saldos.cuentasPorCobrar) problemas.push(`${e.nombre}: cobros pendientes (${pendCobro}) ≠ cuentas por cobrar (${e.libro.saldos.cuentasPorCobrar})`);
    const totalAcc = e.financiamiento.accionistas.reduce((s, a) => s + a.acciones, 0);
    if (totalAcc <= 0) problemas.push(`${e.nombre}: sin acciones`);
    problemas.push(...invariantesCapital(p, e));
  }
  if (p.fundador.caja < 0) problemas.push(`Fundador: caja negativa (${p.fundador.caja})`);
  if (p.fundador.deuda < 0) problemas.push(`Fundador: deuda negativa (${p.fundador.deuda})`);
  for (const x of p.fundador.inversiones ?? []) {
    const nums = x.tipo === 'plazoFijo' ? [x.monto, x.tasa] : x.tipo === 'bono' ? [x.valor, x.costo, x.tasaRef] : x.tipo === 'oro' ? [x.onzas, x.costo] : [x.valorUSD, x.costo];
    if (nums.some((n) => !Number.isFinite(n) || n < 0)) problemas.push(`Fundador: inversión ${x.tipo} con números inválidos (${nums.join(', ')})`);
    if (x.tipo === 'plazoFijo' && !Number.isInteger(x.monto)) problemas.push('Fundador: plazo fijo con centavos no enteros');
  }
  for (const x of p.fundador.lujos ?? []) if (!(Number.isFinite(x.valorUSD) && x.valorUSD > 0 && Number.isInteger(x.costo))) problemas.push(`Fundador: lujo ${x.lujoId} con números inválidos`);
  if (p.fundador.prestamoAcciones && !(Number.isInteger(p.fundador.prestamoAcciones.monto) && p.fundador.prestamoAcciones.monto >= 0)) problemas.push('Fundador: préstamo con acciones inválido');
  for (const s of p.startups?.lista ?? []) {
    if (![s.arrUSD, s.precioUSD, s.acciones, s.invertidoUSD, s.crecimiento].every(Number.isFinite) || s.acciones <= 0 || s.arrUSD < 0) problemas.push(`Startup ${s.nombre}: números inválidos`);
    if (s.ronda && !(s.ronda.montoUSD > 0 && s.ronda.preUSD > 0)) problemas.push(`Startup ${s.nombre}: ronda inválida`);
  }
  for (const t of p.startups?.tuyas ?? []) if (!(t.acciones > 0 && Number.isInteger(t.costo) && t.costo >= 0)) problemas.push(`Fundador: startup ${t.startupId} con números inválidos`);
  for (const f of p.startups?.fondos ?? []) {
    if (!(f.cajaUSD >= -1 && [f.cajaUSD, f.distribuidoUSD, f.carryUSD, f.comisionesUSD].every(Number.isFinite))) problemas.push(`Fondo ${f.nombre}: números inválidos`);
    if (f.tenencias.some((t) => !(t.acciones > 0))) problemas.push(`Fondo ${f.nombre}: tenencia inválida`);
  }
  if (p.bolsa.oro && !(p.bolsa.oro.precioUSD > 0 && Number.isFinite(p.bolsa.oro.precioUSD))) problemas.push(`Oro con precio inválido (${p.bolsa.oro.precioUSD})`);
  const ctrl = controlFundador(p);
  if (ctrl !== 0) problemas.push(`Fundador: la caja personal no cuadra con sus movimientos (diferencia ${ctrl})`);
  return problemas;
}

/** La tabla de accionistas: acciones enteras, clases que existen, votos que suman 100% y un reparto de la venta que no crea ni pierde plata. */
export function invariantesCapital(p: EstadoPartida, e: Empresa): string[] {
  const problemas: string[] = [];
  const fin = e.financiamiento;
  for (const a of fin.accionistas) {
    if (!Number.isInteger(a.acciones) || a.acciones < 0) problemas.push(`${e.nombre}: ${a.nombre} tiene ${a.acciones} acciones`);
    if (!(a.aportado >= 0)) problemas.push(`${e.nombre}: ${a.nombre} aportó ${a.aportado}`);
    const cl = claseDe(a);
    if (cl !== ORDINARIAS && !fin.series.some((x) => x.id === cl)) problemas.push(`${e.nombre}: ${a.nombre} tiene acciones de una clase que no existe (${cl})`);
  }
  for (const x of e.equipo.ejecutivos) if (!Number.isInteger(x.opciones) || x.opciones < 0) problemas.push(`${e.nombre}: ${x.nombre} tiene ${x.opciones} opciones`);
  for (const s of fin.series) {
    if (!(s.monto >= 0) || !(s.preferencia >= 0) || !(s.precioOriginal > 0)) problemas.push(`${e.nombre}: la serie ${s.nombre} tiene números inválidos`);
  }
  for (const c of fin.convertibles) {
    if (!(c.monto > 0) || !(c.interesAcumulado >= 0) || (c.tope != null && !(c.tope > 0)) || !(c.descuento >= 0 && c.descuento < 1)) problemas.push(`${e.nombre}: el convertible de ${c.nombre} tiene números inválidos`);
  }
  const v = votos(e);
  const sumaVotos = v.reduce((s, x) => s + x.fraccion, 0);
  if (v.length > 0 && Math.abs(sumaVotos - 1) > 1e-9) problemas.push(`${e.nombre}: los votos suman ${sumaVotos}`);
  const conf = fin.directorio.confianza;
  if (!(conf >= 0 && conf <= 100)) problemas.push(`${e.nombre}: confianza del directorio fuera de rango (${conf})`);
  if (e.estado === 'operando' || e.estado === 'sinVos') {
    const aportado = fin.accionistas.reduce((s, a) => s + a.aportado, 0);
    for (const precio of [0, Math.round(aportado * 0.5), Math.round(aportado * 3) + 100_000_00]) {
      const w = waterfall(e, precio, p.semana);
      const repartido = w.filas.reduce((s, x) => s + x.monto, 0);
      if (repartido !== precio) problemas.push(`${e.nombre}: vender en ${precio} reparte ${repartido}`);
      if (w.filas.some((x) => !Number.isInteger(x.monto) || x.monto < 0)) problemas.push(`${e.nombre}: el reparto de una venta tiene montos inválidos`);
    }
  }
  return problemas;
}

/** Resumen de un año para imprimir en calibración. */
export function resumenAnual(p: EstadoPartida): string {
  const e = p.empresas[p.empresas.length - 1];
  const ult = e.historial.slice(-12);
  const mov: Record<string, number> = {};
  for (const c of ult) for (const [k, v] of Object.entries(c.movimientos)) mov[k] = (mov[k] ?? 0) + (v ?? 0);
  const er = estadoResultados(mov);
  const usd = (x: number) => Math.round(aUSD(p, e.pais, x)).toLocaleString('es-AR');
  return `año ${Math.floor(p.semana / 52)} · ${e.estado} · ventas US$${usd(er.ventas)} · EBITDA US$${usd(er.ebitda)} · neto US$${usd(er.resultadoNeto)} · caja US$${usd(e.libro.saldos.caja)} · gente ${totalPersonas(e)} · fundador US$${Math.round(aUSD(p, p.fundador.pais, p.fundador.caja - p.fundador.deuda)).toLocaleString('es-AR')}`;
}
