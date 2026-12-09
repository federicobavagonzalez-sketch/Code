// Tu plata personal: separada de la de tus empresas. Pagás tu costo de vida, cobrás tu sueldo
// (si la empresa puede pagarlo) o un sueldo de empleo, y tus deudas personales generan intereses.

import { PAISES } from '../datos/paises';
import { TRASFONDOS } from '../datos/trasfondos';
import type { DatosTrasfondo, PuestoId } from '../datos/tipos';
import { centavosHoy, limitar, monedaDe } from './contexto';
import { centavos, formatoMoneda, redondear, type Centavos } from './nucleo/dinero';
import type { EstadoPartida, Fundador, MovimientosFundador, PaisId, Suceso } from './tipos';

export function trasfondo(id: string): DatosTrasfondo {
  const t = TRASFONDOS.find((x) => x.id === id);
  if (!t) throw new Error(`Trasfondo desconocido: ${id}`);
  return t;
}

/** Dólares de referencia de un trasfondo, llevados a moneda local (con el nivel de precios del país). */
function usdAPais(usd: number, pais: PaisId): Centavos {
  const d = PAISES[pais];
  return centavos(usd * d.nivelPrecios.servicios * d.tipoDeCambio);
}

export function movimientosVacios(cajaInicial: Centavos): MovimientosFundador {
  return { sueldoNeto: 0, dividendosNetos: 0, costoDeVida: 0, intereses: 0, otros: 0, cajaInicial };
}

export function crearFundador(nombre: string, pais: PaisId, trasfondoId: string, edad?: number): Fundador {
  const t = trasfondo(trasfondoId);
  const d = PAISES[pais];
  const caja = usdAPais(t.ahorrosUSD, pais);
  return {
    nombre: nombre.trim() || 'Sin nombre',
    edadInicial: Math.round(limitar(edad ?? t.edad, 18, 70)),
    pais,
    trasfondo: t.id,
    habilidades: { ...t.habilidades },
    conocimiento: { ...t.conocimiento },
    contactos: { ...t.contactos },
    reputacion: t.reputacion,
    caja,
    deuda: usdAPais(t.deudaUSD, pais),
    costoDeVidaMensual: centavos(d.costoDeVida * t.estiloDeVida),
    amigosFamiliaDisponible: usdAPais(t.amigosFamiliaUSD, pais),
    relacionAmigos: 70,
    empresasFundadas: 0,
    quiebras: 0,
    ingresosAcumulados: 0,
    historial: [],
    mes: movimientosVacios(caja),
    mesAnterior: movimientosVacios(caja),
    trabajo: null,
  };
}

export function edadFundador(p: EstadoPartida): number {
  return p.fundador.edadInicial + Math.floor(p.semana / 52);
}

export function costoDeVidaHoy(p: EstadoPartida): Centavos {
  return centavosHoy(p, p.fundador.pais, p.fundador.costoDeVidaMensual);
}

/** El puesto que conseguirías si buscás trabajo, según lo que sabés hacer. */
export function trabajoPosible(p: EstadoPartida): { puesto: string; sueldoBase: Centavos } {
  const f = p.fundador;
  const d = PAISES[f.pais];
  const opciones: { puesto: PuestoId; nombre: string; nivel: number }[] = [
    { puesto: 'desarrollador', nombre: 'Desarrollo de software', nivel: f.habilidades.tecnica * 0.6 + f.conocimiento.software * 0.4 },
    { puesto: 'vendedorEmpresas', nombre: 'Ventas a empresas', nivel: f.habilidades.ventas },
    { puesto: 'tecnicoClima', nombre: 'Técnica en climatización', nivel: f.conocimiento.hogar },
    { puesto: 'cocinero', nombre: 'Cocina', nivel: f.conocimiento.gastronomia },
    { puesto: 'administrativo', nombre: 'Administración', nivel: (f.habilidades.gestion + f.habilidades.finanzas) / 2 },
  ];
  // El mejor sueldo que te pagarían: el de mercado ajustado por lo que sabés.
  let mejor = { puesto: 'Administración', sueldoBase: 0 };
  for (const o of opciones) {
    const sueldo = centavos(d.sueldos[o.puesto] * (0.6 + (o.nivel / 100) * 0.7));
    if (sueldo > mejor.sueldoBase) mejor = { puesto: o.nombre, sueldoBase: sueldo };
  }
  return mejor;
}

/** Cierre de mes personal: sueldo de empleo, costo de vida, intereses y pago de deudas. */
export function cierreMesFundador(p: EstadoPartida, patrimonioEmpresas: Centavos): Suceso[] {
  const f = p.fundador;
  const d = PAISES[f.pais];
  const ep = p.mundo.paises[f.pais];
  const moneda = monedaDe(f.pais);
  const sucesos: Suceso[] = [];

  // Sueldo de empleo (si tenés trabajo).
  if (f.trabajo) {
    const bruto = centavosHoy(p, f.pais, f.trabajo.sueldoBase);
    const neto = redondear(bruto * (1 - d.impuestos.personal) * (d.aguinaldo ? 13 / 12 : 1));
    f.caja += neto;
    f.mes.sueldoNeto += neto;
    f.ingresosAcumulados += neto;
  }

  // Costo de vida.
  const costo = costoDeVidaHoy(p);
  const pagado = Math.min(Math.max(0, f.caja), costo);
  f.caja -= pagado;
  f.mes.costoDeVida += pagado;
  if (costo > pagado) {
    // Lo que falta se cubre con tarjeta y préstamos personales (caros).
    f.deuda += costo - pagado;
    if (f.deuda > costo * 3) {
      sucesos.push({
        tipo: 'alerta',
        titulo: 'Te estás endeudando para vivir',
        texto: `No te alcanza para tu costo de vida (${formatoMoneda(costo, moneda)} por mes). Tu deuda personal ya es de ${formatoMoneda(f.deuda, moneda)} y paga ${Math.round(d.tasaPersonal * 100)}% anual. Pensá en cobrar un sueldo de tu empresa o en buscar un trabajo.`,
        frena: false,
      });
    }
  }

  // Intereses: la deuda personal cuesta caro; los ahorros rinden algo (plazo fijo o bonos cortos).
  if (f.deuda > 0) {
    const interes = redondear((f.deuda * d.tasaPersonal) / 12);
    f.deuda += interes;
  }
  if (f.caja > 0) {
    const rendimiento = redondear((f.caja * Math.max(0, ep.tasaBase - 0.02) * 0.8) / 12);
    f.caja += rendimiento;
    f.mes.intereses -= rendimiento;
  }
  // Si sobra plata, se paga la deuda (dejando tres meses de colchón).
  if (f.deuda > 0) {
    const disponible = Math.max(0, f.caja - costo * 3);
    const pago = Math.min(disponible, f.deuda);
    if (pago > 0) {
      f.caja -= pago;
      f.deuda -= pago;
      f.mes.otros -= pago; // pago de deuda personal
    }
  }

  f.historial.push({ semana: p.semana, patrimonio: f.caja - f.deuda + patrimonioEmpresas, caja: f.caja });
  if (f.historial.length > 720) f.historial.splice(0, f.historial.length - 720);
  f.mesAnterior = f.mes;
  f.mes = movimientosVacios(f.caja);
  return sucesos;
}
