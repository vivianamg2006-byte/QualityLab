// Reglas de negocio de HU5 - Validar horario de reserva.
// Módulo puro, sin dependencias de Express ni de otros servicios: se puede
// probar de forma aislada llamando validarHorarioReserva() directamente.

const HORA_APERTURA = '07:00';
const HORA_CIERRE = '21:00';
const DURACION_MAXIMA_MINUTOS = 4 * 60; // 4 horas

function aMinutos(hora) {
    const [h, m] = hora.split(':').map(Number);
    return h * 60 + m;
}

// Compara únicamente la fecha (sin hora), usando UTC para evitar
// desfases por zona horaria del servidor.
function esFechaPasada(fecha) {
    const [anio, mes, dia] = fecha.split('-').map(Number);
    const fechaReserva = Date.UTC(anio, mes - 1, dia);

    const ahora = new Date();
    const hoy = Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate());

    return fechaReserva < hoy;
}

function fueraDeHorarioPermitido(horaInicio, horaFin) {
    return (
        aMinutos(horaInicio) < aMinutos(HORA_APERTURA) ||
        aMinutos(horaFin) > aMinutos(HORA_CIERRE)
    );
}

function excedeDuracionMaxima(horaInicio, horaFin) {
    return aMinutos(horaFin) - aMinutos(horaInicio) > DURACION_MAXIMA_MINUTOS;
}

// Valida las reglas de HU5. Asume que ya se validó previamente que
// horaFin > horaInicio y que fecha/horas tienen formato correcto (HU4).
function validarHorarioReserva({ fecha, horaInicio, horaFin }) {
    if (esFechaPasada(fecha)) {
        return {
            valido: false,
            mensaje: 'No se pueden registrar reservas en fechas anteriores a la fecha actual.',
        };
    }

    if (fueraDeHorarioPermitido(horaInicio, horaFin)) {
        return {
            valido: false,
            mensaje: `El laboratorio solo puede reservarse entre las ${HORA_APERTURA} y las ${HORA_CIERRE}.`,
        };
    }

    if (excedeDuracionMaxima(horaInicio, horaFin)) {
        return {
            valido: false,
            mensaje: 'Una reserva no puede superar la duración máxima de 4 horas.',
        };
    }

    return { valido: true };
}

module.exports = {
    HORA_APERTURA,
    HORA_CIERRE,
    DURACION_MAXIMA_MINUTOS,
    validarHorarioReserva,
};