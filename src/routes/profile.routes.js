const { Router } = require('express');
const { getProfile, updateProfile, changePassword } = require('../controllers/profile.controller');
const { requireAuth } = require('../middleware/auth');

const router = Router();

// Every route in this file requires a logged-in user (any role)
router.use(requireAuth);

router.get('/', getProfile);                 // GET   /api/profile
router.patch('/', updateProfile);            // PATCH /api/profile
router.patch('/password', changePassword);   // PATCH /api/profile/password

module.exports = router;