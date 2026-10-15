# QualityLab

Sistema Web de Reservas de Laboratorios para la **Universidad Técnica Nacional (UTN)**, desarrollado como parte del curso **ISW-622 – Pruebas de Software**.

Actualmente se implementaron:

- **HU1: Inicio de sesión**
- **HU2: Visualizar laboratorios**
- **HU3: Consultar disponibilidad de un laboratorio**

## Arquitectura general

- El sistema está dividido en dos aplicaciones independientes: **frontend** y **backend**.
- **Frontend**: React + Vite (`ReservaLab-UTN/`). La interfaz se organiza en componentes (`components/`), servicios de consumo del API (`services/`) y estilo en CSS plano.
- **Backend**: API REST con Node.js y Express (`backend/`), organizada por capas: rutas, controladores, servicios, repositorios y datos. Incluye documentación Swagger.
- La comunicación entre frontend y backend se realiza por **HTTP** mediante `fetch`. El frontend no implementa lógica de negocio propia: solo consume el contrato del backend.
- La separación de responsabilidades entre frontend y backend busca cohesión y bajo acoplamiento, de modo que cada capa pueda mantenerse y probarse de forma independiente.
- **Persistencia**: los laboratorios y las reservas (HU2/HU3) se almacenan en **SQL Server** (ver `backend/sql/schema.sql`), accedidos mediante el paquete `mssql` a través de un pool de conexiones (`src/config/db.js`). La autenticación (HU1) sigue usando datos en memoria por ahora.

---

## HU1 — Inicio de sesión

### Definición de hecho

| Criterio | Descripción |
|---|---|
| Integración | El frontend y el backend están integrados y se comunican correctamente mediante HTTP. |
| Autenticación | El inicio de sesión es funcional: envía las credenciales al backend y procesa su respuesta. |
| Credenciales válidas | Las credenciales válidas permiten el acceso a la aplicación. |
| Credenciales inválidas | Las credenciales inválidas son rechazadas y se muestra un mensaje apropiado. |
| Roles | El sistema distingue entre los roles **Administrador** y **Usuario**. |
| Identificación | El usuario autenticado permanece identificado durante toda la sesión (persistencia de sesión). |
| Calidad del código | La aplicación ejecuta sin errores importantes. |
| Repositorio | El código está subido al repositorio, con commits que referencian el PBI #1. |

### Implementación

**Backend:** endpoint `POST /api/auth/login`, organizado en capas (`routes` → `controllers` → `services` → `repositories` → `data`). Las contraseñas de los usuarios de ejemplo están definidas en `backend/src/data/usuariosData.js`.

**Frontend:**
- `src/components/Login.jsx`: formulario de correo electrónico/contraseña, muestra mensajes de error ante credenciales inválidas y una advertencia tras 3 intentos fallidos consecutivos.
- `src/components/Dashboard.jsx`: pantalla posterior al login, muestra el nombre y rol del usuario autenticado, y permite cerrar sesión.
- `src/services/authService.js`: concentra las llamadas al endpoint de login y el manejo de la sesión mediante `sessionStorage` (guarda el usuario autenticado con `id`, `usuario` y `rol`, y el token JWT en una clave separada).

---

## HU2 — Visualizar laboratorios

### Definición de hecho

| Criterio | Descripción |
|---|---|
| Integración | El frontend consume correctamente `GET /api/laboratorios`. |
| Listado | Se muestran todos los laboratorios con nombre, ubicación, capacidad y estado. |
| Estado del laboratorio | Se distingue visualmente entre "Habilitado" y "Fuera de servicio". |
| Filtros | El listado permite filtrar por estado y por ubicación. |
| Selección | El usuario puede seleccionar un laboratorio para consultar su disponibilidad. |
| Persistencia | Los laboratorios se almacenan correctamente en SQL Server. |
| Manejo de errores | El frontend maneja los estados de carga, error y lista vacía sin romperse. |
| Repositorio | El código está subido a GitLab con commits que referencian el PBI #2. |

### Implementación

