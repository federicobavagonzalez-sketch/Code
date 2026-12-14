// Medios: el estudio de videojuegos (juegos en desarrollo, calidad que recién se sabe al salir, ventas en pico y cola
// larga, editoras y trabajos por encargo), la productora (guion, financiación, rodaje, estreno y catálogo, más las
// publicidades que la bancan) y el medio de noticias (redacción, audiencia, publicidad, muro y credibilidad).

import { useState } from 'react';
import { RUBRO_CINE } from '../../datos/rubros/cine';
import { RUBRO_NOTICIAS } from '../../datos/rubros/noticias';
import { RUBRO_VIDEOJUEGOS } from '../../datos/rubros/videojuegos';
import { deUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  audienciaObjetivo, calidadNotas, copiasPrimerAnio, costoEquipoJuego, formatoCine, generoDe, generosDe, incentivoEsperado, lanzados, lineaEditorial,
  muroDePago, notasSemana, pautaOficialMes, plataformaJuego, precioJuego, precioSuscripcionReferencia, preventaPosible, presupuestoCine,
  presupuestoJuego, proyectosActivos, publicidadMes, paginasPorLector, tamanoJuego, trabajoJuego,
} from '../../motor/familias/medios';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoMedios, ProyectoMedios } from '../../motor/tipos';
import { CampoMoneda, Deslizador, Interruptor, Metricas, Progreso, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

type Accion = (a: Record<string, unknown>, silencioso?: boolean) => void;

export function OperacionMedios({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const fam = familiaDe(e);
  const accion: Accion = (a, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const ind = (k: string, por = 1) => cierres.map((c) => (c.indicadores[k] != null ? (c.indicadores[k] as number) * por : null));

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Ingresos por mes (en dólares)"
            descripcion={e.rubro === 'noticias' ? 'Publicidad, suscripciones, eventos y pauta.' : e.rubro === 'cine' ? 'En el cine llegan a los saltos: un estreno, una venta de derechos, las publicidades.' : 'Las ventas de los juegos (lo que te queda después de la tienda) más los encargos.'}
            etiquetas={etiquetas}
            series={[{ id: 'v', nombre: 'Ingresos', valores: ind('ventasUSD') }]}
            formato={(v) => `US$ ${formatoNumero(v, 0)}`}
          />
        </div>
        <div className="tarjeta">
          {e.rubro === 'noticias' ? (
            <GraficoLineas titulo="Lectores por mes" descripcion="Gente distinta que entró al sitio. Sube despacio y baja rápido." etiquetas={etiquetas} series={[{ id: 'a', nombre: 'Lectores', valores: ind('audiencia') }]} formato={(v) => formatoNumero(v, 0)} enteros />
          ) : (
            <GraficoLineas titulo="Prestigio" descripcion={e.rubro === 'cine' ? 'Sube con los premios y la buena crítica: con más prestigio se vende por adelantado y llaman las plataformas.' : 'Sube con los juegos bien recibidos: las editoras confían más y los jugadores esperan el próximo.'} etiquetas={etiquetas} series={[{ id: 'p', nombre: 'Prestigio', valores: ind('prestigio') }]} formato={(v) => formatoNumero(v, 0)} />
          )}
        </div>
      </div>

      {e.rubro === 'videojuegos' && <Videojuegos e={e} accion={accion} />}
      {e.rubro === 'cine' && <Cine e={e} accion={accion} />}
      {e.rubro === 'noticias' && <Noticias e={e} accion={accion} />}
    </div>
  );
}

function Estimacion({ x }: { x: ProyectoMedios }) {
  return (
    <Valor
      texto={`${formatoNumero(x.estimada, 0)} ± ${formatoNumero(x.margen, 0)}`}
      titulo="Calidad estimada"
      pasos={[
        'Lo que tu equipo cree que va a salir, de 0 a 100 (60 es un trabajo correcto; 75, muy bueno; 85, excelente).',
        `Margen de error: ± ${formatoNumero(x.margen, 0)}. Se achica a medida que avanza y con un buen director creativo.`,
        'La calidad real recién se sabe cuando sale: ahí opinan la crítica y el público.',
      ]}
      termino="calidadEstimada"
    />
  );
}

// ---------------- Videojuegos ----------------

function Videojuegos({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoMedios;
  const moneda = monedaDe(e.pais);
  const enDes = o.proyectos.filter((x) => x.estado === 'desarrollo');
  const salidos = lanzados(o).sort((a, b) => b.semanaLanzamiento - a.semanaLanzamiento);
  const D = RUBRO_VIDEOJUEGOS;
  const porEncargo = deUSD(p, e.pais, D.encargoSemanaUSD?.[e.pais] ?? 1_100);
  return (
    <>
      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>En desarrollo</h2>
          <span className="secundario chico">{enDes.length} de 4 posibles</span>
        </div>
        {enDes.length === 0 ? (
          <p className="secundario chico">No hay ningún juego en desarrollo. Sin juegos nuevos, el estudio vive de lo que ya salió (que vende cada vez menos) y de los encargos.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead>
                <tr><th>Juego</th><th>Avance</th><th className="n">Calidad estimada</th><th>Pulido</th><th></th></tr>
              </thead>
              <tbody>
                {enDes.map((x) => {
                  const progreso = x.trabajoHecho / Math.max(1, x.trabajoTotal * (1 + x.pulido));
                  const alargado = x.trabajoTotal > x.trabajoPlaneado * 1.05;
                  return (
                    <tr key={x.id}>
                      <td data-etiqueta="Juego">
                        <b>{x.nombre}</b>
                        <div className="secundario muychico">
                          {tamanoJuego(x.formato).nombre} · {generoDe(e, x.genero).nombre} · {plataformaJuego(x.plataforma).nombre}{x.modelo === 'gratis' ? ' · gratis con compras' : ''}
                          {x.financiacion === 'editora' ? <> · con <Termino id="adelantoEditora">editora</Termino></> : ''}
                          {x.secuelaDe ? ' · secuela' : ''}
                        </div>
                      </td>
                      <td data-etiqueta="Avance">
                        <Progreso valor={progreso} />
                        <div className="secundario muychico">
                          {formatoPorcentaje(progreso, 0)} · {formatoNumero(x.trabajoHecho, 0)} de {formatoNumero(x.trabajoTotal * (1 + x.pulido), 0)} semanas-persona
                          {alargado ? <span className="estado aviso"> se alargó {formatoPorcentaje(x.trabajoTotal / x.trabajoPlaneado - 1, 0)}</span> : null}
                        </div>
                      </td>
                      <td data-etiqueta="Calidad estimada" className="n"><Estimacion x={x} /></td>
                      <td data-etiqueta="Pulido">
                        <Segmentado
                          etiqueta="Pulido"
                          opciones={[{ id: 0, nombre: 'Nada' }, { id: 0.15, nombre: '+15%' }, { id: 0.3, nombre: '+30%' }]}
                          valor={[0, 0.15, 0.3].reduce((a, b) => (Math.abs(b - x.pulido) < Math.abs(a - x.pulido) ? b : a), 0)}
                          onCambio={(v) => accion({ tipo: 'pulir', proyectoId: x.id, pulido: v })}
                        />
                      </td>
                      <td>
                        <div className="fila">
                          <button className="boton chico" disabled={progreso < 0.75} title={progreso < 0.75 ? 'Recién se puede a partir del 75%' : ''} onClick={() => accion({ tipo: 'lanzarYa', proyectoId: x.id }, false)}>Lanzar ya</button>
                          <button className="boton chico peligro" onClick={() => accion({ tipo: 'cancelar', proyectoId: x.id }, false)}>Cancelar</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="secundario muychico">
          <b>Pulir</b> le suma trabajo y calidad (cada vez menos). <b>Lanzar ya</b> lo saca antes de terminarlo: se cobra antes, pero sale con errores y la crítica lo castiga.
          Casi todos los juegos se atrasan: siempre aparece algo más que hacer (un buen productor lo frena).
        </p>
      </div>

      <NuevoJuego e={e} accion={accion} />

      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>Juegos publicados</h2>
          <span className="secundario chico">{salidos.length}</span>
        </div>
        {salidos.length === 0 ? (
          <p className="secundario chico">Todavía no salió ningún juego.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead>
                <tr><th>Juego</th><th className="n">Crítica</th><th className="n">Esta semana</th><th className="n">En total</th><th>Precio</th><th></th></tr>
              </thead>
              <tbody>
                {salidos.map((x) => {
                  const semanas = p.semana - x.semanaLanzamiento;
                  return (
                    <tr key={x.id}>
                      <td data-etiqueta="Juego"><b>{x.nombre}</b><div className="secundario muychico">{tamanoJuego(x.formato).nombre} · {generoDe(e, x.genero).nombre} · salió hace {semanas} semanas</div></td>
                      <td data-etiqueta="Crítica" className="n"><span className={`estado ${x.critica >= 70 ? 'bien' : x.critica < 55 ? 'aviso' : ''}`}>{formatoNumero(x.critica, 0)}</span> <span className="secundario muychico">{'★'.repeat(Math.round(x.publico))}</span></td>
                      <td data-etiqueta="Esta semana" className="n">{x.modelo === 'gratis' ? `${formatoNumero(x.jugadores, 0)} jugadores` : `${formatoNumero(x.ventasSemana, 0)} copias`}</td>
                      <td data-etiqueta="En total" className="n">{formatoNumero(x.ventasTotales, 0)} {x.modelo === 'gratis' ? 'descargas' : 'copias'}<div className="secundario muychico">{formatoMoneda(x.ingresosTotales, moneda)}</div></td>
                      <td data-etiqueta="Precio">{x.modelo === 'gratis' ? 'Gratis con compras' : <>{formatoMoneda(precioJuego(p, e, x), moneda)}{x.rebaja > 0 ? <span className="estado bien"> en rebaja</span> : null}</>}</td>
                      <td>
                        {x.modelo === 'pago' && (
                          <button className="boton chico" disabled={x.rebaja !== 0 || semanas < 8} title={x.rebaja < 0 ? `Faltan ${-x.rebaja} semanas para otra rebaja` : ''} onClick={() => accion({ tipo: 'rebaja', proyectoId: x.id }, false)}>Rebaja</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="secundario muychico">Las ventas son un pico en las primeras semanas y después una cola larga. Las <b>rebajas</b> (dos semanas a mitad de precio) venden casi el triple, pero las tiendas no dejan repetirlas seguido.</p>
      </div>

      <div className="tarjeta pila">
        <h2>Trabajos por encargo</h2>
        <p className="secundario chico">
          Programar o hacer arte para otros estudios: plata segura cada semana (unos {formatoMoneda(porEncargo, moneda)} por persona), pero esa gente no avanza tus juegos. Así se bancan casi todos los estudios chicos.
        </p>
        <Segmentado etiqueta="Personas en encargos" opciones={[0, 1, 2, 3, 5, 8].map((n) => ({ id: n, nombre: String(n) }))} valor={[0, 1, 2, 3, 5, 8].includes(o.encargo) ? o.encargo : 0} onCambio={(v) => accion({ tipo: 'encargo', personas: v })} />
      </div>
    </>
  );
}

function NuevoJuego({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoMedios;
  const moneda = monedaDe(e.pais);
  const D = RUBRO_VIDEOJUEGOS;
  const generos = generosDe(e);
  const [n, setN] = useState({ tamano: o.experiencia > 0 ? 'chico' : 'mini', genero: generos[0].id, plataforma: e.cliente, modelo: 'pago', editora: false, secuela: '' });
  const t = tamanoJuego(n.tamano);
  const pl = plataformaJuego(n.plataforma);
  const trabajo = trabajoJuego(t, pl);
  const externo = presupuestoJuego(p, e, t, pl);
  const equipo = costoEquipoJuego(p, e, trabajo);
  const exitos = lanzados(o).filter((x) => x.critica >= 65);
  const borrador = { ...o.proyectos[0], formato: n.tamano, genero: n.genero, plataforma: n.plataforma, modelo: n.modelo, financiacion: n.editora ? 'editora' : 'propia', secuelaDe: n.secuela || null, precio: 1 } as ProyectoMedios;
  const esperado = o.proyectos[0] ? copiasPrimerAnio(p, e, o, borrador, 60) : null;
  const lleno = o.proyectos.filter((x) => x.estado === 'desarrollo').length >= 4;
  return (
    <div className="tarjeta pila">
      <h2>Empezar un juego nuevo</h2>
      <div className="grilla tres">
        <label className="campo">
          <span>Tamaño</span>
          <select value={n.tamano} onChange={(ev) => setN({ ...n, tamano: ev.target.value })}>
            {(D.tamanos ?? []).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
        </label>
        <label className="campo">
          <span>Género</span>
          <select value={n.genero} onChange={(ev) => setN({ ...n, genero: ev.target.value })}>
            {generos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
          </select>
        </label>
        <label className="campo">
          <span>Plataforma</span>
          <select value={n.plataforma} onChange={(ev) => setN({ ...n, plataforma: ev.target.value })}>
            {(D.plataformas ?? []).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
        </label>
      </div>
      <p className="secundario muychico">{t.descripcion} {generoDe(e, n.genero).descripcion} {pl.descripcion}</p>
      <div className="grilla tres">
        <Segmentado etiqueta="Cómo se cobra" opciones={[{ id: 'pago', nombre: 'Se paga' }, { id: 'gratis', nombre: 'Gratis con compras' }]} valor={n.modelo} onCambio={(v) => setN({ ...n, modelo: v })} />
        <Interruptor valor={n.editora} onCambio={(v) => setN({ ...n, editora: v })}>
          Con una <Termino id="adelantoEditora">editora</Termino> (adelanta la plata, se queda con buena parte)
        </Interruptor>
        {exitos.length > 0 && (
          <label className="campo">
            <span>Secuela de</span>
            <select value={n.secuela} onChange={(ev) => setN({ ...n, secuela: ev.target.value })}>
              <option value="">Ninguno (idea nueva)</option>
              {exitos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
            </select>
          </label>
        )}
      </div>
      <p className="chico">
        Unas <b>{formatoNumero(trabajo, 0)} semanas-persona</b> de trabajo (con {formatoNumero(Math.max(1, (e.equipo.areas.find((a) => a.id === 'desarrollo')?.personas.reduce((s, c) => s + c.cantidad, 0) ?? 0)), 0)} en desarrollo, unas {formatoNumero(trabajo / Math.max(1, e.equipo.areas.find((a) => a.id === 'desarrollo')?.personas.reduce((s, c) => s + c.cantidad, 0) ?? 1), 0)} semanas) ·
        equipo: <b>{formatoMoneda(equipo, moneda)}</b> · arte, música y pruebas de afuera: <b>{formatoMoneda(externo, moneda)}</b>
        {esperado && <> · si sale correcto (calidad 60): <Valor texto={`${formatoNumero(esperado.primerAnio, 0)} ${n.modelo === 'gratis' ? 'jugadores' : 'copias'} el primer año`} titulo="Ventas esperadas" pasos={esperado.pasos} /></>}
      </p>
      <div className="fila">
        <button className="boton primario" disabled={lleno} onClick={() => accion({ tipo: 'nuevoJuego', tamano: n.tamano, genero: n.genero, plataforma: n.plataforma, modelo: n.modelo, editora: n.editora, secuelaDe: n.secuela || undefined }, false)}>Empezar el juego</button>
        {lleno && <span className="secundario chico">Ya hay 4 juegos en desarrollo.</span>}
      </div>
    </div>
  );
}

// ---------------- Cine y series ----------------

const ESTADO_CINE: Record<string, string> = { desarrollo: 'Guion', financiacion: 'Buscando la plata', rodaje: 'Rodando', post: 'Posproducción', lanzado: 'Estrenado', cancelado: 'Cancelado' };

function Cine({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoMedios;
  const moneda = monedaDe(e.pais);
  const activos = proyectosActivos(o);
  const estrenados = lanzados(o).sort((a, b) => b.semanaLanzamiento - a.semanaLanzamiento);
  const D = RUBRO_CINE;
  const porPubli = deUSD(p, e.pais, D.encargoSemanaUSD?.[e.pais] ?? 2_300);
  return (
    <>
      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>Proyectos en marcha</h2>
          <span className="secundario chico">{activos.length} de 6 posibles</span>
        </div>
        {activos.length === 0 ? (
          <p className="secundario chico">No hay nada en marcha. Empezá un proyecto abajo: primero se escribe el guion, después se busca la plata.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead>
                <tr><th>Proyecto</th><th>Etapa</th><th className="n">Calidad estimada</th><th className="n">Presupuesto</th><th></th></tr>
              </thead>
              <tbody>
                {activos.map((x) => {
                  const f = formatoCine(x.formato);
                  const avance = x.estado === 'desarrollo' ? x.trabajoHecho / Math.max(1, x.trabajoTotal) : x.estado === 'rodaje' ? 1 - Math.max(0, x.semanasFase) / f.semanasRodaje : x.estado === 'post' ? 1 - Math.max(0, x.semanasFase) / f.semanasPost : 0;
                  return (
                    <tr key={x.id}>
                      <td data-etiqueta="Proyecto">
                        <b>{x.nombre}</b>
                        <div className="secundario muychico">{f.nombre} · {generoDe(e, x.genero).nombre} · {x.plataforma === 'salas' ? 'para salas' : 'para plataformas'}{x.financiacion === 'encargo' ? ' · por encargo' : x.parteSocio > 0 ? ` · socio ${formatoPorcentaje(x.parteSocio, 0)}` : ''}</div>
                      </td>
                      <td data-etiqueta="Etapa">
                        {ESTADO_CINE[x.estado]}
                        {x.estado !== 'financiacion' && <Progreso valor={avance} />}
                        {(x.estado === 'rodaje' || x.estado === 'post') && <div className="secundario muychico">faltan {formatoNumero(Math.max(0, x.semanasFase), 0)} semanas</div>}
                      </td>
                      <td data-etiqueta="Calidad estimada" className="n"><Estimacion x={x} /></td>
                      <td data-etiqueta="Presupuesto" className="n">{formatoMoneda(x.presupuesto, moneda)}<div className="secundario muychico">gastado {formatoMoneda(x.gastado, moneda)}</div></td>
                      <td>
                        <div className="fila">
                          {x.estado === 'post' && x.festival === 'no' && <button className="boton chico" onClick={() => accion({ tipo: 'festival', proyectoId: x.id }, false)}>Festival</button>}
                          {(x.estado === 'desarrollo' || x.estado === 'financiacion') && <button className="boton chico peligro" onClick={() => accion({ tipo: 'cancelar', proyectoId: x.id }, false)}>Cancelar</button>}
                        </div>
                        {x.festival === 'enviado' && <span className="secundario muychico">En un festival</span>}
                        {x.festival === 'premiado' && <span className="estado bien">Premiado</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {activos.filter((x) => x.estado === 'financiacion').map((x) => <Financiar key={x.id} e={e} x={x} accion={accion} />)}

      <NuevaProduccion e={e} accion={accion} />

      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>Estrenos y catálogo</h2>
          <span className="secundario chico">{estrenados.length}</span>
        </div>
        {estrenados.length === 0 ? (
          <p className="secundario chico">Todavía no se estrenó nada. Lo estrenado sigue rindiendo años: cada vez que vence una licencia, se vuelve a vender (el <Termino id="catalogoMedios">catálogo</Termino>).</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla tabla-fichas">
              <thead>
                <tr><th>Título</th><th className="n">Crítica</th><th className="n">Espectadores</th><th className="n">Te dejó</th><th>Derechos</th></tr>
              </thead>
              <tbody>
                {estrenados.map((x) => (
                  <tr key={x.id}>
                    <td data-etiqueta="Título"><b>{x.nombre}</b><div className="secundario muychico">{formatoCine(x.formato).nombre} · {x.financiacion === 'encargo' ? 'por encargo' : x.plataforma === 'salas' ? 'en salas' : 'en plataforma'} · hace {p.semana - x.semanaLanzamiento} semanas{x.festival === 'premiado' ? ' · premiada' : ''}</div></td>
                    <td data-etiqueta="Crítica" className="n"><span className={`estado ${x.critica >= 70 ? 'bien' : x.critica < 55 ? 'aviso' : ''}`}>{formatoNumero(x.critica, 0)}</span></td>
                    <td data-etiqueta="Espectadores" className="n">{x.plataforma === 'salas' && x.financiacion !== 'encargo' ? formatoMoneda(x.ventasTotales, moneda) + ' de taquilla' : '—'}</td>
                    <td data-etiqueta="Te dejó" className="n">{formatoMoneda(x.ingresosTotales, moneda)}</td>
                    <td data-etiqueta="Derechos">{x.financiacion === 'encargo' ? 'De la plataforma' : x.derechosVendidos ? 'Vendidos' : 'Por vender (después de salas)'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="tarjeta pila">
        <h2>Publicidades y videos para empresas</h2>
        <p className="secundario chico">
          Lo que banca a casi todas las productoras chicas entre proyecto y proyecto: cada persona de producción en esto factura unos {formatoMoneda(porPubli, moneda)} por semana (un tercio se va en equipos y técnicos), pero no lleva ningún rodaje.
        </p>
        <Segmentado etiqueta="Personas en publicidades" opciones={[0, 1, 2, 3, 4, 6].map((n) => ({ id: n, nombre: String(n) }))} valor={[0, 1, 2, 3, 4, 6].includes(o.encargo) ? o.encargo : 0} onCambio={(v) => accion({ tipo: 'encargo', personas: v })} />
      </div>
    </>
  );
}

function Financiar({ e, x, accion }: { e: Empresa; x: ProyectoMedios; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoMedios;
  const moneda = monedaDe(e.pais);
  const f = formatoCine(x.formato);
  const max = preventaPosible(p, e, o, x);
  const [c, setC] = useState({ preventa: max, socio: 0, ceder: true, estreno: x.plataforma });
  const preventa = Math.min(c.preventa, max);
  const incentivo = c.ceder ? redondear(incentivoEsperado(e, x, c.socio) * 0.85) : 0;
  const propio = Math.max(0, redondear(x.presupuesto * (1 - c.socio) * (1 - preventa * 0.9) - x.gastado - incentivo));
  const oferta = o.ofertas.find((y) => y.proyectoId === x.id);
  const alcanza = e.libro.saldos.caja >= propio * 0.3;
  return (
    <div className="tarjeta pila">
      <h2>Financiar {x.nombre}</h2>
      <p className="secundario chico">Presupuesto: <b>{formatoMoneda(x.presupuesto, moneda)}</b> ({f.nombre.toLowerCase()}). Rodar lleva unas {f.semanasRodaje} semanas y la posproducción unas {f.semanasPost}. Elegí cómo juntás la plata.</p>
      {oferta && (
        <div className="aviso-caja pila">
          <p className="chico"><b>{oferta.plataforma}</b> te ofrece hacerlo por encargo: te paga <b>{formatoMoneda(oferta.monto, moneda)}</b> (el costo más un margen) en tres pagos. Sin riesgo, pero los derechos quedan para ella. Vence en {oferta.semanasVence} semanas.</p>
          <div className="fila">
            <button className="boton primario" onClick={() => accion({ tipo: 'aceptarEncargo', proyectoId: x.id }, false)}>Aceptar el encargo</button>
            <button className="boton" onClick={() => accion({ tipo: 'rechazarEncargo', proyectoId: x.id }, false)}>Rechazar</button>
          </div>
        </div>
      )}
      <div className="grilla dos">
        <Deslizador etiqueta="Vender por adelantado a otros países" valor={Math.round(preventa * 100)} min={0} max={Math.round(max * 100)} paso={1} texto={`${formatoNumero(preventa * 100, 0)}% del presupuesto`} onCambio={(v) => setC({ ...c, preventa: v / 100 })} />
        <Deslizador etiqueta="Parte de un socio coproductor" valor={Math.round(c.socio * 100)} min={0} max={80} paso={5} texto={`${formatoNumero(c.socio * 100, 0)}%`} onCambio={(v) => setC({ ...c, socio: v / 100 })} />
      </div>
      <p className="secundario muychico">
        <Termino id="ventaAnticipadaCine">Preventa</Termino>: los distribuidores de afuera pagan antes de rodar, pero después te quedás con menos (hasta {formatoNumero(max * 100, 0)}% según tu prestigio y el proyecto).
        Un socio pone su parte y se lleva esa parte de lo que rinda; vos cobrás un honorario de producción.
      </p>
      <div className="grilla dos">
        <Interruptor valor={c.ceder} onCambio={(v) => setC({ ...c, ceder: v })}>
          Que el banco adelante el <Termino id="incentivoAudiovisual">incentivo del Estado</Termino> (85% ahora, en vez de todo dentro de un año)
        </Interruptor>
        {f.taquillaUSD > 0 && (
          <Segmentado etiqueta="Estreno" opciones={[{ id: 'salas', nombre: 'En salas' }, { id: 'plataforma', nombre: 'En plataforma' }]} valor={c.estreno} onCambio={(v) => setC({ ...c, estreno: v })} />
        )}
      </div>
      <p className="chico">
        Tu parte del costo: <b>{formatoMoneda(propio, moneda)}</b>{incentivo > 0 ? ` (ya descontado el incentivo que adelanta el banco: ${formatoMoneda(incentivo, moneda)})` : ''}. Hace falta al menos el 30% en caja para arrancar.
      </p>
      <div className="fila">
        <button className="boton primario" disabled={!alcanza} onClick={() => accion({ tipo: 'rodar', proyectoId: x.id, preventa, socio: c.socio, cederIncentivo: c.ceder, estreno: c.estreno }, false)}>¡A rodar!</button>
        {!alcanza && <span className="secundario chico">No alcanza la caja: sumá preventas, un socio o esperá una oferta de una plataforma.</span>}
      </div>
    </div>
  );
}

function NuevaProduccion({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const moneda = monedaDe(e.pais);
  const generos = generosDe(e);
  const formatos = RUBRO_CINE.formatos ?? [];
  const [n, setN] = useState({ formato: formatos[0].id, genero: generos[0].id, estreno: e.cliente === 'salas' ? 'salas' : 'plataforma' });
  const f = formatoCine(n.formato);
  const g = generoDe(e, n.genero);
  return (
    <div className="tarjeta pila">
      <h2>Empezar un proyecto</h2>
      <div className="grilla tres">
        <label className="campo">
          <span>Formato</span>
          <select value={n.formato} onChange={(ev) => setN({ ...n, formato: ev.target.value })}>
            {formatos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
        </label>
        <label className="campo">
          <span>Género</span>
          <select value={n.genero} onChange={(ev) => setN({ ...n, genero: ev.target.value })}>
            {generos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
        </label>
        {f.taquillaUSD > 0 && <Segmentado etiqueta="Pensado para" opciones={[{ id: 'salas', nombre: 'Salas' }, { id: 'plataforma', nombre: 'Plataformas' }]} valor={n.estreno} onCambio={(v) => setN({ ...n, estreno: v })} />}
      </div>
      <p className="secundario muychico">{f.descripcion} {g.descripcion}</p>
      <p className="chico">Unas <b>{f.desarrollo} semanas</b> de guion y desarrollo · presupuesto para rodar: <b>{formatoMoneda(presupuestoCine(p, e, f, g), moneda)}</b></p>
      <div className="fila">
        <button className="boton primario" disabled={proyectosActivos(e.operacion as EstadoMedios).length >= 6} onClick={() => accion({ tipo: 'nuevaProduccion', formato: n.formato, genero: n.genero, estreno: n.estreno }, false)}>Empezar el desarrollo</button>
      </div>
    </div>
  );
}

// ---------------- Noticias ----------------

function Noticias({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoMedios;
  const moneda = monedaDe(e.pais);
  const D = RUBRO_NOTICIAS;
  const notas = notasSemana(p, e, o);
  const cal = calidadNotas(e, o);
  const obj = audienciaObjetivo(p, e, o);
  const paginasMes = o.audiencia * paginasPorLector(o);
  const pub = publicidadMes(p, e, o, paginasMes);
  const pauta = pautaOficialMes(p, e, o);
  const ref = precioSuscripcionReferencia(p, e);
  const [precio, setPrecio] = useState(o.precioSuscripcion || ref);
  const hayPauta = !!D.pautaOficialUSD?.[e.pais];
  const l = lineaEditorial(o.linea);
  const mu = muroDePago(o.muro);
  return (
    <>
      <div className="tarjeta pila">
        <h2>La redacción</h2>
        <div className="grilla tres">
          <div className="dato-medios">
            <div className="secundario chico">Notas por semana</div>
            <div className="num grande"><b>{formatoNumero(notas, 0)}</b></div>
            <div className="secundario muychico">Unas {D.notasPorPeriodista} por periodista (× {formatoNumero(l.notas, 1)} por la línea).</div>
          </div>
          <div className="dato-medios">
            <div className="secundario chico">Calidad de lo que publicás</div>
            <div className="num grande"><Valor texto={formatoNumero(cal.valor, 0)} titulo="Calidad de las notas" pasos={cal.pasos} /></div>
            <div className="secundario muychico">La <Termino id="credibilidad">credibilidad</Termino> (hoy {formatoNumero(o.credibilidad, 0)}) va hacia acá: sube despacio y baja rápido.</div>
          </div>
          <div className="dato-medios">
            <div className="secundario chico">Lectores este mes</div>
            <div className="num grande"><Valor texto={formatoNumero(o.audiencia, 0)} titulo="Lectores" pasos={[...obj.pasos, `Hoy: ${formatoNumero(o.audiencia, 0)} (se acerca al objetivo un 3% por semana; si baja, un 6%)`]} /></div>
            <div className="secundario muychico">Van hacia {formatoNumero(obj.valor, 0)} · {formatoNumero(o.boletin, 0)} anotados en los boletines.</div>
          </div>
        </div>
        <Segmentado etiqueta="Línea editorial" opciones={(D.lineas ?? []).map((x) => ({ id: x.id, nombre: x.nombre }))} valor={o.linea} onCambio={(v) => accion({ tipo: 'linea', linea: v }, false)} />
        <p className="secundario muychico">{l.descripcion}</p>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Publicidad</h2>
          <p className="chico">
            Por mes: <Valor texto={formatoMoneda(pub.automatica + pub.directa, moneda)} titulo="Publicidad del mes" pasos={pub.pasos} /> · cada mil páginas, {formatoMoneda(pub.rpm, moneda)} (<Termino id="cpm">CPM</Termino>)
          </p>
          <p className="secundario muychico">La automática paga poco por página; los vendedores (equipo comercial) consiguen marcas que pagan varias veces más, si tenés audiencia y credibilidad.</p>
          {hayPauta && (
            <>
              <Interruptor valor={o.pautaOficial} onCambio={(v) => accion({ tipo: 'pautaOficial', activo: v }, false)}>
                Aceptar <Termino id="pautaOficial">pauta oficial</Termino>{o.pautaOficial ? ` (${formatoMoneda(pauta, moneda)} por mes)` : ''}
              </Interruptor>
              <p className="secundario muychico">Nación, provincias y municipios ponen avisos: plata fija todos los meses, pero los lectores sospechan que no criticás a quien te paga y la credibilidad baja.</p>
            </>
          )}
          <div className="fila">
            <button className="boton" disabled={o.evento > 0} onClick={() => accion({ tipo: 'evento' }, false)}>{o.evento > 0 ? `Evento en ${o.evento} semanas` : 'Organizar un evento'}</button>
          </div>
          <p className="secundario muychico">Charlas con auspiciantes: cuesta organizarlo y deja según tu audiencia y tu credibilidad.</p>
        </div>

        <div className="tarjeta pila">
          <h2>Muro y suscripciones</h2>
          <Segmentado etiqueta="Muro de pago" opciones={(D.muros ?? []).map((x) => ({ id: x.id, nombre: x.nombre }))} valor={o.muro} onCambio={(v) => accion({ tipo: 'muro', muro: v }, false)} />
          <p className="secundario muychico">{mu.descripcion}</p>
          <p className="chico">{formatoNumero(o.suscriptores, 0)} suscriptores · {formatoMoneda(o.suscriptores * o.precioSuscripcion, moneda)} por mes</p>
          <CampoMoneda etiqueta="Precio por mes" valor={precio} moneda={moneda} onCambio={setPrecio} />
          <p className="secundario muychico">Lo habitual: {formatoMoneda(ref, moneda)}. Más caro, se suscriben menos y se van más.</p>
          <div className="fila">
            <button className="boton" disabled={precio === o.precioSuscripcion} onClick={() => accion({ tipo: 'precioSuscripcion', precio }, false)}>Cambiar el precio</button>
          </div>
        </div>
      </div>
    </>
  );
}
