// Controller: reads and checks the request, calls PurchaseOrderService, sends the response.
const purchaseOrderService = require('../services/purchaseOrderService');
const AppError = require('../utils/AppError');
const { VALID_ORDER_STATUSES, MAX_QUANTITY, parsePositiveInt, parseNonNegativeNumber } = require('../utils/validate');

async function list(req, res) {
  const { status, supplierId } = req.query;
  let statuses;
  if (status) {
    statuses = status.split(',').map((s) => s.trim()).filter(Boolean);
    for (const s of statuses) {
      if (!VALID_ORDER_STATUSES.includes(s)) throw new AppError(400, 'VALIDATION_ERROR', `Invalid order status: ${s}.`);
    }
  }
  res.json(await purchaseOrderService.list({
    statuses,
    supplierId: supplierId !== undefined ? parsePositiveInt(supplierId, 'supplierId') : undefined,
  }));
}

async function create(req, res) {
  const { supplierId, items } = req.body;
  const sid = parsePositiveInt(supplierId, 'supplierId');
  if (!Array.isArray(items) || items.length === 0) throw new AppError(400, 'VALIDATION_ERROR', 'At least one item is required.');
  const parsedItems = items.map((item) => {
    if (item === null || typeof item !== 'object') throw new AppError(400, 'VALIDATION_ERROR', 'Each item must be an object.');
    const productId = parsePositiveInt(item.productId, 'item.productId');
    const quantity = parsePositiveInt(item.quantity, 'item.quantity', MAX_QUANTITY);
    if (item.unitCost === undefined || item.unitCost === null || (typeof item.unitCost === 'string' && item.unitCost.trim() === '')) {
      throw new AppError(400, 'VALIDATION_ERROR', 'item.unitCost is required and must be >= 0.');
    }
    return { productId, quantity, unitCost: parseNonNegativeNumber(item.unitCost, 'item.unitCost') };
  });
  res.status(201).json(await purchaseOrderService.create(req.user.id, sid, parsedItems));
}

async function changeStatus(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');
  const { status } = req.body;
  if (!VALID_ORDER_STATUSES.includes(status)) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid target status.');
  res.json(await purchaseOrderService.changeStatus(id, status, req.user.id));
}

module.exports = { list, create, changeStatus };
