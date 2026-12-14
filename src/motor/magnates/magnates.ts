// Los magnates y el ranking. Cada magnate tiene partes de empresas de la bolsa del juego (su fortuna sube y baja con el
// precio de esas acciones), empresas privadas (que se mueven con su sector de la bolsa y con cómo las maneja),
// inversiones diversificadas (que siguen al índice) y deudas. Una vez por mes venden, compran, se endeudan, se mueren
// y dejan herederos, quiebran, y aparecen fortunas nuevas. Montos en millones de dólares de hoy.

import { IMPUESTO_HERENCIA_MAGNATES, MAGNATES, NOMBRES_MAGNATES } from '../../datos/magnates';
import type { DatosMagnate, PaisId, RubroId } from '../../datos/tipos';
import { capitalizacion, sectorDeRubro } from '../bolsa/mercado';
import { aUSD, limitar } from '../contexto';
import { elegir, entre, normal, sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoNumero, formatoPorcentaje } from '../nucleo/dinero';
import type { EstadoMagnates, EstadoPartida, Magnate, Suceso, TenenciaMagnate } from '../tipos';

/** Cuántos entran en el ranking. */
export const TAMANO_RANKING = 100;
/** Cuántos magnates se siguen (los que quedan muy abajo salen del radar). */
const MAXIMO_SEGUIDOS = 140;

function anioActual(p: EstadoPartida): number {
  return p.anioInicio + p.semana / 52;
}

export function edadMagnate(p: EstadoPartida, m: Magnate): number {
  return Math.floor(anioActual(p) - m.nacimiento);
}

function tc(p: EstadoPartida, pais: PaisId): number {
  return p.mundo.paises[pais].tipoDeCambio;
}

function refActual(p: EstadoPartida): EstadoMagnates['ref'] {
  const indices: Record<string, number> = {};
  for (const i of p.bolsa.indices) indices[i.id] = i.valor;
  return { indices, tc: { AR: tc(p, 'AR'), US: tc(p, 'US') } };
}

function tenencia(p: EstadoPartida, d: DatosMagnate['empresas'][number], i: number, id: string): TenenciaMagnate {
  if ('bolsa' in d) return { tipo: 'bolsa', empresaId: d.bolsa, parte: d.parte };
  // Las empresas privadas están en dólares de 2026: se llevan a dólares de hoy.
  return { tipo: 'privada', id: `${id}-p${i}`, nombre: d.privada, rubro: d.rubro, sector: sectorDeRubro(d.rubro), valorUSD: d.valorUSD * p.mundo.paises.US.indicePrecios };
}

export function crearMagnates(p: EstadoPartida): EstadoMagnates {
  const usd = p.mundo.paises.US.indicePrecios;
  const lista: Magnate[] = MAGNATES.map((d) => ({
    id: d.id,
    nombre: d.nombre,
    pais: d.pais,
    nacimiento: Math.round(anioActual(p) - d.edad),
    personalidad: d.personalidad,
    origen: d.origen,
    historia: d.historia,
    empresas: d.empresas.map((x, i) => tenencia(p, x, i, d.id)),
    diversificadoUSD: d.diversificadoUSD * usd,
    deudaUSD: d.deudaUSD * usd,
    estado: 'activo',
    puesto: null,
    puestoAnterior: null,
    historial: [],
    desde: p.semana,
    vida: [],
    relacion: 50,
  }));
  const m: EstadoMagnates = { lista, ref: refActual(p), tuPuesto: null, tuPuestoAnterior: null, mejorPuesto: null };
  p.magnates = m;
  ordenar(p);
  for (const x of lista) {
    x.puestoAnterior = x.puesto;
    x.historial.push(Math.round(fortuna(p, x)));
  }
  return m;
}

// ---------------- Fortunas ----------------

/** Lo que vale una tenencia, en millones de dólares. */
export function valorTenencia(p: EstadoPartida, t: TenenciaMagnate): number {
  if (t.tipo === 'privada') return t.valorUSD;
  const e = p.bolsa.empresas.find((x) => x.id === t.empresaId);
  if (!e || e.estado === 'quebrada') return 0;
  return (t.parte * capitalizacion(e)) / 100 / tc(p, e.pais) / 1e6;
}

