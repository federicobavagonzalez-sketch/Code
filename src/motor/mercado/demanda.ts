// Motor de mercado compartido: quién se lleva cada cliente (modelo de atracción) y cómo
// reaccionan los competidores simulados.

import { limitar, nuevoId } from '../contexto';
import { elegir, entre, normal, sucede, type EstadoAzar } from '../nucleo/azar';
import { formatoNumero, formatoPorcentaje } from '../nucleo/dinero';
import type { Competidor, EstadoPartida, Mercado, Personalidad, Suceso } from '../tipos';

export interface Oferta {
  calidad: number; // 0..100
  precioRelativo: number; // precio / precio de referencia del segmento
  conocimiento: number; // 0..1: qué parte de los compradores la considera
  resenas?: number; // 1..5
}

/**
 * Atractivo de una oferta: conocimiento × e^(calidad) × e^(reseñas) × precio^elasticidad.
 * Una calidad 25 puntos mejor multiplica el atractivo por ~3; un precio 10% más alto lo baja
 * según la sensibilidad al precio del segmento.
 */
export function atractivo(o: Oferta, elasticidad: number, pesoCalidad = 1.1): number {
  const cal = Math.exp((pesoCalidad * (o.calidad - 50)) / 25);
  const res = o.resenas !== undefined ? Math.exp(0.6 * (o.resenas - 3.8)) : 1;
  const precio = Math.pow(Math.max(0.05, o.precioRelativo), elasticidad);
  return Math.max(0, o.conocimiento) * cal * res * precio;
}

/** Reparte compradores entre ofertas; el resto elige "no comprar" (o una alternativa no modelada). */
export function repartirCompradores(atractivos: number[], atractivoNoComprar: number): { partes: number[]; noCompra: number } {
  const total = atractivos.reduce((s, a) => s + a, 0) + Math.max(0, atractivoNoComprar);
  if (total <= 0) return { partes: atractivos.map(() => 0), noCompra: 1 };
  return { partes: atractivos.map((a) => a / total), noCompra: atractivoNoComprar / total };
}

const PERFILES: Record<Personalidad, { precio: [number, number]; calidad: number; margen: number; marketing: number; texto: string }> = {
  barato: { precio: [0.72, 0.88], calidad: -10, margen: 0.07, marketing: 0.9, texto: 'compite por precio' },
  premium: { precio: [1.2, 1.45], calidad: 14, margen: 0.16, marketing: 1.0, texto: 'apunta a la calidad' },
  copion: { precio: [0.9, 1.05], calidad: -3, margen: 0.1, marketing: 0.8, texto: 'copia a quien le va bien' },
  quemador: { precio: [0.6, 0.8], calidad: 2, margen: -0.3, marketing: 2.2, texto: 'quema plata de inversores para quedarse con el mercado' },
  establecido: { precio: [0.95, 1.12], calidad: 4, margen: 0.12, marketing: 1.1, texto: 'es el de siempre' },
};

export function descripcionPersonalidad(p: Personalidad): string {
  return PERFILES[p].texto;
}

export function crearCompetidor(
  p: EstadoPartida,
  az: EstadoAzar,
  nombre: string,
  personalidad: Personalidad,
  calidadBase: number,
  capacidad: number,
  cajaUSD: number,
): Competidor {
  const perfil = PERFILES[personalidad];
  return {
    id: nuevoId(p, 'k'),
    nombre,
    personalidad,
    precio: entre(az, perfil.precio[0], perfil.precio[1]),
    calidad: limitar(calidadBase + perfil.calidad + normal(az) * 5, 15, 95),
    conocimiento: limitar(entre(az, 0.12, 0.45) * perfil.marketing, 0.03, 0.85),
    capacidad,
    participacion: 0,
    ventasSemana: 0,
    cajaUSD: personalidad === 'quemador' ? cajaUSD * 6 : cajaUSD,
    margen: perfil.margen,
    estado: 'activo',
    semanaEntrada: p.semana,
  };
}

export function crearMercado(
  p: EstadoPartida,
  az: EstadoAzar,
  nombre: string,
  nombres: string[],
  cantidad: number,
  rangoCalidad: [number, number],
  capacidad: number,
  cajaUSD: number,
  ciudadId?: string,
): Mercado {
  const personalidades: Personalidad[] = ['establecido', 'barato', 'premium', 'copion', 'establecido', 'barato', 'quemador', 'premium'];
  const disponibles = [...nombres];
  const competidores: Competidor[] = [];
  for (let i = 0; i < cantidad; i++) {
    const idx = Math.floor(entre(az, 0, disponibles.length));
    const nombreC = disponibles.splice(Math.min(idx, disponibles.length - 1), 1)[0] ?? `Competidor ${i + 1}`;
    const pers = personalidades[i % personalidades.length];
    competidores.push(crearCompetidor(p, az, nombreC, pers, entre(az, rangoCalidad[0], rangoCalidad[1]), capacidad * entre(az, 0.6, 1.6), cajaUSD * entre(az, 0.5, 2)));
  }
  return { id: nuevoId(p, 'm'), nombre, ciudadId, competidores, participacion: 0 };
}

export function competidoresActivos(m: Mercado): Competidor[] {
  return m.competidores.filter((c) => c.estado === 'activo');
}

export interface DatosJugadorMercado {
  precioRelativo: number;
  calidad: number;
  participacion: number;
  participacionHaceUnAnio: number;
  /** Margen típico del rubro para estimar las ganancias de los competidores. */
  ventasSemanaUSDReferencia: number;
}

