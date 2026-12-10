// Pantalla "Planta" de la fábrica (en construcción).
import type { Empresa } from '../../motor/tipos';

export function OperacionIndustria({ e }: { e: Empresa }) {
  return <div className="tarjeta">{e.nombre}</div>;
}
