const router = require('express').Router();
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const { authenticate, requireRole } = require('../middleware/auth');

router.get('/', authenticate, async (req, res, next) => {
  try { res.json(await prisma.supplier.findMany({ orderBy: { id: 'asc' } })); } catch (err) { next(err); }
});

router.post('/', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const { name, contactName, email, phone, leadTimeDays = 3 } = req.body;
    if (!name || Number(leadTimeDays) < 0) throw new AppError(400, 'VALIDATION_ERROR', 'Valid name and non-negative leadTimeDays are required.');
    res.status(201).json(await prisma.supplier.create({ data: { name, contactName, email, phone, leadTimeDays: Number(leadTimeDays) } }));
  } catch (err) { next(err); }
});

router.put('/:id', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const { name, contactName, email, phone, leadTimeDays } = req.body;
    if (leadTimeDays !== undefined && Number(leadTimeDays) < 0) throw new AppError(400, 'VALIDATION_ERROR', 'leadTimeDays must be >= 0.');
    res.json(await prisma.supplier.update({
      where: { id: Number(req.params.id) },
      data: { name, contactName, email, phone, ...(leadTimeDays !== undefined && { leadTimeDays: Number(leadTimeDays) }) },
    }));
  } catch (err) { next(err); }
});

router.delete('/:id', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try { await prisma.supplier.delete({ where: { id: Number(req.params.id) } }); res.status(204).send(); } catch (err) { next(err); }
});

module.exports = router;