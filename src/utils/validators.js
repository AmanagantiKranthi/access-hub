// Rules mirror the database CHECK constraints in db/schema.sql
const USERNAME_REGEX = /^[A-Za-z0-9_]{3,50}$/;
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function asTrimmedString(value) {
  return typeof value === 'string' ? value.trim() : '';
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

function validateRegistration(body) {
  const errors = {};

  const username = asTrimmedString(body.username);
  const email = asTrimmedString(body.email).toLowerCase();
  const fullName = asTrimmedString(body.fullName);
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (!USERNAME_REGEX.test(username)) {
    errors.username = 'Username must be 3-50 characters: letters, numbers or underscore';
  }

  if (email.length > 255 || !EMAIL_REGEX.test(email)) {
    errors.email = 'Please enter a valid email address';
  }

  if (fullName.length > 100) {
    errors.fullName = 'Full name must be at most 100 characters';
  }

  const passwordError = validatePasswordStrength(password);
  if (passwordError) {
    errors.password = passwordError;
  }

  if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  return {
    errors,
    data: { username, email, password, fullName: fullName || null },
  };
}

module.exports = { validateRegistration, validatePasswordStrength };