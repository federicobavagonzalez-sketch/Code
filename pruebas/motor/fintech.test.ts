// Mecánicas propias de financieras, empresas de pagos y bancos: política de crédito (más aprobación, más mora),
// tandas de préstamos que se atrasan y se castigan, fondeo con requisitos, comercios que cobran con vos y cuya
// plata pasa por tu caja, depósitos con encaje y capital exigido, y el regulador que cierra al que usa plata
// de clientes con el patrimonio negativo.

import { describe, expect, it } from 'vitest';
import { EVENTOS_FINTECH } from '../../src/datos/eventos/fintech';
import { familiaDe } from '../../src/motor/familias';
import {
  atractivoComercio, carteraTotal, datosFintech, evaluarPolitica, mora90, previsionExigida, producto, requisitosFondeo, segmentosObjetivo,
} from '../../src/motor/familias/fintech';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import { crearAzar } from '../../src/motor/nucleo/azar';
import type { EstadoFintech } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

describe('financieras, pagos y bancos', () => {
  for (const rubro of ['financiera', 'pagos', 'banco'] as const) {
    for (const pais of ['US', 'AR'] as const) {
      it(`${rubro} ${pais}: opera 40 semanas con el balance cerrando todas las semanas`, () => {
        const p = partidaCon(rubro, `fintech-${rubro}-${pais}`, pais, undefined, 0.9);
        const e = p.empresas[0];
        const o = e.operacion as EstadoFintech;
        for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
        for (let i = 0; i < 40; i++) {
          semanaEnEstado(p);
          expect(invariantes(p)).toEqual([]);
        }
        expect(e.estado).toBe('operando');
        expect(e.primeraVenta).not.toBeNull();
        // La cuenta de la cartera es la suma de las tandas.
        expect(Math.abs(e.libro.saldos.cartera - carteraTotal(o))).toBeLessThan(100);
        // La previsión cubre lo que se espera perder.
        expect(-e.libro.saldos.previsiones + 0).toBe(previsionExigida(o));
        if (rubro === 'financiera') {
          expect(carteraTotal(o)).toBeGreaterThan(0);
          expect(o.meses.some((m) => m.intereses > 0)).toBe(true);
        }
        if (rubro === 'pagos') {
          // La plata de los comercios pasa por tu caja: es un pasivo.
          expect(o.meses.some((m) => m.tpv > 0)).toBe(true);
          expect(e.libro.saldos.fondosClientes).toBeLessThan(0);
        }
        if (rubro === 'banco') {
          expect(o.depositos).toBeGreaterThan(0);
          expect(e.libro.saldos.fondosClientes).toBe(-o.depositos);
        }
      });
    }
  }

  it('un puntaje mínimo más alto aprueba a menos gente, pero más segura', () => {
    const p = partidaCon('financiera', 'fintech-politica', 'US');
    const e = p.empresas[0];
    const o = e.operacion as EstadoFintech;
    const pr = producto(e, 'personales');
    const laxa = evaluarPolitica(p, e, o, pr, { ...o.politicas.personales, puntajeMinimo: 500 });
    const dura = evaluarPolitica(p, e, o, pr, { ...o.politicas.personales, puntajeMinimo: 720 });
    expect(dura.aprobacion).toBeLessThan(laxa.aprobacion);
    expect(dura.riesgo).toBeLessThan(laxa.riesgo);
    // Cobrar mucho más caro que el mercado atrae a los peores (selección adversa).
    const cara = evaluarPolitica(p, e, o, pr, { ...o.politicas.personales, puntajeMinimo: 600, tasa: o.politicas.personales.tasa * 1.6 });
    const normal = evaluarPolitica(p, e, o, pr, { ...o.politicas.personales, puntajeMinimo: 600 });
    expect(cara.riesgo).toBeGreaterThan(normal.riesgo);
  });

  it('aprobar a cualquiera dispara la mora', () => {
    const correr = (puntaje: number) => {
      const p = partidaCon('financiera', 'fintech-mora', 'US');
      const e = p.empresas[0];
      const o = e.operacion as EstadoFintech;
      for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
      aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'politica', producto: 'personales', puntajeMinimo: puntaje } });
      for (let i = 0; i < 40; i++) semanaEnEstado(p);
      return mora90(o);
    };
    expect(correr(400)).toBeGreaterThan(correr(700) * 2);
  });

  it('el fondeo pide cartera, historia y mora baja', () => {
    const p = partidaCon('financiera', 'fintech-fondeo', 'US');
    const e = p.empresas[0];
    const o = e.operacion as EstadoFintech;
    expect(requisitosFondeo(p, e, o, 'linea')).toMatch(/cartera/);
    const r = aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'fondeo', id: 'fideicomiso', activo: true } });
    expect(r.ok).toBe(false);
  });

  it('pagos: cobrar más caro que el mercado espanta a los comercios; las cadenas piden licencia propia', () => {
    const p = partidaCon('pagos', 'fintech-comision', 'US');
    const e = p.empresas[0];
    const o = e.operacion as EstadoFintech;
    const chicos = datosFintech(e).comercios!.find((s) => s.id === 'chicos')!;
    const antes = atractivoComercio(p, e, o, chicos);
    o.comision *= 1.4;
    expect(atractivoComercio(p, e, o, chicos)).toBeLessThan(antes * 0.6);
    expect(segmentosObjetivo(e, o).some((s) => s.canal === 'grandes')).toBe(false);
    o.licencia.actual = 'propia';
    expect(segmentosObjetivo(e, o).some((s) => s.canal === 'grandes')).toBe(true);
  });

  it('banco: sin el capital exigido no presta más', () => {
    const p = partidaCon('banco', 'fintech-capital', 'US');
    const e = p.empresas[0];
    const o = e.operacion as EstadoFintech;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    for (let i = 0; i < 30; i++) semanaEnEstado(p);
    expect(carteraTotal(o)).toBeGreaterThan(0);
    // El regulador exige de golpe un capital enorme.
    o.capitalExtra = 5;
    semanaEnEstado(p);
    const antes = carteraTotal(o);
    for (let i = 0; i < 6; i++) semanaEnEstado(p);
    expect(o.semanasSinCapital).toBeGreaterThan(0);
    expect(o.semana.otorgado).toBe(0);
    expect(carteraTotal(o)).toBeLessThanOrEqual(antes);
    expect(invariantes(p)).toEqual([]);
  });

  it('el regulador cierra a quien maneja plata de clientes con el patrimonio negativo', () => {
    const p = partidaCon('pagos', 'fintech-regulador', 'US');
    const e = p.empresas[0];
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    // Diez vendedores que la empresa no puede pagar: pierde plata semana tras semana.
    aplicarEnEstado(p, { tipo: 'area', empresaId: e.id, area: 'comerciales', objetivo: 12 });
    for (let i = 0; i < 160 && e.estado === 'operando'; i++) semanaEnEstado(p);
    expect(e.estado).toBe('quebrada');
  });

  it('los eventos de fintech tienen efectos que la familia entiende', () => {
    for (const rubro of ['financiera', 'pagos', 'banco'] as const) {
      const p = partidaCon(rubro, `fintech-eventos-${rubro}`, 'US');
      const e = p.empresas[0];
      for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
      for (let i = 0; i < 10; i++) semanaEnEstado(p);
      const fam = familiaDe(e);
      const az = crearAzar('x');
      const efectos = new Set<string>();
      const recorrer = (lista: unknown[]): void => {
        for (const ef of lista as { tipo: string; efecto?: string; si?: unknown[]; no?: unknown[] }[]) {
          if (ef.tipo === 'familia' && ef.efecto) efectos.add(ef.efecto);
          if (ef.si) recorrer(ef.si);
          if (ef.no) recorrer(ef.no);
        }
      };
      for (const ev of EVENTOS_FINTECH) {
        recorrer(ev.efectos ?? []);
        for (const op of ev.opciones ?? []) recorrer(op.efectos);
      }
      for (const ef of efectos) expect(() => fam.efectoEvento(p, e, ef, 0.1, az)).not.toThrow();
      expect(invariantes(p)).toEqual([]);
      // Las variables que usan los eventos existen.
      const vars = fam.variables(p, e);
      for (const ev of EVENTOS_FINTECH) {
        for (const c of ev.condiciones ?? []) if (!['recesion', 'cicloNegativo'].includes(c.variable)) expect(c.variable in vars || ['clientes'].includes(c.variable), `${ev.id}: ${c.variable}`).toBe(true);
        for (const m of ev.probabilidad.multiplica ?? []) expect(m in vars, `${ev.id}: ${m}`).toBe(true);
      }
    }
  });
});
