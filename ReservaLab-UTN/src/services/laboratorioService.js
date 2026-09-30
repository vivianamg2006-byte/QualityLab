const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
const USAR_MOCK = import.meta.env.VITE_USAR_MOCK === 'true'

const MENSAJE_SIN_CONEXION =
  'No se pudo conectar con el servidor. Verifique que el backend esté ejecutándose.'

// Datos simulados: solo se usan si VITE_USAR_MOCK=true (útil si el backend no está listo).
const LABORATORIOS_MOCK = [
  { id: 1, nombre: 'Laboratorio de Redes', ubicacion: 'Edificio A, piso 1', capacidad: 20, estado: 'Habilitado' },
  { id: 2, nombre: 'Laboratorio de Software', ubicacion: 'Edificio A, piso 2', capacidad: 25, estado: 'Habilitado' },
  { id: 3, nombre: 'Laboratorio de Hardware', ubicacion: 'Edificio B, piso 1', capacidad: 15, estado: 'Fuera de servicio' },
]

async function leerJson(respuesta) {
  return respuesta.json().catch(() => ({}))
}

// HU-2: GET /api/laboratorios
export async function obtenerLaboratorios() {
  if (USAR_MOCK) return { exito: true, laboratorios: LABORATORIOS_MOCK }

  try {
    const respuesta = await fetch(`${API_URL}/api/laboratorios`)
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
    const ocupado = fecha === '2026-10-01' && horaInicio < '10:00' && horaFin > '08:00'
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
      `${API_URL}/api/laboratorios/${id}/disponibilidad?${parametros}`
    )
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
