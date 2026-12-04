// ProductService – products and their stock thresholds (UC2, UC13; FR2).
// A new product starts at quantity 0; an opening quantity is saved as a Stock In movement through StockService.
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const stockService = require('./stockService');

const format = (p) => ({
  id: p.id, sku: p.sku, barcode: p.barcode, name: p.name, category: p.category, unit: p.unit,
  unitPrice: Number(p.unitPrice), currentStock: p.currentStock, minStockLevel: p.minStockLevel,
  maxStockLevel: p.maxStockLevel, reorderStrategy: p.reorderStrategy, supplierId: p.supplierId,
  supplierName: p.supplier?.name || null, isLowStock: p.currentStock <= p.minStockLevel,
  isActive: p.isActive, updatedAt: p.updatedAt,
});

async function ensureSupplierExists(supplierId) {
  if (supplierId === null || supplierId === undefined) return;
  const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
  if (!supplier) throw new AppError(404, 'NOT_FOUND', 'Supplier not found.');
}

async function list({ search, category, lowStock, includeInactive }) {
  const where = {};
  if (!includeInactive) where.isActive = true;
  if (category) where.category = category;
  if (search) {
    where.OR = ['name', 'sku', 'barcode'].map((field) => ({ [field]: { contains: search, mode: 'insensitive' } }));
  }
  let products = await prisma.product.findMany({ where, include: { supplier: true }, orderBy: { id: 'asc' } });
  if (lowStock) products = products.filter((p) => p.currentStock <= p.minStockLevel);
  return products.map(format);
}

// UC5: scan a barcode or QR code -> the active product with that code.
async function getByBarcode(barcode) {
  const p = await prisma.product.findFirst({ where: { barcode, isActive: true }, include: { supplier: true } });
  if (!p) throw new AppError(404, 'NOT_FOUND', 'Active product not found for this barcode.');
  return format(p);
}

async function getById(id) {
  const p = await prisma.product.findUnique({ where: { id }, include: { supplier: true } });
  if (!p) throw new AppError(404, 'NOT_FOUND', 'Product not found.');
  return format(p);
}

async function create(userId, data) {
  const { initialStock, ...fields } = data;
  if (fields.maxStockLevel < fields.minStockLevel) throw new AppError(400, 'VALIDATION_ERROR', 'maxStockLevel must be >= minStockLevel.');
  await ensureSupplierExists(fields.supplierId);

  const created = await prisma.$transaction(async (tx) => {
    const p = await tx.product.create({ data: { ...fields, currentStock: 0 } });
    if (initialStock > 0) {
      await stockService.applyMovement(tx, { userId, productId: p.id, type: 'IN', quantity: initialStock, note: 'Opening stock' });
    }
    return tx.product.findUnique({ where: { id: p.id }, include: { supplier: true } });
  });

  await stockService.notify(created.id);
  return format(created);
}

// currentStock is never changed here: quantities change only through stock movements (NFR-D2).
async function update(id, changes) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'NOT_FOUND', 'Product not found.');
  const nextMin = changes.minStockLevel ?? existing.minStockLevel;
  const nextMax = changes.maxStockLevel ?? existing.maxStockLevel;
  if (nextMax < nextMin) throw new AppError(400, 'VALIDATION_ERROR', 'maxStockLevel must be >= minStockLevel.');
  await ensureSupplierExists(changes.supplierId);

  const updated = await prisma.product.update({ where: { id }, data: changes, include: { supplier: true } });
  await stockService.notify(updated.id); // a new minimum can open or close an alert
  return format(updated);
}

// Products are never deleted, only deactivated, so their history stays (FR2).
async function deactivate(id) {
  await prisma.product.update({ where: { id }, data: { isActive: false } });
  await stockService.notify(id); // closes an open alert of the product
}

module.exports = { list, getByBarcode, getById, create, update, deactivate };
