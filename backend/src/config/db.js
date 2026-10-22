const sql = require('mssql');

// Configuración de conexión a SQL Server. Los valores reales se leen del
// archivo .env (ver .env.example) y NUNCA deben quedar escritos en el código.
const config = {
  server: process.env.DB_SERVER || 'localhost',
  port: Number(process.env.DB_PORT) || 1433,
  database: process.env.DB_NAME || 'QualityLabDB',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_CERT !== 'false',
  },
};

let poolPromise;

// Reutiliza un único pool de conexiones para toda la aplicación en lugar de
// abrir una conexión nueva por cada consulta (mejor rendimiento y manejo de recursos).
function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config)
      .connect()
      .then((pool) => {
        console.log('Conexión a SQL Server establecida.');
        return pool;
      })
      .catch((err) => {
        poolPromise = null; // permite reintentar en la siguiente consulta
        console.error('Error al conectar a SQL Server:', err.message);
        throw err;
      });
  }
  return poolPromise;
}

// Cierra el pool compartido (cierre ordenado del servidor y de las pruebas de integración).
// No abre una conexión si todavía no existe una.
async function cerrarPool() {
  if (!poolPromise) return;
  const pendiente = poolPromise;
  poolPromise = null;
  try {
    const pool = await pendiente;
    await pool.close();
  } catch {
    // si la conexión nunca se estableció no hay nada que cerrar
  }
}

module.exports = { sql, getPool, cerrarPool };