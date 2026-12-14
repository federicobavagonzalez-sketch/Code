// Equipo mixto: cargos clave (personas con nombre) y áreas (cantidad de gente, sueldo,
// productividad, moral y rotación). Contratar tarda, capacitar cuesta y despedir también.

import { TRAYECTORIAS } from '../../datos/nombres';
import type { DatosArea, DatosCargo } from '../../datos/tipos';
import { mover } from '../contabilidad/libro';
import { datosPais, limitar, monedaDe, nombrePersona, nuevoId, RUBROS, sueldoMercado } from '../contexto';
import { elegir, entre, enteroEntre, normal, sucede, type EstadoAzar } from '../nucleo/azar';
import { MESES_POR_SEMANA } from '../nucleo/calendario';
import { formatoMoneda, formatoNumero, formatoPorcentaje, redondear, type Centavos } from '../nucleo/dinero';
import type { Area, Candidato, Ejecutivo, Empresa, EstadoEquipo, EstadoPartida, Suceso } from '../tipos';
import { gastar } from './finanzas';
import { liquidarOpciones, otorgarOpciones, totalAcciones } from './accionistas';

export function crearEquipo(e: Pick<Empresa, 'rubro'>): EstadoEquipo {
  const rubro = RUBROS[e.rubro];
  return {
    ejecutivos: [],
    candidatos: [],
    areas: rubro.areas.map((a) => ({
      id: a.id,
      personas: [],
      objetivo: 0,
      nivelSueldo: 1,
      moral: 70,
      capacitacion: false,
      vacantes: [],
      altasAnio: 0,
      bajasAnio: 0,
      despidosAnio: 0,
    })),
    horasExtra: 0,
  };
}

export function datosArea(e: Empresa, areaId: string): DatosArea {
  const d = RUBROS[e.rubro].areas.find((a) => a.id === areaId);
  if (!d) throw new Error(`Área desconocida: ${areaId}`);
  return d;
}

export function datosCargo(e: Empresa, cargoId: string): DatosCargo {
  const d = RUBROS[e.rubro].cargos.find((c) => c.id === cargoId);
  if (!d) throw new Error(`Cargo desconocido: ${cargoId}`);
  return d;
}

export function area(e: Empresa, id: string): Area {
  const a = e.equipo.areas.find((x) => x.id === id);
  if (!a) throw new Error(`Área desconocida: ${id}`);
  return a;
}

export function personas(a: Area): number {
  return a.personas.reduce((s, c) => s + c.cantidad, 0);
}

export function enContratacion(a: Area): number {
  return a.vacantes.reduce((s, v) => s + v.cantidad, 0);
}

export function ejecutivo(e: Empresa, cargo: string): Ejecutivo | undefined {
  return e.equipo.ejecutivos.find((x) => x.cargo === cargo);
}

/** Bonus de un cargo clave: 0 si no está; hasta ~0,35 con habilidad 100 (y moral buena). */
export function bonusCargo(e: Empresa, cargo: string): number {
  const x = ejecutivo(e, cargo);
  if (!x) return 0;
  return (x.habilidad / 100) * 0.35 * (0.7 + (0.3 * x.moral) / 100);
}

/** Productividad de una cohorte según su experiencia (curva de aprendizaje). */
export function productividadPorExperiencia(d: DatosArea, semanas: number, aceleracion = 1): number {
  return d.productividadInicial + (1 - d.productividadInicial) * (1 - Math.exp((-semanas * aceleracion) / d.semanasAprendizaje));
}

export function factorMoral(moral: number): number {
  return 0.75 + 0.35 * (moral / 100);
}

