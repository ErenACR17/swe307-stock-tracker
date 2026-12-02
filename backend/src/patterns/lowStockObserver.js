const EventEmitter = require('events');
const prisma = require('../prisma');
const { calculateSuggestedQuantity } = require('./reorderStrategy');

const stockEvents = new EventEmitter();

async function handleStockChanged(productId) {
  const product = await prisma.product.findUnique({ where: { id: productId }, include: { supplier: true } });
  if (!product) return false;

  const existingOpenAlert = await prisma.lowStockAlert.findFirst({ where: { productId: product.id, isResolved: false } });

  if (!product.isActive) {
    if (existingOpenAlert) {
      await prisma.lowStockAlert.update({ where: { id: existingOpenAlert.id }, data: { isResolved: true, resolvedAt: new Date() } });
    }
    return false;
  }

  if (product.currentStock <= product.minStockLevel) {
    const { suggestedQuantity, strategyUsed } = await calculateSuggestedQuantity(product);
    if (existingOpenAlert) {
      await prisma.lowStockAlert.update({
        where: { id: existingOpenAlert.id },
        data: { currentStock: product.currentStock, minStockLevel: product.minStockLevel, suggestedQuantity, strategyUsed },
      });
    } else {
      try {
        await prisma.lowStockAlert.create({
          data: { productId: product.id, currentStock: product.currentStock, minStockLevel: product.minStockLevel, suggestedQuantity, strategyUsed },
        });
      } catch (err) {
        if (err.code === 'P2002') {
          const concurrentAlert = await prisma.lowStockAlert.findFirst({ where: { productId: product.id, isResolved: false } });
          if (concurrentAlert) {
            await prisma.lowStockAlert.update({
              where: { id: concurrentAlert.id },
              data: { currentStock: product.currentStock, minStockLevel: product.minStockLevel, suggestedQuantity, strategyUsed },
            });
          }
        } else {
          throw err;
        }
      }
    }
    return true;
  }

  if (existingOpenAlert) {
    await prisma.lowStockAlert.update({ where: { id: existingOpenAlert.id }, data: { isResolved: true, resolvedAt: new Date() } });
  }
  return false;
}

stockEvents.on('stockChanged', ({ productId, resolve }) => {
  handleStockChanged(productId)
    .then((triggered) => resolve && resolve(triggered))
    .catch((err) => {
      console.error('Observer error (non-blocking):', err);
      if (resolve) resolve(false);
    });
});

function emitStockChanged(productId) {
  return new Promise((resolve) => {
    stockEvents.emit('stockChanged', { productId, resolve });
  });
}

module.exports = { stockEvents, handleStockChanged, emitStockChanged };