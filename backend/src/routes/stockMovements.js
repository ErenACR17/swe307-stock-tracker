const router = require('express').Router();
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const { authenticate } = require('../middleware/auth');
const { emitStockChanged } = require('../patterns/lowStockObserver');
const { VALID_MOVEMENT_TYPES, parsePositiveInt } = require('../utils/validate');

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { productId, type, limit = 50 } = req.query;
    const where = {};
    if (productId !== undefined) where.productId = parsePositiveInt(productId, 'productId');
    if (type !== undefined) {
      if (!VALID_MOVEMENT_TYPES.includes(type)) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid movement type.');
      where.type = type;
    }
    const take = parsePositiveInt(limit, 'limit');

    const movements = await prisma.stockMovement.findMany({
      where, take, orderBy: { createdAt: 'desc' },
      include: { product: { select: { name: true } }, user: { select: { name: true } } },
    });

    res.json(movements.map((m) => ({
      id: m.id, productId: m.productId, productName: m.product.name,
      userId: m.userId, userName: m.user.name, type: m.type,
      quantity: m.quantity, note: m.note, createdAt: m.createdAt,
    })));
  } catch (err) { next(err); }
});

router.post('/', authenticate, async (req, res, next) => {
  try {
    const { productId, type, quantity, note } = req.body;
    const pid = parsePositiveInt(productId, 'productId');
    const qty = parsePositiveInt(quantity, 'quantity');
    if (!VALID_MOVEMENT_TYPES.includes(type)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'type must be IN, OUT, or WRITE_OFF.');
    }

    const result = await prisma.$transaction(async (tx) => {
      if (type === 'IN') {
        const { count } = await tx.product.updateMany({
          where: { id: pid, isActive: true },
          data: { currentStock: { increment: qty } },
        });
        if (count === 0) {
          const existing = await tx.product.findUnique({ where: { id: pid } });
          if (!existing) throw new AppError(404, 'NOT_FOUND', 'Product not found.');
          throw new AppError(400, 'PRODUCT_INACTIVE', 'Cannot record stock movement for a deactivated product.');
        }
      } else {
        const { count } = await tx.product.updateMany({
          where: { id: pid, isActive: true, currentStock: { gte: qty } },
          data: { currentStock: { decrement: qty } },
        });
        if (count === 0) {
          const existing = await tx.product.findUnique({ where: { id: pid } });
          if (!existing) throw new AppError(404, 'NOT_FOUND', 'Product not found.');
          if (!existing.isActive) throw new AppError(400, 'PRODUCT_INACTIVE', 'Cannot record stock movement for a deactivated product.');
          throw new AppError(400, 'INSUFFICIENT_STOCK', `Cannot deduct ${qty} units; only ${existing.currentStock} units in stock for product ID ${existing.id}.`);
        }
      }

      const updatedProduct = await tx.product.findUnique({ where: { id: pid } });
      const movement = await tx.stockMovement.create({
        data: { productId: pid, userId: req.user.id, type, quantity: qty, note: note || null },
      });

      return { movement, updatedStock: updatedProduct.currentStock };
    });

    const lowStockAlertTriggered = await emitStockChanged(pid);
    res.status(201).json({ ...result, lowStockAlertTriggered });
  } catch (err) { next(err); }
});

module.exports = router;