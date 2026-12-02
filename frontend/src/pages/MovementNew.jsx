import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { useLoad } from "../hooks/useLoad.js";
import { Alert, Loading, MOVEMENT_LABEL, Notice } from "../components/ui.jsx";
import BarcodeScanner from "../components/BarcodeScanner.jsx";

// Screen 5: Stock in / out (UC4, UC5). A product is found by camera scan (QR / barcode),
// by typing the barcode, or by choosing it from the list. The camera is optional: if it is denied
// or missing, the other two ways keep working.
// "?scan=1" (the Scan QR button on the dashboard) opens the camera right away.
export default function MovementNew() {
  const { isManager } = useAuth();
  const [params] = useSearchParams();
  const { data: products, error: loadError, loading, reload } = useLoad(() => api.get("/products"), []);
  const [productId, setProductId] = useState("");
  const [type, setType] = useState("OUT");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [barcode, setBarcode] = useState("");
  const [error, setError] = useState("");
  const [unknownCode, setUnknownCode] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(params.get("scan") === "1");

  const product = (products ?? []).find((p) => String(p.id) === String(productId));

  const lookup = async (code) => {
    setError("");
    setUnknownCode("");
    setResult(null);
    if (!code) return setError("Type or scan a barcode first.");
    // A new code replaces the current choice, so a failed lookup never leaves the previous product selected.
    setProductId("");
    try {
      const p = await api.get(`/products/barcode/${encodeURIComponent(code)}`);
      setProductId(String(p.id));
    } catch (err) {
      if (err.status === 404) {
        setUnknownCode(code);
        setError(`Unknown code ${code}: no active product has this barcode. Choose the product from the list.`);
      } else {
        setError(errorMessage(err));
      }
    }
  };

  const findByBarcode = () => lookup(barcode.trim());

  // Barcode scanners type the code and then press Enter. Enter in this field looks the code up;
  // it must not submit the form, otherwise the movement would be saved for the previously chosen product.
  const onBarcodeKey = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      findByBarcode();
    }
  };

  const onScanned = (code) => {
    setScanning(false);
    setBarcode(code);
    lookup(code);
  };

  const submit = async (e) => {
    e.preventDefault();
    setResult(null);
    setUnknownCode("");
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
      if (err.error === "INSUFFICIENT_STOCK") {
        // The API message names the product by its ID; show the name and the available quantity instead.
        const available = Number(/only (\d+) units/.exec(err.message)?.[1] ?? product.currentStock);
        setError(
          `Not enough stock: only ${available} ${product.unit} of ${product.name} in stock. ` +
            `${MOVEMENT_LABEL[type]} cannot be more than the stock.`
        );
        reload();
      } else {
        setError(errorMessage(err));
      }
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
              <input
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                onKeyDown={onBarcodeKey}
                placeholder="e.g. 2000000000015"
                inputMode="numeric"
                enterKeyHint="search"
              />
            </label>
            <button type="button" className="btn" onClick={findByBarcode}>
              Find product
            </button>
          </div>
          {scanning ? (
            <BarcodeScanner onScan={onScanned} onClose={() => setScanning(false)} />
          ) : (
            <div>
              <button type="button" className="btn" onClick={() => { setError(""); setUnknownCode(""); setScanning(true); }}>
                Scan with camera
              </button>
              <p className="hint" style={{ margin: "6px 0 0" }}>
                Scan a QR code or barcode, or type the barcode, or choose the product below.
              </p>
            </div>
          )}
          <label>
            Product
            <select value={productId} onChange={(e) => { setProductId(e.target.value); setResult(null); setError(""); setUnknownCode(""); }}>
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
            <input value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="numeric" placeholder="e.g. 6" />
          </label>
          <label>
            Note (optional)
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Morning sales" />
          </label>
          <Alert>
            {error && (
              <>
                {error}
                {unknownCode && isManager && (
                  <>
                    {" "}
                    <Link to={`/products/new?barcode=${encodeURIComponent(unknownCode)}`}>Add a product with this barcode</Link>
                  </>
                )}
              </>
            )}
          </Alert>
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
