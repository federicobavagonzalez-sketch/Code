// Salir a bolsa: preparación, prospecto, gira, precio, primer día; listado directo y SPAC. Se bajan los requisitos
// y los costos para poder probarlo con una partida de ejemplo chica (la mecánica es la misma).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BANCOS_COLOCADORES, SALIDA_BOLSA } from '../../src/datos/salidaBolsa';
import { cobertura, empresaPublicaDe } from '../../src/motor/bolsa/salida';
import { empresasActivas } from '../../src/motor/contexto';
import { totalAcciones } from '../../src/motor/empresa/accionistas';
import { valuacion } from '../../src/motor/empresa/valuacion';
import { aplicarAccion, avanzarSemana, controlFundador } from '../../src/motor/simulacion';
import { deserializar } from '../../src/guardado/formato';
import type { EstadoPartida, Suceso } from '../../src/motor/tipos';
import type { AccionFinanciamiento } from '../../src/motor/financiamiento/acciones';
import { invariantes } from '../ayudas';

const copia = JSON.parse(JSON.stringify({ SALIDA_BOLSA, BANCOS_COLOCADORES }));

beforeEach(() => {
  for (const D of Object.values(SALIDA_BOLSA)) {
    D.ventasMinUSD = 0;
    D.valorMinUSD = 0;
    D.directoVentasMinUSD = 0;
    for (const k of ['auditoria', 'controles'] as const) D[k].costoUSD /= 1000;
    D.finanzas.sueldoAnualUSD /= 1000;
    D.independientes.costoAnualUSD /= 1000;
    D.costoAnualUSD /= 1000;
    D.legalesUSD /= 1000;
    D.directoCostoUSD /= 1000;
  }
  for (const b of BANCOS_COLOCADORES) b.minimoUSD = 0;
});
afterEach(() => {
  Object.assign(SALIDA_BOLSA.AR, copia.SALIDA_BOLSA.AR);
  Object.assign(SALIDA_BOLSA.US, copia.SALIDA_BOLSA.US);
  BANCOS_COLOCADORES.forEach((b, i) => Object.assign(b, copia.BANCOS_COLOCADORES[i]));
});

function cargar(): EstadoPartida {
  return deserializar(readFileSync(join(__dirname, '../partidas/saas-estados-unidos-con-inversores-3-anios.json'), 'utf8'));
}

function accion(p: EstadoPartida, a: AccionFinanciamiento): { p: EstadoPartida; ok: boolean; mensaje: string } {
  const e = empresasActivas(p)[0];
  const r = aplicarAccion(p, { tipo: 'financiamiento', empresaId: e.id, accion: a });
  return { p: r.estado, ok: r.resultado.ok, mensaje: r.resultado.mensaje };
}

function hasta(p: EstadoPartida, cond: (p: EstadoPartida) => boolean, max = 60): { p: EstadoPartida; sucesos: Suceso[] } {
  const sucesos: Suceso[] = [];
  for (let i = 0; i < max && !cond(p); i++) {
    const r = avanzarSemana(p);
    p = r.estado;
    sucesos.push(...r.sucesos);
    expect(invariantes(p)).toEqual([]);
  }
  return { p, sucesos };
}

const salida = (p: EstadoPartida) => empresasActivas(p)[0]?.financiamiento.salida;

