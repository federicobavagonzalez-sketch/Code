// Todos los eventos del juego, en un solo lugar.

import type { DatosEvento } from '../tipos';
import { EVENTOS_EMPRESA } from './empresa';
import { EVENTOS_GASTRONOMIA } from './gastronomia';
import { EVENTOS_HOGAR } from './hogar';
import { EVENTOS_SOFTWARE } from './software';

export const EVENTOS: DatosEvento[] = [...EVENTOS_EMPRESA, ...EVENTOS_SOFTWARE, ...EVENTOS_HOGAR, ...EVENTOS_GASTRONOMIA];
