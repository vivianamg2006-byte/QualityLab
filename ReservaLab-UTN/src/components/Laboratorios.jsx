import { useEffect, useState } from 'react'
import { obtenerLaboratorios } from '../services/laboratorioService'
import Disponibilidad from './Disponibilidad'
import './Laboratorios.css'

function Laboratorios() {
  const [laboratorios, setLaboratorios] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [seleccionado, setSeleccionado] = useState(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let activo = true
    obtenerLaboratorios().then((resultado) => {
      if (!activo) return
      if (resultado.exito) {
        setLaboratorios(resultado.laboratorios)
        setError('')
      } else {
        setError(resultado.mensaje)
      }
      setCargando(false)
    })
    return () => {
      activo = false
    }
  }, [intento])

  function reintentar() {
    setCargando(true)
    setError('')
    setIntento((n) => n + 1)
  }

  if (seleccionado) {
    return (
      <Disponibilidad
        laboratorio={seleccionado}
        onVolver={() => setSeleccionado(null)}
      />
    )
  }

  return (
    <section className="labs" aria-labelledby="labs-titulo">
      <h2 id="labs-titulo" className="labs-titulo">Laboratorios</h2>

      {cargando && (
        <p className="labs-mensaje" role="status">Cargando laboratorios...</p>
      )}

      {!cargando && error && (
        <div className="labs-mensaje labs-mensaje-error" role="alert">
          <p>{error}</p>
          <button type="button" className="labs-boton" onClick={reintentar}>
            Reintentar
          </button>
        </div>
      )}

      {!cargando && !error && laboratorios.length === 0 && (
        <p className="labs-mensaje">
          Aún no hay laboratorios registrados. Cuando se agreguen, aparecerán aquí.
        </p>
      )}

      {!cargando && !error && laboratorios.length > 0 && (
        <ul className="labs-lista">
          {laboratorios.map((lab) => {
            const habilitado = lab.estado === 'Habilitado'
            return (
              <li key={lab.id} className="labs-item">
                <div className="labs-item-info">
                  <h3 className="labs-item-nombre">{lab.nombre}</h3>
                  <p className="labs-item-detalle">
                    {lab.ubicacion} — capacidad para {lab.capacidad} personas
                  </p>
                </div>
                <span
                  className={`labs-estado ${habilitado ? 'labs-estado-ok' : 'labs-estado-off'}`}
                >
                  {lab.estado}
                </span>
                <button
                  type="button"
                  className="labs-boton"
                  onClick={() => setSeleccionado(lab)}
                >
                  Consultar disponibilidad
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default Laboratorios
