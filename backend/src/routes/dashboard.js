// Routes: path + middleware -> controller (docs/api-endpoints.md, section 3).
const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const dashboard = require('../controllers/dashboardController');

router.get('/summary', authenticate, dashboard.summary);

module.exports = router;
