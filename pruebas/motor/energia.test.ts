// Mecánicas propias de la energía: pozos que caen cada año, se rompen y se agotan; el precio del barril que pone el
// mundo; proyectos solares y de baterías que pasan años en papeles, se venden o se construyen con deuda del proyecto,
// y después producen según el sol o la diferencia de precios entre horas.

import { describe, expect, it } from 'vitest';
import { familiaDe } from '../../src/motor/familias';
import { capexActivo, deudaPosible, enOperacion, gananciaAnualUSD, margenBarril, valorActivo as valorProyecto, valorPozosUSD, vigentes } from '../../src/motor/familias/energia';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoEnergia, RubroId } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

const fam = (p: ReturnType<typeof partidaCon>, accion: Record<string, unknown>) => aplicarEnEstado(p, { tipo: 'familia', empresaId: p.empresas[0].id, accion });

describe('energía: los tres rubros funcionan', () => {
  for (const rubro of ['petroleo', 'solar', 'baterias'] as RubroId[]) {
    for (const pais of ['AR', 'US'] as const) {
      it(`${rubro} ${pais}: se funda, trabaja medio año y el balance cierra`, () => {
        const p = partidaCon(rubro, `ene-${rubro}-${pais}`, pais, 'energetico');
        const e = p.empresas[0];
        const o = e.operacion as EstadoEnergia;
        for (const a of decisionesIniciales(p)) expect(aplicarEnEstado(p, a).ok).toBe(true);
        expect(vigentes(o).length).toBe(1);
        for (let i = 0; i < 26 && e.estado === 'operando'; i++) {
          semanaEnEstado(p);
          expect(invariantes(p)).toEqual([]);
        }
        expect(e.estado).toBe('operando');
        if (rubro === 'petroleo') expect(e.libro.saldos.ventas).not.toBe(0);
        expect(familiaDe(e).metricas(p, e).length).toBeGreaterThanOrEqual(4);
        expect(familiaDe(e).valuar(p, e).valor).toBeGreaterThanOrEqual(0);
        expect(familiaDe(e).escena(p, e).familia).toBe('energia');
      });
    }
  }
});

describe('energía: petróleo', () => {
  it('los pozos caen cada año, y el margen y el valor dependen del precio del barril', () => {
    const p = partidaCon('petroleo', 'pet-decl', 'US', 'energetico');
    const e = p.empresas[0];
    const o = e.operacion as EstadoEnergia;
    const a = o.activos[0];
    const inicial = a.porPozo;
    const reservas = a.reservas;
    for (let i = 0; i < 52; i++) semanaEnEstado(p);
    expect(a.porPozo).toBeLessThan(inicial * 0.97);
    expect(a.reservas).toBeLessThan(reservas);
    const caro = margenBarril(p, e, o, a, 1.3).margen;
    const barato = margenBarril(p, e, o, a, 0.6).margen;
    expect(caro).toBeGreaterThan(barato);
    expect(margenBarril(p, e, o, a).pasos.length).toBeGreaterThanOrEqual(4);
    expect(valorPozosUSD(p, e, o, a, 1.3)).toBeGreaterThan(valorPozosUSD(p, e, o, a, 0.6));
  });

  it('la cobertura paga la diferencia cuando el barril baja (y la cobra cuando sube)', () => {
    const corre = (precioDespues: number) => {
      const p = partidaCon('petroleo', 'pet-cob', 'US', 'energetico');
      const e = p.empresas[0];
      const o = e.operacion as EstadoEnergia;
      expect(fam(p, { tipo: 'cobertura', parte: 0.8, semanas: 26 }).ok).toBe(true);
      for (let i = 0; i < 8; i++) {
        o.precio = precioDespues;
        semanaEnEstado(p);
        expect(invariantes(p)).toEqual([]);
      }
      return [...o.meses, o.mesActual].reduce((s, m) => s + m.cobertura, 0);
    };
    expect(corre(0.6)).toBeGreaterThan(0);
    expect(corre(1.4)).toBeLessThan(0);
  });

  it('estimular un pozo cuesta plata y no se puede hacer dos veces a la vez', () => {
    const p = partidaCon('petroleo', 'pet-est', 'US', 'energetico');
    const e = p.empresas[0];
    const o = e.operacion as EstadoEnergia;
    const caja = e.libro.saldos.caja;
    const r = fam(p, { tipo: 'estimular', activoId: o.activos[0].id });
    expect(r.ok).toBe(true);
    expect(e.libro.saldos.caja).toBeLessThan(caja);
    expect(fam(p, { tipo: 'estimular', activoId: o.activos[0].id }).ok).toBe(false);
    for (let i = 0; i < 6; i++) semanaEnEstado(p);
    expect(o.activos[0].semanasObra).toBe(0);
    expect(invariantes(p)).toEqual([]);
  });

  it('el préstamo en dólares sube en pesos cuando se devalúa', () => {
    const p = partidaCon('petroleo', 'pet-dev', 'AR', 'energetico');
    const e = p.empresas[0];
    const pr = e.financiamiento.prestamos.find((x) => x.dolares);
    expect(pr).toBeDefined();
    const deudaAntes = -e.libro.saldos.deudaBancaria;
    p.mundo.paises.AR.tipoDeCambio *= 1.5;
    for (let i = 0; i < 5; i++) semanaEnEstado(p);
    expect(-e.libro.saldos.deudaBancaria).toBeGreaterThan(deudaAntes * 1.2);
    expect(invariantes(p)).toEqual([]);
  });
});