/** Fortuna neta de un magnate (millones de dólares). */
export function fortuna(p: EstadoPartida, m: Magnate): number {
  return m.empresas.reduce((t, x) => t + valorTenencia(p, x), 0) + m.diversificadoUSD - m.deudaUSD;
}

/** Tu fortuna, en millones de dólares, para el ranking. */
export function tuFortuna(p: EstadoPartida, patrimonio: number): number {
  return aUSD(p, p.fundador.pais, patrimonio) / 1e6;
}

/** La empresa que más pesa en la fortuna de un magnate (para mostrar la fuente). */
export function fuentePrincipal(p: EstadoPartida, m: Magnate): { nombre: string; rubro: RubroId | null; parte: number | null; valor: number } | null {
  let mejor: { nombre: string; rubro: RubroId | null; parte: number | null; valor: number } | null = null;
  for (const t of m.empresas) {
    const v = valorTenencia(p, t);
    if (mejor && v <= mejor.valor) continue;
    if (t.tipo === 'privada') mejor = { nombre: t.nombre, rubro: t.rubro, parte: 1, valor: v };
    else {
      const e = p.bolsa.empresas.find((x) => x.id === t.empresaId);
      mejor = { nombre: e?.nombre ?? '—', rubro: e?.rubro ?? null, parte: t.parte, valor: v };
    }
  }
  return mejor;
}

function ordenar(p: EstadoPartida, tuya?: number): void {
  const m = p.magnates!;
  const activos = m.lista.filter((x) => x.estado === 'activo').map((x) => ({ x, f: fortuna(p, x) }));
  activos.sort((a, b) => b.f - a.f);
  let puesto = 1;
  let tuyo: number | null = null;
  for (const a of activos) {
    if (tuya !== undefined && tuyo === null && tuya > a.f) tuyo = puesto++;
    a.x.puesto = puesto <= TAMANO_RANKING ? puesto : null;
    puesto++;
  }
  if (tuya !== undefined && tuyo === null && puesto <= TAMANO_RANKING) tuyo = puesto;
  for (const x of m.lista) if (x.estado !== 'activo') x.puesto = null;
  if (tuya !== undefined) {
    m.tuPuestoAnterior = m.tuPuesto;
    m.tuPuesto = tuyo !== null && tuyo <= TAMANO_RANKING ? tuyo : null;
    if (m.tuPuesto !== null && (m.mejorPuesto === null || m.tuPuesto < m.mejorPuesto)) m.mejorPuesto = m.tuPuesto;
  }
}

export interface FilaRanking {
  puesto: number;
  anterior: number | null;
  magnate: Magnate | null;
  nombre: string;
  fortuna: number;
}

/** El ranking de hoy (con vos, si entrás). `tuya` en millones de dólares. */
export function ranking(p: EstadoPartida, tuya: number): { filas: FilaRanking[]; faltaParaEntrar: number | null; faltaParaSiguiente: number | null; tuPuesto: number | null } {
  const m = p.magnates;
  if (!m) return { filas: [], faltaParaEntrar: null, faltaParaSiguiente: null, tuPuesto: null };
  const todos = m.lista.filter((x) => x.estado === 'activo').map((x) => ({ magnate: x as Magnate | null, nombre: x.nombre, fortuna: fortuna(p, x), anterior: x.puestoAnterior }));
  todos.push({ magnate: null, nombre: p.fundador.nombre, fortuna: tuya, anterior: m.tuPuestoAnterior });
  todos.sort((a, b) => b.fortuna - a.fortuna);
  const filas = todos.slice(0, TAMANO_RANKING).map((x, i) => ({ ...x, puesto: i + 1 }));
  const tuIdx = todos.findIndex((x) => x.magnate === null);
  const tuPuesto = tuIdx < TAMANO_RANKING ? tuIdx + 1 : null;
  const ultimo = todos.filter((x) => x.magnate)[TAMANO_RANKING - 1];
  const faltaParaEntrar = tuPuesto === null && ultimo ? ultimo.fortuna - tuya : null;
  const faltaParaSiguiente = tuPuesto !== null && tuIdx > 0 ? todos[tuIdx - 1].fortuna - tuya : null;
  return { filas, faltaParaEntrar, faltaParaSiguiente, tuPuesto };
}

