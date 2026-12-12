// Centro médico y laboratorio (sección "Pacientes"): sedes, médicos por especialidad (de planta o por prestación),
// equipos (comprados, en cuotas o en comodato), quién paga (particulares, seguros, el Estado), precio, horario,
// acreditación y lo que pasó con cada prestación.

import { useState } from 'react';
import { datosPais, desdeUSD, monedaDe } from '../../motor/contexto';
import { area, areaDelFundador, personas, sueldoArea } from '../../motor/empresa/equipo';
import { familiaDe } from '../../motor/familias';
import {
  HORAS_PLANTA, HORAS_PRESTADOR, PAGADORES, alquilerSede, calidadSalud, capacidad, costoAmpliar, costoEquipo, costoSede, datosSalud,
  diasCobro, esLaboratorio, mantenimientoEquipo, obraEquipo, ofrece, pagadoresDe, precioPara, valorCapita,
} from '../../motor/familias/salud';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoSalud } from '../../motor/tipos';
import type { HorarioSalud, PagadorId } from '../../datos/tipos';
import { Deslizador, Metricas, PasoNumero, Progreso, Segmentado, Termino } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { aUnidades, ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const NOMBRE_HORARIO: Record<HorarioSalud, string> = { comercial: 'Comercial', extendido: 'Extendido', guardia: 'Las 24 horas' };

export function OperacionSalud({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoSalud;
  const D = datosSalud(e);
  const lab = esLaboratorio(e);
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const ciudades = datosPais(e.pais).ciudades;
  const [ciudadNueva, setCiudadNueva] = useState(e.ciudad);

  const n = Math.min(36, o.meses.length, e.historial.length);
  const { etiquetas } = ultimosMeses(e, n);
  const meses = o.meses.slice(-n);
  const cap = capacidad(p, e, o);
  const cal = calidadSalud(p, e, o, cap);
  const pagadores = pagadoresDe(e);
  const fundador = areaDelFundador(p, e);
  const abiertas = o.sedes.filter((s) => s.estado === 'abierta');
  const unidad = lab ? 'boxes' : 'consultorios';
  const ult = o.meses[o.meses.length - 1];
  const totalPagador = ult ? PAGADORES.reduce((s, g) => s + ult.porPagador[g], 0) : 0;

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
              titulo="Lo facturado cada mes, por quién paga"
              etiquetas={etiquetas}
              series={pagadores.map((g) => ({ id: g.id, nombre: g.nombre[e.pais], valores: meses.map((m) => aUnidades(m.porPagador[g.id])) }))}
              formato={(v) => formatoMonedaCorto(v * 100, moneda)}
              descripcion="Ya descontado lo que te rechazan. Los seguros y el Estado pagan semanas después de atender."
            />
          </div>
          <div className="tarjeta">
            <GraficoLineas
              titulo={lab ? 'Estudios pedidos y hechos' : 'Pacientes que pidieron turno y los que atendiste'}
              etiquetas={etiquetas}
              series={[
                { id: 'demanda', nombre: 'Pedidos', valores: meses.map((m) => Math.round(m.demanda)) },
                { id: 'atendidas', nombre: lab ? 'Hechos' : 'Atendidos', valores: meses.map((m) => Math.round(m.atendidas)) },
              ]}
              formato={(v) => formatoNumero(v)}
              enteros
              descripcion={lab ? 'Lo que no se procesa en casa se deriva a otro laboratorio (y se paga).' : 'La diferencia son pacientes que se fueron a otro lado porque no había turno.'}
            />
          </div>
        </div>
      )}

      <div className="tarjeta">
        <div className="cabecera">
          <h2>{lab ? 'Estudios' : 'Prestaciones'} esta semana</h2>
          <span className="secundario chico">
            Calidad: <b>{formatoNumero(cal.valor, 0)}</b>/100 · se dice de vos: <b>{formatoNumero(o.reputacion, 0)}</b>/100 · pacientes contentos: <b>{formatoNumero(o.satisfaccion, 0)}</b>/100
          </span>
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>{lab ? 'Estudio' : 'Prestación'}</th>
                <th className="n">Precio particular</th>
                <th className="n">Paga un seguro</th>
                <th className="n">Pedidos</th>
                <th className="n">{lab ? 'Hechos' : 'Atendidos'}</th>
                <th className="n">{lab ? 'En casa' : 'Capacidad'}</th>
              </tr>
            </thead>
            <tbody>
              {D.prestaciones.map((pr) => {
                const s = o.semana.porPrestacion[pr.id];
                const disponible = ofrece(p, e, o, pr);
                return (
                  <tr key={pr.id} className={disponible ? undefined : 'apagada-movil'} style={disponible ? undefined : { opacity: 0.55 }}>
                    <td className="ancho">
                      {pr.nombre}
                      <div className="secundario muychico">{disponible ? pr.descripcion : pr.equipo ? (lab ? 'Sin el equipo: se deriva a otro laboratorio.' : 'Sin el equipo: los médicos lo mandan a hacer afuera.') : 'Sin médicos de esta especialidad.'}</div>
                    </td>
                    <td className="n" data-etiqueta="Precio particular">{formatoMoneda(precioPara(p, e, o, pr, 'particular'), moneda)}</td>
                    <td className="n" data-etiqueta="Paga un seguro">{formatoMoneda(precioPara(p, e, o, pr, 'seguros'), moneda)}</td>
                    <td className="n" data-etiqueta="Pedidos">{s ? formatoNumero(s.demanda, 0) : '—'}</td>
                    <td className="n" data-etiqueta={lab ? 'Hechos' : 'Atendidos'}>{s ? formatoNumero(s.atendidas, 0) : '—'}</td>
                    <td className="n" data-etiqueta={lab ? 'En casa' : 'Capacidad'}>{lab ? (s ? formatoNumero(s.enCasa, 0) : '—') : s && s.capacidad > 0 ? formatoNumero(s.capacidad, 0) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="secundario chico">
          {lab
            ? `Cada paciente se lleva unos ${formatoNumero(D.estudiosPorPaciente)} estudios. Los extraccionistas atienden hasta ${formatoNumero(cap.extraccion, 0)} pacientes por semana y tus bioquímicos validan hasta ${formatoNumero(cap.validacion, 0)} estudios.`
            : `Enfermería y recepción pueden recibir unos ${formatoNumero(cap.enfermeria, 0)} pacientes por semana; los ${unidad} dan ${formatoNumero(cap.consultorioHoras, 0)} horas de atención.`}{' '}
          El <Termino id="arancel">arancel</Termino> de referencia de cada prestación sale del mercado de tu país; el de los seguros, de su convenio.
        </p>
      </div>

      {!lab && (
        <div className="tarjeta">
          <div className="cabecera">
            <h2>Médicos</h2>
            <span className="secundario chico">De planta: sueldo fijo, {HORAS_PLANTA} h por semana. Por <Termino id="prestacion">prestación</Termino>: {HORAS_PRESTADOR} h, se llevan un porcentaje de lo que atienden.</span>
          </div>
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead>
                <tr><th>Especialidad</th><th className="n">De planta</th><th className="n">Por prestación</th><th className="n">Horas por semana</th></tr>
              </thead>
              <tbody>
                {D.especialidades.map((esp) => {
                  const pd = o.prestadores[esp.id];
                  const h = cap.horasMedico[esp.id];
                  return (
                    <tr key={esp.id}>
                      <td className="ancho">{esp.nombre}<div className="secundario muychico">{esp.descripcion}{esp.id === 'clinica' && fundador?.area === 'medicos' ? ' Incluye tus horas.' : ''}</div></td>
                      <td className="n" data-etiqueta="De planta"><PasoNumero etiqueta={`De planta en ${esp.nombre.toLowerCase()}`} valor={o.planta[esp.id] ?? 0} max={40} onCambio={(v) => accion({ tipo: 'medicos', especialidad: esp.id, planta: v }, false)} /></td>
                      <td className="n" data-etiqueta="Por prestación">
                        <PasoNumero etiqueta={`Por prestación en ${esp.nombre.toLowerCase()}`} valor={pd?.objetivo ?? 0} max={40} onCambio={(v) => accion({ tipo: 'medicos', especialidad: esp.id, prestadores: v }, false)} />
                        {pd && pd.cantidad < pd.objetivo ? <div className="secundario muychico">Buscando: hay {formatoNumero(pd.cantidad)}</div> : null}
                      </td>
                      <td className="n" data-etiqueta="Horas por semana">{h ? formatoNumero(h.planta + h.prestadores, 0) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="secundario chico">
            Hoy trabajan {formatoNumero(personas(area(e, 'medicos')))} médicos de planta (cada uno cuesta {formatoMoneda(sueldoArea(p, e, area(e, 'medicos')), moneda)} por mes más cargas) y {formatoNumero(Object.values(o.prestadores).reduce((s, x) => s + x.cantidad, 0))} por prestación.
            {' '}Los de planta atienden más rápido y se quedan, pero se pagan aunque no venga nadie. Los de prestación no cuestan si no hay pacientes, pero vienen cuando quieren: si ganan poco, se van.
          </p>
          <Deslizador etiqueta="Parte de lo cobrado que se llevan los médicos por prestación" valor={o.honorarios} min={0.3} max={0.75} paso={0.05} texto={formatoPorcentaje(o.honorarios, 0)} onCambio={(v) => accion({ tipo: 'honorarios', valor: v })} />
          <p className="secundario chico">Más porcentaje: llegan más rápido y se van menos; a vos te queda menos de cada consulta. Cobran cuando cobrás vos.</p>
        </div>
      )}

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Equipos</h2>
          <span className="secundario chico">{lab ? 'Lo que no se puede hacer en casa se deriva.' : 'Sin el equipo, el estudio se hace en otro lado (y ese paciente puede no volver).'}</span>
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead><tr><th>Equipo</th><th className="n">Precio</th><th className="n">Service por mes</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              {D.equipos.map((d) => {
                const propios = o.equipos.filter((x) => x.tipo === d.id);
                const costo = costoEquipo(p, e, d);
                const obra = obraEquipo(p, e, d);
                return (
                  <tr key={d.id}>
                    <td className="ancho">{d.nombre}<div className="secundario muychico">{d.descripcion}{obra > 0 ? ` Obra: ${formatoMoneda(obra, moneda)}.` : ''}</div></td>
                    <td className="n" data-etiqueta="Precio">{formatoMoneda(costo, moneda)}</td>
                    <td className="n" data-etiqueta="Service por mes">{formatoMoneda(mantenimientoEquipo(p, e, d, false), moneda)}</td>
                    <td className="chico" data-etiqueta="Estado">
                      {propios.length === 0
                        ? <span className="secundario" style={{ whiteSpace: 'nowrap' }}>No tenés</span>
                        : propios.map((x) => (
                          <div key={x.id}>
                            {x.semanasRestantes > 0 ? `Instalando (${formatoNumero(x.semanasRestantes)} sem.)` : x.roto > 0 ? <span className="estado alerta">Roto ({formatoNumero(x.roto)} sem.)</span> : <span className="estado bien">Andando</span>}
                            {x.comodato ? <span className="secundario muychico"> · en <Termino id="comodato">comodato</Termino></span> : null}
                            {' '}<button className="boton chico secundario" onClick={() => accion({ tipo: 'quitarEquipo', id: x.id }, false)}>{x.comodato ? 'Devolver' : 'Vender'}</button>
                          </div>
                        ))}
                    </td>
                    <td className="n pie-movil">
                      <div className="fila botones-equipo">
                        <button className="boton chico" onClick={() => accion({ tipo: 'equipo', equipo: d.id, modo: 'compra' }, false)}>Comprar</button>
                        <button className="boton chico secundario" onClick={() => accion({ tipo: 'equipo', equipo: d.id, modo: 'cuotas' }, false)}>En cuotas</button>
                        {d.comodato != null && <button className="boton chico secundario" onClick={() => accion({ tipo: 'equipo', equipo: d.id, modo: 'comodato' }, false)}>Comodato</button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="secundario chico">
          En cuotas: 20% al contado y el resto en tres años. En comodato el proveedor te presta el equipo y le pagás el service, pero cada reactivo te sale más caro: conviene con poco volumen y deja de convenir cuando hacés muchos estudios.
          {!lab ? ' Cada equipo de imágenes necesita técnicos que lo manejen.' : ''}
        </p>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Quién paga</h2>
          <span className="secundario chico">Se cobra en promedio a {formatoNumero(diasCobro(e, o), 0)} días.</span>
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead><tr><th>Pagador</th><th className="n">Arancel</th><th className="n">Paga a</th><th className="n">Último mes</th><th>Convenio</th></tr></thead>
            <tbody>
              {pagadores.map((g) => {
                const c = o.convenios[g.id as PagadorId];
                const parte = ult && totalPagador > 0 ? ult.porPagador[g.id] / totalPagador : 0;
                return (
                  <tr key={g.id}>
                    <td className="ancho">{g.nombre[e.pais]}<div className="secundario muychico">{g.descripcion[e.pais]}</div></td>
                    <td className="n" data-etiqueta="Arancel">{g.id === 'particular' ? formatoPorcentaje(o.precio, 0) : formatoPorcentaje(g.arancel[e.pais] * c.ajuste, 0)}</td>
                    <td className="n" data-etiqueta="Paga a">{g.semanasCobro[e.pais] === 0 ? 'en el momento' : `${formatoNumero(g.semanasCobro[e.pais])} sem.`}</td>
                    <td className="n" data-etiqueta="Último mes">{formatoPorcentaje(parte, 0)}</td>
                    <td className="chico" data-etiqueta="Convenio">
                      {g.id === 'particular' ? (
                        <span className="secundario">Pagan en el momento</span>
                      ) : c.estado === 'si' ? (
                        <>
                          <span className="estado bien">En la cartilla</span>{' '}
                          <button className="boton chico secundario" onClick={() => accion({ tipo: 'convenio', pagador: g.id, activo: false }, false)}>Salir</button>
                        </>
                      ) : c.estado === 'tramite' ? (
                        <span>Trámite: faltan {formatoNumero(c.semanasRestantes)} sem.</span>
                      ) : (
                        <button className="boton chico" onClick={() => accion({ tipo: 'convenio', pagador: g.id, activo: true }, false)}>Pedir el alta</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="secundario chico">
          El arancel es lo que paga cada uno respecto del precio de referencia. Estar en la <Termino id="cartilla">cartilla</Termino> de un seguro te trae a sus afiliados, pero te paga menos, tarde y te <Termino id="debito">rechaza</Termino> parte de lo facturado si la administración no da abasto.
          {e.pais === 'AR' ? ' Con la inflación, los aranceles se atrasan: en enero se renegocian.' : ''}
          {o.capita ? ` Cobrás por cápita: ${formatoNumero(o.capita.afiliados)} afiliados a ${formatoMoneda(o.capita.porAfiliado, moneda)} por mes cada uno, vengan o no.` : ''}
        </p>
        {!lab && o.convenios.seguros.estado === 'si' && e.modelo === 'capita' && !o.capita && <p className="secundario chico">La <Termino id="capita">cápita</Termino> se ofrecería a {formatoMoneda(valorCapita(p, e, o), moneda)} por afiliado por mes.</p>}
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Precio y horario</h2>
          <Deslizador etiqueta="Precio para los particulares" valor={o.precio} min={0.5} max={2.5} paso={0.05} texto={`${formatoPorcentaje(o.precio, 0)} del habitual`} onCambio={(v) => accion({ tipo: 'precio', valor: v })} />
          <p className="secundario chico">Solo lo pagan los que vienen sin cobertura. Más caro: vienen menos, pero dejan más. Los seguros pagan su arancel, no el tuyo.</p>
          <label className="campo">
            <span>Horario</span>
            <Segmentado
              opciones={(lab ? (['comercial', 'extendido'] as HorarioSalud[]) : (['comercial', 'extendido', 'guardia'] as HorarioSalud[])).map((h) => ({ id: h, nombre: NOMBRE_HORARIO[h] }))}
              valor={o.horario}
              onCambio={(v) => accion({ tipo: 'horario', valor: v }, false)}
            />
          </label>
          <p className="secundario chico">
            {o.horario === 'guardia' ? 'Con guardia hace falta un clínico las 24 horas (aunque no venga nadie) y entran las urgencias, que traen estudios.' : 'Más horas abierto: los consultorios y los equipos rinden más, pero se necesita más gente.'}
          </p>
        </div>
        <div className="tarjeta pila">
          <h2><Termino id="acreditacion">Acreditación</Termino> de calidad</h2>
          {o.acreditacion.estado === 'vigente' ? (
            <p><span className="estado bien">Vigente</span> Los seguros pagan algo más, te rechazan menos y los pacientes confían más.</p>
          ) : o.acreditacion.estado === 'enCurso' ? (
            <>
              <Progreso valor={1 - o.acreditacion.semanasRestantes / Math.max(1, D.acreditacion.semanas)} />
              <p className="secundario chico">Faltan {formatoNumero(o.acreditacion.semanasRestantes)} semanas de protocolos y auditorías.</p>
            </>
          ) : (
            <>
              <p className="secundario chico">Cuesta unos {formatoMoneda(desdeUSD(p, e.pais, D.acreditacion.costoUSD, 'servicios'), moneda)} y {formatoNumero(D.acreditacion.semanas)} semanas, y después un mantenimiento por mes. A cambio: mejores aranceles, menos rechazos y más confianza.</p>
              <button className="boton" onClick={() => accion({ tipo: 'acreditar' }, false)}>Empezar</button>
            </>
          )}
        </div>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Sedes ({o.sedes.length})</h2>
          <span className="secundario chico">{formatoNumero(abiertas.reduce((s, x) => s + x.consultorios, 0))} {unidad} abiertos</span>
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead><tr><th>Sede</th><th className="n">{lab ? 'Boxes' : 'Consultorios'}</th><th className="n">Alquiler por mes</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              {o.sedes.map((s) => (
                <tr key={s.id}>
                  <td className="ancho">{s.nombre}<div className="secundario muychico">{s.tipo === 'punto' ? 'Solo extracción: las muestras van al laboratorio central.' : ciudades.find((c) => c.id === s.ciudadId)?.nombre}</div></td>
                  <td className="n" data-etiqueta={lab ? 'Boxes' : 'Consultorios'}>{formatoNumero(s.consultorios)}{s.ampliando > 0 ? <div className="secundario muychico">+{formatoNumero(s.ampliando)} en {formatoNumero(s.semanasAmpliacion)} sem.</div> : null}</td>
                  <td className="n" data-etiqueta="Alquiler por mes">{formatoMoneda(alquilerSede(p, e, s), moneda)}</td>
                  <td className="chico" data-etiqueta="Estado">
                    {s.estado === 'abierta' ? <span className="estado bien">Abierta</span> : s.estado === 'enObra' ? `En obra (${formatoNumero(s.semanasRestantes)} sem.)` : `Habilitación (${formatoNumero(s.semanasRestantes)} sem.)`}
                  </td>
                  <td className="n pie-movil">
                    {s.tipo === 'centro' && s.ampliando === 0 && (
                      <button className="boton chico secundario" onClick={() => accion({ tipo: 'ampliar', sedeId: s.id, cantidad: 2 }, false)}>
                        +2 {unidad} ({formatoMonedaCorto(costoAmpliar(p, e, 2), moneda)})
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="fila" style={{ marginTop: 8 }}>
          <select value={ciudadNueva} onChange={(ev) => setCiudadNueva(ev.target.value)} aria-label="Ciudad">
            {ciudades.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          <button className="boton" onClick={() => accion({ tipo: 'abrirSede', ciudadId: ciudadNueva, punto: lab }, false)}>
            {lab ? 'Abrir un punto de extracción' : 'Abrir otro centro'} ({formatoMonedaCorto(costoSede(p, e, lab ? 'punto' : 'centro', D.sede.consultorios), moneda)})
          </button>
        </div>
        <p className="secundario chico">
          Cada sede nueva lleva obra y <Termino id="habilitacion">habilitación</Termino> antes de atender, y suma pacientes de su zona (dos sedes en la misma ciudad se reparten parte de la gente).
          {lab ? ' Un punto de extracción es barato: solo saca sangre y manda las muestras.' : ''}
        </p>
      </div>
    </div>
  );
}
