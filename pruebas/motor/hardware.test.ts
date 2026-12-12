// Mecánicas propias de computadoras y electrónica: el diseño y la certificación antes de vender, el mínimo de
// cada fábrica, los componentes que bajan de precio (y el stock que pierde valor), la preventa como deuda con
// los clientes hasta entregar, y el modelo nuevo que le come las ventas al anterior.

import { describe, expect, it } from 'vitest';
import { familiaDe } from '../../src/motor/familias';
import { canibalizado, costoUnidad, datosFabrica, enVenta, interesPreventa, sumaMeses } from '../../src/motor/familias/hardware';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoHardware } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

describe('computadoras y electrónica', () => {
  for (const rubro of ['computadoras', 'electronica'] as const) {
    for (const pais of ['US', 'AR'] as const) {
      it(`${rubro} ${pais}: diseña, certifica, fabrica y vende con el balance cerrando todas las semanas`, () => {
        const p = partidaCon(rubro, `hw-${rubro}-${pais}`, pais);
        const e = p.empresas[0];
        const o = e.operacion as EstadoHardware;
        for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
        const estados = new Set<string>();
        for (let i = 0; i < 70; i++) {
          semanaEnEstado(p);
          expect(invariantes(p)).toEqual([]);
          for (const m of o.modelos) estados.add(m.estado);
        }
        expect(e.estado).toBe('operando');
        expect(estados.has('certificacion')).toBe(true);
        expect(enVenta(o).length).toBeGreaterThan(0);
        expect(sumaMeses(o, 'unidades')).toBeGreaterThan(0);
        expect(sumaMeses(o, 'ventas')).toBeGreaterThan(0);
        // El stock está valuado a lo que costó (o menos, si perdió valor) y, con los adelantos de lo encargado que
        // todavía no llegó, coincide con la cuenta de mercadería.
        const adelantos = o.ordenes.reduce((s, x) => s + x.adelanto, 0);
        expect(o.modelos.reduce((s, m) => s + m.stock.valor, 0) + adelantos).toBe(e.libro.saldos.inventario);
        expect(familiaDe(e).metricas(p, e).length).toBeGreaterThan(5);
      });
    }
  }

  it('los componentes bajan: el mismo modelo sale más barato un año después', () => {
    const p = partidaCon('computadoras', 'hw-baja', 'US');
    const e = p.empresas[0];
    const o = e.operacion as EstadoHardware;
    const m = o.modelos[0];
    const antes = costoUnidad(p, e, m);
    for (let i = 0; i < 52; i++) semanaEnEstado(p);
    expect(o.indiceComponentes).toBeLessThan(0.85);
    expect(costoUnidad(p, e, m)).toBeLessThan(antes * 0.88);
  });

  it('el stock que vale más de lo que se puede cobrar se desvaloriza al cierre del mes', () => {
    const p = partidaCon('computadoras', 'hw-desv', 'AR');
    const e = p.empresas[0];
    const o = e.operacion as EstadoHardware;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    for (let i = 0; i < 60 && enVenta(o).length === 0; i++) semanaEnEstado(p);
    for (let i = 0; i < 4; i++) semanaEnEstado(p);
    const m = enVenta(o)[0];
    expect(m).toBeDefined();
    // Se infla lo que costó el stock (como si se hubiera comprado carísimo): la diferencia tiene que ir a pérdida.
    m.stock.unidades += 3000;
    const extra = 3000 * m.precio * 2;
    m.stock.valor += extra;
    e.libro.saldos.inventario += extra;
    e.libro.saldos.capital -= extra;
    const antes = sumaMeses(o, 'desvalorizacion', 100);
    for (let i = 0; i < 6; i++) semanaEnEstado(p);
    expect(sumaMeses(o, 'desvalorizacion', 100)).toBeGreaterThan(antes);
    expect(m.stock.valor).toBeLessThan(Math.max(1, m.stock.unidades) * m.precio * 1.3);
    expect(invariantes(p)).toEqual([]);
  });

  it('la preventa es una deuda con los clientes hasta que se entrega', () => {
    const p = partidaCon('electronica', 'hw-preventa', 'US');
    const e = p.empresas[0];
    const o = e.operacion as EstadoHardware;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    for (let i = 0; i < 25; i++) semanaEnEstado(p);
    const m = o.modelos[0];
    expect(m.estado).not.toBe('venta');
    expect(m.preventa).toBeGreaterThan(0);
    expect(-e.libro.saldos.ingresosDiferidos).toBe(m.preventaValor);
    // Lo cobrado por adelantado no es venta todavía.
    expect(sumaMeses(o, 'ventas')).toBe(0);
    for (let i = 0; i < 60 && m.estado !== 'venta'; i++) semanaEnEstado(p);
    expect(m.estado).toBe('venta');
    expect(m.preventa).toBe(0);
    expect(e.libro.saldos.ingresosDiferidos).toBe(0);
  });

  it('cuanto más lejos está la entrega, menos gente paga por adelantado', () => {
    const p = partidaCon('electronica', 'hw-espera', 'US');
    const e = p.empresas[0];
    expect(interesPreventa(e, 10)).toBeGreaterThan(interesPreventa(e, 40));
    expect(interesPreventa(e, 40)).toBeGreaterThan(interesPreventa(e, null));
  });

  it('cada fábrica tiene su mínimo y un modelo no se fabrica antes de terminar el diseño', () => {
    const p = partidaCon('electronica', 'hw-min', 'US');
    const e = p.empresas[0];
    const o = e.operacion as EstadoHardware;
    const m = o.modelos[0];
    const enc = (u: number) => aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'encargar', modeloId: m.id, unidades: u } });
    expect(enc(5000).ok).toBe(false);
    m.estado = 'listo';
    expect(enc(datosFabrica(e, m.fabrica).minimo - 1).ok).toBe(false);
    expect(enc(datosFabrica(e, m.fabrica).minimo).ok).toBe(true);
    expect(o.ordenes.length).toBe(1);
    expect(invariantes(p)).toEqual([]);
  });

  it('el modelo nuevo de la línea le come las ventas al anterior', () => {
    const p = partidaCon('computadoras', 'hw-canib', 'AR');
    const e = p.empresas[0];
    const o = e.operacion as EstadoHardware;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    for (let i = 0; i < 60 && enVenta(o).length === 0; i++) semanaEnEstado(p);
    const viejo = enVenta(o)[0];
    expect(canibalizado(o, viejo)).toBe(false);
    expect(aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'disenar', lineaId: viejo.lineaId, nivel: viejo.nivel } }).ok).toBe(true);
    for (let i = 0; i < 40 && !o.modelos.some((m) => m.generacion === 2 && m.estado === 'venta'); i++) semanaEnEstado(p);
    expect(o.modelos.some((m) => m.generacion === 2 && m.estado === 'venta')).toBe(true);
    expect(canibalizado(o, viejo)).toBe(true);
    expect(invariantes(p)).toEqual([]);
  });
});
