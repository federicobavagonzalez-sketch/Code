# Capitalist — Familias y rubros (propuesta Fase 0)

> Estado: **propuesta, esperando el OK**. Los números son puntos de partida realistas y se ajustan con los bots en cada fase.

## Resumen

- **23 familias** (todas las que nombra el diseño) y **56 rubros**. El mínimo pedido era 12 y 40.
- Los rubros de una familia **comparten mecánica** (la misma clase de pantalla, decisiones y riesgos) pero **no números**. Además, cada rubro tiene **su propia forma de cobrar** (fila "Cómo cobra") y **al menos un panel o decisión exclusiva** (fila "Lo propio del rubro"). Así dos rubros nunca tienen exactamente la misma pantalla ni las mismas decisiones de precio.
- Cada familia trae: su pantalla de operaciones, su escena 2D, 7 decisiones propias, 3 o más métricas propias, al menos 8 eventos propios, su camino para escalar y su forma de valuarse.

## Cómo leer las fichas

- **Valores de referencia: EE. UU., hoy (2026), en dólares.** En otro país el motor los ajusta con los sueldos, los precios locales y el tipo de cambio (por ejemplo, un restaurante en Argentina cuesta mucho menos en dólares, pero el equipo importado de un aire acondicionado no). En otra época se ajustan por inflación y tecnología.
- **k** = mil. **M** = millones. "US$ 1.000 M" = mil millones.
- **Sensibilidad al precio B / I / P** (barato / intermedio / premium): cuánto cae la cantidad vendida si subís el precio. "−2,0" quiere decir que si subís 10%, vendés cerca de 20% menos. Cuanto más cerca de cero, menos le importa el precio a ese cliente.
- **Sensibilidad a la economía · tasas · tipo de cambio · modas**: ●●● alta, ●●○ media, ●○○ baja, ○○○ nada.
- **Existe**: años en que el rubro se puede fundar. Los que ya no existen hoy (videoclub, revelado de fotos, venta por catálogo) llegan con las épocas, en la Fase 7.
- **Mercado**: tamaño aproximado en EE. UU. hoy y crecimiento anual. En el juego, el mercado de cada país y época se **calcula** (población × poder adquisitivo × gasto típico en el rubro × adopción de la tecnología), así cada número se puede explicar.

## Índice y plan de construcción

| # | Familia | Rubros | Bloques de mecánica | Se construye en |
| --- | --- | --- | --- | --- |
| 1 | Software | S1 Software con licencia · S2 Software en la nube (SaaS) · S3 App de consumo | recurrente, cómputo, contratos | **Fase 1** (S2) · Tanda A (S1, S3) |
| 2 | Servicios para el hogar | H1 Climatización (aires) · H2 Alarmas y monitoreo | capacidad de personas, flota, recurrente, inventario | **Fase 1** (H1) · Tanda A (H2) |
| 3 | Gastronomía | G1 Restaurante · G2 Comida rápida | locales, inventario, capacidad de personas, ocupación | **Fase 1** (G1) · Tanda A (G2) |
| 4 | Industria manufacturera | I1 Electrodomésticos (aires) · I2 Indumentaria y textil | planta, inventario, materia prima, contratos, aprobaciones | Tanda A |
| 5 | Biotecnología y farma | B1 Medicamentos · B2 Dispositivos médicos | proyectos, aprobaciones | Tanda A |
| 6 | Comercio electrónico y marcas propias | E2 Marca propia online · E1 Venta por catálogo | inventario | Tanda A (E2) · Fase 7 (E1) |
| 7 | Comercio físico | C1 Supermercado · C2 Tienda de ropa · C3 Videoclub · C4 Casa de fotos | locales, inventario | Tanda A (C1, C2) · Fase 7 (C3, C4) |
| 8 | Hardware y electrónica | W1 Computadoras · W2 Electrónica de consumo | inventario, planta, proyectos, recurrente | Tanda B |
| 9 | Marketplaces y plataformas | M1 Compraventa online · M2 Delivery de comida | dos lados | Tanda B |
| 10 | Fintech y bancos | F1 Financiera · F2 Pagos · F3 Banco | cartera, aprobaciones, dos lados | Tanda B |
| 11 | Inmobiliaria y construcción | R1 Desarrolladora · R2 Constructora | proyectos, contratos, aprobaciones | Tanda B |
| 12 | Consultoras y agencias | K1 Consultora · K2 Agencia de publicidad · K3 Software a medida | capacidad de personas, contratos | Tanda B |
| 13 | Salud | Q1 Centro médico · Q2 Laboratorio de análisis | capacidad de personas, locales, aprobaciones, contratos | Tanda B |
| 14 | Energía | N1 Petróleo y gas · N2 Parque solar · N3 Baterías | proyectos, materia prima, aprobaciones, red | Tanda C |
| 15 | Logística y transporte | L1 Cargas · L2 Paquetería · L3 Aerolínea | flota, ocupación, contratos | Tanda C |
| 16 | Medios, entretenimiento y videojuegos | V1 Videojuegos · V2 Cine y series · V3 Medio de noticias | éxitos, proyectos, recurrente | Tanda C |
| 17 | Educación | D1 Colegio · D2 Cursos online | calendario, capacidad de personas, locales, recurrente, aprobaciones | Tanda C |
| 18 | Turismo y hotelería | T1 Hotel · T2 Agencia de viajes | ocupación, locales, calendario | Tanda C |
| 19 | Agro y alimentos | A1 Agricultura · A2 Alimentos envasados | calendario, materia prima, planta, inventario | Tanda D |
| 20 | Automotriz y vehículos eléctricos | U1 Autopartes · U2 Fabricante de autos | planta, proyectos, aprobaciones, inventario, contratos | Tanda D |
| 21 | Telecomunicaciones | X1 Internet · X2 Telefonía móvil · X3 TV por cable | red, recurrente, aprobaciones | Tanda D |
| 22 | Inteligencia artificial | Z1 App de IA · Z2 Laboratorio de modelos | cómputo, proyectos, recurrente | Tanda D |
| 23 | Minería y materias primas | Y1 Cobre y oro · Y2 Litio · Y3 Cantera | proyectos, materia prima, aprobaciones | Tanda D |

**Cuentas del plan:** la Fase 1 trae 3 rubros completos. La Fase 3 se entrega en 4 tandas que vas probando: después de la A hay 7 familias y 14 rubros; después de la B, 13 y 28; **después de la C, 18 y 41 (ya se cumple el mínimo del diseño)**; después de la D, 23 y 53. Los 3 rubros de época se suman en la Fase 7 → 56.

Qué es cada bloque de mecánica: ver `docs/ARQUITECTURA.md`, sección 2.4.

---

## 1 · Software

**Qué la hace distinta:** atender un cliente más casi no cuesta; conseguirlo, sí. La plata entra de a poco cada mes y se acumula.

**Pantalla de operaciones — "Producto y crecimiento":** hoja de ruta de funciones (cada una con su esfuerzo en semanas de ingeniería y el efecto esperado), deuda técnica y estabilidad, costo de servidores frente al uso, embudo (visitas → pruebas → pagos), cohortes de retención mes a mes, embudo de ventas a grandes cuentas.

**Escena:** del cuarto con una notebook a la oficina con escritorios y pantallas; en la pared, un tablero con el ARR; cuando se cae el servicio, las pantallas se ponen rojas.

**Decisiones propias:** (1) qué funciones construir y en qué orden; (2) velocidad contra calidad: lanzar rápido suma deuda técnica, que después frena el desarrollo y provoca caídas; (3) crecer por el producto (autoservicio, prueba gratis) o con vendedores; (4) nube a demanda o capacidad reservada (más barata, compromete plata); (5) certificaciones de seguridad para venderle a empresas grandes; (6) soporte y "éxito del cliente": cuesta, baja las cancelaciones y sube la expansión; (7) aceptar o no desarrollos a medida para un cliente grande.

**Métricas propias:** MRR y ARR · crecimiento mensual · cancelaciones (churn) de clientes y de ingresos · retención neta (NRR) · CAC · LTV · meses para recuperar el CAC · regla del 40 · disponibilidad del servicio.

**Eventos propios:** un gigante lanza lo mismo gratis · se cae el servicio · hackeo con filtración de datos · un cliente que es el 40% de tus ingresos amenaza con irse · se va el ingeniero que conoce todo el sistema · cambio de plataforma (la nube deja vieja la licencia; las tiendas de apps cambian su comisión; un cambio de privacidad encarece los anuncios) · un competidor ofrece comprarte · un cliente grande pide una función a medida.

**Cómo escala:** autoservicio → ventas a pymes → grandes empresas → segundo producto para los mismos clientes → otros países e idiomas → comprar competidores.

**Cómo se valúa:** múltiplo de los ingresos recurrentes, que sube con el crecimiento, la retención y el margen, y se mueve mucho con el clima del mercado. Licencias: múltiplo de EBITDA. Apps: múltiplo de ingresos.

| Ficha | S1 Software con licencia | S2 Software en la nube (SaaS) | S3 App de consumo |
| --- | --- | --- | --- |
| Nicho de ejemplo | Sistema de gestión para concesionarias, instalado en la compu del cliente | Facturación y cobranzas para pymes | App de hábitos y entrenamiento |
| Existe | 1980– (desde ~2010 el mercado se achica) | 2000– (despega con la nube, ~2006) | 2008– (smartphones) |
| Clientes | Pymes, grandes, gobierno | Pymes, grandes | Consumidores |
| Modelos de negocio | Licencia + mantenimiento anual; implementación | Suscripción; gratis con planes pagos; por uso; contratos anuales | Suscripción; gratis con planes pagos; publicidad; compras en la app |
| Cómo cobra | Licencia por puesto o servidor + 18–22% anual de mantenimiento + horas de implementación | Planes por niveles, por usuario o por uso; descuento anual; prueba gratis; contratos negociados | Mensual o anual, prueba gratis, precio por país; la tienda se queda 15–30% |
| Margen bruto y costo variable | 85–90% licencias; 30–40% servicios | 70–85%; servidores 5–15% de los ingresos + soporte | 60–75% después de la tienda; servidores |
| Costos fijos mínimos | 3 personas ≈ US$ 35 k/mes | 2–3 personas ≈ US$ 30 k/mes | 2 personas ≈ US$ 20 k/mes |
| Inversión inicial · 1ª venta | US$ 100–300 k · 6–12 meses (con una primera versión chica, la demo se muestra a mitad de camino) | US$ 50–300 k · 3–9 meses | US$ 30–200 k · 3–6 meses |
| Capital de trabajo | Sin stock · cobro 45 días (pymes) a 60–90 (grupos) · pago 30 | Sin stock · tarjeta al instante o año por adelantado (te financia el cliente) | Sin stock · la tienda paga a 30–45 días |
| Cuello de botella | Programadores y consultores de implementación | Ingenieros (funciones) y vendedores (grandes cuentas) | Ingenieros y presupuesto de anuncios |
| Estacionalidad | Fuerte al cierre del año fiscal | Baja; cierres a fin de trimestre | Enero alto (propósitos); anuncios caros en diciembre |
| Regulación | Baja | Protección de datos; certificaciones de seguridad (3–9 meses) | Privacidad y reglas de las tiendas |
| Efecto red · escala | Bajo · alta | Bajo–medio (integraciones) · muy alta | Medio (si es social) · alta |
| Barreras · competencia | Costo de cambiar de sistema; pocos por nicho | Costo de cambiar; muchos nichos | Bajas; competencia brutal, pocos ganan mucho |
| Ciclo de venta | 3–9 meses | Días (pymes) a 6–12 meses (grandes) | Impulso |
| Canales · costo por cliente | Vendedores, revendedores, ferias · US$ 5–15 k por concesionaria chica; US$ 20–80 k un grupo grande | Buscadores y contenido US$ 300–1.500 (pyme); vendedores US$ 15–50 k (grande) | Anuncios US$ 2–5 por instalación (US$ 30–80 por suscriptor); tiendas; recomendaciones |
| Sensibilidad al precio B / I / P | −1,2 / −0,8 / −0,5 | −1,8 / −1,0 / −0,5 | −2,5 / −1,6 / −1,0 |
| Mercado EE. UU. hoy | ≈ US$ 60.000 M, −5% anual | ≈ US$ 150.000 M, +12–15% (un nicho es 1–3%) | ≈ US$ 50.000 M, +8% |
| Economía · tasas · cambio · modas | ●●○ ●○○ ●○○ ○○○ | ●○○ ●●● ●●○ ●●● | ●●○ ●●○ ●○○ ●●● |
| Valuación | 10–15× EBITDA (2–4× ventas) | 3–15× ARR (euforia 20×+; sequía 3–6×) | 2–8× ingresos |
| Lo propio del rubro | Proyectos de implementación con horas y riesgo de pasarse | Cohortes y embudo de grandes cuentas | Embudo instalación → prueba → pago y comisión de la tienda |

---

## 2 · Servicios para el hogar

**Qué la hace distinta:** crecés de a un técnico por vez; la agenda es el negocio; hay temporada alta y baja; todo se juega en reseñas locales.

**Pantalla — "Agenda y cuadrillas":** calendario semanal de trabajos (instalaciones, services, urgencias), técnicos por nivel (aprendiz, oficial, senior) y su ocupación, camionetas, mapa de la ciudad con las zonas que cubrís y el tiempo de viaje, presupuestos enviados y aceptados, contratos de mantenimiento, stock de equipos.

**Escena:** el taller con camionetas que entran y salen; en verano, puerta abierta y movimiento; en invierno, luces apagadas y camionetas estacionadas.

**Decisiones propias:** (1) contratar y capacitar técnicos (tardan semanas en llegar y meses en rendir); (2) comprar, alquilar o usar las camionetas de los técnicos; (3) cuánto stock de equipos comprar antes de la temporada y a quién (pagando en dólares); (4) zonas que cubrís: más zonas = más clientes y más tiempo de viaje; (5) alianzas con constructoras e inmobiliarias (volumen a menor precio, cobro a 60–90 días); (6) qué vender en temporada baja (calefacción, mantenimiento preventivo, contratos); (7) marketing local: reseñas, mapas, volantes, camionetas ploteadas.

**Métricas propias:** técnicos activos · trabajos por técnico por día · ocupación de la agenda · ticket promedio · % de presupuestos aceptados · % de ingresos por contratos · reclamos de garantía · reseñas · tiempo de respuesta.

**Eventos propios:** ola de calor (demanda ×3, agenda colapsada) · un técnico se va y se lleva clientes · accidente de trabajo en altura · cambio de norma de gases refrigerantes · suba del dólar que encarece los equipos · robo de camioneta con herramientas · constructora que no paga · invierno largo con la agenda vacía.

**Cómo escala:** más técnicos en tu ciudad → sucursales en otras ciudades → franquicias → comprar competidores chicos y juntarlos → importar o fabricar equipos (pasa a Industria).

**Cómo se valúa:** 4–7× EBITDA; sube a 8–10× si gran parte de los ingresos viene de contratos.

