const helmet = require('helmet');

const isProduction = process.env.NODE_ENV === 'production';

const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'"],        // only our own JS files: no inline <script>, no CDNs
      'script-src-attr': ["'none'"],   // no onclick="..." attributes
      'style-src': ["'self'"],         // only our own CSS files: no inline style="..."
      'img-src': ["'self'", 'data:'],
      'connect-src': ["'self'"],       // fetch() only to our own server
      'form-action': ["'self'"],
      'frame-ancestors': ["'none'"],   // nobody can put our pages in an <iframe> (clickjacking)
      'object-src': ["'none'"],
      'base-uri': ["'self'"],
      // Only force HTTPS upgrades in production (local dev runs on plain http://localhost)
      'upgrade-insecure-requests': isProduction ? [] : null,
    },
  },
  // HSTS: tell browsers "always use HTTPS for this site" (production only)
  strictTransportSecurity: isProduction ? { maxAge: 15552000, includeSubDomains: true } : false,
});

module.exports = { helmetMiddleware };