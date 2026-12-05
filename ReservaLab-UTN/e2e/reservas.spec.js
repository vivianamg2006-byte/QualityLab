// Pruebas E2E de reservas y horario (Persona 2): HU-3, HU-4, HU-5 y HU-6.
import { test, expect } from '@playwright/test'
import { iniciarSesion, consultarDisponibilidad, fechaFutura } from './helpers.js'

const LABORATORIO = 'Laboratorio de Redes'

// Cada ejecución usa días distintos y lejanos, para no chocar con reservas de
// ejecuciones anteriores ni con las fechas de los otros archivos de pruebas.
const DIA_BASE = 200 + (Math.floor(Date.now() / 1000) % 5000)

// Abre el formulario de disponibilidad sin consultar (para revisar los selectores y las validaciones).
async function seleccionarLaboratorio(page) {
  await page.locator('nav.main-nav').getByRole('button', { name: 'Laboratorios' }).click()
  await page.getByRole('button', { name: `Seleccionar ${LABORATORIO}` }).click()
}

test.describe('Reservas y horario', () => {
  test('RES-01 - Consultar disponibilidad y registrar una reserva (HU-3, HU-4)', async ({ page }) => {
    const fecha = fechaFutura(DIA_BASE)
    await iniciarSesion(page, 'juan')

    await consultarDisponibilidad(page, { laboratorio: LABORATORIO, fecha, horaInicio: '10:00', horaFin: '12:00' })
    await expect(page.getByText('Disponible', { exact: true })).toBeVisible()
    await expect(page.getByText(`El laboratorio está libre el ${fecha} de 10:00 a 12:00.`)).toBeVisible()

    await page.getByRole('button', { name: 'Continuar con la reserva' }).click()
    await expect(page.getByLabel('Responsable')).toHaveValue('juan')
    await expect(page.getByLabel('Hora de inicio')).toHaveValue('10:00')
    await expect(page.getByLabel('Hora de finalización')).toHaveValue('12:00')
    await page.getByRole('button', { name: 'Registrar reserva' }).click()

    await expect(page.getByText('Reserva confirmada')).toBeVisible()
    await expect(page.getByText(`${LABORATORIO} — ${fecha} de 10:00 a 12:00.`)).toBeVisible()
  })

  test('RES-02 - Los selectores solo ofrecen horas de 07:00 a 19:00 (HU-5)', async ({ page }) => {
    await iniciarSesion(page, 'juan')
    await seleccionarLaboratorio(page)

    const inicio = page.getByLabel('Hora inicial').locator('option:not([value=""])')
    const fin = page.getByLabel('Hora final').locator('option:not([value=""])')

    await expect(inicio).toHaveCount(24)
    await expect(inicio.first()).toHaveText('07:00')
    await expect(inicio.last()).toHaveText('18:30')
    await expect(fin).toHaveCount(24)
    await expect(fin.first()).toHaveText('07:30')
    await expect(fin.last()).toHaveText('19:00')
    await expect(page.locator('option[value="06:30"], option[value="19:30"]')).toHaveCount(0)
  })

  test('RES-03 - Una hora final menor o igual a la inicial se rechaza (HU-5)', async ({ page }) => {
    await iniciarSesion(page, 'juan')
    await seleccionarLaboratorio(page)

    await page.getByLabel('Fecha').fill(fechaFutura(DIA_BASE + 2))
    await page.getByLabel('Hora inicial').selectOption('15:00')
    await page.getByLabel('Hora final').selectOption('14:00')
    await page.getByRole('button', { name: 'Consultar disponibilidad' }).click()

    await expect(page.getByRole('alert')).toHaveText('La hora final debe ser mayor que la hora inicial.')
    await expect(page.getByRole('button', { name: 'Continuar con la reserva' })).toHaveCount(0)
  })

  test('RES-04 - Una reserva de más de 4 horas se rechaza (HU-5)', async ({ page }) => {
    await iniciarSesion(page, 'juan')
    await consultarDisponibilidad(page, { laboratorio: LABORATORIO, fecha: fechaFutura(DIA_BASE + 2), horaInicio: '08:00', horaFin: '10:00' })
    await page.getByRole('button', { name: 'Continuar con la reserva' }).click()

    await page.getByLabel('Hora de finalización').selectOption('13:00')
    await page.getByRole('button', { name: 'Registrar reserva' }).click()

    await expect(page.getByRole('alert')).toHaveText('Una reserva no puede superar la duración máxima de 4 horas.')
    await expect(page.getByText('Reserva confirmada')).toHaveCount(0)
  })

  test('RES-06 - Una consulta de disponibilidad de más de 4 horas se rechaza (HU-5)', async ({ page }) => {
    await iniciarSesion(page, 'juan')
    await seleccionarLaboratorio(page)

    await page.getByLabel('Fecha').fill(fechaFutura(DIA_BASE + 3))
    await page.getByLabel('Hora inicial').selectOption('08:00')
    await page.getByLabel('Hora final').selectOption('12:30')
    await page.getByRole('button', { name: 'Consultar disponibilidad' }).click()

    await expect(page.getByRole('alert')).toHaveText('Una reserva no puede superar la duración máxima de 4 horas.')
    await expect(page.getByRole('button', { name: 'Continuar con la reserva' })).toHaveCount(0)
    await expect(page.getByText('Disponible', { exact: true })).toHaveCount(0)
  })

  test('RES-05 - Un horario ocupado sale No disponible para otro usuario (HU-6)', async ({ page }) => {
    const fecha = fechaFutura(DIA_BASE + 1)
    await iniciarSesion(page, 'juan')
    await consultarDisponibilidad(page, { laboratorio: LABORATORIO, fecha, horaInicio: '14:00', horaFin: '16:00' })
    await page.getByRole('button', { name: 'Continuar con la reserva' }).click()
    await page.getByRole('button', { name: 'Registrar reserva' }).click()
    await expect(page.getByText('Reserva confirmada')).toBeVisible()
    await page.locator('button.logout-button').click()

    await iniciarSesion(page, 'maria')
    await consultarDisponibilidad(page, { laboratorio: LABORATORIO, fecha, horaInicio: '15:00', horaFin: '17:00' })

    await expect(page.getByText('No disponible', { exact: true })).toBeVisible()
    await expect(page.getByText(`El laboratorio ya tiene una reserva el ${fecha}`)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Continuar con la reserva' })).toHaveCount(0)
  })
})
