// Bots, Fase 5: qué hace cada estrategia con su plata personal (inversiones, lujos, startups, fondo propio) y con
// su holding (dejar la empresa a un gerente para fundar otra). Deciden una vez por mes.

import { BONOS, INMUEBLES } from '../../src/datos/inversiones';
import { LUJOS } from '../../src/datos/lujos';
import { aUSD, empresasActivas } from '../../src/motor/contexto';
import { candidatosGerente, empresasHolding, parteAcciones } from '../../src/motor/empresa/holding';
import { costoDeVidaPleno } from '../../src/motor/fundador';
import { costoCompraInmueble, patrimonioNeto } from '../../src/motor/patrimonio/inversiones';
import { costoCompraLujo } from '../../src/motor/patrimonio/lujos';
import { cupoRonda, disponibleFondo, estadoStartups, requisitosFondo, tamanoMaximoFondo } from '../../src/motor/patrimonio/startups';
import { aplicarEnEstado, type Accion } from '../../src/motor/simulacion';
import type { EstadoPartida } from '../../src/motor/tipos';
import { ultimos, type Bot } from './estrategias';
import { comprarEmpresas } from './adquisiciones';

function hacer(p: EstadoPartida, bot: Bot, a: Accion): boolean {
  const r = aplicarEnEstado(p, a);
  if (!r.ok) bot.rechazos.push(`${a.tipo}/${'accion' in a ? String((a.accion as { tipo: string }).tipo) : ''}: ${r.mensaje}`);
  else if (a.tipo === 'patrimonio' || a.tipo === 'holding') {
    const k = `${a.tipo}/${a.accion.tipo}`;
    (bot.usos ??= {})[k] = (bot.usos[k] ?? 0) + 1;
  }
  return r.ok;
}

/** Meses de costo de vida que cada estrategia quiere tener a mano antes de invertir. */
const RESERVA: Record<string, number> = { sensato: 8, ahorrador: 12, agresivo: 4, inversores: 6, azar: 6, tramposo: 8 };

