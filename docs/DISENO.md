# Capitalist — prompt para Claude Code

## Qué quiero

Quiero que construyas **Capitalist**: un simulador de negocios realista para un jugador, que se juega en el navegador (compu y celular) y está todo en español.

Arrancás como una persona con poca plata y una idea. Fundás una empresa del rubro que quieras, la hacés crecer, levantás inversión ronda por ronda y, si te va bien, salís a bolsa. Con la fortuna que armás comprás otras empresas, invertís y competís en un ranking de los 100 más ricos del juego.

Lo más importante: cada tipo de negocio tiene que sentirse distinto de verdad. Escalar una empresa de aires acondicionados no se parece en nada a escalar una de software: cambian las decisiones, las pantallas, la forma de poner precios, los costos, los riesgos, los números que importan y cómo se valúa la empresa. No quiero un sistema genérico donde todos los rubros tienen los mismos campos ("tipo", "precio") con otros números.

El ciclo de juego:

1. Mirás cómo está tu empresa, con los números que importan en tu rubro.
2. Decidís: precios, equipo, producto, marketing, expansión y plata.
3. Avanzás el tiempo y ves las consecuencias.
4. Respondés a oportunidades y problemas: inversores, ofertas de compra, crisis, competidores.
5. Con los años pasás de manejar una empresa a manejar un imperio: varias empresas, inversiones y tu lugar en el ranking.

El tono es realista y serio, como un simulador de estrategia económica: el drama sale de los números y de las decisiones, no de chistes. No hay final obligatorio: el juego sigue para siempre, con metas y logros opcionales (primera venta, primera ronda, primer millón, salir a bolsa, entrar al top 100, llegar al número 1).

## Cómo quiero que trabajes

Es un proyecto grande y yo no sé programar: construilo por fases, explicame todo en simple y no avances de fase sin que yo pruebe la anterior.

- **Antes de programar (Fase 0)**: guardá este documento entero en `docs/DISENO.md`, proponé la arquitectura y la lista completa de rubros con su ficha de parámetros, preguntame lo que no esté claro y esperá mi OK.
- **Memoria del proyecto**: creá un `CLAUDE.md` corto (menos de 200 líneas) con el resumen del juego, las reglas más importantes de este documento, la fase actual y la instrucción de leer `docs/DISENO.md` antes de empezar cada fase. No copies el diseño entero ahí: es largo y cargaría demasiado en cada sesión.
- **Registro**: llevá `docs/PROGRESO.md` con lo hecho, lo que falta y cada decisión importante con su motivo. Actualizá ese archivo y el `CLAUDE.md` al cerrar cada fase.
- **Hablame simple**: no sé programar. Evitá tecnicismos; las decisiones técnicas tomalas vos y contame en una línea por qué.
- **Instalaciones**: si necesito instalar algo (por ejemplo Node.js), decime exactamente qué, desde dónde y cómo, paso a paso, para Windows y para Mac.
- **Al cerrar cada fase**: decime cómo abrir el juego, qué probar (una lista corta) y qué viene después.
- **Versiones**: usá git y guardá una versión (commit) al terminar cada parte, así si algo se rompe volvemos atrás.
- **Probá antes de entregarme**: tests automáticos del motor y bots que jueguen solos partidas de 30 años o más, para encontrar errores, trampas (plata infinita, estrategias que siempre ganan) y números que no cierran.
- **Si algo no se puede**: si una parte de este documento es imposible o carísima de hacer, decímelo y proponé una alternativa en vez de inventar.
- **Mejor terminado que empezado**: prefiero una fase completa y pulida a diez a medias.

## Principios de diseño

Estas reglas mandan sobre cualquier otra parte del documento.

1. **Realismo con causas**: cada número sale de algo que se pueda explicar (demanda, precio, competencia, capacidad, costos, economía). Nada de multiplicadores mágicos.
2. **Cada rubro es distinto**: pantallas, decisiones, precios, costos, riesgos, métricas y forma de crecer propias (ver Rubros).
3. **Toda decisión tiene un costo**: ninguna opción gana siempre. Crecer rápido quema caja; levantar plata te diluye y te suma jefes; ser rentable te hace más lento; la deuda es barata hasta que suben las tasas.
4. **Todo se entiende**: cada término se explica al tocarlo (dilución, ARR, EBITDA, runway, preferencia de liquidación…) y cada número importante tiene un "¿de dónde sale?" con su cuenta. Jugar tiene que enseñar cómo funcionan los negocios de verdad.
5. **Se puede perder**: quebrar, quedarte sin caja, perder el control y que el directorio te eche de tu propia empresa, o que una crisis te borre media fortuna. Quebrar una empresa no termina la partida: perdés lo que pusiste (y lo que garantizaste con tu plata), tu reputación queda golpeada y podés volver a empezar.
6. **La plata de la empresa no es tuya**: tu patrimonio personal y la caja de cada empresa están separados, como en la vida real.
7. **Datos separados del código**: rubros, países, épocas, tecnologías, eventos, inversores y magnates viven en archivos de datos, para agregar más sin tocar el motor.
8. **Partidas reproducibles**: con la misma semilla, la misma partida. Sirve para probar y balancear.
9. **Un solo modo, realista**: sin niveles de dificultad. La dificultad sale de la época y del trasfondo del fundador que elegís.

