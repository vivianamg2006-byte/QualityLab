// Punto de entrada del servidor MCP de QualityLab (transporte stdio).
// Ejecución:  node index.js        (normalmente lo lanza el cliente MCP o MCP Inspector)
const path = require('node:path');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { cargarConfig } = require('./src/config');
const { crearClienteApi } = require('./src/apiClient');
const { crearServidor, NOMBRE, VERSION } = require('./src/server');

// Carga mcp/.env sin pisar variables que el cliente MCP ya haya definido.
// (process.loadEnvFile es nativo de Node 20.12+ y no escribe nada en stdout.)
try {
  process.loadEnvFile(path.join(__dirname, '.env'));
} catch (error) {
  if (error.code !== 'ENOENT') {
    console.error('No se pudo leer mcp/.env:', error.message);
  }
}

async function main() {
  const config = cargarConfig();

  if (!config.token && !(config.correo && config.password)) {
    console.error(
      'Aviso: faltan credenciales. Copie mcp/.env.example a mcp/.env y complete QUALITYLAB_CORREO y QUALITYLAB_PASSWORD. ' +
        'Las herramientas responderán con error hasta que se configuren.'
    );
  }

  const api = crearClienteApi(config);
  const servidor = crearServidor(api);

  await servidor.connect(new StdioServerTransport());
  console.error(`${NOMBRE} v${VERSION} listo (stdio) → backend: ${config.baseUrl}`);
}

main().catch((error) => {
  console.error('No se pudo iniciar el servidor MCP:', error.message);
  process.exit(1);
});