/** Área principal donde trabaja el fundador según el rubro y sus habilidades. */
export function areaDelFundador(p: EstadoPartida, e: Empresa): { area: string; rendimiento: number; distraido?: boolean } | null {
  if (!e.politicas.fundadorEnOperacion) return null;
  const f = p.fundador;
  // Levantar una ronda (reuniones, viajes, due diligence) te saca medio tiempo de la operación.
  const fin = e.financiamiento;
  const distraido = fin.proceso != null || fin.termSheets.some((t) => t.estado === 'ofrecido' || t.estado === 'diligencia');
  const k = distraido ? 0.5 : 1;
  const r = (area: string, rendimiento: number) => ({ area, rendimiento: rendimiento * k, ...(distraido ? { distraido } : {}) });
  switch (e.familia) {
    case 'software':
      if (f.habilidades.tecnica >= 45) return r('ingenieria', f.habilidades.tecnica / 100);
      // En una app no hay vendedores: quien no programa arma el contenido.
      return e.rubro === 'app' ? r('contenido', 0.4 + f.habilidades.ventas / 200) : r('ventas', f.habilidades.ventas / 100);
    case 'hogar':
      // En alarmas, quien no sabe instalar sale a vender puerta a puerta.
      if (e.rubro === 'alarmas') return f.conocimiento.hogar >= 50 ? r('instaladores', Math.min(1, f.conocimiento.hogar / 85)) : r('ventas', 0.5 + f.habilidades.ventas / 200);
      return f.conocimiento.hogar >= 50 ? r('tecnicos', Math.min(1, f.conocimiento.hogar / 85)) : r('atencion', 0.5 + f.habilidades.ventas / 200);
    case 'gastronomia':
      // En la comida rápida todos están en la línea: cocina, caja y mostrador.
      if (e.rubro === 'comidaRapida') return r('equipo', f.conocimiento.gastronomia >= 50 ? Math.min(1.1, f.conocimiento.gastronomia / 80) : 0.6 + f.habilidades.gestion / 400);
      return f.conocimiento.gastronomia >= 50 ? r('cocina', Math.min(1.1, f.conocimiento.gastronomia / 80)) : r('salon', 0.5 + f.habilidades.ventas / 200);
    case 'comercio':
      // En la tienda de ropa, el fundador atiende; en el súper, quien sabe del rubro maneja los frescos y el resto, una caja.
      if (e.rubro === 'ropa') return r('vendedores', 0.6 + f.habilidades.ventas / 250);
      return f.conocimiento.comercio >= 50 ? r('frescos', Math.min(1.1, f.conocimiento.comercio / 80)) : r('cajas', 0.6 + f.habilidades.gestion / 400);
    case 'online':
      // En una marca online, quien sabe vender hace los anuncios y las fotos; si no, contesta a los clientes.
      return f.habilidades.ventas >= 50 || f.conocimiento.online >= 50 ? r('contenido', 0.5 + Math.max(f.habilidades.ventas, f.conocimiento.online) / 200) : r('atencion', 0.6 + f.habilidades.gestion / 400);
    case 'industria':
      // En una fábrica, quien sabe del oficio está en la planta; quien sabe vender sale a buscar clientes.
      if (f.conocimiento.industria >= 40 || f.habilidades.tecnica >= 55) return r('produccion', 0.8 + Math.max(f.conocimiento.industria, f.habilidades.tecnica) / 250);
      return r('ventas', 0.4 + f.habilidades.ventas / 150);
    case 'biotec':
      // En una biotecnológica, quien sabe de ciencia está en el laboratorio; si no, arma los expedientes y habla con hospitales.
      if (f.conocimiento.biotec >= 40 || f.habilidades.tecnica >= 60) return r('investigacion', 0.5 + Math.max(f.conocimiento.biotec, f.habilidades.tecnica) / 200);
      return r('clinica', 0.3 + f.habilidades.gestion / 300);
    case 'servicios':
      // En una consultora o agencia, el fundador es el primer gerente: dirige los proyectos y vende.
      return r('gerentes', 0.5 + Math.max(f.conocimiento.servicios, f.habilidades.gestion, f.habilidades.ventas * 0.8) / 200);
    case 'salud':
      // Quien es médico (o bioquímico) atiende; si no, se ocupa de la facturación a los seguros.
      if (f.conocimiento.salud >= 60) return r(e.rubro === 'laboratorio' ? 'bioquimicos' : 'medicos', Math.min(1, f.conocimiento.salud / 85));
      return r('administracion', 0.5 + f.habilidades.gestion / 200);
    case 'fintech':
      // Quien sabe de crédito aprueba los préstamos; en pagos, quien sabe vender sale a buscar comercios; si no, atiende.
      if (f.conocimiento.fintech >= 50 || f.habilidades.finanzas >= 70) return r('riesgo', 0.5 + Math.max(f.conocimiento.fintech, f.habilidades.finanzas) / 200);
      if (e.rubro === 'pagos' && f.habilidades.ventas >= 50) return r('comerciales', 0.5 + f.habilidades.ventas / 200);
      return r('atencion', 0.6 + f.habilidades.gestion / 400);
    case 'plataformas':
      // Quien sabe programar arma la app; quien sabe vender sale a buscar vendedores o restaurantes; si no, atiende.
      if (f.habilidades.tecnica >= 60 || f.conocimiento.software >= 55) return r('tecnologia', 0.5 + Math.max(f.habilidades.tecnica, f.conocimiento.software) / 200);
      if (f.habilidades.ventas >= 45 || f.conocimiento.plataformas >= 40) return r('comerciales', 0.5 + Math.max(f.habilidades.ventas, f.conocimiento.plataformas) / 200);
      return r('atencion', 0.6 + f.habilidades.gestion / 400);
    case 'hardware':
      // Quien sabe de electrónica diseña; quien sabe vender atiende a las cadenas y a las empresas; si no, el soporte.
      if (f.habilidades.tecnica >= 55 || f.conocimiento.hardware >= 45) return r('ingenieria', 0.5 + Math.max(f.habilidades.tecnica, f.conocimiento.hardware) / 200);
      if (f.habilidades.ventas >= 50) return r('comerciales', 0.5 + f.habilidades.ventas / 200);
      return r('soporte', 0.6 + f.habilidades.gestion / 400);
    case 'inmobiliaria':
      // Quien sabe de obra la dirige (o arma los presupuestos); si no, vende los departamentos o hace los trámites.
      if (e.rubro === 'constructora') {
        if (f.conocimiento.inmobiliaria >= 50 || f.habilidades.tecnica >= 60) return r('ingenieros', 0.5 + Math.max(f.conocimiento.inmobiliaria, f.habilidades.tecnica) / 200);
        return r('presupuestos', 0.4 + Math.max(f.habilidades.gestion, f.habilidades.finanzas) / 250);
      }
      if (f.conocimiento.inmobiliaria >= 50 || f.habilidades.tecnica >= 60) return r('direccionObra', 0.5 + Math.max(f.conocimiento.inmobiliaria, f.habilidades.tecnica) / 200);
      if (f.habilidades.ventas >= 50) return r('ventas', 0.5 + f.habilidades.ventas / 200);
      return r('arquitectura', 0.4 + f.habilidades.gestion / 300);
    case 'turismo':
      // En el hotel, quien conoce el oficio está en la recepción; en la agencia, vendiendo viajes.
      if (e.rubro === 'hotel') return r('recepcion', 0.6 + Math.max(f.conocimiento.turismo, f.habilidades.gestion) / 250);
      return r('agentes', 0.5 + Math.max(f.conocimiento.turismo, f.habilidades.ventas) / 200);
    case 'educacion':
      // En el colegio, quien sabe de educación enseña y coordina; en los cursos online, arma contenidos.
      if (e.rubro === 'colegio') return r('docentes', 0.5 + Math.max(f.conocimiento.educacion, f.habilidades.gestion) / 200);
      if (f.conocimiento.educacion >= 40 || f.habilidades.tecnica >= 50) return r('produccion', 0.5 + Math.max(f.conocimiento.educacion, f.habilidades.tecnica) / 200);
      return r('ventas', 0.4 + f.habilidades.ventas / 200);
    case 'logistica': {
      // En cargas, con pocos camiones manejás uno; después armás los viajes. En paquetería, el centro o las ventas;
      // en la aerolínea, las tarifas y las ventas.
      const flota = e.operacion.tipo === 'logistica' ? e.operacion.vehiculos.length : 0;
      if (e.rubro === 'cargas') return flota <= 2 ? r('choferes', 0.7 + Math.max(f.conocimiento.logistica, f.habilidades.tecnica) / 300) : r('trafico', 0.5 + Math.max(f.conocimiento.logistica, f.habilidades.gestion) / 200);
      if (e.rubro === 'paqueteria') return f.habilidades.ventas > f.habilidades.gestion ? r('comercial', 0.4 + f.habilidades.ventas / 200) : r('deposito', 0.6 + Math.max(f.conocimiento.logistica, f.habilidades.gestion) / 250);
      return r('comercial', 0.4 + Math.max(f.conocimiento.logistica, f.habilidades.ventas) / 200);
    }
    case 'medios':
      // En un estudio chico, el fundador programa o dibuja; en una productora, produce (y escribe en los ratos libres); en un diario, escribe o vende.
      if (e.rubro === 'noticias') return f.habilidades.ventas > Math.max(f.habilidades.tecnica, f.conocimiento.medios / 1.5) ? r('comercial', 0.4 + f.habilidades.ventas / 200) : r('periodistas', 0.6 + Math.max(f.conocimiento.medios, f.habilidades.tecnica) / 220);
      if (e.rubro === 'cine') return f.habilidades.ventas > 60 ? r('ventas', 0.4 + f.habilidades.ventas / 200) : r('produccion', 0.5 + Math.max(f.conocimiento.medios, f.habilidades.tecnica) / 200);
      return r('desarrollo', 0.4 + Math.max(f.conocimiento.medios, f.habilidades.tecnica) / 180);
    case 'energia':
      // Con pocos pozos, el dueño es el que los recorre todos los días; en solar y baterías, desarrolla los proyectos.
      if (e.rubro === 'petroleo') return r('campo', 0.6 + Math.max(f.conocimiento.energia, f.habilidades.gestion) / 250);
      return r('desarrollo', 0.4 + Math.max(f.conocimiento.energia, f.habilidades.gestion) / 180);
  }
}

