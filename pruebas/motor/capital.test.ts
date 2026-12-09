// Tabla de accionistas y waterfall: cada caso está hecho primero a mano (en el comentario) y el
// motor tiene que dar lo mismo.

import { describe, expect, it } from 'vitest';
import { descuadre } from '../../src/motor/contabilidad/libro';
import { totalAcciones } from '../../src/motor/empresa/accionistas';
import { aplicarRonda, calcularRonda, ORDINARIAS, type ParamsRonda } from '../../src/motor/financiamiento/capital';
import { waterfall } from '../../src/motor/financiamiento/waterfall';
import type { Empresa, Serie } from '../../src/motor/tipos';
import { partidaCon } from '../ayudas';

const USD = (x: number) => Math.round(x * 100);

function empresaLimpia(semilla = 'capital'): { p: ReturnType<typeof partidaCon>; e: Empresa } {
  const p = partidaCon('saas', semilla, 'US', 'heredero', 0.5);
  const e = p.empresas[0];
  // Solo el fundador, con 10.000.000 acciones.
  e.financiamiento.accionistas = [{ id: 'f', nombre: 'Fundador', tipo: 'fundador', acciones: 10_000_000, aportado: 0, clase: ORDINARIAS }];
  return { p, e };
}

function ronda(preUSD: number, montoUSD: number, extra: Partial<ParamsRonda> = {}): ParamsRonda {
  return {
    etapa: 'serieA',
    nombreSerie: 'Serie A',
    preMoney: USD(preUSD),
    aportes: [{ nombre: 'Fondo', inversorId: 'x', monto: USD(montoUSD) }],
    pool: 0,
    preferencia: 1,
    participativa: false,
    antidilucion: 'promedio',
    vetos: true,
    senior: false,
    secundaria: 0,
    convertir: true,
    ...extra,
  };
}

function serie(id: string, montoUSD: number, extra: Partial<Serie> = {}): Serie {
  return { id, nombre: id, etapa: 'serieA', semana: 0, precioOriginal: 0, monto: USD(montoUSD), preferencia: 1, participativa: false, topeParticipacion: null, antidilucion: 'ninguna', senioridad: 1, vetos: true, ...extra };
}

