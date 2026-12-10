// Tienda de ropa: la temporada (precio lleno, rebajas y liquidación), los precios de lista, la
// colección que hay que encargar meses antes, la reposición, la curva de talles, cada local con su
// vidriera y su gente, y abrir locales nuevos.

import { useState } from 'react';
import { PAISES } from '../../datos/paises';
import { RUBRO_ROPA } from '../../datos/rubros/ropa';
import { ciudad, desdeUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  alquilerRopa, costoObraRopa, costoPrenda, costoUnitario, curvaTalles, dotacionRopa, faseTemporada, HABITANTES_POR_LOCAL, inicioTemporada,
  LARGO_TEMPORADA, limitePedido, necesarioAbrirRopa, planSugerido, precioEfectivo, precioReferencia, textoTemporada, ubicacionRopa,
} from '../../motor/familias/comercio-ropa';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoRopa } from '../../motor/tipos';
import { CampoMoneda, CampoNumero, Deslizador, Interruptor, Metricas, Segmentado, Termino } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const D = RUBRO_ROPA;
const ORIGEN = { taller: 'taller del país', importado: 'importación', mayorista: 'mayoristas', reposicion: 'reposición del taller' } as const;
const FASE = { lleno: 'Precio lleno', rebajas: 'Rebajas', liquidacion: 'Liquidación' } as const;

