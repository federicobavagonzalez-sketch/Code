# Capitalist — memoria del proyecto

Simulador de negocios realista para un jugador, en el navegador (compu y celular), todo en español.
Arrancás con poca plata y una idea, fundás una empresa, levantás inversión, salís a bolsa, armás un
imperio y competís en un ranking de 100 magnates inventados. Sin final obligatorio.
Lo central: **cada rubro se siente distinto de verdad** (pantallas, precios, costos, riesgos, métricas, valuación).

## Antes de empezar CADA fase (obligatorio)

1. Leer `docs/DISENO.md` completo. Es el documento de quien encargó el juego y **manda sobre todo**.
2. Leer `docs/PROGRESO.md`: fase actual, decisiones tomadas y preguntas abiertas.
3. Leer lo que toque de `docs/ARQUITECTURA.md` (cómo está armado) y `docs/RUBROS.md` (fichas de familias y rubros).

## Fase actual

- Fase 0 (plan): aprobada el 2026-12-09 ("OK a todo"). Fase 1 (primer juego jugable): OK el 2026-12-09 ("segui").
- Fase 2 — financiamiento completo: terminada el 2026-12-10. Resultados y límites conocidos en `docs/PROGRESO.md`.
- **2026-12-10: "seguí sin parar, no me pidas permiso para seguir".** Desde ahora se encadenan las fases sin esperar
  su OK: al cerrar cada una se manda igual el resumen (cómo abrir, qué probar, qué viene, la lista) y se sigue con la
  próxima. Si en algún momento da comentarios, se atienden primero.
- **Fase 3 — más rubros: tanda A terminada el 2026-12-11** (14 rubros) y **tanda B terminada el 2026-12-13**
  (consultora, agencia, software a medida, centro médico, laboratorio, financiera, pagos, banco, compraventa,
  delivery, computadoras, electrónica, desarrolladora y constructora). **Tanda C en curso**: parte 1 (turismo: hotel
  y agencia de viajes), parte 2 (educación: colegio y cursos online) y parte 3 (logística: cargas, paquetería y
  aerolínea), parte 4 (medios: videojuegos, cine y series, noticias) y parte 5 (energía: petróleo y gas, parque solar, baterías) hechas, **41 rubros jugables**; sigue la parte 6 (escenas, bots de 30 años con 41 rubros, calibración y cierre de la tanda). Plan y avance en `docs/PROGRESO.md`.
- **2026-12-14: "seguí con lo otro, primero terminá el juego y después profundizá más en agregar rubros o detalles".**
  Se posterga el cierre de la tanda C (parte 6) y la tanda D: ahora van las fases 4 a 9 (bolsa, patrimonio y ranking,
  comprar y vender empresas, mundo, vida y legado, pulido). Con el juego completo se vuelve a rubros y detalles.
- **Fase 4 — bolsa: terminada el 2026-12-14** (bolsa del mundo, salir a bolsa, vida en la bolsa; los bots también salen). **Fase 5 — patrimonio y ranking: terminada el 2026-12-14** (inversiones, lujos, 100 magnates y ranking, ángel y fondo propio, holding con gerentes; los bots invierten y delegan). **Fase 6 — comprar y vender empresas: en curso** (partes 1 a 4 hechas: mercado de empresas, compra amistosa, compra hostil, integración y fusiones, que te compren a vos, pago con acciones y en sociedad; sigue el cierre con bots). Plan en `docs/PROGRESO.md`.
- Países: Argentina y Estados Unidos. Época: solo el presente (2026). Una empresa a la vez que manejás
  vos; las demás quedan con un gerente en el holding (si el directorio te echa, seguís de accionista y podés fundar otra).

## Cómo trabajar con quien encargó el juego

