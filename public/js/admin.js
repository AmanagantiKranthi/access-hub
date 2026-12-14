const state = {
  page: 1,
  pageSize: 10,
  search: '',
  role: '',
  status: '',
  sortBy: 'createdAt',
  sortDir: 'desc',
  currentUser: null,
  editingUser: null,
  deletingUser: null,
};

const pageMessage = document.getElementById('pageMessage');
const usersBody = document.getElementById('usersBody');
const pageInfo = document.getElementById('pageInfo');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');

const userDialog = document.getElementById('userDialog');
const userForm = document.getElementById('userForm');
const dialogTitle = document.getElementById('dialogTitle');
const dialogMessage = document.getElementById('dialogMessage');
const selfNote = document.getElementById('selfNote');
const passwordHint = document.getElementById('passwordHint');
const saveBtn = document.getElementById('saveBtn');

const deleteDialog = document.getElementById('deleteDialog');
const deleteName = document.getElementById('deleteName');
const deleteMessage = document.getElementById('deleteMessage');
const deleteConfirmBtn = document.getElementById('deleteConfirmBtn');

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const USERNAME_REGEX = /^[A-Za-z0-9_]{3,50}$/;

// ------------------------------------------------------------ helpers

let flashTimer;
function flash(text, type = 'success') {
  AccessHub.showMessage(pageMessage, text, type);
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    pageMessage.className = 'message';
    pageMessage.textContent = '';
  }, 4000);
}

function redirectIfForbidden(result) {
  if (result.status === 403) {
    window.location.href = '/dashboard';
    return true;
  }
  return false;
}

function textCell(text) {
  const td = document.createElement('td');
  td.textContent = text; // textContent: user data can never inject HTML
  return td;
}

function badge(text, className) {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  return span;
}

function smallButton(text, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `btn-small ${className}`;
  button.textContent = text;
  return button;
}

// ------------------------------------------------------------ loading

async function loadStats() {
  const result = await AccessHub.api('/api/admin/stats');
  if (!result || redirectIfForbidden(result) || !result.ok) return;

  Object.entries(result.data.stats).forEach(([key, value]) => {
    const el = document.getElementById(key);
    if (el) el.textContent = value;
  });
}

function buildQueryString() {
  const params = new URLSearchParams({
    page: state.page,
    pageSize: state.pageSize,
    sortBy: state.sortBy,
    sortDir: state.sortDir,
  });
  if (state.search) params.set('search', state.search);
  if (state.role) params.set('role', state.role);
  if (state.status) params.set('status', state.status);
  return params.toString();
}

async function loadUsers() {
  const result = await AccessHub.api(`/api/admin/users?${buildQueryString()}`);
  if (!result || redirectIfForbidden(result)) return;

  if (!result.ok) {
    flash(result.data.message || 'Could not load users', 'error');
    return;
  }

  // If the current page became empty (e.g. after a delete), go back one page
  const { users, pagination } = result.data;
  if (users.length === 0 && pagination.page > 1) {
    state.page = pagination.totalPages;
    await loadUsers();
    return;
  }

  renderUsers(users);
  renderPagination(pagination);
}

async function refreshAll() {
  await Promise.all([loadUsers(), loadStats()]);
}

// ------------------------------------------------------------ rendering

