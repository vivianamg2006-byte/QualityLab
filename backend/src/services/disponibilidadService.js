const laboratorioRepository = require('../repositories/laboratorioRepository');
const reservaRepository = require('../repositories/reservaRepository');

// Reglas de negocio de HU3 - Consultar disponibilidad de un laboratorio.
// Ahora es asíncrona porque los repositorios consultan SQL Server.

function aMinutos(hora) {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

function seSuperponen(inicioA, finA, inicioB, finB) {
  return inicioA < finB && inicioB < finA;
}

async function consultar(laboratorioId, fecha, horaInicio, horaFin) {
  const laboratorio = await laboratorioRepository.buscarPorId(laboratorioId);

  if (!laboratorio) {
    return { exito: false, mensaje: 'Laboratorio no encontrado.' };
  }

  if (!fecha || !horaInicio || !horaFin) {
    return {
      exito: false,
      mensaje: 'Debe indicar fecha, hora inicial y hora final.',
    };
  }

  if (aMinutos(horaFin) <= aMinutos(horaInicio)) {
    return {
      exito: false,
      mensaje: 'La hora final debe ser mayor que la hora inicial.',
    };
  }

  const reservasActivas = await reservaRepository.buscarActivasPorLaboratorioYFecha(
    laboratorioId,
    fecha
  );

  const haySolape = reservasActivas.some((r) =>
    seSuperponen(
      aMinutos(horaInicio),
      aMinutos(horaFin),
      aMinutos(r.horaInicio),
      aMinutos(r.horaFin)
    )
  );

  return {
    exito: true,
    disponible: !haySolape,
    laboratorio: {
      id: laboratorio.id,
      nombre: laboratorio.nombre,
    },
    fecha,
    horaInicio,
    horaFin,
  };
}

module.exports = {
  consultar,
};