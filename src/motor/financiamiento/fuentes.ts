// Otras fuentes de plata además de las rondas: deuda para startups (venture debt), aceleradoras,
// subsidios y concursos, crowdfunding de acciones, rondas puente de los que ya invirtieron y el
// cambio de sociedad (pasar a una sociedad apta para fondos o abrir una en Delaware).

import { INVERSORES, PRESTAMISTAS_VENTURE } from '../../datos/inversores';
import { PAISES } from '../../datos/paises';
import { PROGRAMAS } from '../../datos/programas';
import type { DatosPrograma, EtapaRonda } from '../../datos/tipos';
import { mover } from '../contabilidad/libro';
import { deUSD, desdeUSD, limitar, localHoy, monedaDe, nuevoId } from '../contexto';
import { cuotaFrancesa, gastar } from '../empresa/finanzas';
import { mesesDeCaja, valuacion } from '../empresa/valuacion';
import { normal, siguiente, sucede } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Empresa, EstadoPartida, Prestamo, Suceso } from '../tipos';
import { agregarTenencia, emitirConvertible, emitirOrdinarias, ORDINARIAS } from './capital';
import { evaluarEtapa, humorPara, puntajeEquipo, type Resultado } from './rondas';

const ETAPAS_FONDOS: EtapaRonda[] = ['seed', 'serieA', 'serieB', 'serieC', 'serieD', 'privada', 'crecimiento'];

function rondaAbierta(e: Empresa): boolean {
  const fin = e.financiamiento;
  return fin.proceso != null || fin.termSheets.some((t) => t.estado === 'ofrecido' || t.estado === 'diligencia');
}

/** Última ronda con precio liderada por un fondo (serie y plata que entró). */
function ultimaRondaConFondos(e: Empresa): { serie: Empresa['financiamiento']['series'][number]; monto: Centavos } | null {
  const fin = e.financiamiento;
  const series = fin.series.filter((s) => ETAPAS_FONDOS.includes(s.etapa as EtapaRonda) && s.inversorLider);
  const s = series[series.length - 1];
  if (!s) return null;
  const r = [...fin.rondas].reverse().find((x) => x.tipo === 'ronda' && x.semana === s.semana);
  return { serie: s, monto: r?.monto ?? s.monto };
}

// ---------------- Deuda para startups ----------------

export interface OfertaDeudaVenture {
  disponible: boolean;
  motivo: string;
  prestamista: string;
  maximo: Centavos;
  tasaAnual: number;
  plazoMeses: number;
  /** Parte del préstamo que se convierte en derecho a comprar acciones (warrants). */
  coberturaWarrants: number;
  pasos: string[];
}

export function ofertaDeudaVenture(p: EstadoPartida, e: Empresa): OfertaDeudaVenture {
  const moneda = monedaDe(e.pais);
  const prest = PRESTAMISTAS_VENTURE.find((x) => x.pais === e.pais);
  const tasa = p.mundo.paises[e.pais].tasaBase + (e.pais === 'AR' ? 0.09 : 0.06);
  const base: OfertaDeudaVenture = { disponible: false, motivo: '', prestamista: prest?.nombre ?? '', maximo: 0, tasaAnual: tasa, plazoMeses: 36, coberturaWarrants: 0.08, pasos: [] };
  if (!prest) return { ...base, motivo: 'No hay prestamistas para startups en tu país.' };
  const ult = ultimaRondaConFondos(e);
  if (!ult) return { ...base, motivo: 'La deuda para startups se da a empresas con fondos de inversión detrás: primero tenés que cerrar una ronda con precio con un fondo.' };
  const meses = (p.semana - ult.serie.semana) / 4.33;
  if (meses > 12) return { ...base, motivo: `Se da hasta un año después de una ronda (la última fue hace ${formatoNumero(meses, 0)} meses): el prestamista se apoya en que los fondos acaban de poner plata.` };
  if (e.mora.vencido > 0) return { ...base, motivo: 'No prestan a empresas con pagos atrasados.' };
  const caja = mesesDeCaja(e).meses;
  if (caja < 6) return { ...base, motivo: `Piden al menos 6 meses de caja (tenés ${formatoNumero(caja, 1)}): la deuda estira la caja, no la salva.` };
  const yaTomado = e.financiamiento.prestamos.filter((x) => x.tipo === 'venture').reduce((s, x) => s + x.saldo, 0);
  const maximo = Math.max(0, redondear(ult.monto * 0.3) - yaTomado);
  const pasos = [
    `Hasta el 30% de lo que entró en la última ronda (${formatoMoneda(ult.monto, moneda)}), menos lo que ya debés con ellos (${formatoMoneda(yaTomado, moneda)}): ${formatoMoneda(maximo, moneda)}.`,
    `Tasa: la de referencia del país (${formatoPorcentaje(p.mundo.paises[e.pais].tasaBase, 1)}) + ${e.pais === 'AR' ? 9 : 6} puntos por el riesgo = ${formatoPorcentaje(tasa, 1)} anual, a 36 meses, sin tu garantía personal.`,
    'Además se quedan con warrants: el derecho a comprar acciones por el 8% del préstamo al precio de la última ronda (te diluye un poco).',
  ];
  if (maximo <= 0) return { ...base, motivo: 'Ya tomaste todo lo que prestan por esta ronda.', pasos };
  return { ...base, disponible: true, maximo, pasos };
}

