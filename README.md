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
│       ├── components/    # Login, Dashboard, Laboratorios, Disponibilidad, ReservaForm, MisReservas, MisReservasCancelables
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

Para las pruebas de rendimiento, ejecutar desde la raíz del proyecto con k6 instalado, el backend activo en el puerto 3000 y SQL Server con el esquema cargado:

```bash
k6 run k6/smoke.js             # inicio de sesión con poca carga
k6 run k6/reserva.js           # inicio de sesión, consulta de laboratorios y registro de reserva
k6 run k6/carga-progresiva.js  # mismo flujo de reserva con 10, 25, 50, 100 y 200 usuarios virtuales
```

En una ejecución local, humo y reserva cumplieron todos sus umbrales. En la prueba progresiva, el primer incumplimiento se observó a 50 usuarios virtuales, con un p95 global de 1,51 s frente al límite de 1 s.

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

```
ReservaForm.jsx ──► reservaService.js (front) ──HTTP POST──► /api/reservas
                                                               │ requireAuth (JWT)
                                                   reservaRoutes ► reservaController ► reservaService ► reservaRepository ► SQL Server
                                                                                              └────────► laboratorioRepository
```

| Elemento | Archivo | Responsabilidad |
|---|---|---|
| Ruta | `routes/reservaRoutes.js` | Define `POST /api/reservas` y su documentación Swagger. Se monta en `app.js` detrás de `requireAuth`, por lo que sin token válido responde 401 (RNF1). |
| Controlador | `controllers/reservaController.js` | Solo traduce HTTP ↔ servicio (201 al registrar; 400/401/404 según el tipo de error; 500 ante fallos inesperados). |
| Servicio | `services/reservaService.js` | Reglas de negocio de HU4 (campos obligatorios, formato, hora final posterior a la inicial, laboratorio existente y habilitado). Asigna como responsable al **usuario autenticado** del token (`req.usuario`) e ignora cualquier "responsable" del cuerpo. No depende de Express, por lo que se prueba con Jest. |
| Repositorio | `repositories/reservaRepository.js` | `crear()` hace el `INSERT` en `Reservas` (estado inicial `Activa`) con consultas parametrizadas. HU5 y HU6 reutilizan el mismo repositorio. |
| Persistencia | `backend/sql/schema.sql` | La tabla `Reservas` tiene la columna `Responsable`; el script también la agrega a bases ya creadas. |
| Frontend | `components/ReservaForm.jsx`, `services/reservaService.js` | Formulario y consumo del API. Se abre desde "Continuar con la reserva" (HU3), prellenado con la fecha y el horario consultados. |
| Alcance | — | HU4 no valida el horario permitido (HU5) ni detecta traslapes (HU6); esas reglas están en sus historias de usuario. |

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
| Backend | `backend/src/services/reservaService.js` | Verifica el conflicto después de validar el horario (HU5) y el laboratorio, y antes del `INSERT`. Si hay conflicto devuelve el tipo `CONFLICTO`. |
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
| Pruebas | Las pruebas unitarias y de integración de HU7 se ejecutan y aprueban. |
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
| Pruebas | Las pruebas unitarias y de integración de HU8 se ejecutan y aprueban. |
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

```
MisReservasCancelables.jsx ──► reservaService.js (front) ──HTTP PATCH──► /api/reservas/:id/cancelar
                                                                           │ requireAuth (JWT)
                                               reservaRoutes ► reservaController ► reservaService ► reservaRepository ► SQL Server
```

| Elemento | Archivo | Responsabilidad |
|---|---|---|
| Ruta | `routes/reservaRoutes.js` | Define `PATCH /api/reservas/:id/cancelar` y su documentación Swagger. |
| Controlador | `controllers/reservaController.js` | Traduce el resultado del servicio a HTTP; se agregaron `NO_AUTORIZADO → 403` y `YA_CANCELADA → 409`. |
| Servicio | `services/reservaService.js` (`cancelar`) | Reglas en este orden: sesión válida → identificador entero positivo → la reserva existe → el usuario es el dueño o Administrador → la reserva no está ya cancelada. Solo entonces actualiza. |
| Repositorio | `repositories/reservaRepository.js` | `buscarPorId()` y `cancelar()`, que ejecuta `UPDATE Reservas SET Estado = 'Cancelada'` con consultas parametrizadas. No se hace `DELETE`. |
| Frontend | `MisReservasCancelables.jsx` | Componente envoltorio para no modificar `MisReservas.jsx` (HU7); lo vuelve a montar tras cancelar para refrescar la lista. |
| Alcance | — | "Mis reservas" lista solo las reservas del usuario autenticado, por lo que el Administrador cancela reservas ajenas únicamente mediante la API (cubierto por pruebas); no hay pantalla para ello. |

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

