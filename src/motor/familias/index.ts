// Registro de familias: de cada empresa se obtiene el módulo que maneja su operación.
// Dentro de una familia, un rubro puede tener su propio módulo (la app y el software con licencia
// comparten la familia del software, pero funcionan distinto).

import { RUBROS } from '../contexto';
import type { Empresa, FamiliaId, RubroId } from '../tipos';
import type { ModuloFamilia } from './familia';
import { RUBRO_MODULO_ROPA } from './comercio-ropa';
import { RUBRO_MODULO_SUPER } from './comercio-super';
import { FAMILIA_GASTRONOMIA } from './gastronomia';
import { RUBRO_MODULO_RAPIDA } from './gastronomia-rapida';
import { FAMILIA_HOGAR } from './hogar';
import { RUBRO_MODULO_ALARMAS } from './hogar-alarmas';
import { FAMILIA_SOFTWARE } from './software';
import { RUBRO_MODULO_APP } from './software-app';
import { RUBRO_MODULO_LICENCIAS } from './software-licencias';
import { FAMILIA_ONLINE } from './online';
import { FAMILIA_INDUSTRIA } from './industria';
import { FAMILIA_BIOTEC } from './biotec';
import { FAMILIA_SERVICIOS } from './servicios';
import { FAMILIA_SALUD } from './salud';
import { FAMILIA_FINTECH } from './fintech';
import { FAMILIA_PLATAFORMAS } from './plataformas';
import { FAMILIA_HARDWARE } from './hardware';
import { FAMILIA_INMOBILIARIA } from './inmobiliaria';
import { FAMILIA_TURISMO } from './turismo';
import { FAMILIA_EDUCACION } from './educacion';
import { FAMILIA_LOGISTICA } from './logistica';
import { FAMILIA_MEDIOS } from './medios';
import { FAMILIA_ENERGIA } from './energia';
import { RUBRO_MODULO_EPOCA } from './comercio-epoca';
import { RUBRO_MODULO_CATALOGO } from './online-catalogo';

export const FAMILIAS: Record<FamiliaId, ModuloFamilia> = {
  software: FAMILIA_SOFTWARE,
  hogar: FAMILIA_HOGAR,
  gastronomia: FAMILIA_GASTRONOMIA,
  comercio: RUBRO_MODULO_SUPER,
  online: FAMILIA_ONLINE,
  industria: FAMILIA_INDUSTRIA,
  biotec: FAMILIA_BIOTEC,
  servicios: FAMILIA_SERVICIOS,
  salud: FAMILIA_SALUD,
  fintech: FAMILIA_FINTECH,
  plataformas: FAMILIA_PLATAFORMAS,
  hardware: FAMILIA_HARDWARE,
  inmobiliaria: FAMILIA_INMOBILIARIA,
  turismo: FAMILIA_TURISMO,
  educacion: FAMILIA_EDUCACION,
  logistica: FAMILIA_LOGISTICA,
  medios: FAMILIA_MEDIOS,
  energia: FAMILIA_ENERGIA,
};

/** Rubros con un módulo propio dentro de su familia. */
const MODULOS_RUBRO: Partial<Record<RubroId, ModuloFamilia>> = {
  app: RUBRO_MODULO_APP,
  licencias: RUBRO_MODULO_LICENCIAS,
  alarmas: RUBRO_MODULO_ALARMAS,
  comidaRapida: RUBRO_MODULO_RAPIDA,
  ropa: RUBRO_MODULO_ROPA,
  videoclub: RUBRO_MODULO_EPOCA,
  fotos: RUBRO_MODULO_EPOCA,
  catalogo: RUBRO_MODULO_CATALOGO,
};

export function familiaDe(e: Pick<Empresa, 'familia' | 'rubro'>): ModuloFamilia {
  return MODULOS_RUBRO[e.rubro] ?? FAMILIAS[e.familia];
}

/** Los inversores lo miran por sus ingresos recurrentes (ARR), como a una startup de software. */
export function esRecurrente(e: Pick<Empresa, 'rubro'>): boolean {
  return RUBROS[e.rubro].recurrente === true;
}
