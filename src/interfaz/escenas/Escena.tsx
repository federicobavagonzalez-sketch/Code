// Escena 2D: un dibujo simple que muestra cómo está tu empresa. El motor dice QUÉ hay
// (cuánta gente, qué tan ocupada, camionetas, alertas); acá se decide CÓMO se dibuja.

import type { DescripcionEscena } from '../../motor/familias/familia';
import type { Logo } from '../../motor/tipos';

const ANCHO = 640;
const ALTO = 260;

const COLOR_ROL: Record<string, string> = {
  ingenieria: '#4f7cba',
  ventas: '#d9822b',
  soporte: '#2f9e85',
  administracion: '#8b6fc7',
  tecnicos: '#2f6fb3',
  atencion: '#c9763a',
  cocina: '#f2f2f2',
  salon: '#2d2d2d',
  empaque: '#3f8f6b',
  contenido: '#c2577a',
  operario: '#3a6ea5',
  calidad: '#2f9e85',
  cientifico: '#f4f6f8',
  clinica: '#5c8fd6',
  juniors: '#5fa8d3',
  seniors: '#3d5a80',
  gerentes: '#2b2d42',
  medicos: '#f4f6f8',
  enfermeria: '#4fb3a9',
  bioquimicos: '#e8eef5',
  extraccionistas: '#7cc4e8',
  analistas: '#3f6e9e',
  cobranzas: '#b5654a',
  recepcion: '#7b5ea7',
  limpieza: '#4f9fb8',
  agentes: '#d9822b',
  docentes: '#3f7cc4',
  noDocentes: '#8a9aa9',
  produccion: '#c2577a',
  tutores: '#2f9e85',
  choferes: '#455a64',
  trafico: '#d9822b',
  deposito: '#3f8f6b',
  repartidores: '#e0a030',
  tripulacion: '#1e3a5f',
  aeropuertos: '#c2577a',
  desarrollo: '#5b6bd6',
  comunidad: '#2f9e85',
  periodistas: '#3d5a80',
  audiencia: '#c2577a',
  comercial: '#d9822b',
  campo: '#e07b39',
  operacion: '#2f9e85',
  mercado: '#c2577a',
};

const TEXTO_ALERTA: Record<string, string> = {
  pozosParados: '🔧 Hay pozos parados esperando reparación',
  paroPetrolero: '⛔ Paro petrolero: no se produce',
  equiposAveriados: '⚠ Equipos averiados',
  paroLogistica: '⛔ Paro: no sale nada',
  caeDemanda: '⚠ Cae la demanda',
  taller: '🔧 Muchos vehículos en el taller',
  demoras: '⚠ Paquetes demorados',
  pocaOferta: '⚠ Pocos vendedores: el que busca no encuentra',
  pocosRestaurantes: '⚠ Pocos restaurantes: no hay qué pedir',
  faltanRepartidores: '⚠ Faltan repartidores: pedidos perdidos',
  caida: '⚠ Servidores caídos',
  sinStock: '⚠ Sin equipos en stock',
  stockViejo: '⚠ Stock viejo en el depósito',
  escasez: '⚠ Faltan chips: los componentes suben',
  sinIngenieros: '⚠ Nadie diseña: contratá ingenieros',
  agendaColapsada: '⚠ Agenda desbordada',
  clausura: '⛔ Clausurado',
  obra: '🚧 En obra',
  fila: 'Gente esperando mesa',
  filaMostrador: 'Fila larga en el mostrador',
  robo: '🚨 Robo en la casa de un abonado',
  centralLenta: '⚠ La central tarda en responder',
  filaCaja: 'Fila larga en las cajas',
  gondolaVacia: '⚠ Góndolas vacías',
  rebajas: 'REBAJAS',
  liquidacion: 'LIQUIDACIÓN',
  faltaProducto: '⚠ Productos sin stock',
  huelga: '⚠ Paro del correo',
  ofertas: 'OFERTAS',
  paroPlanta: '⛔ Planta parada',
  corte: '⚠ Cortes de luz',
  rotura: '⚠ Máquina rota',
  faltaInsumo: '⚠ Sin insumos: la línea espera',
  fracaso: '✗ Un resultado salió mal',
  frenado: '⚠ Un ensayo está frenado',
  faltaGente: '⚠ Falta gente de algún nivel',
  equipoRoto: '⚠ Un equipo está roto',
  colas: 'Mucha gente esperando',
  sistemaCaido: '⚠ El sistema no da abasto',
  mora: '⚠ La mora se está disparando',
  capital: '⚠ Debajo del capital exigido',
  obraFrenada: '⚠ Obra frenada: no alcanza la caja',
  ventasFrenadas: '⚠ Las ventas se frenaron',
  obraAtrasada: '⚠ Una obra va atrasada',
  desgaste: '⚠ Habitaciones gastadas: hay que renovar',
  crisis: '⚠ El turismo está frenado',
  reclamos: '⚠ Reclamos de pasajeros',
  huelgaObra: '⛔ Paro de la construcción',
  paro: '⛔ Paro docente: no hay clases',
};

function Persona({ x, y, color, activa, esc = 1, gorro = false, delay = 0 }: { x: number; y: number; color: string; activa?: boolean; esc?: number; gorro?: boolean; delay?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${esc})`}>
      <g className={activa ? 'activa' : undefined} style={{ animationDelay: `${delay}s` }}>
        <rect x={-5.5} y={-2} width={11} height={14} rx={4} fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth={0.6} />
        <circle cx={0} cy={-7} r={5} fill="#e9c4a0" stroke="rgba(0,0,0,0.2)" strokeWidth={0.5} />
        {gorro && <rect x={-4.5} y={-16} width={9} height={6} rx={2} fill="#fff" stroke="#bbb" strokeWidth={0.5} />}
      </g>
    </g>
  );
}

function Cartel({ x, y, texto, fondo = '#dc3c3d', tinta = '#fff' }: { x: number; y: number; texto: string; fondo?: string; tinta?: string }) {
  const w = texto.length * 7 + 18;
  return (
    <g transform={`translate(${x - w / 2},${y})`} className="parpadea">
      <rect width={w} height={22} rx={6} fill={fondo} />
      <text x={w / 2} y={15} textAnchor="middle" fontSize={12} fontWeight={700} fill={tinta} fontFamily="system-ui, sans-serif">
        {texto}
      </text>
    </g>
  );
}

function Tablero({ x, y, items }: { x: number; y: number; items: { etiqueta: string; valor: string }[] }) {
  // Unos 5,8 px por letra a 10,5 px: si etiqueta y valor no entran en 150, se ensancha hacia la izquierda.
  const w = Math.max(150, ...items.map((it) => Math.ceil((it.etiqueta.length + it.valor.length) * 5.8 + 28)));
  return (
    <g transform={`translate(${x - (w - 150)},${y})`} className="tablero-svg">
      <rect width={w} height={18 + items.length * 16} rx={6} fill="#1f2a37" stroke="#0f1620" />
      {items.map((it, i) => (
        <g key={i}>
          <text x={8} y={16 + i * 16} fontSize={10.5} fill="#9fb3c8" fontFamily="system-ui, sans-serif">{it.etiqueta}</text>
          <text x={w - 8} y={16 + i * 16} fontSize={10.5} fill="#e8f1fb" textAnchor="end" fontWeight={700} fontFamily="system-ui, sans-serif">{it.valor}</text>
        </g>
      ))}
    </g>
  );
}

/** Expande la lista de personas por rol en una lista de figuras (con tope para no saturar). */
function figuras(d: DescripcionEscena, tope: number): { rol: string; ocupacion: number }[] {
  const lista: { rol: string; ocupacion: number }[] = [];
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const factor = total > tope ? tope / total : 1;
  for (const p of d.personas) {
    const n = Math.round(p.cantidad * factor);
    for (let i = 0; i < n; i++) lista.push({ rol: p.rol, ocupacion: p.ocupacion });
  }
  return lista;
}

// ---------------- Software: oficina ----------------

function Puesto({ x, y, esc, color, activa, caida, delay }: { x: number; y: number; esc: number; color: string; activa: boolean; caida: boolean; delay: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${esc})`}>
      <rect x={-9} y={-24} width={18} height={22} rx={4} fill="#3b3f46" />
      <g className={activa ? 'activa' : undefined} style={{ animationDelay: `${delay}s` }}>
        <rect x={-7} y={-18} width={14} height={18} rx={5} fill={color} />
        <circle cx={0} cy={-25} r={6} fill="#e9c4a0" />
        <path d="M-6 -26 a6 6 0 0 1 12 0 z" fill="#4a3426" />
      </g>
      <rect x={-11} y={-15} width={22} height={13} rx={2} fill="#2b2f36" />
      <rect x={-2} y={-2} width={4} height={3} fill="#2b2f36" />
      <circle cx={8} cy={-12} r={1.3} fill={caida ? '#ff4d4d' : '#3ddc84'} className={caida ? 'parpadea' : undefined} />
      <rect x={-22} y={0} width={44} height={5} rx={1.5} fill="#a47b52" />
      <rect x={-20} y={5} width={3} height={14} fill="#7d5c3c" />
      <rect x={17} y={5} width={3} height={14} fill="#7d5c3c" />
    </g>
  );
}

/** Un celular grande en la pared con la app abierta (app de consumo). */
function Celular({ x, y, logo }: { x: number; y: number; logo: Logo }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <rect width={40} height={70} rx={7} fill="#22262c" />
      <rect x={3} y={7} width={34} height={56} rx={2} fill="#fafafa" />
      <rect x={3} y={7} width={34} height={12} fill={logo.color} />
      <circle cx={20} cy={13} r={3.5} fill={logo.colorFondo} />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={7} y={24 + i * 12} width={8} height={8} rx={1.5} fill={['#f2c14e', '#4f9d69', '#ef476f'][i]} />
          <rect x={18} y={26 + i * 12} width={15} height={2} fill="#b0bec5" />
          <rect x={18} y={30 + i * 12} width={10} height={2} fill="#cfd8dc" />
        </g>
      ))}
      <text x={20} y={80} textAnchor="middle" fontSize={8} fill="#c79a00" fontFamily="system-ui, sans-serif">★★★★☆</text>
    </g>
  );
}

/** Estante con carpetas de manuales y cajas de licencias (software con licencia). */
function Manuales({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <rect width={84} height={4} y={30} fill="#8a6a4a" />
      <rect width={84} height={4} y={62} fill="#8a6a4a" />
      {Array.from({ length: 7 }).map((_, i) => (
        <rect key={i} x={4 + i * 11} y={8 + (i % 2) * 2} width={9} height={22 - (i % 2) * 2} rx={1} fill={['#3a6ea5', '#c2577a', '#2f9e85', '#d9822b'][i % 4]} />
      ))}
      {Array.from({ length: 3 }).map((_, i) => (
        <rect key={i} x={6 + i * 26} y={42} width={22} height={20} rx={1.5} fill="#f4f4f4" stroke="#9aa5b1" strokeWidth={0.8} />
      ))}
      <text x={42} y={76} textAnchor="middle" fontSize={8} fill="#6b5a40" fontFamily="system-ui, sans-serif">manuales y licencias</text>
    </g>
  );
}

function Oficina({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const caida = d.alerta === 'caida';
  const variante = d.extras.app ? 'app' : d.extras.licencias ? 'licencias' : 'saas';
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const tope = [2, 6, 12, 16, 16][d.etapa];
  const gente = figuras(d, Math.min(tope, total));
  const extra = Math.max(0, total - gente.length);
  const esc = [1.9, 1.6, 1.25, 1.05, 1.05][d.etapa];
  const pared = ['#efe3cf', '#e8e2da', '#e6ebef', '#dfe6ee', '#dbe3ec'][d.etapa];
  const porFila = Math.max(1, Math.ceil(gente.length / (gente.length > 8 ? 2 : 1)));
  const filas = [gente.slice(0, porFila), gente.slice(porFila)].filter((f) => f.length > 0);
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill={pared} />
      {/* Decoración según la etapa */}
      {d.etapa === 0 && (
        <g>
          <rect x={40} y={30} width={110} height={80} rx={4} fill={d.luces ? '#bfe0f7' : '#2b3a52'} stroke="#8a7a62" strokeWidth={3} />
          <line x1={95} x2={95} y1={30} y2={110} stroke="#8a7a62" strokeWidth={3} />
          {variante === 'saas' && (
            <g>
              <rect x={470} y={88} width={56} height={52} fill="#f6d365" stroke="#c9a640" />
              <text x={498} y={118} textAnchor="middle" fontSize={11} fill="#5a4a10" fontFamily="system-ui, sans-serif">ideas</text>
            </g>
          )}
          {variante === 'app' && <Celular x={376} y={66} logo={logo} />}
          {variante === 'licencias' && <Manuales x={450} y={66} />}
        </g>
      )}
      {d.etapa === 1 && (
        <g>
          {Array.from({ length: 9 }).map((_, i) => (
            <rect key={i} x={(i % 3) * 70 + (Math.floor(i / 3) % 2) * 35} y={20 + Math.floor(i / 3) * 26} width={66} height={22} fill="#c98a6a" opacity={0.35} />
          ))}
          <ellipse cx={580} cy={150} rx={18} ry={26} fill="#3f8f4f" />
          <rect x={570} y={160} width={20} height={22} fill="#8a5a3a" />
          {variante === 'app' && <Celular x={350} y={22} logo={logo} />}
          {variante === 'licencias' && <Manuales x={322} y={30} />}
        </g>
      )}
      {d.etapa >= 2 && (
        <g>
          {d.etapa >= 3 && (
            <g>
              <rect x={20} y={14} width={600} height={110} fill={d.luces ? '#a9cdea' : '#1d2b44'} />
              {Array.from({ length: 12 }).map((_, i) => (
                <rect key={i} x={30 + i * 50} y={124 - (30 + ((i * 37) % 70))} width={36} height={30 + ((i * 37) % 70)} fill="#7f96ad" opacity={0.8} />
              ))}
              {Array.from({ length: 7 }).map((_, i) => (
                <line key={i} x1={20 + i * 100} x2={20 + i * 100} y1={14} y2={124} stroke="#6b7c8c" strokeWidth={3} />
              ))}
            </g>
          )}
          {d.etapa === 2 && (
            <g>
              <rect x={40} y={34} width={150} height={80} rx={4} fill="#fafafa" stroke="#9aa5b1" />
              <path d="M55 100 L85 80 L115 88 L150 56 L175 50" fill="none" stroke="#2a9d8f" strokeWidth={3} />
              <rect x={220} y={40} width={70} height={70} rx={10} fill={logo.colorFondo} />
              <text x={255} y={84} textAnchor="middle" fontSize={26} fontWeight={800} fill={logo.color} fontFamily="system-ui, sans-serif">{logo.inicial}</text>
              {variante === 'app' && <Celular x={340} y={30} logo={logo} />}
              {variante === 'licencias' && (
                <g>
                  <rect x={320} y={30} width={96} height={64} fill="#fafafa" stroke="#9aa5b1" />
                  <rect x={330} y={44} width={40} height={4} fill={logo.color} />
                  <rect x={330} y={54} width={70} height={3} fill="#b0bec5" />
                  <rect x={330} y={62} width={60} height={3} fill="#b0bec5" />
                  <rect x={330} y={70} width={66} height={3} fill="#b0bec5" />
                  <line x1={368} x2={368} y1={94} y2={118} stroke="#6b7c8c" strokeWidth={2} />
                  <text x={368} y={40} textAnchor="middle" fontSize={8} fill="#455a64" fontFamily="system-ui, sans-serif">capacitación</text>
                </g>
              )}
            </g>
          )}
        </g>
      )}
      {/* Piso */}
      <rect y={150} width={ANCHO} height={110} fill={d.etapa >= 2 ? '#c9ced4' : '#c8a882'} />
      {/* Puestos de trabajo */}
      {filas.map((fila, k) => {
        const y = filas.length === 1 ? 225 : k === 0 ? 196 : 240;
        const e2 = filas.length === 1 ? esc : esc * (k === 0 ? 0.85 : 1);
        const ancho = Math.min(560, fila.length * 68 * e2);
        return fila.map((g, i) => {
          const x = ANCHO / 2 - ancho / 2 + (ancho / fila.length) * (i + 0.5) - 20;
          return (
            <Puesto key={`${k}-${i}`} x={x} y={y - 18 * e2} esc={e2} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.75} caida={caida} delay={(i % 5) * 0.2 + k * 0.1} />
          );
        });
      })}
      {extra > 0 && (
        <g transform={`translate(${ANCHO - 120},${ALTO - 34})`}>
          <rect width={100} height={24} rx={8} fill="rgba(0,0,0,0.6)" />
          <text x={50} y={16} textAnchor="middle" fontSize={12} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{extra} personas más</text>
        </g>
      )}
      {/* Servidores */}
      {d.etapa >= 1 && (
        <g transform={`translate(${ANCHO - 46},${86})`}>
          <rect width={30} height={96} rx={3} fill="#2b2f36" />
          {Array.from({ length: 8 }).map((_, i) => (
            <circle key={i} cx={9 + (i % 2) * 12} cy={12 + Math.floor(i / 2) * 22} r={2.6} fill={caida ? '#ff4d4d' : '#3ddc84'} className={caida || i % 3 === 0 ? 'parpadea' : undefined} style={{ animationDelay: `${i * 0.13}s` }} />
          ))}
        </g>
      )}
      <Tablero x={ANCHO - 206} y={10} items={d.tablero} />
      {d.etapa < 2 && (
        <g transform="translate(200,40)">
          <rect width={120} height={30} rx={6} fill={logo.color} />
          <text x={60} y={19.5} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 16)}</text>
        </g>
      )}
      {caida && <Cartel x={ANCHO / 2} y={6} texto={TEXTO_ALERTA.caida} />}
    </g>
  );
}

// ---------------- Hogar: taller de climatización ----------------

function Camioneta({ x, y, color, mueve, delay = 0 }: { x: number; y: number; color: string; mueve?: boolean; delay?: number }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <g style={mueve ? { animation: `andar 2.4s ease-in-out ${delay}s infinite alternate` } : undefined}>
        <rect x={0} y={0} width={46} height={20} rx={4} fill="#f4f4f4" stroke="#999" strokeWidth={0.8} />
        <path d="M46 6 H56 L62 13 V20 H46 Z" fill="#f4f4f4" stroke="#999" strokeWidth={0.8} />
        <rect x={48} y={8} width={8} height={5} fill="#8ec7ea" />
        <rect x={4} y={6} width={36} height={6} rx={2} fill={color} />
        <circle cx={12} cy={21} r={5} fill="#333" />
        <circle cx={50} cy={21} r={5} fill="#333" />
      </g>
    </g>
  );
}

function Taller({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const verano = d.temporada === 'alta';
  const invierno = d.temporada === 'baja';
  const anchoTaller = [170, 220, 280, 280, 300][d.etapa];
  const xT = 40;
  const tec = d.personas.find((p) => p.rol === 'tecnicos');
  const enTaller = tec ? Math.min(8, Math.max(0, Math.round(tec.cantidad * (1 - tec.ocupacion)))) : 0;
  const parados = Math.max(0, d.vehiculos - d.vehiculosAfuera);
  const sucursales = d.extras.sucursales ?? 1;
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill={d.luces ? 'var(--cielo-dia)' : 'var(--cielo-noche)'} />
      {/* Sol o nubes */}
      {!invierno ? (
        <g>
          <circle cx={560} cy={42} r={verano ? 26 : 18} fill="#ffcf3f" />
          {verano && <circle cx={560} cy={42} r={36} fill="#ffcf3f" opacity={0.25} className="parpadea" />}
        </g>
      ) : (
        <g fill="#ffffff" opacity={0.85}>
          <ellipse cx={540} cy={44} rx={34} ry={14} />
          <ellipse cx={566} cy={36} rx={22} ry={12} />
        </g>
      )}
      {/* Sucursales en el fondo */}
      {Array.from({ length: Math.min(4, sucursales - 1) }).map((_, i) => (
        <g key={i} transform={`translate(${380 + i * 56},${118})`}>
          <rect width={46} height={42} fill="#c9c2b4" stroke="#a59e90" />
          <rect x={8} y={18} width={30} height={24} fill="#8d8677" />
          <rect x={0} y={-6} width={46} height={8} fill={logo.color} />
        </g>
      ))}
      {/* Suelo y calle */}
      <rect y={160} width={ANCHO} height={100} fill="var(--suelo)" />
      <rect y={226} width={ANCHO} height={34} fill="#5a5a5a" />
      {Array.from({ length: 10 }).map((_, i) => (
        <rect key={i} x={i * 70 + 10} y={241} width={34} height={4} fill="#e8e8e8" />
      ))}
      {/* Taller */}
      <rect x={xT} y={72} width={anchoTaller} height={92} fill="#e6dfd2" stroke="#a89f8e" />
      <rect x={xT} y={60} width={anchoTaller} height={18} fill={logo.color} />
      <text x={xT + anchoTaller / 2} y={73} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 26)}</text>
      <rect x={xT + 14} y={96} width={anchoTaller * 0.55} height={68} fill={d.luces ? '#c9c0ad' : '#6b6456'} stroke="#8d8677" />
      {Array.from({ length: 6 }).map((_, i) => (
        <line key={i} x1={xT + 14} x2={xT + 14 + anchoTaller * 0.55} y1={104 + i * 10} y2={104 + i * 10} stroke="#a89f8e" strokeWidth={1} />
      ))}
      {/* Ventana de atención */}
      <rect x={xT + anchoTaller * 0.66} y={98} width={anchoTaller * 0.28} height={34} fill={d.luces ? '#fff3c4' : '#3e4a5e'} stroke="#8d8677" />
      {(d.personas.find((p) => p.rol === 'atencion')?.cantidad ?? 0) > 0 && <Persona x={xT + anchoTaller * 0.8} y={120} color={COLOR_ROL.atencion} esc={0.8} />}
      {/* Equipos en stock */}
      {Array.from({ length: Math.min(6, Math.ceil((d.extras.stock ?? 0) / 4)) }).map((_, i) => (
        <rect key={i} x={xT + anchoTaller - 30 - (i % 3) * 14} y={150 - Math.floor(i / 3) * 10} width={12} height={9} fill="#f8f8f8" stroke="#aaa" strokeWidth={0.6} />
      ))}
      {/* Técnicos en el taller */}
      {Array.from({ length: enTaller }).map((_, i) => (
        <Persona key={i} x={xT + 30 + i * 18} y={176} color={COLOR_ROL.tecnicos} esc={0.9} />
      ))}
      {/* Camionetas estacionadas */}
      {Array.from({ length: Math.min(5, parados) }).map((_, i) => (
        <Camioneta key={i} x={xT + anchoTaller + 20 + i * 72} y={176} color={logo.color} />
      ))}
      {/* Camionetas trabajando (en la calle) */}
      {Array.from({ length: Math.min(6, d.vehiculosAfuera) }).map((_, i) => (
        <Camioneta key={i} x={20 + i * 100} y={222} color={logo.color} mueve delay={i * 0.4} />
      ))}
      <Tablero x={ANCHO - 170} y={84} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={ANCHO / 2} y={8} texto={TEXTO_ALERTA[d.alerta]} />}
      {verano && <text x={470} y={22} fontSize={12} fill="#7a3d00" fontWeight={700} fontFamily="system-ui, sans-serif">Temporada alta ☀</text>}
      {invierno && <text x={470} y={22} fontSize={12} fill="var(--tinta-2)" fontWeight={700} fontFamily="system-ui, sans-serif">Temporada baja</text>}
    </g>
  );
}

