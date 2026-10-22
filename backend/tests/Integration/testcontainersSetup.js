const { GenericContainer, Wait } = require('testcontainers');
const sql = require('mssql');
const fs = require('node:fs');
const path = require('node:path');

// Fixture compartido de pruebas de integración (HU-4, HU-5 y HU-6).
// Los módulos de la aplicación se importan DESPUÉS de iniciarContenedor(),
// porque src/config/db.js lee las variables DB_* al cargarse.

let contenedor;
let pool;

const password = 'QualityLab_Test2026!';
const database = 'QualityLabDB';

const lotesEsquema = fs
  .readFileSync(path.join(__dirname, '../../sql/schema.sql'), 'utf8')
  .split(/^\s*GO\s*$/gim)
  .filter((lote) =>
    lote.trim() &&
    !/CREATE\s+DATABASE/i.test(lote) &&
    !/^\s*USE\s+/im.test(lote)
  );

async function aplicarEsquema() {
  for (const lote of lotesEsquema) {
    await pool.request().batch(lote);
  }
}

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

async function conectarConReintentos(config, intentos = 10) {
  let ultimoError;
  for (let i = 0; i < intentos; i++) {
    try {
      return await new sql.ConnectionPool(config).connect();
    } catch (error) {
      ultimoError = error;
      await esperar(3000);
    }
  }
  throw ultimoError;
}

function configurarEntornoDeLaApp(config) {
  process.env.DB_SERVER = String(config.server);
  process.env.DB_PORT = String(config.port);
  process.env.DB_NAME = database;
  process.env.DB_USER = config.user;
  process.env.DB_PASSWORD = config.password;
  process.env.DB_ENCRYPT = 'false';
  process.env.DB_TRUST_CERT = 'true';
}

async function iniciarContenedor() {
  let conexionInicial;

  try {
    contenedor = await new GenericContainer(
      'mcr.microsoft.com/mssql/server:2022-latest'
    )
      .withEnvironment({
        ACCEPT_EULA: 'Y',
        MSSQL_SA_PASSWORD: password,
        MSSQL_PID: 'Developer',
      })
      .withExposedPorts(1433)
      .withWaitStrategy(Wait.forLogMessage(/Recovery is complete\./))
      .withStartupTimeout(180000)
      .start();

    const config = {
      server: contenedor.getHost(),
      port: contenedor.getMappedPort(1433),
      user: 'sa',
      password,
      options: {
        encrypt: false,
        trustServerCertificate: true,
      },
      connectionTimeout: 30000,
      requestTimeout: 30000,
    };

    conexionInicial = await conectarConReintentos({ ...config, database: 'master' });

    await conexionInicial.request().query(`CREATE DATABASE [${database}]`);

    await conexionInicial.close();
    conexionInicial = null;

    pool = await conectarConReintentos({ ...config, database });

    await aplicarEsquema();
    configurarEntornoDeLaApp(config);
    return pool;
  } catch (error) {
    try {
      if (conexionInicial) await conexionInicial.close();
    } finally {
      await detenerContenedor();
    }
    throw error;
  }
}

async function resetYSeed() {
  if (!pool || !pool.connected) {
    throw new Error('Primero debes ejecutar iniciarContenedor()');
  }

  await pool.request().batch(`
    DELETE FROM dbo.Reservas;
    DELETE FROM dbo.Laboratorios;

    DBCC CHECKIDENT ('dbo.Reservas', RESEED, 0);
    DBCC CHECKIDENT ('dbo.Laboratorios', RESEED, 0);
  `);

  await aplicarEsquema();
}

async function detenerContenedor() {
  try {
    try {
      const { cerrarPool } = require('../../src/config/db');
      await cerrarPool();
    } catch {
      // nada que cerrar
    }
    if (pool) await pool.close();
  } finally {
    pool = undefined;

    if (contenedor) {
      await contenedor.stop();
      contenedor = undefined;
    }
  }
}

function obtenerPool() {
  return pool;
}

module.exports = {
  iniciarContenedor,
  resetYSeed,
  detenerContenedor,
  obtenerPool,
};