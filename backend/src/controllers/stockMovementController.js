// Controller: reads and checks the request, calls StockService, sends the response.
const stockService = require('../services/stockService');
const AppError = require('../utils/AppError');
const { VALID_MOVEMENT_TYPES, MAX_QUANTITY, parsePositiveInt } = require('../utils/validate');

async function list(req, res) {
  const { productId, type, limit = 50 } = req.query;
  if (type !== undefined && !VALID_MOVEMENT_TYPES.includes(type)) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid movement type.');
  res.json(await stockService.listMovements({
    productId: productId !== undefined ? parsePositiveInt(productId, 'productId') : undefined,
    type,
    limit: parsePositiveInt(limit, 'limit'),
  }));
}

async function create(req, res) {
  const { productId, type, quantity, note } = req.body;
  const pid = parsePositiveInt(productId, 'productId');
  const qty = parsePositiveInt(quantity, 'quantity', MAX_QUANTITY);
  if (!VALID_MOVEMENT_TYPES.includes(type)) throw new AppError(400, 'VALIDATION_ERROR', 'type must be IN, OUT, or WRITE_OFF.');
  if (note !== undefined && note !== null && typeof note !== 'string') throw new AppError(400, 'VALIDATION_ERROR', 'note must be text.');
  res.status(201).json(await stockService.recordMovement(req.user.id, pid, type, qty, note));
}

module.exports = { list, create };
