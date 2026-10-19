import { useState } from 'react'
import { cerrarSesion } from '../services/authService'
import Laboratorios from './Laboratorios'
import logoUTN from '../assets/images/Logo_Universidad_Técinca_Nacional_(Costa_Rica).svg'

function Dashboard({ usuario, onLogout }) {
  const esAdministrador = usuario.rol === 'Administrador'
  const [verDetalleLab, setVerDetalleLab] = useState(false)

  function manejarCerrarSesion() {
    cerrarSesion()
    onLogout()
  }

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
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

        <button
          type="button"
          className="logout-button"
          onClick={manejarCerrarSesion}
        >
          <IconoSalir />
          Cerrar sesión
        </button>
      </header>

      <div className="dashboard-body">
        {!verDetalleLab && (
          <>
            <section className="dashboard-hero">
              <div className="dashboard-hero-info">
                <p className="dashboard-hero-eyebrow">Bienvenido de nuevo</p>
                <h2 className="dashboard-welcome">{usuario.usuario}</h2>
                <span className="role-badge">{usuario.rol}</span>
                <p className="dashboard-hero-text">
                  Sistema de Reservas de Laboratorios de la Universidad Técnica
                  Nacional.
                </p>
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
                    ? 'Las funcionalidades administrativas serán implementadas en próximos sprints.'
                    : 'Las funcionalidades de reservas estarán disponibles en próximos sprints.'}
                </p>
                <span className="dashboard-tag">Próximamente</span>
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

        <Laboratorios onDetalleCambio={setVerDetalleLab} />
      </div>
    </main>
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