// La bolsa del mundo: las empresas que cotizan, sus precios semana a semana y los índices.
//
// Cada empresa se simula con pocos números (ventas, crecimiento, margen, deuda), una vez por mes. Su "valor
// de fondo" sale de cuánto gana y de cuánto paga el mercado por cada peso de ganancia en su sector, según el
// crecimiento, las tasas de interés y el ánimo de los inversores. El precio de cada semana se mueve con el
// mercado, con su sector y con sus propias noticias, pero siempre tironeado hacia ese valor de fondo.

import { EMPRESAS_PUBLICAS, MERCADOS_BOLSA, NOMBRES_BOLSA, SECTORES_BOLSA } from '../../datos/bolsa';
import { PAISES } from '../../datos/paises';
import type { DatosSectorBolsa, PaisId, RubroId, SectorBolsaId } from '../../datos/tipos';
import { limitar, RUBROS } from '../contexto';
import { elegir, entre, normal, sucede, type EstadoAzar } from '../nucleo/azar';
import type { Fecha } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { EmpresaPublica, EstadoBolsa, EstadoMundo, HistorialPrecio, PuntoPrecio, Suceso } from '../tipos';

/** Semanas de historia que se guardan una por una (después, un punto por mes). */
const SEMANAS_DETALLE = 104;
const MAX_PUNTOS = SEMANAS_DETALLE + 600;
/** Qué parte de la distancia al valor de fondo recupera el precio cada semana. */
const TIRON = 0.025;

export function sector(id: SectorBolsaId): DatosSectorBolsa {
  return SECTORES_BOLSA.find((s) => s.id === id)!;
}

/** El sector de la bolsa en el que cotizaría un rubro del juego. */
export function sectorDeRubro(rubro: RubroId): SectorBolsaId {
  const fam = RUBROS[rubro]?.familia;
  return (SECTORES_BOLSA.find((s) => fam && s.familias.includes(fam)) ?? SECTORES_BOLSA[0]).id;
}

// ---------------- Valor de fondo ----------------

export interface ValorFondo {
  /** Valor de toda la empresa (moneda del país). */
  valor: Centavos;
  porAccion: number;
  multiplo: number;
  pasos: string[];
}

/** Cuánto paga el mercado por cada peso de ganancia de esta empresa, hoy. */
export function multiploGanancia(mundo: EstadoMundo, pais: PaisId, sectorId: SectorBolsaId, crecimiento: number, explicar = true): { multiplo: number; pasos: string[] } {
  const S = sector(sectorId);
  const M = MERCADOS_BOLSA[pais];
  const ep = mundo.paises[pais];
  // Crecer más que el sector se paga (y crecer menos, se castiga).
  const porCrecimiento = limitar(1 + 2.2 * (crecimiento - S.crecimiento), 0.5, 3.2);
  // Tasas altas: el futuro vale menos hoy (las de crecimiento sufren más).
  const tasa = mundo.paises.US.tasaBase;
  const porTasas = limitar(Math.exp(-S.tasas * 5 * (tasa - 0.04)), 0.5, 1.6);
  const animo = ep.humorInversor * (S.id === 'tecnologia' ? Math.sqrt(mundo.humorSoftware) : 1);
  const multiplo = S.multiploGanancia * porCrecimiento * porTasas * animo * M.descuento;
  if (!explicar) return { multiplo, pasos: [] };
  const pasos = [
    `${S.nombre}: normalmente se paga ${formatoNumero(S.multiploGanancia, 0)} veces la ganancia de un año.`,
    `Crece ${formatoPorcentaje(crecimiento, 0)} por año (el sector, ${formatoPorcentaje(S.crecimiento, 0)}): × ${formatoNumero(porCrecimiento, 2)}.`,
    `Tasa de interés de EE. UU. en ${formatoPorcentaje(tasa, 1)}: × ${formatoNumero(porTasas, 2)}.`,
    `Ánimo de los inversores: × ${formatoNumero(animo, 2)}.`,
  ];
  if (M.descuento < 1) pasos.push(`Riesgo país (${PAISES[pais].nombre}): × ${formatoNumero(M.descuento, 2)}.`);
  return { multiplo, pasos };
}

