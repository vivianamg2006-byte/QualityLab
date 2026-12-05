// Navegación del Dashboard: la sección activa debe conservarse al refrescar.
import { test, expect } from '@playwright/test'
import { iniciarSesion } from './helpers.js'

const SECCIONES = [
  { boton: 'Inicio', contenido: 'section.dashboard-hero' },
  { boton: 'Laboratorios', contenido: 'section#laboratorios' },
  { boton: 'Calendario', contenido: 'h2#calendario-titulo' },
  { boton: 'Mis reservas', contenido: 'h2#mis-reservas-titulo' },
  { boton: 'Estado de laboratorios', contenido: 'h2#estado-labs-titulo' },
]

test.describe('Persistencia de la sección activa', () => {
  test('NAV-01 - al refrescar se mantiene la sección en la que estaba', async ({ page }) => {
    await iniciarSesion(page, 'admin')

    for (const { boton, contenido } of SECCIONES) {
      const botonNav = page
        .locator('nav.main-nav')
        .getByRole('button', { name: boton, exact: true })

      await botonNav.click()
      await expect(page.locator(contenido)).toBeVisible()

      await page.reload()

      await expect(page.locator(contenido)).toBeVisible()
      await expect(botonNav).toHaveAttribute('aria-current', 'page')
    }
  })

  test('NAV-02 - un usuario común no restaura la sección de administrador', async ({ page }) => {
    await iniciarSesion(page, 'juan')

    await page.evaluate(() => {
      sessionStorage.setItem('qualitylab_seccion', 'estado-laboratorios')
    })
    await page.reload()

    await expect(page.locator('section.dashboard-hero')).toBeVisible()
    await expect(
      page.locator('nav.main-nav').getByRole('button', { name: 'Estado de laboratorios' })
    ).toHaveCount(0)
  })
})
