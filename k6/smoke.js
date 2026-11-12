// Prueba de humo (smoke test) - QualityLab (ISW-622, Tarea Semana 9)
// Objetivo: verificar que la API responde correctamente con poca carga (3 usuarios virtuales, 10 s).
// Ejecución local:  k6 run k6/smoke.js
// Con otra URL:     k6 run -e BASE_URL=http://localhost:3000 k6/smoke.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// Usuario de prueba definido en backend/src/data/usuariosData.js
// El contrato de POST /api/auth/login (authController.js) recibe { correo, password } y responde { mensaje, usuario, token }.
const CREDENCIALES = {
    correo: __ENV.LOGIN_USUARIO || 'juan@utn.ac.cr',
    password: __ENV.LOGIN_PASSWORD || 'juan1234',
};

export const options = {
    vus: 3,          // dentro del rango pedido (2 a 5 usuarios virtuales)
    duration: '10s', // duración pedida
    thresholds: {
        // Menos de 1 % de peticiones fallidas
        http_req_failed: ['rate<0.01'],
        // Al menos el 95 % de las peticiones debe responder en menos de 1 segundo
        http_req_duration: ['p(95)<1000'],
        // Al menos el 99 % de las verificaciones (checks) debe pasar
        checks: ['rate>0.99'],
    },
};

export default function () {
    const res = http.post(`${BASE_URL}/api/auth/login`, JSON.stringify(CREDENCIALES), {
        headers: { 'Content-Type': 'application/json' },
    });

    check(res, {
        'login responde 200': (r) => r.status === 200,
        'login devuelve token': (r) => !!r.json('token'),
    });

    sleep(1); // pausa de 1 s entre iteraciones, como un usuario real
}