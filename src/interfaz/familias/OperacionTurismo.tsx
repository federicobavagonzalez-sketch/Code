// Turismo: el hotel (temporadas, tarifas, canales de venta, estado de las habitaciones) y la agencia de viajes
// (paquetes, márgenes, cupos, cuándo se les paga a los proveedores y la plata de los pasajeros).

import { useState } from 'react';
import { RUBRO_AGENCIA_VIAJES } from '../../datos/rubros/agencia-viajes';
import { RUBRO_HOTEL } from '../../datos/rubros/hotel';
import { desdeUSD, fechaDe, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  alquilerHotel, costoCupo, costoEquipamiento, costoPaquete, costoRenovacion, demandaHotelExplicada, demandaPaquetesExplicada, destino, destinosDe,
  dolarReal, esHotel, mesDeSemana, paquete, precioEdificio, precioPaquete, tarifaReferencia, temporadaDe,
} from '../../motor/familias/turismo';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoTurismo, HotelTur } from '../../motor/tipos';
import { CampoMoneda, Interruptor, Metricas, PasoNumero, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MESES_LARGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const COLOR_TEMP = { alta: '#2f9e44', media: '#e0a030', baja: '#94a3b8' };

export function OperacionTurismo({ e }: { e: Empresa }) {
  return esHotel(e) ? <OperacionHotel e={e} /> : <OperacionAgencia e={e} />;
}

// ---------------- Hotel ----------------

function OperacionHotel({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoTurismo;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const destinos = destinosDe(e.pais);
  const [nuevo, setNuevo] = useState({ destinoId: destinos[0]?.id ?? '', habitaciones: 40, propio: false });
  const dn = destino(nuevo.destinoId);
  const equipN = costoEquipamiento(p, e, nuevo.habitaciones, nuevo.propio);
  const edifN = nuevo.propio ? precioEdificio(p, e, dn, nuevo.habitaciones) : 0;
  const alqN = nuevo.propio ? 0 : alquilerHotel(p, e, dn, nuevo.habitaciones);

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Ocupación por mes"
            descripcion="Noches vendidas sobre las disponibles. Sube y baja con la temporada."
            etiquetas={etiquetas}
            series={[{ id: 'o', nombre: 'Ocupación', valores: cierres.map((c) => (c.indicadores.ocupacion != null ? (c.indicadores.ocupacion as number) * 100 : null)) }]}
            formato={(v) => `${formatoNumero(v, 0)}%`}
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Tarifa promedio e ingreso por habitación (en dólares)"
            descripcion="RevPAR = tarifa × ocupación: el número que mira la industria."
            etiquetas={etiquetas}
            series={[
              { id: 'a', nombre: 'Tarifa promedio (ADR)', valores: cierres.map((c) => c.indicadores.adrUSD ?? null) },
              { id: 'r', nombre: 'RevPAR', valores: cierres.map((c) => c.indicadores.revparUSD ?? null) },
            ]}
            formato={(v) => `US$ ${formatoNumero(v, 0)}`}
          />
        </div>
      </div>

      {o.hoteles.map((h) => <TarjetaHotel key={h.id} e={e} h={h} accion={accion} />)}

      <div className="tarjeta pila">
        <h2>Abrir otro hotel</h2>
        <p className="secundario chico">Un segundo destino reparte el riesgo de la temporada: si uno es de playa (lleno en verano), el otro puede ser de ciudad o de esquí.</p>
        <div className="grilla tres">
          <label className="campo">
            <span>Destino</span>
            <select value={nuevo.destinoId} onChange={(ev) => setNuevo({ ...nuevo, destinoId: ev.target.value })}>
              {destinos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </select>
          </label>
          <div className="campo">
            <span>Habitaciones</span>
            <div className="fila">
              {[20, 40, 80, 150].map((n) => <button key={n} className={`boton chico ${nuevo.habitaciones === n ? 'primario' : ''}`} onClick={() => setNuevo({ ...nuevo, habitaciones: n })}>{n}</button>)}
            </div>
          </div>
          <label className="campo">
            <span>El edificio</span>
            <Segmentado opciones={[{ id: 'alquilado', nombre: 'Alquilarlo' }, { id: 'propio', nombre: 'Comprarlo' }]} valor={nuevo.propio ? 'propio' : 'alquilado'} onCambio={(v) => setNuevo({ ...nuevo, propio: v === 'propio' })} />
          </label>
        </div>
        <p className="secundario muychico">{dn.descripcion}</p>
        <p className="chico">
          {nuevo.propio ? <>Edificio: <b>{formatoMoneda(edifN, moneda)}</b> (40% ahora y el resto en 24 cuotas) · </> : <>Alquiler: <b>{formatoMoneda(alqN, moneda)}</b> por mes (2 meses de depósito) · </>}
          {nuevo.propio ? 'Equipamiento' : 'Adecuación'}: <b>{formatoMoneda(equipN, moneda)}</b> (35% ahora) · tarifa de la zona en temporada media: {formatoMoneda(tarifaReferencia(p, e, dn, 'media'), moneda)}
        </p>
        <div className="fila">
          <button className="boton primario" onClick={() => accion({ tipo: 'abrirHotel', destinoId: nuevo.destinoId, habitaciones: nuevo.habitaciones, propio: nuevo.propio }, false)}>Abrir hotel en {dn.nombre}</button>
        </div>
      </div>
    </div>
  );
}

function TarjetaHotel({ e, h, accion }: { e: Empresa; h: HotelTur; accion: (a: Record<string, unknown>, silencioso?: boolean) => void }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoTurismo;
  const moneda = monedaDe(e.pais);
  const d = destino(h.destinoId);
  const f = fechaDe(p);
  const temp = temporadaDe(d, f.mes);
  const dem = demandaHotelExplicada(p, e, h);
  const comOta = RUBRO_HOTEL.comisionOTA[e.pais] + o.comisionOTAExtra;
  const ultimoEbitda = h.ebitdaMeses[h.ebitdaMeses.length - 1];
  const estadoTxt = h.estado !== 'abierto' ? `Preparando: abre en ${h.semanasRestantes} semanas` : h.clausura > 0 ? `Cerrado por ${h.clausura} semanas` : h.enRenovacion > 0 ? `Abierto (${h.enRenovacion} habitaciones en renovación)` : 'Abierto';
  return (
    <div className="tarjeta pila">
      <div className="cabecera">
        <h2>{h.nombre}</h2>
        <span className={`estado ${h.estado === 'abierto' && h.clausura <= 0 ? 'bien' : 'aviso'}`}>{estadoTxt}</span>
      </div>
      <p className="secundario chico">
        {d.nombre} · {h.habitaciones} habitaciones · {RUBRO_HOTEL.ajusteSegmento[e.segmento].estrellas} estrellas · {h.propio ? 'edificio propio' : `alquiler ${formatoMoneda(h.alquilerMensual, moneda)}/mes`} · {formatoPorcentaje(d.extranjeros, 0)} de extranjeros, {formatoPorcentaje(d.negocios, 0)} por trabajo
      </p>

      <div>
        <h3>La temporada en {d.nombre}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 3, marginTop: 6 }} aria-label="Ocupación típica por mes">
          {d.ocupacion.map((oc, i) => {
            const t = temporadaDe(d, i);
            return (
              <div key={i} title={`${MESES_LARGO[i]}: los hoteles parecidos llenan ${formatoPorcentaje(oc, 0)} (temporada ${t})`} style={{ textAlign: 'center', fontSize: 11 }}>
                <div style={{ height: 40, display: 'flex', alignItems: 'flex-end' }}>
                  <div style={{ width: '100%', height: `${Math.round(oc * 100)}%`, background: COLOR_TEMP[t], opacity: i === f.mes ? 1 : 0.55, borderRadius: '3px 3px 0 0' }} />
                </div>
                <div style={{ fontWeight: i === f.mes ? 700 : 400 }}>{MESES[i]}</div>
              </div>
            );
          })}
        </div>
        <p className="secundario muychico" style={{ marginTop: 4 }}>Barras: ocupación típica de los hoteles parecidos. Verde = temporada alta, naranja = media, gris = baja. Este mes: <b>{temp}</b>.</p>
      </div>

      {h.estado === 'abierto' && (
        <p className="chico">
          Última semana: <b>{formatoNumero(h.semana.vendidas)}</b> noches de {formatoNumero(h.semana.disponibles)} (<b>{formatoPorcentaje(h.semana.ocupacion, 0)}</b>) · directas {formatoNumero(h.semana.directas)}, agencias online {formatoNumero(h.semana.ota)}, mayoristas {formatoNumero(h.semana.mayoristas)} · sin lugar {formatoNumero(h.semana.rechazadas)} · tarifa cobrada {formatoMoneda(h.semana.tarifa, moneda)} ·{' '}
          <Valor texto={`demanda esperada ${formatoNumero(dem.noches, 0)} noches`} titulo="De dónde sale la demanda" termino="ocupacionHotel" pasos={dem.pasos} />
        </p>
      )}

      <div>
        <h3>Tarifas por noche</h3>
        <div className="grilla tres" style={{ marginTop: 6 }}>
          {(['alta', 'media', 'baja'] as const).map((t) => (
            <label className="campo" key={t}>
              <span>Temporada {t} <span className="secundario muychico">(la zona: {formatoMoneda(tarifaReferencia(p, e, d, t), moneda)})</span></span>
              <CampoMoneda valor={h.tarifas[t]} moneda={moneda} onCambio={(c) => accion({ tipo: 'tarifas', hotelId: h.id, [t]: c }, false)} />
            </label>
          ))}
        </div>
        <div className="fila" style={{ marginTop: 8 }}>
          <span className="chico fuerte">Todas las tarifas:</span>
          {[0.95, 1.05, 1.1].map((x) => (
            <button key={x} className="boton chico" onClick={() => accion({ tipo: 'tarifasFactor', hotelId: h.id, factor: x }, false)}>{x < 1 ? '−5%' : `+${Math.round((x - 1) * 100)}%`}</button>
          ))}
        </div>
      </div>

      <div className="grilla dos">
        <div className="pila">
          <Interruptor valor={h.precioDinamico} onCambio={(v) => accion({ tipo: 'hotel', hotelId: h.id, precioDinamico: v }, false)}>
            <Termino id="precioDinamico">Precio dinámico</Termino>: subir cuando viene lleno, bajar cuando viene flojo
          </Interruptor>
          <Interruptor valor={h.ota} onCambio={(v) => accion({ tipo: 'hotel', hotelId: h.id, ota: v }, false)}>
            Vender por <Termino id="ota">agencias online</Termino> (se quedan con {formatoPorcentaje(comOta, 0)})
          </Interruptor>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 24px' }}>
            <Interruptor valor={h.desayuno} onCambio={(v) => accion({ tipo: 'hotel', hotelId: h.id, desayuno: v }, false)}>Desayuno incluido</Interruptor>
            <Interruptor valor={h.restaurante} onCambio={(v) => accion({ tipo: 'hotel', hotelId: h.id, restaurante: v }, false)}>Restaurante y bar</Interruptor>
          </div>
        </div>
        <div className="pila">
          <label className="campo">
            <span>Habitaciones para <Termino id="mayorista">mayoristas</Termino> (pagan {formatoPorcentaje(RUBRO_HOTEL.mayoristas.descuento, 0)} menos, a {RUBRO_HOTEL.mayoristas.plazoSemanas} semanas)</span>
            <Segmentado opciones={[0, 0.1, 0.2, 0.3].map((x) => ({ id: x, nombre: formatoPorcentaje(x, 0) }))} valor={Math.round(h.cupoMayoristas * 10) / 10} onCambio={(v) => accion({ tipo: 'hotel', hotelId: h.id, cupoMayoristas: v }, false)} />
          </label>
          <p className="secundario muychico">
            Sin agencias online te ve muy poca gente: solo los que te conocen (hoy reserva directo el {formatoPorcentaje(h.directo, 0)}). Los mayoristas llenan en temporada baja, pero en la alta ocupan lugar que podrías vender más caro.
          </p>
        </div>
      </div>

      {h.estado === 'abierto' && (
        <div className="fila">
          <span className="chico">Estado de las habitaciones: <b className={h.estadoHabitaciones < 50 ? 'neg' : ''}>{formatoNumero(h.estadoHabitaciones, 0)}/100</b> · reseñas <b>{formatoNumero(h.resenas.promedio, 1)} ★</b> ({formatoNumero(h.resenas.cantidad)})</span>
          {[0.25, 0.5, 1].map((x) => {
            const n = Math.max(1, Math.round(h.habitaciones * x));
            return (
              <button key={x} className="boton chico" disabled={h.enRenovacion > 0} onClick={() => { if (confirm(`¿Renovar ${n} habitaciones? Cuesta ${formatoMoneda(costoRenovacion(p, e, n), moneda)} (40% ahora) y quedan 6 semanas fuera de servicio.`)) accion({ tipo: 'renovar', hotelId: h.id, parte: x }, false); }}>
                Renovar {x === 1 ? 'todas' : formatoPorcentaje(x, 0)}
              </button>
            );
          })}
          {ultimoEbitda !== undefined && (
            <span className="chico" style={{ marginLeft: 'auto' }}>
              Lo que dejó el último mes (EBITDA): <b className={ultimoEbitda < 0 ? 'neg' : ''} style={{ whiteSpace: 'nowrap' }}>{formatoMonedaCorto(ultimoEbitda, moneda)}</b>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------- Agencia ----------------

function OperacionAgencia({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoTurismo;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const dem = demandaPaquetesExplicada(p, e);
  const activos = o.paquetes.filter((k) => k.activo);
  const [cupo, setCupo] = useState({ paqueteId: activos[0]?.id ?? o.paquetes[0]?.id ?? '', meses: 3, plazas: 20 });
  const dc = paquete(cupo.paqueteId);
  const mesCupo = mesDeSemana(p.semana + Math.round(cupo.meses * 4.33));
  const dr = dolarReal(p, e.pais);
  // Reservas por mes de viaje.
  const porMes = new Map<string, { pax: number; cobrado: number; pendientes: number; orden: number }>();
  for (const r of o.reservas) {
    const m = mesDeSemana(r.semanaViaje);
    const clave = `${MESES_LARGO[m.mes]}${r.semanaViaje - p.semana > 40 ? ' (del año que viene)' : ''}`;
    const x = porMes.get(clave) ?? { pax: 0, cobrado: 0, pendientes: 0, orden: m.desde };
    x.pax += r.pasajeros;
    x.cobrado += r.cobrado;
    x.pendientes += r.pasajerosPendientes;
    porMes.set(clave, x);
  }
  const meses = [...porMes.entries()].sort((a, b) => a[1].orden - b[1].orden);

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Pasajeros por mes"
            descripcion="Los que reservaron y los que viajaron (se cobra al reservar; la venta cuenta al viajar)."
            etiquetas={etiquetas}
            series={[
              { id: 'p', nombre: 'Reservaron', valores: cierres.map((c) => c.indicadores.pasajeros ?? 0) },
              { id: 'v', nombre: 'Viajaron', valores: cierres.map((c) => c.indicadores.viajaron ?? 0) },
            ]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Margen sobre lo que viajó"
            descripcion="Lo típico es 10% a 15%. Baja si el dólar sube antes de pagarles a los proveedores, o si se pierden cupos."
            etiquetas={etiquetas}
            series={[{ id: 'm', nombre: 'Margen', valores: cierres.map((c) => (c.indicadores.margen ? (c.indicadores.margen as number) * 100 : null)) }]}
            formato={(v) => `${formatoNumero(v, 1)}%`}
          />
        </div>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Paquetes</h2>
          {e.pais === 'AR' && <span className="secundario chico">Dólar real: <b>{formatoNumero(dr, 2)}</b> (1 = como al empezar). Con el dólar caro, viajar afuera se frena y lo nacional se llena.</span>}
        </div>
        <p className="secundario chico" style={{ marginBottom: 8 }}>
          El precio es lo que te cobran los proveedores más tu <Termino id="markup">margen</Termino>. La gente compara con otras agencias y con las online: con más margen ganás más por pasajero, pero vendés menos.
        </p>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>Paquete</th>
                <th>Se compra para</th>
                <th className="n">Pedidos/semana</th>
                <th className="n">Costo</th>
                <th className="n">Precio</th>
                <th className="n">Tu margen</th>
                <th>A la venta</th>
              </tr>
            </thead>
            <tbody>
              {o.paquetes.map((k) => {
                const d = paquete(k.id);
                const x = dem.find((y) => y.id === k.id);
                return (
                  <tr key={k.id}>
                    <td data-etiqueta="Paquete">
                      <b>{d.nombre}</b>
                      <div className="secundario muychico">{d.tipo === 'exterior' ? 'Al exterior: se paga en dólares' : 'Nacional'} · se compra {d.anticipacion} semanas antes</div>
                    </td>
                    <td data-etiqueta="Se compra para">{x ? <>{MESES_LARGO[x.mesViaje]}{x.pico ? <span className="estado aviso" style={{ marginLeft: 4 }}>temporada alta</span> : null}</> : '—'}</td>
                    <td data-etiqueta="Pedidos/semana" className="n">{x ? <Valor texto={formatoNumero(x.pedidos, 1)} titulo={`Demanda de ${d.nombre}`} pasos={x.pasos} /> : '—'}</td>
                    <td data-etiqueta="Costo" className="n">{formatoMoneda(costoPaquete(p, e, d), moneda)}</td>
                    <td data-etiqueta="Precio" className="n">{formatoMoneda(precioPaquete(p, e, d, k.margen), moneda)}</td>
                    <td data-etiqueta="Tu margen" className="n">
                      <div className="fila" style={{ justifyContent: 'flex-end', gap: 4, flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
                        <button className="boton chico" aria-label={`Bajar margen de ${d.nombre}`} onClick={() => accion({ tipo: 'paquete', paqueteId: k.id, margen: Math.max(0.02, k.margen - 0.01) })}>−</button>
                        <span style={{ minWidth: 38, textAlign: 'center' }}>{formatoPorcentaje(k.margen, 0)}</span>
                        <button className="boton chico" aria-label={`Subir margen de ${d.nombre}`} onClick={() => accion({ tipo: 'paquete', paqueteId: k.id, margen: k.margen + 0.01 })}>+</button>
                      </div>
                      <div className="secundario muychico">típico {formatoPorcentaje(d.margenTipico, 0)}</div>
                    </td>
                    <td data-etiqueta="A la venta"><Interruptor valor={k.activo} onCambio={(v) => accion({ tipo: 'paquete', paqueteId: k.id, activo: v }, false)}>{k.activo ? 'Sí' : 'No'}</Interruptor></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Cómo trabajás</h2>
          <label className="campo">
            <span>¿Cuándo les pagás a los proveedores?</span>
            <Segmentado opciones={[{ id: 'viaje', nombre: 'Cerca del viaje' }, { id: 'reserva', nombre: 'Al reservar' }]} valor={o.pagoAlReservar ? 'reserva' : 'viaje'} onCambio={(v) => accion({ tipo: 'agencia', pagoAlReservar: v === 'reserva' }, false)} />
          </label>
          <p className="secundario muychico">
            Cerca del viaje: la plata de los pasajeros queda en tu caja meses (te financia), pero si el dólar o los precios suben antes, el costo sube y tu margen se achica. Al reservar: sin sorpresas, pero sin esa plata.
          </p>
          <Interruptor valor={o.empresas} onCambio={(v) => accion({ tipo: 'agencia', empresas: v }, false)}>Viajes de empresas: cobrás {formatoMoneda(desdeUSD(p, e.pais, (RUBRO_AGENCIA_VIAJES.cargoEmpresaUSD ?? 35) * RUBRO_AGENCIA_VIAJES.ajusteSegmento[e.segmento].tarifa, 'servicios'), moneda)} por reserva y ocupan a tus agentes</Interruptor>
          <Interruptor valor={o.localCalle} onCambio={(v) => accion({ tipo: 'agencia', localCalle: v }, false)}>Local a la calle (te ve el que pasa; cuesta 3 veces más que una oficina)</Interruptor>
        </div>

        <div className="tarjeta pila">
          <h2>Comprar un <Termino id="cupo">cupo</Termino></h2>
          <p className="secundario muychico">Lugares garantizados (aéreo y hotel) para un mes de viaje, más baratos, que se pagan ahora. Lo que no vendas antes de que viajen, se pierde.</p>
          <div className="grilla dos">
            <label className="campo">
              <span>Paquete</span>
              <select value={cupo.paqueteId} onChange={(ev) => setCupo({ ...cupo, paqueteId: ev.target.value })}>
                {o.paquetes.map((k) => <option key={k.id} value={k.id}>{paquete(k.id).nombre}</option>)}
              </select>
            </label>
            <label className="campo">
              <span>Para viajar en</span>
              <select value={cupo.meses} onChange={(ev) => setCupo({ ...cupo, meses: Number(ev.target.value) })}>
                {Array.from({ length: 11 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{MESES_LARGO[mesDeSemana(p.semana + Math.round(m * 4.33)).mes]} ({m} {m === 1 ? 'mes' : 'meses'})</option>)}
              </select>
            </label>
          </div>
          <div className="fila">
            <span className="chico">Plazas:</span>
            {[10, 20, 50, 100].map((n) => <button key={n} className={`boton chico ${cupo.plazas === n ? 'primario' : ''}`} onClick={() => setCupo({ ...cupo, plazas: n })}>{n}</button>)}
            <PasoNumero etiqueta="plazas" valor={cupo.plazas} min={1} max={2000} onCambio={(n) => setCupo({ ...cupo, plazas: n })} />
          </div>
          <p className="chico">
            {cupo.plazas} plazas de {dc.nombre} para {MESES_LARGO[mesCupo.mes]} a {formatoMoneda(costoCupo(p, e, dc), moneda)} cada una (sin cupo: {formatoMoneda(costoPaquete(p, e, dc), moneda)}): <b>{formatoMoneda(costoCupo(p, e, dc) * cupo.plazas, moneda)}</b>
          </p>
          <div className="fila"><button className="boton primario" onClick={() => accion({ tipo: 'comprarCupo', paqueteId: cupo.paqueteId, mesesAdelante: cupo.meses, plazas: cupo.plazas }, false)}>Comprar cupo</button></div>
          {o.cupos.length > 0 && (
            <ul className="lista-simple chico">
              {o.cupos.map((c) => <li key={c.id}>{paquete(c.paqueteId).nombre}, {MESES_LARGO[mesDeSemana(c.semanaDesde).mes]}: vendidas {c.vendidas} de {c.plazas}</li>)}
            </ul>
          )}
        </div>
      </div>

      <div className="tarjeta">
        <h2>Viajes vendidos que todavía no salieron</h2>
        {meses.length === 0 ? <p className="secundario chico">Todavía no hay reservas.</p> : (
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Viajan en</th><th className="n">Pasajeros</th><th className="n">Cobrado</th><th className="n">Sin pagar al proveedor</th></tr></thead>
              <tbody>
                {meses.map(([k, x]) => (
                  <tr key={k}><td>{k}</td><td className="n">{formatoNumero(x.pax)}</td><td className="n">{formatoMoneda(x.cobrado, moneda)}</td><td className="n">{formatoNumero(x.pendientes)} pasajeros</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
