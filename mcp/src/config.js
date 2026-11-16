// Configuración del servidor MCP. Todo se lee de variables de entorno (archivo mcp/.env);
// las credenciales NUNCA van escritas en el código ni se suben al repositorio.

const URL_POR_DEFECTO = 'http://localhost:3000';
const TIMEOUT_POR_DEFECTO_MS = 10000;

function cargarConfig(env = process.env) {
  const timeout = Number(env.QUALITYLAB_TIMEOUT_MS);

  return {
    // Dirección del backend de QualityLab (sin "/" al final).
    baseUrl: (env.QUALITYLAB_API_URL || URL_POR_DEFECTO).replace(/\/+$/, ''),
    // Opción A: iniciar sesión con un usuario del sistema (el token se pide y se renueva solo).
    correo: env.QUALITYLAB_CORREO || '',
    password: env.QUALITYLAB_PASSWORD || '',
    // Opción B: usar directamente un token JWT ya emitido (no se renueva al expirar).
    token: env.QUALITYLAB_TOKEN || '',
    timeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : TIMEOUT_POR_DEFECTO_MS,
  };
}

module.exports = { cargarConfig, URL_POR_DEFECTO, TIMEOUT_POR_DEFECTO_MS };
