const helmet = require('helmet');

// HTTPS-only protections are enabled only when the site is really served over HTTPS
const httpsEnabled = process.env.HTTPS_ENABLED === 'true';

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
      'upgrade-insecure-requests': httpsEnabled ? [] : null,
    },
  },
  // HSTS: tell browsers "always use HTTPS for this site"
  strictTransportSecurity: httpsEnabled ? { maxAge: 15552000, includeSubDomains: true } : false,
});

module.exports = { helmetMiddleware };