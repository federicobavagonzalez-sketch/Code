// Biotecnología (medicamentos y dispositivos médicos): el pipeline. Cada candidato con su camino de etapas,
// lo que cuesta, cuánto falta para el resultado, las chances y lo que vale; las ofertas de las farmacéuticas;
// los productos que ya se venden (precio, adopción, otros países); y el laboratorio que los hace avanzar.

import { deUSD, desdeUSD, importadoUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  ACOGIDA_MEDIA,
  calidadClinica,
  calidadLaboratorio,
  datosIndicacion,
  datosRubro,
  enCurso,
  esDispositivo,
  etapaDe,
  etapasDe,
  finExclusividad,
  genteNecesaria,
  gruposDe,
  MAX_CANDIDATOS,
  nombreGrupo,
  planEtapa,
  precioReferencia,
  probabilidad,
  probabilidadLlegar,
  propio,
  puestosOcupados,
  semanasParaResultado,
  textoAcogida,
  textoOferta,
  TOPE_PRECIO,
  type Velocidades,
  valorCandidato,
  velocidades,
  vivo,
} from '../../motor/familias/biotec';
import { SEMANAS_POR_ANIO } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { CandidatoBiotec, Empresa, EstadoBiotec, OfertaBiotec, PaisId } from '../../motor/tipos';
import type { DisenoEnsayo } from '../../datos/tipos';
import { CampoMoneda, Metricas, Progreso, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoBarras, GraficoLineas } from '../componentes/graficos';
import { etiquetaMes } from '../componentes/historia';
import { useJuego } from '../juego';

type Accion = (a: Record<string, unknown>, silencioso?: boolean) => void;

const NOMBRE_PAIS: Record<PaisId, string> = { US: 'EE. UU.', AR: 'la Argentina' };
const TIPO_ACUERDO = { licencia: 'Licencia', sociedad: 'Sociedad', venta: 'Venta' } as const;

function enSemanas(s: number): string {
  if (s <= 1) return 'la semana que viene';
  if (s < 9) return `en ${Math.round(s)} semanas`;
  const meses = s / 4.33;
  if (meses < 18) return `en unos ${Math.round(meses)} meses`;
  return `en unos ${formatoNumero(s / SEMANAS_POR_ANIO, 1)} años`;
}

