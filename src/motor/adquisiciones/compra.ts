// Compra amistosa (Fase 6, parte 2): revisar una empresa a fondo, ofertar, negociar con sus dueños y cerrar.
//
// Pagás con tu plata personal (y, si querés, con deuda que toma la empresa comprada). La empresa entra a tu holding
// con un gerente: su gerente general de siempre, si se queda. Los problemas escondidos aparecen al comprarla; la
// revisión a fondo (due diligence) antes de ofertar descubre la mayoría, y así podés pagar menos o no comprar.

import { DESCUENTO_PRIVADA, DEUDA_COMPRA, DUE_DILIGENCE, DUENIOS_PRIVADA, EARNOUT, FONDOS_SOCIOS, HONORARIOS_COMPRA, NEGOCIACION, PESO_ACCIONES, PESO_EARNOUT, PRIMA_BASE, SE_VA_GENTE, SOCIO_COMPRA } from '../../datos/mercadoEmpresas';
import { RUBROS, aUSD, deUSD, limitar, monedaDe, nuevoId } from '../contexto';
import { aMonedaFundador } from '../bolsa/cartera';
import { crearLibro } from '../contabilidad/libro';
import { crearEquipo } from '../empresa/equipo';
import { candidatosGerente } from '../empresa/holding';
import { crearMarketing } from '../empresa/marketing';
import { familiaDe } from '../familias';
import { agregarTenencia, crearFinanciamiento, ORDINARIAS } from '../financiamiento/capital';
import { iniciarExterna } from '../financiamiento/directorio';
import { aBolsa, empresaPublicaDe, sincronizarCotizada } from '../bolsa/salida';
import { crearAzar, elegir, entre, sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Empresa, EmpresaExterna, EmpresaPrivada, EstadoOperacion, EstadoPartida, GerenteHolding, NegociacionCompra, OfertaCompra, Suceso } from '../tipos';
import { mercadoEmpresas, privada, textoProblema, valorPrivada } from './mercado';

export interface Resultado {
  ok: boolean;
  mensaje: string;
  pasos?: string[];
  sucesos?: Suceso[];
}

/** Lo que ofrecés: precio por el 100% al cerrar, cuánto de eso pone un banco y cuánto más pagás si le va bien. */
export interface PropuestaCompra {
  precio: Centavos;
  deuda: Centavos;
  earnout: Centavos;
  /** Parte del precio que pagás con acciones tuyas de una empresa que cotiza (moneda de la empresa comprada). */
  acciones?: Centavos;
  /** De qué empresa tuya son esas acciones. */
  accionesDe?: string;
  /** Parte de la plata (sin la deuda) que pone un fondo socio, que se queda con esa parte (0 a 0,49). */
  socio?: number;
}

function anio(p: EstadoPartida): number {
  return Math.floor(p.semana / 52);
}

export function negociacion(p: EstadoPartida, id: string): NegociacionCompra | undefined {
  return mercadoEmpresas(p).negociaciones?.find((n) => n.empresaId === id && n.estado === 'abierta');
}

function negociacionNueva(p: EstadoPartida, id: string): NegociacionCompra {
  const m = mercadoEmpresas(p);
  m.negociaciones ??= [];
  let n = m.negociaciones.find((y) => y.empresaId === id && y.estado === 'abierta');
  if (!n) {
    n = { empresaId: id, ofertas: [], rechazos: 0, estado: 'abierta' };
    m.negociaciones.push(n);
  }
  return n;
}

// ---------------- Lo que piden y lo que cuesta ----------------

/** Lo que piden los dueños para vender (en la moneda de la empresa), con sus pasos. Cambia un poco cada año. */
export function pedidoDuenio(p: EstadoPartida, x: EmpresaPrivada): { pide: Centavos; pasos: string[] } {
  const moneda = monedaDe(x.pais);
  const d = DUENIOS_PRIVADA.find((y) => y.tipo === x.duenio.tipo)!;
  const v = valorPrivada(p, x);
  const az = crearAzar(`${p.semilla}::pide::${x.id}::${anio(p)}`);
  const humor = entre(az, 0.92, 1.12);
  // Si pierde plata, sus dueños se conforman con menos (necesitan salir).
  const apuro = x.margen < 0 ? 0.85 : 1;
  const pide = redondear(Math.max(v.valor, v.negocio * 0.3) * (1 + PRIMA_BASE + d.apego) * humor * apuro);
  return {
    pide,
    pasos: [
      `Vale unos ${formatoMoneda(v.valor, moneda)} con los números que muestra.`,
      `Prima para que quieran vender: ${formatoPorcentaje(PRIMA_BASE, 0)}${d.apego > 0 ? `, más ${formatoPorcentaje(d.apego, 0)} porque ${x.duenio.tipo === 'familia' ? 'es de una familia que le tiene cariño' : x.duenio.tipo === 'fundador' ? 'su fundador la armó de cero' : 'es de un magnate que no necesita vender'}` : ' (un fondo vende sin apego)'}.`,
      `Cómo andan este año: × ${humor.toFixed(2).replace('.', ',')}${apuro < 1 ? '; como pierde plata, aflojan un poco (× 0,85)' : ''}.`,
      `Piden unos ${formatoMoneda(pide, moneda)} (no te lo dicen: lo vas a ir viendo con tus ofertas).`,
    ],
  };
}

