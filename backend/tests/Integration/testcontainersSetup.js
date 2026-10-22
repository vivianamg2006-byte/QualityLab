

const { GenericContainer, Wait } = require('testcontainers');
const sql = require('mssql');
const fs = require('node:fs');
const path = require('node:path');

let contenedor;
let pool;

const password = 'QualityLab_Test2026!';
const database = 'QualityLabDB';

// Aprovecha el esquema y los datos semilla de tu proyecto.
// La base se crea por separado y la conexión ya apunta a ella.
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
  .withWaitStrategy(
    Wait.forLogMessage(/Recovery is complete\./)
  )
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

    conexionInicial = await new sql.ConnectionPool({
      ...config,
      database: 'master',
    }).connect();

    await conexionInicial.request().query(
      `CREATE DATABASE [${database}]`
    );

    await conexionInicial.close();
    conexionInicial = null;

    pool = await new sql.ConnectionPool({
      ...config,
      database,
    }).connect();

    await aplicarEsquema();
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