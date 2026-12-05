import { obtenerToken, cerrarSesion, obtenerSesion } from './authService'
import { LABORATORIOS_MOCK } from '../data/laboratorios'
import { registrarLocal, eliminarLocal, leerReservasDeUsuario } from './reservasLocales'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
const USAR_MOCK = import.meta.env.VITE_USAR_MOCK === 'true'

const MENSAJE_SIN_CONEXION =
  'No se pudo conectar con el servidor. Verifique que el backend esté ejecutándose.'
const MENSAJE_SESION_EXPIRADA =
  'Su sesión expiró o no es válida. Por favor inicie sesión nuevamente.'

// HU-4: POST /api/reservas
// El responsable NO se envía: el backend lo toma del token del usuario autenticado.
export async function registrarReserva({ laboratorioId, fecha, horaInicio, horaFin }) {
  if (USAR_MOCK) {
    const laboratorio = LABORATORIOS_MOCK.find((l) => l.id === Number(laboratorioId))
    return registrarLocal({ laboratorioId, fecha, horaInicio, horaFin }, obtenerSesion(), laboratorio)
  }

  try {
    const token = obtenerToken()
    const respuesta = await fetch(`${API_URL}/api/reservas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ laboratorioId, fecha, horaInicio, horaFin }),
    })

    if (respuesta.status === 401) {
      cerrarSesion()
      return { exito: false, mensaje: MENSAJE_SESION_EXPIRADA, sesionExpirada: true }
    }

    const datos = await respuesta.json().catch(() => ({}))

    if (respuesta.ok) {
      return { exito: true, mensaje: datos.mensaje, reserva: datos.reserva }
    }

    return {
      exito: false,
      mensaje: datos.mensaje || 'No se pudo registrar la reserva.',
      conflicto: respuesta.status === 409,
    }
  } catch {
    return { exito: false, mensaje: MENSAJE_SIN_CONEXION }
  }
}

// HU-7: GET /api/reservas/mis-reservas
// El backend filtra por el usuario del token: el frontend no envía ningún usuario.
export async function obtenerMisReservas() {
  if (USAR_MOCK) {
    try {
      return { exito: true, reservas: leerReservasDeUsuario(obtenerSesion()?.usuario) }
    } catch {
      return { exito: false, mensaje: 'No se pudieron leer las reservas guardadas en este navegador.' }
    }
  }

  try {
    const token = obtenerToken()
    const respuesta = await fetch(`${API_URL}/api/reservas/mis-reservas`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })

    if (respuesta.status === 401) {
      cerrarSesion()
      return { exito: false, mensaje: MENSAJE_SESION_EXPIRADA, sesionExpirada: true }
    }

    const datos = await respuesta.json().catch(() => ({}))

    if (respuesta.ok) {
      return { exito: true, reservas: Array.isArray(datos) ? datos : [] }
    }

    return { exito: false, mensaje: datos.mensaje || 'No se pudieron cargar sus reservas.' }
  } catch {
    return { exito: false, mensaje: MENSAJE_SIN_CONEXION }
  }
}

// Calendario: GET /api/reservas
// Consulta las reservas activas reales guardadas en SQL Server, no localStorage.
export async function obtenerReservasCalendario() {
  try {
    const token = obtenerToken()
    const respuesta = await fetch(`${API_URL}/api/reservas`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })

    if (respuesta.status === 401) {
      cerrarSesion()
      return { exito: false, mensaje: MENSAJE_SESION_EXPIRADA, sesionExpirada: true }
    }

    const datos = await respuesta.json().catch(() => ({}))

    if (respuesta.ok) {
      return { exito: true, reservas: Array.isArray(datos) ? datos : [] }
    }

    return {
      exito: false,
      mensaje: datos.mensaje || 'No se pudieron cargar las reservas del calendario.',
    }
  } catch {
    return { exito: false, mensaje: MENSAJE_SIN_CONEXION }
  }
}

export async function eliminarReserva(id) {
  return eliminarLocal(id, obtenerSesion())
}

// HU-8: PATCH /api/reservas/:id/cancelar
// El backend valida que el usuario sea el dueño de la reserva o administrador.
export async function cancelarReserva(id) {
  if (USAR_MOCK) {
    return eliminarReserva(id)
  }

  try {
    const token = obtenerToken()
    const respuesta = await fetch(`${API_URL}/api/reservas/${id}/cancelar`, {
      method: 'PATCH',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })

    if (respuesta.status === 401) {
      cerrarSesion()
      return { exito: false, mensaje: MENSAJE_SESION_EXPIRADA, sesionExpirada: true }
    }

    const datos = await respuesta.json().catch(() => ({}))

    if (respuesta.ok) {
      return { exito: true, mensaje: datos.mensaje, reserva: datos.reserva }
    }

    return { exito: false, mensaje: datos.mensaje || 'No se pudo cancelar la reserva.' }
  } catch {
    return { exito: false, mensaje: MENSAJE_SIN_CONEXION }
  }
}