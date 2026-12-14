// Rules mirror the database CHECK constraints in db/schema.sql
const USERNAME_REGEX = /^[A-Za-z0-9_]{3,50}$/;
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Only these fields can be changed via PATCH /api/profile (whitelist)
const PROFILE_FIELDS = ['fullName', 'email', 'city', 'state', 'country'];

function asTrimmedString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function asString(value) {
  return typeof value === 'string' ? value : '';
}

function validatePasswordStrength(password) {
  if (password.length < 8) return 'Password must be at least 8 characters';
  // bcrypt only uses the first 72 bytes of a password
  if (Buffer.byteLength(password, 'utf8') > 72) return 'Password must be at most 72 bytes';
  if (!/[a-z]/.test(password)) return 'Password must contain a lowercase letter';
  if (!/[A-Z]/.test(password)) return 'Password must contain an uppercase letter';
  if (!/[0-9]/.test(password)) return 'Password must contain a number';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must contain a special character';
  return null;
}

function validateEmail(rawEmail) {
  const email = asTrimmedString(rawEmail).toLowerCase();
  const error = email.length > 255 || !EMAIL_REGEX.test(email) ? 'Please enter a valid email address' : null;
  return { email, error };
}

function validateRegistration(body) {
  const errors = {};

  const username = asTrimmedString(body.username);
  const { email, error: emailError } = validateEmail(body.email);
  const fullName = asTrimmedString(body.fullName);
  const password = asString(body.password);
  const confirmPassword = asString(body.confirmPassword);

  if (!USERNAME_REGEX.test(username)) {
    errors.username = 'Username must be 3-50 characters: letters, numbers or underscore';
  }
  if (emailError) errors.email = emailError;
  if (fullName.length > 100) errors.fullName = 'Full name must be at most 100 characters';

  const passwordError = validatePasswordStrength(password);
  if (passwordError) errors.password = passwordError;
  if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match';

  return {
    errors,
    data: { username, email, password, fullName: fullName || null },
  };
}

// PATCH semantics: only validate fields that were actually sent
function validateProfileUpdate(body) {
  const errors = {};
  const data = {};

  for (const field of PROFILE_FIELDS) {
    if (!Object.hasOwn(body, field)) continue;

    if (field === 'email') {
      const { email, error } = validateEmail(body.email);
      if (error) errors.email = error;
      else data.email = email;
      continue;
    }

    const value = asTrimmedString(body[field]);
    if (value.length > 100) errors[field] = 'Must be at most 100 characters';
    else data[field] = value || null; // empty string -> NULL in the database
  }

  return { errors, data };
}

function validatePasswordChange(body) {
  const errors = {};

  const currentPassword = asString(body.currentPassword);
  const newPassword = asString(body.newPassword);
  const confirmNewPassword = asString(body.confirmNewPassword);

  if (!currentPassword) errors.currentPassword = 'Please enter your current password';

  const strengthError = validatePasswordStrength(newPassword);
  if (strengthError) errors.newPassword = strengthError;
  else if (newPassword === currentPassword)
    errors.newPassword = 'New password must be different from the current password';

  if (newPassword !== confirmNewPassword) errors.confirmNewPassword = 'Passwords do not match';

  return { errors, data: { currentPassword, newPassword } };
}

module.exports = {
  validateRegistration,
  validateProfileUpdate,
  validatePasswordChange,
  validatePasswordStrength,
};
