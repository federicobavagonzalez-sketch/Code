// Inversores y socios: levantar una ronda (presentación, reuniones, term sheets, negociación),
// la tabla de accionistas con votos y el simulador de venta (waterfall), el directorio y las
// otras fuentes de plata (aceleradoras, subsidios, crowdfunding, deuda para startups, puente).

import { useMemo, useState } from 'react';
import { INVERSORES } from '../../datos/inversores';
import { PAISES } from '../../datos/paises';
import { ETAPAS } from '../../datos/rondas';
import type { DatosInversor, EtapaRonda, Instrumento, TipoInversor } from '../../datos/tipos';
import { evaluarAmigosFamilia, porcentajeFundador, totalAcciones } from '../../motor/empresa/accionistas';
import { deUSD, monedaDe } from '../../motor/contexto';
import { accionesFundadorNoGanadas, tablaCapital } from '../../motor/financiamiento/capital';
import { aprobacion, controlasComunes, esperadoDelPlan, tieneDirectorio, valorDelPlan, votacionDespido } from '../../motor/financiamiento/directorio';
import { atractivoCampania, ofertaDeudaVenture, plataformasCrowdfunding, programasPara } from '../../motor/financiamiento/fuentes';
import {
  cerrarRonda,
  describirTerminos,
  etapasDe,
  evaluarEtapa,
  inversoresPara,
  invierteEnRubro,
  MAX_CONTACTOS,
  MAX_NEGOCIACIONES,
  metricasInversor,
  palancaNegociacion,
  type PedidoNegociacion,
} from '../../motor/financiamiento/rondas';
import { waterfall } from '../../motor/financiamiento/waterfall';
import { fecha, textoFecha } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje, type Centavos } from '../../motor/nucleo/dinero';
import { clonarPartida, valuacion } from '../../motor/simulacion';
import type { Empresa, EstadoPartida, TermSheet } from '../../motor/tipos';
import type { AccionFinanciamiento } from '../../motor/financiamiento/acciones';
import { CampoMoneda, Interruptor, PasoNumero, Pestanas, Progreso, Segmentado, Termino, Valor } from '../componentes/basicos';
import { useJuego } from '../juego';
import { SalidaBolsa } from './SalidaBolsa';

type Pestana = 'ronda' | 'socios' | 'directorio' | 'fuentes' | 'bolsa';

const TIPO_INVERSOR: Record<TipoInversor, string> = {
  angel: 'Ángel',
  redAngeles: 'Red de ángeles',
  aceleradora: 'Aceleradora',
  semilla: 'Fondo semilla',
  capitalRiesgo: 'Fondo de capital de riesgo',
  crecimiento: 'Fondo de crecimiento',
  familyOffice: 'Family office',
  privateEquity: 'Private equity',
  deudaVenture: 'Deuda para startups',
  crowdfunding: 'Crowdfunding',
};

const INSTRUMENTO: Record<Instrumento, string> = { safe: 'SAFE', nota: 'Nota convertible', acciones: 'Acciones con precio' };
const TERMINO_INSTRUMENTO: Record<Instrumento, string> = { safe: 'safe', nota: 'nota', acciones: 'serie' };

const PRESENTACION = {
  honesta: 'Mostrás los números como son. Es lo que espera un inversor serio.',
  optimista: 'Redondeás para arriba y mostrás lo mejor (un poco más de crecimiento). A veces la revisión lo nota y baja la oferta.',
  maquillada: 'Inflás los números. Abre más puertas al principio, pero la revisión lo descubre casi siempre: te bajan la oferta o se van, y tu reputación sufre.',
} as const;

const PASO_CONTACTO = { primera: 'Primera reunión', socios: 'Reunión con los socios del fondo', decision: 'Comité de inversión', termino: 'Terminado' } as const;

const ROL_DIRECTOR = { fundador: 'Vos', comunes: 'Por los accionistas comunes', inversor: 'Por un inversor', independiente: 'Independiente' } as const;

const COMO_COBRA = { preferencia: 'Cobra su preferencia', convierte: 'Convierte a ordinarias', participa: 'Preferencia + su parte', ordinarias: 'Su parte' } as const;

function inversor(id: string): DatosInversor | undefined {
  return INVERSORES.find((x) => x.id === id);
}

function nombreEtapa(etapa: EtapaRonda | 'puente'): string {
  return etapa === 'puente' ? 'Puente' : ETAPAS[etapa].nombre;
}

function usd(x: number): string {
  return `US$ ${formatoNumero(x, 0)}`;
}

function textoPersonalidad(inv: DatosInversor): string {
  const x = inv.personalidad;
  return [
    x.paciencia >= 0.65 ? 'paciente' : x.paciencia <= 0.4 ? 'impaciente' : 'paciencia media',
    x.ayuda >= 0.65 ? 'ayuda mucho' : x.ayuda <= 0.35 ? 'ayuda poco' : 'ayuda algo',
    x.dureza >= 0.65 ? 'negocia duro' : x.dureza <= 0.35 ? 'negocia blando' : 'negocia normal',
    x.control >= 0.65 ? 'pide mucho control' : x.control <= 0.35 ? 'pide poco control' : 'control habitual',
  ].join(' · ');
}

function fechaDeSemana(p: EstadoPartida, semana: number): string {
  return textoFecha(fecha(semana, p.anioInicio));
}

function useFinanciamiento(e: Empresa) {
  const { hacer } = useJuego();
  return (accion: AccionFinanciamiento) => hacer({ tipo: 'financiamiento', empresaId: e.id, accion });
}

export function Financiamiento() {
  const { empresa: e } = useJuego();
  const [pestana, setPestana] = useState<Pestana>('ronda');
  if (!e) return null;
  const ofertas = e.financiamiento.termSheets.filter((t) => t.estado === 'ofrecido').length;
  return (
    <div>
      <div className="titulo-pantalla">
        <div>
          <h1>Inversores y socios</h1>
          <p className="secundario">Levantar plata cuesta parte de la empresa, control y tiempo: mientras buscás inversores rendís la mitad en la operación. Ninguna opción es gratis.</p>
        </div>
      </div>
      <Pestanas
        opciones={[
          { id: 'ronda', nombre: ofertas > 0 ? `Levantar una ronda (${ofertas} ${ofertas === 1 ? 'oferta' : 'ofertas'})` : 'Levantar una ronda' },
          { id: 'socios', nombre: 'Socios y acciones' },
          { id: 'directorio', nombre: 'Directorio' },
          { id: 'fuentes', nombre: 'Otras fuentes de plata' },
          { id: 'bolsa', nombre: e.financiamiento.cotizacion ? 'En la bolsa' : e.financiamiento.salida ? 'Salida a bolsa (en curso)' : 'Salir a bolsa' },
        ]}
        valor={pestana}
        onCambio={setPestana}
      />
      {pestana === 'ronda' && <Ronda e={e} />}
      {pestana === 'socios' && <Socios e={e} />}
      {pestana === 'directorio' && <Directorio e={e} />}
      {pestana === 'fuentes' && <Fuentes e={e} />}
      {pestana === 'bolsa' && <SalidaBolsa e={e} />}
    </div>
  );
}

// ---------------- Levantar una ronda ----------------

