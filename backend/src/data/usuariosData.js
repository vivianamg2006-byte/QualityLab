// Simula una base de datos en memoria.
// Las contraseñas están hasheadas con bcrypt (RNF1 - Seguridad de autenticación).
// El inicio de sesión se realiza con correo electrónico (no con nombre de usuario).
// Contraseñas originales (solo para referencia del equipo, NO están en texto plano en el sistema):
//   admin@utn.ac.cr / admin1234
//   juan@utn.ac.cr  / juan1234
//   maria@utn.ac.cr / maria1234

const usuarios = [
  {
    id: 1,
    usuario: 'admin',
    correo: 'admin@utn.ac.cr',
    password: '$2b$10$4s/XOdM7o0ojxND9fDOanOFjiNO/upPrtXO5Z3vMAO4PqTZr95FOC',
    rol: 'Administrador',
  },
  {
    id: 2,
    usuario: 'juan',
    correo: 'juan@utn.ac.cr',
    password: '$2b$10$HTnLNcj.azui/Bu3PzdMie.2hUq.D35zhsdvuotOmPcuhd7tmgida',
    rol: 'Usuario',
  },
  {
    id: 3,
    usuario: 'maria',
    correo: 'maria@utn.ac.cr',
    password: '$2b$10$hJO8p8bMPVN6M44N3GjmWeA6fDUlcCW3aB3sAYDF4J075LA/69c/m',
    rol: 'Usuario',
  },
];

module.exports = usuarios;