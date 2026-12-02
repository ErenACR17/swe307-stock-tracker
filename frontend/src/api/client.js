// The single API client. Screens only call api.get / api.post / ... and never fetch() directly.
// VITE_USE_MOCK=true -> src/mock/mock-data.json (no backend needed)
// anything else, or not set -> real REST API at VITE_API_URL (docs/api-endpoints.md). The real API is the
// default, so a fresh clone without frontend/.env talks to the backend started from the README.
import { ApiError } from "./ApiError.js";
import { mockRequest } from "./mockApi.js";

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";
const BASE_URL = import.meta.env.VITE_API_URL || "/api";

let getToken = () => null;
let onUnauthorized = () => {};

// AuthContext registers itself here so the client can send the JWT and react to 401.
export function configureApi({ tokenProvider, unauthorizedHandler }) {
  getToken = tokenProvider;
  onUnauthorized = unauthorizedHandler;
}

async function httpRequest(method, path, body, token) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, data.error ?? "ERROR", data.message ?? `Request failed (${res.status})`);
  }
  return data;
}

async function request(method, path, body) {
  const token = getToken();
  try {
    return USE_MOCK ? await mockRequest(method, path, body, token) : await httpRequest(method, path, body, token);
  } catch (err) {
    if (!(err instanceof ApiError)) {
      throw new ApiError(0, "NETWORK_ERROR", "Cannot reach the server. Check that the backend is running.");
    }
    // 401 on any call except login means the session ended: go back to the login screen.
    if (err.status === 401 && path !== "/auth/login") onUnauthorized();
    throw err;
  }
}

// User-facing text for the error states in docs/ui/screen-list.md
export function errorMessage(err) {
  if (!(err instanceof ApiError)) return "Something went wrong.";
  if (err.status === 403) return "You do not have permission for this action.";
  return err.message;
}

export const api = {
  get: (path) => request("GET", path),
  post: (path, body) => request("POST", path, body),
  put: (path, body) => request("PUT", path, body),
  patch: (path, body) => request("PATCH", path, body),
  delete: (path) => request("DELETE", path),
};
