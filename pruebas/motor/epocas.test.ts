import { describe, expect, test } from 'vitest';
import { avanzarSemana, nuevaPartida } from '../../src/motor/simulacion';
import { dolarHistorico, faseHistorica, indiceInicialEpoca } from '../../src/motor/mundo/historia';
import type { EstadoPartida } from '../../src/motor/tipos';
import { configEmpresa, invariantes } from '../ayudas';
import { mercadoEpoca, rubroDisponible } from '../../src/motor/mundo/tecnologias';
import { validarEmpresa } from '../../src/motor/simulacion';

function avanzar(p: EstadoPartida, semanas: number, alCerrarAnio?: (p: EstadoPartida) => void): { p: EstadoPartida; titulos: string[] } {
  const titulos: string[] = [];
  for (let s = 0; s < semanas; s++) {
    const r = avanzarSemana(p, []);
    p = r.estado;
    titulos.push(...r.sucesos.map((x) => x.titulo));
    if (p.semana % 52 === 0) {
      expect(invariantes(p)).toEqual([]);
      alCerrarAnio?.(p);
    }
  }
  return { p, titulos };
}

describe('Épocas e historia económica', () => {
  test('empezar hoy no cambia nada', () => {
    const p = nuevaPartida({ semilla: 'ep-1', nombre: 'Ana', pais: 'AR', trasfondo: 'facultad' });
    expect(p.anioInicio).toBe(2026);
    expect(p.mundo.historia).toBeUndefined();
    expect(p.mundo.paises.AR.indicePrecios).toBe(1);
    expect(p.mundo.paises.AR.tipoDeCambio).toBe(1650);
  });

  test('en 1990 los precios y la plata son de esa época', () => {
    const hoy = nuevaPartida({ semilla: 'ep-2', nombre: 'Ana', pais: 'US', trasfondo: 'facultad' });
    const antes = nuevaPartida({ semilla: 'ep-2', nombre: 'Ana', pais: 'US', trasfondo: 'facultad', anio: 1990 });
    expect(antes.anioInicio).toBe(1990);
    expect(antes.mundo.historia).toEqual({ hasta: 2026 });
    const i = indiceInicialEpoca('US', 1990);
    expect(i).toBeGreaterThan(0.3);
    expect(i).toBeLessThan(0.5);
    expect(antes.fundador.caja).toBe(Math.round(hoy.fundador.caja * i));
    // Tasas de 1990: la de la Reserva Federal rondaba el 8%.
    expect(antes.mundo.paises.US.tasaBase).toBeCloseTo(0.081, 3);
    expect(() => nuevaPartida({ semilla: 'x', nombre: 'Ana', pais: 'US', trasfondo: 'facultad', anio: 1975 })).toThrow();
  });

  test('el dólar histórico respeta los cambios de moneda', () => {
    // Mayo de 1983: 90.000 pesos ley; junio de 1983 (pesos argentinos): 10.
    expect(dolarHistorico('AR', 1983 * 12 + 4)).toBeCloseTo(90_000, -2);
    expect(dolarHistorico('AR', 1983 * 12 + 5)).toBeCloseTo(10, 5);
    expect(dolarHistorico('AR', 1995 * 12 + 6)).toBeCloseTo(1, 5);
    expect(faseHistorica('US', 2008, 6).fase).toBe('recesion');
    expect(faseHistorica('AR', 2001, 6).fase).toBe('recesion');
    expect(faseHistorica('US', 2015, 6).fase).toBe('crecimiento');
  });

  test('desde 1990 con historia: hiperinflación, el peso nuevo de 1992 y la convertibilidad', () => {
    const p0 = nuevaPartida({ semilla: 'ep-3', nombre: 'Ana', pais: 'AR', trasfondo: 'heredero', anio: 1990 });
    expect(p0.mundo.paises.AR.nombreMoneda).toBe('australes');
    const { p, titulos } = avanzar(p0, 52 * 3);
    expect(titulos).toContain('Convertibilidad: un peso, un dólar');
    expect(titulos.some((t) => t.includes('nacen los pesos'))).toBe(true);
    const ar = p.mundo.paises.AR;
    expect(ar.nombreMoneda).toBe('pesos');
    expect(ar.escalaMoneda).toBe(10_000);
    expect(ar.tipoDeCambio).toBeCloseTo(1, 5);
    expect(ar.inflacionAnual).toBeLessThan(0.2);
  });

  test('al llegar al presente la economía sigue sola', () => {
    let p = nuevaPartida({ semilla: 'ep-4', nombre: 'Ana', pais: 'US', trasfondo: 'facultad', anio: 2010 });
    p.mundo.historia = { hasta: 2010 };
    const r = avanzar(p, 60);
    p = r.p;
    expect(p.mundo.historia).toBeUndefined();
    expect(r.titulos).toContain('Llegaste al presente');
  });

  test('al azar desde 2000: arranca con la economía de esa época pero sin historia', () => {
    const p = nuevaPartida({ semilla: 'ep-5', nombre: 'Ana', pais: 'AR', trasfondo: 'facultad', anio: 2000, historia: false });
    expect(p.mundo.historia).toBeUndefined();
    expect(p.mundo.paises.AR.tipoDeCambio).toBeCloseTo(1, 5);
    const r = avanzar(p, 30);
    expect(r.titulos).not.toContain('Corralito y caída del gobierno');
  });

  test('tecnologías: en 1990 no hay software en la nube ni apps; el mercado de las licencias era más grande', () => {
    const p = nuevaPartida({ semilla: 'ep-6', nombre: 'Ana', pais: 'US', trasfondo: 'heredero', anio: 1990 });
    expect(rubroDisponible(p, 'saas').ok).toBe(false);
    expect(rubroDisponible(p, 'app').ok).toBe(false);
    expect(rubroDisponible(p, 'restaurante').ok).toBe(true);
    expect(validarEmpresa(p, configEmpresa(p, 'saas'))).toMatch(/Todavía no existe/);
    expect(validarEmpresa(p, configEmpresa(p, 'restaurante'))).toBeNull();
    expect(mercadoEpoca(p, 'licencias')).toBeCloseTo(1.3, 5);
    expect(mercadoEpoca(p, 'restaurante')).toBe(1);
    const hoy = nuevaPartida({ semilla: 'ep-6', nombre: 'Ana', pais: 'US', trasfondo: 'heredero' });
    for (const r of ['saas', 'app', 'licencias', 'delivery'] as const) {
      expect(rubroDisponible(hoy, r).ok).toBe(true);
      expect(mercadoEpoca(hoy, r)).toBe(1);
    }
    // Ninguna empresa en venta ni startup de un rubro que todavía no existe.
    const futuros = new Set(['saas', 'app', 'marcaOnline', 'compraventa', 'delivery', 'cursosOnline', 'solar', 'baterias']);
    for (const x of p.mercadoEmpresas?.privadas ?? []) expect(futuros.has(x.rubro)).toBe(false);
  });

  test('de 1994 a 1997 llega internet al diario y se abren rubros nuevos', () => {
    let p = nuevaPartida({ semilla: 'ep-7', nombre: 'Ana', pais: 'AR', trasfondo: 'heredero', anio: 1990 });
    p.mundo.historia = undefined;
    const r = avanzar(p, 52 * 8);
    p = r.p;
    expect(r.titulos).toContain('Internet llega a las casas');
    expect(r.titulos).toContain('Internet comercial: llega a la Argentina');
    expect(rubroDisponible(p, 'compraventa').ok).toBe(true);
    expect(mercadoEpoca(p, 'compraventa')).toBeGreaterThan(0.03);
  });
});