- No sabe programar. Hablar simple, sin tecnicismos. Las decisiones técnicas las tomamos nosotros y las contamos en una línea con su porqué.
- Avanzar de fase sin esperar el OK (pedido del 2026-12-10), pero cerrando cada fase completa y pulida, con su resumen.
- Si hay que instalar algo: qué, desde dónde y cómo, paso a paso, para Windows y Mac.
- Al cerrar cada fase: cómo abrir el juego, qué probar (lista corta), qué viene después, y el estado de la lista "Cómo sé que está bien hecho" (final de `DISENO.md`).
- Si algo del diseño es imposible o carísimo: decirlo y proponer alternativa. Nunca inventar.
- Mejor una fase terminada y pulida que varias a medias.
- No suponer género: usar formas neutras al dirigirse a esa persona.
- **2026-12-10: "acordate de perfeccionar la interfaz para que quede buena".** En cada parte se recorren sus
  pantallas en compu y en celular (capturas con `pruebas/recorrido.cjs`) y se arregla lo feo o confuso antes
  del commit. Al final de cada tanda, una pasada de pulido general por todo el juego.

## Principios de diseño (resumen; el texto completo está en DISENO.md)

1. Realismo con causas: todo número sale de algo explicable. Nada de multiplicadores mágicos.
2. Cada rubro es distinto: pantalla, decisiones, precios, costos, riesgos, métricas y escala propios.
3. Toda decisión tiene un costo. Ninguna opción gana siempre.
4. Todo se entiende: cada término explicado y cada número con su "¿de dónde sale?".
5. Se puede perder: quiebra, falta de caja, que el directorio te eche. Quebrar no termina la partida.
6. La plata de la empresa no es del fundador: libros separados.
7. Datos separados del código (rubros, países, épocas, eventos, inversores, magnates, nombres).
8. Partidas reproducibles con semilla.
9. Un solo modo realista: la dificultad sale de la época y del trasfondo del fundador.

## Reglas técnicas (detalle en ARQUITECTURA.md)

- Herramientas: TypeScript + React + Vite; tests con Vitest. Todo corre en el navegador, sin servidor, sin cuentas, sin APIs de IA.
- `src/motor/` es simulación pura: no importa nada de `src/interfaz/`, no usa `Math.random()` ni la hora real.
- Función central: `avanzarSemana(estado, decisiones) → { estado, sucesos }`, determinista.
- Estado de la partida = un objeto JSON serializable (sin clases ni funciones adentro).
- Azar con semilla; el estado del generador se guarda dentro de la partida.
- Calendario 4-4-5 (13 semanas por trimestre, 52 por año). Cierres: mes (resultados y caja), trimestre (reportes), año (balance e impuestos).
- Contabilidad de partida doble, dinero en centavos enteros. Invariante: Activo = Pasivo + Patrimonio, cada semana.
- Toda métrica del panel trae su explicación (valor + pasos de la cuenta).
- Familias = combinación de "bloques de mecánica" + su parte propia. Rubro nuevo en familia existente = solo datos.
- Niveles de detalle: empresas del jugador semanal y completo; competidores directos semanal simplificado; resto y magnates mensual agregado.
- Eventos dirigidos por datos, con condiciones y probabilidades que dependen de causas.
- Guardado en IndexedDB + exportar/importar archivo; formato versionado con migraciones y partidas de ejemplo en `pruebas/`.
- Rendimiento: avanzar un trimestre con el mundo completo < 2 s.
- Todos los personajes, empresas, fondos y magnates son inventados. Países y grandes ciclos económicos sí son reales (aproximados).

## Convenciones

- Textos del juego en español rioplatense, tratando de "vos".
- Nombres en el código: español para conceptos del juego, sin tildes ni ñ (`anio`, `empresa`, `caja`).
- Datos en `src/datos/`: solo datos, sin lógica.
- Un commit por cada parte terminada, mensaje en español. Nunca poner identificadores de modelos en commits ni en el código.
- La sesión corre en la nube y se borra: subir a GitHub al cerrar cada parte (repositorio `federicobavagonzalez-sketch/code`, rama de trabajo `claude/capitalist-fase-1`).
- `prototipo-anterior/` guarda un prototipo viejo de otra sesión: no es parte del juego.

## Pruebas obligatorias antes de entregar una fase

- Tests del motor (fórmulas, contabilidad, dilución, waterfall, impuestos, préstamos).
- Invariantes en cada semana de cada bot: sin NaN ni infinitos, balance que cierra, nada de plata creada de la nada.
- Bots con estrategias fijas jugando 30+ años en muchas semillas: ninguna estrategia gana siempre; buscar trampas.
- Test de rendimiento y de guardado (exportar → importar → seguir da lo mismo).

