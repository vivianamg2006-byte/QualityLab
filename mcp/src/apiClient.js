// Cliente HTTP del backend de QualityLab.
// - Obtiene el token JWT con POST /api/auth/login y lo envía en "Authorization: Bearer ...".
// - Si el backend responde 401 (token vencido), vuelve a iniciar sesión una vez y repite la petición.
// - Nunca devuelve ni escribe en logs la contraseña ni el token.
// "fetchFn" se puede reemplazar en las pruebas (Jest) para simular el backend sin red.

class ErrorApi extends Error {
  constructor(mensaje, { status } = {}) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.status = status;
  }
}

function armarUrl(baseUrl, ruta, query) {
  const url = new URL(`${baseUrl}${ruta}`);
  for (const [clave, valor] of Object.entries(query || {})) {
    if (valor !== undefined && valor !== null && valor !== '') {
      url.searchParams.set(clave, String(valor));
    }
  }
  return url;
}

async function leerJson(respuesta) {
  try {
    return await respuesta.json();
  } catch {
    return null; // respuesta vacía o que no es JSON
  }
}

function crearClienteApi(config, { fetchFn = globalThis.fetch } = {}) {
  let token = config.token || '';
  const puedeIniciarSesion = Boolean(config.correo && config.password);

  async function enviar(metodo, url, cuerpo, conToken) {
    const encabezados = { Accept: 'application/json' };
    if (cuerpo !== undefined) encabezados['Content-Type'] = 'application/json';
    if (conToken) encabezados.Authorization = `Bearer ${token}`;

    try {
      const respuesta = await fetchFn(url, {
        method: metodo,
        headers: encabezados,
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(config.timeoutMs),
      });
      return { status: respuesta.status, datos: await leerJson(respuesta) };
    } catch (error) {
      if (error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
        throw new ErrorApi('El backend de QualityLab tardó demasiado en responder.');
      }
      throw new ErrorApi(
        `No se pudo conectar con el backend de QualityLab en ${config.baseUrl}. ¿Está encendido?`
      );
    }
  }

  async function iniciarSesion() {
    if (!puedeIniciarSesion) {
      throw new ErrorApi(
        'El servidor MCP no tiene credenciales: configure QUALITYLAB_CORREO y QUALITYLAB_PASSWORD (o QUALITYLAB_TOKEN) en mcp/.env.'
      );
    }

    const respuesta = await enviar(
      'POST',
      armarUrl(config.baseUrl, '/api/auth/login'),
      { correo: config.correo, password: config.password },
      false
    );

    if (respuesta.status !== 200 || !respuesta.datos || !respuesta.datos.token) {
      const motivo = (respuesta.datos && respuesta.datos.mensaje) || `HTTP ${respuesta.status}`;
      throw new ErrorApi(
        `No se pudo iniciar sesión en el backend con las credenciales configuradas (${motivo}).`,
        { status: respuesta.status }
      );
    }

    token = respuesta.datos.token;
  }

  // Devuelve { ok, status, datos }. Lanza ErrorApi solo si no hay conexión, expira el tiempo
  // o no se puede iniciar sesión; los errores de negocio (400, 403, 404, 409...) vuelven en "datos".
  async function solicitar(metodo, ruta, { query, cuerpo } = {}) {
    const url = armarUrl(config.baseUrl, ruta, query);

    if (!token) await iniciarSesion();
    let respuesta = await enviar(metodo, url, cuerpo, true);

    if (respuesta.status === 401 && puedeIniciarSesion) {
      token = '';
      await iniciarSesion();
      respuesta = await enviar(metodo, url, cuerpo, true);
    }

    return {
      ok: respuesta.status >= 200 && respuesta.status < 300,
      status: respuesta.status,
      datos: respuesta.datos,
    };
  }

  return {
    get: (ruta, query) => solicitar('GET', ruta, { query }),
    post: (ruta, cuerpo) => solicitar('POST', ruta, { cuerpo }),
    patch: (ruta, cuerpo) => solicitar('PATCH', ruta, { cuerpo }),
  };
}

module.exports = { crearClienteApi, ErrorApi };
