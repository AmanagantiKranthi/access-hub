const adminService = require('../services/admin.service');

// GET /api/admin/stats
async function getStats(req, res) {
  const stats = await adminService.getStats();
  res.json({ status: 'success', stats });
}

module.exports = { getStats };
