import { describe, expect, it } from 'vitest';
import { cierreMesFundador, costoDeVidaHoy } from '../../src/motor/fundador';
import { nuevaPartida } from '../../src/motor/simulacion';

describe('fundador', () => {
  it('una deuda personal impagable termina en quiebra personal (se cancela y por cinco años no hay garantía)', () => {
    const p = nuevaPartida({ semilla: 'quiebra', nombre: 'Sam', pais: 'AR', trasfondo: 'facultad' });
    const costo = costoDeVidaHoy(p);
    // Una garantía de un préstamo de una empresa quebrada: cientos de veces el costo de vida.
    p.fundador.deuda = costo * 400;
    p.fundador.caja = costo * 2;
    const sucesos = cierreMesFundador(p, () => 0);
    expect(p.fundador.deuda).toBe(0);
    expect(p.fundador.caja).toBeLessThanOrEqual(0);
    expect(p.fundador.quiebraPersonal).toBe(p.semana);
    expect(sucesos.some((s) => s.titulo === 'Pediste tu quiebra personal')).toBe(true);
  });

  it('una deuda que se puede ir pagando no lleva a la quiebra', () => {
    const p = nuevaPartida({ semilla: 'quiebra', nombre: 'Sam', pais: 'AR', trasfondo: 'facultad' });
    p.fundador.deuda = costoDeVidaHoy(p) * 6;
    cierreMesFundador(p, () => 0);
    expect(p.fundador.deuda).toBeGreaterThan(0);
    expect(p.fundador.quiebraPersonal).toBeUndefined();
  });
});
