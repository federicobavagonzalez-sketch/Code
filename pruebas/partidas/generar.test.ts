// Genera las partidas de ejemplo de esta carpeta. No corre con los tests normales:
//   GENERAR_PARTIDAS=1 npx vitest run pruebas/partidas/generar.test.ts
// Rehacerlas solo cuando cambia el formato (y agregar la migración correspondiente). Antes de rehacerlas,
// copiar las viejas a una carpeta con su versión (como partidas/v1) para seguir probando la migración.

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { serializar } from '../../src/guardado/formato';
import { aplicarEnEstado, avanzar } from '../../src/motor/simulacion';
import { decisionesIniciales, partidaCon } from '../ayudas';
import { jugada } from '../motor/ayudas-rondas';

const EJEMPLOS = [
  { archivo: 'saas-argentina-6-meses.json', rubro: 'saas', pais: 'AR', semanas: 26 },
  { archivo: 'climatizacion-argentina-1-anio.json', rubro: 'climatizacion', pais: 'AR', semanas: 52 },
  { archivo: 'restaurante-estados-unidos-9-meses.json', rubro: 'restaurante', pais: 'US', semanas: 39 },
  { archivo: 'supermercado-estados-unidos-6-meses.json', rubro: 'supermercado', pais: 'US', semanas: 26 },
  { archivo: 'ropa-argentina-1-anio.json', rubro: 'ropa', pais: 'AR', semanas: 52 },
  { archivo: 'marca-online-estados-unidos-1-anio.json', rubro: 'marcaOnline', pais: 'US', semanas: 52 },
  { archivo: 'electrodomesticos-estados-unidos-1-anio.json', rubro: 'electrodomesticos', pais: 'US', semanas: 52 },
  { archivo: 'indumentaria-argentina-9-meses.json', rubro: 'indumentaria', pais: 'AR', semanas: 39 },
  { archivo: 'dispositivos-argentina-6-meses.json', rubro: 'dispositivos', pais: 'AR', semanas: 26 },
  { archivo: 'consultora-argentina-1-anio.json', rubro: 'consultora', pais: 'AR', semanas: 52 },
  { archivo: 'agencia-estados-unidos-9-meses.json', rubro: 'agencia', pais: 'US', semanas: 39 },
  { archivo: 'software-a-medida-argentina-1-anio.json', rubro: 'aMedida', pais: 'AR', semanas: 52 },
  { archivo: 'centro-medico-estados-unidos-9-meses.json', rubro: 'centroMedico', pais: 'US', semanas: 39, trasfondo: 'medico' },
  { archivo: 'laboratorio-argentina-1-anio.json', rubro: 'laboratorio', pais: 'AR', semanas: 52, trasfondo: 'medico' },
  { archivo: 'financiera-argentina-1-anio.json', rubro: 'financiera', pais: 'AR', semanas: 52 },
  { archivo: 'pagos-estados-unidos-9-meses.json', rubro: 'pagos', pais: 'US', semanas: 39 },
  { archivo: 'banco-estados-unidos-1-anio.json', rubro: 'banco', pais: 'US', semanas: 52 },
  { archivo: 'compraventa-argentina-1-anio.json', rubro: 'compraventa', pais: 'AR', semanas: 52 },
  { archivo: 'delivery-estados-unidos-9-meses.json', rubro: 'delivery', pais: 'US', semanas: 39 },
  { archivo: 'computadoras-argentina-1-anio.json', rubro: 'computadoras', pais: 'AR', semanas: 52, trasfondo: 'tecnologica' },
  { archivo: 'electronica-estados-unidos-9-meses.json', rubro: 'electronica', pais: 'US', semanas: 39, trasfondo: 'tecnologica' },
  { archivo: 'desarrolladora-argentina-1-anio.json', rubro: 'desarrolladora', pais: 'AR', semanas: 52, trasfondo: 'constructor' },
  { archivo: 'constructora-estados-unidos-9-meses.json', rubro: 'constructora', pais: 'US', semanas: 39, trasfondo: 'constructor' },
  { archivo: 'hotel-estados-unidos-9-meses.json', rubro: 'hotel', pais: 'US', semanas: 39, trasfondo: 'hotelero' },
  { archivo: 'agencia-de-viajes-argentina-1-anio.json', rubro: 'agenciaViajes', pais: 'AR', semanas: 52, trasfondo: 'hotelero' },
  { archivo: 'colegio-argentina-18-meses.json', rubro: 'colegio', pais: 'AR', semanas: 78, trasfondo: 'heredero' },
  { archivo: 'cursos-online-estados-unidos-9-meses.json', rubro: 'cursosOnline', pais: 'US', semanas: 39, trasfondo: 'educador' },
  { archivo: 'cargas-argentina-1-anio.json', rubro: 'cargas', pais: 'AR', semanas: 52, trasfondo: 'transportista' },
  { archivo: 'paqueteria-estados-unidos-9-meses.json', rubro: 'paqueteria', pais: 'US', semanas: 39, trasfondo: 'transportista' },
  { archivo: 'aerolinea-argentina-1-anio.json', rubro: 'aerolinea', pais: 'AR', semanas: 52, trasfondo: 'heredero' },
  { archivo: 'videojuegos-estados-unidos-1-anio.json', rubro: 'videojuegos', pais: 'US', semanas: 52, trasfondo: 'creativo' },
  { archivo: 'cine-argentina-1-anio.json', rubro: 'cine', pais: 'AR', semanas: 52, trasfondo: 'creativo' },
  { archivo: 'noticias-argentina-9-meses.json', rubro: 'noticias', pais: 'AR', semanas: 39, trasfondo: 'creativo' },
  { archivo: 'petroleo-argentina-1-anio.json', rubro: 'petroleo', pais: 'AR', semanas: 52, trasfondo: 'energetico' },
  { archivo: 'solar-estados-unidos-1-anio.json', rubro: 'solar', pais: 'US', semanas: 52, trasfondo: 'energetico' },
  { archivo: 'baterias-estados-unidos-9-meses.json', rubro: 'baterias', pais: 'US', semanas: 39, trasfondo: 'energetico' },
] as const;

it.runIf(process.env.GENERAR_PARTIDAS === '1')('genera las partidas de ejemplo', () => {
  for (const ej of EJEMPLOS) {
    const p = partidaCon(ej.rubro, `ejemplo-${ej.rubro}`, ej.pais, 'trasfondo' in ej ? ej.trasfondo : undefined);
    for (const a of decisionesIniciales(p)) aplicarEnEstado(p, a);
    const final = avanzar(p, ej.semanas, false).estado;
    writeFileSync(join(__dirname, ej.archivo), serializar(final));
  }
  // Una startup de software con inversores: rondas, SAFE, tabla con series y directorio.
  const { p } = jugada('saas', 'US', 'ejemplo-startup', 52 * 3, 'inversores');
  writeFileSync(join(__dirname, 'saas-estados-unidos-con-inversores-3-anios.json'), serializar(p));
  // Una biotecnológica con inversores: candidatos en ensayos, rondas y subsidios.
  const bio = jugada('medicamentos', 'US', 'ejemplo-biotec-3', 52 * 3, 'inversores');
  writeFileSync(join(__dirname, 'medicamentos-estados-unidos-con-inversores-3-anios.json'), serializar(bio.p));
});