export function pedirDeudaVenture(p: EstadoPartida, e: Empresa, montoPedido: number): Resultado {
  const of = ofertaDeudaVenture(p, e);
  if (!of.disponible) return { ok: false, mensaje: of.motivo, pasos: of.pasos };
  const moneda = monedaDe(e.pais);
  const monto = redondear(montoPedido);
  if (!Number.isFinite(monto) || monto <= 0) return { ok: false, mensaje: 'Monto inválido.' };
  if (monto > of.maximo) return { ok: false, mensaje: `Como máximo te prestan ${formatoMoneda(of.maximo, moneda)}.`, pasos: of.pasos };
  const prest = PRESTAMISTAS_VENTURE.find((x) => x.pais === e.pais)!;
  const cuota = cuotaFrancesa(monto, of.tasaAnual, of.plazoMeses);
  const pr: Prestamo = {
    id: nuevoId(p, 'pr'),
    banco: prest.nombre,
    capitalInicial: monto,
    saldo: monto,
    tasaAnual: of.tasaAnual,
    plazoMeses: of.plazoMeses,
    cuotaMensual: cuota,
    mesesRestantes: of.plazoMeses,
    garantiaPersonal: false,
    cuotasImpagas: 0,
    semanaOtorgado: p.semana,
    tipo: 'venture',
  };
  mover(e.libro, p.semana, `Deuda para startups de ${prest.nombre}`, 'caja', 'deudaBancaria', monto, 'financiacion');
  e.financiamiento.prestamos.push(pr);
  // Warrants: acciones ordinarias por el 8% del préstamo, al precio de la última ronda.
  const ult = ultimaRondaConFondos(e)!;
  const acciones = Math.max(1, Math.round((of.coberturaWarrants * monto) / Math.max(0.01, ult.serie.precioOriginal)));
  agregarTenencia(p, e, { nombre: prest.nombre, tipo: 'inversor', acciones, aportado: 0, clase: ORDINARIAS, inversorId: prest.id });
  e.financiamiento.rondas.push({
    id: nuevoId(p, 'r'),
    tipo: 'warrants',
    semana: p.semana,
    monto: 0,
    accionesNuevas: acciones,
    precioPorAccion: ult.serie.precioOriginal,
    preMoney: 0,
    postMoney: 0,
    detalle: `Warrants de ${prest.nombre} por ${formatoNumero(acciones)} acciones (parte del préstamo de ${formatoMoneda(monto, moneda)}).`,
  });
  return {
    ok: true,
    mensaje: `${prest.nombre} te prestó ${formatoMoneda(monto, moneda)} al ${formatoPorcentaje(of.tasaAnual, 1)} anual a 36 meses. Cuota: ${formatoMoneda(cuota, moneda)} por mes. Se quedan con warrants por ${formatoNumero(acciones)} acciones.`,
    pasos: of.pasos,
  };
}

// ---------------- Aceleradoras, subsidios y concursos ----------------

export interface EstadoPrograma {
  programa: DatosPrograma;
  puede: boolean;
  motivo: string;
  monto: Centavos;
  costoTramite: Centavos;
}