/** Valor de fondo de una empresa; sin `explicar` no arma los textos (para el cálculo de cada semana). */
export function valorFondo(mundo: EstadoMundo, e: Pick<EmpresaPublica, 'pais' | 'sector' | 'ventas' | 'margen' | 'crecimiento' | 'deuda' | 'acciones'> & { cajaNeta?: Centavos; descuento?: number }, explicar = true): ValorFondo {
  const S = sector(e.sector);
  const moneda = PAISES[e.pais].moneda;
  const { multiplo, pasos } = multiploGanancia(mundo, e.pais, e.sector, e.crecimiento, explicar);
  const ganancia = e.ventas * e.margen;
  const porGanancia = Math.max(0, ganancia) * multiplo;
  // Las que ganan poco o pierden se miran por sus ventas (lo que podrían ganar si maduran), menos la deuda.
  const porVentas = Math.max(0, e.ventas * S.multiploVentas * (multiplo / S.multiploGanancia) * Math.max(0.25, 1 + e.margen * 1.5) - e.deuda * 0.5);
  const peso = limitar(e.margen / 0.06, 0, 1);
  const caja = Math.max(0, e.cajaNeta ?? 0);
  const valor = redondear((Math.max(e.ventas * 0.02, peso * porGanancia + (1 - peso) * porVentas) + caja) * (1 - (e.descuento ?? 0)));
  if (!explicar) return { valor, porAccion: valor / e.acciones, multiplo, pasos: [] };
  const res = [`Ventas del último año: ${formatoMoneda(e.ventas, moneda)}; ${e.margen >= 0 ? 'gana' : 'pierde'} ${formatoPorcentaje(Math.abs(e.margen), 1)} de lo que vende.`];
  if (peso > 0) res.push(...pasos, `Ganancia ${formatoMoneda(redondear(ganancia), moneda)} × ${formatoNumero(multiplo, 1)} = ${formatoMoneda(redondear(porGanancia), moneda)}.`);
  if (peso < 1) res.push(`${peso > 0 ? 'Como gana poco, pesa también' : 'Como todavía no gana plata, se mira'} cuánto vende: ${formatoNumero(S.multiploVentas, 1)} veces las ventas, ajustado por crecimiento y ánimo, menos la mitad de su deuda.`);
  if (caja > 0) res.push(`Más la plata que tiene en caja: ${formatoMoneda(caja, moneda)}.`);
  if (e.descuento) res.push(`Menos ${formatoPorcentaje(e.descuento, 0)} porque el fundador tiene acciones con más votos (los demás accionistas no pueden cambiar nada).`);
  res.push(`Valor de fondo: ${formatoMoneda(valor, moneda)}, ${formatoMoneda(redondear(valor / e.acciones), moneda, true)} por acción.`);
  return { valor, porAccion: valor / e.acciones, multiplo, pasos: res };
}

// ---------------- Crear la bolsa ----------------

