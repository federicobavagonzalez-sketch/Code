// Compra hostil (Fase 6, parte 3): una oferta pública por todas las acciones de una empresa que cotiza.
//
// Ofrecés un precio por acción (el de hoy más una prima). Si suficientes accionistas venden, la empresa deja de
// cotizar y pasa a tu holding. Defensas: si su fundador tiene acciones con más votos, no se puede comprar sin él; si
// tiene "píldora venenosa", hay que pagar bastante más; y el directorio puede salir a buscar un comprador amigo que
// pague más que vos (perdés la compra, pero tus acciones se venden a ese precio). Si fracasa, pagaste a los bancos y
// abogados para nada, y hay que esperar un año para volver a intentarlo.

import { DEUDA_COMPRA, HONORARIOS_COMPRA, OPA } from '../../datos/mercadoEmpresas';
import { aMonedaFundador, posicion, venderAcciones } from '../bolsa/cartera';
import { valorFondo } from '../bolsa/mercado';
import { deUSD, monedaDe } from '../contexto';
import { crearAzar, sucede } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { EmpresaPrivada, EmpresaPublica, EstadoPartida, Suceso } from '../tipos';
import { incorporarAlHolding, pagar, type Resultado } from './compra';
import { mercadoEmpresas } from './mercado';
import { NOMBRES } from '../../datos/nombres';
import { elegir } from '../nucleo/azar';

export type DefensaOPA = 'dobleVoto' | 'pildora' | 'ninguna';

export function defensaDe(p: EstadoPartida, e: EmpresaPublica): DefensaOPA {
  if (e.descuento) return 'dobleVoto';
  return sucede(crearAzar(`${p.semilla}::defensa::${e.id}`), OPA.conPildora) ? 'pildora' : 'ninguna';
}

/** La prima que suelen exigir sus accionistas para vender (con sus pasos). No se ve: se estima. */
export function primaNecesaria(p: EstadoPartida, e: EmpresaPublica): { prima: number; pasos: string[] } {
  const fondo = valorFondo(p.mundo, e, false).porAccion;
  const barata = Math.max(0, fondo / e.precio - 1);
  const def = defensaDe(p, e);
  const prima = OPA.primaBase + barata + (def === 'pildora' ? OPA.pildora : 0);
  return {
    prima,
    pasos: [
      `Los accionistas suelen vender con ${formatoPorcentaje(OPA.primaBase, 0)} más que el precio de hoy.`,
      barata > 0 ? `La acción está barata (vale ${formatoPorcentaje(barata, 0)} más que su precio): piden eso también.` : 'La acción no está barata.',
      def === 'pildora' ? `Tiene píldora venenosa: si alguien compra mucho, los demás pueden comprar acciones baratas. Hay que pagar ${formatoPorcentaje(OPA.pildora, 0)} más.` : 'No tiene defensas especiales.',
    ],
  };
}

function ebitdaPublica(e: EmpresaPublica): Centavos {
  // La ganancia de la bolsa es después de impuestos e intereses: el EBITDA es más (unos 3 sobre 2).
  return Math.max(0, (e.ventas * e.margen) / 0.65);
}

export function deudaMaximaOPA(e: EmpresaPublica): Centavos {
  return Math.max(0, redondear(ebitdaPublica(e) * DEUDA_COMPRA.vecesEbitda - e.deuda));
}

export interface CostoOPA {
  porAccion: number;
  /** Acciones que tenés vos (no se pagan). */
  tuyas: number;
  /** Lo que se paga a los demás (moneda de la empresa). */
  aPagar: Centavos;
  /** Lo que ponés de tu bolsillo, en tu moneda (lo que no presta el banco, más honorarios). */
  tuPlata: Centavos;
  honorarios: Centavos;
  pasos: string[];
}

