// Routes: path + middleware -> controller (docs/api-endpoints.md, section 5).
// There is no PUT or DELETE: stock movements are never edited or deleted (NFR-D2).
const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const movements = require('../controllers/stockMovementController');

router.get('/', authenticate, movements.list);
router.post('/', authenticate, movements.create);

module.exports = router;
