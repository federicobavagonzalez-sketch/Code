// Diagnóstico (no corre en npm test salvo con DIAG_STARTUP=1): el bot "inversores" jugando como una
// startup, año por año. Sirve para medir cuánto llega a crecer un software con rondas (el diseño pide
// que uno bien jugado pueda llegar a unos US$ 100 millones de ingresos recurrentes en 7 a 10 años).
import { it } from 'vitest';
import { caja } from '../../src/motor/contabilidad/libro';
import { aUSD, empresasActivas } from '../../src/motor/contexto';
import { tablaCapital } from '../../src/motor/financiamiento/capital';
import { familiaDe } from '../../src/motor/familias';
import { aplicarEnEstado, nuevaPartida, semanaEnEstado } from '../../src/motor/simulacion';
import type { PaisId, RubroId } from '../../src/motor/tipos';
import { patrimonioUSD, TRASFONDO_POR_RUBRO } from './correr';
import { AzarBot, fundar, mensual, PERFILES, responderEventos, ultimos, type Bot } from './estrategias';
import { area, personas, totalPersonas } from '../../src/motor/empresa/equipo';
import { clientesPyme } from '../../src/motor/familias/software';

const activo = process.env.DIAG_STARTUP === '1';
it.skipIf(!activo)('startups con inversores', () => {
  const rubros = (process.env.RUBRO ?? 'saas').split(',') as RubroId[];
  const paises = (process.env.PAIS ?? 'US').split(',') as PaisId[];
  const perfilNombre = process.env.PERFIL ?? 'inversores';
  const anios = Number(process.env.ANIOS ?? 10);
  const semillas = Number(process.env.SEMILLAS ?? 4);
  const detalle = process.env.DETALLE === '1';
  const k = (x: number) => (Math.abs(x) >= 1e6 ? `${(x / 1e6).toFixed(1)}M` : `${Math.round(x / 1000)}k`);
  const resumen: string[] = [];
  for (const rubro of rubros) for (const pais of paises) for (let n = 0; n < semillas; n++) {
    const perfil = PERFILES.find((x) => x.nombre === perfilNombre)!;
    const semilla = `startup-${n}`;
    const p = nuevaPartida({ semilla, nombre: 'Bot', pais, trasfondo: TRASFONDO_POR_RUBRO[rubro] });
    const bot: Bot = { perfil, rubro, az: new AzarBot(`${semilla}-${perfil.nombre}`), meses: 0, rechazos: [] };
    fundar(p, bot, pais);
    let meses = -1;
    const lineas: string[] = [];
    let maxArr = 0;
    let anio10M = 0;
    let anio100M = 0;
    for (let s = 0; s < anios * 52; s++) {
      semanaEnEstado(p);
      responderEventos(p, bot);
      const e = empresasActivas(p)[0];
      if (!e) {
        if (s % 26 === 0) fundar(p, bot, pais);
        if (!empresasActivas(p).length && !p.fundador.trabajo) aplicarEnEstado(p, { tipo: 'buscarTrabajo' });
        meses = -1;
      } else if (e.historial.length !== meses) {
        meses = e.historial.length;
        mensual(p, bot);
      }
      const x = p.empresas[0];
      const arr = x.estado === 'operando' && x.familia === 'software' ? aUSD(p, x.pais, familiaDe(x).indicadores(p, x).mrr) * 12 : x.externa?.recurrente ? aUSD(p, x.pais, x.externa.ventasAnuales) : 0;
      maxArr = Math.max(maxArr, arr);
      if (!anio10M && arr >= 10e6) anio10M = (s + 1) / 52;
      if (!anio100M && arr >= 100e6) anio100M = (s + 1) / 52;
      if ((s + 1) % 52 === 0) {
        const fin = x.financiamiento;
        const rondas = fin.rondas.filter((r) => r.semana > p.semana - 52 && (r.tipo === 'ronda' || r.tipo === 'safe' || r.tipo === 'nota'));
        lineas.push(
          `a${(s + 1) / 52} ${x.estado.padEnd(8)} ARR ${k(arr).padStart(6)} · gente ${String(totalPersonas(x)).padStart(4)} · caja ${k(aUSD(p, x.pais, caja(x.libro))).padStart(6)} · fundador ${((tablaCapital(x).find((f) => f.tipo === 'fundador')?.fraccion ?? 0) * 100).toFixed(0)}% · confianza ${Math.round(fin.directorio.confianza)} · patrimonio ${k(patrimonioUSD(p))}` +
            (rondas.length ? ` · rondas: ${rondas.map((r) => `${r.etapa ?? r.tipo} ${k(aUSD(p, x.pais, r.monto))} pre ${k(aUSD(p, x.pais, r.preMoney))}`).join(', ')}` : ''),
        );
        const o = x.operacion;
        if (process.env.SAAS === '1' && o.tipo === 'software' && x.estado === 'operando') {
          const u = ultimos(x, 3);
          const ult = o.meses.slice(-3);
          const nuevos = ult.reduce((a, b) => a + b.nuevos, 0) / Math.max(1, ult.length);
          const bajas = ult.reduce((a, b) => a + b.bajas, 0) / Math.max(1, ult.length);
          const inicio = ult.reduce((a, b) => a + b.clientesInicio, 0) / Math.max(1, ult.length);
          const mrrG = o.cuentas.reduce((a, c) => a + c.mrr, 0);
          const mk = Object.values(x.marketing.presupuestos).reduce((a, b) => a + b, 0);
          const pers = (id: string) => personas(area(x, id));
          lineas.push(
            `     pymes ${Math.round(clientesPyme(o))} (+${Math.round(nuevos)} −${Math.round(bajas)}/mes, bajas ${((bajas / Math.max(1, inicio)) * 100).toFixed(1)}%) · cuentas ${o.cuentas.length} MRR ${k(aUSD(p, x.pais, mrrG))} · ops ${o.oportunidades.length} · mkt ${k(aUSD(p, x.pais, mk))}/mes · ing ${pers('ingenieria')} ven ${pers('ventas')} sop ${pers('soporte')} adm ${pers('administracion')} · ventas ${k(aUSD(p, x.pais, u.ventas))}/mes gastos ${k(aUSD(p, x.pais, u.gastos))}/mes ebitda ${k(aUSD(p, x.pais, u.ebitda))}/mes · conoc ${(x.marketing.conocimiento * 100).toFixed(0)}% · part ${(x.mercados[0].participacion * 100).toFixed(1)}%`,
          );
        }
      }
    }
    const x = p.empresas[0];
    const rech = [...new Set(bot.rechazos.filter((r) => r.startsWith('financiamiento')))].slice(0, 6);
    resumen.push(`${rubro} ${pais} ${semilla}: ARR máx US$ ${k(maxArr)} · 10M en ${anio10M ? anio10M.toFixed(1) + ' años' : 'nunca'} · 100M en ${anio100M ? anio100M.toFixed(1) + ' años' : 'nunca'} · estado ${x.estado} · rondas ${x.financiamiento.rondas.filter((r) => r.tipo === 'ronda').length}`);
    console.log(`\n== ${rubro} ${pais} ${perfilNombre} ${semilla}\n` + lineas.join('\n') + (detalle && rech.length ? `\n  rechazos: ${rech.join(' | ')}` : ''));
  }
  console.log('\n' + resumen.join('\n'));
});
