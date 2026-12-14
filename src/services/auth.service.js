const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const AppError = require('../utils/AppError');

const SALT_ROUNDS = 12;

// Used when the user does not exist, so the response time is the same
// as for a wrong password (prevents "timing attacks" that reveal valid usernames)
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing-protection', SALT_ROUNDS);

// Never return password_hash to the client
function toPublicUser(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    lastLoginAt: row.last_login_at,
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
       RETURNING id, username, email, full_name, role, last_login_at, created_at`,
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

// Login with username OR email (both case-insensitive)
async function authenticate(identifier, password) {
  const result = await query(
    `SELECT id, username, email, full_name, role, is_active, password_hash, last_login_at, created_at
     FROM users
     WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)
     LIMIT 1`,
    [identifier]
  );
  const user = result.rows[0];

  // Always run bcrypt.compare (even if user is missing) -> same response time
  const passwordMatches = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);

  // Same generic message for "no such user" and "wrong password"
  if (!user || !passwordMatches) {
    throw new AppError('Invalid username or password', 401);
  }

  if (!user.is_active) {
    throw new AppError('Your account has been disabled. Please contact an administrator.', 403);
  }

  const updated = await query(
    `UPDATE users SET last_login_at = NOW()
     WHERE id = $1
     RETURNING id, username, email, full_name, role, last_login_at, created_at`,
    [user.id]
  );

  return toPublicUser(updated.rows[0]);
}

// Re-check the user on every request: deleted or disabled users lose access immediately
async function getActiveUserById(id) {
  const result = await query(
    `SELECT id, username, email, full_name, role, last_login_at, created_at
     FROM users
     WHERE id = $1 AND is_active = TRUE`,
    [id]
  );
  return result.rows[0] ? toPublicUser(result.rows[0]) : null;
}

module.exports = { registerUser, authenticate, getActiveUserById, toPublicUser };