/**
 * Capacidad efectiva de un área (en "personas equivalentes"): cuenta la experiencia de cada
 * uno, la moral, las horas extra, el bonus del cargo clave que la dirige y al fundador.
 */
export function capacidadArea(p: EstadoPartida, e: Empresa, areaId: string, bonusLider = 0): { valor: number; pasos: string[] } {
  const a = area(e, areaId);
  const d = datosArea(e, areaId);
  const acel = 1 + bonusLider * 1.5 + (a.capacitacion ? 0.4 : 0);
  let base = 0;
  for (const c of a.personas) base += c.cantidad * productividadPorExperiencia(d, c.semanasExperiencia, acel);
  const fm = factorMoral(a.moral);
  const extra = e.equipo.horasExtra > 0 ? 1.15 : 1;
  let valor = base * fm * extra * (1 + bonusLider * 0.3);
  const pasos = [
    `${formatoNumero(personas(a))} personas en ${d.nombre.toLowerCase()}, que por su experiencia rinden como ${formatoNumero(base, 1)}`,
    `× moral ${formatoNumero(a.moral, 0)}/100 (factor ${formatoNumero(fm, 2)})`,
  ];
  if (extra > 1) pasos.push('× 1,15 por horas extra');
  if (bonusLider > 0) pasos.push(`× ${formatoNumero(1 + bonusLider * 0.3, 2)} por quien dirige el área`);
  const fund = areaDelFundador(p, e);
  if (fund && fund.area === areaId) {
    valor += fund.rendimiento;
    pasos.push(`+ ${formatoNumero(fund.rendimiento, 2)} por vos, que trabajás en el área${fund.distraido ? ' (a medio tiempo: estás levantando una ronda)' : ''}`);
  }
  pasos.push(`= ${formatoNumero(valor, 1)} personas equivalentes`);
  return { valor, pasos };
}

