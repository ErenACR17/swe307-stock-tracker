/**
 * Demo data seed for the Small Business Inventory and Order Tracking System.
 * Proposed location: backend/prisma/seed.js (Backend Developer to move and wire it up).
 * Requires: @prisma/client, bcryptjs. Matches the Prisma schema in docs/database-schema.md.
 *
 * Run (after `npx prisma migrate dev`):  node prisma/seed.js
 * The script deletes existing data first, so use it only on a local / demo database.
 */
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;
const today = new Date();
today.setHours(0, 0, 0, 0);
// returns a timestamp `daysAgo` days before today at the given hour
const at = (daysAgo, hour = 10) => new Date(today.getTime() - daysAgo * DAY + hour * 60 * 60 * 1000);

const HISTORY_DAYS = 14;
// small day-to-day variation added to the average daily usage (repeats every 7 days)
const VARIATION = [-1, 0, 1, 0, 1, -1, 0];

async function main() {
  // ---- clean up (children first) ----
  await prisma.lowStockAlert.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.product.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.user.deleteMany();

  // ---- users (demo passwords for the local demo only) ----
  const hash = await bcrypt.hash("Demo1234!", 10);
  const manager = await prisma.user.create({ data: { name: "Ayşe Yılmaz", email: "manager@demo.local", passwordHash: hash, role: "MANAGER" } });
  const staff1 = await prisma.user.create({ data: { name: "Mehmet Demir", email: "staff@demo.local", passwordHash: hash, role: "STAFF" } });
  const staff2 = await prisma.user.create({ data: { name: "Zeynep Kaya", email: "staff2@demo.local", passwordHash: hash, role: "STAFF" } });
  // sales on even days ago are recorded by Mehmet, on odd days ago by Zeynep (matches the wireframes)
  const staffUsers = [staff1, staff2];

  // ---- suppliers ----
  const sDairy = await prisma.supplier.create({ data: { name: "Aegean Dairy", contactName: "Hasan Çelik", phone: "0232 000 00 01", email: "siparis@egesut.example", leadTimeDays: 1 } });
  const sFood = await prisma.supplier.create({ data: { name: "Anatolia Food Wholesale", contactName: "Elif Aydın", phone: "0212 000 00 02", email: "siparis@anadolugida.example", leadTimeDays: 2 } });
  const sClean = await prisma.supplier.create({ data: { name: "Marmara Cleaning Supplies", contactName: "Burak Şahin", phone: "0216 000 00 03", email: "siparis@marmaratemizlik.example", leadTimeDays: 5 } });

  // ---- products ----
  // finalStock = quantity on hand when the demo starts; dailyUse = average OUT per day.
  // Barcodes use the GS1 prefix 20, which is reserved for in-store (internal) codes; the last digit is the EAN-13 check digit.
  const products = [
    { sku: "SUT-001", barcode: "2000000000015", name: "Milk 1 L",                  category: "Dairy", unit: "pcs",  unitPrice: 32.5,  min: 12, max: 48, strategy: "DAILY_CONSUMPTION",     supplier: sDairy, dailyUse: 6, finalStock: 18 },
    { sku: "SUT-002", barcode: "2000000000022", name: "Yogurt 1 kg",              category: "Dairy", unit: "pcs",  unitPrice: 55,    min: 6,  max: 24, strategy: "FIXED_MIN_MAX",         supplier: sDairy, dailyUse: 2, finalStock: 8 },
    { sku: "SUT-003", barcode: "2000000000039", name: "White Cheese 500 g",       category: "Dairy", unit: "pcs",  unitPrice: 120,   min: 5,  max: 20, strategy: "FIXED_MIN_MAX",         supplier: sDairy, dailyUse: 1, finalStock: 4 },
    { sku: "GDA-001", barcode: "2000000000046", name: "Rice 1 kg",              category: "Dry Food",    unit: "pcs",  unitPrice: 65,    min: 10, max: 40, strategy: "LEAD_TIME_CONSUMPTION", supplier: sFood,  dailyUse: 2, finalStock: 25 },
    { sku: "GDA-002", barcode: "2000000000053", name: "Pasta 500 g",            category: "Dry Food",    unit: "pcs",  unitPrice: 22,    min: 15, max: 60, strategy: "DAILY_CONSUMPTION",     supplier: sFood,  dailyUse: 4, finalStock: 30 },
    { sku: "GDA-003", barcode: "2000000000060", name: "Sunflower Oil 1 L",         category: "Dry Food",    unit: "pcs",  unitPrice: 95,    min: 8,  max: 36, strategy: "FIXED_MIN_MAX",         supplier: sFood,  dailyUse: 2, finalStock: 6 },
    { sku: "GDA-004", barcode: "2000000000077", name: "Granulated Sugar 1 kg",           category: "Dry Food",    unit: "pcs",  unitPrice: 45,    min: 10, max: 40, strategy: "LEAD_TIME_CONSUMPTION", supplier: sFood,  dailyUse: 2, finalStock: 22 },
    { sku: "GDA-005", barcode: "2000000000084", name: "Black Tea 1 kg",           category: "Dry Food",    unit: "pcs",  unitPrice: 210,   min: 5,  max: 30, strategy: "FIXED_MIN_MAX",         supplier: sFood,  dailyUse: 1, finalStock: 12 },
    { sku: "TMZ-001", barcode: "2000000000091", name: "Dish Soap 750 ml", category: "Cleaning",     unit: "pcs",  unitPrice: 60,    min: 6,  max: 30, strategy: "LEAD_TIME_CONSUMPTION", supplier: sClean, dailyUse: 1, finalStock: 14 },
    { sku: "TMZ-002", barcode: "2000000000107", name: "Toilet Paper 16-pack",     category: "Cleaning",     unit: "pack", unitPrice: 180,   min: 5,  max: 24, strategy: "FIXED_MIN_MAX",         supplier: sClean, dailyUse: 1, finalStock: 9 },
    { sku: "TMZ-003", barcode: "2000000000114", name: "Trash Bags (roll)",        category: "Cleaning",     unit: "pack", unitPrice: 40,    min: 8,  max: 36, strategy: "LEAD_TIME_CONSUMPTION", supplier: sClean, dailyUse: 1, finalStock: 20 },
    { sku: "TMZ-004", barcode: "2000000000121", name: "Liquid Hand Soap 1 L",           category: "Cleaning",     unit: "pcs",  unitPrice: 75,    min: 4,  max: 24, strategy: "FIXED_MIN_MAX",         supplier: sClean, dailyUse: 1, finalStock: 10 },
  ];

  // ---- past events that are not daily usage ----
  // delivered purchase orders (their Stock In movements are created with the order below)
  const deliveredOrders = [
    { supplier: sDairy, createdDaysAgo: 11, deliveredDaysAgo: 10, items: [{ sku: "SUT-001", qty: 36 }, { sku: "SUT-002", qty: 14 }] },
    { supplier: sFood,  createdDaysAgo: 8,  deliveredDaysAgo: 6,  items: [{ sku: "GDA-001", qty: 30 }, { sku: "GDA-002", qty: 40 }, { sku: "GDA-004", qty: 20 }] },
    { supplier: sDairy, createdDaysAgo: 6,  deliveredDaysAgo: 5,  items: [{ sku: "SUT-001", qty: 36 }] },
  ];
  const deliveredQty = (sku) => deliveredOrders.flatMap((o) => o.items).filter((i) => i.sku === sku).reduce((s, i) => s + i.qty, 0);
  // write-offs
  const writeOffs = [
    { sku: "SUT-002", qty: 2, daysAgo: 4, note: "Expired" },
    { sku: "SUT-001", qty: 1, daysAgo: 2, note: "Damaged packaging" },
  ];

  for (const p of products) {
    // daily OUT quantities for the last HISTORY_DAYS days (day HISTORY_DAYS-1 ... day 1); none today
    const outs = [];
    for (let d = HISTORY_DAYS - 1; d >= 1; d--) {
      outs.push({ daysAgo: d, qty: Math.max(0, p.dailyUse + VARIATION[d % 7]) });
    }
    const totalOut = outs.reduce((s, o) => s + o.qty, 0);
    const totalWriteOff = writeOffs.filter((w) => w.sku === p.sku).reduce((s, w) => s + w.qty, 0);
    const totalDelivered = deliveredQty(p.sku);
    // opening stock chosen so that the movement history ends exactly at finalStock
    const opening = p.finalStock + totalOut + totalWriteOff - totalDelivered;
    if (opening <= 0) throw new Error(`Opening stock must be positive for ${p.sku}`);

    const product = await prisma.product.create({
      data: {
        sku: p.sku, barcode: p.barcode, name: p.name, category: p.category, unit: p.unit,
        unitPrice: p.unitPrice, currentStock: p.finalStock, minStockLevel: p.min, maxStockLevel: p.max,
        reorderStrategy: p.strategy, supplierId: p.supplier.id, createdAt: at(HISTORY_DAYS, 8),
      },
    });
    p.id = product.id;

    const movements = [{ productId: product.id, userId: manager.id, type: "IN", quantity: opening, note: "Opening stock", createdAt: at(HISTORY_DAYS, 9) }];
    outs.forEach((o) => {
      if (o.qty > 0) movements.push({ productId: product.id, userId: staffUsers[o.daysAgo % 2].id, type: "OUT", quantity: o.qty, note: "Daily sales", createdAt: at(o.daysAgo, 18) });
    });
    writeOffs.filter((w) => w.sku === p.sku).forEach((w) =>
      movements.push({ productId: product.id, userId: staff1.id, type: "WRITE_OFF", quantity: w.qty, note: w.note, createdAt: at(w.daysAgo, 11) }));
    await prisma.stockMovement.createMany({ data: movements });
  }
  const bySku = Object.fromEntries(products.map((p) => [p.sku, p]));

  // ---- purchase orders ----
  // delivered orders, each with one Stock In movement per line
  for (const o of deliveredOrders) {
    const items = o.items.map((i) => ({ productId: bySku[i.sku].id, quantity: i.qty, unitCost: Number((bySku[i.sku].unitPrice * 0.8).toFixed(2)) }));
    const po = await prisma.purchaseOrder.create({
      data: {
        supplierId: o.supplier.id, createdById: manager.id, status: "DELIVERED",
        totalAmount: items.reduce((s, i) => s + i.quantity * i.unitCost, 0),
        createdAt: at(o.createdDaysAgo), updatedAt: at(o.deliveredDaysAgo, 9),
        items: { create: items },
      },
    });
    await prisma.stockMovement.createMany({
      data: items.map((i) => ({ productId: i.productId, userId: manager.id, type: "IN", quantity: i.quantity, note: `Order #${po.id} received`, createdAt: at(o.deliveredDaysAgo, 9) })),
    });
  }

  // PO 4: SENT, waiting for delivery (Marmara Cleaning Supplies, lead time 5 days)
  const po2Items = [
    { productId: bySku["TMZ-002"].id, quantity: 10, unitCost: 140 },
    { productId: bySku["TMZ-003"].id, quantity: 12, unitCost: 30 },
  ];
  await prisma.purchaseOrder.create({
    data: {
      supplierId: sClean.id, createdById: manager.id, status: "SENT",
      totalAmount: po2Items.reduce((s, i) => s + i.quantity * i.unitCost, 0),
      createdAt: at(2), updatedAt: at(2, 12), items: { create: po2Items },
    },
  });

  // PO 5: CANCELLED (shows the cancelled state in the order list)
  const po3Items = [{ productId: bySku["GDA-005"].id, quantity: 10, unitCost: 170 }];
  await prisma.purchaseOrder.create({
    data: {
      supplierId: sFood.id, createdById: manager.id, status: "CANCELLED",
      totalAmount: po3Items.reduce((s, i) => s + i.quantity * i.unitCost, 0),
      createdAt: at(11), updatedAt: at(10), items: { create: po3Items },
    },
  });

  // ---- low-stock alerts (consistent with the movement history above) ----
  const alerts = [
    // open: quantity is at or below the minimum now (FIXED_MIN_MAX: max - current)
    { sku: "SUT-003", currentStock: 4, suggested: 16, createdDaysAgo: 2, resolvedDaysAgo: null },
    { sku: "GDA-003", currentStock: 6, suggested: 30, createdDaysAgo: 2, resolvedDaysAgo: null },
    // resolved by later deliveries (history)
    { sku: "SUT-001", currentStock: 8,  suggested: 42, createdDaysAgo: 11, resolvedDaysAgo: 10 },
    { sku: "GDA-001", currentStock: 9,  suggested: 4,  createdDaysAgo: 8,  resolvedDaysAgo: 6 },
    { sku: "GDA-002", currentStock: 15, suggested: 28, createdDaysAgo: 7,  resolvedDaysAgo: 6 },
  ];
  for (const a of alerts) {
    const p = bySku[a.sku];
    await prisma.lowStockAlert.create({
      data: {
        productId: p.id, currentStock: a.currentStock, minStockLevel: p.min, suggestedQuantity: a.suggested,
        strategyUsed: p.strategy, isResolved: a.resolvedDaysAgo !== null,
        createdAt: at(a.createdDaysAgo, 18), resolvedAt: a.resolvedDaysAgo === null ? null : at(a.resolvedDaysAgo, 9),
      },
    });
  }

  console.log("Demo data loaded: 3 users, 3 suppliers, 12 products, 5 purchase orders, 5 low-stock alerts.");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