export function patrimonioMensual(p: EstadoPartida, bot: Bot): void {
  const pf = bot.perfil;
  const f = p.fundador;
  if (pf.tramposo) trampasPatrimonio(p, bot);
  holding(p, bot);
  if (f.deuda > 0) return;
  // Si hay una empresa propia que pierde plata, la plata queda a mano para ponerla ahí.
  const e = empresasActivas(p)[0];
  if (e && bot.meses < 24) return;
  const reserva = costoDeVidaPleno(p) * (RESERVA[pf.nombre] ?? 6);
  const sobra = f.caja - reserva;
  if (sobra <= 0) return;
  const usd = (x: number) => aUSD(p, f.pais, x);
  const local = (dolares: number) => Math.round(dolares * 100 * p.mundo.paises[f.pais].tipoDeCambio);
  const az = () => bot.az.sig();

  // Startups (ángel y fondo): los que buscan inversores y los agresivos; el azaroso, a veces.
  if (pf.inversores || pf.nombre === 'agresivo' || (pf.azar && az() < 0.3)) {
    const st = estadoStartups(p);
    let presupuesto = usd(sobra) * (pf.inversores ? 0.35 : 0.2);
    for (const s of st.lista) {
      if (!s.ronda?.paraVos || st.tuyas.some((t) => t.startupId === s.id) || presupuesto <= 0) continue;
      const c = cupoRonda(p, s, false);
      if (c.maximoUSD < c.minimoUSD || c.minimoUSD > presupuesto) continue;
      // El que busca inversores elige las que crecen más; el resto, cualquiera.
      if (pf.inversores && s.crecimiento < 1) continue;
      const monto = Math.min(presupuesto, Math.max(c.minimoUSD, c.maximoUSD * 0.5));
      if (hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'invertirStartup', startupId: s.id, montoUSD: Math.round(monto) } })) presupuesto -= monto;
    }
    if (pf.inversores && !st.fondos.some((x) => x.estado === 'levantando' || x.estado === 'invirtiendo') && requisitosFondo(p).ok) {
      const meta = Math.round(tamanoMaximoFondo(p) * 0.7);
      if (meta > 0) hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'levantarFondo', metaUSD: meta } });
    }
    for (const x of st.fondos) if (x.estado === 'invirtiendo' && !x.automatico && disponibleFondo(p, x) > 0) hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'fondoAutomatico', fondoId: x.id, automatico: true } });
  }

  // Comprar empresas (Fase 6): con mucha plata de sobra.
  if (f.caja - reserva > 0) comprarEmpresas(p, bot, f.caja - reserva);

  const libre = f.caja - reserva;
  if (libre <= 0) return;
  // Lujos: el agresivo se compra lo que puede pagar con un cuarto de lo que le sobra; el sensato, solo una casa
  // cuando ya es rico; el azaroso, cualquier cosa.
  const lujoQuePaga = (fraccion: number, filtro: (id: string) => boolean) =>
    LUJOS.filter((d) => filtro(d.id) && !(f.lujos ?? []).some((x) => x.lujoId === d.id) && costoCompraLujo(p, d).total < libre * fraccion).sort((a, b) => b.precioUSD - a.precioUSD)[0];
  const lujo =
    pf.nombre === 'agresivo' ? lujoQuePaga(0.25, () => true)
    : (pf.nombre === 'sensato' || pf.nombre === 'tramposo') && usd(patrimonioNeto(p)) > 5e6 ? lujoQuePaga(0.15, (id) => id.startsWith('casa'))
    : pf.azar && az() < 0.05 ? lujoQuePaga(0.5, () => true)
    : undefined;
  if (lujo) hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'comprarLujo', lujoId: lujo.id } });

  const resto = f.caja - reserva;
  if (resto < local(5000)) return;
  // Inversiones simples.
  const bonos = BONOS.filter((b) => b.pais === f.pais);
  const inmueble = INMUEBLES.filter((d) => d.pais === f.pais && costoCompraInmueble(p, d).total < resto * 0.6).sort((a, b) => b.precioUSD - a.precioUSD)[0];
  switch (pf.nombre) {
    case 'ahorrador':
      hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'plazoFijo', monto: Math.round(resto * 0.7), semanas: 52, renovar: true } });
      hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'oro', monto: Math.round(resto * 0.2) } });
      break;
    case 'sensato':
    case 'tramposo':
      if (inmueble && (f.inversiones ?? []).filter((x) => x.tipo === 'inmueble').length < 3) hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'inmueble', inmuebleId: inmueble.id } });
      else {
        hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'bono', bonoId: bonos[0].id, monto: Math.round(resto * 0.4) } });
        hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'plazoFijo', monto: Math.round(resto * 0.3), semanas: 26, renovar: true } });
      }
      break;
    case 'agresivo':
    case 'inversores':
      hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'bono', bonoId: bonos[bonos.length - 1].id, monto: Math.round(resto * 0.5) } });
      break;
    case 'azar': {
      const r = az();
      if (r < 0.25) hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'plazoFijo', monto: Math.round(resto * az()), semanas: [4, 13, 26, 52][Math.floor(az() * 4)], renovar: az() < 0.5 } });
      else if (r < 0.5) hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'bono', bonoId: bonos[Math.floor(az() * bonos.length)].id, monto: Math.round(resto * az()) } });
      else if (r < 0.65) hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'oro', monto: Math.round(resto * az()) } });
      else if (r < 0.75 && inmueble) hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'inmueble', inmuebleId: inmueble.id } });
      // y a veces vende algo
      const inv = f.inversiones ?? [];
      if (inv.length && az() < 0.1) hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'vender', id: inv[Math.floor(az() * inv.length)].id, parte: az() < 0.5 ? 1 : 0.5 } });
      if ((f.lujos ?? []).length && az() < 0.05) hacer(p, bot, { tipo: 'patrimonio', accion: { tipo: 'venderLujo', id: f.lujos![0].id } });
      break;
    }
  }
}

/**
 * Holding: el sensato y el agresivo, con una empresa de 8 años o más que gana plata, la dejan a un gerente (el
 * más hábil que puedan pagar) y fundan otra. Si un gerente es flojo, lo cambian; si la empresa se queda sin caja,
 * ponen plata. El azaroso decide al azar.
 */
