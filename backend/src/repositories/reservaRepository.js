const { sql, getPool } = require('../config/db');

// Devuelve las reservas activas (no canceladas) de un laboratorio en una fecha dada.
// Se usa para calcular disponibilidad en HU3.

async function buscarActivasPorLaboratorioYFecha(laboratorioId, fecha, crearRequest) {
  const request = crearRequest ? crearRequest() : (await getPool()).request();
  const resultado = await request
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

// Serializa la validación de conflicto y el INSERT de una misma reserva
// (mismo laboratorio y fecha) usando un bloqueo de aplicación de SQL Server.
// Sin esto, varias peticiones simultáneas pueden validar el horario libre al
// mismo tiempo e insertar duplicados antes de que la primera termine.
async function conBloqueoReserva(laboratorioId, fecha, tarea) {
  const pool = await getPool();
  const transaccion = new sql.Transaction(pool);
  const recurso = `QualityLab:Reserva:${Number(laboratorioId)}:${fecha}`;
  let iniciada = false;

  try {
    await transaccion.begin();
    iniciada = true;

    const bloqueo = await new sql.Request(transaccion)
      .input('recurso', sql.NVarChar(255), recurso)
      .query(
        `DECLARE @resultado int;
         EXEC @resultado = sp_getapplock
           @Resource = @recurso,
           @LockMode = 'Exclusive',
           @LockOwner = 'Transaction',
           @LockTimeout = 10000;
         SELECT @resultado AS resultado;`
      );

    const codigoBloqueo = bloqueo.recordset?.[0]?.resultado;
    if (!Number.isInteger(codigoBloqueo) || codigoBloqueo < 0) {
      throw new Error('No se pudo bloquear el horario para registrar la reserva.');
    }

    const resultado = await tarea(() => new sql.Request(transaccion));
    await transaccion.commit();
    return resultado;
  } catch (error) {
    if (iniciada) {
      try {
        await transaccion.rollback();
      } catch {
        // Si la transacción ya terminó, no hay nada que revertir.
      }
    }
    throw error;
  }
}

// HU4: registra una reserva nueva en SQL Server. Siempre queda en estado 'Activa'.
// "responsable" es el usuario autenticado (viene del token, nunca del cuerpo de la petición).
async function crear({ laboratorioId, fecha, horaInicio, horaFin, responsable }, crearRequest) {
  const request = crearRequest ? crearRequest() : (await getPool()).request();
  const resultado = await request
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

// Calendario de reservas: devuelve las reservas activas de todos los usuarios
// con el nombre del laboratorio, ordenadas por fecha y hora. Las canceladas no
// se incluyen porque ya no ocupan horario.
async function listarActivas() {
  const pool = await getPool();
  const resultado = await pool.request().query(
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
     WHERE r.Estado <> 'Cancelada'
     ORDER BY r.Fecha ASC, r.HoraInicio ASC, r.Id ASC`
  );
  return resultado.recordset;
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
  conBloqueoReserva,
  crear,
  buscarPorResponsable,
  listarActivas,
  buscarPorId,
  cancelar,
};