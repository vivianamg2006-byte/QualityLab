// Reutiliza los helpers compartidos (../helpers.js) y la configuración de Playwright del proyecto.
import { test, expect } from '@playwright/test'
import { iniciarSesion, consultarDisponibilidad, fechaFutura } from '../helpers.js'

const LABORATORIO = 'Laboratorio de Redes'

// Esta prueba no crea reservas (el sistema debe rechazarlas), pero usa un rango de días propio
// (13000 a 15999 desde hoy) para no chocar con las otras pruebas.
const DIA_BASE = 13000 + (Math.floor(Date.now() / 1000) % 3000)

// Cada caso deja vacío UN campo obligatorio del formulario y completa el resto.
const casos = [
    { vacio: 'Fecha', completar: async (page) => page.getByLabel('Fecha', { exact: true }).fill('') },
    { vacio: 'Hora de inicio', completar: async (page) => page.getByLabel('Hora de inicio').selectOption('') },
    { vacio: 'Hora de finalización', completar: async (page) => page.getByLabel('Hora de finalización').selectOption('') },
]

test.describe('Tarea VII - HU-4 Escenario negativo: campos obligatorios', () => {
    for (const caso of casos) {
        test(`HU4-E2E-02 - No permite registrar la reserva con "${caso.vacio}" vacío`, async ({ page }, testInfo) => {
            // Arrange: usuario válido y formulario de reserva abierto desde la consulta de disponibilidad
            const fecha = fechaFutura(DIA_BASE)
            await iniciarSesion(page, 'juan')
            await consultarDisponibilidad(page, { laboratorio: LABORATORIO, fecha, horaInicio: '09:00', horaFin: '11:00' })
            await expect(page.getByText('Disponible', { exact: true })).toBeVisible()
            await page.getByRole('button', { name: 'Continuar con la reserva' }).click()

            // Act: completar el formulario dejando vacío solo el campo de este caso
            await page.getByLabel('Fecha', { exact: true }).fill(fecha)
            await page.getByLabel('Hora de inicio').selectOption('09:00')
            await page.getByLabel('Hora de finalización').selectOption('11:00')
            await caso.completar(page)
            await page.getByRole('button', { name: 'Registrar reserva' }).click()

            // Assert 1: el sistema muestra la validación (mensaje de la app o campo marcado como inválido)
            await expect(page.getByText('Todos los campos son obligatorios: fecha, hora de inicio y hora de finalización.')).toBeVisible()
            await testInfo.attach(`validacion-${caso.vacio}`, { body: await page.screenshot(), contentType: 'image/png' })

            // Assert 2: la reserva NO se registra
            await expect(page.getByText('Reserva confirmada')).toHaveCount(0)
        })
    }
})