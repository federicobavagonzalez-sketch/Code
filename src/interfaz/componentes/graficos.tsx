// Gráficos en SVG, sin librerías. Un solo eje vertical, colores por serie en orden fijo,
// línea de 2px, detalle al pasar el mouse (o el dedo), leyenda y vista de tabla.

import { useEffect, useId, useMemo, useRef, useState, type PointerEvent, type RefObject } from 'react';

/** Ancho real del contenedor, para dibujar el SVG a tamaño real (así las letras no se achican). */
function useAncho(ref: RefObject<HTMLElement | null>): number {
  const [ancho, setAncho] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((es) => {
      const w = Math.round(es[0].contentRect.width);
      if (w > 0) setAncho(Math.max(260, w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return ancho;
}

export interface Serie {
  id: string;
  nombre: string;
  valores: (number | null)[];
}

const COLORES = ['var(--serie-1)', 'var(--serie-2)', 'var(--serie-3)'];

/** Qué etiquetas del eje X se muestran: una cada tantas, y siempre la última (salvo que quede pegada a la anterior). */
function mostrarEtiqueta(i: number, n: number, cada: number): boolean {
  if (i === n - 1) return true;
  if (i % cada !== 0) return false;
  // Si la última (que va alineada a la derecha, así que ocupa más hacia este lado) queda cerca, esta se saca
  // para que no se pisen.
  return cada === 1 || n - 1 - i >= Math.ceil(cada * 0.9);
}

function escalaLinda(min: number, max: number, marcas = 4, pasoMinimo = 0): number[] {
  if (min === max) {
    if (min === 0) return [0, 1];
    min = Math.min(0, min);
    max = Math.max(0, max);
  }
  const rango = max - min;
  const paso0 = rango / marcas;
  const mag = Math.pow(10, Math.floor(Math.log10(paso0)));
  const norm = paso0 / mag;
  const paso = Math.max(pasoMinimo, (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag);
  const desde = Math.floor(min / paso) * paso;
  const hasta = Math.ceil(max / paso) * paso;
  const out: number[] = [];
  for (let v = desde; v <= hasta + paso / 2; v += paso) out.push(Math.abs(v) < paso / 1e6 ? 0 : v);
  return out;
}

interface Comun {
  titulo: string;
  etiquetas: string[];
  formato: (n: number) => string;
  alto?: number;
  descripcion?: string;
  /** Valores enteros (personas, clientes): sin marcas con decimales. */
  enteros?: boolean;
  /** El eje no arranca en cero (precios de acciones: importa cuánto se movió). */
  sinCero?: boolean;
}

function Tabla({ etiquetas, series, formato, titulo }: { etiquetas: string[]; series: Serie[]; formato: (n: number) => string; titulo: string }) {
  return (
    <div className="tabla-cont" style={{ maxHeight: 260, overflowY: 'auto' }}>
      <div className="tabla-cont">
        <table className="tabla">
          <caption className="oculto-visual">{titulo}</caption>
          <thead>
            <tr>
              <th>Período</th>
              {series.map((s) => (
                <th key={s.id} className="n">{s.nombre}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {etiquetas.map((e, i) => (
              <tr key={i}>
                <td>{e}</td>
                {series.map((s) => (
                  <td key={s.id} className="n">{s.valores[i] == null ? '—' : formato(s.valores[i] as number)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Cabecera({ titulo, verTabla, setVerTabla, hayDatos }: { titulo: string; verTabla: boolean; setVerTabla: (v: boolean) => void; hayDatos: boolean }) {
  return (
    <div className="grafico-cab">
      <h3>{titulo}</h3>
      {hayDatos && (
        <button className="enlace chico" onClick={() => setVerTabla(!verTabla)}>
          {verTabla ? 'Ver gráfico' : 'Ver tabla'}
        </button>
      )}
    </div>
  );
}

export function GraficoLineas({ titulo, etiquetas, series, formato, alto = 210, descripcion, enteros, sinCero }: Comun & { series: Serie[] }) {
  const [verTabla, setVerTabla] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const caja = useRef<HTMLElement>(null);
  const ancho = useAncho(caja);
  const idClip = useId();
  const n = etiquetas.length;
  const m = { izq: 62, der: 16, arr: 10, aba: 26 };
  const anchoUtil = ancho - m.izq - m.der;
  const altoUtil = alto - m.arr - m.aba;

  const { marcas, y } = useMemo(() => {
    const vals = series.flatMap((s) => s.valores.filter((v): v is number => v != null && Number.isFinite(v)));
    const min = sinCero && vals.length > 0 ? Math.min(...vals) : Math.min(0, ...vals);
    const max = sinCero && vals.length > 0 ? Math.max(...vals) : Math.max(0, ...vals);
    const marcas = escalaLinda(min, max, 4, enteros ? 1 : 0);
    const lo = marcas[0];
    const hi = marcas[marcas.length - 1];
    const y = (v: number) => m.arr + altoUtil - ((v - lo) / (hi - lo || 1)) * altoUtil;
    return { marcas, y };
  }, [series, altoUtil, m.arr, enteros, sinCero]);

  const x = (i: number) => m.izq + (n <= 1 ? anchoUtil / 2 : (i / (n - 1)) * anchoUtil);
  const hayDatos = n >= 2 && series.some((s) => s.valores.some((v) => v != null));

  const mover = (ev: PointerEvent<SVGRectElement>) => {
    const svg = ref.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * ancho;
    const i = Math.round(((px - m.izq) / anchoUtil) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  const cadaCuanto = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(ancho / 80))));
  return (
    <figure className="grafico" style={{ margin: 0 }} ref={caja}>
      <Cabecera titulo={titulo} verTabla={verTabla} setVerTabla={setVerTabla} hayDatos={hayDatos} />
      {descripcion && <p className="secundario muychico" style={{ marginBottom: 4 }}>{descripcion}</p>}
      {!hayDatos ? (
        <div className="vacio">Todavía no hay suficientes meses para graficar. Avanzá el tiempo.</div>
      ) : verTabla ? (
        <Tabla etiquetas={etiquetas} series={series} formato={formato} titulo={titulo} />
      ) : (
        <>
          {series.length >= 2 && (
            <div className="leyenda">
              {series.map((s, k) => (
                <span key={s.id}><i style={{ background: COLORES[k] }} />{s.nombre}</span>
              ))}
            </div>
          )}
          <svg ref={ref} viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={`${titulo}. Usá "Ver tabla" para leer los valores.`}>
            <defs>
              <clipPath id={idClip}>
                <rect x={m.izq} y={0} width={anchoUtil} height={alto} />
              </clipPath>
            </defs>
            {marcas.map((v) => (
              <g key={v}>
                <line x1={m.izq} x2={ancho - m.der} y1={y(v)} y2={y(v)} stroke={v === 0 ? 'var(--g-eje)' : 'var(--g-grilla)'} strokeWidth={1} />
                <text x={m.izq - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--tinta-2)" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formato(v)}
                </text>
              </g>
            ))}
            {etiquetas.map((e, i) =>
              mostrarEtiqueta(i, n, cadaCuanto) ? (
                <text key={i} x={x(i)} y={alto - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize="12" fill="var(--tinta-2)">
                  {e}
                </text>
              ) : null,
            )}
            <g clipPath={`url(#${idClip})`}>
              {series.map((s, k) => {
                let d = '';
                let abierto = false;
                s.valores.forEach((v, i) => {
                  if (v == null || !Number.isFinite(v)) {
                    abierto = false;
                    return;
                  }
                  d += `${abierto ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
                  abierto = true;
                });
                return <path key={s.id} d={d} fill="none" stroke={COLORES[k]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />;
              })}
            </g>
            {hover != null && (
              <g pointerEvents="none">
                <line x1={x(hover)} x2={x(hover)} y1={m.arr} y2={m.arr + altoUtil} stroke="var(--g-eje)" strokeWidth={1} />
                {series.map((s, k) => {
                  const v = s.valores[hover];
                  if (v == null) return null;
                  return <circle key={s.id} cx={x(hover)} cy={y(v)} r={4.5} fill={COLORES[k]} stroke="var(--g-superficie)" strokeWidth={2} />;
                })}
              </g>
            )}
            <rect
              x={m.izq}
              y={0}
              width={anchoUtil}
              height={alto}
              fill="transparent"
              onPointerMove={mover}
              onPointerDown={mover}
              onPointerLeave={() => setHover(null)}
              style={{ touchAction: 'pan-y' }}
            />
          </svg>
          {hover != null && (
            <div
              className="tooltip"
              style={{
                left: `${(x(hover) / ancho) * 100}%`,
                top: 28,
                transform: x(hover) > ancho * 0.6 ? 'translateX(calc(-100% - 10px))' : 'translateX(10px)',
              }}
            >
              <div className="f">{etiquetas[hover]}</div>
              {series.map((s, k) => (
                <div key={s.id}>
                  <i style={{ background: COLORES[k] }} />
                  {series.length > 1 ? `${s.nombre}: ` : ''}
                  <b className="num">{s.valores[hover] == null ? '—' : formato(s.valores[hover] as number)}</b>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </figure>
  );
}

/** Barras de una serie con signo (por ejemplo, resultado de cada mes): azul si es positivo, rojo si es negativo. */
export function GraficoBarras({ titulo, etiquetas, valores, formato, alto = 210, descripcion, nombre, enteros }: Comun & { valores: number[]; nombre: string }) {
  const [verTabla, setVerTabla] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const caja = useRef<HTMLElement>(null);
  const ancho = useAncho(caja);
  const n = etiquetas.length;
  const m = { izq: 62, der: 10, arr: 10, aba: 26 };
  const anchoUtil = ancho - m.izq - m.der;
  const altoUtil = alto - m.arr - m.aba;
  const marcas = escalaLinda(Math.min(0, ...valores), Math.max(0, ...valores), 4, enteros ? 1 : 0);
  const lo = marcas[0];
  const hi = marcas[marcas.length - 1];
  const y = (v: number) => m.arr + altoUtil - ((v - lo) / (hi - lo || 1)) * altoUtil;
  const banda = anchoUtil / Math.max(1, n);
  const anchoBarra = Math.max(2, Math.min(28, banda - 2));
  const hayDatos = n >= 1 && valores.some((v) => v !== 0);
  const cadaCuanto = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(ancho / 80))));
  const r = Math.min(4, anchoBarra / 2);
  const barra = (i: number, v: number) => {
    const cx = m.izq + banda * i + banda / 2;
    const x0 = cx - anchoBarra / 2;
    const y0 = y(0);
    const y1 = y(v);
    const h = Math.abs(y1 - y0);
    if (h < 0.5) return `M${x0},${y0}h${anchoBarra}`;
    const rr = Math.min(r, h);
    if (v >= 0) return `M${x0},${y0}V${y1 + rr}Q${x0},${y1} ${x0 + rr},${y1}H${x0 + anchoBarra - rr}Q${x0 + anchoBarra},${y1} ${x0 + anchoBarra},${y1 + rr}V${y0}Z`;
    return `M${x0},${y0}V${y1 - rr}Q${x0},${y1} ${x0 + rr},${y1}H${x0 + anchoBarra - rr}Q${x0 + anchoBarra},${y1} ${x0 + anchoBarra},${y1 - rr}V${y0}Z`;
  };
  return (
    <figure className="grafico" style={{ margin: 0 }} ref={caja}>
      <Cabecera titulo={titulo} verTabla={verTabla} setVerTabla={setVerTabla} hayDatos={hayDatos} />
      {descripcion && <p className="secundario muychico" style={{ marginBottom: 4 }}>{descripcion}</p>}
      {!hayDatos ? (
        <div className="vacio">Todavía no hay meses cerrados para graficar.</div>
      ) : verTabla ? (
        <Tabla etiquetas={etiquetas} series={[{ id: 'v', nombre, valores }]} formato={formato} titulo={titulo} />
      ) : (
        <>
          <svg viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={`${titulo}. Usá "Ver tabla" para leer los valores.`} onPointerLeave={() => setHover(null)}>
            {marcas.map((v) => (
              <g key={v}>
                <line x1={m.izq} x2={ancho - m.der} y1={y(v)} y2={y(v)} stroke={v === 0 ? 'var(--g-eje)' : 'var(--g-grilla)'} strokeWidth={1} />
                <text x={m.izq - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--tinta-2)" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formato(v)}
                </text>
              </g>
            ))}
            {valores.map((v, i) => (
              <g key={i}>
                <path d={barra(i, v)} fill={v >= 0 ? 'var(--serie-1)' : 'var(--serie-neg)'} opacity={hover == null || hover === i ? 1 : 0.55} />
                <rect
                  x={m.izq + banda * i}
                  y={m.arr}
                  width={banda}
                  height={altoUtil}
                  fill="transparent"
                  onPointerEnter={() => setHover(i)}
                  onPointerDown={() => setHover(i)}
                />
              </g>
            ))}
            {etiquetas.map((e, i) =>
              mostrarEtiqueta(i, n, cadaCuanto) ? (
                <text key={i} x={m.izq + banda * i + banda / 2} y={alto - 6} textAnchor="middle" fontSize="12" fill="var(--tinta-2)">
                  {e}
                </text>
              ) : null,
            )}
          </svg>
          {hover != null && (
            <div
              className="tooltip"
              style={{
                left: `${((m.izq + banda * hover + banda / 2) / ancho) * 100}%`,
                top: 28,
                transform: hover > n * 0.6 ? 'translateX(calc(-100% - 10px))' : 'translateX(10px)',
              }}
            >
              <div className="f">{etiquetas[hover]}</div>
              <div>
                <i style={{ background: valores[hover] >= 0 ? 'var(--serie-1)' : 'var(--serie-neg)' }} />
                {nombre}: <b className="num">{formato(valores[hover])}</b> {valores[hover] < 0 ? '(pérdida)' : ''}
              </div>
            </div>
          )}
        </>
      )}
    </figure>
  );
}
