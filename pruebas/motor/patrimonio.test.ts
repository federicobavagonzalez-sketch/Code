// Tu patrimonio personal: plazos fijos, bonos, oro, inmuebles, el préstamo con tus acciones y el balance.

import { describe, expect, it } from 'vitest';
import { BONOS, INMUEBLES } from '../../src/datos/inversiones';
import { comprarAcciones } from '../../src/motor/bolsa/cartera';
import { cambiarMoneda } from '../../src/motor/mundo/moneda';
import { balancePersonal, garantia, precioOro, valorInversion } from '../../src/motor/patrimonio/inversiones';
import { aplicarAccion, avanzarSemana, controlFundador, nuevaPartida, type AccionPatrimonio } from '../../src/motor/simulacion';
import { deserializar, migrar, serializar } from '../../src/guardado/formato';
import type { EstadoPartida } from '../../src/motor/tipos';
import { invariantes } from '../ayudas';

function partida(pais: 'AR' | 'US' = 'AR', semilla = 'patrimonio'): EstadoPartida {
  return nuevaPartida({ semilla, nombre: 'Sam Prueba', pais, trasfondo: 'heredero' });
}

function hacer(p: EstadoPartida, accion: AccionPatrimonio): EstadoPartida {
  const r = aplicarAccion(p, { tipo: 'patrimonio', accion });
  expect(r.resultado.ok, r.resultado.mensaje).toBe(true);
  return r.estado;
}

function avanzar(p: EstadoPartida, semanas: number): EstadoPartida {
  for (let i = 0; i < semanas; i++) {
    p = avanzarSemana(p).estado;
    expect(invariantes(p)).toEqual([]);
  }
  return p;
}

