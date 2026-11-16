// Herramientas MCP de QualityLab. Cada una traduce una llamada del modelo a un endpoint del backend.
// La lógica vive aquí (sin depender del protocolo MCP) para poder probarla con Jest simulando "api".
//
//   listar_laboratorios       -> GET   /api/laboratorios
//   consultar_disponibilidad  -> GET   /api/laboratorios/:id/disponibilidad
//   crear_reserva             -> POST  /api/reservas
//   cancelar_reserva          -> PATCH /api/reservas/:id/cancelar
//
// Todas devuelven { exito, mensaje, datos?, status? }. Las reglas de negocio (horario 07:00-19:00,
// conflictos, permisos) las sigue decidiendo el backend; aquí solo se valida el formato de los datos.

const { z } = require('zod');
const { ErrorApi } = require('./apiClient');

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const laboratorioId = z
  .number()
  .int()
  .positive()
  .describe('Número (id) del laboratorio, obtenido con listar_laboratorios.');
const fecha = z
  .string()
  .regex(FORMATO_FECHA, 'Use el formato AAAA-MM-DD')
  .describe('Fecha en formato AAAA-MM-DD, por ejemplo 2026-11-20. No puede ser anterior a hoy.');
const horaInicio = z
  .string()
  .regex(FORMATO_HORA, 'Use el formato HH:MM')
  .describe('Hora inicial en formato HH:MM (24 h), por ejemplo 08:00. El horario permitido es de 07:00 a 19:00.');
const horaFin = z
  .string()
  .regex(FORMATO_HORA, 'Use el formato HH:MM')
  .describe('Hora final en formato HH:MM (24 h), por ejemplo 10:00. Debe ser mayor que la inicial y no pasar de las 19:00.');

function mensajeDeBackend(respuesta, porDefecto) {
  return (respuesta.datos && respuesta.datos.mensaje) || porDefecto;
}

// Convierte la respuesta del backend en el resultado de la herramienta.
function resultado(respuesta, mensajeExito, mensajeError) {
  if (respuesta.ok) {
    // El "mensaje" del backend ya viaja en el resultado; se quita de "datos" para no repetirlo.
    let datos = respuesta.datos;
    if (datos && typeof datos === 'object' && !Array.isArray(datos) && 'mensaje' in datos) {
      datos = Object.fromEntries(Object.entries(datos).filter(([clave]) => clave !== 'mensaje'));
    }
    return { exito: true, mensaje: mensajeExito, datos, status: respuesta.status };
  }
  return {
    exito: false,
    mensaje: mensajeDeBackend(respuesta, mensajeError),
    status: respuesta.status,
  };
}

function crearHerramientas(api) {
  return [
    {
      nombre: 'listar_laboratorios',
      titulo: 'Listar laboratorios',
      descripcion:
        'Lista los laboratorios de la universidad con su id, nombre, ubicación, capacidad y estado ' +
        '("Habilitado" o "Fuera de servicio"). Se puede filtrar por estado y por ubicación. ' +
        'Úsela primero para conocer el id de un laboratorio antes de consultar disponibilidad o reservar.',
      esquema: {
        estado: z
          .enum(['Habilitado', 'Fuera de servicio'])
          .optional()
          .describe('Filtra por estado del laboratorio.'),
        ubicacion: z
          .string()
          .trim()
          .min(1)
          .optional()
          .describe('Filtra los laboratorios cuya ubicación contiene este texto.'),
      },
      soloLectura: true,
      async ejecutar({ estado, ubicacion } = {}) {
        const respuesta = await api.get('/api/laboratorios', { estado, ubicacion });
        const cantidad = Array.isArray(respuesta.datos) ? respuesta.datos.length : 0;
        return resultado(
          respuesta,
          `Se encontraron ${cantidad} laboratorio(s).`,
          'No se pudieron consultar los laboratorios.'
        );
      },
    },

    {
      nombre: 'consultar_disponibilidad',
      titulo: 'Consultar disponibilidad',
      descripcion:
        'Indica si un laboratorio está disponible en una fecha y un rango de horas. ' +
        'Responde "disponible: true" o "false" y, si no lo está, el motivo ' +
        '(por ejemplo, un conflicto con otra reserva o laboratorio fuera de servicio).',
      esquema: { laboratorioId, fecha, horaInicio, horaFin },
      soloLectura: true,
      async ejecutar({ laboratorioId: id, fecha: dia, horaInicio: inicio, horaFin: fin }) {
        const respuesta = await api.get(`/api/laboratorios/${encodeURIComponent(id)}/disponibilidad`, {
          fecha: dia,
          horaInicio: inicio,
          horaFin: fin,
        });
        return resultado(
          respuesta,
          'Consulta de disponibilidad realizada.',
          'No se pudo consultar la disponibilidad.'
        );
      },
    },

    {
      nombre: 'crear_reserva',
      titulo: 'Crear reserva',
      descripcion:
        'Registra una reserva de un laboratorio a nombre del usuario configurado en el servidor. ' +
        'Reglas: fecha de hoy o futura, horario de 07:00 a 19:00 en intervalos de media hora, ' +
        'duración máxima de 4 horas y sin traslape con otra reserva del mismo laboratorio. ' +
        'Si tiene dudas, consulte primero consultar_disponibilidad. Devuelve el id de la reserva creada.',
      esquema: { laboratorioId, fecha, horaInicio, horaFin },
      soloLectura: false,
      async ejecutar({ laboratorioId: id, fecha: dia, horaInicio: inicio, horaFin: fin }) {
        const respuesta = await api.post('/api/reservas', {
          laboratorioId: id,
          fecha: dia,
          horaInicio: inicio,
          horaFin: fin,
        });
        return resultado(
          respuesta,
          (respuesta.datos && respuesta.datos.mensaje) || 'Reserva registrada correctamente.',
          'No se pudo registrar la reserva.'
        );
      },
    },

    {
      nombre: 'cancelar_reserva',
      titulo: 'Cancelar reserva',
      descripcion:
        'Cancela una reserva existente por su id. La reserva no se borra: queda en estado "Cancelada" ' +
        'y su horario vuelve a estar disponible. Solo puede cancelar el dueño de la reserva o un administrador.',
      esquema: {
        reservaId: z
          .number()
          .int()
          .positive()
          .describe('Id de la reserva a cancelar (lo devuelve crear_reserva).'),
      },
      soloLectura: false,
      async ejecutar({ reservaId }) {
        const respuesta = await api.patch(`/api/reservas/${encodeURIComponent(reservaId)}/cancelar`);
        return resultado(
          respuesta,
          (respuesta.datos && respuesta.datos.mensaje) || 'Reserva cancelada correctamente.',
          'No se pudo cancelar la reserva.'
        );
      },
    },
  ];
}

// Ejecuta una herramienta y captura los fallos de red/sesión para que nunca tumben el servidor.
async function ejecutarSeguro(herramienta, argumentos) {
  try {
    return await herramienta.ejecutar(argumentos);
  } catch (error) {
    if (error instanceof ErrorApi) {
      return { exito: false, mensaje: error.message, status: error.status };
    }
    console.error(`Error inesperado en la herramienta ${herramienta.nombre}:`, error.message);
    return { exito: false, mensaje: 'Error inesperado al ejecutar la herramienta.' };
  }
}

module.exports = { crearHerramientas, ejecutarSeguro, FORMATO_FECHA, FORMATO_HORA };
