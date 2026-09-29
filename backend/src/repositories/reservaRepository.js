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

module.exports = {
  buscarActivasPorLaboratorioYFecha,
};