| Ficha | H1 Climatización | H2 Alarmas y monitoreo |
| --- | --- | --- |
| Nicho de ejemplo | Instalación y service de aires acondicionados residenciales | Alarmas y cámaras con monitoreo 24 h para casas y comercios |
| Existe | 1980– | 1980– (cámaras por internet desde ~2008) |
| Clientes | Consumidores, pymes, constructoras | Consumidores, pymes |
| Modelos de negocio | Venta única, contrato de mantenimiento, garantía extendida, franquicia | Instalación + abono mensual; equipos en comodato |
| Cómo cobra | Presupuesto por instalación (equipo + mano de obra + materiales), visita técnica, hora, abono de mantenimiento, garantía extendida | Instalación (a veces subsidiada) + abono mensual con permanencia mínima; extras por cámaras y respuesta con guardia |
| Margen bruto y costo variable | Instalación 35–45% (el equipo deja 15–25%); service 50–60% | Instalación 0–20%; abono 60–70% |
| Costos fijos mínimos | Vos + 1 técnico + 1 camioneta ≈ US$ 10 k/mes | Central tercerizada + 1 instalador ≈ US$ 12 k/mes |
| Inversión inicial · 1ª venta | US$ 25–60 k (camioneta usada, herramientas, habilitación) · 2–4 semanas | Vendiendo el equipo: US$ 30–80 k. En comodato, además, unos US$ 400–600 por abonado nuevo que se recuperan con 1–2 años de abono (hace falta bastante más capital) · 2–3 meses (habilitación) |
| Capital de trabajo | Stock de equipos alto antes del verano · cobro contado (particulares) o 60–90 días (constructoras) · pago 30–60 | Subsidiás la instalación y la recuperás en 2–3 años de abono · débito automático |
| Cuello de botella | Técnicos certificados | Instaladores y operadores de la central |
| Estacionalidad | Fuerte: verano ×2,5, invierno ×0,4 (menos en clima tropical) | Baja; picos en vacaciones |
| Regulación | Certificación en refrigerantes, seguros, habilitación (1–2 meses) | Habilitación como empresa de seguridad (2–4 meses); datos de cámaras |
| Efecto red · escala | No · baja–media (rutas densas, compras) | Densidad de clientes · alta en la central (un operador vigila miles de cuentas) |
| Barreras · competencia | Bajas; miles de independientes y algunas cadenas | Medias (la cartera instalada); grandes nacionales y locales |
| Ciclo de venta | Horas (urgencia) a 2–3 semanas (presupuesto) | 1–3 semanas |
| Canales · costo por cliente | Mapas y buscadores US$ 80–250; recomendaciones; constructoras; volantes | Puerta a puerta US$ 300–600; buscadores; aseguradoras e inmobiliarias |
| Sensibilidad al precio B / I / P | −2,0 / −1,2 / −0,6 (urgencias −0,3) | −1,8 / −1,0 / −0,5 (en el motor, como los demás rubros, en la escala de la fórmula de atractivo: −3,2 / −2,4 / −1,5) |
| Mercado EE. UU. hoy | ≈ US$ 40.000 M, +5% | ≈ US$ 25.000 M, +5% |
| Economía · tasas · cambio · modas | ●●○ ●○○ ●●● ○○○ (+ clima ●●●) | ●○○ ●●○ ●●○ ○○○ (la inseguridad sube en las crisis) |
| Valuación | 4–7× EBITDA | 30–45× el abono mensual total (≈ 8–12× EBITDA) |
| Lo propio del rubro | Clima diario y olas de calor; stock de equipos en dólares | Cartera de abonados, bajas y recupero de la instalación subsidiada |

---

## 3 · Gastronomía

**Qué la hace distinta:** margen fino por local; la mercadería se pudre; el personal se organiza por turnos; la ubicación y las reseñas mandan.

**Pantalla — "Salón y cocina":** plano del salón con ocupación por franja horaria, capacidad de la cocina (platos por hora), carta con cada plato (costo de ingredientes, precio, % de costo, popularidad: "ingeniería de menú"), proveedores, turnos del personal, delivery con su comisión.

**Escena:** el local visto de frente: mesas que se llenan según la hora, cocina con vapor, fila en la puerta en hora pico, motos de delivery en la vereda.

**Decisiones propias:** (1) menú: qué platos, a qué precio, menú del día y combos; (2) proveedores: calidad contra precio y plazos de pago; (3) ubicación y alquiler (tráfico, visibilidad, % sobre ventas en shoppings); (4) horarios; (5) personal por turno: poco = mala atención, mucho = pérdida; (6) delivery sí o no, y con qué apps (comisión 15–30%); (7) remodelar o ambientar.

**Métricas propias:** costo de la comida % · costo de personal % · costo primo (comida + personal) · cubiertos por día · ticket promedio · rotación de mesas · reseñas · EBITDA por local.

**Eventos propios:** inspección sanitaria · reseña negativa viral o intoxicación · suba de alimentos (la carne +30%) · aumento del alquiler al renovar · se va el chef · obras en la calle · visita de un crítico · corte de luz con las heladeras llenas.

**Cómo escala:** segundo local (cuidado con robarte clientes a vos mismo) → cocina central → franquicias (regalías 4–8% + derecho de entrada) → locales solo de delivery → productos en supermercados (pasa a Agro y alimentos).

**Cómo se valúa:** independiente 2–4× EBITDA; cadena 8–12×; franquiciante 15–20× (casi sin activos).

| Ficha | G1 Restaurante | G2 Comida rápida |
| --- | --- | --- |
| Nicho de ejemplo | Restaurante de servicio completo (bodegón, parrilla, cocina de autor) | Hamburguesería |
| Existe | 1980– | 1980– (apps de delivery desde ~2012) |
| Clientes | Consumidores | Consumidores |
| Modelos de negocio | Local propio, franquicia (más adelante), eventos | Local propio, franquicia, solo delivery |
| Cómo cobra | Carta por plato, menú del día, vinos (margen alto), cubierto, eventos privados | Combos, agrandados, promociones por día, precio distinto en apps |
| Margen bruto y costo variable | Comida 28–35% del precio; costo primo 60–65%; EBITDA del local 5–12% | Comida 25–32%; personal 25–30%; EBITDA del local 12–20% |
| Costos fijos mínimos | Alquiler (6–10% de las ventas) + plantel ≈ US$ 40–60 k/mes | ≈ US$ 30–50 k/mes |
| Inversión inicial · 1ª venta | US$ 250 k–1 M (obra, cocina, mobiliario) · 3–6 meses | Cocina solo delivery ≈ US$ 60 k; mostrador ≈ US$ 240 k; con autoservicio para autos ≈ US$ 750 k (30% al firmar y el resto en 12 cuotas de leasing) · 3–5 meses |
| Capital de trabajo | Stock de 3–7 días · cobro contado o tarjeta · pago a proveedores 7–30 días (a favor) | Igual, con más rotación |
| Cuello de botella | Mesas en hora pico y cocina | Velocidad de servicio (pedidos por hora en el pico) |
| Estacionalidad | Media (fiestas alto; vacaciones bajo en ciudad) | Baja |
| Regulación | Habilitación comercial y sanitaria (2–6 meses); licencia de alcohol | Igual |
| Efecto red · escala | No · baja | No · media–alta (compras, marca, publicidad) |
| Barreras · competencia | Bajas; competencia altísima; muchos cierran en los primeros años | Marca y ubicaciones; grandes cadenas |
| Ciclo de venta | Impulso o reserva | Impulso |
| Canales · costo por cliente | Reseñas y mapas, redes, guías, apps de reservas (cobran por cubierto), boca a boca | Marca, publicidad masiva, apps de delivery, promociones |
| Sensibilidad al precio B / I / P | −1,5 / −1,0 / −0,6 | −2,2 / −1,4 / −0,9 (en el motor: −3,6 / −2,8 / −1,8) |
| Mercado EE. UU. hoy | ≈ US$ 330.000 M, +3–4% | ≈ US$ 400.000 M, +4% |
| Economía · tasas · cambio · modas | ●●● ○○○ ●○○ ●●● | ●○○ ○○○ ●○○ ●●○ (en crisis la gente pasa del restaurante a la comida rápida) |
| Valuación | 2–4× EBITDA | Cadena 8–12×; franquiciante 15–20× |
| Lo propio del rubro | Matriz de ingeniería de menú y reservas | Tiempos de espera en el pico y manual de franquicia |

---

## 4 · Industria manufacturera

**Qué la hace distinta:** el costo por unidad baja cuanto más usás la planta; materias primas que suben y bajan; clientes grandes que pagan a 90 días; ampliar tarda años.

**Pantalla — "Planta":** líneas de producción (capacidad, turnos, eficiencia), costo por unidad desglosado (materiales, mano de obra, energía, amortización), materias primas (precio, stock, contratos a futuro), calidad (fallas), stock terminado, clientes con plazos de pago.

**Escena:** galpón con línea de montaje; cintas que se mueven más rápido cuanto más producís; camiones cargando en el muelle; turnos de noche con luces encendidas.

**Decisiones propias:** (1) turnos (1, 2 o 3): más capacidad sin invertir, más costo y desgaste; (2) materias primas al precio del día o con contrato a precio fijo (cobertura); (3) fabricar o importar componentes (aranceles, tipo de cambio, demora); (4) a quién venderle: cadenas (volumen, 90 días), distribuidores o directo; (5) control de calidad: cuesta, pero evita garantías y retiros; (6) ampliar la planta (años y deuda) o automatizar; (7) certificaciones de eficiencia y seguridad por país.

**Métricas propias:** utilización de la planta · costo por unidad · eficiencia de la línea · fallas en garantía · días de stock · días de cobro · margen por producto.

**Eventos propios:** suba del cobre, el acero o el aluminio · arancel nuevo a componentes · huelga · falla masiva y retiro de producto · una cadena exige descuento o te saca · se rompe una máquina clave o hay un incendio · norma de eficiencia nueva obliga a rediseñar · corte de gas o luz a la industria.

**Cómo escala:** más turnos → segunda línea → planta nueva (2–3 años) → exportar → fabricar tus componentes o tener marca y tiendas propias → comprar competidores.

**Cómo se valúa:** 5–9× EBITDA; si pierde plata, por el valor de sus activos.

| Ficha | I1 Electrodomésticos | I2 Indumentaria y textil |
| --- | --- | --- |
| Nicho de ejemplo | Fábrica de aires acondicionados split (al principio, ensamble de kits importados) | Confección de ropa para marcas y mayoristas |
| Existe | 1980– | 1980– |
| Clientes | Cadenas de electrodomésticos, distribuidores, instaladores, constructoras | Marcas, mayoristas, tiendas |
| Modelos de negocio | Venta a cadenas y distribuidores; marca propia; fabricación para otras marcas | Fabricación a pedido; colección propia para mayoristas |
| Cómo cobra | Lista de precios por modelo; descuentos por volumen y bonificaciones a cadenas; precio de temporada y fuera de temporada | Precio por prenda según tela y complejidad; mínimos por pedido; recargo por urgencia |
| Margen bruto y costo variable | 20–30%; compresor importado, cobre, aluminio, acero, electrónica, ensamble | 30–45%; tela, avíos, costura |
| Costos fijos mínimos | Planta mínima ≈ US$ 150 k/mes (competitiva desde 20–50 mil equipos por año) | Taller ≈ US$ 20–40 k/mes |
| Inversión inicial · 1ª venta | Galpón con línea de ensamble US$ 1–3 M; planta completa US$ 5–15 M · 9–18 meses | US$ 50–300 k (máquinas) o tercerizar · 2–4 meses |
| Capital de trabajo | Muy alto: componentes de 60–90 días, fabricás en invierno y vendés en verano, cobro 60–120 días, importación pagada por adelantado | Dos temporadas; stock que pasa de moda; cobro 60–90 días |
| Cuello de botella | Capacidad de la línea y componentes importados | Talleres de costura y corte |
| Estacionalidad | Alta (se vende en verano; se produce todo el año) | Dos temporadas fuertes |
| Regulación | Seguridad eléctrica y etiqueta de eficiencia por modelo (3–6 meses) | Etiquetado, trabajo registrado, aranceles |
| Efecto red · escala | No · muy alta | No · media |
| Barreras · competencia | Escala, marca, distribución; multinacionales asiáticas | Bajas para producir; importaciones baratas |
| Ciclo de venta | Negociación anual con cadenas (1–3 meses) | Colecciones vendidas 3–6 meses antes |
| Canales · costo por cliente | Cadenas (se quedan 25–35%), distribuidores, instaladores, online | Vendedores a mayoristas, ferias, tiendas multimarca |
| Sensibilidad al precio B / I / P | −2,5 / −1,5 / −0,8 | −2,5 / −1,5 / −0,7 |
| Mercado EE. UU. hoy | Equipos residenciales ≈ US$ 20.000 M, +4% | Indumentaria (venta final) ≈ US$ 350.000 M; la fábrica se queda 30–40% |
| Economía · tasas · cambio · modas | ●●● ●●○ ●●● ○○○ (+ clima y materias primas) | ●●○ ●○○ ●●● ●●● |
| Valuación | 6–9× EBITDA | 4–7× EBITDA |
| Lo propio del rubro | Precio del cobre y del compresor importado; producir contra la temporada | Colecciones y liquidación de lo que no se vendió |

---

## 5 · Biotecnología y farma

**Qué la hace distinta:** años sin vender; resultados de todo o nada; la valuación es lo que *podría* pasar.

**Pantalla — "Pipeline":** cada candidato es una tarjeta que avanza por columnas (descubrimiento → preclínico → fase I → II → III → aprobación → venta), con costo, duración, probabilidad de éxito, mercado potencial y valor esperado; patentes con su vencimiento; acuerdos de licencia; laboratorio (científicos, equipos).

**Escena:** laboratorio con mesadas, campanas y heladeras; una pizarra con el pipeline; el día de un resultado, la gente se junta frente a una pantalla.

**Decisiones propias:** (1) qué enfermedades perseguir (rara y cara o masiva y competida); (2) avanzar, pausar o abandonar cada candidato; (3) licenciar a una farmacéutica (pago inicial + hitos + regalías; cedés parte del premio) o seguir solo; (4) diseño de cada ensayo: más pacientes = más caro y lento, resultado más claro; (5) en qué países pedir aprobación; (6) invertir en la plataforma (genera candidatos nuevos) o en el candidato estrella; (7) fabricar o tercerizar.

**Métricas propias:** valor del pipeline ajustado por riesgo (rNPV) · meses de caja (runway) · probabilidad acumulada de llegar al mercado · años de patente restantes · gasto en investigación.

**Eventos propios:** resultado de ensayo (la probabilidad depende de la fase y del diseño) · la agencia pide otro ensayo · efecto adverso grave suspende el ensayo · un competidor aprueba primero · una farmacéutica ofrece licencia o compra · patente desafiada · reclutamiento de pacientes lento · fraude de datos en un centro del ensayo.

**Cómo escala:** licenciar → desarrollar en sociedad → vender vos en un país → farmacéutica integrada; o que te compren.

**Cómo se valúa:** suma del valor esperado de cada candidato (flujo potencial × probabilidad de llegar, descontado) + plataforma + caja. Con ventas, 3–8× ventas. Por eso puede valer miles de millones sin vender nada y caer casi a cero con un mal resultado.

