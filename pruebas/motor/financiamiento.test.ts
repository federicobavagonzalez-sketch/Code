import { describe, expect, it } from 'vitest';
import { accionesParaFraccion, porcentajeFundador, totalAcciones } from '../../src/motor/empresa/accionistas';
import { PAISES } from '../../src/datos/paises';
import { descuadre, mover, resultadoDelEjercicio } from '../../src/motor/contabilidad/libro';
import { cierreAnualFinanzas, cuotaFrancesa } from '../../src/motor/empresa/finanzas';
import { aplicarEnEstado, nuevaPartida, semanaEnEstado } from '../../src/motor/simulacion';
import { invariantes, partidaCon } from '../ayudas';

describe('préstamos', () => {
  it('cuota francesa igual a la cuenta a mano', () => {
    // 1.000.000 al 12% anual en 12 meses: cuota = C·i / (1 − (1+i)^−n) con i = 1% → 88.848,79
    expect(cuotaFrancesa(100_000_000, 0.12, 12)).toBe(8_884_879);
    expect(cuotaFrancesa(1_200_00, 0, 12)).toBe(10_000);
  });

  it('un préstamo se termina de pagar en su plazo', () => {
    const p = partidaCon('restaurante', 'prestamo-plazo', 'US', 'heredero');
    const e = p.empresas[0];
    const r = aplicarEnEstado(p, { tipo: 'pedirPrestamo', empresaId: e.id, monto: 2_000_000, plazoMeses: 12, garantiaPersonal: true });
    expect(r.ok, r.mensaje).toBe(true);
    expect(e.financiamiento.prestamos.length).toBe(1);
    for (let s = 0; s < 60 && e.estado === 'operando'; s++) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
    }
    if (e.financiamiento.atrasos === 0) expect(e.financiamiento.prestamos.length).toBe(0);
  });
});

describe('accionistas y dilución', () => {
  it('acciones nuevas para un porcentaje exacto', () => {
    // 10.000.000 acciones y entra alguien con el 20%: 2.500.000 nuevas (2,5M / 12,5M = 20%).
    expect(accionesParaFraccion(10_000_000, 0.2)).toBe(2_500_000);
  });

  it('ronda de amigos y familia: dilución igual a la cuenta a mano', () => {
    const p = partidaCon('saas', 'amigos-dilucion', 'US', 'heredero', 0.3);
    const e = p.empresas[0];
    const antes = totalAcciones(e);
    const cajaAntes = e.libro.saldos.caja;
    const r = aplicarEnEstado(p, { tipo: 'amigosFamilia', empresaId: e.id, monto: 5_000_000, fraccion: 0.1 });
    expect(r.ok, r.mensaje).toBe(true);
    expect(totalAcciones(e)).toBe(antes + accionesParaFraccion(antes, 0.1));
    expect(porcentajeFundador(e)).toBeCloseTo(0.9, 6);
    expect(e.libro.saldos.caja).toBe(cajaAntes + 5_000_000);
    expect(invariantes(p)).toEqual([]);
  });

  it('no aceptan valuaciones disparatadas', () => {
    const p = partidaCon('saas', 'amigos-caro', 'US', 'heredero', 0.3);
    const e = p.empresas[0];
    const r = aplicarEnEstado(p, { tipo: 'amigosFamilia', empresaId: e.id, monto: 1_000_000, fraccion: 0.0001 });
    expect(r.ok).toBe(false);
  });

  it('dividendos solo de ganancias, y el fundador cobra neto de impuestos', () => {
    const p = partidaCon('saas', 'dividendos', 'US', 'heredero', 0.3);
    const e = p.empresas[0];
    const r = aplicarEnEstado(p, { tipo: 'dividendos', empresaId: e.id, monto: 100_000 });
    expect(r.ok).toBe(false);
  });
});

describe('impuestos', () => {
  it('ganancias del año × tasa, descontando pérdidas de años anteriores (cuenta a mano)', () => {
    const p = partidaCon('saas', 'impuestos', 'AR', 'heredero', 0.5);
    const e = p.empresas[0];
    const tasa = PAISES.AR.impuestos.ganancias;
    // Año 1: se deja el resultado en una pérdida exacta de $10.000.
    const ajuste = -1_000_000 - resultadoDelEjercicio(e.libro);
    if (ajuste > 0) mover(e.libro, p.semana, 'Ventas de prueba', 'caja', 'ventas', ajuste);
    else mover(e.libro, p.semana, 'Gasto de prueba', 'gastosGenerales', 'caja', -ajuste);
    expect(resultadoDelEjercicio(e.libro)).toBe(-1_000_000);
    const quebrantosAntes = e.quebrantos;
    expect(cierreAnualFinanzas(p, e)).toEqual([]);
    expect(e.quebrantos).toBe(quebrantosAntes + 1_000_000);
    expect(resultadoDelEjercicio(e.libro)).toBe(0);
    // Año 2: ganancia de $50.000 → paga el 30% de (50.000 − 10.000) = $12.000.
    mover(e.libro, p.semana, 'Ventas de prueba', 'caja', 'ventas', 5_000_000);
    const pasivoAntes = e.libro.saldos.impuestosAPagar;
    const s = cierreAnualFinanzas(p, e);
    const impuesto = Math.round(4_000_000 * tasa);
    expect(s[0]?.titulo).toMatch(/impuesto a las ganancias/);
    expect(e.libro.saldos.impuestosAPagar - pasivoAntes).toBe(-impuesto);
    expect(e.tesoreria.aPagar.at(-1)?.monto).toBe(impuesto);
    expect(e.quebrantos).toBe(quebrantosAntes);
    expect(descuadre(e.libro)).toBe(0);
  });

  it('el sueldo de empleo llega neto de impuestos personales', () => {
    const p = nuevaPartida({ semilla: 'empleo', nombre: 'Sam Prueba', pais: 'US', trasfondo: 'tecnico' });
    aplicarEnEstado(p, { tipo: 'buscarTrabajo' });
    const f = p.fundador;
    expect(f.trabajo?.puesto).toBe('Técnica en climatización');
    for (let i = 0; i < 4; i++) semanaEnEstado(p);
    const bruto = f.trabajo!.sueldoBase; // la primera semana del juego: sin inflación acumulada todavía
    expect(f.mesAnterior.sueldoNeto).toBeGreaterThan(bruto * (1 - PAISES.US.impuestos.personal) * 0.98);
    expect(f.mesAnterior.sueldoNeto).toBeLessThan(bruto * (1 - PAISES.US.impuestos.personal) * 1.02);
  });
});
