// Mercado de empresas (Fase 6): las empresas privadas del mundo, que se pueden comprar.
//
// Cada una se simula una vez por mes con pocos números (ventas, crecimiento, margen, deuda y caja), como las
// empresas de la bolsa pero sin precio de cada día. Lo que valen sale de cuánto ganan y de cuánto se paga en su
// sector por cada peso de ganancia, con un descuento por ser privadas. Algunas esconden problemas (deudas, juicios,
// un cliente que se va, números inflados) que solo aparecen con una due diligence o después de comprarlas.

import { rubroDisponible } from '../mundo/tecnologias';
import { DESCUENTO_PRIVADA, DUENIOS_PRIVADA, EMPRESAS_PRIVADAS, CARGOS_CLAVE, PROBLEMAS_OCULTOS, SUFIJOS_PRIVADA } from '../../datos/mercadoEmpresas';
import { MAGNATES } from '../../datos/magnates';
import { NOMBRES } from '../../datos/nombres';
import { NOMBRES_BOLSA } from '../../datos/bolsa';
import type { PaisId, RubroId } from '../../datos/tipos';
import { multiploGanancia, sector, sectorDeRubro } from '../bolsa/mercado';
import { limitar, RUBROS } from '../contexto';
import { elegir, entre, enteroEntre, normal, poisson, sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import { monedaDe } from '../contexto';
import type { EmpresaPrivada, EstadoMercadoEmpresas, EstadoPartida, ProblemaOculto, Suceso, TipoDuenioPrivada } from '../tipos';

const PAISES_MERCADO: PaisId[] = ['US', 'AR'];

function anioActual(p: EstadoPartida): number {
  return Math.floor(p.anioInicio + p.semana / 52);
}

export function mercadoEmpresas(p: EstadoPartida): EstadoMercadoEmpresas {
  if (!p.mercadoEmpresas) p.mercadoEmpresas = { privadas: [], revisiones: [] };
  return p.mercadoEmpresas;
}

export function privada(p: EstadoPartida, id: string): EmpresaPrivada | undefined {
  return p.mercadoEmpresas?.privadas.find((x) => x.id === id);
}

// ---------------- Crear ----------------

function deUSD(p: EstadoPartida, pais: PaisId, usd: number): Centavos {
  return redondear(usd * 100 * p.mundo.paises[pais].tipoDeCambio);
}

function nombreNuevo(p: EstadoPartida, az: EstadoAzar, pais: PaisId, rubro: RubroId, duenio: TipoDuenioPrivada): string {
  const usados = new Set([...mercadoEmpresas(p).privadas.map((x) => x.nombre), ...p.bolsa.empresas.map((x) => x.nombre), ...p.empresas.map((x) => x.nombre)]);
  const sec = sectorDeRubro(rubro);
  for (let i = 0; i < 20; i++) {
    const nombre =
      duenio === 'familia' || duenio === 'fundador'
        ? sucede(az, 0.5)
          ? `${elegir(az, NOMBRES[pais].apellidos)} ${elegir(az, SUFIJOS_PRIVADA[pais])}`
          : pais === 'AR'
            ? `${elegir(az, NOMBRES_BOLSA[pais].segundos[sec])} ${elegir(az, NOMBRES[pais].apellidos)}`
            : `${elegir(az, NOMBRES[pais].apellidos)} ${elegir(az, NOMBRES_BOLSA[pais].segundos[sec])}`
        : pais === 'AR'
          ? `${elegir(az, NOMBRES_BOLSA[pais].segundos[sec])} ${elegir(az, NOMBRES_BOLSA[pais].primeros)}`
          : `${elegir(az, NOMBRES_BOLSA[pais].primeros)} ${elegir(az, NOMBRES_BOLSA[pais].segundos[sec])}`;
    if (!usados.has(nombre)) return nombre;
  }
  return `${elegir(az, NOMBRES[pais].apellidos)} ${enteroEntre(az, 2, 99)}`;
}

function elegirDuenio(az: EstadoAzar): (typeof DUENIOS_PRIVADA)[number] {
  let r = entre(az, 0, 1);
  for (const d of DUENIOS_PRIVADA) {
    if (r < d.peso) return d;
    r -= d.peso;
  }
  return DUENIOS_PRIVADA[0];
}

/** Una empresa privada nueva. `chica`: recién nacida (las que aparecen con los años arrancan chicas). */
export function nuevaPrivada(p: EstadoPartida, az: EstadoAzar, pais: PaisId, chica = false): EmpresaPrivada {
  const rubros = (Object.keys(RUBROS) as RubroId[]).filter((x) => rubroDisponible(p, x).ok);
  const rubro = elegir(az, rubros);
  const S = sector(sectorDeRubro(rubro));
  const D = EMPRESAS_PRIVADAS[pais];
  // Hay muchas más chicas que grandes.
  const u = entre(az, 0, 1);
  const ventasUSD = chica ? D.ventasMinUSD * entre(az, 1, 4) : D.ventasMinUSD * Math.pow(D.ventasMaxUSD / D.ventasMinUSD, Math.pow(u, 1.7));
  const d = elegirDuenio(az);
  const edad = chica ? enteroEntre(az, 1, 4) : enteroEntre(az, 3, 60);
  const crecimientoBase = limitar(S.crecimiento + entre(az, -0.04, 0.06) + (edad < 8 ? 0.06 : 0), -0.05, 0.4);
  const margenBase = limitar(S.margen * entre(az, 0.3, 1.6), -0.05, 0.4);
  const ventas = deUSD(p, pais, ventasUSD);
  const magnate = d.tipo === 'magnate' ? elegir(az, MAGNATES.filter((m) => m.pais === pais)) : undefined;
  const problemas: ProblemaOculto[] = [];
  for (const x of PROBLEMAS_OCULTOS) {
    if (!sucede(az, x.prob * (d.tipo === 'fondo' ? 0.7 : 1))) continue;
    const gravedad = x.tipo === 'deuda' ? entre(az, 0.05, 0.25) : x.tipo === 'juicio' ? entre(az, 0.03, 0.15) : x.tipo === 'cliente' ? entre(az, 0.1, 0.3) : entre(az, 0.03, 0.08);
    problemas.push({ tipo: x.tipo, gravedad, conocido: false });
  }
  const productividadUSD = (S.id === 'tecnologia' || S.id === 'finanzas' ? 220_000 : S.id === 'consumo' || S.id === 'servicios' ? 90_000 : 150_000) * (pais === 'AR' ? 0.35 : 1);
  const gente = Array.from({ length: ventasUSD > 20e6 ? 3 : 2 }, (_, i) => ({
    nombre: `${elegir(az, NOMBRES[pais].nombres)} ${elegir(az, NOMBRES[pais].apellidos)}`,
    cargo: i === 0 ? CARGOS_CLAVE[0] : elegir(az, CARGOS_CLAVE.slice(1)),
    peso: i === 0 ? entre(az, 0.08, 0.2) : entre(az, 0.03, 0.1),
  }));
  const x: EmpresaPrivada = {
    id: `priv-${p.contador++}`,
    nombre: '',
    pais,
    rubro,
    sector: S.id,
    anioFundacion: anioActual(p) - edad,
    duenio: { tipo: d.tipo, nombre: magnate ? magnate.nombre : d.tipo === 'fondo' ? `${elegir(az, NOMBRES_BOLSA[pais].primeros)} Capital` : d.tipo === 'fundador' ? `${elegir(az, NOMBRES[pais].nombres)} ${elegir(az, NOMBRES[pais].apellidos)}` : '', magnateId: magnate?.id },
    ventas,
    crecimiento: limitar(crecimientoBase + normal(az) * 0.05, -0.3, 0.8),
    crecimientoBase,
    margen: limitar(margenBase + normal(az) * 0.02, -0.3, 0.45),
    margenBase,
    // Los bancos prestan hasta unas 3 veces lo que gana por año (los fondos se endeudan más).
    deuda: redondear(Math.max(0, ventas * margenBase) * entre(az, 0, 2.5) * (d.tipo === 'fondo' ? 1.5 : 1)),
    caja: redondear(ventas * entre(az, 0.03, 0.15)),
    empleados: Math.max(2, Math.round(ventasUSD / productividadUSD)),
    gente,
    problemas,
    estado: 'activa',
    historial: [],
  };
  x.nombre = nombreNuevo(p, az, pais, rubro, d.tipo);
  if (d.tipo === 'familia') x.duenio.nombre = `Familia ${x.nombre.split(' ').find((w) => NOMBRES[pais].apellidos.includes(w)) ?? elegir(az, NOMBRES[pais].apellidos)}`;
  x.historial.push({ semana: p.semana, valor: valorPrivada(p, x).valor, ventas: x.ventas });
  return x;
}

export function crearMercadoEmpresas(p: EstadoPartida, az: EstadoAzar): EstadoMercadoEmpresas {
  const m: EstadoMercadoEmpresas = { privadas: [], revisiones: [] };
  p.mercadoEmpresas = m;
  for (const pais of PAISES_MERCADO) for (let i = 0; i < EMPRESAS_PRIVADAS[pais].cantidad; i++) m.privadas.push(nuevaPrivada(p, az, pais));
  return m;
}

// ---------------- Lo que vale ----------------

export interface ValorPrivada {
  /** Valor de la empresa para sus dueños (después de restar la deuda y sumar la caja), moneda del país. */
  valor: Centavos;
  /** Valor del negocio antes de deuda y caja. */
  negocio: Centavos;
  ebitda: Centavos;
  pasos: string[];
}

/** Lo que vale con los números que muestra (lo que se ve desde afuera; los problemas escondidos no cuentan). */
export function valorPrivada(p: EstadoPartida, x: EmpresaPrivada, margen = x.margen): ValorPrivada {
  const moneda = monedaDe(x.pais);
  const S = sector(x.sector);
  const ebitda = redondear(x.ventas * margen);
  const m = multiploGanancia(p.mundo, x.pais, x.sector, x.crecimiento, true);
  const pasos: string[] = [`Vende ${formatoMoneda(x.ventas, moneda)} por año y gana antes de impuestos e intereses (EBITDA) ${formatoPorcentaje(margen, 1)}: ${formatoMoneda(ebitda, moneda)}.`];
  let negocio: Centavos;
  if (ebitda > 0) {
    // Después de impuestos, amortizaciones e intereses normales queda cerca de dos tercios del EBITDA.
    const ganancia = ebitda * 0.65;
    negocio = redondear(ganancia * m.multiplo * DESCUENTO_PRIVADA);
    pasos.push(`Ganancia de un año (cerca de dos tercios del EBITDA): ${formatoMoneda(ganancia, moneda)}.`, ...m.pasos, `Múltiplo: ${formatoNumero(m.multiplo, 1)} veces la ganancia.`, `Por ser privada (no se vende en un día como una acción): × ${formatoNumero(DESCUENTO_PRIVADA, 2)}.`, `El negocio vale ${formatoMoneda(negocio, moneda)}.`);
  } else {
    // Si pierde plata, se paga por lo que vende (mucho menos que una que gana).
    negocio = redondear(x.ventas * S.multiploVentas * 0.35 * DESCUENTO_PRIVADA * limitar(1 + x.crecimiento, 0.5, 2));
    pasos.push(`Pierde plata: se paga por lo que vende, con mucho descuento (${formatoNumero(S.multiploVentas * 0.35 * DESCUENTO_PRIVADA, 2)} veces las ventas, más si crece): ${formatoMoneda(negocio, moneda)}.`);
  }
  const valor = Math.max(0, negocio + x.caja - x.deuda);
  pasos.push(`Más su caja (${formatoMoneda(x.caja, moneda)}) y menos su deuda (${formatoMoneda(x.deuda, moneda)}): ${formatoMoneda(valor, moneda)}.`);
  return { valor, negocio, ebitda, pasos };
}

// ---------------- El mes ----------------

/** Una vez por mes: cada empresa privada crece (o no), gana (o pierde), paga deuda y reparte; algunas cierran y nacen otras. */
export function mesMercadoEmpresas(p: EstadoPartida, az: EstadoAzar, finDeTrimestre: boolean): Suceso[] {
  const m = mercadoEmpresas(p);
  for (const x of m.privadas) {
    if (x.estado !== 'activa') continue;
    const ep = p.mundo.paises[x.pais];
    const infl = Math.pow(1 + ep.inflacionAnual, 1 / 12);
    const ciclo = ep.ciclo * 0.03;
    // Cuanto más grande, más le cuesta crecer.
    const ventasUSD = x.ventas / 100 / ep.tipoDeCambio;
    const saturacion = 1 / (1 + ventasUSD / 150e6);
    const objetivo = x.crecimientoBase * (0.4 + 0.6 * saturacion) + ciclo * sector(x.sector).ciclo;
    x.crecimiento = limitar(x.crecimiento + (objetivo - x.crecimiento) * 0.06 + normal(az) * 0.012, -0.5, 1);
    x.ventas = redondear(x.ventas * Math.pow(1 + x.crecimiento, 1 / 12) * infl);
    x.margen = limitar(x.margen + (x.margenBase - x.margen) * 0.05 + normal(az) * 0.004 + ciclo * 0.02, -0.6, 0.5);
    // Caja: lo que gana después de impuestos e inversiones, los intereses de la deuda, y lo que se llevan los dueños.
    const ebitdaMes = (x.ventas / 12) * x.margen;
    const interes = (x.deuda * (ep.tasaBase + 0.04)) / 12;
    x.caja = redondear(x.caja * infl + ebitdaMes * (ebitdaMes > 0 ? 0.6 : 1) - interes);
    const amortiza = Math.min(x.deuda, Math.max(0, x.caja - x.ventas * 0.08) * 0.1, x.deuda / 60);
    x.deuda = redondear(x.deuda * infl - amortiza);
    x.caja = redondear(x.caja - amortiza);
    const reparto = Math.max(0, x.caja - x.ventas * 0.15);
    x.caja = redondear(x.caja - reparto * 0.5);
    // Sin caja: los dueños ponen algo o se endeudan; si además pierde plata hace rato, cierra.
    if (x.caja < 0) {
      if (x.margen < 0 && sucede(az, 0.25)) {
        x.estado = 'cerrada';
        x.semanaFin = p.semana;
        continue;
      }
      x.deuda = redondear(x.deuda - x.caja);
      x.caja = 0;
    }
    // Algunas dejan el mercado: las compra otro o cierran (con los años nacen otras en su lugar).
    if (sucede(az, EMPRESAS_PRIVADAS[x.pais].nuevasPorMes / EMPRESAS_PRIVADAS[x.pais].cantidad)) {
      x.estado = 'cerrada';
      x.semanaFin = p.semana;
      continue;
    }
    if (finDeTrimestre) {
      x.historial.push({ semana: p.semana, valor: valorPrivada(p, x).valor, ventas: x.ventas });
      if (x.historial.length > 120) x.historial.splice(0, x.historial.length - 120);
    }
  }
  // Nacen otras (más si quedaron pocas).
  for (const pais of PAISES_MERCADO) {
    const D = EMPRESAS_PRIVADAS[pais];
    const activas = m.privadas.filter((x) => x.pais === pais && x.estado === 'activa').length;
    const n = poisson(az, D.nuevasPorMes * limitar(Math.pow(D.cantidad / Math.max(1, activas), 3), 0.3, 3));
    for (let i = 0; i < n; i++) m.privadas.push(nuevaPrivada(p, az, pais, sucede(az, 0.7)));
  }
  // Las cerradas hace más de dos años salen de la lista.
  m.privadas = m.privadas.filter((x) => x.estado === 'activa' || x.estado === 'comprada' || p.semana - (x.semanaFin ?? p.semana) < 104);
  return [];
}

// ---------------- Buscador ----------------

export interface FiltroMercado {
  pais?: PaisId | 'todos';
  rubro?: RubroId | 'todos';
  /** Ventas anuales en dólares. */
  ventasMinUSD?: number;
  ventasMaxUSD?: number;
  crecimientoMin?: number;
  /** Solo las que ganan plata. */
  rentables?: boolean;
  /** Valor máximo en dólares. */
  precioMaxUSD?: number;
}

export interface FilaMercado {
  tipo: 'privada' | 'publica';
  id: string;
  nombre: string;
  pais: PaisId;
  rubro: RubroId;
  ventasUSD: number;
  crecimiento: number;
  margen: number;
  valorUSD: number;
  duenio: string;
}

/** Empresas privadas y de la bolsa que cumplen el filtro, de la más grande a la más chica. */
export function buscarEmpresas(p: EstadoPartida, f: FiltroMercado): FilaMercado[] {
  const usd = (pais: PaisId, x: number) => x / 100 / p.mundo.paises[pais].tipoDeCambio;
  const filas: FilaMercado[] = [];
  for (const x of mercadoEmpresas(p).privadas) {
    if (x.estado !== 'activa') continue;
    filas.push({ tipo: 'privada', id: x.id, nombre: x.nombre, pais: x.pais, rubro: x.rubro, ventasUSD: usd(x.pais, x.ventas), crecimiento: x.crecimiento, margen: x.margen, valorUSD: usd(x.pais, valorPrivada(p, x).valor), duenio: textoDuenio(x) });
  }
  for (const e of p.bolsa.empresas) {
    if (e.estado !== 'cotiza' || e.empresaId) continue;
    filas.push({ tipo: 'publica', id: e.id, nombre: e.nombre, pais: e.pais, rubro: e.rubro, ventasUSD: usd(e.pais, e.ventas), crecimiento: e.crecimiento, margen: e.margen, valorUSD: usd(e.pais, (e.precio * e.acciones)), duenio: 'Cotiza en bolsa' });
  }
  return filas
    .filter((x) => !f.pais || f.pais === 'todos' || x.pais === f.pais)
    .filter((x) => !f.rubro || f.rubro === 'todos' || x.rubro === f.rubro)
    .filter((x) => f.ventasMinUSD === undefined || x.ventasUSD >= f.ventasMinUSD)
    .filter((x) => f.ventasMaxUSD === undefined || x.ventasUSD <= f.ventasMaxUSD)
    .filter((x) => f.crecimientoMin === undefined || x.crecimiento >= f.crecimientoMin)
    .filter((x) => !f.rentables || x.margen > 0)
    .filter((x) => f.precioMaxUSD === undefined || x.valorUSD <= f.precioMaxUSD)
    .sort((a, b) => b.valorUSD - a.valorUSD);
}

export function textoDuenio(x: EmpresaPrivada): string {
  const d = DUENIOS_PRIVADA.find((y) => y.tipo === x.duenio.tipo)!;
  return x.duenio.nombre ? `${x.duenio.nombre}${x.duenio.tipo === 'fondo' ? ' (fondo)' : x.duenio.tipo === 'magnate' ? ' (magnate)' : x.duenio.tipo === 'fundador' ? ' (su fundador)' : ''}` : d.nombre;
}

export function explicacionDuenio(x: EmpresaPrivada): string {
  return DUENIOS_PRIVADA.find((y) => y.tipo === x.duenio.tipo)!.texto;
}

/** Problemas ya conocidos (los demás siguen escondidos). */
export function problemasConocidos(x: EmpresaPrivada): ProblemaOculto[] {
  return x.problemas.filter((y) => y.conocido);
}

export function textoProblema(y: ProblemaOculto, x: EmpresaPrivada): string {
  const moneda = monedaDe(x.pais);
  switch (y.tipo) {
    case 'deuda':
      return `Deuda escondida de ${formatoMoneda(redondear(x.ventas * y.gravedad), moneda)}.`;
    case 'juicio':
      return `Un juicio que puede costar ${formatoMoneda(redondear(x.ventas * y.gravedad), moneda)}.`;
    case 'cliente':
      return `Un cliente grande se está yendo: las ventas caerían ${formatoPorcentaje(y.gravedad, 0)}.`;
    case 'contable':
      return `Números inflados: el margen real es ${formatoNumero(y.gravedad * 100, 1)} puntos más bajo.`;
  }
}
