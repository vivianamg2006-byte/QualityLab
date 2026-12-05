const laboratorioRepository = require('../repositories/laboratorioRepository');

// Reglas de negocio de HU2 - Visualizar laboratorios.
// Ahora es asíncrona porque el repositorio consulta SQL Server, pero sigue
// sin depender de Express, así que se puede probar con un test unitario.

const ESTADOS_VALIDOS = ['Habilitado', 'Fuera de servicio'];

function error(tipo, mensaje) {
  return { exito: false, tipo, mensaje };
}

async function listar({ estado, ubicacion } = {}) {
  let resultado = await laboratorioRepository.listarTodos();

  if (estado) {
    resultado = resultado.filter(
      (l) => l.estado.toLowerCase() === estado.toLowerCase()
    );
  }

  if (ubicacion) {
    resultado = resultado.filter((l) =>
      l.ubicacion.toLowerCase().includes(ubicacion.toLowerCase())
    );
  }

  return resultado;
}

// HU9: cambiar el estado de un laboratorio.
// El rol Administrador se valida en la ruta con requireRole; aquí se valida el
// dato de entrada y la existencia del laboratorio. Las reglas de HU3/HU4 ya
// consultan este mismo estado, así que deshabilitarlo impide reservar y
// habilitarlo vuelve a permitir reservas sin lógica duplicada.
async function actualizarEstado(id, estado) {
  const idLaboratorio = Number(id);

  if (!Number.isInteger(idLaboratorio) || idLaboratorio <= 0) {
    return error('VALIDACION', 'El identificador del laboratorio no es válido.');
  }

  if (!ESTADOS_VALIDOS.includes(estado)) {
    return error(
      'VALIDACION',
      'El estado debe ser "Habilitado" o "Fuera de servicio".'
    );
  }

  const laboratorio = await laboratorioRepository.buscarPorId(idLaboratorio);
  if (!laboratorio) {
    return error('NO_ENCONTRADO', 'Laboratorio no encontrado.');
  }

  const actualizado = await laboratorioRepository.actualizarEstado(
    idLaboratorio,
    estado
  );

  return {
    exito: true,
    mensaje:
      estado === 'Habilitado'
        ? 'Laboratorio habilitado correctamente.'
        : 'Laboratorio marcado como fuera de servicio.',
    laboratorio: actualizado,
  };
}

module.exports = {
  ESTADOS_VALIDOS,
  listar,
  actualizarEstado,
};