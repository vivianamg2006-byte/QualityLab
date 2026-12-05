const http = require('node:http');
const reservaService = require('../src/services/reservaService');
const reservaController = require('../src/controllers/reservaController');
const reservaRepository = require('../src/repositories/reservaRepository');
const authService = require('../src/services/authService');
const app = require('../src/app');

// Calendario de reservas - GET /api/reservas.
// El calendario debe mostrar la ocupación real de todos los usuarios, leyendo
// las reservas activas de SQL Server y sin mezclarlas con "Mis reservas".
jest.mock('../src/repositories/reservaRepository');

const juan = { id: 2, usuario: 'juan', rol: 'Usuario' };

const reservasActivas = [
  {
    id: 1,
    laboratorioId: 1,
    laboratorio: 'Laboratorio de Redes',
    fecha: '2026-11-20',
    horaInicio: '08:00',
    horaFin: '10:00',
    estado: 'Activa',
    responsable: 'juan',
  },
  {
    id: 2,
    laboratorioId: 2,
    laboratorio: 'Laboratorio de Software',
    fecha: '2026-11-20',
    horaInicio: '13:00',
    horaFin: '15:00',
    estado: 'Activa',
    responsable: 'maria',
  },
];

function respuestaSimulada() {
  return { status: jest.fn().mockReturnThis(), json: jest.fn() };
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe('Calendario - Servicio: listar las reservas activas', () => {
  // PRUEBAS POSITIVAS

  test('P01 - Devuelve las reservas activas de todos los usuarios', async () => {
    reservaRepository.listarActivas.mockResolvedValue(reservasActivas);

    const resultado = await reservaService.listarCalendario(juan);

    expect(resultado.exito).toBe(true);
    expect(resultado.reservas).toEqual(reservasActivas);
    expect(resultado.reservas.map((r) => r.responsable)).toEqual(['juan', 'maria']);
  });

  test('P02 - Usa la consulta de calendario y no la de "Mis reservas"', async () => {
    reservaRepository.listarActivas.mockResolvedValue(reservasActivas);

    await reservaService.listarCalendario(juan);

    expect(reservaRepository.listarActivas).toHaveBeenCalledTimes(1);
    expect(reservaRepository.buscarPorResponsable).not.toHaveBeenCalled();
  });

  // PRUEBAS NEGATIVAS

  test('N01 - Si no hay reservas activas devuelve una lista vacía', async () => {
    reservaRepository.listarActivas.mockResolvedValue([]);

    const resultado = await reservaService.listarCalendario(juan);

    expect(resultado.exito).toBe(true);
    expect(resultado.reservas).toEqual([]);
  });

  test('N02 - Si el repositorio no devuelve datos, responde una lista vacía', async () => {
    reservaRepository.listarActivas.mockResolvedValue(undefined);

    const resultado = await reservaService.listarCalendario(juan);

    expect(resultado.exito).toBe(true);
    expect(resultado.reservas).toEqual([]);
  });

  test.each([
    ['sin usuario', undefined],
    ['usuario nulo', null],
    ['usuario sin nombre', { id: 2, rol: 'Usuario' }],
  ])('N03 - Rechaza la consulta %s (NO_AUTENTICADO)', async (_nombre, usuario) => {
    const resultado = await reservaService.listarCalendario(usuario);

    expect(resultado.exito).toBe(false);
    expect(resultado.tipo).toBe('NO_AUTENTICADO');
    expect(reservaRepository.listarActivas).not.toHaveBeenCalled();
  });

  // PRUEBAS DE EXCEPCIÓN

  test('E01 - Propaga el error si falla la consulta a la base de datos', async () => {
    reservaRepository.listarActivas.mockRejectedValue(new Error('Fallo de conexión'));

    await expect(reservaService.listarCalendario(juan)).rejects.toThrow('Fallo de conexión');
  });
});

describe('Calendario - Controlador: GET /api/reservas', () => {
  test('C01 - Responde 200 con las reservas activas', async () => {
    reservaRepository.listarActivas.mockResolvedValue(reservasActivas);
    const res = respuestaSimulada();

    await reservaController.listarCalendario({ usuario: juan }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(reservasActivas);
  });

  test('C02 - Responde 401 si no hay usuario autenticado', async () => {
    const res = respuestaSimulada();

    await reservaController.listarCalendario({}, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      mensaje: 'Debe iniciar sesión para consultar el calendario.',
    });
  });

  test('C03 - Responde 500 si falla la base de datos', async () => {
    reservaRepository.listarActivas.mockRejectedValue(new Error('Fallo de conexión'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = respuestaSimulada();

    await reservaController.listarCalendario({ usuario: juan }, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      mensaje: 'Error al consultar el calendario de reservas.',
    });
  });
});

describe('Calendario - Ruta protegida: GET /api/reservas', () => {
  let servidor;
  let url;

  beforeAll(async () => {
    servidor = http.createServer(app);
    await new Promise((resolver) => servidor.listen(0, resolver));
    url = `http://127.0.0.1:${servidor.address().port}/api/reservas`;
  });

  afterAll(async () => {
    await new Promise((resolver) => servidor.close(resolver));
  });

  test('R01 - Sin token responde 401 y no consulta la base de datos', async () => {
    const respuesta = await fetch(url);

    expect(respuesta.status).toBe(401);
    expect(reservaRepository.listarActivas).not.toHaveBeenCalled();
  });

  test('R02 - Con token válido responde 200 y consulta las reservas activas', async () => {
    reservaRepository.listarActivas.mockResolvedValue(reservasActivas);
    const login = await authService.login('juan@utn.ac.cr', 'juan1234');

    const respuesta = await fetch(url, {
      headers: { Authorization: `Bearer ${login.token}` },
    });

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual(reservasActivas);
    expect(reservaRepository.listarActivas).toHaveBeenCalledTimes(1);
  });
});
