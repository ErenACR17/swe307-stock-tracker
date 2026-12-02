# Screen List and Wireframes (Frontend / UX – Yusuf Sever)

Status: draft v0.1 · Sources: `docs/api-endpoints.md` and `docs/database-schema.md` (PR #1), `docs/report/5.6-use-cases-user-stories.md` and `docs/demo/demo-data-and-scenario.md` (PR #2)

Wireframes: 10 screens on the Design canvas. Navigation between screens works in Play mode. Mock data: `mock-data.json`. Field names are the same as in the API contract. Content follows the demo data set (Yıldız Market), with product, supplier and category names translated to English.

## Screens

| # | Screen | Suggested route | Role | Use case / FR | API | Mock data key |
|---|--------|-----------------|------|---------------|-----|---------------|
| 1 | Login | `/login` | Everyone | UC1 / FR1 | `POST /api/auth/login` | `auth.login`, `auth.loginStaff` |
| 2 | Dashboard | `/` | Staff, Manager | UC11 / FR12 | `GET /api/dashboard/summary` | `dashboard.summary` |
| 3 | Product list | `/products` | Staff, Manager (add, edit, deactivate: Manager) | UC2 | `GET /api/products`, `DELETE /api/products/:id` | `products` |
| 4 | Add / edit product | `/products/new`, `/products/:id/edit` | Manager | UC2 | `POST /api/products`, `PUT /api/products/:id` | `products`, `suppliers` |
| 5 | Stock in / out + QR scan | `/movements/new` | Staff, Manager | UC4, UC5 / FR4, FR5, FR6 | `GET /api/products/barcode/:barcode`, `POST /api/stock-movements` | `products`, `errors.insufficientStock` |
| 6 | Low-stock alerts + reorder suggestions | `/alerts` | Alerts: Staff, Manager · Suggestions: Manager | UC6, UC7 / FR7, FR8 | `GET /api/alerts`, `PATCH /api/alerts/:id/resolve`, `GET /api/reorder-suggestions` | `alerts`, `reorderSuggestions` |
| 7 | Order tracking | `/orders` | Staff (read-only), Manager (create, change status) | UC9, UC10 / FR10, FR11 | `GET /api/purchase-orders`, `PATCH /api/purchase-orders/:id/status` | `purchaseOrders` |
| 8 | New order | `/orders/new` | Manager | UC8 / FR9 | `POST /api/purchase-orders`, `GET /api/reorder-suggestions` | `suppliers`, `products`, `reorderSuggestions` |
| 9 | Suppliers | `/suppliers` | Manager | UC3 | `GET/POST /api/suppliers`, `PUT/DELETE /api/suppliers/:id` | `suppliers` |
| 10 | Movement history | `/movements` | Staff, Manager | UC12 / FR13 | `GET /api/stock-movements` | `stockMovements` |

## Mapping to the 10-step demo scenario

| Scenario step | Screen |
|---------------|--------|
| 1. Staff logs in, dashboard opens | 1, 2 |
| 2. Open Record Movement, scan the Milk 1 L label | 5 |
| 3. Stock Out 6, new low-stock alert | 5, 2 |
| 4. Write-off for Yogurt | 5 |
| 5. Stock Out 10 for White Cheese is rejected | 5 (error state) |
| 6. Manager logs in, opens reorder suggestions | 1, 6 |
| 7. Create an order for Aegean Dairy (draft) | 8 |
| 8. Mark Sent, then Confirmed | 7 |
| 9. Mark Delivered, alerts are resolved | 7, 6 |
| 10. Movement history, filter by Milk 1 L | 10 |

## Visibility by role

- **Staff:** dashboard, product list (read-only), stock movement, alert list, purchase orders (read-only), movement history.
- **Manager:** everything Staff sees, plus product and supplier management, reorder suggestions, creating orders and changing their status, and marking alerts as resolved.
- The role comes from `user.role` in the login response. The API returns `403` for unauthorised requests.

## Error and empty states (all screens)

- `401`: session expired, go to the login screen.
- `403`: show "You do not have permission for this action".
- `409`: SKU, barcode or email already exists.
- `400`: not enough stock, invalid order status change, validation error. Show the `message` field.
- Empty list: short explanation and the related add button.

## Decisions (former open points)

- **Deleting a product deactivates it** (`isActive = false`); its movements, orders and alerts are kept. The product list shows *Deactivate* with a confirmation instead of *Delete*.
- **Initial stock** on the product form is saved as a *Stock In* movement with the note *Opening stock*; when editing, the current stock is read-only.
- The API examples use the demo accounts and demo data (`manager@demo.local`, Milk 1 L, Aegean Dairy).
- The dashboard's *Open orders* count comes from `openOrdersCount` in `GET /api/dashboard/summary` (orders in `DRAFT`, `SENT` or `CONFIRMED`, i.e. not yet delivered or cancelled). The order details in the card (supplier, items) use `GET /api/purchase-orders?status=DRAFT,SENT,CONFIRMED`.
- An order can be marked *Delivered* from *Sent* or *Confirmed*.
- `docs/demo/seed.js`, the demo QR labels, the wireframes and the mock data all use the same English names.
