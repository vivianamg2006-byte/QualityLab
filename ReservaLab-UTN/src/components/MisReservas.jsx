import { useEffect, useState } from 'react'
import { obtenerMisReservas } from '../services/reservaService'
import './Laboratorios.css'

const formatoFecha = new Intl.DateTimeFormat('es-CR', { dateStyle: 'full' })

function formatearFecha(fecha) {
  // Se usa el mediodía para evitar desfases por zona horaria al interpretar la fecha.
  const f = new Date(`${fecha}T12:00:00`)
  return Number.isNaN(f.getTime()) ? fecha : formatoFecha.format(f)
}

// HU-7: lista de las reservas del usuario autenticado (activas y canceladas).
// onCancelar es opcional: HU-8 lo usa para mostrar el botón "Cancelar" solo en las reservas activas.
function MisReservas({ onIrALaboratorios, onCancelar }) {
  const [reservas, setReservas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let activo = true
    obtenerMisReservas().then((respuesta) => {
      if (!activo) return
      if (respuesta.exito) {
        setReservas(respuesta.reservas)
        setError('')
      } else {
        setError(respuesta.mensaje)
      }
      setCargando(false)
    })
    return () => {
      activo = false
    }
  }, [intento])

  function recargar() {
    setCargando(true)
    setError('')
    setIntento((n) => n + 1)
  }

  const activas = reservas.filter((r) => r.estado !== 'Cancelada').length

  return (
    <section className="labs" aria-labelledby="mis-reservas-titulo">
      <h2 id="mis-reservas-titulo" className="labs-titulo">Mis reservas</h2>
      <p className="labs-item-detalle">
        Consulte los laboratorios y horarios que ha reservado.
      </p>

      {cargando && (
        <p className="labs-mensaje" role="status">Cargando sus reservas...</p>
      )}

      {!cargando && error && (
        <div className="labs-mensaje labs-mensaje-error" role="alert">
          <p>{error}</p>
          <button type="button" className="labs-boton" onClick={recargar}>
            Reintentar
          </button>
        </div>
      )}

      {!cargando && !error && reservas.length === 0 && (
        <div className="labs-mensaje">
          <p>Aún no tiene reservas registradas.</p>
          {onIrALaboratorios && (
            <button type="button" className="labs-boton" onClick={onIrALaboratorios}>
              Reservar un laboratorio
            </button>
          )}
        </div>
      )}

      {!cargando && !error && reservas.length > 0 && (
        <>
          <p className="labs-contador" role="status">
            {reservas.length === 1 ? '1 reserva' : `${reservas.length} reservas`}
            {' — '}
            {activas === 1 ? '1 activa' : `${activas} activas`}
          </p>
          <ul className="labs-lista">
            {reservas.map((reserva) => {
              const activa = reserva.estado !== 'Cancelada'
              const detalle = `${reserva.laboratorio}, ${formatearFecha(reserva.fecha)}, de ${reserva.horaInicio} a ${reserva.horaFin}`
              return (
                <li key={reserva.id} className="labs-item">
                  <div className="labs-item-info">
                    <h3 className="labs-item-nombre">{reserva.laboratorio}</h3>
                    <p className="labs-item-detalle">
                      {formatearFecha(reserva.fecha)} — de {reserva.horaInicio} a {reserva.horaFin}
                    </p>
                  </div>
                  <span className={`labs-estado ${activa ? 'labs-estado-ok' : 'labs-estado-off'}`}>
                    {activa ? 'Activa' : 'Cancelada'}
                  </span>
                  {activa && onCancelar && (
                    <button
                      type="button"
                      className="labs-accion-secundaria"
                      aria-label={`Cancelar reserva: ${detalle}`}
                      onClick={() => onCancelar(reserva)}
                    >
                      Cancelar reserva
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}

export default MisReservas
