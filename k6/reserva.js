// Prueba de rendimiento del flujo de reserva: login → GET /api/laboratorios → POST /api/reservas.
// Ejecución: k6 run --summary-export=summary-reserva.json k6/reserva.js
// Variable opcional: BASE_URL (por defecto http://localhost:3000).

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

const USUARIOS = [
  { correo: 'admin@utn.ac.cr', password: 'admin1234' },
  { correo: 'juan@utn.ac.cr', password: 'juan1234' },
  { correo: 'maria@utn.ac.cr', password: 'maria1234' },
];

// Horario permitido (HU-5 y corrección): 07:00–19:00. Se usan bloques de 1 hora,
// de 07:00–08:00 a 18:00–19:00 (12 bloques por laboratorio y por día).
const HORA_APERTURA = 7;
const BLOQUES_POR_DIA = 12;

const ETAPAS = [
  { duration: '20s', target: 10 },
  { duration: '40s', target: 10 },
  { duration: '10s', target: 0 },
];
const MAX_VUS = Math.max(...ETAPAS.map((e) => e.target));

const reservasConflicto = new Counter('reservas_conflicto');

export const options = {
  stages: ETAPAS,
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1000'],
    'http_req_duration{endpoint:login}': ['p(95)<1000'],
    'http_req_duration{endpoint:laboratorios}': ['p(95)<500'],
    'http_req_duration{endpoint:reservas}': ['p(95)<1000'],
    checks: ['rate>0.99'],
    reservas_conflicto: ['count==0'],
  },
};

function fechaEnDias(dias) {
  const fecha = new Date();
  fecha.setUTCHours(12, 0, 0, 0);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

function hora(h) {
  return `${String(h).padStart(2, '0')}:00`;
}

// Cada ejecución empieza en un día distinto (al menos 30 días en el futuro),
// para no chocar con reservas que dejó una ejecución anterior en la misma base.
export function setup() {
  const diaBase = 30 + (Math.floor(Date.now() / 1000) % 30000);
  return { diaBase };
}

// Cada iteración de cada VU recibe un número único. Con ese número se elige
// laboratorio, día y bloque, así ninguna reserva se traslapa con otra (sin 409).
function datosDeReserva(laboratorios, diaBase) {
  const n = __ITER * MAX_VUS + (__VU - 1);
  const laboratorio = laboratorios[n % laboratorios.length];
  const bloque = Math.floor(n / laboratorios.length) % BLOQUES_POR_DIA;
  const dia = diaBase + Math.floor(n / (laboratorios.length * BLOQUES_POR_DIA));

  return {
    laboratorioId: laboratorio.id,
    fecha: fechaEnDias(dia),
    horaInicio: hora(HORA_APERTURA + bloque),
    horaFin: hora(HORA_APERTURA + bloque + 1),
  };
}

export default function (datos) {
  const usuario = USUARIOS[(__VU - 1) % USUARIOS.length];
  const json = { 'Content-Type': 'application/json' };

  const login = http.post(`${BASE_URL}/api/auth/login`, JSON.stringify(usuario), {
    headers: json,
    tags: { endpoint: 'login' },
  });
  const token = login.status === 200 ? login.json('token') : null;
  if (!check(login, { 'login responde 200 con token': () => !!token })) {
    sleep(1);
    return;
  }
  const autorizado = { ...json, Authorization: `Bearer ${token}` };
  sleep(1);

  const respuestaLabs = http.get(`${BASE_URL}/api/laboratorios`, {
    headers: autorizado,
    tags: { endpoint: 'laboratorios' },
  });
  const lista = respuestaLabs.status === 200 ? respuestaLabs.json() : [];
  const habilitados = (Array.isArray(lista) ? lista : [])
    .filter((l) => l.estado === 'Habilitado')
    .sort((a, b) => a.id - b.id);
  if (!check(respuestaLabs, {
    'laboratorios responde 200': (r) => r.status === 200,
    'hay laboratorios habilitados': () => habilitados.length > 0,
  })) {
    sleep(1);
    return;
  }
  sleep(1);

  const reserva = datosDeReserva(habilitados, datos.diaBase);
  const respuestaReserva = http.post(`${BASE_URL}/api/reservas`, JSON.stringify(reserva), {
    headers: autorizado,
    tags: { endpoint: 'reservas' },
  });
  if (respuestaReserva.status === 409) {
    reservasConflicto.add(1);
  }
  check(respuestaReserva, {
    'reserva responde 201': (r) => r.status === 201,
    'reserva queda Activa': (r) => r.status === 201 && r.json('reserva.estado') === 'Activa',
  });
  sleep(1);
}
