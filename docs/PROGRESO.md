# Capitalist — Progreso

## Estado por fase

| Fase | Qué | Estado |
| --- | --- | --- |
| 0 | Plan, sin código | **Aprobada** (2026-12-09) |
| 1 | Primer juego jugable (SaaS, aires, restaurante) | **Terminada** (2026-12-09); OK para seguir ("segui") |
| 2 | Financiamiento completo | **Terminada** (2026-12-10) |
| 3 | Más rubros (en 4 tandas: A, B, C, D) | **Tandas A y B terminadas** (2026-12-11 y 2026-12-13: 28 rubros jugables); tanda C con 41 rubros; su cierre (parte 6) y la tanda D, postergados el 2026-12-14 para terminar antes el resto del juego |
| 4 | Bolsa | **Terminada** (2026-12-14) |
| 5 | Patrimonio y ranking | **Terminada** (2026-12-14) |
| 6 | Comprar y vender empresas | **En curso**: partes 1 a 4 hechas (mercado, compra amistosa, hostil, integración y fusiones, que te compren a vos); falta cierre con bots |
| 7 | Mundo, épocas y rubros de época | **En curso**: partes 1 y 2 hechas (épocas e historia económica; tecnologías) |
| 8 | Vida y legado | Pendiente |
| 9 | Pulido y publicación | Pendiente |

## Fase 0 — qué se hizo (2026-12-09)

- `docs/DISENO.md`: el documento de diseño guardado completo, tal cual.
- `CLAUDE.md`: memoria corta del proyecto.
- `docs/ARQUITECTURA.md`: arquitectura propuesta (parte en simple y parte técnica).
- `docs/RUBROS.md`: 23 familias y 56 rubros con sus fichas, más el plan de construcción por tandas.
- Este archivo.
- Repositorio git con la primera versión, subido a GitHub (`federicobavagonzalez-sketch/code`).

## Preguntas de la Fase 0 — respondidas (2026-12-09: "OK a todo")

| # | Pregunta | Respuesta |
| --- | --- | --- |
| P1 | ¿23 familias y 56 rubros, con la Fase 3 en 4 tandas? | Sí, las 23 familias en 4 tandas. |
| P2 | ¿Qué países para la Fase 1? | Argentina y Estados Unidos (se elige al empezar; sin expansión todavía). |
| P3 | ¿"Vos" o "tú"? | "Vos". |
| P4 | ¿Familias distintas = pantallas distintas; rubros de una familia = misma clase de pantalla con su forma de cobrar y un panel propio? | Sí, esa interpretación. |

## Decisiones tomadas (con su motivo)

| Fecha | Decisión | Motivo |
| --- | --- | --- |
| 2026-12-09 | TypeScript + React + Vite + Vitest | Estándar, estable y conocido; TypeScript atrapa errores antes de jugar; Vite genera una página estática que se publica gratis. |
| 2026-12-09 | Motor de simulación puro, separado de la interfaz (con la opción de correrlo en un Web Worker) | Permite tests y bots sin navegador. En la Fase 1 corre en la pantalla misma: una semana tarda ~1 ms. |
| 2026-12-09 | Contabilidad de partida doble con centavos enteros | El balance siempre cierra y la plata no puede aparecer de la nada (defensa contra "plata infinita"). |
| 2026-12-09 | Calendario 4-4-5 (52 semanas, trimestres de 13) | Encaja semanas, meses y trimestres sin restos; es el calendario que usan muchas empresas de verdad. |
| 2026-12-09 | Tres niveles de detalle de simulación | Necesario para que un trimestre con 100 magnates y cientos de empresas tarde menos de 2 s. |
| 2026-12-09 | Familias armadas con "bloques de mecánica" reutilizables | 23 familias distintas sin escribir 23 juegos desde cero; rubro nuevo en familia existente = solo datos. |
| 2026-12-09 | Tamaño de mercado calculado (población × poder adquisitivo × gasto en el rubro × adopción) | Explicable (principio 1) y evita cargar miles de números a mano. |
| 2026-12-09 | Valores de referencia de los rubros: EE. UU., 2026, en dólares; el motor los adapta por país y época | Una sola base coherente para calibrar. |
| 2026-12-09 | Videoclub, revelado de fotos y venta por catálogo se construyen en la Fase 7 | Hasta la Fase 7 solo existe la época actual, donde esos rubros ya no existen. |
| 2026-12-09 | Pruebas de cada fase con un link privado de claude.ai; publicación completa y gratuita en la Fase 9 | No requiere instalar nada; ese visor no permite descargar archivos, así que "exportar" ahí da un texto para copiar. |
| 2026-12-09 | El prototipo anterior del repositorio (`index.html` de "Capital Holdings") se guardó en `prototipo-anterior/` | No se borra trabajo previo; el juego nuevo vive en `src/`. |
| 2026-12-09 | Simplificaciones declaradas (impuestos principales, sociedades tipo, series históricas aproximadas, magnates agregados, arte vectorial simple) | Ver `ARQUITECTURA.md` 2.14. Cumplen el diseño sin costos desmedidos. |

## Fase 1 — qué se hizo (2026-12-09)

- **Motor** (`src/motor/`): azar con semilla, calendario 4-4-5, plata en centavos, contabilidad de partida doble
  (balance, resultados y caja), economía de Argentina y EE. UU. (inflación, dólar, tasas, salarios, clima por ciudad),
  mercado con demanda por segmento, competidores que reaccionan, marketing con rendimientos decrecientes, eventos con
  causas, logros, valuación por rubro. Toda métrica trae su "¿de dónde sale?".
- **Vos** (el fundador): 8 trasfondos con plata, habilidades, contactos y estilo de vida distintos; plata personal
  separada de la empresa; sueldo, dividendos, costo de vida, deudas personales con intereses, trabajo en relación de dependencia.
- **Empresa**: equipo mixto (cargos clave con nombre + áreas), préstamo bancario (con o sin garantía personal),
  ronda de amigos y familia (dilución exacta), quiebra y cierre (la partida sigue).
- **Tres rubros con pantalla, decisiones, métricas, riesgos y valuación propios**: software por suscripción
  (MVP, funciones, planes, churn, CAC, deuda técnica), aires acondicionados (sucursales, técnicos, camionetas,
  stock, estacionalidad, contratos, calefacción) y restaurante (locales, carta, mesas, turnos, delivery,
  cocina central, remodelación).
- **Interfaz** en celular y compu, escena 2D de cada negocio, glosario, noticias, guardado automático, partidas
  con nombre, exportar e importar (archivo o texto para copiar).
- **Pruebas**: 42 tests (fórmulas, contabilidad, préstamos, dilución, impuestos, determinismo, guardado,
  rendimiento, reglas de arquitectura, humo de 5 años) + bots de 30 años (ver abajo).

Link privado de prueba: https://claude.ai/artifact/UZFsLmZfpBMtuAFgJCA5Qh (artefacto `df27b508-3740-40d6-b19f-fe057495e866`;
se republica con `npm run build` y la herramienta de artefactos, versión publicada "Fase 1").

### Bots de 30 años (`npm run bots`)

8 estrategias fijas (sensata, ahorradora, agresiva, precio mínimo, precio alto, precio máximo, al azar y tramposa)
juegan 30 años en los 3 rubros, los 2 países y 6 semillas con trasfondos distintos: 288 partidas en unos 3 minutos.
Resultado de la última corrida:

- Ninguna regla rota en ninguna semana (balance que cierra, sin NaN, sin caja negativa, plata personal que cuadra).
- Ninguna estrategia gana siempre: la que más veces terminó primera (la sensata) ganó 8 de 36 grupos de partidas. Por rubro, cada estrategia
  tiene partidas en las que pierde (la agresiva gana mucho en software en EE. UU. y se funde en aires y restaurantes).
- Se puede perder (hay quiebras en todos los rubros) y se puede ganar (hay quien multiplica su patrimonio).
- Las trampas (montos negativos, infinitos, préstamos gigantes, comprar y vender camionetas, etc.) se rechazan
  o se recortan a valores válidos, y no dan ventaja.

### Lo que encontraron los bots y se corrigió (parte 10)

| Problema | Corrección |
| --- | --- |
| Cobrar el doble (o 1,8 veces el precio) siempre ganaba | La gente compara presupuestos: más sensibilidad al precio en aires (−5,2), restaurante (−2,5) y software (−2,0); el precio de "service" y calefacción ahora también espanta clientes; en software se sacó un tope que anulaba el efecto del precio. |
| En software casi no había clientes | Mercado al alcance más realista (más empresas que prueban productos así). |
| Deudas personales que crecían para siempre | Si te superan las deudas, bajás tu nivel de vida (hasta una vida austera del país); hay un límite de crédito personal (24 meses de tu costo de vida) y por encima la deuda pasa a un plan de pagos. |
| Un técnico sin empresa conseguía trabajo de programador | Para un puesto especializado hay que saber hacerlo. |
| Fundar con muy poca caja y quebrar a los 3 meses | La previsión de "Fundar" simula las primeras 16 semanas y avisa cuántas semanas aguanta la caja ya en marcha; aviso si son menos de 13. |
| No quedaba claro cuánto sueldo cobrarse | En "Tu sueldo" se muestra el bruto necesario para cubrir tu costo de vida, con aviso si no alcanza. |
| Restaurante: personal en 46% de las ventas | Cada mozo y cada cocinero atiende más cubiertos por turno (30 y 28); queda en ~30-35%. Nuevo tamaño "Mínimo" (24 lugares). |

## Decisiones de la Fase 1 (con su motivo)

| Fecha | Decisión | Motivo |
| --- | --- | --- |
| 2026-12-09 | Partes 1 a 6 en un solo commit, y 7 a 9 en otro | Estaban muy entrelazadas (el motor de un rubro necesita el de empresa y mercado); separarlas no aportaba. |
| 2026-12-09 | Una empresa a la vez en la Fase 1 | Varias empresas en paralelo necesitan el holding y el patrimonio de la Fase 5. Para fundar otra, cerrás o quebrás la actual. |
| 2026-12-09 | Sin impuesto a las ventas en EE. UU. | Cambia por estado y ciudad; los precios en EE. UU. se muestran sin ese impuesto (como allá). |
| 2026-12-09 | Impuestos personales con una tasa promedio por país | Las escalas progresivas llegan con el patrimonio (Fase 5). |
| 2026-12-09 | Sensibilidad al precio distinta por rubro y segmento | Principio 3: cobrar caro o barato tiene costo, y el precio de mercado queda cerca del mejor. |
| 2026-12-09 | Límite de crédito personal y plan de pagos | Sin límite, la deuda crecía sin fin; en la vida real te cortan el crédito y se renegocia. |
| 2026-12-09 | La previsión de fundar simula 16 semanas en una copia | Es la forma honesta de saber cuánto gasta el negocio ya en marcha (obra, habilitación o desarrollo incluidos). |

## Fase 2 — qué se hizo (2026-12-09 y 10)

- **Inversores inventados con personalidad** (27): ángeles, redes de ángeles, fondos semilla, de capital de riesgo,
  de crecimiento, family offices, private equity y plataformas de crowdfunding. Cada uno con países, rubros, etapas,
  cheque, dureza, paciencia, cuánto ayuda y cuánto se mete.
- **Tabla de accionistas de verdad**: acciones preferidas por serie, SAFE y notas convertibles (con tope y descuento),
  rondas con precio (pool de opciones antes o después de la plata, anti-dilución por promedio o total), venta de
  acciones del fundador, vesting del fundador, votos y **waterfall** (quién cobra qué si se vende la empresa,
  con preferencias 1x/2x, participativas con tope y prioridad entre series).
- **Levantar plata como en la vida real**: qué mira cada etapa (pre-seed a Serie D en software; ángeles, ronda privada
  y fondos de crecimiento en aires y restaurantes), a quién contactar, reuniones semana a semana, term sheets que
  dependen del fondo y de la competencia, negociación punto por punto, due diligence que descubre el maquillaje y
  cierre con directorio, vesting y un plan prometido. Mientras levantás plata rendís la mitad en la operación.
- **Otras fuentes**: deuda para startups (con warrants), aceleradoras, subsidios y concursos, crowdfunding de
  acciones, ronda puente de tus socios y cambio de sociedad (SA, C-Corp, Delaware desde Argentina).
- **Directorio**: se reúne cada trimestre, te mide contra el plan, la caja y el mercado, deja un acta con los
  motivos, te advierte y, si perdés la mayoría, **te echa**. Los inversores tienen vetos (dividendos, deuda grande,
  sueldos, emitir acciones, cerrar). La empresa sigue sin vos: crece, te diluye, quiebra o la venden y cobrás
  según el waterfall.
- **Pantalla "Inversores y socios"** con todo lo anterior, cada número con su "¿de dónde sale?", simulador de venta
  y 30 términos nuevos en el glosario.
- **Parte 5 (cierre)**: un bot nuevo, "inversores", que juega como una startup (levanta rondas cuando le falta caja
  o cuando llega a la etapa siguiente, contesta ofertas, negocia si hay competencia y gasta lo levantado en gente y
  publicidad); controles de la tabla de accionistas en cada mes de cada bot; partidas de ejemplo nuevas (una startup
  con inversores) y las viejas guardadas en `pruebas/partidas/v1/` para probar que siguen abriendo.
- **Cambio de moneda en la Argentina**: cuando el dólar pasa los 10.000 pesos, se le sacan 3 ceros al peso (como en
  1970, 1983, 1985 y 1992). Todo se divide por mil: precios, sueldos, saldos, deudas, valuaciones, rondas y también
  los meses pasados, para poder compararlos. Sale una noticia y la partida se frena para que la leas.
- Link de prueba actualizado con la Fase 2 completa (la misma dirección de la Fase 1).

### Medición: software a US$ 100 millones de ingresos recurrentes (ARR)

Bot "inversores", software para pymes y luego para empresas grandes, 10 años (`DIAG_STARTUP=1`, ver CLAUDE.md):

| País | Resultado en 6 partidas |
| --- | --- |
| EE. UU. | Llega a US$ 100 M de ARR en **6,4 a 7,4 años** en las 6. A los 10 años: US$ 190 a 310 M. Levanta seed, Serie A, B, C y D; el fundador termina con 20–25% de la empresa. A los 30 años, el directorio lo echa entre los años 13 y 17 (cuando el crecimiento se frena contra el tamaño del mercado) y los fondos venden la empresa. |
| Argentina | Máximo de US$ 2,5 a 5,6 M de ARR: el mercado local es chico. Tres siguen operando, a dos fundadores los echa el directorio y una quiebra. |

### Lo que encontraron los bots y se corrigió (parte 5)

| Problema | Corrección |
| --- | --- |
| Las ventas a empresas grandes tenían un tope fijo de 60 negocios en curso (con 80 vendedores, casi nada para cada uno) | Cada vendedor lleva hasta ~20 negocios; el techo ahora es el mercado real: empresas medianas y grandes del país × las que usan la nube × las del nicho, de las que un 8% revisa su sistema cada año y como mucho la mitad te atiende. |
| Sin ese tope, una empresa llegaba a miles de millones | Con el techo del mercado y una tasa de cierre de negocios más realista (base 30%: entre 20 y 35% según producto, certificación y precio). |
| Las cuentas grandes sumaban usuarios para siempre | Se amplían durante sus primeros 6 años y después se estabilizan. |
| Rondas tardías a 30 veces los ingresos recurrentes | En las rondas tardías pesan tus números (múltiplo del ARR): 30% en la Serie A, 55% en la B, 75% en la C y 90% en la D. Hoy una Serie D se hace a 8–12 veces el ARR. |
| Los fondos no miraban cuánto quemás | Nuevo punto "eficiencia": dólares quemados por cada dólar nuevo de ARR (se tolera 3 en la Serie A y 1,5 en la D). |
| Un área de soporte sin nadie aparecía "sin carga" (y nadie contrataba) | Ahora figura "Sin nadie: hace falta gente". |
| En la Argentina, después de unos 26 años de inflación, los montos en centavos pasaban el máximo que la computadora suma sin errores (el balance hubiera dejado de cerrar) | Cambio de moneda, como en la realidad: se le sacan 3 ceros al peso cuando el dólar pasa los 10.000. Un test compara una partida con y sin el cambio: en dólares da lo mismo y el balance cierra al centavo. |
| (Partes 3 y 4) El consumo de caja contaba como ingreso la plata de socios y préstamos; el directorio ofrecía recortar un consumo de cero | El consumo mira solo lo que sale por operar e invertir; recortar aparece solo si hay consumo. |

## Decisiones de la Fase 2 (con su motivo)

| Fecha | Decisión | Motivo |
| --- | --- | --- |
| 2026-12-09 | Formato de partida v2, con migración automática desde v1 | Las partidas de la Fase 1 siguen abriendo. |
| 2026-12-09 | Un flujo de azar propio para todo lo financiero | Decidir rondas no cambia el resto de la partida (mismas ventas con la misma semilla). |
| 2026-12-09 | La valuación de tu parte = la mayor entre la del rubro, el patrimonio contable y la marca de la última ronda (se sostiene 12 meses y después baja 2% por mes; a la mitad si queda poca caja) | Es como valúan los fondos sus participaciones; evita que tu patrimonio salte de un mes a otro. |
| 2026-12-09 | Solo se negocia lo que te conviene (más valuación, menos preferencia, menos asientos...) | Pedir algo en tu contra no tiene sentido y confundía. |
| 2026-12-09 | Cuando el directorio te echa podés fundar otra empresa | Seguís siendo accionista de la anterior, pero ya no la manejás. |
| 2026-12-10 | El techo de las ventas a empresas grandes sale de la cantidad de empresas del país | Principio 1: el tope fijo no tenía causa y escondía que el mercado no tenía tamaño. |
| 2026-12-10 | En rondas tardías la valuación pesa más tus números que la tabla de la etapa | Así pasa en la realidad y evita valuaciones absurdas. |
| 2026-12-10 | Encadenar las fases sin esperar el OK (pedido: "seguí sin parar, no me pidas permiso para seguir") | Al cerrar cada fase se manda igual el resumen; si llegan comentarios, se atienden primero. |
| 2026-12-10 | Cambio de moneda en la Argentina (dólar a 10.000 → se sacan 3 ceros), dato del país | Es lo que pasó en la historia argentina y mantiene los montos en un tamaño que la computadora suma sin errores. Los centavos que no cierran al redondear (unos pocos) van a resultados acumulados. |

## Límites conocidos (para revisar en fases siguientes)

- **En EE. UU., una startup de software con fondos bien llevada llega casi siempre a US$ 100 M** (6 de 6 partidas del
  bot). Le falta más riesgo de mercado: competidores que reaccionan a lo grande, crisis del sector. Se revisa en la
  Fase 7 (mundo y ciclos) y jugando.
- **Desde Argentina, un software no pasa de unos pocos millones de dólares** porque solo vende en el país; vender
  afuera llega con la expansión a otros países (Fase 7). La sociedad en Delaware ya permite que entren fondos de EE. UU.
- **Sin fondos, software en EE. UU.**: el bot agresivo, cuando arranca con algo de plata, llega a US$ 67 a 135 M de
  ventas en 30 años (antes ~50 M: ahora contrata soporte, lo que baja las bajas de clientes). Es un camino lento y
  posible, como en la realidad. Con fondos, en EE. UU. la empresa llega a US$ 500 M–1.100 M de ventas y el fundador
  (echado y con la empresa vendida) termina con US$ 1.200 a 1.900 M: demasiado seguro, ver el primer punto.
- Crowdfunding: solo de acciones (la preventa con recompensas no está).
- Drag-along: hoy solo cambia el texto de la venta; las ventas forzadas y las compras por fondos de private equity
  llegan con la Fase 6 (comprar y vender empresas). La salida a bolsa, con la Fase 4.
