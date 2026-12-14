// Vos: tu plata personal (separada de la empresa), tu trabajo, tus habilidades, tus logros y la
// economía de tu país.

import { LOGROS } from '../../datos/logros';
import { PAISES } from '../../datos/paises';
import { TRASFONDOS } from '../../datos/trasfondos';
import { fechaDe, monedaDe, RUBROS } from '../../motor/contexto';
import { costoDeVidaHoy, edadFundador, tasaDeudaPersonal, trabajoPosible } from '../../motor/fundador';
import { textoFase } from '../../motor/mundo/economia';
import { indiceDesdeElInicio } from '../../motor/mundo/moneda';
import { anioTecnologia, tecnologiaLlego } from '../../motor/mundo/tecnologias';
import { TECNOLOGIAS } from '../../datos/tecnologias';
import { fecha, textoFecha } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import { parteFundador } from '../../motor/financiamiento/waterfall';
import { balancePersonal } from '../../motor/patrimonio/inversiones';
import { patrimonioEnEmpresas, valuacion } from '../../motor/simulacion';
import { Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { etiquetaMes } from '../componentes/historia';
import { useJuego } from '../juego';

const HABILIDADES: Record<string, string> = { tecnica: 'Técnica', ventas: 'Ventas', gestion: 'Gestión', finanzas: 'Finanzas', liderazgo: 'Liderazgo' };

export function Vos() {
  const { partida: p, empresa: e, hacer, ir } = useJuego();
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const enEmpresas = patrimonioEnEmpresas(p);
  const balance = balancePersonal(p);
  const patrimonio = balance.neto;
  const otros = balance.totalActivos - Math.max(0, f.caja) - enEmpresas;
  const m = f.mesAnterior;
  const t = TRASFONDOS.find((x) => x.id === f.trasfondo);
  const pais = p.mundo.paises[f.pais];
  const dp = PAISES[f.pais];
  const hist = f.historial.slice(-60);
  const sinVos = p.empresas.filter((x) => x.estado === 'sinVos' && x.externa);
  const posible = !e && !f.trabajo ? trabajoPosible(p) : null;
  const cajaFinal = m.cajaInicial + m.sueldoNeto + m.dividendosNetos - m.costoDeVida - m.intereses + m.otros + (m.inversiones ?? 0) + (m.rentas ?? 0) + (m.prestamos ?? 0) + (m.lujos ?? 0);

  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div>
          <h1>{f.nombre}</h1>
          <p className="secundario">{edadFundador(p)} años · {dp.nombre} · {t?.nombre} · {f.empresasFundadas} {f.empresasFundadas === 1 ? 'empresa fundada' : 'empresas fundadas'}{f.quiebras > 0 ? ` · ${f.quiebras} quiebra${f.quiebras > 1 ? 's' : ''}` : ''}</p>
        </div>
      </div>

      <div className="tarjeta">
        <div className="kpi-principal">
          <div className="k"><span className="etq">Tu plata</span><span className="val">{formatoMoneda(f.caja, moneda)}</span></div>
          <div className="k"><span className="etq">Tus deudas</span><span className={`val ${f.deuda > 0 ? 'neg' : ''}`}>{formatoMoneda(f.deuda, moneda)}</span>{f.deuda > 0 && <span className="chico secundario">Pagan {formatoPorcentaje(tasaDeudaPersonal(p), 0)} anual</span>}</div>
          <div className="k">
            <span className="etq">Tu parte en empresas</span>
            <span className="val">{formatoMoneda(enEmpresas, moneda)}</span>
          </div>
          {otros > 0 && (
            <div className="k">
              <span className="etq">Tus inversiones</span>
              <span className="val">{formatoMoneda(otros, moneda)}</span>
              <button className="enlace chico" onClick={() => ir('patrimonio')}>Ver patrimonio</button>
            </div>
          )}
          <div className="k">
            <span className="etq">Tu patrimonio</span>
            <span className="val">
              <Valor
                texto={formatoMoneda(patrimonio, moneda)}
                titulo="Tu patrimonio"
                pasos={balance.pasos}
                termino="patrimonioNeto"
              />
            </span>
          </div>
          <div className="k">
            <span className="etq">Costo de vida por mes</span>
            <span className="val">{formatoMoneda(costoDeVidaHoy(p), moneda)}</span>
            {(p.fundador.nivelDeVida ?? 1) < 0.999 && (
              <span className="chico secundario">Recortado al {Math.round((p.fundador.nivelDeVida ?? 1) * 100)}% por las deudas</span>
            )}
          </div>
        </div>
        <p className="secundario chico" style={{ marginTop: 10 }}>Tu plata y la de tu empresa están separadas: la empresa solo te paga con tu sueldo o con dividendos.</p>
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <h2>Tu bolsillo el mes pasado</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <tbody>
                <tr><td>Al empezar el mes</td><td className="n">{formatoMoneda(m.cajaInicial, moneda)}</td></tr>
                <tr><td>+ Sueldo (después de impuestos)</td><td className="n">{formatoMoneda(m.sueldoNeto, moneda)}</td></tr>
                <tr><td>+ Dividendos</td><td className="n">{formatoMoneda(m.dividendosNetos, moneda)}</td></tr>
                <tr><td>− Costo de vida</td><td className="n neg">{formatoMoneda(-m.costoDeVida, moneda)}</td></tr>
                <tr><td>− Intereses de deudas (o + rendimiento de ahorros)</td><td className={`n ${m.intereses > 0 ? 'neg' : ''}`}>{formatoMoneda(-m.intereses, moneda)}</td></tr>
                {(m.inversiones ?? 0) !== 0 && <tr><td>± Compras y ventas de acciones, inversiones y bienes</td><td className={`n ${(m.inversiones ?? 0) < 0 ? 'neg' : ''}`}>{formatoMoneda(m.inversiones ?? 0, moneda)}</td></tr>}
                {(m.rentas ?? 0) !== 0 && <tr><td>± Intereses de plazos fijos y bonos, alquileres, comisiones de tu fondo</td><td className={`n ${(m.rentas ?? 0) < 0 ? 'neg' : ''}`}>{formatoMoneda(m.rentas ?? 0, moneda)}</td></tr>}
                {(m.prestamos ?? 0) !== 0 && <tr><td>± Préstamo con tus acciones</td><td className={`n ${(m.prestamos ?? 0) < 0 ? 'neg' : ''}`}>{formatoMoneda(m.prestamos ?? 0, moneda)}</td></tr>}
                {(m.lujos ?? 0) !== 0 && <tr><td>± Mantenimiento de tus lujos{(p.fundador.lujos ?? []).some((x) => x.temporada !== undefined) ? ' y tu equipo' : ''}</td><td className={`n ${(m.lujos ?? 0) < 0 ? 'neg' : ''}`}>{formatoMoneda(m.lujos ?? 0, moneda)}</td></tr>}
                <tr><td>± Otros (aportes, pagos de deudas, garantías)</td><td className={`n ${m.otros < 0 ? 'neg' : ''}`}>{formatoMoneda(m.otros, moneda)}</td></tr>
                <tr className="total"><td>Al terminar el mes</td><td className="n">{formatoMoneda(cajaFinal, moneda)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Tu patrimonio"
            etiquetas={hist.map((h) => etiquetaMes(fecha(h.semana, p.anioInicio)))}
            series={[{ id: 'p', nombre: 'Patrimonio', valores: hist.map((h) => h.patrimonio / 100) }]}
            formato={(v) => formatoMonedaCorto(v * 100, moneda)}
          />
        </div>
      </div>

      {!e && (
        <div className="tarjeta pila">
          <h2>Trabajo</h2>
          {f.trabajo ? (
            <>
              <p>Trabajás en <b>{f.trabajo.puesto.toLowerCase()}</b>. Sueldo bruto: {formatoMoneda(Math.round(f.trabajo.sueldoBase * pais.indicePrecios), moneda)} por mes.</p>
              <button className="boton" onClick={() => hacer({ tipo: 'dejarTrabajo' })}>Dejar el trabajo</button>
            </>
          ) : (
            <>
              <p className="secundario">Mientras no tengas una empresa, podés trabajar en relación de dependencia para juntar plata. {posible && <>Con tus habilidades conseguís un puesto de <b>{posible.puesto.toLowerCase()}</b> por {formatoMoneda(Math.round(posible.sueldoBase * pais.indicePrecios), moneda)} brutos por mes.</>}</p>
              <button className="boton primario" onClick={() => hacer({ tipo: 'buscarTrabajo' })}>Buscar trabajo</button>
            </>
          )}
        </div>
      )}

      <div className="grilla dos">
        <div className="tarjeta">
          <h2>Lo que sabés</h2>
          <div className="pila" style={{ marginTop: 6 }}>
            {Object.entries(f.habilidades).map(([k, v]) => (
              <div className="habilidad" key={k}>
                <span>{HABILIDADES[k]}</span>
                <div className="progreso"><div style={{ width: `${v}%` }} /></div>
                <span className="num derecha">{formatoNumero(v, 0)}</span>
              </div>
            ))}
          </div>
          <p className="chico" style={{ marginTop: 10 }}>Reputación: <b>{formatoNumero(f.reputacion, 0)}/100</b> · relación con amigos y familia: <b>{formatoNumero(f.relacionAmigos, 0)}/100</b></p>
          <p className="chico">Contactos: inversores {f.contactos.inversores}, proveedores {f.contactos.proveedores}, talento {f.contactos.talento}</p>
        </div>
        <div className="tarjeta">
          <h2>La economía de {dp.nombre}</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <tbody>
                <tr><td><Termino id="ciclo">Momento económico</Termino></td><td className="n">{textoFase(pais.fase)}</td></tr>
                <tr><td><Termino id="inflacion">Inflación anual</Termino></td><td className="n">{formatoPorcentaje(pais.inflacionAnual, 1)}</td></tr>
                {f.pais !== 'US' && pais.nombreMoneda && <tr><td>Moneda</td><td className="n">{pais.nombreMoneda}</td></tr>}
                {f.pais !== 'US' && <tr><td><Termino id="tipoDeCambio">Dólar</Termino></td><td className="n">{formatoMoneda(Math.round(pais.tipoDeCambio * 100), moneda)}</td></tr>}
                <tr><td>Tasa de interés de referencia</td><td className="n">{formatoPorcentaje(pais.tasaBase, 1)}</td></tr>
                <tr><td>Precios desde que empezaste</td><td className="n">+{formatoPorcentaje(indiceDesdeElInicio(pais) - 1, 0)}</td></tr>
                {(pais.escalaMoneda ?? 1) > 1 && <tr><td><Termino id="cambioDeMoneda">Cambios de moneda</Termino></td><td className="n">{formatoNumero(pais.escalaMoneda ?? 1, 0)} pesos viejos = 1 de hoy</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="secundario muychico" style={{ marginTop: 6 }}>Hoy es {textoFecha(fechaDe(p))}.{p.mundo.historia ? ` La economía sigue la historia aproximada hasta ${p.mundo.historia.hasta}; después, nadie sabe.` : p.anioInicio < 2026 ? ' La economía es al azar desde que empezaste.' : ''}</p>
        </div>
      </div>

      {p.anioInicio < 2026 && (
        <div className="tarjeta">
          <h2>Tecnologías</h2>
          <p className="secundario chico">Cada tecnología nueva abre rubros y agranda (o achica) mercados. Las fechas son las de {dp.nombre}.</p>
          <div className="tabla-cont">
            <table className="tabla" style={{ marginTop: 6 }}>
              <tbody>
                {[...TECNOLOGIAS].sort((a, b) => anioTecnologia(a.id, f.pais) - anioTecnologia(b.id, f.pais)).map((t) => {
                  const llego = tecnologiaLlego(p, t.id, f.pais);
                  return (
                    <tr key={t.id} className={llego ? '' : 'secundario'}>
                      <td>{t.nombre}</td>
                      <td className="n">{anioTecnologia(t.id, f.pais)}</td>
                      <td className="n">{llego ? 'Ya llegó' : 'Todavía no'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="tarjeta">
        <h2>Logros ({p.logros.length} de {LOGROS.length})</h2>
        <div className="grilla auto" style={{ marginTop: 8 }}>
          {LOGROS.map((l) => {
            const ok = p.logros.find((x) => x.id === l.id);
            return (
              <div key={l.id} className={`nota ${ok ? 'exito' : ''}`} style={{ opacity: ok ? 1 : 0.65 }}>
                <div className="fuerte" style={{ color: 'var(--tinta)' }}>{ok ? '🏆' : '🔒'} {l.nombre}</div>
                <div className="muychico">{l.descripcion}</div>
                {ok && <div className="muychico">{textoFecha(fecha(ok.semana, p.anioInicio))}</div>}
              </div>
            );
          })}
        </div>
      </div>

      {sinVos.map((x) => {
        const ext = x.externa!;
        const mx = monedaDe(x.pais);
        const val = valuacion(p, x);
        const tuParte = parteFundador(x, val.valor, p.semana);
        const hist = ext.historial.slice(-60);
        return (
          <div key={x.id} className="tarjeta pila">
            <h2>{x.nombre}: sigue sin vos</h2>
            <p className="secundario chico">{x.motivoFin}. Ya no la manejás, pero seguís siendo accionista: si la venden, cobrás según la tabla de accionistas y las preferencias. Se actualiza una vez por mes.</p>
            <div className="grilla tres">
              <div className="nota"><div className="muychico">Vale hoy (estimado)</div><div className="fuerte num"><Valor texto={formatoMoneda(val.valor, mx)} titulo={`Valuación de ${x.nombre}`} pasos={val.pasos} termino="valuacion" /></div></div>
              <div className="nota"><div className="muychico">Lo que te tocaría si se vendiera a ese valor</div><div className="fuerte num">{formatoMoneda(tuParte, mx)}</div></div>
              <div className="nota"><div className="muychico">Ventas por año · crecimiento</div><div className="fuerte num">{formatoMonedaCorto(ext.ventasAnuales, mx)} · {formatoPorcentaje(ext.crecimiento, 0)}</div></div>
            </div>
            {hist.length > 1 && (
              <GraficoLineas
                titulo="Valor de la empresa"
                etiquetas={hist.map((h) => etiquetaMes(fecha(h.semana, p.anioInicio)))}
                series={[{ id: 'v', nombre: 'Valor', valores: hist.map((h) => h.valor / 100) }]}
                formato={(v) => formatoMonedaCorto(v * 100, mx)}
              />
            )}
          </div>
        );
      })}

      {p.empresas.length > 0 && (
        <div className="tarjeta">
          <h2>Tus empresas</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Empresa</th><th>Rubro</th><th>Desde</th><th>Estado</th></tr></thead>
              <tbody>
                {p.empresas.map((x) => (
                  <tr key={x.id}>
                    <td>{x.nombre}</td>
                    <td>{RUBROS[x.rubro].nombre}</td>
                    <td className="chico">{etiquetaMes(fecha(x.semanaFundacion, p.anioInicio))}</td>
                    <td>{x.estado === 'operando' ? 'Operando' : x.estado === 'sinVos' ? `Sigue sin vos (${x.motivoFin ?? ''})` : x.estado === 'quebrada' ? `Quebró (${etiquetaMes(fecha(x.semanaFin ?? 0, p.anioInicio))})` : x.estado === 'cerrada' ? `Cerrada (${etiquetaMes(fecha(x.semanaFin ?? 0, p.anioInicio))})` : `Vendida (${etiquetaMes(fecha(x.semanaFin ?? 0, p.anioInicio))})`}</td>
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