| Ficha | B1 Medicamentos | B2 Dispositivos médicos |
| --- | --- | --- |
| Nicho de ejemplo | Terapia para una enfermedad rara | Dispositivo de monitoreo cardíaco |
| Existe | 1980– | 1980– |
| Clientes | Sistemas de salud, seguros; farmacéuticas (licencias) | Hospitales, clínicas, distribuidores |
| Modelos de negocio | Licencia, desarrollo en sociedad, venta propia | Venta + descartables, alquiler, servicio |
| Cómo cobra | Precio por tratamiento negociado con quienes pagan; en licencias, pago inicial + hitos + regalías 5–20% | Precio del equipo + descartables por uso (el negocio está en los descartables) |
| Margen bruto y costo variable | 80–90% con producto a la venta | 60–70% |
| Costos fijos mínimos | Laboratorio ≈ US$ 150–300 k/mes | ≈ US$ 60–150 k/mes |
| Inversión inicial · 1ª venta | US$ 2–5 M para empezar; llegar al mercado US$ 150–1.000 M+ · 8–12 años | US$ 0,5–3 M; total US$ 5–50 M · 2–5 años |
| Etapas (costo, duración, éxito) | Preclínico US$ 5–15 M, 1–3 años → fase I US$ 5–25 M, 52% → fase II US$ 20–80 M, 29% → fase III US$ 100–500 M, 58% → aprobación ~1 año, 90% (≈ 8% llega de punta a punta) | Riesgo bajo o moderado: aprobación por equivalencia, 6–12 meses, US$ 1–5 M. Alto riesgo: ensayo de 3–5 años, US$ 20–100 M |
| Capital de trabajo | No aplica hasta vender; después cobro 60–90 días | Stock en consignación en hospitales; cobro 60–90 días |
| Cuello de botella | Plata y científicos | Aprobación y vendedores clínicos |
| Estacionalidad | No | Baja |
| Regulación | Muy alta, país por país | Alta |
| Efecto red · escala | No · alta en ventas | No · media |
| Barreras · competencia | Patentes (20 años desde que se presentan) y aprobaciones; otras biotecnológicas y farmacéuticas | Patentes, aprobaciones, relación con médicos |
| Ciclo de venta | Licencias: 6–12 meses de negociación | 6–18 meses (comités de hospitales) |
| Canales · costo por cliente | Visitadores médicos, acuerdos con farmacéuticas | Vendedores especializados, distribuidores |
| Sensibilidad al precio B / I / P | −0,3 (lo paga un tercero) | −0,8 / −0,6 / −0,4 |
| Mercado EE. UU. hoy | Farmacéutico ≈ US$ 600.000 M; una enfermedad rara US$ 500–3.000 M | Dispositivos ≈ US$ 200.000 M |
| Economía · tasas · cambio · modas | ●○○ ●●● ●○○ ●●● | ●○○ ●●○ ●○○ ●●○ |
| Valuación | Valor esperado del pipeline; con ventas 3–8× ventas | Valor esperado antes de vender; después 3–6× ventas |
| Lo propio del rubro | Tablero de fases y "día del resultado" | Descartables por uso |

---

## 6 · Comercio electrónico y marcas propias

**Qué la hace distinta:** los anuncios se encarecen cuanto más querés crecer; devoluciones; logística; plata atrapada en stock.

**Pantalla — "Tienda y embudo":** tráfico por canal → conversión → pedidos; productos con costo, precio, stock y rotación; logística (depósito propio o tercerizado, días de entrega, costo por envío); devoluciones; costo por cliente de cada canal frente al valor del cliente; recompra.

**Escena:** depósito con estanterías que se llenan y vacían, mesa de empaque, camioneta del correo; en Black Friday, cajas por todos lados.

**Decisiones propias:** (1) catálogo: pocos productos o muchos; (2) cuánto stock comprar y cuándo (quedarte sin stock o tener plata inmovilizada); (3) canales y presupuesto de anuncios; (4) envío gratis o cobrado; (5) política de devoluciones (generosa vende más y cuesta más); (6) depósito propio o logística tercerizada; (7) vender también en marketplaces o tiendas físicas (más alcance, menos margen y menos relación con el cliente).

**Métricas propias:** CAC · conversión · valor del pedido · recompra · % de devoluciones · rotación de inventario · retorno de los anuncios (ROAS) · margen de contribución por pedido.

**Eventos propios:** los anuncios suben 30% · un cambio de privacidad rompe la medición · producto viral sin stock · contenedor demorado en el puerto · copia barata en un marketplace · huelga del correo · Black Friday · lote fallado con devoluciones masivas · cambio de reglas de importación.

**Cómo escala:** más productos → marketplaces → mayoristas y tiendas → otros países → más marcas (holding de marcas) → tiendas propias.

**Cómo se valúa:** 1–3× ventas o 6–12× EBITDA según crecimiento y margen.

| Ficha | E2 Marca propia online | E1 Venta por catálogo (época) |
| --- | --- | --- |
| Nicho de ejemplo | Cosmética natural | Ropa y artículos para el hogar por catálogo y correo |
| Existe | 1997– (despega ~2010 con las redes) | 1980–2010 (después lo reemplaza internet) |
| Clientes | Consumidores | Consumidores |
| Modelos de negocio | Venta única, suscripción de reposición, mayorista | Venta única, club de compras |
| Cómo cobra | Precio por producto, kits, envío gratis desde cierto monto, suscripción con descuento, cupones | Precio fijo de catálogo por temporada, cuotas, envío por peso |
| Margen bruto y costo variable | 55–70%; producto + envío US$ 6–12 + cobro 3% + devoluciones 5–30% (en el juego: la crema cuesta US$ 7 y vale US$ 32; armado US$ 3,2 + empaque US$ 1,1 + envío US$ 7,5 por pedido; un pedido deja US$ 22–30 en intermedio y US$ 8–14 en barato) | 40–50%; producto, impresión y envío de catálogos, centro de llamadas |
| Costos fijos mínimos | ≈ US$ 5–15 k/mes | ≈ US$ 20 k/mes |
| Inversión inicial · 1ª venta | US$ 20–100 k (primer lote, tienda, fotos) · 1–3 meses (en el juego: un producto ≈ US$ 24 k entre fórmula, tienda y primer lote de 2.000; la línea corta ≈ US$ 43 k; 8 semanas) | US$ 50–200 k · 2–4 meses |
| Capital de trabajo | El fabricante cobra 30–50% por adelantado, 2–4 meses de demora; cobrás al instante (en el juego: laboratorio del país 40% de adelanto, 8 semanas, mínimo 1.500; de afuera 38% más barato, 16 semanas, mínimo 5.000, pagado entero al despachar y al dólar del día) | Stock por temporada; contrarreembolso o tarjeta |
| Cuello de botella | Stock y presupuesto de anuncios | Centro de llamadas y depósito |
| Estacionalidad | Alta (noviembre y diciembre) | Alta (Navidad = 30–40% del año) |
| Regulación | Baja (registro de cosméticos según el país) | Baja |
| Efecto red · escala | No · media | No · media (impresión) |
| Barreras · competencia | Bajas; competencia altísima | Bajas–medias (listas de clientes) |
| Ciclo de venta | Impulso | Impulso con demora (correo) |
| Canales · costo por cliente | Redes US$ 20–80; buscadores; influencers; email (barato, para recompra) (en el juego: CAC de US$ 25–45 en EE. UU.; cada visita extra sale más cara; emails US$ 20 + US$ 15 cada mil clientes) | Catálogos enviados (responde 1–3%), avisos en revistas, listas alquiladas |
| Sensibilidad al precio B / I / P | −2,0 / −1,3 / −0,6 | −1,8 / −1,2 / −0,7 |
| Mercado EE. UU. | E-commerce ≈ US$ 1.200.000 M; marcas propias ≈ US$ 150.000 M, +10% | ≈ US$ 70.000 M en 1995; cae desde 2000 |
| Economía · tasas · cambio · modas | ●●○ ●●○ ●●○ ●●● | ●●○ ●○○ ●○○ ●●○ |
| Valuación | 1–3× ventas | 0,5–1× ventas |
| Lo propio del rubro | Subasta de anuncios que se encarece con el gasto | Tirada y respuesta de cada catálogo |

---

## 7 · Comercio físico

**Qué la hace distinta:** la ubicación decide; el alquiler es fijo y las ventas no; la gente que pasa por la puerta; mermas por robos y vencimientos.

**Pantalla — "Sucursales":** mapa del barrio con flujo de gente; cada local con m², alquiler, tráfico, conversión (entran y compran), ticket, ventas por m²; surtido por categoría (margen y rotación); mermas; horarios y cajas.

**Escena:** la vereda con gente que pasa; vidriera; cajas con fila según la hora; persiana baja de noche.

**Decisiones propias:** (1) ubicación (calle principal cara, secundaria, shopping con % de ventas); (2) surtido y marcas propias; (3) precios y ofertas (traen gente, comen margen); (4) horarios y personal; (5) vidriera y diseño del local; (6) seguridad (cámaras, guardias) contra mermas; (7) comprar a distribuidores o directo a fábricas.

**Métricas propias:** ventas por m² · tráfico y conversión · ticket promedio · mermas % · rotación · ventas en locales comparables · margen por categoría.

**Eventos propios:** abre un competidor grande en la cuadra · robo o asalto · aumento del alquiler al renovar · obra o corte de calle · una tecnología mata el rubro (streaming, cámaras digitales, compras online) · liquidación de temporada · inspección municipal · un proveedor exige pago por adelantado.

**Cómo escala:** más locales → cadena con centro de distribución → marcas propias → franquicias → formatos nuevos (online, proximidad).

**Cómo se valúa:** 5–8× EBITDA, más los inmuebles si son propios.

| Ficha | C1 Supermercado | C2 Tienda de ropa | C3 Videoclub (época) | C4 Casa de fotos (época) |
| --- | --- | --- | --- | --- |
| Nicho de ejemplo | Supermercado de barrio que puede volverse cadena | Ropa urbana en calle comercial o shopping | Videoclub de barrio | Rollos, revelado y copias |
| Existe | 1980– | 1980– | 1980–~2012 (lo mata el streaming) | 1980–~2008 (lo matan las cámaras digitales) |
| Clientes | Consumidores | Consumidores | Consumidores | Consumidores, escuelas |
| Modelos de negocio | Venta, marcas propias, franquicia | Venta, franquicia | Alquiler, socios con cuota, venta de usadas | Revelado, venta de rollos y cámaras, fotos carnet |
| Cómo cobra | Precio por producto, ofertas semanales, programa de puntos | Precio por temporada, rebajas, liquidación | Precio por alquiler (estreno o catálogo), recargo por devolución tardía, membresía | Precio por revelado + por copia; "en 1 hora" con recargo |
| Margen bruto y costo variable | 22–28%; mermas 2–3%; EBITDA 3–6% (en el juego: 23–31% según precios; 1–9% después de todo) | 50–60% antes de rebajas; 40–50% después (en el juego: 40–50% en el año) | 60–70% (una copia se paga con ~25 alquileres) | Revelado 50–65%; rollos 20–30% |
| Costos fijos mínimos | Almacén ≈ US$ 15 k/mes; súper ≈ US$ 150 k/mes | ≈ US$ 15–30 k/mes | ≈ US$ 8–15 k/mes | ≈ US$ 8–12 k/mes |
| Inversión inicial · 1ª venta | Almacén US$ 50–150 k; súper US$ 2–10 M · 2–4 meses (en el juego: autoservicio ≈ US$ 90 k de obra y súper ≈ US$ 1,5 M, más la mercadería; 8 y 16 semanas de obra) | US$ 80–300 k · 1–3 meses (en el juego: ≈ US$ 85 k de obra más la mercadería; 6 semanas) | US$ 50–150 k (2 a 5 mil títulos) · 1–2 meses | Máquina de revelado US$ 100–200 k · 1 mes |
| Capital de trabajo | A favor: cobrás al contado y pagás a 30–60 días (la clave del negocio; el plazo largo se gana pagando bien y cuesta según las tasas del país) | Stock comprado 4–6 meses antes (en el juego: la colección se encarga ~3 meses antes al taller, con 30% de seña y el resto a 30, 60 y 90 días de que llega; o ~5 meses antes, importada, pagada al despacharla) | Copias de estreno caras | Químicos y papel |
| Cuello de botella | Metros de góndola y cajas | Tener el talle y el color justos | Copias de estrenos el viernes | Capacidad de la máquina |
| Estacionalidad | Baja (fiestas) | Alta (2 temporadas + fiestas) | Fines de semana, lluvia, invierno | Vacaciones y fiestas |
| Regulación | Habilitación y alimentos | Baja | Baja | Residuos químicos |
| Efecto red · escala | No · muy alta | No · media | No · media | No · media |
| Barreras · competencia | Escala y ubicaciones; grandes cadenas | Bajas | Bajas; cadenas nacionales | Bajas |
| Ciclo de venta | Rutina | Impulso | Impulso | Necesidad |
| Canales · costo por cliente | Ubicación, volantes de ofertas, puntos | Vidriera, redes, shopping | Ubicación, socios, carteles de estrenos | Ubicación, turismo, escuelas |
| Sensibilidad al precio B / I / P | −2,0 / −1,2 / −0,6 (en el motor, sobre el precio contra el barrio: −4,8 / −3,6 / −2,2) | −2,0 / −1,2 / −0,5 (en el motor: −2,8 / −1,9 / −1,0) | −1,5 / −1,0 / −0,6 | −1,5 / −1,0 / −0,6 |
| Mercado EE. UU. | ≈ US$ 850.000 M, +3% | ≈ US$ 300.000 M, +2% | ≈ US$ 10.000 M (1990–2005); después cae ~25% por año | ≈ US$ 7.000 M (fines de los 90); después cae ~30% por año |
| Economía · tasas · cambio · modas | ●○○ ○○○ ●●○ ○○○ | ●●● ●○○ ●●○ ●●● | ●○○ ○○○ ○○○ ●●○ | ●○○ ○○○ ●○○ ●○○ |
| Valuación | 6–9× EBITDA | 4–7× EBITDA | 3–5× EBITDA (cae a cero con el streaming) | 3–5× EBITDA (idem con lo digital) |
| Lo propio del rubro | Góndola por categoría y vencimientos | Curva de talles y rebajas | Cola de reservas de estrenos | Capacidad de revelado y pasarse a impresión digital |

---

## 8 · Hardware y electrónica

**Qué la hace distinta:** diseñás algo físico que se fabrica lejos, con mínimos de producción, meses de demora y un stock que pierde valor cada mes.

**Pantalla — "Productos y suministro":** cada producto con su lista de componentes (costo, proveedor, demora), órdenes al fabricante (mínimo, demora, adelanto), stock con su "edad" y el valor que pierde, calendario de lanzamientos (diseño → prototipo → certificación → producción), fallas y garantías.

**Escena:** mesa de diseño con prototipos e impresora 3D; después, depósito con cajas apiladas y contenedores llegando.

**Decisiones propias:** (1) especificaciones (más prestaciones = más costo); (2) cuántas unidades encargar (mínimos contra stock que envejece); (3) fábrica propia o tercerizada en Asia; (4) cuándo lanzar el próximo modelo (le quita ventas al actual); (5) canales: cadenas, online directo, operadores; (6) sumar una suscripción al aparato; (7) certificaciones por país.

