// Diagnóstico (no corre en npm test salvo con DIAG_RONDAS=1): cómo ven los inversores a empresas
// jugadas por bots, año por año.
import { it } from 'vitest';
import { aUSD, empresasActivas } from '../../src/motor/contexto';
import { etapasDe, evaluarEtapa, metricasInversor } from '../../src/motor/financiamiento/rondas';
import { aplicarEnEstado, nuevaPartida, semanaEnEstado } from '../../src/motor/simulacion';
import type { PaisId, RubroId } from '../../src/motor/tipos';
import { TRASFONDO_POR_RUBRO } from './correr';
import { AzarBot, fundar, mensual, PERFILES, responderEventos, type Bot } from './estrategias';

const activo = process.env.DIAG_RONDAS === '1';
it.skipIf(!activo)('diagnóstico de rondas', () => {
  const rubros = (process.env.RUBRO ?? 'saas').split(',') as RubroId[];
  const paises = (process.env.PAIS ?? 'US').split(',') as PaisId[];
  const perfiles = (process.env.PERFIL ?? 'sensato').split(',');
  const anios = Number(process.env.ANIOS ?? 5);
  const semillas = Number(process.env.SEMILLAS ?? 2);
  for (const rubro of rubros) for (const pais of paises) for (const pn of perfiles) for (let k = 0; k < semillas; k++) {
    const perfil = PERFILES.find((x) => x.nombre === pn)!;
    const semilla = `diag-${k}`;
    const p = nuevaPartida({ semilla, nombre: 'Bot', pais, trasfondo: TRASFONDO_POR_RUBRO[rubro] });
    const bot: Bot = { perfil, rubro, az: new AzarBot(`${semilla}-${perfil.nombre}`), meses: 0, rechazos: [] };
    fundar(p, bot, pais);
    let meses = -1;
    const lineas: string[] = [];
    for (let s = 0; s < anios * 52; s++) {
      semanaEnEstado(p);
      responderEventos(p, bot);
      const e = empresasActivas(p)[0];
      if (!e) {
        if (s % 26 === 0) fundar(p, bot, pais);
        if (!empresasActivas(p).length && !p.fundador.trabajo) aplicarEnEstado(p, { tipo: 'buscarTrabajo' });
        meses = -1;
        continue;
      }
      if (e.historial.length !== meses) {
        meses = e.historial.length;
        mensual(p, bot);
        if (meses % 6 === 0 && meses > 0) {
          const m = metricasInversor(p, e);
          const evs = etapasDe(e).map((d) => {
            const ev = evaluarEtapa(p, e, d.id, m);
            return `${d.id}:${Math.round(ev.puntaje * 100)}${ev.cumple ? '' : '*'} pre ${Math.round(aUSD(p, e.pais, ev.preMoney) / 1000)}k`;
          });
          lineas.push(`m${meses} ARR ${Math.round(m.arrUSD / 1000)}k ventas ${Math.round(m.ventasUSD / 1000)}k ebitda ${Math.round(m.ebitdaUSD / 1000)}k crec ${Math.round(m.crecimiento * 100)}%${m.crecimientoConocido ? '' : '?'} nrr ${Math.round(m.nrr * 100)} caja ${m.mesesCaja.toFixed(1)}m | ${evs.join(' · ')}`);
        }
      }
    }
    console.log(`\n== ${rubro} ${pais} ${pn} ${semilla}\n` + lineas.join('\n'));
  }
});
