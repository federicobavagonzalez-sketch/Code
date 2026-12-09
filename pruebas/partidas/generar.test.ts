// Genera las partidas de ejemplo de esta carpeta. No corre con los tests normales:
//   GENERAR_PARTIDAS=1 npx vitest run pruebas/partidas/generar.test.ts
// Rehacerlas solo cuando cambia el formato (y agregar la migración correspondiente).

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { serializar } from '../../src/guardado/formato';
import { aplicarEnEstado, avanzar } from '../../src/motor/simulacion';
import { decisionesIniciales, partidaCon } from '../ayudas';

const EJEMPLOS = [
  { archivo: 'saas-argentina-6-meses.json', rubro: 'saas', pais: 'AR', semanas: 26 },
  { archivo: 'climatizacion-argentina-1-anio.json', rubro: 'climatizacion', pais: 'AR', semanas: 52 },
  { archivo: 'restaurante-estados-unidos-9-meses.json', rubro: 'restaurante', pais: 'US', semanas: 39 },
] as const;

it.runIf(process.env.GENERAR_PARTIDAS === '1')('genera las partidas de ejemplo', () => {
  for (const ej of EJEMPLOS) {
    const p = partidaCon(ej.rubro, `ejemplo-${ej.rubro}`, ej.pais);
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    const final = avanzar(p, ej.semanas, false).estado;
    writeFileSync(join(__dirname, ej.archivo), serializar(final));
  }
});
