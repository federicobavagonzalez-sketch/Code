// Rubro F2 — Pagos. Nicho: cobros con tarjeta y QR para comercios, con billetera.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Lo propio: de cada venta que cobra un comercio te queda muy poco (lo grueso se lo llevan las tarjetas),
// así que vive de la escala; la plata de los comercios pasa por tu caja (y deja intereses) y el fraude se paga.

import type { DatosRubroFintech } from '../tipos';
import { BANDAS_PUNTAJE, FONDEOS_CREDITO } from './financiera';

export const RUBRO_PAGOS: DatosRubroFintech = {
  id: 'pagos',
  familia: 'fintech',
  tipo: 'pagos',
  nombre: 'Empresa de pagos',
  nicho: 'Cobros con tarjeta y QR para comercios, y billetera',
  descripcion:
    'Le das a cada comercio una forma de cobrar con tarjeta y QR. Te quedás con una comisión de cada venta, de la que casi todo se lo llevan las tarjetas. Ganás con muchísimos comercios, con la plata que pasa por tu caja y prestándoles.',
  modelos: [
    { id: 'cobros', nombre: 'Cobros para comercios', descripcion: 'Terminales, QR y botón de pago. Simple y enfocado.' },
    { id: 'billetera', nombre: 'Cobros y billetera', descripcion: 'Además, una billetera donde comercios y personas dejan plata. Más desarrollo y regulación; la plata quieta deja intereses.' },
  ],
  clientes: [
    { id: 'chicos', nombre: 'Comercios de barrio', descripcion: 'Kioscos, almacenes, peluquerías: muchos, chicos, se ganan en la calle con vendedores.' },
    { id: 'online', nombre: 'Tiendas online', descripcion: 'Un botón de pago para tiendas de internet: se ganan con integraciones y anuncios.' },
    { id: 'todos', nombre: 'Barrio y online', descripcion: 'Las dos cosas a la vez: más mercado, más frentes.' },
  ],
  elasticidad: { barato: -2.2, intermedio: -1.6, premium: -1.1 },
  pesoSegmento: { barato: 0.45, intermedio: 0.4, premium: 0.15 },
  sensibilidad: { economia: 0.35, tasas: 0.5, tipoDeCambio: 0.2, modas: 0.1 },
  canales: [
    { id: 'redes', nombre: 'Anuncios para comercios', descripcion: 'Redes y buscadores para dueños de negocios. Traen interesados que se dan de alta solos.', costoPorContactoUSD: 18, techo: 0.08, demora: 2, construyeMarca: 0.5, nivelPrecio: 'software' },
    { id: 'integraciones', nombre: 'Plataformas de tiendas online', descripcion: 'Aparecer como medio de pago en las plataformas donde se arman las tiendas. Lento, pero cada tienda nueva te puede elegir.', costoPorContactoUSD: 70, techo: 0.06, demora: 8, construyeMarca: 0.4, nivelPrecio: 'software' },
    { id: 'marca', nombre: 'Marca para el público', descripcion: 'Que la gente pida pagar con vos (y con tu billetera). Caro, pero hace que los comercios te busquen.', costoPorContactoUSD: 6, techo: 0.2, demora: 4, construyeMarca: 1.2, nivelPrecio: 'software' },
  ],
  cargos: [
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Arma y dirige la fuerza de venta y negocia con las cadenas.', efecto: 'Los vendedores cierran más comercios y podés ir por las cadenas grandes.' },
    { id: 'tecnologia', nombre: 'Director de tecnología (CTO)', puesto: 'cto', habilidad: 'tecnica', descripcion: 'La plataforma, las integraciones y que nunca se caiga.', efecto: 'El sistema aguanta más volumen sin caídas.' },
    { id: 'riesgo', nombre: 'Director de riesgo y fraude', puesto: 'directorRiesgo', habilidad: 'finanzas', descripcion: 'Prevención de fraude, antilavado y crédito a comercios.', efecto: 'Menos fraude y préstamos a comercios con menos mora.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Tesorería: dónde se invierte la plata en tránsito y cómo se fondea.', efecto: 'Más rendimiento de la plata en tránsito y fondeo más barato.' },
  ],
  areas: [
    { id: 'comerciales', nombre: 'Vendedores a comercios', puesto: 'vendedorEmpresas', descripcion: 'Recorren negocios, explican y dejan la terminal. Es la forma de ganar a los comercios de barrio.', rotacionAnual: 0.3, semanasContratar: 4, semanasAprendizaje: 8, productividadInicial: 0.55, escasez: 0.8 },
    { id: 'tecnologia', nombre: 'Tecnología', puesto: 'desarrollador', descripcion: 'Mantienen la plataforma y las integraciones. Con más volumen, hace falta más gente para que no se caiga.', rotacionAnual: 0.15, semanasContratar: 8, semanasAprendizaje: 12, productividadInicial: 0.5, escasez: 1.3 },
    { id: 'riesgo', nombre: 'Fraude y cumplimiento', puesto: 'analistaRiesgo', descripcion: 'Revisan comercios nuevos, operaciones raras y lo que pide la ley antilavado.', rotacionAnual: 0.15, semanasContratar: 6, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 1.1 },
    { id: 'atencion', nombre: 'Atención a comercios', puesto: 'soporte', descripcion: 'Contestan a los comercios: terminales que no andan, plata que no llegó, contracargos.', rotacionAnual: 0.25, semanasContratar: 3, semanasAprendizaje: 4, productividadInicial: 0.65, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo de los ingresos',
    descripcion: 'Entre 3 y 10 veces los ingresos netos de lo que se llevan las tarjetas, según cuánto crece el volumen y cuánto queda de margen.',
  },
  escala: [
    'Unos cientos de comercios del barrio',
    'Miles de comercios y tiendas online',
    'Billetera y préstamos a comercios',
    'Cadenas grandes y licencia propia',
    'Banco digital (más adelante)',
  ],
  nombresCompetidores: ['CobraYa', 'PagoSur', 'Terminal Uno', 'QRPago', 'NetCobro', 'Posnet Plus', 'BilleTera', 'Paga Fácil'],
  productos: [
    { id: 'adelantos', nombre: 'Préstamos a comercios', descripcion: 'Les prestás a los comercios que cobran con vos y te lo devuelven con una parte de cada venta: menos riesgo, porque la plata pasa por tus manos.', montoUSD: 8_000, plazos: [3, 6, 9], plazoInicial: 6, spreadMercado: { AR: 0.55, US: 0.22 }, riesgoRelativo: 0.45, cargoOtorgamiento: 0.02, solicitudesPorMil: 120, solicitudesAnalista: 60, paraComercios: true, inicial: false },
  ],
  bandas: BANDAS_PUNTAJE,
  fondeos: FONDEOS_CREDITO,
  licencias: [
    { id: 'socio', nombre: 'Con un procesador y un banco patrocinador', descripcion: 'Usás la licencia de otros: arrancás enseguida, pero cada venta les deja algo.', costoUSD: { AR: 10_000, US: 15_000 }, semanas: { AR: 0, US: 0 }, capitalMinimoUSD: 0, comisionSocio: 0.001, confianza: 0.7 },
    { id: 'propia', nombre: 'Licencia propia de pagos', descripcion: 'En EE. UU., licencias de transmisor de dinero en cada estado; en la Argentina, el registro de proveedor de servicios de pago. Caro y lento, pero dejás de pagarle a otro y las cadenas te toman en serio.', costoUSD: { AR: 80_000, US: 600_000 }, semanas: { AR: 16, US: 60 }, capitalMinimoUSD: 500_000, comisionSocio: 0, confianza: 1 },
  ],
  licenciaInicial: { AR: 'socio', US: 'socio' },
  riesgoPais: { AR: 1.5, US: 1 },
  comercios: [
    { id: 'chicos', nombre: 'Comercios de barrio', descripcion: 'Kioscos, almacenes, peluquerías. Cobran poco cada uno, son muchos y quieren la plata rápido.', tpvMesUSD: 6_000, porMil: 25, elasticidad: -2, sensibilidadPlazo: 1.5, canal: 'calle', bajaMensual: 0.02 },
    { id: 'online', nombre: 'Tiendas online', descripcion: 'Venden por internet. Comparan comisiones y miran que el pago no falle.', tpvMesUSD: 15_000, porMil: 3, elasticidad: -1.6, sensibilidadPlazo: 0.8, canal: 'online', bajaMensual: 0.015 },
    { id: 'grandes', nombre: 'Cadenas grandes', descripcion: 'Supermercados y cadenas: enormes, regatean cada décima y solo trabajan con licencia propia.', tpvMesUSD: 1_500_000, porMil: 0.01, elasticidad: -3, sensibilidadPlazo: 0.3, canal: 'grandes', bajaMensual: 0.008 },
  ],
  costoRed: { AR: 0.013, US: 0.015 },
  comisionMercado: { AR: 0.032, US: 0.029 },
  plazoMercado: { AR: 2, US: 0.3 },
  semanasRed: { AR: 2, US: 0 },
  procesadorPorTransaccion: 0.0015,
  ticketUSD: 30,
  terminalUSD: 60,
  alquilerTerminalUSD: 0,
  fraudeBase: 0.0008,
  saldoBilletera: { AR: 0.25, US: 0.03 },
  remuneracionBilletera: { AR: 0.6, US: 0 },
  capitalExigido: { AR: 0, US: 0 },
  plataformaMesUSD: 800,
  plataformaPorClienteUSD: 1,
  consultaBuroUSD: 4,
  clientesPorAtencion: 500,
  cuentasPorGestor: 150,
  volumenPorDesarrollador: 8_000_000,
  clientesPorDesarrollador: 20_000,
  clientesPorCumplimiento: 1_500,
  inversionInicialUSD: 20_000,
  puntajeInicial: 600,
  mercadoUSD: 100_000_000_000,
  calidadCompetidores: [50, 85],
};
