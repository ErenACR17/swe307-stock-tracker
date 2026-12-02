const router = require('express').Router();
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleStockChanged } = require('../patterns/lowStockObserver');

const TRANSITIONS = {
  DRAFT: ['SENT', 'CANCELLED'],
  SENT: ['CONFIRMED', 'DELIVERED', 'CANCELLED'],
  CONFIRMED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

const fmtOrder = (o) => ({
  id: o.id, supplierId: o.supplierId, supplierName: o.supplier?.name || null,
  createdById: o.createdById, createdByName: o.createdBy?.name || null,
  status: o.status, totalAmount: Number(o.totalAmount), createdAt: o.createdAt, updatedAt: o.updatedAt,
  items: o.items.map((i) => ({ id: i.id, productId: i.productId, productName: i.product?.name || null, quantity: i.quantity, unitCost: Number(i.unitCost) })),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status, supplierId } = req.query;
    const where = {};
    if (status) {
      const list = status.split(',').map((s) => s.trim()).filter(Boolean);
      where.status = list.length > 1 ? { in: list } : list[0];
    }
    if (supplierId) where.supplierId = Number(supplierId);
    const orders = await prisma.purchaseOrder.findMany({
      where, orderBy: { createdAt: 'desc' },
      include: { supplier: true, createdBy: true, items: { include: { product: true } } },
    });
    res.json(orders.map(fmtOrder));
  } catch (err) { next(err); }
});

router.post('/', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const { supplierId, items } = req.body;
    if (!supplierId || !Array.isArray(items) || items.length === 0) throw new AppError(400, 'VALIDATION_ERROR', 'supplierId and at least one item are required.');
    for (const item of items) {
      if (!item.productId || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0 || Number(item.unitCost) < 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Each item must have productId, quantity > 0 and unitCost >= 0.');
      }
    }
    const totalAmount = items.reduce((sum, i) => sum + Number(i.quantity) * Number(i.unitCost), 0);
    const created = await prisma.purchaseOrder.create({
      data: {
        supplierId: Number(supplierId), createdById: req.user.id, status: 'DRAFT', totalAmount,
        items: { create: items.map((i) => ({ productId: Number(i.productId), quantity: Number(i.quantity), unitCost: Number(i.unitCost) })) },
      },
      include: { supplier: true, createdBy: true, items: { include: { product: true } } },
    });
    res.status(201).json(fmtOrder(created));
  } catch (err) { next(err); }
});

router.patch('/:id/status', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    const order = await prisma.purchaseOrder.findUnique({ where: { id }, include: { items: true } });
    if (!order) throw new AppError(404, 'NOT_FOUND', 'Purchase order not found.');
    if (!TRANSITIONS[order.status]?.includes(status)) {
      throw new AppError(400, 'INVALID_TRANSITION', `Cannot transition order from ${order.status} to ${status}.`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.purchaseOrder.update({
        where: { id }, data: { status },
        include: { supplier: true, createdBy: true, items: { include: { product: true } } },
      });
      if (status === 'DELIVERED') {
        for (const item of order.items) {
          await tx.stockMovement.create({ data: { productId: item.productId, userId: req.user.id, type: 'IN', quantity: item.quantity, note: `Order #${order.id} received` } });
          await tx.product.update({ where: { id: item.productId }, data: { currentStock: { increment: item.quantity } } });
        }
      }
      return saved;
    });

    if (status === 'DELIVERED') {
      for (const item of order.items) await handleStockChanged(item.productId);
    }
    res.json(fmtOrder(updated));
  } catch (err) { next(err); }
});

module.exports = router;