// ---------------- Hogar: alarmas y monitoreo ----------------

function Alarmas({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const robo = d.alerta === 'robo';
  const lenta = d.alerta === 'centralLenta';
  const abonados = d.extras.abonados ?? 0;
  // Las casas del barrio crecen con los abonados (en escala: 10, 100, 1.000, 10.000...).
  const casas = Math.max(2, Math.min(6, Math.round(Math.log10(abonados + 1) * 1.4) + 1));
  const propia = (d.extras.centralPropia ?? 0) > 0;
  const ciudades = d.extras.sucursales ?? 1;
  const x0 = 30;
  const ancho = [200, 230, 260, 290, 300][d.etapa];
  const oper = d.personas.find((p) => p.rol === 'atencion')?.cantidad ?? 0;
  const pantallas = propia ? 8 : d.etapa >= 2 ? 6 : 4;
  const cols = pantallas / 2;
  const wx = x0 + 12;
  const ww = ancho * 0.58;
  const sw = (ww - 8 - (cols - 1) * 4) / cols;
  const parados = Math.max(0, d.vehiculos - d.vehiculosAfuera);
  const xAnt = x0 + ancho - 24;
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill="var(--cielo-noche)" />
      {Array.from({ length: 16 }).map((_, i) => <circle key={i} cx={(i * 41) % ANCHO + 8} cy={8 + ((i * 23) % 50)} r={1.1} fill="#fff" opacity={0.7} />)}
      <circle cx={420} cy={30} r={11} fill="#f4f1de" />
      <circle cx={425} cy={26} r={9} fill="var(--cielo-noche)" />
      {/* El barrio de los abonados: cada casa con su alarma activada */}
      {Array.from({ length: casas }).map((_, i) => {
        const x = 360 + i * 44;
        const asaltada = robo && i === 1;
        return (
          <g key={i} transform={`translate(${x},${112})`}>
            <path d="M-3 16 L18 0 L39 16 Z" fill="#5d4a6b" />
            <rect x={0} y={16} width={36} height={32} fill="#cdbfa8" stroke="#8d8677" strokeWidth={0.6} />
            <rect x={6} y={24} width={10} height={9} fill={asaltada ? '#ff6b6b' : '#ffe7a0'} />
            <rect x={22} y={30} width={9} height={18} fill="#7d5c3c" />
            <circle cx={31} cy={21} r={2.2} fill={asaltada ? '#ff3b3b' : '#3ddc84'} className="parpadea" style={{ animationDelay: `${i * 0.37}s` }} />
          </g>
        );
      })}
      {/* Suelo y calle */}
      <rect y={160} width={ANCHO} height={100} fill="var(--suelo)" />
      <rect y={226} width={ANCHO} height={34} fill="#5a5a5a" />
      {Array.from({ length: 10 }).map((_, i) => (
        <rect key={i} x={i * 70 + 10} y={241} width={34} height={4} fill="#e8e8e8" />
      ))}
      {/* La base: oficina con la central de monitoreo y el portón de las camionetas */}
      <line x1={xAnt} x2={xAnt} y1={64} y2={20} stroke="#9aa3ad" strokeWidth={2.5} />
      <line x1={xAnt - 7} x2={xAnt + 7} y1={34} y2={34} stroke="#9aa3ad" strokeWidth={2} />
      <line x1={xAnt - 5} x2={xAnt + 5} y1={46} y2={46} stroke="#9aa3ad" strokeWidth={2} />
      <circle cx={xAnt} cy={19} r={3} fill="#ff4d4d" className="parpadea" />
      <path d={`M${xAnt + 9} 12 a10 10 0 0 1 0 14 M${xAnt + 14} 8 a16 16 0 0 1 0 22`} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={1.5} className="parpadea" />
      <rect x={x0} y={78} width={ancho} height={86} fill="#dfe3ea" stroke="#9aa3ad" />
      <rect x={x0} y={64} width={ancho} height={18} fill={logo.color} />
      <text x={x0 + ancho / 2} y={77} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 26)}</text>
      <rect x={wx} y={90} width={ww} height={52} fill="#0d1726" stroke="#5c6b7a" />
      {Array.from({ length: pantallas }).map((_, i) => {
        const c = i % cols;
        const f = Math.floor(i / cols);
        const alerta = (robo && i === 0) || (lenta && i === pantallas - 1);
        return (
          <g key={i}>
            <rect x={wx + 4 + c * (sw + 4)} y={94 + f * 23} width={sw} height={19} fill={alerta ? '#7a1f1f' : '#16324f'} className={alerta ? 'parpadea' : undefined} />
            <path d={`M${wx + 7 + c * (sw + 4)} ${108 + f * 23} l${sw * 0.25} -6 l${sw * 0.2} 4 l${sw * 0.3} -7`} fill="none" stroke={alerta ? '#ffb3b3' : '#3ddc84'} strokeWidth={1.2} />
          </g>
        );
      })}
      {Array.from({ length: Math.min(4, oper) }).map((_, i) => (
        <Persona key={i} x={wx + 14 + i * Math.min(26, (ww - 20) / Math.max(1, Math.min(4, oper)))} y={152} color={COLOR_ROL.atencion} esc={0.8} activa delay={i * 0.3} />
      ))}
      <rect x={wx} y={156} width={ww} height={4} fill="#a47b52" />
      <rect x={x0 + ancho * 0.66} y={100} width={ancho * 0.28} height={64} fill="#b8b2a6" stroke="#8d8677" />
      {Array.from({ length: 5 }).map((_, i) => (
        <line key={i} x1={x0 + ancho * 0.66} x2={x0 + ancho * 0.94} y1={110 + i * 11} y2={110 + i * 11} stroke="#9a9488" strokeWidth={1} />
      ))}
      {/* Camionetas estacionadas y en la calle */}
      {Array.from({ length: Math.min(3, parados) }).map((_, i) => (
        <Camioneta key={i} x={x0 + ancho + 16 + i * 72} y={176} color={logo.color} />
      ))}
      {Array.from({ length: Math.min(6, d.vehiculosAfuera) }).map((_, i) => (
        <Camioneta key={i} x={20 + i * 100} y={222} color={logo.color} mueve delay={i * 0.4} />
      ))}
      {ciudades > 1 && (
        <g transform="translate(8,8)">
          <rect width={100} height={22} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={50} y={15} textAnchor="middle" fontSize={11.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">{ciudades} ciudades</text>
        </g>
      )}
      <Tablero x={ANCHO - 166} y={8} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={250} y={8} texto={TEXTO_ALERTA[d.alerta]} />}
    </g>
  );
}

// ---------------- Gastronomía: restaurante ----------------

function Restaurante({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const obra = (d.extras.obra ?? 0) > 0;
  const clausura = d.alerta === 'clausura';
  const abierto = d.luces;
  const mesas = Math.max(4, Math.min(12, Math.round((d.extras.mesas ?? 48) / 6)));
  const ocup = Math.max(0, Math.min(1, d.extras.ocupacion ?? 0));
  const ocupadas = Math.round(mesas * ocup);
  const coc = d.personas.find((p) => p.rol === 'cocina')?.cantidad ?? 0;
  const sal = d.personas.find((p) => p.rol === 'salon')?.cantidad ?? 0;
  const locales = d.extras.locales ?? 1;
  const xV = 110;
  const wV = 400;
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill={abierto ? 'var(--cielo-noche)' : 'var(--cielo-dia)'} />
      {abierto && Array.from({ length: 14 }).map((_, i) => <circle key={i} cx={(i * 47) % ANCHO + 12} cy={10 + ((i * 29) % 40)} r={1.2} fill="#fff" opacity={0.7} />)}
      {/* Edificio */}
      <rect x={70} y={22} width={480} height={190} fill="#b9876a" stroke="#8b5e45" />
      {Array.from({ length: 5 }).map((_, i) => (
        <rect key={i} x={96 + i * 92} y={32} width={48} height={30} fill={abierto ? '#ffd98a' : '#7f8fa3'} opacity={0.9} />
      ))}
      {/* Toldo */}
      <path d={`M${xV - 16} 72 H${xV + wV + 16} L${xV + wV + 4} 96 H${xV - 4} Z`} fill={logo.color} />
      {Array.from({ length: 12 }).map((_, i) => (
        <rect key={i} x={xV - 10 + i * 36} y={72} width={18} height={24} fill="#fff" opacity={0.25} />
      ))}
      <text x={ANCHO / 2} y={89} textAnchor="middle" fontSize={14} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 30)}</text>
      {/* Vidriera: el salón por dentro */}
      <rect x={xV} y={100} width={wV} height={104} fill={abierto ? '#ffe7b8' : '#56606e'} stroke="#5b3b2a" strokeWidth={3} />
      {/* Cocina al fondo */}
      <rect x={xV + 6} y={106} width={wV - 12} height={22} fill={abierto ? '#f3d7a2' : '#4b5462'} />
      {Array.from({ length: Math.min(6, coc) }).map((_, i) => (
        <Persona key={i} x={xV + 24 + i * 22} y={118} color={COLOR_ROL.cocina} gorro esc={0.75} activa={abierto && ocup > 0.5} delay={i * 0.15} />
      ))}
      {/* Mesas */}
      {Array.from({ length: mesas }).map((_, i) => {
        const col = i % 6;
        const fil = Math.floor(i / 6);
        const cx = xV + 40 + col * 64;
        const cy = 160 + fil * 30;
        const llena = i < ocupadas && abierto;
        return (
          <g key={i}>
            {llena && <Persona x={cx - 12} y={cy - 6} color={['#5b8bd6', '#d66a5b', '#5bb07e', '#c79a3c'][i % 4]} esc={0.7} />}
            {llena && <Persona x={cx + 12} y={cy - 6} color={['#9a6bd6', '#4fa3b5', '#d6905b', '#6b7bd6'][i % 4]} esc={0.7} />}
            <ellipse cx={cx} cy={cy + 4} rx={16} ry={5} fill="#fffaf0" stroke="#c9b48f" />
          </g>
        );
      })}
      {/* Mozos */}
      {abierto && Array.from({ length: Math.min(4, sal) }).map((_, i) => (
        <Persona key={i} x={xV + 70 + i * 90} y={186} color={COLOR_ROL.salon} esc={0.8} activa={ocup > 0.6} delay={i * 0.25} />
      ))}
      {/* Vereda */}
      <rect y={212} width={ANCHO} height={48} fill="#9a9a9a" />
      {/* Fila de espera */}
      {(d.alerta === 'fila' || d.alerta === 'filaMostrador') && Array.from({ length: 6 }).map((_, i) => <Persona key={i} x={30 + i * 14} y={224} color={['#5b8bd6', '#d66a5b', '#5bb07e'][i % 3]} esc={0.8} />)}
      {/* Motos de delivery */}
      {Array.from({ length: Math.min(3, d.vehiculos) }).map((_, i) => (
        <g key={i} transform={`translate(${ANCHO - 70 - i * 44},228)`}>
          <circle cx={6} cy={14} r={6} fill="#333" />
          <circle cx={30} cy={14} r={6} fill="#333" />
          <rect x={6} y={2} width={22} height={8} rx={3} fill="#e94e3c" />
          <rect x={16} y={-8} width={14} height={11} rx={2} fill="#f2b705" />
        </g>
      ))}
      {/* Obra */}
      {obra && (
        <g>
          {Array.from({ length: 7 }).map((_, i) => (
            <line key={i} x1={80 + i * 75} x2={80 + i * 75} y1={20} y2={212} stroke="#d9a400" strokeWidth={4} />
          ))}
          {Array.from({ length: 4 }).map((_, i) => (
            <line key={i} x1={70} x2={560} y1={40 + i * 50} y2={40 + i * 50} stroke="#d9a400" strokeWidth={4} />
          ))}
        </g>
      )}
      {clausura && (
        <g>
          <line x1={xV} y1={110} x2={xV + wV} y2={200} stroke="#f2c200" strokeWidth={10} />
          <line x1={xV} y1={200} x2={xV + wV} y2={110} stroke="#f2c200" strokeWidth={10} />
        </g>
      )}
      {locales > 1 && (
        <g transform="translate(8,8)">
          <rect width={92} height={22} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={46} y={15} textAnchor="middle" fontSize={11.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">{locales} locales</text>
        </g>
      )}
      <Tablero x={ANCHO - 166} y={8} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={ANCHO / 2} y={4} texto={TEXTO_ALERTA[d.alerta]} fondo={d.alerta === 'obra' ? '#f2c200' : '#dc3c3d'} tinta={d.alerta === 'obra' ? '#1a1a1a' : '#fff'} />}
    </g>
  );
}

// ---------------- Gastronomía: comida rápida ----------------

function Rapida({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const obra = (d.extras.obra ?? 0) > 0;
  const clausura = d.alerta === 'clausura';
  const abierto = d.luces;
  const ocup = Math.max(0, Math.min(1, d.extras.ocupacion ?? 0));
  const coc = d.personas.find((p) => p.rol === 'cocina')?.cantidad ?? 0;
  const sal = d.personas.find((p) => p.rol === 'salon')?.cantidad ?? 0;
  const locales = d.extras.locales ?? 1;
  const franquicias = d.extras.franquicias ?? 0;
  const xV = 80;
  const wV = 440;
  const cajas = Math.max(1, Math.min(4, sal));
  const enFila = abierto ? Math.round(ocup * 3) : 0;
  const colores = ['#e4572e', '#f2c14e', '#4f9d69', '#3a86ff'];
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill={abierto ? 'var(--cielo-dia)' : 'var(--cielo-noche)'} />
      {/* Local: frente de colores, cartel grande */}
      <rect x={50} y={36} width={500} height={176} fill="#f1ece4" stroke="#c9bfae" />
      <rect x={50} y={36} width={500} height={34} fill={logo.color} />
      <circle cx={80} cy={53} r={13} fill={logo.colorFondo} stroke="#fff" strokeWidth={2} />
      <text x={80} y={58} textAnchor="middle" fontSize={13} fontWeight={800} fill={logo.color} fontFamily="system-ui, sans-serif">{logo.inicial}</text>
      <text x={300} y={59} textAnchor="middle" fontSize={16} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 30)}</text>
      <rect x={xV} y={78} width={wV} height={128} fill={abierto ? '#fff6e0' : '#56606e'} stroke="#3d3d3d" strokeWidth={3} />
      {/* Carteles del menú arriba del mostrador */}
      {Array.from({ length: 3 }).map((_, k) => (
        <g key={k} transform={`translate(${xV + 16 + k * 96},${84})`}>
          <rect width={88} height={30} rx={2} fill="#222" />
          {Array.from({ length: 3 }).map((_, r) => (
            <g key={r}>
              <rect x={6} y={5 + r * 8} width={10} height={5} rx={1} fill={colores[(k + r) % colores.length]} />
              <rect x={20} y={7 + r * 8} width={40} height={1.6} fill="#ddd" />
              <rect x={68} y={6 + r * 8} width={14} height={3} fill="#ffd166" />
            </g>
          ))}
        </g>
      ))}
      {/* Cocina: planchas y freidoras */}
      <rect x={xV + 8} y={118} width={300} height={24} fill={abierto ? '#f0dcb6' : '#4b5462'} />
      {Array.from({ length: 3 }).map((_, i) => (
        <rect key={i} x={xV + 220 + i * 28} y={122} width={22} height={16} rx={2} fill="#8d99a6" stroke="#5c6b7a" strokeWidth={0.6} />
      ))}
      {Array.from({ length: Math.min(7, coc) }).map((_, i) => (
        <Persona key={i} x={xV + 22 + i * 26} y={132} color={COLOR_ROL.cocina} gorro esc={0.7} activa={abierto && ocup > 0.4} delay={i * 0.15} />
      ))}
      {/* Cajeros detrás del mostrador */}
      {Array.from({ length: cajas }).map((_, i) => (
        <Persona key={i} x={xV + 44 + i * 72} y={144} color={logo.color} esc={0.8} activa={abierto && ocup > 0.6} delay={i * 0.2} />
      ))}
      <rect x={xV + 8} y={150} width={300} height={4} fill="#e8e8e8" />
      <rect x={xV + 8} y={154} width={300} height={16} fill={logo.color} />
      {Array.from({ length: cajas }).map((_, i) => (
        <rect key={i} x={xV + 52 + i * 72} y={142} width={16} height={9} rx={1.5} fill="#333" />
      ))}
      {/* La fila frente a cada caja */}
      {Array.from({ length: cajas }).map((_, i) =>
        Array.from({ length: enFila }).map((_, j) => (
          <Persona key={`${i}-${j}`} x={xV + 44 + i * 72 + (j % 2 ? 4 : -4)} y={182 + j * 9} color={CLIENTES[(i * 3 + j) % CLIENTES.length]} esc={0.75} />
        )),
      )}
      {/* Mesas altas con banquetas */}
      {Array.from({ length: 2 }).map((_, i) => {
        const cx = xV + 350 + i * 52;
        const llena = abierto && ocup > 0.25 + i * 0.3;
        return (
          <g key={i}>
            {llena && <Persona x={cx - 12} y={170} color={CLIENTES[(i + 2) % CLIENTES.length]} esc={0.7} />}
            {llena && <Persona x={cx + 12} y={170} color={CLIENTES[(i + 4) % CLIENTES.length]} esc={0.7} />}
            <ellipse cx={cx} cy={174} rx={14} ry={4} fill="#fafafa" stroke="#bbb" />
            <rect x={cx - 1.5} y={174} width={3} height={24} fill="#777" />
            <rect x={cx - 20} y={190} width={10} height={3} fill="#777" />
            <rect x={cx + 10} y={190} width={10} height={3} fill="#777" />
          </g>
        );
      })}
      {/* Vereda */}
      <rect y={212} width={ANCHO} height={48} fill="#9a9a9a" />
      {d.alerta === 'filaMostrador' && Array.from({ length: 6 }).map((_, i) => <Persona key={i} x={30 + i * 14} y={224} color={CLIENTES[i % CLIENTES.length]} esc={0.8} />)}
      {/* Motos de delivery */}
      {Array.from({ length: Math.min(3, d.vehiculos) }).map((_, i) => (
        <g key={i} transform={`translate(${ANCHO - 70 - i * 44},228)`}>
          <circle cx={6} cy={14} r={6} fill="#333" />
          <circle cx={30} cy={14} r={6} fill="#333" />
          <rect x={6} y={2} width={22} height={8} rx={3} fill="#e94e3c" />
          <rect x={16} y={-8} width={14} height={11} rx={2} fill="#f2b705" />
        </g>
      ))}
      {obra && (
        <g>
          {Array.from({ length: 7 }).map((_, i) => (
            <line key={i} x1={60 + i * 80} x2={60 + i * 80} y1={34} y2={212} stroke="#d9a400" strokeWidth={4} />
          ))}
          {Array.from({ length: 4 }).map((_, i) => (
            <line key={i} x1={50} x2={550} y1={50 + i * 48} y2={50 + i * 48} stroke="#d9a400" strokeWidth={4} />
          ))}
        </g>
      )}
      {clausura && (
        <g>
          <line x1={xV} y1={84} x2={xV + wV} y2={200} stroke="#f2c200" strokeWidth={10} />
          <line x1={xV} y1={200} x2={xV + wV} y2={84} stroke="#f2c200" strokeWidth={10} />
        </g>
      )}
      {locales > 1 && (
        <g transform="translate(8,8)">
          <rect width={franquicias > 0 ? 170 : 92} height={22} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={franquicias > 0 ? 85 : 46} y={15} textAnchor="middle" fontSize={11.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">
            {locales} locales{franquicias > 0 ? ` (${franquicias} franquicias)` : ''}
          </text>
        </g>
      )}
      <Tablero x={ANCHO - 166} y={8} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={ANCHO / 2 - 20} y={4} texto={TEXTO_ALERTA[d.alerta]} fondo={d.alerta === 'obra' ? '#f2c200' : '#dc3c3d'} tinta={d.alerta === 'obra' ? '#1a1a1a' : '#fff'} />}
    </g>
  );
}

// ---------------- Comercio: supermercado y tienda de ropa ----------------

const ROPA_INVIERNO = ['#3b4a6b', '#6b3b3b', '#4a5d3b', '#2d2d2d', '#7a5a3a'];
const ROPA_VERANO = ['#f2a541', '#ef476f', '#2a9d8f', '#ffd166', '#5bb8e6'];
const PRODUCTOS = ['#e4572e', '#f2c14e', '#4f9d69', '#3a86ff', '#ef476f', '#f7f7f7'];
const CLIENTES = ['#5b8bd6', '#d66a5b', '#5bb07e', '#c79a3c', '#9a6bd6', '#4fa3b5'];

