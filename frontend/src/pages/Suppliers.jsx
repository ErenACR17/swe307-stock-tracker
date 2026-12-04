import { useState } from "react";
import { api, errorMessage } from "../api/client.js";
import { useLoad } from "../hooks/useLoad.js";
import { Alert, Empty, Loading, Notice } from "../components/ui.jsx";

const blank = { name: "", contactName: "", email: "", phone: "", leadTimeDays: "" };

// Screen 9: Suppliers (UC3). Manager only.
export default function Suppliers() {
  const { data: suppliers, error, loading, reload } = useLoad(() => api.get("/suppliers"), []);
  const [form, setForm] = useState(null); // null = form closed, otherwise { id?, ...fields }
  const [formError, setFormError] = useState("");
  const [confirmId, setConfirmId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const open = (s) => {
    setNotice("");
    setFormError("");
    // Empty contact fields can come back as null from the API: the form always works with strings.
    setForm(s ? { id: s.id, name: s.name, contactName: s.contactName ?? "", email: s.email ?? "", phone: s.phone ?? "", leadTimeDays: String(s.leadTimeDays) } : { ...blank });
  };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setFormError("Name is required.");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setFormError("Enter a valid email address.");
    const lead = Number(form.leadTimeDays);
    if (form.leadTimeDays.trim() === "" || !Number.isInteger(lead) || lead < 0) return setFormError("Lead time must be a whole number of days, 0 or more.");
    const body = { name: form.name.trim(), contactName: form.contactName.trim(), email: form.email.trim(), phone: form.phone.trim(), leadTimeDays: lead };
    setBusy(true);
    setFormError("");
    try {
      if (form.id) await api.put(`/suppliers/${form.id}`, body);
      else await api.post("/suppliers", body);
      setNotice(`${body.name} was ${form.id ? "updated" : "added"}.`);
      setForm(null);
      reload();
    } catch (err) {
      setFormError(errorMessage(err)); // for example 409: email already exists
    } finally {
      setBusy(false);
    }
  };

  const remove = async (s) => {
    setActionError("");
    try {
      await api.delete(`/suppliers/${s.id}`);
      setConfirmId(null);
      setNotice(`${s.name} was deleted.`);
      reload();
    } catch (err) {
      setConfirmId(null);
      setActionError(errorMessage(err)); // 409: the supplier has purchase orders
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>Suppliers</h1>
        {!form && (
          <button type="button" className="btn btn-primary" onClick={() => open(null)}>
            + Add supplier
          </button>
        )}
      </div>
      <Notice>{notice}</Notice>
      <Alert>{error || actionError}</Alert>

      {form && (
        <form className="card" onSubmit={save} noValidate>
          <h2 className="section" style={{ marginTop: 0 }}>
            {form.id ? "Edit supplier" : "Add supplier"}
          </h2>
          <div className="form-grid" style={{ marginTop: 12 }}>
            <label>
              Name
              <input value={form.name} onChange={set("name")} placeholder="e.g. Aegean Dairy" />
            </label>
            <label>
              Contact person
              <input value={form.contactName} onChange={set("contactName")} placeholder="e.g. Hasan Çelik" />
            </label>
            <label>
              Email
              <input type="email" value={form.email} onChange={set("email")} placeholder="e.g. orders@supplier.com" />
            </label>
            <label>
              Phone
              <input value={form.phone} onChange={set("phone")} placeholder="e.g. 0232 000 00 01" />
            </label>
            <label>
              Lead time (days)
              <input value={form.leadTimeDays} onChange={set("leadTimeDays")} inputMode="numeric" placeholder="e.g. 2" />
            </label>
          </div>
          <Alert>{formError}</Alert>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {form.id ? "Save changes" : "Add supplier"}
            </button>
            <button type="button" className="btn" onClick={() => setForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <Loading loading={loading} hasData={!!suppliers} />
      {suppliers && suppliers.length === 0 && (
        <Empty
          action={
            <button type="button" className="btn" onClick={() => open(null)}>
              + Add supplier
            </button>
          }
        >
          There are no suppliers yet.
        </Empty>
      )}
      {suppliers && suppliers.length > 0 && (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Contact</th>
                <th>Email</th>
                <th>Phone</th>
                <th className="num">Lead time</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.contactName}</td>
                  <td>{s.email}</td>
                  <td>{s.phone}</td>
                  <td className="num">{s.leadTimeDays} d</td>
                  <td>
                    {confirmId === s.id ? (
                      <div className="row-actions">
                        <span>Delete {s.name}?</span>
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(s)}>
                          Yes, delete
                        </button>
                        <button type="button" className="btn btn-sm" onClick={() => setConfirmId(null)}>
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="row-actions">
                        <button type="button" className="btn btn-sm" onClick={() => open(s)}>
                          Edit
                        </button>
                        <button type="button" className="btn btn-sm" onClick={() => setConfirmId(s.id)}>
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
