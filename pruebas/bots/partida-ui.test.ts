// Genera partidas para mirar la pantalla de Inversores y socios a mano (no es un test de verdad).
// UI_PARTIDAS=carpeta npx vitest run --config vitest.bots.config.ts pruebas/bots/partida-ui.test.ts

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { serializar } from '../../src/guardado/formato';
import { despedirFundador } from '../../src/motor/financiamiento/directorio';
import { cerrarRonda } from '../../src/motor/financiamiento/rondas';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import { jugada, termSheetSeed } from '../motor/ayudas-rondas';

const carpeta = process.env.UI_PARTIDAS;

it.skipIf(!carpeta)('partidas para mirar la interfaz', () => {
  // 1) SaaS con una seed cerrada, directorio, reuniones, y una ronda nueva en marcha.
  const { p, e } = jugada('saas', 'US', 'ui-1', 80);
  const ts = termSheetSeed(p, e);
  e.financiamiento.termSheets.push(ts);
  cerrarRonda(p, e, ts);
  for (let i = 0; i < 30; i++) semanaEnEstado(p);
  writeFileSync(join(carpeta!, 'con-directorio.json'), serializar(p));
  // 2) La misma, saliendo a levantar un SAFE de pre-seed en otra partida hasta tener una oferta.
  const b = jugada('saas', 'US', 'ui-2', 90);
  b.e.sociedad = 'ccorp';
  const r = aplicarEnEstado(b.p, { tipo: 'financiamiento', empresaId: b.e.id, accion: { tipo: 'iniciarRonda', etapa: 'preseed', instrumento: 'safe', monto: 50_000_000, presentacion: 'honesta' } });
  console.log(r.mensaje);
  for (let i = 0; i < 20 && !b.e.financiamiento.termSheets.some((t) => t.estado === 'ofrecido'); i++) semanaEnEstado(b.p);
  writeFileSync(join(carpeta!, 'con-oferta.json'), serializar(b.p));
  console.log('ofertas', b.e.financiamiento.termSheets.map((t) => t.estado));
  // 3) Con la confianza baja: el directorio te advierte en la próxima reunión.
  const c = jugada('saas', 'US', 'ui-3', 80);
  const tc = termSheetSeed(c.p, c.e);
  c.e.financiamiento.termSheets.push(tc);
  cerrarRonda(c.p, c.e, tc);
  c.e.financiamiento.directorio.confianza = 30;
  for (let i = 0; i < 14 && !c.p.pendientes.some((x) => x.defId.startsWith('directorio.')); i++) semanaEnEstado(c.p);
  writeFileSync(join(carpeta!, 'con-advertencia.json'), serializar(c.p));
  // 4) Te echaron: la empresa sigue sin vos un par de años.
  const d = jugada('saas', 'US', 'ui-4', 80);
  const td = termSheetSeed(d.p, d.e);
  d.e.financiamiento.termSheets.push(td);
  cerrarRonda(d.p, d.e, td);
  despedirFundador(d.p, d.e, false, []);
  for (let i = 0; i < 104; i++) semanaEnEstado(d.p);
  console.log('sin vos:', d.e.estado);
  writeFileSync(join(carpeta!, 'sin-vos.json'), serializar(d.p));
});
