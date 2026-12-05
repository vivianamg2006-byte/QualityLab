import { useEffect, useState } from 'react'
import { actualizarEstadoLaboratorio, obtenerLaboratorios } from '../services/laboratorioService'
import './Laboratorios.css'

const ESTADOS = {
  HABILITADO: 'Habilitado',
  FUERA: 'Fuera de servicio',
}

// HU-9: sección exclusiva para Administradores. El backend vuelve a validar el
// rol con requireRole, por lo que ocultar la opción en el menú no es la única
// protección. Los estados se guardan en SQL Server mediante PATCH.
function AdministrarEstadoLaboratorios() {
  const [laboratorios, setLaboratorios] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [actualizandoId, setActualizandoId] = useState(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let activo = true

    obtenerLaboratorios().then((respuesta) => {
      if (!activo) return
      if (respuesta.exito) {
        setLaboratorios(respuesta.laboratorios)
        setError('')
      } else {
        setError(respuesta.mensaje)
      }
      setCargando(false)
    })

    return () => {
      activo = false
    }
  }, [intento])

  function recargar() {
    setCargando(true)
    setError('')
    setIntento((n) => n + 1)
  }

  async function cambiarEstado(laboratorio) {
    const nuevoEstado = laboratorio.estado === ESTADOS.HABILITADO
      ? ESTADOS.FUERA
      : ESTADOS.HABILITADO

    setActualizandoId(laboratorio.id)
    setError('')
    setMensaje('')

    const respuesta = await actualizarEstadoLaboratorio(laboratorio.id, nuevoEstado)

    if (respuesta.exito) {
      const actualizado = respuesta.laboratorio || { ...laboratorio, estado: nuevoEstado }
      setLaboratorios((anteriores) =>
        anteriores.map((item) => (item.id === laboratorio.id ? actualizado : item))
      )
      setMensaje(respuesta.mensaje || 'Estado del laboratorio actualizado correctamente.')
    } else {
      setError(respuesta.mensaje)
    }

    setActualizandoId(null)
  }

  return (
    <section className="labs" aria-labelledby="estado-labs-titulo">
      <h2 id="estado-labs-titulo" className="labs-titulo">Estado de laboratorios</h2>
      <p className="labs-item-detalle">
        Un laboratorio fuera de servicio no aparece como disponible y no se puede reservar.
        Al habilitarlo vuelve a aceptar reservas en sus horarios libres.
      </p>

      {cargando && (
        <p className="labs-mensaje" role="status">Cargando laboratorios...</p>
      )}

      {!cargando && error && (
        <div className="labs-mensaje labs-mensaje-error" role="alert">
          <p>{error}</p>
          <button type="button" className="labs-boton" onClick={recargar}>
            Reintentar
          </button>
        </div>
      )}

      {mensaje && <p className="labs-mensaje labs-mensaje-ok" role="status">{mensaje}</p>}

      {!cargando && !error && laboratorios.length === 0 && (
        <p className="labs-mensaje">Aún no hay laboratorios registrados.</p>
      )}

      {!cargando && !error && laboratorios.length > 0 && (
        <ul className="labs-lista">
          {laboratorios.map((laboratorio) => {
            const habilitado = laboratorio.estado === ESTADOS.HABILITADO
            const accion = habilitado ? 'Poner fuera de servicio' : 'Habilitar laboratorio'
            return (
              <li key={laboratorio.id} className="labs-item">
                <div className="labs-item-info">
                  <h3 className="labs-item-nombre">{laboratorio.nombre}</h3>
                  <p className="labs-item-detalle">
                    {laboratorio.ubicacion} — capacidad para {laboratorio.capacidad} personas
                  </p>
                </div>
                <span className={`labs-estado ${habilitado ? 'labs-estado-ok' : 'labs-estado-off'}`}>
                  {laboratorio.estado}
                </span>
                <button
                  type="button"
                  className="labs-boton"
                  aria-label={`${accion}: ${laboratorio.nombre}`}
                  disabled={actualizandoId === laboratorio.id}
                  onClick={() => cambiarEstado(laboratorio)}
                >
                  {actualizandoId === laboratorio.id ? 'Actualizando...' : accion}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default AdministrarEstadoLaboratorios