function Comercio({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const tienda = (d.extras.tienda ?? 0) > 0;
  const obra = (d.extras.obra ?? 0) > 0;
  const clausura = d.alerta === 'clausura';
  const abierto = d.luces;
  const locales = d.extras.locales ?? 1;
  const cuantos = (rol: string) => d.personas.find((x) => x.rol === rol)?.cantidad ?? 0;
  const clientes = abierto ? cuantos('cliente') : 0;
  const xV = 90;
  const wV = 460;
  const grande = (d.extras.super ?? 0) > 0;
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill="var(--cielo-dia)" />
      {/* Edificio */}
      <rect x={60} y={grande ? 18 : 30} width={520} height={grande ? 194 : 182} fill={tienda ? '#e8dccb' : '#d7dde3'} stroke="#9aa3ad" />
      {/* Cartel con el nombre */}
      <rect x={xV} y={grande ? 26 : 40} width={wV} height={30} rx={4} fill={logo.color} />
      <text x={ANCHO / 2} y={grande ? 46 : 60} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 32)}</text>
      {/* Vidriera: el local por dentro */}
      <rect x={xV} y={78} width={wV} height={130} fill={abierto ? '#fdf8ee' : '#5f6976'} stroke="#555" strokeWidth={3} />
      {tienda ? (
        <g>
          {/* Maniquíes en la vidriera: más prolijos con la vidriera nueva */}
          {Array.from({ length: 3 }).map((_, i) => {
            const colores = (d.extras.temporadaInvierno ?? 0) > 0 ? ROPA_INVIERNO : ROPA_VERANO;
            const fresca = (d.extras.vidriera ?? 1) > 0.6;
            return (
              <g key={i} transform={`translate(${xV + 40 + i * 46},150)`} opacity={fresca ? 1 : 0.65}>
                <circle cx={0} cy={-30} r={6} fill="#ddd" />
                <rect x={-9} y={-24} width={18} height={30} rx={4} fill={colores[(i * 2) % colores.length]} />
                <rect x={-7} y={6} width={14} height={20} fill={colores[(i * 2 + 1) % colores.length]} />
                <line x1={0} y1={26} x2={0} y2={48} stroke="#999" strokeWidth={2} />
              </g>
            );
          })}
          {/* Percheros */}
          {Array.from({ length: 3 }).map((_, r) => (
            <g key={r} transform={`translate(${xV + 200 + r * 82},104)`}>
              <line x1={0} y1={0} x2={70} y2={0} stroke="#777" strokeWidth={2} />
              {Array.from({ length: 8 }).map((_, i) => {
                const colores = (d.extras.temporadaInvierno ?? 0) > 0 ? ROPA_INVIERNO : ROPA_VERANO;
                return <rect key={i} x={3 + i * 8.4} y={2} width={7} height={26} rx={1.5} fill={colores[(i + r) % colores.length]} />;
              })}
            </g>
          ))}
          {/* Mostrador y vendedores */}
          <rect x={xV + wV - 70} y={170} width={60} height={22} fill="#a47b52" />
          {abierto && Array.from({ length: Math.min(4, cuantos('vendedor')) }).map((_, i) => (
            <Persona key={i} x={xV + 220 + i * 60} y={176} color="#2d2d2d" esc={0.85} activa={d.actividad > 0.4} delay={i * 0.2} />
          ))}
          {Array.from({ length: Math.min(9, clientes) }).map((_, i) => (
            <Persona key={i} x={xV + 190 + ((i * 37) % 230)} y={190 - (i % 2) * 6} color={CLIENTES[i % CLIENTES.length]} esc={0.8} />
          ))}
          {(d.alerta === 'rebajas' || d.alerta === 'liquidacion') && (
            <g transform={`translate(${xV + 12},84)`}>
              <rect width={130} height={26} rx={3} fill="#dc3c3d" />
              <text x={65} y={18} textAnchor="middle" fontSize={13} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{d.alerta === 'rebajas' ? 'REBAJAS' : 'LIQUIDACIÓN'}</text>
            </g>
          )}
        </g>
      ) : (
        <g>
          {/* Góndolas: más vacías con quiebres */}
          {Array.from({ length: 4 }).map((_, r) => (
            <g key={r} transform={`translate(${xV + 14},${88 + r * 20})`}>
              <rect width={wV - 150} height={4} y={14} fill="#8c96a0" />
              {Array.from({ length: 26 }).map((_, i) => {
                const lleno = ((i * 7 + r * 3) % 10) / 10 < (d.extras.gondola ?? 1);
                return lleno ? <rect key={i} x={2 + i * 11.6} y={2} width={9} height={12} rx={1} fill={PRODUCTOS[(i + r) % PRODUCTOS.length]} /> : null;
              })}
            </g>
          ))}
          {/* Cajas con cajeros y la fila */}
          {Array.from({ length: Math.min(6, Math.max(1, d.extras.cajas ?? 1)) }).map((_, i) => (
            <g key={i} transform={`translate(${xV + wV - 126 + (i % 3) * 40},${120 + Math.floor(i / 3) * 44})`}>
              <rect x={-12} y={8} width={26} height={12} fill="#55606c" />
              {abierto && <Persona x={0} y={4} color="#c0392b" esc={0.75} activa={d.actividad > 0.5} delay={i * 0.2} />}
            </g>
          ))}
          {abierto && Array.from({ length: Math.min(8, d.extras.fila ?? 0) }).map((_, i) => (
            <Persona key={`f${i}`} x={xV + wV - 136 - i * 13} y={198} color={CLIENTES[i % CLIENTES.length]} esc={0.75} />
          ))}
          {Array.from({ length: Math.min(8, clientes) }).map((_, i) => (
            <Persona key={i} x={xV + 30 + ((i * 41) % 260)} y={176 + (i % 2) * 14} color={CLIENTES[(i + 2) % CLIENTES.length]} esc={0.75} />
          ))}
        </g>
      )}
      {/* Vereda y peatones */}
      <rect y={212} width={ANCHO} height={48} fill="#9a9a9a" />
      {tienda && Array.from({ length: Math.min(12, cuantos('peaton')) }).map((_, i) => (
        <Persona key={i} x={20 + ((i * 53) % (ANCHO - 40))} y={232 + (i % 2) * 8} color={CLIENTES[(i + 1) % CLIENTES.length]} esc={0.8} activa delay={i * 0.3} />
      ))}
      {!tienda && Array.from({ length: Math.min(6, d.vehiculos) }).map((_, i) => (
        <g key={i} transform={`translate(${20 + i * 100},226)`}>
          <rect width={56} height={18} rx={5} fill={PRODUCTOS[i % PRODUCTOS.length]} />
          <circle cx={12} cy={19} r={5} fill="#333" />
          <circle cx={44} cy={19} r={5} fill="#333" />
        </g>
      ))}
      {obra && (
        <g>
          {Array.from({ length: 7 }).map((_, i) => (
            <line key={i} x1={70 + i * 80} x2={70 + i * 80} y1={20} y2={212} stroke="#d9a400" strokeWidth={4} />
          ))}
          {Array.from({ length: 4 }).map((_, i) => (
            <line key={i} x1={60} x2={580} y1={40 + i * 50} y2={40 + i * 50} stroke="#d9a400" strokeWidth={4} />
          ))}
        </g>
      )}
      {clausura && (
        <g>
          <line x1={xV} y1={90} x2={xV + wV} y2={200} stroke="#f2c200" strokeWidth={10} />
          <line x1={xV} y1={200} x2={xV + wV} y2={90} stroke="#f2c200" strokeWidth={10} />
        </g>
      )}
      {locales > 1 && (
        <g transform="translate(8,8)">
          <rect width={92} height={22} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={46} y={15} textAnchor="middle" fontSize={11.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">{locales} locales</text>
        </g>
      )}
      <Tablero x={ANCHO - 166} y={8} items={d.tablero} />
      {d.alerta && d.alerta !== 'rebajas' && d.alerta !== 'liquidacion' && TEXTO_ALERTA[d.alerta] && (
        <Cartel x={ANCHO / 2} y={4} texto={TEXTO_ALERTA[d.alerta]} fondo={d.alerta === 'obra' ? '#f2c200' : '#dc3c3d'} tinta={d.alerta === 'obra' ? '#1a1a1a' : '#fff'} />
      )}
    </g>
  );
}

// ---------------- Marca online: depósito, mesa de empaque y la camioneta del correo ----------------

function Caja({ x, y, w = 12, h = 9 }: { x: number; y: number; w?: number; h?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#d8b47a" stroke="#a7834c" strokeWidth={0.6} />
      <line x1={x + w / 2} x2={x + w / 2} y1={y} y2={y + h} stroke="#a7834c" strokeWidth={0.6} />
    </g>
  );
}

function Deposito({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const esperando = d.etapa === 0;
  const huelga = d.alerta === 'huelga';
  const ofertas = (d.extras.ofertas ?? 0) > 0;
  const llenas = Math.max(0, Math.min(1, d.extras.cajas ?? 0));
  const ancho = [300, 330, 380, 410, 440][d.etapa];
  const x0 = 30;
  const estantes = d.etapa >= 3 ? 4 : d.etapa >= 2 ? 3 : 2;
  const empaque = d.personas.find((p) => p.rol === 'empaque');
  const atencion = d.personas.find((p) => p.rol === 'atencion');
  const contenido = d.personas.find((p) => p.rol === 'contenido');
  const nEmpaque = esperando ? 0 : Math.min(6, empaque?.cantidad ?? 1);
  const nAtencion = Math.min(3, atencion?.cantidad ?? 0);
  const nContenido = Math.min(2, contenido?.cantidad ?? 0);
  const ocupado = (empaque?.ocupacion ?? 0) > 0.15;
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill="var(--cielo-dia)" />
      <rect y={176} width={ANCHO} height={84} fill="var(--suelo)" />
      <rect y={222} width={ANCHO} height={38} fill="#5a5a5a" />
      {Array.from({ length: 10 }).map((_, i) => (
        <rect key={i} x={i * 70 + 10} y={239} width={34} height={4} fill="#e8e8e8" />
      ))}
      {/* El depósito, abierto como una maqueta */}
      <rect x={x0} y={58} width={ancho} height={124} fill="#eef0f2" stroke="#9aa3ad" />
      <rect x={x0} y={46} width={ancho} height={18} fill={logo.color} />
      <text x={x0 + ancho / 2} y={59} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 30)}</text>
      {/* Estanterías con cajas */}
      {Array.from({ length: estantes }).map((_, i) => {
        const ex = x0 + 12 + i * 52;
        return (
          <g key={i}>
            <rect x={ex} y={72} width={44} height={104} fill="none" stroke="#7b8794" strokeWidth={2} />
            {[0, 1, 2, 3].map((r) => (
              <g key={r}>
                <line x1={ex} x2={ex + 44} y1={98 + r * 26} y2={98 + r * 26} stroke="#7b8794" strokeWidth={2} />
                {[0, 1, 2].map((c) => (((i * 5 + r * 3 + c * 7) % 10) / 10 < llenas ? <Caja key={c} x={ex + 2 + c * 14} y={86 + r * 26} /> : null))}
              </g>
            ))}
          </g>
        );
      })}
      {/* Mesa de empaque */}
      {(() => {
        const mx = x0 + 22 + estantes * 52;
        const mw = Math.max(90, ancho - (mx - x0) - 96);
        return (
          <g>
            <rect x={mx} y={146} width={mw} height={6} rx={1.5} fill="#a47b52" />
            <rect x={mx + 4} y={152} width={3} height={24} fill="#7d5c3c" />
            <rect x={mx + mw - 7} y={152} width={3} height={24} fill="#7d5c3c" />
            {!esperando && Array.from({ length: Math.min(5, 1 + Math.round(llenas * 4)) }).map((_, i) => <Caja key={i} x={mx + 8 + i * 16} y={137} w={13} h={9} />)}
            {Array.from({ length: nEmpaque }).map((_, i) => (
              <Persona key={i} x={mx + 14 + (i % 3) * ((mw - 28) / 2)} y={i < 3 ? 128 : 166} color={COLOR_ROL.empaque} activa={ocupado} delay={i * 0.3} esc={0.9} />
            ))}
          </g>
        );
      })()}
      {/* Escritorio: atención al cliente y contenido */}
      <g transform={`translate(${x0 + ancho - 86},${74})`}>
        <rect width={78} height={52} rx={3} fill="#f8f4ea" stroke="#c8bfae" />
        <rect x={6} y={34} width={66} height={4} fill="#a47b52" />
        {Array.from({ length: Math.max(1, nAtencion) }).map((_, i) => (
          <g key={i}>
            <rect x={10 + i * 22} y={25} width={12} height={9} rx={1} fill="#2b2f36" />
            {(nAtencion > 0 || esperando) && <Persona x={16 + i * 22} y={21} color={COLOR_ROL.soporte} esc={0.7} activa={(atencion?.ocupacion ?? 0) > 0.8} />}
          </g>
        ))}
      </g>
      {nContenido > 0 && (
        <g transform={`translate(${x0 + ancho - 86},${134})`}>
          <circle cx={14} cy={10} r={9} fill="none" stroke="#fff6c4" strokeWidth={3} />
          <rect x={13} y={19} width={2} height={20} fill="#555" />
          {Array.from({ length: nContenido }).map((_, i) => <Persona key={i} x={36 + i * 18} y={26} color={COLOR_ROL.contenido} esc={0.8} activa delay={i * 0.5} />)}
        </g>
      )}
      {/* Andén y camioneta del correo */}
      {!esperando && (
        <g>
          <rect x={x0 + ancho} y={150} width={18} height={30} fill="#b8bec6" />
          <Camioneta x={x0 + ancho + 26} y={158} color={huelga ? '#888' : '#e2a93b'} mueve={!huelga && ocupado} />
          {!huelga && ocupado && <Caja x={x0 + ancho + 4} y={141} />}
          {huelga && (
            <g transform={`translate(${x0 + ancho + 30},${136})`}>
              <rect width={56} height={16} rx={3} fill="#dc3c3d" />
              <text x={28} y={11.5} textAnchor="middle" fontSize={9.5} fill="#fff" fontWeight={800} fontFamily="system-ui, sans-serif">PARO</text>
            </g>
          )}
        </g>
      )}
      {/* Montaña de cajas en las semanas de ofertas */}
      {ofertas && (
        <g>
          {Array.from({ length: 9 }).map((_, i) => <Caja key={i} x={x0 + ancho + 10 + (i % 4) * 15 - Math.floor(i / 4) * 0} y={208 - Math.floor(i / 4) * 10} w={14} h={10} />)}
          <g transform={`translate(${x0 + 8},${18})`}>
            <rect width={96} height={22} rx={6} fill="#111" />
            <text x={48} y={15} textAnchor="middle" fontSize={12} fill="#ffd24a" fontWeight={800} fontFamily="system-ui, sans-serif">OFERTAS</text>
          </g>
        </g>
      )}
      {esperando && (
        <g transform={`translate(${x0 + ancho / 2 - 85},${188})`}>
          <rect width={170} height={22} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={85} y={15} textAnchor="middle" fontSize={11} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">Esperando el primer lote…</text>
        </g>
      )}
      <Tablero x={ANCHO - 166} y={8} items={d.tablero} />
      {d.alerta && d.alerta !== 'ofertas' && TEXTO_ALERTA[d.alerta] && <Cartel x={ANCHO / 2 - 40} y={8} texto={TEXTO_ALERTA[d.alerta]} />}
    </g>
  );
}

/** Un producto sobre la cinta: un aire (caja blanca con rejilla) o una prenda doblada. */
function Producto({ x, y, ropa, color }: { x: number; y: number; ropa: boolean; color: string }) {
  if (ropa) {
    return (
      <g transform={`translate(${x},${y})`}>
        <path d="M0 2 L4 0 H8 L12 2 L11 5 H9 V10 H3 V5 H1 Z" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth={0.5} />
      </g>
    );
  }
  return (
    <g transform={`translate(${x},${y})`}>
      <rect width={14} height={9} rx={1.5} fill="#f7f7f7" stroke="#9aa3ad" strokeWidth={0.6} />
      <line x1={2} x2={12} y1={6.5} y2={6.5} stroke="#9aa3ad" strokeWidth={0.6} />
      <line x1={2} x2={12} y1={4.5} y2={4.5} stroke="#c4cad1" strokeWidth={0.5} />
    </g>
  );
}

function Fabrica({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const ropa = (d.extras.ropa ?? 0) > 0;
  const lineas = Math.max(0, Math.min(3, d.extras.lineas ?? 0));
  const enObra = (d.extras.enObra ?? 0) > 0 || lineas === 0;
  const automatica = (d.extras.automatica ?? 0) > 0;
  const noche = (d.extras.noche ?? 0) > 0;
  const llenas = Math.max(0, Math.min(1, d.extras.cajas ?? 0));
  const parada = d.alerta === 'paroPlanta' || d.alerta === 'rotura' || d.alerta === 'faltaInsumo';
  const mueve = d.actividad > 0.05 && !parada;
  const ancho = [330, 360, 380, 420, 450][d.etapa];
  const x0 = 24;
  const operarios = d.personas.find((x) => x.rol === 'operario');
  const calidad = d.personas.find((x) => x.rol === 'calidad');
  const porLinea = lineas > 0 ? Math.max(1, Math.min(6, Math.round((operarios?.cantidad ?? 0) / lineas))) : 0;
  const nCalidad = Math.min(3, calidad?.cantidad ?? 0);
  const colores = ['#4f7cba', '#d9822b', '#2f9e85', '#c2577a'];
  // Techo en diente de sierra, típico de las fábricas.
  const dientes = Math.round(ancho / 46);
  const techo = Array.from({ length: dientes }).map((_, i) => {
    const a = x0 + (i * ancho) / dientes;
    const b = x0 + ((i + 1) * ancho) / dientes;
    return `M${a} 66 L${a} 46 L${b} 66 Z`;
  });
  const largoCinta = ancho - 150;
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill={noche ? 'var(--cielo-noche)' : 'var(--cielo-dia)'} />
      {noche && Array.from({ length: 14 }).map((_, i) => <circle key={i} cx={(i * 47) % ANCHO + 12} cy={8 + ((i * 29) % 34)} r={1.1} fill="#fff" opacity={0.7} />)}
      <rect y={186} width={ANCHO} height={74} fill="var(--suelo)" />
      <rect y={226} width={ANCHO} height={34} fill="#5a5a5a" />
      {Array.from({ length: 10 }).map((_, i) => (
        <rect key={i} x={i * 70 + 10} y={241} width={34} height={4} fill="#e8e8e8" />
      ))}
      {/* Chimenea */}
      <rect x={x0 + 18} y={14} width={14} height={40} fill="#8d6e63" stroke="#6d4c41" />
      {mueve && (
        <g className="activa">
          <circle cx={x0 + 25} cy={8} r={6} fill="#d7dbe0" opacity={0.8} />
          <circle cx={x0 + 33} cy={0} r={5} fill="#d7dbe0" opacity={0.6} />
        </g>
      )}
      {/* El galpón, abierto como una maqueta */}
      {techo.map((t, i) => <path key={i} d={t} fill="#b0bec5" stroke="#78909c" strokeWidth={0.8} />)}
      <rect x={x0} y={66} width={ancho} height={124} fill={noche ? '#e9e3c9' : '#eef0f2'} stroke="#9aa3ad" />
      <rect x={x0 + 40} y={66} width={Math.min(220, ancho - 80)} height={16} fill={logo.color} />
      <text x={x0 + 40 + Math.min(220, ancho - 80) / 2} y={78} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 28)}</text>
      {/* Líneas: una cinta con gente a los costados (y brazos de robot si es automática) */}
      {Array.from({ length: lineas }).map((_, li) => {
        const y = 108 + li * (lineas === 1 ? 0 : lineas === 2 ? 34 : 26) + (lineas === 1 ? 20 : 0);
        const cx = x0 + 16;
        return (
          <g key={li}>
            <rect x={cx} y={y} width={largoCinta} height={6} rx={3} fill="#455a64" />
            {Array.from({ length: Math.floor(largoCinta / 30) }).map((_, k) => <circle key={k} cx={cx + 6 + k * 30} cy={y + 3} r={1.6} fill="#90a4ae" />)}
            <svg x={cx} y={y - 11} width={largoCinta} height={12} overflow="hidden">
              <g className={mueve ? 'cinta-mueve' : undefined}>
                {Array.from({ length: Math.floor(largoCinta / 30) + 2 }).map((_, k) => <Producto key={k} x={-30 + k * 30} y={ropa ? 1 : 2} ropa={ropa} color={colores[(k + li) % colores.length]} />)}
              </g>
            </svg>
            {automatica && li === 0 && [0.3, 0.6].map((f, k) => (
              <g key={k} transform={`translate(${cx + largoCinta * f},${y - 22})`}>
                <rect x={-3} y={-6} width={6} height={10} fill="#ff9800" />
                <line x1={0} y1={-6} x2={10} y2={-14} stroke="#ff9800" strokeWidth={3} strokeLinecap="round" className={mueve ? 'activa' : undefined} />
              </g>
            ))}
            {Array.from({ length: porLinea }).map((_, k) => (
              <Persona key={k} x={cx + 22 + k * ((largoCinta - 40) / Math.max(1, porLinea - 1 || 1))} y={y + 18} color={COLOR_ROL.operario} activa={mueve} esc={0.78} gorro delay={(k + li) * 0.2} />
            ))}
          </g>
        );
      })}
      {/* Control de calidad al final de la línea */}
      {lineas > 0 && (
        <g transform={`translate(${x0 + 22 + largoCinta},${118})`}>
          <rect width={30} height={26} rx={2} fill="#e0f2f1" stroke="#80cbc4" />
          <text x={15} y={16} textAnchor="middle" fontSize={8} fontWeight={700} fill="#00796b" fontFamily="system-ui, sans-serif">QC</text>
          {Array.from({ length: nCalidad }).map((_, k) => <Persona key={k} x={8 + k * 10} y={40} color={COLOR_ROL.calidad} esc={0.7} activa={mueve} delay={k * 0.4} />)}
        </g>
      )}
      {/* Stock en pallets */}
      <g transform={`translate(${x0 + ancho - 92},${150})`}>
        {Array.from({ length: 3 }).map((_, c) => (
          <g key={c}>
            <rect x={c * 28} y={34} width={26} height={4} fill="#a47b52" />
            {Array.from({ length: 3 }).map((_, r) => ((c * 3 + r) / 9 < llenas ? <Caja key={r} x={c * 28 + 1} y={24 - r * 10} w={24} h={10} /> : null))}
          </g>
        ))}
      </g>
      {/* Andén y camión */}
      {d.vehiculos > 0 && (
        <g>
          <rect x={x0 + ancho} y={156} width={16} height={34} fill="#b8bec6" />
          <Camioneta x={x0 + ancho + 22} y={168} color={logo.color} mueve={d.vehiculosAfuera > 0 && mueve} />
        </g>
      )}
      {/* Obra: andamio y grúa */}
      {enObra && (
        <g>
          <g transform={`translate(${x0 + ancho - 40},${6})`}>
            <rect x={0} y={0} width={4} height={62} fill="#f9a825" />
            <rect x={-30} y={0} width={70} height={4} fill="#f9a825" />
            <line x1={34} y1={4} x2={34} y2={28} stroke="#555" strokeWidth={1} />
            <rect x={28} y={28} width={12} height={8} fill="#8d6e63" />
          </g>
          {lineas === 0 && (
            <g transform={`translate(${x0 + ancho / 2 - 90},${150})`}>
              <rect width={180} height={22} rx={6} fill="rgba(0,0,0,0.55)" />
              <text x={90} y={15} textAnchor="middle" fontSize={11} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">Obra: instalando la línea…</text>
            </g>
          )}
        </g>
      )}
      {d.alerta === 'corte' && <rect x={x0} y={66} width={ancho} height={124} fill="rgba(0,0,0,0.25)" />}
      <Tablero x={ANCHO - 166} y={8} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={ANCHO / 2 - 40} y={8} texto={TEXTO_ALERTA[d.alerta]} />}
    </g>
  );
}