/** Lo que vale tu oferta para estos dueños: el earn-out vale menos que la plata de hoy (y menos para un fondo). */
export function valorOfertaParaDuenio(x: EmpresaPrivada, o: PropuestaCompra): Centavos {
  // Las acciones que cotizan valen algo menos que la plata: pueden bajar y hay que venderlas.
  return redondear(o.precio - (o.acciones ?? 0) * (1 - PESO_ACCIONES[x.duenio.tipo]) + o.earnout * PESO_EARNOUT[x.duenio.tipo]);
}

/** El fondo socio que se suma a una compra (siempre el mismo para cada empresa). */
export function fondoSocio(p: EstadoPartida, x: EmpresaPrivada): string {
  return elegir(crearAzar(`${p.semilla}::socio::${x.id}`), FONDOS_SOCIOS[x.pais]);
}

/** Si se puede comprar con un socio: solo compras grandes (lo que se pone sin deuda, en dólares). */
export function admiteSocio(p: EstadoPartida, x: EmpresaPrivada, o: PropuestaCompra): boolean {
  return aUSD(p, x.pais, o.precio - o.deuda) >= SOCIO_COMPRA.minimoUSD;
}

/** Tus empresas que cotizan con cuyas acciones podés pagar, y cuánto valen tus acciones (moneda de cada empresa). */
export function empresasParaPagar(p: EstadoPartida): { empresa: Empresa; valor: Centavos; porAccion: number; texto: string | null }[] {
  const r: { empresa: Empresa; valor: Centavos; porAccion: number; texto: string | null }[] = [];
  for (const e of p.empresas) {
    const c = e.financiamiento.cotizacion;
    const pub = empresaPublicaDe(p, e);
    const f = e.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
    if ((e.estado !== 'operando' && e.estado !== 'sinVos') || !c || !pub || pub.estado !== 'cotiza' || !f || f.acciones <= 0) continue;
    const porAccion = aBolsa(p, e, pub.pais, pub.precio * (c.factorAcciones ?? 1), true);
    r.push({ empresa: e, valor: redondear(porAccion * f.acciones), porAccion, texto: p.semana < c.lockUpHasta ? `Bloqueo (lock-up): no podés usar tus acciones hasta dentro de ${c.lockUpHasta - p.semana} semanas.` : null });
  }
  return r;
}

/** Cuánto puede prestar un banco a la empresa para la compra (moneda de la empresa). */
export function deudaMaximaCompra(_p: EstadoPartida, x: EmpresaPrivada): Centavos {
  const ebitda = Math.max(0, x.ventas * x.margen);
  return Math.max(0, redondear(ebitda * DEUDA_COMPRA.vecesEbitda - x.deuda));
}

/** Honorarios de abogados, contadores y bancos (en tu moneda). */
export function honorariosCompra(p: EstadoPartida, x: EmpresaPrivada, precio: Centavos): Centavos {
  const enTuMoneda = aMonedaFundador(p, x.pais, precio * HONORARIOS_COMPRA.fraccion);
  return Math.max(enTuMoneda, deUSD(p, p.fundador.pais, HONORARIOS_COMPRA.minimoUSD));
}

/** Lo que sale de tu bolsillo al cerrar (en tu moneda): la parte del precio que no pone el banco, más honorarios. */
/** Lo que pone el fondo socio (moneda de la empresa comprada). */
export function aporteSocio(o: PropuestaCompra): Centavos {
  return redondear((o.precio - o.deuda) * limitar(o.socio ?? 0, 0, SOCIO_COMPRA.maximo));
}