export function crearBolsa(mundo: EstadoMundo, az: EstadoAzar, semana = 0): EstadoBolsa {
  const empresas: EmpresaPublica[] = EMPRESAS_PUBLICAS.map((d) => {
    const tc = mundo.paises[d.pais].tipoDeCambio * (d.pais === 'US' ? 1 : mundo.paises.US.indicePrecios);
    const ventas = redondear(d.ventasUSD * 1_000_000 * 100 * tc);
    const base = {
      pais: d.pais,
      sector: sectorDeRubro(d.rubro),
      ventas,
      margen: d.margen,
      crecimiento: d.crecimiento,
      deuda: redondear(ventas * d.deuda),
      acciones: 1,
    };
    const precio = d.precioUSD * 100 * tc;
    const v = valorFondo(mundo, base, false);
    // Arranca cerca de su valor de fondo (unos cotizan algo más caros y otros más baratos).
    const acciones = Math.max(1_000_000, Math.round(v.valor / precio));
    const e: EmpresaPublica = {
      id: d.id,
      nombre: d.nombre,
      ticker: d.ticker,
      pais: d.pais,
      sector: base.sector,
      rubro: d.rubro,
      descripcion: d.descripcion,
      estado: 'cotiza',
      semanaListada: -520,
      acciones,
      precio: precio * Math.exp(normal(az) * 0.08),
      ventas,
      crecimiento: d.crecimiento,
      crecimientoBase: d.crecimiento,
      margen: d.margen,
      margenBase: d.margen,
      deuda: base.deuda,
      reparto: d.reparto,
      esperado: redondear((ventas * d.margen) / 4),
      ultimoResultado: null,
      dividendos: [],
      historial: [],
      precioSemanaAnterior: 0,
    };
    e.precioSemanaAnterior = e.precio;
    agregarPunto(e.historial, semana, e.precio, true);
    return e;
  });
  const bolsa: EstadoBolsa = { empresas, indices: [] };
  for (const pais of Object.keys(MERCADOS_BOLSA) as PaisId[]) bolsa.indices.push({ id: `pais-${pais}`, nombre: MERCADOS_BOLSA[pais].indice, pais, valor: 1000, historial: [] });
  for (const s of SECTORES_BOLSA) bolsa.indices.push({ id: `sector-${s.id}`, nombre: s.nombre, sector: s.id, valor: 1000, historial: [] });
  for (const i of bolsa.indices) agregarPunto(i.historial, semana, i.valor, true);
  return bolsa;
}

// ---------------- Semana ----------------

/** Pasa una semana en la bolsa. Devuelve noticias (solo las importantes o las de acciones tuyas) y los dividendos pagados. */
export function semanaBolsa(mundo: EstadoMundo, bolsa: EstadoBolsa, f: Fecha, az: EstadoAzar, tuyas: Set<string>): { sucesos: Suceso[]; dividendos: { empresaId: string; porAccion: number }[] } {
  const sucesos: Suceso[] = [];
  const dividendos: { empresaId: string; porAccion: number }[] = [];
  const activas = bolsa.empresas.filter((e) => e.estado === 'cotiza');
  for (const e of activas) e.precioSemanaAnterior = e.precio;
  const capAntes = new Map(activas.map((e) => [e.id, capEnUSD(mundo, e)]));

  // Lo que mueve a todo el mercado de un país y a cada sector esta semana.
  const golpeMercado: Record<string, number> = {};
  for (const pais of Object.keys(MERCADOS_BOLSA) as PaisId[]) {
    const M = MERCADOS_BOLSA[pais];
    const ep = mundo.paises[pais];
    let g = normal(az) * M.volatilidad;
    // Caídas fuertes de golpe: raras, más probables en recesión o con el ánimo alto (burbuja).
    const probCrac = (pais === 'AR' ? 0.003 : 0.0012) * (ep.fase === 'recesion' ? 3 : 1) * (ep.humorInversor > 1.3 ? 2 : 1);
    if (sucede(az, probCrac)) {
      const caida = entre(az, 0.1, pais === 'AR' ? 0.3 : 0.2);
      g -= caida;
      sucesos.push({ tipo: 'mundo', titulo: `Se desploma la ${M.nombre}`, texto: `El ${M.indice} cae ${formatoPorcentaje(caida, 0)} en una semana: los inversores venden todo lo que tiene riesgo. A veces se recupera en meses; a veces tarda años.`, frena: false });
    }
    golpeMercado[pais] = g;
  }
  const golpeSector: Record<string, number> = {};
  for (const s of SECTORES_BOLSA) golpeSector[s.id] = normal(az) * 0.012;

  for (const e of activas) {
    const S = sector(e.sector);
    const fondo = valorFondo(mundo, e, false).porAccion;
    const beta = 0.6 + 0.4 * S.ciclo;
    const propio = normal(az) * S.volatilidad * (e.margen < 0 ? 1.6 : 1);
    const tiron = TIRON * Math.log(Math.max(1e-9, fondo) / Math.max(1e-9, e.precio));
    e.precio = Math.max(0.01, e.precio * Math.exp(tiron + beta * golpeMercado[e.pais] + golpeSector[e.sector] + propio));
  }

  if (f.esFinDeMes) sucesos.push(...mesBolsa(mundo, bolsa, f, az, tuyas));
  if (f.esFinDeTrimestre) {
    const r = trimestreBolsa(mundo, bolsa, f, az, tuyas);
    sucesos.push(...r.sucesos);
    dividendos.push(...r.dividendos);
  }

  // Índices: lo que se movieron sus empresas, pesadas por lo que valían al empezar la semana.
  for (const i of bolsa.indices) {
    let peso = 0;
    let mov = 0;
    for (const e of activas) {
      if ((i.pais && e.pais !== i.pais) || (i.sector && e.sector !== i.sector)) continue;
      const c = capAntes.get(e.id) ?? 0;
      peso += c;
      mov += c * (e.precio / e.precioSemanaAnterior - 1);
    }
    if (peso > 0) i.valor = Math.max(1, i.valor * (1 + mov / peso));
    agregarPunto(i.historial, f.semanaAbsoluta, i.valor, f.esFinDeMes);
  }
  for (const e of bolsa.empresas) if (e.estado === 'cotiza') agregarPunto(e.historial, f.semanaAbsoluta, e.precio, f.esFinDeMes);
  return { sucesos, dividendos };
}

