# 5.5 Effort Estimation – Function Point Analysis (FPA) and COCOMO

Owner: Project Manager (Eren Acar) · Part of section 5.5; the WBS, PERT network and Gantt chart are in [5.5-project-plan.md](5.5-project-plan.md).
Sources: use cases UC1–UC14 in [5.6](5.6-use-cases-user-stories.md), entities in [`docs/database-schema.md`](../database-schema.md), endpoints in [`docs/api-endpoints.md`](../api-endpoints.md).

The count follows the IFPUG method: data functions (ILF, EIF) and transactional functions (EI, EO, EQ) are identified from the user's point of view, rated Low / Average / High by their DETs, RETs and FTRs, and weighted with the standard IFPUG weights.

**Abbreviations:** ILF = internal logical file, EIF = external interface file, EI = external input, EO = external output, EQ = external inquiry, DET = data element type (a user-recognisable field), RET = record element type (a sub-group of data in a file), FTR = file type referenced.

## 1. Data Functions

### 1.1 Internal logical files (ILF)

| # | ILF | Content (from the database schema) | RET | DET | Complexity | Weight |
|---|-----|-------------------------------------|-----|-----|------------|--------|
| D1 | User | id, name, email, password hash, role, is active, created at | 1 | 7 | Low | 7 |
| D2 | Supplier | id, name, contact name, email, phone, lead time, created / updated at | 1 | 8 | Low | 7 |
| D3 | Product | id, SKU, barcode, name, category, unit, unit price, current stock, min / max level, reorder strategy, supplier, active flag, created / updated at | 1 | 15 | Low | 7 |
| D4 | StockMovement | id, product, user, type, quantity, note, created at | 1 | 7 | Low | 7 |
| D5 | PurchaseOrder | Order (id, supplier, created by, status, total, created / updated at) + order lines (id, product, quantity, unit cost) | 2 | 12 | Low | 7 |
| D6 | LowStockAlert | id, product, current stock, min level, suggested quantity, strategy used, resolved flag, created / resolved at | 1 | 9 | Low | 7 |
| | **Total** | | | | | **42** |

`PurchaseOrderItem` is not a separate ILF: an order line has no meaning without its order, so it is counted as the second RET of D5.

### 1.2 External interface files (EIF)

None. The system does not read data maintained by another application. The QR / barcode scanner is a way of entering data (part of EI / EQ), not an external file, and orders are sent to suppliers outside the system (5.2 Out of scope).

## 2. Transactional Functions

### 2.1 External inputs (EI)

| # | EI | UC | FTRs | FTR | DET | Complexity | Weight |
|---|----|----|------|-----|-----|------------|--------|
| T1 | Log in | UC1 | User | 1 | 4 | Low | 3 |
| T2 | Add product (with optional initial stock) | UC2 | Product, Supplier, StockMovement | 3 | 13 | High | 6 |
| T3 | Edit product | UC2 | Product, Supplier | 2 | 12 | Average | 4 |
| T4 | Deactivate product | UC2 | Product | 1 | 3 | Low | 3 |
| T5 | Add supplier | UC3 | Supplier | 1 | 7 | Low | 3 |
| T6 | Edit supplier | UC3 | Supplier | 1 | 7 | Low | 3 |
| T7 | Delete supplier | UC3 | Supplier, PurchaseOrder, Product | 3 | 3 | Average | 4 |
| T8 | Record stock movement (In / Out / Write-off, incl. alert check) | UC4, UC5, UC6 | Product, StockMovement, LowStockAlert, Supplier | 4 | 7 | High | 6 |
| T9 | Create purchase order | UC8 | PurchaseOrder, Product, Supplier | 3 | 8 | High | 6 |
| T10 | Change order status (Sent / Confirmed / Cancelled) | UC9 | PurchaseOrder | 1 | 4 | Low | 3 |
| T11 | Receive delivery (mark Delivered) | UC10 | PurchaseOrder, StockMovement, Product, LowStockAlert | 4 | 4 | Average | 4 |
| T12 | Resolve alert manually | UC6 | LowStockAlert | 1 | 3 | Low | 3 |
| | **Total (12 EIs)** | | | | | | **48** |

