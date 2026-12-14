// Asistente para fundar una empresa: rubro, modelo, ciudad, nombre y logo, plata inicial.
// Antes de confirmar se prueba la fundación en una copia y se muestra cuánto se gasta.

import { useMemo, useState } from 'react';
import { PAISES } from '../../datos/paises';
import type { DatosRubroBiotec, DatosRubroGastronomia, DatosRubroIndustria, DatosRubroOnline, DatosRubroRapida, DatosRubroRopa, DatosRubroSuper, DatosRubroTurismo, RubroId, Segmento } from '../../datos/tipos';
import { desdeUSD, importadoUSD, monedaDe, RUBROS } from '../../motor/contexto';
import { anioActual, mercadoEpoca, rubroDisponible } from '../../motor/mundo/tecnologias';
import { costoDeVidaHoy } from '../../motor/fundador';
import { destino, destinosDe } from '../../motor/familias/turismo';
import { formatoMoneda, formatoPorcentaje } from '../../motor/nucleo/dinero';
import { preverFundacion, type ConfigEmpresa } from '../../motor/simulacion';
import type { Logo } from '../../motor/tipos';
import { CampoMoneda, Interruptor, LogoEmpresa, Segmentado, Termino } from '../componentes/basicos';
import { useJuego } from '../juego';

const PASOS = ['Rubro', 'Modelo', 'Ciudad', 'Nombre', 'Plata', 'Confirmar'];
const FORMAS: Logo['forma'][] = ['circulo', 'cuadrado', 'triangulo', 'hexagono', 'rombo', 'hoja'];
const COLORES = ['#e4572e', '#f2a541', '#2a9d8f', '#3a86ff', '#8338ec', '#ef476f', '#06a77d', '#ffbe0b'];
const FONDOS = ['#1d3557', '#2b2d42', '#264653', '#3d405b', '#432818', '#14213d'];

