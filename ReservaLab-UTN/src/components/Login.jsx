import { useState } from 'react'
import { iniciarSesion } from '../services/authService'
import logoUTN from '../assets/images/Logo_Universidad_Técinca_Nacional_(Costa_Rica).svg'
import ThemeToggle from './ThemeToggle'

function Login({ onLogin }) {
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [mostrarContrasena, setMostrarContrasena] = useState(false)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const [intentosFallidos, setIntentosFallidos] = useState(0)

  async function manejarEnvio(e) {
    e.preventDefault()

    if (cargando) return

    const correoLimpio = correo.trim()

    if (!correoLimpio) {
      setError('Debe ingresar su correo electrónico.')
      return
    }

    if (!contrasena) {
      setError('Debe ingresar su contraseña.')
      return
    }

    setError('')
    setCargando(true)

    try {
      const resultado = await iniciarSesion(correoLimpio, contrasena)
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
      <ThemeToggle className="login-theme-toggle" />
      <div className="login-shell">
        <aside className="login-visual">
          <div className="login-visual-top">
            <div className="login-logo-chip">
              <img
                src={logoUTN}
                alt="Logo de la Universidad Técnica Nacional"
              />
            </div>
            <div className="login-visual-heading">
              <h1 className="login-visual-title">QualityLab</h1>
              <p className="login-visual-subtitle">
                Sistema de Reservas de Laboratorios
              </p>
            </div>
          </div>

          <div className="login-features">
            <div className="login-feature">
              <span className="login-feature-icon">
                <IconoCalendario />
              </span>
              <span>Reserva de laboratorios en línea</span>
            </div>
            <div className="login-feature">
              <span className="login-feature-icon">
                <IconoReloj />
              </span>
              <span>Consulta horarios y disponibilidad</span>
            </div>
            <div className="login-feature">
              <span className="login-feature-icon">
                <IconoEscudo />
              </span>
              <span>Acceso seguro y centralizado</span>
            </div>
          </div>

          <p className="login-visual-footer">Universidad Técnica Nacional</p>
        </aside>

        <section className="login-form-panel" aria-labelledby="login-title">
          <form
            className="login-form"
            onSubmit={manejarEnvio}
            noValidate
            aria-busy={cargando}
            aria-describedby={error ? 'login-error' : undefined}
          >
            <div className="login-form-heading">
              <h2 id="login-title" className="login-form-title">
                Iniciar sesión
              </h2>
              <p className="login-form-subtitle">
                Ingrese sus credenciales para acceder al sistema.
              </p>
            </div>

            <div className="field">
              <label htmlFor="correo">Correo electrónico</label>
              <input
                id="correo"
                name="correo"
                type="email"
                autoComplete="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="nombre@correo.com"
                disabled={cargando}
                required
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
                  required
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
              <p id="login-error" role="alert" className="login-error">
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
      </div>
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

function IconoCalendario() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}

function IconoReloj() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

function IconoEscudo() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  )
}

export default Login
