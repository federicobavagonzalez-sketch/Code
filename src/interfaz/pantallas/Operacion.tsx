// La pantalla de operación es distinta en cada rubro.

import type { Empresa } from '../../motor/tipos';
import { OperacionAlarmas } from '../familias/OperacionAlarmas';
import { OperacionApp } from '../familias/OperacionApp';
import { OperacionGastronomia } from '../familias/OperacionGastronomia';
import { OperacionIndustria } from '../familias/OperacionIndustria';
import { OperacionBiotec } from '../familias/OperacionBiotec';
import { OperacionHogar } from '../familias/OperacionHogar';
import { OperacionLicencias } from '../familias/OperacionLicencias';
import { OperacionOnline } from '../familias/OperacionOnline';
import { OperacionRapida } from '../familias/OperacionRapida';
import { OperacionRopa } from '../familias/OperacionRopa';
import { OperacionServicios } from '../familias/OperacionServicios';
import { OperacionSalud } from '../familias/OperacionSalud';
import { OperacionFintech } from '../familias/OperacionFintech';
import { OperacionHardware } from '../familias/OperacionHardware';
import { OperacionInmobiliaria } from '../familias/OperacionInmobiliaria';
import { OperacionPlataformas } from '../familias/OperacionPlataformas';
import { OperacionSoftware } from '../familias/OperacionSoftware';
import { OperacionSuper } from '../familias/OperacionSuper';
import { OperacionTurismo } from '../familias/OperacionTurismo';
import { OperacionEducacion } from '../familias/OperacionEducacion';
import { OperacionLogistica } from '../familias/OperacionLogistica';
import { OperacionMedios } from '../familias/OperacionMedios';
import { OperacionEnergia } from '../familias/OperacionEnergia';
import { useJuego } from '../juego';

export function nombreOperacion(e: Empresa): string {
  if (e.rubro === 'licencias') return 'Sistema y ventas';
  if (e.rubro === 'app') return 'App y tienda';
  if (e.rubro === 'alarmas') return 'Abonados y central';
  if (e.rubro === 'comidaRapida') return 'Locales y franquicias';
  if (e.rubro === 'ropa') return 'Locales y colección';
  if (e.rubro === 'marcaOnline') return 'Tienda y embudo';
  switch (e.familia) {
    case 'software':
      return 'Producto y crecimiento';
    case 'hogar':
      return 'Agenda y cuadrillas';
    case 'gastronomia':
      return 'Salón y cocina';
    case 'comercio':
      return 'Sucursales y góndola';
    case 'online':
      return 'Tienda y embudo';
    case 'industria':
      return 'Planta';
    case 'biotec':
      return 'Pipeline';
    case 'servicios':
      return 'Proyectos';
    case 'salud':
      return e.rubro === 'laboratorio' ? 'Laboratorio' : 'Centro de salud';
    case 'fintech':
      return e.rubro === 'pagos' ? 'Cobros' : e.rubro === 'banco' ? 'Banco' : 'Cartera y riesgo';
    case 'plataformas':
      return e.rubro === 'delivery' ? 'Ciudades y pedidos' : 'Categorías y vendedores';
    case 'hardware':
      return 'Productos y fábricas';
    case 'inmobiliaria':
      return e.rubro === 'constructora' ? 'Licitaciones y obras' : 'Terrenos y proyectos';
    case 'turismo':
      return e.rubro === 'hotel' ? 'Hotel y temporada' : 'Paquetes y cupos';
    case 'educacion':
      return e.rubro === 'colegio' ? 'Colegio y año lectivo' : 'Catálogo de cursos';
    case 'logistica':
      return e.rubro === 'aerolinea' ? 'Flota y rutas aéreas' : e.rubro === 'paqueteria' ? 'Centro, zonas y camionetas' : 'Flota y rutas';
    case 'medios':
      return e.rubro === 'noticias' ? 'Redacción y audiencia' : e.rubro === 'cine' ? 'Proyectos y estrenos' : 'Juegos y estudio';
    case 'energia':
      return e.rubro === 'petroleo' ? 'Pozos y producción' : e.rubro === 'solar' ? 'Parques y proyectos' : 'Baterías y proyectos';
  }
  return 'Operación';
}