/**
 * Reacción mensual de los competidores: precios, calidad, marketing, caja, quiebras y entradas.
 * Cada personalidad sigue sus propias reglas.
 */
export function mesCompetidores(
  p: EstadoPartida,
  m: Mercado,
  jug: DatosJugadorMercado,
  az: EstadoAzar,
  nombresDisponibles: string[],
  rangoCalidad: [number, number],
  capacidadTipica: number,
  cajaTipicaUSD: number,
): Suceso[] {
  const sucesos: Suceso[] = [];
  const creceJugador = jug.participacion - jug.participacionHaceUnAnio;
  for (const c of competidoresActivos(m)) {
    const perfil = PERFILES[c.personalidad];
    // Precio.
    switch (c.personalidad) {
      case 'barato':
        if (jug.precioRelativo < c.precio * 1.05 && creceJugador > 0.01) c.precio *= 0.97;
        else c.precio += (perfil.precio[0] - c.precio) * 0.1;
        break;
      case 'premium':
        c.precio += ((perfil.precio[0] + perfil.precio[1]) / 2 - c.precio) * 0.08;
        c.calidad += 0.25;
        break;
      case 'copion':
        if (jug.participacion > c.participacion) {
          c.precio += (jug.precioRelativo * 0.97 - c.precio) * 0.25;
          c.calidad += (jug.calidad - 3 - c.calidad) * 0.08;
        }
        break;
      case 'quemador':
        if (c.cajaUSD < cajaTipicaUSD * 0.5) {
          // Se le acaba la plata: sube precios para dejar de perder.
          c.precio += (1.0 - c.precio) * 0.25;
          c.margen += (0.05 - c.margen) * 0.25;
          if (c.margen > 0) {
            c.personalidad = 'establecido';
            sucesos.push({ tipo: 'competencia', titulo: `${c.nombre} deja de regalar`, texto: 'Se le terminó la plata de los inversores y sube los precios. Se acabó la guerra de precios.', frena: false });
          }
        } else c.conocimiento = Math.min(0.9, c.conocimiento + 0.01);
        break;
      case 'establecido':
        if (creceJugador > 0.03 && jug.precioRelativo < c.precio) c.precio *= 0.985;
        else c.precio += (1.03 - c.precio) * 0.05;
        break;
    }
    c.precio = limitar(c.precio * (1 + normal(az) * 0.01), 0.45, 2.2);
    c.calidad = limitar(c.calidad + normal(az) * 0.6 + 0.08, 10, 98);
    c.conocimiento = limitar(c.conocimiento + (0.35 * perfil.marketing - c.conocimiento) * 0.02 + normal(az) * 0.004, 0.02, 0.95);
    // Caja: ventas × margen (el margen baja si el precio está por debajo de su precio "sano").
    const ventasUSD = jug.ventasSemanaUSDReferencia * (c.ventasSemana > 0 ? c.ventasSemana : 0) * c.precio * 4.33;
    const margenReal = c.margen + (c.precio - 1) * 0.45;
    c.cajaUSD += ventasUSD * margenReal - cajaTipicaUSD * 0.004;
    if (c.cajaUSD < 0) {
      c.estado = 'cerrado';
      sucesos.push({
        tipo: 'competencia',
        titulo: `Cierra ${c.nombre}`,
        texto: `Tu competidor ${c.nombre}, que ${descripcionPersonalidad(c.personalidad)}, se quedó sin caja y cerró. Sus clientes buscan dónde ir.`,
        frena: false,
      });
    }
  }
  // Entra un competidor nuevo si el mercado es atractivo (o si quedaron pocos).
  const activos = competidoresActivos(m).length;
  const probEntrada = 0.012 + (activos < 3 ? 0.08 : 0) + Math.max(0, creceJugador) * 0.3;
  if (sucede(az, probEntrada) && nombresDisponibles.length > 0) {
    const usados = new Set(m.competidores.map((c) => c.nombre));
    const libres = nombresDisponibles.filter((n) => !usados.has(n));
    const nombre = libres.length > 0 ? elegir(az, libres) : `${elegir(az, nombresDisponibles)} II`;
    const pers = elegir<Personalidad>(az, ['barato', 'copion', 'quemador', 'premium', 'establecido']);
    const nuevo = crearCompetidor(p, az, nombre, pers, entre(az, rangoCalidad[0], rangoCalidad[1]), capacidadTipica, cajaTipicaUSD);
    nuevo.conocimiento *= 0.4;
    m.competidores.push(nuevo);
    sucesos.push({
      tipo: 'competencia',
      titulo: `Nuevo competidor: ${nombre}`,
      texto: `Abre ${nombre}, que ${descripcionPersonalidad(pers)}. ${pers === 'quemador' ? 'Viene con mucha plata de inversores: esperá precios muy bajos un tiempo.' : ''}`,
      frena: false,
    });
  }
  // Limpieza: no guardamos para siempre a los cerrados.
  if (m.competidores.length > 14) m.competidores = m.competidores.filter((c) => c.estado === 'activo' || c.semanaEntrada > p.semana - 52);
  return sucesos;
}

export function textoParticipacion(nombre: string, parte: number): string {
  return `${nombre}: ${formatoPorcentaje(parte)} (${formatoNumero(parte * 100, 1)} de cada 100 compradores)`;
}
