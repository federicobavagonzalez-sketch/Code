// Mecánicas propias de la desarrolladora y la constructora: comprar un terreno (o por canje), los permisos, vender
// en pozo (cobro sin venta hasta entregar), la entrega que reconoce la venta y saca el costo de la mercadería, el
// fideicomiso que se devuelve con lo cobrado; las licitaciones, los certificados con retención y anticipo, la caución.

import { describe, expect, it } from 'vitest';
import { familiaDe } from '../../src/motor/familias';
import { datosInmo, maxOfertas, puedeOfertar, sumaMeses } from '../../src/motor/familias/inmobiliaria';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoInmobiliaria } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

const fam = (p: ReturnType<typeof partidaCon>, accion: Record<string, unknown>) => aplicarEnEstado(p, { tipo: 'familia', empresaId: p.empresas[0].id, accion });

describe('desarrolladora', () => {
  for (const pais of ['AR', 'US'] as const) {
    it(`${pais}: compra un terreno, saca permisos, vende en pozo y construye con el balance cerrando`, () => {
      const p = partidaCon('desarrolladora', `inmo-des-${pais}`, pais, 'constructor');
      const e = p.empresas[0];
      const o = e.operacion as EstadoInmobiliaria;
      for (const a of decisionesIniciales(p)) expect(aplicarEnEstado(p, a).ok).toBe(true);
      expect(o.proyectos.length).toBe(1);
      const pr = o.proyectos[0];
      expect(pr.estado).toBe('permisos');
      // La plata del terreno y los planos está en la mercadería (es costo del edificio, no gasto del mes).
      expect(e.libro.saldos.inventario).toBe(pr.costoTotal);
      const estados = new Set<string>();
      for (let i = 0; i < 60; i++) {
        semanaEnEstado(p);
        expect(invariantes(p)).toEqual([]);
        estados.add(pr.estado);
      }
      expect(estados.has('obra')).toBe(true);
      expect(pr.vendidasPozo).toBeGreaterThan(0);
      expect(pr.cobrado).toBeGreaterThan(0);
      // Lo cobrado en pozo todavía no es venta: es lo que se les debe a los compradores (hasta entregar).
      expect(-e.libro.saldos.ingresosDiferidos).toBeGreaterThan(0);
      expect(familiaDe(e).metricas(p, e).length).toBeGreaterThan(5);
    });
  }

  it('al entregar se reconoce la venta en pozo y sale su costo de la mercadería', () => {
    const p = partidaCon('desarrolladora', 'inmo-entrega', 'US', 'constructor');
    const e = p.empresas[0];
    const o = e.operacion as EstadoInmobiliaria;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    const pr = o.proyectos[0];
    // (se acortan los plazos para llegar rápido a la entrega)
    pr.semanasPermisos = 1;
    pr.semanasObra = 20;
    pr.precioRelativo = 0.75;
    expect(fam(p, { tipo: 'fideicomiso', proyectoId: pr.id, fraccion: datosInmo(e).fideicomiso.maximoPrimero }).ok).toBe(true);
    for (let i = 0; i < 80 && pr.estado !== 'terminado'; i++) {
      semanaEnEstado(p);
      if (process.env.VER) console.log(i, pr.estado, pr.avance.toFixed(2), pr.semanasFrenada, pr.vendidas, e.libro.saldos.caja);
      expect(invariantes(p)).toEqual([]);
    }
    expect(pr.estado).toBe('terminado');
    expect(o.entregados).toBe(1);
    expect(pr.vendidas).toBeGreaterThan(0);
    expect(pr.cuotasPendientes + pr.saldoEntrega).toBe(0);
    expect(o.mesActual.ventas + sumaMeses(o, 'ventas', 36)).toBeGreaterThan(0);
    // Lo que queda en mercadería es el costo de las unidades que no se vendieron.
    const quedan = o.proyectos.reduce((s, x) => s + x.costoTotal, 0);
    expect(e.libro.saldos.inventario).toBe(quedan);
  });

  it('el canje no paga el terreno pero deja unidades para el dueño', () => {
    const p = partidaCon('desarrolladora', 'inmo-canje', 'AR', 'constructor');
    const e = p.empresas[0];
    const o = e.operacion as EstadoInmobiliaria;
    const t = o.terrenos.find((x) => x.aceptaCanje)!;
    expect(t).toBeDefined();
    const caja = e.libro.saldos.caja;
    expect(fam(p, { tipo: 'comprarTerreno', terrenoId: t.id, canje: true }).ok).toBe(true);
    const pr = o.proyectos[0];
    expect(pr.canje).toBe(true);
    expect(pr.unidadesCanje).toBeGreaterThan(0);
    expect(caja - e.libro.saldos.caja).toBeLessThan(pr.costoTerreno + pr.costoTotal);
    expect(pr.costoTerreno).toBeLessThan(Math.round(t.precioUSD * 100 * p.mundo.paises.AR.tipoDeCambio * 0.2));
  });

  it('el fideicomiso pone plata para la obra y queda como deuda del proyecto', () => {
    const p = partidaCon('desarrolladora', 'inmo-fide', 'AR', 'constructor');
    const e = p.empresas[0];
    const o = e.operacion as EstadoInmobiliaria;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    const pr = o.proyectos[0];
    const D = datosInmo(e);
    expect(fam(p, { tipo: 'fideicomiso', proyectoId: pr.id, fraccion: D.fideicomiso.maximo + 0.1 }).ok).toBe(false);
    const caja = e.libro.saldos.caja;
    expect(fam(p, { tipo: 'fideicomiso', proyectoId: pr.id, fraccion: D.fideicomiso.maximoPrimero }).ok).toBe(true);
    expect(pr.fideicomiso).toBeGreaterThan(0);
    expect(e.libro.saldos.caja).toBeGreaterThan(caja);
    expect(fam(p, { tipo: 'fideicomiso', proyectoId: pr.id, fraccion: 0.1 }).ok).toBe(false);
    // El préstamo de obra pide antecedentes.
    expect(fam(p, { tipo: 'prestamoObra', proyectoId: pr.id, fraccion: 0.3 }).ok).toBe(false);
    for (let i = 0; i < 20; i++) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
    }
    // Lo que se les debe a los inversores crece con la tasa.
    expect(pr.fideicomisoDeuda).toBeGreaterThan(pr.fideicomiso);
  });
});