// ---------------- Biotecnología: laboratorio ----------------

/** Un frasco de laboratorio (medicamentos) o un prototipo con pantalla (dispositivos). */
function Muestra({ x, y, dispositivo, color }: { x: number; y: number; dispositivo: boolean; color: string }) {
  if (dispositivo)
    return (
      <g transform={`translate(${x},${y})`}>
        <rect x={-6} y={-9} width={12} height={9} rx={1.5} fill="#cfd8dc" stroke="#78909c" strokeWidth={0.6} />
        <rect x={-4} y={-7} width={8} height={4} fill={color} opacity={0.85} />
      </g>
    );
  return (
    <g transform={`translate(${x},${y})`}>
      <path d="M-2 -10 L2 -10 L2 -6 L5 0 L-5 0 L-2 -6 Z" fill="rgba(255,255,255,0.75)" stroke="#90a4ae" strokeWidth={0.6} />
      <path d="M-3.4 -3 L3.4 -3 L5 0 L-5 0 Z" fill={color} />
    </g>
  );
}

function Laboratorio({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const dispositivo = (d.extras.dispositivo ?? 0) > 0;
  const propio = (d.extras.laboratorio ?? 0) > 0;
  const ensayos = d.extras.ensayos ?? 0;
  const mercado = d.extras.mercado ?? 0;
  const enObra = (d.extras.obra ?? 0) > 0;
  const exito = (d.extras.exito ?? 0) > 0;
  const mueve = d.actividad > 0.05 && d.alerta !== 'frenado';
  const cient = d.personas.find((x) => x.rol === 'cientifico');
  const clin = d.personas.find((x) => x.rol === 'clinica');
  const nCient = Math.min(12, cient?.cantidad ?? 0);
  const nClin = Math.min(4, clin?.cantidad ?? 0);
  const x0 = 24;
  const ancho = propio ? 400 : 330;
  const techo = 92;
  const bancos = Math.max(1, Math.min(4, Math.ceil(Math.max(1, nCient) / 3)));
  const anchoBanco = Math.min(70, (ancho - 150) / bancos - 10);
  const colores = ['#7e57c2', '#26a69a', '#ef5350', '#42a5f5', '#ffca28'];
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill={d.luces ? 'var(--cielo-dia)' : 'var(--cielo-noche)'} />
      <rect y={186} width={ANCHO} height={74} fill="var(--suelo)" />
      <rect y={226} width={ANCHO} height={34} fill="#5a5a5a" />
      {Array.from({ length: 10 }).map((_, i) => (
        <rect key={i} x={i * 70 + 10} y={241} width={34} height={4} fill="#e8e8e8" />
      ))}
      {/* El edificio: en la incubadora, un piso de un edificio compartido; después, tu laboratorio. */}
      {!propio ? (
        <g>
          <rect x={x0} y={22} width={ancho} height={techo - 22} fill="#cfd8dc" stroke="#90a4ae" />
          {Array.from({ length: 2 }).map((_, f) =>
            Array.from({ length: 7 }).map((_, k) => <rect key={`${f}-${k}`} x={x0 + 14 + k * ((ancho - 28) / 7)} y={30 + f * 30} width={(ancho - 28) / 7 - 10} height={20} rx={2} fill={(f + k) % 3 === 0 ? '#fff6c8' : '#9fb7c9'} />),
          )}
          <rect x={x0 + ancho / 2 - 100} y={6} width={200} height={18} rx={3} fill="#37474f" />
          <text x={x0 + ancho / 2} y={20} textAnchor="middle" fontSize={10} fontWeight={700} fill="#fff" fontFamily="system-ui, sans-serif">INCUBADORA DE BIOTECNOLOGÍA</text>
        </g>
      ) : (
        <g>
          <path d={`M${x0 - 6} ${techo} L${x0 + ancho / 2} ${techo - 30} L${x0 + ancho + 6} ${techo} Z`} fill="#b0bec5" stroke="#78909c" />
          <rect x={x0 + ancho - 70} y={techo - 34} width={10} height={20} fill="#90a4ae" />
        </g>
      )}
      {/* La sala, abierta como una maqueta */}
      <rect x={x0} y={techo} width={ancho} height={190 - techo} fill={d.luces ? '#f3f7f9' : '#e6e2c8'} stroke="#9aa3ad" />
      <rect x={x0 + 30} y={techo} width={Math.min(220, ancho - 60)} height={14} fill={logo.color} />
      <text x={x0 + 30 + Math.min(220, ancho - 60) / 2} y={techo + 11} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 28)}</text>
      {/* Equipo clínico y regulatorio: un escritorio con papeles */}
      <g transform={`translate(${x0 + 12},${150})`}>
        <rect x={0} y={10} width={58} height={5} rx={1.5} fill="#a47b52" />
        <rect x={4} y={15} width={3} height={24} fill="#7d5c3c" />
        <rect x={51} y={15} width={3} height={24} fill="#7d5c3c" />
        <rect x={8} y={-4} width={16} height={12} rx={1.5} fill="#2b2f36" />
        <rect x={30} y={4} width={12} height={6} fill="#fafafa" stroke="#bbb" strokeWidth={0.5} />
        <rect x={32} y={2} width={12} height={6} fill="#fafafa" stroke="#bbb" strokeWidth={0.5} />
        {Array.from({ length: nClin }).map((_, k) => (
          <Persona key={k} x={10 + k * 13} y={30} color={COLOR_ROL.clinica} esc={0.75} activa={mueve && (clin?.ocupacion ?? 0) > 0.3} delay={k * 0.3} />
        ))}
      </g>
      {/* Mesadas con frascos o prototipos y la gente que trabaja en ellas */}
      {Array.from({ length: bancos }).map((_, b) => {
        const bx = x0 + 90 + b * (anchoBanco + 10);
        const gente = Math.max(0, Math.min(3, nCient - b * 3));
        return (
          <g key={b}>
            {Array.from({ length: gente }).map((_, k) => (
              <Persona key={k} x={bx + 12 + k * ((anchoBanco - 20) / 2)} y={150} color={COLOR_ROL.cientifico} esc={0.8} activa={mueve && (cient?.ocupacion ?? 0) > 0.3} delay={(b + k) * 0.25} />
            ))}
            <rect x={bx} y={160} width={anchoBanco} height={6} rx={1.5} fill="#eceff1" stroke="#90a4ae" />
            <rect x={bx + 2} y={166} width={anchoBanco - 4} height={22} fill="#b0bec5" />
            {Array.from({ length: Math.max(1, Math.floor(anchoBanco / 16)) }).map((_, k) => (
              <Muestra key={k} x={bx + 8 + k * 16} y={160} dispositivo={dispositivo} color={colores[(b + k) % colores.length]} />
            ))}
          </g>
        );
      })}
      {/* Campana de laboratorio (o banco de pruebas) */}
      <g transform={`translate(${x0 + ancho - 46},${118})`}>
        <rect x={0} y={0} width={36} height={70} fill="#cfd8dc" stroke="#78909c" />
        <rect x={4} y={8} width={28} height={30} fill="rgba(178,235,242,0.7)" stroke="#78909c" strokeWidth={0.6} />
        {mueve && <circle cx={18} cy={30} r={3} fill={dispositivo ? '#42a5f5' : '#66bb6a'} className="parpadea" />}
        <text x={18} y={56} textAnchor="middle" fontSize={7} fontWeight={700} fill="#455a64" fontFamily="system-ui, sans-serif">{dispositivo ? 'PRUEBAS' : 'CAMPANA'}</text>
      </g>
      {/* Hospital donde se hace el ensayo */}
      {ensayos > 0 && (
        <g transform={`translate(${x0 + ancho + 30},${112})`}>
          <rect x={0} y={0} width={120} height={78} fill="#fafafa" stroke="#b0bec5" />
          <rect x={48} y={-14} width={24} height={16} fill="#fafafa" stroke="#b0bec5" />
          <rect x={57} y={-11} width={6} height={10} fill="#e53935" />
          <rect x={55} y={-9} width={10} height={6} fill="#e53935" />
          {Array.from({ length: 2 }).map((_, f) =>
            Array.from({ length: 4 }).map((_, k) => <rect key={`${f}-${k}`} x={10 + k * 27} y={10 + f * 22} width={16} height={12} rx={1.5} fill={d.luces ? '#bbdefb' : '#fff6c8'} />),
          )}
          <rect x={48} y={56} width={24} height={22} fill="#90a4ae" />
          <rect x={10} y={-34} width={100} height={16} rx={4} fill="#1f2a37" />
          <text x={60} y={-23} textAnchor="middle" fontSize={9} fontWeight={700} fill="#e8f1fb" fontFamily="system-ui, sans-serif">{ensayos === 1 ? 'Ensayo en curso' : `${ensayos} ensayos en curso`}</text>
        </g>
      )}
      {/* Lo que ya se vende sale en camioneta */}
      {mercado > 0 && <Camioneta x={ensayos > 0 ? 470 : x0 + ancho + 40} y={200} color={logo.color} mueve={mueve} />}
      {enObra && (
        <g transform={`translate(${x0 + ancho / 2 - 80},${130})`}>
          <rect width={160} height={22} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={80} y={15} textAnchor="middle" fontSize={11} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">Obra: armando el laboratorio…</text>
        </g>
      )}
      <Tablero x={ANCHO - 166} y={8} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={ANCHO / 2 - 40} y={propio ? 30 : 40} texto={TEXTO_ALERTA[d.alerta]} />}
      {!d.alerta && exito && <Cartel x={ANCHO / 2 - 40} y={propio ? 30 : 40} texto="✓ ¡Salió bien!" fondo="#0aac23" />}
    </g>
  );
}

// ---------------- Servicios: consultora, agencia o software a medida ----------------

/** Alguien que sale con un maletín (a trabajar en la oficina del cliente). */
function ConMaletin({ x, y, color, delay }: { x: number; y: number; color: string; delay: number }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <g className="camina" style={{ animationDelay: `${delay}s` }}>
        <Persona x={0} y={0} color={color} />
        <rect x={6} y={5} width={8} height={6} rx={1} fill="#5a3e2b" />
        <rect x={8.5} y={3.5} width={3} height={2} rx={0.8} fill="none" stroke="#5a3e2b" strokeWidth={0.8} />
      </g>
    </g>
  );
}

function Servicios({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const rubro = d.extras.rubro ?? 0; // 0 consultora, 1 agencia, 2 software a medida
  const reuniones = d.extras.reuniones ?? 0;
  const enClientes = d.extras.enClientes ?? 0;
  const premios = d.extras.premios ?? 0;
  const gerentes = d.personas.find((p) => p.rol === 'gerentes');
  const equipo = d.personas.filter((p) => p.rol !== 'gerentes');
  const totalEquipo = equipo.reduce((s, p) => s + p.cantidad, 0);
  const tope = [1, 5, 9, 12, 12][d.etapa];
  const gente = figuras({ ...d, personas: equipo }, Math.min(tope, totalEquipo));
  const enSala = Math.min(4, Math.max(reuniones > 0 ? 2 : 0, Math.min(gerentes?.cantidad ?? 0, 1 + reuniones)));
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const dibujados = gente.length + enSala;
  const extra = Math.max(0, total - dibujados - Math.min(3, enClientes));
  const esc = [1.6, 1.4, 1.15, 1.0, 1.0][d.etapa];
  const pared = rubro === 1 ? ['#f3e9e2', '#f4ece6', '#f1ebe7', '#ece8e6', '#e9e6e4'][d.etapa] : ['#efe3cf', '#e9e4dc', '#e5e9ee', '#e0e6ec', '#dce3ea'][d.etapa];
  const porFila = Math.max(1, Math.ceil(gente.length / (gente.length > 6 ? 2 : 1)));
  const filas = [gente.slice(0, porFila), gente.slice(porFila)].filter((f) => f.length > 0);
  const conSala = d.etapa >= 2;
  const xEquipo = conSala ? 400 : ANCHO / 2;
  const anchoEquipo = conSala ? 300 : 460;
  const POSTERS = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b'];
  const NOTAS = ['#ffd166', '#a0e7a0', '#9ad0f5', '#f7a8b8'];
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill={pared} />
      {/* Ventanal de la ciudad en las oficinas grandes */}
      {d.etapa >= 3 && (
        <g>
          <rect x={220} y={14} width={300} height={70} fill="#a9cdea" />
          {Array.from({ length: 8 }).map((_, i) => (
            <rect key={i} x={228 + i * 36} y={84 - (20 + ((i * 29) % 44))} width={26} height={20 + ((i * 29) % 44)} fill="#7f96ad" opacity={0.8} />
          ))}
          {Array.from({ length: 4 }).map((_, i) => (
            <line key={i} x1={220 + i * 100} x2={220 + i * 100} y1={14} y2={84} stroke="#6b7c8c" strokeWidth={3} />
          ))}
        </g>
      )}
      {/* Lo propio de cada rubro, en la pared */}
      {rubro === 0 && d.etapa >= 1 && (
        <g transform={`translate(${conSala ? 236 : 60},${d.etapa >= 3 ? 92 : 34})`}>
          <rect width={92} height={56} rx={3} fill="#fafafa" stroke="#9aa5b1" />
          {[18, 30, 24, 40].map((h, i) => <rect key={i} x={12 + i * 18} y={48 - h} width={12} height={h} fill={i === 3 ? logo.color : '#90a4ae'} />)}
          <text x={46} y={10} textAnchor="middle" fontSize={7} fill="#455a64" fontFamily="system-ui, sans-serif">diagnóstico</text>
        </g>
      )}
      {rubro === 1 && d.etapa >= 1 && (
        <g transform={`translate(${conSala ? 236 : 40},${d.etapa >= 3 ? 92 : 30})`}>
          {POSTERS.slice(0, d.etapa >= 2 ? 5 : 3).map((c, i) => (
            <g key={i} transform={`translate(${i * 30},${(i % 2) * 8}) rotate(${(i % 3) - 1} 12 16)`}>
              <rect width={24} height={32} fill={c} stroke="#fff" strokeWidth={2} />
              <circle cx={12} cy={13} r={5} fill="#fff" opacity={0.6} />
            </g>
          ))}
        </g>
      )}
      {rubro === 1 && premios > 0 && (
        <g transform={`translate(${conSala ? 400 : 330},${d.etapa >= 3 ? 104 : 62})`}>
          <rect x={-6} y={22} width={premios * 18 + 8} height={4} fill="#8d6e63" />
          {Array.from({ length: Math.min(5, premios) }).map((_, i) => (
            <g key={i} transform={`translate(${i * 18},0)`}>
              <path d="M2 4 h10 v4 a5 5 0 0 1 -10 0 z" fill="#f2c14e" stroke="#c99a1e" strokeWidth={0.6} />
              <rect x={5.5} y={13} width={3} height={5} fill="#c99a1e" />
              <rect x={3} y={18} width={8} height={4} fill="#5d4037" />
            </g>
          ))}
        </g>
      )}
      {rubro === 2 && d.etapa >= 1 && (
        <g transform={`translate(${conSala ? 236 : 50},${d.etapa >= 3 ? 90 : 28})`}>
          <rect width={110} height={60} rx={3} fill="#fafafa" stroke="#9aa5b1" />
          {['Por hacer', 'Haciendo', 'Listo'].map((t, i) => (
            <g key={t}>
              <text x={6 + i * 36} y={10} fontSize={6} fill="#546e7a" fontFamily="system-ui, sans-serif">{t}</text>
              {Array.from({ length: 3 - i + (i === 2 ? 1 : 0) }).map((_, j) => (
                <rect key={j} x={6 + i * 36} y={15 + j * 11} width={26} height={8} fill={NOTAS[(i + j) % NOTAS.length]} />
              ))}
            </g>
          ))}
        </g>
      )}
      {/* Piso */}
      <rect y={150} width={ANCHO} height={110} fill={d.etapa >= 2 ? (rubro === 1 ? '#cfc6be' : '#c9ced4') : '#c8a882'} />
      {/* Sala de reuniones vidriada: los gerentes preparando propuestas */}
      {conSala && (
        <g transform="translate(18,40)">
          <rect width={196} height={180} fill="#d6eaf5" opacity={0.55} stroke="#8fb3c9" strokeWidth={3} />
          <text x={98} y={16} textAnchor="middle" fontSize={10} fill="#456" fontWeight={700} fontFamily="system-ui, sans-serif">{reuniones > 0 ? `Preparando ${reuniones} ${reuniones === 1 ? 'propuesta' : 'propuestas'}` : 'Sala de reuniones'}</text>
          <rect x={30} y={30} width={136} height={56} rx={3} fill="#fafafa" stroke="#9aa5b1" />
          {reuniones > 0 && <path d="M44 74 L70 58 L96 66 L124 44 L150 40" fill="none" stroke={logo.color} strokeWidth={3} />}
          <ellipse cx={98} cy={140} rx={64} ry={16} fill="#8d6e63" />
          {Array.from({ length: enSala }).map((_, i) => (
            <Persona key={i} x={52 + i * 31} y={124} color={COLOR_ROL.gerentes} activa={reuniones > 0} esc={1.4} delay={i * 0.3} />
          ))}
        </g>
      )}
      {/* El equipo trabajando */}
      {filas.map((fila, k) => {
        const y = filas.length === 1 ? 225 : k === 0 ? 196 : 240;
        const e2 = filas.length === 1 ? esc : esc * (k === 0 ? 0.85 : 1);
        const ancho = Math.min(anchoEquipo, fila.length * 62 * e2);
        return fila.map((g, i) => {
          const x = xEquipo - ancho / 2 + (ancho / fila.length) * (i + 0.5);
          return <Puesto key={`${k}-${i}`} x={x} y={y - 18 * e2} esc={e2} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.7} caida={false} delay={(i % 5) * 0.2 + k * 0.1} />;
        });
      })}
      {/* Gerente solo (sin sala todavía) */}
      {!conSala && gerentes && gerentes.cantidad > 0 && d.etapa >= 1 && (
        <Persona x={70} y={214} color={COLOR_ROL.gerentes} activa esc={esc} />
      )}
      {/* Consultores que salen a lo de los clientes */}
      {enClientes > 0 && (
        <g>
          <rect x={ANCHO - 44} y={104} width={34} height={78} fill="#7a5a3a" />
          <circle cx={ANCHO - 16} cy={146} r={2} fill="#f2c14e" />
          {Array.from({ length: Math.min(3, enClientes) }).map((_, i) => (
            <ConMaletin key={i} x={ANCHO - 70 - i * 22} y={204 + (i % 2) * 6} color={COLOR_ROL.seniors} delay={i * 0.4} />
          ))}
          <g transform={`translate(${ANCHO - 150},${232})`}>
            <rect width={136} height={20} rx={6} fill="rgba(0,0,0,0.55)" />
            <text x={68} y={14} textAnchor="middle" fontSize={11} fill="#fff" fontFamily="system-ui, sans-serif">{enClientes} en lo de clientes</text>
          </g>
        </g>
      )}
      {extra > 0 && (
        <g transform={`translate(${enClientes > 0 ? ANCHO - 280 : ANCHO - 120},${ALTO - 28})`}>
          <rect width={110} height={20} rx={6} fill="rgba(0,0,0,0.6)" />
          <text x={55} y={14} textAnchor="middle" fontSize={11} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{extra} personas más</text>
        </g>
      )}
      <Tablero x={ANCHO - 206} y={10} items={d.tablero} />
      {d.etapa < 2 && (
        <g transform={`translate(${d.etapa === 0 ? 240 : 230},${d.etapa === 0 ? 40 : 110})`}>
          <rect width={130} height={28} rx={6} fill={logo.color} />
          <text x={65} y={18.5} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 18)}</text>
        </g>
      )}
      {d.etapa === 0 && (
        <g>
          <rect x={40} y={30} width={110} height={80} rx={4} fill="#bfe0f7" stroke="#8a7a62" strokeWidth={3} />
          <line x1={95} x2={95} y1={30} y2={110} stroke="#8a7a62" strokeWidth={3} />
        </g>
      )}
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={ANCHO / 2} y={8} texto={TEXTO_ALERTA[d.alerta]} />}
    </g>
  );
}

