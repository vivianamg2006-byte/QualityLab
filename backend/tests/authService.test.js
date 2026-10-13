const authService = require('../src/services/authService');
const usuarioRepository = require('../src/repositories/usuarioRepository');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Aislamiento de dependencias
jest.mock('../src/repositories/usuarioRepository');
jest.mock('bcryptjs');
jest.mock('jsonwebtoken');

// Usuarios simulados para las pruebas
const administrador = {
  id: 1,
  usuario: 'admin',
  correo: 'admin@utn.ac.cr',
  password: 'hashAdminSimulado',
  rol: 'Administrador'
};

const usuarioNormal = {
  id: 2,
  usuario: 'juan',
  correo: 'juan@utn.ac.cr',
  password: 'hashUsuarioSimulado',
  rol: 'Usuario'
};

beforeEach(() => {
  jest.resetAllMocks();
});

describe('HU1 - Servicio de autenticación', () => {

  // PRUEBAS POSITIVAS

  test('P01 - Permitir login con credenciales correctas', async () => {
    // Arrange
    usuarioRepository.buscarPorCorreo.mockReturnValue(administrador);
    bcrypt.compare.mockResolvedValue(true);
    jwt.sign.mockReturnValue('token-simulado');

    // Act
    const resultado = await authService.login('admin@utn.ac.cr', 'admin1234');

    // Assert
    expect(resultado.exito).toBe(true);
    expect(resultado.mensaje).toBe('Inicio de sesión exitoso.');
    expect(resultado.token).toBe('token-simulado');
    expect(resultado.usuario).not.toHaveProperty('password');
    expect(bcrypt.compare).toHaveBeenCalledWith(
      'admin1234',
      administrador.password
    );
  });

  test('P02 - Identificar correctamente el rol Usuario', async () => {
    // Arrange
    usuarioRepository.buscarPorCorreo.mockReturnValue(usuarioNormal);
    bcrypt.compare.mockResolvedValue(true);
    jwt.sign.mockReturnValue('token-usuario');

    // Act
    const resultado = await authService.login('juan@utn.ac.cr', 'juan1234');

    // Assert
    expect(resultado.exito).toBe(true);
    expect(resultado.usuario.rol).toBe('Usuario');
    expect(resultado.usuario.usuario).toBe('juan');
  });

  test('P03 - Generar un token JWT con los datos correctos', async () => {
    // Arrange
    usuarioRepository.buscarPorCorreo.mockReturnValue(administrador);
    bcrypt.compare.mockResolvedValue(true);
    jwt.sign.mockReturnValue('jwt-generado');

    // Act
    const resultado = await authService.login('admin@utn.ac.cr', 'admin1234');

    // Assert
    expect(resultado.token).toBe('jwt-generado');
    expect(jwt.sign).toHaveBeenCalledWith(
      {
        id: 1,
        usuario: 'admin',
        correo: 'admin@utn.ac.cr',
        rol: 'Administrador'
      },
      authService.JWT_SECRET,
      { expiresIn: '2h' }
    );
  });

  test('P04 - Verificar un token válido', () => {
    // Arrange
    const datos = { id: 1, usuario: 'admin', correo: 'admin@utn.ac.cr', rol: 'Administrador' };
    jwt.verify.mockReturnValue(datos);

    // Act
    const resultado = authService.verificarToken('token-valido');

    // Assert
    expect(resultado).toEqual({ valido: true, datos });
    expect(jwt.verify).toHaveBeenCalledWith(
      'token-valido',
      authService.JWT_SECRET
    );
  });

  // PRUEBAS NEGATIVAS

  test('N01 - Rechazar correo vacío', async () => {
    // Arrange
    const correo = '';
    const password = '1234';

    // Act
    const resultado = await authService.login(correo, password);

    // Assert
    expect(resultado.exito).toBe(false);
    expect(resultado.mensaje).toBe(
      'Debe proporcionar correo electrónico y contraseña.'
    );
    expect(usuarioRepository.buscarPorCorreo).not.toHaveBeenCalled();
  });

  test('N02 - Rechazar contraseña vacía', async () => {
    // Arrange
    const correo = 'admin@utn.ac.cr';
    const password = '';

    // Act
    const resultado = await authService.login(correo, password);

    // Assert
    expect(resultado.exito).toBe(false);
    expect(bcrypt.compare).not.toHaveBeenCalled();
  });

  test('N03 - Rechazar correo inexistente', async () => {
    // Arrange
    usuarioRepository.buscarPorCorreo.mockReturnValue(undefined);

    // Act
    const resultado = await authService.login(
      'inexistente@utn.ac.cr',
      '1234'
    );

    // Assert
    expect(resultado.exito).toBe(false);
    expect(resultado.mensaje).toBe(
      'Correo electrónico o contraseña incorrectos.'
    );
    expect(jwt.sign).not.toHaveBeenCalled();
  });

  test('N04 - Rechazar contraseña incorrecta', async () => {
    // Arrange
    usuarioRepository.buscarPorCorreo.mockReturnValue(administrador);
    bcrypt.compare.mockResolvedValue(false);

    // Act
    const resultado = await authService.login(
      'admin@utn.ac.cr',
      'passwordIncorrecta'
    );

    // Assert
    expect(resultado.exito).toBe(false);
    expect(resultado.mensaje).toBe(
      'Correo electrónico o contraseña incorrectos.'
    );
    expect(jwt.sign).not.toHaveBeenCalled();
  });

  test('N05 - Rechazar un token inválido', () => {
    // Arrange
    jwt.verify.mockImplementation(() => {
      throw new Error('invalid signature');
    });

    // Act
    const resultado = authService.verificarToken('token-alterado');

    // Assert
    expect(resultado).toEqual({ valido: false });
  });

  test('N06 - Rechazar un token expirado', () => {
    // Arrange
    jwt.verify.mockImplementation(() => {
      const error = new Error('jwt expired');
      error.name = 'TokenExpiredError';
      throw error;
    });

    // Act
    const resultado = authService.verificarToken('token-expirado');

    // Assert
    expect(resultado.valido).toBe(false);
  });

  // PRUEBAS DE EXCEPCIÓN

  test('E01 - Detectar error inesperado del repositorio', async () => {
    // Arrange
    usuarioRepository.buscarPorCorreo.mockImplementation(() => {
      throw new Error('Repositorio no disponible');
    });

    // Act y Assert
    await expect(
      authService.login('admin@utn.ac.cr', '1234')
    ).rejects.toThrow('Repositorio no disponible');
  });

  test('E02 - Detectar error al verificar contraseña', async () => {
    // Arrange
    usuarioRepository.buscarPorCorreo.mockReturnValue(administrador);
    bcrypt.compare.mockRejectedValue(
      new Error('Error al comprobar contraseña')
    );

    // Act y Assert
    await expect(
      authService.login('admin@utn.ac.cr', '1234')
    ).rejects.toThrow('Error al comprobar contraseña');
  });

  test('E03 - Detectar error al generar el token', async () => {
    // Arrange
    usuarioRepository.buscarPorCorreo.mockReturnValue(administrador);
    bcrypt.compare.mockResolvedValue(true);
    jwt.sign.mockImplementation(() => {
      throw new Error('Error generando JWT');
    });

    // Act y Assert
    await expect(
      authService.login('admin@utn.ac.cr', '1234')
    ).rejects.toThrow('Error generando JWT');
  });

});



