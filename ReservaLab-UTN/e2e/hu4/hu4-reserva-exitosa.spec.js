// Reutiliza los helpers compartidos (../helpers.js) y la configuración de Playwright del proyecto.
import { test, expect } from '@playwright/test'
import { iniciarSesion, consultarDisponibilidad, fechaFutura } from '../helpers.js'

const LABORATORIO = 'Laboratorio de Redes'

// Fecha futura lejana derivada del reloj: cada ejecución usa un día distinto, así la prueba es
// repetible sin limpiar la base de datos. Rango propio (10000 a 12999 días desde hoy) para no
// chocar con reservas.spec.js (200 a 5199) ni con mis-reservas.spec.js (6000 a 8999).
const DIA_BASE = 10000 + (Math.floor(Date.now() / 1000) % 3000)

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

// "Mis reservas" muestra la fecha como "5 de julio de 2044", no como AAAA-MM-DD.
function fechaEnTexto(fecha) {
  const [anio, mes, dia] = fecha.split('-').map(Number)
  return `${dia} de ${MESES[mes - 1]} de ${anio}`
}

test.describe('Tarea VII - HU-4 Registrar una reserva', () => {
  test('HU4-E2E-01 - Reserva exitosa: del inicio de sesión a la confirmación y "Mis reservas"', async ({ page }, testInfo) => {
    // Arrange: usuario de pruebas válido y una fecha futura libre
    const fecha = fechaFutura(DIA_BASE)
    await iniciarSesion(page, 'juan')

    // Act 1: entrar a Laboratorios, seleccionar un laboratorio y consultar su disponibilidad
    await consultarDisponibilidad(page, { laboratorio: LABORATORIO, fecha, horaInicio: '09:00', horaFin: '11:00' })
    await expect(page.getByText('Disponible', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Continuar con la reserva' }).click()

    // Act 2: completar los campos obligatorios del formulario (laboratorio y responsable son de solo lectura)
    await expect(page.getByLabel('Laboratorio', { exact: true })).toHaveValue(LABORATORIO)
    await expect(page.getByLabel('Responsable')).toHaveValue('juan')
    await page.getByLabel('Fecha', { exact: true }).fill(fecha)
    await page.getByLabel('Hora de inicio').selectOption('09:00')
    await page.getByLabel('Hora de finalización').selectOption('11:00')
    await page.getByRole('button', { name: 'Registrar reserva' }).click()

    // Assert 1: mensaje de éxito con los datos de la reserva
    await expect(page.getByText('Reserva confirmada')).toBeVisible()
    await expect(page.getByText(`${LABORATORIO} — ${fecha} de 09:00 a 11:00.`)).toBeVisible()
    await expect(page.getByText(/Responsable: juan\. Número de reserva: \d+\./)).toBeVisible()
    await testInfo.attach('confirmacion-de-reserva', { body: await page.screenshot(), contentType: 'image/png' })

    // Assert 2: la reserva aparece en "Mis reservas" con estado Activa
    await page.locator('nav.main-nav').getByRole('button', { name: 'Mis reservas' }).click()
    await expect(page.getByRole('heading', { name: 'Mis reservas' })).toBeVisible()
    const reserva = page.locator('li').filter({ hasText: fechaEnTexto(fecha) })
    await expect(reserva).toContainText(LABORATORIO)
    await expect(reserva).toContainText('de 09:00 a 11:00')
    await expect(reserva.getByText('Activa', { exact: true })).toBeVisible()
    await testInfo.attach('mis-reservas', { body: await page.screenshot(), contentType: 'image/png' })
  })
})
