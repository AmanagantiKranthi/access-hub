const path = require('path');
const { Router } = require('express');
const { requirePageAuth, requirePageRole } = require('../middleware/auth');

const PRIVATE_DIR = path.join(__dirname, '..', '..', 'private');
const router = Router();

function sendPrivatePage(fileName) {
  return (req, res) => res.sendFile(path.join(PRIVATE_DIR, fileName));
}

// Any logged-in user
router.get('/dashboard', requirePageAuth, sendPrivatePage('dashboard.html'));
router.get('/profile', requirePageAuth, sendPrivatePage('profile.html'));

// Admins only
router.get('/admin', requirePageAuth, requirePageRole('admin'), sendPrivatePage('admin.html'));

module.exports = router;
