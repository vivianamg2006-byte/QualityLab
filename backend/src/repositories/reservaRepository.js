const { sql, getPool } = require('../config/db');

// Devuelve las reservas activas (no canceladas) de un laboratorio en una fecha dada.
// Se usa para calcular disponibilidad en HU3.

async function buscarActivasPorLaboratorioYFecha(laboratorioId, fecha) {
  const pool = await getPool();
  const resultado = await pool
    .request()
    .input('laboratorioId', sql.Int, Number(laboratorioId))
    .input('fecha', sql.Date, fecha)
    .query(
      `SELECT Id AS id, LaboratorioId AS laboratorioId, Fecha AS fecha,
              CONVERT(varchar(5), HoraInicio, 108) AS horaInicio,
              CONVERT(varchar(5), HoraFin, 108) AS horaFin,
              Estado AS estado
       FROM Reservas
       WHERE LaboratorioId = @laboratorioId
         AND Fecha = @fecha
         AND Estado <> 'Cancelada'`
    );
  return resultado.recordset;
}

// HU4: registra una reserva nueva en SQL Server. Siempre queda en estado 'Activa'.
// "responsable" es el usuario autenticado (viene del token, nunca del cuerpo de la petición).
async function crear({ laboratorioId, fecha, horaInicio, horaFin, responsable }) {
  const pool = await getPool();
  const resultado = await pool
    .request()
    .input('laboratorioId', sql.Int, Number(laboratorioId))
    .input('fecha', sql.Date, fecha)
    .input('horaInicio', sql.VarChar(5), horaInicio)
    .input('horaFin', sql.VarChar(5), horaFin)
    .input('responsable', sql.NVarChar(50), responsable)
    .query(
      `INSERT INTO Reservas (LaboratorioId, Fecha, HoraInicio, HoraFin, Estado, Responsable)
       OUTPUT INSERTED.Id AS id,
              INSERTED.LaboratorioId AS laboratorioId,
              CONVERT(varchar(10), INSERTED.Fecha, 23) AS fecha,
              CONVERT(varchar(5), INSERTED.HoraInicio, 108) AS horaInicio,
              CONVERT(varchar(5), INSERTED.HoraFin, 108) AS horaFin,
              INSERTED.Estado AS estado,
              INSERTED.Responsable AS responsable
       VALUES (@laboratorioId, @fecha, @horaInicio, @horaFin, 'Activa', @responsable)`
    );
  return resultado.recordset[0];
}

module.exports = {
  buscarActivasPorLaboratorioYFecha,
  crear,
};