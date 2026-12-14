// Fase 6, parte 2: comprar una empresa privada (revisión, ofertas, contraoferta, deuda, earn-out).

import { describe, expect, it } from 'vitest';
import { deserializar, serializar } from '../../src/guardado/formato';
import { costoRevision, deudaMaximaCompra, negociacion, pedidoDuenio, plataTuyaCompra } from '../../src/motor/adquisiciones/compra';
import { nuevaPrivada, valorPrivada } from '../../src/motor/adquisiciones/mercado';
import { RUBROS } from '../../src/motor/contexto';
import { aplicarEnEstado, avanzarSemana, controlFundador, patrimonioNeto } from '../../src/motor/simulacion';
import type { RubroId } from '../../src/datos/tipos';
import type { EmpresaPrivada, EstadoPartida } from '../../src/motor/tipos';
import { invariantes, partidaCon } from '../ayudas';

/** Una partida con mucha plata personal (cuadrando el control del bolsillo). */
function rica(semilla: string): EstadoPartida {
  const p = partidaCon('saas', semilla, 'US');
  p.fundador.caja += 5e13;
  p.fundador.mes.cajaInicial += 5e13;
  return p;
}

function empresa(p: EstadoPartida, rubro?: RubroId, pais: 'US' | 'AR' = 'US'): EmpresaPrivada {
  let x: EmpresaPrivada;
  do x = nuevaPrivada(p, p.azar.adquisiciones, pais);
  while ((rubro && x.rubro !== rubro) || x.margen <= 0);
  p.mercadoEmpresas!.privadas.push(x);
  return x;
}

const ofertar = (p: EstadoPartida, id: string, precio: number, deuda = 0, earnout = 0) => aplicarEnEstado(p, { tipo: 'comprarEmpresa', accion: { tipo: 'ofertar', empresaId: id, precio, deuda, earnout } });

function semanas(p: EstadoPartida, n: number): EstadoPartida {
  for (let i = 0; i < n; i++) p = avanzarSemana(p).estado;
  return p;
}

