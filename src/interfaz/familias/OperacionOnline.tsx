// Marca propia online: el embudo (visitas → pedidos → los que vuelven), la subasta de anuncios, los
// productos con su stock y su lote mínimo, el laboratorio, cómo se vende (envío, devoluciones,
// emails, suscripción, marketplace, ofertas) y el depósito.

import { useState } from 'react';
import { PAISES } from '../../datos/paises';
import { RUBRO_MARCA_ONLINE } from '../../datos/rubros/marca-online';
import { desdeUSD, fechaDe, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  activos, calidadMarca, comisionPagos, costoDesarrollo, costoEmailUSD, costoMedio, costoUnidad, datosProducto, desarrollado, disponibleParaStock, enCamino,
  nombreOfertas, precioReferencia, semanasDesarrollo, semanasOfertas, sugerenciaLote,
} from '../../motor/familias/online';
import { SEMANAS_POR_ANIO } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoOnline } from '../../motor/tipos';
import { CampoMoneda, CampoNumero, Deslizador, Interruptor, Metricas, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const D = RUBRO_MARCA_ONLINE;
const ESTADO = { activo: 'A la venta', desarrollo: 'En desarrollo', pausado: 'Fuera del catálogo' } as const;

export function OperacionOnline({ e }: { e: Empresa }) {
  const { partida: p, hacer, ir } = useJuego();
  const o = e.operacion as EstadoOnline;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const act = activos(o);
  const [lote, setLote] = useState<{ productoId: string; unidades: number }>({ productoId: act[0]?.id ?? 'crema', unidades: 0 });
  const s = o.semana;
  const usd = (x: number, tipo: 'servicios' | 'alquileres' | 'obras' = 'servicios') => desdeUSD(p, e.pais, x, tipo);
  const lab = D.laboratorio[o.laboratorio];
  const iva = PAISES[e.pais].impuestos.iva;
  const cal = calidadMarca(p, e);
  const vendiendo = e.primeraVenta !== null;

  // Embudo de la última semana.
  const visitas = s.visitasPagas + s.visitasOrganicas;
  const pedidosTienda = s.pedidosNuevos + s.recompras + s.pedidosSuscripcion;
  const pedidosTodos = pedidosTienda + s.pedidosMarketplace;
  const netas = s.ventas - s.devoluciones;
  const ticket = pedidosTodos > 0 ? s.ventas / pedidosTodos : 0;

  // Próximas ofertas.
  const sda = fechaDe(p).semanaDelAnio;
  const ofertas = semanasOfertas(e);
  const faltaOferta = Math.min(...ofertas.map((w) => (w - sda + SEMANAS_POR_ANIO) % SEMANAS_POR_ANIO));
  const semanaOferta = (sda + faltaOferta) % SEMANAS_POR_ANIO;

  // Lote manual.
  const prodLote = o.productos.find((x) => x.id === lote.productoId && x.estado === 'activo') ?? act[0];
  const sugLote = prodLote ? sugerenciaLote(p, e, prodLote) : { unidades: lab.minimo, urgente: false };
  const unidadesLote = lote.unidades > 0 ? lote.unidades : Math.max(lab.minimo, sugLote.unidades);
  const cuLote = prodLote ? costoUnidad(p, e, prodLote.id, o.laboratorio) : 0;
  const adelantoLote = Math.round(unidadesLote * cuLote * lab.adelanto * (1 + iva));
  const disponible = disponibleParaStock(p, e);

  const canales = D.canales.map((c) => {
    const x = s.canales[c.id];
    const presupuesto = e.marketing.presupuestos[c.id] ?? 0;
    return { c, presupuesto, visitas: x?.visitas ?? 0, gasto: x?.gasto ?? 0, ultima: x?.ultima ?? 0, promedio: x && x.visitas > 0 ? x.gasto / x.visitas : 0 };
  });
  const gastoAnuncios = canales.reduce((t, x) => t + x.gasto, 0);

  const inst = usd(D.logistica.propiaInstalacionUSD, 'obras');
  const porPedidoTerc = usd(D.logistica.tercerizadaPedidoUSD + D.logistica.empaqueUSD);
  const porPedidoProp = usd(D.logistica.propiaPedidoUSD + D.logistica.empaqueUSD);
  const alquilerDep = usd(D.logistica.propiaAlquilerUSD, 'alquileres');
  const pedidosEquilibrio = (D.logistica.propiaAlquilerUSD / 4.33) / Math.max(0.1, D.logistica.tercerizadaPedidoUSD - D.logistica.propiaPedidoUSD);

  const sinDesarrollar = o.productos.filter((x) => x.estado === 'pausado');

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Pedidos por mes"
            descripcion="Todos: clientes nuevos, los que vuelven, los suscriptos y el marketplace. Las fiestas y las ofertas son los picos."
            etiquetas={etiquetas}
            series={[{ id: 'p', nombre: 'Pedidos', valores: cierres.map((c) => c.indicadores.pedidos ?? 0) }]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Clientes que pueden volver"
            descripcion="Los que compraron y todavía se acuerdan de tu marca, más los suscriptos. Es lo que hace que los anuncios valgan la pena."
            etiquetas={etiquetas}
            series={[
              { id: 'c', nombre: 'Clientes', valores: cierres.map((c) => c.indicadores.clientes ?? 0) },
              { id: 's', nombre: 'Suscriptos', valores: cierres.map((c) => c.indicadores.suscriptores ?? 0) },
            ]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
      </div>

      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>El embudo de la última semana</h2>
          {s.oferta && <span className="estado bien">{nombreOfertas(e, sda)}</span>}
        </div>
        {!vendiendo ? (
          <p className="chico">
            Todavía no llegó el primer lote: {o.pedidos.length > 0 ? `faltan ${Math.max(0, Math.min(...o.pedidos.map((x) => x.semanaLlegada)) - p.semana)} semanas` : 'no hay ningún lote encargado'}. Mientras tanto no conviene gastar en anuncios: la gente llegaría a una tienda vacía.
          </p>
        ) : (
          <>
            <div className="embudo">
              <FilaEmbudo etiqueta="Visitas a tu tienda" valor={visitas} max={visitas} detalle={`${formatoNumero(s.visitasPagas)} por anuncios y ${formatoNumero(s.visitasOrganicas)} que llegaron solas (te conocen, te recomendaron)`} />
              <FilaEmbudo etiqueta="Compraron por primera vez" valor={s.pedidosNuevos} max={visitas} detalle={<>Conversión de <b>{formatoPorcentaje(s.conversion, 1)}</b>: de cada 1.000 visitas compran {formatoNumero(s.conversion * 1000, 0)}</>} />
              <FilaEmbudo etiqueta="Volvieron a comprar" valor={s.recompras + s.pedidosSuscripcion} max={visitas} detalle={`${formatoNumero(s.recompras)} solos${o.email ? ' (o con el email de reposición)' : ''} y ${formatoNumero(s.pedidosSuscripcion)} suscriptos: sin pagar anuncios`} />
              {o.marketplace && <FilaEmbudo etiqueta="Pedidos en el marketplace" valor={s.pedidosMarketplace} max={visitas} detalle={`De ${formatoNumero(s.visitasMarketplace)} personas que vieron tus productos ahí`} />}
            </div>
            <p className="chico">
              <b>{formatoNumero(pedidosTodos)}</b> pedidos · <b>{formatoNumero(s.unidades)}</b> unidades{s.pedidas > s.unidades + 0.5 ? ` (se quisieron ${formatoNumero(s.pedidas)}: faltó stock)` : ''} · <Termino id="ticket">ticket</Termino> {formatoMoneda(Math.round(ticket), moneda)} · ventas {formatoMoneda(netas, moneda)} después de {formatoMoneda(s.devoluciones, moneda)} en <Termino id="devoluciones">devoluciones</Termino>
            </p>
            <p className="secundario chico">
              Los pedidos tardan <b>{formatoNumero(s.demora, 1)} días</b> en llegar{s.demora > 5 ? ' (mucho: bajan las reseñas y suben las devoluciones)' : ''} · atención al cliente: se contesta bien el <b>{formatoPorcentaje(s.atencion, 0)}</b> de las consultas{s.atencion < 0.85 ? ' (falta gente en Atención)' : ''} · <Valor texto={`calidad ${formatoNumero(cal.valor, 0)}`} titulo="Calidad de tus productos" pasos={cal.pasos} />
            </p>
            {o.efectos.huelga > 0 && <p className="nota aviso chico">Paro del correo: los pedidos tardan mucho más y compra menos gente ({o.efectos.huelga} semanas más).</p>}
            {o.efectos.copia > 0 && <p className="nota aviso chico">Hay una copia barata de tu producto en el marketplace: te roba visitas ahí ({o.efectos.copia} semanas más).</p>}
          </>
        )}
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Anuncios: la <Termino id="subasta">subasta</Termino></h2>
          <button className="boton chico" onClick={() => ir('ventas')}>Cambiar presupuestos</button>
        </div>
        <p className="secundario chico">
          Cada visita se paga en una subasta contra las otras marcas: con más presupuesto conseguís más visitas, pero cada una extra sale más cara. Fijate el costo de la última visita: si es más de lo que deja un cliente nuevo (con todo lo que vuelve a comprar), esa plata se pierde.
        </p>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>Canal</th>
                <th className="n">Presupuesto</th>
                <th className="n">Gasto semanal</th>
                <th className="n">Visitas</th>
                <th className="n">Costo por visita</th>
                <th className="n">La última visita costó</th>
              </tr>
            </thead>
            <tbody>
              {canales.map((x) => (
                <tr key={x.c.id}>
                  <td className="ancho">
                    <b>{x.c.nombre}</b>
                    <div className="secundario muychico">{x.c.descripcion}</div>
                  </td>
                  <td className="n" data-etiqueta="Presupuesto">{x.presupuesto > 0 ? `${formatoMoneda(x.presupuesto, moneda)}/mes` : '—'}</td>
                  <td className="n" data-etiqueta="Gasto semanal">{formatoMoneda(x.gasto, moneda)}</td>
                  <td className="n" data-etiqueta="Visitas">{formatoNumero(x.visitas)}</td>
                  <td className="n" data-etiqueta="Costo por visita">{x.visitas > 0 ? formatoMoneda(Math.round(x.promedio), moneda) : '—'}</td>
                  <td className="n" data-etiqueta="La última visita costó">{x.visitas > 0 ? <b>{formatoMoneda(x.ultima, moneda)}</b> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="secundario muychico" style={{ marginTop: 8 }}>
          {gastoAnuncios > 0 ? `Esta semana se gastaron ${formatoMoneda(gastoAnuncios, moneda)} en anuncios. ` : ''}
          Las semanas de ofertas y las fiestas, todas las marcas pujan a la vez y cada visita sale más cara. Si gastás mucho sin gente que haga fotos y videos nuevos (área Contenido, en Equipo), la gente se cansa de ver lo mismo y también sube.
        </p>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Productos</h2>
          <span className="secundario chico">{act.length} a la venta</span>
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="n">Tu precio</th>
                <th className="n">Otras marcas</th>
                <th className="n">Costo</th>
                <th className="n">En el depósito</th>
                <th className="n">En camino</th>
                <th className="n">Reseñas</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {o.productos.filter((x) => x.estado !== 'pausado').map((x) => {
                const d = datosProducto(x.id);
                const costo = costoMedio(x) || costoUnidad(p, e, x.id, o.laboratorio);
                const semanasStock = x.ritmo > 0 ? x.stock.unidades / x.ritmo : 0;
                const camino = enCamino(o, x.id);
                const llega = o.pedidos.filter((y) => y.productoId === x.id).map((y) => y.semanaLlegada - p.semana);
                return (
                  <tr key={x.id}>
                    <td className="ancho">
                      <b>{d.nombre}</b> <span className={`estado ${x.estado === 'activo' ? (x.sinStock > 0 ? 'alerta' : 'bien') : 'aviso'}`}>{x.estado === 'activo' && x.sinStock > 0 ? 'Sin stock' : x.estado === 'desarrollo' ? `${ESTADO.desarrollo}: ${x.semanasDesarrollo} semanas` : ESTADO[x.estado]}</span>
                      <div className="secundario muychico">{d.descripcion}</div>
                      {x.loteFallado > 0 && <div className="nota aviso muychico">Lote fallado: se devuelve mucho más ({x.loteFallado} semanas).</div>}
                    </td>
                    <td className="n ancho" data-etiqueta="Tu precio">
                      <div className="celda-campo">
                        <CampoMoneda valor={x.precio} moneda={moneda} etiqueta={`Precio de ${d.nombre}`} onCambio={(v) => accion({ tipo: 'precio', productoId: x.id, precio: v }, false)} />
                      </div>
                      <div className="secundario muychico">margen {formatoPorcentaje(x.precio > 0 ? 1 - costo / x.precio : 0, 0)}</div>
                    </td>
                    <td className="n" data-etiqueta="Otras marcas">{formatoMoneda(precioReferencia(p, e, x.id), moneda)}</td>
                    <td className="n" data-etiqueta="Costo por unidad">{formatoMoneda(costo, moneda)}</td>
                    <td className="n" data-etiqueta="En el depósito">
                      {formatoNumero(x.stock.unidades)}
                      {x.estado === 'activo' && x.ritmo > 0 && <div className={`muychico ${semanasStock < 4 ? 'neg' : 'secundario'}`}>{formatoNumero(semanasStock, 0)} semanas</div>}
                    </td>
                    <td className="n" data-etiqueta="En camino">
                      {camino > 0 ? formatoNumero(camino) : '—'}
                      {llega.length > 0 && <div className="secundario muychico">llega en {Math.max(0, Math.min(...llega))} sem.</div>}
                    </td>
                    <td className="n" data-etiqueta="Reseñas">{x.resenas.cantidad > 0 ? `${formatoNumero(x.resenas.promedio, 1)} ★` : '—'}</td>
                    <td className="n ancho">
                      {x.estado === 'activo' && act.length > 1 && (
                        <button className="boton chico" onClick={() => { if (confirm(`¿Sacar ${d.nombre.toLowerCase()} del catálogo? El stock queda en el depósito y se puede vencer.`)) accion({ tipo: 'pausar', productoId: x.id }, false); }}>Sacar del catálogo</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="secundario muychico" style={{ marginTop: 8 }}>
          Más caro que las otras marcas, compra menos gente (y si te pasás mucho, bajan las reseñas). Al costo hay que sumarle el envío, el empaque y la tarjeta ({formatoPorcentaje(comisionPagos(e), 1)} de cada venta).
        </p>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Laboratorio y stock</h2>
          <label className="campo">
            <span>Quién fabrica los próximos lotes</span>
            <Segmentado opciones={[{ id: 'local', nombre: 'Laboratorio del país' }, { id: 'exterior', nombre: 'Laboratorio de afuera' }]} valor={o.laboratorio} onCambio={(v) => accion({ tipo: 'laboratorio', valor: v }, false)} />
          </label>
          <p className="secundario muychico">
            Del país: tarda {D.laboratorio.local.semanas} semanas, <Termino id="loteMinimo">lote mínimo</Termino> de {formatoNumero(D.laboratorio.local.minimo)}, {formatoPorcentaje(D.laboratorio.local.adelanto, 0)} por adelantado y el resto a {D.laboratorio.local.plazoSemanas * 7} días. De afuera: {formatoPorcentaje(1 - D.laboratorio.exterior.costo, 0)} más barato de fábrica (con aranceles y flete, depende del país), pero tarda {D.laboratorio.exterior.semanas} semanas, el mínimo es de {formatoNumero(D.laboratorio.exterior.minimo)}, se paga entero antes de despachar, al dólar del día, y controla menos cada lote.
          </p>
          <Interruptor valor={o.compras.auto} onCambio={(v) => accion({ tipo: 'compras', auto: v }, false)}>El encargado de stock le pide al laboratorio antes de quedarse sin nada</Interruptor>
          {o.compras.auto && (
            <Deslizador etiqueta="Stock que quiere tener (además de lo que tarda el laboratorio)" valor={o.compras.cobertura} min={4} max={26} paso={1} texto={`${o.compras.cobertura} semanas`} onCambio={(v) => accion({ tipo: 'compras', cobertura: v })} />
          )}
          <p className="secundario muychico">
            Más stock: menos faltantes, pero más plata parada (y lo que pasa de un año de ventas se empieza a vencer). Hoy se pueden comprometer unos <b>{formatoMoneda(disponible, moneda)}</b> en stock sin quedarse sin caja.
          </p>
          {act.length > 0 && (
            <div className="pila" style={{ gap: 8 }}>
              <h3>Pedir un lote ahora</h3>
              <div className="grilla dos">
                <label className="campo">
                  <span>Producto</span>
                  <select value={prodLote?.id ?? ''} onChange={(ev) => setLote({ productoId: ev.target.value, unidades: 0 })}>
                    {act.map((x) => <option key={x.id} value={x.id}>{datosProducto(x.id).nombre}</option>)}
                  </select>
                </label>
                <label className="campo">
                  <span>Unidades ({sugLote.unidades > 0 ? `sugerido ${formatoNumero(sugLote.unidades)}` : 'hoy no hace falta: alcanza con lo que hay'})</span>
                  <CampoNumero valor={unidadesLote} min={lab.minimo} max={200_000} paso={100} etiqueta="Unidades del lote" onCambio={(n) => setLote({ ...lote, productoId: prodLote?.id ?? lote.productoId, unidades: n })} />
                </label>
              </div>
              <p className="secundario muychico">
                {formatoNumero(unidadesLote)} × {formatoMoneda(cuLote, moneda)} = {formatoMoneda(unidadesLote * cuLote, moneda)} + IVA. Adelanto ahora: <b>{formatoMoneda(adelantoLote, moneda)}</b>. Llega en {lab.semanas} semanas.
              </p>
              <div>
                <button className="boton chico" disabled={adelantoLote > e.libro.saldos.caja || unidadesLote < lab.minimo} onClick={() => { accion({ tipo: 'pedir', productoId: prodLote?.id, unidades: unidadesLote }, false); setLote({ ...lote, unidades: 0 }); }}>Encargar el lote</button>
                {adelantoLote > e.libro.saldos.caja && <span className="secundario chico" style={{ marginLeft: 8 }}>No alcanza la caja para el adelanto.</span>}
              </div>
            </div>
          )}
        </div>

        <div className="tarjeta pila">
          <h2>Cómo vendés</h2>
          <label className="campo">
            <span>Envío</span>
            <Segmentado opciones={[{ id: 'cliente', nombre: 'Lo paga el cliente' }, { id: 'desde', nombre: 'Gratis desde un monto' }, { id: 'gratis', nombre: 'Siempre gratis' }]} valor={o.envio} onCambio={(v) => accion({ tipo: 'envio', valor: v }, false)} />
          </label>
          <p className="secundario muychico">Cada envío cuesta unos {formatoMoneda(usd(D.logistica.envioUSD), moneda)}. Si lo paga el cliente, muchos abandonan el carrito; gratis desde un monto, suman un producto más para llegar.</p>
          <label className="campo">
            <span><Termino id="devoluciones">Devoluciones</Termino></span>
            <Segmentado opciones={[{ id: 'estricta', nombre: 'Estricta' }, { id: 'normal', nombre: 'Normal' }, { id: 'generosa', nombre: 'Sin preguntas' }]} valor={o.devoluciones} onCambio={(v) => accion({ tipo: 'devoluciones', valor: v }, false)} />
          </label>
          <p className="secundario muychico">Generosa: compra más gente que duda, pero devuelve más (y de lo devuelto solo se puede volver a vender un {formatoPorcentaje(D.recuperoDevolucion, 0)}). Estricta: solo lo cerrado y con envío a cargo del cliente.</p>
          <Interruptor valor={o.email} onCambio={(v) => accion({ tipo: 'email', activo: v }, false)}>Emails de reposición ({formatoMoneda(usd(D.email.baseUSD), moneda)} por mes más {formatoMoneda(usd(D.email.porContactoUSD * 1000), moneda)} cada mil clientes; hoy {formatoMoneda(usd(costoEmailUSD(o)), moneda)}): le avisan a cada cliente cuando se le está por terminar</Interruptor>
          <Interruptor valor={o.suscripcion.activa} onCambio={(v) => accion({ tipo: 'suscripcion', activa: v }, false)}>Ofrecer <Termino id="suscripcionOnline">suscripción</Termino>: el producto llega solo, con descuento y envío gratis</Interruptor>
          {o.suscripcion.activa && (
            <Deslizador etiqueta="Descuento para los suscriptos" valor={o.suscripcion.descuento} min={0} max={0.3} paso={0.05} texto={formatoPorcentaje(o.suscripcion.descuento, 0)} onCambio={(v) => accion({ tipo: 'suscripcion', descuento: v })} />
          )}
          {o.suscriptores >= 1 && <p className="chico">Suscriptos hoy: <b>{formatoNumero(o.suscriptores, 0)}</b>.</p>}
          <Interruptor valor={o.marketplace} onCambio={(v) => accion({ tipo: 'marketplace', activo: v }, false)}>Vender también en el <Termino id="marketplace">marketplace</Termino> (se queda {formatoPorcentaje(D.marketplace.comision, 0)} y {formatoMoneda(usd(D.marketplace.cargoPedidoUSD), moneda)} por envío)</Interruptor>
          <Deslizador etiqueta={`Descuento en ${nombreOfertas(e, semanaOferta)} (${faltaOferta === 0 ? 'esta semana' : `en ${faltaOferta} semanas`})`} valor={o.descuentoOfertas} min={0} max={0.5} paso={0.05} texto={formatoPorcentaje(o.descuentoOfertas, 0)} onCambio={(v) => accion({ tipo: 'ofertas', descuento: v })} />
          <p className="secundario muychico">En las semanas de ofertas mira muchísima más gente; con descuento compran más, sin descuento casi no te eligen. Los anuncios salen más caros y los clientes que vienen por la oferta también vuelven.</p>
        </div>
      </div>

      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>Depósito y envíos</h2>
          <span className={`estado ${o.logistica === 'propia' && o.semanasInstalacion === 0 ? 'bien' : 'aviso'}`}>
            {o.logistica === 'tercerizada' ? 'Depósito tercerizado' : o.semanasInstalacion > 0 ? `Instalando: faltan ${o.semanasInstalacion} semanas` : 'Depósito propio'}
          </span>
        </div>
        <p className="secundario chico">
          Tercerizado: sin alquiler ni gente, pero cada pedido cuesta {formatoMoneda(porPedidoTerc, moneda)} armarlo y empacarlo, y se paga por guardar cada unidad. Propio: {formatoMoneda(porPedidoProp, moneda)} por pedido, pero hay que instalarlo ({formatoMoneda(inst, moneda)} + IVA), pagar {formatoMoneda(alquilerDep, moneda)}/mes de alquiler y gente que arme los pedidos (cada persona, unos {formatoNumero(D.logistica.pedidosPorPersonaSemana)} por semana). Conviene a partir de unos {formatoNumero(Math.round(pedidosEquilibrio / 50) * 50)} pedidos por semana, más los sueldos.
        </p>
        <div>
          {o.logistica === 'tercerizada' ? (
            <button className="boton chico" disabled={e.libro.saldos.caja < inst * (1 + iva)} onClick={() => { if (confirm(`¿Instalar un depósito propio? Cuesta ${formatoMoneda(inst, moneda)} más IVA y ${formatoMoneda(alquilerDep, moneda)} por mes de alquiler.`)) accion({ tipo: 'logistica', valor: 'propia' }, false); }}>Instalar depósito propio</button>
          ) : (
            <button className="boton chico" onClick={() => { if (confirm('¿Volver al depósito tercerizado? Las estanterías y el sistema ya se pagaron y no se recuperan.')) accion({ tipo: 'logistica', valor: 'tercerizada' }, false); }}>Volver al tercerizado</button>
          )}
        </div>
      </div>

      {sinDesarrollar.length > 0 && (
        <div className="tarjeta">
          <h2>Productos nuevos</h2>
          <p className="secundario chico">
            Cada producto nuevo suma motivos para comprar y pedidos más grandes, pero hay que desarrollar la fórmula, registrarla y pagar su primer lote mínimo.
          </p>
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th className="n">Precio de las otras marcas</th>
                  <th className="n">Costo por unidad</th>
                  <th className="n">Desarrollo y registro</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sinDesarrollar.map((x) => {
                  const d = datosProducto(x.id);
                  const ya = desarrollado(x);
                  const costo = costoDesarrollo(p, e, x.id);
                  return (
                    <tr key={x.id}>
                      <td className="ancho">
                        <b>{d.nombre}</b>
                        <div className="secundario muychico">{d.descripcion}</div>
                      </td>
                      <td className="n" data-etiqueta="Precio de las otras marcas">{formatoMoneda(precioReferencia(p, e, x.id), moneda)}</td>
                      <td className="n" data-etiqueta="Costo por unidad">{formatoMoneda(costoUnidad(p, e, x.id, o.laboratorio), moneda)}</td>
                      <td className="n" data-etiqueta="Desarrollo y registro">{ya ? 'Ya está hecho' : `${formatoMoneda(costo, moneda)} · ${semanasDesarrollo(e, x.id)} semanas`}</td>
                      <td className="n ancho">
                        <button className="boton chico" disabled={!ya && e.libro.saldos.caja < costo * (1 + iva)} onClick={() => accion({ tipo: 'desarrollar', productoId: x.id }, false)}>{ya ? 'Volver a venderlo' : 'Desarrollar'}</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function FilaEmbudo({ etiqueta, valor, max, detalle }: { etiqueta: string; valor: number; max: number; detalle: React.ReactNode }) {
  const ancho = max > 0 ? Math.max(valor > 0 ? 1.5 : 0, Math.sqrt(valor / max) * 100) : 0;
  return (
    <div className="fila-embudo">
      <div className="fila-embudo-cabeza">
        <span>{etiqueta}</span>
        <b>{formatoNumero(valor)}</b>
      </div>
      <div className="fila-embudo-barra" aria-hidden="true"><div style={{ width: `${ancho}%` }} /></div>
      <div className="secundario muychico">{detalle}</div>
    </div>
  );
}
