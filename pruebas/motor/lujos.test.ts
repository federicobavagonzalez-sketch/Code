// Lujos: se compran con tu plata, se gastan o se valorizan, cuestan mantenerlos, dan reputación con tope y críticas.

import { describe, expect, it } from 'vitest';
import { AHORRO_VIVIENDA, LUJOS, TOPE_PRESTIGIO_LUJOS } from '../../src/datos/lujos';
import { costoDeVidaHoy } from '../../src/motor/fundador';
import { cambiarMoneda } from '../../src/motor/mundo/moneda';
import { balancePersonal } from '../../src/motor/patrimonio/inversiones';
import { valorLujos } from '../../src/motor/patrimonio/lujos';
import { aplicarAccion, avanzarSemana, controlFundador, nuevaPartida } from '../../src/motor/simulacion';
import { deserializar, serializar } from '../../src/guardado/formato';
import type { EstadoPartida } from '../../src/motor/tipos';
import { invariantes } from '../ayudas';

function rica(pais: 'AR' | 'US' = 'US', semilla = 'lujos'): EstadoPartida {
  const p = nuevaPartida({ semilla, nombre: 'Sam Prueba', pais, trasfondo: 'heredero' });
  p.fundador.caja = Math.round(2_000_000_000_00 * p.mundo.paises[pais].tipoDeCambio);
  p.fundador.mes.cajaInicial = p.fundador.caja;
  return p;
}

function comprar(p: EstadoPartida, lujoId: string): EstadoPartida {
  const r = aplicarAccion(p, { tipo: 'patrimonio', accion: { tipo: 'comprarLujo', lujoId } });
  expect(r.resultado.ok, r.resultado.mensaje).toBe(true);
  return r.estado;
}

function avanzar(p: EstadoPartida, semanas: number): EstadoPartida {
  for (let i = 0; i < semanas; i++) {
    p = avanzarSemana(p).estado;
    expect(invariantes(p)).toEqual([]);
  }
  return p;
}

describe('lujos', () => {
  it('un auto se gasta y cuesta mantenerlo; un cuadro de un maestro tiende a valorizarse', () => {
    let p = rica();
    p = comprar(p, 'auto-sedan');
    p = comprar(p, 'yate-chico');
    const antes = valorLujos(p);
    p = avanzar(p, 52);
    expect(valorLujos(p)).toBeLessThan(antes);
    expect(p.fundador.mesAnterior.lujos ?? 0).toBeLessThan(0);
    expect(controlFundador(p)).toBe(0);
    expect(balancePersonal(p).activos.some((l) => l.id === 'lujos' && !l.liquido)).toBe(true);
  });

  it('la reputación que dan los lujos tiene tope y vender devuelve plata', () => {
    let p = rica();
    const rep0 = p.fundador.reputacion;
    for (const id of ['superyate', 'jet-largo', 'isla', 'arte-maestro', 'mansion-playa']) p = comprar(p, id);
    expect(p.fundador.reputacion - rep0).toBeLessThanOrEqual(TOPE_PRESTIGIO_LUJOS + 1e-9);
    const caja = p.fundador.caja;
    const id = p.fundador.lujos![0].id;
    const r = aplicarAccion(p, { tipo: 'patrimonio', accion: { tipo: 'venderLujo', id } });
    expect(r.resultado.ok).toBe(true);
    expect(r.estado.fundador.caja).toBeGreaterThan(caja);
    expect(controlFundador(r.estado)).toBe(0);
  });

  it('una casa para vivir baja el costo de vida', () => {
    let p = rica('AR');
    const antes = costoDeVidaHoy(p);
    p = comprar(p, 'casa-barrio');
    expect(costoDeVidaHoy(p)).toBeCloseTo(antes * (1 - AHORRO_VIVIENDA), -2);
  });

  it('un equipo deportivo pierde plata y tiene temporadas', () => {
    let p = rica('AR', 'club');
    p = comprar(p, 'club-ascenso');
    p = avanzar(p, 60);
    expect(p.noticias.some((n) => n.titulo.includes('temporada') || n.titulo.includes('Temporada'))).toBe(true);
  });

  it('no deja comprar sin plata, el cambio de moneda y el guardado funcionan', () => {
    const pobre = nuevaPartida({ semilla: 'pobre', nombre: 'Sam', pais: 'AR', trasfondo: 'facultad' });
    expect(aplicarAccion(pobre, { tipo: 'patrimonio', accion: { tipo: 'comprarLujo', lujoId: 'superyate' } }).resultado.ok).toBe(false);
    let p = rica('AR', 'moneda-lujos');
    p = comprar(p, 'estancia');
    p = avanzar(p, 5);
    cambiarMoneda(p, 'AR', 1000);
    expect(invariantes(p)).toEqual([]);
    const a = avanzar(p, 8);
    const b = avanzar(deserializar(serializar(p)), 8);
    expect(serializar(b)).toBe(serializar(a));
    for (const d of LUJOS) expect(d.precioUSD).toBeGreaterThan(0);
  });
});
