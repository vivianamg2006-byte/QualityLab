import { useState } from 'react'
import { cerrarSesion, obtenerSesion } from './services/authService'
import Login from './components/Login'
import Dashboard from './components/Dashboard'
import './App.css'

function App() {
  const [usuario, setUsuario] = useState(() => obtenerSesion())

  function manejarLogin(datos) {
    setUsuario(datos)
  }

  function manejarLogout() {
    cerrarSesion()
    setUsuario(null)
  }

  return usuario ? (
    <Dashboard usuario={usuario} onLogout={manejarLogout} />
  ) : (
    <Login onLogin={manejarLogin} />
  )
}

export default App