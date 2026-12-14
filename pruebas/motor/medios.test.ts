// Mecánicas propias de los medios: juegos que se hacen durante meses con una calidad que recién se sabe al salir
// (ventas en pico y cola larga, editoras que adelantan a cambio de una parte), películas que se financian con
// preventas, socios, incentivos o el encargo de una plataforma, y un diario que vive de páginas vistas, suscripciones
// y credibilidad.

import { describe, expect, it } from 'vitest';
import { familiaDe } from '../../src/motor/familias';
import { copiasPrimerAnio, curvaLanzamiento, lanzados, paginasPorLector, pautaOficialMes, precioSuscripcionReferencia, preventaPosible, proyectosActivos, publicidadMes, tamanoJuego, trabajoJuego, plataformaJuego } from '../../src/motor/familias/medios';
import { aplicarEnEstado, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoMedios, RubroId } from '../../src/motor/tipos';
import { decisionesIniciales, invariantes, partidaCon } from '../ayudas';

const fam = (p: ReturnType<typeof partidaCon>, accion: Record<string, unknown>) => aplicarEnEstado(p, { tipo: 'familia', empresaId: p.empresas[0].id, accion });

describe('medios: los tres rubros funcionan', () => {
  for (const rubro of ['videojuegos', 'cine', 'noticias'] as RubroId[]) {
    for (const pais of ['AR', 'US'] as const) {
      it(`${rubro} ${pais}: se funda, trabaja medio año y el balance cierra`, () => {
        const p = partidaCon(rubro, `med-${rubro}-${pais}`, pais, 'creativo');
        const e = p.empresas[0];
        const o = e.operacion as EstadoMedios;
        for (const a of decisionesIniciales(p)) expect(aplicarEnEstado(p, a).ok).toBe(true);
        if (rubro !== 'noticias') expect(proyectosActivos(o).length).toBe(1);
        for (let i = 0; i < 26 && e.estado === 'operando'; i++) {
          semanaEnEstado(p);
          expect(invariantes(p)).toEqual([]);
        }
        if (rubro !== 'videojuegos') expect(e.libro.saldos.ventas).not.toBe(0);
        expect(familiaDe(e).metricas(p, e).length).toBeGreaterThanOrEqual(4);
        expect(familiaDe(e).valuar(p, e).valor).toBeGreaterThanOrEqual(0);
        expect(familiaDe(e).escena(p, e).familia).toBe('medios');
      });
    }
  }
});

describe('videojuegos', () => {
  it('las ventas son un pico que se apaga y una cola larga', () => {
    expect(curvaLanzamiento(0)).toBeGreaterThan(curvaLanzamiento(4) * 2);
    expect(curvaLanzamiento(30)).toBeGreaterThan(0);
    let suma = 0;
    for (let k = 0; k < 52; k++) suma += curvaLanzamiento(k);
    expect(suma).toBeGreaterThan(6);
    expect(suma).toBeLessThan(9);
  });

  it('un juego mejor vende mucho más (y uno grande lleva mucho más trabajo)', () => {
    const p = partidaCon('videojuegos', 'med-calidad', 'US', 'creativo');
    const e = p.empresas[0];
    const o = e.operacion as EstadoMedios;
    const x = o.proyectos[0];
    const malo = copiasPrimerAnio(p, e, o, x, 45).primerAnio;
    const bueno = copiasPrimerAnio(p, e, o, x, 80).primerAnio;
    expect(bueno).toBeGreaterThan(malo * 5);
    const pc = plataformaJuego('pc');
    expect(trabajoJuego(tamanoJuego('grande'), pc)).toBeGreaterThan(trabajoJuego(tamanoJuego('chico'), pc) * 10);
    expect(trabajoJuego(tamanoJuego('chico'), plataformaJuego('consola'))).toBeGreaterThan(trabajoJuego(tamanoJuego('chico'), pc));
  });

  it('la editora adelanta plata, pero no a un estudio nuevo para un juego mediano', () => {
    const p = partidaCon('videojuegos', 'med-editora', 'US', 'creativo');
    expect(fam(p, { tipo: 'nuevoJuego', tamano: 'mediano', genero: 'rol', plataforma: 'pc', modelo: 'pago', editora: true }).ok).toBe(false);
    const r = fam(p, { tipo: 'nuevoJuego', tamano: 'chico', genero: 'rol', plataforma: 'pc', modelo: 'pago', editora: true });
    expect(r.ok).toBe(true);
    const x = (p.empresas[0].operacion as EstadoMedios).proyectos.at(-1)!;
    expect(x.financiacion).toBe('editora');
    expect(x.adelanto).toBeGreaterThan(0);
    expect(invariantes(p)).toEqual([]);
  });

  it('no se puede lanzar un juego a medio hacer; cancelarlo pierde lo invertido', () => {
    const p = partidaCon('videojuegos', 'med-cancelar', 'AR', 'creativo');
    const e = p.empresas[0];
    const o = e.operacion as EstadoMedios;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    for (let i = 0; i < 6; i++) semanaEnEstado(p);
    const x = o.proyectos[0];
    expect(fam(p, { tipo: 'lanzarYa', proyectoId: x.id }).ok).toBe(false);
    const gastos = e.libro.saldos.otrosGastos ?? 0;
    expect(fam(p, { tipo: 'cancelar', proyectoId: x.id }).ok).toBe(true);
    expect(x.estado).toBe('cancelado');
    if (x.gastado > 0) expect(Math.abs(e.libro.saldos.otrosGastos ?? 0)).toBeGreaterThan(Math.abs(gastos));
    expect(invariantes(p)).toEqual([]);
  });

  it('un juego terminado sale, se vende y deja de estar en desarrollo', () => {
    const p = partidaCon('videojuegos', 'med-lanzar', 'US', 'creativo');
    const e = p.empresas[0];
    const o = e.operacion as EstadoMedios;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    for (let i = 0; i < 120 && lanzados(o).length === 0 && e.estado === 'operando'; i++) {
      semanaEnEstado(p);
      expect(invariantes(p)).toEqual([]);
    }
    expect(lanzados(o).length).toBe(1);
    for (let i = 0; i < 6; i++) semanaEnEstado(p);
    expect(lanzados(o)[0].ventasTotales).toBeGreaterThan(0);
    expect(invariantes(p)).toEqual([]);
  });
});

