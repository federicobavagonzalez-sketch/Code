// Restaurante: la carta (ingeniería de menú), los locales (horarios, turnos, delivery),
// proveedores, apertura de locales y cocina central.

import { Fragment, useState } from 'react';
import { PAISES } from '../../datos/paises';
import { RUBRO_RESTAURANTE } from '../../datos/rubros/restaurante';
import { ciudad, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import { costoObraEstimado, economiaCarta } from '../../motor/familias/gastronomia';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoGastronomia } from '../../motor/tipos';
import { CampoMoneda, Interruptor, Metricas, PasoNumero, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const D = RUBRO_RESTAURANTE;
const CLASE: Record<string, { nombre: string; tono: string; consejo: string }> = {
  estrella: { nombre: 'Estrella', tono: 'bien', consejo: 'Se vende mucho y deja mucho. Cuidalo.' },
  caballo: { nombre: 'Caballito', tono: 'aviso', consejo: 'Se vende mucho pero deja poco: probá subirle un poco el precio.' },
  rompecabezas: { nombre: 'Rompecabezas', tono: 'aviso', consejo: 'Deja mucho pero se pide poco: bajale algo el precio o promocionalo.' },
  perro: { nombre: 'Perro', tono: 'alerta', consejo: 'Ni se vende ni deja: candidato a salir de la carta.' },
  inactivo: { nombre: 'Fuera de carta', tono: '', consejo: '' },
};
const CATEGORIA: Record<string, string> = { entrada: 'Entradas', principal: 'Principales', postre: 'Postres', bebida: 'Bebidas', vino: 'Vinos' };

export function OperacionGastronomia({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoGastronomia;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const econ = economiaCarta(p, e, o);
  const [nuevo, setNuevo] = useState({ ciudadId: e.ciudad, ubicacion: 'barrio', mesas: 60, reciclado: true });
  const costoNuevo = costoObraEstimado(p, e, nuevo.mesas, nuevo.reciclado);

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Cubiertos por mes"
            descripcion="Personas atendidas en todos los locales."
            etiquetas={etiquetas}
            series={[{ id: 'c', nombre: 'Cubiertos', valores: cierres.map((c) => c.indicadores.cubiertos ?? 0) }]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Costo de comida sobre ventas"
            descripcion="Lo sano en un restaurante: entre 28% y 35%."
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
            Ticket por persona: <Valor texto={formatoMoneda(econ.ticket, moneda)} titulo="Ticket por persona" termino="ticket" pasos={econ.pasos} /> · comida por persona: {formatoMoneda(econ.costo, moneda)} ({formatoPorcentaje(econ.ticket > 0 ? econ.costo / econ.ticket : 0, 0)})
          </span>
        </div>
        <p className="secundario chico" style={{ marginBottom: 8 }}>
          <Termino id="ingenieriaMenu">Ingeniería de menú</Termino>: cada plato según lo que se vende y lo que deja. Con muchos platos la cocina desperdicia más (hoy {formatoPorcentaje(econ.desperdicio, 1)}).
        </p>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>Plato</th>
                <th className="n">Precio</th>
                <th className="n">Costo</th>
                <th className="n">% costo</th>
                <th className="n">Deja</th>
                <th className="n">Pedidos c/100</th>
                <th>Clase</th>
                <th>En carta</th>
              </tr>
            </thead>
            <tbody>
              {(['entrada', 'principal', 'postre', 'bebida', 'vino'] as const).map((cat) => (
                <Fragment key={cat}>{filasCategoria(cat)}</Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <div className="fila" style={{ marginTop: 10 }}>
          <span className="chico fuerte">Ajustar toda la carta:</span>
          {[0.95, 1.05, 1.1].map((f) => (
            <button key={f} className="boton chico" onClick={() => accion({ tipo: 'carta', factor: f }, false)}>{f < 1 ? '−5%' : `+${Math.round((f - 1) * 100)}%`}</button>
          ))}
        </div>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Menú del día y cubierto</h2>
          <label className="campo"><span>Precio del menú del día (almuerzo)</span><CampoMoneda valor={o.precioMenuDelDia} moneda={moneda} onCambio={(c) => accion({ tipo: 'menuDelDia', precio: c }, false)} /></label>
          <label className="campo"><span>Cubierto (cargo por persona)</span><CampoMoneda valor={o.cubierto} moneda={moneda} onCambio={(c) => accion({ tipo: 'cubierto', monto: c }, false)} /></label>
          <p className="secundario muychico">El menú del día llena el almuerzo con un ticket más bajo. El cubierto suma por persona, pero un cubierto caro molesta.</p>
        </div>
        <div className="tarjeta pila">
          <h2>Proveedores</h2>
          <label className="campo">
            <span>Calidad de la mercadería</span>
            <Segmentado
              opciones={[{ id: 'economico', nombre: 'Económica (−14%)' }, { id: 'estandar', nombre: 'Estándar' }, { id: 'premium', nombre: 'Premium (+22%)' }]}
              valor={o.proveedores}
              onCambio={(v) => accion({ tipo: 'proveedores', nivel: v }, false)}
            />
          </label>
          <label className="campo">
            <span>Plazo de pago a proveedores</span>
            <Segmentado opciones={[7, 15, 30].map((x) => ({ id: x, nombre: `${x} días` }))} valor={o.plazoProveedores} onCambio={(v) => accion({ tipo: 'proveedores', plazo: v }, false)} />
          </label>
          <p className="secundario muychico">Mercadería más barata baja la calidad de la comida (y las reseñas). Pagar a más días alivia la caja, pero el proveedor cobra un poco más.</p>
          <p className="chico">Precio de los ingredientes respecto de cuando abriste: <b>{formatoPorcentaje(o.indiceIngredientes - 1, 0)}</b> por encima de la inflación general.</p>
        </div>
      </div>

      {o.locales.map((l) => (
        <div className="tarjeta" key={l.id}>
          <div className="cabecera">
            <h2>{l.nombre}</h2>
            <span className={`estado ${l.estado === 'abierto' && l.clausura <= 0 ? 'bien' : 'aviso'}`}>
              {l.estado === 'abierto' ? (l.clausura > 0 ? `Cerrado por ${l.clausura} semanas` : 'Abierto') : l.estado === 'enObra' ? `En obra: faltan ${l.semanasRestantes} semanas` : `Habilitación: faltan ${l.semanasRestantes} semanas`}
            </span>
          </div>
          <p className="secundario chico">
            {ciudad(e.pais, l.ciudadId).nombre} · {D.ubicaciones.find((u) => u.id === l.ubicacion)?.nombre} · {l.mesas} lugares · alquiler {formatoMoneda(l.alquilerMensual, moneda)}/mes{l.alquilerPorcentaje > 0 ? ` + ${formatoPorcentaje(l.alquilerPorcentaje, 0)} de las ventas` : ''} · contrato: renueva en {l.semanasParaRenovar} semanas
          </p>
          {l.estado === 'abierto' && (
            <p className="chico" style={{ marginTop: 6 }}>
              Última semana: <b>{formatoNumero(l.semana.cubiertos)}</b> cubiertos ({formatoNumero(l.semana.cubiertosAlmuerzo)} almuerzo, {formatoNumero(l.semana.cubiertosCena)} cena) · ocupación <b>{formatoPorcentaje(l.semana.ocupacion, 0)}</b> · se fueron sin lugar {formatoNumero(l.semana.perdidos)} · delivery {formatoNumero(l.semana.delivery)} · reseñas <b>{formatoNumero(l.resenas.promedio, 1)} ★</b> · ambientación {formatoNumero(l.ambientacion, 0)}/100
            </p>
          )}
          <div className="grilla tres" style={{ marginTop: 10 }}>
            <label className="campo">
              <span>Horario</span>
              <Segmentado opciones={[{ id: 'cena', nombre: 'Solo cena' }, { id: 'almuerzoYCena', nombre: 'Almuerzo y cena' }]} valor={l.horario} onCambio={(v) => accion({ tipo: 'local', localId: l.id, horario: v }, false)} />
            </label>
            <label className="campo">
              <span>Días por semana</span>
              <Segmentado opciones={[{ id: 6, nombre: '6 días' }, { id: 7, nombre: 'Todos los días' }]} valor={l.dias} onCambio={(v) => accion({ tipo: 'local', localId: l.id, dias: v }, false)} />
            </label>
            <div className="pila">
              <Interruptor valor={l.delivery} onCambio={(v) => accion({ tipo: 'local', localId: l.id, delivery: v }, false)}>Delivery por apps (comisión {formatoPorcentaje(o.apps.comision, 0)})</Interruptor>
              <Interruptor valor={l.menuDelDia} onCambio={(v) => accion({ tipo: 'local', localId: l.id, menuDelDia: v }, false)}>Menú del día al mediodía</Interruptor>
            </div>
          </div>
          <div className="grilla tres" style={{ marginTop: 10 }}>
            <div className="pila">
              <Interruptor valor={l.dotacionAuto} onCambio={(v) => accion({ tipo: 'local', localId: l.id, dotacionAuto: v }, false)}>El encargado ajusta el personal según la demanda</Interruptor>
              <p className="secundario muychico">Demanda del turno más cargado: ~{formatoNumero(l.demandaTurno, 0)} cubiertos.</p>
            </div>
            <div>
              <h3>Cocineros por turno</h3>
              <div style={{ marginTop: 6 }}><PasoNumero etiqueta="cocineros" valor={l.cocinerosPorTurno} min={1} max={30} onCambio={(n) => accion({ tipo: 'local', localId: l.id, cocineros: n })} /></div>
            </div>
            <div>
              <h3>Mozos por turno</h3>
              <div style={{ marginTop: 6 }}><PasoNumero etiqueta="mozos" valor={l.mozosPorTurno} min={1} max={40} onCambio={(n) => accion({ tipo: 'local', localId: l.id, mozos: n })} /></div>
            </div>
          </div>
          {l.estado === 'abierto' && (
            <div className="fila" style={{ marginTop: 10 }}>
              <button className="boton chico" onClick={() => { if (confirm('¿Remodelar el local? Cierra 2 semanas y se paga en cuotas.')) accion({ tipo: 'remodelar', localId: l.id }, false); }}>Remodelar</button>
              <span className="secundario muychico">La ambientación se gasta con el tiempo y baja las reseñas.</span>
              {l.ebitdaMeses.length > 0 && (
                <span className="chico" style={{ marginLeft: 'auto' }}>
                  Lo que dejó el local el último mes (EBITDA): <b className={l.ebitdaMeses[l.ebitdaMeses.length - 1] < 0 ? 'neg' : ''} style={{ whiteSpace: 'nowrap' }}>{formatoMonedaCorto(l.ebitdaMeses[l.ebitdaMeses.length - 1], moneda)}</b>
                </span>
              )}
            </div>
          )}
        </div>
      ))}

      <div className="grilla dos">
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
          <label className="campo">
            <span>Lugares (sillas): {nuevo.mesas}</span>
            <input type="range" min={24} max={160} step={4} value={nuevo.mesas} onChange={(ev) => setNuevo({ ...nuevo, mesas: Number(ev.target.value) })} />
          </label>
          <Interruptor valor={nuevo.reciclado} onCambio={(v) => setNuevo({ ...nuevo, reciclado: v })}>
            <Termino id="reciclado">Local reciclado</Termino> (ya fue restaurante: más barato y rápido)
          </Interruptor>
          <p className="chico">Obra estimada: <b>{formatoMoneda(costoNuevo, moneda)}</b> + IVA, en cuotas. Necesitás el 40% más un depósito de alquiler en caja.</p>
          <button className="boton" onClick={() => { if (confirm('¿Empezar la obra de un local nuevo?')) accion({ tipo: 'abrirLocal', ...nuevo }, false); }}>Empezar la obra</button>
        </div>
        <div className="tarjeta pila">
          <h2>Cocina central</h2>
          {o.cocinaCentral.estado === 'no' && (
            <>
              <p className="secundario chico">Con dos o más locales, una cocina central prepara todo junto: comida 8% más barata, menos desperdicio y sabor parejo en todos los locales.</p>
              <button className="boton" disabled={o.locales.length < 2} onClick={() => accion({ tipo: 'cocinaCentral' }, false)}>Construir cocina central</button>
              {o.locales.length < 2 && <p className="secundario muychico">Disponible desde el segundo local.</p>}
            </>
          )}
          {o.cocinaCentral.estado === 'enObra' && <p>En obra: faltan {o.cocinaCentral.semanasRestantes} semanas.</p>}
          {o.cocinaCentral.estado === 'operando' && <p><span className="estado bien">Funcionando</span></p>}
        </div>
      </div>
    </div>
  );

  function filasCategoria(cat: 'entrada' | 'principal' | 'postre' | 'bebida' | 'vino') {
    const filas = econ.filas.filter((f) => f.categoria === cat);
    if (filas.length === 0) return null;
    return (
      <>
        <tr className="sub"><td colSpan={8}>{CATEGORIA[cat]}</td></tr>
        {filas.map((f) => {
          const c = CLASE[f.clase];
          return (
            <tr key={f.id} className={f.activo ? '' : 'inactivo'}>
              <td className="fuerte-movil">{f.nombre}</td>
              <td className="n" data-etiqueta="Precio">
                <div className="celda-campo">
                  <CampoMoneda valor={f.precio} moneda={moneda} etiqueta={`Precio de ${f.nombre}`} onCambio={(v) => accion({ tipo: 'plato', platoId: f.id, precio: v }, false)} />
                </div>
              </td>
              <td className="n" data-etiqueta="Costo">{formatoMoneda(f.costo, moneda)}</td>
              <td className="n" data-etiqueta="% costo">{f.activo ? formatoPorcentaje(f.porcentajeCosto, 0) : '—'}</td>
              <td className="n" data-etiqueta="Deja">{f.activo ? formatoMoneda(f.margen, moneda) : '—'}</td>
              <td className="n" data-etiqueta="Pedidos cada 100">{f.activo ? formatoNumero(f.pedidosCada100, 0) : '—'}</td>
              <td title={c.consejo} data-etiqueta="Clase">{c.tono ? <span className={`estado ${c.tono}`}>{c.nombre}</span> : <span className="secundario chico">{c.nombre}</span>}</td>
              <td data-etiqueta="En carta" className="segundo-movil">
                <input type="checkbox" aria-label={`${f.nombre} en la carta`} checked={f.activo} onChange={(ev) => accion({ tipo: 'plato', platoId: f.id, activo: ev.target.checked }, false)} />
              </td>
            </tr>
          );
        })}
      </>
    );
  }
}
