const AppError = require('../utils/AppError');
const authService = require('../services/auth.service');
const { validateRegistration } = require('../utils/validators');
const { regenerateSession, saveSession, destroySession } = require('../utils/session');
const { SESSION_COOKIE_NAME, cookieOptions } = require('../config/session');

// POST /api/auth/register
async function register(req, res) {
  const { errors, data } = validateRegistration(req.body ?? {});

  if (Object.keys(errors).length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }

  const user = await authService.registerUser(data);

  res.status(201).json({
    status: 'success',
    message: 'Registration successful',
    user,
  });
}

// POST /api/auth/login
async function login(req, res) {
  const body = req.body ?? {};
  const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!identifier || !password) {
    throw new AppError('Username/email and password are required', 400);
  }

  const user = await authService.authenticate(identifier, password);

  // New session ID after login -> prevents "session fixation" attacks
  await regenerateSession(req);
  req.session.userId = user.id; // store only the ID; user details are re-read from DB
  await saveSession(req);

  res.json({ status: 'success', message: 'Login successful', user });
}

// POST /api/auth/logout
async function logout(req, res) {
  await destroySession(req);
  res.clearCookie(SESSION_COOKIE_NAME, cookieOptions);
  res.json({ status: 'success', message: 'Logged out successfully' });
}

// GET /api/auth/me
async function me(req, res) {
  const userId = req.session.userId;

  if (!userId) {
    throw new AppError('Not authenticated', 401);
  }

  const user = await authService.getActiveUserById(userId);

  if (!user) {
    // User was deleted or disabled (e.g. from DBeaver or by an admin)
    await destroySession(req);
    res.clearCookie(SESSION_COOKIE_NAME, cookieOptions);
    throw new AppError('Your session is no longer valid. Please log in again.', 401);
  }

  res.json({ status: 'success', user });
}

module.exports = { register, login, logout, me };