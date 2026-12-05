/* global process */
// HU-9: el Administrador cambia el estado de un laboratorio y ese estado se
// refleja en la disponibilidad y en la lista de laboratorios.
import { test, expect } from '@playwright/test'
import { iniciarSesion, consultarDisponibilidad, fechaFutura, USUARIOS } from './helpers.js'

const API_URL = process.env.VITE_API_URL || 'http://localhost:3000'
const LABORATORIO = 'Laboratorio de Redes'

// Días lejanos y propios de este archivo para no chocar con otros specs.
const DIA_BASE = 12000 + (Math.floor(Date.now() / 1000) % 2000)

async function cambiarEstadoPorApi(request, nombreLaboratorio, estado) {
  const login = await request.post(`${API_URL}/api/auth/login`, {
    data: { correo: USUARIOS.admin.correo, password: USUARIOS.admin.contrasena },
  })
  const { token } = await login.json()
  const headers = { Authorization: `Bearer ${token}` }
  const laboratorios = await (await request.get(`${API_URL}/api/laboratorios`, { headers })).json()
  const laboratorio = laboratorios.find((lab) => lab.nombre.includes(nombreLaboratorio))
  await request.patch(`${API_URL}/api/laboratorios/${laboratorio.id}/estado`, {
    headers,
    data: { estado },
  })
}

async function irAEstadoLaboratorios(page) {
  await page.locator('nav.main-nav').getByRole('button', { name: 'Estado de laboratorios' }).click()
  await expect(page.getByRole('heading', { name: 'Estado de laboratorios' })).toBeVisible()
}

function filaLaboratorio(page, nombre) {
  return page
    .locator('section[aria-labelledby="estado-labs-titulo"] ul.labs-lista > li.labs-item')
    .filter({ hasText: nombre })
}

test.describe('HU-9 Estado de laboratorios (Administrador)', () => {
  // La prueba cambia el estado real en SQL Server; se restaura al terminar
  // aunque la prueba falle, para no afectar a los demás specs.
  test.afterEach(async ({ request }) => {
    await cambiarEstadoPorApi(request, LABORATORIO, 'Habilitado')
  })

  test('ADM-EST-01 - Fuera de servicio impide reservar y Habilitado vuelve a permitirlo', async ({ page }) => {
    const fecha = fechaFutura(DIA_BASE)

    // Arrange: el Administrador deja el laboratorio habilitado desde la interfaz
    await iniciarSesion(page, 'admin')
    await irAEstadoLaboratorios(page)

    const fila = filaLaboratorio(page, LABORATORIO)
    if ((await fila.locator('.labs-estado').textContent()) !== 'Habilitado') {
      await fila.getByRole('button', { name: /Habilitar laboratorio/ }).click()
    }
    await expect(fila.locator('.labs-estado')).toHaveText('Habilitado')

    // Act: lo pone fuera de servicio
    await fila.getByRole('button', { name: /Poner fuera de servicio/ }).click()

    // Assert: la fila y el mensaje confirman el cambio
    await expect(fila.locator('.labs-estado')).toHaveText('Fuera de servicio')
    await expect(page.getByText('Laboratorio marcado como fuera de servicio.')).toBeVisible()

    // Assert: el listado de laboratorios refresca el estado al volver a él
    await page.locator('nav.main-nav').getByRole('button', { name: 'Laboratorios', exact: true }).click()
    const filaListado = page
      .locator('section#laboratorios ul.labs-lista > li.labs-item')
      .filter({ hasText: LABORATORIO })
    await expect(filaListado.locator('.labs-estado')).toHaveText('Fuera de servicio')

    // Assert: el cambio se conserva al volver a la sección administrativa
    await irAEstadoLaboratorios(page)
    await expect(filaLaboratorio(page, LABORATORIO).locator('.labs-estado')).toHaveText('Fuera de servicio')

    // Assert: el laboratorio ya no se puede reservar
    await page.locator('button.logout-button').click()
    await iniciarSesion(page, 'juan')
    await consultarDisponibilidad(page, {
      laboratorio: LABORATORIO,
      fecha,
      horaInicio: '08:00',
      horaFin: '10:00',
    })
    await expect(page.getByText('No disponible', { exact: true })).toBeVisible()
    await expect(
      page.getByText('El laboratorio está fuera de servicio, por lo que no se puede reservar.')
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Continuar con la reserva' })).toHaveCount(0)

    // Act: el Administrador lo vuelve a habilitar
    await page.locator('button.logout-button').click()
    await iniciarSesion(page, 'admin')
    await irAEstadoLaboratorios(page)
    await filaLaboratorio(page, LABORATORIO).getByRole('button', { name: /Habilitar laboratorio/ }).click()

    // Assert: queda habilitado y el horario vuelve a estar disponible
    await expect(filaLaboratorio(page, LABORATORIO).locator('.labs-estado')).toHaveText('Habilitado')
    await consultarDisponibilidad(page, {
      laboratorio: LABORATORIO,
      fecha,
      horaInicio: '08:00',
      horaFin: '10:00',
    })
    await expect(page.getByText('Disponible', { exact: true })).toBeVisible()
  })
})
