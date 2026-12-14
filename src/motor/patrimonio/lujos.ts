// Tus lujos: se compran con tu plata personal, suman a tu patrimonio, casi todos se gastan y cuestan mantenerlos;
// algunos se valorizan. Te dan reputación y contactos (con tope), y si a tu empresa le va mal, críticas.

import { AHORRO_VIVIENDA, LUJOS, TOPE_CONTACTOS_LUJOS, TOPE_PRESTIGIO_LUJOS, type DatosLujo } from '../../datos/lujos';
import { PAISES } from '../../datos/paises';
import { aMonedaFundador } from '../bolsa/cartera';
import { limitar, monedaDe, nuevoId } from '../contexto';
import { estadoResultados } from '../contabilidad/libro';
import { normal, sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { EstadoPartida, Suceso, TenenciaLujo } from '../tipos';

type Resultado = { ok: boolean; mensaje: string; pasos?: string[] };

export function datosLujo(id: string): DatosLujo {
  const d = LUJOS.find((x) => x.id === id);
  if (!d) throw new Error(`Lujo desconocido: ${id}`);
  return d;
}

function usdATuMoneda(p: EstadoPartida, usd: number): Centavos {
  return aMonedaFundador(p, 'US', usd * 100);
}

function lujos(p: EstadoPartida): TenenciaLujo[] {
  if (!p.fundador.lujos) p.fundador.lujos = [];
  return p.fundador.lujos;
}

/** Paga (o cobra) de tu bolsillo; lo que no alcanza va a tu deuda personal. */
function moverCaja(p: EstadoPartida, monto: Centavos, campo: 'lujos' | 'inversiones'): void {
  const f = p.fundador;
  if (monto >= 0) {
    f.caja += monto;
    f.mes[campo] = (f.mes[campo] ?? 0) + monto;
    return;
  }
  const pagado = Math.min(Math.max(0, f.caja), -monto);
  f.caja -= pagado;
  f.mes[campo] = (f.mes[campo] ?? 0) - pagado;
  f.deuda += -monto - pagado;
}

/** Precio de lista hoy, en dólares (con la inflación en dólares). */
export function precioLujoUSD(p: EstadoPartida, d: DatosLujo): number {
  return d.precioUSD * p.mundo.paises.US.indicePrecios;
}

export function costoCompraLujo(p: EstadoPartida, d: DatosLujo): { precio: Centavos; gastos: Centavos; total: Centavos } {
  const precio = usdATuMoneda(p, precioLujoUSD(p, d));
  const gastos = redondear(precio * d.costoCompra);
  return { precio, gastos, total: precio + gastos };
}

export function valorLujo(p: EstadoPartida, x: TenenciaLujo): Centavos {
  return usdATuMoneda(p, x.valorUSD);
}

export function valorLujos(p: EstadoPartida): Centavos {
  return (p.fundador.lujos ?? []).reduce((t, x) => t + valorLujo(p, x), 0);
}

/** Mantenimiento por mes de un lujo (en tu moneda). */
export function mantenimientoMensual(p: EstadoPartida, x: TenenciaLujo): Centavos {
  return usdATuMoneda(p, (x.valorUSD * datosLujo(x.lujoId).mantenimiento) / 12);
}

/** Si vivís en una casa propia: tu costo de vida baja (ya no pagás alquiler). */
export function factorVivienda(p: EstadoPartida): number {
  return (p.fundador.lujos ?? []).some((x) => datosLujo(x.lujoId).vivienda) ? 1 - AHORRO_VIVIENDA : 1;
}

export function comprarLujo(p: EstadoPartida, lujoId: string): Resultado {
  const d = LUJOS.find((x) => x.id === lujoId);
  if (!d) return { ok: false, mensaje: 'Eso no está a la venta.' };
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const c = costoCompraLujo(p, d);
  if (c.total > f.caja) return { ok: false, mensaje: `No te alcanza: cuesta ${formatoMoneda(c.total, moneda)} con gastos y tenés ${formatoMoneda(Math.max(0, f.caja), moneda)}.` };
  const yaVivienda = factorVivienda(p) < 1;
  moverCaja(p, -c.total, 'inversiones');
  // La reputación y los contactos que da tienen tope: el décimo yate no te hace más famoso que el primero.
  const prestigio = Math.max(0, Math.min(d.prestigio, TOPE_PRESTIGIO_LUJOS - (f.prestigioLujos ?? 0)));
  const contactos = Math.max(0, Math.min(d.contactos, TOPE_CONTACTOS_LUJOS - (f.contactosLujos ?? 0)));
  f.prestigioLujos = (f.prestigioLujos ?? 0) + prestigio;
  f.contactosLujos = (f.contactosLujos ?? 0) + contactos;
  f.reputacion = limitar(f.reputacion + prestigio, 0, 100);
  f.contactos.inversores = limitar(f.contactos.inversores + contactos, 0, 100);
  const x: TenenciaLujo = { id: nuevoId(p, 'lu'), lujoId: d.id, valorUSD: precioLujoUSD(p, d), costo: c.total, semana: p.semana, prestigio, contactos };
  if (d.resultadoAnual !== undefined) x.temporada = 0;
  lujos(p).push(x);
  const pasos = [
    `Precio: ${formatoMoneda(c.precio, moneda)}. Impuestos, comisiones y papeles (${formatoPorcentaje(d.costoCompra, 0)}): ${formatoMoneda(c.gastos, moneda)}.`,
    d.mantenimiento > 0 ? `Mantenerlo cuesta ${formatoPorcentaje(d.mantenimiento, 1)} de su valor por año: ${formatoMoneda(mantenimientoMensual(p, x), moneda)} por mes.` : 'No tiene mantenimiento aparte: los gastos son los del club.',
    d.realAnual < 0 ? `Pierde más o menos ${formatoPorcentaje(-d.realAnual, 0)} de su valor por año.` : `Suele valorizarse ${formatoPorcentaje(d.realAnual, 1)} por año además de la inflación en dólares${d.volatilidad >= 0.1 ? ', aunque su precio se sacude bastante' : ''}.`,
  ];
  if (prestigio > 0 || contactos > 0) pasos.push(`Te da ${formatoNumero(prestigio, 1)} puntos de reputación${contactos > 0 ? ` y ${formatoNumero(contactos, 0)} de contactos con inversores` : ''}.`);
  else pasos.push('Ya tenés tantos lujos que uno más no cambia lo que piensan de vos.');
  if (d.vivienda && !yaVivienda) pasos.push(`Te mudás: dejás de pagar alquiler y tu costo de vida baja ${formatoPorcentaje(AHORRO_VIVIENDA, 0)}.`);
  if (d.resultadoAnual !== undefined) pasos.push('Un equipo casi siempre pierde plata: vas a tener que poner todos los meses. Si gana, te quieren; si pierde, te critican.');
  if (d.ostentacion >= 0.6) pasos.push('Es muy visible: si a tu empresa le va mal o despedís gente, te lo van a echar en cara.');
  return { ok: true, mensaje: `Compraste: ${d.nombre.toLowerCase()} por ${formatoMoneda(c.total, moneda)}.`, pasos };
}

export function simularVentaLujo(p: EstadoPartida, x: TenenciaLujo): { bruto: Centavos; costos: Centavos; impuesto: Centavos; neto: Centavos; pasos: string[] } {
  const d = datosLujo(x.lujoId);
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const bruto = valorLujo(p, x);
  const costos = redondear(bruto * d.costoVenta);
  const ganancia = bruto - costos - x.costo;
  const tasa = PAISES[f.pais].impuestos.gananciasCapital;
  const impuesto = redondear(Math.max(0, ganancia) * tasa);
  const neto = bruto - costos - impuesto;
  return {
    bruto,
    costos,
    impuesto,
    neto,
    pasos: [
      `Vale hoy ${formatoMoneda(bruto, moneda)}.`,
      `Comisiones e impuestos de la venta (${formatoPorcentaje(d.costoVenta, 0)}): − ${formatoMoneda(costos, moneda)}.`,
      `Te había costado ${formatoMoneda(x.costo, moneda)}: ${ganancia >= 0 ? 'ganancia' : 'pérdida'} de ${formatoMoneda(Math.abs(ganancia), moneda)}.`,
      ganancia > 0 ? `Impuesto a la ganancia (${formatoPorcentaje(tasa, 0)}): − ${formatoMoneda(impuesto, moneda)}.` : 'Sin ganancia, no hay impuesto.',
      `Te quedan ${formatoMoneda(neto, moneda)}.`,
    ],
  };
}

export function venderLujo(p: EstadoPartida, id: string): Resultado {
  const f = p.fundador;
  const x = lujos(p).find((y) => y.id === id);
  if (!x) return { ok: false, mensaje: 'No encontré ese bien.' };
  const d = datosLujo(x.lujoId);
  const v = simularVentaLujo(p, x);
  moverCaja(p, v.neto, 'inversiones');
  f.lujos = lujos(p).filter((y) => y !== x);
  // Venderlo no te borra la fama, pero algo se pierde (y la gente comenta que vendés).
  const pierde = x.prestigio / 2;
  f.reputacion = limitar(f.reputacion - pierde, 0, 100);
  f.prestigioLujos = Math.max(0, (f.prestigioLujos ?? 0) - x.prestigio);
  f.contactosLujos = Math.max(0, (f.contactosLujos ?? 0) - x.contactos);
  const pasos = [...v.pasos];
  if (pierde > 0) pasos.push(`Se comenta que lo vendiste: perdés ${formatoNumero(pierde, 1)} puntos de reputación.`);
  if (d.vivienda && factorVivienda(p) === 1) pasos.push('Ya no tenés casa propia: volvés a pagar alquiler.');
  return { ok: true, mensaje: `Vendiste ${d.nombre.toLowerCase()}: te quedan ${formatoMoneda(v.neto, monedaDe(f.pais))} limpios.`, pasos };
}

/** Cierre de mes: valor, mantenimiento, resultado de los equipos, temporadas y críticas. */
export function mesLujos(p: EstadoPartida, az: EstadoAzar, finDeAnio: boolean, patrimonio: () => Centavos): Suceso[] {
  const f = p.fundador;
  const sucesos: Suceso[] = [];
  if (!f.lujos?.length) return sucesos;
  const infl = p.mundo.paises.US.inflacionAnual;
  let ostentacion = 0;
  for (const x of f.lujos) {
    const d = datosLujo(x.lujoId);
    x.valorUSD *= Math.max(0.5, 1 + (infl + d.realAnual) / 12 + (d.volatilidad / Math.sqrt(12)) * normal(az));
    moverCaja(p, -mantenimientoMensual(p, x), 'lujos');
    ostentacion += d.ostentacion;
    if (d.resultadoAnual !== undefined) {
      // Un equipo pierde (o gana) plata según cómo le va: ganar llena la cancha y trae sponsors.
      const temporada = x.temporada ?? 0;
      moverCaja(p, usdATuMoneda(p, (x.valorUSD * (d.resultadoAnual + 0.04 * temporada)) / 12), 'lujos');
      if (finDeAnio) {
        const t = limitar(normal(az) * 0.6, -1, 1);
        x.temporada = t;
        x.valorUSD *= 1 + 0.08 * t;
        const rep = Math.round(t * 3 * 10) / 10;
        f.reputacion = limitar(f.reputacion + rep, 0, 100);
        sucesos.push(
          t >= 0.3
            ? { tipo: 'mundo', titulo: `Gran temporada: ${d.nombre.toLowerCase()}`, texto: `Tu equipo hizo una temporada brillante: la hinchada canta tu nombre, llegan sponsors y el club vale más. Reputación +${formatoNumero(rep, 1)}.`, frena: false }
            : t <= -0.3
              ? { tipo: 'alerta', titulo: `Mala temporada: ${d.nombre.toLowerCase()}`, texto: `Tu equipo terminó en los últimos puestos. La hinchada te pide que pongas más plata o que te vayas, y el club vale menos. Reputación ${formatoNumero(rep, 1)}.`, frena: false }
              : { tipo: 'mundo', titulo: `Temporada del montón: ${d.nombre.toLowerCase()}`, texto: 'Tu equipo terminó en la mitad de la tabla. Nadie te felicita, nadie te insulta.', frena: false },
        );
      }
    }
  }
  // Críticas: lujos muy visibles mientras tu empresa pierde plata o despide gente, o lujos que son media fortuna.
  const malaRacha = p.empresas.filter((e) => e.estado === 'operando').find((e) => {
    const ult = e.historial[e.historial.length - 1];
    const despidos = e.equipo.areas.reduce((t, a) => t + a.despidosAnio, 0);
    return (ult && estadoResultados(ult.movimientos).resultadoNeto < 0) || despidos >= 5;
  });
  const pat = patrimonio();
  const parteEnLujos = pat > 0 ? valorLujos(p) / pat : 1;
  const motivo = malaRacha ? 'mala' : parteEnLujos > 0.4 ? 'derroche' : null;
  if (motivo && sucede(az, Math.min(0.15, 0.03 * ostentacion))) {
    f.reputacion = limitar(f.reputacion - 3, 0, 100);
    const pasos = ['Reputación −3.'];
    if (malaRacha && malaRacha.financiamiento.accionistas.some((a) => a.tipo !== 'fundador' && a.tipo !== 'pool' && a.acciones > 0)) {
      const dir = malaRacha.financiamiento.directorio;
      dir.confianza = limitar(dir.confianza - 4, 0, 100);
      dir.actas.push({ semana: p.semana, texto: 'Los inversores preguntan por los gastos personales del fundador mientras la empresa pierde plata.', confianza: dir.confianza });
      pasos.push(`Confianza del directorio de ${malaRacha.nombre} −4.`);
    }
    const lujo = f.lujos.map((x) => datosLujo(x.lujoId)).sort((a, b) => b.ostentacion - a.ostentacion)[0];
    sucesos.push({
      tipo: 'alerta',
      titulo: motivo === 'mala' ? 'Te critican por tus lujos' : 'Te critican por derrochar',
      texto:
        motivo === 'mala'
          ? `Un diario publicó fotos de tu ${lujo.nombre.toLowerCase()} justo cuando ${malaRacha!.nombre} pierde plata${malaRacha!.equipo.areas.some((a) => a.despidosAnio > 0) ? ' y despide gente' : ''}. Empleados e inversores lo leen.`
          : `Más de ${formatoPorcentaje(Math.min(parteEnLujos, 0.99), 0)} de lo que tenés está en lujos: en las redes te tratan de derrochón.`,
      frena: false,
      pasos,
    });
  }
  return sucesos;
}

/** En una quiebra personal se entregan también los lujos (vuelve lo que valían). */
export function entregarLujos(p: EstadoPartida): Centavos {
  const total = valorLujos(p);
  p.fundador.lujos = [];
  p.fundador.prestigioLujos = 0;
  p.fundador.contactosLujos = 0;
  return total;
}

