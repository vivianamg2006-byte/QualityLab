# QualityLab

Sistema Web de Reservas de Laboratorios para la **Universidad Técnica Nacional (UTN)**, desarrollado como parte del curso **ISW-622 – Pruebas de Software**.

Actualmente se implementaron:

- **HU1: Inicio de sesión**
- **HU2: Visualizar laboratorios**
- **HU3: Consultar disponibilidad de un laboratorio**
- **HU4: Registrar una reserva**
- **HU5: Validar horario de reserva**
- **HU6: Evitar conflictos entre reservas**
- **RNF1: Seguridad de autenticación**

## Tabla de contenido

1. [Arquitectura general](#arquitectura-general)
2. [Estructura general](#estructura-general)
3. [Implementación general del proyecto](#implementación-general-del-proyecto)
4. [Credenciales de prueba](#credenciales-de-prueba)
5. Historias de usuario: [HU1](#hu1--inicio-de-sesión), [HU2](#hu2--visualizar-laboratorios), [HU3](#hu3--consultar-disponibilidad), [HU4](#hu4--registrar-una-reserva), [HU5](#hu5--validar-horario-de-reserva), [HU6](#hu6--evitar-conflictos-entre-reservas)
6. [RNF1 — Seguridad de autenticación](#rnf1--seguridad-de-autenticación)
7. [Casos de prueba por historia de usuario](#casos-de-prueba-por-historia-de-usuario)
8. [Pruebas unitarias](#pruebas-unitarias)
9. [Pruebas de integración (Testcontainers)](#pruebas-de-integración-testcontainers)
10. [Integración continua (CI)](#integración-continua-ci)
11. [Calendario y reservas locales](#calendario-y-reservas-locales)
12. [Limitaciones conocidas](#limitaciones-conocidas)
13. [Gestión del proyecto](#gestión-del-proyecto)



## Arquitectura general

- El sistema está dividido en dos aplicaciones independientes: **frontend** y **backend**.
- **Frontend**: React + Vite (`ReservaLab-UTN/`). La interfaz se organiza en componentes (`components/`), servicios de consumo del API (`services/`) y estilo en CSS plano.
- **Backend**: API REST con Node.js y Express (`backend/`), organizada por capas: rutas, controladores, servicios, repositorios y datos. Incluye documentación Swagger.
- La comunicación entre frontend y backend se realiza por **HTTP** mediante `fetch`. El frontend no implementa lógica de negocio propia: solo consume el contrato del backend.
- La separación de responsabilidades entre frontend y backend busca cohesión y bajo acoplamiento, de modo que cada capa pueda mantenerse y probarse de forma independiente.
- **Persistencia**: los laboratorios y las reservas (HU2/HU3) se almacenan en **SQL Server** (ver `backend/sql/schema.sql`), accedidos mediante el paquete `mssql` a través de un pool de conexiones (`src/config/db.js`). La autenticación (HU1) sigue usando datos en memoria por ahora.

---

## Estructura general

```
qualitylab/
├── backend/               # API REST (Node.js + Express)
│   ├── index.js
│   ├── package.json       # Scripts de Jest y dependencias del backend
│   ├── sql/
│   │   └── schema.sql     # Creación de base de datos, tablas y datos de ejemplo
│   ├── .env.example       # Plantilla de variables de entorno (SQL Server)
│   ├── src/
│   │   ├── config/        # Documentación Swagger + conexión a SQL Server (db.js)
│   │   ├── controllers/   # Traducción HTTP <-> servicios
│   │   ├── data/          # Datos en memoria (usuarios)
│   │   ├── middleware/    # requireAuth y requireRole (RNF1)
│   │   ├── repositories/  # Acceso a datos (usuarios en memoria, laboratorios/reservas en SQL Server)
│   │   ├── routes/        # Definición de rutas
│   │   └── services/      # Reglas de negocio (auth, laboratorios, disponibilidad, reservas, horario, conflictos)
│   └── tests/             # Pruebas automatizadas
│       ├── *.test.js      # Pruebas unitarias (Jest, con mocks)
│       └── Integration/   # Pruebas de integración (Testcontainers + SQL Server)
├── ReservaLab-UTN/        # Frontend (React + Vite)
│   ├── .env.example       # Plantilla de variables de entorno (VITE_API_URL)
│   └── src/
│       ├── assets/
│       ├── components/    # Login, Dashboard, Laboratorios, Disponibilidad, ReservaForm, MisReservas
│       ├── services/      # authService.js, laboratorioService.js y reservaService.js
│       ├── App.jsx
│       ├── App.css
│       ├── index.css
│       └── main.jsx
├── docs/                  # Documentación técnica y guía de Git del equipo
├── .gitignore
└── README.md
```

---

## Implementación general del proyecto

**Requisitos previos**

- Node.js y npm instalados (entorno probado con Node v24.21.0).
- SQL Server (local o remoto) con acceso de lectura/escritura.
- Docker Desktop (solo para ejecutar las pruebas de integración).

**Configuración de la base de datos (SQL Server)**

1. Ejecutar `backend/sql/schema.sql` en su instancia de SQL Server (crea la base `QualityLabDB`, las tablas y los datos de ejemplo).
2. Copiar `backend/.env.example` como `backend/.env` y completar `DB_SERVER`, `DB_USER`, `DB_PASSWORD`, etc. (cada integrante usa su propia instancia local de SQL Server).
3. Instalar las dependencias del backend con `npm install` (dentro de `backend/`).

**Backend**

```bash
cd backend
npm install
npm run dev
```

- Ejecuta en: `http://localhost:3000`
- Documentación Swagger: `http://localhost:3000/api-docs`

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
4. Abrir `http://localhost:5173`, iniciar sesión (por ejemplo `admin@utn.ac.cr` / `admin1234`) y usar la sección "Laboratorios" para consultar disponibilidad y registrar una reserva.

**Pruebas automatizadas**

```bash
cd backend
npm test                 # todas las pruebas unitarias
npm run test:coverage    # pruebas con reporte de cobertura (backend/coverage/lcov-report/index.html)
npm run test:integration # pruebas de integración (requieren Docker)
```

El detalle de cada prueba está en la secciones de [pruebas unitarias](#pruebas-unitarias) y [pruebas de integración](#pruebas-de-integración-testcontainers).

Estas mismas pruebas se ejecutan automáticamente en el pipeline de [integración continua](#integración-continua-ci) en cada Pull Request hacia `main`.

**Notas de deployment**

- Para producción: `npm run build` en `ReservaLab-UTN/` genera la carpeta `dist/`, que se puede servir con cualquier servidor estático.
- Definir `VITE_API_URL` con la URL pública del backend antes de compilar, porque Vite incluye esa variable en el build.
- El backend ya tiene CORS habilitado; en producción conviene restringirlo al dominio del frontend.
- En producción el backend se inicia con `npm start` (sin nodemon). Las variables `DB_*`, `JWT_SECRET` y `PORT` se configuran en el servidor y nunca se suben al repositorio.
- Antes de publicar una versión, ejecutar `npm test` en `backend/` y `npm run build` en `ReservaLab-UTN/`; ambos deben terminar sin errores.

---

## Credenciales de prueba

Definidas en `backend/src/data/usuariosData.js`:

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

**Backend:** endpoint `POST /api/auth/login`, organizado en capas (`routes` → `controllers` → `services` → `repositories` → `data`). Las contraseñas de los usuarios de ejemplo están definidas en `backend/src/data/usuariosData.js`.

**Frontend:**

- `src/components/Login.jsx`: formulario de usuario/contraseña, muestra mensajes de error ante credenciales inválidas y una advertencia tras 3 intentos fallidos consecutivos.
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

**Backend:** endpoint `POST /api/reservas` (protegido con `requireAuth`) con cuerpo `{ laboratorioId, fecha, horaInicio, horaFin }`. Responde `201` con la reserva creada (`id`, laboratorio, fecha, horas, `estado: "Activa"`, `responsable`); `400` si faltan campos, el formato es inválido, la hora final no es posterior a la inicial o el laboratorio está fuera de servicio; `401` sin sesión; `404` si el laboratorio no existe. Ver la arquitectura en las *Notas de la solución — HU4*. Documentado en Swagger (`/api-docs`).

**Frontend:** `src/components/ReservaForm.jsx` muestra el laboratorio y el responsable (solo lectura) y los campos fecha, hora de inicio y hora de finalización. Valida campos vacíos y hora final posterior a la inicial, envía la reserva mediante `src/services/reservaService.js` y muestra la confirmación con el número de reserva. Se abre desde `Disponibilidad.jsx` con el botón "Continuar con la reserva".

### Notas de la solución — HU4 (arquitectura del registro de reservas)

HU4 sigue la misma arquitectura por capas del resto del backend; cada capa tiene una única responsabilidad:

```
ReservaForm.jsx ──► reservaService.js (front) ──HTTP POST──► /api/reservas
                                                               │ requireAuth (JWT)
                                                   reservaRoutes ► reservaController ► reservaService ► reservaRepository ► SQL Server
                                                                                              └────────► laboratorioRepository
```

- **Ruta** (`routes/reservaRoutes.js`): define `POST /api/reservas` y su documentación Swagger. Se monta en `app.js` detrás de `requireAuth`, por lo que sin token válido responde 401 (RNF1).
- **Controlador** (`controllers/reservaController.js`): solo traduce HTTP ↔ servicio (201 al registrar; 400/401/404 según el tipo de error; 500 ante fallos inesperados).
- **Servicio** (`services/reservaService.js`): contiene las reglas de negocio de HU4 (campos obligatorios, formato, hora final posterior a la inicial, laboratorio existente y habilitado) y asigna como responsable al **usuario autenticado** tomado del token (`req.usuario`), ignorando cualquier "responsable" enviado en el cuerpo. No depende de Express, por lo que se prueba con Jest.
- **Repositorio** (`repositories/reservaRepository.js`): se agregó `crear()` que hace el `INSERT` en la tabla `Reservas` (estado inicial `Activa`) con consultas parametrizadas. Es el mismo repositorio que HU5/HU6 reutilizan para consultar reservas existentes.
- **Persistencia**: la tabla `Reservas` ganó la columna `Responsable` (`backend/sql/schema.sql`; el script también la agrega a bases ya creadas).
- **Frontend**: `components/ReservaForm.jsx` (formulario) y `services/reservaService.js` (consumo del API). El formulario se abre desde "Continuar con la reserva" de la pantalla de disponibilidad (HU3), prellenado con la fecha y el horario consultados.
- **Alcance**: HU4 no valida el horario permitido (HU5) ni detecta traslapes entre reservas (HU6); esas reglas se agregan en sus historias de usuario.

---

## HU5 — Validar horario de reserva

### Definición de hecho

| Criterio | Descripción |
|---|---|
| Hora inicial menor a la final | La hora inicial debe ser menor que la hora final (regla ya validada desde HU4). |
| Fecha no anterior a hoy | No se permiten reservas en fechas anteriores a la fecha actual. |
<<<<<<< HEAD
| Horario de funcionamiento | Los laboratorios solo pueden reservarse dentro del horario establecido (07:00–19:00), en intervalos de media hora. |
=======
| Horario de funcionamiento | Los laboratorios solo pueden reservarse dentro del horario establecido (07:00–21:00), en intervalos de media hora. |
>>>>>>> origin/main
| Duración máxima | Una reserva no puede superar la duración máxima de 4 horas. |
| Mensajes de rechazo | Si alguna regla no se cumple, el sistema rechaza la reserva e informa al usuario la razón específica. |
| Validación en frontend y backend | El frontend valida de forma anticipada, para una respuesta inmediata; el backend valida de forma autoritativa, ya que es la validación que realmente protege los datos. |
| Repositorio | El código está subido a GitLab con commits que referencian el PBI #5. |

### Implementación

<<<<<<< HEAD
**Backend:** `backend/src/services/horarioService.js` centraliza las constantes y la generación de horas (apertura `07:00`, cierre `19:00`, intervalo de 30 minutos y duración máxima de 4 horas = 240 minutos). `backend/src/services/horarioValidacionService.js` contiene las reglas de HU5 y expone `validarHorarioReserva({ fecha, horaInicio, horaFin })`; ambos son módulos puros sin dependencias de Express ni de otros servicios, lo que permite probarlos de forma aislada. La validación se integra en `reservaService.js` (HU4), justo después de la validación de que la hora final sea posterior a la inicial, reutilizando el mismo patrón `{ exito, tipo, mensaje }` para que el controlador no necesite ningún cambio.

**Frontend:** `components/ReservaForm.jsx` valida los mismos tres criterios (fecha pasada, horario permitido y duración máxima) antes de enviar la petición, mostrando el mensaje de error de inmediato sin esperar la respuesta del backend. La hora inicial y la final se eligen en listas desplegables generadas en `utils/horario.js` (07:00–18:30 y 07:30–19:00, cada media hora), por lo que no es posible escribir una hora fuera del intervalo.
=======
**Backend:** `backend/src/services/horarioService.js` centraliza las constantes y la generación de horas (apertura `07:00`, cierre `21:00`, intervalo de 30 minutos y duración máxima de 4 horas = 240 minutos). `backend/src/services/horarioValidacionService.js` contiene las reglas de HU5 y expone `validarHorarioReserva({ fecha, horaInicio, horaFin })`; ambos son módulos puros sin dependencias de Express ni de otros servicios, lo que permite probarlos de forma aislada. La validación se integra en `reservaService.js` (HU4), justo después de la validación de que la hora final sea posterior a la inicial, reutilizando el mismo patrón `{ exito, tipo, mensaje }` para que el controlador no necesite ningún cambio.

**Frontend:** `components/ReservaForm.jsx` valida los mismos tres criterios (fecha pasada, horario permitido y duración máxima) antes de enviar la petición, mostrando el mensaje de error de inmediato sin esperar la respuesta del backend. La hora inicial y la final se eligen en listas desplegables generadas en `utils/horario.js` (07:00–20:30 y 07:30–21:00, cada media hora), por lo que no es posible escribir una hora fuera del intervalo.
>>>>>>> origin/main

**Alcance:** por ahora el horario de funcionamiento es fijo y global para todos los laboratorios (no varía por laboratorio individual), ya que el documento del proyecto no especifica horarios distintos entre ellos.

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

**Backend:** `backend/src/services/conflictoReservaService.js` expone `verificar({ laboratorioId, fecha, horaInicio, horaFin })`. Consulta las reservas activas del laboratorio en esa fecha mediante `reservaRepository.buscarActivasPorLaboratorioYFecha()` (el mismo repositorio de HU4; las canceladas se excluyen en la consulta SQL) y busca una que se traslape con la nueva. Dos horarios se traslapan cuando `inicioA < finB` y `inicioB < finA`. Si encuentra una, devuelve `{ hayConflicto: true, mensaje, reservaEnConflicto }`.

Se integra en `reservaService.registrar()` (HU4) después de validar el horario (HU5) y el laboratorio, y antes del `INSERT`. Si hay conflicto devuelve el error de tipo `CONFLICTO`, que `reservaController.js` traduce a **409**. Documentado en Swagger.

**Frontend:** `services/reservaService.js` marca la respuesta con `conflicto: true` cuando el backend responde 409, y `components/ReservaForm.jsx` muestra el título "Horario no disponible" con el mensaje del backend (por ejemplo, *"El laboratorio ya está reservado de 10:00 a 12:00 en esa fecha. Elija otro horario."*). El formulario conserva los datos para que el usuario cambie el horario.

**Diseño:** la detección de conflictos vive en un servicio propio con una sola responsabilidad (cohesión) y solo depende del repositorio de reservas (bajo acoplamiento). Por eso se prueba de forma aislada con un mock del repositorio, sin SQL Server.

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

---

## Casos de prueba por historia de usuario

Casos de prueba funcionales de cada historia de usuario y del RNF1 (entradas y resultados esperados). Las pruebas automatizadas se documentan en las secciones siguientes.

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

---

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

---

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

### Pruebas de HU4

| Prueba | Entrada | Resultado esperado |
|---|---|---|
| Registrar reserva válida | Laboratorio habilitado, fecha, 08:00–10:00, usuario autenticado | Responde 201, guarda la reserva con estado "Activa" y el frontend muestra la confirmación. |
| Responsable = usuario autenticado | Reserva hecha por `juan`; el cuerpo trae `responsable: "admin"` | La reserva queda con responsable `juan`; se ignora el valor enviado. |
| Campo vacío (laboratorio, fecha, hora inicio u hora fin) | Cualquiera de los campos sin completar | Responde 400 (backend) / el formulario muestra el mensaje y no envía (frontend); no se crea la reserva. |
| Hora final menor a la inicial | 12:00 inicio – 10:00 fin | Rechaza: "La hora final debe ser posterior a la hora inicial." |
| Hora final igual a la inicial | 10:00 inicio – 10:00 fin | Rechaza con el mismo mensaje. |
| Formato inválido | Fecha `2026-02-31`, `20/10/2026` u hora `25:00` | Responde 400 por formato inválido. |
| Laboratorio inexistente | `laboratorioId` que no existe | Responde 404 "Laboratorio no encontrado." |
| Laboratorio fuera de servicio | Reserva sobre un laboratorio "Fuera de servicio" | Responde 400 y no se crea la reserva. |
| Sin sesión | `POST /api/reservas` sin token | Responde 401. |
| Error de base de datos | Falla el INSERT en SQL Server | Responde 500 con mensaje genérico; el servidor no se cae. |
| Backend no disponible | Servidor apagado al registrar | El frontend muestra un mensaje de error sin romperse. |
| Confirmación visible | Registro exitoso | Se muestra "Reserva confirmada" con laboratorio, fecha, horario, responsable y número de reserva. |

---

### Pruebas de HU5

| Prueba | Entrada | Resultado esperado |
|---|---|---|
| Fecha pasada | Fecha anterior a hoy, horario válido | Rechaza: "No se pueden registrar reservas en fechas anteriores a la fecha actual." |
<<<<<<< HEAD
| Hora de inicio antes de apertura | Ej. 06:30–09:00 | Rechaza: "El laboratorio solo puede reservarse entre las 07:00 y las 19:00." |
| Hora de fin después de cierre | Ej. 18:30–19:30 | Rechaza con el mismo mensaje de horario permitido. |
=======
| Hora de inicio antes de apertura | Ej. 06:30–09:00 | Rechaza: "El laboratorio solo puede reservarse entre las 07:00 y las 21:00." |
| Hora de fin después de cierre | Ej. 19:00–21:30 | Rechaza con el mismo mensaje de horario permitido. |
>>>>>>> origin/main
| Hora que no es múltiplo de media hora | Ej. 08:15–09:00 | Rechaza: "Las reservas se registran en intervalos de media hora (por ejemplo, 08:00 o 08:30)." |
| Duración mayor a 4 horas | Ej. 08:00–12:30 | Rechaza: "Una reserva no puede superar la duración máxima de 4 horas." |
| Reserva válida dentro de todos los límites | Fecha futura, 08:00–12:00 (4 horas exactas) | La reserva se registra correctamente (201) y se muestra la confirmación. |
| Validación anticipada en el frontend | Cualquiera de los casos anteriores | El mensaje de error aparece de inmediato en `ReservaForm.jsx`, sin esperar la respuesta del backend. |

---

### Pruebas de HU6

| Prueba | Entrada | Resultado esperado |
|---|---|---|
| Mismo horario | Ya existe 10:00–12:00; se reserva 10:00–12:00 el mismo laboratorio y fecha | Responde 409 y no se guarda la reserva. |
| Traslape al inicio | Se reserva 09:00–11:00 | Responde 409. |
| Traslape al final | Se reserva 11:00–13:00 | Responde 409. |
| Reserva dentro de otra | Se reserva 10:30–11:30 | Responde 409. |
| Reserva que cubre a otra | Se reserva 09:00–13:00 | Responde 409. |
| Horario contiguo antes | Se reserva 08:00–10:00 | Se registra (201). |
| Horario contiguo después | Se reserva 12:00–14:00 | Se registra (201). |
| Otro laboratorio | Mismo horario en otro laboratorio | Se registra (201). |
| Otra fecha | Mismo horario y laboratorio en otra fecha | Se registra (201). |
| Reserva cancelada | El horario solo tiene una reserva "Cancelada" | Se registra (201). |
| Mensaje en la interfaz | Cualquier conflicto | El formulario muestra "Horario no disponible" y el horario ocupado. |
| Error de base de datos | SQL Server no disponible al verificar | Responde 500 con mensaje genérico; el servidor no se cae. |

---

### Pruebas de HU7

Convención de la columna **Estado**: `Exitosa` (la prueba se ejecutó y pasó), `Fallida` (se ejecutó y falló) o `Pendiente` (aún no se ha ejecutado; ver la nota al final de la tabla).

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Listar solo mis reservas | `GET /api/reservas/mis-reservas` con el token de `juan`; existen reservas de `juan` y de `maria` | Responde 200 solo con las reservas de `juan`. | Exitosa |
| Datos de cada reserva | Reserva del usuario | Cada reserva incluye laboratorio, fecha, hora inicial, hora final y estado. | Exitosa |
| Activas y canceladas | Usuario con una reserva "Activa" y otra "Cancelada" | Se listan ambas y la interfaz las distingue con la etiqueta "Activa" o "Cancelada". | Exitosa |
| Orden por fecha | Reservas registradas en desorden | La lista llega ordenada por fecha y hora de inicio. | Pendiente |
| Usuario sin reservas | Usuario que no ha reservado | Responde 200 con lista vacía y la interfaz muestra "Aún no tiene reservas registradas." | Exitosa |
| Usuario enviado por parámetro | `GET /api/reservas/mis-reservas?responsable=maria` con el token de `juan` | Se ignora el parámetro: siempre se consulta por el usuario del token. | Exitosa |
| Sin sesión | Petición sin token | Responde 401 y no consulta la base de datos. | Exitosa |
| Token inválido | Header `Authorization: Bearer token-falso` | Responde 401. | Exitosa |
| Error de base de datos | SQL Server no disponible | Responde 500 con mensaje genérico; el servidor no se cae. | Exitosa |
| Persistencia en SQL Server | Reservas reales en el contenedor (pruebas `I-HU7-01` a `I-HU7-06`) | La consulta devuelve lo guardado en la tabla `Reservas`, solo del usuario autenticado. | Pendiente |
| Backend no disponible | Servidor apagado al abrir "Mis reservas" | El frontend muestra un mensaje de error con el botón "Reintentar" sin romperse. | Pendiente |

> Las pruebas `Pendiente` se actualizan a `Exitosa` o `Fallida` después de ejecutar `npm run test:integration` (requiere Docker) y de probar el frontend con el backend apagado.

---

### Pruebas de la corrección de horario (07:00–19:00)

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Inicio justo a la apertura | 07:00–08:00 | Se acepta. | Exitosa |
| Fin justo al cierre | 18:00–19:00 | Se acepta. | Exitosa |
| Inicio un minuto antes de la apertura | 06:59–08:00 | Rechaza: "El laboratorio solo puede reservarse entre las 07:00 y las 19:00." | Exitosa |
| Fin un minuto después del cierre | 18:00–19:01 | Rechaza con el mismo mensaje. | Exitosa |
| Fin posterior al cierre | 18:30–19:30 | Rechaza con el mismo mensaje. | Exitosa |
| Inicio a la hora de cierre | 19:00–20:00 | Rechaza con el mismo mensaje. | Exitosa |
| Horas ofrecidas en el formulario | Listas desplegables de `ReservaForm.jsx` y `Disponibilidad.jsx` | Inicio: 07:00–18:30; fin: 07:30–19:00. No se puede elegir una hora fuera del horario. | Exitosa |
| Persistencia en SQL Server | Pruebas `I-HU5-01` y `I-HU5-02` (límites 19:00, 19:01 y 20:00) | Lo permitido se guarda y lo rechazado no deja filas en `Reservas`. | Pendiente |

---

### Pruebas de RNF1

| Prueba | Entrada | Resultado esperado |
|---|---|---|
| Login con contraseña correcta | Usuario y contraseña válidos | Responde 200 con `token` incluido en la respuesta. |
| Verificación de hash | Contraseñas en `usuariosData.js` | Ninguna contraseña aparece en texto plano en el código o en la base de datos. |
| Acceso sin token | `GET /api/laboratorios` sin header `Authorization` | Responde 401 con mensaje solicitando iniciar sesión. |
| Acceso con token inválido | `GET /api/laboratorios` con un token modificado/corrupto | Responde 401 indicando sesión inválida. |
| Acceso con token expirado | Token generado hace más de 2 horas | Responde 401 indicando sesión expirada. |
| Acceso con token válido | `GET /api/laboratorios` con token de un login reciente | Responde 200 con la lista de laboratorios. |
| Frontend ante sesión expirada | El backend responde 401 durante el uso de la app | El frontend cierra la sesión local y solicita iniciar sesión nuevamente. |

---

## Pruebas unitarias

Pruebas automatizadas con **Jest**, patrón **AAA** (Arrange, Act, Assert) y dependencias simuladas con mocks, por lo que no requieren SQL Server ni Docker.

```bash
cd backend
npm test                 # todas las pruebas unitarias
npm run test:coverage    # con reporte de cobertura (backend/coverage/lcov-report/index.html)
```

### Resumen de pruebas automatizadas

| Archivo | Componente | Pruebas |
|---|---|---|
| `backend/tests/authService.test.js` | Servicio de autenticación (HU1) | 17 |
| `backend/tests/authController.test.js` | Controlador de autenticación (HU1) | 4 |
| `backend/tests/reservaService.test.js` | Registro de reservas (HU4 y HU5) | 19 |
| `backend/tests/horarioValidacionService.test.js` | Validación de horario (07:00–19:00) y horas disponibles (HU5) | 16 |
| `backend/tests/conflictoReservaService.test.js` | Detección de conflictos (HU6) | 14 |
| `backend/tests/reservaConflicto.test.js` | Conflictos dentro del registro y respuesta 409 (HU6) | 3 |
<<<<<<< HEAD
| `backend/tests/misReservas.test.js` | Consulta de mis reservas: servicio, controlador y ruta protegida (HU7) | 18 |
| **Total** | | **91** |
=======
| **Total** | | **69** |
>>>>>>> origin/main

Todas se ejecutan con `npm test` desde `backend/` y aprueban. Las pruebas de integración (Testcontainers) se describen en su propia sección, más abajo.

---

### Pruebas unitarias automatizadas de HU1

Se realizaron **17 pruebas unitarias** del servicio de autenticación `backend/src/services/authService.js` utilizando **Jest 30.5.2**. Las pruebas siguen el patrón **AAA** (Arrange, Act, Assert) y utilizan mocks de Jest para aislar las dependencias `usuarioRepository`, `bcryptjs` y `jsonwebtoken`.

Las pruebas se organizaron en cuatro grupos:

- **4 pruebas positivas (P01–P04):** inicio de sesión con credenciales válidas, identificación de roles, generación y verificación de tokens JWT.
- **6 pruebas negativas (N01–N06):** campos vacíos, usuario inexistente, contraseña incorrecta y tokens inválidos o expirados.
- **3 pruebas de excepción (E01–E03):** errores simulados del repositorio de usuarios, de `bcrypt.compare` y de `jwt.sign`.
- **4 pruebas de seguridad (S01–S04):** rechazo de una entrada con patrón de inyección SQL en el repositorio en memoria, comprobación del formato bcrypt de los hashes, comportamiento tras tres intentos fallidos y manejo de un usuario recibido como objeto.

**Resultados de las pruebas:** se ejecutaron **17 pruebas, todas aprobadas**, sin fallos, mediante `npm test` (una suite aprobada).

**Cobertura de código:** en una ejecución de cobertura anterior, `authService.js` obtuvo **100 % de sentencias, ramas, funciones y líneas**. Ese reporte se generó cuando había 13 pruebas; para registrar la cobertura con las 17 pruebas actuales debe ejecutarse nuevamente el comando correspondiente. Estas métricas se refieren exclusivamente a `authService.js`, no a todo el backend.

**Ejecución desde `backend/`:**

```bash
npm install
npm test
npm run test:coverage:auth
```

El último comando genera un reporte de cobertura específico del servicio de autenticación. También está disponible `npm run test:coverage` para ejecutar la cobertura con la configuración general de Jest. El reporte HTML puede consultarse en `backend/coverage/lcov-report/index.html`. La carpeta `coverage/` está excluida del control de versiones; las evidencias de resultados pueden incorporarse a la Wiki del proyecto.

**Análisis de seguridad:** se identificaron oportunidades de mejora relacionadas con la ausencia de bloqueo o limitación de intentos fallidos en el backend, la validación de tipos de entrada, el manejo de errores inesperados y la configuración de una clave JWT segura en producción. Se recomienda implementar controles de intentos de acceso, validar las credenciales recibidas y gestionar los errores de manera controlada.

**Alcance de las pruebas de seguridad:** la prueba S01 no verifica consultas SQL reales, porque la autenticación todavía utiliza datos en memoria; la prueba S02 comprueba el formato de los hashes almacenados, no su validez criptográfica. Asimismo, las pruebas que detectan comportamientos inseguros documentan el estado actual del servicio y no implican que esos riesgos ya se hayan corregido.

---

### Pruebas unitarias automatizadas de HU4

`backend/tests/reservaService.test.js` (Jest, patrón AAA, repositorios simulados con mocks): **19 pruebas** — 3 positivas (P01–P03), 12 negativas (N01–N08, algunas parametrizadas) y 2 de excepción (E01–E02). Se ejecutan con `npm test` desde `backend/`; el total de pruebas unitarias del proyecto está en el [resumen](#resumen-de-pruebas-automatizadas).

---

### Pruebas unitarias automatizadas de HU6

`backend/tests/conflictoReservaService.test.js` y `backend/tests/reservaConflicto.test.js` (Jest, patrón AAA, repositorios simulados con mocks): **17 pruebas**.

- **6 positivas (C-P01–C-P06):** sin reservas, horarios contiguos antes y después, horario distinto, consulta del laboratorio y fecha correctos, y repositorio sin datos.
- **7 negativas (C-N01–C-N04, una parametrizada con 4 casos):** mismo horario, traslape al inicio, al final, dentro y cubriendo la reserva existente, varias reservas en el día y mensaje con el horario ocupado.
- **1 de excepción (C-E01):** base de datos no disponible.
- **3 de integración del flujo (C-I01–C-I03):** el registro no guarda si hay conflicto, sí guarda si el horario es contiguo, y el controlador responde 409 con el mensaje.

Cobertura de `conflictoReservaService.js`: **100 %** en sentencias, ramas, funciones y líneas.

---

### Pruebas unitarias automatizadas de HU7

`backend/tests/misReservas.test.js` (Jest, patrón AAA, repositorio simulado con mocks): **18 pruebas**.

| Grupo | Pruebas | Estado |
|---|---|---|
| Servicio `listarMisReservas`: positivas (P01–P04) | Devuelve las reservas del usuario, filtra por el usuario del token, incluye activas y canceladas, trae los datos requeridos. | Exitosa |
| Servicio: negativas (N01–N03) | Lista vacía sin reservas, repositorio sin datos y rechazo sin usuario autenticado (3 casos). | Exitosa |
| Servicio: excepción (E01) | Propaga el error si falla la base de datos. | Exitosa |
| Controlador (C01–C04) | Responde 200, 200 con lista vacía, 401 sin usuario y 500 ante fallo de base de datos. | Exitosa |
| Ruta protegida por HTTP (R01–R04) | 401 sin token y con token inválido; 200 con token válido; ignora un usuario enviado por parámetro. | Exitosa |

---

## Pruebas de integración (Testcontainers)

Verifican la interacción real entre la lógica de negocio, la capa de persistencia y una base de datos relacional, sin mocks ni estructuras en memoria para la base de datos.

| Aspecto | Detalle |
|---|---|
| Tecnología de base de datos | SQL Server 2022 (imagen `mcr.microsoft.com/mssql/server:2022-latest`) ejecutado en un contenedor Docker temporal. |
| Paquete de Testcontainers | `testcontainers` (npm, `GenericContainer`), el equivalente en Node.js de `Testcontainers.MsSql`. |
| Ubicación | `backend/tests/Integration/` (fixture `testcontainersSetup.js` y archivos `*.integration.test.js`). |
| Aislamiento | Cada archivo de pruebas levanta su propio contenedor y lo elimina al terminar. No usa `.env` ni ninguna base compartida entre integrantes. |

**Fixture y Reset/Seed** (`testcontainersSetup.js`, compartido por HU-4, HU-5 y HU-6):

- `iniciarContenedor()` (en `beforeAll`) levanta SQL Server, crea la base `QualityLabDB`, aplica `backend/sql/schema.sql` y apunta las variables `DB_*` de la aplicación al contenedor, de modo que los repositorios reales usan esa base.
- `resetYSeed()` (en `beforeEach`) borra `Reservas` y `Laboratorios`, reinicia los identificadores y vuelve a cargar los datos semilla de `schema.sql`. Así cada prueba parte de un estado conocido y no depende del orden de ejecución ni de lo que dejó otra prueba.
- `detenerContenedor()` (en `afterAll`) cierra las conexiones y elimina el contenedor.
- `obtenerPool()` permite consultar directamente la tabla para verificar lo persistido.

**Relación entre pruebas e historias de usuario:**

| Prueba | Archivo | Historia / regla que valida |
|---|---|---|
| I-HU4-01 - Reserva válida persistida | `hu4-registrar-reserva.integration.test.js` | HU-4: al registrar una reserva válida, queda en la tabla `Reservas` con estado `Activa` y el responsable es el usuario autenticado. |
| I-HU4-02 - `POST /api/reservas` | `hu4-registrar-reserva.integration.test.js` | HU-4: la API responde 201 con la confirmación; el responsable sale del token y se ignora el enviado en el cuerpo. |
| I-HU5-01 - Límites permitidos | `hu5-validar-horario.integration.test.js` | HU-5: una reserva de exactamente 4 horas (08:00–12:00), una que empieza a la apertura (07:00) y una que termina al cierre (19:00) se aceptan y quedan en `Reservas` con estado `Activa`. |
| I-HU5-02 - Reglas incumplidas | `hu5-validar-horario.integration.test.js` | HU-5: una fecha anterior a hoy, un inicio antes de las 07:00, un fin después de las 19:00 (19:01 y 20:00) y una duración mayor a 4 horas (5 h y 4 h 30 min) se rechazan (`VALIDACION`) con la razón específica y el número de filas de `Reservas` no cambia. |
| I-HU5-03 - `POST /api/reservas` con más de 4 horas | `hu5-validar-horario.integration.test.js` | HU-5: la API responde 400 con el mensaje de duración máxima y no guarda la reserva. |
| I-HU6-01 - Mismo horario dos veces | `hu6-evitar-conflictos.integration.test.js` | HU-6: la segunda reserva del mismo laboratorio, fecha y horario se rechaza (`CONFLICTO`) y en `Reservas` queda una sola fila. |
| I-HU6-02 - `POST /api/reservas` con traslape | `hu6-evitar-conflictos.integration.test.js` | HU-6: la API responde 409 con el horario ocupado y no guarda la reserva nueva. |
| I-HU6-03 - Horario contiguo | `hu6-evitar-conflictos.integration.test.js` | HU-6: una reserva que empieza cuando termina otra (10:00–12:00 y 12:00–14:00) no es conflicto; se guardan las dos. |
| I-HU6-04 - Reserva cancelada | `hu6-evitar-conflictos.integration.test.js` | HU-6: una reserva con estado `Cancelada` no bloquea el horario. |
| I-HU7-01 a I-HU7-04 - Consulta de reservas | `hu7-consultar-reservas.integration.test.js` | HU-7: la consulta devuelve solo las reservas del usuario, incluye activas y canceladas ordenadas por fecha y hora, devuelve lista vacía si no tiene reservas y muestra las registradas con HU-4. |
| I-HU7-05 y I-HU7-06 - `GET /api/reservas/mis-reservas` | `hu7-consultar-reservas.integration.test.js` | HU-7: la API responde 200 con las reservas del token y 401 sin token. |

**Cómo ejecutarlas:**

1. Requisito: **Docker Desktop** instalado y en ejecución (la primera vez descarga la imagen de SQL Server).
2. Desde `backend/`:

```bash
npm install
npm run test:integration   # pruebas de integración (requieren Docker)
npm test                   # pruebas unitarias (no requieren Docker)
npm run test:all           # unitarias + integración
```

Las pruebas de integración de HU-4, HU-5 y HU-6 se ejecutaron 3 veces seguidas con el mismo resultado. Las de HU-7 (`hu7-consultar-reservas.integration.test.js`) y los casos nuevos de horario de HU-5 se agregaron después y deben ejecutarse con `npm run test:integration` antes de marcarlas como `Exitosa`.

---

## Integración continua (CI)

El proyecto usa **Azure Pipelines** como pipeline de integración continua. La definición está en `azure-pipelines.yml`, en la raíz del repositorio.

### Cómo funciona

El pipeline se ejecuta en un agente de Microsoft (`ubuntu-latest`) en dos situaciones:

- **En cada Pull Request hacia `main`**, mediante la política de rama *Build Validation*.
- **En cada cambio integrado en `main`**, mediante el `trigger` del archivo YAML.

Pasos que ejecuta, en orden:

| # | Paso | Qué hace |
|---|------|----------|
| 1 | Instalar Node.js | Prepara Node.js 22 en el agente |
| 2 | Backend: `npm ci` | Restaura las dependencias del backend |
| 3 | Backend: pruebas unitarias | Ejecuta `npm test` (Jest, sin base de datos) |
| 4 | Verificar Docker | Comprueba Docker y descarga la imagen de SQL Server 2022 |
| 5 | Backend: pruebas de integración | Ejecuta `npm run test:integration` con Testcontainers |
| 6 | Frontend: `npm ci` y `npm run build` | Restaura dependencias y compila en modo producción |
| 7 | Publicar resultados | Publica los resultados de Jest (JUnit) en la pestaña **Tests** |

Si cualquier paso falla, el pipeline termina en rojo y no continúa con los pasos siguientes.

### Dependencias de ejecución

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

Se comprobó la política con un Pull Request real (`feature/validacion-ci`):

- **Build #20261105.2:** falló al alterar a propósito una prueba unitaria (68 de 69 pruebas aprobadas). El PR quedó bloqueado.
- **Build #20261105.3:** tras corregir la prueba, el pipeline pasó con las **84 pruebas** (69 unitarias + 15 de integración) aprobadas.
- El PR fue aprobado por otro integrante del equipo y completado con eliminación de la rama de origen.

---


## Calendario y reservas locales

En el modo local (`VITE_USAR_MOCK=true`), el sistema incorpora un apartado **Calendario** en el menú principal para consultar las reservas guardadas en este navegador.

- **Vista mensual:** permite cambiar de mes, seleccionar un día y filtrar por laboratorio. Cada día indica la cantidad de reservas registradas.
- **Horas ocupadas:** el detalle del día muestra el laboratorio, el horario y el responsable. La opción **Ver horario completo del día** presenta franjas de media hora entre las 07:00 y las 19:00, con estados Libre, Ocupado o Fuera de servicio.
- **Persistencia local:** las reservas nuevas se guardan en `localStorage`, bajo la clave `qualitylab_reservas`, y se conservan al recargar la página o cerrar sesión.
- **Conflictos:** la consulta y el registro revisan las reservas guardadas. Un horario que se cruza con otra reserva del mismo laboratorio y fecha muestra una advertencia y no se registra. Los horarios contiguos se permiten.
- **Eliminación:** solo el Administrador tiene la opción de eliminar una reserva, con confirmación. Al eliminarla, el horario vuelve a quedar libre.
- **Fechas y estado:** no se consulta disponibilidad para fechas anteriores a hoy y los laboratorios fuera de servicio no se pueden reservar.
- **Interfaz:** el calendario se adapta a distintos tamaños de pantalla y sus botones tienen un efecto de aumento suave al pasar el cursor.

**Alcance:** las reservas locales se comparten entre las sesiones del mismo navegador y origen; no se sincronizan entre equipos. La validación local del rol no sustituye la autorización del backend. Con `VITE_USAR_MOCK=false`, el registro y la disponibilidad mantienen el flujo de API/SQL Server; el calendario local no muestra esas reservas del servidor.

## Limitaciones conocidas

- Los laboratorios y reservas (HU2/HU3) ya persisten en SQL Server. Las credenciales de usuario (HU1) siguen almacenadas en memoria; se planea migrarlas a SQL Server en un próximo sprint.
- HU6 verifica los conflictos antes de guardar, pero si dos usuarios envían el mismo horario en el mismo instante, ambas solicitudes podrían pasar la verificación. Para evitarlo por completo se recomienda una transacción con bloqueo o una restricción en la base de datos en un próximo sprint.
<<<<<<< HEAD
- El horario de funcionamiento (07:00–19:00, en intervalos de media hora) y la duración máxima (4 horas) son valores fijos y globales para todos los laboratorios; no varían por laboratorio individual.
=======
- El horario de funcionamiento (07:00–21:00, en intervalos de media hora) y la duración máxima (4 horas) son valores fijos y globales para todos los laboratorios; no varían por laboratorio individual.
>>>>>>> origin/main
- El middleware de autorización por rol (`requireRole`) está implementado pero aún no se aplica a ninguna ruta, ya que las funcionalidades exclusivas de Administrador (cancelar reservas ajenas, cambiar estado de laboratorio) se implementarán en un próximo sprint.

---

## Gestión del proyecto

Backlog y seguimiento de Sprints: [https://dev.azure.com/QualityLab-UTN/ReservaLab-UTN]

Documentación complementaria: [Guía de trabajo con ramas y merge](docs/GUIA_GIT_EQUIPO.md).