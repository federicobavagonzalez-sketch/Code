// Mecánicas propias de la educación: el colegio vive del calendario escolar (habilitación, inscripción con
// matrícula cobrada por adelantado, clases, cuotas mensuales) y crece por divisiones y aulas; los cursos online
// se graban una vez, se venden muchas veces y envejecen.

import { describe, expect, it } from 'vitest';
import { familiaDe } from '../../src/motor/familias';
import { alumnosTotales, demandaInscripcion } from '../../src/motor/familias/educacion';
import { aplicarEnEstado, nuevaPartida, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoEducacion } from '../../src/motor/tipos';
import { configEmpresa, decisionesIniciales, invariantes, partidaCon } from '../ayudas';

const fam = (p: ReturnType<typeof partidaCon>, accion: Record<string, unknown>) => aplicarEnEstado(p, { tipo: 'familia', empresaId: p.empresas[0].id, accion });

describe('colegio', () => {
  for (const pais of ['AR', 'US'] as const) {
    it(`${pais}: se habilita, inscribe con matrícula por adelantado, empieza las clases y el balance cierra`, () => {
      const p = partidaCon('colegio', `edu-col-${pais}`, pais, 'heredero');
      const e = p.empresas[0];
      const o = e.operacion as EstadoEducacion;
      for (const a of decisionesIniciales(p)) expect(aplicarEnEstado(p, a).ok).toBe(true);
      expect(o.abierto).toBe(false);
      let vioDiferido = false;
      for (let i = 0; i < 75 && !o.enClases; i++) {
        semanaEnEstado(p);
        expect(invariantes(p)).toEqual([]);
        if (e.libro.saldos.ingresosDiferidos < 0) vioDiferido = true;
      }
      // Antes de las clases, la matrícula cobrada es una deuda con las familias (todavía no se dio el servicio).
      expect(vioDiferido).toBe(true);
      expect(o.enClases).toBe(true);
      expect(alumnosTotales(o)).toBeGreaterThan(10);
      expect(o.matriculaDiferida).toBe(0);
      for (let i = 0; i < 8; i++) semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
      expect(e.libro.saldos.ventas).not.toBe(0);
      expect(familiaDe(e).metricas(p, e).length).toBeGreaterThan(5);
      expect(familiaDe(e).valuar(p, e).valor).toBeGreaterThanOrEqual(0);
    });
  }

  it('una cuota más cara que la de la zona atrae menos familias', () => {
    const p = partidaCon('colegio', 'edu-cuota', 'AR', 'heredero');
    const e = p.empresas[0];
    const antes = demandaInscripcion(p, e).parte;
    expect(fam(p, { tipo: 'cuotaFactor', factor: 1.5 }).ok).toBe(true);
    const despues = demandaInscripcion(p, e).parte;
    expect(despues).toBeLessThan(antes * 0.75);
  });

  it('no se abren más divisiones que aulas', () => {
    const p = partidaCon('colegio', 'edu-aulas', 'US', 'heredero');
    const o = p.empresas[0].operacion as EstadoEducacion;
    const r = fam(p, { tipo: 'divisiones', nivel: 'inicial', divisiones: 6 });
    expect(r.ok).toBe(false);
    expect(r.mensaje).toMatch(/aulas/);
    expect(o.divisiones.inicial).toBe(1);
    // Ampliar el edificio deja la obra en marcha.
    expect(fam(p, { tipo: 'ampliar', aulas: 4 }).ok).toBe(true);
    expect(o.aulasEnObra).toBe(4);
  });
});

describe('cursos online', () => {
  for (const pais of ['AR', 'US'] as const) {
    it(`${pais}: graba los cursos, los lanza, vende y el balance cierra`, () => {
      const p = partidaCon('cursosOnline', `edu-cur-${pais}`, pais);
      const e = p.empresas[0];
      const o = e.operacion as EstadoEducacion;
      for (const a of decisionesIniciales(p)) expect(aplicarEnEstado(p, a).ok).toBe(true);
      expect(o.cursos.every((c) => c.estado === 'produccion')).toBe(true);
      let vendidos = 0;
      for (let i = 0; i < 30; i++) {
        semanaEnEstado(p);
        expect(invariantes(p)).toEqual([]);
        vendidos += o.cursos.reduce((s, c) => s + c.ventasSemana, 0);
      }
      expect(o.cursos.filter((c) => c.estado === 'activo').length).toBeGreaterThanOrEqual(2);
      expect(vendidos).toBeGreaterThan(20);
      expect(familiaDe(e).metricas(p, e).length).toBeGreaterThan(4);
    });
  }

  it('un curso envejece si no se actualiza', () => {
    const p = partidaCon('cursosOnline', 'edu-vejez', 'US');
    const o = p.empresas[0].operacion as EstadoEducacion;
    for (let i = 0; i < 20; i++) semanaEnEstado(p);
    const c = o.cursos.find((x) => x.estado === 'activo')!;
    expect(c).toBeDefined();
    const cal = c.calidad;
    for (let i = 0; i < 26; i++) semanaEnEstado(p);
    expect(c.calidad).toBeLessThan(cal);
  });

  it('por suscripción, los alumnos pagan todos los meses', () => {
    const p = nuevaPartida({ semilla: 'edu-sus', nombre: 'Sam Prueba', pais: 'US', trasfondo: 'educador' });
    const r = aplicarEnEstado(p, { tipo: 'fundarEmpresa', config: configEmpresa(p, 'cursosOnline', 0.9, { modelo: 'suscripcion' }) });
    expect(r.ok).toBe(true);
    const o = p.empresas[0].operacion as EstadoEducacion;
    for (let i = 0; i < 30; i++) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
    }
    expect(o.suscriptores).toBeGreaterThan(0);
  });
});
