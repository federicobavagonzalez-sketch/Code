// Familia 1 · Software — rubro SaaS (facturación y cobranzas para pymes).
// Atender un cliente más casi no cuesta; conseguirlo, sí. La plata entra de a poco cada mes.

import { mercadoEpoca } from '../mundo/tecnologias';
import { RUBRO_SAAS } from '../../datos/rubros/saas';
import type { DatosFuncion } from '../../datos/tipos';
import { estadoResultados, sumarMovimientos } from '../contabilidad/libro';
import { aUSD, datosPais, desdeUSD, importadoUSD, limitar, monedaDe, nombreEmpresaCliente, nuevoId } from '../contexto';
import { entre, poisson, redondeoAleatorio, sucede, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { metrica, type Metrica, type ValorExplicado } from '../nucleo/explicacion';
import { atractivo, competidoresActivos, crearMercado, mesCompetidores } from '../mercado/demanda';
import { efectoEconomia } from '../mundo/economia';
import { area, areaDelFundador, bonusCargo, capacidadArea, indemnizacion, personas, sueldoArea, totalPersonas } from '../empresa/equipo';
import { actualizarConocimiento, efectoCanal } from '../empresa/marketing';
import { comprarBien, devengarDiferido, gastar, vender } from '../empresa/finanzas';
import type { CohorteClientes, Empresa, EstadoPartida, EstadoSoftware, Suceso } from '../tipos';
import type { DescripcionEscena, ModuloFamilia, OpcionesCreacion, ResultadoAccion } from './familia';

const D = RUBRO_SAAS;

function op(e: Empresa): EstadoSoftware {
  if (e.operacion.tipo !== 'software') throw new Error('La empresa no es de software');
  return e.operacion;
}

export function funcionDatos(id: string): DatosFuncion {
  const f = D.funciones.find((x) => x.id === id);
  if (!f) throw new Error(`Función desconocida: ${id}`);
  return f;
}

export function lanzada(o: EstadoSoftware, id: string): boolean {
  return o.funciones.some((f) => f.id === id && f.estado === 'lanzada');
}

export function valorProducto(o: EstadoSoftware): { pyme: number; grande: number } {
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

/** Calidad percibida: valor de las funciones, menos lo que molesta la deuda técnica y las caídas. */
export function calidadPercibida(o: EstadoSoftware): { pyme: number; grande: number } {
  const v = valorProducto(o);
  const castigo = o.deudaTecnica * 0.12 + (o.caida > 0 ? 12 : 0);
  return { pyme: limitar(12 + v.pyme * 0.88 - castigo, 0, 100), grande: limitar(10 + v.grande * 0.9 - castigo, 0, 100) };
}

export function clientesPyme(o: EstadoSoftware): number {
  return o.cohortes.reduce((s, c) => s + c.clientes, 0);
}

export function mrrPyme(o: EstadoSoftware): Centavos {
  return o.cohortes.reduce((s, c) => s + c.clientes * c.mrrCliente, 0);
}

export function mrrGrandes(o: EstadoSoftware): Centavos {
  return o.cuentas.reduce((s, c) => s + c.mrr, 0);
}

export function mrrTotal(o: EstadoSoftware): Centavos {
  return mrrPyme(o) + mrrGrandes(o);
}

/** Precio de referencia del mercado por cliente pyme (plan profesional), en moneda local de hoy. */
function precioRefPyme(p: EstadoPartida, e: Empresa): Centavos {
  return desdeUSD(p, e.pais, D.precioPyme[e.segmento], 'software');
}

/** Ingreso mensual por cliente pyme nuevo según el modelo de precios (antes del descuento anual). */
export function arpaPyme(o: EstadoSoftware): { valor: Centavos; pasos: string[]; fraccionPro: number } {
  const v = valorProducto(o);
  if (o.precios.modelo === 'porUsuario') {
    const valor = redondear(o.precios.porUsuario * D.usuariosPorPyme);
    return { valor, pasos: [`Precio por usuario × ${D.usuariosPorPyme} usuarios promedio por pyme`], fraccionPro: 0 };
  }
  const fraccionPro = limitar(0.3 + (0.4 * v.pyme) / 100, 0.2, 0.75);
  const valor = redondear(o.precios.pro * fraccionPro + o.precios.basico * (1 - fraccionPro));
  return { valor, pasos: [`${formatoPorcentaje(fraccionPro, 0)} elige el plan Profesional y el resto el Básico (más funciones = más eligen el Profesional)`], fraccionPro };
}

function usoServidores(o: EstadoSoftware): number {
  const grandesUsuarios = o.cuentas.reduce((s, c) => s + c.usuarios, 0);
  const ia = lanzada(o, 'ia') ? 1.3 : 1;
  return (clientesPyme(o) + grandesUsuarios * 0.12 + o.usuariosGratis * 0.08) * ia;
}

function costoServidoresMensual(p: EstadoPartida, e: Empresa, o: EstadoSoftware): { monto: Centavos; pasos: string[] } {
  const moneda = monedaDe(e.pais);
  const uso = usoServidores(o);
  const unidad = importadoUSD(p, e.pais, D.costoServidorUnidadUSD);
  let monto: number;
  const pasos = [`Uso: ${formatoNumero(uso, 0)} unidades (clientes, usuarios de cuentas grandes y usuarios gratis)`, `Costo a demanda: ${formatoMoneda(unidad, moneda, true)} por unidad por mes (la nube se paga en dólares)`];
  if (o.infra.modo === 'reservada') {
    const reservadaCosto = o.infra.reservada * unidad * (1 - D.descuentoReservada);
    const exceso = Math.max(0, uso - o.infra.reservada) * unidad;
    monto = reservadaCosto + exceso;
    pasos.push(`Capacidad reservada: ${formatoNumero(o.infra.reservada, 0)} unidades con ${formatoPorcentaje(D.descuentoReservada, 0)} de descuento, se usen o no; el excedente se paga a demanda`);
  } else {
    monto = uso * unidad;
  }
  pasos.push(`Total mensual: ${formatoMoneda(redondear(monto), moneda)}`);
  return { monto: redondear(monto), pasos };
}

function fraccionAnual(o: EstadoSoftware): number {
  return limitar(0.08 + o.precios.descuentoAnual * 2.6, 0, 0.75);
}

function necesidadSoporte(o: EstadoSoftware): number {
  const ayuda = lanzada(o, 'ayuda') ? 0.7 : 1;
  return (clientesPyme(o) / D.clientesPorAgente.pyme) * ayuda + o.cuentas.length / D.clientesPorAgente.grande;
}

function coberturaSoporte(p: EstadoPartida, e: Empresa, o: EstadoSoftware): number {
  const nec = necesidadSoporte(o);
  if (nec < 0.05) return 1.2;
  return capacidadArea(p, e, 'soporte').valor / nec;
}

function factorSoporte(cobertura: number): number {
  return limitar(1.35 - 0.4 * Math.min(cobertura, 1.5), 0.75, 1.35);
}

/** Churn mensual de pymes con su explicación. */
export function churnMensualPyme(p: EstadoPartida, e: Empresa, o: EstadoSoftware): { valor: number; pasos: string[] } {
  const cal = calidadPercibida(o).pyme;
  const fProd = limitar(1.5 - cal / 100, 0.55, 1.5);
  const cob = coberturaSoporte(p, e, o);
  const fSop = factorSoporte(cob);
  const ref = precioRefPyme(p, e);
  const arpa = clientesPyme(o) > 0 ? mrrPyme(o) / clientesPyme(o) : arpaPyme(o).valor;
  const precioRel = ref > 0 ? arpa / ref : 1;
  const fPrecio = limitar(Math.sqrt(Math.max(0.2, precioRel)), 0.6, 1.8);
  const fCaida = o.caida > 0 ? 1.7 : 1;
  const fGigante = o.gigante > 0 ? 1.5 : 1;
  const fCobr = lanzada(o, 'cobranzas') ? 0.9 : 1;
  const valor = D.churnPyme * fProd * fSop * fPrecio * fCaida * fGigante * fCobr;
  const pasos = [
    `Base del rubro: ${formatoPorcentaje(D.churnPyme)} de los clientes pyme se va por mes`,
    `× ${formatoNumero(fProd, 2)} por la calidad del producto (${formatoNumero(cal, 0)}/100)`,
    `× ${formatoNumero(fSop, 2)} por la atención al cliente (cobertura ${formatoPorcentaje(Math.min(cob, 9.99), 0)} de lo necesario)`,
    `× ${formatoNumero(fPrecio, 2)} por el precio (${formatoPorcentaje(precioRel, 0)} del precio de referencia)`,
  ];
  if (fCaida > 1) pasos.push('× 1,7 por la caída del servicio');
  if (fGigante > 1) pasos.push('× 1,5 porque un gigante regala algo parecido');
  if (fCobr < 1) pasos.push('× 0,9 por las cobranzas automáticas (tus clientes cobran mejor y se quedan)');
  pasos.push(`= ${formatoPorcentaje(valor, 2)} por mes`);
  return { valor, pasos };
}

function cohortePorAgregar(o: EstadoSoftware, semana: number, anual: boolean, mrr: Centavos, usuarios: number): CohorteClientes {
  const existente = o.cohortes.find((c) => c.semana === semana && c.anual === anual && c.mrrCliente === mrr);
  if (existente) return existente;
  const nueva: CohorteClientes = { semana, clientes: 0, mrrCliente: mrr, anual, usuarios };
  o.cohortes.push(nueva);
  return nueva;
}

function compactarCohortes(o: EstadoSoftware, semanaActual: number): void {
  // Las cohortes mensuales viejas con el mismo precio se juntan (no cambia nada en los números).
  const nuevas: CohorteClientes[] = [];
  const claves = new Map<string, CohorteClientes>();
  for (const c of o.cohortes) {
    if (c.clientes <= 0) continue;
    if (!c.anual && semanaActual - c.semana > 26) {
      const k = `${c.mrrCliente}|${Math.round(c.usuarios * 10)}`;
      const ex = claves.get(k);
      if (ex) {
        ex.clientes += c.clientes;
        continue;
      }
      claves.set(k, c);
    }
    nuevas.push(c);
  }
  o.cohortes = nuevas;
}

// ---------------- Creación ----------------

function crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, _op: OpcionesCreacion): EstadoSoftware {
  const pro = redondear(desdeUSD(p, e.pais, D.precioPyme[e.segmento], 'software'));
  const vendeA = { pymes: e.cliente !== 'grandes', grandes: e.cliente !== 'pymes' };
  const prueba = e.modelo === 'freemium' ? 'gratis' : e.cliente === 'grandes' ? 'ninguna' : 'prueba14';
  const mercado = crearMercado(p, az, `Software de facturación en ${datosPais(e.pais).nombre}`, D.nombresCompetidores, 5, D.calidadCompetidores, 0, e.pais === 'US' ? 4_000_000 : 800_000);
  e.mercados.push(mercado);
  return {
    tipo: 'software',
    vendeA,
    funciones: D.funciones.map((f) => ({ id: f.id, progreso: 0, estado: 'pendiente' as const })),
    hojaDeRuta: ['mvp', 'fiscal', 'cobranzas', 'reportes', 'bancos', 'ayuda', 'permisos', 'api', 'auditoria', 'multimoneda', 'movil', 'ia', 'gastos'],
    deudaTecnica: 5,
    velocidad: 0.5,
    asignacionDeuda: 0.1,
    precios: {
      modelo: 'niveles',
      basico: redondear(pro * 0.5),
      pro,
      porUsuario: redondear(desdeUSD(p, e.pais, D.precioUsuario[e.segmento], 'software')),
      empresa: redondear(desdeUSD(p, e.pais, D.precioEmpresa[e.segmento], 'software')),
      descuentoAnual: 0.15,
      prueba,
      descuentoNegociacion: 0.15,
    },
    infra: { modo: 'demanda', reservada: 0 },
    certificacion: { estado: 'no', semanasRestantes: 0, vence: 0 },
    cohortes: [],
    cuentas: [],
    oportunidades: [],
    usuariosGratis: 0,
    aMedidaPendiente: 0,
    caida: 0,
    disponibilidad: [],
    semana: { contactos: 0, pruebas: 0, nuevosPyme: 0, nuevosGrandes: 0, bajasPyme: 0, bajasGrandes: 0, mrrNuevo: 0, mrrPerdido: 0, mrrExpansion: 0, usoServidores: 0 },
    meses: [],
    mesActual: { nuevos: 0, bajas: 0, clientesInicio: 0, mrrInicio: 0, mrrPerdido: 0, mrrExpansion: 0, gastoAdquisicion: 0 },
    gigante: 0,
    costoAnuncios: 1,
  };
}

function inversionInicial(p: EstadoPartida, e: Empresa): void {
  comprarBien(p, e, 'Computadoras y equipamiento', desdeUSD(p, e.pais, 4_000, 'software'), 36);
}

// ---------------- Semana ----------------

function semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const sucesos: Suceso[] = [];
  const o = op(e);
  const ep = p.mundo.paises[e.pais];
  const dp = datosPais(e.pais);
  const moneda = monedaDe(e.pais);
  const s = (o.semana = { contactos: 0, pruebas: 0, nuevosPyme: 0, nuevosGrandes: 0, bajasPyme: 0, bajasGrandes: 0, mrrNuevo: 0, mrrPerdido: 0, mrrExpansion: 0, usoServidores: 0 });

  // 1) Ingeniería: construir funciones, pagar deuda técnica, cumplir desarrollos a medida.
  const bonusCTO = bonusCargo(e, 'cto');
  const cap = capacidadArea(p, e, 'ingenieria', bonusCTO).valor;
  const arrastre = 1 - o.deudaTecnica / 150;
  const velocidad = 0.75 + 0.5 * o.velocidad;
  let horas = cap * arrastre * velocidad;
  if (o.aMedidaPendiente > 0) {
    const usado = Math.min(o.aMedidaPendiente, horas * 0.5);
    o.aMedidaPendiente -= usado;
    horas -= usado;
  }
  const paraDeuda = horas * o.asignacionDeuda;
  let paraFunciones = horas - paraDeuda;
  const trabajoFunciones = paraFunciones;
  for (const id of o.hojaDeRuta) {
    if (paraFunciones <= 0.0001) break;
    const f = o.funciones.find((x) => x.id === id);
    if (!f || f.estado === 'lanzada') continue;
    const d = funcionDatos(id);
    if (d.requiere && !d.requiere.every((r) => lanzada(o, r))) continue;
    const falta = d.esfuerzo - f.progreso;
    const usado = Math.min(falta, paraFunciones);
    f.progreso += usado;
    paraFunciones -= usado;
    if (f.progreso >= d.esfuerzo - 1e-9) {
      f.estado = 'lanzada';
      f.semanaLanzada = p.semana;
      sucesos.push({
        tipo: 'empresa',
        titulo: id === 'mvp' ? '¡Lanzaste la primera versión!' : `Lanzaste: ${d.nombre}`,
        texto: id === 'mvp' ? 'Ya tenés un producto para vender. Ahora hay que conseguir clientes: marketing, pruebas gratis y precios.' : d.descripcion,
        frena: id === 'mvp',
      });
    }
  }
  o.deudaTecnica = limitar(o.deudaTecnica + trabajoFunciones * (0.02 + 0.07 * o.velocidad) * (1 - bonusCTO) - paraDeuda * 0.6 + 0.02, 0, 100);

  // Certificación de seguridad.
  if (o.certificacion.estado === 'enCurso') {
    o.certificacion.semanasRestantes--;
    if (o.certificacion.semanasRestantes <= 0) {
      if (lanzada(o, 'auditoria')) {
        o.certificacion.estado = 'vigente';
        o.certificacion.vence = p.semana + 52;
        sucesos.push({ tipo: 'empresa', titulo: 'Conseguiste la certificación de seguridad', texto: 'Las empresas grandes ahora te toman en serio: suben mucho las chances de cerrar grandes cuentas.', frena: false });
      } else {
        o.certificacion.estado = 'no';
        sucesos.push({ tipo: 'alerta', titulo: 'Fallaste la auditoría de seguridad', texto: 'El auditor pidió un registro de auditoría (quién hizo qué y cuándo). Construilo y volvé a intentar.', frena: false });
      }
    }
  } else if (o.certificacion.estado === 'vigente' && p.semana >= o.certificacion.vence) {
    gastar(p, e, 'gastosGenerales', importadoUSD(p, e.pais, D.certificacion.renovacionUSD), 'Renovación de la certificación de seguridad', { iva: true });
    o.certificacion.vence = p.semana + 52;
  }

  const listo = lanzada(o, 'mvp');
  const cal = calidadPercibida(o);
  const mercado = e.mercados[0];
  const comps = competidoresActivos(mercado);

  // 2) Mercado pyme: contactos → pruebas → clientes.
  const refPyme = precioRefPyme(p, e);
  const arpa = arpaPyme(o).valor;
  const precioRel = refPyme > 0 ? arpa / refPyme : 1;
  const elasticidad = D.elasticidad[e.segmento];
  const potencial = dp.pymes * dp.adopcionNube * D.fraccionNicho * D.pesoSegmento[e.segmento];
  const compradores = (potencial * D.enMercadoAnual) / 52 * efectoEconomia(ep, D.sensibilidad.economia) * mercadoEpoca(p, e.rubro);
  let alcanceMarca = 0;
  let contactos = 0;
  for (const c of D.canales) {
    const mult = c.id === 'redes' || c.id === 'buscadores' ? o.costoAnuncios : 1;
    const ef = efectoCanal(p, e, c, compradores, mult);
    contactos += ef.contactos;
    alcanceMarca += (ef.contactos / Math.max(1, compradores)) * c.construyeMarca * 0.15;
  }
  const clientesP = clientesPyme(o);
  contactos += compradores * e.marketing.conocimiento * 0.05; // te buscan por nombre
  contactos += clientesP * 0.0012 * (cal.pyme / 50); // recomendaciones de clientes
  // Ventas del fundador: al principio, los primeros clientes los conseguís vos (llamadas, conocidos, demos).
  const dondeFundador = areaDelFundador(p, e);
  if (listo && dondeFundador) {
    contactos += (p.fundador.habilidades.ventas / 100) * 5 * Math.max(0.15, 1 - clientesP / 150) * (dondeFundador.area === 'ventas' ? 1.6 : 0.6);
  }
  contactos = Math.min(contactos, compradores * 0.8);
  alcanceMarca += (clientesP * 0.002) / Math.max(1, potencial / 52);
  actualizarConocimiento(e, alcanceMarca);
  s.contactos = contactos;

  let atrComp = 0;
  for (const c of comps) atrComp += atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
  if (o.gigante > 0) atrComp += atractivo({ calidad: 52, precioRelativo: 0.2, conocimiento: 0.7 }, elasticidad);
  const atrNo = 1.1;
  const atrUs = atractivo({ calidad: cal.pyme, precioRelativo: precioRel, conocimiento: 1 }, elasticidad);
  const elegido = atrUs / (atrUs + atrComp + atrNo);
  // Participación de mercado para mostrar (con el conocimiento real que tenés).
  const atrUsMercado = atractivo({ calidad: cal.pyme, precioRelativo: precioRel, conocimiento: e.marketing.conocimiento }, elasticidad);
  const totalMercado = atrUsMercado + atrComp;
  mercado.participacion = listo && o.vendeA.pymes ? atrUsMercado / Math.max(1e-9, totalMercado) : 0;
  for (const c of comps) {
    const a = atractivo({ calidad: c.calidad, precioRelativo: c.precio, conocimiento: c.conocimiento }, elasticidad);
    c.participacion = a / Math.max(1e-9, totalMercado);
    c.ventasSemana = compradores * (a / (totalMercado + atrNo));
  }

  if (listo && o.vendeA.pymes) {
    const tasaPrueba = { ninguna: 0.2, prueba14: 0.45, prueba30: 0.5, gratis: 0.75 }[o.precios.prueba];
    const conversion = { ninguna: 1.35, prueba14: 1, prueba30: 0.95, gratis: 0 }[o.precios.prueba];
    const pruebas = contactos * tasaPrueba;
    s.pruebas = pruebas;
    let nuevos: number;
    if (o.precios.prueba === 'gratis') {
      o.usuariosGratis += redondeoAleatorio(az, pruebas);
      o.usuariosGratis -= redondeoAleatorio(az, o.usuariosGratis * 0.03);
      nuevos = poisson(az, o.usuariosGratis * 0.0045 * (elegido / 0.3));
      nuevos = Math.min(nuevos, o.usuariosGratis);
      o.usuariosGratis -= nuevos;
    } else {
      o.usuariosGratis = 0;
      // Los que llegan a la prueba ya te eligieron para probar: la competencia pesa, pero no anula.
      // Con un producto y un precio "normales" (elegido ≈ 0,35) convierte la tasa base; mejor, hasta el doble.
      const x = elegido / 0.35;
      nuevos = poisson(az, pruebas * D.conversionBase * conversion * ((2 * x) / (1 + x)));
    }
    if (nuevos > 0) {
      const anuales = redondeoAleatorio(az, nuevos * fraccionAnual(o));
      const mensuales = nuevos - anuales;
      const usuarios = o.precios.modelo === 'porUsuario' ? D.usuariosPorPyme : 0;
      if (mensuales > 0) cohortePorAgregar(o, p.semana, false, arpa, usuarios).clientes += mensuales;
      if (anuales > 0) {
        const mrrA = redondear(arpa * (1 - o.precios.descuentoAnual));
        cohortePorAgregar(o, p.semana, true, mrrA, usuarios).clientes += anuales;
        vender(p, e, mrrA * 12 * anuales, 'Suscripciones anuales cobradas por adelantado', { diferido: true, comision: D.comisionCobro });
      }
      s.nuevosPyme = nuevos;
      s.mrrNuevo += arpa * mensuales + redondear(arpa * (1 - o.precios.descuentoAnual)) * anuales;
      o.mesActual.nuevos += nuevos;
    }
  }

  // 3) Grandes cuentas: los vendedores generan oportunidades que tardan meses en cerrarse.
  const bonusCom = bonusCargo(e, 'comercial');
  if (listo && o.vendeA.grandes) {
    const capVentas = capacidadArea(p, e, 'ventas', bonusCom).valor;
    const ferias = (e.marketing.gastoEfectivo['ferias'] ?? 0) > 0 ? 0.3 : 0;
    const ritmoVendedores = capVentas * D.oportunidadesPorVendedorMes * MESES_POR_SEMANA * (0.4 + e.marketing.conocimiento * 1.5 + ferias) * (1 + bonusCom);
    // El mercado de empresas grandes es chico: de las del nicho que todavía no son clientes ni están
    // hablando con vos, solo algunas revisan su sistema cada año, y no todas te van a atender.
    // Con muchos vendedores te acercás a ese techo (rendimientos decrecientes).
    const potencialG = dp.empresasGrandes * dp.adopcionNube * D.fraccionNicho;
    const libres = Math.max(0, potencialG - o.cuentas.length - o.oportunidades.length);
    const techoG = (libres * D.enMercadoAnualGrandes * D.alcanceMaximoGrandes) / 52;
    const ritmo = techoG > 0 ? techoG * (1 - Math.exp(-ritmoVendedores / techoG)) : 0;
    const nuevasOp = poisson(az, ritmo);
    // Cada vendedor lleva unas 20 oportunidades abiertas como mucho.
    const tope = Math.max(60, Math.ceil(capVentas * 20));
    for (let i = 0; i < nuevasOp && o.oportunidades.length < tope; i++) {
      const [umin, umax] = D.usuariosGrande;
      const usuarios = Math.round(limitar(Math.exp(Math.log(umin) + (Math.log(umax) - Math.log(umin)) * Math.pow(entre(az, 0, 1), 1.6)), umin, umax));
      const ciclo = Math.round(entre(az, D.cicloVentaSemanas[0], D.cicloVentaSemanas[1]) * (1 + (usuarios / umax) * 0.4) * (1 - bonusCom * 0.4));
      o.oportunidades.push({
        id: nuevoId(p, 'op'),
        nombre: nombreEmpresaCliente(az),
        usuarios,
        mrr: redondear(usuarios * o.precios.empresa * (1 - o.precios.descuentoNegociacion)),
        semanasCiclo: ciclo,
        semanasTranscurridas: 0,
        etapa: 'calificacion',
      });
    }
    // Avance y cierre.
    const refEmpresa = desdeUSD(p, e.pais, D.precioEmpresa[e.segmento], 'software');
    const precioRelG = refEmpresa > 0 ? (o.precios.empresa * (1 - o.precios.descuentoNegociacion)) / refEmpresa : 1;
    let atrCompG = 0;
    for (const c of comps) atrCompG += atractivo({ calidad: c.calidad + 5, precioRelativo: c.precio, conocimiento: 1 }, D.elasticidad[e.segmento] * 0.7);
    const atrUsG = atractivo({ calidad: cal.grande, precioRelativo: precioRelG, conocimiento: 1 }, D.elasticidad[e.segmento] * 0.7);
    const shareG = atrUsG / (atrUsG + atrCompG / Math.max(1, comps.length) * 2 + 0.6);
    const faltantes = D.funciones.filter((f) => f.exigidaPorGrandes && !lanzada(o, f.id)).length;
    const fFunc = Math.pow(0.55, faltantes);
    const vendedorFundador = p.fundador.habilidades.ventas / 100;
    const restantes = [];
    for (const opo of o.oportunidades) {
      opo.semanasTranscurridas++;
      const avance = opo.semanasTranscurridas / opo.semanasCiclo;
      opo.etapa = avance < 0.25 ? 'calificacion' : avance < 0.5 ? 'demo' : avance < 0.8 ? 'propuesta' : 'negociacion';
      if (avance < 1) {
        restantes.push(opo);
        continue;
      }
      const fCert = o.certificacion.estado === 'vigente' ? 1 : opo.usuarios > 120 ? 0.12 : 0.3;
      const prob = limitar(D.cierreBase * shareG * 2 * fCert * fFunc * (1 + 1.5 * o.precios.descuentoNegociacion) * (1 + bonusCom * 0.8) * (0.85 + vendedorFundador * 0.3), 0, 0.92);
      if (sucede(az, prob)) {
        o.cuentas.push({ id: opo.id, nombre: opo.nombre, usuarios: opo.usuarios, mrr: opo.mrr, semanaAlta: p.semana, salud: 75, anual: false, aMedida: false });
        s.nuevosGrandes++;
        s.mrrNuevo += opo.mrr;
        o.mesActual.nuevos++;
        if (opo.mrr * 12 > 0 && aUSD(p, e.pais, opo.mrr * 12) > 50_000) {
          sucesos.push({ tipo: 'empresa', titulo: `Cerraste una cuenta grande: ${opo.nombre}`, texto: `${formatoNumero(opo.usuarios)} usuarios, ${formatoMoneda(opo.mrr, moneda)} por mes.`, frena: false });
        }
      }
    }
    o.oportunidades = restantes;
  } else {
    o.oportunidades = [];
  }

  // 4) Bajas (churn) y ampliaciones.
  const ch = churnMensualPyme(p, e, o).valor;
  const probSemana = 1 - Math.pow(1 - Math.min(0.9, ch), 12 / 52);
  for (const c of o.cohortes) {
    if (c.clientes <= 0) continue;
    if (!c.anual) {
      const bajas = Math.min(c.clientes, redondeoAleatorio(az, c.clientes * probSemana));
      c.clientes -= bajas;
      s.bajasPyme += bajas;
      s.mrrPerdido += bajas * c.mrrCliente;
    } else if (p.semana > c.semana && (p.semana - c.semana) % 52 === 0) {
      // Los anuales solo se van al renovar.
      const bajas = Math.min(c.clientes, redondeoAleatorio(az, c.clientes * (1 - Math.pow(1 - ch, 12)) * 0.75));
      c.clientes -= bajas;
      s.bajasPyme += bajas;
      s.mrrPerdido += bajas * c.mrrCliente;
      if (c.clientes > 0) vender(p, e, c.mrrCliente * 12 * c.clientes, 'Renovación de suscripciones anuales', { diferido: true, comision: D.comisionCobro });
    }
    // Por usuario: las pymes suman usuarios de a poco (ampliación).
    if (o.precios.modelo === 'porUsuario' && c.usuarios > 0 && c.usuarios < 14) {
      const antes = c.mrrCliente;
      const crec = 0.0011 * (cal.pyme / 60);
      c.usuarios *= 1 + crec;
      c.mrrCliente = redondear(c.mrrCliente * (1 + crec));
      s.mrrExpansion += (c.mrrCliente - antes) * c.clientes;
    }
  }
  const cob = coberturaSoporte(p, e, o);
  const churnG = D.churnGrande * limitar(1.5 - cal.grande / 100, 0.5, 1.5) * factorSoporte(cob) * (o.caida > 0 ? 2 : 1);
  const probG = 1 - Math.pow(1 - churnG, 12 / 52);
  const expG = D.expansionGrande * (cal.grande / 60) * Math.min(1.3, cob) * (lanzada(o, 'api') ? 1.3 : 1) * (lanzada(o, 'gastos') ? 1.25 : 1);
  const quedan = [];
  for (const c of o.cuentas) {
    if (sucede(az, probG * (c.aMedida ? 0.5 : 1))) {
      s.bajasGrandes++;
      s.mrrPerdido += c.mrr;
      continue;
    }
    // Las cuentas suman usuarios durante sus primeros años; después ya tienen a toda su gente adentro.
    const madurez = limitar(1 - (p.semana - c.semanaAlta) / (52 * D.aniosExpansionGrande), 0, 1);
    const antes = c.mrr;
    c.mrr = redondear(c.mrr * (1 + expG * madurez * MESES_POR_SEMANA));
    c.usuarios = Math.round(c.usuarios * (1 + expG * madurez * MESES_POR_SEMANA) * 1000) / 1000;
    s.mrrExpansion += c.mrr - antes;
    quedan.push(c);
  }
  o.cuentas = quedan;
  o.mesActual.bajas += s.bajasPyme + s.bajasGrandes;
  o.mesActual.mrrPerdido += s.mrrPerdido;
  o.mesActual.mrrExpansion += s.mrrExpansion;

  // 5) Ingresos de la semana.
  let mensual = 0;
  let anual = 0;
  for (const c of o.cohortes) {
    if (c.anual) anual += c.clientes * c.mrrCliente;
    else mensual += c.clientes * c.mrrCliente;
  }
  if (mensual > 0) vender(p, e, redondear(mensual * MESES_POR_SEMANA), 'Suscripciones mensuales', { comision: D.comisionCobro });
  if (anual > 0) devengarDiferido(p, e, redondear(anual * MESES_POR_SEMANA), 'Suscripciones anuales: parte del mes');
  const grandes = mrrGrandes(o);
  if (grandes > 0) vender(p, e, redondear(grandes * MESES_POR_SEMANA), 'Facturación a grandes cuentas', { plazoSemanas: 4, origen: 'grandes' });

  // 6) Costos: servidores, oficina, gastos.
  s.usoServidores = usoServidores(o);
  const serv = costoServidoresMensual(p, e, o).monto;
  if (serv > 0) gastar(p, e, 'servidores', redondear(serv * MESES_POR_SEMANA), 'Servidores en la nube', { iva: true });
  const gente = totalPersonas(e) + 1;
  const oficina = desdeUSD(p, e.pais, gente <= 3 ? 0 : 450 * gente, 'alquileres');
  if (oficina > 0) gastar(p, e, 'alquileres', redondear(oficina * MESES_POR_SEMANA), gente <= 12 ? 'Coworking' : 'Alquiler de oficina', { iva: true });
  gastar(p, e, 'gastosGenerales', redondear(desdeUSD(p, e.pais, 150 + 60 * gente, 'software') * MESES_POR_SEMANA), 'Licencias, herramientas y gastos varios', { iva: true });

  // 7) Disponibilidad del servicio.
  if (o.caida > 0) o.caida--;
  o.disponibilidad.push(o.caida > 0 ? 0.97 : listo ? 0.9995 - o.deudaTecnica * 0.00002 : 1);
  if (o.disponibilidad.length > 13) o.disponibilidad.shift();
  if (o.gigante > 0) o.gigante--;
  if (o.costoAnuncios > 1) o.costoAnuncios = Math.max(1, o.costoAnuncios - 0.004);
  compactarCohortes(o, p.semana);
  return sucesos;
}

