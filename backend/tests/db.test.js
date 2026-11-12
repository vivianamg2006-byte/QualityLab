jest.mock('mssql');

function cargarDb() {
  let modulos;
  jest.isolateModules(() => {
    const sql = require('mssql');
    const db = require('../src/config/db');
    modulos = { sql, db };
  });
  return modulos;
}

beforeEach(() => {
  jest.resetModules();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Conexión a la base de datos (pool de SQL Server)', () => {
  test('D-P01 - Conectar y devolver el pool de conexiones', async () => {
    const { sql, db } = cargarDb();
    const poolConectado = { nombre: 'pool' };
    sql.ConnectionPool.mockImplementation(() => ({
      connect: jest.fn().mockResolvedValue(poolConectado),
    }));

    const pool = await db.getPool();

    expect(pool).toBe(poolConectado);
    expect(console.log).toHaveBeenCalledWith('Conexión a SQL Server establecida.');
  });

  test('D-P02 - Reutilizar el mismo pool en varias consultas', async () => {
    const { sql, db } = cargarDb();
    const connect = jest.fn().mockResolvedValue({});
    sql.ConnectionPool.mockImplementation(() => ({ connect }));

    const pool1 = await db.getPool();
    const pool2 = await db.getPool();

    expect(pool1).toBe(pool2);
    expect(sql.ConnectionPool).toHaveBeenCalledTimes(1);
    expect(connect).toHaveBeenCalledTimes(1);
  });

  test('D-P03 - Usar la configuración de las variables de entorno', async () => {
    const respaldo = { ...process.env };
    process.env.DB_SERVER = 'servidor-prueba';
    process.env.DB_PORT = '1500';
    process.env.DB_NAME = 'BDPrueba';
    process.env.DB_USER = 'usuarioPrueba';
    process.env.DB_PASSWORD = 'clavePrueba';
    process.env.DB_ENCRYPT = 'true';

    const { sql, db } = cargarDb();
    sql.ConnectionPool.mockImplementation(() => ({
      connect: jest.fn().mockResolvedValue({}),
    }));

    await db.getPool();

    expect(sql.ConnectionPool).toHaveBeenCalledWith(
      expect.objectContaining({
        server: 'servidor-prueba',
        port: 1500,
        database: 'BDPrueba',
        user: 'usuarioPrueba',
        password: 'clavePrueba',
        options: expect.objectContaining({ encrypt: true }),
      })
    );

    process.env = respaldo;
  });

  test('D-N01 - Usar valores por defecto si no hay variables de entorno', async () => {
    const respaldo = { ...process.env };
    delete process.env.DB_SERVER;
    delete process.env.DB_PORT;
    delete process.env.DB_NAME;
    delete process.env.DB_ENCRYPT;

    const { sql, db } = cargarDb();
    sql.ConnectionPool.mockImplementation(() => ({
      connect: jest.fn().mockResolvedValue({}),
    }));

    await db.getPool();

    expect(sql.ConnectionPool).toHaveBeenCalledWith(
      expect.objectContaining({
        server: 'localhost',
        port: 1433,
        database: 'QualityLabDB',
        options: expect.objectContaining({ encrypt: false }),
      })
    );

    process.env = respaldo;
  });

  test('D-E01 - Propagar el error cuando la base de datos está caída', async () => {
    const { sql, db } = cargarDb();
    sql.ConnectionPool.mockImplementation(() => ({
      connect: jest.fn().mockRejectedValue(new Error('Failed to connect to localhost:1433')),
    }));

    await expect(db.getPool()).rejects.toThrow('Failed to connect to localhost:1433');
    expect(console.error).toHaveBeenCalledWith(
      'Error al conectar a SQL Server:',
      'Failed to connect to localhost:1433'
    );
  });

  test('D-E02 - Reintentar la conexión después de un fallo', async () => {
    const { sql, db } = cargarDb();
    const poolConectado = { nombre: 'pool' };
    const connect = jest
      .fn()
      .mockRejectedValueOnce(new Error('Login failed for user'))
      .mockResolvedValueOnce(poolConectado);
    sql.ConnectionPool.mockImplementation(() => ({ connect }));

    await expect(db.getPool()).rejects.toThrow('Login failed for user');
    const pool = await db.getPool();

    expect(pool).toBe(poolConectado);
    expect(connect).toHaveBeenCalledTimes(2);
  });

  test('D-E03 - Propagar un error de tiempo de espera (timeout)', async () => {
    const { sql, db } = cargarDb();
    const errorTimeout = new Error('Connection timeout');
    errorTimeout.code = 'ETIMEOUT';
    sql.ConnectionPool.mockImplementation(() => ({
      connect: jest.fn().mockRejectedValue(errorTimeout),
    }));

    await expect(db.getPool()).rejects.toMatchObject({ code: 'ETIMEOUT' });
  });

});
