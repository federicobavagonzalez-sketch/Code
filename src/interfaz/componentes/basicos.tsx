// Piezas chicas de la interfaz: campos, botones de opciones, valores con explicación, métricas.

import { useEffect, useState, type ReactNode } from 'react';
import { formatoValor, type Metrica } from '../../motor/nucleo/explicacion';
import { formatoMoneda, formatoNumero, SIMBOLO, type Centavos, type MonedaId } from '../../motor/nucleo/dinero';
import type { Logo } from '../../motor/tipos';
import { useJuego } from '../juego';

// ---------------- Campos ----------------

/** Campo de plata: se escribe en pesos o dólares enteros; guarda centavos. */
export function CampoMoneda({ valor, moneda, onCambio, min = 0, deshabilitado, etiqueta }: {
  valor: Centavos;
  moneda: MonedaId;
  onCambio: (c: Centavos) => void;
  min?: number;
  deshabilitado?: boolean;
  etiqueta?: string;
}) {
  // Los montos chicos (un combo, un abono) se muestran con centavos; los grandes, redondeados.
  const mostrar = (c: Centavos) => formatoNumero(c / 100, c % 100 !== 0 && Math.abs(c) < 100_000 ? 2 : 0);
  const [texto, setTexto] = useState(mostrar(valor));
  useEffect(() => setTexto(mostrar(valor)), [valor]);
  const confirmar = () => {
    const limpio = texto.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '');
    const n = Number(limpio);
    if (!Number.isFinite(n) || limpio === '') {
      setTexto(mostrar(valor));
      return;
    }
    const c = Math.max(min, Math.round(n * 100));
    onCambio(c);
    setTexto(mostrar(c));
  };
  return (
    <div className="campo-moneda">
      <span>{SIMBOLO[moneda]}</span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={etiqueta}
        value={texto}
        disabled={deshabilitado}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
      />
    </div>
  );
}

export function CampoNumero({ valor, onCambio, min, max, paso = 1, etiqueta, sufijo }: {
  valor: number;
  onCambio: (n: number) => void;
  min?: number;
  max?: number;
  paso?: number;
  etiqueta?: string;
  sufijo?: string;
}) {
  const [texto, setTexto] = useState(String(valor));
  useEffect(() => setTexto(String(valor)), [valor]);
  const confirmar = () => {
    let n = Number(texto.replace(',', '.'));
    if (!Number.isFinite(n)) {
      setTexto(String(valor));
      return;
    }
    if (min !== undefined) n = Math.max(min, n);
    if (max !== undefined) n = Math.min(max, n);
    onCambio(n);
  };
  return (
    <div className="fila" style={{ gap: 6, flexWrap: 'nowrap' }}>
      <input
        type="number"
        aria-label={etiqueta}
        value={texto}
        step={paso}
        min={min}
        max={max}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
      />
      {sufijo && <span className="secundario chico">{sufijo}</span>}
    </div>
  );
}

export function Segmentado<T extends string | number>({ opciones, valor, onCambio, etiqueta }: {
  opciones: { id: T; nombre: string }[];
  valor: T;
  onCambio: (v: T) => void;
  etiqueta?: string;
}) {
  return (
    <div className="segmentado" role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={String(o.id)} role="radio" aria-checked={o.id === valor} className={o.id === valor ? 'activo' : ''} onClick={() => onCambio(o.id)}>
          {o.nombre}
        </button>
      ))}
    </div>
  );
}

