# Alternative Approaches (Report 5.9)

Owner: System Architect · Status: v1.0 (final)

## 1. Alternatives

### A. Layered monolith – React + Node/Express + PostgreSQL (chosen)
One REST API with internal layers (routes → controllers → services → repository), one relational database, a React single-page application.

| Advantages | Disadvantages |
|------------|---------------|
| Fastest to build and deploy; one codebase, one deployment | Scales as a single unit; heavy load on one module affects all |
| Whole team already knows JavaScript and React | Discipline needed to keep layers separate as code grows |
| ACID transactions keep stock levels consistent | Single point of failure unless replicated |
| Free hosting tiers are enough for a single small business | |

### B. Microservices – Inventory, Ordering and Notification services
Separate services behind an API gateway, each with its own database, communicating through a message broker (e.g., RabbitMQ), deployed with Docker / Kubernetes.

| Advantages | Disadvantages |
|------------|---------------|
| Each service scales and deploys independently | Far too much infrastructure for a one-week project and a small team |
| Fault isolation: a failing notification service does not stop stock entry | Stock and order data split across databases → distributed transactions, eventual consistency |
| Teams could own separate services | Higher hosting cost (gateway, broker, several containers) |
| | Harder testing, monitoring and debugging |

### C. Backend-as-a-Service – React + Supabase (or Firebase)
The frontend talks directly to a hosted platform that provides database, authentication and auto-generated APIs; business rules live in database functions or edge functions.

| Advantages | Disadvantages |
|------------|---------------|
| Very quick start: auth, database and API out of the box | Vendor lock-in; business logic is scattered across DB policies and cloud functions |
| Supabase uses PostgreSQL, so transactions are available | Data stored with a foreign provider → KVKK cross-border transfer must be handled |
| Free tier for small usage | Design patterns (Observer, Strategy) are harder to show in our own code |
| | Team has less experience with the platform |

### D. Low-code – Google Sheets + AppSheet
Stock data kept in spreadsheets; a low-code tool generates forms and simple screens.

| Advantages | Disadvantages |
|------------|---------------|
| Almost no coding; small-business owners already know spreadsheets | No real transactions; concurrent edits can corrupt stock counts |
| Fast prototype | Per-user licence cost grows with staff |
| | Limited custom logic (reorder rules, order workflow) |
| | Weak access control and audit trail; poor fit for KVKK |
| | Does not meet the course goal of a designed and built application |

## 2. Criteria and weights

| # | Criterion | Weight | Why it matters |
|---|-----------|--------|----------------|
| C1 | Development time / fit to the one-week schedule | 25 % | Hard deadline on 6 Dec 2026 |
| C2 | Team skill fit | 15 % | No time to learn a new platform |
| C3 | Cost (development + operating) | 15 % | Small businesses have small budgets |
| C4 | Maintainability and extensibility | 15 % | New rules and reports will be added later |
| C5 | Data consistency | 10 % | Stock counts must never be wrong |
| C6 | Security and KVKK control | 10 % | Staff and supplier personal data |
| C7 | Scalability | 10 % | A single small business has low load; matters for growth to chains |
| | **Total** | **100 %** | |

Scores: 1 = very poor, 5 = very good.

## 3. Weighted decision matrix

Weighted score = score × weight.

| Criterion (weight) | A Monolith | B Microservices | C BaaS | D Low-code |
|--------------------|-----------|-----------------|--------|-----------|
| C1 Time (0.25) | 5 → 1.25 | 1 → 0.25 | 4 → 1.00 | 4 → 1.00 |
| C2 Skill (0.15) | 5 → 0.75 | 2 → 0.30 | 3 → 0.45 | 3 → 0.45 |
| C3 Cost (0.15) | 5 → 0.75 | 2 → 0.30 | 4 → 0.60 | 3 → 0.45 |
| C4 Maintainability (0.15) | 4 → 0.60 | 3 → 0.45 | 3 → 0.45 | 2 → 0.30 |
| C5 Consistency (0.10) | 5 → 0.50 | 2 → 0.20 | 4 → 0.40 | 1 → 0.10 |
| C6 Security / KVKK (0.10) | 4 → 0.40 | 3 → 0.30 | 3 → 0.30 | 2 → 0.20 |
| C7 Scalability (0.10) | 3 → 0.30 | 5 → 0.50 | 4 → 0.40 | 1 → 0.10 |
| **Total** | **4.55** | **2.30** | **3.60** | **2.60** |

Calculation of A, step by step:
1.25 + 0.75 + 0.75 + 0.60 + 0.50 + 0.40 + 0.30 = **4.55**

## 4. Sensitivity check

If scalability were more important than the schedule (C1 = 15 %, C7 = 20 %):

| | A | B | C | D |
|---|---|---|---|---|
| Total | 4.35 | 2.70 | 3.60 | 2.30 |

A still ranks first, so the decision does not depend on the exact weights.

## 5. Decision

**Alternative A – layered monolith (React + Node/Express + PostgreSQL)** is chosen with 4.55 / 5.
It is the only option that is both deliverable within one week by this team and keeps stock data consistent with real transactions. Its main weakness, scalability, is not critical for a single small business; because the services are already separated internally (ProductService, StockService, PurchaseOrderService), the system can later be split into microservices (Alternative B) if it grows into a multi-branch chain.
