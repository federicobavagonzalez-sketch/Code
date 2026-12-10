// Mecánicas propias de las fábricas: la obra de la línea, los pedidos de otras marcas (precio por costo más
// margen, kits del cliente, multas por atraso), los turnos, la gente de planta que se ajusta sola con su piso
// de sueldo, las compras de insumos con adelanto y el cambio a marca propia.

import { describe, expect, it } from 'vitest';
import { RUBRO_ELECTRODOMESTICOS } from '../../src/datos/rubros/electrodomesticos';
import { RUBRO_INDUMENTARIA } from '../../src/datos/rubros/indumentaria';
import { mover } from '../../src/motor/contabilidad/libro';
import { empresasActivas } from '../../src/motor/contexto';
import { area } from '../../src/motor/empresa/equipo';
import { capacidad, costoFason, genteNecesaria, minimoCompra, precioPedido, tasaFalla } from '../../src/motor/familias/industria';
import { aplicarEnEstado, nuevaPartida, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoIndustria, EstadoPartida, PaisId, RubroId } from '../../src/motor/tipos';
import { configEmpresa, invariantes } from '../ayudas';
import type { ConfigEmpresa } from '../../src/motor/simulacion';

function fabrica(rubro: RubroId, semilla: string, pais: PaisId = 'US', extra: Partial<ConfigEmpresa> = {}): EstadoPartida {
  const p = nuevaPartida({ semilla, nombre: 'Sam Prueba', pais, trasfondo: 'heredero' });
  const r = aplicarEnEstado(p, { tipo: 'fundarEmpresa', config: configEmpresa(p, rubro, 0.9, extra) });
  if (!r.ok) throw new Error(`No se pudo fundar: ${r.mensaje}`);
  return p;
}

const op = (p: EstadoPartida) => p.empresas[0].operacion as EstadoIndustria;
const fam = (p: EstadoPartida, accion: Record<string, unknown>) => aplicarEnEstado(p, { tipo: 'familia', empresaId: p.empresas[0].id, accion });

