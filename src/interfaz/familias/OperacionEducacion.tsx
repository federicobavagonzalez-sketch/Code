// Educación: el colegio (calendario lectivo, grados y divisiones, cuota, becas, propuesta y edificio) y los cursos
// online (catálogo, producción, precios, suscripción y licencias para empresas).

import { useState } from 'react';
import { RUBRO_COLEGIO } from '../../datos/rubros/colegio';
import { RUBRO_CURSOS_ONLINE } from '../../datos/rubros/cursos-online';
import type { NivelEscolar } from '../../datos/tipos';
import { desdeUSD, fechaDe, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  alumnosTotales, calendarioDe, costoProduccion, cuotaReferencia, demandaInscripcion, demandaTemasExplicada, divisionesTotales, enInscripcion, esColegio,
  MES_NOMBRE, NOMBRE_NIVEL, precioCurso, semanasHastaClases, tema, temas, trabajoProduccion, vacantes,
} from '../../motor/familias/educacion';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoEducacion } from '../../motor/tipos';
import { CampoMoneda, Interruptor, Metricas, PasoNumero, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const COLOR = { clases: '#2f9e44', inscripcion: '#3b82f6', ambos: '#0ea5a4', vacaciones: '#cbd5e1' };

export function OperacionEducacion({ e }: { e: Empresa }) {
  return esColegio(e) ? <OperacionColegio e={e} /> : <OperacionCursos e={e} />;
}

// ---------------- Colegio ----------------

function OperacionColegio({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoEducacion;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const cal = calendarioDe(e);
  const f = fechaDe(p);
  const hasta = semanasHastaClases(p, e);
  const [verVacios, setVerVacios] = useState<Record<string, boolean>>({});
  const dem = demandaInscripcion(p, e);
  const ref = cuotaReferencia(p, e, o.propuestas);
  const D = RUBRO_COLEGIO;
  const aj = D.ajusteSegmento[e.segmento];
  const inscripcionAbierta = enInscripcion(e, f) && o.semanasHabilitacion <= hasta;
  const opcionesAula = e.pais === 'US' ? [12, 15, 18, 22, 26] : [18, 22, 25, 28, 32];
  const costoAula = desdeUSD(p, e.pais, (D.adecuacionAulaUSD ?? 9_000) * 1.6 * aj.inversion, 'obras');
  const alquilerAula = desdeUSD(p, e.pais, (D.alquilerAulaMesUSD ?? 1500) * aj.costo, 'alquileres');

  // Qué pasa cada mes del año lectivo.
  const tipoMes = (m: number) => {
    const clases = (m - cal.inicioClases + 12) % 12 < cal.cuotas;
    const insc = (m - cal.inscripcionDesde + 12) % 12 <= (cal.inicioClases - cal.inscripcionDesde + 12) % 12;
    return clases && insc ? 'ambos' : clases ? 'clases' : insc ? 'inscripcion' : 'vacaciones';
  };
  const estado = o.semanasHabilitacion > 0
    ? `Habilitación en trámite: faltan ${o.semanasHabilitacion} semanas. Las clases empiezan en ${MES_NOMBRE[cal.inicioClases]}${o.semanasHabilitacion > hasta ? ' del año que viene (no llegás a este inicio)' : ''}.`
    : o.enClases
      ? `Clases en curso: quedan ${o.cuotasRestantes} cuotas por cobrar este año lectivo.`
      : `Sin clases: el año lectivo empieza en ${formatoNumero(hasta)} semanas (${MES_NOMBRE[cal.inicioClases]}).`;

  const niveles: NivelEscolar[] = ['inicial', 'primaria', 'secundaria'];

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Alumnos"
            descripcion="Suben de golpe cuando empiezan las clases (entran los nuevos y egresan los últimos)."
            etiquetas={etiquetas}
            series={[{ id: 'a', nombre: 'Alumnos', valores: cierres.map((c) => c.indicadores.alumnos ?? null) }]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Resultados y reputación"
            descripcion="Los resultados siguen a la calidad; la reputación sigue a los resultados, pero tarda años."
            etiquetas={etiquetas}
            series={[
              { id: 'r', nombre: 'Resultados', valores: cierres.map((c) => c.indicadores.resultados ?? null) },
              { id: 'p', nombre: 'Reputación', valores: cierres.map((c) => c.indicadores.reputacion ?? null) },
            ]}
            formato={(v) => formatoNumero(v, 0)}
          />
        </div>
      </div>

      <div className="tarjeta pila">
        <h2>El año lectivo</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 3 }} aria-label="Calendario del año lectivo">
          {MESES.map((m, i) => {
            const t = tipoMes(i);
            return (
              <div key={m} style={{ textAlign: 'center', fontSize: 11 }} title={`${MES_NOMBRE[i]}: ${t === 'ambos' ? 'clases e inscripción' : t === 'clases' ? 'clases' : t === 'inscripcion' ? 'inscripción' : 'vacaciones'}`}>
                <div style={{ height: 22, background: COLOR[t], opacity: i === f.mes ? 1 : 0.6, borderRadius: 3, outline: i === f.mes ? '2px solid var(--tinta)' : 'none' }} />
                <div style={{ fontWeight: i === f.mes ? 700 : 400 }}>{m}</div>
              </div>
            );
          })}
        </div>
        <p className="secundario muychico">
          <span style={{ color: COLOR.clases }}>■</span> clases (se cobran {cal.cuotas} cuotas) · <span style={{ color: COLOR.inscripcion }}>■</span> inscripción (se cobra la <Termino id="matricula">matrícula</Termino>) · <span style={{ color: COLOR.vacaciones }}>■</span> vacaciones (sin cuotas, con sueldos)
        </p>
        <p className="chico"><b>{estado}</b></p>
        <p className="chico">
          {inscripcionAbierta ? 'Inscripción abierta: ' : 'Inscripción cerrada (abre en ' + MES_NOMBRE[cal.inscripcionDesde] + '). Cuando abra, '}
          piden lugar en los grados de entrada unas <Valor texto={`${formatoNumero(dem.porAnio, 0)} familias por año`} titulo="Familias que quieren entrar" pasos={dem.pasos} /> (en los demás grados, un décimo; en un grado que todavía no tiene alumnos, un tercio).
        </p>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Grados y <Termino id="division">divisiones</Termino></h2>
          <span className="secundario chico">{formatoNumero(alumnosTotales(o))} alumnos · {formatoNumero(divisionesTotales(o))} divisiones · {o.aulas} aulas{o.aulasEnObra > 0 ? ` (+${o.aulasEnObra} en obra)` : ''}</span>
        </div>
        <p className="secundario chico" style={{ marginBottom: 8 }}>
          Cada año los chicos pasan de grado. Los grados de entrada (el primero de cada nivel) reciben casi todos los alumnos nuevos; los demás se abren solos cuando llegan los que pasan. Una división con pocos alumnos cuesta casi lo mismo que una llena.
        </p>
        {niveles.map((nivel) => {
          const todos = o.grados.map((g, i) => ({ g, i })).filter((x) => x.g.nivel === nivel);
          // Los grados cerrados y todavía vacíos se agrupan en una línea (se llenan solos cuando pasan los de abajo).
          const vacio = (g: (typeof o.grados)[number]) => !g.abierto && g.alumnos + g.continuan + g.inscriptos === 0;
          const ocultos = verVacios[nivel] ? [] : todos.filter((x) => vacio(x.g));
          const grados = todos.filter((x) => !ocultos.includes(x));
          const ofrecido = o.niveles.includes(nivel);
          return (
            <div key={nivel} className="pila" style={{ marginBottom: 12 }}>
              <div className="cabecera">
                <h3>{NOMBRE_NIVEL[nivel]}</h3>
                {ofrecido ? (
                  <div className="fila chico">
                    <span>Divisiones por grado el año que viene:</span>
                    <PasoNumero etiqueta={`divisiones de ${NOMBRE_NIVEL[nivel].toLowerCase()}`} valor={o.divisiones[nivel]} min={1} max={6} onCambio={(n) => accion({ tipo: 'divisiones', nivel, divisiones: n }, false)} />
                  </div>
                ) : (
                  <button className="boton chico" onClick={() => accion({ tipo: 'abrirNivel', nivel }, false)}>Abrir {NOMBRE_NIVEL[nivel].toLowerCase()} ({formatoMoneda(desdeUSD(p, e.pais, 6_000, 'servicios'), moneda)} de trámites)</button>
                )}
              </div>
              {ofrecido && (
                <div className="tabla-cont">
                  <table className="tabla tabla-fichas">
                    <thead>
                      <tr><th>Grado</th><th className="n">Alumnos</th><th className="n">Divisiones</th><th className="n">Año que viene</th><th className="n">Vacantes</th><th className="n">Sin lugar</th><th>Recibe nuevos</th></tr>
                    </thead>
                    <tbody>
                      {grados.map(({ g, i }) => (
                        <tr key={g.nombre}>
                          <td data-etiqueta="Grado"><b>{g.nombre}</b></td>
                          <td data-etiqueta="Alumnos" className="n">{formatoNumero(g.alumnos)}</td>
                          <td data-etiqueta="Divisiones" className="n">{g.divisiones}</td>
                          <td data-etiqueta="Año que viene" className="n">{g.continuan + g.inscriptos > 0 ? `${g.continuan} siguen + ${g.inscriptos} nuevos` : '—'}</td>
                          <td data-etiqueta="Vacantes" className="n">{formatoNumero(vacantes(o, g))}</td>
                          <td data-etiqueta="Sin lugar" className="n">{g.sinLugar > 0 ? <span className="estado aviso">{g.sinLugar}</span> : '—'}</td>
                          <td data-etiqueta="Recibe nuevos"><Interruptor valor={g.abierto} onCambio={(v) => accion({ tipo: 'abrirGrado', indice: i, abierto: v }, false)}>{g.abierto ? 'Sí' : 'No'}</Interruptor></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {ocultos.length > 0 && (
                    <p className="secundario chico fila" style={{ marginTop: 6, justifyContent: 'space-between' }}>
                      <span>{ocultos.length === 1 ? ocultos[0].g.nombre : `${ocultos[0].g.nombre} a ${ocultos[ocultos.length - 1].g.nombre}`}: todavía sin alumnos; se llenan a medida que pasan los de abajo.</span>
                      <button className="boton chico" onClick={() => setVerVacios({ ...verVacios, [nivel]: true })}>Ver y abrir</button>
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Cuota y becas</h2>
          <label className="campo">
            <span>Cuota mensual <span className="secundario">(la de la zona para un colegio como el tuyo: {formatoMoneda(ref, moneda)})</span></span>
            <CampoMoneda valor={o.cuota} moneda={moneda} onCambio={(c) => accion({ tipo: 'cuota', cuota: c }, false)} />
          </label>
          <div className="fila chico">
            <span>Ajustar:</span>
            {[-0.05, 0.05, 0.1].map((x) => <button key={x} className="boton chico" onClick={() => accion({ tipo: 'cuotaFactor', factor: 1 + x }, false)}>{x > 0 ? '+' : '−'}{formatoPorcentaje(Math.abs(x), 0)}</button>)}
          </div>
          <p className="secundario muychico">
            Matrícula: {formatoMoneda(o.matricula, moneda)} por año. {e.politicas.indexarPrecios ? 'La cuota se ajusta sola por inflación cada mes.' : 'La cuota no se ajusta sola (podés activarlo en Ajustes de la empresa).'} Subir más que la inflación hace que algunas familias no se reinscriban.
            {o.topeAumento > 0 ? ` Hay un tope por ley: ${formatoPorcentaje(o.topeAumento, 0)} por año (${o.semanasTope} semanas más).` : ''}
          </p>
          <label className="campo">
            <span>Alumnos con beca (pagan media cuota)</span>
            <Segmentado opciones={[0, 0.05, 0.1, 0.2].map((x) => ({ id: x, nombre: formatoPorcentaje(x, 0) }))} valor={Math.round(o.becas * 20) / 20} onCambio={(v) => accion({ tipo: 'becas', becas: v })} />
          </label>
          <p className="secundario muychico">Las becas bajan la cuota promedio: entran más familias y se van menos, pero cobrás menos por alumno.</p>
          <label className="campo">
            <span>Alumnos por aula (como máximo)</span>
            <Segmentado opciones={opcionesAula.map((x) => ({ id: x, nombre: String(x) }))} valor={o.alumnosPorAula} onCambio={(v) => accion({ tipo: 'alumnosPorAula', alumnos: v })} />
          </label>
          <p className="secundario muychico">Más alumnos por aula = más margen (los mismos docentes), pero peor enseñanza y resultados. Lo normal: {D.alumnosPorAula?.[e.pais]}.</p>
        </div>

        <div className="tarjeta pila">
          <h2>Propuesta</h2>
          {(D.propuestas ?? []).map((x) => (
            <div key={x.id}>
              <Interruptor valor={o.propuestas.includes(x.id)} onCambio={(v) => accion({ tipo: 'propuesta', propuesta: x.id, activa: v }, false)}><b>{x.nombre}</b></Interruptor>
              <p className="secundario muychico" style={{ marginLeft: 46 }}>
                {x.descripcion} {x.docentesExtra > 0 ? `+${formatoNumero(x.docentesExtra, 2)} docentes por división. ` : ''}Permite cobrar hasta {formatoPorcentaje(x.precioExtra, 0)} más.
                {!o.propuestas.includes(x.id) ? ` Arrancar: ${formatoMoneda(desdeUSD(p, e.pais, x.inversionUSD * aj.inversion, 'obras'), moneda)}.` : ''}
              </p>
            </div>
          ))}
          <h3>Edificio</h3>
          <p className="chico">{o.aulas} aulas · alquiler {formatoMoneda(alquilerAula * o.aulas, moneda)} por mes{o.aulasEnObra > 0 ? ` · obra de ${o.aulasEnObra} aulas: faltan ${o.semanasObra} semanas` : ''}</p>
          <div className="fila">
            {[2, 4, 8].map((n) => <button key={n} className="boton chico" disabled={o.aulasEnObra > 0} onClick={() => accion({ tipo: 'ampliar', aulas: n }, false)}>+{n} aulas ({formatoMoneda(costoAula * n, moneda)})</button>)}
          </div>
          <p className="secundario muychico">La obra tarda unas 20 semanas; se paga 40% al empezar y el resto en cuotas. Cada aula suma {formatoMoneda(alquilerAula, moneda)} de alquiler por mes.</p>
        </div>
      </div>
    </div>
  );
}

// ---------------- Cursos online ----------------

function OperacionCursos({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoEducacion;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const dem = demandaTemasExplicada(p, e);
  const [nuevo, setNuevo] = useState({ temaId: temas()[0]?.id ?? '', propio: true, nivel: 'basico' as 'basico' | 'profesional' });
  const tn = tema(nuevo.temaId);
  const cursos = o.cursos.filter((c) => c.estado !== 'retirado');
  const suscripcion = e.modelo === 'suscripcion';
  const D = RUBRO_CURSOS_ONLINE;

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Ventas por mes (en dólares)"
            descripcion="Cursos, suscripciones y licencias de empresas."
            etiquetas={etiquetas}
            series={[{ id: 'v', nombre: 'Ventas', valores: cierres.map((c) => c.indicadores.ventasUSD ?? null) }]}
            formato={(v) => `US$ ${formatoNumero(v, 0)}`}
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo={suscripcion ? 'Suscriptores y alumnos activos' : 'Cursos vendidos y alumnos activos'}
            descripcion="Los alumnos activos son los que están cursando: necesitan tutores y servidores."
            etiquetas={etiquetas}
            series={[
              suscripcion
                ? { id: 's', nombre: 'Suscriptores', valores: cierres.map((c) => c.indicadores.suscriptores ?? null) }
                : { id: 'c', nombre: 'Cursos vendidos', valores: cierres.map((c) => c.indicadores.cursosVendidos ?? null) },
              { id: 'a', nombre: 'Alumnos activos', valores: cierres.map((c) => c.indicadores.alumnosActivos ?? null) },
            ]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
      </div>

      <div className="tarjeta">
        <h2>Catálogo</h2>
        <p className="secundario chico" style={{ marginBottom: 8 }}>
          Cada curso se graba una vez y se vende muchas veces, pero se <Termino id="vejezCurso">desactualiza</Termino>: su calidad baja con el tiempo (los de tecnología, rápido). La <Termino id="finalizacion">finalización</Termino> sube con la calidad y con tutores.
        </p>
        {cursos.length === 0 ? <p className="secundario chico">Todavía no hay cursos.</p> : (
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead>
                <tr><th>Curso</th><th>Estado</th><th className="n">Calidad</th><th className="n">Calificación</th><th className="n">Alumnos activos</th><th className="n">Ventas/sem</th><th className="n">Terminan</th><th className="n">Precio</th><th></th></tr>
              </thead>
              <tbody>
                {cursos.map((c) => (
                  <tr key={c.id}>
                    <td data-etiqueta="Curso"><b>{c.nombre}</b><div className="secundario muychico">{c.propio ? 'Propio' : `De un instructor (se lleva ${formatoPorcentaje(D.repartoInstructor ?? 0.4, 0)})`} · {c.nivel === 'profesional' ? 'profesional' : 'básico'}</div></td>
                    <td data-etiqueta="Estado">{c.estado === 'produccion' ? <span className="estado aviso">Grabando: faltan {formatoNumero(c.trabajoRestante, 0)} sem.</span> : c.actualizando ? <span className="estado aviso">Actualizando</span> : <span className="estado bien">A la venta</span>}</td>
                    <td data-etiqueta="Calidad" className="n">{formatoNumero(c.calidad, 0)}</td>
                    <td data-etiqueta="Calificación" className="n">{c.estado === 'activo' ? `${formatoNumero(c.calificacion, 1)} ★` : '—'}</td>
                    <td data-etiqueta="Alumnos activos" className="n">{formatoNumero(c.alumnosActivos, 0)}</td>
                    <td data-etiqueta="Ventas/sem" className="n">{formatoNumero(c.ventasSemana, 0)}</td>
                    <td data-etiqueta="Terminan" className="n">{c.estado === 'activo' ? formatoPorcentaje(c.finalizacion, 0) : '—'}</td>
                    <td data-etiqueta="Precio" className="n">{suscripcion ? '—' : formatoMoneda(precioCurso(p, e, tema(c.temaId), o, c), moneda)}</td>
                    <td>
                      {c.estado === 'activo' && (
                        <div className="fila" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                          <button className="boton chico" disabled={c.actualizando} onClick={() => accion({ tipo: 'actualizarCurso', cursoId: c.id }, false)}>Actualizar</button>
                          <button className="boton chico" onClick={() => accion({ tipo: 'retirarCurso', cursoId: c.id }, false)}>Retirar</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Grabar un curso nuevo</h2>
          <label className="campo">
            <span>Tema</span>
            <select value={nuevo.temaId} onChange={(ev) => setNuevo({ ...nuevo, temaId: ev.target.value })}>
              {temas().map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
          </label>
          <p className="secundario muychico">{tn.descripcion} Lo compran unas {formatoNumero(tn.demandaSemanal[e.pais])} personas por semana {e.pais === 'AR' ? 'en español (Argentina y el resto de Latinoamérica)' : 'en el país'} (crece {formatoPorcentaje(tn.tendencia, 0)} por año); lo termina el {formatoPorcentaje(tn.finalizacionTipica, 0)}.</p>
          <div className="grilla dos">
            <label className="campo">
              <span>Quién lo hace</span>
              <Segmentado opciones={[{ id: 'propio', nombre: 'Tu equipo' }, { id: 'instructor', nombre: 'Un instructor' }]} valor={nuevo.propio ? 'propio' : 'instructor'} onCambio={(v) => setNuevo({ ...nuevo, propio: v === 'propio' })} />
            </label>
            <label className="campo">
              <span>Nivel</span>
              <Segmentado opciones={[{ id: 'basico', nombre: 'Básico' }, { id: 'profesional', nombre: 'Profesional' }]} valor={nuevo.nivel} onCambio={(v) => setNuevo({ ...nuevo, nivel: v })} />
            </label>
          </div>
          <p className="chico">
            Cuesta <b>{formatoMoneda(costoProduccion(p, e, tn, nuevo.propio, nuevo.nivel), moneda)}</b> y lleva {formatoNumero(trabajoProduccion(tn, nuevo.propio, nuevo.nivel), 0)} semanas de trabajo de una persona del equipo de contenidos.
            {nuevo.propio ? ' La calidad depende de tu equipo y de la dirección de contenidos.' : ` El instructor trae el contenido (calidad incierta) y se lleva ${formatoPorcentaje(D.repartoInstructor ?? 0.4, 0)} de cada venta.`}
            {nuevo.nivel === 'profesional' ? ' Profesional: más largo y mejor, se vende 40% más caro.' : ''}
          </p>
          <div className="fila"><button className="boton primario" onClick={() => accion({ tipo: 'producirCurso', temaId: nuevo.temaId, propio: nuevo.propio, nivel: nuevo.nivel }, false)}>Empezar a grabar</button></div>
        </div>

        <div className="tarjeta pila">
          <h2>Precios y empresas</h2>
          {suscripcion ? (
            <label className="campo">
              <span>Suscripción mensual a todo el catálogo</span>
              <CampoMoneda valor={o.precioSuscripcion} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', suscripcion: c }, false)} />
            </label>
          ) : (
            <div className="campo">
              <span>Precio de los cursos respecto de lo típico: <b>{formatoPorcentaje(o.factorPrecio, 0)}</b></span>
              <div className="fila">
                {[0.6, 0.8, 1, 1.2, 1.5].map((x) => <button key={x} className={`boton chico ${Math.abs(o.factorPrecio - x) < 0.01 ? 'primario' : ''}`} onClick={() => accion({ tipo: 'precios', factor: x })}>{formatoPorcentaje(x, 0)}</button>)}
              </div>
              <p className="secundario muychico">Las plataformas gigantes venden con descuentos enormes: competir por precio es difícil; los cursos mejores aguantan precios más altos.</p>
            </div>
          )}
          <Interruptor valor={o.empresas} onCambio={(v) => accion({ tipo: 'empresas', activo: v }, false)}>
            Vender <Termino id="licenciaEmpresa">licencias a empresas</Termino> ({formatoMoneda(desdeUSD(p, e.pais, (D.licenciaAsientoAnioUSD ?? 240) * D.ajusteSegmento[e.segmento].precio, 'software'), moneda)} por empleado por año)
          </Interruptor>
          <p className="secundario muychico">Hacen falta vendedores (en Equipo) y al menos 3 cursos. Se cobra por adelantado; renuevan si sus empleados terminan los cursos.</p>
          {o.contratos.length > 0 && (
            <ul className="lista-simple chico">
              {o.contratos.map((k) => <li key={k.id}>{k.empresa}: {formatoNumero(k.asientos)} empleados, {formatoMoneda(k.precioAnual, moneda)} por año · vence en {Math.max(0, k.semanaFin - p.semana)} semanas</li>)}
            </ul>
          )}
        </div>
      </div>

      <div className="tarjeta">
        <h2>Demanda por tema</h2>
        {dem.length === 0 ? <p className="secundario chico">Cuando tengas cursos a la venta, acá vas a ver cuánta gente compra de cada tema y qué parte te toca.</p> : (
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead><tr><th>Tema</th><th className="n">Compradores/semana</th><th className="n">Tu parte</th><th className="n">Te piden/semana</th></tr></thead>
              <tbody>
                {dem.map((x) => (
                  <tr key={x.temaId}>
                    <td data-etiqueta="Tema"><b>{tema(x.temaId).nombre}</b></td>
                    <td data-etiqueta="Compradores/semana" className="n">{formatoNumero(x.mercado, 0)}</td>
                    <td data-etiqueta="Tu parte" className="n">{formatoPorcentaje(x.parte, 1)}</td>
                    <td data-etiqueta="Te piden/semana" className="n"><Valor texto={formatoNumero(x.pedidos, 1)} titulo={`Demanda de ${tema(x.temaId).nombre}`} pasos={x.pasos} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
