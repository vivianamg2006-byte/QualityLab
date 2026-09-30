// Simula una base de datos en memoria.
// Las contraseñas están hasheadas con bcrypt (RNF1 - Seguridad de autenticación).
// Contraseñas originales (solo para referencia del equipo, NO están en texto plano en el sistema):
//   admin / admin1234
//   juan  / juan1234
//   maria / maria1234

const usuarios = [
  {
    id: 1,
    usuario: 'admin',
    password: '$2b$10$4s/XOdM7o0ojxND9fDOanOFjiNO/upPrtXO5Z3vMAO4PqTZr95FOC',
    rol: 'Administrador',
  },
  {
    id: 2,
    usuario: 'juan',
    password: '$2b$10$HTnLNcj.azui/Bu3PzdMie.2hUq.D35zhsdvuotOmPcuhd7tmgida',
    rol: 'Usuario',
  },
  {
    id: 3,
    usuario: 'maria',
    password: '$2b$10$hJO8p8bMPVN6M44N3GjmWeA6fDUlcCW3aB3sAYDF4J075LA/69c/m',
    rol: 'Usuario',
  },
];

module.exports = usuarios;