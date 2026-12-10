# Capitalist — Arquitectura propuesta (Fase 0)

> Estado: **propuesta, esperando el OK** para empezar la Fase 1.
> La primera parte está escrita para alguien que no programa. La segunda es la guía técnica para quien programe (Claude, en cada sesión).

---

## Parte 1 — En simple

### La idea general

El juego tiene **tres capas separadas**, como un auto:

1. **El motor** (lo que hace la cuenta): una calculadora gigante que, dada la situación del mundo y tus decisiones, calcula qué pasa en una semana. No sabe nada de botones ni de colores. Esto permite probarlo solo, con bots, miles de veces.
2. **Los datos** (lo que describe el mundo): archivos con los rubros, países, épocas, eventos, inversores, magnates y nombres. Si mañana queremos un rubro nuevo dentro de una familia que ya existe, se agrega un archivo de datos y listo.
3. **La interfaz** (lo que ves): las pantallas, los gráficos y la escena 2D. Solo muestra lo que el motor calculó y le pasa tus decisiones.

### Herramientas elegidas (una línea cada una)

| Herramienta | Para qué | Por qué |
| --- | --- | --- |
| **TypeScript** | El lenguaje en que se escribe todo | Avisa los errores antes de jugar (por ejemplo, sumar pesos con dólares sin convertir). |
| **React** | Las pantallas | Es lo más usado y estable para armar pantallas que cambian con los datos. |
| **Vite** | Armar el juego para el navegador | Rápido, simple, y genera una página que se puede subir gratis a internet. |
| **Vitest** | Tests automáticos | Es el compañero natural de Vite; corre los tests del motor en segundos. |
| **SVG** | La escena 2D y los íconos | Dibujos hechos con código que se ven nítidos en cualquier pantalla y se pueden cambiar después por mejores dibujos. |
| **IndexedDB** | Guardar partidas en el navegador | Es el "disco" del navegador; aguanta partidas grandes (el ranking y cientos de empresas pesan). |

Nada de esto cuesta plata ni necesita servidores.

### Cómo vas a probar cada fase (sin instalar nada)

- Al cerrar cada fase te paso un **link privado** que se abre en claude.ai desde la compu o el celular. Solo vos lo ves.
- Ese link tiene dos límites del visor de claude.ai: no deja **descargar** archivos (por eso "exportar partida" ahí te va a dar un texto para copiar) y el guardado en el navegador puede fallar en algunos dispositivos. Para probar alcanza.
- Al final (Fase 9) lo publicamos en internet de forma gratuita y completa (guardado, exportar a archivo y jugar sin conexión). Ahí te explico paso a paso.
- Si en algún momento querés correrlo en tu propia compu, te paso los pasos de instalación (Windows y Mac).

### Dónde se guarda el código

Esta sesión corre en una computadora en la nube que **se borra** después de un tiempo sin uso. Las versiones (commits) que guardo con git viven ahí hasta que las suba a **GitHub** (gratis). Por eso lo primero que necesito es que conectes una cuenta de GitHub (te dejo los pasos en el mensaje de cierre de la Fase 0).

---

## Parte 2 — Guía técnica

### 2.1 Estructura de carpetas

