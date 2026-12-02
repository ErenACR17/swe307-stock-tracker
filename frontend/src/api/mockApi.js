// Mock backend: answers the same endpoints as the real API (docs/api-endpoints.md).
// Data starts from src/mock/mock-data.json. Changes (new product, stock movement, order status...)
// are kept for the browser tab (sessionStorage), so reloading the page keeps them and closing the tab resets the demo.
// When the API is ready (Y-K10) only VITE_USE_MOCK changes; the screens do not change.
import seed from "../mock/mock-data.json";
import { ApiError } from "./ApiError.js";

const DEMO_PASSWORD = "Demo1234!";
const DB_KEY = "stock-tracker.mock-db";
const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- accounts
// Demo accounts (README): manager, staff, staff2
const accounts = {
  "manager@demo.local": seed["auth.login"],
  "staff@demo.local": seed["auth.loginStaff"],
  "staff2@demo.local": {
    token: "mock-jwt-token-staff2",
    user: { id: 3, name: "Zeynep Kaya", email: "staff2@demo.local", role: "STAFF" },
  },
};
const userForToken = (token) => Object.values(accounts).find((a) => a.token === token)?.user ?? null;

// ---------------------------------------------------------------- data
const freshDb = () =>
  structuredClone({
    products: seed.products,
    suppliers: seed.suppliers,
    stockMovements: seed.stockMovements,
    purchaseOrders: seed.purchaseOrders,
    alerts: seed.alerts,
  });

function loadDb() {
  try {
    const raw = sessionStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* storage unavailable: start from the seed */
  }
  return freshDb();
}

let db = loadDb();
const save = () => {
  try {
    sessionStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    /* ignore */
  }
};
export function resetMockDb() {
  db = freshDb();
  save();
}

// ---------------------------------------------------------------- helpers
const now = () => new Date().toISOString();
const nextId = (list) => list.reduce((max, x) => Math.max(max, x.id), 0) + 1;
const round2 = (n) => Math.round(n * 100) / 100;
const isInt = (n) => Number.isInteger(n);
const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt) || b.id - a.id;
const supplierName = (id) => db.suppliers.find((s) => s.id === id)?.name ?? null;

const bad = (message, code = "VALIDATION_ERROR") => new ApiError(400, code, message);
const conflict = (message, code = "CONFLICT") => new ApiError(409, code, message);
const notFound = (what) => new ApiError(404, "NOT_FOUND", `${what} not found.`);
const requireManager = (user) => {
  if (user.role !== "MANAGER") throw new ApiError(403, "FORBIDDEN", "This action requires the MANAGER role.");
};

const productView = (p) => ({
  ...p,
  supplierName: supplierName(p.supplierId),
  isLowStock: p.currentStock <= p.minStockLevel,
});
const findProduct = (id) => {
  const p = db.products.find((x) => x.id === Number(id));
  if (!p) throw notFound("Product");
  return p;
};

// Strategy module (ReorderSuggestion). The real calculation is done by the backend (Y-K4); this is a stand-in
// so that the screens can be built and tested. FIXED_MIN_MAX = refill up to the maximum. The two consumption
// strategies reuse the quantity of the latest alert for the same product and strategy (the demo seed has the
// consumption history that the real backend uses), or refill to the maximum when there is none.
function suggest(p, override) {
  const strategy = override ?? p.reorderStrategy;
  const toMax = Math.max(0, p.maxStockLevel - p.currentStock);
  if (strategy === "FIXED_MIN_MAX") return { quantity: toMax, strategy };
  const known = [...db.alerts]
    .filter((a) => a.productId === p.id && a.strategyUsed === strategy)
    .sort(byNewest)[0];
  return { quantity: known ? known.suggestedQuantity : toMax, strategy };
}

// Observer (AlertService): open / update an alert while stock <= minimum, close it when stock is above it.
function syncAlert(p) {
  const open = db.alerts.find((a) => a.productId === p.id && !a.isResolved);
  if (p.currentStock <= p.minStockLevel) {
    const s = suggest(p);
    if (open) {
      Object.assign(open, {
        currentStock: p.currentStock,
        minStockLevel: p.minStockLevel,
        suggestedQuantity: s.quantity,
        strategyUsed: s.strategy,
      });
    } else {
      db.alerts.push({
        id: nextId(db.alerts),
        productId: p.id,
        productName: p.name,
        supplierId: p.supplierId,
        currentStock: p.currentStock,
        minStockLevel: p.minStockLevel,
        suggestedQuantity: s.quantity,
        strategyUsed: s.strategy,
        isResolved: false,
        createdAt: now(),
        resolvedAt: null,
      });
    }
    return true;
  }
  if (open) {
    open.isResolved = true;
    open.resolvedAt = now();
  }
  return false;
}