### 2.2 External outputs (EO)

An output is an EO when it contains calculated (derived) data.

| # | EO | UC | FTRs | FTR | DET | Derived data | Complexity | Weight |
|---|----|----|------|-----|-----|--------------|------------|--------|
| T13 | Dashboard summary | UC11 | Product, PurchaseOrder, StockMovement, LowStockAlert, User | 5 | 12 | Counts, total inventory value | High | 7 |
| T14 | Reorder suggestions | UC7 | Product, StockMovement, Supplier | 3 | 11 | Suggested quantity (Strategy) | Average | 5 |
| | **Total (2 EOs)** | | | | | | | **12** |

### 2.3 External inquiries (EQ)

| # | EQ | UC | FTRs | FTR | DET | Complexity | Weight |
|---|----|----|------|-----|-----|------------|--------|
| T15 | Product list (search, category, low-stock filter) | UC13, UC2 | Product, Supplier | 2 | 16 | Average | 4 |
| T16 | Look up product by barcode / QR | UC5 | Product | 1 | 9 | Low | 3 |
| T17 | Supplier list | UC3 | Supplier | 1 | 7 | Low | 3 |
| T18 | Movement history (product and type filter) | UC12 | StockMovement, Product, User | 3 | 10 | Average | 4 |
| T19 | Low-stock alert list | UC6 | LowStockAlert, Product | 2 | 12 | Average | 4 |
| T20 | Purchase order list with lines | UC14, UC9 | PurchaseOrder, Supplier, Product, User | 4 | 14 | High | 6 |
| | **Total (6 EQs)** | | | | | | **24** |

**Not counted:** `GET /api/health` and `GET /api/auth/me` are technical functions the user does not request. Log out only deletes the token in the browser. Loading a single product or order into the edit screen is part of T3 / T20, not a separate inquiry.

### 2.4 Complexity rules used (IFPUG)

| EI | 1–4 DET | 5–15 DET | 16+ DET |
|----|---------|----------|---------|
| 0–1 FTR | Low | Low | Average |
| 2 FTR | Low | Average | High |
| 3+ FTR | Average | High | High |

| EO / EQ | 1–5 DET | 6–19 DET | 20+ DET |
|---------|---------|----------|---------|
| 0–1 FTR | Low | Low | Average |
| 2–3 FTR | Low | Average | High |
| 4+ FTR | Average | High | High |

| ILF / EIF | 1–19 DET | 20–50 DET | 51+ DET |
|-----------|----------|-----------|---------|
| 1 RET | Low | Low | Average |
| 2–5 RET | Low | Average | High |
| 6+ RET | Average | High | High |

Weights: EI 3 / 4 / 6, EO 4 / 5 / 7, EQ 3 / 4 / 6, ILF 7 / 10 / 15, EIF 5 / 7 / 10 (Low / Average / High).

## 3. Unadjusted Function Points (UFP)

| Type | Low | Average | High | Count | Points |
|------|-----|---------|------|-------|--------|
| EI | 6 × 3 = 18 | 3 × 4 = 12 | 3 × 6 = 18 | 12 | 48 |
| EO | – | 1 × 5 = 5 | 1 × 7 = 7 | 2 | 12 |
| EQ | 2 × 3 = 6 | 3 × 4 = 12 | 1 × 6 = 6 | 6 | 24 |
| ILF | 6 × 7 = 42 | – | – | 6 | 42 |
| EIF | – | – | – | 0 | 0 |
| **Total** | | | | **26** | **UFP = 126** |

## 4. Value Adjustment Factor (VAF)

Each of the 14 general system characteristics is rated 0 (no influence) to 5 (strong influence). The ratings are a proposal for the team to review.

