// La hoja de ruta que comparten los rubros de software: qué construyen los ingenieros y en qué orden,
// calidad contra velocidad y cuánto tiempo va a pagar la deuda técnica.

import type { FuncionConstruible, ProductoEnConstruccion } from '../../motor/familias/producto';
import { formatoNumero, formatoPorcentaje } from '../../motor/nucleo/dinero';
import { Deslizador, Progreso, Termino } from '../componentes/basicos';

export function HojaDeRuta({ o, datos, columna, accion, nota }: {
  o: ProductoEnConstruccion & { desactualizacion?: number };
  datos: FuncionConstruible[];
  /** Una columna propia del rubro (para quién es, qué efecto tiene). */
  columna?: { titulo: string; valor: (id: string) => string };
  accion: (a: Record<string, unknown>, silencioso?: boolean) => void;
  nota?: string;
}) {
  const orden = [...o.hojaDeRuta];
  const mover = (id: string, delta: number) => {
    const pendientes = orden.filter((x) => o.funciones.find((f) => f.id === x)?.estado !== 'lanzada');
    const i = pendientes.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= pendientes.length) return;
    [pendientes[i], pendientes[j]] = [pendientes[j], pendientes[i]];
    accion({ tipo: 'hojaDeRuta', orden: pendientes });
  };
  const funciones = [
    ...o.funciones.filter((f) => f.estado === 'lanzada'),
    ...orden.map((id) => o.funciones.find((f) => f.id === id)).filter((f): f is NonNullable<typeof f> => !!f && f.estado !== 'lanzada'),
  ];
  const nombre = (id: string) => datos.find((x) => x.id === id)?.nombre ?? id;

  return (
    <div className="tarjeta">
      <div className="cabecera">
        <h2>Producto: hoja de ruta</h2>
        <span className="secundario chico">Los ingenieros construyen en este orden. Subí o bajá lo pendiente.</span>
      </div>
      <div className="tabla-cont">
        <table className="tabla">
          <thead>
            <tr><th>Función</th>{columna && <th>{columna.titulo}</th>}<th className="n">Avance</th><th></th></tr>
          </thead>
          <tbody>
            {funciones.map((f) => {
              const d = datos.find((x) => x.id === f.id);
              if (!d) return null;
              const falta = (d.requiere ?? []).filter((r) => o.funciones.find((x) => x.id === r)?.estado !== 'lanzada');
              return (
                <tr key={f.id}>
                  <td>
                    <div className="fuerte">{d.nombre}</div>
                    <div className="secundario muychico">{d.descripcion}{falta.length > 0 ? ` Necesita antes: ${falta.map(nombre).join(', ')}.` : ''}</div>
                  </td>
                  {columna && <td className="chico">{columna.valor(f.id)}</td>}
                  <td className="n" style={{ minWidth: 130 }}>
                    {f.estado === 'lanzada' ? (
                      <span className="estado bien">Lanzada</span>
                    ) : (
                      <>
                        <Progreso valor={f.progreso / d.esfuerzo} />
                        <span className="muychico secundario">{formatoNumero(f.progreso, 0)} de {d.esfuerzo} semanas-ingeniero</span>
                      </>
                    )}
                  </td>
                  <td className="n">
                    {f.estado !== 'lanzada' && (
                      <span className="fila" style={{ gap: 4, flexWrap: 'nowrap' }}>
                        <button className="boton chico" aria-label={`Subir ${d.nombre}`} onClick={() => mover(f.id, -1)}>↑</button>
                        <button className="boton chico" aria-label={`Bajar ${d.nombre}`} onClick={() => mover(f.id, 1)}>↓</button>
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="grilla dos" style={{ marginTop: 12 }}>
        <Deslizador
          etiqueta="Calidad o velocidad"
          valor={o.velocidad}
          min={0}
          max={1}
          paso={0.05}
          texto={o.velocidad < 0.35 ? 'Prolijo (lento, poca deuda)' : o.velocidad > 0.65 ? 'Rápido (más deuda técnica)' : 'Equilibrado'}
          onCambio={(v) => accion({ tipo: 'velocidad', valor: v })}
        />
        <Deslizador
          etiqueta="Tiempo para pagar la deuda técnica"
          valor={o.asignacionDeuda}
          min={0}
          max={0.6}
          paso={0.05}
          texto={formatoPorcentaje(o.asignacionDeuda, 0)}
          onCambio={(v) => accion({ tipo: 'asignacionDeuda', valor: v })}
        />
      </div>
      <p className="secundario chico" style={{ marginTop: 6 }}>
        <Termino id="deudaTecnica">Deuda técnica</Termino> actual: <b>{formatoNumero(o.deudaTecnica, 0)}/100</b>. Construir rápido te da funciones antes; la deuda frena después y provoca problemas.
        {o.desactualizacion !== undefined && (
          <> <Termino id="actualizacion">Atraso en actualizaciones</Termino>: <b>{formatoNumero(o.desactualizacion, 0)}/100</b>{o.desactualizacion > 25 ? ' — faltan programadores para mantener el producto al día.' : '.'}</>
        )}
      </p>
      {nota && <p className="secundario chico">{nota}</p>}
    </div>
  );
}
