// Contrato que cumple cada familia de rubros. El motor general (simulación, finanzas, equipo,
// marketing) es compartido; cada familia aporta su operación, decisiones, métricas,
// valuación y escena.

import type { Metrica, ValorExplicado } from '../nucleo/explicacion';
import type { EstadoAzar } from '../nucleo/azar';
import type { Centavos } from '../nucleo/dinero';
import type { Empresa, EstadoOperacion, EstadoPartida, FamiliaId, Suceso } from '../tipos';

export interface OpcionesCreacion {
  ciudadId: string;
  nicho?: string;
  ubicacion?: string;
  /** Tamaño del primer local (restaurantes). */
  mesas?: number;
  /** Habitaciones del primer hotel. */
  habitaciones?: number;
  /** Formato del primer local (comida rápida: mostrador, autoservicio para autos o solo delivery). */
  formato?: string;
}

export interface ResultadoAccion {
  ok: boolean;
  mensaje: string;
}

/** Qué dibujar en la escena 2D (no cómo dibujarlo). */
export interface DescripcionEscena {
  familia: FamiliaId;
  /** 0 garaje/cuarto · 1 local chico · 2 oficina/taller · 3 varios pisos/sucursales · 4 sede propia */
  etapa: number;
  lugar: string;
  personas: { rol: string; cantidad: number; ocupacion: number }[];
  vehiculos: number;
  vehiculosAfuera: number;
  actividad: number;
  luces: boolean;
  temporada: 'alta' | 'normal' | 'baja';
  alerta: string | null;
  tablero: { etiqueta: string; valor: string }[];
  extras: Record<string, number>;
}

export interface ModuloFamilia {
  id: FamiliaId;
  crearOperacion(p: EstadoPartida, e: Empresa, az: EstadoAzar, op: OpcionesCreacion): EstadoOperacion;
  /** Inversiones iniciales (equipos, obra, camioneta) al fundar. */
  inversionInicial(p: EstadoPartida, e: Empresa): void;
  semana(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[];
  cierreMes(p: EstadoPartida, e: Empresa, az: EstadoAzar): Suceso[];
  accion(p: EstadoPartida, e: Empresa, accion: Record<string, unknown>, az: EstadoAzar): ResultadoAccion;
  metricas(p: EstadoPartida, e: Empresa): Metrica[];
  valuar(p: EstadoPartida, e: Empresa): ValorExplicado;
  escena(p: EstadoPartida, e: Empresa): DescripcionEscena;
  /** Números del mes que se guardan en la historia (para gráficos). */
  indicadores(p: EstadoPartida, e: Empresa): Record<string, number>;
  /** Ocupación de cada área (1 = justo; más de 1 = sobrecargada). */
  sobrecarga(p: EstadoPartida, e: Empresa): Record<string, number>;
  /** Variables que usan los eventos para decidir si pasan y con qué probabilidad. */
  variables(p: EstadoPartida, e: Empresa): Record<string, number>;
  /** Aplica un efecto propio de la familia pedido por un evento. */
  efectoEvento(p: EstadoPartida, e: Empresa, efecto: string, valor: number, az: EstadoAzar): string | null;
  /** Indemnizaciones si se cierra todo (para la liquidación). */
  costoCierre(p: EstadoPartida, e: Empresa): number;
  /** Cambio de moneda (se le sacan ceros): escala los montos propios de la operación. */
  cambiarMoneda?(e: Empresa, escalar: (monto: number) => number): void;
  /**
   * Rubros que casi no venden sin anuncios: la publicidad por mes que la previsión al fundar supone
   * (por canal; vacío mientras no tenga sentido anunciar) y cómo se cuenta en el texto.
   */
  publicidadArranque?(p: EstadoPartida, e: Empresa): { presupuestos: Record<string, Centavos>; texto: string };
  /** Semanas que simula la previsión al fundar (30 si no dice): las fábricas tardan más en mostrar si les alcanza la caja. */
  semanasPrevision?: number | ((e: Empresa) => number);
  /** La primera venta no alcanza: se cobra semanas después (salud). La previsión falla si la caja se acaba en cualquier momento del horizonte. */
  previsionHastaCobrar?: boolean;
  /** Áreas cuya cantidad de gente la decide la operación (turnos, líneas…): no se cambian a mano. Devuelve el porqué. */
  areaAutomatica?(e: Empresa, area: string): string | null;
  /** Sueldo mínimo de un área (parte del de mercado) y por qué no se puede pagar menos (convenio del gremio…). */
  sueldoMinimoArea?(e: Empresa, area: string): { minimo: number; motivo: string } | null;
  /** Máximo de gente en un área (los científicos que entran en el laboratorio) y por qué. */
  maximoArea?(e: Empresa, area: string): { maximo: number; motivo: string } | null;
}
