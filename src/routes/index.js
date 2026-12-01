const { Router } = require('express');
const healthRoutes = require('./health.routes');

const router = Router();

// All API routes are mounted under /api (see app.js)
router.use('/health', healthRoutes);

module.exports = router;