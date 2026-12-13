// Logística: camiones de carga (rutas, viajes, contratos y km vacíos), paquetería (centro, zonas, camionetas y
// picos) y aerolínea (rutas, frecuencias, ocupación, aviones alquilados y el certificado propio). Lo común a las
// tres: la flota, el combustible y el mantenimiento.

import { useState } from 'react';
import { RUBRO_AEROLINEA } from '../../datos/rubros/aerolinea';
import { RUBRO_PAQUETERIA } from '../../datos/rubros/paqueteria';
import { deUSD, desdeUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  alquilerCentro, cargasRuta, costoAlta, datosLog, demandaRuta, horasDe, precioLitro, precioPaqueteBase, rutaAereaDatos, rutaCargaDatos,
  rutasAereasDatos, rutasCargaDatos, tarifaRuta, tarifaViaje, valorVehiculo, vehiculoDatos, viajesPorCamion, zonaDatos,
} from '../../motor/familias/logistica';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoLogistica, VehiculoLogistica } from '../../motor/tipos';
import { Interruptor, Metricas, PasoNumero, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

type Accion = (a: Record<string, unknown>, silencioso?: boolean) => void;

export function OperacionLogistica({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const fam = familiaDe(e);
  const accion: Accion = (a, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const ind = (k: string, por = 1) => cierres.map((c) => (c.indicadores[k] != null ? (c.indicadores[k] as number) * por : null));

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        {e.rubro === 'cargas' && (
          <>
            <div className="tarjeta">
              <GraficoLineas titulo="Viajes por mes" descripcion="Viajes con carga que hicieron tus camiones (más los que pasaste a fleteros)." etiquetas={etiquetas} series={[{ id: 'v', nombre: 'Viajes', valores: ind('unidades') }]} formato={(v) => formatoNumero(v, 0)} enteros />
            </div>
            <div className="tarjeta">
              <GraficoLineas titulo="Km vacíos" descripcion="La parte de los km que se hacen sin carga. Baja consiguiendo carga para la vuelta." etiquetas={etiquetas} series={[{ id: 'k', nombre: 'Km vacíos', valores: ind('vacios', 100) }]} formato={(v) => `${formatoNumero(v, 0)}%`} />
            </div>
          </>
        )}
        {e.rubro === 'paqueteria' && (
          <>
            <div className="tarjeta">
              <GraficoLineas titulo="Paquetes por mes" descripcion="Sube con más tiendas y en los picos (Hot Sale, Cyber Monday, fin de año)." etiquetas={etiquetas} series={[{ id: 'p', nombre: 'Paquetes', valores: ind('unidades') }]} formato={(v) => formatoNumero(v, 0)} enteros />
            </div>
            <div className="tarjeta">
              <GraficoLineas titulo="Entregas a tiempo" descripcion="Las grandes tiendas exigen 95%: por debajo, se van." etiquetas={etiquetas} series={[{ id: 'a', nombre: 'A tiempo', valores: ind('aTiempo', 100) }]} formato={(v) => `${formatoNumero(v, 0)}%`} />
            </div>
          </>
        )}
        {e.rubro === 'aerolinea' && (
          <>
            <div className="tarjeta">
              <GraficoLineas titulo="Ocupación de los vuelos" descripcion="Pasajeros sobre asientos ofrecidos. Por debajo de 75-80% casi siempre se pierde plata." etiquetas={etiquetas} series={[{ id: 'o', nombre: 'Ocupación', valores: ind('ocupacion', 100) }]} formato={(v) => `${formatoNumero(v, 0)}%`} />
            </div>
            <div className="tarjeta">
              <GraficoLineas titulo="Pasajeros por mes" descripcion="Suben y bajan con la temporada de cada ruta." etiquetas={etiquetas} series={[{ id: 'p', nombre: 'Pasajeros', valores: ind('unidades') }]} formato={(v) => formatoNumero(v, 0)} enteros />
            </div>
          </>
        )}
      </div>

      {e.rubro === 'cargas' && <RutasCarga e={e} accion={accion} />}
      {e.rubro === 'paqueteria' && <CentroYZonas e={e} accion={accion} />}
      {e.rubro === 'aerolinea' && <RutasAereas e={e} accion={accion} />}
      <Flota e={e} accion={accion} />
      <CombustibleYTaller e={e} accion={accion} />
    </div>
  );
}

// ---------------- Comunes ----------------

function CombustibleYTaller({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoLogistica;
  const D = datosLog(e);
  const moneda = monedaDe(e.pais);
  const aerolinea = e.rubro === 'aerolinea';
  return (
    <div className="tarjeta pila">
      <h2>Combustible y mantenimiento</h2>
      <div className="grilla dos">
        <div className="pila">
          <p className="chico">
            {aerolinea ? 'Combustible de aviación' : 'Gasoil'}: <Valor texto={`${formatoMoneda(precioLitro(p, e, o), moneda)} por litro`} titulo="Precio del litro" pasos={[`Índice del mercado: ${formatoNumero(o.combustible, 2)} (1 = el precio de referencia)`, o.cobertura.semanas > 0 ? `Fijado en ${formatoNumero(o.cobertura.precio, 2)} por ${o.cobertura.semanas} semanas más` : 'Pagás el precio del día']} />
          </p>
          <Interruptor valor={o.cobertura.semanas > 0} onCambio={(v) => accion({ tipo: 'cobertura', activo: v }, false)}>
            Fijar el precio por 26 semanas ({formatoPorcentaje(D.primaCobertura, 0)} arriba del de hoy)
          </Interruptor>
          <p className="secundario muychico"><Termino id="cobertura">Fijar el precio</Termino> te protege si sube; si baja, pagás de más.</p>
        </div>
        <div className="pila">
          <Segmentado
            etiqueta="Mantenimiento"
            opciones={[{ id: 'preventivo', nombre: 'Preventivo' }, { id: 'correctivo', nombre: 'Correctivo' }]}
            valor={o.mantenimiento}
            onCambio={(v) => accion({ tipo: 'mantenimiento', politica: v }, false)}
          />
          <p className="secundario muychico">
            <Termino id="mantenimientoPreventivo">Preventivo</Termino>: más caro por {aerolinea ? 'hora' : 'km'}, menos roturas{aerolinea ? '' : ' y accidentes'}. Correctivo: se arregla lo que se rompe.
          </p>
          {!aerolinea && (
            <>
              <Interruptor valor={o.fleteros} onCambio={(v) => accion({ tipo: 'fleteros', activo: v }, false)}>
                {e.rubro === 'cargas' ? 'Pasar a fleteros los viajes de contrato que no llego a hacer' : 'Sumar repartidores flex cuando no llego'}
              </Interruptor>
              <p className="secundario muychico">
                {e.rubro === 'cargas' ? <><Termino id="fletero">Fleteros</Termino>: cumplís con el cliente, pero ganás solo una comisión.</> : <><Termino id="flexEnvios">Repartidores flex</Termino>: llegan con todo, pero cobran más por paquete.</>}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Flota({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoLogistica;
  const D = datosLog(e);
  const moneda = monedaDe(e.pais);
  const aerolinea = e.rubro === 'aerolinea';
  const modos = aerolinea
    ? o.certificado === 'propio'
      ? [{ id: 'acmi', nombre: 'Con tripulación' }, { id: 'leasing', nombre: 'Leasing' }, { id: 'usado', nombre: 'Usado' }, { id: 'nuevo', nombre: 'Nuevo' }]
      : [{ id: 'acmi', nombre: 'Con tripulación' }]
    : [{ id: 'usado', nombre: 'Usado' }, { id: 'nuevo', nombre: 'Nuevo' }, { id: 'leasing', nombre: 'Leasing' }];
  const [nuevo, setNuevo] = useState({ vehiculo: D.vehiculos[0].id, modo: modos[0].id, financiado: !aerolinea });
  const modo = modos.some((m) => m.id === nuevo.modo) ? nuevo.modo : modos[0].id;
  const financiable = !aerolinea && (modo === 'usado' || modo === 'nuevo');
  const c = costoAlta(p, e, nuevo.vehiculo, modo, financiable && nuevo.financiado);
  const dv = vehiculoDatos(e, nuevo.vehiculo);
  const destinos = e.rubro === 'cargas' ? o.rutasCarga.map((r) => ({ id: r.id, nombre: rutaCargaDatos(e.pais, r.id).nombre })) : e.rubro === 'paqueteria' ? o.zonas.filter((z) => z.activa).map((z) => ({ id: z.id, nombre: zonaDatos(e.pais, z.id).nombre })) : [];
  const unidad = aerolinea ? 'avión' : e.rubro === 'cargas' ? 'camión' : 'camioneta';
  const propiedadTxt = (v: VehiculoLogistica) => (v.propiedad === 'acmi' ? 'Alquilado con tripulación' : v.propiedad === 'leasing' ? 'Leasing' : v.prenda && v.prenda.meses > 0 ? `Propio (prenda, ${v.prenda.meses} cuotas)` : 'Propio');

  return (
    <div className="tarjeta pila">
      <div className="cabecera">
        <h2>{aerolinea ? 'Aviones' : e.rubro === 'cargas' ? 'Camiones' : 'Camionetas'}</h2>
        <span className="secundario chico">{o.vehiculos.length} en total</span>
      </div>
      {o.vehiculos.length === 0 ? (
        <p className="secundario chico">No tenés ningún {unidad}. Sin {aerolinea ? 'aviones no hay vuelos' : 'flota no hay ingresos'}.</p>
      ) : (
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr><th>{aerolinea ? 'Avión' : 'Vehículo'}</th><th>Cómo lo tenés</th><th className="n">Edad</th><th className="n">Estado</th><th>{e.rubro === 'cargas' ? 'Ruta' : e.rubro === 'paqueteria' ? 'Zona' : 'Uso'}</th><th className="n">Vale</th><th></th></tr>
            </thead>
            <tbody>
              {o.vehiculos.map((v) => {
                const d = vehiculoDatos(e, v.tipo);
                const llegando = v.taller > 0 && v.uso === 0;
                return (
                  <tr key={v.id}>
                    <td data-etiqueta={aerolinea ? 'Avión' : 'Vehículo'}><b>{v.nombre}</b><div className="secundario muychico">{d.nombre}</div></td>
                    <td data-etiqueta="Cómo lo tenés">{propiedadTxt(v)}</td>
                    <td data-etiqueta="Edad" className="n">{formatoNumero(v.edad, 1)} años</td>
                    <td data-etiqueta="Estado" className="n">
                      {v.taller > 0 ? <span className="estado aviso">{llegando ? `Llega en ${v.taller} sem.` : `Taller: ${v.taller} sem.`}</span> : <span className={`estado ${v.estado < 45 ? 'aviso' : 'bien'}`}>{formatoNumero(v.estado, 0)}%</span>}
                    </td>
                    <td data-etiqueta={e.rubro === 'cargas' ? 'Ruta' : e.rubro === 'paqueteria' ? 'Zona' : 'Uso'}>
                      {aerolinea ? (
                        `${formatoNumero(v.usoSemana, 0)} h esta semana`
                      ) : (
                        <select aria-label={`Destino de ${v.nombre}`} value={v.destino ?? ''} onChange={(ev) => accion({ tipo: 'asignar', id: v.id, destino: ev.target.value })}>
                          <option value="">Parado</option>
                          {destinos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                        </select>
                      )}
                    </td>
                    <td data-etiqueta="Vale" className="n">{v.propiedad === 'propio' ? formatoMoneda(valorVehiculo(p, e, v), moneda) : '—'}</td>
                    <td>
                      <button className="boton chico" onClick={() => accion({ tipo: 'venderVehiculo', id: v.id }, false)}>{v.propiedad === 'propio' ? 'Vender' : 'Devolver'}</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h3>Sumar {unidad === 'camioneta' ? 'una' : 'un'} {unidad}</h3>
      <div className="grilla tres">
        {D.vehiculos.length > 1 && (
          <label className="campo">
            <span>Tipo</span>
            <select value={nuevo.vehiculo} onChange={(ev) => setNuevo({ ...nuevo, vehiculo: ev.target.value })}>
              {D.vehiculos.map((v) => <option key={v.id} value={v.id}>{v.nombre} ({v.capacidad} {aerolinea ? 'asientos' : e.rubro === 'cargas' ? 'toneladas' : 'paquetes'})</option>)}
            </select>
          </label>
        )}
        {modos.length > 1 ? (
          <Segmentado etiqueta="Cómo" opciones={modos} valor={modo} onCambio={(v) => setNuevo({ ...nuevo, modo: v })} />
        ) : (
          <p className="chico">Sin certificado propio, solo podés sumar aviones <Termino id="acmi">alquilados con tripulación</Termino>.</p>
        )}
        {financiable && (
          <Interruptor valor={nuevo.financiado} onCambio={(v) => setNuevo({ ...nuevo, financiado: v })}>
            Con <Termino id="prenda">prenda</Termino> (30% y 36 cuotas)
          </Interruptor>
        )}
      </div>
      <p className="secundario muychico">{dv.descripcion}</p>
      <p className="chico">
        {modo === 'acmi' ? <><Termino id="acmi">Con tripulación</Termino>: </> : modo === 'leasing' ? <><Termino id="leasing">Leasing</Termino>: </> : null}
        Ahora: <b>{formatoMoneda(c.contado, moneda)}</b> ({c.texto})
        {aerolinea && modo === 'acmi' ? <> · unas {formatoNumero(horasDe(e, nuevo.vehiculo), 0)} horas de vuelo por semana</> : null}
      </p>
      <div className="fila">
        <button className="boton primario" disabled={e.libro.saldos.caja < c.contado} onClick={() => accion({ tipo: 'comprarVehiculo', vehiculo: nuevo.vehiculo, modo, financiado: financiable && nuevo.financiado, destino: destinos[0]?.id }, false)}>
          {modo === 'acmi' ? 'Alquilar' : modo === 'leasing' ? 'Tomar en leasing' : 'Comprar'} {unidad}
        </button>
      </div>
    </div>
  );
}

// ---------------- Cargas ----------------

function RutasCarga({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoLogistica;
  const moneda = monedaDe(e.pais);
  const libres = rutasCargaDatos(e.pais).filter((r) => !o.rutasCarga.some((x) => x.id === r.id));
  const [nueva, setNueva] = useState(libres[0]?.id ?? '');
  const elegida = libres.find((r) => r.id === nueva) ?? libres[0];
  return (
    <div className="tarjeta pila">
      <h2>Rutas</h2>
      <p className="secundario chico">Cada camión trabaja en una ruta: va con carga y vuelve con lo que consiga. Las rutas largas rinden más por viaje; en las cortas se pierde más tiempo cargando y esperando.</p>
      <div className="tabla-cont">
        <table className="tabla tabla-fichas">
          <thead>
            <tr><th>Ruta</th><th className="n">Camiones</th><th className="n">Viajes/sem</th><th className="n">Vuelta con carga</th><th className="n">Tarifa del viaje</th><th className="n">Ingresos/sem</th><th>Tu precio</th><th></th></tr>
          </thead>
          <tbody>
            {o.rutasCarga.map((rs) => {
              const r = rutaCargaDatos(e.pais, rs.id);
              const camiones = o.vehiculos.filter((v) => v.destino === rs.id).length;
              const s = rs.semana;
              const mercado = cargasRuta(p, e, o, r);
              return (
                <tr key={rs.id}>
                  <td data-etiqueta="Ruta"><b>{r.nombre}</b><div className="secundario muychico">{formatoNumero(r.km)} km{r.agro ? ' · cosecha' : ''} · <Valor texto={`${formatoNumero(mercado.cargas, 0)} cargas/sem en el mercado`} titulo="Cargas en la ruta" pasos={mercado.pasos} /></div></td>
                  <td data-etiqueta="Camiones" className="n">{camiones} <span className="secundario muychico">(~{formatoNumero(viajesPorCamion(r, 0), 1)} viajes c/u)</span></td>
                  <td data-etiqueta="Viajes/sem" className="n">{formatoNumero(s.viajes, 0)}{s.contrato > 0 ? ` (${formatoNumero(s.contrato, 0)} de contrato)` : ''}{s.tercerizados > 0 ? ` + ${formatoNumero(s.tercerizados, 0)} a fleteros` : ''}{s.incumplidos > 0 ? <span className="estado aviso"> {formatoNumero(s.incumplidos, 0)} sin hacer</span> : null}</td>
                  <td data-etiqueta="Vuelta con carga" className="n">{s.viajes > 0 ? formatoPorcentaje(s.vueltaCargada / s.viajes, 0) : '—'}</td>
                  <td data-etiqueta="Tarifa del viaje" className="n">{formatoMoneda(tarifaViaje(p, e, o, r), moneda)}</td>
                  <td data-etiqueta="Ingresos/sem" className="n">{formatoMoneda(s.ingresos, moneda)}</td>
                  <td data-etiqueta="Tu precio">
                    <div className="fila" style={{ flexWrap: 'nowrap' }}>
                      <button className="boton chico" aria-label="Bajar precio" disabled={rs.precio <= 0.7} onClick={() => accion({ tipo: 'precioRuta', ruta: rs.id, precio: Math.round((rs.precio - 0.05) * 100) / 100 })}>−</button>
                      <span className="chico">{formatoPorcentaje(rs.precio, 0)}</span>
                      <button className="boton chico" aria-label="Subir precio" disabled={rs.precio >= 1.5} onClick={() => accion({ tipo: 'precioRuta', ruta: rs.id, precio: Math.round((rs.precio + 0.05) * 100) / 100 })}>+</button>
                    </div>
                  </td>
                  <td><button className="boton chico" onClick={() => accion({ tipo: 'cerrarRuta', ruta: rs.id }, false)}>Dejar</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {elegida && (
        <div className="fila">
          <select aria-label="Ruta nueva" value={elegida.id} onChange={(ev) => setNueva(ev.target.value)}>
            {libres.map((r) => <option key={r.id} value={r.id}>{r.nombre} ({formatoNumero(r.km)} km)</option>)}
          </select>
          <button className="boton" onClick={() => accion({ tipo: 'abrirRuta', ruta: elegida.id }, false)}>Trabajar en esta ruta</button>
        </div>
      )}
      {elegida && <p className="secundario muychico">{elegida.descripcion}</p>}

      <h3>Contratos</h3>
      <p className="secundario chico">Un contrato te asegura viajes todas las semanas a precio fijo por un año. Si no los cumplís, el cliente se va (y se lo cuenta a otros).</p>
      {o.contratos.length === 0 ? (
        <p className="secundario chico">Todavía no tenés contratos: vivís de los viajes sueltos.</p>
      ) : (
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead><tr><th>Cliente</th><th>Ruta</th><th className="n">Viajes/sem</th><th className="n">Tarifa</th><th className="n">Cumplido</th><th className="n">Paga a</th><th className="n">Vence</th></tr></thead>
            <tbody>
              {o.contratos.map((k) => (
                <tr key={k.id}>
                  <td data-etiqueta="Cliente"><b>{k.cliente}</b></td>
                  <td data-etiqueta="Ruta">{rutaCargaDatos(e.pais, k.rutaId).nombre}</td>
                  <td data-etiqueta="Viajes/sem" className="n">{k.volumen}</td>
                  <td data-etiqueta="Tarifa" className="n">{formatoMoneda(k.tarifa, moneda)}</td>
                  <td data-etiqueta="Cumplido" className="n"><span className={`estado ${k.cumplimiento < 0.9 ? 'aviso' : 'bien'}`}>{formatoPorcentaje(k.cumplimiento, 0)}</span></td>
                  <td data-etiqueta="Paga a" className="n">{k.plazoCobro} sem.</td>
                  <td data-etiqueta="Vence" className="n">en {Math.max(0, k.semanaFin - p.semana)} sem.</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="grilla dos">
        <Interruptor valor={o.buscarContratos} onCambio={(v) => accion({ tipo: 'contratos', activo: v }, false)}>Buscar contratos nuevos</Interruptor>
        <div className="fila">
          <span className="chico">Pedís</span>
          <button className="boton chico" aria-label="Bajar precio de contratos" disabled={o.precioContratos <= 0.85} onClick={() => accion({ tipo: 'contratos', precio: Math.round((o.precioContratos - 0.05) * 100) / 100 })}>−</button>
          <span className="chico">{formatoPorcentaje(o.precioContratos, 0)}</span>
          <button className="boton chico" aria-label="Subir precio de contratos" disabled={o.precioContratos >= 1.4} onClick={() => accion({ tipo: 'contratos', precio: Math.round((o.precioContratos + 0.05) * 100) / 100 })}>+</button>
          <span className="chico">de la tarifa promedio</span>
        </div>
      </div>
    </div>
  );
}

// ---------------- Paquetería ----------------

function CentroYZonas({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoLogistica;
  const moneda = monedaDe(e.pais);
  const C = RUBRO_PAQUETERIA.centro!;
  const porDia = o.semana.unidades / 6;
  const usoCentro = o.capacidadCentro > 0 ? porDia / o.capacidadCentro : 0;
  const [ampliar, setAmpliar] = useState(1000);
  const costoAmpliar = Math.round(desdeUSD(p, e.pais, C.ampliacionMilUSD * ampliar / 1000, 'obras'));
  const lista = Math.round(precioPaqueteBase(p, e, o) * o.precioPaquete);
  return (
    <>
      <div className="tarjeta pila">
        <h2>Centro de distribución</h2>
        <p className="chico">
          Procesa hasta <b>{formatoNumero(o.capacidadCentro)} paquetes por día</b> · esta semana entraron unos {formatoNumero(porDia, 0)} por día (
          <span className={`estado ${usoCentro > 0.95 ? 'aviso' : 'bien'}`}>{formatoPorcentaje(usoCentro, 0)}</span>) · alquiler {formatoMoneda(alquilerCentro(p, e, o), moneda)} por mes
        </p>
        <p className="secundario muychico">Si entran más paquetes de los que el centro puede clasificar, salen tarde. Los picos (Hot Sale, Cyber Monday, fin de año) llegan a duplicar lo normal.</p>
        {o.ampliacion.semanas > 0 ? (
          <p className="chico"><span className="estado aviso">En obra</span> {formatoNumero(o.ampliacion.paquetes)} paquetes por día más en {o.ampliacion.semanas} semanas.</p>
        ) : (
          <div className="fila">
            <span className="chico">Ampliar</span>
            {[500, 1000, 2000, 5000].map((n) => <button key={n} className={`boton chico ${ampliar === n ? 'primario' : ''}`} onClick={() => setAmpliar(n)}>+{formatoNumero(n)}</button>)}
            <button className="boton" onClick={() => accion({ tipo: 'ampliarCentro', paquetes: ampliar }, false)}>Ampliar por {formatoMoneda(costoAmpliar, moneda)}</button>
          </div>
        )}
      </div>

      <div className="tarjeta pila">
        <h2>Zonas de reparto</h2>
        <p className="secundario chico">Cada camioneta reparte en una zona. Donde hay más paquetes por cuadra, cada parada rinde más; en las afueras se maneja mucho y se entrega poco. Esto es la <Termino id="ultimaMilla">última milla</Termino>.</p>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead><tr><th>Zona</th><th>Reparto</th><th className="n">Camionetas</th><th className="n">Paquetes/sem</th><th className="n">Por parada</th><th className="n">Flex</th><th className="n">Demorados</th></tr></thead>
            <tbody>
              {o.zonas.map((z) => {
                const d = zonaDatos(e.pais, z.id);
                const s = z.semana;
                return (
                  <tr key={z.id}>
                    <td data-etiqueta="Zona"><b>{d.nombre}</b><div className="secundario muychico">{d.descripcion}{d.recargo > 0 ? ` · recargo ${formatoPorcentaje(d.recargo, 0)}` : ''}</div></td>
                    <td data-etiqueta="Reparto"><Interruptor valor={z.activa} onCambio={(v) => accion({ tipo: 'zona', zona: z.id, activa: v }, false)}>{z.activa ? 'Sí' : 'No'}</Interruptor></td>
                    <td data-etiqueta="Camionetas" className="n">{o.vehiculos.filter((v) => v.destino === z.id).length}</td>
                    <td data-etiqueta="Paquetes/sem" className="n">{formatoNumero(s.paquetes, 0)}</td>
                    <td data-etiqueta="Por parada" className="n">{s.propios > 0 ? formatoNumero(s.porParada, 2) : '—'}</td>
                    <td data-etiqueta="Flex" className="n">{formatoNumero(s.flex, 0)}</td>
                    <td data-etiqueta="Demorados" className="n">{s.demorados > 0 ? <span className="estado aviso">{formatoNumero(s.demorados, 0)}</span> : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="tarjeta pila">
        <h2>Precio y tiendas</h2>
        <p className="chico">
          Lista: <b>{formatoMoneda(lista, moneda)}</b> por paquete (las grandes tiendas pagan 24% menos) · tiendas chicas: <b>{formatoNumero(o.tiendas)}</b>, con unos {formatoNumero(o.paquetesTienda, 0)} paquetes por día cada una · <Termino id="aTiempo">a tiempo</Termino>: {formatoPorcentaje(o.aTiempo, 1)}
        </p>
        <div className="fila">
          <span className="chico">Tu precio</span>
          <button className="boton chico" aria-label="Bajar precio" disabled={o.precioPaquete <= 0.6} onClick={() => accion({ tipo: 'precioPaquete', factor: Math.round((o.precioPaquete - 0.05) * 100) / 100 })}>−</button>
          <span className="chico">{formatoPorcentaje(o.precioPaquete, 0)}</span>
          <button className="boton chico" aria-label="Subir precio" disabled={o.precioPaquete >= 1.6} onClick={() => accion({ tipo: 'precioPaquete', factor: Math.round((o.precioPaquete + 0.05) * 100) / 100 })}>+</button>
          <span className="chico">del precio de referencia</span>
        </div>
        <p className="secundario muychico">Más barato suma tiendas; más caro deja margen, pero las tiendas comparan. Si entregás tarde, se van igual.</p>
      </div>
    </>
  );
}

// ---------------- Aerolínea ----------------

function RutasAereas({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoLogistica;
  const D = RUBRO_AEROLINEA;
  const moneda = monedaDe(e.pais);
  const libres = rutasAereasDatos(e.pais).filter((r) => !o.rutasAereas.some((x) => x.id === r.id));
  const [nueva, setNueva] = useState({ ruta: libres[0]?.id ?? '', avion: D.vehiculos[0].id, frecuencias: 7 });
  const elegida = libres.find((r) => r.id === nueva.ruta) ?? libres[0];
  const C = D.certificado!;
  return (
    <>
      <div className="tarjeta pila">
        <h2>Rutas</h2>
        <p className="secundario chico">
          Cada ruta se vuela con un tipo de avión. Más <Termino id="frecuencias">frecuencias</Termino> atraen a los que viajan por trabajo, pero llenan menos cada vuelo. Los pasajes se cobran antes de volar (<Termino id="pasajesAdelantados">por adelantado</Termino>): hoy tenés {formatoMoneda(o.anticipos, moneda)} de pasajes vendidos.
        </p>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead><tr><th>Ruta</th><th>Avión</th><th>Vuelos/sem</th><th className="n">Ocupación</th><th className="n">Pasajeros/sem</th><th className="n">Tarifa</th><th>Tu precio</th><th></th></tr></thead>
            <tbody>
              {o.rutasAereas.map((rs) => {
                const r = rutaAereaDatos(e.pais, rs.id);
                const dem = demandaRuta(p, e, o, r);
                const s = rs.semana;
                return (
                  <tr key={rs.id}>
                    <td data-etiqueta="Ruta"><b>{r.nombre}</b><div className="secundario muychico">{formatoNumero(r.horas, 1)} h · temporada {r.temporada} · <Valor texto={`${formatoNumero(dem.pasajeros, 0)} pasajeros/sem por sentido`} titulo="Demanda de la ruta" pasos={dem.pasos} />{r.lowCost ? ' · hay low cost' : ''}</div></td>
                    <td data-etiqueta="Avión">
                      <select aria-label={`Avión de ${r.nombre}`} value={rs.avion} onChange={(ev) => accion({ tipo: 'rutaAerea', ruta: rs.id, avion: ev.target.value }, false)}>
                        {D.vehiculos.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
                      </select>
                    </td>
                    <td data-etiqueta="Vuelos/sem"><PasoNumero etiqueta={`frecuencias de ${r.nombre}`} valor={rs.frecuencias} min={1} max={60} onCambio={(n) => accion({ tipo: 'rutaAerea', ruta: rs.id, frecuencias: n })} />{s.cancelados > 0 ? <span className="estado aviso"> {s.cancelados} cancelados</span> : null}</td>
                    <td data-etiqueta="Ocupación" className="n"><span className={`estado ${rs.ocupacion < 0.7 ? 'aviso' : 'bien'}`}>{formatoPorcentaje(rs.ocupacion, 0)}</span></td>
                    <td data-etiqueta="Pasajeros/sem" className="n">{formatoNumero(s.pasajeros, 0)}</td>
                    <td data-etiqueta="Tarifa" className="n">{formatoMoneda(s.tarifaMedia > 0 ? s.tarifaMedia : Math.round(tarifaRuta(p, e, r) * rs.precio), moneda)}</td>
                    <td data-etiqueta="Tu precio">
                      <div className="fila" style={{ flexWrap: 'nowrap' }}>
                        <button className="boton chico" aria-label="Bajar precio" disabled={rs.precio <= 0.6} onClick={() => accion({ tipo: 'rutaAerea', ruta: rs.id, precio: Math.round((rs.precio - 0.05) * 100) / 100 })}>−</button>
                        <span className="chico">{formatoPorcentaje(rs.precio, 0)}</span>
                        <button className="boton chico" aria-label="Subir precio" disabled={rs.precio >= 1.6} onClick={() => accion({ tipo: 'rutaAerea', ruta: rs.id, precio: Math.round((rs.precio + 0.05) * 100) / 100 })}>+</button>
                      </div>
                    </td>
                    <td><button className="boton chico" onClick={() => accion({ tipo: 'cerrarRutaAerea', ruta: rs.id }, false)}>Dejar</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {elegida && (
          <>
            <h3>Abrir una ruta</h3>
            <div className="grilla tres">
              <label className="campo">
                <span>Ruta</span>
                <select value={elegida.id} onChange={(ev) => setNueva({ ...nueva, ruta: ev.target.value })}>
                  {libres.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                </select>
              </label>
              <label className="campo">
                <span>Avión</span>
                <select value={nueva.avion} onChange={(ev) => setNueva({ ...nueva, avion: ev.target.value })}>
                  {D.vehiculos.map((v) => <option key={v.id} value={v.id}>{v.nombre} ({v.capacidad} asientos)</option>)}
                </select>
              </label>
              <div className="campo">
                <span>Vuelos por semana (ida y vuelta)</span>
                <PasoNumero etiqueta="frecuencias de la ruta nueva" valor={nueva.frecuencias} min={1} max={60} onCambio={(n) => setNueva({ ...nueva, frecuencias: n })} />
              </div>
            </div>
            <p className="secundario muychico">
              {formatoNumero(elegida.horas, 1)} h por tramo: {nueva.frecuencias} vuelos piden {formatoNumero(nueva.frecuencias * 2 * elegida.horas, 0)} horas por semana (un {vehiculoDatos(e, nueva.avion).nombre.toLowerCase()} vuela unas {formatoNumero(horasDe(e, nueva.avion), 0)}).
            </p>
            <div className="fila">
              <button className="boton" onClick={() => accion({ tipo: 'abrirRutaAerea', ruta: elegida.id, avion: nueva.avion, frecuencias: nueva.frecuencias }, false)}>
                Abrir {elegida.nombre} ({formatoMoneda(Math.round(desdeUSD(p, e.pais, 30_000, 'servicios')), moneda)} de lanzamiento)
              </button>
            </div>
          </>
        )}
      </div>

      <div className="tarjeta pila">
        <h2><Termino id="certificadoAereo">Certificado de operador aéreo</Termino></h2>
        {o.certificado === 'propio' ? (
          <p className="chico"><span className="estado bien">Propio</span> Podés tener aviones en leasing o comprados y volarlos con tu gente (Equipo: tripulaciones y mantenimiento).</p>
        ) : o.certificado === 'tramite' ? (
          <p className="chico"><span className="estado aviso">En trámite</span> Faltan unas {o.semanasCertificado} semanas. Mientras tanto seguís con aviones alquilados con tripulación.</p>
        ) : (
          <>
            <p className="chico">Hoy volás con aviones <Termino id="acmi">alquilados con tripulación</Termino>: caro por hora, pero sin trámites. Con certificado propio cada hora sale mucho más barata, a cambio de pilotos, técnicos y manuales propios.</p>
            <div className="fila">
              <button className="boton" onClick={() => accion({ tipo: 'certificado' }, false)}>
                Empezar el trámite ({formatoMoneda(deUSD(p, e.pais, C.costoUSD[e.pais] * 0.6), moneda)} ahora, unas {C.semanas[e.pais]} semanas)
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
