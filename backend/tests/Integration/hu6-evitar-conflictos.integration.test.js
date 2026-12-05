const http = require('node:http');
const sql = require('mssql');
const fixture = require('./testcontainersSetup');

jest.setTimeout(180000);

const usuarioJuan = { id: 2, usuario: 'juan', rol: 'Usuario' };
const MENSAJE_CONFLICTO =
  'El laboratorio ya está reservado de 10:00 a 12:00 en esa fecha. Elija otro horario.';

let reservaService;
let authService;
let app;

function fechaFutura() {
  const fecha = new Date();
  fecha.setUTCDate(fecha.getUTCDate() + 7);
  return fecha.toISOString().slice(0, 10);
}

async function reservasDelDia(laboratorioId, fecha) {
  const { recordset } = await fixture
    .obtenerPool()
    .request()
    .input('laboratorioId', sql.Int, laboratorioId)
    .input('fecha', sql.Date, fecha)
    .query(
      `SELECT CONVERT(varchar(5), HoraInicio, 108) AS horaInicio,
              CONVERT(varchar(5), HoraFin, 108) AS horaFin,
              Estado AS estado
       FROM dbo.Reservas
       WHERE LaboratorioId = @laboratorioId AND Fecha = @fecha
       ORDER BY HoraInicio, Estado`
    );
  return recordset;
}

beforeAll(async () => {
  await fixture.iniciarContenedor();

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

describe('HU-6 - Evitar conflictos entre reservas (integración con SQL Server)', () => {
  test('I-HU6-01 - Dos reservas en el mismo horario: la segunda se rechaza y solo queda una fila', async () => {
    // Arrange
    const fecha = fechaFutura();
    const datos = { laboratorioId: 1, fecha, horaInicio: '10:00', horaFin: '12:00' };
    const primera = await reservaService.registrar(datos, usuarioJuan);

    // Act
    const segunda = await reservaService.registrar(datos, usuarioJuan);

    // Assert
    expect(primera.exito).toBe(true);
    expect(segunda.exito).toBe(false);
    expect(segunda.tipo).toBe('CONFLICTO');
    expect(segunda.mensaje).toBe(MENSAJE_CONFLICTO);
    expect(await reservasDelDia(1, fecha)).toEqual([
      { horaInicio: '10:00', horaFin: '12:00', estado: 'Activa' },
    ]);
  });

  test('I-HU6-02 - POST /api/reservas responde 409 ante un traslape y no guarda la reserva', async () => {
    // Arrange
    const fecha = fechaFutura();
    await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '10:00', horaFin: '12:00' },
      usuarioJuan
    );
    const login = await authService.login('juan@utn.ac.cr', 'juan1234');
    const servidor = http.createServer(app);
    await new Promise((resolver) => servidor.listen(0, resolver));
    const { port } = servidor.address();

    try {
      // Act
      const respuesta = await fetch(`http://127.0.0.1:${port}/api/reservas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${login.token}`,
        },
        body: JSON.stringify({ laboratorioId: 1, fecha, horaInicio: '11:00', horaFin: '13:00' }),
      });
      const cuerpo = await respuesta.json();

      // Assert
      expect(respuesta.status).toBe(409);
      expect(cuerpo.mensaje).toBe(MENSAJE_CONFLICTO);
      expect(await reservasDelDia(1, fecha)).toEqual([
        { horaInicio: '10:00', horaFin: '12:00', estado: 'Activa' },
      ]);
    } finally {
      await new Promise((resolver) => servidor.close(resolver));
    }
  });

  test('I-HU6-03 - Un horario contiguo no es conflicto y se guardan las dos reservas', async () => {
    // Arrange
    const fecha = fechaFutura();
    await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '10:00', horaFin: '12:00' },
      usuarioJuan
    );

    // Act
    const contigua = await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '12:00', horaFin: '14:00' },
      usuarioJuan
    );

    // Assert
    expect(contigua.exito).toBe(true);
    expect(await reservasDelDia(1, fecha)).toEqual([
      { horaInicio: '10:00', horaFin: '12:00', estado: 'Activa' },
      { horaInicio: '12:00', horaFin: '14:00', estado: 'Activa' },
    ]);
  });

  test('I-HU6-05 - Varias solicitudes simultáneas solo guardan una reserva', async () => {
    // Arrange
    const fecha = fechaFutura();
    const datos = { laboratorioId: 1, fecha, horaInicio: '10:00', horaFin: '12:00' };

    // Act: simula varios clics/reenvíos concurrentes de la misma reserva.
    const resultados = await Promise.all(
      Array.from({ length: 8 }, () => reservaService.registrar(datos, usuarioJuan))
    );

    // Assert: exactamente una se registra y las demás se rechazan por conflicto.
    expect(resultados.filter((resultado) => resultado.exito)).toHaveLength(1);
    expect(resultados.filter((resultado) => resultado.tipo === 'CONFLICTO')).toHaveLength(7);
    expect(await reservasDelDia(1, fecha)).toEqual([
      { horaInicio: '10:00', horaFin: '12:00', estado: 'Activa' },
    ]);
  });

  test('I-HU6-04 - Una reserva cancelada no bloquea el horario', async () => {
    // Arrange
    const fecha = fechaFutura();
    await fixture
      .obtenerPool()
      .request()
      .input('fecha', sql.Date, fecha)
      .query(
        `INSERT INTO dbo.Reservas (LaboratorioId, Fecha, HoraInicio, HoraFin, Estado, Responsable)
         VALUES (1, @fecha, '10:00', '12:00', 'Cancelada', 'maria')`
      );

    // Act
    const resultado = await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '10:00', horaFin: '12:00' },
      usuarioJuan
    );

    // Assert
    expect(resultado.exito).toBe(true);
    expect(await reservasDelDia(1, fecha)).toEqual([
      { horaInicio: '10:00', horaFin: '12:00', estado: 'Activa' },
      { horaInicio: '10:00', horaFin: '12:00', estado: 'Cancelada' },
    ]);
  });
});