describe('comprar empresas', () => {
  it('piden más de lo que vale, y más si es de una familia o un magnate que de un fondo', () => {
    const p = rica('compra-1');
    for (const x of p.mercadoEmpresas!.privadas.filter((y) => y.margen > 0)) {
      const v = valorPrivada(p, x).valor;
      const { pide } = pedidoDuenio(p, x);
      expect(pide).toBeGreaterThan(v * (x.duenio.tipo === 'fondo' ? 1.05 : 1.15));
    }
  });

  it('una oferta baja se rechaza; tres rechazos y no atienden por un año', () => {
    const p = rica('compra-2');
    const x = empresa(p);
    const { pide } = pedidoDuenio(p, x);
    expect(ofertar(p, x.id, pide * 0.7).ok).toBe(true);
    expect(negociacion(p, x.id)!.ofertas[0].respuesta).toBe('rechaza');
    ofertar(p, x.id, pide * 0.7);
    ofertar(p, x.id, pide * 0.7);
    const r = ofertar(p, x.id, pide * 2);
    expect(r.ok).toBe(false);
    expect(x.estado).toBe('activa');
  });

  it('cerca de lo que piden, contraofertan; aceptar la contraoferta cierra la compra', () => {
    const p = rica('compra-3');
    const x = empresa(p);
    const { pide } = pedidoDuenio(p, x);
    ofertar(p, x.id, Math.round(pide * 0.92));
    const u = negociacion(p, x.id)!.ofertas.at(-1)!;
    expect(u.respuesta).toBe('contraoferta');
    expect(u.contraoferta!).toBeGreaterThanOrEqual(pide * 0.99);
    const antes = p.fundador.caja;
    const r = aplicarEnEstado(p, { tipo: 'comprarEmpresa', accion: { tipo: 'aceptarContraoferta', empresaId: x.id } });
    expect(r.ok).toBe(true);
    expect(x.estado).toBe('comprada');
    const e = p.empresas.find((y) => y.id === x.empresaId)!;
    expect(e.estado).toBe('sinVos');
    expect(e.gerencia).toBeTruthy();
    expect(e.externa!.compra!.precio).toBe(u.contraoferta);
    expect(antes - p.fundador.caja).toBe(plataTuyaCompra(p, x, { precio: u.contraoferta!, deuda: 0, earnout: 0 }).total);
    expect(controlFundador(p)).toBe(0);
  });

  it('con deuda ponés menos plata, pero la empresa queda endeudada (y hay un tope)', () => {
    const p = rica('compra-4');
    const x = empresa(p);
    const { pide } = pedidoDuenio(p, x);
    const max = deudaMaximaCompra(p, x);
    expect(ofertar(p, x.id, pide * 1.1, max + 100_000).ok).toBe(false);
    const deuda = Math.min(max, Math.round(pide * 0.5));
    const antes = p.fundador.caja;
    expect(ofertar(p, x.id, Math.round(pide * 1.01), deuda).ok).toBe(true);
    const e = p.empresas.find((y) => y.id === x.empresaId)!;
    expect(antes - p.fundador.caja).toBeLessThan(pide * 1.01 - deuda + pide * 0.05 + 10_000_000);
    expect(e.externa!.deuda!).toBeGreaterThanOrEqual(x.deuda + deuda);
  });

  it('la revisión a fondo cuesta plata, tarda y descubre problemas escondidos', () => {
    let p = rica('compra-5');
    let x = empresa(p);
    while (x.problemas.length < 2) x = empresa(p);
    const costo = costoRevision(p, x);
    const antes = p.fundador.caja;
    expect(aplicarEnEstado(p, { tipo: 'comprarEmpresa', accion: { tipo: 'revisar', empresaId: x.id } }).ok).toBe(true);
    expect(antes - p.fundador.caja).toBe(costo);
    expect(aplicarEnEstado(p, { tipo: 'comprarEmpresa', accion: { tipo: 'revisar', empresaId: x.id } }).ok).toBe(false);
    p = semanas(p, 12);
    const y = p.mercadoEmpresas!.privadas.find((z) => z.id === x.id)!;
    expect(y.problemas.some((z) => z.conocido)).toBe(true);
    expect(p.noticias.some((n) => n.titulo.startsWith('Terminó la revisión'))).toBe(true);
  });

  it('se puede comprar una empresa de cada rubro, y el holding sigue sano años después', () => {
    let p = rica('compra-6');
    for (const rubro of Object.keys(RUBROS) as RubroId[]) {
      const x = empresa(p, rubro, rubro.length % 2 ? 'AR' : 'US');
      const r = ofertar(p, x.id, Math.round(pedidoDuenio(p, x).pide * 1.01));
      expect(r.ok, `${rubro}: ${r.mensaje}`).toBe(true);
      expect(x.estado).toBe('comprada');
    }
    expect(p.empresas.filter((e) => e.estado === 'sinVos').length).toBe(Object.keys(RUBROS).length);
    for (let s = 0; s < 52 * 3; s++) {
      p = avanzarSemana(p).estado;
      expect(invariantes(p)).toEqual([]);
    }
    expect(Number.isFinite(patrimonioNeto(p))).toBe(true);
    const q = deserializar(serializar(p));
    expect(JSON.stringify(semanas(q, 8).empresas)).toBe(JSON.stringify(semanas(p, 8).empresas));
  });

  it('el earn-out se paga solo si las ventas llegan al objetivo', () => {
    let p = rica('compra-7');
    const x = empresa(p);
    const { pide } = pedidoDuenio(p, x);
    expect(ofertar(p, x.id, Math.round(pide), 0, Math.round(pide * 0.3)).ok).toBe(true);
    const eo = p.mercadoEmpresas!.earnouts![0];
    expect(eo.estado).toBe('pendiente');
    p = semanas(p, 110);
    expect(['pagado', 'no alcanzo']).toContain(p.mercadoEmpresas!.earnouts![0].estado);
  });

  it('no deja hacer trampa', () => {
    const p = rica('compra-8');
    const x = empresa(p);
    for (const [precio, deuda, earnout] of [[-1, 0, 0], [0, 0, 0], [NaN, 0, 0], [1e6, -5, 0], [1e6, 2e6, 0], [1e6, 0, 9e6], [Infinity, 0, 0]]) {
      expect(ofertar(p, x.id, precio, deuda, earnout).ok).toBe(false);
    }
    expect(ofertar(p, 'no-existe', 1e9).ok).toBe(false);
    const pobre = partidaCon('saas', 'compra-9', 'US');
    const y = pobre.mercadoEmpresas!.privadas.find((z) => z.margen > 0)!;
    expect(ofertar(pobre, y.id, pedidoDuenio(pobre, y).pide * 2).ok).toBe(false);
  });
});
