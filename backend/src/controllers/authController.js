const authService = require('../services/authService');

async function login(req, res) {
  const { correo, password } = req.body;

  try {
    const resultado = await authService.login(correo, password);

    if (!resultado.exito) {
      return res.status(401).json({ mensaje: resultado.mensaje });
    }

    return res.status(200).json({
      mensaje: resultado.mensaje,
      usuario: resultado.usuario,
      token: resultado.token,
    });
  } catch (error) {
    return res.status(500).json({
      mensaje: 'Ocurrió un error inesperado al procesar el inicio de sesión.',
    });
  }
}

module.exports = {
  login,
};