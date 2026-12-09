// Nombres para personajes inventados. Se combinan al azar (con semilla): ninguna combinación
// pretende ser una persona real.

export const NOMBRES: Record<'AR' | 'US', { nombres: string[]; apellidos: string[] }> = {
  AR: {
    nombres: [
      'Lucía', 'Martín', 'Sofía', 'Matías', 'Valentina', 'Joaquín', 'Camila', 'Tomás', 'Florencia', 'Nicolás',
      'Julieta', 'Facundo', 'Agustina', 'Santiago', 'Micaela', 'Federico', 'Paula', 'Gonzalo', 'Carolina', 'Ezequiel',
      'Romina', 'Diego', 'Natalia', 'Leandro', 'Mariana', 'Pablo', 'Lorena', 'Hernán', 'Belén', 'Sebastián',
      'Andrea', 'Maximiliano', 'Celeste', 'Rodrigo', 'Daniela', 'Franco', 'Gabriela', 'Ignacio', 'Victoria', 'Emiliano',
    ],
    apellidos: [
      'Ferraro', 'Quiroga', 'Benítez', 'Arce', 'Villalba', 'Medina', 'Sosa', 'Ledesma', 'Paz', 'Olivera',
      'Rinaldi', 'Correa', 'Aguirre', 'Cabral', 'Montenegro', 'Iturralde', 'Bustos', 'Molina', 'Ojeda', 'Vera',
      'Peralta', 'Godoy', 'Luna', 'Barrios', 'Toledo', 'Acosta', 'Zárate', 'Miranda', 'Rossetti', 'Funes',
      'Salvatierra', 'Garay', 'Domínguez', 'Ponce', 'Valdez', 'Carrizo', 'Arrieta', 'Bianchi', 'Echeverría', 'Lucero',
    ],
  },
  US: {
    nombres: [
      'Emily', 'Jacob', 'Madison', 'Ethan', 'Olivia', 'Noah', 'Hannah', 'Logan', 'Grace', 'Mason',
      'Chloe', 'Caleb', 'Avery', 'Wyatt', 'Natalie', 'Owen', 'Brooke', 'Carter', 'Paige', 'Dylan',
      'Megan', 'Tyler', 'Lauren', 'Jordan', 'Kayla', 'Austin', 'Rachel', 'Brandon', 'Taylor', 'Evan',
      'Danielle', 'Marcus', 'Jasmine', 'Trevor', 'Sierra', 'Derek', 'Morgan', 'Garrett', 'Alexis', 'Colin',
    ],
    apellidos: [
      'Whitaker', 'Holloway', 'Prescott', 'Calloway', 'Brennan', 'Delgado', 'Hartley', 'Mercer', 'Langford', 'Okafor',
      'Pruitt', 'Castellano', 'Hendricks', 'Whitfield', 'Ramsey', 'Sutton', 'Navarro', 'Kowalski', 'Bishop', 'Thornton',
      'Galloway', 'Ashford', 'Monroe', 'Fairbanks', 'Lindqvist', 'Abernathy', 'Hollis', 'Kincaid', 'Vance', 'Mayfield',
      'Rutledge', 'Stanton', 'Pemberton', 'Haddad', 'Nakamura', 'Ferreira', 'Kensington', 'Barlow', 'Easton', 'Winslow',
    ],
  },
};

/** Partes para inventar nombres de empresas (clientes grandes, constructoras, bancos). */
export const PARTES_EMPRESA = {
  prefijos: ['Grupo', 'Industrias', 'Compañía', 'Distribuidora', 'Logística', 'Laboratorios', 'Constructora', 'Servicios', 'Corporación', 'Alimentos'],
  nucleos: ['Andina', 'del Plata', 'Atlántica', 'Norteña', 'Austral', 'Central', 'Pampa', 'Litoral', 'Meridiano', 'Horizonte', 'Cumbre', 'Faro', 'Río Grande', 'Puerto Nuevo', 'Delta', 'Sierra Alta'],
};

export const BANCOS: Record<'AR' | 'US', string[]> = {
  AR: ['Banco del Litoral', 'Banco Pampeano', 'Banco Federal de Crédito', 'Banco Patagonia Sur', 'Caja Cooperativa del Centro'],
  US: ['First Prairie Bank', 'Harborline Bank', 'Summit Federal', 'Copperfield Credit Union', 'Lakeshore Commercial Bank'],
};

export const TRAYECTORIAS = [
  'Viene de una empresa grande del rubro.',
  'Armó y vendió un emprendimiento chico.',
  'Hizo toda su carrera en una competidora.',
  'Trabajó en una consultora prestigiosa.',
  'Estudió afuera y volvió hace poco.',
  'Creció dentro de una pyme familiar.',
  'Tiene fama de muy exigente.',
  'Es conocida en el ambiente por su red de contactos.',
  'Pasó por tres empresas en cuatro años.',
  'Lideró un equipo de veinte personas.',
];
