async function loadCurrentUser() {
  try {
    const response = await fetch('/api/auth/me');

    if (response.status === 401) {
      window.location.href = '/login.html?reason=session-expired';
      return;
    }

    const data = await response.json();
    const user = data.user;

    document.getElementById('welcomeName').textContent = user.fullName || user.username;
    document.getElementById('userInfo').textContent = JSON.stringify(user, null, 2);
  } catch (err) {
    document.getElementById('userInfo').textContent = 'Could not load user. Is the server running?';
  }
}

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/login.html?reason=logged-out';
});

loadCurrentUser();