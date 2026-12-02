const router = require('express').Router();
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const { authenticate, requireRole } = require('../middleware/auth');
const { emitStockChanged } = require('../patterns/lowStockObserver');
const { parsePositiveInt, validateStrategy } = require('../utils/validate');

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
    const id = parsePositiveInt(req.params.id, 'id');
    const p = await prisma.product.findUnique({ where: { id }, include: { supplier: true } });
    if (!p) throw new AppError(404, 'NOT_FOUND', 'Product not found.');
    res.json(fmt(p));
  } catch (err) { next(err); }
});

router.post('/', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const { sku, barcode, name, category, unit = 'pcs', unitPrice, initialStock = 0, minStockLevel = 5, maxStockLevel = 20, reorderStrategy = 'FIXED_MIN_MAX', supplierId } = req.body;
    if (!sku || !name || !category || unitPrice === undefined) throw new AppError(400, 'VALIDATION_ERROR', 'sku, name, category and unitPrice are required.');
    validateStrategy(reorderStrategy);
    const sid = supplierId !== undefined && supplierId !== null && supplierId !== '' ? parsePositiveInt(supplierId, 'supplierId') : null;
    if (Number.isNaN(Number(unitPrice)) || Number(unitPrice) < 0 || Number(minStockLevel) < 0 || Number(maxStockLevel) < Number(minStockLevel) || Number(initialStock) < 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid price, stock levels, or initialStock.');
    }

    const created = await prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: { sku, barcode: barcode || null, name, category, unit, unitPrice: Number(unitPrice), currentStock: 0, minStockLevel: Number(minStockLevel), maxStockLevel: Number(maxStockLevel), reorderStrategy, supplierId: sid },
        include: { supplier: true },
      });
      const initQty = Math.floor(Number(initialStock));
      if (initQty > 0) {
        await tx.stockMovement.create({ data: { productId: p.id, userId: req.user.id, type: 'IN', quantity: initQty, note: 'Opening stock' } });
        return tx.product.update({ where: { id: p.id }, data: { currentStock: initQty }, include: { supplier: true } });
      }
      return p;
    });

    await emitStockChanged(created.id);
    res.status(201).json(fmt(created));
  } catch (err) { next(err); }
});

router.put('/:id', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'id');
    const { sku, barcode, name, category, unit, unitPrice, minStockLevel, maxStockLevel, reorderStrategy, supplierId } = req.body;
    validateStrategy(reorderStrategy);

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Product not found.');

    const nextMin = minStockLevel !== undefined ? Number(minStockLevel) : existing.minStockLevel;
    const nextMax = maxStockLevel !== undefined ? Number(maxStockLevel) : existing.maxStockLevel;
    if (Number.isNaN(nextMin) || Number.isNaN(nextMax) || nextMin < 0 || nextMax < nextMin) {
      throw new AppError(400, 'VALIDATION_ERROR', 'minStockLevel must be >= 0 and maxStockLevel must be >= minStockLevel.');
    }
    if (unitPrice !== undefined && (Number.isNaN(Number(unitPrice)) || Number(unitPrice) < 0)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'unitPrice must be >= 0.');
    }

    const sid = supplierId !== undefined
      ? (supplierId ? parsePositiveInt(supplierId, 'supplierId') : null)
      : undefined;

    const updated = await prisma.product.update({
      where: { id },
      data: {
        sku, barcode, name, category, unit, reorderStrategy,
        ...(unitPrice !== undefined && { unitPrice: Number(unitPrice) }),
        ...(minStockLevel !== undefined && { minStockLevel: nextMin }),
        ...(maxStockLevel !== undefined && { maxStockLevel: nextMax }),
        ...(sid !== undefined && { supplierId: sid }),
      },
      include: { supplier: true },
    });

    await emitStockChanged(updated.id);
    res.json(fmt(updated));
  } catch (err) { next(err); }
});

router.delete('/:id', authenticate, requireRole('MANAGER'), async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'id');
    await prisma.product.update({ where: { id }, data: { isActive: false } });
    res.status(204).send();
  } catch (err) { next(err); }
});

module.exports = router;