const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const { authenticate } = require('../middleware/auth');

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) throw new AppError(400, 'VALIDATION_ERROR', 'Email and password are required.');
    const user = await prisma.user.findFirst({ where: { email: { equals: String(email).trim(), mode: 'insensitive' } } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password.');
    }
    if (!user.isActive) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account is deactivated.');
    }
    const payload = { id: user.id, name: user.name, email: user.email, role: user.role };
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user: payload });
  } catch (err) { next(err); }
});

router.get('/me', authenticate, (req, res) => res.json(req.user));

module.exports = router;