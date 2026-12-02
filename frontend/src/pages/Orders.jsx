import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { useLoad } from "../hooks/useLoad.js";
import { Alert, Badge, Empty, Loading, Notice, STATUS_LABEL, formatDate, money } from "../components/ui.jsx";

// Screen 7: Order tracking (UC9, UC10). Staff: read-only. Manager: create and change status.
// Flow: Draft -> Sent -> Confirmed -> Delivered; Sent -> Delivered; Cancel from Draft, Sent, Confirmed.
const NEXT = {
  DRAFT: ["SENT", "CANCELLED"],
  SENT: ["CONFIRMED", "DELIVERED", "CANCELLED"],
  CONFIRMED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};
const ACTION_LABEL = { SENT: "Mark Sent", CONFIRMED: "Mark Confirmed", DELIVERED: "Mark Delivered", CANCELLED: "Cancel order" };
const FILTERS = { "": "All orders", "DRAFT,SENT,CONFIRMED": "Open", DRAFT: "Draft", SENT: "Sent", CONFIRMED: "Confirmed", DELIVERED: "Delivered", CANCELLED: "Cancelled" };

export default function Orders() {
  const { isManager } = useAuth();
  const location = useLocation();
  const [filter, setFilter] = useState("");
  const [pending, setPending] = useState(null); // { id, status } waiting for confirmation
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice ?? "");

  const { data: orders, error, loading, reload } = useLoad(
    () => api.get(filter ? `/purchase-orders?status=${filter}` : "/purchase-orders"),
    [filter]
  );

  const change = async () => {
    setActionError("");
    try {
      const o = await api.patch(`/purchase-orders/${pending.id}/status`, { status: pending.status });
      setNotice(
        o.status === "DELIVERED"
          ? `Order #${o.id} delivered. The items were added to stock and matching alerts were closed.`
          : `Order #${o.id} is now ${STATUS_LABEL[o.status]}.`
      );
      setPending(null);
      reload();
    } catch (err) {
      setActionError(errorMessage(err)); // for example 400: not an allowed status change
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>Purchase Orders</h1>
        {isManager && (
          <Link to="/orders/new" className="btn btn-primary">
            + New order
          </Link>
        )}
      </div>
      <Notice>{notice}</Notice>
      <Alert>{error || actionError}</Alert>
      <div className="toolbar">
        <label>
          Status
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            {Object.entries(FILTERS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Loading loading={loading} hasData={!!orders} />
      {orders && orders.length === 0 && (
        <Empty
          action={
            isManager && (
              <Link to="/orders/new" className="btn">
                + New order
              </Link>
            )
          }
        >
          No orders with this status.
        </Empty>
      )}
      <div className="cards">
        {(orders ?? []).map((o) => (
          <div className="card" key={o.id}>
            <div className="order-head">
              <h2>
                Order #{o.id} · {o.supplierName}
              </h2>
              <div className="row-actions">
                <Badge strong={["DRAFT", "SENT", "CONFIRMED"].includes(o.status)}>{STATUS_LABEL[o.status]}</Badge>
                <b>{money(o.totalAmount)}</b>
              </div>
            </div>
            <p className="muted small">
              Created {formatDate(o.createdAt)} by {o.createdByName} · Updated {formatDate(o.updatedAt)}
            </p>
            <table className="info">
              <tbody>
                {o.items.map((i) => (
                  <tr key={i.id}>
                    <td style={{ paddingRight: 24 }}>{i.productName}</td>
                    <td style={{ paddingRight: 24 }}>× {i.quantity}</td>
                    <td className="muted">{money(i.unitCost)} each</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {isManager && NEXT[o.status].length > 0 && (
              <div className="row-actions" style={{ marginTop: 12 }}>
                {pending?.id === o.id ? (
                  <>
                    <span>
                      {pending.status === "DELIVERED"
                        ? "Mark as Delivered? The items are added to stock."
                        : pending.status === "CANCELLED"
                        ? "Cancel this order? This cannot be undone."
                        : `Mark as ${STATUS_LABEL[pending.status]}?`}
                    </span>
                    <button type="button" className="btn btn-sm btn-primary" onClick={change}>
                      Confirm
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => setPending(null)}>
                      Back
                    </button>
                  </>
                ) : (
                  NEXT[o.status].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`btn btn-sm${s === "CANCELLED" ? " btn-danger" : ""}`}
                      onClick={() => setPending({ id: o.id, status: s })}
                    >
                      {ACTION_LABEL[s]}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      {!isManager && <p className="muted small">Staff can view orders. Only managers can create them or change their status.</p>}
    </>
  );
}
