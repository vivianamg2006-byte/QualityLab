/* global process */
// Calendario de reservas: el Administrador ve las reservas reales y puede
// cancelarlas reutilizando el PATCH de HU-8 desde el calendario.
import { test, expect } from '@playwright/test'
import { iniciarSesion, consultarDisponibilidad, fechaFutura, USUARIOS } from './helpers.js'

const API_URL = process.env.VITE_API_URL || 'http://localhost:3000'
const LABORATORIO = 'Laboratorio de Redes'

// Días lejanos y propios de este archivo para no chocar con otros specs.
const DIA_BASE = 15000 + (Math.floor(Date.now() / 1000) % 2000)

async function prepararLaboratorio(request) {
  const login = await request.post(`${API_URL}/api/auth/login`, {
    data: { correo: USUARIOS.admin.correo, password: USUARIOS.admin.contrasena },
  })
  const { token } = await login.json()
  const headers = { Authorization: `Bearer ${token}` }
  const laboratorios = await (await request.get(`${API_URL}/api/laboratorios`, { headers })).json()
  const laboratorio = laboratorios.find((lab) => lab.nombre.includes(LABORATORIO))
  if (laboratorio.estado !== 'Habilitado') {
    await request.patch(`${API_URL}/api/laboratorios/${laboratorio.id}/estado`, {
      headers,
      data: { estado: 'Habilitado' },
    })
  }
}

async function crearReserva(page, fecha) {
  await iniciarSesion(page, 'juan')
  await consultarDisponibilidad(page, {
    laboratorio: LABORATORIO,
    fecha,
    horaInicio: '10:00',
    horaFin: '12:00',
  })
  await page.getByRole('button', { name: 'Continuar con la reserva' }).click()
  await page.getByRole('button', { name: 'Registrar reserva' }).click()
  await expect(page.getByText('Reserva confirmada')).toBeVisible()
}

async function irAlCalendario(page, fecha) {
  await page.locator('nav.main-nav').getByRole('button', { name: 'Calendario' }).click()
  await expect(page.getByRole('heading', { name: 'Calendario de reservas' })).toBeVisible()
  await page.getByLabel('Ir a una fecha').fill(fecha)
}

test.describe('Calendario de reservas (Administrador)', () => {
  test.beforeEach(async ({ request }) => {
    await prepararLaboratorio(request)
  })

  test('CAL-ADM-01 - El Administrador cancela una reserva desde el calendario y libera el horario', async ({ page }) => {
    const fecha = fechaFutura(DIA_BASE)

    // Arrange: Juan registra una reserva real en SQL Server
    await crearReserva(page, fecha)
    await page.locator('button.logout-button').click()

    // Act: el Administrador entra al calendario y ubica la reserva
    await iniciarSesion(page, 'admin')
    await irAlCalendario(page, fecha)

    const reserva = page
      .locator('li.calendario-reserva')
      .filter({ hasText: 'Responsable: juan' })
      .filter({ hasText: '10:00' })
      .first()
    await expect(reserva).toBeVisible()
    await expect(reserva).toContainText(LABORATORIO)

    // Act: cancela con confirmación (mismo PATCH de HU-8)
    await reserva.getByRole('button', { name: /Cancelar reserva de 10:00 a 12:00/ }).click()
    await expect(page.getByText(/¿Cancelar esta reserva de 10:00 a 12:00\?/)).toBeVisible()
    await page.getByRole('button', { name: 'Confirmar cancelación' }).click()

    // Assert: la reserva desaparece del calendario y se confirma la cancelación
    await expect(page.getByText('Reserva cancelada correctamente.')).toBeVisible()
    await expect(page.locator('li.calendario-reserva').filter({ hasText: '10:00' }).filter({ hasText: 'Responsable: juan' })).toHaveCount(0)

    // Assert: el horario vuelve a estar disponible para reservar
    await page.locator('button.logout-button').click()
    await iniciarSesion(page, 'juan')
    await consultarDisponibilidad(page, {
      laboratorio: LABORATORIO,
      fecha,
      horaInicio: '10:00',
      horaFin: '12:00',
    })
    await expect(page.getByText('Disponible', { exact: true })).toBeVisible()
  })
})