export function sueldoArea(p: EstadoPartida, e: Empresa, a: Area): Centavos {
  return redondear(sueldoMercado(p, e.pais, datosArea(e, a.id).puesto) * a.nivelSueldo);
}

/** Costo laboral mensual total (sueldos + cargas) de áreas y ejecutivos. */
export function costoLaboralMensual(p: EstadoPartida, e: Empresa): Centavos {
  const dp = datosPais(e.pais);
  let total = 0;
  for (const a of e.equipo.areas) total += personas(a) * sueldoArea(p, e, a);
  for (const x of e.equipo.ejecutivos) total += x.sueldo;
  return redondear(total * (1 + dp.impuestos.cargasSociales) * (dp.aguinaldo ? 13 / 12 : 1));
}

export function totalPersonas(e: Empresa): number {
  return e.equipo.areas.reduce((s, a) => s + personas(a), 0) + e.equipo.ejecutivos.length;
}

/** Indemnización de una persona: meses de sueldo por año trabajado + preaviso. */
export function indemnizacion(e: Empresa, sueldo: Centavos, semanasTrabajadas: number): Centavos {
  const dp = datosPais(e.pais);
  const anios = semanasTrabajadas / 52;
  if (dp.indemnizacionMesesPorAnio <= 0) return 0;
  const meses = Math.max(anios >= 0.25 ? 1 : 0, Math.ceil(anios)) * dp.indemnizacionMesesPorAnio + dp.preavisoMeses;
  return redondear(sueldo * meses);
}

