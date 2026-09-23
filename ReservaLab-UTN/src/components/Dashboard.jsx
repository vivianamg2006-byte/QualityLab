import { cerrarSesion } from '../services/authService'

function Dashboard({ usuario, onLogout }) {
  const esAdministrador = usuario.rol === 'Administrador'

  function manejarCerrarSesion() {
    cerrarSesion()
    onLogout()
  }

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <div className="dashboard-brand">
          <h1 className="brand-name">QualityLab</h1>
          <p className="brand-subtitle">Sistema de Reservas de Laboratorios</p>
        </div>
        <button
          type="button"
          className="logout-button"
          onClick={manejarCerrarSesion}
        >
          Cerrar sesión
        </button>
      </header>

      <section className="dashboard-body">
        <h2 className="dashboard-welcome">
          Bienvenido, {usuario.usuario}
        </h2>
        <p className="role-badge">Rol: {usuario.rol}</p>

        <div className="role-card">
          <h3 className="role-card-title">
            {esAdministrador ? 'Panel de administración' : 'Panel de usuario'}
          </h3>
          <p className="role-card-text">
            {esAdministrador
              ? 'Las funcionalidades administrativas serán implementadas en próximos sprints.'
              : 'Las funcionalidades de reservas estarán disponibles en próximos sprints.'}
          </p>
        </div>
      </section>
    </main>
  )
}

export default Dashboard