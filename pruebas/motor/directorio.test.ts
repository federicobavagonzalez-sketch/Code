// El directorio: la reunión de cada trimestre, la advertencia, la votación para echarte, los vetos
// de los inversores y la empresa que sigue sin vos (crece, se diluye, quiebra o se vende).

import { describe, expect, it } from 'vitest';
import { descuadre } from '../../src/motor/contabilidad/libro';
import { deUSD } from '../../src/motor/contexto';
import { cerrarRonda } from '../../src/motor/financiamiento/rondas';
import { aprobacion, despedirFundador, mesExterna, venderSinVos, votacionDespido } from '../../src/motor/financiamiento/directorio';
import { waterfall } from '../../src/motor/financiamiento/waterfall';
import { PAISES } from '../../src/datos/paises';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import type { Empresa, EstadoPartida } from '../../src/motor/tipos';
import { configEmpresa, invariantes } from '../ayudas';
import { jugada, termSheetSeed } from './ayudas-rondas';

function sinProblemas(p: EstadoPartida): void {
  expect(invariantes(p)).toEqual([]);
  for (const x of p.empresas) expect(descuadre(x.libro)).toBe(0);
}

/** Una SaaS de EE. UU. con una seed con precio cerrada: hay directorio, vetos y vesting. */
function conDirectorio(semilla: string): { p: EstadoPartida; e: Empresa } {
  const { p, e } = jugada('saas', 'US', semilla, 80);
  const ts = termSheetSeed(p, e);
  e.financiamiento.termSheets.push(ts);
  cerrarRonda(p, e, ts);
  return { p, e };
}

/** Avanza hasta la próxima reunión de directorio (o hasta max semanas). */
function hastaReunion(p: EstadoPartida, e: Empresa, max = 14): void {
  const actas = e.financiamiento.directorio.actas.length;
  for (let i = 0; i < max && e.financiamiento.directorio.actas.length === actas && e.estado === 'operando'; i++) semanaEnEstado(p);
}

