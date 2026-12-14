const AppError = require('../utils/AppError');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// CSRF defense in depth (on top of SameSite=Lax cookies):
// 1. Modern browsers send Sec-Fetch-Site: only "same-origin" (or "none" = typed URL) is allowed
// 2. If an Origin header is present, it must be OUR origin
// 3. Request bodies must be JSON: HTML forms on other sites cannot send application/json
function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const fetchSite = req.get('Sec-Fetch-Site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    return next(new AppError('Cross-site request blocked', 403));
  }

  const origin = req.get('Origin');
  if (origin) {
    const expectedOrigin = `${req.protocol}://${req.get('host')}`;
    if (origin !== expectedOrigin) {
      return next(new AppError('Cross-site request blocked', 403));
    }
  }

  const hasBody = Number(req.get('Content-Length') || 0) > 0 || Boolean(req.get('Transfer-Encoding'));
  if (hasBody && !req.is('application/json')) {
    return next(new AppError('Content-Type must be application/json', 415));
  }

  next();
}

module.exports = csrfProtection;
