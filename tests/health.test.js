const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, closeDatabase } = require('./helpers');

describe('Health & platform', () => {
  after(closeDatabase);

  it('GET /api/health returns ok with database connected', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database, 'connected');
  });

  it('unknown API routes return a JSON 404', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.status, 'error');
  });

  it('sends security headers and hides X-Powered-By', async () => {
    const res = await request(app).get('/login.html');
    assert.equal(res.status, 200);
    assert.match(res.headers['content-security-policy'], /script-src 'self'/);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-powered-by'], undefined);
  });

  it('API responses are never cached', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.headers['cache-control'], 'no-store');
  });

  it('protected pages redirect anonymous visitors to login', async () => {
    const res = await request(app).get('/dashboard');
    assert.equal(res.status, 302);
    assert.match(res.headers.location, /\/login\.html/);
  });
});
