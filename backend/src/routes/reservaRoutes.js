const express = require('express');
const reservaController = require('../controllers/reservaController');

const router = express.Router();

/**
 * @swagger
 * /api/reservas:
 *   post:
 *     summary: Registra una reserva de laboratorio (HU4)
 *     description: El responsable de la reserva es siempre el usuario autenticado (token JWT).
 *     tags: [Reservas]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [laboratorioId, fecha, horaInicio, horaFin]
 *             properties:
 *               laboratorioId:
 *                 type: integer
 *                 example: 1
 *               fecha:
 *                 type: string
 *                 example: "2026-10-20"
 *               horaInicio:
 *                 type: string
 *                 example: "08:00"
 *               horaFin:
 *                 type: string
 *                 example: "10:00"
 *     responses:
 *       201:
 *         description: Reserva registrada correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 mensaje:
 *                   type: string
 *                   example: Reserva registrada correctamente.
 *                 reserva:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                     laboratorioId:
 *                       type: integer
 *                     laboratorio:
 *                       type: string
 *                     fecha:
 *                       type: string
 *                     horaInicio:
 *                       type: string
 *                     horaFin:
 *                       type: string
 *                     estado:
 *                       type: string
 *                       example: Activa
 *                     responsable:
 *                       type: string
 *                       example: juan
 *       400:
 *         description: Campos vacíos, formato inválido, hora final no posterior a la inicial o laboratorio fuera de servicio
 *       401:
 *         description: Sin sesión o token inválido/expirado
 *       404:
 *         description: Laboratorio no encontrado
 *       409:
 *         description: El laboratorio ya tiene una reserva activa que se traslapa con ese horario (HU6)
 */
router.post('/', reservaController.registrar);

/**
 * @swagger
 * /api/reservas/mis-reservas:
 *   get:
 *     summary: Lista las reservas del usuario autenticado (HU7)
 *     description: >
 *       Devuelve únicamente las reservas cuyo responsable es el usuario del token JWT,
 *       tanto activas como canceladas, ordenadas por fecha y hora de inicio.
 *     tags: [Reservas]
 *     responses:
 *       200:
 *         description: Lista de reservas del usuario (vacía si no tiene reservas)
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: integer
 *                   laboratorioId:
 *                     type: integer
 *                   laboratorio:
 *                     type: string
 *                     example: Laboratorio de Redes
 *                   fecha:
 *                     type: string
 *                     example: "2026-10-20"
 *                   horaInicio:
 *                     type: string
 *                     example: "08:00"
 *                   horaFin:
 *                     type: string
 *                     example: "10:00"
 *                   estado:
 *                     type: string
 *                     enum: [Activa, Cancelada]
 *                   responsable:
 *                     type: string
 *                     example: juan
 *       401:
 *         description: Sin sesión o token inválido/expirado
 */
router.get('/mis-reservas', reservaController.listarMisReservas);

module.exports = router;
