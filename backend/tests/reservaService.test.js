const reservaService = require('../src/services/reservaService');
const laboratorioRepository = require('../src/repositories/laboratorioRepository');
const reservaRepository = require('../src/repositories/reservaRepository');

// Aislamiento de dependencias (no se necesita SQL Server para estas pruebas)
jest.mock('../src/repositories/laboratorioRepository');
jest.mock('../src/repositories/reservaRepository');

const usuario = { id: 2, usuario: 'juan', rol: 'Usuario' };

const laboratorioHabilitado = {
  id: 1,
  nombre: 'Laboratorio de Redes',
  ubicacion: 'Edificio A, piso 1',
  capacidad: 20,
  estado: 'Habilitado',
};

const laboratorioFuera = { ...laboratorioHabilitado, id: 3, estado: 'Fuera de servicio' };

function fechaFutura() {
  const fecha = new Date();
  fecha.setUTCDate(fecha.getUTCDate() + 7);
  return fecha.toISOString().slice(0, 10);
}

const datosValidos = {
  laboratorioId: 1,
  fecha: fechaFutura(),
  horaInicio: '08:00',
  horaFin: '10:00',
};

beforeEach(() => {
  jest.resetAllMocks();
  reservaRepository.conBloqueoReserva.mockImplementation((_laboratorioId, _fecha, tarea) => tarea());
});

