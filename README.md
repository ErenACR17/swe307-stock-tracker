# Small Business Inventory and Order Tracking

**SWE307 – Software Systems Analysis and Design | Term Project, Fall 2026**
**Group 13 – CodeHub** | Instructor: Dr. Alper ÖNER

A web application that helps small businesses manage products, suppliers and stock movements from a single dashboard. It replaces manual spreadsheets, warns the owner before items run out, and tracks supplier purchase orders from creation to delivery.

## Features

- **Product and stock management:** add, edit and list products; record stock in, stock out and write-offs.
- **Barcode / QR stock entry:** register stock movements by scanning a code.
- **Low-stock alerts:** automatic warning when an item reaches or falls below its minimum stock level, with a reorder suggestion.
- **Supplier management:** keep supplier records linked to products.
- **Purchase order tracking:** create orders and follow their status (draft → sent → confirmed → delivered, or cancelled).
- **Dashboard:** overview of stock levels, alerts and open orders.

## Technology Stack

Decided on 30 Nov 2026 by the System Architect – details and reasons in `docs/architecture/technology-stack.md`.

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite, html5-qrcode (QR/barcode scanning) |
| Backend | Node.js + Express (REST API) |
| ORM | Prisma |
| Database | PostgreSQL |
| Authentication | JWT + bcrypt, roles: Manager / Staff |
| Deployment | Local: Node.js + PostgreSQL on each machine; live demo: Render – Frankfurt, EU Central |
| Version control | Git + GitHub (feature branches, Pull Requests) |

## Repository Structure

```
swe307-stock-tracker/
├── README.md
├── .gitignore
├── backend/          # REST API, business rules, database access
├── frontend/         # User interface
├── tests/            # Test cases and automated tests
└── docs/
    ├── api-endpoints.md     # REST API contract
    ├── database-schema.md   # Database design and Prisma schema
    ├── architecture/ # Architecture, technology stack, alternatives
    ├── demo/         # Demo data, demo scenario, seed script, QR labels
    ├── ui/           # Screen list
    ├── report/       # Report sections 5.1 – 5.15
    ├── diagrams/     # UML, DFD, ER and architecture diagrams, wireframes
    └── slides-video/ # Presentation and demo video material
```

## Getting Started

### Prerequisites

- Node.js 20 or later
- PostgreSQL 15 or later
- Git

### 1. Clone the repository

```bash
git clone https://github.com/ErenACR17/swe307-stock-tracker.git
cd swe307-stock-tracker
```

### 2. Set up the database and run the backend

```bash
createdb stock_tracker
cd backend
npm install
cp .env.example .env      # set DATABASE_URL and JWT_SECRET
npx prisma migrate deploy # creates the tables from prisma/migrations
npx prisma generate       # builds the Prisma client (npm install normally does this already)
node prisma/seed.js       # loads the demo data (deletes existing data first)
npm start
```

The API is then available at `http://localhost:5000/api` (check: `GET /api/health`).

### 3. Run the frontend

In a second terminal, from the repository root:

```bash
cd frontend
npm install
npm run dev
```

The application is then available at `http://localhost:5173` (Vite default port). It uses the backend from step 2 through the Vite proxy (`/api` → `http://localhost:5000`). To try the screens without a backend, see `frontend/README.md` (mock mode).

### Demo accounts

Created by the seed script (`backend/prisma/seed.js`), for the local / demo database only:

| Name | E-mail | Role | Password |
|---|---|---|---|
| Ayşe Yılmaz | manager@demo.local | Manager | `Demo1234!` |
| Mehmet Demir | staff@demo.local | Staff | `Demo1234!` |
| Zeynep Kaya | staff2@demo.local | Staff | `Demo1234!` |

## Running the Tests

The backend tests run against the database from step 2, so PostgreSQL must be running and the demo data loaded (`node prisma/seed.js`). They create and remove their own test records.

```bash
cd backend
npm test
```

## Team and Roles

| Member | Role | Main responsibilities |
|---|---|---|
| Eren Acar (Project Manager) | Project Manager | Planning, WBS, Gantt/PERT, critical path, effort estimation, report assembly |
| Efe Muhammed Orhan | Business Analyst | Problem definition, scope, stakeholders, fact-finding, requirements, use cases, literature review, demo data |
| Yusuf Sever | Frontend / UX | Screen designs, user flows, frontend implementation, screenshots |
| Eray Tundzhay Sezgin | Backend Developer | Database, REST API, backend unit tests, class and sequence diagrams |
| Zülal Begüm Özgün | System Architect | Architecture, design patterns, security and KVKK, UML design diagrams, alternatives |
| Efe Kunttaş | Value Analyst / QA | Feasibility, cost–benefit, NPV, ROI, payback, DFDs, decision table, test cases and results |

The full Role and Contribution Matrix is in the project report (`docs/report`).

## Team Workflow

1. Update your local copy: `git pull origin main`
2. Create a branch for your task: `git checkout -b feature/<name>-<topic>`
3. Commit small, clear changes: `git commit -m "Add stock movement API"`
4. Push the branch and open a Pull Request.
5. At least one other member reviews and approves before merging into `main`.

`main` is protected: no direct pushes, and it must always be in a working state.

## Documentation

All report sections, diagrams and presentation material are stored in the `docs/` folder.

## AI Usage

AI tools were used in parts of this project. Every use is declared in the AI Usage Statement (report section 5.14).

## License

Academic project for SWE307 at İstinye University. Not intended for commercial use.
