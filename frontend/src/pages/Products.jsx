import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { useLoad } from "../hooks/useLoad.js";
import { Alert, Badge, Empty, Loading, Notice, money } from "../components/ui.jsx";

// Screen 3: Product list (UC2). Staff: read-only. Manager: add, edit, deactivate.
export default function Products() {
  const { isManager } = useAuth();
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice ?? "");

  const query = new URLSearchParams();
  if (search.trim()) query.set("search", search.trim());
  if (category) query.set("category", category);
  if (lowOnly) query.set("lowStock", "true");

  const { data: products, error, loading, reload } = useLoad(() => api.get(`/products?${query}`), [query.toString()]);
  const { data: all } = useLoad(() => api.get("/products"), []);
  const categories = [...new Set((all ?? []).map((p) => p.category))].sort();

  const deactivate = async (p) => {
    setActionError("");
    try {
      await api.delete(`/products/${p.id}`); // sets isActive = false, history is kept
      setConfirmId(null);
      setNotice(`${p.name} was deactivated.`);
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>Products</h1>
        {isManager && (
          <Link to="/products/new" className="btn btn-primary">
            + Add product
          </Link>
        )}
      </div>
      <Notice>{notice}</Notice>
      <Alert>{error || actionError}</Alert>

      <div className="toolbar">
        <label className="grow">
          Search
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, SKU or barcode" />
        </label>
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
          Low stock only
        </label>
      </div>

      <Loading loading={loading} hasData={!!products} />
      {products && products.length === 0 && (
        <Empty
          action={
            isManager && (
              <Link to="/products/new" className="btn">
                + Add product
              </Link>
            )
          }
        >
          {search || category || lowOnly ? "No products match these filters." : "There are no products yet."}
        </Empty>
      )}
      {products && products.length > 0 && (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Category</th>
                <th className="num">Stock</th>
                <th className="num">Min</th>
                <th>Supplier</th>
                <th className="num">Unit price</th>
                {isManager && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className={p.isLowStock ? "low" : ""}>
                  <td>{p.name}</td>
                  <td>{p.sku}</td>
                  <td>{p.category}</td>
                  <td className="num">
                    {p.currentStock} {p.isLowStock && <Badge strong>Low</Badge>}
                  </td>
                  <td className="num">{p.minStockLevel}</td>
                  <td>{p.supplierName ?? "—"}</td>
                  <td className="num">{money(p.unitPrice)}</td>
                  {isManager && (
                    <td>
                      {confirmId === p.id ? (
                        <div className="row-actions">
                          <span>Deactivate {p.name}?</span>
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => deactivate(p)}>
                            Yes, deactivate
                          </button>
                          <button type="button" className="btn btn-sm" onClick={() => setConfirmId(null)}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="row-actions">
                          <Link to={`/products/${p.id}/edit`} className="btn btn-sm">
                            Edit
                          </Link>
                          <button type="button" className="btn btn-sm" onClick={() => setConfirmId(p.id)}>
                            Deactivate
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {isManager && <p className="muted small">Deactivating hides a product but keeps its movements, orders and alerts.</p>}
    </>
  );
}
