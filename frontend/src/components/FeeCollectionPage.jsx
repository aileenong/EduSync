import React, { useState, useEffect } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap');
  .fc-page { font-family:'DM Sans',sans-serif; max-width:1080px; margin:40px auto; padding:0 24px; }
  .fc-header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:28px; }
  .fc-header h2 { font-size:26px; font-weight:600; color:#111827; margin:0 0 4px; letter-spacing:-0.4px; }
  .fc-header p { font-size:14px; color:#9ca3af; margin:0; }
  .fc-card { background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:24px; margin-bottom:20px; box-shadow:0 1px 4px rgba(0,0,0,0.05); }
  .fc-card-title { font-size:13px; font-weight:600; color:#374151; text-transform:uppercase; letter-spacing:0.08em; margin:0 0 16px; }

  /* Stats */
  .fc-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:16px; margin-bottom:24px; }
  .fc-stat { background:#fff; border:1px solid #e5e7eb; border-radius:14px; padding:18px 20px; }
  .fc-stat-val { font-size:24px; font-weight:600; color:#111827; margin-bottom:2px; }
  .fc-stat-lbl { font-size:13px; color:#6b7280; }

  /* Generate panel */
  .fc-gen-grid { display:grid; grid-template-columns:180px 1fr 1fr auto; gap:12px; align-items:end; }
  .fc-field { display:flex; flex-direction:column; gap:5px; }
  .fc-field label { font-size:12px; font-weight:500; color:#6b7280; }
  .fc-field input, .fc-field select { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; width:100%; box-sizing:border-box; transition:border-color 0.15s; }
  .fc-field input:focus, .fc-field select:focus { border-color:#3b82f6; background:#fff; }
  .fc-btn { font-family:'DM Sans',sans-serif; font-size:14px; font-weight:500; padding:9px 18px; border-radius:10px; border:none; cursor:pointer; transition:opacity 0.15s; white-space:nowrap; }
  .fc-btn-primary { background:#111827; color:#fff; }
  .fc-btn-primary:hover { opacity:0.85; }
  .fc-btn-success { background:#10b981; color:#fff; padding:6px 12px; font-size:13px; border-radius:8px; border:none; cursor:pointer; }
  .fc-btn-success:hover { opacity:0.85; }
  .fc-btn-ghost { background:#f3f4f6; color:#374151; padding:6px 12px; font-size:13px; border-radius:8px; border:none; cursor:pointer; }
  .fc-btn-ghost:hover { background:#e5e7eb; }

  /* Fee tiers */
  .fc-tiers { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin-bottom:4px; }
  .fc-tier-card { background:#f9fafb; border:1px solid #e5e7eb; border-radius:12px; padding:16px; display:flex; justify-content:space-between; align-items:center; }
  .fc-tier-name { font-size:14px; font-weight:500; color:#374151; }
  .fc-tier-input { font-family:'DM Mono',monospace; font-size:15px; font-weight:600; color:#111827; border:none; background:transparent; width:80px; text-align:right; outline:none; border-bottom:2px solid transparent; transition:border-color 0.15s; }
  .fc-tier-input:focus { border-bottom-color:#3b82f6; }
  .fc-tier-label { font-size:12px; color:#9ca3af; }

  /* Table */
  .fc-toolbar { display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:16px; }
  .fc-search { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 14px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; width:240px; box-sizing:border-box; }
  .fc-filter-btn { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; padding:5px 14px; border-radius:20px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; color:#6b7280; transition:all 0.15s; }
  .fc-filter-btn.active { background:#111827; color:#fff; border-color:#111827; }
  .fc-month-select { font-family:'DM Sans',sans-serif; font-size:13px; padding:6px 10px; border:1px solid #e5e7eb; border-radius:8px; outline:none; background:#f9fafb; }
  .fc-table { width:100%; border-collapse:collapse; }
  .fc-table th { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.07em; padding:0 12px 10px; text-align:left; border-bottom:1px solid #f3f4f6; }
  .fc-table td { padding:11px 12px; font-size:14px; color:#374151; border-bottom:1px solid #f9fafb; vertical-align:middle; }
  .fc-table tr:last-child td { border-bottom:none; }
  .fc-table tr:hover td { background:#fafafa; }
  .fc-mono { font-family:'DM Mono',monospace; font-size:13px; color:#6b7280; }
  .fc-amount { font-family:'DM Mono',monospace; font-size:14px; font-weight:600; color:#111827; }
  .fc-paid-badge { font-size:11px; font-weight:600; padding:3px 9px; border-radius:20px; }
  .fc-paid-yes { background:#dcfce7; color:#16a34a; }
  .fc-paid-no { background:#fef9c3; color:#ca8a04; }
  .fc-actions { display:flex; gap:6px; }
  .fc-empty { text-align:center; padding:40px 0; color:#9ca3af; font-size:14px; }

  /* Generate result */
  .fc-gen-result { margin-top:14px; border:1px solid #e5e7eb; border-radius:10px; overflow:hidden; max-height:200px; overflow-y:auto; }
  .fc-gen-row { padding:8px 14px; font-size:13px; display:flex; justify-content:space-between; border-bottom:1px solid #f3f4f6; }
  .fc-gen-row:last-child { border-bottom:none; }

  .fc-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff; padding:10px 18px; border-radius:10px; font-size:13px; font-weight:500; z-index:999; animation:slideUp 0.2s ease; }
  @keyframes slideUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
`;

const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(2026, i, 1);
  return d.toISOString().slice(0, 7);
});

export default function FeeCollectionPage() {
  const [fees,       setFees]       = useState([]);
  const [tiers,      setTiers]      = useState([]);
  const [search,     setSearch]     = useState("");
  const [filter,     setFilter]     = useState("all");
  const [monthFilter,setMonthFilter]= useState("");
  const [genMonth,   setGenMonth]   = useState(new Date().toISOString().slice(0, 7));
  const [genResult,  setGenResult]  = useState(null);
  const [genLoading, setGenLoading] = useState(false);
  const [toast,      setToast]      = useState("");

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 2500); };

  useEffect(() => {
    fetchFees();
    fetchTiers();
  }, []);

  const fetchFees = () =>
    axios.get(`${API}/fees/`, getHeaders()).then(r => setFees(r.data)).catch(() => {});

  const fetchTiers = () =>
    axios.get(`${API}/fees/tiers`, getHeaders()).then(r => setTiers(r.data)).catch(() => {});

  const updateTier = async (id, monthly_fee) => {
    try {
      await axios.put(`${API}/fees/tiers/${id}`, { monthly_fee: parseFloat(monthly_fee) }, getHeaders());
      showToast("Fee tier updated");
      fetchTiers();
    } catch { showToast("Failed to update tier"); }
  };

  const generateFees = async () => {
    setGenLoading(true); setGenResult(null);
    try {
      const res = await axios.post(`${API}/fees/generate`, {
        month: genMonth, include_discount: true
      }, getHeaders());
      setGenResult(res.data);
      showToast(`Generated ${res.data.generated} fee records`);
      fetchFees();
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to generate fees");
    } finally { setGenLoading(false); }
  };

  const togglePaid = async (fee) => {
    const ep = fee.paid ? "unpay" : "pay";
    try {
      const res = await axios.patch(`${API}/fees/${fee.id}/${ep}`, {}, getHeaders());
      setFees(fees.map(f => f.id === fee.id ? res.data : f));
      showToast(fee.paid ? "Marked as unpaid" : "Marked as paid");
    } catch { showToast("Failed to update"); }
  };

  const deleteFee = async (id) => {
    try {
      await axios.delete(`${API}/fees/${id}`, getHeaders());
      setFees(fees.filter(f => f.id !== id));
      showToast("Fee record deleted");
    } catch { showToast("Failed to delete"); }
  };

  // Stats
  const totalOutstanding = fees.filter(f => !f.paid).reduce((s, f) => s + f.amount, 0);
  const totalCollected   = fees.filter(f => f.paid).reduce((s, f) => s + f.amount, 0);
  const totalFees        = fees.length;
  const paidCount        = fees.filter(f => f.paid).length;

  // Filter
  const months = [...new Set(fees.map(f => f.month).filter(Boolean))].sort().reverse();
  const filtered = fees.filter(f => {
    const q = search.toLowerCase();
    const matchSearch = !q || (f.description || "").toLowerCase().includes(q);
    const matchFilter = filter === "all" || (filter === "paid" ? f.paid : !f.paid);
    const matchMonth  = !monthFilter || f.month === monthFilter;
    return matchSearch && matchFilter && matchMonth;
  });

  return (
    <>
      <style>{styles}</style>
      <div className="fc-page">
        <div className="fc-header">
          <div><h2>Fee Collection</h2><p>Manage student fees, generate monthly invoices and track payments.</p></div>
        </div>

        {/* Stats */}
        <div className="fc-stats">
          <div className="fc-stat">
            <div className="fc-stat-val">S${totalCollected.toLocaleString()}</div>
            <div className="fc-stat-lbl">Total Collected</div>
          </div>
          <div className="fc-stat">
            <div className="fc-stat-val" style={{color:"#f59e0b"}}>S${totalOutstanding.toLocaleString()}</div>
            <div className="fc-stat-lbl">Outstanding</div>
          </div>
          <div className="fc-stat">
            <div className="fc-stat-val">{paidCount}</div>
            <div className="fc-stat-lbl">Paid Invoices</div>
          </div>
          <div className="fc-stat">
            <div className="fc-stat-val">{totalFees - paidCount}</div>
            <div className="fc-stat-lbl">Unpaid Invoices</div>
          </div>
        </div>

        {/* Fee tiers */}
        <div className="fc-card">
          <p className="fc-card-title">Monthly Fee Rates</p>
          <div className="fc-tiers">
            {tiers.map(tier => (
              <div key={tier.id} className="fc-tier-card">
                <div>
                  <div className="fc-tier-name">{tier.name}</div>
                  <div className="fc-tier-label">{tier.level_group}</div>
                </div>
                <div style={{textAlign:"right"}}>
                  <div style={{display:"flex",alignItems:"center",gap:4,justifyContent:"flex-end"}}>
                    <span style={{fontSize:13,color:"#9ca3af"}}>S$</span>
                    <input
                      className="fc-tier-input"
                      defaultValue={tier.monthly_fee}
                      onBlur={e => updateTier(tier.id, e.target.value)}
                    />
                  </div>
                  <div className="fc-tier-label">/ month</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Generate fees */}
        <div className="fc-card">
          <p className="fc-card-title">Generate Monthly Fees</p>
          <div className="fc-gen-grid">
            <div className="fc-field">
              <label>Month</label>
              <input type="month" value={genMonth} onChange={e => setGenMonth(e.target.value)} />
            </div>
            <div className="fc-field">
              <label>Multi-subject discount</label>
              <select disabled defaultValue="yes">
                <option value="yes">Yes — apply automatically</option>
              </select>
            </div>
            <div className="fc-field">
              <label>Students</label>
              <select disabled defaultValue="all">
                <option value="all">All active students</option>
              </select>
            </div>
            <button className="fc-btn fc-btn-primary" onClick={generateFees} disabled={genLoading}>
              {genLoading ? "Generating…" : "Generate Fees"}
            </button>
          </div>

          {genResult && (
            <div style={{marginTop:14}}>
              <div style={{fontSize:13,color:"#6b7280",marginBottom:8}}>
                Generated <strong>{genResult.generated}</strong> records · Skipped <strong>{genResult.skipped}</strong> (already existed)
              </div>
              {genResult.records.length > 0 && (
                <div className="fc-gen-result">
                  {genResult.records.map((r, i) => (
                    <div key={i} className="fc-gen-row">
                      <span>{r.student_name} <span style={{color:"#9ca3af",fontSize:12}}>({r.level})</span></span>
                      <span style={{fontFamily:"monospace",fontWeight:600}}>
                        S${r.final_amount} {r.discount > 0 && <span style={{color:"#10b981",fontSize:11}}>-S${r.discount} discount</span>}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Fee records table */}
        <div className="fc-card">
          <div className="fc-toolbar">
            <input className="fc-search" placeholder="🔍 Search by description…" value={search} onChange={e => setSearch(e.target.value)} />
            <select className="fc-month-select" value={monthFilter} onChange={e => setMonthFilter(e.target.value)}>
              <option value="">All months</option>
              {months.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            {["all","paid","unpaid"].map(f => (
              <button key={f} className={`fc-filter-btn ${filter===f?"active":""}`} onClick={() => setFilter(f)}>
                {f.charAt(0).toUpperCase()+f.slice(1)} ({f==="all"?fees.length:fees.filter(x=>f==="paid"?x.paid:!x.paid).length})
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="fc-empty">No fee records found.</div>
          ) : (
            <table className="fc-table">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Month</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Paid On</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(fee => (
                  <tr key={fee.id}>
                    <td><span className="fc-mono">{fee.student_id}</span></td>
                    <td><span className="fc-mono">{fee.month}</span></td>
                    <td style={{fontSize:13,color:"#6b7280",maxWidth:280}}>{fee.description || fee.notes || "—"}</td>
                    <td><span className="fc-amount">S${fee.amount.toLocaleString()}</span></td>
                    <td>
                      <span className={`fc-paid-badge ${fee.paid ? "fc-paid-yes" : "fc-paid-no"}`}>
                        {fee.paid ? "Paid" : "Pending"}
                      </span>
                    </td>
                    <td style={{fontSize:12,color:"#9ca3af"}}>
                      {fee.paid_on ? new Date(fee.paid_on).toLocaleDateString("en-SG") : "—"}
                    </td>
                    <td>
                      <div className="fc-actions">
                        <button
                          className={fee.paid ? "fc-btn-ghost" : "fc-btn-success"}
                          onClick={() => togglePaid(fee)}
                          title={fee.paid ? "Mark as unpaid" : "Mark as paid"}
                        >
                          {fee.paid ? "Unpay" : "Mark Paid"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {toast && <div className="fc-toast">{toast}</div>}
    </>
  );
}
