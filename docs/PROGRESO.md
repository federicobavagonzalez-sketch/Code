# Capitalist — Progreso

## Estado por fase

| Fase | Qué | Estado |
| --- | --- | --- |
| 0 | Plan, sin código | **Aprobada** (2026-12-09) |
| 1 | Primer juego jugable (SaaS, aires, restaurante) | **En curso** |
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
| 2026-12-09 | Motor de simulación puro, separado de la interfaz, corriendo en un Web Worker | Permite tests y bots sin navegador, y que la pantalla no se congele al avanzar el tiempo. |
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

## Lista "Cómo sé que está bien hecho" — estado

En la Fase 0 no hay código, así que ningún punto se puede cumplir todavía. Cada punto se convertirá en un test o en un reporte de bots, y se irá marcando fase a fase.

| Punto | Estado | Se verifica desde |
| --- | --- | --- |
| Dos rubros distintos no comparten pantalla ni decisiones de precio | Diseñado (`RUBROS.md`) | Fase 1 (3 rubros) y Fase 3 |
| SaaS bien manejado llega a ~US$ 100 M de ARR en 7–10 años | Pendiente | Fase 1 (bots), con expansión en Fase 7 |
| Aires: gana antes, crece más lento, escala por sucursales/franquicias/compras | Pendiente | Fase 1 (sucursales); franquicias y compras en Fases 3 y 6 |
| Restaurante: gana poco por local y crece de a un local | Pendiente | Fase 1 |
| Biotecnológica: vale miles de millones sin vender y puede caer casi a cero | Pendiente | Fase 3 (tanda A) + Fase 4 |
| Ninguna estrategia fija domina | Pendiente | Desde Fase 1 (bots) |
| Se puede quebrar y te pueden echar | Pendiente | Quiebra en Fase 1; despido en Fase 2 |
| Ningún número importante sin explicación | Pendiente | Desde Fase 1 (test automático) |
| Dilución y waterfall = cuenta a mano | Pendiente | Fase 1 (amigos y familia) y Fase 2 |
| Llegar al top 100 lleva décadas | Pendiente | Fase 5 |
| Un trimestre con el mundo completo < 2 s | Pendiente | Fase 5 (test de rendimiento) |
| Partida exportada abre igual en compu y celular | Pendiente | Fase 1 (exportar/importar) |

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
