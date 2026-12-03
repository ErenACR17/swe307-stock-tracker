# Security and Data Privacy – KVKK (Report 5.8)

Owner: System Architect · Status: v1.0 (checked against the backend code on 2 Dec 2026)

This section collects the security and privacy decisions that were spread across the requirements (5.4), the database schema, the API contract and the feasibility analysis (5.10). It also covers NFR-S3, which the test plan (5.12) checks here instead of with a test case.

## 1. Security measures

| # | Measure | How it is implemented | Requirement |
|---|---------|-----------------------|-------------|
| S1 | Password storage | Passwords are stored only as bcrypt hashes. The original password cannot be recovered, even if the database is leaked. | NFR-S1 |
| S2 | Authentication | Every API request except `/api/auth/login` and `/api/health` must carry a valid JWT in the `Authorization` header. Tokens expire after 24 hours. A missing, invalid or expired token returns `401 Unauthorized`. | NFR-S1 |
| S3 | Authorisation (roles) | Two roles, Manager and Staff. Manager-only actions are hidden in the interface **and** checked on the server by the auth middleware (`requireRole`) before the request reaches a route handler; a Staff request returns `403 Forbidden`. | NFR-S2 |
| S4 | Encryption in transit | The live demo is served only over HTTPS, so passwords and tokens are never sent as plain text. | NFR-S1 |
| S5 | Secret management | The database URL and the JWT signing key are kept in environment variables (`.env`), which are excluded from the repository by `.gitignore`; only `.env.example` with placeholder values is committed. | – |
| S6 | Input validation and transactions | Every request is validated (e.g., quantity > 0, enough stock) and invalid input returns `400 Bad Request`; database CHECK constraints are the last safety net. Every stock change runs in a database transaction, so a failed operation changes nothing. | NFR-D1 |
| S7 | Restricted origins (CORS) | The API accepts browser requests only from the frontend's own address, configured in `CORS_ORIGIN`. | – |
| S8 | Audit trail | Stock movements are never edited or deleted; every movement records who made it and when. Mistakes are corrected with a new movement. | NFR-D2 |
| S9 | Access revocation | A Manager can deactivate a user account (`PATCH /api/users/:id/deactivate`). A deactivated user cannot log in, and any token they still hold is rejected with `401` on the next request. Managers cannot deactivate their own account. | NFR-S2 |

## 2. Personal data inventory

| Data subject | Personal data fields | Purpose | Table |
|--------------|----------------------|---------|-------|
| Business staff and managers (system users) | `name`, `email`, `password_hash`, `role` | Logging in, role-based access, showing who recorded a movement or created an order | `users` |
| System users (activity) | `user_id` in movements, `created_by_id` in orders, with timestamps | Audit trail: who changed the stock and when | `stock_movements`, `purchase_orders` |
| Supplier contact persons | `contact_name`, `email`, `phone` | Contacting the supplier to place and follow up purchase orders | `suppliers` |

**Not collected:** national ID numbers, home addresses, birth dates, payment card data or any special-category data (KVKK Art. 6). The fact-finding survey (5.4) was anonymous. The live demo uses only fictional demo data (`backend/prisma/seed.js`).

## 3. KVKK compliance (Law No. 6698)

| KVKK principle | How the system meets it |
|----------------|-------------------------|
| **Data controller** (Art. 3) | The small business that uses the system is the data controller. The development team only builds the software. |
| **Legal basis** (Art. 5) | Staff data is needed for the employment relationship and daily work, and supplier contact data is needed to place orders under the supply relationship (Art. 5/2-c, performance of a contract). No explicit consent is required for these purposes. |
| **Data minimisation** (Art. 4) | Only the fields in Section 2 are stored (NFR-S3). |
| **Purpose limitation** (Art. 4) | Personal data is used only for login, access control, the audit trail and contacting suppliers; it is not shared with third parties or used for marketing. |
| **Data security** (Art. 12) | Technical measures S1–S9 in Section 1. |
| **Access** | Staff see only what their role allows; only Managers manage suppliers, purchase orders and user accounts. |
| **Retention** | Stock movements and purchase orders are business records and are kept as long as commercial record-keeping requires. When an employee leaves, their account is deactivated (S9): access ends immediately, while their name stays in the audit trail. A supplier without purchase orders can be deleted together with its contact data; a supplier with orders cannot be deleted (`409 Conflict`) so that the order history stays complete, but its contact fields can be cleared. |
| **Informing data subjects** (Art. 10) | The business informs its staff and supplier contacts about the processing (privacy notice). This is the business's responsibility, outside the software. |

## 4. Where the data is stored

| Part | Location | Personal data? |
|------|----------|----------------|
| PostgreSQL database | Render, Frankfurt, Germany (EU Central) | Yes (Section 2) |
| Express API | Render, Frankfurt, Germany (EU Central) | Processes it, does not store it |
| React frontend | Render Static Site, global CDN | No – only the application code |

Render has no region in Türkiye, so the database is outside the country. Under KVKK Art. 9, as amended by Law No. 7499 (in force since 1 June 2024), storing personal data on a server abroad counts as a transfer abroad and needs an adequacy decision, an appropriate safeguard such as a standard contract notified to the Authority, or one of the occasional exceptions.

- **Live demo:** the database holds only fictional demo data (`backend/prisma/seed.js`). No real person's data is stored, so no personal data is transferred abroad.
- **Real use by a business:** the business, as data controller, must either move the system to a server in Türkiye or sign the KVKK standard contract with the hosting provider and notify the Authority.

**Why this does not contradict the decision matrix (5.9):** Alternative C (BaaS) was criticised for keeping data with a foreign provider. The difference is portability: our system is a standard Node.js application with a plain PostgreSQL database, so it can be moved to a server in Türkiye without code changes. With a BaaS platform, authentication, database rules and business logic are tied to the provider and are hard to move.

### References
- Kişisel Verileri Koruma Kurumu, *Yurt Dışına Aktarım*. https://www.kvkk.gov.tr/Icerik/2053/Yurtdisina-Aktarim
- Render, *Regions*. https://render.com/docs/regions
