// La vida de tu empresa en la bolsa: vender tus acciones (bloqueo y ventanas), recompra, emisión, split, proyección,
// voto múltiple, activistas y la bolsa que te saca. Se bajan requisitos y costos para usar una partida de ejemplo chica.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BANCOS_COLOCADORES, SALIDA_BOLSA } from '../../src/datos/salidaBolsa';
import { maximoRecompra, simularVenta, ventanaVenta } from '../../src/motor/bolsa/cotizada';
import { cobertura, empresaPublicaDe } from '../../src/motor/bolsa/salida';
import { empresasActivas } from '../../src/motor/contexto';
import { porcentajeFundador, totalAcciones } from '../../src/motor/empresa/accionistas';
import { votacionDespido } from '../../src/motor/financiamiento/directorio';
import { votosFundador } from '../../src/motor/financiamiento/capital';
import { aplicarAccion, avanzarSemana } from '../../src/motor/simulacion';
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
    D.valorMinimoCotizarUSD = 0;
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

const empresa = (p: EstadoPartida) => empresasActivas(p)[0];
const cot = (p: EstadoPartida) => empresa(p).financiamiento.cotizacion;
const pub = (p: EstadoPartida) => empresaPublicaDe(p, empresa(p))!;

/** Sale a bolsa con bancos (con o sin voto múltiple). */
function salirConBancos(votoMultiple = false): EstadoPartida {
  let p = cargar();
  p = accion(p, { tipo: 'salidaIniciar', salida: 'ipo', pais: 'US' }).p;
  p = hasta(p, (q) => empresa(q).financiamiento.salida?.etapa === 'lista').p;
  const r = accion(p, { tipo: 'salidaPresentar', bancoId: 'baywater', fraccionNueva: 0.2, fraccionFundador: 0, votoMultiple });
  expect(r.ok, r.mensaje).toBe(true);
  p = hasta(r.p, (q) => empresa(q).financiamiento.salida?.etapa === 'precio').p;
  const s = empresa(p).financiamiento.salida!;
  const medio = (s.rango![0] + s.rango![1]) / 2;
  let precio = s.rango![0] * 0.7;
  for (const x of [s.rango![1], medio, s.rango![0], s.rango![0] * 0.7]) if (cobertura(s, x) >= 1.2) { precio = x; break; }
  const f = accion(p, { tipo: 'salidaPrecio', precio });
  expect(f.ok, f.mensaje).toBe(true);
  return f.p;
}