describe('HU4 - Servicio de registro de reservas', () => {
  // PRUEBAS POSITIVAS

  test('P01 - Registra una reserva con datos válidos', async () => {
    // Arrange
    laboratorioRepository.buscarPorId.mockResolvedValue(laboratorioHabilitado);
    reservaRepository.crear.mockResolvedValue({ id: 10, ...datosValidos, estado: 'Activa', responsable: 'juan' });

    // Act
    const resultado = await reservaService.registrar(datosValidos, usuario);

    // Assert
    expect(resultado.exito).toBe(true);
    expect(resultado.mensaje).toBe('Reserva registrada correctamente.');
    expect(resultado.reserva.id).toBe(10);
    expect(resultado.reserva.laboratorio).toBe('Laboratorio de Redes');
    expect(reservaRepository.crear).toHaveBeenCalledTimes(1);
  });

  test('P02 - El responsable es el usuario autenticado', async () => {
    // Arrange
    laboratorioRepository.buscarPorId.mockResolvedValue(laboratorioHabilitado);
    reservaRepository.crear.mockResolvedValue({ id: 11, estado: 'Activa', responsable: 'juan' });

    // Act
    await reservaService.registrar(datosValidos, usuario);

    // Assert
    expect(reservaRepository.crear).toHaveBeenCalledWith(
      expect.objectContaining({ responsable: 'juan' })
    );
  });

  test('P03 - Ignora un "responsable" enviado en el cuerpo de la petición', async () => {
    // Arrange
    laboratorioRepository.buscarPorId.mockResolvedValue(laboratorioHabilitado);
    reservaRepository.crear.mockResolvedValue({ id: 12, estado: 'Activa', responsable: 'juan' });

    // Act
    await reservaService.registrar({ ...datosValidos, responsable: 'admin' }, usuario);

    // Assert
    expect(reservaRepository.crear).toHaveBeenCalledWith(
      expect.objectContaining({ responsable: 'juan' })
    );
  });

  // PRUEBAS NEGATIVAS

  test.each([
    ['laboratorio', { laboratorioId: '' }],
    ['fecha', { fecha: '' }],
    ['hora de inicio', { horaInicio: '' }],
    ['hora de finalización', { horaFin: '' }],
  ])('N01 - Rechaza si falta el campo obligatorio: %s', async (_nombre, cambio) => {
    // Arrange
    const datos = { ...datosValidos, ...cambio };

    // Act
    const resultado = await reservaService.registrar(datos, usuario);

    // Assert
    expect(resultado.exito).toBe(false);
    expect(resultado.tipo).toBe('VALIDACION');
    expect(reservaRepository.crear).not.toHaveBeenCalled();
  });

  test('N02 - Rechaza si el cuerpo viene vacío', async () => {
    const resultado = await reservaService.registrar(undefined, usuario);

    expect(resultado.exito).toBe(false);
    expect(resultado.tipo).toBe('VALIDACION');
  });

  test('N03 - Rechaza si la hora final es menor que la inicial', async () => {
    const resultado = await reservaService.registrar(
      { ...datosValidos, horaInicio: '12:00', horaFin: '10:00' },
      usuario
    );

    expect(resultado.exito).toBe(false);
    expect(resultado.mensaje).toBe('La hora final debe ser posterior a la hora inicial.');
    expect(reservaRepository.crear).not.toHaveBeenCalled();
  });

  test('N04 - Rechaza si la hora final es igual a la inicial', async () => {
    const resultado = await reservaService.registrar(
      { ...datosValidos, horaInicio: '10:00', horaFin: '10:00' },
      usuario
    );

    expect(resultado.exito).toBe(false);
    expect(resultado.tipo).toBe('VALIDACION');
    expect(reservaRepository.crear).not.toHaveBeenCalled();
  });

  test.each([
    ['fecha inexistente', { fecha: '2026-02-31' }],
    ['fecha con formato incorrecto', { fecha: '20/10/2026' }],
    ['hora con formato incorrecto', { horaInicio: '8am' }],
    ['hora fuera de rango', { horaFin: '25:00' }],
  ])('N05 - Rechaza formato inválido: %s', async (_nombre, cambio) => {
    const resultado = await reservaService.registrar({ ...datosValidos, ...cambio }, usuario);

    expect(resultado.exito).toBe(false);
    expect(resultado.tipo).toBe('VALIDACION');
    expect(reservaRepository.crear).not.toHaveBeenCalled();
  });

  test('N06 - Rechaza si el laboratorio no existe', async () => {
    laboratorioRepository.buscarPorId.mockResolvedValue(undefined);

    const resultado = await reservaService.registrar({ ...datosValidos, laboratorioId: 99 }, usuario);

    expect(resultado.exito).toBe(false);
    expect(resultado.tipo).toBe('NO_ENCONTRADO');
    expect(reservaRepository.crear).not.toHaveBeenCalled();
  });

  test('N07 - Rechaza si el laboratorio está fuera de servicio', async () => {
    laboratorioRepository.buscarPorId.mockResolvedValue(laboratorioFuera);

    const resultado = await reservaService.registrar({ ...datosValidos, laboratorioId: 3 }, usuario);

    expect(resultado.exito).toBe(false);
    expect(resultado.tipo).toBe('FUERA_DE_SERVICIO');
    expect(reservaRepository.crear).not.toHaveBeenCalled();
  });

  test('N08 - Rechaza si no hay usuario autenticado', async () => {
    const resultado = await reservaService.registrar(datosValidos, undefined);

    expect(resultado.exito).toBe(false);
    expect(resultado.tipo).toBe('NO_AUTENTICADO');
    expect(reservaRepository.crear).not.toHaveBeenCalled();
  });

  // PRUEBAS DE EXCEPCIÓN

  test('E01 - Propaga el error si falla la consulta del laboratorio', async () => {
    laboratorioRepository.buscarPorId.mockRejectedValue(new Error('Fallo de conexión'));

    await expect(reservaService.registrar(datosValidos, usuario)).rejects.toThrow('Fallo de conexión');
  });

  test('E02 - Propaga el error si falla el INSERT de la reserva', async () => {
    laboratorioRepository.buscarPorId.mockResolvedValue(laboratorioHabilitado);
    reservaRepository.crear.mockRejectedValue(new Error('Fallo al insertar'));

    await expect(reservaService.registrar(datosValidos, usuario)).rejects.toThrow('Fallo al insertar');
  });
});
