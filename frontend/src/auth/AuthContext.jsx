import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from "react";
import { api, configureApi } from "../api/client.js";

const STORAGE_KEY = "stock-tracker.session";
const AuthContext = createContext(null);

function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? { token: null, user: null };
  } catch {
    return { token: null, user: null };
  }
}

function saveSession(session) {
  try {
    if (session.token) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: the session just lasts until reload */
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession);

  const logout = useCallback(() => {
    saveSession({ token: null, user: null });
    setSession({ token: null, user: null });
  }, []);

  // Give the API client the current token and a way to end the session on 401.
  // useLayoutEffect (not useEffect) so it runs BEFORE the first data request of a page:
  // child effects such as the dashboard fetch would otherwise run first and send no token on reload.
  useLayoutEffect(() => {
    configureApi({ tokenProvider: () => session.token, unauthorizedHandler: logout });
  }, [session.token, logout]);

  const login = useCallback(async (email, password) => {
    // POST /api/auth/login -> { token, user: { id, name, email, role } }
    const next = await api.post("/auth/login", { email, password });
    configureApi({ tokenProvider: () => next.token, unauthorizedHandler: logout });
    saveSession(next);
    setSession(next);
    return next.user;
  }, [logout]);

  const value = useMemo(
    () => ({ user: session.user, token: session.token, isManager: session.user?.role === "MANAGER", login, logout }),
    [session, login, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
