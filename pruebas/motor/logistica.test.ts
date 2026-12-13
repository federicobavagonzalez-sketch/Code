// Mecánicas propias de la logística: camiones que van con carga y vuelven como pueden (km vacíos, contratos y
// viajes sueltos), paquetería con su centro, sus zonas y sus picos, y la aerolínea con aviones alquilados, pasajes
// cobrados por adelantado y el certificado propio. Lo común: la flota, el combustible y el mantenimiento.

import { describe, expect, it } from 'vitest';
import { familiaDe } from '../../src/motor/familias';
import { costoAlta, parteRuta, precioLitro, rutaAereaDatos, rutasCargaDatos, tarifaViaje, viajesPorCamion } from '../../src/motor/familias/logistica';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoLogistica, RubroId } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

const fam = (p: ReturnType<typeof partidaCon>, accion: Record<string, unknown>) => aplicarEnEstado(p, { tipo: 'familia', empresaId: p.empresas[0].id, accion });
const TRASFONDO: Record<string, string> = { cargas: 'transportista', paqueteria: 'transportista', aerolinea: 'heredero' };

describe('logística: los tres rubros funcionan', () => {
  for (const rubro of ['cargas', 'paqueteria', 'aerolinea'] as RubroId[]) {
    for (const pais of ['AR', 'US'] as const) {
      it(`${rubro} ${pais}: se funda, trabaja medio año y el balance cierra`, () => {
        const p = partidaCon(rubro, `log-${rubro}-${pais}`, pais, TRASFONDO[rubro]);
        const e = p.empresas[0];
        const o = e.operacion as EstadoLogistica;
        for (const a of decisionesIniciales(p)) expect(aplicarEnEstado(p, a).ok).toBe(true);
        expect(o.vehiculos.length).toBeGreaterThan(0);
        for (let i = 0; i < 26 && e.estado === 'operando'; i++) {
          semanaEnEstado(p);
          expect(invariantes(p)).toEqual([]);
        }
        expect(e.libro.saldos.ventas).not.toBe(0);
        expect(familiaDe(e).metricas(p, e).length).toBeGreaterThan(5);
        expect(familiaDe(e).valuar(p, e).valor).toBeGreaterThanOrEqual(0);
        expect(familiaDe(e).escena(p, e).familia).toBe('logistica');
      });
    }
  }
});

describe('cargas', () => {
  it('las rutas largas pagan más por viaje pero se hacen menos viajes por semana', () => {
    const p = partidaCon('cargas', 'log-rutas', 'AR', 'transportista');
    const e = p.empresas[0];
    const o = e.operacion as EstadoLogistica;
    const rutas = [...rutasCargaDatos('AR')].sort((a, b) => a.km - b.km);
    const corta = rutas[0];
    const larga = rutas[rutas.length - 1];
    expect(tarifaViaje(p, e, o, larga)).toBeGreaterThan(tarifaViaje(p, e, o, corta));
    expect(viajesPorCamion(larga, 0)).toBeLessThan(viajesPorCamion(corta, 0));
    // Cargar y descargar pesa más en los viajes cortos: la tarifa por km es más alta.
    expect(tarifaViaje(p, e, o, corta) / corta.km).toBeGreaterThan(tarifaViaje(p, e, o, larga) / larga.km);
  });

  it('comprar con prenda pide solo una parte al contado', () => {
    const p = partidaCon('cargas', 'log-prenda', 'US', 'transportista');
    const e = p.empresas[0];
    const contado = costoAlta(p, e, 'semi', 'usado', false);
    const prenda = costoAlta(p, e, 'semi', 'usado', true);
    expect(prenda.contado).toBeLessThan(contado.contado * 0.35);
    expect(prenda.mensual).toBeGreaterThan(0);
    const antes = e.libro.saldos.caja;
    const r = fam(p, { tipo: 'comprarVehiculo', vehiculo: 'semi', modo: 'usado', financiado: true });
    if (antes > prenda.contado) {
      expect(r.ok).toBe(true);
      expect(antes - e.libro.saldos.caja).toBeLessThanOrEqual(prenda.contado + 1);
      expect((e.operacion as EstadoLogistica).vehiculos.length).toBe(2);
    } else expect(r.ok).toBe(false);
    expect(invariantes(p)).toEqual([]);
  });

  it('el precio fijo del combustible protege de la suba', () => {
    const p = partidaCon('cargas', 'log-cobertura', 'AR', 'transportista');
    const e = p.empresas[0];
    const o = e.operacion as EstadoLogistica;
    expect(fam(p, { tipo: 'cobertura', activo: true }).ok).toBe(true);
    const fijado = precioLitro(p, e, o);
    familiaDe(e).efectoEvento!(p, e, 'combustible', 0.3, p.azar.eventos);
    expect(precioLitro(p, e, o)).toBe(fijado);
    expect(fam(p, { tipo: 'cobertura', activo: false }).ok).toBe(true);
    expect(precioLitro(p, e, o)).toBeGreaterThan(fijado);
  });
});