## Arranque: época, fundador y turnos

Cada partida empieza eligiendo la época y quién sos; esas dos elecciones definen qué tan difícil es el camino.

**Época**

- Elegís el año de inicio entre 5 o 6 épocas con sentido (por ejemplo 1980, 1995, 2008 y el presente).
- La época define la tecnología disponible: no hay apps de celular antes de los smartphones, ni software en la nube en 1985, ni IA generativa antes de los años 2020.
- También define qué rubros existen, los precios, los sueldos, las valuaciones y el clima económico de ese momento.
- Con los años aparecen tecnologías que abren rubros nuevos y matan otros (como pasó con los videoclubes o los rollos de fotos).
- Al empezar elegís **historia aproximada** (los grandes ciclos ocurren más o menos cuando ocurrieron, como la burbuja puntocom o la crisis de 2008) o **economía aleatoria** (ciclos generados por el juego).
- Los montos se muestran en la moneda de la época, con inflación; el ranking y los gráficos se pueden ver también en dólares de hoy para comparar.

**Fundador**

- Nombre, edad, país de origen y trasfondo.
- Trasfondos de ejemplo: dejaste la facultad, ex empleado de una gran tecnológica, técnico con oficio, heredero de familia rica, emprendedor que ya fundió una empresa, vendedor de toda la vida, investigador universitario.
- El trasfondo define plata inicial y deudas, habilidades (técnica, ventas, gestión, finanzas, liderazgo, conocimiento de cada rubro), contactos (inversores, proveedores, talento) y reputación.
- Las habilidades mejoran con la experiencia, los años en un rubro, cursos y mentores.

**Socios**

- Podés fundar solo o con cofundadores, cada uno con sus habilidades.
- Se reparten las acciones con vesting de 4 años y 1 año de cliff (el juego lo explica).
- Un socio puede pelearse con vos, irse o vender su parte.

**Turnos**

- El juego es por turnos: tomás tus decisiones y avanzás cuando querés.
- Botones para avanzar 1 semana, 1 mes o 1 trimestre; por dentro, la simulación corre semana a semana.
- Cada mes cierra el estado de resultados y la caja; cada trimestre, los reportes (y los resultados ante la bolsa si cotizás); cada año, el balance y los impuestos.
- El avance se frena solo si pasa algo que exige una decisión: un term sheet que vence, una oferta de compra, una crisis de caja.

## Crear una empresa

Crear una empresa es un asistente de varios pasos, y cada elección cambia los números y las opciones que vienen después.

1. **Rubro**: elegís familia, rubro y nicho. Ejemplo: Servicios para el hogar → Climatización → Instalación y service de aires acondicionados residenciales. Solo aparecen los rubros que existen en la época.
2. **Modelo de negocio**: solo los que tienen sentido para ese rubro: venta única, suscripción, versión gratis con planes pagos, cobro por uso, comisión de marketplace, publicidad, licencias, franquicias, alquiler, hardware más suscripción, contratos con empresas o con el Estado.
3. **Cliente**: consumidores, pymes, grandes empresas o gobierno. Cambia el ciclo de venta, el ticket y los canales.
4. **Posicionamiento**: barato, intermedio o premium.
5. **País y ciudad** donde arrancás.
6. **Nombre y logo**, con un generador simple de logos hecho con formas y colores.
7. **Estructura legal y capital inicial**: tipo de sociedad (cada una con costos y consecuencias; por ejemplo, muchos fondos de EE. UU. piden una sociedad allá para invertir), cuánto ponés vos, cuánto tus socios y si arrancás con un préstamo.

Podés tener varias empresas a la vez y fundar otra cuando quieras. Si el rubro es mala idea para ese país o esa época, el juego no te lo prohíbe: te muestra datos del mercado para que decidas informado, y lo descubrís jugando.

## Rubros: cada negocio escala distinto

Este es el corazón del juego: cada rubro tiene su propia economía, sus propias decisiones y su propia forma de crecer.

**Ficha de cada rubro.** Cada rubro se define en un archivo de datos con:

- Margen bruto típico y costo variable por unidad vendida.
- Costos fijos y tamaño mínimo para operar.
- Inversión inicial (local, planta, equipos, desarrollo) y tiempo hasta la primera venta.
- Capital de trabajo: stock, días que tardás en cobrar y días que tardás en pagar.
- Capacidad y cuello de botella (técnicos, mesas, servidores, máquinas, camiones, médicos).
- Estacionalidad.
- Licencias y regulación por país, y cuánto tardan en salir.
- Efecto red y economías de escala.
- Barreras de entrada y competencia típica.
- Ciclo de venta: compra por impulso o meses de negociación.
- Canales de venta y marketing posibles, con su costo por cliente.
- Sensibilidad al precio por segmento.
- Tamaño del mercado por país y época.
- Sensibilidad a la economía, a las tasas, al tipo de cambio y a las modas.
- Cómo se valúa: múltiplo de ventas, de ingresos recurrentes o de EBITDA, por activos o por proyectos en desarrollo.
- Caminos para escalar.
- Eventos y riesgos propios.
- Métricas propias en el panel y una pantalla de operaciones propia.

