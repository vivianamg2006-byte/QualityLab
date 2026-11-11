import { useEffect, useState } from 'react'
import MisReservas from './MisReservas'
import { cancelarReserva } from '../services/reservaService'
import './MisReservasCancelables.css'

const formatoFecha = new Intl.DateTimeFormat('es-CR', { dateStyle: 'full' })

function formatearFecha(fecha) {
    // Se usa el mediodía para evitar desfases por zona horaria al interpretar la fecha.
    const f = new Date(`${fecha}T12:00:00`)
    return Number.isNaN(f.getTime()) ? fecha : formatoFecha.format(f)
}

// HU-8: envuelve la lista de HU-7 y le agrega la cancelación de reservas.
// MisReservas ya muestra el botón "Cancelar reserva" en las reservas activas cuando recibe
// onCancelar; aquí se pide la confirmación, se llama al backend y se refresca la lista.
function MisReservasCancelables(props) {
    const [reservaACancelar, setReservaACancelar] = useState(null)
    const [cancelando, setCancelando] = useState(false)
    const [aviso, setAviso] = useState(null)
    // Cambiar la clave vuelve a montar la lista y la consulta de nuevo al backend.
    const [clave, setClave] = useState(0)

    useEffect(() => {
        if (!reservaACancelar) return undefined
        function alPresionarTecla(evento) {
            if (evento.key === 'Escape' && !cancelando) setReservaACancelar(null)
        }
        window.addEventListener('keydown', alPresionarTecla)
        return () => window.removeEventListener('keydown', alPresionarTecla)
    }, [reservaACancelar, cancelando])

    function pedirConfirmacion(reserva) {
        setAviso(null)
        setReservaACancelar(reserva)
    }

    async function confirmarCancelacion() {
        if (!reservaACancelar || cancelando) return
        setCancelando(true)
        const respuesta = await cancelarReserva(reservaACancelar.id)
        setCancelando(false)
        setReservaACancelar(null)

        if (respuesta.exito) {
            setAviso({ tipo: 'exito', texto: respuesta.mensaje || 'Reserva cancelada correctamente.' })
        } else {
            setAviso({ tipo: 'error', texto: respuesta.mensaje || 'No se pudo cancelar la reserva.' })
        }

        // La lista se vuelve a consultar siempre (salvo sesión vencida) para mostrar el estado real.
        if (!respuesta.sesionExpirada) setClave((n) => n + 1)
    }

    return (
        <>
            {aviso && (
                <div
                    className={`labs-mensaje ${aviso.tipo === 'error' ? 'labs-mensaje-error' : ''}`}
                    role={aviso.tipo === 'error' ? 'alert' : 'status'}
                >
                    <p>{aviso.texto}</p>
                </div>
            )}

            <MisReservas key={clave} {...props} onCancelar={pedirConfirmacion} />

            {reservaACancelar && (
                <div className="cancelar-fondo">
                    <div
                        className="cancelar-dialogo"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cancelar-titulo"
                        aria-describedby="cancelar-detalle"
                    >
                        <h3 id="cancelar-titulo" className="cancelar-titulo">¿Cancelar esta reserva?</h3>
                        <p id="cancelar-detalle" className="cancelar-detalle">
                            {reservaACancelar.laboratorio}, {formatearFecha(reservaACancelar.fecha)}, de{' '}
                            {reservaACancelar.horaInicio} a {reservaACancelar.horaFin}. El horario quedará
                            libre para que otro usuario lo reserve.
                        </p>
                        <div className="cancelar-acciones">
                            <button
                                type="button"
                                className="cancelar-conservar"
                                onClick={() => setReservaACancelar(null)}
                                disabled={cancelando}
                                autoFocus
                            >
                                Conservar reserva
                            </button>
                            <button
                                type="button"
                                className="cancelar-confirmar"
                                onClick={confirmarCancelacion}
                                disabled={cancelando}
                            >
                                {cancelando ? 'Cancelando...' : 'Sí, cancelar reserva'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}

export default MisReservasCancelables