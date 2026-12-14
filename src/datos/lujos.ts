// Lujos: casas, autos, relojes, yates, aviones, arte, islas y equipos deportivos. Todos inventados (sin marcas ni
// lugares exactos). Precios y costos aproximados a los de 2026 en dólares: mantener un yate cuesta cerca del 10% de su
// precio por año (tripulación, amarre, arreglos); un jet, entre 8% y 12% (pilotos, combustible, hangar).

export type CategoriaLujo = 'casa' | 'auto' | 'reloj' | 'yate' | 'avion' | 'arte' | 'isla' | 'equipo';

export interface DatosLujo {
  id: string;
  categoria: CategoriaLujo;
  nombre: string;
  descripcion: string;
  /** Precio en dólares de 2026. */
  precioUSD: number;
  /** Impuestos, comisiones y escritura al comprar y al vender (sobre el precio). */
  costoCompra: number;
  costoVenta: number;
  /** Mantenimiento por año sobre el valor (tripulación, seguros, guarda, personal, impuestos). */
  mantenimiento: number;
  /** Cuánto cambia su valor por año además de la inflación en dólares (negativo = se gasta) y cuánto se sacude. */
  realAnual: number;
  volatilidad: number;
  /** Puntos de reputación que te da tenerlo (se ganan al comprar y se pierden la mitad al vender). */
  prestigio: number;
  /** Contactos con inversores que te abre (eventos, viajes, palcos). */
  contactos: number;
  /** Qué tan ostentoso es (0 a 1): cuánto lo critican si a tu empresa le va mal. */
  ostentacion: number;
  /** Una casa donde vivís: dejás de pagar alquiler (tu costo de vida baja). */
  vivienda?: boolean;
  /** Equipo deportivo: resultado de caja por año sobre su valor (casi siempre pierden plata) y temporadas. */
  resultadoAnual?: number;
}

/** Cuánto baja tu costo de vida si vivís en una casa propia (el alquiler que ya no pagás). */
export const AHORRO_VIVIENDA = 0.25;
/** Lo máximo de reputación y de contactos que pueden darte los lujos, sumados. */
export const TOPE_PRESTIGIO_LUJOS = 12;
export const TOPE_CONTACTOS_LUJOS = 15;

export const CATEGORIAS_LUJO: Record<CategoriaLujo, string> = {
  casa: 'Casas',
  auto: 'Autos',
  reloj: 'Relojes',
  yate: 'Yates',
  avion: 'Aviones',
  arte: 'Arte',
  isla: 'Islas',
  equipo: 'Equipos deportivos',
};