**Mínimo esperado:** 12 familias y 40 rubros. Cada familia con al menos 5 decisiones propias, 3 métricas propias, 5 eventos propios y su camino de escala. Los rubros de una familia comparten mecánicas, pero no números.

Ejemplos del nivel de detalle que quiero:

**Software para empresas (SaaS)**

- **Precios**: planes por niveles, por usuario o por uso; descuento por pago anual; prueba gratis o versión gratuita; contratos grandes negociados uno por uno.
- **Métricas**: ingresos recurrentes mensuales y anuales (MRR y ARR), crecimiento, cancelaciones (churn), retención neta, costo de conseguir un cliente (CAC), valor de cada cliente en el tiempo (LTV), meses para recuperar el CAC.
- **Decisiones propias**: qué funciones construir, velocidad contra calidad del código, infraestructura (el costo de servidores crece con el uso), certificaciones de seguridad para venderle a grandes empresas, vendedores contra crecer por el producto, soporte.
- **Cómo escala**: atender un cliente más casi no cuesta, pero conseguirlo sí. Venderle a empresas grandes pide vendedores, certificaciones y meses de negociación.
- **Riesgos**: un gigante lanza lo mismo gratis, se cae el servicio, un hackeo filtra datos, un solo cliente es el 40% de tus ingresos.
- **Valuación**: múltiplo de los ingresos recurrentes, que sube con el crecimiento y la retención y se mueve mucho con el humor del mercado.

**Instalación y service de aires acondicionados**

- **Precios**: presupuesto por instalación (equipo, mano de obra y materiales), visita técnica, hora de trabajo, contrato de mantenimiento mensual o anual, garantía extendida.
- **Métricas**: técnicos activos, instalaciones por técnico por día, ticket promedio, porcentaje de presupuestos aceptados, porcentaje de ingresos por contratos, reclamos de garantía, reseñas.
- **Decisiones propias**: contratar y capacitar técnicos (el verdadero cuello de botella), comprar o alquilar camionetas, stock de equipos que comprás a fabricantes o importadores, zonas que cubrís, alianzas con constructoras e inmobiliarias, marketing local.
- **Cómo escala**: lento y con gente. Abrís sucursales en otras ciudades, franquiciás la marca o comprás competidores chicos y los juntás. Con tamaño podés importar o fabricar tus propios equipos, que es entrar en otro rubro.
- **Estacionalidad**: picos en las olas de calor y valle en invierno; hay que aguantar la temporada baja, por ejemplo sumando calefacción.
- **Riesgos**: técnicos que se van y se llevan clientes, accidentes de trabajo, cambios en las normas de gases refrigerantes, una suba del dólar que encarece los equipos importados.
- **Valuación**: múltiplo de EBITDA bajo o medio, más alto si buena parte del ingreso viene de contratos.

**Restaurantes**

- **Precios**: carta por plato, menú del día y combos; las apps de delivery se quedan con una comisión.
- **Métricas**: costo de la comida como porcentaje del precio, costo de personal, cubiertos por día, ticket promedio, rotación de mesas, reseñas.
- **Decisiones propias**: menú, proveedores, ubicación y alquiler, horarios, personal por turno, delivery sí o no.
- **Cómo escala**: de a un local (obra, permisos, alquiler), cocina central, franquicias, locales solo de delivery, productos en supermercados.
- **Riesgos**: inspección sanitaria, una mala reseña que se viraliza, suba de alimentos o del alquiler, rotación de personal.
- **Valuación**: múltiplo de EBITDA por local; una marca que franquicia bien vale más.

**Fábrica (por ejemplo, de aires acondicionados)**

- Planta con capacidad máxima: el costo por unidad baja cuanto más la usás.
- Materias primas con precios que suben y bajan (cobre, acero, aluminio), aranceles y componentes importados.
- Distribuidores y grandes cadenas que se quedan con margen y te pagan a 90 días.
- Certificaciones de eficiencia por país, garantías y retiros de producto.
- Escala con inversión pesada: ampliar la planta tarda años y se paga con deuda o con acciones.

**Biotecnología**

- Candidatos a medicamento que pasan por ensayos clínicos en fases I, II y III, cada una más cara y con su probabilidad de fallar.
- Años sin ingresos y mucha plata quemada: la valuación depende de los proyectos en desarrollo, no de las ventas.
- Aprobación regulatoria por país, patentes que vencen y acuerdos de licencia con farmacéuticas grandes.
- Puede salir a bolsa sin haber vendido nada; un resultado de ensayo multiplica o destruye la empresa en un día.

**Otras familias a cubrir**