/** Centro médico (sala de espera, consultorios, imágenes) o laboratorio (extracción y mesada con analizadores). */
function Salud({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const lab = (d.extras.rubro ?? 0) === 1;
  const obra = (d.extras.obra ?? 0) > 0;
  const consultorios = Math.max(1, Math.min(lab ? 4 : 6, d.extras.consultorios ?? 1));
  const sala = Math.min(10, d.extras.sala ?? 0);
  const cant = (rol: string) => d.personas.find((p) => p.rol === rol)?.cantidad ?? 0;
  const ocup = (rol: string) => d.personas.find((p) => p.rol === rol)?.ocupacion ?? 0;
  const profesional = lab ? 'bioquimicos' : 'medicos';
  const recepcion = lab ? 'extraccionistas' : 'enfermeria';
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const anchoBox = 300 / consultorios;
  const xBoxes = 320;
  const enBoxes = Math.min(consultorios, cant(profesional) + (lab ? cant('tecnicos') : 0));
  const dibujados = enBoxes + Math.min(3, cant(recepcion)) + Math.min(2, cant('administracion')) + (lab ? 0 : Math.min(3, cant('tecnicos')));
  const extra = Math.max(0, total - dibujados);
  const equipos: { id: string; color: string; t: string }[] = lab
    ? Array.from({ length: Math.min(5, d.extras.analizadores ?? 0) }).map((_, i) => ({ id: `a${i}`, color: ['#cfd8dc', '#b0bec5', '#d7ccc8', '#c5cae9', '#b2dfdb'][i], t: '' }))
    : [
        ...((d.extras.ecografo ?? 0) > 0 ? [{ id: 'eco', color: '#cfd8dc', t: 'Eco' }] : []),
        ...((d.extras.rayos ?? 0) > 0 ? [{ id: 'rx', color: '#b0bec5', t: 'Rx' }] : []),
        ...((d.extras.tomografo ?? 0) > 0 ? [{ id: 'tc', color: '#e0e0e0', t: 'TC' }] : []),
        ...((d.extras.resonador ?? 0) > 0 ? [{ id: 'rm', color: '#eceff1', t: 'RM' }] : []),
      ];
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill={lab ? '#eef4f7' : '#eaf3f1'} />
      {/* Cartel con la cruz (o el tubo) y el nombre */}
      <g transform="translate(24,14)">
        <rect width={180} height={30} rx={6} fill={logo.color} />
        {lab ? (
          <g transform="translate(10,5)"><rect x={6} y={0} width={8} height={20} rx={4} fill="#fff" /><rect x={6} y={11} width={8} height={9} rx={4} fill="#e57373" /></g>
        ) : (
          <g transform="translate(10,5)"><rect x={7} y={0} width={6} height={20} fill="#fff" /><rect x={0} y={7} width={20} height={6} fill="#fff" /></g>
        )}
        <text x={104} y={20} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 20)}</text>
      </g>
      {/* Piso */}
      <rect y={150} width={ANCHO} height={110} fill={lab ? '#d5dde3' : '#d3e0dc'} />
      {/* Recepción y sala de espera */}
      <rect x={20} y={128} width={110} height={30} rx={3} fill="#9fb3bd" />
      <text x={75} y={147} textAnchor="middle" fontSize={9} fill="#fff" fontFamily="system-ui, sans-serif">{lab ? 'Extracciones' : 'Recepción'}</text>
      {Array.from({ length: Math.min(3, cant(recepcion)) }).map((_, i) => (
        <Persona key={i} x={40 + i * 30} y={118} color={COLOR_ROL[recepcion]} activa={ocup(recepcion) > 0.5} esc={0.9} delay={i * 0.3} />
      ))}
      {Array.from({ length: Math.min(2, cant('administracion')) }).map((_, i) => (
        <Persona key={i} x={150 + i * 22} y={118} color={COLOR_ROL.administracion} esc={0.85} delay={i * 0.4} />
      ))}
      <rect x={20} y={214} width={260} height={8} rx={3} fill="#8d9ba3" />
      {Array.from({ length: sala }).map((_, i) => (
        <Persona key={i} x={34 + i * 25} y={198} color={['#e0a96d', '#9575cd', '#64b5f6', '#81c784', '#f06292'][i % 5]} esc={0.9} activa={!obra} delay={i * 0.2} />
      ))}
      {sala === 0 && !obra && <text x={150} y={240} textAnchor="middle" fontSize={10} fill="#607d8b" fontFamily="system-ui, sans-serif">Sala de espera vacía</text>}
      {/* Consultorios o boxes, cada uno con su profesional */}
      {Array.from({ length: consultorios }).map((_, i) => {
        const x = xBoxes + i * anchoBox;
        const ocupado = i < enBoxes;
        return (
          <g key={i}>
            <rect x={x + 3} y={80} width={anchoBox - 6} height={76} fill="#fafafa" stroke="#9aa5b1" strokeWidth={1.5} />
            {lab ? (
              <rect x={x + 8} y={124} width={anchoBox - 16} height={10} fill="#90a4ae" />
            ) : (
              <rect x={x + 10} y={132} width={Math.min(36, anchoBox - 20)} height={10} rx={3} fill="#80cbc4" />
            )}
            {ocupado && <Persona x={x + anchoBox / 2} y={112} color={lab && i >= cant(profesional) ? COLOR_ROL.tecnicos : COLOR_ROL[profesional]} activa={ocup(profesional) > 0.4} esc={0.9} delay={i * 0.25} />}
          </g>
        );
      })}
      {/* Equipos: analizadores sobre la mesada o salas de imágenes */}
      {equipos.map((q, i) => (
        <g key={q.id} transform={`translate(${xBoxes + 6 + i * 58},${lab ? 170 : 168})`}>
          <rect width={48} height={lab ? 30 : 40} rx={lab ? 3 : 20} fill={q.color} stroke="#78909c" />
          {lab ? <rect x={6} y={6} width={14} height={8} fill="#4fc3f7" /> : <circle cx={24} cy={20} r={9} fill="#90a4ae" />}
          {q.t && <text x={24} y={52} textAnchor="middle" fontSize={9} fill="#455a64" fontFamily="system-ui, sans-serif">{q.t}</text>}
        </g>
      ))}
      {!lab && Array.from({ length: Math.min(3, cant('tecnicos')) }).map((_, i) => (
        <Persona key={i} x={xBoxes + 30 + i * 58} y={230} color={COLOR_ROL.tecnicos} esc={0.8} activa={ocup('tecnicos') > 0.4} delay={i * 0.3} />
      ))}
      {(d.extras.guardia ?? 0) > 0 && (
        <g transform="translate(220,60)">
          <rect width={80} height={22} rx={4} fill="#c62828" />
          <text x={40} y={15} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">GUARDIA 24 h</text>
        </g>
      )}
      {extra > 0 && (
        <g transform={`translate(${ANCHO - 120},${ALTO - 26})`}>
          <rect width={110} height={20} rx={6} fill="rgba(0,0,0,0.6)" />
          <text x={55} y={14} textAnchor="middle" fontSize={11} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{extra} personas más</text>
        </g>
      )}
      <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
      {obra && <Cartel x={ANCHO / 2} y={4} texto={TEXTO_ALERTA.obra} fondo="#f2c200" tinta="#1a1a1a" />}
      {!obra && d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={ANCHO / 2} y={4} texto={TEXTO_ALERTA[d.alerta]} />}
    </g>
  );
}

// ---------------- Fintech: pantallas, comercios y bóveda ----------------

function Fintech({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const tipo = d.extras.tipo ?? 0; // 0 financiera, 1 pagos, 2 banco
  const mora = d.extras.mora ?? 0;
  const pantallas = Math.max(1, Math.min(6, d.extras.pantallas ?? 1));
  const gente = figuras(d, 12);
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const caida = d.alerta === 'sistemaCaido';
  // Curva de la pared: sube sana o se tuerce hacia abajo con la mora.
  const puntos = Array.from({ length: 9 }).map((_, i) => {
    const y = 40 - i * 3.2 + (i > 4 ? mora * (i - 4) * 7 : 0);
    return `${i * 18},${Math.max(4, Math.min(52, y))}`;
  }).join(' ');
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill={tipo === 2 ? '#eef1f6' : '#edf0f4'} />
      <g transform="translate(24,14)">
        <rect width={180} height={30} rx={6} fill={logo.color} />
        <text x={14} y={21} fontSize={15} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{tipo === 1 ? '⇄' : '$'}</text>
        <text x={104} y={20} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 20)}</text>
      </g>
      {/* Pared de pantallas con la curva de la cartera */}
      {Array.from({ length: pantallas }).map((_, i) => (
        <g key={i} transform={`translate(${24 + i * 70},56)`}>
          <rect width={62} height={44} rx={3} fill="#1d2633" stroke="#0e141c" />
          {i === 0 ? (
            <polyline points={puntos} transform="translate(4,0) scale(0.38,0.8)" fill="none" stroke={mora > 0.5 ? '#ff6b6b' : '#46d39a'} strokeWidth={4} />
          ) : (
            Array.from({ length: 4 }).map((_, j) => <rect key={j} x={6 + j * 13} y={36 - ((i * 7 + j * 11) % 26)} width={8} height={4 + ((i * 7 + j * 11) % 26)} fill={caida ? '#ff6b6b' : ['#4fc3f7', '#81c784', '#ffd54f', '#ba68c8'][j]} className={caida ? 'parpadea' : undefined} />)
          )}
        </g>
      ))}
      {/* Piso y escritorios */}
      <rect y={150} width={ANCHO} height={110} fill="#d8dde5" />
      {gente.slice(0, 8).map((g, i) => (
        <Puesto key={i} x={50 + (i % 4) * 62} y={168 + Math.floor(i / 4) * 52} esc={0.85} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.5} caida={caida} delay={i * 0.2} />
      ))}
      {gente.length > 8 && (
        <g transform="translate(24,236)">
          <rect width={110} height={18} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={55} y={13} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{Math.max(0, total - 8)} personas más</text>
        </g>
      )}
      {tipo === 1 && (
        <g>
          {/* Comercios que cobran con tus terminales */}
          {Array.from({ length: Math.max(1, d.extras.comercios ?? 1) }).map((_, i) => {
            const x = 330 + (i % 3) * 96;
            const y = 118 + Math.floor(i / 3) * 46;
            return (
              <g key={i} transform={`translate(${x},${y})`}>
                <rect width={84} height={38} rx={3} fill="#fff" stroke="#b0bec5" />
                <rect width={84} height={8} rx={2} fill={['#ef8a62', '#67a9cf', '#91cf60', '#f6c85f'][i % 4]} />
                <rect x={56} y={16} width={14} height={18} rx={2} fill="#37474f" />
                <rect x={58} y={18} width={10} height={6} fill={caida ? '#ff6b6b' : '#80deea'} />
                <Persona x={26} y={24} color={['#9575cd', '#64b5f6', '#81c784'][i % 3]} esc={0.7} activa={!caida} delay={i * 0.3} />
              </g>
            );
          })}
          {(d.extras.billetera ?? 0) > 0 && <Celular x={282} y={160} logo={logo} />}
        </g>
      )}
      {tipo === 2 && (
        <g>
          {/* Bóveda y sucursales */}
          <g transform="translate(470,120)">
            <rect width={70} height={70} rx={6} fill="#90a4ae" stroke="#546e7a" strokeWidth={2} />
            <circle cx={35} cy={35} r={20} fill="#b0bec5" stroke="#546e7a" strokeWidth={2} />
            <circle cx={35} cy={35} r={4} fill="#546e7a" />
            {[0, 60, 120, 180, 240, 300].map((a) => <line key={a} x1={35} y1={35} x2={35 + 15 * Math.cos((a * Math.PI) / 180)} y2={35 + 15 * Math.sin((a * Math.PI) / 180)} stroke="#546e7a" strokeWidth={2} />)}
          </g>
          {Array.from({ length: d.extras.sucursales ?? 0 }).map((_, i) => (
            <g key={i} transform={`translate(${340 + i * 30},200)`}>
              <polygon points="0,10 13,0 26,10" fill="#78909c" />
              <rect y={10} width={26} height={22} fill="#eceff1" stroke="#90a4ae" />
              <rect x={9} y={20} width={8} height={12} fill="#546e7a" />
            </g>
          ))}
          {(d.extras.obraSucursal ?? 0) > 0 && <text x={340} y={250} fontSize={10} fill="#8d6e00" fontFamily="system-ui, sans-serif">🚧 Sucursal en obra</text>}
        </g>
      )}
      {tipo === 0 && (
        <g>
          {/* Carpetas de préstamos: las rojas son las atrasadas */}
          {Array.from({ length: 12 }).map((_, i) => (
            <rect key={i} x={360 + (i % 6) * 26} y={128 + Math.floor(i / 6) * 34} width={20} height={28} rx={2} fill={i < Math.round(mora * 8) ? '#e57373' : '#90caf9'} stroke="#607d8b" strokeWidth={0.6} />
          ))}
          <text x={436} y={210} textAnchor="middle" fontSize={10} fill="#546e7a" fontFamily="system-ui, sans-serif">Préstamos (en rojo, los atrasados)</text>
        </g>
      )}
      <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={ANCHO / 2} y={4} texto={TEXTO_ALERTA[d.alerta]} />}
    </g>
  );
}

/** Una moto de reparto con la caja de la app atrás. */
function Moto({ x, y, color, mueve, delay = 0 }: { x: number; y: number; color: string; mueve?: boolean; delay?: number }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <g style={mueve ? { animation: `andar 1.8s ease-in-out ${delay}s infinite alternate` } : undefined}>
        <circle cx={6} cy={16} r={5} fill="#333" />
        <circle cx={30} cy={16} r={5} fill="#333" />
        <path d="M6 16 L14 8 H26 L30 16" fill="none" stroke="#555" strokeWidth={2.4} />
        <rect x={0} y={0} width={13} height={11} rx={2} fill={color} />
        <circle cx={22} cy={3} r={3.2} fill="#f2c9a0" />
        <rect x={18} y={-4} width={8} height={4} rx={2} fill={color} />
      </g>
    </g>
  );
}

function Plataforma({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const delivery = (d.extras.tipo ?? 0) === 1;
  const nodos = Math.max(1, Math.min(8, d.extras.nodos ?? 1));
  const gente = figuras(d, 12);
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const caida = d.alerta === 'sistemaCaido';
  // Puntos del mapa: cada categoría o ciudad se enciende según su liquidez (gris cerrada, amarilla abriendo).
  const posiciones = [[40, 30], [96, 18], [150, 40], [70, 62], [124, 70], [178, 20], [190, 64], [30, 72]];
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill="#eef0f5" />
      <g transform="translate(24,14)">
        <rect width={180} height={30} rx={6} fill={logo.color} />
        <text x={14} y={21} fontSize={15} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{delivery ? '🛵' : '🛒'}</text>
        <text x={104} y={20} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 20)}</text>
      </g>
      {/* El mapa de la pared */}
      <g transform="translate(24,52)">
        <rect width={230} height={92} rx={6} fill="#1d2633" stroke="#0e141c" />
        <path d="M14 70 Q40 20 90 34 T170 26 T220 60" fill="none" stroke="#2f3d50" strokeWidth={10} strokeLinecap="round" />
        {Array.from({ length: nodos }).map((_, i) => {
          const v = d.extras[`nodo${i}`] ?? 0;
          const [x, y] = posiciones[i % posiciones.length];
          const color = v === 0 ? '#4a5566' : v < 1 ? '#ffd54f' : v > 1.5 ? '#46d39a' : '#4fc3f7';
          return (
            <g key={i}>
              {v >= 1 && <circle cx={x} cy={y} r={6 + (v - 1) * 10} fill={color} opacity={0.25} className={caida ? undefined : 'parpadea'} />}
              <circle cx={x} cy={y} r={4.5} fill={caida ? '#ff6b6b' : color} />
            </g>
          );
        })}
        <text x={115} y={86} textAnchor="middle" fontSize={8.5} fill="#9fb0c4" fontFamily="system-ui, sans-serif">{delivery ? 'Ciudades (verde: llena de restaurantes)' : 'Categorías (verde: llena de vendedores)'}</text>
      </g>
      <rect y={150} width={ANCHO} height={110} fill="#d8dde5" />
      {gente.slice(0, 8).map((g, i) => (
        <Puesto key={i} x={50 + (i % 4) * 62} y={168 + Math.floor(i / 4) * 52} esc={0.85} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.5} caida={caida} delay={i * 0.2} />
      ))}
      {gente.length > 8 && (
        <g transform="translate(24,236)">
          <rect width={110} height={18} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={55} y={13} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{Math.max(0, total - 8)} personas más</text>
        </g>
      )}
      {delivery ? (
        <g>
          {/* La calle con las motos que reparten */}
          <rect x={300} y={196} width={ANCHO - 300} height={40} fill="#9aa3ad" />
          {Array.from({ length: 6 }).map((_, i) => <rect key={i} x={312 + i * 54} y={214} width={26} height={3} fill="#f5f5f5" />)}
          {Array.from({ length: Math.max(0, Math.min(6, d.vehiculos)) }).map((_, i) => (
            <Moto key={i} x={312 + (i % 3) * 96} y={i < 3 ? 198 : 222} color={logo.color} mueve={i < d.vehiculosAfuera + 1} delay={i * 0.35} />
          ))}
          {/* Restaurantes de la cuadra */}
          {Array.from({ length: 3 }).map((_, i) => (
            <g key={i} transform={`translate(${320 + i * 96},130)`}>
              <rect width={80} height={56} fill="#fff" stroke="#b0bec5" />
              <rect width={80} height={10} fill={['#ef8a62', '#67a9cf', '#91cf60'][i]} />
              <rect x={10} y={22} width={24} height={34} fill="#8d6e63" />
              <rect x={44} y={22} width={28} height={18} fill="#bbdefb" />
            </g>
          ))}
        </g>
      ) : (
        <g>
          {/* Paquetes que salen hacia los compradores */}
          <rect x={320} y={176} width={250} height={14} rx={3} fill="#78909c" />
          {Array.from({ length: Math.max(1, d.extras.cajas ?? 1) }).map((_, i) => (
            <g key={i} style={{ animation: `andar 2.6s ease-in-out ${i * 0.3}s infinite alternate` }}>
              <Caja x={330 + i * 28} y={164} w={18} h={13} />
            </g>
          ))}
          <Celular x={470} y={96} logo={logo} />
          {Array.from({ length: Math.max(0, Math.min(3, d.vehiculosAfuera)) }).map((_, i) => (
            <Camioneta key={i} x={330 + i * 78} y={212} color={logo.color} mueve delay={i * 0.4} />
          ))}
        </g>
      )}
      <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={450} y={84} texto={TEXTO_ALERTA[d.alerta]} />}
    </g>
  );
}

function Hardware({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const electronica = (d.extras.tipo ?? 0) === 1;
  const gente = figuras(d, 12);
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const prototipos = Math.max(0, Math.min(3, d.extras.prototipos ?? 0));
  const lleno = Math.max(0, Math.min(1, d.extras.cajas ?? 0));
  const contenedores = Math.max(0, Math.min(3, d.extras.contenedores ?? 0));
  const modelos = Math.max(0, Math.min(6, d.extras.modelos ?? 0));
  const estantes = 3;
  const porEstante = 7;
  const cajas = Math.round(lleno * estantes * porEstante);
  const colores = ['#90a4ae', '#a1887f', '#b0bec5'];
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill="#eceff3" />
      <g transform="translate(24,14)">
        <rect width={180} height={30} rx={6} fill={logo.color} />
        <text x={14} y={21} fontSize={15} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{electronica ? '🎧' : '💻'}</text>
        <text x={104} y={20} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 20)}</text>
      </g>
      {/* La mesa de diseño con los prototipos */}
      <g transform="translate(24,84)">
        <rect width={200} height={10} rx={2} fill="#8d6e63" />
        <rect x={8} y={10} width={6} height={52} fill="#6d4c41" />
        <rect x={186} y={10} width={6} height={52} fill="#6d4c41" />
        {Array.from({ length: prototipos }).map((_, i) =>
          electronica ? (
            <g key={i} transform={`translate(${22 + i * 58},-24)`}>
              <path d="M6 22 Q20 -4 34 22" fill="none" stroke="#37474f" strokeWidth={4} />
              <rect x={0} y={16} width={12} height={10} rx={3} fill={logo.color} />
              <rect x={28} y={16} width={12} height={10} rx={3} fill={logo.color} />
            </g>
          ) : (
            <g key={i} transform={`translate(${18 + i * 60},-26)`}>
              <rect width={44} height={26} rx={2} fill="#263238" />
              <rect x={3} y={3} width={38} height={18} fill="#4fc3f7" opacity={0.8} />
              <rect x={-4} y={24} width={52} height={3} rx={1} fill="#90a4ae" />
            </g>
          ),
        )}
        {prototipos === 0 && <text x={70} y={-6} textAnchor="middle" fontSize={9} fill="#90a4ae" fontFamily="system-ui, sans-serif">Nada en diseño</text>}
        {/* Impresora 3D */}
        <g transform="translate(150,-34)">
          <rect width={34} height={34} fill="none" stroke="#546e7a" strokeWidth={2} />
          <rect x={6} y={24} width={22} height={6} fill="#ffb74d" className={prototipos > 0 ? 'parpadea' : undefined} />
        </g>
      </g>
      {/* El piso de la oficina con la gente */}
      <rect y={150} width={330} height={110} fill="#d8dde5" />
      {gente.slice(0, 8).map((g, i) => (
        <Puesto key={i} x={46 + (i % 4) * 66} y={168 + Math.floor(i / 4) * 52} esc={0.85} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.5} caida={false} delay={i * 0.2} />
      ))}
      {gente.length > 8 && (
        <g transform="translate(24,236)">
          <rect width={110} height={18} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={55} y={13} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{Math.max(0, total - 8)} personas más</text>
        </g>
      )}
      {/* El depósito: estanterías que se llenan con el stock */}
      <g transform="translate(346,92)">
        <rect width={170} height={112} fill="#cfd8dc" />
        {Array.from({ length: estantes }).map((_, f) => (
          <rect key={f} x={4} y={34 + f * 36} width={162} height={4} fill="#607d8b" />
        ))}
        {Array.from({ length: cajas }).map((_, i) => {
          const f = Math.floor(i / porEstante);
          const c = i % porEstante;
          return <Caja key={i} x={10 + c * 22} y={18 + f * 36} w={18} h={15} />;
        })}
        <text x={85} y={124} textAnchor="middle" fontSize={8.5} fill="#607d8b" fontFamily="system-ui, sans-serif">
          {modelos > 0 ? `Depósito · ${modelos} ${modelos === 1 ? 'modelo' : 'modelos'} a la venta` : 'Depósito'}
        </text>
      </g>
      {/* El patio: contenedores que llegan de la fábrica */}
      <rect x={330} y={222} width={ANCHO - 330} height={38} fill="#9aa3ad" />
      {Array.from({ length: contenedores }).map((_, i) => (
        <g key={i} transform={`translate(${528},${120 + i * 34})`} style={{ animation: `andar 3s ease-in-out ${i * 0.4}s infinite alternate` }}>
          <rect width={92} height={28} fill={colores[i % colores.length]} stroke="#546e7a" />
          {Array.from({ length: 8 }).map((_, k) => <rect key={k} x={6 + k * 11} y={4} width={2} height={20} fill="rgba(0,0,0,0.18)" />)}
        </g>
      ))}
      {Array.from({ length: Math.max(0, Math.min(2, d.vehiculosAfuera)) }).map((_, i) => (
        <Camioneta key={i} x={360 + i * 110} y={226} color={logo.color} mueve delay={i * 0.4} />
      ))}
      <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={250} y={100} texto={TEXTO_ALERTA[d.alerta]} />}
    </g>
  );
}

