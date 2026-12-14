// Guardado: exportar → importar → seguir jugando tiene que dar exactamente lo mismo,
// las partidas de ejemplo tienen que abrir, y el mecanismo de migraciones tiene que funcionar.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deserializar, ErrorGuardado, exportarTexto, importarTexto, migrar, serializar } from '../src/guardado/formato';
import { RUBROS } from '../src/motor/contexto';
import { aplicarEnEstado, avanzar } from '../src/motor/simulacion';
import { VERSION_FORMATO, type RubroId } from '../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from './ayudas';

function jugada(rubro: RubroId, semilla: string, pais: 'AR' | 'US', semanas: number) {
  const p = partidaCon(rubro, semilla, pais);
  for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
  return avanzar(p, semanas, false).estado;
}

describe('guardado', () => {
  it('serializar → deserializar → seguir da lo mismo que no haber guardado', () => {
    const p = jugada('restaurante', 'guardar-1', 'AR', 20);
    const copia = deserializar(serializar(p));
    expect(copia).toEqual(p);
    const a = avanzar(p, 26, false).estado;
    const b = avanzar(copia, 26, false).estado;
    expect(serializar(b)).toBe(serializar(a));
  });

  it('exportar a texto (comprimido) e importar devuelve la misma partida', async () => {
    const p = jugada('saas', 'guardar-2', 'US', 12);
    const texto = await exportarTexto(p);
    expect(texto.length).toBeLessThan(serializar(p).length);
    const q = await importarTexto(texto);
    expect(q).toEqual(p);
    // Y también acepta el JSON plano (por si alguien guardó el archivo sin comprimir).
    expect(await importarTexto(serializar(p))).toEqual(p);
    // Seguir jugando desde lo importado da igual que seguir desde el original.
    expect(serializar(avanzar(q, 13, false).estado)).toBe(serializar(avanzar(p, 13, false).estado));
  });

  it('los 14 rubros se guardan y siguen igual, en los dos países', () => {
    for (const rubro of Object.keys(RUBROS) as RubroId[]) {
      const p = jugada(rubro, `guardar-${rubro}`, rubro.length % 2 ? 'AR' : 'US', 30);
      expect(p.empresas.length, rubro).toBe(1);
      const copia = deserializar(serializar(p));
      expect(copia, rubro).toEqual(p);
      expect(serializar(avanzar(copia, 20, false).estado), rubro).toBe(serializar(avanzar(p, 20, false).estado));
    }
  });

  it('rechaza archivos que no son partidas, con un mensaje entendible', async () => {
    await expect(importarTexto('hola')).rejects.toBeInstanceOf(ErrorGuardado);
    await expect(importarTexto('{"formato":"otro"}')).rejects.toBeInstanceOf(ErrorGuardado);
    await expect(importarTexto('CAPITALIST1:esto-no-es-base64')).rejects.toBeInstanceOf(ErrorGuardado);
  });

  it('migra partidas viejas paso a paso y rechaza las de versiones más nuevas', () => {
    const migraciones = {
      1: (x: Record<string, unknown>) => ({ ...x, campoNuevo: 'agregado en la 2' }),
      2: (x: Record<string, unknown>) => ({ ...x, otro: (x.campoNuevo as string).length }),
    };
    const vieja = { formato: 'capitalist', version: 1, dato: 7 };
    const nueva = migrar(vieja, 3, migraciones);
    expect(nueva).toEqual({ formato: 'capitalist', version: 3, dato: 7, campoNuevo: 'agregado en la 2', otro: 16 });
    expect(() => migrar({ version: 4 }, 3, migraciones)).toThrow(ErrorGuardado);
    expect(() => migrar({ version: 0 }, 3, migraciones)).toThrow(ErrorGuardado);
  });

  it('las partidas de ejemplo abren, están al día y se pueden seguir jugando sin romper nada', () => {
    const carpeta = join(__dirname, 'partidas');
    const archivos = readdirSync(carpeta).filter((f) => f.endsWith('.json'));
    expect(archivos.length).toBeGreaterThanOrEqual(4);
    for (const f of archivos) {
      expect(JSON.parse(readFileSync(join(carpeta, f), 'utf8')).version, f).toBe(VERSION_FORMATO);
      const p = deserializar(readFileSync(join(carpeta, f), 'utf8'));
      expect(invariantes(p), f).toEqual([]);
      const r = avanzar(p, 8, false).estado;
      expect(invariantes(r), f).toEqual([]);
    }
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17])('las partidas guardadas con el formato %i (en partidas/vN) se migran y se siguen jugando', (version) => {
    const carpeta = join(__dirname, 'partidas', `v${version}`);
    const archivos = readdirSync(carpeta).filter((f) => f.endsWith('.json'));
    expect(archivos.length).toBeGreaterThanOrEqual(3);
    for (const f of archivos) {
      expect(JSON.parse(readFileSync(join(carpeta, f), 'utf8')).version, f).toBe(version);
      const p = deserializar(readFileSync(join(carpeta, f), 'utf8'));
      expect(p.version, f).toBe(VERSION_FORMATO);
      expect(typeof p.fundador.conocimiento.comercio, f).toBe('number');
      expect(typeof p.fundador.conocimiento.servicios, f).toBe('number');
      expect(invariantes(p), f).toEqual([]);
      const r = avanzar(p, 8, false).estado;
      expect(invariantes(r), f).toEqual([]);
    }
  });
});
