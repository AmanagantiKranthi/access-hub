const path = require('path');
const AppError = require('../utils/AppError');
const authService = require('../services/auth.service');
const { destroySession } = require('../utils/session');
const { SESSION_COOKIE_NAME, cookieOptions } = require('../config/session');

const FORBIDDEN_PAGE = path.join(__dirname, '..', '..', 'public', '403.html');

// Load the logged-in user from the DB (once per request) and attach it to req.user
async function resolveUser(req, res) {
  if (req.user !== undefined) return req.user;

  const userId = req.session?.userId;
  if (!userId) {
    req.user = null;
    return null;
  }

  // Re-check on every request: deleted / disabled users lose access immediately
  const user = await authService.getActiveUserById(userId);
  if (!user) {
    await destroySession(req);
    res.clearCookie(SESSION_COOKIE_NAME, cookieOptions);
  }

  req.user = user;
  return user;
}

// ---------------- API middleware (JSON responses) ----------------

// 401 Unauthorized = "who are you?" (not logged in)
async function requireAuth(req, res, next) {
  const user = await resolveUser(req, res);
  if (!user) {
    throw new AppError('Authentication required. Please log in.', 401);
  }
  next();
}

// 403 Forbidden = "I know who you are, but you are not allowed"
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      throw new AppError('Authentication required. Please log in.', 401);
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError('You do not have permission to perform this action', 403);
    }
    next();
  };
}

// ---------------- Page middleware (redirects / HTML) ----------------

async function requirePageAuth(req, res, next) {
  // Don't let the browser cache private pages (Back button after logout)
  res.set('Cache-Control', 'no-store');

  const user = await resolveUser(req, res);
  if (!user) {
    return res.redirect('/login.html?reason=login-required');
  }
  next();
}

function requirePageRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).sendFile(FORBIDDEN_PAGE);
    }
    next();
  };
}

module.exports = { requireAuth, requireRole, requirePageAuth, requirePageRole };
