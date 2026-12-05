import { useEffect, useState } from 'react'
import { obtenerLaboratorios } from '../services/laboratorioService'
import { cancelarReserva, obtenerReservasCalendario } from '../services/reservaService'
import { fechaLocal } from '../services/reservasLocales'
import { HORAS_INICIO, HORA_APERTURA, HORA_CIERRE } from '../utils/horario'
import './CalendarioReservas.css'

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const formatoFecha = new Intl.DateTimeFormat('es-CR', { dateStyle: 'full' })

function CalendarioReservas({ usuario }) {
  const [fecha, setFecha] = useState(fechaLocal)
  const [mes, setMes] = useState(() => fechaLocal().slice(0, 7))
  const [laboratorioId, setLaboratorioId] = useState('')
  const [laboratorios, setLaboratorios] = useState([])
  const [reservas, setReservas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [errorLaboratorios, setErrorLaboratorios] = useState('')
  const [errorReservas, setErrorReservas] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [errorAccion, setErrorAccion] = useState('')
  const [porCancelar, setPorCancelar] = useState(null)
  const [cancelando, setCancelando] = useState(false)
  const [intento, setIntento] = useState(0)
  const esAdministrador = usuario.rol === 'Administrador'

  // El calendario consulta las reservas reales del backend (SQL Server).
  useEffect(() => {
    let activo = true

    Promise.all([obtenerLaboratorios(), obtenerReservasCalendario()]).then(
      ([respuestaLaboratorios, respuestaReservas]) => {
        if (!activo) return

        if (respuestaLaboratorios.exito) {
          setLaboratorios(respuestaLaboratorios.laboratorios)
          setErrorLaboratorios('')
        } else {
          setErrorLaboratorios(respuestaLaboratorios.mensaje)
        }

        if (respuestaReservas.exito) {
          setReservas(respuestaReservas.reservas)
          setErrorReservas('')
        } else {
          setReservas([])
          setErrorReservas(respuestaReservas.mensaje)
        }

        setCargando(false)
      }
    )

    return () => {
      activo = false
    }
  }, [intento])

  const filtradas = reservas.filter((r) => !laboratorioId || r.laboratorioId === Number(laboratorioId))
  const reservasDia = filtradas.filter((r) => r.fecha === fecha)
  const labsVisibles = laboratorios.filter((l) => !laboratorioId || l.id === Number(laboratorioId))
  const [anio, numeroMes] = mes.split('-').map(Number)
  const primerDia = new Date(anio, numeroMes - 1, 1)
  const desplazamiento = (primerDia.getDay() + 6) % 7
  const diasMes = new Date(anio, numeroMes, 0).getDate()
  const celdas = Math.ceil((desplazamiento + diasMes) / 7) * 7
  const nombreMes = primerDia.toLocaleDateString('es-CR', { month: 'long', year: 'numeric' })

  function cambiarMes(delta) {
    const siguiente = new Date(anio, numeroMes - 1 + delta, 1)
    const nuevaFecha = fechaLocal(siguiente)
    setMes(nuevaFecha.slice(0, 7))
    setFecha(nuevaFecha)
    setPorCancelar(null)
  }

  function elegirFecha(nuevaFecha) {
    if (!nuevaFecha) return
    setFecha(nuevaFecha)
    setMes(nuevaFecha.slice(0, 7))
    setPorCancelar(null)
  }

  // Reutiliza el mismo PATCH de HU8; el backend decide si el usuario puede
  // cancelar la reserva (dueño o Administrador).
  async function confirmarCancelacion(id) {
    if (cancelando) return
    setCancelando(true)
    setErrorAccion('')
    setMensaje('')

    const respuesta = await cancelarReserva(id)

    if (respuesta.exito) {
      setMensaje(respuesta.mensaje || 'Reserva cancelada correctamente.')
      setPorCancelar(null)
      setCargando(true)
      setIntento((n) => n + 1)
    } else {
      setErrorAccion(respuesta.mensaje)
    }

    setCancelando(false)
  }

  const errorVisible = errorReservas || errorLaboratorios || errorAccion

  return (
    <section className="labs calendario" aria-labelledby="calendario-titulo">
      <h2 id="calendario-titulo" className="labs-titulo">Calendario de reservas</h2>
      <p className="labs-item-detalle">Seleccione un día para ver las horas ocupadas de cada laboratorio.</p>
      <p className="labs-item-detalle">Las reservas se consultan en el servidor y se actualizan al cancelar.</p>
      <div className="labs-form">
        <label className="labs-campo">
          Laboratorio
          <select value={laboratorioId} onChange={(e) => { setLaboratorioId(e.target.value); setPorCancelar(null) }}>
            <option value="">Todos los laboratorios</option>
            {laboratorios.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
          </select>
        </label>
        <label className="labs-campo">
          Ir a una fecha
          <input type="date" value={fecha} onChange={(e) => elegirFecha(e.target.value)} />
        </label>
        <button type="button" className="labs-accion-secundaria" onClick={() => elegirFecha(fechaLocal())}>Hoy</button>
      </div>

      {errorVisible && (
        <p className="labs-mensaje labs-mensaje-error" role="alert">{errorVisible}</p>
      )}
      {mensaje && <p className="labs-mensaje labs-mensaje-ok" role="status">{mensaje}</p>}
      {cargando && <p className="labs-mensaje" role="status">Cargando reservas...</p>}

      <div className="calendario-mes">
        <div className="calendario-navegacion">
          <button type="button" className="labs-accion-secundaria" aria-label="Mes anterior" onClick={() => cambiarMes(-1)}>←</button>
          <h3 aria-live="polite">{nombreMes}</h3>
          <button type="button" className="labs-accion-secundaria" aria-label="Mes siguiente" onClick={() => cambiarMes(1)}>→</button>
        </div>
        <div className="calendario-cuadricula" role="group" aria-label={`Días de ${nombreMes}`}>
          {DIAS.map((dia) => <span className="calendario-semana" key={dia}>{dia}</span>)}
          {Array.from({ length: celdas }, (_, i) => {
            const dia = i - desplazamiento + 1
            if (dia < 1 || dia > diasMes) return <span key={`vacio-${i}`} aria-hidden="true" />
            const fechaDia = `${mes}-${String(dia).padStart(2, '0')}`
            const cantidad = filtradas.filter((r) => r.fecha === fechaDia).length
            return (
              <button
                key={fechaDia} type="button" className="calendario-dia"
                aria-pressed={fecha === fechaDia} aria-current={fechaDia === fechaLocal() ? 'date' : undefined}
                aria-label={`${dia} de ${nombreMes}, ${cantidad} reservas`}
                onClick={() => elegirFecha(fechaDia)}
              >
                <span>{dia}</span>
                {cantidad > 0 && <span className="calendario-cantidad">{cantidad}<span className="calendario-etiqueta"> {cantidad === 1 ? 'reserva' : 'reservas'}</span></span>}
              </button>
            )
          })}
        </div>
      </div>

      <div className="calendario-agenda" aria-live="polite">
        <h3>{formatoFecha.format(new Date(`${fecha}T12:00:00`))}</h3>
        <p className="labs-item-detalle">{reservasDia.length} {reservasDia.length === 1 ? 'reserva registrada' : 'reservas registradas'}</p>
        {errorReservas ? null : reservasDia.length === 0 ? (
          <p className="labs-mensaje">No hay reservas registradas para este día y filtro.</p>
        ) : (
          <ul className="labs-lista">
            {reservasDia.map((r) => {
              const nombreLaboratorio = laboratorios.find((l) => l.id === r.laboratorioId)?.nombre || r.laboratorio || `Laboratorio ${r.laboratorioId}`
              return (
                <li key={r.id} className="calendario-reserva">
                  <div>
                    <p className="calendario-hora">{r.horaInicio} – {r.horaFin}</p>
                    <h4>{nombreLaboratorio}</h4>
                    <p className="labs-item-detalle">Responsable: {r.responsable || 'Sin especificar'}</p>
                  </div>
                  {esAdministrador && (porCancelar === r.id ? (
                    <div className="calendario-confirmacion">
                      <p>¿Cancelar esta reserva de {r.horaInicio} a {r.horaFin}? El horario quedará libre.</p>
                      <button type="button" className="labs-accion-secundaria calendario-eliminar" disabled={cancelando} onClick={() => confirmarCancelacion(r.id)}>{cancelando ? 'Cancelando…' : 'Confirmar cancelación'}</button>
                      <button type="button" className="labs-accion-secundaria" disabled={cancelando} onClick={() => setPorCancelar(null)}>Conservar reserva</button>
                    </div>
                  ) : (
                    <button type="button" className="labs-accion-secundaria calendario-eliminar" aria-label={`Cancelar reserva de ${r.horaInicio} a ${r.horaFin} en ${nombreLaboratorio}`} onClick={() => setPorCancelar(r.id)}>Cancelar reserva</button>
                  ))}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {!errorReservas && labsVisibles.length > 0 && (
        <details className="calendario-horario">
          <summary>Ver horario completo del día ({HORA_APERTURA}–{HORA_CIERRE})</summary>
          <div className="calendario-tabla-contenedor">
            <table>
              <caption>Franjas de media hora para el día seleccionado</caption>
              <thead><tr><th scope="col">Hora</th>{labsVisibles.map((l) => <th scope="col" key={l.id}>{l.nombre}</th>)}</tr></thead>
              <tbody>
                {HORAS_INICIO.map((hora, i) => (
                  <tr key={hora}>
                    <th scope="row">{hora}–{HORAS_INICIO[i + 1] || HORA_CIERRE}</th>
                    {labsVisibles.map((l) => {
                      const ocupada = reservasDia.some((r) => r.laboratorioId === l.id && r.horaInicio <= hora && hora < r.horaFin)
                      const deshabilitado = l.estado !== 'Habilitado'
                      return <td key={l.id} className={deshabilitado ? 'calendario-off' : ocupada ? 'calendario-ocupado' : 'calendario-libre'}>{deshabilitado ? 'Fuera de servicio' : ocupada ? 'Ocupado' : 'Libre'}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  )
}

export default CalendarioReservas
