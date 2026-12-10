// Bots jugando 30 años: cada estrategia en los tres rubros, los dos países y varias semillas y
// trasfondos (ver treinta.ts). Correr con: npm run bots  (tarda unos minutos).
import { describe, it } from 'vitest';
import type { RubroId } from '../../src/motor/tipos';
import type { ResultadoBot } from './correr';
import { probarQueNingunaDomina, probarRubro } from './treinta';

describe('bots: 30 años', () => {
  const todos: ResultadoBot[] = [];
  // RUBROS=marcaOnline,ropa para probar solo algunos (la parte 7 de la Fase 3 suma los 14 rubros por defecto).
  const rubros = (process.env.RUBROS ? process.env.RUBROS.split(',') : ['saas', 'climatizacion', 'restaurante']) as RubroId[];
  for (const rubro of rubros) {
    it(`${rubro}: reglas, números con sentido, se puede ganar y perder`, () => {
      todos.push(...probarRubro(rubro));
    });
  }
  it('ninguna estrategia gana siempre', () => probarQueNingunaDomina(todos));
});
