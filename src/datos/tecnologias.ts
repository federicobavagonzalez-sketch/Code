// Tecnologías por época: cuándo llega cada una, qué rubros abre y cómo cambia el tamaño de los mercados.
// Años aproximados para EE. UU.; la Argentina suele llegar algo después (`retrasoAR`, en años).

import type { RubroId } from './tipos';

export interface DatosTecnologia {
  id: string;
  nombre: string;
  anio: number;
  retrasoAR: number;
  /** Texto para el diario cuando llega. */
  titulo: string;
  texto: string;
}

export const TECNOLOGIAS: DatosTecnologia[] = [
  { id: 'pc', nombre: 'Computadora personal', anio: 1981, retrasoAR: 3, titulo: 'Llega la computadora personal', texto: 'Las empresas empiezan a comprar computadoras de escritorio. Se abre un mercado enorme para el software y para quien las arme y las venda.' },
  { id: 'celular', nombre: 'Teléfono celular', anio: 1984, retrasoAR: 5, titulo: 'Aparece el teléfono celular', texto: 'Por ahora es caro y pesado, pero cambia cómo trabajan los vendedores y los técnicos.' },
  { id: 'internet', nombre: 'Internet comercial', anio: 1995, retrasoAR: 2, titulo: 'Internet llega a las casas', texto: 'Con un módem y la línea de teléfono, cualquiera se puede conectar. Nacen las primeras tiendas y diarios en la web.' },
  { id: 'comercioElectronico', nombre: 'Comercio electrónico', anio: 1997, retrasoAR: 2, titulo: 'Se puede comprar por internet', texto: 'Las primeras tiendas online venden libros, música y electrónica. Muchos todavía desconfían de poner la tarjeta.' },
  { id: 'camaraDigital', nombre: 'Cámara digital', anio: 2000, retrasoAR: 2, titulo: 'Las cámaras digitales se vuelven baratas', texto: 'Ya no hace falta revelar: las fotos se ven en la pantalla y se imprimen solo las que valen la pena. Las casas de fotos empiezan a sufrir.' },
  { id: 'bandaAncha', nombre: 'Banda ancha', anio: 2002, retrasoAR: 2, titulo: 'La banda ancha reemplaza al módem', texto: 'Internet siempre conectado y rápido: se puede ver video, bajar programas y trabajar en la web.' },
  { id: 'nube', nombre: 'Nube', anio: 2006, retrasoAR: 2, titulo: 'Nace la nube', texto: 'Las empresas alquilan servidores por hora en vez de comprarlos. Vender software por suscripción se vuelve barato de arrancar.' },
  { id: 'redesSociales', nombre: 'Redes sociales', anio: 2006, retrasoAR: 1, titulo: 'Las redes sociales explotan', texto: 'Millones de personas comparten su vida en internet. Aparece una forma nueva de hacer publicidad: muy precisa y, al principio, muy barata.' },
  { id: 'smartphone', nombre: 'Smartphone', anio: 2008, retrasoAR: 2, titulo: 'Llega el teléfono inteligente', texto: 'Una computadora en el bolsillo, con tienda de aplicaciones. Nace un mercado nuevo: las apps de consumo.' },
  { id: 'streaming', nombre: 'Streaming de video', anio: 2010, retrasoAR: 2, titulo: 'Las películas se ven por internet', texto: 'Por una cuota mensual, todo el catálogo en tu casa. Los videoclubes tienen los días contados y el cine y la TV cambian para siempre.' },
  { id: 'pagosDigitales', nombre: 'Billeteras y pagos con el celular', anio: 2012, retrasoAR: 3, titulo: 'Se paga con el celular', texto: 'Billeteras digitales y códigos QR: cobrar ya no exige una terminal cara. Los bancos sienten la competencia.' },
  { id: 'appsDelivery', nombre: 'Apps de delivery', anio: 2012, retrasoAR: 3, titulo: 'Pedir comida por app se vuelve costumbre', texto: 'Restaurantes y locales venden a domicilio sin repartidores propios, a cambio de una comisión alta.' },
  { id: 'autoElectrico', nombre: 'Auto eléctrico', anio: 2012, retrasoAR: 8, titulo: 'Los autos eléctricos llegan en serio', texto: 'Las baterías bajan de precio año a año y los eléctricos empiezan a competir con los de nafta.' },
  { id: 'solarBarata', nombre: 'Energía solar barata', anio: 2015, retrasoAR: 4, titulo: 'La energía solar ya no necesita subsidios', texto: 'Los paneles cuestan una fracción de lo que costaban diez años antes: un parque solar compite con una central a gas.' },
  { id: 'iaGenerativa', nombre: 'Inteligencia artificial generativa', anio: 2022, retrasoAR: 0, titulo: 'La inteligencia artificial escribe, dibuja y programa', texto: 'Programas que conversan y hacen trabajo de oficina. Consultoras, agencias y desarrolladores ven cómo cambia su negocio.' },
];

