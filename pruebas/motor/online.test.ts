// Mecánicas propias de la marca online: el primer lote tarda y se paga por adelantado, la subasta de
// anuncios encarece cada visita extra, el lote mínimo y las devoluciones.

import { describe, expect, it } from 'vitest';
import { RUBRO_MARCA_ONLINE } from '../../src/datos/rubros/marca-online';
import { efectoCanal } from '../../src/motor/empresa/marketing';
import { costoUnidad } from '../../src/motor/familias/online';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoOnline } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

const D = RUBRO_MARCA_ONLINE;

describe('marca propia online', () => {
  it('el primer lote llega a las 8 semanas, se pagó con adelanto, vende y el balance cierra todas las semanas', () => {
    const p = partidaCon('marcaOnline', 'online-1', 'US', 'vendedor', 0.9);
    const e = p.empresas[0];
    const o = e.operacion as EstadoOnline;
    // Al fundar se encarga el primer lote: hay mercadería en camino pagada en parte.
    expect(o.pedidos.length).toBe(1);
    expect(o.pedidos[0].unidades).toBe(D.arranques[0].primerLote);
    expect(o.pedidos[0].adelanto).toBe(Math.round(o.pedidos[0].unidades * o.pedidos[0].costoUnitario * D.laboratorio.local.adelanto));
    expect(e.libro.saldos.inventario).toBe(o.pedidos[0].adelanto);
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    let llego = -1;
    for (let i = 0; i < 30; i++) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
      if (llego < 0 && o.productos[0].stock.unidades + o.productos[0].vendidas > 0) llego = i + 1;
    }
    expect(llego).toBe(D.laboratorio.local.semanas);
    expect(e.primeraVenta).not.toBeNull();
    expect(o.meses.slice(-3).every((m) => m.ventas > 0 && m.pedidos > 0)).toBe(true);
    // Margen bruto de una marca propia: el producto cuesta poco frente al precio.
    const m = o.meses[o.meses.length - 1];
    expect(1 - m.costo / m.ventas).toBeGreaterThan(0.6);
  });

  it('en la subasta, duplicar el presupuesto no duplica las visitas y la última visita sale más cara', () => {
    const p = partidaCon('marcaOnline', 'online-2', 'US', 'vendedor', 0.9);
    const e = p.empresas[0];
    const redes = D.canales.find((c) => c.id === 'redes')!;
    const pob = 400_000;
    e.marketing.gastoEfectivo.redes = 2_000_00;
    const chico = efectoCanal(p, e, redes, pob);
    e.marketing.gastoEfectivo.redes = 8_000_00;
    const grande = efectoCanal(p, e, redes, pob);
    expect(grande.contactos).toBeGreaterThan(chico.contactos);
    expect(grande.contactos).toBeLessThan(chico.contactos * 4);
    const ultima = (r: typeof chico) => r.costoContacto / Math.max(0.05, 1 - r.contactos / r.maximo);
    expect(ultima(grande)).toBeGreaterThan(ultima(chico) * 1.3);
  });

  it('el laboratorio exige un lote mínimo y cobra el adelanto al encargar', () => {
    const p = partidaCon('marcaOnline', 'online-3', 'AR', 'heredero', 0.9);
    const e = p.empresas[0];
    const o = e.operacion as EstadoOnline;
    const poco = aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'pedir', productoId: 'crema', unidades: 100 } });
    expect(poco.ok).toBe(false);
    const caja0 = e.libro.saldos.caja;
    const u = D.laboratorio.local.minimo;
    const r = aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'pedir', productoId: 'crema', unidades: u } });
    expect(r.ok, r.mensaje).toBe(true);
    expect(o.pedidos.length).toBe(2);
    const adelanto = o.pedidos[1].adelanto;
    expect(adelanto).toBe(Math.round(u * costoUnidad(p, e, 'crema', 'local') * D.laboratorio.local.adelanto));
    // Se pagó el adelanto más su IVA (el IVA queda como crédito).
    expect(caja0 - e.libro.saldos.caja).toBeGreaterThanOrEqual(adelanto);
    expect(invariantes(p)).toEqual([]);
    // Un producto que no está en el catálogo no se fabrica.
    expect(aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'pedir', productoId: 'kit', unidades: u } }).ok).toBe(false);
  });

  it('la política de devoluciones generosa hace comprar más gente y devolver más', () => {
    const correr = (politica: 'estricta' | 'generosa') => {
      const p = partidaCon('marcaOnline', 'online-4', 'US', 'vendedor', 0.9);
      const e = p.empresas[0];
      const o = e.operacion as EstadoOnline;
      for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
      aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'devoluciones', valor: politica } });
      let devueltas = 0;
      let vendidas = 0;
      let conv = 0;
      for (let i = 0; i < 26; i++) {
        semanaEnEstado(p);
        expect(invariantes(p)).toEqual([]);
        if (i >= 10) {
          devueltas += o.semana.unidadesDevueltas;
          vendidas += o.semana.unidades;
          conv += o.semana.conversion;
        }
      }
      return { tasa: devueltas / Math.max(1, vendidas), conv };
    };
    const estricta = correr('estricta');
    const generosa = correr('generosa');
    expect(generosa.tasa).toBeGreaterThan(estricta.tasa * 1.8);
    expect(generosa.conv).toBeGreaterThan(estricta.conv);
  });

  it('desarrollar un producto nuevo cuesta, tarda y después se vende', () => {
    const p = partidaCon('marcaOnline', 'online-5', 'US', 'heredero', 0.9);
    const e = p.empresas[0];
    const o = e.operacion as EstadoOnline;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    const caja0 = e.libro.saldos.caja;
    const r = aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'desarrollar', productoId: 'balsamo' } });
    expect(r.ok, r.mensaje).toBe(true);
    expect(e.libro.saldos.caja).toBeLessThan(caja0);
    const b = o.productos.find((x) => x.id === 'balsamo')!;
    expect(b.estado).toBe('desarrollo');
    for (let i = 0; i < 30; i++) semanaEnEstado(p);
    expect(b.estado).toBe('activo');
    // El encargado de stock le pidió su primer lote.
    expect(b.stock.unidades + o.pedidos.filter((x) => x.productoId === 'balsamo').reduce((s, x) => s + x.unidades, 0) + b.vendidas).toBeGreaterThan(0);
    expect(invariantes(p)).toEqual([]);
  });
});