describe('directorio', () => {
  it('se reúne cada trimestre: cobra lo suyo, mueve la confianza y deja un acta con sus motivos', () => {
    const { p, e } = conDirectorio('reunion');
    const dir = e.financiamiento.directorio;
    expect(dir.confianza).toBe(70);
    hastaReunion(p, e);
    expect(dir.actas.length).toBe(1);
    const acta = dir.actas[0];
    expect(acta.pasos?.some((x) => /Confianza en vos/.test(x))).toBe(true);
    expect(acta.pasos?.some((x) => /liderazgo/.test(x))).toBe(true);
    expect(acta.confianza).toBe(dir.confianza);
    expect(p.noticias.some((n) => /Reunión de directorio/.test(n.titulo))).toBe(true);
    sinProblemas(p);
  });

  it('sin directores externos no hay reuniones', () => {
    const { p, e } = jugada('saas', 'US', 'sin-directorio', 80);
    for (let i = 0; i < 14; i++) semanaEnEstado(p);
    expect(e.financiamiento.directorio.actas.length).toBe(0);
  });

  it('con la confianza baja te advierte, con 3 opciones; si no contestás, defendés tu plan', () => {
    const { p, e } = conDirectorio('advertencia');
    const dir = e.financiamiento.directorio;
    dir.confianza = 30;
    hastaReunion(p, e);
    expect(dir.advertencias).toBe(1);
    const ev = p.pendientes.find((x) => x.defId === 'directorio.advertencia');
    expect(ev).toBeDefined();
    expect(ev!.opciones.map((o) => o.id)).toEqual(['recorte', 'gerente', 'defender']);
    const antes = dir.confianza;
    for (let i = 0; i < 3; i++) semanaEnEstado(p);
    expect(p.pendientes.some((x) => x.defId === 'directorio.advertencia')).toBe(false);
    expect(Math.abs(dir.confianza - antes)).toBeGreaterThan(4);
    expect(p.noticias.some((n) => /No decidiste a tiempo: El directorio te advierte/.test(n.titulo))).toBe(true);
    sinProblemas(p);
  });

  it('prometer el recorte sube la confianza hoy, pero si no cumplís la próxima reunión cae fuerte', () => {
    const { p, e } = conDirectorio('recorte');
    const dir = e.financiamiento.directorio;
    dir.confianza = 30;
    hastaReunion(p, e);
    const ev = p.pendientes.find((x) => x.defId === 'directorio.advertencia')!;
    const antes = dir.confianza;
    const r = aplicarEnEstado(p, { tipo: 'responderEvento', eventoId: ev.id, opcionId: 'recorte' });
    expect(r.ok).toBe(true);
    expect(dir.confianza).toBeCloseTo(antes + 8, 5);
    expect(dir.compromiso).not.toBeNull();
    // En vez de recortar, gasta mucho más en marketing: no cumple.
    const canal = Object.keys(e.marketing.presupuestos)[0];
    aplicarEnEstado(p, { tipo: 'presupuestoMarketing', empresaId: e.id, canal, monto: deUSD(p, e.pais, 150_000) });
    dir.confianza = 50;
    hastaReunion(p, e);
    const acta = dir.actas[dir.actas.length - 1];
    expect(acta.pasos?.join('\n')).toMatch(/no lo hiciste/);
    expect(dir.compromiso).toBeNull();
  });

  it('la votación: con la mayoría de las comunes te salvás; si los inversores son mayoría, te echan', () => {
    const { p, e } = conDirectorio('votacion');
    const dir = e.financiamiento.directorio;
    dir.confianza = 20;
    // Vos, el director de los comunes y uno del fondo: 1 de 3 en contra.
    const v1 = votacionDespido(p, e);
    expect(v1.contra).toBe(1);
    expect(v1.echan).toBe(false);
    // Con dos fondos más en el directorio, pierden la paciencia.
    dir.directores.push({ id: 'd-extra1', nombre: 'Directora de otro fondo', rol: 'inversor', inversorId: 'semilla-us-larkspur', desde: p.semana });
    dir.directores.push({ id: 'd-extra2', nombre: 'Director independiente', rol: 'independiente', desde: p.semana });
    const v2 = votacionDespido(p, e);
    expect(v2.contra).toBe(3);
    expect(v2.echan).toBe(true);
    // Si la confianza es buena, nadie vota en contra.
    dir.confianza = 70;
    expect(votacionDespido(p, e).contra).toBe(0);
  });

  it('si ya te advirtieron y la confianza se derrumba, votan; con mayoría en contra, te echan', () => {
    const { p, e } = conDirectorio('despido');
    const dir = e.financiamiento.directorio;
    dir.directores.push({ id: 'd-extra1', nombre: 'Directora de otro fondo', rol: 'inversor', inversorId: 'semilla-us-larkspur', desde: p.semana });
    dir.directores.push({ id: 'd-extra2', nombre: 'Director independiente', rol: 'independiente', desde: p.semana });
    dir.confianza = 5;
    dir.advertencias = 1;
    const accionesAntes = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador')!.acciones;
    hastaReunion(p, e);
    expect(e.estado).toBe('sinVos');
    expect(e.externa).toBeDefined();
    expect(e.externa!.valor).toBeGreaterThan(0);
    expect(e.politicas.sueldoFundador).toBe(0);
    expect(e.motivoFin).toMatch(/echaron/);
    // Lo no ganado del vesting se recompra.
    expect(e.financiamiento.accionistas.find((a) => a.tipo === 'fundador')!.acciones).toBeLessThan(accionesAntes);
    expect(p.noticias.some((n) => /Te echaron/.test(n.titulo))).toBe(true);
    // Podés fundar otra empresa (si te alcanza la plata): ya no cuenta como la que manejás.
    const r = aplicarEnEstado(p, { tipo: 'fundarEmpresa', config: { ...configEmpresa(p, 'saas', 0.95), nombre: 'Segunda Prueba', sociedad: 'ccorp' } });
    expect(r.mensaje).not.toMatch(/una empresa a la vez/);
    sinProblemas(p);
  });

  it('si te salvan los votos, queda registrado y no te echan', () => {
    const { p, e } = conDirectorio('salvado');
    const dir = e.financiamiento.directorio;
    dir.confianza = 5;
    dir.advertencias = 1;
    hastaReunion(p, e);
    expect(e.estado).toBe('operando');
    expect(dir.advertencias).toBe(2);
    expect(p.noticias.some((n) => /no le alcanzaron los votos/.test(n.titulo))).toBe(true);
  });

  it('dar un paso al costado: cuesta la búsqueda del gerente y la empresa sigue sin vos', () => {
    const { p, e } = conDirectorio('paso-al-costado');
    const caja = e.libro.saldos.caja;
    const r = aplicarEnEstado(p, { tipo: 'financiamiento', empresaId: e.id, accion: { tipo: 'dejarGerencia' } });
    expect(r.ok).toBe(true);
    expect(e.estado).toBe('sinVos');
    expect(e.libro.saldos.caja).toBeLessThan(caja);
    expect(e.motivoFin).toMatch(/paso al costado/);
    sinProblemas(p);
  });

  it('los vetos: sin series con vetos no se pide permiso; con vetos, el directorio decide', () => {
    const { p, e } = jugada('saas', 'US', 'vetos', 80);
    expect(aprobacion(p, e, 'dividendos')).toBeNull();
    const ts = termSheetSeed(p, e);
    e.financiamiento.termSheets.push(ts);
    cerrarRonda(p, e, ts);
    const dir = e.financiamiento.directorio;
    // Una startup que pierde plata no reparte dividendos.
    dir.confianza = 90;
    expect(aprobacion(p, e, 'dividendos')?.aprobado).toBe(false);
    // Sueldo: hasta 10% más no pasa por el directorio; el doble, no se aprueba.
    const sueldo = Math.max(e.politicas.sueldoFundador, 100_000);
    expect(aprobacion(p, e, 'sueldo', { monto: Math.round(sueldo * 1.05), anterior: sueldo })).toBeNull();
    expect(aprobacion(p, e, 'sueldo', { monto: sueldo * 2, anterior: sueldo })?.aprobado).toBe(false);
    expect(aprobacion(p, e, 'sueldo', { monto: Math.round(sueldo * 1.3), anterior: sueldo })?.aprobado).toBe(true);
    // Emitir acciones: depende de la confianza.
    expect(aprobacion(p, e, 'acciones')?.aprobado).toBe(true);
    dir.confianza = 30;
    expect(aprobacion(p, e, 'acciones')?.aprobado).toBe(false);
    // Cerrar con la caja llena y buena confianza: no.
    dir.confianza = 70;
    expect(aprobacion(p, e, 'cierre')?.aprobado).toBe(false);
    const r = aplicarEnEstado(p, { tipo: 'cerrarEmpresa', empresaId: e.id });
    expect(r.ok).toBe(false);
    expect(e.estado).toBe('operando');
    // Un sueldo desmedido también se frena en la acción.
    const r2 = aplicarEnEstado(p, { tipo: 'sueldoFundador', empresaId: e.id, monto: sueldo * 3 });
    expect(r2.ok).toBe(false);
  });

  it('la empresa sin vos: 15 años mes a mes sin romper nada; termina vendida, quebrada o sigue', () => {
    for (const semilla of ['sinvos-1', 'sinvos-2', 'sinvos-3']) {
      const { p, e } = conDirectorio(semilla);
      despedirFundador(p, e, false, []);
      const cajaFundador = p.fundador.caja;
      for (let i = 0; i < 52 * 15 && e.estado === 'sinVos'; i++) {
        semanaEnEstado(p);
        expect(invariantes(p)).toEqual([]);
      }
      expect(['sinVos', 'vendida', 'quebrada']).toContain(e.estado);
      if (e.estado === 'sinVos') expect(e.externa!.historial.length).toBeGreaterThan(100);
      if (e.estado === 'vendida') expect(p.fundador.caja + p.fundador.ingresosAcumulados).toBeGreaterThan(cajaFundador);
    }
  });

  it('sin caja: si crece, entran inversores y te diluyen; si no, quiebra', () => {
    const { p, e } = conDirectorio('caja-externa');
    despedirFundador(p, e, false, []);
    const x = e.externa!;
    const series = e.financiamiento.series.length;
    const parte = () => {
      const fundador = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador')!.acciones;
      return fundador / e.financiamiento.accionistas.reduce((s, a) => s + a.acciones, 0);
    };
    const antes = parte();
    x.crecimiento = 0.9;
    x.margen = -0.5;
    x.caja = -1_000_000_00;
    mesExterna(p, e);
    expect(e.estado).toBe('sinVos');
    expect(e.financiamiento.series.length).toBe(series + 1);
    expect(x.caja).toBeGreaterThanOrEqual(0);
    expect(parte()).toBeLessThan(antes);
    // Ahora no crece y se queda sin caja.
    x.crecimiento = -0.3;
    x.margen = -0.5;
    x.caja = -1_000_000_00;
    const s = mesExterna(p, e);
    expect(e.estado).toBe('quebrada');
    expect(s[0].titulo).toMatch(/quebró/);
    sinProblemas(p);
  });

  it('si la venden, cobrás lo que dice el waterfall menos el impuesto a la ganancia de capital', () => {
    const { p, e } = conDirectorio('venta');
    despedirFundador(p, e, false, []);
    const precio = e.externa!.valor * 3;
    const w = waterfall(e, precio, p.semana);
    const aportado = e.financiamiento.accionistas.filter((a) => a.tipo === 'fundador').reduce((s, a) => s + a.aportado, 0);
    const impuesto = Math.round(Math.max(0, w.fundador - aportado) * PAISES.US.impuestos.gananciasCapital);
    const caja = p.fundador.caja;
    const s = venderSinVos(p, e, precio);
    expect(e.estado).toBe('vendida');
    expect(p.fundador.caja - caja).toBe(w.fundador - impuesto);
    expect(s[0].texto).toMatch(/drag-along/);
    expect(s[0].pasos?.length).toBeGreaterThan(0);
    sinProblemas(p);
  });
});
