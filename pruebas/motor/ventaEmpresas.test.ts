// Fase 6, parte 4: que te compren a vos (total, parcial, solo el equipo, hostil), pagar con acciones y comprar en sociedad.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BANCOS_COLOCADORES, SALIDA_BOLSA } from '../../src/datos/salidaBolsa';
import { deserializar, serializar } from '../../src/guardado/formato';
import { empresasParaPagar, pedidoDuenio, plataTuyaCompra } from '../../src/motor/adquisiciones/compra';
import { nuevaPrivada } from '../../src/motor/adquisiciones/mercado';
import { chanceHostil, forzarOferta, mesOfertasRecibidas, ofertasRecibidas, PREFIJO_OFERTA, teTocaria, valorDeTuEmpresa } from '../../src/motor/adquisiciones/venta';
import { cobertura } from '../../src/motor/bolsa/salida';
import { entre } from '../../src/motor/nucleo/azar';
import { empresasActivas } from '../../src/motor/contexto';
import { parteAcciones } from '../../src/motor/empresa/holding';
import { venderSecundaria, votosFundador } from '../../src/motor/financiamiento/capital';
import { aplicarAccion, aplicarEnEstado, avanzarSemana, controlFundador } from '../../src/motor/simulacion';
import type { AccionFinanciamiento } from '../../src/motor/financiamiento/acciones';
import type { Empresa, EmpresaPrivada, EstadoPartida } from '../../src/motor/tipos';
import { invariantes } from '../ayudas';

const copia = JSON.parse(JSON.stringify({ SALIDA_BOLSA, BANCOS_COLOCADORES }));
beforeEach(() => {
  for (const D of Object.values(SALIDA_BOLSA)) {
    D.ventasMinUSD = 0;
    D.valorMinUSD = 0;
    D.directoVentasMinUSD = 0;
    for (const k of ['auditoria', 'controles'] as const) D[k].costoUSD /= 1000;
    D.finanzas.sueldoAnualUSD /= 1000;
    D.independientes.costoAnualUSD /= 1000;
    D.costoAnualUSD /= 1000;
    D.legalesUSD /= 1000;
    D.directoCostoUSD /= 1000;
    D.valorMinimoCotizarUSD = 0;
  }
  for (const b of BANCOS_COLOCADORES) b.minimoUSD = 0;
});
afterEach(() => {
  Object.assign(SALIDA_BOLSA.AR, copia.SALIDA_BOLSA.AR);
  Object.assign(SALIDA_BOLSA.US, copia.SALIDA_BOLSA.US);
  BANCOS_COLOCADORES.forEach((b, i) => Object.assign(b, copia.BANCOS_COLOCADORES[i]));
});

function cargar(): EstadoPartida {
  return deserializar(readFileSync(join(__dirname, '../partidas/saas-estados-unidos-con-inversores-3-anios.json'), 'utf8'));
}
const empresa = (p: EstadoPartida): Empresa => empresasActivas(p)[0];
const pendienteDe = (p: EstadoPartida, e: Empresa) => p.pendientes.find((x) => x.empresaId === e.id && x.defId.startsWith(PREFIJO_OFERTA));
const responder = (p: EstadoPartida, e: Empresa, opcion: string) => aplicarEnEstado(p, { tipo: 'responderEvento', eventoId: pendienteDe(p, e)!.id, opcionId: opcion });

