const { Router } = require('express');
const { register, login, logout, me } = require('../controllers/auth.controller');
const { requireAuth } = require('../middleware/auth');

const router = Router();

router.post('/register', register);  // POST /api/auth/register
router.post('/login', login);        // POST /api/auth/login
router.post('/logout', logout);      // POST /api/auth/logout
router.get('/me', requireAuth, me);  // GET  /api/auth/me

module.exports = router;