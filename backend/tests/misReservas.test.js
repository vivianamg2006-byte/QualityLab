const http = require('node:http');
const reservaService = require('../src/services/reservaService');
const reservaController = require('../src/controllers/reservaController');
const reservaRepository = require('../src/repositories/reservaRepository');
const authService = require('../src/services/authService');
const app = require('../src/app');

// HU7 - Consultar mis reservas.
// Aislamiento de dependencias: el repositorio se simula, no se necesita SQL Server.
jest.mock('../src/repositories/reservaRepository');

const juan = { id: 2, usuario: 'juan', rol: 'Usuario' };

const reservasDeJuan = [
  { id: 1, laboratorioId: 1, laboratorio: 'Laboratorio de Redes', fecha: '2026-11-20', horaInicio: '08:00', horaFin: '10:00', estado: 'Activa', responsable: 'juan' },
  { id: 2, laboratorioId: 2, laboratorio: 'Laboratorio de Software', fecha: '2026-11-21', horaInicio: '13:00', horaFin: '15:00', estado: 'Cancelada', responsable: 'juan' },
];

function respuestaSimulada() {
  return { status: jest.fn().mockReturnThis(), json: jest.fn() };
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe('HU7 - Servicio: listar las reservas del usuario autenticado', () => {
  // PRUEBAS POSITIVAS

  test('P01 - Devuelve las reservas del usuario autenticado', async () => {
    // Arrange
    reservaRepository.buscarPorResponsable.mockResolvedValue(reservasDeJuan);

    // Act
    const resultado = await reservaService.listarMisReservas(juan);

    // Assert
    expect(resultado.exito).toBe(true);
    expect(resultado.reservas).toEqual(reservasDeJuan);
  });

  test('P02 - Filtra por el usuario del token y no por otro dato', async () => {
    reservaRepository.buscarPorResponsable.mockResolvedValue(reservasDeJuan);

    await reservaService.listarMisReservas(juan);

    expect(reservaRepository.buscarPorResponsable).toHaveBeenCalledTimes(1);
    expect(reservaRepository.buscarPorResponsable).toHaveBeenCalledWith('juan');
  });

  test('P03 - Incluye reservas activas y canceladas para poder distinguirlas', async () => {
    reservaRepository.buscarPorResponsable.mockResolvedValue(reservasDeJuan);

    const resultado = await reservaService.listarMisReservas(juan);

    expect(resultado.reservas.map((r) => r.estado)).toEqual(['Activa', 'Cancelada']);
  });

  test('P04 - Cada reserva trae laboratorio, fecha, hora inicial, hora final y estado', async () => {
    reservaRepository.buscarPorResponsable.mockResolvedValue(reservasDeJuan);

    const [primera] = (await reservaService.listarMisReservas(juan)).reservas;

    expect(primera).toEqual(
      expect.objectContaining({
        laboratorio: 'Laboratorio de Redes',
        fecha: '2026-11-20',
        horaInicio: '08:00',
        horaFin: '10:00',
        estado: 'Activa',
      })
    );
  });

  // PRUEBAS NEGATIVAS

  test('N01 - Un usuario sin reservas recibe una lista vacía (no un error)', async () => {
    reservaRepository.buscarPorResponsable.mockResolvedValue([]);

    const resultado = await reservaService.listarMisReservas(juan);

    expect(resultado.exito).toBe(true);
    expect(resultado.reservas).toEqual([]);
  });

  test('N02 - Si el repositorio no devuelve datos, responde una lista vacía', async () => {
    reservaRepository.buscarPorResponsable.mockResolvedValue(undefined);

    const resultado = await reservaService.listarMisReservas(juan);

    expect(resultado.exito).toBe(true);
    expect(resultado.reservas).toEqual([]);
  });

  test.each([
    ['sin usuario', undefined],
    ['usuario nulo', null],
    ['usuario sin nombre', { id: 2, rol: 'Usuario' }],
  ])('N03 - Rechaza la consulta %s (NO_AUTENTICADO)', async (_nombre, usuario) => {
    const resultado = await reservaService.listarMisReservas(usuario);

    expect(resultado.exito).toBe(false);
    expect(resultado.tipo).toBe('NO_AUTENTICADO');
    expect(reservaRepository.buscarPorResponsable).not.toHaveBeenCalled();
  });

  // PRUEBAS DE EXCEPCIÓN

  test('E01 - Propaga el error si falla la consulta a la base de datos', async () => {
    reservaRepository.buscarPorResponsable.mockRejectedValue(new Error('Fallo de conexión'));

    await expect(reservaService.listarMisReservas(juan)).rejects.toThrow('Fallo de conexión');
  });
});

describe('HU7 - Controlador: GET /api/reservas/mis-reservas', () => {
  test('C01 - Responde 200 con la lista de reservas del usuario', async () => {
    reservaRepository.buscarPorResponsable.mockResolvedValue(reservasDeJuan);
    const res = respuestaSimulada();

    await reservaController.listarMisReservas({ usuario: juan }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(reservasDeJuan);
  });

  test('C02 - Responde 200 con lista vacía si el usuario no tiene reservas', async () => {
    reservaRepository.buscarPorResponsable.mockResolvedValue([]);
    const res = respuestaSimulada();

    await reservaController.listarMisReservas({ usuario: juan }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith([]);
  });

  test('C03 - Responde 401 si no hay usuario autenticado', async () => {
    const res = respuestaSimulada();

    await reservaController.listarMisReservas({}, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      mensaje: 'Debe iniciar sesión para consultar sus reservas.',
    });
  });

  test('C04 - Responde 500 si falla la base de datos', async () => {
    reservaRepository.buscarPorResponsable.mockRejectedValue(new Error('Fallo de conexión'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = respuestaSimulada();

    await reservaController.listarMisReservas({ usuario: juan }, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Error al consultar sus reservas.' });
  });
});

describe('HU7 - Ruta protegida (HTTP, middleware requireAuth)', () => {
  let servidor;
  let url;

  beforeAll(async () => {
    servidor = http.createServer(app);
    await new Promise((resolver) => servidor.listen(0, resolver));
    url = `http://127.0.0.1:${servidor.address().port}/api/reservas/mis-reservas`;
  });

  afterAll(async () => {
    await new Promise((resolver) => servidor.close(resolver));
  });

  test('R01 - Sin token responde 401 y no consulta la base de datos', async () => {
    const respuesta = await fetch(url);

    expect(respuesta.status).toBe(401);
    expect(reservaRepository.buscarPorResponsable).not.toHaveBeenCalled();
  });

  test('R02 - Con un token inválido responde 401', async () => {
    const respuesta = await fetch(url, { headers: { Authorization: 'Bearer token-falso' } });

    expect(respuesta.status).toBe(401);
    expect(reservaRepository.buscarPorResponsable).not.toHaveBeenCalled();
  });

  test('R03 - Con token válido responde 200 y consulta solo las reservas de ese usuario', async () => {
    reservaRepository.buscarPorResponsable.mockResolvedValue(reservasDeJuan);
    const login = await authService.login('juan@utn.ac.cr', 'juan1234');

    const respuesta = await fetch(url, { headers: { Authorization: `Bearer ${login.token}` } });

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual(reservasDeJuan);
    expect(reservaRepository.buscarPorResponsable).toHaveBeenCalledWith('juan');
  });

  test('R04 - Ignora un usuario enviado por parámetro: siempre usa el del token', async () => {
    reservaRepository.buscarPorResponsable.mockResolvedValue([]);
    const login = await authService.login('juan@utn.ac.cr', 'juan1234');

    await fetch(`${url}?responsable=maria`, { headers: { Authorization: `Bearer ${login.token}` } });

    expect(reservaRepository.buscarPorResponsable).toHaveBeenCalledWith('juan');
  });
});