describe('salir a bolsa', () => {
  it('con bancos: preparación, prospecto, gira, precio y primer día; las preferidas pasan a ordinarias', () => {
    let p = cargar();
    const e0 = empresasActivas(p)[0];
    expect(e0.financiamiento.series.length).toBeGreaterThan(0);
    let r = accion(p, { tipo: 'salidaIniciar', salida: 'ipo', pais: 'US' });
    expect(r.ok, r.mensaje).toBe(true);
    p = r.p;
    p = hasta(p, (q) => salida(q)?.etapa === 'lista').p;
    expect(salida(p)?.etapa).toBe('lista');
    expect(empresasActivas(p)[0].financiamiento.directorio.directores.filter((d) => d.rol === 'independiente').length).toBeGreaterThanOrEqual(3);
    r = accion(p, { tipo: 'salidaPresentar', bancoId: 'baywater', fraccionNueva: 0.2, fraccionFundador: 0.02 });
    expect(r.ok, r.mensaje).toBe(true);
    p = hasta(r.p, (q) => salida(q)?.etapa === 'precio').p;
    const s = salida(p)!;
    expect(s.rango).not.toBeNull();
    expect(s.interes).toBeGreaterThan(0);
    // Precio donde piden 1,5 veces lo ofrecido.
    const medio = (s.rango![0] + s.rango![1]) / 2;
    const precio = medio * Math.pow(s.interes! / 1.5, 1 / 3);
    expect(cobertura(s, precio)).toBeCloseTo(1.5, 5);
    const cajaFundador = p.fundador.caja;
    r = accion(p, { tipo: 'salidaPrecio', precio });
    expect(r.ok, r.mensaje).toBe(true);
    p = r.p;
    const e = empresasActivas(p)[0];
    const cot = e.financiamiento.cotizacion!;
    expect(cot).toBeTruthy();
    expect(e.financiamiento.salida).toBeNull();
    expect(e.financiamiento.series).toEqual([]);
    expect(e.financiamiento.convertibles).toEqual([]);
    expect(cot.recaudado).toBeGreaterThan(0);
    expect(cot.lockUpHasta).toBeGreaterThan(p.semana);
    expect(p.fundador.caja).toBeGreaterThan(cajaFundador); // vendió un 2%
    expect(controlFundador(p)).toBe(0);
    expect(invariantes(p)).toEqual([]);
    const pub = empresaPublicaDe(p, e)!;
    expect(pub.acciones).toBe(totalAcciones(e));
    // Vale lo que dice la bolsa.
    expect(valuacion(p, e).valor).toBe(Math.round(pub.precio * pub.acciones));
    // Un trimestre después hay resultados frente a lo esperado.
    const h = hasta(p, (q) => !!empresaPublicaDe(q, empresasActivas(q)[0])?.ultimoResultado, 14);
    expect(empresaPublicaDe(h.p, empresasActivas(h.p)[0])?.ultimoResultado).toBeTruthy();
    expect(h.sucesos.some((x) => x.titulo.startsWith('Resultados de'))).toBe(true);
    expect(h.p.logros.some((x) => x.id === 'salirBolsa')).toBe(true);
  });

  it('si nadie fija el precio, se cierra la ventana y vuelve a estar lista', () => {
    let p = cargar();
    p = accion(p, { tipo: 'salidaIniciar', salida: 'ipo', pais: 'US' }).p;
    p = hasta(p, (q) => salida(q)?.etapa === 'lista').p;
    p = accion(p, { tipo: 'salidaPresentar', bancoId: 'kettering', fraccionNueva: 0.15 }).p;
    p = hasta(p, (q) => salida(q)?.etapa === 'precio').p;
    const s = salida(p)!;
    // Un precio sin demanda se rechaza.
    expect(accion(p, { tipo: 'salidaPrecio', precio: s.rango![1] * 1.49 * Math.max(1, Math.cbrt(s.interes!)) }).ok).toBe(false);
    p = hasta(p, (q) => salida(q)?.etapa === 'lista').p;
    expect(salida(p)?.fracasos).toBe(1);
  });

  it('listado directo: sin plata nueva y sin bloqueo', () => {
    let p = cargar();
    const accAntes = totalAcciones(empresasActivas(p)[0]);
    p = accion(p, { tipo: 'salidaIniciar', salida: 'directo', pais: 'US' }).p;
    p = hasta(p, (q) => salida(q)?.etapa === 'lista').p;
    const r = accion(p, { tipo: 'salidaPresentar' });
    expect(r.ok, r.mensaje).toBe(true);
    p = hasta(r.p, (q) => !!empresasActivas(q)[0].financiamiento.cotizacion).p;
    const e = empresasActivas(p)[0];
    expect(e.financiamiento.cotizacion?.recaudado).toBe(0);
    expect(e.financiamiento.cotizacion?.lockUpHasta).toBe(e.financiamiento.cotizacion?.semana);
    expect(totalAcciones(e)).toBeGreaterThanOrEqual(accAntes);
    expect(invariantes(p)).toEqual([]);
  });

  it('SPAC: entra la plata que no se rescata y el patrocinador se queda con su parte', () => {
    let p = cargar();
    p = accion(p, { tipo: 'salidaIniciar', salida: 'spac', pais: 'US' }).p;
    p = hasta(p, (q) => salida(q)?.etapa === 'lista').p;
    const r = accion(p, { tipo: 'salidaPresentar', spacId: 'meridian-acq' });
    expect(r.ok, r.mensaje).toBe(true);
    expect(salida(r.p)?.etapa).toBe('fusion');
    expect(accion(r.p, { tipo: 'salidaCancelar' }).ok).toBe(false);
    p = hasta(r.p, (q) => !!empresasActivas(q)[0].financiamiento.cotizacion, 20).p;
    const e = empresasActivas(p)[0];
    expect(e.financiamiento.accionistas.some((a) => a.nombre.startsWith('Patrocinador de'))).toBe(true);
    expect(e.financiamiento.cotizacion!.recaudado).toBeGreaterThan(0);
    expect(invariantes(p)).toEqual([]);
  });

  it('cancelar una preparación deja todo como estaba (menos lo gastado)', () => {
    let p = cargar();
    p = accion(p, { tipo: 'salidaIniciar', salida: 'ipo', pais: 'US' }).p;
    p = hasta(p, () => false, 5).p;
    const r = accion(p, { tipo: 'salidaCancelar' });
    expect(r.ok).toBe(true);
    expect(salida(r.p)).toBeNull();
    expect(invariantes(hasta(r.p, () => false, 5).p)).toEqual([]);
  });
});
