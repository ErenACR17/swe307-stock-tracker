// StockService – the subject of the Observer pattern (report 5.7).
// Saves stock movements and changes the quantity in one database transaction, then notifies its observers
// (AlertService) so that they can react to the new quantity. StockService itself knows nothing about alerts.
const prisma = require('../prisma');
const AppError = require('../utils/AppError');

const observers = []; // objects with onStockChanged(productId) -> Promise<boolean>

function subscribe(observer) {
  if (typeof observer?.onStockChanged !== 'function') throw new Error('A StockObserver needs onStockChanged(productId).');
  if (!observers.includes(observer)) observers.push(observer);
}

// Tells every observer that the stock of a product changed. Returns true when an observer reports an open
// low-stock alert. An observer error is logged and never undoes the movement that was already committed.
async function notify(productId) {
  let alertOpen = false;
  for (const observer of observers) {
    try {
      if (await observer.onStockChanged(productId)) alertOpen = true;
    } catch (err) {
      console.error('Observer error (non-blocking):', err);
    }
  }
  return alertOpen;
}

const MESSAGES = {
  movement: {
    notFound: () => 'Product not found.',
    inactive: () => 'Cannot record stock movement for a deactivated product.',
  },
  delivery: {
    notFound: (productId) => `Product ID ${productId} not found.`,
    inactive: (product) => `Cannot deliver order: product "${product.name}" is inactive.`,
  },
};

// Changes the quantity and saves the movement inside an open transaction `tx`.
// Used by recordMovement, by ProductService (opening stock) and by PurchaseOrderService (delivery).
// The UPDATE only matches an active product with enough stock, so two parallel requests can never take the
// quantity below zero (FR5); the CHECK constraint in the database is the last safety net.
async function applyMovement(tx, { userId, productId, type, quantity, note }, context = 'movement') {
  const where = { id: productId, isActive: true };
  if (type !== 'IN') where.currentStock = { gte: quantity };
  const { count } = await tx.product.updateMany({
    where,
    data: { currentStock: type === 'IN' ? { increment: quantity } : { decrement: quantity } },
  });
  if (count === 0) {
    const existing = await tx.product.findUnique({ where: { id: productId } });
    if (!existing) throw new AppError(404, 'NOT_FOUND', MESSAGES[context].notFound(productId));
    if (!existing.isActive) throw new AppError(400, 'PRODUCT_INACTIVE', MESSAGES[context].inactive(existing));
    throw new AppError(
      400,
      'INSUFFICIENT_STOCK',
      `Cannot deduct ${quantity} units; only ${existing.currentStock} units in stock for product ID ${existing.id}.`
    );
  }
  return tx.stockMovement.create({ data: { productId, userId, type, quantity, note: note || null } });
}

// UC4: record one Stock In, Stock Out or Write-off (FR4, FR5, NFR-D1).
async function recordMovement(userId, productId, type, quantity, note) {
  const result = await prisma.$transaction(async (tx) => {
    const movement = await applyMovement(tx, { userId, productId, type, quantity, note });
    const product = await tx.product.findUnique({ where: { id: productId } });
    return { movement, updatedStock: product.currentStock };
  });
  const lowStockAlertTriggered = await notify(productId);
  return { ...result, lowStockAlertTriggered };
}

// UC12: movement history, newest first (FR13).
async function listMovements({ productId, type, limit }) {
  const where = {};
  if (productId !== undefined) where.productId = productId;
  if (type !== undefined) where.type = type;
  const movements = await prisma.stockMovement.findMany({
    where,
    take: limit,
    orderBy: { createdAt: 'desc' },
    include: { product: { select: { name: true } }, user: { select: { name: true } } },
  });
  return movements.map((m) => ({
    id: m.id, productId: m.productId, productName: m.product.name,
    userId: m.userId, userName: m.user.name, type: m.type,
    quantity: m.quantity, note: m.note, createdAt: m.createdAt,
  }));
}

module.exports = { subscribe, notify, applyMovement, recordMovement, listMovements };