| Aspecto | Archivo | Implementación |
|---|---|---|
| Hash de contraseñas | `authService.js`, `usuarioRepository.js` | `bcryptjs` genera y verifica los hashes. El repositorio ya no compara contraseñas; la comparación (`bcrypt.compare`) ocurre en `authService.js`. |
| Autenticación por token (JWT) | `authService.js` | Al iniciar sesión, el backend genera un token JWT (`jsonwebtoken`) que el frontend guarda en `sessionStorage` y envía en el header `Authorization: Bearer <token>`. |
| Middleware de protección | `backend/src/middleware/authMiddleware.js` | `requireAuth` verifica el token y `requireRole` verifica el rol. `requireAuth` se aplica en `app.js` a `/api/laboratorios` y `/api/reservas`. |
| Frontend | `authService.js`, `laboratorioService.js`, `reservaService.js` | Guardan y envían el token; si el backend responde 401, cierran la sesión local y solicitan volver a iniciar sesión. |

---

## Casos de prueba por historia de usuario

Casos de prueba funcionales de cada historia de usuario y del RNF1 (entradas y resultados esperados). Las pruebas automatizadas se documentan en las secciones siguientes.

Convención de la columna **Estado**: `Exitosa` (la prueba se ejecutó y pasó, con Jest o en la interfaz), `Fallida` (se ejecutó y falló) o `Pendiente` (aún no se ha ejecutado; ninguna prueba está en este estado actualmente).

### Pruebas de HU1

| Prueba | Descripción | Estado |
|---|---|---|
| Login válido | Verificar que el backend permita el acceso con credenciales correctas. | Exitosa |
| Login inválido | Verificar que el backend rechace credenciales incorrectas. | Exitosa |
| Campos vacíos | Verificar el comportamiento cuando no se envían todos los datos requeridos. | Exitosa |
| Admin access | Verificar la autenticación de un usuario con rol Administrador. | Exitosa |
| User access | Verificar la autenticación de un usuario con rol Usuario. | Exitosa |
| Persistencia de sesión | Verificar que el usuario autenticado pueda mantenerse identificado durante la sesión. | Exitosa |
| Logout | Verificar el cierre de sesión desde el frontend. | Exitosa |
| Backend no disponible | Verificar el comportamiento del frontend cuando la API no está disponible. | Exitosa |
| Intentos fallidos | Después de 3 intentos fallidos consecutivos, se muestra una advertencia de seguridad al usuario. | Exitosa |

---

### Pruebas de HU2

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Listar laboratorios existentes | `GET /api/laboratorios` | Devuelve la lista de laboratorios con nombre, ubicación, capacidad y estado. | Exitosa |
| Laboratorio habilitado | Laboratorio con estado "Habilitado" | Se muestra claramente como "Habilitado". | Exitosa |
| Laboratorio fuera de servicio | Laboratorio con estado "Fuera de servicio" | Se muestra claramente marcado como "Fuera de servicio". | Exitosa |
| Filtrar por estado | Parámetro `estado` | Se muestran únicamente los laboratorios que coinciden con el estado seleccionado. | Exitosa |
| Filtrar por ubicación | Parámetro `ubicacion` | Se muestran únicamente los laboratorios que coinciden con la ubicación seleccionada. | Exitosa |
| Sin coincidencias en el filtro | Filtro que no coincide con ningún laboratorio | Muestra el mensaje "ningún laboratorio coincide con los filtros". | Exitosa |
| Lista vacía | No hay laboratorios registrados | Muestra un mensaje apropiado, sin errores. | Exitosa |
| Backend no disponible | Servidor apagado | Muestra un mensaje de error y el botón "Reintentar". | Exitosa |
| Seleccionar laboratorio | Clic en "Seleccionar" | Permite continuar a la consulta de disponibilidad del laboratorio seleccionado. | Exitosa |

