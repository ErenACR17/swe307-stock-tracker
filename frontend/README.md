# Frontend (Vite + React)

Screens, routing, login and role checks for the stock tracker. Owner: Yusuf Sever.

## Run

```
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173. Demo accounts (password `Demo1234!`): `manager@demo.local`, `staff@demo.local`, `staff2@demo.local`.

## Mock mode and real API

`VITE_USE_MOCK=true` (default in `.env.example`) answers every endpoint from `src/mock/mock-data.json`; no backend is needed.
Changes made in the browser (new product, stock movement, order status) are kept for the browser tab and reset when the tab is closed.
`VITE_USE_MOCK=false` sends the same requests to the real API (`/api`, proxied to http://localhost:5000 by Vite). See `docs/api-endpoints.md`.

## Structure

- `src/screens.js`: the 10 screens (route, roles, menu entry). Routes, menu and role checks are built from this table.
- `src/pages/`: one file per screen.
- `src/api/client.js`: the only place that talks to the API. `src/api/mockApi.js` is the mock backend.
- `src/auth/`: login session and route guards (`401` goes to login, `403` shows "No access").

## Camera scanning (UC5)

The Stock Movement screen has a "Scan with camera" button. `src/components/BarcodeScanner.jsx` uses
[html5-qrcode](https://github.com/mebjas/html5-qrcode) (loaded only when the scanner opens) and reads QR codes and
EAN-13, EAN-8, UPC-A, UPC-E, Code 128 and Code 39 barcodes. A decoded code goes to `GET /api/products/barcode/:barcode`.

- Unknown or deactivated barcode: the screen says so and the product can be chosen from the list (UC5 2a).
- Camera denied, missing or not available (for example the page is not HTTPS or localhost): the scanner shows a message
  and the manual barcode field and product list keep working (UC5 4a).
- On a phone the page must be opened over HTTPS or on `localhost` for the browser to allow the camera.
