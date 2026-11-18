// Pruebas E2E de mis reservas y cancelación (Persona 3): HU-7 y HU-8.
import { test, expect } from '@playwright/test'
import { iniciarSesion, consultarDisponibilidad, fechaFutura } from './helpers.js'

const LABORATORIO = 'Laboratorio de Redes'

// Días distintos y lejanos para no chocar con reservas.spec.js (que usa 200 a 5200).
const DIA_BASE = 6000 + (Math.floor(Date.now() / 1000) % 3000)

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

// Mis reservas muestra la fecha como "5 de julio de 2044", no como AAAA-MM-DD.
function fechaEnTexto(fecha) {
    const [anio, mes, dia] = fecha.split('-').map(Number)
    return `${dia} de ${MESES[mes - 1]} de ${anio}`
}

async function irAMisReservas(page) {
    await page.locator('nav.main-nav').getByRole('button', { name: 'Mis reservas' }).click()
    await expect(page.getByRole('heading', { name: 'Mis reservas' })).toBeVisible()
}

// Reserva de 10:00 a 12:00 como el usuario dado y deja la sesión abierta (mismo flujo que RES-01).
async function crearReserva(page, usuario, fecha) {
    await iniciarSesion(page, usuario)
    await consultarDisponibilidad(page, { laboratorio: LABORATORIO, fecha, horaInicio: '10:00', horaFin: '12:00' })
    await page.getByRole('button', { name: 'Continuar con la reserva' }).click()
    await page.getByRole('button', { name: 'Registrar reserva' }).click()
    await expect(page.getByText('Reserva confirmada')).toBeVisible()
}

// Cada reserva es un <li> de la lista; se identifica por el texto de su fecha.
function tarjetaDeReserva(page, fecha) {
    return page.locator('li').filter({ hasText: fechaEnTexto(fecha) })
}

test.describe('Mis reservas y cancelación', () => {
    test('MIS-01 - Un usuario solo ve sus propias reservas (HU-7)', async ({ page }) => {
        const fecha = fechaFutura(DIA_BASE)
        await crearReserva(page, 'juan', fecha)

        await irAMisReservas(page)
        await expect(page.getByText(fechaEnTexto(fecha))).toBeVisible()
        await page.locator('button.logout-button').click()

        await iniciarSesion(page, 'maria')
        await irAMisReservas(page)
        await expect(page.getByText(fechaEnTexto(fecha))).toHaveCount(0)
    })

    test('MIS-02 - Cancelar con confirmación libera el horario (HU-8)', async ({ page }) => {
        const fecha = fechaFutura(DIA_BASE + 1)
        await crearReserva(page, 'juan', fecha)

        await irAMisReservas(page)
        const reserva = tarjetaDeReserva(page, fecha)
        await expect(reserva.getByText('Activa', { exact: true })).toBeVisible()

        await reserva.getByRole('button', { name: 'Cancelar reserva' }).click()
        await expect(page.getByText('¿Cancelar esta reserva?')).toBeVisible()
        await page.getByRole('button', { name: 'Sí, cancelar reserva' }).click()
        await expect(reserva.getByText('Cancelada', { exact: true })).toBeVisible()

        await consultarDisponibilidad(page, { laboratorio: LABORATORIO, fecha, horaInicio: '10:00', horaFin: '12:00' })
        await expect(page.getByText('Disponible', { exact: true })).toBeVisible()
    })

    test('MIS-03 - Si no se confirma la cancelación, la reserva sigue Activa (HU-8)', async ({ page }) => {
        const fecha = fechaFutura(DIA_BASE + 2)
        await crearReserva(page, 'juan', fecha)

        await irAMisReservas(page)
        const reserva = tarjetaDeReserva(page, fecha)

        await reserva.getByRole('button', { name: 'Cancelar reserva' }).click()
        await expect(page.getByText('¿Cancelar esta reserva?')).toBeVisible()
        await page.getByRole('button', { name: 'Conservar reserva' }).click()
        await expect(page.getByText('¿Cancelar esta reserva?')).toBeHidden()
        await expect(reserva.getByText('Activa', { exact: true })).toBeVisible()
    })
})