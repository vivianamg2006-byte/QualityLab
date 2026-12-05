import { useRef, useState } from 'react'
import { registrarReserva } from '../services/reservaService'
import { obtenerSesion } from '../services/authService'
import { HORAS_FIN, HORAS_INICIO, HORA_APERTURA, HORA_CIERRE, DURACION_MAXIMA_MINUTOS } from '../utils/horario'
import { fechaLocal } from '../services/reservasLocales'

// HU-4: formulario para registrar una reserva.
// Los datos llegan prellenados desde la consulta de disponibilidad (HU-3), pero se pueden corregir.
function ReservaForm({ laboratorio, valoresIniciales, onCancelar, onReservaRegistrada, onFinalizar }) {
  const usuario = obtenerSesion()

  const [fecha, setFecha] = useState(valoresIniciales?.fecha ?? '')
  const [horaInicio, setHoraInicio] = useState(valoresIniciales?.horaInicio ?? '')
  const [horaFin, setHoraFin] = useState(valoresIniciales?.horaFin ?? '')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [conflicto, setConflicto] = useState(false)
  const [reserva, setReserva] = useState(null)
  const enviandoRef = useRef(false)

  async function manejarSubmit(evento) {
    evento.preventDefault()

    // El estado "enviando" deshabilita el botón, pero React puede tardar un
    // render en reflejarlo. El ref bloquea envíos simultáneos de inmediato.
    if (enviandoRef.current) return
    enviandoRef.current = true
    setError('')
    setConflicto(false)

    try {
      // Todos los campos son obligatorios.
      if (!fecha || !horaInicio || !horaFin) {
        setError('Todos los campos son obligatorios: fecha, hora de inicio y hora de finalización.')
        return
      }
      // La hora final debe ser posterior a la inicial.
      if (horaFin <= horaInicio) {
        setError('La hora final debe ser posterior a la hora inicial.')
        return
      }

      // HU-5: la fecha no puede ser anterior a hoy.
      const hoy = fechaLocal()
      if (fecha < hoy) {
        setError('No se pueden registrar reservas en fechas anteriores a la fecha actual.')
        return
      }

      // HU-5: horario permitido del laboratorio (07:00 a 19:00, constantes de utils/horario.js).
      if (horaInicio < HORA_APERTURA || horaFin > HORA_CIERRE) {
        setError(`El laboratorio solo puede reservarse entre las ${HORA_APERTURA} y las ${HORA_CIERRE}.`)
        return
      }

      // HU-5: duración máxima de 4 horas.
      const [hIni, mIni] = horaInicio.split(':').map(Number)
      const [hFin, mFin] = horaFin.split(':').map(Number)
      const duracionMinutos = (hFin * 60 + mFin) - (hIni * 60 + mIni)
      if (duracionMinutos > DURACION_MAXIMA_MINUTOS) {
        setError('Una reserva no puede superar la duración máxima de 4 horas.')
        return
      }

      setEnviando(true)
      const respuesta = await registrarReserva({
        laboratorioId: laboratorio.id,
        fecha,
        horaInicio,
        horaFin,
      })

      if (respuesta.exito) {
        setReserva(respuesta.reserva)
        if (onReservaRegistrada) onReservaRegistrada(respuesta.reserva)
      } else {
        setError(respuesta.mensaje)
        setConflicto(Boolean(respuesta.conflicto))
      }
    } finally {
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  // Confirmación de la reserva registrada correctamente.
  if (reserva) {
    return (
      <div className="labs-mensaje labs-mensaje-ok" role="status">
        <p className="labs-resultado">Reserva confirmada</p>
        <p>
          {laboratorio.nombre} — {fecha} de {horaInicio} a {horaFin}.
        </p>
        <p>
          Responsable: {usuario?.usuario ?? '—'}. Número de reserva: {reserva.id}.
        </p>
        <button type="button" className="labs-boton" onClick={onFinalizar}>
          Volver a laboratorios
        </button>
      </div>
    )
  }

  return (
    <form className="labs-form" onSubmit={manejarSubmit} noValidate aria-label="Registrar reserva">
      <label className="labs-campo">
        Laboratorio
        <input type="text" value={laboratorio.nombre} readOnly />
      </label>
      <label className="labs-campo">
        Responsable
        <input type="text" value={usuario?.usuario ?? ''} readOnly />
      </label>
      <label className="labs-campo">
        Fecha
        <input type="date" min={fechaLocal()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
      </label>
      <label className="labs-campo">
        Hora de inicio
        <select value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)}>
          <option value="">Seleccione una hora</option>
          {HORAS_INICIO.map((hora) => (
            <option key={hora} value={hora}>
              {hora}
            </option>
          ))}
        </select>
      </label>
      <label className="labs-campo">
        Hora de finalización
        <select value={horaFin} onChange={(e) => setHoraFin(e.target.value)}>
          <option value="">Seleccione una hora</option>
          {HORAS_FIN.map((hora) => (
            <option key={hora} value={hora}>
              {hora}
            </option>
          ))}
        </select>
      </label>

      <button type="submit" className="labs-boton" disabled={enviando}>
        {enviando ? 'Registrando...' : 'Registrar reserva'}
      </button>
      <button type="button" className="labs-accion-secundaria" onClick={onCancelar} disabled={enviando}>
        Cancelar
      </button>

      {error && (
        <div className="labs-mensaje labs-mensaje-error" role="alert">
          {conflicto && <p className="labs-resultado">Horario no disponible</p>}
          <p>{error}</p>
        </div>
      )}
    </form>
  )
}

export default ReservaForm
