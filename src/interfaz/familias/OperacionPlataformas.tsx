// Compraventa online y delivery (sección "Categorías y vendedores" o "Ciudades y pedidos"): los dos (o tres) lados
// de la plataforma en cada categoría o ciudad, la liquidez, la comisión, los cupones, los premios para sumar
// vendedores, las exclusivas, los repartidores, la protección al comprador y los servicios que se pueden sumar.

import { useState } from 'react';
import { desdeUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  contribucionPorPedido, costoApertura, costoProteccion, costoExclusiva, datosNodo, datosPlataforma, envioMercado, esDelivery, mercadoNodo, nodosAbiertos,
  ofertaNecesaria, pagoRepartidorMercado, servicioActivo, ticket,
} from '../../motor/familias/plataformas';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoPlataforma, NodoPlataforma } from '../../motor/tipos';
import { CampoMoneda, Deslizador, Metricas, Progreso, Segmentado, Termino } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { aUnidades, ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

export function OperacionPlataformas({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoPlataforma;
  const D = datosPlataforma(e);
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const delivery = esDelivery(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const abiertos = nodosAbiertos(o);
  const [elegido, setElegido] = useState<string>(abiertos[0]?.id ?? o.nodos[0].id);
  const nodo = o.nodos.find((n) => n.id === elegido) ?? o.nodos[0];
  const lado = delivery ? 'restaurantes' : 'vendedores';
  const nombreNodo = delivery ? 'ciudad' : 'categoría';

  const n = Math.min(36, o.meses.length, e.historial.length);
  const { etiquetas } = ultimosMeses(e, n);
  const meses = o.meses.slice(-n);
  const contrib = contribucionPorPedido(o);

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      {n > 0 && (
        <div className="grilla dos">
          <div className="tarjeta">
            <GraficoLineas
              titulo="Lo vendido y lo que te queda, por mes"
              etiquetas={etiquetas}
              series={[
                { id: 'gmv', nombre: 'Vendido (GMV)', valores: meses.map((m) => aUnidades(m.gmv)) },
                { id: 'netos', nombre: 'Te queda', valores: meses.map((m) => aUnidades(m.comisiones + m.envios + m.publicidad + m.suscripciones)) },
              ]}
              formato={(v) => formatoMonedaCorto(v * 100, moneda)}
              descripcion={`La mayor parte de lo vendido es de los ${lado}: lo tuyo es la comisión${delivery ? ', el envío' : ''} y lo demás.`}
            />
          </div>
          <div className="tarjeta">
            <GraficoLineas
              titulo={delivery ? 'Lo que pagás por cada pedido' : 'Lo que te cuesta vender'}
              etiquetas={etiquetas}
              series={[
                ...(delivery ? [{ id: 'rep', nombre: 'Repartidores', valores: meses.map((m) => aUnidades(m.repartidores)) }] : []),
                { id: 'cupones', nombre: 'Cupones y premios', valores: meses.map((m) => aUnidades(m.cupones + m.premios)) },
                { id: 'fraude', nombre: 'Fraude y cobros', valores: meses.map((m) => aUnidades(m.fraude + m.cobros)) },
              ]}
              formato={(v) => formatoMonedaCorto(v * 100, moneda)}
              descripcion={`Lo que deja cada pedido después de esto es la contribución: ahora ${formatoMoneda(Math.round(contrib), moneda)} por pedido.`}
            />
          </div>
        </div>
      )}

      <div className="tarjeta">
        <div className="cabecera">
          <h2>{delivery ? 'Tus ciudades' : 'Tus categorías'}</h2>
          <span className="secundario chico">
            Se dice de vos: <b>{formatoNumero(o.reputacion, 0)}</b>/100 · {delivery ? 'comensales' : 'compradores'} contentos: <b>{formatoNumero(o.satisfaccion, 0)}</b>/100 · {lado} contentos: <b>{formatoNumero(o.satisfaccionOferta, 0)}</b>/100 · sistema: <b>{formatoNumero(o.confiabilidad, 0)}%</b>
          </span>
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>{delivery ? 'Ciudad' : 'Categoría'}</th>
                <th className="n">{delivery ? 'Restaurantes' : 'Vendedores'}</th>
                <th className="n">{delivery ? 'Comensales' : 'Compradores'}</th>
                {delivery && <th className="n">Repartidores</th>}
                <th className="n"><Termino id="liquidez">Liquidez</Termino></th>
                <th className="n">Pedidos por semana</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {o.nodos.map((x) => (
                <FilaNodo key={x.id} e={e} x={x} elegido={x.id === nodo.id} delivery={delivery} onElegir={() => setElegido(x.id)} onAbrir={() => accion({ tipo: 'abrir', nodo: x.id }, false)} costo={formatoMoneda(costoApertura(p, e, x), moneda)} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="secundario chico">
          Cada {nombreNodo} es un mercado aparte: hay que llenarla de {lado} antes de que los {delivery ? 'comensales' : 'compradores'} dejen de volver. Abrir lleva {formatoNumero(D.semanasApertura)} semanas.
        </p>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>{nodo.nombre}</h2>
          {abiertos.length > 1 && (
            <button
              className="boton chico secundario"
              onClick={() => {
                accion({ tipo: 'comision', nodo: 'todos', valor: nodo.comision });
                accion({ tipo: 'cupon', nodo: 'todos', valor: nodo.cupon });
                accion({ tipo: 'premio', nodo: 'todos', valor: nodo.premioVendedor }, false);
              }}
            >
              Usar lo mismo en todas
            </button>
          )}
        </div>
        <DetalleNodo e={e} x={nodo} />
        <Deslizador
          etiqueta={`Comisión que les cobrás a los ${lado}`}
          valor={nodo.comision}
          min={0}
          max={0.4}
          paso={0.005}
          texto={formatoPorcentaje(nodo.comision, 1)}
          onCambio={(v) => accion({ tipo: 'comision', nodo: nodo.id, valor: v })}
        />
        <p className="secundario chico">Los demás cobran cerca de {formatoPorcentaje(datosNodo(e, nodo).comisionMercado, 0)}. Más alta te deja más por venta; los {lado} se van o suben sus precios.</p>
        <Deslizador
          etiqueta="Cupón para los que compran"
          valor={nodo.cupon}
          min={0}
          max={0.4}
          paso={0.01}
          texto={nodo.cupon > 0 ? `${formatoPorcentaje(nodo.cupon, 0)} de descuento` : 'Sin cupones'}
          onCambio={(v) => accion({ tipo: 'cupon', nodo: nodo.id, valor: v })}
        />
        <p className="secundario chico"><Termino id="cupon">Los cupones</Termino> los pagás vos: traen gente rápido, pero muchos se van cuando se terminan.</p>
        <div className="campo">
          <label>Premio a cada {delivery ? 'restaurante' : 'vendedor'} nuevo</label>
          <CampoMoneda valor={nodo.premioVendedor} moneda={moneda} onCambio={(v) => accion({ tipo: 'premio', nodo: nodo.id, valor: v }, false)} etiqueta="Premio por sumarse" />
        </div>
        <div className="fila" style={{ flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          <button className="boton chico secundario" disabled={nodo.estado !== 'abierto'} onClick={() => accion({ tipo: 'exclusiva', nodo: nodo.id }, false)}>
            Firmar una exclusiva ({formatoMoneda(costoExclusiva(p, e, nodo), moneda)})
          </button>
        </div>
        <p className="secundario chico">
          <Termino id="exclusiva">Exclusiva</Termino>: {delivery ? 'una cadena conocida' : 'un vendedor grande'} trabaja solo con vos acá; suma como si tuvieras {formatoPorcentaje(D.exclusivaOferta, 0)} de la oferta que hace falta. Tenés {formatoNumero(nodo.exclusivas)}.
        </p>
      </div>

      {delivery && (
        <div className="tarjeta">
          <h2>Envío y repartidores</h2>
          <div className="campo">
            <label>Envío y cargo de servicio que cobrás a cada comensal</label>
            <CampoMoneda valor={o.tarifaEnvio} moneda={moneda} onCambio={(v) => accion({ tipo: 'tarifaEnvio', valor: v }, false)} etiqueta="Tarifa de envío" />
          </div>
          <p className="secundario chico">Los demás cobran cerca de {formatoMoneda(envioMercado(p, e), moneda)}. Un pedido típico sale {formatoMoneda(ticket(p, e, nodo), moneda)}.</p>
          <div className="campo">
            <label><Termino id="repartidorIndependiente">Repartidores</Termino></label>
            <Segmentado
              etiqueta="Tipo de repartidores"
              opciones={[{ id: 'no', nombre: 'Por su cuenta' }, { id: 'si', nombre: 'Empleados' }]}
              valor={o.repartidoresEmpleados ? 'si' : 'no'}
              onCambio={(v) => accion({ tipo: 'repartidores', empleados: v === 'si' }, false)}
            />
          </div>
          {o.repartidoresEmpleados ? (
            <p className="secundario chico">Los repartidores son empleados: contratalos en Equipo (cada uno hace unos {formatoNumero(D.pedidosPorRepartidor ?? 0)} pedidos por semana). Si faltan, se pierden pedidos en la hora pico.</p>
          ) : (
            <>
              <div className="campo">
                <label>Lo que les pagás por pedido</label>
                <CampoMoneda valor={o.pagoRepartidor} moneda={moneda} onCambio={(v) => accion({ tipo: 'pagoRepartidor', valor: v }, false)} etiqueta="Pago por pedido" />
              </div>
              <p className="secundario chico">
                Los demás pagan cerca de {formatoMoneda(pagoRepartidorMercado(p, e), moneda)}. Si pagás menos, aparecen menos y faltan los viernes a la noche.
                {o.recargoLaboral > 0 ? <b> Por la ley nueva pagás {formatoPorcentaje(o.recargoLaboral, 0)} más por cada pedido.</b> : null}
                {o.semanasHuelga > 0 ? <b> Hay paro de repartidores: {formatoNumero(o.semanasHuelga)} semanas más.</b> : null}
              </p>
            </>
          )}
        </div>
      )}

      <div className="tarjeta">
        <h2>Confianza y servicios</h2>
        {!delivery && (
          <>
            <div className="campo">
              <label><Termino id="proteccionComprador">Protección al comprador</Termino></label>
              <Segmentado
                etiqueta="Nivel de protección"
                opciones={[{ id: 0, nombre: 'Ninguna' }, { id: 1, nombre: 'Básica' }, { id: 2, nombre: 'Completa' }, { id: 3, nombre: 'Garantía total' }]}
                valor={o.proteccion}
                onCambio={(v) => accion({ tipo: 'proteccion', nivel: v }, false)}
              />
            </div>
            <p className="secundario chico">Cada nivel cuesta un fijo chico más una parte de lo que se vende (las garantías que pagás): hoy, unos {formatoMoneda(costoProteccion(p, e, o, 1), moneda)} por mes cada nivel. Baja el fraude que terminás pagando vos cerca de un 22%. Los moderadores (en Equipo) revisan a los vendedores: si no alcanzan, el fraude sube.</p>
          </>
        )}
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead><tr><th>Servicio</th><th className="n">Armarlo</th><th className="n">Por mes</th><th></th></tr></thead>
            <tbody>
              {D.servicios.map((s) => {
                const est = o.servicios[s.id];
                return (
                  <tr key={s.id}>
                    <td className="ancho">{s.nombre}<div className="secundario muychico">{s.descripcion}</div></td>
                    <td className="n" data-etiqueta="Armarlo">{formatoMonedaCorto(Math.round(desdeUSD(p, e.pais, s.costoUSD, 'software')), moneda)} · {formatoNumero(s.semanas)} sem.</td>
                    <td className="n" data-etiqueta="Por mes">{formatoMonedaCorto(Math.round(desdeUSD(p, e.pais, s.mensualUSD, 'software')), moneda)}</td>
                    <td className="n">
                      {est?.estado === 'si' ? (
                        <button className="boton chico secundario" onClick={() => accion({ tipo: 'servicio', id: s.id, activo: false }, false)}>Dejarlo</button>
                      ) : est?.estado === 'armando' ? (
                        <span className="estado">Faltan {formatoNumero(est.semanasRestantes)} sem.</span>
                      ) : (
                        <button className="boton chico" onClick={() => accion({ tipo: 'servicio', id: s.id }, false)}>Armarlo</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {servicioActivo(o, 'suscripcion') && (
          <>
            <div className="campo">
              <label>Cuota de la suscripción (por mes)</label>
              <CampoMoneda valor={o.cuotaSuscripcion} moneda={moneda} onCambio={(v) => accion({ tipo: 'cuota', valor: v }, false)} etiqueta="Cuota mensual" />
            </div>
            <p className="secundario chico">Suscriptos: <b>{formatoNumero(o.suscriptores, 0)}</b>. {delivery ? 'No pagan envío y piden más seguido.' : 'Compran más seguido.'}</p>
          </>
        )}
      </div>
    </div>
  );
}

function FilaNodo({ e, x, elegido, delivery, onElegir, onAbrir, costo }: { e: Empresa; x: NodoPlataforma; elegido: boolean; delivery: boolean; onElegir: () => void; onAbrir: () => void; costo: string }) {
  const L = x.liquidez;
  const mer = mercadoNodo(e, x);
  return (
    <tr className={elegido ? 'elegida' : undefined} style={x.estado === 'cerrado' ? { opacity: 0.7 } : undefined}>
      <td className="ancho">
        <button className="enlace" onClick={onElegir}>{x.nombre}</button>
        <div className="secundario muychico">
          {x.estado === 'abierto' ? `Podrían usarte ${formatoNumero(mer.compradores, 0)} ${delivery ? 'comensales' : 'compradores'} y ${formatoNumero(mer.oferta, 0)} ${delivery ? 'restaurantes' : 'vendedores'}.` : x.estado === 'abriendo' ? `Abre en ${formatoNumero(x.semanasRestantes)} semanas.` : `Mercado de ${formatoNumero(mer.compradores, 0)} ${delivery ? 'comensales' : 'compradores'} posibles.`}
        </div>
      </td>
      <td className="n" data-etiqueta={delivery ? 'Restaurantes' : 'Vendedores'}>{x.estado === 'cerrado' ? '—' : formatoNumero(x.oferta, 0)}</td>
      <td className="n" data-etiqueta={delivery ? 'Comensales' : 'Compradores'}>{x.estado === 'cerrado' ? '—' : formatoNumero(x.compradores, 0)}</td>
      {delivery && <td className="n" data-etiqueta="Repartidores">{x.estado === 'cerrado' ? '—' : formatoNumero(x.repartidores, 0)}</td>}
      <td className="n" data-etiqueta="Liquidez">
        {x.estado === 'abierto' ? <span className={`estado ${L >= 0.6 ? 'bien' : L < 0.35 ? 'alerta' : ''}`}>{formatoPorcentaje(L, 0)}</span> : '—'}
      </td>
      <td className="n" data-etiqueta="Pedidos por semana">{x.estado === 'abierto' ? formatoNumero(x.pedidos, 0) : '—'}</td>
      <td className="n">{x.estado === 'cerrado' ? <button className="boton chico" onClick={onAbrir}>Abrir ({costo})</button> : elegido ? <span className="secundario chico">Elegida</span> : <button className="boton chico secundario" onClick={onElegir}>Ver</button>}</td>
    </tr>
  );
}

function DetalleNodo({ e, x }: { e: Empresa; x: NodoPlataforma }) {
  const delivery = esDelivery(e);
  const K = ofertaNecesaria(e, x);
  const L = x.liquidez;
  if (x.estado !== 'abierto') return <p className="secundario chico">{x.estado === 'abriendo' ? `Abre en ${formatoNumero(x.semanasRestantes)} semanas. Lo que elijas acá rige desde el primer día.` : 'Todavía no está abierta. Lo que elijas acá rige cuando abra.'}</p>;
  return (
    <div style={{ marginBottom: 8 }}>
      <p className="secundario chico">
        Tenés <b>{formatoNumero(x.oferta, 0)}</b> {delivery ? 'restaurantes' : 'vendedores'}; con unos <b>{formatoNumero(K, 0)}</b> la mitad de lo que se busca aparece. Liquidez: <b>{formatoPorcentaje(L, 0)}</b>.
        {delivery && x.tiempoEntrega > 0 ? <> Entrega promedio: <b>{formatoNumero(x.tiempoEntrega, 0)} minutos</b>{x.perdidos > 1 ? <>, se perdieron <b>{formatoNumero(x.perdidos, 0)}</b> pedidos esta semana por falta de repartidores</> : null}.</> : null}
        {x.rival > 1.15 ? <b> El rival de acá está regalando cupones.</b> : null}
      </p>
      <Progreso valor={L} color={L >= 0.6 ? 'var(--bien)' : L < 0.35 ? 'var(--alerta)' : undefined} />
    </div>
  );
}
