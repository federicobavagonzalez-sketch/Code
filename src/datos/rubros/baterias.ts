// Rubro N3 — Baterías conectadas a la red. Nicho: contenedores de baterías que cargan cuando la energía sobra (al
// mediodía, con el sol) y descargan cuando falta (a la noche).
// Valores de referencia: 2026, en dólares. Lo propio: se gana con la diferencia de precio entre horas (que se achica a
// medida que se instalan más baterías) y con lo que paga la red por tenerlas disponibles; cada ciclo las gasta un poco.
// En la Argentina casi todo pasa por contratos de capacidad licitados; en EE. UU., buena parte es mercado.

import type { DatosRubroEnergia } from '../tipos';

export const RUBRO_BATERIAS: DatosRubroEnergia = {
  id: 'baterias',
  familia: 'energia',
  tipo: 'baterias',
  nombre: 'Baterías',
  nicho: 'Baterías conectadas a la red eléctrica',
  descripcion:
    'Desarrollás y construís parques de baterías que compran energía barata (al mediodía) y la venden cara (a la noche), y cobran por estar disponibles cuando la red las necesita. Cada ciclo las desgasta un poco. Es un negocio nuevo: los precios se mueven mucho y la diferencia entre horas se achica a medida que se instalan más.',
  modelos: [
    { id: 'desarrollar', nombre: 'Desarrollar y vender', descripcion: 'Armás los proyectos y los vendés listos para construir: plata antes, sin deuda.' },
    { id: 'operar', nombre: 'Construir y operar', descripcion: 'Construís con deuda del proyecto y los operás vos: más premio, más riesgo.' },
  ],
  clientes: [
    { id: 'red', nombre: 'Contrato de capacidad', descripcion: 'El operador de la red o una distribuidora te paga un monto fijo por MW por mes por tenerlas disponibles: renta segura.' },
    { id: 'mercado', nombre: 'Mercado', descripcion: 'Comprás barato y vendés caro todos los días, y cobrás por servicios a la red: más plata si sabés operar, y precios que se mueven mucho.' },
  ],
  elasticidad: { barato: -1, intermedio: -1, premium: -1 },
  pesoSegmento: { barato: 0.35, intermedio: 0.45, premium: 0.2 },
  sensibilidad: { economia: 0.2, tasas: 1, tipoDeCambio: 0.6, modas: 0.5 },
  canales: [
    { id: 'industria', nombre: 'Relaciones con la industria', descripcion: 'Ferias, cámaras y reuniones con la red, distribuidoras y fondos: más ofertas de contrato y por tus proyectos.', costoPorContactoUSD: 4, techo: 0.05, demora: 8, construyeMarca: 1, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'desarrollo', nombre: 'Director de desarrollo', puesto: 'directorDesarrolloEnergia', habilidad: 'gestion', descripcion: 'Lleva los terrenos, los permisos y los pedidos de conexión.', efecto: 'Proyectos que avanzan más rápido y más chances de que la red los apruebe.' },
    { id: 'trading', nombre: 'Jefe de trading', puesto: 'jefeTrading', habilidad: 'finanzas', descripcion: 'Decide cuándo cargar y cuándo descargar, hora por hora.', efecto: 'Se aprovecha más la diferencia de precios del día.' },
    { id: 'finanzas', nombre: 'Director financiero', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Arma la deuda de cada proyecto y negocia los contratos.', efecto: 'Deuda más barata y mejores precios cuando vendés.' },
  ],
  areas: [
    { id: 'desarrollo', nombre: 'Desarrollo de proyectos', puesto: 'desarrolladorEnergia', descripcion: 'Consiguen los terrenos junto a las subestaciones y tramitan los permisos y la conexión.', rotacionAnual: 0.15, semanasContratar: 6, semanasAprendizaje: 16, productividadInicial: 0.5, escasez: 0.4 },
    { id: 'operacion', nombre: 'Técnicos', puesto: 'tecnicoRenovables', descripcion: 'Mantienen los contenedores, la refrigeración y los inversores: uno cada 50 MW.', rotacionAnual: 0.18, semanasContratar: 4, semanasAprendizaje: 8, productividadInicial: 0.6, escasez: 0.25 },
    { id: 'mercado', nombre: 'Operadores de mercado', puesto: 'operadorMercadoElectrico', descripcion: 'Siguen los precios hora por hora y deciden cuándo cargar y descargar. Sin ellos, las baterías siguen un horario fijo y aprovechan poco.', rotacionAnual: 0.2, semanasContratar: 8, semanasAprendizaje: 20, productividadInicial: 0.4, escasez: 0.6 },
  ],
  valuacion: {
    metodo: 'Valor presente de cada parque de baterías',
    descripcion: 'Lo que van a dejar en su vida útil (unos 15 años), descontado, menos la deuda. Con contrato, entre 8 y 12 veces lo que ganan por año.',
  },
  escala: ['Un proyecto en papeles', 'Desarrolladora de baterías', 'Primer parque de baterías', 'Cartera de baterías', 'Operadora de almacenamiento'],
  nombresCompetidores: ['Acumula Energía', 'Volt Reserva', 'GridBank Storage', 'Pila Grande', 'Nodo Sur Almacenamiento', 'Peak Shift Power', 'Litio Red', 'Reserva Andina'],
  ajusteSegmento: {
    barato: { precio: 1, costo: 0.9, fallas: 1.5 },
    intermedio: { precio: 1, costo: 1, fallas: 1 },
    premium: { precio: 1, costo: 1.1, fallas: 0.6 },
  },
  regalias: { AR: 0.02, US: 0 },
  plazoCobro: { AR: 8, US: 4 },
  deuda: { conContrato: 0.65, sinContrato: { AR: 0, US: 0.35 }, anios: 12, tasaUSD: { AR: 0.1, US: 0.07 }, cobertura: 1.35 },
  renovable: {
    factorCapacidad: { AR: 0, US: 0 },
    estacionalidad: 0.2,
    seguimiento: { capex: 1, produccion: 1 },
    capexUSD: { AR: 270_000, US: 230_000 },
    capexPotenciaUSD: { AR: 140_000, US: 120_000 },
    desarrolloUSD: { AR: 12_000, US: 20_000 },
    trabajo: { base: 12, porRaizMW: 6 },
    conexionSemanas: { AR: [10, 30], US: [16, 52] },
    probConexion: { AR: 0.85, US: 0.8 },
    probAmbiental: 0.95,
    obraSemanas: { base: 12, porMW: 0.3, maximo: 45 },
    omUSD: { AR: 9_000, US: 10_000 },
    degradacion: 0.025,
    // Contrato de capacidad por MW por mes (para 4 horas): en la Argentina, licitaciones a 15 años; en EE. UU., acuerdos de 5 a 10.
    contratoUSD: { AR: 11_500, US: 9_000 },
    aniosContrato: { AR: [15, 15], US: [5, 10] },
    mercadoUSD: { AR: 15, US: 55 },
    disponibilidadUSD: { AR: 0, US: 2_000 },
    ventaProyectoUSD: { AR: 60_000, US: 80_000 },
    subsidio: { AR: 0, US: 0.3 },
    tamanos: [2, 5, 10, 20, 50, 100, 200],
    vidaAnios: 15,
    eficiencia: 0.87,
    mwPorTecnico: 50,
  },
  mercadoUSD: 15_000_000_000,
  calidadCompetidores: [45, 80],
};