// ---------------- El mes de los magnates ----------------

function anotar(m: Magnate, semana: number, texto: string): void {
  m.vida.push({ semana, texto });
  if (m.vida.length > 20) m.vida.splice(0, m.vida.length - 20);
}

function nuevoNombre(p: EstadoPartida, az: EstadoAzar, pais: PaisId, apellido?: string): string {
  const n = NOMBRES_MAGNATES[pais];
  const usados = new Set(p.magnates!.lista.map((x) => x.nombre));
  for (let i = 0; i < 50; i++) {
    const nombre = `${elegir(az, n.nombres)} ${apellido ?? elegir(az, n.apellidos)}`;
    if (!usados.has(nombre)) return nombre;
  }
  return `${elegir(az, n.nombres)} ${apellido ?? elegir(az, n.apellidos)} (h)`;
}

const RUBROS_NUEVOS: RubroId[] = ['saas', 'app', 'pagos', 'compraventa', 'videojuegos', 'baterias', 'solar', 'medicamentos', 'delivery', 'cursosOnline'];

/** Probabilidad de morir en un año, según la edad (tabla de mortalidad aproximada de gente con mucha plata). */
function mortalidadAnual(edad: number): number {
  return Math.min(0.35, 0.0004 * Math.exp(0.088 * (edad - 30)));
}

