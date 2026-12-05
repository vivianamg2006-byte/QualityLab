import { useRef, useState } from 'react'
import { cerrarSesion } from '../services/authService'
import Laboratorios from './Laboratorios'
import CalendarioReservas from './CalendarioReservas'
import MisReservas from './MisReservasCancelables'
import AdministrarEstadoLaboratorios from './AdministrarEstadoLaboratorios'
import ThemeToggle from './ThemeToggle'
import logoUTN from '../assets/images/Logo_Universidad_Técinca_Nacional_(Costa_Rica).svg'

const SECCION_KEY = 'qualitylab_seccion'
const SECCIONES_VALIDAS = [
  'inicio',
  'laboratorios',
  'calendario',
  'mis-reservas',
  'estado-laboratorios',
]

function obtenerSeccionInicial(esAdministrador) {
  try {
    const seccionGuardada = sessionStorage.getItem(SECCION_KEY)
    if (seccionGuardada === 'estado-laboratorios' && !esAdministrador) {
      return 'inicio'
    }
    return SECCIONES_VALIDAS.includes(seccionGuardada)
      ? seccionGuardada
      : 'inicio'
  } catch {
    return 'inicio'
  }
}

function guardarSeccion(seccion) {
  try {
    sessionStorage.setItem(SECCION_KEY, seccion)
  } catch {
    // Si el navegador bloquea sessionStorage, la navegación sigue funcionando.
  }
}

function limpiarSeccion() {
  try {
    sessionStorage.removeItem(SECCION_KEY)
  } catch {
    // Ignorar si el navegador bloquea sessionStorage.
  }
}

