import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import { useLoad } from "../hooks/useLoad.js";
import { Alert, MOVEMENT_LABEL, STATUS_LABEL, Badge, formatDate } from "../components/ui.jsx";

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

function Panel({ title, link, linkText, children }) {
  return (
    <section className="card panel">
      <div className="panel-head">
        <h2>{title}</h2>
        <Link to={link}>{linkText}</Link>
      </div>
      {children}
    </section>
  );
}

// Screen 2: Dashboard (UC11 / FR12), laid out as in wireframe 2: four KPI tiles, the open low-stock alerts,
// the latest movements and the open purchase orders. Staff and Manager see the same dashboard.
export default function Dashboard() {
  const summary = useLoad(() => api.get("/dashboard/summary"), []);
  const alerts = useLoad(() => api.get("/alerts?resolved=false"), []);
  // Open orders = Draft, Sent or Confirmed (same rule as openOrdersCount, docs/ui/screen-list.md).
  const orders = useLoad(() => api.get("/purchase-orders?status=DRAFT,SENT,CONFIRMED"), []);
  const s = summary.data;

  return (
    <>
      <div className="page-head">
        <h1>Dashboard</h1>
        <div className="row-actions">
          <Link to="/movements/new?scan=1" className="btn">
            Scan QR
          </Link>
          <Link to="/movements/new" className="btn btn-primary">
            + Record movement
          </Link>
        </div>
      </div>
      <Alert>{summary.error}</Alert>
      {!s && !summary.error && <p className="muted">Loading…</p>}
      {s && (
        <>
          <div className="kpi-grid">
            <Kpi label="Total products" value={s.totalProducts} to="/products" />
            <Kpi label="Low stock" value={s.lowStockCount} strong to="/alerts" />
            <Kpi label="Open orders" value={s.openOrdersCount} to="/orders" />
            <Kpi label="Inventory value" value={money(s.totalInventoryValue)} />
          </div>

          <div className="dash-grid">
            <Panel title="Low-stock alerts" link="/alerts" linkText="View all">
              {alerts.error && <p className="muted">{alerts.error}</p>}
              {alerts.data && alerts.data.length === 0 && <p className="muted">No open alerts. Every product is above its minimum.</p>}
              {alerts.data && alerts.data.length > 0 && (
                <ul className="plain-list">
                  {alerts.data.map((a) => (
                    <li key={a.id}>
                      <div>
                        <b>{a.productName}</b>
                        <div className="muted small">
                          Stock {a.currentStock} · Min {a.minStockLevel}
                        </div>
                      </div>
                      <div className="nowrap">
                        Suggested: <b>{a.suggestedQuantity}</b>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Recent movements" link="/movements" linkText="History">
              {s.recentMovements.length === 0 ? (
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
                      {s.recentMovements.map((m) => (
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
            </Panel>
          </div>

          <Panel title="Open orders" link="/orders" linkText="Go to orders">
            {orders.error && <p className="muted">{orders.error}</p>}
            {orders.data && orders.data.length === 0 && <p className="muted">No open orders.</p>}
            {orders.data && orders.data.length > 0 && (
              <ul className="plain-list">
                {orders.data.map((o) => (
                  <li key={o.id}>
                    <div>
                      <b>
                        Order #{o.id} · {o.supplierName}
                      </b>
                      <div className="muted small">{o.items.map((i) => `${i.productName} ×${i.quantity}`).join(", ")}</div>
                    </div>
                    <Badge strong={o.status === "SENT"}>{STATUS_LABEL[o.status]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </>
  );
}
