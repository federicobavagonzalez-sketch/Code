// Recorre el juego como una persona: partida nueva, fundar una empresa, contratar, poner marketing,
// avanzar un año, visitar las pantallas y sacar capturas (en compu o en celular). Sirve para revisar la
// interfaz al cerrar cada parte (pedido del 2026-12-10: "acordate de perfeccionar la interfaz").
//
// Uso: npm run build && npx vite preview --port 4173   (en otra terminal)
//      node pruebas/recorrido.cjs <rubro> <AR|US> [movil]
// Variables: CAPTURAS=carpeta (por defecto pruebas/.capturas), SOLO_OPERACION=1 (corta después de la pantalla
// de operación), PUERTO=4173. Al final imprime "ERRORES: ninguno" o los errores de la consola del navegador.
const { chromium } = require('playwright');
const path = require('path');
const SAL = process.env.CAPTURAS || path.join(__dirname, '.capturas');
const fs = require('fs');
fs.mkdirSync(SAL, { recursive: true });

const rubro = process.argv[2] || 'saas';
const pais = process.argv[3] || 'AR';
const movil = process.argv[4] === 'movil';

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(movil ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errores = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errores.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errores.push(`[pageerror] ${e.message} ${process.env.PILA ? e.stack : ""}`));
  page.on('dialog', (d) => d.accept());
  await page.goto(`http://localhost:${process.env.PUERTO || 4173}/`);
  const shot = async (n) => page.screenshot({ path: `${SAL}/${rubro}-${pais}${movil ? '-movil' : ''}-${n}.png`, fullPage: true });
  await shot('00-inicio');
  await page.getByRole('button', { name: 'Empezar', exact: true }).click();
  await page.getByPlaceholder('Como te van a llamar en el juego').fill('Alex Prueba');
  await page.getByRole('button', { name: pais === 'AR' ? /Argentina/ : /Estados Unidos/ }).click();
  const bio = rubro === 'medicamentos' || rubro === 'dispositivos';
  const tras = rubro === 'saas' || rubro === 'aMedida' ? /gran tecnológica/ : rubro === 'consultora' ? /consultora grande/ : rubro === 'centroMedico' || rubro === 'laboratorio' ? /años en un hospital/ : rubro === 'financiera' || rubro === 'pagos' ? /Trabajaste en un banco/ : rubro === 'desarrolladora' || rubro === 'constructora' ? /Trabajaste en una constructora/ : rubro === 'hotel' || rubro === 'agenciaViajes' ? /Gerenciaste un hotel/ : rubro === 'cursosOnline' ? /Dirigiste un colegio/ : rubro === 'cargas' || rubro === 'paqueteria' ? /empresa de transporte/ : rubro === 'videojuegos' || rubro === 'cine' || rubro === 'noticias' ? /medios y videojuegos/ : rubro === 'petroleo' || rubro === 'solar' || rubro === 'baterias' ? /petrolera y en renovables/ : rubro === 'compraventa' || rubro === 'delivery' || rubro === 'computadoras' || rubro === 'electronica' ? /gran tecnológica/ : bio ? /Investigación universitaria/ : /Familia con plata/;
  const b = page.getByRole('button', { name: tras }).first();
  if (await b.count()) await b.click();
  await shot('01-nueva');
  await page.getByRole('button', { name: 'Empezar mi historia' }).click();
  await page.waitForTimeout(300);
  await shot('02-fundar');
  const nombreRubro = { supermercado: /^Supermercado/, ropa: /Tienda de ropa/, saas: /Software en la nube/, licencias: /Software con licencia/, app: /App de consumo/, climatizacion: /Climatizaci|aire/i, restaurante: /Restaurante/, alarmas: /Alarmas y monitoreo/, comidaRapida: /Comida rápida/, marcaOnline: /Marca propia online/, electrodomesticos: /Fábrica de aires/, indumentaria: /Taller de confección/, medicamentos: /Biotecnológica de medicamentos/, dispositivos: /Dispositivos médicos/, consultora: /Consultora de gestión/, agencia: /Agencia de publicidad/, aMedida: /Software a medida/, centroMedico: /^Centro médico/, laboratorio: /Laboratorio de análisis/, financiera: /Financiera de préstamos/, pagos: /Empresa de pagos/, banco: /Banco digital/, compraventa: /Compraventa online/, delivery: /Delivery de comida/, computadoras: /^Computadoras/, electronica: /Electrónica de consumo/, desarrolladora: /Desarrolladora inmobiliaria/, constructora: /^Constructora/, hotel: /^Hotel/, agenciaViajes: /Agencia de viajes/, colegio: /Colegio privado/, cursosOnline: /Cursos online/, cargas: /Transporte de cargas/, paqueteria: /^Paquetería/, aerolinea: /Aerolínea/, videojuegos: /^Videojuegos/, cine: /Cine y series/, noticias: /Medio de noticias/, petroleo: /Petróleo y gas/, solar: /Parque solar/, baterias: /Baterías/ }[rubro];
  await page.getByRole('button', { name: nombreRubro }).first().click();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  if (rubro === 'restaurante') { await page.getByRole('button', { name: /^Chico/ }).click(); await shot('02b-modelo'); }
  if (rubro === 'comidaRapida' || rubro === 'alarmas' || rubro === 'supermercado' || rubro === 'ropa' || rubro === 'marcaOnline' || rubro === 'electrodomesticos' || rubro === 'indumentaria' || rubro === 'hotel' || rubro === 'colegio' || rubro === 'cursosOnline' || rubro === 'cargas' || rubro === 'paqueteria' || rubro === 'aerolinea' || rubro === 'videojuegos' || rubro === 'cine' || rubro === 'noticias' || bio) await shot('02b-modelo');
  if (rubro === 'comidaRapida') { await page.getByRole('button', { name: /Barrio residencial/ }).first().click(); await shot('02c-modelo'); }
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByPlaceholder('Inventá un nombre').fill(`Prueba ${rubro}`);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  if (rubro === 'restaurante' || rubro === 'indumentaria' || rubro === 'electrodomesticos' || rubro === 'centroMedico' || rubro === 'laboratorio' || rubro === 'financiera' || rubro === 'pagos' || rubro === 'banco' || rubro === 'hotel' || rubro === 'colegio' || rubro === 'aerolinea' || rubro === 'cargas' || rubro === 'paqueteria' || rubro === 'videojuegos' || rubro === 'cine' || rubro === 'noticias' || bio) {
    await page.locator('.interruptor', { hasText: 'amigos' }).first().click().catch(() => {});
    await page.waitForTimeout(300);
    if (rubro === 'centroMedico' || rubro === 'laboratorio') { await page.getByLabel('Monto amigos').fill(pais === 'US' ? '40000' : '25000000'); await page.locator('input[type=range]').first().fill('0.3').catch(() => {}).catch(() => {}); await page.waitForTimeout(300); }
    const ofrecer = page.getByRole('button', { name: /^Ofrecerles/ });
    if (await ofrecer.count()) await ofrecer.click();
    await page.waitForTimeout(300);
  }
  if ((rubro === 'centroMedico' || rubro === 'laboratorio') && pais === 'US') { await page.locator('.interruptor', { hasText: 'préstamo' }).first().click().catch(() => {}); await page.waitForTimeout(300); const pedir = page.getByRole('button', { name: /^Pedir US\$/ }); if (await pedir.count()) await pedir.first().click(); await page.waitForTimeout(300); }
  await shot('03-plata');
  if (process.env.VER_PLATA) console.log('PLATA:', await page.locator('.nota.peligro').allTextContents());
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await shot('04-confirmar');
  const fundar = page.getByRole('button', { name: /^Fundar/ });
  if (await fundar.isDisabled()) {
    console.log('NO SE PUEDE FUNDAR:', await page.locator('.nota.peligro').allTextContents());
    await browser.close();
    return;
  } else {
    await fundar.click();
  }
  await page.waitForTimeout(300);
  await shot('05-resumen');
  // Equipo: subir objetivo del primer área controlable
  const nav = async (nombre) => {
    if (nombre === 'Mi empresa' || nombre === 'Mi') {
      if (movil) await page.locator('.nav-movil button').first().click();
      else await page.locator('.lateral button').first().click();
      return;
    }
    const hay = movil ? true : await page.locator('.lateral button', { hasText: nombre }).count();
    if (!hay) { console.log('No hay sección', nombre); return; }
    if (movil) {
      const directo = page.locator('.nav-movil button', { hasText: nombre.split(' ')[0] });
      if (await directo.count()) { await directo.first().click(); return; }
      await page.locator('.nav-movil button', { hasText: 'Más' }).click();
      await page.locator('.modal button', { hasText: nombre }).first().click();
    } else {
      await page.locator('.lateral button', { hasText: nombre }).first().click();
    }
  };
  await nav('Equipo');
  const mas = page.getByRole('button', { name: /^Más / }).first();
  if (await mas.count()) { await mas.click(); await mas.click(); }
  await shot('06-equipo');
  await nav('Marketing');
  const campos = page.locator('.campo-moneda input');
  if (await campos.count()) { await campos.first().fill(pais === 'US' ? '1500' : '300000'); await campos.first().press('Enter'); }
  await shot('07-ventas');
  // Avanzar 3 meses dos veces
  if (rubro === 'desarrolladora' || rubro === 'constructora') {
    // Una decisión propia del rubro antes de avanzar: comprar un terreno (por canje si se puede) u ofertar.
    await nav(movil ? 'Operación' : rubro === 'desarrolladora' ? 'Terrenos y proyectos' : 'Licitaciones y obras');
    if (rubro === 'desarrolladora') {
      const canje = page.getByRole('button', { name: /Por canje/ }).first();
      if (await canje.count()) await canje.click(); else await page.getByRole('button', { name: /^Comprar/ }).first().click().catch(() => {});
    } else {
      for (let z = 0; z < 2; z++) await page.getByRole('button', { name: 'Ofertar', exact: true }).nth(z).click().catch(() => {});
    }
    await shot('07b-operacion-inicio');
  }
  for (let k = 0; k < 4; k++) {
    await page.getByRole('button', { name: '+3 meses' }).click();
    await page.waitForFunction(() => !document.querySelector('.barra-avance'), null, { timeout: 60000 });
    // responder eventos pendientes (están en "Mi empresa")
    const decidir = page.getByRole('button', { name: 'Decidir' });
    if (await decidir.count()) await decidir.click();
    else await nav(movil ? 'Mi' : 'Mi empresa');
    for (let z = 0; z < 5; z++) {
      const ev = page.locator('.evento .opciones-evento button').first();
      if (await ev.count()) await ev.click(); else break;
    }
  }
  await nav(movil ? 'Mi' : 'Mi empresa');
  await shot('08-resumen-despues');
  await nav(movil ? 'Operación' : { saas: 'Producto', licencias: 'Sistema y ventas', app: 'App y tienda', climatizacion: 'Agenda', restaurante: 'Salón', alarmas: 'Abonados', comidaRapida: 'Locales', supermercado: 'Sucursales', ropa: 'Locales y colección', marcaOnline: 'Tienda y embudo', electrodomesticos: 'Planta', indumentaria: 'Planta', medicamentos: 'Pipeline', dispositivos: 'Pipeline', consultora: 'Proyectos', agencia: 'Proyectos', aMedida: 'Proyectos', centroMedico: 'Centro de salud', laboratorio: 'Laboratorio', financiera: 'Cartera y riesgo', pagos: 'Cobros', banco: 'Banco', compraventa: 'Categorías y vendedores', delivery: 'Ciudades y pedidos', computadoras: 'Productos y fábricas', electronica: 'Productos y fábricas', desarrolladora: 'Terrenos y proyectos', constructora: 'Licitaciones y obras', hotel: 'Hotel y temporada', agenciaViajes: 'Paquetes y cupos', colegio: 'Colegio y año lectivo', cursosOnline: 'Catálogo de cursos', cargas: 'Flota y rutas', paqueteria: 'Centro, zonas y camionetas', aerolinea: 'Flota y rutas aéreas', videojuegos: 'Juegos y estudio', cine: 'Proyectos y estrenos', noticias: 'Redacción y audiencia', petroleo: 'Pozos y producción', solar: 'Parques y proyectos', baterias: 'Baterías y proyectos' }[rubro]);
  await shot('09-operacion');
  if (rubro === 'alarmas') { await page.getByRole('radio', { name: '50%' }).click().catch(()=>{}); await shot('09b-operacion'); }
  // La bolsa: elegir una empresa, comprar algunas acciones y ver la cartera.
  await nav('Bolsa');
  await shot('09d-bolsa');
  await page.locator('.tabla-bolsa tr.fila-click').nth(2).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Ver cómo' }).click().catch(() => {});
  await page.waitForTimeout(200);
  await shot('09e-bolsa-ficha');
  await page.locator('.ficha-bolsa input').first().fill('10').catch(() => {});
  await page.getByRole('button', { name: 'Comprar', exact: true }).click().catch(() => {});
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('09f-bolsa-cartera');
  // Comprar empresas: el buscador y la ficha de una privada.
  await nav('Comprar empresas');
  await shot('09g-mercado');
  // La más barata (para que alcance la plata): filtro "Hasta US$ 1 M" y la última de la lista.
  await page.getByRole('radio', { name: 'Hasta US$ 1 M' }).click().catch(() => {});
  await page.locator('.tabla-mercado tr.fila-click').last().click().catch(() => {});
  await page.waitForTimeout(400);
  await shot('09h-mercado-ficha');
  await page.getByRole('button', { name: /Revisarla a fondo/ }).click().catch(() => {});
  await page.getByRole('button', { name: 'Hacer la oferta' }).click().catch(() => {});
  await page.waitForTimeout(400);
  await page.locator('.ficha-bolsa h3', { hasText: 'Comprarla' }).scrollIntoViewIfNeeded().catch(() => {});
  await shot('09i-mercado-oferta');
  if (process.env.SOLO_MERCADO) { console.log('ERRORES:', errores.length ? errores.join('\n') : 'ninguno'); await browser.close(); return; }
  if (process.env.SOLO_OPERACION) { console.log('ERRORES:', errores.length ? errores.join('\n') : 'ninguno'); await page.locator('.escena, canvas').first().screenshot({ path: `${SAL}/${rubro}-${pais}${movil ? '-movil' : ''}-09c-escena.png` }).catch(() => {}); await browser.close(); return; }
  await nav('Finanzas');
  await shot('10-finanzas');
  for (const t of ['Balance', 'Caja', 'Préstamos', 'Socios', 'Tu sueldo y dividendos', 'Libro diario']) {
    if (!(await page.getByRole('tab', { name: t }).count())) break;
    await page.getByRole('tab', { name: t }).click();
    await shot(`11-fin-${t.split(' ')[0]}`);
  }
  await nav('Noticias');
  await shot('12-noticias');
  await nav('Vos');
  await shot('13-vos');
  await nav('Guardar');
  await shot('14-ajustes');
  // Tocar una métrica para ver "¿De dónde sale?"
  await nav(movil ? 'Mi' : 'Mi empresa');
  const met = page.locator('.metrica').first();
  if (await met.count()) { await met.click(); await shot('15-explicacion'); await page.getByRole('button', { name: 'Entendido' }).click(); }
  console.log('FECHA:', await page.locator('.fecha').textContent());
  console.log('ERRORES:', errores.length ? errores.join('\n') : 'ninguno');
  await browser.close();
})().catch((e) => { console.error('FALLO', e); process.exit(1); });