export function OperacionBiotec({ e }: { e: Empresa }) {
  const { partida: p, hacer, ir } = useJuego();
  const o = e.operacion as EstadoBiotec;
  const D = datosRubro(e);
  const pal = D.palabras;
  const fam = familiaDe(e);
  const accion: Accion = (a, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const vel = velocidades(p, e);
  const enMercado = o.candidatos.filter((c) => c.estado === 'mercado');
  const desarrollo = o.candidatos.filter(enCurso);
  const terminados = o.candidatos.filter((c) => !vivo(c)).slice(-6).reverse();
  const ult = o.ultimoResultado && p.semana - o.ultimoResultado.semana <= 6 ? o.ultimoResultado : null;
  const candUlt = ult ? o.candidatos.find((c) => c.id === ult.candidatoId) : undefined;
  const etapaUlt = ult ? D.etapas.find((x) => x.id === ult.etapa) : undefined;
  const fuerzaUlt = candUlt?.resultados[candUlt.resultados.length - 1]?.fuerza;
  const frenados = desarrollo.filter((c) => c.frenado > 0);
  const buscando = o.buscandoSocio ? o.candidatos.find((c) => c.id === o.buscandoSocio?.candidatoId) : undefined;
  const Mayus = pal.candidatos[0].toUpperCase() + pal.candidatos.slice(1);

  // Historia mensual (lo de la operación) alineada con los cierres.
  const n = Math.min(24, o.meses.length, e.historial.length);
  const meses = o.meses.slice(-n);
  const etiquetas = e.historial.slice(-n).map(etiquetaMes);
  const pipelineHist = e.historial.slice(-n).map((c) => Math.round((c.indicadores.pipelineUSD ?? 0) / 1000) / 1000);
  const hayIngresos = meses.some((m) => m.ventas + m.licencias + m.regalias > 0);

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      {ult && candUlt && etapaUlt && (
        <div className={`nota ${ult.exito ? 'exito' : 'peligro'}`}>
          <b>
            {ult.exito ? 'Salió bien' : 'Salió mal'}: {etapaUlt.nombre} de {candUlt.nombre} ({datosIndicacion(e, candUlt.indicacion).nombre.toLowerCase()}).
          </b>{' '}
          {ult.exito ? etapaUlt.textoExito : etapaUlt.textoFracaso}
          {ult.exito && fuerzaUlt === 'fuerte' && ' El resultado fue muy claro: la próxima etapa arranca con más chances y los socios lo miran con más ganas.'}
          {ult.exito && fuerzaUlt === 'justo' && ' Pasó, pero por poco: la próxima etapa arranca con algo menos de chances.'}
        </div>
      )}

      {(o.laboratorio.semanasObra > 0 || frenados.length > 0 || buscando || vel.lab < 0.95 || vel.clinica < 0.95) && (
        <div className="tarjeta pila" style={{ gap: 6 }}>
          {o.laboratorio.semanasObra > 0 && <p className="nota aviso chico">El laboratorio está en obra: se trabaja a media máquina ({o.laboratorio.semanasObra} semana{o.laboratorio.semanasObra > 1 ? 's' : ''} más).</p>}
          {frenados.map((c) => (
            <p key={c.id} className="nota peligro chico">
              {c.nombre} está frenado: {c.motivoFrenado || 'hay que resolver un problema antes de seguir'} ({c.frenado} semana{c.frenado > 1 ? 's' : ''} más; mientras tanto se pagan los hospitales y la gente).
            </p>
          ))}
          {buscando && o.buscandoSocio && (
            <p className="nota chico">
              Los asesores están mostrando {buscando.nombre} a {esDispositivo(e) ? 'las empresas grandes del sector' : 'las farmacéuticas'} hasta {enSemanas(o.buscandoSocio.hasta - p.semana)}: es más probable que lleguen ofertas.
            </p>
          )}
          {vel.lab < 0.95 && vel.necLab > 0 && o.laboratorio.semanasObra <= 0 && (
            <p className="nota aviso chico">
              Faltan {pal.cientificos}: el trabajo de laboratorio necesita {formatoNumero(vel.necLab, 0)} y alcanza para {formatoNumero(vel.capLab, 1)}, así que avanza al {formatoPorcentaje(vel.lab, 0)}.{' '}
              <button className="enlace" onClick={() => ir('equipo')}>Sumar gente</button>
            </p>
          )}
          {vel.clinica < 0.95 && vel.necClinica > 0 && (
            <p className="nota aviso chico">
              El equipo clínico y regulatorio no alcanza ({formatoNumero(vel.capClinica, 1)} de {formatoNumero(vel.necClinica, 0)}): los ensayos y trámites avanzan al {formatoPorcentaje(vel.clinica, 0)}. Se suma solo si hay caja; también lo podés ajustar en <button className="enlace" onClick={() => ir('equipo')}>Equipo</button>.
            </p>
          )}
        </div>
      )}

      {o.ofertas.length > 0 && <Ofertas e={e} accion={accion} />}

      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>{Mayus} en desarrollo</h2>
          <span className="secundario chico">
            {desarrollo.length} de {MAX_CANDIDATOS} como máximo
          </span>
        </div>
        {desarrollo.length === 0 && (
          <p className="secundario chico">
            No tenés {pal.candidatos} en desarrollo. Los {pal.cientificos} que no están en un {pal.candidato} buscan {pal.candidatos} nuevos: con gente libre en el laboratorio, aparece uno cada tanto.
          </p>
        )}
        {desarrollo.map((c) => (
          <Candidato key={c.id} e={e} c={c} accion={accion} vel={vel} />
        ))}
      </div>

      {enMercado.length > 0 && (
        <div className="tarjeta pila">
          <h2>En el mercado</h2>
          {enMercado.map((c) => (
            <Candidato key={c.id} e={e} c={c} accion={accion} vel={vel} />
          ))}
        </div>
      )}

      <Laboratorio e={e} accion={accion} vel={vel} />

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoBarras
            titulo="Gasto en investigación por mes"
            descripcion={`Laboratorios contratados, hospitales, la empresa que corre los ensayos y trámites (sin los sueldos de tus ${pal.cientificos}).`}
            etiquetas={etiquetas}
            valores={meses.map((m) => m.investigacion / 100)}
            nombre="Investigación"
            formato={(v) => formatoMoneda(Math.round(v) * 100, monedaDe(e.pais))}
          />
        </div>
        <div className="tarjeta">
          {hayIngresos ? (
            <GraficoLineas
              titulo="Ingresos por mes"
              descripcion="Lo que vendés vos y lo que cobrás de tus socios (al firmar, por cada etapa que sale bien y un porcentaje de lo que venden)."
              etiquetas={etiquetas}
              series={[
                { id: 'v', nombre: 'Ventas', valores: meses.map((m) => m.ventas / 100) },
                { id: 'l', nombre: 'Licencias y regalías', valores: meses.map((m) => (m.licencias + m.regalias) / 100) },
              ]}
              formato={(v) => formatoMoneda(Math.round(v) * 100, monedaDe(e.pais))}
            />
          ) : (
            <GraficoLineas
              titulo={`Lo que valen tus ${pal.candidatos}`}
              descripcion="Valor esperado de todos juntos (millones de dólares): sube cuando una etapa sale bien y se desploma cuando falla."
              etiquetas={etiquetas}
              series={[{ id: 'p', nombre: 'Valor esperado', valores: pipelineHist }]}
              formato={(v) => `US$ ${formatoNumero(v, 1)} M`}
            />
          )}
        </div>
      </div>

      {terminados.length > 0 && (
        <div className="tarjeta pila">
          <h2>Los que quedaron en el camino</h2>
          <p className="secundario muychico">La mayoría de los {pal.candidatos} no llega: es lo normal en este negocio. Lo que se aprende sirve para los que siguen.</p>
          <ul className="lista-simple pila" style={{ gap: 4 }}>
            {terminados.map((c) => {
              const r = c.resultados[c.resultados.length - 1];
              const et = r ? D.etapas.find((x) => x.id === r.etapa) : undefined;
              return (
                <li key={c.id} className="chico">
                  <b>{c.nombre}</b> · {datosIndicacion(e, c.indicacion).nombre}:{' '}
                  {c.estado === 'vendido'
                    ? `vendido a ${c.acuerdo?.socio ?? 'un socio'}.`
                    : c.estado === 'abandonado'
                      ? 'lo abandonaste.'
                      : `falló en ${et?.nombre.toLowerCase() ?? 'una etapa'}${r ? ` (tenía ${formatoPorcentaje(r.probabilidad, 0)} de chances)` : ''}.`}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/** El camino de etapas de un candidato: las hechas, la que está en curso (con su avance) y las que faltan. */
function Camino({ e, c }: { e: Empresa; c: CandidatoBiotec }) {
  const et = etapasDe(e, c);
  const mercado = c.estado === 'mercado';
  return (
    <div className="camino" aria-label="Etapas">
      {et.map((d, i) => {
        const hecho = mercado || i < c.etapa;
        const actual = !mercado && i === c.etapa;
        const fallo = actual && c.estado === 'fracasado';
        const avance = actual && !fallo ? Math.min(1, c.avance / Math.max(1, c.semanasEtapa)) : 0;
        return (
          <div key={d.id} className={`paso ${hecho ? 'hecho' : ''} ${actual ? 'actual' : ''} ${fallo ? 'fallo' : ''}`} title={d.descripcion}>
            <div className="barra">
              <div style={{ width: `${avance * 100}%` }} />
            </div>
            <span className="nombre">{d.corto}</span>
          </div>
        );
      })}
      <div className={`paso final ${mercado ? 'hecho actual' : ''}`}>
        <div className="barra" />
        <span className="nombre">Mercado</span>
      </div>
    </div>
  );
}

function estadoCandidato(e: Empresa, c: CandidatoBiotec): { texto: string; tono: string } {
  if (c.estado === 'mercado') return { texto: c.acuerdo ? `Lo vende ${c.acuerdo.socio}` : 'Lo vendés vos', tono: 'bien' };
  if (c.frenado > 0) return { texto: 'Frenado', tono: 'alerta' };
  if (c.estado === 'pausado') return { texto: 'En pausa', tono: 'aviso' };
  if (c.acuerdo?.tipo === 'licencia') return { texto: `Licenciado a ${c.acuerdo.socio}`, tono: 'bien' };
  if (c.acuerdo?.tipo === 'sociedad') return { texto: `En sociedad con ${c.acuerdo.socio}`, tono: 'bien' };
  void e;
  return { texto: 'Avanzando', tono: 'bien' };
}

function Candidato({ e, c, accion, vel }: { e: Empresa; c: CandidatoBiotec; accion: Accion; vel: Velocidades }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoBiotec;
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const ind = datosIndicacion(e, c.indicacion);
  const d = etapaDe(e, c);
  const mercado = c.estado === 'mercado';
  const est = estadoCandidato(e, c);
  const v = valorCandidato(p, e, c);
  const prob = d && enCurso(c) ? probabilidad(p, e, c) : null;
  const llegar = enCurso(c) ? probabilidadLlegar(p, e, c) : 1;
  const faltan = semanasParaResultado(p, e, c, vel);
  const mio = propio(c);
  const exclusividad = finExclusividad(e, c);
  const aniosExcl = (exclusividad - p.semana) / SEMANAS_POR_ANIO;
  const costoBusqueda = desdeUSD(p, e.pais, D.busquedaSocioUSD, 'servicios');
  const dispositivo = esDispositivo(e);
  const yaEmpezo = c.avance >= 2;

  return (
    <div className={`candidato ${mercado ? 'mercado' : ''}`}>
      <div className="cabecera">
        <div>
          <b>{c.nombre}</b> <span className="secundario chico">· {ind.nombre}</span> <span className="etiqueta">{nombreGrupo(ind.grupo).replace(/^productos de /, '').replace(/^enfermedades /, '')}</span>
          {ind.huerfana && (
            <span className="etiqueta">
              <Termino id="huerfano">huérfano</Termino>
            </span>
          )}
          {c.universidad && <span className="etiqueta" title={`Pagás a la universidad ${formatoPorcentaje(D.universidad.regalia, 0)} de las ventas y ${formatoPorcentaje(D.universidad.parteLicencias, 0)} de lo que cobres por licencias.`}>de la universidad</span>}
        </div>
        <span className={`estado ${est.tono}`}>{est.texto}</span>
      </div>
      <Camino e={e} c={c} />

      {d && enCurso(c) && (
        <>
          <p className="chico">
            <b>{d.nombre}</b>
            {c.estado === 'pausado' ? ' · en pausa: no gasta ni avanza' : c.frenado > 0 ? ` · frenado ${c.frenado} semana${c.frenado > 1 ? 's' : ''}` : ''}
            {' · '}
            {formatoNumero(Math.min(c.avance, c.semanasEtapa), 0)} de {formatoNumero(c.semanasEtapa, 0)} semanas
            {faltan != null && c.estado === 'activo' && (
              <>
                {' · '}
                <Termino id="diaResultado">resultado</Termino> {enSemanas(faltan)}
              </>
            )}
          </p>
          <p className="secundario muychico">{d.descripcion}</p>
          <p className="chico">
            Chances de que salga bien: <Valor texto={formatoPorcentaje(prob?.valor ?? 0, 0)} titulo={`Chances de ${d.nombre.toLowerCase()}`} pasos={prob?.pasos ?? []} termino="probabilidadExito" />
            {' · '}de llegar al mercado: <b>{formatoPorcentaje(llegar, llegar < 0.1 ? 1 : 0)}</b>
            {mio && c.costoEtapa > 0 && (
              <>
                {' · '}costo de la etapa: <Valor texto={formatoMoneda(c.costoEtapa, moneda)} titulo={`Costo de ${d.nombre.toLowerCase()}`} pasos={[...planEtapa(p, e, c, c.etapa).pasos, `Gastado hasta ahora: ${formatoMoneda(c.gastado, moneda)}.`, 'Se paga a medida que avanza, a laboratorios, hospitales y a la empresa que corre los ensayos.']} /> ({formatoMoneda(c.gastado, moneda)} gastado)
              </>
            )}
            {!mio && c.acuerdo && <> · los costos los paga {c.acuerdo.socio}</>}
          </p>
        </>
      )}

      <p className="chico">
        <Termino id="rnpv">Valor esperado</Termino>: <Valor texto={formatoMoneda(v.valor, moneda)} titulo={`Lo que vale ${c.nombre}`} pasos={v.pasos} termino="rnpv" />
        {v.picoAnual > 0 && <> · ventas en su mejor momento: unos {formatoMoneda(v.picoAnual, moneda)} por año{c.acuerdo && c.acuerdo.tipo !== 'sociedad' ? ` (de ${c.acuerdo.socio})` : ''}</>}
        {' · '}
        <Termino id="patente">exclusividad</Termino>: {aniosExcl > 0 ? `${formatoNumero(aniosExcl, 0)} años más` : 'vencida (ya hay copias)'}
      </p>

      {c.acuerdo && (
        <p className="secundario muychico">
          {TIPO_ACUERDO[c.acuerdo.tipo]} con {c.acuerdo.socio}
          {c.acuerdo.regalia > 0 && ` · te paga el ${formatoPorcentaje(c.acuerdo.regalia, 0)} de las ventas`}
          {Object.keys(c.acuerdo.hitos).length > 0 && ` · hitos pendientes: ${formatoMoneda(Object.entries(c.acuerdo.hitos).filter(([id]) => etapasDe(e, c).findIndex((x) => x.id === id) >= c.etapa).reduce((s, [, h]) => s + h, 0), moneda)}`}
          {c.acuerdo.tipo === 'sociedad' && ` · pone el ${formatoPorcentaje(c.acuerdo.parteSocio, 0)} de los costos y se lleva esa parte de la ganancia`}
        </p>
      )}

      {d?.ensayo && mio && enCurso(c) && (
        <div className="pila" style={{ gap: 6 }}>
          <div className="fila">
            <span className="chico">
              <Termino id="ensayo">Diseño del ensayo</Termino>:
            </span>
            {yaEmpezo ? (
              <span className="chico">
                <b>{D.disenos[c.diseno].nombre}</b> <span className="secundario">(el ensayo ya empezó: se cambia para el próximo)</span>
              </span>
            ) : (
              <Segmentado<DisenoEnsayo>
                etiqueta="Diseño del ensayo"
                opciones={(['chico', 'normal', 'grande'] as const).map((z) => ({ id: z, nombre: D.disenos[z].nombre }))}
                valor={c.diseno}
                onCambio={(z) => accion({ tipo: 'diseno', candidatoId: c.id, diseno: z }, false)}
              />
            )}
          </div>
          {!yaEmpezo && (
            <p className="secundario muychico">
              {(['chico', 'normal', 'grande'] as const)
                .map((z) => {
                  const pl = planEtapa(p, e, c, c.etapa, z);
                  return `${D.disenos[z].nombre}: ${formatoMoneda(pl.costo, moneda)}, ${pl.semanas} semanas. ${D.disenos[z].descripcion}`;
                })
                .join(' · ')}
            </p>
          )}
        </div>
      )}

      {mercado && <EnMercado e={e} c={c} accion={accion} />}

      <div className="fila">
        {mio && c.estado === 'activo' && (
          <button className="boton chico" onClick={() => accion({ tipo: 'pausar', candidatoId: c.id }, false)} title="No gasta ni avanza; su gente queda libre para otros.">
            Pausar
          </button>
        )}
        {c.estado === 'pausado' && (
          <button className="boton chico" onClick={() => accion({ tipo: 'reanudar', candidatoId: c.id }, false)}>
            Reanudar
          </button>
        )}
        {!c.acuerdo && (
          <button
            className="boton chico"
            disabled={o.buscandoSocio != null || e.libro.saldos.caja < costoBusqueda}
            title={o.buscandoSocio ? 'Ya hay asesores buscando socio para otro.' : undefined}
            onClick={() => {
              if (confirm(`¿Contratar asesores para mostrar ${c.nombre} a ${dispositivo ? 'las empresas grandes del sector' : 'las farmacéuticas'}? Cuesta ${formatoMoneda(costoBusqueda, moneda)} y dura 13 semanas. Aumenta mucho las chances de que lleguen ofertas (licencia, sociedad o compra).`)) accion({ tipo: 'buscarSocio', candidatoId: c.id }, false);
            }}
          >
            Buscar socio ({formatoMoneda(costoBusqueda, moneda)})
          </button>
        )}
        {enCurso(c) && (!c.acuerdo || c.acuerdo.tipo === 'sociedad') && (
          <button
            className="boton chico peligro"
            onClick={() => {
              if (confirm(`¿Abandonar ${c.nombre}? Se deja de gastar en él y su gente queda libre, pero lo que se invirtió se pierde.`)) accion({ tipo: 'abandonar', candidatoId: c.id }, false);
            }}
          >
            Abandonar
          </button>
        )}
      </div>

      {c.resultados.length > 0 && (
        <p className="secundario muychico">
          Resultados:{' '}
          {c.resultados
            .map((r) => {
              const et = D.etapas.find((x) => x.id === r.etapa);
              return `${r.exito ? '✓' : '✗'} ${et?.corto ?? r.etapa} (tenía ${formatoPorcentaje(r.probabilidad, 0)}${r.exito && r.fuerza === 'fuerte' ? ', muy claro' : r.exito && r.fuerza === 'justo' ? ', por poco' : ''})`;
            })
            .join(' · ')}
        </p>
      )}
    </div>
  );
}

/** Lo que ya se vende: precio, adopción y aprobación en el otro país. */
function EnMercado({ e, c, accion }: { e: Empresa; c: CandidatoBiotec; accion: Accion }) {
  const { partida: p } = useJuego();
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const dispositivo = esDispositivo(e);
  const paises: PaisId[] = [e.pais, e.pais === 'US' ? 'AR' : 'US'];
  const acogida = c.acogida ?? ACOGIDA_MEDIA;
  // Precio relativo al de referencia (en dispositivos, mitad equipo y mitad descartable, como lo mira el hospital).
  const caro = paises.some((pais) => {
    if (c.aprobado[pais] == null || c.acuerdo) return false;
    const ref = precioReferencia(p, e, c, pais);
    const rel = dispositivo && ref.precio > 0 ? 0.5 * ((c.precio[pais] ?? ref.precio) / ref.precio) + 0.5 * ((c.precioDescartable[pais] ?? ref.descartable) / Math.max(1, ref.descartable)) : dispositivo ? (c.precioDescartable[pais] ?? ref.descartable) / Math.max(1, ref.descartable) : (c.precio[pais] ?? ref.precio) / Math.max(1, ref.precio);
    return rel > TOPE_PRECIO;
  });
  return (
    <div className="tabla-cont">
      <p className="secundario chico" style={{ marginBottom: 6 }}>
        <Termino id="acogida">Recepción</Termino>: {textoAcogida(acogida)} Su techo es {formatoPorcentaje(acogida / ACOGIDA_MEDIA, 0)} de lo que se esperaba en promedio.
      </p>
      {caro && <div className="nota peligro">Está a más de {formatoNumero(TOPE_PRECIO, 2)} veces el precio habitual: {dispositivo ? 'las centrales de compra de los hospitales lo sacan de sus listas' : 'los seguros y el Estado dejan de cubrirlo'} y las ventas se caen.</div>}
      <table className="tabla tabla-fichas">
        <thead>
          <tr>
            <th>País</th>
            <th className="n">
              <Termino id="adopcion">{dispositivo ? 'Hospitales que lo usan' : 'Médicos que lo recetan'}</Termino>
            </th>
            <th className="n">{dispositivo ? 'Precio del equipo' : 'Precio por año de tratamiento'}</th>
            {dispositivo && <th className="n">Precio del descartable</th>}
          </tr>
        </thead>
        <tbody>
          {paises.map((pais) => {
            const aprobado = c.aprobado[pais] != null;
            const tramite = c.tramites.find((t) => t.pais === pais);
            const ref = precioReferencia(p, e, c, pais);
            const ag = D.agencias[pais];
            const costo = deUSD(p, e.pais, ag.costoUSD);
            return (
              <tr key={pais}>
                <td className="ancho">
                  <b>{pais === 'US' ? 'EE. UU.' : 'Argentina'}</b>
                  {!aprobado && <div className="secundario muychico">{tramite ? `En trámite ante ${ag.nombre}: ${formatoPorcentaje(tramite.avance / Math.max(1, tramite.semanas), 0)} hecho.` : 'No está aprobado acá.'}</div>}
                </td>
                <td className="n" data-etiqueta={dispositivo ? 'Hospitales que lo usan' : 'Médicos que lo recetan'}>
                  {aprobado ? (
                    <>
                      {formatoPorcentaje(c.adopcion[pais] ?? 0, 0)} de su techo
                      {dispositivo && (c.instalados[pais] ?? 0) > 0 && <div className="secundario muychico">{formatoNumero(c.instalados[pais] ?? 0, 0)} hospitales</div>}
                    </>
                  ) : c.acuerdo ? (
                    <span className="secundario">lo decide {c.acuerdo.socio}</span>
                  ) : tramite ? (
                    <Progreso valor={tramite.avance / Math.max(1, tramite.semanas)} />
                  ) : (
                    <button
                      className="boton chico"
                      disabled={e.libro.saldos.caja < costo}
                      onClick={() => {
                        if (confirm(`¿Pedir la aprobación ante ${ag.nombre}? Unas ${ag.semanas} semanas y ${formatoMoneda(costo, moneda)} (estudios puente, traducciones, inspección de la fábrica y tasas). Las chances son altas (${formatoPorcentaje(ag.exito, 0)}) porque ya está aprobado en otro país.`)) accion({ tipo: 'pedirAprobacion', candidatoId: c.id, pais }, false);
                      }}
                    >
                      Pedir la aprobación ({formatoMoneda(costo, moneda)})
                    </button>
                  )}
                </td>
                <td className="n" data-etiqueta="Precio">
                  {aprobado && !c.acuerdo ? (
                    <div className="pila" style={{ gap: 2, alignItems: 'flex-end' }}>
                      <CampoMoneda valor={c.precio[pais] ?? ref.precio} moneda={moneda} etiqueta={`Precio en ${NOMBRE_PAIS[pais]}`} onCambio={(v) => accion({ tipo: 'precio', candidatoId: c.id, pais, precio: v })} />
                      <span className="secundario muychico">lo habitual: {formatoMoneda(ref.precio, moneda)}</span>
                    </div>
                  ) : aprobado ? (
                    formatoMoneda(c.precio[pais] ?? ref.precio, moneda)
                  ) : (
                    '—'
                  )}
                </td>
                {dispositivo && (
                  <td className="n" data-etiqueta="Descartable">
                    {aprobado && !c.acuerdo ? (
                      <div className="pila" style={{ gap: 2, alignItems: 'flex-end' }}>
                        <CampoMoneda valor={c.precioDescartable[pais] ?? ref.descartable} moneda={moneda} etiqueta={`Descartable en ${NOMBRE_PAIS[pais]}`} onCambio={(v) => accion({ tipo: 'precio', candidatoId: c.id, pais, descartable: Math.max(1, v) })} />
                        <span className="secundario muychico">lo habitual: {formatoMoneda(ref.descartable, moneda)}</span>
                      </div>
                    ) : aprobado ? (
                      formatoMoneda(c.precioDescartable[pais] ?? ref.descartable, moneda)
                    ) : (
                      '—'
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="secundario muychico" style={{ marginTop: 6 }}>
        {dispositivo
          ? 'Más caro deja más por cada equipo, pero los comités de los hospitales tardan más en aprobar la compra. Los descartables son la plata de todos los meses.'
          : 'Un precio más alto deja más por paciente, pero los seguros y el Estado tardan más en cubrirlo y llega a menos pacientes.'}{' '}
        Pasando {formatoNumero(TOPE_PRECIO, 2)} veces lo habitual, directamente lo dejan de cubrir.{' '}
        Ventas de los últimos meses en la métrica de arriba.
      </p>
    </div>
  );
}

/** Las ofertas de farmacéuticas o empresas grandes: licencia, sociedad o compra. */
function Ofertas({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoBiotec;
  const moneda = monedaDe(e.pais);
  return (
    <div className="tarjeta pila">
      <div className="cabecera">
        <h2>Ofertas de socios</h2>
        <span className="secundario chico">vencen si no contestás</span>
      </div>
      <p className="secundario muychico">
        Un socio grande te saca el riesgo y la plata de los ensayos que faltan, a cambio de parte del premio (<Termino id="licenciaBio">cómo funciona una licencia</Termino>). Conviene comparar lo que vale la oferta con lo que vale seguir solo, y mirar si te alcanza la caja para seguir.
      </p>
      {o.ofertas.map((x: OfertaBiotec) => {
        const c = o.candidatos.find((y) => y.id === x.candidatoId);
        if (!c) return null;
        const solo = valorCandidato(p, e, c);
        const mejor = x.valorEsperado >= solo.valor;
        return (
          <div key={x.id} className="candidato">
            <div className="cabecera">
              <b>
                {TIPO_ACUERDO[x.tipo]} de {c.nombre} · {x.socio}
              </b>
              <span className="secundario chico">vence {enSemanas(x.vence - p.semana)}</span>
            </div>
            <p className="chico">{textoOferta(e, x)}</p>
            <p className="chico">
              Para vos vale (esperado, traído a hoy): <b>{formatoMoneda(x.valorEsperado, moneda)}</b> · seguir solo vale <Valor texto={formatoMoneda(solo.valor, moneda)} titulo={`Lo que vale ${c.nombre} si seguís solo`} pasos={solo.pasos} termino="rnpv" />{' '}
              <span className={`estado ${mejor ? 'bien' : 'aviso'}`}>{mejor ? 'La oferta vale más' : 'Seguir solo vale más'}</span>
            </p>
            <div className="fila">
              <button
                className="boton chico primario"
                onClick={() => {
                  if (confirm(`¿Firmar con ${x.socio}? ${textoOferta(e, x)}`)) accion({ tipo: 'aceptarOferta', ofertaId: x.id }, false);
                }}
              >
                Firmar
              </button>
              <button className="boton chico" onClick={() => accion({ tipo: 'rechazarOferta', ofertaId: x.id }, false)}>
                Rechazar
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** El laboratorio: lugar, gente, hacia dónde buscan los científicos libres y si conviene mudarse. */
function Laboratorio({ e, accion, vel }: { e: Empresa; accion: Accion; vel: Velocidades }) {
  const { partida: p, ir } = useJuego();
  const o = e.operacion as EstadoBiotec;
  const D = datosRubro(e);
  const pal = D.palabras;
  const moneda = monedaDe(e.pais);
  const arr = D.arranques.find((x) => x.id === o.laboratorio.id) ?? D.arranques[0];
  const ocupados = puestosOcupados(p, e);
  const nec = genteNecesaria(o, e);
  const calLab = calidadLaboratorio(p, e);
  const calCli = calidadClinica(p, e);
  const grupos = gruposDe(e);
  const mayores = D.arranques.filter((x) => x.maxCientificos > o.laboratorio.maxCientificos);
  const lleno = o.candidatos.filter(enCurso).length >= MAX_CANDIDATOS;
  return (
    <div className="tarjeta pila">
      <div className="cabecera">
        <h2>El laboratorio</h2>
        <span className="secundario chico">
          {arr.nombre} · {formatoNumero(ocupados, 0)} de {o.laboratorio.maxCientificos} puestos ocupados
        </span>
      </div>
      <p className="chico">
        {nec.lab === 0 && nec.clinica === 0
          ? `Ningún ${pal.candidato} necesita gente ahora: ${vel.capLab > 0 ? `los ${pal.cientificos} que hay (rinden como ${formatoNumero(vel.capLab, 1)}) buscan ${pal.candidatos} nuevos.` : `sin ${pal.cientificos}, no aparecen ${pal.candidatos} nuevos.`}`
          : `Tus ${pal.candidatos} piden ${Math.round(nec.lab) === 1 ? 'una persona' : `${formatoNumero(nec.lab, 0)} personas`} en el laboratorio${nec.clinica > 0 ? ` y ${Math.round(nec.clinica) === 1 ? 'una' : formatoNumero(nec.clinica, 0)} en el equipo clínico` : ''}; los que hay rinden como ${formatoNumero(vel.capLab, 1)}${nec.clinica > 0 ? ` y ${formatoNumero(vel.capClinica, 1)}` : ''}.`}{' '}
        Laboratorio al{' '}
        <b className={vel.lab < 0.95 ? 'neg' : ''}>{formatoPorcentaje(vel.lab, 0)}</b>
        {vel.necClinica > 0 && (
          <>
            {' '}· ensayos al <b className={vel.clinica < 0.95 ? 'neg' : ''}>{formatoPorcentaje(vel.clinica, 0)}</b>
          </>
        )}{' '}
        ·{' '}
        <Valor texto={`calidad del laboratorio ${formatoNumero(calLab.valor * 100, 0)}`} titulo="Calidad del laboratorio" pasos={calLab.pasos} /> · <Valor texto={`del equipo clínico ${formatoNumero(calCli.valor * 100, 0)}`} titulo="Calidad del equipo clínico" pasos={calCli.pasos} />
      </p>
      <p className="secundario muychico">
        {o.laboratorio.porPuesto
          ? `Se paga ${formatoMoneda(desdeUSD(p, e.pais, o.laboratorio.alquilerUSD, 'alquileres'), moneda)} por mes por cada mesada ocupada.`
          : `Alquiler: ${formatoMoneda(desdeUSD(p, e.pais, o.laboratorio.alquilerUSD, 'alquileres'), moneda)} por mes.`}{' '}
        Los {pal.cientificos} se suman o se despiden en <button className="enlace" onClick={() => ir('equipo')}>Equipo</button>; el equipo clínico y la administración se acomodan solos.
      </p>

      <div className="grilla dos">
        <div className="pila" style={{ gap: 6 }}>
          <h3>Buscar {pal.candidatos} nuevos</h3>
          <label className="campo">
            <span>Hacia dónde buscan los {pal.cientificos} libres</span>
            <Segmentado opciones={grupos.map((g) => ({ id: g, nombre: nombreGrupo(g)[0].toUpperCase() + nombreGrupo(g).slice(1) }))} valor={o.enfoque} onCambio={(g) => accion({ tipo: 'enfoque', enfoque: g }, false)} />
          </label>
          <p className="secundario muychico">
            {esDispositivo(e)
              ? 'Los de riesgo moderado se aprueban por equivalencia con lo que ya existe (más rápido y barato); los de alto riesgo van adentro del cuerpo y necesitan un ensayo clínico, pero valen mucho más.'
              : 'Las enfermedades raras tienen pocos pacientes, ensayos chicos y años extra de exclusividad; las comunes tienen mercados enormes, pero ensayos gigantes y mucha competencia.'}
          </p>
          {lleno ? (
            <p className="secundario muychico">Ya tenés el máximo de {pal.candidatos} en desarrollo: no se buscan más hasta que alguno termine.</p>
          ) : (
            <>
              <span className="chico">
                Próximo {pal.candidato} nuevo ({formatoNumero(vel.libres, 1)} {pal.cientificos} libres):
              </span>
              <Progreso valor={o.plataforma} />
              <p className="secundario muychico">{vel.libres < 0.5 ? `Todos tus ${pal.cientificos} están ocupados en ${pal.candidatos}: no se buscan nuevos. Sumá gente o pausá alguno.` : `Cuantos más ${pal.cientificos} libres, más seguido aparece uno.`}</p>
            </>
          )}
        </div>
        <div className="pila" style={{ gap: 6 }}>
          <h3>Mudarse</h3>
          {mayores.length === 0 && <p className="secundario muychico">Ya estás en el laboratorio más grande.</p>}
          {mayores.map((x) => {
            const total = importadoUSD(p, e.pais, x.equiposUSD) + desdeUSD(p, e.pais, x.obraUSD, 'obras');
            return (
              <div key={x.id} className="pila" style={{ gap: 4 }}>
                <p className="secundario muychico">
                  <b>{x.nombre}:</b> {x.descripcion.split('.').slice(0, 1).join('.')}. Entran {x.maxCientificos} {pal.cientificos}; alquiler {formatoMoneda(desdeUSD(p, e.pais, x.alquilerUSD, 'alquileres'), moneda)} por mes.
                </p>
                <div>
                  <button
                    className="boton chico"
                    disabled={o.laboratorio.semanasObra > 0 || e.libro.saldos.caja < total}
                    onClick={() => {
                      if (confirm(`¿Mudarte a ${x.nombre.toLowerCase()}? Equipos y obra salen unos ${formatoMoneda(total, moneda)} y la obra tarda ${x.semanasObra} semanas (mientras tanto se trabaja a medias).`)) accion({ tipo: 'laboratorio', id: x.id }, false);
                    }}
                  >
                    Mudarse (unos {formatoMoneda(total, moneda)})
                  </button>
                </div>
              </div>
            );
          })}
          <p className="secundario muychico">Reputación entre médicos, fondos y {esDispositivo(e) ? 'empresas del sector' : 'farmacéuticas'}: {formatoNumero(o.reputacion * 100, 0)}/100. Sube con resultados buenos y abre mejores ofertas.</p>
        </div>
      </div>
    </div>
  );
}