function montoPrograma(p: EstadoPartida, e: Empresa, prog: DatosPrograma): Centavos {
  return deUSD(p, e.pais, prog.montoUSD);
}

export function programasPara(p: EstadoPartida, e: Empresa): EstadoPrograma[] {
  const fin = e.financiamiento;
  return PROGRAMAS.filter((x) => x.pais === e.pais && x.familias.includes(e.familia)).map((prog) => {
    const r: EstadoPrograma = { programa: prog, puede: true, motivo: '', monto: montoPrograma(p, e, prog), costoTramite: desdeUSD(p, e.pais, prog.costoTramiteUSD, 'servicios') };
    const previas = fin.postulaciones.filter((x) => x.programaId === prog.id);
    const ultima = previas[previas.length - 1];
    if (ultima && (ultima.estado === 'esperando' || ultima.estado === 'enCurso')) return { ...r, puede: false, motivo: ultima.estado === 'esperando' ? 'Ya te postulaste: esperá la respuesta.' : 'Estás en el programa.' };
    if (prog.tipo === 'aceleradora' && previas.some((x) => x.estado === 'aceptado' || x.estado === 'enCurso' || x.estado === 'terminado')) return { ...r, puede: false, motivo: 'Ya pasaste por esta aceleradora.' };
    if (ultima && p.semana - ultima.semana < prog.convocatoriaCadaSemanas) return { ...r, puede: false, motivo: `La próxima convocatoria abre en ${prog.convocatoriaCadaSemanas - (p.semana - ultima.semana)} semanas.` };
    if (prog.tipo === 'aceleradora' && fin.series.some((s) => s.etapa !== 'angeles')) return { ...r, puede: false, motivo: 'Las aceleradoras son para empresas que recién empiezan: la tuya ya tuvo una ronda con fondos.' };
    if (prog.tipo === 'aceleradora' && rondaAbierta(e)) return { ...r, puede: false, motivo: 'Terminá la ronda en marcha antes de postularte.' };
    return r;
  });
}

export function postularPrograma(p: EstadoPartida, e: Empresa, programaId: string): Resultado {
  const x = programasPara(p, e).find((y) => y.programa.id === programaId);
  if (!x) return { ok: false, mensaje: 'Ese programa no está disponible para tu empresa.' };
  if (!x.puede) return { ok: false, mensaje: x.motivo };
  const prog = x.programa;
  if (x.costoTramite > 0) gastar(p, e, 'gastosGenerales', x.costoTramite, `Trámites para ${prog.nombre}`, { iva: true });
  e.financiamiento.postulaciones.push({ programaId, semana: p.semana, respuesta: p.semana + prog.semanasRespuesta, estado: 'esperando' });
  return { ok: true, mensaje: `Te postulaste a ${prog.nombre}. La respuesta llega en ${prog.semanasRespuesta} semanas.${x.costoTramite > 0 ? ` Los trámites cuestan ${formatoMoneda(x.costoTramite, monedaDe(e.pais))}.` : ''}` };
}

/** Puntaje para un programa: el equipo y la tracción, con más peso del papeleo en los subsidios. */
function puntajePrograma(p: EstadoPartida, e: Empresa, prog: DatosPrograma): number {
  const eq = puntajeEquipo(p, e).valor;
  const etapa: EtapaRonda = e.familia === 'software' || e.familia === 'biotec' ? 'preseed' : 'angeles';
  const tr = evaluarEtapa(p, e, etapa).puntaje;
  if (prog.tipo === 'subsidio') {
    const papeles = p.fundador.habilidades.finanzas / 100 + (e.equipo.ejecutivos.some((x) => x.cargo === 'finanzas') ? 0.2 : 0);
    return 0.4 * eq + 0.35 * tr + 0.25 * limitar(papeles, 0, 1);
  }
  return 0.55 * eq + 0.45 * tr;
}

