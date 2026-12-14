// Familia 1 · Software — rubro Software con licencia (gestión para concesionarias, instalado en el cliente).
// Se vende una licencia por puesto (una vez), se instala con un proyecto de horas que se puede pasar del
// presupuesto, y se cobra mantenimiento todos los años. Ventas de meses, cobros a 60–90 días y un mercado
// que se achica porque la nube deja vieja la licencia.

import { mercadoEpoca } from '../mundo/tecnologias';
import { RUBRO_LICENCIAS } from '../../datos/rubros/licencias';
import type { DatosFuncion } from '../../datos/tipos';
import { estadoResultados, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, datosPais, desdeUSD, fechaDe, limitar, monedaDe, nombreEmpresaCliente, nuevoId } from '../contexto';
import { entre, poisson, sucede, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, areaDelFundador, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea, totalPersonas } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, devengarDiferido, gastar, vender } from '../empresa/finanzas';
import type { ClienteLicencia, Empresa, EstadoLicencias, EstadoPartida, MesLicencias, OportunidadLicencia, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';
import { accionProducto, construir, estaLanzada, horasIngenieria, semanasConstruidas } from './producto';

const D = RUBRO_LICENCIAS;

function op(e: Empresa): EstadoLicencias {
  if (e.operacion.tipo !== 'licencias') throw new Error('La empresa no vende software con licencia');
  return e.operacion;
}

function funcionDatos(id: string): DatosFuncion {
  const f = D.funciones.find((x) => x.id === id);
  if (!f) throw new Error(`Función desconocida: ${id}`);
  return f;
}

function mesVacio(): MesLicencias {
  return { cierres: 0, perdidas: 0, licencias: 0, mantenimiento: 0, servicios: 0, bajasMantenimiento: 0, clientesInicio: 0, horasPasadas: 0, horasHechas: 0, gastoAdquisicion: 0 };
}

export function valorProductoLicencias(o: EstadoLicencias): { pyme: number; grande: number } {
  let pyme = 0;
  let grande = 0;
  for (const f of o.funciones) {
    if (f.estado !== 'lanzada') continue;
    const d = funcionDatos(f.id);
    pyme += d.valorPyme;
    grande += d.valorGrande;
  }
  return { pyme: Math.min(100, pyme), grande: Math.min(100, grande) };
}

export function calidadLicencias(o: EstadoLicencias): { pyme: number; grande: number } {
  const v = valorProductoLicencias(o);
  const castigo = o.deudaTecnica * 0.12 + o.desactualizacion * 0.35;
  return { pyme: limitar(12 + v.pyme * 0.88 - castigo, 0, 100), grande: limitar(10 + v.grande * 0.9 - castigo, 0, 100) };
}

/** Mantenimiento anual que pagan hoy los clientes (lo recurrente del negocio). */
export function mantenimientoAnual(o: EstadoLicencias): Centavos {
  return o.clientes.reduce((s, c) => s + (c.conMantenimiento ? c.mantenimientoAnual : 0), 0);
}

export function clientesConMantenimiento(o: EstadoLicencias): number {
  return o.clientes.filter((c) => c.conMantenimiento).length;
}

/** El mercado de licencias se achica cada año desde 2026 (y más si un competidor fuerte se pasa a la nube). */
export function factorMercado(p: EstadoPartida, o: EstadoLicencias): number {
  const anios = Math.max(0, p.semana / 52);
  return Math.pow(1 - D.caidaMercadoAnual, anios) * (o.nube > 0 ? (estaLanzada(o, 'web') ? 0.93 : 0.82) : 1);
}

function precioRefPuesto(p: EstadoPartida, e: Empresa): Centavos {
  return desdeUSD(p, e.pais, D.precioPuesto[e.segmento], 'software');
}

/** Descuento promedio que terminás dando (parte del máximo que aceptás). */
function descuentoPromedio(o: EstadoLicencias): number {
  return o.precios.descuentoMaximo * 0.6;
}

/** Semanas que tarda en cobrarse una factura: las concesionarias chicas pagan antes que los grupos. */
function plazoCobro(grande: boolean | undefined): number {
  return grande ? D.semanasCobro.grande : D.semanasCobro.pyme;
}

function horasPresupuesto(o: EstadoLicencias, puestos: number, grande: boolean): number {
  const instalador = estaLanzada(o, 'instalador') ? 0.7 : 1;
  return Math.max(16, puestos * D.horasPorPuesto * instalador * (grande ? 1.3 : 1));
}

export function capacidadHorasSemana(p: EstadoPartida, e: Empresa): number {
  return capacidadArea(p, e, 'implementacion', bonusCargo(e, 'operaciones')).valor * D.horasConsultorSemana;
}

export function horasPendientes(o: EstadoLicencias): number {
  return o.proyectos.reduce((s, x) => s + Math.max(0, x.horasPresupuestadas - x.horasHechas), 0);
}

/** Semanas-ingeniero por semana que pide mantener el sistema al día (una vez lanzado). */
export function necesidadActualizacion(o: EstadoLicencias): number {
  if (!estaLanzada(o, 'mvp')) return 0;
  const clientes = o.clientes.filter((c) => c.conMantenimiento).reduce((s, c) => s + (c.grande ? 3 : 1), 0);
  return D.actualizacion.base + clientes / D.actualizacion.clientesPorProgramador;
}

function necesidadSoporte(o: EstadoLicencias): number {
  const ayuda = estaLanzada(o, 'ayuda') ? 0.75 : 1;
  return (o.clientes.filter((c) => c.instalado && c.conMantenimiento).reduce((s, c) => s + (c.grande ? 4 : 1), 0) / D.clientesPorAgente) * ayuda;
}

function coberturaSoporte(p: EstadoPartida, e: Empresa, o: EstadoLicencias): number {
  const nec = necesidadSoporte(o);
  if (nec < 0.05) return 1.2;
  return capacidadArea(p, e, 'soporte').valor / nec;
}

/** Probabilidad de que un cliente no renueve el mantenimiento al cumplir el año. */
export function bajaMantenimiento(p: EstadoPartida, e: Empresa, o: EstadoLicencias, satisfaccion: number): { valor: number; pasos: string[] } {
  const fSat = limitar(1.6 - (satisfaccion / 100) * 1.2, 0.5, 1.8);
  const cob = coberturaSoporte(p, e, o);
  const fSop = limitar(1.4 - 0.4 * Math.min(cob, 1.5), 0.8, 1.4);
  const fPrecio = limitar(Math.pow(o.precios.mantenimiento / D.mantenimientoTipico, 1.5), 0.4, 3);
  const fNube = o.nube > 0 ? (estaLanzada(o, 'web') ? 1.2 : 1.6) : 1;
  const fGigante = o.gigante > 0 ? 1.3 : 1;
  const valor = limitar(D.bajaMantenimientoAnual * fSat * fSop * fPrecio * fNube * fGigante, 0.01, 0.9);
  const pasos = [
    `Base: ${formatoPorcentaje(D.bajaMantenimientoAnual, 0)} de los clientes deja el mantenimiento cada año`,
    `× ${formatoNumero(fSat, 2)} por lo contento que está el cliente (${formatoNumero(satisfaccion, 0)}/100)`,
    `× ${formatoNumero(fSop, 2)} por el soporte (cobertura ${formatoPorcentaje(Math.min(cob, 9.99), 0)})`,
    `× ${formatoNumero(fPrecio, 2)} por el precio del mantenimiento (${formatoPorcentaje(o.precios.mantenimiento, 0)} de la licencia por año)`,
  ];
  if (fNube > 1) pasos.push(`× ${formatoNumero(fNube, 1)} porque un competidor ofrece lo mismo en la nube${estaLanzada(o, 'web') ? ' (tu versión web ayuda)' : ''}`);
  if (fGigante > 1) pasos.push('× 1,3 porque un competidor grande está regalando migraciones');
  pasos.push(`= ${formatoPorcentaje(valor, 1)} por año`);
  return { valor, pasos };
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, _op: OpcionesCreacion): EstadoLicencias {
  const puesto = redondear(desdeUSD(p, e.pais, D.precioPuesto[e.segmento], 'software'));
  e.mercados.push(crearMercado(p, az, `Sistemas para concesionarias en ${datosPais(e.pais).nombre}`, D.nombresCompetidores, 4, D.calidadCompetidores, 0, e.pais === 'US' ? 5_000_000 : 900_000));
  return {
    tipo: 'licencias',
    funciones: D.funciones.map((f) => ({ id: f.id, progreso: 0, estado: 'pendiente' as const })),
    hojaDeRuta: ['mvp', 'taller', 'contable', 'financiacion', 'crm', 'instalador', 'reportes', 'multisucursal', 'automotrices', 'ayuda', 'web'],
    deudaTecnica: 5,
    velocidad: 0.5,
    asignacionDeuda: 0.1,
    precios: {
      puesto,
      mantenimiento: D.mantenimientoTipico,
      hora: redondear(desdeUSD(p, e.pais, D.tarifaHoraUSD[e.segmento], 'software')),
      implementacion: e.modelo === 'implementacion' ? 'precioFijo' : 'porHora',
      descuentoMaximo: 0.15,
    },
    vendeA: { pymes: e.cliente !== 'grandes', grandes: e.cliente !== 'pymes' },
    revendedores: false,
    aMedidaPendiente: 0,
    desactualizacion: 0,
    clientes: [],
    proyectos: [],
    oportunidades: [],
    caida: 0,
    gigante: 0,
    nube: 0,
    costoAnuncios: 1,
    semana: { leads: 0, oportunidades: 0, cierres: 0, perdidas: 0, licencias: 0, servicios: 0, horasHechas: 0, horasPedidas: 0 },
    meses: [],
    mesActual: mesVacio(),
  };
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  comprarBien(p, e, 'Computadoras, servidor de pruebas y equipamiento', desdeUSD(p, e.pais, 6_000, 'software'), 36);
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const ep = p.mundo.paises[e.pais];
  const dp = datosPais(e.pais);
  const f = fechaDe(p);
  const moneda = monedaDe(e.pais);
  const s = (o.semana = { leads: 0, oportunidades: 0, cierres: 0, perdidas: 0, licencias: 0, servicios: 0, horasHechas: 0, horasPedidas: 0 });

  // 1) Ingeniería (las adaptaciones obligatorias van primero).
  let horas = horasIngenieria(p, e, o);
  if (o.aMedidaPendiente > 0) {
    const usado = Math.min(o.aMedidaPendiente, horas * 0.6);
    o.aMedidaPendiente -= usado;
    horas -= usado;
  }
  // Mantener el sistema al día va antes que las funciones nuevas; si no alcanza, el sistema envejece.
  const necAct = necesidadActualizacion(o);
  if (necAct > 0) {
    const usado = Math.min(necAct, horas);
    horas -= usado;
    const cubierto = usado / necAct;
    o.desactualizacion = limitar(o.desactualizacion + (1 - cubierto) * 0.6 - cubierto * 0.4, 0, 100);
  }
  const sucesos = construir(p, e, o, D.funciones, horas, {
    titulo: '¡Terminaste la primera versión del sistema!',
    texto: 'Ya hay algo para instalar en una concesionaria. Las ventas tardan meses: hacen falta demos, propuestas y alguien que las cierre. Y cada venta trae un proyecto de implementación.',
  });
  const listo = estaLanzada(o, 'mvp');
  // Con la primera versión bastante avanzada ya se puede mostrar una demo y empezar a vender (se firma al terminarla).
  const mvp = o.funciones.find((x) => x.id === 'mvp');
  const demo = listo || (mvp != null && mvp.progreso >= funcionDatos('mvp').esfuerzo * D.fraccionDemo);
  const cal = calidadLicencias(o);
  const mercado = e.mercados[0];
  const comps = competidoresActivos(mercado);
  const bonusCom = bonusCargo(e, 'comercial');

  // 2) Mercado: concesionarias que cambian de sistema esta semana.
  const fm = factorMercado(p, o);
  const econ = efectoEconomia(ep, D.sensibilidad.economia) * mercadoEpoca(p, e.rubro);
  const estac = D.estacionalidad[f.mes];
  const potencialPyme = o.vendeA.pymes ? dp.pymes * D.fraccionNicho * D.pesoSegmento[e.segmento] : 0;
  const potencialGrande = o.vendeA.grandes ? dp.empresasGrandes * D.fraccionGrandes : 0;
  const compradoresP = (potencialPyme * D.enMercadoAnual) / 52 * fm * econ * estac;
  const compradoresG = (potencialGrande * D.enMercadoAnual) / 52 * fm * econ * estac;
  const compradores = compradoresP + compradoresG;

  // Cómo te comparan con los demás (calidad, precio y marca).
  const ref = precioRefPuesto(p, e);
  const precioRel = ref > 0 ? (o.precios.puesto * (1 - descuentoPromedio(o))) / ref : 1;
  const elasticidad = D.elasticidad[e.segmento];
  let atrComp = 0;
  for (const c of comps) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
  const atrUsMercado = atractivo({ calidad: cal.pyme, precioRelativo: precioRel, conocimiento: e.marketing.conocimiento }, elasticidad);
  mercado.participacion = listo ? atrUsMercado / Math.max(1e-9, atrUsMercado + atrComp) : 0;
  for (const c of comps) {
    const a = atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
    c.participacion = a / Math.max(1e-9, atrUsMercado + atrComp);
    c.ventasSemana = compradores * c.participacion * 0.8;
  }

  if (demo) {
    // Interesados: canales, marca, recomendaciones de clientes contentos y vos.
    let alcanceMarca = 0;
    let leads = 0;
    for (const c of D.canales) {
      const ef = efectoCanal(p, e, c, compradores, o.costoAnuncios);
      leads += ef.contactos;
      alcanceMarca += (ef.contactos / Math.max(0.5, compradores)) * c.construyeMarca * 0.06;
    }
    leads += compradores * e.marketing.conocimiento * 0.25;
    const contentos = o.clientes.filter((c) => c.instalado && c.satisfaccion >= 65).length;
    leads += contentos * 0.004;
    const fundador = areaDelFundador(p, e);
    const ventasFundador = p.fundador.habilidades.ventas / 100;
    if (fundador) leads += ventasFundador * 0.35 * (fundador.area === 'ventas' ? 1.6 : 0.7);
    s.leads = Math.min(leads, compradores * 0.9);
    alcanceMarca += (contentos * 0.02) / Math.max(1, (potencialPyme + potencialGrande) / 52);
    actualizarConocimiento(e, alcanceMarca, 0.01);

    // Los vendedores convierten interesados en oportunidades y además buscan por su cuenta.
    const capVentas = capacidadArea(p, e, 'ventas', bonusCom).valor;
    const prospeccion = capVentas * D.oportunidadesPorVendedorMes * MESES_POR_SEMANA * (0.5 + e.marketing.conocimiento) * (1 + bonusCom);
    const capFundador = fundador ? 5 : 0;
    const tope = Math.ceil(capVentas * 16) + capFundador;
    const abiertas = o.oportunidades.filter((x) => !x.revendedor).length;
    const libres = Math.max(0, tope - abiertas);
    // Solo entrás en las compras de quienes te conocen o te atienden: con poca marca, una parte chica del mercado.
    const ritmo = Math.min(compradores * (0.15 + 0.5 * e.marketing.conocimiento), s.leads * 0.45 + prospeccion);
    const nuevas = Math.min(libres, poisson(az, ritmo));
    const conRevendedores = o.revendedores ? poisson(az, compradores * D.alcanceRevendedores) : 0;
    const fraccionGrande = compradores > 0 ? compradoresG / compradores : 0;
    for (let i = 0; i < nuevas + conRevendedores; i++) {
      const grande = sucede(az, fraccionGrande);
      const [pmin, pmax] = grande ? D.puestos.grande : D.puestos.pyme;
      const puestos = Math.round(Math.exp(Math.log(pmin) + (Math.log(pmax) - Math.log(pmin)) * Math.pow(entre(az, 0, 1), 1.5)));
      const ciclo = Math.round(entre(az, D.cicloVentaSemanas[0], D.cicloVentaSemanas[1]) * (grande ? 2 : 1) * (1 - bonusCom * 0.4));
      o.oportunidades.push({ id: nuevoId(p, 'ol'), nombre: `${grande ? 'Grupo' : 'Concesionaria'} ${nombreEmpresaCliente(az)}`, puestos, grande, semanasCiclo: ciclo, semanasTranscurridas: 0, etapa: 'calificacion', revendedor: i >= nuevas });
    }
    s.oportunidades = nuevas + conRevendedores;

    // Avance y cierre: al final del ciclo la concesionaria elige.
    const referencias = o.clientes.filter((c) => c.instalado).length >= 3 ? 1 : 0.8;
    const restantes: OportunidadLicencia[] = [];
    for (const opo of o.oportunidades) {
      opo.semanasTranscurridas++;
      const avance = opo.semanasTranscurridas / opo.semanasCiclo;
      opo.etapa = avance < 0.25 ? 'calificacion' : avance < 0.5 ? 'demo' : avance < 0.8 ? 'propuesta' : 'negociacion';
      if (avance < 1) {
        restantes.push(opo);
        continue;
      }
      if (!listo) {
        // Nadie firma sin el sistema terminado: la venta espera un mes más.
        opo.semanasCiclo += 4;
        restantes.push(opo);
        continue;
      }
      const calidad = opo.grande ? cal.grande : cal.pyme;
      const atrUs = atractivo({ calidad, precioRelativo: precioRel, conocimiento: 1 }, elasticidad * (opo.grande ? 0.7 : 1));
      const atrProm = comps.length > 0 ? atrComp / comps.length : 0.5;
      // Aun con el mejor sistema se pierden ventas (precio, relación con el vendedor de siempre, miedo a cambiar).
      const share = atrUs / (atrUs + atrProm * 2 + 0.6);
      const faltantes = opo.grande ? D.funciones.filter((x) => x.exigidaPorGrandes && !estaLanzada(o, x.id)).length : 0;
      // El presupuesto: aunque el sistema les guste, cuanto más caro que lo habitual, más dicen que no (o que el año que viene).
      const presupuesto = Math.pow(Math.max(0.3, precioRel), elasticidad * (opo.grande ? 0.7 : 1) * 1.5);
      const prob = limitar(
        D.cierreBase * (0.45 + share) * presupuesto * Math.pow(0.5, faltantes) * (1 + 1.2 * o.precios.descuentoMaximo) * (o.precios.implementacion === 'precioFijo' ? 1.15 : 1) *
          (1 + bonusCom * 0.8) * (0.85 + ventasFundador * 0.3) * (opo.revendedor ? 0.9 : 1) * referencias,
        0,
        0.9,
      );
      if (sucede(az, prob)) cerrarVenta(p, e, o, opo, az, sucesos);
      else {
        s.perdidas++;
        o.mesActual.perdidas++;
      }
    }
    o.oportunidades = restantes;
  }

  // 3) Implementaciones: los consultores trabajan los proyectos por orden de llegada.
  let disponibles = capacidadHorasSemana(p, e);
  const terminados: string[] = [];
  for (const pr of o.proyectos) {
    const cli = o.clientes.find((c) => c.id === pr.clienteId);
    if (disponibles <= 0.01) {
      if (cli) cli.satisfaccion = limitar(cli.satisfaccion - 0.4, 0, 100);
      continue;
    }
    const falta = pr.horasNecesarias - pr.horasHechas;
    const usadas = Math.min(falta, disponibles, Math.max(30, pr.horasPresupuestadas / 6));
    disponibles -= usadas;
    const antes = pr.horasHechas;
    pr.horasHechas += usadas;
    s.horasHechas += usadas;
    o.mesActual.horasHechas += usadas;
    const pasadas = Math.max(0, pr.horasHechas - pr.horasPresupuestadas) - Math.max(0, antes - pr.horasPresupuestadas);
    if (pasadas > 0) o.mesActual.horasPasadas += pasadas;
    if (!pr.precioFijo) {
      const monto = redondear(usadas * pr.tarifa);
      if (monto > 0) {
        vender(p, e, monto, 'Horas de implementación', { plazoSemanas: plazoCobro(cli?.grande), origen: 'servicios' });
        pr.facturado += monto;
        s.servicios += monto;
        o.mesActual.servicios += monto;
      }
    }
    if (pr.horasHechas >= pr.horasNecesarias - 1e-6) {
      terminados.push(pr.id);
      if (pr.precioFijo) {
        const resto = pr.montoFijo - pr.facturado;
        if (resto > 0) {
          vender(p, e, resto, 'Implementación terminada (precio cerrado)', { plazoSemanas: plazoCobro(cli?.grande), origen: 'servicios' });
          s.servicios += resto;
          o.mesActual.servicios += resto;
        }
      }
      if (cli) {
        cli.instalado = true;
        const exceso = pr.horasNecesarias / pr.horasPresupuestadas - 1;
        const semanas = p.semana - pr.semanaInicio;
        const esperado = Math.max(4, pr.horasPresupuestadas / 45);
        const demora = Math.max(0, semanas / esperado - 1);
        cli.satisfaccion = limitar(cli.satisfaccion + 8 - (pr.precioFijo ? 0 : Math.max(0, exceso) * 60) - demora * 15 + ((pr.precioFijo ? cal.pyme : cal.pyme) - 50) * 0.2, 5, 100);
      }
    }
  }
  o.proyectos = o.proyectos.filter((x) => !terminados.includes(x.id));

  // 4) Soporte y renovaciones del mantenimiento.
  const cob = coberturaSoporte(p, e, o);
  // Un sistema que no se actualiza enoja a los clientes que pagan mantenimiento justamente para eso.
  const deriva = (cob >= 1 ? 0.04 : -0.15 * (1 - cob)) - (o.desactualizacion / 100) * 0.12;
  const quedan: ClienteLicencia[] = [];
  for (const c of o.clientes) {
    if (c.instalado && c.conMantenimiento) c.satisfaccion = limitar(c.satisfaccion + deriva, 0, 100);
    if (c.renovacion <= p.semana) {
      c.renovacion = p.semana + 52;
      if (c.conMantenimiento) {
        if (sucede(az, bajaMantenimiento(p, e, o, c.satisfaccion).valor)) {
          c.conMantenimiento = false;
          o.mesActual.bajasMantenimiento++;
        } else {
          vender(p, e, c.mantenimientoAnual, 'Renovación del mantenimiento anual', { diferido: true, plazoSemanas: plazoCobro(c.grande), origen: 'mantenimiento' });
          o.mesActual.mantenimiento += c.mantenimientoAnual;
        }
      } else if (sucede(az, 0.25 * (o.nube > 0 ? 1.5 : 1))) {
        // Sin mantenimiento, el sistema queda viejo: al año siguiente muchos se van a otro.
        continue;
      }
    }
    quedan.push(c);
  }
  o.clientes = quedan;

  // 5) Ingresos: el mantenimiento cobrado por adelantado se reconoce semana a semana.
  const mant = mantenimientoAnual(o);
  if (mant > 0) devengarDiferido(p, e, redondear(mant / 52), 'Mantenimiento: parte de la semana');

  // 6) Costos: oficina, viáticos de los consultores y gastos varios.
  const gente = totalPersonas(e) + 1;
  const oficina = desdeUSD(p, e.pais, gente <= 3 ? 0 : 420 * gente, 'alquileres');
  if (oficina > 0) gastar(p, e, 'alquileres', redondear(oficina * MESES_POR_SEMANA), gente <= 12 ? 'Oficina chica' : 'Alquiler de oficina', { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 150 + 60 * gente, 'software') * MESES_POR_SEMANA), 'Herramientas, licencias y gastos varios', { iva: true });
  if (s.horasHechas > 0) gastar(p, e, 'gastosGenerales', redondear((s.horasHechas / D.horasConsultorSemana) * desdeUSD(p, e.pais, 160, 'servicios')), 'Viáticos de los consultores', { iva: true });

  if (o.gigante > 0) o.gigante--;
  if (o.nube > 0) o.nube--;
  if (o.costoAnuncios > 1) o.costoAnuncios = Math.max(1, o.costoAnuncios - 0.004);
  if (s.cierres > 0 && aUSD(p, e.pais, s.licencias) > 150_000) {
    sucesos.push({ tipo: 'empresa', titulo: 'Cerraste una venta grande', texto: `Licencias por ${formatoMoneda(s.licencias, moneda)} esta semana. Ahora hay que instalarlas.`, frena: false });
  }
  return sucesos;
}