/** Fin de mes: ventas, crecimiento y margen de cada empresa; cosas que les pasan; las que quiebran y las que salen a bolsa. */
function mesBolsa(mundo: EstadoMundo, bolsa: EstadoBolsa, f: Fecha, az: EstadoAzar, tuyas: Set<string>): Suceso[] {
  const sucesos: Suceso[] = [];
  for (const e of bolsa.empresas) {
    if (e.estado !== 'cotiza') continue;
    // Tu empresa: sus números salen de la empresa de verdad (ver salida.ts) y el split lo decidís vos.
    if (e.empresaId) continue;
    const S = sector(e.sector);
    const ep = mundo.paises[e.pais];
    const inflacion = Math.pow(1 + ep.inflacionAnual, 1 / 12) - 1;
    // Lo que crece se va pareciendo al sector con los años; las gigantes crecen menos (ya le venden a casi todos).
    e.crecimientoBase += (S.crecimiento - e.crecimientoBase) * (e.crecimientoBase > S.crecimiento + 0.05 ? 0.012 : 0.004);
    const ventasUSD = e.ventas / 100 / tipoDeCambioDe(mundo, e.pais) / (e.pais === 'US' ? mundo.paises.US.indicePrecios : 1);
    const tamano = Math.max(0, 0.015 * Math.log10(Math.max(1, ventasUSD / 2e9)));
    e.crecimiento = limitar(e.crecimiento + (e.crecimientoBase - tamano - e.crecimiento) * 0.04 + normal(az) * 0.006, -0.3, 0.8);
    const real = e.crecimiento + ep.ciclo * S.ciclo * 0.03;
    e.ventas = redondear(e.ventas * Math.pow(1 + real, 1 / 12) * (1 + inflacion));
    e.deuda = redondear(e.deuda * (1 + inflacion));
    // Las que pierden plata van madurando hacia un margen razonable para el sector; las demás conservan el suyo.
    if (e.margenBase < S.margen * 0.5) e.margenBase += (S.margen * 0.6 - e.margenBase) * 0.01;
    else e.margenBase += (S.margen - e.margenBase) * 0.001;
    e.margen = limitar(e.margen + (e.margenBase + ep.ciclo * S.ciclo * 0.015 - e.margen) * 0.08 + normal(az) * 0.004, -2, 0.6);

    const tuya = tuyas.has(e.id);
    // Cosas que le pasan a una empresa: un escándalo, un gran contrato, el resultado de un ensayo.
    const biotec = e.sector === 'salud' && e.margen < 0;
    if (biotec && sucede(az, 0.03)) {
      const sale = sucede(az, 0.45);
      const mov = sale ? entre(az, 0.4, 1.2) : -entre(az, 0.4, 0.7);
      e.precio *= 1 + mov;
      if (sale) {
        e.crecimiento = Math.min(0.8, e.crecimiento + 0.2);
        e.margenBase = Math.min(S.margen, e.margenBase + 0.3);
      } else {
        e.ventas = redondear(e.ventas * 0.7);
        e.crecimiento *= 0.5;
      }
      sucesos.push({ tipo: tuya ? 'mercado' : 'mundo', titulo: `${e.nombre}: ${sale ? 'su ensayo sale bien' : 'fracasa su ensayo clínico'}`, texto: `La acción ${sale ? 'sube' : 'cae'} ${formatoPorcentaje(Math.abs(mov), 0)} en un día. Así son las biotecnológicas: valen por lo que podría pasar.`, frena: false });
    } else if (sucede(az, 0.0025)) {
      // Empieza a quedar vieja: la competencia le come el negocio durante años.
      e.crecimientoBase -= entre(az, 0.05, 0.12);
      e.margenBase -= entre(az, 0.03, 0.1);
      const mov = -entre(az, 0.15, 0.35);
      e.precio *= 1 + mov;
      if (tuya || e.ventas > ventasGrandes(mundo)) sucesos.push({ tipo: tuya ? 'mercado' : 'mundo', titulo: `${e.nombre} pierde terreno`, texto: `${elegir(az, ['Un competidor nuevo le está sacando los clientes', 'Su producto estrella quedó viejo', 'Perdió la licencia de su negocio principal', 'Sus clientes se pasan a una tecnología nueva'])}. Los analistas creen que va a vender menos por años: la acción cae ${formatoPorcentaje(-mov, 0)}.`, frena: false });
    } else if (sucede(az, 0.004)) {
      const mov = -entre(az, 0.12, 0.3);
      e.precio *= 1 + mov;
      e.margenBase -= 0.015;
      if (tuya || e.ventas > ventasGrandes(mundo)) sucesos.push({ tipo: tuya ? 'mercado' : 'mundo', titulo: `Escándalo en ${e.nombre}`, texto: `${elegir(az, ['Una investigación encontró números inflados en sus balances', 'Una falla en un producto obliga a retirarlo de todas las tiendas', 'Renunció su gerente general en medio de una denuncia', 'Perdió a su cliente más grande'])}. La acción cae ${formatoPorcentaje(-mov, 0)}.`, frena: false });
    } else if (sucede(az, 0.004)) {
      const mov = entre(az, 0.08, 0.2);
      e.precio *= 1 + mov;
      e.crecimiento = Math.min(0.8, e.crecimiento + 0.03);
      if (tuya || e.ventas > ventasGrandes(mundo)) sucesos.push({ tipo: tuya ? 'mercado' : 'mundo', titulo: `${e.nombre} sorprende`, texto: `${elegir(az, ['Ganó un contrato enorme', 'Su producto nuevo se agota en todas partes', 'Anunció que entra en un mercado nuevo', 'Un competidor grande cerró'])}. La acción sube ${formatoPorcentaje(mov, 0)}.`, frena: false });
    }

    // Quiebra: pierde mucha plata y debe más de lo que vale.
    const vf = valorFondo(mundo, e);
    if (e.margen < 0 && e.deuda > vf.valor * 0.6 && sucede(az, 0.04 + Math.max(0, -e.margen) * 0.3)) {
      e.estado = 'quebrada';
      e.semanaFin = f.semanaAbsoluta;
      e.precio = Math.max(0.01, e.precio * 0.02);
      agregarPunto(e.historial, f.semanaAbsoluta, e.precio, true);
      sucesos.push({ tipo: tuya ? 'alerta' : 'mundo', titulo: `Quiebra ${e.nombre}`, texto: `No pudo pagar sus deudas y se presentó en quiebra. Sus acciones dejan de cotizar: los accionistas casi nunca cobran nada${tuya ? ', y eso incluye las tuyas' : ''}.`, frena: tuya });
    }

    // Una acción muy cara se divide (split): más acciones, cada una más barata; no cambia lo que vale.
    const enUSD = e.precio / 100 / tipoDeCambioDe(mundo, e.pais);
    const divide = e.pais === 'US' ? (enUSD > 800 ? 4 : 0) : enUSD > 40 ? 10 : 0;
    if (divide > 0) dividir(e, divide);
  }

  // Salidas a bolsa del mundo: más empresas con los años, y reemplazos de las que quiebran.
  for (const pais of Object.keys(MERCADOS_BOLSA) as PaisId[]) {
    const iniciales = EMPRESAS_PUBLICAS.filter((d) => d.pais === pais).length;
    const cotizan = bolsa.empresas.filter((e) => e.pais === pais && e.estado === 'cotiza').length;
    const prob = cotizan < iniciales ? 0.06 : cotizan < iniciales * 1.6 ? 0.012 * Math.max(0.3, mundo.paises[pais].humorInversor) : 0;
    if (sucede(az, prob)) {
      const nueva = nuevaEmpresa(mundo, bolsa, pais, f.semanaAbsoluta, az);
      bolsa.empresas.push(nueva);
      sucesos.push({ tipo: 'mundo', titulo: `${nueva.nombre} sale a la ${MERCADOS_BOLSA[pais].nombre}`, texto: `${nueva.descripcion} Empieza a cotizar a ${formatoMoneda(redondear(nueva.precio), PAISES[pais].moneda, true)} por acción.`, frena: false });
    }
  }
  // Las quebradas hace años ya no se muestran.
  bolsa.empresas = bolsa.empresas.filter((e) => e.estado === 'cotiza' || tuyas.has(e.id) || e.empresaId || f.semanaAbsoluta - (e.semanaFin ?? 0) < 520);
  return sucesos;
}