function renderUsers(users) {
  usersBody.replaceChildren();

  if (users.length === 0) {
    const tr = document.createElement('tr');
    const td = textCell('No users found');
    td.colSpan = 9;
    td.className = 'empty';
    tr.append(td);
    usersBody.append(tr);
    return;
  }

  for (const user of users) {
    const isSelf = user.id === state.currentUser.id;
    const tr = document.createElement('tr');

    const usernameCell = textCell(user.username);
    if (isSelf) usernameCell.append(' ', badge('you', 'badge badge-muted'));

    const roleCell = document.createElement('td');
    roleCell.append(badge(user.role, user.role === 'admin' ? 'badge badge-admin' : 'badge'));

    const statusCell = document.createElement('td');
    statusCell.append(
      badge(user.isActive ? 'active' : 'disabled', user.isActive ? 'status status-active' : 'status status-disabled')
    );

    const actionsCell = document.createElement('td');
    actionsCell.className = 'actions-cell';

    const editBtn = smallButton('Edit', 'btn-secondary');
    editBtn.addEventListener('click', () => openEditDialog(user));

    const deleteBtn = smallButton('Delete', 'btn-danger');
    if (isSelf) {
      deleteBtn.disabled = true;
      deleteBtn.title = 'You cannot delete your own account';
    } else {
      deleteBtn.addEventListener('click', () => openDeleteDialog(user));
    }

    actionsCell.append(editBtn, deleteBtn);

    const createdCell = textCell(AccessHub.formatDay(user.createdAt));
    createdCell.title = AccessHub.formatDate(user.createdAt);

    tr.append(
      textCell(user.id),
      usernameCell,
      textCell(user.email),
      textCell(user.fullName || '-'),
      roleCell,
      statusCell,
      textCell(AccessHub.formatDate(user.lastLoginAt)),
      createdCell,
      actionsCell
    );
    usersBody.append(tr);
  }
}

function renderPagination({ page, totalPages, total }) {
  pageInfo.textContent = `Page ${page} of ${totalPages} · ${total} user(s)`;
  prevBtn.disabled = page <= 1;
  nextBtn.disabled = page >= totalPages;
}

function updateSortIndicators() {
  document.querySelectorAll('th[data-sort]').forEach((th) => {
    th.classList.remove('sort-asc', 'sort-desc');
    if (th.dataset.sort === state.sortBy) th.classList.add(`sort-${state.sortDir}`);
  });
}

// ------------------------------------------------------------ toolbar

let searchTimer;
document.getElementById('searchInput').addEventListener('input', (event) => {
  clearTimeout(searchTimer);
  // Debounce: wait 300ms after the user stops typing before calling the API
  searchTimer = setTimeout(() => {
    state.search = event.target.value.trim();
    state.page = 1;
    loadUsers();
  }, 300);
});

document.getElementById('roleFilter').addEventListener('change', (event) => {
  state.role = event.target.value;
  state.page = 1;
  loadUsers();
});

document.getElementById('statusFilter').addEventListener('change', (event) => {
  state.status = event.target.value;
  state.page = 1;
  loadUsers();
});

document.getElementById('pageSizeSelect').addEventListener('change', (event) => {
  state.pageSize = Number(event.target.value);
  state.page = 1;
  loadUsers();
});

document.querySelectorAll('th[data-sort]').forEach((th) => {
  th.addEventListener('click', () => {
    const field = th.dataset.sort;
    if (state.sortBy === field) {
      state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      state.sortBy = field;
      state.sortDir = 'asc';
    }
    state.page = 1;
    updateSortIndicators();
    loadUsers();
  });
});

prevBtn.addEventListener('click', () => {
  state.page -= 1;
  loadUsers();
});

nextBtn.addEventListener('click', () => {
  state.page += 1;
  loadUsers();
});

// ------------------------------------------------------------ create / edit

function resetUserForm() {
  userForm.reset();
  AccessHub.clearFormErrors(userForm, dialogMessage);
  userForm.querySelectorAll('select.invalid').forEach((el) => el.classList.remove('invalid'));
}

function openCreateDialog() {
  state.editingUser = null;
  resetUserForm();

  const f = userForm.elements;
  dialogTitle.textContent = 'New User';
  f.username.readOnly = false;
  f.role.disabled = false;
  f.isActive.disabled = false;
  f.isActive.checked = true;
  selfNote.hidden = true;
  passwordHint.textContent = 'Required. Min 8 chars, with uppercase, lowercase, number and special character';
  saveBtn.textContent = 'Create User';

  userDialog.showModal();
  f.username.focus();
}