describe('fábricas', () => {
  it('armado para otras marcas: la línea tarda su obra, los kits los manda el cliente y se cobra a plazo', () => {
    const p = fabrica('electrodomesticos', 'ind-1');
    const e = p.empresas[0];
    const o = op(p);
    expect(o.modo).toBe('pedido');
    expect(o.lineas[0].semanasObra).toBe(RUBRO_ELECTRODOMESTICOS.lineas.manual.semanasObra);
    let primeraFabricacion = -1;
    let inventarioMax = 0;
    let porCobrarMax = 0;
    for (let i = 0; i < 40; i++) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
      if (primeraFabricacion < 0 && o.semana.fabricadas > 0) primeraFabricacion = i + 1;
      inventarioMax = Math.max(inventarioMax, e.libro.saldos.inventario);
      porCobrarMax = Math.max(porCobrarMax, e.libro.saldos.cuentasPorCobrar);
    }
    // No se fabrica nada mientras dura la obra.
    expect(primeraFabricacion).toBeGreaterThan(RUBRO_ELECTRODOMESTICOS.lineas.manual.semanasObra);
    expect(e.primeraVenta).not.toBeNull();
    // Los kits son del cliente: no se compran (en el inventario solo queda lo propio, que es poco).
    expect(o.compras.length).toBe(0);
    const ventas = o.meses.reduce((s, m) => s + m.ventas, 0);
    expect(inventarioMax).toBeLessThan(ventas * 0.2);
    // Lo entregado se cobra a los días que dicen los datos: hubo plata por cobrar.
    expect(porCobrarMax).toBeGreaterThan(0);
  });

  it('a pedido se cobra lo que le cuesta a una planta típica más un margen, mayor en la Argentina', () => {
    const us = fabrica('electrodomesticos', 'ind-2', 'US');
    const ar = fabrica('electrodomesticos', 'ind-2', 'AR');
    for (const p of [us, ar]) {
      const e = p.empresas[0];
      const f = costoFason(p, e, 'split3000');
      expect(f.insumo).toBe(0);
      expect(f.total).toBe(f.mano + f.planta + f.otros);
      expect(precioPedido(p, e, 'split3000')).toBe(Math.round(f.total * (1 + RUBRO_ELECTRODOMESTICOS.pedidos.margenFason[e.pais])));
    }
    expect(RUBRO_ELECTRODOMESTICOS.pedidos.margenFason.AR).toBeGreaterThan(RUBRO_ELECTRODOMESTICOS.pedidos.margenFason.US);
    // En la ropa la tela la pone el taller: entra en el precio.
    const ropa = fabrica('indumentaria', 'ind-2', 'AR');
    const f = costoFason(ropa, ropa.empresas[0], 'remera');
    expect(f.insumo).toBeGreaterThan(0);
    expect(f.total).toBe(f.insumo + f.mano + f.planta + f.otros);
    expect(precioPedido(ropa, ropa.empresas[0], 'remera')).toBe(Math.round(f.total * (1 + RUBRO_INDUMENTARIA.pedidos.margenFason.AR)));
  });

  it('los turnos multiplican la capacidad (la noche rinde menos) y la gente se contrata sola', () => {
    const p = fabrica('indumentaria', 'ind-3', 'AR');
    const e = p.empresas[0];
    const o = op(p);
    for (let i = 0; i < 14; i++) semanaEnEstado(p);
    const gente1 = genteNecesaria(o, e);
    expect(gente1).toBe(RUBRO_INDUMENTARIA.lineas.manual.personasPorTurno);
    expect(fam(p, { tipo: 'turnos', turnos: 4 }).ok).toBe(false);
    expect(fam(p, { tipo: 'turnos', turnos: 2 }).ok).toBe(true);
    expect(genteNecesaria(o, e)).toBe(gente1 * 2);
    // La planta pide la gente que falta: el objetivo del área sube solo la semana siguiente.
    semanaEnEstado(p);
    expect(area(e, 'produccion').objetivo).toBeGreaterThanOrEqual(gente1 * 2 - 1);
    // Con la gente completa, tres turnos dan más que dos pero menos que tres veces uno.
    const dos = capacidad(p, e).minutos / Math.max(1e-9, Math.min(1, capacidad(p, e).dotacion));
    fam(p, { tipo: 'turnos', turnos: 3 });
    const tres = capacidad(p, e).minutos / Math.max(1e-9, Math.min(1, capacidad(p, e).dotacion));
    expect(tres).toBeGreaterThan(dos);
    expect(tres).toBeLessThan(dos * 1.5);
    expect(invariantes(p)).toEqual([]);
  });

  it('la gente de la planta no se toca a mano y tiene piso de sueldo; pagar el mínimo da más fallas', () => {
    const p = fabrica('electrodomesticos', 'ind-4', 'AR');
    const e = p.empresas[0];
    for (let i = 0; i < 16; i++) semanaEnEstado(p);
    const id = e.id;
    expect(aplicarEnEstado(p, { tipo: 'area', empresaId: id, area: 'produccion', objetivo: 0 }).ok).toBe(false);
    expect(aplicarEnEstado(p, { tipo: 'area', empresaId: id, area: 'calidad', objetivo: 50 }).ok).toBe(false);
    expect(aplicarEnEstado(p, { tipo: 'area', empresaId: id, area: 'produccion', nivelSueldo: 0.7 }).ok).toBe(false);
    // Ventas sí se maneja a mano, con el rango de sueldos de siempre.
    expect(aplicarEnEstado(p, { tipo: 'area', empresaId: id, area: 'ventas', objetivo: 2, nivelSueldo: 0.8 }).ok).toBe(true);
    const normal = tasaFalla(p, e, 'split3000');
    expect(aplicarEnEstado(p, { tipo: 'area', empresaId: id, area: 'produccion', nivelSueldo: 0.9 }).ok).toBe(true);
    expect(tasaFalla(p, e, 'split3000')).toBeGreaterThan(normal);
  });

  it('un pedido atrasado paga multa y, si no se entrega, el cliente lo cancela y la fama baja', () => {
    const p = fabrica('electrodomesticos', 'ind-5', 'US');
    const o = op(p);
    // Un pedido aceptado que vence ya, imposible de cumplir con la línea en obra.
    o.pedidos.push({ id: 'pc-test', cliente: 'Prueba', productoId: 'split3000', unidades: 500, precio: 10_000, semanaEntrega: p.semana + 1, vence: p.semana, estado: 'aceptado', urgente: false, multas: 0 });
    const rep0 = o.reputacion;
    for (let i = 0; i < 3; i++) semanaEnEstado(p);
    const x = o.pedidos.find((y) => y.id === 'pc-test')!;
    expect(x.multas).toBeGreaterThan(0);
    for (let i = 0; i < RUBRO_ELECTRODOMESTICOS.pedidos.cancelaTras + 1; i++) semanaEnEstado(p);
    expect(x.estado).toBe('cancelado');
    expect(o.reputacion).toBeLessThan(rep0);
    expect(invariantes(p)).toEqual([]);
  });

  it('con marca propia los insumos se encargan con adelanto, hay compra mínima y llegan a su tiempo', () => {
    const p = fabrica('indumentaria', 'ind-6', 'AR', { modelo: 'coleccion', cliente: 'mayoristas', formato: 'taller' });
    const e = p.empresas[0];
    const o = op(p);
    expect(o.modo).toBe('stock');
    fam(p, { tipo: 'comprasAuto', activo: false });
    const id = o.productos.find((x) => x.estado === 'activo')!.id;
    const min = minimoCompra(e, o, id);
    expect(fam(p, { tipo: 'comprar', productoId: id, unidades: Math.max(1, min - 1) }).ok).toBe(false);
    expect(fam(p, { tipo: 'comprar', productoId: id, unidades: 1e9 }).ok).toBe(false);
    const r = fam(p, { tipo: 'comprar', productoId: id, unidades: min });
    expect(r.ok, r.mensaje).toBe(true);
    const c = o.compras[o.compras.length - 1];
    const ab = RUBRO_INDUMENTARIA.abastecimiento.find((x) => x.id === o.abastecimiento)!;
    expect(c.semanaLlegada - p.semana).toBe(ab.semanas);
    const prod = o.productos.find((x) => x.id === id)!;
    const antes = prod.insumo.unidades;
    for (let i = 0; i < ab.semanas; i++) semanaEnEstado(p);
    expect(prod.insumo.unidades + prod.fabricadas).toBeGreaterThanOrEqual(antes + min);
    expect(invariantes(p)).toEqual([]);
  });

  it('pasar a marca propia exige terminar los pedidos; al pasar cambia el modelo y se abren los canales', () => {
    const p = fabrica('electrodomesticos', 'ind-7', 'US');
    const e = p.empresas[0];
    const o = op(p);
    o.pedidos.push({ id: 'pc-x', cliente: 'Prueba', productoId: 'split3000', unidades: 100, precio: 10_000, semanaEntrega: p.semana + 20, vence: p.semana, estado: 'aceptado', urgente: false, multas: 0 });
    expect(fam(p, { tipo: 'modo', valor: 'stock' }).ok).toBe(false);
    o.pedidos = [];
    expect(fam(p, { tipo: 'modo', valor: 'mixto' }).ok).toBe(false);
    const r = fam(p, { tipo: 'modo', valor: 'stock' });
    expect(r.ok, r.mensaje).toBe(true);
    expect(o.modo).toBe('stock');
    expect(e.modelo).toBe(RUBRO_ELECTRODOMESTICOS.modeloStock);
    expect(e.cliente).not.toBe('marcas');
    expect(Object.values(o.canales).some((c) => c.estado !== 'no')).toBe(true);
    expect(fam(p, { tipo: 'modo', valor: 'stock' }).ok).toBe(false);
    expect(invariantes(p)).toEqual([]);
  });

  it('en el galpón entran las líneas que entran: para otra hay que ampliarlo', () => {
    const p = fabrica('electrodomesticos', 'ind-8', 'US');
    const e = p.empresas[0];
    const o = op(p);
    // Plata de sobra para probar solo el límite de espacio.
    mover(e.libro, p.semana, 'Aporte de prueba', 'caja', 'capital', 500_000_000);
    while (o.lineas.length < o.galpon.maxLineas) expect(fam(p, { tipo: 'linea', valor: 'manual' }).ok).toBe(true);
    expect(fam(p, { tipo: 'linea', valor: 'manual' }).ok).toBe(false);
    expect(fam(p, { tipo: 'linea', valor: 'cuantica' }).ok).toBe(false);
    const max = o.galpon.maxLineas;
    expect(fam(p, { tipo: 'galpon' }).ok).toBe(true);
    expect(o.galpon.maxLineas).toBeGreaterThan(max);
    // Mientras se amplía no entra otra.
    expect(fam(p, { tipo: 'linea', valor: 'manual' }).ok).toBe(false);
    expect(invariantes(p)).toEqual([]);
    expect(empresasActivas(p).length).toBe(1);
  });
});
