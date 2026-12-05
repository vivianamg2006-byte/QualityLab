const reservaService = require('../src/services/reservaService');
const reservaController = require('../src/controllers/reservaController');
const laboratorioRepository = require('../src/repositories/laboratorioRepository');
const reservaRepository = require('../src/repositories/reservaRepository');

jest.mock('../src/repositories/laboratorioRepository');
jest.mock('../src/repositories/reservaRepository');

const usuario = { id: 2, usuario: 'juan', rol: 'Usuario' };
const laboratorio = { id: 1, nombre: 'Laboratorio de Redes', estado: 'Habilitado' };
const MENSAJE = 'El laboratorio ya está reservado de 10:00 a 12:00 en esa fecha. Elija otro horario.';

function fechaFutura() {
  const fecha = new Date();
  fecha.setUTCDate(fecha.getUTCDate() + 7);
  return fecha.toISOString().slice(0, 10);
}

function reservaExistente(fecha) {
  return { id: 1, laboratorioId: 1, fecha, horaInicio: '10:00', horaFin: '12:00', estado: 'Activa' };
}

beforeEach(() => {
  jest.resetAllMocks();
  reservaRepository.conBloqueoReserva.mockImplementation((_laboratorioId, _fecha, tarea) => tarea());
});

describe('HU-6 - Conflictos al registrar una reserva', () => {
  test('C-I01 - No registra la reserva si el horario se traslapa', async () => {
    const fecha = fechaFutura();
    laboratorioRepository.buscarPorId.mockResolvedValue(laboratorio);
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reservaExistente(fecha)]);

    const resultado = await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '11:00', horaFin: '13:00' },
      usuario
    );

    expect(resultado.exito).toBe(false);
    expect(resultado.tipo).toBe('CONFLICTO');
    expect(resultado.mensaje).toBe(MENSAJE);
    expect(reservaRepository.crear).not.toHaveBeenCalled();
  });

  test('C-I02 - Registra la reserva si el horario es contiguo', async () => {
    const fecha = fechaFutura();
    laboratorioRepository.buscarPorId.mockResolvedValue(laboratorio);
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reservaExistente(fecha)]);
    reservaRepository.crear.mockResolvedValue({ id: 20, laboratorioId: 1, fecha, horaInicio: '12:00', horaFin: '14:00', estado: 'Activa' });

    const resultado = await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '12:00', horaFin: '14:00' },
      usuario
    );

    expect(resultado.exito).toBe(true);
    expect(reservaRepository.crear).toHaveBeenCalledTimes(1);
  });

  test('C-I03 - El controlador responde 409 con el mensaje de conflicto', async () => {
    const fecha = fechaFutura();
    laboratorioRepository.buscarPorId.mockResolvedValue(laboratorio);
    reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([reservaExistente(fecha)]);
    const req = { body: { laboratorioId: 1, fecha, horaInicio: '10:00', horaFin: '12:00' }, usuario };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await reservaController.registrar(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ mensaje: MENSAJE });
  });
});
