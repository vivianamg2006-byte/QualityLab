// Simula una base de datos en memoria.
// En un futuro sprint, esta capa podría reemplazarse por una conexión real
// a SQL Server/PostgreSQL sin afectar el resto del sistema (bajo acoplamiento).

const usuarios = [
  { id: 1, usuario: 'admin', password: '1234', rol: 'Administrador' },
  { id: 2, usuario: 'juan', password: 'abcd', rol: 'Usuario' },
  { id: 3, usuario: 'maria', password: 'clave123', rol: 'Usuario' },
];

module.exports = usuarios;
