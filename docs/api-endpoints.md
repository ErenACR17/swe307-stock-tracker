# REST API Contract (Report 5.8)

This document defines the REST API specification for the **Small Business Inventory and Order Tracking System** (Group 13 – CodeHub). Frontend mock data and real API integration must adhere strictly to these endpoints and JSON schemas.

* **Base URL (Local):** `http://localhost:5000/api`
* **Frontend Origin (CORS):** `http://localhost:5173` (Vite) and `http://localhost:3000`
* **Content-Type:** `application/json`
* **Authentication:** Bearer JWT in `Authorization: Bearer <token>` header (except `/api/auth/login` and `/api/health`).

---

## 1. Standard Error Response & Status Codes

All error responses return a consistent JSON structure:

```json
{
  "error": "INSUFFICIENT_STOCK",
  "message": "Cannot deduct 10 units; only 4 units in stock for product ID 3."
}
```

| Status | Meaning |
| :--- | :--- |
| `400 Bad Request` | Validation error, insufficient stock, movement for a deactivated product, or invalid order state transition |
| `401 Unauthorized` | Missing, invalid, or expired JWT token |
| `403 Forbidden` | Authenticated user lacks required role (`MANAGER`) |
| `404 Not Found` | Resource (product, barcode, order, supplier) does not exist |
| `409 Conflict` | Duplicate `sku`, `barcode`, or `email`; deleting a supplier that has purchase orders |

---

## 2. Health & Authentication

### `GET /api/health` `[Public]`
Verifies API and database connectivity.

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "database": "connected"
}
```

### `POST /api/auth/login` `[Public]`
Authenticates an active user and returns a JWT token. Returns `401 Unauthorized` if credentials are invalid or if the account is deactivated (`isActive = false`).

**Request Body:**
```json
{
  "email": "manager@demo.local",
  "password": "Demo1234!"
}
```

**Response (`200 OK`):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "name": "Ayşe Yılmaz",
    "email": "manager@demo.local",
    "role": "MANAGER"
  }
}
```

### `GET /api/auth/me` `[MANAGER, STAFF]`
Returns the currently authenticated user profile.

---

## 3. Dashboard

### `GET /api/dashboard/summary` `[MANAGER, STAFF]`
Returns top-level KPIs and recent activity for the dashboard screen. `lowStockCount` counts active products with `currentStock <= minStockLevel`; `openOrdersCount` counts purchase orders in `DRAFT`, `SENT` or `CONFIRMED`; `totalInventoryValue` is the sum of `currentStock × unitPrice` over active products; `recentMovements` holds the latest 10 movements.

**Response (`200 OK`):**
```json
{
  "totalProducts": 12,
  "lowStockCount": 2,
  "openOrdersCount": 1,
  "totalInventoryValue": 11880.00,
  "recentMovements": [
    {
      "id": 120,
      "productName": "Milk 1 L",
      "type": "OUT",
      "quantity": 6,
      "createdAt": "2026-11-30T15:00:00Z"
    }
  ]
}
```

---

## 4. Products

### `GET /api/products` `[MANAGER, STAFF]`
Lists active products. Supports optional query filters: `?search=milk&category=Dairy&lowStock=true`. Deactivated products are included only with `?includeInactive=true`.

**Response (`200 OK`):**
```json
[
  {
    "id": 1,
    "sku": "SUT-001",
    "barcode": "2000000000015",
    "name": "Milk 1 L",
    "category": "Dairy",
    "unit": "pcs",
    "unitPrice": 32.50,
    "currentStock": 18,
    "minStockLevel": 12,
    "maxStockLevel": 48,
    "reorderStrategy": "DAILY_CONSUMPTION",
    "supplierId": 1,
    "supplierName": "Aegean Dairy",
    "isLowStock": false,
    "isActive": true,
    "updatedAt": "2026-12-01T08:00:00Z"
  }
]
```

### `GET /api/products/:id` `[MANAGER, STAFF]`
Returns a single product by ID.

### `GET /api/products/barcode/:barcode` `[MANAGER, STAFF]`
Looks up an active product by scanned barcode or QR code (used by `html5-qrcode` scanner). Returns `404 Not Found` if unregistered or deactivated.