```
capitalist/
  CLAUDE.md                 memoria corta del proyecto
  docs/                     DISENO.md, ARQUITECTURA.md, RUBROS.md, PROGRESO.md
  src/
    motor/                  simulación pura: sin React, sin navegador, sin Date.now()
      nucleo/               azar con semilla, calendario, dinero y monedas, explicaciones
      contabilidad/         libro diario de partida doble, estados contables, impuestos
      mercado/              demanda, segmentos, atracción, marketing, competidores
      empresa/              estado de empresa, cap table, equipo, finanzas, préstamos
      bloques/              mecánicas reutilizables (ver 2.4)
      familias/             una carpeta por familia: decisiones, métricas, eventos, valuación, escena
      financiamiento/       inversores, rondas, term sheets, waterfall, directorio   (Fase 2)
      bolsa/                IPO, precio semanal, resultados trimestrales             (Fase 4)
      patrimonio/           fundador, inversiones, holding, lujos                    (Fase 5)
      mercado-empresas/     M&A                                                      (Fase 6)
      mundo/                países, macroeconomía, épocas, tecnologías, noticias     (Fase 7)
      vida/                 salud, reputación, familia, herencia                     (Fase 8)
      eventos/              motor de eventos dirigido por datos
      simulacion.ts         avanzarSemana(estado, decisiones) → {estado, sucesos}
    datos/                  SOLO datos (sin lógica): rubros, familias, países, épocas, eventos, nombres…
    interfaz/               pantallas React, componentes, gráficos
      escenas/              dibujo SVG por familia, a partir de una "descripción de escena"
    guardado/               IndexedDB, exportar/importar, migraciones entre versiones
    trabajador/             Web Worker que corre el motor fuera del hilo de la pantalla (cuando haga falta; ver 2.12)
  pruebas/                  tests de integración, partidas de bots, invariantes, rendimiento
```

Regla dura: **`src/motor` no importa nada de `src/interfaz`**. Un test lo verifica.

### 2.2 El estado y el tiempo

- Todo el juego es **un objeto de estado** serializable a JSON (sin clases con métodos, sin funciones adentro). Eso hace triviales el guardado, las migraciones y los bots.
- Función central: `avanzarSemana(estado, decisiones) → { estado, sucesos }`. Pura y determinista: misma entrada, misma salida.
- **Calendario 4-4-5**: cada trimestre tiene 13 semanas (meses de 4, 4 y 5 semanas) → 52 semanas por año. Cierres:
  - semana: operación de tus empresas (demanda, producción, cobros, pagos, eventos);
  - mes: estado de resultados y caja de todas las empresas, mundo "liviano", magnates, ranking;
  - trimestre: reportes, resultados ante la bolsa, clima de inversión;
  - año: balance, impuestos, envejecimiento, tecnologías nuevas.
- El avance de 1 mes / 1 trimestre es un bucle de semanas que **se corta** si aparece un suceso que exige decisión (term sheet que vence, oferta de compra, crisis de caja).

### 2.3 Niveles de detalle (para que avanzar un trimestre tarde < 2 s)

| Nivel | Qué | Frecuencia | Detalle |
| --- | --- | --- | --- |
| 1 | Empresas del jugador | semanal | completo: libro contable, equipo, operaciones de la familia |
| 2 | Competidores directos (mismo rubro y país que vos) | semanal | operación simplificada con IA por reglas según personalidad |
| 3 | Resto de empresas y magnates | mensual | modelo agregado: ingresos, margen, crecimiento, deuda, valuación por rubro |

Una empresa puede subir o bajar de nivel (si la comprás, pasa a nivel 1). Hay un test de rendimiento que mide un trimestre con el mundo completo.

### 2.4 Familias = combinación de bloques de mecánica

Para que cada rubro sea distinto **sin** escribir 56 juegos separados, el motor tiene **bloques** reutilizables. Cada familia combina 2 a 4 bloques y agrega su parte propia (decisiones, métricas, eventos, valuación y escena).

