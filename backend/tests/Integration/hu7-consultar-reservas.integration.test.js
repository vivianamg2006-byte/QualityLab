const http = require('node:http');
const sql = require('mssql');
const fixture = require('./testcontainersSetup');

// HU-7 - Consultar mis reservas (integración real: servicio -> repositorio -> SQL Server en contenedor).
// Verifica que cada usuario vea únicamente sus reservas, activas y canceladas, ordenadas por fecha.

jest.setTimeout(180000); // el primer arranque descarga/levanta la imagen de SQL Server

const usuarioJuan = { id: 2, usuario: 'juan', rol: 'Usuario' };
const usuarioMaria = { id: 3, usuario: 'maria', rol: 'Usuario' };
const usuarioSinReservas = { id: 9, usuario: 'sinreservas', rol: 'Usuario' };

let reservaService;
let authService;
let app;

async function insertarReserva({ laboratorioId = 1, fecha, horaInicio, horaFin, estado = 'Activa', responsable }) {
  await fixture
    .obtenerPool()
    .request()
    .input('laboratorioId', sql.Int, laboratorioId)
    .input('fecha', sql.Date, fecha)
    .input('horaInicio', sql.VarChar(5), horaInicio)
    .input('horaFin', sql.VarChar(5), horaFin)
    .input('estado', sql.NVarChar(20), estado)
    .input('responsable', sql.NVarChar(50), responsable)
    .query(
      `INSERT INTO dbo.Reservas (LaboratorioId, Fecha, HoraInicio, HoraFin, Estado, Responsable)
       VALUES (@laboratorioId, @fecha, @horaInicio, @horaFin, @estado, @responsable)`
    );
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

describe('HU-7 - Consultar mis reservas (integración con SQL Server)', () => {
  test('I-HU7-01 - Devuelve solo las reservas del usuario autenticado', async () => {
    // Arrange
    await insertarReserva({ fecha: '2026-11-20', horaInicio: '08:00', horaFin: '10:00', responsable: 'juan' });
    await insertarReserva({ fecha: '2026-11-20', horaInicio: '10:00', horaFin: '12:00', responsable: 'maria' });

    // Act
    const resultado = await reservaService.listarMisReservas(usuarioJuan);

    // Assert
    expect(resultado.exito).toBe(true);
    expect(resultado.reservas).toHaveLength(1);
    expect(resultado.reservas[0]).toEqual(
      expect.objectContaining({
        laboratorio: 'Laboratorio de Redes',
        fecha: '2026-11-20',
        horaInicio: '08:00',
        horaFin: '10:00',
        estado: 'Activa',
        responsable: 'juan',
      })
    );
  });

  test('I-HU7-02 - Incluye las reservas canceladas y las ordena por fecha y hora', async () => {
    // Arrange (insertadas desordenadas a propósito)
    await insertarReserva({ fecha: '2026-11-22', horaInicio: '08:00', horaFin: '09:00', responsable: 'juan' });
    await insertarReserva({ fecha: '2026-11-20', horaInicio: '14:00', horaFin: '16:00', estado: 'Cancelada', responsable: 'juan' });
    await insertarReserva({ fecha: '2026-11-20', horaInicio: '08:00', horaFin: '10:00', responsable: 'juan' });

    // Act
    const { reservas } = await reservaService.listarMisReservas(usuarioJuan);

    // Assert
    expect(reservas.map((r) => `${r.fecha} ${r.horaInicio} ${r.estado}`)).toEqual([
      '2026-11-20 08:00 Activa',
      '2026-11-20 14:00 Cancelada',
      '2026-11-22 08:00 Activa',
    ]);
  });

  test('I-HU7-03 - Un usuario sin reservas recibe una lista vacía', async () => {
    // Arrange: solo existen reservas de otro usuario
    await insertarReserva({ fecha: '2026-11-20', horaInicio: '08:00', horaFin: '10:00', responsable: 'maria' });

    // Act
    const resultado = await reservaService.listarMisReservas(usuarioSinReservas);

    // Assert
    expect(resultado.exito).toBe(true);
    expect(resultado.reservas).toEqual([]);
  });

  test('I-HU7-04 - Una reserva registrada con HU-4 aparece en la lista del mismo usuario', async () => {
    // Arrange
    const fecha = new Date();
    fecha.setUTCDate(fecha.getUTCDate() + 7);
    const fechaReserva = fecha.toISOString().slice(0, 10);
    const registro = await reservaService.registrar(
      { laboratorioId: 1, fecha: fechaReserva, horaInicio: '09:00', horaFin: '11:00' },
      usuarioMaria
    );
    expect(registro.exito).toBe(true);

    // Act
    const deMaria = await reservaService.listarMisReservas(usuarioMaria);
    const deJuan = await reservaService.listarMisReservas(usuarioJuan);

    // Assert
    expect(deMaria.reservas.map((r) => r.id)).toEqual([registro.reserva.id]);
    expect(deJuan.reservas).toEqual([]);
  });

  test('I-HU7-05 - GET /api/reservas/mis-reservas responde 200 con las reservas del token', async () => {
    // Arrange
    await insertarReserva({ fecha: '2026-11-20', horaInicio: '08:00', horaFin: '10:00', responsable: 'juan' });
    await insertarReserva({ fecha: '2026-11-21', horaInicio: '08:00', horaFin: '10:00', responsable: 'maria' });
    const login = await authService.login('juan@utn.ac.cr', 'juan1234');
    const servidor = http.createServer(app);
    await new Promise((resolver) => servidor.listen(0, resolver));
    const { port } = servidor.address();

    try {
      // Act
      const respuesta = await fetch(`http://127.0.0.1:${port}/api/reservas/mis-reservas`, {
        headers: { Authorization: `Bearer ${login.token}` },
      });
      const cuerpo = await respuesta.json();

      // Assert
      expect(respuesta.status).toBe(200);
      expect(cuerpo).toHaveLength(1);
      expect(cuerpo[0].responsable).toBe('juan');
      expect(cuerpo[0].fecha).toBe('2026-11-20');
    } finally {
      await new Promise((resolver) => servidor.close(resolver));
    }
  });

  test('I-HU7-06 - GET /api/reservas/mis-reservas sin token responde 401', async () => {
    // Arrange
    const servidor = http.createServer(app);
    await new Promise((resolver) => servidor.listen(0, resolver));
    const { port } = servidor.address();

    try {
      // Act
      const respuesta = await fetch(`http://127.0.0.1:${port}/api/reservas/mis-reservas`);

      // Assert
      expect(respuesta.status).toBe(401);
    } finally {
      await new Promise((resolver) => servidor.close(resolver));
    }
  });
});