- La empresa que sigue sin vos se diluye sin aplicar la anti-dilución de las series (modelo mensual simplificado).
- **Trasfondo gastronómico** y **recién recibido**: siguen siendo los arranques más difíciles (ver Fase 1); confirmar jugando.
- Los bots juegan con reglas simples: no son buenos jugadores; sirven para encontrar errores y estrategias que ganen siempre.
  (Ejemplo: después de vender una empresa, el bot pone el 80% de su fortuna en la siguiente.)

## Lista "Cómo sé que está bien hecho" — estado al cerrar la Fase 2

| Punto | Estado | Cómo se verifica |
| --- | --- | --- |
| Dos rubros distintos no comparten pantalla ni decisiones de precio | ✅ (3 rubros) | Pantallas y acciones propias por familia; se suma cada rubro nuevo en la Fase 3 |
| SaaS bien manejado llega a ~US$ 100 M de ARR en 7–10 años | ✅ en EE. UU. | Bot "inversores": 6,4–7,4 años en 6 de 6 partidas. Desde Argentina no (mercado chico) hasta poder vender afuera (Fase 7) |
| Aires: gana antes, crece más lento, escala por sucursales/franquicias/compras | ✅ en parte | Gana desde el primer año y crece por sucursales; franquicias y compras en Fases 3 y 6 |
| Restaurante: gana poco por local y crece de a un local | ✅ | Bots: ~5–10% de EBITDA por local, se abre de a un local |
| Biotecnológica: vale miles de millones sin vender y puede caer casi a cero | Pendiente | Fase 3 (tanda A) + Fase 4 |
| Ninguna estrategia fija domina | ✅ | `npm run bots` (324 partidas de 30 años: 9 estrategias, 3 rubros, 2 países, 6 semillas): la que más veces terminó primera ("inversores") ganó 12 de 36 grupos; en software gana 7 de 12, en aires 1 de 12 (ahí gana cobrar caro o ser prolijo) y en restaurantes 4 de 12 |
| Se puede quebrar y te pueden echar | ✅ | Bots: quiebras en los 3 rubros; el directorio echa al fundador (tests y bots, en EE. UU. y Argentina) |
| Ningún número importante sin explicación | ✅ | Test "cada número se explica" |
| Dilución y waterfall = cuenta a mano | ✅ | Tests con cuentas a mano (rondas, SAFE, notas, anti-dilución, preferencias); en cada mes de cada bot, una venta reparte exactamente su precio |
| Llegar al top 100 lleva décadas | Pendiente | Fase 5 |
| Un trimestre con el mundo completo < 2 s | ✅ con el mundo de la Fase 1 | Test de rendimiento (hoy ~15 ms por trimestre); se vuelve a medir con los 100 magnates (Fase 5) |
| Partida exportada abre igual en compu y celular | ✅ | Test: exportar → importar → seguir da lo mismo; partidas de ejemplo en `pruebas/partidas/` |

## Fase 3 — Más rubros, tanda A (terminada el 2026-12-11)

Once rubros, cuatro familias nuevas (ver `RUBROS.md`). Cada familia nueva con su pantalla, sus decisiones, sus
riesgos y su valuación, y bots que la prueben 30 años. Un commit por parte:

| Parte | Qué | Estado |
| --- | --- | --- |
| 1 | Software con licencia (S1) y app de consumo (S3) | **Terminada** (2026-12-10) |
| 2 | Alarmas y monitoreo (H2) y comida rápida (G2) | **Terminada** (2026-12-10) |
| 3 | Supermercado (C1) y tienda de ropa (C2) | **Terminada** (2026-12-10) |
| 4 | Marca propia online (E2) | **Terminada** (2026-12-10) |
| 5 | Industria: electrodomésticos (I1) e indumentaria (I2) | **Terminada** (2026-12-10) |
| 6 | Biotecnología: medicamentos (B1) y dispositivos médicos (B2) | **Terminada** (2026-12-11) |
| 7 | Escenas 2D, bots de 30 años con los 14 rubros, calibración, pulido general de la interfaz (pedido del 2026-12-10), documentos y cierre | **Terminada** (2026-12-11) |

### Parte 1 — software con licencia y app de consumo (2026-12-10)

- **Las tres empresas de software comparten la hoja de ruta** (funciones que se construyen en orden, calidad o
  velocidad, deuda técnica), pero cada una vende distinto:
  - **Software con licencia** (sistema para concesionarias): vendedores que consiguen oportunidades y las llevan
    por demo → propuesta → cierre en semanas o meses; la licencia se cobra una vez y el mantenimiento todos los años;
    cada venta trae un proyecto de instalación con horas de consultores (por hora o a precio cerrado, con riesgo de
    pasarse); revendedores; grupos grandes que exigen funciones; el mercado se achica porque se pasa a la nube.
    Se cobra a 6 semanas (pymes) o 10 (grupos).
  - **App de consumo** (hábitos y entrenamiento): anuncios por instalación, búsqueda en la tienda y recomendaciones;
    embudo instalación → prueba → pago; plan mensual y anual; la tienda se queda 15–30%; calificación de la tienda
    que sube o baja según la calidad comparada con la mejor app de la categoría; primero solo iPhone (en Argentina,
    casi todos tienen Android).
- **Atraso en actualizaciones** (nuevo en los dos): un sistema o una app que nadie mantiene se queda atrás
  (sistemas operativos, normas, impuestos). Mantener necesita ingenieros según la cantidad de clientes o usuarios;
  si faltan, baja la calidad, se enojan los clientes y baja la calificación. Sin esto, una empresa podía vivir años
  sin programadores.
- Eventos propios de cada rubro (cambio de normas, pedidos de módulos, proyectos complicados, piratería; subas de
  comisión de la tienda, reglas de privacidad que encarecen los anuncios, momentos virales, actualizaciones que
  salen mal, copias de la app). Los eventos de software ahora pueden ser solo de algunos rubros.
- Pantallas nuevas: "Sistema y ventas" (licencias) y "App y tienda" (app). Logros propios de la app (mil y cien
  mil suscriptores).

**Calibración (bots, 10 años, primeras pasadas; se repite con los 30 años en la parte 7):**

| Rubro y país | Resultado |
| --- | --- |
| Licencias, EE. UU., arrancando con plata de la familia | 9 de 9 sobreviven (prolijo, agresivo, caro); ventas del año 10: US$ 3–33 M según la estrategia. Cobrar lo mínimo quiebra siempre |
| Licencias, EE. UU., arrancando con US$ 92 k | ~4 de 12 sobreviven (el resto quiebra o cierra) |
| Licencias, Argentina | Con plata de la familia, 7 de 9 sobreviven como empresas chicas (US$ 100–480 k por año); con US$ 22 k no llega (hacen falta US$ 100–300 k, como dice la ficha) |
| App, EE. UU. | Arrancando con US$ 92 k: 5 de 12 sobreviven (ventas del año 10: US$ 2–3,6 M, calificación 3,9–4,0). Con fondos: ARR de US$ 15–25 M al año 6, con pérdidas grandes; el directorio echa al fundador a los 6,5–7,5 años |
| App, Argentina | Con fondos, ARR de US$ 0,2–0,5 M; sin fondos no sobreviven (precios bajos y pocos iPhone) |

**Lo que encontraron los bots y se corrigió:** los bots contrataban y echaban un administrativo cada mes (la carga
de administración con cero personas era igual a la cantidad de empleados); las empresas de licencias quebraban
antes de su primera venta (primera versión más chica, demo a mitad de camino, ciclo de venta más corto, cobro a 6
semanas); después, licencias quedó demasiado fácil (más de la mitad del mercado y 60% de margen sin ingenieros) y la
app también (todas llegaban a 4,8 ★): se agregó el atraso en actualizaciones, el límite de oportunidades según cuánto
te conocen, y la calificación comparada con la mejor de la categoría.

**Para revisar:** a 30 años, licencias sigue creciendo en ventas nominales pero el margen cae a ~0 hacia el año
25–30 (el mercado se achica y los costos suben): es el destino de ese rubro, pero hay que confirmar que un buen
jugador pueda reconvertirse (pasar a la nube llega con "comprar y vender empresas", Fase 6).

### Parte 2 — alarmas y monitoreo, y comida rápida (2026-12-10)

- **Alarmas y monitoreo** (familia hogar, pantalla "Abonados y central"): vendedores puerta a puerta e instaladores;
  dos modelos (equipo en comodato con instalación subsidiada y permanencia, o venta del equipo); precios de
  instalación y de abono, extras por cámaras y por respuesta con guardia; permanencia de 0 a 36 meses; ciudades con
  zonas y móviles (la densidad abarata instalar y responder); central tercerizada (cobra por cuenta, con un mínimo) o
  propia (inversión, operadores las 24 horas y capacidad que se puede desbordar); bajas por mudanza, por precio y por
  mal servicio; falsas alarmas (instaladores nuevos, visitas atrasadas) que molestan y generan multas; subir el
  abono a toda la cartera (algunos se van); **vender una parte de la cartera** a una empresa grande (25–40 veces el
  abono mensual, según bajas, falsas alarmas y tamaño), como hacen los instaladores chicos para hacer caja.
- **Comida rápida** (familia gastronomía, pantalla "Locales y franquicias"): carta de combos y sueltos con precio de
  referencia y costo, agrandado, promo de días flojos, recargo en las apps; la línea en la hora pico (pedidos por
  hora contra lo que despacha la gente) define la espera y cuántos se van; tres formatos (mostrador, con
  autoservicio para autos, cocina solo delivery) y cuatro ubicaciones; locales de la marca que se reparten los
  clientes si hay más que zonas en la ciudad; **franquicias**: manual (con dos locales probados), derecho de
  entrada, regalías, fondo de publicidad, exigencia al elegir franquiciados, supervisores (uno cada 12) y calidad de
  la red que cae sin supervisión; los franquiciados que pierden plata cierran; el interés se satura con la población.
- Eventos propios de cada rubro (ola de robos, robo sin respuesta, multas por falsas alarmas, competidor que
  instala gratis, caída de la central, aseguradora que recomienda, barrio cerrado; apps que suben la comisión, video
  viral del combo, fila viral, intoxicación, franquiciado que no cumple o cierra). Los eventos de aires ahora son
  solo de aires, y los del chef, el crítico y la reseña viral, solo del restaurante.
- **Previsión de "Fundar" más honesta (vale para todos los rubros):** ahora simula medio año y avisa si la empresa
  se queda sin caja; si se queda sin caja **antes de empezar a vender** (por ejemplo, las cuotas de la obra vencen
  antes de abrir), no deja fundar y dice cuánto falta. Antes miraba solo 8 semanas de cuotas y una hamburguesería en
  Argentina podía fundirse en la obra con la previsión diciendo que alcanzaba.
- Otros: los campos de plata muestran centavos en montos chicos (un combo de US$ 10,60 se veía como US$ 11); el
  equipo de los locales y los supervisores se definen solos (en Equipo se explica dónde); los inversores miran
  abonados (alarmas) y pedidos (comida rápida).

**Calibración (bots, 10 años, primeras pasadas; se repite con los 30 años en la parte 7):**

| Rubro y país | Resultado |
| --- | --- |
| Alarmas, EE. UU., arrancando con US$ 45 k (vendedor) | Prolijos, agresivos y al azar llegan a US$ 3,5–36 M de ventas al año 10; los que cobran lo mínimo, el ahorrador y casi todos los que buscan fondos se funden (varias veces). La primera empresa suele morir en el primer año: con poca plata conviene vender el equipo y no regalarlo |
| Alarmas, Argentina, con US$ 19 k | Casi todas las estrategias sobreviven chicas (US$ 0,4–3 M de ventas); cobrar lo mínimo quiebra siempre; la agresiva llega a US$ 8,8 M |
| Alarmas, con plata de la familia, comodato | 8.600 abonados al año 8, 11% de bajas por año, se valúa a ~44 veces el abono mensual, 38% de margen |
| Comida rápida, con plata de la familia | EE. UU.: un local de US$ 1–2 M de ventas con ~10% de margen después de la oficina y el sueldo del fundador; crece poco. Argentina: la mayoría queda en un local chico, pero algunos abren más y franquician (hasta US$ 5,9 M de ventas y US$ 29 M de patrimonio). Precio mínimo, precio máximo y la tramposa se funden |
| Comida rápida, cocinero con US$ 12–28 k | No alcanza para abrir (como dice la ficha: hace falta un préstamo o socios); los que juntan y abren una cocina de delivery se funden en el primer año |
| Franquicias (prueba del motor) | Con dos locales probados: 5 franquicias el primer año, 82 al quinto; US$ 4,5 M de regalías y una red que vende US$ 75 M |

**Lo que encontraron los bots y se corrigió:** la hamburguesería vendía la décima parte de lo real (ticket y
conocimiento inicial mal puestos); el alquiler se duplicaba en 10 años (el evento de renovación ahora sube 12% real,
4% o 20% si negociás); los bots de alarmas contrataban instaladores de más y los chicos quebraban sin instalar
nada; el modelo "venta del equipo" no dejaba margen (ahora la referencia es equipo × 1,8); la central tercerizada
cobraba un mínimo de US$ 1.500 (ahora US$ 300); las franquicias crecían sin techo (ahora se saturan con la
población); la cocina de delivery arrancaba con 7 personas; el alquiler del local de mostrador era 13% de las ventas
(ahora 7–10%); las cuotas de la obra vencían antes de abrir (ahora leasing a 12 meses).

**Para revisar en la parte 7:** en EE. UU. los bots casi nunca abren un segundo local (con ~10% de margen el banco no
presta lo suficiente); en alarmas, el arranque con poca plata en EE. UU. es muy duro.

### Parte 3 — supermercado y tienda de ropa (2026-12-10)

- **Supermercado** (familia comercio, pantalla "Sucursales y góndola"): dos formatos (autoservicio de barrio de
  220 m² y súper de 1.200 m² con diez cajas) y tres ubicaciones (barrio, avenida, afuera con estacionamiento).
  La góndola tiene cuatro categorías (almacén, bebidas, frescos, limpieza), cada una con su precio contra el del
  barrio (100 = igual), su margen, lo que se tira y los días de stock. Las bebidas y las marcas son los "productos
  gancho": si están caras, la gente cree que todo el súper es caro. Se decide el surtido, el stock (justo, normal,
  holgado), el horario, las cajas en la hora pico (la fila hace que la gente se vaya), la seguridad (cámaras,
  guardia: sin nada se roba más) y a cuántos días pagarle a los proveedores (30, 45 o 60: el plazo largo cuesta lo
  que le cuesta la plata al proveedor, que depende de las tasas del país, y se gana pagando bien). También folleto de
  ofertas, programa de puntos y, con tres locales, marcas propias y centro de distribución. Se gana de a centavos:
  2–9% de margen después de todo.
- **Tienda de ropa** (familia comercio, pantalla "Locales y colección"): la temporada dura 26 semanas (16 a precio
  lleno, 6 de rebajas y 4 de liquidación; lo que sobra va a un outlet al 30% del costo). La colección se encarga
  meses antes: al taller del país (30% de seña y el resto en tres pagos, a 30, 60 y 90 días de que llega) o
  importada (más barata, pero llega más tarde y se paga entera al despacharla). La primera temporada no hay
  colección propia: se compra a mayoristas, más caro. Hay básicos (todo el año, casi sin rebajas) y moda (más margen,
  pero la colección puede pegar o no). Reponer con el taller tarda 5 semanas y sale 10% más caro; la curva de talles
  (y un sistema que la mejora) define cuántos encuentran su talle; la vidriera se gasta y hay que renovarla. Tres
  ubicaciones: calle comercial, shopping (alquiler fijo más 7% de lo que vendés) y calle de barrio. En Argentina la
  gente compra menos ropa, las tarjetas cobran comisión y las cuotas sin interés le cuestan al comercio.
- **El encargado de compras** (si lo dejás en automático) pide lo que se vendería en una temporada común, mirando
  la gente que entra y no solo lo que se vendió (para no achicarse después de una temporada floja ni agrandarse
  después de un pico). Si la caja no da, recorta el pedido (nunca a menos de 55%) y deja un mes de gastos en la caja
  para la seña. Si lo encargás a mano y la caja no alcanza para la seña, el taller no lo acepta.
- Eventos propios: calle rota, inspección, renovación del alquiler, habilitación trabada, asaltos, hipermercado que
  abre cerca, proveedor que exige contado, corte de luz, listas de precios que suben o bajan; influencer que usó tu
  ropa, cambio de moda de golpe, colección trabada en la aduana, mecheras, semana de descuentos del shopping.
- **Previsión de "Fundar":** ahora simula 30 semanas (antes 26) para incluir la primera colección de la ropa.
- **Interfaz** (pedido del 2026-12-10, "acordate de perfeccionar la interfaz"): se recorrieron las pantallas nuevas
  en compu y celular. Se arregló: tablas de precios que en el celular se cortaban (ahora cada fila es una ficha),
  textos confusos (cuándo se paga la colección, el EBITDA por local "al año", la semana de la temporada "de 26"),
  botones grises sin explicación ("te faltan X en la caja de la empresa"), un aviso que decía "¡Abrió…!." y montos
  que se partían en dos renglones.

**Calibración (bots, 10 años, 2 semillas; se repite con los 30 años en la parte 7):**

| Rubro y país | Resultado |
| --- | --- |
| Súper, EE. UU. | El prolijo sobrevive los 10 años (termina con US$ 270–280 k); al azar a veces gana mucho; precio máximo y precio mínimo quiebran; el ahorrador (poca gente, sin cámaras, precios bajos) quiebra a los 2 años |
| Súper, Argentina | Prolijo, precios altos y al azar sobreviven chicos; margen bruto 23%, 3–9% después de todo |
| Ropa, EE. UU. | El prolijo sobrevive en las dos semillas; el agresivo llega a US$ 2,6 M de ventas; cobrar el doble o la mitad quiebra; un local con plata de la familia deja 0–10% el primer año y 8–20% después |
| Ropa, Argentina | Dura: el prolijo sobrevive en una semilla y en la otra (hiperinflación) muere a los 2,8 años; con plata de la familia y sin hacer nada, 6 de 8 llegan a 4 años |

**Lo que encontraron los bots y se corrigió:** cobrar la ropa al doble ganaba siempre (la gente casi no miraba el
precio de la etiqueta); el encargado pedía de menos después de una temporada floja y de más después de un pico, y
quebraba (ahora mira la gente que entra y tiene presupuesto); la seña podía ser más grande que la caja; la previsión
de fundar no contaba la primera colección; en el súper, pagar a 60 días costaba fijo 2,5% y precio alto ganaba
siempre (ahora el plazo cuesta según las tasas del país y la gente es más sensible al precio); los bots cerraban
los comercios a los pocos meses (la regla de cierre ahora espera más en comercio).

**Para revisar en la parte 7:** la ropa en Argentina es muy dura (con hiperinflación casi nadie sobrevive); los
bots casi nunca abren un segundo súper; las tablas de carta de comida rápida y restaurante también conviene
pasarlas a fichas en el celular (pulido general de la interfaz).

### Parte 4 — marca propia online (2026-12-10)

- **Marca propia online** (familia nueva "online", pantalla "Tienda y embudo"): cosmética natural hecha por un
  laboratorio y vendida en tu tienda. Se arranca con un producto estrella (la crema) o con una línea corta (crema,
  sérum y bálsamo). El laboratorio del país cobra 40% por adelantado, tarda 8 semanas y pide 1.500 unidades como
  mínimo; el de afuera es 38% más barato, pero tarda 16 semanas, pide 5.000, se paga entero al despachar (al dólar
  del día) y controla menos cada lote. Hasta que llega el primer lote no se vende nada.
- **El embudo:** visitas (anuncios, las que llegan solas y el marketplace) → compran por primera vez (conversión:
  precio, reseñas, envío, devoluciones, stock) → vuelven a comprar cuando se les termina el producto. La ganancia
  está en los que vuelven: emails de reposición (cuestan un fijo más un poco por cliente) y suscripción con
  descuento. **Los anuncios son una subasta:** cada visita extra sale más cara; la pantalla muestra el costo de la
  última visita para comparar con lo que deja un cliente con todas sus compras. Sin gente que haga fotos y videos
  nuevos, la gente se cansa y cada visita sale más cara.
