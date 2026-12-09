// Levantar plata: el proceso completo (reuniones, term sheets, negociación, due diligence y cierre),
// la deuda para startups, las aceleradoras, el crowdfunding, el puente y el cambio de sociedad.

import { describe, expect, it } from 'vitest';
import { descuadre } from '../../src/motor/contabilidad/libro';
import { deUSD, empresasActivas } from '../../src/motor/contexto';
import { areaDelFundador } from '../../src/motor/empresa/equipo';
import { totalAcciones } from '../../src/motor/empresa/accionistas';
import { cerrarRonda, encajeInversor, evaluarEtapa, metricasInversor, negociarTermSheet } from '../../src/motor/financiamiento/rondas';
import { ofertaDeudaVenture } from '../../src/motor/financiamiento/fuentes';
import { INVERSORES } from '../../src/datos/inversores';
import { aplicarEnEstado, nuevaPartida, semanaEnEstado, type Accion } from '../../src/motor/simulacion';
import type { Empresa, EstadoPartida, PaisId, RubroId, TermSheet } from '../../src/motor/tipos';
import { AzarBot, fundar, mensual, PERFILES, responderEventos, type Bot } from '../bots/estrategias';
import { invariantes } from '../ayudas';

/** Juega un bot sensato durante unas semanas (para tener una empresa con números reales). */
function jugada(rubro: RubroId, pais: PaisId, semilla: string, semanas: number, perfil = 'agresivo'): { p: EstadoPartida; e: Empresa; bot: Bot } {
  const trasfondo = rubro === 'saas' ? 'tecnologica' : rubro === 'climatizacion' ? 'tecnico' : 'gastronomico';
  const p = nuevaPartida({ semilla, nombre: 'Sam Prueba', pais, trasfondo });
  const bot: Bot = { perfil: PERFILES.find((x) => x.nombre === perfil)!, rubro, az: new AzarBot(semilla), meses: 0, rechazos: [] };
  if (!fundar(p, bot, pais)) throw new Error('No pudo fundar');
  avanzarBot(p, bot, semanas);
  const e = empresasActivas(p)[0];
  if (!e) throw new Error('La empresa no sobrevivió');
  return { p, e, bot };
}

function avanzarBot(p: EstadoPartida, bot: Bot, semanas: number): void {
  let meses = -1;
  for (let s = 0; s < semanas; s++) {
    semanaEnEstado(p);
    responderEventos(p, bot);
    const e = empresasActivas(p)[0];
    if (e && e.historial.length !== meses) {
      meses = e.historial.length;
      mensual(p, bot);
    }
  }
}

function fin(e: Empresa) {
  return e.financiamiento;
}

function accion(e: Empresa, a: Extract<Accion, { tipo: 'financiamiento' }>['accion']): Accion {
  return { tipo: 'financiamiento', empresaId: e.id, accion: a };
}

/** Avanza semana a semana hasta que haya un term sheet abierto o la ronda termine. */
function esperarOferta(p: EstadoPartida, e: Empresa, max = 24): TermSheet | null {
  for (let i = 0; i < max; i++) {
    semanaEnEstado(p);
    const ts = fin(e).termSheets.find((t) => t.estado === 'ofrecido');
    if (ts) return ts;
    if (!fin(e).proceso) return null;
  }
  return null;
}

function sinProblemas(p: EstadoPartida): void {
  expect(invariantes(p)).toEqual([]);
  for (const x of p.empresas) expect(descuadre(x.libro)).toBe(0);
}

