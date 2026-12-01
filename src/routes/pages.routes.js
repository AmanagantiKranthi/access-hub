const path = require('path');
const { Router } = require('express');
const { requirePageAuth, requirePageRole } = require('../middleware/auth');

const PRIVATE_DIR = path.join(__dirname, '..', '..', 'private');
const router = Router();

// Any logged-in user
router.get('/dashboard', requirePageAuth, (req, res) => {
  res.sendFile(path.join(PRIVATE_DIR, 'dashboard.html'));
});

// Admins only
router.get('/admin', requirePageAuth, requirePageRole('admin'), (req, res) => {
  res.sendFile(path.join(PRIVATE_DIR, 'admin.html'));
});

module.exports = router;