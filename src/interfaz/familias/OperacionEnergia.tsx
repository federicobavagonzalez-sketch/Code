// Energía: la petrolera chica (pozos viejos que caen cada año, el barril que pone el mundo, estimular, perforar,
// entrar como socio, cubrir el precio) y las renovables (proyectos que pasan años en papeles, se venden listos o se
// construyen con deuda del proyecto, y después producen con el sol o con la diferencia de precios entre horas).

import { useState } from 'react';
import { deUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  capexActivo, datosPet, datosRen, desarrolloTotal, deudaPosible, demandaInstalacion, enOperacion, gananciaAnualUSD, margenBarril, precioBarrilUSD,
  semanasObra, tecnicosNecesarios, textoEtapa, valorActivo, valorPozosUSD, vigentes,
} from '../../motor/familias/energia';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear } from '../../motor/nucleo/dinero';
import type { ActivoEnergia, Empresa, EstadoEnergia } from '../../motor/tipos';
import { Interruptor, Metricas, Progreso, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

type Accion = (a: Record<string, unknown>, silencioso?: boolean) => void;

export function OperacionEnergia({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const fam = familiaDe(e);
  const accion: Accion = (a, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const ind = (k: string, por = 1) => cierres.map((c) => (c.indicadores[k] != null ? (c.indicadores[k] as number) * por : null));
  const petroleo = e.rubro === 'petroleo';

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Ventas por mes (en dólares)"
            descripcion={petroleo ? 'Lo que pagan por tu crudo y tu gas: sube y baja con el precio del barril y cae a medida que los pozos se gastan.' : e.rubro === 'solar' ? 'Energía vendida y techos instalados. Los parques producen más en verano.' : 'Diferencia de precios y contratos de capacidad.'}
            etiquetas={etiquetas}
            series={[{ id: 'v', nombre: 'Ventas', valores: ind('ventasUSD') }]}
            formato={(v) => `US$ ${formatoNumero(v, 0)}`}
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo={petroleo ? 'Precio obtenido por barril (dólares)' : e.rubro === 'solar' ? 'Precio obtenido por MWh (dólares)' : 'Ingreso por MWh movido (dólares)'}
            descripcion={petroleo ? 'Lo pone el mundo: no lo elegís. Para dormir tranquilo, se puede fijar con una cobertura.' : 'Con contrato es estable; sin contrato, sigue al mercado.'}
            etiquetas={etiquetas}
            series={[{ id: 'p', nombre: 'Precio', valores: ind('precioUSD') }]}
            formato={(v) => formatoNumero(v, 1)}
          />
        </div>
      </div>

      {petroleo ? <Petroleo e={e} accion={accion} /> : <Renovables e={e} accion={accion} />}
    </div>
  );
}

function Mantenimiento({ e, accion }: { e: Empresa; accion: Accion }) {
  const o = e.operacion as EstadoEnergia;
  return (
    <Segmentado
      etiqueta="Mantenimiento"
      opciones={[{ id: 'minimo', nombre: 'Mínimo' }, { id: 'normal', nombre: 'Normal' }, { id: 'preventivo', nombre: 'Preventivo' }]}
      valor={o.mantenimiento}
      onCambio={(v) => accion({ tipo: 'mantenimiento', valor: v })}
    />
  );
}

// ---------------- Petróleo ----------------

function Petroleo({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoEnergia;
  const moneda = monedaDe(e.pais);
  const P = datosPet();
  const propios = vigentes(o).filter((a) => a.clase === 'maduro' || a.clase === 'relleno');
  const otros = vigentes(o).filter((a) => a.clase === 'noConvencional' || a.clase === 'exploratorio');
  const yacimientos = o.ofertas.filter((x) => x.tipo === 'yacimiento');
  const socios = o.ofertas.filter((x) => x.tipo === 'socio');
  const compras = o.ofertas.filter((x) => x.tipo === 'compra');
  const costoEstimular = redondear(deUSD(p, e.pais, P.estimulacion.costoUSD[e.pais]) * o.costoEquipos / Math.sqrt(o.equipos));
  const costoPerforar = redondear(deUSD(p, e.pais, P.relleno.costoUSD[e.pais]) * o.costoEquipos);
  return (
    <>
      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>Tus pozos</h2>
          <span className="secundario chico">{propios.reduce((s, a) => s + a.pozos, 0)} pozos</span>
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr><th>Yacimiento</th><th className="n">Barriles por día</th><th className="n">Reservas</th><th className="n">Margen por barril</th><th className="n">Vale</th><th></th></tr>
            </thead>
            <tbody>
              {propios.map((a) => {
                const m = margenBarril(p, e, o, a);
                const andando = a.etapa === 'operacion';
                return (
                  <tr key={a.id}>
                    <td data-etiqueta="Yacimiento">
                      <b>{a.nombre}</b>
                      <div className="secundario muychico">
                        {a.pozos} {a.pozos === 1 ? 'pozo' : 'pozos'}{a.clase === 'relleno' ? ' nuevo' : ''} · {textoEtapa(a)}
                        {a.parados > 0 ? <span className="estado aviso"> {a.parados} parados</span> : null}
                        {a.semanasObra > 0 && andando ? <span className="estado"> estimulando ({a.semanasObra} sem.)</span> : null}
                      </div>
                    </td>
                    <td data-etiqueta="Barriles por día" className="n">{andando ? formatoNumero(a.porPozo * (a.pozos - a.parados), 1) : '—'}<div className="secundario muychico">cae {formatoPorcentaje(a.declinacion, 0)} por año</div></td>
                    <td data-etiqueta="Reservas" className="n">{formatoNumero(a.reservas, 0)}</td>
                    <td data-etiqueta="Margen por barril" className="n">
                      {andando ? <Valor texto={`US$ ${formatoNumero(m.margen, 1)}`} titulo={`Margen por barril en ${a.nombre}`} pasos={m.pasos} termino="costoExtraccion" className={m.margen < 0 ? 'neg' : ''} /> : '—'}
                    </td>
                    <td data-etiqueta="Vale" className="n">
                      <Valor texto={formatoMoneda(valorActivo(p, e, o, a), moneda)} titulo={`Lo que vale ${a.nombre}`} pasos={[`Lo que van a dejar los pozos hasta agotarse, descontado al 10% por año: ${formatoNumero(valorPozosUSD(p, e, o, a), 0)} dólares (con un precio del barril entre el de hoy y el de largo plazo).`, 'Un comprador paga algo menos que eso: corre el riesgo del precio y de taparlos al final.']} termino="reservas" />
                    </td>
                    <td>
                      {andando && (
                        <div className="fila">
                          <button className="boton chico" disabled={a.semanasObra > 0} onClick={() => accion({ tipo: 'estimular', activoId: a.id }, false)} title={`Cuesta unos ${formatoMoneda(costoEstimular, moneda)}; sale bien ${formatoPorcentaje(P.estimulacion.exito, 0)} de las veces`}>Estimular</button>
                          {a.clase === 'maduro' && <button className="boton chico" onClick={() => accion({ tipo: 'perforar', activoId: a.id }, false)} title={`Un pozo nuevo cuesta unos ${formatoMoneda(costoPerforar, moneda)}`}>Perforar</button>}
                          <button className="boton chico" onClick={() => accion({ tipo: 'venderActivo', activoId: a.id }, false)}>Vender</button>
                          <button className="boton chico peligro" onClick={() => accion({ tipo: 'abandonar', activoId: a.id }, false)}>Tapar</button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="secundario muychico">
          Cada año los pozos sacan menos (<Termino id="declinacion">declinación</Termino>). <Termino id="estimulacion">Estimular</Termino> un pozo (unos {formatoMoneda(costoEstimular, moneda)}) puede subirle la producción;
          perforar uno nuevo cerca (unos {formatoMoneda(costoPerforar, moneda)}) da mucho más, pero tarda y a veces sale seco. Cuando un pozo ya no paga lo que cuesta, conviene taparlo (es obligatorio y cuesta plata).
        </p>
        <Mantenimiento e={e} accion={accion} />
      </div>

      <Cobertura e={e} accion={accion} />

      {otros.length > 0 && (
        <div className="tarjeta pila">
          <h2>Como socio</h2>
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead><tr><th>Pozo</th><th className="n">Tu parte</th><th>Estado</th><th className="n">Vale</th><th></th></tr></thead>
              <tbody>
                {otros.map((a) => (
                  <tr key={a.id}>
                    <td data-etiqueta="Pozo"><b>{a.nombre}</b><div className="secundario muychico">{a.clase === 'exploratorio' ? 'exploración' : 'no convencional'}</div></td>
                    <td data-etiqueta="Tu parte" className="n">{formatoPorcentaje(a.parte, 0)}</td>
                    <td data-etiqueta="Estado">{textoEtapa(a)}{a.etapa === 'operacion' ? ` · ${formatoNumero(a.porPozo * a.pozos * a.parte, 0)} barriles por día tuyos` : ''}</td>
                    <td data-etiqueta="Vale" className="n">{formatoMoneda(valorActivo(p, e, o, a), moneda)}</td>
                    <td>
                      <div className="fila">
                        {a.clase === 'exploratorio' && a.etapa === 'listo' && <button className="boton chico" onClick={() => accion({ tipo: 'desarrollarHallazgo', activoId: a.id }, false)}>Desarrollar</button>}
                        {(a.etapa === 'operacion' || a.etapa === 'listo') && <button className="boton chico" onClick={() => accion({ tipo: 'venderActivo', activoId: a.id }, false)}>Vender</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>Oportunidades</h2>
          <span className="secundario chico">{yacimientos.length + socios.length + compras.length}</span>
        </div>
        {yacimientos.length + socios.length + compras.length === 0 && (
          <p className="secundario chico">Hoy no hay nada a la venta. Cada mes aparecen pozos que alguien vende o socios que buscan plata (con más contactos en la industria, aparecen más).</p>
        )}
        {yacimientos.map((x) => <OfertaYacimiento key={x.id} e={e} ofertaId={x.id} accion={accion} />)}
        {socios.map((x) => <OfertaSocio key={x.id} e={e} ofertaId={x.id} accion={accion} />)}
        {compras.map((x) => (
          <div key={x.id} className="oferta-energia fila entre">
            <div><b>Te quieren comprar {x.nombre}</b><div className="secundario muychico">Ofrecen {formatoMoneda(x.precio, moneda)} · vence en {x.semanasVence} semanas</div></div>
            <div className="fila"><button className="boton chico" onClick={() => accion({ tipo: 'venderActivo', activoId: x.activoId }, false)}>Vender</button><button className="boton chico" onClick={() => accion({ tipo: 'rechazar', ofertaId: x.id }, false)}>No</button></div>
          </div>
        ))}
      </div>
    </>
  );
}

function Cobertura({ e, accion }: { e: Empresa; accion: Accion }) {
  const o = e.operacion as EstadoEnergia;
  const [c, setC] = useState({ parte: 0.5, semanas: 52 });
  const hoy = precioBarrilUSD(e, o, 1);
  return (
    <div className="tarjeta pila">
      <h2>Precio del barril</h2>
      <p className="secundario chico">
        Hoy tu crudo se paga {formatoNumero(hoy, 1)} dólares el barril (la referencia del mundo es {formatoNumero(datosPet().precioBarrilUSD * o.precio, 1)}).
        {o.congelado.semanas > 0 ? ` El gobierno lo tiene congelado por ${o.congelado.semanas} semanas más.` : ''}
        {o.retenciones > 0 ? ` Retenciones: ${formatoPorcentaje(o.retenciones, 0)}.` : ''}
      </p>
      {o.cobertura.semanas > 0 ? (
        <p className="chico">
          Tenés <Termino id="coberturaPrecio">cubierto</Termino> el {formatoPorcentaje(o.cobertura.parte, 0)} de lo que producís a <b>{formatoNumero(o.cobertura.precioUSD, 1)} dólares</b> por {o.cobertura.semanas} semanas más.
        </p>
      ) : (
        <>
          <p className="secundario chico">
            Una <Termino id="coberturaPrecio">cobertura</Termino> fija el precio de una parte de tu producción un poco por debajo del de hoy: si el barril cae, el banco te paga la diferencia; si sube, se la pagás vos. Con cobertura, los bancos prestan más.
          </p>
          <div className="fila">
            <Segmentado etiqueta="Parte" opciones={[{ id: 0.3, nombre: '30%' }, { id: 0.5, nombre: '50%' }, { id: 0.8, nombre: '80%' }]} valor={c.parte} onCambio={(v) => setC({ ...c, parte: v })} />
            <Segmentado etiqueta="Plazo" opciones={[{ id: 26, nombre: '6 meses' }, { id: 52, nombre: '1 año' }]} valor={c.semanas} onCambio={(v) => setC({ ...c, semanas: v })} />
            <button className="boton" onClick={() => accion({ tipo: 'cobertura', parte: c.parte, semanas: c.semanas }, false)}>Fijar el precio</button>
          </div>
        </>
      )}
    </div>
  );
}

function OfertaYacimiento({ e, ofertaId, accion }: { e: Empresa; ofertaId: string; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoEnergia;
  const moneda = monedaDe(e.pais);
  const x = o.ofertas.find((y) => y.id === ofertaId);
  const [conDeuda, setConDeuda] = useState(true);
  if (!x) return null;
  const borrador = { ...o.activos[0], clase: 'maduro', pozos: x.pozos ?? 1, porPozo: x.porPozo ?? 1, calidad: x.calidad ?? 0.93, reservas: x.reservas ?? 0, declinacion: datosPet().declinacionMaduro, declinacionFinal: datosPet().declinacionMaduro, parte: 1, contrato: null } as ActivoEnergia;
  const dp = deudaPosible(p, e, o, borrador, x.precio, valorPozosUSD(p, e, o, borrador, 1) / 4);
  const m = margenBarril(p, e, o, borrador);
  return (
    <div className="oferta-energia pila">
      <div className="fila entre">
        <div>
          <b>Se venden pozos en {x.nombre}</b>
          <div className="secundario muychico">{x.pozos} pozos · {formatoNumero((x.porPozo ?? 0) * (x.pozos ?? 0), 0)} barriles por día · {formatoNumero(x.reservas ?? 0, 0)} de reservas · vence en {x.semanasVence} semanas</div>
        </div>
        <div className="n">
          <b>{formatoMoneda(x.precio, moneda)}</b>
          <div className="secundario muychico"><Valor texto={`margen US$ ${formatoNumero(m.margen, 1)} por barril`} titulo="Margen por barril" pasos={m.pasos} termino="costoExtraccion" /></div>
        </div>
      </div>
      <div className="fila">
        <Interruptor valor={conDeuda} onCambio={setConDeuda}>
          Con préstamo del banco (hasta <Valor texto={formatoMoneda(dp.maximo, moneda)} titulo="Préstamo posible" pasos={dp.pasos} />)
        </Interruptor>
        <button className="boton chico" onClick={() => accion({ tipo: 'comprarYacimiento', ofertaId: x.id, deuda: conDeuda ? 1 : 0 }, false)}>Comprar</button>
        <button className="boton chico" onClick={() => accion({ tipo: 'rechazar', ofertaId: x.id }, false)}>No</button>
      </div>
    </div>
  );
}

function OfertaSocio({ e, ofertaId, accion }: { e: Empresa; ofertaId: string; accion: Accion }) {
  const o = e.operacion as EstadoEnergia;
  const moneda = monedaDe(e.pais);
  const x = o.ofertas.find((y) => y.id === ofertaId);
  const [parte, setParte] = useState(0.1);
  if (!x) return null;
  const P = datosPet();
  const expl = x.clase === 'exploratorio';
  return (
    <div className="oferta-energia pila">
      <div className="fila entre">
        <div>
          <b>{expl ? 'Buscan socios para explorar' : 'Buscan socios para un pozo no convencional'}: {x.nombre}</b>
          <div className="secundario muychico">
            {expl
              ? `Un pozo en una zona sin petróleo probado: sale bien ${formatoPorcentaje(P.exploracion.exito, 0)} de las veces. Si sale, hay millones de barriles; si no, se pierde todo.`
              : `Pozos de mucha producción que caen rápido (más de la mitad el primer año). Casi siempre salen; el riesgo es el precio.`}
            {' '}Vence en {x.semanasVence} semanas.
          </div>
        </div>
        <div className="n"><b>{formatoMoneda(redondear(x.precio * parte), moneda)}</b><div className="secundario muychico">por el {formatoPorcentaje(parte, 0)} (todo: {formatoMoneda(x.precio, moneda)})</div></div>
      </div>
      <div className="fila">
        <Segmentado etiqueta="Tu parte" opciones={[{ id: 0.05, nombre: '5%' }, { id: 0.1, nombre: '10%' }, { id: 0.25, nombre: '25%' }, { id: 0.5, nombre: '50%' }]} valor={parte} onCambio={setParte} />
        <button className="boton chico" onClick={() => accion({ tipo: 'entrarSocio', ofertaId: x.id, parte }, false)}>Entrar</button>
        <button className="boton chico" onClick={() => accion({ tipo: 'rechazar', ofertaId: x.id }, false)}>No</button>
      </div>
    </div>
  );
}

// ---------------- Solar y baterías ----------------

function Renovables({ e, accion }: { e: Empresa; accion: Accion }) {
  const o = e.operacion as EstadoEnergia;
  const moneda = monedaDe(e.pais);
  const solar = e.rubro === 'solar';
  const activos = vigentes(o);
  const contratos = o.ofertas.filter((x) => x.tipo === 'contrato');
  const compras = o.ofertas.filter((x) => x.tipo === 'compra');
  return (
    <>
      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>{solar ? 'Tus parques y proyectos' : 'Tus baterías y proyectos'}</h2>
          <span className="secundario chico">{enOperacion(o).length} andando · {activos.length - enOperacion(o).length} en camino</span>
        </div>
        {activos.length === 0 ? (
          <p className="secundario chico">No tenés nada en marcha. Empezá un proyecto nuevo abajo.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead><tr><th>Proyecto</th><th>Etapa</th><th>Vende</th><th className="n">Vale</th><th></th></tr></thead>
              <tbody>{activos.map((a) => <FilaProyecto key={a.id} e={e} a={a} accion={accion} />)}</tbody>
            </table>
          </div>
        )}
        <p className="secundario muychico">
          Un proyecto pasa por <b>papeles</b> (terreno, estudios y permiso ambiental), después espera a que la <b>red</b> diga si hay lugar, y queda <Termino id="listoConstruir">listo para construir</Termino>.
          Ahí se puede <b>vender</b> (es lo que hacen los desarrolladores) o <b>construir</b> con <Termino id="deudaProyecto">deuda del proyecto</Termino>: con un <Termino id="ppa">contrato</Termino> firmado, el banco presta mucho más.
        </p>
      </div>

      {(contratos.length > 0 || compras.length > 0) && (
        <div className="tarjeta pila">
          <h2>Ofertas</h2>
          {contratos.map((x) => {
            const a = o.activos.find((y) => y.id === x.activoId);
            return (
              <div key={x.id} className="oferta-energia fila entre">
                <div>
                  <b>{x.nombre} ofrece comprar {solar ? 'la energía' : 'la capacidad'} de {a?.nombre}</b>
                  <div className="secundario muychico">{formatoNumero(x.precioUSD ?? 0, solar ? 1 : 0)} dólares {solar ? 'por MWh' : 'por MW por mes'} durante {x.anios} años · vence en {x.semanasVence} semanas</div>
                </div>
                <div className="fila"><button className="boton chico" onClick={() => accion({ tipo: 'aceptarContrato', ofertaId: x.id }, false)}>Firmar</button><button className="boton chico" onClick={() => accion({ tipo: 'rechazar', ofertaId: x.id }, false)}>No</button></div>
              </div>
            );
          })}
          {compras.map((x) => (
            <div key={x.id} className="oferta-energia fila entre">
              <div><b>Un fondo quiere comprar {x.nombre}</b><div className="secundario muychico">Ofrece {formatoMoneda(x.precio, moneda)} · vence en {x.semanasVence} semanas</div></div>
              <div className="fila"><button className="boton chico" onClick={() => accion({ tipo: 'venderActivo', activoId: x.activoId }, false)}>Vender</button><button className="boton chico" onClick={() => accion({ tipo: 'rechazar', ofertaId: x.id }, false)}>No</button></div>
            </div>
          ))}
        </div>
      )}

      <NuevoProyecto e={e} accion={accion} />

      <div className="tarjeta pila">
        <h2>Operación</h2>
        <p className="secundario chico">
          Técnicos: {formatoNumero(tecnicosNecesarios(e, o), 1)} necesarios para lo que está andando. Con menos, {solar ? 'los parques' : 'las baterías'} se rompen más y tardan en volver.
        </p>
        <Mantenimiento e={e} accion={accion} />
        {!solar && (
          <>
            <Segmentado etiqueta="Ciclos por día" opciones={[{ id: 1, nombre: 'Uno' }, { id: 2, nombre: 'Dos' }]} valor={o.ciclos} onCambio={(v) => accion({ tipo: 'ciclos', valor: v })} />
            <p className="secundario muychico">Con dos ciclos ganás más (la segunda diferencia del día es más chica), pero las celdas se gastan casi el doble de rápido.</p>
          </>
        )}
        {solar && <Techos e={e} accion={accion} />}
      </div>
    </>
  );
}

function FilaProyecto({ e, a, accion }: { e: Empresa; a: ActivoEnergia; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoEnergia;
  const moneda = monedaDe(e.pais);
  const solar = e.rubro === 'solar';
  const [conDeuda, setConDeuda] = useState(true);
  const capex = capexActivo(p, e, o, a);
  const ganancia = gananciaAnualUSD(p, e, o, a, a.contrato, a.contrato ? o.precio : 0.5 + o.precio * 0.5);
  const dp = deudaPosible(p, e, o, a, capex, ganancia.ebitdaUSD);
  const avance = a.etapa === 'desarrollo' ? a.trabajo / Math.max(1, a.trabajoTotal) : a.etapa === 'construccion' ? 1 - a.semanasObra / Math.max(1, a.semanasObraTotal) : null;
  return (
    <tr>
      <td data-etiqueta="Proyecto">
        <b>{a.nombre}</b>
        <div className="secundario muychico">
          {formatoNumero(a.mw, 0)} MW{!solar ? ` × ${a.horas} horas` : a.seguimiento ? ' con seguimiento' : ''}{a.parte < 1 ? ` · tuyo ${formatoPorcentaje(a.parte, 0)}` : ''}
          {!solar && a.etapa === 'operacion' ? ` · celdas al ${formatoPorcentaje(a.salud, 0)}` : ''}
          {a.averiado > 0 ? <span className="estado aviso"> {formatoPorcentaje(a.averiado, 0)} averiado</span> : null}
        </div>
      </td>
      <td data-etiqueta="Etapa">
        {textoEtapa(a)}
        {avance != null && <Progreso valor={avance} />}
        {a.etapa === 'conexion' && <div className="secundario muychico">{formatoPorcentaje(a.probabilidad, 0)} de chances de que haya lugar</div>}
      </td>
      <td data-etiqueta="Vende">
        {a.contrato ? `Contrato: ${formatoNumero(a.contrato.precioUSD, solar ? 1 : 0)} dólares ${solar ? 'el MWh' : 'por MW por mes'} (${formatoNumero(a.contrato.semanas / 52, 0)} años)` : 'Al mercado'}
        {a.etapa !== 'operacion' && <div className="secundario muychico"><Valor texto={`ganaría US$ ${formatoNumero(ganancia.ebitdaUSD, 0)} por año`} titulo={`Lo que ganaría ${a.nombre}`} pasos={ganancia.pasos} termino={solar ? 'factorCapacidad' : 'arbitraje'} /></div>}
      </td>
      <td data-etiqueta="Vale" className="n">{formatoMoneda(valorActivo(p, e, o, a), moneda)}</td>
      <td>
        <div className="pila apretada">
          {a.etapa === 'listo' && (
            <>
              <Interruptor valor={conDeuda} onCambio={setConDeuda}>
                Con préstamo (hasta <Valor texto={formatoMoneda(dp.maximo, moneda)} titulo="Préstamo del proyecto" pasos={[`Construirlo cuesta ${formatoMoneda(capex, moneda)} y tarda unas ${semanasObra(e, a.mw)} semanas.`, ...dp.pasos]} termino="deudaProyecto" />)
              </Interruptor>
              <div className="fila">
                <button className="boton chico" onClick={() => accion({ tipo: 'construir', activoId: a.id, deuda: conDeuda ? 1 : 0 }, false)}>Construir</button>
                <button className="boton chico" onClick={() => accion({ tipo: 'venderActivo', activoId: a.id }, false)}>Vender</button>
              </div>
            </>
          )}
          {a.etapa === 'operacion' && (
            <div className="fila">
              <button className="boton chico" onClick={() => accion({ tipo: 'venderParte', activoId: a.id, fraccion: 0.5 }, false)} disabled={a.parte < 0.25}>Vender la mitad</button>
              <button className="boton chico" onClick={() => accion({ tipo: 'venderActivo', activoId: a.id }, false)}>Vender</button>
              {!solar && a.salud < 0.95 && <button className="boton chico" onClick={() => accion({ tipo: 'reponerCeldas', activoId: a.id }, false)}>Reponer celdas</button>}
            </div>
          )}
          {(a.etapa === 'desarrollo' || a.etapa === 'conexion') && <button className="boton chico peligro" onClick={() => accion({ tipo: 'cancelar', activoId: a.id }, false)}>Abandonar</button>}
        </div>
      </td>
    </tr>
  );
}

function NuevoProyecto({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoEnergia;
  const moneda = monedaDe(e.pais);
  const R = datosRen(e);
  const solar = e.rubro === 'solar';
  const [n, setN] = useState({ mw: R.tamanos[1], horas: 2, seguimiento: false });
  const total = desarrolloTotal(p, e, n.mw);
  const borrador = { ...o.activos[0], mw: n.mw, horas: solar ? 0 : n.horas, seguimiento: solar && n.seguimiento, salud: 1, parte: 1, contrato: null, etapa: 'listo' } as ActivoEnergia;
  const capex = capexActivo(p, e, o, borrador);
  const ganancia = gananciaAnualUSD(p, e, o, borrador, null, 0.5 + o.precio * 0.5);
  const enPapeles = o.activos.filter((a) => a.etapa === 'desarrollo').length;
  return (
    <div className="tarjeta pila">
      <h2>Proyecto nuevo</h2>
      <div className="fila">
        <Segmentado etiqueta="Tamaño" opciones={R.tamanos.map((m) => ({ id: m, nombre: `${m} MW` }))} valor={n.mw} onCambio={(v) => setN({ ...n, mw: v })} />
        {!solar && <Segmentado etiqueta="Horas" opciones={[{ id: 2, nombre: '2 horas' }, { id: 4, nombre: '4 horas' }]} valor={n.horas} onCambio={(v) => setN({ ...n, horas: v })} />}
        {solar && <Interruptor valor={n.seguimiento} onCambio={(v) => setN({ ...n, seguimiento: v })}>Paneles que siguen al sol (producen más, cuestan más)</Interruptor>}
      </div>
      <ul className="chico lista-energia">
        <li>Desarrollarlo cuesta unos <b>{formatoMoneda(total, moneda)}</b> afuera (estudios, terreno, abogados), más el depósito de la red; al arrancar se paga {formatoMoneda(redondear(total * 0.2), moneda)}.</li>
        <li>Lleva unas {formatoNumero(R.trabajo.base + R.trabajo.porRaizMW * Math.sqrt(n.mw), 0)} semanas de trabajo de tu equipo de desarrollo, que se reparte entre los proyectos ({enPapeles} en papeles hoy).</li>
        <li>Construirlo costaría hoy unos <b>{formatoMoneda(capex, moneda)}</b> y ganaría <Valor texto={`US$ ${formatoNumero(ganancia.ebitdaUSD, 0)} por año`} titulo="Lo que ganaría sin contrato" pasos={ganancia.pasos} termino={solar ? 'factorCapacidad' : 'arbitraje'} /> sin contrato.</li>
        <li>Listo para construir, se vende a unos {formatoMoneda(redondear(deUSD(p, e.pais, R.ventaProyectoUSD[e.pais] * n.mw * (borrador.horas > 2 ? 1.3 : 1))), moneda)}.</li>
      </ul>
      <div>
        <button className="boton" onClick={() => accion({ tipo: 'nuevoProyecto', mw: n.mw, horas: solar ? 0 : n.horas, seguimiento: solar && n.seguimiento }, false)}>Empezar el proyecto</button>
      </div>
    </div>
  );
}

function Techos({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoEnergia;
  const opciones = [0, 1, 2, 3, 5, 8, 12];
  return (
    <>
      <Segmentado etiqueta="Técnicos instalando techos" opciones={opciones.map((v) => ({ id: v, nombre: String(v) }))} valor={opciones.includes(o.instalacion) ? o.instalacion : 0} onCambio={(v) => accion({ tipo: 'instalacion', cantidad: v })} />
      <p className="secundario muychico">
        Instalar paneles en techos de empresas y casas deja plata todas las semanas mientras los proyectos grandes avanzan (hoy hay trabajo para unos {formatoNumero(demandaInstalacion(p, e, o), 1)} técnicos). Los técnicos que instalan techos no atienden los parques.
      </p>
    </>
  );
}