// ---------------- Mes ----------------

function cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[] {
  const o = op(e);
  const sucesos: Suceso[] = [];
  // Costo de adquisición del mes (marketing + vendedores) para el CAC.
  const mov = e.libro.mes.movimientos;
  const vend = personas(area(e, 'ventas')) * sueldoArea(p, e, area(e, 'ventas'));
  o.mesActual.gastoAdquisicion = (mov.marketing ?? 0) + vend;
  o.meses.push(o.mesActual);
  if (o.meses.length > 24) o.meses.shift();
  o.mesActual = { nuevos: 0, bajas: 0, clientesInicio: clientesPyme(o) + o.cuentas.length, mrrInicio: mrrTotal(o), mrrPerdido: 0, mrrExpansion: 0, gastoAdquisicion: 0 };

  // Indexación por inflación de precios de lista y de clientes actuales.
  if (e.politicas.indexarPrecios) {
    const inf = Math.pow(1 + p.mundo.paises[e.pais].inflacionAnual, 1 / 12);
    const pr = o.precios;
    pr.basico = redondear(pr.basico * inf);
    pr.pro = redondear(pr.pro * inf);
    pr.porUsuario = redondear(pr.porUsuario * inf);
    pr.empresa = redondear(pr.empresa * inf);
    for (const c of o.cohortes) if (!c.anual) c.mrrCliente = redondear(c.mrrCliente * inf);
    for (const c of o.cuentas) c.mrr = redondear(c.mrr * inf);
  }

  // Competidores.
  const m = e.mercados[0];
  const ref = precioRefPyme(p, e);
  const arpa = arpaPyme(o).valor;
  const haceUnAnio = e.historial.length >= 12 ? e.historial[e.historial.length - 12].indicadores['participacion'] ?? 0 : 0;
  sucesos.push(
    ...mesCompetidores(p, m, {
      precioRelativo: ref > 0 ? arpa / ref : 1,
      calidad: calidadPercibida(o).pyme,
      participacion: m.participacion,
      participacionHaceUnAnio: haceUnAnio,
      ventasSemanaUSDReferencia: D.precioPyme[e.segmento] * 6,
    }, az, D.nombresCompetidores, D.calidadCompetidores, 0, e.pais === 'US' ? 4_000_000 : 800_000),
  );
  return sucesos;
}

