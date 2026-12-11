// Equipo: áreas (cuánta gente, sueldo, capacitación, moral), horas extra y ejecutivos clave.

import { useState } from 'react';
import { PAISES } from '../../datos/paises';
import { RUBRO_COMIDA_RAPIDA } from '../../datos/rubros/comida-rapida';
import { RUBRO_MARCA_ONLINE } from '../../datos/rubros/marca-online';
import { desdeUSD, monedaDe, RUBROS } from '../../motor/contexto';
import { porcentajeFundador, poolDisponible, totalAcciones } from '../../motor/empresa/accionistas';
import { areaDelFundador, capacidadArea, costoLaboralMensual, datosArea, enContratacion, personas, sueldoArea, sueldoMercadoEjecutivo } from '../../motor/empresa/equipo';
import { familiaDe } from '../../motor/familias';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Candidato, Empresa } from '../../motor/tipos';
import { CampoMoneda, Deslizador, Interruptor, PasoNumero, Termino, Valor } from '../componentes/basicos';
import { useJuego } from '../juego';

export function Equipo() {
  const { partida: p, empresa: e, hacer } = useJuego();
  if (!e) return null;
  const moneda = monedaDe(e.pais);
  const carga = familiaDe(e).sobrecarga(p, e);
  const fund = areaDelFundador(p, e);
  const costo = costoLaboralMensual(p, e);
  const dp = PAISES[e.pais];
  // Áreas que se definen solas desde la pantalla de operación (por local o por sucursal).
  const textoControlado = (id: string, objetivo: number): string | null => {
    if (e.rubro === 'climatizacion' && id === 'tecnicos') return `Se define por sucursal en "Agenda y cuadrillas" (hoy ${objetivo}).`;
    if (e.rubro === 'restaurante' && (id === 'cocina' || id === 'salon')) return `Se define con los turnos de cada local en "Salón y cocina" (hoy ${objetivo}).`;
    if (e.rubro === 'comidaRapida' && id === 'equipo') return `Se define con la gente por turno de cada local en "Locales y franquicias" (hoy ${objetivo}).`;
    if (e.rubro === 'comidaRapida' && id === 'supervisores') return `Se buscan solos: uno cada ${RUBRO_COMIDA_RAPIDA.franquicia.localesPorSupervisor} franquicias (hoy ${objetivo}).`;
    if (e.rubro === 'supermercado' && (id === 'cajas' || id === 'reposicion' || id === 'frescos')) return `Se calcula sola con lo que vende cada sucursal y el horario; las cajas del pico se ajustan en "Sucursales y góndola" (hoy ${objetivo}).`;
    if (e.rubro === 'supermercado' && id === 'administracion') return `Se busca sola: hace falta con el súper grande y a partir del segundo local (hoy ${objetivo}).`;
    if (e.rubro === 'ropa' && id === 'vendedores') return `Se calcula sola con la gente que entra a cada local en las horas pico (hoy ${objetivo}).`;
    if (e.rubro === 'ropa' && id === 'administracion') return `Se busca sola a partir del segundo local (hoy ${objetivo}).`;
    if (e.rubro === 'marcaOnline' && id === 'atencion') return `Se calcula sola con los pedidos y las devoluciones de cada semana (hoy ${objetivo}).`;
    if (e.rubro === 'marcaOnline' && id === 'contenido') return `Se calcula sola con el presupuesto de anuncios: una persona cada ${formatoMoneda(desdeUSD(p, e.pais, RUBRO_MARCA_ONLINE.anunciosPorCreadorUSD, 'servicios'), moneda)} por mes (hoy ${objetivo}).`;
    if (e.rubro === 'marcaOnline' && id === 'deposito') return `Solo con depósito propio: se calcula con los pedidos (hoy ${objetivo}).`;
    if (e.rubro === 'marcaOnline' && id === 'administracion') return `Se busca sola cuando hay muchos pedidos (hoy ${objetivo}).`;
    if (e.familia === 'industria' && id === 'produccion') return `Se calcula sola con las líneas y los turnos de la "Planta" (hoy ${objetivo}).`;
    if (e.familia === 'industria' && id === 'calidad') return `Se calcula sola con el control de calidad de la "Planta": tantas personas por línea y turno (hoy ${objetivo}).`;
    if (e.familia === 'industria' && id === 'administracion') return `Se busca sola cuando la fábrica pasa de 25 personas (hoy ${objetivo}).`;
    const auto = familiaDe(e).areaAutomatica?.(e, id);
    if (auto) return `${auto.replace(/\.$/, '')} (hoy ${objetivo}).`;
    return null;
  };

  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div>
          <h1>Equipo</h1>
          <p className="secundario">
            Costo laboral por mes (sueldos, <Termino id="cargas">cargas sociales</Termino>{dp.aguinaldo ? <> y <Termino id="aguinaldo">aguinaldo</Termino></> : null}): <b>{formatoMoneda(costo, moneda)}</b>
          </p>
        </div>
      </div>

      <div className="tarjeta pila">
        <h2>Vos en la empresa</h2>
        <Interruptor valor={e.politicas.fundadorEnOperacion} onCambio={(v) => hacer({ tipo: 'politicas', empresaId: e.id, fundadorEnOperacion: v })}>
          Trabajás en la operación {fund ? `(en ${datosArea(e, fund.area).nombre.toLowerCase()}, rendís como ${formatoNumero(fund.rendimiento, 2)} personas)` : ''}
        </Interruptor>
        <p className="secundario chico">Al principio, el fundador hace de todo. Cuando la empresa crece, conviene dedicarte a dirigir.</p>
      </div>

      {e.equipo.areas.map((a) => {
        const d = datosArea(e, a.id);
        const n = personas(a);
        const buscando = enContratacion(a);
        const cap = capacidadArea(p, e, a.id);
        const oc = carga[a.id] ?? 0;
        const sueldo = sueldoArea(p, e, a);
        const controlado = textoControlado(a.id, a.objetivo);
        return (
          <div className="tarjeta" key={a.id}>
            <div className="cabecera">
              <div>
                <h2>{d.nombre}</h2>
                <p className="secundario chico">{d.descripcion}</p>
              </div>
              <div className="fila" style={{ gap: 14 }}>
                <span><b className="num">{n}</b> {n === 1 ? 'persona' : 'personas'}{buscando > 0 ? ` · buscando ${buscando}` : ''}</span>
                {oc > 0 && !(n === 0 && oc <= 1 && cap.valor === 0) && (
                  <span className={`estado ${oc > 1.05 ? 'alerta' : oc > 0.9 ? 'aviso' : 'bien'}`}>
                    {n === 0 && oc >= 10 ? 'Sin nadie: hace falta gente' : oc > 1.05 ? `Sobrecargada (${formatoPorcentaje(oc, 0)})` : oc > 0.9 ? `Al límite (${formatoPorcentaje(oc, 0)})` : `Ocupación ${formatoPorcentaje(oc, 0)}`}
                  </span>
                )}
              </div>
            </div>
            <div className="grilla tres">
              <div>
                <h3>Cuántas personas querés</h3>
                <div className="fila" style={{ marginTop: 6 }}>
                  {controlado ? (
                    <span className="chico secundario">{controlado}</span>
                  ) : (
                    <PasoNumero etiqueta={d.nombre} valor={a.objetivo} min={0} max={2000} onCambio={(v) => hacer({ tipo: 'area', empresaId: e.id, area: a.id, objetivo: v }, true)} />
                  )}
                </div>
                <p className="secundario muychico" style={{ marginTop: 4 }}>Contratar tarda ~{d.semanasContratar} semanas. {controlado ? 'Si el número baja' : 'Si bajás el número'}, se despide gente{dp.indemnizacionMesesPorAnio > 0 ? ' (con indemnización)' : ''}.</p>
              </div>
              <div>
                <Deslizador
                  etiqueta="Sueldo respecto del mercado"
                  valor={a.nivelSueldo}
                  min={familiaDe(e).sueldoMinimoArea?.(e, a.id)?.minimo ?? 0.7}
                  max={1.6}
                  paso={0.05}
                  texto={`${formatoPorcentaje(a.nivelSueldo, 0)} · ${formatoMoneda(sueldo, moneda)} bruto por persona`}
                  onCambio={(v) => hacer({ tipo: 'area', empresaId: e.id, area: a.id, nivelSueldo: v }, true)}
                />
                <p className="secundario muychico">Pagar más: más moral, menos renuncias y contratás más rápido.{familiaDe(e).sueldoMinimoArea?.(e, a.id) ? ` ${familiaDe(e).sueldoMinimoArea?.(e, a.id)?.motivo}` : ''}</p>
              </div>
              <div className="pila">
                <Interruptor valor={a.capacitacion} onCambio={(v) => hacer({ tipo: 'area', empresaId: e.id, area: a.id, capacitacion: v }, true)}>Capacitación</Interruptor>
                <p className="secundario muychico">Los nuevos aprenden más rápido <span style={{ whiteSpace: 'nowrap' }}>(<Termino id="curvaAprendizaje">curva de aprendizaje</Termino>).</span> Cuesta plata y horas.</p>
              </div>
            </div>
            <p className="chico" style={{ marginTop: 10 }}>
              <Termino id="moral">Moral</Termino>: <b>{formatoNumero(a.moral, 0)}/100</b> · rinden como{' '}
              <Valor texto={`${formatoNumero(cap.valor, 1)} personas`} titulo={`Capacidad de ${d.nombre.toLowerCase()}`} pasos={cap.pasos} termino="curvaAprendizaje" /> · este año: {a.altasAnio} altas, {a.bajasAnio} renuncias, {a.despidosAnio} despidos
            </p>
          </div>
        );
      })}

      <div className="tarjeta pila">
        <h2>Horas extra</h2>
        <p className="secundario chico">Más capacidad ya mismo (+15%), pero los sueldos suben 25% esas semanas y la moral baja.</p>
        <div className="fila">
          <span>Semanas de horas extra:</span>
          <PasoNumero etiqueta="semanas de horas extra" valor={e.equipo.horasExtra} min={0} max={8} onCambio={(v) => hacer({ tipo: 'horasExtra', empresaId: e.id, semanas: v }, true)} />
        </div>
      </div>

      <Ejecutivos e={e} />
    </div>
  );
}

