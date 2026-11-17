// HU-1: Iniciar sesión. Persona 1.
import { test, expect } from '@playwright/test'
import { iniciarSesion, USUARIOS } from './helpers.js'

test.describe('HU-1 Iniciar sesión', () => {
  test('credenciales incorrectas muestran un error y no entran', async ({ page }) => {
    await page.goto('/')
    await page.locator('#correo').fill(USUARIOS.juan.correo)
    await page.locator('#contrasena').fill('clave-equivocada')
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()

    await expect(page.locator('#login-error')).toBeVisible()
    await expect(page.locator('button.logout-button')).toHaveCount(0)
  })

  test('credenciales correctas entran al Dashboard', async ({ page }) => {
    await iniciarSesion(page, 'juan')

    await expect(page.locator('h2.dashboard-welcome')).toContainText(/juan/i)
    await expect(page.locator('nav.main-nav')).toBeVisible()
  })

  test('cerrar sesión vuelve al login y no deja entrar sin sesión', async ({ page }) => {
    await iniciarSesion(page, 'juan')

    await page.locator('button.logout-button').click()
    await expect(page.locator('#correo')).toBeVisible()

    // Recargar la página no debe recuperar la sesión.
    await page.reload()
    await expect(page.locator('#correo')).toBeVisible()
    await expect(page.locator('button.logout-button')).toHaveCount(0)
  })
})