| Familia | Qué la hace distinta |
| --- | --- |
| Comercio electrónico y marcas propias | Anuncios cada vez más caros, devoluciones, logística, stock |
| Comercio físico | Ubicación, alquiler, gente que pasa por la puerta, mermas |
| Hardware y electrónica | Costo de componentes, mínimos de fabricación, meses de demora, stock que envejece |
| Marketplaces y plataformas | Dos lados (oferta y demanda), comisión, efecto red ciudad por ciudad, subsidios para arrancar |
| Fintech y bancos | Licencias, capital mínimo exigido, morosidad, fraude, tasas de interés |
| Inmobiliaria y construcción | Deuda, tasas, permisos, preventa, ciclos largos |
| Energía (solar, baterías, petróleo) | Proyectos enormes financiados con deuda, precio de la energía, subsidios |
| Logística y transporte | Flota, combustible, densidad de rutas, uso de la capacidad |
| Medios, entretenimiento y videojuegos | Éxitos impredecibles, desarrollo largo, propiedad intelectual |
| Consultoras y agencias | Crecen con gente, horas facturables, márgenes acotados |
| Salud (clínicas y laboratorios) | Profesionales escasos, regulación, seguros de salud |
| Educación | Año lectivo, reputación, regulación |
| Turismo y hotelería | Temporadas, ocupación, tipo de cambio |
| Agro y alimentos | Clima, cosechas, precios internacionales, exportación |
| Automotriz y vehículos eléctricos | Plantas gigantes, red de concesionarios, normas de seguridad |
| Telecomunicaciones | Infraestructura cara, licencias, clientes que pagan mes a mes |
| Inteligencia artificial | Costo de cómputo enorme, talento carísimo, modas del mercado (solo en épocas recientes) |
| Minería y materias primas | Precios globales, permisos ambientales, inversión gigante |

Los modelos de negocio se combinan con el rubro: un software puede cobrarse por suscripción o por licencia, un restaurante puede ser propio o franquiciado y una fábrica puede venderle a distribuidores o directo al público.

## Mercado y operación

Todas las empresas comparten un motor de mercado y de gestión; cada rubro le cambia los números y las opciones.

**Demanda y precios**

- Cada rubro tiene un mercado por país con tamaño, crecimiento y segmentos (barato, intermedio y premium).
- La demanda depende del precio frente al valor percibido, la calidad, la marca, el alcance de la distribución, el marketing, las recomendaciones, el efecto red, la estacionalidad y la economía.
- El marketing rinde cada vez menos: duplicar el gasto no duplica las ventas.
- La sensibilidad al precio es propia de cada rubro y segmento: subir precios puede aumentar la ganancia o hundir las ventas.

**Competencia**

- Competidores simulados en cada rubro y país, con estrategias distintas: el barato, el premium, el que copia y el que quema plata de inversores para quedarse con el mercado.
- Reaccionan a lo que hacés: bajan precios, te copian, te sacan empleados, se fusionan o quiebran.
- La participación de mercado de cada uno se ve y cambia.

**Equipo (mixto)**

- Los cargos clave se contratan uno por uno: gerente general si delegás, director de tecnología, de finanzas, de operaciones, comercial, de marketing y gerentes por país. Cada uno con nombre, edad, habilidades, sueldo, acciones u opciones, ambición, lealtad y trayectoria.
- Pueden renunciar, pedir aumento, recibir ofertas de la competencia o equivocarse.
- El resto se maneja por áreas: cantidad de gente, sueldo promedio, productividad, moral y rotación. Contratar tarda y capacitar cuesta.
- Las áreas dependen del rubro: un restaurante tiene cocina y salón; una fábrica, producción y calidad; un software, ingeniería y atención a clientes.
- Pool de opciones sobre acciones para atraer talento (diluye a los accionistas).
- Despedir cuesta: indemnizaciones según el país, moral y reputación.
- Los sueldos dependen del país, la época y qué tan escaso es el perfil.

**Finanzas**

- Estado de resultados, balance y flujo de caja cada mes, explicados en simple.
- Caja, gasto neto mensual (burn) y meses de vida (runway) siempre a la vista.
- Impuestos según el país, cuentas por cobrar y por pagar, préstamos e intereses.
- Se puede ganar en papel y quedarse sin caja: el capital de trabajo importa.

**Marketing y ventas**

- Canales según el rubro y la época: boca en boca, buscadores y redes, televisión y radio, vía pública, vendedores, distribuidores, ferias, alianzas.
- Cada canal con su costo por cliente, su techo y su demora en dar resultados.

**Lugar de trabajo**

- Del garaje al coworking, la oficina, varios pisos y la sede propia; o locales, depósitos, talleres y plantas según el rubro.
- Cada lugar tiene costo, capacidad y efecto en la moral y la imagen.

## Financiamiento: de la plata propia a la Serie D

Levantar plata tiene que ser tan realista como en la vida real: cada peso que entra se paga con acciones, con control o con deuda.

**Fuentes**

- Plata propia y crecer con lo que ganás (bootstrapping).
- Amigos y familia.
- Préstamos bancarios, con garantía y tasa según tu historial, el país y la época, y deuda para startups (venture debt).
- Subsidios, concursos y aceleradoras: plata y contactos a cambio de un porcentaje.
- Crowdfunding de preventa o de acciones.
- Inversores ángeles.
- Fondos de capital de riesgo: pre-seed, seed, Serie A, B, C, D y más, con rondas puente, extensiones y rondas a menor valuación.
- Fondos de crecimiento y private equity, que también compran empresas maduras.

**Instrumentos**: SAFE (con tope de valuación y descuento) y notas convertibles en las primeras etapas; rondas con precio por acción después.

**Cómo se levanta una ronda**

