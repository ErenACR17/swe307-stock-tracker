const EventEmitter = require('events');
const prisma = require('../prisma');
const { calculateSuggestedQuantity } = require('./reorderStrategy');

const stockEvents = new EventEmitter();

async function handleStockChanged(productId) {
  const product = await prisma.product.findUnique({ where: { id: productId }, include: { supplier: true } });
  if (!product || !product.isActive) return false;

  const existingOpenAlert = await prisma.lowStockAlert.findFirst({ where: { productId: product.id, isResolved: false } });

  if (product.currentStock <= product.minStockLevel) {
    const { suggestedQuantity, strategyUsed } = await calculateSuggestedQuantity(product);
    if (existingOpenAlert) {
      await prisma.lowStockAlert.update({
        where: { id: existingOpenAlert.id },
        data: { currentStock: product.currentStock, minStockLevel: product.minStockLevel, suggestedQuantity, strategyUsed },
      });
    } else {
      await prisma.lowStockAlert.create({
        data: { productId: product.id, currentStock: product.currentStock, minStockLevel: product.minStockLevel, suggestedQuantity, strategyUsed },
      });
    }
    return true;
  }

  if (existingOpenAlert) {
    await prisma.lowStockAlert.update({ where: { id: existingOpenAlert.id }, data: { isResolved: true, resolvedAt: new Date() } });
  }
  return false;
}

stockEvents.on('stockChanged', ({ productId, resolve, reject }) => {
  handleStockChanged(productId)
    .then((triggered) => resolve && resolve(triggered))
    .catch((err) => {
      console.error('Observer error:', err);
      if (reject) reject(err);
    });
});

function emitStockChanged(productId) {
  return new Promise((resolve, reject) => {
    stockEvents.emit('stockChanged', { productId, resolve, reject });
  });
}

module.exports = { stockEvents, handleStockChanged, emitStockChanged };