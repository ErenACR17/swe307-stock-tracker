// Routes: path + middleware -> controller (docs/api-endpoints.md, section 2).
const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const auth = require('../controllers/authController');

router.post('/login', auth.login);
router.get('/me', authenticate, auth.me);

module.exports = router;
