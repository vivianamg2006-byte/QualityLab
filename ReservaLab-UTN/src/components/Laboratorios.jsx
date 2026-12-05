import { useEffect, useImperativeHandle, useState } from 'react'
import { obtenerLaboratorios } from '../services/laboratorioService'
import Disponibilidad from './Disponibilidad'
import './Laboratorios.css'

const FILTROS_VACIOS = { estado: '', ubicacion: '' }

function Laboratorios({ onDetalleCambio, ref }) {
  const [laboratorios, setLaboratorios] = useState([])
  const [edificiosDisponibles, setEdificiosDisponibles] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [seleccionado, setSeleccionado] = useState(null)
  const [intento, setIntento] = useState(0)
  const [borrador, setBorrador] = useState(FILTROS_VACIOS)
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)

  const hayFiltros = Boolean(filtros.estado || filtros.ubicacion)

  function volverALista() {
    setSeleccionado(null)
    // Refresca la lista al volver a ella para reflejar cambios de estado
    // realizados por el Administrador (HU-9) sin recargar la página.
    setCargando(true)
    setError('')
    setIntento((n) => n + 1)
    if (onDetalleCambio) onDetalleCambio(false)
  }

  useImperativeHandle(ref, () => ({ volverALista }))

  useEffect(() => {
    let activo = true
    obtenerLaboratorios(filtros).then((resultado) => {
      if (!activo) return
      if (resultado.exito) {
        setLaboratorios(resultado.laboratorios)
        const edificiosEncontrados = resultado.laboratorios
          .map((lab) => lab.ubicacion?.match(/\bedificio\s+([a-z0-9]+)\b/i)?.[1]?.toUpperCase())
          .filter(Boolean)
        setEdificiosDisponibles((anteriores) =>
          [...new Set([...anteriores, ...edificiosEncontrados])].sort(
            (a, b) => a.localeCompare(b, 'es', { numeric: true })
          )
        )
        setError('')
      } else {
        setError(resultado.mensaje)
      }
      setCargando(false)
    })
    return () => {
      activo = false
    }
  }, [intento, filtros])

  function recargar() {
    setCargando(true)
    setError('')
    setIntento((n) => n + 1)
  }

  function aplicarFiltros(evento) {
    evento.preventDefault()
    setCargando(true)
    setError('')
    setFiltros({ estado: borrador.estado, ubicacion: borrador.ubicacion.trim() })
    setIntento((n) => n + 1)
  }

  function limpiarFiltros() {
    setBorrador(FILTROS_VACIOS)
    setCargando(true)
    setError('')
    setFiltros(FILTROS_VACIOS)
    setIntento((n) => n + 1)
  }

  if (seleccionado) {
    return (
      <Disponibilidad
        laboratorio={seleccionado}
        onVolver={volverALista}
      />
    )
  }

  return (
    <section id="laboratorios" className="labs" aria-labelledby="labs-titulo">
      <h2 id="labs-titulo" className="labs-titulo">Laboratorios</h2>
      <p className="labs-item-detalle">
        Seleccione un laboratorio para consultar su disponibilidad e iniciar una reserva.
      </p>

      <form className="labs-form" onSubmit={aplicarFiltros}>
        <label className="labs-campo">
          Estado
          <select
            value={borrador.estado}
            onChange={(e) => setBorrador({ ...borrador, estado: e.target.value })}
          >
            <option value="">Todos</option>
            <option value="Habilitado">Habilitado</option>
            <option value="Fuera de servicio">Fuera de servicio</option>
          </select>
        </label>
        <label className="labs-campo">
          Ubicación (edificio)
          <select
            value={borrador.ubicacion}
            onChange={(e) => setBorrador({ ...borrador, ubicacion: e.target.value })}
          >
            <option value="">Todos los edificios</option>
            {edificiosDisponibles.map((edificio) => (
              <option key={edificio} value={`Edificio ${edificio}`}>Edificio {edificio}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="labs-boton">Filtrar</button>
        {hayFiltros && (
          <button type="button" className="labs-accion-secundaria" onClick={limpiarFiltros}>
            Quitar filtros
          </button>
        )}
      </form>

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

      {!cargando && !error && laboratorios.length === 0 && (
        <p className="labs-mensaje">
          {hayFiltros
            ? 'Ningún laboratorio coincide con los filtros. Pruebe con otros valores o quite los filtros.'
            : 'Aún no hay laboratorios registrados. Cuando se agreguen, aparecerán aquí.'}
        </p>
      )}

      {!cargando && !error && laboratorios.length > 0 && (
        <>
          <p className="labs-contador" role="status">
            {laboratorios.length === 1
              ? '1 laboratorio encontrado'
              : `${laboratorios.length} laboratorios encontrados`}
          </p>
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
                    aria-label={`Seleccionar ${lab.nombre}`}
                    onClick={() => {
                      setSeleccionado(lab)
                      if (onDetalleCambio) onDetalleCambio(true)
                    }}
                  >
                    Seleccionar
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12h14m-6-6 6 6-6 6" />
                    </svg>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}

export default Laboratorios