---

### Pruebas de HU3

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Consulta con horario válido y laboratorio libre | Laboratorio X, fecha futura, 10:00–12:00 sin reservas previas | Responde "Disponible". | Exitosa |
| Consulta con horario en conflicto | Laboratorio X, mismo horario que una reserva existente | Responde "No disponible". | Exitosa |
| Hora final menor a la inicial | 12:00 inicio – 10:00 fin | Rechaza la consulta e indica que el horario es inválido. | Exitosa |
| Hora final igual a la inicial | 10:00 inicio – 10:00 fin | Rechaza la consulta e indica que el horario es inválido. | Exitosa |
| Campos faltantes | Fecha u horas vacías | El frontend impide enviar la consulta. | Exitosa |
| Reserva cancelada | Horario con una reserva previamente cancelada | Responde "Disponible" si no existen otras reservas que generen conflicto. | Exitosa |
| Laboratorio fuera de servicio | Consulta sobre laboratorio con estado "Fuera de servicio" | Responde "No disponible" y no muestra el botón para continuar. | Exitosa |
| Consulta con fecha válida | Fecha, hora inicial y hora final válidas | El sistema realiza correctamente la consulta al endpoint de disponibilidad. | Exitosa |
| Backend no disponible | Servidor apagado durante la consulta | El frontend muestra un mensaje de error sin romperse. | Exitosa |

---

### Pruebas de HU4

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Registrar reserva válida | Laboratorio habilitado, fecha, 08:00–10:00, usuario autenticado | Responde 201, guarda la reserva con estado "Activa" y el frontend muestra la confirmación. | Exitosa |
| Responsable = usuario autenticado | Reserva hecha por `juan`; el cuerpo trae `responsable: "admin"` | La reserva queda con responsable `juan`; se ignora el valor enviado. | Exitosa |
| Campo vacío (laboratorio, fecha, hora inicio u hora fin) | Cualquiera de los campos sin completar | Responde 400 (backend) / el formulario muestra el mensaje y no envía (frontend); no se crea la reserva. | Exitosa |
| Hora final menor a la inicial | 12:00 inicio – 10:00 fin | Rechaza: "La hora final debe ser posterior a la hora inicial." | Exitosa |
| Hora final igual a la inicial | 10:00 inicio – 10:00 fin | Rechaza con el mismo mensaje. | Exitosa |
| Formato inválido | Fecha `2026-02-31`, `20/10/2026` u hora `25:00` | Responde 400 por formato inválido. | Exitosa |
| Laboratorio inexistente | `laboratorioId` que no existe | Responde 404 "Laboratorio no encontrado." | Exitosa |
| Laboratorio fuera de servicio | Reserva sobre un laboratorio "Fuera de servicio" | Responde 400 y no se crea la reserva. | Exitosa |
| Sin sesión | `POST /api/reservas` sin token | Responde 401. | Exitosa |
| Error de base de datos | Falla el INSERT en SQL Server | Responde 500 con mensaje genérico; el servidor no se cae. | Exitosa |
| Backend no disponible | Servidor apagado al registrar | El frontend muestra un mensaje de error sin romperse. | Exitosa |
| Confirmación visible | Registro exitoso | Se muestra "Reserva confirmada" con laboratorio, fecha, horario, responsable y número de reserva. | Exitosa |

---

