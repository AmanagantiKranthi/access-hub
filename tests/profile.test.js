const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, query, resetDatabase, createUser, loginAgent, closeDatabase } = require('./helpers');

describe('Profile API', () => {
  let agent;

  before(async () => {
    await resetDatabase();
    await createUser({ username: 'ravi', password: 'Ravi@1234' });
    await createUser({ username: 'other', email: 'other@test.com' });
    agent = await loginAgent('ravi', 'Ravi@1234');
  });
  after(closeDatabase);

  it('requires login (401)', async () => {
    const res = await request(app).get('/api/profile');
    assert.equal(res.status, 401);
  });

  it('returns the logged-in user profile', async () => {
    const res = await agent.get('/api/profile');
    assert.equal(res.status, 200);
    assert.equal(res.body.profile.username, 'ravi');
  });

  it('updates whitelisted fields', async () => {
    const res = await agent.patch('/api/profile').send({ city: 'Hyderabad', country: 'India' });
    assert.equal(res.status, 200);
    assert.equal(res.body.profile.city, 'Hyderabad');
    assert.equal(res.body.profile.country, 'India');
  });

  it('ignores non-whitelisted fields like role and username', async () => {
    const res = await agent.patch('/api/profile').send({ role: 'admin', username: 'hacker' });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'No valid fields to update');

    const db = await query('SELECT username, role FROM users WHERE username = $1', ['ravi']);
    assert.equal(db.rows[0].role, 'user');
  });

  it('rejects an email that belongs to another user (409)', async () => {
    const res = await agent.patch('/api/profile').send({ email: 'OTHER@test.com' });
    assert.equal(res.status, 409);
  });

  it('rejects a wrong current password (400)', async () => {
    const res = await agent.patch('/api/profile/password').send({
      currentPassword: 'Wrong@1234',
      newPassword: 'Ravi@5678',
      confirmNewPassword: 'Ravi@5678',
    });
    assert.equal(res.status, 400);
    assert.ok(res.body.details.currentPassword);
  });

  it('changes the password and logs out all OTHER sessions', async () => {
    const otherBrowser = await loginAgent('ravi', 'Ravi@1234');

    const res = await agent.patch('/api/profile/password').send({
      currentPassword: 'Ravi@1234',
      newPassword: 'Ravi@5678',
      confirmNewPassword: 'Ravi@5678',
    });
    assert.equal(res.status, 200);
    assert.ok(res.body.otherSessionsRevoked >= 1);

    assert.equal((await agent.get('/api/auth/me')).status, 200);        // this browser stays logged in
    assert.equal((await otherBrowser.get('/api/auth/me')).status, 401); // other browser is logged out

    const oldLogin = await request(app).post('/api/auth/login').send({ identifier: 'ravi', password: 'Ravi@1234' });
    assert.equal(oldLogin.status, 401);

    const newLogin = await request(app).post('/api/auth/login').send({ identifier: 'ravi', password: 'Ravi@5678' });
    assert.equal(newLogin.status, 200);
  });
});