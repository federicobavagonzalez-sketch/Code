// Patrimonio: todo lo que tenés y debés (líquido e ilíquido), tus inversiones (plazos fijos, bonos, oro, inmuebles)
// y el préstamo con tus acciones como garantía.

import { useState } from 'react';
import { CATEGORIAS_LUJO, LUJOS, type CategoriaLujo } from '../../datos/lujos';
import { BONOS, INMUEBLES, INMUEBLES_PAIS, ORO, PLAZO_FIJO } from '../../datos/inversiones';
import { PAISES } from '../../datos/paises';
import type { PaisId } from '../../datos/tipos';
import { monedaDe } from '../../motor/contexto';
import { fecha } from '../../motor/nucleo/calendario';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje, redondear } from '../../motor/nucleo/dinero';
import {
  alquilerMensual,
  balancePersonal,
  costoCompraInmueble,
  datosBono,
  garantia,
  nombreInversion,
  precioOro,
  rendimientoBono,
  simularVentaInversion,
  tasaCuenta,
  tasaPlazoFijo,
  tasaPrestamoAcciones,
  valorInversion,
} from '../../motor/patrimonio/inversiones';
import { costoCompraLujo, datosLujo, factorVivienda, mantenimientoMensual, simularVentaLujo, valorLujo, valorLujos } from '../../motor/patrimonio/lujos';
import type { AccionPatrimonio } from '../../motor/simulacion';
import type { InversionPersonal } from '../../motor/tipos';
import { CampoMoneda, Interruptor, Pestanas, Segmentado, Termino, Valor } from '../componentes/basicos';
import { GraficoLineas } from '../componentes/graficos';
import { etiquetaMes } from '../componentes/historia';
import { useJuego } from '../juego';

type Tipo = 'plazoFijo' | 'bono' | 'oro' | 'inmueble';

function nombrePlazo(semanas: number): string {
  if (semanas <= 4) return '1 mes';
  if (semanas < 52) return `${Math.round(semanas / 4.33)} meses`;
  return semanas === 52 ? '1 año' : `${Math.round(semanas / 52)} años`;
}