describe('lo que miran los inversores', () => {
  it('cada etapa tiene puntaje entre 0 y 1, valuación positiva y explicación', () => {
    const { p, e } = jugada('saas', 'US', 'mira', 80);
    const m = metricasInversor(p, e);
    expect(m.productoLanzado).toBe(true);
    for (const etapa of ['preseed', 'seed', 'serieA'] as const) {
      const ev = evaluarEtapa(p, e, etapa, m);
      expect(ev.puntaje).toBeGreaterThanOrEqual(0);
      expect(ev.puntaje).toBeLessThanOrEqual(1);
      expect(ev.preMoney).toBeGreaterThan(0);
      expect(ev.montoMax).toBeGreaterThan(ev.montoMin);
      expect(ev.pasos.length).toBeGreaterThan(3);
    }
    // Una Serie A pide US$ 1M de ARR: una empresa de un año y medio no llega.
    expect(evaluarEtapa(p, e, 'serieA', m).cumple).toBe(false);
  });

  it('maquillar los números mejora la primera impresión', () => {
    const { p, e } = jugada('saas', 'US', 'maquilla', 80);
    const sinCorp = aplicarEnEstado(p, accion(e, { tipo: 'iniciarRonda', etapa: 'seed', instrumento: 'safe', monto: deUSD(p, 'US', 1_500_000), presentacion: 'honesta' }));
    expect(sinCorp.ok).toBe(false);
    expect(sinCorp.mensaje).toMatch(/sociedad apta/);
    e.sociedad = 'ccorp';
    const m = metricasInversor(p, e);
    const honesta = evaluarEtapa(p, e, 'seed', m).puntaje;
    const aplicada = aplicarEnEstado(p, accion(e, { tipo: 'iniciarRonda', etapa: 'seed', instrumento: 'safe', monto: deUSD(p, 'US', 1_500_000), presentacion: 'maquillada' }));
    expect(aplicada.ok).toBe(true);
    const mostrado = fin(e).proceso!.mostrado;
    expect(mostrado.arrUSD).toBeGreaterThan(m.arrUSD);
    expect(honesta).toBeLessThan(1);
  });

  it('un fondo de EE. UU. pide Delaware para invertir en Argentina', () => {
    const { p, e } = jugada('saas', 'AR', 'delaware', 40);
    const fondo = INVERSORES.find((x) => x.id === 'vc-us-redfern')!;
    const monto = deUSD(p, 'AR', fondo.chequeUSD[0] * 2);
    const antes = encajeInversor(p, e, fondo, 'serieA', monto, 0.5);
    expect(antes.encaja).toBe(false);
    expect(antes.motivo).toMatch(/Delaware/);
    const r = aplicarEnEstado(p, accion(e, { tipo: 'sociedad', sociedad: 'sa', delaware: true }));
    expect(r.ok).toBe(true);
    for (let i = 0; i < 9; i++) semanaEnEstado(p);
    expect(e.delaware).toBe(true);
    expect(e.sociedad).toBe('sa');
    expect(encajeInversor(p, e, fondo, 'serieA', monto, 0.5).encaja).toBe(true);
    sinProblemas(p);
  });
});