1. Armás tu presentación con los números reales de tu empresa.
2. Contactás inversores según tu red y tu reputación; los fondos top solo atienden a quien llega recomendado o con números muy buenos.
3. En las reuniones te preguntan por las métricas que importan en tu rubro: crecimiento de ingresos recurrentes en software, resultados de fase II en biotecnología, EBITDA por local en restaurantes.
4. Due diligence: revisan tus números y, si escondiste problemas, aparecen.
5. Recibís term sheets o rechazos con su motivo; comparás y negociás.
6. Al cerrar entra la plata, cambia la tabla de accionistas y entran directores nuevos.

**El term sheet, negociable punto por punto**

- Monto, valuación antes y después de la plata (pre-money y post-money) y dilución resultante.
- Ampliación del pool de opciones antes o después de la ronda (cambia quién se diluye).
- Preferencia de liquidación: 1x, 2x, participativa o no.
- Asientos en el directorio, derechos de veto, derecho a invertir en rondas futuras (pro-rata), protección ante rondas a menor valuación, obligación de acompañar una venta (drag-along) y vesting de los fundadores.

**Inversores con personalidad**: fondos inventados grandes y chicos, especializados por rubro y etapa, pacientes o apurados por resultados, que ayudan con contactos y contrataciones o que molestan. Su reputación pesa en tus rondas siguientes.

**Control**

- La tabla de accionistas (cap table) siempre visible: quién tiene qué porcentaje y cuántos votos.
- Simulador de cuánto cobra cada uno si vendés la empresa a cierto precio, respetando las preferencias de liquidación (waterfall).
- El directorio vota las decisiones grandes; si perdés la mayoría, te pueden echar de gerente general.
- Las valuaciones salen de las métricas de tu rubro, del clima del mercado (hay épocas de euforia por ciertos rubros y épocas de sequía) y de cuántos inversores compiten por entrar.

**Rangos orientativos para calibrar (época actual, en dólares)**

| Etapa | Monto típico | Cedés aprox. | Qué miran los inversores |
| --- | --- | --- | --- |
| Pre-seed | 0,25 a 1,5 millones | 10 a 15% | Equipo, idea, primeros usuarios |
| Seed | 1 a 5 millones | 15 a 25% | Producto funcionando y señales de demanda |
| Serie A | 5 a 20 millones | 15 a 25% | Ingresos que crecen y un modelo que se repite |
| Serie B | 15 a 60 millones | 10 a 20% | Escalar lo que ya funciona |
| Serie C | 40 a 150 millones | 10 a 15% | Nuevos mercados y camino a ganancias |
| Serie D o más | más de 100 millones | 5 a 15% | Preparar la salida a bolsa o una venta |

Son valores aproximados: tienen que cambiar con el rubro (biotecnología y hardware necesitan más plata), el país, la época y el clima del mercado.

## Salir a bolsa

Salir a bolsa es una meta enorme y cambia el juego: desde ese día tu fortuna se mueve con el precio de la acción.

**Antes de salir**

- Requisitos: tamaño mínimo, crecimiento o ganancias, balances auditados, un director de finanzas con experiencia, directores independientes y controles internos. Prepararse lleva meses y cuesta plata.
- Elegís la bolsa (local o internacional: más plata y más exigencias), los bancos que colocan las acciones (cobran comisión) y qué porcentaje de la empresa vendés.
- Gira con inversores (roadshow): según el interés se fija el precio.
- Alternativas: listado directo o fusión con una empresa vacía que ya cotiza (SPAC), cada una con ventajas y riesgos, y solo en las épocas en que existieron.

**El día de la salida**

- El precio puede saltar o caer el primer día.
- Período de bloqueo (lock-up): vos y los inversores no pueden vender durante unos 6 meses.

**Después**

- El precio se mueve cada semana según los resultados frente a lo esperado, las proyecciones que das (guidance), las noticias, el clima del mercado y algo de ruido.
- Resultados cada trimestre: los analistas esperan números y, si no llegás, la acción cae aunque hayas crecido.
- Herramientas: dividendos, recompra de acciones, emisión de acciones nuevas, splits y acciones con más votos para los fundadores, para no perder el control.
- Inversores activistas pueden comprar acciones y presionar para cambiar cosas.
- Si la empresa se hunde, la pueden sacar de la bolsa.

**La bolsa del juego**: todas las empresas públicas del mundo del juego cotizan, con precio, gráficos e índices por país y por sector. Podés comprar y vender sus acciones (ver Patrimonio).

## Patrimonio personal, inversiones y lujos

Tu patrimonio es lo que te ubica en el ranking, y vive separado de la caja de tus empresas.

**Cómo sacás plata de tus empresas**

- Sueldo, dividendos, venta de acciones (en una ronda, a otro inversor, en la bolsa o al vender la empresa) y préstamos con tus acciones como garantía.
- Vender acciones siendo fundador tiene reglas (ventanas y avisos) y el mercado lo lee como mala señal; vender mucho de golpe hunde el precio.
- Cada movimiento paga impuestos según el país.

**En papel y en el bolsillo**

- Patrimonio neto = tus acciones a su valuación + inversiones + bienes + caja − deudas.
- El juego muestra aparte cuánto de eso es plata disponible de verdad.

