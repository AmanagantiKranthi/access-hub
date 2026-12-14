const AppError = require('../utils/AppError');
const profileService = require('../services/profile.service');
const { validateProfileUpdate, validatePasswordChange } = require('../utils/validators');
const { regenerateSession, saveSession } = require('../utils/session');

// GET /api/profile
async function getProfile(req, res) {
  const profile = await profileService.getProfile(req.user.id);
  res.json({ status: 'success', profile });
}

// PATCH /api/profile
async function updateProfile(req, res) {
  const { errors, data } = validateProfileUpdate(req.body ?? {});

  if (Object.keys(errors).length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }

  const profile = await profileService.updateProfile(req.user.id, data);
  res.json({ status: 'success', message: 'Profile updated successfully', profile });
}

// PATCH /api/profile/password
async function changePassword(req, res) {
  const { errors, data } = validatePasswordChange(req.body ?? {});

  if (Object.keys(errors).length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }

  await profileService.changePassword(req.user.id, data.currentPassword, data.newPassword);

  // Security: new session ID for this browser, then log out every other session
  await regenerateSession(req);
  req.session.userId = req.user.id;
  await saveSession(req);

  const otherSessionsRevoked = await profileService.revokeOtherSessions(req.user.id, req.sessionID);

  res.json({
    status: 'success',
    message: 'Password changed successfully',
    otherSessionsRevoked,
  });
}

module.exports = { getProfile, updateProfile, changePassword };
