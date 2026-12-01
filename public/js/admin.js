async function loadStats() {
  const response = await fetch('/api/admin/stats');

  if (response.status === 401) {
    window.location.href = '/login.html?reason=session-expired';
    return;
  }
  if (response.status === 403) {
    window.location.href = '/dashboard';
    return;
  }

  const { stats } = await response.json();
  Object.entries(stats).forEach(([key, value]) => {
    const el = document.getElementById(key);
    if (el) el.textContent = value;
  });
}

(async function initAdmin() {
  const user = await AccessHub.getCurrentUser();
  if (!user) return;
  document.getElementById('adminName').textContent = user.fullName || user.username;
  await loadStats();
})();

document.getElementById('refreshBtn').addEventListener('click', loadStats);
document.getElementById('logoutBtn').addEventListener('click', AccessHub.logout);