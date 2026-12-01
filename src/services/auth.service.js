const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const AppError = require('../utils/AppError');

const SALT_ROUNDS = 12;

// Never return password_hash to the client
function toPublicUser(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    createdAt: row.created_at,
  };
}

async function registerUser({ username, email, password, fullName }) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    // role is NOT taken from the request: new users are always 'user' (DB default)
    const result = await query(
      `INSERT INTO users (username, email, password_hash, full_name)
       VALUES ($1, $2, $3, $4)
       RETURNING id, username, email, full_name, role, created_at`,
      [username, email, passwordHash, fullName]
    );
    return toPublicUser(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      const field = err.constraint === 'users_email_lower_uq' ? 'email' : 'username';
      throw new AppError(`This ${field} is already registered`, 409, {
        [field]: `This ${field} is already taken`,
      });
    }
    throw err;
  }
}

module.exports = { registerUser, toPublicUser };