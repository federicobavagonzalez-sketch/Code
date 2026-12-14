// Partida nueva: tu nombre, tu edad, tu país y tu historia (trasfondo). La dificultad sale de acá:
// no hay niveles "fácil" o "difícil", hay puntos de partida distintos.

import { useMemo, useState } from 'react';
import { PAISES } from '../../datos/paises';
import { TRASFONDOS } from '../../datos/trasfondos';
import { ANIO_PRESENTE, EPOCAS } from '../../datos/epocas';
import { indiceInicialEpoca, nombreMonedaEn } from '../../motor/mundo/historia';
import type { PaisId } from '../../datos/tipos';
import { crearFundador } from '../../motor/fundador';
import { formatoMoneda } from '../../motor/nucleo/dinero';
import { nuevaPartida } from '../../motor/simulacion';
import type { EstadoPartida } from '../../motor/tipos';

const HABILIDADES: Record<string, string> = { tecnica: 'Técnica', ventas: 'Ventas', gestion: 'Gestión', finanzas: 'Finanzas', liderazgo: 'Liderazgo' };

function semillaAlAzar(): string {
  const p = ['rio', 'sol', 'faro', 'puente', 'norte', 'plaza', 'cerro', 'delta', 'trigo', 'viento'];
  return `${p[Math.floor(Math.random() * p.length)]}-${Math.floor(Math.random() * 9000 + 1000)}`;
}

