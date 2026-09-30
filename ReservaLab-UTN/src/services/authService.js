const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
const SESSION_KEY = 'qualitylab_sesion'
const TOKEN_KEY = 'qualitylab_token'

export async function iniciarSesion(usuario, password) {
  try {
    const respuesta = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ usuario, password }),
    })

    const datos = await respuesta.json().catch(() => ({}))

    if (respuesta.ok) {
      guardarSesion(datos.usuario)
      guardarToken(datos.token)
      return { exito: true, usuario: datos.usuario }
    }

    return {
      exito: false,
      esRechazoBackend: true,
      mensaje:
        datos.mensaje || 'No se pudo iniciar sesión. Inténtelo de nuevo.',
    }
  } catch {
    return {
      exito: false,
      mensaje:
        'No se pudo conectar con el servidor. Verifique que el backend esté ejecutándose.',
    }
  }
}

export function guardarSesion(usuario) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(usuario))
}

export function obtenerSesion() {
  try {
    const guardado = sessionStorage.getItem(SESSION_KEY)
    return guardado ? JSON.parse(guardado) : null
  } catch {
    return null
  }
}

export function guardarToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token)
}

export function obtenerToken() {
  return sessionStorage.getItem(TOKEN_KEY)
}

export function cerrarSesion() {
  sessionStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(TOKEN_KEY)
}