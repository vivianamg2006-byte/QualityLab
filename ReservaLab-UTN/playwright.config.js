/* global process */
// Configuración de Playwright (pruebas E2E de QualityLab).
// Requisitos antes de correr: SQL Server + backend encendidos (http://localhost:3000).
// El frontend lo levanta Playwright solo (webServer), conectado al backend real.
import { defineConfig, devices } from '@playwright/test'

const PUERTO_FRONT = 5173
const URL_FRONT = `http://localhost:${PUERTO_FRONT}`
const enCI = !!process.env.CI

export default defineConfig({
  testDir: './e2e',
  // Las pruebas comparten la misma base de datos: se ejecutan una a la vez.
  workers: 1,
  fullyParallel: false,
  retries: enCI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: URL_FRONT,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'es-CR',
  }, 

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run dev -- --port ${PUERTO_FRONT} --strictPort`,
    url: URL_FRONT,
    reuseExistingServer: !enCI,
    timeout: 60_000,
    env: {
      VITE_USAR_MOCK: 'false',
      VITE_API_URL: process.env.VITE_API_URL || 'http://localhost:3000',
    },
  },
})
