// Ayudas para leer datos y convertir montos según el país y la inflación.

import { PAISES } from '../datos/paises';
import { RUBRO_A_MEDIDA } from '../datos/rubros/a-medida';
import { RUBRO_AGENCIA } from '../datos/rubros/agencia';
import { RUBRO_ALARMAS } from '../datos/rubros/alarmas';
import { RUBRO_CONSULTORA } from '../datos/rubros/consultora';
import { RUBRO_CENTRO_MEDICO } from '../datos/rubros/centro-medico';
import { RUBRO_LABORATORIO } from '../datos/rubros/laboratorio';
import { RUBRO_FINANCIERA } from '../datos/rubros/financiera';
import { RUBRO_PAGOS } from '../datos/rubros/pagos';
import { RUBRO_BANCO } from '../datos/rubros/banco';
import { RUBRO_COMPRAVENTA } from '../datos/rubros/compraventa';
import { RUBRO_DELIVERY } from '../datos/rubros/delivery';
import { RUBRO_COMPUTADORAS } from '../datos/rubros/computadoras';
import { RUBRO_ELECTRONICA } from '../datos/rubros/electronica';
import { RUBRO_DESARROLLADORA } from '../datos/rubros/desarrolladora';
import { RUBRO_CONSTRUCTORA } from '../datos/rubros/constructora';
import { RUBRO_APP } from '../datos/rubros/app';
import { RUBRO_CLIMATIZACION } from '../datos/rubros/climatizacion';
import { RUBRO_COMIDA_RAPIDA } from '../datos/rubros/comida-rapida';
import { RUBRO_ELECTRODOMESTICOS } from '../datos/rubros/electrodomesticos';
import { RUBRO_INDUMENTARIA } from '../datos/rubros/indumentaria';
import { RUBRO_LICENCIAS } from '../datos/rubros/licencias';
import { RUBRO_DISPOSITIVOS } from '../datos/rubros/dispositivos';
import { RUBRO_MEDICAMENTOS } from '../datos/rubros/medicamentos';
import { RUBRO_MARCA_ONLINE } from '../datos/rubros/marca-online';
import { RUBRO_RESTAURANTE } from '../datos/rubros/restaurante';
import { RUBRO_ROPA } from '../datos/rubros/ropa';
import { RUBRO_SAAS } from '../datos/rubros/saas';
import { RUBRO_SUPERMERCADO } from '../datos/rubros/supermercado';
import { RUBRO_HOTEL } from '../datos/rubros/hotel';
import { RUBRO_AGENCIA_VIAJES } from '../datos/rubros/agencia-viajes';
import { RUBRO_COLEGIO } from '../datos/rubros/colegio';
import { RUBRO_CURSOS_ONLINE } from '../datos/rubros/cursos-online';
import { RUBRO_CARGAS } from '../datos/rubros/cargas';
import { RUBRO_PAQUETERIA } from '../datos/rubros/paqueteria';
import { RUBRO_AEROLINEA } from '../datos/rubros/aerolinea';
import { RUBRO_VIDEOJUEGOS } from '../datos/rubros/videojuegos';
import { RUBRO_CINE } from '../datos/rubros/cine';
import { RUBRO_NOTICIAS } from '../datos/rubros/noticias';
import { RUBRO_PETROLEO } from '../datos/rubros/petroleo';
import { RUBRO_SOLAR } from '../datos/rubros/solar';
import { RUBRO_BATERIAS } from '../datos/rubros/baterias';
import { RUBRO_VIDEOCLUB } from '../datos/rubros/videoclub';
import { RUBRO_FOTOS } from '../datos/rubros/fotos';
import { RUBRO_CATALOGO } from '../datos/rubros/catalogo';
import type { DatosCiudad, DatosPais, DatosRubroBase, PuestoId, RubroId } from '../datos/tipos';
import { elegir, type EstadoAzar } from './nucleo/azar';
import { fecha, type Fecha } from './nucleo/calendario';
import { centavos, redondear, type Centavos, type MonedaId } from './nucleo/dinero';
import { NOMBRES, PARTES_EMPRESA } from '../datos/nombres';
import type { Empresa, EstadoPais, EstadoPartida, PaisId } from './tipos';

export const RUBROS: Record<RubroId, DatosRubroBase> = {
  saas: RUBRO_SAAS,
  licencias: RUBRO_LICENCIAS,
  app: RUBRO_APP,
  climatizacion: RUBRO_CLIMATIZACION,
  alarmas: RUBRO_ALARMAS,
  restaurante: RUBRO_RESTAURANTE,
  comidaRapida: RUBRO_COMIDA_RAPIDA,
  supermercado: RUBRO_SUPERMERCADO,
  ropa: RUBRO_ROPA,
  marcaOnline: RUBRO_MARCA_ONLINE,
  electrodomesticos: RUBRO_ELECTRODOMESTICOS,
  indumentaria: RUBRO_INDUMENTARIA,
  medicamentos: RUBRO_MEDICAMENTOS,
  dispositivos: RUBRO_DISPOSITIVOS,
  consultora: RUBRO_CONSULTORA,
  agencia: RUBRO_AGENCIA,
  aMedida: RUBRO_A_MEDIDA,
  centroMedico: RUBRO_CENTRO_MEDICO,
  laboratorio: RUBRO_LABORATORIO,
  financiera: RUBRO_FINANCIERA,
  pagos: RUBRO_PAGOS,
  banco: RUBRO_BANCO,
  compraventa: RUBRO_COMPRAVENTA,
  delivery: RUBRO_DELIVERY,
  computadoras: RUBRO_COMPUTADORAS,
  electronica: RUBRO_ELECTRONICA,
  desarrolladora: RUBRO_DESARROLLADORA,
  constructora: RUBRO_CONSTRUCTORA,
  hotel: RUBRO_HOTEL,
  agenciaViajes: RUBRO_AGENCIA_VIAJES,
  colegio: RUBRO_COLEGIO,
  cursosOnline: RUBRO_CURSOS_ONLINE,
  cargas: RUBRO_CARGAS,
  paqueteria: RUBRO_PAQUETERIA,
  aerolinea: RUBRO_AEROLINEA,
  videojuegos: RUBRO_VIDEOJUEGOS,
  cine: RUBRO_CINE,
  noticias: RUBRO_NOTICIAS,
  petroleo: RUBRO_PETROLEO,
  solar: RUBRO_SOLAR,
  baterias: RUBRO_BATERIAS,
  videoclub: RUBRO_VIDEOCLUB,
  fotos: RUBRO_FOTOS,
  catalogo: RUBRO_CATALOGO,
};