function semanaProgramas(p: EstadoPartida, e: Empresa): Suceso[] {
  const fin = e.financiamiento;
  const s: Suceso[] = [];
  const moneda = monedaDe(e.pais);
  const az = p.azar.inversion;
  for (const post of fin.postulaciones) {
    const prog = PROGRAMAS.find((x) => x.id === post.programaId);
    if (!prog) continue;
    if (post.estado === 'esperando' && p.semana >= post.respuesta) {
      const ruido = prog.tipo === 'subsidio' ? 0.06 : prog.tipo === 'concurso' ? 0.12 : 0.1;
      const puntaje = puntajePrograma(p, e, prog) + normal(az) * ruido;
      if (puntaje < prog.exigencia) {
        post.estado = 'rechazado';
        s.push({ tipo: 'empresa', titulo: `${prog.nombre}: no quedaste`, texto: prog.tipo === 'concurso' ? 'Ganó otro proyecto. Podés volver a presentarte en la próxima edición.' : 'Hubo muchos postulantes y tu proyecto no quedó entre los elegidos. Mejorá el equipo y los números y volvé a intentar en la próxima convocatoria.', frena: false });
        continue;
      }
      const monto = montoPrograma(p, e, prog);
      if (prog.tipo === 'aceleradora') {
        const tope = redondear(monto / prog.fraccion);
        emitirConvertible(p, e, { instrumento: 'safe', preMoney: tope - monto, monto, descuento: 0, tasaAnual: 0, etapa: 'preseed' }, prog.nombre, prog.id, monto);
        post.estado = 'enCurso';
        post.fin = p.semana + prog.semanasPrograma;
        s.push({
          tipo: 'logro',
          titulo: `¡Entraste a ${prog.nombre}!`,
          texto: `Te ponen ${formatoMoneda(monto, moneda)} en un SAFE con tope de ${formatoMoneda(tope, moneda)} (equivale al ${formatoPorcentaje(prog.fraccion, 0)} si convierte al tope). El programa dura ${Math.round(prog.semanasPrograma / 4.33)} meses: ${prog.beneficios}`,
          frena: true,
        });
      } else if (prog.tipo === 'subsidio') {
        post.estado = 'enCurso';
        post.fin = p.semana + prog.semanasPrograma;
        s.push({ tipo: 'logro', titulo: `Te aprobaron ${prog.nombre}`, texto: `Son ${formatoMoneda(monto, moneda)} que no hay que devolver. La plata llega en ${prog.semanasPrograma} semanas, después de presentar los informes.`, frena: false });
      } else {
        post.estado = 'terminado';
        mover(e.libro, p.semana, `Premio: ${prog.nombre}`, 'caja', 'otrosIngresos', monto, 'operativo');
        p.fundador.reputacion = limitar(p.fundador.reputacion + 4, 0, 100);
        p.fundador.contactos.inversores = limitar(p.fundador.contactos.inversores + 5, 0, 100);
        e.marketing.conocimiento = limitar(e.marketing.conocimiento + 0.02, 0.001, 0.98);
        fin.impulsoHasta = Math.max(fin.impulsoHasta, p.semana + 13);
        s.push({ tipo: 'logro', titulo: `¡Ganaste ${prog.nombre}!`, texto: `Premio de ${formatoMoneda(monto, moneda)}, prensa y contactos: durante unos meses los inversores te atienden más.`, frena: false });
      }
    } else if (post.estado === 'enCurso' && post.fin != null && p.semana >= post.fin) {
      post.estado = 'terminado';
      if (prog.tipo === 'aceleradora') {
        const h = p.fundador.habilidades;
        h.gestion = limitar(h.gestion + 4, 0, 100);
        h.ventas = limitar(h.ventas + 3, 0, 100);
        h.finanzas = limitar(h.finanzas + 3, 0, 100);
        p.fundador.contactos.inversores = limitar(p.fundador.contactos.inversores + 15, 0, 100);
        fin.impulsoHasta = Math.max(fin.impulsoHasta, p.semana + 13);
        s.push({ tipo: 'logro', titulo: `Día de presentación en ${prog.nombre}`, texto: 'Terminó el programa: aprendiste (gestión, ventas y finanzas suben) y presentaste ante fondos. Durante unos meses llegás recomendado: es buen momento para levantar una ronda.', frena: false });
      } else {
        const monto = montoPrograma(p, e, prog);
        mover(e.libro, p.semana, `Subsidio: ${prog.nombre}`, 'caja', 'otrosIngresos', monto, 'operativo');
        s.push({ tipo: 'empresa', titulo: `Llegó la plata de ${prog.nombre}`, texto: `Entraron ${formatoMoneda(monto, moneda)} (no se devuelven; pagan impuesto a las ganancias como cualquier ingreso).`, frena: false });
      }
    }
  }
  if (fin.postulaciones.length > 30) fin.postulaciones.splice(0, fin.postulaciones.length - 30);
  return s;
}