- Decisiones: precio por producto, quién fabrica, cuánto stock tener (un encargado pide solo antes de quedarse sin
  nada, o lotes a mano), envío (lo paga el cliente, gratis desde un monto, siempre gratis), devoluciones (estricta,
  normal, sin preguntas), emails, suscripción, marketplace (15% más un cargo por pedido; trae gente pero se come
  parte de tus visitas), descuento en Black Friday o Hot Sale, depósito propio (conviene desde unos 450 pedidos
  por semana) y productos nuevos (fórmula, registro y primer lote). La gente de atención, contenido, depósito y
  administración se ajusta sola con los pedidos y el presupuesto.
- Barato, intermedio y premium se sienten distintos: lo barato se compra más por impulso y de a varios, pero cada
  pedido deja poco (armar y mandar cuesta lo mismo); lo premium deja mucho por pedido y se compra menos.
- Eventos propios: los anuncios suben, cambio de privacidad que rompe la medición, producto viral, contenedor
  demorado, copia barata en el marketplace, paro del correo, lote fallado (retirar o seguir vendiendo), aranceles,
  recomendación de una revista, influencer que pide canje.
- **Previsión de "Fundar":** en los rubros que sin anuncios casi no venden (por ahora la marca online), la
  simulación de 30 semanas cuenta unos US$ 1.000 por mes de anuncios desde que llega el primer lote. Antes decía
  "todo bien" y la empresa se quedaba sin caja al primer mes de anuncios.
- **Rondas:** la marca online entra en ángeles, inversión privada y fondos de crecimiento, pero no en las rondas de
  capital de riesgo (que en el juego se miden con ingresos recurrentes de software).
- **Interfaz:** se recorrieron las pantallas en compu y celular. Se arregló: métricas que antes de vender mostraban
  "US$ 0" (ahora un guion), el cartel "Esperando el primer lote" que tapaba los estantes, "2.000 de cada uno" con un
  solo producto, "sugerido 0" en el pedido de lote, y los primeros pasos y el consejo al fundar, que decían
  "contratá gente" en un rubro donde la gente se suma sola.

**Calibración (bots, 10 años, 3 semillas):**

| País | Resultado |
| --- | --- |
| EE. UU. | El agresivo (anuncios mientras un cliente deje más de lo que cuesta) llega a US$ 8 M de ventas en las tres semillas, como el agresivo del software; precio alto a veces gana mucho (US$ 10 M) y a veces queda chico; el prolijo vive 2,5–4,4 años y vende US$ 120–210 k por año; el ahorrador (barato, envío a cargo del cliente, casi sin anuncios) se apaga de a poco |
| Argentina | Más dura: mercado chico, lote mínimo grande para lo que se vende (el stock dura meses). Sobreviven chicos el prolijo, precios máximos, el tramposo y el que levanta inversión (US$ 50–330 k por año); el agresivo pide préstamo para la línea de tres productos y quiebra antes de vender: el resto del lote vence cuando todavía no entró plata |

**Lo que encontraron los bots y se corrigió:** guardar cada unidad costaba US$ 0,35 por mes y se comía todo el margen;
se cobraban envíos de pedidos que no se podían cumplir por falta de stock; el marketplace traía demasiada gente; los
clientes volvían demasiado (el agresivo llegaba a US$ 17 M de ventas en todas las semillas); los bots no contaban lo
que deja un cliente con todas sus compras; **en el súper, la ropa y la marca online los bots tocaban la
administración, que se ajusta sola, y se pagaba una indemnización por mes** (el error estaba en los bots, no en el
juego); un lote "que llega en 8 semanas" llegaba en la novena.

**Para revisar en la parte 7:** en EE. UU. el agresivo gana en las tres semillas (igual que en el software): mirar
con 30 años y más semillas si hace falta más riesgo; en Argentina, un camino para marcas chicas (lote mínimo más
chico con otro laboratorio, o empezar en el marketplace).

### Parte 5 — fábricas: aires acondicionados y taller de confección (2026-12-10)

- **Familia nueva "industria"** (pantalla "Planta"), con dos rubros: fábrica de aires acondicionados y taller de
  confección. Se arranca con un galpón alquilado y una línea manual (barata, lista en 6 a 12 semanas) o con una
  línea automática (varias veces más cara y más lenta de montar, pero cada persona rinde mucho más y salen menos
  fallas). Las máquinas se pagan al contado; la gente de la línea se contrata sola un poco antes de que esté lista.
- **Dos maneras de trabajar:**
  - *Para otras marcas* (con lo que arranca casi todo el mundo): las marcas encargan lotes con fecha de entrega;
    cada semana de atraso cuesta una multa y a las 4–6 semanas se llevan el pedido sin pagar. En los aires las
    marcas mandan los kits; en la ropa la tela la comprás vos. **El precio sale de lo que le cuesta a una planta
    típica del país más un margen** (EE. UU. 20%; Argentina 40% en aires y 35% en ropa, porque importar es caro y
    lento): la pantalla muestra la tarifa y su cuenta. Un encargado puede aceptar solo los pedidos que llegan a
    tiempo y dejan algo.
  - *Marca propia*: se fabrica para stock, se compran los insumos antes (con adelanto) y se vende por canales
    (cadenas, distribuidores, mayoristas, online). Los aires se venden en verano y la ropa por temporada y moda: lo
    que sobra se liquida barato. Hace falta mucha más caja; se puede pasar de una a otra desde la Planta.
- **Decisiones:** turnos (1, 2 o 3: más capacidad sin comprar máquinas, más desgaste y la noche cobra 30% más),
  control de calidad (básico, normal, estricto), mantenimiento preventivo, de dónde vienen los insumos (del país o
  importados, al dólar del día), fijar el precio de las materias primas (cobre, aluminio, algodón, poliéster),
  plan de stock, canales, productos nuevos, otra línea, ampliar el galpón.
- **La gente de planta se ajusta sola** (producción, control y administración) con las líneas, los turnos y el
  control de calidad. **No se puede pagar menos del 90% del mercado** (en la Argentina lo fija el convenio del
  gremio; en EE. UU. no se consigue gente): pagar en el piso sube las fallas, baja la calidad y hace más probable
  un paro. Antes un bot pagaba 70% y ganaba siempre.
- **Adelantar cobros** (en Finanzas → Caja, tarjeta "Próximos cobros"): cuánto te deben, cuánto te da hoy el banco y
  a qué costo; un botón para adelantar todo y un interruptor para adelantar solo lo justo cuando la caja no alcanza
  para lo que vence (las fábricas lo traen prendido). Sirve en todos los rubros que cobran a plazo.
- Eventos propios: suben o bajan el cobre, el acero, el aluminio, el algodón y el poliéster; aranceles; paro del
  gremio; cortes de luz; se rompe una máquina; incendio; inspección; falla en serie; la cadena pide más
  bonificación; norma de eficiencia nueva; moda a favor o en contra; importados baratos; un pedido enorme; un
  cliente que entra en concurso de acreedores.
- **Previsión de "Fundar":** cuando con la plata puesta la empresa nunca llega a vender, el "te faltan" se mide
  ahora simulando el arranque con caja de sobra (cuánto baja de verdad). Antes suponía meses sin ventas y en el
  taller de Argentina pedía unos $ 987 millones de más; ahora unos $ 150 millones.
- **Interfaz:** se recorrieron las pantallas en compu y celular. Se arregló: la Planta ahora dice cuándo no se
  fabrica algo por falta de tela o kits (y cuándo llegan), por qué no se puede crecer (las máquinas van al contado),
  "vence esta semana" en vez de "en 0 sem.", la tarifa dice de qué equipo es, y detalles de espacios y plurales.

**Calibración (bots, 10 años, 3 semillas; patrimonio del fundador al final):**

| Rubro y país | Resultado |
| --- | --- |
| Aires, EE. UU. | El prolijo llega a US$ 3,3–7 M en dos semillas (vende US$ 5–8 M por año) y quiebra a los 2 años en la otra; el que levanta inversión vende hasta US$ 18–31 M por año y termina con US$ 1–3,4 M; el azar gana en dos semillas; el agresivo, precio mínimo y precio máximo quiebran |
| Aires, Argentina | El prolijo US$ 1–3 M en dos de tres; precio alto, azar y tramposo (que juega limpio cuando el juego le rechaza las trampas) viven 10 años; agresivo, precio mínimo y precio máximo quiebran |
| Ropa, EE. UU. | El prolijo US$ 0,8–2,8 M en las tres (vende US$ 6,5–9,6 M por año); el agresivo vive 5–8 años y quiebra; con inversión venden US$ 6–8 M pero quedan con poco |
| Ropa, Argentina | El prolijo US$ 0,4–2,4 M en las tres; precio alto, azar y tramposo también; el precio máximo no consigue pedidos y quiebra |

En las cuatro el ahorrador no funda: sin socios ni préstamo la plata no alcanza para la línea y el arranque (es
realista: casi ninguna fábrica arranca solo con ahorros). En 30 años y 6 semillas (aires y ropa, dos países) el prolijo
gana unas 11 de 24 partidas y el resto se reparte (en aires, el azar gana unas 5 y el que levanta inversión 1): ninguna
estrategia gana siempre.

**Lo que encontraron los bots y se corrigió:** los bots no fundaban fábricas (amigos y familia pedían más
porcentaje y se abandonaba la idea); las ventanas de entrega eran tan justas que la planta quedaba al 50%; un
tramposo bajaba el objetivo de la gente de planta a −3 y pagaba indemnizaciones todos los meses (ahora esas áreas
se ajustan solas y no se pueden tocar); con el precio a pedido sacado del precio mayorista, la ropa en Argentina
daba 45% de ganancia (ahora sale del costo más un margen); el agresivo bajaba turnos durante una rotura; un taller
de EE. UU. pasaba a 3 turnos y moría (ahora los turnos suben cuando se pierden pedidos, y con caja); un bot que
pagaba 70% del sueldo ganaba siempre (ahora hay piso).

**Para revisar en la parte 7:** el agresivo quiebra casi siempre en aires (crece a 3 turnos y una línea nueva antes
de tener caja): mirar si es el bot o si hace falta un camino intermedio; un arranque más chico para quien no tiene
socios.

### Parte 6 — biotecnología: medicamentos y dispositivos médicos (2026-12-11)

- **Familia nueva "biotec"** (pantalla "Pipeline"), con dos rubros: medicamentos y dispositivos médicos. No se
  vende nada durante años: la empresa es un conjunto de **candidatos** (en dispositivos, "productos") que pasan por
  etapas. Medicamentos: descubrimiento, preclínico, fase I, fase II, fase III y aprobación. Dispositivos: diseño y
  prototipo, ensayos de banco, ensayo clínico (solo los de alto riesgo, que van adentro del cuerpo) y aprobación.
- **Cada etapa cuesta plata y tiempo, y puede salir mal.** El resultado llega un día fijo que la pantalla anuncia;
  las chances dependen de la enfermedad, del diseño del ensayo (chico, normal o grande), de la gente y de la calidad
  del laboratorio. Se puede pausar, reanudar, abandonar y buscar candidatos nuevos (hacia enfermedades raras o
  comunes; en dispositivos, riesgo moderado o alto).
- **Tres caminos con farmacéuticas y empresas de equipos:** licenciar (pagan al firmar, en cada etapa y un
  porcentaje de las ventas), una sociedad (ponen la plata de la etapa y se quedan con parte) o vender el candidato.
  Las ofertas llegan solas cuando algo sale bien, o se busca socio pagando la búsqueda.
- **Arranque:** mesada en una incubadora (barata, se paga cada puesto ocupado, entran 6) o laboratorio propio
  (caro, tarda en armarse, entran 20 o 25). El primer candidato viene de la universidad: la primera etapa sale la
  mitad, pero la universidad se queda con un porcentaje de las ventas y de las licencias.
- **Aprobación por país** (la agencia de cada uno), exclusividad que vence y después genéricos o copias. Al aprobar
  se sortea **cómo lo recibe el mercado** (de "muy bien" a "frío"): el mismo producto puede vender mucho o poco, y
  la pantalla lo dice. **Hay un tope de precio**: pasando 1,25 veces lo habitual, los seguros y las obras sociales
  dejan de cubrirlo y las ventas caen fuerte.
- **Dispositivos:** el equipo se vende o se presta al hospital y el negocio está en los descartables; se llega a
  los hospitales con vendedores propios o con distribuidores (que se quedan con un tercio).
- **Plata:** rondas medidas por lo avanzado del candidato más maduro y el valor del pipeline (no por ventas);
  fondos especializados nuevos (Ceibo Bio Ventures y Quebracho Life Sciences en la Argentina; Marrowstone Bio,
  Bluegill Bio Partners y Halcyon Ridge Life Sciences en EE. UU.); subsidios (federal de investigación biomédica,
  Fondo Argentino de Biotecnología Aplicada) y aceleradoras (Benchline Bio y una argentina nueva, Cauce Bio).
- **Valuación por valor esperado (rNPV):** lo que valdría cada candidato si llega, por la chance de llegar, menos lo
  que falta gastar. Un fondo **no paga entero el valor de algo que recién empieza**: paga entre 30% (todo en el
  laboratorio) y 100% (algo ya aprobado), según lo avanzado. Cuando ya hay ventas, se valúa por ventas, **sin contar
  los pagos únicos de licencias** (antes una licencia grande hacía parecer enorme a la empresa un año).
- Eventos propios: la agencia frena un ensayo, un efecto adverso grave, piden más datos, cuesta conseguir
  pacientes, datos dudosos en un hospital, datos preliminares alentadores, un experimento que no se repite, un
  competidor llega primero, desafían la patente, una empresa grande te busca, un congreso, los seguros aprietan el
  precio, un hospital quiere probar el equipo, falla en un lote, una guía médica te recomienda.
- **Interfaz:** se recorrieron Fundar, Pipeline, Equipo e Inversores en compu y celular. Se arregló: el equipo
  clínico y la administración ahora dicen que se arman solos (antes mostraban un control que no hacía nada), las
  áreas vacías ya no muestran una "ocupación", el laboratorio dice cuánta gente piden los candidatos, la recepción
  del lanzamiento y el aviso de precio alto, el instrumento único de una ronda se muestra como texto, los montos
  típicos de cada ronda van abreviados y las etiquetas de los gráficos ya no se pisan.

**Calibración (bots, 20 años, 4 semillas; patrimonio del fundador al final):**

| Rubro y país | Resultado |
| --- | --- |
| Medicamentos, EE. UU. | Muy disperso: de casi nada a US$ 178 M. La mayoría de los candidatos falla; uno que llega cambia todo |
| Medicamentos, Argentina | La mayoría no llega a nada (falta plata para los ensayos); unos pocos llegan a algunos millones |
| Dispositivos, EE. UU. | El prolijo termina con US$ 25–52 M; el mejor caso, US$ 390 M (el azar, con un lanzamiento muy bien recibido) |
| Dispositivos, Argentina | La mayoría fracasa; los que aciertan llegan a US$ 170–245 M |

En 30 años (medicamentos y dispositivos, dos países, 6 semillas) ninguna estrategia gana siempre: el azar gana 7 de 24
y el ahorrador 5; el resto se reparte. Es el rubro más de "todo o nada" del juego, como en la realidad.

**Lo que encontraron los bots y se corrigió:** los bots sin inversores quebraban en 5 meses y el que buscaba
inversores en la Argentina nunca conseguía (no tenía caja para la due diligence): ahora postulan a subsidios y
aceleradoras, se agregó Cauce Bio y bajaron el trámite del subsidio argentino y los equipos de la incubadora. Una
biotecnológica de 12 semanas valía US$ 7,5 M (ahora el fondo paga según lo avanzado, y se sacó un doble ajuste por el
humor del mercado). En dispositivos de EE. UU. todos se volvían milmillonarios: se sumaron la recepción incierta, el
tope de precio, etapas de verificación y aprobación más caras y techos de mercado más bajos (las centrales de compra
de los hospitales reparten). Un heredero mantenía viva 30 años una empresa sin candidatos (ahora cierra al año). La
prueba "hacer trampa conviene" saltaba por ruido en un rubro de todo o nada: ahora además compara semilla por semilla
y solo falla si el tramposo le gana al prolijo en más de la mitad.

**Para revisar en la parte 7:** en la Argentina casi nadie llega al mercado con medicamentos (los ensayos se pagan en
dólares y hay pocos fondos): mirar si es realista o si hace falta un camino más (licenciar antes, un socio local).

### Parte 7 — escenas, bots de 30 años con los 14 rubros, calibración y cierre (2026-12-11)

**Escenas 2D:**
- Dos dibujos nuevos: **alarmas** (de noche: el barrio con las luces de las alarmas que titilan y se ponen rojas si
  hay un robo, la antena, la central de monitoreo con sus pantallas, operadores, camionetas y la cantidad de
  ciudades) y **comida rápida** (de día: fachada con el color de tu marca, carteles del menú, freidoras, cajas con
  su fila según la gente que espera, motos del delivery, y la obra o la clausura cuando pasan).
- El software se distingue por rubro: SaaS con sus notas en la pared, la app con un celular grande y licencias con
  la estantería de manuales y, más grande, la sala de capacitación.
- Arreglos: el tablero de números se agranda si el texto es largo, el cartel de la empresa usa el color de la marca
  y el cartel de la incubadora ya no se corta. Se revisaron las 28 combinaciones (14 rubros × 2 países) en compu y
  en celular.

**Interfaz:** las cartas del restaurante y de la comida rápida pasan a fichas en el celular (nombre y "en carta"
arriba, precio, costo y lo que deja abajo), como ya estaban las de biotecnología y la marca online. Se recorrieron
todas las secciones de alarmas, comida rápida, licencias y marca online sin errores.

**Bots:** `npm run bots` ahora juega los 14 rubros (2 países, 6 semillas, 9 estrategias: 1.512 partidas de 30
años; unos 20 minutos, o menos repartiendo con `RUBROS=` en varias terminales). Todos en verde: reglas, números con
sentido, se puede ganar y perder, y la trampa no conviene.

**Lo que encontraron los bots y se corrigió:**
- **Licencias:** cobrar el máximo ganaba 7 de 12. Faltaba el presupuesto del cliente: aunque el sistema guste,
  cuanto más caro que lo habitual, más empresas dicen que no o lo pasan al año que viene.
- **Marca online:** cobrar caro ganaba (6,5 y 3,5 de 12). Ahora el precio pesa en el carrito y en las recompras.
- **Alarmas:** el agresivo ganaba 8 de 12, con fortunas de hasta US$ 1.000 M reinvirtiendo todo. Ahora el
  vendedor también cobra comisión por los clientes que llaman solos (cotizar e instalar lleva trabajo), el kit
  cuesta lo que cuesta de verdad y en cada ciudad hay un techo: pasado un tercio de las casas y comercios con
  alarma, cada cliente nuevo cuesta mucho más (el resto ya tiene la de otro o no quiere).
- **Garantía personal:** si firmabas un préstamo con tu garantía, respondías por toda la deuda de la empresa, aunque
  la garantía cubriera una parte. Ahora cada préstamo dice hasta cuánto respondés vos (se ve en Finanzas).
- **Biotecnología:** prueba nueva de la lista del diseño: un medicamento para el Alzheimer en fase III hace valer a
  la empresa más de US$ 1.000 M sin haber vendido nada, y si el ensayo sale mal cae a casi nada (lo que queda en la caja).

**Quién terminó más rico** (168 grupos: 14 rubros × 2 países × 6 semillas): inversores 35, prolijo 28, al azar 24,
precios altos 20, agresivo 18, el que prueba trampas 17 (el juego le rechazó todas: gana por gastar poco en
publicidad), ahorrador 16, precio máximo 8, precio mínimo 3. Ninguna gana siempre; cada rubro premia otra cosa:

