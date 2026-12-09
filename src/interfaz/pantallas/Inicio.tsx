// Portada: partida nueva, seguir una guardada o abrir una desde un archivo.

import { useEffect, useState } from 'react';
import { borrarPartida, cargarPartida, listarGuardados, modoAlmacen, type ResumenGuardado } from '../../guardado/almacen';
import { importarTexto } from '../../guardado/formato';
import type { EstadoPartida } from '../../motor/tipos';
import type { Aviso } from '../juego';

export function Inicio({ onNueva, onAbrir, avisar }: {
  onNueva: () => void;
  onAbrir: (p: EstadoPartida, id: string | null, nombre: string) => void;
  avisar: (t: string, tono?: Aviso['tono']) => void;
}) {
  const [guardados, setGuardados] = useState<ResumenGuardado[] | null>(null);
  const [modo, setModo] = useState('');
  const [pegar, setPegar] = useState(false);
  const [texto, setTexto] = useState('');

  const refrescar = () => {
    listarGuardados().then(setGuardados).catch(() => setGuardados([]));
    modoAlmacen().then(setModo).catch(() => setModo('memoria'));
  };
  useEffect(refrescar, []);

  const abrir = async (g: ResumenGuardado) => {
    try {
      onAbrir(await cargarPartida(g.id), g.id, g.nombre);
    } catch (err) {
      avisar(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  const importar = async (t: string) => {
    try {
      const p = await importarTexto(t);
      onAbrir(p, null, `${p.fundador.nombre} (importada)`);
    } catch (err) {
      avisar(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  return (
    <div className="portada">
      <div className="logo-juego">Capitalist</div>
      <p className="bajada">Empezás con poca plata y una idea. Fundás una empresa, armás tu equipo, conseguís plata y tratás de hacerla crecer. Todo con números de verdad: cada uno te dice de dónde sale.</p>

      <div className="tarjeta">
        <div className="fila entre">
          <div>
            <h2>Partida nueva</h2>
            <p className="secundario chico">Elegís quién sos, dónde vivís y con cuánta plata arrancás.</p>
          </div>
          <button className="boton primario grande" onClick={onNueva}>Empezar</button>
        </div>
      </div>

      <div className="tarjeta">
        <h2>Seguir jugando</h2>
        {guardados === null && <p className="secundario">Buscando partidas guardadas…</p>}
        {guardados && guardados.length === 0 && <p className="secundario">Todavía no hay partidas guardadas en este navegador.</p>}
        {guardados && guardados.length > 0 && (
          <div className="lista-guardados">
            {guardados.map((g) => (
              <div className="item" key={g.id}>
                <div className="info">
                  <div className="fuerte">{g.nombre}</div>
                  <div className="secundario chico">{g.empresa} · {g.semanaTexto} · guardada el {g.fecha}</div>
                </div>
                <button className="boton primario" onClick={() => void abrir(g)}>Continuar</button>
                <button
                  className="boton fantasma chico"
                  onClick={() => {
                    if (confirm(`¿Borrar la partida "${g.nombre}"? No se puede deshacer.`)) void borrarPartida(g.id).then(refrescar);
                  }}
                >
                  Borrar
                </button>
              </div>
            ))}
          </div>
        )}
        {modo === 'memoria' && (
          <p className="nota aviso" style={{ marginTop: 10 }}>
            Este navegador no deja guardar partidas (por ejemplo, en modo privado). Podés jugar igual, pero antes de cerrar exportá la partida desde "Ajustes".
          </p>
        )}
      </div>

      <div className="tarjeta">
        <h2>Abrir una partida exportada</h2>
        <p className="secundario chico" style={{ marginBottom: 10 }}>Si exportaste una partida (archivo .capitalist o texto copiado), abrila acá.</p>
        <div className="fila">
          <label className="boton">
            Elegir archivo
            <input
              type="file"
              accept=".capitalist,.json,.txt"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void f.text().then(importar);
                e.target.value = '';
              }}
            />
          </label>
          <button className="boton" onClick={() => setPegar(!pegar)}>Pegar texto</button>
        </div>
        {pegar && (
          <div className="pila" style={{ marginTop: 10 }}>
            <textarea rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Pegá acá el texto de la partida (empieza con CAPITALIST1:)" />
            <button className="boton primario" disabled={!texto.trim()} onClick={() => void importar(texto)}>Abrir</button>
          </div>
        )}
      </div>

      <p className="secundario muychico centro" style={{ marginTop: 24 }}>
        Todos los personajes, empresas y marcas del juego son inventados. Los países y la economía son aproximaciones a la realidad. Las partidas se guardan solo en tu navegador.
      </p>
    </div>
  );
}