| # | Characteristic | Rating | Reason |
|---|----------------|--------|--------|
| 1 | Data communications | 4 | Browser client talks to a REST API over HTTPS |
| 2 | Distributed data processing | 2 | Processing split between React client and Node API |
| 3 | Performance | 2 | Pages within 2 seconds (NFR-P1), low data volume |
| 4 | Heavily used configuration | 1 | Free hosting tier, no special hardware |
| 5 | Transaction rate | 1 | One small business, a few users |
| 6 | Online data entry | 5 | All data is entered online |
| 7 | End-user efficiency | 4 | Phone use, QR scanning, one-screen movement entry (NFR-U1, U2) |
| 8 | Online update | 3 | All ILFs updated online inside transactions (NFR-D1) |
| 9 | Complex processing | 3 | Reorder strategies, order state machine, role checks |
| 10 | Reusability | 2 | Layered services (Observer, Strategy) reusable inside the app |
| 11 | Installation ease | 2 | npm install, Prisma migrations and a seed script (README Getting Started); live demo on Render |
| 12 | Operational ease | 1 | No automated backup or recovery |
| 13 | Multiple sites | 0 | Single location (5.2) |
| 14 | Facilitate change | 2 | Reorder strategy and thresholds configurable per product |
| | **Total degree of influence (TDI)** | **32** | |

VAF = 0.65 + 0.01 × TDI = 0.65 + 0.32 = **0.97**
Adjusted function points: AFP = UFP × VAF = 126 × 0.97 = **122.2 FP**

## 5. COCOMO Estimate (Basic COCOMO, organic mode)

**Size.** Function points are converted to source lines of code with the QSM gearing factor for JavaScript: average 47 SLOC per FP (range 31–63) (QSM, 2013). The whole system (React frontend, Node/Express backend, Prisma) is written in JavaScript.

KSLOC = 122.2 × 47 / 1000 = **5.74 KSLOC**

**Mode.** *Organic*: small team, familiar technology, well-understood requirements, no tight hardware constraints.

**Formulas** (Boehm, 1981): Effort E = 2.4 × KSLOC^1.05 person-months; Duration D = 2.5 × E^0.38 months; Team size P = E / D.

| Scenario | SLOC/FP | KSLOC | Effort (person-months) | Duration (months) | Average team size |
|----------|---------|-------|------------------------|-------------------|-------------------|
| Low | 31 | 3.79 | 9.7 | 5.9 | 1.6 |
| **Average (used)** | **47** | **5.74** | **15.0** | **7.0** | **2.1** |
| High | 63 | 7.70 | 20.5 | 7.9 | 2.6 |

Calculation (average): E = 2.4 × 5.74^1.05 = 15.0 PM; D = 2.5 × 15.0^0.38 = 7.0 months; P = 15.0 / 7.0 = 2.1 people.

## 6. Interpretation

- Built to production quality, the full scope is about **15 person-months**. The course project has 6 students and a deadline of 6 December 2026, which is far less than that, so the estimate cannot be met by working faster.
- Basic COCOMO was calibrated on professional projects and includes full documentation, testing and maintenance-ready code. A course prototype has lower quality targets, so the real effort for the demo is lower than the model predicts.
- The estimate supports the scope decisions: Must use cases (5.6) are built first, Should use cases (UC5, UC7, UC12) only if time allows, and quality targets are those of a working demo.
- The size by function type shows where the work is: 12 EIs (48 FP) and 6 ILFs (42 FP) make up 71 % of the UFP, so the backend services and the database carry most of the effort.

## References

Boehm, B. W. (1981). *Software engineering economics*. Prentice Hall.

IFPUG. (2010). *Function point counting practices manual* (Release 4.3.1). International Function Point Users Group.

QSM. (2013). *Function point languages table* (Version 5.0). Quantitative Software Management. https://www.qsm.com/resources/function-point-languages-table
