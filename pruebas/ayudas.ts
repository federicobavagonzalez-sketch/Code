// Ayudas para tests y bots: crear partidas con una empresa y revisar invariantes.

import { descuadre, estadoResultados, TODAS_LAS_CUENTAS } from '../src/motor/contabilidad/libro';
import { aUSD } from '../src/motor/contexto';
import { totalPersonas } from '../src/motor/empresa/equipo';
import { aplicarEnEstado, controlFundador, nuevaPartida, type Accion, type ConfigEmpresa } from '../src/motor/simulacion';
import type { EstadoPartida, PaisId, RubroId } from '../src/motor/tipos';

export const LOGO = { forma: 'circulo' as const, color: '#1d4ed8', colorFondo: '#dbeafe', inicial: 'P' };

export function configEmpresa(p: EstadoPartida, rubro: RubroId, aporteFraccion = 0.9, extra: Partial<ConfigEmpresa> = {}): ConfigEmpresa {
  const pais = p.fundador.pais;
  const base: ConfigEmpresa = {
    nombre: `Prueba ${rubro}`,
    logo: LOGO,
    rubro,
    modelo: rubro === 'saas' ? 'suscripcion' : rubro === 'climatizacion' ? 'contratos' : 'propio',
    cliente: rubro === 'saas' ? 'pymes' : rubro === 'climatizacion' ? 'hogares' : 'consumidores',
    segmento: 'intermedio',
    ciudad: pais === 'AR' ? (rubro === 'climatizacion' ? 'rosario' : 'buenos-aires') : rubro === 'climatizacion' ? 'phoenix' : 'atlanta',
    nicho: rubro === 'restaurante' ? 'parrilla' : undefined,
    ubicacion: rubro === 'restaurante' ? 'barrio' : undefined,
    sociedad: pais === 'AR' ? 'sas' : 'llc',
    aporte: Math.floor(p.fundador.caja * aporteFraccion),
  };
  return { ...base, ...extra };
}

export function partidaCon(rubro: RubroId, semilla: string, pais: PaisId = 'AR', trasfondo = 'heredero', aporteFraccion = 0.9): EstadoPartida {
  const p = nuevaPartida({ semilla, nombre: 'Sam Prueba', pais, trasfondo });
  const r = aplicarEnEstado(p, { tipo: 'fundarEmpresa', config: configEmpresa(p, rubro, aporteFraccion) });
  if (!r.ok) throw new Error(`No se pudo fundar: ${r.mensaje}`);
  return p;
}

/** Decisiones iniciales razonables para cada rubro (lo que haría alguien que juega con sentido común). */
export function decisionesIniciales(p: EstadoPartida): Accion[] {
  const e = p.empresas[p.empresas.length - 1];
  const id = e.id;
  const sueldo = (base: number) => Math.round(base * (e.pais === 'AR' ? 1650 * 0.42 : 1) * 100);
  switch (e.rubro) {
    case 'saas':
      return [
        { tipo: 'area', empresaId: id, area: 'ingenieria', objetivo: 3 },
        { tipo: 'area', empresaId: id, area: 'soporte', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'buscadores', monto: sueldo(2500) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'contadores', monto: sueldo(800) },
      ];
    case 'climatizacion':
      return [
        { tipo: 'area', empresaId: id, area: 'atencion', objetivo: 1 },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'mapas', monto: sueldo(1200) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'volantes', monto: sueldo(500) },
      ];
    case 'restaurante':
      return [
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'redes', monto: sueldo(1500) },
        { tipo: 'presupuestoMarketing', empresaId: id, canal: 'reservas', monto: sueldo(500) },
      ];
  }
  return [];
}

function buscarNoFinitos(x: unknown, ruta: string, salida: string[]): void {
  if (typeof x === 'number') {
    if (!Number.isFinite(x)) salida.push(`${ruta} = ${x}`);
    return;
  }
  if (Array.isArray(x)) {
    x.forEach((v, i) => buscarNoFinitos(v, `${ruta}[${i}]`, salida));
    return;
  }
  if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) buscarNoFinitos(v, `${ruta}.${k}`, salida);
}

/** Lista de problemas encontrados (vacía si todo está bien). */
export function invariantes(p: EstadoPartida): string[] {
  const problemas: string[] = [];
  buscarNoFinitos(p, 'estado', problemas);
  for (const e of p.empresas) {
    const d = descuadre(e.libro);
    if (d !== 0) problemas.push(`${e.nombre}: el balance no cierra por ${d}`);
    for (const c of TODAS_LAS_CUENTAS) {
      const v = e.libro.saldos[c];
      if (!Number.isInteger(v)) problemas.push(`${e.nombre}: ${c} no es entero (${v})`);
      if (Math.abs(v) > Number.MAX_SAFE_INTEGER / 4) problemas.push(`${e.nombre}: ${c} demasiado grande (${v})`);
    }
    if (e.libro.saldos.caja < 0) problemas.push(`${e.nombre}: caja negativa (${e.libro.saldos.caja})`);
    if (e.estado === 'operando' && e.libro.saldos.cuentasPorCobrar < 0) problemas.push(`${e.nombre}: cuentas por cobrar negativas`);
    const pendCobro = e.tesoreria.aCobrar.reduce((s, x) => s + x.monto, 0);
    if (e.estado === 'operando' && pendCobro !== e.libro.saldos.cuentasPorCobrar) problemas.push(`${e.nombre}: cobros pendientes (${pendCobro}) ≠ cuentas por cobrar (${e.libro.saldos.cuentasPorCobrar})`);
    const totalAcc = e.financiamiento.accionistas.reduce((s, a) => s + a.acciones, 0);
    if (totalAcc <= 0) problemas.push(`${e.nombre}: sin acciones`);
  }
  if (p.fundador.caja < 0) problemas.push(`Fundador: caja negativa (${p.fundador.caja})`);
  if (p.fundador.deuda < 0) problemas.push(`Fundador: deuda negativa (${p.fundador.deuda})`);
  const ctrl = controlFundador(p);
  if (ctrl !== 0) problemas.push(`Fundador: la caja personal no cuadra con sus movimientos (diferencia ${ctrl})`);
  return problemas;
}

/** Resumen de un año para imprimir en calibración. */
export function resumenAnual(p: EstadoPartida): string {
  const e = p.empresas[p.empresas.length - 1];
  const ult = e.historial.slice(-12);
  const mov: Record<string, number> = {};
  for (const c of ult) for (const [k, v] of Object.entries(c.movimientos)) mov[k] = (mov[k] ?? 0) + (v ?? 0);
  const er = estadoResultados(mov);
  const usd = (x: number) => Math.round(aUSD(p, e.pais, x)).toLocaleString('es-AR');
  return `año ${Math.floor(p.semana / 52)} · ${e.estado} · ventas US$${usd(er.ventas)} · EBITDA US$${usd(er.ebitda)} · neto US$${usd(er.resultadoNeto)} · caja US$${usd(e.libro.saldos.caja)} · gente ${totalPersonas(e)} · fundador US$${Math.round(aUSD(p, p.fundador.pais, p.fundador.caja - p.fundador.deuda)).toLocaleString('es-AR')}`;
}
