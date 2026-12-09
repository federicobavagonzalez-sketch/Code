// Noticias y decisiones pendientes.

import { useEffect, useState } from 'react';
import { Segmentado } from '../componentes/basicos';
import { ListaNoticias, TarjetaEvento } from '../componentes/eventos';
import { useJuego } from '../juego';

type Filtro = 'todas' | 'empresa' | 'mercado' | 'mundo' | 'logro';

export function Noticias() {
  const { partida: p, ultimaVista, marcarNoticiasVistas } = useJuego();
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [desde] = useState(ultimaVista);
  useEffect(() => {
    marcarNoticiasVistas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.semana]);
  const lista = [...p.noticias]
    .reverse()
    .filter((n) => {
      if (filtro === 'todas') return true;
      if (filtro === 'empresa') return ['empresa', 'alerta', 'equipo'].includes(n.tipo);
      if (filtro === 'mercado') return ['mercado', 'competencia'].includes(n.tipo);
      return n.tipo === filtro;
    })
    .slice(0, 120);
  return (
    <div className="pila">
      <div className="titulo-pantalla">
        <div>
          <h1>Noticias y decisiones</h1>
          <p className="secundario">Lo que pasó en tu empresa, en el mercado y en la economía.</p>
        </div>
      </div>
      {p.pendientes.length > 0 && (
        <div className="pila">
          <h2>Decisiones pendientes</h2>
          {p.pendientes.map((ev) => <TarjetaEvento key={ev.id} ev={ev} />)}
        </div>
      )}
      <div className="tarjeta">
        <div className="cabecera">
          <h2>Noticias</h2>
          <Segmentado
            opciones={[{ id: 'todas', nombre: 'Todas' }, { id: 'empresa', nombre: 'Empresa' }, { id: 'mercado', nombre: 'Mercado' }, { id: 'mundo', nombre: 'Economía' }, { id: 'logro', nombre: 'Logros' }]}
            valor={filtro}
            onCambio={setFiltro}
          />
        </div>
        <ListaNoticias noticias={lista} vistaDesde={desde} />
      </div>
    </div>
  );
}
