// La pantalla de operación es distinta en cada rubro.

import type { Empresa } from '../../motor/tipos';
import { OperacionAlarmas } from '../familias/OperacionAlarmas';
import { OperacionApp } from '../familias/OperacionApp';
import { OperacionGastronomia } from '../familias/OperacionGastronomia';
import { OperacionHogar } from '../familias/OperacionHogar';
import { OperacionLicencias } from '../familias/OperacionLicencias';
import { OperacionRapida } from '../familias/OperacionRapida';
import { OperacionSoftware } from '../familias/OperacionSoftware';
import { useJuego } from '../juego';

export function nombreOperacion(e: Empresa): string {
  if (e.rubro === 'licencias') return 'Sistema y ventas';
  if (e.rubro === 'app') return 'App y tienda';
  if (e.rubro === 'alarmas') return 'Abonados y central';
  if (e.rubro === 'comidaRapida') return 'Locales y franquicias';
  switch (e.familia) {
    case 'software':
      return 'Producto y crecimiento';
    case 'hogar':
      return 'Agenda y cuadrillas';
    case 'gastronomia':
      return 'Salón y cocina';
  }
}

const BAJADA_RUBRO: Partial<Record<Empresa['rubro'], string>> = {
  licencias: 'Qué construyen tus ingenieros, cuánto cobrás por licencia, mantenimiento y horas, y cómo van las instalaciones.',
  app: 'Qué construyen tus ingenieros, cuánto cobrás, cómo prueba la gente la app y cómo te ve la tienda.',
  alarmas: 'Tu cartera de abonados, lo que cobrás por instalar y por mes, tus ciudades y tu central. Lo que importa es cuántos se quedan.',
  comidaRapida: 'Tus combos, tu línea en la hora pico, tus locales y, si funciona, tus franquicias.',
};

const BAJADA: Record<Empresa['familia'], string> = {
  software: 'Qué construyen tus ingenieros, cuánto cobrás y a quién le vendés.',
  hogar: 'Tus técnicos, tus camionetas, tu stock y tus precios. La temporada manda.',
  gastronomia: 'Tu carta, tus locales y tus proveedores. Cada punto de costo cuenta.',
};

export function Operacion() {
  const { empresa: e } = useJuego();
  if (!e) return null;
  return (
    <div>
      <div className="titulo-pantalla">
        <div>
          <h1>{nombreOperacion(e)}</h1>
          <p className="secundario">{BAJADA_RUBRO[e.rubro] ?? BAJADA[e.familia]}</p>
        </div>
      </div>
      {e.operacion.tipo === 'software' && <OperacionSoftware e={e} />}
      {e.operacion.tipo === 'licencias' && <OperacionLicencias e={e} />}
      {e.operacion.tipo === 'app' && <OperacionApp e={e} />}
      {e.operacion.tipo === 'hogar' && <OperacionHogar e={e} />}
      {e.operacion.tipo === 'alarmas' && <OperacionAlarmas e={e} />}
      {e.operacion.tipo === 'gastronomia' && <OperacionGastronomia e={e} />}
      {e.operacion.tipo === 'rapida' && <OperacionRapida e={e} />}
    </div>
  );
}