**Métricas propias:** costo de componentes por unidad · margen por producto · semanas de stock · edad del stock · tasa de fallas · meses hasta el próximo lanzamiento.

**Eventos propios:** escasez de chips · cae el precio de un componente (tu stock vale menos) · lote defectuoso y retiro · un competidor lanza algo mejor y más barato · arancel a la importación · certificación rechazada · producto viral sin stock · un estándar nuevo vuelve viejo tu producto.

**Cómo escala:** un producto → línea → marca → canales globales → fábrica propia → ecosistema con servicios.

**Cómo se valúa:** 0,5–2× ventas o 6–10× EBITDA; más alto con suscripciones.

| Ficha | W1 Computadoras | W2 Electrónica de consumo |
| --- | --- | --- |
| Nicho de ejemplo | Armado y venta de computadoras con tu marca | Auriculares y parlantes inteligentes con app |
| Existe | 1980– (desde ~2000 se vuelve commodity) | 1980– (aparatos conectados desde ~2010) |
| Clientes | Consumidores, pymes, escuelas, gobierno | Consumidores |
| Modelos de negocio | Venta única, a medida, contratos y licitaciones, servicio técnico | Venta única, hardware + suscripción, fabricación para otras marcas |
| Cómo cobra | Precio por configuración armada a gusto; garantía extendida; licitaciones | Precio por modelo; combos; suscripción a funciones premium |
| Margen bruto y costo variable | 30–40% en los 80; 10–20% desde 2000 | 25–45%; garantías 2–5% |
| Costos fijos mínimos | ≈ US$ 20–50 k/mes | ≈ US$ 30–80 k/mes (ingeniería) |
| Inversión inicial · 1ª venta | US$ 100–500 k · 2–4 meses | US$ 0,2–2 M (desarrollo, moldes, primer lote) · 9–18 meses |
| Capital de trabajo | Los componentes bajan 1–3% por mes: el stock pierde plata · cobro 30–60 días a comercios | Adelanto al fabricante 30–50%; 3–4 meses de demora |
| Cuello de botella | Componentes | Ingeniería y fabricación |
| Estacionalidad | Vuelta a clases y fin de año | Muy alta (el último trimestre ≈ 40% del año) |
| Regulación | Seguridad eléctrica | Radio y seguridad (1–3 meses) |
| Efecto red · escala | No · muy alta | Medio (ecosistema, app) · alta |
| Barreras · competencia | Marca y escala; marcas globales | Medias; gigantes y copias |
| Ciclo de venta | Corto (consumo); 1–3 meses (empresas) | Impulso o regalo |
| Canales · costo por cliente | Tiendas de computación, venta directa, licitaciones | Cadenas (se quedan 30–40%), online, preventa por crowdfunding |
| Sensibilidad al precio B / I / P | −2,5 / −1,5 / −0,8 | −2,0 / −1,3 / −0,7 |
| Mercado EE. UU. hoy | ≈ US$ 60.000 M (≈ US$ 20.000 M en 1985) | Electrónica de consumo ≈ US$ 500.000 M; un nicho US$ 1.000–20.000 M |
| Economía · tasas · cambio · modas | ●●● ●○○ ●●● ●○○ | ●●○ ●○○ ●●● ●●● |
| Valuación | 0,3–1× ventas | 1–3× ventas |
| Lo propio del rubro | Precio de componentes que cae mes a mes | Calendario de lanzamientos y modelos que se roban ventas |

---

## 9 · Marketplaces y plataformas

**Qué la hace distinta:** hay que conseguir dos lados a la vez; se gana ciudad por ciudad; el que llega primero a tener suficiente oferta y demanda se lleva casi todo; al principio se subsidia.

**Pantalla — "Plataforma":** mapa de ciudades o categorías con su liquidez (oferta frente a demanda, % de búsquedas con resultado, tiempo de espera), volumen transaccionado (GMV), comisión, subsidios por lado, calidad (reseñas, reclamos, fraude); en delivery: repartidores activos, pedidos por hora, tiempo de entrega, costo por pedido.

**Escena:** oficina con un gran mapa en la pared que se enciende ciudad por ciudad; en delivery, motos y bicis que entran y salen.

**Decisiones propias:** (1) qué lado subsidiar y cuánto; (2) comisión por categoría; (3) en qué ciudades o categorías abrir, y cuándo; (4) calidad: verificación, reseñas, protección al comprador (cuesta; baja el fraude); (5) servicios que suman ingresos: publicidad interna, pagos, logística, suscripción de envíos; (6) exclusividad con vendedores o restaurantes grandes; (7) (delivery) repartidores independientes o empleados.

**Métricas propias:** GMV · comisión efectiva · ingresos netos · liquidez · retención de compradores y vendedores · contribución por pedido · frecuencia de compra.

**Eventos propios:** un competidor con mucha plata llega regalando cupones · regulación laboral de repartidores · fraude organizado · un vendedor grande se va · huelga de repartidores · un gigante lanza su marketplace · caída en hora pico · cambio impositivo para vendedores online.

**Cómo escala:** una ciudad o categoría → liquidez → copiar el manual en la siguiente → nuevas categorías → pagos y logística propias (ecosistema) → otros países.

**Cómo se valúa:** 0,3–1× GMV o 2–8× ingresos netos; muy sensible al crecimiento y a ser el número 1.

| Ficha | M1 Compraventa online | M2 Delivery de comida |
| --- | --- | --- |
| Nicho de ejemplo | Marketplace de productos nuevos y usados | App de pedidos a restaurantes |
| Existe | 1996– | 2010– |
| Clientes | Consumidores y pymes (dos lados) | Consumidores, restaurantes y repartidores (tres lados) |
| Modelos de negocio | Comisión, publicidad, suscripción, pagos | Comisión, tarifa de envío, suscripción, publicidad |
| Cómo cobra | Comisión por venta 8–15% según categoría; publicaciones destacadas; envío | Comisión al restaurante 15–30%; tarifa de envío al cliente que sube con la demanda; suscripción de envíos gratis |
| Margen bruto y costo variable | 60–75% sobre ingresos netos; cobros 2–3% del GMV, atención, fraude | Al principio, cada pedido pierde plata; repartidor US$ 4–8 por pedido |
| Costos fijos mínimos | ≈ US$ 20–50 k/mes | ≈ US$ 30–80 k/mes |
| Inversión inicial · 1ª venta | US$ 100–500 k · 2–4 meses | US$ 0,2–1 M · 3–6 meses |
| Capital de trabajo | A favor: retenés la plata unos días antes de pagarle al vendedor | A favor, igual |
| Cuello de botella | Suficiente oferta | Repartidores en hora pico |
| Estacionalidad | Último trimestre | Lluvia, frío y partidos suben; verano baja |
| Regulación | Protección al consumidor e impuestos | Laboral, alta y cambiante |
| Efecto red · escala | Muy alto (nacional) · alta | Alto pero local (por ciudad) · media |
| Barreras · competencia | Muy altas una vez que tenés la red | Medias; guerra de subsidios entre 2 o 3 |
| Ciclo de venta | Impulso | Impulso |
| Canales · costo por cliente | Buscadores, marca, cupones | Cupones, redes, alianzas con restaurantes |
| Sensibilidad al precio | Vendedores ante la comisión −1,2; compradores −1,5 | Clientes ante el envío −1,8; restaurantes ante la comisión −1,0 |
| Mercado EE. UU. hoy | E-commerce ≈ US$ 1.200.000 M (60% por marketplaces) | ≈ US$ 90.000 M de GMV, +8% |
| Economía · tasas · cambio · modas | ●●○ ●●○ ●○○ ●●○ | ●●○ ●●● ●○○ ●●○ |
| Valuación | 0,3–1× GMV | 2–5× ingresos |
| Lo propio del rubro | Confianza y fraude por categoría | Tiempo de entrega y repartidores por hora |

---

## 10 · Fintech y bancos

**Qué la hace distinta:** el producto es plata; ganás si te devuelven; el regulador exige capital y licencias; las tasas lo cambian todo.

**Pantalla — "Cartera y riesgo":** préstamos por mes de origen con morosidad a 30, 60 y 90 días; tasa cobrada frente al costo de fondeo; previsiones; capital frente al exigido; depósitos (banco); volumen procesado y fraude (pagos); política de crédito (puntaje mínimo para aprobar).

**Escena:** de una oficina con pantallas de datos a una sala de control con gráficos de riesgo; un banco con sucursal y bóveda (antes) o solo app (después de 2015).

**Decisiones propias:** (1) política de crédito: aprobar más = más volumen y más morosidad; (2) tasa o comisión; (3) fondeo: capital propio, líneas de bancos, fideicomisos, depósitos (si sos banco); (4) inversión en prevención de fraude y modelo de riesgo; (5) licencia: usar la de otro, propia limitada o banco completo (años); (6) cobranza amable o agresiva (recupera más, cuesta reputación); (7) (pagos) cuotas sin interés subsidiadas y plazos de acreditación.

**Métricas propias:** cartera · morosidad a 90 días · margen financiero · costo del riesgo · fraude % · capital sobre activos · costo de fondeo · volumen procesado.

**Eventos propios:** sube la tasa del banco central · una recesión dispara la morosidad · ataque de fraude · el regulador pone topes de tasa o exige más capital · corrida de depositantes · un banco te corta el fondeo · el sistema se cae el día de cobro de sueldos · multa por lavado si los controles son flojos.

**Cómo escala:** un producto → más productos (cuenta, tarjeta, préstamo, inversión) → licencia bancaria → otros países → comprar bancos chicos.

**Cómo se valúa:** financieras y bancos, por múltiplo de su patrimonio (0,5–2,5× según cuánto ganan sobre ese patrimonio); pagos, 3–10× ingresos.

| Ficha | F1 Financiera | F2 Pagos | F3 Banco |
| --- | --- | --- | --- |
| Nicho de ejemplo | Préstamos personales online | Cobros con tarjeta y QR para comercios + billetera | Banco comercial, con sucursales o digital |
| Existe | 1980– (online desde ~2008) | 1990– (billetera desde ~2012) | 1980– (banco digital desde ~2015) |
| Clientes | Consumidores | Pymes, grandes, consumidores | Todos |
| Modelos de negocio | Interés y comisiones | Comisión por transacción, intereses sobre saldos, préstamos a comercios | Margen financiero, comisiones |
| Cómo cobra | Tasa anual según el riesgo del cliente, plazo, cargo de otorgamiento | % por cobro según plazo de acreditación (más rápido = más caro), alquiler de terminal, cuotas | Tasa activa y pasiva, mantenimiento de cuenta, comisiones |
| Margen bruto y costo variable | Tasa 20–40% anual (EE. UU.) − fondeo − pérdidas 5–15% de la cartera por año | Cobra 1,5–3%, paga 1–2% a la red, le quedan 0,3–1% | Margen financiero 2,5–4% de los activos |
| Costos fijos mínimos | ≈ US$ 30–60 k/mes | ≈ US$ 50–100 k/mes | ≈ US$ 1 M/mes o más |
| Inversión inicial · 1ª venta | Capital US$ 1–5 M (prestás 3–5 veces eso con deuda) · 3–6 meses | US$ 0,5–3 M · 6–12 meses | Capital mínimo regulatorio US$ 10–30 M+ · 1–2 años (licencia) |
| Capital de trabajo | La cartera es el capital de trabajo | Acreditás a comercios en 1–30 días | Los depósitos financian los préstamos; capital ≥ 10–12% de los activos ponderados por riesgo |
| Cuello de botella | Fondeo y capital | Integraciones y cumplimiento | Capital regulatorio |
| Estacionalidad | Diciembre y vuelta a clases | Último trimestre | Baja |
| Regulación | Alta | Alta (licencia de pagos, antilavado) | Muy alta |
| Efecto red · escala | No · media (datos del modelo) | Alto (dos lados) · muy alta | Bajo · alta |
| Barreras · competencia | Capital y regulación | Altas; gigantes | Muy altas |
| Ciclo de venta | Inmediato | Pymes semanas; grandes 3–9 meses | Cuentas inmediato; empresas 1–3 meses |
| Canales · costo por cliente | Online y redes, crédito en comercios, comparadores · US$ 100–300 | Vendedores a comercios, integraciones con tiendas online | Sucursales, app, empresas |
| Sensibilidad al precio B / I / P | −1,5 / −1,0 / −0,5 (si bajás la tasa atraés mejores clientes) | Pymes −1,5; grandes −2,5 | −1,2 / −0,8 / −0,5 |
| Mercado EE. UU. hoy | ≈ US$ 250.000 M de cartera | ≈ US$ 100.000 M de comisiones de cobro | ≈ US$ 24 billones de activos |
| Economía · tasas · cambio · modas | ●●● ●●● ●●○ ●○○ | ●●○ ●●○ ●○○ ●●○ | ●●● ●●● ●●○ ○○○ |
| Valuación | 1–2× patrimonio | 3–10× ingresos | 0,8–2× patrimonio |
| Lo propio del rubro | Cohortes de morosidad | Fraude y plazo de acreditación | Depósitos y riesgo de corrida |

---

## 11 · Inmobiliaria y construcción

**Qué la hace distinta:** todo se financia con deuda y preventa; los proyectos duran años; las tasas deciden si vendés.

**Pantalla — "Obras":** mapa de terrenos disponibles (precio, zona, lo que se puede construir); cada proyecto con sus etapas (terreno → permisos → preventa → obra → entrega), % vendido, avance, costo por m² frente al presupuesto, financiamiento; en constructora: licitaciones abiertas, obras en curso y certificados por cobrar.

**Escena:** terreno con cartel; grúa y estructura que crece piso a piso; edificio terminado con luces en las ventanas vendidas.

**Decisiones propias:** (1) comprar el terreno o pagarlo con m² del edificio terminado (canje); (2) qué construir (económico, medio, premium, oficinas); (3) cuánto vender en preventa (menos riesgo, menos precio); (4) financiamiento: préstamo de obra, fideicomiso con inversores, preventa; (5) ritmo de obra (acelerar cuesta; demorar encarece); (6) (constructora) a qué licitaciones presentarte y con qué margen; (7) contratos con ajuste por inflación o a precio fijo.

**Métricas propias:** m² en desarrollo · % vendido · margen por proyecto · costo por m² · deuda sobre valor del proyecto · meses de obra restantes · cartera de obras contratadas.

**Eventos propios:** permisos demorados 6–12 meses · suba del cemento y del hierro · suben las tasas y se frenan las ventas · accidente en obra · huelga de la construcción · compradores de preventa que no pagan · el Estado paga con meses de atraso · hallazgo arqueológico o ambiental · cambio del código de edificación.

**Cómo escala:** un edificio → varios a la vez → banco de tierras → barrios → oficinas y centros comerciales → quedarte con lo construido y alquilarlo → otros países.

**Cómo se valúa:** valor de los activos menos la deuda (terrenos y proyectos a valor de mercado); constructora, 4–6× EBITDA o según su cartera de obras.

