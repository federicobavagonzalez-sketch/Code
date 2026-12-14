import { familiaDe } from '../../src/motor/familias';
// Corre un bot durante N años y junta lo que pasó (y cualquier regla rota).

import { descuadre, estadoResultados, sumarMovimientos } from '../../src/motor/contabilidad/libro';
import { aUSD, empresasActivas } from '../../src/motor/contexto';
import { aplicarEnEstado, nuevaPartida, semanaEnEstado } from '../../src/motor/simulacion';
import type { EstadoPartida, PaisId, RubroId } from '../../src/motor/tipos';
import { anioPrueba, invariantes, resumenAnual } from '../ayudas';
import { patrimonioNeto } from '../../src/motor/patrimonio/inversiones';
import { patrimonioMensual } from './patrimonio';
import { AzarBot, fundar, mensual, responderEventos, type Bot, type Perfil } from './estrategias';

export interface ResultadoBot {
  perfil: string;
  rubro: RubroId;
  pais: PaisId;
  semilla: string;
  /** Patrimonio del fundador al final, en dólares (plata propia − deudas + su parte de la empresa). */
  patrimonioUSD: number;
  patrimonioInicialUSD: number;
  maximoUSD: number;
  empresas: number;
  quiebras: number;
  /** Años que la primera empresa siguió operando. */
  aniosPrimera: number;
  /** Ventas anuales máximas de una empresa, en dólares. */
  ventasMaxUSD: number;
  problemas: string[];
  rechazos: number;
  primerosRechazos: string[];
  trampasProbadas: number;
  trampasAceptadas: string[];
  /** Salidas a bolsa y ventas de acciones en la bolsa. */
  salidasBolsa: number;
  ventasBolsa: number;
  /** Fase 5: acciones de patrimonio y holding que usó, y empresas en su holding al final. */
  usos: Record<string, number>;
  enHolding: number;
  ms: number;
}

export function patrimonioUSD(p: EstadoPartida): number {
  const f = p.fundador;
  // Todo lo que tiene menos lo que debe: plata, inversiones, lujos, startups, su parte de cada empresa.
  return aUSD(p, f.pais, patrimonioNeto(p));
}

