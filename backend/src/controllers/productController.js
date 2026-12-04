// Controller: reads and checks the request, calls ProductService, sends the response.
const productService = require('../services/productService');
const {
  parsePositiveInt, parseNonNegativeInt, parseNonNegativeNumber, requireNonEmptyString, validateStrategy,
} = require('../utils/validate');
const AppError = require('../utils/AppError');

const optionalBarcode = (barcode) => (barcode !== null && String(barcode).trim() !== '' ? String(barcode).trim() : null);
const optionalSupplierId = (id) => (id !== null && id !== '' ? parsePositiveInt(id, 'supplierId') : null);

async function list(req, res) {
  const { search, category, lowStock, includeInactive } = req.query;
  res.json(await productService.list({ search, category, lowStock: lowStock === 'true', includeInactive: includeInactive === 'true' }));
}

async function getByBarcode(req, res) {
  res.json(await productService.getByBarcode(req.params.barcode));
}

async function getById(req, res) {
  res.json(await productService.getById(parsePositiveInt(req.params.id, 'id')));
}

async function create(req, res) {
  const {
    sku, barcode, name, category, unit = 'pcs', unitPrice, initialStock = 0,
    minStockLevel = 5, maxStockLevel = 20, reorderStrategy = 'FIXED_MIN_MAX', supplierId,
  } = req.body;
  if (!sku || !name || !category || unitPrice === undefined) {
    throw new AppError(400, 'VALIDATION_ERROR', 'sku, name, category and unitPrice are required.');
  }
  validateStrategy(reorderStrategy);
  const created = await productService.create(req.user.id, {
    sku: requireNonEmptyString(sku, 'sku'),
    barcode: barcode === undefined ? null : optionalBarcode(barcode),
    name: requireNonEmptyString(name, 'name'),
    category: requireNonEmptyString(category, 'category'),
    unit: requireNonEmptyString(unit, 'unit'),
    unitPrice: parseNonNegativeNumber(unitPrice, 'unitPrice'),
    initialStock: parseNonNegativeInt(initialStock, 'initialStock'),
    minStockLevel: parseNonNegativeInt(minStockLevel, 'minStockLevel'),
    maxStockLevel: parseNonNegativeInt(maxStockLevel, 'maxStockLevel'),
    reorderStrategy,
    supplierId: supplierId === undefined ? null : optionalSupplierId(supplierId),
  });
  res.status(201).json(created);
}

// Only the fields that were sent are changed; currentStock is ignored on purpose.
async function update(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');
  const b = req.body;
  validateStrategy(b.reorderStrategy);
  const changes = {};
  if (b.sku !== undefined) changes.sku = requireNonEmptyString(b.sku, 'sku');
  if (b.barcode !== undefined) changes.barcode = optionalBarcode(b.barcode);
  if (b.name !== undefined) changes.name = requireNonEmptyString(b.name, 'name');
  if (b.category !== undefined) changes.category = requireNonEmptyString(b.category, 'category');
  if (b.unit !== undefined) changes.unit = requireNonEmptyString(b.unit, 'unit');
  if (b.reorderStrategy !== undefined) changes.reorderStrategy = b.reorderStrategy;
  if (b.unitPrice !== undefined) changes.unitPrice = parseNonNegativeNumber(b.unitPrice, 'unitPrice');
  if (b.minStockLevel !== undefined) changes.minStockLevel = parseNonNegativeInt(b.minStockLevel, 'minStockLevel');
  if (b.maxStockLevel !== undefined) changes.maxStockLevel = parseNonNegativeInt(b.maxStockLevel, 'maxStockLevel');
  if (b.supplierId !== undefined) changes.supplierId = optionalSupplierId(b.supplierId);
  res.json(await productService.update(id, changes));
}

async function deactivate(req, res) {
  await productService.deactivate(parsePositiveInt(req.params.id, 'id'));
  res.status(204).send();
}

module.exports = { list, getByBarcode, getById, create, update, deactivate };
