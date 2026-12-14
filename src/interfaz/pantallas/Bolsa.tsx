// Bolsa: los índices, tu cartera de acciones y todas las empresas que cotizan, con su ficha para comprar o vender.

import { useEffect, useMemo, useRef, useState } from 'react';
import { MERCADOS_BOLSA, SECTORES_BOLSA } from '../../datos/bolsa';
import { PAISES } from '../../datos/paises';
import type { PaisId, SectorBolsaId } from '../../datos/tipos';
import { aMonedaFundador, costoCompra, posicion, resultadoVenta, TOPE_PARTICIPACION, valorCartera } from '../../motor/bolsa/cartera';
import { capitalizacion, ratios, sector, valorFondo, puntos, ultimoValor, variacion } from '../../motor/bolsa/mercado';
import { monedaDe } from '../../motor/contexto';
import { fecha } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje, redondear } from '../../motor/nucleo/dinero';
import type { EmpresaPublica, HistorialPrecio } from '../../motor/tipos';
import { CampoMoneda, CampoNumero, Deslizador, Segmentado, Termino, Valor } from '../componentes/basicos';
import { costoOPA, defensaDe, deudaMaximaOPA, ultimaOPA } from '../../motor/adquisiciones/hostil';
import { GraficoLineas } from '../componentes/graficos';
import { etiquetaMes } from '../componentes/historia';
import { useJuego } from '../juego';

type Orden = 'grandes' | 'suben' | 'caen' | 'dividendos';

function Variacion({ v }: { v: number | null }) {
  if (v == null) return <span className="secundario">—</span>;
  return <span className={v < 0 ? 'neg' : v > 0 ? 'pos' : ''}>{v > 0 ? '+' : ''}{formatoPorcentaje(v, 1)}</span>;
}

