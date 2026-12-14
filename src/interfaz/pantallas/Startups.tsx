// Startups: invertir como ángel en las rondas a las que te invitan, seguir tus startups y armar tu propio fondo.

import { Fragment, useState } from 'react';
import { ETAPAS_STARTUP, FONDO } from '../../datos/startups';
import { monedaDe, RUBROS } from '../../motor/contexto';
import { fecha, textoFecha } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import {
  cupoRonda,
  disponibleFondo,
  multiploFondo,
  requisitosFondo,
  reputacionInversor,
  simularVentaStartup,
  tamanoMaximoFondo,
  tuParteFondo,
  usdCorto,
  valorFondo,
  valuacionStartup,
} from '../../motor/patrimonio/startups';
import type { AccionPatrimonio } from '../../motor/simulacion';
import type { FondoPropio, Startup } from '../../motor/tipos';
import { CampoMoneda, Interruptor, Pestanas, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { etiquetaMes } from '../componentes/historia';
import { useJuego } from '../juego';

type Vista = 'rondas' | 'tuyas' | 'fondo' | 'historial';

const bandera = (pais: string) => (pais === 'AR' ? '🇦🇷' : '🇺🇸');

function nombreEtapa(s: Startup): string {
  if (s.estado === 'cerrada') return 'Cerró';
  if (s.estado === 'vendida') return 'Vendida';
  if (s.estado === 'bolsa') return 'Salió a bolsa';
  return s.etapa ? ETAPAS_STARTUP[s.etapa].nombre : 'Recién empieza';
}

export function Startups() {
  const { partida: p, hacer } = useJuego();
  const st = p.startups;
  const [vista, setVista] = useState<Vista>('rondas');
  const accion = (a: AccionPatrimonio) => hacer({ tipo: 'patrimonio', accion: a });
  if (!st) return <div className="tarjeta"><p>Las startups aparecen al cerrar el primer mes.</p></div>;

  const moneda = monedaDe(p.fundador.pais);
  let valorHoy = 0;
  let costo = 0;
  for (const t of st.tuyas) {
    const s = st.lista.find((x) => x.id === t.startupId);
    if (s && s.estado === 'activa') valorHoy += t.acciones * s.precioUSD;
    costo += t.costoUSD;
  }
  const cobrado = st.resultados.reduce((t, r) => t + r.cobradoUSD, 0);
  const costoTotal = costo + st.resultados.reduce((t, r) => t + r.costoUSD, 0);
  const rondas = st.lista.filter((s) => s.estado === 'activa' && s.ronda && (s.ronda.paraVos || s.ronda.paraFondo)).sort((a, b) => a.ronda!.cierra - b.ronda!.cierra);
  const fondoVivo = st.fondos.find((f) => f.estado !== 'cerrado' && f.estado !== 'fracasado');

  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div>
          <h1>Startups</h1>
          <p className="secundario">Poné plata en empresas que recién empiezan. La mayoría cierra; unas pocas se venden o salen a bolsa y pagan por todas las demás. Con buena reputación podés armar tu propio fondo con plata de otros.</p>
        </div>
      </div>

      <div className="tarjeta">
        <div className="kpi-principal">
          <div className="k"><span className="etq"><Termino id="reputacionInversor">Reputación como inversor</Termino></span><span className="val">{Math.round(reputacionInversor(p))}/100</span></div>
          <div className="k"><span className="etq">Pusiste (en las que tenés)</span><span className="val">{usdCorto(costo)}</span><span className="chico secundario">{st.tuyas.length} startups</span></div>
          <div className="k"><span className="etq">Valen hoy</span><span className="val">{usdCorto(valorHoy)}</span><span className="chico secundario">A la valuación de su última ronda</span></div>
          <div className="k"><span className="etq">Ya cobraste</span><span className="val">{usdCorto(cobrado)}</span>{costoTotal > 0 && <span className="chico secundario">Múltiplo total: {formatoNumero((cobrado + valorHoy) / costoTotal, 2)}</span>}</div>
        </div>
      </div>

      <Pestanas<Vista>
        opciones={[
          { id: 'rondas', nombre: `Rondas para vos (${rondas.length})` },
          { id: 'tuyas', nombre: 'Tus startups' },
          { id: 'fondo', nombre: 'Tu fondo' },
          { id: 'historial', nombre: 'Historial' },
        ]}
        valor={vista}
        onCambio={setVista}
      />

      {vista === 'rondas' && (
        <div className="pila">
          <p className="secundario chico">Te invitan según tus contactos con inversores y tu reputación; a las mejores cuesta más entrar. Si ya tenés acciones, siempre te invitan a poner tu parte (<Termino id="proRata">pro rata</Termino>). El cheque mínimo es chico, pero lo más probable es perderlo.</p>
          {rondas.length === 0 && <div className="tarjeta"><p className="secundario">Ahora no hay rondas abiertas para vos. Aparecen nuevas todos los meses.</p></div>}
          <div className="grilla auto-ancha">
            {rondas.map((s) => <TarjetaRonda key={s.id} s={s} fondo={fondoVivo} accion={accion} />)}
          </div>
        </div>
      )}

      {vista === 'tuyas' && <TusStartups accion={accion} />}

      {vista === 'fondo' && (
        <div className="pila">
          {st.fondos.slice().reverse().map((f) => <TarjetaFondo key={f.id} f={f} accion={accion} />)}
          <NuevoFondo accion={accion} />
        </div>
      )}

      {vista === 'historial' && (
        <div className="tarjeta">
          <h2>Cómo terminaron tus startups</h2>
          {st.resultados.length === 0 ? <p className="secundario">Todavía ninguna terminó.</p> : (
            <div className="tabla-cont">
              <table className="tabla">
                <thead><tr><th>Startup</th><th>Cuándo</th><th>Cómo</th><th className="n">Pusiste</th><th className="n">Cobraste</th><th className="n">Múltiplo</th></tr></thead>
                <tbody>
                  {st.resultados.slice().reverse().map((r, i) => (
                    <tr key={i}>
                      <td className="fuerte">{r.nombre}</td>
                      <td className="chico">{textoFecha(fecha(r.semana, p.anioInicio))}</td>
                      <td className="chico">{{ cerro: 'Cerró', vendida: 'La compraron', bolsa: 'Salió a bolsa', vendiste: 'Vendiste tu parte' }[r.como]}</td>
                      <td className="n">{usdCorto(r.costoUSD)}</td>
                      <td className="n">{usdCorto(r.cobradoUSD)}</td>
                      <td className={`n ${r.cobradoUSD < r.costoUSD ? 'neg' : 'pos'}`}>{formatoNumero(r.costoUSD > 0 ? r.cobradoUSD / r.costoUSD : 0, 1)}x</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="chico secundario">Montos en dólares, antes de impuestos. En tu moneda: lo cobrado entra a tu bolsillo ({moneda}).</p>
        </div>
      )}
    </div>
  );
}

function TarjetaRonda({ s, fondo, accion }: { s: Startup; fondo?: FondoPropio; accion: (a: AccionPatrimonio) => void }) {
  const { partida: p } = useJuego();
  const r = s.ronda!;
  const yo = cupoRonda(p, s, false);
  const conFondo = r.paraFondo && fondo && (fondo.estado === 'invirtiendo' || fondo.tenencias.some((t) => t.startupId === s.id));
  const fc = conFondo ? cupoRonda(p, s, true) : null;
  const [monto, setMonto] = useState(Math.round(Math.max(yo.minimoUSD, Math.min(yo.proRataUSD || yo.minimoUSD, yo.maximoUSD))) * 100);
  const maxFondo = fc ? Math.min(fc.maximoUSD, disponibleFondo(p, fondo!)) : 0;
  const [montoFondo, setMontoFondo] = useState(fc ? Math.round(Math.min(maxFondo, Math.max(fc.minimoUSD, fondo!.tamanoUSD / 30))) * 100 : 0);
  const [ver, setVer] = useState(false);
  const tengo = p.startups!.tuyas.find((t) => t.startupId === s.id);
  const semanas = r.cierra - p.semana;
  const crec = s.arrUSD > 0 ? `${s.crecimiento >= 0 ? '+' : ''}${formatoPorcentaje(s.crecimiento, 0)} por año` : '';
  return (
    <div className="tarjeta pila" style={{ gap: 8 }}>
      <div className="fila" style={{ justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <div>
          <h3 style={{ margin: 0 }}>{bandera(s.pais)} {s.nombre}</h3>
          <span className="chico secundario">{RUBROS[s.rubro].nombre} · {s.fundadores}</span>
        </div>
        <span className="etiqueta-etapa">{ETAPAS_STARTUP[r.etapa].nombre}{r.baja && <span className="neg"> · para abajo</span>}</span>
      </div>
      <p style={{ margin: 0 }}>{s.idea}.</p>
      <div className="chico">
        <div>Vende por año (<Termino id="arr">ARR</Termino>): <b>{s.arrUSD > 0 ? usdCorto(s.arrUSD) : 'todavía nada'}</b>{crec && <span className="secundario"> · {crec}</span>}</div>
        <div>Pide <b>{usdCorto(r.montoUSD)}</b> valiendo <b>{usdCorto(r.preUSD)}</b> antes de la plata (<Termino id="preMoney">pre-money</Termino>)</div>
        <div className="secundario">Cierra en {semanas <= 1 ? 'una semana' : `${semanas} semanas`}{tengo ? ` · ya tenés el ${formatoPorcentaje(tengo.acciones / s.acciones, 2)}` : ''}</div>
      </div>
      {r.paraVos ? (
        yo.maximoUSD >= yo.minimoUSD ? (
          <div className="fila" style={{ gap: 8, alignItems: 'flex-end' }}>
            <label className="campo" style={{ flex: 1, minWidth: 150 }}><span>Con tu plata (hasta {usdCorto(yo.maximoUSD)})</span><CampoMoneda valor={monto} moneda="USD" onCambio={setMonto} etiqueta="Monto a invertir" /></label>
            <button className="boton primario" disabled={monto / 100 < yo.minimoUSD || monto / 100 > yo.maximoUSD + 1} onClick={() => accion({ tipo: 'invertirStartup', startupId: s.id, montoUSD: monto / 100 })}>Invertir</button>
          </div>
        ) : <p className="chico secundario">{r.tuyoUSD > 0 ? `Ya pusiste ${usdCorto(r.tuyoUSD)} en esta ronda.` : 'El cupo para ángeles ya se llenó.'}</p>
      ) : <p className="chico secundario">No te invitaron con tu plata personal.</p>}
      {fc && (maxFondo >= fc.minimoUSD ? (
        <div className="fila" style={{ gap: 8, alignItems: 'flex-end' }}>
          <label className="campo" style={{ flex: 1, minWidth: 150 }}><span>Con {fondo!.nombre} (hasta {usdCorto(maxFondo)})</span><CampoMoneda valor={montoFondo} moneda="USD" onCambio={setMontoFondo} etiqueta="Monto del fondo" /></label>
          <button className="boton" disabled={montoFondo / 100 < fc.minimoUSD || montoFondo / 100 > maxFondo + 1} onClick={() => accion({ tipo: 'invertirFondo', startupId: s.id, montoUSD: montoFondo / 100 })}>Con el fondo</button>
        </div>
      ) : <p className="chico secundario">{r.fondoUSD > 0 ? `Tu fondo ya puso ${usdCorto(r.fondoUSD)}.` : fc.maximoUSD < fc.minimoUSD ? 'El cupo para tu fondo ya se llenó.' : 'A tu fondo no le queda plata para invertir (lo que tiene se guarda para las comisiones).'}</p>)}
      <button className="enlace chico" style={{ alignSelf: 'flex-start' }} onClick={() => setVer(!ver)}>{ver ? 'Ocultar su historia' : 'Ver su historia'}</button>
      {ver && <Historia s={s} />}
    </div>
  );
}

function Historia({ s }: { s: Startup }) {
  const { partida: p } = useJuego();
  return (
    <ul className="chico" style={{ margin: 0 }}>
      <li>Nació en {textoFecha(fecha(Math.max(0, s.nacio), p.anioInicio))}.</li>
      {s.rondas.map((r, i) => <li key={`r${i}`}>{ETAPAS_STARTUP[r.etapa].nombre}: levantó {usdCorto(r.montoUSD)} valiendo {usdCorto(r.postUSD)}{r.baja ? ' (para abajo)' : ''}.</li>)}
      {s.vida.slice(-6).map((v, i) => <li key={i}>{textoFecha(fecha(v.semana, p.anioInicio))}: {v.texto}</li>)}
    </ul>
  );
}

function TusStartups({ accion }: { accion: (a: AccionPatrimonio) => void }) {
  const { partida: p } = useJuego();
  const st = p.startups!;
  const moneda = monedaDe(p.fundador.pais);
  const [ver, setVer] = useState<string | null>(null);
  if (st.tuyas.length === 0) return <div className="tarjeta"><p className="secundario">Todavía no pusiste plata en ninguna startup. Mirá las rondas a las que te invitaron.</p></div>;
  return (
    <div className="tarjeta">
      <div className="tabla-cont">
        <table className="tabla">
          <thead><tr><th>Startup</th><th>Etapa</th><th className="n">Pusiste</th><th className="n solo-compu">Tu parte</th><th className="n">Vale hoy</th><th className="n">Múltiplo</th><th></th></tr></thead>
          <tbody>
            {st.tuyas.map((t) => {
              const s = st.lista.find((x) => x.id === t.startupId)!;
              const vale = s.estado === 'activa' ? t.acciones * s.precioUSD : 0;
              const venta = simularVentaStartup(p, s.id);
              const puedeVender = s.etapa && ['serieA', 'serieB', 'serieC', 'serieD'].includes(s.etapa);
              return (
                <Fragment key={t.startupId}>
                  <tr className="clic" onClick={() => setVer(ver === s.id ? null : s.id)}>
                    <td><span className="fuerte">{bandera(s.pais)} {s.nombre}</span><div className="muychico secundario">{RUBROS[s.rubro].nombre}{s.ronda ? ' · levantando ronda' : ''}</div></td>
                    <td className="chico">{nombreEtapa(s)}</td>
                    <td className="n">{usdCorto(t.costoUSD)}</td>
                    <td className="n solo-compu">{formatoPorcentaje(t.acciones / s.acciones, 2)}</td>
                    <td className="n">{usdCorto(vale)}</td>
                    <td className={`n ${vale < t.costoUSD ? 'neg' : 'pos'}`}>{formatoNumero(vale / t.costoUSD, 1)}x</td>
                    <td>{puedeVender && venta && <span onClick={(e) => e.stopPropagation()}><Valor texto="Vender" titulo={`Vender tu parte de ${s.nombre}`} pasos={venta.pasos} /></span>}</td>
                  </tr>
                  {ver === s.id && (
                    <tr>
                      <td colSpan={7}>
                        <p className="chico" style={{ margin: '4px 0' }}>{s.idea}. Valuación hoy: {usdCorto(valuacionStartup(s))}. Ventas por año: {usdCorto(s.arrUSD)}.</p>
                        <Historia s={s} />
                        {puedeVender && venta && (
                          <button className="boton chico" style={{ marginTop: 6 }} onClick={() => accion({ tipo: 'venderStartup', startupId: s.id })}>Vender a otro inversor por {formatoMoneda(venta.neto, moneda)} limpios</button>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="chico secundario">Tocá una fila para ver su historia. Desde la Serie A podés vender tu parte a otro inversor, con {formatoPorcentaje(0.3, 0)} de descuento.</p>
    </div>
  );
}

function TarjetaFondo({ f, accion }: { f: FondoPropio; accion: (a: AccionPatrimonio) => void }) {
  const { partida: p } = useJuego();
  if (f.estado === 'fracasado') return <div className="tarjeta"><h2>{f.nombre}</h2><p className="secundario">No se pudo armar: no conseguiste suficientes inversores.</p></div>;
  if (f.estado === 'levantando') {
    const semanas = f.cierre - p.semana;
    return (
      <div className="tarjeta pila">
        <h2>{f.nombre}</h2>
        <p>Estás levantando <b>{usdCorto(f.metaUSD)}</b>. Faltan unas {semanas} semanas para saber cuánto conseguiste.</p>
        <p className="chico secundario">Influye tu reputación como inversor (cuánto te creen), cómo le fue a tus fondos anteriores y el ánimo de los inversores. Si pediste mucho más de lo que tu reputación justifica, vas a conseguir menos (o nada).</p>
      </div>
    );
  }
  const valor = valorFondo(p, f);
  const m = multiploFondo(p, f);
  const tuyo = tuParteFondo(p, f);
  const etapa = f.estado === 'invirtiendo' ? `Invirtiendo hasta ${textoFecha(fecha(f.finInversion, p.anioInicio))}` : f.estado === 'cosechando' ? `Ya no invierte en startups nuevas; termina en ${textoFecha(fecha(f.fin, p.anioInicio))}` : 'Cerrado';
  return (
    <div className="tarjeta pila">
      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{f.nombre}</h2>
        <span className="chico secundario">{etapa}</span>
      </div>
      <div className="kpi-principal">
        <div className="k"><span className="etq">Tamaño</span><span className="val">{usdCorto(f.tamanoUSD)}</span></div>
        <div className="k"><span className="etq">Invertido</span><span className="val">{usdCorto(f.invertidoUSD)}</span><span className="chico secundario">{f.tenencias.length} startups hoy</span></div>
        <div className="k"><span className="etq"><Termino id="multiploFondo">Múltiplo</Termino></span><span className={`val ${m < 1 ? 'neg' : ''}`}>{formatoNumero(m, 2)}x</span></div>
        <div className="k"><span className="etq">Devolvió</span><span className="val">{usdCorto(f.distribuidoUSD)}</span></div>
      </div>
      <div className="grilla dos">
        <div className="chico pila" style={{ gap: 4 }}>
          <div>Plata sin invertir: <b>{usdCorto(f.cajaUSD)}</b> ({usdCorto(disponibleFondo(p, f))} para startups; el resto se guarda para las comisiones).</div>
          <div>Lo que vale hoy lo que tiene: <b>{usdCorto(valor)}</b>.</div>
          <div>Te llevaste de <Termino id="comisionFondo">comisión</Termino> (después de pagar el equipo): <b>{usdCorto(f.comisionesUSD)}</b>.</div>
          <div><Termino id="carry">Carry</Termino> cobrado: <b>{usdCorto(f.carryUSD)}</b>{tuyo.carryUSD > 0 && <> · si se vendiera todo hoy, cobrarías {usdCorto(tuyo.carryUSD)} más</>}.</div>
          <div>Tu {formatoPorcentaje(FONDO.aporte, 0)} del fondo vale {usdCorto(tuyo.parteUSD)}.</div>
          {f.estado !== 'cerrado' && <Interruptor valor={f.automatico} onCambio={(v) => accion({ tipo: 'fondoAutomatico', fondoId: f.id, automatico: v })}>El equipo invierte solo en las rondas a las que lo invitan</Interruptor>}
        </div>
        {f.historial.length > 2 && (
          <GraficoLineas titulo="Múltiplo del fondo" alto={170} etiquetas={f.historial.map((h) => etiquetaMes(fecha(h.semana, p.anioInicio)))} series={[{ id: 'm', nombre: 'Múltiplo', valores: f.historial.map((h) => h.multiplo) }]} formato={(v) => `${formatoNumero(v, 2)}x`} />
        )}
      </div>
      {f.tenencias.length > 0 && (
        <div className="tabla-cont">
          <table className="tabla">
            <thead><tr><th>Startup</th><th>Etapa</th><th className="n">Puso</th><th className="n">Vale hoy</th><th className="n">Múltiplo</th></tr></thead>
            <tbody>
              {f.tenencias.map((t) => {
                const s = p.startups!.lista.find((x) => x.id === t.startupId)!;
                const vale = t.acciones * s.precioUSD;
                return (
                  <tr key={t.startupId}>
                    <td className="fuerte">{bandera(s.pais)} {s.nombre}</td>
                    <td className="chico">{nombreEtapa(s)}</td>
                    <td className="n">{usdCorto(t.invertidoUSD)}</td>
                    <td className="n">{usdCorto(vale)}</td>
                    <td className={`n ${vale < t.invertidoUSD ? 'neg' : 'pos'}`}>{formatoNumero(vale / t.invertidoUSD, 1)}x</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function NuevoFondo({ accion }: { accion: (a: AccionPatrimonio) => void }) {
  const { partida: p } = useJuego();
  const req = requisitosFondo(p);
  const maximo = tamanoMaximoFondo(p);
  const opciones = [10_000_000, 25_000_000, 50_000_000, 100_000_000, 250_000_000, 500_000_000, 1_000_000_000];
  const [meta, setMeta] = useState(opciones.filter((x) => x <= Math.max(maximo, 10_000_000)).slice(-1)[0]);
  const moneda = monedaDe(p.fundador.pais);
  return (
    <div className="tarjeta pila">
      <h2>Armar un <Termino id="fondoVC">fondo de capital de riesgo</Termino></h2>
      <p className="chico">
        Levantás plata de otros inversores. Ponés vos el {formatoPorcentaje(FONDO.aporte, 0)}, cobrás {formatoPorcentaje(FONDO.comision, 0)} por año de comisión (con eso pagás el equipo) y te llevás el {formatoPorcentaje(FONDO.carry, 0)} de las ganancias, después de devolverles su plata. Dura {FONDO.aniosVida} años: los primeros {FONDO.aniosInversion} invierte; al final, lo que quede se vende con descuento.
      </p>
      {!req.ok ? (
        <ul className="chico">{req.motivos.map((m) => <li key={m}>{m}</li>)}</ul>
      ) : (
        <>
          <p className="chico">Con tu reputación, lo razonable es pedir hasta <b>{usdCorto(maximo)}</b>. Pedir más se puede, pero vas a conseguir menos (y si no llegás al 40%, no se arma).</p>
          <div className="fila" style={{ gap: 10, alignItems: 'flex-end' }}>
            <label className="campo"><span>Tamaño que salís a buscar</span>
              <select value={meta} onChange={(e) => setMeta(Number(e.target.value))} style={{ width: 'auto' }}>
                {opciones.map((x) => <option key={x} value={x}>{usdCorto(x)}{x > maximo ? ' (más de lo razonable)' : ''}</option>)}
              </select>
            </label>
            <button className="boton primario" onClick={() => accion({ tipo: 'levantarFondo', metaUSD: meta })}>Salir a levantar</button>
          </div>
          <p className="chico secundario">Necesitás tener a mano tu {formatoPorcentaje(FONDO.aporte, 0)} ({usdCorto(meta * FONDO.aporte)}) más los abogados y viajes (entre {usdCorto(FONDO.costoLevantar[0])} y {usdCorto(FONDO.costoLevantar[1])}), en tu moneda: {moneda}.</p>
        </>
      )}
    </div>
  );
}
