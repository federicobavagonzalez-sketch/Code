// App de consumo: la app (hoja de ruta), el precio mensual y anual, la prueba gratis, las notificaciones,
// la ficha en la tienda (calificación, comisión) y de dónde llegan las instalaciones.

import { RUBRO_APP } from '../../datos/rubros/app';
import { datosPais, desdeUSD, monedaDe } from '../../motor/contexto';
import { familiaDe } from '../../motor/familias';
import { comisionTienda, fraccionAnual, funcionApp, suscriptores } from '../../motor/familias/software-app';
import { estaLanzada } from '../../motor/familias/producto';
import { formatoMoneda, formatoMonedaCorto, formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import type { Empresa, EstadoApp } from '../../motor/tipos';
import { CampoMoneda, Deslizador, Interruptor, Metricas, Segmentado, Termino } from '../componentes/basicos';
import { GraficoBarras, GraficoLineas } from '../componentes/graficos';
import { aUnidades, ultimosMeses } from '../componentes/historia';
import { useJuego } from '../juego';
import { HojaDeRuta } from './HojaDeRuta';

const D = RUBRO_APP;
const EFECTOS: Record<string, string> = {
  social: 'más recomendaciones y menos bajas',
  android: 'llegás a todos los celulares, no solo a los iPhone',
  retencion: 'menos bajas',
  masServidores: 'más gasto en servidores',
  compras: 'ventas dentro de la app',
};

export function OperacionApp({ e }: { e: Empresa }) {
  const { partida: p, hacer } = useJuego();
  const o = e.operacion as EstadoApp;
  const moneda = monedaDe(e.pais);
  const fam = familiaDe(e);
  const accion = (a: Record<string, unknown>, silencioso = true) => hacer({ tipo: 'familia', empresaId: e.id, accion: a }, silencioso);
  const pr = o.precios;
  const ref = (usd: number) => desdeUSD(p, e.pais, usd, 'software');
  const { cierres, etiquetas } = ultimosMeses(e, 36);
  const n = Math.min(36, o.meses.length);
  const meses = o.meses.slice(-n);
  const etiquetasMeses = etiquetas.slice(-n);
  const s = o.semana;
  const lanzada = estaLanzada(o, 'mvp');
  const conAndroid = estaLanzada(o, 'android');
  const descuento = pr.mensual > 0 ? 1 - pr.anual / (pr.mensual * 12) : 0;
  const com = comisionTienda(o);

  return (
    <div className="pila">
      <div className="tarjeta">
        <h2>Cómo viene</h2>
        <Metricas lista={fam.metricas(p, e)} />
      </div>

      <div className="grilla dos">
        <div className="tarjeta">
          <GraficoLineas
            titulo="Ingresos recurrentes mensuales (MRR)"
            etiquetas={etiquetas}
            series={[{ id: 'mrr', nombre: 'MRR', valores: cierres.map((c) => aUnidades(c.indicadores.mrr ?? 0)) }]}
            formato={(v) => formatoMonedaCorto(v * 100, moneda)}
          />
        </div>
        <div className="tarjeta">
          <GraficoLineas
            titulo="Suscriptores que pagan"
            etiquetas={etiquetas}
            series={[{ id: 'clientes', nombre: 'Suscriptores', valores: cierres.map((c) => c.indicadores.clientes ?? 0) }]}
            formato={(v) => formatoNumero(v)}
            enteros
          />
        </div>
      </div>
      {n > 0 && (
        <div className="tarjeta">
          <GraficoBarras
            titulo="Instalaciones por mes"
            etiquetas={etiquetasMeses}
            valores={meses.map((m) => m.instalaciones)}
            nombre="Instalaciones"
            formato={(v) => formatoNumero(v)}
            enteros
            descripcion="Pagas (anuncios), de la tienda y por recomendaciones. Una instalación no es un cliente: después hay que convencerlo de pagar."
          />
        </div>
      )}

      <HojaDeRuta
        o={o}
        datos={D.funciones}
        accion={accion}
        columna={{
          titulo: 'Qué suma',
          valor: (id) => {
            const d = funcionApp(id);
            return `${formatoNumero(d.valor)} puntos de calidad${d.efecto ? ` · ${EFECTOS[d.efecto]}` : ''}`;
          },
        }}
        nota={conAndroid ? undefined : `Por ahora la app es solo para iPhone: llegás al ${formatoPorcentaje(datosPais(e.pais).cuotaIphone, 0)} de los celulares del país.`}
      />

      <div className="tarjeta pila">
        <h2>Precios</h2>
        <p className="secundario chico">
          Referencia del mercado ({e.segmento}): {formatoMoneda(ref(D.precioMensual[e.segmento]), moneda)} por mes; el plan anual suele costar como {D.mesesPlanAnual} meses. Los precios nuevos rigen para los suscriptores nuevos.
        </p>
        <div className="grilla tres">
          <label className="campo"><span>Plan mensual</span><CampoMoneda valor={pr.mensual} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', mensual: c }, false)} /></label>
          <label className="campo"><span>Plan anual (se cobra junto)</span><CampoMoneda valor={pr.anual} moneda={moneda} onCambio={(c) => accion({ tipo: 'precios', anual: c }, false)} /></label>
          <div className="campo">
            <span>Descuento del anual</span>
            <div className="fuerte">{formatoPorcentaje(descuento, 0)}</div>
            <span className="secundario muychico">Eligen el anual {formatoPorcentaje(fraccionAnual(o), 0)} de los nuevos.</span>
          </div>
        </div>
        <label className="campo">
          <span>Cómo prueban la app</span>
          <Segmentado
            opciones={[{ id: 'prueba7', nombre: '7 días gratis' }, { id: 'ninguna', nombre: 'Pagan desde el primer día' }, { id: 'gratis', nombre: 'Gratis con plan pago (freemium)' }]}
            valor={pr.prueba}
            onCambio={(v) => accion({ tipo: 'precios', prueba: v }, false)}
          />
        </label>
        <p className="secundario chico">
          {pr.prueba === 'prueba7' && 'Con la semana gratis prueba más gente y una buena parte se queda pagando.'}
          {pr.prueba === 'ninguna' && 'Sin prueba gratis paga muy poca gente, pero los que pagan ya están convencidos.'}
          {pr.prueba === 'gratis' && `Con la versión gratis se juntan muchos usuarios (hoy ${formatoNumero(o.usuariosGratis)}) y cada mes una parte chica pasa a pagar. Cuestan servidores aunque no paguen.`}
        </p>
        {pr.prueba === 'gratis' && (
          <Interruptor valor={pr.publicidad} onCambio={(v) => accion({ tipo: 'precios', publicidad: v }, false)}>Mostrar publicidad a los usuarios gratis (deja plata, baja un poco las estrellas)</Interruptor>
        )}
        <Deslizador
          etiqueta="Notificaciones y recordatorios"
          valor={o.notificaciones}
          min={0}
          max={1}
          paso={0.1}
          texto={o.notificaciones < 0.2 ? 'Casi ninguna' : o.notificaciones > 0.6 ? 'Muchas (molestan)' : 'Algunas'}
          onCambio={(v) => accion({ tipo: 'notificaciones', valor: v })}
        />
        <p className="secundario chico">Insistir hace que más gente pague y menos se dé de baja, pero las reseñas se quejan.</p>
        <div className="fila">
          <button className="boton" onClick={() => { if (confirm('¿Pasar el precio mensual nuevo a los suscriptores actuales que pagan menos? Entra más plata, pero algunos se van a dar de baja.')) accion({ tipo: 'repreciar' }, false); }}>
            Aplicar el precio nuevo a los suscriptores actuales
          </button>
        </div>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>La tienda</h2>
          <p className="chico">
            <Termino id="calificacion">Calificación</Termino>: <b>{formatoNumero(o.calificacion, 1)} ★</b> ({formatoNumero(o.resenas, 0)} reseñas recientes). Con buenas estrellas, casi todos los que entran a la ficha instalan, y la tienda te puede destacar.
          </p>
          <p className="chico">
            <Termino id="comisionTienda">Comisión de la tienda</Termino>: <b>{formatoPorcentaje(com.valor, 0)}</b> de cada pago. {com.pasos[0]}
          </p>
          {o.destacada > 0 && <p className="nota exito">La tienda te está destacando: llegan muchas instalaciones sin pagar anuncios.</p>}
          {o.viral > 0 && <p className="nota exito">Momento viral: mucha gente recomienda la app.</p>}
          {o.caida > 0 && <p className="nota peligro">La app anda mal o está caída: las reseñas se llenan de una estrella y más gente se da de baja.</p>}
          {o.gigante > 0 && <p className="nota peligro">Una empresa grande regala algo parecido: cuesta más conseguir suscriptores y se van más.</p>}
        </div>
        <div className="tarjeta pila">
          <h2>Esta semana</h2>
          {!lanzada ? (
            <p className="secundario">La app todavía no está en la tienda.</p>
          ) : (
            <table className="tabla">
              <tbody>
                <tr><td><Termino id="instalaciones">Instalaciones</Termino> por anuncios</td><td className="n">{formatoNumero(s.pagas, 0)}</td></tr>
                <tr><td>De la tienda y búsquedas</td><td className="n">{formatoNumero(s.organicas, 0)}</td></tr>
                <tr><td>Por recomendaciones</td><td className="n">{formatoNumero(s.recomendaciones, 0)}</td></tr>
                {pr.prueba === 'prueba7' && <tr><td>Empezaron la prueba gratis</td><td className="n">{formatoNumero(s.pruebas, 0)}</td></tr>}
                <tr><td className="fuerte">Suscriptores nuevos</td><td className="n fuerte">{formatoNumero(s.nuevos, 0)}</td></tr>
                <tr><td>Se dieron de baja</td><td className="n">{formatoNumero(s.bajas, 0)}</td></tr>
                <tr><td>Suscriptores que pagan hoy</td><td className="n">{formatoNumero(suscriptores(o))}</td></tr>
              </tbody>
            </table>
          )}
          <p className="secundario chico">Los anuncios se arman en Marketing; el <Termino id="cpi">costo por instalación</Termino> sube si gastás mucho en un mismo canal y en las fiestas.</p>
        </div>
      </div>
    </div>
  );
}