// ---------------- Inmobiliaria: el terreno, la grúa y el edificio que crece ----------------

function Inmobiliaria({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const constructora = (d.extras.tipo ?? 0) === 1;
  const gente = figuras(d, 10);
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const pisos = Math.max(0, Math.min(12, Math.max(3, Math.round(d.extras.pisos ?? 0))));
  const avance = Math.max(0, Math.min(1, d.extras.avance ?? 0));
  const estado = Math.round(d.extras.estado ?? 0); // 0 nada, 1 permisos, 2 obra, 3 terminado
  const vendidas = Math.max(0, Math.min(1, d.extras.vendidas ?? 0));
  const otros = Math.max(0, Math.min(2, (d.extras.proyectos ?? 0) - 1));
  // (el avance se ve como la parte de los pisos hecha; las ventanas, en los pisos completos)
  const altoObra = estado === 3 ? pisos : estado === 2 ? avance * pisos : 0;
  const hechos = Math.floor(altoObra + 1e-9);
  const piso = pisos > 0 ? Math.min(15, 150 / pisos) : 15;
  const base = 222;
  const bx = 262;
  const ancho = 140;
  const ventanas = 4;
  const totalVentanas = hechos * ventanas;
  const encendidas = Math.round(vendidas * pisos * ventanas);
  const frenada = d.alerta === 'obraFrenada' || d.alerta === 'huelgaObra';
  const alto = Math.max(estado === 2 ? 5 : 0, altoObra * piso);
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill={d.temporada === 'baja' ? '#dfe6ee' : '#d6ebf7'} />
      {/* La ciudad de fondo */}
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={i * 96 - 10} y={130 - ((i * 37) % 60)} width={70} height={110 + ((i * 37) % 60)} fill="#c3cfdb" opacity={0.7} />
      ))}
      <rect y={base} width={ANCHO} height={ALTO - base} fill="#a1887f" />
      <g transform="translate(24,14)">
        <rect width={190} height={30} rx={6} fill={logo.color} />
        <text x={14} y={21} fontSize={15} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{constructora ? '🏗' : '🏢'}</text>
        <text x={110} y={20} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 20)}</text>
      </g>
      {/* El obrador (o la oficina de ventas) */}
      <g transform="translate(24,168)">
        <rect width={96} height={54} fill="#eceff1" stroke="#90a4ae" />
        <rect x={0} y={-6} width={96} height={8} fill={logo.color} />
        <rect x={10} y={14} width={24} height={16} fill="#90caf9" />
        <rect x={60} y={22} width={22} height={32} fill="#8d6e63" />
        <text x={48} y={-10} textAnchor="middle" fontSize={8.5} fill="#455a64" fontFamily="system-ui, sans-serif">{constructora ? 'Obrador' : 'Oficina de ventas'}</text>
      </g>
      {/* El cerco del terreno */}
      <rect x={bx - 30} y={base - 26} width={ancho + 60} height={26} fill="#eceff1" opacity={estado === 3 ? 0 : 0.9} />
      {estado !== 3 && <text x={bx + ancho / 2} y={base - 9} textAnchor="middle" fontSize={9} fill="#607d8b" fontFamily="system-ui, sans-serif">{estado === 0 ? (constructora ? 'Sin obras' : 'Buscando terreno') : estado === 1 ? 'Permisos en trámite' : `Obra ${Math.round(avance * 100)}%`}</text>}
      {/* La estructura, piso a piso */}
      {alto > 0 && (
        <g>
          <rect x={bx} y={base - alto} width={ancho} height={alto} fill={estado === 3 ? '#eceff1' : '#b0bec5'} stroke="#78909c" />
          {Array.from({ length: hechos }).map((_, f) => (
            <rect key={f} x={bx - 4} y={base - (f + 1) * piso} width={ancho + 8} height={2} fill="#78909c" />
          ))}
          {Array.from({ length: totalVentanas }).map((_, i) => {
            const f = Math.floor(i / ventanas);
            const c = i % ventanas;
            const vendida = !constructora && i < encendidas;
            return (
              <rect key={i} x={bx + 12 + c * 32} y={base - (f + 1) * piso + 4} width={20} height={Math.max(3, piso - 7)}
                fill={vendida ? '#ffd54f' : '#90a4ae'} opacity={estado === 3 ? 1 : 0.8} />
            );
          })}
          {estado === 2 && (
            <g opacity={0.6}>
              {[0, 1, 2, 3].map((k) => <rect key={k} x={bx - 8 + k * ((ancho + 12) / 3)} y={base - alto - 6} width={2} height={alto + 6} fill="#ff8f00" />)}
            </g>
          )}
        </g>
      )}
      {/* La grúa */}
      {estado === 2 && (
        <g transform={`translate(${bx + ancho + 22},${base})`}>
          <rect x={-3} y={-Math.max(90, alto + 40)} width={6} height={Math.max(90, alto + 40)} fill="#fbc02d" stroke="#f57f17" />
          <g transform={`translate(0,${-Math.max(90, alto + 40)})`}>
            <rect x={-130} y={-4} width={170} height={5} fill="#fbc02d" stroke="#f57f17" />
            <g style={frenada ? undefined : { animation: 'andar 4s ease-in-out infinite alternate' }}>
              <line x1={-90} y1={1} x2={-90} y2={34} stroke="#455a64" />
              <rect x={-100} y={34} width={20} height={8} fill="#8d6e63" />
            </g>
          </g>
        </g>
      )}
      {/* El cartel de venta en pozo */}
      {!constructora && (estado === 1 || estado === 2) && (
        <g transform={`translate(${bx + ancho + 40},${base - 70})`}>
          <rect x={44} y={40} width={4} height={30} fill="#5d4037" />
          <rect width={92} height={42} rx={3} fill={logo.color} />
          <text x={46} y={17} textAnchor="middle" fontSize={10} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">VENTA EN POZO</text>
          <text x={46} y={32} textAnchor="middle" fontSize={9} fill="#fff" fontFamily="system-ui, sans-serif">{Math.round(vendidas * 100)}% vendido</text>
        </g>
      )}
      {/* Otros proyectos u obras, chiquitos a la derecha */}
      {Array.from({ length: otros }).map((_, i) => (
        <g key={i} transform={`translate(${544 + i * 50},${base})`}>
          <rect x={0} y={-30 - i * 12} width={36} height={30 + i * 12} fill="#b0bec5" stroke="#78909c" />
          <rect x={40} y={-56} width={3} height={56} fill="#fbc02d" />
          <rect x={14} y={-58} width={32} height={3} fill="#fbc02d" />
        </g>
      ))}
      {/* La gente, con casco */}
      {gente.slice(0, 10).map((g, i) => (
        <Persona key={i} x={140 + (i % 5) * 22} y={204 + Math.floor(i / 5) * 4 - (i % 2) * 4} esc={0.8} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.5 && !frenada} gorro delay={i * 0.25} />
      ))}
      {total > 10 && (
        <g transform="translate(24,236)">
          <rect width={110} height={18} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={55} y={13} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{Math.max(0, total - 10)} personas más</text>
        </g>
      )}
      {Array.from({ length: Math.max(0, Math.min(2, d.vehiculosAfuera)) }).map((_, i) => (
        <Camioneta key={i} x={440 + i * 90} y={base + 4} color={logo.color} mueve delay={i * 0.5} />
      ))}
      <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={250} y={64} texto={TEXTO_ALERTA[d.alerta]} />}
    </g>
  );
}

function Turismo({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const hotel = (d.extras.hotel ?? 0) === 1;
  const gente = figuras(d, 10);
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const base = 222;
  const ocup = Math.max(0, Math.min(1, d.extras.ocupacion ?? d.actividad));
  if (hotel) {
    const playa = (d.extras.playa ?? 0) === 1;
    const montana = (d.extras.montana ?? 0) === 1;
    const hab = Math.max(10, d.extras.habitaciones ?? 20);
    const pisos = Math.max(2, Math.min(9, Math.round(hab / 8)));
    const porPiso = 6;
    const piso = Math.min(20, 150 / pisos);
    const bx = 250;
    const ancho = 200;
    const ventanas = pisos * porPiso;
    const prendidas = Math.round(ocup * ventanas);
    const estrellas = Math.max(1, Math.min(5, Math.round(d.extras.estrellas ?? 3)));
    const cerrado = !d.luces;
    const cielo = d.temporada === 'baja' ? '#dfe6ee' : playa ? '#bfe3f5' : '#d6ebf7';
    return (
      <g>
        <rect width={ANCHO} height={ALTO} fill={cielo} />
        {/* El paisaje del destino */}
        {montana && (
          <g>
            <polygon points="-20,200 110,70 240,200" fill="#9fb3c8" />
            <polygon points="80,105 110,70 140,105 125,98 110,108 95,98" fill="#fff" />
            <polygon points="380,200 540,60 700,200" fill="#8ea6bd" />
            <polygon points="505,92 540,60 575,92 558,86 540,96 522,86" fill="#fff" />
          </g>
        )}
        {playa && (
          <g>
            <circle cx={560} cy={52} r={22} fill="#ffd54f" opacity={0.9} />
            <rect y={176} width={ANCHO} height={30} fill="#4fc3f7" opacity={0.8} />
            <rect y={200} width={ANCHO} height={22} fill="#ffe0a3" />
            <g transform="translate(120,150)"><rect x={-2} y={0} width={4} height={52} fill="#8d6e63" /><path d="M0 0 q-24 -6 -34 10 M0 0 q24 -6 34 10 M0 0 q-10 -20 -26 -18 M0 0 q10 -20 26 -18" stroke="#2e7d32" strokeWidth={5} fill="none" /></g>
          </g>
        )}
        {!playa && !montana && [0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} x={i * 96 - 10} y={120 - ((i * 37) % 60)} width={70} height={110 + ((i * 37) % 60)} fill="#c3cfdb" opacity={0.7} />
        ))}
        <rect y={base} width={ANCHO} height={ALTO - base} fill="#9e9e9e" />
        <rect y={base} width={ANCHO} height={4} fill="#bdbdbd" />
        {/* El hotel */}
        <rect x={bx} y={base - pisos * piso - 26} width={ancho} height={pisos * piso + 26} fill="#f5efe6" stroke="#bcaaa4" />
        <rect x={bx - 6} y={base - pisos * piso - 30} width={ancho + 12} height={8} fill={logo.color} />
        <g transform={`translate(${bx + ancho / 2},${base - pisos * piso - 44})`}>
          <rect x={-80} y={-14} width={160} height={24} rx={5} fill={logo.color} />
          <text x={0} y={3} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 22)}</text>
          <text x={0} y={22} textAnchor="middle" fontSize={10} fill="#f9a825" fontFamily="system-ui, sans-serif">{'★'.repeat(estrellas)}</text>
        </g>
        {Array.from({ length: ventanas }).map((_, i) => {
          const f = Math.floor(i / porPiso);
          const c = i % porPiso;
          // Se prenden de abajo hacia arriba, salteadas, como se llena un hotel.
          const orden = (i * 7) % ventanas;
          const luz = !cerrado && orden < prendidas;
          return <rect key={i} x={bx + 10 + c * 31} y={base - 26 - (f + 1) * piso + 3} width={22} height={Math.max(4, piso - 6)} fill={luz ? '#ffd54f' : '#90a4ae'} opacity={0.9} />;
        })}
        {(d.extras.renovacion ?? 0) === 1 && <rect x={bx + ancho - 40} y={base - pisos * piso - 26} width={8} height={pisos * piso} fill="#ff8f00" opacity={0.6} />}
        {/* La entrada con su toldo */}
        <rect x={bx + ancho / 2 - 30} y={base - 24} width={60} height={24} fill="#8d6e63" />
        <rect x={bx + ancho / 2 - 40} y={base - 30} width={80} height={8} fill={logo.color} />
        {gente.map((g, i) => (
          <Persona key={i} x={bx + 20 + (i % 8) * 22} y={base - 2} esc={0.75} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.4 && !cerrado} delay={i * 0.3} />
        ))}
        {Array.from({ length: Math.max(0, Math.min(4, d.vehiculos)) }).map((_, i) => (
          <Camioneta key={i} x={40 + i * 50} y={base + 4} color={i % 2 ? '#f9a825' : '#607d8b'} mueve={i === 0} delay={i * 0.6} />
        ))}
        {(d.extras.hoteles ?? 1) > 1 && (
          <g transform="translate(500,150)" opacity={0.8}>
            {Array.from({ length: Math.min(3, (d.extras.hoteles ?? 1) - 1) }).map((_, k) => (
              <g key={k} transform={`translate(${k * 40},0)`}>
                <rect width={32} height={72} fill="#efe6da" stroke="#bcaaa4" />
                <rect y={-4} width={32} height={5} fill={logo.color} />
              </g>
            ))}
          </g>
        )}
        {total > 10 && (
          <g transform="translate(24,236)">
            <rect width={110} height={18} rx={6} fill="rgba(0,0,0,0.55)" />
            <text x={55} y={13} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{Math.max(0, total - 10)} personas más</text>
          </g>
        )}
        <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
        {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={250} y={64} texto={TEXTO_ALERTA[d.alerta]} />}
      </g>
    );
  }
  // Agencia de viajes: el local con la vidriera de destinos y los agentes en sus escritorios.
  const agentes = Math.max(0, Math.round(d.extras.agentes ?? 0));
  const escritorios = Math.max(1, Math.min(6, agentes));
  const calle = (d.extras.localCalle ?? 1) === 1;
  const lx = 150;
  const lw = 340;
  const destinosVidriera = [
    { c: '#4fc3f7', t: '🏖' },
    { c: '#90caf9', t: '🏔' },
    { c: '#ffb74d', t: '🗼' },
    { c: '#81c784', t: '🌴' },
  ];
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill="#d6ebf7" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={i * 96 - 10} y={110 - ((i * 37) % 50)} width={70} height={120 + ((i * 37) % 50)} fill="#c3cfdb" opacity={0.6} />
      ))}
      {/* Un avión que pasa */}
      <g style={{ animation: 'andar 9s linear infinite' }} opacity={0.8}>
        <path d="M60 46 l40 0 l10 -8 l4 0 l-4 8 l14 0 l4 4 l-14 0 l4 8 l-4 0 l-10 -8 l-40 0 z" fill="#607d8b" />
      </g>
      <rect y={base} width={ANCHO} height={ALTO - base} fill="#9e9e9e" />
      <rect x={lx} y={base - 150} width={lw} height={150} fill="#fafafa" stroke="#b0bec5" />
      <rect x={lx - 6} y={base - 158} width={lw + 12} height={28} rx={4} fill={logo.color} />
      <text x={lx + lw / 2} y={base - 139} textAnchor="middle" fontSize={13} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">✈ {nombre.slice(0, 26)}</text>
      {/* La vidriera con afiches de destinos (si tiene local a la calle) */}
      {calle && destinosVidriera.map((x, i) => (
        <g key={i} transform={`translate(${lx + 14 + i * 40},${base - 118})`}>
          <rect width={34} height={44} rx={2} fill={x.c} stroke="#fff" strokeWidth={2} />
          <text x={17} y={28} textAnchor="middle" fontSize={16}>{x.t}</text>
        </g>
      ))}
      {/* Escritorios con sus agentes y clientes */}
      {Array.from({ length: escritorios }).map((_, i) => {
        const x = lx + 20 + i * (lw - 40) / escritorios;
        const ocupado = i < Math.ceil(escritorios * Math.min(1, d.actividad + 0.1));
        return (
          <g key={i}>
            <rect x={x} y={base - 34} width={40} height={6} fill="#8d6e63" />
            <rect x={x + 4} y={base - 28} width={4} height={28} fill="#8d6e63" />
            <rect x={x + 32} y={base - 28} width={4} height={28} fill="#8d6e63" />
            <rect x={x + 12} y={base - 48} width={16} height={12} fill="#37474f" />
            <Persona x={x + 20} y={base - 30} esc={0.7} color={COLOR_ROL.agentes} activa={ocupado} delay={i * 0.4} />
            {ocupado && <Persona x={x + 46} y={base - 2} esc={0.7} color="#9e9e9e" activa={false} delay={i * 0.3} />}
          </g>
        );
      })}
      {gente.filter((g) => g.rol === 'operaciones').slice(0, 3).map((g, i) => (
        <Persona key={i} x={lx + lw - 30 - i * 20} y={base - 80} esc={0.6} color={COLOR_ROL.soporte} activa={g.ocupacion > 0.4} delay={i * 0.5} />
      ))}
      {total > 10 && (
        <g transform="translate(24,236)">
          <rect width={110} height={18} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={55} y={13} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{Math.max(0, total - 10)} personas más</text>
        </g>
      )}
      <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={250} y={64} texto={TEXTO_ALERTA[d.alerta]} />}
    </g>
  );
}

// ---------------- Educación: colegio o estudio de cursos ----------------

function Educacion({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const base = 222;
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  if ((d.extras.colegio ?? 0) === 1) {
    const aulas = Math.max(4, Math.min(24, Math.round(d.extras.aulas ?? 8)));
    const pisos = aulas <= 6 ? 1 : aulas <= 14 ? 2 : 3;
    const porPiso = Math.ceil(aulas / pisos);
    const bx = 150;
    const ancho = Math.min(330, 44 * porPiso + 20);
    const alto = pisos * 46;
    const clases = (d.extras.enClases ?? 0) === 1;
    const recreo = clases && (d.extras.recreo ?? 0) === 1;
    const alumnos = Math.max(0, d.extras.alumnos ?? 0);
    const ocupadas = Math.min(aulas, Math.round(d.extras.divisiones ?? 0));
    const enPatio = recreo ? Math.min(18, Math.ceil(alumnos / 25)) : 0;
    const docentes = figuras(d, 8);
    return (
      <g>
        <rect width={ANCHO} height={ALTO} fill={clases ? '#d6ebf7' : '#e3e8ee'} />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} x={i * 96 - 10} y={130 - ((i * 37) % 50)} width={70} height={100 + ((i * 37) % 50)} fill="#c3cfdb" opacity={0.5} />
        ))}
        <rect y={base} width={ANCHO} height={ALTO - base} fill="#9e9e9e" />
        {/* El patio con su arco y el mástil */}
        <rect x={bx + ancho + 6} y={base - 46} width={ANCHO - bx - ancho - 14} height={46} fill="#a5d6a7" />
        <rect x={ANCHO - 40} y={base - 34} width={4} height={30} fill="#eceff1" />
        <rect x={ANCHO - 40} y={base - 34} width={22} height={4} fill="#eceff1" />
        <rect x={bx + ancho + 20} y={base - 96} width={2} height={92} fill="#78909c" />
        <rect x={bx + ancho + 22} y={base - 96} width={20} height={12} fill={logo.color} stroke="#fff" strokeWidth={1} />
        {/* El edificio con sus aulas */}
        <rect x={bx} y={base - alto - 30} width={ancho} height={alto + 30} fill="#f3e5d0" stroke="#bcaaa4" />
        <rect x={bx - 6} y={base - alto - 36} width={ancho + 12} height={10} fill={logo.color} />
        <g transform={`translate(${bx + ancho / 2},${base - alto - 52})`}>
          <rect x={-90} y={-12} width={180} height={22} rx={5} fill={logo.color} />
          <text x={0} y={4} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">🎓 {nombre.slice(0, 24)}</text>
        </g>
        {Array.from({ length: aulas }).map((_, i) => {
          const f = Math.floor(i / porPiso);
          const c = i % porPiso;
          const x = bx + 10 + c * 44;
          const y = base - 30 - (f + 1) * 46 + 6;
          const llena = clases && !recreo && i < ocupadas;
          return (
            <g key={i}>
              <rect x={x} y={y} width={36} height={32} rx={2} fill={llena ? '#fff8e1' : '#cfd8dc'} stroke="#a1887f" strokeWidth={0.8} />
              {llena && <rect x={x + 4} y={y + 4} width={18} height={8} fill="#2e7d32" />}
              {llena && [0, 1, 2].map((k) => <circle key={k} cx={x + 8 + k * 10} cy={y + 24} r={3} fill="#e9c4a0" />)}
            </g>
          );
        })}
        {(d.extras.obra ?? 0) === 1 && (
          <g>
            <rect x={bx + ancho - 2} y={base - alto - 10} width={40} height={alto + 10} fill="none" stroke="#ff8f00" strokeDasharray="4 3" strokeWidth={2} />
            <rect x={bx + ancho + 4} y={base - 20} width={26} height={16} fill="#f2c200" />
          </g>
        )}
        {/* La puerta, los docentes y, en el recreo, los chicos en el patio */}
        <rect x={bx + ancho / 2 - 16} y={base - 28} width={32} height={28} fill="#6d4c41" />
        {docentes.map((g, i) => (
          <Persona key={i} x={bx + 18 + i * 22} y={base - 2} esc={0.75} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.3} delay={i * 0.3} />
        ))}
        {Array.from({ length: enPatio }).map((_, i) => (
          <Persona key={i} x={bx + ancho + 30 + (i % 6) * 14} y={base - 30 + Math.floor(i / 6) * 12} esc={0.5} color={['#e57373', '#64b5f6', '#ffb74d', '#81c784'][i % 4]} activa delay={i * 0.15} />
        ))}
        {!clases && (d.extras.alumnos ?? 0) > 0 && (
          <g transform={`translate(${bx + ancho / 2},${base - alto / 2 - 20})`}>
            <rect x={-60} y={-11} width={120} height={20} rx={5} fill="rgba(0,0,0,0.55)" />
            <text x={0} y={4} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">Vacaciones</text>
          </g>
        )}
        {(d.vehiculos ?? 0) > 0 && <Camioneta x={40} y={base + 4} color="#f9a825" mueve={clases} />}
        <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
        {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={250} y={64} texto={TEXTO_ALERTA[d.alerta]} fondo={d.alerta === 'obra' ? '#f2c200' : '#dc3c3d'} tinta={d.alerta === 'obra' ? '#1a1a1a' : '#fff'} />}
      </g>
    );
  }
  // Cursos online: un estudio de grabación con la cámara y las luces, y los tutores respondiendo consultas.
  const grabando = (d.extras.grabando ?? 0) === 1;
  const cursos = Math.max(0, Math.round(d.extras.cursos ?? 0));
  const gente = figuras(d, 10);
  const prod = gente.filter((g) => g.rol === 'produccion');
  const tut = gente.filter((g) => g.rol !== 'produccion');
  const sx = 40;
  const sw = 300;
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill="#2b2f3a" />
      <rect y={base} width={ANCHO} height={ALTO - base} fill="#3a3f4b" />
      {/* El estudio: fondo, cámara, luces y quien graba */}
      <rect x={sx} y={70} width={sw} height={base - 70} fill="#394150" stroke="#4b5565" />
      <rect x={sx + 90} y={86} width={150} height={90} fill={logo.color} opacity={0.85} />
      <text x={sx + 165} y={136} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 20)}</text>
      {[sx + 30, sx + sw - 30].map((x, i) => (
        <g key={i}>
          <rect x={x - 2} y={110} width={4} height={base - 110} fill="#9aa5b1" />
          <polygon points={`${x - 14},104 ${x + 14},104 ${x + 8},120 ${x - 8},120`} fill={grabando ? '#ffe082' : '#6b7280'} />
          {grabando && <polygon points={`${x - 8},120 ${x + 8},120 ${x + (i ? -60 : 60)},200 ${x + (i ? -100 : 100)},200`} fill="#fff59d" opacity={0.12} />}
        </g>
      ))}
      <g transform={`translate(${sx + 165},${base - 4})`}>
        <rect x={-30} y={-40} width={20} height={14} rx={2} fill="#212121" />
        <rect x={-22} y={-26} width={3} height={26} fill="#616161" />
        {grabando && <circle cx={-12} cy={-37} r={2.5} fill="#e53935" />}
      </g>
      {prod.map((g, i) => (
        <Persona key={i} x={sx + 190 + i * 18} y={base - 2} esc={0.85} color={COLOR_ROL.produccion} activa={g.ocupacion > 0.5} delay={i * 0.3} />
      ))}
      {/* La mesa de tutores con sus pantallas */}
      <rect x={390} y={base - 40} width={210} height={8} fill="#8d6e63" />
      {tut.slice(0, 6).map((g, i) => (
        <g key={i}>
          <rect x={398 + i * 34} y={base - 60} width={22} height={16} rx={2} fill="#90caf9" opacity={0.9} />
          <Persona x={409 + i * 34} y={base - 22} esc={0.75} color={COLOR_ROL.tutores} activa={g.ocupacion > 0.6} delay={i * 0.25} />
        </g>
      ))}
      {/* El catálogo: un estante con un lomo por curso publicado */}
      <g transform="translate(392,92)">
        <rect width={210} height={4} fill="#6d4c41" />
        {Array.from({ length: Math.min(20, cursos) }).map((_, i) => (
          <rect key={i} x={4 + i * 10} y={-26} width={8} height={26} fill={['#ef5350', '#42a5f5', '#66bb6a', '#ffa726', '#ab47bc'][i % 5]} />
        ))}
      </g>
      {total > 10 && (
        <g transform="translate(24,236)">
          <rect width={110} height={18} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={55} y={13} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{Math.max(0, total - 10)} personas más</text>
        </g>
      )}
      <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
      {d.alerta && TEXTO_ALERTA[d.alerta] && <Cartel x={250} y={40} texto={TEXTO_ALERTA[d.alerta]} />}
    </g>
  );
}

