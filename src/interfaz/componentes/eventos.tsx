// Tarjetas de decisiones pendientes y de noticias.

import { EVENTOS } from '../../datos/eventos';
import { fecha, textoFecha } from '../../motor/nucleo/calendario';
import type { EventoPendiente, Noticia } from '../../motor/tipos';
import { useJuego } from '../juego';

const TIPO_NOTICIA: Record<string, string> = {
  empresa: 'Empresa',
  mercado: 'Mercado',
  mundo: 'Economía',
  logro: 'Logro',
  alerta: 'Alerta',
  competencia: 'Competencia',
  equipo: 'Equipo',
};

export function TarjetaEvento({ ev }: { ev: EventoPendiente }) {
  const { partida: p, hacer } = useJuego();
  const quedan = ev.vence - p.semana;
  // Lo mismo que hace el motor si no decidís: la opción por defecto o, si no hay, la última.
  const def = EVENTOS.find((d) => d.id === ev.defId);
  const idDefecto = def?.porDefecto ?? def?.opciones?.[def.opciones.length - 1]?.id ?? ev.opciones[ev.opciones.length - 1]?.id;
  const defecto = ev.opciones.find((o) => o.id === idDefecto);
  return (
    <div className={`evento ${ev.urgente ? 'urgente' : ''}`}>
      <div className="fila entre">
        <h3>{ev.urgente ? '⚠ ' : ''}{ev.titulo}</h3>
        <span className="etiqueta">{quedan <= 0 ? 'Vence esta semana' : `Quedan ${quedan} ${quedan === 1 ? 'semana' : 'semanas'}`}</span>
      </div>
      <p style={{ marginTop: 6 }}>{ev.texto}</p>
      <div className="opciones-evento">
        {ev.opciones.map((o) => (
          <button key={o.id} className="boton" onClick={() => hacer({ tipo: 'responderEvento', eventoId: ev.id, opcionId: o.id })}>
            <span>{o.texto}</span>
            {o.detalle && <span className="d">{o.detalle}</span>}
          </button>
        ))}
      </div>
      {defecto && <p className="secundario muychico" style={{ marginTop: 6 }}>Si no decidís a tiempo, queda: «{defecto.texto}».</p>}
    </div>
  );
}

export function ListaNoticias({ noticias, vistaDesde }: { noticias: Noticia[]; vistaDesde?: number }) {
  const { partida: p, explicar } = useJuego();
  if (noticias.length === 0) return <p className="secundario">Sin novedades por ahora.</p>;
  return (
    <div>
      {noticias.map((n) => (
        <div key={n.id} className={`noticia ${vistaDesde != null && n.semana >= vistaDesde ? 'nueva' : ''}`}>
          <div className="meta">
            <span className="etiqueta">{TIPO_NOTICIA[n.tipo] ?? n.tipo}</span>
            <span>{textoFecha(fecha(n.semana, p.anioInicio))}</span>
          </div>
          <div className="t">{n.titulo}</div>
          <div className="chico secundario">{n.texto}</div>
          {n.pasos && n.pasos.length > 0 && (
            <button className="enlace chico" onClick={() => explicar({ titulo: n.titulo, pasos: n.pasos! })}>
              Ver el detalle
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
