// Software que vende a empresas grandes: el mercado tiene techo, las cuentas dejan de ampliarse con
// los años, y en las rondas tardías los fondos miran la eficiencia y valúan por los números.

import { describe, expect, it } from 'vitest';
import { datosPais } from '../../src/motor/contexto';
import { area } from '../../src/motor/empresa/equipo';
import { familiaDe } from '../../src/motor/familias';
import { evaluarEtapa, metricasInversor } from '../../src/motor/financiamiento/rondas';
import { semanaEnEstado } from '../../src/motor/simulacion';
import type { Empresa, EstadoPartida, EstadoSoftware } from '../../src/motor/tipos';
import { RUBRO_SAAS as SAAS } from '../../src/datos/rubros/saas';
import { jugada } from './ayudas-rondas';

function sw(e: Empresa): EstadoSoftware {
  if (e.operacion.tipo !== 'software') throw new Error('No es software');
  return e.operacion;
}

/** Una empresa de software jugada hasta tener el producto lanzado, vendiéndole también a grandes. */
function conGrandes(semilla: string, vendedores: number): { p: EstadoPartida; e: Empresa } {
  const { p, e } = jugada('saas', 'US', semilla, 80);
  const o = sw(e);
  expect(o.funciones.some((f) => f.id === 'mvp' && f.estado === 'lanzada')).toBe(true);
  o.vendeA = { pymes: true, grandes: true };
  area(e, 'ventas').personas = [{ cantidad: vendedores, semanasExperiencia: 300 }];
  area(e, 'ventas').objetivo = vendedores;
  e.marketing.conocimiento = 0.8;
  return { p, e };
}

/** Oportunidades nuevas que aparecen en unas semanas. */
function nuevasOportunidades(p: EstadoPartida, e: Empresa, semanas: number): number {
  const vistas = new Set(sw(e).oportunidades.map((x) => x.id));
  let nuevas = 0;
  for (let i = 0; i < semanas; i++) {
    semanaEnEstado(p);
    for (const x of sw(e).oportunidades) {
      if (!vistas.has(x.id)) {
        vistas.add(x.id);
        nuevas++;
      }
    }
  }
  return nuevas;
}

describe('software para empresas grandes', () => {
  it('el mercado de empresas grandes tiene techo: más vendedores rinden cada vez menos', () => {
    const dp = datosPais('US');
    const potencial = dp.empresasGrandes * dp.adopcionNube * SAAS.fraccionNicho;
    const techoSemanal = (potencial * SAAS.enMercadoAnualGrandes * SAAS.alcanceMaximoGrandes) / 52;
    const pocos = conGrandes('grandes-1', 20);
    const muchos = conGrandes('grandes-1', 2000);
    const conPocos = nuevasOportunidades(pocos.p, pocos.e, 8);
    const conMuchos = nuevasOportunidades(muchos.p, muchos.e, 8);
    expect(conPocos).toBeGreaterThan(0);
    // Cien veces más vendedores no dan cien veces más oportunidades...
    expect(conMuchos).toBeLessThan(conPocos * 30);
    // ...y nunca más que el techo del mercado (con margen por el azar).
    expect(conMuchos).toBeLessThanOrEqual(techoSemanal * 8 * 1.3);
  });

  it('una cuenta grande deja de sumar usuarios después de unos años', () => {
    const { p, e } = conGrandes('grandes-2', 5);
    const o = sw(e);
    const base = { nombre: 'Cliente', usuarios: 100, mrr: 250_000, salud: 80, anual: false, aMedida: false };
    o.cuentas.push({ ...base, id: 'nueva', semanaAlta: p.semana });
    o.cuentas.push({ ...base, id: 'vieja', semanaAlta: p.semana - 52 * (SAAS.aniosExpansionGrande + 1) });
    for (let i = 0; i < 4; i++) semanaEnEstado(p);
    const nueva = o.cuentas.find((c) => c.id === 'nueva');
    const vieja = o.cuentas.find((c) => c.id === 'vieja');
    // (el precio se ajusta por inflación en las dos; los usuarios crecen solo en la nueva)
    if (nueva) expect(nueva.usuarios).toBeGreaterThan(100);
    if (vieja) expect(vieja.usuarios).toBe(100);
  });

  it('sin nadie en soporte y con clientes, el área figura desbordada (no "sin carga")', () => {
    const { p, e } = jugada('saas', 'US', 'grandes-3', 80);
    area(e, 'soporte').personas = [];
    area(e, 'soporte').objetivo = 0;
    expect(familiaDe(e).indicadores(p, e).clientes).toBeGreaterThan(20);
    expect(familiaDe(e).sobrecarga(p, e).soporte).toBeGreaterThanOrEqual(10);
  });

  it('en una Serie C pesa la eficiencia: quemar mucho por cada dólar nuevo baja el puntaje', () => {
    const { p, e } = jugada('saas', 'US', 'grandes-4', 80);
    const m = metricasInversor(p, e);
    const eficiente = evaluarEtapa(p, e, 'serieC', { ...m, multiploQuema: 0.8 });
    const derrochona = evaluarEtapa(p, e, 'serieC', { ...m, multiploQuema: 6 });
    const comp = (ev: typeof eficiente) => ev.componentes.find((c) => c.id === 'eficiencia')!;
    expect(comp(eficiente).valor).toBeGreaterThan(0.8);
    expect(comp(derrochona).valor).toBeLessThan(0.2);
    expect(derrochona.puntaje).toBeLessThan(eficiente.puntaje);
    // En la Serie A todavía se tolera quemar más.
    expect(comp(evaluarEtapa(p, e, 'serieA', { ...m, multiploQuema: 2.5 })).valor).toBeGreaterThan(comp(evaluarEtapa(p, e, 'serieD', { ...m, multiploQuema: 2.5 })).valor);
  });

  it('el múltiplo de quema sale de la caja que se fue y del ARR que se sumó', () => {
    const { p, e } = jugada('saas', 'US', 'grandes-5', 80);
    const m = metricasInversor(p, e);
    expect(Number.isFinite(m.multiploQuema)).toBe(true);
    expect(m.multiploQuema).toBeGreaterThanOrEqual(0);
    expect(m.multiploQuema).toBeLessThanOrEqual(9);
  });

  it('en las rondas tardías la valuación sale sobre todo de los números', () => {
    const { p, e } = jugada('saas', 'US', 'grandes-6', 80);
    const ev = evaluarEtapa(p, e, 'serieD');
    expect(ev.pasos.some((x) => x.includes('pesan sobre todo tus números'))).toBe(true);
    const seed = evaluarEtapa(p, e, 'seed');
    expect(seed.pasos.some((x) => x.includes('pesan sobre todo tus números'))).toBe(false);
  });
});
