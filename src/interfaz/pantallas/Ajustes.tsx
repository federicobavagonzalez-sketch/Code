// Guardar, exportar, tema y glosario.

import { useState } from 'react';
import { GLOSARIO } from '../../datos/glosario';
import { exportarTexto } from '../../guardado/formato';
import { textoSemana } from '../../motor/simulacion';
import { aplicarTema, temaGuardado } from '../App';
import { Segmentado } from '../componentes/basicos';
import { useJuego } from '../juego';

export function Ajustes() {
  const { partida: p, guardar, salir, avisar, nombreGuardado } = useJuego();
  const [tema, setTema] = useState(temaGuardado());
  const [texto, setTexto] = useState('');
  const [nombre, setNombre] = useState(nombreGuardado);
  const [buscar, setBuscar] = useState('');

  const cambiarTema = (t: string) => {
    setTema(t);
    aplicarTema(t);
    try {
      localStorage.setItem('capitalist:tema', t);
    } catch {
      /* sin localStorage: el tema dura hasta cerrar */
    }
  };

  const descargar = async () => {
    try {
      const t = await exportarTexto(p);
      const blob = new Blob([t], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${p.fundador.nombre.replace(/[^\p{L}\p{N}]+/gu, '-')}-${textoSemana(p).replace(/\s+/g, '-')}.capitalist`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      avisar('Partida exportada. Si no se descargó, usá "Copiar como texto".', 'ok');
    } catch (err) {
      avisar(`No se pudo exportar: ${err instanceof Error ? err.message : String(err)}`, 'error');
    }
  };

  const copiar = async () => {
    const t = await exportarTexto(p);
    setTexto(t);
    try {
      await navigator.clipboard.writeText(t);
      avisar('Copiado. Guardalo en un archivo de texto o mandátelo por mail.', 'ok');
    } catch {
      avisar('No se pudo copiar solo: seleccioná el texto de abajo y copialo.', 'info');
    }
  };

  const [verTodo, setVerTodo] = useState(false);
  const terminos = GLOSARIO.filter((g) => !buscar || (g.termino + g.definicion).toLowerCase().includes(buscar.toLowerCase()));

  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div>
          <h1>Guardar y ajustes</h1>
          <p className="secundario">La partida se guarda sola en este navegador cada fin de mes.</p>
        </div>
      </div>

      <div className="grilla dos">
        <div className="tarjeta pila">
          <h2>Guardar</h2>
          <label className="campo">
            <span>Nombre de la partida</span>
            <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} />
          </label>
          <div className="fila">
            <button className="boton primario" onClick={() => void guardar(nombre).then(() => avisar('Partida guardada.', 'ok'))}>Guardar ahora</button>
            <button className="boton" onClick={() => void guardar(`${nombre} · ${textoSemana(p)}`, true)}>Guardar una copia aparte</button>
          </div>
          <p className="secundario muychico">Una copia aparte sirve para volver a este momento si algo sale mal.</p>
          <button className="boton" onClick={salir}>Guardar y volver al inicio</button>
        </div>
        <div className="tarjeta pila">
          <h2>Exportar a un archivo</h2>
          <p className="secundario chico">Para pasar la partida a otra compu o al celular, o para no perderla si se borran los datos del navegador.</p>
          <div className="fila">
            <button className="boton" onClick={() => void descargar()}>Descargar archivo</button>
            <button className="boton" onClick={() => void copiar()}>Copiar como texto</button>
          </div>
          {texto && <textarea readOnly rows={4} value={texto} onFocus={(e) => e.target.select()} aria-label="Partida como texto" />}
          <p className="secundario muychico">Para abrirla: en el inicio, "Abrir una partida exportada".</p>
        </div>
      </div>

      <div className="tarjeta pila">
        <h2>Apariencia</h2>
        <Segmentado opciones={[{ id: 'sistema', nombre: 'Como el sistema' }, { id: 'claro', nombre: 'Claro' }, { id: 'oscuro', nombre: 'Oscuro' }]} valor={tema} onCambio={cambiarTema} />
      </div>

      <div className="tarjeta">
        <div className="cabecera">
          <h2>Glosario</h2>
          <input type="text" placeholder="Buscar un término" value={buscar} onChange={(e) => setBuscar(e.target.value)} style={{ maxWidth: 260 }} aria-label="Buscar en el glosario" />
        </div>
        <div className="grilla auto-ancha">
          {(buscar || verTodo ? terminos : terminos.slice(0, 6)).map((g) => (
            <div key={g.id} className="nota" style={{ color: 'var(--tinta)' }}>
              <div className="fuerte">{g.termino}</div>
              <div className="chico">{g.definicion}</div>
              {g.ejemplo && <div className="chico secundario" style={{ marginTop: 4 }}>Ejemplo: {g.ejemplo}</div>}
            </div>
          ))}
        </div>
        {!buscar && !verTodo && terminos.length > 6 && (
          <button className="boton fantasma" style={{ marginTop: 10 }} onClick={() => setVerTodo(true)}>
            Ver los {terminos.length} términos
          </button>
        )}
        {buscar && terminos.length === 0 && <p className="secundario">No hay ningún término con esa palabra.</p>}
      </div>

      <div className="tarjeta">
        <h2>Cómo se juega</h2>
        <ol className="chico" style={{ paddingLeft: 18, margin: '6px 0 0' }}>
          <li>El tiempo avanza solo cuando tocás "+1 semana", "Fin de mes" o "+3 meses". Se frena si pasa algo que necesita tu decisión.</li>
          <li>Tus decisiones (contratar, precios, marketing, préstamos) se aplican al instante y se notan en las semanas siguientes.</li>
          <li>Cada número subrayado se puede tocar para ver de dónde sale. Las palabras subrayadas en azul tienen explicación.</li>
          <li>Se puede perder: si la empresa no puede pagar, quiebra. La partida sigue: podés trabajar, juntar plata y volver a empezar.</li>
          <li>Partida: {p.semilla} (semilla). Con la misma semilla y las mismas decisiones pasa exactamente lo mismo.</li>
        </ol>
      </div>
    </div>
  );
}
