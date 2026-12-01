const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, query, resetDatabase, createUser, loginAgent, closeDatabase } = require('./helpers');

const VALID = {
  username: 'kranthi',
  email: 'kranthi@test.com',
  fullName: 'Kranthi A',
  password: 'Kranthi@123',
  confirmPassword: 'Kranthi@123',
};

describe('Auth API', () => {
  before(async () => {
    await resetDatabase();
    await createUser({ username: 'disabled_user', isActive: false });
  });
  after(closeDatabase);

  describe('POST /api/auth/register', () => {
    it('creates a user with role "user" and never returns the password hash', async () => {
      const res = await request(app).post('/api/auth/register').send(VALID);
      assert.equal(res.status, 201);
      assert.equal(res.body.user.username, 'kranthi');
      assert.equal(res.body.user.role, 'user');
      assert.equal(res.body.user.passwordHash, undefined);
      assert.equal(res.body.user.password_hash, undefined);
    });

    it('stores a bcrypt hash, not the plain password', async () => {
      const result = await query('SELECT password_hash FROM users WHERE username = $1', ['kranthi']);
      assert.match(result.rows[0].password_hash, /^\$2[aby]\$12\$/);
    });

    it('rejects a duplicate email regardless of case (409)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...VALID, username: 'kranthi2', email: 'KRANTHI@Test.com' });
      assert.equal(res.status, 409);
      assert.ok(res.body.details.email);
    });

    it('returns field errors for invalid input (400)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'x', email: 'bad', password: '123', confirmPassword: '456' });
      assert.equal(res.status, 400);
      for (const field of ['username', 'email', 'password', 'confirmPassword']) {
        assert.ok(res.body.details[field], `expected an error for ${field}`);
      }
    });

    it('ignores a "role" field in the request (mass assignment)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...VALID, username: 'sneaky', email: 'sneaky@test.com', role: 'admin' });
      assert.equal(res.status, 201);
      assert.equal(res.body.user.role, 'user');
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with username and sets a secure session cookie', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ identifier: 'kranthi', password: VALID.password });
      assert.equal(res.status, 200);
      const cookie = res.headers['set-cookie'][0];
      assert.match(cookie, /^accesshub\.sid=/);
      assert.match(cookie, /HttpOnly/);
      assert.match(cookie, /SameSite=Lax/);
    });

    it('logs in with email, case-insensitive', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ identifier: 'KRANTHI@TEST.COM', password: VALID.password });
      assert.equal(res.status, 200);
    });

    it('rejects a wrong password with a generic message (401)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ identifier: 'kranthi', password: 'Wrong@123' });
      assert.equal(res.status, 401);
      assert.equal(res.body.message, 'Invalid username or password');
    });

    it('gives the SAME message for an unknown user (no user enumeration)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ identifier: 'nobody', password: 'Wrong@123' });
      assert.equal(res.status, 401);
      assert.equal(res.body.message, 'Invalid username or password');
    });

    it('blocks disabled accounts (403)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ identifier: 'disabled_user', password: 'Passw0rd!' });
      assert.equal(res.status, 403);
    });
  });

  describe('Session lifecycle', () => {
    it('GET /api/auth/me requires login (401)', async () => {
      const res = await request(app).get('/api/auth/me');
      assert.equal(res.status, 401);
    });

    it('login -> me -> logout -> me', async () => {
      const agent = await loginAgent('kranthi', VALID.password);

      const me = await agent.get('/api/auth/me');
      assert.equal(me.status, 200);
      assert.equal(me.body.user.username, 'kranthi');

      const logout = await agent.post('/api/auth/logout');
      assert.equal(logout.status, 200);

      const meAfter = await agent.get('/api/auth/me');
      assert.equal(meAfter.status, 401);
    });
  });

  describe('CSRF protection', () => {
    it('blocks POST requests from another origin (403)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .set('Origin', 'https://evil.example')
        .send({ identifier: 'kranthi', password: VALID.password });
      assert.equal(res.status, 403);
    });

    it('rejects HTML-form style bodies (415)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .type('form')
        .send('identifier=kranthi&password=x');
      assert.equal(res.status, 415);
    });
  });
});