**Inversiones**

- Acciones de cualquier empresa pública del juego.
- Ser inversor ángel en startups simuladas: evolucionan solas, pueden volverse gigantes o cerrar, y te invitan a sus rondas.
- Tu propio fondo de capital de riesgo: levantás plata de terceros, cobrás una comisión anual y una parte de las ganancias (carry), y tu reputación como inversor sube o baja.
- Bonos, plazos fijos, inmuebles para alquilar y oro.
- Pymes y empresas privadas, enteras o en parte (ver Comprar y vender empresas).

**Holding**

- Podés controlar varias empresas a la vez. A cada una le ponés un gerente general (un personaje con habilidades) y le fijás objetivos, presupuesto y nivel de riesgo; la calidad de ese gerente importa.
- Una pantalla de holding muestra todas tus empresas, cuánto valen y tu porcentaje en cada una.
- Podés vender una empresa y fundar otra con más plata, contactos y reputación.

**Lujos**

- Casas, autos, yates, aviones privados, arte, relojes, islas y equipos deportivos inventados.
- Suman al patrimonio, pero la mayoría pierde valor y tiene costo de mantenimiento; algunos se valorizan.
- Cambian tu imagen pública y abren puertas (contactos, eventos, prestigio), y también pueden traerte críticas.

## Comprar y vender empresas

Cualquier empresa del juego se puede comprar, desde un taller de barrio hasta la de uno de los 100 más ricos, pero nunca alcanza con pagar el precio.

**Mercado de empresas**

- Buscador de empresas privadas y públicas, con filtros por rubro, país, tamaño, crecimiento, rentabilidad y precio.
- Ficha de cada una: números, dueños, deuda, gente clave y valuación estimada.

**Compra amistosa**

- Negociás con los dueños o el directorio el precio (con una prima sobre lo que vale hoy), la forma de pago (efectivo, acciones tuyas o deuda) y pagos atados a resultados futuros (earn-out).
- Due diligence: podés descubrir problemas escondidos, como deudas, juicios o clientes a punto de irse. Saltearla es más rápido y más riesgoso.

**Compra hostil (solo empresas que cotizan)**

- Comprás acciones en la bolsa (pasado cierto porcentaje tenés que avisar), lanzás una oferta a todos los accionistas o peleás por los votos en la asamblea.
- Hay defensas: acciones con más votos para los fundadores (si el dueño controla los votos, sin su acuerdo no se puede), píldoras venenosas o buscar otro comprador amigo.

**Cómo se paga**

- Con caja, con deuda (compra apalancada: la empresa comprada paga la deuda y, si le va mal, te arrastra), con acciones propias o en sociedad con otros inversores.

**Después de comprar**

- Integrás (ahorrás costos y sumás clientes, a riesgo de choque de culturas, renuncias y despidos) o la dejás independiente dentro de tu holding.
- Fusiones: dos empresas se unen en una nueva.

**Que te compren a vos**

- Recibís ofertas de magnates y empresas: compra total, parcial o solo del equipo. Si cotizás, te pueden intentar comprar de forma hostil.
- Vender puede ser la mejor jugada: la plata pasa a tu patrimonio después de las preferencias de liquidación y los impuestos.

## Ranking de los 100 más ricos

El ranking es la tabla de posiciones del juego: 100 magnates inventados que juegan con las mismas reglas que vos, y entrás cuando tu patrimonio alcanza.

**La lista**

- Posición, cambio desde el mes anterior (con flecha), nombre, edad, país, patrimonio, fuente principal (empresa y porcentaje) y rubro.
- Se actualiza cada mes con los precios de las acciones y las valuaciones.
- Vos aparecés resaltado y ves cuánto te falta para el puesto siguiente; antes de entrar, ves cuánto te falta para el puesto 100.
- Filtros por país y rubro, y un gráfico de cómo evolucionó cada fortuna.

**Ficha de cada magnate**

- Biografía, empresas que controla y su porcentaje, inversiones, bienes, personalidad (visionario, tiburón, conservador, apostador, constructor de imperios), relación con vos e historial.
- Desde la ficha podés invertir en sus empresas, ofrecerle comprar su empresa o su parte, intentar una compra hostil si cotiza, proponerle una sociedad o una fusión, o venderle algo tuyo.

**Magnates vivos**

- Todos los personajes y empresas son inventados: ningún nombre real.
- Fundan, compran, venden, invierten, compiten en tu rubro, te sacan gente y te ofrecen comprarte. También quiebran, se retiran, mueren y dejan herederos, y aparecen fortunas nuevas.
- Se simulan con menos detalle que vos (cada mes y con grandes números), pero con coherencia: su patrimonio sale de empresas que existen en el mundo del juego.
- El ranking inicial tiene sentido para la época: en 1980 dominan industria, petróleo y comercio; hoy, tecnología.

## Mundo: países, economía, épocas y eventos

El mundo cambia solo: países distintos, ciclos económicos, tecnologías nuevas y eventos que obligan a decidir.

**Países**

