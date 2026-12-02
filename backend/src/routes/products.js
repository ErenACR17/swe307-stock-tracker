const router = require('express').Router();
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleStockChanged } = require('../patterns/lowStockObserver');

const fmt = (p) => ({
  id: p.id, sku: p.sku, barcode: p.barcode, name: p.name, category: p.category, unit: p.unit,
  unitPrice: Number(p.unitPrice), currentStock: p.currentStock, minStockLevel: p.minStockLevel,
  maxStockLevel: p.maxStockLevel, reorderStrategy: p.reorderStrategy, supplierId: p.supplierId,
  supplierName: p.supplier?.name || null, isLowStock: p.currentStock <= p.minStockLevel,
  isActive: p.isActive, updatedAt: p.updatedAt,
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { search, category, lowStock, includeInactive } = req.query;
    const where = {};
    if (includeInactive !== 'true') where.isActive = true;
    if (category) where.category = category;
    if (search) where.OR = [{ name: { contains: search, mode: 'insensitive' } }, { sku: { contains: search, mode: 'insensitive' } }, { barcode: { contains: search, mode: 'insensitive' } }];
    let list = await prisma.product.findMany({ where, include: { supplier: true }, orderBy: { id: 'asc' } });
    if (lowStock === 'true') list = list.filter((p) => p.currentStock <= p.minStockLevel);
    res.json(list.map(fmt));
  } catch (err) { next(err); }
});

router.get('/barcode/:barcode', authenticate, async (req, res, next) => {
  try {
    const p = await prisma.product.findFirst({ where: { barcode: req.params.barcode, isActive: true }, include: { supplier: true } });
    if (!p) throw new AppError(404, 'NOT_FOUND', 'Active product not found for this barcode.');
    res.json(fmt(p));
  } catch (err) { next(err); }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const p = await prisma.product.findUnique({ where: { id: Number(req.params.id) }, include: { supplier: true } });
    if (!p) throw new AppError(404, 'NOT_FOUND', 'Product not found.');
    res.json(fmt(p));
  } catch (err) { next(err); }
});

router.post('/', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const { sku, barcode, name, category, unit = 'pcs', unitPrice, initialStock = 0, minStockLevel = 5, maxStockLevel = 20, reorderStrategy = 'FIXED_MIN_MAX', supplierId } = req.body;
    if (!sku || !name || !category || unitPrice === undefined) throw new AppError(400, 'VALIDATION_ERROR', 'sku, name, category and unitPrice are required.');
    if (Number(unitPrice) < 0 || Number(minStockLevel) < 0 || Number(maxStockLevel) < Number(minStockLevel) || Number(initialStock) < 0) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid price, stock levels, or initialStock.');
    const created = await prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: { sku, barcode: barcode || null, name, category, unit, unitPrice: Number(unitPrice), currentStock: 0, minStockLevel: Number(minStockLevel), maxStockLevel: Number(maxStockLevel), reorderStrategy, supplierId: supplierId ? Number(supplierId) : null },
        include: { supplier: true },
      });
      const initQty = Math.floor(Number(initialStock));
      if (initQty > 0) {
        await tx.stockMovement.create({ data: { productId: p.id, userId: req.user.id, type: 'IN', quantity: initQty, note: 'Opening stock' } });
        return tx.product.update({ where: { id: p.id }, data: { currentStock: initQty }, include: { supplier: true } });
      }
      return p;
    });
    await handleStockChanged(created.id);
    res.status(201).json(fmt(created));
  } catch (err) { next(err); }
});

router.put('/:id', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const { sku, barcode, name, category, unit, unitPrice, minStockLevel, maxStockLevel, reorderStrategy, supplierId } = req.body;
    if (unitPrice !== undefined && Number(unitPrice) < 0) throw new AppError(400, 'VALIDATION_ERROR', 'unitPrice must be >= 0.');
    if (minStockLevel !== undefined && maxStockLevel !== undefined && Number(maxStockLevel) < Number(minStockLevel)) throw new AppError(400, 'VALIDATION_ERROR', 'maxStockLevel must be >= minStockLevel.');
    const updated = await prisma.product.update({
      where: { id: Number(req.params.id) },
      data: { sku, barcode, name, category, unit, reorderStrategy, ...(unitPrice !== undefined && { unitPrice: Number(unitPrice) }), ...(minStockLevel !== undefined && { minStockLevel: Number(minStockLevel) }), ...(maxStockLevel !== undefined && { maxStockLevel: Number(maxStockLevel) }), ...(supplierId !== undefined && { supplierId: supplierId ? Number(supplierId) : null }) },
      include: { supplier: true },
    });
    await handleStockChanged(updated.id);
    res.json(fmt(updated));
  } catch (err) { next(err); }
});

router.delete('/:id', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try { await prisma.product.update({ where: { id: Number(req.params.id) }, data: { isActive: false } }); res.status(204).send(); } catch (err) { next(err); }
});

module.exports = router;