describe('levantar una ronda paso a paso', () => {
  it('pre-seed con SAFE: reuniones, oferta, aceptar, cerrar; la plata entra y el balance cierra', () => {
    let cerradas = 0;
    for (const semilla of ['safe-1', 'safe-2', 'safe-3', 'safe-4']) {
      const { p, e } = jugada('saas', 'US', semilla, 70);
      const monto = deUSD(p, 'US', 600_000);
      const r = aplicarEnEstado(p, accion(e, { tipo: 'iniciarRonda', etapa: 'preseed', instrumento: 'safe', monto, presentacion: 'honesta' }));
      expect(r.ok).toBe(true);
      expect(fin(e).proceso!.contactos.length).toBeGreaterThan(0);
      const ts = esperarOferta(p, e);
      sinProblemas(p);
      if (!ts) {
        expect(fin(e).rondaFallida).toBe(p.semana - 1);
        continue;
      }
      const caja = e.libro.saldos.caja;
      const ok = aplicarEnEstado(p, accion(e, { tipo: 'aceptar', termSheetId: ts.id }));
      expect(ok.ok).toBe(true);
      expect(ts.estado).toBe('diligencia');
      for (let i = 0; i < 3 && ts.estado === 'diligencia'; i++) semanaEnEstado(p);
      if (ts.estado !== 'cerrado') continue;
      cerradas++;
      expect(fin(e).convertibles.length).toBeGreaterThan(0);
      const entro = fin(e).convertibles.reduce((s, c) => s + c.monto, 0);
      expect(entro).toBe(ts.monto);
      expect(e.libro.saldos.caja).toBeGreaterThan(caja);
      expect(fin(e).proceso).toBeNull();
      sinProblemas(p);
    }
    expect(cerradas).toBeGreaterThan(0);
  });

  it('una ronda con precio arma la serie, el directorio, el vesting y el plan', () => {
    const { p, e } = jugada('saas', 'US', 'precio', 80);
    const lider = INVERSORES.find((x) => x.id === 'semilla-us-larkspur')!;
    const pre = deUSD(p, 'US', 8_000_000);
    const monto = deUSD(p, 'US', 2_000_000);
    const ts: TermSheet = {
      id: 'ts-a-mano', inversorId: lider.id, etapa: 'seed', instrumento: 'acciones', monto, preMoney: pre, descuento: 0, tasaAnual: 0, pool: 0.1,
      preferencia: 1, participativa: false, antidilucion: 'promedio', asientos: 1, independiente: false, vetos: true, proRata: true, vestingFundador: true,
      secundaria: 0, senior: false, dragAlong: true, poolAntes: true, vence: p.semana + 2, estado: 'diligencia', negociaciones: 0, finDiligencia: p.semana,
      coinversores: [], pasos: [], presentacion: 'honesta', mostrado: {}, puntaje: 0.6,
    };
    fin(e).termSheets.push(ts);
    const caja = e.libro.saldos.caja;
    const totalAntes = totalAcciones(e);
    const sucesos = cerrarRonda(p, e, ts);
    expect(sucesos[0].titulo).toMatch(/Seed/);
    const serie = fin(e).series[fin(e).series.length - 1];
    expect(serie.nombre).toBe('Seed');
    expect(serie.inversorLider).toBe(lider.id);
    expect(serie.proRata).toBe(true);
    // Entra la plata menos abogados y auditoría.
    expect(e.libro.saldos.caja).toBeLessThan(caja + monto);
    expect(e.libro.saldos.caja).toBeGreaterThan(caja + monto * 0.95);
    expect(totalAcciones(e)).toBeGreaterThan(totalAntes);
    // Directorio: vos, alguien por los comunes y un director del fondo.
    const roles = fin(e).directorio.directores.map((d) => d.rol).sort();
    expect(roles).toEqual(['comunes', 'fundador', 'inversor']);
    expect(fin(e).vestingFundador).not.toBeNull();
    expect(fin(e).directorio.plan?.metrica).toBe('arrUSD');
    expect(fin(e).marca?.postMoney).toBe(pre + monto);
    // El fundador queda con menos de lo que tenía.
    const fundador = fin(e).accionistas.find((a) => a.tipo === 'fundador')!;
    expect(fundador.acciones / totalAcciones(e)).toBeLessThan(fundador.acciones / totalAntes);
    sinProblemas(p);
    // Deuda para startups: ahora sí, hasta 30% de la ronda, con warrants.
    const of = ofertaDeudaVenture(p, e);
    if (of.disponible) {
      const accionesAntes = totalAcciones(e);
      const r = aplicarEnEstado(p, accion(e, { tipo: 'deudaVenture', monto: Math.min(of.maximo, monto * 0.2) }));
      expect(r.ok).toBe(true);
      expect(fin(e).prestamos.some((x) => x.tipo === 'venture')).toBe(true);
      expect(totalAcciones(e)).toBeGreaterThan(accionesAntes);
      sinProblemas(p);
    } else {
      expect(of.motivo).toMatch(/caja/);
    }
  });

  it('negociar: un pedido chico con buena palanca se acepta; uno desmedido no', () => {
    const { p, e } = jugada('saas', 'US', 'negocia', 80);
    const base = (id: string): TermSheet => ({
      id, inversorId: 'semilla-us-bramblewood', etapa: 'seed', instrumento: 'acciones', monto: deUSD(p, 'US', 2_000_000), preMoney: deUSD(p, 'US', 8_000_000),
      descuento: 0, tasaAnual: 0, pool: 0.12, preferencia: 1, participativa: false, antidilucion: 'promedio', asientos: 1, independiente: false, vetos: true,
      proRata: true, vestingFundador: true, secundaria: 0, senior: false, dragAlong: true, poolAntes: true, vence: p.semana + 2, estado: 'ofrecido',
      negociaciones: 0, finDiligencia: null, coinversores: [], pasos: [], presentacion: 'honesta', mostrado: {}, puntaje: 0.8,
    });
    const a = base('ts-1');
    const b = base('ts-2');
    fin(e).termSheets.push(a, b);
    const pre = a.preMoney;
    const r1 = negociarTermSheet(p, e, a.id, { preMoney: Math.round(pre * 1.04) });
    expect(r1.ok).toBe(true);
    expect(a.preMoney).toBe(Math.round(pre * 1.04));
    const r2 = negociarTermSheet(p, e, b.id, { preMoney: pre * 3, vestingFundador: false, asientos: 0, pool: 0 });
    expect(r2.ok).toBe(true);
    expect(b.preMoney < pre * 3 || b.estado === 'retirado').toBe(true);
    // Después de tres vueltas, es tomalo o dejalo.
    a.negociaciones = 3;
    expect(negociarTermSheet(p, e, a.id, { preMoney: pre * 1.01 }).ok).toBe(false);
  });

  it('la misma partida con las mismas decisiones da lo mismo (semilla)', () => {
    const correr = () => {
      const { p, e } = jugada('saas', 'US', 'repite', 70);
      aplicarEnEstado(p, accion(e, { tipo: 'iniciarRonda', etapa: 'preseed', instrumento: 'safe', monto: deUSD(p, 'US', 500_000), presentacion: 'optimista' }));
      for (let i = 0; i < 12; i++) {
        semanaEnEstado(p);
        const ts = fin(e).termSheets.find((t) => t.estado === 'ofrecido');
        if (ts) aplicarEnEstado(p, accion(e, { tipo: 'aceptar', termSheetId: ts.id }));
      }
      return JSON.stringify(p);
    };
    expect(correr()).toBe(correr());
  });

  it('maquillar se descubre casi siempre en la due diligence', () => {
    let descubiertos = 0;
    let revisados = 0;
    for (const semilla of ['mq-1', 'mq-2', 'mq-3', 'mq-4', 'mq-5', 'mq-6']) {
      const { p, e } = jugada('saas', 'US', semilla, 70);
      aplicarEnEstado(p, accion(e, { tipo: 'iniciarRonda', etapa: 'preseed', instrumento: 'acciones', monto: deUSD(p, 'US', 700_000), presentacion: 'maquillada' }));
      const ts = esperarOferta(p, e);
      if (!ts) continue;
      const rep = p.fundador.reputacion;
      aplicarEnEstado(p, accion(e, { tipo: 'aceptar', termSheetId: ts.id }));
      for (let i = 0; i < 4 && ts.estado === 'diligencia'; i++) semanaEnEstado(p);
      revisados++;
      if (p.fundador.reputacion < rep - 5) descubiertos++;
      sinProblemas(p);
    }
    expect(revisados).toBeGreaterThan(0);
    expect(descubiertos).toBeGreaterThan(0);
  });
});

