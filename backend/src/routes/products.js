const router = require('express').Router();
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const { authenticate, requireRole } = require('../middleware/auth');
const { emitStockChanged } = require('../patterns/lowStockObserver');
const { parsePositiveInt, parseNonNegativeInt, parseNonNegativeNumber, validateStrategy } = require('../utils/validate');

function requireNonEmptyString(val, field) {
  if (typeof val !== 'string' || !val.trim()) {
    throw new AppError(400, 'VALIDATION_ERROR', `${field} must be a non-empty string.`);
  }
  return val.trim();
}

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
    const cleanSku = requireNonEmptyString(sku, 'sku');
    const cleanName = requireNonEmptyString(name, 'name');
    const cleanCategory = requireNonEmptyString(category, 'category');
    const cleanUnit = requireNonEmptyString(unit, 'unit');
    const cleanBarcode = barcode !== undefined && barcode !== null && String(barcode).trim() !== '' ? String(barcode).trim() : null;

    validateStrategy(reorderStrategy);
    const price = parseNonNegativeNumber(unitPrice, 'unitPrice');
    const initQty = parseNonNegativeInt(initialStock, 'initialStock');
    const minLvl = parseNonNegativeInt(minStockLevel, 'minStockLevel');
    const maxLvl = parseNonNegativeInt(maxStockLevel, 'maxStockLevel');
    if (maxLvl < minLvl) throw new AppError(400, 'VALIDATION_ERROR', 'maxStockLevel must be >= minStockLevel.');
    const sid = supplierId !== undefined && supplierId !== null && supplierId !== '' ? parsePositiveInt(supplierId, 'supplierId') : null;

    if (sid !== null) {
      const supplier = await prisma.supplier.findUnique({ where: { id: sid } });
      if (!supplier) throw new AppError(404, 'NOT_FOUND', 'Supplier not found.');
    }

    const created = await prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: { sku: cleanSku, barcode: cleanBarcode, name: cleanName, category: cleanCategory, unit: cleanUnit, unitPrice: price, currentStock: 0, minStockLevel: minLvl, maxStockLevel: maxLvl, reorderStrategy, supplierId: sid },
        include: { supplier: true },
      });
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

    const cleanSku = sku !== undefined ? requireNonEmptyString(sku, 'sku') : undefined;
    const cleanName = name !== undefined ? requireNonEmptyString(name, 'name') : undefined;
    const cleanCategory = category !== undefined ? requireNonEmptyString(category, 'category') : undefined;
    const cleanUnit = unit !== undefined ? requireNonEmptyString(unit, 'unit') : undefined;
    const cleanBarcode = barcode !== undefined ? (barcode !== null && String(barcode).trim() !== '' ? String(barcode).trim() : null) : undefined;

    const nextMin = minStockLevel !== undefined ? parseNonNegativeInt(minStockLevel, 'minStockLevel') : existing.minStockLevel;
    const nextMax = maxStockLevel !== undefined ? parseNonNegativeInt(maxStockLevel, 'maxStockLevel') : existing.maxStockLevel;
    if (nextMax < nextMin) throw new AppError(400, 'VALIDATION_ERROR', 'maxStockLevel must be >= minStockLevel.');
    const nextPrice = unitPrice !== undefined ? parseNonNegativeNumber(unitPrice, 'unitPrice') : undefined;
    const sid = supplierId !== undefined ? (supplierId !== null && supplierId !== '' ? parsePositiveInt(supplierId, 'supplierId') : null) : undefined;

    if (sid !== undefined && sid !== null) {
      const supplier = await prisma.supplier.findUnique({ where: { id: sid } });
      if (!supplier) throw new AppError(404, 'NOT_FOUND', 'Supplier not found.');
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(cleanSku !== undefined && { sku: cleanSku }),
        ...(cleanBarcode !== undefined && { barcode: cleanBarcode }),
        ...(cleanName !== undefined && { name: cleanName }),
        ...(cleanCategory !== undefined && { category: cleanCategory }),
        ...(cleanUnit !== undefined && { unit: cleanUnit }),
        ...(reorderStrategy !== undefined && { reorderStrategy }),
        ...(nextPrice !== undefined && { unitPrice: nextPrice }),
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
    await emitStockChanged(id);
    res.status(204).send();
  } catch (err) { next(err); }
});

module.exports = router;