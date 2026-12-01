const AppError = require('../utils/AppError');
const authService = require('../services/auth.service');
const { validateRegistration } = require('../utils/validators');

// POST /api/auth/register
async function register(req, res) {
  const { errors, data } = validateRegistration(req.body ?? {});

  if (Object.keys(errors).length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }

  const user = await authService.registerUser(data);

  res.status(201).json({
    status: 'success',
    message: 'Registration successful',
    user,
  });
}

module.exports = { register };