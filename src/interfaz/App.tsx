// Aplicación: portada, partida nueva, juego. Maneja los avisos flotantes y las ventanas de
// explicación ("¿De dónde sale?") y del glosario, que se usan en todas las pantallas.

import { useCallback, useEffect, useRef, useState } from 'react';
import { GLOSARIO } from '../datos/glosario';
import type { EstadoPartida } from '../motor/tipos';
import { ProveedorJuego, type Aviso, type Explicacion } from './juego';
import { Inicio } from './pantallas/Inicio';
import { NuevaPartida } from './pantallas/NuevaPartida';
import { Juego } from './pantallas/Juego';

type Etapa = { tipo: 'inicio' } | { tipo: 'nueva' } | { tipo: 'juego'; partida: EstadoPartida; id: string | null; nombre: string; clave: number };

const TERMINOS = Object.fromEntries(GLOSARIO.map((g) => [g.id, g]));

export function aplicarTema(t: string) {
  if (t === 'claro' || t === 'oscuro') document.documentElement.dataset.tema = t;
  else delete document.documentElement.dataset.tema;
}

export function temaGuardado(): string {
  try {
    return localStorage.getItem('capitalist:tema') ?? 'sistema';
  } catch {
    return 'sistema';
  }
}

export function App() {
  const [etapa, setEtapa] = useState<Etapa>({ tipo: 'inicio' });
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [modal, setModal] = useState<Explicacion | null>(null);
  const contador = useRef(0);

  useEffect(() => aplicarTema(temaGuardado()), []);

  const avisar = useCallback((texto: string, tono: Aviso['tono'] = 'info', pasos?: string[]) => {
    const id = ++contador.current;
    setAvisos((a) => [...a.filter((x) => x.texto.slice(0, 40) !== texto.slice(0, 40)).slice(-2), { id, texto, tono, pasos }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tono === "error" ? 8000 : 4500);
  }, []);

  const explicar = useCallback((e: Explicacion) => setModal(e), []);
  const verTermino = useCallback((id: string) => {
    const t = TERMINOS[id];
    if (t) setModal({ titulo: t.termino, pasos: [], termino: id });
  }, []);

  const empezar = (partida: EstadoPartida, id: string | null, nombre: string) => setEtapa({ tipo: 'juego', partida, id, nombre, clave: Date.now() });

  return (
    <div className="app">
      {etapa.tipo === 'inicio' && <Inicio onNueva={() => setEtapa({ tipo: 'nueva' })} onAbrir={empezar} avisar={avisar} />}
      {etapa.tipo === 'nueva' && <NuevaPartida onVolver={() => setEtapa({ tipo: 'inicio' })} onCrear={(p) => empezar(p, null, p.fundador.nombre)} />}
      {etapa.tipo === 'juego' && (
        <ProveedorJuego
          key={etapa.clave}
          inicial={etapa.partida}
          idGuardado={etapa.id}
          nombreGuardado={etapa.nombre}
          onSalir={() => setEtapa({ tipo: 'inicio' })}
          avisar={avisar}
          explicar={explicar}
          verTermino={verTermino}
        >
          <Juego />
        </ProveedorJuego>
      )}

      <div className="avisos" aria-live="polite">
        {avisos.map((a) => (
          <div key={a.id} className={`aviso-flot ${a.tono}`} role={a.tono === 'error' ? 'alert' : 'status'}>
            <div>
              <div>{a.texto}</div>
              {a.pasos && a.pasos.length > 0 && (
                <button className="enlace chico" onClick={() => setModal({ titulo: 'Detalle', pasos: a.pasos!, valor: a.texto })}>
                  Ver la cuenta
                </button>
              )}
            </div>
            <button className="cerrar" aria-label="Cerrar aviso" onClick={() => setAvisos((x) => x.filter((y) => y.id !== a.id))}>✕</button>
          </div>
        ))}
      </div>

      {modal && (
        <div className="fondo-modal" onClick={() => setModal(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={modal.titulo} onClick={(e) => e.stopPropagation()}>
            <h2>{modal.titulo}</h2>
            {modal.valor && <p className="fuerte" style={{ fontSize: '1.25rem', marginBottom: 6 }}>{modal.valor}</p>}
            {modal.pasos.length > 0 && (
              <>
                <p className="secundario chico">¿De dónde sale?</p>
                <ol className="pasos">
                  {modal.pasos.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ol>
              </>
            )}
            {modal.termino && TERMINOS[modal.termino] && (
              <div className="nota" style={{ marginTop: 12 }}>
                <p className="fuerte" style={{ color: 'var(--tinta)' }}>{TERMINOS[modal.termino].termino}</p>
                <p style={{ marginTop: 4 }}>{TERMINOS[modal.termino].definicion}</p>
                {TERMINOS[modal.termino].ejemplo && <p style={{ marginTop: 6 }}><b>Ejemplo:</b> {TERMINOS[modal.termino].ejemplo}</p>}
              </div>
            )}
            <div className="pie-modal">
              <button className="boton primario" onClick={() => setModal(null)} autoFocus>Entendido</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
