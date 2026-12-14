const { validatePasswordStrength } = require('./validators');

const USERNAME_REGEX = /^[A-Za-z0-9_]{3,50}$/;
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ROLES = ['user', 'admin'];
const STATUSES = ['active', 'disabled'];
const TEXT_FIELDS = ['fullName', 'city', 'state', 'country'];
const SORT_FIELDS = ['id', 'username', 'email', 'role', 'createdAt', 'lastLoginAt'];
const PAGE_SIZES = [10, 20, 50];

function str(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidId(id) {
  return /^[1-9][0-9]{0,17}$/.test(String(id));
}

function validateTextFields(body, errors, data, partial) {
  for (const field of TEXT_FIELDS) {
    if (partial && !Object.hasOwn(body, field)) continue;
    const value = str(body[field]);
    if (value.length > 100) errors[field] = 'Must be at most 100 characters';
    else data[field] = value || null;
  }
}

function validateEmailField(body, errors, data) {
  const email = str(body.email).toLowerCase();
  if (email.length > 255 || !EMAIL_REGEX.test(email)) errors.email = 'Please enter a valid email address';
  else data.email = email;
}

// POST /api/admin/users
function validateAdminCreate(body) {
  const errors = {};
  const data = {};

  const username = str(body.username);
  if (!USERNAME_REGEX.test(username)) {
    errors.username = 'Username must be 3-50 characters: letters, numbers or underscore';
  } else {
    data.username = username;
  }

  validateEmailField(body, errors, data);

  const password = typeof body.password === 'string' ? body.password : '';
  const passwordError = validatePasswordStrength(password);
  if (passwordError) errors.password = passwordError;
  else data.password = password;

  validateTextFields(body, errors, data, false);

  const role = body.role === undefined ? 'user' : body.role;
  if (!ROLES.includes(role)) errors.role = 'Role must be "user" or "admin"';
  else data.role = role;

  const isActive = body.isActive === undefined ? true : body.isActive;
  if (typeof isActive !== 'boolean') errors.isActive = 'isActive must be true or false';
  else data.isActive = isActive;

  return { errors, data };
}

// PATCH /api/admin/users/:id  (only fields that were sent)
function validateAdminUpdate(body) {
  const errors = {};
  const data = {};

  if (Object.hasOwn(body, 'email')) validateEmailField(body, errors, data);

  validateTextFields(body, errors, data, true);

  if (Object.hasOwn(body, 'role')) {
    if (!ROLES.includes(body.role)) errors.role = 'Role must be "user" or "admin"';
    else data.role = body.role;
  }

  if (Object.hasOwn(body, 'isActive')) {
    if (typeof body.isActive !== 'boolean') errors.isActive = 'isActive must be true or false';
    else data.isActive = body.isActive;
  }

  // Admin password reset (optional; empty string = keep current password)
  if (typeof body.password === 'string' && body.password !== '') {
    const passwordError = validatePasswordStrength(body.password);
    if (passwordError) errors.password = passwordError;
    else data.password = body.password;
  }

  return { errors, data };
}

// GET /api/admin/users?search=&role=&status=&page=&pageSize=&sortBy=&sortDir=
// Invalid values fall back to safe defaults (never reach SQL as raw text)
function parseListQuery(query) {
  const pageSize = Number(query.pageSize);
  return {
    search: str(query.search).slice(0, 100),
    role: ROLES.includes(query.role) ? query.role : '',
    status: STATUSES.includes(query.status) ? query.status : '',
    page: Math.max(1, parseInt(query.page, 10) || 1),
    pageSize: PAGE_SIZES.includes(pageSize) ? pageSize : 10,
    sortBy: SORT_FIELDS.includes(query.sortBy) ? query.sortBy : 'createdAt',
    sortDir: query.sortDir === 'asc' ? 'asc' : 'desc',
  };
}

module.exports = { validateAdminCreate, validateAdminUpdate, parseListQuery, isValidId };
