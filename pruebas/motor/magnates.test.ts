// Los 100 magnates y el ranking: se crean, se ordenan, mueren y heredan, cambian de moneda, se guardan y se migran.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAGNATES } from '../../src/datos/magnates';
import { deserializar, migrar, serializar } from '../../src/guardado/formato';
import { fortuna, ranking, TAMANO_RANKING, tuFortuna } from '../../src/motor/magnates/magnates';
import { cambiarMoneda } from '../../src/motor/mundo/moneda';
import { avanzarSemana, nuevaPartida, patrimonioNeto } from '../../src/motor/simulacion';
import type { EstadoPartida } from '../../src/motor/tipos';

function partida(pais: 'AR' | 'US' = 'US', semilla = 'magnates'): EstadoPartida {
  return nuevaPartida({ semilla, nombre: 'Sam Prueba', pais, trasfondo: 'heredero' });
}

function avanzar(p: EstadoPartida, semanas: number): EstadoPartida {
  for (let i = 0; i < semanas; i++) p = avanzarSemana(p).estado;
  return p;
}

function sanos(p: EstadoPartida): void {
  for (const m of p.magnates!.lista) {
    expect(Number.isFinite(fortuna(p, m)), m.nombre).toBe(true);
    expect(Number.isFinite(m.diversificadoUSD) && m.diversificadoUSD >= 0, m.nombre).toBe(true);
    expect(m.deudaUSD >= 0, m.nombre).toBe(true);
    for (const t of m.empresas) if (t.tipo === 'bolsa') expect(t.parte > 0 && t.parte <= 1, m.nombre).toBe(true);
    for (const h of m.historial) expect(Number.isFinite(h)).toBe(true);
  }
}

describe('magnates', () => {
  it('se crean todos los de los datos, con fortunas razonables y el ranking ordenado', () => {
    const p = partida();
    const M = p.magnates!;
    expect(M.lista.length).toBe(MAGNATES.length);
    expect(new Set(M.lista.map((m) => m.nombre)).size).toBe(M.lista.length);
    sanos(p);
    const r = ranking(p, tuFortuna(p, patrimonioNeto(p)));
    expect(r.filas.length).toBe(TAMANO_RANKING);
    for (let i = 1; i < r.filas.length; i++) expect(r.filas[i - 1].fortuna).toBeGreaterThanOrEqual(r.filas[i].fortuna);
    // Arrancás afuera, con lo que falta para entrar a la vista.
    expect(r.tuPuesto).toBeNull();
    expect(r.faltaParaEntrar!).toBeGreaterThan(1000);
    // El primero tiene cientos de miles de millones; el 100, miles de millones.
    expect(r.filas[0].fortuna).toBeGreaterThan(100_000);
    expect(r.filas[TAMANO_RANKING - 1].fortuna).toBeGreaterThan(3_000);
  });

  it('con una fortuna enorme entrás al ranking y te avisan', () => {
    let p = partida('US', 'mag-rico');
    p.fundador.caja += 3_000_000_000_000; // 30 mil millones de dólares
    p.fundador.mes.cajaInicial += 3_000_000_000_000;
    p = avanzar(p, 5);
    expect(p.magnates!.tuPuesto).not.toBeNull();
    expect(p.magnates!.mejorPuesto).not.toBeNull();
    expect(p.noticias.some((n) => /ranking|más ricos/i.test(n.titulo))).toBe(true);
  });

  it('en dos años se mueven las fortunas, los muy viejos mueren y dejan herederos', () => {
    let p = partida('US', 'mag-vida');
    const viejos = p.magnates!.lista.slice(20, 30);
    for (const m of viejos) m.nacimiento = p.anioInicio - 104;
    const antes = p.magnates!.lista.slice(0, 5).map((m) => fortuna(p, m));
    p = avanzar(p, 104);
    sanos(p);
    const M = p.magnates!;
    const muertos = M.lista.filter((m) => viejos.some((v) => v.id === m.id) && m.estado === 'murio');
    expect(muertos.length).toBeGreaterThan(0);
    expect(M.lista.some((m) => m.origen === 'heredero' && m.vida.some((v) => /hered/i.test(v.texto)))).toBe(true);
    const despues = M.lista.slice(0, 5).map((m) => fortuna(p, m));
    expect(despues).not.toEqual(antes);
    expect(M.lista[0].historial.length).toBeGreaterThanOrEqual(7);
    expect(M.lista.filter((m) => m.estado === 'activo').length).toBeGreaterThanOrEqual(TAMANO_RANKING);
  });

  it('un cambio de moneda en Argentina no cambia las fortunas en dólares', () => {
    let p = partida('AR', 'mag-moneda');
    p = avanzar(p, 9);
    const ar = p.magnates!.lista.filter((m) => m.pais === 'AR');
    const antes = ar.map((m) => fortuna(p, m));
    cambiarMoneda(p, 'AR', 1000);
    const despues = ar.map((m) => fortuna(p, m));
    despues.forEach((f, i) => expect(f).toBeCloseTo(antes[i], 3));
    p = avanzar(p, 5);
    sanos(p);
    ar.forEach((m, i) => expect(fortuna(p, m)).toBeLessThan(antes[i] * 2));
  });

  it('guardar y cargar da lo mismo', () => {
    let p = partida('US', 'mag-guardar');
    p = avanzar(p, 30);
    const q = deserializar(serializar(p));
    expect(q.magnates).toEqual(p.magnates);
    const a = avanzar(p, 10);
    const b = avanzar(q, 10);
    expect(b.magnates).toEqual(a.magnates);
  });

  it('una partida vieja (formato 19) se migra con magnates', () => {
    const texto = readFileSync(join(__dirname, '../partidas/v19/saas-argentina-6-meses.json'), 'utf8');
    const datos = JSON.parse(texto);
    expect(datos.magnates).toBeUndefined();
    const p = deserializar(texto);
    expect(p.magnates!.lista.length).toBe(MAGNATES.length);
    expect(migrar(datos).version).toBe(p.version);
    sanos(p);
    const q = avanzar(p, 5);
    sanos(q);
  });
});