| Rubro | Gana más seguido | Resultado típico del prolijo en 30 años (mediana) |
| --- | --- | --- |
| SaaS | Levantar fondos (8 de 12) | EE. UU.: casi todo o nada; el mejor caso, US$ 2.400 M |
| Licencias | Repartido (el que gasta poco en publicidad, 4,5) | EE. UU. US$ 43 M; Argentina no llega (hace falta más plata de arranque) |
| App | Levantar fondos (5) y gastar poco en publicidad (4) | Casi siempre chica |
| Alarmas | Agresivo (5) | EE. UU. US$ 37 M; Argentina US$ 4 M |
| Restaurante | Levantar fondos (4,3) y azar (3,3) | Da para vivir; los gastronómicos sin plata no llegan a abrir |
| Comida rápida | Repartido | Da para vivir; algunos franquician (hasta US$ 40 M) |
| Supermercado | Ahorrador (4), precios altos (3) | Un súper deja ~3%: da para vivir, no para hacerse rico |
| Ropa | Repartido (2 de 12 cada una) | Muy dura en los dos países |
| Marca online | Agresivo (4), fondos (3) | Chica; el mejor caso, US$ 67 M |
| Aires | Precios altos (5), prolijo (3) | Gana desde el primer año, crece por sucursales |
| Electrodomésticos | Azar (5,2), prolijo (4,2) | EE. UU. US$ 12 M |
| Indumentaria | Prolijo (7,1) | EE. UU. US$ 3,5 M; Argentina US$ 1,6 M |
| Medicamentos | Levantar fondos (4) y azar (3) | US$ 5–6 M; los aciertos, US$ 60–85 M |
| Dispositivos | Repartido (2 de 12) | EE. UU. US$ 35 M; el mejor caso, US$ 750 M |

**Límites conocidos (para revisar más adelante):**
- **Alarmas en EE. UU.:** reinvirtiendo todo, el agresivo todavía llega a veces a US$ 1.000 M (otras veces se funde).
  Es el negocio de abonos: se valúa a muchas veces el abono y escala. Mirarlo con la bolsa (Fase 4) y jugando.
- **Los bots no arman cadenas:** casi nunca abren un segundo súper, local de ropa o restaurante (con ~3% de margen
  el banco presta poco y juntar para otro local lleva años). Una persona que juega sí puede; se revisa jugando y
  con comprar empresas (Fase 6).
- **Licencias en Argentina** no arranca con US$ 22 k (como dice la ficha, hacen falta US$ 100–300 k).
- **Medicamentos desde Argentina** casi nunca llega al mercado (los ensayos se pagan en dólares y hay pocos
  fondos); hoy el camino es licenciar a una farmacéutica antes de la fase III. Un socio local, más adelante.
- **Ropa en Argentina** con hiperinflación casi nadie sobrevive; marcas chicas online en Argentina, lo mismo.
- **Trasfondo gastronómico** con poca plata: no alcanza para abrir sin préstamo o socios (como en la realidad).

## Fase 7 — Mundo: épocas, tecnologías, ciclos y expansión (en curso)

### Plan

1. **Épocas e historia económica**: empezar en 1980, 1990, 2000, 2010 o hoy; la economía sigue la historia aproximada (o es al azar).
2. **Tecnologías por época**: internet, celulares, smartphones, nube, redes, autos eléctricos, IA. Habilitan rubros (la columna "Existe" de `RUBROS.md`), cambian la adopción y los costos, y a veces vuelven viejo un producto.
3. **Rubros de época**: videoclub, casa de fotos y venta por catálogo (con su final cuando llega la tecnología que los mata).
4. **Ciclo mundial y burbujas**: crisis que se contagian entre países, burbujas por rubro que se inflan y explotan, cambios de regulación.
5. **Expansión**: vender afuera (rubros digitales) y abrir filial en el otro país; más países como destino, con datos aproximados.
6. **Diario, bots, calibración y cierre.**

Decisión (2026-12-14): **se funda en Argentina o en EE. UU.**; los otros países llegan como destinos de expansión con datos
más simples. Motivo: cada país de fundación necesita sueldos de 120 puestos, sociedades, ciudades, bolsa, inversores y
magnates propios, y hay casi 300 lugares del motor que distinguen AR de EE. UU. Sumar 18 países completos costaría
varias fases; como destinos de expansión alcanza con mercado, precios, impuestos y riesgo.

Simplificación declarada: la población, los hogares y las empresas de cada país son los de hoy en todas las épocas (en
1980 la Argentina tenía 28 millones de habitantes y EE. UU. 227). La diferencia entre épocas sale de los precios, la
economía y, desde la parte 2, de las tecnologías.

### Parte 1 — épocas e historia económica (2026-12-14)

- **Datos** (`src/datos/epocas.ts`): las 5 épocas; índice de precios de EE. UU. año por año; para cada país, inflación,
  tasa y clima de inversión en tecnología por año, el dólar oficial argentino mes a mes en los saltos (1981, 1989, 2002,
  2015, 2018, 2019, 2023), los cambios de moneda (peso argentino en 1983, austral en 1985, peso en 1992), las
  recesiones fechadas con su fuerza y hitos para el diario (Malvinas, Plan Austral, hiperinflación, Bonex,
  convertibilidad, corralito, cepo, lunes negro, punto com, 2008, pandemia…). "Qué tan caro está el país en dólares"
  en cada año de inicio (la Argentina de 1980 y de la convertibilidad, cara; la de 1990, muy barata).
- **Motor** (`src/motor/mundo/historia.ts`): `aplicarEpoca` lleva el mundo al año elegido (precios = valores de 2026 ×
  índice de la época, dólar, inflación, tasas, clima de inversión); los ahorros y deudas del fundador se llevan a esa
  plata. Con historia, cada semana la fase del ciclo sale de las recesiones fechadas y cada mes la inflación, la tasa y
  el dólar salen de la tabla; los cambios de moneda llegan en su fecha (y la moneda cambia de nombre). La tasa argentina
  es la "nominal anual" que se usa en el país (12 × la tasa de un mes), así la hiperinflación no da intereses absurdos.
  Al pasar 2026, la historia se termina ("Llegaste al presente") y la economía sigue aleatoria, como antes.
- **Empezar hoy no cambia nada**: mismos números y el mismo azar que antes (las partidas guardadas siguen igual).
- **Pantallas**: en "¿Quién sos?" se elige la época y si la economía sigue la historia o es al azar; los montos del
  trasfondo se muestran en plata de esa época (y en australes si empezás en 1990). En "Vos", la moneda vigente y si
  la economía sigue la historia.
- **Tests** (`pruebas/motor/epocas.test.ts`, 6): empezar hoy no cambia; 1990 con precios y tasas de esa época; el
  dólar histórico respeta los cambios de moneda; de 1990 a 1993 llegan la convertibilidad y el peso nuevo (dólar a 1);
  al llegar al presente sigue sola; al azar desde 2000 no hay corralito.
- Recorrido de 1980 a 2028 sin empresa: los tres cambios de moneda, la hiperinflación (4.900% en 1989), el uno a uno,
  la salida de 2002 y el dólar de 2026 cerca de los datos de hoy; el balance cierra todos los años.

### Parte 2 — tecnologías por época (2026-12-14)

- **Datos** (`src/datos/tecnologias.ts`): 15 tecnologías con su año en EE. UU. y cuántos años después llegan a la
  Argentina (computadora personal, celular, internet, comercio electrónico, cámara digital, banda ancha, nube, redes,
  smartphone, streaming, billeteras, apps de delivery, auto eléctrico, solar barata, IA generativa); desde qué año
  existe cada rubro (la columna "Existe" de `RUBROS.md`: SaaS 2000, app 2008, marca online 1997, compraventa 1996,
  delivery 2010, pagos 1990, cursos online 2012, solar 2005, baterías 2015); y el tamaño del mercado de 13 rubros en
  cada época respecto de hoy (por ejemplo, el software con licencia era el doble en 2000 y la nube lo achicó; las apps
  eran el 8% en 2008; las agencias de viajes, casi el doble antes de las agencias online).
