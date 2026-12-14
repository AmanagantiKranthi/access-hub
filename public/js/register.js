const form = document.getElementById('registerForm');
const messageBox = document.getElementById('formMessage');
const submitBtn = document.getElementById('submitBtn');
const FIELDS = ['username', 'email', 'fullName', 'password', 'confirmPassword'];

function showMessage(text, type) {
  messageBox.textContent = text; // textContent (not innerHTML) prevents XSS
  messageBox.className = `message ${type}`;
}

function clearErrors() {
  messageBox.className = 'message';
  messageBox.textContent = '';
  FIELDS.forEach((field) => {
    document.getElementById(`error-${field}`).textContent = '';
    document.getElementById(field).classList.remove('invalid');
  });
}

function showFieldErrors(errors) {
  Object.entries(errors).forEach(([field, message]) => {
    const errorEl = document.getElementById(`error-${field}`);
    const inputEl = document.getElementById(field);
    if (errorEl) errorEl.textContent = message;
    if (inputEl) inputEl.classList.add('invalid');
  });
}

// Client-side validation = fast feedback. The server validates again (never trust the client).
function validate(values) {
  const errors = {};
  const password = values.password;

  if (!/^[A-Za-z0-9_]{3,50}$/.test(values.username.trim())) {
    errors.username = 'Username must be 3-50 characters: letters, numbers or underscore';
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address';
  }
  if (password.length < 8) errors.password = 'Password must be at least 8 characters';
  else if (!/[a-z]/.test(password)) errors.password = 'Password must contain a lowercase letter';
  else if (!/[A-Z]/.test(password)) errors.password = 'Password must contain an uppercase letter';
  else if (!/[0-9]/.test(password)) errors.password = 'Password must contain a number';
  else if (!/[^A-Za-z0-9]/.test(password)) errors.password = 'Password must contain a special character';

  if (password !== values.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }
  return errors;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault(); // stop the browser's default full-page form submit
  clearErrors();

  const values = Object.fromEntries(new FormData(form));
  const errors = validate(values);

  if (Object.keys(errors).length > 0) {
    showFieldErrors(errors);
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Creating account...';

  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await response.json();

    if (!response.ok) {
      showMessage(data.message || 'Registration failed', 'error');
      if (data.details) showFieldErrors(data.details);
      return;
    }

    showMessage(`Welcome, ${data.user.username}! Your account was created. You can now log in.`, 'success');
    form.reset();
  } catch (err) {
    showMessage('Network error. Is the server running?', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Create Account';
  }
});
