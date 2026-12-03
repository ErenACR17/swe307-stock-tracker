# Demo Data Set and Demo Scenario

Owner: Business Analyst (Efe Muhammed Orhan) · Status: final
Files in this folder:
- `backend/prisma/seed.js` – loads the demo data into the database (the earlier copy in this folder was removed)
- `demo-qr-labels.pdf` – printable QR labels for the 12 demo products

The data follows `docs/database-schema.md` (Prisma schema). The demo business is fictional. Product, supplier and category names and notes are in English, the same as in the wireframes and `frontend/src/mock/mock-data.json`.

## 1. Demo Business

**Yıldız Market** – a small neighbourhood grocery store with one manager and two staff members. A grocery store is used because it has perishable products (expiry and write-offs), fast and slow sellers, and several suppliers with different delivery times, so every feature of the system can be shown.

## 2. Demo Accounts

| Name | E-mail | Role | Password |
|------|--------|------|----------|
| Ayşe Yılmaz | manager@demo.local | MANAGER | `Demo1234!` |
| Mehmet Demir | staff@demo.local | STAFF | `Demo1234!` |
| Zeynep Kaya | staff2@demo.local | STAFF | `Demo1234!` |

These accounts exist only in the local / demo database.

## 3. Suppliers

| Supplier | Contact | Lead time (days) | Products |
|----------|---------|------------------|----------|
| Aegean Dairy | Hasan Çelik | 1 | Dairy (SUT-…) |
| Anatolia Food Wholesale | Elif Aydın | 2 | Dry food (GDA-…) |
| Marmara Cleaning Supplies | Burak Şahin | 5 | Cleaning (TMZ-…) |

Phone numbers and e-mail addresses are placeholders (`.example` domain).

## 4. Products and Stock When the Demo Starts

| SKU | Product | Unit | Price (TL) | Stock | Min | Max | Reorder strategy | Supplier | Status |
|-----|---------|------|-----------|-------|-----|-----|------------------|----------|--------|
| SUT-001 | Milk 1 L | pcs | 32.50 | 18 | 12 | 48 | DAILY_CONSUMPTION | Aegean Dairy | OK – reaches minimum in the demo |
| SUT-002 | Yogurt 1 kg | pcs | 55.00 | 8 | 6 | 24 | FIXED_MIN_MAX | Aegean Dairy | OK – write-off in the demo |
| SUT-003 | White Cheese 500 g | pcs | 120.00 | 4 | 5 | 20 | FIXED_MIN_MAX | Aegean Dairy | **Low – open alert** |
| GDA-001 | Rice 1 kg | pcs | 65.00 | 25 | 10 | 40 | LEAD_TIME_CONSUMPTION | Anatolia Food Wholesale | OK |
| GDA-002 | Pasta 500 g | pcs | 22.00 | 30 | 15 | 60 | DAILY_CONSUMPTION | Anatolia Food Wholesale | OK |
| GDA-003 | Sunflower Oil 1 L | pcs | 95.00 | 6 | 8 | 36 | FIXED_MIN_MAX | Anatolia Food Wholesale | **Low – open alert** |
| GDA-004 | Granulated Sugar 1 kg | pcs | 45.00 | 22 | 10 | 40 | LEAD_TIME_CONSUMPTION | Anatolia Food Wholesale | OK |
| GDA-005 | Black Tea 1 kg | pcs | 210.00 | 12 | 5 | 30 | FIXED_MIN_MAX | Anatolia Food Wholesale | OK |
| TMZ-001 | Dish Soap 750 ml | pcs | 60.00 | 14 | 6 | 30 | LEAD_TIME_CONSUMPTION | Marmara Cleaning Supplies | OK |
| TMZ-002 | Toilet Paper 16-pack | pack | 180.00 | 9 | 5 | 24 | FIXED_MIN_MAX | Marmara Cleaning Supplies | OK – on an open order |
| TMZ-003 | Trash Bags (roll) | pack | 40.00 | 20 | 8 | 36 | LEAD_TIME_CONSUMPTION | Marmara Cleaning Supplies | OK – on an open order |
| TMZ-004 | Liquid Hand Soap 1 L | pcs | 75.00 | 10 | 4 | 24 | FIXED_MIN_MAX | Marmara Cleaning Supplies | OK |

Barcodes are `2000000000015` … `2000000000121` (see `backend/prisma/seed.js`). They use GS1 prefix 20, which is reserved for in-store codes, so they do not clash with real products, and end with a valid EAN-13 check digit, so they can also be printed as EAN-13 barcodes. The QR labels in `demo-qr-labels.pdf` contain the same values.