export function jugarBot(perfil: Perfil, rubro: RubroId, pais: PaisId, semilla: string, anios: number, trasfondo: string, detalle?: string[]): ResultadoBot {
  const t0 = performance.now();
  const anio = anioPrueba(rubro);
  const p = nuevaPartida({ semilla, nombre: 'Bot', pais, trasfondo, ...(anio ? { anio, historia: true } : {}) });
  const bot: Bot = { perfil, rubro, az: new AzarBot(`${semilla}-${perfil.nombre}`), meses: 0, rechazos: [] };
  const inicial = patrimonioUSD(p);
  fundar(p, bot, pais);
  const problemas: string[] = [];
  let maximo = inicial;
  let mesesVistos = -1;
  let ventasMax = 0;
  let aniosPrimera = 0;
  for (let s = 0; s < anios * 52; s++) {
    semanaEnEstado(p);
    responderEventos(p, bot);
    const e = empresasActivas(p)[0];
    if (p.empresas[0]?.estado === 'operando') aniosPrimera = (s + 1) / 52;
    // Control rápido todas las semanas; el completo, una vez por mes.
    for (const x of p.empresas) {
      const d = descuadre(x.libro);
      if (d !== 0) problemas.push(`semana ${p.semana} ${x.nombre}: balance descuadrado por ${d}`);
      if (x.libro.saldos.caja < 0) problemas.push(`semana ${p.semana} ${x.nombre}: caja negativa`);
    }
    if (e) {
      if (e.historial.length !== mesesVistos) {
        mesesVistos = e.historial.length;
        mensual(p, bot);
        patrimonioMensual(p, bot);
        const inv = invariantes(p);
        if (inv.length) problemas.push(`semana ${p.semana}: ${inv.slice(0, 3).join(' | ')}`);
        const ult = e.historial.slice(-12);
        if (ult.length === 12) ventasMax = Math.max(ventasMax, aUSD(p, e.pais, estadoResultados(sumarMovimientos(ult)).ventas));
      }
    } else if (s % 4 === 0) {
      mesesVistos = -1;
      // Sin empresa: cada seis meses prueba fundar otra; mientras tanto, trabaja.
      const f = p.fundador;
      if (s % 26 === 0 && f.caja > 0 && f.deuda === 0) fundar(p, bot, pais);
      if (empresasActivas(p).length === 0 && !f.trabajo) aplicarEnEstado(p, { tipo: 'buscarTrabajo' });
      patrimonioMensual(p, bot);
      const inv = invariantes(p);
      if (inv.length) problemas.push(`semana ${p.semana}: ${inv.slice(0, 3).join(' | ')}`);
    }
    if (s % 13 === 0) maximo = Math.max(maximo, patrimonioUSD(p));
    if (detalle && (s + 1) % 52 === 0) {
      const f = p.fundador;
      const usd = (x: number) => Math.round(x).toLocaleString('es-AR');
      const linea = p.empresas.length ? resumenAnual(p) : 'sin empresa';
      detalle.push(linea + ' · patrimonio US$' + usd(patrimonioUSD(p)) + ' · trabajo ' + (f.trabajo ? 'si' : 'no') + ' · deuda personal US$' + usd(aUSD(p, f.pais, f.deuda)));
      for (const n of p.noticias) if (n.semana > p.semana - 52 && (process.env.TODAS_NOTICIAS ? n.tipo !== 'mercado' && n.tipo !== 'mundo' : /Compraste|Vendiste|vendiste|compró|se quedó|Vendieron|oferta|quebr|deuda/i.test(n.titulo))) detalle.push('      · ' + n.titulo + (process.env.TODAS_NOTICIAS ? ' — ' + n.texto.slice(0, 200) : ''));
      // (DETALLE=op: también los indicadores de la operación)
      if (process.env.DETALLE === 'op' && e) { const op = e.operacion as unknown as Record<string, unknown>; detalle.push('      ' + JSON.stringify(familiaDe(e).indicadores(p, e)) + ' ' + JSON.stringify({ tarifas: op.tarifas, usd: op.tarifasUSD, cobro: op.cobro, ia: op.automatizacion, desc: op.descuento, esp: op.especialidad, areas: e.equipo.areas.map((a) => a.id + ':' + a.personas.length) })); const ms = ((op.meses as Record<string, number>[] | undefined) ?? []).slice(-12); const suma = (k: string) => Math.round(ms.reduce((t, m) => t + (m[k] ?? 0), 0)); const prs = (op.proyectos as Record<string, unknown>[] | undefined) ?? []; detalle.push('      12m ' + JSON.stringify({ ingresosUSD: Math.round(aUSD(p, e.pais, suma('ingresosPropios'))), horasFact: suma('horasFacturables'), horasDisp: suma('horasDisponibles'), proyectos: prs.length, montoUSD: Math.round(prs.reduce((t, x) => t + aUSD(p, e.pais, Number(x.monto ?? 0)), 0)), horasPres: Math.round(prs.reduce((t, x) => t + Number(x.horasPresupuestadas ?? 0), 0)), horasNec: Math.round(prs.reduce((t, x) => t + Number(x.horasNecesarias ?? 0), 0)) })); }
    }
    if (problemas.length > 20) break;
  }
  return {
    perfil: perfil.nombre,
    rubro,
    pais,
    semilla,
    patrimonioUSD: patrimonioUSD(p),
    patrimonioInicialUSD: inicial,
    maximoUSD: maximo,
    empresas: p.empresas.length,
    quiebras: p.empresas.filter((x) => x.estado === 'quebrada').length,
    aniosPrimera,
    ventasMaxUSD: ventasMax,
    problemas,
    rechazos: bot.rechazos.length,
    primerosRechazos: [...new Set(bot.rechazos)].slice(0, 8),
    trampasProbadas: bot.trampasProbadas ?? 0,
    trampasAceptadas: [...new Set(bot.trampasAceptadas ?? [])],
    salidasBolsa: bot.salidasBolsa ?? 0,
    ventasBolsa: bot.ventasBolsa ?? 0,
    usos: bot.usos ?? {},
    enHolding: p.empresas.filter((x) => x.gerencia && x.estado === 'sinVos').length,
    ms: performance.now() - t0,
  };
}

export const TRASFONDO_POR_RUBRO: Record<RubroId, string> = { saas: 'tecnologica', licencias: 'tecnologica', app: 'tecnologica', climatizacion: 'tecnico', alarmas: 'vendedor', restaurante: 'gastronomico', comidaRapida: 'gastronomico', supermercado: 'heredero', ropa: 'heredero', marcaOnline: 'vendedor', electrodomesticos: 'heredero', indumentaria: 'heredero', medicamentos: 'investigador', dispositivos: 'investigador', consultora: 'consultor', agencia: 'vendedor', aMedida: 'tecnologica', centroMedico: 'medico', laboratorio: 'medico', financiera: 'banquero', pagos: 'banquero', banco: 'heredero', compraventa: 'tecnologica', delivery: 'tecnologica', computadoras: 'tecnologica', electronica: 'tecnologica', desarrolladora: 'heredero', constructora: 'constructor', hotel: 'hotelero', agenciaViajes: 'hotelero', colegio: 'educador', cursosOnline: 'educador', cargas: 'transportista', paqueteria: 'transportista', aerolinea: 'heredero', videojuegos: 'creativo', cine: 'creativo', noticias: 'creativo', petroleo: 'energetico', solar: 'energetico', baterias: 'energetico', videoclub: 'heredero', fotos: 'tecnico', catalogo: 'vendedor' };

export function fila(r: ResultadoBot): string {
  const k = (x: number) => `${Math.round(x / 1000).toLocaleString('es-AR')}k`;
  return `${r.perfil.padEnd(13)} ${r.semilla.padEnd(6)} inicio ${k(r.patrimonioInicialUSD).padStart(7)} → fin ${k(r.patrimonioUSD).padStart(8)} (máx ${k(r.maximoUSD).padStart(7)}) · empresas ${r.empresas} · quiebras ${r.quiebras} · 1ª vivió ${r.aniosPrimera.toFixed(1)} años · ventas máx US$ ${k(r.ventasMaxUSD)}/año${r.salidasBolsa ? ` · salió a bolsa${r.ventasBolsa ? ` y vendió ${r.ventasBolsa} veces` : ''}` : ''}`;
}
