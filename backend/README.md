# SWE307 Stock Tracker - Backend API

Express + Prisma 6 + PostgreSQL 16 REST API implementing docs/api-endpoints.md and docs/database-schema.md.

## Setup & Run
1. cd backend
2. Copy .env.example to .env
3. npm install
4. npx prisma migrate deploy
   (then `npx prisma generate` if the client was not built by npm install)
5. node prisma/seed.js
6. npm run dev (runs on http://localhost:5000)

## Demo Accounts
- Manager: manager@demo.local / Demo1234!
- Staff: staff@demo.local / Demo1234!

## Tests
npm test