describe('otras fuentes', () => {
  it('aceleradora: postulación, respuesta y, si entrás, un SAFE con tope', () => {
    let respuestas = 0;
    for (const semilla of ['acel-1', 'acel-2', 'acel-3']) {
      const { p, e } = jugada('saas', 'AR', semilla, 30);
      const r = aplicarEnEstado(p, accion(e, { tipo: 'postular', programaId: 'acel-ar-rampa' }));
      expect(r.ok).toBe(true);
      expect(aplicarEnEstado(p, accion(e, { tipo: 'postular', programaId: 'acel-ar-rampa' })).ok).toBe(false);
      for (let i = 0; i < 5; i++) semanaEnEstado(p);
      const post = fin(e).postulaciones[0];
      expect(post.estado).not.toBe('esperando');
      respuestas++;
      if (post.estado === 'enCurso') {
        const safe = fin(e).convertibles.find((c) => c.inversorId === 'acel-ar-rampa')!;
        expect(safe.tope).toBe(Math.round(safe.monto / 0.07));
        const contactos = p.fundador.contactos.inversores;
        for (let i = 0; i < 14; i++) semanaEnEstado(p);
        expect(fin(e).postulaciones[0].estado).toBe('terminado');
        expect(p.fundador.contactos.inversores).toBeGreaterThan(contactos);
        expect(fin(e).impulsoHasta).toBeGreaterThan(p.semana);
      }
      sinProblemas(p);
    }
    expect(respuestas).toBe(3);
  });

  it('crowdfunding: o se llega al mínimo y entran acciones ordinarias, o no se cobra nada', () => {
    for (const semilla of ['crowd-1', 'crowd-2']) {
      const { p, e } = jugada('saas', 'US', semilla, 90);
      const accionesAntes = totalAcciones(e);
      const r = aplicarEnEstado(p, accion(e, { tipo: 'crowdfunding', plataformaId: 'crowd-us-commonfold', meta: deUSD(p, 'US', 150_000), fraccion: 0.05 }));
      expect(r.ok).toBe(true);
      for (let i = 0; i < 7; i++) semanaEnEstado(p);
      expect(fin(e).campania).toBeNull();
      const ronda = fin(e).rondas.find((x) => x.tipo === 'crowdfunding');
      if (ronda) expect(totalAcciones(e)).toBeGreaterThan(accionesAntes);
      else expect(totalAcciones(e)).toBe(accionesAntes);
      sinProblemas(p);
    }
  });

  it('sin ronda con fondos no hay deuda para startups ni puente', () => {
    const { p, e } = jugada('saas', 'US', 'sin-fondos', 40);
    expect(ofertaDeudaVenture(p, e).disponible).toBe(false);
    expect(aplicarEnEstado(p, accion(e, { tipo: 'puente', monto: deUSD(p, 'US', 100_000) })).ok).toBe(false);
  });

  it('levantando plata rendís la mitad en la operación', () => {
    const { p, e } = jugada('saas', 'US', 'distrae', 40);
    e.politicas.fundadorEnOperacion = true;
    const antes = areaDelFundador(p, e)!.rendimiento;
    aplicarEnEstado(p, accion(e, { tipo: 'iniciarRonda', etapa: 'preseed', instrumento: 'safe', monto: deUSD(p, 'US', 500_000), presentacion: 'honesta' }));
    expect(fin(e).proceso).not.toBeNull();
    expect(areaDelFundador(p, e)!.rendimiento).toBeCloseTo(antes / 2, 6);
  });
});