function cerrarVenta(p: EstadoPartida, e: Empresa, o: EstadoLicencias, opo: OportunidadLicencia, az: EstadoAzar, sucesos: Suceso[]): void {
  const desc = descuentoPromedio(o);
  const lista = opo.puestos * o.precios.puesto;
  const licencia = redondear(lista * (1 - desc));
  const mant = redondear(licencia * o.precios.mantenimiento);
  const cliente: ClienteLicencia = {
    id: opo.id,
    nombre: opo.nombre,
    puestos: opo.puestos,
    grande: opo.grande,
    mantenimientoAnual: mant,
    semanaAlta: p.semana,
    renovacion: p.semana + 52,
    conMantenimiento: mant > 0,
    instalado: false,
    satisfaccion: 70,
  };
  o.clientes.push(cliente);
  vender(p, e, licencia, opo.revendedor ? 'Licencias (vendidas por un revendedor)' : 'Licencias', { plazoSemanas: plazoCobro(opo.grande), origen: 'licencias', ...(opo.revendedor ? { comision: D.comisionRevendedor } : {}) });
  if (mant > 0) {
    vender(p, e, mant, 'Mantenimiento del primer año', { diferido: true, plazoSemanas: plazoCobro(opo.grande), origen: 'mantenimiento' });
    o.mesActual.mantenimiento += mant;
  }
  // El proyecto de implementación: las horas presupuestadas y las que de verdad va a llevar.
  const presupuesto = horasPresupuesto(o, opo.puestos, opo.grande);
  const riesgo = limitar(D.riesgoPasarse * (1 + o.deudaTecnica / 100) * (1 - bonusCargo(e, 'operaciones') * 1.2) * (opo.grande ? 1.3 : 1), 0.05, 0.85);
  const necesarias = presupuesto * (sucede(az, riesgo) ? 1 + D.excesoPromedio * entre(az, 0.4, 1.8) : 1 + entre(az, -0.12, 0.05));
  const precioFijo = o.precios.implementacion === 'precioFijo';
  const montoFijo = precioFijo ? redondear(presupuesto * o.precios.hora * 1.15) : 0;
  const proyecto = {
    id: nuevoId(p, 'pi'),
    clienteId: cliente.id,
    nombre: opo.nombre,
    horasPresupuestadas: presupuesto,
    horasNecesarias: necesarias,
    horasHechas: 0,
    precioFijo,
    tarifa: o.precios.hora,
    montoFijo,
    facturado: 0,
    semanaInicio: p.semana,
  };
  if (precioFijo) {
    // Un anticipo del 30% al firmar; el resto al terminar.
    const anticipo = redondear(montoFijo * 0.3);
    vender(p, e, anticipo, 'Anticipo de la implementación', { plazoSemanas: plazoCobro(opo.grande), origen: 'servicios' });
    proyecto.facturado = anticipo;
    o.semana.servicios += anticipo;
    o.mesActual.servicios += anticipo;
  }
  o.proyectos.push(proyecto);
  o.semana.cierres++;
  o.semana.licencias += licencia;
  o.semana.horasPedidas += presupuesto;
  o.mesActual.cierres++;
  o.mesActual.licencias += licencia;
  if (o.clientes.length === 1) {
    sucesos.push({ tipo: 'empresa', titulo: `¡Primera venta! ${opo.nombre}`, texto: `${formatoNumero(opo.puestos)} puestos. Ahora hay que instalar el sistema: unas ${formatoNumero(presupuesto, 0)} horas de implementación.`, frena: true });
  }
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const mov = e.libro.mes.movimientos;
  const vend = personas(area(e, 'ventas')) * sueldoArea(p, e, area(e, 'ventas'));
  o.mesActual.gastoAdquisicion = (mov.marketing ?? 0) + vend + (mov.comisiones ?? 0);
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.mesActual = { ...mesVacio(), clientesInicio: clientesConMantenimiento(o) };

  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + p.mundo.paises[e.pais].inflacionAnual, 1 / 12);
    o.precios.puesto = redondear(o.precios.puesto * inf);
    o.precios.hora = redondear(o.precios.hora * inf);
    for (const c of o.clientes) c.mantenimientoAnual = redondear(c.mantenimientoAnual * inf);
  }

  const m = e.mercados[0];
  const ref = precioRefPuesto(p, e);
  const haceUnAnio = e.historial.length >= 12 ? e.historial[e.historial.length - 12].indicadores['participacion'] ?? 0 : 0;
  return mesCompetidores(p, m, {
    precioRelativo: ref > 0 ? (o.precios.puesto * (1 - descuentoPromedio(o))) / ref : 1,
    calidad: calidadLicencias(o).pyme,
    participacion: m.participacion,
    participacionHaceUnAnio: haceUnAnio,
    ventasSemanaUSDReferencia: D.precioPuesto[e.segmento] * 40,
  }, az, D.nombresCompetidores, D.calidadCompetidores, 0, e.pais === 'US' ? 5_000_000 : 900_000);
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
      pr.puesto = pos('puesto') ?? pr.puesto;
      pr.hora = pos('hora') ?? pr.hora;
      if (Number.isFinite(num('mantenimiento'))) pr.mantenimiento = limitar(num('mantenimiento'), 0, 0.4);
      if (Number.isFinite(num('descuentoMaximo'))) pr.descuentoMaximo = limitar(num('descuentoMaximo'), 0, 0.5);
      if (a.implementacion === 'porHora' || a.implementacion === 'precioFijo') pr.implementacion = a.implementacion;
      return { ok: true, mensaje: 'Precios actualizados para las ventas nuevas.' };
    }
    case 'vendeA': {
      o.vendeA = { pymes: a.pymes !== false, grandes: a.grandes === true };
      if (!o.vendeA.pymes && !o.vendeA.grandes) o.vendeA.pymes = true;
      return { ok: true, mensaje: 'Listo.' };
    }
    case 'revendedores': {
      o.revendedores = a.activo === true;
      return { ok: true, mensaje: o.revendedores ? `Vas a vender también con revendedores: traen oportunidades y se quedan con el ${formatoPorcentaje(D.comisionRevendedor, 0)} de la licencia.` : 'Dejás de vender con revendedores (las ventas que ya traen siguen).' };
    }
  }
  return { ok: false, mensaje: 'Acción desconocida.' };
}

