import { obtenerToken, cerrarSesion, obtenerSesion } from './authService'
import { LABORATORIOS_MOCK } from '../data/laboratorios'
import { registrarLocal, eliminarLocal } from './reservasLocales'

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

export async function eliminarReserva(id) {
  return eliminarLocal(id, obtenerSesion())
}
