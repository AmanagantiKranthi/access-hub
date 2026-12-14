const { checkConnection } = require('../config/db');

// Business logic: gather health information
async function getHealthStatus() {
  const dbTime = await checkConnection();
  return {
    status: 'ok',
    database: 'connected',
    dbTime,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

module.exports = { getHealthStatus };
