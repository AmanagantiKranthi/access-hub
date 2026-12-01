// PostgreSQL error codes -> HTTP responses
const PG_ERRORS = {
  '23505': { statusCode: 409, message: 'A record with this value already exists' }, // unique_violation
  '23514': { statusCode: 400, message: 'Value violates a database rule' },          // check_violation
  '23502': { statusCode: 400, message: 'A required field is missing' },             // not_null_violation
  '22P02': { statusCode: 400, message: 'Invalid input format' },                    // invalid_text_representation
};

// Central error handler: must have 4 parameters so Express treats it as an error handler
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const isDevelopment = process.env.NODE_ENV === 'development';

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details;

  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON in request body';
  }

  // Request body too large
  if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body is too large';
  }

  // Known PostgreSQL errors
  if (err.code && PG_ERRORS[err.code]) {
    statusCode = PG_ERRORS[err.code].statusCode;
    message = PG_ERRORS[err.code].message;
    if (isDevelopment) details = { constraint: err.constraint };
  }

  // Log server errors with full stack; never leak internals to the client
  if (statusCode >= 500) {
    console.error(err);
    if (!err.statusCode) message = 'Internal server error';
  }

  const body = { status: 'error', message };
  if (details) body.details = details;
  if (isDevelopment && statusCode >= 500) body.stack = err.stack;

  res.status(statusCode).json(body);
}

module.exports = errorHandler;