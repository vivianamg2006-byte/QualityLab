// Horario de funcionamiento para reservas (07:00 a 19:00, en intervalos de media hora).
// Debe mantenerse alineado con backend/src/services/horarioService.js.

export const HORA_APERTURA = '07:00'
export const HORA_CIERRE = '19:00'
export const INTERVALO_MINUTOS = 30
export const DURACION_MAXIMA_MINUTOS = 4 * 60

function aMinutos(hora) {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m
}

function aHora(minutos) {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function generarHoras(desde, hasta, incluirFin) {
  const inicio = aMinutos(desde)
  const limite = aMinutos(hasta)
  const horas = []

  for (let m = inicio; m <= limite; m += INTERVALO_MINUTOS) {
    if (!incluirFin && m === limite) break
    horas.push(aHora(m))
  }

  return horas
}

// Horas iniciales: 07:00 ... 18:30.
export const HORAS_INICIO = generarHoras(HORA_APERTURA, HORA_CIERRE, false)

// Horas finales: 07:30 ... 19:00.
export const HORAS_FIN = generarHoras(HORA_APERTURA, HORA_CIERRE, true).filter(
  (hora) => hora !== HORA_APERTURA
)
