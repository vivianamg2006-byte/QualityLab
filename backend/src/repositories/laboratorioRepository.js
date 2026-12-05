const { sql, getPool } = require('../config/db');

// Esta capa aísla el "cómo" se obtienen los datos. El resto de la app
// (services/controllers) no cambia aunque la fuente pase de memoria a SQL Server.

async function listarTodos() {
  const pool = await getPool();
  const resultado = await pool.request().query(
    `SELECT Id AS id, Nombre AS nombre, Ubicacion AS ubicacion,
            Capacidad AS capacidad, Estado AS estado
     FROM Laboratorios`
  );
  return resultado.recordset;
}

async function buscarPorId(id) {
  const pool = await getPool();
  const resultado = await pool
    .request()
    .input('id', sql.Int, Number(id))
    .query(
      `SELECT Id AS id, Nombre AS nombre, Ubicacion AS ubicacion,
              Capacidad AS capacidad, Estado AS estado
       FROM Laboratorios
       WHERE Id = @id`
    );
  return resultado.recordset[0];
}

// HU9: actualiza únicamente el estado del laboratorio (Habilitado / Fuera de servicio).
// Devuelve el laboratorio actualizado para que el frontend refresque la fila sin otra consulta.
async function actualizarEstado(id, estado) {
  const pool = await getPool();
  const resultado = await pool
    .request()
    .input('id', sql.Int, Number(id))
    .input('estado', sql.NVarChar(30), estado)
    .query(
      `UPDATE Laboratorios
       SET Estado = @estado
       OUTPUT INSERTED.Id AS id,
              INSERTED.Nombre AS nombre,
              INSERTED.Ubicacion AS ubicacion,
              INSERTED.Capacidad AS capacidad,
              INSERTED.Estado AS estado
       WHERE Id = @id`
    );
  return resultado.recordset[0];
}

module.exports = {
  listarTodos,
  buscarPorId,
  actualizarEstado,
};