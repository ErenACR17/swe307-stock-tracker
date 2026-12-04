// PurchaseOrderService – purchase orders, their state machine and the delivery (UC8–UC10, UC14; FR9–FR11).
const prisma = require('../prisma');
const AppError = require('../utils/AppError');
const stockService = require('./stockService');
const { MAX_ORDER_TOTAL } = require('../utils/validate');

// State machine of report 5.7 (UML state diagram) and docs/api-endpoints.md.
const TRANSITIONS = {
  DRAFT: ['SENT', 'CANCELLED'],
  SENT: ['CONFIRMED', 'DELIVERED', 'CANCELLED'],
  CONFIRMED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

const canMoveTo = (from, to) => TRANSITIONS[from]?.includes(to) ?? false;

const WITH_DETAILS = { supplier: true, createdBy: true, items: { include: { product: true } } };

const format = (o) => ({
  id: o.id, supplierId: o.supplierId, supplierName: o.supplier?.name || null,
  createdById: o.createdById, createdByName: o.createdBy?.name || null,
  status: o.status, totalAmount: Number(o.totalAmount), createdAt: o.createdAt, updatedAt: o.updatedAt,
  items: o.items.map((i) => ({ id: i.id, productId: i.productId, productName: i.product?.name || null, quantity: i.quantity, unitCost: Number(i.unitCost) })),
});

async function list({ statuses, supplierId }) {
  const where = {};
  if (statuses?.length) where.status = statuses.length > 1 ? { in: statuses } : statuses[0];
  if (supplierId !== undefined) where.supplierId = supplierId;
  const orders = await prisma.purchaseOrder.findMany({ where, orderBy: { createdAt: 'desc' }, include: WITH_DETAILS });
  return orders.map(format);
}

// UC8: a new order always starts as DRAFT. items = [{ productId, quantity, unitCost }].
async function create(managerId, supplierId, items) {
  const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
  if (!supplier) throw new AppError(404, 'NOT_FOUND', 'Supplier not found.');

  const productIds = [...new Set(items.map((i) => i.productId))];
  const products = await prisma.product.findMany({ where: { id: { in: productIds } } });
  if (products.length !== productIds.length) throw new AppError(404, 'NOT_FOUND', 'One or more ordered products were not found.');
  for (const p of products) {
    if (!p.isActive) throw new AppError(400, 'PRODUCT_INACTIVE', `Product "${p.name}" (ID ${p.id}) is inactive and cannot be ordered.`);
    if (p.supplierId !== supplierId) {
      throw new AppError(400, 'VALIDATION_ERROR', `Product "${p.name}" (ID ${p.id}) does not belong to supplier ID ${supplierId}.`);
    }
  }

  const totalAmount = Math.round(items.reduce((sum, i) => sum + i.quantity * i.unitCost, 0) * 100) / 100;
  if (totalAmount > MAX_ORDER_TOTAL) throw new AppError(400, 'VALIDATION_ERROR', `The order total must be at most ${MAX_ORDER_TOTAL}.`);

  const created = await prisma.purchaseOrder.create({
    data: { supplierId, createdById: managerId, status: 'DRAFT', totalAmount, items: { create: items } },
    include: WITH_DETAILS,
  });
  return format(created);
}

// UC10: one Stock In per order line, inside the transaction of changeStatus (FR11, NFR-D1).
async function receiveDelivery(tx, order, userId) {
  for (const item of order.items) {
    await stockService.applyMovement(
      tx,
      { userId, productId: item.productId, type: 'IN', quantity: item.quantity, note: `Order #${order.id} received` },
      'delivery'
    );
  }
}

// UC9: change the status along the state machine; DELIVERED also receives the goods.
async function changeStatus(orderId, nextStatus, userId) {
  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.purchaseOrder.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) throw new AppError(404, 'NOT_FOUND', 'Purchase order not found.');
    if (!canMoveTo(order.status, nextStatus)) {
      throw new AppError(400, 'INVALID_TRANSITION', `Cannot transition order from ${order.status} to ${nextStatus}.`);
    }
    // Only changes the row if nobody changed the status in the meantime.
    const { count } = await tx.purchaseOrder.updateMany({ where: { id: orderId, status: order.status }, data: { status: nextStatus } });
    if (count === 0) throw new AppError(400, 'INVALID_TRANSITION', 'Order status was updated concurrently; please retry.');

    if (nextStatus === 'DELIVERED') await receiveDelivery(tx, order, userId);
    return tx.purchaseOrder.findUnique({ where: { id: orderId }, include: WITH_DETAILS });
  });

  // After the commit: the observers re-check each delivered product (alerts close when stock is above the minimum).
  if (nextStatus === 'DELIVERED') {
    for (const item of updated.items) await stockService.notify(item.productId);
  }
  return format(updated);
}

module.exports = { list, create, changeStatus, canMoveTo, TRANSITIONS };
