const authService = require('../services/authService');

async function login(req, res) {
  const { usuario, password } = req.body;

  const resultado = await authService.login(usuario, password);

  if (!resultado.exito) {
    return res.status(401).json({ mensaje: resultado.mensaje });
  }

  return res.status(200).json({
    mensaje: resultado.mensaje,
    usuario: resultado.usuario,
    token: resultado.token,
  });
}

module.exports = {
  login,
};