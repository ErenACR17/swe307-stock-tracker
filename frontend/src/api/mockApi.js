// Mock backend: answers the same endpoints as the real API, from src/mock/mock-data.json.
// When the API is ready (Y-K10) only VITE_USE_MOCK changes; screens do not change.
import mock from "../mock/mock-data.json";
import { ApiError } from "./ApiError.js";

const DEMO_PASSWORD = "Demo1234!";
const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

// Demo accounts (README): manager, staff, staff2
const accounts = {
  "manager@demo.local": mock["auth.login"],
  "staff@demo.local": mock["auth.loginStaff"],
  "staff2@demo.local": {
    token: "mock-jwt-token-staff2",
    user: { id: 3, name: "Zeynep Kaya", email: "staff2@demo.local", role: "STAFF" },
  },
};

const userForToken = (token) =>
  Object.values(accounts).find((a) => a.token === token)?.user ?? null;

const unauthorized = () =>
  new ApiError(401, mock.errors.unauthorized.error, mock.errors.unauthorized.message);

// key = "METHOD /path" (without /api). Handler gets ({ body, query, user }).
const routes = {
  "POST /auth/login": ({ body }) => {
    const account = accounts[body?.email?.trim().toLowerCase()];
    if (!account || body.password !== DEMO_PASSWORD) {
      throw new ApiError(401, "UNAUTHORIZED", "Wrong email or password.");
    }
    return account;
  },
  "GET /auth/me": ({ user }) => user,
  "GET /health": () => ({ status: "ok", database: "mock" }),
  "GET /dashboard/summary": () => mock["dashboard.summary"],
  "GET /products": () => mock.products,
  "GET /suppliers": () => mock.suppliers,
  "GET /stock-movements": () => mock.stockMovements,
  "GET /purchase-orders": () => mock.purchaseOrders,
  "GET /alerts": ({ query }) =>
    query.get("resolved") === "false" ? mock.alerts.filter((a) => !a.isResolved) : mock.alerts,
  "GET /reorder-suggestions": () => mock.reorderSuggestions,
};

const PUBLIC = new Set(["POST /auth/login", "GET /health"]);

export async function mockRequest(method, path, body, token) {
  await delay();
  const [pathname, search = ""] = path.split("?");
  const key = `${method} ${pathname}`;
  const handler = routes[key];
  if (!handler) throw new ApiError(404, "NOT_FOUND", `Mock endpoint not implemented yet: ${key}`);
  const user = userForToken(token);
  if (!PUBLIC.has(key) && !user) throw unauthorized();
  return structuredClone(handler({ body, query: new URLSearchParams(search), user }));
}
