import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { useLoad } from "../hooks/useLoad.js";
import { Alert, Loading, money } from "../components/ui.jsx";

const blankLine = () => ({ productId: "", quantity: "", unitCost: "" });

// Screen 8: New order (UC8). Manager only. The order starts as a Draft.
// "?supplierId=" (from the reorder suggestions) pre-selects the supplier and fills the suggested lines.
export default function NewOrder() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const suppliers = useLoad(() => api.get("/suppliers"), []);
  const products = useLoad(() => api.get("/products"), []);
  // "&strategy=" keeps the strategy chosen on the Alerts screen, so the quantities match what the Manager saw there.
  const strategy = params.get("strategy");
  const suggestions = useLoad(() => api.get(`/reorder-suggestions${strategy ? `?strategy=${strategy}` : ""}`), [strategy]);
  const [supplierId, setSupplierId] = useState(params.get("supplierId") ?? "");
  const [lines, setLines] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const ready = suppliers.data && products.data && suggestions.data;
  const supplierProducts = (products.data ?? []).filter((p) => String(p.supplierId) === String(supplierId));
  const defaultCost = (p) => (p ? String(Math.round(p.unitPrice * 0.8 * 100) / 100) : "");

  const linesFor = (sid) => {
    const suggested = (suggestions.data ?? [])
      // A suggestion of 0 (e.g. no sales in the last 7 days) is listed on the Alerts screen but not pre-filled,
      // because an order line needs a quantity above 0.
      .filter((s) => String(s.supplierId) === String(sid) && s.suggestedQuantity > 0)
      .map((s) => {
        const p = (products.data ?? []).find((x) => x.id === s.productId);
        return { productId: String(s.productId), quantity: String(s.suggestedQuantity), unitCost: defaultCost(p) };
      });
    return suggested.length ? suggested : [blankLine()];
  };

  // First render after the data arrives: fill the lines for the pre-selected supplier.
  if (ready && lines === null) setLines(linesFor(supplierId));

  const changeSupplier = (sid) => {
    setSupplierId(sid);
    setLines(linesFor(sid));
    setError("");
  };
  const setLine = (i, patch) => setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const pickProduct = (i, productId) => {
    const p = supplierProducts.find((x) => String(x.id) === productId);
    setLine(i, { productId, unitCost: p ? defaultCost(p) : "" });
  };

  const total = (lines ?? []).reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0), 0);

  const submit = async (e) => {
    e.preventDefault();
    if (!supplierId) return setError("Choose a supplier.");
    const used = lines.filter((l) => l.productId || l.quantity || l.unitCost);
    if (used.length === 0) return setError("Add at least one product line.");
    for (const l of used) {
      const q = Number(l.quantity);
      if (!l.productId) return setError("Choose a product on every line.");
      if (l.quantity.trim() === "" || !Number.isInteger(q) || q <= 0) return setError("Quantity must be a whole number above 0.");
      if (l.unitCost.trim() === "" || !(Number(l.unitCost) >= 0)) return setError("Unit cost must be 0 or more.");
    }
    if (new Set(used.map((l) => l.productId)).size !== used.length) return setError("Each product can appear only once.");
    setError("");
    setBusy(true);
    try {
      const order = await api.post("/purchase-orders", {
        supplierId: Number(supplierId),
        items: used.map((l) => ({ productId: Number(l.productId), quantity: Number(l.quantity), unitCost: Number(l.unitCost) })),
      });
      navigate("/orders", { state: { notice: `Order #${order.id} created as Draft.` } });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>New order</h1>
      </div>
      <Alert>{suppliers.error || products.error || suggestions.error}</Alert>
      <Loading loading={!ready} hasData={false} />
      {ready && lines && (
        <form className="card" onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <label style={{ maxWidth: 360 }}>
            Supplier
            <select value={supplierId} onChange={(e) => changeSupplier(e.target.value)}>
              <option value="">Choose a supplier…</option>
              {suppliers.data.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          {supplierId && supplierProducts.length === 0 && <p className="muted">This supplier has no products yet.</p>}
          {supplierId && supplierProducts.length > 0 && (
            <>
              <div className="lines">
                {lines.map((l, i) => (
                  <div className="line" key={i}>
                    <label className="product">
                      Product
                      <select value={l.productId} onChange={(e) => pickProduct(i, e.target.value)}>
                        <option value="">Choose…</option>
                        {supplierProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Quantity
                      <input value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} inputMode="numeric" />
                    </label>
                    <label>
                      Unit cost (TL)
                      <input value={l.unitCost} onChange={(e) => setLine(i, { unitCost: e.target.value })} inputMode="decimal" />
                    </label>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, idx) => idx !== i) : [blankLine()]))}
                      aria-label={`Remove line ${i + 1}`}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <div>
                <button type="button" className="btn btn-sm" onClick={() => setLines((ls) => [...ls, blankLine()])}>
                  + Add line
                </button>
              </div>
              <p style={{ margin: 0 }}>
                Total: <b>{money(total)}</b>
              </p>
            </>
          )}
          <Alert>{error}</Alert>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Create order (Draft)
            </button>
            <Link to="/orders" className="btn">
              Cancel
            </Link>
          </div>
        </form>
      )}
    </>
  );
}
