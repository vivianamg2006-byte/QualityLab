// HU-2: Consultar laboratorios. Persona 1.
import { test, expect } from '@playwright/test'
import { iniciarSesion } from './helpers.js'

test.describe('HU-2 Laboratorios', () => {
  test.beforeEach(async ({ page }) => {
    await iniciarSesion(page, 'juan')
    await page.locator('nav.main-nav').getByRole('button', { name: 'Laboratorios' }).click()
    await expect(page.locator('h2#labs-titulo')).toBeVisible()
  })

  test('muestra la lista de laboratorios con nombre y estado', async ({ page }) => {
    const items = page.locator('ul.labs-lista > li.labs-item')
    await expect(items.first()).toBeVisible()
    expect(await items.count()).toBeGreaterThanOrEqual(3)

    await expect(page.locator('h3.labs-item-nombre', { hasText: 'Redes' }).first()).toBeVisible()
    await expect(items.first().locator('.labs-estado')).toBeVisible()
  })

  test('filtra por estado "Habilitado"', async ({ page }) => {
    await page.getByLabel('Estado').selectOption('Habilitado')
    await page.getByRole('button', { name: 'Filtrar' }).click()

    const estados = page.locator('ul.labs-lista .labs-estado')
    await expect(estados.first()).toBeVisible()
    for (const texto of await estados.allTextContents()) {
      expect(texto).toContain('Habilitado')
    }
    await expect(page.locator('h3.labs-item-nombre', { hasText: 'Hardware' })).toHaveCount(0)
  })

  test('filtra por estado "Fuera de servicio"', async ({ page }) => {
    await page.getByLabel('Estado').selectOption('Fuera de servicio')
    await page.getByRole('button', { name: 'Filtrar' }).click()

    const estados = page.locator('ul.labs-lista .labs-estado')
    await expect(estados.first()).toBeVisible()
    for (const texto of await estados.allTextContents()) {
      expect(texto).toContain('Fuera de servicio')
    }
    await expect(page.locator('h3.labs-item-nombre', { hasText: 'Hardware' })).toBeVisible()
  })
})