const BAJADA_RUBRO: Partial<Record<Empresa['rubro'], string>> = {
  videojuegos: 'Lo que se está haciendo, cuándo sale, cómo vende lo que salió y los encargos que bancan al estudio.',
  cine: 'Guion, financiación, rodaje y estreno de cada proyecto, más el catálogo y las publicidades que bancan a la productora.',
  noticias: 'Tu redacción, cuánta gente te lee, de qué vivís (publicidad, suscripciones, pauta) y cuánto te creen.',
  petroleo: 'Tus pozos, cuánto sacan y cuánto deja cada barril, el precio que pone el mundo y los pozos que se venden.',
  solar: 'Tus proyectos en papeles, en obra y andando; los contratos, lo que vale cada uno y los techos que instalás.',
  baterias: 'Tus proyectos y baterías: cuánto ganan con la diferencia de precios, los contratos y cuánto se gastan las celdas.',
  licencias: 'Qué construyen tus ingenieros, cuánto cobrás por licencia, mantenimiento y horas, y cómo van las instalaciones.',
  app: 'Qué construyen tus ingenieros, cuánto cobrás, cómo prueba la gente la app y cómo te ve la tienda.',
  alarmas: 'Tu cartera de abonados, lo que cobrás por instalar y por mes, tus ciudades y tu central. Lo que importa es cuántos se quedan.',
  comidaRapida: 'Tus combos, tu línea en la hora pico, tus locales y, si funciona, tus franquicias.',
  supermercado: 'Tus góndolas, tus precios contra los del barrio, las cajas en la hora pico y lo que se tira. Se gana de a centavos y por volumen.',
  ropa: 'La temporada, la colección que hay que encargar meses antes, los precios y las rebajas, y tus locales. Acertar con la moda lo es todo.',
  marcaOnline: 'De cada 100 que entran a tu tienda, cuántos compran y cuántos vuelven. Los anuncios se pagan por visita y cada visita extra sale más cara.',
  electrodomesticos: 'Tus líneas y turnos, los kits que llegan de afuera, el cobre, el stock para el verano y a quién le vendés. Cada equipo sale más barato cuanto más usás la planta.',
  indumentaria: 'Tus líneas de costura y sus turnos, la tela, los pedidos con fecha de entrega o tu colección, y lo que pasa de moda.',
  medicamentos: 'Tus candidatos y en qué etapa está cada uno, lo que cuesta, sus chances y el día del resultado. Licenciar o seguir solo.',
  dispositivos: 'Tus productos en desarrollo, los ensayos y las aprobaciones, y los hospitales que los usan. El negocio está en los descartables.',
  consultora: 'Tu pirámide de analistas, consultores y gerentes, tus tarifas, las propuestas que preparás y los proyectos en curso. Una hora sin facturar se paga igual.',
  agencia: 'Tus cuentas con abono, las campañas, los concursos y los anuncios que comprás para tus clientes (y que cobrás mucho después).',
  centroMedico: 'Tus médicos por especialidad (de planta o por prestación), los consultorios, los equipos y qué seguros te pagan, cuánto y cuándo.',
  financiera: 'A quién le prestás (puntaje, tasa y plazo), cómo viene cada tanda, la cobranza y de dónde sale la plata para prestar.',
  pagos: 'Tus comercios, tu comisión y cuándo les acreditás, el fraude y la licencia. De cada venta te queda poco: el volumen lo es todo.',
  banco: 'Depósitos y su tasa, los préstamos a tus clientes, el capital que exige el regulador, el encaje y las sucursales.',
  laboratorio: 'Tus puntos de extracción, los equipos (propios o prestados), lo que procesás y lo que derivás, y qué seguros te pagan.',
  compraventa: 'Tus categorías, cuántos vendedores y compradores tiene cada una, tu comisión, los cupones y la protección contra el fraude. Sin vendedores no vienen compradores, y al revés.',
  delivery: 'Tus ciudades, los restaurantes, los comensales y los repartidores: los tres a la vez. La comisión, el envío, los cupones y cuánto les pagás a los repartidores.',
  computadoras: 'Tus modelos, quién los fabrica (tu taller, una fábrica de acá o Asia), el stock que pierde valor cada mes y por dónde vendés. Los componentes bajan de precio todos los meses: lo que encargaste caro, se vende barato.',
  desarrolladora: 'Comprás un terreno, sacás los permisos, vendés en pozo y construís durante uno o dos años. La plata de los compradores paga la obra, pero la ganancia recién se ve al entregar. Si las ventas se frenan a mitad de camino, la obra también.',
  constructora: 'Te presentás a licitaciones con un precio: si ofertás barato ganás y perdés plata; si ofertás caro, no ganás nada. Certificás el avance y cobrás semanas (o meses) después, mientras pagás jornales y materiales todas las semanas.',
  electronica: 'Tus productos, sus diseños y certificaciones, las órdenes de miles de unidades que se pagan meses antes de vender, la preventa y la app. Un modelo dura poco: el que viene le come las ventas.',
  hotel: 'Tus tarifas en cada temporada, por dónde vendés las noches (directo, agencias online, mayoristas), el desayuno y el restaurante, y el estado de las habitaciones. La noche que no vendiste hoy se perdió para siempre.',
  agenciaViajes: 'Tus paquetes y tu margen, los cupos que comprás por adelantado y cuándo les pagás a los proveedores. Cobrás antes de pagar: esa plata te financia, pero el dólar puede comerse el margen.',
  colegio: 'El año lectivo, los grados y sus divisiones, la cuota y las becas, la propuesta y el edificio. Las familias se anotan una vez por año y se quedan años: lo que hagas hoy se nota en la próxima inscripción.',
  cargas: 'Tus camiones (propios o en leasing), en qué rutas andan, los viajes sueltos y los contratos, el gasoil y el taller. Lo que más come el margen es volver vacío.',
  paqueteria: 'Tu centro de distribución, las zonas donde repartís, tus camionetas, las tiendas que te mandan paquetes y cuántos llegan a tiempo. Ojo con Black Friday y Navidad.',
  aerolinea: 'Tus aviones (alquilados con tripulación o propios), las rutas, las frecuencias y las tarifas. Cada asiento que sale vacío se pierde.',
  cursosOnline: 'Tu catálogo de cursos (propios o de instructores), cuánto cuestan grabarlos, cuánto se venden, cuántos los terminan, y las licencias para empresas. Los cursos envejecen: hay que renovarlos.',
  aMedida: 'Tus programadores, tus tarifas (en dólares si el cliente es de afuera), las propuestas y los proyectos que se pasan de horas.',
};

