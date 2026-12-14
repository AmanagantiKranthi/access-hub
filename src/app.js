const path = require('path');
const express = require('express');

const requestLogger = require('./middleware/requestLogger');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const csrfProtection = require('./middleware/csrfProtection');
const { apiLimiter } = require('./middleware/rateLimiters');
const { helmetMiddleware } = require('./config/security');
const { sessionMiddleware } = require('./config/session');
const apiRoutes = require('./routes');
const pageRoutes = require('./routes/pages.routes');

const app = express();

app.disable('x-powered-by');

// Behind a reverse proxy (production), trust X-Forwarded-* headers so that
// req.ip (rate limiting), req.protocol and secure cookies work correctly
const trustProxy = process.env.TRUST_PROXY;
if (trustProxy && trustProxy !== '0') {
  app.set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
}

// 1. Logging
app.use(requestLogger);

// 2. Security headers (for every response, including static files)
app.use(helmetMiddleware);

// 3. JSON body parser only (we don't accept HTML form posts)
app.use(express.json({ limit: '10kb' }));

// 4. Public static files
app.use(express.static(path.join(__dirname, '..', 'public')));

// 5. Sessions
app.use(sessionMiddleware);

// 6. API: no caching of private data, rate limit, CSRF checks, then routes
app.use(
  '/api',
  (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  },
  apiLimiter,
  csrfProtection,
  apiRoutes
);

// 7. Protected page routes
app.use(pageRoutes);

// 8. 404
app.use(notFound);

// 9. Central error handler (always last)
app.use(errorHandler);

module.exports = app;
