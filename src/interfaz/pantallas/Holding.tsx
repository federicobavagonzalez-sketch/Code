// Holding: todas tus empresas, cuánto valen y tu parte; dejar la que manejás en manos de un gerente y fijarle el rumbo.

import { useState } from 'react';
import { aMonedaFundador } from '../../motor/bolsa/cartera';
import { estadoResultados, sumarMovimientos } from '../../motor/contabilidad/libro';
import { monedaDe, RUBROS } from '../../motor/contexto';
import { candidatosGerente, ofertaCompra, parteAcciones, PRESUPUESTO, TEXTO_ESTILO, type RumboGerencia } from '../../motor/empresa/holding';
import { parteFundador } from '../../motor/financiamiento/waterfall';
import { fecha, textoFecha } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoMonedaCorto, formatoPorcentaje, redondear } from '../../motor/nucleo/dinero';
import { valuacion, type AccionHolding } from '../../motor/simulacion';
import type { Empresa, GerenteHolding, OfertaRecibida } from '../../motor/tipos';
import { ofertasRecibidas } from '../../motor/adquisiciones/venta';
import { CampoMoneda, Segmentado } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { etiquetaMes } from '../componentes/historia';
import { useJuego } from '../juego';
import { costoFusion, motivoNoFusion } from '../../motor/adquisiciones/integracion';

const RUMBO_INICIAL: RumboGerencia = { objetivo: 'equilibrio', presupuesto: 'normal', riesgo: 'medio', reparto: 0.3 };

