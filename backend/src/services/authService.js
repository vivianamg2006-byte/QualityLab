const usuarioRepository = require('../repositories/usuarioRepository');

// Reglas de negocio de HU1 - Inicio de sesión.
// Esta función NO depende de Express ni de HTTP: puede probarse con un
// simple test unitario llamando login('admin', '1234') directamente,
// tal como lo exige el RNF2 (mantenibilidad y testabilidad).

function login(usuario, password) {
  if (!usuario || !password) {
    return {
      exito: false,
      mensaje: 'Debe proporcionar usuario y contraseña.',
    };
  }

  const usuarioEncontrado = usuarioRepository.buscarPorCredenciales(
    usuario,
    password
  );

  if (!usuarioEncontrado) {
    return {
      exito: false,
      mensaje: 'Usuario o contraseña incorrectos.',
    };
  }

  return {
    exito: true,
    mensaje: 'Inicio de sesión exitoso.',
    usuario: {
      id: usuarioEncontrado.id,
      usuario: usuarioEncontrado.usuario,
      rol: usuarioEncontrado.rol,
    },
  };
}

module.exports = {
  login,
};
