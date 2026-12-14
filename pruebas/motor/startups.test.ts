// Startups e inversión de riesgo: invertir como ángel, rondas, cierres, salidas, tu fondo, guardado y cambio de moneda.

import { describe, expect, it } from 'vitest';
import { deserializar, serializar } from '../../src/guardado/formato';
import { cambiarMoneda } from '../../src/motor/mundo/moneda';
import { cupoRonda, multiploFondo, partePorSalida, valorStartups } from '../../src/motor/patrimonio/startups';
import { aplicarAccion, avanzarSemana, controlFundador, nuevaPartida, type AccionPatrimonio } from '../../src/motor/simulacion';
import type { EstadoPartida, Startup } from '../../src/motor/tipos';
import { invariantes } from '../ayudas';

function partida(pais: 'AR' | 'US' = 'US', semilla = 'startups'): EstadoPartida {
  const p = nuevaPartida({ semilla, nombre: 'Sam Prueba', pais, trasfondo: 'heredero' });
  p.fundador.caja += pais === 'US' ? 200_000_000 : 200_000_000 * 1500;
  p.fundador.mes.cajaInicial = p.fundador.caja;
  return p;
}

function hacer(p: EstadoPartida, accion: AccionPatrimonio): EstadoPartida {
  const r = aplicarAccion(p, { tipo: 'patrimonio', accion });
  expect(r.resultado.ok, r.resultado.mensaje).toBe(true);
  return r.estado;
}

function avanzar(p: EstadoPartida, semanas: number, revisar = true): EstadoPartida {
  for (let i = 0; i < semanas; i++) {
    p = avanzarSemana(p).estado;
    if (revisar) {
      expect(invariantes(p)).toEqual([]);
      expect(controlFundador(p)).toBe(0);
    }
  }
  return p;
}

function rondaParaVos(p: EstadoPartida): Startup {
  const s = p.startups!.lista.find((x) => x.estado === 'activa' && x.ronda && x.ronda.paraVos && cupoRonda(p, x, false).maximoUSD >= 25_000);
  if (!s) {
    // Para el test: abrimos la invitación de la primera ronda abierta.
    const t = p.startups!.lista.find((x) => x.estado === 'activa' && x.ronda)!;
    t.ronda!.paraVos = true;
    return t;
  }
  return s;
}

describe('startups', () => {
  it('al empezar hay startups, algunas con rondas abiertas', () => {
    const p = partida();
    const st = p.startups!;
    expect(st.lista.length).toBeGreaterThan(30);
    expect(st.lista.some((s) => s.ronda)).toBe(true);
    expect(st.reputacion).toBeGreaterThan(0);
  });

  it('invertir como ángel: paga de tu bolsillo, te da acciones y al cerrar la ronda vale lo que pusiste', () => {
    let p = partida('US', 'st-angel');
    const s = rondaParaVos(p);
    const caja0 = p.fundador.caja;
    p = hacer(p, { tipo: 'invertirStartup', startupId: s.id, montoUSD: 25_000 });
    expect(p.fundador.caja).toBe(caja0 - 2_500_000);
    expect(controlFundador(p)).toBe(0);
    const t = p.startups!.tuyas[0];
    expect(t.acciones).toBeGreaterThan(0);
    // Más que el cupo, no.
    expect(aplicarAccion(p, { tipo: 'patrimonio', accion: { tipo: 'invertirStartup', startupId: s.id, montoUSD: 1e12 } }).resultado.ok).toBe(false);
    p = avanzar(p, 12);
    const s2 = p.startups!.lista.find((x) => x.id === s.id)!;
    expect(s2.ronda?.desde ?? -1).not.toBe(s.ronda!.desde);
    if (s2.estado === 'activa') expect(valorStartups(p)).toBeCloseTo(2_500_000, -4);
  });

  it('una salida reparte por acciones; si no alcanza, por lo que puso cada uno', () => {
    const s = { invertidoUSD: 10_000_000, acciones: 1_000_000 } as Startup;
    expect(partePorSalida(s, 100_000_000, 10_000, 100_000)).toBeCloseTo(1_000_000);
    expect(partePorSalida(s, 5_000_000, 10_000, 1_000_000)).toBeCloseTo(500_000);
  });

  it('en 6 años algunas cierran y otras se venden; tu bolsillo cuadra siempre', () => {
    let p = partida('US', 'st-largo');
    p.fundador.caja += 2_000_000_000;
    p.fundador.mes.cajaInicial += 2_000_000_000;
    for (let w = 0; w < 52 * 6; w++) {
      for (const s of p.startups!.lista) {
        if (s.ronda?.paraVos && s.ronda.tuyoUSD === 0 && !p.startups!.tuyas.some((t) => t.startupId === s.id) && cupoRonda(p, s, false).maximoUSD >= 25_000) {
          p = hacer(p, { tipo: 'invertirStartup', startupId: s.id, montoUSD: 25_000 });
        }
      }
      p = avanzar(p, 1, w % 13 === 0);
    }
    expect(invariantes(p)).toEqual([]);
    expect(controlFundador(p)).toBe(0);
    const res = p.startups!.resultados;
    expect(res.some((r) => r.como === 'cerro')).toBe(true);
    expect(res.length + p.startups!.tuyas.length).toBeGreaterThan(20);
  });

  it('tu fondo: se levanta, invierte solo, te paga comisiones y no crea plata', () => {
    let p = partida('US', 'st-fondo');
    p.startups!.reputacion = 50;
    for (let k = 0; k < 3; k++) p.startups!.resultados.push({ startupId: 'x', nombre: 'x', semana: 0, costoUSD: 1, cobradoUSD: 1, como: 'vendida' });
    // Pedir más de lo que podés poner, no.
    const pobre = structuredClone(p);
    pobre.fundador.caja = 0;
    pobre.fundador.mes.cajaInicial = 0;
    expect(aplicarAccion(pobre, { tipo: 'patrimonio', accion: { tipo: 'levantarFondo', metaUSD: 50_000_000 } }).resultado.ok).toBe(false);
    p = hacer(p, { tipo: 'levantarFondo', metaUSD: 40_000_000 });
    expect(p.startups!.fondos[0].estado).toBe('levantando');
    p = avanzar(p, 60);
    const f = p.startups!.fondos[0];
    expect(['invirtiendo', 'fracasado']).toContain(f.estado);
    if (f.estado === 'invirtiendo') {
      p = avanzar(p, 52);
      const g = p.startups!.fondos[0];
      expect(g.invertidoUSD).toBeGreaterThan(0);
      expect(g.comisionesUSD).toBeGreaterThan(0);
      expect(g.invertidoUSD).toBeLessThan(g.tamanoUSD * 0.7);
      expect(Number.isFinite(multiploFondo(p, g))).toBe(true);
    }
  });

  it('guardar y cargar da lo mismo; el cambio de moneda ajusta lo que te costaron', () => {
    let p = partida('AR', 'st-guardar');
    const s = rondaParaVos(p);
    p = hacer(p, { tipo: 'invertirStartup', startupId: s.id, montoUSD: 10_000 });
    p = avanzar(p, 20);
    const q = deserializar(serializar(p));
    expect(q.startups).toEqual(p.startups);
    expect(avanzar(q, 8, false).startups).toEqual(avanzar(p, 8, false).startups);
    const costo = p.startups!.tuyas[0]?.costo;
    if (costo) {
      cambiarMoneda(p, 'AR', 1000);
      expect(p.startups!.tuyas[0].costo).toBe(Math.round(costo / 1000));
      expect(controlFundador(p)).toBe(0);
    }
  });
});
