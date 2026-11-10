// Horario de funcionamiento para reservas (compartido entre HU3, HU4 y el frontend).
// Módulo puro, sin dependencias, para poder probarlo de forma aislada.
//
// Regla del proyecto: las reservas solo pueden iniciar a partir de las 07:00 y
// terminar a más tardar a las 19:00. Las horas se ofrecen en intervalos de
// media hora (07:00, 07:30, 08:00, ...).

const HORA_APERTURA = '07:00';
const HORA_CIERRE = '19:00';
const INTERVALO_MINUTOS = 30;
const DURACION_MAXIMA_MINUTOS = 4 * 60; // 4 horas

function aMinutos(hora) {
    const [h, m] = hora.split(':').map(Number);
    return h * 60 + m;
}

function aHora(minutos) {
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Genera las horas válidas (en incrementos de media hora) entre dos límites.
// incluirFin = true añade el límite superior (para la hora final: incluye 19:00).
function generarHoras(desde = HORA_APERTURA, hasta = HORA_CIERRE, incluirFin = true) {
    const inicio = aMinutos(desde);
    const limite = aMinutos(hasta);
    const horas = [];

    for (let m = inicio; m <= limite; m += INTERVALO_MINUTOS) {
        if (!incluirFin && m === limite) break;
        horas.push(aHora(m));
    }

    return horas;
}

// Horas iniciales: 07:00 ... 18:30 (debe quedar al menos media hora para terminar).
function horasInicioDisponibles() {
    return generarHoras(HORA_APERTURA, HORA_CIERRE, false);
}

// Horas finales: 07:30 ... 19:00.
function horasFinDisponibles() {
    return generarHoras(HORA_APERTURA, HORA_CIERRE, true).filter(
        (hora) => hora !== HORA_APERTURA
    );
}

// Indica si la hora respeta el intervalo de media hora usado por la interfaz.
function esMediaHora(hora) {
    return aMinutos(hora) % INTERVALO_MINUTOS === 0;
}

module.exports = {
    HORA_APERTURA,
    HORA_CIERRE,
    INTERVALO_MINUTOS,
    DURACION_MAXIMA_MINUTOS,
    aMinutos,
    aHora,
    generarHoras,
    horasInicioDisponibles,
    horasFinDisponibles,
    esMediaHora,
};