export function Bolsa() {
  const { partida: p } = useJuego();
  const [pais, setPais] = useState<'todos' | PaisId>('todos');
  const [sec, setSec] = useState<'todos' | SectorBolsaId>('todos');
  const [orden, setOrden] = useState<Orden>('grandes');
  const [verTodas, setVerTodas] = useState(false);
  const [elegida, setElegida] = useState<string | null>(null);
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const enUSD = (e: EmpresaPublica) => capitalizacion(e) / 100 / p.mundo.paises[e.pais].tipoDeCambio;

  const lista = useMemo(() => {
    const l = p.bolsa.empresas.filter((e) => e.estado === 'cotiza' && (pais === 'todos' || e.pais === pais) && (sec === 'todos' || e.sector === sec));
    const anio = (e: EmpresaPublica) => variacion(e.historial, p.semana, 52) ?? 0;
    const sem = (e: EmpresaPublica) => e.precio / e.precioSemanaAnterior - 1;
    if (orden === 'grandes') l.sort((a, b) => enUSD(b) - enUSD(a));
    else if (orden === 'suben') l.sort((a, b) => sem(b) - sem(a));
    else if (orden === 'caen') l.sort((a, b) => sem(a) - sem(b));
    else l.sort((a, b) => ratios(b).rendimientoDividendo - ratios(a).rendimientoDividendo || anio(b) - anio(a));
    return l;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, pais, sec, orden]);

  const sel = elegida ? p.bolsa.empresas.find((e) => e.id === elegida) ?? null : null;
  const cartera = f.cartera.map((x) => ({ x, e: p.bolsa.empresas.find((y) => y.id === x.empresaId) })).filter((y): y is { x: typeof y.x; e: EmpresaPublica } => !!y.e);
  const totalCartera = valorCartera(p);
  const costoCartera = cartera.filter((y) => y.e.estado === 'cotiza').reduce((s, y) => s + y.x.costo, 0);

  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div>
          <h1>Bolsa</h1>
          <p className="secundario">Las empresas que cotizan en Buenos Aires y en Nueva York. Podés comprar sus acciones con tu plata personal: suben y bajan todas las semanas.</p>
        </div>
      </div>

      <div className="grilla dos">
        {(['US', 'AR'] as PaisId[]).map((x) => {
          const i = p.bolsa.indices.find((y) => y.id === `pais-${x}`)!;
          return <TarjetaIndice key={x} nombre={i.nombre} historial={i.historial} anioInicio={p.anioInicio} semana={p.semana} bajada={x === 'AR' ? 'En pesos: con la inflación sube aunque en dólares no gane nada.' : 'En dólares.'} />;
        })}
      </div>

      <div className="tarjeta">
        <h2>Tu cartera</h2>
        {cartera.length === 0 ? (
          <p className="secundario">Todavía no tenés acciones. Elegí una empresa de la lista para ver su ficha y comprar. Se pagan con tu plata personal ({formatoMoneda(f.caja, moneda)} hoy), no con la de tu empresa.</p>
        ) : (
          <>
            <div className="kpi-principal" style={{ marginBottom: 10 }}>
              <div className="k"><span className="etq">Valen hoy</span><span className="val">{formatoMoneda(totalCartera, moneda)}</span></div>
              <div className="k"><span className="etq">Te costaron</span><span className="val">{formatoMoneda(costoCartera, moneda)}</span></div>
              <div className="k"><span className="etq">Ganancia o pérdida</span><span className={`val ${totalCartera < costoCartera ? 'neg' : ''}`}>{formatoMoneda(totalCartera - costoCartera, moneda)}</span></div>
            </div>
            <div className="tabla-cont">
              <table className="tabla">
                <thead><tr><th>Empresa</th><th className="n">Acciones</th><th className="n">Valen</th><th className="n">Costaron</th><th className="n">Resultado</th></tr></thead>
                <tbody>
                  {cartera.map(({ x, e }) => {
                    const vale = e.estado === 'cotiza' ? aMonedaFundador(p, e.pais, e.precio * x.acciones) : 0;
                    return (
                      <tr key={x.empresaId} className="fila-click" onClick={() => setElegida(e.id)}>
                        <td><b>{e.nombre}</b> <span className="secundario chico">{e.ticker}{e.estado === 'quebrada' ? ' · quebró' : e.estado === 'retirada' ? ' · dejó de cotizar' : ''}</span></td>
                        <td className="n">{formatoNumero(x.acciones, 0)}</td>
                        <td className="n">{formatoMoneda(vale, moneda)}</td>
                        <td className="n">{formatoMoneda(x.costo, moneda)}</td>
                        <td className="n"><Variacion v={x.costo > 0 ? vale / x.costo - 1 : null} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {sel && <Ficha e={sel} cerrar={() => setElegida(null)} />}

      <div className="tarjeta pila">
        <h2>Empresas que cotizan</h2>
        <div className="fila" style={{ flexWrap: 'wrap', gap: 10 }}>
          <Segmentado etiqueta="Bolsa" opciones={[{ id: 'todos', nombre: 'Las dos' }, { id: 'US', nombre: 'Nueva York' }, { id: 'AR', nombre: 'Buenos Aires' }]} valor={pais} onCambio={setPais} />
          <select value={sec} onChange={(ev) => setSec(ev.target.value as typeof sec)} aria-label="Sector" style={{ maxWidth: 260 }}>
            <option value="todos">Todos los sectores</option>
            {SECTORES_BOLSA.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
          <Segmentado etiqueta="Orden" opciones={[{ id: 'grandes', nombre: 'Más grandes' }, { id: 'suben', nombre: 'Más suben' }, { id: 'caen', nombre: 'Más caen' }, { id: 'dividendos', nombre: 'Dividendos' }]} valor={orden} onCambio={setOrden} />
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-bolsa">
            <thead>
              <tr>
                <th>Empresa</th>
                <th className="n">Precio</th>
                <th className="n">Semana</th>
                <th className="n">Un año</th>
                <th className="n"><Termino id="precioGanancia">P/G</Termino></th>
                <th className="n"><Termino id="dividendo">Dividendo</Termino></th>
                <th className="n"><Termino id="capitalizacion">Vale (US$)</Termino></th>
              </tr>
            </thead>
            <tbody>
              {(verTodas ? lista : lista.slice(0, 20)).map((e) => {
                const r = ratios(e);
                return (
                  <tr key={e.id} className={`fila-click ${elegida === e.id ? 'elegida' : ''}`} onClick={() => setElegida(e.id)}>
                    <td>
                      <b>{e.nombre}</b>
                      <div className="secundario chico">{e.ticker} · {sector(e.sector).nombre} · {e.pais === 'AR' ? 'Buenos Aires' : 'Nueva York'}{posicion(p, e.id) ? ' · tenés' : ''}</div>
                    </td>
                    <td className="n">{formatoMoneda(redondear(e.precio), PAISES[e.pais].moneda, true)}</td>
                    <td className="n"><Variacion v={e.precio / e.precioSemanaAnterior - 1} /></td>
                    <td className="n"><Variacion v={variacion(e.historial, p.semana, 52)} /></td>
                    <td className="n">{r.pe == null ? <span className="secundario">pierde</span> : formatoNumero(r.pe, 1)}</td>
                    <td className="n">{r.rendimientoDividendo > 0 ? formatoPorcentaje(r.rendimientoDividendo, 1) : <span className="secundario">—</span>}</td>
                    <td className="n">{formatoMonedaCorto(enUSD(e) * 100, 'USD')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {lista.length > 20 && <button className="boton" style={{ alignSelf: 'center' }} onClick={() => setVerTodas(!verTodas)}>{verTodas ? 'Ver solo las primeras 20' : `Ver las ${lista.length} empresas`}</button>}
      </div>

      <div className="tarjeta">
        <h2>Sectores</h2>
        <p className="secundario chico">Índices de cada sector, sumando las dos bolsas (en dólares). Empezaron todos en 1.000.</p>
        <div className="tabla-cont">
          <table className="tabla tabla-sectores">
            <thead><tr><th>Sector</th><th className="n">Índice</th><th className="n">Un año</th><th className="n">Cinco años</th></tr></thead>
            <tbody>
              {p.bolsa.indices.filter((i) => i.sector).map((i) => (
                <tr key={i.id} className="fila-click" onClick={() => { setSec(i.sector!); setPais('todos'); }}>
                  <td><b>{i.nombre}</b><div className="secundario chico descripcion-sector">{sector(i.sector!).descripcion}</div></td>
                  <td className="n">{formatoNumero(i.valor, 0)}</td>
                  <td className="n"><Variacion v={variacion(i.historial, p.semana, 52)} /></td>
                  <td className="n"><Variacion v={variacion(i.historial, p.semana, 260)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function TarjetaIndice({ nombre, historial, anioInicio, semana, bajada }: { nombre: string; historial: HistorialPrecio; anioInicio: number; semana: number; bajada: string }) {
  const h = puntos(historial, semana - 104);
  const ultimo = ultimoValor(historial);
  return (
    <div className="tarjeta">
      <div className="fila" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 style={{ margin: 0 }}>{nombre}</h2>
        <span className="num fuerte">{formatoNumero(ultimo, 0)}</span>
      </div>
      <p className="secundario chico">
        Semana <Variacion v={variacion(historial, semana, 1)} /> · Un año <Variacion v={variacion(historial, semana, 52)} /> · {bajada}
      </p>
      <GraficoLineas titulo={historial.length && historial[0] > semana - 104 ? 'Desde que empezó tu historia' : 'Últimos dos años'} sinCero alto={170} etiquetas={h.map((x) => etiquetaMes(fecha(x.s, anioInicio)))} series={[{ id: 'i', nombre, valores: h.map((x) => x.v) }]} formato={(v) => formatoNumero(v, 0)} />
    </div>
  );
}

function Ficha({ e, cerrar }: { e: EmpresaPublica; cerrar: () => void }) {
  const { partida: p, hacer } = useJuego();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [e.id]);
  const [plazo, setPlazo] = useState<'2' | '10'>('2');
  const [cantidad, setCantidad] = useState(10);
  const f = p.fundador;
  const mf = monedaDe(f.pais);
  const mb = PAISES[e.pais].moneda;
  const r = ratios(e);
  const fondo = valorFondo(p.mundo, e);
  const pos = posicion(p, e.id);
  const S = sector(e.sector);
  const desde = p.semana - (plazo === '2' ? 104 : 520);
  const h = puntos(e.historial, desde);
  const compra = e.estado === 'cotiza' && cantidad >= 1 ? costoCompra(p, e, cantidad) : null;
  const venta = pos && e.estado === 'cotiza' ? resultadoVenta(p, e, pos, Math.min(pos.acciones, cantidad)) : null;
  const maxCompra = Math.max(0, Math.floor(TOPE_PARTICIPACION * e.acciones) - (pos?.acciones ?? 0));
  const alcanza = Math.max(0, Math.floor(f.caja / Math.max(1, aMonedaFundador(p, e.pais, e.precio) * (1 + MERCADOS_BOLSA[e.pais].comision))));
  const ur = e.ultimoResultado;
  const accion = (operacion: 'comprar' | 'vender') => hacer({ tipo: 'bolsa', operacion, empresaId: e.id, acciones: cantidad });

  return (
    <div className="tarjeta pila ficha-bolsa" ref={ref}>
      <div className="fila" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0 }}>{e.nombre} <span className="secundario chico">{e.ticker} · {MERCADOS_BOLSA[e.pais].nombre}</span></h2>
          <p className="secundario">{e.descripcion}</p>
        </div>
        <button className="boton chico" onClick={cerrar}>Cerrar</button>
      </div>
      {e.estado === 'quebrada' && <p className="nota">Quebró y dejó de cotizar: sus acciones ya no valen nada.</p>}
      {e.estado === 'retirada' && <p className="nota">La bolsa la sacó de la cotización: sigue funcionando como empresa privada, pero sus acciones ya no se compran ni se venden acá.</p>}
      <div className="metricas">
        <div className="metrica"><span className="etq">Precio</span><span className="val">{formatoMoneda(redondear(e.precio), mb, true)}</span><span className="pie">Semana <Variacion v={e.precio / e.precioSemanaAnterior - 1} /></span></div>
        <div className="metrica"><span className="etq">Valor de fondo por acción</span><span className="val"><Valor texto={formatoMoneda(redondear(fondo.porAccion), mb, true)} titulo={`Valor de fondo de ${e.nombre}`} pasos={[...fondo.pasos, 'El precio de cada semana se mueve con el mercado y las noticias, pero con el tiempo vuelve hacia este valor.']} /></span><span className="pie">{e.precio > fondo.porAccion * 1.1 ? 'Está cara' : e.precio < fondo.porAccion * 0.9 ? 'Está barata' : 'Cerca de lo que vale'}</span></div>
        <div className="metrica"><span className="etq">Ventas por año</span><span className="val">{formatoMonedaCorto(e.ventas, mb)}</span><span className="pie">Crece {formatoPorcentaje(e.crecimiento, 0)} por año</span></div>
        <div className="metrica"><span className="etq">Ganancia por año</span><span className={`val ${r.gananciaAnual < 0 ? 'neg' : ''}`}>{formatoMonedaCorto(r.gananciaAnual, mb)}</span><span className="pie">{formatoPorcentaje(e.margen, 1)} de lo que vende</span></div>
        <div className="metrica"><span className="etq"><Termino id="precioGanancia">Precio sobre ganancia</Termino></span><span className="val">{r.pe == null ? 'Pierde plata' : formatoNumero(r.pe, 1)}</span><span className="pie">El sector suele pagar {formatoNumero(S.multiploGanancia, 0)}</span></div>
        <div className="metrica"><span className="etq"><Termino id="dividendo">Dividendos del año</Termino></span><span className="val">{r.rendimientoDividendo > 0 ? formatoPorcentaje(r.rendimientoDividendo, 1) : 'No reparte'}</span><span className="pie">Reparte {formatoPorcentaje(e.reparto, 0)} de lo que gana</span></div>
        <div className="metrica"><span className="etq"><Termino id="capitalizacion">Vale en la bolsa</Termino></span><span className="val">{formatoMonedaCorto(capitalizacion(e), mb)}</span><span className="pie">{formatoNumero(e.acciones / 1e6, 0)} millones de acciones</span></div>
        <div className="metrica"><span className="etq">Deuda</span><span className="val">{formatoMonedaCorto(e.deuda, mb)}</span><span className="pie">{formatoNumero(e.deuda / Math.max(1, e.ventas), 1)} veces sus ventas</span></div>
      </div>
      {ur && (
        <p className="chico">
          <b>Último trimestre:</b> {ur.ganancia >= 0 ? 'ganó' : 'perdió'} {formatoMonedaCorto(Math.abs(ur.ganancia), mb)}; el mercado esperaba {ur.esperado >= 0 ? 'ganar' : 'perder'} {formatoMonedaCorto(Math.abs(ur.esperado), mb)}. La acción {ur.movimiento >= 0 ? 'subió' : 'cayó'} {formatoPorcentaje(Math.abs(ur.movimiento), 1)} con el anuncio.
        </p>
      )}
      <div>
        <Segmentado etiqueta="Plazo del gráfico" opciones={[{ id: '2', nombre: 'Dos años' }, { id: '10', nombre: 'Diez años' }]} valor={plazo} onCambio={setPlazo} />
        <GraficoLineas titulo={`Precio de la acción (${mb === 'USD' ? 'dólares' : 'pesos'})`} sinCero alto={200} etiquetas={h.map((x) => etiquetaMes(fecha(x.s, p.anioInicio)))} series={[{ id: 'p', nombre: 'Precio', valores: h.map((x) => x.v / 100) }]} formato={(v) => formatoNumero(v, v < 10 ? 2 : 0)} />
      </div>
      {e.estado === 'cotiza' && (
        <div className="tarjeta-interna pila">
          <h3>Comprar o vender</h3>
          {pos && <p className="chico">Tenés <b>{formatoNumero(pos.acciones, 0)}</b> acciones ({formatoPorcentaje(pos.acciones / e.acciones, pos.acciones / e.acciones < 0.001 ? 4 : 2)} de la empresa). Te costaron {formatoMoneda(pos.costo, mf)}.</p>}
          <div className="fila" style={{ flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
            <CampoNumero etiqueta="Acciones" valor={cantidad} onCambio={(n) => setCantidad(Math.max(1, Math.round(n)))} min={1} />
            <button className="boton chico" onClick={() => setCantidad(Math.max(1, Math.min(maxCompra, alcanza)))}>Todo lo que me alcanza ({formatoNumero(Math.min(maxCompra, alcanza), 0)})</button>
            {pos && <button className="boton chico" onClick={() => setCantidad(pos.acciones)}>Todas las mías</button>}
          </div>
          {compra && (
            <p className="chico">
              Comprar te cuesta <Valor texto={formatoMoneda(compra.total, mf)} titulo="Cuánto cuesta la compra" pasos={compra.pasos} />{compra.total > f.caja ? <span className="neg"> (tenés {formatoMoneda(Math.max(0, f.caja), mf)})</span> : null}.
              {venta && <> Vender {formatoNumero(Math.min(pos!.acciones, cantidad), 0)} te deja <Valor texto={formatoMoneda(venta.neto, mf)} titulo="Cuánto te queda de la venta" pasos={venta.pasos} />.</>}
            </p>
          )}
          <div className="botonera">
            <button className="boton primario" disabled={!compra || compra.total > f.caja} onClick={() => accion('comprar')}>Comprar</button>
            {pos && <button className="boton" onClick={() => accion('vender')}>Vender</button>}
          </div>
          <p className="secundario chico">Se paga con tu plata personal. Comisión del agente: {formatoPorcentaje(MERCADOS_BOLSA[e.pais].comision, 1)}. Una orden grande mueve el precio. Por la bolsa se puede llegar hasta el {formatoPorcentaje(TOPE_PARTICIPACION, 0)} de una empresa.</p>
        </div>
      )}
      {e.estado === 'cotiza' && !e.empresaId && <PanelOPA e={e} />}
    </div>
  );
}

function PanelOPA({ e }: { e: EmpresaPublica }) {
  const { partida: p, hacer } = useJuego();
  const [abierto, setAbierto] = useState(false);
  const [prima, setPrima] = useState(0.35);
  const [deuda, setDeuda] = useState(0);
  const mf = monedaDe(p.fundador.pais);
  const mb = PAISES[e.pais].moneda;
  const defensa = defensaDe(p, e);
  const previa = ultimaOPA(p, e.id);
  const espera = previa && p.semana - previa.semana < 52;
  const maxDeuda = deudaMaximaOPA(e);
  const c = costoOPA(p, e, prima, Math.min(deuda, maxDeuda));
  return (
    <div className="tarjeta-interna pila">
      <div className="fila" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <h3 style={{ margin: 0 }}>Comprarla entera</h3>
        {!abierto && <button className="boton chico" onClick={() => setAbierto(true)}>Ver cómo</button>}
      </div>
      {abierto && (
        <>
          <p className="chico">
            Hacés una <Termino id="opa">oferta pública</Termino> a todos sus accionistas: un precio por acción más alto que el de hoy. Si venden suficientes, deja de cotizar y pasa a tu holding. Si no, perdés lo que cobran bancos y abogados.
          </p>
          {defensa === 'dobleVoto' ? (
            <p className="nota">Su fundador tiene acciones con más votos: controla la empresa y no se puede comprar sin él.</p>
          ) : espera ? (
            <p className="nota">Ya hiciste una oferta hace menos de un año ({previa!.resultado === 'fracaso' ? 'fracasó' : 'se la llevó otro comprador'}).</p>
          ) : (
            <>
              {defensa === 'pildora' && <p className="nota">Tiene <Termino id="pildora">píldora venenosa</Termino>: comprarla contra la voluntad del directorio sale bastante más caro.</p>}
              <div className="grilla dos">
                <Deslizador etiqueta="Prima sobre el precio de hoy" valor={prima} min={0} max={1} paso={0.01} onCambio={setPrima} texto={`${formatoPorcentaje(prima, 0)} más: ${formatoMoneda(redondear(c.porAccion), mb, true)} por acción`} />
                <label className="campo"><span>Lo presta un banco (máx. {formatoMonedaCorto(maxDeuda, mb)})</span><CampoMoneda valor={deuda} moneda={mb} onCambio={(x) => setDeuda(Math.min(x, maxDeuda))} etiqueta="Deuda" /></label>
              </div>
              <p className="chico">
                Ponés vos <Valor texto={formatoMonedaCorto(c.tuPlata, mf)} titulo="Cuánto cuesta la oferta" pasos={c.pasos} />
                {c.tuPlata > p.fundador.caja ? <span className="neg"> (no te alcanza)</span> : null}. Con poca prima, los accionistas no venden; si el directorio no la quiere, puede aparecer otro comprador que pague más.
              </p>
              <button className="boton primario" style={{ alignSelf: 'flex-start' }} disabled={c.tuPlata > p.fundador.caja} onClick={() => { if (window.confirm(`¿Ofrecer ${formatoMoneda(redondear(c.porAccion), mb, true)} por cada acción de ${e.nombre}? Los honorarios (${formatoMoneda(c.honorarios, mf)}) se pagan aunque fracase.`)) hacer({ tipo: 'comprarEmpresa', accion: { tipo: 'opa', empresaId: e.id, prima, deuda: Math.min(deuda, maxDeuda) } }); }}>Lanzar la oferta</button>
            </>
          )}
        </>
      )}
    </div>
  );
}
