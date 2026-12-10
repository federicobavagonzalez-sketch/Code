// Prueba de humo: cada rubro, en cada país, juega 5 años con decisiones razonables sin romper
// ninguna regla (balance que cierra, sin NaN, sin plata de la nada).

import { describe, expect, it } from 'vitest';
import { RUBROS } from '../src/motor/contexto';
import { semanaEnEstado, aplicarEnEstado } from '../src/motor/simulacion';
import type { PaisId, RubroId } from '../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon, resumenAnual } from './ayudas';

const TODOS = Object.keys(RUBROS) as RubroId[];
const PAISES: PaisId[] = ['AR', 'US'];

describe('prueba de humo: 5 años por rubro y país', () => {
  for (const rubro of TODOS) {
    for (const pais of PAISES) {
      it(`${rubro} en ${pais}`, () => {
        const p = partidaCon(rubro, `humo-${rubro}-${pais}`, pais, 'heredero');
        for (const a of decisionesIniciales(p)) {
          const r = aplicarEnEstado(p, a);
          expect(r.ok, r.mensaje).toBe(true);
        }
        const lineas: string[] = [];
        for (let s = 0; s < 52 * 5; s++) {
          semanaEnEstado(p);
          // Responder eventos pendientes con la primera opción.
          for (const ev of [...p.pendientes]) aplicarEnEstado(p, { tipo: 'responderEvento', eventoId: ev.id, opcionId: ev.opciones[0].id });
          const prob = invariantes(p);
          if (prob.length > 0) throw new Error(`Semana ${p.semana}: ${prob.slice(0, 5).join(' | ')}`);
          if (p.semana % 52 === 0) lineas.push(resumenAnual(p));
        }
        console.log(`\n${rubro} ${pais}\n${lineas.join('\n')}`);
      });
    }
  }
});
