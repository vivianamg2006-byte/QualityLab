// Cliente de IA para QualityLab: conecta Gemini con el servidor MCP del proyecto.
// Gemini decide qué herramienta usar (listar_laboratorios, consultar_disponibilidad,
// crear_reserva, cancelar_reserva) y este cliente la ejecuta en el servidor MCP.
//
// Uso:
//   node cliente.js                      → conversación (escriba "salir" para terminar)
//   node cliente.js "¿qué laboratorios hay?"  → una sola pregunta

import 'dotenv/config';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, mcpToTool } from '@google/genai';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const carpeta = path.dirname(fileURLToPath(import.meta.url));
const MODELO = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const SERVIDOR = path.resolve(carpeta, process.env.MCP_SERVER_SCRIPT || '../mcp/index.js');

if (!process.env.GEMINI_API_KEY) {
  console.error('Falta GEMINI_API_KEY en el archivo .env (vea .env.example).');
  process.exit(1);
}

function hoyEnCostaRica() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Costa_Rica' }).format(new Date());
}

const instrucciones = `Eres el asistente de QualityLab, el sistema de reservas de laboratorios de la UTN.
Respondes siempre en español, en frases cortas.
Hoy es ${hoyEnCostaRica()} (hora de Costa Rica). Calcula "mañana" y otros días a partir de esa fecha.
Usa las herramientas para consultar o modificar datos; nunca inventes laboratorios, reservas ni resultados.
Reglas de reserva: fechas en formato AAAA-MM-DD, horas en HH:MM, entre 07:00 y 19:00,
en intervalos de media hora y con una duración máxima de 4 horas.
Antes de reservar, consulta la disponibilidad. Si el usuario dice "el lab 1", usa el laboratorio con id 1.
Para cancelar, usa el número de reserva que devolvió crear_reserva.
Si una herramienta devuelve un error, explícalo con el mensaje que dio el sistema.`;

async function main() {
  const mcp = new Client({ name: 'qualitylab-cliente-ia', version: '1.0.0' });
  await mcp.connect(new StdioClientTransport({
    command: process.execPath,
    args: [SERVIDOR],
    cwd: path.dirname(SERVIDOR),
    env: { ...process.env },
    stderr: 'inherit',
  }));

  // Muestra cada herramienta MCP en el momento en que la IA la usa.
  const llamarHerramienta = mcp.callTool.bind(mcp);
  mcp.callTool = async (params, ...resto) => {
    console.log(`   [MCP] ${params.name}(${JSON.stringify(params.arguments || {})})`);
    const resultado = await llamarHerramienta(params, ...resto);
    console.log(`   [MCP] ${params.name} → ${resultado.isError ? 'error' : 'ok'}`);
    return resultado;
  };

  const { tools } = await mcp.listTools();
  console.log(`Conectado al servidor MCP. Herramientas: ${tools.map((t) => t.name).join(', ')}`);
  console.log(`Modelo: ${MODELO}\n`);

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      timeout: 60_000,
      retryOptions: { attempts: 3, initialDelay: 2, maxDelay: 8 },
      ...(process.env.GEMINI_BASE_URL ? { baseUrl: process.env.GEMINI_BASE_URL } : {}),
    },
  });
  const chat = ai.chats.create({
    model: MODELO,
    config: { systemInstruction: instrucciones, tools: [mcpToTool(mcp)] },
  });

  async function preguntar(texto) {
    console.log('   (pensando...)');
    const respuesta = await chat.sendMessage({ message: texto });
    console.log(`IA: ${respuesta.text || '(sin respuesta de texto)'}\n`);
  }

  try {
    const unaPregunta = process.argv.slice(2).join(' ').trim();
    if (unaPregunta) {
      console.log(`Tú: ${unaPregunta}`);
      await preguntar(unaPregunta);
      return;
    }

    const consola = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'Tú: ' });
    console.log('Escriba su pregunta (o "salir" para terminar).\n');
    consola.prompt();
    for await (const linea of consola) {
      const texto = linea.trim();
      if (texto.toLowerCase() === 'salir') break;
      if (texto) {
        try {
          await preguntar(texto);
        } catch (error) {
          console.error(`Error: ${error.message}\n`);
        }
      }
      consola.prompt();
    }
    consola.close();
  } finally {
    await mcp.close();
  }
}

main().catch((error) => {
  console.error(`No se pudo iniciar el cliente: ${error.message}`);
  process.exit(1);
});
