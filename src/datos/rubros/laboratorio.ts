// Rubro Q2 — Laboratorio de análisis clínicos. Nicho: análisis clínicos con puntos de extracción.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país.
// Lo propio: el costo por estudio cae con el volumen (los controles de los equipos se pagan igual),
// los equipos se pueden recibir prestados a cambio de comprar los reactivos, y se procesa todo en un lugar.

import type { DatosPagador, DatosRubroSalud } from '../tipos';
import { PAGADORES_SALUD } from './centro-medico';

export const RUBRO_LABORATORIO: DatosRubroSalud = {
  id: 'laboratorio',
  familia: 'salud',
  nombre: 'Laboratorio de análisis',
  nicho: 'Análisis clínicos con puntos de extracción',
  descripcion:
    'Sacás sangre en tus puntos de extracción, procesás todo en un laboratorio central y entregás resultados. Cuantos más estudios hacés, menos te cuesta cada uno: los controles y el service de los equipos se pagan igual.',
  modelos: [
    { id: 'pacientes', nombre: 'Pacientes', descripcion: 'Atendés a los pacientes que mandan los médicos, con su seguro o pagando.' },
    { id: 'convenios', nombre: 'Pacientes y otros laboratorios', descripcion: 'Además procesás muestras que te mandan clínicas y laboratorios chicos, a precio de volumen.' },
  ],
  clientes: [
    { id: 'particulares', nombre: 'Solo particulares', descripcion: 'Sin seguros: cobrás lo que pedís, pero vienen pocos.' },
    { id: 'seguros', nombre: 'Particulares y seguros', descripcion: 'Entrás en las cartillas de los seguros privados.' },
    { id: 'todos', nombre: 'Particulares, seguros y Estado', descripcion: 'También jubilados y programas públicos: más volumen, arancel más bajo.' },
  ],
  elasticidad: { barato: -1.8, intermedio: -1.5, premium: -1.0 },
  pesoSegmento: { barato: 0.4, intermedio: 0.45, premium: 0.15 },
  sensibilidad: { economia: 0.2, tasas: 0.2, tipoDeCambio: 0.45, modas: 0 },
  canales: [
    { id: 'medicos', nombre: 'Visitas a médicos', descripcion: 'Que los médicos de la zona les digan a sus pacientes que vayan a tu laboratorio. Es lo que más pesa.', costoPorContactoUSD: 180, techo: 0.12, demora: 8, construyeMarca: 1.2, nivelPrecio: 'servicios' },
    { id: 'buscadores', nombre: 'Buscadores y resultados online', descripcion: 'Aparecer en las búsquedas y entregar los resultados en el teléfono.', costoPorContactoUSD: 35, techo: 0.15, demora: 2, construyeMarca: 0.5, nivelPrecio: 'software' },
    { id: 'barrio', nombre: 'Carteles y redes del barrio', descripcion: 'Que los vecinos sepan dónde queda el punto de extracción más cercano.', costoPorContactoUSD: 10, techo: 0.2, demora: 3, construyeMarca: 0.8, nivelPrecio: 'servicios' },
  ],
  cargos: [
    { id: 'directorMedico', nombre: 'Director técnico', puesto: 'directorMedico', habilidad: 'tecnica', descripcion: 'Un bioquímico con prestigio que firma, controla la calidad y conoce a los médicos.', efecto: 'Menos errores, resultados más confiables y bioquímicos que rinden más.' },
    { id: 'operaciones', nombre: 'Gerente de operaciones', puesto: 'gerenteOperaciones', habilidad: 'gestion', descripcion: 'La logística de las muestras, los turnos y las compras de reactivos.', efecto: 'Resultados más rápidos y extracciones que rinden más.' },
    { id: 'comercial', nombre: 'Gerente de convenios', puesto: 'directorComercial', habilidad: 'ventas', descripcion: 'Negocia con los seguros, el Estado y las clínicas.', efecto: 'Entrás antes en las cartillas, mejores aranceles y más muestras de otros laboratorios.' },
    { id: 'finanzas', nombre: 'Director de finanzas (CFO)', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Facturación a los seguros, cobranzas y bancos.', efecto: 'Menos facturación rechazada y mejor tasa en los préstamos.' },
  ],
  areas: [
    { id: 'bioquimicos', nombre: 'Bioquímicos', puesto: 'bioquimico', descripcion: 'Controlan los equipos y validan cada resultado antes de entregarlo. Sin al menos uno, el laboratorio no puede firmar nada.', rotacionAnual: 0.1, semanasContratar: 8, semanasAprendizaje: 10, productividadInicial: 0.7, escasez: 1.2 },
    { id: 'tecnicos', nombre: 'Técnicos de laboratorio', puesto: 'tecnicoLaboratorio', descripcion: 'Reciben las muestras, las centrifugan, cargan los equipos y hacen los cultivos.', rotacionAnual: 0.15, semanasContratar: 4, semanasAprendizaje: 10, productividadInicial: 0.6, escasez: 0.8 },
    { id: 'extraccionistas', nombre: 'Extraccionistas y recepción', puesto: 'extraccionista', descripcion: 'Atienden a los pacientes y les sacan sangre. Si faltan, las colas espantan a la gente.', rotacionAnual: 0.2, semanasContratar: 3, semanasAprendizaje: 4, productividadInicial: 0.7, escasez: 0.7 },
    { id: 'administracion', nombre: 'Facturación y administración', puesto: 'administrativo', descripcion: 'Arman lo que se le factura a cada seguro. Si no dan abasto, te rechazan más.', rotacionAnual: 0.15, semanasContratar: 3, semanasAprendizaje: 8, productividadInicial: 0.6, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo de EBITDA',
    descripcion: 'Entre 8 y 12 veces la ganancia operativa (EBITDA). Vale más con escala, acreditación y convenios firmados.',
  },
  escala: [
    'Un laboratorio con su sala de extracción',
    'Puntos de extracción en el barrio',
    'Equipos propios y biología molecular',
    'Procesar para otros laboratorios y clínicas',
    'Red de puntos en varias ciudades',
    'Comprar laboratorios chicos (más adelante)',
  ],
  nombresCompetidores: ['Laboratorio Central', 'Análisis Rivadavia', 'Bioquímica del Oeste', 'Diagnos', 'Laboratorio Pasteur Sur', 'Hemolab', 'Laboratorio Andes', 'Bioanálisis Norte'],
  prestaciones: [
    { id: 'rutina', nombre: 'Análisis de rutina', descripcion: 'Hemograma, glucemia, colesterol, orina: lo que se pide en todo control.', tipo: 'estudio', equipo: 'autoanalizador', minutos: 0.25, arancelUSD: 25, costoUSD: 0.9, demanda: 900, invierno: 0.05, epidemia: 1.2 },
    { id: 'hormonas', nombre: 'Hormonas y marcadores', descripcion: 'Tiroides, vitamina D, PSA, embarazo.', tipo: 'estudio', equipo: 'inmunoensayo', minutos: 0.5, arancelUSD: 45, costoUSD: 2.5, demanda: 450, invierno: 0 },
    { id: 'cultivos', nombre: 'Cultivos', descripcion: 'Infecciones y qué antibiótico sirve. Trabajo manual de los técnicos.', tipo: 'estudio', equipo: 'microbiologia', minutos: 4, arancelUSD: 40, costoUSD: 3, demanda: 140, invierno: 0.3, epidemia: 1.3 },
    { id: 'molecular', nombre: 'Biología molecular', descripcion: 'PCR de virus y genética básica. En una epidemia se multiplica.', tipo: 'estudio', equipo: 'molecular', minutos: 3, arancelUSD: 90, costoUSD: 12, demanda: 80, invierno: 0.5, epidemia: 6 },
    { id: 'especiales', nombre: 'Estudios especiales', descripcion: 'Genética completa, alergias, toxicología. Pocos y caros.', tipo: 'estudio', equipo: 'secuenciador', minutos: 4, arancelUSD: 250, costoUSD: 30, demanda: 40, invierno: 0 },
  ],
  especialidades: [],
  equipos: [
    { id: 'autoanalizador', nombre: 'Autoanalizador de química y hematología', descripcion: 'Hace cientos de análisis por hora. Lo podés recibir prestado si le comprás los reactivos al proveedor.', costoUSD: 120_000, obraUSD: 0, semanasInstalar: 3, mantenimientoMesUSD: 2_500, vidaMeses: 84, horasMax: 120, comodato: 0.35 },
    { id: 'inmunoensayo', nombre: 'Equipo de inmunoensayo', descripcion: 'Hormonas y marcadores. También en comodato.', costoUSD: 160_000, obraUSD: 0, semanasInstalar: 3, mantenimientoMesUSD: 3_000, vidaMeses: 84, horasMax: 120, comodato: 0.35 },
    { id: 'microbiologia', nombre: 'Sector de microbiología', descripcion: 'Estufas, cabina de seguridad y un identificador de bacterias.', costoUSD: 70_000, obraUSD: 15_000, semanasInstalar: 4, mantenimientoMesUSD: 1_200, vidaMeses: 96, horasMax: 60 },
    { id: 'molecular', nombre: 'Biología molecular (PCR)', descripcion: 'Necesita una sala limpia aparte. En comodato el kit sale mucho más caro.', costoUSD: 110_000, obraUSD: 25_000, semanasInstalar: 6, mantenimientoMesUSD: 2_000, vidaMeses: 84, horasMax: 80, comodato: 0.45 },
    { id: 'secuenciador', nombre: 'Secuenciador genético', descripcion: 'Para los estudios especiales que hoy mandás a otro laboratorio.', costoUSD: 380_000, obraUSD: 40_000, semanasInstalar: 10, mantenimientoMesUSD: 6_000, vidaMeses: 72, horasMax: 80 },
  ],
  pagadores: [
    // Los seguros y el Estado pagan un análisis mucho peor que una consulta: en EE. UU., una fracción del precio de lista.
    ...PAGADORES_SALUD.map((g): DatosPagador => (g.id === 'seguros' ? { ...g, arancel: { AR: 0.65, US: 0.8 } } : g.id === 'estado' ? { ...g, arancel: { AR: 0.4, US: 0.45 } } : g)),
    {
      id: 'terceros',
      nombre: { AR: 'Otros laboratorios y clínicas', US: 'Otros laboratorios y clínicas' },
      descripcion: {
        AR: 'Te mandan las muestras que no pueden procesar. No hace falta extraer: llegan en una heladerita. Pagan poco por estudio, pero es mucho volumen.',
        US: 'Clínicas y laboratorios chicos que te mandan sus muestras. Mucho volumen a precio bajo, sin extraer.',
      },
      cobertura: { AR: 0.3, US: 0.3 },
      arancel: { AR: 0.4, US: 0.4 },
      semanasCobro: { AR: 6, US: 6 },
      rechazo: 0.01,
      semanasAlta: { AR: 4, US: 4 },
      actualizacion: { AR: 0.9, US: 1 },
    },
  ],
  equiposIniciales: ['autoanalizador'],
  medicosIniciales: {},
  sede: { nombre: 'Laboratorio central', consultorios: 2, obraUSD: 10_000, obraPorConsultorioUSD: 5_000, alquilerMesUSD: 2_000, alquilerPorConsultorioUSD: 500, poblacion: 100_000, semanasObra: 6 },
  punto: { nombre: 'Punto de extracción', consultorios: 2, obraUSD: 35_000, alquilerMesUSD: 1_800, poblacion: 55_000, semanasObra: 6 },
  habilitacionSemanas: { AR: 4, US: 3 },
  competidoresZona: 3,
  calidadCompetidores: [45, 80],
  acreditacion: { costoUSD: 30_000, semanas: 26, mantenimientoMesUSD: 1_500 },
  pacientesHoraEnfermeria: 6,
  validacionesBioquimico: 1_500,
  estudiosPorPaciente: 3,
  facturasAdministrativo: 1_200,
  malaPraxisMesUSD: 300,
  gastosConsultorioMesUSD: 900,
  derivarTerceros: 0.3,
  mercadoUSD: 100_000_000_000,
};
