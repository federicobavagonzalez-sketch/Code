// Mecánicas propias de los centros médicos y laboratorios: obra y habilitación antes de atender, seguros que
// pagan menos y tarde, médicos por prestación que cobran un porcentaje, comodato que encarece los reactivos,
// lo que se deriva y los eventos del rubro.

import { describe, expect, it } from 'vitest';
import { EVENTOS_SALUD } from '../../src/datos/eventos/salud';
import { familiaDe } from '../../src/motor/familias';
import { capacidad, costoInsumo, datosEquipo, precioPara, prestacion } from '../../src/motor/familias/salud';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import { crearAzar } from '../../src/motor/nucleo/azar';
import type { EstadoSalud } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

describe('centros médicos y laboratorios', () => {
  for (const rubro of ['centroMedico', 'laboratorio'] as const) {
    for (const pais of ['US', 'AR'] as const) {
      it(`${rubro} ${pais}: obra, habilitación, pacientes, cobro a los seguros y balance que cierra todas las semanas`, () => {
        const p = partidaCon(rubro, `salud-${rubro}-${pais}`, pais, 'medico', 0.9);
        const e = p.empresas[0];
        const o = e.operacion as EstadoSalud;
        for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
        // Antes de abrir no se atiende a nadie.
        expect(o.sedes[0].estado).not.toBe('abierta');
        let atendidas = 0;
        for (let i = 0; i < 40; i++) {
          semanaEnEstado(p);
          expect(invariantes(p)).toEqual([]);
          if (o.sedes[0].estado !== 'abierta') expect(Object.values(o.semana.porPrestacion).reduce((s, x) => s + x.atendidas, 0)).toBe(0);
          atendidas += Object.values(o.semana.porPrestacion).reduce((s, x) => s + x.atendidas, 0);
        }
        expect(o.sedes[0].estado).toBe('abierta');
        expect(atendidas).toBeGreaterThan(100);
        expect(e.primeraVenta).not.toBeNull();
        // Los seguros pagan después: hay plata por cobrar.
        expect(e.libro.saldos.cuentasPorCobrar).toBeGreaterThan(0);
        expect(o.meses.some((m) => m.porPagador.seguros > 0)).toBe(true);
      });
    }
  }

  it('un seguro paga menos que un particular; con acreditación paga un poco más', () => {
    const p = partidaCon('centroMedico', 'salud-arancel', 'US', 'medico', 0.9);
    const e = p.empresas[0];
    const o = e.operacion as EstadoSalud;
    const pr = prestacion(e, 'clinica');
    expect(precioPara(p, e, o, pr, 'estado')).toBeLessThan(precioPara(p, e, o, pr, 'particular'));
    const antes = precioPara(p, e, o, pr, 'seguros');
    o.acreditacion = { estado: 'vigente', semanasRestantes: 0 };
    expect(precioPara(p, e, o, pr, 'seguros')).toBeGreaterThan(antes);
  });

  it('en comodato no se paga el equipo, pero cada reactivo sale más caro', () => {
    const p = partidaCon('laboratorio', 'salud-comodato', 'US', 'medico', 0.9);
    const e = p.empresas[0];
    const o = e.operacion as EstadoSalud;
    const pr = prestacion(e, 'rutina');
    const eq = o.equipos.find((x) => x.tipo === 'autoanalizador')!;
    eq.semanasRestantes = 0;
    eq.comodato = true;
    const prestado = costoInsumo(p, e, o, pr);
    eq.comodato = false;
    const propio = costoInsumo(p, e, o, pr);
    expect(prestado).toBeGreaterThan(propio * 1.2);
    expect(datosEquipo(e, 'autoanalizador').comodato).toBeGreaterThan(0);
    // Pedir otro equipo en comodato no saca plata de la caja.
    const caja = e.libro.saldos.caja;
    const r = aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'equipo', equipo: 'inmunoensayo', modo: 'comodato' } });
    expect(r.ok).toBe(true);
    expect(e.libro.saldos.caja).toBe(caja);
  });

  it('más médicos por prestación dan más horas de atención', () => {
    const p = partidaCon('centroMedico', 'salud-medicos', 'US', 'medico', 0.9);
    const e = p.empresas[0];
    const o = e.operacion as EstadoSalud;
    for (let i = 0; i < 16; i++) semanaEnEstado(p);
    const antes = capacidad(p, e, o).horasMedicoTotal;
    o.prestadores.cardiologia = { cantidad: 2, objetivo: 2, semanasBusqueda: 0, ingresoMes: 0 };
    expect(capacidad(p, e, o).horasMedicoTotal).toBeGreaterThan(antes);
  });

  it('los eventos de salud tienen efectos que la familia entiende', () => {
    const p = partidaCon('centroMedico', 'salud-eventos', 'US', 'medico', 0.9);
    const e = p.empresas[0];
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
    for (const ev of EVENTOS_SALUD) {
      recorrer(ev.efectos ?? []);
      for (const op of ev.opciones ?? []) recorrer(op.efectos);
    }
    for (const ef of efectos) expect(() => fam.efectoEvento(p, e, ef, 1, az)).not.toThrow();
    expect(invariantes(p)).toEqual([]);
  });
});
