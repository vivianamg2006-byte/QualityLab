// Funciones compartidas por todas las pruebas E2E. Las crea la Persona 1; las demás solo las importan:
//   import { iniciarSesion, consultarDisponibilidad, fechaFutura } from './helpers.js'
import { expect } from '@playwright/test'

export const USUARIOS = {
  juan: { correo: 'juan@utn.ac.cr', contrasena: 'juan1234' },
  maria: { correo: 'maria@utn.ac.cr', contrasena: 'maria1234' },
  admin: { correo: 'admin@utn.ac.cr', contrasena: 'admin1234' },
}

// Fecha futura en formato AAAA-MM-DD (el backend rechaza fechas pasadas).
// "dias" es cuántos días desde hoy; distintas pruebas pueden usar distintos valores para no chocar.
export function fechaFutura(dias = 30) {
  const fecha = new Date()
  fecha.setUTCHours(12, 0, 0, 0)
  fecha.setUTCDate(fecha.getUTCDate() + dias)
  return fecha.toISOString().slice(0, 10)
}

// Entra a la aplicación con un usuario. "usuario" puede ser 'juan', 'maria', 'admin'
// o un objeto { correo, contrasena }. Termina cuando se ve el Dashboard.
export async function iniciarSesion(page, usuario = 'juan') {
  const { correo, contrasena } = typeof usuario === 'string' ? USUARIOS[usuario] : usuario
  await page.goto('/')
  await page.locator('#correo').fill(correo)
  await page.locator('#contrasena').fill(contrasena)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page.locator('button.logout-button')).toBeVisible()
}

// Va a Laboratorios, selecciona uno por nombre y consulta su disponibilidad.
// Deja la pantalla mostrando el resultado ("Disponible" / "No disponible").
export async function consultarDisponibilidad(page, { laboratorio, fecha, horaInicio, horaFin }) {
  await page.locator('nav.main-nav').getByRole('button', { name: 'Laboratorios', exact: true }).click()
  await page.getByRole('button', { name: `Seleccionar ${laboratorio}` }).click()
  await page.getByLabel('Fecha').fill(fecha)
  await page.getByLabel('Hora inicial').selectOption(horaInicio)
  await page.getByLabel('Hora final').selectOption(horaFin)
  await page.getByRole('button', { name: 'Consultar disponibilidad' }).click()
  await expect(page.getByRole('status')).toBeVisible()
}
