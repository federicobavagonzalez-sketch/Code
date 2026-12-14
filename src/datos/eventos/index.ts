// Todos los eventos del juego, en un solo lugar.

import type { DatosEvento } from '../tipos';
import { EVENTOS_EMPRESA } from './empresa';
import { EVENTOS_GASTRONOMIA } from './gastronomia';
import { EVENTOS_HARDWARE } from './hardware';
import { EVENTOS_HOGAR } from './hogar';
import { EVENTOS_INDUSTRIA } from './industria';
import { EVENTOS_INMOBILIARIA } from './inmobiliaria';
import { EVENTOS_ALARMAS } from './alarmas';
import { EVENTOS_BIOTEC } from './biotec';
import { EVENTOS_APP } from './app';
import { EVENTOS_COMIDA_RAPIDA } from './comida-rapida';
import { EVENTOS_COMERCIO } from './comercio';
import { EVENTOS_LICENCIAS } from './licencias';
import { EVENTOS_ONLINE } from './online';
import { EVENTOS_FINTECH } from './fintech';
import { EVENTOS_PLATAFORMAS } from './plataformas';
import { EVENTOS_SALUD } from './salud';
import { EVENTOS_SERVICIOS } from './servicios';
import { EVENTOS_SOFTWARE } from './software';
import { EVENTOS_TURISMO } from './turismo';
import { EVENTOS_EDUCACION } from './educacion';
import { EVENTOS_LOGISTICA } from './logistica';
import { EVENTOS_MEDIOS } from './medios';
import { EVENTOS_ENERGIA } from './energia';

export const EVENTOS: DatosEvento[] = [...EVENTOS_EMPRESA, ...EVENTOS_SOFTWARE, ...EVENTOS_LICENCIAS, ...EVENTOS_APP, ...EVENTOS_HOGAR, ...EVENTOS_ALARMAS, ...EVENTOS_GASTRONOMIA, ...EVENTOS_COMIDA_RAPIDA, ...EVENTOS_COMERCIO, ...EVENTOS_ONLINE, ...EVENTOS_INDUSTRIA, ...EVENTOS_BIOTEC, ...EVENTOS_SERVICIOS, ...EVENTOS_SALUD, ...EVENTOS_FINTECH, ...EVENTOS_PLATAFORMAS, ...EVENTOS_HARDWARE, ...EVENTOS_INMOBILIARIA, ...EVENTOS_TURISMO, ...EVENTOS_EDUCACION, ...EVENTOS_LOGISTICA, ...EVENTOS_MEDIOS, ...EVENTOS_ENERGIA];