export function plataTuyaCompra(p: EstadoPartida, x: EmpresaPrivada, o: PropuestaCompra): { total: Centavos; pasos: string[] } {
  const mf = monedaDe(p.fundador.pais);
  const me = monedaDe(x.pais);
  const socio = aporteSocio(o);
  const acciones = o.acciones ?? 0;
  const propia = aMonedaFundador(p, x.pais, o.precio - o.deuda - socio - acciones);
  const hon = honorariosCompra(p, x, o.precio);
  const honSocio = socio > 0 ? deUSD(p, p.fundador.pais, SOCIO_COMPRA.honorariosUSD) : 0;
  const de = acciones > 0 ? p.empresas.find((y) => y.id === o.accionesDe) : undefined;
  return {
    total: propia + hon + honSocio,
    pasos: [
      `Precio: ${formatoMoneda(o.precio, me)}${o.deuda > 0 ? `, de los que un banco presta ${formatoMoneda(o.deuda, me)} a la empresa (la deuda queda en ella)` : ''}.`,
      ...(socio > 0 ? [`${fondoSocio(p, x)} pone ${formatoMoneda(socio, me)} y se queda con el ${formatoPorcentaje(o.socio ?? 0, 0)} de la empresa (cobra dividendos y su parte si se vende).`] : []),
      ...(acciones > 0 ? [`Pagás ${formatoMoneda(acciones, me)} con acciones tuyas${de ? ` de ${de.nombre}` : ''}: los vendedores pasan a ser accionistas de esa empresa.`] : []),
      `Ponés vos ${formatoMoneda(propia, mf)} en efectivo.`,
      `Abogados, contadores y bancos: ${formatoMoneda(hon, mf)} (${formatoPorcentaje(HONORARIOS_COMPRA.fraccion, 0)} del precio, con un mínimo).`,
      ...(honSocio > 0 ? [`Armar la sociedad con el fondo: ${formatoMoneda(honSocio, mf)}.`] : []),
      ...(o.earnout > 0 ? [`Si en dos años las ventas crecen lo pactado, la empresa paga ${formatoMoneda(o.earnout, me)} más a los vendedores (earn-out).`] : []),
    ],
  };
}

/** Costo de revisar la empresa a fondo (en tu moneda). */
export function costoRevision(p: EstadoPartida, x: EmpresaPrivada): Centavos {
  const v = valorPrivada(p, x).valor;
  return Math.max(aMonedaFundador(p, x.pais, v * DUE_DILIGENCE.costo), deUSD(p, p.fundador.pais, DUE_DILIGENCE.minimoUSD));
}

export function revision(p: EstadoPartida, id: string): { desde: number; hasta: number; costo: Centavos } | undefined {
  return mercadoEmpresas(p).revisiones.filter((r) => r.empresaId === id).at(-1);
}

export function pagar(p: EstadoPartida, monto: Centavos): void {
  p.fundador.caja -= monto;
  p.fundador.mes.otros -= monto;
}

// ---------------- Acciones ----------------

/** Contratar la revisión a fondo: tarda unas semanas y descubre la mayoría de los problemas escondidos. */
export function revisarEmpresa(p: EstadoPartida, id: string): Resultado {
  const x = privada(p, id);
  if (!x || x.estado !== 'activa') return { ok: false, mensaje: 'Esa empresa no está en venta.' };
  const r = revision(p, id);
  if (r && r.hasta > p.semana) return { ok: false, mensaje: 'Ya la están revisando.' };
  if (r && p.semana - r.hasta < 52) return { ok: false, mensaje: 'Ya la revisaste hace menos de un año.' };
  const costo = costoRevision(p, x);
  if (costo > p.fundador.caja) return { ok: false, mensaje: `La revisión cuesta ${formatoMoneda(costo, monedaDe(p.fundador.pais))} y no tenés esa plata.` };
  pagar(p, costo);
  mercadoEmpresas(p).revisiones.push({ empresaId: id, desde: p.semana, hasta: p.semana + DUE_DILIGENCE.semanas, costo });
  return { ok: true, mensaje: `Contrataste a contadores y abogados para revisar ${x.nombre} a fondo. Tardan unas ${DUE_DILIGENCE.semanas} semanas.` };
}

