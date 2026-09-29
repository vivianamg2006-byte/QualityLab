# QualityLab

Sistema Web de Reservas de Laboratorios para la **Universidad Técnica Nacional (UTN)**, desarrollado como parte del curso **ISW-622 – Pruebas de Software**.

Actualmente se implementó la **HU1: Inicio de sesión**, que permite a los usuarios autenticarse con su usuario y contraseña para acceder a la aplicación según su rol (Administrador o Usuario). Las funcionalidades de reservas, laboratorios y administración se desarrollarán en próximos sprints.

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
| Repositorio | El código está subido al repositorio. |


## Notas de la solución

- El sistema está dividido en dos aplicaciones independientes: **frontend** y **backend**.
- **Frontend**: React + Vite (`ReservaLab-UTN/`). La interfaz se organiza en componentes (`components/`), servicios de consumo del API (`services/`) y estilo en CSS plano.
- **Backend**: API REST con Node.js y Express (`backend/`), organizada por capas: rutas, controladores, servicios, repositorios y datos. Incluye documentación Swagger.
- La comunicación entre frontend y backend se realiza por **HTTP** mediante `fetch` (`POST /api/auth/login`). El frontend no implementa lógica de autenticación propia: solo consume el contrato del backend.
- La sesión se mantiene con `sessionStorage` guardando únicamente `id`, `usuario` y `rol` del usuario autenticado.
- La separación de responsabilidades entre frontend y backend busca cohesión y bajo acoplamiento, de modo que cada capa pueda mantenerse y probarse de forma independiente.
- **Persistencia de HU2 y HU3**: los laboratorios y las reservas se almacenan en **SQL Server** (ver `backend/sql/schema.sql`), accedidos mediante el paquete `mssql` a través de un pool de conexiones (`src/config/db.js`). Los repositorios exponen la misma interfaz que antes, así que los services y controladores no tuvieron que cambiar su lógica de negocio. La autenticación de HU1 sigue usando datos en memoria por ahora.

## Implementación

**Requisitos previos**

- Node.js y npm instalados (entorno probado con Node v24.21.0).
- SQL Server (local o remoto) con acceso de lectura/escritura.

**Backend**

```bash
cd backend
npm install
npm run dev
```

**Configuración de la base de datos (SQL Server)**

1. Ejecutar `backend/sql/schema.sql` en su instancia de SQL Server (crea la base `QualityLabDB`, las tablas y los datos de ejemplo).
2. Copiar `backend/.env.example` como `backend/.env` y completar `DB_SERVER`, `DB_USER`, `DB_PASSWORD`, etc.
3. Instalar las dependencias nuevas: `npm install mssql dotenv` (dentro de `backend/`).

- Ejecuta en: `http://localhost:3000`
- Documentación Swagger: `http://localhost:3000/api-docs`
- Endpoint de login: `POST http://localhost:3000/api/auth/login`

**Frontend**

```bash
cd ReservaLab-UTN
npm install
npm run dev
```

- Ejecuta en: `http://localhost:5173`
- Comandos adicionales: `npm run lint` (revisión de código) y `npm run build` (compilación de producción).

El login envía al backend:

```json
{
  "usuario": "admin",
  "password": "1234"
}
```

## Pruebas
## Pruebas de HU1

<<<<<<< HEAD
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
=======
Pruebas pensadas para HU1:

- Login con credenciales válidas (permite el acceso).
- Login con credenciales inválidas (rechaza el acceso y muestra mensaje).
- Envío del formulario con campos vacíos (valida que no se envíen).
- Acceso como **Administrador** (vista de panel de administración).
- Acceso como **Usuario** (vista de panel de usuario).
- Permanencia de sesión al recargar la página.
- Cierre de sesión (limpia la sesión y regresa al login).
- Comportamiento cuando el backend no está disponible (mensaje amigable de conexión).
- Después de 3 intentos fallidos consecutivos, se muestra una advertencia de seguridad al usuario.

## Limitaciones conocidas

- Las contraseñas se almacenan actualmente en texto plano en memoria (RNF1 pendiente de implementación completa: se planea agregar hashing con bcrypt en un próximo sprint).
- Los laboratorios y reservas (HU2/HU3) ya persisten en SQL Server. Las credenciales de usuario (HU1) siguen almacenadas en memoria; se planea migrarlas a SQL Server en un próximo sprint.

## Gestión del proyecto

Backlog y seguimiento de Sprints: [https://dev.azure.com/QualityLab-UTN/ReservaLab-UTN]
>>>>>>> 9f625113e7f23d4bdeb8fa65889b498c01c3c334

## Credenciales de prueba

Definidas en `backend/src/data/usuariosData.js`:

| Usuario | Contraseña | Rol |
|---|---|---|
| admin | 1234 | Administrador |
| juan | abcd | Usuario |
| maria | clave123 | Usuario |

## Estructura general

```
qualitylab/
├── backend/               # API REST (Node.js + Express)
│   ├── index.js
│   └── src/
│       ├── config/        # Documentación Swagger
│       ├── controllers/   # Traducción HTTP <-> servicios
│       ├── data/          # Datos en memoria (usuarios)
│       ├── repositories/  # Acceso a datos
│       ├── routes/        # Definición de rutas
│       └── services/      # Reglas de negocio
├── ReservaLab-UTN/        # Frontend (React + Vite)
│   └── src/
│       ├── assets/
│       ├── components/    # Login.jsx, Dashboard.jsx
│       ├── services/      # authService.js (consumo del API y sesión)
│       ├── App.jsx
│       ├── App.css
│       ├── index.css
│       └── main.jsx
├── .gitignore
└── README.md
```