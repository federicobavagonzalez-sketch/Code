// Familia 1 · Software — rubro App de consumo (hábitos y entrenamiento).
// Embudo: instalación → prueba gratis → suscripción. La tienda de apps cobra por vos y se queda con una parte.
// Las reseñas mueven todo: con buena calificación, los anuncios rinden más y la tienda te muestra sola.

import { mercadoEpoca } from '../mundo/tecnologias';
import { RUBRO_APP } from '../../datos/rubros/app';
import type { DatosFuncionApp } from '../../datos/tipos';
import { estadoResultados, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, datosPais, desdeUSD, fechaDe, importadoUSD, limitar, monedaDe } from '../contexto';
import { poisson, redondeoAleatorio, sucede, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, capacidadArea, indemnizacion, personas, sueldoArea, totalPersonas } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, devengarDiferido, gastar, vender } from '../empresa/finanzas';
import type { CohorteApp, Empresa, EstadoApp, EstadoPartida, MesApp, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';
import { accionProducto, construir, estaLanzada, horasIngenieria, semanasConstruidas } from './producto';

const D = RUBRO_APP;

function op(e: Empresa): EstadoApp {
  if (e.operacion.tipo !== 'app') throw new Error('La empresa no es una app de consumo');
  return e.operacion;
}

export function funcionApp(id: string): DatosFuncionApp {
  const f = D.funciones.find((x) => x.id === id);
  if (!f) throw new Error(`Función desconocida: ${id}`);
  return f;
}

function tieneEfecto(o: EstadoApp, efecto: DatosFuncionApp['efecto']): boolean {
  return o.funciones.some((f) => f.estado === 'lanzada' && funcionApp(f.id).efecto === efecto);
}

function mesVacio(): MesApp {
  return { instalaciones: 0, instalacionesPagas: 0, nuevos: 0, bajas: 0, suscriptoresInicio: 0, mrrInicio: 0, mrrPerdido: 0, gastoAdquisicion: 0, comisionTienda: 0, ventasBrutas: 0 };
}

export function suscriptores(o: EstadoApp): number {
  return o.cohortes.reduce((s, c) => s + c.suscriptores, 0);
}

export function mrrApp(o: EstadoApp): Centavos {
  return o.cohortes.reduce((s, c) => s + c.suscriptores * c.precioMes, 0);
}

export function valorFunciones(o: EstadoApp): number {
  let v = 0;
  for (const f of o.funciones) if (f.estado === 'lanzada') v += funcionApp(f.id).valor;
  return Math.min(100, v);
}

/**
 * Contenido nuevo: hace falta gente que arme rutinas y programas para que la app no aburra (más con clases
 * en video, y más cuando hay muchos usuarios que ya vieron todo).
 */
function frescura(p: EstadoPartida, e: Empresa, o: EstadoApp): { valor: number; necesarios: number } {
  const necesarios = 1 + (estaLanzada(o, 'video') ? 2 : 0) + Math.min(4, Math.floor(suscriptores(o) / 40_000));
  return { valor: limitar(capacidadArea(p, e, 'contenido').valor / necesarios, 0, 1.2), necesarios };
}

/** Calidad que percibe la gente (0..100). */
export function calidadApp(p: EstadoPartida, e: Empresa, o: EstadoApp): { valor: number; pasos: string[] } {
  const v = valorFunciones(o);
  const fr = frescura(p, e, o);
  const castigo = o.deudaTecnica * 0.12 + o.desactualizacion * 0.3 + (o.caida > 0 ? 12 : 0);
  const valor = limitar(10 + v * 0.75 + fr.valor * 12 - castigo, 0, 100);
  return {
    valor,
    pasos: [
      `Funciones lanzadas: ${formatoNumero(v)} puntos de valor (× 0,75)`,
      `Contenido nuevo: ${formatoPorcentaje(Math.min(1, fr.valor), 0)} de lo que necesita la app (${fr.necesarios} creadores) → hasta +12`,
      `Menos ${formatoNumero(castigo, 0)} por la deuda técnica${o.desactualizacion > 0.5 ? ', el atraso en actualizaciones' : ''}${o.caida > 0 ? ' y la caída' : ''}`,
      `= ${formatoNumero(valor, 0)}/100`,
    ],
  };
}

/** La mejor app de la competencia: contra ella te comparan las reseñas y los que se dan de baja. */
export function calidadLider(e: Empresa): number {
  const comps = competidoresActivos(e.mercados[0]);
  return comps.length > 0 ? Math.max(...comps.map((c) => c.calidad)) : 60;
}

/** Semanas-ingeniero por semana que pide mantener la app al día (una vez en la tienda). */
export function necesidadActualizacionApp(o: EstadoApp): number {
  if (!estaLanzada(o, 'mvp')) return 0;
  const lanzadas = o.funciones.filter((f) => f.estado === 'lanzada').length;
  return D.actualizacion.base + D.actualizacion.porFuncion * lanzadas + activos(o) / D.actualizacion.usuariosPorProgramador;
}

/** Parte de los celulares a los que llegás: sin versión para Android, solo los iPhone. */
function alcancePlataforma(e: Empresa, o: EstadoApp): number {
  return estaLanzada(o, 'android') ? 1 : datosPais(e.pais).cuotaIphone;
}

function precioRef(p: EstadoPartida, e: Empresa): Centavos {
  return desdeUSD(p, e.pais, D.precioMensual[e.segmento], 'software');
}

function descuentoAnual(o: EstadoApp): number {
  return o.precios.mensual > 0 ? limitar(1 - o.precios.anual / (12 * o.precios.mensual), -1, 0.9) : 0;
}

/** Cuántos eligen el plan anual: más cuanto más descuento tiene. */
export function fraccionAnual(o: EstadoApp): number {
  return limitar(0.15 + descuentoAnual(o), 0.05, 0.8);
}

/** Lo que paga en promedio por mes un suscriptor nuevo. */
function precioMesPromedio(o: EstadoApp): Centavos {
  const fa = fraccionAnual(o);
  return redondear(o.precios.mensual * (1 - fa) + (o.precios.anual / 12) * fa);
}

export function comisionTienda(o: EstadoApp): { valor: number; pasos: string[] } {
  const chica = o.ventasAnualesUSD < D.comisionTienda.umbralAnualUSD;
  const base = chica ? D.comisionTienda.chica : D.comisionTienda.grande;
  const valor = limitar(base + o.ajusteComision, 0.05, 0.4);
  return {
    valor,
    pasos: [
      chica
        ? `Facturás menos de US$ ${formatoNumero(D.comisionTienda.umbralAnualUSD)} por año: la tienda se queda con el ${formatoPorcentaje(D.comisionTienda.chica, 0)} (programa para desarrolladores chicos)`
        : `Facturás más de US$ ${formatoNumero(D.comisionTienda.umbralAnualUSD)} por año: la tienda se queda con el 30% el primer año de cada suscriptor y el 15% después (en promedio, ${formatoPorcentaje(D.comisionTienda.grande, 0)})`,
      ...(o.ajusteComision !== 0 ? [`${o.ajusteComision < 0 ? '−' : '+'} ${formatoPorcentaje(Math.abs(o.ajusteComision), 0)} por cambios en las reglas de las tiendas`] : []),
      `= ${formatoPorcentaje(valor, 0)} de cada pago`,
    ],
  };
}

function coberturaAtencion(p: EstadoPartida, e: Empresa, o: EstadoApp): number {
  const nec = (suscriptores(o) + o.usuariosGratis * 0.1) / D.suscriptoresPorAgente;
  if (nec < 0.05) return 1.2;
  return capacidadArea(p, e, 'soporte').valor / nec;
}

/** Factor de bajas por producto, precio y avisos (1 = como la app promedio). */
function factorBajas(p: EstadoPartida, e: Empresa, o: EstadoApp): { valor: number; pasos: string[] } {
  const cal = calidadApp(p, e, o).valor;
  const lider = calidadLider(e);
  const fCal = limitar(1 - (cal - lider) / 80, 0.75, 1.4);
  const ref = precioRef(p, e);
  const prom = suscriptores(o) > 0 ? mrrApp(o) / suscriptores(o) : precioMesPromedio(o);
  const precioRel = ref > 0 ? prom / ref : 1;
  const fPrecio = limitar(Math.sqrt(Math.max(0.2, precioRel)), 0.6, 1.6);
  const fRet = tieneEfecto(o, 'retencion') ? 0.88 : 1;
  const fSocial = tieneEfecto(o, 'social') ? 0.92 : 1;
  const fAvisos = 1 - 0.1 * o.notificaciones;
  const fGigante = o.gigante > 0 ? 1.35 : 1;
  const fCaida = o.caida > 0 ? 1.5 : 1;
  const valor = fCal * fPrecio * fRet * fSocial * fAvisos * fGigante * fCaida;
  const pasos = [
    `× ${formatoNumero(fCal, 2)} por la calidad (${formatoNumero(cal, 0)}/100, contra ${formatoNumero(lider, 0)} de la mejor de la competencia)`,
    `× ${formatoNumero(fPrecio, 2)} por el precio (${formatoPorcentaje(precioRel, 0)} del de referencia)`,
  ];
  if (fRet < 1) pasos.push('× 0,88 por los recordatorios inteligentes');
  if (fSocial < 1) pasos.push('× 0,92 por los desafíos con amigos');
  if (o.notificaciones > 0) pasos.push(`× ${formatoNumero(fAvisos, 2)} por las notificaciones (insistir retiene, pero molesta)`);
  if (fGigante > 1) pasos.push('× 1,35 porque un gigante regala algo parecido');
  if (fCaida > 1) pasos.push('× 1,5 por la caída');
  return { valor, pasos };
}

export function churnMensualApp(p: EstadoPartida, e: Empresa, o: EstadoApp): { valor: number; pasos: string[] } {
  const f = factorBajas(p, e, o);
  const valor = limitar(D.churnMensual * f.valor, 0.01, 0.6);
  return { valor, pasos: [`Base del rubro: ${formatoPorcentaje(D.churnMensual, 0)} de los suscriptores mensuales deja de pagar cada mes`, ...f.pasos, `= ${formatoPorcentaje(valor, 1)} por mes`] };
}

function renovacionAnual(p: EstadoPartida, e: Empresa, o: EstadoApp): number {
  // Aun las mejores apps pierden a casi la mitad de los anuales al cumplir el año.
  return limitar(D.renovacionAnual * (2 - factorBajas(p, e, o).valor), 0.1, 0.6);
}

/** Calificación hacia la que van las reseñas nuevas. */
export function calificacionObjetivo(p: EstadoPartida, e: Empresa, o: EstadoApp): { valor: number; pasos: string[] } {
  const cal = calidadApp(p, e, o).valor;
  const lider = calidadLider(e);
  const porCalidad = (cal - lider) / 55;
  const porAvisos = -0.5 * o.notificaciones;
  const porAnuncios = o.precios.publicidad && o.precios.prueba === 'gratis' ? -0.25 : 0;
  const cob = coberturaAtencion(p, e, o);
  const porAtencion = (Math.min(1, cob) - 0.6) * 0.4;
  const porCaida = o.caida > 0 ? -1.2 : 0;
  const valor = limitar(D.calificacionBase + porCalidad + porAvisos + porAnuncios + porAtencion + porCaida, 1, 4.9);
  const pasos = [
    `Base: ${formatoNumero(D.calificacionBase, 1)} estrellas con una app tan buena como la mejor de la competencia`,
    `${porCalidad >= 0 ? '+' : '−'} ${formatoNumero(Math.abs(porCalidad), 2)} por la calidad (${formatoNumero(cal, 0)}/100 contra ${formatoNumero(lider, 0)})`,
    `${porAtencion >= 0 ? '+' : '−'} ${formatoNumero(Math.abs(porAtencion), 2)} por cómo contestás consultas y reseñas`,
  ];
  if (porAvisos < 0) pasos.push(`− ${formatoNumero(-porAvisos, 2)} por las notificaciones`);
  if (porAnuncios < 0) pasos.push('− 0,25 por la publicidad a los usuarios gratis');
  if (porCaida < 0) pasos.push('− 1,2 mientras la app está caída');
  pasos.push(`= ${formatoNumero(valor, 1)} estrellas (las reseñas viejas pesan: la calificación se mueve de a poco)`);
  return { valor, pasos };
}

/** Cómo convierte la ficha de la tienda: con 4,5 estrellas instala casi todo el que llega; con 3, la mitad. */
function factorFicha(o: EstadoApp): number {
  return limitar(Math.pow(o.calificacion / 4.2, 2), 0.3, 1.25);
}

function activos(o: EstadoApp): number {
  return suscriptores(o) + o.usuariosGratis + o.semana.instalaciones * 2;
}

function costoServidoresMensual(p: EstadoPartida, e: Empresa, o: EstadoApp): Centavos {
  const mult = (estaLanzada(o, 'video') ? 2 : 1) * (estaLanzada(o, 'ia') ? 1.8 : 1);
  return redondear(activos(o) * importadoUSD(p, e.pais, D.servidorUsuarioUSD) * mult);
}

function agregarCohorte(o: EstadoApp, semana: number, anual: boolean, precioMes: Centavos): CohorteApp {
  const ex = o.cohortes.find((c) => c.semana === semana && c.anual === anual && c.precioMes === precioMes);
  if (ex) return ex;
  const c: CohorteApp = { semana, suscriptores: 0, precioMes, anual };
  o.cohortes.push(c);
  return c;
}

function compactar(o: EstadoApp, semanaActual: number): void {
  const nuevas: CohorteApp[] = [];
  const claves = new Map<number, CohorteApp>();
  for (const c of o.cohortes) {
    if (c.suscriptores <= 0) continue;
    if (!c.anual && semanaActual - c.semana > 26) {
      const ex = claves.get(c.precioMes);
      if (ex) {
        ex.suscriptores += c.suscriptores;
        continue;
      }
      claves.set(c.precioMes, c);
    }
    nuevas.push(c);
  }
  o.cohortes = nuevas;
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, _op: OpcionesCreacion): EstadoApp {
  const mensual = redondear(desdeUSD(p, e.pais, D.precioMensual[e.segmento], 'software'));
  const prueba = e.modelo === 'freemium' ? 'gratis' : e.modelo === 'pago' ? 'ninguna' : 'prueba7';
  e.mercados.push(crearMercado(p, az, `Apps de entrenamiento en ${datosPais(e.pais).nombre}`, D.nombresCompetidores, 6, D.calidadCompetidores, 0, e.pais === 'US' ? 3_000_000 : 500_000));
  return {
    tipo: 'app',
    funciones: D.funciones.map((f) => ({ id: f.id, progreso: 0, estado: 'pendiente' as const })),
    hojaDeRuta: ['mvp', 'android', 'planes', 'recordatorios', 'video', 'reloj', 'social', 'nutricion', 'programas', 'ia'],
    deudaTecnica: 5,
    velocidad: 0.5,
    asignacionDeuda: 0.1,
    precios: { mensual, anual: redondear(mensual * D.mesesPlanAnual), prueba, publicidad: false },
    notificaciones: 0.3,
    cohortes: [],
    usuariosGratis: 0,
    calificacion: D.calificacionBase,
    resenas: 0,
    destacada: 0,
    desactualizacion: 0,
    viral: 0,
    caida: 0,
    disponibilidad: [],
    costoAnuncios: 1,
    gigante: 0,
    ajusteComision: 0,
    ventasAnualesUSD: 0,
    semana: { instalaciones: 0, pagas: 0, organicas: 0, recomendaciones: 0, pruebas: 0, nuevos: 0, bajas: 0, mrrNuevo: 0, mrrPerdido: 0, activos: 0 },
    meses: [],
    mesActual: mesVacio(),
  };
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  comprarBien(p, e, 'Computadoras y celulares de prueba', desdeUSD(p, e.pais, 3_500, 'software'), 36);
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const ep = p.mundo.paises[e.pais];
  const dp = datosPais(e.pais);
  const f = fechaDe(p);
  const s = (o.semana = { instalaciones: 0, pagas: 0, organicas: 0, recomendaciones: 0, pruebas: 0, nuevos: 0, bajas: 0, mrrNuevo: 0, mrrPerdido: 0, activos: 0 });

  // 1) Ingeniería: mantener la app al día va antes que las funciones nuevas; si no alcanza, la app envejece.
  let horas = horasIngenieria(p, e, o);
  const necAct = necesidadActualizacionApp(o);
  if (necAct > 0) {
    const usado = Math.min(necAct, horas);
    horas -= usado;
    const cubierto = usado / necAct;
    o.desactualizacion = limitar(o.desactualizacion + (1 - cubierto) * 0.6 - cubierto * 0.4, 0, 100);
  }
  const sucesos = construir(p, e, o, D.funciones, horas, {
    titulo: '¡Tu app ya está en la tienda!',
    texto: 'Ya se puede bajar (por ahora, solo en iPhone). Ahora hay que conseguir instalaciones: anuncios, una buena ficha en la tienda y que la gente la recomiende.',
  });
  const listo = estaLanzada(o, 'mvp');
  const cal = calidadApp(p, e, o).valor;
  const mercado = e.mercados[0];
  const comps = competidoresActivos(mercado);

  // 2) Mercado: gente que busca una app del nicho esta semana (a la que tu app llega).
  const alcance = alcancePlataforma(e, o);
  const interesados = dp.poblacion * dp.adopcionCelular * D.fraccionNicho * D.pesoSegmento[e.segmento];
  const buscan = (interesados * D.enMercadoAnual) / 52 * D.estacionalidad[f.mes] * efectoEconomia(ep, D.sensibilidad.economia) * mercadoEpoca(p, e.rubro) * alcance;

  const ref = precioRef(p, e);
  const precioRel = ref > 0 ? precioMesPromedio(o) / ref : 1;
  const elasticidad = D.elasticidad[e.segmento];
  let atrComp = 0;
  for (const c of comps) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
  if (o.gigante > 0) atrComp += atractivo({ calidad: 50, precioRelativo: 0.15, conocimiento: 0.8 }, elasticidad);
  const atrNo = 1.2;
  const atrUs = atractivo({ calidad: cal, precioRelativo: precioRel, conocimiento: 1 }, elasticidad);
  const elegido = atrUs / (atrUs + atrComp + atrNo);
  const atrUsMercado = atractivo({ calidad: cal, precioRelativo: precioRel, conocimiento: e.marketing.conocimiento }, elasticidad);
  const totalMercado = atrUsMercado + atrComp;
  mercado.participacion = listo ? atrUsMercado / Math.max(1e-9, totalMercado) : 0;
  for (const c of comps) {
    const a = atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
    c.participacion = a / Math.max(1e-9, totalMercado);
    c.ventasSemana = buscan * (a / (totalMercado + atrNo));
  }

  if (listo) {
    // Instalaciones pagas: anuncios (rinden más con buena ficha; se encarecen en diciembre).
    const ficha = factorFicha(o);
    let alcanceMarca = 0;
    for (const c of D.canales) {
      const mult = o.costoAnuncios * D.estacionalidadAnuncios[f.mes];
      const ef = efectoCanal(p, e, c, buscan, mult);
      s.pagas += ef.contactos * ficha;
      alcanceMarca += (ef.contactos / Math.max(1, buscan)) * c.construyeMarca * 0.12;
    }
    // Orgánicas: la tienda te muestra cuando buscan (más si te destacó) y te buscan por nombre.
    const destacada = o.destacada > 0 ? 4 : 1;
    s.organicas = buscan * 0.03 * elegido * ficha * destacada + buscan * e.marketing.conocimiento * 0.04 * ficha;
    // Recomendaciones de quien ya la usa.
    const social = tieneEfecto(o, 'social') ? 2.5 : 1;
    const viral = o.viral > 0 ? 6 : 1;
    s.recomendaciones = (suscriptores(o) + o.usuariosGratis * 0.4) * 0.0015 * social * viral * Math.pow(o.calificacion / 4, 2);
    s.instalaciones = poisson(az, Math.min(buscan * 0.9, s.pagas + s.organicas + s.recomendaciones));
    alcanceMarca += (s.instalaciones * 0.002) / Math.max(1, buscan) + (o.destacada > 0 ? 0.002 : 0);
    actualizarConocimiento(e, alcanceMarca);

    // De la instalación al pago.
    const x = elegido / 0.3;
    const fElegido = (2 * x) / (1 + x);
    const avisos = 1 + o.notificaciones * 0.15;
    let nuevos = 0;
    if (o.precios.prueba === 'prueba7') {
      s.pruebas = s.instalaciones * D.tasaPrueba * (0.7 + 0.3 * fElegido);
      nuevos = poisson(az, s.pruebas * D.conversionPrueba * fElegido * avisos);
      o.usuariosGratis = 0;
    } else if (o.precios.prueba === 'ninguna') {
      nuevos = poisson(az, s.instalaciones * D.conversionDirecta * fElegido);
      o.usuariosGratis = 0;
    } else {
      o.usuariosGratis += redondeoAleatorio(az, s.instalaciones * 0.85);
      const fBaja = limitar(1.4 - cal / 100, 0.7, 1.3) * (o.precios.publicidad ? 1.15 : 1) * (tieneEfecto(o, 'retencion') ? 0.9 : 1);
      const bajasGratis = 1 - Math.pow(1 - Math.min(0.9, D.bajaGratisMensual * fBaja), 12 / 52);
      o.usuariosGratis -= redondeoAleatorio(az, o.usuariosGratis * bajasGratis);
      const sacarAnuncios = o.precios.publicidad ? 1.2 : 1;
      nuevos = Math.min(o.usuariosGratis, poisson(az, o.usuariosGratis * D.conversionGratisMensual * MESES_POR_SEMANA * fElegido * (1 + o.notificaciones * 0.3) * sacarAnuncios));
      o.usuariosGratis -= nuevos;
    }
    if (nuevos > 0) {
      const anuales = redondeoAleatorio(az, nuevos * fraccionAnual(o));
      const mensuales = nuevos - anuales;
      const com = comisionTienda(o).valor;
      if (mensuales > 0) agregarCohorte(o, p.semana, false, o.precios.mensual).suscriptores += mensuales;
      if (anuales > 0) {
        const precioMes = redondear(o.precios.anual / 12);
        agregarCohorte(o, p.semana, true, precioMes).suscriptores += anuales;
        const bruto = o.precios.anual * anuales;
        vender(p, e, bruto, 'Planes anuales (cobrados por la tienda)', { diferido: true, comision: com, plazoSemanas: D.semanasCobroTienda, origen: 'tienda' });
        o.mesActual.ventasBrutas += bruto;
        o.mesActual.comisionTienda += redondear(bruto * com);
      }
      s.nuevos = nuevos;
      s.mrrNuevo = o.precios.mensual * mensuales + redondear(o.precios.anual / 12) * anuales;
      o.mesActual.nuevos += nuevos;
    }
    o.mesActual.instalaciones += s.instalaciones;
    o.mesActual.instalacionesPagas += Math.min(s.instalaciones, s.pagas);
  }

  // 3) Bajas.
  const ch = churnMensualApp(p, e, o).valor;
  const probSemana = 1 - Math.pow(1 - ch, 12 / 52);
  const renueva = renovacionAnual(p, e, o);
  const com = comisionTienda(o).valor;
  for (const c of o.cohortes) {
    if (c.suscriptores <= 0) continue;
    if (!c.anual) {
      const b = Math.min(c.suscriptores, redondeoAleatorio(az, c.suscriptores * probSemana));
      c.suscriptores -= b;
      s.bajas += b;
      s.mrrPerdido += b * c.precioMes;
    } else if (p.semana > c.semana && (p.semana - c.semana) % 52 === 0) {
      const b = Math.min(c.suscriptores, redondeoAleatorio(az, c.suscriptores * (1 - renueva)));
      c.suscriptores -= b;
      s.bajas += b;
      s.mrrPerdido += b * c.precioMes;
      if (c.suscriptores > 0) {
        const bruto = c.precioMes * 12 * c.suscriptores;
        vender(p, e, bruto, 'Renovación de planes anuales', { diferido: true, comision: com, plazoSemanas: D.semanasCobroTienda, origen: 'tienda' });
        o.mesActual.ventasBrutas += bruto;
        o.mesActual.comisionTienda += redondear(bruto * com);
      }
    }
  }
  o.mesActual.bajas += s.bajas;
  o.mesActual.mrrPerdido += s.mrrPerdido;

  // 4) Ingresos de la semana: mensuales (la tienda paga a ~6 semanas), anuales que se devengan, publicidad y compras.
  let mensual = 0;
  let anual = 0;
  for (const c of o.cohortes) {
    if (c.anual) anual += c.suscriptores * c.precioMes;
    else mensual += c.suscriptores * c.precioMes;
  }
  if (mensual > 0) {
    const bruto = redondear(mensual * MESES_POR_SEMANA);
    vender(p, e, bruto, 'Suscripciones mensuales (cobradas por la tienda)', { comision: com, plazoSemanas: D.semanasCobroTienda, origen: 'tienda' });
    o.mesActual.ventasBrutas += bruto;
    o.mesActual.comisionTienda += redondear(bruto * com);
  }
  if (anual > 0) devengarDiferido(p, e, redondear(anual * MESES_POR_SEMANA), 'Planes anuales: parte del mes');
  if (o.precios.publicidad && o.usuariosGratis > 0) {
    const pub = redondear(o.usuariosGratis * desdeUSD(p, e.pais, D.publicidadUSD, 'software') * MESES_POR_SEMANA);
    if (pub > 0) vender(p, e, pub, 'Publicidad a usuarios gratis', { plazoSemanas: 8, origen: 'publicidad' });
  }
  if (tieneEfecto(o, 'compras')) {
    const bruto = redondear((suscriptores(o) + o.usuariosGratis) * desdeUSD(p, e.pais, D.comprasUSD, 'software') * MESES_POR_SEMANA);
    if (bruto > 0) {
      vender(p, e, bruto, 'Programas comprados dentro de la app', { comision: com, plazoSemanas: D.semanasCobroTienda, origen: 'tienda' });
      o.mesActual.ventasBrutas += bruto;
      o.mesActual.comisionTienda += redondear(bruto * com);
    }
  }

  // 5) Costos: servidores (en dólares), oficina, herramientas y la cuenta de desarrollador.
  s.activos = activos(o);
  const serv = costoServidoresMensual(p, e, o);
  if (serv > 0) gastar(p, e, 'servidores', redondear(serv * MESES_POR_SEMANA), 'Servidores en la nube', { iva: true });
  const gente = totalPersonas(e) + 1;
  const oficina = desdeUSD(p, e.pais, gente <= 3 ? 0 : 420 * gente, 'alquileres');
  if (oficina > 0) gastar(p, e, 'alquileres', redondear(oficina * MESES_POR_SEMANA), gente <= 12 ? 'Coworking' : 'Alquiler de oficina', { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 120 + 50 * gente, 'software') * MESES_POR_SEMANA), 'Herramientas, licencias y cuentas de las tiendas', { iva: true });

  // 6) Reseñas: las nuevas van hacia la calificación que merece la app; las viejas pesan cada vez menos.
  if (listo) {
    const objetivo = calificacionObjetivo(p, e, o).valor;
    const nuevas = s.instalaciones * 0.02 + 1;
    o.resenas = o.resenas * 0.985;
    o.calificacion = limitar((o.calificacion * o.resenas + objetivo * nuevas) / (o.resenas + nuevas), 1, 5);
    o.resenas += nuevas;
    // La tienda destaca de vez en cuando a las apps muy bien calificadas.
    if (o.destacada <= 0 && o.calificacion >= 4.4 && sucede(az, 0.003 * (cal / 60))) {
      o.destacada = 3;
      sucesos.push({ tipo: 'empresa', titulo: 'La tienda destacó tu app', texto: 'Aparecés en la portada de la tienda por unas semanas: llegan muchas instalaciones sin pagar anuncios.', frena: false });
    }
  }
  if (o.destacada > 0) o.destacada--;
  if (o.viral > 0) o.viral--;
  if (o.caida > 0) o.caida--;
  if (o.gigante > 0) o.gigante--;
  if (o.costoAnuncios > 1) o.costoAnuncios = Math.max(1, o.costoAnuncios - 0.003);
  o.disponibilidad.push(o.caida > 0 ? 0.96 : listo ? 0.9995 - o.deudaTecnica * 0.00002 : 1);
  if (o.disponibilidad.length > 13) o.disponibilidad.shift();
  compactar(o, p.semana);
  return sucesos;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  o.mesActual.gastoAdquisicion = e.libro.mes.movimientos.marketing ?? 0;
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.ventasAnualesUSD = o.meses.slice(-12).reduce((s, m) => s + aUSD(p, e.pais, m.ventasBrutas), 0);
  o.mesActual = { ...mesVacio(), suscriptoresInicio: suscriptores(o), mrrInicio: mrrApp(o) };

  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + p.mundo.paises[e.pais].inflacionAnual, 1 / 12);
    o.precios.mensual = redondear(o.precios.mensual * inf);
    o.precios.anual = redondear(o.precios.anual * inf);
    for (const c of o.cohortes) if (!c.anual) c.precioMes = redondear(c.precioMes * inf);
  }

  const m = e.mercados[0];
  const ref = precioRef(p, e);
  const haceUnAnio = e.historial.length >= 12 ? e.historial[e.historial.length - 12].indicadores['participacion'] ?? 0 : 0;
  return mesCompetidores(p, m, {
    precioRelativo: ref > 0 ? precioMesPromedio(o) / ref : 1,
    calidad: calidadApp(p, e, o).valor,
    participacion: m.participacion,
    participacionHaceUnAnio: haceUnAnio,
    ventasSemanaUSDReferencia: D.precioMensual[e.segmento] * 400,
  }, az, D.nombresCompetidores, D.calidadCompetidores, 0, e.pais === 'US' ? 3_000_000 : 500_000);
}

