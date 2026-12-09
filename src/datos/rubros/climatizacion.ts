// Rubro H1 — Climatización: instalación y service de aires acondicionados residenciales.
// Valores de referencia: EE. UU., 2026, en dólares. El motor los adapta al país
// (la mano de obra sigue los precios locales; el equipo importado, el dólar).

import type { DatosRubroHogar } from '../tipos';

export const RUBRO_CLIMATIZACION: DatosRubroHogar = {
  id: 'climatizacion',
  familia: 'hogar',
  nombre: 'Climatización',
  nicho: 'Instalación y service de aires acondicionados residenciales',
  descripcion:
    'Crecés de a un técnico por vez: la agenda es el negocio. Hay temporada alta (olas de calor) y baja (invierno), y todo se juega en las reseñas del barrio.',
  modelos: [
    { id: 'venta', nombre: 'Venta e instalación', descripcion: 'Cobrás cada trabajo: equipo, mano de obra y materiales.' },
    { id: 'contratos', nombre: 'Venta + contratos de mantenimiento', descripcion: 'Sumás abonos anuales: ingresos estables y una empresa que vale más.' },
  ],
  clientes: [
    { id: 'hogares', nombre: 'Hogares', descripcion: 'Pagan al contado, compran por urgencia o antes del verano.' },
    { id: 'comercios', nombre: 'Hogares y comercios', descripcion: 'Los comercios llaman más por urgencias y aceptan contratos.' },
  ],
  // La gente pide dos o tres presupuestos de un trabajo casi igual: un presupuesto 25% más caro que
  // los otros pierde casi siempre (con −5,2, la demanda cae a menos de un tercio). Con esto, cobrar el
  // precio de mercado queda cerca de lo que más gana, y apartarse mucho para arriba o para abajo no rinde.
  elasticidad: { barato: -6.5, intermedio: -5.2, premium: -3.4 },
  pesoSegmento: { barato: 0.45, intermedio: 0.4, premium: 0.15 },
  sensibilidad: { economia: 0.6, tasas: 0.2, tipoDeCambio: 0.9, modas: 0 },
  canales: [
    {
      id: 'mapas',
      nombre: 'Mapas y buscadores',
      descripcion: 'Aparecés cuando alguien busca "instalación de aire" en tu zona. Rinde en el momento y se corta cuando dejás de pagar.',
      costoPorContactoUSD: 22,
      techo: 0.45,
      demora: 1,
      construyeMarca: 0.15,
      nivelPrecio: 'servicios',
    },
    {
      id: 'volantes',
      nombre: 'Volantes y camionetas ploteadas',
      descripcion: 'Barato y lento: el barrio te va conociendo.',
      costoPorContactoUSD: 0.12,
      techo: 0.5,
      demora: 6,
      construyeMarca: 1,
      nivelPrecio: 'servicios',
    },
    {
      id: 'redes',
      nombre: 'Redes sociales del barrio',
      descripcion: 'Grupos de vecinos y anuncios locales.',
      costoPorContactoUSD: 0.06,
      techo: 0.4,
      demora: 3,
      construyeMarca: 0.8,
      nivelPrecio: 'servicios',
    },
    {
      id: 'inmobiliarias',
      nombre: 'Inmobiliarias y administradores',
      descripcion: 'Te recomiendan a inquilinos y consorcios. Lento de armar, clientes fieles.',
      costoPorContactoUSD: 55,
      techo: 0.12,
      demora: 10,
      construyeMarca: 0.3,
      nivelPrecio: 'servicios',
    },
  ],
  cargos: [
    { id: 'jefeTecnico', nombre: 'Jefe técnico', puesto: 'jefeTecnico', habilidad: 'tecnica', descripcion: 'Organiza las cuadrillas y forma a los técnicos.', efecto: 'Los técnicos nuevos aprenden más rápido y hay menos reclamos de garantía.' },
    { id: 'comercial', nombre: 'Responsable comercial', puesto: 'gerenteOperaciones', habilidad: 'ventas', descripcion: 'Hace los presupuestos y el seguimiento.', efecto: 'Se aceptan más presupuestos.' },
    { id: 'marketing', nombre: 'Responsable de marketing', puesto: 'directorMarketing', habilidad: 'ventas', descripcion: 'Maneja los anuncios locales y las reseñas.', efecto: 'Cada peso de marketing rinde más.' },
    { id: 'finanzas', nombre: 'Administrador financiero', puesto: 'directorFinanzas', habilidad: 'finanzas', descripcion: 'Compras de stock, cobranzas y bancos.', efecto: 'Mejor tasa en préstamos y mejores precios de los equipos.' },
  ],
  areas: [
    { id: 'tecnicos', nombre: 'Técnicos', puesto: 'tecnicoClima', descripcion: 'El verdadero cuello de botella: instalan, reparan y mantienen.', rotacionAnual: 0.25, semanasContratar: 5, semanasAprendizaje: 30, productividadInicial: 0.4, escasez: 1.2 },
    { id: 'atencion', nombre: 'Atención y agenda', puesto: 'telefonista', descripcion: 'Atienden llamados y arman la agenda. Sin ellos, el dueño contesta el teléfono.', rotacionAnual: 0.3, semanasContratar: 2, semanasAprendizaje: 4, productividadInicial: 0.6, escasez: 0.5 },
    { id: 'administracion', nombre: 'Administración', puesto: 'administrativo', descripcion: 'Facturación, cobranzas, compras.', rotacionAnual: 0.15, semanasContratar: 3, semanasAprendizaje: 6, productividadInicial: 0.6, escasez: 0.5 },
  ],
  valuacion: {
    metodo: 'Múltiplo de EBITDA',
    descripcion: 'Se paga de 4 a 7 veces la ganancia operativa anual (EBITDA). Si buena parte del ingreso viene de contratos de mantenimiento, el múltiplo sube hasta 10.',
  },
  escala: [
    'Más técnicos en tu ciudad',
    'Sucursales en otras ciudades',
    'Franquicias (Fase 3)',
    'Comprar competidores chicos y juntarlos (Fase 6)',
    'Importar o fabricar tus propios equipos (otro rubro)',
  ],
  nombresCompetidores: ['Frío Total', 'ClimaYa', 'Aire Sur', 'Polar Service', 'TermoHogar', 'Brisa Técnica', 'Climatec', 'Frigo Express', 'Iglú Instalaciones', 'Cero Grado'],
  costoEquipoUSD: 650,
  costoMaterialesUSD: 120,
  manoDeObra: { barato: 380, intermedio: 560, premium: 850 },
  margenEquipo: { barato: 0.15, intermedio: 0.25, premium: 0.35 },
  visitaUSD: 90,
  serviceUSD: 230,
  abonoAnualUSD: 190,
  garantiaUSD: 140,
  dias: { instalacion: 1.0, service: 0.35, urgencia: 0.45, mantenimiento: 0.25, presupuesto: 0.12, calefaccion: 0.6 },
  reemplazoAnual: 1 / 13,
  adopcionNuevos: 0.035,
  servicesPorHogarAnio: 0.12,
  urgenciaFraccion: 0.3,
  calefaccionPorHogarAnio: 0.03,
  aceptacionContrato: 0.18,
  bajaContratosAnual: 0.16,
  costoCamionetaUSD: 32_000,
  alquilerCamionetaUSD: 850,
  viaticoCamionetaTecnicoUSD: 450,
  alquilerTallerUSD: 2_200,
  semanasHabilitacion: 4,
  semanasPedidoEquipos: 3,
  capacitacionCalefaccionUSD: 4_000,
  calidadCompetidores: [40, 70],
};
