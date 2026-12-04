// DashboardService – the numbers on the dashboard (UC11; FR12).
const prisma = require('../prisma');

const OPEN_STATUSES = ['DRAFT', 'SENT', 'CONFIRMED'];

async function summary() {
  const [activeProducts, openOrdersCount, recentMovements] = await Promise.all([
    prisma.product.findMany({ where: { isActive: true } }),
    prisma.purchaseOrder.count({ where: { status: { in: OPEN_STATUSES } } }),
    prisma.stockMovement.findMany({ take: 10, orderBy: { createdAt: 'desc' }, include: { product: { select: { name: true } } } }),
  ]);
  const totalInventoryValue = activeProducts.reduce((sum, p) => sum + p.currentStock * Number(p.unitPrice), 0);
  return {
    totalProducts: activeProducts.length,
    lowStockCount: activeProducts.filter((p) => p.currentStock <= p.minStockLevel).length,
    openOrdersCount,
    totalInventoryValue: Number(totalInventoryValue.toFixed(2)),
    recentMovements: recentMovements.map((m) => ({ id: m.id, productName: m.product.name, type: m.type, quantity: m.quantity, createdAt: m.createdAt })),
  };
}

module.exports = { summary };
