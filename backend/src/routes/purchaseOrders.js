// Routes: path + middleware -> controller (docs/api-endpoints.md, section 7).
const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const orders = require('../controllers/purchaseOrderController');

router.get('/', authenticate, orders.list);
router.post('/', authenticate, requireRole('MANAGER'), orders.create);
router.patch('/:id/status', authenticate, requireRole('MANAGER'), orders.changeStatus);

module.exports = router;