export function costoOPA(p: EstadoPartida, e: EmpresaPublica, prima: number, deuda: Centavos): CostoOPA {
  const me = monedaDe(e.pais);
  const mf = monedaDe(p.fundador.pais);
  const porAccion = e.precio * (1 + prima);
  const tuyas = posicion(p, e.id)?.acciones ?? 0;
  const aPagar = redondear(porAccion * (e.acciones - tuyas));
  const honorarios = Math.max(aMonedaFundador(p, e.pais, aPagar * HONORARIOS_COMPRA.fraccion), deUSD(p, p.fundador.pais, HONORARIOS_COMPRA.minimoUSD * 4));
  const tuPlata = aMonedaFundador(p, e.pais, Math.max(0, aPagar - deuda)) + honorarios;
  return {
    porAccion,
    tuyas,
    aPagar,
    tuPlata,
    honorarios,
    pasos: [
      `Precio de hoy ${formatoMoneda(redondear(e.precio), me, true)} más ${formatoPorcentaje(prima, 0)}: ${formatoMoneda(redondear(porAccion), me, true)} por acción.`,
      `Por las ${formatoNumero(e.acciones - tuyas, 0)} acciones que no son tuyas: ${formatoMoneda(aPagar, me)}${tuyas > 0 ? ` (las ${formatoNumero(tuyas, 0)} tuyas no se pagan)` : ''}.`,
      ...(deuda > 0 ? [`Un banco presta ${formatoMoneda(deuda, me)}: queda como deuda de la empresa.`] : []),
      `Bancos y abogados: ${formatoMoneda(honorarios, mf)} (se pagan aunque la oferta fracase).`,
      `De tu bolsillo: ${formatoMoneda(tuPlata, mf)}.`,
    ],
  };
}

export function ultimaOPA(p: EstadoPartida, id: string): { semana: number; resultado: string } | undefined {
  return mercadoEmpresas(p).opas?.filter((x) => x.empresaId === id).at(-1);
}

