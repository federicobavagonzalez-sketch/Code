// Ayudas para los tests de financiamiento: una empresa jugada por un bot y term sheets a mano.

import { deUSD, empresasActivas } from '../../src/motor/contexto';
import { nuevaPartida, semanaEnEstado } from '../../src/motor/simulacion';
import type { Empresa, EstadoPartida, PaisId, RubroId, TermSheet } from '../../src/motor/tipos';
import { AzarBot, fundar, mensual, PERFILES, responderEventos, type Bot } from '../bots/estrategias';

/** Juega un bot durante unas semanas (para tener una empresa con números reales). */
export function jugada(rubro: RubroId, pais: PaisId, semilla: string, semanas: number, perfil = 'agresivo'): { p: EstadoPartida; e: Empresa; bot: Bot } {
  const trasfondo = rubro === 'saas' ? 'tecnologica' : rubro === 'climatizacion' ? 'tecnico' : rubro === 'medicamentos' || rubro === 'dispositivos' ? 'investigador' : 'gastronomico';
  const p = nuevaPartida({ semilla, nombre: 'Sam Prueba', pais, trasfondo });
  const bot: Bot = { perfil: PERFILES.find((x) => x.nombre === perfil)!, rubro, az: new AzarBot(semilla), meses: 0, rechazos: [] };
  if (!fundar(p, bot, pais)) throw new Error('No pudo fundar');
  avanzarBot(p, bot, semanas);
  const e = empresasActivas(p)[0];
  if (!e) throw new Error('La empresa no sobrevivió');
  return { p, e, bot };
}

export function avanzarBot(p: EstadoPartida, bot: Bot, semanas: number): void {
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

/** Un term sheet de seed con precio, armado a mano (US$ 2M a US$ 8M antes de la plata). */
export function termSheetSeed(p: EstadoPartida, e: Empresa, extra: Partial<TermSheet> = {}): TermSheet {
  return {
    id: `ts-${p.contador}`,
    inversorId: 'semilla-us-larkspur',
    etapa: 'seed',
    instrumento: 'acciones',
    monto: deUSD(p, e.pais, 2_000_000),
    preMoney: deUSD(p, e.pais, 8_000_000),
    descuento: 0,
    tasaAnual: 0,
    pool: 0.1,
    preferencia: 1,
    participativa: false,
    antidilucion: 'promedio',
    asientos: 1,
    independiente: false,
    vetos: true,
    proRata: true,
    vestingFundador: true,
    secundaria: 0,
    senior: false,
    dragAlong: true,
    poolAntes: true,
    vence: p.semana + 2,
    estado: 'diligencia',
    negociaciones: 0,
    finDiligencia: p.semana,
    coinversores: [],
    pasos: [],
    presentacion: 'honesta',
    mostrado: {},
    puntaje: 0.6,
    ...extra,
  };
}