// ---------------- Crowdfunding de acciones ----------------

export const SEMANAS_CAMPANIA = 6;
export const COMISION_CROWDFUNDING = 0.07;

export function plataformasCrowdfunding(e: Empresa) {
  return INVERSORES.filter((x) => x.tipo === 'crowdfunding' && x.paises.includes(e.pais) && x.familias.includes(e.familia));
}

export function iniciarCampania(p: EstadoPartida, e: Empresa, plataformaId: string, metaPedida: number, fraccion: number): Resultado {
  const fin = e.financiamiento;
  const moneda = monedaDe(e.pais);
  const plat = plataformasCrowdfunding(e).find((x) => x.id === plataformaId);
  if (!plat) return { ok: false, mensaje: 'Plataforma desconocida.' };
  if (fin.campania) return { ok: false, mensaje: 'Ya tenés una campaña en curso.' };
  if (rondaAbierta(e)) return { ok: false, mensaje: 'Terminá la ronda en marcha antes de lanzar una campaña.' };
  const ultima = [...fin.rondas].reverse().find((r) => r.tipo === 'crowdfunding');
  if (ultima && p.semana - ultima.semana < 52) return { ok: false, mensaje: 'Las plataformas permiten una campaña por año.' };
  const meta = redondear(metaPedida);
  const min = deUSD(p, e.pais, plat.chequeUSD[0]);
  const max = deUSD(p, e.pais, plat.chequeUSD[1]);
  if (!Number.isFinite(meta) || meta < min || meta > max) return { ok: false, mensaje: `En ${plat.nombre} la meta tiene que estar entre ${formatoMoneda(min, moneda)} y ${formatoMoneda(max, moneda)} (límite legal).` };
  if (!Number.isFinite(fraccion) || fraccion < 0.01 || fraccion > 0.25) return { ok: false, mensaje: 'La parte que ofrecés tiene que estar entre 1% y 25%.' };
  const preparacion = desdeUSD(p, e.pais, 5000, 'servicios');
  gastar(p, e, 'gastosGenerales', preparacion, `Preparación de la campaña en ${plat.nombre} (video, abogados)`, { iva: true });
  fin.campania = { plataformaId, meta, minimo: redondear(meta * 0.6), fraccion, inicio: p.semana, fin: p.semana + SEMANAS_CAMPANIA, recaudado: 0, inversores: 0 };
  return {
    ok: true,
    mensaje: `Lanzaste la campaña en ${plat.nombre}: buscás ${formatoMoneda(meta, moneda)} por el ${formatoPorcentaje(fraccion, 1)} (valuación de ${formatoMoneda(redondear(meta / fraccion), moneda)} después de la plata). Dura ${SEMANAS_CAMPANIA} semanas; si no llegás al 60%, no se cobra nada. La preparación costó ${formatoMoneda(preparacion, moneda)}.`,
  };
}

/** Qué tan atractiva es la campaña: lo conocida que es la marca, los clientes, tu reputación y el precio. */
export function atractivoCampania(p: EstadoPartida, e: Empresa, meta: Centavos, fraccion: number): { valor: number; pasos: string[] } {
  const moneda = monedaDe(e.pais);
  const val = Math.max(1, valuacion(p, e).valor);
  const post = meta / fraccion;
  const caro = limitar(post / val - 1.5, 0, 2);
  const clientes = familiaClientes(p, e);
  const eq = puntajeEquipo(p, e).valor;
  const k = e.marketing.conocimiento;
  let v = 0.2 + 1.5 * k + Math.min(0.5, clientes / 2000) + (p.fundador.reputacion - 50) / 200 + (eq - 0.5) * 0.4 - 0.35 * caro;
  const humor = p.mundo.paises[e.pais].humorInversor;
  v = limitar(v * humor, 0.03, 1.5);
  return {
    valor: v,
    pasos: [
      `Te conoce el ${formatoPorcentaje(k, 0)} de tu mercado y tenés unos ${formatoNumero(clientes, 0)} clientes: son los primeros que invierten.`,
      `Valuación que pedís: ${formatoMoneda(redondear(post), moneda)}; la empresa vale unos ${formatoMoneda(val, moneda)}${caro > 0 ? ': les parece cara' : ''}.`,
      `Con tu reputación y el humor de los inversores (× ${formatoNumero(humor, 2)}), se espera juntar alrededor del ${formatoPorcentaje(Math.min(1, v), 0)} de la meta.`,
    ],
  };
}

