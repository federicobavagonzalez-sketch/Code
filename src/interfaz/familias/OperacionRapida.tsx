// Comida rápida: la carta de combos, el agrandado y la promo, los locales (la línea en la hora pico,
// delivery y autoservicio), proveedores, apertura de locales y franquicias.

import { useState } from 'react';
import { PAISES } from '../../datos/paises';
import { RUBRO_COMIDA_RAPIDA } from '../../datos/rubros/comida-rapida';
import { ciudad, desdeUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import { alquilerLocal, costoObra, dotacionLocal, economiaRapida, formato, ubicacionRapida } from '../../motor/familias/gastronomia-rapida';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoRapida } from '../../motor/tipos';
import { CampoMoneda, Deslizador, Interruptor, Metricas, PasoNumero, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const D = RUBRO_COMIDA_RAPIDA;
const EXIGENCIA = { baja: 'Baja (firma cualquiera)', media: 'Media', alta: 'Alta (solo los mejores)' } as const;

export function OperacionRapida({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoRapida;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const econ = economiaRapida(p, e, o);
  const [nuevo, setNuevo] = useState({ ciudadId: e.ciudad, ubicacion: 'barrio', formato: 'mostrador' });
  const fmtNuevo = formato(nuevo.formato);
  const obraNueva = costoObra(p, e, fmtNuevo);
  const alquilerNuevo = alquilerLocal(p, e, nuevo.ciudadId, ubicacionRapida(nuevo.ubicacion), fmtNuevo);
  const fr = o.franquicias;
  const red = fr.locales;
  const redAbierta = red.filter((x) => x.estado === 'abierto');
  const probados = o.locales.filter((l) => l.estado === 'abierto' && p.semana - l.semanaApertura >= 26).length;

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
            descripcion="Pedidos despachados en tus locales propios (mostrador, autos y delivery)."
            etiquetas={etiquetas}
            series={[{ id: 'p', nombre: 'Pedidos', valores: cierres.map((c) => c.indicadores.pedidos ?? 0) }]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Costo de comida sobre ventas"
            descripcion="En una hamburguesería lo sano está entre 25% y 32%."
            etiquetas={etiquetas}
            series={[{ id: 'f', nombre: 'Costo de comida', valores: cierres.map((c) => ((c.indicadores.costoComida ?? 0) > 0 ? (c.indicadores.costoComida as number) * 100 : null)) }]}
            formato={(v) => `${formatoNumero(v, 0)}%`}
          />
        </div>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>La carta</h2>
          <span className="secundario chico">
            Ticket por pedido: <Valor texto={formatoMoneda(econ.ticket, moneda)} titulo="Ticket por pedido" termino="ticket" pasos={econ.pasos} /> · comida y envases: {formatoMoneda(econ.costo, moneda)} ({formatoPorcentaje(econ.ticket > 0 ? econ.costo / econ.ticket : 0, 0)})
          </span>
        </div>
        <p className="secundario chico" style={{ marginBottom: 8 }}>
          Acá se compara el precio del combo con el de la hamburguesería de enfrente. Los productos sueltos dejan mucho margen, pero si están caros se piden menos.
        </p>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="n">Precio</th>
                <th className="n">Referencia</th>
                <th className="n">Costo</th>
                <th className="n">% costo</th>
                <th className="n">Cada 100 pedidos</th>
                <th>En carta</th>
              </tr>
            </thead>
            <tbody>
              {(['combo', 'suelto'] as const).map((tipo) => [
                <tr className="sub" key={`t-${tipo}`}><td colSpan={7}>{tipo === 'combo' ? 'Combos' : 'Sueltos'}</td></tr>,
                ...econ.filas.filter((f) => f.tipo === tipo).map((f) => (
                  <tr key={f.id} className={f.activo ? '' : 'inactivo'}>
                    <td className="fuerte-movil">{f.nombre}</td>
                    <td className="n" data-etiqueta="Precio">
                      <div className="celda-campo">
                        <CampoMoneda valor={f.precio} moneda={moneda} etiqueta={`Precio de ${f.nombre}`} onCambio={(v) => accion({ tipo: 'producto', productoId: f.id, precio: v }, false)} />
                      </div>
                    </td>
                    <td className="n" data-etiqueta="Referencia">{formatoMoneda(f.referencia, moneda)}</td>
                    <td className="n" data-etiqueta="Costo">{formatoMoneda(f.costo, moneda)}</td>
                    <td className="n" data-etiqueta="% costo">{f.activo ? formatoPorcentaje(f.porcentajeCosto, 0) : '—'}</td>
                    <td className="n" data-etiqueta="Cada 100 pedidos">{f.activo ? formatoNumero(f.cada100, 0) : '—'}</td>
                    <td data-etiqueta="En carta" className="segundo-movil">
                      <input type="checkbox" aria-label={`${f.nombre} en la carta`} checked={f.activo} onChange={(ev) => accion({ tipo: 'producto', productoId: f.id, activo: ev.target.checked }, false)} />
                    </td>
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
        <div className="grilla dos" style={{ marginTop: 10 }}>
          <label className="campo">
            <span>Agrandar el combo (papas y bebida grandes): hoy se agrandan {formatoNumero(econ.agrandados * 100, 0)} cada 100 pedidos</span>
            <CampoMoneda valor={o.precioAgrandado} moneda={moneda} onCambio={(c) => accion({ tipo: 'agrandado', precio: c }, false)} />
          </label>
          <div className="fila" style={{ alignSelf: 'end' }}>
            <span className="chico fuerte">Ajustar toda la carta:</span>
            {[0.95, 1.05, 1.1].map((f) => (
              <button key={f} className="boton chico" onClick={() => accion({ tipo: 'carta', factor: f }, false)}>{f < 1 ? '−5%' : `+${Math.round((f - 1) * 100)}%`}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Promo y apps</h2>
          <Interruptor valor={o.promo.activa} onCambio={(v) => accion({ tipo: 'promo', activa: v }, false)}>Promo de los días flojos (descuento en combos dos días por semana)</Interruptor>
          {o.promo.activa && (
            <Deslizador etiqueta="Descuento de la promo" valor={o.promo.descuento} min={0.05} max={0.5} paso={0.05} texto={formatoPorcentaje(o.promo.descuento, 0)} onCambio={(v) => accion({ tipo: 'promo', descuento: v }, false)} />
          )}
          <p className="secundario muychico">La promo llena los días flojos y aprovecha la gente que igual pagás, pero esos días cada combo deja menos.</p>
          <Deslizador etiqueta="Recargo en las apps de delivery" valor={o.recargoApps} min={0} max={0.5} paso={0.02} texto={formatoPorcentaje(o.recargoApps, 0)} onCambio={(v) => accion({ tipo: 'recargoApps', valor: v }, false)} />
          <p className="secundario muychico">Las apps se quedan con {formatoPorcentaje(o.apps.comision, 0)} de cada pedido. Cobrar más caro en la app compensa, pero en la app se compara más el precio.</p>
        </div>
        <div className="tarjeta pila">
          <h2>Proveedores</h2>
          <label className="campo">
            <span>Calidad de la carne, el pan y las papas</span>
            <Segmentado
              opciones={[{ id: 'economico', nombre: 'Económica' }, { id: 'estandar', nombre: 'Estándar' }, { id: 'premium', nombre: 'Premium' }]}
              valor={o.proveedores}
              onCambio={(v) => accion({ tipo: 'proveedores', nivel: v }, false)}
            />
          </label>
          <p className="secundario muychico">Mercadería más barata baja la calidad (y las reseñas); la premium se nota y se cobra, pero sube el costo de cada combo.</p>
          <p className="chico">Precio de los ingredientes respecto de cuando abriste: <b>{formatoPorcentaje(o.indiceIngredientes - 1, 0)}</b> por encima de la inflación general.</p>
        </div>
      </div>

      {o.locales.map((l) => {
        const fmt = formato(l.formato);
        const ub = ubicacionRapida(l.ubicacion);
        const s = l.semana;
        const saturado = s.demandaPicoHora > s.capacidadPicoHora * 1.02;
        return (
          <div className="tarjeta" key={l.id}>
            <div className="cabecera">
              <h2>{l.nombre}</h2>
              <span className={`estado ${l.estado === 'abierto' && l.clausura <= 0 ? 'bien' : 'aviso'}`}>
                {l.estado === 'abierto' ? (l.clausura > 0 ? `Cerrado por ${l.clausura} semanas` : 'Abierto') : l.estado === 'enObra' ? `En obra: faltan ${l.semanasRestantes} semanas` : `Habilitación: faltan ${l.semanasRestantes} semanas`}
              </span>
            </div>
            <p className="secundario chico">
              {ciudad(e.pais, l.ciudadId).nombre} · {fmt.nombre}{fmt.soloDelivery ? '' : ` · ${ub.nombre}`} · alquiler {formatoMoneda(l.alquilerMensual, moneda)}/mes{l.alquilerPorcentaje > 0 ? ` + ${formatoPorcentaje(l.alquilerPorcentaje, 0)} de las ventas` : ''} · contrato: renueva en {l.semanasParaRenovar} semanas
              {l.obrasEnLaCalle > 0 ? ` · obras en la calle por ${l.obrasEnLaCalle} semanas` : ''}
            </p>
            {l.estado === 'abierto' && (
              <p className="chico" style={{ marginTop: 6 }}>
                Última semana: <b>{formatoNumero(s.pedidos)}</b> pedidos{s.delivery > 0 ? ` (${formatoNumero(s.delivery)} por apps` : ''}{s.autoservicio > 0 ? `${s.delivery > 0 ? ', ' : ' ('}${formatoNumero(s.autoservicio)} por el carril de autos` : ''}{s.delivery > 0 || s.autoservicio > 0 ? ')' : ''} · se fueron por la fila {formatoNumero(s.perdidos)} · ticket {formatoMoneda(s.ticket, moneda)} · reseñas <b>{formatoNumero(l.resenas.promedio, 1)} ★</b>
              </p>
            )}
            {l.estado === 'abierto' && (
              <p className="chico" style={{ marginTop: 4 }}>
                <Termino id="horaPico">Hora pico</Termino>: llegan ~{formatoNumero(s.demandaPicoHora, 0)} pedidos por hora y la línea despacha ~{formatoNumero(s.capacidadPicoHora, 0)} · espera <b>{formatoNumero(s.esperaPico, 0)} minutos</b>
                {saturado && <span className="estado aviso" style={{ marginLeft: 6 }}>La línea no da abasto</span>}
              </p>
            )}
            <div className="grilla tres" style={{ marginTop: 10 }}>
              <div className="pila">
                <Interruptor valor={l.dotacionAuto} onCambio={(v) => accion({ tipo: 'local', localId: l.id, dotacionAuto: v }, false)}>El encargado ajusta la gente según la demanda</Interruptor>
                {!fmt.soloDelivery && (
                  <Interruptor valor={l.delivery} onCambio={(v) => accion({ tipo: 'local', localId: l.id, delivery: v }, false)}>Delivery por apps (comisión {formatoPorcentaje(o.apps.comision, 0)})</Interruptor>
                )}
                <p className="secundario muychico">Equivale a {formatoNumero(dotacionLocal(l), 1)} personas de jornada completa.</p>
              </div>
              <div>
                <h3>En la línea en la hora pico</h3>
                <div style={{ marginTop: 6 }}><PasoNumero etiqueta="personas en el pico" valor={l.equipoPico} min={1} max={40} onCambio={(n) => accion({ tipo: 'local', localId: l.id, equipoPico: n })} /></div>
                <p className="secundario muychico" style={{ marginTop: 4 }}>Cada persona despacha unos {D.pedidosPorPersonaHora} pedidos por hora. Poca gente: fila larga y clientes que se van.</p>
              </div>
              <div>
                <h3>En el resto del día</h3>
                <div style={{ marginTop: 6 }}><PasoNumero etiqueta="personas en el valle" valor={l.equipoValle} min={1} max={30} onCambio={(n) => accion({ tipo: 'local', localId: l.id, equipoValle: n })} /></div>
                <p className="secundario muychico" style={{ marginTop: 4 }}>Abierto {D.horasAbierto} horas por día. Gente de más en las horas flojas es sueldo que no vende.</p>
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
        <div className="grilla tres">
          <label className="campo">
            <span>Ciudad</span>
            <select value={nuevo.ciudadId} onChange={(ev) => setNuevo({ ...nuevo, ciudadId: ev.target.value })}>
              {PAISES[e.pais].ciudades.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          <label className="campo">
            <span>Formato</span>
            <select value={nuevo.formato} onChange={(ev) => setNuevo({ ...nuevo, formato: ev.target.value })}>
              {D.formatos.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
            </select>
          </label>
          {!fmtNuevo.soloDelivery && (
            <label className="campo">
              <span>Ubicación</span>
              <select value={nuevo.ubicacion} onChange={(ev) => setNuevo({ ...nuevo, ubicacion: ev.target.value })}>
                {D.ubicaciones.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
              </select>
            </label>
          )}
        </div>
        <p className="secundario chico">{fmtNuevo.descripcion}{fmtNuevo.soloDelivery ? '' : ` ${ubicacionRapida(nuevo.ubicacion).descripcion}`}</p>
        <p className="chico">
          Obra y equipamiento: <b>{formatoMoneda(obraNueva, moneda)}</b> + IVA (30% al firmar y el resto en 12 cuotas) · alquiler {formatoMoneda(alquilerNuevo, moneda)}/mes. Necesitás en caja {formatoMoneda(Math.round(obraNueva * 1.21 * 0.4 + alquilerNuevo * 3), moneda)}.
        </p>
        <p className="secundario muychico">
          En {ciudad(e.pais, nuevo.ciudadId).nombre} entran unos {formatoNumero(Math.floor(ciudad(e.pais, nuevo.ciudadId).poblacion / D.poblacionZona))} locales de tu marca sin robarse clientes entre ellos (hoy hay {formatoNumero(o.locales.filter((l) => l.ciudadId === nuevo.ciudadId).length + red.filter((x) => x.ciudadId === nuevo.ciudadId).length)}, contando franquicias). Pasado eso, se reparten los mismos clientes.
        </p>
        <button className="boton" onClick={() => { if (confirm('¿Empezar la obra de un local nuevo?')) accion({ tipo: 'abrirLocal', ...nuevo }, false); }}>Empezar la obra</button>
      </div>

      <div className="tarjeta pila">
        <h2><Termino id="franquicia">Franquicias</Termino></h2>
        {fr.manual === 'no' && (
          <>
            <p className="secundario chico">
              Otro pone la plata y maneja el local con tu marca; vos cobrás un derecho de entrada y <Termino id="regalias">regalías</Termino> sobre lo que vende. Primero hay que escribir el manual (cómo se hace todo) y el contrato: cuesta {formatoMoneda(desdeUSD(p, e.pais, D.franquicia.manualUSD, 'servicios'), moneda)} y {D.franquicia.semanasManual} semanas.
            </p>
            <button className="boton" disabled={probados < 2} onClick={() => accion({ tipo: 'manualFranquicia' }, false)}>Escribir el manual de franquicia</button>
            {probados < 2 && <p className="secundario muychico">Hace falta demostrar que funciona: al menos dos locales propios con medio año abiertos (hoy {probados}).</p>}
          </>
        )}
        {fr.manual === 'escribiendo' && <p className="chico"><span className="estado aviso">Escribiendo el manual</span> Faltan {fr.semanasManual} semanas.</p>}
        {fr.manual === 'listo' && (
          <>
            <Interruptor valor={fr.abiertas} onCambio={(v) => accion({ tipo: 'franquicias', abiertas: v }, false)}>Vender franquicias nuevas</Interruptor>
            <div className="grilla tres">
              <label className="campo">
                <span>Derecho de entrada</span>
                <CampoMoneda valor={fr.derecho} moneda={moneda} onCambio={(c) => accion({ tipo: 'franquicias', derecho: c }, false)} />
              </label>
              <Deslizador etiqueta="Regalías sobre las ventas" valor={fr.regalias} min={0.02} max={0.12} paso={0.005} texto={formatoPorcentaje(fr.regalias, 1)} onCambio={(v) => accion({ tipo: 'franquicias', regalias: v }, false)} />
              <label className="campo">
                <span>A quién le vendés</span>
                <Segmentado opciones={(['baja', 'media', 'alta'] as const).map((x) => ({ id: x, nombre: EXIGENCIA[x] }))} valor={fr.exigencia} onCambio={(v) => accion({ tipo: 'franquicias', exigencia: v }, false)} />
              </label>
            </div>
            <p className="secundario muychico">
              Más caro y más regalías: firman menos. Exigencia baja: firman más, pero algunos manejan mal el local y ensucian la marca. Cada {D.franquicia.localesPorSupervisor} franquicias hace falta un supervisor (se buscan solos, en Equipo); además los franquiciados aportan {formatoPorcentaje(D.franquicia.fondoPublicidad, 0)} de sus ventas para publicidad.
            </p>
            <p className="chico">
              Red: <b>{formatoNumero(redAbierta.length)}</b> locales abiertos{red.length > redAbierta.length ? ` y ${formatoNumero(red.length - redAbierta.length)} en obra` : ''}
              {redAbierta.length > 0 ? ` · venden ${formatoMoneda(redAbierta.reduce((s, x) => s + x.ventasSemana, 0), moneda)} por semana · calidad promedio ${formatoNumero(redAbierta.reduce((s, x) => s + x.calidad, 0) / redAbierta.length, 0)}/100` : ''}
            </p>
            {red.length > 0 && (
              <div className="tabla-cont">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Franquiciado</th>
                      <th>Ciudad</th>
                      <th>Formato</th>
                      <th>Estado</th>
                      <th className="n">Calidad</th>
                      <th className="n">Ventas por semana</th>
                    </tr>
                  </thead>
                  <tbody>
                    {red.slice(0, 40).map((x) => (
                      <tr key={x.id}>
                        <td>{x.franquiciado}</td>
                        <td>{ciudad(e.pais, x.ciudadId).nombre}</td>
                        <td>{formato(x.formato).nombre}</td>
                        <td>{x.estado === 'abierto' ? (x.mesesPerdiendo >= 3 ? <span className="estado aviso">Pierde plata</span> : 'Abierto') : `En obra (${x.semanasRestantes} sem.)`}</td>
                        <td className="n">{formatoNumero(x.calidad, 0)}</td>
                        <td className="n">{x.estado === 'abierto' ? formatoMoneda(x.ventasSemana, moneda) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {red.length > 40 && <p className="secundario muychico">Y {formatoNumero(red.length - 40)} más.</p>}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
