# Technology Stack (Report 5.8)

Status: **decided – 30 Nov 2026** · Owner: System Architect

| Layer          | Choice                         | Reason |
|----------------|--------------------------------|--------|
| Frontend       | React 18 + Vite                | Component model fits the screen list (dashboard, products, stock in/out, orders); the team already knows React; Vite gives instant setup and fast builds. |
| QR / barcode   | html5-qrcode                   | Reads QR and barcodes through the browser camera, so staff need no separate app. |
| Backend        | Node.js + Express (REST)       | Same language as the frontend, lightweight, enough for the expected load of a single small business, deliverable within the one-week schedule. |
| ORM            | Prisma                         | The schema file doubles as the database design document; type-safe queries; simple migrations. |
| Database       | PostgreSQL                     | Data is relational (product – stock movement – supplier – purchase order); transactions keep stock levels consistent when several movements happen at once. |
| Authentication | JWT + bcrypt, roles Manager / Staff | Stateless and simple; role-based access control supports KVKK data minimisation. |
| Deployment     | Local: Node.js + PostgreSQL installed on each machine (see README); live demo: Render – Frankfurt, EU Central | Same setup on every member's machine; free tier is enough for the demo; maps directly to the deployment diagram. |

## Repository conventions

- `frontend/` React app, `backend/` Express API, `tests/` automated tests, `docs/` design documents.
- The API contract (endpoint list, request/response JSON) is written in `docs/` and agreed before the frontend switches from mock data to the real API.
- `main` is always runnable; work on `feature/<name>` branches and open a pull request.
