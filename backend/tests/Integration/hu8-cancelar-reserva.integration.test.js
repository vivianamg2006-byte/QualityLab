const http = require('node:http');
const sql = require('mssql');
const fixture = require('./testcontainersSetup');

// HU-8 - Cancelar una reserva (integración real: servicio -> repositorio -> SQL Server en contenedor).
// Verifica que la cancelación cambie el estado en la base (sin borrar la fila), que solo el dueño o un
// administrador pueda cancelar, y que una reserva cancelada deje de bloquear el horario.

jest.setTimeout(180000); // el primer arranque descarga/levanta la imagen de SQL Server

const usuarioJuan = { id: 2, usuario: 'juan', rol: 'Usuario' };
const usuarioMaria = { id: 3, usuario: 'maria', rol: 'Usuario' };

let reservaService;
let authService;
let app;
let reservasIniciales; // filas que deja el Reset/Seed (datos de ejemplo de schema.sql)

function fechaConDesfase(dias) {
    const fecha = new Date();
    fecha.setUTCDate(fecha.getUTCDate() + dias);
    return fecha.toISOString().slice(0, 10);
}

// Inserta una reserva directamente en la tabla y devuelve su id.
async function insertarReserva({ laboratorioId = 1, fecha, horaInicio, horaFin, estado = 'Activa', responsable }) {
    const resultado = await fixture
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
       OUTPUT INSERTED.Id AS id
       VALUES (@laboratorioId, @fecha, @horaInicio, @horaFin, @estado, @responsable)`
        );
    return resultado.recordset[0].id;
}

async function buscarReserva(id) {
    const resultado = await fixture
        .obtenerPool()
        .request()
        .input('id', sql.Int, id)
        .query('SELECT Id AS id, Estado AS estado, Responsable AS responsable FROM dbo.Reservas WHERE Id = @id');
    return resultado.recordset[0];
}

async function contarReservas() {
    const resultado = await fixture
        .obtenerPool()
        .request()
        .query('SELECT COUNT(*) AS total FROM dbo.Reservas');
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

function cancelarPorApi(base, id, token) {
    return fetch(`${base}/api/reservas/${id}/cancelar`, {
        method: 'PATCH',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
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
    reservasIniciales = await contarReservas();
});

afterAll(async () => {
    await fixture.detenerContenedor();
});

describe('HU-8 - Cancelar una reserva (integración con SQL Server)', () => {
    test('I-HU8-01 - Cancelar cambia el estado a Cancelada y no borra la reserva', async () => {
        // Arrange
        const id = await insertarReserva({ fecha: fechaConDesfase(7), horaInicio: '08:00', horaFin: '10:00', responsable: 'juan' });

        // Act
        const resultado = await reservaService.cancelar(id, usuarioJuan);

        // Assert
        expect(resultado.exito).toBe(true);
        expect(resultado.mensaje).toBe('Reserva cancelada correctamente.');
        expect(await buscarReserva(id)).toEqual(expect.objectContaining({ id, estado: 'Cancelada', responsable: 'juan' }));
        expect(await contarReservas()).toBe(reservasIniciales + 1);
    });

    test('I-HU8-02 - PATCH /api/reservas/:id/cancelar: el dueño recibe 200 y otro usuario recibe 403', async () => {
        // Arrange
        const id = await insertarReserva({ fecha: fechaConDesfase(7), horaInicio: '08:00', horaFin: '10:00', responsable: 'juan' });
        const loginMaria = await authService.login('maria@utn.ac.cr', 'maria1234');
        const loginJuan = await authService.login('juan@utn.ac.cr', 'juan1234');

        await conServidor(async (base) => {
            // Act + Assert: otro usuario no puede cancelarla y la reserva sigue activa
            const ajena = await cancelarPorApi(base, id, loginMaria.token);
            expect(ajena.status).toBe(403);
            expect((await buscarReserva(id)).estado).toBe('Activa');

            // Act + Assert: el dueño sí puede
            const propia = await cancelarPorApi(base, id, loginJuan.token);
            const cuerpo = await propia.json();
            expect(propia.status).toBe(200);
            expect(cuerpo.mensaje).toBe('Reserva cancelada correctamente.');
            expect(cuerpo.reserva.estado).toBe('Cancelada');
        });

        expect((await buscarReserva(id)).estado).toBe('Cancelada');
    });

    test('I-HU8-03 - El administrador puede cancelar la reserva de otro usuario', async () => {
        // Arrange
        const id = await insertarReserva({ fecha: fechaConDesfase(7), horaInicio: '08:00', horaFin: '10:00', responsable: 'juan' });
        const loginAdmin = await authService.login('admin@utn.ac.cr', 'admin1234');

        await conServidor(async (base) => {
            // Act
            const respuesta = await cancelarPorApi(base, id, loginAdmin.token);

            // Assert
            expect(respuesta.status).toBe(200);
        });

        expect(await buscarReserva(id)).toEqual(expect.objectContaining({ estado: 'Cancelada', responsable: 'juan' }));
    });

    test('I-HU8-04 - Una reserva cancelada libera el horario y se puede reservar de nuevo', async () => {
        // Arrange: Juan reserva el horario con HU-4
        const fecha = fechaConDesfase(7);
        const reserva = { laboratorioId: 1, fecha, horaInicio: '08:00', horaFin: '10:00' };
        const deJuan = await reservaService.registrar(reserva, usuarioJuan);
        expect(deJuan.exito).toBe(true);

        // Act + Assert: mientras está activa, María no puede reservar el mismo horario (HU-6)
        const bloqueada = await reservaService.registrar(reserva, usuarioMaria);
        expect(bloqueada.exito).toBe(false);
        expect(bloqueada.tipo).toBe('CONFLICTO');

        // Act: Juan cancela su reserva
        const cancelacion = await reservaService.cancelar(deJuan.reserva.id, usuarioJuan);
        expect(cancelacion.exito).toBe(true);

        // Assert: ahora María sí puede reservar el mismo horario y quedan dos filas (una cancelada y una activa)
        const deMaria = await reservaService.registrar(reserva, usuarioMaria);
        expect(deMaria.exito).toBe(true);
        expect((await buscarReserva(deJuan.reserva.id)).estado).toBe('Cancelada');
        expect((await buscarReserva(deMaria.reserva.id)).estado).toBe('Activa');
        expect(await contarReservas()).toBe(reservasIniciales + 2);
    });

    test('I-HU8-05 - Cancelar una reserva ya cancelada se rechaza y la tabla no cambia', async () => {
        // Arrange
        const id = await insertarReserva({
            fecha: fechaConDesfase(7), horaInicio: '08:00', horaFin: '10:00', estado: 'Cancelada', responsable: 'juan',
        });

        // Act
        const resultado = await reservaService.cancelar(id, usuarioJuan);

        // Assert
        expect(resultado.exito).toBe(false);
        expect(resultado.tipo).toBe('YA_CANCELADA');
        expect((await buscarReserva(id)).estado).toBe('Cancelada');
        expect(await contarReservas()).toBe(reservasIniciales + 1);
    });

    test('I-HU8-06 - PATCH sobre una reserva inexistente responde 404', async () => {
        // Arrange
        const loginJuan = await authService.login('juan@utn.ac.cr', 'juan1234');

        await conServidor(async (base) => {
            // Act
            const respuesta = await cancelarPorApi(base, 99999, loginJuan.token);

            // Assert
            expect(respuesta.status).toBe(404);
        });
    });

    test('I-HU8-07 - PATCH sin token responde 401 y no cancela la reserva', async () => {
        // Arrange
        const id = await insertarReserva({ fecha: fechaConDesfase(7), horaInicio: '08:00', horaFin: '10:00', responsable: 'juan' });

        await conServidor(async (base) => {
            // Act
            const respuesta = await cancelarPorApi(base, id);

            // Assert
            expect(respuesta.status).toBe(401);
        });

        expect((await buscarReserva(id)).estado).toBe('Activa');
    });
});