function validarPropuesta(p: EstadoPartida, x: EmpresaPrivada, o: PropuestaCompra): string | null {
  const ok = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
  if (!ok(o.precio) || !ok(o.deuda) || !ok(o.earnout)) return 'Montos inválidos.';
  if (o.precio <= 0) return 'Poné un precio.';
  if (o.deuda < 0 || o.earnout < 0) return 'Montos inválidos.';
  if (o.deuda > o.precio) return 'La deuda no puede ser más que el precio.';
  if (o.deuda > deudaMaximaCompra(p, x)) return `Un banco presta como mucho ${formatoMoneda(deudaMaximaCompra(p, x), monedaDe(x.pais))} sobre esta empresa (unas ${DEUDA_COMPRA.vecesEbitda} veces lo que gana, menos lo que ya debe).`;
  if (o.earnout > o.precio * EARNOUT.maximo) return `El earn-out puede ser como mucho ${formatoPorcentaje(EARNOUT.maximo, 0)} del precio.`;
  if (o.socio != null && (!(o.socio >= 0) || o.socio > SOCIO_COMPRA.maximo)) return `Un socio puede poner como mucho el ${formatoPorcentaje(SOCIO_COMPRA.maximo, 0)}: la mayoría tiene que ser tuya.`;
  if ((o.socio ?? 0) > 0 && !admiteSocio(p, x, o)) return `Los fondos se asocian solo en compras grandes (desde unos ${formatoMoneda(deUSD(p, x.pais, SOCIO_COMPRA.minimoUSD), monedaDe(x.pais))} sin contar la deuda).`;
  const acciones = o.acciones ?? 0;
  if (acciones < 0) return 'Montos inválidos.';
  if (acciones > 0) {
    const de = empresasParaPagar(p).find((y) => y.empresa.id === o.accionesDe);
    if (!de) return 'Para pagar con acciones necesitás tener acciones de una empresa tuya que cotice.';
    if (de.texto) return de.texto;
    if (acciones > o.precio - o.deuda - aporteSocio(o)) return 'Con acciones podés pagar como mucho lo que no ponen el banco ni el socio.';
    const enSuMoneda = redondear((acciones * p.mundo.paises[de.empresa.pais].tipoDeCambio) / p.mundo.paises[x.pais].tipoDeCambio);
    if (enSuMoneda > de.valor) return `Tus acciones de ${de.empresa.nombre} valen ${formatoMoneda(de.valor, monedaDe(de.empresa.pais))}: no alcanzan.`;
  }
  const tuya = plataTuyaCompra(p, x, o).total;
  if (tuya > p.fundador.caja) return `Tenés que poner ${formatoMoneda(tuya, monedaDe(p.fundador.pais))} y no tenés esa plata.`;
  return null;
}

/** Hacer una oferta. Los dueños aceptan, contraofertan o la rechazan. */
export function ofertarEmpresa(p: EstadoPartida, id: string, o0: PropuestaCompra): Resultado {
  const x = privada(p, id);
  if (!x || x.estado !== 'activa') return { ok: false, mensaje: 'Esa empresa no está en venta.' };
  const finito = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
  if (!finito(o0.precio) || !finito(o0.deuda ?? 0) || !finito(o0.earnout ?? 0)) return { ok: false, mensaje: 'Montos inválidos.' };
  if (!finito(o0.acciones ?? 0) || !finito(o0.socio ?? 0)) return { ok: false, mensaje: 'Montos inválidos.' };
  const o: PropuestaCompra = { precio: redondear(o0.precio), deuda: redondear(o0.deuda ?? 0), earnout: redondear(o0.earnout ?? 0), ...(o0.acciones ? { acciones: redondear(o0.acciones), accionesDe: o0.accionesDe } : {}), ...(o0.socio ? { socio: o0.socio } : {}) };
  const n0 = negociacion(p, id);
  if (n0?.bloqueadaHasta && n0.bloqueadaHasta > p.semana) return { ok: false, mensaje: `Los dueños de ${x.nombre} no quieren saber nada por ahora: probá de nuevo en ${Math.ceil((n0.bloqueadaHasta - p.semana) / 4.33)} meses.` };
  const error = validarPropuesta(p, x, o);
  if (error) return { ok: false, mensaje: error };
  const n = negociacionNueva(p, id);
  const moneda = monedaDe(x.pais);
  const { pide } = pedidoDuenio(p, x);
  const vale = valorOfertaParaDuenio(x, o);
  const oferta: OfertaCompra = { semana: p.semana, ...o, respuesta: 'rechaza' };
  n.ofertas.push(oferta);
  if (vale >= pide) {
    oferta.respuesta = 'acepta';
    const sucesos = cerrarCompra(p, x, o, n);
    return { ok: true, mensaje: sucesos[0].texto, pasos: sucesos[0].pasos, sucesos };
  }
  if (vale >= pide * NEGOCIACION.contraoferta) {
    oferta.respuesta = 'contraoferta';
    // Piden lo que les falta, en plata al cerrar (con la misma deuda y el mismo earn-out).
    oferta.contraoferta = redondear((o.precio + (pide - vale)) / 1000) * 1000;
    return { ok: true, mensaje: `${quien(x)} no acepta, pero contraoferta: ${formatoMoneda(oferta.contraoferta, moneda)} al cerrar${o.earnout > 0 ? `, con el mismo earn-out` : ''}. Tenés ${NEGOCIACION.semanasContraoferta} semanas para aceptar.` };
  }
  n.rechazos += vale < pide * NEGOCIACION.ofensiva ? 2 : 1;
  if (n.rechazos >= NEGOCIACION.rechazos) {
    n.bloqueadaHasta = p.semana + NEGOCIACION.semanasBloqueo;
    n.rechazos = 0;
    return { ok: true, mensaje: `${quien(x)} rechaza la oferta y se cansó: no va a atender otra por un año.` };
  }
  return { ok: true, mensaje: vale < pide * NEGOCIACION.ofensiva ? `${quien(x)} rechaza la oferta: le parece una falta de respeto (está muy lejos de lo que pretende).` : `${quien(x)} rechaza la oferta: está lejos de lo que pretende.` };
}