function Dashboard({ usuario, onLogout }) {
  const esAdministrador = usuario.rol === 'Administrador'
  const [seccion, setSeccion] = useState(() => obtenerSeccionInicial(esAdministrador))
  const [verDetalleLab, setVerDetalleLab] = useState(false)
  const laboratoriosRef = useRef(null)

  function manejarCerrarSesion() {
    limpiarSeccion()
    cerrarSesion()
    onLogout()
  }

  function mostrarSeccion(destino) {
    if (destino === 'estado-laboratorios' && !esAdministrador) return
    // Al entrar a "Laboratorios" desde la navegación se muestra siempre el listado.
    if (destino === 'laboratorios') {
      laboratoriosRef.current?.volverALista()
    }
    guardarSeccion(destino)
    setSeccion(destino)
    document.getElementById('contenido-principal')?.focus()
  }

  return (
    <div className="dashboard-page">
      <a className="skip-link" href="#contenido-principal">
        Saltar al contenido principal
      </a>
      <header className="dashboard-header">
        <div className="dashboard-header-inner">
          <div className="dashboard-brand">
            <div className="dashboard-brand-logo">
              <img
                src={logoUTN}
                alt="Logo de la Universidad Técnica Nacional"
              />
            </div>
            <div className="dashboard-brand-text">
              <h1 className="brand-name">QualityLab</h1>
              <p className="brand-subtitle">Reservas de Laboratorios</p>
            </div>
          </div>

          <nav className="main-nav" aria-label="Navegación principal">
            <ul>
              <li>
                <button
                  type="button"
                  aria-current={seccion === 'inicio' ? 'page' : undefined}
                  onClick={() => mostrarSeccion('inicio')}
                >
                  <IconoInicio />
                  <span>Inicio</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  aria-current={seccion === 'laboratorios' ? 'page' : undefined}
                  onClick={() => mostrarSeccion('laboratorios')}
                >
                  <IconoLaboratorio />
                  <span>Laboratorios</span>
                </button>
              </li>
              <li>
                <button type="button" aria-current={seccion === 'calendario' ? 'page' : undefined} onClick={() => mostrarSeccion('calendario')}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18M8 15h2M14 15h2" /></svg>
                  <span>Calendario</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  aria-current={seccion === 'mis-reservas' ? 'page' : undefined}
                  onClick={() => mostrarSeccion('mis-reservas')}
                >
                  <IconoReservas />
                  <span>Mis reservas</span>
                </button>
              </li>
              {esAdministrador && (
                <li>
                  <button
                    type="button"
                    aria-current={seccion === 'estado-laboratorios' ? 'page' : undefined}
                    onClick={() => mostrarSeccion('estado-laboratorios')}
                  >
                    <IconoLaboratorio />
                    <span>Estado de laboratorios</span>
                  </button>
                </li>
              )}
            </ul>
          </nav>

          <div className="dashboard-actions">
            <ThemeToggle />
            <button
              type="button"
              className="logout-button"
              onClick={manejarCerrarSesion}
              aria-label="Cerrar sesión"
            >
              <IconoSalir />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </header>

      <main className="dashboard-body" id="contenido-principal" tabIndex="-1">
        <nav className="breadcrumb" aria-label="Ruta de navegación">
          <ol>
            <li aria-current={seccion === 'inicio' ? 'page' : undefined}>
              {seccion === 'inicio'
                ? 'Inicio'
                : <button type="button" onClick={() => mostrarSeccion('inicio')}>Inicio</button>}
            </li>
            {seccion === 'laboratorios' && (
              <li aria-current={verDetalleLab ? undefined : 'page'}>
                {verDetalleLab
                  ? (
                    <button
                      type="button"
                      onClick={() => {
                        laboratoriosRef.current?.volverALista()
                        document.getElementById('contenido-principal')?.focus()
                      }}
                    >
                      Laboratorios
                    </button>
                  )
                  : 'Laboratorios'}
              </li>
            )}
            {seccion === 'laboratorios' && verDetalleLab && (
              <li aria-current="page">Disponibilidad</li>
            )}
            {seccion === 'calendario' && <li aria-current="page">Calendario</li>}
            {seccion === 'mis-reservas' && <li aria-current="page">Mis reservas</li>}
            {seccion === 'estado-laboratorios' && <li aria-current="page">Estado de laboratorios</li>}
          </ol>
        </nav>
        {seccion === 'inicio' && (
          <>
            <section className="dashboard-hero">
              <div className="dashboard-hero-info">
                <p className="dashboard-hero-eyebrow">Bienvenido de nuevo</p>
                <h2 className="dashboard-welcome">{usuario.usuario}</h2>
                <span className="role-badge">{usuario.rol}</span>
                <p className="dashboard-hero-text">
                  Sistema de Reservas de Laboratorios de la Universidad Técnica
                  Nacional. Consulte la disponibilidad y registre su reserva en
                  pocos pasos.
                </p>
                <div className="dashboard-hero-actions">
                  <button
                    type="button"
                    className="hero-button"
                    onClick={() => mostrarSeccion('laboratorios')}
                  >
                    <IconoLaboratorio />
                    <span>Reservar un laboratorio</span>
                  </button>
                </div>
              </div>
              <div className="dashboard-hero-emblem" aria-hidden="true">
                <img src={logoUTN} alt="" />
              </div>
            </section>

            <section className="dashboard-grid" aria-label="Información de la sesión">
              <article className="dashboard-card">
                <div className="dashboard-card-icon">
                  <IconoModulo />
                </div>
                <h3 className="dashboard-card-title">
                  {esAdministrador ? 'Panel de administración' : 'Panel de usuario'}
                </h3>
                <p className="dashboard-card-text">
                  {esAdministrador
                    ? 'Consulte el calendario y elimine reservas para liberar los horarios de los laboratorios.'
                    : 'Consulte los horarios ocupados en el calendario, registre sus reservas y revise las que ya realizó en "Mis reservas".'}
                </p>
                <button
                  type="button"
                  className="dashboard-card-action"
                  onClick={() => mostrarSeccion('calendario')}
                >
                  <IconoLaboratorio />
                  <span>Ver calendario</span>
                </button>
              </article>

              <article className="dashboard-card">
                <div className="dashboard-card-icon">
                  <IconoSesion />
                </div>
                <h3 className="dashboard-card-title">Tu sesión</h3>
                <dl className="dashboard-list">
                  <div className="dashboard-list-row">
                    <dt>Usuario</dt>
                    <dd>{usuario.usuario}</dd>
                  </div>
                  <div className="dashboard-list-row">
                    <dt>Rol</dt>
                    <dd>{usuario.rol}</dd>
                  </div>
                  <div className="dashboard-list-row">
                    <dt>ID de usuario</dt>
                    <dd>{usuario.id ?? '—'}</dd>
                  </div>
                  <div className="dashboard-list-row">
                    <dt>Estado</dt>
                    <dd className="dashboard-status">Activa</dd>
                  </div>
                </dl>
              </article>
            </section>
          </>
        )}

        <div className="dashboard-labs-view" hidden={seccion !== 'laboratorios'}>
          <Laboratorios ref={laboratoriosRef} onDetalleCambio={setVerDetalleLab} />
        </div>
        {seccion === 'calendario' && <CalendarioReservas usuario={usuario} />}
        {seccion === 'mis-reservas' && (
          <MisReservas onIrALaboratorios={() => mostrarSeccion('laboratorios')} />
        )}
        {seccion === 'estado-laboratorios' && esAdministrador && (
          <AdministrarEstadoLaboratorios />
        )}
      </main>
    </div>
  )
}

function IconoInicio() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z" />
    </svg>
  )
}

function IconoLaboratorio() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 3h6M10 3v7l-6 9a1.5 1.5 0 0 0 1.25 2h13.5A1.5 1.5 0 0 0 20 19l-6-9V3M7 16h10" />
    </svg>
  )
}

function IconoReservas() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
    </svg>
  )
}

function IconoSalir() {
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
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  )
}

function IconoModulo() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
    </svg>
  )
}

function IconoSesion() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}

export default Dashboard
