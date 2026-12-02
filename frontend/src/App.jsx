import { Navigate, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./auth/guards.jsx";
import Layout from "./components/Layout.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Placeholder from "./pages/Placeholder.jsx";
import { Forbidden, NotFound } from "./pages/Messages.jsx";
import { screens } from "./screens.js";

// Screens that already have a real page. The rest show a placeholder until Y-K8.
const pages = { "/": Dashboard };

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        {screens.map((s) => {
          const Page = pages[s.path];
          return (
            <Route
              key={s.path}
              path={s.path}
              element={<RequireAuth roles={s.roles}>{Page ? <Page /> : <Placeholder screen={s} />}</RequireAuth>}
            />
          );
        })}
        <Route path="/forbidden" element={<Forbidden />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/index.html" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
