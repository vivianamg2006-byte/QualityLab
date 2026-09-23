import { useState } from 'react'
import { iniciarSesion } from '../services/authService'

function Login({ onLogin }) {
  const [usuario, setUsuario] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [mostrarContrasena, setMostrarContrasena] = useState(false)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const [intentosFallidos, setIntentosFallidos] = useState(0)

  async function manejarEnvio(e) {
    e.preventDefault()

    if (cargando) return

    const usuarioLimpio = usuario.trim()

    if (!usuarioLimpio) {
      setError('Debe ingresar su usuario.')
      return
    }

    if (!contrasena) {
      setError('Debe ingresar su contraseña.')
      return
    }

    setError('')
    setCargando(true)

    try {
      const resultado = await iniciarSesion(usuarioLimpio, contrasena)
      if (resultado.exito) {
        setIntentosFallidos(0)
        onLogin(resultado.usuario)
      } else {
        setError(resultado.mensaje)
        if (resultado.esRechazoBackend) {
          setIntentosFallidos((n) => n + 1)
        }
      }
    } finally {
      setCargando(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-banner">
          <h1 className="brand-name">QualityLab</h1>
          <p className="brand-subtitle">Sistema de Reservas de Laboratorios</p>
          <p className="brand-uni">Universidad Técnica Nacional</p>
        </div>

        <form className="login-form" onSubmit={manejarEnvio} noValidate>
          <h2 id="login-title" className="login-title">
            Iniciar sesión
          </h2>

          <div className="field">
            <label htmlFor="usuario">Usuario</label>
            <input
              id="usuario"
              name="usuario"
              type="text"
              autoComplete="username"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              placeholder="Ingrese su usuario"
              disabled={cargando}
            />
          </div>

          <div className="field">
            <label htmlFor="contrasena">Contraseña</label>
            <div className="password-wrapper">
              <input
                id="contrasena"
                name="contrasena"
                type={mostrarContrasena ? 'text' : 'password'}
                autoComplete="current-password"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                placeholder="Ingrese su contraseña"
                disabled={cargando}
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setMostrarContrasena((v) => !v)}
                aria-label={
                  mostrarContrasena
                    ? 'Ocultar contraseña'
                    : 'Mostrar contraseña'
                }
                aria-pressed={mostrarContrasena}
                disabled={cargando}
              >
                {mostrarContrasena ? <IconoOculto /> : <IconoVisible />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="login-error">
              {error}
            </p>
          )}

          {intentosFallidos >= 3 && (
            <p role="alert" className="login-warning">
              Ha realizado 3 intentos fallidos consecutivos. Por seguridad,
              verifique sus credenciales antes de intentarlo nuevamente.
            </p>
          )}

          <button
            type="submit"
            className="login-button"
            disabled={cargando}
          >
            {cargando ? 'Iniciando sesión…' : 'Iniciar sesión'}
          </button>
        </form>
      </section>
    </main>
  )
}

function IconoVisible() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function IconoOculto() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  )
}

export default Login