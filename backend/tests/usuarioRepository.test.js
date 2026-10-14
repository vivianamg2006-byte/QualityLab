const usuarioRepository = require('../src/repositories/usuarioRepository');

describe('HU1 - Repositorio de usuarios (acceso a datos)', () => {
  test('R-P01 - Encontrar un usuario existente por correo (admin)', () => {
    const correo = 'admin@utn.ac.cr';

    const resultado = usuarioRepository.buscarPorCorreo(correo);

    expect(resultado).toBeDefined();
    expect(resultado.id).toBe(1);
    expect(resultado.correo).toBe('admin@utn.ac.cr');
    expect(resultado.rol).toBe('Administrador');
  });

  test('R-P02 - Encontrar un usuario con rol Usuario (juan)', () => {
    const resultado = usuarioRepository.buscarPorCorreo('juan@utn.ac.cr');

    expect(resultado.usuario).toBe('juan');
    expect(resultado.rol).toBe('Usuario');
  });

  test('R-P03 - La búsqueda no distingue mayúsculas y minúsculas', () => {
    const resultado = usuarioRepository.buscarPorCorreo('MaRiA@UTN.ac.cr');

    expect(resultado).toBeDefined();
    expect(resultado.correo).toBe('maria@utn.ac.cr');
  });

  test('R-P04 - El usuario encontrado trae la contraseña como hash bcrypt', () => {
    const resultado = usuarioRepository.buscarPorCorreo('admin@utn.ac.cr');

    expect(resultado.password).toMatch(/^\$2[aby]\$\d{2}\$.{53}$/);
    expect(resultado.password).not.toBe('admin1234');
  });

  test('R-N01 - Retornar undefined si el correo no existe', () => {
    const resultado = usuarioRepository.buscarPorCorreo('pedro@utn.ac.cr');

    expect(resultado).toBeUndefined();
  });

  test('R-N02 - Retornar undefined si el correo viene vacío', () => {
    const resultado = usuarioRepository.buscarPorCorreo('');

    expect(resultado).toBeUndefined();
  });

  test('R-N03 - No encontrar con el nombre de usuario en lugar del correo', () => {
    const resultado = usuarioRepository.buscarPorCorreo('admin');

    expect(resultado).toBeUndefined();
  });

  test.each([
    ['admin@', 'sin dominio'],
    ['@utn.ac.cr', 'sin usuario'],
    ['admin.utn.ac.cr', 'sin @'],
    ['admin@@utn.ac.cr', 'doble @'],
    [' admin@utn.ac.cr ', 'con espacios'],
    ['admin@utn.ac', 'dominio incompleto'],
  ])('R-N04 - No encontrar un correo con formato inválido: %s (%s)', (correo) => {
    const resultado = usuarioRepository.buscarPorCorreo(correo);

    expect(resultado).toBeUndefined();
  });

  test('R-E01 - Lanzar TypeError si el correo es null', () => {
    expect(() => usuarioRepository.buscarPorCorreo(null)).toThrow(TypeError);
  });

  test('R-E02 - Lanzar TypeError si el correo es un número', () => {
    expect(() => usuarioRepository.buscarPorCorreo(123)).toThrow(TypeError);
  });

  test('R-E03 - Propagar el error si la fuente de datos no está disponible', () => {
    jest.isolateModules(() => {
      jest.doMock('../src/data/usuariosData', () => null);
      const repositorioSinDatos = require('../src/repositories/usuarioRepository');

      expect(() => repositorioSinDatos.buscarPorCorreo('admin@utn.ac.cr')).toThrow(TypeError);
    });
    jest.dontMock('../src/data/usuariosData');
  });

});
