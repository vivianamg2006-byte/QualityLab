const usuarios = require('../data/usuariosData');

// Esta capa aísla el "cómo" se obtienen los datos.
// El resto de la aplicación no sabe (ni le importa) si los usuarios
// vienen de un arreglo en memoria o de una base de datos real.

function buscarPorCredenciales(usuario, password) {
  return usuarios.find(
    (u) => u.usuario === usuario && u.password === password
  );
}

function buscarPorUsuario(usuario) {
  return usuarios.find((u) => u.usuario === usuario);
}

module.exports = {
  buscarPorCredenciales,
  buscarPorUsuario,
};
