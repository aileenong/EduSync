import React, { useState, useEffect } from "react";
import axios from "axios";
import { API, authHeaders, getSession, saveSession } from "../session";

const styles = `
  .st-page { font-family:'DM Sans',sans-serif; max-width:900px; margin:0 auto; padding:32px 24px 60px; color:#111827; }
  .st-page h2 { font-size:26px; font-weight:600; margin:0 0 4px; }
  .st-sub { color:#9ca3af; font-size:14px; margin:0 0 24px; }
  .st-card { background:#fff; border:1px solid #f3f4f6; border-radius:14px; padding:22px; margin-bottom:20px; }
  .st-card h3 { font-size:13px; font-weight:600; color:#6b7280; text-transform:uppercase; letter-spacing:0.07em; margin:0 0 4px; }
  .st-hint { font-size:13px; color:#9ca3af; margin:0 0 16px; }
  .st-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
  @media (max-width:700px) { .st-grid { grid-template-columns:1fr; } }
  .st-field label { display:block; font-size:12px; color:#6b7280; margin-bottom:4px; }
  .st-input { font-family:inherit; font-size:14px; padding:9px 11px; border:1px solid #e5e7eb; border-radius:8px; width:100%; box-sizing:border-box; background:#fff; }
  .st-input:focus { outline:none; border-color:#3b82f6; box-shadow:0 0 0 3px #3b82f622; }
  .st-btn { font-family:inherit; font-size:13px; font-weight:500; padding:8px 14px; border-radius:10px; border:1px solid #e5e7eb; background:#fff; color:#374151; cursor:pointer; }
  .st-btn:hover { background:#f9fafb; }
  .st-btn:disabled { opacity:0.45; cursor:not-allowed; }
  .st-btn.primary { background:#111827; color:#fff; border-color:#111827; }
  .st-row { display:flex; align-items:center; gap:10px; padding:10px 0; border-bottom:1px solid #f9fafb; }
  .st-row:last-child { border-bottom:none; }
  .st-pill { font-size:11px; font-weight:600; padding:2px 8px; border-radius:20px; }
  .st-secret { font-family:'DM Mono',monospace; background:#f0fdf4; border:1px solid #bbf7d0; color:#166534; padding:10px 12px; border-radius:10px; font-size:13px; margin-top:12px; }
  .st-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff; padding:12px 18px; border-radius:12px; font-size:14px; z-index:999; }
`;

const CENTRE_FIELDS = [
  ["name", "Centre name", "e.g. Sunrise Tuition Centre"],
  ["uen", "UEN (business registration no.)", "e.g. 201912345K"],
  ["email", "Email", "e.g. hello@sunrise.sg"],
  ["phone", "Phone", "e.g. 6123 4567"],
  ["paynow_id", "PayNow (UEN or mobile) shown on invoices", "e.g. 201912345K"],
  ["logo_url", "Logo image link (optional)", "https://…"],
];

