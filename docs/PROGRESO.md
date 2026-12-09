# Capitalist — Progreso

## Estado por fase

| Fase | Qué | Estado |
| --- | --- | --- |
| 0 | Plan, sin código | **Aprobada** (2026-12-09) |
| 1 | Primer juego jugable (SaaS, aires, restaurante) | **Terminada** (2026-12-09), esperando prueba y OK |
| 2 | Financiamiento completo | Pendiente |
| 3 | Más rubros (en 4 tandas: A, B, C, D) | Pendiente |
| 4 | Bolsa | Pendiente |
| 5 | Patrimonio y ranking | Pendiente |
| 6 | Comprar y vender empresas | Pendiente |
| 7 | Mundo, épocas y rubros de época | Pendiente |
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

## Límites conocidos (para revisar en fases siguientes)

- **Software a US$ 100 millones de ARR en 7–10 años**: sin fondos de inversión no se llega. El mejor bot llega a
  ~US$ 2,5 millones de ARR a los 10 años y ~US$ 50 millones a los 30 (agresivo, EE. UU.). La Fase 2 trae los fondos;
  ahí se vuelve a medir.
- **La estrategia agresiva en software en EE. UU.** gana casi siempre en ese país (en Argentina no). Es coherente con
  el rubro (crecer rápido es lo que paga), pero le falta riesgo; la Fase 2 suma presión de inversores y directorio.
- **Trasfondo gastronómico**: abrir un restaurante cuesta casi todos tus ahorros más amigos, familia y banco; con poca
  caja, muchos quiebran en el primer año. Es la desventaja del trasfondo, pero conviene confirmarlo jugando.
- **Recién recibido de la facultad**: arranca con muy poca plata y casi nunca logra sostener un negocio sin trabajar
  antes unos años. Ídem: confirmar jugando.
- Los bots juegan con reglas simples: no son buenos jugadores; sirven para encontrar errores y estrategias que ganen siempre.

## Lista "Cómo sé que está bien hecho" — estado al cerrar la Fase 1

| Punto | Estado | Cómo se verifica |
| --- | --- | --- |
| Dos rubros distintos no comparten pantalla ni decisiones de precio | ✅ (3 rubros) | Pantallas y acciones propias por familia; se suma cada rubro nuevo en la Fase 3 |
| SaaS bien manejado llega a ~US$ 100 M de ARR en 7–10 años | ❌ todavía | Necesita fondos (Fase 2); hoy el techo sin fondos es ~US$ 2,5 M a 10 años |
| Aires: gana antes, crece más lento, escala por sucursales/franquicias/compras | ✅ en parte | Gana desde el primer año y crece por sucursales; franquicias y compras en Fases 3 y 6 |
| Restaurante: gana poco por local y crece de a un local | ✅ | Bots: ~5–10% de EBITDA por local, se abre de a un local |
| Biotecnológica: vale miles de millones sin vender y puede caer casi a cero | Pendiente | Fase 3 (tanda A) + Fase 4 |
| Ninguna estrategia fija domina | ✅ | `npm run bots`: la más ganadora terminó primera en 8 de 36 grupos |
| Se puede quebrar y te pueden echar | ✅ quiebra / pendiente despido | Bots: quiebras en los 3 rubros; el directorio llega en la Fase 2 |
| Ningún número importante sin explicación | ✅ | Test "cada número se explica" |
| Dilución y waterfall = cuenta a mano | ✅ dilución / pendiente waterfall | Test de amigos y familia; waterfall en la Fase 2 |
| Llegar al top 100 lleva décadas | Pendiente | Fase 5 |
| Un trimestre con el mundo completo < 2 s | ✅ con el mundo de la Fase 1 | Test de rendimiento (hoy ~15 ms por trimestre); se vuelve a medir con los 100 magnates (Fase 5) |
| Partida exportada abre igual en compu y celular | ✅ | Test: exportar → importar → seguir da lo mismo; partidas de ejemplo en `pruebas/partidas/` |

## Plan de la Fase 2 — Financiamiento completo (se detalla y arranca después del OK)

Ángeles, SAFE y notas convertibles, fondos de pre-seed a Serie D (inventados, con personalidad), term sheets
negociables (valuación, preferencia de liquidación, anti-dilución, asientos en el directorio), tabla de accionistas,
waterfall a la venta, directorio que puede echarte, aceleradoras y subsidios. Con eso se vuelve a medir el camino
del software a US$ 100 M de ARR.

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