function accion(p: EstadoPartida, a: AccionFinanciamiento): EstadoPartida {
  const r = aplicarAccion(p, { tipo: 'financiamiento', empresaId: empresa(p).id, accion: a });
  expect(r.resultado.ok, r.resultado.mensaje).toBe(true);
  return r.estado;
}
function hasta(p: EstadoPartida, cond: (p: EstadoPartida) => boolean, max = 60): EstadoPartida {
  for (let i = 0; i < max && !cond(p); i++) p = avanzarSemana(p).estado;
  return p;
}
function salirABolsa(): EstadoPartida {
  let p = cargar();
  p = accion(p, { tipo: 'salidaIniciar', salida: 'ipo', pais: 'US' });
  p = hasta(p, (q) => empresa(q).financiamiento.salida?.etapa === 'lista');
  p = accion(p, { tipo: 'salidaPresentar', bancoId: 'baywater', fraccionNueva: 0.2, fraccionFundador: 0, votoMultiple: false });
  p = hasta(p, (q) => empresa(q).financiamiento.salida?.etapa === 'precio');
  const s = empresa(p).financiamiento.salida!;
  let precio = s.rango![0] * 0.7;
  for (const x of [s.rango![1], (s.rango![0] + s.rango![1]) / 2, s.rango![0], s.rango![0] * 0.7]) if (cobertura(s, x) >= 1.2) { precio = x; break; }
  return accion(p, { tipo: 'salidaPrecio', precio });
}

