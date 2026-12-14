// Si la deuda personal es enorme pero tus inversiones alcanzan, se rematan (no hay quiebra personal).

import { describe, expect, it } from 'vitest';
import { cierreMesFundador } from '../../src/motor/fundador';
import { aplicarEnEstado, controlFundador, patrimonioNeto } from '../../src/motor/simulacion';
import { partidaCon } from '../ayudas';

describe('remate antes de la quiebra personal', () => {
  it('con inversiones que alcanzan, se venden y se paga la deuda', () => {
    const p = partidaCon('saas', 'remate-1', 'US');
    p.fundador.caja += 5e10;
    p.fundador.mes.cajaInicial += 5e10;
    expect(aplicarEnEstado(p, { tipo: 'patrimonio', accion: { tipo: 'plazoFijo', monto: 4.9e10, semanas: 52, renovar: true } }).ok).toBe(true);
    p.fundador.deuda += 2e9;
    const antes = patrimonioNeto(p);
    const s = cierreMesFundador(p, () => patrimonioNeto(p));
    expect(s.some((x) => x.titulo.startsWith('Remataron'))).toBe(true);
    expect(s.some((x) => x.titulo.includes('quiebra personal'))).toBe(false);
    expect(p.fundador.deuda).toBe(0);
    expect(p.fundador.quiebraPersonal).toBeUndefined();
    expect(patrimonioNeto(p)).toBeGreaterThan(antes * 0.8);
    expect(controlFundador(p)).toBe(0);
  });

  it('si no alcanza, quiebra personal como antes', () => {
    const p = partidaCon('saas', 'remate-2', 'US');
    p.fundador.deuda += 3e9;
    const s = cierreMesFundador(p, () => patrimonioNeto(p));
    expect(s.some((x) => x.titulo.includes('quiebra personal'))).toBe(true);
  });
});