function Ejecutivos({ e }: { e: Empresa }) {
    const { partida: p, hacer } = useJuego();
    const rubro = RUBROS[e.rubro];
    const dp = PAISES[e.pais];
    const moneda = monedaDe(e.pais);
    const [cargo, setCargo] = useState(rubro.cargos[0].id);
    const buscarCosto = Math.round(dp.sueldos.administrativo * 0.5 * 100 * p.mundo.paises[e.pais].indicePrecios);
    return (
      <div className="tarjeta pila">
        <h2>Ejecutivos clave</h2>
        <p className="secundario chico">Personas que dirigen un área. Mejoran mucho cómo funciona, pero cobran caro y pueden irse (o pedir más).</p>
        {e.equipo.ejecutivos.length === 0 && <p className="secundario">Todavía no tenés ejecutivos.</p>}
        {e.equipo.ejecutivos.map((x) => {
          const cargoD = rubro.cargos.find((c) => c.id === x.cargo);
          return (
            <div key={x.id} className="nota" style={{ color: 'var(--tinta)' }}>
              <div className="fila entre">
                <div>
                  <b>{x.nombre}</b> · {cargoD?.nombre} · {x.edad} años
                  <div className="secundario chico">{x.trayectoria}</div>
                  <div className="chico">Habilidad {x.habilidad}/100 · moral {formatoNumero(x.moral, 0)} · lealtad {formatoNumero(x.lealtad, 0)} · {cargoD?.efecto}</div>
                  {x.opciones > 0 && <div className="chico">Opciones: {formatoNumero(x.opciones)} acciones ({formatoPorcentaje(x.opciones / totalAcciones(e), 2)}). <Termino id="vesting">Se ganan con el tiempo</Termino>.</div>}
                </div>
                <div className="pila" style={{ minWidth: 200 }}>
                  <label className="campo">
                    <span>Sueldo mensual</span>
                    <CampoMoneda valor={x.sueldo} moneda={moneda} onCambio={(c) => hacer({ tipo: 'sueldoEjecutivo', empresaId: e.id, ejecutivoId: x.id, sueldo: c })} />
                  </label>
                  <button className="boton peligro chico" onClick={() => { if (confirm(`¿Despedir a ${x.nombre}?`)) hacer({ tipo: 'despedirEjecutivo', empresaId: e.id, ejecutivoId: x.id }); }}>Despedir</button>
                </div>
              </div>
            </div>
          );
        })}
        <hr className="separador" />
        <h3>Buscar un ejecutivo</h3>
        <div className="fila">
          <select value={cargo} onChange={(ev) => setCargo(ev.target.value)} style={{ maxWidth: 320 }} aria-label="Cargo">
            {rubro.cargos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          <button className="boton" onClick={() => hacer({ tipo: 'buscarCandidatos', empresaId: e.id, cargo })}>Buscar candidatos ({formatoMoneda(buscarCosto, moneda)})</button>
        </div>
        <p className="secundario muychico">{rubro.cargos.find((c) => c.id === cargo)?.descripcion} {rubro.cargos.find((c) => c.id === cargo)?.efecto}</p>
        {e.equipo.candidatos.length > 0 && (
          <div className="pila">
            {e.equipo.candidatos.map((c) => <TarjetaCandidato key={c.id} e={e} c={c} />)}
          </div>
        )}
      </div>
    );
}

function TarjetaCandidato({ e, c }: { e: Empresa; c: Candidato }) {
    const { partida: p, hacer } = useJuego();
    const moneda = monedaDe(e.pais);
    const [sueldo, setSueldo] = useState(c.pretension);
    const [opciones, setOpciones] = useState(c.pretensionOpciones);
    const mercado = sueldoMercadoEjecutivo(p, e, c.cargo, c.habilidad);
    const pool = poolDisponible(e) / totalAcciones(e);
    return (
      <div className="nota" style={{ color: 'var(--tinta)' }}>
        <div className="fila entre">
          <div>
            <b>{c.nombre}</b> · {c.edad} años · habilidad {c.habilidad}/100
            <div className="secundario chico">{c.trayectoria}</div>
            <div className="chico">Pide {formatoMoneda(c.pretension, moneda)} por mes{c.pretensionOpciones > 0 ? ` y ${formatoPorcentaje(c.pretensionOpciones, 1)} en opciones` : ''}. Mercado para su nivel: {formatoMoneda(mercado, moneda)}. Espera respuesta {c.vence - p.semana > 0 ? `${c.vence - p.semana} semanas` : 'esta semana'}.</div>
          </div>
        </div>
        <div className="grilla tres" style={{ marginTop: 8 }}>
          <label className="campo"><span>Sueldo que ofrecés</span><CampoMoneda valor={sueldo} moneda={moneda} onCambio={setSueldo} /></label>
          <Deslizador etiqueta="Opciones que ofrecés" valor={opciones} min={0} max={0.05} paso={0.0025} texto={formatoPorcentaje(opciones, 2)} onCambio={setOpciones} />
          <div className="pila">
            <button className="boton primario" onClick={() => hacer({ tipo: 'ofrecerPuesto', empresaId: e.id, candidatoId: c.id, sueldo, opciones })}>Ofrecer el puesto</button>
            <span className="secundario muychico">Pool de <Termino id="pool">opciones</Termino> disponible: {formatoPorcentaje(pool, 2)} · tu parte hoy: {formatoPorcentaje(porcentajeFundador(e), 1)}</span>
          </div>
        </div>
      </div>
    );
  }
