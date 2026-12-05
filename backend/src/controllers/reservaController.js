const reservaService = require('../services/reservaService');

// El controlador solo traduce HTTP <-> servicio (igual que laboratorioController.js).
const CODIGOS_HTTP = {
  NO_AUTENTICADO: 401,
  VALIDACION: 400,
  NO_ENCONTRADO: 404,
  FUERA_DE_SERVICIO: 400,
  CONFLICTO: 409,
  NO_AUTORIZADO: 403,
  YA_CANCELADA: 409,
};

async function registrar(req, res) {
  try {
    const resultado = await reservaService.registrar(req.body, req.usuario);

    if (!resultado.exito) {
      return res
        .status(CODIGOS_HTTP[resultado.tipo] || 400)
        .json({ mensaje: resultado.mensaje });
    }

    return res
      .status(201)
      .json({ mensaje: resultado.mensaje, reserva: resultado.reserva });
  } catch (err) {
    console.error('Error al registrar la reserva:', err.message);
    return res.status(500).json({ mensaje: 'Error al registrar la reserva.' });
  }
}

// HU7: GET /api/reservas/mis-reservas
async function listarMisReservas(req, res) {
  try {
    const resultado = await reservaService.listarMisReservas(req.usuario);

    if (!resultado.exito) {
      return res
        .status(CODIGOS_HTTP[resultado.tipo] || 400)
        .json({ mensaje: resultado.mensaje });
    }

    return res.status(200).json(resultado.reservas);
  } catch (err) {
    console.error('Error al consultar las reservas del usuario:', err.message);
    return res.status(500).json({ mensaje: 'Error al consultar sus reservas.' });
  }
}

// Calendario: GET /api/reservas
async function listarCalendario(req, res) {
  try {
    const resultado = await reservaService.listarCalendario(req.usuario);

    if (!resultado.exito) {
      return res
        .status(CODIGOS_HTTP[resultado.tipo] || 400)
        .json({ mensaje: resultado.mensaje });
    }

    return res.status(200).json(resultado.reservas);
  } catch (err) {
    console.error('Error al consultar el calendario de reservas:', err.message);
    return res.status(500).json({ mensaje: 'Error al consultar el calendario de reservas.' });
  }
}

// HU8: PATCH /api/reservas/:id/cancelar
async function cancelar(req, res) {
  try {
    const resultado = await reservaService.cancelar(req.params.id, req.usuario);

    if (!resultado.exito) {
      return res
        .status(CODIGOS_HTTP[resultado.tipo] || 400)
        .json({ mensaje: resultado.mensaje });
    }

    return res
      .status(200)
      .json({ mensaje: resultado.mensaje, reserva: resultado.reserva });
  } catch (err) {
    console.error('Error al cancelar la reserva:', err.message);
    return res.status(500).json({ mensaje: 'Error al cancelar la reserva.' });
  }
}

module.exports = {
  registrar,
  listarMisReservas,
  listarCalendario,
  cancelar,
};
