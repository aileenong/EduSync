import React, { useState, useEffect } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const FEE_TYPES = [
  { value: "monthly",      label: "Monthly Fee",     freq: "monthly",  icon: "📅" },
  { value: "registration", label: "Registration Fee", freq: "one_time", icon: "📋" },
  { value: "materials",    label: "Materials Fee",    freq: "per_term", icon: "📚" },
];

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap');
  * { box-sizing: border-box; }
  .fm-page { font-family:'DM Sans',sans-serif; max-width:1100px; margin:40px auto; padding:0 24px; }
  .fm-header { margin-bottom:28px; }
  .fm-header h2 { font-size:26px; font-weight:600; color:#111827; margin:0 0 4px; letter-spacing:-0.4px; }
  .fm-header p { font-size:14px; color:#9ca3af; margin:0; }
  .fm-tabs { display:flex; border-bottom:2px solid #e5e7eb; margin-bottom:24px; }
  .fm-tab { padding:10px 22px; font-size:14px; font-weight:500; color:#9ca3af; cursor:pointer; border:none; background:none; font-family:'DM Sans',sans-serif; border-bottom:2px solid transparent; margin-bottom:-2px; transition:color 0.15s; }
  .fm-tab.active { color:#111827; border-bottom-color:#3b82f6; }
  .fm-card { background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:24px; margin-bottom:20px; box-shadow:0 1px 4px rgba(0,0,0,0.05); }
  .fm-card-title { font-size:13px; font-weight:600; color:#374151; text-transform:uppercase; letter-spacing:0.08em; margin:0 0 16px; display:flex; justify-content:space-between; align-items:center; }
  .fm-field { display:flex; flex-direction:column; gap:5px; }
  .fm-field label { font-size:12px; font-weight:500; color:#6b7280; }
  .fm-field input, .fm-field select { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; width:100%; transition:border-color 0.15s; }
  .fm-field input:focus, .fm-field select:focus { border-color:#3b82f6; background:#fff; }
  .fm-btn { font-family:'DM Sans',sans-serif; font-size:14px; font-weight:500; padding:9px 18px; border-radius:10px; border:none; cursor:pointer; transition:opacity 0.15s; }
  .fm-btn-primary { background:#111827; color:#fff; }
  .fm-btn-primary:hover { opacity:0.85; }
  .fm-btn-success { background:#10b981; color:#fff; padding:7px 14px; font-size:13px; border-radius:8px; border:none; cursor:pointer; }
  .fm-btn-success:hover { opacity:0.85; }
  .fm-btn-ghost { background:#f3f4f6; color:#374151; padding:7px 14px; font-size:13px; border-radius:8px; border:none; cursor:pointer; }
  .fm-btn-ghost:hover { background:#e5e7eb; }
  .fm-btn-danger { background:none; border:1px solid #fecaca; color:#ef4444; padding:5px 10px; font-size:12px; border-radius:7px; cursor:pointer; }
  .fm-btn-danger:hover { background:#fef2f2; }
  .fm-btn-pdf { background:#eff6ff; color:#3b82f6; border:1px solid #bfdbfe; padding:5px 10px; font-size:12px; border-radius:7px; cursor:pointer; font-family:'DM Sans',sans-serif; font-weight:500; }
  .fm-btn-pdf:hover { background:#dbeafe; }

  /* Class fee cards */
  .fm-class-list { display:flex; flex-direction:column; gap:10px; }
  .fm-class-item { border:1px solid #e5e7eb; border-radius:12px; overflow:hidden; }
  .fm-class-header { padding:14px 18px; background:#f9fafb; display:flex; justify-content:space-between; align-items:center; cursor:pointer; transition:background 0.15s; }
  .fm-class-header:hover { background:#f3f4f6; }
  .fm-class-name { font-size:15px; font-weight:600; color:#111827; }
  .fm-class-meta { font-size:13px; color:#9ca3af; margin-top:2px; }
  .fm-fee-count { font-size:12px; font-weight:600; padding:2px 9px; border-radius:20px; }
  .fm-fee-count-yes { background:#dcfce7; color:#16a34a; }
  .fm-fee-count-no  { background:#f3f4f6; color:#9ca3af; }
  .fm-class-body { padding:16px 18px; border-top:1px solid #f3f4f6; }
  .fm-fee-row { display:flex; justify-content:space-between; align-items:center; padding:10px 14px; background:#f9fafb; border-radius:10px; margin-bottom:8px; }
  .fm-fee-row:last-child { margin-bottom:0; }
  .fm-fee-type { display:flex; align-items:center; gap:8px; }
  .fm-fee-icon { font-size:16px; }
  .fm-fee-label { font-size:14px; font-weight:500; color:#374151; }
  .fm-fee-freq { font-size:11px; color:#9ca3af; margin-top:1px; }
  .fm-fee-amount { font-family:'DM Mono',monospace; font-size:15px; font-weight:600; color:#111827; }
  .fm-no-fees { font-size:13px; color:#9ca3af; padding:8px 0; }
  .fm-add-fee { display:grid; grid-template-columns:1fr 110px auto; gap:8px; align-items:end; margin-top:14px; padding-top:12px; border-top:1px dashed #e5e7eb; }
  .fm-add-fee select, .fm-add-fee input { font-family:'DM Sans',sans-serif; font-size:13px; padding:7px 10px; border:1px solid #e5e7eb; border-radius:8px; outline:none; background:#fff; width:100%; }

  /* Generate */
  .fm-gen-grid { display:grid; grid-template-columns:160px 1fr 1fr; gap:14px; align-items:end; margin-bottom:16px; }
  .fm-student-search { position:relative; }
  .fm-student-search-input { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; width:100%; }
  .fm-student-search-input:focus { border-color:#3b82f6; background:#fff; }
  .fm-student-dropdown { position:absolute; top:100%; left:0; right:0; background:#fff; border:1px solid #e5e7eb; border-radius:10px; box-shadow:0 4px 16px rgba(0,0,0,0.1); z-index:10; max-height:200px; overflow-y:auto; margin-top:4px; }
  .fm-student-option { padding:9px 14px; cursor:pointer; font-size:13.5px; display:flex; justify-content:space-between; }
  .fm-student-option:hover { background:#f0f9ff; }
  .fm-selected-students { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
  .fm-student-tag { background:#eff6ff; color:#1d4ed8; font-size:12px; font-weight:500; padding:3px 10px; border-radius:20px; display:flex; align-items:center; gap:6px; }
  .fm-student-tag button { background:none; border:none; cursor:pointer; color:#93c5fd; font-size:14px; padding:0; line-height:1; }
  .fm-student-tag button:hover { color:#1d4ed8; }

  /* Invoice table */
  .fm-toolbar { display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:16px; }
  .fm-search { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 14px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; width:240px; }
  .fm-filter-btn { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; padding:5px 14px; border-radius:20px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; color:#6b7280; transition:all 0.15s; }
  .fm-filter-btn.active { background:#111827; color:#fff; border-color:#111827; }
  .fm-month-sel { font-family:'DM Sans',sans-serif; font-size:13px; padding:6px 10px; border:1px solid #e5e7eb; border-radius:8px; outline:none; background:#f9fafb; }
  .fm-table { width:100%; border-collapse:collapse; }
  .fm-table th { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.07em; padding:0 12px 10px; text-align:left; border-bottom:1px solid #f3f4f6; }
  .fm-table td { padding:11px 12px; font-size:14px; color:#374151; border-bottom:1px solid #f9fafb; vertical-align:middle; }
  .fm-table tr:last-child td { border-bottom:none; }
  .fm-table tr:hover td { background:#fafafa; }
  .fm-mono { font-family:'DM Mono',monospace; font-size:13px; color:#6b7280; }
  .fm-amount { font-family:'DM Mono',monospace; font-size:14px; font-weight:600; color:#111827; }
  .fm-badge { font-size:11px; font-weight:600; padding:3px 9px; border-radius:20px; }
  .fm-paid   { background:#dcfce7; color:#16a34a; }
  .fm-unpaid { background:#fef9c3; color:#ca8a04; }
  .fm-actions { display:flex; gap:6px; }
  .fm-empty { text-align:center; padding:40px 0; color:#9ca3af; font-size:14px; }

  /* Stats */
  .fm-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:16px; margin-bottom:24px; }
  .fm-stat { background:#fff; border:1px solid #e5e7eb; border-radius:14px; padding:18px 20px; }
  .fm-stat-val { font-size:24px; font-weight:600; color:#111827; margin-bottom:2px; }
  .fm-stat-lbl { font-size:13px; color:#6b7280; }

  /* Invoice modal */
  .fm-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.4); z-index:200; display:flex; align-items:center; justify-content:center; }
  .fm-modal { background:#fff; border-radius:20px; width:560px; max-height:85vh; overflow-y:auto; box-shadow:0 20px 60px rgba(0,0,0,0.2); }
  .fm-modal-header { padding:22px 24px 0; display:flex; justify-content:space-between; align-items:flex-start; }
  .fm-modal-title { font-size:19px; font-weight:600; color:#111827; }
  .fm-modal-close { background:none; border:none; font-size:20px; cursor:pointer; color:#9ca3af; }
  .fm-modal-body { padding:18px 24px 24px; }
  .fm-section-label { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.07em; margin:16px 0 8px; }
  .fm-line-item { display:flex; justify-content:space-between; align-items:flex-start; padding:10px 14px; background:#f9fafb; border-radius:8px; margin-bottom:6px; font-size:13.5px; gap:12px; }
  .fm-line-desc { color:#374151; flex:1; }
  .fm-line-orig { font-family:'DM Mono',monospace; font-size:12px; color:#9ca3af; text-decoration:line-through; margin-right:6px; }
  .fm-line-final { font-family:'DM Mono',monospace; font-size:14px; font-weight:600; color:#111827; white-space:nowrap; }
  .fm-total-row { display:flex; justify-content:space-between; padding:14px; border-top:2px solid #e5e7eb; margin-top:8px; }
  .fm-total-label { font-size:15px; font-weight:600; color:#111827; }
  .fm-total-amount { font-family:'DM Mono',monospace; font-size:18px; font-weight:700; color:#111827; }

  /* Gen result */
  .fm-gen-result { margin-top:14px; border:1px solid #e5e7eb; border-radius:10px; overflow:hidden; max-height:200px; overflow-y:auto; }
  .fm-gen-row { padding:8px 14px; font-size:13px; display:flex; justify-content:space-between; border-bottom:1px solid #f3f4f6; }
  .fm-gen-row:last-child { border-bottom:none; }
  .fm-info-box { background:#f0f9ff; border:1px solid #bae6fd; border-radius:10px; padding:12px 16px; margin-bottom:18px; font-size:13px; color:#0369a1; }

  .fm-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff; padding:10px 18px; border-radius:10px; font-size:13px; font-weight:500; z-index:999; animation:slideUp 0.2s ease; }
  @keyframes slideUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
`;

// ── Fee Schedules Tab ─────────────────────────────────────
function FeeSchedulesTab({ showToast }) {
  const [classes,   setClasses]   = useState([]);
  const [summary,   setSummary]   = useState({}); // class_id → count (loaded upfront)
  const [schedules, setSchedules] = useState({}); // class_id → schedules[] (loaded on expand)
  const [expanded,  setExpanded]  = useState({});
  const [newFee,    setNewFee]    = useState({});

  useEffect(() => {
    axios.get(`${API}/classes/`, getHeaders()).then(r => setClasses(r.data)).catch(() => {});
    // Load summary counts upfront so header shows correct count without expanding
    axios.get(`${API}/invoices/schedules/summary`, getHeaders())
      .then(r => setSummary(r.data)).catch(() => {});
  }, []);

  const loadSchedules = async (class_id) => {
    try {
      const res = await axios.get(`${API}/invoices/schedules/class/${class_id}`, getHeaders());
      setSchedules(s => ({ ...s, [class_id]: res.data }));
      setSummary(s => ({ ...s, [class_id]: res.data.length }));
    } catch {}
  };

  const toggleExpand = (class_id) => {
    const next = !expanded[class_id];
    setExpanded(e => ({ ...e, [class_id]: next }));
    if (next) loadSchedules(class_id);
  };

  const addFeeSchedule = async (class_id) => {
    const f = newFee[class_id] || {};
    if (!f.fee_type || !f.amount) { showToast("Select fee type and enter amount"); return; }
    const def = FEE_TYPES.find(t => t.value === f.fee_type);
    try {
      await axios.post(`${API}/invoices/schedules/class/${class_id}`, {
        fee_type: f.fee_type, amount: parseFloat(f.amount),
        frequency: def.freq, description: null,
      }, getHeaders());
      showToast("Fee schedule saved");
      setNewFee(n => ({ ...n, [class_id]: {} }));
      loadSchedules(class_id);
    } catch (err) { showToast(err.response?.data?.detail || "Failed to save"); }
  };

  const removeFeeSchedule = async (class_id, schedule_id) => {
    try {
      await axios.delete(`${API}/invoices/schedules/${schedule_id}`, getHeaders());
      showToast("Fee schedule removed");
      loadSchedules(class_id);
    } catch { showToast("Failed to remove"); }
  };

  const setNF = (class_id, key, val) =>
    setNewFee(n => ({ ...n, [class_id]: { ...(n[class_id] || {}), [key]: val } }));

  return (
    <div className="fm-card">
      <div className="fm-card-title">
        <span>Fee Schedules per Class</span>
        <span style={{fontSize:12,color:"#9ca3af",fontWeight:400,textTransform:"none"}}>Click a class to configure</span>
      </div>
      {classes.length === 0
        ? <div className="fm-empty">No classes found.</div>
        : <div className="fm-class-list">
            {classes.map(cls => {
              const count   = summary[cls.id] || 0;
              const isOpen  = expanded[cls.id];
              const clsSch  = schedules[cls.id] || [];
              const nf      = newFee[cls.id] || {};

              return (
                <div key={cls.id} className="fm-class-item">
                  <div className="fm-class-header" onClick={() => toggleExpand(cls.id)}>
                    <div>
                      <div className="fm-class-name">{cls.subject}</div>
                      <div className="fm-class-meta">{cls.level}</div>
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:10}}>
                      <span className={`fm-fee-count ${count > 0 ? "fm-fee-count-yes" : "fm-fee-count-no"}`}>
                        {count > 0 ? `${count} fee${count > 1 ? "s" : ""}` : "No fees"}
                      </span>
                      <span style={{color:"#9ca3af",fontSize:16}}>{isOpen ? "▲" : "▼"}</span>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="fm-class-body">
                      {clsSch.length === 0
                        ? <div className="fm-no-fees">No fees configured — class won't generate any charges.</div>
                        : clsSch.map(sched => {
                            const def = FEE_TYPES.find(t => t.value === sched.fee_type);
                            return (
                              <div key={sched.id} className="fm-fee-row">
                                <div className="fm-fee-type">
                                  <span className="fm-fee-icon">{def?.icon || "💵"}</span>
                                  <div>
                                    <div className="fm-fee-label">{def?.label || sched.fee_type}</div>
                                    <div className="fm-fee-freq">{sched.frequency.replace("_"," ")}</div>
                                  </div>
                                </div>
                                <div style={{display:"flex",alignItems:"center",gap:12}}>
                                  <span className="fm-fee-amount">S${sched.amount.toLocaleString()}</span>
                                  <button className="fm-btn-danger" onClick={() => removeFeeSchedule(cls.id, sched.id)}>Remove</button>
                                </div>
                              </div>
                            );
                          })
                      }

                      <div className="fm-add-fee">
                        <select value={nf.fee_type||""} onChange={e => setNF(cls.id,"fee_type",e.target.value)}>
                          <option value="">Select fee type…</option>
                          {FEE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                        </select>
                        <div style={{position:"relative"}}>
                          <span style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",color:"#9ca3af",fontSize:13}}>S$</span>
                          <input type="number" min="0" step="0.01" placeholder="0.00"
                            style={{paddingLeft:28}}
                            value={nf.amount||""}
                            onChange={e => setNF(cls.id,"amount",e.target.value)}
                          />
                        </div>
                        <button className="fm-btn fm-btn-primary" style={{padding:"7px 14px",fontSize:13}} onClick={() => addFeeSchedule(cls.id)}>Save</button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
      }
    </div>
  );
}

// ── Generate Tab ──────────────────────────────────────────
function GenerateTab({ showToast, onGenerated }) {
  const [month,        setMonth]        = useState(new Date().toISOString().slice(0,7));
  const [feeTypes,     setFeeTypes]     = useState(["monthly"]);
  const [materials,    setMaterials]    = useState(false);
  const [override,     setOverride]     = useState(true);
  const [loading,      setLoading]      = useState(false);
  const [result,       setResult]       = useState(null);
  const [studentSearch,setStudentSearch]= useState("");
  const [studentOpts,  setStudentOpts]  = useState([]);
  const [selectedStus, setSelectedStus] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);

  const searchStudents = async (q) => {
    setStudentSearch(q);
    if (q.length < 2) { setStudentOpts([]); setShowDropdown(false); return; }
    try {
      const res = await axios.get(`${API}/students/`, getHeaders());
      const filtered = res.data.filter(s =>
        (s.user.full_name||"").toLowerCase().includes(q.toLowerCase()) ||
        (s.admission_no||"").toLowerCase().includes(q.toLowerCase())
      ).filter(s => !selectedStus.find(x => x.id === s.id));
      setStudentOpts(filtered.slice(0,6));
      setShowDropdown(true);
    } catch {}
  };

  const selectStudent = (s) => {
    setSelectedStus(prev => [...prev, s]);
    setStudentSearch(""); setStudentOpts([]); setShowDropdown(false);
  };

  const removeStudent = (id) => setSelectedStus(prev => prev.filter(s => s.id !== id));

  const toggleFeeType = (t) =>
    setFeeTypes(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);

  const generate = async () => {
    setLoading(true); setResult(null);
    try {
      const res = await axios.post(`${API}/invoices/generate`, {
        month,
        fee_types: feeTypes,
        include_materials: feeTypes.includes("materials"), // ← auto-set from checkbox
        override,
        student_ids: selectedStus.length > 0 ? selectedStus.map(s => s.id) : null,
      }, getHeaders());
      setResult(res.data);
      const total = res.data.generated + res.data.overridden;
      showToast(`${total} invoice${total !== 1 ? "s" : ""} generated`);
      onGenerated();
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to generate");
    } finally { setLoading(false); }
  };

  return (
    <div className="fm-card">
      <div className="fm-card-title">Generate Monthly Invoices</div>

      <div className="fm-info-box">
        <strong>How it works:</strong> Loops all active enrollments, finds fee schedules on each class,
        applies multi-subject discounts (2nd subject 10% off, 3rd+ 15% off), and creates one invoice per student.
        Leave student filter empty to generate for all students.
      </div>

      <div style={{display:"grid",gridTemplateColumns:"160px 1fr",gap:14,marginBottom:16}}>
        <div className="fm-field">
          <label>Billing Month</label>
          <input type="month" value={month} onChange={e => setMonth(e.target.value)} />
        </div>
        <div className="fm-field">
          <label>Fee Types to Include</label>
          <div style={{display:"flex",gap:14,flexWrap:"wrap",paddingTop:6}}>
            {FEE_TYPES.map(t => (
              <label key={t.value} style={{display:"flex",alignItems:"center",gap:6,fontSize:14,cursor:"pointer",color:"#374151"}}>
                <input type="checkbox" checked={feeTypes.includes(t.value)} onChange={() => toggleFeeType(t.value)} style={{width:15,height:15}} />
                {t.icon} {t.label}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Per-student filter */}
      <div className="fm-field" style={{marginBottom:14}}>
        <label>Generate for specific students (leave empty for all)</label>
        <div className="fm-student-search">
          <input
            className="fm-student-search-input"
            placeholder="Search by name or admission number…"
            value={studentSearch}
            onChange={e => searchStudents(e.target.value)}
            onFocus={() => studentOpts.length > 0 && setShowDropdown(true)}
          />
          {showDropdown && studentOpts.length > 0 && (
            <div className="fm-student-dropdown">
              {studentOpts.map(s => (
                <div key={s.id} className="fm-student-option" onClick={() => selectStudent(s)}>
                  <span style={{fontWeight:500}}>{s.user.full_name}</span>
                  <span style={{fontFamily:"monospace",fontSize:12,color:"#9ca3af"}}>{s.admission_no} · {s.level}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        {selectedStus.length > 0 && (
          <div className="fm-selected-students">
            {selectedStus.map(s => (
              <span key={s.id} className="fm-student-tag">
                {s.user.full_name}
                <button onClick={() => removeStudent(s.id)}>✕</button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Options */}
      <div style={{display:"flex",gap:20,marginBottom:20}}>
        <label style={{display:"flex",alignItems:"center",gap:7,fontSize:14,color:"#374151",cursor:"pointer"}}>
          <input type="checkbox" checked={override} onChange={e => setOverride(e.target.checked)} style={{width:15,height:15}} />
          Override existing invoices for this month
        </label>
      </div>

      <button className="fm-btn fm-btn-primary" onClick={generate} disabled={loading}>
        {loading ? "Generating…" : `Generate Invoices for ${month}`}
      </button>

      {result && (
        <div style={{marginTop:16}}>
          <div style={{fontSize:13,color:"#6b7280",marginBottom:8}}>
            ✅ <strong>{result.generated}</strong> new · 🔄 <strong>{result.overridden}</strong> overridden · ⏭ <strong>{result.skipped}</strong> skipped
          </div>
          {result.records.length > 0 && (
            <div className="fm-gen-result">
              {result.records.map((r, i) => (
                <div key={i} className="fm-gen-row">
                  <span>{r.student_name} <span style={{color:"#9ca3af",fontSize:12}}>({r.level} · {r.subjects} subject{r.subjects!==1?"s":""})</span></span>
                  <span style={{fontFamily:"monospace",fontWeight:600,color:"#111827"}}>S${r.total.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
          {result.skipped_details?.length > 0 && (
            <div style={{marginTop:8}}>
              {result.skipped_details.map((r,i) => (
                <div key={i} style={{fontSize:12,color:"#9ca3af",padding:"2px 0"}}>{r.student_name} — {r.reason}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Invoice Modal ─────────────────────────────────────────
function InvoiceModal({ invoice, onClose, onRefresh, showToast }) {
  const togglePaid = async () => {
    const ep = invoice.paid ? "unpay" : "pay";
    try {
      await axios.patch(`${API}/invoices/${invoice.id}/${ep}`, {}, getHeaders());
      showToast(invoice.paid ? "Marked as unpaid" : "Marked as paid");
      onRefresh(); onClose();
    } catch { showToast("Failed to update"); }
  };

  const downloadPdf = () => {
    window.open(`${API}/invoices/${invoice.id}/pdf?token=${localStorage.getItem("token")}`, "_blank");
  };

  // Workaround: PDF needs auth header, use fetch + blob
  const downloadPdfBlob = async () => {
    try {
      const res = await fetch(`${API}/invoices/${invoice.id}/pdf`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      if (!res.ok) throw new Error("Failed");
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = `Invoice_${invoice.id}_${invoice.month}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("PDF downloaded");
    } catch { showToast("Failed to download PDF"); }
  };

  return (
    <div className="fm-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="fm-modal">
        <div className="fm-modal-header">
          <div>
            <div className="fm-modal-title">Invoice #{invoice.id}</div>
            <div style={{fontSize:13,color:"#374151",marginTop:4,fontWeight:500}}>
              {invoice.student_name || `Student #${invoice.student_id}`}
              {invoice.admission_no && <span style={{color:"#9ca3af",marginLeft:8,fontFamily:"monospace",fontSize:12}}>{invoice.admission_no}</span>}
            </div>
            <div style={{fontSize:12,color:"#9ca3af",marginTop:2}}>{invoice.month}</div>
          </div>
          <button className="fm-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="fm-modal-body">
          <div className="fm-section-label">Line Items</div>
          {invoice.items?.map((item, i) => (
            <div key={i} className="fm-line-item">
              <div className="fm-line-desc">
                {item.description || item.fee_type}
                {item.discount_pct > 0 && (
                  <span style={{fontSize:11,color:"#10b981",marginLeft:8,background:"#f0fdf4",padding:"1px 6px",borderRadius:4}}>
                    {item.discount_pct}% off
                  </span>
                )}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:4,flexShrink:0}}>
                {item.discount_pct > 0 && <span className="fm-line-orig">S${item.amount}</span>}
                <span className="fm-line-final">S${item.final_amount.toLocaleString()}</span>
              </div>
            </div>
          ))}

          <div className="fm-total-row">
            <span className="fm-total-label">Total Due</span>
            <span className="fm-total-amount">S${invoice.total.toLocaleString()}</span>
          </div>

          <div style={{marginTop:16,display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}>
            <span className={`fm-badge ${invoice.paid?"fm-paid":"fm-unpaid"}`} style={{fontSize:13,padding:"5px 14px"}}>
              {invoice.paid ? `Paid ${invoice.paid_on ? new Date(invoice.paid_on).toLocaleDateString("en-SG") : ""}` : "Payment Pending"}
            </span>
            <div style={{display:"flex",gap:8}}>
              <button className="fm-btn-pdf" onClick={downloadPdfBlob}>⬇ Download PDF</button>
              <button className={invoice.paid?"fm-btn-ghost":"fm-btn-success"} onClick={togglePaid}>
                {invoice.paid ? "Mark as Unpaid" : "Mark as Paid"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Invoices Tab ──────────────────────────────────────────
function InvoicesTab({ invoices, onRefresh, showToast }) {
  const [search,   setSearch]   = useState("");
  const [filter,   setFilter]   = useState("all");
  const [month,    setMonth]    = useState("");
  const [selected, setSelected] = useState(null);

  const months = [...new Set(invoices.map(i => i.month).filter(Boolean))].sort().reverse();

  const filtered = invoices.filter(inv => {
    const q = search.toLowerCase();
    const matchSearch = !q ||
      (inv.student_name||"").toLowerCase().includes(q) ||
      (inv.admission_no||"").toLowerCase().includes(q) ||
      String(inv.student_id).includes(q);
    const matchFilter = filter === "all" || (filter === "paid" ? inv.paid : !inv.paid);
    const matchMonth  = !month || inv.month === month;
    return matchSearch && matchFilter && matchMonth;
  });

  const totalCollected   = invoices.filter(i=>i.paid).reduce((s,i)=>s+i.total,0);
  const totalOutstanding = invoices.filter(i=>!i.paid).reduce((s,i)=>s+i.total,0);

  return (
    <div>
      <div className="fm-stats">
        <div className="fm-stat"><div className="fm-stat-val">S${totalCollected.toLocaleString()}</div><div className="fm-stat-lbl">Collected</div></div>
        <div className="fm-stat"><div className="fm-stat-val" style={{color:"#f59e0b"}}>S${totalOutstanding.toLocaleString()}</div><div className="fm-stat-lbl">Outstanding</div></div>
        <div className="fm-stat"><div className="fm-stat-val">{invoices.filter(i=>i.paid).length}</div><div className="fm-stat-lbl">Paid</div></div>
        <div className="fm-stat"><div className="fm-stat-val">{invoices.filter(i=>!i.paid).length}</div><div className="fm-stat-lbl">Unpaid</div></div>
      </div>

      <div className="fm-card">
        <div className="fm-toolbar">
          <input className="fm-search" placeholder="🔍 Search by name or admission no…" value={search} onChange={e=>setSearch(e.target.value)} />
          <select className="fm-month-sel" value={month} onChange={e=>setMonth(e.target.value)}>
            <option value="">All months</option>
            {months.map(m=><option key={m} value={m}>{m}</option>)}
          </select>
          {["all","paid","unpaid"].map(f=>(
            <button key={f} className={`fm-filter-btn ${filter===f?"active":""}`} onClick={()=>setFilter(f)}>
              {f.charAt(0).toUpperCase()+f.slice(1)} ({f==="all"?invoices.length:invoices.filter(i=>f==="paid"?i.paid:!i.paid).length})
            </button>
          ))}
        </div>

        {filtered.length === 0
          ? <div className="fm-empty">No invoices found.</div>
          : <table className="fm-table">
              <thead>
                <tr><th>Invoice</th><th>Student</th><th>Month</th><th>Items</th><th>Total</th><th>Status</th><th>Paid On</th></tr>
              </thead>
              <tbody>
                {filtered.map(inv => (
                  <tr key={inv.id} style={{cursor:"pointer"}} onClick={()=>setSelected(inv)}>
                    <td><span className="fm-mono">#{inv.id}</span></td>
                    <td>
                      <div style={{fontWeight:500,color:"#111827"}}>{inv.student_name||`Student #${inv.student_id}`}</div>
                      {inv.admission_no && <div className="fm-mono" style={{fontSize:12}}>{inv.admission_no}</div>}
                    </td>
                    <td><span className="fm-mono">{inv.month}</span></td>
                    <td style={{color:"#9ca3af",fontSize:13}}>{inv.items?.length||0} item{inv.items?.length!==1?"s":""}</td>
                    <td><span className="fm-amount">S${inv.total.toLocaleString()}</span></td>
                    <td><span className={`fm-badge ${inv.paid?"fm-paid":"fm-unpaid"}`}>{inv.paid?"Paid":"Pending"}</span></td>
                    <td style={{fontSize:12,color:"#9ca3af"}}>{inv.paid_on?new Date(inv.paid_on).toLocaleDateString("en-SG"):"—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
        }
      </div>

      {selected && (
        <InvoiceModal invoice={selected} onClose={()=>setSelected(null)} onRefresh={onRefresh} showToast={showToast} />
      )}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────
export default function FeeManagementPage() {
  const [tab,      setTab]      = useState("schedules");
  const [invoices, setInvoices] = useState([]);
  const [toast,    setToast]    = useState("");

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 2500); };
  const fetchInvoices = () =>
    axios.get(`${API}/invoices/`, getHeaders()).then(r => setInvoices(r.data)).catch(()=>{});

  useEffect(() => { fetchInvoices(); }, []);

  const TABS = [
    { key:"schedules", label:"Fee Schedules" },
    { key:"generate",  label:"Generate Invoices" },
    { key:"invoices",  label:`Invoices (${invoices.length})` },
  ];

  return (
    <>
      <style>{styles}</style>
      <div className="fm-page">
        <div className="fm-header">
          <h2>Fee Management</h2>
          <p>Configure fee schedules per class, generate monthly invoices and track payments.</p>
        </div>
        <div className="fm-tabs">
          {TABS.map(t=>(
            <button key={t.key} className={`fm-tab ${tab===t.key?"active":""}`} onClick={()=>setTab(t.key)}>{t.label}</button>
          ))}
        </div>
        {tab==="schedules" && <FeeSchedulesTab showToast={showToast} />}
        {tab==="generate"  && <GenerateTab showToast={showToast} onGenerated={fetchInvoices} />}
        {tab==="invoices"  && <InvoicesTab invoices={invoices} onRefresh={fetchInvoices} showToast={showToast} />}
      </div>
      {toast && <div className="fm-toast">{toast}</div>}
    </>
  );
}