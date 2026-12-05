const http = require('node:http');
const laboratorioService = require('../src/services/laboratorioService');
const laboratorioController = require('../src/controllers/laboratorioController');
const laboratorioRepository = require('../src/repositories/laboratorioRepository');
const authService = require('../src/services/authService');
const app = require('../src/app');

// HU9 - Cambiar el estado de un laboratorio (Habilitado / Fuera de servicio).
// Se simula el repositorio para probar las reglas sin SQL Server.
jest.mock('../src/repositories/laboratorioRepository');

const REDES = {
  id: 1,
  nombre: 'Laboratorio de Redes',
  ubicacion: 'Edificio A, piso 1',
  capacidad: 20,
  estado: 'Habilitado',
};

function respuestaSimulada() {
  return { status: jest.fn().mockReturnThis(), json: jest.fn() };
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe('HU9 - Servicio: actualizar el estado del laboratorio', () => {
  // PRUEBAS POSITIVAS

  test('P01 - Marca un laboratorio como fuera de servicio', async () => {
    // Arrange
    laboratorioRepository.buscarPorId.mockResolvedValue(REDES);
    laboratorioRepository.actualizarEstado.mockResolvedValue({
      ...REDES,
      estado: 'Fuera de servicio',
    });

    // Act
    const resultado = await laboratorioService.actualizarEstado(1, 'Fuera de servicio');

    // Assert
    expect(resultado.exito).toBe(true);
    expect(resultado.mensaje).toBe('Laboratorio marcado como fuera de servicio.');
    expect(resultado.laboratorio.estado).toBe('Fuera de servicio');
    expect(laboratorioRepository.actualizarEstado).toHaveBeenCalledWith(1, 'Fuera de servicio');
  });

  test('P02 - Vuelve a habilitar un laboratorio', async () => {
    // Arrange
    laboratorioRepository.buscarPorId.mockResolvedValue({
      ...REDES,
      estado: 'Fuera de servicio',
    });
    laboratorioRepository.actualizarEstado.mockResolvedValue(REDES);

    // Act
    const resultado = await laboratorioService.actualizarEstado('1', 'Habilitado');

    // Assert
    expect(resultado.exito).toBe(true);
    expect(resultado.mensaje).toBe('Laboratorio habilitado correctamente.');
    expect(resultado.laboratorio.estado).toBe('Habilitado');
    expect(laboratorioRepository.actualizarEstado).toHaveBeenCalledWith(1, 'Habilitado');
  });

  // PRUEBAS NEGATIVAS

  test.each(['abc', '0', '-2', '1.5', undefined, null])(
    'N01 - Rechaza un identificador inválido (%s)',
    async (id) => {
      const resultado = await laboratorioService.actualizarEstado(id, 'Habilitado');

      expect(resultado.exito).toBe(false);
      expect(resultado.tipo).toBe('VALIDACION');
      expect(laboratorioRepository.buscarPorId).not.toHaveBeenCalled();
      expect(laboratorioRepository.actualizarEstado).not.toHaveBeenCalled();
    }
  );

  test.each(['', 'Disponible', 'habilitado', undefined, null])(
    'N02 - Rechaza un estado no permitido (%s)',
    async (estado) => {
      const resultado = await laboratorioService.actualizarEstado(1, estado);

      expect(resultado.exito).toBe(false);
      expect(resultado.tipo).toBe('VALIDACION');
      expect(resultado.mensaje).toBe(
        'El estado debe ser "Habilitado" o "Fuera de servicio".'
      );
      expect(laboratorioRepository.actualizarEstado).not.toHaveBeenCalled();
    }
  );

  test('N03 - Rechaza un laboratorio inexistente', async () => {
    laboratorioRepository.buscarPorId.mockResolvedValue(undefined);

    const resultado = await laboratorioService.actualizarEstado(99, 'Habilitado');

    expect(resultado.exito).toBe(false);
    expect(resultado.tipo).toBe('NO_ENCONTRADO');
    expect(resultado.mensaje).toBe('Laboratorio no encontrado.');
    expect(laboratorioRepository.actualizarEstado).not.toHaveBeenCalled();
  });

  // PRUEBAS DE EXCEPCIÓN

  test('E01 - Propaga el error si falla la actualización en la base de datos', async () => {
    laboratorioRepository.buscarPorId.mockResolvedValue(REDES);
    laboratorioRepository.actualizarEstado.mockRejectedValue(
      new Error('SQL Server no disponible')
    );

    await expect(
      laboratorioService.actualizarEstado(1, 'Fuera de servicio')
    ).rejects.toThrow('SQL Server no disponible');
  });
});

describe('HU9 - Controlador: PATCH /api/laboratorios/:id/estado', () => {
  test('C01 - Responde 200 con el laboratorio actualizado', async () => {
    laboratorioRepository.buscarPorId.mockResolvedValue(REDES);
    laboratorioRepository.actualizarEstado.mockResolvedValue({
      ...REDES,
      estado: 'Fuera de servicio',
    });
    const res = respuestaSimulada();

    await laboratorioController.actualizarEstado(
      { params: { id: '1' }, body: { estado: 'Fuera de servicio' } },
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      mensaje: 'Laboratorio marcado como fuera de servicio.',
      laboratorio: { ...REDES, estado: 'Fuera de servicio' },
    });
  });

  test('C02 - Responde 400 si el estado es inválido', async () => {
    const res = respuestaSimulada();

    await laboratorioController.actualizarEstado(
      { params: { id: '1' }, body: { estado: 'Mantenimiento' } },
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      mensaje: 'El estado debe ser "Habilitado" o "Fuera de servicio".',
    });
  });

  test('C03 - Responde 404 si el laboratorio no existe', async () => {
    laboratorioRepository.buscarPorId.mockResolvedValue(undefined);
    const res = respuestaSimulada();

    await laboratorioController.actualizarEstado(
      { params: { id: '99' }, body: { estado: 'Habilitado' } },
      res
    );

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Laboratorio no encontrado.' });
  });

  test('C04 - Responde 500 si falla la base de datos', async () => {
    laboratorioRepository.buscarPorId.mockRejectedValue(new Error('Fallo de conexión'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = respuestaSimulada();

    await laboratorioController.actualizarEstado(
      { params: { id: '1' }, body: { estado: 'Habilitado' } },
      res
    );

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      mensaje: 'Error al actualizar el estado del laboratorio.',
    });
  });
});