| Ficha | R1 Desarrolladora | R2 Constructora |
| --- | --- | --- |
| Nicho de ejemplo | Edificios residenciales de 8 a 40 departamentos | Obras privadas y públicas por contrato |
| Existe | 1980– | 1980– |
| Clientes | Consumidores, inversores | Desarrolladoras, empresas, gobierno |
| Modelos de negocio | Venta en preventa y terminada; alquiler | Contrato por obra (precio fijo o costo + honorario); licitaciones |
| Cómo cobra | Precio por m² según piso, orientación y etapa (más barato "en pozo"); anticipo + cuotas durante la obra | Precio de la oferta; certificados mensuales de avance; ajustes por inflación; adicionales |
| Margen bruto y costo variable | 15–30% sobre ventas; terreno 15–25%, obra 50–60%, comisiones 3–5%, permisos y honorarios 5–8% | 8–15%; EBITDA 4–8% |
| Costos fijos mínimos | ≈ US$ 20–40 k/mes | ≈ US$ 30–80 k/mes |
| Inversión inicial · 1ª venta | Edificio chico US$ 2–6 M (30% propio, el resto deuda o preventa) · preventa a los 6–12 meses; ciclo de 2–4 años | US$ 0,2–1 M (equipos, seguros de caución) · 2–6 meses |
| Capital de trabajo | Enorme: terreno y obra antes de cobrarlo todo | Certificados a 30–90 días (el Estado, 90–180); te retienen 5–10% hasta el final |
| Cuello de botella | Plata y permisos | Capataces e ingenieros; capacidad de caución |
| Estacionalidad | Baja | Lluvias e invierno |
| Regulación | Permisos de obra (6–18 meses), código de edificación | Registro de constructores |
| Efecto red · escala | No · media | No · media |
| Barreras · competencia | Capital y terrenos | Antecedentes (para obras grandes hay que haber hecho otras) |
| Ciclo de venta | 1–6 meses por unidad | Licitaciones 2–6 meses |
| Canales · costo por cliente | Inmobiliarias (3–6%), portales, cartel en obra | Licitaciones públicas, contactos con desarrolladoras |
| Sensibilidad al precio B / I / P | −1,5 / −1,0 / −0,5 | En licitación gana el precio más bajo, con penalidad por calidad |
| Mercado EE. UU. hoy | Vivienda nueva ≈ US$ 650.000 M | Construcción ≈ US$ 2.000.000 M |
| Economía · tasas · cambio · modas | ●●● ●●● ●●● ○○○ | ●●● ●●○ ●○○ ○○○ (+ gasto público ●●●) |
| Valuación | 0,6–1,2× activos netos | 4–6× EBITDA |
| Lo propio del rubro | Preventa por unidad y canje de terreno | Licitaciones y certificados de obra |

---

## 12 · Consultoras y agencias

**Qué la hace distinta:** vendés horas de gente; crecer = contratar; el margen depende de cuántas horas facturás; los clientes siguen a las personas.

**Pantalla — "Equipo y proyectos":** pirámide (juniors, seniors, gerentes, socios) con tarifa y costo por hora, utilización (% de horas facturables), proyectos activos (horas presupuestadas frente a consumidas, margen), propuestas en curso con su probabilidad, gente sin proyecto.

**Escena:** oficina con salas de reunión; pizarras con diagramas; gente que sale con valijas a ver clientes.

**Decisiones propias:** (1) cómo cobrar: por hora, precio fijo, abono mensual o por resultado; (2) forma de la pirámide (más juniors = más margen y menos calidad); (3) especializarte o ser generalista; (4) contratar antes de ganar proyectos (gente ociosa) o después (perdés propuestas); (5) a qué propuestas presentarte; (6) capacitación y certificaciones; (7) convertir un servicio en producto (pasa a Software).

**Métricas propias:** utilización · tarifa promedio cobrada · ingresos por empleado · margen por proyecto · rotación · concentración de clientes · % de propuestas ganadas · cartera contratada.

**Eventos propios:** un socio se va con clientes · un cliente grande recorta o cancela · un proyecto a precio fijo se pasa de horas · la competencia se lleva un equipo entero · el tipo de cambio cambia el costo de tu gente en dólares · una tecnología (IA) automatiza parte del servicio · premio o caso famoso · error profesional con demanda.

**Cómo escala:** más gente → oficinas en otras ciudades y países → nuevas líneas de servicio → comprar consultoras chicas → productos propios → que te compre una red global.

**Cómo se valúa:** 5–10× EBITDA; más si hay contratos recurrentes y poca dependencia de una persona.

| Ficha | K1 Consultora de gestión | K2 Agencia de publicidad | K3 Software a medida |
| --- | --- | --- | --- |
| Nicho de ejemplo | Estrategia y operaciones para empresas medianas | Agencia creativa y de marketing digital | Desarrollo para empresas del exterior (exportación de servicios) |
| Existe | 1980– | 1980– (digital desde ~2005) | 1980– (exportación fuerte desde ~2000) |
| Clientes | Grandes, pymes, gobierno | Empresas de consumo, pymes | Empresas del exterior y locales |
| Modelos de negocio | Horas, proyecto, abono, éxito | Abono mensual, proyecto, comisión sobre medios | Horas, equipo dedicado mensual, proyecto |
| Cómo cobra | Tarifa diaria por nivel; precio por proyecto; bono por resultado | Abono por cuenta + honorario por campaña + % de la inversión en medios | Precio por hora por perfil o equipo dedicado a tarifa mensual, en dólares |
| Tarifa de referencia | US$ 150–250 la hora junior, 300–500 senior, 600+ socio | Abono US$ 5–50 k/mes | Desde Latinoamérica US$ 25–60 la hora; en EE. UU. US$ 100–200 |
| Margen bruto y costo variable | El sueldo es 35–45% de la tarifa; EBITDA 15–25% | EBITDA 10–20% | EBITDA 15–25% |
| Costos fijos mínimos | ≈ US$ 10 k/mes empezando solo | ≈ US$ 15–30 k/mes | ≈ US$ 10–20 k/mes |
| Inversión inicial · 1ª venta | US$ 10–50 k · 1–3 meses | US$ 20–80 k · 1–2 meses | US$ 10–50 k · 1–2 meses |
| Capital de trabajo | Cobro 45–90 días | Cobro 60–90; a veces pagás medios antes de cobrar | Cobro 30–60 |
| Cuello de botella | Socios que venden y seniors que ejecutan | Creativos y ejecutivos de cuenta | Desarrolladores senior (escasos, rotan mucho) |
| Estacionalidad | Presupuestos anuales (primer trimestre lento) | Último trimestre | Baja |
| Regulación | Baja | Baja | Baja (régimen de exportación de servicios) |
| Efecto red · escala | Reputación · baja | No · baja–media | No · baja–media |
| Barreras · competencia | Reputación; grandes firmas globales | Bajas; holdings globales | Bajas; India, Europa del Este, Latinoamérica |
| Ciclo de venta | 1–6 meses | Concursos de cuentas 1–3 meses | 1–3 meses |
| Canales · costo por cliente | Contactos, referidos, publicaciones | Premios, contactos, concursos | Referidos, plataformas freelance, vendedores en el exterior |
| Sensibilidad al precio | −0,8 | −1,0 | −1,2 |
| Mercado EE. UU. hoy | ≈ US$ 300.000 M | ≈ US$ 70.000 M | ≈ US$ 40.000 M |
| Economía · tasas · cambio · modas | ●●● ●○○ ○○○ ●○○ | ●●● ●○○ ○○○ ●●○ | ●●○ ●○○ ●●● ●●○ |
| Valuación | 6–10× EBITDA | 5–8× EBITDA | 5–8× EBITDA |
| Lo propio del rubro | Pirámide y tarifas por nivel | Concursos de cuentas | Tipo de cambio entre lo que cobrás y lo que pagás |

---

## 13 · Salud

**Qué la hace distinta:** los profesionales son escasos; la mayor parte la pagan seguros con aranceles fijos y demoras; regulación en todo; equipos caros.

**Pantalla — "Centro de salud":** especialidades y profesionales (agenda, turnos ofrecidos y usados), consultorios y equipos (uso), mezcla de pagadores (particulares, seguros, Estado) con arancel y días de cobro, facturación rechazada, calidad (satisfacción, complicaciones); laboratorio: muestras por día, equipos, tiempo de entrega, puntos de extracción.

**Escena:** recepción con sala de espera que se llena; consultorios con luces; laboratorio con analizadores y tubos.

**Decisiones propias:** (1) qué especialidades ofrecer; (2) con qué seguros trabajar (volumen con arancel bajo o particulares con arancel alto); (3) profesionales empleados o pagados por prestación; (4) equipamiento (un resonador cuesta mucho y factura mucho); (5) horarios y guardia; (6) calidad y acreditación (cuesta; sube reputación y aranceles); (7) (laboratorio) centralizar el procesamiento y abrir puntos de extracción.

**Métricas propias:** ocupación de la agenda · ingreso por consulta o estudio · días de cobro por pagador · % de facturación rechazada · costo por estudio · satisfacción · profesionales por especialidad.

**Eventos propios:** un seguro te baja el arancel o deja de derivarte · juicio por mala praxis · epidemia · se rompe un equipo crítico · renuncia un médico estrella · inspección o acreditación · faltan enfermeros · aranceles actualizados por debajo de la inflación.

**Cómo escala:** consultorio → centro médico → clínica con internación → red de centros → hospital → tu propio seguro de salud.

**Cómo se valúa:** 8–12× EBITDA.

| Ficha | Q1 Centro médico | Q2 Laboratorio de análisis |
| --- | --- | --- |
| Nicho de ejemplo | Centro ambulatorio con especialidades e imágenes | Análisis clínicos con puntos de extracción |
| Existe | 1980– (telemedicina desde ~2015) | 1980– |
| Clientes | Pacientes, seguros, Estado | Pacientes, seguros, otros centros |
| Modelos de negocio | Por prestación, abono por paciente, particular | Por estudio, convenios, servicio a otros laboratorios |
| Cómo cobra | Arancel por consulta y estudio según quién paga; copago; paquetes de chequeo | Precio por estudio o perfil; convenios por volumen; extracción a domicilio con recargo |
| Margen bruto y costo variable | Honorarios médicos 40–60% del ingreso; EBITDA 8–15% | Reactivos 15–30% por estudio en equipos automáticos; EBITDA 15–25% con escala |
| Costos fijos mínimos | ≈ US$ 50–150 k/mes | ≈ US$ 40–100 k/mes |
| Inversión inicial · 1ª venta | US$ 0,3–2 M · 3–6 meses | US$ 0,2–1 M (los equipos se pueden recibir prestados a cambio de comprar reactivos) · 2–4 meses |
| Capital de trabajo | Cobro a seguros 30–120 días, con rechazos | Cobro a seguros 30–90 días |
| Cuello de botella | Médicos especialistas | Capacidad de los equipos y puntos de extracción |
| Estacionalidad | Invierno alto; vacaciones bajo | Chequeos de principio de año; epidemias |
| Regulación | Habilitación (3–9 meses), matrícula, acreditación | Habilitación y control de calidad |
| Efecto red · escala | Derivaciones · media | No · muy alta (el costo por estudio cae con el volumen) |
| Barreras · competencia | Medias; hospitales y cadenas | Escala y convenios; grandes cadenas |
| Ciclo de venta | Necesidad | Necesidad |
| Canales · costo por cliente | Cartillas de seguros (lo más importante), médicos que derivan, reputación, buscadores | Médicos que derivan, seguros, puntos de extracción |
| Sensibilidad al precio B / I / P | Con seguro −0,3; particular −1,2 | Con seguro −0,3; particular −1,5 |
| Mercado EE. UU. hoy | ≈ US$ 1.000.000 M (atención ambulatoria) | ≈ US$ 100.000 M |
| Economía · tasas · cambio · modas | ●○○ ●○○ ●○○ ○○○ | ●○○ ●○○ ●●○ ○○○ |
| Valuación | 8–12× EBITDA | 8–12× EBITDA |
| Lo propio del rubro | Mezcla de pagadores y agenda por especialidad | Equipos prestados a cambio de reactivos |

---

## 14 · Energía

**Qué la hace distinta:** proyectos gigantes que se pagan con deuda durante décadas; el precio de la energía no lo ponés vos; los subsidios cambian las reglas.

**Pantalla — "Activos":** mapa con áreas y proyectos por etapa (exploración o desarrollo → construcción → operación), producción diaria, precio de venta (mercado o contrato), costo por unidad (barril o MWh), contratos de venta a largo plazo, deuda de cada proyecto, reservas o vida útil, coberturas.

**Escena:** torre de perforación, o parque de paneles al sol con contenedores de baterías; de noche, paneles quietos y baterías descargando.

**Decisiones propias:** (1) dónde explorar o desarrollar; (2) vender con contrato largo a precio fijo o al precio del mercado; (3) cubrir el precio o no; (4) deuda de proyecto (la paga el propio proyecto) o capital; (5) tecnología (paneles fijos o con seguimiento; baterías de 2 o 4 horas; perforación convencional o no convencional); (6) desarrollar y vender proyectos terminados o quedártelos; (7) mantenimiento frente a producción.

**Métricas propias:** producción · costo por unidad · precio obtenido · reservas o vida útil · factor de capacidad · deuda sobre EBITDA · rentabilidad por proyecto (TIR).

**Eventos propios:** el petróleo cae 50% · pozo seco · derrame · aparecen o se cortan subsidios a renovables · paneles o baterías 20% más baratos · demora en la conexión a la red · granizo o tormenta · el gobierno congela tarifas o sube regalías · expropiación.

**Cómo escala:** un proyecto → cartera → servicios o fabricación → generar y vender a clientes finales → otros países.

**Cómo se valúa:** valor presente de los flujos de cada proyecto; petróleo 3–6× EBITDA o por reservas; renovables con contrato 8–12× EBITDA.

