// Bots jugando 30 años: cada estrategia en los 14 rubros, los dos países y varias semillas y
// trasfondos (ver treinta.ts). Correr con: npm run bots  (tarda bastante: conviene repartir los rubros
// entre varias terminales con RUBROS=...).
import { describe, it } from 'vitest';
import { RUBROS } from '../../src/motor/contexto';
import type { RubroId } from '../../src/motor/tipos';
import type { ResultadoBot } from './correr';
import { probarQueNingunaDomina, probarRubro } from './treinta';

describe('bots: 30 años', () => {
  const todos: ResultadoBot[] = [];
  // RUBROS=marcaOnline,ropa para probar solo algunos; sin nada, los 14.
  const rubros = (process.env.RUBROS ? process.env.RUBROS.split(',') : Object.keys(RUBROS)) as RubroId[];
  for (const rubro of rubros) {
    it(`${rubro}: reglas, números con sentido, se puede ganar y perder`, () => {
      todos.push(...probarRubro(rubro));
    });
  }
  it('ninguna estrategia gana siempre', () => probarQueNingunaDomina(todos));
});
