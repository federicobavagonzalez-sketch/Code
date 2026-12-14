// Cambio de moneda: sacarle ceros al peso no cambia lo que vale nada. Una partida con la moneda
// cambiada tiene que seguir igual que la original, medida en dólares, y el balance tiene que cerrar.

import { describe, expect, it } from 'vitest';
import { aUSD, empresasActivas, fechaDe } from '../../src/motor/contexto';
import { cambiarMoneda } from '../../src/motor/mundo/moneda';
import { nuevaPartida, semanaEnEstado } from '../../src/motor/simulacion';
import type { Empresa, EstadoPartida, RubroId } from '../../src/motor/tipos';
import { invariantes } from '../ayudas';
import { AzarBot, fundar, PERFILES, type Bot } from '../bots/estrategias';
import { avanzarBot } from './ayudas-rondas';

/** Una partida en la Argentina jugada por un bot unas semanas. */
function jugada(rubro: RubroId, semilla0: string, semanas: number, perfil: string): { p: EstadoPartida } {
  // Desde la Fase 6 los bots también venden su empresa si les ofrecen bien (o quiebran): se prueba con la primera
  // semilla en que la empresa sigue en marcha al final (siempre la misma, así el test es reproducible).
  for (let intento = 0; intento < 8; intento++) {
    const semilla = intento ? `${semilla0}-${intento}` : semilla0;
    const p = nuevaPartida({ semilla, nombre: 'Sam Prueba', pais: 'AR', trasfondo: 'heredero' });
    const bot: Bot = { perfil: PERFILES.find((x) => x.nombre === perfil)!, rubro, az: new AzarBot(semilla), meses: 0, rechazos: [] };
    if (!fundar(p, bot, 'AR')) throw new Error('No pudo fundar');
    avanzarBot(p, bot, semanas);
    if (empresasActivas(p).length > 0) return { p };
  }
  throw new Error('La empresa no sobrevivió');
}

/** Ventas de los últimos 6 meses, en dólares. */
function ventasUSD(p: EstadoPartida, e: Empresa): number {
  return e.historial.slice(-6).reduce((s, c) => s - aUSD(p, e.pais, c.movimientos.ventas ?? 0), 0);
}

function foto(p: EstadoPartida) {
  const e = empresasActivas(p)[0] ?? p.empresas[0];
  return {
    estado: e.estado,
    cajaUSD: aUSD(p, e.pais, e.libro.saldos.caja),
    ventasUSD: ventasUSD(p, e),
    fundadorUSD: aUSD(p, p.fundador.pais, p.fundador.caja - p.fundador.deuda),
  };
}

function cerca(a: number, b: number, tolerancia = 0.005): boolean {
  return Math.abs(a - b) <= tolerancia * Math.max(1, Math.abs(a), Math.abs(b));
}

const CASOS: [RubroId, string][] = [
  ['saas', 'inversores'],
  ['climatizacion', 'sensato'],
  ['restaurante', 'sensato'],
  ['licencias', 'sensato'],
  ['app', 'inversores'],
];

describe('Cambio de moneda', () => {
  for (const [rubro, perfil] of CASOS) {
    it(`${rubro}: con 3 ceros menos, todo sigue igual en dólares y el balance cierra`, () => {
      const { p } = jugada(rubro, `moneda-${rubro}`, 130, perfil);
      const q = structuredClone(p);
      cambiarMoneda(q, 'AR', 1000);
      expect(invariantes(q)).toEqual([]);
      expect(q.mundo.paises.AR.escalaMoneda).toBe(1000);
      const a0 = foto(p);
      const b0 = foto(q);
      expect(cerca(a0.cajaUSD, b0.cajaUSD, 1e-6)).toBe(true);
      expect(cerca(a0.ventasUSD, b0.ventasUSD, 1e-6)).toBe(true);
      expect(cerca(a0.fundadorUSD, b0.fundadorUSD, 1e-6)).toBe(true);

      // Las dos partidas siguen con el mismo azar. La primera semana tiene que dar lo mismo (salvo
      // centavos de redondeo); después pueden separarse un poco, porque con los precios redondeados
      // algunos grupos de clientes se juntan y el azar les toca en otro orden (no hay sesgo).
      const comparar = (tolerancia: number) => {
        const a = foto(p);
        const b = foto(q);
        expect(b.estado).toBe(a.estado);
        expect(cerca(a.cajaUSD, b.cajaUSD, tolerancia)).toBe(true);
        expect(cerca(a.ventasUSD, b.ventasUSD, tolerancia)).toBe(true);
        expect(cerca(a.fundadorUSD, b.fundadorUSD, tolerancia)).toBe(true);
      };
      for (let s = 0; s < 13; s++) {
        semanaEnEstado(p);
        semanaEnEstado(q);
        expect(invariantes(q)).toEqual([]);
        if (s === 0) comparar(0.002);
      }
      comparar(0.03);
    });
  }

  it('cuando el dólar pasa el umbral, a fin de mes se le sacan 3 ceros y sale la noticia', () => {
    const { p } = jugada('climatizacion', 'moneda-umbral', 20, 'sensato');
    const ar = p.mundo.paises.AR;
    // Llevamos el dólar justo por encima del umbral (y los precios en proporción).
    const salto = 10_400 / ar.tipoDeCambio;
    ar.tipoDeCambio *= salto;
    ar.indicePrecios *= salto;
    const e = empresasActivas(p)[0];
    let semanas = 0;
    while (!fechaDe(p).esFinDeMes && semanas < 6) {
      semanaEnEstado(p);
      semanas++;
    }
    const sucesos = semanaEnEstado(p);
    expect(sucesos.some((s) => s.titulo.includes('cambia de moneda'))).toBe(true);
    expect(ar.escalaMoneda).toBe(1000);
    expect(ar.tipoDeCambio).toBeLessThan(20);
    expect(invariantes(p)).toEqual([]);
    // El mes siguiente la empresa sigue funcionando con la moneda nueva.
    for (let s = 0; s < 8; s++) semanaEnEstado(p);
    expect(invariantes(p)).toEqual([]);
    expect(e.libro.saldos.caja).toBeGreaterThanOrEqual(0);
  });
  it('una empresa que sigue sin vos (también una biotecnológica) convierte todos sus montos', () => {
    const { p } = jugada('climatizacion', 'moneda-externa', 30, 'sensato');
    const e = empresasActivas(p)[0];
    e.estado = 'sinVos';
    e.externa = {
      biotec: { pipeline: 5_000_000_000, gastoMensual: 30_000_000 },
      desde: p.semana,
      ventasAnuales: 900_000_000,
      crecimiento: 0.1,
      margen: 0.1,
      caja: 200_000_000,
      valor: 7_000_000_000,
      recurrente: false,
      historial: [{ semana: p.semana, valor: 7_000_000_000, ventasAnuales: 900_000_000 }],
    };
    cambiarMoneda(p, 'AR', 1000);
    const x = e.externa;
    expect([x.biotec!.pipeline, x.biotec!.gastoMensual, x.ventasAnuales, x.caja, x.valor, x.historial[0].valor]).toEqual([5_000_000, 30_000, 900_000, 200_000, 7_000_000, 7_000_000]);
  });
});
