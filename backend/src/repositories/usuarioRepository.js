const usuarios = require('../data/usuariosData');

// Esta capa aísla el "cómo" se obtienen los datos.
// El resto de la aplicación no sabe (ni le importa) si los usuarios
// vienen de un arreglo en memoria o de una base de datos real.
//
// NOTA (RNF1): ya no existe "buscarPorCredenciales" comparando contraseñas
// aquí, porque las contraseñas están hasheadas y compararlas requiere
// bcrypt.compare (asíncrono) — esa comparación vive en authService.

function buscarPorUsuario(usuario) {
  return usuarios.find(
    (u) => u.usuario.toLowerCase() === usuario.toLowerCase()
  );
}

module.exports = {
  buscarPorUsuario,
};