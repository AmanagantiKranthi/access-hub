const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const { pool } = require('./db');

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error('SESSION_SECRET must be set in .env and be at least 32 characters long');
}

const isProduction = process.env.NODE_ENV === 'production';

const SESSION_COOKIE_NAME = 'accesshub.sid';
const SESSION_MAX_AGE_MS = 2 * 60 * 60 * 1000; // 2 hours

const cookieOptions = {
  httpOnly: true,       // JavaScript in the browser cannot read the cookie (XSS protection)
  sameSite: 'lax',      // cookie is not sent on cross-site POST requests (CSRF protection)
  secure: isProduction, // HTTPS only in production
  path: '/',
};

const sessionMiddleware = session({
  store: new PgSession({
    pool,
    tableName: 'user_sessions',
    pruneSessionInterval: 15 * 60, // delete expired sessions every 15 minutes (seconds)
  }),
  name: SESSION_COOKIE_NAME,     // don't use the default "connect.sid" (hides the framework)
  secret: process.env.SESSION_SECRET,
  resave: false,                 // don't save unchanged sessions
  saveUninitialized: false,      // don't create sessions for visitors who never log in
  rolling: true,                 // reset the 2-hour timer on every request (idle timeout)
  cookie: { ...cookieOptions, maxAge: SESSION_MAX_AGE_MS },
});

module.exports = { sessionMiddleware, SESSION_COOKIE_NAME, cookieOptions };