/** Un mes de los magnates: sus fortunas se mueven con la bolsa, y hacen (y les pasan) cosas. */
export function mesMagnates(p: EstadoPartida, az: EstadoAzar, tuPatrimonio: () => number, finDeTrimestre: boolean): Suceso[] {
  if (!p.magnates) crearMagnates(p);
  const M = p.magnates!;
  const sucesos: Suceso[] = [];
  const ahora = refActual(p);
  const ratio = (id: string) => (ahora.indices[id] ?? 1000) / Math.max(1e-9, M.ref.indices[id] ?? ahora.indices[id] ?? 1000);
  // Lo que se movió el dólar en cada país (los índices de la Argentina están en pesos).
  const enDolares = (pais: PaisId) => M.ref.tc[pais] / ahora.tc[pais];
  const tasaUS = p.mundo.paises.US.tasaBase;
  const visibles = new Set(M.lista.filter((x) => x.puesto !== null && x.puesto <= 30).map((x) => x.id));
  const nuevos: Magnate[] = [];

  for (const m of M.lista) {
    if (m.estado !== 'activo') continue;
    const pers = m.personalidad;
    // Diversificado: sigue al índice de su país (en dólares).
    m.diversificadoUSD *= ratio(`pais-${m.pais}`) * enDolares(m.pais);
    // Privadas: siguen a su sector y a cómo las maneja (los visionarios crecen más, con más riesgo).
    for (const t of m.empresas) {
      if (t.tipo !== 'privada') continue;
      const alfa = pers === 'visionario' ? 0.03 : pers === 'conservador' ? -0.005 : pers === 'apostador' ? 0.01 : 0.01;
      const vol = pers === 'visionario' || pers === 'apostador' ? 0.08 : 0.05;
      // En la Argentina siguen a la bolsa local (en dólares); en EE. UU., a su sector.
      t.valorUSD *= (m.pais === 'AR' ? ratio('pais-AR') * enDolares('AR') : ratio(`sector-${t.sector}`)) * Math.exp(alfa / 12 + (vol / Math.sqrt(12)) * normal(az));
    }
    // Gastos (vida, lujos, filantropía) e intereses de la deuda.
    const total = fortuna(p, m);
    m.diversificadoUSD -= Math.max(0, total) * 0.012 / 12;
    m.deudaUSD *= 1 + (tasaUS + 0.02) / 12;
    if (m.diversificadoUSD < 0) {
      m.deudaUSD -= m.diversificadoUSD;
      m.diversificadoUSD = 0;
    }

    // Vender una parte de la empresa en la bolsa (para diversificar o pagar deudas): el precio lo siente.
    const pub = m.empresas.filter((t): t is Extract<TenenciaMagnate, { tipo: 'bolsa' }> => t.tipo === 'bolsa' && t.parte > 0.005);
    const probVenta = pers === 'conservador' ? 0.03 : pers === 'constructor' ? 0.005 : 0.012;
    if (pub.length > 0 && sucede(az, probVenta)) {
      const t = pub[0];
      const e = p.bolsa.empresas.find((x) => x.id === t.empresaId);
      if (e && e.estado === 'cotiza' && !e.empresaId) {
        const x = entre(az, 0.03, 0.1);
        const vendida = t.parte * x;
        const monto = valorTenencia(p, t) * x;
        t.parte -= vendida;
        m.diversificadoUSD += monto * 0.8; // impuestos a la ganancia y comisiones
        const caida = Math.min(0.06, (e.pais === 'US' ? 1.2 : 4) * vendida);
        e.precio *= 1 - caida;
        anotar(m, p.semana, `Vendió acciones de ${e.nombre} por US$ ${formatoNumero(monto, 0)} millones.`);
        if (visibles.has(m.id)) sucesos.push({ tipo: 'mercado', titulo: `${m.nombre} vende acciones de ${e.nombre}`, texto: `Vendió ${formatoPorcentaje(vendida, 1)} de la empresa (US$ ${formatoNumero(monto, 0)} millones). La acción cayó ${formatoPorcentaje(caida, 1)}.`, frena: false });
      }
    }
    // Comprar una empresa privada (tiburones y constructores de imperios).
    const probCompra = pers === 'tiburon' ? 0.02 : pers === 'constructor' ? 0.02 : pers === 'visionario' ? 0.006 : 0.003;
    if (m.diversificadoUSD > 100 && sucede(az, probCompra)) {
      const monto = m.diversificadoUSD * entre(az, 0.2, 0.45);
      const rubro = elegir(az, RUBROS_NUEVOS.concat(['supermercado', 'hotel', 'constructora', 'banco', 'petroleo', 'cargas'] as RubroId[]));
      const nombre = `${elegir(az, ['Grupo', 'Compañía', 'Industrias', 'Red'])} ${elegir(az, ['Atlántica', 'del Norte', 'Continental', 'Meridiana', 'Federal', 'Horizonte', 'Pionera', 'Central'])}`;
      m.diversificadoUSD -= monto;
      // Pagar de más es lo normal: lo que se paga de prima se pierde de entrada.
      m.empresas.push({ tipo: 'privada', id: `${m.id}-c${p.semana}`, nombre, rubro, sector: sectorDeRubro(rubro), valorUSD: monto * 0.9 });
      anotar(m, p.semana, `Compró ${nombre} por US$ ${formatoNumero(monto, 0)} millones.`);
      if (visibles.has(m.id)) sucesos.push({ tipo: 'mercado', titulo: `${m.nombre} compra ${nombre}`, texto: `Pagó US$ ${formatoNumero(monto, 0)} millones. Suma otra empresa a su grupo.`, frena: false });
    }
    // El apostador se endeuda cuando la bolsa sube (y le pide a los bancos más plata con sus acciones de garantía).
    if (pers === 'apostador') {
      const activos = m.empresas.reduce((t, x) => t + valorTenencia(p, x), 0) + m.diversificadoUSD;
      if (m.deudaUSD < activos * 0.15 && sucede(az, 0.05)) {
        const nueva = activos * 0.08;
        m.deudaUSD += nueva;
        m.diversificadoUSD += nueva;
      }
      // Si la deuda pasa la mitad de lo que tiene, los bancos ejecutan: vende todo lo que puede.
      if (m.deudaUSD > activos * 0.6) {
        const pago = Math.min(m.deudaUSD, m.diversificadoUSD + m.empresas.reduce((t, x) => t + valorTenencia(p, x) * 0.7, 0));
        m.deudaUSD -= pago;
        m.diversificadoUSD = 0;
        for (const t of m.empresas) if (t.tipo === 'bolsa') t.parte *= 0.3;
        m.empresas = m.empresas.filter((t) => t.tipo === 'bolsa');
        anotar(m, p.semana, 'Los bancos ejecutaron sus garantías: perdió casi todo.');
        if (fortuna(p, m) <= 0) {
          m.estado = 'quebrado';
          anotar(m, p.semana, 'Quebró.');
          sucesos.push({ tipo: 'mercado', titulo: `Quiebra: ${m.nombre}`, texto: `Se había endeudado para comprar más. Cuando sus acciones cayeron, los bancos ejecutaron las garantías y perdió todo.`, frena: false });
          continue;
        }
        if (visibles.has(m.id) || (m.puesto ?? 999) <= TAMANO_RANKING) sucesos.push({ tipo: 'mercado', titulo: `${m.nombre} pierde gran parte de su fortuna`, texto: 'Se había endeudado con sus acciones de garantía; cuando cayeron, los bancos vendieron.', frena: false });
      }
    }
    // Se muere (según la edad): lo hereda la familia, menos el impuesto a la herencia.
    const edad = edadMagnate(p, m);
    if (sucede(az, mortalidadAnual(edad) / 12)) {
      const impuesto = IMPUESTO_HERENCIA_MAGNATES[m.pais];
      const antes = fortuna(p, m);
      const apellido = m.nombre.split(' ').slice(1).join(' ');
      const heredero: Magnate = {
        ...m,
        id: `${m.id}-h${p.semana}`,
        nombre: nuevoNombre(p, az, m.pais, apellido),
        nacimiento: Math.round(anioActual(p) - limitar(edad - Math.round(entre(az, 25, 35)), 22, 70)),
        personalidad: elegir(az, ['visionario', 'tiburon', 'conservador', 'apostador', 'constructor'] as const),
        origen: 'heredero',
        historia: `Heredó la fortuna de ${m.nombre}, que murió en ${Math.floor(anioActual(p))} a los ${edad} años. ${m.historia}`,
        empresas: m.empresas.map((t) => (t.tipo === 'bolsa' ? { ...t, parte: t.parte * (1 - impuesto) } : { ...t, valorUSD: t.valorUSD * (1 - impuesto) })),
        diversificadoUSD: m.diversificadoUSD * (1 - impuesto),
        deudaUSD: m.deudaUSD * (1 - impuesto),
        historial: [...m.historial],
        vida: [{ semana: p.semana, texto: `Heredó la fortuna de ${m.nombre}${impuesto > 0 ? `; el impuesto a la herencia se llevó ${formatoPorcentaje(impuesto, 0)}` : ''}.` }],
        relacion: 50,
      };
      m.estado = 'murio';
      anotar(m, p.semana, `Murió a los ${edad} años.`);
      nuevos.push(heredero);
      if ((m.puesto ?? 999) <= TAMANO_RANKING) {
        sucesos.push({ tipo: 'mundo', titulo: `Murió ${m.nombre}`, texto: `Tenía ${edad} años y una fortuna de US$ ${formatoNumero(antes / 1000, 1)} mil millones. La hereda ${heredero.nombre}${impuesto > 0 ? `, después de pagar ${formatoPorcentaje(impuesto, 0)} de impuesto a la herencia` : ''}.`, frena: false });
      }
    }
  }

  // Fortunas nuevas: alguien que fundó una empresa que creció muy rápido (más en los años de euforia).
  const euforia = p.mundo.humorSoftware;
  if (sucede(az, Math.min(0.4, 0.15 * euforia))) {
    const pais: PaisId = sucede(az, 0.9) ? 'US' : 'AR';
    const rubro = elegir(az, RUBROS_NUEVOS);
    const valor = (pais === 'US' ? entre(az, 6000, 25000) : entre(az, 1500, 4000)) * p.mundo.paises.US.indicePrecios;
    const parte = entre(az, 0.25, 0.5);
    const nombre = nuevoNombre(p, az, pais);
    const apellido = nombre.split(' ').slice(-1)[0];
    const empresa = `${apellido} ${elegir(az, ['Labs', 'Systems', 'Technologies', 'Networks', 'Works'])}`;
    const n: Magnate = {
      id: `mag-n${p.semana}`,
      nombre,
      pais,
      nacimiento: Math.round(anioActual(p) - entre(az, 28, 45)),
      personalidad: elegir(az, ['visionario', 'visionario', 'apostador', 'constructor'] as const),
      origen: 'fundador',
      historia: `Fundó ${empresa} hace pocos años. En su última ronda la valuaron en US$ ${formatoNumero(valor / 1000, 1)} mil millones y su parte la volvió una de las fortunas nuevas.`,
      empresas: [{ tipo: 'privada', id: `mag-n${p.semana}-p0`, nombre: empresa, rubro, sector: sectorDeRubro(rubro), valorUSD: valor * parte }],
      diversificadoUSD: valor * parte * 0.05,
      deudaUSD: 0,
      estado: 'activo',
      puesto: null,
      puestoAnterior: null,
      historial: [],
      desde: p.semana,
      vida: [{ semana: p.semana, texto: `Entró al radar con su parte de ${empresa}.` }],
      relacion: 50,
    };
    nuevos.push(n);
    if (fortuna(p, n) > (M.lista.filter((x) => x.puesto === TAMANO_RANKING)[0] ? fortuna(p, M.lista.find((x) => x.puesto === TAMANO_RANKING)!) : 0)) {
      sucesos.push({ tipo: 'mercado', titulo: `Fortuna nueva: ${nombre}`, texto: n.historia, frena: false });
    }
  }
  M.lista.push(...nuevos);

  // Ranking del mes.
  for (const m of M.lista) m.puestoAnterior = m.puesto;
  const tuya = tuFortuna(p, tuPatrimonio());
  const antes = M.tuPuesto;
  const primero = M.lista.find((x) => x.puesto === 1)?.id;
  ordenar(p, tuya);
  const nuevoPrimero = M.lista.find((x) => x.puesto === 1);
  if (nuevoPrimero && primero && nuevoPrimero.id !== primero && M.tuPuesto !== 1) {
    sucesos.push({ tipo: 'mercado', titulo: `${nuevoPrimero.nombre} es la persona más rica del ranking`, texto: `Con US$ ${formatoNumero(fortuna(p, nuevoPrimero) / 1000, 1)} mil millones pasó al primer puesto.`, frena: false });
  }
  if (M.tuPuesto !== null && antes === null) {
    sucesos.push({ tipo: 'logro', titulo: `¡Entraste al ranking de los ${TAMANO_RANKING} más ricos!`, texto: `Con US$ ${formatoNumero(tuya, 0)} millones estás en el puesto ${M.tuPuesto}.`, frena: true });
  } else if (M.tuPuesto === null && antes !== null) {
    sucesos.push({ tipo: 'alerta', titulo: `Saliste del ranking de los ${TAMANO_RANKING}`, texto: `Tu fortuna (US$ ${formatoNumero(tuya, 0)} millones) quedó debajo del puesto ${TAMANO_RANKING}.`, frena: false });
  } else if (M.tuPuesto !== null && antes !== null && M.tuPuesto <= antes - 5) {
    sucesos.push({ tipo: 'logro', titulo: `Subiste al puesto ${M.tuPuesto} del ranking`, texto: `Estabas en el ${antes}.`, frena: false });
  }

  // Los que quedaron muy abajo salen del radar.
  const activos = M.lista.filter((x) => x.estado === 'activo');
  if (activos.length > MAXIMO_SEGUIDOS) {
    const sobran = activos.sort((a, b) => fortuna(p, a) - fortuna(p, b)).slice(0, activos.length - MAXIMO_SEGUIDOS);
    const fuera = new Set(sobran.map((x) => x.id));
    M.lista = M.lista.filter((x) => !fuera.has(x.id));
  }
  // Los que murieron o quebraron se olvidan después de unos años.
  M.lista = M.lista.filter((x) => x.estado === 'activo' || (x.vida[x.vida.length - 1]?.semana ?? p.semana) > p.semana - 52 * 3);

  if (finDeTrimestre) for (const m of M.lista) if (m.estado === 'activo') {
    m.historial.push(Math.round(fortuna(p, m)));
    if (m.historial.length > 160) {
      m.historial.splice(0, m.historial.length - 160);
      m.desde += 13;
    }
  }
  M.ref = ahora;
  return sucesos;
}
