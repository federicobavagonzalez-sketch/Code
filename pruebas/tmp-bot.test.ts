// Exploración temporal (se borra antes del commit): un bot semana a semana.
import { it } from 'vitest';
import { aUSD, empresasActivas } from '../src/motor/contexto';
import { estadoResultados, sumarMovimientos } from '../src/motor/contabilidad/libro';
import { nuevaPartida, semanaEnEstado } from '../src/motor/simulacion';
import { AzarBot, fundar, mensual, PERFILES, responderEventos, type Bot } from './bots/estrategias';
import { TRASFONDO_POR_RUBRO } from './bots/correr';
import type { PaisId, RubroId } from '../src/motor/tipos';

it('bot paso a paso', () => {
  const rubro = (process.env.RUBRO ?? 'ropa') as RubroId;
  const pais = (process.env.PAIS ?? 'AR') as PaisId;
  const semilla = process.env.SEMILLA ?? 's0';
  const perfil = PERFILES.find((x) => x.nombre === (process.env.PERFIL ?? 'ahorrador'))!;
  const p = nuevaPartida({ semilla, nombre: 'Bot', pais, trasfondo: TRASFONDO_POR_RUBRO[rubro] });
  const bot: Bot = { perfil, rubro, az: new AzarBot(`${semilla}-${perfil.nombre}`), meses: 0, rechazos: [] };
  fundar(p, bot, pais);
  let meses = -1;
  for (let s = 0; s < 52 * Number(process.env.ANIOS ?? 1); s++) {
    const suc = semanaEnEstado(p);
    responderEventos(p, bot);
    const e = empresasActivas(p)[0];
    for (const x of suc) if (x.tipo === 'empresa' || /caja|quiebr/i.test(x.titulo)) console.log(`  s${s + 1}: ${x.titulo} — ${x.texto.slice(0, 170)}`);
    if (e && e.historial.length !== meses) {
      meses = e.historial.length;
      mensual(p, bot);
      const er = estadoResultados(sumarMovimientos(e.historial.slice(-1)));
      const o = e.operacion as any;
      console.log(`mes ${meses} s${s + 1} caja ${Math.round(aUSD(p, pais, e.libro.saldos.caja))} ventas ${Math.round(aUSD(p, pais, er.ventas))} ebitda ${Math.round(aUSD(p, pais, er.ebitda))} mkt ${Math.round(aUSD(p, pais, Math.abs((sumarMovimientos(e.historial.slice(-1)) as any).marketing ?? 0)))} stock ${o.stock?.basicos ? o.stock.basicos.unidades + o.stock.moda.unidades : ''} precios ${o.precios ? JSON.stringify(o.precios) : ''} deuda ${Math.round(aUSD(p, pais, -e.libro.saldos.deudaBancaria))}`);
    }
    if (!e) {
      console.log(`sin empresa en s${s + 1}: ${p.empresas.map((x) => `${x.estado} ${x.motivoFin ?? ''}`).join(' / ')}`);
      break;
    }
  }
  console.log('rechazos', bot.rechazos.slice(0, 8).join(' | '));
});
