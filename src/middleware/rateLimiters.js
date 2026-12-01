const { rateLimit } = require('express-rate-limit');
const AppError = require('../utils/AppError');

function createLimiter({ windowMs, limit, message, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,       // true = only failed requests (status >= 400) count
    standardHeaders: 'draft-7',   // send RateLimit headers so clients know their limits
    legacyHeaders: false,
    // Automated tests make many requests quickly: don't rate-limit them
    skip: () => process.env.NODE_ENV === 'test',
    // Send the 429 through our central error handler (same JSON format everywhere)
    handler: (req, res, next, options) => next(new AppError(message, options.statusCode)),
  });
}

// All API calls: generous limit against scripts / scraping
const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: 'Too many requests. Please try again later.',
});

// Login: 5 FAILED attempts per 15 minutes per IP (brute-force protection)
const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  message: 'Too many failed login attempts. Please try again in 15 minutes.',
});

// Registration: 5 new accounts per hour per IP (spam accounts protection)
const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: 'Too many accounts created from this network. Please try again later.',
});

module.exports = { apiLimiter, loginLimiter, registerLimiter };