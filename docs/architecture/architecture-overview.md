# Architecture Overview (Report 5.8) – draft v0.1

Three-tier, layered monolith: a React single-page application talks to a REST API over HTTPS/JSON; the API is layered internally (routes → controllers → services → repository) and stores data in PostgreSQL.

```mermaid
flowchart TB
  subgraph Client["Presentation tier – React SPA"]
    UI["Dashboard / Products / Stock in-out / Purchase orders"]
    QR["QR / barcode scanner"]
  end
  subgraph Server["Application tier – Node.js + Express REST API"]
    R["Routes + JWT auth middleware"] --> C["Controllers"]
    C --> S1["ProductService"]
    C --> S2["StockService"]
    C --> S3["PurchaseOrderService"]
    S2 -- "stock changed event" --> O["AlertService (Observer)"]
    O --> RS["ReorderSuggestion (Strategy)"]
    S1 --> REP["Prisma repository"]
    S2 --> REP
    S3 --> REP
  end
  subgraph Data["Data tier"]
    DB[("PostgreSQL")]
  end
  UI -- "HTTPS / JSON" --> R
  QR -- "HTTPS / JSON" --> R
  REP --> DB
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

## Design patterns (report 5.7)

1. **Observer** – `StockService` publishes a *stock changed* event after every movement. `AlertService` subscribes and creates a `LowStockAlert` record when a product reaches or falls below its minimum level, and resolves the open alert once stock rises above it again. *Why:* stock code does not need to know who reacts to a change; new reactions (e-mail, dashboard badge) can be added without touching it.
2. **Strategy** – `ReorderSuggestion` computes the reorder quantity with an interchangeable rule: fixed min/max, average daily consumption, or consumption × supplier lead time. The rule is configurable per product. *Why:* products are reordered differently (milk daily, cleaning supplies monthly); rules can be added or tested in isolation.

## Purchase order states (input for the state machine diagram)

`Draft → Sent → Confirmed → Delivered`, plus `Sent → Delivered` when the supplier delivers without a separate confirmation. `Cancelled` is reachable from Draft, Sent and Confirmed; Delivered and Cancelled are final. Receiving a delivered order creates *stock in* movements.

## Open points

- [x] Backend to confirm the entity list against the database schema (see `docs/database-schema.md`).
- [x] Decide Render vs Railway for the live demo: Render, Frankfurt (EU Central) – decided 2 Dec 2026.
