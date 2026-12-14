// Comprar empresas: el buscador de empresas privadas y de la bolsa, con la ficha de cada una.

import { useEffect, useMemo, useRef, useState } from 'react';
import { admiteSocio, costoRevision, deudaMaximaCompra, empresasParaPagar, fondoSocio, negociacion, plataTuyaCompra, revision, type PropuestaCompra } from '../../motor/adquisiciones/compra';
import { PAISES } from '../../datos/paises';
import type { PaisId, RubroId } from '../../datos/tipos';
import { buscarEmpresas, explicacionDuenio, privada, problemasConocidos, textoDuenio, textoProblema, valorPrivada, type FiltroMercado } from '../../motor/adquisiciones/mercado';
import { sector } from '../../motor/bolsa/mercado';
import { monedaDe, RUBROS } from '../../motor/contexto';
import type { AccionCompra } from '../../motor/simulacion';
import { fecha, textoFecha } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { EmpresaPrivada } from '../../motor/tipos';
import { CampoMoneda, Interruptor, Segmentado, Termino, Valor } from '../componentes/basicos';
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
      {x.estado === 'comprada' && <p className="nota">La compraste: está en tu holding.</p>}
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
      {x.estado === 'activa' && <PanelCompra x={x} />}
    </div>
  );
}

