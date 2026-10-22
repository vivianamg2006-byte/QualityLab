const http = require('node:http');
const sql = require('mssql');
const fixture = require('./testcontainersSetup');

// HU-4 - Registrar una reserva (integración real: servicio -> repositorio -> SQL Server en contenedor).
// Sin mocks ni estructuras en memoria para la base de datos.

jest.setTimeout(180000); // el primer arranque descarga/levanta la imagen de SQL Server

const usuarioJuan = { id: 2, usuario: 'juan', rol: 'Usuario' };

let reservaService;
let authService;
let app;

function fechaFutura() {
  const fecha = new Date();
  fecha.setUTCDate(fecha.getUTCDate() + 7);
  return fecha.toISOString().slice(0, 10);
}

async function contarReservas() {
  const { recordset } = await fixture
    .obtenerPool()
    .request()
    .query('SELECT COUNT(*) AS total FROM dbo.Reservas');
  return recordset[0].total;
}

async function buscarReservaPorId(id) {
  const { recordset } = await fixture
    .obtenerPool()
    .request()
    .input('id', sql.Int, id)
    .query(
      `SELECT Id AS id, LaboratorioId AS laboratorioId,
              CONVERT(varchar(10), Fecha, 23) AS fecha,
              CONVERT(varchar(5), HoraInicio, 108) AS horaInicio,
              CONVERT(varchar(5), HoraFin, 108) AS horaFin,
              Estado AS estado, Responsable AS responsable
       FROM dbo.Reservas
       WHERE Id = @id`
    );
  return recordset[0];
}

beforeAll(async () => {
  await fixture.iniciarContenedor();

  // Se importan después de iniciar el contenedor: db.js lee DB_* al cargarse.
  reservaService = require('../../src/services/reservaService');
  authService = require('../../src/services/authService');
  app = require('../../src/app');
});

beforeEach(async () => {
  await fixture.resetYSeed();
});

afterAll(async () => {
  await fixture.detenerContenedor();
});

describe('HU-4 - Registrar una reserva (integración con SQL Server)', () => {
  test('I-HU4-01 - Una reserva válida queda persistida en la tabla Reservas con estado Activa', async () => {
    // Arrange
    const fecha = fechaFutura();
    const totalAntes = await contarReservas();
    const datos = { laboratorioId: 1, fecha, horaInicio: '08:00', horaFin: '10:00' };

    // Act
    const resultado = await reservaService.registrar(datos, usuarioJuan);

    // Assert - resultado de la operación
    expect(resultado.exito).toBe(true);
    expect(resultado.mensaje).toBe('Reserva registrada correctamente.');
    expect(resultado.reserva.id).toBeGreaterThan(0);

    // Assert - estado persistido en la base de datos real
    expect(await contarReservas()).toBe(totalAntes + 1);
    const fila = await buscarReservaPorId(resultado.reserva.id);
    expect(fila).toEqual({
      id: resultado.reserva.id,
      laboratorioId: 1,
      fecha,
      horaInicio: '08:00',
      horaFin: '10:00',
      estado: 'Activa',
      responsable: 'juan',
    });
  });

  test('I-HU4-02 - POST /api/reservas responde 201 y guarda como responsable al usuario del token', async () => {
    // Arrange
    const fecha = fechaFutura();
    const totalAntes = await contarReservas();
    const login = await authService.login('juan@utn.ac.cr', 'juan1234');
    const servidor = http.createServer(app);
    await new Promise((resolver) => servidor.listen(0, resolver));
    const { port } = servidor.address();

    try {
      // Act - el cuerpo intenta suplantar al responsable; debe ignorarse
      const respuesta = await fetch(`http://127.0.0.1:${port}/api/reservas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${login.token}`,
        },
        body: JSON.stringify({
          laboratorioId: 1,
          fecha,
          horaInicio: '13:00',
          horaFin: '15:00',
          responsable: 'admin',
        }),
      });
      const cuerpo = await respuesta.json();

      // Assert - respuesta HTTP
      expect(respuesta.status).toBe(201);
      expect(cuerpo.mensaje).toBe('Reserva registrada correctamente.');
      expect(cuerpo.reserva.estado).toBe('Activa');
      expect(cuerpo.reserva.responsable).toBe('juan');

      // Assert - estado persistido
      expect(await contarReservas()).toBe(totalAntes + 1);
      const fila = await buscarReservaPorId(cuerpo.reserva.id);
      expect(fila.estado).toBe('Activa');
      expect(fila.responsable).toBe('juan');
      expect(fila.horaInicio).toBe('13:00');
      expect(fila.horaFin).toBe('15:00');
    } finally {
      await new Promise((resolver) => servidor.close(resolver));
    }
  });
});
