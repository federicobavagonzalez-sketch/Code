// Rubro R2 — Constructora. Nicho: obras privadas y públicas por contrato.
// Valores de referencia: 2026, en dólares, por país. Lo propio: las licitaciones (gana el precio más bajo; si
// ofertás muy barato, perdés plata en la obra), los certificados de avance que se cobran a semanas (el Estado,
// a meses) con una parte retenida hasta el final, la caución que limita cuánto podés tener contratado y los
// contratos a precio fijo que la inflación se come.

import type { DatosRubroInmobiliaria } from '../tipos';

export const RUBRO_CONSTRUCTORA: DatosRubroInmobiliaria = {
  id: 'constructora',
  familia: 'inmobiliaria',
  tipo: 'constructora',
  nombre: 'Constructora',
  nicho: 'Obras privadas y públicas por contrato',
  descripcion:
    'Te presentás a licitaciones: gana el precio más bajo, pero si ofertás de menos perdés plata en la obra. Cobrás por avance con certificados (el Estado, con meses de atraso) y te retienen una parte hasta terminar. Para obras grandes hay que tener antecedentes y caución.',
  modelos: [
    { id: 'privada', nombre: 'Obra privada', descripcion: 'Refacciones, casas, edificios para desarrolladoras y naves para empresas: cobran rápido, pero discuten cada adicional.' },
    { id: 'publica', nombre: 'También obra pública', descripcion: 'Escuelas, hospitales y edificios del Estado: contratos grandes con ajuste por inflación, pero pagan con meses de atraso.' },
  ],
  clientes: [
    { id: 'particulares', nombre: 'Particulares y desarrolladoras', descripcion: 'Obras chicas y medianas.' },
    { id: 'empresas', nombre: 'Empresas', descripcion: 'Naves, locales y oficinas.' },
  ],
  elasticidad: { barato: -3, intermedio: -2.5, premium: -1.8 },
  pesoSegmento: { barato: 0.45, intermedio: 0.4, premium: 0.15 },
  sensibilidad: { economia: 1, tasas: 0.6, tipoDeCambio: 0.5, modas: 0 },
  canales: [
    { id: 'contactos', nombre: 'Relaciones con desarrolladoras y empresas', descripcion: 'Almuerzos, visitas y presupuestos sin cargo: te invitan a más obras privadas.', costoPorContactoUSD: 60, techo: 0.03, demora: 6, construyeMarca: 1, nivelPrecio: 'servicios' },
    { id: 'web', nombre: 'Web y avisos para refacciones', descripcion: 'Para que te encuentren los que quieren refaccionar o construir su casa.', costoPorContactoUSD: 8, techo: 0.06, demora: 2, construyeMarca: 0.4, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'operaciones', nombre: 'Director técnico', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'Las obras, los capataces y los proveedores.', efecto: 'Las obras rinden más y cuestan menos de lo presupuestado.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Licitaciones y relaciones con clientes.', efecto: 'Te invitan a más obras y cobrás mejor los adicionales.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Certificados, caución y bancos.', efecto: 'Más caución disponible y préstamos más baratos.' },
  ],
  areas: [
    { id: 'presupuestos', nombre: 'Presupuestos y licitaciones', puesto: 'presupuestista', descripcion: 'Calculan cuánto va a costar cada obra y arman las ofertas. Sin ellos te equivocás más en el costo y te presentás a menos.', rotacionAnual: 0.12, semanasContratar: 5, semanasAprendizaje: 12, productividadInicial: 0.6, escasez: 0.7 },
    { id: 'ingenieros', nombre: 'Jefes de obra', puesto: 'jefeObra', descripcion: 'Dirigen las obras. Si no alcanzan, las obras se atrasan y cuestan más.', rotacionAnual: 0.15, semanasContratar: 6, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 0.9 },
    { id: 'capataces', nombre: 'Capataces y cuadrillas', puesto: 'capataz', descripcion: 'Cada capataz lleva una cuadrilla (los obreros se pagan por jornal con cada obra). Son el ritmo de la obra.', rotacionAnual: 0.25, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.65, escasez: 0.6 },
  ],
  valuacion: {
    metodo: 'Múltiplo del EBITDA y cartera',
    descripcion: 'Entre 4 y 6 veces lo que gana por año, o según el margen de las obras que ya tiene contratadas.',
  },
  escala: ['Refacciones y casas', 'Obras medianas privadas', 'Edificios para desarrolladoras', 'Obra pública', 'Grandes obras y varias ciudades'],
  nombresCompetidores: ['Constructora del Plata', 'Hormigón SA', 'Obras Patagonia', 'Cimientos', 'Ladrillo Fino', 'Estructuras Norte', 'Viga Maestra', 'Grupo Andamio'],
  tiposObra: [
    { id: 'refaccion', nombre: 'Refacción', descripcion: 'Departamentos, locales y casas: chicas, rápidas y sin antecedentes.', cliente: 'privado', m2: [60, 350], costoM2USD: { AR: 420, US: 1_100 }, m2PorCuadrilla: 24, semanasBase: 6, m2PorSemanaPlazo: 30, antecedentesM2: 0, margenRivales: 0.34, rivales: [2, 6], porMes: 3, ajuste: 'fijo' },
    { id: 'vivienda', nombre: 'Casa', descripcion: 'Una casa de un particular, llave en mano.', cliente: 'privado', m2: [120, 500], costoM2USD: { AR: 850, US: 2_100 }, m2PorCuadrilla: 27, semanasBase: 14, m2PorSemanaPlazo: 25, antecedentesM2: 0, margenRivales: 0.28, rivales: [3, 7], porMes: 1.5, ajuste: 'fijo' },
    { id: 'industrial', nombre: 'Nave o local comercial', descripcion: 'Para una empresa: estructura metálica, mucho m² y pocas terminaciones.', cliente: 'empresa', m2: [600, 5_000], costoM2USD: { AR: 650, US: 1_400 }, m2PorCuadrilla: 81, semanasBase: 16, m2PorSemanaPlazo: 120, antecedentesM2: 400, margenRivales: 0.13, rivales: [3, 8], porMes: 0.8, ajuste: 'fijo' },
    { id: 'edificio', nombre: 'Edificio para una desarrolladora', descripcion: 'Departamentos que vende otro: grande, largo y con penalidades si te atrasás.', cliente: 'privado', m2: [1_200, 8_000], costoM2USD: { AR: 1_000, US: 2_450 }, m2PorCuadrilla: 38, semanasBase: 30, m2PorSemanaPlazo: 90, antecedentesM2: 1_000, margenRivales: 0.11, rivales: [3, 7], porMes: 0.6, ajuste: 'indice' },
    { id: 'publica', nombre: 'Obra pública', descripcion: 'Escuelas, hospitales, edificios del Estado: con ajuste por inflación, pero pagan con atraso.', cliente: 'gobierno', m2: [800, 6_000], costoM2USD: { AR: 950, US: 2_600 }, m2PorCuadrilla: 34, semanasBase: 26, m2PorSemanaPlazo: 80, antecedentesM2: 1_500, margenRivales: 0.13, rivales: [4, 10], porMes: 0.7, ajuste: 'indice' },
  ],
  permisosSemanas: { AR: [0, 0], US: [0, 0] },
  obraSemanasBase: 0,
  obraM2PorSemana: 1,
  incidenciaTerreno: [0, 0],
  m2Terrenos: [0, 0],
  preventa: { anticipo: 0, cuotas: 0, descuentoPozo: 0 },
  inmobiliarias: { comision: 0, alcance: 0 },
  gastosCompraTerreno: 0,
  honorarios: 0,
  canje: 0,
  fideicomiso: { maximoPrimero: 0, maximo: 0, tasaReal: 0 },
  prestamoObra: { maximo: 0, antecedentes: 0 },
  alquiler: { rendimiento: { AR: 0, US: 0 }, gastos: 0 },
  constructora: {
    retencion: 0.05,
    anticipo: { privado: 0.3, empresa: 0.15, gobierno: 0.1 },
    plazoSemanas: { privado: { AR: 2, US: 3 }, empresa: { AR: 6, US: 6 }, gobierno: { AR: 17, US: 8 } },
    caucionAnual: 0.012,
    caucionVeces: 12,
    caucionMinimaUSD: 250_000,
    multaSemanal: 0.0008,
    m2PorJefe: 2_500,
    ofertasPorPresupuestista: 2,
    errorPresupuesto: 0.07,
  },
  fijoMesUSD: 1_500,
  inversionInicialUSD: 20_000,
  mercadoUSD: 2_000_000_000_000,
  calidadCompetidores: [45, 80],
};
