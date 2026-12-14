// Ranking: los 100 más ricos del mundo del juego, con vos resaltado, filtros por país y rubro, y la ficha de cada uno.

import { useEffect, useMemo, useRef, useState } from 'react';
import { TEXTO_PERSONALIDAD } from '../../datos/magnates';
import { PAISES } from '../../datos/paises';
import type { PaisId, RubroId } from '../../datos/tipos';
import { RUBROS } from '../../motor/contexto';
import { edadFundador } from '../../motor/fundador';
import { edadMagnate, fortuna, fuentePrincipal, TAMANO_RANKING, tuFortuna, valorTenencia } from '../../motor/magnates/magnates';
import { fecha, textoFecha } from '../../motor/nucleo/calendario';
import { formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import { patrimonioNeto } from '../../motor/simulacion';
import type { Magnate } from '../../motor/tipos';
import { GraficoLineas } from '../componentes/graficos';
import { etiquetaMes } from '../componentes/historia';
import { useJuego } from '../juego';

/** Millones de dólares, escrito corto. */
function usd(millones: number): string {
  if (Math.abs(millones) < 1) return `US$ ${formatoNumero(Math.round(millones * 1e6) || 0, 0)}`;
  if (Math.abs(millones) >= 1000) return `US$ ${formatoNumero(millones / 1000, 1)} mil M`;
  return `US$ ${formatoNumero(millones, 0)} M`;
}

interface Fila {
  puesto: number;
  anterior: number | null;
  m: Magnate | null;
  nombre: string;
  edad: number;
  pais: PaisId;
  fortuna: number;
  fuente: string;
  rubro: RubroId | null;
}

function Cambio({ ahora, antes }: { ahora: number; antes: number | null }) {
  if (ahora > TAMANO_RANKING) return <span className="secundario">—</span>;
  if (antes === null) return <span className="pos" title="Entró al ranking">nuevo</span>;
  const d = antes - ahora;
  if (d === 0) return <span className="secundario">=</span>;
  return <span className={d > 0 ? 'pos' : 'neg'}>{d > 0 ? '▲' : '▼'} {Math.abs(d)}</span>;
}

export function Ranking() {
  const { partida: p } = useJuego();
  const [pais, setPais] = useState<'todos' | PaisId>('todos');
  const [rubro, setRubro] = useState<'todos' | RubroId>('todos');
  const [elegido, setElegido] = useState<string | null>(null);
  const M = p.magnates;

  const { todas, tuya } = useMemo(() => {
    const tuya = tuFortuna(p, patrimonioNeto(p));
    const filas: Fila[] = [];
    for (const m of M?.lista ?? []) {
      if (m.estado !== 'activo') continue;
      const f = fuentePrincipal(p, m);
      filas.push({ puesto: 0, anterior: m.puestoAnterior, m, nombre: m.nombre, edad: edadMagnate(p, m), pais: m.pais, fortuna: fortuna(p, m), fuente: f ? `${f.nombre}${f.parte !== null && f.parte < 1 ? ` (${formatoPorcentaje(f.parte, 0)})` : ''}` : '—', rubro: f?.rubro ?? null });
    }
    const e = p.empresas.find((x) => x.estado === 'operando') ?? p.empresas.find((x) => x.estado === 'sinVos');
    filas.push({ puesto: 0, anterior: M?.tuPuestoAnterior ?? null, m: null, nombre: `${p.fundador.nombre} (vos)`, edad: edadFundador(p), pais: p.fundador.pais, fortuna: tuya, fuente: e ? e.nombre : 'Tus ahorros', rubro: e?.rubro ?? null });
    filas.sort((a, b) => b.fortuna - a.fortuna);
    filas.forEach((f, i) => (f.puesto = i + 1));
    return { todas: filas, tuya };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);

  if (!M) return <div className="tarjeta"><p>El ranking aparece al cerrar el primer mes.</p></div>;
  const tu = todas.find((f) => !f.m)!;
  const cien = todas.filter((f) => f.m)[TAMANO_RANKING - 1];
  const filtrando = pais !== 'todos' || rubro !== 'todos';
  let lista = filtrando ? todas.filter((f) => (pais === 'todos' || f.pais === pais) && (rubro === 'todos' || f.rubro === rubro)) : todas.slice(0, TAMANO_RANKING);
  if (!filtrando && tu.puesto > TAMANO_RANKING) lista = [...lista, tu];
  lista = lista.slice(0, TAMANO_RANKING + 1);
  const rubros = [...new Set(todas.slice(0, TAMANO_RANKING).map((f) => f.rubro).filter((x): x is RubroId => !!x))].sort((a, b) => RUBROS[a].nombre.localeCompare(RUBROS[b].nombre));
  const anterior = tu.puesto > 1 ? todas[tu.puesto - 2] : null;
  const sel = elegido ? M.lista.find((x) => x.id === elegido) ?? null : null;

  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div>
          <h1>Los {TAMANO_RANKING} más ricos</h1>
          <p className="secundario">Magnates inventados que juegan con las mismas reglas que vos: sus fortunas salen de empresas del juego y se mueven con la bolsa. Se actualiza cada mes. Montos en dólares de hoy.</p>
        </div>
      </div>

      <div className="tarjeta">
        <div className="kpi-principal">
          <div className="k"><span className="etq">Tu puesto</span><span className="val">{tu.puesto <= TAMANO_RANKING ? `#${tu.puesto}` : 'Fuera del ranking'}</span>{M.mejorPuesto !== null && <span className="chico secundario">Tu mejor puesto: #{M.mejorPuesto}</span>}</div>
          <div className="k"><span className="etq">Tu fortuna</span><span className="val">{usd(tuya)}</span></div>
          {tu.puesto > TAMANO_RANKING && cien ? (
            <div className="k"><span className="etq">Te falta para entrar</span><span className="val">{usd(cien.fortuna - tuya)}</span><span className="chico secundario">El puesto {TAMANO_RANKING} tiene {usd(cien.fortuna)}</span></div>
          ) : anterior ? (
            <div className="k"><span className="etq">Para pasar al puesto {anterior.puesto}</span><span className="val">{usd(anterior.fortuna - tuya)}</span><span className="chico secundario">{anterior.nombre}</span></div>
          ) : (
            <div className="k"><span className="etq">Sos la persona más rica</span><span className="val">🏆</span></div>
          )}
          <div className="k"><span className="etq">Primer puesto</span><span className="val">{usd(todas[0].fortuna)}</span><span className="chico secundario">{todas[0].nombre}</span></div>
        </div>
      </div>

      {sel && <FichaMagnate m={sel} puesto={todas.find((f) => f.m?.id === sel.id)?.puesto ?? null} cerrar={() => setElegido(null)} />}

      <div className="tarjeta pila">
        <div className="fila" style={{ gap: 10, flexWrap: 'wrap' }}>
          <select value={pais} onChange={(ev) => setPais(ev.target.value as typeof pais)} aria-label="País" style={{ width: 'auto' }}>
            <option value="todos">Todos los países</option>
            {(Object.keys(PAISES) as PaisId[]).map((x) => <option key={x} value={x}>{PAISES[x].nombre}</option>)}
          </select>
          <select value={rubro} onChange={(ev) => setRubro(ev.target.value as typeof rubro)} aria-label="Rubro" style={{ width: 'auto', maxWidth: 260 }}>
            <option value="todos">Todos los rubros</option>
            {rubros.map((x) => <option key={x} value={x}>{RUBROS[x].nombre}</option>)}
          </select>
          {filtrando && <span className="chico secundario">Con filtro se ven también los que están debajo del puesto {TAMANO_RANKING}.</span>}
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-ranking">
            <thead>
              <tr><th className="n">#</th><th></th><th>Nombre</th><th className="n solo-compu">Edad</th><th className="solo-compu">País</th><th className="n">Fortuna</th><th className="solo-compu">Fuente principal</th><th className="solo-compu">Rubro</th></tr>
            </thead>
            <tbody>
              {lista.map((f) => (
                <tr key={f.m?.id ?? 'vos'} className={f.m ? 'clic' : 'fila-tuya'} onClick={() => f.m && setElegido(f.m.id)}>
                  <td className="n">{f.puesto}</td>
                  <td className="chico"><Cambio ahora={f.puesto} antes={f.anterior} /></td>
                  <td><span className="fuerte">{f.nombre}</span><div className="muychico secundario solo-movil">{f.fuente}</div></td>
                  <td className="n solo-compu">{f.edad}</td>
                  <td className="solo-compu">{f.pais === 'AR' ? '🇦🇷' : '🇺🇸'}</td>
                  <td className="n">{usd(f.fortuna)}</td>
                  <td className="chico solo-compu">{f.fuente}</td>
                  <td className="chico solo-compu">{f.rubro ? RUBROS[f.rubro].nombre : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="secundario muychico">Tocá un nombre para ver su ficha.</p>
      </div>
    </div>
  );
}

function FichaMagnate({ m, puesto, cerrar }: { m: Magnate; puesto: number | null; cerrar: () => void }) {
  const { partida: p } = useJuego();
  const pers = TEXTO_PERSONALIDAD[m.personalidad];
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [m.id]);
  const total = fortuna(p, m);
  const etiquetas = m.historial.map((_, i) => etiquetaMes(fecha(m.desde + i * 13, p.anioInicio)));
  return (
    <div className="tarjeta pila" ref={ref} style={{ scrollMarginTop: 80 }}>
      <div className="fila" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0 }}>{m.nombre}</h2>
          <p className="secundario chico">{edadMagnate(p, m)} años · {PAISES[m.pais].nombre} · {puesto !== null ? `puesto ${puesto}` : 'fuera del ranking'} · {usd(total)}</p>
        </div>
        <button className="boton chico" onClick={cerrar}>Cerrar</button>
      </div>
      <p>{m.historia}</p>
      <p className="chico"><b>{pers.nombre}.</b> {pers.texto}</p>
      <div className="grilla dos">
        <div>
          <h3>De dónde sale su fortuna</h3>
          <div className="tabla-cont">
            <table className="tabla">
              <tbody>
                {m.empresas.map((t) => {
                  const e = t.tipo === 'bolsa' ? p.bolsa.empresas.find((x) => x.id === t.empresaId) : null;
                  return (
                    <tr key={t.tipo === 'bolsa' ? t.empresaId : t.id}>
                      <td>
                        {t.tipo === 'bolsa' ? `${e?.nombre ?? '—'} (${formatoPorcentaje(t.parte, 1)})` : t.nombre}
                        <div className="muychico secundario">{t.tipo === 'bolsa' ? (e?.estado === 'cotiza' ? `Cotiza en la bolsa (${e.ticker}): podés comprar sus acciones` : 'Ya no cotiza') : `Privada · ${RUBROS[t.rubro].nombre}`}</div>
                      </td>
                      <td className="n">{usd(valorTenencia(p, t))}</td>
                    </tr>
                  );
                })}
                <tr><td>Inversiones diversificadas<div className="muychico secundario">Acciones de muchas empresas, bonos y efectivo</div></td><td className="n">{usd(m.diversificadoUSD)}</td></tr>
                {m.deudaUSD > 0.5 && <tr><td>Deudas</td><td className="n neg">− {usd(m.deudaUSD)}</td></tr>}
                <tr className="total"><td>Fortuna</td><td className="n">{usd(total)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div>
          {m.historial.length > 1 ? (
            <GraficoLineas titulo="Su fortuna" sinCero alto={180} etiquetas={etiquetas} series={[{ id: 'f', nombre: 'Fortuna', valores: m.historial }]} formato={(v) => (Math.abs(v) >= 1000 ? `${formatoNumero(v / 1000, 0)} mil M` : `${formatoNumero(v, 0)} M`)} />
          ) : (
            <p className="secundario chico">El gráfico de su fortuna aparece después del primer trimestre.</p>
          )}
          <p className="chico">Relación con vos: <b>{m.relacion >= 65 ? 'buena' : m.relacion <= 35 ? 'mala' : 'neutral'}</b> ({formatoNumero(m.relacion, 0)}/100). Comprar su empresa o asociarte llega con la compra y venta de empresas.</p>
        </div>
      </div>
      {m.vida.length > 0 && (
        <div>
          <h3>Lo último</h3>
          <ul className="chico">
            {[...m.vida].reverse().slice(0, 8).map((v, i) => <li key={i}>{textoFecha(fecha(v.semana, p.anioInicio))}: {v.texto}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
