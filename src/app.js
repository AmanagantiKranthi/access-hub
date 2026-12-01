const path = require('path');
const express = require('express');

const requestLogger = require('./middleware/requestLogger');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { sessionMiddleware } = require('./config/session');
const apiRoutes = require('./routes');

const app = express();

// Hide "X-Powered-By: Express" header (don't advertise our stack)
app.disable('x-powered-by');

// 1. Logging (first, so every request is logged)
app.use(requestLogger);

// 2. Body parsers (with size limits)
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

// 3. Static files (before sessions, so CSS/JS requests don't hit the session store)
app.use(express.static(path.join(__dirname, '..', 'public')));

// 4. Sessions (stored in PostgreSQL)
app.use(sessionMiddleware);

// 5. API routes
app.use('/api', apiRoutes);

// 6. 404 for anything not matched above
app.use(notFound);

// 7. Central error handler (always last)
app.use(errorHandler);

module.exports = app;