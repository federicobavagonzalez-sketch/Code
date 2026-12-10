// Alarmas y monitoreo: la cartera de abonados, los precios (instalación, abono y permanencia),
// las ciudades con sus zonas y móviles, la central (tercerizada o propia) y la venta de cartera.

import { useState } from 'react';
import { PAISES } from '../../datos/paises';
import { RUBRO_ALARMAS } from '../../datos/rubros/alarmas';
import { ciudad, desdeUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import { abonoMensualTotal, cargaCentral, cuentasCiudad, ofertaCartera, recuperoInstalacion, referencia, totalCuentas } from '../../motor/familias/hogar-alarmas';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoAlarmas } from '../../motor/tipos';
import { CampoMoneda, Interruptor, Metricas, PasoNumero, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const D = RUBRO_ALARMAS;

export function OperacionAlarmas({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoAlarmas;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const pr = o.precios;
  const cuentas = totalCuentas(o);
  const rmr = abonoMensualTotal(o);
  const recupero = recuperoInstalacion(p, e, o);
  const carga = cargaCentral(p, e, o);
  const libres = PAISES[e.pais].ciudades.filter((c) => !o.ciudades.some((x) => x.ciudadId === c.id));
  const [nuevaCiudad, setNuevaCiudad] = useState(libres[0]?.id ?? '');
  const [fraccion, setFraccion] = useState(0.25);
  const oferta = ofertaCartera(p, e, fraccion);
  const total = o.ciudades.reduce(
    (s, c) => ({ hogares: s.hogares + c.cartera.hogares, comercios: s.comercios + c.cartera.comercios, camaras: s.camaras + c.cartera.camaras, guardia: s.guardia + c.cartera.guardia }),
    { hogares: 0, comercios: 0, camaras: 0, guardia: 0 },
  );
  const desfasada = o.abonoCartera.hogar < pr.abonoHogar * 0.97 || o.abonoCartera.comercio < pr.abonoComercio * 0.97;
  const comodato = e.modelo !== 'venta';
  const sem = o.semana;

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Abonados"
            descripcion="Casas y comercios con monitoreo, a fin de cada mes. El negocio es que esta línea suba."
            etiquetas={etiquetas}
            series={[{ id: 'a', nombre: 'Abonados', valores: cierres.map((c) => c.indicadores.abonados ?? 0) }]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Bajas por mes"
            descripcion="Qué parte de la cartera se dio de baja cada mes. Lo sano: alrededor de 1%."
            etiquetas={etiquetas}
            series={[{ id: 'b', nombre: 'Bajas', valores: cierres.map((c) => (c.indicadores.abonados != null ? (c.indicadores.bajas ?? 0) * 100 : null)) }]}
            formato={(v) => `${formatoNumero(v, 1)}%`}
          />
        </div>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>La cartera</h2>
          <p className="chico">
            <Termino id="abonados">Abonados</Termino>: <b>{formatoNumero(cuentas)}</b> ({formatoNumero(total.hogares)} casas, {formatoNumero(total.comercios)} comercios) · con cámaras {formatoNumero(total.camaras)} · con respuesta con guardia {formatoNumero(total.guardia)}
          </p>
          <p className="chico">
            <Termino id="abonoMensual">Abono mensual</Termino> de toda la cartera: <b>{formatoMoneda(rmr, moneda)}</b> por mes. Hoy pagan en promedio {formatoMoneda(o.abonoCartera.hogar, moneda)} las casas y {formatoMoneda(o.abonoCartera.comercio, moneda)} los comercios.
          </p>
          <p className="chico">
            En <Termino id="permanencia">permanencia</Termino>: {formatoNumero(o.permanencias.reduce((s, x) => s + x.hogares + x.comercios, 0))} abonados · reseñas <b>{formatoNumero(o.resenas.promedio, 1)} ★</b> ({formatoNumero(o.resenas.cantidad)}) · <Termino id="falsasAlarmas">falsas alarmas</Termino>: {formatoNumero(o.falsasPorCuenta, 2)} por abonado al mes
          </p>
          <hr className="separador" />
          <h3>Subir el abono a los que ya están</h3>
          <p className="secundario chico">
            Los precios nuevos rigen para los clientes nuevos. Llevar a toda la cartera al precio de lista suma plata todos los meses, pero algunos no lo aceptan y se van (los que están en permanencia se quedan).
          </p>
          <button
            className="boton"
            disabled={!desfasada}
            onClick={() => { if (confirm('¿Cobrarle el abono de lista a toda la cartera? Algunos abonados se van a dar de baja.')) accion({ tipo: 'aplicarPrecios' }, false); }}
          >
            Aplicar los precios de lista a toda la cartera
          </button>
          {!desfasada && <p className="secundario muychico">La cartera ya paga el precio de lista.</p>}
        </div>

        <div className="tarjeta pila">
          <h2>A quién le vendés</h2>
          <Interruptor valor={o.vendeA.hogares} onCambio={(v) => accion({ tipo: 'vendeA', hogares: v }, false)}>Casas</Interruptor>
          <Interruptor valor={o.vendeA.comercios} onCambio={(v) => accion({ tipo: 'vendeA', comercios: v }, false)}>Comercios (pagan más y suman cámaras, pero cierran más seguido y exigen respuesta rápida)</Interruptor>
          <hr className="separador" />
          <h3>La semana pasada</h3>
          <p className="chico">
            Contactos {formatoNumero(sem.contactos)} · visitas {formatoNumero(sem.visitas)} · ventas <b>{formatoNumero(sem.ventas)}</b> · instalaciones <b>{formatoNumero(sem.instalaciones)}</b> · bajas {formatoNumero(sem.bajas)}{sem.cancelaciones > 0 ? ` · ventas que se cayeron por la espera ${formatoNumero(sem.cancelaciones)}` : ''}
          </p>
          <p className="chico">
            Señales que llegaron a la central {formatoNumero(sem.senales)} ({formatoNumero(sem.falsas)} falsas) · robos en casas de abonados {formatoNumero(sem.robos)}, evitados {formatoNumero(sem.robosEvitados)}
          </p>
          <p className="chico">
            Instaladores: usaron {formatoNumero(sem.usoDias, 1)} de {formatoNumero(sem.capacidadDias, 1)} días de trabajo disponibles
            {sem.capacidadDias > 0 && sem.usoDias >= sem.capacidadDias * 0.97 ? <span className="estado aviso" style={{ marginLeft: 6 }}>No dan abasto</span> : null}
          </p>
        </div>
      </div>

      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>Precios para los clientes nuevos</h2>
          <span className="secundario chico">
            Meses para <Termino id="recuperoInstalacion">recuperar</Termino> cada abonado:{' '}
            <Valor texto={recupero.meses >= 999 ? 'nunca' : formatoNumero(recupero.meses, 1)} titulo="Meses para recuperar lo que cuesta sumar un abonado" termino="recuperoInstalacion" pasos={recupero.pasos} />
          </span>
        </div>
        <p className="secundario chico">
          {comodato
            ? <>Con <Termino id="comodato">comodato</Termino> el equipo sigue siendo tuyo: cobrás poco por instalar y lo recuperás con el abono. Cuanto más barata la instalación, más venden tus vendedores.</>
            : <>Vendés el equipo: la instalación incluye el equipo y entra plata enseguida, pero cuesta más cerrar cada venta y los clientes se van más fácil.</>}
          {' '}Referencia del mercado ({e.segmento}): instalación {formatoMoneda(referencia(p, e, 'instalacionHogar'), moneda)} casa / {formatoMoneda(referencia(p, e, 'instalacionComercio'), moneda)} comercio; abono {formatoMoneda(referencia(p, e, 'abonoHogar'), moneda)} / {formatoMoneda(referencia(p, e, 'abonoComercio'), moneda)}.
        </p>
        <div className="grilla tres">
          <label className="campo"><span>Instalación en una casa</span><CampoMoneda valor={pr.instalacionHogar} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', instalacionHogar: c }, false)} /></label>
          <label className="campo"><span>Instalación en un comercio</span><CampoMoneda valor={pr.instalacionComercio} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', instalacionComercio: c }, false)} /></label>
          <label className="campo"><span>Cámaras (abono extra por mes)</span><CampoMoneda valor={pr.camaras} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', camaras: c }, false)} /></label>
          <label className="campo"><span>Abono mensual casa</span><CampoMoneda valor={pr.abonoHogar} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', abonoHogar: c }, false)} /></label>
          <label className="campo"><span>Abono mensual comercio</span><CampoMoneda valor={pr.abonoComercio} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', abonoComercio: c }, false)} /></label>
          <label className="campo"><span>Respuesta con guardia (extra por mes)</span><CampoMoneda valor={pr.guardia} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', guardia: c }, false)} /></label>
        </div>
        <label className="campo">
          <span><Termino id="permanencia">Permanencia mínima</Termino> (si se van antes, pagan una multa)</span>
          <Segmentado
            opciones={[{ id: 0, nombre: 'Sin permanencia' }, { id: 12, nombre: '12 meses' }, { id: 24, nombre: '24 meses' }, { id: 36, nombre: '36 meses' }]}
            valor={pr.permanencia}
            onCambio={(v) => accion({ tipo: 'precios', permanencia: v }, false)}
          />
        </label>
        <p className="secundario muychico">Más permanencia: se van menos en los primeros años, pero a más gente le cuesta firmar. Sin permanencia se vende más fácil y se pierde más.</p>
      </div>

      {o.ciudades.map((c) => {
        const cd = ciudad(e.pais, c.ciudadId);
        const pend = c.pendientes.hogares + c.pendientes.comercios;
        return (
          <div className="tarjeta" key={c.id}>
            <div className="cabecera">
              <h2>{cd.nombre}</h2>
              <span className={`estado ${c.estado === 'operando' ? 'bien' : 'aviso'}`}>{c.estado === 'operando' ? 'Operando' : `Habilitación: faltan ${c.semanasHabilitacion} semanas`}</span>
            </div>
            <p className="secundario chico">
              {formatoNumero(cuentasCiudad(c))} abonados ({formatoNumero(c.cartera.hogares)} casas, {formatoNumero(c.cartera.comercios)} comercios) · instalaciones vendidas que esperan: {formatoNumero(pend)}{c.pendientes.camaras > 0 ? ` (+${formatoNumero(c.pendientes.camaras)} con cámaras)` : ''} · oficina {formatoMoneda(c.alquilerMensual, moneda)}/mes
            </p>
            <div className="grilla tres" style={{ marginTop: 10 }}>
              <div>
                <h3>Zonas que cubrís</h3>
                <div className="fila" style={{ marginTop: 6 }}>
                  <PasoNumero etiqueta="zonas" valor={c.zonas} min={1} max={cd.zonas} onCambio={(n) => accion({ tipo: 'ciudad', ciudadId: c.id, zonas: n })} />
                  <span className="secundario chico">de {cd.zonas}</span>
                </div>
                <p className="secundario muychico" style={{ marginTop: 4 }}>
                  Más zonas: más casas donde tocar el timbre, pero los abonados quedan más dispersos (menos <Termino id="densidad">densidad</Termino>): más viaje para instalar y para los móviles.
                </p>
              </div>
              <div>
                <h3>Móviles de respuesta</h3>
                <div className="fila" style={{ marginTop: 6 }}>
                  <PasoNumero etiqueta="móviles" valor={c.moviles} min={0} max={c.zonas * 4} onCambio={(n) => { if (n > 0 || confirm('¿Dejar de ofrecer respuesta con guardia en esta ciudad? Los que la pagaban la pierden.')) accion({ tipo: 'ciudad', ciudadId: c.id, moviles: n }); }} />
                </div>
                <p className="secundario muychico" style={{ marginTop: 4 }}>
                  Un auto con guardias que va cuando salta la alarma. Cada móvil cuesta {formatoMoneda(desdeUSD(p, e.pais, D.movilUSD, 'servicios'), moneda)} por mes con su gente. {c.moviles > 0 ? `Hoy llega en ${formatoNumero(c.llegadaMin, 0)} minutos promedio.` : 'Sin móviles no ofrecés respuesta con guardia.'}
                </p>
              </div>
              <div>
                <h3>Densidad</h3>
                <p className="chico" style={{ marginTop: 6 }}>
                  {formatoNumero(cuentasCiudad(c) / Math.max(1, c.zonas), 0)} abonados por zona cubierta
                </p>
                <p className="secundario muychico" style={{ marginTop: 4 }}>Concentrar abonados en pocas zonas abarata instalar, atender y responder.</p>
              </div>
            </div>
          </div>
        );
      })}

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>La central de monitoreo</h2>
          {o.central.tipo === 'tercerizada' && o.central.obraSemanas <= 0 && (
            <>
              <p className="chico"><span className="estado bien">Tercerizada</span> Otra empresa vigila tus cuentas: cobra {formatoMoneda(desdeUSD(p, e.pais, D.centralTercerizada.porCuentaUSD, 'servicios'), moneda)} por cuenta al mes (mínimo {formatoMoneda(desdeUSD(p, e.pais, D.centralTercerizada.minimoUSD, 'servicios'), moneda)}). Responde bien, pero no la controlás.</p>
              <p className="secundario chico">
                Con muchas cuentas conviene una central propia: cuesta {formatoMoneda(desdeUSD(p, e.pais, D.centralPropia.inversionUSD, 'obras'), moneda)} armarla ({D.centralPropia.semanas} semanas), {formatoMoneda(desdeUSD(p, e.pais, D.centralPropia.fijoMensualUSD, 'servicios'), moneda)} por mes y al menos {D.centralPropia.minimoOperadores} operadores para cubrir las 24 horas (cada uno vigila unas {formatoNumero(D.centralPropia.cuentasPorOperador)} cuentas).
              </p>
              <button className="boton" onClick={() => { if (confirm('¿Armar una central propia? Es una inversión grande y suma operadores fijos.')) accion({ tipo: 'centralPropia' }, false); }}>Armar central propia</button>
            </>
          )}
          {o.central.obraSemanas > 0 && <p className="chico"><span className="estado aviso">Armándose</span> Faltan {o.central.obraSemanas} semanas. Mientras tanto sigue la tercerizada. Contratá operadores en Equipo.</p>}
          {o.central.tipo === 'propia' && o.central.obraSemanas <= 0 && (
            <>
              <p className="chico">
                <span className="estado bien">Propia</span> Vigila {formatoNumero(cuentas)} cuentas con capacidad para <Valor texto={formatoNumero(carga.capacidad, 0)} titulo="Capacidad de la central" pasos={carga.pasos} /> ({formatoPorcentaje(carga.carga, 0)} de uso).
              </p>
              {carga.carga > 0.9 && <p className="nota">La central está al límite: tarda más en verificar las señales. Sumá operadores en Equipo.</p>}
              <button className="boton chico" onClick={() => { if (confirm('¿Volver a la central tercerizada? Los operadores quedan sin tarea.')) accion({ tipo: 'centralTercerizada' }, false); }}>Volver a la tercerizada</button>
            </>
          )}
          <p className="chico">La central tarda <b>{formatoNumero(o.respuestaMin, 1)} minutos</b> en verificar una señal y avisar.</p>
        </div>

        <div className="tarjeta pila">
          <h2>Abrir en otra ciudad</h2>
          {libres.length === 0 ? (
            <p className="secundario">Ya estás en todas las ciudades.</p>
          ) : (
            <>
              <p className="secundario chico">Oficina, habilitación y herramientas (unos {formatoMoneda(desdeUSD(p, e.pais, 8_000, 'servicios'), moneda)}). La central atiende a todas las ciudades; los instaladores y vendedores se comparten.</p>
              <select value={nuevaCiudad} onChange={(ev) => setNuevaCiudad(ev.target.value)} aria-label="Ciudad">
                {libres.map((c) => <option key={c.id} value={c.id}>{c.nombre} · {formatoNumero(c.hogares)} hogares</option>)}
              </select>
              <button className="boton" onClick={() => { if (confirm('¿Abrir en otra ciudad? Suma oficina y habilitación.')) accion({ tipo: 'abrirCiudad', ciudadId: nuevaCiudad }, false); }}>Abrir ciudad</button>
            </>
          )}
        </div>
      </div>

      <div className="tarjeta pila">
        <h2>Vender parte de la cartera</h2>
        <p className="secundario chico">
          Las empresas grandes compran carteras de abonados: pagan un múltiplo del abono mensual y se llevan los equipos. Es plata de una vez a cambio de los abonos de todos los meses que vienen.
        </p>
        <div className="fila">
          <Segmentado opciones={[0.1, 0.25, 0.5, 1].map((x) => ({ id: x, nombre: x === 1 ? 'Toda' : formatoPorcentaje(x, 0) }))} valor={fraccion} onCambio={setFraccion} etiqueta="Parte de la cartera" />
        </div>
        {oferta.abonados < D.ventaCartera.minimoAbonados ? (
          <p className="secundario chico">Los compradores no se interesan por menos de {D.ventaCartera.minimoAbonados} abonados.</p>
        ) : (
          <>
            <p className="chico">
              Te ofrecen <Valor texto={formatoMoneda(oferta.precio, moneda)} titulo="Lo que pagan por tu cartera" pasos={oferta.pasos} /> por {formatoNumero(oferta.abonados)} abonados ({formatoMoneda(oferta.rmr, moneda)} de abono por mes, {formatoNumero(oferta.multiplo, 1)} veces).
            </p>
            <button className="boton" onClick={() => { if (confirm(`¿Vender ${formatoNumero(oferta.abonados)} abonados por ${formatoMoneda(oferta.precio, moneda)}? No se puede deshacer.`)) accion({ tipo: 'venderCartera', fraccion }, false); }}>
              Vender
            </button>
          </>
        )}
      </div>
    </div>
  );
}
