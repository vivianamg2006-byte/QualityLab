const horarioService = require('../src/services/horarioValidacionService');
const horarioCompartido = require('../src/services/horarioService');

// HU5 - Validar horario de reserva.
// Horario permitido: 07:00 a 19:00, en intervalos de media hora.
// Módulo puro: se prueba de forma aislada, sin Express ni base de datos.

function fechaFutura(dias = 7) {
  const fecha = new Date();
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

function fechaPasada(dias = 7) {
  const fecha = new Date();
  fecha.setUTCDate(fecha.getUTCDate() - dias);
  return fecha.toISOString().slice(0, 10);
}

const HOY = fechaFutura(0);

describe('HU5 - Validación del horario de reserva', () => {
  // PRUEBAS POSITIVAS

  test('P01 - Acepta una reserva dentro del horario permitido', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaFutura(),
      horaInicio: '08:00',
      horaFin: '10:00',
    });

    expect(resultado.valido).toBe(true);
  });

  test('P02 - Acepta exactamente la duración máxima (4 horas)', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaFutura(),
      horaInicio: '08:00',
      horaFin: '12:00',
    });

    expect(resultado.valido).toBe(true);
  });

  test('P03 - Acepta una reserva de una hora con media hora de precisión', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: HOY,
      horaInicio: '08:30',
      horaFin: '09:30',
    });

    expect(resultado.valido).toBe(true);
  });

  test('P04 - Acepta una reserva que termina justo a la hora de cierre', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaFutura(),
      horaInicio: '18:00',
      horaFin: '19:00',
    });

    expect(resultado.valido).toBe(true);
  });

  test('P05 - Acepta una reserva que empieza justo a la hora de apertura (07:00)', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaFutura(),
      horaInicio: '07:00',
      horaFin: '08:00',
    });

    expect(resultado.valido).toBe(true);
  });

  // PRUEBAS NEGATIVAS

  test('N01 - Rechaza una fecha anterior a hoy', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaPasada(),
      horaInicio: '08:00',
      horaFin: '10:00',
    });

    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe(
      'No se pueden registrar reservas en fechas anteriores a la fecha actual.'
    );
  });

  test('N02 - Rechaza una hora de inicio antes de la apertura (06:30)', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaFutura(),
      horaInicio: '06:30',
      horaFin: '09:00',
    });

    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe(
      'El laboratorio solo puede reservarse entre las 07:00 y las 19:00.'
    );
  });

  test('N03 - Rechaza una hora de fin posterior al cierre (19:30)', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaFutura(),
      horaInicio: '18:30',
      horaFin: '19:30',
    });

    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe(
      'El laboratorio solo puede reservarse entre las 07:00 y las 19:00.'
    );
  });

  test('N06 - Rechaza una reserva que empieza un minuto antes de la apertura (06:59)', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaFutura(),
      horaInicio: '06:59',
      horaFin: '08:00',
    });

    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe(
      'El laboratorio solo puede reservarse entre las 07:00 y las 19:00.'
    );
  });

  test('N07 - Rechaza una reserva que termina un minuto después del cierre (19:01)', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaFutura(),
      horaInicio: '18:00',
      horaFin: '19:01',
    });

    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe(
      'El laboratorio solo puede reservarse entre las 07:00 y las 19:00.'
    );
  });

  test('N08 - Rechaza una reserva que empieza después del cierre (19:00 a 20:00)', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaFutura(),
      horaInicio: '19:00',
      horaFin: '20:00',
    });

    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe(
      'El laboratorio solo puede reservarse entre las 07:00 y las 19:00.'
    );
  });

  test('N04 - Rechaza una hora inicial que no es múltiplo de media hora (08:15)', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaFutura(),
      horaInicio: '08:15',
      horaFin: '09:00',
    });

    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toContain('intervalos de media hora');
  });

  test('N05 - Rechaza una duración mayor a 4 horas', () => {
    const resultado = horarioService.validarHorarioReserva({
      fecha: fechaFutura(),
      horaInicio: '08:00',
      horaFin: '12:30',
    });

    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe(
      'Una reserva no puede superar la duración máxima de 4 horas.'
    );
  });
});

describe('Horario compartido - horas disponibles', () => {
  test('La hora de apertura es 07:00 y la de cierre 19:00', () => {
    expect(horarioCompartido.HORA_APERTURA).toBe('07:00');
    expect(horarioCompartido.HORA_CIERRE).toBe('19:00');
  });

  test('Las horas iniciales van de 07:00 a 18:30 cada media hora', () => {
    const horas = horarioCompartido.horasInicioDisponibles();

    expect(horas[0]).toBe('07:00');
    expect(horas[1]).toBe('07:30');
    expect(horas[horas.length - 1]).toBe('18:30');
    expect(horas).toHaveLength(24);
  });

  test('Las horas finales van de 07:30 a 19:00 cada media hora', () => {
    const horas = horarioCompartido.horasFinDisponibles();

    expect(horas[0]).toBe('07:30');
    expect(horas[horas.length - 1]).toBe('19:00');
    expect(horas).toHaveLength(24);
  });
});