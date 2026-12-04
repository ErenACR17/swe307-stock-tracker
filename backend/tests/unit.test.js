const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/prisma');
const { calculateSuggestedQuantity } = require('../src/services/reorderSuggestion');

let managerToken;
let managerId;
let defaultSupplierId;
const RUN_ID = Date.now();

beforeAll(async () => {
  const mgr = await request(app).post('/api/auth/login').send({ email: 'Manager@Demo.Local', password: 'Demo1234!' });
  managerToken = mgr.body.token;
  managerId = mgr.body.user.id;
  const sup = await request(app).get('/api/suppliers').set('Authorization', `Bearer ${managerToken}`);
  defaultSupplierId = sup.body[0].id;
});

afterAll(async () => {
  const unitProducts = await prisma.product.findMany({ where: { sku: { startsWith: 'UNIT-' } }, select: { id: true } });
  const pIds = unitProducts.map((p) => p.id);
  if (pIds.length > 0) {
    const items = await prisma.purchaseOrderItem.findMany({ where: { productId: { in: pIds } }, select: { orderId: true } });
    const orderIds = [...new Set(items.map((i) => i.orderId))];
    await prisma.lowStockAlert.deleteMany({ where: { productId: { in: pIds } } });
    await prisma.purchaseOrderItem.deleteMany({ where: { productId: { in: pIds } } });
    if (orderIds.length > 0) await prisma.purchaseOrder.deleteMany({ where: { id: { in: orderIds } } });
    await prisma.stockMovement.deleteMany({ where: { productId: { in: pIds } } });
    await prisma.product.deleteMany({ where: { id: { in: pIds } } });
  }
  await prisma.supplier.deleteMany({ where: { name: { startsWith: 'UNIT-' } } });
  await prisma.$disconnect();
});