| Bloque | Qué modela | Lo usan, por ejemplo |
| --- | --- | --- |
| `recurrente` | cohortes de clientes que pagan cada mes: altas, bajas (churn), expansión | software, alarmas, telecom, educación |
| `capacidadPersonas` | profesionales con agenda: horas, ocupación, contratación lenta, curva de aprendizaje | servicios del hogar, consultoras, salud |
| `locales` | ubicaciones con tráfico, alquiler, obra, permisos, maduración y canibalización | gastronomía, comercio, salud, hotelería |
| `inventario` | stock, demoras de proveedores, mínimos de compra, vencimiento u obsolescencia, mermas | e-commerce, comercio, hardware, industria |
| `planta` | capacidad, turnos, utilización, costo unitario decreciente, mantenimiento, calidad | industria, automotriz, alimentos |
| `proyectos` | etapas con costo, duración y probabilidad de éxito; valor esperado ajustado por riesgo | biotecnología, inmobiliaria, energía, minería, cine, IA |
| `dosLados` | oferta y demanda por ciudad, liquidez, subsidios, comisión | marketplaces, delivery, pagos |
| `cartera` | préstamos por cohorte, morosidad, fondeo, capital regulatorio, fraude | fintech y bancos |
| `flota` | vehículos, rutas, factor de carga, combustible, mantenimiento | logística, aerolínea |
| `materiaPrima` | precio internacional con ciclos, coberturas, costo por unidad extraída | petróleo, minería, agro, insumos industriales |
| `ocupacion` | capacidad que se pierde si no se vende hoy, precio dinámico, canales con comisión | hotelería, aerolínea |
| `exitos` | lanzamientos con resultado de "cola larga", catálogo, propiedad intelectual | videojuegos, cine, medios |
| `red` | despliegue de infraestructura por zonas, hogares cubiertos, penetración | telecom |
| `computo` | GPUs reservadas o a demanda, costo por uso, entrenamientos | IA |
| `calendario` | año lectivo, campaña agrícola, temporadas fijas | educación, agro, turismo |
| `aprobaciones` | permisos y licencias por producto y por país, con demora y probabilidad | biotecnología, fintech, salud, energía, minería, automotriz |
| `contratos` | licitaciones, propuestas, certificados de avance, retenciones | constructora, consultoras, autopartes |

Interfaz de una familia (simplificada):

```ts
interface Familia {
  id: string;
  bloques: BloqueId[];
  estadoInicial(rubro: Rubro, ctx: Contexto): EstadoFamilia;
  decisiones(empresa, ctx): DefinicionDecision[];       // describe controles; la UI los dibuja
  simularSemana(empresa, decisiones, ctx): ResultadoSemana; // asientos contables + métricas + sucesos
  metricas(empresa, ctx): Metrica[];                   // cada una con su explicación
  valuar(empresa, ctx): ValorExplicado;                // método propio de la familia
  escena(empresa, ctx): DescripcionEscena;             // qué dibujar, no cómo
}
```

- **Agregar un rubro a una familia existente = solo datos** (un archivo en `src/datos/rubros/`).
- **Agregar una familia nueva = programar su mecánica**: es inevitable si queremos que se sienta distinta (principio 2). Se arma combinando bloques, así que cuesta mucho menos que empezar de cero.
- Cada rubro, además de los números, declara su **forma de cobrar** (decisiones de precio propias) y al menos **un panel o decisión exclusiva** dentro de la pantalla de su familia. Así dos rubros nunca comparten exactamente la misma pantalla ni las mismas decisiones de precio.

### 2.5 Mercado y demanda (motor compartido)

- Cada mercado = rubro × país (× ciudad para negocios locales) × segmento (barato, intermedio, premium).
- **Tamaño del mercado** = población × poder adquisitivo × gasto típico en el rubro × adopción de la tecnología según la época. No se cargan miles de números a mano: se calcula y se puede explicar (principio 1).
- **Quién se lleva cada cliente**: modelo de atracción (logit). Cada empresa tiene un atractivo que sube con calidad, marca, alcance de distribución, reseñas y efecto red, y baja con el precio relativo según la elasticidad del segmento. Siempre existe la opción "no comprar", así subir precios achica el mercado y no solo tu parte.
- **Marketing**: construye conocimiento de marca con rendimientos decrecientes (curva que se aplana) y se olvida de a poco si dejás de invertir. Cada canal tiene costo por contacto, techo y demora.
- **Capacidad**: si la demanda supera tu capacidad (técnicos, mesas, servidores), perdés ventas, empeoran los tiempos y bajan las reseñas.
- **Competidores**: personalidades (barato, premium, copión, quemador de plata) con reglas de reacción a tu precio, tu calidad y tu crecimiento.

