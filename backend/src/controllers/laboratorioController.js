const laboratorioService = require('../services/laboratorioService');
const disponibilidadService = require('../services/disponibilidadService');

// El controlador solo traduce HTTP <-> servicios, igual que authController.js.
// Se agrega try/catch porque ahora las consultas pueden fallar por errores
// de conexión a SQL Server, y eso debe traducirse en un 500 y no tumbar el servidor.

async function listar(req, res) {
  try {
    const { estado, ubicacion } = req.query;
    const laboratorios = await laboratorioService.listar({ estado, ubicacion });
    return res.status(200).json(laboratorios);
  } catch (error) {
    console.error('Error al listar laboratorios:', error.message);
    return res
      .status(500)
      .json({ mensaje: 'Error al consultar los laboratorios.' });
  }
}

async function consultarDisponibilidad(req, res) {
  try {
    const { id } = req.params;
    const { fecha, horaInicio, horaFin } = req.query;

    const resultado = await disponibilidadService.consultar(
      id,
      fecha,
      horaInicio,
      horaFin
    );

    if (!resultado.exito) {
      return res.status(400).json({ mensaje: resultado.mensaje });
    }

    return res.status(200).json(resultado);
  } catch (error) {
    console.error('Error al consultar disponibilidad:', error.message);
    return res
      .status(500)
      .json({ mensaje: 'Error al consultar la disponibilidad.' });
  }
}

module.exports = {
  listar,
  consultarDisponibilidad,
};