/** Aceptar la última contraoferta (si sigue en pie y te alcanza la plata). */
export function aceptarContraoferta(p: EstadoPartida, id: string): Resultado {
  const x = privada(p, id);
  const n = negociacion(p, id);
  const u = n?.ofertas.at(-1);
  if (!x || x.estado !== 'activa' || !n || !u || u.respuesta !== 'contraoferta' || !u.contraoferta) return { ok: false, mensaje: 'No hay una contraoferta para aceptar.' };
  if (p.semana - u.semana > NEGOCIACION.semanasContraoferta) return { ok: false, mensaje: 'La contraoferta venció: hacé una oferta nueva.' };
  const o: PropuestaCompra = { precio: u.contraoferta, deuda: Math.min(u.deuda, deudaMaximaCompra(p, x)), earnout: u.earnout, ...(u.acciones ? { acciones: u.acciones, accionesDe: u.accionesDe } : {}), ...(u.socio ? { socio: u.socio } : {}) };
  const error = validarPropuesta(p, x, o);
  if (error) return { ok: false, mensaje: error };
  n.ofertas.push({ semana: p.semana, ...o, respuesta: 'acepta' });
  const sucesos = cerrarCompra(p, x, o, n);
  return { ok: true, mensaje: sucesos[0].texto, pasos: sucesos[0].pasos, sucesos };
}

function quien(x: EmpresaPrivada): string {
  return x.duenio.tipo === 'familia' ? `La ${x.duenio.nombre.toLowerCase().startsWith('familia') ? x.duenio.nombre.replace('Familia', 'familia') : x.duenio.nombre}` : x.duenio.nombre || 'Su dueño';
}

// ---------------- Cerrar ----------------

function opcionesPorDefecto(x: EmpresaPrivada): { ciudadId: string; nicho?: string; ubicacion?: string; formato?: string } {
  const r = x.rubro;
  const ar = x.pais === 'AR';
  return {
    ciudadId: ar ? (r === 'climatizacion' ? 'rosario' : 'buenos-aires') : r === 'climatizacion' ? 'phoenix' : 'atlanta',
    nicho: r === 'restaurante' ? 'parrilla' : undefined,
    ubicacion: r === 'hotel' ? (ar ? 'buenos-aires' : 'orlando') : r === 'restaurante' || r === 'supermercado' ? 'barrio' : r === 'comidaRapida' ? 'avenida' : r === 'ropa' ? 'calle' : undefined,
    formato: r === 'comidaRapida' ? 'mostrador' : r === 'supermercado' ? 'almacen' : r === 'marcaOnline' ? 'estrella' : r === 'electrodomesticos' || r === 'indumentaria' ? 'taller' : r === 'medicamentos' || r === 'dispositivos' ? 'incubadora' : undefined,
  };
}

const COLORES = ['#e4572e', '#f2a541', '#2a9d8f', '#3a86ff', '#8338ec', '#ef476f', '#06a77d', '#ffbe0b'];
const FONDOS = ['#1d3557', '#2b2d42', '#264653', '#3d405b', '#432818', '#14213d'];