describe('paquetería', () => {
  it('las zonas se prenden y se apagan, y el centro se amplía en obra', () => {
    const p = partidaCon('paqueteria', 'log-zonas', 'AR', 'transportista');
    const o = p.empresas[0].operacion as EstadoLogistica;
    const apagada = o.zonas.find((z) => !z.activa);
    expect(apagada).toBeDefined();
    expect(fam(p, { tipo: 'zona', zona: apagada!.id, activa: true }).ok).toBe(true);
    expect(o.zonas.find((z) => z.id === apagada!.id)!.activa).toBe(true);
    // Siempre queda al menos una zona.
    for (const z of o.zonas) fam(p, { tipo: 'zona', zona: z.id, activa: false });
    expect(o.zonas.filter((z) => z.activa).length).toBe(1);
    const antes = o.capacidadCentro;
    expect(fam(p, { tipo: 'ampliarCentro', paquetes: 500 }).ok).toBe(true);
    expect(o.ampliacion.semanas).toBeGreaterThan(0);
    for (let i = 0; i < 10; i++) semanaEnEstado(p);
    expect(o.capacidadCentro).toBe(antes + 500);
    expect(invariantes(p)).toEqual([]);
  });
});

describe('aerolínea', () => {
  it('vende pasajes antes de volar y no cancela vuelos de un avión que todavía no llegó', () => {
    const p = partidaCon('aerolinea', 'log-aero', 'AR', 'heredero');
    const e = p.empresas[0];
    const o = e.operacion as EstadoLogistica;
    expect(o.vehiculos.every((v) => v.taller > 0)).toBe(true);
    semanaEnEstado(p);
    expect(o.rutasAereas[0].semana.cancelados).toBe(0);
    // Pasajes cobrados por vuelos futuros: plata que entró pero todavía no es venta.
    expect(o.anticipos).toBeGreaterThan(0);
    expect(e.libro.saldos.ingresosDiferidos).not.toBe(0);
    expect(invariantes(p)).toEqual([]);
  });

  it('sin certificado propio solo se alquilan aviones con tripulación', () => {
    const p = partidaCon('aerolinea', 'log-cert', 'US', 'heredero');
    const r = fam(p, { tipo: 'comprarVehiculo', vehiculo: 'turbohelice', modo: 'leasing' });
    expect(r.ok).toBe(false);
    expect(r.mensaje).toMatch(/certificado/);
  });

  it('un pasaje más caro se lleva menos pasajeros de la ruta', () => {
    const p = partidaCon('aerolinea', 'log-precio', 'US', 'heredero');
    const e = p.empresas[0];
    const o = e.operacion as EstadoLogistica;
    const rs = o.rutasAereas[0];
    const r = rutaAereaDatos('US', rs.id);
    const antes = parteRuta(e, o, rs, r, rs.frecuencias);
    const despues = parteRuta(e, o, { ...rs, precio: 1.3 }, r, rs.frecuencias);
    expect(despues).toBeLessThan(antes * 0.8);
  });
});
