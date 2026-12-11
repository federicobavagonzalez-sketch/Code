// Mecánicas propias de las consultoras, agencias y empresas de software a medida: propuestas que se preparan
// sin cobrar, el precio y la especialidad que cambian la chance de ganar, los abonos que pagan horas trabajadas,
// la exportación sin IVA, la compra de medios y los socios cuyos contactos se superponen.

import { describe, expect, it } from 'vitest';
import { EVENTOS_SERVICIOS } from '../../src/datos/eventos/servicios';
import { familiaDe } from '../../src/motor/familias';
import { calidadServicio, probabilidadCierre, redSuperpuesta, tipoProyecto } from '../../src/motor/familias/servicios';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import { area, personas } from '../../src/motor/empresa/equipo';
import { crearAzar } from '../../src/motor/nucleo/azar';
import type { EstadoServicios, ProyectoServicio } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

describe('consultoras, agencias y software a medida', () => {
  for (const rubro of ['consultora', 'agencia', 'aMedida'] as const) {
    it(`${rubro}: llegan pedidos, se ganan proyectos, se factura y el balance cierra todas las semanas`, () => {
      const p = partidaCon(rubro, `serv-${rubro}`, 'US', rubro === 'consultora' ? 'consultor' : rubro === 'aMedida' ? 'tecnologica' : 'vendedor', 0.9);
      const e = p.empresas[0];
      const o = e.operacion as EstadoServicios;
      for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
      let pedidos = 0;
      let prep = 0;
      for (let i = 0; i < 52; i++) {
        semanaEnEstado(p);
        expect(invariantes(p)).toEqual([]);
        pedidos += o.semana.pedidos;
        prep += o.semana.horas.gerente.preparacion + o.semana.horas.senior.preparacion;
      }
      expect(pedidos).toBeGreaterThan(5);
      // Preparar propuestas lleva horas que nadie paga.
      expect(prep).toBeGreaterThan(0);
      expect(o.clientes.length).toBeGreaterThan(0);
      expect(o.meses.some((m) => m.ingresosPropios > 0)).toBe(true);
      expect(e.primeraVenta).not.toBeNull();
    });
  }

  it('cobrar más caro baja la chance de ganar; la especialidad la sube en los trabajos de esa especialidad', () => {
    const p = partidaCon('aMedida', 'serv-precio', 'US', 'tecnologica', 0.9);
    const e = p.empresas[0];
    const o = e.operacion as EstadoServicios;
    const t = tipoProyecto(e, 'sistema');
    const cal = calidadServicio(p, e, o).valor;
    const normal = probabilidadCierre(p, e, o, t, false, cal).valor;
    const tarifas = { ...o.tarifas };
    for (const n of ['junior', 'senior', 'gerente'] as const) o.tarifas[n] = Math.round(o.tarifas[n] * 1.4);
    const caro = probabilidadCierre(p, e, o, t, false, cal).valor;
    expect(caro).toBeLessThan(normal * 0.85);
    o.tarifas = tarifas;
    // Un cliente que ya trabajó con vos te elige más fácil.
    expect(probabilidadCierre(p, e, o, t, true, cal).valor).toBeGreaterThan(normal);
    const conEsp = tipoProyecto(e, 'sistema').especialidad;
    if (conEsp) {
      aplicarEnEstado(p, { tipo: 'familia', empresaId: e.id, accion: { tipo: 'especialidad', id: conEsp } });
      expect(probabilidadCierre(p, e, o, t, false, cal).valor).toBeGreaterThan(normal);
    }
  });

  it('un abono se cobra entero si el equipo hizo las horas, y con descuento si no las hizo', () => {
    const p = partidaCon('aMedida', 'serv-abono', 'US', 'tecnologica', 0.9);
    const e = p.empresas[0];
    const o = e.operacion as EstadoServicios;
    const base: ProyectoServicio = {
      id: 'pv-a', clienteId: 'cs-a', cliente: 'Cliente A', tipo: 'equipo', origen: 'grande', cobro: 'abono', enDolares: false, recurrente: true,
      horasPresupuestadas: 400, horasNecesarias: 400, horasHechas: 400, horasPasadas: 0, mezcla: { junior: 0.5, senior: 0.4, gerente: 0.1 },
      semanasPlan: 12, semanaInicio: p.semana - 20, tarifas: { ...o.tarifas }, monto: 4_000_000, facturado: 0, calidad: 60, satisfaccion: 70, vence: p.semana + 30,
    };
    o.proyectos = [{ ...base }, { ...base, id: 'pv-b', clienteId: 'cs-b', cliente: 'Cliente B', horasHechas: 200 }];
    familiaDe(e).cierreMes(p, e, crearAzar('abono'));
    expect(o.proyectos[0].facturado).toBe(4_000_000);
    expect(o.proyectos[1].facturado).toBe(2_000_000);
    expect(invariantes(p)).toEqual([]);
  });

  it('el trabajo para el exterior se cobra en dólares y sin IVA', () => {
    const p = partidaCon('aMedida', 'serv-expo', 'AR', 'tecnologica', 0.9);
    const e = p.empresas[0];
    const o = e.operacion as EstadoServicios;
    const tc = p.mundo.paises.AR.tipoDeCambio;
    o.proyectos = [{
      id: 'pv-x', clienteId: 'cs-x', cliente: 'Cliente de afuera', tipo: 'equipo', origen: 'exterior', cobro: 'abono', enDolares: true, recurrente: true,
      horasPresupuestadas: 300, horasNecesarias: 300, horasHechas: 300, horasPasadas: 0, mezcla: { junior: 0.5, senior: 0.4, gerente: 0.1 },
      semanasPlan: 12, semanaInicio: p.semana - 20, tarifas: { junior: 3000, senior: 4800, gerente: 6500 }, monto: 1_200_000, facturado: 0, calidad: 60, satisfaccion: 70, vence: p.semana + 30,
    }];
    const iva0 = e.libro.saldos.ivaAPagar;
    const cobrar0 = e.libro.saldos.cuentasPorCobrar;
    familiaDe(e).cierreMes(p, e, crearAzar('expo'));
    // US$ 12.000 al tipo de cambio, sin IVA encima.
    expect(e.libro.saldos.cuentasPorCobrar - cobrar0).toBe(Math.round(1_200_000 * tc));
    expect(e.libro.saldos.ivaAPagar).toBe(iva0);
    expect(invariantes(p)).toEqual([]);
  });

  it('cada socio nuevo suma contactos, pero cada vez menos', () => {
    expect(redSuperpuesta(2)).toBe(2);
    expect(redSuperpuesta(8)).toBeGreaterThan(redSuperpuesta(4));
    expect(redSuperpuesta(8)).toBeLessThan(8);
    expect(redSuperpuesta(100) / 100).toBeLessThan(redSuperpuesta(10) / 10);
  });

  it('los sucesos del rubro se aplican sin romper nada (y un competidor puede llevarse seniors)', () => {
    const p = partidaCon('consultora', 'serv-eventos', 'US', 'consultor', 0.9);
    const e = p.empresas[0];
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    aplicarEnEstado(p, { tipo: 'area', empresaId: e.id, area: 'seniors', objetivo: 4 });
    for (let i = 0; i < 12; i++) semanaEnEstado(p);
    const fam = familiaDe(e);
    const az = crearAzar('ev');
    const antes = personas(area(e, 'seniors'));
    expect(antes).toBeGreaterThanOrEqual(3);
    const texto = fam.efectoEvento(p, e, 'perderSeniors', 0.3, az);
    expect(texto).toContain('senior');
    expect(personas(area(e, 'seniors'))).toBeLessThan(antes);
    for (const ev of EVENTOS_SERVICIOS) {
      const efectos = [...(ev.efectos ?? []), ...(ev.opciones ?? []).flatMap((x) => x.efectos)];
      for (const ef of efectos) if (ef.tipo === 'familia') fam.efectoEvento(p, e, ef.efecto, ef.valor, az);
    }
    expect(invariantes(p)).toEqual([]);
  });
});
