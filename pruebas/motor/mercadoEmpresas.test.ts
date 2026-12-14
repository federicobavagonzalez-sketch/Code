// Fase 6, parte 1: el mercado de empresas privadas.

import { describe, expect, it } from 'vitest';
import { deserializar, serializar } from '../../src/guardado/formato';
import { buscarEmpresas, valorPrivada } from '../../src/motor/adquisiciones/mercado';
import { cambiarMoneda } from '../../src/motor/mundo/moneda';
import { avanzarSemana } from '../../src/motor/simulacion';
import type { EstadoPartida } from '../../src/motor/tipos';
import { partidaCon } from '../ayudas';

function semanas(p: EstadoPartida, n: number): EstadoPartida {
  for (let i = 0; i < n; i++) p = avanzarSemana(p).estado;
  return p;
}

describe('mercado de empresas', () => {
  it('arranca con empresas de los dos países, de todos los tamaños, con números sanos', () => {
    const p = partidaCon('saas', 'merc-1', 'AR');
    const xs = p.mercadoEmpresas!.privadas;
    expect(xs.filter((x) => x.pais === 'US').length).toBe(70);
    expect(xs.filter((x) => x.pais === 'AR').length).toBe(50);
    expect(new Set(xs.map((x) => x.nombre)).size).toBe(xs.length);
    for (const x of xs) {
      const v = valorPrivada(p, x);
      expect(Number.isFinite(v.valor) && v.valor >= 0).toBe(true);
      expect(Number.isInteger(x.ventas) && Number.isInteger(x.deuda) && Number.isInteger(x.caja)).toBe(true);
      expect(v.pasos.length).toBeGreaterThan(2);
      if (x.duenio.tipo === 'magnate') expect(x.duenio.magnateId).toBeTruthy();
    }
    const usd = buscarEmpresas(p, {}).map((x) => x.ventasUSD);
    expect(Math.min(...usd)).toBeLessThan(2e6);
    expect(Math.max(...usd)).toBeGreaterThan(50e6);
    // Algunas esconden problemas, y al principio no se conocen.
    expect(xs.some((x) => x.problemas.length > 0)).toBe(true);
    expect(xs.every((x) => x.problemas.every((y) => !y.conocido))).toBe(true);
  });

  it('es igual con la misma semilla', () => {
    const a = partidaCon('saas', 'merc-2', 'US');
    const b = partidaCon('saas', 'merc-2', 'US');
    expect(JSON.stringify(a.mercadoEmpresas)).toBe(JSON.stringify(b.mercadoEmpresas));
  });

  it('con los años nacen y cierran empresas, pero la cantidad se mantiene', () => {
    let p = partidaCon('saas', 'merc-3', 'US');
    p = semanas(p, 52 * 6);
    const activas = p.mercadoEmpresas!.privadas.filter((x) => x.estado === 'activa');
    expect(activas.length).toBeGreaterThan(90);
    expect(activas.length).toBeLessThan(160);
    expect(p.mercadoEmpresas!.privadas.some((x) => x.estado === 'cerrada' || x.anioFundacion >= p.anioInicio)).toBe(true);
    for (const x of activas) {
      expect(Number.isFinite(x.ventas) && x.ventas > 0).toBe(true);
      expect(x.caja).toBeGreaterThanOrEqual(0);
      expect(x.deuda).toBeGreaterThanOrEqual(0);
      expect(x.historial.length).toBeGreaterThan(0);
    }
  });

  it('el buscador filtra por país, rubro, tamaño, rentabilidad y precio', () => {
    const p = partidaCon('saas', 'merc-4', 'AR');
    const todas = buscarEmpresas(p, {});
    expect(buscarEmpresas(p, { pais: 'AR' }).every((x) => x.pais === 'AR')).toBe(true);
    const rubro = todas[0].rubro;
    expect(buscarEmpresas(p, { rubro }).every((x) => x.rubro === rubro)).toBe(true);
    expect(buscarEmpresas(p, { ventasMaxUSD: 5e6 }).every((x) => x.ventasUSD <= 5e6)).toBe(true);
    expect(buscarEmpresas(p, { rentables: true }).every((x) => x.margen > 0)).toBe(true);
    expect(buscarEmpresas(p, { precioMaxUSD: 1e6 }).every((x) => x.valorUSD <= 1e6)).toBe(true);
    const conBolsa = buscarEmpresas(p, {});
    expect(conBolsa.some((x) => x.tipo === 'publica')).toBe(true);
    for (let i = 1; i < todas.length; i++) expect(todas[i - 1].valorUSD).toBeGreaterThanOrEqual(todas[i].valorUSD);
  });

  it('si la Argentina le saca ceros a su moneda, las empresas argentinas valen lo mismo en dólares', () => {
    const p = partidaCon('saas', 'merc-5', 'AR');
    const antes = buscarEmpresas(p, { pais: 'AR' }).map((x) => x.valorUSD);
    const us = buscarEmpresas(p, { pais: 'US' }).map((x) => x.valorUSD);
    cambiarMoneda(p, 'AR', 1000);
    const despues = buscarEmpresas(p, { pais: 'AR' }).map((x) => x.valorUSD);
    despues.forEach((v, i) => expect(v).toBeCloseTo(antes[i], -3));
    expect(buscarEmpresas(p, { pais: 'US' }).map((x) => x.valorUSD)).toEqual(us);
  });

  it('guardar y cargar sigue igual', () => {
    let p = partidaCon('saas', 'merc-6', 'US');
    p = semanas(p, 20);
    const q = deserializar(serializar(p));
    expect(JSON.stringify(semanas(q, 30).mercadoEmpresas)).toBe(JSON.stringify(semanas(p, 30).mercadoEmpresas));
  });
});
