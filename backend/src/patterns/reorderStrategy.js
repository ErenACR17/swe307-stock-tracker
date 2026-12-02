const prisma = require('../prisma');

async function getAverageDailyOut(productId) {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const agg = await prisma.stockMovement.aggregate({
    where: { productId, type: 'OUT', createdAt: { gte: sevenDaysAgo } },
    _sum: { quantity: true },
  });
  return (agg._sum.quantity || 0) / 7;
}

const strategies = {
  FIXED_MIN_MAX: async (product) => Math.max(0, Math.ceil(product.maxStockLevel - product.currentStock)),
  DAILY_CONSUMPTION: async (product) => Math.max(0, Math.ceil((await getAverageDailyOut(product.id)) * 7)),
  LEAD_TIME_CONSUMPTION: async (product) => Math.max(0, Math.ceil((await getAverageDailyOut(product.id)) * (product.supplier?.leadTimeDays ?? 3))),
};

async function calculateSuggestedQuantity(product, overrideStrategy) {
  const strategyName = overrideStrategy || product.reorderStrategy || 'FIXED_MIN_MAX';
  const strategyFn = strategies[strategyName] || strategies.FIXED_MIN_MAX;
  return { suggestedQuantity: await strategyFn(product), strategyUsed: strategyName };
}

module.exports = { calculateSuggestedQuantity, strategies };