// ---------------- Acciones ----------------

function accion(_p: EstadoPartida, e: Empresa, a: Record<string, unknown>, _az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const prod = accionProducto(o, D.funciones, a);
  if (prod) return prod;
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  switch (a.tipo) {
    case 'precios': {
      const pr = o.precios;
      const pos = (k: string) => {
        const v = num(k);
        return Number.isFinite(v) && v > 0 ? redondear(v) : null;
      };
      pr.mensual = pos('mensual') ?? pr.mensual;
      pr.anual = pos('anual') ?? pr.anual;
      if (pr.anual > pr.mensual * 12) pr.anual = pr.mensual * 12;
      if (a.prueba === 'ninguna' || a.prueba === 'prueba7' || a.prueba === 'gratis') {
        if (a.prueba !== 'gratis' && pr.prueba === 'gratis' && o.usuariosGratis > 0) o.usuariosGratis = 0;
        pr.prueba = a.prueba;
      }
      if (typeof a.publicidad === 'boolean') pr.publicidad = a.publicidad;
      return { ok: true, mensaje: 'Precios actualizados para los suscriptores nuevos.' };
    }
    case 'notificaciones': {
      const v = num('valor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.notificaciones = limitar(v, 0, 1);
      return { ok: true, mensaje: 'Listo.' };
    }
    case 'repreciar': {
      // Pasar el precio nuevo a los suscriptores mensuales actuales: la tienda les avisa y algunos se van.
      const nuevo = o.precios.mensual;
      let afectados = 0;
      for (const c of o.cohortes) {
        if (c.anual || c.precioMes >= nuevo) continue;
        const suba = nuevo / c.precioMes - 1;
        const seVan = Math.round(c.suscriptores * Math.min(0.6, suba * 0.5));
        c.suscriptores -= seVan;
        c.precioMes = nuevo;
        afectados += c.suscriptores;
        o.mesActual.bajas += seVan;
      }
      return { ok: true, mensaje: `Se actualizó el precio a ${formatoNumero(afectados)} suscriptores. Algunos se dieron de baja por la suba.` };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function crecimientoMRR(e: Empresa): { valor: number; pasos: string[] } {
  const h = e.historial;
  if (h.length < 4) return { valor: 0, pasos: ['Hacen falta al menos 4 meses de historia.'] };
  const ahora = h[h.length - 1].indicadores['mrr'] ?? 0;
  const antes = h[h.length - 4].indicadores['mrr'] ?? 0;
  if (antes <= 0) return { valor: 0, pasos: ['Hace 3 meses no había suscriptores.'] };
  const v = Math.pow(ahora / antes, 1 / 3) - 1;
  return { valor: v, pasos: [`Ingresos por suscripciones hace 3 meses: ${formatoNumero(antes / 100, 0)}; ahora: ${formatoNumero(ahora / 100, 0)}`, `Crecimiento mensual compuesto = ${formatoPorcentaje(v)}`] };
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const mrr = mrrApp(o);
  const subs = suscriptores(o);
  const ult = o.meses.slice(-3);
  const inst3 = ult.reduce((s, m) => s + m.instalaciones, 0);
  const pagas3 = ult.reduce((s, m) => s + m.instalacionesPagas, 0);
  const nuevos3 = ult.reduce((s, m) => s + m.nuevos, 0);
  const bajas3 = ult.reduce((s, m) => s + m.bajas, 0);
  const ini3 = ult.length > 0 ? ult.reduce((s, m) => s + m.suscriptoresInicio, 0) / ult.length : 0;
  const churn = ini3 > 0 ? bajas3 / ult.length / ini3 : churnMensualApp(p, e, o).valor;
  const gasto3 = ult.reduce((s, m) => s + m.gastoAdquisicion, 0);
  const cpi = pagas3 > 0 ? gasto3 / pagas3 : 0;
  const cac = nuevos3 > 0 ? gasto3 / nuevos3 : 0;
  const conversion = inst3 > 0 ? nuevos3 / inst3 : 0;
  const com = comisionTienda(o);
  const arpu = subs > 0 ? mrr / subs : 0;
  const neto = arpu * (1 - com.valor);
  const ltv = churn > 0 ? neto / churn : 0;
  const crec = crecimientoMRR(e);
  const cal = calidadApp(p, e, o);
  const obj = calificacionObjetivo(p, e, o);
  const ch = churnMensualApp(p, e, o);
  const s = o.semana;
  const disp = o.disponibilidad.length > 0 ? o.disponibilidad.reduce((a, x) => a + x, 0) / o.disponibilidad.length : 1;
  return [
    metrica('mrr', 'Ingresos mensuales por suscripciones', mrr, 'dinero', [
      `${formatoNumero(subs)} suscriptores; los anuales cuentan por su valor mensual`,
      `Antes de la comisión de la tienda (${formatoPorcentaje(com.valor, 0)})`,
    ], { moneda, termino: 'mrr' }),
    metrica('arr', 'Ingresos anuales recurrentes (ARR)', mrr * 12, 'dinero', [`${formatoMoneda(mrr, moneda)} × 12`, `En dólares: US$ ${formatoNumero(aUSD(p, e.pais, mrr * 12), 0)}`], { moneda, termino: 'arr' }),
    metrica('crecimiento', 'Crecimiento mensual', crec.valor, 'porcentaje', crec.pasos, { tono: crec.valor > 0.05 ? 'bien' : crec.valor < 0 ? 'alerta' : 'neutro' }),
    metrica('suscriptores', 'Suscriptores', subs, 'numero', [
      `${formatoNumero(o.cohortes.filter((c) => c.anual).reduce((a, c) => a + c.suscriptores, 0))} con plan anual y el resto mensual`,
      `${formatoNumero(o.usuariosGratis)} usuarios gratis (no pagan)`,
    ]),
    metrica('instalaciones', 'Instalaciones por semana', s.instalaciones, 'numero', [
      `Por anuncios: ${formatoNumero(s.pagas, 0)}`,
      `Orgánicas (la tienda y los que te buscan): ${formatoNumero(s.organicas, 0)}${o.destacada > 0 ? ' — estás destacada' : ''}`,
      `Recomendaciones: ${formatoNumero(s.recomendaciones, 0)}${o.viral > 0 ? ' — momento viral' : ''}`,
      estaLanzada(o, 'android') ? 'Llegás a iPhone y Android.' : `Solo iPhone: llegás al ${formatoPorcentaje(datosPais(e.pais).cuotaIphone, 0)} de los celulares.`,
    ], { termino: 'instalaciones' }),
    metrica('conversion', 'De la instalación al pago', conversion, 'porcentaje', [
      `Últimos 3 meses: ${formatoNumero(nuevos3)} suscriptores nuevos de ${formatoNumero(inst3)} instalaciones`,
      o.precios.prueba === 'prueba7' ? `Con prueba de 7 días: ${formatoPorcentaje(D.tasaPrueba, 0)} empieza la prueba y ${formatoPorcentaje(D.conversionPrueba, 0)} de esas pasa a pagar (con una app y un precio promedio)` : o.precios.prueba === 'gratis' ? `Versión gratis: cada mes pasa a pagar cerca del ${formatoPorcentaje(D.conversionGratisMensual, 1)} de los usuarios gratis` : `Pago desde el primer día: paga cerca del ${formatoPorcentaje(D.conversionDirecta, 1)} de los que instalan`,
    ], { decimales: 1 }),
    metrica('cpi', 'Costo por instalación (anuncios)', cpi, 'dinero', [`Marketing de los últimos 3 meses ${formatoMoneda(gasto3, moneda)} ÷ ${formatoNumero(pagas3)} instalaciones por anuncios`], { moneda, termino: 'cpi', ...(cpi <= 0 ? { textoValor: '—' } : {}) }),
    metrica('cac', 'Costo por suscriptor nuevo (CAC)', cac, 'dinero', [`Marketing de los últimos 3 meses ÷ ${formatoNumero(nuevos3)} suscriptores nuevos (cuenta también a los que llegaron solos)`], { moneda, termino: 'cac', ...(cac <= 0 ? { textoValor: '—' } : {}) }),
    metrica('churn', 'Bajas mensuales', churn, 'porcentaje', [
      ult.length > 0 ? `Últimos ${ult.length} meses: ${formatoNumero(bajas3)} bajas sobre ${formatoNumero(ini3, 0)} suscriptores promedio` : 'Sin historia: estimación de este mes.',
      ...ch.pasos,
      `Planes anuales: renueva cerca del ${formatoPorcentaje(renovacionAnual(p, e, o), 0)} al cumplir el año`,
    ], { termino: 'churn', tono: churn > 0.12 ? 'alerta' : churn < 0.06 ? 'bien' : 'neutro', decimales: 1 }),
    metrica('ltv', 'Valor de un suscriptor (LTV)', ltv, 'dinero', [
      `Paga en promedio ${formatoMoneda(redondear(arpu), moneda)} por mes; te quedan ${formatoMoneda(redondear(neto), moneda)} después de la tienda`,
      `÷ bajas mensuales ${formatoPorcentaje(churn, 1)} = ${formatoMoneda(redondear(ltv), moneda)}`,
      cac > 0 ? `LTV ÷ CAC = ${formatoNumero(ltv / cac, 1)} (por debajo de 1, cada suscriptor nuevo te hace perder plata)` : 'Sin CAC todavía.',
    ], { moneda, termino: 'ltv', tono: cac > 0 && ltv / cac >= 3 ? 'bien' : cac > 0 && ltv / cac < 1 ? 'alerta' : 'neutro', ...(ltv <= 0 ? { textoValor: '—' } : {}) }),
    metrica('calificacion', 'Calificación en la tienda', o.calificacion, 'numero', [`${formatoNumero(o.resenas, 0)} reseñas recientes`, ...obj.pasos], { termino: 'calificacion', tono: o.calificacion >= 4.4 ? 'bien' : o.calificacion < 3.8 ? 'alerta' : 'neutro', textoValor: `${formatoNumero(o.calificacion, 1)} ★` }),
    metrica('comision', 'Comisión de la tienda', com.valor, 'porcentaje', com.pasos, { termino: 'comisionTienda', decimales: 0 }),
    metrica('calidad', 'Calidad de la app', cal.valor, 'numero', cal.pasos),
    metrica('disponibilidad', 'Disponibilidad', disp, 'porcentaje', [`Promedio de las últimas ${o.disponibilidad.length} semanas.`, `Deuda técnica: ${formatoNumero(o.deudaTecnica, 0)}/100.`], { tono: disp < 0.995 ? 'alerta' : 'bien', decimales: 2 }),
    metrica('deudaTecnica', 'Deuda técnica', o.deudaTecnica, 'numero', [
      'Atajos en el código que hay que arreglar algún día. Frena a los ingenieros, provoca caídas y baja la calidad.',
      `Hoy frena a ingeniería un ${formatoPorcentaje(o.deudaTecnica / 150, 0)}.`,
    ], { termino: 'deudaTecnica', tono: o.deudaTecnica > 50 ? 'alerta' : 'neutro' }),
    metrica('desactualizacion', 'Atraso en actualizaciones', o.desactualizacion, 'numero', [
      `Mantener la app al día pide ${formatoNumero(necesidadActualizacionApp(o), 1)} programadores de tiempo completo (${formatoNumero(D.actualizacion.base, 2)} fijos + ${formatoNumero(D.actualizacion.porFuncion, 2)} por función lanzada + 1 cada ${formatoNumero(D.actualizacion.usuariosPorProgramador)} usuarios activos)`,
      `Tu ingeniería rinde como ${formatoNumero(horasIngenieria(p, e, o), 1)} personas: esto va antes que las funciones nuevas`,
      'Cada punto de atraso baja 0,3 la calidad: fallas con los celulares nuevos, reseñas malas y más bajas.',
    ], { termino: 'actualizacion', tono: o.desactualizacion > 25 ? 'alerta' : 'neutro' }),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const pasos: string[] = [];
  const activosNetos = Math.max(0, e.libro.saldos.caja - (-e.libro.saldos.deudaBancaria));
  const er = estadoResultados(sumarMovimientos(e.historial.slice(-12)));
  const meses = Math.min(12, e.historial.length);
  const ventasAnuales = meses > 0 ? redondear((er.ventas * 12) / meses) : 0;
  const ingresos = Math.max(ventasAnuales, mrrApp(o) * 12);
  if (ingresos <= 0) {
    const costoSemana = sueldoArea(p, e, area(e, 'ingenieria')) * MESES_POR_SEMANA;
    const producto = redondear(semanasConstruidas(o) * costoSemana * 1.2);
    const idea = redondear(desdeUSD(p, e.pais, 100_000, 'software') * (0.5 + p.fundador.reputacion / 100));
    const valor = producto + idea + activosNetos;
    pasos.push('Todavía no hay ingresos: se valúa lo construido, el equipo y la caja.');
    pasos.push(`App construida: ${formatoNumero(semanasConstruidas(o), 0)} semanas-ingeniero × costo × 1,2 = ${formatoMoneda(producto, moneda)}`);
    pasos.push(`Idea y equipo fundador: ${formatoMoneda(idea, moneda)}`);
    pasos.push(`Caja neta de deuda: ${formatoMoneda(activosNetos, moneda)}`);
    return { valor, pasos };
  }
  const crec = crecimientoMRR(e).valor;
  const crecAnual = Math.pow(1 + crec, 12) - 1;
  let mult = 3.5;
  pasos.push('Múltiplo base de una app de consumo: 3,5 veces los ingresos anuales.');
  const porCrec = limitar((crecAnual - 0.3) * 4, -1.5, 4);
  mult += porCrec;
  pasos.push(`${porCrec >= 0 ? '+' : ''}${formatoNumero(porCrec, 1)} por el crecimiento (${formatoPorcentaje(crecAnual, 0)} anual)`);
  const ch = churnMensualApp(p, e, o).valor;
  const porRet = limitar((0.1 - ch) * 10, -1, 1);
  mult += porRet;
  pasos.push(`${porRet >= 0 ? '+' : ''}${formatoNumero(porRet, 1)} por cuánto se quedan los suscriptores (bajas de ${formatoPorcentaje(ch, 1)} por mes)`);
  const humor = p.mundo.humorSoftware * p.mundo.paises[e.pais].humorInversor;
  mult *= humor;
  pasos.push(`× ${formatoNumero(humor, 2)} por el humor del mercado`);
  const usd = aUSD(p, e.pais, ingresos);
  const tamano = usd < 1_000_000 ? 0.6 : usd < 10_000_000 ? 0.85 : 1;
  mult *= tamano;
  if (tamano < 1) pasos.push(`× ${formatoNumero(tamano, 2)} porque todavía es chica (US$ ${formatoNumero(usd, 0)} por año)`);
  if (e.pais === 'AR') {
    mult *= 0.6;
    pasos.push('× 0,6 por riesgo país');
  }
  mult = limitar(mult, 1, 12);
  const valor = Math.max(redondear(ingresos * mult), activosNetos);
  pasos.push(`Múltiplo final: ${formatoNumero(mult, 1)} × ingresos anuales ${formatoMoneda(ingresos, moneda)} = ${formatoMoneda(redondear(ingresos * mult), moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena ----------------

function escena(_p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ing = personas(area(e, 'ingenieria'));
  const cont = personas(area(e, 'contenido'));
  const sop = personas(area(e, 'soporte'));
  const adm = personas(area(e, 'administracion'));
  const total = ing + cont + sop + adm + e.equipo.ejecutivos.length + 1;
  const etapa = total <= 2 ? 0 : total <= 6 ? 1 : total <= 25 ? 2 : total <= 120 ? 3 : 4;
  const lugares = ['Un cuarto con una notebook y un celular', 'Un escritorio en un coworking', 'Oficina propia con un estudio para grabar', 'Varios pisos de oficinas', 'Sede propia'];
  return {
    familia: 'software',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'ingenieria', cantidad: ing + (e.politicas.fundadorEnOperacion ? 1 : 0), ocupacion: 0.9 },
      { rol: 'ventas', cantidad: cont, ocupacion: 0.8 },
      { rol: 'soporte', cantidad: sop, ocupacion: 0.8 },
      { rol: 'administracion', cantidad: adm + e.equipo.ejecutivos.length, ocupacion: 0.7 },
    ],
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: limitar(0.3 + o.semana.nuevos / 200, 0.2, 1),
    luces: true,
    temporada: 'normal',
    alerta: o.caida > 0 ? 'caida' : null,
    tablero: [
      { etiqueta: 'Suscriptores', valor: formatoNumero(suscriptores(o)) },
      { etiqueta: 'Calificación', valor: `${formatoNumero(o.calificacion, 1)} ★` },
      { etiqueta: 'Por mes', valor: formatoMoneda(mrrApp(o), moneda) },
    ],
    extras: { app: 1, deuda: o.deudaTecnica, lanzado: estaLanzada(o, 'mvp') ? 1 : 0 },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  return {
    mrr: mrrApp(o),
    clientes: suscriptores(o),
    instalaciones: o.meses[o.meses.length - 1]?.instalaciones ?? 0,
    calificacion: o.calificacion,
    participacion: e.mercados[0]?.participacion ?? 0,
    deudaTecnica: o.deudaTecnica,
    arrUSD: aUSD(p, e.pais, mrrApp(o) * 12),
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const sop = capacidadArea(p, e, 'soporte').valor;
  const nec = (suscriptores(o) + o.usuariosGratis * 0.1) / D.suscriptoresPorAgente;
  const fr = frescura(p, e, o);
  return {
    // Ingeniería: lo que pide mantener la app al día más una persona para funciones nuevas.
    ingenieria: estaLanzada(o, 'mvp') ? (necesidadActualizacionApp(o) + 1) / Math.max(0.1, horasIngenieria(p, e, o)) : 0.95,
    contenido: fr.valor > 0 ? 1 / fr.valor : 10,
    soporte: sop > 0 ? nec / sop : nec >= 0.05 ? 10 : 0,
    administracion: totalPersonas(e) / Math.max(10, personas(area(e, 'administracion')) * 30),
  };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ing = area(e, 'ingenieria');
  const subs = suscriptores(o);
  return {
    lanzado: estaLanzada(o, 'mvp') ? 1 : 0,
    clientes: subs,
    clientesMiles: subs / 1000 / 20,
    suscriptores: subs,
    deudaTecnica: o.deudaTecnica,
    velocidad: o.velocidad,
    sinCertificacion: 1,
    ingenieros: personas(ing),
    moralIngenieria: ing.moral,
    moralBajaIngenieria: Math.max(0, 60 - ing.moral),
    arrUSD: aUSD(p, e.pais, mrrApp(o) * 12),
    gigante: o.gigante,
    sinCTO: e.equipo.ejecutivos.some((x) => x.cargo === 'cto') ? 0.6 : 1,
    usoServidores: activos(o) / 20_000,
    calificacion: o.calificacion,
    destacada: o.destacada,
    viral: o.viral,
    social: tieneEfecto(o, 'social') ? 1 : 0,
    ajusteComision: o.ajusteComision,
    instalacionesSemana: o.semana.instalaciones,
    desactualizacion: o.desactualizacion,
  };
}

function efectoEvento(_p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  switch (efecto) {
    case 'caida':
      o.caida = Math.max(o.caida, Math.round(valor));
      return null;
    case 'gigante':
      o.gigante = Math.max(o.gigante, Math.round(valor));
      return null;
    case 'costoAnuncios':
      o.costoAnuncios = Math.max(o.costoAnuncios, valor);
      return null;
    case 'deudaTecnica':
      o.deudaTecnica = limitar(o.deudaTecnica + valor, 0, 100);
      return null;
    case 'destacada':
      o.destacada = Math.max(o.destacada, Math.round(valor));
      return null;
    case 'viral':
      o.viral = Math.max(o.viral, Math.round(valor));
      return null;
    case 'comisionTienda':
      o.ajusteComision = limitar(o.ajusteComision + valor, -0.15, 0.1);
      return null;
    case 'calificacion':
      o.calificacion = limitar(o.calificacion + valor, 1, 5);
      return null;
    case 'perderClientesPyme':
    case 'perderSuscriptores': {
      let perdidos = 0;
      for (const c of o.cohortes) {
        const q = Math.min(c.suscriptores, redondeoAleatorio(az, c.suscriptores * valor));
        c.suscriptores -= q;
        perdidos += q;
      }
      o.mesActual.bajas += perdidos;
      return `Se dieron de baja ${formatoNumero(perdidos)} suscriptores.`;
    }
    case 'perderIngenieros': {
      const a = area(e, 'ingenieria');
      let q = Math.round(valor);
      a.personas.sort((x, y) => y.semanasExperiencia - x.semanasExperiencia);
      for (const c of a.personas) {
        const r = Math.min(c.cantidad, q);
        c.cantidad -= r;
        q -= r;
      }
      a.personas = a.personas.filter((c) => c.cantidad > 0);
      a.bajasAnio += Math.round(valor);
      o.deudaTecnica = limitar(o.deudaTecnica + 6, 0, 100);
      return null;
    }
  }
  return null;
}

function costoCierre(p: EstadoPartida, e: Empresa): number {
  let total = 0;
  for (const a of e.equipo.areas) for (const c of a.personas) total += c.cantidad * indemnizacion(e, sueldoArea(p, e, a), c.semanasExperiencia);
  for (const x of e.equipo.ejecutivos) total += indemnizacion(e, x.sueldo, p.semana - x.semanaIngreso);
  return total;
}

function cambiarMoneda(e: Empresa, r: (x: number) => number): void {
  const o = op(e);
  o.precios.mensual = r(o.precios.mensual);
  o.precios.anual = r(o.precios.anual);
  for (const c of o.cohortes) c.precioMes = r(c.precioMes);
  o.semana.mrrNuevo = r(o.semana.mrrNuevo);
  o.semana.mrrPerdido = r(o.semana.mrrPerdido);
  for (const m of [...o.meses, o.mesActual]) {
    m.mrrInicio = r(m.mrrInicio);
    m.mrrPerdido = r(m.mrrPerdido);
    m.gastoAdquisicion = r(m.gastoAdquisicion);
    m.comisionTienda = r(m.comisionTienda);
    m.ventasBrutas = r(m.ventasBrutas);
  }
}

export const RUBRO_MODULO_APP: ModuloFamilia = {
  id: 'software',
  crearOperacion,
  inversionInicial,
  semana,
  cierreMes,
  accion,
  metricas,
  valuar,
  escena,
  indicadores,
  sobrecarga,
  variables,
  efectoEvento,
  costoCierre,
  cambiarMoneda,
};
