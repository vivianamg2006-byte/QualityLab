import { HORA_APERTURA, HORA_CIERRE, DURACION_MAXIMA_MINUTOS } from '../utils/horario.js'

export const RESERVAS_KEY = 'qualitylab_reservas'
export const RESERVAS_EVENTO = 'qualitylab-reservas-actualizadas'

export function fechaLocal(fecha = new Date()) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`
}

function ordenarPorFecha(reservas) {
  return reservas.sort((a, b) => `${a.fecha} ${a.horaInicio}`.localeCompare(`${b.fecha} ${b.horaInicio}`))
}

// Lee y valida todo lo guardado (activas y canceladas).
function leerTodas() {
  const reservas = JSON.parse(localStorage.getItem(RESERVAS_KEY) || '[]')
  if (!Array.isArray(reservas) || reservas.some((r) =>
    !r || !r.id || !Number.isInteger(r.laboratorioId) ||
    typeof r.fecha !== 'string' || typeof r.horaInicio !== 'string' || typeof r.horaFin !== 'string'
  )) {
    throw new Error('No se pudieron leer las reservas guardadas. No se modificaron los datos.')
  }
  return reservas
}

export function leerReservas() {
  return ordenarPorFecha(leerTodas().filter((r) => r.estado !== 'Cancelada'))
}

// HU-7 (modo mock): reservas del usuario, activas y canceladas, ordenadas por fecha y hora.
export function leerReservasDeUsuario(usuario) {
  return ordenarPorFecha(leerTodas().filter((r) => r.responsable === usuario))
}

export function buscarConflicto({ laboratorioId, fecha, horaInicio, horaFin }, reservas = leerReservas()) {
  return reservas.find((r) =>
    r.laboratorioId === Number(laboratorioId) && r.fecha === fecha &&
    horaInicio < r.horaFin && r.horaInicio < horaFin
  )
}

function guardarReservas(reservas) {
  localStorage.setItem(RESERVAS_KEY, JSON.stringify(reservas))
  window.dispatchEvent(new Event(RESERVAS_EVENTO))
}

// Una sola escritura a la vez entre pestañas del mismo navegador.
async function conBloqueo(operacion) {
  const fallo = () => ({ exito: false, mensaje: 'No se pudieron leer o guardar las reservas en este navegador. Compruebe que el almacenamiento esté disponible.' })
  const ejecutar = () => {
    try {
      return operacion()
    } catch {
      return fallo()
    }
  }
  try {
    if (globalThis.navigator?.locks) {
      return await navigator.locks.request(RESERVAS_KEY, ejecutar)
    }
    return ejecutar()
  } catch {
    return fallo()
  }
}

function validar(datos, usuario, laboratorio) {
  if (!usuario?.usuario) return 'Debe iniciar sesión para registrar una reserva.'
  if (!laboratorio || laboratorio.estado !== 'Habilitado') return 'El laboratorio está fuera de servicio o no existe y no se puede reservar.'
  const { fecha, horaInicio, horaFin } = datos
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '') ||
    !/^([01]\d|2[0-3]):(00|30)$/.test(horaInicio || '') ||
    !/^([01]\d|2[0-3]):(00|30)$/.test(horaFin || '')) {
    return 'Indique una fecha válida y horas en intervalos de media hora.'
  }
  const [anio, mes, dia] = fecha.split('-').map(Number)
  if (fechaLocal(new Date(anio, mes - 1, dia)) !== fecha) return 'La fecha indicada no es válida.'
  if (fecha < fechaLocal()) return 'No se pueden registrar reservas en fechas anteriores a la fecha actual.'
  if (horaFin <= horaInicio) return 'La hora final debe ser posterior a la hora inicial.'
  if (horaInicio < HORA_APERTURA || horaFin > HORA_CIERRE) return `El laboratorio solo puede reservarse entre las ${HORA_APERTURA} y las ${HORA_CIERRE}.`
  const minutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3))
  if (minutos(horaFin) - minutos(horaInicio) > DURACION_MAXIMA_MINUTOS) return 'Una reserva no puede superar la duración máxima de 4 horas.'
  return null
}

export async function registrarLocal(datos, usuario, laboratorio) {
  const mensaje = validar(datos, usuario, laboratorio)
  if (mensaje) return { exito: false, mensaje }
  return conBloqueo(() => {
    const reservas = leerReservas()
    const conflicto = buscarConflicto(datos, reservas)
    if (conflicto) {
      return {
        exito: false, conflicto: true,
        mensaje: `Horario no disponible: el laboratorio ya está reservado el ${conflicto.fecha} de ${conflicto.horaInicio} a ${conflicto.horaFin}. Elija otro horario.`,
      }
    }
    const reserva = {
      id: crypto.randomUUID(), laboratorioId: laboratorio.id, laboratorio: laboratorio.nombre,
      fecha: datos.fecha, horaInicio: datos.horaInicio, horaFin: datos.horaFin,
      responsable: usuario.usuario, estado: 'Activa',
    }
    guardarReservas([...reservas, reserva])
    return { exito: true, mensaje: 'Reserva registrada correctamente.', reserva }
  })
}

export async function eliminarLocal(id, usuario) {
  if (!usuario?.usuario || usuario.rol !== 'Administrador') {
    return { exito: false, mensaje: 'Solo un administrador puede eliminar reservas.' }
  }
  return conBloqueo(() => {
    const reservas = leerReservas()
    if (!reservas.some((r) => r.id === id)) return { exito: false, mensaje: 'La reserva ya no existe. Actualice el calendario.' }
    guardarReservas(reservas.filter((r) => r.id !== id))
    return { exito: true, mensaje: 'Reserva eliminada. El horario vuelve a estar disponible.' }
  })
}
