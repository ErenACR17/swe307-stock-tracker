const router = require('express').Router();
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const { authenticate, requireRole } = require('../middleware/auth');
const { emitStockChanged } = require('../patterns/lowStockObserver');
const { VALID_ORDER_STATUSES, parsePositiveInt } = require('../utils/validate');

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
      for (const s of list) {
        if (!VALID_ORDER_STATUSES.includes(s)) throw new AppError(400, 'VALIDATION_ERROR', `Invalid order status: ${s}.`);
      }
      where.status = list.length > 1 ? { in: list } : list[0];
    }
    if (supplierId !== undefined) where.supplierId = parsePositiveInt(supplierId, 'supplierId');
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
    const sid = parsePositiveInt(supplierId, 'supplierId');
    if (!Array.isArray(items) || items.length === 0) throw new AppError(400, 'VALIDATION_ERROR', 'At least one item is required.');
    const parsedItems = items.map((item) => {
      const pid = parsePositiveInt(item.productId, 'item.productId');
      const qty = parsePositiveInt(item.quantity, 'item.quantity');
      if (item.unitCost === undefined || item.unitCost === null || (typeof item.unitCost === 'string' && item.unitCost.trim() === '') || typeof item.unitCost === 'boolean') {
        throw new AppError(400, 'VALIDATION_ERROR', 'item.unitCost is required and must be >= 0.');
      }
      const cost = Number(item.unitCost);
      if (!Number.isFinite(cost) || cost < 0) throw new AppError(400, 'VALIDATION_ERROR', 'item.unitCost must be >= 0.');
      return { productId: pid, quantity: qty, unitCost: cost };
    });

    const supplier = await prisma.supplier.findUnique({ where: { id: sid } });
    if (!supplier) throw new AppError(404, 'NOT_FOUND', 'Supplier not found.');

    const uniqueProductIds = [...new Set(parsedItems.map((i) => i.productId))];
    const products = await prisma.product.findMany({ where: { id: { in: uniqueProductIds } } });
    if (products.length !== uniqueProductIds.length) {
      throw new AppError(404, 'NOT_FOUND', 'One or more ordered products were not found.');
    }
    for (const p of products) {
      if (!p.isActive) {
        throw new AppError(400, 'PRODUCT_INACTIVE', `Product "${p.name}" (ID ${p.id}) is inactive and cannot be ordered.`);
      }
      if (p.supplierId !== sid) {
        throw new AppError(400, 'VALIDATION_ERROR', `Product "${p.name}" (ID ${p.id}) does not belong to supplier ID ${sid}.`);
      }
    }

    const totalAmount = parsedItems.reduce((sum, i) => sum + i.quantity * i.unitCost, 0);
    const created = await prisma.purchaseOrder.create({
      data: { supplierId: sid, createdById: req.user.id, status: 'DRAFT', totalAmount, items: { create: parsedItems } },
      include: { supplier: true, createdBy: true, items: { include: { product: true } } },
    });
    res.status(201).json(fmtOrder(created));
  } catch (err) { next(err); }
});

router.patch('/:id/status', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'id');
    const { status } = req.body;
    if (!VALID_ORDER_STATUSES.includes(status)) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid target status.');

    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.purchaseOrder.findUnique({ where: { id }, include: { items: true } });
      if (!order) throw new AppError(404, 'NOT_FOUND', 'Purchase order not found.');
      if (!TRANSITIONS[order.status]?.includes(status)) {
        throw new AppError(400, 'INVALID_TRANSITION', `Cannot transition order from ${order.status} to ${status}.`);
      }

      const { count } = await tx.purchaseOrder.updateMany({
        where: { id, status: order.status },
        data: { status },
      });
      if (count === 0) {
        throw new AppError(400, 'INVALID_TRANSITION', 'Order status was updated concurrently; please retry.');
      }

      if (status === 'DELIVERED') {
        for (const item of order.items) {
          const { count: prodUpdated } = await tx.product.updateMany({
            where: { id: item.productId, isActive: true },
            data: { currentStock: { increment: item.quantity } },
          });
          if (prodUpdated === 0) {
            const prod = await tx.product.findUnique({ where: { id: item.productId } });
            if (!prod) throw new AppError(404, 'NOT_FOUND', `Product ID ${item.productId} not found.`);
            throw new AppError(400, 'PRODUCT_INACTIVE', `Cannot deliver order: product "${prod.name}" is inactive.`);
          }
          await tx.stockMovement.create({ data: { productId: item.productId, userId: req.user.id, type: 'IN', quantity: item.quantity, note: `Order #${order.id} received` } });
        }
      }

      return tx.purchaseOrder.findUnique({
        where: { id },
        include: { supplier: true, createdBy: true, items: { include: { product: true } } },
      });
    });

    if (status === 'DELIVERED') {
      for (const item of updated.items) await emitStockChanged(item.productId);
    }
    res.json(fmtOrder(updated));
  } catch (err) { next(err); }
});

module.exports = router;