const { query } = require('../config/db');
const AppError = require('../utils/AppError');
const { hashPassword, verifyPassword } = require('../utils/password');

const PROFILE_COLUMNS = `id, username, email, full_name, city, state, country,
                         role, last_login_at, created_at, updated_at`;

// API field name -> database column (fixed whitelist, never from user input)
const COLUMN_MAP = {
  fullName: 'full_name',
  email: 'email',
  city: 'city',
  state: 'state',
  country: 'country',
};

function toProfile(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    city: row.city,
    state: row.state,
    country: row.country,
    role: row.role,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getProfile(userId) {
  const result = await query(
    `SELECT ${PROFILE_COLUMNS} FROM users WHERE id = $1 AND is_active = TRUE`,
    [userId]
  );
  if (!result.rows[0]) throw new AppError('User not found', 404);
  return toProfile(result.rows[0]);
}

async function updateProfile(userId, changes) {
  const entries = Object.entries(changes);

  if (entries.length === 0) {
    throw new AppError('No valid fields to update', 400);
  }

  // Build "full_name = $1, city = $2, ..." — column names come ONLY from COLUMN_MAP,
  // values are ALWAYS parameters ($n). This is safe dynamic SQL.
  const setClauses = entries.map(([field], index) => `${COLUMN_MAP[field]} = $${index + 1}`);
  const values = entries.map(([, value]) => value);
  values.push(userId);

  try {
    const result = await query(
      `UPDATE users
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length} AND is_active = TRUE
       RETURNING ${PROFILE_COLUMNS}`,
      values
    );
    if (!result.rows[0]) throw new AppError('User not found', 404);
    return toProfile(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      throw new AppError('This email is already registered', 409, {
        email: 'This email is already taken',
      });
    }
    throw err;
  }
}

async function changePassword(userId, currentPassword, newPassword) {
  const result = await query(
    'SELECT password_hash FROM users WHERE id = $1 AND is_active = TRUE',
    [userId]
  );
  const row = result.rows[0];
  if (!row) throw new AppError('User not found', 404);

  const matches = await verifyPassword(currentPassword, row.password_hash);
  if (!matches) {
    // 400 (not 401): the user IS logged in, the submitted value is just wrong
    throw new AppError('Current password is incorrect', 400, {
      currentPassword: 'Current password is incorrect',
    });
  }

  const newHash = await hashPassword(newPassword);
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, userId]);
}

// Log out this user everywhere except the current browser
async function revokeOtherSessions(userId, currentSessionId) {
  const result = await query(
    `DELETE FROM user_sessions
     WHERE sid <> $1 AND sess->>'userId' = $2`,
    [currentSessionId, String(userId)]
  );
  return result.rowCount;
}

module.exports = { getProfile, updateProfile, changePassword, revokeOtherSessions };