export function Holding() {
  const { partida: p } = useJuego();
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const vivas = p.empresas.filter((e) => e.estado === 'operando' || e.estado === 'sinVos');
  const tuya = (e: Empresa) => {
    const v = e.estado === 'sinVos' ? e.externa?.valor ?? 0 : valuacion(p, e).valor;
    return aMonedaFundador(p, e.pais, parteFundador(e, v, p.semana));
  };
  const total = vivas.reduce((t, e) => t + tuya(e), 0);
  const manejada = p.empresas.find((e) => e.estado === 'operando');
  const delegadas = vivas.filter((e) => e.estado === 'sinVos' && e.gerencia);
  const otras = vivas.filter((e) => e.estado === 'sinVos' && !e.gerencia);
  const recibidas = ofertasRecibidas(p).slice(-12).reverse();

  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div>
          <h1>Tu holding</h1>
          <p className="secundario">Todas tus empresas. Podés manejar una vos y dejar las demás en manos de gerentes: les fijás el rumbo y la calidad del gerente importa. Así podés fundar otra sin soltar la que ya tenés.</p>
        </div>
      </div>

      <div className="tarjeta">
        <div className="kpi-principal">
          <div className="k"><span className="etq">Tu parte de todas</span><span className="val">{formatoMoneda(total, moneda)}</span></div>
          <div className="k"><span className="etq">La manejás vos</span><span className="val">{manejada ? manejada.nombre : 'Ninguna'}</span></div>
          <div className="k"><span className="etq">Con gerente</span><span className="val">{delegadas.length}</span></div>
          {otras.length > 0 && <div className="k"><span className="etq">Solo accionista</span><span className="val">{otras.length}</span></div>}
        </div>
      </div>

      {manejada ? <Delegar e={manejada} /> : (
        <div className="tarjeta"><p className="secundario">No estás manejando ninguna empresa. Podés fundar otra desde "Empezar".</p></div>
      )}

      {delegadas.map((e) => <TarjetaDelegada key={e.id} e={e} tuya={tuya(e)} />)}

      {otras.length > 0 && (
        <div className="tarjeta">
          <h2>Donde sos accionista</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Empresa</th><th>Por qué</th><th className="n">Vale</th><th className="n">Tu parte</th></tr></thead>
              <tbody>
                {otras.map((e) => (
                  <tr key={e.id}>
                    <td className="fuerte">{e.nombre}<div className="muychico secundario">{RUBROS[e.rubro].nombre}</div></td>
                    <td className="chico">{e.motivoFin}</td>
                    <td className="n">{formatoMoneda(e.externa?.valor ?? 0, monedaDe(e.pais))}</td>
                    <td className="n">{formatoMoneda(tuya(e), moneda)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {recibidas.length > 0 && (
        <div className="tarjeta">
          <h2>Ofertas que te hicieron</h2>
          <p className="secundario chico">Magnates y empresas que quisieron comprarte (toda la empresa, una parte o solo el equipo). Las que están por contestar, en Noticias y decisiones.</p>
          <div className="tabla-cont">
            <table className="tabla tabla-ofertas">
              <thead><tr><th>Cuándo</th><th>Empresa</th><th>Quién</th><th>Qué</th><th className="n">Precio</th><th>Cómo terminó</th></tr></thead>
              <tbody>
                {recibidas.map((o) => {
                  const e = p.empresas.find((y) => y.id === o.empresaId);
                  const m = monedaDe(e?.pais ?? f.pais);
                  return (
                    <tr key={o.id}>
                      <td>{textoFecha(fecha(o.semana, p.anioInicio))}</td>
                      <td className="fuerte">{o.nombreEmpresa}</td>
                      <td>{o.comprador}<div className="muychico secundario solo-movil">{o.nombreEmpresa}</div></td>
                      <td>{TIPO_OFERTA[o.tipo]}{o.tipo === 'parcial' && o.parte ? ` (${formatoPorcentaje(o.parte, 0)})` : ''}</td>
                      <td className="n">{formatoMonedaCorto(o.tipo === 'parcial' ? redondear(o.precio * (o.parte ?? 0)) : o.precio, m)}</td>
                      <td>{RESULTADO_OFERTA[o.resultado === 'pendiente' && !p.pendientes.some((x) => x.datos.ofertaId === o.id) ? 'retirada' : o.resultado]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

const TIPO_OFERTA: Record<OfertaRecibida['tipo'], string> = { total: 'Toda la empresa', parcial: 'Una parte', equipo: 'Solo el equipo', hostil: 'Oferta hostil' };
const RESULTADO_OFERTA: Record<OfertaRecibida['resultado'], string> = { pendiente: 'Por contestar', aceptada: 'Vendiste', rechazada: 'La rechazaste', retirada: 'La retiraron', vendida: 'Vendiste', fracaso: 'Fracasó', caballero: 'Vendiste a un comprador amigo', noAprobaron: 'Los inversores no aprobaron' };

function Rumbo({ rumbo, onCambio }: { rumbo: RumboGerencia; onCambio: (r: RumboGerencia) => void }) {
  return (
    <div className="grilla dos" style={{ gap: 10 }}>
      <div className="campo"><span>Objetivo</span>
        <Segmentado<RumboGerencia['objetivo']> etiqueta="Objetivo" opciones={[{ id: 'crecer', nombre: 'Crecer' }, { id: 'equilibrio', nombre: 'Equilibrio' }, { id: 'ganancias', nombre: 'Ganar plata' }]} valor={rumbo.objetivo} onCambio={(v) => onCambio({ ...rumbo, objetivo: v })} />
      </div>
      <div className="campo"><span>Presupuesto para crecer (por año)</span>
        <Segmentado<RumboGerencia['presupuesto']> etiqueta="Presupuesto" opciones={(['chico', 'normal', 'grande'] as const).map((x) => ({ id: x, nombre: `${x[0].toUpperCase()}${x.slice(1)} (${formatoPorcentaje(PRESUPUESTO[x], 0)})` }))} valor={rumbo.presupuesto} onCambio={(v) => onCambio({ ...rumbo, presupuesto: v })} />
      </div>
      <div className="campo"><span>Riesgo</span>
        <Segmentado<RumboGerencia['riesgo']> etiqueta="Riesgo" opciones={[{ id: 'bajo', nombre: 'Bajo' }, { id: 'medio', nombre: 'Medio' }, { id: 'alto', nombre: 'Alto' }]} valor={rumbo.riesgo} onCambio={(v) => onCambio({ ...rumbo, riesgo: v })} />
      </div>
      <div className="campo"><span>Dividendos: qué parte de lo que sobra repartir</span>
        <Segmentado<string> etiqueta="Dividendos" opciones={['0', '0.3', '0.6', '0.9'].map((x) => ({ id: x, nombre: formatoPorcentaje(Number(x), 0) }))} valor={String(rumbo.reparto)} onCambio={(v) => onCambio({ ...rumbo, reparto: Number(v) })} />
      </div>
      <p className="chico secundario" style={{ gridColumn: '1 / -1', margin: 0 }}>
        Más presupuesto hace crecer más pero baja el margen (y rinde más con un buen gerente). Riesgo alto: puede salir muy bien o muy mal. Los dividendos salen de la caja que sobra por encima de una reserva (un cuarto de lo que vende en un año) y te llegan cada trimestre.
      </p>
    </div>
  );
}

function FichaGerente({ g, moneda, ventas }: { g: GerenteHolding; moneda: 'ARS' | 'USD'; ventas: number }) {
  const caro = ventas > 0 && g.sueldoAnual / ventas > 0.1;
  return (
    <div className="chico pila" style={{ gap: 2 }}>
      <div className="fuerte">{g.nombre}, {g.edad} años</div>
      <div>Habilidad <b>{g.habilidad}</b>/100 · {g.estilo}</div>
      <div className="secundario">{TEXTO_ESTILO[g.estilo]} {g.trayectoria}</div>
      <div>Sueldo: {formatoMoneda(g.sueldoAnual, moneda)} por año{caro && <span className="neg"> · {formatoPorcentaje(g.sueldoAnual / ventas, 0)} de lo que vende la empresa</span>}</div>
    </div>
  );
}

function Delegar({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const [abierto, setAbierto] = useState(false);
  const [elegido, setElegido] = useState(1);
  const [rumbo, setRumbo] = useState<RumboGerencia>(RUMBO_INICIAL);
  const moneda = monedaDe(e.pais);
  const cands = candidatosGerente(p, e);
  const ult = e.historial.slice(-3);
  const ventas = ult.length > 0 ? redondear((estadoResultados(sumarMovimientos(ult)).ventas * 12) / ult.length) : 0;
  return (
    <div className="tarjeta pila">
      <h2>La que manejás vos: {e.nombre}</h2>
      {!abierto ? (
        <>
          <p className="chico">Si la dejás en manos de un gerente general, sigue siendo tuya (con tu misma parte) pero ya no la manejás semana a semana: la seguís una vez por mes desde acá y le fijás el rumbo. Dejás de cobrar tu sueldo de gerente. <b>Es para siempre</b>: no se puede volver a manejarla vos.</p>
          <button className="boton" style={{ alignSelf: 'flex-start' }} onClick={() => setAbierto(true)}>Buscar un gerente general</button>
        </>
      ) : (
        <>
          <p className="chico secundario">Candidatos que trajo la consultora (cambian cada trimestre). La búsqueda cuesta dos meses de sueldo del elegido; la paga la empresa.</p>
          <div className="grilla tres">
            {cands.map((g, i) => (
              <button key={i} className={`opcion ${elegido === i ? 'activo' : ''}`} style={{ textAlign: 'left' }} onClick={() => setElegido(i)}>
                <FichaGerente g={g} moneda={moneda} ventas={ventas} />
              </button>
            ))}
          </div>
          <Rumbo rumbo={rumbo} onCambio={setRumbo} />
          <div className="fila" style={{ gap: 8 }}>
            <button className="boton primario" onClick={() => hacer({ tipo: 'holding', empresaId: e.id, accion: { tipo: 'delegar', candidato: elegido, ...rumbo } as AccionHolding })}>Dejarla a cargo de {cands[elegido].nombre}</button>
            <button className="boton" onClick={() => setAbierto(false)}>Cancelar</button>
          </div>
        </>
      )}
    </div>
  );
}

function TarjetaDelegada({ e, tuya }: { e: Empresa; tuya: number }) {
  const { partida: p, hacer } = useJuego();
  const g = e.gerencia!;
  const x = e.externa!;
  const moneda = monedaDe(e.pais);
  const monedaTuya = monedaDe(p.fundador.pais);
  const [rumbo, setRumbo] = useState<RumboGerencia>({ objetivo: g.objetivo, presupuesto: g.presupuesto, riesgo: g.riesgo, reparto: g.reparto });
  const [panel, setPanel] = useState<'nada' | 'rumbo' | 'gerente' | 'aportar' | 'fusionar'>('nada');
  const [aporte, setAporte] = useState(0);
  const [cand, setCand] = useState(1);
  const accion = (a: AccionHolding) => hacer({ tipo: 'holding', empresaId: e.id, accion: a });
  const otras = p.empresas.filter((o) => o.id !== e.id && o.estado === 'sinVos' && o.gerencia);
  const cambio = g.inicio.valor > 0 ? x.valor / g.inicio.valor - 1 : 0;
  const h = x.historial.slice(-60);
  const controlas = parteAcciones(e) >= 0.5;
  const cambiado = rumbo.objetivo !== g.objetivo || rumbo.presupuesto !== g.presupuesto || rumbo.riesgo !== g.riesgo || rumbo.reparto !== g.reparto;
  return (
    <div className="tarjeta pila">
      <div className="fila" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ margin: 0 }}>{e.nombre}</h2>
          <span className="chico secundario">{RUBROS[e.rubro].nombre} · gerente: {g.gerente.nombre} (habilidad {g.gerente.habilidad}, {g.gerente.estilo}) desde {textoFecha(fecha(g.gerente.desde, p.anioInicio))}</span>
        </div>
        <span className="etiqueta-etapa">{{ crecer: 'Crecer', equilibrio: 'Equilibrio', ganancias: 'Ganar plata' }[g.objetivo]} · riesgo {g.riesgo}</span>
      </div>
      <div className="kpi-principal">
        <div className="k"><span className="etq">Vale</span><span className="val">{formatoMoneda(x.valor, moneda)}</span><span className={`chico ${cambio < 0 ? 'neg' : 'pos'}`}>{cambio >= 0 ? '+' : ''}{formatoPorcentaje(cambio, 0)} con este gerente</span>{x.compra && <span className="chico secundario">La pagaste {formatoMonedaCorto(x.compra.precio, moneda)}</span>}</div>
        <div className="k"><span className="etq">Tu parte</span><span className="val">{formatoMoneda(tuya, monedaTuya)}</span><span className="chico secundario">{formatoPorcentaje(parteAcciones(e), 0)} de las acciones</span></div>
        <div className="k"><span className="etq">Vende por año</span><span className="val">{formatoMoneda(x.ventasAnuales, moneda)}</span><span className={`chico ${x.crecimiento < 0 ? 'neg' : 'secundario'}`}>{x.crecimiento >= 0 ? '+' : ''}{formatoPorcentaje(x.crecimiento, 0)} por año</span></div>
        <div className="k"><span className="etq">Margen</span><span className={`val ${x.margen < 0 ? 'neg' : ''}`}>{formatoPorcentaje(x.margen, 0)}</span><span className="chico secundario">Caja: {formatoMonedaCorto(x.caja, moneda)}{x.deuda ? ` · Deuda: ${formatoMonedaCorto(x.deuda, moneda)}` : ''}</span></div>
        <div className="k"><span className="etq">Dividendos para vos</span><span className="val">{formatoMoneda(g.dividendosCobrados, moneda)}</span><span className="chico secundario">{x.compra ? 'Desde que la compraste' : 'Desde que la delegaste'}</span></div>
      </div>
      {h.length > 2 && <div style={{ marginTop: 16 }}><GraficoLineas titulo="Lo que vale" sinCero alto={160} etiquetas={h.map((y) => etiquetaMes(fecha(y.semana, p.anioInicio)))} series={[{ id: 'v', nombre: 'Valor', valores: h.map((y) => y.valor / 100) }]} formato={(v) => formatoMonedaCorto(v * 100, moneda)} /></div>}
      <div className="fila" style={{ gap: 8 }}>
        <button className={`boton ${panel === 'rumbo' ? 'primario' : ''}`} onClick={() => setPanel(panel === 'rumbo' ? 'nada' : 'rumbo')}>Cambiar el rumbo</button>
        <button className={`boton ${panel === 'gerente' ? 'primario' : ''}`} onClick={() => setPanel(panel === 'gerente' ? 'nada' : 'gerente')}>Cambiar de gerente</button>
        <button className={`boton ${panel === 'aportar' ? 'primario' : ''}`} onClick={() => setPanel(panel === 'aportar' ? 'nada' : 'aportar')}>Poner plata</button>
        {otras.length > 0 && <button className={`boton ${panel === 'fusionar' ? 'primario' : ''}`} onClick={() => setPanel(panel === 'fusionar' ? 'nada' : 'fusionar')}>Fusionar con otra</button>}
        {!e.financiamiento.cotizacion && controlas && <button className="boton" onClick={() => { if (window.confirm(`¿Vender ${e.nombre} por unos ${formatoMoneda(ofertaCompra(p, e), moneda)}? Cobrás según tu parte y las preferencias de los inversores.`)) accion({ tipo: 'vender' }); }}>Vender la empresa</button>}
      </div>
      {panel === 'rumbo' && (
        <div className="pila">
          <Rumbo rumbo={rumbo} onCambio={setRumbo} />
          <button className="boton primario" style={{ alignSelf: 'flex-start' }} disabled={!cambiado} onClick={() => { accion({ tipo: 'rumbo', ...rumbo }); setPanel('nada'); }}>Pasarle el nuevo rumbo</button>
        </div>
      )}
      {panel === 'gerente' && (
        <div className="pila">
          <p className="chico secundario">Echar al gerente cuesta medio año de su sueldo, más la búsqueda del nuevo; el cambio frena un poco a la empresa.</p>
          <div className="grilla tres">
            {candidatosGerente(p, e).map((c, i) => (
              <button key={i} className={`opcion ${cand === i ? 'activo' : ''}`} style={{ textAlign: 'left' }} onClick={() => setCand(i)}>
                <FichaGerente g={c} moneda={moneda} ventas={x.ventasAnuales} />
              </button>
            ))}
          </div>
          <button className="boton primario" style={{ alignSelf: 'flex-start' }} onClick={() => { accion({ tipo: 'cambiarGerente', candidato: cand }); setPanel('nada'); }}>Contratar y reemplazar</button>
        </div>
      )}
      {panel === 'fusionar' && (
        <div className="pila">
          <p className="chico secundario">Se suma la otra empresa a esta: ventas, caja y deuda juntas, con {g.gerente.nombre} a cargo. Ahorran costos (oficinas, compras, administración), pero juntarlas cuesta plata y a veces las culturas chocan y por un tiempo crece y gana menos. Solo entre empresas del mismo sector y país, y que sean 100% tuyas.</p>
          {otras.map((o) => {
            const motivo = motivoNoFusion(p, e, o);
            return (
              <div key={o.id} className="fila" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <span><b>{o.nombre}</b> <span className="secundario chico">· {RUBROS[o.rubro].nombre}{motivo ? ` · ${motivo}` : ` · cuesta ${formatoMonedaCorto(costoFusion(e, o), moneda)}`}</span></span>
                <button className="boton chico" disabled={!!motivo} onClick={() => { if (window.confirm(`¿Fusionar ${o.nombre} dentro de ${e.nombre}? No se puede deshacer.`)) { hacer({ tipo: 'comprarEmpresa', accion: { tipo: 'fusionar', empresaId: e.id, conId: o.id } }); setPanel('nada'); } }}>Fusionar</button>
              </div>
            );
          })}
        </div>
      )}
      {panel === 'aportar' && (
        <div className="fila" style={{ gap: 10, alignItems: 'flex-end' }}>
          <label className="campo"><span>Monto (de tu bolsillo)</span><CampoMoneda valor={aporte} moneda={monedaTuya} onCambio={setAporte} etiqueta="Monto a poner" /></label>
          <button className="boton primario" disabled={aporte <= 0 || aporte > p.fundador.caja} onClick={() => { accion({ tipo: 'aportar', monto: aporte }); setPanel('nada'); }}>Poner en la empresa</button>
        </div>
      )}
    </div>
  );
}
