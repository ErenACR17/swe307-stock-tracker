// Routes: path + middleware -> controller (docs/api-endpoints.md, section 4).
const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const products = require('../controllers/productController');

router.get('/', authenticate, products.list);
router.get('/barcode/:barcode', authenticate, products.getByBarcode);
router.get('/:id', authenticate, products.getById);
router.post('/', authenticate, requireRole('MANAGER'), products.create);
router.put('/:id', authenticate, requireRole('MANAGER'), products.update);
router.delete('/:id', authenticate, requireRole('MANAGER'), products.deactivate);

module.exports = router;