export const LUJOS: DatosLujo[] = [
  { id: 'casa-barrio', categoria: 'casa', nombre: 'Casa en un barrio cerrado', descripcion: 'Una casa grande con jardín y pileta en un barrio cerrado de las afueras de Buenos Aires. Vivís ahí: dejás de pagar alquiler.', precioUSD: 450_000, costoCompra: 0.07, costoVenta: 0.04, mantenimiento: 0.02, realAnual: 0.005, volatilidad: 0.04, prestigio: 1, contactos: 0, ostentacion: 0.1, vivienda: true },
  { id: 'casa-ciudad', categoria: 'casa', nombre: 'Casa en un suburbio de Nueva York', descripcion: 'Una casa de cinco dormitorios en un suburbio caro, cerca de buenos colegios. Vivís ahí: dejás de pagar alquiler.', precioUSD: 2_400_000, costoCompra: 0.04, costoVenta: 0.07, mantenimiento: 0.025, realAnual: 0.01, volatilidad: 0.05, prestigio: 2, contactos: 1, ostentacion: 0.2, vivienda: true },
  { id: 'estancia', categoria: 'casa', nombre: 'Estancia en la Patagonia', descripcion: 'Miles de hectáreas con lago y montaña. Se valoriza despacio y da que hablar; mantenerla cuesta.', precioUSD: 3_500_000, costoCompra: 0.07, costoVenta: 0.05, mantenimiento: 0.02, realAnual: 0.015, volatilidad: 0.06, prestigio: 4, contactos: 2, ostentacion: 0.5 },
  { id: 'penthouse', categoria: 'casa', nombre: 'Penthouse en Manhattan', descripcion: 'Los dos últimos pisos de una torre con vista al parque. Vivís ahí cuando estás en la ciudad.', precioUSD: 14_000_000, costoCompra: 0.04, costoVenta: 0.07, mantenimiento: 0.025, realAnual: 0.01, volatilidad: 0.07, prestigio: 5, contactos: 3, ostentacion: 0.6, vivienda: true },
  { id: 'mansion-playa', categoria: 'casa', nombre: 'Mansión frente al mar en California', descripcion: 'Una mansión con playa propia. De las casas más caras del país; los seguros contra incendios y tormentas son enormes.', precioUSD: 38_000_000, costoCompra: 0.04, costoVenta: 0.07, mantenimiento: 0.03, realAnual: 0.015, volatilidad: 0.08, prestigio: 7, contactos: 4, ostentacion: 0.8, vivienda: true },
  { id: 'auto-sedan', categoria: 'auto', nombre: 'Sedán de lujo alemán', descripcion: 'Cómodo, rápido y discreto. Pierde un sexto de su valor por año.', precioUSD: 120_000, costoCompra: 0.08, costoVenta: 0.05, mantenimiento: 0.04, realAnual: -0.16, volatilidad: 0.03, prestigio: 0.5, contactos: 0, ostentacion: 0.15 },
  { id: 'auto-deportivo', categoria: 'auto', nombre: 'Deportivo italiano', descripcion: 'Un auto de carrera para la calle. Se nota cuando llegás; se gasta rápido.', precioUSD: 380_000, costoCompra: 0.08, costoVenta: 0.06, mantenimiento: 0.05, realAnual: -0.1, volatilidad: 0.05, prestigio: 1.5, contactos: 0, ostentacion: 0.7 },
  { id: 'auto-clasico', categoria: 'auto', nombre: 'Auto clásico de colección', descripcion: 'Un modelo de los años cincuenta, restaurado. Los coleccionistas pagan cada vez más, pero el mercado es chico.', precioUSD: 1_500_000, costoCompra: 0.1, costoVenta: 0.1, mantenimiento: 0.02, realAnual: 0.03, volatilidad: 0.12, prestigio: 2, contactos: 1, ostentacion: 0.4 },
  { id: 'reloj', categoria: 'reloj', nombre: 'Reloj suizo de edición limitada', descripcion: 'Hecho a mano, con lista de espera. Algunos modelos suben de precio; otros no.', precioUSD: 75_000, costoCompra: 0.05, costoVenta: 0.15, mantenimiento: 0.005, realAnual: 0.015, volatilidad: 0.12, prestigio: 0.5, contactos: 0, ostentacion: 0.2 },
  { id: 'yate-chico', categoria: 'yate', nombre: 'Yate de 25 metros', descripcion: 'Cuatro camarotes y tripulación de cinco. Sirve para invitar gente que conviene conocer.', precioUSD: 6_000_000, costoCompra: 0.05, costoVenta: 0.1, mantenimiento: 0.1, realAnual: -0.07, volatilidad: 0.05, prestigio: 3, contactos: 4, ostentacion: 0.7 },
  { id: 'superyate', categoria: 'yate', nombre: 'Superyate de 80 metros', descripcion: 'Helipuerto, pileta y treinta tripulantes. Las fiestas a bordo son famosas; las críticas, también.', precioUSD: 160_000_000, costoCompra: 0.05, costoVenta: 0.1, mantenimiento: 0.1, realAnual: -0.05, volatilidad: 0.05, prestigio: 8, contactos: 8, ostentacion: 1 },
  { id: 'jet-liviano', categoria: 'avion', nombre: 'Jet liviano', descripcion: 'Seis asientos, vuelos de hasta tres horas. Ahorra días de viaje y te hace llegar a reuniones a las que otros no llegan.', precioUSD: 9_000_000, costoCompra: 0.04, costoVenta: 0.06, mantenimiento: 0.12, realAnual: -0.07, volatilidad: 0.04, prestigio: 2, contactos: 4, ostentacion: 0.5 },
  { id: 'jet-largo', categoria: 'avion', nombre: 'Jet de largo alcance', descripcion: 'Cruza el océano sin escalas, con dormitorio. El de los que juegan en las grandes ligas.', precioUSD: 72_000_000, costoCompra: 0.04, costoVenta: 0.06, mantenimiento: 0.08, realAnual: -0.06, volatilidad: 0.04, prestigio: 6, contactos: 7, ostentacion: 0.9 },
  { id: 'arte-joven', categoria: 'arte', nombre: 'Obras de artistas jóvenes', descripcion: 'Una colección de pintores que recién empiezan. Algunos se vuelven famosos; la mayoría no.', precioUSD: 250_000, costoCompra: 0.1, costoVenta: 0.15, mantenimiento: 0.01, realAnual: -0.01, volatilidad: 0.3, prestigio: 1, contactos: 1, ostentacion: 0.1 },
  { id: 'arte-maestro', categoria: 'arte', nombre: 'Cuadro de un maestro moderno', descripcion: 'Una obra que pasa por subasta cada veinte años. Guarda valor y abre las puertas de los museos y sus cenas.', precioUSD: 30_000_000, costoCompra: 0.12, costoVenta: 0.12, mantenimiento: 0.008, realAnual: 0.03, volatilidad: 0.15, prestigio: 6, contactos: 4, ostentacion: 0.4 },
  { id: 'isla', categoria: 'isla', nombre: 'Isla privada en el Caribe', descripcion: 'Playa, muelle y una casa principal. Para descansar lejos de todos; llevar cualquier cosa cuesta el triple.', precioUSD: 45_000_000, costoCompra: 0.06, costoVenta: 0.08, mantenimiento: 0.04, realAnual: 0.01, volatilidad: 0.08, prestigio: 7, contactos: 3, ostentacion: 1 },
  { id: 'club-ascenso', categoria: 'equipo', nombre: 'Club de fútbol del ascenso', descripcion: 'Un club con historia en la segunda división. La hinchada te quiere si ganan y te odia si pierden; casi siempre pierde plata.', precioUSD: 15_000_000, costoCompra: 0.03, costoVenta: 0.05, mantenimiento: 0, realAnual: 0.01, volatilidad: 0.12, prestigio: 6, contactos: 4, ostentacion: 0.6, resultadoAnual: -0.08 },
  { id: 'franquicia-liga', categoria: 'equipo', nombre: 'Equipo de la liga de fútbol de EE. UU.', descripcion: 'Una franquicia de una liga que crece. No se puede descender y los derechos de televisión suben: su valor creció más rápido que la bolsa.', precioUSD: 650_000_000, costoCompra: 0.03, costoVenta: 0.05, mantenimiento: 0, realAnual: 0.05, volatilidad: 0.1, prestigio: 12, contactos: 10, ostentacion: 0.8, resultadoAnual: -0.01 },
];