describe('vida en la bolsa', () => {
  it('vender tus acciones: bloqueo, ventana, impacto en el precio e impuesto', () => {
    let p = salirConBancos();
    expect(ventanaVenta(p, empresa(p)).abierta).toBe(false);
    expect(accion(p, { tipo: 'bolsaVender', parte: 0.1 }).ok).toBe(false);
    p = hasta(p, (q) => q.semana >= cot(q)!.lockUpHasta && ventanaVenta(q, empresa(q)).abierta, 60).p;
    expect(ventanaVenta(p, empresa(p)).abierta).toBe(true);
    const sim = simularVenta(p, empresa(p), 0.2)!;
    expect(sim.neto).toBeGreaterThan(0);
    expect(sim.neto).toBeLessThan(sim.bruto);
    const parteAntes = porcentajeFundador(empresa(p));
    const precioAntes = pub(p).precio;
    const cajaAntes = p.fundador.caja;
    const r = accion(p, { tipo: 'bolsaVender', parte: 0.2 });
    expect(r.ok, r.mensaje).toBe(true);
    expect(porcentajeFundador(empresa(r.p))).toBeLessThan(parteAntes);
    expect(pub(r.p).precio).toBeLessThan(precioAntes);
    expect(r.p.fundador.caja - cajaAntes).toBe(sim.neto);
    expect(invariantes(r.p)).toEqual([]);
  });

  it('recompra, emisión, split y proyección', () => {
    let p = salirConBancos();
    const e = empresa(p);
    // Recompra: menos acciones, más parte tuya, sale caja.
    const max = maximoRecompra(e);
    expect(max).toBeGreaterThan(0);
    const acc0 = totalAcciones(e);
    const parte0 = porcentajeFundador(e);
    const caja0 = e.libro.saldos.caja;
    let r = accion(p, { tipo: 'bolsaRecompra', monto: Math.round(max / 2) });
    expect(r.ok, r.mensaje).toBe(true);
    p = r.p;
    expect(totalAcciones(empresa(p))).toBeLessThan(acc0);
    expect(porcentajeFundador(empresa(p))).toBeGreaterThan(parte0);
    expect(empresa(p).libro.saldos.caja).toBeLessThan(caja0);
    expect(accion(p, { tipo: 'bolsaRecompra', monto: max * 10 }).ok).toBe(false);
    // Emisión: entra plata, más acciones, baja tu parte.
    const caja1 = empresa(p).libro.saldos.caja;
    const parte1 = porcentajeFundador(empresa(p));
    r = accion(p, { tipo: 'bolsaEmitir', fraccion: 0.1 });
    expect(r.ok, r.mensaje).toBe(true);
    p = r.p;
    expect(empresa(p).libro.saldos.caja).toBeGreaterThan(caja1);
    expect(porcentajeFundador(empresa(p))).toBeCloseTo(parte1 * 0.9, 3);
    // Split: el precio se divide, lo que vale la empresa casi no cambia.
    const cap0 = pub(p).precio * pub(p).acciones;
    r = accion(p, { tipo: 'bolsaSplit', factor: 2 });
    expect(r.ok, r.mensaje).toBe(true);
    p = r.p;
    expect(pub(p).precio * pub(p).acciones / cap0).toBeCloseTo(1.01, 2);
    expect(cot(p)!.factorAcciones).toBe(2);
    // El fin de mes no deshace el split (las acciones de la bolsa son las de la tabla por el factor).
    p = hasta(p, () => false, 5).p;
    expect(pub(p).acciones).toBe(totalAcciones(empresa(p)) * 2);
    // Proyección: optimista sube lo esperado y el precio; no se puede cambiar seguido.
    const esp = pub(p).esperado;
    r = accion(p, { tipo: 'bolsaGuia', guia: 'optimista' });
    expect(r.ok, r.mensaje).toBe(true);
    expect(pub(r.p).esperado).toBeGreaterThan(esp);
    expect(accion(r.p, { tipo: 'bolsaGuia', guia: 'prudente' }).ok).toBe(false);
    expect(invariantes(r.p)).toEqual([]);
  });

  it('voto múltiple: más votos que acciones y el directorio no te puede echar', () => {
    const p = salirConBancos(true);
    const e = empresa(p);
    expect(cot(p)!.votoMultiple).toBe(10);
    expect(votosFundador(e)).toBeGreaterThan(porcentajeFundador(e));
    if (votosFundador(e) > 0.5) {
      e.financiamiento.directorio.confianza = 0;
      expect(votacionDespido(p, e).echan).toBe(false);
    }
    expect(pub(p).descuento).toBeGreaterThan(0);
  });

  it('activista: llega, pide algo y se resuelve en la asamblea', () => {
    let p = salirConBancos();
    // Se fuerza la llegada: caída fuerte desde el máximo y mucha caja.
    p = hasta(p, (q) => q.semana - cot(q)!.semana >= 27, 30).p;
    let llego = false;
    for (let i = 0; i < 40 && !llego; i++) {
      cot(p)!.maximo = pub(p).precio * 3;
      p = avanzarSemana(p).estado;
      llego = !!cot(p)?.activista;
    }
    expect(llego).toBe(true);
    const r = accion(p, { tipo: 'bolsaActivista', respuesta: 'pelear' });
    expect(r.ok, r.mensaje).toBe(true);
    p = hasta(r.p, (q) => !cot(q)?.activista, 12).p;
    expect(cot(p)?.activista ?? null).toBeNull();
    expect(invariantes(p)).toEqual([]);
  });

  it('la bolsa te saca si la acción vale menos del mínimo y no corregís', () => {
    let p = salirConBancos();
    SALIDA_BOLSA.US.precioMinimoUSD = 1e6;
    const r = hasta(p, (q) => !cot(q), 40);
    p = r.p;
    expect(cot(p)).toBeNull();
    expect(r.sucesos.some((s) => s.titulo.startsWith('Aviso de la'))).toBe(true);
    const x = p.bolsa.empresas.find((b) => b.empresaId === empresa(p).id)!;
    expect(x.estado).toBe('retirada');
    // Sigue como empresa privada y sin costos de cotizar.
    p = hasta(p, () => false, 6).p;
    expect(empresa(p).estado).toBe('operando');
  });
});
