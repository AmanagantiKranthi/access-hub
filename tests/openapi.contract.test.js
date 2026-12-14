// Contract tests: call every operation in docs/openapi.yaml against the real app and database,
// and validate each response body against the schema documented for its status code.
// If the code and the OpenAPI document drift apart, this suite fails.
const fs = require('fs');
const path = require('path');
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const YAML = require('yaml');
const Ajv2020 = require('ajv/dist/2020');
const addFormats = require('ajv-formats');
const { app, request, resetDatabase, createUser, loginAgent, closeDatabase } = require('./helpers');

const spec = YAML.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'openapi.yaml'), 'utf8'));
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addFormat('password', true);
ajv.addSchema({ $id: 'spec', components: spec.components, paths: spec.paths });

const escapePointer = (segment) => segment.replace(/~/g, '~0').replace(/\//g, '~1');
const validated = new Set();

// Validate a supertest response against the OpenAPI document and record the operation as covered.
function check(res, method, route, expectedStatus) {
  assert.equal(res.status, expectedStatus, `${method.toUpperCase()} ${route}: ${JSON.stringify(res.body)}`);
  const operation = spec.paths[route]?.[method];
  assert.ok(operation, `${method.toUpperCase()} ${route} is not in the OpenAPI document`);
  let response = operation.responses[String(expectedStatus)];
  assert.ok(response, `${method.toUpperCase()} ${route} does not document status ${expectedStatus}`);
  let pointer = `#/paths/${escapePointer(route)}/${method}/responses/${expectedStatus}`;
  if (response.$ref) {
    pointer = response.$ref;
    response = response.$ref
      .slice(2)
      .split('/')
      .reduce((node, key) => node[key], spec);
  }
  const schemaPointer = `spec${pointer}/content/application~1json/schema`;
  const validate = ajv.getSchema(schemaPointer) || ajv.compile({ $ref: schemaPointer });
  const valid = validate(res.body);
  assert.ok(valid, `${method.toUpperCase()} ${route} ${expectedStatus}: ${ajv.errorsText(validate.errors)}`);
  validated.add(`${method} ${route} ${expectedStatus}`);
}

describe('OpenAPI contract', () => {
  let adminAgent;
  let userAgent;

  before(async () => {
    await resetDatabase();
    await createUser({ username: 'admin', password: 'Admin@1234', role: 'admin', fullName: 'Admin' });
    await createUser({ username: 'ravi', password: 'Ravi@1234' });
    adminAgent = await loginAgent('admin', 'Admin@1234');
    userAgent = await loginAgent('ravi', 'Ravi@1234');
  });
  after(closeDatabase);

  it('Health', async () => {
    check(await request(app).get('/api/health'), 'get', '/health', 200);
  });

  it('Auth: register, login, me, logout', async () => {
    const body = {
      username: 'meena',
      email: 'meena@example.com',
      fullName: 'Meena',
      password: 'Meena@1234',
      confirmPassword: 'Meena@1234',
    };
    check(await request(app).post('/api/auth/register').send(body), 'post', '/auth/register', 201);
    check(await request(app).post('/api/auth/register').send(body), 'post', '/auth/register', 409);
    check(await request(app).post('/api/auth/register').send({ username: 'x' }), 'post', '/auth/register', 400);

    const agent = request.agent(app);
    const wrong = { identifier: 'meena', password: 'Wrong@1234' };
    check(await agent.post('/api/auth/login').send(wrong), 'post', '/auth/login', 401);
    check(await agent.post('/api/auth/login').send({}), 'post', '/auth/login', 400);
    const login = await agent.post('/api/auth/login').send({ identifier: 'meena', password: 'Meena@1234' });
    check(login, 'post', '/auth/login', 200);
    check(await agent.get('/api/auth/me'), 'get', '/auth/me', 200);
    check(await agent.post('/api/auth/logout'), 'post', '/auth/logout', 200);
    check(await agent.get('/api/auth/me'), 'get', '/auth/me', 401);
  });

  it('Profile: read, update, change password', async () => {
    check(await userAgent.get('/api/profile'), 'get', '/profile', 200);
    check(await request(app).get('/api/profile'), 'get', '/profile', 401);
    check(await userAgent.patch('/api/profile').send({ city: 'Hyderabad' }), 'patch', '/profile', 200);
    check(await userAgent.patch('/api/profile').send({ email: 'not-an-email' }), 'patch', '/profile', 400);
    check(await userAgent.patch('/api/profile').send({ email: 'admin@test.com' }), 'patch', '/profile', 409);
    const change = { currentPassword: 'Ravi@1234', newPassword: 'Ravi@5678', confirmNewPassword: 'Ravi@5678' };
    check(await userAgent.patch('/api/profile/password').send(change), 'patch', '/profile/password', 200);
    const wrongCurrent = { currentPassword: 'Nope@1234', newPassword: 'Ravi@9999', confirmNewPassword: 'Ravi@9999' };
    check(await userAgent.patch('/api/profile/password').send(wrongCurrent), 'patch', '/profile/password', 400);
  });

  it('Admin: stats, list, create, read, update, delete', async () => {
    check(await adminAgent.get('/api/admin/stats'), 'get', '/admin/stats', 200);
    check(await userAgent.get('/api/admin/stats'), 'get', '/admin/stats', 403);
    check(await request(app).get('/api/admin/users'), 'get', '/admin/users', 401);
    check(
      await adminAgent.get('/api/admin/users?search=a&sortBy=username&sortDir=asc&pageSize=20'),
      'get',
      '/admin/users',
      200
    );

    const created = await adminAgent.post('/api/admin/users').send({
      username: 'sita',
      email: 'sita@example.com',
      password: 'Sita@1234',
      city: 'Chennai',
      role: 'user',
    });
    check(created, 'post', '/admin/users', 201);
    const id = created.body.user.id;
    const duplicate = { username: 'sita', email: 'sita2@example.com', password: 'Sita@1234' };
    check(await adminAgent.post('/api/admin/users').send(duplicate), 'post', '/admin/users', 409);
    check(await adminAgent.post('/api/admin/users').send({}), 'post', '/admin/users', 400);

    check(await adminAgent.get(`/api/admin/users/${id}`), 'get', '/admin/users/{id}', 200);
    check(await adminAgent.get('/api/admin/users/999999'), 'get', '/admin/users/{id}', 404);
    check(await adminAgent.get('/api/admin/users/abc'), 'get', '/admin/users/{id}', 400);

    check(
      await adminAgent.patch(`/api/admin/users/${id}`).send({ isActive: false }),
      'patch',
      '/admin/users/{id}',
      200
    );
    check(await adminAgent.patch('/api/admin/users/999999').send({ city: 'X' }), 'patch', '/admin/users/{id}', 404);

    check(await adminAgent.delete(`/api/admin/users/${id}`), 'delete', '/admin/users/{id}', 200);
    check(await adminAgent.delete('/api/admin/users/999999'), 'delete', '/admin/users/{id}', 404);
  });

  it('every documented operation was called with a success status', () => {
    const missing = [];
    for (const [route, item] of Object.entries(spec.paths)) {
      for (const method of ['get', 'post', 'patch', 'delete']) {
        if (!item[method]) continue;
        const ok = Object.keys(item[method].responses).filter((s) => s.startsWith('2'));
        if (!ok.some((s) => validated.has(`${method} ${route} ${s}`))) missing.push(`${method.toUpperCase()} ${route}`);
      }
    }
    assert.deepEqual(missing, [], `operations never called successfully: ${missing.join(', ')}`);
  });
});