- Unos 20 países reales con datos aproximados, de todos los continentes y con varios de Latinoamérica. Arrancás en uno y te expandís.
- Cada país tiene tamaño de mercado por rubro, poder adquisitivo, sueldos, impuestos (ganancias, IVA, cargas sociales), facilidad para hacer negocios, regulación por rubro, moneda, tipo de cambio, inflación, tasas de interés, acceso a inversores (hay muchos más en EE. UU.) y riesgo político.
- Expandirte cuesta: abrir una sociedad local, contratar gente del lugar, adaptar el producto, sacar licencias y competir con los locales.
- El tipo de cambio importa: podés vender en una moneda y pagar en otra.

**Economía**

- Ciclos de crecimiento, enfriamiento, recesión y recuperación, que mueven la demanda, las valuaciones, el crédito y el ánimo de los inversores.
- Tasas de interés que suben y bajan: con tasas altas, la deuda pesa y caen las valuaciones de las empresas que todavía no ganan plata.
- Burbujas por rubro que se inflan y explotan.
- Los grandes ciclos siguen la historia aproximada o son aleatorios, según lo que elegiste al empezar.

**Tecnologías por época**

- Un árbol de tecnologías que van apareciendo (internet comercial, celulares, smartphones, nube, redes sociales, autos eléctricos, IA generativa…), que abren rubros nuevos y cambian costos y canales de los que ya existen.
- Tu empresa también puede investigar e innovar dentro de su rubro.

**Eventos**

- De rubro: ola de calor (aires acondicionados), caída de servidores (software), inspección sanitaria (restaurantes), resultado de un ensayo (biotecnología), suba de materias primas (fábricas).
- De empresa: renuncia un ejecutivo clave, se va un cliente grande, conflicto entre socios, hackeo, falla de producto.
- Del mundo: crisis, devaluaciones, cambios de regulación, una tecnología nueva que vuelve viejo tu producto.
- Cada evento ofrece opciones con consecuencias distintas y casi nunca es pura suerte. Solo ocurren si tienen sentido para tu situación (sin sistemas propios, no hay hackeo).

**Noticias**: un diario del juego con titulares sobre vos, tus competidores, los magnates y la economía. Sirve para enterarte de oportunidades, como una empresa en problemas que podés comprar o un rubro que se puso de moda.

## Vida del fundador, filantropía y legado

Tu personaje es una persona, no una cuenta bancaria: se cansa, envejece y deja algo atrás.

**Vida del fundador**

- Estrés y energía: trabajar de más rinde a corto plazo y se paga después, con malas decisiones, problemas de salud o un agotamiento que te saca semanas del juego.
- La salud mejora o empeora con tu ritmo, tu edad y lo que hacés.
- Reputación pública: sube con éxitos y buenas acciones, baja con escándalos, despidos masivos o fracasos. Pesa ante inversores, clientes, empleados y prensa.
- Decisiones personales (cómo tratás a tu equipo, lo que decís en público, gastos exagerados) con consecuencias en tus empresas.
- El tiempo es un recurso: no podés estar en todo, y delegar bien es parte del juego.

**Filantropía**

- Donaciones y una fundación propia con causas (educación, salud, ciencia, ambiente, emprendedores).
- Bajan tu patrimonio, pero suben tu reputación y tu legado; en algunos países tienen beneficios impositivos.

**Legado**

- Tu personaje envejece: podés retirarte, poner sucesores en tus empresas y planear la herencia.
- Una vida familiar simple (pareja e hijos como eventos de vida) para que existan herederos; si no tenés, elegís un sucesor.
- Cuando tu personaje se retira o muere, seguís jugando con el heredero o sucesor, que recibe el patrimonio menos los impuestos a la herencia del país.
- Puntaje de legado: patrimonio, empresas fundadas, empleos creados, filantropía y reputación, para comparar generaciones.

## Cómo se ve: la oficina que crece

Paneles claros para decidir y, arriba, una escena 2D de tu negocio que crece y cambia según el rubro.

**La escena del negocio**

- Una vista 2D de tu empresa que cambia con su tamaño: del garaje o la pieza al coworking, la oficina, varios pisos y la sede propia.
- Cambia según el rubro: escritorios y pantallas en un software; el taller con camionetas que entran y salen en los aires acondicionados; el salón y la cocina en un restaurante; la línea de producción en una fábrica.
- Refleja lo que pasa: más gente cuando contratás, lugares vacíos si hay renuncias, movimiento según las ventas, luces apagadas en temporada baja.
- Con varias sucursales o empresas, un mapa simple con tus ubicaciones.
- El arte se dibuja con código (SVG o canvas) en un estilo simple y prolijo, armado para poder cambiarlo después por mejores dibujos sin tocar la lógica.

**Paneles**

- Al lado o debajo de la escena, los números que importan en tu rubro, con gráficos de ingresos, caja, valuación, precio de la acción y patrimonio.
- Diseño limpio y moderno; colores con significado (verde bien, rojo alerta) sin exagerar.

**Pantallas principales**

- Inicio y partidas guardadas
- Nueva partida (época y fundador)
- Crear empresa
- Mi empresa (escena y panel del rubro)
- Operaciones (propia de cada rubro)
- Equipo
- Marketing y ventas
- Finanzas
- Financiamiento (inversores, term sheets, tabla de accionistas)
- Bolsa
- Mi patrimonio (inversiones, holding, lujos)
- Mercado de empresas
- Ranking y fichas de magnates
- Noticias y eventos
- Mapa de países
- Vida, fundación y legado
- Ajustes y guardado