function familiaClientes(_p: EstadoPartida, e: Empresa): number {
  const ult = e.historial[e.historial.length - 1];
  if (!ult) return 0;
  const i = ult.indicadores;
  if (e.rubro === 'alarmas') return i.abonados ?? 0;
  if (e.rubro === 'comidaRapida') return (i.pedidos ?? 0) / 4;
  // Un comercio tiene clientes que vuelven: se cuentan los que compran en un mes, con la frecuencia típica.
  if (e.rubro === 'supermercado') return (i.compras ?? 0) / 6;
  if (e.rubro === 'ropa') return (i.prendas ?? 0) / 2;
  if (e.rubro === 'marcaOnline') return i.clientes ?? 0;
  // Una fábrica tiene pocos clientes grandes: se cuentan por las unidades que les vende (un cliente cada tantas por mes).
  if (e.familia === 'industria') return (i.unidades ?? 0) / (e.rubro === 'indumentaria' ? 2_000 : 150);
  return e.familia === 'software' ? (i.clientes ?? 0) : e.familia === 'hogar' ? (i.trabajos ?? 0) * 3 + (i.contratos ?? 0) : (i.cubiertos ?? 0) / 6;
}

const REPARTO_SEMANAL = [0.3, 0.15, 0.12, 0.12, 0.13, 0.18];

function semanaCampania(p: EstadoPartida, e: Empresa): Suceso[] {
  const fin = e.financiamiento;
  const c = fin.campania;
  if (!c) return [];
  const moneda = monedaDe(e.pais);
  const plat = INVERSORES.find((x) => x.id === c.plataformaId);
  const nombre = plat?.nombre ?? 'la plataforma';
  const sem = p.semana - c.inicio;
  if (sem < SEMANAS_CAMPANIA) {
    const at = atractivoCampania(p, e, c.meta, c.fraccion).valor;
    const parte = REPARTO_SEMANAL[Math.min(REPARTO_SEMANAL.length - 1, sem)] * (0.75 + 0.5 * siguiente(p.azar.inversion));
    const pone = redondear(Math.min(c.meta - c.recaudado, c.meta * at * parte * (1 + 0.2 * normal(p.azar.inversion))));
    if (pone > 0) {
      c.recaudado += pone;
      c.inversores += Math.max(1, Math.round(pone / deUSD(p, e.pais, e.pais === 'AR' ? 300 : 800)));
    }
    return [];
  }
  fin.campania = null;
  if (c.recaudado < c.minimo) {
    p.fundador.reputacion = limitar(p.fundador.reputacion - 1, 0, 100);
    return [{ tipo: 'alerta', titulo: `La campaña en ${nombre} no llegó al mínimo`, texto: `Se juntaron ${formatoMoneda(c.recaudado, moneda)} de ${formatoMoneda(c.meta, moneda)} (el mínimo era ${formatoMoneda(c.minimo, moneda)}). No se cobra nada y la plata vuelve a cada inversor.`, frena: true }];
  }
  const fraccion = c.fraccion * (c.recaudado / c.meta);
  emitirOrdinarias(p, e, `Inversores de ${nombre}`, c.plataformaId, c.recaudado, fraccion, `Crowdfunding en ${nombre}`, 'crowdfunding');
  const comision = redondear(c.recaudado * COMISION_CROWDFUNDING);
  gastar(p, e, 'gastosGenerales', comision, `Comisión de ${nombre} (${formatoPorcentaje(COMISION_CROWDFUNDING, 0)})`);
  p.fundador.reputacion = limitar(p.fundador.reputacion + 2, 0, 100);
  e.marketing.conocimiento = limitar(e.marketing.conocimiento + 0.02, 0.001, 0.98);
  return [
    {
      tipo: 'logro',
      titulo: `¡Campaña exitosa en ${nombre}!`,
      texto: `${formatoNumero(c.inversores)} personas pusieron ${formatoMoneda(c.recaudado, moneda)} por el ${formatoPorcentaje(fraccion, 1)} de la empresa (acciones ordinarias, sin directorio). La plataforma cobró ${formatoMoneda(comision, moneda)}. Además, la campaña hizo conocer la marca.`,
      frena: true,
    },
  ];
}

