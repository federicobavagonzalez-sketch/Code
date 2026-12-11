// Mecánicas propias de la biotecnología: candidatos que pasan por etapas con su probabilidad, licencias con
// farmacéuticas (pago al firmar, parte de la universidad), lo que piden los fondos en cada ronda, la valuación
// que paga menos lo que está lejos del mercado, la recepción incierta al lanzar y el tope de precio que cubren
// los seguros.

import { describe, expect, it } from 'vitest';
import { RUBRO_MEDICAMENTOS } from '../../src/datos/rubros/medicamentos';
import { mover } from '../../src/motor/contabilidad/libro';
import { aUSD, deUSD } from '../../src/motor/contexto';
import { familiaDe } from '../../src/motor/familias';
import {
  ACOGIDA_MEDIA,
  armarOferta,
  etapaDe,
  etapasDe,
  factorTopePrecio,
  parteFondos,
  probabilidad,
  propio,
  sortearAcogida,
  techoUnidades,
  valorPipeline,
  ventasRecurrentesAnuales,
} from '../../src/motor/familias/biotec';
import { evaluarEtapa } from '../../src/motor/financiamiento/rondas';
import { crearAzar } from '../../src/motor/nucleo/azar';
import { aplicarEnEstado, nuevaPartida, preverFundacion, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoBiotec, EstadoPartida, PaisId, RubroId } from '../../src/motor/tipos';
import { configEmpresa, invariantes } from '../ayudas';

function biotec(rubro: RubroId, semilla: string, pais: PaisId = 'US', capitalUSD = 0): EstadoPartida {
  const p = nuevaPartida({ semilla, nombre: 'Sam Prueba', pais, trasfondo: 'investigador' });
  const r = aplicarEnEstado(p, { tipo: 'fundarEmpresa', config: configEmpresa(p, rubro, 0.9, { amigos: { monto: Math.floor(p.fundador.amigosFamiliaDisponible * p.mundo.paises[pais].indicePrecios * 0.5), fraccion: 0.2 } }) });
  if (!r.ok) throw new Error(`No se pudo fundar: ${r.mensaje}`);
  // Plata de afuera para mirar la mecánica sin que se acabe la caja (como si hubiera entrado una ronda).
  if (capitalUSD > 0) mover(p.empresas[0].libro, p.semana, 'Capital de prueba', 'caja', 'capital', deUSD(p, pais, capitalUSD));
  return p;
}

const op = (p: EstadoPartida) => p.empresas[0].operacion as EstadoBiotec;
const fam = (p: EstadoPartida, accion: Record<string, unknown>) => aplicarEnEstado(p, { tipo: 'familia', empresaId: p.empresas[0].id, accion });

