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

// HU7: devuelve TODAS las reservas (activas y canceladas) cuyo responsable es el usuario indicado,
// ordenadas por fecha y hora de inicio. Incluye el nombre del laboratorio para mostrarlo en la lista.
async function buscarPorResponsable(responsable) {
  const pool = await getPool();
  const resultado = await pool
    .request()
    .input('responsable', sql.NVarChar(50), responsable)
    .query(
      `SELECT r.Id AS id,
              r.LaboratorioId AS laboratorioId,
              l.Nombre AS laboratorio,
              CONVERT(varchar(10), r.Fecha, 23) AS fecha,
              CONVERT(varchar(5), r.HoraInicio, 108) AS horaInicio,
              CONVERT(varchar(5), r.HoraFin, 108) AS horaFin,
              r.Estado AS estado,
              r.Responsable AS responsable
       FROM Reservas r
       INNER JOIN Laboratorios l ON l.Id = r.LaboratorioId
       WHERE r.Responsable = @responsable
       ORDER BY r.Fecha ASC, r.HoraInicio ASC, r.Id ASC`
    );
  return resultado.recordset;
}

// HU8: busca una reserva por id (para validar existencia, dueño y estado antes de cancelar).
async function buscarPorId(id) {
  const pool = await getPool();
  const resultado = await pool
    .request()
    .input('id', sql.Int, Number(id))
    .query(
      `SELECT Id AS id,
              LaboratorioId AS laboratorioId,
              CONVERT(varchar(10), Fecha, 23) AS fecha,
              CONVERT(varchar(5), HoraInicio, 108) AS horaInicio,
              CONVERT(varchar(5), HoraFin, 108) AS horaFin,
              Estado AS estado,
              Responsable AS responsable
       FROM Reservas
       WHERE Id = @id`
    );
  return resultado.recordset[0];
}

// HU8: cancela una reserva. NO la borra: solo cambia el estado a 'Cancelada',
// así deja de bloquear el horario (las consultas de HU3/HU6 excluyen las canceladas).
async function cancelar(id) {
  const pool = await getPool();
  const resultado = await pool
    .request()
    .input('id', sql.Int, Number(id))
    .query(
      `UPDATE Reservas
       SET Estado = 'Cancelada'
       OUTPUT INSERTED.Id AS id,
              INSERTED.LaboratorioId AS laboratorioId,
              CONVERT(varchar(10), INSERTED.Fecha, 23) AS fecha,
              CONVERT(varchar(5), INSERTED.HoraInicio, 108) AS horaInicio,
              CONVERT(varchar(5), INSERTED.HoraFin, 108) AS horaFin,
              INSERTED.Estado AS estado,
              INSERTED.Responsable AS responsable
       WHERE Id = @id`
    );
  return resultado.recordset[0];
}

module.exports = {
  buscarActivasPorLaboratorioYFecha,
  crear,
  buscarPorResponsable,
  buscarPorId,
  cancelar,
};