// ---------------- Ronda puente ----------------

export function pedirPuente(p: EstadoPartida, e: Empresa, montoPedido: number): Resultado {
  const fin = e.financiamiento;
  const moneda = monedaDe(e.pais);
  const ult = ultimaRondaConFondos(e);
  if (!ult) return { ok: false, mensaje: 'La ronda puente la ponen los fondos que ya invirtieron: todavía no tenés fondos como socios.' };
  if (rondaAbierta(e)) return { ok: false, mensaje: 'Tenés una ronda en marcha.' };
  const ultimaPuente = [...fin.rondas].reverse().find((r) => r.etapa === 'puente');
  if (ultimaPuente && p.semana - ultimaPuente.semana < 13) return { ok: false, mensaje: 'Ya te pusieron un puente hace poco: esperá al menos tres meses.' };
  const maximo = redondear(ult.monto * 0.25);
  const monto = redondear(montoPedido);
  if (!Number.isFinite(monto) || monto <= 0) return { ok: false, mensaje: 'Monto inválido.' };
  if (monto > maximo) return { ok: false, mensaje: `Como mucho ponen el 25% de la última ronda: ${formatoMoneda(maximo, moneda)}.` };
  // Quiénes: los fondos con acciones preferidas, en proporción a lo que tienen.
  const tenencias = new Map<string, number>();
  for (const a of fin.accionistas) {
    if (!a.inversorId || a.clase === ORDINARIAS) continue;
    const inv = INVERSORES.find((x) => x.id === a.inversorId);
    if (!inv || !['semilla', 'capitalRiesgo', 'crecimiento', 'privateEquity', 'familyOffice'].includes(inv.tipo)) continue;
    tenencias.set(a.inversorId, (tenencias.get(a.inversorId) ?? 0) + a.acciones);
  }
  if (tenencias.size === 0) return { ok: false, mensaje: 'Tus socios actuales no son fondos que pongan puentes.' };
  const lider = INVERSORES.find((x) => x.id === ult.serie.inversorLider);
  const confianza = fin.directorio.confianza;
  const ev = evaluarEtapa(p, e, ult.serie.etapa as EtapaRonda);
  const paciencia = lider?.personalidad.paciencia ?? 0.5;
  const prob = limitar((confianza - 40) / 50 + (ev.puntaje - 0.4) + 0.4 * (paciencia - 0.5) + (humorPara(p, e) - 1) * 0.3, 0.05, 0.95);
  const pasos = [
    `Confianza del directorio en vos: ${formatoNumero(confianza, 0)}/100.`,
    `Cómo ven la empresa: ${formatoNumero(ev.puntaje * 100, 0)}/100.`,
    `${lider?.nombre ?? 'El fondo líder'} es ${paciencia >= 0.6 ? 'paciente' : paciencia <= 0.4 ? 'apurado' : 'ni muy paciente ni muy apurado'}.`,
    `Chances de que pongan la plata: ${formatoPorcentaje(prob, 0)}.`,
  ];
  if (!sucede(p.azar.inversion, prob)) {
    fin.directorio.confianza = limitar(confianza - 5, 0, 100);
    return { ok: false, mensaje: 'Tus inversores no quieren poner más plata por ahora: quieren ver que los números mejoran antes. Pedirlo bajó un poco su confianza.', pasos };
  }
  const marca = fin.marca?.postMoney ?? ult.serie.monto * 5;
  const castigo = confianza < 55 ? 0.7 : 1;
  const tope = redondear(marca * castigo);
  const total = [...tenencias.values()].reduce((s, x) => s + x, 0);
  const tasa = p.mundo.paises[e.pais].tasaBase + 0.03;
  let dado = 0;
  const ids = [...tenencias.keys()];
  ids.forEach((id, i) => {
    const parte = i === ids.length - 1 ? monto - dado : redondear((monto * tenencias.get(id)!) / total);
    dado += parte;
    if (parte <= 0) return;
    const nombre = INVERSORES.find((x) => x.id === id)?.nombre ?? id;
    emitirConvertible(p, e, { instrumento: 'nota', preMoney: tope - parte, monto: parte, descuento: 0.2, tasaAnual: tasa, etapa: 'puente' }, nombre, id, parte);
  });
  pasos.push(`Notas convertibles con 20% de descuento, ${formatoPorcentaje(tasa, 0)} de interés anual y tope de ${formatoMoneda(tope, moneda)}${castigo < 1 ? ' (30% menos que la última ronda: la confianza está baja)' : ' (la valuación de la última ronda)'}.`);
  return { ok: true, mensaje: `Tus inversores pusieron una ronda puente de ${formatoMoneda(monto, moneda)} en notas convertibles. Se convierten en la próxima ronda con precio.`, pasos };
}

