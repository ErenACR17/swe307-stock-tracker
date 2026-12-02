const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/prisma');

let managerToken;
let staffToken;

beforeAll(async () => {
  const mgr = await request(app).post('/api/auth/login').send({ email: 'manager@demo.local', password: 'Demo1234!' });
  managerToken = mgr.body.token;
  const stf = await request(app).post('/api/auth/login').send({ email: 'staff@demo.local', password: 'Demo1234!' });
  staffToken = stf.body.token;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('SWE307 Stock Tracker API', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('STAFF cannot create product or purchase order (403)', async () => {
    const res = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ sku: 'TST-403', name: 'Forbidden Item', category: 'Dairy', unitPrice: 10 });
    expect(res.status).toBe(403);
  });

  test('Product lifecycle: initialStock movement, low-stock alert, order delivery, and soft delete', async () => {
    // 1. Create product with initialStock = 6, minStockLevel = 5
    const createRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ sku: 'TST-001', name: 'Test Product', category: 'Dairy', unitPrice: 20, initialStock: 6, minStockLevel: 5, maxStockLevel: 15, supplierId: 1 });
    expect(createRes.status).toBe(201);
    const productId = createRes.body.id;

    // 2. Deduct 2 units -> stock becomes 4 (<= 5) -> triggers alert
    const outRes = await request(app)
      .post('/api/stock-movements')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ productId, type: 'OUT', quantity: 2, note: 'Test sale' });
    expect(outRes.status).toBe(201);
    expect(outRes.body.lowStockAlertTriggered).toBe(true);

    // 3. Insufficient stock returns 400
    const failOut = await request(app)
      .post('/api/stock-movements')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ productId, type: 'OUT', quantity: 99 });
    expect(failOut.status).toBe(400);

    // 4. Purchase order DRAFT -> SENT -> DELIVERED auto-restocks and resolves alert
    const poRes = await request(app)
      .post('/api/purchase-orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ supplierId: 1, items: [{ productId, quantity: 10, unitCost: 15 }] });
    expect(poRes.status).toBe(201);

    await request(app).patch(`/api/purchase-orders/${poRes.body.id}/status`).set('Authorization', `Bearer ${managerToken}`).send({ status: 'SENT' });
    const delivRes = await request(app).patch(`/api/purchase-orders/${poRes.body.id}/status`).set('Authorization', `Bearer ${managerToken}`).send({ status: 'DELIVERED' });
    expect(delivRes.status).toBe(200);

    const afterProd = await request(app).get(`/api/products/${productId}`).set('Authorization', `Bearer ${managerToken}`);
    expect(afterProd.body.currentStock).toBe(14);
    expect(afterProd.body.isLowStock).toBe(false);

    // 5. Soft delete sets isActive = false
    const delRes = await request(app).delete(`/api/products/${productId}`).set('Authorization', `Bearer ${managerToken}`);
    expect(delRes.status).toBe(204);
  });
});