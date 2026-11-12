const http = require('node:http');
const fixture = require('./testcontainersSetup');

jest.setTimeout(180000);

const usuarioJuan = { id: 2, usuario: 'juan', rol: 'Usuario' };
const usuarioMaria = { id: 3, usuario: 'maria', rol: 'Usuario' };

let reservaService;
let disponibilidadService;
let authService;
let app;

function fechaFutura() {
  const fecha = new Date();
  fecha.setUTCDate(fecha.getUTCDate() + 7);
  return fecha.toISOString().slice(0, 10);
}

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

beforeAll(async () => {
  await fixture.iniciarContenedor();

  reservaService = require('../../src/services/reservaService');
  disponibilidadService = require('../../src/services/disponibilidadService');
  authService = require('../../src/services/authService');
  app = require('../../src/app');
});

beforeEach(async () => {
  await fixture.resetYSeed();
});

afterAll(async () => {
  await fixture.detenerContenedor();
});

describe('Disponibilidad después de cancelar una reserva (integración con SQL Server)', () => {
  test('I-DISP-01 - El horario pasa de No disponible a Disponible al cancelar la reserva', async () => {
    // Arrange
    const fecha = fechaFutura();
    const reserva = await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '08:00', horaFin: '10:00' },
      usuarioJuan
    );
    const antes = await disponibilidadService.consultar(1, fecha, '08:00', '10:00');

    // Act
    const cancelacion = await reservaService.cancelar(reserva.reserva.id, usuarioJuan);
    const despues = await disponibilidadService.consultar(1, fecha, '08:00', '10:00');

    // Assert
    expect(antes.disponible).toBe(false);
    expect(cancelacion.exito).toBe(true);
    expect(despues.disponible).toBe(true);
  });

  test('I-DISP-02 - Por la API: después de cancelar, la consulta de disponibilidad responde Disponible', async () => {
    // Arrange
    const fecha = fechaFutura();
    const reserva = await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '10:00', horaFin: '12:00' },
      usuarioJuan
    );
    const login = await authService.login('juan@utn.ac.cr', 'juan1234');
    const encabezados = { Authorization: `Bearer ${login.token}` };
    const consulta = `/api/laboratorios/1/disponibilidad?fecha=${fecha}&horaInicio=10:00&horaFin=12:00`;

    await conServidor(async (base) => {
      const antes = await (await fetch(`${base}${consulta}`, { headers: encabezados })).json();

      // Act
      const cancelacion = await fetch(`${base}/api/reservas/${reserva.reserva.id}/cancelar`, {
        method: 'PATCH',
        headers: encabezados,
      });
      const respuesta = await fetch(`${base}${consulta}`, { headers: encabezados });
      const despues = await respuesta.json();

      // Assert
      expect(antes.disponible).toBe(false);
      expect(cancelacion.status).toBe(200);
      expect(respuesta.status).toBe(200);
      expect(despues.disponible).toBe(true);
    });
  });

  test('I-DISP-03 - Cancelar una reserva no libera las demás reservas activas del mismo día', async () => {
    // Arrange
    const fecha = fechaFutura();
    const primera = await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '08:00', horaFin: '10:00' },
      usuarioJuan
    );
    await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '10:00', horaFin: '12:00' },
      usuarioJuan
    );

    // Act
    await reservaService.cancelar(primera.reserva.id, usuarioJuan);
    const horarioCancelado = await disponibilidadService.consultar(1, fecha, '08:00', '10:00');
    const horarioActivo = await disponibilidadService.consultar(1, fecha, '10:00', '12:00');
    const intentoMaria = await reservaService.registrar(
      { laboratorioId: 1, fecha, horaInicio: '10:30', horaFin: '11:30' },
      usuarioMaria
    );

    // Assert
    expect(horarioCancelado.disponible).toBe(true);
    expect(horarioActivo.disponible).toBe(false);
    expect(intentoMaria.exito).toBe(false);
    expect(intentoMaria.tipo).toBe('CONFLICTO');
  });
});