// ---------------- Logística ----------------

function Camion({ x, y, color, mueve, delay = 0, esc = 1, rumbo = 1 }: { x: number; y: number; color: string; mueve?: boolean; delay?: number; esc?: number; rumbo?: 1 | -1 }) {
  return (
    <g transform={`translate(${x},${y}) scale(${esc * rumbo},${esc})`}>
      <g style={mueve ? { animation: `andar 3s ease-in-out ${delay}s infinite alternate` } : undefined}>
        {/* El semirremolque y el tractor */}
        <rect x={0} y={-30} width={78} height={26} rx={2} fill="#eceff1" stroke="#90a4ae" strokeWidth={0.8} />
        <rect x={4} y={-24} width={70} height={7} rx={2} fill={color} />
        <rect x={80} y={-26} width={22} height={22} rx={3} fill={color} />
        <rect x={92} y={-22} width={9} height={8} rx={1} fill="#b3e5fc" />
        <rect x={0} y={-4} width={104} height={3} fill="#455a64" />
        {[10, 22, 64, 94].map((cx) => <circle key={cx} cx={cx} cy={0} r={5} fill="#263238" />)}
      </g>
    </g>
  );
}

function Avion({ x, y, color, jet, esc = 1, volando, delay = 0 }: { x: number; y: number; color: string; jet: boolean; esc?: number; volando?: boolean; delay?: number }) {
  const largo = jet ? 96 : 76;
  return (
    <g transform={`translate(${x},${y}) scale(${esc})`}>
      <g style={volando ? { animation: `andar 4s ease-in-out ${delay}s infinite alternate` } : undefined}>
        {/* Fuselaje, cola, ala y ventanillas */}
        <path d={`M0 -8 Q4 -16 16 -16 H${largo - 14} Q${largo} -16 ${largo + 4} -9 Q${largo} -3 ${largo - 14} -2 H10 Q0 -2 0 -8 Z`} fill="#fafafa" stroke="#b0bec5" strokeWidth={0.8} />
        <path d="M4 -14 L0 -32 H10 L20 -16 Z" fill={color} />
        <path d={`M${largo * 0.42} -8 L${largo * 0.3} 4 H${largo * 0.48} L${largo * 0.6} -8 Z`} fill="#cfd8dc" />
        <rect x={16} y={-12} width={largo - 34} height={2.2} fill={color} opacity={0.85} />
        {Array.from({ length: jet ? 12 : 8 }).map((_, i) => <circle key={i} cx={22 + i * ((largo - 40) / (jet ? 12 : 8))} cy={-6.5} r={1.1} fill="#78909c" />)}
        {jet ? <rect x={largo * 0.38} y={-1} width={14} height={6} rx={3} fill="#90a4ae" /> : <circle cx={largo * 0.47} cy={-9} r={4} fill="#90a4ae" />}
        {!volando && [largo * 0.2, largo * 0.5].map((cx) => <circle key={cx} cx={cx} cy={0} r={2.5} fill="#37474f" />)}
      </g>
    </g>
  );
}

function Logistica({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const rubro = d.extras.rubro ?? 1;
  const base = 222;
  const gente = figuras(d, 10);
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const cartel = d.alerta && TEXTO_ALERTA[d.alerta] ? <Cartel x={250} y={52} texto={TEXTO_ALERTA[d.alerta]} /> : null;
  const masGente = total > 10 ? (
    <g transform="translate(24,236)">
      <rect width={110} height={18} rx={6} fill="rgba(0,0,0,0.55)" />
      <text x={55} y={13} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{Math.max(0, total - 10)} personas más</text>
    </g>
  ) : null;

  if (rubro === 3) {
    // Aerolínea: la terminal con tu logo, la plataforma con los aviones en tierra y los que están volando.
    const aviones = Math.max(0, Math.round(d.extras.aviones ?? 0));
    const jets = Math.max(0, Math.round(d.extras.jets ?? 0));
    const volando = Math.min(aviones, Math.max(0, Math.round(d.extras.volando ?? 0)));
    const enTierra = Math.min(4, aviones - volando);
    const enAire = Math.min(3, volando);
    const tw = [150, 190, 230, 260, 290][d.etapa];
    return (
      <g>
        <rect width={ANCHO} height={ALTO} fill="#cfe8fb" />
        {[0, 1, 2].map((i) => <ellipse key={i} cx={90 + i * 210} cy={40 + (i % 2) * 18} rx={42} ry={10} fill="#fff" opacity={0.8} />)}
        <rect y={base - 30} width={ANCHO} height={ALTO - base + 30} fill="#9ccc65" />
        <rect y={base} width={ANCHO} height={26} fill="#607d8b" />
        {Array.from({ length: 12 }).map((_, i) => <rect key={i} x={10 + i * 54} y={base + 12} width={26} height={2.5} fill="#eceff1" />)}
        {/* La terminal */}
        <rect x={20} y={base - 90} width={tw} height={60} fill="#eceff1" stroke="#b0bec5" />
        <rect x={20} y={base - 98} width={tw} height={10} fill={logo.color} />
        <rect x={28} y={base - 80} width={tw - 16} height={18} fill="#81d4fa" opacity={0.8} />
        <text x={20 + tw / 2} y={base - 44} textAnchor="middle" fontSize={11} fontWeight={800} fill={logo.color} fontFamily="system-ui, sans-serif">✈ {nombre.slice(0, 22)}</text>
        <rect x={tw + 26} y={base - 120} width={10} height={90} fill="#cfd8dc" />
        <rect x={tw + 18} y={base - 132} width={26} height={14} rx={2} fill="#4fc3f7" stroke="#90a4ae" />
        {(d.extras.propio ?? 0) === 1 && (
          <g>
            <path d={`M${ANCHO - 170} ${base - 30} V${base - 80} Q${ANCHO - 95} ${base - 120} ${ANCHO - 20} ${base - 80} V${base - 30} Z`} fill="#b0bec5" stroke="#78909c" />
            <text x={ANCHO - 95} y={base - 50} textAnchor="middle" fontSize={10} fontWeight={700} fill="#37474f" fontFamily="system-ui, sans-serif">Hangar</text>
          </g>
        )}
        {gente.map((g, i) => (
          <Persona key={i} x={32 + i * 14} y={base - 32} esc={0.6} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.4} delay={i * 0.2} />
        ))}
        {Array.from({ length: enTierra }).map((_, i) => (
          <Avion key={i} x={tw + 60 + i * 105} y={base - 6} color={logo.color} jet={i < jets - Math.min(jets, volando)} esc={0.95} />
        ))}
        {Array.from({ length: enAire }).map((_, i) => (
          <Avion key={i} x={200 + i * 150} y={92 + (i % 2) * 22} color={logo.color} jet={i < Math.min(jets, volando)} esc={0.6} volando delay={i * 0.7} />
        ))}
        {(d.extras.taller ?? 0) > 0 && <Cartel x={ANCHO - 120} y={base - 20} texto={`🔧 ${d.extras.taller} en mantenimiento`} fondo="#f2c200" tinta="#1a1a1a" />}
        {masGente}
        <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
        {cartel}
      </g>
    );
  }

  if (rubro === 2) {
    // Paquetería: el centro de distribución con sus cajas (y la cinta si es grande), y las camionetas que salen.
    const camionetas = Math.max(0, Math.round(d.extras.camionetas ?? 0));
    const afuera = Math.min(camionetas, Math.max(0, Math.round(d.extras.afuera ?? 0)));
    const paradas = Math.min(6, camionetas - afuera);
    const saliendo = Math.min(4, afuera);
    const cajas = Math.min(40, Math.round((d.extras.paquetes ?? 0) / 40) + (d.temporada === 'alta' ? 8 : 0));
    const cw = [260, 300, 340, 360, 380][d.etapa];
    const cinta = (d.extras.cinta ?? 0) === 1;
    return (
      <g>
        <rect width={ANCHO} height={ALTO} fill="#e7ecf1" />
        <rect y={base} width={ANCHO} height={ALTO - base} fill="#8d969e" />
        <rect x={20} y={base - 140} width={cw} height={140} fill="#cfd6dc" stroke="#9aa5ae" />
        <path d={`M14 ${base - 140} L${20 + cw / 2} ${base - 168} L${26 + cw} ${base - 140} Z`} fill="#9aa5ae" />
        <rect x={20 + cw / 2 - 80} y={base - 162} width={160} height={18} rx={4} fill={logo.color} />
        <text x={20 + cw / 2} y={base - 149} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">📦 {nombre.slice(0, 24)}</text>
        {/* Adentro: estanterías con cajas y la cinta clasificadora */}
        <rect x={30} y={base - 128} width={cw - 20} height={112} fill="#f1f3f5" />
        {Array.from({ length: cajas }).map((_, i) => (
          <rect key={i} x={36 + (i % 14) * ((cw - 40) / 14)} y={base - 120 + Math.floor(i / 14) * 16} width={12} height={11} rx={1} fill={['#c8a26b', '#b98d55', '#d7b680'][i % 3]} />
        ))}
        {cinta && (
          <g>
            <rect x={36} y={base - 52} width={cw - 32} height={8} fill="#546e7a" />
            <g style={{ animation: 'cinta 2s linear infinite' }}>
              {Array.from({ length: Math.floor((cw - 60) / 30) }).map((_, i) => <rect key={i} x={40 + i * 30} y={base - 60} width={10} height={8} fill="#c8a26b" />)}
            </g>
          </g>
        )}
        {gente.map((g, i) => (
          <Persona key={i} x={44 + i * ((cw - 40) / 10)} y={base - 18} esc={0.75} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.6} delay={i * 0.25} />
        ))}
        {(d.extras.obra ?? 0) === 1 && <rect x={20 + cw} y={base - 120} width={50} height={120} fill="none" stroke="#ff8f00" strokeDasharray="4 3" strokeWidth={2} />}
        {/* Las camionetas: estacionadas en el andén y saliendo a repartir */}
        {Array.from({ length: paradas }).map((_, i) => (
          <Camioneta key={i} x={cw + 40 + (i % 3) * 66} y={base - 60 + Math.floor(i / 3) * 30} color={logo.color} />
        ))}
        {Array.from({ length: saliendo }).map((_, i) => (
          <Camioneta key={i} x={30 + i * 140} y={base + 6} color={logo.color} mueve delay={i * 0.6} />
        ))}
        {masGente}
        <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
        {cartel}
      </g>
    );
  }

  // Cargas: la playa con los camiones que están y la ruta con los que viajan.
  const camiones = Math.max(0, Math.round(d.extras.camiones ?? 0));
  const enRuta = Math.min(camiones, Math.max(0, Math.round(d.extras.enRuta ?? 0)));
  const taller = Math.min(camiones - enRuta, Math.max(0, Math.round(d.extras.taller ?? 0)));
  const enPlaya = Math.min(3, camiones - enRuta - taller);
  const viajando = Math.min(3, enRuta);
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill="#dfe9d8" />
      <path d={`M0 ${base - 70} Q160 ${base - 110} 320 ${base - 80} T640 ${base - 90} V${base} H0 Z`} fill="#b7cf9c" />
      <rect y={base - 64} width={ANCHO} height={64} fill="#b9b2a6" />
      <rect y={base} width={ANCHO} height={ALTO - base} fill="#4f5b62" />
      {Array.from({ length: 12 }).map((_, i) => <rect key={i} x={10 + i * 54} y={base + 18} width={26} height={2.5} fill="#f5f5f5" />)}
      {/* La oficina de tráfico y el galpón-taller */}
      <rect x={18} y={base - 110} width={110} height={56} fill="#eceff1" stroke="#b0bec5" />
      <rect x={14} y={base - 118} width={118} height={10} fill={logo.color} />
      <text x={73} y={base - 84} textAnchor="middle" fontSize={10.5} fontWeight={800} fill={logo.color} fontFamily="system-ui, sans-serif">🚚 {nombre.slice(0, 16)}</text>
      <rect x={30} y={base - 74} width={22} height={14} fill="#90caf9" />
      <rect x={60} y={base - 74} width={22} height={14} fill="#90caf9" />
      {d.etapa >= 2 && (
        <g>
          <rect x={ANCHO - 230} y={base - 120} width={150} height={56} fill="#b0bec5" stroke="#78909c" />
          <text x={ANCHO - 155} y={base - 100} textAnchor="middle" fontSize={10} fontWeight={700} fill="#37474f" fontFamily="system-ui, sans-serif">Taller</text>
        </g>
      )}
      {gente.map((g, i) => (
        <Persona key={i} x={140 + i * 14} y={base - 64} esc={0.65} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.4} delay={i * 0.25} />
      ))}
      {Array.from({ length: enPlaya }).map((_, i) => (
        <Camion key={i} x={150 + i * 120} y={base - 8} color={logo.color} esc={0.9} />
      ))}
      {Array.from({ length: Math.min(2, taller) }).map((_, i) => (
        <g key={i}>
          <Camion x={ANCHO - 220 + i * 60} y={base - 66} color="#9e9e9e" esc={0.5} />
        </g>
      ))}
      {Array.from({ length: viajando }).map((_, i) => (
        <Camion key={i} x={i % 2 === 0 ? 20 + i * 200 : 140 + i * 200} y={base + (i % 2 === 0 ? 14 : 30)} color={logo.color} esc={0.8} mueve delay={i * 0.8} rumbo={i % 2 === 0 ? 1 : -1} />
      ))}
      {camiones > enPlaya + viajando + Math.min(2, taller) && (
        <g transform={`translate(${ANCHO - 160},${base - 40})`}>
          <rect width={130} height={18} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={65} y={13} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">{camiones} camiones en total</text>
        </g>
      )}
      {masGente}
      <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
      {cartel}
    </g>
  );
}

// ---------------- Medios: estudio de juegos, set de filmación y redacción ----------------

