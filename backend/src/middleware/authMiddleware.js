    const authService = require('../services/authService');

    // RNF1 - Criterio: "Ninguna funcionalidad protegida debe ser accesible
    // sin una sesión autenticada válida."
    function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ mensaje: 'Debe iniciar sesión para acceder a este recurso.' });
    }

    const token = authHeader.split(' ')[1];
    const { valido, datos } = authService.verificarToken(token);

    if (!valido) {
        return res.status(401).json({ mensaje: 'Sesión inválida o expirada. Inicie sesión nuevamente.' });
    }

    req.usuario = datos; // { id, usuario, rol }
    next();
    }

    // RNF1 - Criterio: "El sistema debe distinguir permisos según el rol."
    function requireRole(...rolesPermitidos) {
    return (req, res, next) => {
        if (!req.usuario || !rolesPermitidos.includes(req.usuario.rol)) {
        return res.status(403).json({ mensaje: 'No tiene permisos para realizar esta acción.' });
        }
        next();
    };
    }

    module.exports = {
    requireAuth,
    requireRole,
    };