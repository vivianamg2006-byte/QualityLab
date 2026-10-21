const conflictoReservaService = require('../src/services/conflictoReservaService');
const reservaRepository = require('../src/repositories/reservaRepository');

jest.mock('../src/repositories/reservaRepository');

const reservaExistente = {
  id: 1,
  laboratorioId: 1,
  fecha: '2026-10-25',
  horaInicio: '10:00',
  horaFin: '12:00',
  estado: 'Activa',
};

function nuevaReserva(horaInicio, horaFin) {
  return { laboratorioId: 1, fecha: '2026-10-25', horaInicio, horaFin };
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe('HU-6 - Detección de conflictos entre reservas', () => {
  test('C-P01 - No hay conflicto si el laboratorio no tiene reservas ese día', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([]);

    const resultado = await conflictoReservaService.verificar(nuevaReserva('10:00', '12:00'));

    expect(resultado.hayConflicto).toBe(false);
  });

  test('C-P02 - No hay conflicto si la nueva reserva termina cuando empieza la existente', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reservaExistente]);

    const resultado = await conflictoReservaService.verificar(nuevaReserva('08:00', '10:00'));

    expect(resultado.hayConflicto).toBe(false);
  });

  test('C-P03 - No hay conflicto si la nueva reserva empieza cuando termina la existente', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reservaExistente]);

    const resultado = await conflictoReservaService.verificar(nuevaReserva('12:00', '14:00'));

    expect(resultado.hayConflicto).toBe(false);
  });

  test('C-P04 - No hay conflicto con un horario totalmente distinto', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reservaExistente]);

    const resultado = await conflictoReservaService.verificar(nuevaReserva('15:00', '17:00'));

    expect(resultado.hayConflicto).toBe(false);
  });

  test('C-P05 - Consulta las reservas del mismo laboratorio y la misma fecha', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([]);

    await conflictoReservaService.verificar(nuevaReserva('10:00', '12:00'));

    expect(reservaRepository.buscarActivasPorLaboratorioYFecha).toHaveBeenCalledTimes(1);
    expect(reservaRepository.buscarActivasPorLaboratorioYFecha).toHaveBeenCalledWith(1, '2026-10-25');
  });

  test('C-N01 - Hay conflicto con exactamente el mismo horario', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reservaExistente]);

    const resultado = await conflictoReservaService.verificar(nuevaReserva('10:00', '12:00'));

    expect(resultado.hayConflicto).toBe(true);
    expect(resultado.reservaEnConflicto).toEqual(reservaExistente);
  });

  test.each([
    ['09:00', '11:00', 'traslape al inicio'],
    ['11:00', '13:00', 'traslape al final'],
    ['10:30', '11:30', 'dentro de la reserva existente'],
    ['09:00', '13:00', 'cubre toda la reserva existente'],
  ])('C-N02 - Hay conflicto de %s a %s (%s)', async (horaInicio, horaFin) => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reservaExistente]);

    const resultado = await conflictoReservaService.verificar(nuevaReserva(horaInicio, horaFin));

    expect(resultado.hayConflicto).toBe(true);
  });

  test('C-N03 - Detecta el conflicto aunque haya varias reservas ese día', async () => {
    const otraReserva = { ...reservaExistente, id: 2, horaInicio: '14:00', horaFin: '16:00' };
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reservaExistente, otraReserva]);

    const resultado = await conflictoReservaService.verificar(nuevaReserva('15:00', '17:00'));

    expect(resultado.hayConflicto).toBe(true);
    expect(resultado.reservaEnConflicto.id).toBe(2);
  });

  test('C-N04 - El mensaje indica el horario que ya está ocupado', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reservaExistente]);

    const resultado = await conflictoReservaService.verificar(nuevaReserva('11:00', '13:00'));

    expect(resultado.mensaje).toBe(
      'El laboratorio ya está reservado de 10:00 a 12:00 en esa fecha. Elija otro horario.'
    );
  });

  test('C-P06 - Trata como sin reservas si el repositorio no devuelve datos', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue(undefined);

    const resultado = await conflictoReservaService.verificar(nuevaReserva('10:00', '12:00'));

    expect(resultado.hayConflicto).toBe(false);
  });

  test('C-E01 - Propaga el error si la base de datos no está disponible', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockRejectedValue(
      new Error('Failed to connect to localhost:1433')
    );

    await expect(
      conflictoReservaService.verificar(nuevaReserva('10:00', '12:00'))
    ).rejects.toThrow('Failed to connect to localhost:1433');
  });
});
