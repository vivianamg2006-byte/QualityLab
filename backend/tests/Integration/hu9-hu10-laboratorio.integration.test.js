const http = require('node:http');
const sql = require('mssql');
const fixture = require('./testcontainersSetup');

// HU-9 y HU-10 - Estado del laboratorio y persistencia (integración real:
// servicio -> repositorio -> SQL Server en contenedor).
// HU-9: solo Administrador cambia el estado; fuera de servicio no se puede reservar.
// HU-10: el estado y las reservas siguen ahí después de cerrar y reabrir el pool
// de conexiones de la aplicación (simula reiniciar el backend).

jest.setTimeout(180000);

const usuarioJuan = { id: 2, usuario: 'juan', rol: 'Usuario' };

let laboratorioService;
let laboratorioRepository;
let reservaService;
let reservaRepository;
let authService;
let cerrarPool;
let app;
let laboratoriosIniciales;

function fechaConDesfase(dias) {
  const fecha = new Date();
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

async function obtenerLaboratorio(id) {
  const resultado = await fixture
    .obtenerPool()
    .request()
    .input('id', sql.Int, id)
    .query(
      `SELECT Id AS id, Nombre AS nombre, Ubicacion AS ubicacion,
              Capacidad AS capacidad, Estado AS estado
       FROM dbo.Laboratorios
       WHERE Id = @id`
    );
  return resultado.recordset[0];
}

async function contarLaboratorios() {
  const resultado = await fixture
    .obtenerPool()
    .request()
    .query('SELECT COUNT(*) AS total FROM dbo.Laboratorios');
  return resultado.recordset[0].total;
}

// Levanta la API en un puerto libre, ejecuta la acción y cierra el servidor.
async function conServidor(accion) {
  const servidor = http.createServer(app);
  await new Promise((resolver) => servidor.listen(0, resolver));
  const { port } = servidor.address();
  try {
    return await accion(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolver) => servidor.close(resolver));
  }
}

function cambiarEstadoPorApi(base, id, estado, token) {
  return fetch(`${base}/api/laboratorios/${id}/estado`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ estado }),
  });
}

beforeAll(async () => {
  await fixture.iniciarContenedor();

  // Se importan después de iniciar el contenedor: db.js lee DB_* al cargarse.
  laboratorioService = require('../../src/services/laboratorioService');
  laboratorioRepository = require('../../src/repositories/laboratorioRepository');
  reservaService = require('../../src/services/reservaService');
  reservaRepository = require('../../src/repositories/reservaRepository');
  authService = require('../../src/services/authService');
  cerrarPool = require('../../src/config/db').cerrarPool;
  app = require('../../src/app');
});

beforeEach(async () => {
  await fixture.resetYSeed();
  laboratoriosIniciales = await contarLaboratorios();
});

afterAll(async () => {
  await fixture.detenerContenedor();
});

