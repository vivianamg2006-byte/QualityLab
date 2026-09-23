const swaggerJsdoc = require('swagger-jsdoc');

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
        title: 'QualityLab API',
        version: '1.0.0',
        description:
            'API del Sistema Web de Reservas de Laboratorios (ISW-622) — HU1: Inicio de sesión',
        },
        servers: [
        {
            url: 'http://localhost:3000',
            description: 'Servidor local de desarrollo',
        },
        ],
    },
    apis: ['./src/routes/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;