/** La empresa comprada, como una empresa más de tu holding (la maneja un gerente; vos fijás el rumbo). */
function empresaDeHolding(p: EstadoPartida, x: EmpresaPrivada, az: EstadoAzar): Empresa {
  const rubro = RUBROS[x.rubro];
  const op = opcionesPorDefecto(x);
  const e: Empresa = {
    id: nuevoId(p, 'e'),
    nombre: p.empresas.some((y) => y.nombre.toLowerCase() === x.nombre.toLowerCase()) ? `${x.nombre} (${p.empresas.length + 1})` : x.nombre,
    logo: { forma: elegir(az, ['circulo', 'cuadrado', 'hexagono', 'rombo'] as const), color: elegir(az, COLORES), colorFondo: elegir(az, FONDOS), inicial: x.nombre.charAt(0).toUpperCase() },
    familia: rubro.familia,
    rubro: x.rubro,
    nicho: op.nicho ?? rubro.nicho,
    modelo: rubro.modelos[0].id,
    cliente: rubro.clientes[0].id,
    segmento: 'intermedio',
    pais: x.pais,
    ciudad: op.ciudadId,
    sociedad: x.pais === 'AR' ? 'sa' : 'ccorp',
    semanaFundacion: p.semana - Math.max(0, Math.floor(p.anioInicio + p.semana / 52) - x.anioFundacion) * 52,
    estado: 'sinVos',
    libro: crearLibro(),
    historial: [],
    equipo: crearEquipo({ rubro: x.rubro }),
    marketing: crearMarketing({ rubro: x.rubro }),
    financiamiento: crearFinanciamiento(p, p.fundador.nombre),
    mercados: [],
    politicas: { sueldoFundador: 0, indexarPrecios: true, fundadorEnOperacion: false },
    mora: { vencido: 0, semanas: 0 },
    tesoreria: { aPagar: [], aCobrar: [] },
    bienes: [],
    quebrantos: 0,
    primeraVenta: p.semana,
    operacion: undefined as unknown as EstadoOperacion,
    semanaFin: p.semana,
    motivoFin: 'La compraste: la maneja un gerente de tu holding',
  };
  e.operacion = familiaDe(e).crearOperacion(p, e, az, op);
  return e;
}

/** El gerente: su gerente general de siempre (si se queda) o uno nuevo de la lista. */
function gerenteDeCompra(p: EstadoPartida, e: Empresa, x: EmpresaPrivada, az: EstadoAzar, seQueda: boolean): GerenteHolding {
  const candidatos = candidatosGerente(p, e);
  const base = candidatos[1];
  if (!seQueda) return base;
  const gg = x.gente[0];
  return { ...base, nombre: gg.nombre, habilidad: Math.round(limitar(45 + 40 * entre(az, 0, 1) * (x.margen > x.margenBase ? 1.1 : 0.9), 25, 92)), trayectoria: `Hace años que maneja ${x.nombre}: conoce a los clientes y a la gente.`, lealtad: Math.round(entre(az, 30, 70)) };
}

function cerrarCompra(p: EstadoPartida, x: EmpresaPrivada, o: PropuestaCompra, n: NegociacionCompra): Suceso[] {
  const moneda = monedaDe(x.pais);
  const mf = monedaDe(p.fundador.pais);
  const tuya = plataTuyaCompra(p, x, o);
  pagar(p, tuya.total);
  if ((o.acciones ?? 0) > 0) pagarConAcciones(p, x, o);
  const socio = aporteSocio(o);
  const r = incorporarAlHolding(p, x, o, o.precio - o.deuda - socio, [...tuya.pasos], false, socio > 0 ? { nombre: fondoSocio(p, x), parte: o.socio ?? 0, aportado: socio } : undefined);
  n.estado = 'comprada';
  if (o.earnout > 0) {
    mercadoEmpresas(p).earnouts ??= [];
    mercadoEmpresas(p).earnouts!.push({ empresaId: r.empresa.id, nombre: r.empresa.nombre, monto: o.earnout, ventasObjetivo: redondear(x.ventas * Math.pow(1 + EARNOUT.crecimientoObjetivo, 2) * Math.pow(1 + p.mundo.paises[x.pais].inflacionAnual, 2)), vence: p.semana + EARNOUT.semanas, beneficiario: quien(x), estado: 'pendiente' });
  }
  return [
    {
      tipo: 'empresa',
      titulo: `Compraste ${r.empresa.nombre}`,
      texto: `Pagaste ${formatoMoneda(o.precio, moneda)} (pusiste ${formatoMoneda(tuya.total, mf)} de tu plata). Entra a tu holding: la seguís y le fijás el rumbo desde la pantalla Holding.${r.sorpresas > 0 ? ` Aparecieron ${r.sorpresas === 1 ? 'un problema escondido' : `${r.sorpresas} problemas escondidos`}.` : ''}`,
      frena: true,
      pasos: r.pasos,
    },
  ];
}

/**
 * La empresa pasa a tu holding: aparecen sus problemas escondidos, se puede ir gente clave y queda a cargo un
 * gerente. `o.deuda` es la deuda nueva que toma por la compra; `aportado`, lo que pusiste vos (su moneda).
 */
