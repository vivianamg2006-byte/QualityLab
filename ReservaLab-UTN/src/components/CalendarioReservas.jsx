import { useEffect, useState } from 'react'
import { obtenerLaboratorios } from '../services/laboratorioService'
import { eliminarReserva } from '../services/reservaService'
import { fechaLocal, leerReservas, RESERVAS_EVENTO, RESERVAS_KEY } from '../services/reservasLocales'
import { HORAS_INICIO, HORA_APERTURA, HORA_CIERRE } from '../utils/horario'
import './CalendarioReservas.css'

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const formatoFecha = new Intl.DateTimeFormat('es-CR', { dateStyle: 'full' })

function leerEstado() {
  try {
    return { reservas: leerReservas(), error: '' }
  } catch {
    return { reservas: [], error: 'No se pudieron leer las reservas guardadas. Intente actualizar la página.' }
  }
}

function CalendarioReservas({ usuario }) {
  const [fecha, setFecha] = useState(fechaLocal)
  const [mes, setMes] = useState(() => fechaLocal().slice(0, 7))
  const [laboratorioId, setLaboratorioId] = useState('')
  const [laboratorios, setLaboratorios] = useState([])
  const [estado, setEstado] = useState(leerEstado)
  const [errorLaboratorios, setErrorLaboratorios] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [errorAccion, setErrorAccion] = useState('')
  const [porEliminar, setPorEliminar] = useState(null)
  const [eliminando, setEliminando] = useState(false)
  const esAdministrador = usuario.rol === 'Administrador'

  useEffect(() => {
    let activo = true
    obtenerLaboratorios().then((respuesta) => {
      if (!activo) return
      if (respuesta.exito) setLaboratorios(respuesta.laboratorios)
      else setErrorLaboratorios(respuesta.mensaje)
    })
    const actualizar = () => setEstado(leerEstado())
    const cambioStorage = (evento) => {
      if (evento.key === RESERVAS_KEY || evento.key === null) actualizar()
    }
    window.addEventListener(RESERVAS_EVENTO, actualizar)
    window.addEventListener('storage', cambioStorage)
    window.addEventListener('focus', actualizar)
    return () => {
      activo = false
      window.removeEventListener(RESERVAS_EVENTO, actualizar)
      window.removeEventListener('storage', cambioStorage)
      window.removeEventListener('focus', actualizar)
    }
  }, [])

  const filtradas = estado.reservas.filter((r) => !laboratorioId || r.laboratorioId === Number(laboratorioId))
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
    setPorEliminar(null)
  }

  function elegirFecha(nuevaFecha) {
    if (!nuevaFecha) return
    setFecha(nuevaFecha)
    setMes(nuevaFecha.slice(0, 7))
    setPorEliminar(null)
  }

  async function confirmarEliminacion(id) {
    if (eliminando) return
    setEliminando(true)
    setErrorAccion('')
    setMensaje('')
    const respuesta = await eliminarReserva(id)
    if (respuesta.exito) {
      setEstado(leerEstado())
      setMensaje(respuesta.mensaje)
      setPorEliminar(null)
    } else setErrorAccion(respuesta.mensaje)
    setEliminando(false)
  }

  return (
    <section className="labs calendario" aria-labelledby="calendario-titulo">
      <h2 id="calendario-titulo" className="labs-titulo">Calendario de reservas</h2>
      <p className="labs-item-detalle">Seleccione un día para ver las horas ocupadas de cada laboratorio.</p>
      <p className="labs-item-detalle">Las reservas de este calendario se conservan en este navegador.</p>
      <div className="labs-form">
        <label className="labs-campo">
          Laboratorio
          <select value={laboratorioId} onChange={(e) => { setLaboratorioId(e.target.value); setPorEliminar(null) }}>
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

      {(estado.error || errorLaboratorios || errorAccion) && (
        <p className="labs-mensaje labs-mensaje-error" role="alert">{estado.error || errorLaboratorios || errorAccion}</p>
      )}
      {mensaje && <p className="labs-mensaje labs-mensaje-ok" role="status">{mensaje}</p>}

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
        {estado.error ? null : reservasDia.length === 0 ? (
          <p className="labs-mensaje">No hay reservas registradas para este día y filtro.</p>
        ) : (
          <ul className="labs-lista">
            {reservasDia.map((r) => (
              <li key={r.id} className="calendario-reserva">
                <div>
                  <p className="calendario-hora">{r.horaInicio} – {r.horaFin}</p>
                  <h4>{laboratorios.find((l) => l.id === r.laboratorioId)?.nombre || r.laboratorio || `Laboratorio ${r.laboratorioId}`}</h4>
                  <p className="labs-item-detalle">Responsable: {r.responsable || 'Sin especificar'}</p>
                </div>
                {esAdministrador && (porEliminar === r.id ? (
                  <div className="calendario-confirmacion">
                    <p>¿Eliminar esta reserva de {r.horaInicio} a {r.horaFin}? El horario quedará libre.</p>
                    <button type="button" className="labs-accion-secundaria calendario-eliminar" disabled={eliminando} onClick={() => confirmarEliminacion(r.id)}>{eliminando ? 'Eliminando…' : 'Confirmar eliminación'}</button>
                    <button type="button" className="labs-accion-secundaria" disabled={eliminando} onClick={() => setPorEliminar(null)}>Conservar reserva</button>
                  </div>
                ) : (
                  <button type="button" className="labs-accion-secundaria calendario-eliminar" aria-label={`Eliminar reserva de ${r.horaInicio} a ${r.horaFin} en ${r.laboratorio}`} onClick={() => setPorEliminar(r.id)}>Eliminar reserva</button>
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>

      {!estado.error && labsVisibles.length > 0 && (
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
