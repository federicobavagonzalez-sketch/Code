// Marketing y competencia: presupuesto por canal, cuánta gente te conoce y quiénes compiten.

import { caja } from '../../motor/contabilidad/libro';
import { monedaDe, RUBROS } from '../../motor/contexto';
import { presupuestoMensualTotal } from '../../motor/empresa/marketing';
import { descripcionPersonalidad } from '../../motor/mercado/demanda';
import { precioCompetidor } from '../../motor/adquisiciones/integracion';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import { CampoMoneda, Progreso } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';

const PERSONALIDAD: Record<string, string> = { barato: 'Barato', premium: 'Premium', copion: 'Copión', quemador: 'Quema plata', establecido: 'Establecido' };

export function Ventas() {
  const { empresa: e, hacer, partida: p } = useJuego();
  if (!e) return null;
  const moneda = monedaDe(e.pais);
  const r = RUBROS[e.rubro];
  const total = presupuestoMensualTotal(e);
  const plata = caja(e.libro);
  const mesesQueAguanta = total > 0 ? plata / total : Infinity;
  const { cierres, etiquetas } = ultimosMeses(e, 36);

  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div>
          <h1>Marketing y competencia</h1>
          <p className="secundario">Presupuesto total: <b>{formatoMoneda(total, moneda)}</b> por mes · te conoce el <b>{formatoPorcentaje(e.marketing.conocimiento, 1)}</b> de tu mercado.</p>
        </div>
      </div>
      {mesesQueAguanta < 3 && (
        <div className="nota peligro" role="alert">
          ⚠ Ojo: con la caja de hoy ({formatoMoneda(plata, moneda)}) este presupuesto se paga {mesesQueAguanta < 1 ? 'menos de un mes' : `unos ${formatoNumero(Math.floor(mesesQueAguanta))} ${Math.floor(mesesQueAguanta) === 1 ? 'mes' : 'meses'}`}, sin contar sueldos ni alquiler. Si la caja no alcanza, primero se atrasan los sueldos.
        </div>
      )}

      <div className="tarjeta">
        <h2>Canales</h2>
        <p className="secundario chico" style={{ marginBottom: 10 }}>
          Cada canal tiene su costo, su techo (no podés comprar infinitos clientes en un canal) y su demora. La gente se olvida de vos si dejás de aparecer. Los presupuestos se ajustan solos por inflación si tenés activado "indexar" en Finanzas.
        </p>
        <div className="grilla auto-ancha">
          {r.canales.map((c) => {
            const presupuesto = e.marketing.presupuestos[c.id] ?? 0;
            const efectivo = e.marketing.gastoEfectivo[c.id] ?? 0;
            const rampa = presupuesto > 0 ? Math.min(1, efectivo / presupuesto) : 0;
            return (
              <div key={c.id} className="nota" style={{ color: 'var(--tinta)' }}>
                <div className="fuerte">{c.nombre}</div>
                <p className="secundario chico" style={{ margin: '4px 0 8px' }}>{c.descripcion}</p>
                <label className="campo">
                  <span>Presupuesto por mes</span>
                  <CampoMoneda valor={presupuesto} moneda={moneda} onCambio={(v) => hacer({ tipo: 'presupuestoMarketing', empresaId: e.id, canal: c.id, monto: v })} />
                </label>
                <p className="muychico secundario" style={{ marginTop: 6 }}>
                  Tarda ~{c.demora} {c.demora === 1 ? 'semana' : 'semanas'} en rendir del todo · {c.construyeMarca >= 1 ? 'suma mucha marca' : c.construyeMarca >= 0.4 ? 'suma algo de marca' : 'casi no suma marca'}
                </p>
                {presupuesto > 0 && (
                  <div style={{ marginTop: 6 }}>
                    <Progreso valor={rampa} />
                    <span className="muychico secundario">Rindiendo al {formatoPorcentaje(rampa, 0)}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="tarjeta">
        <GraficoLineas
          titulo="Tu participación de mercado"
          descripcion="Qué parte de las ventas del mercado son tuyas."
          etiquetas={etiquetas}
          series={[{ id: 'p', nombre: 'Participación', valores: cierres.map((c) => (c.indicadores.participacion ?? 0) * 100) }]}
          formato={(v) => `${formatoNumero(v, v < 10 ? 1 : 0)}%`}
        />
      </div>

      {e.mercados.map((m) => (
        <div className="tarjeta" key={m.id}>
          <div className="cabecera">
            <h2>Competencia: {m.nombre}</h2>
            <span className="secundario chico">Tu participación: <b>{formatoPorcentaje(m.participacion, 1)}</b></span>
          </div>
          <div className="tabla-cont">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th>Estilo</th>
                  <th className="n">Precio vs. mercado</th>
                  <th className="n">Calidad</th>
                  <th className="n">Los conoce</th>
                  <th className="n">Participación</th>
                  <th className="n">Comprarlo</th>
                </tr>
              </thead>
              <tbody>
                {m.competidores.map((c) => (
                  <tr key={c.id} className={c.estado === 'cerrado' ? 'inactivo' : ''}>
                    <td>{c.nombre}{c.estado === 'cerrado' ? ' (cerró)' : ''}</td>
                    <td title={descripcionPersonalidad(c.personalidad)}>{PERSONALIDAD[c.personalidad] ?? c.personalidad}</td>
                    <td className="n">{c.precio >= 1 ? '+' : ''}{formatoPorcentaje(c.precio - 1, 0)}</td>
                    <td className="n">{formatoNumero(c.calidad, 0)}</td>
                    <td className="n">{formatoPorcentaje(c.conocimiento, 0)}</td>
                    <td className="n">{c.estado === 'cerrado' ? '—' : formatoPorcentaje(c.participacion, 1)}</td>
                    <td className="n">
                      {(() => {
                        if (c.estado === 'cerrado') return '—';
                        const pc = precioCompetidor(p, e!, m, c);
                        if (!pc) return <span className="secundario muychico">Faltan números</span>;
                        return (
                          <button className="boton chico" disabled={pc.precio > caja(e!.libro)} title={pc.precio > caja(e!.libro) ? 'La empresa no tiene esa caja' : undefined} onClick={() => { if (window.confirm(`¿Comprar ${c.nombre} por ${formatoMoneda(pc.precio, moneda)} con la caja de la empresa? Cierra y sus clientes se reparten.`)) hacer({ tipo: 'comprarEmpresa', accion: { tipo: 'competidor', empresaId: e!.id, mercadoId: m.id, competidorId: c.id } }); }}>
                            {formatoMonedaCorto(pc.precio, moneda)}
                          </button>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="secundario muychico" style={{ marginTop: 6 }}>Los competidores reaccionan: si les sacás clientes, bajan precios o gastan más. Algunos cierran; aparecen nuevos cuando el mercado da plata. Podés comprar uno con la caja de la empresa: cierra y sus clientes se reparten entre los que quedan, vos incluido (tocá el precio). Después hay que esperar medio año para comprar otro.</p>
        </div>
      ))}
    </div>
  );
}
