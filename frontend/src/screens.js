// Single source of truth for the 10 screens (docs/ui/screen-list.md).
// Routes, the side menu and the role checks are all built from this table.
// Roles: MANAGER, STAFF. `roles` lists who may open the route.
const ALL = ["MANAGER", "STAFF"];
const MANAGER = ["MANAGER"];

export const screens = [
  { id: 2, title: "Dashboard", path: "/", roles: ALL, menu: true, api: "GET /api/dashboard/summary", mock: "dashboard.summary" },
  { id: 3, title: "Products", path: "/products", roles: ALL, menu: true, api: "GET /api/products", mock: "products" },
  { id: 4, title: "Add product", path: "/products/new", roles: MANAGER, menu: false, api: "POST /api/products", mock: "products, suppliers" },
  { id: 4, title: "Edit product", path: "/products/:id/edit", roles: MANAGER, menu: false, api: "PUT /api/products/:id", mock: "products, suppliers" },
  { id: 5, title: "Stock Movement", path: "/movements/new", roles: ALL, menu: true, api: "POST /api/stock-movements", mock: "products, errors.insufficientStock" },
  { id: 6, title: "Alerts & Suggestions", path: "/alerts", roles: ALL, menu: true, api: "GET /api/alerts", mock: "alerts, reorderSuggestions" },
  { id: 7, title: "Purchase Orders", path: "/orders", roles: ALL, menu: true, api: "GET /api/purchase-orders", mock: "purchaseOrders" },
  { id: 8, title: "New order", path: "/orders/new", roles: MANAGER, menu: false, api: "POST /api/purchase-orders", mock: "suppliers, products, reorderSuggestions" },
  { id: 9, title: "Suppliers", path: "/suppliers", roles: MANAGER, menu: true, api: "GET /api/suppliers", mock: "suppliers" },
  { id: 10, title: "Movement History", path: "/movements", roles: ALL, menu: true, api: "GET /api/stock-movements", mock: "stockMovements" },
];

export const canOpen = (user, screen) => !!user && screen.roles.includes(user.role);