const BAJADA: Record<Empresa['familia'], string> = {
  software: 'Qué construyen tus ingenieros, cuánto cobrás y a quién le vendés.',
  hogar: 'Tus técnicos, tus camionetas, tu stock y tus precios. La temporada manda.',
  gastronomia: 'Tu carta, tus locales y tus proveedores. Cada punto de costo cuenta.',
  comercio: 'Tus locales, tu mercadería y tus precios.',
  online: 'Tus productos, tu stock, tus anuncios y cuántos de los que entran terminan comprando.',
  industria: 'Tus líneas, tus turnos, tus insumos y tus clientes. La planta cuesta lo mismo parada que andando.',
  biotec: 'Tus candidatos, sus etapas, lo que cuestan y sus chances.',
  servicios: 'Tu equipo, tus tarifas, tus propuestas y tus proyectos.',
  salud: 'Tus sedes, tus médicos, tus equipos y quién te paga.',
  fintech: 'A quién le prestás, a qué tasa, cuánto se atrasa y de dónde sale la plata que prestás.',
  plataformas: 'Los dos lados de tu plataforma: los que venden y los que compran.',
  hardware: 'Tus modelos, las fábricas, el stock y los canales de venta.',
  inmobiliaria: 'Tus terrenos, tus obras, lo vendido y cómo se financia cada proyecto.',
  turismo: 'Tus temporadas, tus precios y por dónde vendés.',
  educacion: 'Tus alumnos, tus docentes o tus cursos, y lo que cobrás.',
  logistica: 'Tus vehículos, por dónde andan, cuánto cobrás y cuánto te cuesta cada kilómetro.',
  medios: 'Tus proyectos, lo que salió y lo que sigue rindiendo.',
  energia: 'Tus pozos o tus parques, lo que producen, a qué precio y cuánto deben.',
};

export function Operacion() {
  const { empresa: e } = useJuego();
  if (!e) return null;
  return (
    <div>
      <div className="titulo-pantalla">
        <div>
          <h1>{nombreOperacion(e)}</h1>
          <p className="secundario">{BAJADA_RUBRO[e.rubro] ?? BAJADA[e.familia]}</p>
        </div>
      </div>
      {e.operacion.tipo === 'software' && <OperacionSoftware e={e} />}
      {e.operacion.tipo === 'licencias' && <OperacionLicencias e={e} />}
      {e.operacion.tipo === 'app' && <OperacionApp e={e} />}
      {e.operacion.tipo === 'hogar' && <OperacionHogar e={e} />}
      {e.operacion.tipo === 'alarmas' && <OperacionAlarmas e={e} />}
      {e.operacion.tipo === 'gastronomia' && <OperacionGastronomia e={e} />}
      {e.operacion.tipo === 'rapida' && <OperacionRapida e={e} />}
      {e.operacion.tipo === 'super' && <OperacionSuper e={e} />}
      {e.operacion.tipo === 'ropa' && <OperacionRopa e={e} />}
      {e.operacion.tipo === 'online' && <OperacionOnline e={e} />}
      {e.operacion.tipo === 'industria' && <OperacionIndustria e={e} />}
      {e.operacion.tipo === 'biotec' && <OperacionBiotec e={e} />}
      {e.operacion.tipo === 'servicios' && <OperacionServicios e={e} />}
      {e.operacion.tipo === 'salud' && <OperacionSalud e={e} />}
      {e.operacion.tipo === 'fintech' && <OperacionFintech e={e} />}
      {e.operacion.tipo === 'plataforma' && <OperacionPlataformas e={e} />}
      {e.operacion.tipo === 'hardware' && <OperacionHardware e={e} />}
      {e.operacion.tipo === 'inmobiliaria' && <OperacionInmobiliaria e={e} />}
      {e.operacion.tipo === 'turismo' && <OperacionTurismo e={e} />}
      {e.operacion.tipo === 'educacion' && <OperacionEducacion e={e} />}
      {e.operacion.tipo === 'logistica' && <OperacionLogistica e={e} />}
      {e.operacion.tipo === 'medios' && <OperacionMedios e={e} />}
      {e.operacion.tipo === 'energia' && <OperacionEnergia e={e} />}
    </div>
  );
}
