// Mecánicas propias de marketplaces y delivery: la liquidez sale de la oferta contra la que hace falta, la plata
// de los vendedores pasa por tu caja (y es un pasivo), los cupones traen gente pero cuestan, sin repartidores se
// pierden pedidos, y cada categoría o ciudad es un mercado aparte.

import { describe, expect, it } from 'vitest';
import { familiaDe } from '../../src/motor/familias';
import { liquidez, mercadoNodo, nodosAbiertos, ofertaNecesaria, sumaMeses } from '../../src/motor/familias/plataformas';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoPlataforma } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

describe('marketplaces y delivery', () => {
  for (const rubro of ['compraventa', 'delivery'] as const) {
    for (const pais of ['US', 'AR'] as const) {
      it(`${rubro} ${pais}: opera 40 semanas con el balance cerrando todas las semanas`, () => {
        const p = partidaCon(rubro, `plat-${rubro}-${pais}`, pais);
        const e = p.empresas[0];
        const o = e.operacion as EstadoPlataforma;
        for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
        for (let i = 0; i < 40; i++) {
          semanaEnEstado(p);
          expect(invariantes(p)).toEqual([]);
        }
        expect(e.estado).toBe('operando');
        expect(nodosAbiertos(o).length).toBe(1);
        expect(o.nodos.reduce((s, n) => s + n.oferta, 0)).toBeGreaterThan(0);
        expect(sumaMeses(o, 'gmv')).toBeGreaterThan(0);
        // Lo que se les debe a los vendedores es plata de clientes (pasivo) y coincide con lo pendiente.
        const pendiente = o.porPagar.reduce((s, x) => s + x.monto, 0);
        expect(-e.libro.saldos.fondosClientes).toBe(pendiente);
        expect(familiaDe(e).metricas(p, e).length).toBeGreaterThan(5);
      });
    }
  }

  it('más oferta da más liquidez, con rendimientos decrecientes', () => {
    const p = partidaCon('compraventa', 'plat-liq', 'US');
    const e = p.empresas[0];
    const n = (e.operacion as EstadoPlataforma).nodos[0];
    const K = ofertaNecesaria(e, n);
    n.oferta = K * 0.5;
    const a = liquidez(e, n);
    n.oferta = K;
    const b = liquidez(e, n);
    n.oferta = K * 3;
    const c = liquidez(e, n);
    expect(b).toBeCloseTo(0.5, 5);
    expect(a).toBeLessThan(b);
    expect(c - b).toBeLessThan(b - a + 0.25);
    expect(c).toBeLessThan(1);
  });

  it('delivery: una ciudad más grande tiene más comensales posibles', () => {
    const p = partidaCon('delivery', 'plat-ciudades', 'AR');
    const e = p.empresas[0];
    const o = e.operacion as EstadoPlataforma;
    const tam = o.nodos.map((n) => mercadoNodo(e, n).compradores);
    expect(Math.max(...tam)).toBeGreaterThan(Math.min(...tam) * 1.5);
  });

  it('delivery: sin repartidores se pierden pedidos y sube el tiempo de entrega', () => {
    const p = partidaCon('delivery', 'plat-rep', 'US');
    const e = p.empresas[0];
    const o = e.operacion as EstadoPlataforma;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    for (let i = 0; i < 20; i++) semanaEnEstado(p);
    // Pagar muy poco a los repartidores hace que se vayan.
    aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'pagoRepartidor', valor: Math.round(o.pagoRepartidor * 0.3) } });
    for (let i = 0; i < 12; i++) semanaEnEstado(p);
    const n = nodosAbiertos(o)[0];
    expect(n.perdidos).toBeGreaterThan(0);
    expect(n.tiempoEntrega).toBeGreaterThan(35);
  });

  it('los cupones traen compradores pero se pagan como marketing', () => {
    const correr = (cupon: number) => {
      const p = partidaCon('compraventa', 'plat-cupon', 'US');
      const e = p.empresas[0];
      for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
      aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'cupon', nodo: 'todos', valor: cupon } });
      for (let i = 0; i < 26; i++) semanaEnEstado(p);
      const o = e.operacion as EstadoPlataforma;
      return { compradores: o.nodos.reduce((s, n) => s + n.compradores, 0), cupones: sumaMeses(o, 'cupones') };
    };
    const sin = correr(0);
    const con = correr(0.2);
    expect(con.compradores).toBeGreaterThan(sin.compradores);
    expect(sin.cupones).toBe(0);
    expect(con.cupones).toBeGreaterThan(0);
  });

  it('abrir otra categoría cuesta y tarda', () => {
    const p = partidaCon('compraventa', 'plat-abrir', 'US');
    const e = p.empresas[0];
    const o = e.operacion as EstadoPlataforma;
    const cerrada = o.nodos.find((n) => n.estado === 'cerrado')!;
    const caja = e.libro.saldos.caja;
    const r = aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'abrir', nodo: cerrada.id } });
    expect(r.ok).toBe(true);
    expect(e.libro.saldos.caja).toBeLessThan(caja);
    expect(cerrada.estado).toBe('abriendo');
    for (let i = 0; i < 10; i++) semanaEnEstado(p);
    expect(cerrada.estado).toBe('abierto');
  });
});
