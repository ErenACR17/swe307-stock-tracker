// Routes: path + middleware -> controller (docs/api-endpoints.md, section 9).
const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const users = require('../controllers/userController');

router.get('/', authenticate, requireRole('MANAGER'), users.list);
router.patch('/:id/deactivate', authenticate, requireRole('MANAGER'), users.deactivate);

module.exports = router;
