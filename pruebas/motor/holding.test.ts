// Tu holding: delegar en un gerente, fijar el rumbo, dividendos, poner plata, cambiar de gerente, vender y fundar otra.

import { describe, expect, it } from 'vitest';
import { deserializar, serializar } from '../../src/guardado/formato';
import { candidatosGerente } from '../../src/motor/empresa/holding';
import { aplicarAccion, aplicarEnEstado, avanzar, controlFundador, validarEmpresa, valuacion, type AccionHolding } from '../../src/motor/simulacion';
import type { EstadoPartida } from '../../src/motor/tipos';
import { configEmpresa, decisionesIniciales, invariantes, partidaCon } from '../ayudas';

function conEmpresa(rubro: 'restaurante' | 'supermercado' = 'restaurante', semilla = 'holding'): EstadoPartida {
  const p = partidaCon(rubro, semilla, 'US');
  for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
  return avanzar(p, 104, false).estado;
}

function hacer(p: EstadoPartida, empresaId: string, accion: AccionHolding): EstadoPartida {
  const r = aplicarAccion(p, { tipo: 'holding', empresaId, accion });
  expect(r.resultado.ok, r.resultado.mensaje).toBe(true);
  return r.estado;
}

const RUMBO = { objetivo: 'ganancias', presupuesto: 'chico', riesgo: 'bajo', reparto: 0.6 } as const;

