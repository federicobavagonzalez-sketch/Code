// Estado de la interfaz: la partida en curso, las decisiones, el avance del tiempo, los avisos,
// el "¿De dónde sale?" y el guardado automático. El motor no sabe nada de esto.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { fechaDe, monedaDe } from '../motor/contexto';
import { aplicarAccion, avanzar as avanzarMotor, textoSemana, type Accion, type ResultadoAccion } from '../motor/simulacion';
import type { Empresa, EstadoPartida, Suceso } from '../motor/tipos';
import type { MonedaId } from '../motor/nucleo/dinero';
import { guardarPartida, nuevoIdGuardado } from '../guardado/almacen';

export type Pantalla = 'resumen' | 'operacion' | 'equipo' | 'ventas' | 'finanzas' | 'financiamiento' | 'bolsa' | 'patrimonio' | 'holding' | 'mercado' | 'startups' | 'ranking' | 'noticias' | 'vos' | 'ajustes';

export interface Aviso {
  id: number;
  texto: string;
  tono: 'ok' | 'error' | 'info' | 'logro';
  pasos?: string[];
}

export interface Explicacion {
  titulo: string;
  valor?: string;
  pasos: string[];
  termino?: string;
}

interface ContextoJuego {
  partida: EstadoPartida;
  empresa: Empresa | null;
  moneda: MonedaId;
  pantalla: Pantalla;
  ir: (p: Pantalla) => void;
  hacer: (a: Accion, silencioso?: boolean) => ResultadoAccion;
  avanzar: (semanas: number) => Promise<void>;
  avanzando: boolean;
  progreso: number;
  avisar: (texto: string, tono?: Aviso['tono'], pasos?: string[]) => void;
  explicar: (e: Explicacion) => void;
  verTermino: (id: string) => void;
  guardar: (nombre?: string, copia?: boolean) => Promise<void>;
  salir: () => void;
  ultimaVista: number;
  marcarNoticiasVistas: () => void;
  idGuardado: string;
  nombreGuardado: string;
}

const Ctx = createContext<ContextoJuego | null>(null);

export function useJuego(): ContextoJuego {
  const c = useContext(Ctx);
  if (!c) throw new Error('useJuego fuera del juego');
  return c;
}

/** La empresa que manejás (la activa; si no hay, la última que tuviste). */
export function empresaActual(p: EstadoPartida): Empresa | null {
  return p.empresas.find((e) => e.estado === 'operando') ?? null;
}

export function infoPartida(p: EstadoPartida) {
  const e = empresaActual(p) ?? p.empresas[p.empresas.length - 1];
  return { fundador: p.fundador.nombre, empresa: e ? e.nombre : 'Sin empresa', semanaTexto: textoSemana(p) };
}

interface Props {
  inicial: EstadoPartida;
  idGuardado: string | null;
  nombreGuardado: string;
  onSalir: () => void;
  avisar: (texto: string, tono?: Aviso['tono'], pasos?: string[]) => void;
  explicar: (e: Explicacion) => void;
  verTermino: (id: string) => void;
  children: ReactNode;
}

const esperar = () => new Promise<void>((r) => setTimeout(r, 0));

