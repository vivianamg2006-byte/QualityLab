// Pruebas de las herramientas MCP de QualityLab (Jest).
// El backend se simula: no hay red, base de datos ni servidor MCP real.

const { z } = require('zod');
const { crearHerramientas, ejecutarSeguro } = require('../src/tools');
const { crearClienteApi, ErrorApi } = require('../src/apiClient');

// Crea un "api" falso con las tres operaciones que usan las herramientas.
function crearApiFalsa() {
    return { get: jest.fn(), post: jest.fn(), patch: jest.fn() };
}

function buscar(api, nombre) {
    return crearHerramientas(api).find((h) => h.nombre === nombre);
}

// Valida argumentos con el mismo esquema Zod que registra el servidor.
function validar(herramienta, argumentos) {
    return z.object(herramienta.esquema).safeParse(argumentos);
}

const RESERVA_VALIDA = { laboratorioId: 1, fecha: '2026-11-20', horaInicio: '08:00', horaFin: '10:00' };

describe('Herramientas MCP de QualityLab', () => {
    test('1. Listar laboratorios: devuelve la lista del backend', async () => {
        const api = crearApiFalsa();
        const laboratorios = [
            { id: 1, nombre: 'Laboratorio de Redes', estado: 'Habilitado' },
            { id: 2, nombre: 'Laboratorio de Software', estado: 'Habilitado' },
            { id: 3, nombre: 'Laboratorio de Hardware', estado: 'Fuera de servicio' },
        ];
        api.get.mockResolvedValue({ ok: true, status: 200, datos: laboratorios });

        const r = await buscar(api, 'listar_laboratorios').ejecutar({});

        expect(api.get).toHaveBeenCalledWith('/api/laboratorios', { estado: undefined, ubicacion: undefined });
        expect(r.exito).toBe(true);
        expect(r.mensaje).toBe('Se encontraron 3 laboratorio(s).');
        expect(r.datos).toEqual(laboratorios);
    });

    test('2. Crear reserva válida: envía los datos correctos y devuelve la reserva', async () => {
        const api = crearApiFalsa();
        api.post.mockResolvedValue({
            ok: true,
            status: 201,
            datos: { mensaje: 'Reserva registrada correctamente.', reserva: { id: 12, estado: 'Activa' } },
        });

        const r = await buscar(api, 'crear_reserva').ejecutar(RESERVA_VALIDA);

        expect(api.post).toHaveBeenCalledWith('/api/reservas', RESERVA_VALIDA);
        expect(r.exito).toBe(true);
        expect(r.mensaje).toBe('Reserva registrada correctamente.');
        expect(r.datos).toEqual({ reserva: { id: 12, estado: 'Activa' } }); // el "mensaje" no se repite en datos
        expect(r.status).toBe(201);
    });

    test('3. Horario inválido: el formato lo rechaza Zod y el horario fuera de rango lo rechaza el backend', async () => {
        const api = crearApiFalsa();
        const crear = buscar(api, 'crear_reserva');

        // Formato de hora incorrecto: Zod rechaza antes de llamar a la API.
        expect(validar(crear, { ...RESERVA_VALIDA, horaInicio: '25:00' }).success).toBe(false);

        // Hora con formato válido pero fuera de 07:00 a 19:00: la regla la aplica el backend.
        api.post.mockResolvedValue({
            ok: false,
            status: 400,
            datos: { mensaje: 'El horario permitido es de 07:00 a 19:00.' },
        });
        const r = await crear.ejecutar({ ...RESERVA_VALIDA, horaInicio: '05:00', horaFin: '07:00' });

        expect(r.exito).toBe(false);
        expect(r.status).toBe(400);
        expect(r.mensaje).toBe('El horario permitido es de 07:00 a 19:00.');
    });

    test('4. Conflicto: la API responde 409 y la herramienta devuelve el mensaje', async () => {
        const api = crearApiFalsa();
        api.post.mockResolvedValue({
            ok: false,
            status: 409,
            datos: { mensaje: 'El laboratorio ya está reservado de 08:00 a 10:00 en esa fecha. Elija otro horario.' },
        });

        const r = await buscar(api, 'crear_reserva').ejecutar(RESERVA_VALIDA);

        expect(r.exito).toBe(false);
        expect(r.status).toBe(409);
        expect(r.mensaje).toContain('ya está reservado');
    });

    test('5. Cancelar ajena: la API responde 403 y la herramienta devuelve el mensaje de permiso', async () => {
        const api = crearApiFalsa();
        api.patch.mockResolvedValue({
            ok: false,
            status: 403,
            datos: { mensaje: 'No tiene permiso para cancelar esta reserva.' },
        });

        const r = await buscar(api, 'cancelar_reserva').ejecutar({ reservaId: 7 });

        expect(api.patch).toHaveBeenCalledWith('/api/reservas/7/cancelar');
        expect(r.exito).toBe(false);
        expect(r.status).toBe(403);
        expect(r.mensaje).toBe('No tiene permiso para cancelar esta reserva.');
    });

    test('6. Reserva inexistente: la API responde 404', async () => {
        const api = crearApiFalsa();
        api.patch.mockResolvedValue({ ok: false, status: 404, datos: { mensaje: 'Reserva no encontrada.' } });

        const r = await buscar(api, 'cancelar_reserva').ejecutar({ reservaId: 9999 });

        expect(r.exito).toBe(false);
        expect(r.status).toBe(404);
        expect(r.mensaje).toBe('Reserva no encontrada.');
    });

    describe('7. Sin sesión: la API responde 401', () => {
        test('la herramienta informa el rechazo del backend', async () => {
            const api = crearApiFalsa();
            api.get.mockResolvedValue({ ok: false, status: 401, datos: { mensaje: 'Debe iniciar sesión.' } });

            const r = await buscar(api, 'listar_laboratorios').ejecutar({});

            expect(r.exito).toBe(false);
            expect(r.status).toBe(401);
            expect(r.mensaje).toBe('Debe iniciar sesión.');
        });

        test('el cliente HTTP renueva el token vencido y repite la petición una vez', async () => {
            const respuesta = (status, datos) => ({ status, json: async () => datos });
            const fetchFn = jest
                .fn()
                .mockResolvedValueOnce(respuesta(200, { token: 'token-viejo' })) // login inicial
                .mockResolvedValueOnce(respuesta(401, { mensaje: 'Token vencido.' })) // petición rechazada
                .mockResolvedValueOnce(respuesta(200, { token: 'token-nuevo' })) // nuevo login
                .mockResolvedValueOnce(respuesta(200, [{ id: 1 }])); // petición repetida
            const api = crearClienteApi(
                { baseUrl: 'http://localhost:3000', correo: 'u@utn.ac.cr', password: 'x', timeoutMs: 1000 },
                { fetchFn }
            );

            const r = await api.get('/api/laboratorios');

            expect(r.ok).toBe(true);
            expect(fetchFn).toHaveBeenCalledTimes(4);
            expect(fetchFn.mock.calls[3][1].headers.Authorization).toBe('Bearer token-nuevo');
        });

        test('sin credenciales configuradas, el error indica cómo configurarlas', async () => {
            const api = crearClienteApi({ baseUrl: 'http://localhost:3000', timeoutMs: 1000 }, { fetchFn: jest.fn() });

            await expect(api.get('/api/laboratorios')).rejects.toThrow('mcp/.env');
        });
    });

    test('8. Argumentos inválidos: el esquema Zod rechaza antes de llamar a la API', async () => {
        const api = crearApiFalsa();
        const crear = buscar(api, 'crear_reserva');
        const cancelar = buscar(api, 'cancelar_reserva');
        const disponibilidad = buscar(api, 'consultar_disponibilidad');

        expect(validar(crear, { ...RESERVA_VALIDA, laboratorioId: 'abc' }).success).toBe(false);
        expect(validar(crear, { ...RESERVA_VALIDA, laboratorioId: -1 }).success).toBe(false);
        expect(validar(crear, { ...RESERVA_VALIDA, fecha: '20/11/2026' }).success).toBe(false);
        expect(validar(disponibilidad, { ...RESERVA_VALIDA, horaFin: '10-00' }).success).toBe(false);
        expect(validar(cancelar, { reservaId: 'abc' }).success).toBe(false);
        expect(validar(cancelar, {}).success).toBe(false);
        expect(validar(crear, RESERVA_VALIDA).success).toBe(true); // un caso válido sí pasa

        expect(api.post).not.toHaveBeenCalled();
        expect(api.patch).not.toHaveBeenCalled();
    });

    describe('9. API caída: error controlado, sin tumbar el servidor', () => {
        test('un ErrorApi se convierte en un resultado con exito false', async () => {
            const api = crearApiFalsa();
            api.get.mockRejectedValue(new ErrorApi('No se pudo conectar con el backend de QualityLab. ¿Está encendido?'));

            const r = await ejecutarSeguro(buscar(api, 'listar_laboratorios'), {});

            expect(r.exito).toBe(false);
            expect(r.mensaje).toContain('No se pudo conectar');
        });

        test('un error inesperado devuelve un mensaje genérico', async () => {
            const api = crearApiFalsa();
            api.get.mockRejectedValue(new Error('fallo interno'));
            const espia = jest.spyOn(console, 'error').mockImplementation(() => { });

            const r = await ejecutarSeguro(buscar(api, 'listar_laboratorios'), {});

            expect(r).toEqual({ exito: false, mensaje: 'Error inesperado al ejecutar la herramienta.' });
            espia.mockRestore();
        });

        test('si falla la conexión, el cliente HTTP lanza un ErrorApi', async () => {
            const fetchFn = jest.fn().mockRejectedValue(new TypeError('fetch failed'));
            const api = crearClienteApi(
                { baseUrl: 'http://localhost:3000', token: 'abc', timeoutMs: 1000 },
                { fetchFn }
            );

            await expect(api.get('/api/laboratorios')).rejects.toThrow('No se pudo conectar');
        });
    });
});