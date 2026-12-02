# Frontend (Vite + React)

Screens, routing, login and role checks for the stock tracker. Owner: Yusuf Sever.

## Run

Start the backend first (`backend/README.md`), then:

```
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173. Demo accounts (password `Demo1234!`): `manager@demo.local`, `staff@demo.local`, `staff2@demo.local`.

## Real API and mock mode

The frontend calls the real API by default: `VITE_USE_MOCK=false` in `.env.example`, and also when there is no `.env` at all. Requests go to `VITE_API_URL` (`/api`, which the Vite dev server proxies to http://localhost:5000, so no CORS set-up is needed). See `docs/api-endpoints.md`.

`VITE_USE_MOCK=true` answers every endpoint from `src/mock/mock-data.json`, so the screens can be tried without a backend. Changes made in the browser (new product, stock movement, order status) are kept for the browser tab and reset when the tab is closed. The login screen shows "Mock mode" when this is on. Restart `npm run dev` after changing `.env` (Vite reads it only at start).

### Run with the real backend

1. Start PostgreSQL 16 and set up the backend as described in `backend/README.md` (create the database, copy `.env.example` to `.env` and set `DATABASE_URL`, `npm install`, `npx prisma migrate deploy`, `node prisma/seed.js`, `npm run dev`). `http://localhost:5000/api/health` must answer `{"status":"ok","database":"connected"}`.
2. Start the frontend as above and log in with the demo accounts.

On a Mac, port 5000 may already be used by macOS AirPlay Receiver (`curl -i http://localhost:5000/api/health` then answers `403 Forbidden` with `Server: AirTunes`, and the backend stops right after printing its start message). Turn it off in System Settings → General → AirDrop & Handoff → AirPlay Receiver, then restart the backend.

Differences to know: in real mode the data lives in the database, so changes stay after a reload (run `node prisma/seed.js` in `backend/` to reset the demo data); the dashboard shows the latest 10 movements (the mock shows 5); the real backend does not reject a second supplier with the same e-mail address (the contract has no such rule).

### Deploying (Render static site)

Build command `npm install && npm run build`, publish directory `dist`, environment `VITE_USE_MOCK=false` and `VITE_API_URL=https://<backend>/api`, and a rewrite rule `/*` → `/index.html` so that page reloads on routes like `/products` work. The backend's `CORS_ORIGIN` must contain the frontend address. The camera works on phones only over HTTPS, which Render provides.

## Structure

- `src/screens.js`: the 10 screens (route, roles, menu entry). Routes, menu and role checks are built from this table.
- `src/pages/`: one file per screen.
- `src/api/client.js`: the only place that talks to the API. `src/api/mockApi.js` is the mock backend.
- `src/auth/`: login session and route guards (`401` goes to login, `403` shows "No access").

## Camera scanning (UC5)

The Stock Movement screen has a "Scan with camera" button (the dashboard's "Scan QR" button opens the same screen with the camera on). `src/components/BarcodeScanner.jsx` uses
[html5-qrcode](https://github.com/mebjas/html5-qrcode) (loaded only when the scanner opens) and reads QR codes and
EAN-13, EAN-8, UPC-A, UPC-E, Code 128 and Code 39 barcodes. A decoded code goes to `GET /api/products/barcode/:barcode`.

- USB and Bluetooth barcode readers work too: they type the code into the Barcode field and press Enter, and Enter there looks the code up (it does not save the movement).
- Unknown or deactivated barcode: the screen says so, clears the product choice and the product can be chosen from the list. A Manager also gets a link to add a product with that barcode (UC5 4a).
- Camera denied, missing or not available (for example the page is not HTTPS or localhost): the scanner explains how to allow the camera,
  and the manual barcode field and product list keep working (UC5 2a).
- On a phone the page must be opened over HTTPS or on `localhost` for the browser to allow the camera.