| Ficha | N1 Petróleo y gas | N2 Parque solar | N3 Baterías |
| --- | --- | --- | --- |
| Nicho de ejemplo | Yacimiento maduro para empezar; después, exploración | Parque de 5 a 200 MW | Baterías conectadas a la red eléctrica |
| Existe | 1980– (no convencional desde ~2010) | 2005– (sin subsidio cierra recién desde ~2015) | 2015– |
| Clientes | Refinerías, traders | Distribuidoras, empresas, licitaciones | Operador de la red, distribuidoras |
| Modelos de negocio | Venta de producción | Contrato de energía a largo plazo o mercado | Servicios a la red y compraventa de energía |
| Cómo cobra | Precio internacional menos descuento por calidad | US$ por MWh con contrato de 10–20 años, o precio por hora | Compra barata al mediodía, venta cara a la noche + pago por estar disponible |
| Margen bruto y costo variable | Extracción US$ 10–30 por barril + regalías 12–20% | EBITDA 75–85%; operación US$ 15–25 k por MW por año | EBITDA 50–70%; pierde 2–3% de capacidad por año |
| Costos fijos mínimos | ≈ US$ 100 k/mes o más | Bajos por MW | Bajos |
| Inversión inicial · 1ª venta | Yacimiento maduro chico US$ 2–10 M (vende enseguida); pozo exploratorio US$ 5–50 M, 20–40% de éxito, 3–7 años | US$ 1–1,5 M por MW (hoy; US$ 6 M en 2005); desarrollo previo US$ 50–200 k por MW · 2–4 años | US$ 250–400 por kWh (hoy) · 1–3 años |
| Capital de trabajo | Bajo | Bajo | Bajo |
| Cuello de botella | Equipos de perforación | Permisos y conexión a la red | Conexión y celdas |
| Estacionalidad | Gas en invierno | Más producción en verano | Sigue las diferencias de precio del día |
| Regulación | Alta (concesiones, ambiente) | Alta (subsidios, conexión) | Alta (mercado eléctrico) |
| Efecto red · escala | No · alta | No · media | No · media |
| Barreras · competencia | Capital y concesiones; precio global | Conexión a la red | Conexión y conocimiento del mercado eléctrico |
| Ciclo de venta | Inmediato | Contrato 6–12 meses | Contratos 3–12 meses |
| Canales · costo por cliente | Venta directa | Contratos con empresas, licitaciones | Operador de la red |
| Sensibilidad al precio | Tomás el precio del mundo | −1,5 ante el precio del contrato | Tomás el precio del mercado |
| Mercado EE. UU. hoy | ≈ US$ 400.000 M de producción | ≈ US$ 40.000 M invertidos por año, +10% | ≈ US$ 15.000 M por año, +30% |
| Economía · tasas · cambio · modas | ●●● ●●○ ●●● ●●○ | ●○○ ●●● ●●○ ●●○ (+ subsidios ●●●) | ●○○ ●●● ●●○ ●●○ |
| Valuación | 3–6× EBITDA o por reservas | 8–12× EBITDA | 8–12× EBITDA |
| Lo propio del rubro | Pozos y reservas | Producción por hora y estación | Diferencia de precio entre horas |

---

## 15 · Logística y transporte

**Qué la hace distinta:** activos que se mueven; si vuelven vacíos perdés; el combustible y la densidad de rutas deciden el margen.

**Pantalla — "Flota y rutas":** vehículos (edad, km, estado, propio o leasing), mapa de rutas con volumen, factor de carga por tramo (ida y vuelta), costo por km, combustible, choferes o pilotos (horas, rotación), mantenimiento; paquetería: paquetes por día y entregas a tiempo; aerolínea: asientos ofrecidos, ocupación y tarifa por tramo.

**Escena:** playa de camiones o centro de clasificación con cintas; en aerolínea, hangar y avión en la pista.

**Decisiones propias:** (1) comprar, alquilar (leasing) o tercerizar vehículos; (2) qué rutas o zonas cubrir (densidad = eficiencia); (3) precios por km, kg, pallet o asiento (tarifas que cambian con la demanda); (4) cubrir el precio del combustible o no; (5) mantenimiento preventivo o correctivo; (6) contratos largos con pocos clientes o muchos clientes al día; (7) choferes propios o fleteros independientes.

**Métricas propias:** factor de carga · costo por km (o por asiento-km) · ingreso por km · % de km vacíos · entregas a tiempo · edad de la flota · accidentes por millón de km.

**Eventos propios:** suba del combustible · accidente grave · paro de camioneros o pilotos · robo de carga · nuevo límite de horas de manejo · se va un cliente grande · faltan choferes · un modelo de avión queda en tierra · llega una low-cost a tu ruta.

**Cómo escala:** más vehículos → nuevas rutas → centros de distribución → depósito y logística integral → otros países → alianzas (aerolíneas).

**Cómo se valúa:** 4–8× EBITDA (aerolíneas 4–6×).

| Ficha | L1 Cargas | L2 Paquetería | L3 Aerolínea |
| --- | --- | --- | --- |
| Nicho de ejemplo | Transporte por camión entre ciudades | Última milla para tiendas online | Aerolínea regional |
| Existe | 1980– | 1980– (crece con el e-commerce) | 1980– (low-cost desde ~1995) |
| Clientes | Empresas, agro | Tiendas online, marketplaces, pymes | Consumidores, empresas |
| Modelos de negocio | Por viaje, contrato dedicado | Por paquete, contrato | Pasaje, carga, programa de millas |
| Cómo cobra | Tarifa por km o por viaje según carga, espera y peajes | Precio por paquete según peso, zona y velocidad | Tarifas por clase y anticipación que cambian todos los días; equipaje y extras |
| Margen bruto y costo variable | Combustible 30–40% + chofer 30–40%; margen operativo 3–8% | Margen operativo 5–10%; la clave son los paquetes por parada | Combustible 25–35%, personal 25–35%; margen 2–10%; ocupación de equilibrio 75–80% |
| Costos fijos mínimos | Vos + 1 camión | ≈ US$ 30–60 k/mes | ≈ US$ 2–5 M/mes |
| Inversión inicial · 1ª venta | Camión usado US$ 40–80 k; nuevo US$ 150–180 k · 1–2 semanas | US$ 50–200 k · 1 mes | US$ 20–50 M (2 o 3 aviones en leasing, certificación) · 12–24 meses |
| Capital de trabajo | Cobro 30–60; combustible al contado | Cobro 15–30 | A favor: cobrás antes de volar; depósitos de leasing |
| Cuello de botella | Camiones y choferes | Clasificación y repartidores en el pico | Aviones, pilotos, horarios en aeropuertos |
| Estacionalidad | Cosecha y fin de año | Muy alta (Black Friday y Navidad ×2–3) | Alta (vacaciones) |
| Regulación | Habilitación, licencias, horas de manejo | Media | Muy alta (certificación, rutas) |
| Efecto red · escala | Densidad de rutas · media | Densidad · alta | Red de rutas · alta |
| Barreras · competencia | Bajas; muy fragmentado | Medias; correos y gigantes | Altas; guerras de precios |
| Ciclo de venta | Días (viaje suelto) a meses (contrato) | 1–3 meses | Compra anticipada |
| Canales · costo por cliente | Bolsas de carga, contratos directos, intermediarios | Contratos con tiendas y marketplaces | Web propia, agencias, millas |
| Sensibilidad al precio | Viaje suelto −2,5; contrato −1,2 | −2,0 | Turistas −1,8; negocios −0,6 |
| Mercado EE. UU. hoy | ≈ US$ 900.000 M | ≈ US$ 200.000 M, +6% | ≈ US$ 250.000 M |
| Economía · tasas · cambio · modas | ●●● ●○○ ●○○ ○○○ (+ combustible ●●●) | ●●○ ●○○ ●○○ ●○○ | ●●● ●●○ ●●● ●○○ (+ combustible ●●●) |
| Valuación | 4–6× EBITDA | 6–10× EBITDA | 4–6× EBITDA |
| Lo propio del rubro | Viajes de vuelta vacíos | Pico de Black Friday | Precio que cambia por asiento y por día |

---

## 16 · Medios, entretenimiento y videojuegos

**Qué la hace distinta:** no sabés si algo va a funcionar hasta que sale; pocos éxitos pagan muchos fracasos; la propiedad intelectual rinde por años.

**Pantalla — "Proyectos y catálogo":** proyectos en desarrollo con presupuesto, avance y calidad estimada (que se revela de a poco), equipo creativo; lanzamientos con su curva (pico y caída); catálogo con ingresos que siguen llegando; propiedad intelectual (franquicias, secuelas, licencias); en medios: audiencia, suscriptores e ingresos por publicidad.

**Escena:** estudio con escritorios y pizarras de storyboard; set de filmación; redacción con pantallas de último momento.

**Decisiones propias:** (1) qué proyectos aprobar (género, presupuesto, plataforma); (2) cuánto pulir (más tiempo = más calidad y más costo; riesgo de no terminar nunca); (3) financiar con un editor o distribuidor a cambio de parte de los ingresos, o con plata propia; (4) plataforma (consola, PC, celular; cine, TV, streaming; papel, web, redes); (5) modelo: pago único, gratis con compras, suscripción, publicidad; (6) secuelas (seguras) o ideas nuevas (riesgosas); (7) (medios) muro de pago o gratis con publicidad; línea editorial.

**Métricas propias:** ingresos sobre presupuesto por proyecto · calificación de crítica y público · ingresos del catálogo · valor de la propiedad intelectual · (medios) audiencia, % de suscriptores, ingreso por usuario.

**Eventos propios:** proyecto atrasado y excedido · filtración antes del lanzamiento · éxito viral inesperado · la crítica destruye el estreno · cambio de plataforma dominante · huelga de guionistas o actores · demanda por derechos de autor · un algoritmo de redes cambia y el tráfico cae 40%.

**Cómo escala:** un proyecto → varios equipos → editora o distribuidora propia → catálogo y propiedad intelectual → licencias (merchandising, adaptaciones) → plataforma propia.

**Cómo se valúa:** catálogo y propiedad intelectual + múltiplo de ingresos (videojuegos 2–6×, productoras 1–2×, medios 1–3×).

| Ficha | V1 Videojuegos | V2 Cine y series | V3 Medio de noticias |
| --- | --- | --- | --- |
| Nicho de ejemplo | Estudio de juegos independientes | Productora de películas y series | Diario (papel y después digital) |
| Existe | 1980– (arcades y consolas; celular desde 2008) | 1980– (streaming desde ~2012) | 1980– (web desde ~1996) |
| Clientes | Consumidores, editoras, plataformas | Plataformas, distribuidores, canales | Lectores y anunciantes |
| Modelos de negocio | Pago único, gratis con compras, suscripción, por encargo | Por encargo (costo + 10–30%), coproducción, venta de derechos | Publicidad, suscripción, eventos |
| Cómo cobra | Precio de lanzamiento, rebajas, expansiones, compras en el juego | Precio por película o episodio, preventas por país, % de taquilla | Suscripción, precio por mil visitas, avisos clasificados (papel) |
| Margen bruto y costo variable | Digital 70% (la tienda se queda 30%); físico 30–40% | Alto riesgo; incentivos fiscales 20–40% del costo | Papel 15–25% (años 80–90); digital 0–10% |
| Costos fijos mínimos | ≈ US$ 20–60 k/mes | ≈ US$ 20–50 k/mes | Redacción ≈ US$ 30–80 k/mes |
| Inversión inicial · 1ª venta | Indie US$ 50 k–1 M (1–3 años); mediano US$ 5–30 M; gigante US$ 100–300 M | Desarrollo US$ 0,1–1 M; película independiente US$ 1–10 M · 2–3 años | Digital US$ 50–200 k · 1–3 meses; papel con imprenta US$ 5 M+ |
| Capital de trabajo | Las tiendas pagan a 30–45 días | Cobro por hitos | Anunciantes pagan a 60 días |
| Cuello de botella | Talento creativo | Talento y financiamiento | Periodistas y audiencia |
| Estacionalidad | Último trimestre | Vacaciones y fiestas (cines) | Elecciones; publicidad del último trimestre |
| Regulación | Calificación por edad; reglas sobre "cajas sorpresa" | Cuotas de pantalla, incentivos | Juicios por difamación |
| Efecto red · escala | Alto si es multijugador · motor reutilizable | No · catálogo | La audiencia atrae anunciantes · alta en digital |
| Barreras · competencia | Bajas para indies; altas para grandes | Relaciones | Marca y credibilidad; las redes se llevan la publicidad |
| Ciclo de venta | Impulso | Festivales y mercados de contenido | Impulso o suscripción |
| Canales · costo por cliente | Tiendas digitales, streamers, prensa, ferias | Festivales, agentes de ventas, plataformas | Buscadores, redes, boletines |
| Sensibilidad al precio | −1,5 (las rebajas mueven mucho) | Se negocia caso por caso | Suscripción −1,2 |
| Mercado EE. UU. hoy | ≈ US$ 60.000 M | ≈ US$ 100.000 M | ≈ US$ 25.000 M (≈ US$ 60.000 M en 2000) |
| Economía · tasas · cambio · modas | ●○○ ●●○ ●○○ ●●● | ●●○ ●●○ ●●○ ●●● | ●●○ ●○○ ○○○ ●●○ |
| Valuación | 2–6× ingresos | 1–2× ingresos + catálogo | 1–3× ingresos |
| Lo propio del rubro | Desarrollo por hitos y riesgo de no terminar | Armado de la financiación (preventas + incentivos) | Muro de pago y caída de los clasificados |

---

## 17 · Educación

**Qué la hace distinta:** se vende una vez por año; los alumnos se quedan años; la reputación tarda en construirse y se pierde rápido; regulación.

**Pantalla — "Institución":** calendario lectivo (inscripción, inicio, fin), vacantes por curso, docentes (cantidad, calidad, sueldos, negociaciones salariales), cuota y becas, resultados académicos, reputación, deserción y morosidad; online: catálogo de cursos, alumnos activos, finalización, costo por alumno.

**Escena:** edificio con aulas que se llenan en marzo; patio con recreo; online: estudio de grabación con cámaras.

**Decisiones propias:** (1) cuota y matrícula (y aumentos durante el año); (2) becas y descuentos; (3) alumnos por aula (más = más margen, menos calidad); (4) sueldo docente sobre la media; (5) propuesta (bilingüe, deportes, tecnología, doble jornada); (6) ampliar el edificio; (7) (online) cursos propios o instructores con reparto de ingresos; certificaciones con empresas.

**Métricas propias:** vacantes ocupadas · retención anual · cuota promedio · morosidad · alumnos por docente · resultados · (online) alumnos activos y finalización.

**Eventos propios:** paro docente · el Estado regula las cuotas · crisis económica: pases a la escuela pública y morosidad · escándalo · abre un colegio prestigioso cerca · inspección · pandemia con clases a distancia · (online) se pincha el boom.

**Cómo escala:** un colegio → todos los niveles → segundo campus → red de colegios → instituto o universidad → educación online internacional.

**Cómo se valúa:** 7–12× EBITDA (ingresos muy previsibles); online 2–6× ingresos.

| Ficha | D1 Colegio privado | D2 Cursos online |
| --- | --- | --- |
| Nicho de ejemplo | Colegio bilingüe (inicial, primaria y secundaria) | Plataforma de cursos para profesionales |
| Existe | 1980– | 2012– (boom en 2020) |
| Clientes | Familias | Consumidores, empresas |
| Modelos de negocio | Matrícula + cuota mensual | Por curso, suscripción, licencias para empresas |
| Cómo cobra | Matrícula anual + 10–12 cuotas; descuento por hermanos; aumentos según inflación | Precio por curso; suscripción mensual o anual; licencias por empleado |
| Margen bruto y costo variable | Docentes 50–65% de los ingresos; EBITDA 10–20% | 60–80%; reparto a instructores 30–50% si es abierta |
| Costos fijos mínimos | ≈ US$ 100–300 k/mes | ≈ US$ 20–50 k/mes |
| Inversión inicial · 1ª venta | Alquilar y adaptar edificio US$ 0,5–3 M · 12–18 meses (habilitación + inscripción) | US$ 30–200 k · 2–4 meses |
| Capital de trabajo | A favor: matrícula por adelantado; morosidad 3–10% | Cobro por adelantado |
| Cuello de botella | Aulas y docentes | Contenido y marketing |
| Estacionalidad | Inscripción concentrada en 2–3 meses | Enero y fin de vacaciones |
| Regulación | Alta (habilitación 6–18 meses, planes de estudio, topes de aumento) | Baja (salvo títulos oficiales) |
| Efecto red · escala | Boca a boca de las familias · baja | Medio · alta |
| Barreras · competencia | Altas (reputación, habilitación); escuelas públicas gratuitas | Bajas |
| Ciclo de venta | 1–3 meses (visitas y entrevistas) | Impulso a semanas |
| Canales · costo por cliente | Boca a boca, jornadas abiertas, redes | Anuncios, contenido gratis, videos, ventas a empresas |
| Sensibilidad al precio B / I / P | −0,8 / −0,5 / −0,3 (el precio también es señal de calidad) | −2,0 / −1,2 / −0,7 |
| Mercado EE. UU. hoy | ≈ US$ 70.000 M | ≈ US$ 50.000 M, +10% |
| Economía · tasas · cambio · modas | ●●○ ●○○ ●○○ ○○○ (+ inflación ●●●) | ●○○ ●●○ ●○○ ●●● |
| Valuación | 7–10× EBITDA | 2–6× ingresos |
| Lo propio del rubro | Calendario de inscripción y reputación de largo plazo | Finalización de cursos y ventas a empresas |

