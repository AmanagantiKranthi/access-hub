const path = require('path');
const express = require('express');
const { pool, checkConnection } = require('./src/config/db');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from the "public" folder
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------------
// Health check: app + database
// ---------------------------------------------------------------------
app.get('/api/health', async (req, res) => {
  try {
    const dbTime = await checkConnection();
    res.json({
      status: 'ok',
      database: 'connected',
      dbTime,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Health check failed:', err.message);
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
});

// ---------------------------------------------------------------------
// Start server only after the database is reachable
// ---------------------------------------------------------------------
async function startServer() {
  try {
    const dbTime = await checkConnection();
    console.log(`Connected to PostgreSQL (server time: ${dbTime.toISOString()})`);
  } catch (err) {
    console.error('Could not connect to PostgreSQL:', err.message);
    console.error('Is the database running? Try: npm run db:up');
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT} (${process.env.NODE_ENV || 'development'})`);
  });

  // Graceful shutdown: stop accepting requests, then close DB pool
  const shutdown = (signal) => {
    console.log(`\n${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await pool.end();
      console.log('HTTP server and PostgreSQL pool closed. Bye!');
      process.exit(0);
    });
    // Force exit if something hangs for more than 10 seconds
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', shutdown);   // Ctrl + C
  process.on('SIGTERM', shutdown);  // Docker stop / --watch restart
}

startServer();