/** Fin de trimestre: cada empresa presenta sus resultados y reparte dividendos. */
function trimestreBolsa(mundo: EstadoMundo, bolsa: EstadoBolsa, f: Fecha, az: EstadoAzar, tuyas: Set<string>): { sucesos: Suceso[]; dividendos: { empresaId: string; porAccion: number }[] } {
  const sucesos: Suceso[] = [];
  const dividendos: { empresaId: string; porAccion: number }[] = [];
  for (const e of bolsa.empresas) {
    if (e.estado !== 'cotiza' || e.empresaId) continue;
    const moneda = PAISES[e.pais].moneda;
    // El trimestre real sale un poco distinto de lo que venía mostrando.
    const margen = e.margen + normal(az) * 0.012;
    const ganancia = redondear((e.ventas * margen) / 4);
    const esperado = e.esperado;
    const escala = Math.max(Math.abs(esperado), (e.ventas / 4) * 0.01);
    const sorpresa = limitar((ganancia - esperado) / escala, -2, 2);
    const mov = limitar(sorpresa * 0.06, -0.2, 0.2);
    e.precio *= 1 + mov;
    e.margen = limitar(e.margen + (margen - e.margen) * 0.3, -2, 0.6);
    e.ultimoResultado = { semana: f.semanaAbsoluta, ganancia, esperado, ventas: redondear(e.ventas / 4), movimiento: mov };
    const ep = mundo.paises[e.pais];
    e.esperado = redondear((e.ventas * e.margen * Math.pow(1 + e.crecimiento, 0.25) * Math.pow(1 + ep.inflacionAnual, 0.25)) / 4);
    if (tuyas.has(e.id) || Math.abs(mov) >= 0.12) {
      const bien = ganancia >= esperado;
      sucesos.push({
        tipo: tuyas.has(e.id) ? 'mercado' : 'mundo',
        titulo: `${e.nombre} ${bien ? 'supera' : 'no llega a'} lo que esperaba el mercado`,
        texto: `${ganancia >= 0 ? 'Ganó' : 'Perdió'} ${formatoMoneda(Math.abs(ganancia), moneda)} en el trimestre; los analistas esperaban ${esperado >= 0 ? 'una ganancia' : 'una pérdida'} de ${formatoMoneda(Math.abs(esperado), moneda)}. La acción ${mov >= 0 ? 'sube' : 'cae'} ${formatoPorcentaje(Math.abs(mov), 1)}.`,
        frena: false,
      });
    }
    // Dividendos: una parte de la ganancia, si la hubo. El precio baja lo que se repartió.
    const porAccion = ganancia > 0 ? (ganancia * e.reparto) / e.acciones : 0;
    e.dividendos = [...e.dividendos, porAccion].slice(-4);
    if (porAccion > 0) {
      e.precio = Math.max(0.01, e.precio - porAccion);
      dividendos.push({ empresaId: e.id, porAccion });
    }
  }
  return { sucesos, dividendos };
}

