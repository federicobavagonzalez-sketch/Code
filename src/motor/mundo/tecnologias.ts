// Tecnologías por época: qué rubros se pueden fundar en cada año, cuánto mercado tienen y las noticias
// cuando llega una tecnología nueva. Empezando hoy (2026) todo vale 1 y nada cambia.

import { ANIO_PRESENTE } from '../../datos/epocas';
import { PAISES } from '../../datos/paises';
import { DECLIVE_RUBRO, MERCADO_EPOCA, RUBRO_EXISTE, TECNOLOGIAS } from '../../datos/tecnologias';
import type { PaisId, RubroId } from '../../datos/tipos';
import type { Fecha } from '../nucleo/calendario';
import type { EstadoPartida, Suceso } from '../tipos';

/** Año actual con decimales (2010,5 = mitad de 2010). */
export function anioActual(p: EstadoPartida): number {
  return p.anioInicio + p.semana / 52;
}

/** Interpola una tabla de puntos [x, valor] (parejo entre dos puntos; fuera de la tabla, el extremo). */
export function interpolar(puntos: [number, number][], x: number): number {
  if (x <= puntos[0][0]) return puntos[0][1];
  for (let i = 0; i < puntos.length - 1; i++) {
    const [a, va] = puntos[i];
    const [b, vb] = puntos[i + 1];
    if (x <= b) return va + ((vb - va) * (x - a)) / Math.max(1e-9, b - a);
  }
  return puntos[puntos.length - 1][1];
}

/** Tamaño del mercado del rubro respecto de hoy (2026 = 1), por la tecnología de la época. */
export function mercadoEpoca(p: EstadoPartida, rubro: RubroId): number {
  const puntos = MERCADO_EPOCA[rubro];
  const anio = anioActual(p);
  if (!puntos || anio >= ANIO_PRESENTE) return 1;
  return interpolar(puntos, anio);
}

/**
 * Rubros de época (videoclub, fotos, catálogo): su mercado en el país respecto de su mejor momento, según
 * los años que pasaron desde que llegó la tecnología que los reemplaza. Para los demás, `mercadoEpoca`.
 */
export function mercadoEpocaPais(p: EstadoPartida, rubro: RubroId, pais: PaisId): number {
  const d = DECLIVE_RUBRO[rubro];
  if (!d) return mercadoEpoca(p, rubro);
  return interpolar(d.puntos, anioActual(p) - anioTecnologia(d.tecnologia, pais));
}

/** Años desde que llegó al país la tecnología que reemplaza al rubro (negativo: todavía no llegó). */
export function aniosDesdeReemplazo(p: EstadoPartida, rubro: RubroId, pais: PaisId): number | null {
  const d = DECLIVE_RUBRO[rubro];
  return d ? anioActual(p) - anioTecnologia(d.tecnologia, pais) : null;
}

/** Si el rubro se puede fundar hoy en la partida; si no, por qué. */
export function rubroDisponible(p: EstadoPartida, rubro: RubroId): { ok: boolean; motivo: string } {
  const x = RUBRO_EXISTE[rubro];
  if (!x) return { ok: true, motivo: '' };
  const anio = Math.floor(anioActual(p));
  const tec = x.tecnologia ? TECNOLOGIAS.find((t) => t.id === x.tecnologia) : undefined;
  if (anio < x.desde) return { ok: false, motivo: `Todavía no existe: llega hacia ${x.desde}${tec ? ` (con ${tec.nombre.toLowerCase()})` : ''}.` };
  if (x.hasta !== undefined && anio >= x.hasta) return { ok: false, motivo: `Ya no existe: desapareció hacia ${x.hasta}.` };
  return { ok: true, motivo: '' };
}

/** Año en que una tecnología llega a un país. */
export function anioTecnologia(id: string, pais: PaisId): number {
  const t = TECNOLOGIAS.find((x) => x.id === id);
  if (!t) return 0;
  return t.anio + (pais === 'AR' ? t.retrasoAR : 0);
}

/** Si la tecnología ya llegó al país. */
export function tecnologiaLlego(p: EstadoPartida, id: string, pais: PaisId): boolean {
  return anioActual(p) >= anioTecnologia(id, pais);
}

/** Noticias de las tecnologías que llegan este año (la primera semana del año, y no al empezar la partida). */
export function noticiasTecnologia(p: EstadoPartida, f: Fecha): Suceso[] {
  if (f.semanaDelAnio !== 0 || p.semana === 0 || f.anio > ANIO_PRESENTE) return [];
  const sucesos: Suceso[] = [];
  for (const t of TECNOLOGIAS) {
    for (const pais of Object.keys(PAISES) as PaisId[]) {
      if (anioTecnologia(t.id, pais) !== f.anio) continue;
      const primero = pais === 'US' || t.retrasoAR === 0;
      if (pais === 'AR' && t.retrasoAR === 0) continue;
      sucesos.push({
        tipo: 'mundo',
        titulo: primero ? t.titulo : `${t.nombre}: llega a la Argentina`,
        texto: primero ? t.texto : `Lo que en EE. UU. empezó hace ${t.retrasoAR} ${t.retrasoAR === 1 ? 'año' : 'años'} ahora se ve acá. ${t.texto}`,
        frena: false,
      });
    }
  }
  return sucesos;
}

/** Rubros que se abren este año (para el diario). */
export function rubrosQueSeAbren(f: Fecha): RubroId[] {
  return (Object.keys(RUBRO_EXISTE) as RubroId[]).filter((r) => RUBRO_EXISTE[r]!.desde === f.anio);
}
