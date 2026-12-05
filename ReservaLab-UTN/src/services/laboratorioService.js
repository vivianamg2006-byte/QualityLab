import { obtenerToken, cerrarSesion } from './authService'
import { LABORATORIOS_MOCK } from '../data/laboratorios'
import { buscarConflicto, fechaLocal } from './reservasLocales'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
const USAR_MOCK = import.meta.env.VITE_USAR_MOCK === 'true'

const MENSAJE_SIN_CONEXION =
  'No se pudo conectar con el servidor. Verifique que el backend esté ejecutándose.'
const MENSAJE_SESION_EXPIRADA =
  'Su sesión expiró o no es válida. Por favor inicie sesión nuevamente.'

// Datos simulados: solo se usan si VITE_USAR_MOCK=true (útil si el backend no está listo).

function headersAutenticados() {
  const token = obtenerToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function leerJson(respuesta) {
  return respuesta.json().catch(() => ({}))
}

// RNF1: si el backend rechaza por sesión inválida/expirada (401), cerramos
// la sesión local para forzar el regreso al login.
function manejarNoAutorizado(respuesta) {
  if (respuesta.status === 401) {
    cerrarSesion()
    return MENSAJE_SESION_EXPIRADA
  }
  return null
}

function filtrarMock({ estado, ubicacion }) {
  return LABORATORIOS_MOCK.filter(
    (l) =>
      (!estado || l.estado === estado) &&
      (!ubicacion || l.ubicacion.toLowerCase().includes(ubicacion.toLowerCase()))
  )
}

// HU-2: GET /api/laboratorios?estado=&ubicacion=
export async function obtenerLaboratorios({ estado = '', ubicacion = '' } = {}) {
  if (USAR_MOCK) {
    return { exito: true, laboratorios: filtrarMock({ estado, ubicacion }) }
  }

  const parametros = new URLSearchParams()
  if (estado) parametros.set('estado', estado)
  if (ubicacion.trim()) parametros.set('ubicacion', ubicacion.trim())
  const consulta = parametros.toString() ? `?${parametros}` : ''

  try {
    const respuesta = await fetch(`${API_URL}/api/laboratorios${consulta}`, {
      headers: headersAutenticados(),
    })

    const mensajeSesion = manejarNoAutorizado(respuesta)
    if (mensajeSesion) return { exito: false, mensaje: mensajeSesion, sesionExpirada: true }

    const datos = await leerJson(respuesta)

    if (respuesta.ok) {
      return { exito: true, laboratorios: Array.isArray(datos) ? datos : [] }
    }
    return {
      exito: false,
      mensaje: datos.mensaje || 'No se pudo cargar la lista de laboratorios.',
    }
  } catch {
    return { exito: false, mensaje: MENSAJE_SIN_CONEXION }
  }
}

// HU-9: PATCH /api/laboratorios/{id}/estado (solo Administrador)
export async function actualizarEstadoLaboratorio(id, estado) {
  try {
    const respuesta = await fetch(`${API_URL}/api/laboratorios/${id}/estado`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...headersAutenticados(),
      },
      body: JSON.stringify({ estado }),
    })

    const mensajeSesion = manejarNoAutorizado(respuesta)
    if (mensajeSesion) return { exito: false, mensaje: mensajeSesion, sesionExpirada: true }

    const datos = await leerJson(respuesta)

    if (respuesta.ok) {
      return {
        exito: true,
        mensaje: datos.mensaje,
        laboratorio: datos.laboratorio,
      }
    }

    return {
      exito: false,
      mensaje: datos.mensaje || 'No se pudo actualizar el estado del laboratorio.',
    }
  } catch {
    return { exito: false, mensaje: MENSAJE_SIN_CONEXION }
  }
}

// HU-3: GET /api/laboratorios/{id}/disponibilidad?fecha=&horaInicio=&horaFin=
export async function consultarDisponibilidad(id, fecha, horaInicio, horaFin) {
  if (fecha && fecha < fechaLocal()) {
    return { exito: false, mensaje: 'No se puede consultar disponibilidad para fechas anteriores a hoy.' }
  }
  if (USAR_MOCK) {
    const lab = LABORATORIOS_MOCK.find((l) => l.id === Number(id))
    if (!lab) return { exito: false, mensaje: 'Laboratorio no encontrado.' }
    let ocupado
    try {
      ocupado = buscarConflicto({ laboratorioId: id, fecha, horaInicio, horaFin })
    } catch {
      return { exito: false, mensaje: 'No se pudieron leer las reservas guardadas en este navegador.' }
    }
    const fueraDeServicio = lab?.estado !== 'Habilitado'
    return {
      exito: true,
      disponible: !fueraDeServicio && !ocupado,
      ...(fueraDeServicio ? { motivo: 'FUERA_DE_SERVICIO' } : {}),
      laboratorio: { id, nombre: lab ? lab.nombre : `Laboratorio ${id}` },
      fecha,
      horaInicio,
      horaFin,
    }
  }

  try {
    const parametros = new URLSearchParams({ fecha, horaInicio, horaFin })
    const respuesta = await fetch(
      `${API_URL}/api/laboratorios/${id}/disponibilidad?${parametros}`,
      { headers: headersAutenticados() }
    )

    const mensajeSesion = manejarNoAutorizado(respuesta)
    if (mensajeSesion) return { exito: false, mensaje: mensajeSesion, sesionExpirada: true }

    const datos = await leerJson(respuesta)

    if (respuesta.ok) return { exito: true, ...datos }

    return {
      exito: false,
      mensaje: datos.mensaje || 'No se pudo consultar la disponibilidad.',
    }
  } catch {
    return { exito: false, mensaje: MENSAJE_SIN_CONEXION }
  }
}