describe('HU-9 - Estado administrado del laboratorio (integración con SQL Server)', () => {
  test('I-HU9-01 - Fuera de servicio y Habilitado se guardan en la base de datos', async () => {
    // Act: deshabilitar
    const fuera = await laboratorioService.actualizarEstado(1, 'Fuera de servicio');

    // Assert
    expect(fuera.exito).toBe(true);
    expect(fuera.mensaje).toBe('Laboratorio marcado como fuera de servicio.');
    expect(await obtenerLaboratorio(1)).toEqual(
      expect.objectContaining({ id: 1, estado: 'Fuera de servicio' })
    );

    // Act: volver a habilitar
    const habilitado = await laboratorioService.actualizarEstado(1, 'Habilitado');

    // Assert
    expect(habilitado.exito).toBe(true);
    expect(habilitado.mensaje).toBe('Laboratorio habilitado correctamente.');
    expect(await obtenerLaboratorio(1)).toEqual(
      expect.objectContaining({ id: 1, estado: 'Habilitado' })
    );
    expect(await contarLaboratorios()).toBe(laboratoriosIniciales);
  });

  test('I-HU9-02 - Solo el Administrador puede cambiar el estado por la API', async () => {
    const loginAdmin = await authService.login('admin@utn.ac.cr', 'admin1234');
    const loginJuan = await authService.login('juan@utn.ac.cr', 'juan1234');

    await conServidor(async (base) => {
      // Sin token: 401
      const sinToken = await cambiarEstadoPorApi(base, 1, 'Fuera de servicio');
      expect(sinToken.status).toBe(401);
      expect((await obtenerLaboratorio(1)).estado).toBe('Habilitado');

      // Usuario normal: 403
      const usuario = await cambiarEstadoPorApi(base, 1, 'Fuera de servicio', loginJuan.token);
      expect(usuario.status).toBe(403);
      expect((await obtenerLaboratorio(1)).estado).toBe('Habilitado');

      // Administrador: 200
      const admin = await cambiarEstadoPorApi(base, 1, 'Fuera de servicio', loginAdmin.token);
      const cuerpo = await admin.json();
      expect(admin.status).toBe(200);
      expect(cuerpo.mensaje).toBe('Laboratorio marcado como fuera de servicio.');
      expect(cuerpo.laboratorio.estado).toBe('Fuera de servicio');
    });

    expect((await obtenerLaboratorio(1)).estado).toBe('Fuera de servicio');
  });

  test('I-HU9-03 - Un laboratorio fuera de servicio no se puede reservar y al habilitarlo sí', async () => {
    const reserva = {
      laboratorioId: 1,
      fecha: fechaConDesfase(10),
      horaInicio: '08:00',
      horaFin: '10:00',
    };

    // Act: deshabilitar y tratar de reservar
    await laboratorioService.actualizarEstado(1, 'Fuera de servicio');
    const bloqueada = await reservaService.registrar(reserva, usuarioJuan);

    // Assert: se reutiliza la regla de HU4, sin una validación duplicada
    expect(bloqueada.exito).toBe(false);
    expect(bloqueada.tipo).toBe('FUERA_DE_SERVICIO');

    // Act: habilitar y reservar de nuevo
    await laboratorioService.actualizarEstado(1, 'Habilitado');
    const permitida = await reservaService.registrar(reserva, usuarioJuan);

    // Assert
    expect(permitida.exito).toBe(true);
    expect(permitida.reserva.laboratorio).toBe('Laboratorio de Redes');
    expect(await obtenerLaboratorio(1)).toEqual(
      expect.objectContaining({ estado: 'Habilitado' })
    );
  });

  test('I-HU9-04 - La API rechaza estados inválidos y laboratorios inexistentes', async () => {
    const loginAdmin = await authService.login('admin@utn.ac.cr', 'admin1234');

    await conServidor(async (base) => {
      const invalido = await cambiarEstadoPorApi(base, 1, 'Mantenimiento', loginAdmin.token);
      expect(invalido.status).toBe(400);
      expect((await invalido.json()).mensaje).toBe(
        'El estado debe ser "Habilitado" o "Fuera de servicio".'
      );

      const inexistente = await cambiarEstadoPorApi(base, 99999, 'Habilitado', loginAdmin.token);
      expect(inexistente.status).toBe(404);
      expect((await inexistente.json()).mensaje).toBe('Laboratorio no encontrado.');
    });

    expect((await obtenerLaboratorio(1)).estado).toBe('Habilitado');
  });
});

describe('HU-10 - Persistencia tras reiniciar el backend (integración con SQL Server)', () => {
  test('I-HU10-01 - El estado del laboratorio y las reservas sobreviven al cierre del pool', async () => {
    // Arrange: una reserva activa y un laboratorio fuera de servicio persistidos
    const fecha = fechaConDesfase(12);
    const reserva = await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '08:00', horaFin: '10:00' },
      usuarioJuan
    );
    expect(reserva.exito).toBe(true);

    const estado = await laboratorioService.actualizarEstado(1, 'Fuera de servicio');
    expect(estado.exito).toBe(true);

    // Act: cerrar el pool de la aplicación (reinicio del backend) y volver a consultar
    await cerrarPool();

    const laboratorioPersistido = await laboratorioRepository.buscarPorId(1);
    const reservaPersistida = await reservaRepository.buscarPorId(reserva.reserva.id);
    const calendario = await reservaService.listarCalendario(usuarioJuan);

    // Assert: los datos se leyeron de SQL Server después de reabrir el pool
    expect(laboratorioPersistido).toEqual(
      expect.objectContaining({ id: 1, estado: 'Fuera de servicio' })
    );
    expect(reservaPersistida).toEqual(
      expect.objectContaining({
        id: reserva.reserva.id,
        laboratorioId: 1,
        fecha,
        estado: 'Activa',
        responsable: 'juan',
      })
    );
    expect(calendario.exito).toBe(true);
    expect(calendario.reservas).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: reserva.reserva.id, estado: 'Activa' })])
    );
  });

  test('I-HU10-02 - Una reserva cancelada sigue cancelada tras reabrir el pool', async () => {
    // Arrange
    const fecha = fechaConDesfase(13);
    const reserva = await reservaService.registrar(
      { laboratorioId: 2, fecha, horaInicio: '13:00', horaFin: '15:00' },
      usuarioJuan
    );
    expect(reserva.exito).toBe(true);
    const cancelada = await reservaService.cancelar(reserva.reserva.id, usuarioJuan);
    expect(cancelada.exito).toBe(true);

    // Act
    await cerrarPool();
    const reservaPersistida = await reservaRepository.buscarPorId(reserva.reserva.id);
    const calendario = await reservaService.listarCalendario(usuarioJuan);

    // Assert
    expect(reservaPersistida).toEqual(
      expect.objectContaining({ id: reserva.reserva.id, estado: 'Cancelada' })
    );
    expect(calendario.reservas).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: reserva.reserva.id })])
    );
  });
});