### Pruebas de HU5

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Fecha pasada | Fecha anterior a hoy, horario válido | Rechaza: "No se pueden registrar reservas en fechas anteriores a la fecha actual." | Exitosa |
| Hora de inicio antes de apertura | Ej. 06:30–09:00 | Rechaza: "El laboratorio solo puede reservarse entre las 07:00 y las 19:00." | Exitosa |
| Hora de fin después de cierre | Ej. 18:30–19:30 | Rechaza con el mismo mensaje de horario permitido. | Exitosa |
| Hora que no es múltiplo de media hora | Ej. 08:15–09:00 | Rechaza: "Las reservas se registran en intervalos de media hora (por ejemplo, 08:00 o 08:30)." | Exitosa |
| Duración mayor a 4 horas | Ej. 08:00–12:30 | Rechaza: "Una reserva no puede superar la duración máxima de 4 horas." | Exitosa |
| Reserva válida dentro de todos los límites | Fecha futura, 08:00–12:00 (4 horas exactas) | La reserva se registra correctamente (201) y se muestra la confirmación. | Exitosa |
| Validación anticipada en el frontend | Cualquiera de los casos anteriores | El mensaje de error aparece de inmediato en `ReservaForm.jsx`, sin esperar la respuesta del backend. | Exitosa |

---

### Pruebas de HU6

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Mismo horario | Ya existe 10:00–12:00; se reserva 10:00–12:00 el mismo laboratorio y fecha | Responde 409 y no se guarda la reserva. | Exitosa |
| Traslape al inicio | Se reserva 09:00–11:00 | Responde 409. | Exitosa |
| Traslape al final | Se reserva 11:00–13:00 | Responde 409. | Exitosa |
| Reserva dentro de otra | Se reserva 10:30–11:30 | Responde 409. | Exitosa |
| Reserva que cubre a otra | Se reserva 09:00–13:00 | Responde 409. | Exitosa |
| Horario contiguo antes | Se reserva 08:00–10:00 | Se registra (201). | Exitosa |
| Horario contiguo después | Se reserva 12:00–14:00 | Se registra (201). | Exitosa |
| Otro laboratorio | Mismo horario en otro laboratorio | Se registra (201). | Exitosa |
| Otra fecha | Mismo horario y laboratorio en otra fecha | Se registra (201). | Exitosa |
| Reserva cancelada | El horario solo tiene una reserva "Cancelada" | Se registra (201). | Exitosa |
| Mensaje en la interfaz | Cualquier conflicto | El formulario muestra "Horario no disponible" y el horario ocupado. | Exitosa |
| Error de base de datos | SQL Server no disponible al verificar | Responde 500 con mensaje genérico; el servidor no se cae. | Exitosa |

---

### Pruebas de HU7

Misma convención de la columna **Estado** descrita al inicio de esta sección.

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Listar solo mis reservas | `GET /api/reservas/mis-reservas` con el token de `juan`; existen reservas de `juan` y de `maria` | Responde 200 solo con las reservas de `juan`. | Exitosa |
| Datos de cada reserva | Reserva del usuario | Cada reserva incluye laboratorio, fecha, hora inicial, hora final y estado. | Exitosa |
| Activas y canceladas | Usuario con una reserva "Activa" y otra "Cancelada" | Se listan ambas y la interfaz las distingue con la etiqueta "Activa" o "Cancelada". | Exitosa |
| Orden por fecha | Reservas registradas en desorden | La lista llega ordenada por fecha y hora de inicio. | Exitosa |
| Usuario sin reservas | Usuario que no ha reservado | Responde 200 con lista vacía y la interfaz muestra "Aún no tiene reservas registradas." | Exitosa |
| Usuario enviado por parámetro | `GET /api/reservas/mis-reservas?responsable=maria` con el token de `juan` | Se ignora el parámetro: siempre se consulta por el usuario del token. | Exitosa |
| Sin sesión | Petición sin token | Responde 401 y no consulta la base de datos. | Exitosa |
| Token inválido | Header `Authorization: Bearer token-falso` | Responde 401. | Exitosa |
| Error de base de datos | SQL Server no disponible | Responde 500 con mensaje genérico; el servidor no se cae. | Exitosa |
| Persistencia en SQL Server | Reservas reales en el contenedor (pruebas `I-HU7-01` a `I-HU7-06`) | La consulta devuelve lo guardado en la tabla `Reservas`, solo del usuario autenticado. | Exitosa |
| Backend no disponible | Servidor apagado al abrir "Mis reservas" | El frontend muestra un mensaje de error con el botón "Reintentar" sin romperse. | Exitosa |

