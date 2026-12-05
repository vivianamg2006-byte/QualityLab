const express = require('express');
const reservaController = require('../controllers/reservaController');

const router = express.Router();

/**
 * @swagger
 * /api/reservas:
 *   get:
 *     summary: Lista las reservas activas para el calendario
 *     description: >
 *       Devuelve las reservas activas de todos los usuarios, con el nombre del laboratorio,
 *       para que el calendario muestre los horarios ocupados. Requiere sesión.
 *       Las reservas canceladas no se incluyen porque ya no ocupan horario.
 *       Un Administrador puede cancelar cualquier reserva con PATCH /api/reservas/{id}/cancelar (HU8).
 *     tags: [Reservas]
 *     responses:
 *       200:
 *         description: Lista de reservas activas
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
 *                     example: "2026-11-20"
 *                   horaInicio:
 *                     type: string
 *                     example: "08:00"
 *                   horaFin:
 *                     type: string
 *                     example: "10:00"
 *                   estado:
 *                     type: string
 *                     example: Activa
 *                   responsable:
 *                     type: string
 *                     example: juan
 *       401:
 *         description: Sin sesión o token inválido/expirado
 *       500:
 *         description: Error al consultar las reservas en SQL Server
 */
router.get('/', reservaController.listarCalendario);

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

/**
 * @swagger
 * /api/reservas/{id}/cancelar:
 *   patch:
 *     summary: Cancela una reserva (HU8)
 *     description: >
 *       No elimina la reserva: cambia su estado a "Cancelada", por lo que deja de bloquear el horario.
 *       Puede cancelarla su responsable o un usuario con rol Administrador.
 *     tags: [Reservas]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Reserva cancelada correctamente
 *       400:
 *         description: Identificador de reserva inválido
 *       401:
 *         description: Sin sesión o token inválido/expirado
 *       403:
 *         description: El usuario no es el responsable de la reserva ni administrador
 *       404:
 *         description: Reserva no encontrada
 *       409:
 *         description: La reserva ya estaba cancelada
 */
router.patch('/:id/cancelar', reservaController.cancelar);

module.exports = router;