export function Patrimonio() {
  const { partida: p, hacer } = useJuego();
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const b = balancePersonal(p);
  const [tipo, setTipo] = useState<Tipo>('plazoFijo');
  const hist = f.historial.slice(-60);
  const iliquido = b.totalActivos - b.liquido;
  const accion = (a: AccionPatrimonio) => hacer({ tipo: 'patrimonio', accion: a });
  const inversiones = f.inversiones ?? [];

  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div>
          <h1>Tu patrimonio</h1>
          <p className="secundario">Todo lo que tenés a tu nombre menos lo que debés. Acá invertís tu plata personal: cada opción rinde distinto, tiene su riesgo y algunas no se pueden vender rápido.</p>
        </div>
      </div>

      <div className="tarjeta">
        <div className="kpi-principal">
          <div className="k">
            <span className="etq"><Termino id="patrimonioNeto">Patrimonio neto</Termino></span>
            <span className={`val ${b.neto < 0 ? 'neg' : ''}`}><Valor texto={formatoMoneda(b.neto, moneda)} titulo="Tu patrimonio neto" pasos={b.pasos} termino="patrimonioNeto" /></span>
            {f.pais !== 'US' && <span className="chico secundario">US$ {formatoNumero(b.neto / 100 / p.mundo.paises[f.pais].tipoDeCambio, 0)}</span>}
          </div>
          <div className="k"><span className="etq"><Termino id="activoLiquido">Líquido</Termino></span><span className="val">{formatoMoneda(b.liquido, moneda)}</span><span className="chico secundario">Lo podés tener en la mano en días</span></div>
          <div className="k"><span className="etq">Ilíquido</span><span className="val">{formatoMoneda(iliquido, moneda)}</span><span className="chico secundario">Venderlo tarda o cuesta</span></div>
          <div className="k"><span className="etq">Deudas</span><span className={`val ${b.totalDeudas > 0 ? 'neg' : ''}`}>{formatoMoneda(b.totalDeudas, moneda)}</span></div>
        </div>
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <h2>Lo que tenés y lo que debés</h2>
          <div className="tabla-cont">
            <table className="tabla">
              <tbody>
                {b.activos.map((l) => (
                  <tr key={l.id}>
                    <td>
                      {l.nombre} <span className="etiqueta">{l.liquido ? 'líquido' : 'ilíquido'}</span>
                      {l.nota && <div className="muychico secundario">{l.nota}</div>}
                    </td>
                    <td className="n">{formatoMoneda(l.valor, moneda)}</td>
                    <td className="n secundario chico">{b.totalActivos > 0 ? formatoPorcentaje(l.valor / b.totalActivos, 0) : ''}</td>
                  </tr>
                ))}
                {b.deudas.map((l) => (
                  <tr key={l.id}>
                    <td>{l.nombre}</td>
                    <td className="n neg">− {formatoMoneda(l.valor, moneda)}</td>
                    <td />
                  </tr>
                ))}
                <tr className="total"><td>Patrimonio neto</td><td className="n">{formatoMoneda(b.neto, moneda)}</td><td /></tr>
              </tbody>
            </table>
          </div>
          <p className="secundario muychico" style={{ marginTop: 6 }}>La plata quieta en tu cuenta rinde {formatoPorcentaje(tasaCuenta(p), 1)} por año (después de impuestos). La inflación de {PAISES[f.pais].nombre} es {formatoPorcentaje(p.mundo.paises[f.pais].inflacionAnual, 1)}.</p>
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Tu patrimonio neto, mes a mes"
            etiquetas={hist.map((h) => etiquetaMes(fecha(h.semana, p.anioInicio)))}
            series={[{ id: 'p', nombre: 'Patrimonio', valores: hist.map((h) => h.patrimonio / 100) }]}
            formato={(v) => formatoMonedaCorto(v * 100, moneda)}
          />
        </div>
      </div>

      {inversiones.length > 0 && (
        <div className="tarjeta">
          <h2>Tus inversiones</h2>
          <div className="pila" style={{ marginTop: 8 }}>
            {inversiones.map((x) => <FilaInversion key={x.id} x={x} accion={accion} />)}
          </div>
        </div>
      )}

      <div className="tarjeta pila">
        <h2>Invertir tu plata</h2>
        <p className="secundario chico">Tenés {formatoMoneda(Math.max(0, f.caja), moneda)} en tu cuenta. Todo se paga con tu plata personal, no con la de tu empresa.</p>
        <Pestanas<Tipo>
          opciones={[{ id: 'plazoFijo', nombre: 'Plazo fijo' }, { id: 'bono', nombre: 'Bonos' }, { id: 'oro', nombre: 'Oro' }, { id: 'inmueble', nombre: 'Inmuebles' }]}
          valor={tipo}
          onCambio={setTipo}
        />
        {tipo === 'plazoFijo' && <NuevoPlazoFijo accion={accion} />}
        {tipo === 'bono' && <NuevoBono accion={accion} />}
        {tipo === 'oro' && <NuevoOro accion={accion} />}
        {tipo === 'inmueble' && <NuevoInmueble accion={accion} />}
      </div>

      <Lujos accion={accion} />

      <PrestamoAcciones accion={accion} />
    </div>
  );
}