function openEditDialog(user) {
  state.editingUser = user;
  resetUserForm();

  const f = userForm.elements;
  const isSelf = user.id === state.currentUser.id;

  dialogTitle.textContent = `Edit User: ${user.username}`;
  f.username.value = user.username;
  f.username.readOnly = true;
  f.email.value = user.email;
  f.fullName.value = user.fullName || '';
  f.city.value = user.city || '';
  f.state.value = user.state || '';
  f.country.value = user.country || '';
  f.role.value = user.role;
  f.isActive.checked = user.isActive;

  f.role.disabled = isSelf;
  f.isActive.disabled = isSelf;
  selfNote.hidden = !isSelf;

  passwordHint.textContent =
    'Leave blank to keep the current password. Setting a new one logs the user out everywhere.';
  saveBtn.textContent = 'Save Changes';

  userDialog.showModal();
  f.email.focus();
}

userForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  AccessHub.clearFormErrors(userForm, dialogMessage);

  const f = userForm.elements;
  const isEdit = Boolean(state.editingUser);
  const isSelf = isEdit && state.editingUser.id === state.currentUser.id;

  const payload = {
    email: f.email.value,
    fullName: f.fullName.value,
    city: f.city.value,
    state: f.state.value,
    country: f.country.value,
  };
  if (!isEdit) payload.username = f.username.value;
  if (!isSelf) {
    payload.role = f.role.value;
    payload.isActive = f.isActive.checked;
  }
  if (f.password.value) payload.password = f.password.value;

  // Quick client-side checks (the server validates everything again)
  const errors = {};
  if (!isEdit && !USERNAME_REGEX.test(payload.username.trim())) {
    errors.username = 'Username must be 3-50 characters: letters, numbers or underscore';
  }
  if (!EMAIL_REGEX.test(payload.email.trim())) {
    errors.email = 'Please enter a valid email address';
  }
  if (!isEdit && !payload.password) {
    errors.password = 'Password is required for new users';
  }
  if (Object.keys(errors).length > 0) {
    AccessHub.showFieldErrors(userForm, errors);
    return;
  }

  saveBtn.disabled = true;

  try {
    const url = isEdit ? `/api/admin/users/${state.editingUser.id}` : '/api/admin/users';
    const result = await AccessHub.api(url, {
      method: isEdit ? 'PATCH' : 'POST',
      body: JSON.stringify(payload),
    });
    if (!result || redirectIfForbidden(result)) return;

    if (!result.ok) {
      AccessHub.showMessage(dialogMessage, result.data.message || 'Save failed', 'error');
      if (result.data.details) AccessHub.showFieldErrors(userForm, result.data.details);
      return;
    }

    userDialog.close();
    const name = result.data.user.username;
    flash(isEdit ? `User "${name}" updated.` : `User "${name}" created.`);
    await refreshAll();
  } catch (err) {
    AccessHub.showMessage(dialogMessage, 'Network error. Is the server running?', 'error');
  } finally {
    saveBtn.disabled = false;
  }
});

document.getElementById('newUserBtn').addEventListener('click', openCreateDialog);
document.getElementById('cancelBtn').addEventListener('click', () => userDialog.close());

// ------------------------------------------------------------ delete

function openDeleteDialog(user) {
  state.deletingUser = user;
  deleteName.textContent = user.username;
  deleteMessage.className = 'message';
  deleteMessage.textContent = '';
  deleteDialog.showModal();
}

deleteConfirmBtn.addEventListener('click', async () => {
  const user = state.deletingUser;
  if (!user) return;

  deleteConfirmBtn.disabled = true;

  try {
    const result = await AccessHub.api(`/api/admin/users/${user.id}`, { method: 'DELETE' });
    if (!result || redirectIfForbidden(result)) return;

    if (!result.ok) {
      AccessHub.showMessage(deleteMessage, result.data.message || 'Delete failed', 'error');
      return;
    }

    deleteDialog.close();
    flash(result.data.message);
    await refreshAll();
  } catch (err) {
    AccessHub.showMessage(deleteMessage, 'Network error. Is the server running?', 'error');
  } finally {
    deleteConfirmBtn.disabled = false;
  }
});

document.getElementById('deleteCancelBtn').addEventListener('click', () => deleteDialog.close());

// ------------------------------------------------------------ init

(async function initAdmin() {
  const result = await AccessHub.api('/api/auth/me');
  if (!result) return;

  state.currentUser = result.data.user;
  AccessHub.initNav(state.currentUser, 'admin');
  updateSortIndicators();
  await refreshAll();
})();