**Frontend:** `src/components/Laboratorios.jsx` consume `GET /api/laboratorios` y muestra nombre, ubicación, capacidad y estado ("Habilitado" o "Fuera de servicio") de cada laboratorio. Permite filtrar por estado y por ubicación (parámetros `estado` y `ubicacion` del endpoint). Cada laboratorio tiene el botón "Seleccionar" para iniciar la reserva. Maneja los estados de carga, error (con botón "Reintentar"), lista vacía y "ningún laboratorio coincide con los filtros".

**Servicio:** `src/services/laboratorioService.js` concentra las llamadas a la API, igual que `authService.js`.

---

## HU3 — Consultar disponibilidad

### Definición de hecho

| Criterio | Descripción |
|---|---|
| Integración | El frontend consume correctamente `GET /api/laboratorios/{id}/disponibilidad`. |
| Selección | El usuario puede consultar la disponibilidad de un laboratorio seleccionado. |
| Validación de horario | Se rechazan consultas con datos faltantes o con hora final menor o igual a la inicial. |
| Disponibilidad | El sistema indica explícitamente "Disponible" o "No disponible" según las reservas existentes. |
| Reservas canceladas | Las reservas canceladas no afectan el cálculo de disponibilidad. |
| Laboratorio fuera de servicio | No se permite continuar con la reserva si el laboratorio está fuera de servicio. |
| Persistencia | Las reservas utilizadas para determinar la disponibilidad se almacenan correctamente en SQL Server. |
| Manejo de errores | El frontend maneja los estados de carga y error de la consulta sin romperse. |
| Repositorio | El código está subido a GitLab con commits que referencian el PBI #3. |

### Implementación

**Frontend:** `src/components/Disponibilidad.jsx` se abre al seleccionar un laboratorio. El usuario indica fecha, hora inicial y hora final; el frontend valida que no falten datos y que la hora final sea mayor que la inicial, y consulta `GET /api/laboratorios/{id}/disponibilidad?fecha=&horaInicio=&horaFin=`. El resultado se muestra explícitamente como **"Disponible"** o **"No disponible"** (el backend descarta las reservas canceladas). Si está disponible, aparece el botón "Continuar con la reserva" (la confirmación de la reserva corresponde al siguiente sprint). Los laboratorios fuera de servicio muestran un aviso y no permiten continuar.

**Servicio:** reutiliza `src/services/laboratorioService.js`.

---

---

## RNF1 — Seguridad de autenticación

### Definición de hecho

| Criterio | Descripción |
|---|---|
| Hash de contraseñas | Las contraseñas de los usuarios se almacenan cifradas (hash) con bcrypt, nunca en texto plano. |
| Protección de rutas | Ninguna funcionalidad protegida (`/api/laboratorios` y sus subrutas) es accesible sin un token de sesión válido. |
| Rechazo sin sesión | El backend rechaza con 401 cualquier petición sin token o con token inválido/expirado. |
| Permisos por rol | Existe un middleware (`requireRole`) capaz de restringir endpoints según el rol del usuario autenticado, listo para aplicarse a funcionalidades exclusivas de Administrador en próximos sprints. |
| Repositorio | El código está subido a GitLab con commits que referencian el PBI #6. |

### Implementación

- **Hash de contraseñas:** `bcryptjs` genera y verifica los hashes. El repositorio de usuarios (`usuarioRepository.js`) ya no compara contraseñas directamente; la comparación (`bcrypt.compare`) ocurre en `authService.js`.
- **Autenticación por token (JWT):** al iniciar sesión exitosamente, el backend genera un token JWT (`jsonwebtoken`) que el frontend guarda en `sessionStorage` y envía en el header `Authorization: Bearer <token>` en cada petición a rutas protegidas.
- **Middleware de protección:** `backend/src/middleware/authMiddleware.js` expone `requireAuth` (verifica el token) y `requireRole` (verifica el rol). `requireAuth` se aplica a todas las rutas bajo `/api/laboratorios` en `app.js`.
- **Frontend:** `authService.js` guarda y expone el token; `laboratorioService.js` lo envía en cada petición y, si el backend responde 401, cierra la sesión local y solicita volver a iniciar sesión.

### Pruebas