/** Desde qué año se puede fundar cada rubro (y hasta cuál, para los rubros de época). Los que no están, desde siempre. */
export const RUBRO_EXISTE: Partial<Record<RubroId, { desde: number; hasta?: number; tecnologia?: string }>> = {
  saas: { desde: 2000, tecnologia: 'internet' },
  app: { desde: 2008, tecnologia: 'smartphone' },
  marcaOnline: { desde: 1997, tecnologia: 'comercioElectronico' },
  compraventa: { desde: 1996, tecnologia: 'internet' },
  delivery: { desde: 2010, tecnologia: 'smartphone' },
  pagos: { desde: 1990 },
  cursosOnline: { desde: 2012, tecnologia: 'bandaAncha' },
  solar: { desde: 2005 },
  baterias: { desde: 2015, tecnologia: 'autoElectrico' },
  // Rubros de época: se pueden fundar hasta que la tecnología que los reemplaza ya se ve venir.
  videoclub: { desde: 1980, hasta: 2010 },
  fotos: { desde: 1980, hasta: 2005 },
  catalogo: { desde: 1980, hasta: 2008 },
};

/**
 * Rubros que una tecnología se va comiendo: el tamaño de su mercado (1 = la mejor época) según los años
 * desde que esa tecnología llegó al país (negativos: antes de que llegue). Así en la Argentina el videoclub
 * dura un par de años más que en EE. UU.
 */
export const DECLIVE_RUBRO: Partial<Record<RubroId, { tecnologia: string; puntos: [number, number][] }>> = {
  // Antes, la videocasetera recién se hacía común; el DVD a la venta y el cable con pago por evento le
  // sacan clientes desde mediados de los 2000, y el streaming lo termina.
  videoclub: { tecnologia: 'streaming', puntos: [[-30, 0.3], [-25, 0.75], [-20, 1], [-8, 1], [-4, 0.8], [-2, 0.65], [0, 0.45], [2, 0.22], [4, 0.1], [7, 0.03], [12, 0.01]] },
  // Los rollos: en su mejor momento hasta que las cámaras digitales se vuelven baratas.
  fotos: { tecnologia: 'camaraDigital', puntos: [[-20, 0.75], [-10, 1], [0, 1], [2, 0.88], [4, 0.6], [6, 0.32], [8, 0.15], [10, 0.07], [15, 0.02], [30, 0.01]] },
  // El catálogo resiste más: mucha gente tarda en animarse a comprar por internet.
  catalogo: { tecnologia: 'comercioElectronico', puntos: [[-17, 0.95], [-10, 1], [0, 1], [5, 0.85], [10, 0.6], [15, 0.35], [20, 0.15], [29, 0.06]] },
};

/**
 * Tamaño del mercado del rubro en cada época, respecto de hoy (2026 = 1). Entre dos años, cambia parejo.
 * Sale de cuánta gente usaba la tecnología que el rubro necesita (o de cuánto se usaba lo que después la reemplazó).
 */
export const MERCADO_EPOCA: Partial<Record<RubroId, [number, number][]>> = {
  // Software en la nube: pocas empresas lo usaban antes de 2010.
  saas: [[2000, 0.04], [2006, 0.12], [2010, 0.3], [2015, 0.55], [2020, 0.85], [2026, 1]],
  app: [[2008, 0.08], [2010, 0.3], [2013, 0.6], [2018, 0.9], [2026, 1]],
  // El software instalado fue enorme en los 90 y 2000; la nube lo achicó.
  licencias: [[1980, 0.25], [1985, 0.7], [1990, 1.3], [2000, 2], [2010, 1.8], [2018, 1.2], [2026, 1]],
  marcaOnline: [[1997, 0.02], [2000, 0.06], [2005, 0.15], [2010, 0.35], [2015, 0.6], [2020, 0.95], [2026, 1]],
  compraventa: [[1996, 0.03], [2000, 0.12], [2005, 0.28], [2010, 0.5], [2015, 0.75], [2020, 0.95], [2026, 1]],
  delivery: [[2010, 0.08], [2014, 0.3], [2018, 0.65], [2020, 1], [2026, 1]],
  pagos: [[1990, 0.25], [2000, 0.4], [2010, 0.6], [2015, 0.75], [2020, 0.95], [2026, 1]],
  cursosOnline: [[2012, 0.2], [2016, 0.4], [2019, 0.55], [2020, 1.2], [2022, 0.95], [2026, 1]],
  computadoras: [[1980, 0.15], [1985, 0.45], [1990, 0.8], [2000, 1.4], [2010, 1.25], [2026, 1]],
  videojuegos: [[1980, 0.3], [1990, 0.45], [2000, 0.6], [2010, 0.8], [2020, 1], [2026, 1]],
  agenciaViajes: [[1980, 1.8], [2000, 1.7], [2010, 1.3], [2020, 0.9], [2026, 1]],
  solar: [[2005, 0.05], [2010, 0.15], [2015, 0.4], [2020, 0.75], [2026, 1]],
  baterias: [[2015, 0.15], [2020, 0.5], [2026, 1]],
};
