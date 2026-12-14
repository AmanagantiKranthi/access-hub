const AppError = require('../utils/AppError');
const adminUserService = require('../services/adminUser.service');
const {
  validateAdminCreate,
  validateAdminUpdate,
  parseListQuery,
  isValidId,
} = require('../utils/adminUser.validators');

function getIdParam(req) {
  if (!isValidId(req.params.id)) {
    throw new AppError('Invalid user id', 400);
  }
  return req.params.id;
}

// GET /api/admin/users
async function listUsers(req, res) {
  const options = parseListQuery(req.query);
  const result = await adminUserService.listUsers(options);
  res.json({ status: 'success', ...result });
}

// GET /api/admin/users/:id
async function getUser(req, res) {
  const user = await adminUserService.getUser(getIdParam(req));
  res.json({ status: 'success', user });
}

// POST /api/admin/users
async function createUser(req, res) {
  const { errors, data } = validateAdminCreate(req.body ?? {});
  if (Object.keys(errors).length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }

  const user = await adminUserService.createUser(data);
  res.status(201).json({ status: 'success', message: 'User created successfully', user });
}

// PATCH /api/admin/users/:id
async function updateUser(req, res) {
  const id = getIdParam(req);
  const { errors, data } = validateAdminUpdate(req.body ?? {});
  if (Object.keys(errors).length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }

  const user = await adminUserService.updateUser(req.user.id, id, data);
  res.json({ status: 'success', message: 'User updated successfully', user });
}

// DELETE /api/admin/users/:id
async function deleteUser(req, res) {
  const deleted = await adminUserService.deleteUser(req.user.id, getIdParam(req));
  res.json({ status: 'success', message: `User "${deleted.username}" deleted`, user: deleted });
}

module.exports = { listUsers, getUser, createUser, updateUser, deleteUser };
