const form = document.getElementById('loginForm');
const messageBox = document.getElementById('formMessage');
const submitBtn = document.getElementById('submitBtn');
const FIELDS = ['identifier', 'password'];

function homePathFor(user) {
  return user.role === 'admin' ? '/admin' : '/dashboard';
}

function showMessage(text, type) {
  messageBox.textContent = text;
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

function showFieldError(field, message) {
  document.getElementById(`error-${field}`).textContent = message;
  document.getElementById(field).classList.add('invalid');
}

// If already logged in, go to the right home page
(async function redirectIfLoggedIn() {
  try {
    const response = await fetch('/api/auth/me');
    if (response.ok) {
      const data = await response.json();
      window.location.href = homePathFor(data.user);
    }
  } catch (err) {
    // server not reachable: stay on login page
  }
})();

const reason = new URLSearchParams(window.location.search).get('reason');
if (reason === 'logged-out') showMessage('You have been logged out.', 'success');
if (reason === 'session-expired') showMessage('Your session has expired. Please log in again.', 'error');
if (reason === 'login-required') showMessage('Please log in to continue.', 'error');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const values = Object.fromEntries(new FormData(form));
  let hasError = false;

  if (!values.identifier.trim()) {
    showFieldError('identifier', 'Please enter your username or email');
    hasError = true;
  }
  if (!values.password) {
    showFieldError('password', 'Please enter your password');
    hasError = true;
  }
  if (hasError) return;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Logging in...';

  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await response.json();

    if (!response.ok) {
      showMessage(data.message || 'Login failed', 'error');
      form.password.value = '';
      return;
    }

    window.location.href = homePathFor(data.user);
  } catch (err) {
    showMessage('Network error. Is the server running?', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Log In';
  }
});
