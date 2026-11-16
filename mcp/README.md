# Servidor MCP de QualityLab

Servidor **MCP (Model Context Protocol)** hecho con el SDK oficial de Node (`@modelcontextprotocol/sdk`). Expone el backend de reservas de laboratorios como herramientas que un modelo de IA puede usar en lenguaje natural. No accede a la base de datos: **solo llama a la API REST del backend** con un token JWT, así que respeta las mismas reglas y permisos que la aplicación web.

```
Modelo de IA  ⇄  Cliente MCP  ⇄  Servidor MCP (esta carpeta, stdio)  ⇄  API REST (backend)  ⇄  SQL Server
```

## Herramientas

| Herramienta | Qué hace | Endpoint del backend |
|---|---|---|
| `listar_laboratorios` | Lista los laboratorios (filtros opcionales `estado` y `ubicacion`) | `GET /api/laboratorios` |
| `consultar_disponibilidad` | Indica si un laboratorio está libre en una fecha y rango de horas | `GET /api/laboratorios/:id/disponibilidad` |
| `crear_reserva` | Registra una reserva a nombre del usuario configurado | `POST /api/reservas` |
| `cancelar_reserva` | Cancela una reserva por su id (pasa a "Cancelada", no se borra) | `PATCH /api/reservas/:id/cancelar` |

Formatos: fecha `AAAA-MM-DD`, horas `HH:MM` (24 h). Las reglas de negocio las decide el backend (horario 07:00–19:00, intervalos de media hora, máximo 4 horas, sin traslapes, solo el dueño o un administrador cancela). Cuando el backend rechaza algo, la herramienta responde con `isError: true` y el mensaje del backend, por ejemplo: `Error: El laboratorio ya está reservado de 08:00 a 10:00 en esa fecha. Elija otro horario. (HTTP 409)`.

## Estructura

```
mcp/
├── index.js            # Punto de entrada (transporte stdio)
├── package.json
├── .env.example        # Plantilla de configuración (copiar a .env)
└── src/
    ├── config.js       # Lee las variables de entorno
    ├── apiClient.js    # Cliente HTTP: login, token JWT, renovación si vence (401), errores
    ├── tools.js        # Las 4 herramientas (lógica + esquemas con zod)
    └── server.js       # Registro de las herramientas en el SDK de MCP
```

`tools.js` y `apiClient.js` no dependen del protocolo MCP: las herramientas reciben un objeto `api` (`get`, `post`, `patch`), así que se pueden probar con Jest simulando la API (`crearHerramientas(apiFalsa)`), y `crearClienteApi(config, { fetchFn })` acepta un `fetch` simulado.

## Instalación y configuración

Requiere Node 20.12 o superior y el **backend encendido** (con su SQL Server).

```bash
cd mcp
npm install
cp .env.example .env      # en PowerShell: Copy-Item .env.example .env
```

Edite `mcp/.env`:

| Variable | Descripción |
|---|---|
| `QUALITYLAB_API_URL` | Dirección del backend (por defecto `http://localhost:3000`) |
| `QUALITYLAB_CORREO` / `QUALITYLAB_PASSWORD` | Usuario con el que el servidor inicia sesión. Las reservas quedan a su nombre |
| `QUALITYLAB_TOKEN` | Alternativa: un token JWT ya emitido (no se renueva al vencer) |
| `QUALITYLAB_TIMEOUT_MS` | Tiempo máximo por petición (opcional, 10000 por defecto) |

`.env` está en el `.gitignore`: **no se sube al repositorio**.

## Probarlo con MCP Inspector

1. Encienda el backend (`cd backend && node index.js`).
2. Desde `mcp/`:

```bash
npm run inspector
```

3. Se abre una página en el navegador (si el Inspector lo pide, use el enlace con el token que imprime la terminal). Si no se conecta solo, elija **Transport: STDIO**, **Command:** `node`, **Arguments:** `index.js` y presione **Connect**.
4. Pestaña **Tools** → **List Tools**: aparecen las 4 herramientas.
5. Elija una herramienta, complete los campos y presione **Run Tool**.

Secuencia sugerida para la demostración (use una fecha futura):

| # | Herramienta | Argumentos | Resultado esperado |
|---|---|---|---|
| 1 | `listar_laboratorios` | (ninguno) | Lista de laboratorios |
| 2 | `consultar_disponibilidad` | `laboratorioId=1`, `fecha`, `08:00`, `10:00` | `disponible: true` |
| 3 | `crear_reserva` | los mismos datos | Reserva "Activa" con su `id` |
| 4 | `consultar_disponibilidad` | `laboratorioId=1`, misma fecha, `09:00`, `11:00` | `disponible: false` por conflicto |
| 5 | `crear_reserva` | `09:00` a `11:00` | Error 409 (traslape) |
| 6 | `crear_reserva` | `06:00` a `08:00` | Error 400 (horario 07:00–19:00) |
| 7 | `cancelar_reserva` | `reservaId` del paso 3 | Reserva "Cancelada" |
| 8 | `cancelar_reserva` | el mismo `reservaId` | Error 409 (ya cancelada) |

También funciona por línea de comandos, útil para pruebas rápidas:

```bash
npx @modelcontextprotocol/inspector --cli node index.js --method tools/list
npx @modelcontextprotocol/inspector --cli node index.js --method tools/call --tool-name listar_laboratorios
```

> El Inspector lanza el servidor sin heredar las variables de su terminal; por eso la configuración se lee de `mcp/.env`.

## Conectarlo a un cliente de IA

El servidor usa transporte **stdio**: el cliente lo lanza como proceso hijo con `node mcp/index.js`. Con el SDK de Node:

```js
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');

const transporte = new StdioClientTransport({ command: 'node', args: ['mcp/index.js'] });
const cliente = new Client({ name: 'qualitylab-cliente', version: '1.0.0' });
await cliente.connect(transporte);

const { tools } = await cliente.listTools();           // nombre, descripción y esquema de cada herramienta
const r = await cliente.callTool({ name: 'listar_laboratorios', arguments: {} });
```

Para que el modelo entienda "mañana" o "el lab 1", el cliente debe incluir **la fecha de hoy** en sus instrucciones (el servidor no adivina fechas) y pasar al modelo las descripciones de `listTools()`. El `id` de la reserva que devuelve `crear_reserva` es el que usa `cancelar_reserva`.

## Seguridad

- El servidor **no recibe usuario ni token del modelo**: usa solo las credenciales de `mcp/.env`. El modelo no puede actuar como otra persona.
- La autorización la sigue haciendo el backend (JWT en cada petición, dueño o administrador para cancelar). El servidor no agrega permisos.
- La contraseña y el token **nunca** se escriben en logs ni en las respuestas.
- Con stdio, `stdout` es el canal del protocolo: los mensajes de diagnóstico salen por `stderr`.
- Las reservas se crean a nombre de **un solo usuario** (el configurado). Para varios usuarios haría falta un servidor por usuario o autenticación por sesión.
- Si el backend está apagado, vence el tiempo o las credenciales son incorrectas, las herramientas responden con un error claro y el servidor sigue funcionando.