describe('HU1 - Análisis de seguridad y vulnerabilidades', () => {

  test('S01 - Rechazar una entrada con patrón de inyección SQL', async () => {
    // Arrange: utilizar la búsqueda real en memoria
    const buscarReal = jest.requireActual(
      '../src/repositories/usuarioRepository'
    ).buscarPorCorreo;

    usuarioRepository.buscarPorCorreo.mockImplementation(buscarReal);

    const entradaMaliciosa = "' OR '1'='1 --";

    // Act
    const resultado = await authService.login(
      entradaMaliciosa,
      'cualquierClave'
    );

    // Assert
    expect(resultado.exito).toBe(false);
    expect(resultado.mensaje).toBe(
      'Correo electrónico o contraseña incorrectos.'
    );
    expect(bcrypt.compare).not.toHaveBeenCalled();
    expect(jwt.sign).not.toHaveBeenCalled();
  });

  test('S02 - Verificar que las contraseñas estén almacenadas como hashes', () => {
    // Arrange
    const usuarios = jest.requireActual('../src/data/usuariosData');

    // Act y Assert
    expect(usuarios.length).toBeGreaterThan(0);

    usuarios.forEach((usuario) => {
      expect(usuario.password).toMatch(/^\$2[aby]\$\d{2}\$/);
      expect(usuario.password).not.toBe(usuario.correo);
    });
  });

  test('S03 - Detectar ausencia de bloqueo después de 3 intentos fallidos', async () => {
    // Arrange
    usuarioRepository.buscarPorCorreo.mockReturnValue(administrador);

    bcrypt.compare
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    jwt.sign.mockReturnValue('token-despues-de-intentos');

    // Act: simular 3 intentos fallidos
    for (let intento = 1; intento <= 3; intento++) {
      const resultado = await authService.login(
        'admin@utn.ac.cr',
        'claveIncorrecta'
      );

      // Assert
      expect(resultado.exito).toBe(false);
    }

    // Act: realizar un cuarto intento con clave correcta
    const cuartoIntento = await authService.login(
      'admin@utn.ac.cr',
      'admin1234'
    );

    // Assert: documenta que el backend no bloquea
    expect(cuartoIntento.exito).toBe(true);
    expect(jwt.sign).toHaveBeenCalledTimes(1);
  });

  test('S04 - Detectar excepción al recibir un correo de tipo objeto', async () => {
    // Arrange: utilizar el repositorio real
    const buscarReal = jest.requireActual(
      '../src/repositories/usuarioRepository'
    ).buscarPorCorreo;

    usuarioRepository.buscarPorCorreo.mockImplementation(buscarReal);

    const correoInvalido = { correo: 'admin@utn.ac.cr' };

    // Act y Assert
    await expect(
      authService.login(correoInvalido, '1234')
    ).rejects.toThrow(TypeError);

    expect(jwt.sign).not.toHaveBeenCalled();
  });

});