// ---------------- Acciones ----------------

function accion(p: EstadoPartida, e: Empresa, a: Record<string, unknown>, _az: EstadoAzar): ResultadoAccion {
  const o = op(e);
  const num = (k: string) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? (a[k] as number) : NaN);
  switch (a.tipo) {
    case 'hojaDeRuta': {
      const orden = Array.isArray(a.orden) ? (a.orden as unknown[]).filter((x): x is string => typeof x === 'string') : [];
      const validos = orden.filter((id) => D.funciones.some((f) => f.id === id));
      const resto = o.hojaDeRuta.filter((id) => !validos.includes(id));
      o.hojaDeRuta = [...new Set([...validos, ...resto])];
      return { ok: true, mensaje: 'Hoja de ruta actualizada.' };
    }
    case 'velocidad': {
      const v = num('valor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.velocidad = limitar(v, 0, 1);
      return { ok: true, mensaje: 'Listo.' };
    }
    case 'asignacionDeuda': {
      const v = num('valor');
      if (!Number.isFinite(v)) return { ok: false, mensaje: 'Valor inválido.' };
      o.asignacionDeuda = limitar(v, 0, 0.6);
      return { ok: true, mensaje: 'Listo.' };
    }
    case 'vendeA': {
      o.vendeA = { pymes: a.pymes !== false, grandes: a.grandes === true };
      if (!o.vendeA.pymes && !o.vendeA.grandes) o.vendeA.pymes = true;
      return { ok: true, mensaje: 'Listo.' };
    }
    case 'precios': {
      const pr = o.precios;
      const pos = (k: string) => {
        const v = num(k);
        return Number.isFinite(v) && v > 0 ? redondear(v) : null;
      };
      if (a.modelo === 'niveles' || a.modelo === 'porUsuario') pr.modelo = a.modelo;
      pr.basico = pos('basico') ?? pr.basico;
      pr.pro = pos('pro') ?? pr.pro;
      pr.porUsuario = pos('porUsuario') ?? pr.porUsuario;
      pr.empresa = pos('empresa') ?? pr.empresa;
      if (Number.isFinite(num('descuentoAnual'))) pr.descuentoAnual = limitar(num('descuentoAnual'), 0, 0.4);
      if (Number.isFinite(num('descuentoNegociacion'))) pr.descuentoNegociacion = limitar(num('descuentoNegociacion'), 0, 0.5);
      if (a.prueba === 'ninguna' || a.prueba === 'prueba14' || a.prueba === 'prueba30' || a.prueba === 'gratis') pr.prueba = a.prueba;
      if (pr.basico > pr.pro) pr.basico = pr.pro;
      return { ok: true, mensaje: 'Precios actualizados para clientes nuevos.' };
    }
    case 'repreciar': {
      // Aplicar los precios de lista a los clientes actuales: más ingresos, más bajas ese mes.
      const nuevo = arpaPyme(o).valor;
      let afectados = 0;
      for (const c of o.cohortes) {
        if (c.anual || c.mrrCliente >= nuevo) continue;
        const suba = nuevo / c.mrrCliente - 1;
        const seVan = Math.round(c.clientes * Math.min(0.5, suba * 0.35));
        c.clientes -= seVan;
        c.mrrCliente = nuevo;
        afectados += c.clientes;
        o.mesActual.bajas += seVan;
      }
      return { ok: true, mensaje: `Se actualizó el precio a ${formatoNumero(afectados)} clientes. Algunos se fueron por la suba.` };
    }
    case 'infra': {
      if (a.modo === 'demanda') o.infra = { modo: 'demanda', reservada: 0 };
      else if (a.modo === 'reservada') {
        const r = num('reservada');
        if (!Number.isFinite(r) || r < 0) return { ok: false, mensaje: 'Capacidad inválida.' };
        o.infra = { modo: 'reservada', reservada: Math.round(r) };
      }
      return { ok: true, mensaje: 'Infraestructura actualizada.' };
    }
    case 'certificar': {
      if (o.certificacion.estado !== 'no') return { ok: false, mensaje: 'Ya tenés la certificación o está en curso.' };
      const costo = importadoUSD(p, e.pais, D.certificacion.costoUSD);
      if (e.libro.saldos.caja < costo) return { ok: false, mensaje: `Necesitás ${formatoMoneda(costo, monedaDe(e.pais))} en caja para la auditoría.` };
      gastar(p, e, 'gastosGenerales', costo, 'Auditoría y certificación de seguridad', { iva: true });
      o.certificacion = { estado: 'enCurso', semanasRestantes: D.certificacion.semanas, vence: 0 };
      return { ok: true, mensaje: `Certificación en curso: ${D.certificacion.semanas} semanas. Necesitás el registro de auditoría lanzado para aprobar.` };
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
  if (antes <= 0) return { valor: 0, pasos: ['Hace 3 meses no había ingresos recurrentes.'] };
  const v = Math.pow(ahora / antes, 1 / 3) - 1;
  return { valor: v, pasos: [`MRR hace 3 meses: ${formatoNumero(antes / 100, 0)}; ahora: ${formatoNumero(ahora / 100, 0)}`, `Crecimiento mensual compuesto = (${formatoNumero(ahora / 100, 0)} ÷ ${formatoNumero(antes / 100, 0)})^(1/3) − 1 = ${formatoPorcentaje(v)}`] };
}

function metricas(p: EstadoPartida, e: Empresa): Metrica[] {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const mrr = mrrTotal(o);
  const cp = clientesPyme(o);
  const cg = o.cuentas.length;
  const clientes = cp + cg;
  const ult = o.meses.slice(-3);
  const nuevos3 = ult.reduce((s, m) => s + m.nuevos, 0);
  const bajas3 = ult.reduce((s, m) => s + m.bajas, 0);
  const inicio3 = ult.length > 0 ? ult.reduce((s, m) => s + m.clientesInicio, 0) / ult.length : 0;
  const churnLogo = inicio3 > 0 ? bajas3 / ult.length / inicio3 : churnMensualPyme(p, e, o).valor;
  const mrrIni = ult.reduce((s, m) => s + m.mrrInicio, 0);
  const churnIngresos = mrrIni > 0 ? ult.reduce((s, m) => s + m.mrrPerdido, 0) / mrrIni : 0;
  const ult12 = o.meses.slice(-12);
  const nrr = ult12.length >= 3 && ult12[0].mrrInicio > 0
    ? Math.pow(ult12.reduce((s, m) => s * (m.mrrInicio > 0 ? 1 + (m.mrrExpansion - m.mrrPerdido) / m.mrrInicio : 1), 1), 12 / ult12.length)
    : 0;
  const gastoAdq = ult.reduce((s, m) => s + m.gastoAdquisicion, 0);
  const cac = nuevos3 > 0 ? gastoAdq / nuevos3 : 0;
  const arpaProm = clientes > 0 ? mrr / clientes : 0;
  const ultMov = sumarMovimientos(e.historial.slice(-3));
  const er = estadoResultados(ultMov);
  const margenBruto = er.ventas > 0 ? er.margenBruto / er.ventas : 0.75;
  const ltv = churnLogo > 0 ? (arpaProm * margenBruto) / churnLogo : 0;
  const payback = arpaProm > 0 && margenBruto > 0 ? cac / (arpaProm * margenBruto) : 0;
  const crec = crecimientoMRR(e);
  const crecAnual = Math.pow(1 + crec.valor, 12) - 1;
  const er12 = estadoResultados(sumarMovimientos(e.historial.slice(-12)));
  const margenEbitda = er12.ventas > 0 ? er12.ebitda / er12.ventas : 0;
  const regla40 = crecAnual + margenEbitda;
  const disp = o.disponibilidad.length > 0 ? o.disponibilidad.reduce((s, x) => s + x, 0) / o.disponibilidad.length : 1;
  const ch = churnMensualPyme(p, e, o);
  const cal = calidadPercibida(o);
  const v = valorProducto(o);
  const s = o.semana;

  return [
    metrica('mrr', 'Ingresos recurrentes mensuales (MRR)', mrr, 'dinero', [
      `Pymes: ${formatoNumero(cp)} clientes = ${formatoMoneda(mrrPyme(o), moneda)} por mes`,
      `Grandes cuentas: ${formatoNumero(cg)} = ${formatoMoneda(mrrGrandes(o), moneda)} por mes`,
      `Total: ${formatoMoneda(mrr, moneda)}. Los anuales cuentan por su valor mensual.`,
    ], { moneda, termino: 'mrr' }),
    metrica('arr', 'Ingresos recurrentes anuales (ARR)', mrr * 12, 'dinero', [`MRR ${formatoMoneda(mrr, moneda)} × 12 = ${formatoMoneda(mrr * 12, moneda)}`, `En dólares: US$ ${formatoNumero(aUSD(p, e.pais, mrr * 12), 0)}`], { moneda, termino: 'arr' }),
    metrica('crecimiento', 'Crecimiento mensual del MRR', crec.valor, 'porcentaje', crec.pasos, { tono: crec.valor > 0.05 ? 'bien' : crec.valor < 0 ? 'alerta' : 'neutro' }),
    metrica('clientes', 'Clientes', clientes, 'numero', [`${formatoNumero(cp)} pymes y ${formatoNumero(cg)} grandes cuentas`, `${formatoNumero(o.usuariosGratis)} usuarios gratis (no cuentan como clientes)`]),
    metrica('churn', 'Cancelaciones (churn) mensual', churnLogo, 'porcentaje', [
      ult.length > 0 ? `Últimos ${ult.length} meses: ${formatoNumero(bajas3)} bajas sobre ${formatoNumero(inicio3, 0)} clientes promedio` : 'Sin historia todavía: se muestra la estimación de este mes.',
      ...ch.pasos,
    ], { termino: 'churn', tono: churnLogo > 0.04 ? 'alerta' : churnLogo < 0.02 ? 'bien' : 'neutro', decimales: 2 }),
    metrica('churnIngresos', 'Churn de ingresos mensual', churnIngresos, 'porcentaje', [`MRR perdido por bajas ÷ MRR al inicio de cada mes (últimos 3 meses)`], { termino: 'churn', decimales: 2 }),
    metrica('nrr', 'Retención neta de ingresos (NRR)', nrr, 'porcentaje', [
      'De cada 100 de ingresos de hace un año, cuánto queda hoy contando bajas y ampliaciones de los mismos clientes.',
      ult12.length >= 3 ? `Calculado con los últimos ${ult12.length} meses y llevado a 12 meses.` : 'Hacen falta al menos 3 meses.',
      'Más de 100% = tus clientes actuales te pagan cada vez más aunque algunos se vayan.',
    ], { termino: 'nrr', tono: nrr >= 1 ? 'bien' : nrr > 0 && nrr < 0.85 ? 'alerta' : 'neutro', decimales: 0, ...(nrr <= 0 ? { textoValor: '—' } : {}) }),
    metrica('cac', 'Costo de conseguir un cliente (CAC)', cac, 'dinero', [
      `Marketing + sueldos de vendedores de los últimos 3 meses: ${formatoMoneda(gastoAdq, moneda)}`,
      `÷ clientes nuevos en esos meses: ${formatoNumero(nuevos3)}`,
      `= ${formatoMoneda(redondear(cac), moneda)} por cliente`,
    ], { moneda, termino: 'cac' }),
    metrica('ltv', 'Valor de un cliente en el tiempo (LTV)', ltv, 'dinero', [
      `Ingreso mensual promedio por cliente ${formatoMoneda(redondear(arpaProm), moneda)} × margen bruto ${formatoPorcentaje(margenBruto, 0)}`,
      `÷ churn mensual ${formatoPorcentaje(churnLogo, 2)} = ${formatoMoneda(redondear(ltv), moneda)}`,
      cac > 0 ? `LTV ÷ CAC = ${formatoNumero(ltv / cac, 1)} (lo sano es 3 o más)` : 'Sin CAC todavía.',
    ], { moneda, termino: 'ltv', tono: cac > 0 && ltv / cac >= 3 ? 'bien' : cac > 0 && ltv / cac < 1 ? 'alerta' : 'neutro', ...(margenBruto <= 0 || churnLogo <= 0 ? { textoValor: '—' } : {}) }),
    metrica('payback', 'Meses para recuperar el CAC', payback, 'meses', [`CAC ${formatoMoneda(redondear(cac), moneda)} ÷ (ingreso por cliente × margen bruto) = ${formatoNumero(payback, 1)} meses`], { termino: 'payback', tono: payback > 0 && payback < 12 ? 'bien' : payback > 24 ? 'alerta' : 'neutro', ...(margenBruto <= 0 || cac <= 0 ? { textoValor: '—' } : {}) }),
    metrica('regla40', 'Regla del 40', regla40, 'porcentaje', [`Crecimiento anualizado ${formatoPorcentaje(crecAnual, 0)} + margen EBITDA ${formatoPorcentaje(margenEbitda, 0)} = ${formatoPorcentaje(regla40, 0)}`, 'Los inversores consideran sana una empresa de software si da 40% o más.', ...(er12.ventas <= 0 || margenEbitda < -1 ? ['Todavía no tiene sentido: las ventas son muy chicas comparadas con los gastos.'] : [])], { termino: 'regla40', tono: regla40 >= 0.4 ? 'bien' : 'neutro', decimales: 0, ...(er12.ventas <= 0 || margenEbitda < -1 ? { textoValor: '—' } : {}) }),
    metrica('disponibilidad', 'Disponibilidad del servicio', disp, 'porcentaje', [`Promedio de las últimas ${o.disponibilidad.length} semanas.`, `Deuda técnica: ${formatoNumero(o.deudaTecnica, 0)}/100 (más deuda = más caídas).`], { tono: disp < 0.995 ? 'alerta' : 'bien', decimales: 2 }),
    metrica('deudaTecnica', 'Deuda técnica', o.deudaTecnica, 'numero', [
      'Atajos en el código que hay que arreglar algún día. Frena a los ingenieros y provoca caídas.',
      `Sube al construir rápido (velocidad ${formatoPorcentaje(o.velocidad, 0)}) y baja con el tiempo dedicado a pagarla (${formatoPorcentaje(o.asignacionDeuda, 0)}).`,
      `Hoy frena a ingeniería un ${formatoPorcentaje(o.deudaTecnica / 150, 0)}.`,
    ], { termino: 'deudaTecnica', tono: o.deudaTecnica > 50 ? 'alerta' : 'neutro' }),
    metrica('calidad', 'Calidad del producto (pymes / grandes)', cal.pyme, 'numero', [
      `Valor de las funciones lanzadas: ${formatoNumero(v.pyme)} para pymes y ${formatoNumero(v.grande)} para grandes`,
      `Menos la deuda técnica y las caídas: calidad percibida ${formatoNumero(cal.pyme, 0)} (pymes) y ${formatoNumero(cal.grande, 0)} (grandes)`,
    ], { textoValor: `${formatoNumero(cal.pyme, 0)} / ${formatoNumero(cal.grande, 0)}` }),
    metrica('embudo', 'Embudo semanal', s.nuevosPyme, 'numero', [
      `Contactos: ${formatoNumero(s.contactos, 0)}`,
      `Pruebas: ${formatoNumero(s.pruebas, 0)}`,
      `Clientes pyme nuevos: ${formatoNumero(s.nuevosPyme)}; grandes cuentas nuevas: ${formatoNumero(s.nuevosGrandes)}`,
    ], { textoValor: `${formatoNumero(s.contactos, 0)} → ${formatoNumero(s.pruebas, 0)} → ${formatoNumero(s.nuevosPyme + s.nuevosGrandes)}` }),
  ];
}

// ---------------- Valuación ----------------

function valuar(p: EstadoPartida, e: Empresa): ValorExplicado {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const arr = mrrTotal(o) * 12;
  const arrUSD = aUSD(p, e.pais, arr);
  const pasos: string[] = [];
  const activosNetos = Math.max(0, e.libro.saldos.caja - (-e.libro.saldos.deudaBancaria));
  if (arr <= 0) {
    // Sin ingresos: vale lo invertido en producto (con descuento) más la caja neta.
    const semanasIng = o.funciones.reduce((s, f) => s + f.progreso, 0);
    const costoSemana = sueldoArea(p, e, area(e, 'ingenieria')) * MESES_POR_SEMANA;
    const producto = redondear(semanasIng * costoSemana * 1.2);
    const idea = redondear(desdeUSD(p, e.pais, 150_000, 'software') * (0.5 + p.fundador.reputacion / 100));
    const valor = producto + idea + activosNetos;
    pasos.push('Todavía no hay ingresos recurrentes: se valúa lo construido, el equipo y la caja.');
    pasos.push(`Producto construido: ${formatoNumero(semanasIng, 0)} semanas-ingeniero × costo × 1,2 = ${formatoMoneda(producto, moneda)}`);
    pasos.push(`Idea y equipo fundador: ${formatoMoneda(idea, moneda)} (sube con tu reputación)`);
    pasos.push(`Caja neta de deuda: ${formatoMoneda(activosNetos, moneda)}`);
    pasos.push(`Total: ${formatoMoneda(valor, moneda)}`);
    return { valor, pasos };
  }
  const crec = crecimientoMRR(e).valor;
  const crecAnual = Math.pow(1 + crec, 12) - 1;
  let mult = 6;
  pasos.push('Múltiplo base del software en la nube: 6 veces los ingresos recurrentes anuales (ARR).');
  const porCrec = limitar((crecAnual - 0.3) * 6, -3, 9);
  mult += porCrec;
  pasos.push(`${porCrec >= 0 ? '+' : ''}${formatoNumero(porCrec, 1)} por el crecimiento (${formatoPorcentaje(crecAnual, 0)} anual)`);
  const ult12 = o.meses.slice(-12);
  const nrr = ult12.length >= 3 && ult12[0].mrrInicio > 0 ? Math.pow(ult12.reduce((s, m) => s * (m.mrrInicio > 0 ? 1 + (m.mrrExpansion - m.mrrPerdido) / m.mrrInicio : 1), 1), 12 / ult12.length) : 0.85;
  const porNrr = limitar((nrr - 0.9) * 10, -2, 3);
  mult += porNrr;
  pasos.push(`${porNrr >= 0 ? '+' : ''}${formatoNumero(porNrr, 1)} por la retención neta (${formatoPorcentaje(nrr, 0)})`);
  const humor = p.mundo.humorSoftware * p.mundo.paises[e.pais].humorInversor;
  mult *= humor;
  pasos.push(`× ${formatoNumero(humor, 2)} por el humor del mercado (euforia > 1, sequía < 1)`);
  const tamano = arrUSD < 1_000_000 ? 0.55 : arrUSD < 5_000_000 ? 0.75 : arrUSD < 20_000_000 ? 0.9 : 1;
  mult *= tamano;
  if (tamano < 1) pasos.push(`× ${formatoNumero(tamano, 2)} porque la empresa todavía es chica (ARR de US$ ${formatoNumero(arrUSD, 0)})`);
  if (e.pais === 'AR') {
    mult *= 0.6;
    pasos.push('× 0,6 por riesgo país (los inversores piden más retorno en Argentina)');
  }
  mult = limitar(mult, 1, 30);
  const valor = Math.max(redondear(arr * mult), activosNetos);
  pasos.push(`Múltiplo final: ${formatoNumero(mult, 1)} × ARR ${formatoMoneda(arr, moneda)} = ${formatoMoneda(redondear(arr * mult), moneda)}`);
  return { valor, pasos };
}

// ---------------- Escena ----------------

function escena(_p: EstadoPartida, e: Empresa): DescripcionEscena {
  const o = op(e);
  const moneda = monedaDe(e.pais);
  const ing = personas(area(e, 'ingenieria'));
  const ven = personas(area(e, 'ventas'));
  const sop = personas(area(e, 'soporte'));
  const adm = personas(area(e, 'administracion'));
  const total = ing + ven + sop + adm + e.equipo.ejecutivos.length + 1;
  const etapa = total <= 2 ? 0 : total <= 6 ? 1 : total <= 25 ? 2 : total <= 120 ? 3 : 4;
  const lugares = ['Un cuarto con una notebook', 'Un escritorio en un coworking', 'Oficina propia', 'Varios pisos de oficinas', 'Sede propia'];
  const crec = o.semana.nuevosPyme + o.semana.nuevosGrandes;
  return {
    familia: 'software',
    etapa,
    lugar: lugares[etapa],
    personas: [
      { rol: 'ingenieria', cantidad: ing + (e.politicas.fundadorEnOperacion ? 1 : 0), ocupacion: 0.9 },
      { rol: 'ventas', cantidad: ven, ocupacion: 0.8 },
      { rol: 'soporte', cantidad: sop, ocupacion: Math.min(1, necesidadSoporte(o) / Math.max(0.1, sop)) },
      { rol: 'administracion', cantidad: adm + e.equipo.ejecutivos.length, ocupacion: 0.7 },
    ],
    vehiculos: 0,
    vehiculosAfuera: 0,
    actividad: limitar(0.3 + crec / 20, 0.2, 1),
    luces: true,
    temporada: 'normal',
    alerta: o.caida > 0 ? 'caida' : null,
    tablero: [
      { etiqueta: 'ARR', valor: formatoMoneda(mrrTotal(o) * 12, moneda) },
      { etiqueta: 'Clientes', valor: formatoNumero(clientesPyme(o) + o.cuentas.length) },
    ],
    extras: { deuda: o.deudaTecnica, lanzado: lanzada(o, 'mvp') ? 1 : 0 },
  };
}

function indicadores(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  return {
    mrr: mrrTotal(o),
    clientes: clientesPyme(o) + o.cuentas.length,
    grandes: o.cuentas.length,
    participacion: e.mercados[0]?.participacion ?? 0,
    deudaTecnica: o.deudaTecnica,
    arrUSD: aUSD(p, e.pais, mrrTotal(o) * 12),
  };
}

function sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const sop = capacidadArea(p, e, 'soporte').valor;
  const nec = necesidadSoporte(o);
  // Sin nadie en soporte y con clientes que atender, el área está desbordada (10 = "falta gente").
  return { ingenieria: 0.95, ventas: 0.9, soporte: sop > 0 ? nec / sop : nec >= 0.05 ? 10 : 0, administracion: totalPersonas(e) / Math.max(10, personas(area(e, 'administracion')) * 30) };
}

function variables(p: EstadoPartida, e: Empresa): Record<string, number> {
  const o = op(e);
  const mrr = mrrTotal(o);
  const mayor = o.cuentas.reduce((m, c) => Math.max(m, c.mrr), 0);
  const ing = area(e, 'ingenieria');
  return {
    lanzado: lanzada(o, 'mvp') ? 1 : 0,
    clientes: clientesPyme(o) + o.cuentas.length,
    clientesMiles: (clientesPyme(o) + o.cuentas.length) / 1000,
    deudaTecnica: o.deudaTecnica,
    sinCertificacion: o.certificacion.estado === 'vigente' ? 0.35 : 1,
    concentracion: mrr > 0 ? mayor / mrr : 0,
    ingenieros: personas(ing),
    moralIngenieria: ing.moral,
    moralBajaIngenieria: Math.max(0, 60 - ing.moral),
    arrUSD: aUSD(p, e.pais, mrr * 12),
    cuentasGrandes: o.cuentas.length,
    gigante: o.gigante,
    sinCTO: e.equipo.ejecutivos.some((x) => x.cargo === 'cto') ? 0.6 : 1,
    usoServidores: usoServidores(o),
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
    case 'perderClientesPyme': {
      let perdidos = 0;
      for (const c of o.cohortes) {
        const q = Math.min(c.clientes, redondeoAleatorio(az, c.clientes * valor));
        c.clientes -= q;
        perdidos += q;
      }
      o.mesActual.bajas += perdidos;
      return `Se fueron ${formatoNumero(perdidos)} clientes.`;
    }
    case 'perderCuentaMayor': {
      if (o.cuentas.length === 0) return null;
      const mayor = o.cuentas.reduce((m, c) => (c.mrr > m.mrr ? c : m));
      if (sucede(az, valor)) {
        o.cuentas = o.cuentas.filter((c) => c.id !== mayor.id);
        o.mesActual.bajas++;
        o.mesActual.mrrPerdido += mayor.mrr;
        return `${mayor.nombre} se fue.`;
      }
      return `${mayor.nombre} se queda.`;
    }
    case 'descuentoCuentaMayor': {
      if (o.cuentas.length === 0) return null;
      const mayor = o.cuentas.reduce((m, c) => (c.mrr > m.mrr ? c : m));
      mayor.mrr = redondear(mayor.mrr * (1 - valor));
      mayor.salud = 80;
      return `${mayor.nombre} se queda, pagando menos.`;
    }
    case 'aMedida': {
      o.aMedidaPendiente += valor;
      if (o.cuentas.length > 0) {
        const mayor = o.cuentas.reduce((m, c) => (c.mrr > m.mrr ? c : m));
        mayor.aMedida = true;
      }
      return null;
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

export const FAMILIA_SOFTWARE: ModuloFamilia = {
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
};
