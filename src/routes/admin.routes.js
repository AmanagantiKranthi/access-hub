const { Router } = require('express');
const { getStats } = require('../controllers/admin.controller');
const {
  listUsers,
  getUser,
  createUser,
  updateUser,
  deleteUser,
} = require('../controllers/adminUser.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = Router();

// Every route in this file: logged in AND admin
router.use(requireAuth, requireRole('admin'));

router.get('/stats', getStats);            // GET    /api/admin/stats

router.get('/users', listUsers);           // GET    /api/admin/users
router.get('/users/:id', getUser);         // GET    /api/admin/users/:id
router.post('/users', createUser);         // POST   /api/admin/users
router.patch('/users/:id', updateUser);    // PATCH  /api/admin/users/:id
router.delete('/users/:id', deleteUser);   // DELETE /api/admin/users/:id

module.exports = router;