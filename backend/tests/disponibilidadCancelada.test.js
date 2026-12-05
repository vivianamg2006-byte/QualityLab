const conflictoReservaService = require('../src/services/conflictoReservaService');
const reservaService = require('../src/services/reservaService');
const laboratorioRepository = require('../src/repositories/laboratorioRepository');
const reservaRepository = require('../src/repositories/reservaRepository');

jest.mock('../src/repositories/laboratorioRepository');
jest.mock('../src/repositories/reservaRepository');

const usuarioMaria = { id: 3, usuario: 'maria', rol: 'Usuario' };
const laboratorio = { id: 1, nombre: 'Laboratorio de Redes', estado: 'Habilitado' };

function fechaFutura() {
  const fecha = new Date();
  fecha.setUTCDate(fecha.getUTCDate() + 7);
  return fecha.toISOString().slice(0, 10);
}

function reserva(horaInicio, horaFin, estado) {
  return { id: 1, laboratorioId: 1, fecha: fechaFutura(), horaInicio, horaFin, estado };
}

beforeEach(() => {
  jest.resetAllMocks();
  reservaRepository.conBloqueoReserva.mockImplementation((_laboratorioId, _fecha, tarea) => tarea());
});

describe('HU-8 / HU-6 - Una reserva cancelada no bloquea el horario', () => {
  test('D-P01 - Una reserva cancelada en el mismo horario no genera conflicto', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reserva('10:00', '12:00', 'Cancelada')]);

    const resultado = await conflictoReservaService.verificar({
      laboratorioId: 1, fecha: fechaFutura(), horaInicio: '10:00', horaFin: '12:00',
    });

    expect(resultado.hayConflicto).toBe(false);
  });

  test('D-P02 - El estado cancelada se reconoce sin importar mayúsculas', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reserva('10:00', '12:00', 'cancelada')]);

    const resultado = await conflictoReservaService.verificar({
      laboratorioId: 1, fecha: fechaFutura(), horaInicio: '11:00', horaFin: '13:00',
    });

    expect(resultado.hayConflicto).toBe(false);
  });

  test('D-N01 - Con una cancelada y una activa, el conflicto se informa con la activa', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([
      reserva('09:00', '11:00', 'Cancelada'),
      reserva('10:00', '12:00', 'Activa'),
    ]);

    const resultado = await conflictoReservaService.verificar({
      laboratorioId: 1, fecha: fechaFutura(), horaInicio: '10:30', horaFin: '11:30',
    });

    expect(resultado.hayConflicto).toBe(true);
    expect(resultado.mensaje).toBe(
      'El laboratorio ya está reservado de 10:00 a 12:00 en esa fecha. Elija otro horario.'
    );
  });

  test('D-N02 - Una reserva sin estado se trata como activa y sí genera conflicto', async () => {
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reserva('10:00', '12:00', undefined)]);

    const resultado = await conflictoReservaService.verificar({
      laboratorioId: 1, fecha: fechaFutura(), horaInicio: '10:00', horaFin: '12:00',
    });

    expect(resultado.hayConflicto).toBe(true);
  });

  test('D-I01 - Otro usuario puede registrar el horario de una reserva cancelada', async () => {
    const fecha = fechaFutura();
    laboratorioRepository.buscarPorId.mockResolvedValue(laboratorio);
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reserva('10:00', '12:00', 'Cancelada')]);
    reservaRepository.crear.mockResolvedValue({
      id: 30, laboratorioId: 1, fecha, horaInicio: '10:00', horaFin: '12:00', estado: 'Activa', responsable: 'maria',
    });

    const resultado = await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '10:00', horaFin: '12:00' },
      usuarioMaria
    );

    expect(resultado.exito).toBe(true);
    expect(reservaRepository.crear).toHaveBeenCalledTimes(1);
  });
});