- **Motor** (`src/motor/mundo/tecnologias.ts`): `rubroDisponible` (no se puede fundar un rubro que todavía no existe;
  tampoco aparecen startups ni empresas en venta de esos rubros), `mercadoEpoca` (multiplica la demanda de esos 13
  rubros en su familia), y las noticias del año en que llega cada tecnología (primero a EE. UU., después "llega a la
  Argentina"). Desde 2026 todo vale 1: empezar hoy sigue igual.
- **Pantallas**: al fundar, los rubros que no existen en tu año aparecen al final, apagados y con el motivo ("llega
  hacia 2008, con smartphone"), y los que tienen otro tamaño de mercado lo dicen ("Mercado en 1990: 175% del de hoy").
  En "Vos", la tabla de tecnologías con su año en tu país y si ya llegaron.
- **Tests**: 2 más en `epocas.test.ts` (en 1990 no hay SaaS ni apps y el mercado de licencias es 1,3 veces el de hoy;
  de 1990 a 1997 llega internet y se abre la compraventa online).
- Simplificación declarada: las tecnologías cambian qué rubros existen y el tamaño de sus mercados; los canales y
  los costos internos de cada familia (por ejemplo, publicidad en redes en 1990) siguen siendo los de hoy. El medio
  de noticias se juega como diario digital aunque empieces antes de 1996.

## Fase 6 — Comprar y vender empresas (en curso)

### Plan

1. **Mercado de empresas**: empresas privadas inventadas en los dos países (con dueños, gente clave, deuda y
   problemas escondidos), que viven mes a mes; buscador por país, rubro, tamaño, crecimiento, rentabilidad y precio
   (también las de la bolsa) y ficha de cada una con lo que vale y su "¿de dónde sale?".
2. **Compra amistosa**: oferta con prima, negociación según el tipo de dueño, due diligence que descubre problemas,
   forma de pago (caja, deuda tipo LBO, earn-out); la empresa comprada entra al holding con gerente o pasa a ser la
   tuya; comprar un competidor e integrarlo.
3. **Compra hostil, integración y fusiones**: aviso al pasar el 5%, oferta pública, defensas (doble voto, píldora,
   comprador amigo); sinergias y choque de culturas.
4. **Que te compren a vos**: ofertas de magnates y empresas (total, parcial, solo el equipo), ofertas hostiles si
   cotizás; waterfall e impuestos; pagar con acciones propias o comprar en sociedad.
5. **Bots, calibración y cierre**.

### Parte 1 — mercado de empresas (2026-12-14)

- `src/datos/mercadoEmpresas.ts` (solo datos): cuántas empresas privadas hay por país (70 en EE. UU., 50 en la
  Argentina), cada cuánto nace una, tamaños (ventas de US$ 400 mil a 600 M en EE. UU.; de 150 mil a 180 M en la
  Argentina), tipos de dueño (familia, su fundador, un fondo, un magnate de los 100) con su apego, cargos clave,
  problemas escondidos (deuda, juicio, cliente que se va, números inflados) con su probabilidad, due diligence y
  prima base.
- `src/motor/adquisiciones/mercado.ts`: crea el mercado (muchas más chicas que grandes; margen y crecimiento según
  el sector de la bolsa; deuda de hasta unas 3 veces lo que ganan, más si el dueño es un fondo), lo hace vivir una
  vez por mes (crecimiento y margen que vuelven a su nivel con ruido y el ciclo del país; cuanto más grande, más le
  cuesta crecer; caja que sale de lo que gana después de impuestos e inversiones, intereses, pago de deuda y reparto
  a los dueños; las que pierden plata sin caja pueden cerrar; algunas salen del mercado y nacen otras, con la
  cantidad estable) y calcula lo que vale cada una con sus pasos: ganancia (dos tercios del EBITDA) × múltiplo del
  sector (crecimiento, tasas, ánimo, riesgo país) × 0,75 por ser privada + caja − deuda; si pierde plata, por sus
  ventas con mucho descuento. Los problemas escondidos no cuentan en ese valor.
- Pantalla **Comprar empresas** (🛒): buscador con filtros y tabla (en el celular, ventas y crecimiento bajo el
  nombre), ficha con valor y "¿de dónde sale?", ventas, EBITDA, deuda y caja, dueños, gente clave, "lo que no se ve"
  y gráfico de lo que vale. Las de la bolsa se pueden incluir y abren la pantalla de Bolsa.
- Formato de guardado 22 (azar propio `adquisiciones`; las partidas viejas crean su mercado al cargar); el cambio
  de moneda argentino también escala estas empresas. Partidas de ejemplo regeneradas (las viejas en `v21/`).
- Arreglo de paso: las fichas de Bolsa, Ranking y esta pantalla dejaban la pantalla en blanco al salir con la ficha
  abierta en el Chromium nuevo (el desplazamiento suave ahora devuelve algo y React lo tomaba como limpieza).
- Tests: `pruebas/motor/mercadoEmpresas.test.ts` (creación, semilla, años de vida con cantidad estable, buscador,
  cambio de moneda, guardar y cargar).

### Parte 2 — compra amistosa (2026-12-14)

- `src/motor/adquisiciones/compra.ts`:
  - **Lo que piden los dueños** (no se muestra): lo que vale × (1 + 15% de prima + su apego: familia 25%, fundador
    15%, fondo 0, magnate 35%) × cómo andan ese año (0,92 a 1,12); si pierde plata, aflojan.
  - **Ofertas**: si tu oferta llega a lo que piden, aceptan y se cierra en el acto; desde el 85%, contraofertan (8
    semanas para aceptar); abajo, rechazan, y debajo del 60% se ofenden (cuenta doble). Con tres rechazos no
    atienden por un año. El earn-out vale menos que plata hoy según el dueño (fundador 0,8; familia 0,6; magnate
    0,5; fondo 0,3).
  - **Forma de pago**: tu plata personal, más (si querés) deuda que un banco le presta a la empresa comprada
    (compra apalancada: hasta 3,5 veces lo que gana, menos lo que ya debe), más un earn-out (hasta la mitad del
    precio, se paga a los dos años si las ventas crecen 10% por año más la inflación). Honorarios de abogados y
    bancos: 2% del precio, con un mínimo de US$ 25 mil.
  - **Revisión a fondo (due diligence)**: 1,2% del valor (mínimo US$ 15 mil), unas 6 semanas; descubre cada
    problema escondido con 85% de chances y avisa con una noticia.
  - **Al cerrar**: todos los problemas escondidos pegan (deuda extra, juicio que se paga, cliente que se va,
    margen real más bajo); los conocidos ya los tenías que descontar. Cada persona clave se puede ir (22%, 34% si
    era de una familia) y se lleva clientes. La empresa entra al holding con su gerente general de siempre (si se
    queda) o uno nuevo, con rumbo "equilibrio".
- **Empresas del holding con deuda**: el modelo mensual de las empresas sin vos ahora lleva deuda aparte (paga
  intereses a la tasa del país + 4 puntos, devuelve con lo que sobra, el banco refinancia hasta 4 veces lo que gana;
  si no alcanza, quiebra) y su propio crecimiento de mercado. Su valor arranca en lo que valía con sus números reales.
- Decisión: las empresas compradas quedan siempre en el holding con un gerente (no se pueden pasar a manejar vos):
  manejarla vos exigiría armar su operación completa semana a semana con el tamaño que tiene, y eso todavía no
  existe para empresas grandes. Comprar un competidor e integrarlo pasa a la parte 3.
- Pantalla: en la ficha de cada empresa, "Comprarla" (revisión, precio, deuda, earn-out, cuánto ponés vos con su
  "¿de dónde sale?", historial de ofertas y botón para aceptar la contraoferta); en Holding, deuda y precio pagado.
  Glosario: compra apalancada y earn-out.
- Tests: `pruebas/motor/compraEmpresas.test.ts` (lo que piden, rechazos y bloqueo, contraoferta, deuda y su tope,
  revisión, una compra de cada rubro con 3 años de holding sano y guardado, earn-out, trampas).

### Parte 3 — compra hostil, integración y fusiones (2026-12-14)

- **Oferta pública por una empresa que cotiza** (`src/motor/adquisiciones/hostil.ts`, ficha de la Bolsa →
  "Comprarla entera"): elegís la prima sobre el precio de hoy y cuánto presta un banco (hasta 3,5 veces su EBITDA
  menos su deuda). Los accionistas venden si la prima pasa lo que suelen exigir (25%, más lo barata que esté la
  acción contra su valor de fondo, más 15% si tiene píldora venenosa, que tiene 30% de las empresas); la chance sube
  suave alrededor de ese punto. Si el fundador tiene acciones con más votos, no se puede. Si la prima no supera por
  10 puntos lo que exigen, el directorio la toma como hostil y en 30% de los casos consigue un "caballero blanco" que
  paga 8 puntos más: te quedás sin la empresa pero tus acciones se venden a ese precio. Los honorarios (2%, mínimo
  US$ 100 mil) se pagan siempre; después de un intento hay que esperar un año. Si sale, deja de cotizar y entra al
  holding con sus números auditados (sin sorpresas y sin el descuento de las privadas). El aviso al pasar el 5% ya
  existía desde la Fase 4.
- **Comprar un competidor** (`integracion.ts`, pantalla Marketing y competencia → columna "Comprarlo"): tu empresa
  lo paga con su caja. Sus ventas se estiman por su parte del mercado contra la tuya; vale 5 veces lo que gana (o
  0,3 veces sus ventas si pierde) más su caja, y piden 25% más. Cierra y sus clientes se reparten entre los que
  quedan; lo pagado va a una cuenta contable nueva, **valor llave** (activo). Medio año de espera entre compras.
- **Fusionar dos empresas del holding** (Holding → "Fusionar con otra"): mismo sector y país, 100% tuyas. Suman
  ventas, caja y deuda; +2 puntos de margen por ahorro; cuesta 3% de las ventas juntas; en 35% de los casos chocan
  las culturas (−4 puntos de crecimiento y −2 de margen, que se recuperan con el tiempo).
- Formato de guardado 23 (cuenta "llave" en los libros). Glosario: oferta pública y píldora venenosa.
- Tests: `pruebas/motor/integracion.test.ts`.

### Parte 4 — que te compren a vos, pago con acciones y en sociedad (2026-12-14)

- `src/motor/adquisiciones/venta.ts`: una vez por mes, cada empresa tuya (la que manejás y las del holding que
  controlás, con al menos un año) puede recibir una oferta (1 cada 30 meses en promedio, más si crece o es grande;
  nada por debajo de US$ 300 mil). Llega como decisión pendiente con 4 semanas para contestar:
  - **Toda la empresa**: una empresa del mismo sector de la bolsa (prima 15% a 45%, porque ahorra costos al
    juntarlas) o un magnate de los 100 (0 a 25%). Muestra cuánto te tocaría según el waterfall.
  - **Una parte**: un magnate compra 10% a 25% de la empresa de tus acciones (secundaria, con el impuesto a la
    ganancia; avisa si perdés la mayoría).
  - **Solo el equipo**: si la empresa vale poco frente a su gente (desde 5 personas), una empresa del sector paga
    US$ 40 a 110 mil por persona; el producto se apaga.
  - Opciones: aceptar, **pedir más** (50%: suben 5% a 15% una sola vez; si no, la retiran) o rechazar (también si
    no contestás); después de un no, seis meses sin ofertas por esa empresa.
  - Si no tenés la mayoría de los votos, los inversores aprueban la venta solo si recuperan lo que pusieron.
- **Oferta hostil** (solo si tu empresa cotiza y no tenés la mayoría de los votos; más probable si la acción cayó
  25% en el año): prima de 25% a 50%. Podés vender tus acciones, **pelear** (la empresa paga bancos y abogados, 0,5%
  de lo que vale, y adopta una píldora venenosa que baja la acción 5%), **buscar un comprador amigo** (50%: paga 5% a
  12% más) o dejar que decidan los accionistas. La chance de éxito sale de la prima frente a lo que suelen pedir
  (30%), tus votos, la pelea y la píldora, con su "¿de dónde sale?".
- **Al vender**: la empresa que manejabas pasa a su versión "sin vos" para repartir la plata con el waterfall (tu
  vesting se acelera); si cotizaba, deja de cotizar. A tu bolsillo, después del impuesto a la ganancia de capital.
- **Pagar con acciones**: al comprar una empresa privada podés pagar parte con acciones tuyas de una empresa que
  cotiza (pasado el lock-up, al precio de hoy); los vendedores pasan a ser sus accionistas y les valen algo menos que
  efectivo (fundador y magnate 0,9; fondo 0,85; familia 0,8).
- **Comprar en sociedad**: en compras grandes (desde US$ 1 M sin la deuda) un fondo pone hasta el 49% de la plata y
  se queda con esa parte (dividendos y venta); armar la sociedad cuesta US$ 20 mil.
- Arreglos de paso: vender acciones a un inversor (secundaria) pasaba la plata a tu bolsillo sin convertir la
  moneda si la empresa era de otro país; el aviso de venta de una empresa sin vos mostraba tu neto en la moneda
  equivocada.
- Pantallas: la decisión en Noticias y decisiones; en Holding, "Ofertas que te hicieron" (en el celular, sin fecha
  ni tipo); en la ficha de compra, el socio (deslizador) y el pago con acciones.
- Tests: `pruebas/motor/ventaEmpresas.test.ts` (vender toda, inversores que no aprueban, rechazo y vencimiento,
  pedir más, parte, equipo, hostil peleando y vendiendo, compra con socio, compra con acciones, guardado).

## Fase 5 — Patrimonio y ranking (terminada el 2026-12-14)

Plan (un commit por parte):

1. **Patrimonio e inversiones simples** — hecha.
2. **Lujos** — hecha.
3. **Los 100 magnates inventados y el ranking** — hecha.
4. **Inversor ángel y fondo propio** — hecha.
5. **Holding con gerentes**: tener varias empresas a la vez, dejando a un gerente a cargo de las que no manejás — hecha.
6. **Bots, calibración y cierre de la fase** — hecha.

### Parte 6 — bots, calibración y cierre (2026-12-14)

- **Los bots usan la Fase 5** (`pruebas/bots/patrimonio.ts`): guardan unos meses de costo de vida y el resto lo
  invierten según la estrategia (el ahorrador, plazo fijo y oro; el sensato, inmuebles, bonos y plazo fijo; el
  agresivo y el que busca inversores, bonos de más riesgo y startups como ángel; el que busca inversores arma su
  fondo; el azaroso, cualquier cosa, y a veces vende). El agresivo se compra lujos; el sensato, una casa cuando es
  rico. El sensato, el agresivo y el de precio alto dejan su empresa a un gerente cuando tiene 8 años y gana plata, y
  fundan otra; cambian al gerente si es flojo y ponen plata si la caja se achica. El patrimonio de los bots ahora
  es el neto completo (inversiones, lujos, startups, fondos y cada empresa).
- **Resultado** (`npm run bots`, 4.428 partidas de 30 años, 41 rubros): sin reglas rotas. 1.094 empresas delegadas
  (960 seguían en el holding al final), 25.617 cheques a startups, 109 fondos levantados, 857 lujos, 188 salidas a
  bolsa. Ninguna estrategia domina: la que más veces terminó primera (agresivo) ganó el 25% de las partidas. El
  patrimonio más alto fue de US$ 6.800 millones (compraventa); para entrar al ranking hacen falta unos US$ 10.200
  millones: ningún bot llegó en 30 años.
- **Lo que encontraron y se corrigió**:
  - Una empresa con gerente crecía sin freno: un software de US$ 3 millones de ventas llegaba a US$ 8.500
    millones en 20 años y el bot, a US$ 92.000 millones. Ahora, sin vos, cuanto más grande es una empresa menos
    crece (y menos suma el gerente), y es más estable; el crecimiento vuelve más rápido a lo normal. El mismo
    software llega a unos US$ 460 millones.
  - Sin vos, toda empresa iba hacia un margen de 10%: un supermercado que ganaba 1% pasaba a ganar 16% y su valor
    se multiplicaba por 50. Ahora cada una tiende al margen que tenía con vos (entre 3% y 12%; el software, 20%).
  - Vender una "parte" inválida de un inmueble (por ejemplo, 5 veces el inmueble) se aceptaba: ahora se rechaza.
  - Pruebas: el bot tramposo juega exactamente como el sensato salvo las trampas (las que se aceptan recortadas se
    deshacen después de controlarlas), así la comparación mide solo las trampas.
- Prueba nueva en `pruebas/motor/holding.test.ts`: una empresa enorme con gerente no se duplica en 5 años.
- Rendimiento: avanzar un trimestre con los 100 magnates, las startups y el holding tarda menos de 35 ms en todas
  las partidas de ejemplo.

### Parte 5 — holding con gerentes (2026-12-14)

- **Pantalla Holding** 🏢: elegís una de 3 candidatas o candidatos a gerente general (habilidad, estilo, lealtad,
  sueldo según el tamaño de la empresa; en la Argentina cobran menos). La lista cambia cada trimestre.
- **Delegar es para siempre**: la empresa pasa a manejarse sola (modelo agregado, como las que te sacó el directorio)
  y vos quedás libre para fundar otra. El valor no salta al delegar: arranca de lo que valía con vos.
- **Rumbo**: objetivo (crecer, ganar plata, cuidar la caja), presupuesto (chico, normal, grande), riesgo y cuánto
  de la ganancia se reparte. El gerente lo cumple mejor o peor según su habilidad; los flojos se mandan macanas.
- **Dividendos trimestrales** a tu bolsillo (con impuesto) por encima de una reserva de caja; aviso si la caja baja.
- **Cambiar de gerente** (indemnización de medio año y un trimestre de transición), **poner plata** de tu bolsillo
  y **vender la empresa** a un comprador (si tenés la mayoría y no cotiza en bolsa).
- Si controlás la empresa, los inversores ya no pueden forzar una venta.
- Arreglo: la venta de una empresa sin vos pagaba en la moneda equivocada si eras de otro país; ahora se convierte.
- Prueba: `pruebas/motor/holding.test.ts`.

### Parte 4 — inversor ángel y fondo propio (2026-12-14)

- **Startups del mundo** (datos en `src/datos/startups.ts`): nacen unas 2 por mes en EE. UU. y 1 en la Argentina, en
  12 rubros con su idea y sus fundadores; cada una tiene una calidad oculta que se intuye por cómo crecen sus ventas.
  Levantan rondas de pre-seed a Serie D (valuaciones y cupos de referencia; la Argentina más chicas), se quedan sin
  plata y cierran, consiguen puentes o rondas para abajo, las compran o salen a bolsa (más con buen clima). En cada
  ronda se agranda el pool de opciones (diluye). Hay unas 150 a 200 vivas a la vez.
- **Ángel**: te invitan a rondas según tus contactos con inversores y tu reputación como inversor (a las mejores cuesta
  más entrar; a las de afuera, más); si ya sos accionista, siempre te invitan a poner tu parte. Cheque mínimo US$ 25
  mil (AR 10 mil). Desde la Serie A podés vender tu parte con 30% de descuento. En una venta, si no alcanza para
  devolver lo invertido, se reparte por lo que puso cada uno (preferencia); si sobra, por acciones. Impuesto a la
  ganancia al cobrar.
- Calibración: un ángel que pone en todo lo que lo invitan (unas 250 startups en 15 años) termina entre 1,2 y 1,8
  veces lo que puso; tres de cada cuatro cierran y la mejor paga 40 a 130 veces.
- **Reputación como inversor** (0 a 100): baja un poco con cada cierre, sube con las buenas salidas y con fondos que
  devuelven mucho; suma algo tu fama de empresario.
- **Tu fondo de capital de riesgo**: con reputación 25 y al menos 3 inversiones, salís a levantar (tamaño razonable
  según tu reputación: de US$ 15 M a mil millones); tarda 6 a 12 meses y conseguís más o menos según reputación,
  fondos anteriores y clima (menos del 40%: no se arma). Ponés 2%, cobrás 2% por año (menos el equipo) y 20% de carry
  después de devolver la plata; 5 años de inversión y 10 de vida; al final lo que queda se vende con 30% de descuento.
  El equipo puede invertir solo (repartiendo a lo largo de los años y guardando para seguir poniendo) o vos elegís.
  Calibración: un fondo de US$ 55 M terminó entre 0,9 y 3,1 veces.
- **Pantalla nueva "Startups"** (🚀): rondas para vos (con tu plata o con el fondo), tus startups con su historia,
  tu fondo (tamaño, invertido, múltiplo, comisiones, carry, gráfico) y cómo terminaron tus inversiones. Entran al
  patrimonio como ilíquidas (a la valuación de la última ronda) y tu 2% del fondo; las comisiones aparecen en tu
  bolsillo. Glosario: fondo de capital de riesgo, carry, comisión de manejo, múltiplo del fondo, reputación.
- Formato de partida 21 (azar propio); partidas viejas en `pruebas/partidas/v20/`. Tests: `pruebas/motor/startups.test.ts`.

### Parte 3 — los magnates y el ranking (2026-12-14)

- **112 magnates inventados** en `src/datos/magnates.ts` (100 de EE. UU. y 12 de la Argentina), con nombre, edad,
  personalidad (visionario, tiburón, conservador, apostador, heredero tranquilo), historia (fundó, heredó, compró o es
  cofundador) y de dónde sale su plata: partes de empresas de la bolsa del juego, empresas privadas de un rubro,
  inversiones diversificadas y deudas. El 1 arranca con unos US$ 280 mil millones y el 100 con unos US$ 10 mil millones
  (en escala parecida a la real). Los argentinos más ricos (US$ 2 a 7 mil millones) quedan debajo del 100.
- **Sus fortunas se mueven solas cada mes**: las acciones que tienen siguen el precio de la bolsa (si vos comprás o
  vendés, mueve lo mismo que ellos), las privadas siguen el índice de su sector (las argentinas, al índice argentino en
  dólares), lo diversificado sigue al índice de su país. Gastan, pagan intereses, venden partes (y bajan el precio),
  compran empresas, los apostadores se endeudan y a veces quiebran.
- **Mueren** según la edad (tabla aproximada) y **heredan** sus hijos o hijas, con 25% de impuesto a la herencia en
  EE. UU.; aparecen **fortunas nuevas** (más cuando el software está de moda). En 30 años de prueba el 1 termina entre
  US$ 0,5 y 1,4 billones y el 100 entre 17 y 28 mil millones; unas 40 fortunas nuevas, algunas quiebras.
- **Pantalla nueva "Ranking"** (🏆): puesto, cambio desde el mes pasado, nombre, edad, país, fortuna, fuente principal y
  rubro; tu fila resaltada, cuánto te falta para entrar o para pasar al de arriba, tu mejor puesto; filtros por país y
  rubro (con filtro se ven también los de abajo del 100, como los argentinos). Tocando un nombre se abre su **ficha**:
  historia, personalidad, de dónde sale su fortuna (y si podés comprar sus acciones), deudas, gráfico trimestral y lo
  último que le pasó.
- Noticias: nuevo número 1, muertes y herencias, grandes ventas (si están entre los 30 primeros), cuando entrás o salís
  del ranking y cuando subís 5 puestos o más. Logros nuevos: entrar al top 100, al top 10 y ser el número 1.
- El cambio de moneda argentino no mueve las fortunas en dólares. Formato de partida 20; las partidas viejas
  (`pruebas/partidas/v19/`) reciben los magnates al cargarse.
- Tests: `pruebas/motor/magnates.test.ts` (creación y orden, entrar al ranking, muertes y herencias, cambio de moneda,
  guardado y migración).

### Parte 2 — lujos (2026-12-14)

- 18 lujos inventados en 8 categorías (casas, autos, relojes, yates, aviones, arte, islas y equipos deportivos), en
  `src/datos/lujos.ts`, con precio, gastos de compra y venta, mantenimiento por año, cuánto se gastan o valorizan,
  cuánto se sacude su precio, reputación, contactos y qué tan ostentosos son.
- Casi todos pierden valor (un auto, un sexto por año; un yate, 7%) y cuestan mantenerlos (yates 10% por año, jets
  8–12%); el arte de un maestro, los autos clásicos y los equipos de una liga que crece se valorizan, con riesgo.
- **Reputación y contactos** al comprar, con tope (12 de reputación y 15 de contactos entre todos los lujos); al vender
  se pierde la mitad de la reputación.
- **Casa propia donde vivís**: tu costo de vida baja 25% (ya no pagás alquiler).
- **Equipos deportivos**: ponen plata todos los meses; cada año una temporada buena o mala mueve su valor, su caja y
  tu reputación.
- **Críticas**: si tu empresa pierde plata o despide gente, o si los lujos son más del 40% de lo que tenés, los diarios
  te critican (reputación −3; si la empresa tiene inversores, el directorio te tiene menos confianza).
- Entran al patrimonio como ilíquidos; en una quiebra personal se entregan. Sección "Lujos" en la pantalla de
  Patrimonio; el mantenimiento aparece en tu bolsillo del mes (pantalla Vos).
- Tests: `pruebas/motor/lujos.test.ts`.

### Parte 1 — patrimonio e inversiones simples (2026-12-14)

- **Pantalla nueva "Patrimonio"** (💼 en el menú): patrimonio neto (con su cuenta paso a paso), qué parte es **líquida**
  (plata, bonos, oro, acciones que cotizan) y cuál **ilíquida** (plazos fijos sin vencer, inmuebles, tu parte de
  empresas), deudas, gráfico mes a mes, lista de inversiones con su ganancia o pérdida.
- **Plazo fijo**: plazos de cada país (AR 1 a 12 meses, EE. UU. 3 a 24), tasa de referencia más una prima por plazo,
  impuesto a los intereses en EE. UU.; no se puede cortar; puede renovarse solo.
- **Bonos** (cuatro: Tesoro argentino en pesos, bono argentino en dólares, Tesoro de EE. UU. y bonos de empresas de alto
  rendimiento): pagan intereses todos los meses; el precio baja si sube la tasa (según su duración) y el margen se
  agranda en las crisis; pueden dejar de pagar (más probable en recesión) y se recupera una parte.
- **Oro**: precio mensual con la inflación en dólares, sube con el miedo (recesión), comisión y costo de guarda.
- **Inmuebles para alquilar** (6 por país, en dólares): gastos de escritura, alquiler menos impuestos, expensas y
  arreglos, inquilinos que se van y meses vacíos (más en recesión), valor que sigue la inflación en dólares y el ciclo.
  Venderlo tarda meses (más en recesión y si es grande).
- **Préstamo con tus acciones de garantía**: AR 40% de las que cotizan y nada de las privadas; EE. UU. 50% y 20%. Si las
  acciones caen y la deuda pasa el límite, **llamado de margen**: el banco toma tu plata, vende tus acciones de la
  bolsa y después las de tu empresa (venta forzada que hunde el precio); lo que falta pasa a deuda personal.
- La plata quieta en la cuenta rinde la tasa de una cuenta remunerada de cada país (antes era una cuenta fija).
- La quiebra personal ahora también se lleva tus inversiones.
- Todo movimiento queda en tu bolsillo del mes (intereses y alquileres; préstamo), y el control de que no se crea plata
  sigue en cero. El cambio de moneda (sacarle ceros al peso) ajusta plazos fijos, costos, bonos en pesos y el préstamo.
- Formato de partida 19 (azar propio de las inversiones); partidas viejas en `pruebas/partidas/v18/`.
- Tests nuevos: `pruebas/motor/patrimonio.test.ts` (plazo fijo, bonos/oro/inmuebles sin crear plata, bono que cae con
  la tasa, llamado de margen, cambio de moneda, guardado y migración).

## Fase 4 — Bolsa (terminada el 2026-12-14)

Pedido del 2026-12-14: "seguí con lo otro, primero terminá el juego y después profundizá más en agregar rubros o
detalles". Se posterga el cierre de la tanda C y la tanda D; van las fases 4 a 9.

Plan (un commit por parte):
1. **La bolsa del mundo**: empresas que cotizan en Buenos Aires y Nueva York, precios semanales con causas, índices,
   resultados trimestrales, dividendos, quiebras y salidas nuevas; comprar y vender acciones con la plata personal.
2. **Salir a bolsa**: requisitos, preparación (auditoría, directorio, contabilidad), bancos, roadshow, precio, primer
   día, lock-up; listado directo y SPAC.
3. **Vida en la bolsa**: precio semanal de tu empresa, resultados contra lo esperado, guidance, dividendos, recompra,
   emisión, split, doble voto, activistas, deslistado y venta de acciones del fundador.
4. Bots, calibración, guardado, pulido y cierre de la fase.

### Parte 1 — la bolsa del mundo (2026-12-14)

- **Datos** (`src/datos/bolsa.ts`): 10 sectores (múltiplos, crecimiento, margen, cuánto sufren el ciclo y las
  tasas, volatilidad), 2 mercados (Bolsa de Buenos Aires: más volátil, cotiza con descuento por riesgo país,
  comisión 0,6%; Bolsa de Nueva York: comisión 0,1%), impuestos para quien invierte según dónde vive, 18 empresas
  argentinas y 42 estadounidenses inventadas, y piezas de nombres para salidas nuevas.
- **Motor** (`src/motor/bolsa/`): cada empresa tiene ventas, crecimiento, margen y deuda; su **valor de fondo** sale
  de un múltiplo de ganancia (sector × crecimiento × tasas × humor del mercado × descuento del país), o de ventas
  cuando gana poco o pierde. El precio semanal tira hacia ese valor y suma sacudones del mercado, del sector y propios
  (y caídas fuertes raras). Por mes: el crecimiento se acerca al del sector y frena con el tamaño, las que pierden
  maduran, hay sucesos (ensayos de biotecnológicas, escándalos, pierden terreno, sorpresas), quiebras (pierde plata
  con mucha deuda), splits y salidas nuevas. Por trimestre: resultados contra lo esperado mueven el precio (hasta
  ±20%) y se pagan dividendos. Índices por país y por sector, ponderados por tamaño, base 1000.
- **Tus acciones**: se compran y venden con tu plata personal (no la de tu empresa), con comisión, impacto de las
  órdenes grandes, aviso al pasar el 5% y tope del 15% (más es comprar la empresa: fase 6). Al vender se paga
  impuesto a la ganancia según dónde vivís y de dónde es la acción; los dividendos llegan con su impuesto. Tu
  patrimonio suma la cartera. Sacarle ceros al peso ajusta precios, historial y costos.
- **Calibración (30 años, varias semillas)**: Nueva York de 1000 a unos 10.000 (≈8% por año más dividendos);
  Buenos Aires en dólares entre 5% y 8% por año con mucho más sacudón; 2 a 4 quiebras; precio sobre ganancia
  mediano entre 9 y 25.
- **Pantalla Bolsa**: índices de las dos bolsas con gráfico, tu cartera, ficha de cada empresa (métricas con su
  "¿de dónde sale?", valor de fondo, último trimestre, gráfico de dos o diez años, comprar y vender con lo que
  cuesta y lo que te queda), lista filtrable (bolsa, sector, orden) y tabla de sectores. En "Vos", la cartera entra
  al patrimonio y al cuadro del mes.
- **Guardado**: formato 18; las partidas viejas reciben la bolsa al migrar (`pruebas/partidas/v17/`).
- **Tests**: `pruebas/motor/bolsa.test.ts` (caja personal que cuadra al comprar y vender, topes, diez años con
  dividendos y precios que suben y bajan, cambio de moneda, migración).

### Parte 2 — salir a bolsa (2026-12-14)

- **Datos** (`src/datos/salidaBolsa.ts`): requisitos y costos de cada bolsa (Nueva York: ventas de US$ 40 millones y
  valor de US$ 250 millones, auditoría, controles internos, tres independientes, unos US$ 4 millones por año de costo
  de cotizar; Buenos Aires: mucho más chica y barata), siete bancos colocadores inventados (comisión, llegada a
  inversores, colocación mínima) y cinco SPAC.
- **Motor** (`src/motor/bolsa/salida.ts`): tres caminos. **Con bancos**: preparación (balances auditados, director de
  finanzas, directores independientes que entran al directorio, controles), prospecto (bancos, parte nueva, parte
  tuya), revisión del organismo, gira de dos semanas, pedidos de los inversores (según crecimiento, margen, tamaño,
  ánimo del mercado, banco, tamaño de la colocación para esa bolsa y salidas postergadas) y precio: más caro, menos
  demanda; si no alcanza, no se sale. Primer día según lo que vale y el entusiasmo de la gira; bloqueo de 26
  semanas. **Listado directo**: sin plata nueva, sin bancos ni bloqueo, primer precio con mucho ruido. **SPAC**: menos
  preparación, valuación generosa, pero el patrocinador se queda con el 20% casi gratis y los inversores rescatan
  su plata según el ánimo del mercado.
- Al salir, las preferidas y los SAFE pasan a ordinarias (reusa el cálculo de rondas), entra la plata neta de
  comisiones y la empresa aparece en la bolsa del juego con sus números reales: cada mes se actualizan ventas,
  margen, crecimiento, deuda y caja, y cada trimestre se comparan los resultados con lo que esperaban los analistas.
  Mientras cotiza, la empresa (y tu parte) vale lo que dice el precio. Logro "Tocaste la campana".
- **Pantalla**: pestaña "Salir a bolsa" en Inversores y socios: requisitos con lo que falta, costos y tiempos, avance
  de la preparación, elegir bancos o SPAC, fijar el precio viendo pedidos, plata y tu parte; y "En la bolsa" con
  precio, valor, tu parte, bloqueo, último trimestre y gráfico.
- **Tests**: `pruebas/motor/salida-bolsa.test.ts` (los tres caminos, ventana que se cierra, cancelar).

### Parte 3 — vida en la bolsa (2026-12-14)

- **Vender tus acciones**: después del bloqueo y solo en las **ventanas** (de la semana siguiente a los resultados
  hasta ocho semanas después; si ya no manejás la empresa, cuando quieras). Vender mucho de golpe baja el precio
  (1,2% por cada 1% de la empresa en Nueva York, 4% en Buenos Aires, que es chica) y el mercado lo lee como mala
  señal (hasta 15% si vendés todo lo tuyo). Comisión del corredor e impuesto a la ganancia; la venta se publica.
- **Recompra**: con la caja de la empresa, dejando seis meses de gastos; compra a los demás accionistas en
  proporción, anula las acciones, sube tu parte y el precio (señal de que está barata). Pasa por el veto del
  directorio como los dividendos.
- **Emisión**: acciones nuevas con descuento (5–6%) y comisión de bancos; baja tu parte; la acción cae (más si la
  empresa pierde plata). No se puede con el mercado en sequía o con la acción hundida.
- **Split y contrasplit**: decisión tuya (antes era automático y tenía un error: deshacía lo que valía la empresa).
  Las acciones de la bolsa son las de la tabla por un factor, así no se toca la tabla de accionistas.
- **Proyección (guidance)**: prudente, realista u optimista; cambia lo que esperan los analistas (−12%, 0, +15% sobre
  una escala que sirve también si hay pérdida) y el precio del día; se puede cambiar una vez por trimestre.
- **Dividendos** de una empresa que cotiza: el precio baja lo repartido por acción y queda en la ficha.
- **Voto múltiple**: al presentar el prospecto, tus acciones pueden votar 5 veces (Buenos Aires, lo que permite la
  ley) o 10 (Nueva York). Algunos fondos no compran (menos pedidos en la gira) y el mercado descuenta 4–6%. Con más
  de la mitad de los votos, el directorio no te puede echar; lo que vendés pasa a votar una vez.
- **Activistas** (6 fondos inventados): aparecen si la acción cayó mucho desde su mejor precio, si la empresa gana
  menos que su sector o si tiene mucha caja quieta (casi nunca si controlás los votos). Compran 4–10% y piden
  recompra, recortes o dos lugares en el directorio. Aceptás (con un compromiso que se controla) o peleás en la
  asamblea: abogados, y los votos del resto según cómo le fue a la acción y la confianza del directorio. Perder
  suma dos directores del fondo y baja 20 la confianza.
- **Te sacan de la bolsa**: Nueva York si la acción vale menos de un dólar; las dos si la empresa queda demasiado chica.
  Aviso a las seis semanas y 26 semanas para corregir (un contrasplit sirve para el precio); si no, deja de cotizar
  y sigue como empresa privada, sin los costos de cotizar.
- **Directorio**: si cotiza, la confianza también se mueve con la acción frente a la bolsa en el trimestre.
- **Pantalla "En la bolsa"**: tu parte y tus votos, aviso de la bolsa, tarjeta del activista con los votos que
  tendrías, vender (lo que te queda, cuánto cae, tu parte después), proyección, recompra, emisión y split con su
  "¿de dónde sale?". Prospecto con la opción de voto múltiple. Nueve términos nuevos en el glosario.
- **Tests**: `pruebas/motor/vida-bolsa.test.ts` (venta con bloqueo, ventana e impuesto; recompra, emisión, split que
  sobrevive al fin de mes y proyección; voto múltiple; activista hasta la asamblea; deslistado).

### Parte 4 — bots, calibración y cierre (2026-12-14)

- **Los bots salen a bolsa**: todos menos el ahorrador, cuando cumplen lo de tamaño (ventas y valor), con el banco
  de más llegada que los acepte, 15% de acciones nuevas y el precio más alto con pedidos de sobra (si no hay,
  postergan). El agresivo pide voto múltiple. Ya cotizando, los que buscan inversores, los agresivos y el de azar
  venden algo de lo suyo una vez por año en la ventana; todos contestan a los activistas según los votos y agrupan
  acciones si la bolsa avisa.
- **Resultado** (`npm run bots`, 4.428 partidas de 30 años, 41 rubros): 194 partidas salieron a bolsa,
  sobre todo en dispositivos médicos, delivery, pagos, desarrolladoras, electrónica, compraventa y alarmas; casi
  ninguna en restaurantes, comercios o colegios (no llegan al tamaño). Sin reglas rotas. En software, los que buscan
  inversores llegan a empresas de US$ 700–1.000 millones de ventas y patrimonios de US$ 1.000–1.800 millones.
- **Ajuste**: el tope de "patrimonio absurdo" de los bots pasa de US$ 5.000 a 20.000 millones: una empresa de
  delivery que sigue creciendo sin vos (US$ 4.300 millones de ventas) deja al fundador con US$ 14.000 millones,
  que es un éxito enorme pero posible. Si el directorio te echa a mitad de la preparación, la salida a bolsa se frena.
- **Pendiente para mirar jugando**: los bancos que cotizan se valúan por su ganancia como las demás (en la realidad
  se miran por su patrimonio); las empresas que siguen sin vos no salen a bolsa solas.


## Fase 3 — Más rubros, tanda C (en curso)

Plan (un commit por parte): 1) turismo (hotel y agencia de viajes); 2) educación (colegio y cursos online);
3) logística (cargas, paquetería, aerolínea); 4) medios (videojuegos, cine y series, noticias); 5) energía
(petróleo y gas, parque solar, baterías); 6) escenas, bots de 30 años con los 41 rubros, calibración, pulido y cierre.

