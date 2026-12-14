// Comprar empresas: el buscador de empresas privadas y de la bolsa, con la ficha de cada una.

import { useEffect, useMemo, useRef, useState } from 'react';
import { PAISES } from '../../datos/paises';
import type { PaisId, RubroId } from '../../datos/tipos';
import { buscarEmpresas, explicacionDuenio, privada, problemasConocidos, textoDuenio, textoProblema, valorPrivada, type FiltroMercado } from '../../motor/adquisiciones/mercado';
import { sector } from '../../motor/bolsa/mercado';
import { RUBROS } from '../../motor/contexto';
import { fecha } from '../../motor/nucleo/calendario';
import { formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { EmpresaPrivada } from '../../motor/tipos';
import { Interruptor, Segmentado, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { etiquetaMes } from '../componentes/historia';
import { useJuego } from '../juego';

type Tamano = 'todas' | 'chicas' | 'medianas' | 'grandes';
const TAMANOS: Record<Tamano, [number, number]> = { todas: [0, Infinity], chicas: [0, 5e6], medianas: [5e6, 100e6], grandes: [100e6, Infinity] };
type Precio = 'todos' | '1' | '10' | '100';

export function Mercado() {
  const { partida: p, ir } = useJuego();
  const [pais, setPais] = useState<'todos' | PaisId>('todos');
  const [rubro, setRubro] = useState<'todos' | RubroId>('todos');
  const [tamano, setTamano] = useState<Tamano>('todas');
  const [precio, setPrecio] = useState<Precio>('todos');
  const [rentables, setRentables] = useState(false);
  const [crecen, setCrecen] = useState(false);
  const [conBolsa, setConBolsa] = useState(false);
  const [verTodas, setVerTodas] = useState(false);
  const [elegida, setElegida] = useState<string | null>(null);

  const lista = useMemo(() => {
    const f: FiltroMercado = { pais, rubro, ventasMinUSD: TAMANOS[tamano][0], ventasMaxUSD: TAMANOS[tamano][1], rentables, crecimientoMin: crecen ? 0.1 : undefined, precioMaxUSD: precio === 'todos' ? undefined : Number(precio) * 1e6 };
    return buscarEmpresas(p, f).filter((x) => conBolsa || x.tipo === 'privada');
  }, [p, pais, rubro, tamano, precio, rentables, crecen, conBolsa]);

  const sel = elegida ? privada(p, elegida) ?? null : null;
  const rubros = (Object.keys(RUBROS) as RubroId[]).sort((a, b) => RUBROS[a].nombre.localeCompare(RUBROS[b].nombre));

  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div>
          <h1>Comprar empresas</h1>
          <p className="secundario">Empresas que ya funcionan, en la Argentina y en Estados Unidos. Comprar una es más rápido que fundarla, pero hay que pagar lo que vale (y algo más para que los dueños quieran vender), y puede esconder problemas.</p>
        </div>
      </div>

      {sel && <Ficha x={sel} cerrar={() => setElegida(null)} />}

      <div className="tarjeta pila">
        <h2>Buscar</h2>
        <div className="fila" style={{ flexWrap: 'wrap', gap: 10 }}>
          <Segmentado etiqueta="País" opciones={[{ id: 'todos', nombre: 'Los dos' }, { id: 'AR', nombre: 'Argentina' }, { id: 'US', nombre: 'Estados Unidos' }]} valor={pais} onCambio={setPais} />
          <select value={rubro} onChange={(ev) => setRubro(ev.target.value as typeof rubro)} aria-label="Rubro" style={{ maxWidth: 260 }}>
            <option value="todos">Todos los rubros</option>
            {rubros.map((r) => <option key={r} value={r}>{RUBROS[r].nombre}</option>)}
          </select>
        </div>
        <div className="fila" style={{ flexWrap: 'wrap', gap: 10 }}>
          <Segmentado etiqueta="Tamaño (ventas por año)" opciones={[{ id: 'todas', nombre: 'Todas' }, { id: 'chicas', nombre: 'Hasta US$ 5 M' }, { id: 'medianas', nombre: 'US$ 5 a 100 M' }, { id: 'grandes', nombre: 'Más de US$ 100 M' }]} valor={tamano} onCambio={setTamano} />
          <Segmentado etiqueta="Precio" opciones={[{ id: 'todos', nombre: 'Cualquiera' }, { id: '1', nombre: 'Hasta US$ 1 M' }, { id: '10', nombre: 'Hasta US$ 10 M' }, { id: '100', nombre: 'Hasta US$ 100 M' }]} valor={precio} onCambio={setPrecio} />
        </div>
        <div className="fila" style={{ flexWrap: 'wrap', gap: 16 }}>
          <Interruptor valor={rentables} onCambio={setRentables}>Solo las que ganan plata</Interruptor>
          <Interruptor valor={crecen} onCambio={setCrecen}>Solo las que crecen más de 10% por año</Interruptor>
          <Interruptor valor={conBolsa} onCambio={setConBolsa}>Incluir las que cotizan en bolsa</Interruptor>
        </div>
        <p className="secundario chico">{lista.length === 0 ? 'Ninguna empresa cumple todo eso. Probá sacando algún filtro.' : `${lista.length} ${lista.length === 1 ? 'empresa' : 'empresas'}. Los montos están en dólares para poder comparar; en la ficha, en la moneda de su país.`}</p>
        {lista.length > 0 && (
          <div className="tabla-cont">
            <table className="tabla tabla-mercado">
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th className="n">Ventas por año</th>
                  <th className="n">Crece</th>
                  <th className="n">Margen</th>
                  <th className="n">Vale (aprox.)</th>
                </tr>
              </thead>
              <tbody>
                {(verTodas ? lista : lista.slice(0, 25)).map((x) => (
                  <tr key={x.id} className={`fila-click ${elegida === x.id ? 'elegida' : ''}`} onClick={() => (x.tipo === 'privada' ? setElegida(x.id) : ir('bolsa'))}>
                    <td>
                      <b>{x.nombre}</b>
                      <div className="secundario chico">{RUBROS[x.rubro].nombre} · {PAISES[x.pais].nombre} · {x.duenio}<span className="solo-movil"> · Vende {formatoMonedaCorto(x.ventasUSD * 100, 'USD')} por año, crece {formatoPorcentaje(x.crecimiento, 0)}</span></div>
                    </td>
                    <td className="n">{formatoMonedaCorto(x.ventasUSD * 100, 'USD')}</td>
                    <td className="n"><span className={x.crecimiento < 0 ? 'neg' : ''}>{formatoPorcentaje(x.crecimiento, 0)}</span></td>
                    <td className="n"><span className={x.margen < 0 ? 'neg' : ''}>{formatoPorcentaje(x.margen, 0)}</span></td>
                    <td className="n">{formatoMonedaCorto(x.valorUSD * 100, 'USD')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {lista.length > 25 && <button className="boton" style={{ alignSelf: 'center' }} onClick={() => setVerTodas(!verTodas)}>{verTodas ? 'Ver solo las primeras 25' : `Ver las ${lista.length} empresas`}</button>}
        {conBolsa && <p className="secundario chico">Las que cotizan en bolsa se abren en la pantalla de Bolsa: ahí se compran de a acciones.</p>}
      </div>
    </div>
  );
}

function Ficha({ x, cerrar }: { x: EmpresaPrivada; cerrar: () => void }) {
  const { partida: p } = useJuego();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [x.id]);
  const m = PAISES[x.pais].moneda;
  const v = valorPrivada(p, x);
  const S = sector(x.sector);
  const conocidos = problemasConocidos(x);
  const h = x.historial.slice(-40);
  const edad = Math.max(0, Math.floor(p.anioInicio + p.semana / 52) - x.anioFundacion);
  return (
    <div className="tarjeta pila ficha-bolsa" ref={ref}>
      <div className="fila" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0 }}>{x.nombre}</h2>
          <p className="secundario">
            {RUBROS[x.rubro].nombre} en {PAISES[x.pais].nombre}. Fundada en {x.anioFundacion} ({edad === 0 ? 'este año' : edad === 1 ? 'hace un año' : `hace ${edad} años`}), con unas {formatoNumero(x.empleados, 0)} personas trabajando.
          </p>
        </div>
        <button className="boton chico" onClick={cerrar}>Cerrar</button>
      </div>
      {x.estado === 'cerrada' && <p className="nota">Ya no está en venta: cerró o la compró otra empresa.</p>}
      <div className="metricas">
        <div className="metrica"><span className="etq">Vale (aprox.)</span><span className="val"><Valor texto={formatoMonedaCorto(v.valor, m)} titulo={`Cuánto vale ${x.nombre}`} pasos={[...v.pasos, 'Es lo que vale con los números que muestra. Los dueños van a pedir algo más para vender, y si esconde problemas vale menos.']} /></span><span className="pie">El negocio solo: {formatoMonedaCorto(v.negocio, m)}</span></div>
        <div className="metrica"><span className="etq">Ventas por año</span><span className="val">{formatoMonedaCorto(x.ventas, m)}</span><span className="pie">Crece {formatoPorcentaje(x.crecimiento, 0)} por año</span></div>
        <div className="metrica"><span className="etq">Gana (EBITDA) por año</span><span className={`val ${v.ebitda < 0 ? 'neg' : ''}`}>{formatoMonedaCorto(v.ebitda, m)}</span><span className="pie">{formatoPorcentaje(x.margen, 1)} de lo que vende (el sector, {formatoPorcentaje(S.margen, 0)})</span></div>
        <div className="metrica"><span className="etq">Deuda</span><span className="val">{formatoMonedaCorto(x.deuda, m)}</span><span className="pie">{v.ebitda <= 0 ? 'Y no gana plata' : x.deuda < v.ebitda * 0.1 ? 'Casi nada para lo que gana' : `${formatoNumero(x.deuda / v.ebitda, 1)} veces lo que gana en un año`} · Caja: {formatoMonedaCorto(x.caja, m)}</span></div>
      </div>
      <div className="grilla dos">
        <div className="tarjeta-interna">
          <h3>Sus dueños</h3>
          <p><b>{textoDuenio(x)}</b></p>
          <p className="secundario chico">{explicacionDuenio(x)}</p>
        </div>
        <div className="tarjeta-interna">
          <h3>La gente clave</h3>
          <ul className="lista-simple">
            {x.gente.map((g) => <li key={g.nombre}><b>{g.nombre}</b> <span className="secundario">· {g.cargo}</span></li>)}
          </ul>
          <p className="secundario chico">Si se van después de una compra, la empresa pierde clientes y conocimiento.</p>
        </div>
      </div>
      <div className="tarjeta-interna">
        <h3>Lo que no se ve</h3>
        {conocidos.length === 0 ? (
          <p className="secundario chico">Desde afuera solo se ven los números que muestra la empresa. Algunas esconden deudas, juicios, un cliente que se va o números inflados: una revisión a fondo (due diligence) antes de comprar descubre la mayoría.</p>
        ) : (
          <ul className="lista-simple">{conocidos.map((y) => <li key={y.tipo}>{textoProblema(y, x)}</li>)}</ul>
        )}
      </div>
      {h.length > 1 && (
        <GraficoLineas titulo={`Lo que vale (${m === 'USD' ? 'dólares' : 'pesos'})`} sinCero alto={180} etiquetas={h.map((y) => etiquetaMes(fecha(y.semana, p.anioInicio)))} series={[{ id: 'v', nombre: 'Vale', valores: h.map((y) => y.valor / 100) }]} formato={(n) => formatoMonedaCorto(n * 100, m)} />
      )}
      <p className="secundario chico">Pronto: hacer una oferta, revisarla a fondo y elegir cómo pagarla.</p>
    </div>
  );
}
