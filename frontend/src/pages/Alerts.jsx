import { useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { useLoad } from "../hooks/useLoad.js";
import { Alert, Empty, Loading, STRATEGY_LABEL, formatDate } from "../components/ui.jsx";

// Screen 6: Low-stock alerts (Staff, Manager) and reorder suggestions (Manager) (UC6, UC7).
export default function Alerts() {
  const { isManager } = useAuth();
  const [showResolved, setShowResolved] = useState(false);
  const [actionError, setActionError] = useState("");

  const alerts = useLoad(() => api.get(showResolved ? "/alerts" : "/alerts?resolved=false"), [showResolved]);
  // Strategy override (wireframe 6, UC7): "" = each product's own strategy; otherwise the same rule for every product.
  const [strategy, setStrategy] = useState("");
  const query = strategy ? `?strategy=${strategy}` : "";
  const suggestions = useLoad(() => (isManager ? api.get(`/reorder-suggestions${query}`) : Promise.resolve([])), [isManager, query]);

  const resolve = async (a) => {
    setActionError("");
    try {
      await api.patch(`/alerts/${a.id}/resolve`);
      alerts.reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  // Suggestions grouped by supplier: one order per supplier.
  const groups = {};
  for (const s of suggestions.data ?? []) {
    const key = s.supplierId ?? "none";
    (groups[key] ??= { supplierId: s.supplierId, supplierName: s.supplierName ?? "No supplier", items: [] }).items.push(s);
  }

  return (
    <>
      <div className="page-head">
        <h1>Alerts &amp; Suggestions</h1>
      </div>
      <Alert>{alerts.error || suggestions.error || actionError}</Alert>

      <div className="page-head">
        <h2 className="section">Low-stock alerts</h2>
        <label className="check">
          <input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} />
          Show resolved
        </label>
      </div>
      <Loading loading={alerts.loading} hasData={!!alerts.data} />
      {alerts.data && alerts.data.length === 0 && <Empty>No open alerts. Every product is above its minimum stock.</Empty>}
      {alerts.data && alerts.data.length > 0 && (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Product</th>
                <th className="num">Stock</th>
                <th className="num">Min</th>
                <th className="num">Suggested</th>
                <th>Strategy</th>
                <th>Raised</th>
                <th>Status</th>
                {isManager && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {alerts.data.map((a) => (
                <tr key={a.id}>
                  <td>{a.productName}</td>
                  <td className="num">{a.currentStock}</td>
                  <td className="num">{a.minStockLevel}</td>
                  <td className="num">{a.suggestedQuantity}</td>
                  <td>{STRATEGY_LABEL[a.strategyUsed] ?? a.strategyUsed}</td>
                  <td>{formatDate(a.createdAt)}</td>
                  <td>{a.isResolved ? `Resolved ${formatDate(a.resolvedAt)}` : "Open"}</td>
                  {isManager && (
                    <td>
                      {!a.isResolved && (
                        <button type="button" className="btn btn-sm" onClick={() => resolve(a)}>
                          Mark resolved
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Alerts close by themselves when stock rises above the minimum.</p>

      <div className="page-head">
        <h2 className="section">Reorder suggestions</h2>
        {isManager && (
          <label className="inline-select">
            Strategy
            <select value={strategy} onChange={(e) => setStrategy(e.target.value)}>
              <option value="">Each product's own strategy</option>
              {Object.entries(STRATEGY_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label} (for all)
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {!isManager && <p className="muted">Reorder suggestions are visible to managers.</p>}
      {isManager && (
        <>
          <Loading loading={suggestions.loading} hasData={!!suggestions.data} />
          {suggestions.data && suggestions.data.length === 0 && <Empty>No suggestions right now.</Empty>}
          {Object.values(groups).map((g) => (
            <div className="card" key={g.supplierId ?? "none"}>
              <div className="order-head">
                <h2>{g.supplierName}</h2>
                {g.supplierId != null && (
                  <Link to={`/orders/new?supplierId=${g.supplierId}${strategy ? `&strategy=${strategy}` : ""}`} className="btn btn-primary btn-sm">
                    Create order
                  </Link>
                )}
              </div>
              <table className="info">
                <tbody>
                  {g.items.map((s) => (
                    <tr key={s.productId}>
                      <td style={{ paddingRight: 24 }}>{s.productName}</td>
                      <td style={{ paddingRight: 24 }}>
                        Stock {s.currentStock} / min {s.minStockLevel}
                      </td>
                      <td style={{ paddingRight: 24 }}>
                        {s.suggestedQuantity > 0 ? (
                          <b>Order {s.suggestedQuantity}</b>
                        ) : (
                          <span className="muted">No suggestion (no use in the last 7 days); set the quantity by hand</span>
                        )}
                      </td>
                      <td className="muted">{STRATEGY_LABEL[s.strategyUsed] ?? s.strategyUsed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </>
      )}
    </>
  );
}