describe('que te compren a vos', () => {
  it('una oferta por toda tu empresa: aceptar la vende y cobrás según el waterfall', () => {
    const p = cargar();
    const e = empresa(p);
    expect(forzarOferta(p, e, 'total')).not.toBeNull();
    const o = ofertasRecibidas(p).at(-1)!;
    expect(o.precio).toBeGreaterThan(valorDeTuEmpresa(p, e) * 0.99);
    const tuyo = teTocaria(p, e, o.precio);
    const caja = p.fundador.caja;
    const r = responder(p, e, 'aceptar');
    expect(r.ok, r.mensaje).toBe(true);
    if (votosFundador(e) < 0.5 && o.resultado === 'noAprobaron') return; // los inversores no recuperaban lo suyo
    expect(e.estado).toBe('vendida');
    expect(p.fundador.caja).toBeGreaterThan(caja);
    expect(p.fundador.caja - caja).toBeLessThanOrEqual(tuyo);
    expect(controlFundador(p)).toBe(0);
    expect(invariantes(p)).toEqual([]);
    expect(empresasActivas(p)).toHaveLength(0);
    expect(p.pendientes.filter((x) => x.empresaId === e.id)).toHaveLength(0);
  });

  it('sin la mayoría, los inversores no aprueban vender por menos de lo que pusieron', () => {
    const p = cargar();
    const e = empresa(p);
    const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador')!;
    venderSecundaria(p, e, 'Fondo de prueba', undefined, Math.round(f.acciones * 0.1), 100);
    expect(votosFundador(e)).toBeLessThan(0.5);
    forzarOferta(p, e, 'total');
    const o = ofertasRecibidas(p).at(-1)!;
    o.precio = 1000;
    p.pendientes.at(-1)!.datos.precio = 1000;
    responder(p, e, 'aceptar');
    expect(o.resultado).toBe('noAprobaron');
    expect(e.estado).toBe('operando');
  });

  it('rechazar: no vuelven a ofertar enseguida; si no contestás, se rechaza sola', () => {
    let p = cargar();
    const e = empresa(p);
    forzarOferta(p, e, 'total');
    expect(responder(p, e, 'rechazar').ok).toBe(true);
    expect(ofertasRecibidas(p).at(-1)!.resultado).toBe('rechazada');
    for (let i = 0; i < 200; i++) mesOfertasRecibidas(p, p.azar.adquisiciones);
    expect(pendienteDe(p, e)).toBeUndefined();
    forzarOferta(p, e, 'total');
    for (let i = 0; i < 5; i++) p = avanzarSemana(p).estado;
    expect(ofertasRecibidas(p).find((x) => x.empresaId === e.id && x.resultado === 'pendiente')).toBeUndefined();
    expect(empresa(p).estado).toBe('operando');
  });

  it('pedir más: suben la oferta (una sola vez) o la retiran', () => {
    let subio = 0;
    let retiro = 0;
    for (let i = 0; i < 12; i++) {
      const p = cargar();
      for (let k = 0; k < i * 7; k++) entre(p.azar.adquisiciones, 0, 1);
      const e = empresa(p);
      forzarOferta(p, e, 'total');
      const antes = ofertasRecibidas(p).at(-1)!;
      responder(p, e, 'pedirMas');
      const ev = pendienteDe(p, e);
      if (ev) {
        subio++;
        const nueva = ofertasRecibidas(p).at(-1)!;
        expect(nueva.precio).toBeGreaterThan(antes.precio);
        expect(ev.opciones.some((x) => x.id === 'pedirMas')).toBe(false);
      } else {
        retiro++;
        expect(antes.resultado).toBe('retirada');
      }
    }
    expect(subio + retiro).toBe(12);
  });

  it('comprar una parte: vendés parte de tus acciones y seguís con el resto', () => {
    const p = cargar();
    const e = empresa(p);
    const parte0 = parteAcciones(e);
    forzarOferta(p, e, 'parcial');
    const o = ofertasRecibidas(p).at(-1)!;
    expect(o.tipo).toBe('parcial');
    const caja = p.fundador.caja;
    const r = responder(p, e, 'aceptar');
    expect(r.ok, r.mensaje).toBe(true);
    expect(e.estado).toBe('operando');
    expect(parteAcciones(e)).toBeCloseTo(parte0 - o.parte!, 2);
    expect(p.fundador.caja).toBeGreaterThan(caja);
    expect(e.financiamiento.accionistas.some((a) => a.nombre === o.comprador)).toBe(true);
    expect(controlFundador(p)).toBe(0);
    expect(invariantes(p)).toEqual([]);
  });

  it('comprar solo el equipo: la empresa se vende y se apaga', () => {
    const p = cargar();
    const e = empresa(p);
    if (!forzarOferta(p, e, 'equipo')) return; // no hay una empresa del sector en la bolsa
    const r = responder(p, e, 'aceptar');
    expect(r.ok, r.mensaje).toBe(true);
    if (ofertasRecibidas(p).at(-1)!.resultado === 'noAprobaron') return;
    expect(e.estado).toBe('vendida');
    expect(e.motivoFin).toMatch(/equipo/);
    expect(controlFundador(p)).toBe(0);
  });

  it('oferta hostil si cotizás sin la mayoría: pelear baja la chance; si fracasa, seguís', () => {
    let p = salirABolsa();
    const e = empresa(p);
    expect(e.financiamiento.cotizacion).toBeTruthy();
    // Bajar tus votos por debajo de la mitad (vendés a un fondo).
    const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador')!;
    if (votosFundador(e) >= 0.45) venderSecundaria(p, e, 'Fondo de prueba', undefined, Math.round(f.acciones * 0.5), 100);
    expect(votosFundador(e)).toBeLessThan(0.5);
    expect(forzarOferta(p, e, 'hostil')).not.toBeNull();
    const o = ofertasRecibidas(p).at(-1)!;
    expect(chanceHostil(p, e, o, true).chance).toBeLessThan(chanceHostil(p, e, o, false).chance);
    const r = responder(p, e, 'pelear');
    expect(r.ok, r.mensaje).toBe(true);
    expect(['vendida', 'fracaso']).toContain(o.resultado);
    if (o.resultado === 'fracaso') {
      expect(e.estado).toBe('operando');
      expect(e.financiamiento.cotizacion?.pildora).toBe(true);
    } else expect(e.estado).toBe('vendida');
    expect(controlFundador(p)).toBe(0);
    p = avanzarSemana(p).estado;
    expect(invariantes(p)).toEqual([]);
  });

  it('vender tus acciones en la oferta hostil: la empresa deja de cotizar y cobrás', () => {
    const p = salirABolsa();
    const e = empresa(p);
    const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador')!;
    if (votosFundador(e) >= 0.45) venderSecundaria(p, e, 'Fondo de prueba', undefined, Math.round(f.acciones * 0.5), 100);
    forzarOferta(p, e, 'hostil');
    const caja = p.fundador.caja;
    const pub = p.bolsa.empresas.find((x) => x.id === e.financiamiento.cotizacion!.publicaId)!;
    expect(responder(p, e, 'vender').ok).toBe(true);
    expect(e.estado).toBe('vendida');
    expect(e.financiamiento.cotizacion).toBeNull();
    expect(pub.estado).toBe('retirada');
    expect(p.fundador.caja).toBeGreaterThan(caja);
    expect(controlFundador(p)).toBe(0);
  });
});

