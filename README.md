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

## Implementación

**Requisitos previos**

- Node.js y npm instalados (entorno probado con Node v24.21.0).

**Backend**

```bash
cd backend
npm install
npm run dev
```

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

| Prueba | Descripci�n |
|---|---|
| Login v�lido | Verificar que el backend permita el acceso con credenciales correctas. |
| Login inv�lido | Verificar que el backend rechace credenciales incorrectas. |
| Campos vac�os | Verificar el comportamiento cuando no se env�an todos los datos requeridos. |
| Admin access | Verificar la autenticaci�n de un usuario con rol Administrador. |
| User access | Verificar la autenticaci�n de un usuario con rol Usuario. |
| Persistencia de sesi�n | Verificar que el usuario autenticado pueda mantenerse identificado durante la sesi�n. |
| Logout | Verificar el cierre de sesi�n desde el frontend. |
| Backend no disponible | Verificar el comportamiento del frontend cuando la API no est� disponible. |
| Intentos fallidos | Verificar que tras 3 intentos fallidos consecutivos se muestre una advertencia de seguridad. |

## Limitaciones conocidas

- Las contrase�as se almacenan actualmente en texto plano en memoria (RNF1 pendiente de implementaci�n completa: se planea agregar hashing con bcrypt en un pr�ximo sprint).
- No hay persistencia real de datos; la informaci�n se reinicia al detener el servidor backend.

## Gesti�n del proyecto

Backlog y seguimiento de Sprints: [https://dev.azure.com/QualityLab-UTN/ReservaLab-UTN]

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
