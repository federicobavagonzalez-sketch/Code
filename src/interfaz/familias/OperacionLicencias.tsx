// Software con licencia: el sistema (hoja de ruta), el precio de la licencia, el mantenimiento y las horas,
// a quién le vendés, los revendedores, las implementaciones en curso y las ventas que se están negociando.

import { RUBRO_LICENCIAS } from '../../datos/rubros/licencias';
import { desdeUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import { capacidadHorasSemana, horasPendientes } from '../../motor/familias/software-licencias';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoLicencias } from '../../motor/tipos';
import { CampoMoneda, Deslizador, Interruptor, Metricas, Progreso, Segmentado, Termino } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { aUnidades, ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';
import { HojaDeRuta } from './HojaDeRuta';

const D = RUBRO_LICENCIAS;
const ETAPAS: Record<string, string> = { calificacion: 'Calificación', demo: 'Demo', propuesta: 'Propuesta', negociacion: 'Negociación' };
const EFECTOS: Record<string, string> = { menosHoras: '30% menos horas por instalación', web: 'menos clientes se van a la nube', menosSoporte: 'menos consultas al soporte' };

export function OperacionLicencias({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoLicencias;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const pr = o.precios;
  const ref = (usd: number) => desdeUSD(p, e.pais, usd, 'software');

  // Gráficos: lo que se facturó cada mes, separado por tipo, y los clientes.
  const n = Math.min(36, o.meses.length, e.historial.length);
  const { cierres, etiquetas } = ultimosMeses(e, n);
  const meses = o.meses.slice(-n);
  const cap = capacidadHorasSemana(p, e);
  const pend = horasPendientes(o);
  const clientes = [...o.clientes].sort((a, b) => b.semanaAlta - a.semanaAlta);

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
                { id: 'licencias', nombre: 'Licencias', valores: meses.map((m) => aUnidades(m.licencias)) },
                { id: 'servicios', nombre: 'Implementación', valores: meses.map((m) => aUnidades(m.servicios)) },
                { id: 'mantenimiento', nombre: 'Mantenimiento', valores: meses.map((m) => aUnidades(m.mantenimiento)) },
              ]}
              formato={(v) => formatoMonedaCorto(v * 100, moneda)}
              descripcion="Las licencias se cobran una vez; el mantenimiento, todos los años; la implementación, por hora o a precio cerrado."
            />
          </div>
          <div className="tarjeta">
            <GraficoLineas
              titulo="Clientes"
              etiquetas={etiquetas}
              series={[{ id: 'clientes', nombre: 'Clientes', valores: cierres.map((c) => c.indicadores.clientes ?? 0) }]}
              formato={(v) => formatoNumero(v)}
              enteros
            />
          </div>
        </div>
      )}

      <HojaDeRuta
        o={o}
        datos={D.funciones}
        accion={accion}
        columna={{
          titulo: 'Para quién',
          valor: (id) => {
            const d = D.funciones.find((x) => x.id === id)!;
            const quien = d.valorPyme >= d.valorGrande * 1.5 ? 'Concesionarias chicas' : d.valorGrande >= d.valorPyme * 1.5 ? 'Grupos grandes' : 'Todos';
            return `${quien}${d.exigidaPorGrandes ? ' · los grupos la exigen' : ''}${d.efecto && EFECTOS[d.efecto] ? ` · ${EFECTOS[d.efecto]}` : ''}`;
          },
        }}
        nota={`Con la primera versión hecha a la mitad ya podés mostrar una demo y empezar a negociar; nadie firma hasta que está terminada.`}
      />

      <div className="tarjeta pila">
        <h2>Precios</h2>
        <p className="secundario chico">
          Referencia del mercado ({e.segmento}): licencia {formatoMoneda(ref(D.precioPuesto[e.segmento]), moneda)} por puesto; hora de implementación {formatoMoneda(ref(D.tarifaHoraUSD[e.segmento]), moneda)}; mantenimiento {formatoPorcentaje(D.mantenimientoTipico, 0)} de la licencia por año. Los precios nuevos rigen para las ventas que se cierren desde ahora.
        </p>
        <div className="grilla tres">
          <label className="campo"><span><Termino id="licencia">Licencia</Termino> por puesto</span><CampoMoneda valor={pr.puesto} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', puesto: c }, false)} /></label>
          <label className="campo"><span>Hora de <Termino id="implementacion">implementación</Termino></span><CampoMoneda valor={pr.hora} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', hora: c }, false)} /></label>
        </div>
        <div className="grilla dos">
          <Deslizador etiqueta="Mantenimiento anual (parte de la licencia)" valor={pr.mantenimiento} min={0} max={0.4} paso={0.01} texto={formatoPorcentaje(pr.mantenimiento, 0)} onCambio={(v) => accion({ tipo: 'precios', mantenimiento: v })} />
          <Deslizador etiqueta="Descuento máximo para cerrar una venta" valor={pr.descuentoMaximo} min={0} max={0.5} paso={0.05} texto={formatoPorcentaje(pr.descuentoMaximo, 0)} onCambio={(v) => accion({ tipo: 'precios', descuentoMaximo: v })} />
        </div>
        <label className="campo">
          <span>Cómo cobrás la implementación</span>
          <Segmentado
            opciones={[{ id: 'porHora', nombre: 'Por hora' }, { id: 'precioFijo', nombre: 'Precio cerrado' }]}
            valor={pr.implementacion}
            onCambio={(v) => accion({ tipo: 'precios', implementacion: v }, false)}
          />
        </label>
        <p className="secundario chico">
          {pr.implementacion === 'porHora'
            ? 'Por hora: el cliente paga todas las horas que lleve, pero si el proyecto se pasa del presupuesto se enoja.'
            : 'Precio cerrado: cobrás el presupuesto más un 15% (30% al firmar, el resto al terminar). Cierra más ventas, pero si el proyecto se pasa de horas, las ponés vos.'}
          {' '}Un mantenimiento más caro que lo habitual hace que más clientes lo dejen al cumplir el año.
        </p>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>A quién le vendés</h2>
          <Interruptor valor={o.vendeA.pymes} onCambio={(v) => accion({ tipo: 'vendeA', pymes: v, grandes: o.vendeA.grandes }, false)}>Concesionarias chicas y medianas</Interruptor>
          <Interruptor valor={o.vendeA.grandes} onCambio={(v) => accion({ tipo: 'vendeA', pymes: o.vendeA.pymes, grandes: v }, false)}>Grupos de concesionarias</Interruptor>
          <p className="secundario chico">Los grupos compran muchos puestos, pero tardan el doble en decidir, pagan a 60–90 días, exigen funciones (varias sucursales, conexión con las automotrices) y sus instalaciones son más difíciles.</p>
          <hr className="separador" />
          <Interruptor valor={o.revendedores} onCambio={(v) => accion({ tipo: 'revendedores', activo: v }, false)}>Vender también con revendedores</Interruptor>
          <p className="secundario chico">Consultoras y estudios contables que ya atienden concesionarias te traen oportunidades sin ocupar a tus vendedores, pero se quedan con el {formatoPorcentaje(D.comisionRevendedor, 0)} de cada licencia que venden.</p>
        </div>
        <div className="tarjeta pila">
          <h2>El mercado</h2>
          <p className="chico">
            Cada año hay menos concesionarias que compran licencias: una parte se pasa a sistemas en la nube. Hoy el mercado es un {formatoPorcentaje(fam.metricas(p, e).find((m) => m.id === 'mercado')?.valor ?? 1, 0)} del de 2026.
          </p>
          {o.nube > 0 && <p className="nota peligro">Un competidor lanzó su sistema en la nube: más clientes dejan el mantenimiento y menos concesionarias compran licencias. La versión web te protege en parte.</p>}
          {o.gigante > 0 && <p className="nota peligro">Un competidor grande está regalando la migración: cuesta más cerrar ventas y retener clientes.</p>}
          {o.aMedidaPendiente > 0.5 && <p className="nota">Ingeniería tiene {formatoNumero(o.aMedidaPendiente, 0)} semanas de trabajo comprometidas en adaptaciones: van antes que las funciones nuevas.</p>}
        </div>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Implementaciones en curso ({o.proyectos.length})</h2>
          <span className="secundario chico">Tus consultores rinden {formatoNumero(cap, 0)} horas por semana. Pendientes: {formatoNumero(pend, 0)} horas.{cap === 0 && pend > 0 ? ' Sin consultores nadie instala: contratalos en Equipo.' : ''}</span>
        </div>
        {o.proyectos.length === 0 ? (
          <p className="secundario">Sin proyectos. Cada venta trae uno: instalar, pasar los datos del sistema viejo y capacitar a la gente.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Cliente</th><th>Cómo se cobra</th><th className="n">Avance</th><th className="n">Facturado</th></tr></thead>
              <tbody>
                {o.proyectos.map((x) => {
                  const pasado = x.horasHechas > x.horasPresupuestadas;
                  return (
                    <tr key={x.id}>
                      <td>{x.nombre}<div className="secundario muychico">Hace {formatoNumero(p.semana - x.semanaInicio)} semanas</div></td>
                      <td className="chico">{x.precioFijo ? `Precio cerrado (${formatoMoneda(x.montoFijo, moneda)})` : `Por hora (${formatoMoneda(x.tarifa, moneda)})`}</td>
                      <td className="n" style={{ minWidth: 150 }}>
                        <Progreso valor={Math.min(1, x.horasHechas / Math.max(1, x.horasPresupuestadas))} color={pasado ? 'var(--peligro)' : undefined} />
                        <span className="muychico secundario" style={pasado ? { color: 'var(--peligro)' } : undefined}>{formatoNumero(x.horasHechas, 0)} de {formatoNumero(x.horasPresupuestadas, 0)} h presupuestadas{pasado ? ' (se pasó)' : ''}</span>
                      </td>
                      <td className="n">{formatoMoneda(x.facturado, moneda)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <h2>Ventas en negociación ({o.oportunidades.length})</h2>
          {o.oportunidades.length === 0 ? (
            <p className="secundario">Sin oportunidades abiertas. Las traen tus vendedores, las ferias, las revistas del sector, los clientes contentos y vos.</p>
          ) : (
            <div className="tabla-cont">
              <table className="tabla">
                <thead><tr><th>Concesionaria</th><th>Etapa</th><th className="n">Puestos</th><th className="n">Semanas</th></tr></thead>
                <tbody>
                  {o.oportunidades.slice(0, 30).map((x) => (
                    <tr key={x.id}>
                      <td>{x.nombre}{x.revendedor ? <span className="secundario muychico"> · revendedor</span> : null}</td>
                      <td>{ETAPAS[x.etapa]}</td>
                      <td className="n">{formatoNumero(x.puestos)}</td>
                      <td className="n">{x.semanasTranscurridas}/{x.semanasCiclo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {o.oportunidades.length > 30 && <p className="secundario chico">Y {formatoNumero(o.oportunidades.length - 30)} más.</p>}
            </div>
          )}
        </div>
        <div className="tarjeta">
          <h2>Clientes ({o.clientes.length})</h2>
          {o.clientes.length === 0 ? (
            <p className="secundario">Todavía ninguno.</p>
          ) : (
            <div className="tabla-cont">
              <table className="tabla">
                <thead><tr><th>Cliente</th><th className="n">Puestos</th><th className="n"><Termino id="mantenimiento">Mantenimiento</Termino></th><th className="n">Contento</th></tr></thead>
                <tbody>
                  {clientes.slice(0, 20).map((c) => (
                    <tr key={c.id}>
                      <td>{c.nombre}<div className="secundario muychico">{!c.instalado ? 'Instalando' : c.conMantenimiento ? 'Con mantenimiento' : 'Sin mantenimiento'}</div></td>
                      <td className="n">{formatoNumero(c.puestos)}</td>
                      <td className="n">{c.conMantenimiento ? `${formatoMoneda(c.mantenimientoAnual, moneda)}/año` : '—'}</td>
                      <td className="n"><span className={`estado ${c.satisfaccion < 45 ? 'alerta' : c.satisfaccion > 70 ? 'bien' : ''}`}>{formatoNumero(c.satisfaccion, 0)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {o.clientes.length > 20 && <p className="secundario chico">Se muestran los 20 más nuevos de {formatoNumero(o.clientes.length)}.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
