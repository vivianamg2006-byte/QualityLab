const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');
const authRoutes = require('./routes/authRoutes');
const laboratorioRoutes = require('./routes/laboratorioRoutes');
const { requireAuth } = require('./middleware/authMiddleware');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use('/api/auth', authRoutes); // login NO requiere estar autenticado
app.use('/api/laboratorios', requireAuth, laboratorioRoutes); // requiere sesión

module.exports = app;