export function NuevaPartida({ onVolver, onCrear }: { onVolver: () => void; onCrear: (p: EstadoPartida) => void }) {
  const [nombre, setNombre] = useState('');
  const [pais, setPais] = useState<PaisId>('AR');
  const [trasfondo, setTrasfondo] = useState('facultad');
  const [edad, setEdad] = useState<number | null>(null);
  const [semilla, setSemilla] = useState(semillaAlAzar);
  const [anio, setAnio] = useState(ANIO_PRESENTE);
  const [historia, setHistoria] = useState(true);
  const [error, setError] = useState('');

  const t = TRASFONDOS.find((x) => x.id === trasfondo)!;
  const vista = useMemo(() => crearFundador('Vos', pais, trasfondo, edad ?? undefined), [pais, trasfondo, edad]);
  const moneda = PAISES[pais].moneda;
  // Los montos del trasfondo están en plata de hoy: se llevan a los precios de la época elegida.
  const indice = indiceInicialEpoca(pais, anio);
  const enEpoca = (x: number) => Math.round(x * indice);
  const pasado = anio < ANIO_PRESENTE;

  const crear = () => {
    const n = nombre.trim();
    if (n.length < 2) {
      setError('Escribí tu nombre (al menos 2 letras).');
      return;
    }
    try {
      onCrear(nuevaPartida({ semilla: semilla.trim() || semillaAlAzar(), nombre: n, pais, trasfondo, edad: edad ?? undefined, anio, historia }));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="asistente">
      <button className="boton fantasma chico" onClick={onVolver}>← Volver</button>
      <h1 style={{ marginTop: 8 }}>¿Quién sos?</h1>
      <p className="secundario">Tu historia define con cuánta plata arrancás, qué sabés hacer y a quién conocés. No hay niveles de dificultad: la dificultad sale de acá.</p>

      <div className="tarjeta" style={{ marginTop: 16 }}>
        <div className="grilla dos">
          <label className="campo">
            <span>Tu nombre</span>
            <input type="text" value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} placeholder="Como te van a llamar en el juego" />
          </label>
          <label className="campo">
            <span>Tu edad</span>
            <input
              type="number"
              min={18}
              max={70}
              value={edad ?? t.edad}
              onChange={(e) => setEdad(Math.max(18, Math.min(70, Number(e.target.value) || t.edad)))}
            />
          </label>
        </div>
      </div>

      <div className="tarjeta">
        <h2>¿Dónde vivís?</h2>
        <p className="secundario chico" style={{ marginBottom: 10 }}>Tu empresa va a estar en tu país. Cada país tiene su moneda, su inflación, sus impuestos, sus leyes laborales y sus crisis.</p>
        <div className="opciones">
          {(Object.keys(PAISES) as PaisId[]).map((id) => (
            <button key={id} className={`opcion ${pais === id ? 'activo' : ''}`} onClick={() => setPais(id)}>
              <span className="t">{PAISES[id].nombre}</span>
              <span className="d">
                {id === 'AR'
                  ? 'Inflación alta, crisis frecuentes, dólar que salta, indemnizaciones caras. Mercado chico pero con oportunidades.'
                  : 'Economía estable, mercado enorme, sueldos y alquileres caros, despedir es barato y conseguir crédito es más fácil.'}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="tarjeta">
        <h2>¿Cuándo empieza tu historia?</h2>
        <p className="secundario chico" style={{ marginBottom: 10 }}>Cuanto antes empezás, más cosas faltan por inventar (y más crisis te tocan vivir). Los precios, el dólar y las tasas son los de esa época.</p>
        <div className="opciones">
          {EPOCAS.map((x) => (
            <button key={x.anio} className={`opcion ${anio === x.anio ? 'activo' : ''}`} onClick={() => setAnio(x.anio)}>
              <span className="t">{x.nombre}</span>
              <span className="d">{x.descripcion}</span>
            </button>
          ))}
        </div>
        {pasado && (
          <>
            <h3 style={{ marginTop: 14 }}>¿Cómo sigue la economía?</h3>
            <div className="opciones" style={{ marginTop: 6 }}>
              <button className={`opcion ${historia ? 'activo' : ''}`} onClick={() => setHistoria(true)}>
                <span className="t">Como fue la historia</span>
                <span className="d">Las crisis, devaluaciones, cambios de moneda y burbujas llegan en sus fechas (aproximadas). Desde 2026 sigue al azar.</span>
              </button>
              <button className={`opcion ${!historia ? 'activo' : ''}`} onClick={() => setHistoria(false)}>
                <span className="t">Al azar</span>
                <span className="d">Arranca con la economía de {anio}, pero desde ahí las crisis y los auges son aleatorios: no sirve saber qué pasó.</span>
              </button>
            </div>
          </>
        )}
      </div>

      <div className="tarjeta">
        <h2>Tu historia</h2>
        <div className="opciones" style={{ marginTop: 6 }}>
          {TRASFONDOS.map((x) => (
            <button key={x.id} className={`opcion ${trasfondo === x.id ? 'activo' : ''}`} onClick={() => { setTrasfondo(x.id); setEdad(null); }}>
              <span className="t">{x.nombre}</span>
              <span className="d">{x.descripcion}</span>
            </button>
          ))}
        </div>
        <hr className="separador" />
        <div className="grilla dos">
          <div>
            <h3>Arrancás con</h3>
            <div className="tabla-cont">
              <table className="tabla" style={{ marginTop: 6 }}>
                <tbody>
                  <tr><td>Ahorros</td><td className="n">{formatoMoneda(enEpoca(vista.caja), moneda)}</td></tr>
                  <tr><td>Deudas</td><td className="n">{formatoMoneda(enEpoca(vista.deuda), moneda)}</td></tr>
                  <tr><td>Tu costo de vida por mes</td><td className="n">{formatoMoneda(enEpoca(vista.costoDeVidaMensual), moneda)}</td></tr>
                  <tr><td>Lo que podrían poner amigos y familia</td><td className="n">{formatoMoneda(enEpoca(vista.amigosFamiliaDisponible), moneda)}</td></tr>
                  <tr><td>Reputación</td><td className="n">{vista.reputacion}/100</td></tr>
                </tbody>
              </table>
            </div>
            {pasado && pais === 'AR' && <p className="secundario chico" style={{ marginTop: 6 }}>En {nombreMonedaEn(pais, anio)}, la moneda de {anio}.</p>}
            <p className="nota exito chico" style={{ marginTop: 10 }}><b>A favor:</b> {t.ventaja}</p>
            <p className="nota peligro chico" style={{ marginTop: 6 }}><b>En contra:</b> {t.desventaja}</p>
          </div>
          <div>
            <h3>Lo que sabés hacer</h3>
            <div className="pila" style={{ marginTop: 8 }}>
              {Object.entries(vista.habilidades).map(([k, v]) => (
                <div className="habilidad" key={k}>
                  <span>{HABILIDADES[k]}</span>
                  <div className="progreso"><div style={{ width: `${v}%` }} /></div>
                  <span className="num derecha">{v}</span>
                </div>
              ))}
            </div>
            <h3 style={{ marginTop: 14 }}>Cuánto sabés de cada rubro</h3>
            <div className="pila" style={{ marginTop: 8 }}>
              {[['software', 'Software'], ['hogar', 'Servicios para el hogar'], ['gastronomia', 'Gastronomía'], ['comercio', 'Comercios'], ['online', 'Vender por internet'], ['industria', 'Fábricas']].map(([k, n]) => (
                <div className="habilidad" key={k}>
                  <span>{n}</span>
                  <div className="progreso"><div style={{ width: `${vista.conocimiento[k as 'software']}%`, background: 'var(--serie-3)' }} /></div>
                  <span className="num derecha">{vista.conocimiento[k as 'software']}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <details className="tarjeta desplegable">
        <summary>Opciones avanzadas: semilla de la partida</summary>
        <p className="secundario chico">La semilla decide el azar de la partida. Con la misma semilla y las mismas decisiones pasa exactamente lo mismo: sirve para compartir un desafío o repetir una partida.</p>
        <div className="fila" style={{ marginTop: 8 }}>
          <input type="text" value={semilla} onChange={(e) => setSemilla(e.target.value)} style={{ maxWidth: 260 }} aria-label="Semilla" />
          <button className="boton chico" onClick={() => setSemilla(semillaAlAzar())}>Otra al azar</button>
        </div>
      </details>

      {error && <p className="nota peligro" style={{ marginTop: 12 }}>{error}</p>}
      <div className="botonera">
        <button className="boton" onClick={onVolver}>Volver</button>
        <button className="boton primario grande" onClick={crear}>Empezar mi historia</button>
      </div>
    </div>
  );
}
