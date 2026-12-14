// Bots, Fase 6: comprar empresas privadas (con revisión o sin ella, con deuda o con socio) y contestar las ofertas que
// les hacen por las suyas (vender, pedir más, rechazar, pelear una oferta hostil). Cada estrategia a su manera.

import { admiteSocio, deudaMaximaCompra, negociacion, plataTuyaCompra, revision, type PropuestaCompra } from '../../src/motor/adquisiciones/compra';
import { valorPrivada } from '../../src/motor/adquisiciones/mercado';
import { ofertasRecibidas, PREFIJO_OFERTA, valorDeTuEmpresa } from '../../src/motor/adquisiciones/venta';
import { aUSD } from '../../src/motor/contexto';
import { costoDeVidaPleno } from '../../src/motor/fundador';
import { aplicarEnEstado, type Accion } from '../../src/motor/simulacion';
import type { EmpresaPrivada, EstadoPartida } from '../../src/motor/tipos';
import type { Bot } from './estrategias';

function hacer(p: EstadoPartida, bot: Bot, a: Accion): boolean {
  const r = aplicarEnEstado(p, a);
  const k = `${a.tipo}/${'accion' in a ? String((a.accion as { tipo: string }).tipo) : 'opcion' in a ? '' : ''}`;
  if (!r.ok) bot.rechazos.push(`${k}: ${r.mensaje}`);
  else (bot.usos ??= {})[k] = (bot.usos[k] ?? 0) + 1;
  return r.ok;
}

// ---------------- Contestar ofertas por sus empresas ----------------

/** Cada semana, antes de la respuesta por defecto: qué hace cada estrategia con las ofertas por sus empresas. */
export function atenderOfertasPorVos(p: EstadoPartida, bot: Bot): void {
  const pf = bot.perfil;
  if (pf.azar) return; // el azaroso elige al azar con el resto de los eventos
  for (const ev of [...p.pendientes]) {
    if (!ev.defId.startsWith(PREFIJO_OFERTA)) continue;
    const o = ofertasRecibidas(p).find((x) => x.id === ev.datos.ofertaId);
    const e = p.empresas.find((x) => x.id === ev.empresaId);
    if (!o || !e) continue;
    const vale = Math.max(1, valorDeTuEmpresa(p, e));
    const ratio = o.precio / vale;
    const puede = (id: string) => ev.opciones.some((x) => x.id === id);
    let opcion = 'rechazar';
    if (o.tipo === 'hostil') opcion = pf.nombre === 'ahorrador' ? 'vender' : pf.nombre === 'inversores' ? 'caballero' : 'pelear';
    else if (o.tipo === 'parcial') opcion = pf.nombre === 'ahorrador' || (pf.nombre === 'inversores' && ratio >= 1.05) ? 'aceptar' : puede('pedirMas') && pf.nombre === 'sensato' ? 'pedirMas' : 'rechazar';
    else {
      // Toda la empresa (o el equipo): cada uno tiene su precio.
      const minimo = { ahorrador: 1.1, inversores: 1.2, sensato: 1.25, tramposo: 1.25, agresivo: 1.4 }[pf.nombre] ?? 1.3;
      opcion = ratio >= minimo ? 'aceptar' : puede('pedirMas') && ratio >= minimo * 0.8 ? 'pedirMas' : 'rechazar';
    }
    if (!puede(opcion)) continue;
    const r = aplicarEnEstado(p, { tipo: 'responderEvento', eventoId: ev.id, opcionId: opcion });
    if (r.ok) (bot.usos ??= {})[`oferta/${o.tipo}/${opcion}`] = (bot.usos[`oferta/${o.tipo}/${opcion}`] ?? 0) + 1;
  }
}

// ---------------- Comprar empresas ----------------

/** Cuántas empresas compra como mucho cada estrategia. */
const MAXIMO: Record<string, number> = { sensato: 2, tramposo: 2, agresivo: 4, inversores: 3, azar: 2, ahorrador: 0 };

