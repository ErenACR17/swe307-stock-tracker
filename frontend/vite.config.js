import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev server runs on the Vite default port 5173 (see README).
// /api is proxied to the backend so the browser does not hit CORS problems.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:5000" },
  },
});