describe('HU9 - Ruta protegida: solo Administrador cambia el estado', () => {
  let servidor;
  let url;

  beforeAll(async () => {
    servidor = http.createServer(app);
    await new Promise((resolver) => servidor.listen(0, resolver));
    url = `http://127.0.0.1:${servidor.address().port}/api/laboratorios/1/estado`;
  });

  afterAll(async () => {
    await new Promise((resolver) => servidor.close(resolver));
  });

  function cambiarEstado(token, estado) {
    return fetch(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ estado }),
    });
  }

  test('R01 - Sin token responde 401 y no modifica el laboratorio', async () => {
    const respuesta = await cambiarEstado(undefined, 'Fuera de servicio');

    expect(respuesta.status).toBe(401);
    expect(laboratorioRepository.actualizarEstado).not.toHaveBeenCalled();
  });

  test('R02 - Un usuario con rol Usuario recibe 403 y no modifica el laboratorio', async () => {
    const login = await authService.login('juan@utn.ac.cr', 'juan1234');

    const respuesta = await cambiarEstado(login.token, 'Fuera de servicio');

    expect(respuesta.status).toBe(403);
    expect(laboratorioRepository.actualizarEstado).not.toHaveBeenCalled();
  });

  test('R03 - Un Administrador puede cambiar el estado', async () => {
    laboratorioRepository.buscarPorId.mockResolvedValue(REDES);
    laboratorioRepository.actualizarEstado.mockResolvedValue({
      ...REDES,
      estado: 'Fuera de servicio',
    });
    const login = await authService.login('admin@utn.ac.cr', 'admin1234');

    const respuesta = await cambiarEstado(login.token, 'Fuera de servicio');
    const cuerpo = await respuesta.json();

    expect(respuesta.status).toBe(200);
    expect(cuerpo.mensaje).toBe('Laboratorio marcado como fuera de servicio.');
    expect(laboratorioRepository.actualizarEstado).toHaveBeenCalledWith(1, 'Fuera de servicio');
  });
});
