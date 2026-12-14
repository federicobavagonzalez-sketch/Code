// Fase 6, parte 3: compra hostil, comprar un competidor y fusionar empresas del holding.

import { describe, expect, it } from 'vitest';
import { pedidoDuenio } from '../../src/motor/adquisiciones/compra';
import { costoOPA, defensaDe, primaNecesaria } from '../../src/motor/adquisiciones/hostil';
import { precioCompetidor } from '../../src/motor/adquisiciones/integracion';
import { nuevaPrivada } from '../../src/motor/adquisiciones/mercado';
import { competidoresActivos } from '../../src/motor/mercado/demanda';
import { aplicarEnEstado, avanzarSemana, controlFundador } from '../../src/motor/simulacion';
import { empresasActivas } from '../../src/motor/contexto';
import { totalActivo, totalPasivo, totalPatrimonio } from '../../src/motor/contabilidad/libro';
import type { EstadoPartida } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

function rica(semilla: string, rubro = 'saas' as const): EstadoPartida {
  const p = partidaCon(rubro, semilla, 'US');
  p.fundador.caja += 5e14;
  p.fundador.mes.cajaInicial += 5e14;
  return p;
}
const compra = (p: EstadoPartida, accion: object) => aplicarEnEstado(p, { tipo: 'comprarEmpresa', accion } as never);

describe('compra hostil (oferta pública)', () => {
  it('con prima alta casi siempre sale, y la empresa deja de cotizar y entra al holding', () => {
    let ganadas = 0;
    let caballeros = 0;
    for (let i = 0; i < 12; i++) {
      const p = rica(`opa-${i}`);
      const e = p.bolsa.empresas.find((x) => x.estado === 'cotiza' && !x.empresaId && defensaDe(p, x) === 'ninguna' && x.margen > 0)!;
      const nec = primaNecesaria(p, e).prima;
      const r = compra(p, { tipo: 'opa', empresaId: e.id, prima: nec + 0.2, deuda: 0 });
      expect(r.ok).toBe(true);
      expect(controlFundador(p)).toBe(0);
      if (e.estado === 'retirada' && p.empresas.some((x) => x.nombre === e.nombre && x.estado === 'sinVos')) ganadas++;
      else caballeros++;
    }
    expect(ganadas).toBeGreaterThanOrEqual(10);
    expect(caballeros).toBe(12 - ganadas);
  });

  it('con prima baja casi siempre fracasa, se pierden los honorarios y hay que esperar un año', () => {
    const p = rica('opa-baja');
    const e = p.bolsa.empresas.find((x) => x.estado === 'cotiza' && !x.empresaId && defensaDe(p, x) !== 'dobleVoto')!;
    const antes = p.fundador.caja;
    const c = costoOPA(p, e, 0.02, 0);
    expect(compra(p, { tipo: 'opa', empresaId: e.id, prima: 0.02, deuda: 0 }).ok).toBe(true);
    expect(e.estado).toBe('cotiza');
    expect(antes - p.fundador.caja).toBe(c.honorarios);
    expect(compra(p, { tipo: 'opa', empresaId: e.id, prima: 1, deuda: 0 }).ok).toBe(false);
  });

  it('no se puede comprar una con fundador que controla los votos, ni con montos inválidos', () => {
    const p = rica('opa-trampa');
    const e = p.bolsa.empresas.find((x) => x.estado === 'cotiza' && !x.empresaId)!;
    e.descuento = 0.1;
    expect(compra(p, { tipo: 'opa', empresaId: e.id, prima: 0.5, deuda: 0 }).ok).toBe(false);
    e.descuento = undefined;
    for (const [prima, deuda] of [[-0.1, 0], [NaN, 0], [5, 0], [0.5, -1], [0.5, 1e20]]) expect(compra(p, { tipo: 'opa', empresaId: e.id, prima, deuda }).ok).toBe(false);
  });
});

describe('comprar un competidor', () => {
  it('lo paga la empresa, el competidor cierra y el balance sigue cerrando', () => {
    let p = partidaCon('climatizacion', 'comp-1', 'AR');
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    for (let s = 0; s < 30; s++) p = avanzarSemana(p).estado;
    const e = empresasActivas(p)[0];
    const m = e.mercados[0];
    const c = competidoresActivos(m)[0];
    const pc = precioCompetidor(p, e, m, c)!;
    expect(pc.precio).toBeGreaterThan(0);
    e.libro.saldos.caja += pc.precio * 2; // (sin pasar por el libro no cierra: lo hacemos con un aporte)
    e.libro.saldos.capital -= pc.precio * 2;
    const caja = e.libro.saldos.caja;
    const r = compra(p, { tipo: 'competidor', empresaId: e.id, mercadoId: m.id, competidorId: c.id });
    expect(r.ok).toBe(true);
    expect(c.estado).toBe('cerrado');
    expect(caja - e.libro.saldos.caja).toBe(pc.precio);
    expect(e.libro.saldos.llave).toBe(pc.precio);
    expect(totalActivo(e.libro)).toBe(totalPasivo(e.libro) + totalPatrimonio(e.libro));
    // Hay que esperar para comprar otro.
    const otro = competidoresActivos(m)[0];
    if (otro) expect(compra(p, { tipo: 'competidor', empresaId: e.id, mercadoId: m.id, competidorId: otro.id }).ok).toBe(false);
    for (let s = 0; s < 20; s++) {
      p = avanzarSemana(p).estado;
      expect(invariantes(p)).toEqual([]);
    }
  });
});

describe('fusionar empresas del holding', () => {
  it('suma las dos, la otra se cierra, y no se puede con otro sector', () => {
    let p = rica('fusion-1');
    const az = p.azar.adquisiciones;
    const ids: string[] = [];
    let otroSector: string | null = null;
    while (ids.length < 2 || !otroSector) {
      const x = nuevaPrivada(p, az, 'US');
      if (x.margen <= 0) continue;
      const tec = ['saas', 'licencias', 'app', 'compraventa', 'delivery', 'computadoras', 'electronica'].includes(x.rubro);
      if ((tec && ids.length >= 2) || (!tec && otroSector)) continue;
      p.mercadoEmpresas!.privadas.push(x);
      compra(p, { tipo: 'ofertar', empresaId: x.id, precio: Math.round(pedidoDuenio(p, x).pide * 1.01), deuda: 0, earnout: 0 });
      if (tec) ids.push(x.empresaId!);
      else otroSector = x.empresaId!;
    }
    const [a, b] = ids.map((id) => p.empresas.find((e) => e.id === id)!);
    expect(compra(p, { tipo: 'fusionar', empresaId: a.id, conId: otroSector }).ok).toBe(false);
    const ventas = a.externa!.ventasAnuales + b.externa!.ventasAnuales;
    const r = compra(p, { tipo: 'fusionar', empresaId: a.id, conId: b.id });
    expect(r.ok).toBe(true);
    expect(a.externa!.ventasAnuales).toBe(ventas);
    expect(b.estado).toBe('cerrada');
    for (let s = 0; s < 30; s++) {
      p = avanzarSemana(p).estado;
      expect(invariantes(p)).toEqual([]);
    }
  });
});