### `POST /api/products` `[MANAGER]`
Creates a new product. `currentStock` is not accepted: the product starts at 0. If the optional `initialStock` is above 0, the same transaction records it as an `IN` stock movement with the note `Opening stock`, so every unit on hand has a movement behind it.

**Request Body:**
```json
{
  "sku": "SUT-004",
  "barcode": "2000000000138",
  "name": "Butter 250 g",
  "category": "Dairy",
  "unit": "pcs",
  "unitPrice": 85.00,
  "initialStock": 10,
  "minStockLevel": 4,
  "maxStockLevel": 16,
  "reorderStrategy": "FIXED_MIN_MAX",
  "supplierId": 1
}
```

**Response (`201 Created`):** Created product object.

### `PUT /api/products/:id` `[MANAGER]`
Updates product details, stock thresholds, supplier, or `reorderStrategy`. `currentStock` cannot be changed here; quantities change only through stock movements.

### `DELETE /api/products/:id` `[MANAGER]`
Deactivates a product (`isActive = false`, `204 No Content`). Products are never hard-deleted, so their stock movements, order lines and alerts stay in the history. A deactivated product is hidden from lists and barcode lookup, and new movements for it are rejected with `400`.

---

## 5. Stock Movements

### `GET /api/stock-movements` `[MANAGER, STAFF]`
Lists stock movement history. Optional filters: `?productId=1&type=OUT&limit=50`.

**Response (`200 OK`):**
```json
[
  {
    "id": 120,
    "productId": 1,
    "productName": "Milk 1 L",
    "userId": 3,
    "userName": "Zeynep Kaya",
    "type": "OUT",
    "quantity": 6,
    "note": "Daily sales",
    "createdAt": "2026-11-30T15:00:00Z"
  }
]
```

### `POST /api/stock-movements` `[MANAGER, STAFF]`
Records an `IN`, `OUT`, or `WRITE_OFF` movement inside a database transaction, updates `products.currentStock`, and publishes the `stockChanged` event to **LowStockAlert (Observer)**. `quantity` must be a whole number above 0; `OUT` and `WRITE_OFF` return `400 INSUFFICIENT_STOCK` if `quantity > currentStock`. Movements cannot be edited or deleted.

**Request Body:**
```json
{
  "productId": 1,
  "type": "OUT",
  "quantity": 6,
  "note": "Morning sales"
}
```

**Response (`201 Created`):**
```json
{
  "movement": {
    "id": 121,
    "productId": 1,
    "userId": 2,
    "type": "OUT",
    "quantity": 6,
    "note": "Morning sales",
    "createdAt": "2026-12-01T09:30:00Z"
  },
  "updatedStock": 12,
  "lowStockAlertTriggered": true
}
```

---

## 6. Suppliers

### `GET /api/suppliers` `[MANAGER, STAFF]`
Lists all suppliers.

**Response (`200 OK`):**
```json
[
  {
    "id": 1,
    "name": "Aegean Dairy",
    "contactName": "Hasan Çelik",
    "email": "siparis@egesut.example",
    "phone": "0232 000 00 01",
    "leadTimeDays": 1
  }
]
```

### `POST /api/suppliers` `[MANAGER]`
Creates a new supplier.

### `PUT /api/suppliers/:id` `[MANAGER]`
Updates supplier contact details or `leadTimeDays`.

### `DELETE /api/suppliers/:id` `[MANAGER]`
Deletes a supplier (`204 No Content`). Products of the supplier keep working with no default supplier (`supplierId = null`). Returns `409 Conflict` if referenced by existing purchase orders.

---

## 7. Purchase Orders

### `GET /api/purchase-orders` `[MANAGER, STAFF]`
Lists purchase orders with line items. Optional filters: `?status=SENT&supplierId=1`. `status` also accepts a comma-separated list, e.g. `?status=DRAFT,SENT,CONFIRMED` for all open orders.