/** Les pasa a los vendedores acciones tuyas de una empresa que cotiza, al precio de hoy. */
function pagarConAcciones(p: EstadoPartida, x: EmpresaPrivada, o: PropuestaCompra): void {
  const de = empresasParaPagar(p).find((y) => y.empresa.id === o.accionesDe);
  const f = de?.empresa.financiamiento.accionistas.find((a) => a.tipo === 'fundador');
  if (!de || !f || de.porAccion <= 0) return;
  const valor = redondear(((o.acciones ?? 0) * p.mundo.paises[de.empresa.pais].tipoDeCambio) / p.mundo.paises[x.pais].tipoDeCambio);
  const n = Math.min(f.acciones, Math.ceil(valor / de.porAccion));
  const costo = f.acciones > 0 ? redondear((f.aportado * n) / f.acciones) : 0;
  f.acciones -= n;
  f.aportado -= costo;
  agregarTenencia(p, de.empresa, { nombre: quien(x), tipo: 'inversor', acciones: n, aportado: valor, clase: ORDINARIAS });
  sincronizarCotizada(p, de.empresa);
}

export function incorporarAlHolding(p: EstadoPartida, x: EmpresaPrivada, o: { precio: Centavos; deuda: Centavos }, aportado: Centavos, pasos: string[], cotizaba = false, socio?: { nombre: string; parte: number; aportado: Centavos }): { empresa: Empresa; sorpresas: number; pasos: string[] } {
  const az = p.azar.adquisiciones;
  const moneda = monedaDe(x.pais);
  // Los problemas escondidos aparecen ahora (los que ya conocías también pegan: los tenías que descontar del precio).
  let ventas = x.ventas;
  let margen = x.margen;
  let margenBase = x.margenBase;
  let deuda = x.deuda + o.deuda;
  let caja = x.caja;
  const sorpresas: string[] = [];
  for (const pr of x.problemas) {
    const texto = textoProblema(pr, x);
    if (pr.tipo === 'deuda') deuda += redondear(x.ventas * pr.gravedad);
    else if (pr.tipo === 'juicio') caja -= redondear(x.ventas * pr.gravedad);
    else if (pr.tipo === 'cliente') ventas = redondear(ventas * (1 - pr.gravedad));
    else {
      margen -= pr.gravedad;
      margenBase -= pr.gravedad;
    }
    (pr.conocido ? pasos : sorpresas).push(pr.conocido ? `Ya lo sabías: ${texto}` : texto);
  }
  if (caja < 0) {
    deuda -= caja;
    caja = 0;
  }
  // Algunos de la gente clave se van con el cambio de dueño.
  const seVan: string[] = [];
  let seQuedaGG = true;
  x.gente.forEach((g, i) => {
    if (!sucede(az, SE_VA_GENTE.base + (x.duenio.tipo === 'familia' ? SE_VA_GENTE.familia : 0))) return;
    seVan.push(`${g.nombre} (${g.cargo.toLowerCase()})`);
    ventas = redondear(ventas * (1 - g.peso * 0.5));
    if (i === 0) seQuedaGG = false;
  });
  const e = empresaDeHolding(p, x, crearAzar(`${p.semilla}::compra::${x.id}`));
  const ext: EmpresaExterna = {
    desde: p.semana,
    ventasAnuales: ventas,
    crecimiento: x.crecimiento - (seVan.length > 0 ? 0.02 * seVan.length : 0),
    margen,
    margenBase: limitar(margenBase, -0.05, 0.4),
    crecimientoBase: x.crecimientoBase,
    caja,
    deuda,
    valor: 0,
    recurrente: false,
    compra: { semana: p.semana, precio: o.precio, deudaCompra: o.deuda },
    historial: [],
  };
  e.externa = ext;
  // El primer valor: lo que vale con los números de verdad (ya con los problemas y la deuda nueva).
  // (si cotizaba, sin el descuento de las privadas: es una empresa grande y conocida)
  const real = valorPrivada(p, { ...x, ventas, margen, deuda, caja });
  iniciarExterna(p, e, ext, cotizaba ? Math.max(0, redondear(real.negocio / DESCUENTO_PRIVADA + caja - deuda)) : real.valor);
  const gerente = gerenteDeCompra(p, e, x, az, seQuedaGG);
  e.gerencia = { gerente: { ...gerente, desde: p.semana }, objetivo: 'equilibrio', presupuesto: 'normal', riesgo: 'medio', reparto: 0.5, dividendosCobrados: 0, inicio: { semana: p.semana, ventasAnuales: ventas, valor: ext.valor } };
  e.financiamiento.accionistas[0].aportado = aportado;
  if (socio && socio.parte > 0) {
    const tuyo = e.financiamiento.accionistas[0];
    const suyas = Math.round(tuyo.acciones * socio.parte);
    tuyo.acciones -= suyas;
    agregarTenencia(p, e, { nombre: socio.nombre, tipo: 'inversor', acciones: suyas, aportado: socio.aportado, clase: ORDINARIAS });
  }
  p.empresas.push(e);
  x.estado = 'comprada';
  x.empresaId = e.id;
  x.semanaFin = p.semana;
  pasos.push(
    ...(sorpresas.length > 0 ? ['Sorpresas al tomarla:', ...sorpresas] : x.problemas.length === 0 ? ['No apareció ningún problema escondido.'] : []),
    seVan.length > 0 ? `Se fueron con el cambio de dueño: ${seVan.join(', ')}. Se llevan algunos clientes.` : 'La gente clave se queda.',
    seQuedaGG ? `${gerente.nombre}, su gerente general, sigue a cargo (habilidad ${gerente.habilidad} de 100).` : `Su gerente general se fue: queda a cargo ${gerente.nombre} (habilidad ${gerente.habilidad} de 100), que contrató el holding.`,
    `Con los números reales vale unos ${formatoMoneda(ext.valor, moneda)}; pagaste ${formatoMoneda(o.precio, moneda)}.`,
  );
  return { empresa: e, sorpresas: sorpresas.length, pasos };
}

