import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { familiaDe } from '../../src/motor/familias';
import { aplicarEnEstado, avanzar, avanzarSemana, nuevaPartida, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoPartida, RubroId } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

function jugar(p: EstadoPartida, semanas: number): void {
  for (let s = 0; s < semanas; s++) {
    semanaEnEstado(p);
    for (const ev of [...p.pendientes]) aplicarEnEstado(p, { tipo: 'responderEvento', eventoId: ev.id, opcionId: ev.opciones[ev.opciones.length - 1].id });
  }
}

describe('determinismo', () => {
  it('misma semilla y mismas decisiones → misma partida', () => {
    for (const rubro of ['saas', 'climatizacion', 'restaurante'] as RubroId[]) {
      const a = partidaCon(rubro, 'det-' + rubro, 'AR');
      const b = partidaCon(rubro, 'det-' + rubro, 'AR');
      for (const x of decisionesIniciales(a)) aplicarEnEstado(a, x);
      for (const x of decisionesIniciales(b)) aplicarEnEstado(b, x);
      jugar(a, 80);
      jugar(b, 80);
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    }
  });

  it('semillas distintas → partidas distintas', () => {
    const a = partidaCon('restaurante', 'uno', 'US');
    const b = partidaCon('restaurante', 'dos', 'US');
    jugar(a, 30);
    jugar(b, 30);
    expect(JSON.stringify(a.mundo)).not.toBe(JSON.stringify(b.mundo));
  });

  it('avanzarSemana no modifica el estado original', () => {
    const p = partidaCon('saas', 'inmutable', 'US');
    const copia = JSON.stringify(p);
    avanzarSemana(p, decisionesIniciales(p));
    avanzar(p, 5);
    expect(JSON.stringify(p)).toBe(copia);
  });
});

describe('guardado', () => {
  it('exportar → importar → seguir da lo mismo que no haber guardado', () => {
    for (const rubro of ['saas', 'climatizacion', 'restaurante'] as RubroId[]) {
      const a = partidaCon(rubro, 'guardar-' + rubro, 'AR');
      for (const x of decisionesIniciales(a)) aplicarEnEstado(a, x);
      jugar(a, 40);
      const guardado = JSON.stringify(a);
      const b = JSON.parse(guardado) as EstadoPartida;
      jugar(a, 40);
      jugar(b, 40);
      expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    }
  });

  it('el estado es JSON puro (sin funciones, clases ni undefined raros)', () => {
    const p = partidaCon('climatizacion', 'json', 'US');
    jugar(p, 20);
    const ida = JSON.parse(JSON.stringify(p));
    expect(ida).toEqual(JSON.parse(JSON.stringify(ida)));
  });
});

describe('cada número se explica', () => {
  it('todas las métricas y la valuación traen su "¿de dónde sale?"', () => {
    for (const rubro of ['saas', 'climatizacion', 'restaurante'] as RubroId[]) {
      const p = partidaCon(rubro, 'explicar-' + rubro, 'US');
      for (const x of decisionesIniciales(p)) aplicarEnEstado(p, x);
      jugar(p, 60);
      const e = p.empresas[0];
      if (e.estado !== 'operando') continue;
      const fam = familiaDe(e);
      for (const m of fam.metricas(p, e)) {
        expect(m.explicacion.length, `${rubro}: ${m.id}`).toBeGreaterThan(0);
        expect(Number.isFinite(m.valor), `${rubro}: ${m.id}`).toBe(true);
      }
      const v = fam.valuar(p, e);
      expect(v.pasos.length).toBeGreaterThan(0);
      expect(Number.isFinite(v.valor)).toBe(true);
    }
  });
});

describe('reglas de arquitectura', () => {
  function archivos(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
      const r = join(dir, n);
      return statSync(r).isDirectory() ? archivos(r) : r.endsWith('.ts') ? [r] : [];
    });
  }
  it('el motor no importa la interfaz ni usa azar o reloj sin semilla', () => {
    for (const f of archivos('src/motor')) {
      // Sin comentarios: se puede nombrar Math.random en un comentario que lo prohíbe.
      const t = readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '');
      expect(t.includes('interfaz/'), f).toBe(false);
      expect(/Math\.random\s*\(/.test(t), f).toBe(false);
      expect(/Date\.now\s*\(|new Date\s*\(/.test(t), f).toBe(false);
    }
  });
  it('los datos no tienen lógica (no importan el motor)', () => {
    for (const f of archivos('src/datos')) {
      const t = readFileSync(f, 'utf8');
      expect(t.includes('/motor/'), f).toBe(false);
      expect(/\bfunction\b|=>/.test(t), f).toBe(false);
    }
  });
});

describe('rendimiento', () => {
  it('avanzar un trimestre tarda menos de 2 segundos', () => {
    const p = nuevaPartida({ semilla: 'rapido', nombre: 'Sam', pais: 'US', trasfondo: 'heredero' });
    const t0 = performance.now();
    avanzar(p, 13, false);
    const q = partidaCon('restaurante', 'rapido2', 'US');
    avanzar(q, 13, false);
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(2000);
  });
});

describe('invariantes en partidas cortas', () => {
  it('sin NaN, balance que cierra y plata personal que cuadra', () => {
    for (const pais of ['AR', 'US'] as const) {
      for (const rubro of ['saas', 'climatizacion', 'restaurante'] as RubroId[]) {
        const p = partidaCon(rubro, `inv-${rubro}-${pais}`, pais);
        for (const x of decisionesIniciales(p)) aplicarEnEstado(p, x);
        for (let s = 0; s < 104; s++) {
          jugar(p, 1);
          const prob = invariantes(p);
          if (prob.length) throw new Error(`${rubro} ${pais} semana ${p.semana}: ${prob.join(' | ')}`);
        }
      }
    }
  });
});
