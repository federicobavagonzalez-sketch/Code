import { it } from 'vitest';
import { deUSD, empresasActivas } from '../../src/motor/contexto';
import { aplicarEnEstado, nuevaPartida, semanaEnEstado } from '../../src/motor/simulacion';
import { AzarBot, fundar, mensual, PERFILES, responderEventos, type Bot } from './estrategias';
import { tablaCapital } from '../../src/motor/financiamiento/capital';

it.runIf(process.env.VER === '1')('ver una ronda', () => {
  const semilla = process.env.SEMILLA ?? 'ver-1';
  const etapa = (process.env.ETAPA ?? 'preseed') as 'preseed';
  const inst = (process.env.INST ?? 'safe') as 'safe';
  const p = nuevaPartida({ semilla, nombre: 'Sam', pais: 'US', trasfondo: 'tecnologica' });
  const bot: Bot = { perfil: PERFILES.find((x) => x.nombre === 'agresivo')!, rubro: 'saas', az: new AzarBot(semilla), meses: 0, rechazos: [] };
  fundar(p, bot, 'US');
  let meses = -1;
  for (let s = 0; s < Number(process.env.SEMANAS ?? 70); s++) {
    semanaEnEstado(p); responderEventos(p, bot);
    const e = empresasActivas(p)[0];
    if (e && e.historial.length !== meses) { meses = e.historial.length; mensual(p, bot); }
  }
  const e = empresasActivas(p)[0];
  e.sociedad = 'ccorp';
  const n0 = p.noticias.length;
  const r = aplicarEnEstado(p, { tipo: 'financiamiento', empresaId: e.id, accion: { tipo: 'iniciarRonda', etapa, instrumento: inst, monto: deUSD(p, 'US', Number(process.env.MONTO ?? 600000)), presentacion: (process.env.PRES ?? 'honesta') as 'honesta' } });
  console.log('INICIO:', r.mensaje);
  console.log(e.financiamiento.proceso?.contactos.map((c) => c.inversorId).join(', '));
  for (let i = 0; i < 20; i++) {
    semanaEnEstado(p);
    const ts = e.financiamiento.termSheets.find((t) => t.estado === 'ofrecido');
    if (ts) {
      if (process.env.NEGOCIAR) { const rn = aplicarEnEstado(p, { tipo: 'financiamiento', empresaId: e.id, accion: { tipo: 'negociar', termSheetId: ts.id, pedido: { preMoney: Math.round(ts.preMoney * Number(process.env.NEGOCIAR)) } } }); console.log('NEGOCIAR:', rn.mensaje, '\n  ' + (rn.pasos ?? []).join('\n  ')); }
      const ra = aplicarEnEstado(p, { tipo: 'financiamiento', empresaId: e.id, accion: { tipo: 'aceptar', termSheetId: ts.id } }); console.log('ACEPTAR:', ra.mensaje);
    }
    if (!e.financiamiento.proceso && !e.financiamiento.termSheets.some((t) => t.estado === 'ofrecido' || t.estado === 'diligencia')) break;
  }
  for (const nn of p.noticias.slice(n0)) if (nn.empresaId === e.id) console.log(`\n[s${nn.semana}] ${nn.titulo}\n  ${nn.texto}${nn.pasos ? '\n   · ' + nn.pasos.join('\n   · ') : ''}`);
  console.log('\nTABLA:', tablaCapital(e).map((f) => `${f.nombre} ${(f.fraccion * 100).toFixed(1)}% votos ${(f.votos * 100).toFixed(1)}%`).join(' | '));
  console.log('DIRECTORIO:', e.financiamiento.directorio.directores.map((d) => `${d.nombre} [${d.rol}]`).join(', '));
});
