import { describe, expect, it } from 'vitest';
import {
  cerrarEjercicio,
  cerrarMes,
  crearLibro,
  descuadre,
  ErrorContable,
  estadoResultados,
  mover,
  registrar,
  totalActivo,
  totalPasivo,
  totalPatrimonio,
} from '../../src/motor/contabilidad/libro';

describe('libro de partida doble', () => {
  it('rechaza asientos que no cierran o con centavos partidos', () => {
    const l = crearLibro();
    expect(() => registrar(l, 0, 'mal', [{ cuenta: 'caja', monto: 100 }, { cuenta: 'capital', monto: -90 }])).toThrow(ErrorContable);
    expect(() => registrar(l, 0, 'mal', [{ cuenta: 'caja', monto: 100.5 }, { cuenta: 'capital', monto: -100.5 }])).toThrow(ErrorContable);
  });

  it('activo = pasivo + patrimonio después de operar', () => {
    const l = crearLibro();
    mover(l, 0, 'Aporte', 'caja', 'capital', 1_000_000);
    mover(l, 0, 'Préstamo', 'caja', 'deudaBancaria', 500_000);
    registrar(l, 1, 'Venta', [
      { cuenta: 'caja', monto: 121_000 },
      { cuenta: 'ventas', monto: -100_000 },
      { cuenta: 'ivaAPagar', monto: -21_000 },
    ]);
    mover(l, 1, 'Sueldos', 'sueldos', 'caja', 60_000);
    expect(descuadre(l)).toBe(0);
    expect(totalActivo(l)).toBe(totalPasivo(l) + totalPatrimonio(l));
    expect(totalActivo(l)).toBe(1_000_000 + 500_000 + 121_000 - 60_000);
  });

  it('estado de resultados y cierre del ejercicio', () => {
    const l = crearLibro();
    mover(l, 0, 'Aporte', 'caja', 'capital', 1_000_000);
    registrar(l, 1, 'Venta', [{ cuenta: 'caja', monto: 300_000 }, { cuenta: 'ventas', monto: -300_000 }]);
    mover(l, 1, 'Mercadería', 'costoVentas', 'caja', 100_000);
    mover(l, 1, 'Alquiler', 'alquileres', 'caja', 50_000);
    mover(l, 1, 'Intereses', 'intereses', 'caja', 10_000);
    const er = estadoResultados(l.mes.movimientos);
    expect(er.ventas).toBe(300_000);
    expect(er.margenBruto).toBe(200_000);
    expect(er.ebitda).toBe(150_000);
    expect(er.resultadoNeto).toBe(140_000);
    const cierre = cerrarMes(l, 3, 2026, 0, {});
    expect(cierre.cajaFinal - cierre.cajaInicial).toBe(1_140_000);
    cerrarEjercicio(l, 51);
    expect(l.saldos.ventas).toBe(0);
    expect(l.saldos.resultadosAcumulados).toBe(-140_000);
    expect(descuadre(l)).toBe(0);
  });
});
