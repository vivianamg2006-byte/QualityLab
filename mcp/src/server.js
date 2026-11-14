// Servidor MCP de QualityLab: registra las herramientas con el SDK oficial de Node.
// IMPORTANTE: con transporte stdio la salida estándar (stdout) es el canal del protocolo.
// Por eso aquí nunca se usa console.log; los mensajes de diagnóstico van a stderr (console.error).

const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { crearHerramientas, ejecutarSeguro } = require('./tools');

const NOMBRE = 'qualitylab-mcp';
const VERSION = '1.0.0';

// Formato de respuesta MCP: texto legible para el modelo; isError=true cuando la operación falló.
function aRespuestaMcp(resultado) {
  if (!resultado.exito) {
    const codigo = resultado.status ? ` (HTTP ${resultado.status})` : '';
    return {
      isError: true,
      content: [{ type: 'text', text: `Error: ${resultado.mensaje}${codigo}` }],
    };
  }

  const cuerpo = { mensaje: resultado.mensaje, datos: resultado.datos };
  return { content: [{ type: 'text', text: JSON.stringify(cuerpo, null, 2) }] };
}

function crearServidor(api) {
  const servidor = new McpServer({ name: NOMBRE, version: VERSION });

  for (const herramienta of crearHerramientas(api)) {
    servidor.registerTool(
      herramienta.nombre,
      {
        title: herramienta.titulo,
        description: herramienta.descripcion,
        inputSchema: herramienta.esquema,
        annotations: {
          readOnlyHint: herramienta.soloLectura,
          destructiveHint: herramienta.nombre === 'cancelar_reserva',
          idempotentHint: herramienta.soloLectura,
          openWorldHint: false,
        },
      },
      async (argumentos) => aRespuestaMcp(await ejecutarSeguro(herramienta, argumentos))
    );
  }

  return servidor;
}

module.exports = { crearServidor, aRespuestaMcp, NOMBRE, VERSION };
