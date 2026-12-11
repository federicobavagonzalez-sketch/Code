// Consultoras, agencias y software a medida (sección "Proyectos"): la pirámide (quién hace qué y a qué tarifa), cuánto factura cada hora,
// qué trabajos aceptás, las propuestas que se están preparando, los proyectos en curso y los clientes.

import { datosPais, monedaDe } from '../../motor/contexto';
import { area, areaDelFundador, personas, sueldoArea } from '../../motor/empresa/equipo';
import { familiaDe } from '../../motor/familias';
import {
  AREA_NIVEL, NIVELES, calidadServicio, capacidad, datosServicios, horasCartera, iaDisponible, probabilidadCierre, tarifaReferencia, tarifaReferenciaUSD, tipoProyecto,
} from '../../motor/familias/servicios';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoServicios } from '../../motor/tipos';
import type { ClienteServicio, CobroServicio, NivelServicio } from '../../datos/tipos';
import { CampoMoneda, Deslizador, Interruptor, Metricas, Progreso, Segmentado, Termino } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { aUnidades, ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const NOMBRE_NIVEL: Record<string, Record<NivelServicio, string>> = {
  consultora: { junior: 'Analistas', senior: 'Consultores seniors', gerente: 'Gerentes y socios' },
  agencia: { junior: 'Diseñadores y redactores', senior: 'Creativos seniors', gerente: 'Ejecutivos de cuentas' },
  aMedida: { junior: 'Programadores juniors', senior: 'Programadores seniors', gerente: 'Líderes de proyecto' },
};
const ORIGEN: Record<ClienteServicio, string> = { pyme: 'Empresa mediana', grande: 'Empresa grande', gobierno: 'Gobierno', exterior: 'Del exterior' };
const COBRO: Record<CobroServicio, string> = { hora: 'Por hora', fijo: 'Precio cerrado', abono: 'Abono mensual', exito: 'Por resultado' };

export function OperacionServicios({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoServicios;
  const D = datosServicios(e);
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const nombres = NOMBRE_NIVEL[e.rubro] ?? NOMBRE_NIVEL.consultora;
  const exporta = e.pais === 'AR' && (D.fraccionExterior ?? 0) > 0;

  const n = Math.min(36, o.meses.length, e.historial.length);
  const { etiquetas } = ultimosMeses(e, n);
  const meses = o.meses.slice(-n);
  const cap = capacidad(p, e);
  const cal = calidadServicio(p, e, o, cap).valor;
  const cartera = horasCartera(o);
  const capSemana = cap.facturables.junior + cap.facturables.senior + cap.facturables.gerente;
  const dp = datosPais(e.pais);
  const cargas = (1 + dp.impuestos.cargasSociales) * (dp.aguinaldo ? 13 / 12 : 1);
  const fundador = areaDelFundador(p, e);
  const ia = iaDisponible(p, o);
  const sem = o.semana;
  const proyectos = [...o.proyectos].sort((a, b) => Number(a.recurrente) - Number(b.recurrente) || b.semanaInicio - a.semanaInicio);
  const clientes = [...o.clientes].sort((a, b) => b.facturado12 - a.facturado12);
  const localDe = (enDolares: boolean, c: number) => (enDolares ? Math.round(c * p.mundo.paises[e.pais].tipoDeCambio) : c);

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
              titulo="Lo facturado cada mes"
              etiquetas={etiquetas}
              series={[
                { id: 'honorarios', nombre: 'Honorarios', valores: meses.map((m) => aUnidades(m.ingresosPropios)) },
                ...(e.rubro === 'agencia' ? [{ id: 'medios', nombre: 'Anuncios de clientes', valores: meses.map((m) => aUnidades(m.medios)) }] : []),
              ]}
              formato={(v) => formatoMonedaCorto(v * 100, moneda)}
              descripcion={e.rubro === 'agencia' ? 'Los anuncios que comprás para tus clientes pasan por tu caja, pero no son tuyos: lo tuyo es la comisión.' : 'Horas, proyectos cerrados, abonos y bonos por resultado.'}
            />
          </div>
          <div className="tarjeta">
            <GraficoLineas
              titulo="Horas que se podían facturar y las que se facturaron"
              etiquetas={etiquetas}
              series={[
                { id: 'disponibles', nombre: 'Se podían facturar', valores: meses.map((m) => Math.round(m.horasDisponibles)) },
                { id: 'facturables', nombre: 'Facturadas', valores: meses.map((m) => Math.round(m.horasFacturables)) },
              ]}
              formato={(v) => `${formatoNumero(v)} h`}
              enteros
              descripcion="La distancia entre las dos líneas son horas que pagaste y nadie te compró."
            />
          </div>
        </div>
      )}

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Tu <Termino id="piramide">pirámide</Termino> esta semana</h2>
          <span className="secundario chico">Calidad del trabajo: <b>{formatoNumero(cal, 0)}</b>/100 · se dice de vos: <b>{formatoNumero(o.reputacion, 0)}</b>/100</span>
        </div>
        <div className="tabla-cont">
          <table className="tabla">
            <thead>
              <tr>
                <th>Nivel</th>
                <th className="n">Personas</th>
                <th className="n">Tarifa por hora</th>
                <th className="n">Sueldo por hora facturable</th>
                <th className="n">Horas facturables</th>
                <th className="n">Pedidas por los proyectos</th>
                <th className="n"><Termino id="ocupacion">Ocupación</Termino></th>
              </tr>
            </thead>
            <tbody>
              {NIVELES.map((nv) => {
                const a = area(e, AREA_NIVEL[nv]);
                const gente = personas(a);
                const h = sem.horas[nv];
                const costoHora = gente > 0 ? (sueldoArea(p, e, a) * cargas) / (D.horasSemana * D.facturableMax[nv] * (52 / 12)) : 0;
                const ocup = h.disponibles > 0 ? h.facturables / h.disponibles : 0;
                return (
                  <tr key={nv}>
                    <td>{nombres[nv]}{nv === 'gerente' && fundador ? <div className="secundario muychico">Incluye tu tiempo</div> : null}</td>
                    <td className="n">{formatoNumero(gente)}</td>
                    <td className="n">{formatoMoneda(o.tarifas[nv], moneda)}</td>
                    <td className="n">{gente > 0 ? formatoMoneda(Math.round(costoHora), moneda) : '—'}</td>
                    <td className="n">{formatoNumero(cap.facturables[nv], 0)} h</td>
                    <td className="n">{formatoNumero(h.pedidas, 0)} h</td>
                    <td className="n">{h.disponibles > 0 ? <span className={`estado ${ocup >= 0.75 ? 'bien' : ocup < 0.55 ? 'alerta' : ''}`}>{formatoPorcentaje(ocup, 0)}</span> : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="secundario chico">
          El sueldo por hora incluye cargas sociales y se reparte solo entre las horas que se pueden facturar (el resto es vacaciones, capacitación, vender y dirigir).
          {sem.sustituidas > 1 ? ` Esta semana ${formatoNumero(sem.sustituidas, 0)} horas las hizo gente de otro nivel: un senior haciendo trabajo de junior se cobra como junior, y un junior haciendo trabajo de senior tarda más y baja la calidad.` : ''}
          {' '}Para preparar <Termino id="propuesta">propuestas</Termino> quedan unas {formatoNumero(cap.preparacion, 0)} horas por semana (los gerentes y algo de los seniors).
        </p>
        <p className="secundario chico">
          <Termino id="cartera">Trabajo firmado</Termino>: {formatoNumero(cartera, 0)} horas{capSemana > 0 && cartera > 0 ? `, unas ${formatoNumero(cartera / capSemana, 1)} semanas con tu equipo actual` : ''}. Para contratar o despedir, andá a Equipo.
        </p>
      </div>

      <div className="tarjeta pila">
        <h2>Tarifas y cómo cobrás</h2>
        <p className="secundario chico">
          Tarifa de mercado ({e.segmento}): {NIVELES.map((nv) => `${nombres[nv].toLowerCase()} ${formatoMoneda(Math.round(tarifaReferencia(p, e, nv) * D.factorSegmento[e.segmento]), moneda)}`).join(' · ')}. Se cobra la tarea, no la persona. Las tarifas nuevas rigen para las propuestas que se presenten desde ahora.
        </p>
        <div className="grilla tres">
          {NIVELES.map((nv) => (
            <label key={nv} className="campo"><span>{nombres[nv]} (por hora)</span><CampoMoneda valor={o.tarifas[nv]} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', [nv]: c }, false)} /></label>
          ))}
        </div>
        {exporta && (
          <>
            <p className="secundario chico">
              <Termino id="exportacionServicios">Clientes del exterior</Termino>: se cobra en dólares, sin IVA. Tarifa de mercado: {NIVELES.map((nv) => `US$ ${formatoNumero(tarifaReferenciaUSD(p, e, nv), 0)}`).join(' · ')}.
            </p>
            <div className="grilla tres">
              {NIVELES.map((nv) => (
                <label key={nv} className="campo"><span>{nombres[nv]} afuera (US$ por hora)</span><CampoMoneda valor={o.tarifasUSD[nv] * 100} moneda="USD" onCambio={(c) => accion({ tipo: 'precios', [`${nv}USD`]: c / 100 }, false)} /></label>
              ))}
            </div>
          </>
        )}
        <div className="grilla dos">
          <label className="campo">
            <span>Cómo cobrás los proyectos nuevos</span>
            <Segmentado opciones={D.cobros.map((c) => ({ id: c.id, nombre: c.nombre }))} valor={o.cobro} onCambio={(v) => accion({ tipo: 'precios', cobro: v }, false)} />
          </label>
          <Deslizador etiqueta="Descuento para ganar propuestas" valor={o.descuento} min={0} max={0.4} paso={0.05} texto={formatoPorcentaje(o.descuento, 0)} onCambio={(v) => accion({ tipo: 'precios', descuento: v })} />
        </div>
        <p className="secundario chico">{D.cobros.find((c) => c.id === o.cobro)?.descripcion} Los abonos (cuentas y equipos dedicados) se cobran siempre por mes.</p>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Qué trabajos aceptás</h2>
          {D.tiposProyecto.map((t) => (
            <div key={t.id}>
              <Interruptor valor={o.tiposActivos.includes(t.id)} onCambio={(v) => accion({ tipo: 'tipoTrabajo', id: t.id, activo: v }, false)}>{t.nombre}</Interruptor>
              <p className="secundario muychico" style={{ margin: '2px 0 0 46px' }}>
                {t.descripcion} {t.recurrente ? `${formatoNumero(t.horas[0])}–${formatoNumero(t.horas[1])} h por mes, contratos de ${t.semanas[0]} meses.` : `${formatoNumero(t.horas[0])}–${formatoNumero(t.horas[1])} h en ${t.semanas[0]}–${t.semanas[1]} semanas.`}{t.concurso ? ' Se gana en concurso.' : ''}
              </p>
            </div>
          ))}
          <Deslizador etiqueta="No presentarte a trabajos de menos de" valor={o.minimoHoras} min={0} max={1000} paso={50} texto={o.minimoHoras > 0 ? `${formatoNumero(o.minimoHoras)} horas` : 'todos'} onCambio={(v) => accion({ tipo: 'minimoHoras', valor: v })} />
          <p className="secundario chico">Cada propuesta lleva horas de tus gerentes que nadie paga. Rechazar lo chico deja tiempo para lo grande, pero llegan menos trabajos.</p>
        </div>
        <div className="tarjeta pila">
          <h2>Especialidad</h2>
          <div className="opciones">
            <button className={`opcion ${o.especialidad === null ? 'activo' : ''}`} onClick={() => accion({ tipo: 'especialidad', id: null }, false)}>
              <span className="t">De todo un poco</span>
              <span className="d">Te llegan todos los pedidos, pero competís contra todos.</span>
            </button>
            {D.especialidades.map((x) => (
              <button key={x.id} className={`opcion ${o.especialidad === x.id ? 'activo' : ''}`} onClick={() => accion({ tipo: 'especialidad', id: x.id }, false)}>
                <span className="t">{x.nombre}</span>
                <span className="d">{x.descripcion}</span>
              </button>
            ))}
          </div>
          <p className="secundario chico">Especializado te llega más o menos el {formatoPorcentaje(D.fraccionEspecialidad, 0)} de los pedidos, pero ganás más seguido, aceptan mejor precio y el trabajo sale mejor.</p>
          <hr className="separador" />
          <h3>Inteligencia artificial</h3>
          <Deslizador etiqueta="Parte del trabajo de juniors que hace la IA" valor={o.automatizacion} min={0} max={Math.max(0.01, ia)} paso={0.01} texto={formatoPorcentaje(o.automatizacion, 0)} onCambio={(v) => accion({ tipo: 'automatizacion', valor: v })} />
          <p className="secundario chico">Hoy las herramientas pueden hacer hasta el {formatoPorcentaje(ia, 0)}. Tus juniors terminan antes (más horas libres para otros proyectos) y pagás licencias. Pero los clientes también lo saben: si cobrás por hora, se facturan menos horas; y las tarifas de los juniors del mercado bajan año a año.</p>
          {e.rubro === 'agencia' && (
            <>
              <hr className="separador" />
              <Interruptor valor={o.compraMedios} onCambio={(v) => accion({ tipo: 'compraMedios', activo: v }, false)}>Comprar vos los anuncios de tus clientes</Interruptor>
              <p className="secundario chico">
                <Termino id="medios">Comprando los medios</Termino> cobrás la comisión entera ({formatoPorcentaje(D.comisionMedios ?? 0, 0)}) y una bonificación de los medios por volumen, y los clientes valoran no tener que hacerlo. Pero les pagás a los medios a {D.semanasPagoMedios ?? 4} semanas y los clientes te pagan a su plazo: ponés la plata en el medio, y si uno no paga, la perdés.
              </p>
            </>
          )}
        </div>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Propuestas ({o.propuestas.length})</h2>
          <span className="secundario chico">Esta semana llegaron {formatoNumero(sem.pedidos)} pedidos. Ganadas: {formatoNumero(sem.ganadas)} · perdidas: {formatoNumero(sem.perdidas)}.</span>
        </div>
        {o.propuestas.length === 0 ? (
          <p className="secundario">Sin propuestas abiertas. Los pedidos los traen tus gerentes, vos, tu reputación, los clientes que vuelven y el marketing.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Cliente</th><th>Trabajo</th><th className="n">Horas</th><th>Estado</th><th className="n">Chance de ganarla</th><th></th></tr></thead>
              <tbody>
                {o.propuestas.slice(0, 25).map((x) => {
                  const t = tipoProyecto(e, x.tipo);
                  const pr = probabilidadCierre(p, e, o, t, x.clienteId !== null, cal).valor;
                  return (
                    <tr key={x.id}>
                      <td>{x.cliente}<div className="secundario muychico">{ORIGEN[x.origen]}{x.clienteId ? ' · ya trabajó con vos' : ''}</div></td>
                      <td className="chico">{t.nombre}{t.concurso ? ' (concurso)' : ''}</td>
                      <td className="n">{t.recurrente ? `${formatoNumero(x.horas, 0)} h/mes` : `${formatoNumero(x.horas, 0)} h`}</td>
                      <td className="chico" style={{ minWidth: 140 }}>
                        {x.estado === 'preparando' ? (
                          <>
                            <Progreso valor={1 - x.prepFaltan / Math.max(1, x.prepTotal)} />
                            <span className="muychico secundario">Preparando: faltan {formatoNumero(x.prepFaltan, 0)} de {formatoNumero(x.prepTotal, 0)} h</span>
                          </>
                        ) : (
                          <span>El cliente decide ({x.semanasEspera}/{x.semanasDecision} semanas)</span>
                        )}
                      </td>
                      <td className="n">{formatoPorcentaje(pr, 0)}</td>
                      <td className="n">{x.estado === 'preparando' && <button className="boton chico secundario" onClick={() => accion({ tipo: 'descartar', id: x.id }, false)}>Descartar</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {o.propuestas.length > 25 && <p className="secundario chico">Y {formatoNumero(o.propuestas.length - 25)} más.</p>}
          </div>
        )}
        <p className="secundario chico">La chance sale de la calidad de tu equipo y tu reputación contra la de los competidores, tu precio contra el del mercado y si el cliente ya te conoce. Descartar libera horas de preparación para las otras.</p>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Proyectos en curso ({o.proyectos.length})</h2>
          <span className="secundario chico">Horas pasadas del presupuesto: con precio cerrado las ponés vos (<Termino id="horasPasadas">qué es</Termino>).</span>
        </div>
        {proyectos.length === 0 ? (
          <p className="secundario">Sin proyectos. Cada propuesta ganada se vuelve un proyecto con su equipo y sus horas.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Cliente</th><th>Cómo se cobra</th><th className="n">Avance</th><th className="n">Facturado</th><th className="n">Contento</th></tr></thead>
              <tbody>
                {proyectos.slice(0, 30).map((x) => {
                  const t = tipoProyecto(e, x.tipo);
                  const pasado = !x.recurrente && x.horasHechas > x.horasPresupuestadas;
                  const semanas = p.semana - x.semanaInicio;
                  const atrasado = !x.recurrente && semanas > x.semanasPlan;
                  return (
                    <tr key={x.id}>
                      <td>{x.cliente}<div className="secundario muychico">{t.nombre} · {ORIGEN[x.origen]}</div></td>
                      <td className="chico">
                        {x.recurrente ? `Abono de ${formatoMoneda(localDe(x.enDolares, x.monto), moneda)}/mes` : x.cobro === 'hora' ? 'Por hora' : `${COBRO[x.cobro]} (${formatoMoneda(localDe(x.enDolares, x.monto), moneda)})`}
                        {x.recurrente && x.vence !== undefined ? <div className="secundario muychico">Renueva en {formatoNumero(Math.max(0, x.vence - p.semana))} semanas</div> : null}
                        {x.medios ? <div className="secundario muychico">Anuncios: {formatoMoneda(x.medios, moneda)}/mes</div> : null}
                      </td>
                      <td className="n" style={{ minWidth: 160 }}>
                        <Progreso valor={Math.min(1, x.horasHechas / Math.max(1, x.horasPresupuestadas))} color={pasado ? 'var(--peligro)' : undefined} />
                        <span className="muychico secundario" style={pasado ? { color: 'var(--peligro)' } : undefined}>
                          {x.recurrente
                            ? `Este mes ${formatoNumero(x.horasHechas, 0)} de ${formatoNumero(x.horasPresupuestadas, 0)} h`
                            : `${formatoNumero(x.horasHechas, 0)} de ${formatoNumero(x.horasPresupuestadas, 0)} h${pasado ? ' (se pasó)' : ''} · semana ${formatoNumero(semanas)} de ${formatoNumero(x.semanasPlan)}${atrasado ? ' (atrasado)' : ''}`}
                        </span>
                      </td>
                      <td className="n">{formatoMoneda(localDe(x.enDolares, x.facturado), moneda)}</td>
                      <td className="n"><span className={`estado ${x.satisfaccion < 45 ? 'alerta' : x.satisfaccion > 70 ? 'bien' : ''}`}>{formatoNumero(x.satisfaccion, 0)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {proyectos.length > 30 && <p className="secundario chico">Y {formatoNumero(proyectos.length - 30)} más.</p>}
          </div>
        )}
      </div>

      <div className="tarjeta">
        <h2>Clientes ({o.clientes.length})</h2>
        {clientes.length === 0 ? (
          <p className="secundario">Todavía ninguno.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Cliente</th><th className="n">Proyectos</th><th className="n">Facturado en 12 meses</th><th className="n">Contento</th></tr></thead>
              <tbody>
                {clientes.slice(0, 20).map((c) => (
                  <tr key={c.id}>
                    <td>{c.nombre}<div className="secundario muychico">{ORIGEN[c.origen]}</div></td>
                    <td className="n">{formatoNumero(c.proyectos)}</td>
                    <td className="n">{formatoMoneda(c.facturado12, moneda)}</td>
                    <td className="n"><span className={`estado ${c.satisfaccion < 45 ? 'alerta' : c.satisfaccion > 70 ? 'bien' : ''}`}>{formatoNumero(c.satisfaccion, 0)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {clientes.length > 20 && <p className="secundario chico">Se muestran los 20 que más facturaron de {formatoNumero(clientes.length)}.</p>}
          </div>
        )}
        <p className="secundario chico">Un cliente contento vuelve con otro trabajo (sin concurso y más fácil de ganar) y te recomienda. Si uno solo es gran parte de lo que facturás, estás en sus manos (<Termino id="concentracion">concentración</Termino>).</p>
      </div>
    </div>
  );
}