---

## 18 · Turismo y hotelería

**Qué la hace distinta:** la habitación que no vendiste hoy se perdió para siempre; temporadas; el tipo de cambio decide quién viaja.

**Pantalla — "Ocupación y tarifas":** calendario de 12 meses con ocupación prevista y real, tarifa promedio (ADR) e ingreso por habitación disponible (RevPAR), canales (directo, agencias online con comisión, mayoristas, empresas), habitaciones por tipo, personal por temporada, servicios (restaurante, eventos, spa), reseñas; agencia: paquetes, cupos comprados, ventas por destino.

**Escena:** fachada del hotel con ventanas que se encienden según la ocupación; pileta llena en temporada; mostrador de agencia con folletos y, más tarde, pantallas.

**Decisiones propias:** (1) tarifas por temporada y precio que cambia con la demanda; (2) mezcla de canales (directo o agencias online: comisión contra alcance); (3) servicios extra; (4) categoría y renovación de habitaciones; (5) personal fijo o de temporada; (6) (agencia) comprar cupos garantizados (riesgo) o vender a pedido; (7) (agencia) destinos y segmentos (egresados, lujo, empresas).

**Métricas propias:** ocupación · tarifa promedio · RevPAR · % de ventas directas · comisión promedio · reseñas · ganancia operativa por habitación · (agencia) margen por paquete y pasajeros por año.

**Eventos propios:** devaluación (llegan turistas extranjeros; viajar afuera se encarece) · pandemia · temporada arruinada por el clima · la agencia online grande sube su comisión · evento internacional en tu ciudad · mala reseña viral · huelga de aerolíneas · quiebra una aerolínea con tus pasajeros.

**Cómo escala:** un hotel → segundo → cadena con marca → administrar hoteles de otros (poco capital) → franquiciar la marca → (agencia) mayorista → agencia online.

**Cómo se valúa:** hoteles, por el valor del inmueble y 8–12× EBITDA; marcas y gestoras, 12–18×; agencias, 6–10× EBITDA.

| Ficha | T1 Hotel | T2 Agencia de viajes |
| --- | --- | --- |
| Nicho de ejemplo | Hotel urbano o de playa de 30 a 200 habitaciones | Agencia y operador de paquetes |
| Existe | 1980– (alquileres temporarios por plataformas compiten desde ~2010) | 1980– (online desde ~2000) |
| Clientes | Turistas, empresas, grupos | Consumidores, empresas, egresados |
| Modelos de negocio | Noches, servicios, eventos, gestión de hoteles de terceros, franquicia | Comisión; paquetes propios con margen |
| Cómo cobra | Tarifa por noche según temporada, día y anticipación; desayuno; mínimo de noches | Margen sobre paquetes; comisión de hoteles 8–15%; cargo por servicio |
| Margen bruto y costo variable | Costo de habitaciones 25–30% de su ingreso; ganancia operativa 30–40% | Margen neto sobre ventas 1–4% |
| Costos fijos mínimos | ≈ US$ 100–400 k/mes | ≈ US$ 10–30 k/mes |
| Inversión inicial · 1ª venta | Construir o comprar US$ 150–400 k por habitación; alquilar y operar, mucho menos · 6–24 meses | US$ 20–80 k · 1 mes |
| Capital de trabajo | Cobro por adelantado o tarjeta; comisiones de agencias | A favor: cobrás antes de pagar; riesgo en cupos |
| Cuello de botella | Habitaciones | Agentes y cupos |
| Estacionalidad | Muy alta (playa: 3 meses fuertes; ciudad: días de semana) | Alta |
| Regulación | Habilitación y categoría | Registro y garantías al pasajero |
| Efecto red · escala | Marca y sistema de reservas · media | No · media (online: alta) |
| Barreras · competencia | Ubicación y capital; alquileres temporarios | Bajas; agencias online gigantes |
| Ciclo de venta | Compra anticipada | Semanas |
| Canales · costo por cliente | Agencias online (comisión 15–25%), web directa, empresas, mayoristas | Local a la calle, web, redes |
| Sensibilidad al precio | Turistas −1,5; negocios −0,6 | −1,5 |
| Mercado EE. UU. hoy | ≈ US$ 250.000 M | ≈ US$ 50.000 M de ingresos |
| Economía · tasas · cambio · modas | ●●● ●●○ ●●● ●○○ | ●●● ●○○ ●●● ●○○ |
| Valuación | 8–12× EBITDA o por habitación | 6–10× EBITDA |
| Lo propio del rubro | Calendario de precios por fecha (RevPAR) | Cupos garantizados y riesgo de quiebra de proveedores |

---

## 19 · Agro y alimentos

**Qué la hace distinta:** el clima manda; cobrás una vez por año; el precio lo pone el mundo; los gobiernos gravan o cierran la exportación.

**Pantalla — agricultura, "Campos y campaña":** mapa de lotes (propios o alquilados), cultivo por lote, calendario (siembra → crecimiento → cosecha), rinde esperado según clima y tecnología, precio futuro de cada grano, ventas anticipadas, maquinaria (propia o contratistas), silos. **Alimentos, "Planta y góndola":** productos con receta y costo, capacidad de planta, presencia en supermercados, promociones, vencimientos.

**Escena:** campo con lotes que cambian de color según la etapa; cosechadoras en otoño; planta de alimentos con línea de envasado.

**Decisiones propias:** (1) tierra propia o alquilada (alquiler pagado en granos); (2) qué sembrar en cada lote (rotación); (3) más semilla y fertilizante = más rinde esperado y más riesgo; (4) vender por adelantado, cubrir el precio o esperar; (5) seguro contra granizo y sequía; (6) guardar en silo o vender en cosecha; (7) (alimentos) marcas, precios, promociones y pagar por espacio en góndola.

**Métricas propias:** rinde por hectárea · costo por hectárea · margen por hectárea · precio obtenido frente al mercado · (alimentos) presencia en tiendas, rotación, margen por producto.

**Eventos propios:** sequía o inundación · granizo · plaga · la soja se dispara o se derrumba · suben los impuestos a la exportación o se cierra · huelga portuaria · cosecha récord mundial hunde los precios · (alimentos) suba de insumos, cadena que exige descuento, retiro por contaminación, moda saludable que cambia el consumo.

**Cómo escala:** más hectáreas → campos propios → acopio y logística → industrializar (aceite, harina) → marcas de alimentos → exportar → otros países.

**Cómo se valúa:** agricultura, valor de la tierra + 5–8× EBITDA; alimentos, 10–14× EBITDA (las marcas fuertes valen mucho).

| Ficha | A1 Agricultura | A2 Alimentos envasados |
| --- | --- | --- |
| Nicho de ejemplo | Soja, maíz y trigo | Marca de galletitas y snacks |
| Existe | 1980– | 1980– |
| Clientes | Exportadoras, acopios, industria | Supermercados, mayoristas, almacenes |
| Modelos de negocio | Venta de granos; servicios de siembra y cosecha a terceros | Venta a cadenas y mayoristas; marca blanca para supermercados |
| Cómo cobra | Precio del día o precio pactado por adelantado | Lista de precios por canal; descuentos y promociones pagadas a las cadenas (15–25% de la venta) |
| Referencia | Rinde EE. UU.: soja ≈ 3,4 t/ha, maíz ≈ 11 t/ha; precio soja ≈ US$ 400/t, maíz ≈ US$ 180/t | — |
| Margen bruto y costo variable | Muy variable (−30% a +40%); costo por hectárea sin tierra: maíz US$ 800–900, soja US$ 450–550 | 25–40%; materias primas, envases, flete |
| Costos fijos mínimos | Bajos con contratistas | ≈ US$ 50–150 k/mes con planta |
| Inversión inicial · 1ª venta | Alquilar 500 ha ≈ US$ 0,3–0,5 M; comprar tierra US$ 10–25 k por ha · 6–9 meses (una campaña) | Fabricación tercerizada US$ 50–200 k; planta propia US$ 2–10 M · 3–6 meses (registro sanitario) |
| Capital de trabajo | Todo el costo antes de cosechar; los proveedores financian insumos hasta la cosecha | Cobro a supermercados 45–90 días |
| Cuello de botella | Tierra y clima | Entrar a las cadenas |
| Estacionalidad | Total (una cosecha por año) | Según el producto |
| Regulación | Impuestos a la exportación en algunos países; agroquímicos | Registro sanitario por producto (2–6 meses); etiquetado frontal |
| Efecto red · escala | No · media (maquinaria, compras) | No · alta |
| Barreras · competencia | Capital (tierra); precio global | Marca y góndola; multinacionales |
| Ciclo de venta | Inmediato en el mercado | Negociación con cadenas 2–6 meses |
| Canales · costo por cliente | Acopios, exportadoras, mercado a futuro | Supermercados, mayoristas, almacenes, online |
| Sensibilidad al precio | Tomás el precio del mundo | −2,0 / −1,2 / −0,6 |
| Mercado EE. UU. hoy | Cultivos ≈ US$ 250.000 M | Alimentos envasados ≈ US$ 1.000.000 M |
| Economía · tasas · cambio · modas | ●○○ ●●○ ●●● ○○○ (+ clima ●●●, precio internacional ●●●) | ●○○ ●○○ ●●○ ●●○ |
| Valuación | Tierra + 5–8× EBITDA | 10–14× EBITDA |
| Lo propio del rubro | Lotes, clima y precio futuro | Espacio en góndola y promociones pagadas |

---

## 20 · Automotriz y vehículos eléctricos

**Qué la hace distinta:** plantas gigantes; un modelo nuevo tarda años y cuesta miles de millones; red de concesionarios; normas de seguridad y emisiones.

**Pantalla — "Modelos y planta":** modelos en desarrollo (etapa, presupuesto, fecha), modelos en venta (ventas, margen, edad), planta (capacidad, utilización, turnos), proveedores críticos (chips, baterías), red de venta (concesionarios por región o venta directa), reservas pendientes, garantías y retiros; autopartes: contratos por modelo con cada automotriz y calidad (piezas defectuosas por millón).

**Escena:** nave con robots soldando y autos que avanzan por la línea; playa de autos terminados; en autopartes, prensas y matrices.

**Decisiones propias:** (1) qué modelos desarrollar (segmento y motor: combustión, híbrido o eléctrico según la época); (2) plataformas compartidas (menos costo por modelo); (3) planta propia o fabricación por contrato; (4) concesionarios (ponen capital y alcance, se quedan margen) o venta directa; (5) precio y financiación al cliente; (6) (eléctricos) autonomía y batería: costo contra atractivo; baterías propias; (7) (autopartes) a qué automotrices venderles y cuánto invertir en matrices para un modelo nuevo.

**Métricas propias:** unidades vendidas · utilización de planta · margen por vehículo · costo de batería por kWh · reservas pendientes · participación de mercado · edad de la gama · (autopartes) defectos por millón y contratos vigentes.

**Eventos propios:** escasez de chips para la línea · retiro masivo por falla de seguridad · norma nueva de emisiones o seguridad · aparece o desaparece el subsidio a eléctricos · la línea nueva no llega al ritmo ("infierno de producción") · huelga · el litio sube o baja · arancel a autos importados · (autopartes) la automotriz discontinúa tu modelo.

**Cómo escala:** autopartes: un cliente → varias automotrices → otros países → sistemas completos. Autos: un modelo → gama → plantas en otros países → varias marcas → servicios (software, carga).

**Cómo se valúa:** tradicional 3–6× EBITDA; eléctricos en crecimiento 1–10× ventas (según la euforia); autopartes 4–6× EBITDA.

| Ficha | U1 Autopartes | U2 Fabricante de autos |
| --- | --- | --- |
| Nicho de ejemplo | Piezas de plástico y metal para automotrices | Marca nueva de autos eléctricos o de nicho |
| Existe | 1980– | 1980– (eléctricos viables desde ~2008) |
| Clientes | Automotrices, mercado de repuestos | Consumidores, flotas, gobierno |
| Modelos de negocio | Contratos por modelo, repuestos | Venta por concesionarios o directa, financiación, servicios y software |
| Cómo cobra | Precio por pieza durante la vida del modelo, con baja anual de 1–3% que exige la automotriz; matrices pagadas aparte | Precio por versión, opcionales, financiación, reserva con seña (eléctricos) |
| Margen bruto y costo variable | 12–20%; EBITDA 8–12% | 10–20% (tradicional); eléctrico negativo al principio y 10–20% con escala; batería US$ 100–150 por kWh hoy (US$ 1.000 en 2008) |
| Costos fijos mínimos | ≈ US$ 100–300 k/mes | Planta: US$ 20 M+/mes |
| Inversión inicial · 1ª venta | Taller de inyección o mecanizado US$ 0,5–3 M · 6–18 meses | Prototipo US$ 5–20 M; producir US$ 500 M+; planta US$ 1.000–5.000 M; modelo nuevo US$ 500–3.000 M · 3–6 años |
| Capital de trabajo | Cobro 60–90 días | Con concesionarios, ellos financian el stock; con venta directa, lo financiás vos |
| Cuello de botella | Capacidad de máquinas y calidad certificada | Planta, baterías y chips |
| Estacionalidad | Paradas de las automotrices en vacaciones | Cambio de año modelo |
| Regulación | Certificación de calidad automotriz, homologación | Muy alta (seguridad y emisiones por país, 1–2 años) |
| Efecto red · escala | No · alta | Red de carga y de service · muy alta |
| Barreras · competencia | Ser aprobado como proveedor | Altísimas; gigantes globales |
| Ciclo de venta | 1–2 años (te eligen para un modelo nuevo) | Semanas |
| Canales · costo por cliente | Compras de las automotrices, repuestos | Concesionarios (margen 5–10%), venta online, flotas |
| Sensibilidad al precio B / I / P | La automotriz elige por precio y calidad | −1,8 / −1,2 / −0,6 |
| Mercado EE. UU. hoy | ≈ US$ 400.000 M | Autos nuevos ≈ US$ 700.000 M |
| Economía · tasas · cambio · modas | ●●● ●○○ ●●○ ○○○ | ●●● ●●● ●●○ ●●○ (+ subsidios a eléctricos) |
| Valuación | 4–6× EBITDA | 3–6× EBITDA; eléctricos 1–10× ventas |
| Lo propio del rubro | Contratos por modelo y baja anual de precio | Reservas, rampa de producción y costo de batería |

