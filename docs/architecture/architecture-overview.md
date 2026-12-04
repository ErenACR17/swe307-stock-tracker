# Architecture Overview (Report 5.8)

Three-tier, layered monolith: a React single-page application talks to a REST API over HTTPS/JSON; the API is layered internally (routes → controllers → services → repository) and stores data in PostgreSQL.

![Architecture overview](../diagrams/architecture-overview.png)

Source: `docs/diagrams/architecture-overview.mmd` (Mermaid; regenerate with `mmdc -i architecture-overview.mmd -o architecture-overview.png -s 3 -b white`). The same diagram as text:

```mermaid
flowchart TB
  subgraph Client["Presentation tier – React SPA (Vite)"]
    UI["Pages: Dashboard, Products, Record movement,<br/>Alerts, Orders, Suppliers, History"]
    QR["QR / barcode scanner (html5-qrcode)"]
    AC["API client (JWT in the Authorization header)"]
    QR --> UI
    UI --> AC
  end
  subgraph Server["Application tier – Node.js + Express REST API"]
    R["Routes + middleware<br/>(JWT auth, role check, JSON errors)"] --> C["Controllers<br/>(check input, shape response)"]
    C --> PS["ProductService"]
    C --> SS["StockService<br/>(Observer subject)"]
    C --> POS["PurchaseOrderService"]
    C --> OS["SupplierService · AuthService<br/>UserService · DashboardService"]
    C --> RS["ReorderSuggestion<br/>(Strategy context)"]
    PS -- "opening stock" --> SS
    POS -- "IN movement per line" --> SS
    SS -- "notify(productId)" --> AS["AlertService<br/>(StockObserver)"]
    AS -- "suggest()" --> RS
    PS & SS & POS & OS & AS & RS --> REP["Repository: Prisma Client"]
  end
  subgraph Data["Data tier"]
    DB[("PostgreSQL 16")]
  end
  AC -- "HTTPS / JSON" --> R
  REP -- "SQL" --> DB
```

## Layers

| Layer | Responsibility |
|-------|----------------|
| Presentation | Screens, form validation, QR scanning, calls the API |
| Routes + middleware | URL mapping, JWT verification, role check (Manager / Staff) |
| Controllers | Parse request, call the service, shape the response |
| Services | Business rules: stock movements, alerts, reorder suggestions, order workflow |
| Repository (Prisma) | All database access; no SQL outside this layer |
| Database | Persistent data, transactions for stock updates |

### Where each layer is in the code (`backend/src/`)

| Layer | Files |
|-------|-------|
| Routes + middleware | `routes/*.js` (URL and middleware only), `middleware/auth.js` (JWT, role check), `middleware/errorHandler.js` (JSON errors, unknown `/api` paths → 404) |
| Controllers | `controllers/*Controller.js` – read and check the request (`utils/validate.js`), call one service, send the response |
| Services | `services/productService.js`, `stockService.js` (Observer subject), `alertService.js` (observer), `reorderSuggestion.js` (Strategy), `purchaseOrderService.js`, `supplierService.js`, `authService.js`, `userService.js`, `dashboardService.js` |
| Repository | `prisma.js` (the single Prisma Client) and `prisma/schema.prisma`; only services use it |

## Design patterns (report 5.7)

1. **Observer** – `StockService` publishes a *stock changed* event after every movement. `AlertService` subscribes and creates a `LowStockAlert` record when a product reaches or falls below its minimum level, and resolves the open alert once stock rises above it again. *Why:* stock code does not need to know who reacts to a change; new reactions (e-mail, dashboard badge) can be added without touching it.
2. **Strategy** – `ReorderSuggestion` computes the reorder quantity with an interchangeable rule: fixed min/max, average daily consumption, or consumption × supplier lead time. The rule is configurable per product. *Why:* products are reordered differently (milk daily, cleaning supplies monthly); rules can be added or tested in isolation.

## Purchase order states (input for the state machine diagram)

`Draft → Sent → Confirmed → Delivered`, plus `Sent → Delivered` when the supplier delivers without a separate confirmation. `Cancelled` is reachable from Draft, Sent and Confirmed; Delivered and Cancelled are final. Receiving a delivered order creates *stock in* movements.

## Decisions taken

- The entity list matches the database schema (`docs/database-schema.md`) one to one.
- Live demo on Render, Frankfurt (EU Central) region – decided 2 December 2026 (see 5.7.5 and `docs/architecture/technology-stack.md`).
- 4 December 2026: the backend was restructured to the layers above (NFR-M1); before that, the routes called Prisma directly and the patterns were in a separate `patterns/` folder.
