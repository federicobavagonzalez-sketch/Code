// Partidas largas: cada estrategia juega 30 años en varias semillas, países y trasfondos.
// Lo que se controla (lo pide el diseño):
//  - ninguna regla rota en ninguna semana (balance que cierra, sin NaN, sin plata de la nada);
//  - números con sentido (nada infinito ni absurdo);
//  - ninguna estrategia gana siempre;
//  - se puede perder (hay quiebras) y se puede ganar (alguien hace crecer su patrimonio);
//  - las trampas no dan ventaja.

import { expect } from 'vitest';
import type { PaisId, RubroId } from '../../src/motor/tipos';
import { fila, jugarBot, TRASFONDO_POR_RUBRO, type ResultadoBot } from './correr';
import { PERFILES } from './estrategias';

const PAISES_PRUEBA: PaisId[] = ['AR', 'US'];

/** Trasfondos que se van alternando entre semillas: el del rubro, uno con plata, uno sin nada y uno con deudas. */
export function trasfondoDe(rubro: RubroId, i: number): string {
  const lista = [TRASFONDO_POR_RUBRO[rubro], 'heredero', 'facultad', TRASFONDO_POR_RUBRO[rubro], 'fundio'];
  return lista[i % lista.length];
}

/** Quiénes terminaron más ricos en una partida (si empatan, comparten el punto). */
function mejores(celda: ResultadoBot[]): ResultadoBot[] {
  const max = Math.max(...celda.map((r) => r.patrimonioUSD));
  return celda.filter((r) => r.patrimonioUSD >= max - Math.max(1, Math.abs(max) * 0.001));
}

