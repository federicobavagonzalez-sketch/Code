// Exploración temporal (se borra antes del commit).
import { it } from 'vitest';
import { aUSD } from '../src/motor/contexto';
import { estadoResultados, sumarMovimientos } from '../src/motor/contabilidad/libro';
import { aplicarEnEstado, nuevaPartida, preverFundacion, semanaEnEstado } from '../src/motor/simulacion';
import { personas } from '../src/motor/empresa/equipo';
import { configEmpresa, decisionesIniciales, invariantes } from './ayudas';
import type { PaisId, RubroId } from '../src/motor/tipos';

const RUBRO = (process.env.RUBRO ?? 'supermercado') as RubroId;
const PAIS = (process.env.PAIS ?? 'US') as PaisId;
const TRAS = process.env.TRASFONDO ?? (RUBRO === 'ropa' ? 'vendedor' : 'heredero');
const FRAC = Number(process.env.FRAC ?? 0.9);
const ANIOS = Number(process.env.ANIOS ?? 3);
const SEM = process.env.SEMILLA ?? 'c1';

it('explorar comercio', () => {
  const p = nuevaPartida({ semilla: SEM, nombre: 'Sam Prueba', pais: PAIS, trasfondo: TRAS });
  if (process.env.CAJA) p.fundador.caja = Math.round(Number(process.env.CAJA) * (PAIS === 'AR' ? 1650 : 1) * 100);
  const extra: Record<string, string> = {};
  if (process.env.FORMATO) extra.formato = process.env.FORMATO;
  if (process.env.UBICACION) extra.ubicacion = process.env.UBICACION;
  if (process.env.SEGMENTO) extra.segmento = process.env.SEGMENTO;
  if (process.env.CIUDAD) extra.ciudad = process.env.CIUDAD;
  const c = configEmpresa(p, RUBRO, FRAC, extra);
  const prev = preverFundacion(p, c);
  console.log('prevision', JSON.stringify({ ok: prev.ok, motivo: prev.motivo, aviso: prev.aviso, semanas: prev.semanasDeCaja }));
  const r = aplicarEnEstado(p, { tipo: 'fundarEmpresa', config: c });
  if (!r.ok) throw new Error(r.mensaje);
  for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
  const e = p.empresas[p.empresas.length - 1];
  console.log('caja inicial USD', Math.round(aUSD(p, PAIS, e.libro.saldos.caja)));
  const anual: string[] = [];
  for (let s = 0; s < 52 * ANIOS; s++) {
    const suc = semanaEnEstado(p);
    if (process.env.DEBUGMES) { const o = e.operacion as any; if (o.meses && s % 4 === 0) { const l = o.locales[0]; console.log(`  dbg s${s + 1} mes prendas ${o.meses.at(-1)?.prendas} pedidas ${Math.round(o.meses.at(-1)?.pedidas ?? 0)} stock ${o.stock.basicos.unidades + o.stock.moda.unidades} | pasan ${Math.round(l.semana.peatones)} entran ${l.semana.entran} compran ${l.semana.compran} prendas ${l.semana.prendas} precios ${o.precios.basico}/${o.precios.moda} acierto ${o.temporada.acierto.toFixed(2)} vid ${l.vidriera.toFixed(2)} pib ${(p.mundo.paises[PAIS] as any).ciclo ?? ''}`); } }
    if (process.env.SUCESOS) for (const x of suc) if ((x as any).empresaId === undefined || true) console.log(`  s${s + 1}: ${x.titulo} — ${x.texto.slice(0, 160)}`);
    const inv = invariantes(p).filter((x) => !process.env.CAJA || !x.startsWith('Fundador'));
    if (inv.length > 0) throw new Error(`semana ${s}: ${inv.slice(0, 3).join('; ')}`);
    if (process.env.RESUMEN && s % 52 === 51) {
      const er = estadoResultados(sumarMovimientos(e.historial.slice(-12)));
      anual.push(`${Math.round(aUSD(p, PAIS, er.ventas) / 1000)}k/${er.ventas > 0 ? ((er.ebitda / er.ventas) * 100).toFixed(0) : '-'}%/mb${er.ventas > 0 ? ((er.margenBruto / er.ventas) * 100).toFixed(0) : '-'}`);
    }
    if (!process.env.RESUMEN && s % 13 === 12) {
      const er = estadoResultados(sumarMovimientos(e.historial.slice(-3)));
      const o = e.operacion as any;
      const l = o.locales[0];
      const extra = o.tipo === 'super'
        ? `compras/sem ${l.semana.compras} ticket ${Math.round(aUSD(p, PAIS, l.semana.ticket))} part ${(l.semana.participacion * 100).toFixed(1)}% espera ${l.semana.esperaPico.toFixed(1)} cajas ${l.cajasPico} quiebre ${(l.semana.quiebre * 100).toFixed(1)}% cal ${l.semana.calidad.toFixed(0)} stockUSD ${Math.round(aUSD(p, PAIS, l.stock))} res ${l.resenas.promedio.toFixed(2)}`
        : o.tipo === 'ropa'
          ? `pasan ${Math.round(l.semana.peatones)} entran ${l.semana.entran} compran ${l.semana.compran} prendas ${l.semana.prendas} sinTalle ${(l.semana.sinTalle * 100).toFixed(0)}% lleno ${(l.semana.lleno * 100).toFixed(0)}% acierto ${o.temporada.acierto.toFixed(2)} stock b${o.stock.basicos.unidades}/m${o.stock.moda.unidades} pedidos ${o.pedidos.length} res ${l.resenas.promedio.toFixed(2)} con ${l.conocimiento.toFixed(2)}`
          : '';
      const gente = e.equipo.areas.map((a) => `${a.id}:${personas(a)}/${a.objetivo}`).join(' ');
      if (process.env.COSTOS) {
        const mov = sumarMovimientos(e.historial.slice(-3)) as Record<string, number>;
        console.log('   costos', ['costoVentas', 'comisiones', 'impuestosVentas', 'sueldos', 'cargasSociales', 'alquileres', 'marketing', 'gastosGenerales', 'otrosGastos'].map((k) => `${k} ${Math.round(aUSD(p, PAIS, Math.abs(mov[k] ?? 0)))}`).join(' · '));
      }
      console.log(`sem ${s + 1} ${e.estado} ventas3m ${Math.round(aUSD(p, PAIS, er.ventas))} margenB ${er.ventas > 0 ? ((er.margenBruto / er.ventas) * 100).toFixed(1) : '-'}% ebitda3m ${Math.round(aUSD(p, PAIS, er.ebitda))} caja ${Math.round(aUSD(p, PAIS, e.libro.saldos.caja))} | ${extra} | ${gente}`);
    }
    if (e.estado !== 'operando') {
      anual.push(`FIN s${s + 1}`);
      if (!process.env.RESUMEN) console.log(`FIN semana ${s + 1}: ${e.estado} ${e.motivoFin ?? ''} caja ${Math.round(aUSD(p, PAIS, e.libro.saldos.caja))}`);
      break;
    }
  }
  if (process.env.RESUMEN) console.log(`RES ${SEM} ${PAIS} caja ${Math.round(aUSD(p, PAIS, e.libro.saldos.caja) / 1000)}k | ${anual.join(' · ')}`);
});