describe('constructora', () => {
  for (const pais of ['AR', 'US'] as const) {
    it(`${pais}: oferta, gana obras, certifica y cobra con el balance cerrando`, () => {
      const p = partidaCon('constructora', `inmo-con-${pais}`, pais, 'constructor');
      const e = p.empresas[0];
      const o = e.operacion as EstadoInmobiliaria;
      for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
      for (let i = 0; i < 60; i++) {
        // Oferta con margen bajo en todo lo que puede (para ganar algo).
        for (const l of o.licitaciones) {
          if (l.oferta != null || puedeOfertar(p, e, l)) continue;
          if (o.licitaciones.filter((x) => x.oferta != null).length >= maxOfertas(p, e)) break;
          fam(p, { tipo: 'ofertar', licitacionId: l.id, margen: 0.05 });
        }
        semanaEnEstado(p);
        expect(invariantes(p)).toEqual([]);
      }
      expect(sumaMeses(o, 'ganadas', 24)).toBeGreaterThan(0);
      expect(sumaMeses(o, 'certificados', 24)).toBeGreaterThan(0);
      const obras = o.obras;
      expect(obras.length).toBeGreaterThan(0);
      for (const ob of obras) {
        // Retención: una parte fija de lo facturado; el anticipo se descuenta a medida que se certifica.
        expect(Math.abs(ob.retenido - ob.facturado * datosInmo(e).constructora!.retencion)).toBeLessThan(100 + ob.facturado * 1e-6);
        expect(ob.anticipoPendiente).toBeGreaterThanOrEqual(0);
        expect(ob.anticipoPendiente).toBeLessThanOrEqual(ob.anticipo);
        if (ob.terminada) expect(ob.anticipoPendiente).toBe(0);
      }
      expect(familiaDe(e).metricas(p, e).length).toBeGreaterThan(5);
    });
  }

  it('no se puede ofertar sin antecedentes, fuera de rango ni a obra pública si no te presentás', () => {
    const p = partidaCon('constructora', 'inmo-reglas', 'AR', 'constructor');
    const e = p.empresas[0];
    const o = e.operacion as EstadoInmobiliaria;
    const l = o.licitaciones.find((x) => puedeOfertar(p, e, x) == null)!;
    expect(l).toBeDefined();
    expect(fam(p, { tipo: 'ofertar', licitacionId: l.id, margen: 0.9 }).ok).toBe(false);
    expect(fam(p, { tipo: 'ofertar', licitacionId: l.id, margen: 0.1 }).ok).toBe(true);
    expect(l.oferta).toBe(Math.round(l.costoEstimado * 1.1));
    expect(fam(p, { tipo: 'retirarOferta', licitacionId: l.id }).ok).toBe(true);
    expect(l.oferta).toBeNull();
    o.m2Construidos = 0;
    o.obraPublica = false;
    for (const x of o.licitaciones) {
      const r = puedeOfertar(p, e, x);
      if (r) expect(fam(p, { tipo: 'ofertar', licitacionId: x.id, margen: 0.1 }).ok).toBe(false);
    }
  });
});
