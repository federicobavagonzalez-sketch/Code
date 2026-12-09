// Climatización: agenda y cuadrillas por sucursal, camionetas, stock de equipos importados,
// precios de instalación y service, contratos de mantenimiento y apertura de sucursales.

import { PAISES } from '../../datos/paises';
import { RUBRO_CLIMATIZACION } from '../../datos/rubros/climatizacion';
import { ciudad, desdeUSD, importadoUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoHogar } from '../../motor/tipos';
import { CampoMoneda, CampoNumero, Deslizador, Interruptor, Metricas, PasoNumero, Termino } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';
import { useState } from 'react';

const D = RUBRO_CLIMATIZACION;

export function OperacionHogar({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoHogar;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const pr = o.precios;
  const ref = (usd: number) => desdeUSD(p, e.pais, usd, 'servicios');
  const libres = PAISES[e.pais].ciudades.filter((c) => !o.sucursales.some((s) => s.ciudadId === c.id));
  const [nuevaCiudad, setNuevaCiudad] = useState(libres[0]?.id ?? '');
  const [pedido, setPedido] = useState(10);
  const enCamino = o.stock.pedidos.reduce((s, x) => s + x.cantidad, 0);

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Trabajos hechos por mes"
            descripcion="Instalaciones, services, urgencias y mantenimientos. Fijate la temporada."
            etiquetas={etiquetas}
            series={[{ id: 't', nombre: 'Trabajos', valores: cierres.map((c) => c.indicadores.trabajos ?? 0) }]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Contratos de mantenimiento activos"
            etiquetas={etiquetas}
            series={[{ id: 'c', nombre: 'Contratos', valores: cierres.map((c) => c.indicadores.contratos ?? 0) }]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
      </div>

      {o.sucursales.map((s) => {
        const c = ciudad(e.pais, s.ciudadId);
        const agenda = s.agenda.instalaciones + s.agenda.services + s.agenda.urgencias + s.agenda.mantenimientos;
        return (
          <div className="tarjeta" key={s.id}>
            <div className="cabecera">
              <h2>Sucursal {c.nombre}</h2>
              <span className={`estado ${s.estado === 'operando' ? 'bien' : 'aviso'}`}>{s.estado === 'operando' ? 'Operando' : `Habilitando: faltan ${s.semanasHabilitacion} semanas`}</span>
            </div>
            <div className="grilla tres">
              <div>
                <h3>Técnicos que querés tener</h3>
                <div className="fila" style={{ marginTop: 6 }}>
                  <PasoNumero etiqueta="técnicos" valor={s.tecnicosObjetivo} min={0} max={300} onCambio={(n) => accion({ tipo: 'sucursal', sucursalId: s.id, tecnicos: n })} />
                </div>
                <p className="secundario muychico" style={{ marginTop: 4 }}>Se buscan y contratan de a poco (tarda semanas). Los nuevos rinden menos y generan más reclamos.</p>
              </div>
              <div>
                <h3>Zonas que cubrís</h3>
                <div className="fila" style={{ marginTop: 6 }}>
                  <PasoNumero etiqueta="zonas" valor={s.zonas} min={1} max={c.zonas} onCambio={(n) => accion({ tipo: 'sucursal', sucursalId: s.id, zonas: n })} />
                  <span className="secundario chico">de {c.zonas}</span>
                </div>
                <p className="secundario muychico" style={{ marginTop: 4 }}>Más zonas: más clientes, pero más viaje entre trabajos (menos trabajos por técnico).</p>
              </div>
              <div>
                <h3>Camionetas</h3>
                <p className="chico" style={{ marginTop: 6 }}>{s.camionetasPropias} propias · {s.camionetasAlquiladas} alquiladas</p>
                <div className="fila" style={{ marginTop: 6, gap: 6 }}>
                  <button className="boton chico" onClick={() => accion({ tipo: 'camioneta', sucursalId: s.id, operacion: 'comprar' }, false)}>Comprar</button>
                  <button className="boton chico" onClick={() => accion({ tipo: 'camioneta', sucursalId: s.id, operacion: 'alquilar' }, false)}>Alquilar</button>
                  <button className="boton chico" disabled={s.camionetasAlquiladas <= 0} onClick={() => accion({ tipo: 'camioneta', sucursalId: s.id, operacion: 'devolver' }, false)}>Devolver</button>
                  <button className="boton chico" disabled={s.camionetasPropias <= 0} onClick={() => accion({ tipo: 'camioneta', sucursalId: s.id, operacion: 'vender' }, false)}>Vender</button>
                </div>
                <p className="secundario muychico" style={{ marginTop: 4 }}>Comprar: {formatoMoneda(importadoUSD(p, e.pais, D.costoCamionetaUSD), moneda)} (se amortiza en 5 años). Alquilar: {formatoMoneda(desdeUSD(p, e.pais, D.alquilerCamionetaUSD, 'servicios'), moneda)} por mes.</p>
              </div>
            </div>
            <p className="chico" style={{ marginTop: 10 }}>
              Agenda pendiente: <b>{formatoNumero(agenda)}</b> trabajos ({s.agenda.instalaciones} instalaciones, {s.agenda.services} services, {s.agenda.urgencias} urgencias, {s.agenda.mantenimientos} mantenimientos) · alquiler del taller {formatoMoneda(s.alquilerMensual, moneda)}/mes
            </p>
          </div>
        );
      })}

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Precios</h2>
          <p className="secundario chico">Referencia del mercado ({e.segmento}): mano de obra {formatoMoneda(ref(D.manoDeObra[e.segmento]), moneda)}, service {formatoMoneda(ref(D.serviceUSD), moneda)}, abono anual {formatoMoneda(ref(D.abonoAnualUSD), moneda)}.</p>
          <Deslizador etiqueta="Ganancia sobre el costo del equipo" valor={pr.margenEquipo} min={0} max={0.8} paso={0.02} texto={formatoPorcentaje(pr.margenEquipo, 0)} onCambio={(v) => accion({ tipo: 'precios', margenEquipo: v }, false)} />
          <div className="grilla dos">
            <label className="campo"><span>Mano de obra por instalación</span><CampoMoneda valor={pr.manoDeObra} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', manoDeObra: c }, false)} /></label>
            <label className="campo"><span>Visita / diagnóstico</span><CampoMoneda valor={pr.visita} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', visita: c }, false)} /></label>
            <label className="campo"><span>Service / reparación</span><CampoMoneda valor={pr.service} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', service: c }, false)} /></label>
            <label className="campo"><span>Abono anual de mantenimiento</span><CampoMoneda valor={pr.abonoAnual} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', abonoAnual: c }, false)} /></label>
            <label className="campo"><span>Garantía extendida</span><CampoMoneda valor={pr.garantiaExtendida} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', garantiaExtendida: c }, false)} /></label>
          </div>
          <Deslizador etiqueta="Recargo por urgencias" valor={pr.recargoUrgencia} min={0} max={1.5} paso={0.05} texto={formatoPorcentaje(pr.recargoUrgencia, 0)} onCambio={(v) => accion({ tipo: 'precios', recargoUrgencia: v }, false)} />
          <p className="secundario muychico">Cada presupuesto se compara con la competencia de tu zona. Más caro: te aceptan menos. Las reseñas y la espera también pesan.</p>
        </div>

        <div className="tarjeta pila">
          <h2>Stock de equipos</h2>
          <p className="chico">
            En depósito: <b>{formatoNumero(o.stock.equipos)}</b> equipos (costo promedio {formatoMoneda(o.stock.costoPromedio, moneda)}). En camino: {formatoNumero(enCamino)}.
          </p>
          <p className="secundario chico">Los equipos son importados: se pagan al dólar del día y tardan {D.semanasPedidoEquipos} semanas en llegar. Comprar antes del verano inmoviliza caja (<Termino id="capitalDeTrabajo">capital de trabajo</Termino>), pero sin stock perdés instalaciones.</p>
          <label className="campo">
            <span>Reponer automáticamente hasta</span>
            <CampoNumero valor={o.stock.objetivo} min={0} max={5000} sufijo="equipos" onCambio={(n) => accion({ tipo: 'stockObjetivo', cantidad: n }, false)} />
          </label>
          <div className="fila">
            <input type="number" min={1} max={5000} value={pedido} onChange={(ev) => setPedido(Math.max(1, Number(ev.target.value) || 1))} style={{ maxWidth: 110 }} aria-label="Equipos a pedir" />
            <button className="boton" onClick={() => accion({ tipo: 'pedirEquipos', cantidad: pedido }, false)}>Hacer un pedido extra</button>
          </div>
          <hr className="separador" />
          <h3>Calefacción</h3>
          {o.calefaccion.estado === 'no' && (
            <>
              <p className="secundario chico">Capacitar a tus técnicos en calefacción te da trabajo en invierno, cuando los aires no se venden. Cuesta {formatoMoneda(desdeUSD(p, e.pais, D.capacitacionCalefaccionUSD, 'servicios'), moneda)}.</p>
              <button className="boton" onClick={() => accion({ tipo: 'calefaccion' }, false)}>Capacitar en calefacción</button>
            </>
          )}
          {o.calefaccion.estado === 'capacitando' && <p className="chico">Capacitando: faltan {o.calefaccion.semanasRestantes} semanas.</p>}
          {o.calefaccion.estado === 'si' && <p className="chico"><span className="estado bien">Hacen calefacción</span></p>}
          <hr className="separador" />
          <Interruptor valor={o.camionetasDeTecnicos} onCambio={(v) => accion({ tipo: 'camionetasDeTecnicos', valor: v }, false)}>
            Los técnicos usan sus propias camionetas (se les paga un viático)
          </Interruptor>
        </div>
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <h2>Contratos y garantías</h2>
          <p className="chico"><Termino id="contratoMantenimiento">Contratos de mantenimiento</Termino> activos: <b>{formatoNumero(o.contratos)}</b>. Garantías extendidas vigentes: <b>{formatoNumero(o.garantiasActivas)}</b>.</p>
          <p className="chico" style={{ marginTop: 6 }}>Reseñas: <b>{formatoNumero(o.resenas.promedio, 1)} ★</b> ({formatoNumero(o.resenas.cantidad)}) · espera para atender: <b>{formatoNumero(o.esperaDias, 1)} días</b></p>
          {o.alianza && (
            <p className="nota" style={{ marginTop: 10 }}>
              Alianza con {o.alianza.nombre}: quedan {o.alianza.restantes} instalaciones con {formatoPorcentaje(o.alianza.descuento, 0)} de descuento, que cobrás a {o.alianza.diasCobro} días. Te deben {formatoMoneda(o.porCobrarAlianza, moneda)}.
            </p>
          )}
        </div>
        <div className="tarjeta pila">
          <h2>Abrir otra sucursal</h2>
          {libres.length === 0 ? (
            <p className="secundario">Ya tenés sucursal en todas las ciudades.</p>
          ) : (
            <>
              <p className="secundario chico">Otro taller en otra ciudad: depósito, herramientas y habilitación ({D.semanasHabilitacion + 2} semanas). Arranca con 2 técnicos a buscar y una camioneta alquilada.</p>
              <select value={nuevaCiudad} onChange={(ev) => setNuevaCiudad(ev.target.value)} aria-label="Ciudad">
                {libres.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre} · calor {c.calor >= 1.3 ? 'extremo' : c.calor >= 1.05 ? 'fuerte' : 'moderado'}</option>
                ))}
              </select>
              <button className="boton" onClick={() => { if (confirm('¿Abrir una sucursal nueva? Suma alquiler y gente fija.')) accion({ tipo: 'abrirSucursal', ciudadId: nuevaCiudad }, false); }}>
                Abrir sucursal
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
