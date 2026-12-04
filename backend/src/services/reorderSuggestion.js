// ReorderSuggestion – the context of the Strategy pattern (report 5.7).
// Each product names one ReorderStrategy in Product.reorderStrategy; the Manager can also try another one
// for all products (?strategy=...). A new rule is one more class with calculate(product, history).
const prisma = require('../prisma');

const HISTORY_DAYS = 7;

// Average daily Stock Out over the last 7 days. Write-offs are not sales, so they are not counted.
function averageDailyOut(history) {
  return history.reduce((sum, m) => sum + m.quantity, 0) / HISTORY_DAYS;
}

// Interface ReorderStrategy: calculate(product, history) -> whole number, never negative.
class FixedMinMaxStrategy {
  calculate(product) {
    return Math.max(0, Math.ceil(product.maxStockLevel - product.currentStock));
  }
}

class DailyConsumptionStrategy {
  calculate(product, history) {
    return Math.max(0, Math.ceil(averageDailyOut(history) * 7));
  }
}

class LeadTimeConsumptionStrategy {
  calculate(product, history) {
    const leadTimeDays = product.supplier?.leadTimeDays ?? 3; // no supplier: 3 days
    return Math.max(0, Math.ceil(averageDailyOut(history) * leadTimeDays));
  }
}

const strategies = new Map([
  ['FIXED_MIN_MAX', new FixedMinMaxStrategy()],
  ['DAILY_CONSUMPTION', new DailyConsumptionStrategy()],
  ['LEAD_TIME_CONSUMPTION', new LeadTimeConsumptionStrategy()],
]);

// The Stock Out movements of the last 7 days (the "history" every strategy receives).
async function loadHistory(productId) {
  const since = new Date(Date.now() - HISTORY_DAYS * 24 * 60 * 60 * 1000);
  return prisma.stockMovement.findMany({
    where: { productId, type: 'OUT', createdAt: { gte: since } },
    select: { quantity: true, createdAt: true },
  });
}

// suggest(product) -> { suggestedQuantity, strategyUsed }. `product` must include its supplier.
async function suggest(product, overrideStrategy) {
  const strategyUsed = overrideStrategy || product.reorderStrategy || 'FIXED_MIN_MAX';
  const strategy = strategies.get(strategyUsed) || strategies.get('FIXED_MIN_MAX');
  const history = await loadHistory(product.id);
  return { suggestedQuantity: strategy.calculate(product, history), strategyUsed };
}

// UC7: a suggestion for every active product at or below its minimum level (FR8).
async function suggestionsForLowStock(overrideStrategy) {
  const products = await prisma.product.findMany({ where: { isActive: true }, include: { supplier: true }, orderBy: { id: 'asc' } });
  const low = products.filter((p) => p.currentStock <= p.minStockLevel);
  return Promise.all(
    low.map(async (p) => {
      const { suggestedQuantity, strategyUsed } = await suggest(p, overrideStrategy);
      return {
        productId: p.id, productName: p.name, supplierId: p.supplierId, supplierName: p.supplier?.name || null,
        currentStock: p.currentStock, minStockLevel: p.minStockLevel, maxStockLevel: p.maxStockLevel,
        suggestedQuantity, strategyUsed,
      };
    })
  );
}

module.exports = {
  suggest,
  suggestionsForLowStock,
  strategies,
  FixedMinMaxStrategy,
  DailyConsumptionStrategy,
  LeadTimeConsumptionStrategy,
  calculateSuggestedQuantity: suggest, // name used by the unit tests (TC-31 to TC-35)
};
