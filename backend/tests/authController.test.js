const authController = require('../src/controllers/authController');
const authService = require('../src/services/authService');

jest.mock('../src/services/authService');

function crearResMock() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

describe('authController.login', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('casos positivos', () => {
        test('responde 200 con el usuario y el token cuando las credenciales son válidas', async () => {
            const req = { body: { correo: 'admin@utn.ac.cr', password: 'admin1234' } };
            const res = crearResMock();
            authService.login.mockResolvedValue({
                exito: true,
                mensaje: 'Inicio de sesión exitoso.',
                usuario: { id: 1, usuario: 'admin', correo: 'admin@utn.ac.cr', rol: 'Administrador' },
                token: 'token-falso-123',
            });

            await authController.login(req, res);

            expect(authService.login).toHaveBeenCalledWith('admin@utn.ac.cr', 'admin1234');
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                mensaje: 'Inicio de sesión exitoso.',
                usuario: { id: 1, usuario: 'admin', correo: 'admin@utn.ac.cr', rol: 'Administrador' },
                token: 'token-falso-123',
            });
        });
    });

    describe('casos negativos', () => {
        test('responde 401 cuando authService rechaza las credenciales', async () => {
            const req = { body: { correo: 'admin@utn.ac.cr', password: 'incorrecta' } };
            const res = crearResMock();
            authService.login.mockResolvedValue({
                exito: false,
                mensaje: 'Correo electrónico o contraseña incorrectos.',
            });

            await authController.login(req, res);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({
                mensaje: 'Correo electrónico o contraseña incorrectos.',
            });
        });

        test('responde 401 cuando el request llega con campos incompletos', async () => {
            const req = { body: { correo: '', password: '' } };
            const res = crearResMock();
            authService.login.mockResolvedValue({
                exito: false,
                mensaje: 'Debe proporcionar correo electrónico y contraseña.',
            });

            await authController.login(req, res);

            expect(authService.login).toHaveBeenCalledWith('', '');
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({
                mensaje: 'Debe proporcionar correo electrónico y contraseña.',
            });
        });
    });

    describe('casos de excepción', () => {
        test('responde 500 cuando authService lanza un error inesperado', async () => {
            const req = { body: { correo: 'admin@utn.ac.cr', password: 'admin1234' } };
            const res = crearResMock();
            authService.login.mockRejectedValue(new Error('Fallo simulado de conexión'));

            await authController.login(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith({
                mensaje: 'Ocurrió un error inesperado al procesar el inicio de sesión.',
            });
        });
    });
});