const router = require('express').Router();
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const { authenticate } = require('../middleware/auth');
const { handleStockChanged } = require('../patterns/lowStockObserver');

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { productId, type, limit = 50 } = req.query;
    const where = {};
    if (productId) where.productId = Number(productId);
    if (type) where.type = type;

    const movements = await prisma.stockMovement.findMany({
      where,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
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
    const qty = Number(quantity);
    if (!productId || !['IN', 'OUT', 'WRITE_OFF'].includes(type) || !Number.isInteger(qty) || qty <= 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Valid productId, type (IN|OUT|WRITE_OFF) and positive integer quantity are required.');
    }

    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: Number(productId) } });
      if (!product) throw new AppError(404, 'NOT_FOUND', 'Product not found.');
      if (!product.isActive) throw new AppError(400, 'PRODUCT_INACTIVE', 'Cannot record stock movement for a deactivated product.');

      if ((type === 'OUT' || type === 'WRITE_OFF') && qty > product.currentStock) {
        throw new AppError(400, 'INSUFFICIENT_STOCK', `Cannot deduct ${qty} units; only ${product.currentStock} units in stock for product ID ${product.id}.`);
      }

      const delta = type === 'IN' ? qty : -qty;
      const updatedProduct = await tx.product.update({
        where: { id: product.id },
        data: { currentStock: product.currentStock + delta },
      });

      const movement = await tx.stockMovement.create({
        data: { productId: product.id, userId: req.user.id, type, quantity: qty, note: note || null },
      });

      return { movement, updatedStock: updatedProduct.currentStock };
    });

    const lowStockAlertTriggered = await handleStockChanged(Number(productId));
    res.status(201).json({ ...result, lowStockAlertTriggered });
  } catch (err) { next(err); }
});

module.exports = router;