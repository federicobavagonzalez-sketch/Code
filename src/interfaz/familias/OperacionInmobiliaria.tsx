// Desarrolladora y constructora (sección "Proyectos y obras" / "Licitaciones y obras").
// Desarrolladora: terrenos que aparecen (comprar o canje), proyectos (permisos, obra, terminado) con su precio, lo que
// se vende en pozo, el ritmo de obra, el fideicomiso y el préstamo de obra. Constructora: licitaciones (ofertar con un
// margen sobre lo que estimás que cuesta), obras en curso con sus certificados, la caución y la obra pública.

import { useState } from 'react';
import { monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  RITMOS, capacidadCaucion, capacidadCuadrillas, caucionUsada, costoObraM2, datosInmo, datosProducto, datosTipoObra, deudaProyecto, disponibles, esDesarrolladora,
  margenProyecto, maxOfertas, obraRestante, precioActual, precioM2Mercado, precioTerreno, precioUnidad, puedeOfertar, semanasRestantes,
  unidadesTerreno, vendibles,
} from '../../motor/familias/inmobiliaria';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoInmobiliaria, LicitacionInmo, ProyectoInmo } from '../../motor/tipos';
import { Deslizador, Interruptor, Metricas, Progreso, Segmentado, Termino } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { aUnidades, ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const ESTADO: Record<ProyectoInmo['estado'], string> = {
  permisos: 'Permisos y planos',
  obra: 'En obra',
  terminado: 'Terminado',
  cerrado: 'Cerrado',
};

const CLIENTE: Record<string, string> = { privado: 'cliente particular', empresa: 'empresa', gobierno: 'obra pública' };

export function OperacionInmobiliaria({ e }: { e: Empresa }) {
  return esDesarrolladora(e) ? <Desarrolladora e={e} /> : <Constructora e={e} />;
}

// ---------------- Desarrolladora ----------------

function Desarrolladora({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoInmobiliaria;
  const D = datosInmo(e);
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = false) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const visibles = o.proyectos.filter((x) => x.estado !== 'cerrado' || x.alquiladas > 0);
  const [elegido, setElegido] = useState<string>(visibles[0]?.id ?? '');
  const proyecto = visibles.find((x) => x.id === elegido) ?? visibles[0];

  const n = Math.min(36, o.meses.length, e.historial.length);
  const { etiquetas } = ultimosMeses(e, n);
  const meses = o.meses.slice(-n);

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
              titulo="Lo cobrado y lo reconocido, por mes"
              etiquetas={etiquetas}
              series={[
                { id: 'cobrado', nombre: 'Cobrado a compradores', valores: meses.map((m) => aUnidades(m.cobrado)) },
                { id: 'ventas', nombre: 'Ventas reconocidas', valores: meses.map((m) => aUnidades(m.ventas)) },
                { id: 'alq', nombre: 'Alquileres', valores: meses.map((m) => aUnidades(m.alquileres)) },
              ]}
              formato={(v) => formatoMonedaCorto(v * 100, moneda)}
              descripcion="Lo vendido en pozo se cobra durante la obra, pero recién es venta cuando entregás. Por eso hay meses con mucha caja y ninguna venta, y al revés."
            />
          </div>
          <div className="tarjeta">
            <GraficoLineas
              titulo="Unidades vendidas y m² construidos, por mes"
              etiquetas={etiquetas}
              enteros
              formato={(v) => formatoNumero(v, 0)}
              series={[
                { id: 'u', nombre: 'Unidades vendidas', valores: meses.map((m) => m.unidades) },
                { id: 'm2', nombre: 'm² construidos (÷10)', valores: meses.map((m) => Math.round(m.m2Obra / 10)) },
              ]}
              descripcion="Las ventas dependen del precio, de la economía, de las tasas y de si vendés con inmobiliarias."
            />
          </div>
        </div>
      )}

      <div className="tarjeta">
        <h2>Terrenos en venta</h2>
        <p className="secundario chico">
          Cada mes aparecen terrenos y otros se venden. Lo que vale un terreno depende de lo que se puede construir encima: es parte del precio de venta de esos m² (la <Termino id="incidencia">incidencia</Termino>).
          Al comprarlo pagás también la escritura ({formatoPorcentaje(D.gastosCompraTerreno, 0)}) y la primera parte de los planos.
        </p>
        {o.terrenos.length === 0 ? (
          <p className="secundario">No hay terrenos publicados ahora. Mirá de nuevo el mes que viene.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead>
                <tr><th>Barrio</th><th>Para</th><th>m² construibles</th><th>Precio</th><th>Publicado</th><th></th></tr>
              </thead>
              <tbody>
                {o.terrenos.map((t) => {
                  const d = datosProducto(e, t.productoId);
                  const precio = precioTerreno(p, e, t);
                  const hon = Math.round(t.m2 * costoObraM2(p, e, t.productoId) * D.honorarios * 0.5);
                  const gastos = Math.round(precio * D.gastosCompraTerreno);
                  const u = unidadesTerreno(e, t);
                  return (
                    <tr key={t.id}>
                      <td data-etiqueta="Barrio"><b>{t.barrio}</b></td>
                      <td data-etiqueta="Para">{formatoNumero(u)} {d.corto}</td>
                      <td data-etiqueta="m² construibles">{formatoNumero(t.m2)}</td>
                      <td data-etiqueta="Precio">{formatoMoneda(precio, moneda)}{e.pais === 'AR' ? <span className="secundario chico"> (US$ {formatoNumero(Math.round(t.precioUSD * p.mundo.paises.US.indicePrecios))})</span> : null}</td>
                      <td data-etiqueta="Publicado">{formatoNumero(t.semanasRestantes)} sem. más</td>
                      <td>
                        <div className="fila" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <button className="boton chico" onClick={() => accion({ tipo: 'comprarTerreno', terrenoId: t.id })} style={{ whiteSpace: 'nowrap' }} title={`Terreno, escritura y planos: ${formatoMoneda(precio + gastos + hon, moneda)}`}>
                            Comprar ({formatoMonedaCorto(precio + gastos + hon, moneda)})
                          </button>
                          {t.aceptaCanje && (
                            <button className="boton chico secundario" onClick={() => accion({ tipo: 'comprarTerreno', terrenoId: t.id, canje: true })} style={{ whiteSpace: 'nowrap' }} title={`Le das ${formatoPorcentaje(D.canje, 0)} de las unidades al dueño cuando termines`}>
                              Por canje ({formatoMonedaCorto(Math.round(gastos / 2) + hon, moneda)})
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="secundario chico">
          <Termino id="canje">Canje</Termino>: algunos dueños aceptan que les pagues con {formatoPorcentaje(D.canje, 0)} de las unidades del edificio terminado. No ponés la plata del terreno, pero vendés menos departamentos.
        </p>
      </div>

      {visibles.length > 0 && proyecto && (
        <>
          {visibles.length > 1 && (
            <div className="campo">
              <label>Proyecto</label>
              <Segmentado
                etiqueta="Proyecto"
                opciones={visibles.map((x) => ({ id: x.id, nombre: x.nombre }))}
                valor={proyecto.id}
                onCambio={setElegido}
              />
            </div>
          )}
          <DetalleProyecto key={proyecto.id} e={e} pr={proyecto} />
        </>
      )}
      {visibles.length === 0 && (
        <div className="tarjeta">
          <h2>Sin proyectos</h2>
          <p className="secundario">Comprá un terreno para empezar: primero van los permisos y los planos (meses), después la obra (uno o dos años). Podés vender en pozo desde el primer día.</p>
        </div>
      )}

      <div className="tarjeta">
        <h2>Cómo vendés</h2>
        <Interruptor valor={o.inmobiliarias} onCambio={(v) => accion({ tipo: 'inmobiliarias', valor: v })}>Vender también con inmobiliarias</Interruptor>
        <p className="secundario chico">
          Llegan muchos más interesados (unas {formatoNumero(1 + D.inmobiliarias.alcance, 1)} veces), pero se quedan con {formatoPorcentaje(D.inmobiliarias.comision, 1)} de cada venta que traen.
          Tus vendedores (en Equipo) y los portales venden sin comisión.
        </p>
      </div>
    </div>
  );
}

function DetalleProyecto({ e, pr }: { e: Empresa; pr: ProyectoInmo }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoInmobiliaria;
  const D = datosInmo(e);
  const moneda = monedaDe(e.pais);
  const accion = (a: Record<string, unknown>, silencioso = false) => hacer({ tipo: 'familia', empresaId: e.id, accion: { ...a, proyectoId: pr.id } }, silencioso);
  const d = datosProducto(e, pr.productoId);
  const abierto = pr.estado === 'permisos' || pr.estado === 'obra';
  const mg = margenProyecto(p, e, pr);
  const deuda = deudaProyecto(e, pr);
  const precioHoy = precioUnidad(p, e, pr);
  const precioM = precioM2Mercado(p, e, pr.productoId);
  const maxFide = o.entregados > 0 ? D.fideicomiso.maximo : D.fideicomiso.maximoPrimero;
  const [fide, setFide] = useState(Math.min(0.3, maxFide));
  const [prest, setPrest] = useState(D.prestamoObra.maximo * 0.6);
  const baseObra = Math.max(pr.presupuesto, pr.m2 * costoObraM2(p, e, pr.productoId));
  const puedePrestamo = o.entregados >= D.prestamoObra.antecedentes;
  const meses = semanasRestantes(pr) / (52 / 12);

  return (
    <div className="tarjeta">
      <div className="cabecera">
        <h2>{pr.nombre}</h2>
        <span className="secundario chico">{ESTADO[pr.estado]}</span>
      </div>
      <p className="secundario chico">
        {formatoNumero(pr.unidades)} {d.corto} ({formatoNumero(pr.m2)} m²) en {pr.barrio}.
        {pr.canje ? <> El terreno fue por canje: {formatoNumero(pr.unidadesCanje)} son del dueño.</> : null}
        {pr.alquiladas > 0 ? <> Alquilás {formatoNumero(pr.alquiladas)}.</> : null}
      </p>

      {pr.estado === 'permisos' && (
        <p className="secundario chico">
          Permisos y planos: faltan unas <b>{formatoNumero(pr.semanasPermisos)}</b> semanas. Después arranca la obra (unas {formatoNumero(Math.round(pr.semanasObra * RITMOS[pr.ritmo].duracion))} semanas a este ritmo).
        </p>
      )}
      {pr.estado === 'obra' && (
        <div style={{ marginBottom: 8 }}>
          <p className="secundario chico">
            Obra: <b>{formatoPorcentaje(pr.avance, 0)}</b>. Faltan unos <b>{formatoNumero(Math.max(1, Math.round(meses)))}</b> meses y unos <b>{formatoMoneda(obraRestante(p, e, pr), moneda)}</b> de obra (a precios de hoy).
            {pr.avisoFrenada ? <b> La obra está frenada: no alcanza la caja.</b> : null}
          </p>
          <Progreso valor={pr.avance} color={pr.avisoFrenada ? 'var(--peligro)' : undefined} />
        </div>
      )}

      <div className="grilla dos" style={{ gap: 12 }}>
        <div>
          <p className="secundario chico">
            Vendidas <b>{formatoNumero(pr.vendidas)}</b> de {formatoNumero(vendibles(pr))} ({formatoNumero(pr.vendidasPozo)} en pozo). Quedan <b>{formatoNumero(disponibles(pr))}</b>.
          </p>
          <p className="secundario chico">
            Lo cobrado: <b>{formatoMoneda(pr.cobrado, moneda)}</b>.
            {abierto && pr.valorVendido > 0 ? <> Los compradores todavía deben {formatoMoneda(pr.cuotasPendientes, moneda)} en cuotas y {formatoMoneda(pr.saldoEntrega, moneda)} al entregar.</> : null}
          </p>
          <p className="secundario chico">
            <Termino id="margenProyecto">Margen esperado</Termino>: <b>{mg.ingresos > 0 ? formatoPorcentaje(mg.margen, 0) : '—'}</b>
            {mg.ingresos > 0 ? <> ({formatoMoneda(mg.ingresos - mg.costos, moneda)} si se vende todo a los precios de hoy).</> : null}
            {deuda > 0 ? <> Debe {formatoMoneda(deuda, moneda)} a inversores y al banco: se paga con lo que se cobre.</> : null}
          </p>
        </div>
        <div>
          {pr.estado !== 'cerrado' && (
            <>
              <Deslizador
                etiqueta="Precio respecto del mercado"
                valor={pr.precioRelativo}
                min={0.6}
                max={1.6}
                paso={0.01}
                texto={`${formatoMoneda(precioHoy, moneda)} por unidad (${pr.precioRelativo >= 1 ? '+' : '−'}${formatoPorcentaje(Math.abs(pr.precioRelativo - 1), 0)})`}
                onCambio={(v) => accion({ tipo: 'precio', valor: v }, true)}
              />
              <p className="secundario chico">
                El m² terminado en la zona vale {formatoMoneda(precioM, moneda)}{e.pais === 'AR' ? ' (se vende en dólares)' : ''}.
                {abierto ? <> En <Termino id="pozo">pozo</Termino> se vende hasta {formatoPorcentaje(D.preventa.descuentoPozo, 0)} más barato: el descuento se achica a medida que avanza la obra.</> : null}
              </p>
            </>
          )}
        </div>
      </div>

      {abierto && (
        <>
          <Deslizador
            etiqueta="Cuánto vender en pozo"
            valor={pr.cupoPreventa}
            min={0}
            max={1}
            paso={0.05}
            texto={`hasta ${formatoPorcentaje(pr.cupoPreventa, 0)} de las unidades`}
            onCambio={(v) => accion({ tipo: 'cupoPreventa', valor: v }, true)}
          />
          <p className="secundario chico">
            Cada comprador en pozo paga {formatoPorcentaje(D.preventa.anticipo, 0)} al firmar, {formatoPorcentaje(D.preventa.cuotas, 0)} en cuotas durante la obra y el resto al recibir la llave.
            Vender en pozo financia la obra, pero más barato; guardar unidades para el final da más ganancia y más riesgo.
          </p>
          <div className="grilla dos" style={{ gap: 12 }}>
            <div className="campo">
              <label>Ritmo de obra</label>
              <Segmentado
                etiqueta="Ritmo de obra"
                opciones={RITMOS.map((r, i) => ({ id: i, nombre: r.nombre }))}
                valor={pr.ritmo}
                onCambio={(v) => accion({ tipo: 'ritmo', valor: v })}
              />
              <p className="secundario chico">{RITMOS[pr.ritmo].descripcion}</p>
            </div>
            <div className="campo">
              <label>Cuotas de los que compren desde ahora</label>
              <Segmentado
                etiqueta="Cuotas"
                opciones={[{ id: 'indice', nombre: 'Ajustadas' }, { id: 'fijo', nombre: 'Fijas' }]}
                valor={pr.ajuste}
                onCambio={(v) => accion({ tipo: 'ajuste', valor: v })}
              />
              <p className="secundario chico">
                {e.pais === 'AR' ? 'Ajustadas por el índice de la construcción (lo normal acá). Fijas venden más, pero si la inflación sube, te comen el margen.' : 'Con la inflación baja, lo normal es precio fijo. Ajustadas te cubren, pero venden menos.'}
              </p>
            </div>
          </div>

          <h3>Cómo se financia</h3>
          <div className="grilla dos" style={{ gap: 12 }}>
            <div>
              {pr.fideicomiso > 0 ? (
                <p className="secundario chico">
                  <Termino id="fideicomisoInmo">Fideicomiso</Termino>: los inversores pusieron {formatoMoneda(pr.fideicomiso, moneda)}; se les deben {formatoMoneda(pr.fideicomisoDeuda, moneda)} (con lo que corre).
                </p>
              ) : (
                <>
                  <Deslizador
                    etiqueta="Fideicomiso con inversores"
                    valor={fide}
                    min={0.05}
                    max={maxFide}
                    paso={0.05}
                    texto={`${formatoPorcentaje(fide, 0)} de la obra: ${formatoMoneda(Math.round(fide * baseObra), moneda)}`}
                    onCambio={setFide}
                  />
                  <button className="boton chico" onClick={() => accion({ tipo: 'fideicomiso', fraccion: fide })}>Armar el fideicomiso</button>
                  <p className="secundario chico">
                    <Termino id="fideicomisoInmo">Fideicomiso</Termino>: inversores ponen plata para la obra y se les devuelve con lo que se cobre al entregar, más la inflación y {formatoPorcentaje(D.fideicomiso.tasaReal, 0)} por año.
                    {o.entregados === 0 ? ` Como es tu primer edificio, ponen hasta ${formatoPorcentaje(D.fideicomiso.maximoPrimero, 0)}.` : ''}
                  </p>
                </>
              )}
            </div>
            <div>
              {pr.prestamoId ? (
                <p className="secundario chico">Préstamo de obra: lo debés en Financiamiento. Se devuelve con las ventas, antes que tus ganancias.</p>
              ) : puedePrestamo ? (
                <>
                  <Deslizador
                    etiqueta="Préstamo de obra del banco"
                    valor={prest}
                    min={0.1}
                    max={D.prestamoObra.maximo}
                    paso={0.05}
                    texto={`${formatoPorcentaje(prest, 0)} de la obra: ${formatoMoneda(Math.round(prest * baseObra), moneda)}`}
                    onCambio={setPrest}
                  />
                  <button className="boton chico" onClick={() => accion({ tipo: 'prestamoObra', fraccion: prest })}>Pedir el préstamo</button>
                  <p className="secundario chico">Más barato que el fideicomiso, pero los intereses se pagan todos los meses aunque no vendas, con el edificio como garantía.</p>
                </>
              ) : (
                <p className="secundario chico">
                  Préstamo de obra: el banco presta a desarrolladoras que ya entregaron {D.prestamoObra.antecedentes === 1 ? 'un edificio' : `${D.prestamoObra.antecedentes} edificios`}. Llevás {formatoNumero(o.entregados)}.
                </p>
              )}
            </div>
          </div>
        </>
      )}

      {(pr.estado === 'terminado' || pr.estado === 'cerrado') && (
        <>
          <Interruptor valor={pr.alquiladas > 0} onCambio={(v) => accion({ tipo: 'alquilar', valor: v })}>Quedarme con lo que no se vendió y alquilarlo</Interruptor>
          <p className="secundario chico">
            Rinde cerca de {formatoPorcentaje(D.alquiler.rendimiento[e.pais], 1)} por año de lo que vale, menos expensas e impuestos. La plata queda en el edificio en vez de volver a la caja para el próximo proyecto.
            {pr.ganancia !== 0 ? <> Este proyecto ganó {formatoMoneda(pr.ganancia, moneda)} hasta ahora.</> : null}
          </p>
        </>
      )}
    </div>
  );
}

// ---------------- Constructora ----------------

function Constructora({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoInmobiliaria;
  const D = datosInmo(e);
  const C = D.constructora!;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = false) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const n = Math.min(36, o.meses.length, e.historial.length);
  const { etiquetas } = ultimosMeses(e, n);
  const meses = o.meses.slice(-n);
  const activas = o.obras.filter((x) => !x.terminada);
  const abiertas = o.licitaciones.filter((x) => x.oferta != null).length;
  const cap = capacidadCaucion(p, e);
  const usada = caucionUsada(p, e);
  const tope = maxOfertas(p, e);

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
              titulo="Certificado y cobrado, por mes"
              etiquetas={etiquetas}
              series={[
                { id: 'cert', nombre: 'Certificados', valores: meses.map((m) => aUnidades(m.certificados)) },
                { id: 'cob', nombre: 'Cobrado', valores: meses.map((m) => aUnidades(m.cobrado)) },
                { id: 'costo', nombre: 'Gastado en obra', valores: meses.map((m) => aUnidades(m.costo)) },
              ]}
              formato={(v) => formatoMonedaCorto(v * 100, moneda)}
              descripcion="Certificás lo que avanzaste y cobrás semanas (o meses) después. Entre medio, pagás los jornales y los materiales: por eso la caja sufre aunque ganes."
            />
          </div>
          <div className="tarjeta">
            <GraficoLineas
              titulo="Licitaciones por mes"
              etiquetas={etiquetas}
              enteros
              formato={(v) => formatoNumero(v, 0)}
              series={[
                { id: 'of', nombre: 'Ofertas', valores: meses.map((m) => m.ofertas) },
                { id: 'gan', nombre: 'Ganadas', valores: meses.map((m) => m.ganadas) },
              ]}
              descripcion="Gana la oferta más baja (los clientes privados también miran tu fama)."
            />
          </div>
        </div>
      )}

      <div className="tarjeta">
        <div className="cabecera">
          <h2><Termino id="licitacion">Licitaciones</Termino> abiertas</h2>
          <span className="secundario chico">Ofertas: {formatoNumero(abiertas)} de {formatoNumero(tope)}</span>
        </div>
        <p className="secundario chico">
          Tus presupuestistas estiman cuánto cuesta cada obra (se equivocan: el costo real se sabe haciéndola). Vos elegís el margen. Si ganás, firmás: no hay vuelta atrás.
          Para presentarte hace falta <Termino id="caucion">caución</Termino>: usás {formatoMoneda(usada, moneda)} de {formatoMoneda(cap, moneda)}.
        </p>
        {o.licitaciones.length === 0 ? (
          <p className="secundario">No hay licitaciones abiertas ahora. Salen nuevas todas las semanas.</p>
        ) : (
          <div className="pila" style={{ gap: 10 }}>
            {[...o.licitaciones].sort((a, b) => a.semanasCierre - b.semanasCierre).map((l) => (
              <Licitacion key={l.id} e={e} l={l} />
            ))}
          </div>
        )}
        <Interruptor valor={o.obraPublica} onCambio={(v) => accion({ tipo: 'obraPublica', valor: v })}>Presentarme también a obra pública</Interruptor>
        <p className="secundario chico">
          Escuelas, hospitales y edificios del Estado: contratos grandes y con ajuste por inflación, con anticipo de {formatoPorcentaje(C.anticipo.gobierno, 0)}, pero el Estado paga cada certificado a {formatoNumero(C.plazoSemanas.gobierno[e.pais])} semanas.
        </p>
      </div>

      <div className="tarjeta">
        <h2>Obras en curso</h2>
        {activas.length > 0 && capacidadCuadrillas(p, e) <= 0 && (
          <p className="nota peligro">No tenés capataces: sin cuadrillas las obras no avanzan y se atrasan (con multa). Contratalos en Equipo.</p>
        )}
        {activas.length === 0 ? (
          <p className="secundario">No tenés obras. Presentate a licitaciones: las chicas (refacciones, casas) piden menos antecedentes.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead>
                <tr><th>Obra</th><th>Avance</th><th>Plazo</th><th>Contrato</th><th>Facturado</th><th>Gastado</th></tr>
              </thead>
              <tbody>
                {activas.map((ob) => {
                  const esperado = Math.min(1, (p.semana - ob.semanaInicio) / Math.max(1, ob.semanasPlazo));
                  const atraso = esperado - ob.avance > 0.1;
                  return (
                    <tr key={ob.id}>
                      <td data-etiqueta="Obra"><b>{ob.nombre}</b><div className="secundario chico">{formatoNumero(ob.m2)} m² · {CLIENTE[ob.cliente] ?? ob.cliente}</div></td>
                      <td data-etiqueta="Avance" style={{ minWidth: 110 }}>
                        {formatoPorcentaje(ob.avance, 0)}
                        <Progreso valor={ob.avance} color={atraso ? 'var(--peligro)' : undefined} />
                      </td>
                      <td data-etiqueta="Plazo">
                        semana {formatoNumero(Math.max(0, p.semana - ob.semanaInicio))} de {formatoNumero(ob.semanasPlazo)}
                        {atraso ? <div className="estado alerta">Atrasada</div> : null}
                      </td>
                      <td data-etiqueta="Contrato">{formatoMoneda(precioActual(p, e, ob) + ob.adicionales, moneda)}{ob.ajuste === 'indice' ? <div className="secundario chico">con ajuste</div> : <div className="secundario chico">precio fijo</div>}</td>
                      <td data-etiqueta="Facturado">{formatoMoneda(ob.facturado, moneda)}{ob.retenido > 0 ? <div className="secundario chico">retenido {formatoMonedaCorto(ob.retenido, moneda)}</div> : null}</td>
                      <td data-etiqueta="Gastado">{formatoMoneda(ob.gastado, moneda)}{ob.multas > 0 ? <div className="secundario chico">multas {formatoMonedaCorto(ob.multas, moneda)}</div> : null}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="secundario chico">
          Cada mes <Termino id="certificado">certificás</Termino> lo que avanzaste: el cliente te retiene {formatoPorcentaje(C.retencion, 0)} hasta el final (la <Termino id="retencion">retención</Termino>) y descuenta la parte del <Termino id="anticipoObra">anticipo</Termino>.
          Los particulares pagan a {formatoNumero(C.plazoSemanas.privado[e.pais])} semanas, las empresas a {formatoNumero(C.plazoSemanas.empresa[e.pais])}. Terminar tarde tiene multa: {formatoPorcentaje(C.multaSemanal, 2)} del contrato por semana.
          Las cuadrillas son tus capataces (en Equipo); los jefes de obra cuidan que no se vaya el costo.
        </p>
      </div>
    </div>
  );
}

function Licitacion({ e, l }: { e: Empresa; l: LicitacionInmo }) {
  const { partida: p, hacer } = useJuego();
  const moneda = monedaDe(e.pais);
  const t = datosTipoObra(e, l.tipoObraId);
  const [margen, setMargen] = useState(l.oferta != null ? l.oferta / Math.max(1, l.costoEstimado) - 1 : Math.round((t.margenRivales - 0.06) * 20) / 20);
  const no = puedeOfertar(p, e, l);
  const accion = (a: Record<string, unknown>) => hacer({ tipo: 'familia', empresaId: e.id, accion: { ...a, licitacionId: l.id } });
  const oferta = Math.round(l.costoEstimado * (1 + margen));
  return (
    <div style={{ borderTop: '1px solid var(--borde)', paddingTop: 10 }}>
      <div className="cabecera" style={{ flexWrap: 'wrap', gap: 6 }}>
        <b>{t.nombre}: {l.cliente}</b>
        <span className="secundario chico">cierra en {formatoNumero(l.semanasCierre)} semana{l.semanasCierre === 1 ? '' : 's'}</span>
      </div>
      <p className="secundario chico">
        {formatoNumero(l.m2)} m² en {formatoNumero(l.semanasPlazo)} semanas · {l.ajuste === 'indice' ? 'con ajuste por inflación' : 'a precio fijo'} · se presentan unas {formatoNumero(l.rivales)} constructoras.
        Tus presupuestistas estiman un costo de <b>{formatoMoneda(l.costoEstimado, moneda)}</b>; el cliente espera pagar unos {formatoMoneda(l.presupuestoOficial, moneda)}.
      </p>
      {no ? (
        <p className="secundario chico"><b>{no}</b></p>
      ) : (
        <div className="grilla dos" style={{ gap: 12, alignItems: 'end' }}>
          <Deslizador
            etiqueta="Margen sobre tu costo estimado"
            valor={margen}
            min={-0.15}
            max={0.5}
            paso={0.01}
            texto={`${margen >= 0 ? '+' : '−'}${formatoPorcentaje(Math.abs(margen), 0)}: ofertás ${formatoMoneda(oferta, moneda)}`}
            onCambio={setMargen}
          />
          <div className="fila" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="boton chico" onClick={() => accion({ tipo: 'ofertar', margen })}>{l.oferta == null ? 'Ofertar' : 'Cambiar la oferta'}</button>
            {l.oferta != null && (
              <>
                <span className="estado bien">Ofertaste {formatoMonedaCorto(l.oferta, moneda)}</span>
                <button className="boton chico secundario" onClick={() => accion({ tipo: 'retirarOferta' })}>Retirar</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
