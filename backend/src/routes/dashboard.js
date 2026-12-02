const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');

router.get('/summary', authenticate, async (req, res, next) => {
  try {
    const [activeProducts, openOrdersCount, recentMovements] = await Promise.all([
      prisma.product.findMany({ where: { isActive: true } }),
      prisma.purchaseOrder.count({ where: { status: { in: ['DRAFT', 'SENT', 'CONFIRMED'] } } }),
      prisma.stockMovement.findMany({ take: 10, orderBy: { createdAt: 'desc' }, include: { product: { select: { name: true } } } }),
    ]);
    const lowStockCount = activeProducts.filter((p) => p.currentStock <= p.minStockLevel).length;
    const totalInventoryValue = Number(activeProducts.reduce((sum, p) => sum + p.currentStock * Number(p.unitPrice), 0).toFixed(2));
    res.json({
      totalProducts: activeProducts.length,
      lowStockCount,
      openOrdersCount,
      totalInventoryValue,
      recentMovements: recentMovements.map((m) => ({ id: m.id, productName: m.product.name, type: m.type, quantity: m.quantity, createdAt: m.createdAt })),
    });
  } catch (err) { next(err); }
});

module.exports = router;