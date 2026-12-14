(async function initDashboard() {
  const result = await AccessHub.api('/api/profile');
  if (!result) return;

  const profile = result.data.profile;
  AccessHub.initNav(profile, 'dashboard');

  const location = [profile.city, profile.state, profile.country].filter(Boolean).join(', ');

  document.getElementById('welcomeName').textContent = profile.fullName || profile.username;
  document.getElementById('pUsername').textContent = profile.username;
  document.getElementById('pEmail').textContent = profile.email;
  document.getElementById('pRole').textContent = profile.role;
  document.getElementById('pLocation').textContent = location || 'Not set';
  document.getElementById('pCreated').textContent = AccessHub.formatDate(profile.createdAt);
  document.getElementById('pLastLogin').textContent = AccessHub.formatDate(profile.lastLoginAt);
  document.getElementById('pUpdated').textContent = AccessHub.formatDate(profile.updatedAt);
})();