> Las pruebas de integración se ejecutaron con `npm run test:integration` (29 pruebas aprobadas). La prueba con el backend apagado es manual en el frontend y ya fue realizada.

---

### Pruebas de HU-8

Misma convención de la columna **Estado** que en las demás tablas.

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Dueño cancela su reserva | `PATCH /api/reservas/{id}/cancelar` con el token del dueño | Responde 200; la reserva queda con estado "Cancelada". | Exitosa |
| Administrador cancela reserva ajena | Token de `admin` sobre una reserva de `juan` | Responde 200 y la reserva queda "Cancelada". | Exitosa |
| Identificador como texto numérico | `id = "5"` | Se acepta y se cancela la reserva 5. | Exitosa |
| Otro usuario | Token de `maria` sobre una reserva de `juan` | Responde 403 "No tiene permiso para cancelar esta reserva."; la reserva sigue "Activa". | Exitosa |
| Reserva inexistente | `id` que no existe | Responde 404 "Reserva no encontrada." | Exitosa |
| Reserva ya cancelada | Cancelar dos veces la misma reserva | La segunda responde 409 "La reserva ya está cancelada." y no modifica nada. | Exitosa |
| Sin sesión | Petición sin token | Responde 401. | Exitosa |
| Identificador inválido | `abc`, `0`, `-3`, `1.5` o sin valor | Responde 400 "El identificador de la reserva no es válido." | Exitosa |
| No se borra la reserva | Cancelar una reserva | La fila sigue en `Reservas` con estado "Cancelada" (el conteo de filas no baja). | Exitosa |
| Horario liberado | Reserva activa que bloquea a otro usuario; luego se cancela | Antes: "No disponible"/409; después se puede registrar otra reserva en el mismo horario. | Exitosa |
| Disponibilidad tras cancelar | Consultar `GET /api/laboratorios/{id}/disponibilidad` del horario antes y después de cancelar | Antes responde "No disponible"; después responde "Disponible". Las demás reservas activas del día siguen bloqueando su horario. | Exitosa |
| Error de base de datos | Falla SQL Server al cancelar | Responde 500 con mensaje genérico; el servidor no se cae. | Exitosa |
| Confirmación en la interfaz | Clic en "Cancelar" en "Mis reservas" | Aparece el diálogo "¿Cancelar esta reserva?"; "Conservar reserva" no cambia nada. | Exitosa |
| Resultado en la interfaz | Confirmar con "Sí, cancelar reserva" | Se muestra el aviso de éxito y la reserva aparece como "Cancelada" en la lista. | Exitosa |
| Backend no disponible | Servidor apagado al cancelar | El frontend muestra un mensaje de error sin romperse. | Exitosa |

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
| Persistencia en SQL Server | Pruebas `I-HU5-01` y `I-HU5-02` (límites 19:00, 19:01 y 20:00) | Lo permitido se guarda y lo rechazado no deja filas en `Reservas`. | Exitosa |

---

### Pruebas de RNF1

| Prueba | Entrada | Resultado esperado | Estado |
|---|---|---|---|
| Login con contraseña correcta | Usuario y contraseña válidos | Responde 200 con `token` incluido en la respuesta. | Exitosa |
| Verificación de hash | Contraseñas en `usuariosData.js` | Ninguna contraseña aparece en texto plano en el código o en la base de datos. | Exitosa |
| Acceso sin token | `GET /api/laboratorios` sin header `Authorization` | Responde 401 con mensaje solicitando iniciar sesión. | Exitosa |
| Acceso con token inválido | `GET /api/laboratorios` con un token modificado/corrupto | Responde 401 indicando sesión inválida. | Exitosa |
| Acceso con token expirado | Token generado hace más de 2 horas | Responde 401 indicando sesión expirada. | Exitosa |
| Acceso con token válido | `GET /api/laboratorios` con token de un login reciente | Responde 200 con la lista de laboratorios. | Exitosa |
| Frontend ante sesión expirada | El backend responde 401 durante el uso de la app | El frontend cierra la sesión local y solicita iniciar sesión nuevamente. | Exitosa |

---

## Relación entre criterios de aceptación y pruebas

