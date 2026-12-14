const app = require('./src/app');
const { pool, checkConnection } = require('./src/config/db');

const PORT = process.env.PORT || 3000;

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
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer();