**Además**

- Se juega bien en celular y en compu: las pantallas se acomodan al tamaño.
- Tutorial guiado en la primera partida y glosario de términos.
- Todo en español.

## Parte técnica

Es un juego web que corre entero en el navegador, sin servidor, con el motor de simulación separado de la interfaz.

- **Herramientas**: elegilas vos (por ejemplo TypeScript con React y Vite), priorizando lo estable y conocido, y explicame la elección en una línea.
- **Motor aparte**: toda la simulación vive en código separado de las pantallas, con tests automáticos.
- **Azar con semilla**: un generador de números aleatorios con semilla, para repetir partidas.
- **Datos en archivos**: rubros, familias, países, épocas, tecnologías, eventos, inversores, magnates y nombres van en archivos de datos, así se suman rubros sin reprogramar el motor.
- **Guardado**: automático en el navegador, partidas con nombre y exportar o importar la partida a un archivo, para pasarla de la compu al celular.
- **Partidas viejas**: si el juego cambia, las partidas guardadas tienen que seguir abriendo, o avisar claramente si no se puede.
- **Rendimiento**: con 100 magnates y cientos de empresas, avanzar un trimestre tiene que tardar menos de 2 segundos. Lo que no es tuyo se simula con menos detalle.
- **Sin costos**: sin cuentas de usuario, sin servidores pagos y sin necesitar internet para jugar una vez abierto. Tampoco usa IA por dentro: eventos, negociaciones, inversores y magnates funcionan con reglas programadas, sin conectarse a ninguna API.
- **Publicarlo**: al final, explicame paso a paso cómo subirlo gratis a internet (por ejemplo con GitHub Pages) para jugarlo desde el celular.

## Fases de construcción

Construí en este orden; cada fase termina con algo que se puede jugar y probar.

- **Fase 0. Plan, sin código**: guardar este documento en `docs/DISENO.md`, crear el `CLAUDE.md`, proponer la arquitectura y la tabla completa de rubros con sus fichas, y hacerme las preguntas que falten. Esperás mi OK.
- **Fase 1. Primer juego jugable**: turnos, fundador con trasfondo (época: solo el presente), una empresa, tres rubros bien distintos y completos (software para empresas, instalación de aires acondicionados y restaurante), finanzas básicas, equipo mixto, marketing, préstamo y ronda de amigos y familia, guardar y cargar, escena 2D básica.
- **Fase 2. Financiamiento completo**: ángeles, SAFE, fondos de pre-seed a Serie D, term sheets negociables, inversores con personalidad, tabla de accionistas, waterfall y directorio que te puede echar.
- **Fase 3. Más rubros**: llegar a 12 familias y 40 rubros, cada uno con su ficha, decisiones, métricas, eventos y escena propios.
- **Fase 4. Bolsa**: salida a bolsa, precio semanal, resultados trimestrales y bolsa con todas las empresas públicas.
- **Fase 5. Patrimonio y ranking**: patrimonio personal, inversiones, holding con gerentes, lujos y los 100 magnates jugando.
- **Fase 6. Comprar y vender empresas**: mercado de empresas, compras amistosas y hostiles, deuda para comprar, integración y ofertas para comprarte.
- **Fase 7. Mundo**: países y expansión, ciclos económicos, todas las épocas con su tecnología, eventos y noticias.
- **Fase 8. Vida y legado**: vida del fundador, filantropía, envejecer y herederos.
- **Fase 9. Pulido**: balance con bots, tutorial, glosario, logros, rendimiento, celular y publicación.

Cada fase cierra igual: tests y bots corridos, `docs/PROGRESO.md` y `CLAUDE.md` al día, versión guardada en git y un mensaje para mí con cómo abrir el juego y qué probar.

## Cómo sé que está bien hecho

Al cerrar cada fase, revisá esta lista y decime qué se cumple y qué todavía no.

- [ ] Dos rubros distintos no comparten la misma pantalla de operaciones ni las mismas decisiones de precio.
- [ ] Un software bien manejado puede llegar a unos 100 millones de dólares de ingresos recurrentes por año en 7 a 10 años, quemando plata al principio.
- [ ] Una empresa de aires acondicionados gana plata antes, pero crece más lento y escala por sucursales, franquicias o compras.
- [ ] Un restaurante bien llevado gana poco por local y crece de a un local.
- [ ] Una biotecnológica puede valer miles de millones sin vender nada y caer casi a cero con un mal resultado.
- [ ] Ninguna estrategia gana siempre: los bots con estrategias fijas no dominan el juego.
- [ ] Se puede quebrar, y te pueden echar de tu propia empresa.
- [ ] Ningún número importante aparece sin explicar de dónde sale.
- [ ] La dilución y el waterfall dan lo mismo que una cuenta hecha a mano.
- [ ] Llegar al top 100 lleva décadas de juego, no minutos.
- [ ] Avanzar un trimestre con el mundo completo tarda menos de 2 segundos.
- [ ] Una partida exportada abre igual en la compu y en el celular.
