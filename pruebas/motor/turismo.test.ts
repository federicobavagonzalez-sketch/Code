// Mecánicas propias del turismo: el hotel vende noches según la temporada de su destino, por canales con
// comisiones distintas; la agencia cobra al reservar (plata de pasajeros que no es suya hasta que viajan),
// reconoce la venta al viajar, pierde los cupos que no vende y, si paga al viajar, sufre una devaluación.

import { describe, expect, it } from 'vitest';
import { familiaDe } from '../../src/motor/familias';
import { costoPaquete, destino, paquete, temporadaDe } from '../../src/motor/familias/turismo';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoTurismo } from '../../src/motor/tipos';
import { configEmpresa, decisionesIniciales, invariantes, partidaCon } from '../ayudas';
import { nuevaPartida } from '../../src/motor/simulacion';

const fam = (p: ReturnType<typeof partidaCon>, accion: Record<string, unknown>) => aplicarEnEstado(p, { tipo: 'familia', empresaId: p.empresas[0].id, accion });

describe('hotel', () => {
  for (const pais of ['AR', 'US'] as const) {
    it(`${pais}: abre, vende noches por varios canales y el balance cierra`, () => {
      const p = partidaCon('hotel', `tur-hotel-${pais}`, pais);
      const e = p.empresas[0];
      const o = e.operacion as EstadoTurismo;
      for (const a of decisionesIniciales(p)) expect(aplicarEnEstado(p, a).ok).toBe(true);
      const h = o.hoteles[0];
      expect(h.estado).toBe('adecuacion');
      let directas = 0;
      let ota = 0;
      for (let i = 0; i < 30; i++) {
        semanaEnEstado(p);
        expect(invariantes(p)).toEqual([]);
        directas += h.semana.directas;
        ota += h.semana.ota;
      }
      expect(h.estado).toBe('abierto');
      expect(directas).toBeGreaterThan(0);
      expect(ota).toBeGreaterThan(directas);
      expect(familiaDe(e).metricas(p, e).length).toBeGreaterThan(5);
      expect(familiaDe(e).valuar(p, e).valor).toBeGreaterThanOrEqual(0);
    });
  }

  it('en la playa, el verano se llena y el invierno se vacía', () => {
    const p = nuevaPartida({ semilla: 'tur-playa', nombre: 'Sam Prueba', pais: 'AR', trasfondo: 'heredero' });
    const r = aplicarEnEstado(p, { tipo: 'fundarEmpresa', config: configEmpresa(p, 'hotel', 0.9, { ubicacion: 'mar-del-plata', habitaciones: 20 }) });
    expect(r.ok).toBe(true);
    const e = p.empresas[0];
    const o = e.operacion as EstadoTurismo;
    const d = destino(o.hoteles[0].destinoId);
    expect(d.id).toBe('mar-del-plata');
    expect(temporadaDe(d, 0)).toBe('alta');
    expect(temporadaDe(d, 5)).toBe('baja');
    const porMes = new Map<number, { v: number; d: number }>();
    for (let i = 0; i < 70; i++) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
      const h = o.hoteles[0];
      if (h.estado !== 'abierto' || e.estado !== 'operando') continue;
      const mes = Math.floor(((p.semana - 1) % 52) / 13) * 3;
      const x = porMes.get(mes) ?? { v: 0, d: 0 };
      x.v += h.semana.vendidas;
      x.d += h.semana.disponibles;
      porMes.set(mes, x);
    }
    const ocup = (m: number) => (porMes.get(m)?.d ? porMes.get(m)!.v / porMes.get(m)!.d : 0);
    // Primer trimestre (enero a marzo) contra el segundo (abril a junio).
    expect(ocup(0)).toBeGreaterThan(ocup(3) * 1.4);
  });

  it('sin agencias online se vende mucho menos (pero sin comisión)', () => {
    const vendidas = (ota: boolean) => {
      const p = partidaCon('hotel', 'tur-ota', 'US');
      const e = p.empresas[0];
      const o = e.operacion as EstadoTurismo;
      fam(p, { tipo: 'hotel', hotelId: o.hoteles[0].id, ota });
      let v = 0;
      for (let i = 0; i < 26; i++) {
        semanaEnEstado(p);
        v += o.hoteles[0].semana.vendidas;
      }
      return { v, comisiones: e.historial.reduce((s, c) => s + (c.movimientos.comisiones ?? 0), 0) };
    };
    const con = vendidas(true);
    const sin = vendidas(false);
    expect(sin.v).toBeLessThan(con.v * 0.7);
    expect(sin.comisiones).toBeLessThan(con.comisiones * 0.5);
  });
});

