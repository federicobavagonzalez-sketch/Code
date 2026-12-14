// Salir a bolsa (pestaña de Inversores y socios): requisitos, preparación, prospecto, gira, precio; y,
// una vez que cotiza, cómo le va a la acción y lo que podés hacer (vender, recomprar, emitir, dividir, prometer).

import { useState } from 'react';
import { MERCADOS_BOLSA } from '../../datos/bolsa';
import { PAISES } from '../../datos/paises';
import { BANCOS_COLOCADORES } from '../../datos/salidaBolsa';
import type { PaisId } from '../../datos/tipos';
import { puntos, variacion } from '../../motor/bolsa/mercado';
import { apoyoEnAsamblea, estadoMinimo, FACTORES_SPLIT, maximoRecompra, NOMBRE_GUIA, simularEmision, simularRecompra, simularVenta, TEXTO_GUIA, ventanaVenta } from '../../motor/bolsa/cotizada';
import { bancosPara, cobertura, costoMensualBolsa, datosSalida, empresaPublicaDe, NOMBRE_TAREA, NOMBRE_TIPO_SALIDA, requisitos, spacsPara, valorEnBolsa } from '../../motor/bolsa/salida';
import { deUSD, monedaDe } from '../../motor/contexto';
import { totalAcciones } from '../../motor/empresa/accionistas';
import type { AccionFinanciamiento } from '../../motor/financiamiento/acciones';
import { fecha } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje, redondear } from '../../motor/nucleo/dinero';
import { votosFundador } from '../../motor/financiamiento/capital';
import type { Empresa, GuiaBolsa, ProcesoSalida, TareasSalida, TipoSalida } from '../../motor/tipos';
import { CampoNumero, Progreso, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { etiquetaMes } from '../componentes/historia';
import { useJuego } from '../juego';

function useFinanciar(e: Empresa) {
  const { hacer } = useJuego();
  return (accion: AccionFinanciamiento) => hacer({ tipo: 'financiamiento', empresaId: e.id, accion });
}

export function SalidaBolsa({ e }: { e: Empresa }) {
  const fin = e.financiamiento;
  if (fin.cotizacion) return <EnLaBolsa e={e} />;
  if (fin.salida) return <SalidaEnCurso e={e} s={fin.salida} />;
  return <ElegirCamino e={e} />;
}

// ---------------- Antes de empezar ----------------

const DESCRIPCION_TIPO: Record<TipoSalida, string> = {
  ipo: 'Los bancos venden acciones nuevas a fondos e inversores: entra plata a la empresa y podés vender algo de lo tuyo. Es lo más común. Cobran comisión y fijan el precio con descuento para que el primer día suba.',
  directo: 'Las acciones empiezan a cotizar sin bancos ni acciones nuevas: no entra plata, pero no hay comisión ni bloqueo. El primer precio lo decide el mercado, sin red. Solo para empresas grandes y conocidas.',
  spac: 'Te fusionás con una empresa vacía que ya cotiza y tiene plata de inversores. Es más rápido y pide menos preparación, y suelen pagar bien; pero su patrocinador se queda con una parte casi gratis, muchos inversores piden su plata de vuelta y el precio suele caer después.',
};

function ElegirCamino({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciar(e);
  const [pais, setPais] = useState<PaisId>(e.pais === 'AR' ? 'AR' : 'US');
  const [tipo, setTipo] = useState<TipoSalida>('ipo');
  const D = datosSalida(pais);
  const me = monedaDe(e.pais);
  const tipos = (['ipo', 'directo', 'spac'] as TipoSalida[]).filter((t) => (t === 'directo' ? D.listadoDirecto : t === 'spac' ? D.spac : true));
  const t = tipos.includes(tipo) ? tipo : 'ipo';
  const r = requisitos(p, e, pais, t);
  const v = valorEnBolsa(p, e, pais);
  const tareas = t === 'spac' ? ['auditoria', 'finanzas'] : ['auditoria', 'finanzas', 'independientes', 'controles'];
  const entrada = deUSD(p, e.pais, D.auditoria.costoUSD + (t === 'spac' ? 0 : D.controles.costoUSD));
  const mensualUSD = D.finanzas.sueldoAnualUSD / 12 + (t === 'spac' ? 0 : (D.independientes.cantidad * D.independientes.costoAnualUSD) / 12);
  const semanas = Math.max(D.auditoria.semanas, D.finanzas.semanas, t === 'spac' ? 0 : Math.max(D.independientes.semanas, D.controles.semanas));
  const legales = t === 'directo' ? D.directoCostoUSD : t === 'spac' ? D.legalesUSD * 1.5 : D.legalesUSD;
  return (
    <div className="pila">
      <div className="tarjeta pila">
        <h2>Salir a bolsa</h2>
        <p className="secundario chico">Cotizar cambia el juego: la empresa consigue plata y vos podés vender acciones, pero desde ese día tu fortuna se mueve con el precio, cada trimestre te miden contra lo que esperan los analistas y todo es público. Prepararse lleva meses y cuesta plata.</p>
        <div className="fila" style={{ flexWrap: 'wrap', gap: 10 }}>
          <Segmentado etiqueta="Bolsa" opciones={[{ id: 'US', nombre: MERCADOS_BOLSA.US.nombre }, { id: 'AR', nombre: MERCADOS_BOLSA.AR.nombre }]} valor={pais} onCambio={setPais} />
          <Segmentado etiqueta="Camino" opciones={tipos.map((x) => ({ id: x, nombre: NOMBRE_TIPO_SALIDA[x] }))} valor={t} onCambio={setTipo} />
        </div>
        <p className="chico">{DESCRIPCION_TIPO[t]}</p>
        {pais === 'US' && e.pais === 'AR' && <p className="chico secundario">Nueva York tiene muchos más inversores y paga más por la misma empresa, pero pide mucho más y cuesta diez veces más estar ahí. Buenos Aires es chica: una colocación grande cuesta venderla.</p>}
      </div>

      <div className="tarjeta pila">
        <h3>Lo que pide la {MERCADOS_BOLSA[pais].nombre}</h3>
        <ul className="lista-requisitos">
          {r.lista.map((x, i) => (
            <li key={i} className={x.ok ? 'pos' : x.cerca ? '' : 'neg'}>{x.ok ? '✓' : x.cerca ? '~' : '✗'} {x.texto}</li>
          ))}
        </ul>
        <p className="chico">
          Hoy los bancos te valuarían en <Valor texto={formatoMonedaCorto(v.valor, PAISES[pais].moneda)} titulo="Cuánto valdría en la bolsa" pasos={v.pasos} />, con los mismos múltiplos que las empresas de tu sector que ya cotizan.
        </p>
        <h3>La preparación</h3>
        <ul className="chico" style={{ margin: 0, paddingLeft: 18 }}>
          {tareas.map((k) => <li key={k}>{NOMBRE_TAREA[k as keyof TareasSalida]}</li>)}
        </ul>
        <p className="chico">
          Unas {semanas} semanas. De entrada, {formatoMoneda(entrada, me)} (auditoría{t === 'spac' ? '' : ' y controles'}); por mes, unos {formatoMoneda(deUSD(p, e.pais, mensualUSD), me)} ({t === 'spac' ? 'director de finanzas' : 'director de finanzas y directores independientes'}). Después, para presentar el prospecto: {formatoMoneda(deUSD(p, e.pais, legales), me)} en abogados y tasas. Ya cotizando, ser pública cuesta {formatoMoneda(deUSD(p, e.pais, D.costoAnualUSD), me)} por año.
        </p>
        {!r.puedePreparar && <p className="chico secundario">Todavía estás lejos: conviene empezar a prepararse cuando estés cerca de los requisitos (la mitad de cada uno, marcados con ~).</p>}
        {e.financiamiento.proceso && <p className="chico secundario">Estás levantando una ronda: terminala o cancelala primero.</p>}
        <div>
          <button className="boton primario" disabled={!r.puedePreparar || !!e.financiamiento.proceso} onClick={() => financiar({ tipo: 'salidaIniciar', salida: t, pais })}>
            Empezar a prepararme
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------- En curso ----------------

const ETAPAS: { id: ProcesoSalida['etapa']; nombre: string }[] = [
  { id: 'preparacion', nombre: 'Preparación' },
  { id: 'lista', nombre: 'Prospecto' },
  { id: 'regulador', nombre: 'Revisión' },
  { id: 'roadshow', nombre: 'Gira' },
  { id: 'precio', nombre: 'Precio' },
];

function SalidaEnCurso({ e, s }: { e: Empresa; s: ProcesoSalida }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciar(e);
  const me = monedaDe(e.pais);
  const mb = PAISES[s.pais].moneda;
  const D = datosSalida(s.pais);
  const costo = costoMensualBolsa(p, e);
  const faltan = s.finEtapa != null ? Math.max(0, s.finEtapa - p.semana) : null;
  const etapas = s.tipo === 'spac' ? [ETAPAS[0], ETAPAS[1], { id: 'fusion' as const, nombre: 'Fusión y votación' }] : s.tipo === 'directo' ? ETAPAS.slice(0, 3) : ETAPAS;
  const idx = etapas.findIndex((x) => x.id === s.etapa);
  return (
    <div className="pila">
      <div className="tarjeta pila">
        <div className="fila" style={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0 }}>{NOMBRE_TIPO_SALIDA[s.tipo]} en la {MERCADOS_BOLSA[s.pais].nombre}</h2>
          <span className="secundario chico">Gastado hasta ahora: {formatoMoneda(s.gastos, me)}</span>
        </div>
        <ol className="etapas-salida">
          {etapas.map((x, i) => <li key={x.id} className={i < idx ? 'hecha' : i === idx ? 'actual' : ''}>{x.nombre}</li>)}
        </ol>
        {costo.monto > 0 && <p className="chico secundario">Cada mes se pagan <Valor texto={formatoMoneda(costo.monto, me)} titulo="Lo que cuesta por mes" pasos={costo.pasos} />.</p>}
      </div>

      {s.etapa === 'preparacion' && (
        <div className="tarjeta pila">
          <h3>Preparándose</h3>
          {(Object.keys(s.tareas) as (keyof TareasSalida)[]).filter((k) => s.tareas[k] != null).map((k) => {
            const fin = s.tareas[k]!;
            const dur = Math.max(1, fin - s.inicio);
            const hecho = Math.min(1, (p.semana - s.inicio) / dur);
            return (
              <div key={k}>
                <div className="fila" style={{ justifyContent: 'space-between' }}><span className="chico">{NOMBRE_TAREA[k]}</span><span className="chico secundario">{hecho >= 1 ? 'Listo' : `faltan ${fin - p.semana} semanas`}</span></div>
                <Progreso valor={hecho} />
              </div>
            );
          })}
        </div>
      )}

      {s.etapa === 'lista' && <Prospecto e={e} s={s} />}

      {(s.etapa === 'regulador' || s.etapa === 'roadshow' || s.etapa === 'fusion') && (
        <div className="tarjeta pila">
          {s.etapa === 'regulador' && <p>El organismo que controla la bolsa revisa tu prospecto. Faltan unas {faltan} semanas.{s.tipo === 'directo' ? ' Cuando lo aprueben, empezás a cotizar.' : ''}</p>}
          {s.etapa === 'roadshow' && s.rango && (
            <p>
              Estás de gira con los bancos presentando la empresa. Valor estimado: {formatoMonedaCorto(s.valorEstimado ?? 0, mb)}; rango de precio: {formatoMoneda(redondear(s.rango[0]), mb, true)} a {formatoMoneda(redondear(s.rango[1]), mb, true)} por acción. Faltan {faltan} semanas para saber cuántos pedidos hay.
            </p>
          )}
          {s.etapa === 'fusion' && (
            <p>
              Firmaste con la SPAC: te valúan en {formatoMonedaCorto(s.valuacionSpac ?? 0, mb)}. Faltan {faltan} semanas para la votación; ahí se sabe cuántos de sus inversores se quedan y cuánta plata entra.
            </p>
          )}
          {s.etapa !== 'fusion' && <div><button className="boton" onClick={() => financiar({ tipo: 'salidaPosponer' })}>Posponer la salida</button></div>}
        </div>
      )}

      {s.etapa === 'precio' && <FijarPrecio e={e} s={s} />}

      {s.etapa !== 'fusion' && (
        <div>
          <button className="boton chico" onClick={() => { if (confirm('¿Cancelar la salida a bolsa? Lo gastado no se recupera.')) financiar({ tipo: 'salidaCancelar' }); }}>Cancelar la salida a bolsa</button>
        </div>
      )}
      <p className="secundario chico">Bloqueo después de salir: {D.lockUpSemanas} semanas sin poder vender (vos y los inversores de antes){s.tipo === 'directo' ? ', salvo en el listado directo' : ''}.</p>
    </div>
  );
}

function Prospecto({ e, s }: { e: Empresa; s: ProcesoSalida }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciar(e);
  const bancos = bancosPara(s.pais);
  const [bancoId, setBancoId] = useState(bancos[Math.min(1, bancos.length - 1)].id);
  const [nueva, setNueva] = useState(15);
  const [tuya, setTuya] = useState(0);
  const [spacId, setSpacId] = useState(spacsPara(e)[0]?.id ?? '');
  const [voto, setVoto] = useState(false);
  const r = requisitos(p, e, s.pais, s.tipo);
  const D = datosSalida(s.pais);
  const mb = PAISES[s.pais].moneda;
  const me = monedaDe(e.pais);
  const v = valorEnBolsa(p, e, s.pais).valor;
  const banco = BANCOS_COLOCADORES.find((b) => b.id === bancoId)!;
  const pre = v * D.descuentoRango;
  const plata = (pre * nueva) / 100 / (1 - nueva / 100);
  const legales = s.tipo === 'directo' ? D.directoCostoUSD : s.tipo === 'spac' ? D.legalesUSD * 1.5 : D.legalesUSD;
  return (
    <div className="tarjeta pila">
      <h3>Presentar el prospecto</h3>
      {!r.cumple && (
        <ul className="lista-requisitos">
          {r.lista.filter((x) => !x.ok).map((x, i) => <li key={i} className="neg">✗ {x.texto}</li>)}
        </ul>
      )}
      {s.tipo === 'ipo' && (
        <>
          <p className="chico">Elegí los bancos que van a colocar las acciones: los grandes cobran más pero llegan a más inversores (y no aceptan salidas chicas).</p>
          <div className="opciones-banco">
            {bancos.map((b) => (
              <button key={b.id} className={`tarjeta-interna opcion ${b.id === bancoId ? 'elegida' : ''}`} onClick={() => setBancoId(b.id)}>
                <b>{b.nombre}</b>
                <span className="chico">{b.descripcion}</span>
                <span className="chico secundario">Comisión {formatoPorcentaje(b.comision, 1)} · demanda × {formatoNumero(b.demanda, 2)}{b.minimoUSD > 0 ? ` · desde US$ ${formatoNumero(b.minimoUSD / 1e6, 0)} M` : ''}</span>
              </button>
            ))}
          </div>
          <div className="fila" style={{ flexWrap: 'wrap', gap: 16 }}>
            <label className="campo"><span>Acciones nuevas (parte de la empresa)</span><CampoNumero etiqueta="Acciones nuevas" valor={nueva} min={5} max={40} onCambio={(n) => setNueva(Math.max(5, Math.min(40, Math.round(n))))} sufijo="%" /></label>
            <label className="campo"><span>Acciones tuyas que vendés</span><CampoNumero etiqueta="Acciones tuyas que vendés" valor={tuya} min={0} max={15} onCambio={(n) => setTuya(Math.max(0, Math.min(15, Math.round(n))))} sufijo="%" /></label>
          </div>
          <p className="chico">
            A precio de rango entrarían unos <b>{formatoMonedaCorto(redondear(plata), mb)}</b> a la empresa (menos {formatoPorcentaje(banco.comision, 1)} de comisión){tuya > 0 ? <> y vos cobrarías unos <b>{formatoMonedaCorto(redondear(((pre + plata) * tuya) / 100), mb)}</b> antes de impuestos</> : null}. El precio final depende de la gira.
          </p>
        </>
      )}
      {s.tipo === 'spac' && (
        <div className="opciones-banco">
          {spacsPara(e).map((x) => (
            <button key={x.id} className={`tarjeta-interna opcion ${x.id === spacId ? 'elegida' : ''}`} onClick={() => setSpacId(x.id)}>
              <b>{x.nombre}</b>
              <span className="chico">La armó {x.patrocinador}. Tiene US$ {formatoNumero(x.cajaUSD / 1e6, 0)} millones de sus inversores.</span>
              <span className="chico secundario">El patrocinador se queda con el {formatoPorcentaje(x.promote, 0)} de las acciones de la SPAC.</span>
            </button>
          ))}
        </div>
      )}
      {s.tipo === 'directo' && <p className="chico">Sin bancos: tus asesores preparan el prospecto y, cuando lo aprueban, la acción empieza a cotizar al precio que digan las órdenes del primer día.</p>}
      {D.votosMultiples > 1 && (
        <label className="chico" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <input type="checkbox" style={{ flex: 'none', marginTop: 3 }} checked={voto} onChange={(ev) => setVoto(ev.target.checked)} />
          <span>
            <b>Tus acciones con <Termino id="votoMultiple">voto múltiple</Termino></b> ({D.votosMultiples} votos cada una): controlás la empresa aunque tengas menos de la mitad de las acciones. A cambio, algunos fondos no compran y el mercado la valora {formatoPorcentaje(D.descuentoVotoMultiple, 0)} menos.
          </span>
        </label>
      )}
      <p className="chico secundario">Abogados, prospecto y tasas: {formatoMoneda(deUSD(p, e.pais, legales), me)}.{s.fracasos > 0 ? ` Ya postergaste ${s.fracasos} vez${s.fracasos > 1 ? 'es' : ''}: los inversores se acuerdan.` : ''}</p>
      <div>
        <button
          className="boton primario"
          disabled={!r.cumple}
          onClick={() => financiar(s.tipo === 'ipo' ? { tipo: 'salidaPresentar', bancoId, fraccionNueva: nueva / 100, fraccionFundador: tuya / 100, votoMultiple: voto } : s.tipo === 'spac' ? { tipo: 'salidaPresentar', spacId, votoMultiple: voto } : { tipo: 'salidaPresentar', votoMultiple: voto })}
        >
          {s.tipo === 'spac' ? 'Firmar la fusión' : 'Presentar el prospecto'}
        </button>
      </div>
    </div>
  );
}

function FijarPrecio({ e, s }: { e: Empresa; s: ProcesoSalida }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciar(e);
  const mb = PAISES[s.pais].moneda;
  const [r0, r1] = s.rango!;
  const medio = (r0 + r1) / 2;
  // Precio por defecto: el más alto del rango que todavía tiene el doble de pedidos (o el piso).
  const sugerido = Math.max(r0 * 0.7, Math.min(r1, medio * Math.cbrt((s.interes ?? 1) / 2)));
  const [precio, setPrecio] = useState(Math.round(sugerido) / 100);
  const pc = precio * 100;
  const c = cobertura(s, pc);
  const N = totalAcciones(e);
  const pre = pc * N;
  const plata = (pre * s.fraccionNueva) / (1 - s.fraccionNueva);
  const fundador = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  const parte = fundador ? fundador.acciones / N : 0;
  const banco = BANCOS_COLOCADORES.find((b) => b.id === s.bancoId);
  const aviso = c < 1 ? 'No alcanza: a este precio no hay pedidos para todo lo que vendés.' : c < 1.5 ? 'Justo: el primer día puede caer.' : c > 6 ? 'Muchísima demanda: estás dejando plata sobre la mesa (el primer día va a saltar).' : 'Buena demanda.';
  return (
    <div className="tarjeta pila">
      <h3>Fijar el precio</h3>
      <p className="chico">
        Rango de los bancos: {formatoMoneda(redondear(r0), mb, true)} a {formatoMoneda(redondear(r1), mb, true)}. Al medio del rango piden <b>{formatoNumero(s.interes ?? 0, 1)} veces</b> lo que vendés. Más caro, más plata pero menos demanda; si no alcanza, no se puede salir. Tenés {Math.max(0, (s.finEtapa ?? p.semana) - p.semana)} semanas para decidir.
      </p>
      <div className="fila" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
        <label className="campo"><span>Precio por acción ({mb === 'USD' ? 'dólares' : 'pesos'})</span><CampoNumero etiqueta="Precio por acción" valor={precio} min={0.01} paso={precio < 5 ? 0.01 : precio < 50 ? 0.1 : 1} onCambio={(n) => setPrecio(Math.max(0.01, n))} /></label>
        <button className="boton chico" onClick={() => setPrecio(Math.round(r0) / 100)}>Piso del rango</button>
        <button className="boton chico" onClick={() => setPrecio(Math.round(medio) / 100)}>Medio</button>
        <button className="boton chico" onClick={() => setPrecio(Math.round(r1) / 100)}>Techo</button>
      </div>
      <div className="metricas">
        <div className="metrica"><span className="etq">Pedidos a este precio</span><span className={`val ${c < 1 ? 'neg' : ''}`}>{formatoNumero(c, 1)} veces</span><span className="pie">{aviso}</span></div>
        <div className="metrica"><span className="etq">Valor de la empresa</span><span className="val">{formatoMonedaCorto(redondear(pre + plata), mb)}</span><span className="pie">después de la plata nueva</span></div>
        <div className="metrica"><span className="etq">Entra a la empresa</span><span className="val">{formatoMonedaCorto(redondear(plata * (1 - (banco?.comision ?? 0))), mb)}</span><span className="pie">neto de la comisión de {banco?.nombre}</span></div>
        <div className="metrica"><span className="etq">Tu parte vale</span><span className="val">{formatoMonedaCorto(redondear((pre + plata) * Math.max(0, parte * (1 - s.fraccionNueva) - s.fraccionFundador)), mb)}</span><span className="pie">al precio de salida</span></div>
      </div>
      <div className="fila" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="boton primario" disabled={c < 1} onClick={() => financiar({ tipo: 'salidaPrecio', precio: pc })}>Fijar el precio y salir a cotizar</button>
        <button className="boton" onClick={() => financiar({ tipo: 'salidaPosponer' })}>Posponer</button>
      </div>
    </div>
  );
}

// ---------------- Cotizando ----------------

function EnLaBolsa({ e }: { e: Empresa }) {
  const { partida: p, ir } = useJuego();
  const c = e.financiamiento.cotizacion!;
  const pub = empresaPublicaDe(p, e);
  const mb = PAISES[c.pais].moneda;
  if (!pub) return null;
  const fundador = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  const parte = fundador ? fundador.acciones / Math.max(1, totalAcciones(e)) : 0;
  const votos = votosFundador(e);
  const valor = pub.precio * pub.acciones;
  const h = puntos(pub.historial);
  const bloqueo = c.lockUpHasta - p.semana;
  const ur = pub.ultimoResultado;
  const minimo = estadoMinimo(p, e);
  return (
    <div className="pila">
      <div className="tarjeta pila">
        <div className="fila" style={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0 }}>{e.nombre} cotiza en la {MERCADOS_BOLSA[c.pais].nombre} <span className="secundario">({c.ticker})</span></h2>
          <button className="boton chico" onClick={() => ir('bolsa')}>Ver la bolsa</button>
        </div>
        <div className="metricas">
          <div className="metrica"><span className="etq">Precio</span><span className="val">{formatoMoneda(redondear(pub.precio), mb, true)}</span><span className="pie">Desde la salida {formatoPorcentaje(pub.precio / c.precioSalida - 1, 0)} · semana {formatoPorcentaje(pub.precio / pub.precioSemanaAnterior - 1, 1)}</span></div>
          <div className="metrica"><span className="etq"><Termino id="capitalizacion">Vale en la bolsa</Termino></span><span className="val">{formatoMonedaCorto(redondear(valor), mb)}</span><span className="pie">{formatoNumero(pub.acciones)} acciones</span></div>
          <div className="metrica"><span className="etq">Tu parte</span><span className="val">{formatoMonedaCorto(redondear(valor * parte), mb)}</span><span className="pie">{formatoPorcentaje(parte, 1)} de la empresa{c.votoMultiple ? ` · ${formatoPorcentaje(votos, 0)} de los votos` : ''}</span></div>
          <div className="metrica"><span className="etq"><Termino id="lockUp">Bloqueo (lock-up)</Termino></span><span className="val">{bloqueo > 0 ? `${bloqueo} semanas` : 'Terminado'}</span><span className="pie">{bloqueo > 0 ? 'Vos y los inversores de antes no pueden vender' : 'Podés vender en las ventanas'}</span></div>
        </div>
        <p className="chico">
          Salió a {formatoMoneda(redondear(c.precioSalida), mb, true)} y el primer día {c.primerDia >= 0 ? 'subió' : 'cayó'} {formatoPorcentaje(Math.abs(c.primerDia), 0)}.{c.recaudado > 0 ? ` Entraron ${formatoMoneda(c.recaudado, monedaDe(e.pais))} a la caja.` : ''} En un año: {variacion(pub.historial, p.semana, 52) != null ? formatoPorcentaje(variacion(pub.historial, p.semana, 52)!, 0) : 'todavía no pasó un año'}.
        </p>
        {ur && (
          <p className="chico">
            <b>Último trimestre:</b> {ur.ganancia >= 0 ? 'ganaste' : 'perdiste'} {formatoMonedaCorto(Math.abs(ur.ganancia), mb)}; esperaban {ur.esperado >= 0 ? 'ganar' : 'perder'} {formatoMonedaCorto(Math.abs(ur.esperado), mb)}. La acción {ur.movimiento >= 0 ? 'subió' : 'cayó'} {formatoPorcentaje(Math.abs(ur.movimiento), 1)}.
          </p>
        )}
        <GraficoLineas titulo={`Precio de la acción (${mb === 'USD' ? 'dólares' : 'pesos'})`} sinCero alto={200} etiquetas={h.map((x) => etiquetaMes(fecha(x.s, p.anioInicio)))} series={[{ id: 'p', nombre: 'Precio', valores: h.map((x) => x.v / 100) }]} formato={(v) => formatoNumero(v, v < 10 ? 2 : 0)} />
      </div>
      {minimo?.debajo && c.debajoDesde != null && (
        <div className="tarjeta pila aviso-bolsa">
          <h3>Aviso de la bolsa</h3>
          <p className="chico">{minimo.texto} Si sigue así {Math.max(0, 6 + datosSalida(c.pais).semanasParaCorregir - (p.semana - c.debajoDesde))} semanas más, la empresa deja de cotizar (<Termino id="deslistado">qué significa</Termino>).{datosSalida(c.pais).precioMinimoUSD > 0 ? ' Agrupar acciones (abajo) sube el precio de cada una.' : ''}</p>
        </div>
      )}
      {c.activista && <TarjetaActivista e={e} />}
      <VenderAcciones e={e} />
      <Proyeccion e={e} />
      <CajaYAcciones e={e} />
    </div>
  );
}

function TarjetaActivista({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciar(e);
  const c = e.financiamiento.cotizacion!;
  const a = c.activista!;
  const asamblea = apoyoEnAsamblea(p, e);
  const pedido = a.pedido === 'recompra' ? 'Que la empresa use la plata quieta para recomprar acciones.' : a.pedido === 'costos' ? 'Que recortes gastos hasta ganar lo que ganan las del sector, en un año.' : 'Dos lugares en el directorio para cambiar la estrategia.';
  return (
    <div className="tarjeta pila aviso-bolsa">
      <h3><Termino id="activista">Activista</Termino>: {a.nombre} tiene el {formatoPorcentaje(a.fraccion, 1)}</h3>
      <p className="chico"><b>Pide:</b> {pedido}</p>
      {a.estado === 'pide' && (
        <>
          <p className="chico">Tenés {Math.max(0, a.hasta - p.semana)} semanas para contestar. Si no, va a la asamblea igual.</p>
          <p className="chico">
            En una votación hoy tendrías <Valor texto={formatoPorcentaje(asamblea.apoyo, 0)} titulo="Votos a tu favor en la asamblea" pasos={asamblea.pasos} /> de los votos (hace falta más de la mitad).
          </p>
          <div className="fila" style={{ flexWrap: 'wrap', gap: 8 }}>
            <button className="boton" onClick={() => financiar({ tipo: 'bolsaActivista', respuesta: 'aceptar' })}>Aceptar lo que pide</button>
            <button className="boton" onClick={() => financiar({ tipo: 'bolsaActivista', respuesta: 'pelear' })}>Pelear en la asamblea</button>
          </div>
        </>
      )}
      {a.estado === 'pelea' && <p className="chico">La asamblea vota en {Math.max(0, (a.asamblea ?? p.semana) - p.semana)} semanas. Hoy tendrías <Valor texto={formatoPorcentaje(asamblea.apoyo, 0)} titulo="Votos a tu favor en la asamblea" pasos={asamblea.pasos} /> de los votos: que la acción suba ayuda.</p>}
      {a.estado === 'acuerdo' && <p className="chico">Aceptaste. {a.compromiso?.margen != null ? `Tenés hasta dentro de ${Math.max(0, a.compromiso.hasta - p.semana)} semanas para ganar ${formatoPorcentaje(a.compromiso.margen, 0)} de lo que vendés.` : 'El fondo mira de cerca y se va a ir cuando consiga lo que quería.'}</p>}
    </div>
  );
}

function VenderAcciones({ e }: { e: Empresa }) {
  const { partida: p, explicar } = useJuego();
  const financiar = useFinanciar(e);
  const [pct, setPct] = useState(10);
  const v = ventanaVenta(p, e);
  const sim = simularVenta(p, e, pct / 100);
  const me = monedaDe(e.pais);
  if (!sim) return null;
  return (
    <div className="tarjeta pila">
      <h3>Vender tus acciones</h3>
      <p className="chico">{v.texto} <Termino id="ventanaVenta">¿Qué es la ventana?</Termino></p>
      <div className="fila" style={{ flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
        <label className="campo"><span>Parte de tus acciones</span><CampoNumero etiqueta="Parte de tus acciones" valor={pct} min={1} max={100} onCambio={(n) => setPct(Math.max(1, Math.min(100, Math.round(n))))} sufijo="%" /></label>
      </div>
      <div className="metricas">
        <div className="metrica"><span className="etq">Te queda en el bolsillo</span><span className="val"><Valor texto={formatoMonedaCorto(sim.neto, me)} titulo="Lo que cobrás al vender" pasos={sim.pasos} /></span><span className="pie">{formatoMonedaCorto(sim.impuesto, me)} de impuesto</span></div>
        <div className="metrica"><span className="etq">La acción cae</span><span className="val neg">{formatoPorcentaje(sim.caida, 1)}</span><span className="pie">vender mucho de golpe se nota</span></div>
        <div className="metrica"><span className="etq">Tu parte después</span><span className="val">{formatoPorcentaje(sim.parteDespues, 1)}</span><span className="pie">de la empresa</span></div>
      </div>
      <div className="fila" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="boton primario" disabled={!v.abierta} onClick={() => financiar({ tipo: 'bolsaVender', parte: pct / 100 })}>Vender</button>
        <button className="boton chico" onClick={() => explicar({ titulo: 'Vender tus acciones', valor: formatoMonedaCorto(sim.neto, me), pasos: sim.pasos })}>¿De dónde sale?</button>
      </div>
    </div>
  );
}

function Proyeccion({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciar(e);
  const c = e.financiamiento.cotizacion!;
  const actual = c.guia ?? 'realista';
  const [guia, setGuia] = useState<GuiaBolsa>(actual);
  const pub = empresaPublicaDe(p, e)!;
  const mb = PAISES[c.pais].moneda;
  const espera = c.guiaSemana != null ? Math.max(0, 13 - (p.semana - c.guiaSemana)) : 0;
  return (
    <div className="tarjeta pila">
      <h3><Termino id="guidance">Lo que le prometés al mercado</Termino></h3>
      <p className="chico">Para el próximo trimestre los analistas esperan que {pub.esperado >= 0 ? 'ganes' : 'pierdas'} <b>{formatoMonedaCorto(Math.abs(pub.esperado), mb)}</b>. Tu proyección hoy: <b>{NOMBRE_GUIA[actual].toLowerCase()}</b>.</p>
      <Segmentado etiqueta="Proyección" opciones={(['prudente', 'realista', 'optimista'] as GuiaBolsa[]).map((g) => ({ id: g, nombre: NOMBRE_GUIA[g] }))} valor={guia} onCambio={setGuia} />
      <p className="chico secundario">{TEXTO_GUIA[guia]}</p>
      <div>
        <button className="boton" disabled={guia === actual || espera > 0} onClick={() => financiar({ tipo: 'bolsaGuia', guia })}>{espera > 0 ? `Podés cambiarla en ${espera} semanas` : 'Anunciar'}</button>
      </div>
    </div>
  );
}

function CajaYAcciones({ e }: { e: Empresa }) {
  const { partida: p } = useJuego();
  const financiar = useFinanciar(e);
  const c = e.financiamiento.cotizacion!;
  const me = monedaDe(e.pais);
  const max = maximoRecompra(e);
  const [monto, setMonto] = useState(Math.round(max / 2 / 100));
  const [emision, setEmision] = useState(10);
  const [factor, setFactor] = useState(2);
  const montoC = Math.min(max, monto * 100);
  const rec = montoC > 0 ? simularRecompra(p, e, montoC) : null;
  const em = simularEmision(p, e, emision / 100);
  const pub = empresaPublicaDe(p, e)!;
  const mb = PAISES[c.pais].moneda;
  return (
    <div className="tarjeta pila">
      <h3>La caja y las acciones</h3>
      <div className="grilla-bolsa-decisiones">
        <div className="tarjeta-interna pila">
          <b><Termino id="recompraAcciones">Recomprar acciones</Termino></b>
          <p className="chico">Se puede usar hasta {formatoMonedaCorto(max, me)} (hay que dejar seis meses de gastos en la caja).</p>
          <label className="campo"><span>Monto ({me === 'USD' ? 'dólares' : 'pesos'})</span><CampoNumero etiqueta="Monto de la recompra" valor={monto} min={0} max={Math.floor(max / 100)} paso={Math.max(1, Math.round(max / 100 / 20))} onCambio={(n) => setMonto(Math.max(0, Math.min(Math.floor(max / 100), Math.round(n))))} /></label>
          {rec && <p className="chico">Tu parte pasa a {formatoPorcentaje(rec.parteDespues, 1)}; la acción <Valor texto={`+${formatoPorcentaje(rec.suba, 1)}`} titulo="Recompra" pasos={rec.pasos} />.</p>}
          <div><button className="boton" disabled={!rec || rec.acciones <= 0} onClick={() => financiar({ tipo: 'bolsaRecompra', monto: montoC })}>Recomprar</button></div>
        </div>
        <div className="tarjeta-interna pila">
          <b><Termino id="emisionAcciones">Emitir acciones nuevas</Termino></b>
          <p className="chico">Entra plata a la empresa; todos quedan con una parte menor.</p>
          <label className="campo"><span>Parte de la empresa</span><CampoNumero etiqueta="Acciones nuevas" valor={emision} min={2} max={25} onCambio={(n) => setEmision(Math.max(2, Math.min(25, Math.round(n))))} sufijo="%" /></label>
          {em && <p className="chico">Entrarían <Valor texto={formatoMonedaCorto(em.monto - em.comision, me)} titulo="Emisión de acciones" pasos={em.pasos} />; tu parte baja a {formatoPorcentaje(em.parteDespues, 1)}.</p>}
          <div><button className="boton" onClick={() => financiar({ tipo: 'bolsaEmitir', fraccion: emision / 100 })}>Emitir</button></div>
        </div>
        <div className="tarjeta-interna pila">
          <b><Termino id="split">Dividir o agrupar acciones</Termino></b>
          <p className="chico">Hoy cada acción vale {formatoMoneda(redondear(pub.precio), mb, true)}. No cambia lo que vale la empresa.</p>
          <label className="campo">
            <span>Cambio</span>
            <select value={factor} onChange={(ev) => setFactor(Number(ev.target.value))}>
              {FACTORES_SPLIT.map((f) => <option key={f} value={f}>{f > 1 ? `Dividir: 1 pasa a ser ${f}` : `Agrupar: ${formatoNumero(1 / f)} pasan a ser 1`}</option>)}
            </select>
          </label>
          <p className="chico secundario">Cada acción quedaría en {formatoMoneda(redondear(pub.precio / factor), mb, true)}.</p>
          <div><button className="boton" onClick={() => financiar({ tipo: 'bolsaSplit', factor })}>{factor > 1 ? 'Dividir' : 'Agrupar'}</button></div>
        </div>
      </div>
      <p className="chico secundario">Los dividendos se reparten desde Finanzas: cuando la empresa cotiza, el precio baja lo que se reparte por acción.</p>
    </div>
  );
}