describe('ronda con precio', () => {
  it('sin pool: US$ 2M a US$ 8M pre-money → el fondo queda con 20%', () => {
    // Precio = 8.000.000 ÷ 10.000.000 = US$ 0,80. Acciones nuevas = 2.000.000 ÷ 0,80 = 2.500.000.
    const { e } = empresaLimpia();
    const c = calcularRonda(e, ronda(8_000_000, 2_000_000));
    expect(c.precio).toBeCloseTo(80, 6);
    expect(c.nuevas[0].acciones).toBe(2_500_000);
    expect(c.totalDespues).toBe(12_500_000);
    expect(c.fundadorDespues).toBeCloseTo(0.8, 6);
  });

  it('pool del 10% creado antes de la plata: el fundador queda con 70%, el fondo con 20%', () => {
    // X = q·F·(1+k) / (1 − q·(1+k)) con q = 0,1 y k = 2/8 → 1.250.000 / 0,875 = 1.428.571.
    // Precio = 8.000.000 ÷ 11.428.571 = US$ 0,70. Nuevas = 2.000.000 ÷ 0,70 = 2.857.143.
    const { e } = empresaLimpia();
    const c = calcularRonda(e, ronda(8_000_000, 2_000_000, { pool: 0.1 }));
    expect(c.poolNuevas).toBe(1_428_571);
    expect(c.nuevas[0].acciones).toBe(2_857_143);
    expect(c.fundadorDespues).toBeCloseTo(0.7, 4);
    expect(c.nuevas[0].acciones / c.totalDespues).toBeCloseTo(0.2, 4);
  });

  it('SAFE post-money de US$ 1M con tope de US$ 10M convierte al tope: queda con 8% después de una ronda del 20%', () => {
    // El SAFE es dueño del 10% antes de la ronda: S = 0,1 × 10.000.000 / 0,9 = 1.111.111 acciones.
    // Ronda: US$ 5M a US$ 20M pre → 20%. SAFE: 10% × 0,8 = 8%. Fundador: 90% × 0,8 = 72%.
    const { e } = empresaLimpia();
    e.financiamiento.convertibles = [{ id: 's1', tipo: 'safe', inversorId: 'a', nombre: 'Ángel', monto: USD(1_000_000), interesAcumulado: 0, tasaAnual: 0, tope: USD(10_000_000), descuento: 0.2, semana: 0, vence: null }];
    const c = calcularRonda(e, ronda(20_000_000, 5_000_000));
    expect(c.conversiones[0].por).toBe('tope');
    expect(c.conversiones[0].acciones).toBe(1_111_111);
    expect(c.conversiones[0].acciones / c.totalDespues).toBeCloseTo(0.08, 4);
    expect(c.fundadorDespues).toBeCloseTo(0.72, 4);
  });

  it('SAFE con tope alto: convierte con su descuento del 20%', () => {
    // Precio P con S = 1.000.000 ÷ (0,8·P): P·10.000.000 + 1.000.000/0,8 = 20.000.000 → P = US$ 1,875.
    // SAFE: 1.000.000 ÷ 1,50 = 666.667 acciones. Fondo: 5.000.000 ÷ 1,875 = 2.666.667.
    const { e } = empresaLimpia();
    e.financiamiento.convertibles = [{ id: 's1', tipo: 'safe', inversorId: 'a', nombre: 'Ángel', monto: USD(1_000_000), interesAcumulado: 0, tasaAnual: 0, tope: USD(50_000_000), descuento: 0.2, semana: 0, vence: null }];
    const c = calcularRonda(e, ronda(20_000_000, 5_000_000));
    expect(c.conversiones[0].por).toBe('descuento');
    expect(c.precio).toBeCloseTo(187.5, 3);
    expect(c.conversiones[0].acciones).toBe(666_667);
    expect(c.nuevas[0].acciones).toBe(2_666_667);
  });

  it('ronda a menor valuación con antidilución total (ratchet): la Serie A conserva su plata, el fundador paga', () => {
    // Serie A: 2.500.000 acciones por US$ 2M (US$ 0,80). Ronda nueva: US$ 1M a US$ 5M pre.
    // Con ratchet: P·(12.500.000 + 2.500.000·0,80/P − 2.500.000) = 5.000.000 → P = US$ 0,30.
    // Extra = 2.500.000 × (0,80/0,30 − 1) = 4.166.667. Fundador: 10M / 20M = 50%.
    const { e } = empresaLimpia();
    e.financiamiento.series = [serie('A', 2_000_000, { antidilucion: 'total', precioOriginal: 80 })];
    e.financiamiento.accionistas.push({ id: 'a', nombre: 'Fondo A', tipo: 'inversor', acciones: 2_500_000, aportado: USD(2_000_000), clase: 'A' });
    const c = calcularRonda(e, ronda(5_000_000, 1_000_000, { nombreSerie: 'Serie B' }));
    expect(c.precio).toBeCloseTo(30, 3);
    expect(c.antidilucion[0].extra).toBe(4_166_667);
    expect(c.fundadorDespues).toBeCloseTo(0.5, 4);
    expect(c.bajaValuacion).toBe(false); // sin marca previa
  });

  it('antidilución por promedio ponderado: protege menos que el ratchet', () => {
    const { e } = empresaLimpia();
    e.financiamiento.series = [serie('A', 2_000_000, { antidilucion: 'promedio', precioOriginal: 80 })];
    e.financiamiento.accionistas.push({ id: 'a', nombre: 'Fondo A', tipo: 'inversor', acciones: 2_500_000, aportado: USD(2_000_000), clase: 'A' });
    const c = calcularRonda(e, ronda(5_000_000, 1_000_000, { nombreSerie: 'Serie B' }));
    const extra = c.antidilucion[0].extra;
    expect(extra).toBeGreaterThan(0);
    expect(extra).toBeLessThan(4_166_667);
    // Comprobación: CP2 = CP1 × (A + B) / (A + C), con A = 12,5M, B = 1M/0,80, C = 1M/P.
    const cp2 = (80 * (12_500_000 + 1_250_000)) / (12_500_000 + USD(1_000_000) / c.precio);
    expect(c.antidilucion[0].precioDespues).toBeCloseTo(cp2, 3);
  });

  it('aplicar la ronda: el balance cierra y la caja sube lo que entró', () => {
    const { p, e } = empresaLimpia('capital-aplicar');
    const caja = e.libro.saldos.caja;
    const prm = ronda(8_000_000, 2_000_000, { pool: 0.1 });
    const c = calcularRonda(e, prm);
    aplicarRonda(p, e, prm, c);
    expect(e.libro.saldos.caja - caja).toBe(USD(2_000_000));
    expect(descuadre(e.libro)).toBe(0);
    expect(totalAcciones(e)).toBe(c.totalDespues);
    expect(e.financiamiento.marca?.postMoney).toBe(USD(10_000_000));
  });
});

