const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const usuarioRepository = require('../repositories/usuarioRepository');

// En un entorno real, esto vendría de una variable de entorno (.env).
// Por ahora usamos un valor fijo para el desarrollo.
const JWT_SECRET = process.env.JWT_SECRET || 'qualitylab-dev-secret';
const JWT_EXPIRES_IN = '2h';

// Reglas de negocio de HU1 - Inicio de sesión + RNF1 - Seguridad de autenticación.
// login() ahora es asíncrona porque bcrypt.compare lo requiere.

async function login(usuario, password) {
  if (!usuario || !password) {
    return {
      exito: false,
      mensaje: 'Debe proporcionar usuario y contraseña.',
    };
  }

  const usuarioEncontrado = usuarioRepository.buscarPorUsuario(usuario);

  if (!usuarioEncontrado) {
    return {
      exito: false,
      mensaje: 'Usuario o contraseña incorrectos.',
    };
  }

  const passwordValida = await bcrypt.compare(
    password,
    usuarioEncontrado.password
  );

  if (!passwordValida) {
    return {
      exito: false,
      mensaje: 'Usuario o contraseña incorrectos.',
    };
  }

  const datosUsuario = {
    id: usuarioEncontrado.id,
    usuario: usuarioEncontrado.usuario,
    rol: usuarioEncontrado.rol,
  };

  const token = jwt.sign(datosUsuario, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });

  return {
    exito: true,
    mensaje: 'Inicio de sesión exitoso.',
    usuario: datosUsuario,
    token,
  };
}

function verificarToken(token) {
  try {
    return { valido: true, datos: jwt.verify(token, JWT_SECRET) };
  } catch {
    return { valido: false };
  }
}

module.exports = {
  login,
  verificarToken,
  JWT_SECRET,
};