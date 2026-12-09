// Software en la nube: producto (hoja de ruta, deuda técnica), precios, a quién le vendés,
// servidores, certificación, grandes cuentas y oportunidades.

import { RUBRO_SAAS } from '../../datos/rubros/saas';
import { desdeUSD, importadoUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoSoftware } from '../../motor/tipos';
import { CampoMoneda, CampoNumero, Deslizador, Interruptor, Metricas, Progreso, Segmentado, Termino } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { aUnidades, ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const D = RUBRO_SAAS;
const ETAPAS: Record<string, string> = { calificacion: 'Calificación', demo: 'Demo', propuesta: 'Propuesta', negociacion: 'Negociación' };

export function OperacionSoftware({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoSoftware;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const ref = (usd: number) => desdeUSD(p, e.pais, usd, 'software');
  const pr = o.precios;

  const orden = [...o.hojaDeRuta];
  const mover = (id: string, delta: number) => {
    const pendientes = orden.filter((x) => o.funciones.find((f) => f.id === x)?.estado !== 'lanzada');
    const i = pendientes.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= pendientes.length) return;
    [pendientes[i], pendientes[j]] = [pendientes[j], pendientes[i]];
    accion({ tipo: 'hojaDeRuta', orden: pendientes });
  };
  const funcionesOrdenadas = [
    ...o.funciones.filter((f) => f.estado === 'lanzada'),
    ...orden.map((id) => o.funciones.find((f) => f.id === id)).filter((f): f is NonNullable<typeof f> => !!f && f.estado !== 'lanzada'),
  ];

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Ingresos recurrentes mensuales (MRR)"
            etiquetas={etiquetas}
            series={[{ id: 'mrr', nombre: 'MRR', valores: cierres.map((c) => aUnidades(c.indicadores.mrr ?? 0)) }]}
            formato={(v) => formatoMonedaCorto(v * 100, moneda)}
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Clientes que pagan"
            etiquetas={etiquetas}
            series={[{ id: 'clientes', nombre: 'Clientes', valores: cierres.map((c) => c.indicadores.clientes ?? 0) }]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Producto: hoja de ruta</h2>
          <span className="secundario chico">Los ingenieros construyen en este orden. Subí o bajá lo pendiente.</span>
        </div>
        <div className="tabla-cont">
          <table className="tabla">
            <thead>
              <tr><th>Función</th><th>Para quién</th><th className="n">Avance</th><th></th></tr>
            </thead>
            <tbody>
              {funcionesOrdenadas.map((f) => {
                const d = D.funciones.find((x) => x.id === f.id)!;
                const falta = (d.requiere ?? []).filter((r) => o.funciones.find((x) => x.id === r)?.estado !== 'lanzada');
                return (
                  <tr key={f.id}>
                    <td>
                      <div className="fuerte">{d.nombre}</div>
                      <div className="secundario muychico">{d.descripcion}{falta.length > 0 ? ` Necesita antes: ${falta.map((r) => D.funciones.find((x) => x.id === r)?.nombre).join(', ')}.` : ''}</div>
                    </td>
                    <td className="chico">{d.valorPyme >= d.valorGrande * 1.5 ? 'Pymes' : d.valorGrande >= d.valorPyme * 1.5 ? 'Grandes' : 'Ambos'}{d.exigidaPorGrandes ? ' · exigida por grandes' : ''}</td>
                    <td className="n" style={{ minWidth: 130 }}>
                      {f.estado === 'lanzada' ? (
                        <span className="estado bien">Lanzada</span>
                      ) : (
                        <>
                          <Progreso valor={f.progreso / d.esfuerzo} />
                          <span className="muychico secundario">{formatoNumero(f.progreso, 0)} de {d.esfuerzo} semanas-ingeniero</span>
                        </>
                      )}
                    </td>
                    <td className="n">
                      {f.estado !== 'lanzada' && (
                        <span className="fila" style={{ gap: 4, flexWrap: 'nowrap' }}>
                          <button className="boton chico" aria-label={`Subir ${d.nombre}`} onClick={() => mover(f.id, -1)}>↑</button>
                          <button className="boton chico" aria-label={`Bajar ${d.nombre}`} onClick={() => mover(f.id, 1)}>↓</button>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="grilla dos" style={{ marginTop: 12 }}>
          <Deslizador
            etiqueta="Calidad o velocidad"
            valor={o.velocidad}
            min={0}
            max={1}
            paso={0.05}
            texto={o.velocidad < 0.35 ? 'Prolijo (lento, poca deuda)' : o.velocidad > 0.65 ? 'Rápido (más deuda técnica)' : 'Equilibrado'}
            onCambio={(v) => accion({ tipo: 'velocidad', valor: v })}
          />
          <Deslizador
            etiqueta="Tiempo para pagar la deuda técnica"
            valor={o.asignacionDeuda}
            min={0}
            max={0.6}
            paso={0.05}
            texto={formatoPorcentaje(o.asignacionDeuda, 0)}
            onCambio={(v) => accion({ tipo: 'asignacionDeuda', valor: v })}
          />
        </div>
        <p className="secundario chico" style={{ marginTop: 6 }}>
          <Termino id="deudaTecnica">Deuda técnica</Termino> actual: <b>{formatoNumero(o.deudaTecnica, 0)}/100</b>. Construir rápido te da funciones antes; la deuda frena después y provoca caídas.
        </p>
      </div>

      <div className="tarjeta pila">
        <h2>Precios</h2>
        <p className="secundario chico">Precios de referencia del mercado ({e.segmento}): plan profesional {formatoMoneda(ref(D.precioPyme[e.segmento]), moneda)} por mes; por usuario {formatoMoneda(ref(D.precioUsuario[e.segmento]), moneda)}; grandes cuentas {formatoMoneda(ref(D.precioEmpresa[e.segmento]), moneda)} por usuario.</p>
        <Segmentado
          etiqueta="Modelo de precios"
          opciones={[{ id: 'niveles', nombre: 'Planes (básico y pro)' }, { id: 'porUsuario', nombre: 'Por usuario' }]}
          valor={pr.modelo}
          onCambio={(v) => accion({ tipo: 'precios', modelo: v }, false)}
        />
        <div className="grilla tres">
          {pr.modelo === 'niveles' ? (
            <>
              <label className="campo"><span>Plan básico (por mes)</span><CampoMoneda valor={pr.basico} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', basico: c }, false)} /></label>
              <label className="campo"><span>Plan pro (por mes)</span><CampoMoneda valor={pr.pro} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', pro: c }, false)} /></label>
            </>
          ) : (
            <label className="campo"><span>Precio por usuario (por mes)</span><CampoMoneda valor={pr.porUsuario} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', porUsuario: c }, false)} /></label>
          )}
          <label className="campo"><span>Grandes cuentas: por usuario</span><CampoMoneda valor={pr.empresa} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', empresa: c }, false)} /></label>
        </div>
        <div className="grilla dos">
          <Deslizador etiqueta="Descuento por pagar el año" valor={pr.descuentoAnual} min={0} max={0.4} paso={0.05} texto={formatoPorcentaje(pr.descuentoAnual, 0)} onCambio={(v) => accion({ tipo: 'precios', descuentoAnual: v })} />
          <Deslizador etiqueta="Descuento máximo al negociar con grandes" valor={pr.descuentoNegociacion} min={0} max={0.5} paso={0.05} texto={formatoPorcentaje(pr.descuentoNegociacion, 0)} onCambio={(v) => accion({ tipo: 'precios', descuentoNegociacion: v })} />
        </div>
        <label className="campo">
          <span>Prueba gratis</span>
          <Segmentado
            opciones={[{ id: 'ninguna', nombre: 'Sin prueba' }, { id: 'prueba14', nombre: '14 días' }, { id: 'prueba30', nombre: '30 días' }, { id: 'gratis', nombre: 'Plan gratis (freemium)' }]}
            valor={pr.prueba}
            onCambio={(v) => accion({ tipo: 'precios', prueba: v }, false)}
          />
        </label>
        <div className="fila">
          <button className="boton" onClick={() => { if (confirm('¿Aplicar los precios de lista a los clientes actuales que pagan menos? Entra más plata, pero algunos se van a ir.')) accion({ tipo: 'repreciar' }, false); }}>
            Aplicar precios nuevos a clientes actuales
          </button>
          <span className="secundario chico">Los precios nuevos rigen para clientes nuevos. Subírselos a los actuales trae bajas.</span>
        </div>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>A quién le vendés</h2>
          <Interruptor valor={o.vendeA.pymes} onCambio={(v) => accion({ tipo: 'vendeA', pymes: v, grandes: o.vendeA.grandes }, false)}>Pymes (autoservicio)</Interruptor>
          <Interruptor valor={o.vendeA.grandes} onCambio={(v) => accion({ tipo: 'vendeA', pymes: o.vendeA.pymes, grandes: v }, false)}>Grandes empresas (con vendedores)</Interruptor>
          <p className="secundario chico">Las grandes cuentas necesitan vendedores (en Equipo), funciones que exigen y, muchas veces, certificación. Tardan meses en cerrar, pero pagan mucho y se van poco.</p>
          <hr className="separador" />
          <h3>Certificación de seguridad</h3>
          {o.certificacion.estado === 'no' && (
            <>
              <p className="secundario chico">Las empresas grandes piden una auditoría de seguridad. Cuesta {formatoMoneda(importadoUSD(p, e.pais, D.certificacion.costoUSD), moneda)} y tarda {D.certificacion.semanas} semanas. Necesitás el registro de auditoría lanzado.</p>
              <button className="boton" onClick={() => accion({ tipo: 'certificar' }, false)}>Empezar la certificación</button>
            </>
          )}
          {o.certificacion.estado === 'enCurso' && <p>En curso: faltan {o.certificacion.semanasRestantes} semanas.</p>}
          {o.certificacion.estado === 'vigente' && <p><span className="estado bien">Vigente</span></p>}
        </div>
        <div className="tarjeta pila">
          <h2>Servidores</h2>
          <p className="secundario chico">Uso actual: <b>{formatoNumero(o.semana.usoServidores, 0)}</b> unidades. A demanda pagás lo que usás; reservando capacidad pagás 40% menos por unidad, pero la pagás aunque no la uses.</p>
          <Segmentado
            opciones={[{ id: 'demanda', nombre: 'A demanda' }, { id: 'reservada', nombre: 'Capacidad reservada' }]}
            valor={o.infra.modo}
            onCambio={(v) => accion({ tipo: 'infra', modo: v, reservada: Math.round(o.semana.usoServidores) }, false)}
          />
          {o.infra.modo === 'reservada' && (
            <label className="campo">
              <span>Unidades reservadas</span>
              <CampoNumero valor={o.infra.reservada} min={0} max={1_000_000} onCambio={(n) => accion({ tipo: 'infra', modo: 'reservada', reservada: n }, false)} />
            </label>
          )}
          {o.caida > 0 && <p className="nota peligro">El servicio está caído o inestable: los clientes se enojan y algunos se van.</p>}
        </div>
      </div>

      {(o.vendeA.grandes || o.cuentas.length > 0) && (
        <div className="grilla dos">
          <div className="tarjeta">
            <h2>Grandes cuentas ({o.cuentas.length})</h2>
            {o.cuentas.length === 0 ? (
              <p className="secundario">Todavía ninguna.</p>
            ) : (
              <div className="tabla-cont">
                <table className="tabla">
                  <thead><tr><th>Cliente</th><th className="n">Usuarios</th><th className="n">Por mes</th><th className="n">Salud</th></tr></thead>
                  <tbody>
                    {o.cuentas.map((c) => (
                      <tr key={c.id}>
                        <td>{c.nombre}{c.anual ? ' · anual' : ''}</td>
                        <td className="n">{formatoNumero(c.usuarios)}</td>
                        <td className="n">{formatoMoneda(c.mrr, moneda)}</td>
                        <td className="n"><span className={`estado ${c.salud < 45 ? 'alerta' : c.salud > 70 ? 'bien' : ''}`}>{formatoNumero(c.salud, 0)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="tarjeta">
            <h2>Oportunidades en negociación ({o.oportunidades.length})</h2>
            {o.oportunidades.length === 0 ? (
              <p className="secundario">Sin oportunidades abiertas. Las generan tus vendedores.</p>
            ) : (
              <div className="tabla-cont">
                <table className="tabla">
                  <thead><tr><th>Empresa</th><th>Etapa</th><th className="n">Por mes</th><th className="n">Semanas</th></tr></thead>
                  <tbody>
                    {o.oportunidades.map((x) => (
                      <tr key={x.id}>
                        <td>{x.nombre}</td>
                        <td>{ETAPAS[x.etapa]}</td>
                        <td className="n">{formatoMoneda(x.mrr, moneda)}</td>
                        <td className="n">{x.semanasTranscurridas}/{x.semanasCiclo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
