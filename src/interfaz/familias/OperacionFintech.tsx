// Financiera, empresa de pagos y banco (sección "Cartera y riesgo", "Cobros" o "Banco"): a quién le prestás y a qué
// tasa, cómo viene cada tanda de préstamos, la cobranza, de dónde sale la plata (fondeo, depósitos), los comercios
// y sus comisiones, la licencia y, en un banco, el capital exigido y las sucursales.

import { useState } from 'react';
import { datosPais, desdeUSD, deUSD, monedaDe } from '../../motor/contexto';
import { totalPatrimonio } from '../../motor/contabilidad/libro';
import { familiaDe } from '../../motor/familias';
import {
  alquilerSucursal, atractivoComercio, cajaPrestable, capitalExigido, carteraTotal, colchonCaja, comisionReferencia, costoSucursal, datosFintech,
  esBanco, esPagos, evaluarPolitica, licenciaActual, liquidezInmovilizada, mora90, montoPrestamo, nombreFondeo, ratioCapital,
  requisitosFondeo, saldoCohorte, segmentosObjetivo, tasaDepositosMercado, tasaMercado, tpvMensualComercio,
} from '../../motor/familias/fintech';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Cobranza, Empresa, EstadoFintech } from '../../motor/tipos';
import { Deslizador, Metricas, Progreso, Segmentado, Termino } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { aUnidades, ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const NOMBRE_MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function OperacionFintech({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoFintech;
  const D = datosFintech(e);
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const pagos = esPagos(e);
  const banco = esBanco(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const [ciudadNueva, setCiudadNueva] = useState(e.ciudad);

  const n = Math.min(36, o.meses.length, e.historial.length);
  const { etiquetas } = ultimosMeses(e, n);
  const meses = o.meses.slice(-n);
  const cart = carteraTotal(o);
  const lic = licenciaActual(e, o);
  const presta = D.productos.some((x) => o.politicas[x.id]?.activo) || cart > 0;
  const tandas = o.cohortes.filter((c) => saldoCohorte(c) > 0 || c.otorgado > 0).slice(-12).reverse();
  const mf = mora90(o);

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      {n > 0 && (
        <div className="grilla dos">
          <div className="tarjeta">
            {pagos ? (
              <GraficoLineas
                titulo="Lo que cobraron tus comercios cada mes"
                etiquetas={etiquetas}
                series={[{ id: 'tpv', nombre: 'Volumen', valores: meses.map((m) => aUnidades(m.tpv)) }]}
                formato={(v) => formatoMonedaCorto(v * 100, moneda)}
                descripcion="De esto, a vos te queda tu comisión menos lo que se llevan las tarjetas."
              />
            ) : (
              <GraficoLineas
                titulo="Prestado e intereses cobrados cada mes"
                etiquetas={etiquetas}
                series={[
                  { id: 'otorgado', nombre: 'Prestado', valores: meses.map((m) => aUnidades(m.otorgado)) },
                  { id: 'intereses', nombre: 'Intereses y cargos', valores: meses.map((m) => aUnidades(m.intereses + m.cargos)) },
                ]}
                formato={(v) => formatoMonedaCorto(v * 100, moneda)}
                descripcion="Lo prestado sale de la caja de golpe; los intereses vuelven de a poco, cuota a cuota."
              />
            )}
          </div>
          <div className="tarjeta">
            {pagos ? (
              <GraficoLineas
                titulo="Comercios nuevos y los que se fueron"
                etiquetas={etiquetas}
                series={[
                  { id: 'nuevos', nombre: 'Nuevos', valores: meses.map((m) => Math.round(m.comerciosNuevos)) },
                  { id: 'bajas', nombre: 'Se fueron', valores: meses.map((m) => Math.round(m.comerciosBajas)) },
                ]}
                formato={(v) => formatoNumero(v)}
                enteros
                descripcion="Cada mes se va una parte: más si cobrás caro, acreditás lento o el sistema falla."
              />
            ) : (
              <GraficoLineas
                titulo="Lo que se perdió por incobrables"
                etiquetas={etiquetas}
                series={[
                  { id: 'incobrables', nombre: 'Previsiones', valores: meses.map((m) => aUnidades(Math.max(0, m.incobrables))) },
                  { id: 'recuperos', nombre: 'Recuperado', valores: meses.map((m) => aUnidades(m.recuperos)) },
                ]}
                formato={(v) => formatoMonedaCorto(v * 100, moneda)}
                descripcion="La previsión se hace antes de perder la plata: cuando alguien se atrasa, ya se cuenta como gasto."
              />
            )}
          </div>
        </div>
      )}

      {pagos && (
        <div className="tarjeta">
          <div className="cabecera">
            <h2>Comercios y comisión</h2>
            <span className="secundario chico">
              Se dice de vos: <b>{formatoNumero(o.reputacion, 0)}</b>/100 · comercios contentos: <b>{formatoNumero(o.satisfaccion, 0)}</b>/100 · sistema: <b>{formatoNumero(o.confiabilidad, 0)}%</b>
            </span>
          </div>
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead><tr><th>Tipo de comercio</th><th className="n">Tenés</th><th className="n">Cobra por mes (cada uno)</th><th className="n">Te eligen</th></tr></thead>
              <tbody>
                {(D.comercios ?? []).map((s) => {
                  const objetivo = segmentosObjetivo(e, o).some((x) => x.id === s.id);
                  const atr = atractivoComercio(p, e, o, s);
                  return (
                    <tr key={s.id} className={objetivo ? undefined : 'apagada-movil'} style={objetivo ? undefined : { opacity: 0.55 }}>
                      <td className="ancho">{s.nombre}<div className="secundario muychico">{objetivo ? s.descripcion : s.canal === 'grandes' ? 'Solo trabajan con quien tiene licencia propia (y hace falta un director comercial).' : 'Fuera de los clientes que elegiste.'}</div></td>
                      <td className="n" data-etiqueta="Tenés">{formatoNumero(o.comercios[s.id] ?? 0, 0)}</td>
                      <td className="n" data-etiqueta="Cobra por mes">{formatoMoneda(tpvMensualComercio(p, e, s), moneda)}</td>
                      <td className="n" data-etiqueta="Te eligen">{objetivo ? <span className={`estado ${atr >= 1 ? 'bien' : atr < 0.6 ? 'alerta' : ''}`}>{atr >= 1.2 ? 'Mucho' : atr >= 0.85 ? 'Bien' : atr >= 0.6 ? 'Poco' : 'Casi nada'}</span> : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Deslizador
            etiqueta="Comisión que les cobrás"
            valor={o.comision}
            min={0.005}
            max={0.06}
            paso={0.001}
            texto={formatoPorcentaje(o.comision, 1)}
            onCambio={(v) => accion({ tipo: 'comision', valor: Math.round(v * 1000) / 1000 })}
          />
          <p className="secundario chico">
            Los demás cobran {formatoPorcentaje(comisionReferencia(p, e, o.plazoAcreditacion), 2)} acreditando en ese plazo. <Termino id="interchange">Las tarjetas se llevan</Termino> {formatoPorcentaje(D.costoRed?.[e.pais] ?? 0, 1)} de cada venta: lo tuyo es la diferencia. Las cadenas grandes pagan cerca de la mitad.
          </p>
          <div className="campo">
            <label><Termino id="acreditacionPagos">Cuándo les acreditás</Termino></label>
            <Segmentado
              etiqueta="Plazo de acreditación"
              opciones={[{ id: 0, nombre: 'En el día' }, { id: 1, nombre: '1 semana' }, { id: 2, nombre: '2 semanas' }, { id: 4, nombre: '1 mes' }]}
              valor={o.plazoAcreditacion}
              onCambio={(v) => accion({ tipo: 'plazo', valor: v }, false)}
            />
          </div>
          <p className="secundario chico">
            Las tarjetas te pagan {(D.semanasRed?.[e.pais] ?? 0) === 0 ? 'al día siguiente' : `a las ${formatoNumero(D.semanasRed?.[e.pais] ?? 0)} semanas`}. Si acreditás antes, ponés la plata vos; si después, la plata de los comercios queda en tu caja (y se invierte).
            {o.atrasoComercios > 0 ? <b> Les debés {formatoMoneda(o.atrasoComercios, moneda)} que no pudiste acreditar: se van y aparecen las denuncias.</b> : null}
          </p>
          <div className="fila" style={{ flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            <button className="boton chico secundario" disabled={o.antifraude >= 3} onClick={() => accion({ tipo: 'antifraude' }, false)}>
              {o.antifraude >= 3 ? 'Prevención de fraude al máximo' : `Mejorar la prevención de fraude (nivel ${formatoNumero(o.antifraude)} → ${formatoNumero(o.antifraude + 1)})`}
            </button>
            <button className="boton chico secundario" onClick={() => accion({ tipo: 'billetera', activo: !o.billetera }, false)}>{o.billetera ? 'Cerrar la billetera' : 'Lanzar una billetera'}</button>
          </div>
          <p className="secundario chico"><Termino id="contracargo">Fraude y contracargos</Termino>: cada nivel de prevención lo baja cerca de un 22%. {o.billetera ? `En la billetera hay ${formatoMoneda(o.saldoBilletera, moneda)} de usuarios y comercios.` : 'Una billetera hace que comercios y usuarios dejen plata con vos (que se invierte), a cambio de desarrollo y regulación.'}</p>
        </div>
      )}

      {D.productos.length > 0 && (
        <div className="tarjeta">
          <div className="cabecera">
            <h2>A quién le prestás</h2>
            {presta && (
              <span className="secundario chico">
                Revisás hasta {formatoNumero(o.semana.capacidadRevision, 0)} solicitudes por semana · modelo de riesgo nivel {formatoNumero(o.modeloRiesgo, 1)} de 3
              </span>
            )}
          </div>
          {D.productos.map((pr) => {
            const pol = o.politicas[pr.id];
            const ev = evaluarPolitica(p, e, o, pr, pol);
            const mercado = tasaMercado(p, e, pr);
            const conCartera = o.cohortes.some((c) => c.producto === pr.id);
            return (
              <div key={pr.id} className="bloque-producto" style={{ borderTop: '1px solid var(--borde)', paddingTop: 10, marginTop: 10, opacity: pol.activo ? 1 : 0.75 }}>
                <div className="cabecera">
                  <div>
                    <b>{pr.nombre}</b>
                    <div className="secundario muychico">{pr.descripcion} Monto típico: {formatoMoneda(montoPrestamo(p, e, pr), moneda)}.</div>
                  </div>
                  <button className={`boton chico ${pol.activo ? 'secundario' : ''}`} onClick={() => accion({ tipo: 'politica', producto: pr.id, activo: !pol.activo }, false)}>
                    {pol.activo ? 'Dejar de dar' : pr.inicial || conCartera ? 'Empezar a dar' : 'Lanzar'}
                  </button>
                </div>
                {pol.activo && (
                  <>
                    <Deslizador
                      etiqueta={`Puntaje mínimo para aprobar (${pr.nombre.toLowerCase()})`}
                      valor={pol.puntajeMinimo}
                      min={400}
                      max={800}
                      paso={10}
                      texto={formatoNumero(pol.puntajeMinimo)}
                      onCambio={(v) => accion({ tipo: 'politica', producto: pr.id, puntajeMinimo: v })}
                    />
                    <Deslizador
                      etiqueta={`Tasa anual (${pr.nombre.toLowerCase()})`}
                      valor={pol.tasa}
                      min={Math.max(0.02, Math.round(mercado * 0.5 * 100) / 100)}
                      max={Math.round(mercado * 1.8 * 100) / 100}
                      paso={0.005}
                      texto={formatoPorcentaje(pol.tasa, 1)}
                      onCambio={(v) => accion({ tipo: 'politica', producto: pr.id, tasa: v })}
                    />
                    <div className="campo">
                      <label>Plazo</label>
                      <Segmentado
                        etiqueta={`Plazo de ${pr.nombre.toLowerCase()}`}
                        opciones={pr.plazos.map((x) => ({ id: x, nombre: `${x} meses` }))}
                        valor={pol.plazoMeses}
                        onCambio={(v) => accion({ tipo: 'politica', producto: pr.id, plazoMeses: v }, false)}
                      />
                    </div>
                    <p className="secundario chico">
                      Con el <Termino id="puntaje">puntaje</Termino> mínimo en {formatoNumero(pol.puntajeMinimo)} aprobás a <b>{formatoPorcentaje(ev.aprobacion, 0)}</b> de los que piden, y se espera que <b>{formatoPorcentaje(ev.riesgo, 1)}</b> no pague en un año (con la economía normal).
                      {' '}El mercado cobra {formatoPorcentaje(mercado, 1)}.{o.topeTasa != null ? ` Hay un tope legal de ${formatoPorcentaje(o.topeTasa, 0)}.` : ''}
                      {' '}La tasa tiene que pagar la mora, lo que te cuesta la plata y los gastos.
                    </p>
                  </>
                )}
              </div>
            );
          })}
          {presta && (
            <>
              <div className="campo" style={{ marginTop: 12 }}>
                <label><Termino id="cobranza">Cobranza</Termino></label>
                <Segmentado<Cobranza>
                  etiqueta="Cobranza"
                  opciones={[{ id: 'amable', nombre: 'Amable' }, { id: 'firme', nombre: 'Firme' }, { id: 'agresiva', nombre: 'Agresiva' }]}
                  valor={o.cobranza}
                  onCambio={(v) => accion({ tipo: 'cobranza', valor: v }, false)}
                />
              </div>
              <p className="secundario chico">Más dura, más gente se pone al día; pero se habla mal de vos y puede haber denuncias. Sin gestores de cobranza que llamen, se recupera mucho menos.</p>
              <div className="secundario chico">El modelo de riesgo mejora con analistas trabajando y con historia de préstamos (cada mes que pasa se sabe quién pagó):</div>
              <Progreso valor={o.modeloRiesgo / 3} />
            </>
          )}
        </div>
      )}

      {tandas.length > 0 && (
        <div className="tarjeta">
          <div className="cabecera">
            <h2>Cómo viene cada tanda</h2>
            <span className="secundario chico"><Termino id="mora">Mora</Termino> a 90 días de toda la cartera: <b>{formatoPorcentaje(mf, 1)}</b></span>
          </div>
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead><tr><th>Mes</th><th className="n">Prestado</th><th className="n">Falta cobrar</th><th className="n">Atrasado</th><th className="n">Peor mora</th><th className="n">Dado por perdido</th></tr></thead>
              <tbody>
                {tandas.map((c) => {
                  const atr = c.mora30 + c.mora60 + c.mora90;
                  const pr = D.productos.find((x) => x.id === c.producto);
                  return (
                    <tr key={c.id}>
                      <td className="ancho">{NOMBRE_MES[c.mes]} {c.anio}<div className="secundario muychico">{pr?.nombre ?? c.producto} · {c.prestamos < 1.5 ? 'un préstamo' : `${formatoNumero(c.prestamos, 0)} préstamos`} al {formatoPorcentaje(c.tasa, 0)}</div></td>
                      <td className="n" data-etiqueta="Prestado">{formatoMonedaCorto(c.otorgado, moneda)}</td>
                      <td className="n" data-etiqueta="Falta cobrar">{formatoMonedaCorto(saldoCohorte(c), moneda)}</td>
                      <td className="n" data-etiqueta="Atrasado">{saldoCohorte(c) > 0 ? formatoPorcentaje(atr / saldoCohorte(c), 1) : '—'}</td>
                      <td className="n" data-etiqueta="Peor mora">{formatoPorcentaje(c.pico90, 1)}</td>
                      <td className="n" data-etiqueta="Dado por perdido">{c.otorgado > 0 ? formatoPorcentaje(c.castigado / c.otorgado, 1) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="secundario chico">
            Cada mes de préstamos es una tanda: así se ve si las que diste con otra política pagan mejor o peor. "Peor mora" es lo máximo que estuvo atrasado más de 60 días;
            {' '}lo que pasa los 90 días se <Termino id="castigo">castiga</Termino> y queda la <Termino id="prevision">previsión</Termino>.
          </p>
          {cart > 0 && (
            <div className="fila" style={{ flexWrap: 'wrap', gap: 8 }}>
              <button className="boton chico secundario" onClick={() => accion({ tipo: 'venderCartera', fraccion: 0.25 }, false)}>Vender un cuarto de los préstamos al día</button>
              <span className="secundario muychico">Otro banco los compra con descuento: entra caja ya, pero perdés esos intereses.</span>
            </div>
          )}
        </div>
      )}

      {(banco || (D.fondeos.length > 0 && presta)) && (
        <div className="tarjeta">
          <div className="cabecera">
            <h2>De dónde sale la plata</h2>
            <span className="secundario chico">Libre para prestar: <b>{formatoMoneda(cajaPrestable(p, e, o), moneda)}</b></span>
          </div>
          <p className="secundario chico">
            Se presta, de a poco (cerca de un tercio por semana), la caja que sobra después de guardar {formatoMoneda(colchonCaja(p, e, o), moneda)} (dos meses de gastos)
            {liquidezInmovilizada(p, e, o) > 0 ? ` y ${formatoMoneda(liquidezInmovilizada(p, e, o), moneda)} que no se pueden tocar (${banco ? 'encaje sobre los depósitos' : 'plata de los comercios'})` : ''}.
            {' '}Cuando no alcanza, se usa el <Termino id="fondeo">fondeo</Termino> más barato que tengas.
          </p>
          {D.fondeos.length > 0 && presta && (
            <div className="tabla-cont">
              <table className="tabla tabla-fichas">
                <thead><tr><th>Fuente</th><th className="n">Límite</th><th className="n">Usado</th><th className="n">Tasa</th><th>Estado</th></tr></thead>
                <tbody>
                  {o.fondeos.map((f) => {
                    const d = D.fondeos.find((x) => x.id === f.id)!;
                    const req = f.estado === 'no' ? requisitosFondeo(p, e, o, f.id) : null;
                    return (
                      <tr key={f.id}>
                        <td className="ancho">{nombreFondeo(e, f)}<div className="secundario muychico">{d.descripcion}</div></td>
                        <td className="n" data-etiqueta="Límite">{f.estado === 'si' ? formatoMonedaCorto(f.limite, moneda) : `${formatoNumero(d.multiploPatrimonio, 1)} × patrimonio`}</td>
                        <td className="n" data-etiqueta="Usado">{f.estado === 'si' ? formatoMonedaCorto(f.usado, moneda) : '—'}</td>
                        <td className="n" data-etiqueta="Tasa">{f.estado === 'si' ? formatoPorcentaje(f.tasa, 1) : `ref. + ${formatoPorcentaje(d.spread[e.pais], 1)}`}</td>
                        <td className="chico pie-movil" data-etiqueta="Estado">
                          {f.cortado > 0 ? (
                            <span className="estado alerta">Cortado: devolver en {formatoNumero(f.cortado)} sem.</span>
                          ) : f.estado === 'si' ? (
                            <><span className="estado bien">Activo</span> <button className="boton chico secundario" onClick={() => accion({ tipo: 'fondeo', id: f.id, activo: false }, false)}>Cancelar</button></>
                          ) : f.estado === 'tramite' ? (
                            <span>Armándose: faltan {formatoNumero(f.semanasRestantes)} sem.</span>
                          ) : req ? (
                            <span className="secundario muychico">{req}</span>
                          ) : (
                            <button className="boton chico" onClick={() => accion({ tipo: 'fondeo', id: f.id, activo: true }, false)}>Pedir</button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {banco && (
            <>
              <Deslizador
                etiqueta="Tasa que les pagás a los ahorristas"
                valor={o.tasaDepositos}
                min={0}
                max={Math.max(0.05, Math.round(tasaDepositosMercado(p, e) * 2 * 100) / 100)}
                paso={0.0025}
                texto={formatoPorcentaje(o.tasaDepositos, 2)}
                onCambio={(v) => accion({ tipo: 'tasaDepositos', valor: v })}
              />
              <p className="secundario chico">
                Los demás bancos pagan {formatoPorcentaje(tasaDepositosMercado(p, e), 2)}. Más tasa trae más depósitos (y más plata para prestar) pero cuesta más; solo cobra interés la parte a plazo, cerca del 60%.
                {' '}Tenés {formatoMoneda(o.depositos, moneda)} de {formatoNumero(o.clientes, 0)} clientes; el <Termino id="encaje">encaje</Termino> es {formatoPorcentaje(D.encaje?.[e.pais] ?? 0, 0)}.
              </p>
              <p className="secundario chico">
                <Termino id="capitalRegulatorio">Capital</Termino> sobre la cartera: <b>{cart > 0 ? formatoPorcentaje(ratioCapital(e, o), 1) : '—'}</b> (se exige {formatoPorcentaje(capitalExigido(e, o), 1)}).
                {o.semanasSinCapital > 0 ? <b> Estás debajo: no podés prestar más hasta poner capital.</b> : null}
              </p>
            </>
          )}
        </div>
      )}

      {banco && D.sucursal && (
        <div className="tarjeta">
          <div className="cabecera">
            <h2>Sucursales</h2>
            <span className="secundario chico">La gente confía más en un banco que ve: cada sucursal trae unos {formatoNumero(D.sucursal.clientesMes)} clientes por mes.</span>
          </div>
          {o.sucursales.length === 0 ? (
            <p className="secundario chico">No tenés sucursales: todo es por la app.</p>
          ) : (
            <ul className="lista-simple">
              {o.sucursales.map((s) => (
                <li key={s.id}>{s.nombre}: {s.estado === 'abierta' ? <span className="estado bien">Abierta</span> : `en obra (${formatoNumero(s.semanasRestantes)} sem.)`} · alquiler {formatoMoneda(alquilerSucursal(p, e, s.ciudadId), moneda)} por mes</li>
              ))}
            </ul>
          )}
          <div className="fila" style={{ flexWrap: 'wrap', gap: 8 }}>
            <select value={ciudadNueva} onChange={(ev) => setCiudadNueva(ev.target.value)} aria-label="Ciudad de la sucursal nueva" style={{ width: "auto", minWidth: 180 }}>
              {datosPais(e.pais).ciudades.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
            <button className="boton chico" onClick={() => accion({ tipo: 'sucursal', ciudadId: ciudadNueva }, false)}>Abrir sucursal ({formatoMoneda(costoSucursal(p, e), moneda)})</button>
          </div>
        </div>
      )}

      <div className="tarjeta">
        <div className="cabecera">
          <h2><Termino id="licenciaFintech">Licencia</Termino></h2>
          <span className="secundario chico">Hoy: <b>{lic.nombre}</b></span>
        </div>
        <p className="secundario chico">{lic.descripcion}</p>
        {o.licencia.tramite ? (
          <p className="chico">Trámite en curso: faltan {formatoNumero(o.licencia.semanasRestantes)} semanas.</p>
        ) : (
          D.licencias.filter((l) => l.id !== 'socio' && l.id !== o.licencia.actual).map((l) => (
            <div key={l.id} className="fila" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <button className="boton chico" onClick={() => accion({ tipo: 'licencia', id: l.id }, false)}>Tramitar {l.nombre.toLowerCase()}</button>
              <span className="secundario muychico">
                Unas {formatoNumero(l.semanas[e.pais])} semanas y {formatoMoneda(desdeUSD(p, e.pais, l.costoUSD[e.pais], 'servicios'), moneda)} de trámite; piden un patrimonio de al menos {formatoMoneda(deUSD(p, e.pais, l.capitalMinimoUSD), moneda)} (tenés {formatoMoneda(totalPatrimonio(e.libro), moneda)}).
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
