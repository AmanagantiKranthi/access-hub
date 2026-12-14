const AppError = require('../utils/AppError');
const healthService = require('../services/health.service');

// Controller: handle HTTP request/response only
async function getHealth(req, res) {
  try {
    const health = await healthService.getHealthStatus();
    res.json(health);
  } catch (err) {
    console.error('Health check failed:', err.message);
    throw new AppError('Database unavailable', 503);
  }
}

module.exports = { getHealth };
