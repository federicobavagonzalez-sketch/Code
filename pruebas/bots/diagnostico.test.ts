// Diagnóstico temporal: estado de resultados detallado por año de un bot.
import { it } from 'vitest';
import { sumarMovimientos } from '../../src/motor/contabilidad/libro';
import { aUSD, empresasActivas } from '../../src/motor/contexto';
import { familiaDe } from '../../src/motor/familias';
import { nuevaPartida, semanaEnEstado } from '../../src/motor/simulacion';
import type { PaisId, RubroId } from '../../src/motor/tipos';
import { AzarBot, fundar, mensual, PERFILES, responderEventos, type Bot } from './estrategias';

it.runIf(process.env.DIAG === '1')('diagnóstico', () => {
  const pais = (process.env.PAIS ?? 'AR') as PaisId;
  const rubro = (process.env.RUBRO ?? 'climatizacion') as RubroId;
  const perfil = PERFILES.find((x) => x.nombre === (process.env.PERFIL ?? 'sensato'))!;
  const p = nuevaPartida({ semilla: process.env.SEMILLA ?? 's0', nombre: 'Bot', pais, trasfondo: process.env.TRASFONDO ?? 'heredero' });
  const bot: Bot = { perfil, rubro, az: new AzarBot('x'), meses: 0, rechazos: [] };
  fundar(p, bot, pais);
  let hist = -1;
  for (let s = 0; s < 52 * Number(process.env.ANIOS ?? 4); s++) {
    semanaEnEstado(p);
    responderEventos(p, bot);
    const e = empresasActivas(p)[0];
    if (!e) {
      if (process.env.MESES) {
        console.log('FIN:', p.noticias.slice(-12).map((n) => n.titulo).join(' | '));
        const ult = p.empresas[p.empresas.length - 1];
        const mov = sumarMovimientos(ult.historial);
        console.log(Object.entries(mov).filter(([, v]) => Math.abs(v ?? 0) > 0).map(([k, v]) => `${k}: ${Math.round(aUSD(p, ult.pais, -(v ?? 0)))}`).join(' · '));
      }
      break;
    }
    if (e.historial.length !== hist) {
      hist = e.historial.length;
      mensual(p, bot);
      if (process.env.MESES) console.log(`mes ${hist} · caja ${Math.round(aUSD(p, e.pais, e.libro.saldos.caja))} · ${JSON.stringify(familiaDe(e).indicadores(p, e))} · equipo ${e.equipo.areas.map((x) => `${x.id} ${x.personas.length}/${x.objetivo}`).join(' ')}`);
      if (process.env.MESES && process.env.DETALLE && e.operacion.tipo === 'medios') console.log('   ', e.operacion.proyectos.map((x) => `${x.nombre} ${x.estado} ${Math.round(x.trabajoHecho)}/${Math.round(x.trabajoTotal)} fase ${x.semanasFase} gast ${Math.round(aUSD(p, e.pais, x.gastado))}/${Math.round(aUSD(p, e.pais, x.presupuesto))}`).join(' | '), '· rech', bot.rechazos.slice(-3).join(' | '));
    }
    if ((s + 1) % 52 === 0) {
      const mov = sumarMovimientos(e.historial.slice(-12));
      const filas = Object.entries(mov)
        .filter(([, v]) => Math.abs(v ?? 0) > 0)
        .map(([k, v]) => `${k}: ${Math.round(aUSD(p, e.pais, -(v ?? 0))).toLocaleString('es-AR')}`);
      console.log(`AÑO ${(s + 1) / 52} · ${JSON.stringify(familiaDe(e).indicadores(p, e))}\n  ${filas.join('\n  ')}`);
      if (process.env.DETALLE) console.log('  operación:', JSON.stringify(e.operacion).slice(0, 1500), '\n  equipo:', e.equipo.areas.map((x) => `${x.id} ${x.personas.length}/${x.objetivo}`).join(' '), '\n  rechazos:', bot.rechazos.slice(-10).join(' | '));
    }
  }
});
