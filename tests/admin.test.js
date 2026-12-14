const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, resetDatabase, createUser, loginAgent, closeDatabase } = require('./helpers');

describe('Admin API', () => {
  let admin;
  let user;
  let adminAgent;
  let userAgent;

  before(async () => {
    await resetDatabase();
    admin = await createUser({ username: 'admin', password: 'Admin@1234', role: 'admin' });
    user = await createUser({ username: 'ravi', password: 'Ravi@1234' });
    adminAgent = await loginAgent('admin', 'Admin@1234');
    userAgent = await loginAgent('ravi', 'Ravi@1234');
  });
  after(closeDatabase);

  describe('Access control', () => {
    it('anonymous visitors get 401', async () => {
      const res = await request(app).get('/api/admin/users');
      assert.equal(res.status, 401);
    });

    it('normal users get 403', async () => {
      const res = await userAgent.get('/api/admin/users');
      assert.equal(res.status, 403);
    });

    it('normal users get the 403 page for /admin', async () => {
      const res = await userAgent.get('/admin');
      assert.equal(res.status, 403);
    });

    it('admins can read stats', async () => {
      const res = await adminAgent.get('/api/admin/stats');
      assert.equal(res.status, 200);
      assert.equal(res.body.stats.totalUsers, 2);
      assert.equal(res.body.stats.admins, 1);
    });
  });

  describe('CRUD', () => {
    let createdId;

    it('creates a user (201)', async () => {
      const res = await adminAgent.post('/api/admin/users').send({
        username: 'sita',
        email: 'sita@test.com',
        password: 'Sita@1234',
        role: 'user',
      });
      assert.equal(res.status, 201);
      assert.equal(res.body.user.isActive, true);
      createdId = res.body.user.id;
    });

    it('rejects a duplicate username regardless of case (409)', async () => {
      const res = await adminAgent.post('/api/admin/users').send({
        username: 'SITA',
        email: 'sita2@test.com',
        password: 'Sita@1234',
      });
      assert.equal(res.status, 409);
      assert.ok(res.body.details.username);
    });

    it('lists users with pagination info', async () => {
      const res = await adminAgent.get('/api/admin/users?pageSize=10');
      assert.equal(res.status, 200);
      assert.equal(res.body.pagination.total, 3);
      assert.equal(res.body.users.length, 3);
    });

    it('searches users', async () => {
      const res = await adminAgent.get('/api/admin/users?search=sit');
      assert.equal(res.body.pagination.total, 1);
      assert.equal(res.body.users[0].username, 'sita');
    });

    it('treats % in search as plain text, not a wildcard', async () => {
      const res = await adminAgent.get('/api/admin/users?search=%25');
      assert.equal(res.body.pagination.total, 0);
    });

    it('reads one user', async () => {
      const res = await adminAgent.get(`/api/admin/users/${createdId}`);
      assert.equal(res.status, 200);
      assert.equal(res.body.user.username, 'sita');
    });

    it('returns 400 for an invalid id', async () => {
      const res = await adminAgent.get('/api/admin/users/abc');
      assert.equal(res.status, 400);
    });

    it('returns 404 for a missing user', async () => {
      const res = await adminAgent.get('/api/admin/users/999999');
      assert.equal(res.status, 404);
    });

    it('updates role and city', async () => {
      const res = await adminAgent.patch(`/api/admin/users/${createdId}`).send({ role: 'admin', city: 'Chennai' });
      assert.equal(res.status, 200);
      assert.equal(res.body.user.role, 'admin');
      assert.equal(res.body.user.city, 'Chennai');
    });

    it('deletes a user', async () => {
      const res = await adminAgent.delete(`/api/admin/users/${createdId}`);
      assert.equal(res.status, 200);

      const check = await adminAgent.get(`/api/admin/users/${createdId}`);
      assert.equal(check.status, 404);
    });
  });

  describe('Safety rules', () => {
    it('an admin cannot delete their own account', async () => {
      const res = await adminAgent.delete(`/api/admin/users/${admin.id}`);
      assert.equal(res.status, 400);
    });

    it('an admin cannot remove their own admin role', async () => {
      const res = await adminAgent.patch(`/api/admin/users/${admin.id}`).send({ role: 'user' });
      assert.equal(res.status, 400);
    });

    it('disabling a user logs them out immediately', async () => {
      assert.equal((await userAgent.get('/api/auth/me')).status, 200);

      const res = await adminAgent.patch(`/api/admin/users/${user.id}`).send({ isActive: false });
      assert.equal(res.status, 200);

      assert.equal((await userAgent.get('/api/auth/me')).status, 401);
    });
  });
});