export function datosPais(id: PaisId): DatosPais {
  return PAISES[id];
}

export function ciudad(pais: PaisId, ciudadId: string): DatosCiudad {
  const c = PAISES[pais].ciudades.find((x) => x.id === ciudadId);
  if (!c) throw new Error(`Ciudad desconocida: ${ciudadId}`);
  return c;
}

export function fechaDe(p: EstadoPartida): Fecha {
  return fecha(p.semana, p.anioInicio);
}

export function paisDe(p: EstadoPartida, id: PaisId): EstadoPais {
  return p.mundo.paises[id];
}

export function monedaDe(id: PaisId): MonedaId {
  return PAISES[id].moneda;
}

export function nuevoId(p: EstadoPartida, prefijo: string): string {
  p.contador++;
  return `${prefijo}${p.contador}`;
}

/** Monto en moneda local de hoy a partir de un monto en moneda local del año base. */
export function localHoy(p: EstadoPartida, pais: PaisId, montoBase: number): Centavos {
  return centavos(montoBase * p.mundo.paises[pais].indicePrecios);
}

/** Un monto guardado en centavos del año base, llevado a centavos de hoy (por la inflación). */
export function centavosHoy(p: EstadoPartida, pais: PaisId, centavosBase: Centavos): Centavos {
  return Math.round(centavosBase * p.mundo.paises[pais].indicePrecios);
}

export type TipoPrecio = 'servicios' | 'gastronomia' | 'software' | 'alquileres' | 'obras' | 'indumentaria' | 'consumo' | 'salud' | 'turismo' | 'educacion' | 'logistica' | 'medios';

/**
 * Convierte un valor de referencia en dólares de EE. UU. (año base) a moneda local de hoy.
 * Los servicios, la comida, el software y los alquileres siguen los precios locales:
 * en Argentina cuestan menos dólares que en EE. UU.
 */
export function desdeUSD(p: EstadoPartida, pais: PaisId, usd: number, tipo: TipoPrecio): Centavos {
  const d = PAISES[pais];
  const ep = p.mundo.paises[pais];
  // Precio local = dólares × nivel de precios del país × tipo de cambio inicial × inflación acumulada.
  return centavos(usd * d.nivelPrecios[tipo] * d.tipoDeCambio * ep.indicePrecios);
}

/** Un bien importado (por ejemplo, un equipo de aire): se paga al dólar de hoy, con recargos. */
export function importadoUSD(p: EstadoPartida, pais: PaisId, usd: number): Centavos {
  const d = PAISES[pais];
  const ep = p.mundo.paises[pais];
  // Los precios en dólares también tienen algo de inflación propia (la de EE. UU.).
  const inflUSD = p.mundo.paises.US.indicePrecios;
  return centavos(usd * d.recargoImportados * ep.tipoDeCambio * inflUSD);
}

/**
 * Dólares de 2026 a moneda local de hoy, al tipo de cambio de hoy y con la inflación del dólar.
 * Para plata que se mueve en dólares (inversiones, abogados de EE. UU.), no para precios locales.
 */
export function deUSD(p: EstadoPartida, pais: PaisId, usd: number): Centavos {
  return redondear(usd * 100 * p.mundo.paises[pais].tipoDeCambio * p.mundo.paises.US.indicePrecios);
}

/** Pasa centavos de moneda local a dólares (para comparar y valuar). */
export function aUSD(p: EstadoPartida, pais: PaisId, monto: Centavos): number {
  return monto / 100 / p.mundo.paises[pais].tipoDeCambio;
}

/** Sueldo mensual de mercado de un puesto en el país, hoy. */
export function sueldoMercado(p: EstadoPartida, pais: PaisId, puesto: PuestoId): Centavos {
  return localHoy(p, pais, PAISES[pais].sueldos[puesto]);
}

export function empresaPorId(p: EstadoPartida, id: string): Empresa {
  const e = p.empresas.find((x) => x.id === id);
  if (!e) throw new Error(`Empresa desconocida: ${id}`);
  return e;
}

export function empresasActivas(p: EstadoPartida): Empresa[] {
  return p.empresas.filter((e) => e.estado === 'operando');
}

export function nombrePersona(az: EstadoAzar, pais: PaisId): string {
  const n = NOMBRES[pais];
  return `${elegir(az, n.nombres)} ${elegir(az, n.apellidos)}`;
}

export function nombreEmpresaCliente(az: EstadoAzar): string {
  return `${elegir(az, PARTES_EMPRESA.prefijos)} ${elegir(az, PARTES_EMPRESA.nucleos)}`;
}

export function limitar(x: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, x));
}

/** Semanas operando desde la fundación. */
export function antiguedad(p: EstadoPartida, e: Empresa): number {
  return p.semana - e.semanaFundacion;
}
