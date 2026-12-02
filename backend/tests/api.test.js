const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/prisma');

let managerToken;
let staffToken;
let supplierId;
const RUN_ID = Date.now();

beforeAll(async () => {
  const mgr = await request(app).post('/api/auth/login').send({ email: 'manager@demo.local', password: 'Demo1234!' });
  managerToken = mgr.body.token;
  const stf = await request(app).post('/api/auth/login').send({ email: 'staff@demo.local', password: 'Demo1234!' });
  staffToken = stf.body.token;
  const sup = await request(app).get('/api/suppliers').set('Authorization', `Bearer ${managerToken}`);
  supplierId = sup.body[0].id;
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

  test('Validation & RBAC: 403 for STAFF, 400 for invalid ID/strategy/partial maxStockLevel', async () => {
    const forbidden = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ sku: `TST-${RUN_ID}-403`, name: 'Forbidden Item', category: 'Dairy', unitPrice: 10 });
    expect(forbidden.status).toBe(403);

    const badId = await request(app).get('/api/products/not-a-number').set('Authorization', `Bearer ${managerToken}`);
    expect(badId.status).toBe(400);

    const badStrategy = await request(app)
      .get('/api/reorder-suggestions?strategy=UNKNOWN_RULE')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(badStrategy.status).toBe(400);
  });

  test('Product lifecycle: atomic stock updates, observer alert, idempotent order delivery, and soft delete', async () => {
    const createRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ sku: `TST-${RUN_ID}`, name: 'Test Product', category: 'Dairy', unitPrice: 20, initialStock: 6, minStockLevel: 5, maxStockLevel: 15, supplierId });
    expect(createRes.status).toBe(201);
    const productId = createRes.body.id;

    // Partial PUT with maxStockLevel < existing minStockLevel (5) returns 400
    const badMax = await request(app)
      .put(`/api/products/${productId}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ maxStockLevel: 3 });
    expect(badMax.status).toBe(400);

    // Deduct 2 units -> stock becomes 4 (<= 5) -> Observer emits & creates alert
    const outRes = await request(app)
      .post('/api/stock-movements')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ productId, type: 'OUT', quantity: 2, note: 'Test sale' });
    expect(outRes.status).toBe(201);
    expect(outRes.body.lowStockAlertTriggered).toBe(true);

    // Insufficient stock returns 400
    const failOut = await request(app)
      .post('/api/stock-movements')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ productId, type: 'OUT', quantity: 99 });
    expect(failOut.status).toBe(400);

    // Purchase order DRAFT -> SENT -> DELIVERED auto-restocks once; duplicate DELIVERED returns 400
    const poRes = await request(app)
      .post('/api/purchase-orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ supplierId, items: [{ productId, quantity: 10, unitCost: 15 }] });
    expect(poRes.status).toBe(201);

    await request(app).patch(`/api/purchase-orders/${poRes.body.id}/status`).set('Authorization', `Bearer ${managerToken}`).send({ status: 'SENT' });
    const delivRes = await request(app).patch(`/api/purchase-orders/${poRes.body.id}/status`).set('Authorization', `Bearer ${managerToken}`).send({ status: 'DELIVERED' });
    expect(delivRes.status).toBe(200);

    const dupDeliv = await request(app).patch(`/api/purchase-orders/${poRes.body.id}/status`).set('Authorization', `Bearer ${managerToken}`).send({ status: 'DELIVERED' });
    expect(dupDeliv.status).toBe(400);

    const afterProd = await request(app).get(`/api/products/${productId}`).set('Authorization', `Bearer ${managerToken}`);
    expect(afterProd.body.currentStock).toBe(14);
    expect(afterProd.body.isLowStock).toBe(false);

    // Soft delete sets isActive = false
    const delRes = await request(app).delete(`/api/products/${productId}`).set('Authorization', `Bearer ${managerToken}`);
    expect(delRes.status).toBe(204);
  });
});