// ---------------- El mes ----------------

/** Una vez por mes: terminan las revisiones y vencen los earn-outs. */
export function mesCompras(p: EstadoPartida, az: EstadoAzar): Suceso[] {
  const m = p.mercadoEmpresas;
  if (!m) return [];
  const s: Suceso[] = [];
  for (const r of m.revisiones) {
    if (r.hasta > p.semana || r.hasta <= p.semana - 5) continue;
    const x = privada(p, r.empresaId);
    if (!x || x.estado !== 'activa') continue;
    const nuevos = x.problemas.filter((y) => !y.conocido && sucede(az, DUE_DILIGENCE.encuentra));
    for (const y of nuevos) y.conocido = true;
    const todos = x.problemas.filter((y) => y.conocido);
    s.push({
      tipo: 'empresa',
      titulo: `Terminó la revisión de ${x.nombre}`,
      texto: todos.length === 0 ? 'No encontraron problemas escondidos (lo que no quiere decir que no haya ninguno: casi nunca se encuentra todo).' : `Encontraron ${todos.length === 1 ? 'un problema' : `${todos.length} problemas`}: ${todos.map((y) => textoProblema(y, x)).join(' ')}`,
      frena: true,
      pasos: ['Están en la ficha de la empresa, en "Lo que no se ve". Tenelos en cuenta en el precio que ofrecés.'],
    });
  }
  for (const eo of m.earnouts ?? []) {
    if (eo.estado !== 'pendiente' || eo.vence > p.semana) continue;
    const e = p.empresas.find((y) => y.id === eo.empresaId);
    const x = e?.externa;
    const moneda = e ? monedaDe(e.pais) : 'USD';
    if (!e || !x || e.estado !== 'sinVos') {
      eo.estado = 'no alcanzo';
      continue;
    }
    if (x.ventasAnuales >= eo.ventasObjetivo) {
      eo.estado = 'pagado';
      x.caja -= eo.monto;
      if (x.caja < 0) {
        x.deuda = (x.deuda ?? 0) - x.caja;
        x.caja = 0;
      }
      s.push({ tipo: 'empresa', titulo: `${e.nombre} pagó el earn-out`, texto: `Las ventas llegaron a ${formatoMoneda(x.ventasAnuales, moneda)} (el objetivo era ${formatoMoneda(eo.ventasObjetivo, moneda)}): la empresa le pagó ${formatoMoneda(eo.monto, moneda)} a ${eo.beneficiario.toLowerCase().startsWith('la ') ? eo.beneficiario.toLowerCase() : eo.beneficiario}.`, frena: false });
    } else {
      eo.estado = 'no alcanzo';
      s.push({ tipo: 'empresa', titulo: `${e.nombre} no llegó al objetivo del earn-out`, texto: `Vende ${formatoMoneda(x.ventasAnuales, moneda)} por año y el objetivo era ${formatoMoneda(eo.ventasObjetivo, moneda)}: no se paga el extra de ${formatoMoneda(eo.monto, moneda)}.`, frena: false });
    }
  }
  return s;
}
