// Mi empresa: la escena, los números principales, las decisiones pendientes y las novedades.

import { ciudad, fechaDe, monedaDe, RUBROS } from '../../motor/contexto';
import { estadoResultados, totalPatrimonio } from '../../motor/contabilidad/libro';
import { porcentajeFundador } from '../../motor/empresa/accionistas';
import { personas } from '../../motor/empresa/equipo';
import { presupuestoMensualTotal } from '../../motor/empresa/marketing';
import { familiaDe } from '../../motor/familias';
import { MESES } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import { mesesDeCaja, valuacion } from '../../motor/simulacion';
import { LogoEmpresa, Metricas, Valor } from '../componentes/basicos';
import { ListaNoticias, TarjetaEvento } from '../componentes/eventos';
import { Escena } from '../escenas/Escena';
import { useJuego } from '../juego';
import { FundarEmpresa } from './FundarEmpresa';

export function Resumen() {
  const { partida: p, empresa: e, ir, ultimaVista } = useJuego();
  if (!e) {
    const ultima = p.empresas[p.empresas.length - 1];
    return (
      <div className="pila">
        {ultima && (
          <div className="nota aviso">
            {ultima.estado === 'quebrada' ? `${ultima.nombre} quebró.` : `Cerraste ${ultima.nombre}.`} La partida sigue: podés fundar otra empresa o buscar trabajo (en "Vos") para juntar plata.
          </div>
        )}
        {p.pendientes.map((ev) => <TarjetaEvento key={ev.id} ev={ev} />)}
        <FundarEmpresa />
      </div>
    );
  }
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const metricas = fam.metricas(p, e);
  const ultimo = e.historial[e.historial.length - 1];
  const er = ultimo ? estadoResultados(ultimo.movimientos) : null;
  const caja = e.libro.saldos.caja;
  const { meses, consumoMensual } = mesesDeCaja(e);
  const val = valuacion(p, e);
  const tuParte = porcentajeFundador(e);
  const semanas = p.semana - e.semanaFundacion;
  const pendientes = p.pendientes.filter((x) => x.empresaId === e.id || x.empresaId === null);
  const recientes = [...p.noticias].reverse().slice(0, 6);
  const gente = e.equipo.areas.reduce((s, a) => s + personas(a), 0) + e.equipo.ejecutivos.length;
  const flujo = e.libro.mes.flujo;
  const f = fechaDe(p);

  // En la marca online la gente se ajusta sola con los pedidos: el primer paso es esperar el lote y anunciar.
  const op = e.operacion;
  const online = op.tipo === 'online';
  const fabrica = op.tipo === 'industria';
  const primerosPasos = [
    op.tipo === 'online'
      ? { hecho: op.productos.some((x) => x.stock.unidades > 0), texto: 'Esperá que llegue el primer lote del laboratorio', ir: 'operacion' as const }
      : op.tipo === 'industria'
        ? { hecho: op.lineas.some((l) => l.semanasObra <= 0), texto: 'Esperá que termine la obra de la línea (mientras, mirá la Planta: turnos, control e insumos)', ir: 'operacion' as const }
        : { hecho: gente > 0 || e.equipo.areas.some((a) => a.objetivo > 0), texto: 'Contratá a tus primeras personas', ir: 'equipo' as const },
    op.tipo === 'industria' && op.modo === 'pedido'
      ? { hecho: op.pedidos.some((x) => x.estado !== 'ofrecido' && x.estado !== 'vencido'), texto: 'Aceptá los primeros pedidos de otras marcas (o dejá que se acepten solos)', ir: 'operacion' as const }
      : { hecho: presupuestoMensualTotal(e) > 0, texto: online ? 'Cuando llegue, poné anuncios: sin ellos casi nadie entra a la tienda' : fabrica ? 'Poné un presupuesto de marketing para que tu marca se conozca' : 'Poné un presupuesto de marketing para que te conozcan', ir: 'ventas' as const },
    { hecho: semanas > 2, texto: 'Revisá precios y decisiones del día a día', ir: 'operacion' as const },
    { hecho: e.historial.length > 0, texto: 'Avanzá hasta el fin de mes y mirá los números en Finanzas', ir: 'finanzas' as const },
  ];

  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div className="fila" style={{ gap: 12 }}>
          <LogoEmpresa logo={e.logo} tam={48} />
          <div>
            <h1>{e.nombre}</h1>
            <p className="secundario chico">
              {RUBROS[e.rubro].nombre} · {ciudad(e.pais, e.ciudad).nombre} · {semanas < 52 ? `${semanas} semanas de vida` : `${formatoNumero(semanas / 52, 1)} años de vida`}
            </p>
          </div>
        </div>
      </div>

      {pendientes.map((ev) => <TarjetaEvento key={ev.id} ev={ev} />)}

      <Escena d={fam.escena(p, e)} logo={e.logo} nombre={e.nombre} />

      <div className="tarjeta">
        <div className="kpi-principal">
          <div className="k">
            <span className="etq">Caja de la empresa</span>
            <span className={`val ${caja < 0 ? 'neg' : ''}`}>
              <Valor
                texto={formatoMoneda(caja, moneda)}
                titulo="Caja de la empresa"
                termino="caja"
                pasos={[
                  `Al empezar el mes: ${formatoMoneda(e.libro.mes.cajaInicial, moneda)}`,
                  `Operación (cobros − pagos del día a día): ${formatoMoneda(flujo.operativo, moneda)}`,
                  `Inversiones (equipos, obra, vehículos, depósitos): ${formatoMoneda(flujo.inversion, moneda)}`,
                  `Financiación (préstamos, socios, dividendos): ${formatoMoneda(flujo.financiacion, moneda)}`,
                  `Hoy: ${formatoMoneda(caja, moneda)}`,
                ]}
              />
            </span>
          </div>
          <div className="k">
            <span className="etq">Meses de caja</span>
            <span className="val">
              <Valor
                texto={meses === Infinity ? 'No consume' : `${formatoNumero(meses, 1)} meses`}
                titulo="Meses de caja"
                termino="runway"
                pasos={meses === Infinity
                  ? ['En los últimos 3 meses la operación (y las inversiones, cuotas y dividendos) no consumió caja: la empresa se sostiene sola.']
                  : [`En los últimos 3 meses salieron en promedio ${formatoMoneda(consumoMensual, moneda)} por mes entre la operación, las inversiones, las cuotas y los dividendos.`, 'No se descuenta la plata que entró de socios o préstamos: eso no es lo que la empresa genera.', `Caja ${formatoMoneda(caja, moneda)} ÷ ${formatoMoneda(consumoMensual, moneda)} = ${formatoNumero(meses, 1)} meses.`]}
              />
            </span>
          </div>
          {er && ultimo && (
            <>
              <div className="k">
                <span className="etq">Ventas de {MESES[ultimo.mes]}</span>
                <span className="val">
                  <Valor texto={formatoMoneda(er.ventas, moneda)} titulo={`Ventas de ${MESES[ultimo.mes]}`} termino="ventas" pasos={['Lo facturado en el mes, sin IVA. El detalle está en Finanzas.']} />
                </span>
              </div>
              <div className="k">
                <span className="etq">Resultado de {MESES[ultimo.mes]}</span>
                <span className={`val ${er.resultadoNeto < 0 ? 'neg' : ''}`}>
                  <Valor
                    texto={formatoMoneda(er.resultadoNeto, moneda)}
                    titulo={`Resultado de ${MESES[ultimo.mes]}`}
                    termino="resultadoNeto"
                    pasos={[
                      `Ventas ${formatoMoneda(er.ventas, moneda)}`,
                      `− costos directos ${formatoMoneda(er.costoDirecto, moneda)} = margen bruto ${formatoMoneda(er.margenBruto, moneda)}`,
                      `− gastos (sueldos, alquiler, marketing, etc.) ${formatoMoneda(er.gastosOperativos, moneda)} = EBITDA ${formatoMoneda(er.ebitda, moneda)}`,
                      `− amortizaciones ${formatoMoneda(er.amortizaciones, moneda)} − intereses ${formatoMoneda(er.intereses, moneda)} + otros ingresos ${formatoMoneda(er.otrosIngresos, moneda)}`,
                      `− impuestos ${formatoMoneda(er.impuestos, moneda)} = ${formatoMoneda(er.resultadoNeto, moneda)}`,
                    ]}
                  />
                </span>
              </div>
            </>
          )}
          <div className="k">
            <span className="etq">Valor estimado</span>
            <span className="val"><Valor texto={formatoMoneda(val.valor, moneda)} titulo="¿Cuánto vale tu empresa?" termino="valuacion" pasos={val.pasos} /></span>
          </div>
          <div className="k">
            <span className="etq">Tu parte</span>
            <span className="val">
              <Valor
                texto={formatoPorcentaje(tuParte, 1)}
                titulo="Tu parte de la empresa"
                termino="dilucion"
                pasos={[`Tenés el ${formatoPorcentaje(tuParte, 2)} de las acciones.`, `Valor de tu parte: ${formatoPorcentaje(tuParte, 1)} × ${formatoMoneda(val.valor, moneda)} = ${formatoMoneda(Math.round(val.valor * tuParte), moneda)}`, `Patrimonio contable de la empresa: ${formatoMoneda(totalPatrimonio(e.libro), moneda)}`]}
              />
            </span>
          </div>
        </div>
        {e.mora.vencido > 0 && (
          <p className="nota peligro" style={{ marginTop: 12 }}>
            Hay {formatoMoneda(e.mora.vencido, moneda)} de pagos atrasados desde hace {e.mora.semanas} semanas. Con más de dos meses de atraso, la empresa quiebra. Conseguí plata: préstamo, socios, aporte propio o bajá gastos.
          </p>
        )}
      </div>

      {semanas < 26 && primerosPasos.some((x) => !x.hecho) && (
        <div className="tarjeta">
          <h2>Primeros pasos</h2>
          <div className="pila">
            {primerosPasos.map((x) => (
              <div key={x.texto} className="fila entre">
                <span>{x.hecho ? '✅' : '⬜'} {x.texto}</span>
                {!x.hecho && <button className="boton chico" onClick={() => ir(x.ir)}>Ir</button>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Cómo viene el negocio</h2>
          <button className="boton chico" onClick={() => ir('operacion')}>Ver operación</button>
        </div>
        <Metricas lista={metricas} />
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Novedades</h2>
          <span className="secundario chico">{f.esFinDeMes ? 'Esta semana cierra el mes' : ''}</span>
          <button className="boton chico" onClick={() => ir('noticias')}>Ver todas</button>
        </div>
        <ListaNoticias noticias={recientes} vistaDesde={ultimaVista} />
      </div>
    </div>
  );
}
