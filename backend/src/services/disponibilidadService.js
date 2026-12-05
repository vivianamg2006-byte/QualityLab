const laboratorioRepository = require('../repositories/laboratorioRepository');
const reservaRepository = require('../repositories/reservaRepository');
const { DURACION_MAXIMA_MINUTOS } = require('./horarioService');

// Reglas de negocio de HU3 - Consultar disponibilidad de un laboratorio.
// Ahora es asíncrona porque los repositorios consultan SQL Server.

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function aMinutos(hora) {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

function seSuperponen(inicioA, finA, inicioB, finB) {
  return inicioA < finB && inicioB < finA;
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

  if (
    !fechaValida(fecha) ||
    !FORMATO_HORA.test(horaInicio) ||
    !FORMATO_HORA.test(horaFin)
  ) {
    return {
      exito: false,
      mensaje: 'La fecha (AAAA-MM-DD) o las horas (HH:MM) tienen un formato inválido.',
    };
  }

  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Costa_Rica' }).format(new Date());
  if (fecha < hoy) {
    return { exito: false, mensaje: 'No se puede consultar disponibilidad para fechas anteriores a hoy.' };
  }

  if (aMinutos(horaFin) <= aMinutos(horaInicio)) {
    return {
      exito: false,
      mensaje: 'La hora final debe ser mayor que la hora inicial.',
    };
  }

  // HU5: la consulta de disponibilidad usa la misma duración máxima que la
  // reserva, para no ofrecer como "Disponible" un horario que luego se rechaza.
  if (aMinutos(horaFin) - aMinutos(horaInicio) > DURACION_MAXIMA_MINUTOS) {
    return {
      exito: false,
      mensaje: 'Una reserva no puede superar la duración máxima de 4 horas.',
    };
  }

  const infoLaboratorio = { id: laboratorio.id, nombre: laboratorio.nombre };

  // Un laboratorio fuera de servicio nunca está disponible, sin importar las reservas.
  if (laboratorio.estado !== 'Habilitado') {
    return {
      exito: true,
      disponible: false,
      motivo: 'FUERA_DE_SERVICIO',
      laboratorio: infoLaboratorio,
      fecha,
      horaInicio,
      horaFin,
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
    laboratorio: infoLaboratorio,
    fecha,
    horaInicio,
    horaFin,
  };
}

module.exports = {
  consultar,
};
