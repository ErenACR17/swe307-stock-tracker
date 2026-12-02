const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate, requireRole } = require('../middleware/auth');
const { calculateSuggestedQuantity } = require('../patterns/reorderStrategy');
const { parsePositiveInt, validateStrategy } = require('../utils/validate');

router.get('/alerts', authenticate, async (req, res, next) => {
  try {
    const where = {};
    if (req.query.resolved === 'false') where.isResolved = false;
    if (req.query.resolved === 'true') where.isResolved = true;
    const alerts = await prisma.lowStockAlert.findMany({
      where, orderBy: { createdAt: 'desc' },
      include: { product: { select: { name: true, supplierId: true } } },
    });
    res.json(alerts.map((a) => ({
      id: a.id, productId: a.productId, productName: a.product.name, supplierId: a.product.supplierId,
      currentStock: a.currentStock, minStockLevel: a.minStockLevel, suggestedQuantity: a.suggestedQuantity,
      strategyUsed: a.strategyUsed, isResolved: a.isResolved, createdAt: a.createdAt, resolvedAt: a.resolvedAt,
    })));
  } catch (err) { next(err); }
});

router.patch('/alerts/:id/resolve', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'id');
    const updated = await prisma.lowStockAlert.update({ where: { id }, data: { isResolved: true, resolvedAt: new Date() } });
    res.json(updated);
  } catch (err) { next(err); }
});

router.get('/reorder-suggestions', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    validateStrategy(req.query.strategy);
    const products = await prisma.product.findMany({ where: { isActive: true }, include: { supplier: true }, orderBy: { id: 'asc' } });
    const lowProducts = products.filter((p) => p.currentStock <= p.minStockLevel);
    const computed = await Promise.all(lowProducts.map(async (p) => {
      const { suggestedQuantity, strategyUsed } = await calculateSuggestedQuantity(p, req.query.strategy);
      return {
        productId: p.id, productName: p.name, supplierId: p.supplierId, supplierName: p.supplier?.name || null,
        currentStock: p.currentStock, minStockLevel: p.minStockLevel, maxStockLevel: p.maxStockLevel,
        suggestedQuantity, strategyUsed,
      };
    }));
    res.json(computed.filter((item) => item.suggestedQuantity > 0));
  } catch (err) { next(err); }
});

module.exports = router;