### 2.6 Contabilidad de partida doble

- Cada movimiento de plata es un **asiento** que suma en una cuenta y resta en otra. El estado de resultados, el balance y el flujo de caja salen del mismo libro, así que **siempre cierran**.
- Invariante que los tests verifican cada semana en cada empresa: **Activo = Pasivo + Patrimonio neto**, y la caja de fin de mes = caja inicial + entradas − salidas.
- Dinero guardado como **centavos enteros** para que no aparezcan centavos fantasma.
- La caja de la empresa y la plata del fundador son **libros distintos** (principio 6). Pasar plata de uno a otro solo se puede con operaciones reales (sueldo, dividendo, préstamo, aporte de capital, venta de acciones), cada una con su impuesto.
- Esto es la defensa principal contra la "plata infinita": la plata no se crea, solo se mueve.

### 2.7 "¿De dónde sale?" (explicaciones)

Cada número importante se calcula con una pequeña "calculadora con traza": guarda el valor **y** los pasos (`ventas = clientes 120 × ticket $85 = $10.200`). La interfaz muestra esos pasos al tocar el número. Un test recorre las métricas del panel y falla si alguna no trae explicación. El glosario vive en `src/datos/glosario`.

### 2.8 Azar con semilla

- Generador propio con semilla (tipo "sfc32"), cuyo **estado se guarda dentro de la partida**: cargar una partida y avanzar da lo mismo que no haberla cerrado.
- Flujos de azar separados por sistema (mercado, eventos, magnates…) para que agregar un evento nuevo no cambie todo lo demás.
- Prohibido usar `Math.random()` o la hora real dentro del motor (un test lo revisa).

### 2.9 Eventos dirigidos por datos

Cada evento es un dato con:
- `condiciones`: cuándo tiene sentido (ej.: tiene sistemas propios; es verano; usa equipos importados).
- `probabilidad`: base + **causas** (ej.: hackeo = base × (1 − inversión en seguridad) × tamaño de la base de datos). Casi nunca es pura suerte.
- `opciones`: cada una con costo, efectos y texto explicando la consecuencia.
- `urgente`: si frena el avance de tiempo.

### 2.10 Dinero, monedas e inflación

- Cada empresa lleva sus libros en la moneda del país donde opera; las conversiones usan el tipo de cambio del día del juego.
- Inflación y tipo de cambio por país salen de los datos (historia aproximada) o del generador (economía aleatoria).
- La interfaz puede mostrar cualquier monto también en "dólares de hoy" (ajustados por inflación de EE. UU.).
- Monedas que cambiaron de nombre o quitaron ceros (por ejemplo austral → peso en Argentina) se modelan como **cambio de denominación** en una fecha: se divide todo por la misma cifra y se avisa en las noticias. Hecho en la Fase 2 (`src/motor/mundo/moneda.ts`): con la economía aleatoria se dispara a fin de mes cuando el dólar pasa un umbral que es dato del país (Argentina: 10.000 → se sacan 3 ceros). Se dividen los saldos, las listas que los respaldan (cobros, pagos, préstamos, notas, bienes), la tabla de accionistas, las rondas, los precios, los sueldos y la historia; los montos del año base (costo de vida, sueldo de mercado) no, porque se multiplican por el índice de precios, que también se divide. Los centavos que no cierran al redondear van a resultados acumulados. Con las épocas (Fase 7), las fechas históricas.

### 2.11 Guardado y versiones de partida

