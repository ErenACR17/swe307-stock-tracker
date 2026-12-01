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
  "message": "Cannot deduct 10 units; only 4 units in stock for product ID 1."
}
```

| Status | Meaning |
| :--- | :--- |
| `400 Bad Request` | Validation error, insufficient stock, or invalid order state transition |
| `401 Unauthorized` | Missing, invalid, or expired JWT token |
| `403 Forbidden` | Authenticated user lacks required role (`MANAGER`) |
| `404 Not Found` | Resource (product, barcode, order, supplier) does not exist |
| `409 Conflict` | Duplicate `sku`, `barcode`, or `email` |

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
Authenticates a user and returns a JWT token.

**Request Body:**
```json
{
  "email": "manager@cafe.local",
  "password": "Password123!"
}
```

**Response (`200 OK`):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "name": "Ahmet Demir",
    "email": "manager@cafe.local",
    "role": "MANAGER"
  }
}
```

### `GET /api/auth/me` `[MANAGER, STAFF]`
Returns the currently authenticated user profile.

---

## 3. Dashboard

### `GET /api/dashboard/summary` `[MANAGER, STAFF]`
Returns top-level KPIs and recent activity for the dashboard screen.

**Response (`200 OK`):**
```json
{
  "totalProducts": 28,
  "lowStockCount": 4,
  "openOrdersCount": 2,
  "totalInventoryValue": 24850.00,
  "recentMovements": [
    {
      "id": 102,
      "productName": "Espresso Beans 1kg",
      "type": "OUT",
      "quantity": 2,
      "createdAt": "2026-12-01T11:30:00Z"
    }
  ]
}
```

---

## 4. Products

### `GET /api/products` `[MANAGER, STAFF]`
Lists all products. Supports optional query filters: `?search=milk&category=Dairy&lowStock=true`.

**Response (`200 OK`):**
```json
[
  {
    "id": 1,
    "sku": "COF-001",
    "barcode": "8690001234567",
    "name": "Espresso Beans 1kg",
    "category": "Coffee",
    "unit": "kg",
    "unitPrice": 420.00,
    "currentStock": 4,
    "minStockLevel": 5,
    "maxStockLevel": 20,
    "reorderStrategy": "FIXED_MIN_MAX",
    "supplierId": 2,
    "supplierName": "Anatolia Coffee Roasters",
    "isLowStock": true,
    "updatedAt": "2026-12-01T10:15:00Z"
  }
]
```

### `GET /api/products/:id` `[MANAGER, STAFF]`
Returns a single product by ID.

### `GET /api/products/barcode/:barcode` `[MANAGER, STAFF]`
Looks up a product by scanned barcode or QR code (used by `html5-qrcode` scanner). Returns `404 Not Found` if unregistered.

### `POST /api/products` `[MANAGER]`
Creates a new product.

**Request Body:**
```json
{
  "sku": "DAI-001",
  "barcode": "8690007654321",
  "name": "Whole Milk 1L",
  "category": "Dairy",
  "unit": "L",
  "unitPrice": 45.00,
  "currentStock": 18,
  "minStockLevel": 10,
  "maxStockLevel": 36,
  "reorderStrategy": "DAILY_CONSUMPTION",
  "supplierId": 1
}
```

**Response (`201 Created`):** Created product object.

### `PUT /api/products/:id` `[MANAGER]`
Updates product details, stock thresholds, supplier, or `reorderStrategy`.

### `DELETE /api/products/:id` `[MANAGER]`
Deletes a product (`204 No Content`).

---

## 5. Stock Movements

### `GET /api/stock-movements` `[MANAGER, STAFF]`
Lists stock movement history. Optional filters: `?productId=1&type=OUT&limit=50`.

**Response (`200 OK`):**
```json
[
  {
    "id": 101,
    "productId": 1,
    "productName": "Espresso Beans 1kg",
    "userId": 2,
    "userName": "Selin Kaya",
    "type": "OUT",
    "quantity": 2,
    "note": "Morning shift usage",
    "createdAt": "2026-12-01T09:45:00Z"
  }
]
```