describe('biotecnología', () => {
  it('se puede fundar desde la Argentina y desde EE. UU. con los ahorros de alguien que investiga', () => {
    for (const rubro of ['medicamentos', 'dispositivos'] as RubroId[]) {
      for (const pais of ['AR', 'US'] as PaisId[]) {
        const p = nuevaPartida({ semilla: `bio-f-${rubro}-${pais}`, nombre: 'Sam Prueba', pais, trasfondo: 'investigador' });
        const cfg = configEmpresa(p, rubro, 0.7, { amigos: { monto: Math.floor(p.fundador.amigosFamiliaDisponible * p.mundo.paises[pais].indicePrecios * 0.5), fraccion: 0.2 } });
        const prev = preverFundacion(p, cfg);
        expect(prev.ok, `${rubro} ${pais}: ${prev.ok ? '' : prev.motivo}`).toBe(true);
        // Alcanza para unos meses (después hay que conseguir plata de afuera), no para años.
        if (prev.ok) {
          expect(prev.semanasDeCaja).toBeGreaterThan(6);
          expect(prev.semanasDeCaja).toBeLessThan(60);
        }
      }
    }
  });

  it('un candidato avanza su etapa, gasta lo que cuesta y se resuelve con su probabilidad', () => {
    const p = biotec('medicamentos', 'bio-1', 'US', 20_000_000);
    const e = p.empresas[0];
    const o = op(p);
    aplicarEnEstado(p, { tipo: 'area', empresaId: e.id, area: 'investigacion', objetivo: 5 });
    const c = o.candidatos[0];
    expect(c.estado).toBe('activo');
    expect(etapaDe(e, c)?.id).toBe('descubrimiento');
    const costo = c.costoEtapa;
    const pr = probabilidad(p, e, c).valor;
    expect(pr).toBeGreaterThan(0);
    expect(pr).toBeLessThan(1);
    let semanas = 0;
    let maxGastado = 0;
    while (c.resultados.length === 0 && semanas < 200) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
      if (c.resultados.length === 0) maxGastado = Math.max(maxGastado, c.gastado);
      semanas++;
    }
    expect(c.resultados.length).toBe(1);
    // Lo externo de la etapa se fue pagando con el avance: al resolverse ya estaba casi todo gastado, y nunca de más.
    expect(maxGastado).toBeGreaterThan(costo * 0.85);
    expect(maxGastado).toBeLessThanOrEqual(costo);
    if (c.resultados[0].exito) expect(c.etapa).toBe(1);
    else expect(c.estado).toBe('fracasado');
  });

  it('en muchas semillas, la parte que pasa cada etapa se parece a su probabilidad', () => {
    let pasaron = 0;
    let esperado = 0;
    const n = 40;
    for (let i = 0; i < n; i++) {
      const p = biotec('dispositivos', `bio-pr-${i}`, 'US', 5_000_000);
      const e = p.empresas[0];
      aplicarEnEstado(p, { tipo: 'area', empresaId: e.id, area: 'investigacion', objetivo: 5 });
      const c = op(p).candidatos[0];
      esperado += probabilidad(p, e, c).valor;
      for (let s = 0; s < 120 && c.resultados.length === 0; s++) semanaEnEstado(p);
      if (c.resultados[0]?.exito) pasaron++;
    }
    expect(Math.abs(pasaron - esperado)).toBeLessThan(n * 0.2);
  });

  it('una licencia paga al firmar (a cuatro semanas), la universidad se queda con su parte y el socio paga lo que sigue', () => {
    const p = biotec('medicamentos', 'bio-2', 'US', 2_000_000);
    const e = p.empresas[0];
    const o = op(p);
    const c = o.candidatos[0];
    // Una oferta armada como las que llegan solas (se repite hasta que salga una licencia).
    const az = crearAzar('bio-2-oferta');
    let x = armarOferta(p, e, c, az);
    for (let i = 0; i < 30 && x?.tipo !== 'licencia'; i++) x = armarOferta(p, e, c, az);
    expect(x?.tipo).toBe('licencia');
    if (!x) return;
    o.ofertas.push(x);
    const porCobrar0 = e.libro.saldos.cuentasPorCobrar;
    const r = fam(p, { tipo: 'aceptarOferta', ofertaId: x.id });
    expect(r.ok, r.mensaje).toBe(true);
    expect(c.acuerdo?.tipo).toBe('licencia');
    expect(e.libro.saldos.cuentasPorCobrar - porCobrar0).toBe(x.inicial);
    expect(o.ofertas.some((y) => y.candidatoId === c.id)).toBe(false);
    // Viene de la universidad: se lleva su parte del pago.
    expect(c.universidad).toBe(true);
    const caja0 = e.libro.saldos.caja;
    for (let i = 0; i < 6; i++) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
    }
    // Entró el pago (menos lo de la universidad y lo que se gastó en esas semanas) y la etapa ya no la paga la empresa.
    expect(e.libro.saldos.caja - caja0).toBeGreaterThan(x.inicial * (1 - RUBRO_MEDICAMENTOS.universidad.parteLicencias) * 0.5);
    expect(propio(c)).toBe(false);
    // No se puede volver a aceptar ni abandonar algo licenciado.
    expect(fam(p, { tipo: 'aceptarOferta', ofertaId: x.id }).ok).toBe(false);
    expect(fam(p, { tipo: 'abandonar', candidatoId: c.id }).ok).toBe(false);
  });

  it('los fondos piden un candidato más avanzado en cada ronda', () => {
    const p = biotec('medicamentos', 'bio-3', 'US');
    const e = p.empresas[0];
    expect(evaluarEtapa(p, e, 'preseed').cumple).toBe(true);
    const a = evaluarEtapa(p, e, 'serieA');
    expect(a.cumple).toBe(false);
    expect(a.faltan.join(' ')).toMatch(/Tener un candidato que haya llegado al menos a/);
  });

  it('la valuación paga menos lo que está lejos del mercado, y más al avanzar', () => {
    const p = biotec('medicamentos', 'bio-4', 'US', 1_000_000);
    const e = p.empresas[0];
    const c = op(p).candidatos[0];
    const parte0 = parteFondos(e);
    expect(parte0).toBeCloseTo(0.3, 5);
    const v0 = familiaDe(e).valuar(p, e).valor;
    expect(v0).toBeLessThan(valorPipeline(p, e) + e.libro.saldos.caja);
    // Si el candidato estuviera en la fase III, los fondos pagarían una parte mucho mayor.
    const fase3 = etapasDe(e, c).findIndex((d) => d.id === 'fase3');
    c.etapa = fase3;
    expect(parteFondos(e)).toBeGreaterThan(0.7);
    expect(parteFondos(e)).toBeLessThanOrEqual(1);
  });

  it('puede valer miles de millones sin vender nada, y caer casi a cero si el ensayo sale mal', () => {
    // Lo que pide la lista de control del diseño: el valor de una biotecnológica es lo que se espera de sus candidatos.
    const p = biotec('medicamentos', 'bio-valor', 'US', 1_000_000);
    const e = p.empresas[0];
    const c = op(p).candidatos[0];
    c.indicacion = 'alzheimer';
    c.etapa = etapasDe(e, c).findIndex((d) => d.id === 'fase3');
    const antes = aUSD(p, 'US', familiaDe(e).valuar(p, e).valor);
    expect(e.libro.saldos.ventas ?? 0).toBe(0);
    expect(antes).toBeGreaterThan(1_000_000_000);
    // La fase III sale mal: queda la caja y poco más.
    c.estado = 'fracasado';
    const despues = aUSD(p, 'US', familiaDe(e).valuar(p, e).valor);
    expect(despues).toBeLessThan(antes * 0.01);
    expect(despues).toBeLessThan(5_000_000);
  });

  it('al lanzar, la recepción de los médicos es incierta: muchas veces menos de lo esperado, a veces mucho más', () => {
    const az = crearAzar('acogida');
    const xs = Array.from({ length: 4000 }, () => sortearAcogida(az));
    const media = xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(Math.abs(media - ACOGIDA_MEDIA)).toBeLessThan(0.04);
    const ordenados = [...xs].sort((a, b) => a - b);
    expect(ordenados[Math.floor(xs.length / 2)]).toBeLessThan(media);
    expect(xs.filter((x) => x < 0.3).length / xs.length).toBeGreaterThan(0.08);
    expect(xs.filter((x) => x > 1).length / xs.length).toBeGreaterThan(0.03);
    // Y multiplica el techo de ventas (antes de saberse, se usa el promedio).
    const p = biotec('dispositivos', 'bio-5', 'US');
    const e = p.empresas[0];
    const c = op(p).candidatos[0];
    const t0 = techoUnidades(e, c, 'US');
    c.acogida = 1;
    expect(techoUnidades(e, c, 'US') / t0).toBeCloseTo(1 / ACOGIDA_MEDIA, 5);
  });

  it('por encima de 1,25 veces el precio de referencia, los seguros y los hospitales lo dejan de cubrir', () => {
    expect(factorTopePrecio(0.8)).toBe(1);
    expect(factorTopePrecio(1.25)).toBe(1);
    expect(factorTopePrecio(1.5)).toBeLessThan(0.4);
    expect(factorTopePrecio(1.8)).toBeLessThan(0.15);
  });

  it('un pago único de licencia no se cuenta como ventas que se repiten', () => {
    const p = biotec('medicamentos', 'bio-6', 'US');
    const e = p.empresas[0];
    const o = op(p);
    o.meses.push({ investigacion: 0, ventas: 0, licencias: 50_000_000_00, regalias: 0, unidades: 0, descartables: 0 });
    expect(ventasRecurrentesAnuales(e)).toBe(0);
    o.meses.push({ investigacion: 0, ventas: 1_000_00, licencias: 0, regalias: 200_00, unidades: 0, descartables: 0 });
    expect(ventasRecurrentesAnuales(e)).toBe(Math.round(((1_000_00 + 200_00) * 12) / 2));
  });

  it('acciones inválidas se rechazan', () => {
    const p = biotec('medicamentos', 'bio-7', 'US', 1_000_000);
    const c = op(p).candidatos[0];
    expect(fam(p, { tipo: 'diseno', candidatoId: c.id, diseno: 'gigante' }).ok).toBe(false);
    expect(fam(p, { tipo: 'precio', candidatoId: c.id, pais: 'US', precio: -5 }).ok).toBe(false);
    expect(fam(p, { tipo: 'precio', candidatoId: c.id, pais: 'BR', precio: 5 }).ok).toBe(false);
    expect(fam(p, { tipo: 'pedirAprobacion', candidatoId: c.id, pais: 'AR' }).ok).toBe(false);
    expect(fam(p, { tipo: 'laboratorio', id: 'incubadora' }).ok).toBe(false);
    expect(fam(p, { tipo: 'aceptarOferta', ofertaId: 'no-existe' }).ok).toBe(false);
    expect(fam(p, { tipo: 'enfoque', enfoque: 'inventado' }).ok).toBe(false);
    expect(fam(p, { tipo: 'reanudar', candidatoId: c.id }).ok).toBe(false);
    // Pausar y retomar sí.
    expect(fam(p, { tipo: 'pausar', candidatoId: c.id }).ok).toBe(true);
    expect(fam(p, { tipo: 'reanudar', candidatoId: c.id }).ok).toBe(true);
  });

  it('en la incubadora no entran más científicos que los puestos', () => {
    const p = biotec('medicamentos', 'bio-8', 'US', 5_000_000);
    const e = p.empresas[0];
    aplicarEnEstado(p, { tipo: 'area', empresaId: e.id, area: 'investigacion', objetivo: 40 });
    const inv = e.equipo.areas.find((a) => a.id === 'investigacion')!;
    expect(inv.objetivo).toBeLessThanOrEqual(op(p).laboratorio.maxCientificos);
  });
});
