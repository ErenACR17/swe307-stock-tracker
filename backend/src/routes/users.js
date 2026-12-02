const router = require('express').Router();
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const { authenticate, requireRole } = require('../middleware/auth');
const { parsePositiveInt } = require('../utils/validate');

router.get('/', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
    });
    res.json(users);
  } catch (err) { next(err); }
});

router.patch('/:id/deactivate', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'id');
    if (id === req.user.id) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Managers cannot deactivate their own account.');
    }
    const updated = await prisma.user.update({
      where: { id },
      data: { isActive: false },
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
    });
    res.json(updated);
  } catch (err) { next(err); }
});

module.exports = router;