// ---------------- Semana ----------------

export function semanaEquipo(p: EstadoPartida, e: Empresa, az: EstadoAzar, sobrecarga: Record<string, number>): Suceso[] {
  const sucesos: Suceso[] = [];
  const dp = datosPais(e.pais);
  let sueldosSemana = 0;
  const atrasado = e.mora.vencido > 0;

  for (const a of e.equipo.areas) {
    const d = datosArea(e, a.id);
    // Experiencia.
    for (const c of a.personas) c.semanasExperiencia++;
    // Llegan las contrataciones.
    for (const v of a.vacantes) v.semanasRestantes--;
    const llegan = a.vacantes.filter((v) => v.semanasRestantes <= 0).reduce((s, v) => s + v.cantidad, 0);
    a.vacantes = a.vacantes.filter((v) => v.semanasRestantes > 0);
    if (llegan > 0) {
      a.personas.push({ cantidad: llegan, semanasExperiencia: 0 });
      a.altasAnio += llegan;
    }
    // Renuncias (rotación): más si la moral es baja o el sueldo está por debajo del mercado.
    const n = personas(a);
    if (n > 0) {
      const presionSueldo = Math.max(0, 1 - a.nivelSueldo) * 4;
      const presionMoral = Math.max(0, 60 - a.moral) / 25;
      const anual = d.rotacionAnual * (1 + presionSueldo + presionMoral) * (atrasado ? 3 : 1) * (a.nivelSueldo > 1 ? 1 / (1 + (a.nivelSueldo - 1) * 2) : 1);
      const prob = 1 - Math.pow(1 - Math.min(0.95, anual), 1 / 52);
      let renuncias = 0;
      for (let i = 0; i < n; i++) if (sucede(az, prob)) renuncias++;
      if (renuncias > 0) {
        quitarPersonas(a, renuncias, 'nuevos');
        a.bajasAnio += renuncias;
        if (renuncias >= 2 || (renuncias >= 1 && n <= 3)) {
          sucesos.push({ tipo: 'equipo', titulo: `Renuncias en ${d.nombre.toLowerCase()}`, texto: `Se fueron ${renuncias} persona(s). Se repone automáticamente si tenés dotación objetivo, pero contratar tarda.`, frena: false });
        }
      }
    }
    // Contratar o despedir hasta llegar al objetivo.
    const actual = personas(a) + enContratacion(a);
    if (actual < a.objetivo) {
      const faltan = a.objetivo - actual;
      const facilidad = (p.fundador.contactos.talento / 100) * 0.4 + (a.nivelSueldo - 1) * 1.2;
      const semanas = Math.max(1, Math.round(d.semanasContratar * d.escasez * (1 - limitar(facilidad, -0.5, 0.6)) + entre(az, -1, 1.5)));
      a.vacantes.push({ cantidad: faltan, semanasRestantes: semanas });
    } else if (personas(a) > a.objetivo && enContratacion(a) === 0) {
      const sobran = personas(a) - a.objetivo;
      despedir(p, e, a, sobran);
      sucesos.push({ tipo: 'equipo', titulo: `Despidos en ${d.nombre.toLowerCase()}`, texto: `Se despidió a ${sobran} persona(s). Indemnizaciones pagadas; la moral del resto baja.`, frena: false });
    } else if (personas(a) + enContratacion(a) > a.objetivo && enContratacion(a) > 0) {
      // Cancelamos búsquedas que ya no hacen falta.
      let exceso = personas(a) + enContratacion(a) - a.objetivo;
      for (const v of a.vacantes) {
        const q = Math.min(v.cantidad, exceso);
        v.cantidad -= q;
        exceso -= q;
      }
      a.vacantes = a.vacantes.filter((v) => v.cantidad > 0);
    }
    // Moral: sube con buen sueldo y capacitación; baja con sobrecarga, horas extra, atrasos y despidos.
    const lider = liderazgoEquipo(p, e);
    const carga = sobrecarga[a.id] ?? 1;
    let objetivoMoral = 62 + (a.nivelSueldo - 1) * 60 + (a.capacitacion ? 8 : 0) + lider * 12;
    if (carga > 1.05) objetivoMoral -= Math.min(30, (carga - 1) * 60);
    if (carga < 0.5 && personas(a) > 0) objetivoMoral -= 5; // aburrimiento y miedo a despidos
    if (e.equipo.horasExtra > 0) objetivoMoral -= 12;
    if (atrasado) objetivoMoral -= 35;
    a.moral += (limitar(objetivoMoral, 5, 100) - a.moral) * 0.08 + normal(az) * 0.5;
    a.moral = limitar(a.moral, 0, 100);

    // Sueldos y cargas devengados de la semana.
    const n2 = personas(a);
    if (n2 > 0) {
      const sueldo = sueldoArea(p, e, a);
      const semana = redondear(n2 * sueldo * MESES_POR_SEMANA);
      sueldosSemana += semana;
      if (a.capacitacion) gastar(p, e, 'capacitacion', redondear(semana * 0.05), `Capacitación de ${d.nombre.toLowerCase()}`, { iva: true });
    }
  }

  // Ejecutivos.
  for (const x of [...e.equipo.ejecutivos]) {
    sueldosSemana += redondear(x.sueldo * MESES_POR_SEMANA);
    const mercado = sueldoMercado(p, e.pais, datosCargo(e, x.cargo).puesto) * (0.8 + (x.habilidad / 100) * 0.6);
    const relacion = x.sueldo / mercado;
    let objetivoMoral = 60 + (relacion - 1) * 80 + (x.lealtad - 50) * 0.3;
    if (atrasado) objetivoMoral -= 40;
    x.moral += (limitar(objetivoMoral, 0, 100) - x.moral) * 0.06;
    x.moral = limitar(x.moral, 0, 100);
    // Renuncia: base 10% anual; mucho más si gana poco, si la moral es baja o si es muy ambicioso.
    const anual = 0.08 * (1 + Math.max(0, 1 - relacion) * 5 + Math.max(0, 55 - x.moral) / 15 + (x.ambicion > 75 ? 0.5 : 0)) * (atrasado ? 3 : 1);
    if (sucede(az, 1 - Math.pow(1 - Math.min(0.9, anual), 1 / 52))) {
      salidaEjecutivo(p, e, x, false);
      sucesos.push({
        tipo: 'equipo',
        titulo: `Renunció ${x.nombre} (${datosCargo(e, x.cargo).nombre.toLowerCase()})`,
        texto: relacion < 0.9 ? 'Consiguió una oferta mejor: su sueldo había quedado atrás del mercado.' : 'Decidió irse. Tendrás que buscar a alguien nuevo.',
        frena: false,
      });
    }
  }

  if (e.equipo.horasExtra > 0) {
    e.equipo.horasExtra--;
    sueldosSemana = redondear(sueldosSemana * 1.25);
  }
  // Asiento de sueldos y cargas devengados.
  if (sueldosSemana > 0) {
    const cargas = redondear(sueldosSemana * dp.impuestos.cargasSociales);
    mover(e.libro, p.semana, 'Sueldos devengados de la semana', 'sueldos', 'sueldosAPagar', sueldosSemana);
    mover(e.libro, p.semana, 'Cargas sociales de la semana', 'cargasSociales', 'cargasAPagar', cargas);
    if (dp.aguinaldo) mover(e.libro, p.semana, 'Aguinaldo devengado', 'sueldos', 'aguinaldoAPagar', redondear(sueldosSemana / 12));
  }

  // Candidatos vencidos.
  e.equipo.candidatos = e.equipo.candidatos.filter((c) => c.vence >= p.semana);
  return sucesos;
}