- Guardado automático en IndexedDB cada mes del juego, más partidas con nombre.
- Exportar/importar: un archivo `.capitalist` (JSON comprimido) con número de versión del formato.
- **Migraciones**: cada cambio de formato trae una función que convierte la versión N a la N+1. Guardamos partidas de ejemplo de cada versión en `pruebas/` y un test verifica que todas siguen abriendo. Si alguna no se puede convertir, el juego lo dice claramente.
- Los historiales se compactan (mensual los últimos 5 años, anual antes) para que la partida no crezca sin límite.

### 2.12 Interfaz

- Navegación por pantallas (las del documento de diseño). En celular, barra inferior con las 4–5 más usadas y menú para el resto; en compu, barra lateral.
- Los controles de decisión de cada familia se dibujan a partir de las `DefinicionDecision` que devuelve el motor (deslizadores, listas, interruptores…), con su explicación y su costo visible.
- La **escena 2D** recibe una `DescripcionEscena` (tipo de lugar, tamaño, personas, vehículos, máquinas, luces, actividad) y la dibuja con piezas SVG de un "kit" por familia. Cambiar el arte después = cambiar el kit, no la lógica.
- El motor puede correr en un **Web Worker** (un ayudante en segundo plano) para que la pantalla no se congele mientras avanza el tiempo. En la Fase 1 corre en el hilo de la pantalla: una semana tarda pocos milisegundos y así es más simple. Se pasa al Worker cuando el mundo completo (Fase 5) lo pida; como el motor es puro y el estado es JSON, el cambio no toca la lógica.
- Gráficos: SVG propio para los simples; si hace falta, una librería liviana.

### 2.13 Pruebas

| Tipo | Qué verifica |
| --- | --- |
| Tests unitarios del motor | cada fórmula: demanda, contabilidad, dilución, waterfall, impuestos, préstamos |
| Tests de propiedades | con miles de casos al azar: la dilución y el waterfall dan lo mismo que una cuenta a mano; el balance siempre cierra |
| Invariantes en cada semana de cada bot | sin NaN ni infinitos; activo = pasivo + patrimonio; nada de plata creada de la nada; valores en rangos posibles |
| Bots de 30+ años | estrategias fijas (crecer a toda costa, ahorrar, deuda máxima, precio mínimo, precio máximo, al azar, "tramposo" que busca abusos) en cientos de semillas; reporte de quién gana, quién quiebra y cuánto |
| Calibración | los objetivos de la lista "Cómo sé que está bien hecho" convertidos en tests (ej.: un bot de SaaS bien jugado llega a ~US$ 100 M de ARR en 7–10 años en una parte razonable de las semillas, no en todas) |
| Rendimiento | un trimestre con el mundo completo < 2 s |
| Guardado | exportar → importar → seguir jugando da el mismo resultado que no haber guardado |

### 2.14 Qué simplifico (y por qué)

Lo digo ahora para no inventar después:

1. **Tamaños de mercado**: se calculan con una fórmula explicable (ver 2.5) en vez de cargar 20 países × 56 rubros × 45 años a mano.
2. **Datos históricos** (inflación, tipo de cambio, tasas, crecimiento por país desde 1980): series anuales aproximadas, no exactas. Suficientes para que los grandes ciclos ocurran cuando ocurrieron.
3. **Impuestos**: por país, los principales (ganancias, IVA, cargas sociales, dividendos, ganancias de capital, herencia) con tasas aproximadas; no el código tributario completo.
4. **Sociedades**: 3 o 4 tipos por país con sus nombres reales (ej.: SRL, SA y SAS en Argentina; LLC y C-Corp en EE. UU.) y sus consecuencias principales.
5. **Magnates y empresas ajenas**: modelo mensual agregado (lo pide el diseño), coherente con el mundo pero sin libro contable semana a semana.
6. **Arte**: estilo vectorial simple y prolijo, hecho con código; no ilustraciones dibujadas a mano.
7. **Números de los rubros**: los de `RUBROS.md` son orientativos (EE. UU., presente) y se ajustan con los bots en cada fase.
