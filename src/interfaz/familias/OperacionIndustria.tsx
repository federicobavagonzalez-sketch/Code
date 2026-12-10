// Fábricas (aires acondicionados y talleres de confección): las líneas, los turnos y la gente; los pedidos de
// otras marcas o la marca propia con su stock, sus canales y su plan; los insumos con sus materias primas;
// y cuándo conviene crecer (otra línea, ampliar el galpón, pasar a la marca propia).

import { useState } from 'react';
import { PAISES } from '../../datos/paises';
import { deUSD, desdeUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import {
  activos, calidadPlanta, capacidad, costoFason, costoInsumo, costoLinea, costoPorUnidad, costoVariable, datosAbastecimiento, datosLinea, datosProducto, datosRubro,
  disponibleParaInsumos, enCamino, genteNecesaria, indiceMateria, llegaATiempo, minimoCompra, minutosUnidad, MINUTOS_TURNO, planSemana, precioReferencia, sugerenciaCompra,
} from '../../motor/familias/industria';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoIndustria, PedidoCliente } from '../../motor/tipos';
import { CampoMoneda, CampoNumero, Deslizador, Interruptor, Metricas, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { ultimosMeses } from '../componentes/historia';
import { useJuego, type Pantalla } from '../juego';

const ESTADO = { activo: 'Se fabrica', desarrollo: 'En desarrollo', pausado: 'Fuera del catálogo' } as const;

export function OperacionIndustria({ e }: { e: Empresa }) {
  const { partida: p, hacer, ir } = useJuego();
  const o = e.operacion as EstadoIndustria;
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const ropa = e.rubro === 'indumentaria';
  const insumoNombre = ropa ? 'tela' : 'kits';
  const act = activos(o);
  const iva = PAISES[e.pais].impuestos.iva;
  const caja = e.libro.saldos.caja;
  const stock = o.modo === 'stock';
  const clienteManda = D.pedidos.insumoDelCliente && !stock;
  const s = o.semana;
  const cap = capacidad(p, e);
  const cal = calidadPlanta(p, e);
  const cpu = costoPorUnidad(e);
  const ab = datosAbastecimiento(e, o.abastecimiento);
  const enObra = o.lineas.filter((l) => l.semanasObra > 0);
  const listas = o.lineas.filter((l) => l.semanasObra <= 0);
  const unidad = (id: string) => (ropa ? 'prendas' : 'equipos') + (act.length > 1 ? ` de ${datosProducto(e, id).corto}` : '');

  // Lo que pasa esta semana en la planta.
  const usoSemana = s.minutosDisponibles > 0 ? s.minutosUsados / s.minutosDisponibles : 0;
  const principal = act[0]?.id ?? D.productos[0].id;
  const porSemana = cap.minutos / Math.max(1, minutosUnidad(e, principal));
  const ef = o.efectos;
  // Lo que la planta quiere fabricar y no puede porque falta la tela o los kits (y cuándo llegan).
  const plan = planSemana(p, e);
  const sinInsumo = clienteManda ? [] : act.filter((x) => (plan[x.id] ?? 0) > 0 && x.insumo.unidades <= 0).map((x) => {
    const llega = o.compras.filter((c) => c.productoId === x.id).reduce((m, c) => Math.min(m, c.semanaLlegada), Infinity);
    return { nombre: datosProducto(e, x.id).nombre, semanas: Number.isFinite(llega) ? Math.max(1, llega - p.semana) : null };
  });

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      {(ef.huelga > 0 || ef.corte > 0 || o.lineas.some((l) => l.parada > 0) || ef.retiro > 0 || ef.certificacion > 0 || ef.importados > 0.05 || ef.semanasModa > 0 || ef.semanasDescuento > 0) && (
        <div className="tarjeta pila" style={{ gap: 6 }}>
          {ef.huelga > 0 && <p className="nota peligro chico">Planta parada por un paro o una clausura: casi no se fabrica ({ef.huelga} semana{ef.huelga > 1 ? 's' : ''} más).</p>}
          {ef.corte > 0 && <p className="nota aviso chico">Cortes de luz en la zona: la planta trabaja a media máquina ({ef.corte} semanas más).</p>}
          {o.lineas.filter((l) => l.parada > 0).map((l) => <p key={l.id} className="nota peligro chico">La {datosLinea(e, l).nombre.toLowerCase()} está parada por una rotura: {l.parada} semanas más.</p>)}
          {ef.retiro > 0 && <p className="nota aviso chico">Hay una revisión de equipos en marcha: las fallas cuestan el doble ({ef.retiro} semanas más).</p>}
          {ef.certificacion > 0 && <p className="nota aviso chico">Se están volviendo a ensayar los modelos por la norma nueva: las cadenas compran menos ({ef.certificacion} semanas más).</p>}
          {ef.importados > 0.05 && <p className="nota aviso chico">Hay importados baratos en el mercado: vendés menos hasta que se acomode.</p>}
          {ef.semanasModa > 0 && <p className={`nota ${ef.moda >= 0 ? 'exito' : 'aviso'} chico`}>{ef.moda >= 0 ? 'Lo tuyo está de moda: la ropa de temporada se vende más' : 'Tu colección pasó de moda: la ropa de temporada se vende menos'} ({ef.semanasModa} semanas más).</p>}
          {ef.semanasDescuento > 0 && ef.descuentoCadena > 0 && <p className="nota chico">La cadena se queda con {formatoPorcentaje(ef.descuentoCadena, 0)} más de bonificación ({ef.semanasDescuento} semanas más).</p>}
        </div>
      )}

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo={ropa ? 'Prendas por mes' : 'Equipos por mes'}
            descripcion={stock ? 'Lo que se fabricó y lo que se vendió. Si se fabrica más de lo que se vende, crece el stock (y la plata parada).' : 'Lo que se fabricó y lo que se entregó a las marcas.'}
            etiquetas={etiquetas}
            series={[
              { id: 'f', nombre: 'Fabricadas', valores: cierres.map((c) => c.indicadores.fabricadas ?? 0) },
              { id: 'v', nombre: stock ? 'Vendidas' : 'Entregadas', valores: cierres.map((c) => c.indicadores.unidades ?? 0) },
            ]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Uso de la planta"
            descripcion="Qué parte de los minutos que podía trabajar la gente se usaron para fabricar. Lo parado se paga igual."
            etiquetas={etiquetas}
            series={[{ id: 'u', nombre: 'Uso', valores: cierres.map((c) => Math.round((c.indicadores.utilizacion ?? 0) * 100)) }]}
            formato={(v) => `${formatoNumero(v)}%`}
            enteros
          />
        </div>
      </div>

      <div className="tarjeta pila">
        <div className="cabecera">
          <h2>La planta</h2>
          <span className="secundario chico">{listas.length} línea{listas.length === 1 ? '' : 's'} funcionando{enObra.length > 0 ? ` · ${enObra.length} en obra` : ''} · entran {o.galpon.maxLineas} en el galpón</span>
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>Línea</th>
                <th className="n">Gente por turno</th>
                <th className="n">Hace por semana</th>
                <th className="n">Desgaste</th>
                <th className="n">Estado</th>
              </tr>
            </thead>
            <tbody>
              {o.lineas.map((l) => {
                const dl = datosLinea(e, l);
                const u = (dl.personasPorTurno * dl.rinde * MINUTOS_TURNO * o.turnos) / Math.max(1, minutosUnidad(e, principal));
                return (
                  <tr key={l.id}>
                    <td className="ancho">
                      <b>{dl.nombre}</b>
                      <div className="secundario muychico">{dl.descripcion}</div>
                    </td>
                    <td className="n" data-etiqueta="Gente por turno">{dl.personasPorTurno}</td>
                    <td className="n" data-etiqueta="Hace por semana">unas {formatoNumero(Math.round(u / 10) * 10)} {unidad(principal)}</td>
                    <td className="n" data-etiqueta="Desgaste"><span className={l.desgaste > 0.5 ? 'neg' : ''}>{formatoPorcentaje(l.desgaste, 0)}</span></td>
                    <td className="n" data-etiqueta="Estado">
                      <span className={`estado ${l.semanasObra > 0 ? 'aviso' : l.parada > 0 ? 'alerta' : 'bien'}`}>{l.semanasObra > 0 ? `En obra: ${l.semanasObra} sem.` : l.parada > 0 ? `Rota: ${l.parada} sem.` : 'Funcionando'}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {listas.length > 0 && (
          <p className="chico">
            Esta semana: <b>{formatoNumero(s.fabricadas)}</b> fabricadas · <Termino id="utilizacion">uso</Termino> <b>{formatoPorcentaje(usoSemana, 0)}</b> · capacidad <Valor texto={`${formatoNumero(Math.round(porSemana))} ${unidad(principal)} por semana`} titulo="Capacidad de la planta" pasos={cap.pasos} /> · gente{' '}
            <b className={cap.dotacion < 0.95 ? 'neg' : ''}>{formatoPorcentaje(Math.min(1, cap.dotacion), 0)}</b> de la que hace falta ({formatoNumero(genteNecesaria(o, e))} personas) · <Valor texto={`calidad ${formatoNumero(cal.valor, 0)}`} titulo="Calidad de lo que sale de la planta" pasos={cal.pasos} />
            {cpu.unidades > 0 && <> · <Termino id="costoUnidad">costo por unidad</Termino> <Valor texto={formatoMoneda(cpu.valor, moneda)} titulo="Costo por unidad (últimos 3 meses)" pasos={cpu.pasos} /></>}
          </p>
        )}
        {listas.length > 0 && sinInsumo.length > 0 && (
          <p className="nota aviso chico">
            Sin {insumoNombre} para fabricar:{' '}
            {sinInsumo.map((x) => `${x.nombre} (${x.semanas == null ? 'no hay nada encargado' : x.semanas === 1 ? 'llega la semana que viene' : `llega en ${x.semanas} semanas`})`).join(' · ')}.
            {' '}La gente está igual y se paga: {ropa ? 'la tela' : 'los kits'} {ropa ? 'conviene encargarla' : 'conviene encargarlos'} antes de que se acabe{ropa ? '' : 'n'}.
          </p>
        )}
        <div className="grilla dos">
          <div className="pila" style={{ gap: 8 }}>
            <label className="campo">
              <span><Termino id="turnos">Turnos</Termino></span>
              <Segmentado opciones={[{ id: 1, nombre: 'Uno' }, { id: 2, nombre: 'Dos' }, { id: 3, nombre: 'Tres (con noche)' }]} valor={o.turnos} onCambio={(v) => accion({ tipo: 'turnos', turnos: v }, false)} />
            </label>
            <p className="secundario muychico">
              Cada turno suma la misma gente otra vez y casi la misma capacidad, sin comprar máquinas. Las máquinas se gastan más y el turno noche cobra {formatoPorcentaje(D.turnoNoche.recargo, 0)} más y rinde menos. Si bajás de turnos, la gente que sobra se despide (con indemnización).
            </p>
            <Interruptor valor={o.mantenimiento} onCambio={(v) => accion({ tipo: 'mantenimiento', activo: v }, false)}>
              Mantenimiento preventivo ({formatoMoneda(desdeUSD(p, e.pais, D.mantenimiento.preventivoMesUSD, 'servicios'), moneda)} por línea por mes): las máquinas se gastan menos y casi no se rompen
            </Interruptor>
          </div>
          <div className="pila" style={{ gap: 8 }}>
            <label className="campo">
              <span>Control de calidad</span>
              <Segmentado opciones={[{ id: 'basico', nombre: 'Básico' }, { id: 'normal', nombre: 'Normal' }, { id: 'estricto', nombre: 'Estricto' }]} valor={o.control} onCambio={(v) => accion({ tipo: 'control', valor: v }, false)} />
            </label>
            <p className="secundario muychico">
              Básico: {D.controlCalidad.basico.personasPorLinea} persona por línea y turno, {formatoNumero(D.controlCalidad.basico.falla, 1)} veces más <Termino id="fallas">fallas</Termino>. Normal: {D.controlCalidad.normal.personasPorLinea}. Estricto: {D.controlCalidad.estricto.personasPorLinea}, la mitad de fallas. Hoy fallan {formatoPorcentaje(o.tasaFallas, 1)} de las unidades; cada falla es un arreglo en garantía y baja lo que se dice de tu fábrica.
            </p>
          </div>
        </div>
        <Crecer e={e} accion={accion} caja={caja} />
      </div>

      {stock ? <MarcaPropia e={e} accion={accion} /> : <Pedidos e={e} accion={accion} />}

      {!clienteManda && <Insumos e={e} accion={accion} />}
      {clienteManda && D.abastecimiento.some((x) => x.inversionUSD > 0) && (
        <div className="tarjeta pila">
          <h2>Insumos</h2>
          <p className="secundario chico">
            Mientras fabriques para otras marcas, los {insumoNombre} los mandan ellas: no ponés plata en insumos ni te afecta el precio del {ropa ? 'algodón' : 'cobre'}. Si lanzás tu marca, los vas a tener que comprar vos ({ab.nombre.toLowerCase()}: tardan {ab.semanas} semanas en llegar).
          </p>
        </div>
      )}

      <Modelo e={e} accion={accion} ir={ir} />

      <ProductosNuevos e={e} accion={accion} caja={caja} iva={iva} />
    </div>
  );
}

type Accion = (a: Record<string, unknown>, silencioso?: boolean) => void;

/** Otra línea o un galpón más grande. */
function Crecer({ e, accion, caja }: { e: Empresa; accion: Accion; caja: number }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoIndustria;
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const iva = PAISES[e.pais].impuestos.iva;
  const lleno = o.lineas.length >= o.galpon.maxLineas;
  const arr = D.arranques.find((x) => x.id === o.arranque) ?? D.arranques[0];
  const obraGalpon = desdeUSD(p, e.pais, arr.m2 * (e.rubro === 'electrodomesticos' ? 180 : 120), 'obras');
  const tipos = (['manual', 'automatica'] as const).map((t) => ({ t, d: D.lineas[t], c: costoLinea(p, e, t) }));
  return (
    <div className="pila" style={{ gap: 8 }}>
      <h3>Crecer</h3>
      <p className="secundario muychico">
        Antes de comprar otra línea conviene llenar la que hay: un segundo turno duplica la capacidad sin poner plata. Una línea nueva lleva obra y tiempo, y su gente se contrata sola un poco antes de que esté lista.
      </p>
      <div className="fila">
        {tipos.map(({ t, d, c }) => (
          <button
            key={t}
            className="boton chico"
            disabled={lleno || o.galpon.semanasObra > 0 || caja < (c.maquinas + c.obra) * (1 + iva)}
            title={`${d.descripcion} ${d.personasPorTurno} personas por turno.`}
            onClick={() => { if (confirm(`¿Instalar una ${d.nombre.toLowerCase()}? Cuesta ${formatoMoneda(c.maquinas + c.obra, moneda)} más IVA (máquinas y obra) y tarda ${d.semanasObra} semanas.`)) accion({ tipo: 'linea', valor: t }, false); }}
          >
            {d.nombre} ({formatoMoneda(c.maquinas + c.obra, moneda)}, {d.semanasObra} sem.)
          </button>
        ))}
        <button
          className="boton chico"
          disabled={o.galpon.semanasObra > 0 || caja < obraGalpon * (1 + iva)}
          onClick={() => { if (confirm(`¿Ampliar el galpón? Cuesta ${formatoMoneda(obraGalpon, moneda)} más IVA de obra y el alquiler sube ${formatoMoneda(desdeUSD(p, e.pais, arr.alquilerUSD, 'alquileres'), moneda)} por mes desde ahora.`)) accion({ tipo: 'galpon' }, false); }}
        >
          {o.galpon.semanasObra > 0 ? `Ampliando el galpón: ${o.galpon.semanasObra} sem.` : `Ampliar el galpón (${formatoMoneda(obraGalpon, moneda)})`}
        </button>
      </div>
      {lleno && o.galpon.semanasObra <= 0 && <p className="secundario muychico">El galpón está lleno: para otra línea hay que ampliarlo.</p>}
      {!lleno && o.galpon.semanasObra <= 0 && caja < (tipos[0].c.maquinas + tipos[0].c.obra) * (1 + iva) && (
        <p className="secundario muychico">Las máquinas y la obra se pagan al contado y hoy la caja no alcanza ni para la más barata ({formatoMoneda(Math.round((tipos[0].c.maquinas + tipos[0].c.obra) * (1 + iva)), moneda)} con IVA). Se puede juntar ganando plata, con un préstamo o sumando socios.</p>
      )}
    </div>
  );
}

/** Fabricar para otras marcas: los pedidos ofrecidos y los que hay que entregar. */
function Pedidos({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoIndustria;
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const ofrecidos = o.pedidos.filter((x) => x.estado === 'ofrecido');
  const aceptados = o.pedidos.filter((x) => x.estado === 'aceptado').sort((a, b) => a.semanaEntrega - b.semanaEntrega);
  const ultimos = o.pedidos.filter((x) => x.estado === 'entregado' || x.estado === 'cancelado').slice(-4).reverse();
  const idFason = activos(o)[0]?.id ?? D.productos[0].id;
  const fason = costoFason(p, e, idFason);
  const margenFason = D.pedidos.margenFason[e.pais];
  const ropa = e.rubro === 'indumentaria';
  const nombreFason = D.productos.find((x) => x.id === idFason);
  const unidadFason = ropa ? `${nombreFason?.corto.replace(/s$/, '') ?? 'prenda'}` : `equipo (${nombreFason?.nombre.toLowerCase() ?? 'el más común'})`;
  const precioFila = (x: PedidoCliente) => {
    const cv = costoVariable(p, e, x.productoId);
    return { cv, margen: x.precio > 0 ? 1 - cv / x.precio : 0 };
  };
  return (
    <div className="tarjeta pila">
      <div className="cabecera">
        <h2>Pedidos de otras marcas</h2>
        <span className="secundario chico">{aceptados.length} para entregar · {ofrecidos.length} ofrecidos</span>
      </div>
      <p className="secundario chico">
        Las marcas te encargan lotes con fecha de entrega. Cada semana de atraso cuesta {formatoPorcentaje(D.pedidos.multaSemanal, 0)} del pedido y a las {D.pedidos.cancelaTras} semanas se lo llevan sin pagar. Te encargan más si tenés más vendedores y buena fama (<Termino id="aTiempo">entregas a tiempo</Termino>, pocas fallas).{' '}
        {D.pedidos.insumoDelCliente ? `Te mandan los ${e.rubro === 'indumentaria' ? 'materiales' : 'kits'} y te pagan el trabajo.` : 'La tela la comprás vos: el precio incluye la prenda entera.'} Se cobra a {D.pedidos.plazoSemanas * 7} días de entregar.
      </p>
      <p className="chico">
        <Termino id="fason">Tarifa</Termino> de referencia por {unidadFason}: <Valor texto={formatoMoneda(Math.round(fason.total * (1 + margenFason)), moneda)} titulo={`Lo que pagan las marcas por ${ropa ? 'una prenda' : 'armar un equipo'}`} pasos={[
          `Lo que le cuesta a una planta típica del país (con la línea usada al 85%):`,
          ...(fason.insumo > 0 ? [`Tela y avíos comprados en el país: ${formatoMoneda(fason.insumo, moneda)}`] : []),
          `Gente de la línea y de control, con cargas: ${formatoMoneda(fason.mano, moneda)}`,
          `Galpón, luz, mantenimiento y seguro: ${formatoMoneda(fason.planta, moneda)}`,
          `${ropa ? 'Hilos, etiquetas y bolsas' : 'Materiales chicos (gas, caños, embalaje)'}: ${formatoMoneda(fason.otros, moneda)}`,
          `Total ${formatoMoneda(fason.total, moneda)} + ${formatoPorcentaje(margenFason, 0)} de margen = ${formatoMoneda(Math.round(fason.total * (1 + margenFason)), moneda)}`,
          e.pais === 'AR' ? 'En la Argentina el margen es mayor: importar es caro y lento, y las marcas pagan más por fabricar en el país.' : 'En EE. UU. compiten con fábricas de todo el mundo: el margen es chico.',
          'Cada marca ajusta un poco según tu fama; los pedidos urgentes pagan 15% más. Vendedores, administración e impuestos salen de ese margen.',
        ]} />
      </p>
      <Interruptor valor={o.autoAceptar} onCambio={(v) => accion({ tipo: 'autoAceptar', activo: v }, false)}>Aceptar solos los pedidos que llegan a tiempo y dejan algo sobre los materiales</Interruptor>

      {ofrecidos.length > 0 && (
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>Ofrecido</th>
                <th className="n">Unidades</th>
                <th className="n">Precio por unidad</th>
                <th className="n">Materiales y energía</th>
                <th className="n">Entrega</th>
                <th className="n">¿Llegás?</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {ofrecidos.map((x) => {
                const { cv, margen } = precioFila(x);
                const t = llegaATiempo(p, e, x);
                return (
                  <tr key={x.id}>
                    <td className="ancho">
                      <b>{x.cliente}</b> {x.urgente && <span className="estado aviso">Urgente</span>}
                      <div className="secundario muychico">{datosProducto(e, x.productoId).nombre} · {x.vence - p.semana <= 0 ? 'la oferta vence esta semana' : x.vence - p.semana === 1 ? 'la oferta vence la semana que viene' : `la oferta vence en ${x.vence - p.semana} semanas`}</div>
                    </td>
                    <td className="n" data-etiqueta="Unidades">{formatoNumero(x.unidades)}</td>
                    <td className="n" data-etiqueta="Precio por unidad">
                      {formatoMoneda(x.precio, moneda)}
                      <div className="secundario muychico">total {formatoMoneda(x.precio * x.unidades, moneda)}</div>
                    </td>
                    <td className="n" data-etiqueta="Materiales y energía">
                      {formatoMoneda(cv, moneda)}
                      <div className={`muychico ${margen < 0.15 ? 'neg' : 'secundario'}`}>queda {formatoPorcentaje(margen, 0)} para la gente y la planta</div>
                    </td>
                    <td className="n" data-etiqueta="Entrega">en {x.semanaEntrega - p.semana} semanas</td>
                    <td className="n" data-etiqueta="¿Llegás?">
                      <span className={`estado ${t.llega ? 'bien' : 'alerta'}`}>{t.llega ? 'Sí' : 'No llegás'}</span>
                      <div className="secundario muychico">hacen falta {formatoNumero(Math.round(t.necesita / 60))} h, libres {formatoNumero(Math.round(t.libres / 60))} h</div>
                    </td>
                    <td className="n ancho">
                      <div className="fila">
                        <button className="boton chico" onClick={() => accion({ tipo: 'pedido', pedidoId: x.id, aceptar: true }, false)}>Aceptar</button>
                        <button className="boton chico fantasma" onClick={() => accion({ tipo: 'pedido', pedidoId: x.id, aceptar: false }, false)}>Rechazar</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {ofrecidos.length === 0 && aceptados.length === 0 && <p className="chico">Por ahora no hay pedidos. Llegan más con más vendedores (en Equipo) y mejor fama.</p>}

      {aceptados.length > 0 && (
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>Para entregar</th>
                <th className="n">Unidades</th>
                <th className="n">Cobrás</th>
                <th className="n">Entrega</th>
              </tr>
            </thead>
            <tbody>
              {aceptados.map((x) => {
                const atraso = p.semana - x.semanaEntrega;
                return (
                  <tr key={x.id}>
                    <td className="ancho">
                      <b>{x.cliente}</b>
                      <div className="secundario muychico">{datosProducto(e, x.productoId).nombre}</div>
                    </td>
                    <td className="n" data-etiqueta="Unidades">{formatoNumero(x.unidades)}</td>
                    <td className="n" data-etiqueta="Cobrás">{formatoMoneda(x.precio * x.unidades - x.multas, moneda)}{x.multas > 0 && <div className="neg muychico">multa {formatoMoneda(x.multas, moneda)}</div>}</td>
                    <td className="n" data-etiqueta="Entrega">
                      {atraso > 0 ? <span className="estado alerta">Atrasado {atraso} sem.</span> : <span className={`estado ${x.semanaEntrega - p.semana <= 1 ? 'aviso' : 'bien'}`}>{x.semanaEntrega - p.semana <= 0 ? 'esta semana' : x.semanaEntrega - p.semana === 1 ? 'la semana que viene' : `en ${x.semanaEntrega - p.semana} semanas`}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {ultimos.length > 0 && (
        <p className="secundario muychico">
          Últimos: {ultimos.map((x) => `${x.cliente} (${formatoNumero(x.unidades)} ${datosProducto(e, x.productoId).corto}, ${x.estado === 'cancelado' ? 'cancelado' : x.multas > 0 ? 'con atraso' : 'a tiempo'})`).join(' · ')}.
        </p>
      )}
    </div>
  );
}

/** Marca propia: productos, precios, stock, canales y plan de fabricación. */
function MarcaPropia({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoIndustria;
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const act = activos(o);
  const enCatalogo = o.productos.filter((x) => x.estado !== 'pausado');
  const ropa = e.rubro === 'indumentaria';
  return (
    <>
      <div className="tarjeta">
        <div className="cabecera">
          <h2>Productos</h2>
          <span className="secundario chico">{act.length} en el catálogo</span>
        </div>
        <div className="tabla-cont">
          <table className="tabla tabla-fichas">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="n">Tu precio de lista</th>
                <th className="n">Otras marcas</th>
                <th className="n">Materiales</th>
                <th className="n">En stock</th>
                <th className="n">Insumos</th>
                <th className="n">Última semana</th>
                {!o.plan.auto && <th className="n">Fabricar por semana</th>}
                <th></th>
              </tr>
            </thead>
            <tbody>
              {enCatalogo.map((x) => {
                const d = datosProducto(e, x.id);
                const cv = costoVariable(p, e, x.id);
                const semanasStock = x.ritmo > 0 ? x.stock.unidades / x.ritmo : 0;
                const camino = enCamino(o, x.id);
                const llega = o.compras.filter((y) => y.productoId === x.id).map((y) => y.semanaLlegada - p.semana);
                return (
                  <tr key={x.id}>
                    <td className="ancho">
                      <b>{d.nombre}</b> <span className={`estado ${x.estado === 'activo' ? (x.sinStock > 0 ? 'alerta' : 'bien') : 'aviso'}`}>{x.estado === 'activo' && x.sinStock > 0 ? 'Sin stock' : x.estado === 'desarrollo' ? `${ESTADO.desarrollo}: ${x.semanasDesarrollo} sem.` : ESTADO[x.estado]}</span>
                      <div className="secundario muychico">{d.descripcion}</div>
                    </td>
                    <td className="n ancho" data-etiqueta="Tu precio de lista">
                      <div className="celda-campo">
                        <CampoMoneda valor={x.precio} moneda={moneda} etiqueta={`Precio de ${d.nombre}`} onCambio={(v) => accion({ tipo: 'precio', productoId: x.id, precio: v }, false)} />
                      </div>
                    </td>
                    <td className="n" data-etiqueta="Otras marcas">{formatoMoneda(precioReferencia(p, e, x.id), moneda)}</td>
                    <td className="n" data-etiqueta="Materiales">
                      {formatoMoneda(cv, moneda)}
                      <div className="secundario muychico">{formatoPorcentaje(x.precio > 0 ? cv / x.precio : 0, 0)} del precio</div>
                    </td>
                    <td className="n" data-etiqueta="En stock">
                      {formatoNumero(x.stock.unidades)}
                      {x.estado === 'activo' && x.ritmo > 0 && <div className={`muychico ${semanasStock < 2 ? 'neg' : 'secundario'}`}>{formatoNumero(semanasStock, 0)} semanas</div>}
                    </td>
                    <td className="n" data-etiqueta="Insumos">
                      {formatoNumero(x.insumo.unidades)}
                      {camino > 0 && <div className="secundario muychico">+{formatoNumero(camino)} en camino{llega.length > 0 ? ` (${Math.max(0, Math.min(...llega))} sem.)` : ''}</div>}
                    </td>
                    <td className="n" data-etiqueta="Última semana">
                      {formatoNumero(x.vendidas)} vendidas
                      {x.pedidas > x.vendidas + 0.5 && <div className="neg muychico">se pidieron {formatoNumero(x.pedidas)}</div>}
                    </td>
                    {!o.plan.auto && (
                      <td className="n ancho" data-etiqueta="Fabricar por semana">
                        <CampoNumero valor={x.plan} min={0} max={100_000} paso={10} etiqueta={`Plan de ${d.nombre}`} onCambio={(n) => accion({ tipo: 'plan', productoId: x.id, unidades: n })} />
                      </td>
                    )}
                    <td className="n ancho">
                      {x.estado === 'activo' && act.length > 1 && (
                        <button className="boton chico" onClick={() => { if (confirm(`¿Dejar de fabricar ${d.nombre.toLowerCase()}? Lo que queda en stock se sigue vendiendo.`)) accion({ tipo: 'pausar', productoId: x.id }, false); }}>Dejar de fabricar</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="secundario muychico" style={{ marginTop: 8 }}>
          El precio de lista es el que ve el público; cada canal se queda con su parte (abajo). Más caro que las otras marcas, se vende menos; con más calidad y más gente que te conoce, se nota menos.
          {D.estacionalidad === 'verano' ? ' Los aires se venden sobre todo en verano: conviene fabricar en invierno para tener stock cuando llega el calor (pero es plata parada meses).' : ' La ropa de abrigo y la de verano se venden en su temporada; lo que sobra al final se liquida a outlets.'}
        </p>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Dónde vendés</h2>
          <div className="pila" style={{ gap: 10 }}>
            {D.canalesVenta.map((c) => {
              const est = o.canales[c.id] ?? { estado: 'no', semanas: 0 };
              return (
                <div key={c.id} className="pila" style={{ gap: 4 }}>
                  <div className="cabecera">
                    <b>{c.nombre}</b>
                    <span className={`estado ${est.estado === 'activo' ? 'bien' : est.estado === 'negociando' ? 'aviso' : ''}`}>{est.estado === 'activo' ? 'Vendiendo' : est.estado === 'negociando' ? `Negociando: ${est.semanas} sem.` : 'No'}</span>
                  </div>
                  <div className="secundario muychico">
                    {c.descripcion} Llega a {formatoPorcentaje(c.alcance, 0)} de los compradores · {c.descuento >= 0 ? `se queda con ${formatoPorcentaje(c.descuento, 0)}` : `cobrás ${formatoPorcentaje(-c.descuento, 0)} más (vendés directo)`} · paga a {c.plazoSemanas * 7} días{c.costoUnidadUSD > 0 ? ` · ${formatoMoneda(desdeUSD(p, e.pais, c.costoUnidadUSD, 'servicios'), moneda)} por unidad de flete y exhibición` : ''}.
                  </div>
                  <div>
                    {est.estado === 'no' ? (
                      <button className="boton chico" onClick={() => accion({ tipo: 'canal', canalId: c.id, activo: true }, false)}>Empezar a negociar ({c.negociacion} sem.)</button>
                    ) : (
                      <button className="boton chico fantasma" onClick={() => { if (confirm(`¿Dejar de venderle a ${c.nombre.toLowerCase()}? Para volver hay que negociar de nuevo.`)) accion({ tipo: 'canal', canalId: c.id, activo: false }, false); }}>Dejar este canal</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="secundario muychico">
            Más canales: llegás a más gente, pero cada uno cobra a su plazo. Lo que te deben las {ropa ? 'casas de ropa' : 'cadenas'} es plata que no tenés (<Termino id="diasCobro">días de cobro</Termino>); el banco te la puede <Termino id="adelantoCobros">adelantar</Termino> (en Finanzas).
          </p>
        </div>

        <div className="tarjeta pila">
          <h2>Plan de fabricación</h2>
          <Interruptor valor={o.plan.auto} onCambio={(v) => accion({ tipo: 'plan', auto: v }, false)}>El jefe de planta decide cuánto fabricar de cada producto según lo que se viene vendiendo</Interruptor>
          {o.plan.auto ? (
            <Deslizador etiqueta="Stock que quiere tener" valor={o.plan.cobertura} min={2} max={30} paso={1} texto={`${o.plan.cobertura} semanas de ventas`} onCambio={(v) => accion({ tipo: 'plan', cobertura: v })} />
          ) : (
            <p className="chico">Definís cuántas unidades fabricar por semana de cada producto en la tabla de productos.</p>
          )}
          <p className="secundario muychico">
            Más stock: no te quedás sin vender en el pico, pero es plata parada{D.estacionalidad === 'temporadas' ? ' y la ropa de temporada que sobra se liquida' : ''}. La planta no fabrica más de lo que dan sus líneas y turnos ni de lo que alcanzan los insumos.
          </p>
        </div>
      </div>
    </>
  );
}

/** Insumos: de dónde vienen, cuánto hay y qué pasa con las materias primas. */
function Insumos({ e, accion }: { e: Empresa; accion: Accion }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoIndustria;
  const D = datosRubro(e);
  const moneda = monedaDe(e.pais);
  const iva = PAISES[e.pais].impuestos.iva;
  const act = activos(o);
  const ab = datosAbastecimiento(e, o.abastecimiento);
  const ropa = e.rubro === 'indumentaria';
  const [compra, setCompra] = useState<{ productoId: string; unidades: number }>({ productoId: act[0]?.id ?? '', unidades: 0 });
  const prod = act.find((x) => x.id === compra.productoId) ?? act[0];
  const sug = prod ? sugerenciaCompra(p, e, prod) : 0;
  const minimo = prod ? minimoCompra(e, o, prod.id) : 0;
  const unidades = compra.unidades > 0 ? compra.unidades : Math.max(minimo, sug);
  const cu = prod ? costoInsumo(p, e, prod.id) : 0;
  const adelanto = Math.round(unidades * cu * ab.adelanto * (1 + iva));
  const disponible = disponibleParaInsumos(e);
  const integrable = D.abastecimiento.find((x) => x.inversionUSD > 0);
  const cub = o.cobertura;
  return (
    <div className="grilla dos">
      <div className="tarjeta pila">
        <h2>Insumos</h2>
        <label className="campo">
          <span>De dónde vienen</span>
          <Segmentado opciones={D.abastecimiento.map((x) => ({ id: x.id, nombre: x.nombre }))} valor={o.abastecimiento} onCambio={(v) => accion({ tipo: 'abastecimiento', valor: v }, false)} />
        </label>
        <p className="secundario muychico">{ab.descripcion}</p>
        {integrable && !o.integrado && (
          <p className="secundario muychico">
            {o.semanasIntegracion > 0
              ? `Se están instalando las máquinas: faltan ${o.semanasIntegracion} semanas.`
              : `${integrable.nombre}: hay que comprar máquinas por ${formatoMoneda(deUSD(p, e.pais, integrable.inversionUSD), moneda)} y tardan ${integrable.semanasInstalacion} semanas en instalarse. Después cada unidad lleva ${integrable.minutosExtra} minutos más de trabajo.`}
          </p>
        )}
        <Interruptor valor={o.comprasAuto} onCambio={(v) => accion({ tipo: 'comprasAuto', activo: v }, false)}>El encargado de compras pide {ropa ? 'la tela' : 'los kits'} antes de quedarse sin nada</Interruptor>
        <p className="secundario muychico">
          Tardan {ab.semanas} semanas en llegar{ab.adelanto > 0 ? `, se paga ${formatoPorcentaje(ab.adelanto, 0)} al encargar` : ''} y el resto a {ab.plazoSemanas * 7} días de que llegan. Compra mínima: {formatoNumero(minimo)} unidades. Hoy se pueden comprometer unos <b>{formatoMoneda(disponible, moneda)}</b> en insumos sin quedarse sin caja (contando lo que te deben los clientes{e.politicas.adelantarCobros ? ', que el banco te adelanta' : ''}).
        </p>
        {prod && (
          <div className="pila" style={{ gap: 8 }}>
            <h3>Encargar ahora</h3>
            <div className="grilla dos">
              <label className="campo">
                <span>Para</span>
                <select value={prod.id} onChange={(ev) => setCompra({ productoId: ev.target.value, unidades: 0 })}>
                  {act.map((x) => <option key={x.id} value={x.id}>{datosProducto(e, x.id).nombre}</option>)}
                </select>
              </label>
              <label className="campo">
                <span>Unidades ({sug > 0 ? `sugerido ${formatoNumero(sug)}` : 'hoy no hace falta'})</span>
                <CampoNumero valor={unidades} min={minimo} max={500_000} paso={50} etiqueta="Unidades a encargar" onCambio={(n) => setCompra({ productoId: prod.id, unidades: n })} />
              </label>
            </div>
            <p className="secundario muychico">
              {formatoNumero(unidades)} × {formatoMoneda(cu, moneda)} = {formatoMoneda(unidades * cu, moneda)}{iva > 0 ? ' + IVA' : ''}.{ab.adelanto > 0 ? <> Ahora: <b>{formatoMoneda(adelanto, moneda)}</b>.</> : ''} Llega en {ab.semanas} semanas.
            </p>
            <div>
              <button className="boton chico" disabled={adelanto > e.libro.saldos.caja || unidades < minimo} onClick={() => { accion({ tipo: 'comprar', productoId: prod.id, unidades }, false); setCompra({ productoId: prod.id, unidades: 0 }); }}>Encargar</button>
              {adelanto > e.libro.saldos.caja && <span className="secundario chico" style={{ marginLeft: 8 }}>No alcanza la caja para el adelanto.</span>}
            </div>
          </div>
        )}
      </div>

      <div className="tarjeta pila">
        <h2><Termino id="materiasPrimas">Materias primas</Termino></h2>
        <div className="tabla-cont">
          <table className="tabla">
            <thead>
              <tr>
                <th>Materia prima</th>
                <th className="n">Precio hoy</th>
                <th className="n">Lo que pagás</th>
              </tr>
            </thead>
            <tbody>
              {D.materias.map((m) => {
                const hoy = o.materias[m.id] ?? 1;
                const pagas = indiceMateria(o, m.id);
                return (
                  <tr key={m.id}>
                    <td>{m.nombre}</td>
                    <td className={`n ${hoy > 1.05 ? 'neg' : ''}`}>{hoy >= 1 ? '+' : ''}{formatoPorcentaje(hoy - 1, 0)}</td>
                    <td className="n">{pagas >= 1 ? '+' : ''}{formatoPorcentaje(pagas - 1, 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="secundario muychico">Comparado con el precio de cuando arrancaste. {ropa ? 'La tela es casi toda algodón y poliéster.' : 'Un aire lleva cobre (caños y serpentinas), aluminio (aletas) y acero (gabinete).'} {ab.materias > 1 ? `Fabricando tus piezas, las materias primas pesan ${formatoNumero(ab.materias, 1)} veces más en el costo.` : ''}</p>
        <label className="campo">
          <span><Termino id="cobertura">Fijar el precio</Termino> por 26 semanas</span>
          <Segmentado opciones={[{ id: 0, nombre: 'Nada' }, { id: 0.5, nombre: 'La mitad' }, { id: 1, nombre: 'Todo' }]} valor={cub.semanas > 0 ? cub.fraccion : 0} onCambio={(v) => accion({ tipo: 'cobertura', fraccion: v }, false)} />
        </label>
        {cub.semanas > 0 && <Interruptor valor={cub.renovar} onCambio={(v) => accion({ tipo: 'cobertura', renovar: v }, false)}>Renovarlo solo cuando vence (quedan {cub.semanas} semanas)</Interruptor>}
        <p className="secundario muychico">
          Fijar cuesta {formatoPorcentaje(D.primaCobertura, 0)} más que el precio de hoy. Si después suben, te salvaste; si bajan, pagás de más hasta que vence. No es para ganar plata: es para saber cuánto te van a costar los insumos.
        </p>
      </div>
    </div>
  );
}

/** Pasar de fabricar para otras marcas a la marca propia (o volver). */
function Modelo({ e, accion, ir }: { e: Empresa; accion: Accion; ir: (pantalla: Pantalla) => void }) {
  const o = e.operacion as EstadoIndustria;
  const D = datosRubro(e);
  const stock = o.modo === 'stock';
  const actual = D.modelos.find((m) => (m.id === D.modeloStock) === stock);
  const otro = D.modelos.find((m) => (m.id === D.modeloStock) !== stock);
  const aceptados = o.pedidos.filter((x) => x.estado === 'aceptado').length;
  const traba = aceptados > 0 ? 'Primero hay que entregar los pedidos aceptados.' : o.compras.length > 0 ? 'Hay insumos en camino: esperá a que lleguen.' : null;
  if (!actual || !otro) return null;
  return (
    <div className="tarjeta pila">
      <div className="cabecera">
        <h2>Cómo trabaja la fábrica</h2>
        <span className="estado bien">{actual.nombre}</span>
      </div>
      <p className="secundario chico">
        <b>{otro.nombre}:</b> {otro.descripcion}
      </p>
      <p className="secundario muychico">
        {stock
          ? 'Si volvés a fabricar para otras marcas, lo que tengas en stock y en insumos se vende a outlets por menos de lo que costó.'
          : `Lanzar tu marca necesita mucha más caja: ${e.rubro === 'indumentaria' ? 'la tela se paga' : 'los kits se pagan'} antes de fabricar y ${e.rubro === 'indumentaria' ? 'las casas de ropa' : 'las cadenas'} pagan meses después. Antes de dar el paso, conviene tener la plata (o un socio) y saber que la planta funciona bien.`}{' '}
        {!stock && <button className="enlace" onClick={() => ir('financiamiento')}>Buscar plata</button>}
      </p>
      <div>
        <button
          className="boton chico"
          disabled={traba !== null}
          onClick={() => { if (confirm(stock ? '¿Volver a fabricar para otras marcas? Lo que tengas en stock se liquida.' : '¿Lanzar tu propia marca? Vas a comprar los insumos y vender por cadenas y distribuidores.')) accion({ tipo: 'modo', valor: stock ? 'pedido' : 'stock' }, false); }}
        >
          {stock ? 'Volver a fabricar para otras marcas' : 'Lanzar tu marca'}
        </button>
        {traba && <span className="secundario chico" style={{ marginLeft: 8 }}>{traba}</span>}
      </div>
    </div>
  );
}

/** Productos que todavía no se fabrican. */
function ProductosNuevos({ e, accion, caja, iva }: { e: Empresa; accion: Accion; caja: number; iva: number }) {
  const { partida: p } = useJuego();
  const o = e.operacion as EstadoIndustria;
  const moneda = monedaDe(e.pais);
  const lista = o.productos.filter((x) => x.estado === 'pausado');
  if (lista.length === 0) return null;
  const aires = e.rubro === 'electrodomesticos';
  return (
    <div className="tarjeta">
      <h2>Productos nuevos</h2>
      <p className="secundario chico">
        {aires
          ? 'Cada modelo nuevo hay que diseñarlo, ensayarlo y certificarlo antes de fabricarlo. Más modelos: llegás a más compradores (o a más pedidos), pero la planta se reparte.'
          : 'Cada prenda nueva necesita moldes y muestras. Más prendas: más pedidos y más ventas, y las de temporada se venden mucho en su época y casi nada fuera de ella.'}
      </p>
      <div className="tabla-cont">
        <table className="tabla tabla-fichas">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="n">Precio de otras marcas</th>
              <th className="n">Minutos de trabajo</th>
              <th className="n">Desarrollo</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {lista.map((x) => {
              const d = datosProducto(e, x.id);
              const ya = x.semanasDesarrollo >= 0;
              const costo = desdeUSD(p, e.pais, d.desarrollo.costoUSD, 'servicios');
              return (
                <tr key={x.id}>
                  <td className="ancho">
                    <b>{d.nombre}</b>{d.temporada && <> <span className="estado">{d.temporada === 'frio' ? 'Invierno' : 'Verano'}</span></>}
                    <div className="secundario muychico">{d.descripcion}</div>
                  </td>
                  <td className="n" data-etiqueta="Precio de otras marcas">{formatoMoneda(precioReferencia(p, e, x.id), moneda)}</td>
                  <td className="n" data-etiqueta="Minutos de trabajo">{formatoNumero(minutosUnidad(e, x.id), 0)}</td>
                  <td className="n" data-etiqueta="Desarrollo">{ya ? 'Ya está hecho' : `${formatoMoneda(costo, moneda)} · ${d.desarrollo.semanas} semanas`}</td>
                  <td className="n ancho">
                    <button className="boton chico" disabled={!ya && caja < costo * (1 + iva)} onClick={() => accion({ tipo: 'desarrollar', productoId: x.id }, false)}>{ya ? 'Volver a fabricarlo' : 'Desarrollar'}</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