/** Una vez por mes, con la plata que sobra: busca una empresa, la revisa (o no) y oferta, subiendo de a poco. */
export function comprarEmpresas(p: EstadoPartida, bot: Bot, libre: number): void {
  const pf = bot.perfil;
  const m = p.mercadoEmpresas;
  if (!m || (MAXIMO[pf.nombre] ?? 0) <= 0) return;
  if (pf.azar && bot.az.sig() > 0.3) return;
  const compradas = m.privadas.filter((x) => x.estado === 'comprada').length;
  if (compradas >= (MAXIMO[pf.nombre] ?? 0)) return;
  // Solo con mucha plata de sobra (comprar una empresa no es para cualquier ahorro).
  if (aUSD(p, p.fundador.pais, libre) < 500_000 || libre < costoDeVidaPleno(p) * 24) return;
  const az = () => bot.az.sig();
  let c = bot.compraEmpresa;
  let x = c ? m.privadas.find((y) => y.id === c!.id && y.estado === 'activa') : undefined;
  if (!x) {
    const candidatas = m.privadas
      .filter((y) => y.estado === 'activa' && y.pais === p.fundador.pais && y.margen > 0.08 && y.deuda < y.ventas * y.margen * 2.5 && !negociacion(p, y.id)?.bloqueadaHasta)
      .filter((y) => plataTuyaCompra(p, y, propuesta(p, bot, y, 1.3)).total < libre * 0.6)
      .sort((a, b) => b.margen + b.crecimiento - (a.margen + a.crecimiento));
    x = pf.azar ? candidatas[Math.floor(az() * candidatas.length)] : candidatas[0];
    if (!x) return;
    c = bot.compraEmpresa = { id: x.id, intentos: 0 };
  }
  // El sensato (y el tramposo) la revisa antes; si aparecen dos problemas o más, la deja.
  if (pf.nombre === 'sensato' || pf.nombre === 'tramposo' || pf.nombre === 'inversores') {
    const rev = revision(p, x.id);
    if (!rev) {
      hacer(p, bot, { tipo: 'comprarEmpresa', accion: { tipo: 'revisar', empresaId: x.id } });
      return;
    }
    if (rev.hasta > p.semana - 4) return;
    if (x.problemas.filter((y) => y.conocido).length >= 2) {
      bot.compraEmpresa = undefined;
      return;
    }
  }
  const n = negociacion(p, x.id);
  const u = n?.ofertas.at(-1);
  const vale = Math.max(1, valorPrivada(p, x).valor);
  const tope = pf.nombre === 'agresivo' ? 1.6 : 1.45;
  if (u?.respuesta === 'contraoferta' && u.contraoferta && u.contraoferta <= vale * tope && p.semana - u.semana <= 8) {
    if (hacer(p, bot, { tipo: 'comprarEmpresa', accion: { tipo: 'aceptarContraoferta', empresaId: x.id } })) bot.compraEmpresa = undefined;
    return;
  }
  if (n?.bloqueadaHasta && n.bloqueadaHasta > p.semana) {
    bot.compraEmpresa = undefined;
    return;
  }
  const factor = (pf.nombre === 'agresivo' ? 1.25 : 1.12) + 0.08 * c!.intentos;
  if (factor > tope) {
    bot.compraEmpresa = undefined;
    return;
  }
  c!.intentos++;
  const o = propuesta(p, bot, x, factor);
  if (plataTuyaCompra(p, x, o).total > libre) return;
  hacer(p, bot, { tipo: 'comprarEmpresa', accion: { tipo: 'ofertar', empresaId: x.id, precio: o.precio, deuda: o.deuda, earnout: o.earnout, socio: o.socio } });
  if (x.estado === 'comprada') bot.compraEmpresa = undefined;
}

/** La oferta de cada estrategia: el agresivo se endeuda al máximo; el que busca inversores trae un socio. */
function propuesta(p: EstadoPartida, bot: Bot, x: EmpresaPrivada, factor: number): PropuestaCompra {
  const precio = Math.round(Math.max(1, valorPrivada(p, x).valor) * factor);
  const pf = bot.perfil;
  const deuda = pf.nombre === 'agresivo' ? Math.min(deudaMaximaCompra(p, x), Math.round(precio * 0.6)) : pf.nombre === 'azar' ? Math.round(Math.min(deudaMaximaCompra(p, x), precio) * 0.3) : 0;
  const o: PropuestaCompra = { precio, deuda, earnout: pf.nombre === 'sensato' ? Math.round(precio * 0.1) : 0 };
  if (pf.nombre === 'inversores' && admiteSocio(p, x, o)) o.socio = 0.4;
  return o;
}
