// Shared helpers for logged-in pages
window.AccessHub = {
  // fetch wrapper: JSON in/out + automatic redirect on 401
  async api(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.body) headers['Content-Type'] = 'application/json';

    const response = await fetch(url, { ...options, headers });

    if (response.status === 401) {
      window.location.href = '/login.html?reason=session-expired';
      return null;
    }

    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  },

  async logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login.html?reason=logged-out';
  },

  // Fill the top navigation bar for the current user
  initNav(user, activePage) {
    document.getElementById('navUser').textContent = user.username;
    if (user.role === 'admin') document.getElementById('navAdmin').hidden = false;

    document.querySelectorAll('[data-nav]').forEach((link) => {
      if (link.dataset.nav === activePage) link.classList.add('active');
    });

    document.getElementById('logoutBtn').addEventListener('click', AccessHub.logout);
  },

  formatDate(value) {
    return value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Never';
  },

  // Date only, for narrow table columns (the full timestamp goes in the cell's tooltip)
  formatDay(value) {
    return value ? new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Never';
  },

  showMessage(element, text, type) {
    element.textContent = text; // textContent prevents XSS
    element.className = `message ${type}`;
  },

  clearFormErrors(form, messageElement) {
    if (messageElement) {
      messageElement.className = 'message';
      messageElement.textContent = '';
    }
    form.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });
    form.querySelectorAll('input.invalid').forEach((el) => el.classList.remove('invalid'));
  },

  showFieldErrors(form, errors) {
    Object.entries(errors).forEach(([field, message]) => {
      const input = form.querySelector(`[name="${field}"]`);
      const errorEl = form.querySelector(`[data-error-for="${field}"]`);
      if (input) input.classList.add('invalid');
      if (errorEl) errorEl.textContent = message;
    });
  },
};