const QUE_TIENE: Partial<Record<RubroId, string>> = {
  desarrolladora: 'Comprás terrenos, sacás los permisos y construís edificios para vender. Cada proyecto dura dos o tres años: vendés en pozo (más barato) para pagar la obra, y la ganancia aparece recién al entregar. Podés pagar el terreno con departamentos (canje) y sumar inversores con un fideicomiso. Clave: el precio, cuánto vender antes de terminar y no quedarte sin caja a mitad de obra.',
  constructora: 'Construís para otros: casas, refacciones, naves, edificios y obra pública. Ganás licitaciones con un precio: muy barato y perdés plata, muy caro y no ganás ninguna. Cobrás por avance semanas (o meses) después, mientras pagás jornales todas las semanas. Necesitás capataces, jefes de obra y caución de una aseguradora. Clave: presupuestar bien y la caja.',
  computadoras: 'Diseñás computadoras con tu marca y elegís quién las hace: tu propio taller (pocas, caras), una fábrica de acá o Asia (baratas, pero de a cientos y meses de espera). Los componentes bajan de precio todos los meses, así que el stock que tenés vale cada vez menos. Clave: encargar lo justo, sacar modelos nuevos a tiempo y cobrar antes de pagar.',
  electronica: 'Auriculares, parlantes y relojes con tu marca. Cada modelo lleva meses de diseño y certificación, y la fábrica pide miles de unidades por adelantado: hace falta mucha plata antes de vender uno. La preventa ayuda. Un modelo dura poco: sale otro mejor. Clave: acertar cuánto encargar y que la marca se haga conocida.',
  compraventa: 'Un sitio donde otros venden y otros compran: vos cobrás una comisión por cada venta. Sin vendedores no vienen compradores y sin compradores se van los vendedores, así que al principio se subsidia. Cada categoría es un mercado aparte. Clave: la liquidez (que el que busca encuentre), la confianza y el fraude.',
  delivery: 'Una app de pedidos de comida: restaurantes, comensales y repartidores, los tres a la vez y ciudad por ciudad. Cobrás comisión al restaurante y envío al comensal, y pagás a cada repartidor. Cada pedido deja muy poco (o pierde). Clave: tener repartidores en la hora pico y que los cupones no te coman la caja.',
  licencias: 'Ventas de meses a concesionarias, proyectos de instalación con horas que se pueden pasar del presupuesto y mantenimiento que se cobra todos los años. Cobrás a 60–90 días. Clave: no quedarte sin caja antes de la primera venta y que los clientes renueven.',
  app: 'Una app para el celular: cada instalación cuesta plata en anuncios y la tienda se queda con una parte de cada pago. La mayoría deja de pagar en pocos meses. Clave: las reseñas, la prueba gratis y que conseguir un suscriptor cueste menos de lo que deja.',
  saas: 'Sin local ni stock: tu costo son los ingenieros. La plata entra de a poco cada mes y se acumula. Clave: que los clientes no se vayan (churn) y que conseguirlos no cueste más de lo que dejan.',
  climatizacion: 'Técnicos, camionetas y equipos importados. Muy de temporada: en verano no das abasto y en invierno sobra gente. Clave: la agenda, el stock y los contratos de mantenimiento.',
  restaurante: 'Un local con obra, alquiler, cocina y salón. Margen finito: comida más personal tienen que quedar abajo de dos tercios de las ventas. Clave: la carta, la ocupación y las reseñas.',
  alarmas: 'Vendedores que tocan timbres, instaladores y una central que vigila las 24 horas. Instalás casi a costo y lo recuperás con el abono de cada mes durante años: al principio perdés plata con cada cliente nuevo. Clave: que no se vayan, pocas falsas alarmas y abonados juntos en pocas zonas.',
  comidaRapida: 'Un local de mostrador con combos y hora pico: vendés lo que tu línea alcanza a despachar al mediodía y a la noche. Margen mejor que un restaurante. Clave: el precio del combo, la gente en el pico y, cuando funciona, las franquicias.',
  supermercado: 'Góndolas con miles de productos, cajas y mercadería que se vence. Vendés mucho y ganás poco: de cada 100 que entran quedan 2 a 6. Si pagás a los proveedores después de vender, ellos te financian. Clave: precios contra los del barrio, mermas bajas, cajas sin fila y, con varios locales, comprar todo junto.',
  marcaOnline: 'Una marca de cosmética natural sin local: un laboratorio fabrica, un depósito despacha y vos vendés por internet. Cobrás al instante, pero el laboratorio cobra por adelantado y tarda meses, con un lote mínimo. Cada visita de anuncios se paga en una subasta y sale más cara cuanto más querés crecer. Clave: que los clientes vuelvan a comprar.',
  electrodomesticos: 'Una fábrica que arma aires acondicionados split: un galpón, una línea con gente y kits que se importan. Podés fabricar para otras marcas (te mandan los kits y te pagan el armado) o vender tu marca en cadenas, que pagan a 90 días: mucho más margen, pero hace falta mucha caja. Clave: tener la planta llena, pocas fallas y no quedarte sin plata en el invierno.',
  indumentaria: 'Un taller de costura: mesas de corte, máquinas de coser y mucha gente. Podés coser pedidos de otras marcas con fecha de entrega o hacer tu colección para mayoristas y casas de ropa. La tela se compra antes y se cobra después. Clave: llenar el taller, entregar a tiempo y, con colección propia, acertar con la temporada.',
  medicamentos: 'Una biotecnológica: traés una molécula de la universidad y la llevás por el laboratorio, los animales y tres fases de ensayos en personas. Cada etapa cuesta más que la anterior y la mayoría falla; el que llega vale cientos de millones. Casi no hay ventas por años: se vive de inversores, subsidios y licencias a farmacéuticas. Clave: elegir qué candidatos seguir, cuándo licenciarlos y no quedarte sin caja antes del resultado.',
  dispositivos: 'Equipos médicos: diseñás, probás en banco y pedís la aprobación; los de alto riesgo necesitan además un ensayo clínico. Llegan al mercado antes que un medicamento y el negocio está en los descartables que los hospitales compran todos los meses. Clave: pocos productos bien elegidos, aprobaciones a tiempo y vendedores que convenzan a los comités de los hospitales.',
  consultora: 'Vendés horas de gente que sabe: juniors que hacen el análisis, seniors que lo dirigen y gerentes que venden y atienden al cliente. Cada pedido pide una propuesta, que lleva horas y se puede perder. Cobrás por hora, a precio cerrado o atado al resultado. Clave: tener a la gente ocupada facturando (sin quemarla), ganar propuestas sin regalar precio y que los clientes vuelvan.',
  agencia: 'Una agencia de publicidad: creativos, diseñadores y ejecutivos de cuentas. Cobrás un abono por cuenta y campañas por proyecto, y podés comprar los medios de tus clientes con comisión (mucha plata que pasa por tus manos: si un cliente no paga, los medios te cobran igual). Clave: retener las cuentas, ganar concursos y que una sola marca no sea medio negocio.',
  aMedida: 'Una empresa que desarrolla software por encargo: sistemas, apps y equipos de programadores que trabajan para otros. Desde Argentina podés venderle al exterior en dólares (sin IVA, pero compitiendo con el mundo). Clave: la pirámide de juniors y seniors, presupuestar bien las horas (un proyecto cerrado que se pasa lo pagás vos) y que los equipos que alquilás se renueven.',
  centroMedico: 'Consultorios, médicos (de planta o que cobran un porcentaje), enfermería y, si podés pagarlos, equipos de imágenes. La mayoría de los pacientes viene con prepaga o seguro: hay que entrar en sus cartillas, que pagan menos y tarde. Clave: tener médicos donde hay demanda y cobrar lo que se factura.',
  financiera: 'Prestás tu plata (y después la que te prestan los bancos) a gente que la devuelve en cuotas. Decidís a quién (el puntaje del buró), a qué tasa y a qué plazo. Más aprobación es más volumen y más mora; la plata vuelve de a poco. Clave: que la tasa pague la mora y que no te quedes sin plata para prestar.',
  pagos: 'Cobros con tarjeta y QR para comercios. De cada venta, casi todo es de las tarjetas y te queda una parte chica, así que vive del volumen: miles de comercios. La plata de los comercios pasa por tu caja antes de acreditarse. Clave: conseguir comercios más rápido de lo que se van, sin que el fraude se coma el margen.',
  banco: 'Un banco digital: cuentas, depósitos y préstamos a tus clientes. Prestás la plata de los ahorristas, pero el regulador te exige capital propio por cada peso prestado y una parte de los depósitos quieta. Clave: crecer en clientes y depósitos, prestar bien y que nunca falte plata para devolverles.',
  laboratorio: 'Un laboratorio de análisis: extracción, analizadores (comprados o prestados a cambio de reactivos) y bioquímicos que firman. Lo que no hacés en casa lo derivás y lo pagás. Cobrás a seguros y al Estado, a meses. Clave: volumen, reactivos y puntos de extracción.',
  hotel: 'Un hotel en un destino turístico: recepción las 24 horas, mucamas, mantenimiento y, si querés, desayuno y restaurante. Vendés noches: la que no vendiste hoy se perdió. Ponés una tarifa para cada temporada, elegís si vender por agencias online (te llenan pero se quedan con 15–20%) y a mayoristas. Clave: la tarifa justa en cada temporada, reseñas altas y habitaciones cuidadas.',
  agenciaViajes: 'Una agencia de viajes: agentes que venden paquetes (aéreo, hotel y traslados) con un margen chico sobre lo que cobran los proveedores. Cobrás al reservar y pagás cerca del viaje (esa plata te financia), podés comprar cupos más baratos que hay que vender, y el dólar decide si la gente viaja afuera. Clave: volumen, cupos justos y no quedar expuesto si sube el dólar.',
  colegio: 'Un colegio privado: alquilás un edificio, lo habilitás (unos meses de trámites) y recién cobrás cuando empiezan las clases. Las familias se anotan meses antes y pagan la matrícula por adelantado; después pagan una cuota por mes (y algunas se atrasan). Cada división necesita su aula y sus docentes, con sueldos que fija el convenio. Clave: llenar las divisiones, que las familias se queden año tras año y subir la cuota sin espantarlas.',
  cursosOnline: 'Cursos por internet: cada curso se graba una vez (semanas de trabajo del equipo) y se vende muchas veces, sin límite de lugar. Pero envejecen: lo que enseñás se desactualiza y hay que regrabarlo. Compiten las plataformas gigantes con descuentos enormes. Podés cobrar por curso o una suscripción mensual, y venderles licencias a empresas. Clave: elegir bien los temas, cursos buenos que la gente termine y no gastar de más en anuncios.',
  cargas: 'Transporte de cargas con camiones: cada camión trabaja en una ruta, va con carga y vuelve con lo que consiga (o vacío). Vivís de viajes sueltos que se cotizan en las bolsas de cargas y de contratos con empresas que te aseguran viajes todas las semanas. El gasoil, los peajes, las cubiertas y el chofer se pagan lleno o vacío. Clave: que los camiones no estén parados ni vuelvan vacíos, y cuidarlos para que no se rompan en la ruta.',
  paqueteria: 'Envíos de paquetes para tiendas online: un centro de distribución que clasifica lo que entra y camionetas que reparten por zonas de la ciudad. Cada parada es un paquete: donde hay muchos por cuadra, la camioneta rinde; en las afueras, no. En los picos (Hot Sale, Cyber Monday, fin de año) entra el doble. Clave: entregar a tiempo (las tiendas grandes exigen 95%), llenar las camionetas y aguantar los picos sin pagar flota ociosa el resto del año.',
  aerolinea: 'Una aerolínea chica: arrancás con un avión alquilado con tripulación (caro por hora, pero sin trámites) y una ruta. El pasaje se cobra semanas antes de volar, el asiento vacío no se recupera y el avión cuesta lo mismo lleno que vacío. Con los años podés sacar el certificado propio y tener aviones con tu gente, mucho más baratos por hora. Clave: elegir rutas con pasajeros, llenar los aviones arriba del 80% y aguantar el combustible y las low cost.',
  videojuegos: 'Un estudio de videojuegos: arrancás vos solo o con poca gente haciendo un juego chiquito, que tarda meses y siempre se atrasa. Su calidad recién se sabe cuando sale: la crítica y el público deciden si fue un éxito o pasó desapercibido. Las ventas son un pico de semanas y una cola larga; la tienda se queda con el 30%. Para bancarte mientras tanto: trabajos por encargo para otros estudios o una editora que adelanta la plata a cambio de buena parte de lo que venda. Clave: aguantar hasta el primer éxito y hacerle una secuela.',
  cine: 'Una productora de cine y series: cada proyecto pasa por el guion, la búsqueda de la plata (ventas por adelantado a otros países, un socio, el incentivo del Estado o el encargo de una plataforma), el rodaje (que suele pasarse de presupuesto), la posproducción y el estreno. Entre proyecto y proyecto, la productora vive de hacer publicidades. Lo estrenado sigue rindiendo años en el catálogo. Clave: no quedarte sin caja en la mitad de un rodaje.',
  petroleo: 'Una petrolera chica: comprás unos pozos viejos que todavía sacan unos pocos barriles por día (con un préstamo del banco y cuotas al vendedor) y le vendés el crudo a una refinería al precio que pone el mundo. Cada año sacan un poco menos y se rompen seguido. Para crecer: estimular pozos, perforar nuevos, comprar otros yacimientos o entrar como socio en pozos grandes (o arriesgarte a explorar). Clave: que cada barril deje más de lo que cuesta sacarlo, aunque el precio se caiga.',
  solar: 'Un desarrollador de parques solares: buscás el terreno, hacés los estudios y los permisos y pedís lugar en la red, durante uno o dos años sin vender nada (mientras tanto, podés instalar paneles en techos). El proyecto listo se vende a un fondo o se construye con un préstamo que se paga con lo que produce; con un contrato firmado, el banco presta mucho más. Clave: no quedarte sin plata en los papeles y elegir bien cuáles construir.',
  baterias: 'Baterías grandes conectadas a la red: cargan cuando la electricidad está barata y venden cuando está cara, y cobran por estar disponibles. Igual que un parque solar, cada proyecto pasa por papeles, permisos y la red antes de construirse. Las celdas se gastan con cada ciclo. Clave: un contrato de capacidad que pague la deuda y gente que sepa operar en el mercado.',
  noticias: 'Un medio de noticias digital: periodistas que publican, lectores que llegan por buscadores y redes (que cambian sin aviso) y publicidad que paga muy poco por página. Podés poner un muro de pago, vender avisos directo a las marcas o (en la Argentina) aceptar pauta oficial. La credibilidad tarda años en ganarse y se pierde en una semana. Clave: crecer la audiencia sin dejar de ser creíble.',
  ropa: 'Un local a la calle con vidriera, vendedores y una colección que hay que encargar meses antes sin saber si va a gustar. Lo que no se vende se rebaja y lo que sobra se liquida. Clave: acertar con la moda, comprar la cantidad justa y rebajar a tiempo.',
};


