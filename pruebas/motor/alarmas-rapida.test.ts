// Mecánicas propias de alarmas (vender cartera) y comida rápida (franquicias).

import { describe, expect, it } from 'vitest';
import { descuadre } from '../../src/motor/contabilidad/libro';
import { ofertaCartera, totalCuentas } from '../../src/motor/familias/hogar-alarmas';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoAlarmas, EstadoRapida } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

describe('alarmas: vender parte de la cartera', () => {
  it('entra la plata, se van abonados y equipos, y el balance cierra', () => {
    const p = partidaCon('alarmas', 'cartera-1', 'US');
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    const e = p.empresas[0];
    const o = e.operacion as EstadoAlarmas;
    for (let i = 0; i < 70 && totalCuentas(o) < 120; i++) semanaEnEstado(p);
    expect(totalCuentas(o)).toBeGreaterThanOrEqual(120);
    // Muy poco: no hay compradores.
    expect(aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'venderCartera', fraccion: 0.05 } }).ok).toBe(false);
    const antes = { cuentas: totalCuentas(o), caja: e.libro.saldos.caja, fijo: e.libro.saldos.activoFijo };
    const of = ofertaCartera(p, e, 0.5);
    expect(of.multiplo).toBeGreaterThan(15);
    expect(of.multiplo).toBeLessThan(40);
    const r = aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'venderCartera', fraccion: 0.5 } });
    expect(r.ok).toBe(true);
    expect(e.libro.saldos.caja - antes.caja).toBe(of.precio);
    expect(totalCuentas(o)).toBeLessThan(antes.cuentas * 0.55);
    expect(e.libro.saldos.activoFijo).toBeLessThan(antes.fijo);
    expect(descuadre(e.libro)).toBe(0);
    for (let i = 0; i < 8; i++) semanaEnEstado(p);
    expect(invariantes(p)).toEqual([]);
  });
});

describe('comida rápida: franquicias', () => {
  it('con dos locales probados se escribe el manual, se venden franquicias y entran regalías', () => {
    const p = partidaCon('comidaRapida', 'franquicia-1', 'US', 'heredero', 0.95);
    const e = p.empresas[0];
    const o = e.operacion as EstadoRapida;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    // Sin locales probados no se puede franquiciar.
    expect(aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'manualFranquicia' } }).ok).toBe(false);
    for (let i = 0; i < 30; i++) semanaEnEstado(p);
    // Con el primer local andando, una cocina solo para delivery (con un préstamo si hace falta).
    aplicarEnEstado(p, { tipo: 'pedirPrestamo', empresaId: e.id, monto: 8_000_000, plazoMeses: 36, garantiaPersonal: true });
    const abrir = aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'abrirLocal', ciudadId: e.ciudad, ubicacion: 'barrio', formato: 'soloDelivery' } });
    expect(abrir.ok, abrir.mensaje).toBe(true);
    let manual = { ok: false, mensaje: '' };
    for (let i = 0; i < 80 && !manual.ok && e.estado === 'operando'; i++) {
      semanaEnEstado(p);
      if (o.locales.every((l) => l.estado === 'abierto' && p.semana - l.semanaApertura >= 26)) manual = aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'manualFranquicia' } });
    }
    expect(manual.ok, manual.mensaje).toBe(true);
    for (let i = 0; i < 25; i++) semanaEnEstado(p);
    expect(o.franquicias.manual).toBe('listo');
    expect(aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'franquicias', abiertas: true } }).ok).toBe(true);
    for (let i = 0; i < 104 && e.estado === 'operando'; i++) semanaEnEstado(p);
    expect(e.estado).toBe('operando');
    expect(o.franquicias.locales.length).toBeGreaterThan(0);
    expect(o.meses.reduce((s, m) => s + m.regalias, 0)).toBeGreaterThan(0);
    expect(invariantes(p)).toEqual([]);
  });
});