## 5. History Created by the Seed (last 14 days)

| Data | Content | Why it is needed |
|------|---------|------------------|
| Opening stock | One *Stock In* per product, 14 days ago, note "Opening stock" | Starting point of the movement log |
| Daily sales | One *Stock Out* per product per day (days 13 → 1), recorded by the two staff members, note "Daily sales" | DAILY_CONSUMPTION and LEAD_TIME_CONSUMPTION use the average daily usage of the last 7 days |
| Write-offs | Yogurt 2 (expired, 4 days ago), Milk 1 (damaged, 2 days ago) | Shows write-off records in the history |
| Delivered orders | Aegean Dairy (10 days ago and 5 days ago), Anatolia Food Wholesale (6 days ago) – each creates *Stock In* movements | Shows the full order cycle and receiving |
| Open order | Marmara Cleaning Supplies, status **SENT** (2 days ago): Toilet Paper 10, Trash Bags 12 | Order waiting for delivery |
| Cancelled order | Anatolia Food Wholesale, Black Tea 10, status **CANCELLED** | Shows the cancelled state |
| Alerts | Open: White Cheese, Sunflower Oil. Resolved: Milk, Rice, Pasta (resolved by the deliveries) | Alert list with open and resolved items |

The seed was checked with a dry run: for every product the sum of its movements equals its current stock, and the stock never becomes negative at any point in the history.

## 6. Demo Scenario (about 2 minutes)

The scenario follows the main use cases in the order a real working day would. *Expected result* lines can be used as acceptance checks before recording the video.

| # | Who | Action | Expected result | UC / FR |
|---|-----|--------|-----------------|---------|
| 1 | Staff (Mehmet, on a phone) | Log in with staff@demo.local | Dashboard opens; 12 products, **2 low-stock** products, 1 open order | UC1, UC11 / FR1, FR12 |
| 2 | Staff | Open *Record Movement*, tap *Scan*, scan the **Milk 1 L** QR label | Milk 1 L is selected; current stock 18 | UC5 / FR6 |
| 3 | Staff | Choose *Stock Out*, quantity **6**, note "Morning sales", save | Stock becomes **12** (= minimum) and a **new low-stock alert** appears with a suggested quantity of about one week of usage | UC4, UC6 / FR4, FR7 (Observer) |
| 4 | Staff | Record *Write-off* for **Yogurt 1 kg**, quantity 1, note "Expired" | Stock 8 → 7; stays above minimum, no alert | UC4 / FR4 |
| 5 | Staff | Try *Stock Out* of 10 for **White Cheese** (stock 4) | Rejected: quantity cannot exceed stock; nothing changes | UC4 alt. 7a / FR5 |
| 6 | Manager (Ayşe, on a laptop) | Log in, open *Reorder Suggestions* | Milk, White Cheese and Sunflower Oil are listed. White Cheese: 20 − 4 = **16**, Sunflower Oil: 36 − 6 = **30** (FIXED_MIN_MAX); Milk: based on daily consumption | UC7 / FR8 (Strategy) |
| 7 | Manager | Create a purchase order for **Aegean Dairy** using the suggestions (Milk, White Cheese) | Order saved as **DRAFT** with total amount | UC8 / FR9 |
| 8 | Manager | Mark the order **SENT**, then **CONFIRMED** | Status changes; an invalid jump is not possible | UC9 / FR10 |
| 9 | Manager | Mark the order **DELIVERED** | Stock of Milk and White Cheese increases; their alerts are **resolved**; Stock In movements are created | UC10 / FR11 |
| 10 | Manager | Open *Movement History*, filter by **Milk 1 L** | Shows the morning sale by Mehmet, the delivery by Ayşe and older sales by both staff members, each with user, time and note | UC12 / FR13 |

**Story for the presentation:** "In the morning a staff member scans and sells milk; the system immediately warns that milk is at its minimum. The manager sees how much to order, sends the order to the dairy supplier, and when the goods arrive, stock and alerts update automatically. At any time she can see who changed the stock and why."

## 7. Notes

- Run `backend/prisma/seed.js` only on a local or demo database: it deletes existing data first.
- The suggested quantity for DAILY_CONSUMPTION depends on the exact 7-day window used by the backend, so step 6 gives no fixed number for Milk.
- Open alerts store the stock at their last update, as described in `docs/database-schema.md` (the Observer creates or updates the open alert).
