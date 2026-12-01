(async function initDashboard() {
  try {
    const user = await AccessHub.getCurrentUser();
    if (!user) return;

    document.getElementById('welcomeName').textContent = user.fullName || user.username;
    document.getElementById('roleBadge').textContent = user.role;
    document.getElementById('userInfo').textContent = JSON.stringify(user, null, 2);

    // UI convenience only: the server still protects /admin
    if (user.role === 'admin') {
      document.getElementById('adminLink').hidden = false;
    }
  } catch (err) {
    document.getElementById('userInfo').textContent = 'Could not load user. Is the server running?';
  }
})();

document.getElementById('logoutBtn').addEventListener('click', AccessHub.logout);