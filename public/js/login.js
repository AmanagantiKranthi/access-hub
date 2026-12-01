const form = document.getElementById('loginForm');
const messageBox = document.getElementById('formMessage');
const submitBtn = document.getElementById('submitBtn');
const FIELDS = ['identifier', 'password'];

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

// If already logged in, go straight to the dashboard
(async function redirectIfLoggedIn() {
  try {
    const response = await fetch('/api/auth/me');
    if (response.ok) window.location.href = '/dashboard.html';
  } catch (err) {
    // server not reachable: stay on login page
  }
})();

// Show a message passed from another page (e.g. after logout or session expiry)
const reason = new URLSearchParams(window.location.search).get('reason');
if (reason === 'logged-out') showMessage('You have been logged out.', 'success');
if (reason === 'session-expired') showMessage('Your session has expired. Please log in again.', 'error');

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

    window.location.href = '/dashboard.html';
  } catch (err) {
    showMessage('Network error. Is the server running?', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Log In';
  }
});