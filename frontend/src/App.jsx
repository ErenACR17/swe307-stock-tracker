import { Navigate, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./auth/guards.jsx";
import Layout from "./components/Layout.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Placeholder from "./pages/Placeholder.jsx";
import Products from "./pages/Products.jsx";
import ProductForm from "./pages/ProductForm.jsx";
import MovementNew from "./pages/MovementNew.jsx";
import Alerts from "./pages/Alerts.jsx";
import Orders from "./pages/Orders.jsx";
import NewOrder from "./pages/NewOrder.jsx";
import Suppliers from "./pages/Suppliers.jsx";
import History from "./pages/History.jsx";
import { Forbidden, NotFound } from "./pages/Messages.jsx";
import { screens } from "./screens.js";

// One page per route in src/screens.js. A route without a page would show the Placeholder.
const pages = {
  "/": Dashboard,
  "/products": Products,
  "/products/new": ProductForm,
  "/products/:id/edit": ProductForm,
  "/movements/new": MovementNew,
  "/alerts": Alerts,
  "/orders": Orders,
  "/orders/new": NewOrder,
  "/suppliers": Suppliers,
  "/movements": History,
};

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