function mediana(xs: number[]): number {
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

export const ANIOS = Number(process.env.ANIOS ?? 30);
export const SEMILLAS = Number(process.env.SEMILLAS ?? 6);

export function probarRubro(rubro: RubroId): ResultadoBot[] {
  const anios = ANIOS;
  const semillas = SEMILLAS;
  const resultados: ResultadoBot[] = [];
  const t0 = performance.now();
  for (const pais of PAISES_PRUEBA) {
    for (let i = 0; i < semillas; i++) {
      for (const perfil of PERFILES) resultados.push(jugarBot(perfil, rubro, pais, `t${i}`, anios, trasfondoDe(rubro, i)));
    }
  }

  // Tabla para mirar a ojo (se ve con --reporter=verbose).
  const lineas = resultados.map((r) => `${r.pais} ${trasfondoDe(rubro, Number(r.semilla.slice(1))).padEnd(12)} ${fila(r)}`);
  console.log(`\n=== ${rubro}: ${resultados.length} partidas de ${anios} años en ${Math.round((performance.now() - t0) / 1000)} s\n${lineas.join('\n')}`);

  // 1) Ninguna regla rota.
  const rotas = resultados.filter((r) => r.problemas.length > 0).map((r) => `${r.perfil} ${r.pais} ${r.semilla}: ${r.problemas[0]}`);
  expect(rotas).toEqual([]);

  // 2) Números con sentido: finitos y en una escala creíble. Con la bolsa (Fase 4), un éxito enorme puede valer miles
  // de millones (una empresa de delivery que vende US$ 4.000 millones por año); más de US$ 20.000 millones en 30 años
  // ya sería absurdo.
  for (const r of resultados) {
    expect(Number.isFinite(r.patrimonioUSD), `${r.perfil} ${r.pais} ${r.semilla}`).toBe(true);
    expect(Number.isFinite(r.maximoUSD)).toBe(true);
    expect(r.maximoUSD, `${r.perfil} ${r.pais} ${r.semilla}: patrimonio absurdo`).toBeLessThan(2e10);
    expect(r.patrimonioUSD, `${r.perfil} ${r.pais} ${r.semilla}: deuda personal absurda`).toBeGreaterThan(-5e6);
  }

  // 3) Ninguna estrategia gana siempre: en cada partida (país y semilla) se mira quién terminó más rico.
  const ganadores = new Map<string, number>();
  let celdas = 0;
  for (const pais of PAISES_PRUEBA) {
    for (let i = 0; i < semillas; i++) {
      const celda = resultados.filter((r) => r.pais === pais && r.semilla === `t${i}`);
      const m = mejores(celda);
      for (const r of m) ganadores.set(r.perfil, (ganadores.get(r.perfil) ?? 0) + 1 / m.length);
      celdas++;
    }
  }
  console.log(`Quién terminó más rico (${rubro}): ${[...ganadores].map(([k, v]) => `${k} ${Math.round(v * 10) / 10}/${celdas}`).join(', ')}`);
  for (const [perfil, n] of ganadores) expect(n, `${perfil} gana en todas las partidas de ${rubro}`).toBeLessThan(celdas);

  // 4) Se puede perder y se puede ganar.
  const quiebras = resultados.reduce((s, r) => s + r.quiebras, 0);
  expect(quiebras, 'nadie quebró nunca').toBeGreaterThan(0);
  const crecieron = resultados.filter((r) => r.maximoUSD > Math.max(200_000, r.patrimonioInicialUSD * 3));
  expect(crecieron.length, 'nadie logró hacer crecer su patrimonio').toBeGreaterThan(0);

  // 5) Las trampas se rechazan y no dan ventaja frente a jugar normal.
  const tramposos = resultados.filter((r) => r.perfil === 'tramposo');
  expect(tramposos.reduce((s, r) => s + r.trampasProbadas, 0), 'no se probó ninguna trampa').toBeGreaterThan(0);
  expect([...new Set(tramposos.flatMap((r) => r.trampasAceptadas))], 'trampas que el juego aceptó').toEqual([]);
  const medTramposo = mediana(tramposos.map((r) => r.patrimonioUSD));
  const sensatos = resultados.filter((r) => r.perfil === 'sensato');
  const medSensato = mediana(sensatos.map((r) => r.patrimonioUSD));
  const mejor = (a: number, b: number) => a > Math.max(b * 1.5, b + 100_000);
  // (en rubros donde casi todo termina en nada o en muchísimo, como la biotecnología, la mediana es casi azar: la
  // ventaja tiene que verse también partida contra partida, con el mismo país y la misma semilla)
  const parejas = tramposos.map((t) => sensatos.find((x) => x.pais === t.pais && x.semilla === t.semilla)).filter((x) => x != null);
  const ganaTramposo = tramposos.filter((t) => {
    const x = sensatos.find((y) => y.pais === t.pais && y.semilla === t.semilla);
    return x != null && mejor(t.patrimonioUSD, x.patrimonioUSD);
  }).length;
  const conviene = mejor(medTramposo, medSensato) && ganaTramposo > parejas.length / 2;
  expect(conviene, `hacer trampa conviene (mediana ${Math.round(medTramposo)} contra ${Math.round(medSensato)}; gana en ${ganaTramposo} de ${parejas.length} partidas)`).toBe(false);
  return resultados;
}

/** Entre todos los rubros: ninguna estrategia termina primera en la mayoría de las partidas. */
export function probarQueNingunaDomina(resultados: ResultadoBot[]): void {
  const celdas = new Map<string, ResultadoBot[]>();
  for (const r of resultados) {
    const k = `${r.rubro} ${r.pais} ${r.semilla}`;
    celdas.set(k, [...(celdas.get(k) ?? []), r]);
  }
  const ganadores = new Map<string, number>();
  for (const c of celdas.values()) {
    const m = mejores(c);
    for (const r of m) ganadores.set(r.perfil, (ganadores.get(r.perfil) ?? 0) + 1 / m.length);
  }
  const total = celdas.size;
  // Cuántas veces usaron las compras y ventas de empresas (Fase 6).
  const usos = new Map<string, number>();
  for (const r of resultados) for (const [k, v] of Object.entries(r.usos)) if (k.startsWith('comprarEmpresa') || k.startsWith('oferta/')) usos.set(k, (usos.get(k) ?? 0) + v);
  console.log(`\nCompras y ventas de empresas: ${[...usos].sort().map(([k, v]) => `${k} ${v}`).join(', ') || 'ninguna'}`);
  console.log(`\nQuién terminó más rico, en las ${total} partidas: ${[...ganadores].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v * 10) / 10}`).join(', ')}`);
  for (const [perfil, n] of ganadores) expect(n / total, `${perfil} gana demasiado seguido`).toBeLessThanOrEqual(0.5);
}