describe('patrimonio', () => {
  it('un plazo fijo no se puede sacar antes y al vencer devuelve capital más intereses', () => {
    let p = partida('AR');
    const caja0 = p.fundador.caja;
    const monto = Math.floor(caja0 / 2);
    p = hacer(p, { tipo: 'plazoFijo', monto, semanas: 13, renovar: false });
    expect(p.fundador.caja).toBe(caja0 - monto);
    const id = p.fundador.inversiones![0].id;
    expect(aplicarAccion(p, { tipo: 'patrimonio', accion: { tipo: 'vender', id } }).resultado.ok).toBe(false);
    p = avanzar(p, 14);
    expect(p.fundador.inversiones!.length).toBe(0);
    expect(p.fundador.historial.length).toBeGreaterThan(0);
    expect(controlFundador(p)).toBe(0);
    // Volvió el capital y algo de interés (la plata en la cuenta también rinde, pero menos).
    expect(p.fundador.caja).toBeGreaterThan(monto);
  });

  it('bonos, oro e inmuebles: comprar, cobrar rentas, valuar y vender sin crear plata', () => {
    let p = partida('US', 'pat-us');
    p.fundador.caja = 2_000_000_00;
    p.fundador.mes.cajaInicial = p.fundador.caja;
    p = hacer(p, { tipo: 'bono', bonoId: 'us-tesoro', monto: 100_000_00 });
    p = hacer(p, { tipo: 'bono', bonoId: 'ar-dolares', monto: 50_000_00 });
    p = hacer(p, { tipo: 'oro', monto: 80_000_00 });
    p = hacer(p, { tipo: 'inmueble', inmuebleId: 'us-casa' });
    expect(p.fundador.inversiones!.length).toBe(4);
    const b = balancePersonal(p);
    expect(b.activos.some((l) => l.id === 'inmueble' && !l.liquido)).toBe(true);
    expect(b.neto).toBeGreaterThan(0);
    p = avanzar(p, 30);
    expect((p.fundador.mesAnterior.rentas ?? 0) !== 0).toBe(true);
    expect(p.bolsa.oro!.historial.length).toBeGreaterThan(0);
    const oro = p.fundador.inversiones!.find((x) => x.tipo === 'oro')!;
    p = hacer(p, { tipo: 'vender', id: oro.id, parte: 0.5 });
    const casa = p.fundador.inversiones!.find((x) => x.tipo === 'inmueble')!;
    p = hacer(p, { tipo: 'vender', id: casa.id });
    p = avanzar(p, 30);
    expect(p.fundador.inversiones!.some((x) => x.tipo === 'inmueble')).toBe(false);
    expect(controlFundador(p)).toBe(0);
  });

  it('el precio de un bono cae si suben las tasas', () => {
    let p = partida('US', 'tasas');
    p = hacer(p, { tipo: 'bono', bonoId: 'us-tesoro', monto: 10_000_00 });
    const x = p.fundador.inversiones![0];
    const antes = valorInversion(p, x);
    p.mundo.paises.US.tasaBase += 0.02;
    p = avanzar(p, 5);
    const despues = valorInversion(p, p.fundador.inversiones![0]);
    expect(despues).toBeLessThan(antes * 0.9);
  });

  it('el préstamo con tus acciones tiene tope, y si caen el banco vende (llamado de margen)', () => {
    let p = partida('US', 'margen');
    p.fundador.caja = 1_000_000_00;
    p.fundador.mes.cajaInicial = p.fundador.caja;
    const e = p.bolsa.empresas.find((x) => x.pais === 'US' && x.estado === 'cotiza' && x.precio > 10)!;
    const n = Math.floor(Math.min(500_000_00 / (e.precio * 1.02), e.acciones * 0.1));
    expect(comprarAcciones(p, e.id, n).ok).toBe(true);
    const g = garantia(p);
    expect(g.capacidad).toBeGreaterThan(0);
    expect(aplicarAccion(p, { tipo: 'patrimonio', accion: { tipo: 'tomarPrestamo', monto: g.capacidad * 2 } }).resultado.ok).toBe(false);
    p = hacer(p, { tipo: 'tomarPrestamo', monto: g.capacidad });
    // Gastás la plata y la acción se desploma.
    p.fundador.caja = 0;
    p.fundador.mes.cajaInicial = 0;
    p.fundador.mes = { ...p.fundador.mes, sueldoNeto: 0, dividendosNetos: 0, costoDeVida: 0, intereses: 0, otros: 0, inversiones: 0, rentas: 0, prestamos: 0 };
    p.bolsa.empresas.find((x) => x.id === e.id)!.precio *= 0.4;
    const r = avanzarSemana(p);
    expect(r.sucesos.some((s) => s.titulo.startsWith('Llamado de margen'))).toBe(true);
    expect(r.estado.fundador.cartera.find((x) => x.empresaId === e.id)?.acciones ?? 0).toBeLessThan(n);
    expect(invariantes(r.estado)).toEqual([]);
  });

  it('el cambio de moneda escala plazos fijos, costos y bonos en pesos', () => {
    let p = partida('AR', 'moneda');
    p = hacer(p, { tipo: 'plazoFijo', monto: Math.floor(p.fundador.caja / 4), semanas: 26, renovar: true });
    p = hacer(p, { tipo: 'bono', bonoId: 'ar-pesos', monto: Math.floor(p.fundador.caja / 4) });
    const antes = balancePersonal(p).neto;
    cambiarMoneda(p, 'AR', 1000);
    expect(invariantes(p)).toEqual([]);
    const despues = balancePersonal(p).neto;
    expect(Math.abs(despues * 1000 - antes) / antes).toBeLessThan(0.01);
  });

  it('se guarda y se sigue igual; las partidas viejas se migran', () => {
    let p = partida('AR', 'guardar');
    p = hacer(p, { tipo: 'oro', monto: Math.floor(p.fundador.caja / 5) });
    p = hacer(p, { tipo: 'inmueble', inmuebleId: INMUEBLES.find((x) => x.pais === 'AR' && x.precioUSD < 100_000)!.id });
    p = avanzar(p, 6);
    const copia = deserializar(serializar(p));
    const a = avanzar(p, 10);
    const b = avanzar(copia, 10);
    expect(serializar(b)).toBe(serializar(a));
    const vieja = JSON.parse(serializar(p)) as Record<string, unknown>;
    vieja.version = 18;
    delete (vieja.azar as Record<string, unknown>).patrimonio;
    delete (vieja.fundador as Record<string, unknown>).inversiones;
    const m = migrar(vieja) as unknown as EstadoPartida;
    expect(m.azar.patrimonio).toBeDefined();
    expect(Array.isArray(m.fundador.inversiones)).toBe(true);
  });

  it('los datos tienen sentido', () => {
    for (const b of BONOS) expect(b.recupero).toBeGreaterThan(0);
    const p = partida('US');
    expect(precioOro(p)).toBeGreaterThan(1000);
  });
});