export function OperacionRopa({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoRopa;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const [nuevo, setNuevo] = useState({ ciudadId: e.ciudad, ubicacion: 'calle' });
  const [repo, setRepo] = useState({ basicos: 0, moda: 0 });
  const t = o.temporada;
  const fase = faseTemporada(o, p.semana);
  const semTemp = p.semana - inicioTemporada(t.n);
  const ubNuevo = ubicacionRopa(nuevo.ubicacion);
  const necesario = necesarioAbrirRopa(p, e, nuevo.ciudadId, ubNuevo);
  const sug = planSugerido(p, e, o);
  const proxima = o.pedidos.find((x) => x.temporada === t.n + 1 && x.origen !== 'reposicion');
  const enCamino = o.pedidos.filter((x) => x !== proxima);
  const limiteProv = limitePedido(o, o.proveedor);
  const limiteTaller = limitePedido(o, 'taller');
  const faltan = limiteProv - p.semana;
  const curva = curvaTalles(e, o);
  const usd = (x: number) => desdeUSD(p, e.pais, x, 'servicios');

  const lineas = (['basico', 'moda'] as const).map((linea) => {
    const lista = linea === 'basico' ? o.precios.basico : o.precios.moda;
    const unidades = linea === 'basico' ? o.stock.basicos.unidades : o.stock.moda.unidades;
    const costoStock = costoUnitario(o, linea === 'basico' ? 'basicos' : 'moda');
    const costo = costoStock > 0 ? costoStock : costoPrenda(p, e, linea, o.proveedor);
    const hoy = precioEfectivo(o, linea, fase);
    return { linea, nombre: linea === 'basico' ? 'Básicos' : 'Moda', lista, hoy, referencia: precioReferencia(p, e, linea), costo, unidades, margen: hoy > 0 ? 1 - costo / hoy : 0 };
  });

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Prendas vendidas por mes"
            descripcion="Sumando todos los locales. Las fiestas y el arranque de las rebajas son los picos."
            etiquetas={etiquetas}
            series={[{ id: 'p', nombre: 'Prendas', valores: cierres.map((c) => c.indicadores.prendas ?? 0) }]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Margen bruto"
            descripcion="Alto con la colección a precio lleno; baja en rebajas y en liquidación."
            etiquetas={etiquetas}
            series={[{ id: 'm', nombre: 'Margen bruto', valores: cierres.map((c) => ((c.indicadores.margen ?? 0) !== 0 ? (c.indicadores.margen as number) * 100 : null)) }]}
            formato={(v) => `${formatoNumero(v, 0)}%`}
          />
        </div>
      </div>

      <div className="tarjeta pila">
        <div className="cabecera">
          <h2><Termino id="temporada">Temporada</Termino>: {textoTemporada(e, t.n)}</h2>
          <span className={`estado ${fase === 'lleno' ? 'bien' : 'aviso'}`}>{FASE[fase]}</span>
        </div>
        <div className="barra-temporada" aria-label={`Semana ${semTemp + 1} de ${LARGO_TEMPORADA}`} style={{ display: 'flex', height: 10, borderRadius: 5, overflow: 'hidden', position: 'relative' }}>
          <div style={{ flex: D.fases.lleno, background: 'var(--verde, #3a8f5c)' }} />
          <div style={{ flex: D.fases.rebajas, background: 'var(--amarillo, #d9a521)' }} />
          <div style={{ flex: D.fases.liquidacion, background: 'var(--rojo, #c0504d)' }} />
          <div style={{ position: 'absolute', left: `${(Math.min(LARGO_TEMPORADA, semTemp + 0.5) / LARGO_TEMPORADA) * 100}%`, top: -3, bottom: -3, width: 3, background: 'var(--texto, #222)' }} />
        </div>
        <p className="chico">
          Semana <b>{semTemp + 1}</b> de {LARGO_TEMPORADA}: precio lleno hasta la {D.fases.lleno}, <Termino id="rebajas">rebajas</Termino> hasta la {D.fases.lleno + D.fases.rebajas} y después liquidación. Lo que sobre de moda al final se vende a un outlet por ~{formatoPorcentaje(D.recuperoOutlet, 0)} de lo que costó.
        </p>
        <p className="chico">
          {t.deMayorista
            ? 'Esta temporada no hay colección propia: se le compra a mayoristas de a poco (más caro y con lo mismo que tienen todos).'
            : t.revelado
              ? <>La <Termino id="acierto">colección</Termino> se vende al <b>{formatoNumero(t.acierto * 100, 0)}%</b> de lo normal{t.acierto > 1.12 ? ': ¡pegó!' : t.acierto < 0.85 ? ': no pegó.' : '.'}</>
              : 'Todavía no se sabe si la colección pegó: se ve a las tres semanas de empezar.'}
          {' '}Moda vendida: {formatoNumero(t.modaVendida)} de {formatoNumero(t.modaComprada)} ({formatoPorcentaje(t.modaComprada > 0 ? t.modaVendida / t.modaComprada : 0, 0)}).
        </p>
        <p className="chico">
          En el depósito: <b>{formatoNumero(o.stock.basicos.unidades)}</b> básicos y <b>{formatoNumero(o.stock.moda.unidades)}</b> de moda ({formatoMoneda(o.stock.basicos.valor + o.stock.moda.valor, moneda)} a costo).
          {enCamino.length > 0 ? ` En camino: ${enCamino.map((x) => `${formatoNumero(x.basicos + x.moda)} de ${ORIGEN[x.origen]} (llegan en ${Math.max(0, x.semanaLlegada - p.semana)} semanas)`).join(', ')}.` : ''}
        </p>
        {fase === 'lleno' && semTemp >= 6 && (
          <div>
            <button className="boton chico" onClick={() => { if (confirm(`¿Adelantar las rebajas? Desde esta semana la moda baja ${formatoPorcentaje(o.rebajas.descuento, 0)}.`)) accion({ tipo: 'rebajas', adelantar: true }, false); }}>Adelantar las rebajas</button>
            <span className="secundario muychico" style={{ marginLeft: 8 }}>Sirve si la colección no pegó: liquidás antes y recuperás plata, pero cada prenda deja menos.</span>
          </div>
        )}
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Precios</h2>
          <span className="secundario chico">Hoy: {FASE[fase].toLowerCase()}</span>
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>Línea</th>
                <th className="n">Precio de lista</th>
                <th className="n">Los locales de al lado</th>
                <th className="n">Se cobra hoy</th>
                <th className="n">Costo por prenda</th>
                <th className="n">Margen hoy</th>
              </tr>
            </thead>
            <tbody>
              {lineas.map((x) => (
                <tr key={x.linea}>
                  <td className="ancho">
                    <b>{x.nombre}</b>
                    <div className="secundario muychico">{x.linea === 'basico' ? 'Remeras, jeans, buzos: se venden todo el año y casi no se rebajan.' : 'Lo de la temporada: deja más margen, pero lo que no se vende se rebaja.'}</div>
                  </td>
                  <td className="n ancho" data-etiqueta="Precio de lista">
                    <div className="celda-campo">
                      <CampoMoneda valor={x.lista} moneda={moneda} etiqueta={`Precio de lista de ${x.nombre}`} onCambio={(v) => accion({ tipo: 'precios', [x.linea]: v }, false)} />
                    </div>
                  </td>
                  <td className="n" data-etiqueta="Los locales de al lado">{formatoMoneda(x.referencia, moneda)}</td>
                  <td className="n" data-etiqueta="Se cobra hoy">{formatoMoneda(x.hoy, moneda)}</td>
                  <td className="n" data-etiqueta="Costo por prenda">{formatoMoneda(x.costo, moneda)}</td>
                  <td className="n" data-etiqueta="Margen hoy">{formatoPorcentaje(x.margen, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grilla dos" style={{ marginTop: 10 }}>
          <Deslizador etiqueta="Descuento de las rebajas (en la moda; los básicos bajan la mitad)" valor={o.rebajas.descuento} min={0.1} max={0.6} paso={0.05} texto={formatoPorcentaje(o.rebajas.descuento, 0)} onCambio={(v) => accion({ tipo: 'rebajas', descuento: v })} />
          <Deslizador etiqueta="Descuento de la liquidación" valor={o.rebajas.liquidacion} min={Math.max(0.2, o.rebajas.descuento)} max={0.8} paso={0.05} texto={formatoPorcentaje(o.rebajas.liquidacion, 0)} onCambio={(v) => accion({ tipo: 'rebajas', liquidacion: v })} />
        </div>
        <p className="secundario muychico">Rebajas fuertes atraen más gente y vacían el depósito, pero cada prenda deja menos. Rebajas flojas: queda más para el outlet.</p>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>La colección de {textoTemporada(e, t.n + 1)}</h2>
          {proxima ? (
            <p className="chico">
              <span className="estado bien">Encargada</span> {formatoNumero(proxima.basicos)} básicos y {formatoNumero(proxima.moda)} de moda ({ORIGEN[proxima.origen]}). Llega al empezar la temporada, en {Math.max(0, proxima.semanaLlegada - p.semana)} semanas. Ya pagaste {formatoMoneda(proxima.sena, moneda)} de seña; el resto ({formatoPorcentaje(1 - D.compra.sena, 0)}) {proxima.origen === 'importado' ? 'se paga entero al despacharla' : 'en tres pagos a 30, 60 y 90 días de que llega'}.
            </p>
          ) : o.plan.pedido ? (
            <p className="chico"><span className="estado aviso">Sin colección</span> No se encargó nada para la próxima temporada: se va a comprar a mayoristas.</p>
          ) : (
            <>
              <label className="campo">
                <span>Quién la hace</span>
                <Segmentado opciones={[{ id: 'taller', nombre: 'Taller del país' }, { id: 'importado', nombre: 'Importada' }]} valor={o.proveedor} onCambio={(v) => accion({ tipo: 'proveedor', valor: v }, false)} />
              </label>
              <p className="secundario muychico">
                Taller: se pide {D.compra.taller.semanas} semanas antes y se puede reponer lo que pega. Importada: cuesta {formatoPorcentaje(1 - D.compra.importado.costo, 0)} menos pero se pide {D.compra.importado.semanas} semanas antes, se paga entera al despacharla, al dólar del día, y no se repone. Seña de {formatoPorcentaje(D.compra.sena, 0)} al encargar; al taller, el resto en tres pagos a 30, 60 y 90 días de que llega.
              </p>
              <p className="chico">
                {faltan >= 0
                  ? <>Hay que encargarla antes de <b>{faltan} semanas</b>{o.proveedor === 'importado' && limiteTaller > limiteProv ? ` (al taller, hasta ${limiteTaller - p.semana} semanas)` : ''}.</>
                  : limiteTaller - p.semana >= 0
                    ? <>Ya no llega importada: al taller, hasta <b>{limiteTaller - p.semana} semanas</b>.</>
                    : 'Ya no hay tiempo de encargar una colección: se va a comprar a mayoristas.'}
              </p>
              <Interruptor valor={o.plan.auto} onCambio={(v) => accion({ tipo: 'plan', auto: v }, false)}>El encargado de compras calcula las cantidades y la encarga a tiempo</Interruptor>
              {o.plan.auto ? (
                <>
                  <p className="chico">Con lo que se viene vendiendo, sugiere <b>{formatoNumero(sug.basicos)}</b> básicos y <b>{formatoNumero(sug.moda)}</b> de moda (unos {formatoMoneda(sug.basicos * costoPrenda(p, e, 'basico', o.proveedor) + sug.moda * costoPrenda(p, e, 'moda', o.proveedor), moneda)}).</p>
                  {sug.recortado && (
                    <p className="nota aviso chico">
                      La caja no da para todo lo que se vendería: puede comprometer unos {formatoMoneda(sug.presupuesto, moneda)} (la caja de hoy, más lo que dejen las ventas hasta pagar, menos lo que ya se debe y una reserva para sueldos y alquiler), así que recortó el pedido. Si conseguís plata antes del límite, encarga más.
                    </p>
                  )}
                </>
              ) : (
                <div className="grilla dos">
                  <label className="campo">
                    <span>Básicos (sugerido {formatoNumero(sug.basicos)})</span>
                    <CampoNumero valor={o.plan.basicos} min={0} max={200_000} etiqueta="Básicos a encargar" onCambio={(n) => accion({ tipo: 'plan', basicos: n })} />
                  </label>
                  <label className="campo">
                    <span>Moda (sugerido {formatoNumero(sug.moda)})</span>
                    <CampoNumero valor={o.plan.moda} min={0} max={200_000} etiqueta="Moda a encargar" onCambio={(n) => accion({ tipo: 'plan', moda: n })} />
                  </label>
                </div>
              )}
              <button className="boton" disabled={limiteTaller - p.semana < 0} onClick={() => accion({ tipo: 'pedirAhora' }, false)}>Encargar ahora</button>
            </>
          )}
        </div>
        <div className="tarjeta pila">
          <h2>Reponer y talles</h2>
          <p className="secundario chico">
            El taller te repone en {D.compra.reposicion.semanas} semanas, {formatoPorcentaje(D.compra.reposicion.costo - 1, 0)} más caro (básico {formatoMoneda(costoPrenda(p, e, 'basico', 'reposicion'), moneda)}, moda {formatoMoneda(costoPrenda(p, e, 'moda', 'reposicion'), moneda)}). La moda que llega con la temporada terminando ya no se vende a precio lleno.
          </p>
          <div className="grilla dos">
            <label className="campo">
              <span>Básicos</span>
              <CampoNumero valor={repo.basicos} min={0} max={50_000} etiqueta="Básicos a reponer" onCambio={(n) => setRepo({ ...repo, basicos: n })} />
            </label>
            <label className="campo">
              <span>Moda</span>
              <CampoNumero valor={repo.moda} min={0} max={50_000} etiqueta="Moda a reponer" onCambio={(n) => setRepo({ ...repo, moda: n })} />
            </label>
          </div>
          <button className="boton chico" disabled={repo.basicos + repo.moda <= 0} onClick={() => { accion({ tipo: 'reponer', ...repo }, false); setRepo({ basicos: 0, moda: 0 }); }}>Pedir reposición</button>
          <p className="chico" style={{ marginTop: 6 }}>
            <Termino id="curvaTalles">Curva de talles</Termino>: <b>{formatoPorcentaje(curva, 0)}</b> de los clientes encuentra su talle y color.
          </p>
          {o.curva.sistema ? (
            <p className="secundario muychico">Con el sistema de ventas por talle, la curva se acerca a tus clientes en una temporada ({formatoNumero(Math.min(26, o.curva.semanasDatos))} de 26 semanas de datos).</p>
          ) : (
            <>
              <p className="secundario muychico">Un sistema que registra qué talle y color se vende en cada local ajusta las compras a tus clientes: cuesta {formatoMoneda(usd(D.curva.sistemaUSD), moneda)} y {formatoMoneda(usd(D.curva.mensualUSD), moneda)} por mes.</p>
              <button className="boton chico" onClick={() => accion({ tipo: 'sistemaTalles' }, false)}>Comprar el sistema de talles</button>
            </>
          )}
        </div>
      </div>

      <div className="tarjeta pila">
        <Interruptor valor={o.vidrieraAuto} onCambio={(v) => accion({ tipo: 'vidriera', auto: v }, false)}>Renovar las vidrieras al empezar cada temporada y al empezar las rebajas ({formatoMoneda(usd(D.vidrieraUSD), moneda)} por local cada vez)</Interruptor>
      </div>

      {o.locales.map((l) => {
        const ub = ubicacionRopa(l.ubicacion);
        const s = l.semana;
        return (
          <div className="tarjeta" key={l.id}>
            <div className="cabecera">
              <h2>{l.nombre}</h2>
              <span className={`estado ${l.estado === 'abierto' && l.clausura <= 0 ? 'bien' : 'aviso'}`}>
                {l.estado === 'abierto' ? (l.clausura > 0 ? `Cerrado por ${l.clausura} semanas` : 'Abierto') : l.estado === 'enObra' ? `En obra: faltan ${l.semanasRestantes} semanas` : `Habilitación: faltan ${l.semanasRestantes} semanas`}
              </span>
            </div>
            <p className="secundario chico">
              {ciudad(e.pais, l.ciudadId).nombre} · {ub.nombre} · {formatoNumero(D.m2)} m² · alquiler {formatoMoneda(l.alquilerMensual, moneda)}/mes{l.alquilerPorcentaje > 0 ? ` + ${formatoPorcentaje(l.alquilerPorcentaje, 0)} de las ventas` : ''} · contrato: renueva en {l.semanasParaRenovar} semanas
              {l.obrasEnLaCalle > 0 ? ` · obras en la calle por ${l.obrasEnLaCalle} semanas` : ''}
            </p>
            {l.estado === 'abierto' && (
              <p className="chico" style={{ marginTop: 6 }}>
                Última semana: pasaron {formatoNumero(s.peatones)} personas, entraron <b>{formatoNumero(s.entran)}</b> y compraron <b>{formatoNumero(s.compran)}</b> (<Termino id="conversion">conversión</Termino> {formatoPorcentaje(s.entran > 0 ? s.compran / s.entran : 0, 0)}) · {formatoNumero(s.prendas)} prendas por {formatoMoneda(s.ventas, moneda)} · reseñas <b>{formatoNumero(l.resenas.promedio, 1)} ★</b>
              </p>
            )}
            {l.estado === 'abierto' && (s.sinTalle > 0.3 || s.lleno > 0.1) && (
              <p className="chico" style={{ marginTop: 4 }}>
                {s.sinTalle > 0.3 && <span className="estado aviso" style={{ marginRight: 6 }}>{formatoPorcentaje(s.sinTalle, 0)} no encontró su talle</span>}
                {s.lleno > 0.1 && <span className="estado aviso">Local lleno: {formatoPorcentaje(s.lleno, 0)} se fue sin comprar (fila en probadores y caja)</span>}
              </p>
            )}
            <div className="grilla dos" style={{ marginTop: 10 }}>
              <div>
                <h3>Vidriera</h3>
                <div className="fila" style={{ marginTop: 6, alignItems: 'center' }}>
                  <div style={{ flex: 1, height: 8, background: 'var(--fondo2, #eee)', borderRadius: 4, overflow: 'hidden' }} aria-label={`Vidriera al ${Math.round(l.vidriera * 100)}%`}>
                    <div style={{ width: `${Math.round(l.vidriera * 100)}%`, height: '100%', background: 'var(--acento, #3a6ea5)' }} />
                  </div>
                  <button className="boton chico" disabled={l.estado === 'enObra'} onClick={() => accion({ tipo: 'vidriera', localId: l.id }, false)}>Renovar</button>
                </div>
                <p className="secundario muychico" style={{ marginTop: 4 }}>Una vidriera nueva hace entrar más gente; se gasta con las semanas.</p>
              </div>
              <div>
                <h3>Vendedores</h3>
                <p className="chico" style={{ marginTop: 6 }}>Necesita {formatoNumero(dotacionRopa(e, l), 1)} personas de jornada completa (abre {ub.horas ?? D.horasAbierto} horas por día).</p>
                <p className="secundario muychico">Cada vendedor atiende bien a unos {formatoNumero(D.visitantesPorVendedorHora * D.ajusteSegmento[e.segmento].atencion, 0)} clientes por hora. Con poca gente, se compra menos y bajan las reseñas. Se contratan solos en Equipo.</p>
              </div>
            </div>
            {l.estado === 'abierto' && l.ebitdaMeses.length > 0 && (
              <p className="chico" style={{ marginTop: 10, textAlign: 'right' }}>
                Lo que dejó el local el último mes (EBITDA): <b className={l.ebitdaMeses[l.ebitdaMeses.length - 1] < 0 ? 'neg' : ''} style={{ whiteSpace: 'nowrap' }}>{formatoMonedaCorto(l.ebitdaMeses[l.ebitdaMeses.length - 1], moneda)}</b>
              </p>
            )}
          </div>
        );
      })}

      <div className="tarjeta pila">
        <h2>Abrir otro local</h2>
        <div className="grilla dos">
          <label className="campo">
            <span>Ciudad</span>
            <select value={nuevo.ciudadId} onChange={(ev) => setNuevo({ ...nuevo, ciudadId: ev.target.value })}>
              {PAISES[e.pais].ciudades.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          <label className="campo">
            <span>Ubicación</span>
            <select value={nuevo.ubicacion} onChange={(ev) => setNuevo({ ...nuevo, ubicacion: ev.target.value })}>
              {D.ubicaciones.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
            </select>
          </label>
        </div>
        <p className="secundario chico">{ubNuevo.descripcion}</p>
        <p className="chico">
          Obra y equipamiento (probadores, percheros, vidriera): <b>{formatoMoneda(costoObraRopa(p, e), moneda)}</b> + IVA, {D.semanasObra} semanas · alquiler {formatoMoneda(alquilerRopa(p, e, nuevo.ciudadId, ubNuevo), moneda)}/mes{ubNuevo.alquilerPorcentaje > 0 ? ` + ${formatoPorcentaje(ubNuevo.alquilerPorcentaje, 0)} de las ventas` : ''}. Necesitás en caja {formatoMoneda(necesario, moneda)} (anticipo, depósito y la mercadería para arrancar).
        </p>
        <p className="secundario muychico">
          En {ciudad(e.pais, nuevo.ciudadId).nombre} entran unos {formatoNumero(Math.max(1, Math.floor(ciudad(e.pais, nuevo.ciudadId).poblacion / HABITANTES_POR_LOCAL)))} locales tuyos sin robarse clientes entre ellos (hoy hay {formatoNumero(o.locales.filter((l) => l.ciudadId === nuevo.ciudadId).length)}).
        </p>
        <div className="fila">
          <button className="boton" disabled={e.libro.saldos.caja < necesario} onClick={() => { if (confirm('¿Empezar la obra de un local nuevo?')) accion({ tipo: 'abrirLocal', ...nuevo }, false); }}>Empezar la obra</button>
          {e.libro.saldos.caja < necesario && <span className="secundario chico">Te faltan {formatoMoneda(necesario - e.libro.saldos.caja, moneda)} en la caja de la empresa (podés pedir un préstamo o poner plata en Finanzas).</span>}
        </div>
      </div>
    </div>
  );
}
