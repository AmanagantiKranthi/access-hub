const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------
// 1. Load .env inside THIS process.
//    (node --test runs every test file in its own child process,
//     so --env-file on the parent command does not reach them.)
// ---------------------------------------------------------------------
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

// ---------------------------------------------------------------------
// 2. Force test settings BEFORE any app module is loaded.
//    Tests ALWAYS use the separate *_test database, never your real data.
// ---------------------------------------------------------------------
process.env.NODE_ENV = 'test';
process.env.POSTGRES_DB = process.env.POSTGRES_TEST_DB || 'accesshub_test';

const request = require('supertest');
const app = require('../src/app');
const { pool, query } = require('../src/config/db');
const { hashPassword } = require('../src/utils/password');

// Safety guard: never wipe a database that isn't clearly a test database
function assertTestDatabase() {
  if (!process.env.POSTGRES_DB.endsWith('_test')) {
    throw new Error(`Refusing to reset "${process.env.POSTGRES_DB}": tests must use a *_test database`);
  }
}

async function resetDatabase() {
  assertTestDatabase();
  await query('TRUNCATE user_sessions, users RESTART IDENTITY');
}

async function createUser({
  username,
  email = `${username}@test.com`,
  password = 'Passw0rd!',
  role = 'user',
  isActive = true,
  fullName = null,
}) {
  const passwordHash = await hashPassword(password);
  const result = await query(
    `INSERT INTO users (username, email, password_hash, role, is_active, full_name)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, username, email, role`,
    [username, email, passwordHash, role, isActive, fullName]
  );
  return { ...result.rows[0], password };
}

// A supertest "agent" keeps cookies between requests (like a real browser)
async function loginAgent(identifier, password) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ identifier, password });
  if (res.status !== 200) {
    throw new Error(`Login failed for ${identifier}: ${res.status} ${res.body.message}`);
  }
  return agent;
}

async function closeDatabase() {
  await pool.end();
}

module.exports = { app, request, query, resetDatabase, createUser, loginAgent, closeDatabase };
