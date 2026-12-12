// Computadoras y electrónica de consumo (sección "Productos y fábricas"): los modelos y su ciclo (diseño,
// certificación, venta, discontinuado), las órdenes a fábrica con su mínimo y su demora, el stock que pierde valor,
// el precio contra el mercado, la preventa, los canales (online, cadenas, empresas) y la app con funciones pagas.

import { useState } from 'react';
import { desdeUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  NIVELES, calidadModelo, canibalizado, costoCertificacion, costoDesarrollo, costoUnidad, datosFabrica, datosHardware, datosLinea, enCamino,
  fabricasPara, factorEdad, margenCadenas, precioReferencia, semanasEntrega, sugerenciaOrden, tasaFalla,
} from '../../motor/familias/hardware';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoHardware, ModeloHardware } from '../../motor/tipos';
import { CampoMoneda, CampoNumero, Deslizador, Interruptor, Metricas, Progreso, Segmentado, Termino } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { aUnidades, ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const ESTADO: Record<ModeloHardware['estado'], string> = {
  diseno: 'En diseño',
  certificacion: 'Certificando',
  listo: 'Listo para fabricar',
  venta: 'A la venta',
  discontinuado: 'Discontinuado',
};

export function OperacionHardware({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoHardware;
  const D = datosHardware(e);
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = false) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const visibles = o.modelos.filter((m) => m.estado !== 'discontinuado' || m.stock.unidades > 0);
  const [elegido, setElegido] = useState<string>(visibles[0]?.id ?? o.modelos[0]?.id ?? '');
  const modelo = o.modelos.find((m) => m.id === elegido) ?? visibles[0];

  const n = Math.min(36, o.meses.length, e.historial.length);
  const { etiquetas } = ultimosMeses(e, n);
  const meses = o.meses.slice(-n);
  const valorStock = o.modelos.reduce((s, m) => s + m.stock.valor, 0);
  const enOrden = o.ordenes.reduce((s, x) => s + x.unidades * x.costoUnitario, 0);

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
              titulo="Lo vendido y lo que costó, por mes"
              etiquetas={etiquetas}
              series={[
                { id: 'ventas', nombre: 'Ventas', valores: meses.map((m) => aUnidades(m.ventas)) },
                { id: 'costo', nombre: 'Costo de lo vendido', valores: meses.map((m) => aUnidades(m.costo + m.garantias)) },
                { id: 'desv', nombre: 'Stock que perdió valor', valores: meses.map((m) => aUnidades(m.desvalorizacion)) },
              ]}
              formato={(v) => formatoMonedaCorto(v * 100, moneda)}
              descripcion="El costo incluye las garantías. Lo que pierde valor el stock (porque salieron cosas mejores o más baratas) también es pérdida, aunque no se venda."
            />
          </div>
          <div className="tarjeta">
            <GraficoLineas
              titulo="Unidades por mes"
              etiquetas={etiquetas}
              enteros
              series={[
                { id: 'u', nombre: 'Vendidas', valores: meses.map((m) => m.unidades) },
                ...(o.cadenas !== 'no' ? [{ id: 'c', nombre: 'En cadenas', valores: meses.map((m) => m.unidadesCadenas) }] : []),
                { id: 'p', nombre: 'Perdidas por falta de stock', valores: meses.map((m) => Math.round(m.perdidas)) },
              ]}
              formato={(v) => formatoNumero(v, 0)}
              descripcion="Una venta perdida por falta de stock no vuelve: esa persona compró otra marca."
            />
          </div>
        </div>
      )}

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Tus modelos</h2>
          <span className="secundario chico">
            Se dice de tu marca: <b>{formatoNumero(o.reputacion, 0)}</b>/100 · stock: <b>{formatoMonedaCorto(valorStock, moneda)}</b>
            {enOrden > 0 ? <> · en fábrica: <b>{formatoMonedaCorto(enOrden, moneda)}</b></> : null} · componentes: <b>{formatoPorcentaje(o.indiceComponentes, 0)}</b> del precio de hoy
          </span>
        </div>
        {visibles.length === 0 ? (
          <p className="secundario">No tenés modelos. Diseñá uno abajo.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead>
                <tr>
                  <th>Modelo</th>
                  <th>Estado</th>
                  <th className="n">Precio</th>
                  <th className="n">Stock</th>
                  <th className="n"><Termino id="edadStock">Edad</Termino></th>
                  <th className="n">Por semana</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((m) => (
                  <tr key={m.id} className={m.id === modelo?.id ? 'elegida' : undefined} style={m.estado === 'discontinuado' ? { opacity: 0.7 } : undefined}>
                    <td className="ancho">
                      <button className="enlace" onClick={() => setElegido(m.id)}>{m.nombre}</button>
                      <div className="secundario muychico">{datosLinea(e, m.lineaId).nombre} · prestaciones {NIVELES[m.nivel].nombre.toLowerCase()} · {datosFabrica(e, m.fabrica).nombre.toLowerCase()}</div>
                    </td>
                    <td data-etiqueta="Estado">
                      <span className={`estado ${m.estado === 'venta' ? 'bien' : ''}`}>{ESTADO[m.estado]}</span>
                      {m.estado === 'diseno' && <Progreso valor={m.progreso / Math.max(1, m.esfuerzo)} />}
                    </td>
                    <td className="n" data-etiqueta="Precio">{formatoMoneda(m.precio, moneda)}</td>
                    <td className="n" data-etiqueta="Stock">
                      {formatoNumero(m.stock.unidades)}
                      {enCamino(o, m.id) > 0 ? <div className="secundario muychico">+{formatoNumero(enCamino(o, m.id))} en camino</div> : null}
                    </td>
                    <td className="n" data-etiqueta="Edad">{m.stock.unidades > 0 ? `${formatoNumero(m.edadStock, 0)} sem.` : '—'}</td>
                    <td className="n" data-etiqueta="Por semana">{m.estado === 'venta' || m.preventa > 0 ? formatoNumero(m.ritmo, m.ritmo < 10 ? 1 : 0) : '—'}</td>
                    <td className="n">{m.id === modelo?.id ? <span className="secundario chico">Elegido</span> : <button className="boton chico secundario" onClick={() => setElegido(m.id)}>Ver</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modelo && <DetalleModelo e={e} m={modelo} />}

      <NuevoModelo e={e} />

      <div className="tarjeta">
        <h2>Compras y stock</h2>
        <Deslizador
          etiqueta="Stock que quiere tener el encargado de compras"
          valor={o.cobertura}
          min={2}
          max={26}
          paso={1}
          texto={`${formatoNumero(o.cobertura)} semanas de ventas`}
          onCambio={(v) => accion({ tipo: 'cobertura', valor: v }, true)}
        />
        <p className="secundario chico">
          Además de lo que tarda la fábrica. Más stock: no perdés ventas, pero inmovilizás caja y el stock pierde valor todos los meses
          (los componentes bajan cerca de {formatoPorcentaje(D.caidaComponentesMes, 1)} por mes y sale algo mejor). Contratá compradores en Equipo: consiguen mejores precios.
        </p>
      </div>

      <div className="tarjeta">
        <h2>Por dónde vendés</h2>
        <p className="secundario chico">
          <b>Online</b> (tu tienda y los marketplaces): te quedás con todo, pero solo te compra el que te conoce. Pagás el envío y la tarjeta ({formatoPorcentaje(D.comisionCobro, 1)}).
        </p>
        <div className="campo">
          <label><Termino id="cadenas">Cadenas de electrónica</Termino></label>
          {o.cadenas === 'si' ? (
            <div className="fila" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="estado bien">Estás en las cadenas</span>
              <button className="boton chico secundario" onClick={() => accion({ tipo: 'cadenas', valor: false })}>Salir</button>
            </div>
          ) : o.cadenas === 'negociando' ? (
            <span className="estado">Negociando: faltan {formatoNumero(o.semanasCadenas)} semanas</span>
          ) : (
            <button className="boton chico" onClick={() => accion({ tipo: 'cadenas', valor: true })}>
              Entrar a las cadenas ({formatoMoneda(Math.round(desdeUSD(p, e.pais, D.cadenas.acuerdoUSD, 'servicios')), moneda)})
            </button>
          )}
        </div>
        <p className="secundario chico">
          Te ven muchísimos más, pero se quedan con {formatoPorcentaje(margenCadenas(e), 0)} del precio, te pagan a {formatoNumero(D.cadenas.plazoSemanas)} semanas y te devuelven parte de lo que no venden.
          Piden productos de calidad {formatoNumero(D.cadenas.calidadMinima)} o más y que la gente te conozca un poco.
        </p>
        {D.empresas && (
          <>
            <Interruptor valor={o.empresas} onCambio={(v) => accion({ tipo: 'empresas', valor: v })}>Venderles a empresas, escuelas y gobierno</Interruptor>
            <p className="secundario chico">
              Cada comercial (en Equipo) consigue unas {formatoNumero(D.empresas.unidadesPorComercial)} computadoras por semana, con {formatoPorcentaje(D.empresas.descuento, 0)} de descuento y cobrando a {formatoNumero(D.empresas.plazoSemanas)} semanas
              {e.pais === 'AR' ? ` (el gobierno, a ${formatoNumero(D.empresas.plazoGobiernoAR)})` : ''}.
            </p>
          </>
        )}
        {D.garantiaExtendida && (
          <>
            <Interruptor valor={o.garantiaExtendida} onCambio={(v) => accion({ tipo: 'garantiaExtendida', valor: v })}>Ofrecer garantía extendida</Interruptor>
            <p className="secundario chico">
              Cuesta {formatoPorcentaje(D.garantiaExtendida.precio, 0)} del precio y la toma {formatoPorcentaje(D.garantiaExtendida.toman, 0)} de la gente. Casi todo es ganancia… salvo que tus equipos fallen.
            </p>
          </>
        )}
      </div>

      {D.suscripcion && <Suscripcion e={e} />}
    </div>
  );
}

function DetalleModelo({ e, m }: { e: Empresa; m: ModeloHardware }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoHardware;
  const D = datosHardware(e);
  const moneda = monedaDe(e.pais);
  const accion = (a: Record<string, unknown>, silencioso = false) => hacer({ tipo: 'familia', empresaId: e.id, accion: { ...a, modeloId: m.id } }, silencioso);
  const f = datosFabrica(e, m.fabrica);
  const sug = sugerenciaOrden(p, e, m);
  const [unidades, setUnidades] = useState<number>(Math.max(f.minimo, sug.unidades));
  const fabricable = m.estado === 'listo' || m.estado === 'venta';
  const enDesarrollo = m.estado === 'diseno' || m.estado === 'certificacion';
  const costo = costoUnidad(p, e, m);
  const ref = precioReferencia(p, e, m);
  const margen = m.precio > 0 ? 1 - costo / m.precio : 0;
  const lead = semanasEntrega(p, e, m.fabrica, Math.max(unidades, f.minimo));
  const calidad = calidadModelo(e, m);

  return (
    <div className="tarjeta">
      <div className="cabecera">
        <h2>{m.nombre}</h2>
        <span className="secundario chico">{ESTADO[m.estado]}</span>
      </div>

      {m.estado === 'diseno' && (
        <div style={{ marginBottom: 8 }}>
          <p className="secundario chico">
            Diseño: <b>{formatoPorcentaje(m.progreso / Math.max(1, m.esfuerzo), 0)}</b> ({formatoNumero(m.progreso, 0)} de {formatoNumero(m.esfuerzo, 0)} semanas-ingeniero). Avanza con los ingenieros de Equipo; sin ellos, no avanza.
            Al terminar se pagan los moldes ({formatoMoneda(m.desarrolloPendiente, moneda)}) y la certificación ({formatoMoneda(costoCertificacion(p, e, m.lineaId), moneda)}).
          </p>
          <Progreso valor={m.progreso / Math.max(1, m.esfuerzo)} />
        </div>
      )}
      {m.estado === 'certificacion' && (
        <p className="secundario chico">
          <Termino id="certificacion">Certificación</Termino>: ensayos de seguridad eléctrica y de radio. Faltan unas <b>{formatoNumero(m.semanasRestantes)}</b> semanas{m.intentos > 1 ? ` (es el intento ${m.intentos}: la primera vez la rechazaron)` : ''}.
          Mientras tanto ya podés encargar a la fábrica: no se puede vender hasta que la aprueben.
        </p>
      )}

      <div className="grilla dos" style={{ gap: 12 }}>
        <div>
          <p className="secundario chico">
            Calidad: <b>{formatoNumero(calidad, 0)}</b>/100 · fallan <b>{formatoPorcentaje(tasaFalla(p, e, m), 1)}</b> en garantía
            {m.estado === 'venta' ? <> · vale <b>{formatoPorcentaje(factorEdad(o, m), 0)}</b> de uno recién salido</> : null}
            {canibalizado(o, m) ? <b> · el modelo nuevo de la línea le come ventas</b> : null}
          </p>
          <p className="secundario chico">
            Cada uno te cuesta <b>{formatoMoneda(costo, moneda)}</b>{m.stock.unidades > 0 ? <> (el stock está a {formatoMoneda(Math.round(m.stock.valor / m.stock.unidades), moneda)} cada uno)</> : null}.
            Lo vendés a <b>{formatoMoneda(m.precio, moneda)}</b>: margen <b>{formatoPorcentaje(margen, 0)}</b> antes de envío, cadenas y garantías.
          </p>
        </div>
        <div>
          <Deslizador
            etiqueta="Precio respecto del mercado"
            valor={m.precioRelativo}
            min={0.6}
            max={1.6}
            paso={0.01}
            texto={`${formatoMoneda(m.precio, moneda)} (${m.precioRelativo >= 1 ? '+' : '−'}${formatoPorcentaje(Math.abs(m.precioRelativo - 1), 0)})`}
            onCambio={(v) => accion({ tipo: 'precio', valor: v }, true)}
          />
          <p className="secundario chico">Algo parecido se consigue a {formatoMoneda(ref, moneda)}. El precio baja solo cuando bajan los componentes.</p>
        </div>
      </div>

      {m.estado !== 'discontinuado' && (
        <>
          <div className="campo">
            <label>Quién lo fabrica</label>
            <Segmentado
              etiqueta="Fábrica"
              opciones={fabricasPara(e, m.lineaId).map((x) => ({ id: x.id, nombre: x.nombre }))}
              valor={m.fabrica}
              onCambio={(v) => accion({ tipo: 'fabrica', valor: v })}
            />
          </div>
          <p className="secundario chico">
            {f.descripcion} Mínimo <b>{formatoNumero(f.minimo)}</b> unidades por orden, <b>{formatoPorcentaje(f.adelanto, 0)}</b> por adelantado.
          </p>
        </>
      )}

      {fabricable && m.estado !== ('discontinuado' as string) && (
        <>
          <div className="fila" style={{ gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div className="campo" style={{ marginBottom: 0 }}>
              <label><Termino id="minimoFabricacion">Unidades a encargar</Termino></label>
              <CampoNumero valor={unidades} min={f.minimo} max={5_000_000} paso={f.minimo >= 100 ? 100 : 1} onCambio={setUnidades} etiqueta="Unidades" />
            </div>
            <button className="boton" onClick={() => accion({ tipo: 'encargar', unidades })}>
              Encargar ({formatoMonedaCorto(Math.round(unidades * costo), moneda)})
            </button>
          </div>
          <p className="secundario chico">
            Llegan en unas <b>{Number.isFinite(lead) ? formatoNumero(lead) : '—'}</b> semanas.
            {sug.unidades > 0 ? <> El encargado de compras pediría <b>{formatoNumero(sug.unidades)}</b>{sug.urgente ? ' y es urgente: se va a quedar sin stock' : ''}.</> : ' Por ahora alcanza lo que hay.'}
            {!Number.isFinite(lead) ? ' Para armar en tu taller contratá técnicos en Equipo.' : ''}
          </p>
          <Interruptor valor={m.reponer} onCambio={(v) => accion({ tipo: 'reponer', valor: v })}>Que el encargado de compras lo reponga solo</Interruptor>
        </>
      )}

      {(enDesarrollo || m.estado === 'listo') && (
        <>
          <Interruptor valor={m.preventaAbierta} onCambio={(v) => accion({ tipo: 'preventa', valor: v })}>Abrir la preventa</Interruptor>
          <p className="secundario chico">
            <Termino id="preventa">Preventa</Termino>: cobrás ahora, con {formatoPorcentaje(D.preventa.descuento, 0)} de descuento, y entregás cuando llega el primer lote. Esa plata paga la fábrica, pero es una deuda con tus clientes hasta que la entregues.
            {m.preventa > 0 ? <> Ya vendiste <b>{formatoNumero(m.preventa)}</b> ({formatoMoneda(m.preventaValor, moneda)}).</> : null}
          </p>
        </>
      )}

      <div className="fila" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        {m.stock.unidades > 0 && (
          <button className="boton chico secundario" onClick={() => accion({ tipo: 'liquidar' })}>
            Liquidar el stock ({formatoNumero(m.stock.unidades)} a {formatoMoneda(Math.round(ref * 0.45), moneda)})
          </button>
        )}
        {m.estado === 'venta' && (
          <button className="boton chico secundario" disabled={m.stock.unidades > 0 || enCamino(o, m.id) > 0} onClick={() => accion({ tipo: 'discontinuar' })}>
            Discontinuar
          </button>
        )}
        {enDesarrollo && (
          <button className="boton chico secundario" disabled={m.preventa > 0} onClick={() => accion({ tipo: 'cancelarDiseno' })}>
            Cancelar el desarrollo
          </button>
        )}
      </div>
      {m.stock.unidades > 0 && <p className="secundario muychico">Liquidar: un mayorista se lleva todo a menos de la mitad del precio. Sirve para sacarte de encima stock viejo antes de que valga menos.</p>}
    </div>
  );
}

function NuevoModelo({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const D = datosHardware(e);
  const moneda = monedaDe(e.pais);
  const [linea, setLinea] = useState(D.lineas[0].id);
  const [nivel, setNivel] = useState(1);
  const l = datosLinea(e, linea);
  const total = costoDesarrollo(p, e, linea, nivel);
  const esfuerzo = l.esfuerzoDiseno * NIVELES[nivel].esfuerzo;
  return (
    <div className="tarjeta">
      <h2>Diseñar un modelo nuevo</h2>
      <div className="campo">
        <label>Línea</label>
        <Segmentado etiqueta="Línea" opciones={D.lineas.map((x) => ({ id: x.id, nombre: x.nombre }))} valor={linea} onCambio={setLinea} />
      </div>
      <p className="secundario chico">{l.descripcion}</p>
      <div className="campo">
        <label>Prestaciones</label>
        <Segmentado etiqueta="Prestaciones" opciones={NIVELES.map((x, i) => ({ id: i, nombre: x.nombre }))} valor={nivel} onCambio={setNivel} />
      </div>
      <p className="secundario chico">
        Diseño: unas <b>{formatoNumero(esfuerzo, 0)}</b> semanas-ingeniero y <b>{formatoMoneda(total, moneda)}</b> entre prototipos y moldes (una parte ahora, el resto al terminar).
        Después, <Termino id="certificacion">certificación</Termino>: {formatoNumero(l.semanasCertificacion)} semanas y {formatoMoneda(costoCertificacion(p, e, linea), moneda)}.
        Se vende a unos {formatoMoneda(Math.round(desdeUSD(p, e.pais, l.precioUSD * NIVELES[nivel].precio, 'consumo')), moneda)}; en un año y medio vale bastante menos (sale algo mejor).
        Si ya tenés uno de esa línea, el nuevo le <Termino id="canibalizacion">come las ventas</Termino>.
      </p>
      <button className="boton" onClick={() => hacer({ tipo: 'familia', empresaId: e.id, accion: { tipo: 'disenar', lineaId: linea, nivel } })}>
        Empezar el diseño
      </button>
    </div>
  );
}

function Suscripcion({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoHardware;
  const D = datosHardware(e);
  const S = D.suscripcion!;
  const moneda = monedaDe(e.pais);
  const accion = (a: Record<string, unknown>) => hacer({ tipo: 'familia', empresaId: e.id, accion: a });
  return (
    <div className="tarjeta">
      <h2>La app con funciones pagas</h2>
      {o.suscripcion.estado === 'no' ? (
        <>
          <p className="secundario chico">
            Una suscripción para los que ya tienen tus aparatos (ecualizador, estadísticas, funciones extra): plata todos los meses sin fabricar nada.
            Armarla cuesta unos {formatoMoneda(Math.round(desdeUSD(p, e.pais, S.costoUSD, 'software')), moneda)} y lleva {formatoNumero(S.semanas)} semanas con gente de software (en Equipo). Mantenerla cuesta servidores todos los meses.
          </p>
          <button className="boton" onClick={() => accion({ tipo: 'suscripcion' })}>Armar la app</button>
        </>
      ) : o.suscripcion.estado === 'armando' ? (
        <p className="secundario chico">Armándose: faltan unas <b>{formatoNumero(o.suscripcion.semanasRestantes)}</b> semanas (sin gente de software, no avanza).</p>
      ) : (
        <>
          <div className="campo">
            <label>Cuota por mes</label>
            <CampoMoneda valor={o.suscripcion.cuota} moneda={moneda} onCambio={(v) => accion({ tipo: 'cuotaSuscripcion', valor: v })} etiqueta="Cuota mensual" />
          </div>
          <p className="secundario chico">
            Suscriptos: <b>{formatoNumero(o.suscripcion.suscriptores, 0)}</b> de <b>{formatoNumero(o.parque, 0)}</b> aparatos tuyos en uso. Cuanto más cara, menos se suman y más se van.
          </p>
        </>
      )}
    </div>
  );
}
