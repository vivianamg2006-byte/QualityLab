const bcrypt = require('bcryptjs');
const usuarios = require('../src/data/usuariosData');

const credenciales = [
  { correo: 'admin@utn.ac.cr', password: 'admin1234' },
  { correo: 'juan@utn.ac.cr', password: 'juan1234' },
  { correo: 'maria@utn.ac.cr', password: 'maria1234' },
];

function hashDe(correo) {
  return usuarios.find((u) => u.correo === correo).password;
}

describe('RNF1 - Hash de contraseñas (bcrypt)', () => {
  test.each(credenciales)(
    'H-P01 - La contraseña de $correo coincide con su hash',
    async ({ correo, password }) => {
      const coincide = await bcrypt.compare(password, hashDe(correo));

      expect(coincide).toBe(true);
    }
  );

  test('H-P02 - Todos los hashes tienen formato bcrypt, costo 10 y 60 caracteres', () => {
    usuarios.forEach((u) => {
      expect(u.password).toHaveLength(60);
      expect(u.password).toMatch(/^\$2[aby]\$10\$/);
      expect(bcrypt.getRounds(u.password)).toBe(10);
    });
  });

  test('H-P03 - Generar un hash nuevo y verificarlo', async () => {
    const password = 'NuevaClave2026';

    const hash = await bcrypt.hash(password, 10);
    const coincide = await bcrypt.compare(password, hash);

    expect(hash).not.toBe(password);
    expect(coincide).toBe(true);
  });

  test('H-P04 - La misma contraseña genera hashes distintos (uso de sal)', async () => {
    const hash1 = await bcrypt.hash('admin1234', 10);
    const hash2 = await bcrypt.hash('admin1234', 10);

    expect(hash1).not.toBe(hash2);
  });

  test('H-P05 - Ningún usuario comparte el mismo hash', () => {
    const hashes = usuarios.map((u) => u.password);
    expect(new Set(hashes).size).toBe(hashes.length);
  });

  test('H-N01 - Rechazar una contraseña incorrecta', async () => {
    const coincide = await bcrypt.compare('claveIncorrecta', hashDe('admin@utn.ac.cr'));
    expect(coincide).toBe(false);
  });

  test('H-N02 - Rechazar la contraseña de otro usuario', async () => {
    const coincide = await bcrypt.compare('juan1234', hashDe('admin@utn.ac.cr'));
    expect(coincide).toBe(false);
  });

  test('H-N03 - La comparación distingue mayúsculas y minúsculas', async () => {
    const coincide = await bcrypt.compare('ADMIN1234', hashDe('admin@utn.ac.cr'));
    expect(coincide).toBe(false);
  });

  test('H-N04 - Rechazar una contraseña vacía', async () => {
    const coincide = await bcrypt.compare('', hashDe('admin@utn.ac.cr'));
    expect(coincide).toBe(false);
  });

  test('H-N05 - Rechazar un hash con formato inválido', async () => {
    const coincide = await bcrypt.compare('admin1234', 'esto-no-es-un-hash');
    expect(coincide).toBe(false);
  });

  test('H-E01 - Lanzar error si el hash es undefined', async () => {
    await expect(bcrypt.compare('admin1234', undefined)).rejects.toThrow();
  });

  test('H-E02 - Lanzar error si la contraseña no es texto', async () => {
    await expect(bcrypt.compare(12345, hashDe('admin@utn.ac.cr'))).rejects.toThrow();
  });

  test('H-E03 - Lanzar error al pedir el costo de un hash que no es texto', () => {
    expect(() => bcrypt.getRounds(undefined)).toThrow('Illegal arguments');
  });

});
