// AlertService – implements the StockObserver interface (report 5.7, Observer pattern).
// After every stock change it opens, updates or resolves the low-stock alert of the product (FR7).
// The quantity to reorder comes from ReorderSuggestion (Strategy pattern).
const prisma = require('../prisma');
const stockService = require('./stockService');
const reorderSuggestion = require('./reorderSuggestion');

async function resolveOpenAlert(alert) {
  if (alert) await prisma.lowStockAlert.update({ where: { id: alert.id }, data: { isResolved: true, resolvedAt: new Date() } });
}

// StockObserver.onStockChanged: returns true when the product has an open alert afterwards.
async function onStockChanged(productId) {
  const product = await prisma.product.findUnique({ where: { id: productId }, include: { supplier: true } });
  if (!product) return false;
  const openAlert = await prisma.lowStockAlert.findFirst({ where: { productId: product.id, isResolved: false } });

  // A deactivated product needs no reorder (decision table rule D1 applies too).
  if (!product.isActive) {
    await resolveOpenAlert(openAlert);
    return false;
  }

  // Rule D1: above the minimum -> close the open alert, if any.
  if (product.currentStock > product.minStockLevel) {
    await resolveOpenAlert(openAlert);
    return false;
  }

  // Rules D2-D4: at or below the minimum -> one open alert with the suggested quantity.
  const { suggestedQuantity, strategyUsed } = await reorderSuggestion.suggest(product);
  const data = { currentStock: product.currentStock, minStockLevel: product.minStockLevel, suggestedQuantity, strategyUsed };
  if (openAlert) {
    await prisma.lowStockAlert.update({ where: { id: openAlert.id }, data });
    return true;
  }
  try {
    await prisma.lowStockAlert.create({ data: { productId: product.id, ...data } });
  } catch (err) {
    // Two changes at the same moment: the partial unique index allows only one open alert per product.
    if (err.code !== 'P2002') throw err;
    const concurrent = await prisma.lowStockAlert.findFirst({ where: { productId: product.id, isResolved: false } });
    if (concurrent) await prisma.lowStockAlert.update({ where: { id: concurrent.id }, data });
  }
  return true;
}

// UC6: alerts, newest first; optional filter resolved=true|false.
async function listAlerts({ resolved }) {
  const where = {};
  if (resolved !== undefined) where.isResolved = resolved;
  const alerts = await prisma.lowStockAlert.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: { product: { select: { name: true, supplierId: true } } },
  });
  return alerts.map((a) => ({
    id: a.id, productId: a.productId, productName: a.product.name, supplierId: a.product.supplierId,
    currentStock: a.currentStock, minStockLevel: a.minStockLevel, suggestedQuantity: a.suggestedQuantity,
    strategyUsed: a.strategyUsed, isResolved: a.isResolved, createdAt: a.createdAt, resolvedAt: a.resolvedAt,
  }));
}

// The Manager marks an alert as resolved by hand.
async function resolve(alertId) {
  return prisma.lowStockAlert.update({ where: { id: alertId }, data: { isResolved: true, resolvedAt: new Date() } });
}

const alertService = { onStockChanged, listAlerts, resolve };

// Register as an observer of StockService once, when the module is first loaded (app.js loads it at start-up).
stockService.subscribe(alertService);

module.exports = alertService;
