# Test cases and execution log

> **DRAFT** — requirement IDs follow 5.4 (FR1–FR13, NFR). Data, formulas and rules follow the project state of 1 December 2026: demo data of "Yıldız Market" (`docs/demo/demo-data-and-scenario.md`, English names), UC1–UC12 and the user stories in 5.6, and `docs/api-endpoints.md` after the consistency fixes (deactivation instead of deletion, Sent → Delivered allowed, new products start at 0). Fill in **Actual result**, **Status** (Pass / Fail), **Tester** and **Date** after each module is merged (API and unit tests, 3–4 December) or after the feature freeze (user interface and acceptance tests, 5 December), and note the browser and version used. Log every failure with the test case ID, steps, expected and actual result, and assign it to the module owner. Reset the database with `seed.js` before each test block; cases marked "after TC-xx" depend on that case in the same block.

Levels: Unit = automated (Jest), API = manual with an API client, UI = manual from the screens, Inspection = check in the database.
Demo accounts: manager@demo.local (Manager) and staff@demo.local (Staff), password `Demo1234!`.

| ID | Req. | Level | Steps and input | Expected result | Actual result | Status | Tester | Date |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TC-01 | FR1 | UI | Log in as staff@demo.local | Dashboard opens with 12 products, 2 low-stock products and 1 open order | | | | |
| TC-02 | FR1 | UI | Log in with a wrong password | Error message; no token; no access | | | | |
| TC-03 | FR1, NFR-S2 | UI | Log in as Staff; open the screens for adding a product, suppliers, new order and reorder suggestions; open the order list | Manager-only screens are hidden or denied; the order list is visible read-only, without buttons to change the status | | | | |
| TC-04 | NFR-S1, NFR-S2 | API | Call a protected endpoint without a token; then with a Staff token call `POST /api/products`, `POST /api/suppliers`, `POST /api/purchase-orders`, `PATCH /api/purchase-orders/:id/status`, `PATCH /api/alerts/:id/resolve` and `GET /api/reorder-suggestions` | 401 without token; 403 for each Manager-only call with the Staff token | | | | |
| TC-05 | FR2 | UI | As Manager, add a product (SKU, name, category, unit, price, minimum 5, maximum 20, default supplier) with no initial stock | Product saved with quantity 0; no stock movement created | | | | |
| TC-06 | FR2 | UI | Add a product with initial stock 10 | Quantity 10; in the same transaction one Stock In movement with the note "Opening stock" exists | | | | |
| TC-07 | FR2 | API | `POST /api/products` with a `currentStock` value in the body | `currentStock` is not accepted; the product starts at 0 | | | | |
| TC-08 | FR2 | API | Add a product with a negative minimum level, then with a decimal initial stock | 400 validation error each time; nothing saved | | | | |
| TC-09 | FR2 | API | Add a product with an existing SKU (SUT-001), then with an existing barcode | 409 conflict both times | | | | |
| TC-10 | FR2 | UI | Edit the price and minimum level of a product; try to change the quantity | New values saved; quantity cannot be changed through the edit form or `PUT` | | | | |
| TC-11 | FR2, NFR-D2 | API | Deactivate SUT-001 (has movements, order lines and alerts) with `DELETE /api/products/:id`, then open the product list, scan its code and open the movement history | 204; product hidden from the list and barcode lookup (404); its movements, order lines and alerts are still in the history | | | | |
| TC-12 | FR2, FR4 | API | Record a movement for the deactivated product from TC-11 | 400; no movement saved | | | | |
| TC-13 | FR3 | UI | Add a supplier with contact and lead time 3 days, then set it as the default supplier of a product | Supplier listed; product shows it as default supplier | | | | |
| TC-14 | FR3 | API | Delete a supplier that has purchase orders; delete a supplier without orders that has products | 409 for the first; 204 for the second, and its products keep working with no default supplier | | | | |
| TC-15 | FR4 | API | Record a Stock In of 10 for GDA-002 (Pasta 500 g, stock 30) with a note | Quantity 40; movement stored with user, time and note | | | | |
| TC-16 | FR4, FR7 | API | Record a Stock Out of 6 for SUT-001 (Milk 1 L, stock 18, minimum 12), note "Morning sales" | Quantity 12; movement stored | | | | |
| TC-17 | FR4 | API | Record a Write-off of 1 for SUT-002 (Yogurt 1 kg, stock 8), note "Expired" | Quantity 7; type WRITE_OFF with the note | | | | |
| TC-18 | FR4 | API | Record a count difference: Write-off of 1 with note "count difference" | Quantity falls by 1; movement visible in the history with that note | | | | |
| TC-19 | FR4 | API | Record a movement with quantity 0, −3, "abc" and 2.5 | 400 validation error each time; stock unchanged | | | | |
| TC-20 | FR5 | API | Stock Out of 10 for SUT-003 (White Cheese 500 g, stock 4) | 400 `INSUFFICIENT_STOCK` with the available quantity 4; stock unchanged; no movement stored | | | | |
| TC-21 | FR5 | API | Write-off of 10 for SUT-003 | Same as TC-20 | | | | |
| TC-22 | FR6 | UI | Scan the QR label of Milk 1 L | Milk 1 L is selected; current stock 18 shown | | | | |
| TC-23 | FR6 | UI | Scan a code that matches no product | "Unknown code" message (404 from the barcode lookup); manual selection still possible | | | | |
| TC-24 | FR6 | UI | Deny camera permission, then open the scan | Explanation of how to allow it; product can be chosen manually | | | | |
| TC-25 | FR7 | API | After TC-16, open the alert list | New open alert for Milk 1 L with current stock 12, minimum 12 and a suggested quantity | | | | |
| TC-26 | FR7 | API | After TC-17, check alerts for Yogurt 1 kg (stock 7, minimum 6) | No alert for Yogurt 1 kg | | | | |
| TC-27 | FR7 | API | With the alert from TC-25 open, record another Stock Out of 1 for Milk 1 L | The existing alert is updated; only one open alert for the product | | | | |
| TC-28 | FR7 | API | With the alert from TC-25 open, record a Stock In of 20 for Milk 1 L | Quantity above the minimum; the alert is resolved automatically | | | | |
| TC-29 | FR7 | API | Deliver an order containing SUT-003 (White Cheese) that brings it above its minimum | The alert for SUT-003 is resolved | | | | |
| TC-30 | FR7 | UI | As Manager, mark an open alert as resolved | Alert shows as resolved (`PATCH /api/alerts/:id/resolve`) | | | | |
| TC-31 | FR8 | Unit | FIXED_MIN_MAX: SUT-003 (stock 4, maximum 20) and GDA-003 (Sunflower Oil 1 L, stock 6, maximum 36) | Suggested quantities 16 and 30 (maximum − stock) | Suggestions 16 (SUT-003) and 30 (GDA-003) returned | Pass | Eray Tundzhay Sezgin (Jest, `backend/tests/unit.test.js`) | 2026-12-02 |
| TC-32 | FR8 | Unit | DAILY_CONSUMPTION: test data with average daily usage 3 over the last 7 days | Suggested quantity 21 (3 × 7) | 21 (3 × 7) computed for average daily usage 3 over the last 7 days | Pass | Eray Tundzhay Sezgin (Jest, `backend/tests/unit.test.js`) | 2026-12-02 |
| TC-33 | FR8 | Unit | LEAD_TIME_CONSUMPTION: average daily usage 3 and supplier lead time 2 days | Suggested quantity 6 (3 × 2) | 6 (3 × 2) computed for average daily usage 3 and lead time 2 days | Pass | Eray Tundzhay Sezgin (Jest, `backend/tests/unit.test.js`) | 2026-12-02 |
| TC-34 | FR8 | Unit | Product above its minimum level; product whose computed quantity would be negative | Not listed in the suggestions; suggestion never negative | Product above its minimum not listed; no negative or zero suggestion produced | Pass | Eray Tundzhay Sezgin (Jest, `backend/tests/unit.test.js`) | 2026-12-02 |
| TC-35 | FR8 | Unit | Product at or below minimum that is already in an open order (Draft, Sent or Confirmed) | Still listed with a suggestion; an open order does not remove it (team decision of 2 December) | Low-stock products with an open order in Draft, Sent and Confirmed status still appear in the suggestions | Pass | Eray Tundzhay Sezgin (Jest, `backend/tests/unit.test.js`) | 2026-12-02 |
| TC-36 | FR9 | UI | As Manager, create an order for Aegean Dairy using the suggestions (Milk 1 L, White Cheese 500 g) | Order saved as DRAFT with an order number; total = sum of quantity × unit cost | | | | |
| TC-37 | FR9 | API | Save an order with no line or with quantity 0 on every line | 400 error; nothing saved | | | | |
| TC-38 | FR10 | API | Move an order Draft → Sent → Confirmed → Delivered | Each step accepted; time of last change updated | | | | |
| TC-39 | FR10 | API | Move a second order Draft → Sent → Delivered | Sent → Delivered accepted (supplier delivers without a separate confirmation) | | | | |
| TC-40 | FR10 | API | Cancel three orders: one in Draft, one in Sent, one in Confirmed | All three accepted | | | | |
| TC-41 | FR10 | API | Try Draft → Delivered, Delivered → Cancelled, Cancelled → Sent and Confirmed → Draft | All rejected with 400; status unchanged | | | | |
| TC-42 | FR11 | API | Mark a two-line order as Delivered, once from Sent and once from Confirmed | One Stock In movement per line; quantities updated; status Delivered | | | | |
| TC-43 | FR11, NFR-D1 | Unit | Simulate a failure while saving the second line of a delivery | Nothing changes: order status, movements and quantities stay as before | After the simulated error on the second line, the transaction rolled back everything: order stays Sent, no movement saved, quantities unchanged | Pass | Eray Tundzhay Sezgin (Jest, `backend/tests/unit.test.js`) | 2026-12-02 |
| TC-44 | FR12 | UI | Open the dashboard after TC-16 and TC-42 | Product count and low-stock count (active products only), open orders (Draft + Sent + Confirmed), inventory value (sum of stock × unit price of active products) and the latest 10 movements match the database | | | | |
| TC-45 | FR13 | UI | Filter the movement history by SUT-001 and by type Write-off | Only matching movements; each shows user, time, quantity and note | | | | |
| TC-46 | NFR-D2 | API | Try to edit and to delete a stock movement | Both rejected (no such endpoint or 404/405) | | | | |
| TC-47 | NFR-S1 | Inspection | Open a user record in the database | Password stored as a bcrypt hash | | | | |
| TC-48 | NFR-P1 | UI | Open the product list and the dashboard with the demo data | Each page loads within 2 seconds | | | | |
| TC-49 | NFR-U1 | UI | Open the main screens at a smartphone screen width | Usable without sideways scrolling | | | | |
| TC-50 | NFR-U2 | UI | Record a stock movement including the scan | Done on one screen without a page change | | | | |
| TC-51 | Acceptance | UI | Run the 10 steps of the demo scenario in `docs/demo/demo-data-and-scenario.md` section 6 from a freshly seeded database | Every "expected result" line of the scenario holds | | | | |

## Notes for the team

- TC-35 checks the team decision of 2 December: a product at or below its minimum gets a suggestion whether or not an order is already open.
- TC-32 and TC-33 use fixed test data in a unit test, because the demo data gives no fixed number for Milk 1 L (7-day window).
- TC-25 to TC-30 and TC-44 depend on the order of execution inside one block; reset with `seed.js` between blocks.
