# QualityLab

Sistema Web de Reservas de Laboratorios para la **Universidad Técnica Nacional (UTN)**, desarrollado como parte del curso **ISW-622 – Pruebas de Software**.

Actualmente se implementaron:

- **HU1: Inicio de sesión**
- **HU2: Visualizar laboratorios**
- **HU3: Consultar disponibilidad de un laboratorio**
- **HU4: Registrar una reserva**
- **HU5: Validar horario de reserva**
- **HU6: Evitar conflictos entre reservas**
- **HU7: Consultar mis reservas**
- **HU8: Cancelar una reserva**
- **HU9: Administrar estado de laboratorio (opcional)**
- **HU10: Persistencia de información (opcional, mediante SQL Server)**
- **RNF1: Seguridad de autenticación**

## Tabla de contenido

1. [Arquitectura general](#arquitectura-general)
2. [Estructura general](#estructura-general)
3. [Implementación general del proyecto](#implementación-general-del-proyecto)
4. [Credenciales de prueba](#credenciales-de-prueba)
5. Historias de usuario: [HU1](#hu1--inicio-de-sesión), [HU2](#hu2--visualizar-laboratorios), [HU3](#hu3--consultar-disponibilidad), [HU4](#hu4--registrar-una-reserva), [HU5](#hu5--validar-horario-de-reserva), [HU6](#hu6--evitar-conflictos-entre-reservas), [HU7](#hu7--consultar-mis-reservas), [HU8](#hu8--cancelar-una-reserva)
6. [RNF1 — Seguridad de autenticación](#rnf1--seguridad-de-autenticación)
7. [Casos de prueba por historia de usuario](#casos-de-prueba-por-historia-de-usuario)
8. [Relación entre criterios de aceptación y pruebas](#relación-entre-criterios-de-aceptación-y-pruebas)
9. [Pruebas unitarias](#pruebas-unitarias)
10. [Pruebas de integración (Testcontainers)](#pruebas-de-integración-testcontainers)
11. [Integración continua (CI)](#integración-continua-ci)
12. [Calendario y reservas locales](#calendario-y-reservas-locales)
13. [Limitaciones conocidas](#limitaciones-conocidas)
14. [Gestión del proyecto](#gestión-del-proyecto)



## Arquitectura general

- El sistema está dividido en dos aplicaciones independientes: **frontend** y **backend**.
- **Frontend**: React + Vite (`ReservaLab-UTN/`). La interfaz se organiza en componentes (`components/`), servicios de consumo del API (`services/`) y estilo en CSS plano.
- **Backend**: API REST con Node.js y Express (`backend/`), organizada por capas: rutas, controladores, servicios, repositorios y datos. Incluye documentación Swagger.
- La comunicación entre frontend y backend se realiza por **HTTP** mediante `fetch`. El frontend valida los formularios para dar respuestas inmediatas; el backend vuelve a validar las reglas de negocio, la autenticación y los permisos antes de consultar o modificar SQL Server.
- La separación de responsabilidades entre frontend y backend busca cohesión y bajo acoplamiento, de modo que cada capa pueda mantenerse y probarse de forma independiente.
- **Persistencia**: los laboratorios, sus estados y las reservas activas o canceladas se almacenan en **SQL Server** (ver `backend/sql/schema.sql`), mediante `mssql` y un pool de conexiones (`src/config/db.js`). Esto implementa HU10 sin depender del almacenamiento del navegador. Los usuarios de demostración y sus hashes bcrypt siguen definidos en memoria.
- **Concurrencia**: el registro obtiene un bloqueo exclusivo por laboratorio y fecha mediante `sp_getapplock`, dentro de una transacción; la comprobación de conflictos y la inserción comparten esa transacción.
- **Calendario**: consulta las reservas activas reales de la API; el Administrador puede cancelar reservas ajenas desde esta pantalla.
- **Pruebas y calidad**: Jest para pruebas aisladas y de integración, Testcontainers para SQL Server temporal, Playwright para flujos de navegador, k6 para rendimiento y SonarQube Cloud para análisis estático.

---

## Estructura general

```text
qualitylab/
├── backend/                       # API REST con Node.js y Express
│   ├── index.js
│   ├── package.json               # Comandos de ejecución, Jest y cobertura
│   ├── sql/schema.sql             # Base QualityLabDB, tablas y datos de ejemplo
│   ├── .env                       # Configuración local, excluida de Git
│   ├── src/
│   │   ├── config/                # Swagger y conexión a SQL Server
│   │   ├── controllers/           # Traducción entre HTTP y servicios
│   │   ├── data/                  # Usuarios de demostración con hashes bcrypt
│   │   ├── middleware/            # Autenticación y autorización por rol
│   │   ├── repositories/          # Acceso a datos y bloqueo de reservas
│   │   ├── routes/                # Endpoints de la API
│   │   └── services/              # Reglas de negocio
│   ├── tests/
│   │   ├── *.test.js              # 15 archivos de pruebas aisladas
│   │   └── Integration/           # SQL Server temporal con Testcontainers
│   └── coverage/                  # Reportes generados, excluidos de Git
├── ReservaLab-UTN/                 # Frontend React + Vite
│   ├── .env                       # Variables VITE_* locales
│   ├── playwright.config.js       # Configuración de pruebas E2E
│   ├── e2e/                       # Pruebas de navegador
│   ├── playwright-report/         # Reporte HTML generado
│   ├── test-results/              # Evidencias de Playwright
│   └── src/
│       ├── assets/
│       ├── components/            # Login, laboratorios, reservas, calendario y estados
│       ├── services/              # Consumo de la API y utilidades locales heredadas
│       ├── utils/                 # Horas disponibles y límites del horario
│       ├── App.jsx
│       ├── App.css
│       ├── index.css
│       └── main.jsx
├── k6/                            # Humo, flujo de reserva y carga progresiva
├── mcp/                           # Servidor MCP complementario
├── mcp-cliente/                   # Cliente de IA complementario
├── azure-pipelines.yml            # Pruebas, compilación, Sonar y artefactos
├── sonar-project.properties
├── ejecutar-sonar.ps1
├── .gitignore
└── README.md
```

Las carpetas de reportes se crean al ejecutar sus comandos. Los módulos MCP son complementarios y no son necesarios para iniciar la aplicación ni ejecutar las pruebas aquí descritas.

---

## Implementación general del proyecto

**Requisitos previos**

| Requisito | Uso |
|---|---|
| Node.js y npm | Backend y frontend. Entorno local comprobado con Node.js 24.21.0; el pipeline configura Node.js 22. |
| SQL Server | Persistencia de la aplicación y pruebas E2E o de rendimiento. |
| Docker Desktop en ejecución | Pruebas de integración con SQL Server temporal. |
| Chromium de Playwright | Pruebas de navegador; se instala con `npx playwright install chromium`. |
| k6 | Solo para ejecutar las pruebas de rendimiento locales. |

Los comandos de esta guía se ejecutan desde la carpeta indicada. La raíz del repositorio no contiene `package.json`: las dependencias se instalan en `backend/` y `ReservaLab-UTN/`.

**Configuración de la base de datos (SQL Server)**

1. Ejecutar `backend/sql/schema.sql` en SQL Server Management Studio. Crea `QualityLabDB`, las tablas y los datos de ejemplo si no existen; también agrega la columna `Responsable` a esquemas anteriores.
2. Crear o revisar `backend/.env` con los datos de la instancia local. La copia revisada no contiene `backend/.env.example`; no es necesario copiar una plantilla inexistente.
3. Mantener SQL Server accesible mediante los datos de conexión configurados. No compartir ni subir a Git el archivo `.env`.

Ejemplo de `backend/.env` — sustituir los valores indicados:

```dotenv
DB_SERVER=localhost
DB_PORT=1433
DB_NAME=QualityLabDB
DB_USER=usuario_sql
DB_PASSWORD=reemplazar_por_la_clave_local
DB_ENCRYPT=false
DB_TRUST_CERT=true
JWT_SECRET=reemplazar_por_un_secreto_propio
PORT=3000
```

**Backend**

Desde `backend/`:

```powershell
npm install
npm start
```

Para desarrollo con reinicio automático se puede usar `npm run dev` en lugar de `npm start`. Mantener esta terminal abierta.

| Recurso | Dirección |
|---|---|
| API | [http://localhost:3000](http://localhost:3000) — usar sus endpoints `/api/*`. |
| Documentación Swagger | [http://localhost:3000/api-docs](http://localhost:3000/api-docs) |

**Frontend**

En otra terminal, desde `ReservaLab-UTN/`:

```powershell
npm install
npm run dev
```

Abrir [http://localhost:5173](http://localhost:5173), o el puerto que informe Vite. `npm run lint` revisa el código y `npm run build` genera la compilación de producción.

**Variables de entorno del frontend**

Crear o revisar `ReservaLab-UTN/.env`:

```dotenv
VITE_API_URL=http://localhost:3000
VITE_USAR_MOCK=false
```

| Variable | Descripción | Valor para la demostración integrada |
|---|---|---|
| `VITE_API_URL` | Dirección base del backend. | `http://localhost:3000` |
| `VITE_USAR_MOCK` | Selecciona los caminos simulados de algunos servicios. El calendario y la administración de estados actuales consultan la API. | `false` |

Reiniciar Vite después de cambiar estas variables. El modo simulado heredado no constituye una demostración completa de HU1–HU10.

**Cómo ejecutar el proyecto completo**

1. Preparar la base y las variables de entorno.
2. Terminal 1: iniciar el backend desde `backend/` con `npm start`.
3. Terminal 2: iniciar el frontend desde `ReservaLab-UTN/` con `npm run dev`.
4. Iniciar sesión con una cuenta de demostración y usar **Laboratorios**, **Mis reservas** y **Calendario**. El Administrador también dispone de **Estado de laboratorios**.
5. Elegir una fecha futura y un horario libre entre las 07:00 y las 19:00, en intervalos de media hora y con duración máxima de cuatro horas.

**Pruebas automatizadas**

| Tipo | Carpeta de ejecución | Comando | Dependencias |
|---|---|---|---|
| Unitarias y componentes aislados | `backend/` | `npm test` | Dependencias npm; sin SQL Server real ni Docker. |
| Integración real | `backend/` | `npm run test:integration` | Docker Desktop activo; Testcontainers prepara SQL Server temporal. |
| Unitarias e integración | `backend/` | `npm run test:all` | Docker Desktop activo. |
| Cobertura de unitarias | `backend/` | `npm run test:coverage` | Genera `coverage/lcov-report/index.html`. |
| Cobertura conjunta | `backend/` | `npm run test:all -- --coverage` | Docker Desktop activo; cambia el alcance de cobertura respecto del reporte de unitarias. |
| E2E con navegador visible | `ReservaLab-UTN/` | `npx playwright test --headed` | SQL Server de la aplicación, backend y Chromium. |
| Reporte E2E | `ReservaLab-UTN/` | `npx playwright show-report` | Reporte generado por una ejecución anterior. |

Instalación inicial de Chromium, desde `ReservaLab-UTN/`:

```powershell
npx playwright install chromium
```

Playwright inicia el frontend automáticamente en el puerto 5173 si no existe uno disponible; reutiliza el servidor local existente fuera de CI. El backend y SQL Server deben estar preparados antes de la prueba. Las pruebas se ejecutan con un solo trabajador porque comparten base de datos y pueden crear o cancelar reservas reales.

Para observar las acciones más despacio, agregar `launchOptions: { slowMo: 1000 }` dentro de `use` en `playwright.config.js`; aumentar el `timeout` general si el flujo necesita más tiempo. `slowMo` ralentiza las acciones y `timeout` fija el máximo por prueba; no son la misma opción.

**Estado de las pruebas y evidencia disponible**

| Ejecución o grupo | Aprobadas | Fallidas | Estado y alcance de la evidencia |
|---|---:|---:|---|
| Jest: suite aislada actual | 188 | 0 | **Aprobada**: 15 archivos; ejecución verificada el 04/12/2026 22:19 (Costa Rica, UTC−6). |
| Integración: registro anterior del README | 32 | 0 documentadas | **Aprobada (registro previo)**: seis archivos de la versión anterior; no acredita todos los cambios actuales. |
| Integración: versión actual, incluidos concurrencia y HU9/HU10 | 39 | 0 | **Aprobada**: 7 suites; `npm run test:integration`; duración total 68,676 s. Evidencia: salida de terminal compartida por el equipo. |
| Playwright: registro `resultado-playwright.txt` | 7 | 0 | **Aprobada (registro previo)**: ejecución del 01/12/2026; no representa toda la suite actual. |
| Playwright: calendario del Administrador y estado de laboratorios | 2 | 0 | **Aprobada**: reporte HTML local del 04/12/2026, 22:02 (Costa Rica); ejecución limitada a esos dos archivos. |
| Playwright: suite completa actual | 23 | 0 | **Aprobada**: Chromium, 1 trabajador; `npx playwright test --headed`; duración total 42,8 s. Evidencia: salida de terminal compartida por el equipo. |

Los resultados previos se conservan como antecedentes y no se suman a las ejecuciones actuales. Las últimas ejecuciones registradas reúnen **250 pruebas aprobadas: 188 aisladas de Jest, 39 de integración y 23 E2E; cero fallidas** en esos tres grupos. Son ejecuciones separadas, no un único comando ni una medición de cobertura. Las nuevas salidas de integración y E2E fueron compartidas por el equipo; no incluyen fecha ni commit. Los casos manuales de las tablas posteriores conservan su resultado documentado y no se presentan como una nueva ejecución manual.

El detalle de Jest está en [Pruebas unitarias](#pruebas-unitarias) y [Pruebas de integración](#pruebas-de-integración-testcontainers). La automatización definida en Azure Pipelines se describe en [Integración continua](#integración-continua-ci).

**Pruebas de rendimiento con k6**

Ejecutar desde la raíz del repositorio, con k6 instalado, el backend activo en el puerto 3000 y SQL Server preparado:

| Prueba | Comando | Carga y duración programadas | Estado registrado |
|---|---|---|---|
| Humo | `k6 run k6/smoke.js` | 3 usuarios virtuales durante 10 segundos; inicio de sesión. | **Aprobada (registro previo)** según el README original; sin resumen nuevo disponible. |
| Flujo de reserva | `k6 run k6/reserva.js` | Hasta 10 usuarios virtuales; login, laboratorios y registro; 70 segundos de etapas. | **Aprobada (registro previo)** según el README original; sin resumen nuevo disponible. |
| Carga progresiva | `k6 run k6/carga-progresiva.js` | 10, 25, 50, 100 y 200 usuarios virtuales; 128 segundos de etapas. | **Fallida**: la ejecución comunicada incumplió umbrales de verificaciones, errores y tiempos globales y por endpoint. |

Las etapas indican la duración configurada; el cierre de iteraciones puede prolongar la ejecución. Las pruebas de reserva y carga progresiva crean datos reales en la base de la aplicación.

| Métrica | Umbral definido |
|---|---|
| `http_req_failed` | Menos del 1 % de solicitudes fallidas. |
| `checks` | Más del 99 % de verificaciones aprobadas. |
| `http_req_duration` global | p95 menor a 1000 ms. |
| `http_req_duration{endpoint:login}` | p95 menor a 1000 ms; aplica a reserva y progresiva. |
| `http_req_duration{endpoint:laboratorios}` | p95 menor a 500 ms; aplica a reserva y progresiva. |
| `http_req_duration{endpoint:reservas}` | p95 menor a 1000 ms; aplica a reserva y progresiva. |
| `reservas_conflicto` | Cero respuestas 409; aplica a reserva y progresiva. |

El p95 es el percentil 95 del tiempo de respuesta. El mensaje `thresholds ... have been crossed` indica incumplimiento de los objetivos; por sí solo no identifica la causa ni el nivel exacto de usuarios donde comenzó. El README original mencionaba un antecedente a 50 usuarios con p95 global de 1,51 s; ese dato no se atribuye a la ejecución más reciente porque falta su resumen completo.

Para guardar un resumen numérico de una nueva ejecución:

```powershell
k6 run --summary-export=summary-smoke.json k6/smoke.js
k6 run --summary-export=summary-reserva.json k6/reserva.js
k6 run --summary-export=summary-progresiva.json k6/carga-progresiva.js
```

**Notas de deployment**

- Ejecutar `npm run build` dentro de `ReservaLab-UTN/`; genera `dist/` para servir el frontend.
- Definir `VITE_API_URL` antes de compilar, porque Vite incorpora su valor en el frontend generado.
- Iniciar el backend con `npm start` y configurar `DB_*`, `JWT_SECRET` y `PORT` en el entorno del servidor.
- Antes de publicar, revisar pruebas unitarias, integración, E2E y compilación, y registrar sus resultados por separado de la cobertura.
- La configuración actual usa CORS global y un secreto JWT de desarrollo como respaldo. Restringir los orígenes y definir un secreto propio al desplegar.

---

## Credenciales de prueba

Cuentas de demostración definidas en `backend/src/data/usuariosData.js`; no usar estas credenciales como cuentas de producción:

| Correo electrónico | Contraseña | Rol |
|---|---|---|
| admin@utn.ac.cr | admin1234 | Administrador |
| juan@utn.ac.cr | juan1234 | Usuario |
| maria@utn.ac.cr | maria1234 | Usuario |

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

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Backend | `POST /api/auth/login` | Endpoint de inicio de sesión, organizado en capas (`routes` → `controllers` → `services` → `repositories` → `data`). |
| Backend | `backend/src/data/usuariosData.js` | Usuarios de ejemplo con sus contraseñas (en hash bcrypt). |
| Frontend | `src/components/Login.jsx` | Formulario de correo y contraseña; muestra mensajes de error ante credenciales inválidas y una advertencia tras 3 intentos fallidos consecutivos. |
| Frontend | `src/components/Dashboard.jsx` | Pantalla posterior al login; muestra el nombre y rol del usuario autenticado y permite cerrar sesión. |
| Frontend | `src/services/authService.js` | Llamadas al endpoint de login y manejo de la sesión en `sessionStorage` (usuario con `id`, `usuario` y `rol`, y el token JWT en una clave separada). |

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

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Frontend | `src/components/Laboratorios.jsx` | Consume `GET /api/laboratorios` y muestra nombre, ubicación, capacidad y estado ("Habilitado" o "Fuera de servicio") de cada laboratorio. |
| Frontend | `src/components/Laboratorios.jsx` | Filtra por estado y por ubicación (parámetros `estado` y `ubicacion` del endpoint) y ofrece el botón "Seleccionar" para iniciar la reserva. |
| Frontend | `src/components/Laboratorios.jsx` | Maneja los estados de carga, error (con botón "Reintentar"), lista vacía y "ningún laboratorio coincide con los filtros". |
| Servicio (frontend) | `src/services/laboratorioService.js` | Concentra las llamadas a la API, igual que `authService.js`. |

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

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Backend | `backend/src/services/disponibilidadService.js` | Valida la consulta y calcula si el horario está libre con las reservas activas del laboratorio; las canceladas no se toman en cuenta. |
| Frontend | `src/components/Disponibilidad.jsx` | Se abre al seleccionar un laboratorio. El usuario indica fecha, hora inicial y hora final; valida que no falten datos y que la hora final sea mayor que la inicial. |
| Frontend | `src/components/Disponibilidad.jsx` | Consulta `GET /api/laboratorios/{id}/disponibilidad?fecha=&horaInicio=&horaFin=` y muestra **"Disponible"** o **"No disponible"**. Si está disponible, aparece el botón "Continuar con la reserva". |
| Frontend | `src/components/Disponibilidad.jsx` | Los laboratorios fuera de servicio muestran un aviso y no permiten continuar. |
| Servicio (frontend) | `src/services/laboratorioService.js` | Reutilizado para consumir el endpoint de disponibilidad. |

---

## HU4 — Registrar una reserva

### Definición de hecho

| Criterio | Descripción |
|---|---|
| Integración | El frontend consume correctamente `POST /api/reservas`. |
| Datos de la reserva | El usuario indica laboratorio, fecha, hora de inicio y hora de finalización. |
| Responsable | El responsable de la reserva es siempre el usuario autenticado (se toma del token, no del formulario). |
| Campos obligatorios | Todos los campos deben completarse; si falta alguno se muestra un mensaje y no se envía la reserva. |
| Validación de horas | La hora final debe ser posterior a la hora inicial (se valida en frontend y en backend). |
| Confirmación | El sistema muestra una confirmación cuando la reserva se registra correctamente. |
| Persistencia | La reserva se almacena en SQL Server (tabla `Reservas`, estado `Activa`, con su responsable). |
| Manejo de errores | El frontend muestra los errores del backend y los de conexión sin romperse. |
| Repositorio | El código está subido a GitLab con commits que referencian el PBI #4. |

### Implementación

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Backend | `POST /api/reservas` | Endpoint protegido con `requireAuth`, con cuerpo `{ laboratorioId, fecha, horaInicio, horaFin }`. Documentado en Swagger (`/api-docs`). |
| Backend | Respuestas | `201` con la reserva creada (`id`, laboratorio, fecha, horas, `estado: "Activa"`, `responsable`); `400` si faltan campos, el formato es inválido, la hora final no es posterior a la inicial o el laboratorio está fuera de servicio; `401` sin sesión; `404` si el laboratorio no existe. |
| Frontend | `src/components/ReservaForm.jsx` | Muestra el laboratorio y el responsable (solo lectura) y los campos fecha, hora de inicio y hora de finalización; valida campos vacíos y hora final posterior a la inicial. |
| Frontend | `src/services/reservaService.js` | Envía la reserva al backend; el formulario muestra la confirmación con el número de reserva. |
| Frontend | `src/components/Disponibilidad.jsx` | Abre el formulario con el botón "Continuar con la reserva". |

La arquitectura se describe en las *Notas de la solución — HU4*.

### Notas de la solución — HU4 (arquitectura del registro de reservas)

HU4 sigue la misma arquitectura por capas del resto del backend; cada capa tiene una única responsabilidad:

El formulario `ReservaForm.jsx` llama al servicio del frontend, que envía el `POST` autenticado a la API. La ruta delega al controlador y al servicio de negocio; este consulta los repositorios de laboratorios y reservas antes de guardar en SQL Server.

| Elemento | Archivo | Responsabilidad |
|---|---|---|
| Ruta | `routes/reservaRoutes.js` | Define `POST /api/reservas` y su documentación Swagger. Se monta en `app.js` detrás de `requireAuth`, por lo que sin token válido responde 401 (RNF1). |
| Controlador | `controllers/reservaController.js` | Traduce el resultado a HTTP: 201 al registrar; 400/401/404 según el error, 409 ante conflicto y 500 ante fallos inesperados. |
| Servicio | `services/reservaService.js` | Reglas de negocio de HU4 (campos obligatorios, formato, hora final posterior a la inicial, laboratorio existente y habilitado). Asigna como responsable al **usuario autenticado** del token (`req.usuario`) e ignora cualquier "responsable" del cuerpo. No depende de Express, por lo que se prueba con Jest. |
| Repositorio | `repositories/reservaRepository.js` | `crear()` hace el `INSERT` en `Reservas` (estado inicial `Activa`) con consultas parametrizadas. HU5 y HU6 reutilizan el mismo repositorio. |
| Persistencia | `backend/sql/schema.sql` | La tabla `Reservas` tiene la columna `Responsable`; el script también la agrega a bases ya creadas. |
| Frontend | `components/ReservaForm.jsx`, `services/reservaService.js` | Formulario y consumo del API. Se abre desde "Continuar con la reserva" (HU3), prellenado con la fecha y el horario consultados. |
| Alcance | — | El registro integra las validaciones de HU4, el horario de HU5 y los conflictos de HU6 antes de guardar; se documentan por separado para mantener trazabilidad con cada historia. |

---

## HU5 — Validar horario de reserva

### Definición de hecho

| Criterio | Descripción |
|---|---|
| Hora inicial menor a la final | La hora inicial debe ser menor que la hora final (regla ya validada desde HU4). |
| Fecha no anterior a hoy | No se permiten reservas en fechas anteriores a la fecha actual. |
| Horario de funcionamiento | Los laboratorios solo pueden reservarse dentro del horario establecido (07:00–19:00), en intervalos de media hora. |
| Duración máxima | Una reserva no puede superar la duración máxima de 4 horas. |
| Mensajes de rechazo | Si alguna regla no se cumple, el sistema rechaza la reserva e informa al usuario la razón específica. |
| Validación en frontend y backend | El frontend valida de forma anticipada, para una respuesta inmediata; el backend valida de forma autoritativa, ya que es la validación que realmente protege los datos. |
| Repositorio | El código está subido a GitLab con commits que referencian el PBI #5. |

### Implementación

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Backend | `backend/src/services/horarioService.js` | Centraliza las constantes y la generación de horas: apertura `07:00`, cierre `19:00`, intervalo de 30 minutos y duración máxima de 4 horas (240 minutos). |
| Backend | `backend/src/services/horarioValidacionService.js` | Reglas de HU5 en `validarHorarioReserva({ fecha, horaInicio, horaFin })`. Es un módulo puro, sin Express ni otros servicios, por lo que se prueba de forma aislada. |
| Backend | `backend/src/services/reservaService.js` | Integra la validación justo después de comprobar que la hora final sea posterior a la inicial, con el mismo patrón `{ exito, tipo, mensaje }`, así el controlador no cambia. |
| Frontend | `components/ReservaForm.jsx` | Valida los mismos tres criterios (fecha pasada, horario permitido y duración máxima) antes de enviar la petición y muestra el error de inmediato. |
| Frontend | `utils/horario.js` | Genera las listas desplegables de hora inicial (07:00–18:30) y final (07:30–19:00), cada media hora, por lo que no se puede elegir una hora fuera del intervalo. |
| Alcance | — | El horario de funcionamiento es fijo y global para todos los laboratorios, ya que el documento del proyecto no especifica horarios distintos entre ellos. |

---

## HU6 — Evitar conflictos entre reservas

### Definición de hecho

| Criterio | Descripción |
|---|---|
| Detección de traslapes | El sistema rechaza una reserva si se traslapa con otra reserva activa del mismo laboratorio en la misma fecha. |
| Horarios contiguos | Una reserva que empieza justo cuando termina otra (por ejemplo 10:00–12:00 y 12:00–14:00) no se considera conflicto. |
| Reservas canceladas | Las reservas con estado "Cancelada" no generan conflicto. |
| Respuesta del backend | Ante un conflicto, `POST /api/reservas` responde `409 Conflict` con un mensaje que indica el horario ocupado, y no se guarda la reserva. |
| Mensaje en la interfaz | El formulario de reserva muestra "Horario no disponible" y el mensaje del backend, y permite cambiar el horario sin perder los datos. |
| Pruebas | Las pruebas unitarias de HU6 se ejecutan con `npm test` y todas aprueban. |
| Repositorio | El código está subido a GitLab con commits que referencian el PBI #7. |

### Implementación

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Backend | `backend/src/services/conflictoReservaService.js` | `verificar({ laboratorioId, fecha, horaInicio, horaFin })` busca una reserva del mismo laboratorio y fecha que se traslape con la nueva. Dos horarios se traslapan cuando `inicioA < finB` y `inicioB < finA`. Si la encuentra, devuelve `{ hayConflicto: true, mensaje, reservaEnConflicto }`. |
| Backend | `backend/src/repositories/reservaRepository.js` | `buscarActivasPorLaboratorioYFecha()` excluye las reservas canceladas en la consulta SQL. |
| Backend | Reservas canceladas | El servicio también ignora las reservas con estado `Cancelada` (sin importar mayúsculas), así una cancelación (HU8) libera el horario aunque el repositorio cambie. |
| Backend | `backend/src/services/reservaService.js` | Valida horario y laboratorio; luego comprueba conflictos y ejecuta el `INSERT` dentro del bloqueo por laboratorio y fecha de `conBloqueoReserva()`. Devuelve `CONFLICTO` si corresponde. |
| Backend | `backend/src/controllers/reservaController.js` | Traduce `CONFLICTO` a **409**. Documentado en Swagger. |
| Frontend | `services/reservaService.js` | Marca la respuesta con `conflicto: true` cuando el backend responde 409. |
| Frontend | `components/ReservaForm.jsx` | Muestra "Horario no disponible" con el mensaje del backend (por ejemplo, *"El laboratorio ya está reservado de 10:00 a 12:00 en esa fecha. Elija otro horario."*) y conserva los datos para cambiar el horario. |
| Diseño | — | La detección de conflictos vive en un servicio propio con una sola responsabilidad (cohesión) y solo depende del repositorio de reservas (bajo acoplamiento). Por eso se prueba con un mock del repositorio, sin SQL Server. |

---

## HU7 — Consultar mis reservas

### Definición de hecho

| Criterio | Descripción |
|---|---|
| Integración | El frontend consume correctamente `GET /api/reservas/mis-reservas`. |
| Solo mis reservas | Se muestran únicamente las reservas del usuario autenticado; el filtro usa el usuario del token y se ignora cualquier usuario enviado por parámetro. |
| Datos de cada reserva | Cada reserva muestra laboratorio, fecha, hora inicial, hora final y estado. |
| Activas y canceladas | El usuario distingue claramente las reservas "Activa" y "Cancelada". |
| Selección para cancelar | Desde la lista, el usuario puede seleccionar una reserva activa para cancelarla (HU8). |
| Orden | Las reservas se muestran ordenadas por fecha y hora de inicio. |
| Lista vacía | Si el usuario no tiene reservas, se muestra "Aún no tiene reservas registradas." |
| Sin sesión | Sin token válido el backend responde 401 y el frontend solicita iniciar sesión. |
| Pruebas | Unitarias e integración aprobadas en las ejecuciones actuales documentadas; consultar los resúmenes de 188 pruebas aisladas y 39 de integración. |
| Repositorio | El código está subido al repositorio con commits que referencian el PBI #8. |

### Implementación

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Ruta | `routes/reservaRoutes.js` | Define `GET /api/reservas/mis-reservas`, protegida con `requireAuth` y documentada en Swagger. |
| Controlador | `controllers/reservaController.js` | Responde 200 con la lista (vacía si no hay reservas), 401 sin usuario autenticado y 500 ante fallos de base de datos. |
| Servicio | `services/reservaService.js` (`listarMisReservas`) | Devuelve las reservas del usuario del token, activas y canceladas. Nunca acepta un usuario enviado por parámetro. |
| Repositorio | `repositories/reservaRepository.js` (`buscarPorResponsable`) | Consulta `Reservas` unida con `Laboratorios` y ordena por fecha, hora de inicio e id. |
| Frontend | `src/components/MisReservas.jsx` | Lista las reservas con la etiqueta "Activa" o "Cancelada", el estado vacío y el botón "Reintentar" ante errores. |
| Frontend | `src/services/reservaService.js` (`obtenerMisReservas`) | Consume el endpoint con el token; ante 401 cierra la sesión local. |

---

## HU8 — Cancelar una reserva

### Definición de hecho

| Criterio | Descripción |
|---|---|
| Integración | El frontend consume correctamente `PATCH /api/reservas/{id}/cancelar`. |
| Cancelación | El usuario puede cancelar una de sus reservas desde "Mis reservas". |
| Confirmación previa | Antes de cancelar se muestra un diálogo de confirmación ("¿Cancelar esta reserva?") con las opciones "Conservar reserva" y "Sí, cancelar reserva". |
| Estado, no borrado | La reserva no se elimina: su estado cambia a `Cancelada` en SQL Server y sigue apareciendo en el historial. |
| Permisos | Solo el dueño de la reserva o un Administrador pueden cancelarla; otro usuario recibe `403`. |
| Reserva ya cancelada | Cancelar una reserva que ya está cancelada responde `409` y no modifica nada. |
| Horario liberado | Una reserva cancelada no genera conflicto (HU-6) ni bloquea la disponibilidad (HU-3): el horario puede volver a reservarse. |
| Manejo de errores | El frontend muestra los errores del backend y los de conexión sin romperse; ante `401` cierra la sesión local. |
| Pruebas | Unitarias e integración aprobadas en las ejecuciones actuales documentadas; consultar los resúmenes de 188 pruebas aisladas y 39 de integración. |
| Repositorio | El código está subido al repositorio con commits que referencian el PBI #9. |

### Implementación

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Backend | `PATCH /api/reservas/{id}/cancelar` | Endpoint protegido con `requireAuth` y documentado en Swagger (`/api-docs`). |
| Backend | Respuestas | `200` con la reserva cancelada; `400` si el identificador no es válido; `401` sin sesión; `403` si el usuario no es el dueño ni Administrador; `404` si la reserva no existe; `409` si ya estaba cancelada. |
| Frontend | `src/components/MisReservasCancelables.jsx` | Envuelve a `MisReservas.jsx` (HU7) y agrega la acción "Cancelar": abre el diálogo de confirmación, llama a `cancelarReserva(id)`, muestra el resultado y recarga la lista. |
| Frontend | `src/services/reservaService.js` (`cancelarReserva`) | Consume el endpoint con el token. |
| Frontend | `src/components/Dashboard.jsx` | Usa el componente en la sección "Mis reservas". |
| Disponibilidad | HU3 y HU6 | Una reserva cancelada deja de bloquear el horario: la consulta de disponibilidad y la detección de conflictos solo toman en cuenta las reservas activas. |

### Notas de la solución — HU8

La confirmación en `MisReservasCancelables.jsx` llama al servicio del frontend, que envía el `PATCH` autenticado a la API. El controlador delega en el servicio de reservas, donde se validan los permisos y el estado antes de actualizar SQL Server.

| Elemento | Archivo | Responsabilidad |
|---|---|---|
| Ruta | `routes/reservaRoutes.js` | Define `PATCH /api/reservas/:id/cancelar` y su documentación Swagger. |
| Controlador | `controllers/reservaController.js` | Traduce el resultado del servicio a HTTP; se agregaron `NO_AUTORIZADO → 403` y `YA_CANCELADA → 409`. |
| Servicio | `services/reservaService.js` (`cancelar`) | Reglas en este orden: sesión válida → identificador entero positivo → la reserva existe → el usuario es el dueño o Administrador → la reserva no está ya cancelada. Solo entonces actualiza. |
| Repositorio | `repositories/reservaRepository.js` | `buscarPorId()` y `cancelar()`, que ejecuta `UPDATE Reservas SET Estado = 'Cancelada'` con consultas parametrizadas. No se hace `DELETE`. |
| Frontend | `MisReservasCancelables.jsx` | Componente envoltorio para no modificar `MisReservas.jsx` (HU7); lo vuelve a montar tras cancelar para refrescar la lista. |
| Alcance | — | "Mis reservas" mantiene el filtro del usuario autenticado. El Administrador puede cancelar reservas ajenas desde **Calendario**, con confirmación y usando el mismo endpoint de HU8. |

---

## RNF1 — Seguridad de autenticación

### Definición de hecho

| Criterio | Descripción |
|---|---|
| Hash de contraseñas | El campo `password` almacena un hash bcrypt. El hash es un mecanismo unidireccional, no cifrado reversible; las credenciales de demostración se documentan para la práctica. |
| Protección de rutas | Ninguna funcionalidad protegida (`/api/laboratorios` y sus subrutas) es accesible sin un token de sesión válido. |
| Rechazo sin sesión | El backend rechaza con 401 cualquier petición sin token o con token inválido/expirado. |
| Permisos por rol | `requireRole('Administrador')` protege el cambio de estado del laboratorio. La cancelación verifica en el servicio si el usuario es dueño o Administrador. |
| Repositorio | El código está subido a GitLab con commits que referencian el PBI #6. |

### Implementación

| Aspecto | Archivo | Implementación |
|---|---|---|
| Hash de contraseñas | `usuariosData.js`, `authService.js` | Los usuarios de demostración contienen hashes bcrypt. `authService.js` comprueba la contraseña mediante `bcrypt.compare`; el repositorio busca al usuario por correo. |
| Autenticación por token (JWT) | `authService.js` | Al iniciar sesión, el backend genera un token JWT (`jsonwebtoken`) que el frontend guarda en `sessionStorage` y envía en el header `Authorization: Bearer <token>`. |
| Middleware de protección | `backend/src/middleware/authMiddleware.js` | `requireAuth` verifica el token y `requireRole` verifica el rol. `requireAuth` se aplica en `app.js` a `/api/laboratorios` y `/api/reservas`. |
| Frontend | `authService.js`, `laboratorioService.js`, `reservaService.js` | Guardan y envían el token; si el backend responde 401, cierran la sesión local y solicitan volver a iniciar sesión. |

---

## Casos de prueba por historia de usuario

Casos de prueba funcionales de cada historia de usuario y del RNF1 (entradas y resultados esperados). Las pruebas automatizadas se documentan en las secciones siguientes.

Convención de **Estado**: **Aprobada** (ejecución actual comprobada), **Aprobada (registro previo)** (resultado comunicado en el README original o en una evidencia anterior), **Fallida** (no cumplió lo esperado o los umbrales) y **Pendiente** (sin ejecución o evidencia actual suficiente). Las tablas funcionales de HU1–HU8 y RNF1 conservan los resultados previos del equipo; el resumen de ejecución distingue los resultados actuales.

### Pruebas de HU1

| Prueba | Descripción | Estado |
|---|---|---|
| Login válido | Verificar que el backend permita el acceso con credenciales correctas. | Aprobada (registro previo) |
| Login inválido | Verificar que el backend rechace credenciales incorrectas. | Aprobada (registro previo) |
| Campos vacíos | Verificar el comportamiento cuando no se envían todos los datos requeridos. | Aprobada (registro previo) |
| Admin access | Verificar la autenticación de un usuario con rol Administrador. | Aprobada (registro previo) |
| User access | Verificar la autenticación de un usuario con rol Usuario. | Aprobada (registro previo) |
| Persistencia de sesión | Verificar que el usuario autenticado pueda mantenerse identificado durante la sesión. | Aprobada (registro previo) |
| Logout | Verificar el cierre de sesión desde el frontend. | Aprobada (registro previo) |
| Backend no disponible | Verificar el comportamiento del frontend cuando la API no está disponible. | Aprobada (registro previo) |
| Intentos fallidos | Después de 3 intentos fallidos consecutivos, se muestra una advertencia de seguridad al usuario. | Aprobada (registro previo) |

---

### Pruebas de HU2

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Listar laboratorios existentes | `GET /api/laboratorios` | Devuelve la lista de laboratorios con nombre, ubicación, capacidad y estado. | Aprobada (registro previo) |
| Laboratorio habilitado | Laboratorio con estado "Habilitado" | Se muestra claramente como "Habilitado". | Aprobada (registro previo) |
| Laboratorio fuera de servicio | Laboratorio con estado "Fuera de servicio" | Se muestra claramente marcado como "Fuera de servicio". | Aprobada (registro previo) |
| Filtrar por estado | Parámetro `estado` | Se muestran únicamente los laboratorios que coinciden con el estado seleccionado. | Aprobada (registro previo) |
| Filtrar por ubicación | Parámetro `ubicacion` | Se muestran únicamente los laboratorios que coinciden con la ubicación seleccionada. | Aprobada (registro previo) |
| Sin coincidencias en el filtro | Filtro que no coincide con ningún laboratorio | Muestra el mensaje "ningún laboratorio coincide con los filtros". | Aprobada (registro previo) |
| Lista vacía | No hay laboratorios registrados | Muestra un mensaje apropiado, sin errores. | Aprobada (registro previo) |
| Backend no disponible | Servidor apagado | Muestra un mensaje de error y el botón "Reintentar". | Aprobada (registro previo) |
| Seleccionar laboratorio | Clic en "Seleccionar" | Permite continuar a la consulta de disponibilidad del laboratorio seleccionado. | Aprobada (registro previo) |

---

### Pruebas de HU3

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Consulta con horario válido y laboratorio libre | Laboratorio X, fecha futura, 10:00–12:00 sin reservas previas | Responde "Disponible". | Aprobada (registro previo) |
| Consulta con horario en conflicto | Laboratorio X, mismo horario que una reserva existente | Responde "No disponible". | Aprobada (registro previo) |
| Hora final menor a la inicial | 12:00 inicio – 10:00 fin | Rechaza la consulta e indica que el horario es inválido. | Aprobada (registro previo) |
| Hora final igual a la inicial | 10:00 inicio – 10:00 fin | Rechaza la consulta e indica que el horario es inválido. | Aprobada (registro previo) |
| Campos faltantes | Fecha u horas vacías | El frontend impide enviar la consulta. | Aprobada (registro previo) |
| Reserva cancelada | Horario con una reserva previamente cancelada | Responde "Disponible" si no existen otras reservas que generen conflicto. | Aprobada (registro previo) |
| Laboratorio fuera de servicio | Consulta sobre laboratorio con estado "Fuera de servicio" | Responde "No disponible" y no muestra el botón para continuar. | Aprobada (registro previo) |
| Consulta con fecha válida | Fecha, hora inicial y hora final válidas | El sistema realiza correctamente la consulta al endpoint de disponibilidad. | Aprobada (registro previo) |
| Backend no disponible | Servidor apagado durante la consulta | El frontend muestra un mensaje de error sin romperse. | Aprobada (registro previo) |

---

### Pruebas de HU4

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Registrar reserva válida | Laboratorio habilitado, fecha, 08:00–10:00, usuario autenticado | Responde 201, guarda la reserva con estado "Activa" y el frontend muestra la confirmación. | Aprobada (registro previo) |
| Responsable = usuario autenticado | Reserva hecha por `juan`; el cuerpo trae `responsable: "admin"` | La reserva queda con responsable `juan`; se ignora el valor enviado. | Aprobada (registro previo) |
| Campo vacío (laboratorio, fecha, hora inicio u hora fin) | Cualquiera de los campos sin completar | Responde 400 (backend) / el formulario muestra el mensaje y no envía (frontend); no se crea la reserva. | Aprobada (registro previo) |
| Hora final menor a la inicial | 12:00 inicio – 10:00 fin | Rechaza: "La hora final debe ser posterior a la hora inicial." | Aprobada (registro previo) |
| Hora final igual a la inicial | 10:00 inicio – 10:00 fin | Rechaza con el mismo mensaje. | Aprobada (registro previo) |
| Formato inválido | Fecha `2026-02-31`, `20/10/2026` u hora `25:00` | Responde 400 por formato inválido. | Aprobada (registro previo) |
| Laboratorio inexistente | `laboratorioId` que no existe | Responde 404 "Laboratorio no encontrado." | Aprobada (registro previo) |
| Laboratorio fuera de servicio | Reserva sobre un laboratorio "Fuera de servicio" | Responde 400 y no se crea la reserva. | Aprobada (registro previo) |
| Sin sesión | `POST /api/reservas` sin token | Responde 401. | Aprobada (registro previo) |
| Error de base de datos | Falla el INSERT en SQL Server | Responde 500 con mensaje genérico; el servidor no se cae. | Aprobada (registro previo) |
| Backend no disponible | Servidor apagado al registrar | El frontend muestra un mensaje de error sin romperse. | Aprobada (registro previo) |
| Confirmación visible | Registro exitoso | Se muestra "Reserva confirmada" con laboratorio, fecha, horario, responsable y número de reserva. | Aprobada (registro previo) |

---

### Pruebas de HU5

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Fecha pasada | Fecha anterior a hoy, horario válido | Rechaza: "No se pueden registrar reservas en fechas anteriores a la fecha actual." | Aprobada (registro previo) |
| Hora de inicio antes de apertura | Ej. 06:30–09:00 | Rechaza: "El laboratorio solo puede reservarse entre las 07:00 y las 19:00." | Aprobada (registro previo) |
| Hora de fin después de cierre | Ej. 18:30–19:30 | Rechaza con el mismo mensaje de horario permitido. | Aprobada (registro previo) |
| Hora que no es múltiplo de media hora | Ej. 08:15–09:00 | Rechaza: "Las reservas se registran en intervalos de media hora (por ejemplo, 08:00 o 08:30)." | Aprobada (registro previo) |
| Duración mayor a 4 horas | Ej. 08:00–12:30 | Rechaza: "Una reserva no puede superar la duración máxima de 4 horas." | Aprobada (registro previo) |
| Reserva válida dentro de todos los límites | Fecha futura, 08:00–12:00 (4 horas exactas) | La reserva se registra correctamente (201) y se muestra la confirmación. | Aprobada (registro previo) |
| Validación anticipada en el frontend | Cualquiera de los casos anteriores | El mensaje de error aparece de inmediato en `ReservaForm.jsx`, sin esperar la respuesta del backend. | Aprobada (registro previo) |

---

### Pruebas de HU6

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Mismo horario | Ya existe 10:00–12:00; se reserva 10:00–12:00 el mismo laboratorio y fecha | Responde 409 y no se guarda la reserva. | Aprobada (registro previo) |
| Traslape al inicio | Se reserva 09:00–11:00 | Responde 409. | Aprobada (registro previo) |
| Traslape al final | Se reserva 11:00–13:00 | Responde 409. | Aprobada (registro previo) |
| Reserva dentro de otra | Se reserva 10:30–11:30 | Responde 409. | Aprobada (registro previo) |
| Reserva que cubre a otra | Se reserva 09:00–13:00 | Responde 409. | Aprobada (registro previo) |
| Horario contiguo antes | Se reserva 08:00–10:00 | Se registra (201). | Aprobada (registro previo) |
| Horario contiguo después | Se reserva 12:00–14:00 | Se registra (201). | Aprobada (registro previo) |
| Otro laboratorio | Mismo horario en otro laboratorio | Se registra (201). | Aprobada (registro previo) |
| Otra fecha | Mismo horario y laboratorio en otra fecha | Se registra (201). | Aprobada (registro previo) |
| Reserva cancelada | El horario solo tiene una reserva "Cancelada" | Se registra (201). | Aprobada (registro previo) |
| Mensaje en la interfaz | Cualquier conflicto | El formulario muestra "Horario no disponible" y el horario ocupado. | Aprobada (registro previo) |
| Error de base de datos | SQL Server no disponible al verificar | Responde 500 con mensaje genérico; el servidor no se cae. | Aprobada (registro previo) |

---

### Pruebas de HU7

Misma convención de la columna **Estado** descrita al inicio de esta sección.

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Listar solo mis reservas | `GET /api/reservas/mis-reservas` con el token de `juan`; existen reservas de `juan` y de `maria` | Responde 200 solo con las reservas de `juan`. | Aprobada (registro previo) |
| Datos de cada reserva | Reserva del usuario | Cada reserva incluye laboratorio, fecha, hora inicial, hora final y estado. | Aprobada (registro previo) |
| Activas y canceladas | Usuario con una reserva "Activa" y otra "Cancelada" | Se listan ambas y la interfaz las distingue con la etiqueta "Activa" o "Cancelada". | Aprobada (registro previo) |
| Orden por fecha | Reservas registradas en desorden | La lista llega ordenada por fecha y hora de inicio. | Aprobada (registro previo) |
| Usuario sin reservas | Usuario que no ha reservado | Responde 200 con lista vacía y la interfaz muestra "Aún no tiene reservas registradas." | Aprobada (registro previo) |
| Usuario enviado por parámetro | `GET /api/reservas/mis-reservas?responsable=maria` con el token de `juan` | Se ignora el parámetro: siempre se consulta por el usuario del token. | Aprobada (registro previo) |
| Sin sesión | Petición sin token | Responde 401 y no consulta la base de datos. | Aprobada (registro previo) |
| Token inválido | Header `Authorization: Bearer token-falso` | Responde 401. | Aprobada (registro previo) |
| Error de base de datos | SQL Server no disponible | Responde 500 con mensaje genérico; el servidor no se cae. | Aprobada (registro previo) |
| Persistencia en SQL Server | Reservas reales en el contenedor (pruebas `I-HU7-01` a `I-HU7-06`) | La consulta devuelve lo guardado en la tabla `Reservas`, solo del usuario autenticado. | Aprobada (registro previo) |
| Backend no disponible | Servidor apagado al abrir "Mis reservas" | El frontend muestra un mensaje de error con el botón "Reintentar" sin romperse. | Aprobada (registro previo) |

> El equipo documentó previamente la prueba manual con el backend apagado. Los conteos anteriores de integración correspondían a versiones parciales; consultar el resumen consolidado y volver a ejecutar el conjunto actual con Docker.

---

### Pruebas de HU-8

Misma convención de la columna **Estado** que en las demás tablas.

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Dueño cancela su reserva | `PATCH /api/reservas/{id}/cancelar` con el token del dueño | Responde 200; la reserva queda con estado "Cancelada". | Aprobada (registro previo) |
| Administrador cancela reserva ajena | Token de `admin` sobre una reserva de `juan` | Responde 200 y la reserva queda "Cancelada". | Aprobada (registro previo) |
| Identificador como texto numérico | `id = "5"` | Se acepta y se cancela la reserva 5. | Aprobada (registro previo) |
| Otro usuario | Token de `maria` sobre una reserva de `juan` | Responde 403 "No tiene permiso para cancelar esta reserva."; la reserva sigue "Activa". | Aprobada (registro previo) |
| Reserva inexistente | `id` que no existe | Responde 404 "Reserva no encontrada." | Aprobada (registro previo) |
| Reserva ya cancelada | Cancelar dos veces la misma reserva | La segunda responde 409 "La reserva ya está cancelada." y no modifica nada. | Aprobada (registro previo) |
| Sin sesión | Petición sin token | Responde 401. | Aprobada (registro previo) |
| Identificador inválido | `abc`, `0`, `-3`, `1.5` o sin valor | Responde 400 "El identificador de la reserva no es válido." | Aprobada (registro previo) |
| No se borra la reserva | Cancelar una reserva | La fila sigue en `Reservas` con estado "Cancelada" (el conteo de filas no baja). | Aprobada (registro previo) |
| Horario liberado | Reserva activa que bloquea a otro usuario; luego se cancela | Antes: "No disponible"/409; después se puede registrar otra reserva en el mismo horario. | Aprobada (registro previo) |
| Disponibilidad tras cancelar | Consultar `GET /api/laboratorios/{id}/disponibilidad` del horario antes y después de cancelar | Antes responde "No disponible"; después responde "Disponible". Las demás reservas activas del día siguen bloqueando su horario. | Aprobada (registro previo) |
| Error de base de datos | Falla SQL Server al cancelar | Responde 500 con mensaje genérico; el servidor no se cae. | Aprobada (registro previo) |
| Confirmación en la interfaz | Clic en "Cancelar" en "Mis reservas" | Aparece el diálogo "¿Cancelar esta reserva?"; "Conservar reserva" no cambia nada. | Aprobada (registro previo) |
| Resultado en la interfaz | Confirmar con "Sí, cancelar reserva" | Se muestra el aviso de éxito y la reserva aparece como "Cancelada" en la lista. | Aprobada (registro previo) |
| Backend no disponible | Servidor apagado al cancelar | El frontend muestra un mensaje de error sin romperse. | Aprobada (registro previo) |

---

### Pruebas de la corrección de horario (07:00–19:00)

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Inicio justo a la apertura | 07:00–08:00 | Se acepta. | Aprobada (registro previo) |
| Fin justo al cierre | 18:00–19:00 | Se acepta. | Aprobada (registro previo) |
| Inicio un minuto antes de la apertura | 06:59–08:00 | Rechaza: "El laboratorio solo puede reservarse entre las 07:00 y las 19:00." | Aprobada (registro previo) |
| Fin un minuto después del cierre | 18:00–19:01 | Rechaza con el mismo mensaje. | Aprobada (registro previo) |
| Fin posterior al cierre | 18:30–19:30 | Rechaza con el mismo mensaje. | Aprobada (registro previo) |
| Inicio a la hora de cierre | 19:00–20:00 | Rechaza con el mismo mensaje. | Aprobada (registro previo) |
| Horas ofrecidas en el formulario | Listas desplegables de `ReservaForm.jsx` y `Disponibilidad.jsx` | Inicio: 07:00–18:30; fin: 07:30–19:00. No se puede elegir una hora fuera del horario. | Aprobada (registro previo) |
| Persistencia en SQL Server | Pruebas `I-HU5-01` y `I-HU5-02` (límites 19:00, 19:01 y 20:00) | Lo permitido se guarda y lo rechazado no deja filas en `Reservas`. | Aprobada (registro previo) |

---

### Pruebas de RNF1

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Login con contraseña correcta | Usuario y contraseña válidos | Responde 200 con `token` incluido en la respuesta. | Aprobada (registro previo) |
| Verificación de hash | Campo `password` de `usuariosData.js` | Se almacena un hash bcrypt y la contraseña de prueba se valida con `bcrypt.compare`; las credenciales de demostración están documentadas. | Aprobada (registro previo) |
| Acceso sin token | `GET /api/laboratorios` sin header `Authorization` | Responde 401 con mensaje solicitando iniciar sesión. | Aprobada (registro previo) |
| Acceso con token inválido | `GET /api/laboratorios` con un token modificado/corrupto | Responde 401 indicando sesión inválida. | Aprobada (registro previo) |
| Acceso con token expirado | Token generado hace más de 2 horas | Responde 401 indicando sesión expirada. | Aprobada (registro previo) |
| Acceso con token válido | `GET /api/laboratorios` con token de un login reciente | Responde 200 con la lista de laboratorios. | Aprobada (registro previo) |
| Frontend ante sesión expirada | El backend responde 401 durante el uso de la app | El frontend cierra la sesión local y solicita iniciar sesión nuevamente. | Aprobada (registro previo) |

---

**Pruebas adicionales de calendario, HU9 y HU10**

HU9 y HU10 pertenecen al Sprint 5 opcional del enunciado. La implementación actual incluye el cambio de estado y la persistencia en SQL Server.

| Prueba | Resultado esperado | Evidencia | Estado |
|---|---|---|---|
| Calendario: consultas y protección | Devuelve reservas activas, acepta lista vacía y rechaza consultas sin sesión; controla errores de servicio y HTTP. | `backend/tests/calendarioReservas.test.js`: 13 pruebas. | Aprobada |
| HU9: cambio de estado y permisos | Solo el Administrador puede modificar un laboratorio; valida ID, estado y respuestas de error. | `backend/tests/laboratorioEstado.test.js`: 22 pruebas. | Aprobada |
| CAL-ADM-01 | El Administrador cancela una reserva ajena desde Calendario y libera el horario. | Reporte HTML de Playwright: `admin-calendario.spec.js`. | Aprobada |
| ADM-EST-01 | Fuera de servicio bloquea reservas; al habilitar el laboratorio vuelve a permitirlas. | Reporte HTML de Playwright: `admin-estado-laboratorios.spec.js`. | Aprobada |
| Persistencia y permisos de HU9/HU10 | Los estados y las reservas persisten en SQL Server; se verifica autorización y reapertura del pool. | `hu9-hu10-laboratorio.integration.test.js`: cuatro casos HU9 y dos HU10. | Aprobada |
| Solicitudes simultáneas al mismo horario | Solo se guarda una reserva; las otras reciben conflicto. | `hu6-evitar-conflictos.integration.test.js`, I-HU6-05. | Aprobada |

---

## Relación entre criterios de aceptación y pruebas

Cada criterio de aceptación de las historias del Sprint 4 (y de HU6, que se ajustó para las cancelaciones) con las pruebas que lo verifican. Las pruebas unitarias se identifican por archivo e ID; las de integración, por su ID `I-...`; las manuales, por el nombre del caso en [Casos de prueba por historia de usuario](#casos-de-prueba-por-historia-de-usuario). Misma convención de la columna **Estado**.

### HU6 — Evitar conflictos entre reservas

| Criterio de aceptación | Prueba asociada | Estado |
|---|---|---|
| No deben permitirse dos reservas para el mismo laboratorio cuando sus horarios se traslapen. | `conflictoReservaService.test.js` C-N01; `reservaConflicto.test.js` C-I01; I-HU6-01 | Aprobada (registro previo) |
| El sistema debe detectar conflictos parciales y completos entre horarios. | `conflictoReservaService.test.js` C-N02 (traslape al inicio, al final, dentro y cubriendo); I-HU6-02 | Aprobada (registro previo) |
| Las reservas de laboratorios diferentes podrán utilizar el mismo horario. | `conflictoReservaService.test.js` C-P05 (consulta por laboratorio y fecha); caso manual "Otro laboratorio" | Aprobada (registro previo) |
| Cuando exista un conflicto, el sistema debe rechazar la nueva reserva. | `reservaConflicto.test.js` C-I01; I-HU6-01; I-HU6-02 | Aprobada (registro previo) |
| El sistema debe informar que el laboratorio no se encuentra disponible en el horario solicitado. | `conflictoReservaService.test.js` C-N04; `reservaConflicto.test.js` C-I03 (409); caso manual "Mensaje en la interfaz" | Aprobada (registro previo) |
| Las reservas canceladas no generan conflicto. | `disponibilidadCancelada.test.js` D-P01, D-P02 y D-N01; I-HU6-04 | Aprobada (registro previo) |

### HU7 — Consultar mis reservas

| Criterio de aceptación | Prueba asociada | Estado |
|---|---|---|
| El sistema debe mostrar únicamente las reservas correspondientes al usuario autenticado. | `misReservas.test.js` P01, P02, R03 y R04; I-HU7-01 a I-HU7-04; I-HU7-05 | Aprobada (registro previo) |
| Cada reserva debe mostrar laboratorio, fecha, hora inicial, hora final y estado. | `misReservas.test.js` P04; caso manual "Datos de cada reserva" | Aprobada (registro previo) |
| El usuario debe poder identificar claramente las reservas activas y las canceladas. | `misReservas.test.js` P03; I-HU7-01 a I-HU7-04; caso manual "Activas y canceladas" | Aprobada (registro previo) |
| Desde esta consulta, el usuario podrá seleccionar una reserva activa para cancelarla. | Caso manual "Confirmación en la interfaz" (HU-8): el botón "Cancelar" solo aparece en las reservas activas | Aprobada (registro previo) |
| Las reservas se muestran ordenadas por fecha (criterio del equipo). | I-HU7-01 a I-HU7-04; caso manual "Orden por fecha" | Aprobada (registro previo) |
| Un usuario sin reservas recibe una lista vacía (criterio del equipo). | `misReservas.test.js` N01, N02 y C02; caso manual "Usuario sin reservas" | Aprobada (registro previo) |
| Sin sesión, el sistema rechaza la consulta (criterio del equipo). | `misReservas.test.js` C03, R01 y R02; I-HU7-06 | Aprobada (registro previo) |

### HU8 — Cancelar una reserva

| Criterio de aceptación | Prueba asociada | Estado |
|---|---|---|
| El usuario debe poder seleccionar una de sus reservas existentes. | `cancelarReserva.test.js` P01; I-HU8-01; caso manual "Confirmación en la interfaz" | Aprobada (registro previo) |
| Un usuario no debe poder cancelar una reserva perteneciente a otro usuario. | `cancelarReserva.test.js` N01; I-HU8-02 (403) | Aprobada (registro previo) |
| El administrador podrá cancelar cualquier reserva. | `cancelarReserva.test.js` P02; I-HU8-03 | Aprobada (registro previo) |
| Una reserva cancelada no deberá impedir que otro usuario reserve posteriormente el mismo horario. | `disponibilidadCancelada.test.js` D-P01, D-P02 y D-I01; I-HU8-04; I-DISP-01, I-DISP-02 e I-DISP-03 | Aprobada (registro previo) |
| El sistema debe mostrar una confirmación cuando la cancelación sea realizada correctamente. | `cancelarReserva.test.js` P01 (mensaje "Reserva cancelada correctamente."); caso manual "Resultado en la interfaz" | Aprobada (registro previo) |
| La cancelación cambia el estado a "Cancelada" sin borrar la reserva (criterio del equipo). | I-HU8-01; caso manual "No se borra la reserva" | Aprobada (registro previo) |
| Una reserva inexistente o ya cancelada se rechaza (criterio del equipo). | `cancelarReserva.test.js` N02 y N03; I-HU8-05; I-HU8-06 | Aprobada (registro previo) |
| Sin sesión, no se puede cancelar (criterio del equipo). | `cancelarReserva.test.js` N04; I-HU8-07 | Aprobada (registro previo) |

---

## Pruebas unitarias

Pruebas automatizadas con **Jest**, patrón **AAA** (Arrange, Act, Assert) y dependencias simuladas con mocks, por lo que no requieren SQL Server ni Docker.

```bash
cd backend
npm test                 # todas las pruebas unitarias
npm run test:coverage    # con reporte de cobertura (backend/coverage/lcov-report/index.html)
```

### Resumen de pruebas automatizadas

Última ejecución verificada: **04/12/2026 22:19 (Costa Rica, UTC−6)**. Comando: `npm test`; **188 pruebas aprobadas, cero fallidas y 15 suites aprobadas**. El conteo se obtiene de Jest y sustituye el total anterior de 110 pruebas.

| Archivo | Componente | Aprobadas | Fallidas | Estado |
|---|---|---:|---:|---|
| `backend/tests/authService.test.js` | Autenticación, tokens y caracterización de seguridad (HU1/RNF1) | 17 | 0 | Aprobada |
| `backend/tests/authController.test.js` | Controlador de autenticación (HU1) | 4 | 0 | Aprobada |
| `backend/tests/reservaService.test.js` | Registro de reservas y validaciones (HU4/HU5) | 19 | 0 | Aprobada |
| `backend/tests/horarioValidacionService.test.js` | Horario permitido, duración y opciones de horas (HU5) | 16 | 0 | Aprobada |
| `backend/tests/conflictoReservaService.test.js` | Detección de traslapes y horarios contiguos (HU6) | 14 | 0 | Aprobada |
| `backend/tests/reservaConflicto.test.js` | Registro con conflicto y respuesta 409, con mocks (HU6) | 3 | 0 | Aprobada |
| `backend/tests/misReservas.test.js` | Consulta de reservas propias, servicio, controlador y rutas (HU7) | 18 | 0 | Aprobada |
| `backend/tests/cancelarReserva.test.js` | Cancelación y permisos de dueño/Administrador (HU8) | 14 | 0 | Aprobada |
| `backend/tests/disponibilidadCancelada.test.js` | Las canceladas no bloquean disponibilidad (HU3/HU6/HU8) | 5 | 0 | Aprobada |
| `backend/tests/calendarioReservas.test.js` | Listado del calendario y protección de sesión | 13 | 0 | Aprobada |
| `backend/tests/disponibilidadDuracion.test.js` | Rechazo de consultas de más de cuatro horas (HU3/HU5) | 5 | 0 | Aprobada |
| `backend/tests/laboratorioEstado.test.js` | Administración de estados y permisos (HU9) | 22 | 0 | Aprobada |
| `backend/tests/usuarioRepository.test.js` | Búsqueda de usuarios en memoria | 16 | 0 | Aprobada |
| `backend/tests/hashContrasena.test.js` | Correspondencia de claves de demostración y hashes bcrypt | 15 | 0 | Aprobada |
| `backend/tests/db.test.js` | Configuración, reutilización y errores del pool simulado | 7 | 0 | Aprobada |
| **Total: 15 archivos** | | **188** | **0** | **Aprobada** |

La suite agrupa unidades y componentes aislados; algunos archivos comprueban controladores y rutas HTTP con repositorios simulados. No equivalen a las pruebas de integración con SQL Server real de la siguiente sección.

**Cobertura reportada**

| Métrica | Valor de la captura compartida | Interpretación |
|---|---:|---|
| Sentencias | 75,57 % | 297 de 393 instrucciones medidas. |
| Ramas | 78,10 % | 157 de 201 caminos de decisión medidos. |
| Funciones | 68,75 % | 44 de 64 funciones medidas. |
| Líneas | 75,96 % | 294 de 387 líneas medidas. |

Estos porcentajes pertenecen a la captura de cobertura compartida, no a la nueva ejecución de `npm test`, que no genera cobertura. Una zona roja indica código sin cubrir; no significa automáticamente una prueba fallida. No se documenta un umbral mínimo global de cobertura como criterio de aprobación de Jest. Las métricas deben regenerarse después de cambios con `npm run test:coverage`.

---

### Pruebas unitarias automatizadas de HU1

Se realizaron **17 pruebas unitarias** del servicio de autenticación `backend/src/services/authService.js` utilizando **Jest 30.5.2**. Las pruebas siguen el patrón **AAA** (Arrange, Act, Assert) y utilizan mocks de Jest para aislar las dependencias `usuarioRepository`, `bcryptjs` y `jsonwebtoken`.

Las pruebas se organizan así:

| Grupo | Cantidad | Qué verifica | Estado actual |
|---|---:|---|---|
| Positivas, P01–P04 | 4 | Credenciales válidas, rol y generación/verificación de JWT. | Aprobada |
| Negativas, N01–N06 | 6 | Campos vacíos, usuario inexistente, clave incorrecta y tokens inválidos/expirados. | Aprobada |
| Excepciones, E01–E03 | 3 | Fallos simulados del repositorio, comparación de clave y generación del token. | Aprobada |
| Seguridad y caracterización, S01–S04 | 4 | Entrada con patrón SQL, formato bcrypt, ausencia de bloqueo y tipo de entrada incorrecto. | Aprobada |

**Atención al alcance:** S03 y S04 aprueban porque reproducen la ausencia de bloqueo y la excepción ante un correo de tipo objeto. Una prueba de caracterización aprobada documenta ese comportamiento; no certifica que el riesgo esté resuelto.

**Resultados de las pruebas:** se ejecutaron **17 pruebas, todas aprobadas**, sin fallos, mediante `npm test` (una suite aprobada).

**Cobertura de código:** en una ejecución de cobertura anterior, `authService.js` obtuvo **100 % de sentencias, ramas, funciones y líneas**. Ese reporte se generó cuando había 13 pruebas; para registrar la cobertura con las 17 pruebas actuales debe ejecutarse nuevamente el comando correspondiente. Estas métricas se refieren exclusivamente a `authService.js`, no a todo el backend.

**Ejecución desde `backend/`:**

```bash
npm install
npm test
npm test -- --runTestsByPath tests/authService.test.js --coverage --collectCoverageFrom=src/services/authService.js
```

El último comando genera un reporte de cobertura específico del servicio de autenticación. También está disponible `npm run test:coverage` para ejecutar la cobertura con la configuración general de Jest. El reporte HTML puede consultarse en `backend/coverage/lcov-report/index.html`. La carpeta `coverage/` está excluida del control de versiones; las evidencias de resultados pueden incorporarse a la Wiki del proyecto.

**Análisis de seguridad:** se identificaron oportunidades de mejora relacionadas con la ausencia de bloqueo o limitación de intentos fallidos en el backend, la validación de tipos de entrada, el manejo de errores inesperados y la configuración de una clave JWT segura en producción. Se recomienda implementar controles de intentos de acceso, validar las credenciales recibidas y gestionar los errores de manera controlada.

**Alcance de las pruebas de seguridad:** la prueba S01 no verifica consultas SQL reales, porque la autenticación todavía utiliza datos en memoria; la prueba S02 comprueba el formato de los hashes almacenados, no su validez criptográfica. Asimismo, las pruebas que detectan comportamientos inseguros documentan el estado actual del servicio y no implican que esos riesgos ya se hayan corregido.

---

### Pruebas unitarias automatizadas de HU4

`backend/tests/reservaService.test.js` (Jest, patrón AAA, repositorios simulados con mocks): **19 pruebas**: 3 positivas (P01–P03), 14 negativas al expandir los casos parametrizados (N01–N08) y 2 de excepción (E01–E02); todas aprobadas en la ejecución actual. Se ejecutan con `npm test` desde `backend/`; el total de pruebas unitarias del proyecto está en el [resumen](#resumen-de-pruebas-automatizadas).

---

### Pruebas unitarias automatizadas de HU6

`backend/tests/conflictoReservaService.test.js` y `backend/tests/reservaConflicto.test.js` (Jest, patrón AAA, repositorios simulados con mocks): **17 pruebas**.

- **6 positivas (C-P01–C-P06):** sin reservas, horarios contiguos antes y después, horario distinto, consulta del laboratorio y fecha correctos, y repositorio sin datos.
- **7 negativas (C-N01–C-N04, una parametrizada con 4 casos):** mismo horario, traslape al inicio, al final, dentro y cubriendo la reserva existente, varias reservas en el día y mensaje con el horario ocupado.
- **1 de excepción (C-E01):** base de datos no disponible.
- **3 de flujo con mocks (C-I01–C-I03):** el registro no guarda si hay conflicto, sí guarda si el horario es contiguo, y el controlador responde 409. Sus identificadores no significan que utilicen SQL Server real.

Cobertura histórica documentada de `conflictoReservaService.js`: **100 %** en sentencias, ramas, funciones y líneas. No se ha vuelto a medir en esta revisión.

---

### Pruebas unitarias automatizadas de HU7

`backend/tests/misReservas.test.js` (Jest, patrón AAA, repositorio simulado con mocks): **18 pruebas**.

| Grupo | Pruebas | Estado |
|---|---|---|
| Servicio `listarMisReservas`: positivas (P01–P04) | Devuelve las reservas del usuario, filtra por el usuario del token, incluye activas y canceladas, trae los datos requeridos. | Aprobada |
| Servicio: negativas (N01–N03) | Lista vacía sin reservas, repositorio sin datos y rechazo sin usuario autenticado (3 casos). | Aprobada |
| Servicio: excepción (E01) | Propaga el error si falla la base de datos. | Aprobada |
| Controlador (C01–C04) | Responde 200, 200 con lista vacía, 401 sin usuario y 500 ante fallo de base de datos. | Aprobada |
| Ruta protegida por HTTP (R01–R04) | 401 sin token y con token inválido; 200 con token válido; ignora un usuario enviado por parámetro. | Aprobada |

---

### Pruebas unitarias automatizadas de HU8

`backend/tests/cancelarReserva.test.js` (Jest, patrón AAA, repositorios simulados con mocks): **14 pruebas** (10 definiciones; N05 está parametrizada con 5 casos).

| Grupo | Pruebas | Estado |
|---|---|---|
| Positivas (P01–P03) | El dueño cancela su reserva, el Administrador cancela una ajena y el identificador llega como texto numérico. | Aprobada |
| Negativas (N01–N04) | Otro usuario (`NO_AUTORIZADO`), reserva inexistente, reserva ya cancelada (`YA_CANCELADA`) y sin sesión. | Aprobada |
| Negativa parametrizada (N05) | Identificador inválido: `abc`, `0`, `-3`, `1.5` y sin valor (5 casos). | Aprobada |
| Negativa (N06) | La cancelación no consulta el repositorio de laboratorios. | Aprobada |
| Excepción (E01) | Propaga el error si falla la base de datos. | Aprobada |

---

### Pruebas unitarias automatizadas de reservas canceladas

`backend/tests/disponibilidadCancelada.test.js` (Jest, patrón AAA, repositorios simulados con mocks): **5 pruebas**.

| ID | Prueba | Estado |
|---|---|---|
| D-P01 | Una reserva cancelada en el mismo horario no genera conflicto. | Aprobada |
| D-P02 | El estado `cancelada` se reconoce sin importar mayúsculas. | Aprobada |
| D-N01 | Con una reserva cancelada y una activa, el conflicto se informa con la activa. | Aprobada |
| D-N02 | Una reserva sin estado se trata como activa y sí genera conflicto. | Aprobada |
| D-I01 | Otro usuario puede registrar el horario de una reserva cancelada (`crear` se llama una vez). | Aprobada |

La cobertura histórica documentada de `conflictoReservaService.js` fue del **100 %**; debe regenerarse para afirmar el valor de la versión actual.

---

## Pruebas de integración (Testcontainers)

Verifican la interacción real entre la lógica de negocio, la capa de persistencia y una base de datos relacional, sin mocks ni estructuras en memoria para la base de datos.

| Aspecto | Detalle |
|---|---|
| Tecnología de base de datos | SQL Server 2022 (imagen `mcr.microsoft.com/mssql/server:2022-latest`) ejecutado en un contenedor Docker temporal. |
| Paquete de Testcontainers | `testcontainers` (npm, `GenericContainer`), el equivalente en Node.js de `Testcontainers.MsSql`. |
| Ubicación | `backend/tests/Integration/` (fixture `testcontainersSetup.js` y archivos `*.integration.test.js`). |
| Aislamiento | Cada archivo de pruebas levanta su propio contenedor y lo elimina al terminar. No usa `.env` ni ninguna base compartida entre integrantes. |

**Fixture y Reset/Seed** (`testcontainersSetup.js`, compartido por todas las pruebas de integración):

- `iniciarContenedor()` (en `beforeAll`) levanta SQL Server, crea la base `QualityLabDB`, aplica `backend/sql/schema.sql` y apunta las variables `DB_*` de la aplicación al contenedor, de modo que los repositorios reales usan esa base.
- `resetYSeed()` (en `beforeEach`) borra `Reservas` y `Laboratorios`, reinicia los identificadores y vuelve a cargar los datos semilla de `schema.sql`. Así cada prueba parte de un estado conocido y no depende del orden de ejecución ni de lo que dejó otra prueba.
- `detenerContenedor()` (en `afterAll`) cierra las conexiones y elimina el contenedor.
- `obtenerPool()` permite consultar directamente la tabla para verificar lo persistido.

**Relación entre pruebas e historias de usuario:**

| Prueba | Archivo | Historia / regla que valida | Estado |
|---|---|---|---|
| I-HU4-01 - Reserva válida persistida | `hu4-registrar-reserva.integration.test.js` | HU-4: al registrar una reserva válida, queda en la tabla `Reservas` con estado `Activa` y el responsable es el usuario autenticado. | Aprobada |
| I-HU4-02 - `POST /api/reservas` | `hu4-registrar-reserva.integration.test.js` | HU-4: la API responde 201 con la confirmación; el responsable sale del token y se ignora el enviado en el cuerpo. | Aprobada |
| I-HU5-01 - Límites permitidos | `hu5-validar-horario.integration.test.js` | HU-5: una reserva de exactamente 4 horas (08:00–12:00), una que empieza a la apertura (07:00) y una que termina al cierre (19:00) se aceptan y quedan en `Reservas` con estado `Activa`. | Aprobada |
| I-HU5-02 - Reglas incumplidas | `hu5-validar-horario.integration.test.js` | HU-5: una fecha anterior a hoy, un inicio antes de las 07:00, un fin después de las 19:00 (19:01 y 20:00) y una duración mayor a 4 horas (5 h y 4 h 30 min) se rechazan (`VALIDACION`) con la razón específica y el número de filas de `Reservas` no cambia. | Aprobada |
| I-HU5-03 - `POST /api/reservas` con más de 4 horas | `hu5-validar-horario.integration.test.js` | HU-5: la API responde 400 con el mensaje de duración máxima y no guarda la reserva. | Aprobada |
| I-HU6-01 - Mismo horario dos veces | `hu6-evitar-conflictos.integration.test.js` | HU-6: la segunda reserva del mismo laboratorio, fecha y horario se rechaza (`CONFLICTO`) y en `Reservas` queda una sola fila. | Aprobada |
| I-HU6-02 - `POST /api/reservas` con traslape | `hu6-evitar-conflictos.integration.test.js` | HU-6: la API responde 409 con el horario ocupado y no guarda la reserva nueva. | Aprobada |
| I-HU6-03 - Horario contiguo | `hu6-evitar-conflictos.integration.test.js` | HU-6: una reserva que empieza cuando termina otra (10:00–12:00 y 12:00–14:00) no es conflicto; se guardan las dos. | Aprobada |
| I-HU6-04 - Reserva cancelada | `hu6-evitar-conflictos.integration.test.js` | HU-6: una reserva con estado `Cancelada` no bloquea el horario. | Aprobada |
| I-HU7-01 a I-HU7-04 - Consulta de reservas | `hu7-consultar-reservas.integration.test.js` | HU-7: la consulta devuelve solo las reservas del usuario, incluye activas y canceladas ordenadas por fecha y hora, devuelve lista vacía si no tiene reservas y muestra las registradas con HU-4. | Aprobada |
| I-HU7-05 y I-HU7-06 - `GET /api/reservas/mis-reservas` | `hu7-consultar-reservas.integration.test.js` | HU-7: la API responde 200 con las reservas del token y 401 sin token. | Aprobada |
| I-HU8-01 - Cancelar cambia el estado | `hu8-cancelar-reserva.integration.test.js` | HU-8: la reserva queda con estado `Cancelada` en `Reservas` y la fila no se borra. | Aprobada |
| I-HU8-02 - `PATCH /api/reservas/{id}/cancelar` por otro usuario | `hu8-cancelar-reserva.integration.test.js` | HU-8: la API responde 403 a un usuario ajeno y 200 al dueño. | Aprobada |
| I-HU8-03 - Administrador cancela reserva ajena | `hu8-cancelar-reserva.integration.test.js` | HU-8: la API responde 200 y la reserva queda `Cancelada`. | Aprobada |
| I-HU8-04 - Cancelar libera el horario | `hu8-cancelar-reserva.integration.test.js` | HU-8 + HU-6: mientras está activa otro usuario recibe `CONFLICTO`; tras cancelar puede registrar el mismo horario. | Aprobada |
| I-HU8-05 - Reserva ya cancelada | `hu8-cancelar-reserva.integration.test.js` | HU-8: la segunda cancelación devuelve `YA_CANCELADA` y no cambia el número de filas. | Aprobada |
| I-HU8-06 - Reserva inexistente | `hu8-cancelar-reserva.integration.test.js` | HU-8: la API responde 404. | Aprobada |
| I-HU8-07 - Sin token | `hu8-cancelar-reserva.integration.test.js` | HU-8: la API responde 401. | Aprobada |
| I-DISP-01 - Disponible tras cancelar | `disponibilidad-cancelacion.integration.test.js` | HU-3 + HU-8: el horario pasa de "No disponible" a "Disponible" al cancelar la reserva. | Aprobada |
| I-DISP-02 - `GET /api/laboratorios/{id}/disponibilidad` tras cancelar | `disponibilidad-cancelacion.integration.test.js` | HU-3 + HU-8: después de `PATCH /api/reservas/{id}/cancelar`, la API de disponibilidad responde 200 con `disponible: true`. | Aprobada |
| I-DISP-03 - Las demás reservas siguen activas | `disponibilidad-cancelacion.integration.test.js` | HU-6 + HU-8: cancelar una reserva no libera las otras reservas activas del mismo día; un traslape con ellas sigue dando `CONFLICTO`. | Aprobada |

| I-HU6-05 — Concurrencia | `hu6-evitar-conflictos.integration.test.js` | Solicitudes simultáneas al mismo laboratorio y horario solo guardan una reserva. | Aprobada |
| I-HU9-01 a I-HU9-04 | `hu9-hu10-laboratorio.integration.test.js` | Persistencia de estados, permisos de Administrador, bloqueo de reservas y validación de entradas. | Aprobada |
| I-HU10-01 e I-HU10-02 | `hu9-hu10-laboratorio.integration.test.js` | Reserva activa, cancelación y estado del laboratorio se conservan tras cerrar y reabrir el pool. | Aprobada |

**Resultado y vigencia:**

| Grupo | Aprobadas | Fallidas | Estado |
|---|---:|---:|---|
| Integración, versión anterior documentada | 32 | 0 documentadas | Aprobada (registro previo); seis archivos de esa versión. |
| Integración, versión actual con siete archivos `.test.js` | 39 | 0 | Aprobada; 7 suites, sin snapshots; 68,676 s. |
| Suite aislada de Jest, ejecución actual | 188 | 0 | Aprobada; 15 archivos. |

La última salida de `npm run test:integration` compartida por el equipo confirma **7 suites y 39 pruebas aprobadas, sin fallos**, en **68,676 segundos**. Incluye los casos de concurrencia y HU9/HU10 antes pendientes. Los mensajes «Conexión a SQL Server establecida» son registros informativos del entorno de integración.

**Archivos de integración incluidos en la última ejecución**

| Archivo | Alcance | Estado |
|---|---|---|
| `hu9-hu10-laboratorio.integration.test.js` | Estados, autorización y persistencia tras reabrir el pool. | Aprobada |
| `disponibilidad-cancelacion.integration.test.js` | Cancelar libera el horario sin liberar otras reservas activas. | Aprobada |
| `hu4-registrar-reserva.integration.test.js` | Registro y responsable persistidos en SQL Server. | Aprobada |
| `hu8-cancelar-reserva.integration.test.js` | Cancelación, permisos y respuestas de error. | Aprobada |
| `hu5-validar-horario.integration.test.js` | Fecha, horario permitido y duración máxima. | Aprobada |
| `hu6-evitar-conflictos.integration.test.js` | Traslapes, horarios contiguos, canceladas y solicitudes simultáneas. | Aprobada |
| `hu7-consultar-reservas.integration.test.js` | Reservas propias, estados y sesión requerida. | Aprobada |
| **Resumen de Jest** | **7 suites; 39 pruebas aprobadas; 0 fallidas; 68,676 s.** | **Aprobada** |

**Cómo ejecutarlas:**

1. Requisito: **Docker Desktop** instalado y en ejecución (la primera vez descarga la imagen de SQL Server).
2. Desde `backend/`:

```bash
npm install
npm run test:integration   # pruebas de integración (requieren Docker)
npm test                   # pruebas unitarias (no requieren Docker)
npm run test:all           # unitarias + integración
```

El equipo registró previamente tres ejecuciones consecutivas de HU4–HU6 y un total posterior de 32 pruebas de integración aprobadas. La nueva ejecución completa amplía la evidencia a **39 pruebas aprobadas** e incluye I-HU6-05 y el archivo de HU9/HU10. La prueba de HU10 cierra y reabre el pool dentro del proceso; la comprobación de un reinicio completo de la aplicación debe realizarse además como demostración manual.

---

### HU4-E2E-02 — Escenario negativo: campos obligatorios vacíos

Archivo: `ReservaLab-UTN/e2e/hu4/hu4CamposObligatorios.spec.js` (Playwright). Reutiliza `iniciarSesion`, `consultarDisponibilidad` y `fechaFutura` de `e2e/helpers.js`.

Flujo: inicia sesión con `juan`, consulta la disponibilidad del Laboratorio de Redes, abre el formulario con "Continuar con la reserva", deja vacío **un** campo obligatorio y pulsa "Registrar reserva".

| Prueba | Campo vacío | Resultado esperado | Estado |
|---|---|---|---|
| HU4-E2E-02 | Fecha | Se muestra "Todos los campos son obligatorios: fecha, hora de inicio y hora de finalización." y no aparece "Reserva confirmada". | Aprobada |
| HU4-E2E-02 | Hora de inicio | Mismo mensaje; la reserva no se registra. | Aprobada |
| HU4-E2E-02 | Hora de finalización | Mismo mensaje; la reserva no se registra. | Aprobada |

Cada caso adjunta una captura de la validación al reporte HTML de Playwright (`npx playwright show-report`).

**Resultado de la suite E2E completa**

Comando ejecutado desde `ReservaLab-UTN/`: `npx playwright test --headed`. La salida compartida confirma **23 pruebas aprobadas**, ejecutadas con **Chromium y 1 trabajador**, en **42,8 segundos**. No se reportaron fallos ni omisiones.

| Archivo de Playwright | Casos o alcance | Aprobadas | Fallidas | Estado |
|---|---|---:|---:|---|
| `e2e/admin-calendario.spec.js` | CAL-ADM-01: cancelar una reserva ajena y liberar el horario. | 1 | 0 | Aprobada |
| `e2e/admin-estado-laboratorios.spec.js` | ADM-EST-01: deshabilitar y volver a habilitar un laboratorio. | 1 | 0 | Aprobada |
| `e2e/hu4/hu4-reserva-exitosa.spec.js` | HU4-E2E-01: del login a la confirmación y Mis reservas. | 1 | 0 | Aprobada |
| `e2e/hu4/hu4CamposObligatorios.spec.js` | HU4-E2E-02: fecha, inicio y finalización vacíos. | 3 | 0 | Aprobada |
| `e2e/laboratorios.spec.js` | Lista y filtros Habilitado/Fuera de servicio. | 3 | 0 | Aprobada |
| `e2e/login.spec.js` | Credenciales incorrectas, correctas y cierre de sesión. | 3 | 0 | Aprobada |
| `e2e/mis-reservas.spec.js` | MIS-01 a MIS-03: reservas propias, cancelar y conservar la reserva. | 3 | 0 | Aprobada |
| `e2e/navegacion.spec.js` | NAV-01 y NAV-02: conservar sección y respetar el rol al restaurarla. | 2 | 0 | Aprobada |
| `e2e/reservas.spec.js` | RES-01 a RES-06: registro, horas permitidas, orden de horas, máximo de cuatro horas y conflicto. | 6 | 0 | Aprobada |
| **Total** | **Suite completa: 9 archivos; 42,8 s.** | **23** | **0** | **Aprobada** |

El reporte HTML de la última ejecución se consulta con `npx playwright show-report`. Las dos pruebas administrativas están incluidas en las 23; no se suman otra vez.

**Cómo ejecutarla** (con SQL Server y el backend en `http://localhost:3000`; Playwright levanta el frontend solo):

```bash
cd ReservaLab-UTN
npx playwright test e2e/hu4/hu4CamposObligatorios.spec.js
```

**Limitaciones conocidas:**
- Verifica la validación del formulario en el frontend; no envía la petición al backend.
- Depende del texto exacto del mensaje de validación: si cambia, la prueba debe actualizarse.
- Usa el usuario de pruebas `juan` y no crea reservas, por lo que no deja datos en la base.

---

## Integración continua (CI)

El proyecto usa **Azure Pipelines** como pipeline de integración continua. La definición está en `azure-pipelines.yml`, en la raíz del repositorio.

### Cómo funciona

El pipeline se ejecuta en un agente de Microsoft (`ubuntu-latest`) en dos situaciones:

- **En cada Pull Request hacia `main`**, mediante la política de rama *Build Validation*.
- **En cada cambio integrado en `main`**, mediante el `trigger` del archivo YAML.

Pasos definidos, en orden, en `azure-pipelines.yml`:

| # | Paso | Qué hace |
|---|---|---|
| 1 | Node.js | Configura Node.js 22. |
| 2 | SonarQube Cloud: preparación | Configura el análisis con `sonar-project.properties`. |
| 3 | Backend: dependencias y unitarias | Ejecuta `npm ci` y Jest con cobertura LCOV y resultados JUnit. |
| 4 | Integración | Descarga SQL Server 2022 y ejecuta Jest con Testcontainers y reporte JUnit. |
| 5 | Frontend | Instala dependencias y ejecuta `npm run build`. |
| 6 | Publicación de Jest | Publica unitarias e integración en **Tests**, incluso si una ejecución falla. |
| 7 | SonarQube Cloud: análisis y Quality Gate | Ejecuta el análisis y publica el resultado de la puerta de calidad. |
| 8 | Entorno para k6 | Inicia otro SQL Server temporal, carga `schema.sql` y arranca la API. |
| 9 | k6 | Ejecuta humo y flujo de reserva; publica resúmenes JSON y log de la API. |
| 10 | Playwright | Instala Chromium y ejecuta E2E contra la API y SQL Server anteriores. |
| 11 | Evidencias E2E | Publica el reporte HTML; publica capturas y trazas cuando falla la ejecución. |
| 12 | Limpieza | Intenta eliminar el SQL Server temporal al finalizar, incluso ante fallos. |

La carga progresiva está disponible localmente, pero no está incluida como paso de k6 en el YAML actual. La definición del pipeline no demuestra por sí sola que su última ejecución haya aprobado.

Los pasos ordinarios posteriores dependen del éxito de los anteriores. Los pasos con `condition: succeededOrFailed()` intentan publicar evidencias aunque haya fallos, y la limpieza usa `condition: always()`; por eso no es correcto afirmar que ningún paso continúa después de una prueba fallida.

### Dependencias de ejecución

- **Conexión de servicio SonarCloud**, proyecto y organización configurados en Azure DevOps.
- **Imágenes Docker de SQL Server y grafana/k6**, descargadas durante el pipeline, y Chromium instalado por Playwright.
- **Node.js 22** y **npm** (instalados por el pipeline).
- **Docker**, necesario para las pruebas de integración con Testcontainers. En el pipeline ya viene incluido en el agente de Microsoft. Para ejecutar las pruebas de integración en una computadora local se necesita Docker Desktop abierto.
- **jest-junit**, dependencia de desarrollo del backend que genera los reportes que Azure DevOps muestra en la pestaña **Tests**.

### Política de integración en `main`

La rama `main` está protegida con las siguientes políticas:

- No se puede hacer push directo: todo cambio entra mediante **Pull Request**.
- **Build Validation** obligatoria: el pipeline debe terminar en verde (pruebas unitarias, de integración y compilación del frontend).
- **Mínimo 1 revisor** que apruebe; el autor del PR no puede aprobar sus propios cambios.
- **Los comentarios del PR deben estar resueltos** antes de completarlo.
- Ningún usuario tiene permiso de omitir las políticas (*Bypass policies* en Deny).
- Las ramas `feature/*` no tienen estas restricciones, para poder trabajar con libertad.

### Flujo de trabajo

1. Crear una rama `feature/<nombre>` desde `main`.
2. Hacer commits referenciando el work item (por ejemplo, `#13 #4: descripción`).
3. Subir la rama y abrir un Pull Request hacia `main`, vinculando los work items.
4. Esperar a que el pipeline termine en verde y que un compañero apruebe.
5. Completar el PR y borrar la rama.

### Evidencia de la validación

Antecedentes documentados por el equipo para el PR `feature/validacion-ci`:

| Ejecución | Resultado documentado | Efecto |
|---|---|---|
| Build #20261105.2 | **Fallida**: 68 de 69 unitarias aprobadas tras introducir un fallo intencional. | El PR quedó bloqueado. |
| Build #20261105.3 | **Aprobada**: 84 pruebas, 69 unitarias y 15 de integración. | Tras la aprobación de otro integrante, se completó el PR. |
| Pipeline de la versión actual | **Pendiente de verificación remota**. | Revisar la ejecución en Azure DevOps; los resultados locales no la sustituyen. |

Estos conteos son históricos y no corresponden al total de pruebas de la versión actual. Las políticas de rama descritas son las documentadas por el equipo; no se consultó su configuración remota en esta revisión.

---


## Calendario y reservas locales

El apartado **Calendario** actual consulta las reservas activas guardadas en **SQL Server**, mediante `GET /api/reservas`, con sesión autenticada. El título de esta sección se conserva para mantener la estructura del documento; la fuente actual del calendario es la API.

| Función | Comportamiento actual |
|---|---|
| Vista mensual | Permite cambiar de mes, ir a una fecha, seleccionar un día y filtrar por laboratorio. |
| Ocupación | Muestra las reservas activas con laboratorio, horas y responsable. |
| Horario del día | Presenta franjas de media hora entre las 07:00 y las 19:00 con estados libre, ocupado o fuera de servicio. |
| Cancelación del Administrador | El Administrador puede cancelar reservas ajenas desde el calendario, con confirmación. Usa `PATCH /api/reservas/{id}/cancelar`. |
| Historial | Cancelar cambia el estado en SQL Server; no elimina físicamente la reserva. El calendario deja de mostrarla y el historial del dueño la conserva como cancelada. |
| Persistencia | Las reservas se recuperan de la base al volver a abrir la aplicación; no dependen de `localStorage`. |
| Estado de laboratorios | El Administrador puede cambiarlos desde **Estado de laboratorios**. Fuera de servicio impide nuevas reservas y la disponibilidad lo refleja. |
| Permisos | **Mis reservas** devuelve solo las reservas propias; **Calendario** permite consultar la ocupación general. El backend valida cada cancelación. |

**Modo local heredado:** `reservasLocales.js` y algunos caminos con `VITE_USAR_MOCK=true` siguen disponibles para datos de navegador. Esos datos no se sincronizan con SQL Server ni entre equipos. El calendario y la administración de estados actuales consultan la API, por lo que para una demostración integrada se debe usar `VITE_USAR_MOCK=false` con el backend activo.

---

## Limitaciones conocidas

| Área | Situación actual o trabajo pendiente |
|---|---|
| Usuarios | Las cuentas de demostración y sus hashes están definidas en memoria; no existe administración de usuarios persistida en SQL Server. |
| Intentos fallidos | La interfaz avisa tras tres intentos; el backend no implementa bloqueo ni limitación de intentos. Las pruebas de caracterización de HU1 lo documentan. |
| Validación de credenciales | Se documentó una excepción ante un correo recibido como objeto; requiere reforzar la validación de tipos en el backend. |
| Configuración de seguridad | CORS es global y existe un secreto JWT de desarrollo como respaldo. Definir orígenes y secretos adecuados al desplegar. |
| Horarios | La apertura 07:00, cierre 19:00, intervalos de media hora y máximo de cuatro horas son globales; no se configuran por laboratorio. |
| Concurrencia | El registro incluye transacción y bloqueo exclusivo por laboratorio/fecha. I-HU6-05 aprobó en la ejecución completa de integración y verifica que las solicitudes simultáneas al mismo horario solo guardan una reserva. Su aprobación acredita el escenario probado. |
| Rendimiento | La carga progresiva comunicada incumplió varios umbrales. Falta su resumen numérico completo para identificar magnitudes, nivel de carga y posibles causas. |
| Evidencia actual | Las últimas ejecuciones registran 188 pruebas aisladas, 39 de integración y 23 E2E aprobadas, sin fallos. Continúan pendientes la verificación remota del pipeline y el análisis detallado del incumplimiento de carga progresiva. |
| Modo simulado | Los caminos locales heredados no representan todas las reglas ni la persistencia del flujo integrado. Usar API/SQL Server para la defensa. |
| Persistencia | Las pruebas HU10 disponibles reabren el pool en el mismo proceso. Complementar con una comprobación manual de cierre y reinicio completo de la aplicación. |

---

## Gestión del proyecto

Backlog y seguimiento de Sprints: [Azure DevOps — QualityLab-UTN / ReservaLab-UTN](https://dev.azure.com/QualityLab-UTN/ReservaLab-UTN).

Documentación complementaria: el README original referenciaba `docs/GUIA_GIT_EQUIPO.md`, pero ese archivo no está presente en la copia local revisada. Agregarlo al repositorio o actualizar su ubicación antes de publicar un enlace.

Al actualizar los resultados, registrar el comando, versión o commit, fecha, ambiente y resumen de aprobadas/fallidas. Conservar los reportes de Jest, Playwright y k6 junto con la evidencia de Azure DevOps que corresponda.