function liderazgoEquipo(p: EstadoPartida, e: Empresa): number {
  // El liderazgo del fundador y la moral de los ejecutivos contagian.
  const ejec = e.equipo.ejecutivos;
  const moralEj = ejec.length > 0 ? ejec.reduce((s, x) => s + x.moral, 0) / ejec.length / 100 : 0.5;
  return (p.fundador.habilidades.liderazgo / 100) * 0.7 + moralEj * 0.3;
}

function quitarPersonas(a: Area, cantidad: number, cuales: 'nuevos' | 'viejos'): { semanas: number }[] {
  const salidas: { semanas: number }[] = [];
  // Ordenamos cohortes: los nuevos se van primero cuando renuncian (en la vida real rotan más).
  a.personas.sort((x, y) => (cuales === 'nuevos' ? x.semanasExperiencia - y.semanasExperiencia : y.semanasExperiencia - x.semanasExperiencia));
  let resto = cantidad;
  for (const c of a.personas) {
    const q = Math.min(c.cantidad, resto);
    for (let i = 0; i < q; i++) salidas.push({ semanas: c.semanasExperiencia });
    c.cantidad -= q;
    resto -= q;
    if (resto <= 0) break;
  }
  a.personas = a.personas.filter((c) => c.cantidad > 0);
  return salidas;
}

