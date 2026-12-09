// Finanzas: estado de resultados, balance, caja, préstamos, socios, dividendos, tu sueldo y el
// libro diario. Todo sale de la contabilidad de partida doble del motor.

import { useMemo, useState } from 'react';
import { PAISES } from '../../datos/paises';
import { fechaDe, monedaDe } from '../../motor/contexto';
import {
  CUENTAS_ACTIVO,
  CUENTAS_PASIVO,
  estadoResultados,
  NOMBRE_CUENTA,
  resultadoDelEjercicio,
  sumarMovimientos,
  totalActivo,
  totalPasivo,
  totalPatrimonio,
  type Cuenta,
} from '../../motor/contabilidad/libro';
import { evaluarAmigosFamilia, porcentajeFundador, tablaAccionistas, totalAcciones } from '../../motor/empresa/accionistas';
import { evaluarPrestamo, gananciasDistribuibles } from '../../motor/empresa/finanzas';
import { fecha, MESES, textoFecha } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import { valuacion } from '../../motor/simulacion';
import type { Empresa } from '../../motor/tipos';
import { CampoMoneda, Interruptor, Pestanas, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoBarras, GraficoLineas } from '../componentes/graficos';
import { aUnidades, resultadosDe, ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';
import { costoDeVidaPleno, sueldoBrutoParaVivir } from '../../motor/fundador';

type Pestana = 'resultados' | 'balance' | 'caja' | 'prestamos' | 'socios' | 'vos' | 'diario';

export function Finanzas() {
  const { empresa: e } = useJuego();
  const [pestana, setPestana] = useState<Pestana>('resultados');
  if (!e) return null;
  return (
    <div>
      <div className="titulo-pantalla">
        <div>
          <h1>Finanzas</h1>
          <p className="secundario">La plata de la empresa no es tuya: tiene sus propios libros. Tocá cualquier número subrayado para ver de dónde sale.</p>
        </div>
      </div>
      <Pestanas
        opciones={[
          { id: 'resultados', nombre: 'Resultados' },
          { id: 'balance', nombre: 'Balance' },
          { id: 'caja', nombre: 'Caja' },
          { id: 'prestamos', nombre: 'Préstamos' },
          { id: 'socios', nombre: 'Socios' },
          { id: 'vos', nombre: 'Tu sueldo y dividendos' },
          { id: 'diario', nombre: 'Libro diario' },
        ]}
        valor={pestana}
        onCambio={setPestana}
      />
      {pestana === 'resultados' && <Resultados e={e} />}
      {pestana === 'balance' && <Balance e={e} />}
      {pestana === 'caja' && <Caja e={e} />}
      {pestana === 'prestamos' && <Prestamos e={e} />}
      {pestana === 'socios' && <Socios e={e} />}
      {pestana === 'vos' && <SueldoYDividendos e={e} />}
      {pestana === 'diario' && <Diario e={e} />}
    </div>
  );
}

// ---------------- Resultados ----------------

type Periodo = 'mes' | 'trimestre' | 'anio' | 'ejercicio';

const LINEAS_COSTO: Cuenta[] = ['costoVentas', 'servidores', 'comisiones', 'impuestosVentas'];
const LINEAS_GASTO: Cuenta[] = ['sueldos', 'cargasSociales', 'alquileres', 'marketing', 'gastosGenerales', 'capacitacion', 'indemnizaciones', 'otrosGastos'];

function Resultados({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const moneda = monedaDe(e.pais);
  const [periodo, setPeriodo] = useState<Periodo>('mes');
  const f = fechaDe(p);
  const cierres = useMemo(() => {
    const h = e.historial;
    if (periodo === 'mes') return h.slice(-1);
    if (periodo === 'trimestre') return h.slice(-3);
    if (periodo === 'anio') return h.slice(-12);
    return h.filter((c) => c.anio === f.anio);
  }, [e.historial, periodo, f.anio]);
  const mov = sumarMovimientos(cierres);
  const er = estadoResultados(mov);
  const pct = (x: number) => (er.ventas > 0 ? formatoPorcentaje(x / er.ventas, 1) : '—');
  const fila = (nombre: string, monto: number, signo: 1 | -1, clase = '', termino?: string) => (
    <tr className={clase}>
      <td>{termino ? <Termino id={termino}>{nombre}</Termino> : nombre}</td>
      <td className={`n ${signo * monto < 0 ? 'neg' : ''}`}>{formatoMoneda(signo * monto, moneda)}</td>
      <td className="n secundario">{pct(monto)}</td>
    </tr>
  );
  const nombrePeriodo = cierres.length === 0 ? '' : cierres.length === 1 ? `${MESES[cierres[0].mes]} ${cierres[0].anio}` : `${MESES[cierres[0].mes]} ${cierres[0].anio} a ${MESES[cierres[cierres.length - 1].mes]} ${cierres[cierres.length - 1].anio}`;
  const { cierres: hist, etiquetas } = ultimosMeses(e, 36);
  const ers = resultadosDe(hist);

  return (
    <div className="pila">
      <div className="tarjeta">
        <div className="cabecera">
          <h2>Estado de resultados {nombrePeriodo && <span className="secundario chico">({nombrePeriodo})</span>}</h2>
          <Segmentado
            opciones={[{ id: 'mes', nombre: 'Último mes' }, { id: 'trimestre', nombre: '3 meses' }, { id: 'anio', nombre: '12 meses' }, { id: 'ejercicio', nombre: `Año ${f.anio}` }]}
            valor={periodo}
            onCambio={setPeriodo}
          />
        </div>
        {cierres.length === 0 ? (
          <p className="secundario">Todavía no cerró ningún mes. Avanzá hasta fin de mes.</p>
        ) : (
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Concepto</th><th className="n">Monto</th><th className="n">% de ventas</th></tr></thead>
              <tbody>
                {fila('Ventas', er.ventas, 1, 'sub', 'ventas')}
                {LINEAS_COSTO.map((c) => (mov[c] ?? 0) !== 0 ? <tr key={c}><td>&nbsp;&nbsp;{NOMBRE_CUENTA[c]}</td><td className="n neg">{formatoMoneda(-(mov[c] ?? 0), moneda)}</td><td className="n secundario">{pct(mov[c] ?? 0)}</td></tr> : null)}
                {fila('Margen bruto', er.margenBruto, 1, 'sub', 'margenBruto')}
                {LINEAS_GASTO.map((c) => (mov[c] ?? 0) !== 0 ? <tr key={c}><td>&nbsp;&nbsp;{NOMBRE_CUENTA[c]}</td><td className="n neg">{formatoMoneda(-(mov[c] ?? 0), moneda)}</td><td className="n secundario">{pct(mov[c] ?? 0)}</td></tr> : null)}
                {fila('EBITDA', er.ebitda, 1, 'sub', 'ebitda')}
                {er.amortizaciones !== 0 && <tr><td>&nbsp;&nbsp;<Termino id="amortizacion">Amortizaciones</Termino></td><td className="n neg">{formatoMoneda(-er.amortizaciones, moneda)}</td><td className="n secundario">{pct(er.amortizaciones)}</td></tr>}
                {er.intereses !== 0 && <tr><td>&nbsp;&nbsp;Intereses</td><td className="n neg">{formatoMoneda(-er.intereses, moneda)}</td><td className="n secundario">{pct(er.intereses)}</td></tr>}
                {er.otrosIngresos !== 0 && <tr><td>&nbsp;&nbsp;Otros ingresos</td><td className="n">{formatoMoneda(er.otrosIngresos, moneda)}</td><td className="n secundario">{pct(er.otrosIngresos)}</td></tr>}
                {fila('Resultado antes de impuestos', er.resultadoAntesImpuestos, 1)}
                {er.impuestos !== 0 && <tr><td>&nbsp;&nbsp;<Termino id="ganancias">Impuesto a las ganancias</Termino></td><td className="n neg">{formatoMoneda(-er.impuestos, moneda)}</td><td className="n secundario">{pct(er.impuestos)}</td></tr>}
                {fila('Resultado neto', er.resultadoNeto, 1, 'total', 'resultadoNeto')}
              </tbody>
            </table>
          </div>
        )}
        <p className="secundario muychico" style={{ marginTop: 8 }}>
          Ventas sin IVA. {PAISES[e.pais].impuestos.brutos > 0 ? <>Incluye <Termino id="brutos">ingresos brutos</Termino> ({formatoPorcentaje(PAISES[e.pais].impuestos.brutos, 1)} de las ventas). </> : null}
          El impuesto a las ganancias se calcula al cierre del año ({formatoPorcentaje(PAISES[e.pais].impuestos.ganancias, 0)}), descontando pérdidas de años anteriores ({formatoMoneda(e.quebrantos, moneda)} acumuladas).
        </p>
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Ventas y EBITDA por mes"
            etiquetas={etiquetas}
            series={[
              { id: 'v', nombre: 'Ventas', valores: ers.map((x) => aUnidades(x.ventas)) },
              { id: 'e', nombre: 'EBITDA', valores: ers.map((x) => aUnidades(x.ebitda)) },
            ]}
            formato={(v) => formatoMonedaCorto(v * 100, moneda)}
          />
        </div>
        <div className="tarjeta">
          <GraficoBarras
            titulo="Resultado neto por mes"
            nombre="Resultado"
            etiquetas={etiquetas}
            valores={ers.map((x) => aUnidades(x.resultadoNeto))}
            formato={(v) => formatoMonedaCorto(v * 100, moneda)}
          />
        </div>
      </div>
    </div>
  );
}

// ---------------- Balance ----------------

function Balance({ e }: { e: Empresa }) {
  const moneda = monedaDe(e.pais);
  const s = e.libro.saldos;
  const activo = totalActivo(e.libro);
  const pasivo = totalPasivo(e.libro);
  const patrimonio = totalPatrimonio(e.libro);
  return (
    <div className="pila">
      <div className="grilla dos">
        <div className="tarjeta">
          <h2>Lo que tiene (activo)</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <tbody>
                {CUENTAS_ACTIVO.map((c) => (s[c] !== 0 ? <tr key={c}><td>{NOMBRE_CUENTA[c]}</td><td className={`n ${s[c] < 0 ? 'neg' : ''}`}>{formatoMoneda(s[c], moneda)}</td></tr> : null))}
                <tr className="total"><td>Total activo</td><td className="n">{formatoMoneda(activo, moneda)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div className="tarjeta">
          <h2>Lo que debe (pasivo) y lo de los socios (patrimonio)</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <tbody>
                {CUENTAS_PASIVO.map((c) => (s[c] !== 0 ? <tr key={c}><td>{NOMBRE_CUENTA[c]}</td><td className="n">{formatoMoneda(-s[c], moneda)}</td></tr> : null))}
                <tr className="sub"><td>Total pasivo</td><td className="n">{formatoMoneda(pasivo, moneda)}</td></tr>
                <tr><td>Capital aportado</td><td className="n">{formatoMoneda(-s.capital, moneda)}</td></tr>
                <tr><td>Resultados de años anteriores</td><td className={`n ${-s.resultadosAcumulados < 0 ? 'neg' : ''}`}>{formatoMoneda(-s.resultadosAcumulados, moneda)}</td></tr>
                <tr><td>Resultado de este año</td><td className={`n ${resultadoDelEjercicio(e.libro) < 0 ? 'neg' : ''}`}>{formatoMoneda(resultadoDelEjercicio(e.libro), moneda)}</td></tr>
                <tr className="sub"><td><Termino id="patrimonio">Total patrimonio</Termino></td><td className={`n ${patrimonio < 0 ? 'neg' : ''}`}>{formatoMoneda(patrimonio, moneda)}</td></tr>
                <tr className="total"><td>Pasivo + patrimonio</td><td className="n">{formatoMoneda(pasivo + patrimonio, moneda)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <p className={`nota ${activo === pasivo + patrimonio ? 'exito' : 'peligro'}`}>
        {activo === pasivo + patrimonio ? '✓' : '✗'} <Termino id="balance">El balance cierra</Termino>: activo {formatoMoneda(activo, moneda)} = pasivo {formatoMoneda(pasivo, moneda)} + patrimonio {formatoMoneda(patrimonio, moneda)}. Se controla todas las semanas.
      </p>
      {e.bienes.length > 0 && (
        <div className="tarjeta">
          <h2>Bienes de uso</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Bien</th><th className="n">Costo</th><th className="n">Amortizado</th><th className="n">Valor en libros</th></tr></thead>
              <tbody>
                {e.bienes.map((b) => {
                  const am = Math.round((b.costo * Math.min(b.mesesUsados, b.vidaMeses)) / b.vidaMeses);
                  return (
                    <tr key={b.id}>
                      <td>{b.nombre}</td>
                      <td className="n">{formatoMoneda(b.costo, moneda)}</td>
                      <td className="n">{b.mesesUsados}/{b.vidaMeses} meses</td>
                      <td className="n">{formatoMoneda(b.costo - am, moneda)}</td>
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

// ---------------- Caja ----------------

function Caja({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const moneda = monedaDe(e.pais);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const ult = e.historial[e.historial.length - 1];
  const aPagar = [...e.tesoreria.aPagar].sort((a, b) => a.semana - b.semana).slice(0, 12);
  const aCobrar = [...e.tesoreria.aCobrar].sort((a, b) => a.semana - b.semana).slice(0, 12);
  return (
    <div className="pila">
      <div className="tarjeta">
        <GraficoLineas
          titulo="Caja a fin de cada mes"
          etiquetas={etiquetas}
          series={[{ id: 'c', nombre: 'Caja', valores: cierres.map((c) => aUnidades(c.cajaFinal)) }]}
          formato={(v) => formatoMonedaCorto(v * 100, moneda)}
        />
      </div>
      {ult && (
        <div className="tarjeta">
          <h2><Termino id="flujo">Flujo de caja</Termino> de {MESES[ult.mes]} {ult.anio}</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <tbody>
                <tr><td>Caja al empezar el mes</td><td className="n">{formatoMoneda(ult.cajaInicial, moneda)}</td></tr>
                <tr><td>+ Operación (cobros menos pagos del día a día)</td><td className={`n ${ult.flujo.operativo < 0 ? 'neg' : ''}`}>{formatoMoneda(ult.flujo.operativo, moneda)}</td></tr>
                <tr><td>+ Inversión (equipos, obras, vehículos, depósitos)</td><td className={`n ${ult.flujo.inversion < 0 ? 'neg' : ''}`}>{formatoMoneda(ult.flujo.inversion, moneda)}</td></tr>
                <tr><td>+ Financiación (préstamos, socios, dividendos)</td><td className={`n ${ult.flujo.financiacion < 0 ? 'neg' : ''}`}>{formatoMoneda(ult.flujo.financiacion, moneda)}</td></tr>
                <tr className="total"><td>Caja al terminar el mes</td><td className="n">{formatoMoneda(ult.cajaFinal, moneda)}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="secundario muychico" style={{ marginTop: 6 }}>Ganar plata no es lo mismo que tener caja: los clientes pagan después, el stock inmoviliza plata y los equipos se pagan de golpe pero se gastan de a poco.</p>
        </div>
      )}
      <div className="grilla dos">
        <div className="tarjeta">
          <h2>Próximos pagos</h2>
          {aPagar.length === 0 ? <p className="secundario">Nada agendado.</p> : (
            <div className="tabla-cont">
              <table className="tabla">
                <tbody>
                  {aPagar.map((x, i) => <tr key={i}><td className="chico">{textoFecha(fecha(x.semana, p.anioInicio))}</td><td>{x.concepto}</td><td className="n">{formatoMoneda(x.monto, moneda)}</td></tr>)}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="tarjeta">
          <h2>Próximos cobros</h2>
          {aCobrar.length === 0 ? <p className="secundario">Nada pendiente de cobro.</p> : (
            <div className="tabla-cont">
              <table className="tabla">
                <tbody>
                  {aCobrar.map((x, i) => <tr key={i}><td className="chico">{textoFecha(fecha(x.semana, p.anioInicio))}</td><td>{x.concepto}</td><td className="n">{formatoMoneda(x.monto, moneda)}</td></tr>)}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------- Préstamos ----------------

function Prestamos({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const moneda = monedaDe(e.pais);
  const [monto, setMonto] = useState(0);
  const [plazo, setPlazo] = useState(36);
  const [garantia, setGarantia] = useState(false);
  const oferta = evaluarPrestamo(p, e, monto, plazo, garantia);
  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Préstamos vigentes</h2>
        {e.financiamiento.prestamos.length === 0 ? <p className="secundario">No hay préstamos.</p> : (
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Banco</th><th className="n">Saldo</th><th className="n">Tasa anual</th><th className="n">Cuota</th><th className="n">Meses que faltan</th><th>Garantía</th><th></th></tr></thead>
              <tbody>
                {e.financiamiento.prestamos.map((x) => (
                  <tr key={x.id}>
                    <td>{x.banco}{x.cuotasImpagas > 0 ? <span className="estado alerta"> {x.cuotasImpagas} impagas</span> : null}</td>
                    <td className="n">{formatoMoneda(x.saldo, moneda)}</td>
                    <td className="n">{formatoPorcentaje(x.tasaAnual, 1)}</td>
                    <td className="n">{formatoMoneda(x.cuotaMensual, moneda)}</td>
                    <td className="n">{x.mesesRestantes}</td>
                    <td>{x.garantiaPersonal ? 'Tuya' : 'De la empresa'}</td>
                    <td><button className="boton chico" onClick={() => { if (confirm('¿Cancelar el préstamo pagando todo el saldo ahora?')) hacer({ tipo: 'cancelarPrestamo', empresaId: e.id, prestamoId: x.id }); }}>Cancelar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="secundario muychico" style={{ marginTop: 6 }}>Cuotas pagadas a tiempo: {e.financiamiento.cuotasPagadas} · atrasos: {e.financiamiento.atrasos}. Tres cuotas impagas y el banco pide la <Termino id="quiebra">quiebra</Termino>.</p>
      </div>
      <div className="tarjeta pila">
        <h2>Pedir un préstamo</h2>
        <div className="grilla tres">
          <label className="campo"><span>Monto</span><CampoMoneda valor={monto} moneda={moneda} onCambio={setMonto} /></label>
          <label className="campo"><span>Plazo</span><Segmentado opciones={[12, 24, 36, 48, 60].map((x) => ({ id: x, nombre: `${x}m` }))} valor={plazo} onCambio={setPlazo} /></label>
          <div className="pila">
            <Interruptor valor={garantia} onCambio={setGarantia}>Con tu <Termino id="garantia">garantía personal</Termino></Interruptor>
          </div>
        </div>
        <div className="nota">
          <p className="fuerte" style={{ color: 'var(--tinta)' }}>El banco presta hasta {formatoMoneda(oferta.montoMaximo, moneda)} a una tasa de {formatoPorcentaje(oferta.tasaAnual, 1)} anual{monto > 0 ? ` · cuota de ${formatoMoneda(oferta.cuotaMensual, moneda)} por mes` : ''}.</p>
          <ol className="pasos chico" style={{ paddingLeft: 18, margin: '6px 0 0' }}>
            {oferta.pasos.map((x, i) => <li key={i}>{x}</li>)}
          </ol>
          {monto > 0 && !oferta.aprobado && <p className="neg chico" style={{ marginTop: 6 }}>{oferta.motivo}</p>}
        </div>
        <div className="fila">
          <button className="boton primario" disabled={monto <= 0} onClick={() => hacer({ tipo: 'pedirPrestamo', empresaId: e.id, monto, plazoMeses: plazo, garantiaPersonal: garantia })}>Pedir el préstamo</button>
          <span className="secundario chico"><Termino id="sistemaFrances">Sistema francés</Termino>: cuota fija todos los meses.</span>
        </div>
      </div>
    </div>
  );
}

// ---------------- Socios ----------------

function Socios({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const moneda = monedaDe(e.pais);
  const val = valuacion(p, e);
  const [monto, setMonto] = useState(0);
  const [fraccion, setFraccion] = useState(0.1);
  const [aporte, setAporte] = useState(0);
  const [pool, setPool] = useState(0.05);
  const oferta = monto > 0 ? evaluarAmigosFamilia(p, e, monto, fraccion, val.valor) : null;
  const tabla = tablaAccionistas(e);
  return (
    <div className="pila">
      <div className="tarjeta">
        <div className="cabecera">
          <h2>Quién es dueño de qué</h2>
          <span className="chico">Valor estimado: <Valor texto={formatoMoneda(val.valor, moneda)} titulo="Valuación de la empresa" pasos={val.pasos} termino="valuacion" /></span>
        </div>
        <div className="tabla-cont">
          <table className="tabla">
            <thead><tr><th>Socio</th><th className="n">Acciones</th><th className="n">Parte</th><th className="n">Puso</th></tr></thead>
            <tbody>
              {tabla.map((x, i) => (
                <tr key={i}><td>{x.nombre}</td><td className="n">{formatoNumero(x.acciones)}</td><td className="n">{formatoPorcentaje(x.fraccion, 2)}</td><td className="n">{formatoMoneda(x.aportado, moneda)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="secundario muychico" style={{ marginTop: 6 }}>Total: {formatoNumero(totalAcciones(e))} acciones. Tu parte: {formatoPorcentaje(porcentajeFundador(e), 2)}. Cuando entra un socio se emiten acciones nuevas: <Termino id="dilucion">dilución</Termino>.</p>
      </div>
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
      {e.financiamiento.rondas.length > 0 && (
        <div className="tarjeta">
          <h2>Historia de aportes</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Qué</th><th className="n">Monto</th><th className="n"><Termino id="preMoney">Pre-money</Termino></th></tr></thead>
              <tbody>
                {e.financiamiento.rondas.map((r) => (
                  <tr key={r.id}><td className="chico">{textoFecha(fecha(r.semana, p.anioInicio))}</td><td>{r.detalle}</td><td className="n">{formatoMoneda(r.monto, moneda)}</td><td className="n">{formatoMoneda(r.preMoney, moneda)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- Tu sueldo y dividendos ----------------

function SueldoYDividendos({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const moneda = monedaDe(e.pais);
  const dp = PAISES[e.pais];
  const max = Math.min(gananciasDistribuibles(e), Math.max(0, e.libro.saldos.caja));
  const [div, setDiv] = useState(0);
  const [confirmarCierre, setConfirmarCierre] = useState(false);
  return (
    <div className="pila">
      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Tu sueldo</h2>
          <label className="campo">
            <span>Sueldo bruto por mes</span>
            <CampoMoneda valor={e.politicas.sueldoFundador} moneda={moneda} onCambio={(c) => hacer({ tipo: 'sueldoFundador', empresaId: e.id, monto: c })} />
          </label>
          <p className="secundario chico">Es un gasto de la empresa. A vos te llega después de impuestos (~{formatoPorcentaje(dp.impuestos.personal, 0)}). Tu costo de vida sale de tu bolsillo: para cubrirlo necesitás cobrar unos <b>{formatoMoneda(sueldoBrutoParaVivir(p, e.pais), moneda)}</b> brutos por mes.</p>
          {e.politicas.sueldoFundador < sueldoBrutoParaVivir(p, e.pais) * 0.95 && p.fundador.caja < costoDeVidaPleno(p) * 6 && (
            <p className="nota aviso">Con este sueldo no te alcanza para vivir y tus ahorros son pocos: la diferencia se vuelve deuda personal, que paga intereses altos.</p>
          )}
          <Interruptor valor={e.politicas.indexarPrecios} onCambio={(v) => hacer({ tipo: 'politicas', empresaId: e.id, indexarPrecios: v })}>
            Ajustar todos los meses por <Termino id="inflacion">inflación</Termino> (precios, presupuestos y sueldos)
          </Interruptor>
        </div>
        <div className="tarjeta pila">
          <h2><Termino id="dividendos">Dividendos</Termino></h2>
          <p className="secundario chico">Ganancias acumuladas que se pueden repartir: {formatoMoneda(gananciasDistribuibles(e), moneda)}. Máximo hoy (también limitado por la caja): <b>{formatoMoneda(max, moneda)}</b>. Impuesto a los dividendos: {formatoPorcentaje(dp.impuestos.dividendos, 0)}.</p>
          <label className="campo"><span>Cuánto repartir</span><CampoMoneda valor={div} moneda={moneda} onCambio={(c) => setDiv(Math.min(c, max))} /></label>
          <button className="boton" disabled={div <= 0} onClick={() => hacer({ tipo: 'dividendos', empresaId: e.id, monto: div })}>Repartir dividendos</button>
          <p className="secundario muychico">Se reparte entre todos los socios según su parte ({formatoPorcentaje(porcentajeFundador(e), 1)} para vos).</p>
        </div>
      </div>
      <div className="tarjeta pila">
        <h2>Cerrar la empresa</h2>
        <p className="secundario chico">Se vende todo, se pagan las deudas y las indemnizaciones, y lo que sobre se reparte entre los socios. Si no alcanza y firmaste garantías, te lo cobran a vos. Después podés fundar otra empresa.</p>
        {!confirmarCierre ? (
          <button className="boton peligro" onClick={() => setConfirmarCierre(true)}>Quiero cerrar {e.nombre}</button>
        ) : (
          <div className="fila">
            <span className="fuerte">¿Seguro? No se puede deshacer.</span>
            <button className="boton peligro" onClick={() => hacer({ tipo: 'cerrarEmpresa', empresaId: e.id })}>Sí, cerrar</button>
            <button className="boton" onClick={() => setConfirmarCierre(false)}>No</button>
          </div>
        )}
      </div>
      <p className="secundario muychico">Semana {p.semana - e.semanaFundacion + 1} de la empresa.</p>
    </div>
  );
}

// ---------------- Libro diario ----------------

function Diario({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const moneda = monedaDe(e.pais);
  const asientos = [...e.libro.diario].reverse();
  return (
    <div className="tarjeta">
      <h2>Libro diario (últimos movimientos)</h2>
      <p className="secundario chico" style={{ marginBottom: 8 }}>Cada movimiento se anota en dos lados (partida doble): lo que entra en una cuenta sale de otra. Por eso el balance siempre cierra.</p>
      <div className="tabla-cont">
        <table className="tabla">
          <thead><tr><th>Fecha</th><th>Concepto</th><th>Cuenta</th><th className="n">Debe</th><th className="n">Haber</th></tr></thead>
          <tbody>
            {asientos.map((a, i) =>
              a.lineas.map((l, k) => (
                <tr key={`${i}-${k}`}>
                  <td className="chico">{k === 0 ? textoFecha(fecha(a.semana, p.anioInicio)) : ''}</td>
                  <td className="chico">{k === 0 ? a.concepto : ''}</td>
                  <td className="chico">{NOMBRE_CUENTA[l.cuenta]}</td>
                  <td className="n chico">{l.monto > 0 ? formatoMoneda(l.monto, moneda) : ''}</td>
                  <td className="n chico">{l.monto < 0 ? formatoMoneda(-l.monto, moneda) : ''}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
