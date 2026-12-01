const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const { pool } = require('./db');

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error('SESSION_SECRET must be set in .env and be at least 32 characters long');
}

// Secure cookies require HTTPS. Set HTTPS_ENABLED=true only when the site is served over HTTPS.
const httpsEnabled = process.env.HTTPS_ENABLED === 'true';
const isTest = process.env.NODE_ENV === 'test';

const SESSION_COOKIE_NAME = 'accesshub.sid';
const SESSION_MAX_AGE_MS = 2 * 60 * 60 * 1000; // 2 hours

const cookieOptions = {
  httpOnly: true,         // JavaScript in the browser cannot read the cookie (XSS protection)
  sameSite: 'lax',        // cookie is not sent on cross-site POST requests (CSRF protection)
  secure: httpsEnabled,   // send the cookie over HTTPS only
  path: '/',
};

const sessionMiddleware = session({
  store: new PgSession({
    pool,
    tableName: 'user_sessions',
    // Delete expired sessions every 15 minutes (disabled in tests so the process can exit)
    pruneSessionInterval: isTest ? false : 15 * 60,
  }),
  name: SESSION_COOKIE_NAME,
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: { ...cookieOptions, maxAge: SESSION_MAX_AGE_MS },
});

module.exports = { sessionMiddleware, SESSION_COOKIE_NAME, cookieOptions };