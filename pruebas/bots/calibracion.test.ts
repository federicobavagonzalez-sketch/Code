// Calibración: cada estrategia en cada rubro y país, 10 años, varias semillas. Imprime una tabla
// para mirar a ojo si los números tienen sentido. Correr con:
//   CALIBRAR=1 npx vitest run --config vitest.bots.config.ts pruebas/bots/calibracion.test.ts
// Filtros opcionales: RUBRO=saas PAIS=AR PERFIL=sensato ANIOS=10 SEMILLAS=3 TRASFONDO=heredero

import { it } from 'vitest';
import type { PaisId, RubroId } from '../../src/motor/tipos';
import { fila, jugarBot, TRASFONDO_POR_RUBRO } from './correr';
import { PERFILES } from './estrategias';

it.runIf(process.env.CALIBRAR === '1')('tabla de calibración', () => {
  const rubros = (process.env.RUBRO ? process.env.RUBRO.split(',') : ['saas', 'climatizacion', 'restaurante']) as RubroId[];
  const paises = (process.env.PAIS ? process.env.PAIS.split(',') : ['AR', 'US']) as PaisId[];
  const perfiles = PERFILES.filter((x) => !process.env.PERFIL || process.env.PERFIL.split(',').includes(x.nombre));
  const anios = Number(process.env.ANIOS ?? 10);
  const semillas = Number(process.env.SEMILLAS ?? 3);
  for (const rubro of rubros) {
    for (const pais of paises) {
      const lineas: string[] = [];
      for (const perfil of perfiles) {
        for (let i = 0; i < semillas; i++) {
          const detalle: string[] | undefined = process.env.DETALLE ? [] : undefined;
          const r = jugarBot(perfil, rubro, pais, `${process.env.PREFIJO ?? 's'}${i}`, anios, process.env.TRASFONDO ?? TRASFONDO_POR_RUBRO[rubro], detalle);
          lineas.push(fila(r) + (r.problemas.length ? `  ⚠ ${r.problemas[0]}` : ''));
          if (detalle) lineas.push(...detalle.map((x) => '    ' + x), ...r.primerosRechazos.map((x) => '    X ' + x));
        }
      }
      console.log(`\n=== ${rubro} ${pais} (${anios} años)\n${lineas.join('\n')}`);
    }
  }
});
