const { pool, query } = require('../config/db');
const AppError = require('../utils/AppError');
const { hashPassword } = require('../utils/password');

const USER_COLUMNS = `id, username, email, full_name, city, state, country,
                      role, is_active, last_login_at, created_at, updated_at`;

// API field -> DB column (fixed whitelists; never built from user input)
const COLUMN_MAP = {
  fullName: 'full_name',
  email: 'email',
  city: 'city',
  state: 'state',
  country: 'country',
  role: 'role',
  isActive: 'is_active',
};

const SORT_COLUMNS = {
  id: 'id',
  username: 'username',
  email: 'email',
  role: 'role',
  createdAt: 'created_at',
  lastLoginAt: 'last_login_at',
};

function toAdminUser(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    city: row.city,
    state: row.state,
    country: row.country,
    role: row.role,
    isActive: row.is_active,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toDuplicateError(err) {
  if (err.code === '23505') {
    const field = err.constraint === 'users_email_lower_uq' ? 'email' : 'username';
    return new AppError(`This ${field} is already registered`, 409, {
      [field]: `This ${field} is already taken`,
    });
  }
  return err;
}

// In LIKE patterns, % and _ are wildcards: escape them so they are searched literally
function escapeLike(text) {
  return text.replace(/[\\%_]/g, '\\$&');
}

// Run several queries as ONE transaction (all succeed or all roll back)
async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Lock all active admin rows (in a fixed order) so two admins
// cannot remove each other at the same moment
async function lockActiveAdminIds(client) {
  const result = await client.query(
    `SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE ORDER BY id FOR UPDATE`
  );
  return result.rows.map((row) => String(row.id));
}

async function revokeSessions(client, userId) {
  await client.query(`DELETE FROM user_sessions WHERE sess->>'userId' = $1`, [String(userId)]);
}

// ---------------------------------------------------------------- READ

async function listUsers({ search, role, status, page, pageSize, sortBy, sortDir }) {
  const conditions = [];
  const values = [];

  if (search) {
    values.push(`%${escapeLike(search)}%`);
    const p = `$${values.length}`;
    conditions.push(`(username ILIKE ${p} OR email ILIKE ${p} OR full_name ILIKE ${p})`);
  }
  if (role) {
    values.push(role);
    conditions.push(`role = $${values.length}`);
  }
  if (status) {
    values.push(status === 'active');
    conditions.push(`is_active = $${values.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await query(`SELECT COUNT(*)::int AS total FROM users ${where}`, values);
  const total = countResult.rows[0].total;

  const orderBy = `${SORT_COLUMNS[sortBy]} ${sortDir === 'asc' ? 'ASC' : 'DESC'} NULLS LAST, id ASC`;
  const offset = (page - 1) * pageSize;

  const listResult = await query(
    `SELECT ${USER_COLUMNS}
     FROM users
     ${where}
     ORDER BY ${orderBy}
     LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, pageSize, offset]
  );

  return {
    users: listResult.rows.map(toAdminUser),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

async function getUser(id) {
  const result = await query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
  if (!result.rows[0]) throw new AppError('User not found', 404);
  return toAdminUser(result.rows[0]);
}

// -------------------------------------------------------------- CREATE

async function createUser(data) {
  const passwordHash = await hashPassword(data.password);

  try {
    const result = await query(
      `INSERT INTO users (username, email, password_hash, full_name, city, state, country, role, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING ${USER_COLUMNS}`,
      [
        data.username,
        data.email,
        passwordHash,
        data.fullName,
        data.city,
        data.state,
        data.country,
        data.role,
        data.isActive,
      ]
    );
    return toAdminUser(result.rows[0]);
  } catch (err) {
    throw toDuplicateError(err);
  }
}

// -------------------------------------------------------------- UPDATE

async function updateUser(actorId, targetId, changes) {
  const { password, ...fieldChanges } = changes;
  const entries = Object.entries(fieldChanges);

  if (entries.length === 0 && !password) {
    throw new AppError('No valid fields to update', 400);
  }

  const isSelf = String(actorId) === String(targetId);
  if (isSelf && ((changes.role && changes.role !== 'admin') || changes.isActive === false)) {
    throw new AppError('You cannot remove your own admin role or disable your own account', 400);
  }

  // Hash BEFORE the transaction (bcrypt is slow; don't hold row locks while hashing)
  const passwordHash = password ? await hashPassword(password) : null;

  return withTransaction(async (client) => {
    const touchesAdminStatus = changes.role !== undefined || changes.isActive !== undefined;
    const activeAdminIds = touchesAdminStatus ? await lockActiveAdminIds(client) : [];

    const currentResult = await client.query(
      'SELECT id, role, is_active FROM users WHERE id = $1 FOR UPDATE',
      [targetId]
    );
    const current = currentResult.rows[0];
    if (!current) throw new AppError('User not found', 404);

    const losesAdminAccess =
      current.role === 'admin' &&
      current.is_active &&
      ((changes.role !== undefined && changes.role !== 'admin') || changes.isActive === false);

    if (losesAdminAccess && activeAdminIds.filter((id) => id !== String(targetId)).length === 0) {
      throw new AppError('Cannot remove the last active admin', 409);
    }

    const setClauses = [];
    const values = [];
    for (const [field, value] of entries) {
      values.push(value);
      setClauses.push(`${COLUMN_MAP[field]} = $${values.length}`);
    }
    if (passwordHash) {
      values.push(passwordHash);
      setClauses.push(`password_hash = $${values.length}`);
    }
    values.push(targetId);

    let result;
    try {
      result = await client.query(
        `UPDATE users SET ${setClauses.join(', ')}
         WHERE id = $${values.length}
         RETURNING ${USER_COLUMNS}`,
        values
      );
    } catch (err) {
      throw toDuplicateError(err);
    }

    // Disabled user or password reset -> log them out everywhere
    if (changes.isActive === false || passwordHash) {
      await revokeSessions(client, targetId);
    }

    return toAdminUser(result.rows[0]);
  });
}

// -------------------------------------------------------------- DELETE

async function deleteUser(actorId, targetId) {
  if (String(actorId) === String(targetId)) {
    throw new AppError('You cannot delete your own account', 400);
  }

  return withTransaction(async (client) => {
    const activeAdminIds = await lockActiveAdminIds(client);

    const targetResult = await client.query(
      'SELECT id, username, role, is_active FROM users WHERE id = $1 FOR UPDATE',
      [targetId]
    );
    const target = targetResult.rows[0];
    if (!target) throw new AppError('User not found', 404);

    const isActiveAdmin = target.role === 'admin' && target.is_active;
    if (isActiveAdmin && activeAdminIds.filter((id) => id !== String(targetId)).length === 0) {
      throw new AppError('Cannot delete the last active admin', 409);
    }

    await revokeSessions(client, targetId);
    await client.query('DELETE FROM users WHERE id = $1', [targetId]);

    return { id: target.id, username: target.username };
  });
}

module.exports = { listUsers, getUser, createUser, updateUser, deleteUser };