import exec from 'k6/execution';
import reserva, { options as base, setup } from './reserva.js';

export { setup };

export const options = {
  ...base,
  stages: [
    { duration: '6s', target: 10 },
    { duration: '18s', target: 10 },
    { duration: '6s', target: 25 },
    { duration: '18s', target: 25 },
    { duration: '6s', target: 50 },
    { duration: '18s', target: 50 },
    { duration: '6s', target: 100 },
    { duration: '18s', target: 100 },
    { duration: '6s', target: 200 },
    { duration: '18s', target: 200 },
    { duration: '8s', target: 0 },
  ],
};

export default function (datos) {
  // Permite identificar las mesetas por la hora de cada petición en la salida JSON.
  exec.vu.metrics.tags.inicio_escenario = String(exec.scenario.startTime);
  reserva(datos);
}