function nuevaEmpresa(mundo: EstadoMundo, bolsa: EstadoBolsa, pais: PaisId, semana: number, az: EstadoAzar): EmpresaPublica {
  const S = elegir(az, SECTORES_BOLSA);
  const rubros = (Object.keys(RUBROS) as RubroId[]).filter((r) => S.familias.includes(RUBROS[r].familia));
  const rubro = elegir(az, rubros);
  const N = NOMBRES_BOLSA[pais];
  let nombre = '';
  for (let i = 0; i < 20; i++) {
    const a = elegir(az, N.primeros);
    const b = elegir(az, N.segundos[S.id]);
    nombre = pais === 'AR' ? `${b} ${a}` : `${a} ${b}`;
    if (!bolsa.empresas.some((e) => e.nombre === nombre)) break;
  }
  const letras = nombre.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ ]/g, '').split(' ').filter((x) => x.length > 1);
  let ticker = (letras.map((x) => x[0]).join('') + letras[letras.length - 1].slice(1)).normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 4);
  while (bolsa.empresas.some((e) => e.ticker === ticker)) ticker = ticker.slice(0, 3) + String.fromCharCode(65 + Math.floor(entre(az, 0, 26)));
  const tc = tipoDeCambioDe(mundo, pais);
  const ventas = redondear(entre(az, pais === 'AR' ? 50 : 500, pais === 'AR' ? 600 : 8_000) * 1_000_000 * 100 * tc * (pais === 'AR' ? 1 : mundo.paises.US.indicePrecios));
  // Las que salen a bolsa suelen crecer más que el promedio (por eso salen).
  const crecimiento = S.crecimiento + entre(az, 0.03, 0.25);
  const margen = sucede(az, 0.3) ? -entre(az, 0.02, 0.15) : S.margen * entre(az, 0.5, 1.2);
  const base = { pais, sector: S.id, ventas, margen, crecimiento, deuda: redondear(ventas * entre(az, 0, 0.6)), acciones: 1 };
  const v = valorFondo(mundo, base, false);
  const precio = entre(az, pais === 'AR' ? 1 : 15, pais === 'AR' ? 6 : 60) * 100 * tc;
  const acciones = Math.max(1_000_000, Math.round(v.valor / precio));
  const SEC = S.nombre.toLowerCase();
  const e: EmpresaPublica = {
    id: `bp${semana}-${ticker}`,
    nombre,
    ticker,
    pais,
    sector: S.id,
    rubro,
    descripcion: `Empresa de ${RUBROS[rubro].nombre.toLowerCase()} (${SEC}) que creció rápido y busca plata en la bolsa para seguir creciendo.`,
    estado: 'cotiza',
    semanaListada: semana,
    acciones,
    // El primer día suele subir.
    precio: precio * (1 + entre(az, -0.05, 0.3)),
    ventas,
    crecimiento,
    crecimientoBase: crecimiento,
    margen,
    margenBase: margen,
    deuda: base.deuda,
    reparto: margen > 0 ? entre(az, 0, 0.3) : 0,
    esperado: redondear((ventas * margen) / 4),
    ultimoResultado: null,
    dividendos: [],
    historial: [],
    precioSemanaAnterior: precio,
  };
  agregarPunto(e.historial, semana, e.precio, true);
  return e;
}

