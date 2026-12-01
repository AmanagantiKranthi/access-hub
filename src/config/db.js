const { Pool } = require('pg');

// 1. Fail fast if any required environment variable is missing
const requiredVars = ['DB_HOST', 'DB_PORT', 'POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB'];
const missing = requiredVars.filter((name) => !process.env[name]);

if (missing.length > 0) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
}

// 2. Create ONE shared connection pool for the whole application
const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  max: 10,                        // maximum open connections
  idleTimeoutMillis: 30000,       // close idle connections after 30s
  connectionTimeoutMillis: 5000,  // give up connecting after 5s
});

// 3. Log unexpected errors on idle connections (prevents a crash)
pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

// 4. Helper: run a parameterized query
function query(text, params) {
  return pool.query(text, params);
}

// 5. Helper: verify the database is reachable
async function checkConnection() {
  const result = await pool.query('SELECT NOW() AS now');
  return result.rows[0].now;
}

module.exports = { pool, query, checkConnection };