| Prueba | Entrada | Resultado esperado |
|---|---|---|
| Login con contraseña correcta | Correo electrónico y contraseña válidos | Responde 200 con `token` incluido en la respuesta. |
| Verificación de hash | Contraseñas en `usuariosData.js` | Ninguna contraseña aparece en texto plano en el código o en la base de datos. |
| Acceso sin token | `GET /api/laboratorios` sin header `Authorization` | Responde 401 con mensaje solicitando iniciar sesión. |
| Acceso con token inválido | `GET /api/laboratorios` con un token modificado/corrupto | Responde 401 indicando sesión inválida. |
| Acceso con token expirado | Token generado hace más de 2 horas | Responde 401 indicando sesión expirada. |
| Acceso con token válido | `GET /api/laboratorios` con token de un login reciente | Responde 200 con la lista de laboratorios. |
| Frontend ante sesión expirada | El backend responde 401 durante el uso de la app | El frontend cierra la sesión local y solicita iniciar sesión nuevamente. |

---

## Implementación general del proyecto

**Requisitos previos**

- Node.js y npm instalados (entorno probado con Node v24.21.0).
- SQL Server (local o remoto) con acceso de lectura/escritura.

**Backend**

```bash
cd backend
npm install
npm run dev
```

- Ejecuta en: `http://localhost:3000`
- Documentación Swagger: `http://localhost:3000/api-docs`

**Configuración de la base de datos (SQL Server)**

1. Ejecutar `backend/sql/schema.sql` en su instancia de SQL Server (crea la base `QualityLabDB`, las tablas y los datos de ejemplo).
2. Copiar `backend/.env.example` como `backend/.env` y completar `DB_SERVER`, `DB_USER`, `DB_PASSWORD`, etc. (cada integrante usa su propia instancia local de SQL Server).
3. Instalar las dependencias del backend con `npm install` (dentro de `backend/`).

**Frontend**

```bash
cd ReservaLab-UTN
npm install
npm run dev
```

- Ejecuta en: `http://localhost:5173`
- Comandos adicionales: `npm run lint` (revisión de código) y `npm run build` (compilación de producción).

**Variables de entorno del frontend**

Copiar `ReservaLab-UTN/.env.example` como `ReservaLab-UTN/.env`:

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `VITE_API_URL` | URL base del backend | `http://localhost:3000` |
| `VITE_USAR_MOCK` | `true` para usar datos simulados sin backend | `false` |

**Cómo ejecutar el proyecto completo**

1. Base de datos: ejecutar `backend/sql/schema.sql` en SQL Server y configurar `backend/.env`.
2. Backend: `cd backend && npm install && npm run dev` (puerto 3000).
3. Frontend: `cd ReservaLab-UTN && npm install && npm run dev` (puerto 5173).
4. Abrir `http://localhost:5173`, iniciar sesión (por ejemplo `admin@utn.ac.cr` / `admin1234`) y usar la sección "Laboratorios".

**Notas de deployment**

- Para producción: `npm run build` en `ReservaLab-UTN/` genera la carpeta `dist/`, que se puede servir con cualquier servidor estático.
- Definir `VITE_API_URL` con la URL pública del backend antes de compilar, porque Vite incluye esa variable en el build.
- El backend ya tiene CORS habilitado; en producción conviene restringirlo al dominio del frontend.

---

## Pruebas

### Pruebas de HU1

| Prueba | Descripción |
|---|---|
| Login válido | Verificar que el backend permita el acceso con credenciales correctas. |
| Login inválido | Verificar que el backend rechace credenciales incorrectas. |
| Campos vacíos | Verificar el comportamiento cuando no se envían todos los datos requeridos. |
| Admin access | Verificar la autenticación de un usuario con rol Administrador. |
| User access | Verificar la autenticación de un usuario con rol Usuario. |
| Persistencia de sesión | Verificar que el usuario autenticado pueda mantenerse identificado durante la sesión. |
| Logout | Verificar el cierre de sesión desde el frontend. |
| Backend no disponible | Verificar el comportamiento del frontend cuando la API no está disponible. |
| Intentos fallidos | Después de 3 intentos fallidos consecutivos, se muestra una advertencia de seguridad al usuario. |

#### Pruebas unitarias automatizadas de HU1

