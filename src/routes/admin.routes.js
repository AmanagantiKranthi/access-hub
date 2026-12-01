const { Router } = require('express');
const { getStats } = require('../controllers/admin.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = Router();

// Every route in this file: logged in AND admin
router.use(requireAuth, requireRole('admin'));

router.get('/stats', getStats); // GET /api/admin/stats

module.exports = router;