function despedir(p: EstadoPartida, e: Empresa, a: Area, cantidad: number): Centavos {
  const salidas = quitarPersonas(a, cantidad, 'nuevos');
  const sueldo = sueldoArea(p, e, a);
  const total = salidas.reduce((s, x) => s + indemnizacion(e, sueldo, x.semanas), 0);
  if (total > 0) mover(e.libro, p.semana, `Indemnizaciones (${cantidad} despidos)`, 'indemnizaciones', 'sueldosAPagar', total);
  a.despidosAnio += cantidad;
  a.moral = Math.max(0, a.moral - 6 - cantidad * 2);
  p.fundador.reputacion = Math.max(0, p.fundador.reputacion - Math.min(5, cantidad * 0.3));
  return total;
}

export function salidaEjecutivo(p: EstadoPartida, e: Empresa, x: Ejecutivo, despido: boolean): Centavos {
  const semanas = p.semana - x.semanaIngreso;
  liquidarOpciones(p, e, x.nombre, x.opciones, semanas);
  e.equipo.ejecutivos = e.equipo.ejecutivos.filter((y) => y.id !== x.id);
  if (!despido) return 0;
  const monto = indemnizacion(e, x.sueldo, semanas);
  if (monto > 0) mover(e.libro, p.semana, `Indemnización de ${x.nombre}`, 'indemnizaciones', 'sueldosAPagar', monto);
  return monto;
}

// ---------------- Cargos clave: búsqueda y contratación ----------------

export function buscarCandidatos(p: EstadoPartida, e: Empresa, cargoId: string, az: EstadoAzar): Candidato[] {
  const c = datosCargo(e, cargoId);
  const mercado = sueldoMercado(p, e.pais, c.puesto);
  const talento = p.fundador.contactos.talento;
  const reputacion = p.fundador.reputacion;
  const nuevos: Candidato[] = [];
  for (let i = 0; i < 3; i++) {
    const habilidad = Math.round(limitar(48 + (talento - 40) * 0.25 + (reputacion - 40) * 0.15 + normal(az) * 15, 20, 97));
    const ambicion = Math.round(entre(az, 20, 95));
    const pretension = redondear(mercado * (0.8 + (habilidad / 100) * 0.6) * (1 + (ambicion - 50) / 400) * entre(az, 0.92, 1.08));
    const pretensionOpciones = habilidad >= 70 ? Math.round(entre(az, 0.4, 2.0) * 10) / 1000 : habilidad >= 55 ? Math.round(entre(az, 0, 0.6) * 10) / 1000 : 0;
    nuevos.push({
      id: nuevoId(p, 'c'),
      nombre: nombrePersona(az, e.pais),
      edad: enteroEntre(az, 27, 58),
      cargo: cargoId,
      habilidad,
      pretension,
      pretensionOpciones,
      ambicion,
      lealtad: Math.round(entre(az, 25, 90)),
      trayectoria: elegir(az, TRAYECTORIAS),
      vence: p.semana + 4,
    });
  }
  e.equipo.candidatos = e.equipo.candidatos.filter((x) => x.cargo !== cargoId).concat(nuevos);
  return nuevos;
}