function Medios({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const tipo = d.extras.medios ?? 0;
  const base = 222;
  const gente = figuras(d, 10);
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const cartel = d.alerta && TEXTO_ALERTA[d.alerta] ? <Cartel x={250} y={52} texto={TEXTO_ALERTA[d.alerta]} /> : null;
  const masGente = total > 10 ? (
    <g transform="translate(24,236)">
      <rect width={110} height={18} rx={6} fill="rgba(0,0,0,0.55)" />
      <text x={55} y={13} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{Math.max(0, total - 10)} personas más</text>
    </g>
  ) : null;
  const ancho = [300, 360, 420, 470, 520][d.etapa];

  if (tipo === 2) {
    // Redacción: escritorios con pantallas, la pantalla grande con los lectores en vivo y la cinta de última hora.
    const notas = Math.round(d.extras.notas ?? 0);
    return (
      <g>
        <rect width={ANCHO} height={ALTO} fill="#e9edf2" />
        <rect y={base} width={ANCHO} height={ALTO - base} fill="#b7aa98" />
        <rect x={16} y={30} width={ancho} height={base - 30} fill="#f7f8fa" stroke="#c7cfd8" />
        <rect x={16} y={30} width={ancho} height={16} fill={logo.color} />
        <text x={16 + ancho / 2} y={42} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff" fontFamily="Georgia, serif">{nombre.slice(0, 30)}</text>
        {/* La pantalla con los lectores en vivo */}
        <rect x={30} y={56} width={120} height={64} rx={3} fill="#1f2a37" />
        <polyline points="36,110 52,104 68,106 84,94 100,98 116,84 132,80 144,72" fill="none" stroke="#3ddc84" strokeWidth={2} />
        <text x={36} y={68} fontSize={8.5} fill="#9fb3c8" fontFamily="system-ui, sans-serif">Lectores ahora</text>
        {/* Cinta de última hora */}
        <rect x={160} y={56} width={ancho - 154} height={16} fill="#dc3c3d" />
        <text x={166} y={68} fontSize={9.5} fontWeight={700} fill="#fff" fontFamily="system-ui, sans-serif">ÚLTIMO MOMENTO</text>
        <text x={166} y={86} fontSize={9.5} fill="#5a6b7d" fontFamily="system-ui, sans-serif">{formatoNumeroEscena(notas)} notas esta semana</text>
        {(d.extras.evento ?? 0) === 1 && <Cartel x={16 + ancho - 70} y={86} texto="🎤 Evento en preparación" fondo="#f2c200" tinta="#1a1a1a" />}
        {gente.map((g, i) => (
          <Puesto key={i} x={50 + (i % 5) * ((ancho - 40) / 5)} y={base - 64 + Math.floor(i / 5) * 54} esc={0.9} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.5} caida={false} delay={i * 0.2} />
        ))}
        {/* Diarios apilados y la taza del editor */}
        <rect x={ancho - 30} y={base - 20} width={30} height={14} fill="#fafafa" stroke="#999" />
        <rect x={ancho - 28} y={base - 26} width={30} height={6} fill="#eeeeee" stroke="#999" />
        {masGente}
        <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
        {cartel}
      </g>
    );
  }

  if (tipo === 1) {
    const rodando = (d.extras.rodando ?? 0) > 0;
    if (rodando) {
      // Set de filmación: la cámara, los reflectores, el decorado y la claqueta.
      const claqueta = (d.extras.claqueta ?? 0) === 1;
      return (
        <g>
          <rect width={ANCHO} height={ALTO} fill="#2b2e35" />
          <rect y={base} width={ANCHO} height={ALTO - base} fill="#4a4036" />
          {/* El decorado */}
          <rect x={300} y={60} width={300} height={base - 60} fill="#d8c3a5" />
          <rect x={330} y={90} width={70} height={60} fill="#8fb3d9" stroke="#6b4f35" strokeWidth={4} />
          <rect x={470} y={110} width={60} height={base - 110} fill="#7d5c3c" />
          <rect x={420} y={base - 40} width={90} height={24} rx={4} fill="#a84a4a" />
          {/* Reflectores y su luz */}
          <path d={`M90 50 L330 ${base} L560 ${base} L150 50 Z`} fill="#fff6c8" opacity={0.18} />
          {[90, 560].map((x, i) => (
            <g key={i}>
              <rect x={x - 2} y={56} width={4} height={base - 56} fill="#555" />
              <rect x={x - 16} y={40} width={32} height={22} rx={3} fill="#222" stroke="#666" />
              <circle cx={x} cy={51} r={7} fill="#fff6c8" />
            </g>
          ))}
          {/* La cámara sobre el trípode */}
          <g transform={`translate(190,${base - 70})`}>
            <rect x={-26} y={-16} width={52} height={30} rx={4} fill="#1d1d1d" />
            <circle cx={30} cy={-1} r={10} fill="#333" stroke="#777" />
            <circle cx={-12} cy={-26} r={11} fill="none" stroke="#1d1d1d" strokeWidth={4} />
            <circle cx={12} cy={-26} r={11} fill="none" stroke="#1d1d1d" strokeWidth={4} />
            <path d="M0 14 L-22 70 M0 14 L22 70 M0 14 L0 70" stroke="#444" strokeWidth={3} />
          </g>
          {/* La claqueta */}
          <g transform={`translate(260,${base - 40})`}>
            <rect x={0} y={0} width={34} height={22} fill="#111" stroke="#eee" />
            <g style={{ transformOrigin: '0px 0px', transform: claqueta ? 'rotate(-20deg)' : 'rotate(0deg)', transition: 'transform 0.3s' }}>
              <rect x={0} y={-8} width={34} height={7} fill="#eee" />
              {[0, 1, 2, 3].map((i) => <rect key={i} x={2 + i * 8} y={-8} width={4} height={7} fill="#111" />)}
            </g>
            <text x={17} y={15} textAnchor="middle" fontSize={7} fill="#eee" fontFamily="system-ui, sans-serif">TOMA 1</text>
          </g>
          {gente.map((g, i) => (
            <Persona key={i} x={40 + i * 22} y={base - 10} esc={0.9} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.4} delay={i * 0.2} />
          ))}
          <Persona x={380} y={base - 50} esc={1} color="#5a3d7a" activa delay={0.5} />
          <Persona x={440} y={base - 50} esc={1} color="#3d7a5a" activa delay={1} />
          {masGente}
          <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
          {cartel}
        </g>
      );
    }
    // La oficina de la productora: guiones, afiches de lo estrenado y la sala de montaje.
    const afiches = Math.min(6, Math.round(d.extras.catalogo ?? 0));
    const post = (d.extras.post ?? 0) > 0;
    return (
      <g>
        <rect width={ANCHO} height={ALTO} fill="#efe9e1" />
        <rect y={base} width={ANCHO} height={ALTO - base} fill="#9c8467" />
        <rect x={16} y={40} width={ancho} height={base - 40} fill="#faf6f0" stroke="#d3c7b5" />
        <rect x={16 + ancho / 2 - 90} y={46} width={180} height={18} rx={4} fill={logo.color} />
        <text x={16 + ancho / 2} y={59} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">🎬 {nombre.slice(0, 24)}</text>
        {Array.from({ length: afiches }).map((_, i) => (
          <g key={i} transform={`translate(${30 + i * 46},74)`}>
            <rect width={36} height={50} fill={['#3d5a80', '#c2577a', '#2f9e85', '#d9822b', '#5b6bd6', '#7b5ea7'][i % 6]} stroke="#333" />
            <circle cx={18} cy={20} r={8} fill="rgba(255,255,255,0.5)" />
            <rect x={6} y={38} width={24} height={4} fill="rgba(255,255,255,0.8)" />
          </g>
        ))}
        {afiches === 0 && (
          <g transform="translate(34,80)">
            {[0, 1, 2].map((i) => <rect key={i} x={i * 6} y={i * 4} width={34} height={44} fill="#fff" stroke="#bbb" />)}
            <text x={60} y={30} fontSize={10} fill="#8a7b66" fontFamily="system-ui, sans-serif">Guiones en desarrollo</text>
          </g>
        )}
        {post && (
          <g transform={`translate(${16 + ancho - 140},84)`}>
            <rect width={120} height={56} rx={3} fill="#1f2a37" />
            {[0, 1, 2].map((i) => <rect key={i} x={8} y={30 + i * 7} width={104 - i * 20} height={4} fill={['#5b6bd6', '#3ddc84', '#f2c200'][i]} />)}
            <rect x={8} y={8} width={46} height={18} fill="#444" />
            <text x={60} y={20} fontSize={8} fill="#9fb3c8" fontFamily="system-ui, sans-serif">Montaje</text>
          </g>
        )}
        {gente.map((g, i) => (
          <Puesto key={i} x={50 + (i % 5) * ((ancho - 40) / 5)} y={base - 20} esc={0.9} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.5} caida={false} delay={i * 0.2} />
        ))}
        {masGente}
        <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
        {cartel}
      </g>
    );
  }

  // Estudio de videojuegos: escritorios con dos pantallas, el póster del último juego y un sillón con joystick.
  const publicados = Math.round(d.extras.publicados ?? 0);
  const enDes = Math.round(d.extras.enDesarrollo ?? 0);
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill="#26233a" />
      <rect y={base} width={ANCHO} height={ALTO - base} fill="#3b3552" />
      <rect x={16} y={36} width={ancho} height={base - 36} fill="#312c4a" stroke="#4b4470" />
      <rect x={16 + ancho / 2 - 90} y={42} width={180} height={18} rx={4} fill={logo.color} />
      <text x={16 + ancho / 2} y={55} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">🎮 {nombre.slice(0, 24)}</text>
      {/* Luces de neón y los pósters de lo publicado */}
      <rect x={16} y={66} width={ancho} height={3} fill="#c86bfa" opacity={0.7} />
      {Array.from({ length: Math.min(5, publicados) }).map((_, i) => (
        <g key={i} transform={`translate(${30 + i * 44},76)`}>
          <rect width={34} height={46} fill={['#ff6b6b', '#4ecdc4', '#ffd93d', '#6c5ce7', '#ff9f43'][i % 5]} stroke="#111" />
          <path d="M8 34 L17 12 L26 34 Z" fill="rgba(0,0,0,0.35)" />
        </g>
      ))}
      {enDes > 0 && (
        <g transform={`translate(${16 + ancho - 130},78)`}>
          <rect width={112} height={40} rx={4} fill="#1d1a2e" stroke="#c86bfa" />
          <text x={56} y={16} textAnchor="middle" fontSize={9} fill="#e0d4ff" fontFamily="system-ui, sans-serif">En desarrollo</text>
          <text x={56} y={32} textAnchor="middle" fontSize={13} fontWeight={800} fill="#c86bfa" fontFamily="system-ui, sans-serif">{enDes} {enDes === 1 ? 'juego' : 'juegos'}</text>
        </g>
      )}
      {gente.map((g, i) => (
        <Puesto key={i} x={50 + (i % 5) * ((ancho - 40) / 5)} y={base - 20 - Math.floor(i / 5) * 46} esc={0.9} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.5} caida={false} delay={i * 0.2} />
      ))}
      {total === 0 && <Puesto x={80} y={base - 20} esc={0.9} color="#5b6bd6" activa caida={false} delay={0} />}
      {/* El sillón de pruebas */}
      <g transform={`translate(${Math.min(ANCHO - 80, 16 + ancho + 20)},${base - 30})`}>
        <rect x={0} y={0} width={70} height={26} rx={8} fill="#6c5ce7" />
        <rect x={0} y={-16} width={70} height={18} rx={8} fill="#7d6ff0" />
        <rect x={20} y={-46} width={44} height={28} rx={2} fill="#111" stroke="#555" />
        <rect x={24} y={-42} width={36} height={20} fill="#4ecdc4" className="parpadea" />
      </g>
      {masGente}
      <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
      {cartel}
    </g>
  );
}

// ---------------- Energía ----------------

/** Un "cigüeñal" de petróleo: la viga cabecea si el pozo anda; parado, queda quieto y con una luz roja. */
function Bomba({ x, y, anda, delay, esc = 1 }: { x: number; y: number; anda: boolean; delay: number; esc?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${esc})`}>
      <rect x={-18} y={-4} width={44} height={6} fill="#5d5348" />
      <path d="M-6 -2 L2 -36 L10 -2 Z" fill="none" stroke="#4a4f57" strokeWidth={3} />
      <rect x={16} y={-14} width={10} height={12} fill="#6b7178" />
      <g transform="translate(2,-36)">
        <g style={anda ? { transformOrigin: '0px 0px', animation: `cabeceo 2.6s ease-in-out ${delay}s infinite` } : { transformOrigin: '0px 0px', transform: 'rotate(8deg)' }}>
          <rect x={-26} y={-3} width={44} height={6} rx={2} fill={anda ? '#3a3f46' : '#8a8f96'} />
          <path d="M-26 -9 Q-34 0 -26 9 L-22 9 L-22 -9 Z" fill={anda ? '#3a3f46' : '#8a8f96'} />
        </g>
      </g>
      <rect x={-25} y={-30} width={2} height={28} fill="#777" />
      {!anda && <circle cx={20} cy={-18} r={3} fill="#dc3c3d" className="parpadea" />}
    </g>
  );
}

function Trailer({ x, y, logo, nombre, texto }: { x: number; y: number; logo: Logo; nombre: string; texto: string }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <rect x={0} y={-56} width={150} height={56} rx={3} fill="#f4f1ea" stroke="#a89f90" />
      <rect x={0} y={-56} width={150} height={12} fill={logo.color} />
      <text x={75} y={-47} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#fff" fontFamily="system-ui, sans-serif">{nombre.slice(0, 26)}</text>
      <rect x={10} y={-38} width={60} height={30} fill="#fff" stroke="#bbb" />
      <path d="M14 -14 L26 -30 L38 -20 L50 -32 L64 -16" fill="none" stroke="#5b6bd6" strokeWidth={1.2} />
      <rect x={20} y={-26} width={16} height={8} fill="none" stroke="#e0a030" strokeDasharray="2 1" />
      <text x={110} y={-24} textAnchor="middle" fontSize={8} fill="#6b6255" fontFamily="system-ui, sans-serif">{texto}</text>
      <rect x={96} y={-18} width={26} height={18} fill="#8a7b66" />
      <circle cx={20} cy={4} r={5} fill="#333" />
      <circle cx={130} cy={4} r={5} fill="#333" />
    </g>
  );
}

function Energia({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const tipo = d.extras.energia ?? 0;
  const base = 222;
  const gente = figuras(d, 8);
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const cartel = d.alerta && TEXTO_ALERTA[d.alerta] ? <Cartel x={250} y={52} texto={TEXTO_ALERTA[d.alerta]} /> : null;
  const masGente = total > 8 ? (
    <g transform="translate(24,236)">
      <rect width={110} height={18} rx={6} fill="rgba(0,0,0,0.55)" />
      <text x={55} y={13} textAnchor="middle" fontSize={10.5} fill="#fff" fontWeight={700} fontFamily="system-ui, sans-serif">+{Math.max(0, total - 8)} personas más</text>
    </g>
  ) : null;

  if (tipo === 0) {
    // La meseta: cigüeñales cabeceando, los tanques con el logo y, si se perfora, la torre del equipo.
    const pozos = Math.round(d.extras.pozos ?? 0);
    const parados = Math.round(d.extras.parados ?? 0);
    const dibujados = Math.max(1, Math.min(9, pozos));
    const paradosDib = pozos > 0 ? Math.min(dibujados, Math.round((parados / pozos) * dibujados + (parados > 0 ? 0.49 : 0))) : 0;
    const perforando = (d.extras.perforando ?? 0) > 0;
    return (
      <g>
        <defs>
          <linearGradient id="cieloMeseta" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9fc6e4" />
            <stop offset="1" stopColor="#f1dfc0" />
          </linearGradient>
        </defs>
        <rect width={ANCHO} height={ALTO} fill="url(#cieloMeseta)" />
        <path d={`M0 150 L80 140 L140 146 L230 132 L320 142 L420 128 L520 140 L640 134 L640 ${base} L0 ${base} Z`} fill="#c9a46b" opacity={0.6} />
        <rect y={base - 40} width={ANCHO} height={ALTO - base + 40} fill="#d8b984" />
        <rect y={base} width={ANCHO} height={ALTO - base} fill="#c4a06a" />
        {/* Matas de la meseta */}
        {[40, 190, 300, 470, 600].map((x, i) => <ellipse key={i} cx={x} cy={base - 6 + (i % 2) * 8} rx={9} ry={4} fill="#9a8f4a" />)}
        {/* Tanques */}
        {[0, 1].map((i) => (
          <g key={i} transform={`translate(${24 + i * 46},${base - 52})`}>
            <rect width={38} height={50} fill="#e9e6df" stroke="#9a9488" />
            <ellipse cx={19} cy={0} rx={19} ry={4} fill="#d6d2c8" stroke="#9a9488" />
            <rect x={0} y={18} width={38} height={8} fill={logo.color} />
          </g>
        ))}
        <text x={70} y={base + 14} textAnchor="middle" fontSize={9} fontWeight={700} fill="#5d5348" fontFamily="system-ui, sans-serif">{nombre.slice(0, 22)}</text>
        {Array.from({ length: dibujados }).map((_, i) => {
          const fila = i % 2;
          const x = 150 + i * (perforando ? 44 : 52);
          return <Bomba key={i} x={x} y={base - 8 - fila * 26} esc={fila ? 0.8 : 1} anda={i >= paradosDib && d.alerta !== 'paroPetrolero'} delay={i * 0.37} />;
        })}
        {perforando && (
          <g transform={`translate(${ANCHO - 70},${base})`}>
            <path d="M-22 0 L0 -120 L22 0" fill="none" stroke="#c0392b" strokeWidth={3} />
            {[1, 2, 3, 4, 5].map((k) => <line key={k} x1={-22 + k * 3.6} y1={-k * 20} x2={22 - k * 3.6} y2={-k * 20} stroke="#c0392b" strokeWidth={1.5} />)}
            <rect x={-30} y={-8} width={60} height={8} fill="#7f8c8d" />
            <circle cx={0} cy={-122} r={3} fill="#f2c200" className="parpadea" />
          </g>
        )}
        <Camioneta x={92} y={base + 4} color={logo.color} mueve delay={0.4} />
        {gente.map((g, i) => (
          <Persona key={i} x={170 + i * 46} y={base + 18} esc={0.8} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.5} gorro delay={i * 0.3} />
        ))}
        {masGente}
        <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
        {cartel}
      </g>
    );
  }

  const mw = d.extras.mw ?? 0;
  const obra = (d.extras.obra ?? 0) > 0;
  if (tipo === 1) {
    // Parque solar: filas de paneles que brillan más en verano; sin parques, el tráiler con los planos.
    const paneles = Math.round(d.extras.paneles ?? 0);
    const filas = Math.min(4, Math.max(1, Math.ceil(paneles / 12)));
    const porFila = paneles > 0 ? Math.min(12, Math.ceil(paneles / filas)) : 0;
    const verano = d.temporada === 'alta';
    const solY = verano ? 34 : d.temporada === 'baja' ? 70 : 50;
    return (
      <g>
        <rect width={ANCHO} height={ALTO} fill={verano ? '#bfe0f7' : '#d3e3ef'} />
        <circle cx={300} cy={solY} r={verano ? 22 : 17} fill="#ffd54a" />
        <circle cx={300} cy={solY} r={verano ? 32 : 24} fill="#ffd54a" opacity={0.25} />
        <rect y={base - 70} width={ANCHO} height={ALTO - base + 70} fill="#b9c98a" />
        <rect y={base} width={ANCHO} height={ALTO - base} fill="#a4b574" />
        {mw === 0 && !obra && <Trailer x={30} y={base - 4} logo={logo} nombre={nombre} texto="Proyecto en papeles" />}
        {Array.from({ length: filas }).map((_, f) => (
          <g key={f}>
            {Array.from({ length: porFila }).map((_, i) => {
              const x = (mw === 0 ? 220 : 30) + i * 34 + f * 6;
              const y = base - 70 + f * 18;
              return (
                <g key={i} transform={`translate(${x},${y})`}>
                  <rect x={12} y={8} width={2} height={10} fill="#777" />
                  <path d="M0 10 L8 0 L34 0 L26 10 Z" fill="#26476e" stroke="#9fb3c8" strokeWidth={0.6} />
                  <path d="M4 5 L30 5 M14 0 L10 10 M22 0 L18 10" stroke="#5b86b5" strokeWidth={0.5} />
                </g>
              );
            })}
          </g>
        ))}
        {obra && (
          <g transform={`translate(${ANCHO - 120},${base})`}>
            <rect x={0} y={-8} width={70} height={8} fill="#e0a030" />
            {[0, 1, 2].map((i) => <path key={i} d={`M${8 + i * 22} -8 L${14 + i * 22} -24 L${20 + i * 22} -8`} fill="#26476e" opacity={0.6} />)}
            <Cartel x={-40} y={-40} texto="🚧 Obra en marcha" fondo="#f2c200" tinta="#1a1a1a" />
          </g>
        )}
        {mw > 0 && (
          <g transform={`translate(${ANCHO - 60},${base - 40})`}>
            <rect width={36} height={30} fill="#d9dde2" stroke="#8a96a3" />
            <path d="M8 8 L14 16 L10 16 L16 24" stroke="#f2c200" strokeWidth={2} fill="none" />
            <line x1={18} y1={0} x2={18} y2={-50} stroke="#6b7178" strokeWidth={2} />
            <line x1={18} y1={-50} x2={60} y2={-62} stroke="#6b7178" strokeWidth={1} />
          </g>
        )}
        {gente.map((g, i) => (
          <Persona key={i} x={(mw === 0 && !obra ? 200 : 60) + i * 40} y={base + 18} esc={0.8} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.5} gorro={g.rol === 'operacion'} delay={i * 0.3} />
        ))}
        {masGente}
        <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
        {cartel}
      </g>
    );
  }

  // Baterías: contenedores blancos en fila con su luz de estado, la subestación y las líneas.
  const contenedores = Math.round(d.extras.contenedores ?? 0);
  return (
    <g>
      <rect width={ANCHO} height={ALTO} fill="#dfe8ef" />
      <rect y={base - 60} width={ANCHO} height={ALTO - base + 60} fill="#c9c3b5" />
      <rect y={base} width={ANCHO} height={ALTO - base} fill="#b5ae9e" />
      {/* Torres y cables de la red */}
      {[420, 560].map((x, i) => (
        <g key={i}>
          <path d={`M${x - 12} ${base - 60} L${x} ${base - 160} L${x + 12} ${base - 60}`} fill="none" stroke="#6b7178" strokeWidth={2} />
          <line x1={x - 24} y1={base - 140} x2={x + 24} y2={base - 140} stroke="#6b7178" strokeWidth={2} />
        </g>
      ))}
      <path d={`M380 ${base - 140} Q490 ${base - 120} 600 ${base - 140}`} fill="none" stroke="#555" strokeWidth={1} />
      {contenedores === 0 && !obra && <Trailer x={30} y={base - 4} logo={logo} nombre={nombre} texto="Proyecto en papeles" />}
      {Array.from({ length: Math.min(12, contenedores) }).map((_, i) => {
        const x = 30 + (i % 6) * 56;
        const y = base - 34 - Math.floor(i / 6) * 40;
        return (
          <g key={i} transform={`translate(${x},${y})`}>
            <rect width={50} height={30} fill="#f7f7f5" stroke="#9aa0a6" />
            <rect y={4} width={50} height={4} fill={logo.color} />
            {[1, 2, 3, 4].map((k) => <line key={k} x1={k * 10} y1={10} x2={k * 10} y2={28} stroke="#d0d3d6" />)}
            <circle cx={44} cy={20} r={2.2} fill="#3ddc84" className="parpadea" style={{ animationDelay: `${i * 0.17}s` }} />
          </g>
        );
      })}
      {(contenedores > 0 || obra) && (
        <g transform={`translate(380,${base - 50})`}>
          <rect width={60} height={46} fill="#cfd5db" stroke="#7d8790" />
          <rect x={8} y={8} width={18} height={30} fill="#8a96a3" />
          <rect x={34} y={8} width={18} height={30} fill="#8a96a3" />
          <path d="M30 4 L36 16 L30 16 L36 28" stroke="#f2c200" strokeWidth={2} fill="none" />
        </g>
      )}
      {obra && <Cartel x={200} y={base - 90} texto="🚧 Obra en marcha" fondo="#f2c200" tinta="#1a1a1a" />}
      {mw > 0 && <text x={30} y={base + 16} fontSize={9} fontWeight={700} fill="#5d5348" fontFamily="system-ui, sans-serif">{nombre.slice(0, 28)}</text>}
      {gente.map((g, i) => (
        <Persona key={i} x={(contenedores === 0 && !obra ? 200 : 240) + i * 34} y={base + 18} esc={0.8} color={COLOR_ROL[g.rol] ?? '#777'} activa={g.ocupacion > 0.5} gorro={g.rol === 'operacion'} delay={i * 0.3} />
      ))}
      {masGente}
      <Tablero x={ANCHO - 206} y={6} items={d.tablero} />
      {cartel}
    </g>
  );
}

function formatoNumeroEscena(n: number): string {
  return Math.round(n).toLocaleString('es-AR');
}

export function Escena({ d, logo, nombre }: { d: DescripcionEscena; logo: Logo; nombre: string }) {
  const total = d.personas.reduce((s, p) => s + p.cantidad, 0);
  const desc = `${d.lugar}. ${total} personas trabajando${d.vehiculos > 0 ? `, ${d.vehiculos} vehículos` : ''}${d.alerta ? `. Alerta: ${TEXTO_ALERTA[d.alerta] ?? d.alerta}` : ''}.`;
  return (
    <div className="escena">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label={desc}>
        {d.familia === 'software' && <Oficina d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'hogar' && (d.extras.alarmas ? <Alarmas d={d} logo={logo} nombre={nombre} /> : <Taller d={d} logo={logo} nombre={nombre} />)}
        {d.familia === 'gastronomia' && (d.extras.rapida ? <Rapida d={d} logo={logo} nombre={nombre} /> : <Restaurante d={d} logo={logo} nombre={nombre} />)}
        {d.familia === 'comercio' && <Comercio d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'online' && <Deposito d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'industria' && <Fabrica d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'biotec' && <Laboratorio d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'servicios' && <Servicios d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'salud' && <Salud d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'fintech' && <Fintech d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'plataformas' && <Plataforma d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'hardware' && <Hardware d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'inmobiliaria' && <Inmobiliaria d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'turismo' && <Turismo d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'educacion' && <Educacion d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'logistica' && <Logistica d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'medios' && <Medios d={d} logo={logo} nombre={nombre} />}
        {d.familia === 'energia' && <Energia d={d} logo={logo} nombre={nombre} />}
      </svg>
      <div className="pie-escena">{d.lugar} · {total} {total === 1 ? 'persona' : 'personas'}</div>
      {/* En pantallas chicas el tablero del dibujo queda ilegible: se muestra con texto normal. */}
      <div className="tablero-html" aria-hidden="true">
        {d.alerta && <span className="alerta-escena">{TEXTO_ALERTA[d.alerta] ?? d.alerta}</span>}
        {d.tablero.map((it, i) => (
          <span key={i}>{it.etiqueta}: <b>{it.valor}</b></span>
        ))}
      </div>
    </div>
  );
}