**Response (`200 OK`):**
```json
[
  {
    "id": 6,
    "supplierId": 1,
    "supplierName": "Aegean Dairy",
    "createdById": 1,
    "createdByName": "Ayşe Yılmaz",
    "status": "SENT",
    "totalAmount": 2628.00,
    "createdAt": "2026-12-01T10:00:00Z",
    "updatedAt": "2026-12-01T10:30:00Z",
    "items": [
      {
        "id": 10,
        "productId": 1,
        "productName": "Milk 1 L",
        "quantity": 42,
        "unitCost": 26.00
      },
      {
        "id": 11,
        "productId": 3,
        "productName": "White Cheese 500 g",
        "quantity": 16,
        "unitCost": 96.00
      }
    ]
  }
]
```

### `POST /api/purchase-orders` `[MANAGER]`
Creates a new purchase order in `DRAFT` status.

**Request Body:**
```json
{
  "supplierId": 1,
  "items": [
    {
      "productId": 1,
      "quantity": 42,
      "unitCost": 26.00
    },
    {
      "productId": 3,
      "quantity": 16,
      "unitCost": 96.00
    }
  ]
}
```

At least one line is required; every line needs `quantity > 0` and `unitCost >= 0`. The server calculates `totalAmount` (sum of `quantity × unitCost`).

**Response (`201 Created`):** Created purchase order object.

### `PATCH /api/purchase-orders/:id/status` `[MANAGER]`
Transitions a purchase order along the state machine:
`DRAFT -> SENT -> CONFIRMED -> DELIVERED`, `SENT -> DELIVERED` (the supplier delivers without a separate confirmation), or `-> CANCELLED` from `DRAFT`, `SENT`, or `CONFIRMED`. `DELIVERED` and `CANCELLED` are final.

> **Side Effect:** Transitioning to `DELIVERED` atomically creates `IN` stock movements for each item, updates `products.currentStock`, and resolves open low-stock alerts if stock rises above `minStockLevel`.

**Request Body:**
```json
{
  "status": "DELIVERED"
}
```

**Response (`200 OK`):** Updated purchase order object. Returns `400 Bad Request` on invalid transitions.

---

## 8. Low-Stock Alerts & Reorder Suggestions (Observer & Strategy)

### `GET /api/alerts` `[MANAGER, STAFF]`
Lists alerts generated by the **Observer** (`LowStockAlert`). Optional filter: `?resolved=false`.

**Response (`200 OK`):**
```json
[
  {
    "id": 6,
    "productId": 1,
    "productName": "Milk 1 L",
    "supplierId": 1,
    "currentStock": 12,
    "minStockLevel": 12,
    "suggestedQuantity": 42,
    "strategyUsed": "DAILY_CONSUMPTION",
    "isResolved": false,
    "createdAt": "2026-12-01T09:30:00Z",
    "resolvedAt": null
  }
]
```

### `PATCH /api/alerts/:id/resolve` `[MANAGER]`
Marks an alert as resolved manually (`isResolved: true`, `resolvedAt` = now). Alerts are also resolved automatically when a movement or delivery brings the stock above `minStockLevel`.

### `GET /api/reorder-suggestions` `[MANAGER]`
Computes real-time restock recommendations for all low-stock products using the **Strategy** module (`ReorderSuggestion`). Optional override query: `?strategy=FIXED_MIN_MAX|DAILY_CONSUMPTION|LEAD_TIME_CONSUMPTION`.

**Response (`200 OK`):**
```json
[
  {
    "productId": 3,
    "productName": "White Cheese 500 g",
    "supplierId": 1,
    "supplierName": "Aegean Dairy",
    "currentStock": 4,
    "minStockLevel": 5,
    "maxStockLevel": 20,
    "suggestedQuantity": 16,
    "strategyUsed": "FIXED_MIN_MAX"
  }
]
```

---

## 9. Users (KVKK Access Revocation)

### `GET /api/users` `[MANAGER]`
Lists all staff and manager accounts (`id`, `name`, `email`, `role`, `isActive`, `createdAt`).

### `PATCH /api/users/:id/deactivate` `[MANAGER]`
Deactivates a user account (`isActive = false`). Deactivated users cannot log in and any existing JWT token is rejected with `401 Unauthorized`. Users are never hard-deleted so `stock_movements` and `purchase_orders` audit logs remain intact. Managers cannot deactivate their own account (`400`).