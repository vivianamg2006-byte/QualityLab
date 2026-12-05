import { useEffect, useRef, useState } from 'react'
import { consultarDisponibilidad } from '../services/laboratorioService'
import { DURACION_MAXIMA_MINUTOS, HORAS_FIN, HORAS_INICIO } from '../utils/horario'
import { fechaLocal } from '../services/reservasLocales'
import ReservaForm from './ReservaForm'

function minutos(hora) {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m
}

function Disponibilidad({ laboratorio, onVolver }) {
  const tituloRef = useRef(null)
  const [fecha, setFecha] = useState('')
  const [horaInicio, setHoraInicio] = useState('')
  const [horaFin, setHoraFin] = useState('')
  const [consultando, setConsultando] = useState(false)
  const [error, setError] = useState('')
  const [resultado, setResultado] = useState(null)
  const [reservaIniciada, setReservaIniciada] = useState(false)
  const [reservaConfirmada, setReservaConfirmada] = useState(false)

  const fueraDeServicio = laboratorio.estado !== 'Habilitado'

  useEffect(() => {
    // Al abrir el detalle, el foco pasa al título para lectores de pantalla.
    tituloRef.current?.focus()
  }, [])

  function limpiarResultado() {
    setResultado(null)
    setReservaIniciada(false)
  }

  async function manejarSubmit(evento) {
    evento.preventDefault()
    limpiarResultado()
    setError('')

    if (!fecha || !horaInicio || !horaFin) {
      setError('Indique la fecha, la hora inicial y la hora final.')
      return
    }
    if (fecha < fechaLocal()) {
      setError('No se puede consultar disponibilidad para fechas anteriores a hoy.')
      return
    }
    if (horaFin <= horaInicio) {
      setError('La hora final debe ser mayor que la hora inicial.')
      return
    }
    if (minutos(horaFin) - minutos(horaInicio) > DURACION_MAXIMA_MINUTOS) {
      setError('Una reserva no puede superar la duración máxima de 4 horas.')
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

  // Al cambiar un dato del formulario, el resultado anterior deja de ser válido.
  function cambiar(setter) {
    return (e) => {
      setter(e.target.value)
      limpiarResultado()
    }
  }

  const puedeReservar = resultado?.disponible && resultado.fecha >= fechaLocal() && !fueraDeServicio

  return (
    <section id="laboratorios" className="labs" aria-labelledby="disp-titulo">
      {!reservaConfirmada && (
        <button type="button" className="labs-volver" onClick={onVolver}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5m7 7-7-7 7-7" />
          </svg>
          <span>Volver a laboratorios</span>
        </button>
      )}

      <h2
        id="disp-titulo"
        className="labs-titulo"
        ref={tituloRef}
        tabIndex="-1"
      >
        Disponibilidad: {laboratorio.nombre}
      </h2>
      <p className="labs-item-detalle">
        {laboratorio.ubicacion} — capacidad para {laboratorio.capacidad} personas
      </p>

      {!reservaIniciada && (
        <>
          <form className="labs-form" onSubmit={manejarSubmit} noValidate>
            <label className="labs-campo">
              Fecha
              <input type="date" min={fechaLocal()} value={fecha} onChange={cambiar(setFecha)} />
            </label>
            <label className="labs-campo">
              Hora inicial
              <select value={horaInicio} onChange={cambiar(setHoraInicio)}>
                <option value="">Seleccione una hora</option>
                {HORAS_INICIO.map((hora) => (
                  <option key={hora} value={hora}>
                    {hora}
                  </option>
                ))}
              </select>
            </label>
            <label className="labs-campo">
              Hora final
              <select value={horaFin} onChange={cambiar(setHoraFin)}>
                <option value="">Seleccione una hora</option>
                {HORAS_FIN.map((hora) => (
                  <option key={hora} value={hora}>
                    {hora}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="labs-boton" disabled={consultando}>
              {consultando ? 'Consultando...' : 'Consultar disponibilidad'}
            </button>
          </form>

          {error && (
            <p className="labs-mensaje labs-mensaje-error" role="alert">{error}</p>
          )}

          {resultado && resultado.fecha >= fechaLocal() && (
            <div
              className={`labs-mensaje ${resultado.disponible ? 'labs-mensaje-ok' : 'labs-mensaje-error'}`}
              role="status"
            >
              <p className="labs-resultado">
                {resultado.disponible ? 'Disponible' : 'No disponible'}
              </p>
              <p>
                {resultado.disponible
                  ? `El laboratorio está libre el ${resultado.fecha} de ${resultado.horaInicio} a ${resultado.horaFin}.`
                  : resultado.motivo === 'FUERA_DE_SERVICIO'
                    ? 'El laboratorio está fuera de servicio, por lo que no se puede reservar.'
                    : `El laboratorio ya tiene una reserva el ${resultado.fecha} que coincide con el horario de ${resultado.horaInicio} a ${resultado.horaFin}. Pruebe con otro horario.`}
              </p>

              {puedeReservar && (
                <button
                  type="button"
                  className="labs-boton"
                  onClick={() => setReservaIniciada(true)}
                >
                  Continuar con la reserva
                </button>
              )}
            </div>
          )}
        </>
      )}

      {reservaIniciada && (
        <ReservaForm
          laboratorio={laboratorio}
          valoresIniciales={{
            fecha: resultado.fecha,
            horaInicio: resultado.horaInicio,
            horaFin: resultado.horaFin,
          }}
          onCancelar={() => setReservaIniciada(false)}
          onReservaRegistrada={() => setReservaConfirmada(true)}
          onFinalizar={onVolver}
        />
      )}
    </section>
  )
}

export default Disponibilidad
