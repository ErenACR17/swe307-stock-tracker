const bcrypt = require('bcryptjs');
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
  const testProducts = await prisma.product.findMany({ where: { sku: { startsWith: 'TST-' } }, select: { id: true } });
  const ids = testProducts.map((p) => p.id);
  if (ids.length > 0) {
    const items = await prisma.purchaseOrderItem.findMany({ where: { productId: { in: ids } }, select: { orderId: true } });
    const orderIds = [...new Set(items.map((i) => i.orderId))];
    await prisma.lowStockAlert.deleteMany({ where: { productId: { in: ids } } });
    await prisma.purchaseOrderItem.deleteMany({ where: { productId: { in: ids } } });
    if (orderIds.length > 0) await prisma.purchaseOrder.deleteMany({ where: { id: { in: orderIds } } });
    await prisma.stockMovement.deleteMany({ where: { productId: { in: ids } } });
    await prisma.product.deleteMany({ where: { id: { in: ids } } });
  }
  await prisma.user.deleteMany({ where: { email: { startsWith: 'tst-' } } });
  await prisma.$disconnect();
});

describe('SWE307 Stock Tracker API', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('Validation & RBAC: 403 for STAFF, 400 for non-integer levels, invalid IDs and supplier params', async () => {
    const forbidden = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ sku: `TST-${RUN_ID}-403`, name: 'Forbidden Item', category: 'Dairy', unitPrice: 10 });
    expect(forbidden.status).toBe(403);

    expect((await request(app).get('/api/products/not-a-number').set('Authorization', `Bearer ${managerToken}`)).status).toBe(400);
    expect((await request(app).delete('/api/suppliers/abc').set('Authorization', `Bearer ${managerToken}`)).status).toBe(400);
    expect((await request(app).post('/api/suppliers').set('Authorization', `Bearer ${managerToken}`).send({ name: 'Bad Lead', leadTimeDays: 'abc' })).status).toBe(400);
    expect((await request(app).post('/api/products').set('Authorization', `Bearer ${managerToken}`).send({ sku: `TST-${RUN_ID}-FLT`, name: 'Float Min', category: 'Dairy', unitPrice: 10, minStockLevel: 2.5 })).status).toBe(400);
    expect((await request(app).get('/api/reorder-suggestions?strategy=UNKNOWN_RULE').set('Authorization', `Bearer ${managerToken}`)).status).toBe(400);
  });

  test('Product lifecycle: atomic stock updates, observer alert, idempotent order delivery, and alert close on deactivation', async () => {
    const createRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ sku: `TST-${RUN_ID}`, name: 'Test Product', category: 'Dairy', unitPrice: 20, initialStock: 6, minStockLevel: 5, maxStockLevel: 15, supplierId });
    expect(createRes.status).toBe(201);
    const productId = createRes.body.id;

    // Partial PUT with maxStockLevel < existing minStockLevel (5) returns 400
    const badMax = await request(app).put(`/api/products/${productId}`).set('Authorization', `Bearer ${managerToken}`).send({ maxStockLevel: 3 });
    expect(badMax.status).toBe(400);

    // Deduct 2 units -> stock becomes 4 (<= 5) -> Observer emits & creates alert
    const outRes = await request(app).post('/api/stock-movements').set('Authorization', `Bearer ${staffToken}`).send({ productId, type: 'OUT', quantity: 2, note: 'Test sale' });
    expect(outRes.status).toBe(201);
    expect(outRes.body.lowStockAlertTriggered).toBe(true);

    // Insufficient stock returns 400
    const failOut = await request(app).post('/api/stock-movements').set('Authorization', `Bearer ${staffToken}`).send({ productId, type: 'OUT', quantity: 99 });
    expect(failOut.status).toBe(400);

    // Purchase order DRAFT -> SENT -> DELIVERED auto-restocks once; duplicate DELIVERED returns 400
    const poRes = await request(app).post('/api/purchase-orders').set('Authorization', `Bearer ${managerToken}`).send({ supplierId, items: [{ productId, quantity: 10, unitCost: 15 }] });
    expect(poRes.status).toBe(201);

    await request(app).patch(`/api/purchase-orders/${poRes.body.id}/status`).set('Authorization', `Bearer ${managerToken}`).send({ status: 'SENT' });
    expect((await request(app).patch(`/api/purchase-orders/${poRes.body.id}/status`).set('Authorization', `Bearer ${managerToken}`).send({ status: 'DELIVERED' })).status).toBe(200);
    expect((await request(app).patch(`/api/purchase-orders/${poRes.body.id}/status`).set('Authorization', `Bearer ${managerToken}`).send({ status: 'DELIVERED' })).status).toBe(400);

    // Drop stock below min again (14 -> 3) so an open alert exists before deactivation
    await request(app).post('/api/stock-movements').set('Authorization', `Bearer ${staffToken}`).send({ productId, type: 'OUT', quantity: 11 });
    const openBefore = await request(app).get('/api/alerts?resolved=false').set('Authorization', `Bearer ${managerToken}`);
    expect(openBefore.body.some((a) => a.productId === productId)).toBe(true);

    // Soft delete sets isActive = false and resolves the open alert
    const delRes = await request(app).delete(`/api/products/${productId}`).set('Authorization', `Bearer ${managerToken}`);
    expect(delRes.status).toBe(204);

    const openAfter = await request(app).get('/api/alerts?resolved=false').set('Authorization', `Bearer ${managerToken}`);
    expect(openAfter.body.some((a) => a.productId === productId)).toBe(false);
  });

  test('User deactivation (KVKK): blocks login (401) and revokes existing JWT token', async () => {
    const tempEmail = `tst-${RUN_ID}@demo.local`;
    const hash = await bcrypt.hash('Demo1234!', 10);
    const tempUser = await prisma.user.create({
      data: { name: 'Temp Staff', email: tempEmail, passwordHash: hash, role: 'STAFF' },
    });

    const loginRes = await request(app).post('/api/auth/login').send({ email: tempEmail, password: 'Demo1234!' });
    expect(loginRes.status).toBe(200);
    const tempToken = loginRes.body.token;

    // STAFF cannot deactivate users (403)
    expect((await request(app).patch(`/api/users/${tempUser.id}/deactivate`).set('Authorization', `Bearer ${staffToken}`)).status).toBe(403);

    // MANAGER deactivates temp user (200)
    const deactRes = await request(app).patch(`/api/users/${tempUser.id}/deactivate`).set('Authorization', `Bearer ${managerToken}`);
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.isActive).toBe(false);

    // Existing token is immediately rejected (401) and subsequent login fails (401)
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tempToken}`)).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: tempEmail, password: 'Demo1234!' })).status).toBe(401);
  });
});