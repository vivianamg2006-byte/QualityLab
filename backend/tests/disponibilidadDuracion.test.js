const disponibilidadService = require('../src/services/disponibilidadService');
const laboratorioRepository = require('../src/repositories/laboratorioRepository');
const reservaRepository = require('../src/repositories/reservaRepository');

// HU5: la consulta de disponibilidad no debe aceptar horarios de más de 4 horas.
// Se usa la misma duración máxima que la reserva para no mostrar como disponible
// un horario que luego sería rechazado.
jest.mock('../src/repositories/laboratorioRepository');
jest.mock('../src/repositories/reservaRepository');

const laboratorio = {
  id: 1,
  nombre: 'Laboratorio de Redes',
  ubicacion: 'Edificio A, piso 1',
  capacidad: 20,
  estado: 'Habilitado',
};

function fechaFutura() {
  const fecha = new Date();
  fecha.setUTCDate(fecha.getUTCDate() + 7);
  return fecha.toISOString().slice(0, 10);
}

beforeEach(() => {
  jest.resetAllMocks();
  laboratorioRepository.buscarPorId.mockResolvedValue(laboratorio);
  reservaRepository.buscarActivasPorLaboratorioYFecha.mockResolvedValue([]);
});

describe('HU5 - Duración máxima al consultar disponibilidad', () => {
  test('P01 - Acepta un horario de exactamente 4 horas', async () => {
    const fecha = fechaFutura();

    const resultado = await disponibilidadService.consultar(
      1,
      fecha,
      '08:00',
      '12:00'
    );

    expect(resultado.exito).toBe(true);
    expect(resultado.disponible).toBe(true);
    expect(reservaRepository.buscarActivasPorLaboratorioYFecha).toHaveBeenCalledWith(1, fecha);
  });

  test('N01 - Rechaza un horario de más de 4 horas', async () => {
    const resultado = await disponibilidadService.consultar(
      1,
      fechaFutura(),
      '08:00',
      '12:30'
    );

    expect(resultado.exito).toBe(false);
    expect(resultado.mensaje).toBe(
      'Una reserva no puede superar la duración máxima de 4 horas.'
    );
    expect(reservaRepository.buscarActivasPorLaboratorioYFecha).not.toHaveBeenCalled();
  });

  test.each([
    ['08:00', '13:00'],
    ['07:00', '19:00'],
    ['10:00', '14:30'],
  ])('N02 - Rechaza el horario %s a %s por superar las 4 horas', async (horaInicio, horaFin) => {
    const resultado = await disponibilidadService.consultar(
      1,
      fechaFutura(),
      horaInicio,
      horaFin
    );

    expect(resultado.exito).toBe(false);
    expect(resultado.mensaje).toBe(
      'Una reserva no puede superar la duración máxima de 4 horas.'
    );
    expect(reservaRepository.buscarActivasPorLaboratorioYFecha).not.toHaveBeenCalled();
  });
});