// ---------------- Ayudas ----------------

/** Pesos (o dólares) por dólar de hoy. */
export function tipoDeCambioDe(mundo: EstadoMundo, pais: PaisId): number {
  return mundo.paises[pais].tipoDeCambio;
}

/** Lo que vale toda la empresa en la bolsa (moneda del país). */
export function capitalizacion(e: EmpresaPublica): Centavos {
  return redondear(e.precio * e.acciones);
}

function capEnUSD(mundo: EstadoMundo, e: EmpresaPublica): number {
  return (e.precio * e.acciones) / tipoDeCambioDe(mundo, e.pais);
}

/** Umbral de ventas para que las noticias de una empresa que no es tuya salgan en los diarios. */
function ventasGrandes(mundo: EstadoMundo): number {
  return 20_000_000_000 * 100 * mundo.paises.US.indicePrecios;
}

export function dividir(e: EmpresaPublica, factor: number): void {
  e.acciones *= factor;
  e.precio /= factor;
  e.precioSemanaAnterior /= factor;
  e.dividendos = e.dividendos.map((d) => d / factor);
  for (let i = 1; i < e.historial.length; i += 3) e.historial[i] /= factor;
  e.splits = [...(e.splits ?? []), factor];
}

/** Suma un punto al gráfico: semanal los últimos dos años; antes, uno por mes. */
export function agregarPunto(h: HistorialPrecio, semana: number, valor: number, finDeMes: boolean): void {
  h.push(semana, Math.round(valor * 100) / 100, finDeMes ? 1 : 0);
  const corte = semana - SEMANAS_DETALLE;
  // Los puntos semanales viejos se pasan a uno por mes una vez por trimestre (hacerlo cada semana era lentísimo).
  if (semana % 13 === 0 && h.length > 3 * (SEMANAS_DETALLE + 8) && h[0] < corte) {
    const res: number[] = [];
    for (let i = 0; i < h.length; i += 3) if (h[i] >= corte || h[i + 2]) res.push(h[i], h[i + 1], h[i + 2]);
    h.splice(0, h.length, ...res.slice(-3 * MAX_PUNTOS));
  }
}

