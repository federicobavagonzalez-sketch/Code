// Supermercado: la góndola (precio y margen de cada categoría), surtido, stock, horario, el plazo con
// los proveedores, ofertas y puntos, cada local con sus cajas y su seguridad, y la escala
// (marcas propias y centro de distribución).

import { useState } from 'react';
import { PAISES } from '../../datos/paises';
import { RUBRO_SUPERMERCADO } from '../../datos/rubros/supermercado';
import { ciudad, desdeUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import { alquilerSuper, costoObraSuper, dotacionSuper, economiaSuper, formatoSuper, HORARIO, necesarioAbrir, plazoMaximo, POLITICA_STOCK, recargoPlazo, SURTIDO, ubicacionSuper } from '../../motor/familias/comercio-super';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoSuper } from '../../motor/tipos';
import { Deslizador, Interruptor, Metricas, PasoNumero, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const D = RUBRO_SUPERMERCADO;
const SEGURIDAD = { nada: 'Nada', camaras: 'Cámaras', guardia: 'Cámaras y guardia' } as const;

export function OperacionSuper({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoSuper;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const econ = economiaSuper(p, e, o);
  const [nuevo, setNuevo] = useState({ ciudadId: e.ciudad, ubicacion: 'barrio', formato: 'almacen' });
  const fmtNuevo = formatoSuper(nuevo.formato);
  const ubNuevo = ubicacionSuper(nuevo.ubicacion);
  const obraNueva = costoObraSuper(p, e, fmtNuevo);
  const alquilerNuevo = alquilerSuper(p, e, nuevo.ciudadId, ubNuevo, fmtNuevo);
  const necesario = necesarioAbrir(p, e, nuevo.ciudadId, ubNuevo, fmtNuevo);
  const abiertos = o.locales.filter((l) => l.estado === 'abierto');
  const maxPlazo = plazoMaximo(e, e.primeraVenta === null ? 0 : p.semana - e.primeraVenta);
  const usd = (x: number, tipo: Parameters<typeof desdeUSD>[3] = 'servicios') => desdeUSD(p, e.pais, x, tipo);

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Compras por mes"
            descripcion="Cuántas veces pasó alguien por tus cajas, sumando todos los locales."
            etiquetas={etiquetas}
            series={[{ id: 'c', nombre: 'Compras', valores: cierres.map((c) => c.indicadores.compras ?? 0) }]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Margen bruto y mermas"
            descripcion="En un súper el margen es finito: cada punto de mermas se come buena parte de la ganancia."
            etiquetas={etiquetas}
            series={[
              { id: 'm', nombre: 'Margen bruto', valores: cierres.map((c) => ((c.indicadores.margen ?? 0) > 0 ? (c.indicadores.margen as number) * 100 : null)) },
              { id: 'k', nombre: 'Mermas', valores: cierres.map((c) => ((c.indicadores.margen ?? 0) > 0 ? (c.indicadores.mermas as number) * 100 : null)) },
            ]}
            formato={(v) => `${formatoNumero(v, 1)}%`}
          />
        </div>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>La góndola</h2>
          <span className="secundario chico">
            <Termino id="margenBruto">Margen bruto</Termino>: <Valor texto={formatoPorcentaje(econ.margen, 1)} titulo="Margen bruto de la góndola" termino="margenBruto" pasos={econ.pasos} /> · precio que percibe la gente: <b>{formatoNumero(econ.imagen * 100, 0)}</b> (100 = el promedio del barrio)
          </span>
        </div>
        <p className="secundario chico" style={{ marginBottom: 8 }}>
          El precio de cada categoría se compara con el de los súper de la zona (100 = igual). Las bebidas y los productos de marca se comparan mucho: si están caros, la gente cree que todo tu súper es caro. Los frescos dejan más margen, pero se tiran más.
        </p>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>Categoría</th>
                <th style={{ minWidth: 200 }}>Precio (100 = el barrio)</th>
                <th className="n">Margen</th>
                <th className="n">Parte de las ventas</th>
                <th className="n"><Termino id="mermas">Se tira</Termino></th>
                <th className="n"><Termino id="diasStock">Días de stock</Termino></th>
              </tr>
            </thead>
            <tbody>
              {econ.filas.map((f) => (
                <tr key={f.id}>
                  <td className="ancho">
                    <b>{f.nombre}</b>
                    <div className="secundario muychico">{f.descripcion}</div>
                  </td>
                  <td className="ancho">
                    <Deslizador etiqueta={`Precio de ${f.nombre}`} valor={o.precios[f.id] ?? 1} min={0.8} max={1.4} paso={0.01} texto={formatoNumero((o.precios[f.id] ?? 1) * 100, 0)} onCambio={(v) => accion({ tipo: 'precio', categoria: f.id, indice: v })} />
                  </td>
                  <td className="n" data-etiqueta="Margen">{formatoPorcentaje(f.margen, 1)}</td>
                  <td className="n" data-etiqueta="Parte de las ventas">{formatoPorcentaje(f.parte, 0)}</td>
                  <td className="n" data-etiqueta="Se tira">{formatoPorcentaje(f.merma, 1)}</td>
                  <td className="n" data-etiqueta="Días de stock">{formatoNumero(f.diasStock)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Surtido, stock y horario</h2>
          <label className="campo">
            <span>Surtido (cuántas marcas y variedades)</span>
            <Segmentado opciones={(Object.keys(SURTIDO) as (keyof typeof SURTIDO)[]).map((k) => ({ id: k, nombre: SURTIDO[k].nombre }))} valor={o.surtido} onCambio={(v) => accion({ tipo: 'surtido', valor: v }, false)} />
          </label>
          <p className="secundario muychico">Más surtido atrae a los que hacen la compra grande y sube la calidad, pero inmoviliza más plata en mercadería.</p>
          <label className="campo">
            <span>Stock en depósito</span>
            <Segmentado opciones={(Object.keys(POLITICA_STOCK) as (keyof typeof POLITICA_STOCK)[]).map((k) => ({ id: k, nombre: POLITICA_STOCK[k].nombre }))} valor={o.stockPolitica} onCambio={(v) => accion({ tipo: 'stock', valor: v }, false)} />
          </label>
          <p className="secundario muychico">Stock justo: menos plata parada, pero más <Termino id="quiebre">góndolas vacías</Termino>. Holgado: casi nunca falta nada, pero se vencen más frescos.</p>
          <label className="campo">
            <span>Horario</span>
            <Segmentado opciones={(Object.keys(HORARIO) as (keyof typeof HORARIO)[]).map((k) => ({ id: k, nombre: HORARIO[k].nombre }))} valor={o.horario} onCambio={(v) => accion({ tipo: 'horario', valor: v }, false)} />
          </label>
          <p className="secundario muychico">Abrir más horas vende un poco más y alivia la hora pico, pero hace falta más gente en todos los turnos.</p>
        </div>
        <div className="tarjeta pila">
          <h2><Termino id="plazoProveedores">Proveedores</Termino></h2>
          <label className="campo">
            <span>Les pagás a</span>
            <Segmentado opciones={[30, 45, 60].map((d) => ({ id: d, nombre: `${d} días` }))} valor={o.plazoProveedores} onCambio={(v) => accion({ tipo: 'plazo', dias: v }, false)} />
          </label>
          <p className="secundario muychico">
            A 45 días te cobran {formatoPorcentaje(recargoPlazo(p, e, 45), 1)} más caro y a 60, {formatoPorcentaje(recargoPlazo(p, e, 60), 1)} (lo que le cuesta la plata al proveedor: depende de las tasas del país); a cambio, la mercadería se vende antes de pagarla. Hoy te dan hasta {maxPlazo} días (se gana pagando bien: 45 con medio año vendiendo, 60 con un año).
          </p>
          {o.contadoSemanas > 0 && <p className="chico"><span className="estado aviso">Al contado</span> Un proveedor te exige pagar en el momento por {o.contadoSemanas} semanas más.</p>}
          <p className="chico">Precio de los proveedores respecto de cuando abriste: <b>{formatoPorcentaje(o.indiceProveedores - 1, 0)}</b> por encima de la inflación general.</p>
        </div>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Ofertas de la semana</h2>
          <Interruptor valor={o.ofertas.activa} onCambio={(v) => accion({ tipo: 'ofertas', activa: v }, false)}>Folleto con ofertas (una de cada diez cosas con descuento)</Interruptor>
          {o.ofertas.activa && (
            <Deslizador etiqueta="Descuento de las ofertas" valor={o.ofertas.descuento} min={0.05} max={0.4} paso={0.05} texto={formatoPorcentaje(o.ofertas.descuento, 0)} onCambio={(v) => accion({ tipo: 'ofertas', descuento: v })} />
          )}
          <p className="secundario muychico">Las ofertas hacen que la gente vea tu súper más barato y venga más; la mitad del descuento la ponen las marcas, la otra mitad sale de tu margen.</p>
        </div>
        <div className="tarjeta pila">
          <h2>Programa de puntos</h2>
          <Interruptor valor={o.puntos.activo} onCambio={(v) => accion({ tipo: 'puntos', activo: v }, false)}>Tarjeta de puntos para los clientes</Interruptor>
          <p className="secundario muychico">
            Le devolvés {formatoPorcentaje(D.puntos.costoVentas, 0)} de lo que compra en puntos y el sistema cuesta {formatoMoneda(usd(D.puntos.mensualUSD), moneda)} por mes. La gente vuelve más seguido, y el efecto tarda unos meses en notarse.
          </p>
        </div>
      </div>

      {o.locales.map((l) => {
        const fmt = formatoSuper(l.formato);
        const ub = ubicacionSuper(l.ubicacion);
        const s = l.semana;
        const dot = dotacionSuper(p, e, o, l);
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
              {ciudad(e.pais, l.ciudadId).nombre} · {fmt.nombre} ({formatoNumero(fmt.m2)} m², {fmt.cajas} cajas) · {ub.nombre} · alquiler {formatoMoneda(l.alquilerMensual, moneda)}/mes · contrato: renueva en {l.semanasParaRenovar} semanas
              {l.obrasEnLaCalle > 0 ? ` · obras en la calle por ${l.obrasEnLaCalle} semanas` : ''}
            </p>
            {l.estado === 'abierto' && (
              <p className="chico" style={{ marginTop: 6 }}>
                Última semana: vendió <b>{formatoMoneda(s.ventas, moneda)}</b> en {formatoNumero(s.compras)} compras (ticket {formatoMoneda(s.ticket, moneda)}) · te eligen {formatoPorcentaje(s.participacion, 0)} de los hogares de la zona · reseñas <b>{formatoNumero(l.resenas.promedio, 1)} ★</b> · mercadería {formatoMoneda(l.stock, moneda)}
              </p>
            )}
            {l.estado === 'abierto' && (
              <p className="chico" style={{ marginTop: 4 }}>
                <Termino id="horaPico">Hora pico</Termino>: llegan ~{formatoNumero(s.demandaPicoHora, 0)} compras por hora y las cajas pasan ~{formatoNumero(s.capacidadPicoHora, 0)} · fila de <b>{formatoNumero(s.esperaPico, 1)} minutos</b>
                {s.perdidos > 0 ? ` · ${formatoNumero(s.perdidos)} se fueron sin comprar` : ''}
                {saturado && <span className="estado aviso" style={{ marginLeft: 6 }}>Las cajas no dan abasto</span>}
                {s.quiebre > 0.05 && <span className="estado aviso" style={{ marginLeft: 6 }}>Góndolas vacías</span>}
              </p>
            )}
            <div className="grilla tres" style={{ marginTop: 10 }}>
              <div>
                <h3>Cajas en la hora pico</h3>
                <div style={{ marginTop: 6 }}><PasoNumero etiqueta="cajas abiertas" valor={l.cajasPico} min={1} max={fmt.cajas} onCambio={(n) => accion({ tipo: 'local', localId: l.id, cajasPico: n })} /></div>
                <Interruptor valor={l.cajasAuto} onCambio={(v) => accion({ tipo: 'local', localId: l.id, cajasAuto: v }, false)}>El encargado abre las cajas según la fila</Interruptor>
                <p className="secundario muychico" style={{ marginTop: 4 }}>Cada cajero pasa unas {D.comprasPorCajaHora} compras por hora. El resto del día queda la mitad.</p>
              </div>
              <div>
                <h3>Seguridad</h3>
                <div style={{ marginTop: 6 }}>
                  <Segmentado opciones={(Object.keys(SEGURIDAD) as (keyof typeof SEGURIDAD)[]).map((k) => ({ id: k, nombre: SEGURIDAD[k] }))} valor={l.seguridad} onCambio={(v) => accion({ tipo: 'local', localId: l.id, seguridad: v }, false)} />
                </div>
                <p className="secundario muychico" style={{ marginTop: 4 }}>
                  Cámaras: {formatoMoneda(usd(D.seguridad.camarasUSD * (fmt.id === 'super' ? 3 : 1)), moneda)} una vez y {formatoMoneda(usd(D.seguridad.camarasMensualUSD), moneda)}/mes. Guardia: {formatoMoneda(usd(D.seguridad.guardiaMensualUSD), moneda)}/mes. Sin nada, se roba más (sobre todo bebidas y limpieza).
                </p>
              </div>
              <div>
                <h3>La gente que necesita</h3>
                <p className="chico" style={{ marginTop: 6 }}>
                  Cajas {formatoNumero(dot.cajas, 1)} · repositores {formatoNumero(dot.reposicion, 1)} · frescos {formatoNumero(dot.frescos, 1)}
                </p>
                <p className="secundario muychico">Personas de jornada completa según lo que vende y el horario. Se contratan solas en Equipo; si faltan repositores, aparecen góndolas vacías.</p>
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

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2><Termino id="marcaPropia">Marcas propias</Termino></h2>
          {o.marcasPropias.estado === 'no' && (
            <>
              <p className="secundario chico">
                Una fábrica hace aceite, fideos y lavandina con tu nombre: {formatoPorcentaje(D.marcasPropias.ahorroCosto, 0)} más baratos de comprar y los vendés {formatoPorcentaje(D.marcasPropias.descuento, 0)} más baratos. Desarrollarlas cuesta {formatoMoneda(usd(D.marcasPropias.desarrolloUSD), moneda)} y {D.marcasPropias.semanas} semanas.
              </p>
              <button className="boton" disabled={abiertos.length < 3} onClick={() => accion({ tipo: 'marcasPropias' }, false)}>Desarrollar marcas propias</button>
              {abiertos.length < 3 && <p className="secundario muychico">Hace falta volumen: al menos tres locales abiertos (hoy {abiertos.length}).</p>}
            </>
          )}
          {o.marcasPropias.estado === 'desarrollando' && <p className="chico"><span className="estado aviso">En desarrollo</span> Faltan {o.marcasPropias.semanas} semanas.</p>}
          {o.marcasPropias.estado === 'si' && <p className="chico"><span className="estado bien">En góndola</span> Cerca de {formatoPorcentaje(D.marcasPropias.parte, 0)} del almacén y la limpieza que vendés es de tu marca.</p>}
        </div>
        <div className="tarjeta pila">
          <h2><Termino id="centroDistribucion">Centro de distribución</Termino></h2>
          {o.centro.estado === 'no' && (
            <>
              <p className="secundario chico">
                Un depósito que compra para todos los locales: la mercadería sale {formatoPorcentaje(D.centroDistribucion.ahorroCosto, 1)} más barata, se tiran menos frescos y hay menos faltantes. La obra cuesta {formatoMoneda(usd(D.centroDistribucion.obraUSD, 'obras'), moneda)} (30% al arrancar y el resto en cuotas), el alquiler {formatoMoneda(usd(D.centroDistribucion.alquilerUSD, 'alquileres'), moneda)}/mes y necesita {D.centroDistribucion.personas} personas más {formatoNumero(D.centroDistribucion.personasPorLocal, 1)} por local.
              </p>
              <button className="boton" disabled={abiertos.length < 3} onClick={() => { if (confirm('¿Empezar la obra del centro de distribución?')) accion({ tipo: 'centro' }, false); }}>Construir el centro</button>
              {abiertos.length < 3 && <p className="secundario muychico">Tiene sentido con al menos tres locales abiertos (hoy {abiertos.length}).</p>}
            </>
          )}
          {o.centro.estado === 'enObra' && <p className="chico"><span className="estado aviso">En obra</span> Faltan {o.centro.semanas} semanas.</p>}
          {o.centro.estado === 'si' && <p className="chico"><span className="estado bien">Funcionando</span> Compra y reparte para tus {abiertos.length} locales.</p>}
        </div>
      </div>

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
          <label className="campo">
            <span>Ubicación</span>
            <select value={nuevo.ubicacion} onChange={(ev) => setNuevo({ ...nuevo, ubicacion: ev.target.value })}>
              {D.ubicaciones.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
            </select>
          </label>
        </div>
        <p className="secundario chico">{fmtNuevo.descripcion} {ubNuevo.descripcion}</p>
        <p className="chico">
          Obra y equipamiento (góndolas, heladeras, cajas): <b>{formatoMoneda(obraNueva, moneda)}</b> + IVA, {fmtNuevo.semanasObra} semanas · alquiler {formatoMoneda(alquilerNuevo, moneda)}/mes. Necesitás en caja {formatoMoneda(necesario, moneda)} (anticipo de la obra, depósito y la mitad del primer pedido de mercadería).
        </p>
        <div className="fila">
          <button className="boton" disabled={e.libro.saldos.caja < necesario} onClick={() => { if (confirm('¿Empezar la obra de un local nuevo?')) accion({ tipo: 'abrirLocal', ...nuevo }, false); }}>Empezar la obra</button>
          {e.libro.saldos.caja < necesario && <span className="secundario chico">Te faltan {formatoMoneda(necesario - e.libro.saldos.caja, moneda)} en la caja de la empresa (podés pedir un préstamo o poner plata en Finanzas).</span>}
        </div>
      </div>
    </div>
  );
}
