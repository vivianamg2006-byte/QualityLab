const laboratorioRepository = require('../repositories/laboratorioRepository');
const reservaRepository = require('../repositories/reservaRepository');
const horarioService = require('./horarioValidacionService');
const conflictoReservaService = require('./conflictoReservaService');

// Reglas de negocio de HU4 - Registrar una reserva.
// Sigue el mismo patrón que disponibilidadService: no depende de Express y
// devuelve { exito, mensaje, tipo } para que el controlador elija el código HTTP.
//
// Alcance de HU4: campos obligatorios, hora final posterior a la inicial,
// responsable = usuario autenticado y confirmación. La validación del horario
// permitido (HU5) y la detección de conflictos (HU6) se agregan en sus propias historias.

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function aMinutos(hora) {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

function fechaValida(fecha) {
  if (!FORMATO_FECHA.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const f = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    f.getUTCFullYear() === anio &&
    f.getUTCMonth() === mes - 1 &&
    f.getUTCDate() === dia
  );
}

function error(tipo, mensaje) {
  return { exito: false, tipo, mensaje };
}

// usuarioAutenticado: datos del token ({ id, usuario, rol }) que pone requireAuth en req.usuario.
async function registrar(datos, usuarioAutenticado) {
  const { laboratorioId, fecha, horaInicio, horaFin } = datos || {};

  if (!usuarioAutenticado || !usuarioAutenticado.usuario) {
    return error('NO_AUTENTICADO', 'Debe iniciar sesión para registrar una reserva.');
  }

  if (!laboratorioId || !fecha || !horaInicio || !horaFin) {
    return error(
      'VALIDACION',
      'Todos los campos son obligatorios: laboratorio, fecha, hora de inicio y hora de finalización.'
    );
  }

  if (
    !fechaValida(fecha) ||
    !FORMATO_HORA.test(horaInicio) ||
    !FORMATO_HORA.test(horaFin)
  ) {
    return error(
      'VALIDACION',
      'La fecha (AAAA-MM-DD) o las horas (HH:MM) tienen un formato inválido.'
    );
  }

  if (aMinutos(horaFin) <= aMinutos(horaInicio)) {
    return error('VALIDACION', 'La hora final debe ser posterior a la hora inicial.');
  }

  
  const validacionHorario = horarioService.validarHorarioReserva({ fecha, horaInicio, horaFin });
  if (!validacionHorario.valido) {
    return error('VALIDACION', validacionHorario.mensaje);
  }

  const laboratorio = await laboratorioRepository.buscarPorId(laboratorioId);

  if (!laboratorio) {
    return error('NO_ENCONTRADO', 'Laboratorio no encontrado.');
  }

  if (laboratorio.estado !== 'Habilitado') {
    return error(
      'FUERA_DE_SERVICIO',
      'El laboratorio está fuera de servicio y no se puede reservar.'
    );
  }

  // La validación de conflicto y el INSERT se ejecutan dentro del mismo
  // bloqueo para que dos solicitudes simultáneas no inserten la misma reserva.
  return reservaRepository.conBloqueoReserva(laboratorio.id, fecha, async (crearRequest) => {
    const conflicto = await conflictoReservaService.verificar(
      {
        laboratorioId: laboratorio.id,
        fecha,
        horaInicio,
        horaFin,
      },
      crearRequest
    );
    if (conflicto.hayConflicto) {
      return error('CONFLICTO', conflicto.mensaje);
    }

    // El responsable SIEMPRE es el usuario autenticado; se ignora cualquier
    // "responsable" que venga en el cuerpo de la petición.
    const datosReserva = {
      laboratorioId: laboratorio.id,
      fecha,
      horaInicio,
      horaFin,
      responsable: usuarioAutenticado.usuario,
    };
    const reserva = crearRequest
      ? await reservaRepository.crear(datosReserva, crearRequest)
      : await reservaRepository.crear(datosReserva);

    return {
      exito: true,
      mensaje: 'Reserva registrada correctamente.',
      reserva: { ...reserva, laboratorio: laboratorio.nombre },
    };
  });
}

// HU7 - Consultar mis reservas.
// Devuelve únicamente las reservas del usuario autenticado (activas y canceladas),
// ordenadas por fecha y hora. El filtro se aplica por el usuario del token: nunca
// se acepta un usuario enviado por parámetro, para que nadie vea reservas ajenas.
async function listarMisReservas(usuarioAutenticado) {
  if (!usuarioAutenticado || !usuarioAutenticado.usuario) {
    return error('NO_AUTENTICADO', 'Debe iniciar sesión para consultar sus reservas.');
  }

  const reservas = (await reservaRepository.buscarPorResponsable(usuarioAutenticado.usuario)) || [];

  return { exito: true, reservas };
}

// Calendario - Reservas activas de todos los usuarios.
// Cualquier usuario autenticado puede consultar la ocupación para elegir un
// horario libre; cancelar reservas ajenas sigue reservado al administrador
// (se reutiliza cancelar()/HU8, no hay una segunda regla de permisos).
async function listarCalendario(usuarioAutenticado) {
  if (!usuarioAutenticado || !usuarioAutenticado.usuario) {
    return error('NO_AUTENTICADO', 'Debe iniciar sesión para consultar el calendario.');
  }

  const reservas = (await reservaRepository.listarActivas()) || [];
  return { exito: true, reservas };
}

// HU8 - Cancelar una reserva.
// Puede cancelar el dueño de la reserva o un Administrador. No se borra: pasa a 'Cancelada'.
// Orden de validación: sesión -> id válido -> existe (404) -> permiso (403) -> no cancelada (409).
async function cancelar(id, usuarioAutenticado) {
  if (!usuarioAutenticado || !usuarioAutenticado.usuario) {
    return error('NO_AUTENTICADO', 'Debe iniciar sesión para cancelar una reserva.');
  }

  const idReserva = Number(id);
  if (!Number.isInteger(idReserva) || idReserva <= 0) {
    return error('VALIDACION', 'El identificador de la reserva no es válido.');
  }

  const reserva = await reservaRepository.buscarPorId(idReserva);
  if (!reserva) {
    return error('NO_ENCONTRADO', 'Reserva no encontrada.');
  }

  const esDueno = reserva.responsable === usuarioAutenticado.usuario;
  const esAdministrador = usuarioAutenticado.rol === 'Administrador';
  if (!esDueno && !esAdministrador) {
    return error('NO_AUTORIZADO', 'No tiene permiso para cancelar esta reserva.');
  }

  if (reserva.estado === 'Cancelada') {
    return error('YA_CANCELADA', 'La reserva ya está cancelada.');
  }

  const reservaCancelada = await reservaRepository.cancelar(idReserva);

  return { exito: true, mensaje: 'Reserva cancelada correctamente.', reserva: reservaCancelada };
}

module.exports = {
  registrar,
  listarMisReservas,
  listarCalendario,
  cancelar
};
