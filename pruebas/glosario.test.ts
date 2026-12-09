// Cada palabra subrayada de la interfaz (y cada métrica con "¿Qué es?") tiene su entrada en el glosario.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GLOSARIO } from '../src/datos/glosario';

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((x) => {
    const ruta = join(dir, x);
    return statSync(ruta).isDirectory() ? archivos(ruta) : /\.tsx?$/.test(x) ? [ruta] : [];
  });
}

describe('glosario', () => {
  it('no hay términos repetidos', () => {
    const ids = GLOSARIO.map((g) => g.id);
    expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([]);
  });

  it('todo término que se usa existe', () => {
    const ids = new Set(GLOSARIO.map((g) => g.id));
    const faltan: string[] = [];
    for (const ruta of [...archivos('src/interfaz'), ...archivos('src/motor')]) {
      const texto = readFileSync(ruta, 'utf8');
      for (const m of texto.matchAll(/(?:<Termino id=|termino[=:] ?)["']([a-z][a-zA-Z]*)["']/g)) if (!ids.has(m[1])) faltan.push(`${ruta}: ${m[1]}`);
    }
    expect(faltan).toEqual([]);
  });
});