function Lujos({ accion }: { accion: (a: AccionPatrimonio) => void }) {
  const { partida: p } = useJuego();
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const [cat, setCat] = useState<CategoriaLujo>('casa');
  const tuyos = f.lujos ?? [];
  const mantenimiento = tuyos.reduce((t, x) => t + mantenimientoMensual(p, x), 0);
  return (
    <div className="tarjeta pila">
      <h2>Lujos</h2>
      <p className="secundario chico">Suman a tu patrimonio, pero casi todos pierden valor y cuestan mantenerlos; algunos se valorizan. Te dan reputación y contactos (hasta un tope) y, si a tu empresa le va mal, críticas.</p>
      {tuyos.length > 0 && (
        <>
          <p className="chico">Valen <b>{formatoMoneda(valorLujos(p), moneda)}</b> y mantenerlos te cuesta <b>{formatoMoneda(mantenimiento, moneda)}</b> por mes.{factorVivienda(p) < 1 ? ' Vivís en casa propia: no pagás alquiler.' : ''}</p>
          <div className="pila">
            {tuyos.map((x) => {
              const d = datosLujo(x.lujoId);
              const v = simularVentaLujo(p, x);
              const valor = valorLujo(p, x);
              return (
                <div key={x.id} className="nota fila" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ minWidth: 200, flex: '1 1 240px' }}>
                    <div className="fuerte">{d.nombre}</div>
                    <div className="muychico secundario">
                      {d.mantenimiento > 0 ? `Mantenimiento ${formatoMoneda(mantenimientoMensual(p, x), moneda)} por mes` : 'Pone plata todos los meses para pagar sueldos'}
                      {x.temporada !== undefined && x.semana < p.semana - 52 ? ` · última temporada: ${x.temporada >= 0.3 ? 'buena' : x.temporada <= -0.3 ? 'mala' : 'del montón'}` : ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="num fuerte"><Valor texto={formatoMoneda(valor, moneda)} titulo={`Si vendés hoy: ${d.nombre}`} pasos={v.pasos} /></div>
                    <div className={`muychico ${valor < x.costo ? 'neg' : 'secundario'}`}>{valor >= x.costo ? '+' : '−'} {formatoMoneda(Math.abs(valor - x.costo), moneda)} contra lo que pagaste</div>
                  </div>
                  <button className="boton chico" onClick={() => accion({ tipo: 'venderLujo', id: x.id })}>Vender</button>
                </div>
              );
            })}
          </div>
        </>
      )}
      <Pestanas<CategoriaLujo> opciones={(Object.keys(CATEGORIAS_LUJO) as CategoriaLujo[]).map((id) => ({ id, nombre: CATEGORIAS_LUJO[id] }))} valor={cat} onCambio={setCat} />
      <div className="grilla dos">
        {LUJOS.filter((d) => d.categoria === cat).map((d) => {
          const c = costoCompraLujo(p, d);
          return (
            <div key={d.id} className="nota pila" style={{ gap: 6 }}>
              <div className="fila" style={{ justifyContent: 'space-between', gap: 8 }}>
                <span className="fuerte">{d.nombre}</span>
                <span className="num fuerte">{formatoMonedaCorto(c.total, moneda)}</span>
              </div>
              <div className="muychico">{d.descripcion}</div>
              <div className="muychico secundario">
                {d.realAnual < 0 ? `Pierde ${formatoPorcentaje(-d.realAnual, 0)} por año` : `Se valoriza ${formatoPorcentaje(d.realAnual, 1)} por año`} · {d.resultadoAnual !== undefined ? `pierde ${formatoPorcentaje(-d.resultadoAnual, 0)} de su valor por año en caja` : `mantenimiento ${formatoPorcentaje(d.mantenimiento, 1)} por año`} · reputación +{formatoNumero(d.prestigio, 1)}{d.contactos > 0 ? ` · contactos +${d.contactos}` : ''}{d.vivienda ? ' · vivís ahí' : ''}
              </div>
              <div><button className="boton chico" disabled={c.total > f.caja} onClick={() => accion({ tipo: 'comprarLujo', lujoId: d.id })}>{c.total > f.caja ? 'No te alcanza' : 'Comprar'}</button></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function FilaInversion({ x, accion }: { x: InversionPersonal; accion: (a: AccionPatrimonio) => void }) {
  const { partida: p } = useJuego();
  const moneda = monedaDe(p.fundador.pais);
  const valor = valorInversion(p, x);
  const costo = x.tipo === 'plazoFijo' ? x.monto : x.costo;
  const ganancia = valor - costo;
  let detalle = '';
  if (x.tipo === 'plazoFijo') {
    const faltan = x.vence - p.semana;
    detalle = `${formatoPorcentaje(x.tasa, 1)} anual · vence en ${faltan} semana${faltan === 1 ? '' : 's'}${x.renovar ? ' · se renueva solo' : ''}`;
  } else if (x.tipo === 'bono') {
    const d = datosBono(x.bonoId);
    detalle = `Rinde ${formatoPorcentaje(rendimientoBono(p, d), 1)} anual (lo cobrás todos los meses)${x.impago ? ' · tuvo un impago' : ''}`;
  } else if (x.tipo === 'oro') {
    detalle = `${formatoNumero(x.onzas, 2)} onzas a US$ ${formatoNumero(precioOro(p), 0)}`;
  } else {
    const a = alquilerMensual(p, x);
    const vacio = !a.ocupado ? `vacío ${Math.max(1, Math.round(((x.vacioHasta ?? p.semana) - p.semana) / 4.33))} meses más (calculado)` : `alquilado: ${formatoMoneda(a.neto, moneda)} limpios por mes`;
    detalle = x.enVenta !== undefined ? `En venta: comprador en unas ${Math.max(1, (x.ventaEn ?? p.semana) - p.semana)} semanas · ${vacio}` : vacio;
  }
  const venta = x.tipo === 'plazoFijo' ? null : simularVentaInversion(p, x);
  return (
    <div className="nota fila" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
      <div style={{ minWidth: 200, flex: '1 1 240px' }}>
        <div className="fuerte">{nombreInversion(x)}</div>
        <div className="muychico secundario">{detalle}</div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div className="num fuerte">{venta ? <Valor texto={formatoMoneda(valor, moneda)} titulo={`Si vendés hoy: ${nombreInversion(x)}`} pasos={venta.pasos} /> : formatoMoneda(valor, moneda)}</div>
        <div className={`muychico ${ganancia < 0 ? 'neg' : 'secundario'}`}>{ganancia >= 0 ? '+' : '−'} {formatoMoneda(Math.abs(ganancia), moneda)} contra lo que pusiste</div>
      </div>
      <div className="fila" style={{ gap: 6, flexWrap: 'wrap' }}>
        {x.tipo === 'plazoFijo' && (
          <button className="boton chico" onClick={() => accion({ tipo: 'renovar', id: x.id, renovar: !x.renovar })}>{x.renovar ? 'No renovar' : 'Renovar al vencer'}</button>
        )}
        {(x.tipo === 'bono' || x.tipo === 'oro') && (
          <>
            <button className="boton chico" onClick={() => accion({ tipo: 'vender', id: x.id, parte: 0.5 })}>Vender la mitad</button>
            <button className="boton chico" onClick={() => accion({ tipo: 'vender', id: x.id })}>Vender todo</button>
          </>
        )}
        {x.tipo === 'inmueble' && (x.enVenta === undefined ? (
          <button className="boton chico" onClick={() => accion({ tipo: 'vender', id: x.id })}>Poner en venta</button>
        ) : (
          <button className="boton chico" onClick={() => accion({ tipo: 'cancelarVenta', id: x.id })}>Sacar de la venta</button>
        ))}
      </div>
    </div>
  );
}

function NuevoPlazoFijo({ accion }: { accion: (a: AccionPatrimonio) => void }) {
  const { partida: p } = useJuego();
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const pf = PLAZO_FIJO[f.pais];
  const [monto, setMonto] = useState(Math.max(0, redondear(f.caja / 2 / 100) * 100));
  const [semanas, setSemanas] = useState(pf.plazos[1]);
  const [renovar, setRenovar] = useState(true);
  const tasa = tasaPlazoFijo(p, semanas);
  const interes = redondear((monto * tasa * semanas) / 52);
  const neto = interes - redondear(interes * pf.impuestoIntereses);
  return (
    <div className="pila">
      <p className="secundario chico"><Termino id="plazoFijo">Plazo fijo</Termino> en un banco de {PAISES[f.pais].nombre}: tasa conocida, sin riesgo, pero la plata queda atada hasta que vence. Paga un poco más que la cuenta.</p>
      <div className="fila" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label className="campo"><span>Monto</span><CampoMoneda valor={monto} moneda={moneda} onCambio={setMonto} etiqueta="Monto del plazo fijo" /></label>
        <div className="campo"><span>Plazo</span><Segmentado opciones={pf.plazos.map((s) => ({ id: s, nombre: nombrePlazo(s) }))} valor={semanas} onCambio={setSemanas} etiqueta="Plazo" /></div>
      </div>
      <Interruptor valor={renovar} onCambio={setRenovar}>Renovarlo solo al vencer (los intereses van a tu cuenta)</Interruptor>
      <p className="chico">Tasa: <b>{formatoPorcentaje(tasa, 1)} anual</b>. Al vencer cobrás <b>{formatoMoneda(neto, moneda)}</b> de intereses{pf.impuestoIntereses > 0 ? ` (ya con ${formatoPorcentaje(pf.impuestoIntereses, 0)} de impuesto)` : ''}.</p>
      <div><button className="boton primario" disabled={monto <= 0 || monto > f.caja} onClick={() => accion({ tipo: 'plazoFijo', monto, semanas, renovar })}>Hacer el plazo fijo</button></div>
    </div>
  );
}

function NuevoBono({ accion }: { accion: (a: AccionPatrimonio) => void }) {
  const { partida: p } = useJuego();
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const [monto, setMonto] = useState(Math.max(0, redondear(f.caja / 4 / 100) * 100));
  return (
    <div className="pila">
      <p className="secundario chico">Un <Termino id="bono">bono</Termino> es un préstamo a un gobierno o a empresas. Paga intereses todos los meses; su precio baja si suben las tasas, y si el que lo emitió deja de pagar, cae fuerte.</p>
      <label className="campo" style={{ maxWidth: 260 }}><span>Monto a invertir</span><CampoMoneda valor={monto} moneda={moneda} onCambio={setMonto} etiqueta="Monto en bonos" /></label>
      <div className="grilla dos">
        {BONOS.map((d) => (
          <div key={d.id} className="nota pila" style={{ gap: 6 }}>
            <div className="fila" style={{ justifyContent: 'space-between', gap: 8 }}>
              <span className="fuerte">{d.nombre}</span>
              <span className="num fuerte">{formatoPorcentaje(rendimientoBono(p, d), 1)}</span>
            </div>
            <div className="muychico">{d.descripcion}</div>
            <div className="muychico secundario">
              En {d.moneda === 'USD' ? 'dólares' : PAISES[d.pais].moneda === 'ARS' ? 'pesos' : 'moneda local'} · si las tasas suben un punto, pierde {formatoPorcentaje(d.duracion / 100, 0)} · {d.riesgoImpago > 0 ? `riesgo de impago ${formatoPorcentaje(d.riesgoImpago, 1)} por año (más en crisis)` : 'sin riesgo de impago'}
            </div>
            <div><button className="boton chico" disabled={monto <= 0 || monto > f.caja} onClick={() => accion({ tipo: 'bono', bonoId: d.id, monto })}>Comprar {formatoMonedaCorto(monto, moneda)}</button></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function NuevoOro({ accion }: { accion: (a: AccionPatrimonio) => void }) {
  const { partida: p } = useJuego();
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const [monto, setMonto] = useState(Math.max(0, redondear(f.caja / 10 / 100) * 100));
  const h = (p.bolsa.oro?.historial ?? []).slice(-60);
  return (
    <div className="pila">
      <p className="secundario chico">El <Termino id="oro">oro</Termino> no paga intereses: solo ganás si sube. Sirve de refugio: suele subir cuando hay miedo. Comisión de {formatoPorcentaje(ORO.comision, 1)} al comprar y al vender, y guardarlo cuesta {formatoPorcentaje(ORO.custodiaAnual, 1)} por año.</p>
      <p>La onza vale hoy <b>US$ {formatoNumero(precioOro(p), 0)}</b>.</p>
      {h.length > 2 && (
        <GraficoLineas titulo="Precio de la onza (dólares)" sinCero alto={170} etiquetas={h.map((x) => etiquetaMes(fecha(x.semana, p.anioInicio)))} series={[{ id: 'o', nombre: 'Oro', valores: h.map((x) => x.precio) }]} formato={(v) => `US$ ${formatoNumero(v, 0)}`} />
      )}
      <div className="fila" style={{ gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <label className="campo"><span>Monto</span><CampoMoneda valor={monto} moneda={moneda} onCambio={setMonto} etiqueta="Monto en oro" /></label>
        <button className="boton primario" disabled={monto <= 0 || monto > f.caja} onClick={() => accion({ tipo: 'oro', monto })}>Comprar oro</button>
      </div>
    </div>
  );
}

function NuevoInmueble({ accion }: { accion: (a: AccionPatrimonio) => void }) {
  const { partida: p } = useJuego();
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const [pais, setPais] = useState<PaisId>(f.pais);
  const ip = INMUEBLES_PAIS[pais];
  return (
    <div className="pila">
      <p className="secundario chico">Comprás para alquilar. Cobrás un alquiler todos los meses, pagás impuestos y arreglos, y a veces queda vacío (<Termino id="vacancia">vacancia</Termino>). Se compra y se vende en dólares; comprar cuesta {formatoPorcentaje(ip.costoCompra, 0)} de gastos y venderlo tarda meses.</p>
      <Segmentado<PaisId> opciones={[{ id: 'AR', nombre: 'En la Argentina' }, { id: 'US', nombre: 'En Estados Unidos' }]} valor={pais} onCambio={setPais} etiqueta="País" />
      <div className="grilla dos">
        {INMUEBLES.filter((d) => d.pais === pais).map((d) => {
          const c = costoCompraInmueble(p, d);
          const neta = d.rentaBruta * (1 - d.vacanciaMeses / 12) - ip.gastosAnuales;
          const despuesImp = neta * (1 - ip.impuestoAlquiler);
          return (
            <div key={d.id} className="nota pila" style={{ gap: 6 }}>
              <div className="fila" style={{ justifyContent: 'space-between', gap: 8 }}>
                <span className="fuerte">{d.nombre}</span>
                <span className="num fuerte">{formatoMonedaCorto(c.total, moneda)}</span>
              </div>
              <div className="muychico">{d.descripcion}</div>
              <div className="muychico secundario">
                Alquiler {formatoPorcentaje(d.rentaBruta, 1)} bruto por año · vacío {formatoNumero(d.vacanciaMeses, 1)} meses por año en promedio · rinde unos <b>{formatoPorcentaje(despuesImp, 1)}</b> limpio por año, más lo que suba su valor
              </div>
              <div>
                <button className="boton chico" disabled={c.total > f.caja} onClick={() => accion({ tipo: 'inmueble', inmuebleId: d.id })}>{c.total > f.caja ? 'No te alcanza' : 'Comprar'}</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PrestamoAcciones({ accion }: { accion: (a: AccionPatrimonio) => void }) {
  const { partida: p } = useJuego();
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const g = garantia(p);
  const debe = f.prestamoAcciones?.monto ?? 0;
  const disponible = Math.max(0, g.capacidad - debe);
  const [monto, setMonto] = useState(0);
  if (g.valor <= 0 && debe <= 0) return null;
  return (
    <div className="tarjeta pila">
      <h2><Termino id="prestamoAcciones">Préstamo con tus acciones de garantía</Termino></h2>
      <p className="secundario chico">Conseguís plata sin vender tus acciones (ni pagar el impuesto de la venta). Si tus acciones caen mucho, el banco las vende para cobrarse: es el <Termino id="llamadoMargen">llamado de margen</Termino>.</p>
      <div className="kpi-principal">
        <div className="k"><span className="etq">Tus acciones en garantía</span><span className="val"><Valor texto={formatoMoneda(g.valor, moneda)} titulo="Lo que acepta el banco" pasos={g.pasos} termino="prestamoAcciones" /></span></div>
        <div className="k"><span className="etq">Te prestan hasta</span><span className="val">{formatoMoneda(g.capacidad, moneda)}</span></div>
        <div className="k"><span className="etq">Debés</span><span className={`val ${debe > 0 ? 'neg' : ''}`}>{formatoMoneda(debe, moneda)}</span>{debe > 0 && <span className="chico secundario">El banco vende si pasa {formatoMoneda(g.umbral, moneda)}</span>}</div>
        <div className="k"><span className="etq">Tasa</span><span className="val">{formatoPorcentaje(tasaPrestamoAcciones(p), 1)}</span></div>
      </div>
      <div className="fila" style={{ gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <label className="campo"><span>Monto</span><CampoMoneda valor={monto} moneda={moneda} onCambio={setMonto} etiqueta="Monto del préstamo" /></label>
        <button className="boton primario" disabled={monto <= 0 || monto > disponible} onClick={() => accion({ tipo: 'tomarPrestamo', monto })}>Pedir</button>
        {debe > 0 && <button className="boton" disabled={monto <= 0 || f.caja <= 0} onClick={() => accion({ tipo: 'devolverPrestamo', monto })}>Devolver</button>}
        <button className="boton chico" onClick={() => setMonto(debe > 0 ? Math.min(debe, Math.max(0, f.caja)) : disponible)}>{debe > 0 ? 'Lo que puedo devolver' : 'El máximo'}</button>
      </div>
    </div>
  );
}