const TAMANIOS = [
  { mesas: 24, nombre: 'Mínimo', descripcion: 'Seis mesas y mostrador para llevar. Lo justo para arrancar con poca plata; si se llena, no hay dónde crecer.' },
  { mesas: 32, nombre: 'Chico', descripcion: 'Un bodegón de barrio, unas 8 mesas. Barato para arrancar; poco margen para crecer en ese local.' },
  { mesas: 56, nombre: 'Mediano', descripcion: 'Unas 14 mesas: el tamaño típico de un restaurante de barrio.' },
  { mesas: 96, nombre: 'Grande', descripcion: 'Unas 24 mesas. Mucha inversión y mucho personal: necesita llenarse para dar ganancia.' },
];

export function FundarEmpresa() {
  const { partida: p, hacer, ir } = useJuego();
  const f = p.fundador;
  const moneda = monedaDe(f.pais);
  const dp = PAISES[f.pais];
  const [paso, setPaso] = useState(0);
  const todos = Object.keys(RUBROS) as RubroId[];
  const disponibles = todos.filter((id) => rubroDisponible(p, id).ok);
  const noDisponibles = todos.filter((id) => !rubroDisponible(p, id).ok);
  const [rubro, setRubro] = useState<RubroId>(disponibles.includes('saas') ? 'saas' : disponibles[0]);
  const r = RUBROS[rubro];
  const anio = Math.floor(anioActual(p));
  const fabrica = r.familia === 'industria';
  const bio = r.familia === 'biotec';
  const [modelo, setModelo] = useState(r.modelos[0].id);
  const [cliente, setCliente] = useState(r.clientes[0].id);
  const [segmento, setSegmento] = useState<Segmento>('intermedio');
  const [ciudad, setCiudad] = useState(dp.ciudades[0].id);
  const [nicho, setNicho] = useState('parrilla');
  const [ubicacion, setUbicacion] = useState('barrio');
  const [ubicacionRapida, setUbicacionRapida] = useState('avenida');
  const [formatoRapido, setFormatoRapido] = useState('mostrador');
  const [ubicacionSuper, setUbicacionSuper] = useState('barrio');
  const [formatoSuper, setFormatoSuper] = useState('almacen');
  const [ubicacionRopa, setUbicacionRopa] = useState('calle');
  const [arranqueOnline, setArranqueOnline] = useState('estrella');
  const [arranqueFabrica, setArranqueFabrica] = useState('taller');
  const [arranqueBio, setArranqueBio] = useState('incubadora');
  const [mesas, setMesas] = useState(56);
  // De entrada, el destino más accesible y un hotel chico: lo caro se elige a sabiendas.
  const [destinoHotel, setDestinoHotel] = useState(
    [...destinosDe(f.pais)].sort((a, b) => a.tarifaUSD * a.inmueble - b.tarifaUSD * b.inmueble)[0]?.id ?? '',
  );
  const [habitaciones, setHabitaciones] = useState(18);
  const [nombre, setNombre] = useState('');
  const [logo, setLogo] = useState<Logo>({ forma: 'circulo', color: COLORES[0], colorFondo: FONDOS[0], inicial: 'A' });
  const [sociedad, setSociedad] = useState(dp.sociedades[0].id);
  const [aporte, setAporte] = useState(Math.round(f.caja * 0.7));
  const [sueldo, setSueldo] = useState(0);
  const [conAmigos, setConAmigos] = useState(false);
  const [montoAmigos, setMontoAmigos] = useState(Math.round(f.amigosFamiliaDisponible * 0.5 * p.mundo.paises[f.pais].indicePrecios));
  const [fraccionAmigos, setFraccionAmigos] = useState(0.15);
  const [conPrestamo, setConPrestamo] = useState(false);
  const [montoPrestamo, setMontoPrestamo] = useState(Math.round(f.caja * 0.5));
  const [plazo, setPlazo] = useState(36);

  const elegirRubro = (id: RubroId) => {
    setRubro(id);
    setModelo(RUBROS[id].modelos[0].id);
    setCliente(RUBROS[id].clientes[0].id);
  };

  const config: ConfigEmpresa = {
    nombre,
    logo: { ...logo, inicial: (nombre.trim()[0] ?? 'A').toUpperCase() },
    rubro,
    modelo,
    // En las fábricas, el cliente sale del modelo: las otras marcas o tus canales.
    cliente: fabrica ? (modelo === (r as DatosRubroIndustria).modeloStock ? (r.clientes.find((c) => c.id !== 'marcas') ?? r.clientes[0]).id : 'marcas') : cliente,
    segmento,
    ciudad: rubro === 'hotel' ? destino(destinoHotel).ciudadId : ciudad,
    nicho: rubro === 'restaurante' ? nicho : undefined,
    ubicacion: rubro === 'hotel' ? destinoHotel : rubro === 'restaurante' ? ubicacion : rubro === 'comidaRapida' ? ubicacionRapida : rubro === 'supermercado' ? ubicacionSuper : rubro === 'ropa' ? ubicacionRopa : undefined,
    formato: rubro === 'comidaRapida' ? formatoRapido : rubro === 'supermercado' ? formatoSuper : rubro === 'marcaOnline' ? arranqueOnline : fabrica ? arranqueFabrica : bio ? arranqueBio : undefined,
    mesas: rubro === 'restaurante' ? mesas : undefined,
    habitaciones: rubro === 'hotel' ? habitaciones : undefined,
    sociedad,
    aporte,
    sueldoFundador: sueldo,
    amigos: conAmigos && montoAmigos > 0 ? { monto: montoAmigos, fraccion: fraccionAmigos } : undefined,
    prestamo: conPrestamo && montoPrestamo > 0 ? { monto: montoPrestamo, plazoMeses: plazo, garantiaPersonal: true } : undefined,
  };

  const prevision = useMemo(() => (paso >= 4 ? preverFundacion(p, config) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paso, p, JSON.stringify(config)]);

  const gastro = RUBROS.restaurante as DatosRubroGastronomia;
  const rapida = RUBROS.comidaRapida as DatosRubroRapida;
  const fmtRapido = rapida.formatos.find((x) => x.id === formatoRapido) ?? rapida.formatos[0];
  const sup = RUBROS.supermercado as DatosRubroSuper;
  const ropa = RUBROS.ropa as DatosRubroRopa;
  const online = RUBROS.marcaOnline as DatosRubroOnline;
  const datosFabrica = fabrica ? (RUBROS[rubro] as DatosRubroIndustria) : null;
  const datosBio = bio ? (RUBROS[rubro] as DatosRubroBiotec) : null;
  const puedeSeguir = paso !== 3 || (nombre.trim().length >= 2 && nombre.trim().length <= 40);
  const fundar = () => {
    const res = hacer({ tipo: 'fundarEmpresa', config });
    if (res.ok) ir('resumen');
  };

  return (
    <div>
      <div className="titulo-pantalla">
        <div>
          <h1>Fundá tu empresa</h1>
          <p className="secundario">Tenés {formatoMoneda(f.caja, moneda)} ahorrados. Tu costo de vida es de {formatoMoneda(costoDeVidaHoy(p), moneda)} por mes y sale de tu bolsillo, no de la empresa.</p>
        </div>
      </div>
      <div className="pasos-asistente" aria-label="Pasos">
        {PASOS.map((x, i) => (
          <span key={x} className={i === paso ? 'activo' : i < paso ? 'hecho' : ''}>{i + 1}. {x}</span>
        ))}
      </div>

      {paso === 0 && (
        <div className="tarjeta">
          <h2>¿De qué es tu empresa?</h2>
          <p className="secundario chico" style={{ marginBottom: 10 }}>Cada rubro se juega distinto: otras pantallas, otros costos, otros riesgos y otra forma de valer.</p>
          <div className="opciones">
            {disponibles.map((id) => {
              const epoca = mercadoEpoca(p, id);
              return (
                <button key={id} className={`opcion ${rubro === id ? 'activo' : ''}`} onClick={() => elegirRubro(id)}>
                  <span className="t">{RUBROS[id].nombre}</span>
                  <span className="d">{RUBROS[id].nicho}</span>
                  <span className="d">{RUBROS[id].descripcion}</span>
                  <span className="d">Lo que sabés del rubro: <b>{f.conocimiento[RUBROS[id].familia]}/100</b></span>
                  {Math.abs(epoca - 1) > 0.05 && <span className="d">Mercado en {anio}: <b>{formatoPorcentaje(epoca, 0)}</b> del de hoy{epoca < 1 ? ' (la tecnología recién empieza)' : ''}</span>}
                </button>
              );
            })}
          </div>
          <p className="nota" style={{ marginTop: 12 }}>{QUE_TIENE[rubro] ?? r.descripcion}</p>
          {noDisponibles.length > 0 && (
            <>
              <h3 style={{ marginTop: 14 }}>Todavía no existen en {anio}</h3>
              <div className="opciones" style={{ marginTop: 6 }}>
                {noDisponibles.map((id) => (
                  <button key={id} className="opcion" disabled>
                    <span className="t">{RUBROS[id].nombre}</span>
                    <span className="d">{rubroDisponible(p, id).motivo}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {paso === 1 && (
        <div className="tarjeta pila">
          <div>
            <h2>¿Cómo vas a ganar plata?</h2>
            <div className="opciones" style={{ marginTop: 8 }}>
              {r.modelos.map((m) => (
                <button key={m.id} className={`opcion ${modelo === m.id ? 'activo' : ''}`} onClick={() => setModelo(m.id)}>
                  <span className="t">{m.nombre}</span>
                  <span className="d">{m.descripcion}</span>
                </button>
              ))}
            </div>
          </div>
          {!fabrica && (<div>
            <h2>{rubro === 'medicamentos' ? '¿Qué enfermedades vas a buscar?' : rubro === 'dispositivos' ? '¿Cómo llegás a los hospitales?' : '¿A quién le vendés?'}</h2>
            {rubro === 'medicamentos' && <p className="secundario chico" style={{ margin: '4px 0 0' }}>Es hacia dónde apuntan tus científicos cuando buscan candidatos nuevos (se puede cambiar después). El primero lo traés de la universidad.</p>}
            <div className="opciones" style={{ marginTop: 8 }}>
              {r.clientes.map((m) => (
                <button key={m.id} className={`opcion ${cliente === m.id ? 'activo' : ''}`} onClick={() => setCliente(m.id)}>
                  <span className="t">{m.nombre}</span>
                  <span className="d">{m.descripcion}</span>
                </button>
              ))}
            </div>
          </div>)}
          {fabrica && modelo === (r as DatosRubroIndustria).modeloStock && (
            <p className="nota aviso chico">Tu marca necesita mucha más plata que fabricar para otras: comprás los insumos meses antes y los clientes pagan meses después. Muchas fábricas empiezan haciendo pedidos de otras marcas y lanzan la propia cuando ya tienen caja (se puede cambiar después, desde la Planta).</p>
          )}
          <div>
            <h2>¿Barato, intermedio o premium?</h2>
            <p className="secundario chico" style={{ margin: '4px 0 8px' }}>
              {bio
                ? 'El precio de lo que llegues a vender. Más barato: los seguros y los hospitales lo aceptan antes y llega a más pacientes. Más caro: deja más por cada uno, pero llega a menos.'
                : 'Lo barato vende más volumen pero con menos margen y clientes que se van por un peso. Lo premium vende menos, a clientes más fieles, y exige más calidad.'}
            </p>
            <Segmentado
              etiqueta="Segmento"
              opciones={[{ id: 'barato', nombre: 'Barato' }, { id: 'intermedio', nombre: 'Intermedio' }, { id: 'premium', nombre: 'Premium' }]}
              valor={segmento}
              onCambio={setSegmento}
            />
          </div>
          {rubro === 'restaurante' && (
            <>
              <div>
                <h2>¿Qué cocina?</h2>
                <div className="opciones" style={{ marginTop: 8 }}>
                  {gastro.nichos.map((n) => (
                    <button key={n.id} className={`opcion ${nicho === n.id ? 'activo' : ''}`} onClick={() => setNicho(n.id)}>
                      <span className="t">{n.nombre}</span>
                      <span className="d">{n.descripcion}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h2>¿Dónde está el local?</h2>
                <div className="opciones" style={{ marginTop: 8 }}>
                  {gastro.ubicaciones.map((u) => (
                    <button key={u.id} className={`opcion ${ubicacion === u.id ? 'activo' : ''}`} onClick={() => setUbicacion(u.id)}>
                      <span className="t">{u.nombre}</span>
                      <span className="d">{u.descripcion}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h2>¿De qué tamaño?</h2>
                <p className="secundario chico">Más lugares: más ventas posibles, pero la obra, el alquiler y el equipo cuestan más. El primer local es un local reciclado (ya fue restaurante), que sale más barato.</p>
                <div className="opciones" style={{ marginTop: 8 }}>
                  {TAMANIOS.map((t) => (
                    <button key={t.mesas} className={`opcion ${mesas === t.mesas ? 'activo' : ''}`} onClick={() => setMesas(t.mesas)}>
                      <span className="t">{t.nombre} · {t.mesas} lugares</span>
                      <span className="d">{t.descripcion}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          {rubro === 'hotel' && (
            <>
              <div>
                <h2>¿Dónde?</h2>
                <p className="secundario chico">Cada destino tiene su temporada, su tarifa y su competencia. Las barras muestran cuánto llenan los hoteles parecidos cada mes.</p>
                <div className="opciones" style={{ marginTop: 8 }}>
                  {destinosDe(f.pais).map((d) => (
                    <button key={d.id} className={`opcion ${destinoHotel === d.id ? 'activo' : ''}`} onClick={() => setDestinoHotel(d.id)}>
                      <span className="t">{d.nombre}</span>
                      <span className="d">{d.descripcion}</span>
                      <span style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 22, marginTop: 4 }} aria-hidden>
                        {d.ocupacion.map((o, i) => <span key={i} style={{ flex: 1, height: `${Math.round(o * 100)}%`, background: 'currentColor', opacity: 0.35, borderRadius: 1 }} />)}
                      </span>
                      <span className="d">Tarifa típica en temporada media: {formatoMoneda(desdeUSD(p, f.pais, d.tarifaUSD * (RUBROS.hotel as DatosRubroTurismo).ajusteSegmento[segmento].tarifa, 'turismo'), moneda)} la noche</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h2>¿Cuántas habitaciones?</h2>
                <p className="secundario chico">
                  {modelo === 'propio'
                    ? 'Comprás el edificio y lo equipás entero: mucha plata (o deuda), sin alquiler.'
                    : 'Alquilás un hotel que ya funcionaba, amoblado: pagás la puesta a punto y el depósito. La recepción las 24 horas cuesta lo mismo con 12 habitaciones que con 40: los hoteles chicos ganan poco.'}
                </p>
                <div className="opciones" style={{ marginTop: 8 }}>
                  {[12, 18, 30, 50].map((n) => {
                    const D = RUBROS.hotel as DatosRubroTurismo;
                    const dd = destino(destinoHotel);
                    const aj = D.ajusteSegmento[segmento].inversion;
                    const inversion = desdeUSD(p, f.pais, D.equipamientoHabitacionUSD * aj * n * (modelo === 'propio' ? 1 : 0.25), 'obras');
                    const edificio = modelo === 'propio' ? desdeUSD(p, f.pais, D.compraHabitacionUSD * aj * dd.inmueble * n, 'obras') : 0;
                    const alquiler = modelo === 'propio' ? 0 : desdeUSD(p, f.pais, D.alquilerHabitacionMesUSD * aj * dd.inmueble * n, 'alquileres');
                    return (
                      <button key={n} className={`opcion ${habitaciones === n ? 'activo' : ''}`} onClick={() => setHabitaciones(n)}>
                        <span className="t">{n} habitaciones</span>
                        <span className="d">{modelo === 'propio' ? `Edificio ${formatoMoneda(edificio, moneda)} y equipamiento ${formatoMoneda(inversion, moneda)}` : `Alquiler ${formatoMoneda(alquiler, moneda)} por mes y puesta a punto ${formatoMoneda(inversion, moneda)}`}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          {rubro === 'comidaRapida' && (
            <>
              <div>
                <h2>¿Qué tipo de local?</h2>
                <div className="opciones" style={{ marginTop: 8 }}>
                  {rapida.formatos.map((x) => (
                    <button key={x.id} className={`opcion ${formatoRapido === x.id ? 'activo' : ''}`} onClick={() => setFormatoRapido(x.id)}>
                      <span className="t">{x.nombre}</span>
                      <span className="d">{x.descripcion}</span>
                      <span className="d">Obra y equipamiento: unos {formatoMoneda(desdeUSD(p, f.pais, x.obraUSD * rapida.ajusteSegmento[segmento].obra, 'obras'), moneda)} + IVA (30% al firmar, el resto en 12 cuotas)</span>
                    </button>
                  ))}
                </div>
              </div>
              {!fmtRapido.soloDelivery && (
                <div>
                  <h2>¿Dónde está el local?</h2>
                  <div className="opciones" style={{ marginTop: 8 }}>
                    {rapida.ubicaciones.map((u) => (
                      <button key={u.id} className={`opcion ${ubicacionRapida === u.id ? 'activo' : ''}`} onClick={() => setUbicacionRapida(u.id)}>
                        <span className="t">{u.nombre}</span>
                        <span className="d">{u.descripcion}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
          {rubro === 'supermercado' && (
            <>
              <div>
                <h2>¿Qué tamaño de súper?</h2>
                <div className="opciones" style={{ marginTop: 8 }}>
                  {sup.formatos.map((x) => (
                    <button key={x.id} className={`opcion ${formatoSuper === x.id ? 'activo' : ''}`} onClick={() => setFormatoSuper(x.id)}>
                      <span className="t">{x.nombre}</span>
                      <span className="d">{x.descripcion}</span>
                      <span className="d">{x.m2.toLocaleString('es-AR')} m², {x.cajas} cajas · obra y equipamiento: unos {formatoMoneda(desdeUSD(p, f.pais, x.obraUSD * sup.ajusteSegmento[segmento].obra, 'obras'), moneda)} + IVA ({x.semanasObra} semanas) · más la primera mercadería</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h2>¿Dónde está el local?</h2>
                <div className="opciones" style={{ marginTop: 8 }}>
                  {sup.ubicaciones.map((u) => (
                    <button key={u.id} className={`opcion ${ubicacionSuper === u.id ? 'activo' : ''}`} onClick={() => setUbicacionSuper(u.id)}>
                      <span className="t">{u.nombre}</span>
                      <span className="d">{u.descripcion}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          {rubro === 'marcaOnline' && (
            <div>
              <h2>¿Con qué arrancás?</h2>
              <p className="secundario chico">El laboratorio del país fabrica el primer lote en {online.laboratorio.local.semanas} semanas y cobra {Math.round(online.laboratorio.local.adelanto * 100)}% por adelantado; el resto, cuando entrega. Hasta que llegue no vendés nada, y después hacen falta anuncios: sin ellos una marca nueva casi no vende.</p>
              {segmento === 'barato' && (
                <p className="secundario chico">Ojo con lo barato: armar y mandar un pedido cuesta lo mismo que con una crema cara, así que cada pedido deja poco. Funciona si la gente lleva varios productos y vuelve a comprar, o si los anuncios salen muy baratos.</p>
              )}
              <div className="opciones" style={{ marginTop: 8 }}>
                {online.arranques.map((x) => {
                  const desarrollo = x.productos.reduce((t, id) => t + desdeUSD(p, f.pais, (online.productos.find((y) => y.id === id)?.desarrolloUSD ?? 0), 'servicios'), 0);
                  const lote = x.productos.reduce((t, id) => t + desdeUSD(p, f.pais, (online.productos.find((y) => y.id === id)?.costoUSD ?? 0) * online.ajusteSegmento[segmento].costo * x.primerLote, 'consumo'), 0);
                  return (
                    <button key={x.id} className={`opcion ${arranqueOnline === x.id ? 'activo' : ''}`} onClick={() => setArranqueOnline(x.id)}>
                      <span className="t">{x.nombre}</span>
                      <span className="d">{x.descripcion}</span>
                      <span className="d">Fórmulas y registro: unos {formatoMoneda(desarrollo, moneda)} · primer lote ({x.primerLote.toLocaleString('es-AR')} {x.productos.length > 1 ? 'de cada uno' : 'unidades'}): unos {formatoMoneda(lote, moneda)} + IVA · tienda y fotos: {formatoMoneda(desdeUSD(p, f.pais, online.tiendaUSD, 'servicios'), moneda)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {datosFabrica && (
            <div>
              <h2>¿Con qué arrancás?</h2>
              <p className="secundario chico">
                Las máquinas se compran al contado y el galpón se alquila. Hasta que termina la obra no se fabrica nada; la gente de la línea se contrata sola un poco antes.
                {modelo === datosFabrica.modeloStock ? ` Con tu marca, además, hay que comprar los ${rubro === 'indumentaria' ? 'rollos de tela' : 'kits'} antes de fabricar y esperar a que paguen los clientes: hace falta bastante más caja que para fabricar para otras marcas.` : ''}
              </p>
              <div className="opciones" style={{ marginTop: 8 }}>
                {datosFabrica.arranques.map((x) => {
                  const dl = datosFabrica.lineas[x.linea];
                  return (
                    <button key={x.id} className={`opcion ${arranqueFabrica === x.id ? 'activo' : ''}`} onClick={() => setArranqueFabrica(x.id)}>
                      <span className="t">{x.nombre}</span>
                      <span className="d">{x.descripcion}</span>
                      <span className="d">
                        Máquinas: unos {formatoMoneda(importadoUSD(p, f.pais, dl.maquinasUSD), moneda)} · obra: {formatoMoneda(desdeUSD(p, f.pais, dl.obraUSD, 'obras'), moneda)} + IVA ({dl.semanasObra} semanas) · alquiler {formatoMoneda(desdeUSD(p, f.pais, x.alquilerUSD, 'alquileres'), moneda)}/mes · {dl.personasPorTurno} personas por turno
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {datosBio && (
            <div>
              <h2>¿Dónde investigás?</h2>
              <p className="secundario chico">
                Los equipos se importan y se pagan al contado. Tu primer {datosBio.palabras.candidato} viene de la universidad: la primera etapa ya está adelantada y sale la mitad, pero la universidad se queda con {formatoPorcentaje(datosBio.universidad.regalia, 0)} de las ventas y {formatoPorcentaje(datosBio.universidad.parteLicencias, 0)} de lo que cobres por licenciarlo.
              </p>
              <div className="opciones" style={{ marginTop: 8 }}>
                {datosBio.arranques.map((x) => (
                  <button key={x.id} className={`opcion ${arranqueBio === x.id ? 'activo' : ''}`} onClick={() => setArranqueBio(x.id)}>
                    <span className="t">{x.nombre}</span>
                    <span className="d">{x.descripcion}</span>
                    <span className="d">
                      Equipos: unos {formatoMoneda(importadoUSD(p, f.pais, x.equiposUSD), moneda)}
                      {x.obraUSD > 0 ? ` · obra: ${formatoMoneda(desdeUSD(p, f.pais, x.obraUSD, 'obras'), moneda)} + IVA (${x.semanasObra} semanas)` : ''} · alquiler {formatoMoneda(desdeUSD(p, f.pais, x.alquilerUSD, 'alquileres'), moneda)}/mes{x.porPuesto ? ' por cada mesada ocupada' : ''} · entran {x.maxCientificos} {datosBio.palabras.cientificos}
                      {x.cientificosIniciales > 0 ? ` (se buscan ${x.cientificosIniciales} para arrancar)` : ''}
                    </span>
                  </button>
                ))}
              </div>
              <p className="nota aviso chico" style={{ marginTop: 8 }}>
                Un {datosBio.palabras.candidato} tarda años y millones en llegar. Con tus ahorros alcanza para empezar; para seguir vas a necesitar inversores, subsidios o un socio grande (desde Financiamiento y desde el Pipeline).
              </p>
            </div>
          )}
          {rubro === 'ropa' && (
            <div>
              <h2>¿Dónde está el local?</h2>
              <p className="secundario chico">Un local de {ropa.m2} m² con probadores y vidriera. Obra y equipamiento: unos {formatoMoneda(desdeUSD(p, f.pais, ropa.obraUSD * ropa.ajusteSegmento[segmento].obra, 'obras'), moneda)} + IVA, más la mercadería para arrancar.</p>
              <div className="opciones" style={{ marginTop: 8 }}>
                {ropa.ubicaciones.map((u) => (
                  <button key={u.id} className={`opcion ${ubicacionRopa === u.id ? 'activo' : ''}`} onClick={() => setUbicacionRopa(u.id)}>
                    <span className="t">{u.nombre}</span>
                    <span className="d">{u.descripcion}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {paso === 2 && (
        <div className="tarjeta">
          <h2>¿En qué ciudad?</h2>
          <p className="secundario chico" style={{ marginBottom: 10 }}>
            {rubro === 'hotel'
              ? `Tu hotel está en ${destino(destinoHotel).nombre}, el destino que elegiste en el paso anterior: no hace falta elegir ciudad. Seguí al paso siguiente.`
              : rubro === 'agenciaViajes'
                ? 'Le vendés a la gente de tu ciudad (y por internet): importan cuánta gente vive y los alquileres del local.'
              : rubro === 'colegio'
                ? 'Importan los alquileres del edificio y los sueldos docentes de la ciudad. Las familias que buscan colegio son las de tu barrio.'
              : rubro === 'cursosOnline'
                ? (f.pais === 'AR' ? 'Vendés por internet a toda Latinoamérica: la ciudad solo cambia los sueldos y dónde está el estudio.' : 'Vendés por internet a todo el país: la ciudad solo cambia los sueldos y dónde está el estudio.')
              : rubro === 'cargas'
                ? 'Es tu base: importan los sueldos de los choferes y dónde guardás los camiones. Las rutas las elegís después, en todo el país.'
              : rubro === 'paqueteria'
                ? 'Repartís en esta ciudad: importan cuántos hogares compran online, los sueldos y el alquiler del centro de distribución.'
              : rubro === 'aerolinea'
                ? 'Es donde está tu base y tus oficinas: las rutas salen de los aeropuertos de todo el país.'
              : rubro === 'videojuegos'
                ? 'Vendés al mundo entero por las tiendas digitales: la ciudad solo cambia los sueldos y lo que cuesta la oficina.'
              : rubro === 'cine'
                ? 'Es donde está la productora: importan los sueldos y los alquileres. Las películas se venden a plataformas y distribuidores de todo el mundo.'
              : rubro === 'noticias'
                ? 'Es donde está la redacción: importan los sueldos de los periodistas. Te leen por internet en todo el país.'
              : r.familia === 'energia'
                ? (rubro === 'petroleo' ? 'Es donde está la oficina: los pozos están en las cuencas petroleras del país. La ciudad cambia los sueldos administrativos.' : 'Es donde está la oficina: los proyectos se hacen donde hay sol, terreno y lugar en la red. La ciudad cambia los sueldos.')
              : rubro === 'climatizacion'
              ? 'Importan el calor y cuántas casas tienen aire. Más calor, más trabajo (y más temporada).'
              : rubro === 'restaurante' || rubro === 'comidaRapida'
                ? 'Importan los alquileres y cuánto gasta la gente al salir a comer.'
                : rubro === 'supermercado'
                  ? 'Importan cuántos hogares hay, cuánto gastan en el súper y los alquileres. Después podés abrir sucursales en otras ciudades.'
                  : rubro === 'ropa'
                    ? 'En una ciudad grande pasa más gente por la vereda, pero los alquileres son más caros. Después podés abrir locales en otras ciudades.'
                : rubro === 'alarmas'
                  ? 'Importan cuántas casas y comercios hay y los sueldos. Después podés abrir en otras ciudades; la central atiende a todas.'
                : rubro === 'marcaOnline'
                  ? 'Vendés a todo el país por internet: la ciudad solo cambia los sueldos y dónde está la oficina.'
                : r.familia === 'salud'
                  ? 'Importa cuánta gente vive cerca y los alquileres. Después podés abrir otras sedes en otras ciudades.'
                : r.familia === 'plataformas'
                  ? rubro === 'delivery' ? 'Arrancás en esta ciudad: importan cuánta gente vive y cuánto gasta. Después podés abrir en las demás, una por una.' : 'Vendés a todo el país por internet: la ciudad solo cambia los sueldos y dónde está la oficina.'
                : r.familia === 'hardware'
                  ? 'Vendés a todo el país (online y, si te aceptan, en las cadenas): la ciudad cambia los sueldos y lo que cuesta la oficina y el depósito.'
                : r.familia === 'fintech'
                  ? rubro === 'banco' ? 'Tus clientes están en todo el país; la ciudad cambia los sueldos y dónde abrís la primera sucursal (si elegís tenerlas).' : 'Operás en todo el país por internet: la ciudad solo cambia los sueldos y dónde está la oficina.'
                : r.familia === 'servicios'
                  ? 'Tus clientes están en todo el país (y afuera): la ciudad cambia los sueldos y lo que cuesta la oficina.'
                : fabrica
                  ? 'Le vendés a todo el país: la ciudad cambia los sueldos de la planta y lo que cuesta el galpón.'
                  : 'Para el software la ciudad pesa poco: vendés en todo el país. Cambian los sueldos y los alquileres.'}
          </p>
          {rubro !== 'hotel' && <div className="opciones">
            {dp.ciudades.map((c) => (
              <button key={c.id} className={`opcion ${ciudad === c.id ? 'activo' : ''}`} onClick={() => setCiudad(c.id)}>
                <span className="t">{c.nombre}</span>
                <span className="d">{(c.poblacion / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 })} millones de habitantes</span>
                <span className="d">
                  Alquileres {c.alquilerRelativo >= 1.1 ? 'caros' : c.alquilerRelativo <= 0.85 ? 'baratos' : 'promedio'} · poder de compra {c.ingresoRelativo >= 1.1 ? 'alto' : c.ingresoRelativo <= 0.9 ? 'bajo' : 'medio'}
                  {rubro === 'climatizacion' ? ` · calor ${c.calor >= 1.3 ? 'extremo' : c.calor >= 1.05 ? 'fuerte' : 'moderado'} · ${Math.round(c.penetracionAires * 100)}% de casas con aire` : ''}
                </span>
              </button>
            ))}
          </div>}
        </div>
      )}

      {paso === 3 && (
        <div className="tarjeta pila">
          <div className="fila" style={{ alignItems: 'flex-start', gap: 16 }}>
            <LogoEmpresa logo={config.logo} tam={84} />
            <label className="campo" style={{ flex: 1, minWidth: 220 }}>
              <span>Nombre de la empresa</span>
              <input type="text" value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} placeholder="Inventá un nombre" />
              <span className="muychico">Entre 2 y 40 letras. Tiene que ser inventado.</span>
            </label>
          </div>
          <div>
            <h3>Forma del logo</h3>
            <div className="fila" style={{ marginTop: 6 }}>
              {FORMAS.map((x) => (
                <button key={x} className={`opcion ${logo.forma === x ? 'activo' : ''}`} style={{ padding: 6 }} onClick={() => setLogo({ ...logo, forma: x })} aria-label={x}>
                  <LogoEmpresa logo={{ ...config.logo, forma: x }} tam={38} />
                </button>
              ))}
            </div>
          </div>
          <div className="grilla dos">
            <div>
              <h3>Color</h3>
              <div className="fila" style={{ marginTop: 6 }}>
                {COLORES.map((c) => (
                  <button key={c} aria-label={`Color ${c}`} onClick={() => setLogo({ ...logo, color: c })} style={{ width: 30, height: 30, borderRadius: 8, background: c, border: logo.color === c ? '3px solid var(--tinta)' : '1px solid var(--borde)', cursor: 'pointer' }} />
                ))}
              </div>
            </div>
            <div>
              <h3>Fondo</h3>
              <div className="fila" style={{ marginTop: 6 }}>
                {FONDOS.map((c) => (
                  <button key={c} aria-label={`Fondo ${c}`} onClick={() => setLogo({ ...logo, colorFondo: c })} style={{ width: 30, height: 30, borderRadius: 8, background: c, border: logo.colorFondo === c ? '3px solid var(--acento)' : '1px solid var(--borde)', cursor: 'pointer' }} />
                ))}
              </div>
            </div>
          </div>
          <div>
            <h3>Tipo de <Termino id="sociedad">sociedad</Termino></h3>
            <div className="opciones" style={{ marginTop: 8 }}>
              {dp.sociedades.map((s) => (
                <button key={s.id} className={`opcion ${sociedad === s.id ? 'activo' : ''}`} onClick={() => setSociedad(s.id)}>
                  <span className="t">{s.nombre}</span>
                  <span className="d">{s.descripcion}</span>
                  <span className="d">Alta: {formatoMoneda(s.costoAlta * 100 * p.mundo.paises[f.pais].indicePrecios, moneda)} · mantenimiento: {formatoMoneda(s.costoMensual * 100 * p.mundo.paises[f.pais].indicePrecios, moneda)}/mes · tarda {s.semanasAlta} {s.semanasAlta === 1 ? 'semana' : 'semanas'}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {paso === 4 && (
        <div className="grilla dos">
          <div className="tarjeta pila">
            <h2>La plata para arrancar</h2>
            <label className="campo">
              <span>Cuánto ponés de tus ahorros</span>
              <CampoMoneda valor={aporte} moneda={moneda} onCambio={(c) => setAporte(Math.min(c, f.caja))} etiqueta="Aporte" />
              <span className="muychico">Tenés {formatoMoneda(f.caja, moneda)}. Lo que no pongas te queda para vivir: tu costo de vida es de {formatoMoneda(costoDeVidaHoy(p), moneda)} por mes.</span>
            </label>
            <label className="campo">
              <span>Tu sueldo bruto como fundador (por mes)</span>
              <CampoMoneda valor={sueldo} moneda={moneda} onCambio={setSueldo} etiqueta="Sueldo" />
              <span className="muychico">Sale de la caja de la empresa. Si no te pagás, vivís de tus ahorros. Lo podés cambiar cuando quieras.</span>
            </label>
            <hr className="separador" />
            <Interruptor valor={conAmigos} onCambio={setConAmigos}>Pedirles plata a amigos y familia</Interruptor>
            {conAmigos && (
              <div className="pila">
                <label className="campo">
                  <span>Cuánto les pedís</span>
                  <CampoMoneda valor={montoAmigos} moneda={moneda} onCambio={setMontoAmigos} etiqueta="Monto amigos" />
                </label>
                <label className="campo">
                  <span>A cambio de qué parte de la empresa: {formatoPorcentaje(fraccionAmigos, 0)}</span>
                  <input type="range" min={0.02} max={0.4} step={0.01} value={fraccionAmigos} onChange={(e) => setFraccionAmigos(Number(e.target.value))} />
                </label>
                <p className="secundario muychico">Se convierten en socios. Si les va mal, la relación sufre. <Termino id="dilucion">¿Qué es la dilución?</Termino></p>
              </div>
            )}
            <hr className="separador" />
            <Interruptor valor={conPrestamo} onCambio={setConPrestamo}>Pedir un préstamo al banco</Interruptor>
            {conPrestamo && (
              <div className="pila">
                <label className="campo">
                  <span>Monto</span>
                  <CampoMoneda valor={montoPrestamo} moneda={moneda} onCambio={setMontoPrestamo} etiqueta="Monto préstamo" />
                </label>
                <label className="campo">
                  <span>Plazo</span>
                  <Segmentado opciones={[12, 24, 36, 48, 60].map((x) => ({ id: x, nombre: `${x} meses` }))} valor={plazo} onCambio={setPlazo} />
                </label>
                <p className="nota aviso chico">Una empresa sin historia solo consigue crédito con tu <Termino id="garantia">garantía personal</Termino>: si la empresa no paga, te lo cobran a vos.</p>
              </div>
            )}
          </div>
          <div className="tarjeta">
            <h2>Cómo quedaría</h2>
            {prevision && !prevision.ok && (
              <div className="nota peligro" style={{ margin: '8px 0' }}>
                {prevision.motivo}
                {prevision.fraccionMinimaAmigos != null && prevision.fraccionMinimaAmigos <= 0.4 && (
                  <div style={{ marginTop: 8 }}>
                    <button className="boton chico" onClick={() => setFraccionAmigos(prevision.fraccionMinimaAmigos!)}>
                      Ofrecerles el {formatoPorcentaje(prevision.fraccionMinimaAmigos, 0)}
                    </button>
                  </div>
                )}
                {prevision.montoMaximoPrestamo != null && prevision.montoMaximoPrestamo > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <button className="boton chico" onClick={() => setMontoPrestamo(prevision.montoMaximoPrestamo!)}>
                      Pedir {formatoMoneda(prevision.montoMaximoPrestamo, moneda)}
                    </button>
                  </div>
                )}
              </div>
            )}
            {prevision?.ok && prevision.aviso && <p className={`nota ${prevision.semanasDeCaja < 6 ? 'peligro' : 'aviso'}`}>{prevision.aviso}</p>}
            {prevision && prevision.pasos.length > 0 && (
              <ol className="pasos" style={{ paddingLeft: 20 }}>
                {prevision.pasos.map((x, i) => (
                  <li key={i} className="chico" style={{ margin: '4px 0' }}>{x}</li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}

      {paso === 5 && prevision && (
        <div className="tarjeta">
          <div className="fila" style={{ gap: 14 }}>
            <LogoEmpresa logo={config.logo} tam={64} />
            <div>
              <h2>{nombre}</h2>
              <p className="secundario">{r.nombre} · {dp.ciudades.find((c) => c.id === ciudad)?.nombre} · {segmento}</p>
            </div>
          </div>
          <hr className="separador" />
          {!prevision.ok && <p className="nota peligro">{prevision.motivo} Volvé al paso "Plata" para cambiarlo.</p>}
          {prevision.ok && prevision.aviso && <p className={`nota ${prevision.semanasDeCaja < 6 ? 'peligro' : 'aviso'}`}>{prevision.aviso}</p>}
          <ol className="pasos" style={{ paddingLeft: 20 }}>
            {prevision.pasos.map((x, i) => (
              <li key={i} style={{ margin: '4px 0' }}>{x}</li>
            ))}
          </ol>
          <p className="nota" style={{ marginTop: 12 }}>
            {rubro === 'marcaOnline'
              ? 'Después de fundar: esperá el primer lote (la gente se suma sola con los pedidos), y cuando llegue poné anuncios en "Marketing" y revisá tus precios. El tiempo avanza solo cuando tocás "+1 semana".'
              : fabrica
                ? 'Después de fundar: mientras termina la obra, mirá la "Planta" (turnos, control de calidad, insumos) y sumá vendedores en "Equipo" si querés más pedidos. La gente de la línea se contrata sola. El tiempo avanza solo cuando tocás "+1 semana".'
              : 'Después de fundar: contratá gente en "Equipo", poné presupuesto en "Marketing" y revisá tus precios. El tiempo avanza solo cuando tocás "+1 semana".'}
          </p>
        </div>
      )}

      <div className="botonera">
        <button className="boton" disabled={paso === 0} onClick={() => setPaso(paso - 1)}>Atrás</button>
        {paso < PASOS.length - 1 ? (
          <button className="boton primario" disabled={!puedeSeguir} onClick={() => setPaso(paso + 1)}>Siguiente</button>
        ) : (
          <button className="boton primario grande" disabled={!prevision?.ok} onClick={fundar}>Fundar {nombre || 'la empresa'}</button>
        )}
      </div>
    </div>
  );
}