describe('energía: solar y baterías', () => {
  for (const rubro of ['solar', 'baterias'] as RubroId[]) {
    it(`${rubro}: el proyecto pasa de papeles a la red, se construye con deuda y produce`, () => {
      const p = partidaCon(rubro, `ren-${rubro}`, 'US', 'energetico');
      const e = p.empresas[0];
      const o = e.operacion as EstadoEnergia;
      const a = o.activos[0];
      expect(a.etapa).toBe('desarrollo');
      // Se adelanta el trabajo y se asegura la conexión para no depender del azar.
      a.trabajo = a.trabajoTotal - 0.01;
      a.ambiental = true;
      a.probabilidad = 1;
      for (let i = 0; i < 80 && a.etapa !== 'listo'; i++) semanaEnEstado(p);
      expect(a.etapa).toBe('listo');
      expect(valorProyecto(p, e, o, a)).toBeGreaterThan(0);
      // Plata para la parte propia (como si hubiera entrado un socio).
      e.libro.saldos.caja += 5_000_000_00;
      e.libro.saldos.capital -= 5_000_000_00;
      const capex = capexActivo(p, e, o, a);
      const r = fam(p, { tipo: 'construir', activoId: a.id, deuda: 1 });
      expect(r.ok).toBe(true);
      const pr = e.financiamiento.prestamos.find((x) => x.dolares);
      expect(pr).toBeDefined();
      expect(pr!.capitalInicial).toBeLessThanOrEqual(capex * 0.71);
      for (let i = 0; i < 80 && a.etapa !== 'operacion'; i++) semanaEnEstado(p);
      expect(a.etapa).toBe('operacion');
      const ingresos = a.ingresos;
      for (let i = 0; i < 13; i++) semanaEnEstado(p);
      expect(a.ingresos).toBeGreaterThan(ingresos);
      expect(enOperacion(o).length).toBe(1);
      expect(gananciaAnualUSD(p, e, o, a, a.contrato, o.precio).ebitdaUSD).toBeGreaterThan(0);
      expect(invariantes(p)).toEqual([]);
    });
  }

  it('baterías: dos ciclos por día gastan las celdas más rápido', () => {
    const salud = (ciclos: number) => {
      const p = partidaCon('baterias', 'bat-cic', 'US', 'energetico');
      const e = p.empresas[0];
      const o = e.operacion as EstadoEnergia;
      const a = o.activos[0];
      a.etapa = 'operacion';
      a.salud = 1;
      expect(fam(p, { tipo: 'ciclos', valor: ciclos }).ok).toBe(true);
      for (let i = 0; i < 26; i++) semanaEnEstado(p);
      return a.salud;
    };
    expect(salud(2)).toBeLessThan(salud(1));
  });

  it('un proyecto listo para construir se puede vender, y eso es venta', () => {
    const p = partidaCon('solar', 'sol-vta', 'US', 'energetico');
    const e = p.empresas[0];
    const o = e.operacion as EstadoEnergia;
    const a = o.activos[0];
    expect(fam(p, { tipo: 'venderActivo', activoId: a.id }).ok).toBe(false);
    a.etapa = 'listo';
    const ventas = e.libro.saldos.ventas;
    expect(fam(p, { tipo: 'venderActivo', activoId: a.id }).ok).toBe(true);
    expect(e.libro.saldos.ventas).toBeLessThan(ventas);
    expect(a.etapa).toBe('vendido');
    expect(invariantes(p)).toEqual([]);
  });

  it('el préstamo del proyecto sale de lo que va a ganar: sin contrato prestan menos', () => {
    const p = partidaCon('solar', 'sol-deu', 'US', 'energetico');
    const e = p.empresas[0];
    const o = e.operacion as EstadoEnergia;
    const a = o.activos[0];
    const capex = capexActivo(p, e, o, a);
    const sin = deudaPosible(p, e, o, a, capex, gananciaAnualUSD(p, e, o, a, null, o.precio).ebitdaUSD).maximo;
    a.contrato = { precioUSD: 52, semanas: 52 * 15, anios: 15 };
    const con = deudaPosible(p, e, o, a, capex, gananciaAnualUSD(p, e, o, a, a.contrato, o.precio).ebitdaUSD).maximo;
    expect(con).toBeGreaterThan(sin);
  });
});