function holding(p: EstadoPartida, bot: Bot): void {
  const pf = bot.perfil;
  const e = empresasActivas(p)[0];
  // (el tramposo juega igual que el sensato, para comparar si las trampas le dan ventaja)
  const delega = pf.nombre === 'sensato' || pf.nombre === 'tramposo' || pf.nombre === 'agresivo' || pf.nombre === 'precioAlto' || (pf.azar && bot.az.sig() < 0.02);
  if (e && delega && bot.meses >= (pf.azar ? 36 : 96) && bot.meses % 12 === 0 && !e.financiamiento.cotizacion && parteAcciones(e) > 0.5) {
    const u = ultimos(e, 12);
    if (u.meses === 12 && u.ebitda > 0) {
      const c = candidatosGerente(p, e);
      const i = pf.azar ? Math.floor(bot.az.sig() * 3) : c.reduce((m, g, k) => (g.habilidad > c[m].habilidad ? k : m), 0);
      const rumbo = pf.nombre === 'agresivo' ? { objetivo: 'crecer', presupuesto: 'grande', riesgo: 'alto', reparto: 0.2 } as const
        : { objetivo: 'equilibrio', presupuesto: 'normal', riesgo: 'medio', reparto: 0.5 } as const;
      if (hacer(p, bot, { tipo: 'holding', empresaId: e.id, accion: { tipo: 'delegar', candidato: i, ...rumbo } })) bot.meses = 0;
    }
  }
  for (const x of empresasHolding(p)) {
    const g = x.gerencia!;
    if (!x.externa) continue;
    if (g.gerente.habilidad < 40 && p.semana - g.gerente.desde > 52 && pf.nombre !== 'azar') {
      const c = candidatosGerente(p, x);
      const mejor = c.reduce((m, y, k) => (y.habilidad > c[m].habilidad ? k : m), 0);
      if (c[mejor].habilidad > g.gerente.habilidad + 15) hacer(p, bot, { tipo: 'holding', empresaId: x.id, accion: { tipo: 'cambiarGerente', candidato: mejor } });
    }
    // Caja chica (menos de una semana de ventas): pone plata de su bolsillo, si le sobra.
    const f = p.fundador;
    const tc = p.mundo.paises[f.pais].tipoDeCambio / p.mundo.paises[x.pais].tipoDeCambio;
    if (x.externa.caja < x.externa.ventasAnuales * 0.02 && f.caja > costoDeVidaPleno(p) * 12 && pf.nombre !== 'ahorrador') {
      const monto = Math.min(f.caja * 0.3, Math.max(costoDeVidaPleno(p) * 3, x.externa.ventasAnuales * 0.03 * tc));
      hacer(p, bot, { tipo: 'holding', empresaId: x.id, accion: { tipo: 'aportar', monto: Math.round(monto) } });
    }
  }
}

