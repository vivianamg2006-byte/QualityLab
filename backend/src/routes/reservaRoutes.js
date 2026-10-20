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

module.exports = router;
