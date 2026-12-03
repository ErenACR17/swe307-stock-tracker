# Database Schema Design (Report 5.8)

This document defines the relational database schema and Prisma data model for the **Small Business Inventory and Order Tracking System** (Group 13 – CodeHub). It is aligned with `docs/architecture/technology-stack.md` and `docs/architecture/architecture-overview.md`.

* **Database:** PostgreSQL 15+ (`stock_tracker`)
* **ORM:** Prisma
* **Roles (RBAC / KVKK Data Minimisation):** `MANAGER`, `STAFF`

---

## 1. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USERS ||--o{ STOCK_MOVEMENTS : records
    USERS ||--o{ PURCHASE_ORDERS : creates
    SUPPLIERS |o--o{ PRODUCTS : supplies
    SUPPLIERS ||--o{ PURCHASE_ORDERS : receives
    PRODUCTS ||--o{ STOCK_MOVEMENTS : tracks
    PRODUCTS ||--o{ PURCHASE_ORDER_ITEMS : included_in
    PRODUCTS ||--o{ LOW_STOCK_ALERTS : triggers
    PURCHASE_ORDERS ||--|{ PURCHASE_ORDER_ITEMS : contains

    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        enum role "MANAGER | STAFF"
        boolean is_active
        timestamp created_at
    }

    SUPPLIERS {
        int id PK
        string name
        string contact_name
        string email
        string phone
        int lead_time_days
        timestamp created_at
        timestamp updated_at
    }

    PRODUCTS {
        int id PK
        string sku UK
        string barcode UK
        string name
        string category
        string unit "kg | L | pcs | pack"
        decimal unit_price
        int current_stock
        int min_stock_level
        int max_stock_level
        enum reorder_strategy "FIXED_MIN_MAX | DAILY_CONSUMPTION | LEAD_TIME_CONSUMPTION"
        int supplier_id FK
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    STOCK_MOVEMENTS {
        int id PK
        int product_id FK
        int user_id FK
        enum type "IN | OUT | WRITE_OFF"
        int quantity
        string note
        timestamp created_at
    }

    PURCHASE_ORDERS {
        int id PK
        int supplier_id FK
        int created_by_id FK
        enum status "DRAFT | SENT | CONFIRMED | DELIVERED | CANCELLED"
        decimal total_amount
        timestamp created_at
        timestamp updated_at
    }

    PURCHASE_ORDER_ITEMS {
        int id PK
        int order_id FK
        int product_id FK
        int quantity
        decimal unit_cost
    }

    LOW_STOCK_ALERTS {
        int id PK
        int product_id FK
        int current_stock
        int min_stock_level
        int suggested_quantity
        enum strategy_used "FIXED_MIN_MAX | DAILY_CONSUMPTION | LEAD_TIME_CONSUMPTION"
        boolean is_resolved
        timestamp created_at
        timestamp resolved_at
    }
```

---

## 2. Entity & Table Definitions

### 2.1 `users`
Stores the business's staff and managers who log in to the system. Only minimal personal fields are stored to comply with KVKK data minimisation.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PK, AUTO INCREMENT` | Unique user identifier |
| `name` | `VARCHAR(100)` | `NOT NULL` | Display name |
| `email` | `VARCHAR(120)` | `UNIQUE, NOT NULL` | Login email |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Bcrypt-hashed password |
| `role` | `Role (ENUM)` | `NOT NULL DEFAULT 'STAFF'` | `MANAGER` or `STAFF` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | `false` once the account is deactivated (KVKK access revocation). Users are never hard-deleted so movement and order audit logs stay intact |
| `created_at` | `TIMESTAMP` | `DEFAULT NOW()` | Account creation timestamp |

### 2.2 `suppliers`
Stores vendor details and delivery lead times (used by the `LEAD_TIME_CONSUMPTION` reorder strategy).

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PK, AUTO INCREMENT` | Unique supplier identifier |
| `name` | `VARCHAR(120)` | `NOT NULL` | Supplier company name |
| `contact_name` | `VARCHAR(100)` | `NULL` | Primary contact person |
| `email` | `VARCHAR(120)` | `NULL` | Order email address |
| `phone` | `VARCHAR(30)` | `NULL` | Contact phone number |
| `lead_time_days` | `INT` | `NOT NULL DEFAULT 3` | Average delivery duration in days |
| `created_at` | `TIMESTAMP` | `DEFAULT NOW()` | Record creation timestamp |
| `updated_at` | `TIMESTAMP` | `AUTO UPDATED` | Last update timestamp |

### 2.3 `products`
Stores all inventory items, QR/barcode values, stock thresholds, and the per-product reorder strategy.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PK, AUTO INCREMENT` | Unique product identifier |
| `sku` | `VARCHAR(50)` | `UNIQUE, NOT NULL` | Stock Keeping Unit code |
| `barcode` | `VARCHAR(100)` | `UNIQUE, NULL` | Scannable barcode / QR string (`html5-qrcode`) |
| `name` | `VARCHAR(150)` | `NOT NULL` | Product name (e.g., `Milk 1 L`) |
| `category` | `VARCHAR(80)` | `NOT NULL` | Category (e.g., `Dairy`, `Dry Food`, `Cleaning`) |
| `unit` | `VARCHAR(20)` | `NOT NULL DEFAULT 'pcs'` | Counting unit (`kg`, `L`, `pcs`, `pack`). Quantities are whole numbers, so goods sold by weight or volume are counted in packages (e.g., `Rice 1 kg` in `pcs`) |
| `unit_price` | `DECIMAL(10,2)` | `NOT NULL` | Unit price / cost |
| `current_stock` | `INT` | `NOT NULL DEFAULT 0, >= 0` | Quantity on hand. Starts at 0 and changes only through stock movements |
| `min_stock_level` | `INT` | `NOT NULL DEFAULT 5` | Reorder threshold (triggers Observer alert) |
| `max_stock_level` | `INT` | `NOT NULL DEFAULT 20` | Target stock ceiling (used by `FIXED_MIN_MAX`) |
| `reorder_strategy` | `ReorderStrategy` | `NOT NULL DEFAULT 'FIXED_MIN_MAX'` | `FIXED_MIN_MAX`, `DAILY_CONSUMPTION`, or `LEAD_TIME_CONSUMPTION` |
| `supplier_id` | `INT` | `NULL, FK -> suppliers(id) ON DELETE SET NULL` | Default supplier for restocking |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | `false` once the product is deactivated. Products are never hard-deleted, so their movements, order lines and alerts are kept |
| `created_at` | `TIMESTAMP` | `DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMP` | `AUTO UPDATED` | Last modification timestamp |

### 2.4 `stock_movements`
Immutable audit log of all stock additions, sales/consumption deductions, and spoilage write-offs.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PK, AUTO INCREMENT` | Unique movement identifier |
| `product_id` | `INT` | `NOT NULL, FK -> products(id)` | Affected product |
| `user_id` | `INT` | `NOT NULL, FK -> users(id)` | Staff/Manager who recorded the movement |
| `type` | `MovementType` | `NOT NULL` | `IN`, `OUT`, or `WRITE_OFF` |
| `quantity` | `INT` | `NOT NULL (> 0)` | Number of units moved |
| `note` | `TEXT` | `NULL` | Reason (e.g., `"Daily sales"`, `"Expired"`, `"Order #3 received"`) |
| `created_at` | `TIMESTAMP` | `DEFAULT NOW()` | Movement timestamp |

### 2.5 `purchase_orders`
Tracks supplier purchase orders across their lifecycle.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PK, AUTO INCREMENT` | Unique purchase order identifier |
| `supplier_id` | `INT` | `NOT NULL, FK -> suppliers(id)` | Target vendor |
| `created_by_id` | `INT` | `NOT NULL, FK -> users(id)` | Manager who created the order |
| `status` | `OrderStatus` | `NOT NULL DEFAULT 'DRAFT'` | `DRAFT`, `SENT`, `CONFIRMED`, `DELIVERED`, `CANCELLED` |
| `total_amount` | `DECIMAL(12,2)` | `NOT NULL DEFAULT 0` | Sum of `quantity * unit_cost` across all items |
| `created_at` | `TIMESTAMP` | `DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMP` | `AUTO UPDATED` | Last status update timestamp |

### 2.6 `purchase_order_items`
Line items belonging to a purchase order.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PK, AUTO INCREMENT` | Unique line item identifier |
| `order_id` | `INT` | `NOT NULL, FK -> purchase_orders(id)` | Parent purchase order (`ON DELETE CASCADE`) |
| `product_id` | `INT` | `NOT NULL, FK -> products(id)` | Ordered product |
| `quantity` | `INT` | `NOT NULL (> 0)` | Quantity ordered |
| `unit_cost` | `DECIMAL(10,2)` | `NOT NULL (>= 0)` | Agreed purchase cost per unit |

### 2.7 `low_stock_alerts`
Stores automated warnings generated by the **Observer** (`AlertService`) together with the quantity calculated by the **Strategy** (`ReorderSuggestion`).

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PK, AUTO INCREMENT` | Unique alert identifier |
| `product_id` | `INT` | `NOT NULL, FK -> products(id)` | Product below minimum level |
| `current_stock` | `INT` | `NOT NULL` | Stock count when alert was triggered |
| `min_stock_level` | `INT` | `NOT NULL` | Threshold at trigger time |
| `suggested_quantity` | `INT` | `NOT NULL` | Quantity computed by `ReorderSuggestion` |
| `strategy_used` | `ReorderStrategy` | `NOT NULL` | Strategy used to calculate the suggestion |
| `is_resolved` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | `true` once restocked or manually dismissed |
| `created_at` | `TIMESTAMP` | `DEFAULT NOW()` | Alert creation timestamp |
| `resolved_at` | `TIMESTAMP` | `NULL` | Resolution timestamp |

---

## 3. Core Business Rules & Transactions

1. **Purchase Order State Machine:**
   * Allowed transitions: `DRAFT -> SENT -> CONFIRMED -> DELIVERED`, and `SENT -> DELIVERED` (the supplier delivers without a separate confirmation).
   * `CANCELLED` is reachable from `DRAFT`, `SENT`, and `CONFIRMED`.
   * `DELIVERED` and `CANCELLED` are terminal states.
2. **Atomic Stock Updates (PostgreSQL Transactions):**
   * Creating a `stock_movement` updates `products.current_stock` inside a Prisma `$transaction`.
   * `OUT` and `WRITE_OFF` movements fail with `400 Bad Request` if `quantity > current_stock`.
   * Transitioning a purchase order to `DELIVERED` atomically creates an `IN` movement for every line item and increments `products.current_stock`.
   * `products.current_stock` is never written directly by the product endpoints: a new product starts at 0, and an optional initial stock is saved as an `IN` movement (note `Opening stock`) in the same transaction.
   * Stock movements are never updated or deleted (NFR-D2); a mistake is corrected with a new movement.
   * Products are deactivated (`is_active = false`) instead of deleted, which is why every relation to `products` uses `Restrict`.
3. **Design Pattern Hooks:**
   * **Observer (`AlertService`):** After `StockService` commits a movement, it emits a `stockChanged` event. `AlertService` listens, checks if `currentStock <= minStockLevel`, calls `ReorderSuggestion`, and creates/updates the unresolved `low_stock_alerts` row of the product (at most one open alert per product). If `currentStock > minStockLevel` and an open alert exists, it is resolved (`is_resolved = true`, `resolved_at = now`).
   * **Strategy (`ReorderSuggestion`):** Computes `suggestedQuantity` using the product's configured `reorderStrategy`:
     * `FIXED_MIN_MAX`: `maxStockLevel - currentStock`
     * `DAILY_CONSUMPTION`: average daily `OUT` usage over the last 7 days × 7
     * `LEAD_TIME_CONSUMPTION`: average daily `OUT` usage over the last 7 days × `supplier.leadTimeDays` (safety stock is already covered by `minStockLevel`)
     * The result is rounded up and never negative.

---

## 4. Prisma Schema (`backend/prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  MANAGER
  STAFF
}

enum MovementType {
  IN
  OUT
  WRITE_OFF
}

enum OrderStatus {
  DRAFT
  SENT
  CONFIRMED
  DELIVERED
  CANCELLED
}

enum ReorderStrategy {
  FIXED_MIN_MAX
  DAILY_CONSUMPTION
  LEAD_TIME_CONSUMPTION
}

model User {
  id             Int             @id @default(autoincrement())
  name           String          @db.VarChar(100)
  email          String          @unique @db.VarChar(120)
  passwordHash   String          @map("password_hash") @db.VarChar(255)
  role           Role            @default(STAFF)
  isActive       Boolean         @default(true) @map("is_active")
  createdAt      DateTime        @default(now()) @map("created_at")

  stockMovements StockMovement[]
  purchaseOrders PurchaseOrder[]

  @@map("users")
}

model Supplier {
  id             Int             @id @default(autoincrement())
  name           String          @db.VarChar(120)
  contactName    String?         @map("contact_name") @db.VarChar(100)
  email          String?         @db.VarChar(120)
  phone          String?         @db.VarChar(30)
  leadTimeDays   Int             @default(3) @map("lead_time_days")
  createdAt      DateTime        @default(now()) @map("created_at")
  updatedAt      DateTime        @updatedAt @map("updated_at")

  products       Product[]
  purchaseOrders PurchaseOrder[]

  @@map("suppliers")
}

model Product {
  id                 Int                 @id @default(autoincrement())
  sku                String              @unique @db.VarChar(50)
  barcode            String?             @unique @db.VarChar(100)
  name               String              @db.VarChar(150)
  category           String              @db.VarChar(80)
  unit               String              @default("pcs") @db.VarChar(20)
  unitPrice          Decimal             @map("unit_price") @db.Decimal(10, 2)
  currentStock       Int                 @default(0) @map("current_stock")
  minStockLevel      Int                 @default(5) @map("min_stock_level")
  maxStockLevel      Int                 @default(20) @map("max_stock_level")
  reorderStrategy    ReorderStrategy     @default(FIXED_MIN_MAX) @map("reorder_strategy")
  supplierId         Int?                @map("supplier_id")
  isActive           Boolean             @default(true) @map("is_active")
  createdAt          DateTime            @default(now()) @map("created_at")
  updatedAt          DateTime            @updatedAt @map("updated_at")

  supplier           Supplier?           @relation(fields: [supplierId], references: [id], onDelete: SetNull)
  stockMovements     StockMovement[]
  purchaseOrderItems PurchaseOrderItem[]
  lowStockAlerts     LowStockAlert[]

  @@map("products")
}

model StockMovement {
  id        Int          @id @default(autoincrement())
  productId Int          @map("product_id")
  userId    Int          @map("user_id")
  type      MovementType
  quantity  Int
  note      String?
  createdAt DateTime     @default(now()) @map("created_at")

  product   Product      @relation(fields: [productId], references: [id], onDelete: Restrict)
  user      User         @relation(fields: [userId], references: [id], onDelete: Restrict)

  @@index([productId, createdAt])
  @@map("stock_movements")
}

model PurchaseOrder {
  id          Int                 @id @default(autoincrement())
  supplierId  Int                 @map("supplier_id")
  createdById Int                 @map("created_by_id")
  status      OrderStatus         @default(DRAFT)
  totalAmount Decimal             @default(0) @map("total_amount") @db.Decimal(12, 2)
  createdAt   DateTime            @default(now()) @map("created_at")
  updatedAt   DateTime            @updatedAt @map("updated_at")

  supplier    Supplier            @relation(fields: [supplierId], references: [id], onDelete: Restrict)
  createdBy   User                @relation(fields: [createdById], references: [id], onDelete: Restrict)
  items       PurchaseOrderItem[]

  @@map("purchase_orders")
}

model PurchaseOrderItem {
  id        Int           @id @default(autoincrement())
  orderId   Int           @map("order_id")
  productId Int           @map("product_id")
  quantity  Int
  unitCost  Decimal       @map("unit_cost") @db.Decimal(10, 2)

  order     PurchaseOrder @relation(fields: [orderId], references: [id], onDelete: Cascade)
  product   Product       @relation(fields: [productId], references: [id], onDelete: Restrict)

  @@map("purchase_order_items")
}

model LowStockAlert {
  id                Int             @id @default(autoincrement())
  productId         Int             @map("product_id")
  currentStock      Int             @map("current_stock")
  minStockLevel     Int             @map("min_stock_level")
  suggestedQuantity Int             @map("suggested_quantity")
  strategyUsed      ReorderStrategy @map("strategy_used")
  isResolved        Boolean         @default(false) @map("is_resolved")
  createdAt         DateTime        @default(now()) @map("created_at")
  resolvedAt        DateTime?       @map("resolved_at")

  product           Product         @relation(fields: [productId], references: [id], onDelete: Restrict)

  @@index([isResolved])
  @@map("low_stock_alerts")
}
```

---

## 5. CHECK Constraints & Partial Unique Index (added to the migrations)

Prisma cannot express `CHECK` constraints, so they are added as raw SQL to the first migration file (`backend/prisma/migrations/<timestamp>_init/migration.sql`). The services validate the same rules first and return `400 Bad Request`; the constraints are the last safety net.

```sql
ALTER TABLE products             ADD CONSTRAINT chk_products_stock   CHECK (current_stock >= 0);
ALTER TABLE products             ADD CONSTRAINT chk_products_levels  CHECK (min_stock_level >= 0 AND max_stock_level >= min_stock_level);
ALTER TABLE products             ADD CONSTRAINT chk_products_price   CHECK (unit_price >= 0);
ALTER TABLE suppliers            ADD CONSTRAINT chk_suppliers_lead   CHECK (lead_time_days >= 0);
ALTER TABLE stock_movements      ADD CONSTRAINT chk_movements_qty    CHECK (quantity > 0);
ALTER TABLE purchase_order_items ADD CONSTRAINT chk_items_qty        CHECK (quantity > 0);
ALTER TABLE purchase_order_items ADD CONSTRAINT chk_items_cost       CHECK (unit_cost >= 0);

-- Enforce at most one unresolved alert per product:
CREATE UNIQUE INDEX uq_open_alert_per_product ON low_stock_alerts (product_id) WHERE is_resolved = false;
```