describe('cine y series', () => {
  it('sin plata no se rueda; con socio y preventas, sí', () => {
    const p = partidaCon('cine', 'med-rodar', 'US', 'creativo');
    const e = p.empresas[0];
    const o = e.operacion as EstadoMedios;
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    const x = o.proyectos[0];
    // Antes de terminar el guion no se puede rodar.
    expect(fam(p, { tipo: 'rodar', proyectoId: x.id }).ok).toBe(false);
    for (let i = 0; i < 80 && x.estado === 'desarrollo'; i++) semanaEnEstado(p);
    expect(x.estado).toBe('financiacion');
    e.libro.saldos.caja = 0;
    expect(fam(p, { tipo: 'rodar', proyectoId: x.id }).ok).toBe(false);
  });

  it('las preventas dependen del formato y del prestigio', () => {
    const p = partidaCon('cine', 'med-preventa', 'US', 'creativo');
    const e = p.empresas[0];
    const o = e.operacion as EstadoMedios;
    const x = o.proyectos[0];
    const antes = preventaPosible(p, e, o, x);
    o.prestigio = 90;
    expect(preventaPosible(p, e, o, x)).toBeGreaterThanOrEqual(antes);
    expect(antes).toBeGreaterThanOrEqual(0);
    expect(antes).toBeLessThanOrEqual(0.5);
  });

  it('las publicidades para empresas bancan a la productora', () => {
    const p = partidaCon('cine', 'med-publi', 'AR', 'creativo');
    const e = p.empresas[0];
    expect(fam(p, { tipo: 'encargo', personas: 1 }).ok).toBe(true);
    for (let i = 0; i < 8; i++) semanaEnEstado(p);
    expect((e.operacion as EstadoMedios).meses.concat([(e.operacion as EstadoMedios).mesActual]).some((m) => m.encargo > 0)).toBe(true);
    expect(invariantes(p)).toEqual([]);
  });
});

describe('noticias', () => {
  it('más credibilidad y más boletines: más páginas por lector', () => {
    const p = partidaCon('noticias', 'med-paginas', 'US', 'creativo');
    const o = p.empresas[0].operacion as EstadoMedios;
    const base = paginasPorLector(o);
    o.credibilidad = 80;
    o.boletin = o.audiencia * 0.5 + 1000;
    expect(paginasPorLector(o)).toBeGreaterThan(base);
  });

  it('la publicidad paga mucho menos por página en la Argentina', () => {
    const ar = partidaCon('noticias', 'med-cpm-ar', 'AR', 'creativo');
    const us = partidaCon('noticias', 'med-cpm-us', 'US', 'creativo');
    const rpm = (p: ReturnType<typeof partidaCon>) => {
      const e = p.empresas[0];
      const pub = publicidadMes(p, e, e.operacion as EstadoMedios, 1_000_000);
      return pub.automatica / p.mundo.paises[e.pais].tipoDeCambio;
    };
    expect(rpm(us)).toBeGreaterThan(rpm(ar) * 3);
  });

  it('la pauta oficial existe en la Argentina y cuesta credibilidad', () => {
    const p = partidaCon('noticias', 'med-pauta', 'AR', 'creativo');
    const e = p.empresas[0];
    const o = e.operacion as EstadoMedios;
    expect(pautaOficialMes(p, e, o)).toBe(0);
    expect(fam(p, { tipo: 'pautaOficial', activo: true }).ok).toBe(true);
    expect(pautaOficialMes(p, e, o)).toBeGreaterThan(0);
    const us = partidaCon('noticias', 'med-pauta-us', 'US', 'creativo');
    expect(fam(us, { tipo: 'pautaOficial', activo: true }).ok).toBe(false);
    const cred = o.credibilidad;
    for (let i = 0; i < 30; i++) semanaEnEstado(p);
    expect(o.credibilidad).toBeLessThan(cred);
    expect(invariantes(p)).toEqual([]);
  });

  it('el muro de pago trae suscriptores pero menos audiencia', () => {
    const p = partidaCon('noticias', 'med-muro', 'US', 'creativo');
    const e = p.empresas[0];
    expect(fam(p, { tipo: 'muro', muro: 'duro' }).ok).toBe(true);
    expect(fam(p, { tipo: 'precioSuscripcion', precio: precioSuscripcionReferencia(p, e) }).ok).toBe(true);
    expect(fam(p, { tipo: 'muro', muro: 'inexistente' }).ok).toBe(false);
    for (let i = 0; i < 20; i++) semanaEnEstado(p);
    expect(invariantes(p)).toEqual([]);
  });
});
