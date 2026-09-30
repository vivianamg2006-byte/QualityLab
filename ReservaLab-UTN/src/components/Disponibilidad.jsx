import { useState } from 'react'
import { consultarDisponibilidad } from '../services/laboratorioService'

function Disponibilidad({ laboratorio, onVolver }) {
  const [fecha, setFecha] = useState('')
  const [horaInicio, setHoraInicio] = useState('')
  const [horaFin, setHoraFin] = useState('')
  const [consultando, setConsultando] = useState(false)
  const [error, setError] = useState('')
  const [resultado, setResultado] = useState(null)

  async function manejarSubmit(evento) {
    evento.preventDefault()
    setResultado(null)
    setError('')

    if (!fecha || !horaInicio || !horaFin) {
      setError('Indique la fecha, la hora de inicio y la hora de fin.')
      return
    }
    if (horaFin <= horaInicio) {
      setError('La hora de fin debe ser mayor que la hora de inicio.')
      return
    }

    setConsultando(true)
    const respuesta = await consultarDisponibilidad(
      laboratorio.id,
      fecha,
      horaInicio,
      horaFin
    )
    setConsultando(false)

    if (respuesta.exito) {
      setResultado(respuesta)
    } else {
      setError(respuesta.mensaje)
    }
  }

  return (
    <section className="labs" aria-labelledby="disp-titulo">
      <button type="button" className="labs-enlace" onClick={onVolver}>
        Volver a laboratorios
      </button>

      <h2 id="disp-titulo" className="labs-titulo">
        Disponibilidad: {laboratorio.nombre}
      </h2>
      <p className="labs-item-detalle">{laboratorio.ubicacion}</p>

      {laboratorio.estado !== 'Habilitado' && (
        <p className="labs-mensaje labs-mensaje-error" role="alert">
          Este laboratorio está fuera de servicio actualmente.
        </p>
      )}

      <form className="labs-form" onSubmit={manejarSubmit} noValidate>
        <label className="labs-campo">
          Fecha
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>
        <label className="labs-campo">
          Hora de inicio
          <input type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} />
        </label>
        <label className="labs-campo">
          Hora de fin
          <input type="time" value={horaFin} onChange={(e) => setHoraFin(e.target.value)} />
        </label>
        <button type="submit" className="labs-boton" disabled={consultando}>
          {consultando ? 'Consultando...' : 'Consultar disponibilidad'}
        </button>
      </form>

      {error && (
        <p className="labs-mensaje labs-mensaje-error" role="alert">{error}</p>
      )}

      {resultado && (
        <p
          className={`labs-mensaje ${resultado.disponible ? 'labs-mensaje-ok' : 'labs-mensaje-error'}`}
          role="status"
        >
          {resultado.disponible
            ? `El laboratorio está disponible el ${resultado.fecha} de ${resultado.horaInicio} a ${resultado.horaFin}.`
            : `El laboratorio no está disponible el ${resultado.fecha} de ${resultado.horaInicio} a ${resultado.horaFin}. Ya tiene una reserva en ese horario.`}
        </p>
      )}
    </section>
  )
}

export default Disponibilidad
