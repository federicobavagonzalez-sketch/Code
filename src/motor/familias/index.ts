// Registro de familias: de cada empresa se obtiene el módulo que maneja su operación.

import type { Empresa, FamiliaId } from '../tipos';
import type { ModuloFamilia } from './familia';
import { FAMILIA_GASTRONOMIA } from './gastronomia';
import { FAMILIA_HOGAR } from './hogar';
import { FAMILIA_SOFTWARE } from './software';

export const FAMILIAS: Record<FamiliaId, ModuloFamilia> = {
  software: FAMILIA_SOFTWARE,
  hogar: FAMILIA_HOGAR,
  gastronomia: FAMILIA_GASTRONOMIA,
};

export function familiaDe(e: Pick<Empresa, 'familia'>): ModuloFamilia {
  return FAMILIAS[e.familia];
}