describe('holding', () => {
  it('delegar: la empresa pasa a un gerente sin saltos de valor y podés fundar otra', () => {
    let p = conEmpresa();
    const e = p.empresas.find((x) => x.estado === 'operando')!;
    const antes = valuacion(p, e).valor;
    expect(validarEmpresa(p, configEmpresa(p, 'saas', 0.5))).not.toBeNull();
    const cands = candidatosGerente(p, e);
    expect(cands).toHaveLength(3);
    expect(candidatosGerente(p, e)).toEqual(cands);
    p = hacer(p, e.id, { tipo: 'delegar', candidato: 1, ...RUMBO });
    const d = p.empresas.find((x) => x.id === e.id)!;
    expect(d.estado).toBe('sinVos');
    expect(d.gerencia!.gerente.nombre).toBe(cands[1].nombre);
    p.fundador.caja += 10_000_000;
    p.fundador.mes.cajaInicial += 10_000_000;
    expect(validarEmpresa(p, configEmpresa(p, 'saas', 0.5))).toBeNull();
    p = avanzar(p, 5, false).estado;
    const despues = p.empresas.find((x) => x.id === e.id)!.externa!.valor;
    expect(despues / antes).toBeGreaterThan(0.7);
    expect(despues / antes).toBeLessThan(1.4);
  });

  it('con un gerente cobra dividendos, sin crear plata; podés poner plata y cambiar el rumbo y el gerente', () => {
    let p = conEmpresa('restaurante', 'holding-div');
    const id = p.empresas.find((x) => x.estado === 'operando')!.id;
    p = hacer(p, id, { tipo: 'delegar', candidato: 2, ...RUMBO });
    for (let i = 0; i < 6; i++) {
      p = avanzar(p, 13, false).estado;
      expect(invariantes(p)).toEqual([]);
      expect(controlFundador(p)).toBe(0);
    }
    const e = p.empresas.find((x) => x.id === id)!;
    if (e.estado === 'sinVos') {
      expect(e.gerencia!.dividendosCobrados).toBeGreaterThan(0);
      const caja = e.externa!.caja;
      p.fundador.caja += 1_000_000;
      p.fundador.mes.cajaInicial += 1_000_000;
      p = hacer(p, id, { tipo: 'aportar', monto: 1_000_000 });
      expect(p.empresas.find((x) => x.id === id)!.externa!.caja).toBe(caja + 1_000_000);
      expect(controlFundador(p)).toBe(0);
      p = hacer(p, id, { tipo: 'rumbo', objetivo: 'crecer', presupuesto: 'grande', riesgo: 'alto', reparto: 0 });
      expect(p.empresas.find((x) => x.id === id)!.gerencia!.objetivo).toBe('crecer');
      p = hacer(p, id, { tipo: 'cambiarGerente', candidato: 0 });
      expect(p.empresas.find((x) => x.id === id)!.gerencia!.gerente.desde).toBe(p.semana);
      expect(p.empresas.find((x) => x.id === id)!.externa!.caja).toBeLessThan(caja + 1_000_000);
    }
  });

  it('un buen gerente con un rumbo prudente rinde más que uno flojo con uno arriesgado (en promedio)', () => {
    let bueno = 0;
    let flojo = 0;
    for (const semilla of ['h1', 'h2', 'h3']) {
      const base = conEmpresa('supermercado', `holding-${semilla}`);
      const id = base.empresas.find((x) => x.estado === 'operando')!.id;
      const cands = candidatosGerente(base, base.empresas.find((x) => x.id === id)!);
      const mejor = cands.reduce((m, c, i) => (c.habilidad > cands[m].habilidad ? i : m), 0);
      const peor = cands.reduce((m, c, i) => (c.habilidad < cands[m].habilidad ? i : m), 0);
      for (const [cual, rumbo] of [[mejor, RUMBO], [peor, { objetivo: 'crecer', presupuesto: 'grande', riesgo: 'alto', reparto: 0 }]] as const) {
        let p = hacer(structuredClone(base), id, { tipo: 'delegar', candidato: cual, ...rumbo });
        p = avanzar(p, 52 * 5, false).estado;
        const e = p.empresas.find((x) => x.id === id)!;
        const valor = (e.estado === 'sinVos' ? e.externa!.valor : 0) + (e.gerencia?.dividendosCobrados ?? 0);
        if (cual === mejor && rumbo === RUMBO) bueno += valor;
        else flojo += valor;
      }
    }
    expect(bueno).toBeGreaterThan(flojo);
  });

  it('vender desde el holding y guardar y cargar', () => {
    let p = conEmpresa('restaurante', 'holding-venta');
    const id = p.empresas.find((x) => x.estado === 'operando')!.id;
    p = hacer(p, id, { tipo: 'delegar', candidato: 0, ...RUMBO });
    p = avanzar(p, 20, false).estado;
    const q = deserializar(serializar(p));
    expect(q.empresas).toEqual(p.empresas);
    const caja = p.fundador.caja;
    if (p.empresas.find((x) => x.id === id)!.estado === 'sinVos') {
      p = hacer(p, id, { tipo: 'vender' });
      expect(p.empresas.find((x) => x.id === id)!.estado).toBe('vendida');
      expect(p.fundador.caja).toBeGreaterThan(caja);
      expect(controlFundador(p)).toBe(0);
    }
  });

  it('una empresa enorme con gerente ya no crece como una chica', () => {
    let p = conEmpresa('restaurante', 'holding-grande');
    const id = p.empresas.find((x) => x.estado === 'operando')!.id;
    p = hacer(p, id, { tipo: 'delegar', candidato: 2, objetivo: 'crecer', presupuesto: 'grande', riesgo: 'alto', reparto: 0 });
    const x = p.empresas.find((y) => y.id === id)!.externa!;
    // La hacemos de US$ 2.000 millones de ventas, con caja de sobra.
    const tc = p.mundo.paises.US.tipoDeCambio;
    x.ventasAnuales = 2e9 * 100 * tc;
    x.caja = 5e8 * 100 * tc;
    x.recurrente = true;
    x.crecimiento = 0.15;
    const inicio = x.ventasAnuales;
    p = avanzar(p, 52 * 5, false).estado;
    const fin = p.empresas.find((y) => y.id === id)!.externa!;
    // En 5 años, aun con todo a favor y la inflación, no llega a duplicarse.
    expect(fin.ventasAnuales / inicio).toBeLessThan(2);
  });
});