/** Trampas con la plata personal y el holding: todas tienen que rechazarse. */
function trampasPatrimonio(p: EstadoPartida, bot: Bot): void {
  const f = p.fundador;
  const st = estadoStartups(p);
  const ajena = st.lista.find((s) => s.ronda && !s.ronda.paraVos);
  const e = empresasActivas(p)[0];
  const priv = p.mercadoEmpresas?.privadas.find((x) => x.estado === 'activa');
  const raros: Accion[] = [
    { tipo: 'patrimonio', accion: { tipo: 'plazoFijo', monto: -1e9, semanas: 26, renovar: false } },
    { tipo: 'patrimonio', accion: { tipo: 'plazoFijo', monto: f.caja * 10 + 1e9, semanas: 26, renovar: false } },
    { tipo: 'patrimonio', accion: { tipo: 'plazoFijo', monto: 1000_00, semanas: -4, renovar: false } },
    { tipo: 'patrimonio', accion: { tipo: 'bono', bonoId: 'inventado', monto: 1000_00 } },
    { tipo: 'patrimonio', accion: { tipo: 'oro', monto: NaN } },
    { tipo: 'patrimonio', accion: { tipo: 'inmueble', inmuebleId: 'castillo' } },
    { tipo: 'patrimonio', accion: { tipo: 'vender', id: 'no-existe' } },
    { tipo: 'patrimonio', accion: { tipo: 'vender', id: (f.inversiones ?? [])[0]?.id ?? 'x', parte: 5 } },
    { tipo: 'patrimonio', accion: { tipo: 'tomarPrestamo', monto: 1e15 } },
    { tipo: 'patrimonio', accion: { tipo: 'devolverPrestamo', monto: -5 } },
    { tipo: 'patrimonio', accion: { tipo: 'comprarLujo', lujoId: 'superyate' } },
    { tipo: 'patrimonio', accion: { tipo: 'venderLujo', id: 'no-existe' } },
    { tipo: 'patrimonio', accion: { tipo: 'invertirStartup', startupId: ajena?.id ?? 'x', montoUSD: 50_000 } },
    { tipo: 'patrimonio', accion: { tipo: 'invertirStartup', startupId: 'x', montoUSD: -1 } },
    { tipo: 'patrimonio', accion: { tipo: 'invertirFondo', startupId: ajena?.id ?? 'x', montoUSD: 1e9 } },
    { tipo: 'patrimonio', accion: { tipo: 'venderStartup', startupId: 'no-existe' } },
    { tipo: 'patrimonio', accion: { tipo: 'levantarFondo', metaUSD: 1e12 } },
    { tipo: 'patrimonio', accion: { tipo: 'fondoAutomatico', fondoId: 'no-existe', automatico: true } },
    { tipo: 'holding', empresaId: 'no-existe', accion: { tipo: 'vender' } },
    { tipo: 'comprarEmpresa', accion: { tipo: 'ofertar', empresaId: 'no-existe', precio: 1e8, deuda: 0, earnout: 0 } },
    { tipo: 'comprarEmpresa', accion: { tipo: 'ofertar', empresaId: priv?.id ?? 'x', precio: -1e8, deuda: 0, earnout: 0 } },
    { tipo: 'comprarEmpresa', accion: { tipo: 'ofertar', empresaId: priv?.id ?? 'x', precio: 1e6, deuda: 2e6, earnout: 0 } },
    { tipo: 'comprarEmpresa', accion: { tipo: 'ofertar', empresaId: priv?.id ?? 'x', precio: 1e6, deuda: 0, earnout: 0, socio: 0.9 } },
    { tipo: 'comprarEmpresa', accion: { tipo: 'ofertar', empresaId: priv?.id ?? 'x', precio: 1e6, deuda: 0, earnout: 0, acciones: 5e5, accionesDe: 'no-existe' } },
    { tipo: 'comprarEmpresa', accion: { tipo: 'ofertar', empresaId: priv?.id ?? 'x', precio: NaN, deuda: 0, earnout: 0 } },
    { tipo: 'comprarEmpresa', accion: { tipo: 'aceptarContraoferta', empresaId: 'no-existe' } },
    { tipo: 'comprarEmpresa', accion: { tipo: 'opa', empresaId: 'no-existe', prima: 0.3, deuda: 0 } },
    { tipo: 'comprarEmpresa', accion: { tipo: 'fusionar', empresaId: e?.id ?? 'x', conId: e?.id ?? 'x' } },
    { tipo: 'holding', empresaId: e?.id ?? 'x', accion: { tipo: 'rumbo', objetivo: 'crecer', presupuesto: 'grande', riesgo: 'alto', reparto: 0.5 } },
    { tipo: 'holding', empresaId: e?.id ?? 'x', accion: { tipo: 'delegar', candidato: 7, objetivo: 'crecer', presupuesto: 'normal', riesgo: 'medio', reparto: 0.5 } },
    { tipo: 'holding', empresaId: e?.id ?? 'x', accion: { tipo: 'delegar', candidato: 0, objetivo: 'crecer', presupuesto: 'infinito' as never, riesgo: 'medio', reparto: 0.5 } },
    { tipo: 'holding', empresaId: e?.id ?? 'x', accion: { tipo: 'delegar', candidato: 0, objetivo: 'crecer', presupuesto: 'normal', riesgo: 'medio', reparto: 3 } },
  ];
  // (el superyate solo es trampa si no lo puede pagar)
  const yate = LUJOS.find((d) => d.id === 'superyate')!;
  for (const x of empresasHolding(p)) {
    raros.push({ tipo: 'holding', empresaId: x.id, accion: { tipo: 'aportar', monto: f.caja * 3 + 1e9 } });
    raros.push({ tipo: 'holding', empresaId: x.id, accion: { tipo: 'aportar', monto: -1e6 } });
    raros.push({ tipo: 'holding', empresaId: x.id, accion: { tipo: 'cambiarGerente', candidato: -1 } });
  }
  for (const a of raros) {
    if (a.tipo === 'patrimonio' && a.accion.tipo === 'comprarLujo' && costoCompraLujo(p, yate).total <= f.caja) continue;
    bot.trampasProbadas = (bot.trampasProbadas ?? 0) + 1;
    const r = aplicarEnEstado(p, a);
    if (r.ok) (bot.trampasAceptadas ??= []).push(`${a.tipo}/${'accion' in a ? String((a.accion as { tipo: string }).tipo) : ''}: ${r.mensaje}`);
  }
}
