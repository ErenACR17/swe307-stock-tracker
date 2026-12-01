# Small Business Inventory and Order Tracking

**SWE307 – Software Systems Analysis and Design | Term Project, Fall 2026**
**Group 13 – CodeHub** | Instructor: Dr. Alper ÖNER

A web application that helps small businesses manage products, suppliers and stock movements from a single dashboard. It replaces manual spreadsheets, warns the owner before items run out, and tracks supplier purchase orders from creation to delivery.

## Features

- **Product and stock management:** add, edit and list products; record stock in, stock out and write-offs.
- **Barcode / QR stock entry:** register stock movements by scanning a code.
- **Low-stock alerts:** automatic warning when an item falls below its reorder level, with a reorder suggestion.
- **Supplier management:** keep supplier records linked to products.
- **Purchase order tracking:** create orders and follow their status (created → sent → delivered).
- **Dashboard:** overview of stock levels, alerts and open orders.

## Technology Stack

> TODO: confirm with the System Architect and update this table. The values below are the planned stack.

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite, html5-qrcode (QR/barcode scanning) |
| Backend | Node.js + Express (REST API) |
| ORM | Prisma |
| Database | PostgreSQL |
| Authentication | JWT + bcrypt, roles: Manager / Staff |
| Deployment | Docker Compose (local), Render or Railway (live demo) |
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
    ├── report/       # Report sections 5.1 – 5.15
    ├── diagrams/     # UML, DFD, ER and architecture diagrams
    └── slides-video/ # Presentation and demo video material
```

## Getting Started

> TODO: the Backend Developer completes these steps once the project is runnable and verifies them on a clean machine.

### Prerequisites

- Node.js 20 or later
- PostgreSQL 15 or later
- Git

### 1. Clone the repository

```bash
git clone https://github.com/ErenACR17/swe307-stock-tracker.git
cd swe307-stock-tracker
```

### 2. Set up the database

```bash
# Create the database, then run the schema and demo data scripts
createdb stock_tracker
# TODO: add the schema and seed commands
```

### 3. Run the backend

```bash
cd backend
npm install
cp .env.example .env      # TODO: fill in the database connection values
npm start
```

### 4. Run the frontend

```bash
cd frontend
npm install
npm start
```

The application is then available at `http://localhost:3000` (TODO: confirm the port).

### Demo accounts

> TODO: list the demo users and roles created by the seed data.

## Running the Tests

```bash
cd backend
npm test
```

## Team and Roles

| Member | Role | Main responsibilities |
|---|---|---|
| Eren Acar (Project Manager) | Project Manager | Planning, WBS, Gantt/PERT, critical path, effort estimation, report assembly |
| Efe Muhammed Orhan | Business Analyst | Problem definition, scope, stakeholders, fact-finding, requirements, use cases, DFDs, decision table |
| Yusuf Sever | Frontend / UX | Screen designs, user flows, frontend implementation, screenshots |
| Eray Tundzhay Sezgin | Backend Developer | Database, REST API, backend unit tests, class and sequence diagrams |
| Zülal Begüm Özgün | System Architect | Architecture, design patterns, security and KVKK, UML design diagrams, alternatives |
| Efe Kunttas | Value Analyst / QA | Feasibility, cost–benefit, NPV, ROI, payback, test cases and results |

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