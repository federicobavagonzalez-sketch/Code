// Las decisiones de financiamiento de la Fase 2 (una sola acción con variantes) y lo que pasa
// cada semana: rondas, ofertas, programas, campañas, cambios de sociedad y notas.

import type { EtapaRonda, Instrumento } from '../../datos/tipos';
import { cambiarGuia, dividirAcciones, emitirEnBolsa, recomprarAcciones, responderActivista, venderEnBolsa } from '../bolsa/cotizada';
import { cancelarSalida, fijarPrecio, iniciarSalida, posponerSalida, presentarProspecto, semanaSalida } from '../bolsa/salida';
import type { Empresa, EstadoPartida, GuiaBolsa, PaisId, ProcesoRonda, Suceso, TipoSalida } from '../tipos';
import { dejarGerencia } from './directorio';
import { cambiarSociedad, iniciarCampania, pedirDeudaVenture, pedirPuente, postularPrograma, semanaFuentes } from './fuentes';
import { aceptarTermSheet, cancelarRonda, contactarInversor, iniciarRonda, negociarTermSheet, rechazarTermSheet, semanaRondas, type PedidoNegociacion, type Resultado } from './rondas';

export type AccionFinanciamiento =
  | { tipo: 'iniciarRonda'; etapa: EtapaRonda; instrumento: Instrumento; monto: number; presentacion: ProcesoRonda['presentacion']; inversores?: string[] }
  | { tipo: 'contactarInversor'; inversorId: string }
  | { tipo: 'cancelarRonda' }
  | { tipo: 'negociar'; termSheetId: string; pedido: PedidoNegociacion }
  | { tipo: 'aceptar'; termSheetId: string }
  | { tipo: 'rechazar'; termSheetId: string }
  | { tipo: 'deudaVenture'; monto: number }
  | { tipo: 'postular'; programaId: string }
  | { tipo: 'crowdfunding'; plataformaId: string; meta: number; fraccion: number }
  | { tipo: 'puente'; monto: number }
  | { tipo: 'sociedad'; sociedad: string; delaware: boolean }
  | { tipo: 'dejarGerencia' }
  | { tipo: 'salidaIniciar'; salida: TipoSalida; pais: PaisId }
  | { tipo: 'salidaPresentar'; bancoId?: string; fraccionNueva?: number; fraccionFundador?: number; spacId?: string; votoMultiple?: boolean }
  | { tipo: 'salidaPrecio'; precio: number }
  | { tipo: 'salidaPosponer' }
  | { tipo: 'salidaCancelar' }
  | { tipo: 'bolsaVender'; parte: number }
  | { tipo: 'bolsaRecompra'; monto: number }
  | { tipo: 'bolsaEmitir'; fraccion: number }
  | { tipo: 'bolsaSplit'; factor: number }
  | { tipo: 'bolsaGuia'; guia: GuiaBolsa }
  | { tipo: 'bolsaActivista'; respuesta: 'aceptar' | 'pelear' };

export function accionFinanciamiento(p: EstadoPartida, e: Empresa, a: AccionFinanciamiento): Resultado & { sucesos?: Suceso[] } {
  switch (a?.tipo) {
    case 'iniciarRonda':
      return iniciarRonda(p, e, { etapa: a.etapa, instrumento: a.instrumento, monto: a.monto, presentacion: a.presentacion, inversores: a.inversores });
    case 'contactarInversor':
      return contactarInversor(p, e, a.inversorId);
    case 'cancelarRonda':
      return cancelarRonda(p, e);
    case 'negociar':
      return negociarTermSheet(p, e, a.termSheetId, a.pedido ?? {});
    case 'aceptar':
      return aceptarTermSheet(p, e, a.termSheetId);
    case 'rechazar':
      return rechazarTermSheet(p, e, a.termSheetId);
    case 'deudaVenture':
      return pedirDeudaVenture(p, e, a.monto);
    case 'postular':
      return postularPrograma(p, e, a.programaId);
    case 'crowdfunding':
      return iniciarCampania(p, e, a.plataformaId, a.meta, a.fraccion);
    case 'puente':
      return pedirPuente(p, e, a.monto);
    case 'sociedad':
      return cambiarSociedad(p, e, a.sociedad, !!a.delaware);
    case 'dejarGerencia':
      return dejarGerencia(p, e);
    case 'salidaIniciar':
      return iniciarSalida(p, e, a.salida, a.pais);
    case 'salidaPresentar':
      return presentarProspecto(p, e, a);
    case 'salidaPrecio':
      return fijarPrecio(p, e, Number(a.precio));
    case 'salidaPosponer':
      return posponerSalida(p, e);
    case 'salidaCancelar':
      return cancelarSalida(p, e);
    case 'bolsaVender':
      return venderEnBolsa(p, e, Number(a.parte));
    case 'bolsaRecompra':
      return recomprarAcciones(p, e, Number(a.monto));
    case 'bolsaEmitir':
      return emitirEnBolsa(p, e, Number(a.fraccion));
    case 'bolsaSplit':
      return dividirAcciones(p, e, Number(a.factor));
    case 'bolsaGuia':
      return cambiarGuia(p, e, a.guia);
    case 'bolsaActivista':
      return responderActivista(p, e, a.respuesta === 'pelear' ? 'pelear' : 'aceptar');
  }
  return { ok: false, mensaje: 'Decisión de financiamiento desconocida.' };
}

/** Todo lo de financiamiento que pasa en una semana. */
export function semanaFinanciamiento(p: EstadoPartida, e: Empresa): Suceso[] {
  return [...semanaRondas(p, e), ...semanaFuentes(p, e), ...semanaSalida(p, e)];
}
