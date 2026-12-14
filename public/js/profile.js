const profileForm = document.getElementById('profileForm');
const profileMessage = document.getElementById('profileMessage');
const profileBtn = document.getElementById('profileBtn');

const passwordForm = document.getElementById('passwordForm');
const passwordMessage = document.getElementById('passwordMessage');
const passwordBtn = document.getElementById('passwordBtn');

const PROFILE_FIELDS = ['fullName', 'email', 'city', 'state', 'country'];

function fillProfileForm(profile) {
  document.getElementById('username').value = profile.username;
  PROFILE_FIELDS.forEach((field) => {
    profileForm.elements[field].value = profile[field] || '';
  });
}

// ---------- Load ----------
(async function initProfile() {
  const result = await AccessHub.api('/api/profile');
  if (!result) return;

  AccessHub.initNav(result.data.profile, 'profile');
  fillProfileForm(result.data.profile);
})();

// ---------- Save profile ----------
profileForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  AccessHub.clearFormErrors(profileForm, profileMessage);

  const payload = {};
  PROFILE_FIELDS.forEach((field) => {
    payload[field] = profileForm.elements[field].value;
  });

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(payload.email.trim())) {
    AccessHub.showFieldErrors(profileForm, { email: 'Please enter a valid email address' });
    return;
  }

  profileBtn.disabled = true;
  profileBtn.textContent = 'Saving...';

  try {
    const result = await AccessHub.api('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (!result) return;

    if (!result.ok) {
      AccessHub.showMessage(profileMessage, result.data.message || 'Update failed', 'error');
      if (result.data.details) AccessHub.showFieldErrors(profileForm, result.data.details);
      return;
    }

    fillProfileForm(result.data.profile);
    AccessHub.showMessage(profileMessage, 'Profile updated successfully.', 'success');
  } catch (err) {
    AccessHub.showMessage(profileMessage, 'Network error. Is the server running?', 'error');
  } finally {
    profileBtn.disabled = false;
    profileBtn.textContent = 'Save Changes';
  }
});

// ---------- Change password ----------
function validatePasswordForm(values) {
  const errors = {};
  const pwd = values.newPassword;

  if (!values.currentPassword) errors.currentPassword = 'Please enter your current password';

  if (pwd.length < 8) errors.newPassword = 'Password must be at least 8 characters';
  else if (!/[a-z]/.test(pwd)) errors.newPassword = 'Password must contain a lowercase letter';
  else if (!/[A-Z]/.test(pwd)) errors.newPassword = 'Password must contain an uppercase letter';
  else if (!/[0-9]/.test(pwd)) errors.newPassword = 'Password must contain a number';
  else if (!/[^A-Za-z0-9]/.test(pwd)) errors.newPassword = 'Password must contain a special character';
  else if (pwd === values.currentPassword)
    errors.newPassword = 'New password must be different from the current password';

  if (pwd !== values.confirmNewPassword) errors.confirmNewPassword = 'Passwords do not match';
  return errors;
}

passwordForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  AccessHub.clearFormErrors(passwordForm, passwordMessage);

  const values = Object.fromEntries(new FormData(passwordForm));
  const errors = validatePasswordForm(values);

  if (Object.keys(errors).length > 0) {
    AccessHub.showFieldErrors(passwordForm, errors);
    return;
  }

  passwordBtn.disabled = true;
  passwordBtn.textContent = 'Changing...';

  try {
    const result = await AccessHub.api('/api/profile/password', {
      method: 'PATCH',
      body: JSON.stringify(values),
    });
    if (!result) return;

    if (!result.ok) {
      AccessHub.showMessage(passwordMessage, result.data.message || 'Password change failed', 'error');
      if (result.data.details) AccessHub.showFieldErrors(passwordForm, result.data.details);
      return;
    }

    passwordForm.reset();
    const revoked = result.data.otherSessionsRevoked;
    const extra = revoked > 0 ? ` You were logged out of ${revoked} other session(s).` : '';
    AccessHub.showMessage(passwordMessage, `Password changed successfully.${extra}`, 'success');
  } catch (err) {
    AccessHub.showMessage(passwordMessage, 'Network error. Is the server running?', 'error');
  } finally {
    passwordBtn.disabled = false;
    passwordBtn.textContent = 'Change Password';
  }
});