export interface RespuestaOferta {
  acepta: boolean;
  texto: string;
}

export function ofrecerPuesto(p: EstadoPartida, e: Empresa, candidatoId: string, sueldo: Centavos, opcionesFraccion: number, az: EstadoAzar): RespuestaOferta {
  const cand = e.equipo.candidatos.find((x) => x.id === candidatoId);
  const moneda = monedaDe(e.pais);
  if (!cand) return { acepta: false, texto: 'Ese candidato ya no está disponible.' };
  if (ejecutivo(e, cand.cargo)) return { acepta: false, texto: 'Ese cargo ya está ocupado. Primero tenés que desvincular a quien lo ocupa.' };
  const total = totalAcciones(e);
  const opciones = Math.round(total * limitar(opcionesFraccion, 0, 0.1));
  if (opciones > 0 && !otorgarOpciones(e, opciones)) {
    return { acepta: false, texto: 'No alcanza el pool de opciones. Creá o ampliá el pool en Finanzas → Accionistas.' };
  }
  // Puntaje de la oferta: sueldo relativo a su pretensión, más lo que valen las opciones para esa persona.
  const porSueldo = sueldo / cand.pretension;
  const porOpciones = cand.pretensionOpciones > 0 ? Math.min(1.5, opcionesFraccion / cand.pretensionOpciones) * 0.15 - 0.15 : opcionesFraccion > 0 ? 0.05 : 0;
  const porReputacion = (p.fundador.reputacion - 50) / 500;
  const puntaje = porSueldo + porOpciones + porReputacion;
  const acepta = puntaje >= 1 || (puntaje > 0.88 && sucede(az, (puntaje - 0.88) / 0.12));
  if (!acepta) {
    if (opciones > 0) {
      const pool = e.financiamiento.accionistas.find((a) => a.tipo === 'pool');
      if (pool) pool.acciones += opciones;
    }
    cand.vence = Math.min(cand.vence, p.semana + 1);
    return {
      acepta: false,
      texto: `${cand.nombre} rechazó la oferta. Pretendía ${formatoMoneda(cand.pretension, moneda)} por mes${cand.pretensionOpciones > 0 ? ` y opciones por un ${formatoPorcentaje(cand.pretensionOpciones)} de la empresa` : ''}.`,
    };
  }
  e.equipo.ejecutivos.push({
    id: cand.id,
    nombre: cand.nombre,
    edad: cand.edad,
    cargo: cand.cargo,
    habilidad: cand.habilidad,
    sueldo,
    opciones,
    ambicion: cand.ambicion,
    lealtad: cand.lealtad,
    moral: limitar(65 + (porSueldo - 1) * 60, 40, 95),
    trayectoria: cand.trayectoria,
    semanaIngreso: p.semana,
    ultimoPedido: p.semana,
  });
  e.equipo.candidatos = e.equipo.candidatos.filter((x) => x.cargo !== cand.cargo);
  return { acepta: true, texto: `${cand.nombre} aceptó. Empieza esta semana.` };
}

/** Sueldo de mercado esperable para un ejecutivo de cierta habilidad. */
export function sueldoMercadoEjecutivo(p: EstadoPartida, e: Empresa, cargo: string, habilidad: number): Centavos {
  return redondear(sueldoMercado(p, e.pais, datosCargo(e, cargo).puesto) * (0.8 + (habilidad / 100) * 0.6));
}