### Parte 1 — turismo: hotel y agencia de viajes (2026-12-13)

Familia nueva `turismo` (`src/motor/familias/turismo.ts`), con dos rubros que son solo datos
(`src/datos/rubros/hotel.ts`, `agencia-viajes.ts`) y 12 eventos propios (`src/datos/eventos/turismo.ts`).

- **Hotel:** se elige un destino (playa, montaña, ciudad, parques; 5 por país), cada uno con su curva de ocupación
  mes a mes, tarifa y competencia. La noche que no se vende se pierde. Tres tarifas (alta, media, baja), precio
  dinámico, canales con comisiones distintas (directo, agencias online, mayoristas que pagan 30% menos pero a 6
  semanas), desayuno y restaurante, reseñas, desgaste de las habitaciones que obliga a renovar. Edificio alquilado
  (amoblado: poca inversión y alquiler fijo) o comprado (mucha plata o deuda, sin alquiler). Se pueden abrir más
  hoteles en otros destinos para repartir la temporada. Recepción 24 horas: los hoteles chicos ganan poco.
- **Agencia de viajes:** paquetes con su temporada y anticipación (egresados: un año antes). Cobra al reservar y
  le paga a los proveedores cerca del viaje: esa plata (ingresos diferidos) financia, pero si el dólar sube antes el
  margen se achica (en la Argentina, el dólar caro frena los viajes afuera y llena los nacionales). Cupos
  garantizados más baratos que se pierden si no se venden. Ingresos brutos sobre el margen, no sobre el total.
  Viajes de empresas por un fee. La gente compara el mismo paquete entre agencias y contra las online: subir el
  margen cuesta muchos pasajeros.
- Trasfondo nuevo "Gerenciaste un hotel" y conocimiento de turismo (formato de guardado versión 13).
- Calibración: la agencia al principio dejaba ganar siempre al que cobraba más caro (la gente casi no comparaba);
  se subió cuánto compara entre agencias. Bots a 15 años en 4 semillas: ninguna estrategia gana siempre en los dos.
- Pantalla: tarjeta por hotel con la temporada de su destino en barras, tarifas contra las de la zona y la demanda
  esperada; en la agencia, tabla de paquetes con el margen, cupos y los viajes vendidos que todavía no salieron.

### Parte 2 — educación: colegio y cursos online (2026-12-13)

Familia nueva `educacion` (`src/motor/familias/educacion.ts`), con dos rubros que son solo datos
(`src/datos/rubros/colegio.ts`, `cursos-online.ts`) y 14 eventos propios (`src/datos/eventos/educacion.ts`).

- **Colegio:** vive del calendario escolar de cada país (en la Argentina, clases de marzo a diciembre e inscripción
  desde agosto; en EE. UU., de septiembre a junio e inscripción desde enero). Se alquila un edificio, se habilita
  (meses de trámite) y recién se cobra cuando empiezan las clases. La matrícula se cobra al inscribir, pero es una
  deuda con las familias (ingresos diferidos) hasta que arrancan las clases; si la habilitación no llega a tiempo, se
  devuelve. Los chicos pasan de grado cada año, los últimos egresan y entran nuevos sobre todo en los grados de
  entrada. Cada división necesita aula y docentes (contratados solos según las divisiones, con sueldo de convenio);
  una división medio vacía cuesta casi lo mismo que una llena. Cuota que el jugador ajusta por inflación (subirla de
  más espanta en la reinscripción), becas, morosidad, alumnos por aula (más margen, peores resultados), propuestas
  (bilingüe, doble jornada, deportes, tecnología), ampliar el edificio y abrir la secundaria. Calidad → resultados →
  reputación, que tarda años. Eventos: paro docente, paritaria, tope a las cuotas, inspección, escándalo, pandemia.
- **Cursos online:** cada curso se graba una vez con el equipo de contenidos (o se edita el de un instructor, más
  barato y con calidad incierta) y se vende sin límite, pero envejece (los de tecnología rápido) y hay que
  actualizarlo. 7 temas con su demanda, tendencia y precio; compiten plataformas y las gigantes con descuentos
  enormes. Venta por curso (con devoluciones y reparto con el instructor) o suscripción mensual (con bajas);
  licencias para empresas cobradas por adelantado. Los tutores hacen que la gente termine el curso, y eso sube la
  calificación. Desde la Argentina, los cursos en español se venden en toda Latinoamérica.
- Trasfondo nuevo "Dirigiste un colegio" y conocimiento de educación (formato de guardado versión 14).
- Calibración con bots: el colegio arrancaba con demasiados alumnos de golpe o con casi ninguno; se ajustó cómo
  elige una familia (recorre los colegios del barrio, aunque no los conozca por publicidad) y cuánto le importa la
  cuota (antes ganaba siempre el más caro). Los cursos arrancaban con un mercado que se multiplicaba sin techo y el
  nivel "profesional" convenía siempre: la moda ahora como mucho duplica la demanda y el profesional suma menos
  calidad. Bots a 15 años en 4 semillas: ninguna estrategia gana siempre en los dos rubros. Montar un colegio pide
  bastante capital y casi dos años sin ganar: el juego lo avisa en la previsión de caja al fundar.
- Pantalla: el colegio muestra el año lectivo en una tira de meses, los grados por nivel (con divisiones, quién
  sigue, vacantes y familias sin lugar), la cuota contra la de la zona, propuesta y edificio; los cursos, el catálogo
  con su calidad y calificación, el formulario para grabar uno nuevo, precios, empresas y la demanda por tema.

### Parte 3 — logística: transporte de cargas, paquetería y aerolínea (2026-12-13)

Familia nueva `logistica` (`src/motor/familias/logistica.ts`), con tres rubros que son solo datos
(`src/datos/rubros/cargas.ts`, `paqueteria.ts`, `aerolinea.ts`) y 15 eventos propios (`src/datos/eventos/logistica.ts`).

- **Lo común:** una flota de vehículos con edad, estado, uso y taller; se compran usados o nuevos (con prenda: 30% y
  36 cuotas) o se toman en leasing. Mantenimiento preventivo (más caro, menos roturas) o correctivo. El combustible
  sube y baja con el petróleo y se puede fijar el precio por 26 semanas. Accidentes y roturas sacan vehículos de
  servicio. Las tarifas del mercado siguen a la economía y al combustible.
- **Transporte de cargas:** cada camión trabaja en una ruta entre ciudades (largas: más km cobrados; cortas: más
  tiempo cargando). Viajes sueltos al precio del día o contratos dedicados de un año a precio fijo, que si no se
  cumplen se pierden. Lo que más come el margen es volver vacío. Cosechas, paros de camioneros y robos de carga.
  Se puede pasar a fleteros los viajes que no llegás a hacer.
- **Paquetería:** centro de distribución con capacidad diaria (se amplía), zonas de reparto con distinta densidad
  (más paquetes por parada, más barato cada uno), camionetas por zona y repartidores flex para los picos (Hot Sale,
  Cyber Monday, fin de año). Tiendas chicas a precio de lista o grandes que pagan menos y exigen 95% a tiempo.
- **Aerolínea regional:** rutas de cabotaje reales con su demanda, temporada, rivales y low cost. Se arranca con
  aviones alquilados con tripulación (caro por hora y con un mínimo de horas por mes); con el certificado de
  operador propio (más de un año de trámite) se pueden tener aviones y gente propios. Frecuencias, tarifa con
  gestión de ingresos (lleno: los últimos asientos más caros), pasajes cobrados semanas antes de volar (ingresos
  diferidos) y cancelaciones si faltan aviones. Se gana entre 75 y 80% de ocupación para arriba.
- Trasfondo nuevo "Manejaste una empresa de transporte" y conocimiento de logística (formato de guardado versión 15).
- Calibración: la aerolínea en EE. UU. al principio facturaba 44 millones con un avión (la elección de los
  pasajeros casi no miraba el precio); se reescribió cómo se reparte una ruta (frecuencias contra rivales, servicio y
  precio, que pesa muchísimo) y se ajustaron tarifas y tasas. En la Argentina perdía plata volando llena por tasas
  de aeropuerto muy altas; se bajaron. Se corrigió que en una crisis bajaban las tarifas de los rivales pero no las
  tuyas. En la Argentina una aerolínea chica es muy difícil: en una crisis con devaluación los costos en dólares se
  disparan y un avión alquilado no se puede achicar; varios bots quiebran a los 2-4 años y alguno dura 8.
  Cargas y paquetería: bots a 15 años en 3 semillas, ninguna estrategia gana siempre.
- Previsión al fundar: si en la simulación la empresa quebraba antes de la semana 13, se medían como "gasto semanal"
  las indemnizaciones de la quiebra; ahora se mide solo con la empresa en marcha.
- Pantalla "Flota y rutas": cómo viene, dos gráficos por rubro, flota (con comprar, leasing o alquilar con
  tripulación), combustible y taller, y lo propio de cada rubro: rutas y contratos; centro y zonas; rutas aéreas con
  avión, frecuencias, precio y el trámite del certificado. Escenas nuevas: playa de camiones, centro de
  distribución y aeropuerto.

### Parte 4 — medios: videojuegos, cine y series, medio de noticias (2026-12-14)

Familia nueva `medios` (`src/motor/familias/medios.ts`), con tres rubros que son solo datos
(`src/datos/rubros/videojuegos.ts`, `cine.ts`, `noticias.ts`) y 16 eventos propios (`src/datos/eventos/medios.ts`).

- **Videojuegos:** cada juego se hace con el equipo durante meses (semanas-persona según tamaño y plataforma) y casi
  siempre se alarga. Su calidad real no se sabe hasta que sale: el equipo ve una estimación con margen de error que
  se achica con el avance. Se puede pulir (más trabajo, más calidad) o lanzar antes (sale con errores). Las ventas
  son un pico de semanas y una cola larga; la tienda se queda el 30%; rebajas a mitad de precio con espera entre
  una y otra; temporada fuerte a fin de año. Gratis con compras: jugadores que se van yendo, ingreso y servidores
  por jugador. Una editora adelanta la plata en hitos y se cobra de las ventas. Los éxitos dan secuelas. Para
  bancarse: trabajos por encargo para otros estudios. Tamaño nuevo "juego chiquito" (el primero de casi todos).
- **Cine y series:** guion → financiación (preventas a otros países, socio coproductor con honorario de producción,
  incentivo del Estado que se cobra un año después o que el banco adelanta al 85%, o el encargo de una plataforma
  que paga costo más margen) → rodaje (se puede pasar de presupuesto) → posproducción → estreno en salas (taquilla
  que se apaga en 12 semanas, a la productora le llega ~40%) o en plataforma → venta de derechos y catálogo que se
  revende años. Festivales. Entre proyecto y proyecto, la productora vive de **publicidades y videos para
  empresas** (agregado en la calibración: sin eso ninguna productora chica llegaba a su primer estreno).
- **Medio de noticias:** periodistas que publican notas; la audiencia sale de la gente que lee noticias online,
  repartida contra los sitios rivales y los grandes diarios (con rendimientos decrecientes por cantidad de notas);
  buscadores y redes cambian sin aviso (los boletines amortiguan). Publicidad automática que paga muy poco por
  página (en la Argentina, unas siete veces menos) y venta directa con vendedores. Muro poroso o cerrado y
  suscripciones con bajas. Credibilidad que sube despacio y baja rápido; línea seria, equilibrada o escandalosa
  (más tráfico, menos credibilidad, más juicios). Eventos con auspiciantes. **Pauta oficial** (solo Argentina):
  plata fija todos los meses que cuesta credibilidad.
- Trasfondo nuevo "Trabajaste en medios y videojuegos" y conocimiento de medios (formato de guardado versión 16).
- Calibración (bots a 10 años, 2 semillas, 6 perfiles): al principio el cine no vendía nunca, el diario quebraba
  en meses y los estudios de juegos se morían haciendo un juego de tres años con una sola persona. Se bajó el
  documental a US$ 180.000, el fundador de una productora produce (y escribe en sus ratos libres), se sumaron las
  publicidades, el juego chiquito y la pauta oficial, y se bajaron los costos fijos del diario. Del otro lado, un
  diario en EE. UU. llegaba a 400 millones por año en diez años: los grandes diarios ahora pesan como redacciones
  enormes y más notas rinden cada vez menos. Resultado: juegos y cine muy de éxito o fracaso (de quebrar a decenas
  de millones según la semilla); noticias en EE. UU. de 0,4 a 6 millones por año; en la Argentina un medio digital
  es un negocio chico y difícil (25 a 30 mil dólares por año).
