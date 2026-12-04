// Routes: path + middleware -> controller (docs/api-endpoints.md, section 6).
const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const suppliers = require('../controllers/supplierController');

router.get('/', authenticate, suppliers.list);
router.post('/', authenticate, requireRole('MANAGER'), suppliers.create);
router.put('/:id', authenticate, requireRole('MANAGER'), suppliers.update);
router.delete('/:id', authenticate, requireRole('MANAGER'), suppliers.remove);

module.exports = router;
