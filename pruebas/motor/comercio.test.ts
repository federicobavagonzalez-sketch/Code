// Mecánicas propias del comercio físico: supermercado (góndola, plazo con proveedores) y tienda de ropa
// (temporadas, colección encargada con seña, pagos en cuotas, presupuesto de compra).

import { describe, expect, it } from 'vitest';
import { descuadre } from '../../src/motor/contabilidad/libro';
import { economiaSuper, plazoMaximo, recargoPlazo } from '../../src/motor/familias/comercio-super';
import { inicioTemporada, LARGO_TEMPORADA, limitePedido, planSugerido, presupuestoCompra, temporadaEn } from '../../src/motor/familias/comercio-ropa';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoRopa, EstadoSuper } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

describe('supermercado', () => {
  it('abre, vende con un margen de súper y el balance cierra todas las semanas', () => {
    const p = partidaCon('supermercado', 'super-1', 'US', 'heredero', 0.8);
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    const e = p.empresas[0];
    const o = e.operacion as EstadoSuper;
    for (let i = 0; i < 40; i++) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
    }
    expect(o.locales[0].estado).toBe('abierto');
    expect(o.locales[0].stock).toBeGreaterThan(0);
    const econ = economiaSuper(p, e, o);
    expect(econ.margen).toBeGreaterThan(0.22);
    expect(econ.margen).toBeLessThan(0.36);
    expect(o.meses.slice(-3).every((m) => m.ventas > 0)).toBe(true);
  });

  it('subir los precios de góndola sube el margen pero espanta clientes', () => {
    const p = partidaCon('supermercado', 'super-2', 'US', 'heredero', 0.8);
    const e = p.empresas[0];
    const o = e.operacion as EstadoSuper;
    const base = economiaSuper(p, e, o);
    const r = aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'precio', categoria: 'bebidas', indice: 1.3 } });
    expect(r.ok, r.mensaje).toBe(true);
    const cara = economiaSuper(p, e, o);
    expect(cara.margen).toBeGreaterThan(base.margen);
    expect(cara.imagen).toBeGreaterThan(base.imagen);
  });

  it('el plazo con proveedores se gana pagando bien y cuesta según las tasas del país', () => {
    const us = partidaCon('supermercado', 'super-3', 'US', 'heredero', 0.8);
    const ar = partidaCon('supermercado', 'super-3', 'AR', 'heredero', 0.9);
    const eu = us.empresas[0];
    expect(plazoMaximo(eu, 0)).toBe(30);
    expect(aplicarEnEstado(us, { tipo: 'familia', empresaId: eu.id, accion: { tipo: 'plazo', dias: 60 } }).ok).toBe(false);
    expect(recargoPlazo(us, eu, 30)).toBe(0);
    expect(recargoPlazo(us, eu, 60)).toBeGreaterThan(recargoPlazo(us, eu, 45));
    // En Argentina la plata cuesta más: el proveedor cobra más por esperar.
    expect(recargoPlazo(ar, ar.empresas[0], 60)).toBeGreaterThan(recargoPlazo(us, eu, 60) * 2);
  });
});

describe('tienda de ropa', () => {
  it('la colección encargada llega cuando empieza su temporada, se paga en tres partes y el balance cierra', () => {
    const p = partidaCon('ropa', 'ropa-1', 'US', 'heredero', 0.8);
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    const e = p.empresas[0];
    const o = e.operacion as EstadoRopa;
    let pedida: number | null = null;
    let llegada: number | null = null;
    let nLlegada = -1;
    for (let i = 0; i < 80 && e.estado === 'operando'; i++) {
      const n = o.temporada.n;
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
      const propio = o.pedidos.find((x) => x.origen === 'taller' && x.temporada === o.temporada.n + 1);
      if (propio && pedida === null) {
        pedida = p.semana;
        // Se encarga (en la semana que acaba de pasar) antes del límite del taller y llega justo al empezar la temporada.
        expect(p.semana - 1).toBeLessThanOrEqual(limitePedido(o, 'taller'));
        expect(propio.semanaLlegada).toBe(inicioTemporada(o.temporada.n + 1));
      }
      if (pedida !== null && o.temporada.n === n + 1 && llegada === null) {
        llegada = p.semana;
        nLlegada = o.temporada.n;
        expect(o.temporada.deMayorista).toBe(false);
        expect(o.stock.moda.unidades).toBeGreaterThan(0);
        expect(o.pedidos.some((x) => x.origen === 'taller' && x.temporada === o.temporada.n)).toBe(false);
      }
    }
    expect(pedida).not.toBeNull();
    expect(llegada).not.toBeNull();
    expect(temporadaEn(llegada! - 1)).toBe(nLlegada);
    // Los pagos de la colección quedan como deuda con el taller (30, 60 y 90 días).
    expect(e.libro.saldos.cuentasPorPagar).toBeLessThan(0);
    expect(descuadre(e.libro)).toBe(0);
  });

  it('sin plata para la seña el taller no acepta el pedido', () => {
    const p = partidaCon('ropa', 'ropa-2', 'US', 'heredero', 0.8);
    const e = p.empresas[0];
    const o = e.operacion as EstadoRopa;
    // Ya empezó la temporada y todavía hay tiempo de encargar la que viene.
    for (let i = 0; i < 14; i++) semanaEnEstado(p);
    expect(p.semana).toBeLessThan(limitePedido(o, 'taller'));
    expect(aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'plan', basicos: 5_000, moda: 5_000 } }).ok).toBe(true);
    e.libro.saldos.caja = Math.min(e.libro.saldos.caja, 100_000);
    const r = aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'pedirAhora' } });
    expect(r.ok).toBe(false);
    expect(r.mensaje).toMatch(/seña/);
    expect(o.pedidos.filter((x) => x.origen === 'taller').length).toBe(0);
  });

  it('el encargado de compras no compromete más de lo que la caja puede pagar (salvo un mínimo para no quedarse sin mercadería)', () => {
    const p = partidaCon('ropa', 'ropa-3', 'AR', 'heredero', 0.7);
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    const e = p.empresas[0];
    const o = e.operacion as EstadoRopa;
    for (let i = 0; i < 20; i++) semanaEnEstado(p);
    const sinRecorte = planSugerido(p, e, o);
    const presupuesto = presupuestoCompra(p, e, o);
    expect(presupuesto).toBeGreaterThanOrEqual(0);
    // Con la caja vacía, recorta (pero no por debajo de algo más de la mitad).
    const caja = e.libro.saldos.caja;
    e.libro.saldos.caja = 0;
    const recortado = planSugerido(p, e, o);
    e.libro.saldos.caja = caja;
    expect(recortado.recortado).toBe(true);
    expect(recortado.moda + recortado.basicos).toBeLessThanOrEqual(sinRecorte.moda + sinRecorte.basicos);
    expect(recortado.moda).toBeGreaterThanOrEqual(Math.floor(sinRecorte.moda * 0.5));
    expect(LARGO_TEMPORADA).toBe(26);
  });
});