// ---------------- Cambio de sociedad ----------------

export function cambiarSociedad(p: EstadoPartida, e: Empresa, sociedadId: string, delaware: boolean): Resultado {
  const moneda = monedaDe(e.pais);
  if (e.cambioSociedad) return { ok: false, mensaje: 'Ya hay un cambio de sociedad en trámite.' };
  const soc = PAISES[e.pais].sociedades.find((s) => s.id === sociedadId);
  if (!soc) return { ok: false, mensaje: 'Tipo de sociedad desconocido.' };
  if (delaware && e.pais === 'US') return { ok: false, mensaje: 'En EE. UU. alcanza con pasar a C-Corp (que ya es una sociedad de Delaware).' };
  if (delaware && e.delaware) return { ok: false, mensaje: 'Ya tenés una sociedad en Delaware.' };
  if (!delaware && sociedadId === e.sociedad) return { ok: false, mensaje: 'Ya tenés ese tipo de sociedad.' };
  let costo = 0;
  const pasos: string[] = [];
  if (sociedadId !== e.sociedad) {
    const c = localHoy(p, e.pais, soc.costoAlta) + desdeUSD(p, e.pais, 2000, 'servicios');
    costo += c;
    pasos.push(`Transformar la sociedad en ${soc.nombre}: ${formatoMoneda(c, moneda)} (alta, abogados y escribano).`);
  }
  if (delaware) {
    const c = deUSD(p, e.pais, 25000);
    costo += c;
    pasos.push(`Armar una C-Corp en Delaware dueña de tu empresa local (el "flip"): ${formatoMoneda(c, moneda)} en abogados de los dos países. Después cuesta unos US$ 900 por mes mantenerla.`);
  }
  const semanas = Math.max(2, sociedadId !== e.sociedad ? soc.semanasAlta : 0, delaware ? 8 : 0);
  gastar(p, e, 'gastosGenerales', costo, delaware ? 'Abogados: sociedad en Delaware' : `Cambio de sociedad a ${soc.nombre}`);
  e.cambioSociedad = { hacia: sociedadId, delaware, listo: p.semana + semanas };
  pasos.push(`Tarda unas ${semanas} semanas.`);
  return { ok: true, mensaje: `Empezó el trámite. En ${semanas} semanas ${delaware ? 'vas a tener la sociedad en Delaware' : `la empresa pasa a ser ${soc.nombre}`}.`, pasos };
}

function semanaSociedad(p: EstadoPartida, e: Empresa): Suceso[] {
  const c = e.cambioSociedad;
  if (!c || p.semana < c.listo) return [];
  e.sociedad = c.hacia;
  if (c.delaware) e.delaware = true;
  e.cambioSociedad = null;
  const soc = PAISES[e.pais].sociedades.find((s) => s.id === c.hacia);
  return [{ tipo: 'empresa', titulo: c.delaware ? 'Ya tenés sociedad en Delaware' : `La empresa ya es ${soc?.nombre ?? c.hacia}`, texto: c.delaware ? 'Ahora podés hablar con fondos de EE. UU. que invierten en tu país.' : 'Ahora los fondos que piden una sociedad apta pueden invertir.', frena: false }];
}

/** Lo semanal de estas fuentes. */
export function semanaFuentes(p: EstadoPartida, e: Empresa): Suceso[] {
  return [...semanaProgramas(p, e), ...semanaCampania(p, e), ...semanaSociedad(p, e)];
}