describe('pagar con acciones y comprar en sociedad', () => {
  function privada(p: EstadoPartida, minimoUSD: number): EmpresaPrivada {
    let x: EmpresaPrivada;
    do x = nuevaPrivada(p, p.azar.adquisiciones, 'US');
    while (x.margen <= 0 || x.ventas < minimoUSD * 100);
    p.mercadoEmpresas!.privadas.push(x);
    return x;
  }

  it('con un fondo socio: ponés menos y la empresa es tuya en parte', () => {
    const p = cargar();
    p.fundador.caja += 5e13;
    p.fundador.mes.cajaInicial += 5e13;
    const x = privada(p, 5e6);
    const { pide } = pedidoDuenio(p, x);
    const sola = plataTuyaCompra(p, x, { precio: pide, deuda: 0, earnout: 0 }).total;
    const socio = plataTuyaCompra(p, x, { precio: pide, deuda: 0, earnout: 0, socio: 0.4 }).total;
    expect(socio).toBeLessThan(sola * 0.7);
    expect(aplicarEnEstado(p, { tipo: 'comprarEmpresa', accion: { tipo: 'ofertar', empresaId: x.id, precio: pide, deuda: 0, earnout: 0, socio: 0.6 } }).ok).toBe(false);
    const r = aplicarEnEstado(p, { tipo: 'comprarEmpresa', accion: { tipo: 'ofertar', empresaId: x.id, precio: pide * 1.01, deuda: 0, earnout: 0, socio: 0.4 } });
    expect(r.ok, r.mensaje).toBe(true);
    const e = p.empresas.find((y) => y.id === x.empresaId)!;
    expect(parteAcciones(e)).toBeCloseTo(0.6, 3);
    expect(e.financiamiento.accionistas.some((a) => a.tipo === 'inversor' && a.aportado > 0)).toBe(true);
    expect(controlFundador(p)).toBe(0);
    const q = deserializar(serializar(p));
    expect(parteAcciones(q.empresas.find((y) => y.id === e.id)!)).toBeCloseTo(0.6, 3);
  });

  it('con acciones de tu empresa que cotiza: los vendedores pasan a ser accionistas', () => {
    let p = salirABolsa();
    p = hasta(p, (q) => q.semana >= empresa(q).financiamiento.cotizacion!.lockUpHasta, 80);
    const de = empresasParaPagar(p)[0];
    expect(de).toBeTruthy();
    expect(de.texto).toBeNull();
    p.fundador.caja += 5e13;
    p.fundador.mes.cajaInicial += 5e13;
    const x = privada(p, 2e6);
    const { pide } = pedidoDuenio(p, x);
    const acciones = Math.min(Math.round(de.valor * 0.3), Math.round(pide * 0.5));
    const antes = de.empresa.financiamiento.accionistas.find((a) => a.tipo === 'fundador')!.acciones;
    const r = aplicarEnEstado(p, { tipo: 'comprarEmpresa', accion: { tipo: 'ofertar', empresaId: x.id, precio: pide * 1.15, deuda: 0, earnout: 0, acciones, accionesDe: de.empresa.id } });
    expect(r.ok, r.mensaje).toBe(true);
    expect(x.estado).toBe('comprada');
    expect(de.empresa.financiamiento.accionistas.find((a) => a.tipo === 'fundador')!.acciones).toBeLessThan(antes);
    expect(de.empresa.financiamiento.accionistas.some((a) => a.tipo === 'inversor' && a.aportado === acciones)).toBe(true);
    expect(controlFundador(p)).toBe(0);
    p = avanzarSemana(p).estado;
    expect(invariantes(p)).toEqual([]);
  });

  it('guardar y cargar con una oferta pendiente da lo mismo', () => {
    const p = cargar();
    forzarOferta(p, empresa(p), 'total');
    const q = deserializar(serializar(p));
    expect(serializar(avanzarSemana(q).estado)).toBe(serializar(avanzarSemana(p).estado));
  });
});