function Ronda({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const fin = e.financiamiento;
  const ofertas = fin.termSheets.filter((t) => t.estado === 'ofrecido');
  const diligencia = fin.termSheets.filter((t) => t.estado === 'diligencia');
  const pasadas = fin.termSheets.filter((t) => t.estado !== 'ofrecido' && t.estado !== 'diligencia').slice(-8).reverse();
  const moneda = monedaDe(e.pais);
  return (
    <div className="pila">
      {diligencia.map((ts) => <TarjetaDiligencia key={ts.id} e={e} ts={ts} />)}
      {ofertas.map((ts) => <TarjetaTermSheet key={`${ts.id}-${ts.negociaciones}-${ts.monto}-${ts.preMoney}`} e={e} ts={ts} />)}
      {fin.proceso ? <ProcesoEnCurso e={e} /> : diligencia.length === 0 && ofertas.length === 0 && <NuevaRonda e={e} />}
      {pasadas.length > 0 && (
        <div className="tarjeta">
          <h2>Ofertas anteriores</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Inversor</th><th>Qué</th><th className="n">Monto</th><th className="n">Valuación</th><th>Cómo terminó</th></tr></thead>
              <tbody>
                {pasadas.map((t) => (
                  <tr key={t.id}>
                    <td className="chico">{fechaDeSemana(p, t.vence - 2)}</td>
                    <td>{inversor(t.inversorId)?.nombre ?? t.inversorId}</td>
                    <td className="chico">{nombreEtapa(t.etapa)} · {INSTRUMENTO[t.instrumento]}</td>
                    <td className="n">{formatoMoneda(t.monto, moneda)}</td>
                    <td className="n">{formatoMoneda(t.preMoney, moneda)}</td>
                    <td className="chico">{{ cerrado: 'Cerrada', retirado: 'Se retiró', rechazado: 'La rechazaste', vencido: 'Venció', ofrecido: '', diligencia: '' }[t.estado]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function NuevaRonda({ e }: { e: Empresa }) {
  const { partida: p, explicar } = useJuego();
  const financiar = useFinanciamiento(e);
  const moneda = monedaDe(e.pais);
  const etapas = etapasDe(e);
  const evals = useMemo(() => etapas.map((d) => evaluarEtapa(p, e, d.id)), [p, e]);
  const inicial = [...evals].reverse().find((x) => x.cumple) ?? evals[0];
  const [etapaId, setEtapaId] = useState<EtapaRonda | undefined>(inicial?.etapa);
  const ev = evals.find((x) => x.etapa === etapaId) ?? inicial;
  const datos = ev ? ETAPAS[ev.etapa] : undefined;
  const [instrumento, setInstrumento] = useState<Instrumento>(datos?.instrumentos[0] ?? 'acciones');
  const [monto, setMonto] = useState<Centavos>(ev?.montoSugerido ?? 0);
  const [presentacion, setPresentacion] = useState<'honesta' | 'optimista' | 'maquillada'>('honesta');
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [verTodos, setVerTodos] = useState(false);
  const lista = useMemo(() => (ev ? inversoresPara(p, e, ev.etapa, monto) : []), [p, e, ev?.etapa, monto]);
  if (!ev || !datos) return <div className="tarjeta"><p className="secundario">Tu rubro no levanta rondas con fondos.</p></div>;
  const encajan = lista.filter((x) => x.encaja);
  const noEncajan = lista.filter((x) => !x.encaja);
  // El motivo más repetido entre los que podrían invertir en tu país y rubro (el que tiene arreglo).
  const conteo = new Map<string, number>();
  for (const x of noEncajan) {
    const inv = x.inversor;
    if (!inv.paises.includes(e.pais) || !invierteEnRubro(inv, e) || !inv.etapas.includes(ev.etapa) || inv.tipo === 'crowdfunding' || inv.tipo === 'deudaVenture') continue;
    conteo.set(x.motivo, (conteo.get(x.motivo) ?? 0) + 1);
  }
  const motivoComun = [...conteo.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const elegir = (etapa: EtapaRonda) => {
    const x = evals.find((y) => y.etapa === etapa)!;
    setEtapaId(etapa);
    setMonto(x.montoSugerido);
    setInstrumento(ETAPAS[etapa].instrumentos[0]);
    setElegidos([]);
  };
  const alternar = (id: string) => setElegidos((xs) => (xs.includes(id) ? xs.filter((y) => y !== id) : xs.length >= MAX_CONTACTOS ? xs : [...xs, id]));
  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>¿Para qué ronda está tu empresa?</h2>
        <p className="secundario chico" style={{ marginBottom: 8 }}>Cada etapa tiene mínimos y lo que miran los inversores. El puntaje sale de tus números reales (tocá para ver de dónde).</p>
        <div className="grilla auto">
          {evals.map((x) => (
            <div key={x.etapa} className={`nota pila ${x.etapa === ev.etapa ? 'exito' : ''}`} style={{ gap: 4 }}>
              <div className="fila entre"><b style={{ color: 'var(--tinta)' }}>{x.nombre}</b>{x.cumple ? <span className="estado bien">Cumplís</span> : <span className="estado alerta">No cumplís</span>}</div>
              <div className="muychico">Monto típico: {formatoMonedaCorto(x.montoMin, moneda)} a {formatoMonedaCorto(x.montoMax, moneda)}</div>
              {!x.cumple && <div className="muychico">Falta: {x.faltan.join('; ')}</div>}
              <div className="chico">Puntaje: <Valor texto={`${formatoNumero(x.puntaje * 100, 0)}/100`} titulo={`Puntaje para ${x.nombre}`} pasos={x.componentes.map((c) => `${c.nombre}: ${formatoNumero(c.valor * 100, 0)}/100 (pesa ${formatoPorcentaje(c.peso, 0)}). ${c.texto}`)} /></div>
              {x.cumple && <div className="chico">Valuación orientativa: <Valor texto={formatoMoneda(x.preMoney, moneda)} titulo={`Valuación antes de la plata (${x.nombre})`} pasos={x.pasos} termino="preMoney" /></div>}
              {x.etapa === ev.etapa ? <div className="muychico fuerte">Elegida</div> : <div><button className="boton chico" onClick={() => elegir(x.etapa)}>Elegir</button></div>}
            </div>
          ))}
        </div>
      </div>

      <div className="tarjeta pila">
        <h2>Armar la ronda: {ev.nombre}</h2>
        <p className="secundario chico">{(e.familia === 'biotec' && datos.biotec?.queMiran) || datos.queMiran} Se suele ceder entre {formatoPorcentaje(datos.fraccion[0], 0)} y {formatoPorcentaje(datos.fraccion[1], 0)} de la empresa.</p>
        {!ev.cumple && <p className="nota aviso">Todavía no cumplís los mínimos de esta etapa ({ev.faltan.join('; ')}). Podés intentarlo igual, pero casi todos te van a decir que no, y una ronda fallida se nota durante meses.</p>}
        <div className="grilla tres">
          <label className="campo">
            <span>Instrumento: <Termino id={TERMINO_INSTRUMENTO[instrumento]}>¿qué es?</Termino></span>
            {datos.instrumentos.length > 1 ? (
              <Segmentado opciones={datos.instrumentos.map((x) => ({ id: x, nombre: INSTRUMENTO[x] }))} valor={instrumento} onCambio={setInstrumento} />
            ) : (
              <div className="nota" style={{ margin: 0 }}>
                {INSTRUMENTO[datos.instrumentos[0]]} <span className="secundario chico">(lo único que se usa en esta etapa)</span>
              </div>
            )}
          </label>
          <label className="campo"><span>Cuánto buscás</span><CampoMoneda valor={monto} moneda={moneda} onCambio={setMonto} /></label>
          <label className="campo">
            <span>Cómo mostrás los números</span>
            <Segmentado opciones={[{ id: 'honesta', nombre: 'Tal cual' }, { id: 'optimista', nombre: 'Optimista' }, { id: 'maquillada', nombre: 'Inflados' }]} valor={presentacion} onCambio={setPresentacion} />
          </label>
        </div>
        <p className={`nota ${presentacion === 'maquillada' ? 'peligro' : presentacion === 'optimista' ? 'aviso' : ''}`}>{PRESENTACION[presentacion]}</p>
        {instrumento !== 'acciones' && <p className="secundario chico">Con un {INSTRUMENTO[instrumento]} no se fija precio hoy: el inversor recibe acciones en la próxima ronda con precio, con un <Termino id="tope">tope de valuación</Termino>{instrumento === 'nota' ? ' y con intereses' : ''}. Es rápido y barato en abogados.</p>}
        {instrumento === 'acciones' && <p className="secundario chico">Una ronda con precio arma una <Termino id="serie">serie</Termino> de acciones preferidas: suelen pedir <Termino id="preferencia">preferencia</Termino>, un asiento en el <Termino id="directorio">directorio</Termino>, <Termino id="vetos">vetos</Termino> y que vuelvas a ganar tus acciones con el tiempo (<Termino id="vestingFundador">vesting</Termino>). Abogados y auditoría son más caros.</p>}

        <h3>A quiénes contactar</h3>
        <p className="secundario chico">Elegí hasta {MAX_CONTACTOS} (si no elegís, contactás a los que mejor encajan). Cada fondo tiene su personalidad: algunos ayudan mucho, otros negocian duro o piden mucho control.</p>
        {encajan.length === 0 ? (
          <p className="nota aviso">Nadie encaja con esta ronda.{motivoComun ? ` El motivo más común: ${motivoComun}` : ''}</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th></th><th>Inversor</th><th>Tipo</th><th className="n">Cheque típico</th><th>Cómo es</th><th>Acceso</th></tr></thead>
              <tbody>
                {encajan.map((x) => (
                  <tr key={x.inversor.id} style={{ opacity: x.accesible ? 1 : 0.6 }}>
                    <td><input type="checkbox" aria-label={`Contactar a ${x.inversor.nombre}`} disabled={!x.accesible} checked={elegidos.includes(x.inversor.id)} onChange={() => alternar(x.inversor.id)} /></td>
                    <td>
                      <button className="enlace" onClick={() => explicar({ titulo: x.inversor.nombre, pasos: [x.inversor.descripcion, `Personalidad: ${textoPersonalidad(x.inversor)}.`, `Sede: ${PAISES[x.inversor.sede].nombre}. Nivel ${x.inversor.nivel} de 3.`] })}>{x.inversor.nombre}</button>
                      {x.yaEsSocio && <span className="etiqueta" style={{ marginLeft: 6 }}>Ya es socio</span>}
                    </td>
                    <td className="chico">{TIPO_INVERSOR[x.inversor.tipo]} {'★'.repeat(x.inversor.nivel)}</td>
                    <td className="n chico">{usd(x.inversor.chequeUSD[0])} a {usd(x.inversor.chequeUSD[1])}</td>
                    <td className="chico">{textoPersonalidad(x.inversor)}</td>
                    <td className="chico">{x.accesible ? (x.recomendado ? <span className="estado bien">{x.nota}</span> : x.nota) : <span className="estado alerta">{x.nota}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {noEncajan.length > 0 && (
          <button className="enlace chico" onClick={() => setVerTodos(!verTodos)}>{verTodos ? 'Ocultar' : 'Ver'} los que no encajan ({noEncajan.length})</button>
        )}
        {verTodos && (
          <ul className="chico secundario" style={{ margin: 0, paddingLeft: 18 }}>
            {noEncajan.map((x) => <li key={x.inversor.id}><b>{x.inversor.nombre}</b>: {x.motivo}</li>)}
          </ul>
        )}
        <div className="fila">
          <button
            className="boton primario"
            disabled={monto <= 0 || encajan.length === 0}
            onClick={() => financiar({ tipo: 'iniciarRonda', etapa: ev.etapa, instrumento, monto, presentacion, inversores: elegidos.length > 0 ? elegidos : undefined })}
          >
            Salir a buscar inversores
          </button>
          <span className="secundario chico">Dura hasta 16 semanas. Cada reunión te saca tiempo de la operación.</span>
        </div>
      </div>
    </div>
  );
}

function ProcesoEnCurso({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciamiento(e);
  const moneda = monedaDe(e.pais);
  const pr = e.financiamiento.proceso!;
  const [otro, setOtro] = useState('');
  const disponibles = useMemo(
    () => (pr.etapa === 'puente' ? [] : inversoresPara(p, e, pr.etapa, pr.montoObjetivo).filter((x) => x.encaja && x.accesible && !pr.contactos.some((c) => c.inversorId === x.inversor.id))),
    [p, e, pr],
  );
  const quedan = pr.vence - p.semana;
  return (
    <div className="tarjeta pila">
      <div className="fila entre">
        <h2>Ronda en marcha: {nombreEtapa(pr.etapa)} · {INSTRUMENTO[pr.instrumento]}</h2>
        <span className="etiqueta">{quedan > 0 ? `Quedan ${quedan} semanas` : 'Termina esta semana'}</span>
      </div>
      <p className="secundario chico">Buscás {formatoMoneda(pr.montoObjetivo, moneda)}. Números mostrados: {pr.presentacion === 'honesta' ? 'tal cual' : pr.presentacion === 'optimista' ? 'optimistas' : 'inflados'}. Gastos de la ronda hasta ahora: {formatoMoneda(pr.gastos, moneda)}. Avanzá el tiempo para que haya reuniones.</p>
      <div className="tabla-cont">
        <table className="tabla">
          <thead><tr><th>Inversor</th><th>En qué paso</th><th>Interés</th><th>Novedad</th></tr></thead>
          <tbody>
            {pr.contactos.map((c) => (
              <tr key={c.inversorId}>
                <td>{inversor(c.inversorId)?.nombre ?? c.inversorId}{c.recomendado && <span className="etiqueta" style={{ marginLeft: 6 }}>Recomendado</span>}</td>
                <td className="chico">{PASO_CONTACTO[c.paso]}</td>
                <td style={{ minWidth: 90 }}>{c.resultado === 'paso' ? '—' : <Progreso valor={c.interes} />}</td>
                <td className="chico">
                  {c.resultado === 'termSheet' ? <span className="estado bien">Te mandó una oferta</span> : c.resultado === 'paso' ? <span className="estado alerta">No sigue: {c.motivo}</span> : c.proxima > p.semana ? `Próxima reunión en ${c.proxima - p.semana} ${c.proxima - p.semana === 1 ? 'semana' : 'semanas'}` : 'Reunión esta semana'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pr.contactos.length < MAX_CONTACTOS && disponibles.length > 0 && (
        <div className="fila">
          <select value={otro} onChange={(ev) => setOtro(ev.target.value)} aria-label="Otro inversor para contactar">
            <option value="">Contactar a otro inversor…</option>
            {disponibles.map((x) => <option key={x.inversor.id} value={x.inversor.id}>{x.inversor.nombre} ({TIPO_INVERSOR[x.inversor.tipo]})</option>)}
          </select>
          <button className="boton" disabled={!otro} onClick={() => { financiar({ tipo: 'contactarInversor', inversorId: otro }); setOtro(''); }}>Contactar</button>
        </div>
      )}
      <div>
        <button className="boton peligro chico" onClick={() => { if (confirm('¿Cancelar la ronda? Los inversores se enteran y por unos meses va a costar más volver a salir.')) financiar({ tipo: 'cancelarRonda' }); }}>Cancelar la ronda</button>
      </div>
    </div>
  );
}

/** Simula qué pasaría si cerrás esta oferta (sobre una copia de la partida). */
function simularOferta(p: EstadoPartida, e: Empresa, ts: TermSheet) {
  const p2 = clonarPartida(p);
  const e2 = p2.empresas.find((x) => x.id === e.id)!;
  const ts2 = e2.financiamiento.termSheets.find((x) => x.id === ts.id)!;
  cerrarRonda(p2, e2, ts2);
  const post = ts.preMoney + ts.monto;
  return {
    antes: porcentajeFundador(e),
    despues: porcentajeFundador(e2),
    ventas: [0.5, 1, 3, 10].map((k) => {
      const w = waterfall(e2, Math.round(post * k), p2.semana);
      return { k, precio: Math.round(post * k), fundador: w.fundador, pasos: w.pasos };
    }),
  };
}

function TarjetaTermSheet({ e, ts }: { e: Empresa; ts: TermSheet }) {
  const { partida: p, explicar } = useJuego();
  const financiar = useFinanciamiento(e);
  const moneda = monedaDe(e.pais);
  const inv = inversor(ts.inversorId);
  const [sim, setSim] = useState<ReturnType<typeof simularOferta> | null>(null);
  const [negociando, setNegociando] = useState(false);
  const quedan = ts.vence - p.semana;
  const post = ts.preMoney + ts.monto;
  return (
    <div className="tarjeta pila" style={{ borderLeft: '4px solid var(--acento, #2563eb)' }}>
      <div className="fila entre">
        <h2>Oferta de {inv?.nombre ?? ts.inversorId}: <Termino id="termSheet">term sheet</Termino></h2>
        <span className="etiqueta">{quedan <= 0 ? 'Vence esta semana' : `Vence en ${quedan} ${quedan === 1 ? 'semana' : 'semanas'}`}</span>
      </div>
      <p className="secundario chico">{nombreEtapa(ts.etapa)} · {INSTRUMENTO[ts.instrumento]} · {inv ? textoPersonalidad(inv) : ''}</p>
      <div className="grilla tres">
        <div className="nota"><div className="muychico">Ponen</div><div className="fuerte num">{formatoMoneda(ts.monto, moneda)}</div></div>
        <div className="nota"><div className="muychico">{ts.instrumento === 'acciones' ? 'Valuación antes de la plata' : 'Tope de valuación (después de la plata)'}</div><div className="fuerte num">{formatoMoneda(ts.instrumento === 'acciones' ? ts.preMoney : post, moneda)}</div></div>
        <div className="nota"><div className="muychico">{ts.instrumento === 'acciones' ? 'Parte que se llevan' : 'Parte que se llevan como mínimo al convertir'}</div><div className="fuerte num">{formatoPorcentaje(ts.monto / post, 1)}</div></div>
      </div>
      <ul className="chico" style={{ margin: '4px 0 0', paddingLeft: 18 }}>
        {describirTerminos(ts, e).map((x, i) => <li key={i}>{x}</li>)}
        {ts.coinversores.map((c) => <li key={c.inversorId}>Acompaña {inversor(c.inversorId)?.nombre ?? c.inversorId} con {formatoMoneda(c.monto, moneda)} en las mismas condiciones.</li>)}
      </ul>
      <div className="fila">
        {ts.pasos.length > 0 && <button className="enlace chico" onClick={() => explicar({ titulo: `Por qué ${inv?.nombre ?? 'el inversor'} ofrece esto`, pasos: ts.pasos })}>¿Por qué esta oferta?</button>}
        {ts.instrumento === 'acciones' && <button className="enlace chico" onClick={() => setSim(simularOferta(p, e, ts))}>¿Qué me toca si después se vende?</button>}
      </div>
      {sim && (
        <div className="nota">
          <p className="chico">Tu parte pasa de <b>{formatoPorcentaje(sim.antes, 1)}</b> a <b>{formatoPorcentaje(sim.despues, 1)}</b>. Si después venden la empresa, con la <Termino id="waterfall">cascada de pagos</Termino> te tocaría:</p>
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Si se vende por</th><th className="n">Te toca</th><th className="n">Tu parte del precio</th></tr></thead>
              <tbody>
                {sim.ventas.map((v) => (
                  <tr key={v.k}>
                    <td>{formatoMoneda(v.precio, moneda)} <span className="secundario chico">({formatoNumero(v.k, 1)} veces la valuación de la ronda)</span></td>
                    <td className="n"><Valor texto={formatoMoneda(v.fundador, moneda)} titulo={`Venta por ${formatoMoneda(v.precio, moneda)}`} pasos={v.pasos} termino="waterfall" /></td>
                    <td className="n">{formatoPorcentaje(v.precio > 0 ? v.fundador / v.precio : 0, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {negociando && <Negociar e={e} ts={ts} />}
      <div className="fila">
        <button className="boton primario" onClick={() => financiar({ tipo: 'aceptar', termSheetId: ts.id })}>Aceptar{ts.revisado ? ' y cerrar' : ''}</button>
        {!negociando && ts.negociaciones < MAX_NEGOCIACIONES && <button className="boton" onClick={() => setNegociando(true)}>Negociar</button>}
        <button className="boton peligro" onClick={() => { if (confirm('¿Rechazar la oferta? Este inversor no te va a volver a mirar por unos meses.')) financiar({ tipo: 'rechazar', termSheetId: ts.id }); }}>Rechazar</button>
      </div>
      <p className="secundario muychico">{ts.revisado ? 'Ya pasó la revisión: si aceptás, se cierra en el acto.' : <>Al aceptar firmás exclusividad: se cortan las otras conversaciones y empieza la <Termino id="dueDiligence">revisión</Termino>. Si encuentran algo raro, bajan la oferta o se van.</>}</p>
    </div>
  );
}

function Negociar({ e, ts }: { e: Empresa; ts: TermSheet }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciamiento(e);
  const moneda = monedaDe(e.pais);
  const inicial = {
    preMoney: ts.preMoney,
    monto: ts.monto,
    preferencia: ts.preferencia,
    participativa: ts.participativa,
    antidilucion: ts.antidilucion,
    asientos: ts.asientos,
    pool: ts.pool,
    poolAntes: ts.poolAntes,
    vestingFundador: ts.vestingFundador,
    secundaria: ts.secundaria,
    senior: ts.senior,
    dragAlong: ts.dragAlong,
    descuento: ts.descuento,
  };
  const [t, setT] = useState(inicial);
  const cambiar = <K extends keyof typeof inicial>(k: K, v: (typeof inicial)[K]) => setT((x) => ({ ...x, [k]: v }));
  const pedido: PedidoNegociacion = {};
  for (const k of Object.keys(inicial) as (keyof typeof inicial)[]) if (t[k] !== inicial[k]) (pedido as Record<string, unknown>)[k] = t[k];
  const cambios = Object.keys(pedido).length;
  const palanca = palancaNegociacion(p, e, ts);
  const conPrecio = ts.instrumento === 'acciones';
  return (
    <div className="nota pila">
      <div className="fila entre">
        <h3>Pedir cambios</h3>
        <span className="chico">Tu palanca: <Valor texto={`${formatoNumero(palanca.valor * 100, 0)}/100`} titulo="Palanca para negociar" pasos={palanca.pasos} /> · Te quedan {MAX_NEGOCIACIONES - ts.negociaciones} rondas de negociación</span>
      </div>
      <p className="secundario chico">Solo aparecen los cambios a tu favor. Cuanto más pedís y más duro negocia el inversor, más probable que diga que no (o que se enoje y retire la oferta). Pedí lo que más te importa.</p>
      <div className="grilla dos">
        <label className="campo"><span>{conPrecio ? 'Valuación antes de la plata' : 'Tope (antes de la plata)'}</span><CampoMoneda valor={t.preMoney} moneda={moneda} onCambio={(v) => cambiar('preMoney', v)} /></label>
        <label className="campo"><span>Monto</span><CampoMoneda valor={t.monto} moneda={moneda} onCambio={(v) => cambiar('monto', v)} /></label>
        {!conPrecio && ts.descuento > 0 && (
          <label className="campo"><span><Termino id="descuento">Descuento</Termino> (menos es mejor para vos)</span><Segmentado opciones={[0, 0.1, 0.15, 0.2, 0.25].filter((x) => x <= ts.descuento + 1e-9).map((x) => ({ id: x, nombre: x === ts.descuento ? `${formatoPorcentaje(x, 0)} (hoy)` : formatoPorcentaje(x, 0) }))} valor={t.descuento} onCambio={(v) => cambiar('descuento', v)} /></label>
        )}
        {conPrecio && (
          <>
            <label className="campo"><span><Termino id="preferencia">Preferencia</Termino></span><Segmentado opciones={[0, 1, 1.5, 2, 2.5, 3].filter((x) => x <= ts.preferencia).map((x) => ({ id: x, nombre: x === 0 ? 'Ninguna' : `${formatoNumero(x, 1)}x` }))} valor={t.preferencia} onCambio={(v) => cambiar('preferencia', v)} /></label>
            <label className="campo"><span><Termino id="antidilucion">Antidilución</Termino></span><Segmentado opciones={([{ id: 'ninguna', nombre: 'Ninguna' }, { id: 'promedio', nombre: 'Promedio' }, { id: 'total', nombre: 'Total' }] as const).filter((_, i) => i <= ['ninguna', 'promedio', 'total'].indexOf(ts.antidilucion)).map((x) => ({ ...x }))} valor={t.antidilucion} onCambio={(v) => cambiar('antidilucion', v as TermSheet['antidilucion'])} /></label>
            <label className="campo"><span>Asientos en el directorio</span><PasoNumero valor={t.asientos} min={0} max={ts.asientos} etiqueta="asientos" onCambio={(v) => cambiar('asientos', v)} /></label>
            <label className="campo"><span><Termino id="pool">Pool de opciones</Termino> nuevo: {formatoPorcentaje(t.pool, 0)}</span><input type="range" min={0} max={ts.pool} step={0.01} value={t.pool} onChange={(ev) => cambiar('pool', Number(ev.target.value))} /></label>
            <label className="campo"><span>Comprarte acciones a vos (<Termino id="secundaria">secundaria</Termino>)</span><CampoMoneda valor={t.secundaria} min={ts.secundaria} moneda={moneda} onCambio={(v) => cambiar('secundaria', v)} /></label>
            <div className="pila">
              {ts.participativa && <Interruptor valor={t.participativa} onCambio={(v) => cambiar('participativa', v)}><Termino id="participativa">Participativa</Termino> (sacala)</Interruptor>}
              {ts.senior && <Interruptor valor={t.senior} onCambio={(v) => cambiar('senior', v)}>Cobra antes que las series anteriores (<Termino id="senior">senior</Termino>)</Interruptor>}
              {ts.poolAntes && ts.pool > 0 && <Interruptor valor={t.poolAntes} onCambio={(v) => cambiar('poolAntes', v)}>El pool se crea antes de la plata (te diluye solo a vos)</Interruptor>}
              {ts.vestingFundador && <Interruptor valor={t.vestingFundador} onCambio={(v) => cambiar('vestingFundador', v)}><Termino id="vestingFundador">Vesting</Termino> de tus acciones</Interruptor>}
              {ts.dragAlong && <Interruptor valor={t.dragAlong} onCambio={(v) => cambiar('dragAlong', v)}><Termino id="dragAlong">Drag-along</Termino></Interruptor>}
            </div>
          </>
        )}
      </div>
      <div className="fila">
        <button className="boton primario" disabled={cambios === 0} onClick={() => financiar({ tipo: 'negociar', termSheetId: ts.id, pedido })}>Proponer {cambios > 0 ? `${cambios} ${cambios === 1 ? 'cambio' : 'cambios'}` : 'cambios'}</button>
        <button className="boton" onClick={() => setT(inicial)} disabled={cambios === 0}>Deshacer</button>
      </div>
    </div>
  );
}

function TarjetaDiligencia({ e, ts }: { e: Empresa; ts: TermSheet }) {
  const { partida: p } = useJuego();
  const inv = inversor(ts.inversorId);
  const quedan = (ts.finDiligencia ?? p.semana) - p.semana;
  return (
    <div className="tarjeta pila">
      <div className="fila entre">
        <h2>{inv?.nombre ?? ts.inversorId} está revisando la empresa (<Termino id="dueDiligence">due diligence</Termino>)</h2>
        <span className="etiqueta">{quedan > 0 ? `Termina en ${quedan} ${quedan === 1 ? 'semana' : 'semanas'}` : 'Termina esta semana'}</span>
      </div>
      <p className="secundario chico">Firmaste exclusividad: no podés hablar con otros inversores. Revisan la contabilidad, los contratos, los clientes y los números que mostraste. Si todo da, se cierra.</p>
      <ul className="chico" style={{ margin: 0, paddingLeft: 18 }}>{describirTerminos(ts, e).map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}

// ---------------- Socios y acciones ----------------

function Socios({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const moneda = monedaDe(e.pais);
  const fin = e.financiamiento;
  const val = valuacion(p, e);
  const tabla = tablaCapital(e);
  const [monto, setMonto] = useState(0);
  const [fraccion, setFraccion] = useState(0.1);
  const [aporte, setAporte] = useState(0);
  const [pool, setPool] = useState(0.05);
  const oferta = monto > 0 ? evaluarAmigosFamilia(p, e, monto, fraccion, val.valor) : null;
  const noGanadas = accionesFundadorNoGanadas(p, e);
  const v = fin.vestingFundador;
  return (
    <div className="pila">
      <div className="tarjeta">
        <div className="cabecera">
          <h2><Termino id="capTable">Quién es dueño de qué</Termino></h2>
          <span className="chico">
            Valor estimado: <Valor texto={formatoMoneda(val.valor, moneda)} titulo="Valuación de la empresa" pasos={val.pasos} termino="valuacion" />
            {fin.marca && <> · <Termino id="marca">Última ronda</Termino>: {formatoMoneda(fin.marca.postMoney, moneda)} ({fin.marca.etapa})</>}
          </span>
        </div>
        <div className="tabla-cont">
          <table className="tabla">
            <thead><tr><th>Socio</th><th>Clase</th><th className="n">Acciones</th><th className="n">Parte</th><th className="n">Votos</th><th className="n">Puso</th><th className="n">Cobra primero</th></tr></thead>
            <tbody>
              {tabla.map((x, i) => (
                <tr key={i}>
                  <td>{x.nombre}</td>
                  <td className="chico">{x.clases.join(', ')}</td>
                  <td className="n">{formatoNumero(x.acciones)}</td>
                  <td className="n">{formatoPorcentaje(x.fraccion, 2)}</td>
                  <td className="n">{x.votos > 0 ? formatoPorcentaje(x.votos, 1) : '—'}</td>
                  <td className="n">{formatoMoneda(x.aportado, moneda)}</td>
                  <td className="n">{x.preferencia > 0 ? formatoMoneda(x.preferencia, moneda) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="secundario muychico" style={{ marginTop: 6 }}>
          Total: {formatoNumero(totalAcciones(e))} acciones. Tu parte: {formatoPorcentaje(porcentajeFundador(e), 2)}. Cuando entra un socio se emiten acciones nuevas: <Termino id="dilucion">dilución</Termino>. El pool y las opciones no votan.
          {" "}"Cobra primero" es la <Termino id="preferencia">preferencia</Termino>: lo que se lleva antes que las acciones comunes si se vende la empresa.
        </p>
      </div>

      {v && (
        <div className="tarjeta">
          <h2><Termino id="vestingFundador">Tu vesting</Termino></h2>
          <p className="chico">{formatoNumero(v.acciones)} de tus acciones se ganan de nuevo con el tiempo, desde {fechaDeSemana(p, v.desde)} hasta {fechaDeSemana(p, v.desde + v.semanas)} (el primer año de golpe). Hoy te faltan ganar <b>{formatoNumero(noGanadas)}</b>: si te vas o te echan, la empresa las recompra.</p>
          <Progreso valor={v.acciones > 0 ? 1 - noGanadas / v.acciones : 1} />
        </div>
      )}

      {fin.convertibles.length > 0 && (
        <div className="tarjeta">
          <h2>SAFE y notas que todavía no convirtieron</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Inversor</th><th>Qué</th><th className="n">Monto</th><th className="n">Intereses</th><th className="n"><Termino id="tope">Tope</Termino></th><th className="n"><Termino id="descuento">Descuento</Termino></th><th>Vence</th></tr></thead>
              <tbody>
                {fin.convertibles.map((c) => (
                  <tr key={c.id}>
                    <td>{c.nombre}</td>
                    <td className="chico">{c.tipo === 'safe' ? <Termino id="safe">SAFE</Termino> : <Termino id="nota">Nota</Termino>}</td>
                    <td className="n">{formatoMoneda(c.monto, moneda)}</td>
                    <td className="n">{c.interesAcumulado > 0 ? formatoMoneda(c.interesAcumulado, moneda) : '—'}</td>
                    <td className="n">{c.tope ? formatoMoneda(c.tope, moneda) : 'Sin tope'}</td>
                    <td className="n">{c.descuento > 0 ? formatoPorcentaje(c.descuento, 0) : '—'}</td>
                    <td className="chico">{c.vence ? fechaDeSemana(p, c.vence) : 'No vence'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="secundario muychico" style={{ marginTop: 6 }}>Se convierten en acciones en la próxima ronda con precio, al menor entre el tope y el precio con descuento.</p>
        </div>
      )}

      {fin.series.length > 0 && (
        <div className="tarjeta">
          <h2>Series de acciones</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Serie</th><th>Fecha</th><th className="n">Pusieron</th><th className="n">Precio por acción</th><th>Condiciones</th></tr></thead>
              <tbody>
                {fin.series.map((s) => (
                  <tr key={s.id}>
                    <td>{s.nombre}{s.inversorLider ? <div className="muychico secundario">Lidera {inversor(s.inversorLider)?.nombre}</div> : null}</td>
                    <td className="chico">{fechaDeSemana(p, s.semana)}</td>
                    <td className="n">{formatoMoneda(s.monto, moneda)}</td>
                    <td className="n">{formatoMoneda(Math.round(s.precioOriginal * 100) / 100, moneda)}</td>
                    <td className="chico">
                      {[
                        s.preferencia > 0 ? `Preferencia ${formatoNumero(s.preferencia, 1)}x${s.participativa ? ' participativa' : ''}` : 'Sin preferencia',
                        `orden de cobro ${s.senioridad}`,
                        s.antidilucion !== 'ninguna' ? `antidilución ${s.antidilucion === 'total' ? 'total' : 'promedio'}` : null,
                        s.vetos ? 'vetos' : null,
                        s.proRata ? 'pro-rata' : null,
                        s.dragAlong ? 'drag-along' : null,
                      ].filter(Boolean).join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <SimuladorVenta e={e} />

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Pedirles plata a amigos y familia</h2>
          <label className="campo"><span>Cuánto</span><CampoMoneda valor={monto} moneda={moneda} onCambio={setMonto} /></label>
          <label className="campo">
            <span>A cambio de: {formatoPorcentaje(fraccion, 1)} de la empresa</span>
            <input type="range" min={0.01} max={0.4} step={0.005} value={fraccion} onChange={(ev) => setFraccion(Number(ev.target.value))} />
          </label>
          {oferta && (
            <div className={`nota ${oferta.aceptan ? '' : 'aviso'}`}>
              <ol className="pasos chico" style={{ paddingLeft: 18, margin: 0 }}>{oferta.pasos.map((x, i) => <li key={i}>{x}</li>)}</ol>
              {!oferta.aceptan && <p className="chico" style={{ marginTop: 6 }}><b>{oferta.motivo}</b></p>}
            </div>
          )}
          <button className="boton primario" disabled={!oferta?.aceptan} onClick={() => hacer({ tipo: 'amigosFamilia', empresaId: e.id, monto, fraccion })}>Proponerles</button>
          <p className="secundario muychico">Relación con amigos y familia: {formatoNumero(p.fundador.relacionAmigos, 0)}/100. Si la empresa les hace perder plata, la relación sufre.</p>
        </div>
        <div className="tarjeta pila">
          <h2>Poner plata tuya</h2>
          <p className="secundario chico">Tenés {formatoMoneda(p.fundador.caja, moneda)}. Recibís acciones nuevas al valor de hoy de la empresa.</p>
          <label className="campo"><span>Cuánto</span><CampoMoneda valor={aporte} moneda={moneda} onCambio={(c) => setAporte(Math.min(c, p.fundador.caja))} /></label>
          <button className="boton" disabled={aporte <= 0} onClick={() => hacer({ tipo: 'aporteFundador', empresaId: e.id, monto: aporte })}>Aportar</button>
          <hr className="separador" />
          <h3><Termino id="pool">Pool de opciones</Termino> para empleados</h3>
          <p className="secundario chico">Reservá acciones para ofrecerles a ejecutivos. Diluye a todos los socios.</p>
          <label className="campo">
            <span>Ampliar el pool en {formatoPorcentaje(pool, 0)}</span>
            <input type="range" min={0.01} max={0.2} step={0.01} value={pool} onChange={(ev) => setPool(Number(ev.target.value))} />
          </label>
          <button className="boton" onClick={() => hacer({ tipo: 'poolOpciones', empresaId: e.id, fraccion: pool })}>Ampliar el pool</button>
        </div>
      </div>

      {fin.rondas.length > 0 && (
        <div className="tarjeta">
          <h2>Historia de aportes</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Qué</th><th className="n">Monto</th><th className="n"><Termino id="preMoney">Pre-money</Termino></th></tr></thead>
              <tbody>
                {[...fin.rondas].reverse().map((r) => (
                  <tr key={r.id}><td className="chico">{fechaDeSemana(p, r.semana)}</td><td>{r.detalle}</td><td className="n">{formatoMoneda(r.monto, moneda)}</td><td className="n">{r.preMoney > 0 ? formatoMoneda(r.preMoney, moneda) : '—'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function SimuladorVenta({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const moneda = monedaDe(e.pais);
  const base = Math.max(valuacion(p, e).valor, 1);
  const [precio, setPrecio] = useState<Centavos>(base);
  const w = useMemo(() => waterfall(e, precio, p.semana), [e, precio, p.semana]);
  const conPreferencia = e.financiamiento.series.some((s) => s.preferencia > 0);
  return (
    <div className="tarjeta pila">
      <h2>Si se vendiera la empresa: <Termino id="waterfall">quién cobra qué</Termino></h2>
      <p className="secundario chico">{conPreferencia ? 'Las series con preferencia cobran primero; por eso tu parte del precio puede ser menor que tu porcentaje, sobre todo en una venta chica.' : 'Sin preferencias, cada uno cobra según su parte.'} No incluye deudas de la empresa ni impuestos.</p>
      <div className="fila">
        <label className="campo" style={{ minWidth: 220 }}><span>Precio de venta</span><CampoMoneda valor={precio} moneda={moneda} onCambio={setPrecio} /></label>
        {[0.25, 0.5, 1, 2, 5, 10].map((k) => (
          <button key={k} className="boton chico" onClick={() => setPrecio(Math.round(base * k))}>{k < 1 ? `${formatoNumero(k * 100, 0)}%` : `${k}x`} del valor</button>
        ))}
      </div>
      <div className="tabla-cont">
        <table className="tabla">
          <thead><tr><th>Quién</th><th>Clase</th><th>Cómo cobra</th><th className="n">Cobra</th><th className="n">% del precio</th></tr></thead>
          <tbody>
            {w.filas.filter((f) => f.monto > 0 || f.tipo === 'fundador').map((f, i) => (
              <tr key={i} className={f.tipo === 'fundador' ? 'sub' : ''}>
                <td>{f.nombre}</td>
                <td className="chico">{f.clase}</td>
                <td className="chico">{COMO_COBRA[f.como]}</td>
                <td className="n">{formatoMoneda(f.monto, moneda)}</td>
                <td className="n">{formatoPorcentaje(w.precio > 0 ? f.monto / w.precio : 0, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="chico">Te tocarían <Valor texto={formatoMoneda(w.fundador, moneda)} titulo="Lo que cobrarías en la venta" pasos={w.pasos} termino="waterfall" /> antes del impuesto a la ganancia de capital ({formatoPorcentaje(PAISES[e.pais].impuestos.gananciasCapital, 0)} sobre lo que ganes).</p>
    </div>
  );
}

// ---------------- Directorio ----------------

function Directorio({ e }: { e: Empresa }) {
  const { partida: p, explicar } = useJuego();
  const financiar = useFinanciamiento(e);
  const moneda = monedaDe(e.pais);
  const dir = e.financiamiento.directorio;
  const hay = tieneDirectorio(e);
  const m = useMemo(() => metricasInversor(p, e), [p, e]);
  const votacion = votacionDespido(p, e);
  const ultima = dir.actas[dir.actas.length - 1];
  const conVetos = e.financiamiento.series.some((s) => s.vetos);
  const [confirmar, setConfirmar] = useState(false);
  const decisiones: { id: Parameters<typeof aprobacion>[2]; nombre: string }[] = [
    { id: 'dividendos', nombre: 'Repartir dividendos' },
    { id: 'acciones', nombre: 'Emitir acciones (socios nuevos, aportes, pool)' },
    { id: 'cierre', nombre: 'Cerrar la empresa' },
  ];
  return (
    <div className="pila">
      {!hay && (
        <div className="nota">
          Todavía no hay <Termino id="directorio">directorio</Termino> de verdad: decidís vos. Cuando un fondo entra con un asiento, se arma uno que se reúne cada trimestre, te mide contra lo que prometiste y puede reemplazarte.
        </div>
      )}
      {hay && (
        <div className="grilla dos">
          <div className="tarjeta pila">
            <h2><Termino id="confianza">Confianza en vos</Termino></h2>
            <div className="fila entre">
              <span className={`fuerte num ${dir.confianza < 40 ? 'neg' : ''}`} style={{ fontSize: '1.6rem' }}>{formatoNumero(dir.confianza, 0)}/100</span>
              {ultima?.pasos && <button className="enlace chico" onClick={() => explicar({ titulo: 'Por qué cambió la confianza', pasos: ultima.pasos! })}>¿Por qué?</button>}
            </div>
            <Progreso valor={dir.confianza / 100} color={dir.confianza < 25 ? 'var(--estado-critico)' : dir.confianza < 40 ? 'var(--estado-aviso)' : undefined} />
            <p className="secundario chico">Se reúne al cierre de cada trimestre. Debajo de 40 te advierte; si ya te advirtió y baja de 25, vota si seguís como gerente. Advertencias hasta ahora: {dir.advertencias}.</p>
            {dir.compromiso && <p className="nota aviso chico">Prometiste bajar el consumo de caja al menos 20% (desde {formatoMoneda(dir.compromiso.consumo, moneda)} por mes) antes del {fechaDeSemana(p, dir.compromiso.hasta)}.</p>}
          </div>
          <div className="tarjeta pila">
            <h2>Lo que prometiste</h2>
            {dir.plan ? (() => {
              const actual = valorDelPlan(dir.plan.metrica, m);
              const esperado = esperadoDelPlan(dir.plan, p.semana);
              return (
                <>
                  <p className="chico">{dir.plan.nombre}: de {usd(dir.plan.inicial)} a <b>{usd(dir.plan.objetivo)}</b> para el {fechaDeSemana(p, dir.plan.hasta)}.</p>
                  <p className="chico">A esta altura esperan {usd(esperado)} y hay <b className={actual < esperado * 0.9 ? 'neg' : ''}>{usd(actual)}</b> ({formatoPorcentaje(esperado > 0 ? actual / esperado : 1, 0)} de lo prometido).</p>
                  <Progreso valor={dir.plan.objetivo > 0 ? actual / dir.plan.objetivo : 0} />
                  <p className="secundario muychico">El plan se fija al cerrar cada ronda con precio y se renueva cada año con un objetivo nuevo.</p>
                </>
              );
            })() : <p className="secundario chico">No hay un plan fijado.</p>}
          </div>
        </div>
      )}

      {dir.directores.length > 0 && (
        <div className="tarjeta">
          <h2>Quiénes están en el directorio</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Director</th><th>Por quién</th><th>Cómo es</th><th>Si hoy votaran tu continuidad</th></tr></thead>
              <tbody>
                {dir.directores.map((d) => {
                  const inv = d.inversorId ? inversor(d.inversorId) : undefined;
                  const voto = votacion.votos.find((x) => x.director.id === d.id);
                  return (
                    <tr key={d.id}>
                      <td>{d.nombre}<div className="muychico secundario">Desde {fechaDeSemana(p, d.desde)}</div></td>
                      <td className="chico">{inv ? `Por ${inv.nombre}` : ROL_DIRECTOR[d.rol]}</td>
                      <td className="chico">{inv ? textoPersonalidad(inv) : d.rol === 'independiente' ? 'Mira por la empresa' : d.rol === 'comunes' ? (controlasComunes(e) ? 'Vota con vos mientras tengas la mayoría de las comunes' : 'Ya no tenés la mayoría de las comunes') : ''}</td>
                      <td className="chico">{voto ? (voto.contraVos ? <span className="estado alerta">En contra: {voto.motivo}</span> : <span className="estado bien">A favor: {voto.motivo}</span>) : ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {hay && <p className="secundario muychico" style={{ marginTop: 6 }}>Hoy votarían {votacion.contra} de {votacion.total} en contra tuyo: {votacion.echan ? 'te echarían' : 'seguirías'}.</p>}
        </div>
      )}

      {conVetos && (
        <div className="tarjeta">
          <h2><Termino id="vetos">Decisiones que tienen que aprobar</Termino></h2>
          <p className="secundario chico">Tus inversores tienen derechos de veto: estas decisiones pasan por el directorio. También tomar deuda grande (más del 10% de lo levantado) y subirte el sueldo más de 10%.</p>
          <ul className="chico" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {decisiones.map((d) => {
              const r = aprobacion(p, e, d.id);
              return <li key={d.id}>{d.nombre}: {r == null ? 'no hace falta aprobación' : r.aprobado ? <span className="estado bien">hoy lo aprobarían</span> : <span className="estado alerta">hoy lo vetarían</span>}</li>;
            })}
          </ul>
        </div>
      )}

      {dir.actas.length > 0 && (
        <div className="tarjeta">
          <h2>Actas de las reuniones</h2>
          {[...dir.actas].reverse().slice(0, 8).map((a, i) => (
            <div key={i} className="noticia">
              <div className="meta"><span className="etiqueta">Confianza {formatoNumero(a.confianza, 0)}</span><span>{fechaDeSemana(p, a.semana)}</span></div>
              <div className="chico">{a.texto}</div>
              {a.pasos && <button className="enlace chico" onClick={() => explicar({ titulo: `Reunión del ${fechaDeSemana(p, a.semana)}`, pasos: a.pasos! })}>Ver lo que se dijo</button>}
            </div>
          ))}
        </div>
      )}

      {hay && (
        <div className="tarjeta pila">
          <h2>Dar un paso al costado</h2>
          <p className="secundario chico">Contratás un gerente general profesional (la búsqueda la paga la empresa) y dejás de manejarla. Seguís siendo accionista: si algún día la venden, cobrás tu parte. Lo que no ganaste de tu vesting se recompra. Después podés fundar otra empresa.</p>
          {!confirmar ? (
            <div><button className="boton peligro" onClick={() => setConfirmar(true)}>Quiero dejar la gerencia</button></div>
          ) : (
            <div className="fila">
              <span className="fuerte">¿Seguro? No se puede deshacer.</span>
              <button className="boton peligro" onClick={() => financiar({ tipo: 'dejarGerencia' })}>Sí, dejar la gerencia</button>
              <button className="boton" onClick={() => setConfirmar(false)}>No</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------- Otras fuentes ----------------

function Fuentes({ e }: { e: Empresa }) {
  return (
    <div className="pila">
      <Programas e={e} />
      <Crowdfunding e={e} />
      <div className="grilla dos">
        <DeudaVenture e={e} />
        <Puente e={e} />
      </div>
      <Sociedad e={e} />
    </div>
  );
}

const TIPO_PROGRAMA = { aceleradora: 'Aceleradora', subsidio: 'Subsidio', concurso: 'Concurso' } as const;
const ESTADO_POSTULACION = { esperando: 'Esperando respuesta', aceptado: 'Aceptado', rechazado: 'No quedaste', enCurso: 'En el programa', terminado: 'Terminado' } as const;

function Programas({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciamiento(e);
  const moneda = monedaDe(e.pais);
  const programas = programasPara(p, e);
  const post = e.financiamiento.postulaciones;
  return (
    <div className="tarjeta pila">
      <h2><Termino id="aceleradora">Aceleradoras</Termino>, <Termino id="subsidio">subsidios y concursos</Termino></h2>
      {programas.length === 0 ? <p className="secundario">No hay programas para tu rubro en tu país.</p> : (
        <div className="grilla auto-ancha">
          {programas.map((x) => (
            <div key={x.programa.id} className="nota pila">
              <div className="fila entre"><b style={{ color: 'var(--tinta)' }}>{x.programa.nombre}</b><span className="etiqueta">{TIPO_PROGRAMA[x.programa.tipo]}</span></div>
              <div className="chico">{x.programa.descripcion}</div>
              <div className="chico">
                {formatoMoneda(x.monto, moneda)}{x.programa.fraccion > 0 ? ` a cambio del ${formatoPorcentaje(x.programa.fraccion, 0)} (con un SAFE)` : ' sin ceder acciones'} · respuesta en {x.programa.semanasRespuesta} semanas
                {x.costoTramite > 0 ? ` · trámites: ${formatoMoneda(x.costoTramite, moneda)}` : ''}
              </div>
              <div className="muychico">{x.programa.beneficios}</div>
              <div className="muychico">Dificultad para entrar: {x.programa.exigencia >= 0.6 ? 'muy alta' : x.programa.exigencia >= 0.45 ? 'alta' : 'media'}.</div>
              {x.puede ? <div><button className="boton chico primario" onClick={() => financiar({ tipo: 'postular', programaId: x.programa.id })}>Postularme</button></div> : <div className="muychico secundario">{x.motivo}</div>}
            </div>
          ))}
        </div>
      )}
      {post.length > 0 && (
        <div className="tabla-cont">
          <table className="tabla">
            <thead><tr><th>Programa</th><th>Te postulaste</th><th>Estado</th></tr></thead>
            <tbody>
              {[...post].reverse().slice(0, 8).map((x, i) => (
                <tr key={i}><td>{programas.find((y) => y.programa.id === x.programaId)?.programa.nombre ?? x.programaId}</td><td className="chico">{fechaDeSemana(p, x.semana)}</td><td className="chico">{ESTADO_POSTULACION[x.estado]}{x.estado === 'esperando' ? ` (respuesta el ${fechaDeSemana(p, x.respuesta)})` : ''}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Crowdfunding({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciamiento(e);
  const moneda = monedaDe(e.pais);
  const plataformas = plataformasCrowdfunding(e);
  const c = e.financiamiento.campania;
  const [plataformaId, setPlataformaId] = useState(plataformas[0]?.id ?? '');
  const plat = plataformas.find((x) => x.id === plataformaId);
  const minMeta = plat ? deUSD(p, e.pais, plat.chequeUSD[0]) : 0;
  const [meta, setMeta] = useState<Centavos>(minMeta * 3);
  const [fraccion, setFraccion] = useState(0.06);
  const at = useMemo(() => (meta > 0 ? atractivoCampania(p, e, meta, fraccion) : null), [p, e, meta, fraccion]);
  if (plataformas.length === 0) return null;
  if (c) {
    const pc = plataformas.find((x) => x.id === c.plataformaId);
    return (
      <div className="tarjeta pila">
        <h2>Campaña de <Termino id="crowdfunding">crowdfunding</Termino> en {pc?.nombre}</h2>
        <p className="chico">Llevás <b>{formatoMoneda(c.recaudado, moneda)}</b> de {formatoMoneda(c.meta, moneda)} ({formatoNumero(c.inversores)} personas). Mínimo para cobrar: {formatoMoneda(c.minimo, moneda)}. Termina el {fechaDeSemana(p, c.fin)}.</p>
        <Progreso valor={c.meta > 0 ? c.recaudado / c.meta : 0} color={c.recaudado >= c.minimo ? 'var(--estado-bien)' : undefined} />
        <p className="secundario muychico">Ofrecés el {formatoPorcentaje(c.fraccion, 1)} si llegás a la meta (menos si juntás menos). La plataforma cobra {formatoPorcentaje(0.07, 0)} de lo recaudado.</p>
      </div>
    );
  }
  return (
    <div className="tarjeta pila">
      <h2><Termino id="crowdfunding">Crowdfunding de acciones</Termino></h2>
      <p className="secundario chico">Vendés una parte chica de la empresa a mucha gente por internet. Funciona mejor si tu marca es conocida y tenés clientes fieles. Dura 6 semanas; si no llegás al 60% de la meta, no se cobra nada (y la preparación ya la pagaste).</p>
      <div className="grilla tres">
        <label className="campo"><span>Plataforma</span>
          <select value={plataformaId} onChange={(ev) => setPlataformaId(ev.target.value)}>
            {plataformas.map((x) => <option key={x.id} value={x.id}>{x.nombre} ({formatoMoneda(deUSD(p, e.pais, x.chequeUSD[0]), moneda)} a {formatoMoneda(deUSD(p, e.pais, x.chequeUSD[1]), moneda)})</option>)}
          </select>
        </label>
        <label className="campo"><span>Meta</span><CampoMoneda valor={meta} moneda={moneda} onCambio={setMeta} /></label>
        <label className="campo"><span>Ofrecés: {formatoPorcentaje(fraccion, 1)}</span><input type="range" min={0.01} max={0.25} step={0.005} value={fraccion} onChange={(ev) => setFraccion(Number(ev.target.value))} /></label>
      </div>
      {at && (
        <p className="chico">Valuación implícita: {formatoMoneda(Math.round(meta / fraccion), moneda)} después de la plata · Qué tan atractiva es: <Valor texto={`${formatoNumero(at.valor * 100, 0)}/100`} titulo="Atractivo de la campaña" pasos={at.pasos} termino="crowdfunding" /></p>
      )}
      <div><button className="boton" disabled={!plat || meta <= 0} onClick={() => financiar({ tipo: 'crowdfunding', plataformaId, meta, fraccion })}>Lanzar la campaña</button></div>
    </div>
  );
}

function DeudaVenture({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciamiento(e);
  const moneda = monedaDe(e.pais);
  const of = ofertaDeudaVenture(p, e);
  const [monto, setMonto] = useState<Centavos>(0);
  return (
    <div className="tarjeta pila">
      <h2><Termino id="ventureDebt">Deuda para startups</Termino></h2>
      {of.disponible ? (
        <>
          <p className="chico">{of.prestamista} te presta hasta <b>{formatoMoneda(of.maximo, moneda)}</b> al {formatoPorcentaje(of.tasaAnual, 1)} anual, a {of.plazoMeses} meses, con <Termino id="warrants">warrants</Termino>.</p>
          <ol className="pasos chico" style={{ paddingLeft: 18, margin: 0 }}>{of.pasos.map((x, i) => <li key={i}>{x}</li>)}</ol>
          <label className="campo"><span>Cuánto</span><CampoMoneda valor={monto} moneda={moneda} onCambio={(v) => setMonto(Math.min(v, of.maximo))} /></label>
          <div><button className="boton" disabled={monto <= 0} onClick={() => financiar({ tipo: 'deudaVenture', monto })}>Pedir el préstamo</button></div>
        </>
      ) : (
        <p className="secundario chico">{of.motivo}</p>
      )}
    </div>
  );
}

function Puente({ e }: { e: Empresa }) {
  const financiar = useFinanciamiento(e);
  const moneda = monedaDe(e.pais);
  const [monto, setMonto] = useState<Centavos>(0);
  const conFondos = e.financiamiento.series.some((s) => s.inversorLider);
  return (
    <div className="tarjeta pila">
      <h2><Termino id="puente">Ronda puente</Termino></h2>
      <p className="secundario chico">Si se te acaba la caja antes de la próxima ronda, les podés pedir a tus fondos una nota convertible con 20% de descuento (hasta el 25% de la última ronda). Si la confianza del directorio es baja, ponen menos o a un tope más bajo, y te puede costar una ronda a la baja más adelante.</p>
      {conFondos ? (
        <>
          <label className="campo"><span>Cuánto</span><CampoMoneda valor={monto} moneda={moneda} onCambio={setMonto} /></label>
          <div><button className="boton" disabled={monto <= 0} onClick={() => financiar({ tipo: 'puente', monto })}>Pedirles el puente</button></div>
        </>
      ) : (
        <p className="secundario chico">Todavía no tenés fondos como socios.</p>
      )}
    </div>
  );
}

function Sociedad({ e }: { e: Empresa }) {
  const financiar = useFinanciamiento(e);
  const { partida: p } = useJuego();
  const dp = PAISES[e.pais];
  const actual = dp.sociedades.find((s) => s.id === e.sociedad);
  const aptas = dp.sociedades.filter((s) => s.aptaFondos && s.id !== e.sociedad);
  const cambio = e.cambioSociedad;
  return (
    <div className="tarjeta pila">
      <h2><Termino id="sociedad">Tipo de sociedad</Termino></h2>
      <p className="chico">Hoy: <b>{actual?.nombre ?? e.sociedad}</b>{actual?.aptaFondos ? ' (la aceptan los fondos)' : ' (muchos fondos no invierten en este tipo de sociedad)'}{e.delaware ? ' · con sociedad en Delaware' : ''}.</p>
      {cambio ? (
        <p className="nota chico">Hay un trámite en curso: {cambio.delaware ? 'sociedad en Delaware' : `pasar a ${dp.sociedades.find((s) => s.id === cambio.hacia)?.nombre}`}. Listo el {fechaDeSemana(p, cambio.listo)}.</p>
      ) : (
        <div className="fila">
          {aptas.map((s) => <button key={s.id} className="boton chico" onClick={() => financiar({ tipo: 'sociedad', sociedad: s.id, delaware: false })}>Pasar a {s.nombre}</button>)}
          {e.pais !== 'US' && !e.delaware && (
            <button className="boton chico" onClick={() => financiar({ tipo: 'sociedad', sociedad: e.sociedad, delaware: true })}>Armar una sociedad en Delaware</button>
          )}
        </div>
      )}
      {e.pais !== 'US' && <p className="secundario muychico">Los fondos de EE. UU. que invierten en {dp.nombre} piden una <Termino id="delaware">sociedad en Delaware</Termino> dueña de tu empresa: unos US$ 25.000 de abogados y US$ 900 por mes.</p>}
    </div>
  );
}
