// Rubro L2 — Paquetería. Nicho: última milla para tiendas online.
// Valores de referencia: 2026, en dólares de EE. UU. Las camionetas y el combustible siguen al dólar; las tarifas,
// a los precios del país.
// Lo propio: la clave son los paquetes por parada (densidad: cuantos más paquetes en la misma zona, más barato cada
// uno); el centro de distribución pone el techo; Black Friday y Navidad multiplican el volumen por dos o tres; los
// repartidores por paquete (apps) cubren los picos pero salen caros; y si no entregás a tiempo, las tiendas se van.

import type { DatosRubroLogistica } from '../tipos';

export const RUBRO_PAQUETERIA: DatosRubroLogistica = {
  id: 'paqueteria',
  familia: 'logistica',
  tipo: 'paqueteria',
  nombre: 'Paquetería',
  nicho: 'Última milla para tiendas online',
  descripcion:
    'Retirás los paquetes de las tiendas online, los clasificás en tu centro de distribución y los entregás casa por casa con tus camionetas (o con repartidores que cobran por paquete). Cobrás por paquete según la zona y la velocidad. La clave es la densidad: cuantos más paquetes por parada, más barato sale cada uno. En Black Friday y Navidad el volumen se duplica.',
  modelos: [
    { id: 'estandar', nombre: 'Entrega en 24 a 72 horas', descripcion: 'Más barato: se arman recorridos largos y densos. Lo que piden casi todas las tiendas.' },
    { id: 'mismoDia', nombre: 'Entrega en el día', descripcion: 'Se cobra bastante más, pero los recorridos son más cortos y con menos paquetes: cada camioneta reparte menos.' },
  ],
  clientes: [
    { id: 'pymes', nombre: 'Tiendas chicas', descripcion: 'Muchas tiendas con pocos paquetes cada una: pagan el precio de lista pero se van fácil.' },
    { id: 'grandes', nombre: 'Grandes tiendas online', descripcion: 'Cientos o miles de paquetes por día cada una: negocian 25% menos y exigen que el 95% llegue a tiempo.' },
  ],
  elasticidad: { barato: -3.5, intermedio: -2.8, premium: -2 },
  pesoSegmento: { barato: 0.45, intermedio: 0.4, premium: 0.15 },
  sensibilidad: { economia: 0.7, tasas: 0.4, tipoDeCambio: 0.4, modas: 0.3 },
  canales: [
    { id: 'integraciones', nombre: 'Integraciones con plataformas de tiendas', descripcion: 'Aparecer como opción de envío en las plataformas donde se arman las tiendas online: llegás a muchas tiendas chicas.', costoPorContactoUSD: 4, techo: 0.12, demora: 4, construyeMarca: 0.5, nivelPrecio: 'software' },
    { id: 'visitas', nombre: 'Visitas comerciales', descripcion: 'Reuniones con los responsables de logística de tiendas medianas y grandes.', costoPorContactoUSD: 35, techo: 0.05, demora: 6, construyeMarca: 1, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'operaciones', nombre: 'Gerente de operaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Arma los recorridos, ordena el centro y mide cada parada.', efecto: 'Más paquetes por camioneta y más entregas a tiempo.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Tiendas medianas y grandes, contratos y precios.', efecto: 'Más tiendas, que se quedan más.' },
    { id: 'tecnologia', nombre: 'Responsable de tecnología', puesto: 'cto', habilidad: 'tecnica', descripcion: 'Ruteo, seguimiento en línea y las integraciones con las tiendas.', efecto: 'Recorridos más cortos y tiendas que se conectan solas.' },
  ],
  areas: [
    { id: 'repartidores', nombre: 'Repartidores', puesto: 'choferReparto', descripcion: 'Uno por camioneta: salen a la mañana con el recorrido armado. Sin repartidor, la camioneta no sale.', rotacionAnual: 0.45, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.7, escasez: 0.35 },
    { id: 'deposito', nombre: 'Centro de distribución', puesto: 'operarioDeposito', descripcion: 'Reciben, escanean y clasifican los paquetes por zona. Uno cada unos 450 paquetes por día.', rotacionAnual: 0.4, semanasContratar: 2, semanasAprendizaje: 4, productividadInicial: 0.7, escasez: 0.15 },
    { id: 'comercial', nombre: 'Ventas', puesto: 'vendedorEmpresas', descripcion: 'Suman tiendas: las chicas llegan solas si te conocen; las grandes hay que ir a buscarlas.', rotacionAnual: 0.25, semanasContratar: 5, semanasAprendizaje: 12, productividadInicial: 0.4, escasez: 0.3 },
  ],
  valuacion: {
    metodo: 'Múltiplo del EBITDA',
    descripcion: 'Entre 5 y 8 veces lo que gana antes de amortizaciones, según cuánto crece el volumen.',
  },
  escala: ['Un galpón y tres camionetas', 'Reparto en toda la ciudad', 'Centro grande y tiendas importantes', 'Paquetería regional', 'La red de reparto de las grandes tiendas'],
  nombresCompetidores: ['Envíos Rayo', 'Correo Celeste', 'Paquetes Ya', 'Última Cuadra', 'Entregas Colibrí', 'Flecha Envíos', 'Puerta a Puerta', 'Mensajería Faro'],
  ajusteSegmento: {
    barato: { precio: 0.88, costo: 0.92, calidadEsperada: 55 },
    intermedio: { precio: 1, costo: 1, calidadEsperada: 66 },
    premium: { precio: 1.25, costo: 1.12, calidadEsperada: 80 },
  },
  vehiculos: [
    { id: 'camioneta', nombre: 'Camioneta de reparto', descripcion: 'Furgón de carga liviana: hasta unos 160 paquetes por jornada si el recorrido es denso.', capacidad: 160, precioNuevoUSD: 48_000, precioUsadoUSD: 24_000, edadUsado: 5, leasingMesUSD: 950, consumo: 0.12, mantenimientoUSD: 0.07, seguroMesUSD: 220, usoSemanaMax: 6, vidaUtilAnios: 8, personal: 1 },
  ],
  combustibleLitroUSD: { AR: 1.1, US: 1.0 },
  volatilidadCombustible: 0.03,
  primaCobertura: 0.05,
  zonas: {
    AR: [
      { id: 'centro', nombre: 'Capital', descripcion: 'Edificios y mucha gente por cuadra: muchas paradas por hora, pero tránsito y estacionamiento difíciles.', paquetesDia: 90_000, paradasHora: 11, kmParada: 0.5, recargo: 1 },
      { id: 'norte', nombre: 'Zona norte', descripcion: 'Casas y barrios cerrados: más distancia entre paradas.', paquetesDia: 60_000, paradasHora: 8, kmParada: 1.4, recargo: 1.05 },
      { id: 'oeste', nombre: 'Zona oeste y sur', descripcion: 'Mucho volumen y barrios extendidos.', paquetesDia: 70_000, paradasHora: 7, kmParada: 1.8, recargo: 1.08 },
      { id: 'afueras', nombre: 'Gran La Plata y alrededores', descripcion: 'Lejos del centro: se cobra más, pero cada parada cuesta el doble.', paquetesDia: 20_000, paradasHora: 5, kmParada: 3.5, recargo: 1.25 },
    ],
    US: [
      { id: 'centro', nombre: 'Centro y barrios densos', descripcion: 'Edificios y departamentos: muchas paradas por hora.', paquetesDia: 70_000, paradasHora: 12, kmParada: 0.4, recargo: 1 },
      { id: 'norte', nombre: 'Barrios cercanos', descripcion: 'Casas con jardín, cerca del centro.', paquetesDia: 90_000, paradasHora: 9, kmParada: 1.1, recargo: 1.05 },
      { id: 'oeste', nombre: 'Suburbios', descripcion: 'Mucho volumen, pero las casas están lejos unas de otras.', paquetesDia: 110_000, paradasHora: 7, kmParada: 2.2, recargo: 1.1 },
      { id: 'afueras', nombre: 'Afueras', descripcion: 'Pueblos y casas aisladas: se cobra más, pero cada parada cuesta el doble.', paquetesDia: 30_000, paradasHora: 4.5, kmParada: 5, recargo: 1.3 },
    ],
  },
  precioPaqueteUSD: { AR: 1.9, US: 4.8 },
  recargoMismoDia: 0.55,
  flexPaqueteUSD: { AR: 1.55, US: 4.0 },
  centro: { capacidadInicial: { barato: 600, intermedio: 1_000, premium: 2_000 }, alquilerMilMesUSD: 5_000, ampliacionMilUSD: 45_000, semanasAmpliacion: 8, paquetesPorOperario: 450 },
  mercadoUSD: 25_000_000_000,
  calidadCompetidores: [50, 80],
};