function addMovement(p, type, quantity, note, user) {
  const movement = {
    id: nextId(db.stockMovements),
    productId: p.id,
    productName: p.name,
    userId: user.id,
    userName: user.name,
    type,
    quantity,
    note: note || "",
    createdAt: now(),
  };
  db.stockMovements.push(movement);
  p.currentStock += type === "IN" ? quantity : -quantity;
  p.updatedAt = now();
  return movement;
}

const STRATEGIES = ["FIXED_MIN_MAX", "DAILY_CONSUMPTION", "LEAD_TIME_CONSUMPTION"];

function readProduct(body, existingId) {
  const text = (k) => String(body?.[k] ?? "").trim();
  for (const k of ["sku", "name", "category", "unit"]) {
    if (!text(k)) throw bad(`${k} is required.`);
  }
  const unitPrice = Number(body.unitPrice);
  const min = Number(body.minStockLevel);
  const max = Number(body.maxStockLevel);
  if (!(unitPrice >= 0) || body.unitPrice === "" || body.unitPrice == null) throw bad("unitPrice must be 0 or more.");
  if (!isInt(min) || min < 0) throw bad("minStockLevel must be a whole number, 0 or more.");
  if (!isInt(max) || max < min) throw bad("maxStockLevel must be a whole number and not below minStockLevel.");
  if (!STRATEGIES.includes(body.reorderStrategy)) throw bad("reorderStrategy is not valid.");
  const supplierId = body.supplierId == null || body.supplierId === "" ? null : Number(body.supplierId);
  if (supplierId !== null && !db.suppliers.some((s) => s.id === supplierId)) throw bad("supplierId does not exist.");
  if (db.products.some((p) => p.id !== existingId && p.sku.toLowerCase() === text("sku").toLowerCase()))
    throw conflict(`SKU ${text("sku")} already exists.`, "DUPLICATE_SKU");
  // The barcode is optional (UC2); only a non-empty barcode has to be unique.
  if (text("barcode") && db.products.some((p) => p.id !== existingId && p.barcode === text("barcode")))
    throw conflict(`Barcode ${text("barcode")} already exists.`, "DUPLICATE_BARCODE");
  return {
    sku: text("sku"),
    barcode: text("barcode") || null,
    name: text("name"),
    category: text("category"),
    unit: text("unit"),
    unitPrice: round2(unitPrice),
    minStockLevel: min,
    maxStockLevel: max,
    reorderStrategy: body.reorderStrategy,
    supplierId,
  };
}

function readSupplier(body, existingId) {
  const text = (k) => String(body?.[k] ?? "").trim();
  if (!text("name")) throw bad("name is required.");
  if (!/^\S+@\S+\.\S+$/.test(text("email"))) throw bad("email is not valid.");
  const lead = Number(body.leadTimeDays);
  if (body.leadTimeDays === "" || body.leadTimeDays == null || !isInt(lead) || lead < 0)
    throw bad("leadTimeDays must be a whole number, 0 or more.");
  if (db.suppliers.some((s) => s.id !== existingId && s.email.toLowerCase() === text("email").toLowerCase()))
    throw conflict(`A supplier with email ${text("email")} already exists.`, "DUPLICATE_EMAIL");
  return { name: text("name"), contactName: text("contactName"), email: text("email"), phone: text("phone"), leadTimeDays: lead };
}

