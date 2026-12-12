// Rubro F3 — Banco. Nicho: banco comercial, digital o con sucursales.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Lo propio: presta la plata de sus ahorristas. Gana la diferencia de tasas, pero el regulador exige capital
// y una parte de los depósitos quieta; si la gente desconfía y retira todo junto, no hay caja que alcance.

import type { DatosRubroFintech } from '../tipos';
import { BANDAS_PUNTAJE } from './financiera';

export const RUBRO_BANCO: DatosRubroFintech = {
  id: 'banco',
  familia: 'fintech',
  tipo: 'banco',
  nombre: 'Banco digital',
  nicho: 'Banco comercial, digital o con sucursales',
  descripcion:
    'Tomás depósitos y prestás esa plata a personas y empresas. Arrancás como banco digital con la licencia de un banco socio; la licencia propia exige mucho capital y años de trámite.',
  modelos: [
    { id: 'digital', nombre: 'Solo digital', descripcion: 'Todo desde la app: barato de mantener, pero cuesta que te confíen los ahorros.' },
    { id: 'sucursales', nombre: 'Con una sucursal', descripcion: 'Una sucursal de entrada: cara, pero trae clientes de la zona que confían en lo que ven.' },
  ],
  clientes: [
    { id: 'personas', nombre: 'Personas', descripcion: 'Cuentas, tarjeta de débito y préstamos personales.' },
    { id: 'todos', nombre: 'Personas y empresas', descripcion: 'También pymes: cuentas con más saldo y préstamos grandes, con oficiales que las visiten.' },
  ],
  elasticidad: { barato: -1.4, intermedio: -1.1, premium: -0.7 },
  pesoSegmento: { barato: 0.35, intermedio: 0.45, premium: 0.2 },
  sensibilidad: { economia: 0.5, tasas: 0.9, tipoDeCambio: 0.4, modas: 0 },
  canales: [
    { id: 'redes', nombre: 'Anuncios y redes', descripcion: 'Que te conozcan y bajen la app. Barato, pero los ahorros grandes no llegan por un anuncio.', costoPorContactoUSD: 10, techo: 0.15, demora: 2, construyeMarca: 0.7, nivelPrecio: 'software' },
    { id: 'beneficios', nombre: 'Beneficios y promociones', descripcion: 'Descuentos con tu tarjeta en comercios: atrae y retiene clientes que usan la cuenta todos los días.', costoPorContactoUSD: 25, techo: 0.1, demora: 4, construyeMarca: 0.9, nivelPrecio: 'servicios' },
    { id: 'empresas', nombre: 'Cuentas sueldo en empresas', descripcion: 'Convencés a empresas de pagar los sueldos con vos: traen a todos sus empleados de una.', costoPorContactoUSD: 60, techo: 0.05, demora: 10, construyeMarca: 0.6, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'riesgo', nombre: 'Director de riesgo', puesto: 'directorRiesgo', habilidad: 'finanzas', descripcion: 'Decide la política de crédito y vigila el capital y la liquidez.', efecto: 'Menos mora con la misma aprobación y el modelo propio avanza más rápido.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'La tesorería: liquidez, tasas y relación con el banco central.', efecto: 'Fondeo más barato y más rendimiento de la liquidez.' },
    { id: 'tecnologia', nombre: 'Director de tecnología (CTO)', puesto: 'cto', habilidad: 'tecnica', descripcion: 'La app, el sistema central y la seguridad.', efecto: 'Más clientes sin caídas y una app que la gente recomienda.' },
    { id: 'comercial', nombre: 'Director comercial', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Productos, empresas y sucursales.', efecto: 'Más clientes nuevos y empresas.' },
  ],
  areas: [
    { id: 'oficiales', nombre: 'Oficiales de cuentas', puesto: 'oficialCuentas', descripcion: 'Atienden a las empresas y a los clientes grandes: les abren cuentas y analizan sus préstamos.', rotacionAnual: 0.15, semanasContratar: 6, semanasAprendizaje: 12, productividadInicial: 0.55, escasez: 1.0 },
    { id: 'riesgo', nombre: 'Análisis de riesgo', puesto: 'analistaRiesgo', descripcion: 'Revisan las solicitudes de préstamo y mejoran el modelo.', rotacionAnual: 0.15, semanasContratar: 6, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 1.2 },
    { id: 'cobranzas', nombre: 'Cobranzas', puesto: 'gestorCobranzas', descripcion: 'Llaman y negocian con los que se atrasan.', rotacionAnual: 0.35, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.6 },
    { id: 'atencion', nombre: 'Atención y cajeros', puesto: 'soporte', descripcion: 'Atienden a los clientes en la app, por teléfono y en las sucursales.', rotacionAnual: 0.25, semanasContratar: 3, semanasAprendizaje: 4, productividadInicial: 0.65, escasez: 0.5 },
    { id: 'tecnologia', nombre: 'Tecnología', puesto: 'desarrollador', descripcion: 'La app y el sistema central. Con más clientes, más gente para que no se caiga.', rotacionAnual: 0.15, semanasContratar: 8, semanasAprendizaje: 12, productividadInicial: 0.5, escasez: 1.3 },
    { id: 'cumplimiento', nombre: 'Cumplimiento y antilavado', puesto: 'oficialCumplimiento', descripcion: 'Conocen a cada cliente, reportan operaciones sospechosas y contestan al regulador. Si faltan, llegan las multas.', rotacionAnual: 0.12, semanasContratar: 8, semanasAprendizaje: 12, productividadInicial: 0.6, escasez: 1.2 },
  ],
  valuacion: {
    metodo: 'Múltiplo del patrimonio',
    descripcion: 'Entre 0,8 y 2 veces el patrimonio, según cuánto gana sobre ese patrimonio, la mora y si la licencia es propia.',
  },
  escala: [
    'Banco digital con la licencia de un socio',
    'Préstamos a empresas',
    'Sucursales en las ciudades grandes',
    'Licencia bancaria propia',
    'Comprar bancos chicos (más adelante)',
  ],
  nombresCompetidores: ['Banco del Litoral', 'Nuevo Banco Federal', 'Banco Andino', 'Banco Ribera', 'Banca Austral', 'Banco Ciudadano', 'Banco Meridiano', 'Banco Pampa'],
  productos: [
    { id: 'personales', nombre: 'Préstamos personales', descripcion: 'Para tus clientes con cuenta: los conocés mejor que una financiera y pagan mejor.', montoUSD: 6_000, plazos: [12, 24, 36, 60], plazoInicial: 24, spreadMercado: { AR: 0.35, US: 0.1 }, riesgoRelativo: 0.8, cargoOtorgamiento: 0.01, solicitudesPorMil: 250, solicitudesAnalista: 120, inicial: true },
    { id: 'empresas', nombre: 'Préstamos a empresas', descripcion: 'Montos grandes a pymes con cuenta en el banco. Poca mora, pero cada uno pide un oficial que lo analice.', montoUSD: 150_000, plazos: [12, 24, 36], plazoInicial: 24, spreadMercado: { AR: 0.15, US: 0.035 }, riesgoRelativo: 0.35, cargoOtorgamiento: 0.01, solicitudesPorMil: 25, solicitudesAnalista: 15, paraEmpresas: true, inicial: false },
  ],
  bandas: BANDAS_PUNTAJE,
  fondeos: [
    {
      id: 'linea',
      nombre: 'Préstamos de otros bancos',
      descripcion: 'Plata prestada por otros bancos a corto plazo, para cubrir baches de liquidez. Cara si se usa mucho.',
      multiploPatrimonio: 1,
      spread: { AR: 0.04, US: 0.01 },
      carteraMinimaUSD: 500_000,
      mesesHistoria: 3,
      moraMaxima: 0.1,
      costoUSD: 10_000,
    },
  ],
  licencias: [
    { id: 'socio', nombre: 'Licencia de un banco socio', descripcion: 'Un banco chico pone la licencia y vos todo lo demás. Arrancás ya, pero se queda con una parte de los saldos cada año y los ahorristas confían menos.', costoUSD: { AR: 25_000, US: 25_000 }, semanas: { AR: 0, US: 0 }, capitalMinimoUSD: 0, comisionSocio: 0.01, confianza: 0.7 },
    { id: 'banco', nombre: 'Licencia bancaria propia', descripcion: 'Tu propio banco, con depósitos asegurados por el Estado. Años de trámite, abogados, auditorías y un capital mínimo enorme.', costoUSD: { AR: 600_000, US: 1_500_000 }, semanas: { AR: 70, US: 90 }, capitalMinimoUSD: 15_000_000, comisionSocio: 0, confianza: 1 },
  ],
  licenciaInicial: { AR: 'socio', US: 'socio' },
  riesgoPais: { AR: 1.5, US: 1 },
  saldoCuentaUSD: 3_500,
  encaje: { AR: 0.25, US: 0.03 },
  sucursal: { obraUSD: 450_000, alquilerMesUSD: 12_000, semanasObra: 20, clientesMes: 90 },
  capitalExigido: { AR: 0.115, US: 0.1 },
  plataformaMesUSD: 5_000,
  plataformaPorClienteUSD: 0.7,
  consultaBuroUSD: 2,
  clientesPorAtencion: 1_500,
  cuentasPorGestor: 220,
  volumenPorDesarrollador: 3_000_000,
  clientesPorDesarrollador: 25_000,
  clientesPorCumplimiento: 8_000,
  comisionesClienteMesUSD: 9,
  inversionInicialUSD: 60_000,
  puntajeInicial: 660,
  mercadoUSD: 24_000_000_000_000,
  calidadCompetidores: [50, 85],
};