- Pantallas "Juegos y estudio", "Proyectos y estrenos" y "Redacción y audiencia". Escenas nuevas: estudio de
  juegos, oficina de productora / set de filmación y redacción.

### Parte 5 — energía: petróleo y gas, parque solar, baterías (2026-12-14)

Familia nueva `energia` (`src/motor/familias/energia.ts`), con tres rubros que son solo datos
(`src/datos/rubros/petroleo.ts`, `solar.ts`, `baterias.ts`) y 19 eventos propios (`src/datos/eventos/energia.ts`).

- **Petróleo y gas:** se arranca comprando pozos viejos (préstamo del banco contra las reservas y cuotas al
  vendedor durante tres años). Cada pozo saca unos barriles por día que caen cada año (declinación); el barril lo
  pone el mundo (en la Argentina, un poco menos, con retenciones y precios congelados posibles). Costo por pozo,
  regalías a la provincia, pozos que se rompen y esperan a los operarios. Decisiones: estimular pozos, perforar
  nuevos (a veces salen secos), tapar los que no pagan (obligatorio y cuesta), comprar yacimientos que salen a la
  venta, entrar como socio en pozos grandes de otros, fijar el precio con una cobertura (los bancos prestan más).
- **Parque solar y baterías:** proyectos que pasan por papeles (terreno, estudios, permiso ambiental), esperan a
  que la red diga si hay lugar (puede decir que no), quedan listos para construir y ahí se venden (lo que hacen
  los desarrolladores) o se construyen con deuda del proyecto (con contrato firmado el banco presta mucho más).
  Solar: producción según el sol de cada estación, paneles que siguen al sol, crédito fiscal en EE. UU., techos de
  empresas y casas para tener plata todas las semanas. Baterías: ganan con la diferencia de precio del día (uno o
  dos ciclos, que gastan las celdas) y con contratos de capacidad; las celdas se reponen.
- Trasfondo nuevo "Trabajaste en una petrolera y en renovables" (formato de guardado versión 17).
- Calibración (bots a 10 años): al principio ninguna de las tres se podía fundar (la previsión veía la caja
  vacía antes de la primera venta). Se achicaron los primeros proyectos (solar de 1 MW, baterías de 2 MW), el
  depósito de la red pasó a ser un 20% del desarrollo y la petrolera arranca con los pozos que puede pagar. Se
  arreglaron regalías que se pagaban dos veces y dos caminos que dejaban la caja negativa (pérdida de la
  cobertura y devolver deuda al vender). Resultado: **solar** sano (la mayoría termina con 2 a 5 veces lo que
  puso; el agresivo en EE. UU. llega a millones); **petróleo** de mucha suerte con el precio del barril (en EE. UU.
  picos de 0,4 a 4 millones, con quiebras cuando el barril se cae); **baterías** es el más difícil: cada proyecto
  es una apuesta a que la red diga que sí y una empresa chica vive de vender uno por año. En EE. UU. sobreviven
  varios y algunos llegan a millones; en la Argentina la mayoría de los bots quiebra en dos o tres años (límite
  conocido: los bots no saben esperar ni achicarse; queda para revisar en el cierre de la tanda).
- Pantallas "Pozos y producción", "Parques y proyectos" y "Baterías y proyectos". Escenas nuevas: meseta con
  balancines, tanques y un equipo de perforación; filas de paneles con el sol de la estación; contenedores de
  baterías con subestación y líneas.

## Fase 3 — Más rubros, tanda B (terminada el 2026-12-13)

Plan (un commit por parte): 1) consultoras y agencias (consultora, agencia de publicidad, software a medida);
2) salud (centro médico y laboratorio); 3) fintech y bancos (financiera, pagos, banco); 4) marketplaces
(compraventa y delivery); 5) hardware (computadoras y electrónica); 6) inmobiliaria y construcción
(desarrolladora y constructora); 7) escenas, bots de 30 años con los 28 rubros, calibración, pulido y cierre.

### Parte 1 — consultoras, agencias y software a medida (2026-12-11)

Familia nueva `servicios` (`src/motor/familias/servicios.ts`), con tres rubros que son solo datos
(`src/datos/rubros/consultora.ts`, `agencia.ts`, `a-medida.ts`). Se vende tiempo de gente:

- **Pirámide**: juniors, seniors y gerentes (con nombres propios en cada rubro), cada nivel con su tarifa por hora
  y las horas que puede facturar (el resto es vacaciones, capacitación, vender y dirigir). Si falta gente de un nivel,
  otro lo reemplaza: un senior haciendo trabajo de junior se cobra como junior; un junior haciendo trabajo de senior
  tarda más y baja la calidad.
- **Pedidos y propuestas**: los traen vos, tus gerentes (con sus contactos, que tardan unos 3 años en armarse),
  tu marca, los canales y los clientes que vuelven. Prepararlas lleva horas que nadie paga; si no te alcanzan, el
  pedido se pierde. La chance de ganar sale de la calidad del equipo y la reputación contra los competidores, el precio,
  si el cliente ya te conoce, la especialidad y quién vende. Los trabajos chicos se deciden en semanas; los grandes, en meses.
- **Cobro**: por hora, precio cerrado (si se pasa de horas las ponés vos), por resultado (consultora: 70% fijo y un bono si sale bien)
  o abono mensual (cuentas, equipos dedicados, asesoría al directorio) que se renueva o no según lo contento que esté el cliente.
  El abono paga horas trabajadas: si tu equipo no las hizo, el cliente las descuenta.
- **Agencia**: compra de medios opcional (comisión entera y bonificación, pero ponés la plata antes de cobrar).
- **Software a medida desde la Argentina**: clientes del exterior que pagan en dólares, sin IVA ni ingresos brutos
  (nuevo `exportacion` en `vender`).
- **Inteligencia artificial**: cada año hace más trabajo de juniors; usarla libera horas, pero las tarifas de juniors del mercado bajan.
- Especialidad, tipos de trabajo que aceptás, mínimo de horas, descuento.
- Valuación: 5–8 veces el EBITDA, más con abonos y crecimiento, menos si depende de vos o de un cliente grande.
- 11 sucesos propios (un gerente se va con clientes, una firma grande se lleva seniors, proyecto que se pasa,
  el cliente más grande cambia de proveedor, recortes en recesión, IA nueva, premio creativo, caso de éxito,
  reclamo profesional, cliente en concurso, anunciante que no paga los medios).
- Pantalla "Proyectos" (`OperacionServicios.tsx`), escena de oficina con sala de reuniones y consultores que salen
  con maletín, 9 términos nuevos del glosario, trasfondo nuevo "Trabajaste en una consultora grande",
  conocimiento `servicios` en todos los trasfondos (migración del formato 6 al 7).

**Cambio que afecta a todos los rubros argentinos**: el tipo de cambio real ahora vuelve de a poco a su nivel
(antes, una devaluación podía quedar para siempre y dar márgenes de 80% a quien cobra en dólares). Motivo: en la
realidad, después de una devaluación los precios suben y el dólar "se abarata" en unos años.

Calibración (bots, 15 años, 3 semillas, 9 estrategias): hubo que frenar el crecimiento explosivo (había
firmas de US$ 2.500 millones en 15 años). Las causas que se modelaron: el mercado tiene un tamaño (no todas las
empresas contratan afuera), los contactos de los gerentes se superponen (cada socio nuevo suma menos), los clientes
recomiendan de a poco, y la gente recién contratada baja la calidad cuando ya hay un equipo que enseñar.
Resultado: en EE. UU. las mejores firmas llegan a US$ 50–300 millones de facturación en 15 años y muchas
quedan chicas o cierran; en la Argentina, una consultora local es difícil (mercado chico) y el software a medida que
exporta puede llegar a US$ 5–10 millones. Ninguna estrategia gana siempre.

Límites conocidos: la agencia en EE. UU. con trasfondo vendedor es la más fácil del juego (habría que revisarlo en el
pulido de la tanda); los bots no saben achicar la firma a tiempo (muchas "quiebras" en la Argentina son por eso).

### Parte 2 — salud: centro médico y laboratorio (2026-12-12)

Familia nueva `salud` (`src/motor/familias/salud.ts`), con dos rubros que son solo datos
(`src/datos/rubros/centro-medico.ts`, `laboratorio.ts`). Lo propio de la salud es que **el que se atiende casi nunca es el que paga**:

- **Quién paga**: particulares (pagan en el momento, al precio que pongas), seguros privados / prepagas (pagan su
  arancel, semanas después, y rechazan parte de lo facturado si la administración no da abasto) y el Estado
  (Medicare y Medicaid / PAMI: mucho volumen, arancel bajo, pago lento). Entrar en la cartilla de cada uno lleva un
  trámite; en la Argentina los aranceles se atrasan con la inflación y se renegocian en enero. Opción de cápita.
- **Médicos**: de planta (sueldo fijo, atienden más rápido, se quedan) o por prestación (se llevan un porcentaje y
  cobran cuando cobra el centro; si ganan poco, se van). Especialidades con distinta escasez. Enfermería, recepción
  y administración ponen el techo de pacientes.
- **Equipos**: ecógrafo, rayos, mamógrafo, tomógrafo y resonador (centro); química, hematología, inmunoensayo,
  microbiología y biología molecular (laboratorio). Al contado, en cuotas o en comodato (el proveedor presta el equipo
  y cobra más caro cada reactivo). Sin el equipo, el estudio se deriva y se pierde parte del paciente.
- **Laboratorio**: los extraccionistas atienden, los técnicos procesan, los bioquímicos validan; lo que no se hace
  en casa se deriva a terceros. Crece abriendo puntos de extracción.
- **Sedes**: obra y habilitación antes de abrir, consultorios que se amplían, horario comercial, extendido o
  guardia 24 h; acreditación de calidad (mejores aranceles, menos rechazos).
- **Previsión al fundar**: en salud mira 40 semanas y no se conforma con la primera venta: avisa si la caja se acaba
  antes de que los cobros a los seguros alcancen para los gastos.
- 10 sucesos propios (un seguro baja el arancel o deja de derivar, mala praxis, epidemia, equipo roto, renuncia un
  médico, inspección, faltan enfermeros, aranceles atrasados, nota elogiosa). Pantalla "Centro de salud" /
  "Laboratorio" con tablas que en el celular pasan a fichas, escena propia, 7 términos nuevos del glosario y
  trasfondo "años en un hospital" recomendado.

Calibración (bots de 30 años, 3 semillas, 9 estrategias): el centro médico en la Argentina sobrevive manejado con
cuidado (los agresivos quiebran); en EE. UU. es un buen negocio que crece por sedes. El laboratorio argentino es
difícil (reactivos en dólares y aranceles atrasados): muchas estrategias quiebran en pocos años. Todos los casos
pasaron las invariantes.

Límites conocidos: las estrategias con inversores en salud de EE. UU. llegan a decenas de millones quizás demasiado
rápido (revisar en la parte 7); arrancar en Nueva York pide socios o un préstamo además de los ahorros.

### Parte 3 — fintech y bancos: financiera, empresa de pagos y banco (2026-12-12)

Familia nueva `fintech` (`src/motor/familias/fintech.ts`), con tres rubros que son solo datos
(`src/datos/rubros/financiera.ts`, `pagos.ts`, `banco.ts`). Lo propio: **la plata que se mueve no es tuya** y el
negocio se gana o se pierde con el riesgo.

- **Préstamos por tandas**: cada mes es una "tanda" (cohorte) que se sigue semana a semana: al día, 30, 60 y 90
  días de atraso, lo que se da por perdido (castigo) y lo que se recupera después. La previsión se ajusta sola.
- **Política de crédito**: puntaje mínimo y tasa por producto. Aflojar el puntaje aprueba más pero trae más mora;
  cobrar caro atrae a los que no consiguen en otro lado (selección adversa). El buró se paga por cada consulta.
  Analistas de riesgo y un modelo propio que mejora con datos; cobranza amable, firme o agresiva (recupera más,
  pero trae quejas y multas).
- **De dónde sale la plata**: capital propio, línea de un banco y fideicomiso (piden cartera, historia y mora baja;
  si la mora se dispara, te cortan y hay que devolver en dos meses). Se presta de a poco y siempre queda un colchón
  de caja (gastos fijos, cuotas e impuestos).
- **Empresa de pagos**: comercios de barrio (vendedores en la calle y terminales), tiendas online y cadenas grandes
  (solo con licencia propia). Comisión contra la del mercado, plazo de acreditación (si les pagás antes que la
  tarjeta, ponés la plata vos), fraude y contracargos, billetera, préstamos a comercios que se cobran reteniendo ventas.
- **Banco**: depósitos que se acercan a lo que la gente quiere tener con vos según tu tasa y la confianza, encaje
  quieto en el banco central, capital mínimo sobre la cartera (debajo, no podés prestar), corridas, sucursales y
  venta de cartera con descuento.
- **Licencias**: arrancar con la de un socio (rápido, pero se queda con una parte) o tramitar la propia (cara y lenta).
- **Regulador**: con plata de clientes adentro, seis meses de patrimonio negativo y te cierra. Multas por antilavado
  si cumplimiento no da abasto (con licencia de socio, el socio hace parte de los controles).
- 12 sucesos propios (sube la mora, tope a las tasas y su liberación, ataque de fraude, multa por lavado, el
  regulador pide más capital, corrida, te cortan el fondeo, caída del sistema, denuncia por cobranza, una cadena
  se va, nota de prensa), 15 términos nuevos del glosario, pantalla "Cartera y riesgo" / "Cobros" / "Banco" y
  escena propia (pantallas con la curva de mora, bóveda, puestos de comercios).

Calibración (bots, hasta 30 años, 2–3 semillas, 9 estrategias). Lo que encontraron y se corrigió:
- Los bots contaban como propia la plata de los clientes (depósitos, lo que se les debe a los comercios) y se
  pagaban sueldos y contrataban con ella. Ahora miran solo lo propio.
- A los comercios se les pagaba en la misma semana antes de que entrara la plata de la tarjeta: con el mismo plazo
  que la tarjeta, siempre "faltaba" plata. Ahora se les paga al empezar la semana siguiente.
- La financiera se quedaba sin caja para la cuota de su préstamo (prestaba todo): el colchón ahora incluye cuotas e impuestos.
- Conseguir clientes por comparadores costaba US$ 500 por préstamo de US$ 3.000; ahora unos US$ 170. La inscripción
  argentina de una financiera costaba como una licencia: ahora unos US$ 4.000.
- La empresa de pagos sin área de cobranzas se rompía al prestarles a comercios (error real, corregido).
- Pagos crecía sin techo: ahora podés ganar como mucho una porción del mercado (los grandes ya están).

Resultado: la financiera es un negocio chico y peleado (en EE. UU. muchas quiebran; las que aguantan llegan a cientos
de miles); la empresa de pagos es el gran premio si se cobra bien (en la Argentina, cientos de millones a 30 años;
cobrar más barato que la tarjeta quiebra en meses); el banco necesita una familia con plata y crece lento, pero
puede ser enorme. Ninguna estrategia gana siempre y todo pasó las invariantes.

Límites conocidos: el banco y pagos en la Argentina dan fortunas grandes a 30 años (debajo del tope, pero revisar en
la parte 7); el "ahorrador" no llega a fundar pagos; los bots no ponen capital cuando el regulador avisa.

### Parte 4 — marketplaces: compraventa y delivery (2026-12-12)

Familia nueva `plataformas` (`src/motor/familias/plataformas.ts`), con dos rubros que son solo datos
(`src/datos/rubros/compraventa.ts` y `delivery.ts`). Lo propio: **el huevo y la gallina**. Sin vendedores (o
restaurantes) no vienen compradores, y sin compradores los vendedores se van.

- **Mercados por separado**: cada categoría (compraventa) o ciudad (delivery) tiene su oferta, sus compradores, su
  rival y su **liquidez**: la chance de que el que busca encuentre. La oferta que hace falta crece con la raíz del
  tamaño del mercado (si creciera en línea recta, llenar Nueva York sería imposible). Abrir una cuesta y lleva semanas.
- **Herramientas**: comisión a vendedores, cupones para compradores (traen gente rápido; muchos se van al terminar),
  premio por vendedor nuevo, exclusivas con un vendedor o cadena grande, protección al comprador (baja el fraude;
  el costo crece con lo que se vende).
- **Delivery**: envío y cargo de servicio, repartidores por su cuenta (pagás por pedido, faltan en la hora pico si
  pagás poco) o empleados (fijos, más caros, más parejos); tiempo de entrega y pedidos perdidos.
- **Servicios para armar**: suscripción de envíos gratis, publicidad para vendedores, pagos propios y envíos con
  tu marca. Cada uno lleva meses y un costo mensual.
- **El rival reacciona**: cuando le sacás parte de su mercado, pone cupones y sube su fuerza. Además hay un techo de
  lo que podés captar (la gente usa más de una app). El boca a boca se frena a medida que se llena el mercado.
- 10 sucesos propios (guerra de cupones, entra un gigante, recargo laboral a repartidores, huelga, ola de fraude,
  se va un vendedor grande, nota de prensa, caída del sistema…), 8 términos nuevos del glosario, pantallas
  "Categorías y vendedores" / "Ciudades y pedidos" y escena propia (mapa en la pared que se enciende por mercado,
  motos y locales o cajas y camionetas).
- Para los inversores un marketplace cuenta como negocio recurrente (miran sus ingresos netos anuales), y las
  etapas de capital de riesgo están abiertas para la familia.

Calibración (bots, 20 y 30 años, varias semillas). Lo que encontraron y se corrigió:
- La liquidez era imposible en EE. UU. (la oferta necesaria crecía en línea recta con el mercado): ahora con la raíz.
- Los compradores no crecían, o crecían sin techo (fortunas de 5 a 9 mil millones): se sumó la reacción del rival,
  el techo de captación y el boca a boca que se satura.
- Cada pedido de delivery perdía plata: envío más realista (US$ 5) y pago al repartidor de US$ 6,50.
- La protección al comprador tenía un fijo que mataba a las chicas: ahora es casi todo proporcional a lo vendido.
- Cuando el directorio echaba al fundador, la empresa "sin vos" se simulaba como un software (25% de crecimiento
  para siempre y 6 veces los ingresos): un bot llegó a 5.800 millones. Ahora un marketplace sin vos crece menos y
  vale hasta 4 veces sus ingresos netos (igual que cuando lo manejás).

Resultado: los marketplaces piden capital. Los fundadores prudentes casi siempre fracasan (se quedan sin plata antes
de llenar el primer mercado); los que levantan inversión, o los agresivos con plata, llegan a cientos de millones o
a un par de miles de millones en EE. UU. Ninguna estrategia gana siempre y todo pasó las invariantes.

Límites conocidos: en la Argentina, con el capital de un fundador normal (unos US$ 40.000), compraventa casi nunca
llega; el "ahorrador" no sobrevive al primer año. Es realista, pero revisarlo en la parte 7.

### Parte 5 — hardware: computadoras y electrónica de consumo (2026-12-12)

Familia nueva `hardware` (`src/motor/familias/hardware.ts`), con dos rubros que son solo datos
(`src/datos/rubros/computadoras.ts` y `electronica.ts`). Lo propio: **diseñar, certificar, fabricar por lotes y
vender antes de que el modelo envejezca**. Formato de guardado 11 (con su migración y partidas en `pruebas/partidas/v10`).

- **Modelos por línea y nivel** (PC de escritorio, gamer, notebook; auriculares, parlante, reloj): primero se
  diseñan (semanas-ingeniero y prototipos), después moldes y **certificación** (semanas y plata; puede demorarse),
  y recién ahí se fabrica.
- **Quién fabrica**: taller propio (piezas a un mayorista y tus técnicos arman; mínimos chicos, caro), ensamblador
  local o fábrica en Asia (mínimos de miles de unidades, adelanto, barco, aranceles). El encargado de compras
  repone solo si querés, dejando siempre un mes de gastos en caja.