export default function SettingsPage() {
  const { isSuperadmin } = getSession();
  const [centre,   setCentre]   = useState(null);
  const [form,     setForm]     = useState({});
  const [saving,   setSaving]   = useState(false);
  const [newBranch, setNewBranch] = useState({ name:"", address:"" });
  const [editing,  setEditing]  = useState(null);      // branch id being edited
  const [editForm, setEditForm] = useState({});
  const [centres,  setCentres]  = useState([]);
  const [newCentre, setNewCentre] = useState({ name:"", branch_name:"Main", admin_name:"", admin_email:"" });
  const [created,  setCreated]  = useState(null);
  const [toast,    setToast]    = useState("");

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 2800); };
  const err = (e, f) => showToast(e.response?.data?.detail || f);

  const load = () => axios.get(`${API}/centre`, authHeaders()).then(r => {
    setCentre(r.data);
    setForm(Object.fromEntries([...CENTRE_FIELDS.map(([k]) => [k, r.data[k] || ""]), ["address", r.data.address || ""]]));
  }).catch(e => err(e, "Failed to load settings"));
  const loadCentres = () => isSuperadmin && axios.get(`${API}/centres`, authHeaders())
    .then(r => setCentres(r.data)).catch(() => {});

  useEffect(() => { load(); loadCentres(); }, []);

  const dirty = centre && Object.keys(form).some(k => (form[k] || "") !== (centre[k] || ""));

  const saveCentre = async () => {
    if (!form.name.trim()) return showToast("Centre name is required");
    setSaving(true);
    try {
      const r = await axios.patch(`${API}/centre`, form, authHeaders());
      setCentre(r.data);
      // keep the navbar's centre name in step
      const s = getSession();
      localStorage.setItem("centreName", r.data.name);
      localStorage.setItem("centres", JSON.stringify(s.centres.map(c => c.id === r.data.id ? { ...c, name: r.data.name } : c)));
      showToast("Settings saved — reload to see the new name in the menu bar");
      loadCentres();
    } catch (e) { err(e, "Failed to save"); }
    finally { setSaving(false); }
  };

  const addBranch = async () => {
    if (!newBranch.name.trim()) return showToast("Enter a branch name");
    try {
      await axios.post(`${API}/centre/branches`, newBranch, authHeaders());
      setNewBranch({ name:"", address:"" });
      load(); showToast("Branch added");
    } catch (e) { err(e, "Failed to add branch"); }
  };

  const saveBranch = async (id, changes) => {
    try {
      await axios.patch(`${API}/centre/branches/${id}`, changes, authHeaders());
      setEditing(null); load(); showToast("Branch updated");
    } catch (e) { err(e, "Failed to update branch"); }
  };

  const createCentre = async () => {
    const c = newCentre;
    if (!c.name.trim() || !c.admin_email.trim() || !c.admin_name.trim()) return showToast("Fill in centre name, admin name and admin email");
    try {
      const r = await axios.post(`${API}/centres`, c, authHeaders());
      setCreated({ ...r.data, name: c.name });
      setNewCentre({ name:"", branch_name:"Main", admin_name:"", admin_email:"" });
      loadCentres();
      // the super-admin can now switch into it; refresh the centre list in the session
      const me = await axios.post(`${API}/auth/switch-centre`, { centre_id: getSession().centreId }, authHeaders());
      saveSession(me.data);
    } catch (e) { err(e, "Failed to create centre"); }
  };

  if (!centre) return <><style>{styles}</style><div className="st-page"><p className="st-sub">Loading…</p></div></>;

  return (
    <>
      <style>{styles}</style>
      <div className="st-page">
        <h2>Settings</h2>
        <p className="st-sub">Your centre's details appear on invoices and receipts.</p>

        {/* ── Centre details ── */}
        <div className="st-card">
          <h3>Centre details</h3>
          <p className="st-hint">Shown on invoice PDFs, including the PayNow details parents pay to.</p>
          <div className="st-grid">
            {CENTRE_FIELDS.map(([k, label, ph]) => (
              <div key={k} className="st-field">
                <label>{label}</label>
                <input className="st-input" placeholder={ph} value={form[k] || ""}
                  onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} />
              </div>
            ))}
            <div className="st-field" style={{ gridColumn:"1/-1" }}>
              <label>Address</label>
              <input className="st-input" placeholder="e.g. 10 Tampines Central 1, #03-21, Singapore 529536"
                value={form.address || ""} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
            </div>
          </div>
          <div style={{ display:"flex", justifyContent:"flex-end", marginTop:16 }}>
            <button className="st-btn primary" disabled={!dirty || saving} onClick={saveCentre}>
              {saving ? "Saving…" : "Save details"}
            </button>
          </div>
        </div>

        {/* ── Branches ── */}
        <div className="st-card">
          <h3>Branches ({centre.branches.filter(b => b.is_active).length} active)</h3>
          <p className="st-hint">Rooms and classes belong to a branch. With one branch you never need to choose.</p>
          {centre.branches.map(b => (
            <div key={b.id} className="st-row">
              {editing === b.id ? (
                <>
                  <input className="st-input" style={{ flex:1 }} value={editForm.name}
                    onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} />
                  <input className="st-input" style={{ flex:2 }} placeholder="Address" value={editForm.address}
                    onChange={e => setEditForm(f => ({ ...f, address: e.target.value }))} />
                  <button className="st-btn primary" onClick={() => saveBranch(b.id, editForm)}>Save</button>
                  <button className="st-btn" onClick={() => setEditing(null)}>Cancel</button>
                </>
              ) : (
                <>
                  <div style={{ flex:1 }}>
                    <div style={{ fontWeight:500, color: b.is_active ? "#111827" : "#9ca3af" }}>{b.name}</div>
                    <div style={{ fontSize:12.5, color:"#9ca3af" }}>{b.address || "No address"}</div>
                  </div>
                  <span className="st-pill" style={b.is_active ? { background:"#dcfce7", color:"#16a34a" } : { background:"#f3f4f6", color:"#6b7280" }}>
                    {b.is_active ? "Active" : "Closed"}
                  </span>
                  <button className="st-btn" onClick={() => { setEditing(b.id); setEditForm({ name:b.name, address:b.address || "" }); }}>Edit</button>
                  <button className="st-btn" onClick={() => saveBranch(b.id, { is_active: !b.is_active })}>
                    {b.is_active ? "Close" : "Reopen"}
                  </button>
                </>
              )}
            </div>
          ))}
          <div style={{ display:"flex", gap:8, marginTop:14 }}>
            <input className="st-input" style={{ flex:1 }} placeholder="New branch name, e.g. Jurong"
              value={newBranch.name} onChange={e => setNewBranch(f => ({ ...f, name: e.target.value }))} />
            <input className="st-input" style={{ flex:2 }} placeholder="Address (optional)"
              value={newBranch.address} onChange={e => setNewBranch(f => ({ ...f, address: e.target.value }))}
              onKeyDown={e => e.key === "Enter" && addBranch()} />
            <button className="st-btn primary" onClick={addBranch}>Add branch</button>
          </div>
        </div>

        {/* ── Super-admin: all centres ── */}
        {isSuperadmin && (
          <div className="st-card">
            <h3>All centres (super-admin)</h3>
            <p className="st-hint">Each centre only sees its own data. Use the centre switcher in the menu bar to enter one.</p>
            {centres.map(c => (
              <div key={c.id} className="st-row">
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:500 }}>{c.name}</div>
                  <div style={{ fontSize:12.5, color:"#9ca3af" }}>{c.branches.map(b => b.name).join(" · ") || "No branches"}</div>
                </div>
                {c.id === centre.id && <span className="st-pill" style={{ background:"#eff6ff", color:"#2563eb" }}>You're here</span>}
              </div>
            ))}
            <div className="st-grid" style={{ marginTop:16 }}>
              <div className="st-field"><label>New centre name</label>
                <input className="st-input" value={newCentre.name} onChange={e => setNewCentre(f => ({ ...f, name:e.target.value }))} /></div>
              <div className="st-field"><label>First branch</label>
                <input className="st-input" value={newCentre.branch_name} onChange={e => setNewCentre(f => ({ ...f, branch_name:e.target.value }))} /></div>
              <div className="st-field"><label>Centre admin's name</label>
                <input className="st-input" value={newCentre.admin_name} onChange={e => setNewCentre(f => ({ ...f, admin_name:e.target.value }))} /></div>
              <div className="st-field"><label>Centre admin's email</label>
                <input className="st-input" value={newCentre.admin_email} onChange={e => setNewCentre(f => ({ ...f, admin_email:e.target.value }))} /></div>
            </div>
            <div style={{ display:"flex", justifyContent:"flex-end", marginTop:14 }}>
              <button className="st-btn primary" onClick={createCentre}>Create centre</button>
            </div>
            {created && (
              <div className="st-secret">
                Created “{created.name}”. Admin login: {created.admin_email}
                {created.temporary_password
                  ? <> · temporary password: <b>{created.temporary_password}</b> (shown once — pass it on securely)</>
                  : <> · {created.note}</>}
              </div>
            )}
          </div>
        )}
      </div>
      {toast && <div className="st-toast">{toast}</div>}
    </>
  );
}
