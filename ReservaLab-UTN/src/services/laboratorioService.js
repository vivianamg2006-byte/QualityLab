import { obtenerToken, cerrarSesion } from './authService'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
const USAR_MOCK = import.meta.env.VITE_USAR_MOCK === 'true'

const MENSAJE_SIN_CONEXION =
  'No se pudo conectar con el servidor. Verifique que el backend esté ejecutándose.'
const MENSAJE_SESION_EXPIRADA =
  'Su sesión expiró o no es válida. Por favor inicie sesión nuevamente.'

// Datos simulados: solo se usan si VITE_USAR_MOCK=true (útil si el backend no está listo).
const LABORATORIOS_MOCK = [
  { id: 1, nombre: 'Laboratorio de Redes', ubicacion: 'Edificio A, piso 1', capacidad: 20, estado: 'Habilitado' },
  { id: 2, nombre: 'Laboratorio de Software', ubicacion: 'Edificio A, piso 2', capacidad: 25, estado: 'Habilitado' },
  { id: 3, nombre: 'Laboratorio de Hardware', ubicacion: 'Edificio B, piso 1', capacidad: 15, estado: 'Fuera de servicio' },
]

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

// HU-3: GET /api/laboratorios/{id}/disponibilidad?fecha=&horaInicio=&horaFin=
export async function consultarDisponibilidad(id, fecha, horaInicio, horaFin) {
  if (USAR_MOCK) {
    const ocupado =
      id === 1 && fecha === '2026-10-01' && horaInicio < '10:00' && horaFin > '08:00'
    const lab = LABORATORIOS_MOCK.find((l) => l.id === id)
    return {
      exito: true,
      disponible: !ocupado,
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