import { useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { useLoad } from "../hooks/useLoad.js";
import { Alert, Loading, MOVEMENT_LABEL, Notice } from "../components/ui.jsx";

// Screen 5: Stock in / out (UC4, UC5). The camera scan (html5-qrcode) is added in Y-K9;
// until then the barcode can be typed, or the product chosen from the list.
export default function MovementNew() {
  const { data: products, error: loadError, loading, reload } = useLoad(() => api.get("/products"), []);
  const [productId, setProductId] = useState("");
  const [type, setType] = useState("OUT");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [barcode, setBarcode] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const product = (products ?? []).find((p) => String(p.id) === String(productId));

  const findByBarcode = async () => {
    setError("");
    setResult(null);
    if (!barcode.trim()) return setError("Type or scan a barcode first.");
    try {
      const p = await api.get(`/products/barcode/${encodeURIComponent(barcode.trim())}`);
      setProductId(String(p.id));
    } catch (err) {
      setError(err.status === 404 ? "No active product has this barcode. Choose the product from the list." : errorMessage(err));
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setResult(null);
    const qty = Number(quantity);
    if (!product) return setError("Choose a product.");
    if (quantity.trim() === "" || !Number.isInteger(qty) || qty <= 0) return setError("Quantity must be a whole number above 0.");
    setError("");
    setBusy(true);
    try {
      const res = await api.post("/stock-movements", { productId: product.id, type, quantity: qty, note: note.trim() || undefined });
      setResult({ ...res, name: product.name, unit: product.unit, type, min: product.minStockLevel });
      setQuantity("");
      setNote("");
      reload();
    } catch (err) {
      setError(errorMessage(err)); // for example 400 INSUFFICIENT_STOCK
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>Stock Movement</h1>
      </div>
      <Alert>{loadError}</Alert>
      <Loading loading={loading} hasData={!!products} />
      {products && (
        <form className="card" onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 640 }}>
          <div className="toolbar">
            <label className="grow">
              Barcode
              <input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="2000000000015" inputMode="numeric" />
            </label>
            <button type="button" className="btn" onClick={findByBarcode}>
              Find product
            </button>
          </div>
          <p className="hint" style={{ margin: 0 }}>
            Camera scan (QR / barcode) comes in the next step. For now type the barcode or choose the product below.
          </p>
          <label>
            Product
            <select value={productId} onChange={(e) => { setProductId(e.target.value); setResult(null); }}>
              <option value="">Choose a product…</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </label>
          {product && (
            <div className="stock-info" aria-live="polite">
              <div>
                In stock<b>{product.currentStock} {product.unit}</b>
              </div>
              <div>
                Minimum<b>{product.minStockLevel}</b>
              </div>
            </div>
          )}
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Type</legend>
            <div className="segmented">
              {Object.entries(MOVEMENT_LABEL).map(([value, label]) => (
                <label key={value} className={type === value ? "on" : ""}>
                  <input type="radio" name="type" value={value} checked={type === value} onChange={() => setType(value)} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            Quantity
            <input value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="numeric" placeholder="6" />
          </label>
          <label>
            Note (optional)
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Morning sales" />
          </label>
          <Alert>{error}</Alert>
          {result && (
            <Notice>
              {MOVEMENT_LABEL[result.type]} recorded. {result.name} is now at {result.updatedStock} {result.unit}.
              {result.lowStockAlertTriggered && (
                <>
                  {" "}
                  Stock is at or below the minimum ({result.min}), a low-stock alert is open. <Link to="/alerts">See alerts</Link>
                </>
              )}
            </Notice>
          )}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Save movement
            </button>
            <Link to="/movements" className="btn">
              Movement history
            </Link>
          </div>
        </form>
      )}
    </>
  );
}