describe('waterfall', () => {
  function conSerieA(extra: Partial<Serie> = {}): Empresa {
    const { e } = empresaLimpia('waterfall');
    e.equipo.ejecutivos = [];
    e.financiamiento.series = [serie('A', 2_000_000, extra)];
    e.financiamiento.accionistas.push({ id: 'a', nombre: 'Fondo A', tipo: 'inversor', acciones: 2_500_000, aportado: USD(2_000_000), clase: 'A' });
    return e;
  }
  const de = (r: ReturnType<typeof waterfall>, nombre: string) => r.filas.filter((f) => f.nombre === nombre).reduce((s, f) => s + f.monto, 0);

  it('preferencia 1x no participativa: cobra primero si se vende barato, convierte si se vende caro', () => {
    // Serie A: US$ 2M por el 20%. Venta a US$ 1M: todo para la Serie A.
    // Venta a US$ 5M: preferencia (2M) > 20% de 5M (1M) → fondo 2M, fundador 3M.
    // Venta a US$ 20M: 20% de 20M (4M) > 2M → convierte: fondo 4M, fundador 16M.
    const e = conSerieA();
    let r = waterfall(e, USD(1_000_000), 0);
    expect(de(r, 'Fondo A')).toBe(USD(1_000_000));
    expect(r.fundador).toBe(0);
    r = waterfall(e, USD(5_000_000), 0);
    expect(de(r, 'Fondo A')).toBe(USD(2_000_000));
    expect(r.fundador).toBe(USD(3_000_000));
    r = waterfall(e, USD(20_000_000), 0);
    expect(de(r, 'Fondo A')).toBe(USD(4_000_000));
    expect(r.fundador).toBe(USD(16_000_000));
  });

  it('preferencia participativa: cobra la preferencia y además su parte del resto', () => {
    // Venta a US$ 5M: fondo 2M + 20% de 3M = 2,6M; fundador 2,4M.
    const e = conSerieA({ participativa: true, topeParticipacion: null });
    const r = waterfall(e, USD(5_000_000), 0);
    expect(de(r, 'Fondo A')).toBe(USD(2_600_000));
    expect(r.fundador).toBe(USD(2_400_000));
  });

  it('preferencia 2x: cobra el doble antes que nadie', () => {
    // Venta a US$ 5M con 2x: preferencia 4M > 20% de 5M → fondo 4M, fundador 1M.
    const e = conSerieA({ preferencia: 2 });
    const r = waterfall(e, USD(5_000_000), 0);
    expect(de(r, 'Fondo A')).toBe(USD(4_000_000));
    expect(r.fundador).toBe(USD(1_000_000));
  });

  it('dos series a la par: si no alcanza, cobran en proporción a sus preferencias', () => {
    // Seed US$ 1M y Serie A US$ 2M, a la par. Venta a US$ 1,5M: Seed 0,5M, A 1M, fundador 0.
    const e = conSerieA();
    e.financiamiento.series.push(serie('Seed', 1_000_000));
    e.financiamiento.accionistas.push({ id: 's', nombre: 'Fondo Seed', tipo: 'inversor', acciones: 1_000_000, aportado: USD(1_000_000), clase: 'Seed' });
    const r = waterfall(e, USD(1_500_000), 0);
    expect(de(r, 'Fondo Seed')).toBe(USD(500_000));
    expect(de(r, 'Fondo A')).toBe(USD(1_000_000));
    expect(r.fundador).toBe(0);
  });

  it('SAFE pendiente en una venta: cobra lo que puso o convierte a su tope', () => {
    // SAFE US$ 1M con tope US$ 10M (10%). Venta a US$ 5M: cobra 1M (más que 10% de 5M); fundador 4M.
    // Venta a US$ 50M: convierte: 10% = 5M; fundador 45M.
    const { e } = empresaLimpia('waterfall-safe');
    e.equipo.ejecutivos = [];
    e.financiamiento.convertibles = [{ id: 's1', tipo: 'safe', inversorId: 'a', nombre: 'Ángel', monto: USD(1_000_000), interesAcumulado: 0, tasaAnual: 0, tope: USD(10_000_000), descuento: 0, semana: 0, vence: null }];
    let r = waterfall(e, USD(5_000_000), 0);
    expect(de(r, 'Ángel')).toBe(USD(1_000_000));
    expect(r.fundador).toBe(USD(4_000_000));
    r = waterfall(e, USD(50_000_000), 0);
    expect(de(r, 'Ángel')).toBe(USD(5_000_000));
    expect(r.fundador).toBe(USD(45_000_000));
  });

  it('nunca se crea ni se pierde un centavo (precios al azar)', () => {
    const e = conSerieA({ participativa: true, topeParticipacion: 3 });
    e.financiamiento.series.push(serie('Seed', 700_000, { senioridad: 2 }));
    e.financiamiento.accionistas.push({ id: 's', nombre: 'Fondo Seed', tipo: 'inversor', acciones: 1_300_000, aportado: USD(700_000), clase: 'Seed' });
    e.financiamiento.accionistas.push({ id: 'm', nombre: 'Amigos', tipo: 'amigosFamilia', acciones: 333_333, aportado: USD(50_000), clase: ORDINARIAS });
    let x = 12345;
    for (let i = 0; i < 300; i++) {
      x = (x * 1103515245 + 12345) % 2147483648;
      const precio = x % 3_000_000_000;
      const r = waterfall(e, precio, 0);
      expect(r.filas.reduce((s, f) => s + f.monto, 0)).toBe(precio);
      for (const f of r.filas) expect(f.monto).toBeGreaterThanOrEqual(0);
    }
  });
});
