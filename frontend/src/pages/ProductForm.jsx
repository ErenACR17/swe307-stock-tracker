import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { useLoad } from "../hooks/useLoad.js";
import { Alert, Loading, STRATEGY_LABEL } from "../components/ui.jsx";

const empty = {
  sku: "", barcode: "", name: "", category: "", unit: "pcs", unitPrice: "",
  initialStock: "", minStockLevel: "", maxStockLevel: "", reorderStrategy: "FIXED_MIN_MAX", supplierId: "",
};

// Screen 4: Add / edit product (UC2). Manager only.
// Initial stock is saved by the API as a Stock In movement ("Opening stock"); when editing, stock is read-only.
export default function ProductForm() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // "?barcode=" comes from the Stock Movement screen when a scanned code is unknown (UC5 4a).
  const [form, setForm] = useState(() => ({ ...empty, barcode: editing ? "" : params.get("barcode") ?? "" }));
  const [loadedFor, setLoadedFor] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: suppliers } = useLoad(() => api.get("/suppliers"), []);
  const { data: products } = useLoad(() => api.get("/products?includeInactive=true"), []);
  const { data: product, error: loadError, loading } = useLoad(
    () => (editing ? api.get(`/products/${id}`) : Promise.resolve(null)),
    [id]
  );

  // Fill the form once when the product has been loaded.
  if (editing && product && loadedFor !== product.id) {
    setLoadedFor(product.id);
    setForm({
      ...empty,
      ...Object.fromEntries(
        ["sku", "barcode", "name", "category", "unit", "unitPrice", "minStockLevel", "maxStockLevel", "reorderStrategy"].map((k) => [
          k,
          product[k] == null ? "" : String(product[k]), // a product without a barcode has null, not the text "null"
        ])
      ),
      supplierId: product.supplierId == null ? "" : String(product.supplierId),
    });
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const categories = [...new Set((products ?? []).map((p) => p.category))].sort();

  const validate = () => {
    // The barcode is optional (UC2 step 2); everything else in this list is required.
    for (const [k, label] of [["name", "Name"], ["sku", "SKU"], ["category", "Category"], ["unit", "Unit"]]) {
      if (!form[k].trim()) return `${label} is required.`;
    }
    const num = (v) => (v.trim() === "" ? NaN : Number(v));
    if (!(num(form.unitPrice) >= 0)) return "Unit price must be 0 or more.";
    const min = num(form.minStockLevel);
    const max = num(form.maxStockLevel);
    if (!Number.isInteger(min) || min < 0) return "Minimum stock must be a whole number, 0 or more.";
    if (!Number.isInteger(max) || max < min) return "Maximum stock must be a whole number and not below the minimum.";
    if (!editing && form.initialStock.trim() !== "" && (!Number.isInteger(num(form.initialStock)) || num(form.initialStock) < 0))
      return "Initial stock must be a whole number, 0 or more.";
    return "";
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem = validate();
    setError(problem);
    if (problem) return;
    const body = {
      sku: form.sku.trim(),
      barcode: form.barcode.trim() || null, // empty -> no barcode (the column is UNIQUE, NULL)
      name: form.name.trim(),
      category: form.category.trim(),
      unit: form.unit.trim(),
      unitPrice: Number(form.unitPrice),
      minStockLevel: Number(form.minStockLevel),
      maxStockLevel: Number(form.maxStockLevel),
      reorderStrategy: form.reorderStrategy,
      supplierId: form.supplierId === "" ? null : Number(form.supplierId),
    };
    if (!editing && form.initialStock.trim() !== "") body.initialStock = Number(form.initialStock);
    setBusy(true);
    try {
      if (editing) await api.put(`/products/${id}`, body);
      else await api.post("/products", body);
      navigate("/products", { state: { notice: `${body.name} was ${editing ? "updated" : "added"}.` } });
    } catch (err) {
      setError(errorMessage(err)); // for example 409: SKU or barcode already exists
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>{editing ? "Edit product" : "Add product"}</h1>
      </div>
      <Alert>{loadError}</Alert>
      <Loading loading={loading} hasData={!!product} />
      {(!editing || product) && (
        <form className="card" onSubmit={submit} noValidate>
          <div className="form-grid">
            <label className="full">
              Name
              <input value={form.name} onChange={set("name")} placeholder="e.g. Butter 250 g" />
            </label>
            <label>
              SKU
              <input value={form.sku} onChange={set("sku")} placeholder="e.g. SUT-004" />
            </label>
            <label>
              Barcode / QR value (optional)
              <input value={form.barcode} onChange={set("barcode")} placeholder="e.g. 2000000000138" inputMode="numeric" />
            </label>
            <label>
              Category
              <input value={form.category} onChange={set("category")} list="category-options" placeholder="e.g. Dairy" />
              <datalist id="category-options">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <label>
              Unit
              <select value={form.unit} onChange={set("unit")}>
                {["pcs", "pack", "kg", "l"].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </label>
            <label>
              Unit price (TL)
              <input value={form.unitPrice} onChange={set("unitPrice")} inputMode="decimal" placeholder="e.g. 85.00" />
            </label>
            {editing ? (
              <label>
                Current stock
                <input value={product?.currentStock ?? ""} readOnly aria-readonly="true" />
                <span className="hint">Stock changes only through stock movements.</span>
              </label>
            ) : (
              <label>
                Initial stock
                <input value={form.initialStock} onChange={set("initialStock")} inputMode="numeric" placeholder="e.g. 10 (empty = 0)" />
                <span className="hint">Saved as a Stock In movement (note: Opening stock).</span>
              </label>
            )}
            <label>
              Minimum stock
              <input value={form.minStockLevel} onChange={set("minStockLevel")} inputMode="numeric" placeholder="e.g. 4" />
            </label>
            <label>
              Maximum stock
              <input value={form.maxStockLevel} onChange={set("maxStockLevel")} inputMode="numeric" placeholder="e.g. 16" />
            </label>
            <label>
              Reorder strategy
              <select value={form.reorderStrategy} onChange={set("reorderStrategy")}>
                {Object.entries(STRATEGY_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Supplier
              <select value={form.supplierId} onChange={set("supplierId")}>
                <option value="">No supplier</option>
                {(suppliers ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Alert>{error}</Alert>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {editing ? "Save changes" : "Add product"}
            </button>
            <Link to="/products" className="btn">
              Cancel
            </Link>
          </div>
        </form>
      )}
    </>
  );
}