/** Los puntos del historial desde una semana (para los gráficos). */
export function puntos(h: HistorialPrecio, desde = -Infinity): PuntoPrecio[] {
  const res: PuntoPrecio[] = [];
  for (let i = 0; i < h.length; i += 3) if (h[i] >= desde) res.push(h[i + 2] ? { s: h[i], v: h[i + 1], m: 1 } : { s: h[i], v: h[i + 1] });
  return res;
}

/** El último valor del historial. */
export function ultimoValor(h: HistorialPrecio): number {
  return h.length >= 3 ? h[h.length - 2] : 0;
}

/** Variación del precio en las últimas n semanas, contadas desde el último punto (con lo que haya). */
export function variacion(h: HistorialPrecio, _semanaActual: number, semanas: number): number | null {
  if (h.length < 6) return null;
  const objetivo = h[h.length - 3] - semanas;
  let ref = -1;
  for (let i = 0; i < h.length; i += 3) {
    if (h[i] <= objetivo) ref = h[i + 1];
    else break;
  }
  if (ref <= 0) return null;
  return ultimoValor(h) / ref - 1;
}

/** Ganancia por acción de los últimos doce meses (a ritmo de hoy) y precio sobre ganancia. */
export function ratios(e: EmpresaPublica): { gananciaAnual: Centavos; porAccion: number; pe: number | null; rendimientoDividendo: number } {
  const gananciaAnual = redondear(e.ventas * e.margen);
  const porAccion = gananciaAnual / e.acciones;
  const div = e.dividendos.reduce((s, x) => s + x, 0);
  return { gananciaAnual, porAccion, pe: porAccion > 0 ? e.precio / porAccion : null, rendimientoDividendo: e.precio > 0 ? div / e.precio : 0 };
}
