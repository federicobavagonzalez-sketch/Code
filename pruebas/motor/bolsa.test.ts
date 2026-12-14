// La bolsa del mundo: precios que se mueven con causas, comprar y vender con tu plata personal,
// dividendos, impuestos, cambio de moneda y guardado.

import { describe, expect, it } from 'vitest';
import { comprarAcciones, costoCompra, TOPE_PARTICIPACION, valorCartera, venderAcciones } from '../../src/motor/bolsa/cartera';
import { capitalizacion, ratios, valorFondo } from '../../src/motor/bolsa/mercado';
import { cambiarMoneda } from '../../src/motor/mundo/moneda';
import { aplicarAccion, avanzarSemana, controlFundador, nuevaPartida } from '../../src/motor/simulacion';
import { migrar } from '../../src/guardado/formato';
import type { EstadoPartida } from '../../src/motor/tipos';
import { invariantes } from '../ayudas';

function partida(pais: 'AR' | 'US' = 'AR', semilla = 'bolsa'): EstadoPartida {
  return nuevaPartida({ semilla, nombre: 'Sam Prueba', pais, trasfondo: 'heredero' });
}

function avanzar(p: EstadoPartida, semanas: number): EstadoPartida {
  for (let i = 0; i < semanas; i++) p = avanzarSemana(p).estado;
  return p;
}

describe('bolsa', () => {
  it('arranca con empresas de los dos países, precios positivos y valuaciones razonables', () => {
    const p = partida();
    const ar = p.bolsa.empresas.filter((e) => e.pais === 'AR');
    const us = p.bolsa.empresas.filter((e) => e.pais === 'US');
    expect(ar.length).toBeGreaterThan(10);
    expect(us.length).toBeGreaterThan(30);
    for (const e of p.bolsa.empresas) {
      expect(e.precio).toBeGreaterThan(0);
      expect(capitalizacion(e)).toBeGreaterThan(0);
      const pe = ratios(e).pe;
      if (pe !== null) expect(pe).toBeLessThan(200);
      expect(valorFondo(p.mundo, e).pasos.length).toBeGreaterThan(0);
    }
  });

  it('comprar y vender mueve tu caja personal y la cuenta cierra (nada sale de la nada)', () => {
    let p = partida('AR');
    const e = p.bolsa.empresas.find((x) => x.pais === 'US' && x.estado === 'cotiza')!;
    const caja0 = p.fundador.caja;
    const costo = costoCompra(p, e, 10).total;
    const r = aplicarAccion(p, { tipo: 'bolsa', operacion: 'comprar', empresaId: e.id, acciones: 10 });
    expect(r.resultado.ok).toBe(true);
    p = r.estado;
    expect(p.fundador.caja).toBe(caja0 - costo);
    expect(controlFundador(p)).toBe(0);
    expect(valorCartera(p)).toBeGreaterThan(0);
    p = avanzar(p, 8);
    expect(invariantes(p)).toEqual([]);
    const r2 = aplicarAccion(p, { tipo: 'bolsa', operacion: 'vender', empresaId: e.id, acciones: 10 });
    expect(r2.resultado.ok).toBe(true);
    p = r2.estado;
    expect(p.fundador.cartera.length).toBe(0);
    expect(controlFundador(p)).toBe(0);
    expect(invariantes(p)).toEqual([]);
  });

  it('no deja comprar sin plata ni pasar el tope de una empresa', () => {
    const p = partida('AR');
    const e = p.bolsa.empresas.find((x) => x.estado === 'cotiza')!;
    p.fundador.caja = 100;
    expect(comprarAcciones(p, e.id, 10).ok).toBe(false);
    p.fundador.caja = Number.MAX_SAFE_INTEGER / 8;
    const r = comprarAcciones(p, e.id, Math.ceil(e.acciones * (TOPE_PARTICIPACION + 0.01)));
    expect(r.ok).toBe(false);
    expect(venderAcciones(p, e.id, 1).ok).toBe(false);
  });

  it('en diez años hay movimiento: suben y bajan precios, se pagan dividendos y la cartera cobra', () => {
    let p = partida('US', 'bolsa-larga');
    const pagadora = p.bolsa.empresas.find((x) => x.pais === 'US' && x.reparto > 0.2)!;
    p = aplicarAccion(p, { tipo: 'bolsa', operacion: 'comprar', empresaId: pagadora.id, acciones: 100 }).estado;
    const precios0 = new Map(p.bolsa.empresas.map((e) => [e.id, e.precio]));
    let dividendos = 0;
    for (let s = 0; s < 52 * 10; s++) {
      const r = avanzarSemana(p);
      p = r.estado;
      if (r.sucesos.some((x) => x.titulo.includes('dividendos'))) dividendos++;
      if (s % 52 === 51) expect(invariantes(p)).toEqual([]);
    }
    expect(dividendos).toBeGreaterThan(10);
    const cambios = p.bolsa.empresas.filter((e) => precios0.has(e.id)).map((e) => e.precio / precios0.get(e.id)!);
    expect(cambios.some((c) => c > 1.5)).toBe(true);
    expect(cambios.some((c) => c < 0.8)).toBe(true);
    for (const i of p.bolsa.indices) expect(Number.isFinite(i.valor) && i.valor > 0).toBe(true);
  });

  it('sacarle ceros al peso no cambia lo que valen tus acciones (medido en dólares)', () => {
    let p = partida('AR', 'bolsa-moneda');
    const e = p.bolsa.empresas.find((x) => x.pais === 'AR' && x.estado === 'cotiza')!;
    p = aplicarAccion(p, { tipo: 'bolsa', operacion: 'comprar', empresaId: e.id, acciones: 50 }).estado;
    const antes = valorCartera(p);
    const costo = p.fundador.cartera[0].costo;
    cambiarMoneda(p, 'AR', 1000);
    expect(Math.abs(valorCartera(p) - antes / 1000)).toBeLessThanOrEqual(2);
    expect(Math.abs(p.fundador.cartera[0].costo - costo / 1000)).toBeLessThanOrEqual(1);
    expect(controlFundador(p)).toBe(0);
  });

  it('una partida guardada antes de la bolsa la recibe al migrar', () => {
    const p = partida('AR', 'bolsa-migra');
    const viejo = JSON.parse(JSON.stringify(p)) as Record<string, any>;
    delete viejo.bolsa;
    delete viejo.azar.bolsa;
    delete viejo.fundador.cartera;
    viejo.version = 17;
    const nuevo = migrar(viejo) as unknown as EstadoPartida;
    expect(nuevo.bolsa.empresas.length).toBeGreaterThan(30);
    expect(nuevo.fundador.cartera).toEqual([]);
    expect(invariantes(avanzar(nuevo, 4))).toEqual([]);
  });
});