Cada criterio de aceptación de las historias del Sprint 4 (y de HU6, que se ajustó para las cancelaciones) con las pruebas que lo verifican. Las pruebas unitarias se identifican por archivo e ID; las de integración, por su ID `I-...`; las manuales, por el nombre del caso en [Casos de prueba por historia de usuario](#casos-de-prueba-por-historia-de-usuario). Misma convención de la columna **Estado**.

### HU6 — Evitar conflictos entre reservas

| Criterio de aceptación | Prueba asociada | Estado |
|---|---|---|
| No deben permitirse dos reservas para el mismo laboratorio cuando sus horarios se traslapen. | `conflictoReservaService.test.js` C-N01; `reservaConflicto.test.js` C-I01; I-HU6-01 | Exitosa |
| El sistema debe detectar conflictos parciales y completos entre horarios. | `conflictoReservaService.test.js` C-N02 (traslape al inicio, al final, dentro y cubriendo); I-HU6-02 | Exitosa |
| Las reservas de laboratorios diferentes podrán utilizar el mismo horario. | `conflictoReservaService.test.js` C-P05 (consulta por laboratorio y fecha); caso manual "Otro laboratorio" | Exitosa |
| Cuando exista un conflicto, el sistema debe rechazar la nueva reserva. | `reservaConflicto.test.js` C-I01; I-HU6-01; I-HU6-02 | Exitosa |
| El sistema debe informar que el laboratorio no se encuentra disponible en el horario solicitado. | `conflictoReservaService.test.js` C-N04; `reservaConflicto.test.js` C-I03 (409); caso manual "Mensaje en la interfaz" | Exitosa |
| Las reservas canceladas no generan conflicto. | `disponibilidadCancelada.test.js` D-P01, D-P02 y D-N01; I-HU6-04 | Exitosa |

### HU7 — Consultar mis reservas

| Criterio de aceptación | Prueba asociada | Estado |
|---|---|---|
| El sistema debe mostrar únicamente las reservas correspondientes al usuario autenticado. | `misReservas.test.js` P01, P02, R03 y R04; I-HU7-01 a I-HU7-04; I-HU7-05 | Exitosa |
| Cada reserva debe mostrar laboratorio, fecha, hora inicial, hora final y estado. | `misReservas.test.js` P04; caso manual "Datos de cada reserva" | Exitosa |
| El usuario debe poder identificar claramente las reservas activas y las canceladas. | `misReservas.test.js` P03; I-HU7-01 a I-HU7-04; caso manual "Activas y canceladas" | Exitosa |
| Desde esta consulta, el usuario podrá seleccionar una reserva activa para cancelarla. | Caso manual "Confirmación en la interfaz" (HU-8): el botón "Cancelar" solo aparece en las reservas activas | Exitosa |
| Las reservas se muestran ordenadas por fecha (criterio del equipo). | I-HU7-01 a I-HU7-04; caso manual "Orden por fecha" | Exitosa |
| Un usuario sin reservas recibe una lista vacía (criterio del equipo). | `misReservas.test.js` N01, N02 y C02; caso manual "Usuario sin reservas" | Exitosa |
| Sin sesión, el sistema rechaza la consulta (criterio del equipo). | `misReservas.test.js` C03, R01 y R02; I-HU7-06 | Exitosa |

### HU8 — Cancelar una reserva

| Criterio de aceptación | Prueba asociada | Estado |
|---|---|---|
| El usuario debe poder seleccionar una de sus reservas existentes. | `cancelarReserva.test.js` P01; I-HU8-01; caso manual "Confirmación en la interfaz" | Exitosa |
| Un usuario no debe poder cancelar una reserva perteneciente a otro usuario. | `cancelarReserva.test.js` N01; I-HU8-02 (403) | Exitosa |
| El administrador podrá cancelar cualquier reserva. | `cancelarReserva.test.js` P02; I-HU8-03 | Exitosa |
| Una reserva cancelada no deberá impedir que otro usuario reserve posteriormente el mismo horario. | `disponibilidadCancelada.test.js` D-P01, D-P02 y D-I01; I-HU8-04; I-DISP-01, I-DISP-02 e I-DISP-03 | Exitosa |
| El sistema debe mostrar una confirmación cuando la cancelación sea realizada correctamente. | `cancelarReserva.test.js` P01 (mensaje "Reserva cancelada correctamente."); caso manual "Resultado en la interfaz" | Exitosa |
| La cancelación cambia el estado a "Cancelada" sin borrar la reserva (criterio del equipo). | I-HU8-01; caso manual "No se borra la reserva" | Exitosa |
| Una reserva inexistente o ya cancelada se rechaza (criterio del equipo). | `cancelarReserva.test.js` N02 y N03; I-HU8-05; I-HU8-06 | Exitosa |
| Sin sesión, no se puede cancelar (criterio del equipo). | `cancelarReserva.test.js` N04; I-HU8-07 | Exitosa |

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
| `backend/tests/misReservas.test.js` | Consulta de mis reservas: servicio, controlador y ruta protegida (HU7) | 18 |
| `backend/tests/cancelarReserva.test.js` | Cancelación de reservas: servicio (HU8) | 14 |
| `backend/tests/disponibilidadCancelada.test.js` | Reservas canceladas que no bloquean el horario (HU6 y HU8) | 5 |
| **Total** | | **110** |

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

### Pruebas unitarias automatizadas de HU8

`backend/tests/cancelarReserva.test.js` (Jest, patrón AAA, repositorios simulados con mocks): **14 pruebas** (10 definiciones; N05 está parametrizada con 5 casos).

| Grupo | Pruebas | Estado |
|---|---|---|
| Positivas (P01–P03) | El dueño cancela su reserva, el Administrador cancela una ajena y el identificador llega como texto numérico. | Exitosa |
| Negativas (N01–N04) | Otro usuario (`NO_AUTORIZADO`), reserva inexistente, reserva ya cancelada (`YA_CANCELADA`) y sin sesión. | Exitosa |
| Negativa parametrizada (N05) | Identificador inválido: `abc`, `0`, `-3`, `1.5` y sin valor (5 casos). | Exitosa |
| Negativa (N06) | La cancelación no consulta el repositorio de laboratorios. | Exitosa |
| Excepción (E01) | Propaga el error si falla la base de datos. | Exitosa |

---

### Pruebas unitarias automatizadas de reservas canceladas

`backend/tests/disponibilidadCancelada.test.js` (Jest, patrón AAA, repositorios simulados con mocks): **5 pruebas**.

| ID | Prueba | Estado |
|---|---|---|
| D-P01 | Una reserva cancelada en el mismo horario no genera conflicto. | Exitosa |
| D-P02 | El estado `cancelada` se reconoce sin importar mayúsculas. | Exitosa |
| D-N01 | Con una reserva cancelada y una activa, el conflicto se informa con la activa. | Exitosa |
| D-N02 | Una reserva sin estado se trata como activa y sí genera conflicto. | Exitosa |
| D-I01 | Otro usuario puede registrar el horario de una reserva cancelada (`crear` se llama una vez). | Exitosa |

Con estas pruebas, `conflictoReservaService.js` mantiene **100 %** de cobertura en sentencias, ramas, funciones y líneas.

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
| I-HU8-01 - Cancelar cambia el estado | `hu8-cancelar-reserva.integration.test.js` | HU-8: la reserva queda con estado `Cancelada` en `Reservas` y la fila no se borra. |
| I-HU8-02 - `PATCH /api/reservas/{id}/cancelar` por otro usuario | `hu8-cancelar-reserva.integration.test.js` | HU-8: la API responde 403 a un usuario ajeno y 200 al dueño. |
| I-HU8-03 - Administrador cancela reserva ajena | `hu8-cancelar-reserva.integration.test.js` | HU-8: la API responde 200 y la reserva queda `Cancelada`. |
| I-HU8-04 - Cancelar libera el horario | `hu8-cancelar-reserva.integration.test.js` | HU-8 + HU-6: mientras está activa otro usuario recibe `CONFLICTO`; tras cancelar puede registrar el mismo horario. |
| I-HU8-05 - Reserva ya cancelada | `hu8-cancelar-reserva.integration.test.js` | HU-8: la segunda cancelación devuelve `YA_CANCELADA` y no cambia el número de filas. |
| I-HU8-06 - Reserva inexistente | `hu8-cancelar-reserva.integration.test.js` | HU-8: la API responde 404. |
| I-HU8-07 - Sin token | `hu8-cancelar-reserva.integration.test.js` | HU-8: la API responde 401. |
| I-DISP-01 - Disponible tras cancelar | `disponibilidad-cancelacion.integration.test.js` | HU-3 + HU-8: el horario pasa de "No disponible" a "Disponible" al cancelar la reserva. |
| I-DISP-02 - `GET /api/laboratorios/{id}/disponibilidad` tras cancelar | `disponibilidad-cancelacion.integration.test.js` | HU-3 + HU-8: después de `PATCH /api/reservas/{id}/cancelar`, la API de disponibilidad responde 200 con `disponible: true`. |
| I-DISP-03 - Las demás reservas siguen activas | `disponibilidad-cancelacion.integration.test.js` | HU-6 + HU-8: cancelar una reserva no libera las otras reservas activas del mismo día; un traslape con ellas sigue dando `CONFLICTO`. |

**Resultado:** las 32 pruebas de integración (6 archivos) y las 110 pruebas unitarias (9 archivos) aprobaron en la ejecución local.

**Cómo ejecutarlas:**

1. Requisito: **Docker Desktop** instalado y en ejecución (la primera vez descarga la imagen de SQL Server).
2. Desde `backend/`:

```bash
npm install
npm run test:integration   # pruebas de integración (requieren Docker)
npm test                   # pruebas unitarias (no requieren Docker)
npm run test:all           # unitarias + integración
```

Las pruebas de integración de HU-4, HU-5 y HU-6 se ejecutaron 3 veces seguidas con el mismo resultado. Las de HU-7, HU-8, disponibilidad tras cancelar y los casos nuevos de horario de HU-5 se ejecutaron con `npm run test:integration` y aprobaron (32 en total).

---

### HU4-E2E-02 — Escenario negativo: campos obligatorios vacíos

Archivo: `ReservaLab-UTN/e2e/hu4/hu4CamposObligatorios.spec.js` (Playwright). Reutiliza `iniciarSesion`, `consultarDisponibilidad` y `fechaFutura` de `e2e/helpers.js`.

Flujo: inicia sesión con `juan`, consulta la disponibilidad del Laboratorio de Redes, abre el formulario con "Continuar con la reserva", deja vacío **un** campo obligatorio y pulsa "Registrar reserva".

| Prueba | Campo vacío | Resultado esperado | Estado |
|---|---|---|---|
| HU4-E2E-02 | Fecha | Se muestra "Todos los campos son obligatorios: fecha, hora de inicio y hora de finalización." y no aparece "Reserva confirmada". | Exitosa |
| HU4-E2E-02 | Hora de inicio | Mismo mensaje; la reserva no se registra. | Exitosa |
| HU4-E2E-02 | Hora de finalización | Mismo mensaje; la reserva no se registra. | Exitosa |

Cada caso adjunta una captura de la validación al reporte HTML de Playwright (`npx playwright show-report`).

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
- El horario de funcionamiento (07:00–19:00, en intervalos de media hora) y la duración máxima (4 horas) son valores fijos y globales para todos los laboratorios; no varían por laboratorio individual.
- El middleware de autorización por rol (`requireRole`) está implementado pero aún no se aplica a ninguna ruta. La cancelación de reservas ajenas por el Administrador (HU8) se resuelve en el servicio (dueño o Administrador); las demás funcionalidades exclusivas de Administrador (por ejemplo, cambiar el estado de un laboratorio) se implementarán en un próximo sprint.
- Cancelar una reserva ajena como Administrador solo es posible mediante la API; la pantalla "Mis reservas" muestra únicamente las reservas del usuario autenticado.

---

## Gestión del proyecto

Backlog y seguimiento de Sprints: [https://dev.azure.com/QualityLab-UTN/ReservaLab-UTN]

Documentación complementaria: [Guía de trabajo con ramas y merge](docs/GUIA_GIT_EQUIPO.md).