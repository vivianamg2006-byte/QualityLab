const authService = require('../services/authService');

// El controlador solo se encarga de "traducir" entre HTTP y el servicio.
// No contiene reglas de negocio: eso vive en authService.

function login(req, res) {
  const { usuario, password } = req.body;

  const resultado = authService.login(usuario, password);

  if (!resultado.exito) {
    return res.status(401).json({ mensaje: resultado.mensaje });
  }

  return res.status(200).json({
    mensaje: resultado.mensaje,
    usuario: resultado.usuario,
  });
}

module.exports = {
  login,
};
