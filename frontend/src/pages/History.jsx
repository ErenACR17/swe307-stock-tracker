import { useState } from "react";
import { api } from "../api/client.js";
import { useLoad } from "../hooks/useLoad.js";
import { Alert, Empty, Loading, MOVEMENT_LABEL, formatDate } from "../components/ui.jsx";

// Screen 10: Movement history (UC12). Filters: product and type. Movements cannot be edited or deleted.
export default function History() {
  const [productId, setProductId] = useState("");
  const [type, setType] = useState("");
  const query = new URLSearchParams({ limit: "50" });
  if (productId) query.set("productId", productId);
  if (type) query.set("type", type);

  const products = useLoad(() => api.get("/products?includeInactive=true"), []);
  const { data: movements, error, loading } = useLoad(() => api.get(`/stock-movements?${query}`), [query.toString()]);

  return (
    <>
      <div className="page-head">
        <h1>Movement History</h1>
      </div>
      <Alert>{error || products.error}</Alert>
      <div className="toolbar">
        <label>
          Product
          <select value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">All products</option>
            {(products.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            {Object.entries(MOVEMENT_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Loading loading={loading} hasData={!!movements} />
      {movements && movements.length === 0 && <Empty>No movements match these filters.</Empty>}
      {movements && movements.length > 0 && (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Date</th>
                <th>Product</th>
                <th>Type</th>
                <th className="num">Quantity</th>
                <th>User</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td>{formatDate(m.createdAt)}</td>
                  <td>{m.productName}</td>
                  <td>{MOVEMENT_LABEL[m.type]}</td>
                  <td className="num">
                    {m.type === "IN" ? "+" : "−"}
                    {m.quantity}
                  </td>
                  <td>{m.userName}</td>
                  <td>{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Showing the latest 50 movements.</p>
    </>
  );
}