export function Interruptor({ valor, onCambio, children }: { valor: boolean; onCambio: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="interruptor">
      <input type="checkbox" role="switch" checked={valor} onChange={(e) => onCambio(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export function PasoNumero({ valor, onCambio, min = 0, max = 9999, etiqueta }: { valor: number; onCambio: (n: number) => void; min?: number; max?: number; etiqueta: string }) {
  return (
    <div className="paso-num" role="group" aria-label={etiqueta}>
      <button aria-label={`Menos ${etiqueta}`} disabled={valor <= min} onClick={() => onCambio(Math.max(min, valor - 1))}>−</button>
      <span>{valor}</span>
      <button aria-label={`Más ${etiqueta}`} disabled={valor >= max} onClick={() => onCambio(Math.min(max, valor + 1))}>+</button>
    </div>
  );
}

export function Deslizador({ valor, min, max, paso, onCambio, texto, etiqueta }: {
  valor: number;
  min: number;
  max: number;
  paso: number;
  onCambio: (n: number) => void;
  texto: string;
  etiqueta: string;
}) {
  const [local, setLocal] = useState(valor);
  useEffect(() => setLocal(valor), [valor]);
  return (
    <label className="campo">
      <span>{etiqueta}: <span className="num">{texto}</span></span>
      <input
        type="range"
        min={min}
        max={max}
        step={paso}
        value={local}
        onChange={(e) => setLocal(Number(e.target.value))}
        onMouseUp={() => onCambio(local)}
        onTouchEnd={() => onCambio(local)}
        onKeyUp={() => onCambio(local)}
        onBlur={() => local !== valor && onCambio(local)}
      />
    </label>
  );
}

// ---------------- Explicaciones ----------------

/** Un número que al tocarlo muestra de dónde sale. */
export function Valor({ texto, titulo, pasos, termino, className }: { texto: string; titulo: string; pasos: string[]; termino?: string; className?: string }) {
  const { explicar } = useJuego();
  return (
    <button className={`explicable ${className ?? ''}`} title="¿De dónde sale?" onClick={() => explicar({ titulo, valor: texto, pasos, termino })}>
      {texto}
    </button>
  );
}

/** Una palabra del glosario: al tocarla se explica. */
export function Termino({ id, children }: { id: string; children: ReactNode }) {
  const { verTermino } = useJuego();
  return (
    <button className="termino" onClick={() => verTermino(id)}>
      {children}
    </button>
  );
}

const TEXTO_TONO = { bien: 'Bien', alerta: 'Atención', neutro: '' };

export function TarjetaMetrica({ m }: { m: Metrica }) {
  const { explicar } = useJuego();
  const texto = m.textoValor ?? formatoValor(m.valor, m.unidad, m.moneda, m.decimales);
  return (
    <button className="metrica" onClick={() => explicar({ titulo: m.nombre, valor: texto, pasos: m.explicacion, termino: m.termino })}>
      <span className="etq">{m.nombre}</span>
      <span className="val">{texto}</span>
      <span className="fila" style={{ gap: 8 }}>
        {m.tono && m.tono !== 'neutro' && <span className={`estado ${m.tono}`}>{TEXTO_TONO[m.tono]}</span>}
        <span className="de-donde">¿De dónde sale?</span>
      </span>
    </button>
  );
}

export function Metricas({ lista }: { lista: Metrica[] }) {
  return (
    <div className="metricas">
      {lista.map((m) => (
        <TarjetaMetrica key={m.id} m={m} />
      ))}
    </div>
  );
}

export function Progreso({ valor, color }: { valor: number; color?: string }) {
  return (
    <div className="progreso" role="progressbar" aria-valuenow={Math.round(valor * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${Math.max(0, Math.min(1, valor)) * 100}%`, background: color }} />
    </div>
  );
}

export function Plata({ c, moneda, explicacion, titulo }: { c: Centavos; moneda: MonedaId; explicacion?: string[]; titulo?: string }) {
  const texto = formatoMoneda(c, moneda);
  if (explicacion) return <Valor texto={texto} titulo={titulo ?? 'Monto'} pasos={explicacion} className={c < 0 ? 'neg' : ''} />;
  return <span className={`num ${c < 0 ? 'neg' : ''}`}>{texto}</span>;
}

// ---------------- Logo ----------------

export function LogoEmpresa({ logo, tam = 40 }: { logo: Logo; tam?: number }) {
  const c = logo.color;
  const forma = (() => {
    switch (logo.forma) {
      case 'circulo':
        return <circle cx="20" cy="20" r="15" fill={c} />;
      case 'cuadrado':
        return <rect x="6" y="6" width="28" height="28" rx="6" fill={c} />;
      case 'triangulo':
        return <path d="M20 5 L35 33 L5 33 Z" fill={c} />;
      case 'hexagono':
        return <path d="M20 4 L34 12 L34 28 L20 36 L6 28 L6 12 Z" fill={c} />;
      case 'rombo':
        return <path d="M20 3 L37 20 L20 37 L3 20 Z" fill={c} />;
      case 'hoja':
        return <path d="M6 34 C6 14 18 6 34 6 C34 24 26 34 6 34 Z" fill={c} />;
    }
  })();
  return (
    <svg className="logo-empresa" width={tam} height={tam} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="9" fill={logo.colorFondo} />
      {forma}
      <text x="20" y={logo.forma === 'triangulo' ? 29 : 25.5} textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">
        {logo.inicial}
      </text>
    </svg>
  );
}

export function Pestanas<T extends string>({ opciones, valor, onCambio }: { opciones: { id: T; nombre: string }[]; valor: T; onCambio: (v: T) => void }) {
  return (
    <div className="pestanas" role="tablist">
      {opciones.map((o) => (
        <button key={o.id} role="tab" aria-selected={o.id === valor} className={o.id === valor ? 'activo' : ''} onClick={() => onCambio(o.id)}>
          {o.nombre}
        </button>
      ))}
    </div>
  );
}
