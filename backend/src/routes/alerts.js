// Routes: path + middleware -> controller (docs/api-endpoints.md, section 8).
const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const alerts = require('../controllers/alertController');

router.get('/alerts', authenticate, alerts.list);
router.patch('/alerts/:id/resolve', authenticate, requireRole('MANAGER'), alerts.resolve);
router.get('/reorder-suggestions', authenticate, requireRole('MANAGER'), alerts.suggestions);

module.exports = router;
