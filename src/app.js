const path = require('path');
const express = require('express');

const requestLogger = require('./middleware/requestLogger');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { sessionMiddleware } = require('./config/session');
const apiRoutes = require('./routes');
const pageRoutes = require('./routes/pages.routes');

const app = express();

app.disable('x-powered-by');

// 1. Logging
app.use(requestLogger);

// 2. Body parsers
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

// 3. Public static files (login, register, css, js)
app.use(express.static(path.join(__dirname, '..', 'public')));

// 4. Sessions
app.use(sessionMiddleware);

// 5. API routes (JSON)
app.use('/api', apiRoutes);

// 6. Protected page routes (HTML from /private)
app.use(pageRoutes);

// 7. 404
app.use(notFound);

// 8. Central error handler (always last)
app.use(errorHandler);

module.exports = app;