function PanelCompra({ x }: { x: EmpresaPrivada }) {
  const { partida: p, hacer } = useJuego();
  const m = PAISES[x.pais].moneda;
  const mf = monedaDe(p.fundador.pais);
  const v = valorPrivada(p, x);
  const sugerido = Math.max(100_000, Math.round((v.valor * 1.1) / 100_000) * 100_000);
  const [precio, setPrecio] = useState(sugerido);
  const [deuda, setDeuda] = useState(0);
  const [earnout, setEarnout] = useState(0);
  const [socio, setSocio] = useState(0);
  const [acciones, setAcciones] = useState(0);
  const pagables = empresasParaPagar(p);
  const [accionesDe, setAccionesDe] = useState(pagables[0]?.empresa.id ?? '');
  const de = pagables.find((y) => y.empresa.id === accionesDe);
  const n = negociacion(p, x.id);
  const rev = revision(p, x.id);
  const revisando = !!rev && rev.hasta > p.semana;
  const costoRev = costoRevision(p, x);
  const maxDeuda = deudaMaximaCompra(p, x);
  const base = { precio, deuda: Math.min(deuda, maxDeuda, precio), earnout };
  const conSocio = admiteSocio(p, x, base);
  const o: PropuestaCompra = { ...base, ...(conSocio && socio > 0 ? { socio } : {}), ...(de && !de.texto && acciones > 0 ? { acciones, accionesDe: de.empresa.id } : {}) };
  const tuya = plataTuyaCompra(p, x, o);
  const u = n?.ofertas.at(-1);
  const contra = u?.respuesta === 'contraoferta' && u.contraoferta && p.semana - u.semana <= 8 ? u : null;
  const bloqueada = !!n?.bloqueadaHasta && n.bloqueadaHasta > p.semana;
  const accion = (a: AccionCompra) => hacer({ tipo: 'comprarEmpresa', accion: a });
  return (
    <div className="tarjeta-interna pila">
      <h3>Comprarla</h3>
      <p className="chico">
        La pagás con tu plata (tenés {formatoMoneda(p.fundador.caja, mf)}) y entra a tu holding con un gerente: su gerente general de siempre, si se queda. Los dueños no te dicen cuánto quieren: ofertá y vas a ver si aceptan, contraofertan o se ofenden.
      </p>
      <div className="fila" style={{ flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <button className="boton" disabled={revisando || costoRev > p.fundador.caja || (!!rev && p.semana - rev.hasta < 52)} onClick={() => accion({ tipo: 'revisar', empresaId: x.id })}>
          {revisando ? 'La están revisando…' : rev && p.semana - rev.hasta < 52 ? 'Ya la revisaste' : `Revisarla a fondo (${formatoMonedaCorto(costoRev, mf)})`}
        </button>
        <span className="secundario chico">{revisando ? `Los resultados llegan en unas ${Math.max(1, rev!.hasta - p.semana)} semanas (al cierre del mes).` : 'Contadores y abogados miran sus papeles unas 6 semanas: suelen encontrar los problemas escondidos.'}</span>
      </div>
      {bloqueada ? (
        <p className="nota">Los dueños se cansaron de tus ofertas: no atienden hasta dentro de {Math.ceil((n!.bloqueadaHasta! - p.semana) / 4.33)} meses.</p>
      ) : (
        <>
          <div className="grilla tres">
            <label className="campo"><span>Precio por el 100%</span><CampoMoneda valor={precio} moneda={m} onCambio={setPrecio} etiqueta="Precio" /></label>
            <label className="campo"><span>Lo presta un banco (máx. {formatoMonedaCorto(maxDeuda, m)})</span><CampoMoneda valor={deuda} moneda={m} onCambio={(c) => setDeuda(Math.min(c, maxDeuda))} etiqueta="Deuda" /></label>
            <label className="campo"><span>Earn-out (extra si le va bien)</span><CampoMoneda valor={earnout} moneda={m} onCambio={(c) => setEarnout(Math.min(c, Math.round(precio / 2)))} etiqueta="Earn-out" /></label>
          </div>
          {(conSocio || pagables.length > 0) && (
            <div className="grilla dos">
              {conSocio && (
                <label className="campo">
                  <span>Socio: {fondoSocio(p, x)} pone el {formatoPorcentaje(socio, 0)}</span>
                  <input type="range" min={0} max={0.49} step={0.01} value={socio} onChange={(ev) => setSocio(Number(ev.target.value))} aria-label="Parte que pone el socio" />
                </label>
              )}
              {pagables.length > 0 && (
                <label className="campo">
                  <span>
                    Con acciones tuyas de{' '}
                    {pagables.length > 1 ? (
                      <select value={accionesDe} onChange={(ev) => setAccionesDe(ev.target.value)} aria-label="Empresa de las acciones">
                        {pagables.map((y) => <option key={y.empresa.id} value={y.empresa.id}>{y.empresa.nombre}</option>)}
                      </select>
                    ) : pagables[0].empresa.nombre}
                  </span>
                  {de?.texto ? <span className="secundario chico">{de.texto}</span> : <CampoMoneda valor={acciones} moneda={m} onCambio={setAcciones} etiqueta="Pago con acciones" />}
                </label>
              )}
            </div>
          )}
          <p className="secundario chico">
            <Termino id="lbo">Lo que presta el banco</Termino> queda como deuda de la empresa: ponés menos plata, pero paga intereses y si le va mal puede quebrar. <Termino id="earnout">El earn-out</Termino> se paga en dos años solo si las ventas crecen lo pactado: a los vendedores les vale menos que plata hoy (a un fondo, mucho menos).{conSocio ? ' Un fondo socio pone parte de la plata y se queda con esa parte de la empresa (sus dividendos y lo que cobre si se vende).' : ''}{pagables.length > 0 ? ' Pagar con acciones tuyas que cotizan te ahorra plata, pero a los vendedores les valen algo menos que efectivo y pasan a ser tus socios.' : ''}
          </p>
          <p className="chico">
            Ponés vos <Valor texto={formatoMoneda(tuya.total, mf)} titulo="Cuánto ponés vos" pasos={tuya.pasos} />
            {tuya.total > p.fundador.caja ? <span className="neg"> (no te alcanza)</span> : null}.
          </p>
          <div className="botonera">
            <button className="boton primario" disabled={tuya.total > p.fundador.caja || precio <= 0} onClick={() => { if (window.confirm(`¿Ofrecer ${formatoMoneda(precio, m)} por ${x.nombre}? Si aceptan, la compra se cierra en el acto.`)) accion({ tipo: 'ofertar', empresaId: x.id, ...o }); }}>Hacer la oferta</button>
            {contra && <button className="boton" onClick={() => { if (window.confirm(`¿Aceptar la contraoferta de ${formatoMoneda(contra.contraoferta!, m)}?`)) accion({ tipo: 'aceptarContraoferta', empresaId: x.id }); }}>Aceptar su contraoferta ({formatoMonedaCorto(contra.contraoferta!, m)})</button>}
          </div>
        </>
      )}
      {n && n.ofertas.length > 0 && (
        <div className="tabla-cont">
          <table className="tabla">
            <thead><tr><th>Cuándo</th><th className="n">Precio</th><th className="n">Banco</th><th className="n">Earn-out</th><th>Respuesta</th></tr></thead>
            <tbody>
              {n.ofertas.map((y, i) => (
                <tr key={i}>
                  <td>{textoFecha(fecha(y.semana, p.anioInicio))}</td>
                  <td className="n">{formatoMonedaCorto(y.precio, m)}</td>
                  <td className="n">{y.deuda > 0 ? formatoMonedaCorto(y.deuda, m) : '—'}</td>
                  <td className="n">{y.earnout > 0 ? formatoMonedaCorto(y.earnout, m) : '—'}</td>
                  <td>{y.respuesta === 'acepta' ? 'Aceptó' : y.respuesta === 'contraoferta' ? `Pide ${formatoMonedaCorto(y.contraoferta ?? 0, m)}` : 'Rechazó'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