/** Lanzar la oferta pública. Se resuelve en el acto (en la vida real, unas semanas). */
export function lanzarOPA(p: EstadoPartida, id: string, prima: number, deuda0: number): Resultado {
  const e = p.bolsa.empresas.find((x) => x.id === id);
  if (!e || e.estado !== 'cotiza') return { ok: false, mensaje: 'Esa empresa no cotiza.' };
  if (e.empresaId) return { ok: false, mensaje: 'Es tu empresa.' };
  if (!(typeof prima === 'number' && Number.isFinite(prima)) || prima < 0 || prima > 1.5) return { ok: false, mensaje: 'La prima tiene que estar entre 0% y 150%.' };
  if (!(typeof deuda0 === 'number' && Number.isFinite(deuda0)) || deuda0 < 0) return { ok: false, mensaje: 'Monto inválido.' };
  const deuda = redondear(deuda0);
  const previa = ultimaOPA(p, id);
  if (previa && p.semana - previa.semana < OPA.semanasEspera) return { ok: false, mensaje: 'Ya hiciste una oferta por esta empresa hace menos de un año.' };
  const defensa = defensaDe(p, e);
  if (defensa === 'dobleVoto') return { ok: false, mensaje: `Su fundador tiene acciones con más votos: controla la empresa y no la vende. No se puede comprar sin él.` };
  if (deuda > deudaMaximaOPA(e)) return { ok: false, mensaje: `Un banco presta como mucho ${formatoMoneda(deudaMaximaOPA(e), monedaDe(e.pais))} sobre esta empresa.` };
  const c = costoOPA(p, e, prima, deuda);
  if (deuda > c.aPagar) return { ok: false, mensaje: 'La deuda no puede ser más que lo que se paga.' };
  const mf = monedaDe(p.fundador.pais);
  const me = monedaDe(e.pais);
  if (c.tuPlata > p.fundador.caja) return { ok: false, mensaje: `Tenés que poner ${formatoMoneda(c.tuPlata, mf)} y no tenés esa plata.`, pasos: c.pasos };
  const az = p.azar.adquisiciones;
  const nec = primaNecesaria(p, e);
  const m = mercadoEmpresas(p);
  m.opas ??= [];
  // Los honorarios se pagan siempre.
  pagar(p, c.honorarios);
  // Cuántos venden: cuanto más arriba de lo que piden, más seguro.
  const chance = 1 / (1 + Math.exp(-(prima - nec.prima) / 0.04));
  const exito = sucede(az, chance);
  const amistosa = prima >= nec.prima + OPA.amistosaExtra;
  if (!exito) {
    m.opas.push({ empresaId: id, semana: p.semana, resultado: 'fracaso' });
    const s: Suceso = { tipo: 'empresa', titulo: `Fracasó tu oferta por ${e.nombre}`, texto: `No vendieron suficientes accionistas a ${formatoMoneda(redondear(c.porAccion), me, true)} por acción. Perdiste ${formatoMoneda(c.honorarios, mf)} en bancos y abogados. Podés volver a intentarlo en un año.`, frena: true, pasos: [...nec.pasos, `Ofreciste ${formatoPorcentaje(prima, 0)} más: no alcanzó.`] };
    return { ok: true, mensaje: s.texto, pasos: s.pasos, sucesos: [s] };
  }
  if (!amistosa && sucede(az, OPA.caballero)) {
    // El directorio consigue un comprador amigo que paga más: se queda con la empresa; tus acciones se venden a ese precio.
    const precioAmigo = e.precio * (1 + prima + OPA.caballeroExtra);
    m.opas.push({ empresaId: id, semana: p.semana, resultado: 'caballero' });
    const pos = posicion(p, id);
    e.precio = precioAmigo;
    const venta = pos ? venderAcciones(p, id, pos.acciones) : null;
    e.estado = 'retirada';
    e.semanaFin = p.semana;
    const s: Suceso = {
      tipo: 'empresa',
      titulo: `Otro comprador se quedó con ${e.nombre}`,
      texto: `El directorio no quería tu oferta y consiguió un comprador amigo que pagó ${formatoPorcentaje(prima + OPA.caballeroExtra, 0)} más que el precio de antes. ${venta?.ok ? 'Tus acciones se vendieron a ese precio.' : ''} Perdiste ${formatoMoneda(c.honorarios, mf)} en bancos y abogados.`,
      frena: true,
      pasos: ['Es la defensa del "caballero blanco": el directorio elige a quién vender.', ...(venta?.pasos ?? [])],
    };
    return { ok: true, mensaje: s.texto, pasos: s.pasos, sucesos: [s] };
  }
  // Ganaste: pagás a los demás, la empresa deja de cotizar y entra a tu holding.
  pagar(p, c.tuPlata - c.honorarios);
  const pos = posicion(p, id);
  const costoTuyas = pos ? redondear((pos.costo * p.mundo.paises[e.pais].tipoDeCambio) / p.mundo.paises[p.fundador.pais].tipoDeCambio) : 0;
  p.fundador.cartera = p.fundador.cartera.filter((x) => x.empresaId !== id);
  e.estado = 'retirada';
  e.semanaFin = p.semana;
  m.opas.push({ empresaId: id, semana: p.semana, resultado: 'exito' });
  const x = privadaDesdePublica(p, e);
  m.privadas.push(x);
  const precioTotal = redondear(c.porAccion * e.acciones);
  const r = incorporarAlHolding(p, x, { precio: precioTotal, deuda }, c.aPagar - deuda + costoTuyas, [...c.pasos], true);
  const s: Suceso = {
    tipo: 'empresa',
    titulo: `Compraste ${e.nombre}`,
    texto: `${amistosa ? 'El directorio recomendó aceptar tu oferta' : 'Fue una compra hostil: el directorio no la quería, pero los accionistas vendieron'}. ${e.nombre} deja de cotizar y entra a tu holding.`,
    frena: true,
    pasos: r.pasos,
  };
  return { ok: true, mensaje: s.texto, pasos: s.pasos, sucesos: [s] };
}

/** La empresa de la bolsa, como empresa privada (para pasarla a tu holding). Sus números están auditados: sin sorpresas. */
function privadaDesdePublica(p: EstadoPartida, e: EmpresaPublica): EmpresaPrivada {
  const az = crearAzar(`${p.semilla}::opa::${e.id}`);
  const n = NOMBRES[e.pais];
  return {
    id: `priv-${p.contador++}`,
    nombre: e.nombre,
    pais: e.pais,
    rubro: e.rubro,
    sector: e.sector,
    anioFundacion: Math.floor(p.anioInicio + e.semanaListada / 52) - 10,
    duenio: { tipo: 'fondo', nombre: 'Sus accionistas' },
    ventas: e.ventas,
    crecimiento: e.crecimiento,
    crecimientoBase: e.crecimientoBase,
    margen: e.margen / 0.65,
    margenBase: e.margenBase / 0.65,
    deuda: e.deuda,
    caja: redondear(e.ventas * 0.08),
    empleados: 0,
    gente: [{ nombre: `${elegir(az, n.nombres)} ${elegir(az, n.apellidos)}`, cargo: 'Gerente general', peso: 0.05 }],
    problemas: [],
    estado: 'activa',
    historial: [],
  };
}
