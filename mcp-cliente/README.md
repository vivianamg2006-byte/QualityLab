# Cliente de IA con MCP (Persona 2)

Conecta el modelo **Gemini** con el servidor MCP de QualityLab (`../mcp`). Gemini entiende la
pregunta en lenguaje natural, decide qué herramienta del servidor usar y este cliente la ejecuta.

## Configuración

1. Crear una key gratuita en Google AI Studio: https://aistudio.google.com/apikey
2. Copiar `.env.example` como `.env` y pegar la key en `GEMINI_API_KEY`. El `.env` no se sube al repositorio.
3. Si el servidor MCP no está en `../mcp/index.js`, cambiar `MCP_SERVER_SCRIPT`.

## Ejecución

Con SQL Server y el backend corriendo:

```
npm install
npm start
```

Ejemplos de preguntas:

- ¿qué laboratorios hay?
- reserva el lab 1 mañana de 8 a 10
- cancela esa reserva

Antes de cada respuesta, el cliente muestra las herramientas MCP que usó la IA (`[MCP] crear_reserva(...)`).