## Cierre de cada fase

1. Tests y bots corridos y en verde.
2. `docs/PROGRESO.md` y este archivo al día (fase actual, decisiones, pendientes).
3. Commit (y push si hay repositorio conectado).
4. Mensaje con: cómo abrir el juego, qué probar, qué viene, y el estado de la lista "Cómo sé que está bien hecho".

## Dónde está cada cosa

- `docs/DISENO.md` — diseño completo (no editar salvo pedido explícito).
- `docs/ARQUITECTURA.md` — arquitectura (parte 1 en simple, parte 2 técnica).
- `docs/RUBROS.md` — 23 familias y 56 rubros con sus fichas y el plan de tandas.
- `docs/PROGRESO.md` — estado, decisiones con motivo, preguntas abiertas, plan de la fase siguiente.
- `src/motor/` simulación · `src/datos/` datos · `src/interfaz/` pantallas · `src/guardado/` partidas.
- `pruebas/` tests; `pruebas/bots/` bots (estrategias, partidas de 30 años, calibración); `pruebas/partidas/` partidas de ejemplo.

## Comandos

- `npm install` (una vez) · `npm run dev` (juego en http://localhost:5173) · `npm run build` (versión publicable en `dist/`).
- `npm test`: tests del motor, humo, rendimiento y guardado (segundos).
- `npm run bots`: bots jugando 30 años en los 41 rubros, 2 países, 9 estrategias (una, "inversores", levanta rondas) (repartido en 3 terminales con `RUBROS=` (con 4 a la vez una se cae por memoria), unos 30 minutos; `-- --silent=false` muestra quién terminó más rico). Ajustes: `SEMILLAS=10 ANIOS=40`; `RUBROS=saas,alarmas` para correr solo algunos (o repartirlos en varias terminales).
- Calibración (tabla para mirar a ojo): `CALIBRAR=1 npx vitest run --config vitest.bots.config.ts pruebas/bots/calibracion.test.ts --reporter=verbose`, con filtros `RUBRO`, `PAIS`, `PERFIL` (separados por coma), `ANIOS`, `SEMILLAS`, `TRASFONDO`, `DETALLE=1`.
- Diagnóstico de resultados por año: `DIAG=1 RUBRO=… PAIS=… PERFIL=… npx vitest run --config vitest.bots.config.ts pruebas/bots/diagnostico.test.ts --reporter=verbose`.
- Startups con inversores año por año (ARR, rondas, parte del fundador): `DIAG_STARTUP=1 PAIS=US,AR ANIOS=10 SEMILLAS=6 npx vitest run --config vitest.bots.config.ts pruebas/bots/startups.test.ts --reporter=verbose` (`SAAS=1` detalle de clientes y equipo, `DETALLE=1` rechazos).
- Cómo ven los inversores a una empresa cada 6 meses: `DIAG_RONDAS=1 RUBRO=… PAIS=… PERFIL=…` con `pruebas/bots/rondas-diag.test.ts`; una ronda paso a paso: `VER=1 ETAPA=… INST=… MONTO=…` con `pruebas/bots/ronda-ver.test.ts`.
- Partidas para mirar la interfaz (con directorio, oferta, advertencia, sin vos): `UI_PARTIDAS=carpeta npx vitest run --config vitest.bots.config.ts pruebas/bots/partida-ui.test.ts`.
- Regenerar partidas de ejemplo (si cambia el formato; antes copiar las viejas a `pruebas/partidas/vN/`): `GENERAR_PARTIDAS=1 npx vitest run pruebas/partidas/generar.test.ts`.
- Link privado de prueba: `npm run build` y publicar `dist/` con la herramienta de artefactos (index.html + assets/).
- Recorrer las pantallas con capturas (compu o celular): `npm run build`, `npx vite preview --port 4173` y `node pruebas/recorrido.cjs <rubro> <AR|US> [movil]` (capturas en `pruebas/.capturas/`, `SOLO_OPERACION=1` para cortar antes).
