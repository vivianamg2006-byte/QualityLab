const http = require('node:http');
const sql = require('mssql');
const fixture = require('./testcontainersSetup');

// HU-5 - Validar horario de reserva (integración real: servicio -> repositorio -> SQL Server en contenedor).
// Verifica que las reglas de horario se apliquen y que una reserva rechazada NO deje rastro en la base.

jest.setTimeout(180000); // el primer arranque descarga/levanta la imagen de SQL Server

const usuarioJuan = { id: 2, usuario: 'juan', rol: 'Usuario' };

let reservaService;
let authService;
let app;

function fechaConDesfase(dias) {
    const fecha = new Date();
    fecha.setUTCDate(fecha.getUTCDate() + dias);
    return fecha.toISOString().slice(0, 10);
}

const fechaFutura = () => fechaConDesfase(7);
const fechaPasada = () => fechaConDesfase(-2);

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

describe('HU-5 - Validar horario de reserva (integración con SQL Server)', () => {
    // PRUEBAS POSITIVAS: límites permitidos que SÍ deben persistirse

    test.each([
        ['duración de exactamente 4 horas', '08:00', '12:00'],
        ['inicio justo a la apertura (07:00)', '07:00', '09:00'],
        ['fin justo al cierre (19:00)', '17:00', '19:00'],
    ])('I-HU5-01 - Acepta y persiste una reserva con %s', async (_nombre, horaInicio, horaFin) => {
        // Arrange
        const fecha = fechaFutura();
        const totalAntes = await contarReservas();
        const datos = { laboratorioId: 1, fecha, horaInicio, horaFin };

        // Act
        const resultado = await reservaService.registrar(datos, usuarioJuan);

        // Assert - resultado de la operación
        expect(resultado.exito).toBe(true);

        // Assert - estado persistido en la base de datos real
        expect(await contarReservas()).toBe(totalAntes + 1);
        const fila = await buscarReservaPorId(resultado.reserva.id);
        expect(fila).toEqual({
            id: resultado.reserva.id,
            laboratorioId: 1,
            fecha,
            horaInicio,
            horaFin,
            estado: 'Activa',
            responsable: 'juan',
        });
    });

    // PRUEBAS NEGATIVAS: cada regla rechazada NO debe insertar nada

    test.each([
        ['fecha anterior a hoy', () => ({ fecha: fechaPasada(), horaInicio: '08:00', horaFin: '10:00' }), /anteriores/i],
        ['inicio antes de la apertura (06:00)', () => ({ fecha: fechaFutura(), horaInicio: '06:00', horaFin: '08:00' }), /07:00/],
        ['fin después del cierre (20:00)', () => ({ fecha: fechaFutura(), horaInicio: '18:00', horaFin: '20:00' }), /19:00/],
        ['fin un minuto después del cierre (19:01)', () => ({ fecha: fechaFutura(), horaInicio: '18:00', horaFin: '19:01' }), /19:00/],
        ['duración mayor a 4 horas (5 h)', () => ({ fecha: fechaFutura(), horaInicio: '08:00', horaFin: '13:00' }), /4 horas/i],
        ['duración apenas mayor a 4 horas (4 h 30 min)', () => ({ fecha: fechaFutura(), horaInicio: '08:00', horaFin: '12:30' }), /4 horas/i],
    ])('I-HU5-02 - Rechaza y no guarda nada: %s', async (_nombre, construirDatos, mensajeEsperado) => {
        // Arrange
        const datos = { laboratorioId: 1, ...construirDatos() };
        const totalAntes = await contarReservas();

        // Act
        const resultado = await reservaService.registrar(datos, usuarioJuan);

        // Assert - se rechaza con la razón específica
        expect(resultado.exito).toBe(false);
        expect(resultado.tipo).toBe('VALIDACION');
        expect(resultado.mensaje).toMatch(mensajeEsperado);

        // Assert - la base de datos quedó intacta
        expect(await contarReservas()).toBe(totalAntes);
    });

    // PRUEBA DE INTEGRACIÓN COMPLETA (HTTP -> servicio -> SQL Server)

    test('I-HU5-03 - POST /api/reservas responde 400 ante una duración mayor a 4 horas y no guarda nada', async () => {
        // Arrange
        const totalAntes = await contarReservas();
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
                body: JSON.stringify({
                    laboratorioId: 1,
                    fecha: fechaFutura(),
                    horaInicio: '08:00',
                    horaFin: '13:00',
                }),
            });
            const cuerpo = await respuesta.json();

            // Assert - respuesta HTTP
            expect(respuesta.status).toBe(400);
            expect(cuerpo.mensaje).toMatch(/4 horas/i);

            // Assert - la base de datos quedó intacta
            expect(await contarReservas()).toBe(totalAntes);
        } finally {
            await new Promise((resolver) => servidor.close(resolver));
        }
    });
});