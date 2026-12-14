// Logros: hitos que se festejan una sola vez. Solo datos.

import type { DatosLogro } from './tipos';

export const LOGROS: DatosLogro[] = [
  { id: 'primeraVenta', nombre: 'Primera venta', descripcion: 'Alguien te pagó por lo que hacés.', variable: 'vendio', min: 1 },
  { id: 'primerEmpleo', nombre: 'Primer empleo', descripcion: 'Contrataste a la primera persona.', variable: 'empleados', min: 1 },
  { id: 'diezPersonas', nombre: 'Diez personas', descripcion: 'Ya son diez personas trabajando en tu empresa.', variable: 'empleados', min: 10 },
  { id: 'cincuentaPersonas', nombre: 'Cincuenta personas', descripcion: 'Tu empresa da trabajo a cincuenta personas.', variable: 'empleados', min: 50 },
  { id: 'primerAnio', nombre: 'Sobreviviste el primer año', descripcion: 'La mayoría de las empresas nuevas no llega a cumplir un año.', variable: 'antiguedad', min: 52 },
  { id: 'cincoAnios', nombre: 'Cinco años', descripcion: 'Tu empresa cumplió cinco años.', variable: 'antiguedad', min: 260 },
  { id: 'rentable', nombre: 'Números en verde', descripcion: 'Tres meses seguidos ganando plata.', variable: 'mesesGanando', min: 3 },
  { id: 'ventasMillon', nombre: 'Un millón de dólares', descripcion: 'Vendiste el equivalente a un millón de dólares en un año.', variable: 'ventasAnioUSD', min: 1_000_000 },
  { id: 'ventasDiezMillones', nombre: 'Diez millones de dólares', descripcion: 'Vendiste el equivalente a diez millones de dólares en un año.', variable: 'ventasAnioUSD', min: 10_000_000 },
  { id: 'segundoLocal', nombre: 'Segundo local', descripcion: 'Abriste tu segundo local.', variable: 'locales', min: 2 },
  { id: 'cadena', nombre: 'Una cadena', descripcion: 'Cinco locales abiertos con tu marca.', variable: 'locales', min: 5 },
  { id: 'segundaCiudad', nombre: 'Otra ciudad', descripcion: 'Tu empresa de climatización llegó a otra ciudad.', variable: 'sucursales', min: 2 },
  { id: 'cienClientes', nombre: 'Cien clientes', descripcion: 'Cien empresas pagan por tu software.', variable: 'clientes', min: 100, rubros: ['saas', 'licencias'] },
  { id: 'milClientes', nombre: 'Mil clientes', descripcion: 'Mil empresas pagan por tu software.', variable: 'clientes', min: 1000, rubros: ['saas', 'licencias'] },
  { id: 'milSuscriptores', nombre: 'Mil suscriptores', descripcion: 'Mil personas pagan todos los meses por tu app.', variable: 'clientes', min: 1000, rubros: ['app'] },
  { id: 'cienMilSuscriptores', nombre: 'Cien mil suscriptores', descripcion: 'Cien mil personas pagan por tu app: una ciudad entera.', variable: 'clientes', min: 100_000, rubros: ['app'] },
  { id: 'salirBolsa', nombre: 'Tocaste la campana', descripcion: 'Tu empresa sale a cotizar en la bolsa.', variable: 'cotiza', min: 1 },
  { id: 'top100', nombre: 'Entre los 100 más ricos', descripcion: 'Entraste al ranking de las 100 personas más ricas.', variable: 'rankingInvertido', min: 1 },
  { id: 'top10', nombre: 'Entre los 10 más ricos', descripcion: 'Llegaste al puesto 10 del ranking.', variable: 'rankingInvertido', min: 91 },
  { id: 'numeroUno', nombre: 'La persona más rica', descripcion: 'Llegaste al primer puesto del ranking.', variable: 'rankingInvertido', min: 100 },
  { id: 'millonarioUSD', nombre: 'Tu primer millón', descripcion: 'Tu patrimonio personal pasó el millón de dólares.', variable: 'patrimonioFundadorUSD', min: 1_000_000 },
];
