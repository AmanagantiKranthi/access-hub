async function loadStats() {
  const result = await AccessHub.api('/api/admin/stats');
  if (!result) return;

  if (result.status === 403) {
    window.location.href = '/dashboard';
    return;
  }

  Object.entries(result.data.stats).forEach(([key, value]) => {
    const el = document.getElementById(key);
    if (el) el.textContent = value;
  });
}

(async function initAdmin() {
  const result = await AccessHub.api('/api/auth/me');
  if (!result) return;

  AccessHub.initNav(result.data.user, 'admin');
  await loadStats();
})();

document.getElementById('refreshBtn').addEventListener('click', loadStats);