export function ProveedorJuego({ inicial, idGuardado: id0, nombreGuardado: nombre0, onSalir, avisar, explicar, verTermino, children }: Props) {
  const [partida, setPartida] = useState(inicial);
  const [pantalla, setPantalla] = useState<Pantalla>('resumen');
  const [avanzando, setAvanzando] = useState(false);
  const [progreso, setProgreso] = useState(0);
  const [ultimaVista, setUltimaVista] = useState(inicial.semana);
  const idRef = useRef(id0 ?? nuevoIdGuardado());
  const nombreRef = useRef(nombre0);
  const partidaRef = useRef(partida);
  partidaRef.current = partida;
  const cancelar = useRef(false);

  const empresa = empresaActual(partida);
  const moneda = monedaDe(partida.fundador.pais);

  const guardar = useCallback(async (nombre?: string, copia = false) => {
    const p = partidaRef.current;
    try {
      if (copia) {
        await guardarPartida(p, nuevoIdGuardado(), nombre ?? `${p.fundador.nombre} (copia)`, infoPartida(p));
        avisar('Guardaste una copia de la partida.', 'ok');
        return;
      }
      if (nombre) nombreRef.current = nombre;
      await guardarPartida(p, idRef.current, nombreRef.current, infoPartida(p));
    } catch (err) {
      avisar(`No se pudo guardar: ${err instanceof Error ? err.message : String(err)}. Exportá la partida a un archivo para no perderla.`, 'error');
    }
  }, [avisar]);

  // Guardado al empezar (para que aparezca en "Continuar").
  useEffect(() => {
    void guardar();
  }, []);

  const hacer = useCallback((a: Accion, silencioso = false): ResultadoAccion => {
    const { estado, resultado } = aplicarAccion(partidaRef.current, a);
    partidaRef.current = estado;
    setPartida(estado);
    if (!silencioso || !resultado.ok) avisar(resultado.mensaje, resultado.ok ? 'ok' : 'error', resultado.pasos);
    return resultado;
  }, [avisar]);

  const avanzar = useCallback(async (semanas: number) => {
    if (avanzando) return;
    setAvanzando(true);
    cancelar.current = false;
    let p = partidaRef.current;
    const importantes: Suceso[] = [];
    let cruzoMes = false;
    try {
      for (let i = 0; i < semanas; i++) {
        if (fechaDe(p).esFinDeMes) cruzoMes = true;
        const r = avanzarMotor(p, 1, true);
        p = r.estado;
        importantes.push(...r.sucesos.filter((s) => s.frena || s.tipo === 'logro' || s.tipo === 'alerta'));
        setProgreso((i + 1) / semanas);
        partidaRef.current = p;
        setPartida(p);
        const frena = r.sucesos.some((s) => s.frena) || p.pendientes.some((x) => x.urgente);
        if (frena && i < semanas - 1) {
          if (!r.sucesos.some((s) => s.frena)) avisar('El tiempo se frenó: hay una decisión urgente esperándote.', 'info');
          break;
        }
        await esperar();
        if (cancelar.current) break;
      }
    } catch (err) {
      avisar(`Error en la simulación: ${err instanceof Error ? err.message : String(err)}`, 'error');
    } finally {
      setAvanzando(false);
      setProgreso(0);
    }
    // Pocos avisos flotantes (los más graves primero); el resto queda en Noticias.
    const orden = [...importantes].sort((a, b) => Number(b.frena) - Number(a.frena));
    for (const s of orden.slice(0, 2)) avisar(s.frena ? `${s.titulo}${/[.!?]$/.test(s.titulo) ? '' : '.'} ${s.texto}` : s.titulo, s.tipo === 'logro' ? 'logro' : s.tipo === 'alerta' ? 'error' : 'info', s.pasos);
    if (importantes.length > 2) avisar(`Y ${importantes.length - 2} novedades más: mirá Noticias.`, 'info');
    if (cruzoMes) void guardar();
  }, [avanzando, avisar, guardar]);

  const valor = useMemo<ContextoJuego>(() => ({
    partida,
    empresa,
    moneda,
    pantalla,
    ir: (x: Pantalla) => {
      setPantalla(x);
      window.scrollTo({ top: 0 });
    },
    hacer,
    avanzar,
    avanzando,
    progreso,
    avisar,
    explicar,
    verTermino,
    guardar,
    salir: () => {
      void guardar().then(onSalir);
    },
    ultimaVista,
    marcarNoticiasVistas: () => setUltimaVista(partidaRef.current.semana),
    idGuardado: idRef.current,
    nombreGuardado: nombreRef.current,
  }), [partida, empresa, moneda, pantalla, hacer, avanzar, avanzando, progreso, avisar, explicar, verTermino, guardar, onSalir, ultimaVista]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
