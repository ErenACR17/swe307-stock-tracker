import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { MOVEMENT_LABEL, formatDate } from "../components/ui.jsx";

const money = (n) => `${Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 })} TL`;

function Kpi({ label, value, strong, to }) {
  const content = (
    <>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
    </>
  );
  const cls = `kpi${strong ? " kpi-strong" : ""}`;
  return to ? (
    <Link to={to} className={cls}>
      {content}
    </Link>
  ) : (
    <div className={cls}>{content}</div>
  );
}

// Screen 2: Dashboard (UC11 / FR12): four KPI tiles and the latest movements.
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
        <>
        <div className="kpi-grid">
          <Kpi label="Total products" value={summary.totalProducts} to="/products" />
          <Kpi label="Low stock" value={summary.lowStockCount} strong to="/alerts" />
          <Kpi label="Open orders" value={summary.openOrdersCount} to="/orders" />
          <Kpi label="Inventory value" value={money(summary.totalInventoryValue)} />
        </div>
        <h2 className="section">Recent movements</h2>
        {summary.recentMovements.length === 0 ? (
          <p className="muted">No movements yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th>Type</th>
                  <th className="num">Quantity</th>
                </tr>
              </thead>
              <tbody>
                {summary.recentMovements.map((m) => (
                  <tr key={m.id}>
                    <td>{formatDate(m.createdAt)}</td>
                    <td>{m.productName}</td>
                    <td>{MOVEMENT_LABEL[m.type]}</td>
                    <td className="num">
                      {m.type === "IN" ? "+" : "−"}
                      {m.quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        </>
      )}
    </>
  );
}