// ---------------- Métricas ----------------

function ventas12(e: Empresa): { ventas: Centavos; ebitda: Centavos; meses: number } {
  const ult = e.historial.slice(-12);
  const er = estadoResultados(sumarMovimientos(ult));
  return { ventas: er.ventas, ebitda: er.ebitda, meses: ult.length };
}

function crecimientoVentas(e: Empresa): number {
  const h = e.historial;
  if (h.length < 24) return 0;
  const ahora = estadoResultados(sumarMovimientos(h.slice(-12))).ventas;
  const antes = estadoResultados(sumarMovimientos(h.slice(-24, -12))).ventas;
  return antes > 0 ? ahora / antes - 1 : 0;
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ult12 = o.meses.slice(-12);
  const licencias = ult12.reduce((s, m) => s + m.licencias, 0);
  const servicios = ult12.reduce((s, m) => s + m.servicios, 0);
  const cierres = ult12.reduce((s, m) => s + m.cierres, 0);
  const perdidas = ult12.reduce((s, m) => s + m.perdidas, 0);
  const horasHechas = ult12.reduce((s, m) => s + m.horasHechas, 0);
  const horasPasadas = ult12.reduce((s, m) => s + m.horasPasadas, 0);
  const bajas = ult12.reduce((s, m) => s + m.bajasMantenimiento, 0);
  const inicio = ult12.length > 0 ? ult12[0].clientesInicio : 0;
  const renovacion = inicio > 0 ? limitar(1 - bajas / inicio, 0, 1) : 0;
  const gasto = ult12.reduce((s, m) => s + m.gastoAdquisicion, 0);
  const cac = cierres > 0 ? gasto / cierres : 0;
  const mant = mantenimientoAnual(o);
  const cap = capacidadHorasSemana(p, e);
  const pend = horasPendientes(o);
  const utilizacion = cap > 0 ? limitar(o.semana.horasHechas / cap, 0, 1) : 0;
  const v = ventas12(e);
  const margen = v.ventas > 0 ? v.ebitda / v.ventas : 0;
  const cal = calidadLicencias(o);
  const instalados = o.clientes.filter((c) => c.instalado).length;
  const fm = factorMercado(p, o);
  const satProm = o.clientes.length > 0 ? o.clientes.reduce((s, c) => s + c.satisfaccion, 0) / o.clientes.length : 0;
  const bm = bajaMantenimiento(p, e, o, satProm || 70);
  const etapas = { calificacion: 0, demo: 0, propuesta: 0, negociacion: 0 };
  for (const x of o.oportunidades) etapas[x.etapa]++;
  return [
    metrica('ventasLicencias', 'Licencias vendidas (últimos 12 meses)', licencias, 'dinero', [`${formatoNumero(cierres)} ventas cerradas en el año`, 'Se cobran a 60–90 días: entre que vendés y cobrás pasan meses.'], { moneda, termino: 'licencia' }),
    metrica('mantenimiento', 'Mantenimiento anual (lo recurrente)', mant, 'dinero', [
      `${formatoNumero(clientesConMantenimiento(o))} clientes pagan mantenimiento (${formatoPorcentaje(o.precios.mantenimiento, 0)} de la licencia por año, para los nuevos)`,
      `En dólares: US$ ${formatoNumero(aUSD(p, e.pais, mant), 0)} por año`,
    ], { moneda, termino: 'mantenimiento' }),
    metrica('servicios', 'Implementación facturada (12 meses)', servicios, 'dinero', [`${formatoNumero(horasHechas, 0)} horas trabajadas por los consultores en el año`, o.precios.implementacion === 'precioFijo' ? 'Precio cerrado: si el proyecto se pasa de horas, las horas extra las ponés vos.' : 'Por hora: el cliente paga todas las horas, pero si se pasan del presupuesto se enoja.'], { moneda, termino: 'implementacion' }),
    metrica('clientes', 'Clientes', o.clientes.length, 'numero', [`${formatoNumero(instalados)} ya usan el sistema; ${formatoNumero(o.proyectos.length)} en implementación`, `${formatoNumero(o.clientes.filter((c) => c.grande).length)} son grupos grandes`, `Satisfacción promedio: ${formatoNumero(satProm, 0)}/100`]),
    metrica('renovacion', 'Renovación del mantenimiento', renovacion, 'porcentaje', [
      inicio > 0 ? `De ${formatoNumero(inicio)} clientes con mantenimiento hace un año, ${formatoNumero(bajas)} lo dejaron` : 'Todavía no hay un año de historia: se muestra la estimación.',
      ...bm.pasos,
    ], { termino: 'mantenimiento', tono: renovacion >= 0.88 ? 'bien' : renovacion > 0 && renovacion < 0.75 ? 'alerta' : 'neutro', decimales: 0, ...(inicio <= 0 ? { textoValor: `~${formatoPorcentaje(1 - bm.valor, 0)}` } : {}) }),
    metrica('proyectos', 'Horas de implementación pendientes', pend, 'numero', [
      `${formatoNumero(o.proyectos.length)} proyectos en curso`,
      `Tus consultores rinden ${formatoNumero(cap, 0)} horas por semana: ${cap > 0 ? `unas ${formatoNumero(pend / cap, 0)} semanas de trabajo atrasado` : 'sin consultores, no avanza nada'}`,
      'Un cliente que espera mucho se enoja (y deja el mantenimiento).',
    ], { termino: 'implementacion', tono: cap > 0 && pend / cap > 12 ? 'alerta' : cap <= 0 && pend > 0 ? 'alerta' : 'neutro', textoValor: `${formatoNumero(pend, 0)} h` }),
    metrica('horasPasadas', 'Horas pasadas del presupuesto', horasHechas > 0 ? horasPasadas / horasHechas : 0, 'porcentaje', [`${formatoNumero(horasPasadas, 0)} de ${formatoNumero(horasHechas, 0)} horas del año fueron por encima de lo presupuestado`, 'Bajan con el instalador automático, menos deuda técnica y un gerente de implementaciones.'], { termino: 'horasPasadas', tono: horasHechas > 0 && horasPasadas / horasHechas > 0.2 ? 'alerta' : 'neutro', decimales: 0 }),
    metrica('utilizacion', 'Ocupación de los consultores', utilizacion, 'porcentaje', [`Esta semana: ${formatoNumero(o.semana.horasHechas, 0)} horas de ${formatoNumero(cap, 0)} posibles`, 'Sin proyectos, los consultores cobran igual: es un costo fijo.'], { decimales: 0 }),
    metrica('embudo', 'Oportunidades abiertas', o.oportunidades.length, 'numero', [
      `Calificación ${etapas.calificacion} · Demo ${etapas.demo} · Propuesta ${etapas.propuesta} · Negociación ${etapas.negociacion}`,
      `Interesados esta semana: ${formatoNumero(o.semana.leads, 1)}; oportunidades nuevas: ${formatoNumero(o.semana.oportunidades)}`,
      o.revendedores ? `${formatoNumero(o.oportunidades.filter((x) => x.revendedor).length)} las trabajan revendedores` : 'Sin revendedores.',
    ]),
    metrica('cierre', 'Tasa de cierre', cierres + perdidas > 0 ? cierres / (cierres + perdidas) : 0, 'porcentaje', [`Últimos 12 meses: ${formatoNumero(cierres)} ganadas y ${formatoNumero(perdidas)} perdidas`, 'Sube con mejor producto, precio cerrado de implementación, descuentos, clientes que te recomiendan y un buen director comercial.'], { decimales: 0 }),
    metrica('cac', 'Costo de conseguir un cliente', cac, 'dinero', [`Marketing, sueldos de vendedores y comisiones de revendedores del año: ${formatoMoneda(gasto, moneda)}`, `÷ ${formatoNumero(cierres)} ventas`], { moneda, termino: 'cac', ...(cac <= 0 ? { textoValor: '—' } : {}) }),
    metrica('margen', 'Margen EBITDA (12 meses)', margen, 'porcentaje', [`Ganancia operativa ÷ ventas de los últimos ${v.meses} meses`, 'Las licencias dejan 85–90%; la implementación, 30–40%.'], { termino: 'ebitda', tono: margen > 0.2 ? 'bien' : margen < 0 ? 'alerta' : 'neutro', decimales: 0 }),
    metrica('mercado', 'Tamaño del mercado', fm, 'porcentaje', [`Las concesionarias que compran licencias son ${formatoPorcentaje(1 - fm, 0)} menos que en 2026: la nube se queda con una parte cada año.`, o.nube > 0 ? 'Ahora mismo un competidor en la nube está acelerando la caída.' : 'La versión web te protege un poco.'], { decimales: 0 }),
    metrica('calidad', 'Calidad del sistema (chicas / grupos)', cal.pyme, 'numero', [`Valor de las funciones, menos la deuda técnica (${formatoNumero(o.deudaTecnica, 0)}/100) y el atraso en actualizaciones (${formatoNumero(o.desactualizacion, 0)}/100)`], { textoValor: `${formatoNumero(cal.pyme, 0)} / ${formatoNumero(cal.grande, 0)}` }),
    metrica('deudaTecnica', 'Deuda técnica', o.deudaTecnica, 'numero', ['Atajos en el código: frenan a ingeniería y hacen que las implementaciones se pasen de horas.'], { termino: 'deudaTecnica', tono: o.deudaTecnica > 50 ? 'alerta' : 'neutro' }),
    metrica('desactualizacion', 'Atraso en actualizaciones', o.desactualizacion, 'numero', [
      `Mantener el sistema al día pide ${formatoNumero(necesidadActualizacion(o), 1)} programadores de tiempo completo (${formatoNumero(D.actualizacion.base, 2)} fijos + 1 cada ${formatoNumero(D.actualizacion.clientesPorProgramador)} clientes con mantenimiento; un grupo grande cuenta por 3)`,
      `Tu ingeniería rinde como ${formatoNumero(horasIngenieria(p, e, o), 1)} personas: esto va antes que las funciones nuevas`,
      `Cada punto de atraso baja ${formatoNumero(0.35, 2)} la calidad y enoja a los clientes que pagan mantenimiento`,
    ], { termino: 'actualizacion', tono: o.desactualizacion > 25 ? 'alerta' : 'neutro' }),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const pasos: string[] = [];
  const activosNetos = Math.max(0, e.libro.saldos.caja - (-e.libro.saldos.deudaBancaria));
  const v = ventas12(e);
  const anualizar = v.meses > 0 ? 12 / v.meses : 0;
  const ventas = redondear(v.ventas * anualizar);
  const ebitda = redondear(v.ebitda * anualizar);
  const mant = mantenimientoAnual(o);
  if (ventas <= 0) {
    const costoSemana = sueldoArea(p, e, area(e, 'ingenieria')) * MESES_POR_SEMANA;
    const producto = redondear(semanasConstruidas(o) * costoSemana * 1.1);
    const idea = redondear(desdeUSD(p, e.pais, 80_000, 'software') * (0.5 + p.fundador.reputacion / 100));
    const valor = producto + idea + activosNetos;
    pasos.push('Todavía no vendiste: se valúa lo construido, el equipo y la caja.');
    pasos.push(`Sistema construido: ${formatoNumero(semanasConstruidas(o), 0)} semanas-ingeniero × costo × 1,1 = ${formatoMoneda(producto, moneda)}`);
    pasos.push(`Idea y equipo fundador: ${formatoMoneda(idea, moneda)}`);
    pasos.push(`Caja neta de deuda: ${formatoMoneda(activosNetos, moneda)}`);
    return { valor, pasos };
  }
  if (ebitda <= 0) {
    // Sin ganancia: lo que pagaría un comprador por la base de clientes y las ventas.
    const valor = Math.max(redondear(mant * 2.5 + (ventas - mant) * 0.5), activosNetos);
    pasos.push('Todavía no gana plata: un comprador paga por la base de clientes.');
    pasos.push(`Mantenimiento anual ${formatoMoneda(mant, moneda)} × 2,5 + resto de las ventas ${formatoMoneda(Math.max(0, ventas - mant), moneda)} × 0,5`);
    pasos.push(`= ${formatoMoneda(valor, moneda)}`);
    return { valor, pasos };
  }
  let mult = 11;
  pasos.push('Múltiplo base del software con licencia: 11 veces la ganancia operativa anual (EBITDA).');
  const crec = crecimientoVentas(e);
  const porCrec = limitar(crec * 5, -2, 3);
  mult += porCrec;
  if (e.historial.length >= 24) pasos.push(`${porCrec >= 0 ? '+' : ''}${formatoNumero(porCrec, 1)} por el crecimiento de las ventas (${formatoPorcentaje(crec, 0)} en el año)`);
  const recurrente = ventas > 0 ? mant / ventas : 0;
  const porRec = limitar((recurrente - 0.3) * 4, -1, 2);
  mult += porRec;
  pasos.push(`${porRec >= 0 ? '+' : ''}${formatoNumero(porRec, 1)} porque el ${formatoPorcentaje(recurrente, 0)} de las ventas es mantenimiento (se repite cada año)`);
  const porNube = o.nube > 0 && !estaLanzada(o, 'web') ? -2 : estaLanzada(o, 'web') ? 0.5 : -0.5;
  mult += porNube;
  pasos.push(`${porNube >= 0 ? '+' : ''}${formatoNumero(porNube, 1)} por el riesgo de que la nube se coma el negocio${estaLanzada(o, 'web') ? ' (tenés versión web)' : ''}`);
  const humor = p.mundo.paises[e.pais].humorInversor;
  mult *= humor;
  pasos.push(`× ${formatoNumero(humor, 2)} por el humor de los compradores de empresas`);
  if (e.pais === 'AR') {
    mult *= 0.6;
    pasos.push('× 0,6 por riesgo país');
  }
  mult = limitar(mult, 4, 16);
  const valor = Math.max(redondear(ebitda * mult), redondear(mant * 2.5), activosNetos);
  pasos.push(`Múltiplo final: ${formatoNumero(mult, 1)} × EBITDA ${formatoMoneda(ebitda, moneda)} = ${formatoMoneda(redondear(ebitda * mult), moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena ----------------

function escena(_p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ing = personas(area(e, 'ingenieria'));
  const ven = personas(area(e, 'ventas'));
  const imp = personas(area(e, 'implementacion'));
  const sop = personas(area(e, 'soporte'));
  const adm = personas(area(e, 'administracion'));
  const total = ing + ven + imp + sop + adm + e.equipo.ejecutivos.length + 1;
  const etapa = total <= 2 ? 0 : total <= 6 ? 1 : total <= 25 ? 2 : total <= 120 ? 3 : 4;
  const lugares = ['Un cuarto con una notebook', 'Una oficina chica', 'Oficina propia con sala de capacitación', 'Varios pisos de oficinas', 'Sede propia'];
  return {
    familia: 'software',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'ingenieria', cantidad: ing + (e.politicas.fundadorEnOperacion ? 1 : 0), ocupacion: 0.9 },
      { rol: 'ventas', cantidad: ven, ocupacion: 0.8 },
      // Los consultores están casi siempre en las concesionarias: en la oficina se ve una parte.
      { rol: 'soporte', cantidad: sop + Math.ceil(imp / 3), ocupacion: 0.8 },
      { rol: 'administracion', cantidad: adm + e.equipo.ejecutivos.length, ocupacion: 0.7 },
    ],
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: limitar(0.3 + o.proyectos.length / 15, 0.2, 1),
    luces: true,
    temporada: 'normal',
    alerta: null,
    tablero: [
      { etiqueta: 'Clientes', valor: formatoNumero(o.clientes.length) },
      { etiqueta: 'Mantenimiento', valor: formatoMoneda(mantenimientoAnual(o), moneda) },
    ],
    extras: { licencias: 1, deuda: o.deudaTecnica, lanzado: estaLanzada(o, 'mvp') ? 1 : 0 },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ultimo = o.meses[o.meses.length - 1];
  const ventasMes = e.libro.mes.movimientos.ventas ? -e.libro.mes.movimientos.ventas : 0;
  return {
    ventasUSD: aUSD(p, e.pais, Math.max(0, ventasMes)),
    clientes: o.clientes.length,
    mantenimiento: mantenimientoAnual(o),
    licencias: ultimo?.licencias ?? 0,
    participacion: e.mercados[0]?.participacion ?? 0,
    deudaTecnica: o.deudaTecnica,
    horasPendientes: horasPendientes(o),
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const capImp = capacidadHorasSemana(p, e);
  const pend = horasPendientes(o);
  const sop = capacidadArea(p, e, 'soporte').valor;
  const nec = necesidadSoporte(o);
  const capVen = capacidadArea(p, e, 'ventas').valor;
  // Ingeniería: lo que pide mantener el sistema al día más una persona para funciones nuevas.
  const capIng = horasIngenieria(p, e, o);
  return {
    ingenieria: estaLanzada(o, 'mvp') ? (necesidadActualizacion(o) + 1) / Math.max(0.1, capIng) : 0.95,
    ventas: capVen > 0 ? o.oportunidades.filter((x) => !x.revendedor).length / (capVen * 16) : 0,
    // Atraso de más de 8 semanas de trabajo = falta gente.
    implementacion: capImp > 0 ? pend / (capImp * 8) : pend > 0 ? 10 : 0,
    soporte: sop > 0 ? nec / sop : nec >= 0.05 ? 10 : 0,
    administracion: totalPersonas(e) / Math.max(10, personas(area(e, 'administracion')) * 30),
  };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const ing = area(e, 'ingenieria');
  const mant = mantenimientoAnual(o);
  const mayor = o.clientes.reduce((m, c) => Math.max(m, c.mantenimientoAnual), 0);
  const capImp = capacidadHorasSemana(p, e);
  return {
    lanzado: estaLanzada(o, 'mvp') ? 1 : 0,
    clientes: o.clientes.length,
    clientesMiles: o.clientes.length / 1000,
    clientesGrandes: o.clientes.filter((c) => c.grande).length,
    deudaTecnica: o.deudaTecnica,
    sinCertificacion: 1,
    concentracion: mant > 0 ? mayor / mant : 0,
    ingenieros: personas(ing),
    moralIngenieria: ing.moral,
    moralBajaIngenieria: Math.max(0, 60 - ing.moral),
    sinCTO: e.equipo.ejecutivos.some((x) => x.cargo === 'cto') ? 0.6 : 1,
    gigante: o.gigante,
    nube: o.nube,
    sinWeb: estaLanzada(o, 'web') ? 0 : 1,
    proyectos: o.proyectos.length,
    atrasoImplementacion: capImp > 0 ? horasPendientes(o) / capImp : horasPendientes(o) > 0 ? 30 : 0,
    usoServidores: 0,
    desactualizacion: o.desactualizacion,
  };
}

function efectoEvento(_p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null {
  const o = op(e);
  switch (efecto) {
    case 'gigante':
      o.gigante = Math.max(o.gigante, Math.round(valor));
      return null;
    case 'nube':
      o.nube = Math.max(o.nube, Math.round(valor));
      return null;
    case 'costoAnuncios':
      o.costoAnuncios = Math.max(o.costoAnuncios, valor);
      return null;
    case 'deudaTecnica':
      o.deudaTecnica = limitar(o.deudaTecnica + valor, 0, 100);
      return null;
    case 'aMedida':
      o.aMedidaPendiente += valor;
      return null;
    case 'proyectoComplicado': {
      const pr = o.proyectos.reduce<(typeof o.proyectos)[number] | null>((m, x) => (!m || x.horasPresupuestadas > m.horasPresupuestadas ? x : m), null);
      if (!pr) return null;
      pr.horasNecesarias = Math.max(pr.horasNecesarias, pr.horasHechas) * (1 + Math.max(0, valor));
      return `El proyecto de ${pr.nombre} va a llevar más horas.`;
    }
    case 'enojarCliente': {
      const pr = o.proyectos[0];
      const cli = pr ? o.clientes.find((c) => c.id === pr.clienteId) : o.clientes[0];
      if (!cli) return null;
      cli.satisfaccion = limitar(cli.satisfaccion - valor, 0, 100);
      return null;
    }
    case 'satisfaccionTodos':
      for (const c of o.clientes) c.satisfaccion = limitar(c.satisfaccion + valor, 0, 100);
      return null;
    case 'auditarLicencias': {
      // Puestos usados sin pagar: se cobran, pero los clientes se enojan.
      const puestos = o.clientes.reduce((s, c) => s + c.puestos, 0) * valor;
      const monto = redondear(puestos * o.precios.puesto * 0.7);
      if (monto > 0) vender(_p, e, monto, 'Licencias que se usaban sin pagar (auditoría)', { plazoSemanas: plazoCobro(false), origen: 'licencias' });
      for (const c of o.clientes) c.satisfaccion = limitar(c.satisfaccion - 12, 0, 100);
      return monto > 0 ? `Cobraste ${formatoMoneda(monto, monedaDe(e.pais))} de licencias que se usaban sin pagar.` : null;
    }
    case 'perderClientesPyme': {
      let q = 0;
      for (const c of o.clientes) if (c.conMantenimiento && sucede(az, valor)) {
        c.conMantenimiento = false;
        q++;
      }
      o.mesActual.bajasMantenimiento += q;
      return q > 0 ? `${formatoNumero(q)} clientes dejaron el mantenimiento.` : null;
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
  o.precios.puesto = r(o.precios.puesto);
  o.precios.hora = r(o.precios.hora);
  for (const c of o.clientes) c.mantenimientoAnual = r(c.mantenimientoAnual);
  for (const x of o.proyectos) {
    x.tarifa = r(x.tarifa);
    x.montoFijo = r(x.montoFijo);
    x.facturado = r(x.facturado);
  }
  o.semana.licencias = r(o.semana.licencias);
  o.semana.servicios = r(o.semana.servicios);
  for (const m of [...o.meses, o.mesActual]) {
    m.licencias = r(m.licencias);
    m.mantenimiento = r(m.mantenimiento);
    m.servicios = r(m.servicios);
    m.gastoAdquisicion = r(m.gastoAdquisicion);
  }
}

export const RUBRO_MODULO_LICENCIAS: ModuloFamilia = {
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