describe('agencia de viajes', () => {
  it('cobra al reservar, reconoce la venta al viajar y la plata de los pasajeros no es suya', () => {
    const p = partidaCon('agenciaViajes', 'tur-agencia', 'AR');
    const e = p.empresas[0];
    const o = e.operacion as EstadoTurismo;
    for (const a of decisionesIniciales(p)) expect(aplicarEnEstado(p, a).ok).toBe(true);
    let vioDiferido = false;
    let viajaron = 0;
    for (let i = 0; i < 40; i++) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
      if (-e.libro.saldos.ingresosDiferidos > 0 && o.reservas.length > 0) vioDiferido = true;
      viajaron = o.meses.reduce((s, m) => s + m.viajaron, 0);
    }
    expect(vioDiferido).toBe(true);
    expect(viajaron).toBeGreaterThan(0);
    // Las ventas reconocidas son las de los que viajaron, no las de los que reservaron.
    const vendido = o.meses.reduce((s, m) => s + m.vendido, 0) + o.mesActual.vendido;
    const ventas = e.historial.reduce((s, c) => s - (c.movimientos.ventas ?? 0), 0);
    expect(ventas).toBeLessThan(vendido);
  });

  it('un cupo que no se vende se pierde', () => {
    const p = partidaCon('agenciaViajes', 'tur-cupo', 'AR');
    const e = p.empresas[0];
    const o = e.operacion as EstadoTurismo;
    // Se desactiva todo menos un paquete y se compra un cupo enorme de otro que no está a la venta.
    const egresados = o.paquetes.find((k) => k.id === 'egresados')!;
    fam(p, { tipo: 'paquete', paqueteId: 'egresados', activo: false });
    expect(egresados.activo).toBe(false);
    const r = fam(p, { tipo: 'comprarCupo', paqueteId: 'egresados', mesesAdelante: 2, plazas: 10 });
    expect(r.ok).toBe(true);
    const inv = e.libro.saldos.inventario;
    expect(inv).toBeGreaterThan(0);
    let perdido = 0;
    for (let i = 0; i < 20; i++) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
      perdido = o.meses.reduce((s, m) => s + m.cupoPerdido, 0) + o.mesActual.cupoPerdido;
    }
    expect(o.cupos.length).toBe(0);
    expect(perdido).toBe(inv);
  });

  it('si el dólar salta antes de pagarles a los proveedores, el viaje al exterior cuesta más', () => {
    const p = partidaCon('agenciaViajes', 'tur-dolar', 'AR');
    const e = p.empresas[0];
    const d = paquete('caribe');
    const antes = costoPaquete(p, e, d);
    p.mundo.paises.AR.tipoDeCambio *= 1.4;
    const despues = costoPaquete(p, e, d);
    expect(despues / antes).toBeCloseTo(1.4, 2);
    // Lo nacional no se mueve con el dólar (sigue a los precios locales).
    const n = paquete('norte');
    const nAntes = costoPaquete(p, e, n);
    p.mundo.paises.AR.tipoDeCambio *= 1.2;
    expect(costoPaquete(p, e, n)).toBe(nAntes);
  });
});
