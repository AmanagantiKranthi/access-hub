// Shared helpers for logged-in pages
window.AccessHub = {
  async getCurrentUser() {
    const response = await fetch('/api/auth/me');
    if (response.status === 401) {
      window.location.href = '/login.html?reason=session-expired';
      return null;
    }
    const data = await response.json();
    return data.user;
  },

  async logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login.html?reason=logged-out';
  },

  homePathFor(user) {
    return user.role === 'admin' ? '/admin' : '/dashboard';
  },
};