- **Los componentes bajan de precio todos los meses**: el mismo equipo sale más barato un año después y el stock viejo
  **se desvaloriza** (pérdida al cierre de mes aunque no se venda). Con la edad el modelo vende menos; el nuevo de la
  misma línea **le come las ventas** al anterior (liquidar o discontinuar).
- **Preventa** (electrónica): cobrás antes con descuento; es una deuda con los clientes hasta entregar. Cuanto más
  lejos la entrega, menos gente compra.
- **Canales**: online, cadenas de electrónica (te ven muchos más, se quedan con un margen, pagan a semanas y
  devuelven), empresas y gobierno (con comerciales), garantía extendida y una app con suscripción.
- 11 sucesos propios (escasez de chips, caen los componentes, aranceles, certificación demorada, lote fallado, video
  viral, un gigante lanza, estándar nuevo, pedido grande, reseña elogiosa), 8 términos nuevos en el glosario,
  pantalla "Productos y fábricas" y escena propia (mesa de diseño con prototipos, depósito que se llena, contenedores).

Calibración (bots de 30 años, 6 semillas, 2 países, 9 estrategias). Lo que se encontró y se corrigió:
- Fortunas absurdas (1 a 3 mil millones) en electrónica: los gigantes ahora reaccionan cuando les sacás mercado, la
  marca se conoce más despacio y se olvida.
- Después, todos quebraban: el diseño se come la plata y la preventa dejaba sin caja. El diseño ahora espera a que
  haya plata para moldes y certificación (con aviso), y la preventa vende menos cuanto más lejos está la entrega.
- Al fundar, la previsión decía "te faltan $ 0" y no dejaba fundar: el encargado de compras gastaba toda la caja en
  el primer lote. Ahora deja un mes de gastos, y la cuenta "gastaría por semana sin vender nada" ya no suma el costo
  de la mercadería vendida (vale para todos los rubros).

Resultado: computadoras en la Argentina da negocios chicos y sanos (US$ 4 a 10 millones para los prudentes);
electrónica es de alta varianza (muchos quiebran al año y medio, algunos llegan a decenas o cientos de millones).
Ninguna estrategia gana siempre y todo pasó las invariantes.

Límites conocidos: computadoras en EE. UU. es muy difícil con el capital de un fundador normal (márgenes finos y
poca caja: la mayoría quiebra en uno o dos años; a los de precio alto les va mejor). El hardware no tiene etapas de
capital de riesgo propias. Revisarlo en la parte 7.

### Parte 6 — inmobiliaria y construcción: desarrolladora y constructora (2026-12-13)

Familia nueva `inmobiliaria` (`src/motor/familias/inmobiliaria.ts`), con dos rubros que son solo datos
(`src/datos/rubros/desarrolladora.ts` y `constructora.ts`). Formato de guardado 12 (con su migración y partidas en
`pruebas/partidas/v11`).

- **Desarrolladora: proyectos de dos o tres años.** Aparecen terrenos (el precio sale de lo que se puede construir
  encima); se compran con plata o **por canje** (el dueño se queda con unidades). Después vienen los permisos (meses)
  y la obra (se paga semana a semana: sin caja, la obra se frena). Se vende **en pozo** (anticipo, cuotas y saldo
  al entregar, con descuento que se achica con el avance): lo cobrado es una deuda con los compradores hasta
  entregar, y recién ahí se reconoce la venta y sale el costo de la mercadería. Precio, cuánto vender en pozo, ritmo
  de obra (lento, normal, rápido), cuotas ajustadas o fijas, **fideicomiso** con inversores y **préstamo de obra**
  (pide un edificio entregado). Lo que no se vende se puede alquilar.
- **Constructora: licitaciones y certificados.** Aparecen obras (refacciones, casas, naves, edificios y obra
  pública) con un costo que estiman tus presupuestistas (se equivocan: el real se sabe haciéndola). Ofertás un
  margen y gana la más barata; los rivales ofertan con su margen. Hace falta **caución** (según el patrimonio) y
  antecedentes. Si ganás, el cliente adelanta un **anticipo**; cada mes certificás el avance, con **retención**
  hasta el final, y cobrás a semanas (el Estado, a meses). Capataces = cuadrillas; jefes de obra = que no se vaya el
  costo. Atrasos con multa.
- 12 sucesos propios (sube el cemento, bajan los materiales, paro, permisos demorados con la opción de pagarle a un
  gestor, hallazgo en la excavación, accidente, compradores que dejan de pagar, suben las tasas, nota elogiosa, el
  Estado atrasa los pagos, adicionales, código de edificación), 12 términos nuevos en el glosario, pantallas
  "Terrenos y proyectos" y "Licitaciones y obras" y una escena propia (terreno, cartel de venta en pozo, grúa y el
  edificio que sube piso a piso con las ventanas vendidas encendidas).
- Cambio general: la previsión al fundar mira un horizonte que depende del rubro (una constructora, 16 semanas; una
  desarrolladora, 40).

Calibración (bots de 30 años, 6 semillas, 2 países, 9 estrategias). Lo que se encontró y se corrigió:
- La constructora se quedaba sin caja en las primeras obras: ahora hay anticipo del cliente, materiales a 30 días y
  los particulares pagan más rápido (como en la realidad); los bots adelantan cobros si les falta.
- "La maldición del ganador": ganar siempre era perder plata. Los presupuestos tienen un error que baja con
  presupuestistas y experiencia, y los rivales ofertan con ruido.
- La desarrolladora quebraba a mitad del primer proyecto: el cupo de pozo se redondea hacia arriba, el primer
  terreno chico puede ser por canje y, al entregar, no se usa toda la caja para devolver deuda (queda un colchón).
- Un error contable (montos con decimales al devolverle al fideicomiso) se corrigió.

Resultado: la desarrolladora en la Argentina premia la prudencia (los "sensatos" crecen a US$ 2-12 millones); en
EE. UU. es más difícil (gastos fijos altos frente a la ganancia de un proyecto chico). La constructora es de alta
varianza: varios quiebran en las primeras obras y otros llegan a decenas de millones. Ninguna estrategia gana siempre
y todo pasó las invariantes.

Límites conocidos: con el capital de un fundador normal, el ahorrador no llega a fundar una constructora en la
Argentina; los terrenos grandes quedan fuera de alcance sin fideicomiso. Revisarlo en la parte 7.

### Parte 7 — escenas, bots de 30 años con los 28 rubros, calibración y cierre (2026-12-13)

**Escenas y pantallas:** cada una de las 13 familias tiene su dibujo (la última, la obra con su grúa). Se recorrieron
en compu y en celular los rubros nuevos (desarrolladora, constructora, banco, delivery, consultora, financiera) sin
errores. En el celular los avisos flotantes muestran como mucho dos, más compactos, y un aviso nuevo reemplaza al
anterior si dice lo mismo (antes se apilaban dos "te queda poca caja" casi iguales).

**Bots:** `npm run bots` juega los 28 rubros (2 países, 6 semillas, 9 estrategias: 3.024 partidas de 30 años; se
reparte en cuatro terminales con `RUBROS=`, unos 15 minutos). Todos en verde.

**Lo que encontraron los bots y se corrigió:**
- **Cambio de moneda en la Argentina:** una biotecnológica que seguía sin el fundador no pasaba sus proyectos a la
  moneda nueva y quedaba mil veces más cara; al venderla, el fundador cobraba miles de millones. Ahora se convierte
  todo (con su test).
- **Consultoras y agencias gigantes:** con miles de personas no había costo de estructura (socios, oficinas
  regionales, sistemas) y había fortunas de US$ 17.000 M. Ahora la estructura crece con el tamaño, el bono por
  éxito de la consultora es menor y los clientes con presupuesto dicen que no si la tarifa se pasa mucho.
- **Quiebra personal:** si la empresa quebraba con un préstamo de garantía personal grande, la deuda del fundador
  crecía con los intereses para siempre (US$ 5 M en 20 años). Ahora, si la deuda no se paga ni con diez años del
  mejor sueldo que conseguirías, pedís tu propia quiebra: entregás lo que tenés, la deuda se cancela y por cinco
  años tu garantía no vale para los bancos (y te prestan más caro).
- **Constructora:** aviso claro cuando hay obras y no hay capataces (las obras no avanzan).

**Quién terminó más rico** (336 grupos: 28 rubros × 2 países × 6 semillas): levantar fondos 65, azar 49,
agresivo 49, precios altos 44, prolijo 42, ahorrador 33, el que prueba trampas 27 (el juego le rechazó todas: gana
por gastar poco), precio máximo 16, precio mínimo 11. Ninguna gana siempre. Por rubro (de 12):

| Rubro | Gana más seguido | Rubro | Gana más seguido |
| --- | --- | --- | --- |
| SaaS | Levantar fondos (7–8) | Consultora | Azar (5): repartido |
| Licencias | Repartido (trampas 3,5, prolijo 3) | Agencia | Agresivo (4), precios altos (3), azar (3) |
| App | Levantar fondos (5), trampas (4) | Software a medida | Azar (4), precios altos (4) |
| Aires | Precios altos (3–5), prolijo (2–4) | Centro médico | Levantar fondos (6) |
| Restaurante | Repartido | Laboratorio | Ahorrador (6) |
| Alarmas | Agresivo (10) | Financiera | Agresivo (6), fondos (3) |
| Comida rápida | Repartido | Pagos | Levantar fondos (5), prolijo (3) |
| Supermercado | Repartido | Banco | Levantar fondos (4), ahorrador (3) |
| Ropa | Azar (5) | Compraventa | Agresivo (8), fondos (4) |
| Marca online | Agresivo (4), fondos (3) | Delivery | Levantar fondos (7) |
| Electrodomésticos | Prolijo (4), azar (4) | Computadoras | Precios altos (4): repartido |
| Indumentaria | Prolijo (8) | Electrónica | Precio máximo (4), precios altos (3) |
| Medicamentos | Levantar fondos (4) | Desarrolladora | Precios altos (6) |
| Dispositivos | Repartido | Constructora | Prolijo (4), ahorrador (4) |

**Límites conocidos (para revisar más adelante):**
- **Alarmas en la Argentina:** reinvertir todo en abonos gana las seis partidas (ninguno quiebra); en EE. UU. el
  agresivo quiebra muchas veces y a veces llega a US$ 1.000 M. Revisarlo con la bolsa (Fase 4) y jugando.
- **Compraventa y delivery:** crecer rápido (agresivo o con fondos) gana casi siempre, como en los marketplaces de
  verdad (el que llega primero se queda con el mercado). El que no crece, queda chico pero vivo.
- **Laboratorio:** el que gasta poco gana seguido (el negocio es de volumen con costos fijos altos).
- Siguen los de la tanda A (los bots no arman cadenas de locales; licencias y medicamentos desde la Argentina) y
  los de la parte 6 (constructora con poca plata en la Argentina; terrenos grandes sin fideicomiso).

## Lista "Cómo sé que está bien hecho" — estado al cerrar la Fase 5

| Punto | Estado | Cómo se verifica |
| --- | --- | --- |
| Dos rubros distintos no comparten pantalla ni decisiones de precio | ✅ (41 rubros) | Igual que en la Fase 4 |
| SaaS bien manejado llega a ~US$ 100 M de ARR en 7–10 años | ✅ en EE. UU. | Bots "inversores" |
| Aires: gana antes, crece más lento, escala por sucursales/franquicias/compras | ✅ en parte | Comprar empresas, Fase 6 |
| Restaurante: gana poco por local y crece de a un local | ✅ | Bots: el mejor llega a US$ 68 millones en 30 años (con varias empresas) |
| Biotecnológica: vale miles de millones sin vender y puede caer casi a cero | ✅ | Igual que en la Fase 4 |
| Ninguna estrategia fija domina | ✅ | `npm run bots` (4.428 partidas, 41 rubros, ahora invirtiendo y delegando): la que más gana, 25% |
| Se puede quebrar y te pueden echar | ✅ | Además: quiebras personales entregan inversiones, lujos y startups; empresas con gerente que quiebran |
| Ningún número importante sin explicación | ✅ | Patrimonio, ranking, startups, fondo y holding con "¿de dónde sale?" |
| Dilución y waterfall = cuenta a mano | ✅ | La preferencia de las startups usa la misma regla |
| Llegar al top 100 lleva décadas | ✅ | Para entrar hacen falta ~US$ 10.200 millones; ningún bot llegó en 30 años (el mejor, US$ 6.800 millones) |
| Un trimestre con el mundo completo < 2 s | ✅ | Con magnates, startups y holding: menos de 35 ms por trimestre en las partidas de ejemplo |
| Partida exportada abre igual en compu y celular | ✅ | Tests de guardado (formato 21, con migraciones) |

## Lista "Cómo sé que está bien hecho" — estado al cerrar la Fase 4

| Punto | Estado | Cómo se verifica |
| --- | --- | --- |
| Dos rubros distintos no comparten pantalla ni decisiones de precio | ✅ (41 rubros) | Cada familia tiene su pantalla, sus decisiones, su escena y su valuación |
| SaaS bien manejado llega a ~US$ 100 M de ARR en 7–10 años | ✅ en EE. UU. | Bots "inversores"; y ahora puede salir a bolsa |
| Aires: gana antes, crece más lento, escala por sucursales/franquicias/compras | ✅ en parte | Comprar empresas, Fase 6 |
| Restaurante: gana poco por local y crece de a un local | ✅ | Bots: casi nunca llega a la bolsa |
| Biotecnológica: vale miles de millones sin vender y puede caer casi a cero | ✅ | Test del candidato en fase III; sale a bolsa sin ventas (36 salidas de dispositivos en los bots) |
| Ninguna estrategia fija domina | ✅ | `npm run bots` (4.428 partidas, 41 rubros); cada rubro premia otra cosa |
| Se puede quebrar y te pueden echar | ✅ | Quiebras en todos los rubros; el directorio echa; ahora también te saca la bolsa y aparecen activistas (con voto múltiple no te echan) |
| Ningún número importante sin explicación | ✅ | Test "cada número se explica"; la bolsa con "¿de dónde sale?" en precio, venta, recompra, emisión y asamblea |
| Dilución y waterfall = cuenta a mano | ✅ | Igual que en la Fase 2; la salida a bolsa reusa ese cálculo |
| Llegar al top 100 lleva décadas | Pendiente | Fase 5 |
| Un trimestre con el mundo completo < 2 s | ✅ con la bolsa | Test de rendimiento; se vuelve a medir con los 100 magnates (Fase 5) |
| Partida exportada abre igual en compu y celular | ✅ | Test exportar → importar → seguir |

## Lista "Cómo sé que está bien hecho" — estado al cerrar la Fase 3 (tanda B)

| Punto | Estado | Cómo se verifica |
| --- | --- | --- |
| Dos rubros distintos no comparten pantalla ni decisiones de precio | ✅ (28 rubros, 13 familias) | Cada familia tiene su pantalla de operación, sus decisiones, su escena y su valuación; los rubros de una misma familia (por ejemplo desarrolladora y constructora) tienen pantallas propias |
| SaaS bien manejado llega a ~US$ 100 M de ARR en 7–10 años | ✅ en EE. UU. | Igual que en la Fase 2. Desde Argentina, recién al poder vender afuera (Fase 7) |
| Aires: gana antes, crece más lento, escala por sucursales/franquicias/compras | ✅ en parte | Gana desde el primer año y crece por sucursales; comprar empresas, Fase 6 |
| Restaurante: gana poco por local y crece de a un local | ✅ | Bots: ~5–10% de EBITDA por local; la comida rápida escala por franquicias |
| Biotecnológica: vale miles de millones sin vender y puede caer casi a cero | ✅ | Test del candidato para el Alzheimer en fase III; con la bolsa (Fase 4), además, el precio de la acción |
| Ninguna estrategia fija domina | ✅ | `npm run bots` (3.024 partidas de 30 años, 28 rubros): la que más veces terminó primera ("inversores") ganó 65 de 336 grupos; cada rubro premia otra cosa (alarmas en la Argentina es la excepción a mirar) |
| Se puede quebrar y te pueden echar | ✅ | Bots: quiebras en los 28 rubros; el directorio echa al fundador; ahora también hay quiebra personal |
| Ningún número importante sin explicación | ✅ | Test "cada número se explica", para cada familia |
| Dilución y waterfall = cuenta a mano | ✅ | Igual que en la Fase 2 |
| Llegar al top 100 lleva décadas | Pendiente | Fase 5 |
| Un trimestre con el mundo completo < 2 s | ✅ con el mundo actual | Test de rendimiento; se vuelve a medir con los 100 magnates (Fase 5) |
| Partida exportada abre igual en compu y celular | ✅ | Test: exportar → importar → seguir da lo mismo, también con los 28 rubros (partidas de ejemplo en `pruebas/partidas/`) |

## Lista "Cómo sé que está bien hecho" — estado al cerrar la Fase 3 (tanda A)

| Punto | Estado | Cómo se verifica |
| --- | --- | --- |
| Dos rubros distintos no comparten pantalla ni decisiones de precio | ✅ (14 rubros, 8 familias) | Cada familia tiene su pantalla de operación, sus decisiones, su escena y su valuación; dos rubros de la misma familia (por ejemplo restaurante y comida rápida) tienen pantallas propias |
| SaaS bien manejado llega a ~US$ 100 M de ARR en 7–10 años | ✅ en EE. UU. | Igual que en la Fase 2. Desde Argentina, recién al poder vender afuera (Fase 7) |
| Aires: gana antes, crece más lento, escala por sucursales/franquicias/compras | ✅ en parte | Gana desde el primer año y crece por sucursales; las franquicias ya existen en comida rápida; comprar empresas, Fase 6 |
| Restaurante: gana poco por local y crece de a un local | ✅ | Bots: ~5–10% de EBITDA por local; la comida rápida escala por franquicias |
| Biotecnológica: vale miles de millones sin vender y puede caer casi a cero | ✅ | Test: un candidato para el Alzheimer en fase III hace valer a la empresa más de US$ 1.000 M sin ventas; si el ensayo falla, cae a menos del 1%. Con la bolsa (Fase 4), además, el precio de la acción |
| Ninguna estrategia fija domina | ✅ | `npm run bots` (1.512 partidas de 30 años, 14 rubros): la que más veces terminó primera ("inversores") ganó 35 de 168 grupos; cada rubro premia otra cosa |
| Se puede quebrar y te pueden echar | ✅ | Bots: quiebras en los 14 rubros; el directorio echa al fundador |
| Ningún número importante sin explicación | ✅ | Test "cada número se explica", para cada familia |
| Dilución y waterfall = cuenta a mano | ✅ | Igual que en la Fase 2 |
| Llegar al top 100 lleva décadas | Pendiente | Fase 5 |
| Un trimestre con el mundo completo < 2 s | ✅ con el mundo actual | Test de rendimiento; se vuelve a medir con los 100 magnates (Fase 5) |
| Partida exportada abre igual en compu y celular | ✅ | Test: exportar → importar → seguir da lo mismo, también con los rubros nuevos |

## Plan de la Fase 1 (cada parte termina con un commit)

1. **Base**: proyecto, núcleo del motor (azar con semilla, calendario, dinero, explicaciones) y contabilidad, con tests.
2. **Mercado**: demanda por segmento, atracción, marketing con rendimientos decrecientes, competidores simples.
3. **Empresa**: fundador con trasfondo, equipo mixto (cargos clave + áreas), finanzas, préstamo bancario, ronda de amigos y familia, quiebra.
4. **Rubro SaaS** completo (decisiones, métricas, eventos, valuación).
5. **Rubro aires acondicionados** completo.
6. **Rubro restaurante** completo.
7. **Interfaz**: inicio, nueva partida, crear empresa, mi empresa, operaciones por rubro, equipo, marketing, finanzas, noticias, ajustes.
8. **Escena 2D** básica de las tres familias.
9. **Guardado**: automático, partidas con nombre, exportar e importar.
10. **Bots y calibración**: partidas de 30+ años, invariantes, ajuste de números, link de prueba.