describe('Unit Tests: Reorder Strategies (TC-31..35) & Delivery Transaction Rollback (TC-43)', () => {
  test('TC-31: FIXED_MIN_MAX returns maxStockLevel - currentStock (SUT-003 -> 16, GDA-003 -> 30)', async () => {
    const sut003 = await prisma.product.findUnique({ where: { sku: 'SUT-003' }, include: { supplier: true } });
    const gda003 = await prisma.product.findUnique({ where: { sku: 'GDA-003' }, include: { supplier: true } });

    const r1 = await calculateSuggestedQuantity(sut003, 'FIXED_MIN_MAX');
    const r2 = await calculateSuggestedQuantity(gda003, 'FIXED_MIN_MAX');
    expect(r1).toEqual({ suggestedQuantity: 16, strategyUsed: 'FIXED_MIN_MAX' });
    expect(r2).toEqual({ suggestedQuantity: 30, strategyUsed: 'FIXED_MIN_MAX' });

    const res = await request(app).get('/api/reorder-suggestions?strategy=FIXED_MIN_MAX').set('Authorization', `Bearer ${managerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.find((x) => x.productId === sut003.id)?.suggestedQuantity).toBe(16);
    expect(res.body.find((x) => x.productId === gda003.id)?.suggestedQuantity).toBe(30);
  });

  test('TC-32: DAILY_CONSUMPTION calculates average daily OUT usage over last 7 days * 7 (3 * 7 = 21)', async () => {
    const product = await prisma.product.create({
      data: {
        sku: `UNIT-${RUN_ID}-DAILY`,
        name: 'Unit Daily Product',
        category: 'Dairy',
        unitPrice: 25,
        currentStock: 2,
        minStockLevel: 5,
        maxStockLevel: 40,
        reorderStrategy: 'DAILY_CONSUMPTION',
        supplierId: defaultSupplierId,
      },
      include: { supplier: true },
    });

    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await prisma.stockMovement.createMany({
      data: [
        { productId: product.id, userId: managerId, type: 'OUT', quantity: 10, note: 'Unit test usage 1', createdAt: twoDaysAgo },
        { productId: product.id, userId: managerId, type: 'OUT', quantity: 11, note: 'Unit test usage 2', createdAt: new Date() },
      ],
    });

    const calc = await calculateSuggestedQuantity(product);
    expect(calc).toEqual({ suggestedQuantity: 21, strategyUsed: 'DAILY_CONSUMPTION' });

    const res = await request(app).get('/api/reorder-suggestions').set('Authorization', `Bearer ${managerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.find((x) => x.productId === product.id)?.suggestedQuantity).toBe(21);
  });

  test('TC-33: LEAD_TIME_CONSUMPTION calculates average daily OUT usage * supplier leadTimeDays (3 * 2 = 6)', async () => {
    const fastSupplier = await prisma.supplier.create({
      data: { name: `UNIT-${RUN_ID}-SUP`, leadTimeDays: 2 },
    });
    const product = await prisma.product.create({
      data: {
        sku: `UNIT-${RUN_ID}-LEAD`,
        name: 'Unit LeadTime Product',
        category: 'Dry Food',
        unitPrice: 40,
        currentStock: 1,
        minStockLevel: 5,
        maxStockLevel: 30,
        reorderStrategy: 'LEAD_TIME_CONSUMPTION',
        supplierId: fastSupplier.id,
      },
      include: { supplier: true },
    });

    await prisma.stockMovement.create({
      data: { productId: product.id, userId: managerId, type: 'OUT', quantity: 21, note: 'Unit lead usage' },
    });

    const calc = await calculateSuggestedQuantity(product);
    expect(calc).toEqual({ suggestedQuantity: 6, strategyUsed: 'LEAD_TIME_CONSUMPTION' });

    const res = await request(app).get('/api/reorder-suggestions').set('Authorization', `Bearer ${managerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.find((x) => x.productId === product.id)?.suggestedQuantity).toBe(6);
  });

  test('TC-34: Products above minStockLevel are excluded, all low-stock products are returned, and suggestion is never negative', async () => {
    const healthyProduct = await prisma.product.create({
      data: {
        sku: `UNIT-${RUN_ID}-OK`,
        name: 'Unit Healthy Stock',
        category: 'Dairy',
        unitPrice: 15,
        currentStock: 15,
        minStockLevel: 5,
        maxStockLevel: 20,
        reorderStrategy: 'FIXED_MIN_MAX',
        supplierId: defaultSupplierId,
      },
      include: { supplier: true },
    });

    const zeroSuggestionLowProduct = await prisma.product.create({
      data: {
        sku: `UNIT-${RUN_ID}-ZERO`,
        name: 'Unit Zero Suggestion Low Stock',
        category: 'Dairy',
        unitPrice: 15,
        currentStock: 5,
        minStockLevel: 5,
        maxStockLevel: 5,
        reorderStrategy: 'FIXED_MIN_MAX',
        supplierId: defaultSupplierId,
      },
      include: { supplier: true },
    });

    const overMaxCalc = await calculateSuggestedQuantity({ currentStock: 25, maxStockLevel: 20, reorderStrategy: 'FIXED_MIN_MAX' });
    expect(overMaxCalc.suggestedQuantity).toBe(0);

    const res = await request(app).get('/api/reorder-suggestions').set('Authorization', `Bearer ${managerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.some((x) => x.productId === healthyProduct.id)).toBe(false);
    const zeroMatch = res.body.find((x) => x.productId === zeroSuggestionLowProduct.id);
    expect(zeroMatch).toBeDefined();
    expect(zeroMatch.suggestedQuantity).toBe(0);
    expect(res.body.every((x) => x.suggestedQuantity >= 0)).toBe(true);
  });

  test('TC-35: Low-stock product already in DRAFT, SENT, or CONFIRMED order still appears in suggestions', async () => {
    const product = await prisma.product.create({
      data: {
        sku: `UNIT-${RUN_ID}-OPENPO`,
        name: 'Unit Open Order Item',
        category: 'Dairy',
        unitPrice: 30,
        currentStock: 2,
        minStockLevel: 5,
        maxStockLevel: 15,
        reorderStrategy: 'FIXED_MIN_MAX',
        supplierId: defaultSupplierId,
      },
    });

    for (const status of ['DRAFT', 'SENT', 'CONFIRMED']) {
      await prisma.purchaseOrder.create({
        data: {
          supplierId: defaultSupplierId,
          createdById: managerId,
          status,
          totalAmount: 150,
          items: { create: [{ productId: product.id, quantity: 5, unitCost: 30 }] },
        },
      });
    }

    const res = await request(app).get('/api/reorder-suggestions').set('Authorization', `Bearer ${managerToken}`);
    expect(res.status).toBe(200);
    const match = res.body.find((x) => x.productId === product.id);
    expect(match).toBeDefined();
    expect(match.suggestedQuantity).toBe(13);
  });

  test('TC-43: Simulated failure on second line of delivery rolls back order status, movements, and stock quantities', async () => {
    const p1 = await prisma.product.create({
      data: { sku: `UNIT-${RUN_ID}-RB1`, name: 'Rollback Item 1', category: 'Dairy', unitPrice: 10, currentStock: 10, minStockLevel: 3, maxStockLevel: 20, supplierId: defaultSupplierId },
    });
    const p2 = await prisma.product.create({
      data: { sku: `UNIT-${RUN_ID}-RB2`, name: 'Rollback Item 2', category: 'Dairy', unitPrice: 20, currentStock: 20, minStockLevel: 3, maxStockLevel: 30, supplierId: defaultSupplierId },
    });

    const order = await prisma.purchaseOrder.create({
      data: {
        supplierId: defaultSupplierId,
        createdById: managerId,
        status: 'SENT',
        totalAmount: 210,
        items: {
          create: [
            { productId: p1.id, quantity: 5, unitCost: 10 },
            { productId: p2.id, quantity: 8, unitCost: 20 },
          ],
        },
      },
    });

    const origTx = prisma.$transaction.bind(prisma);
    const txSpy = jest.spyOn(prisma, '$transaction').mockImplementation((cb) => {
      return origTx(async (tx) => {
        let updateCount = 0;
        const origProductUpdate = tx.product.updateMany.bind(tx.product);
        tx.product.updateMany = async (args) => {
          updateCount += 1;
          if (updateCount === 2) {
            throw new Error('Simulated DB failure while saving second delivery line');
          }
          return origProductUpdate(args);
        };
        return cb(tx);
      });
    });

    const res = await request(app)
      .patch(`/api/purchase-orders/${order.id}/status`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ status: 'DELIVERED' });

    txSpy.mockRestore();
    expect(res.status).toBe(500);

    const unchangedOrder = await prisma.purchaseOrder.findUnique({ where: { id: order.id } });
    const unchangedP1 = await prisma.product.findUnique({ where: { id: p1.id } });
    const unchangedP2 = await prisma.product.findUnique({ where: { id: p2.id } });
    const savedMovements = await prisma.stockMovement.findMany({ where: { note: `Order #${order.id} received` } });

    expect(unchangedOrder.status).toBe('SENT');
    expect(unchangedP1.currentStock).toBe(10);
    expect(unchangedP2.currentStock).toBe(20);
    expect(savedMovements).toHaveLength(0);
  });

  test('Validation & Integrity: blocks delivery of inactive products, empty PUT fields, missing supplier (404), mismatched supplier items, and missing unitCost', async () => {
    const otherSup = await prisma.supplier.create({ data: { name: `UNIT-${RUN_ID}-OTHER-SUP`, leadTimeDays: 2 } });
    const p1 = await prisma.product.create({
      data: { sku: `UNIT-${RUN_ID}-VAL1`, name: 'Validation Item', category: 'Dairy', unitPrice: 12, currentStock: 10, minStockLevel: 3, maxStockLevel: 20, supplierId: defaultSupplierId },
    });

    // Empty name/SKU on PUT rejected
    const badProdPut = await request(app).put(`/api/products/${p1.id}`).set('Authorization', `Bearer ${managerToken}`).send({ name: '   ', sku: '' });
    expect(badProdPut.status).toBe(400);

    const badSupPut = await request(app).put(`/api/suppliers/${otherSup.id}`).set('Authorization', `Bearer ${managerToken}`).send({ name: '  ' });
    expect(badSupPut.status).toBe(400);

    // Non-existent supplier returns 404
    const missingSupProd = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ sku: `UNIT-${RUN_ID}-NOSUP`, name: 'No Supplier Prod', category: 'Dairy', unitPrice: 10, supplierId: 999999 });
    expect(missingSupProd.status).toBe(404);

    // Mismatched supplier product & missing unitCost rejected on PO create
    const wrongSupOrder = await request(app)
      .post('/api/purchase-orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ supplierId: otherSup.id, items: [{ productId: p1.id, quantity: 3, unitCost: 10 }] });
    expect(wrongSupOrder.status).toBe(400);

    const emptyCostOrder = await request(app)
      .post('/api/purchase-orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ supplierId: defaultSupplierId, items: [{ productId: p1.id, quantity: 3, unitCost: '' }] });
    expect(emptyCostOrder.status).toBe(400);

    // Deactivating product after order is SENT blocks DELIVERED transition
    const validOrder = await request(app)
      .post('/api/purchase-orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ supplierId: defaultSupplierId, items: [{ productId: p1.id, quantity: 5, unitCost: 10 }] });
    expect(validOrder.status).toBe(201);

    await request(app)
      .patch(`/api/purchase-orders/${validOrder.body.id}/status`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ status: 'SENT' });

    await request(app).delete(`/api/products/${p1.id}`).set('Authorization', `Bearer ${managerToken}`);

    const deliverInactive = await request(app)
      .patch(`/api/purchase-orders/${validOrder.body.id}/status`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ status: 'DELIVERED' });
    expect(deliverInactive.status).toBe(400);

    const afterDeliver = await prisma.product.findUnique({ where: { id: p1.id } });
    expect(afterDeliver.currentStock).toBe(10);
  });
});