const laboratorioRepository = require('../repositories/laboratorioRepository');

// Reglas de negocio de HU2 - Visualizar laboratorios.
// Ahora es asíncrona porque el repositorio consulta SQL Server, pero sigue
// sin depender de Express, así que se puede probar con un test unitario.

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

module.exports = {
  listar,
};