// Marco del juego: barra de arriba (fecha, caja, tu plata, avanzar), menú y pantalla actual.

import { useState } from 'react';
import { fechaDe, monedaDe } from '../../motor/contexto';
import { semanasHastaFinDeMes, textoFecha } from '../../motor/nucleo/calendario';
import { formatoMonedaCorto } from '../../motor/nucleo/dinero';
import { useJuego, type Pantalla } from '../juego';
import { Ajustes } from './Ajustes';
import { Bolsa } from './Bolsa';
import { Equipo } from './Equipo';
import { Finanzas } from './Finanzas';
import { Financiamiento } from './Financiamiento';
import { Noticias } from './Noticias';
import { Operacion, nombreOperacion } from './Operacion';
import { Patrimonio } from './Patrimonio';
import { Ranking } from './Ranking';
import { Holding } from './Holding';
import { Mercado } from './Mercado';
import { Startups } from './Startups';
import { Resumen } from './Resumen';
import { Ventas } from './Ventas';
import { Vos } from './Vos';

interface ItemMenu {
  id: Pantalla;
  nombre: string;
  icono: string;
  conEmpresa?: boolean;
}

export function Juego() {
  const j = useJuego();
  const { partida: p, empresa: e, pantalla, avanzando, progreso } = j;
  const [masAbierto, setMasAbierto] = useState(false);
  const f = fechaDe(p);
  const hastaMes = semanasHastaFinDeMes(f) + 1;
  const pendientes = p.pendientes.length;
  const urgente = p.pendientes.find((x) => x.urgente);
  const nuevas = p.noticias.filter((n) => n.semana >= j.ultimaVista).length;
  const menu: ItemMenu[] = [
    { id: 'resumen', nombre: e ? 'Mi empresa' : 'Empezar', icono: '🏠' },
    { id: 'operacion', nombre: e ? nombreOperacion(e) : 'Operación', icono: '⚙️', conEmpresa: true },
    { id: 'equipo', nombre: 'Equipo', icono: '👥', conEmpresa: true },
    { id: 'ventas', nombre: 'Marketing y competencia', icono: '📣', conEmpresa: true },
    { id: 'finanzas', nombre: 'Finanzas', icono: '💰', conEmpresa: true },
    { id: 'financiamiento', nombre: 'Inversores y socios', icono: '📈', conEmpresa: true },
    { id: 'bolsa', nombre: 'Bolsa', icono: '📊' },
    { id: 'patrimonio', nombre: 'Patrimonio', icono: '💼' },
    { id: 'holding', nombre: 'Holding', icono: '🏢' },
    { id: 'mercado', nombre: 'Comprar empresas', icono: '🛒' },
    { id: 'startups', nombre: 'Startups', icono: '🚀' },
    { id: 'ranking', nombre: 'Ranking', icono: '🏆' },
    { id: 'noticias', nombre: 'Noticias y decisiones', icono: '📰' },
    { id: 'vos', nombre: 'Vos', icono: '🙂' },
    { id: 'ajustes', nombre: 'Guardar y ajustes', icono: '💾' },
  ];
  const visibles = menu.filter((m) => !m.conEmpresa || e);
  const ofertas = e ? e.financiamiento.termSheets.filter((t) => t.estado === 'ofrecido').length : 0;
  const insignia = (id: Pantalla) => {
    if (id === 'financiamiento') return ofertas > 0 ? ofertas : null;
    return id === 'noticias' && pendientes + Math.min(nuevas, 9) > 0 ? (pendientes > 0 ? pendientes : '•') : null;
  };
  const principalesMovil: Pantalla[] = e ? ['resumen', 'operacion', 'equipo', 'finanzas'] : ['resumen', 'noticias', 'vos'];

  return (
    <div className="juego">
      {avanzando && <div className="barra-avance" style={{ width: `${progreso * 100}%` }} />}
      <header className="barra-superior">
        <span className="marca">Capitalist</span>
        <div className="dato">
          <span className="etq">Fecha</span>
          <span className="val fecha">{textoFecha(f)}</span>
        </div>
        {e && (
          <div className="dato">
            <span className="etq">Caja de {e.nombre.length > 14 ? 'la empresa' : e.nombre}</span>
            <span className={`val num ${e.libro.saldos.caja < 0 ? 'neg' : ''}`}>{formatoMonedaCorto(e.libro.saldos.caja, monedaDe(e.pais))}</span>
          </div>
        )}
        <div className="dato">
          <span className="etq">Tu plata</span>
          <span className="val num">{formatoMonedaCorto(p.fundador.caja, monedaDe(p.fundador.pais))}</span>
        </div>
        <span className="espacio" />
        <div className="avance">
          <button className="boton primario" disabled={avanzando} onClick={() => void j.avanzar(1)} title="Avanzar una semana">+1 semana</button>
          <button className="boton" disabled={avanzando} onClick={() => void j.avanzar(hastaMes)} title="Avanzar hasta el cierre del mes">Fin de mes</button>
          <button className="boton" disabled={avanzando} onClick={() => void j.avanzar(13)} title="Avanzar 13 semanas (un trimestre)">+3 meses</button>
        </div>
      </header>

      <nav className="lateral" aria-label="Secciones">
        {visibles.map((m) => (
          <button key={m.id} className={pantalla === m.id ? 'activo' : ''} onClick={() => j.ir(m.id)} aria-current={pantalla === m.id ? 'page' : undefined}>
            <span className="icono" aria-hidden="true">{m.icono}</span>
            {m.nombre}
            {insignia(m.id) != null && <span className="insignia">{insignia(m.id)}</span>}
          </button>
        ))}
      </nav>

      <main className="contenido">
        {urgente && pantalla !== 'resumen' && pantalla !== 'noticias' && (
          <div className="nota peligro fila entre" role="alert" style={{ marginBottom: 14, gap: 10 }}>
            <span>⚠ Decisión urgente: <b>{urgente.titulo}</b>. El tiempo no avanza hasta que decidas.</span>
            <button className="boton chico" onClick={() => j.ir('resumen')}>Decidir</button>
          </div>
        )}
        {pantalla === 'resumen' && <Resumen />}
        {pantalla === 'operacion' && e && <Operacion />}
        {pantalla === 'equipo' && e && <Equipo />}
        {pantalla === 'ventas' && e && <Ventas />}
        {pantalla === 'finanzas' && e && <Finanzas />}
        {pantalla === 'financiamiento' && e && <Financiamiento />}
        {pantalla === 'noticias' && <Noticias />}
        {pantalla === 'bolsa' && <Bolsa />}
        {pantalla === 'patrimonio' && <Patrimonio />}
        {pantalla === 'holding' && <Holding />}
        {pantalla === 'mercado' && <Mercado />}
        {pantalla === 'startups' && <Startups />}
        {pantalla === 'ranking' && <Ranking />}
        {pantalla === 'vos' && <Vos />}
        {pantalla === 'ajustes' && <Ajustes />}
        {!e && ['operacion', 'equipo', 'ventas', 'finanzas', 'financiamiento'].includes(pantalla) && <Resumen />}
      </main>

      <nav className="nav-movil" aria-label="Secciones">
        {visibles
          .filter((m) => principalesMovil.includes(m.id))
          .map((m) => (
            <button key={m.id} className={pantalla === m.id ? 'activo' : ''} onClick={() => { setMasAbierto(false); j.ir(m.id); }}>
              <span className="icono" aria-hidden="true">{m.icono}</span>
              {m.id === 'operacion' ? 'Operación' : m.id === 'resumen' && e ? 'Empresa' : m.nombre.split(' ')[0]}
              {insignia(m.id) != null && <span className="insignia">{insignia(m.id)}</span>}
            </button>
          ))}
        <button className={!principalesMovil.includes(pantalla) ? 'activo' : ''} onClick={() => setMasAbierto(!masAbierto)}>
          <span className="icono" aria-hidden="true">☰</span>
          Más
          {pendientes + ofertas > 0 && <span className="insignia">{pendientes + ofertas}</span>}
        </button>
      </nav>

      {masAbierto && (
        <div className="fondo-modal" onClick={() => setMasAbierto(false)}>
          <div className="modal" onClick={(ev) => ev.stopPropagation()} role="dialog" aria-label="Más secciones">
            <div className="pila">
              {visibles
                .filter((m) => !principalesMovil.includes(m.id))
                .map((m) => (
                  <button key={m.id} className="boton" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => { setMasAbierto(false); j.ir(m.id); }}>
                    <span aria-hidden="true">{m.icono}</span> {m.nombre}
                    {insignia(m.id) != null && <span className="insignia">{insignia(m.id)}</span>}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
