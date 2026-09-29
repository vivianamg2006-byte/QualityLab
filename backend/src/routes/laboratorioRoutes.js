const express = require('express');
const laboratorioController = require('../controllers/laboratorioController');

const router = express.Router();

/**
 * @swagger
 * /api/laboratorios:
 *   get:
 *     summary: Lista los laboratorios registrados (HU2)
 *     tags: [Laboratorios]
 *     parameters:
 *       - in: query
 *         name: estado
 *         schema:
 *           type: string
 *           enum: [Habilitado, Fuera de servicio]
 *         description: Filtra por estado del laboratorio
 *       - in: query
 *         name: ubicacion
 *         schema:
 *           type: string
 *         description: Filtra por texto contenido en la ubicación
 *     responses:
 *       200:
 *         description: Lista de laboratorios
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: integer
 *                     example: 1
 *                   nombre:
 *                     type: string
 *                     example: Laboratorio de Redes
 *                   ubicacion:
 *                     type: string
 *                     example: Edificio A, piso 1
 *                   capacidad:
 *                     type: integer
 *                     example: 20
 *                   estado:
 *                     type: string
 *                     example: Habilitado
 */
router.get('/', laboratorioController.listar);

/**
 * @swagger
 * /api/laboratorios/{id}/disponibilidad:
 *   get:
 *     summary: Consulta la disponibilidad de un laboratorio en una fecha y horario (HU3)
 *     tags: [Laboratorios]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *       - in: query
 *         name: fecha
 *         required: true
 *         schema:
 *           type: string
 *         example: "2026-10-01"
 *       - in: query
 *         name: horaInicio
 *         required: true
 *         schema:
 *           type: string
 *         example: "08:00"
 *       - in: query
 *         name: horaFin
 *         required: true
 *         schema:
 *           type: string
 *         example: "10:00"
 *     responses:
 *       200:
 *         description: Resultado de la consulta de disponibilidad
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 disponible:
 *                   type: boolean
 *                   example: true
 *                 laboratorio:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                     nombre:
 *                       type: string
 *                 fecha:
 *                   type: string
 *                 horaInicio:
 *                   type: string
 *                 horaFin:
 *                   type: string
 *       400:
 *         description: Datos inválidos (horario incorrecto o laboratorio no encontrado)
 */
router.get('/:id/disponibilidad', laboratorioController.consultarDisponibilidad);

module.exports = router;