// Order state machine (docs/api-endpoints.md section 7)
const NEXT_STATUS = {
  DRAFT: ["SENT", "CANCELLED"],
  SENT: ["CONFIRMED", "DELIVERED", "CANCELLED"],
  CONFIRMED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

// ---------------------------------------------------------------- routes
const routes = [];
const route = (method, pattern, handler, isPublic = false) =>
  routes.push({ method, isPublic, re: new RegExp(`^${pattern.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`), handler });

route("POST", "/auth/login", ({ body }) => {
  const account = accounts[body?.email?.trim().toLowerCase()];
  if (!account || body.password !== DEMO_PASSWORD) throw new ApiError(401, "UNAUTHORIZED", "Wrong email or password.");
  return account;
}, true);
route("GET", "/auth/me", ({ user }) => user);
route("GET", "/health", () => ({ status: "ok", database: "mock" }), true);

route("GET", "/dashboard/summary", () => {
  const active = db.products.filter((p) => p.isActive);
  return {
    totalProducts: active.length,
    lowStockCount: active.filter((p) => p.currentStock <= p.minStockLevel).length,
    openOrdersCount: db.purchaseOrders.filter((o) => ["DRAFT", "SENT", "CONFIRMED"].includes(o.status)).length,
    totalInventoryValue: round2(active.reduce((sum, p) => sum + p.currentStock * p.unitPrice, 0)),
    recentMovements: [...db.stockMovements]
      .sort(byNewest)
      .slice(0, 10)
      .map((m) => ({ id: m.id, productName: m.productName, type: m.type, quantity: m.quantity, createdAt: m.createdAt })),
  };
});

// ---- products
route("GET", "/products", ({ query }) => {
  const search = (query.get("search") ?? "").trim().toLowerCase();
  const category = query.get("category");
  return db.products
    .filter((p) => p.isActive || query.get("includeInactive") === "true")
    .filter((p) => !search || [p.name, p.sku, p.barcode].some((v) => (v ?? "").toLowerCase().includes(search)))
    .filter((p) => !category || p.category === category)
    .filter((p) => query.get("lowStock") !== "true" || p.currentStock <= p.minStockLevel)
    .map(productView);
});
route("GET", "/products/barcode/:barcode", ({ params }) => {
  const p = db.products.find((x) => x.barcode === params.barcode && x.isActive);
  if (!p) throw notFound("Product with this barcode");
  return productView(p);
});
route("GET", "/products/:id", ({ params }) => productView(findProduct(params.id)));
route("POST", "/products", ({ body, user }) => {
  requireManager(user);
  const fields = readProduct(body);
  const initial = body.initialStock === "" || body.initialStock == null ? 0 : Number(body.initialStock);
  if (!isInt(initial) || initial < 0) throw bad("initialStock must be a whole number, 0 or more.");
  const p = { id: nextId(db.products), ...fields, currentStock: 0, isActive: true, updatedAt: now() };
  db.products.push(p);
  if (initial > 0) addMovement(p, "IN", initial, "Opening stock", user);
  syncAlert(p);
  return productView(p);
});
route("PUT", "/products/:id", ({ params, body, user }) => {
  requireManager(user);
  const p = findProduct(params.id);
  Object.assign(p, readProduct(body, p.id), { updatedAt: now() });
  syncAlert(p);
  return productView(p);
});
route("DELETE", "/products/:id", ({ params, user }) => {
  requireManager(user);
  const p = findProduct(params.id);
  p.isActive = false; // deactivate, never hard-delete
  p.updatedAt = now();
  return null;
});

// ---- stock movements
route("GET", "/stock-movements", ({ query }) => {
  const limit = Number(query.get("limit")) || 0;
  const list = db.stockMovements
    .filter((m) => !query.get("productId") || m.productId === Number(query.get("productId")))
    .filter((m) => !query.get("type") || m.type === query.get("type"))
    .sort(byNewest);
  return limit ? list.slice(0, limit) : list;
});
route("POST", "/stock-movements", ({ body, user }) => {
  const p = db.products.find((x) => x.id === Number(body?.productId));
  if (!p) throw bad("productId does not exist.");
  if (!p.isActive) throw bad(`Product ${p.name} is deactivated; no movements can be recorded.`, "PRODUCT_INACTIVE");
  if (!["IN", "OUT", "WRITE_OFF"].includes(body.type)) throw bad("type must be IN, OUT or WRITE_OFF.");
  const qty = Number(body.quantity);
  if (!isInt(qty) || qty <= 0) throw bad("quantity must be a whole number above 0.");
  if (body.type !== "IN" && qty > p.currentStock)
    throw new ApiError(400, "INSUFFICIENT_STOCK", `Cannot deduct ${qty} units; only ${p.currentStock} units in stock for product ID ${p.id}.`);
  const m = addMovement(p, body.type, qty, body.note, user);
  const lowStockAlertTriggered = syncAlert(p);
  return {
    movement: { id: m.id, productId: m.productId, userId: m.userId, type: m.type, quantity: m.quantity, note: m.note, createdAt: m.createdAt },
    updatedStock: p.currentStock,
    lowStockAlertTriggered,
  };
});

// ---- suppliers
route("GET", "/suppliers", () => db.suppliers);
route("POST", "/suppliers", ({ body, user }) => {
  requireManager(user);
  const s = { id: nextId(db.suppliers), ...readSupplier(body) };
  db.suppliers.push(s);
  return s;
});
route("PUT", "/suppliers/:id", ({ params, body, user }) => {
  requireManager(user);
  const s = db.suppliers.find((x) => x.id === Number(params.id));
  if (!s) throw notFound("Supplier");
  Object.assign(s, readSupplier(body, s.id));
  return s;
});
route("DELETE", "/suppliers/:id", ({ params, user }) => {
  requireManager(user);
  const s = db.suppliers.find((x) => x.id === Number(params.id));
  if (!s) throw notFound("Supplier");
  if (db.purchaseOrders.some((o) => o.supplierId === s.id))
    throw conflict(`${s.name} has purchase orders and cannot be deleted.`, "SUPPLIER_IN_USE");
  db.suppliers = db.suppliers.filter((x) => x.id !== s.id);
  db.products.forEach((p) => p.supplierId === s.id && (p.supplierId = null));
  return null;
});

// ---- purchase orders
route("GET", "/purchase-orders", ({ query }) => {
  const statuses = (query.get("status") ?? "").split(",").filter(Boolean);
  return db.purchaseOrders
    .filter((o) => !statuses.length || statuses.includes(o.status))
    .filter((o) => !query.get("supplierId") || o.supplierId === Number(query.get("supplierId")))
    .sort(byNewest);
});
route("POST", "/purchase-orders", ({ body, user }) => {
  requireManager(user);
  const supplier = db.suppliers.find((s) => s.id === Number(body?.supplierId));
  if (!supplier) throw bad("supplierId does not exist.");
  if (!Array.isArray(body.items) || body.items.length === 0) throw bad("An order needs at least one line.");
  let itemId = db.purchaseOrders.flatMap((o) => o.items).reduce((m, i) => Math.max(m, i.id), 0);
  const items = body.items.map((line) => {
    const p = db.products.find((x) => x.id === Number(line.productId));
    const quantity = Number(line.quantity);
    const unitCost = Number(line.unitCost);
    if (!p) throw bad("A line has a product that does not exist.");
    if (!isInt(quantity) || quantity <= 0) throw bad(`Quantity for ${p.name} must be a whole number above 0.`);
    if (line.unitCost === "" || line.unitCost == null || !(unitCost >= 0)) throw bad(`Unit cost for ${p.name} must be 0 or more.`);
    return { id: ++itemId, productId: p.id, productName: p.name, quantity, unitCost: round2(unitCost) };
  });
  const order = {
    id: nextId(db.purchaseOrders),
    supplierId: supplier.id,
    supplierName: supplier.name,
    createdById: user.id,
    createdByName: user.name,
    status: "DRAFT",
    totalAmount: round2(items.reduce((sum, i) => sum + i.quantity * i.unitCost, 0)),
    createdAt: now(),
    updatedAt: now(),
    items,
  };
  db.purchaseOrders.push(order);
  return order;
});
route("PATCH", "/purchase-orders/:id/status", ({ params, body, user }) => {
  requireManager(user);
  const o = db.purchaseOrders.find((x) => x.id === Number(params.id));
  if (!o) throw notFound("Purchase order");
  if (!NEXT_STATUS[o.status]?.includes(body?.status))
    throw new ApiError(400, "INVALID_STATUS_TRANSITION", `Order #${o.id} cannot change from ${o.status} to ${body?.status}.`);
  if (body.status === "DELIVERED") {
    // Side effect: one Stock In per line, stock updated, alerts closed if stock is above the minimum.
    for (const item of o.items) {
      const p = db.products.find((x) => x.id === item.productId);
      if (!p) continue;
      addMovement(p, "IN", item.quantity, `Order #${o.id} received`, user);
      syncAlert(p);
    }
  }
  o.status = body.status;
  o.updatedAt = now();
  return o;
});

// ---- alerts and reorder suggestions
route("GET", "/alerts", ({ query }) =>
  db.alerts.filter((a) => query.get("resolved") !== "false" || !a.isResolved).sort(byNewest)
);
route("PATCH", "/alerts/:id/resolve", ({ params, user }) => {
  requireManager(user);
  const a = db.alerts.find((x) => x.id === Number(params.id));
  if (!a) throw notFound("Alert");
  a.isResolved = true;
  a.resolvedAt = now();
  return a;
});
route("GET", "/reorder-suggestions", ({ query, user }) => {
  requireManager(user);
  const override = STRATEGIES.includes(query.get("strategy")) ? query.get("strategy") : undefined;
  return db.products
    .filter((p) => p.isActive && p.currentStock <= p.minStockLevel)
    .map((p) => {
      const s = suggest(p, override);
      return {
        productId: p.id,
        productName: p.name,
        supplierId: p.supplierId,
        supplierName: supplierName(p.supplierId),
        currentStock: p.currentStock,
        minStockLevel: p.minStockLevel,
        maxStockLevel: p.maxStockLevel,
        suggestedQuantity: s.quantity,
        strategyUsed: s.strategy,
      };
    });
});

// ---------------------------------------------------------------- entry point
export async function mockRequest(method, path, body, token) {
  await delay();
  const [pathname, search = ""] = path.split("?");
  let match = null;
  let found = null;
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = r.re.exec(pathname);
    if (m) {
      found = r;
      match = m;
      break;
    }
  }
  if (!found) throw new ApiError(404, "NOT_FOUND", `Mock endpoint not implemented yet: ${method} ${pathname}`);
  const user = userForToken(token);
  if (!found.isPublic && !user) {
    throw new ApiError(401, seed.errors.unauthorized.error, seed.errors.unauthorized.message);
  }
  const result = found.handler({ params: match.groups ?? {}, body, query: new URLSearchParams(search), user });
  if (method !== "GET") save();
  return structuredClone(result);
}