### `POST /api/stock-movements` `[MANAGER, STAFF]`
Records an `IN`, `OUT`, or `WRITE_OFF` movement inside a database transaction, updates `products.currentStock`, and publishes the `stockChanged` event to **LowStockAlert (Observer)**.

**Request Body:**
```json
{
  "productId": 1,
  "type": "OUT",
  "quantity": 2,
  "note": "Morning shift usage"
}
```

**Response (`201 Created`):**
```json
{
  "movement": {
    "id": 102,
    "productId": 1,
    "userId": 2,
    "type": "OUT",
    "quantity": 2,
    "note": "Morning shift usage",
    "createdAt": "2026-12-01T11:30:00Z"
  },
  "updatedStock": 3,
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
    "id": 2,
    "name": "Anatolia Coffee Roasters",
    "contactName": "Mehmet Yilmaz",
    "email": "orders@anatoliacoffee.com",
    "phone": "+90 555 123 4567",
    "leadTimeDays": 3
  }
]
```

### `POST /api/suppliers` `[MANAGER]`
Creates a new supplier.

### `PUT /api/suppliers/:id` `[MANAGER]`
Updates supplier contact details or `leadTimeDays`.

### `DELETE /api/suppliers/:id` `[MANAGER]`
Deletes a supplier (`204 No Content`). Returns `409 Conflict` if referenced by existing purchase orders.

---

## 7. Purchase Orders

### `GET /api/purchase-orders` `[MANAGER, STAFF]`
Lists purchase orders with line items. Optional filter: `?status=SENT&supplierId=2`.

**Response (`200 OK`):**
```json
[
  {
    "id": 12,
    "supplierId": 2,
    "supplierName": "Anatolia Coffee Roasters",
    "createdById": 1,
    "createdByName": "Ahmet Demir",
    "status": "SENT",
    "totalAmount": 4800.00,
    "createdAt": "2026-12-01T08:00:00Z",
    "updatedAt": "2026-12-01T08:30:00Z",
    "items": [
      {
        "id": 21,
        "productId": 1,
        "productName": "Espresso Beans 1kg",
        "quantity": 16,
        "unitCost": 300.00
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
  "supplierId": 2,
  "items": [
    {
      "productId": 1,
      "quantity": 16,
      "unitCost": 300.00
    }
  ]
}
```

**Response (`201 Created`):** Created purchase order object.

### `PATCH /api/purchase-orders/:id/status` `[MANAGER]`
Transitions a purchase order along the state machine:
`DRAFT -> SENT -> CONFIRMED -> DELIVERED` (or `-> CANCELLED` from `DRAFT`, `SENT`, or `CONFIRMED`).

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
    "id": 7,
    "productId": 1,
    "productName": "Espresso Beans 1kg",
    "supplierId": 2,
    "currentStock": 3,
    "minStockLevel": 5,
    "suggestedQuantity": 17,
    "strategyUsed": "FIXED_MIN_MAX",
    "isResolved": false,
    "createdAt": "2026-12-01T11:30:00Z",
    "resolvedAt": null
  }
]
```

### `PATCH /api/alerts/:id/resolve` `[MANAGER]`
Marks an alert as resolved (`isResolved: true`).

### `GET /api/reorder-suggestions` `[MANAGER]`
Computes real-time restock recommendations for all low-stock products using the **Strategy** module (`ReorderSuggestion`). Optional override query: `?strategy=FIXED_MIN_MAX|DAILY_CONSUMPTION|LEAD_TIME_CONSUMPTION`.

**Response (`200 OK`):**
```json
[
  {
    "productId": 1,
    "productName": "Espresso Beans 1kg",
    "supplierId": 2,
    "supplierName": "Anatolia Coffee Roasters",
    "currentStock": 3,
    "minStockLevel": 5,
    "maxStockLevel": 20,
    "suggestedQuantity": 17,
    "strategyUsed": "FIXED_MIN_MAX"
  }
]
```