Se realizaron **21 pruebas unitarias** cubriendo los dos componentes de HU1: el servicio de autenticación `backend/src/services/authService.js` (17 pruebas) y el controlador `backend/src/controllers/authController.js` (4 pruebas). Ambas suites utilizan **Jest 30.5.2**, siguen el patrón **AAA** (Arrange, Act, Assert) y aíslan sus dependencias mediante mocks: `usuarioRepository`, `bcryptjs` y `jsonwebtoken` para el servicio, y `authService` para el controlador.

**Archivos de prueba:** `backend/tests/authService.test.js` y `backend/tests/authController.test.js`.

**Servicio de autenticación (17 pruebas):**
- **4 pruebas positivas (P01–P04):** inicio de sesión con credenciales válidas, identificación de roles, generación y verificación de tokens JWT.
- **6 pruebas negativas (N01–N06):** campos vacíos, correo inexistente, contraseña incorrecta y tokens inválidos o expirados.
- **3 pruebas de excepción (E01–E03):** errores simulados del repositorio de usuarios, de `bcrypt.compare` y de `jwt.sign`.
- **4 pruebas de seguridad (S01–S04):** rechazo de una entrada con patrón de inyección SQL en el repositorio en memoria, comprobación del formato bcrypt de los hashes, comportamiento tras tres intentos fallidos y manejo de un correo recibido como objeto.

**Controlador de autenticación (4 pruebas):**
- **1 prueba positiva:** login exitoso, respuesta 200 con usuario y token.
- **2 pruebas negativas:** credenciales incorrectas (401), campos incompletos (401).
- **1 prueba de excepción:** error inesperado del servicio (500).

**Resultados de las pruebas:** se ejecutaron **21 pruebas, todas aprobadas**, sin fallos, mediante `npm test` (2 suites aprobadas).

**Cobertura de código:** tanto `authService.js` como `authController.js` obtuvieron **100 % de sentencias, ramas, funciones y líneas**, superando el mínimo del 70 % exigido por el Taller V. Estas métricas se refieren exclusivamente a estos dos componentes, no a todo el backend.

**Ejecución desde `backend/`:**

```bash
npm install
npm test -- --coverage
```

El reporte HTML puede consultarse en `backend/coverage/lcov-report/index.html`. La carpeta `coverage/` está excluida del control de versiones; las evidencias de resultados se incorporaron a la Wiki del proyecto.

**Análisis de seguridad:** se identificaron oportunidades de mejora relacionadas con la ausencia de bloqueo o limitación de intentos fallidos en el backend, la validación de tipos de entrada, el manejo de errores inesperados y la configuración de una clave JWT segura en producción. A nivel de controlador, se identificó que los errores se responden con un mensaje genérico (sin logging detallado) y que no existe validación de formato de correo antes de delegar al servicio. Se recomienda implementar controles de intentos de acceso, validar las credenciales recibidas y gestionar los errores de manera controlada en ambos niveles.

**Alcance de las pruebas de seguridad:** la prueba S01 no verifica consultas SQL reales, porque la autenticación todavía utiliza datos en memoria; la prueba S02 comprueba el formato de los hashes almacenados, no su validez criptográfica. Asimismo, las pruebas que detectan comportamientos inseguros documentan el estado actual del servicio y no implican que esos riesgos ya se hayan corregido.

Documentación complementaria: [Guía de trabajo con ramas y merge](docs/GUIA_GIT_EQUIPO.md).

### Pruebas de HU2

| Prueba | Entrada | Resultado esperado |
|---|---|---|
| Listar laboratorios existentes | `GET /api/laboratorios` | Devuelve la lista de laboratorios con nombre, ubicación, capacidad y estado. |
| Laboratorio habilitado | Laboratorio con estado "Habilitado" | Se muestra claramente como "Habilitado". |
| Laboratorio fuera de servicio | Laboratorio con estado "Fuera de servicio" | Se muestra claramente marcado como "Fuera de servicio". |
| Filtrar por estado | Parámetro `estado` | Se muestran únicamente los laboratorios que coinciden con el estado seleccionado. |
| Filtrar por ubicación | Parámetro `ubicacion` | Se muestran únicamente los laboratorios que coinciden con la ubicación seleccionada. |
| Sin coincidencias en el filtro | Filtro que no coincide con ningún laboratorio | Muestra el mensaje "ningún laboratorio coincide con los filtros". |
| Lista vacía | No hay laboratorios registrados | Muestra un mensaje apropiado, sin errores. |
| Backend no disponible | Servidor apagado | Muestra un mensaje de error y el botón "Reintentar". |
| Seleccionar laboratorio | Clic en "Seleccionar" | Permite continuar a la consulta de disponibilidad del laboratorio seleccionado. |