---

## 21 · Telecomunicaciones

**Qué la hace distinta:** primero gastás fortunas en cables y antenas; después cobrás de a poco cada mes; licencias y espectro; deuda.

**Pantalla — "Red y abonados":** mapa por zonas con cobertura (hogares alcanzados), penetración, abonados, ingreso por abonado (ARPU), bajas, calidad de la red (saturación, caídas), plan de despliegue (zonas, costo por hogar); móvil: antenas y espectro; cable: grilla de canales y costo de contenidos.

**Escena:** cuadrillas tendiendo cable en postes; antena en una terraza; centro de operaciones con el mapa de la red.

**Decisiones propias:** (1) dónde desplegar (zonas densas y ricas primero, o subsidios para zonas rurales); (2) tecnología según la época (cobre, cable, fibra; 3G, 4G, 5G); (3) planes y precios (velocidades, combos, permanencia); (4) comprar espectro o alquilar la red de otro (operador virtual, poca inversión); (5) atención al cliente (barata = más bajas); (6) compartir o vender torres e infraestructura; (7) (cable) qué canales incluir (los derechos del fútbol son carísimos).

**Métricas propias:** abonados · ingreso por abonado · bajas mensuales · penetración · costo por hogar alcanzado · inversión sobre ingresos · margen EBITDA · uso de la red.

**Eventos propios:** subasta de espectro · el regulador congela tarifas · corte de fibra o caída masiva · un competidor tiende fibra en tu zona · una tecnología nueva deja vieja tu red · robo de cables · los derechos del fútbol se encarecen · la gente cambia el cable por streaming · ataque informático.

**Cómo escala:** un barrio → ciudad → región → nacional (comprar operadores chicos) → fijo + móvil + TV juntos → otros países; vender las torres.

**Cómo se valúa:** 5–8× EBITDA (fibra en crecimiento, 10–15×); también por abonado.

| Ficha | X1 Internet | X2 Telefonía móvil | X3 TV por cable |
| --- | --- | --- | --- |
| Nicho de ejemplo | Fibra (o inalámbrica) en ciudades medianas | Celulares, empezando como operador virtual | Cable con grilla de canales |
| Existe | 1995– (por teléfono; banda ancha ~2000; fibra ~2010) | 1990– (virtual desde ~2005) | 1980– (cae desde ~2012 por el streaming) |
| Clientes | Hogares, pymes | Consumidores, empresas | Hogares |
| Modelos de negocio | Abono mensual | Abono (pospago), recarga (prepago) | Abono, pago por evento |
| Cómo cobra | Abono por velocidad; instalación; permanencia; combos | Planes con datos; prepago por recarga; roaming | Paquetes de canales; premium; decodificadores |
| Referencia | Abono EE. UU. US$ 50–70 (Latinoamérica US$ 15–30); bajas 1–2,5% por mes | Abono pospago US$ 40–50 (Latinoamérica US$ 5–12); bajas prepago 3–5% por mes | Abono US$ 50–100 |
| Margen bruto y costo variable | EBITDA 35–45% maduro | EBITDA 30–40% | Contenidos 40–50% de los ingresos (suben cada año); EBITDA 30–40%, en baja |
| Costos fijos mínimos | ≈ US$ 30–100 k/mes | Virtual ≈ US$ 0,3–1 M/mes | ≈ US$ 50–200 k/mes |
| Inversión inicial · 1ª venta | US$ 0,2–1 M para un barrio; fibra US$ 800–1.200 por hogar alcanzado + conexión US$ 500–800 · 3–6 meses | Virtual US$ 5–20 M · 6–12 meses; red propia US$ 1.000 M+ · 2–4 años | US$ 0,2–2 M por barrio · 6–12 meses |
| Capital de trabajo | A favor: abono por adelantado | A favor | A favor |
| Cuello de botella | Cuadrillas de despliegue y capital | Espectro y antenas | Red y derechos de contenido |
| Estacionalidad | Baja | Diciembre (regalos) | Baja (mundiales y finales suben) |
| Regulación | Licencia (1–6 meses), permisos de postes | Muy alta (espectro) | Licencia |
| Efecto red · escala | No · alta (densidad) | Medio · muy alta | No · alta |
| Barreras · competencia | La red instalada; 1 a 3 por zona | Altísimas; 3 o 4 operadores | La red instalada |
| Ciclo de venta | Días | Días | Días |
| Canales · costo por cliente | Puerta a puerta, redes, comercios | Tiendas propias, distribuidores, online | Puerta a puerta, combos |
| Sensibilidad al precio B / I / P | −1,5 / −1,0 / −0,5 | Prepago −1,8; pospago −1,0 | −1,2 / −0,8 / −0,5 |
| Mercado EE. UU. hoy | ≈ US$ 150.000 M | ≈ US$ 300.000 M | ≈ US$ 80.000 M (US$ 100.000 M en 2010), −6% anual |
| Economía · tasas · cambio · modas | ●○○ ●●● ●●○ ○○○ | ●○○ ●●○ ●●○ ○○○ | ●○○ ●○○ ●●○ ●○○ |
| Valuación | 7–12× EBITDA | 5–7× EBITDA | 5–8× EBITDA (baja a 4× con el streaming) |
| Lo propio del rubro | Despliegue manzana por manzana | Espectro y red ajena | Costo de canales y "cortadores de cable" |

---

## 22 · Inteligencia artificial

**Qué la hace distinta:** cada uso cuesta cómputo; el talento cuesta fortunas; el proveedor del modelo puede ser tu competidor; euforias y pinchazos.

**Pantalla — "Cómputo y modelos":** contratos de cómputo (GPUs reservadas o a demanda, precio por hora, uso), costo por consulta y margen por cliente, modelos (propios o de terceros: calidad, costo, velocidad), entrenamientos en curso (presupuesto, avance, resultado incierto), uso del producto, equipo de investigación.

**Escena:** oficina con pantallas de gráficos; sala de servidores con luces que parpadean más fuerte cuanto más se usa; en el laboratorio, un tablero de "entrenamiento en curso".

**Decisiones propias:** (1) modelo propio, de terceros o ajustar uno abierto; (2) cómputo reservado por 1–3 años (barato y fijo) o a demanda (caro y flexible); (3) precio por asiento, por uso o por resultado; (4) invertir en datos propios (la ventaja que no se copia); (5) seguridad y evaluación (menos errores públicos, más tiempo); (6) contratar investigadores estrella; (7) (laboratorio) tamaño del próximo entrenamiento; abrir o cerrar el modelo; licenciarlo.

**Métricas propias:** margen bruto después del cómputo · costo por consulta · ARR · uso por cliente · calidad frente a competidores · uso de las GPUs · (laboratorio) cómputo acumulado.

**Eventos propios:** el proveedor de modelos lanza una función que reemplaza tu producto · faltan GPUs o el cómputo baja 50% · regulación de IA · demanda por derechos de autor de los datos · error público del modelo · un investigador estrella se va · el entrenamiento sale peor de lo esperado · euforia del mercado (valuaciones ×3) o pinchazo.

**Cómo escala:** app: nicho → plataforma vertical → más productos → modelos propios → otros países. Laboratorio: modelo → acceso para desarrolladores → productos de consumo → acuerdos con nubes → centros de datos propios.

**Cómo se valúa:** múltiplo de ARR muy alto en euforia (20–60×) y bajo en sequía (5–10×).

| Ficha | Z1 App de IA | Z2 Laboratorio de modelos |
| --- | --- | --- |
| Nicho de ejemplo | Asistente de IA para estudios contables | Laboratorio que entrena modelos de lenguaje |
| Existe | 2022– | 2020– |
| Clientes | Pymes, grandes | Empresas, desarrolladores, consumidores |
| Modelos de negocio | Suscripción por usuario, por uso | Cobro por uso, suscripciones, licencias |
| Cómo cobra | Precio por asiento con límite de uso; excedentes por uso; contratos anuales | Precio por volumen de texto procesado; planes para consumidores; contratos empresariales |
| Margen bruto y costo variable | 50–70% (el cómputo se lleva 20–40% de los ingresos) | 40–60% |
| Costos fijos mínimos | 3–5 ingenieros ≈ US$ 40–70 k/mes | Investigadores de US$ 0,5–2 M por año cada uno |
| Inversión inicial · 1ª venta | US$ 100–500 k · 2–6 meses | US$ 10–50 M para empezar; modelo chico US$ 1–10 M, mediano US$ 50–200 M, de punta US$ 1.000 M+ · 6–18 meses |
| Capital de trabajo | Cobro anual por adelantado o tarjeta; cómputo mensual | Contratos de cómputo por adelantado |
| Cuello de botella | Ingenieros y cómputo | Cómputo y talento |
| Estacionalidad | Baja | Baja |
| Regulación | Media y creciente | Creciente |
| Efecto red · escala | Bajo–medio (datos) · media | Medio · muy alta |
| Barreras · competencia | Bajas (te copian) salvo datos propios | Capital; pocos gigantes |
| Ciclo de venta | Días a meses | Semanas a meses |
| Canales · costo por cliente | Producto que se recomienda solo, contenido, vendedores | Desarrolladores, alianzas con nubes |
| Sensibilidad al precio B / I / P | −1,5 / −1,0 / −0,5 | −2,0 (los clientes cambian de proveedor por precio) |
| Mercado EE. UU. hoy | Apps de IA ≈ US$ 50.000 M, +40% anual | ≈ US$ 30.000 M, +50% anual |
| Economía · tasas · cambio · modas | ●○○ ●●○ ●○○ ●●● | ●○○ ●●● ●○○ ●●● |
| Valuación | 10–30× ARR | 20–50× ingresos (en euforia) |
| Lo propio del rubro | Margen por cliente según cuánto usa | Apuesta de entrenamiento con resultado incierto |

---

## 23 · Minería y materias primas

**Qué la hace distinta:** el precio lo pone el mundo; de descubrir a producir pasan 10 años; permisos ambientales y comunidades; inversión gigante.

**Pantalla — "Yacimientos":** mapa con proyectos por etapa (exploración → recursos → factibilidad → permisos → construcción → producción → cierre), reservas y ley del mineral, producción, costo por unidad, precio internacional, coberturas, relación con comunidades (licencia social), pasivos ambientales; cantera: toneladas despachadas por día, radio de entrega, clientes constructores.

**Escena:** equipo de perforación en la montaña; mina a cielo abierto con camiones gigantes; piletas de evaporación turquesa (litio); trituradora y pilas de piedra (cantera).

**Decisiones propias:** (1) dónde explorar (perforar cuesta, pero da información); (2) cuándo construir y con qué precio esperado; (3) escala de la planta; (4) financiamiento: deuda de proyecto, vender producción futura por adelantado, socios; (5) cubrir el precio o no; (6) inversión en comunidades y ambiente; (7) vender el proyecto a una minera grande o desarrollarlo.

**Métricas propias:** reservas y vida útil · ley del mineral · producción · costo en efectivo por unidad · margen por unidad · licencia social · deuda sobre EBITDA.

**Eventos propios:** el precio sube o se derrumba · protesta o bloqueo de comunidades · derrame de relaves o accidente · cambio de regalías o impuestos · permiso ambiental rechazado · derrumbe en la mina · la perforación encuentra más (o menos) mineral · nacionalización · (cantera) boom de obra pública.

**Cómo escala:** prospecto → vender el proyecto o construirlo → más minas → procesamiento (fundición, refinación, carbonato de grado batería) → otros países; cantera: más canteras → hormigón elaborado.

**Cómo se valúa:** valor presente de las reservas (0,5–1,5× según etapa y riesgo país); productores 4–8× EBITDA; canteras 8–15× EBITDA (casi monopolio local).

| Ficha | Y1 Cobre y oro | Y2 Litio | Y3 Cantera |
| --- | --- | --- | --- |
| Nicho de ejemplo | Mina de cobre con oro | Litio en salares | Piedra y arena para construcción |
| Existe | 1980– | 2008– (boom con las baterías) | 1980– |
| Clientes | Fundiciones, traders | Fabricantes de baterías, químicas | Constructoras, corralones, obra pública |
| Modelos de negocio | Venta de concentrado o metal | Venta de carbonato o hidróxido | Venta por tonelada, con o sin flete |
| Cómo cobra | Precio internacional menos cargos de tratamiento | Precio internacional (muy volátil) o contratos con fabricantes | Precio por tonelada en cantera + flete por km |
| Margen bruto y costo variable | Costo en efectivo cobre US$ 4–6 mil por t (precio ≈ US$ 9–11 mil); oro US$ 1.300–1.600 por onza | Costo US$ 4–6 mil por t (precio: US$ 6 mil en 2020, US$ 70 mil en 2022, ≈ US$ 10 mil en 2025) | EBITDA 25–35%; flete ≈ US$ 0,10–0,15 por t por km |
| Costos fijos mínimos | Altos | Altos | ≈ US$ 50–150 k/mes |
| Inversión inicial · 1ª venta | Explorar US$ 0,5–3 M; construir US$ 500–5.000 M · 7–15 años | Explorar US$ 1–5 M; construir US$ 500–1.000 M · 6–10 años | US$ 1–5 M (equipos usados) · 6–12 meses (permisos) |
| Capital de trabajo | Cobro 30–60 días por embarque | Igual | Cobro 30–60 |
| Cuello de botella | Permisos y capital | Agua, permisos y capital | Permisos y reservas cerca de la ciudad |
| Estacionalidad | Invierno en alta montaña | Evaporación más lenta en invierno | Lluvias e invierno frenan las obras |
| Regulación | Muy alta | Alta (agua, comunidades) | Alta (nadie quiere una cantera al lado) |
| Efecto red · escala | No · alta | No · alta | No · local |
| Barreras · competencia | Altísimas | Altas | Permisos (casi monopolio local) |
| Ciclo de venta | Contratos anuales | Contratos anuales | Por obra |
| Canales · costo por cliente | Venta directa, traders | Contratos con fabricantes | Constructoras, corralones, licitaciones |
| Sensibilidad al precio | Tomás el precio del mundo | Tomás el precio del mundo | −1,0 (el flete limita la competencia) |
| Mercado | Cobre ≈ US$ 250.000 M (mundo) | ≈ US$ 15.000–60.000 M (mundo, según el precio) | Áridos ≈ US$ 35.000 M (EE. UU.) |
| Economía · tasas · cambio · modas | ●●● ●●○ ●●● ●○○ | ●●○ ●●● ●●● ●●● | ●●● ●●○ ●○○ ○○○ (+ obra pública ●●●) |
| Valuación | 0,5–1,5× valor de las reservas | Igual, muy sensible a la moda de los eléctricos | 8–15× EBITDA |
| Lo propio del rubro | Ley del mineral y licencia social | Piletas de evaporación y precio que se multiplica o se derrumba | Radio de entrega y flete |
