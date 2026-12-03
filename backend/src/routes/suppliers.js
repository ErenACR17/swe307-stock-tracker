const router = require('express').Router();
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const { authenticate, requireRole } = require('../middleware/auth');
const { parsePositiveInt, parseNonNegativeInt } = require('../utils/validate');

router.get('/', authenticate, async (req, res, next) => {
  try { res.json(await prisma.supplier.findMany({ orderBy: { id: 'asc' } })); } catch (err) { next(err); }
});

router.post('/', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const { name, contactName, email, phone, leadTimeDays = 3 } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) throw new AppError(400, 'VALIDATION_ERROR', 'Supplier name is required.');
    const leadDays = parseNonNegativeInt(leadTimeDays, 'leadTimeDays');
    res.status(201).json(await prisma.supplier.create({ data: { name: name.trim(), contactName, email, phone, leadTimeDays: leadDays } }));
  } catch (err) { next(err); }
});

router.put('/:id', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'id');
    const { name, contactName, email, phone, leadTimeDays } = req.body;
    if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Supplier name cannot be empty.');
    }
    const leadDays = leadTimeDays !== undefined ? parseNonNegativeInt(leadTimeDays, 'leadTimeDays') : undefined;
    res.json(await prisma.supplier.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        contactName,
        email,
        phone,
        ...(leadDays !== undefined && { leadTimeDays: leadDays }),
      },
    }));
  } catch (err) { next(err); }
});

router.delete('/:id', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'id');
    await prisma.supplier.delete({ where: { id } });
    res.status(204).send();
  } catch (err) { next(err); }
});

module.exports = router;