### Pruebas de HU3

| Prueba | Entrada | Resultado esperado |
|---|---|---|
| Consulta con horario válido y laboratorio libre | Laboratorio X, fecha futura, 10:00–12:00 sin reservas previas | Responde "Disponible". |
| Consulta con horario en conflicto | Laboratorio X, mismo horario que una reserva existente | Responde "No disponible". |
| Hora final menor a la inicial | 12:00 inicio – 10:00 fin | Rechaza la consulta e indica que el horario es inválido. |
| Hora final igual a la inicial | 10:00 inicio – 10:00 fin | Rechaza la consulta e indica que el horario es inválido. |
| Campos faltantes | Fecha u horas vacías | El frontend impide enviar la consulta. |
| Reserva cancelada | Horario con una reserva previamente cancelada | Responde "Disponible" si no existen otras reservas que generen conflicto. |
| Laboratorio fuera de servicio | Consulta sobre laboratorio con estado "Fuera de servicio" | Responde "No disponible" y no muestra el botón para continuar. |
| Consulta con fecha válida | Fecha, hora inicial y hora final válidas | El sistema realiza correctamente la consulta al endpoint de disponibilidad. |
| Backend no disponible | Servidor apagado durante la consulta | El frontend muestra un mensaje de error sin romperse. |

---

## Limitaciones conocidas

- Los laboratorios y reservas (HU2/HU3) ya persisten en SQL Server. Las credenciales de usuario (HU1) siguen almacenadas en memoria; se planea migrarlas a SQL Server en un próximo sprint.
- El middleware de autorización por rol (`requireRole`) está implementado pero aún no se aplica a ninguna ruta, ya que las funcionalidades exclusivas de Administrador (cancelar reservas ajenas, cambiar estado de laboratorio) se implementarán en un próximo sprint.

## Gestión del proyecto

Backlog y seguimiento de Sprints: [https://dev.azure.com/QualityLab-UTN/ReservaLab-UTN]

## Credenciales de prueba

Definidas en `backend/src/data/usuariosData.js` (el inicio de sesión se realiza con correo electrónico):

| Correo electrónico | Contraseña | Rol |
|---|---|---|
| admin@utn.ac.cr | admin1234 | Administrador |
| juan@utn.ac.cr | juan1234 | Usuario |
| maria@utn.ac.cr | maria1234 | Usuario |

## Estructura general

```
qualitylab/
├── backend/               # API REST (Node.js + Express)
│   ├── index.js
│   ├── package.json       # Scripts de Jest y dependencias del backend
│   ├── sql/
│   │   └── schema.sql     # Creación de base de datos, tablas y datos de ejemplo
│   ├── .env.example       # Plantilla de variables de entorno (SQL Server)
│   ├── tests/              # Pruebas unitarias (Jest): authService.test.js, authController.test.js
│   └── src/
│       ├── config/        # Documentación Swagger + conexión a SQL Server (db.js)
│       ├── controllers/   # Traducción HTTP <-> servicios
│       ├── data/          # Datos en memoria (usuarios)
│       ├── middleware/    # Autenticación y autorización (JWT, roles)
│       ├── repositories/  # Acceso a datos (usuarios en memoria, laboratorios/reservas en SQL Server)
│       ├── routes/        # Definición de rutas
│       └── services/      # Reglas de negocio
├── ReservaLab-UTN/        # Frontend (React + Vite)
│   ├── .env.example       # Plantilla de variables de entorno (VITE_API_URL)
│   └── src/
│       ├── assets/
│       ├── components/    # Login, Dashboard, Laboratorios, Disponibilidad
│       ├── services/      # authService.js y laboratorioService.js
│       ├── App.jsx
│       ├── App.css
│       ├── index.css
│       └── main.jsx
├── docs/                  # Documentación técnica y guía de Git del equipo
├── .gitignore
└── README.md
```