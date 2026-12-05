const reservaRepository = require('../repositories/reservaRepository');

function aMinutos(hora) {
  const [horas, minutos] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}

function seTraslapan(inicioA, finA, inicioB, finB) {
  return inicioA < finB && inicioB < finA;
}

function estaCancelada(reserva) {
  return String(reserva.estado || '').trim().toLowerCase() === 'cancelada';
}

async function verificar({ laboratorioId, fecha, horaInicio, horaFin }, crearRequest) {
  const reservas =
    (crearRequest
      ? await reservaRepository.buscarActivasPorLaboratorioYFecha(laboratorioId, fecha, crearRequest)
      : await reservaRepository.buscarActivasPorLaboratorioYFecha(laboratorioId, fecha)) || [];

  const inicio = aMinutos(horaInicio);
  const fin = aMinutos(horaFin);

  const reservaEnConflicto = reservas.find(
    (r) => !estaCancelada(r) && seTraslapan(inicio, fin, aMinutos(r.horaInicio), aMinutos(r.horaFin))
  );

  if (reservaEnConflicto) {
    return {
      hayConflicto: true,
      mensaje: `El laboratorio ya está reservado de ${reservaEnConflicto.horaInicio} a ${reservaEnConflicto.horaFin} en esa fecha. Elija otro horario.`,
      reservaEnConflicto,
    };
  }

  return { hayConflicto: false };
}

module.exports = {
  verificar,
};
