import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";

const money = (n) => `${Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 })} TL`;

function Kpi({ label, value, strong }) {
  return (
    <div className={`kpi${strong ? " kpi-strong" : ""}`}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
    </div>
  );
}

// Screen 2: Dashboard (UC11 / FR12). K7 shows the four KPI tiles; lists come with the full screens (Y-K8).
export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .get("/dashboard/summary")
      .then((data) => !cancelled && setSummary(data))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <div className="page-head">
        <h1>Dashboard</h1>
        <Link to="/movements/new" className="btn btn-primary">
          + Record movement
        </Link>
      </div>
      {error && (
        <div role="alert" className="alert">
          {error}
        </div>
      )}
      {!summary && !error && <p className="muted">Loading…</p>}
      {summary && (
        <div className="kpi-grid">
          <Kpi label="Total products" value={summary.totalProducts} />
          <Kpi label="Low stock" value={summary.lowStockCount} strong />
          <Kpi label="Open orders" value={summary.openOrdersCount} />
          <Kpi label="Inventory value" value={money(summary.totalInventoryValue)} />
        </div>
      )}
    </>
  );
}
