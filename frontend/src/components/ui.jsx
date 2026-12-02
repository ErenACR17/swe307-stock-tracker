// Small shared pieces used by several screens.

export const money = (n) =>
  `${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;

export const formatDate = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const MOVEMENT_LABEL = { IN: "Stock In", OUT: "Stock Out", WRITE_OFF: "Write-off" };
export const STATUS_LABEL = { DRAFT: "Draft", SENT: "Sent", CONFIRMED: "Confirmed", DELIVERED: "Delivered", CANCELLED: "Cancelled" };
export const STRATEGY_LABEL = {
  FIXED_MIN_MAX: "Fixed min / max",
  DAILY_CONSUMPTION: "Daily consumption",
  LEAD_TIME_CONSUMPTION: "Lead-time consumption",
};

// Error / success messages. Errors use role="alert" so screen readers announce them.
export function Alert({ children }) {
  return children ? (
    <div role="alert" className="alert">
      {children}
    </div>
  ) : null;
}
export function Notice({ children }) {
  return children ? (
    <div role="status" className="notice">
      {children}
    </div>
  ) : null;
}

export const Badge = ({ children, strong }) => <span className={`badge${strong ? " badge-strong" : ""}`}>{children}</span>;

export function Loading({ loading, hasData }) {
  return loading && !hasData ? <p className="muted">Loading…</p> : null;
}

// Empty list: short explanation and the related action.
export function Empty({ children, action }) {
  return (
    <div className="card empty">
      <p>{children}</p>
      {action}
    </div>
  );
}
