import React, { useState, useEffect, useRef } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const LEVELS = [
  "Primary 1","Primary 2","Primary 3","Primary 4","Primary 5","Primary 6",
  "Secondary 1","Secondary 2","Secondary 3","Secondary 4","Secondary 5",
  "JC1","JC2","Other"
];
const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');
  .wiz-page { font-family:'DM Sans',sans-serif; max-width:860px; margin:40px auto; padding:0 24px; }
  .wiz-header { margin-bottom:28px; }
  .wiz-header h2 { font-size:26px; font-weight:600; color:#111827; margin:0 0 4px; letter-spacing:-0.4px; }
  .wiz-header p { font-size:14px; color:#9ca3af; margin:0; }
  .wiz-tabs { display:flex; gap:0; margin-bottom:28px; border-bottom:2px solid #e5e7eb; }
  .wiz-tab { padding:12px 24px; font-size:14px; font-weight:500; color:#9ca3af; cursor:pointer; border:none; background:none; font-family:'DM Sans',sans-serif; border-bottom:2px solid transparent; margin-bottom:-2px; transition:color 0.15s; }
  .wiz-tab.active { color:#111827; border-bottom-color:#3b82f6; }
  .wiz-tab:hover { color:#374151; }
  .wiz-card { background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:24px; margin-bottom:20px; box-shadow:0 1px 4px rgba(0,0,0,0.05); }
  .wiz-card-title { font-size:13px; font-weight:600; color:#374151; text-transform:uppercase; letter-spacing:0.08em; margin:0 0 18px; }
  .wiz-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
  .wiz-full { grid-column:span 2; }
  .wiz-field { display:flex; flex-direction:column; gap:5px; }
  .wiz-field label { font-size:12px; font-weight:500; color:#6b7280; }
  .wiz-field input, .wiz-field select, .wiz-field textarea { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; transition:border-color 0.15s; width:100%; box-sizing:border-box; }
  .wiz-field input:focus, .wiz-field select:focus, .wiz-field textarea:focus { border-color:#3b82f6; background:#fff; }
  .wiz-field textarea { resize:vertical; min-height:72px; }
  .wiz-check { display:flex; align-items:center; gap:8px; font-size:14px; color:#374151; cursor:pointer; }
  .wiz-check input[type=checkbox] { width:16px; height:16px; cursor:pointer; }
  .wiz-btn { font-family:'DM Sans',sans-serif; font-size:14px; font-weight:500; padding:9px 20px; border-radius:10px; border:none; cursor:pointer; transition:opacity 0.15s,transform 0.1s; }
  .wiz-btn:active { transform:scale(0.97); }
  .wiz-btn-primary { background:#111827; color:#fff; }
  .wiz-btn-primary:hover { opacity:0.85; }
  .wiz-btn-secondary { background:#f3f4f6; color:#374151; }
  .wiz-btn-secondary:hover { background:#e5e7eb; }
  .wiz-btn-danger { background:#fef2f2; color:#ef4444; border:1px solid #fecaca; }
  .wiz-btn-row { display:flex; gap:10px; margin-top:16px; }

  /* Schedule slots */
  .wiz-schedule-list { display:flex; flex-direction:column; gap:8px; margin-bottom:12px; }
  .wiz-slot { display:grid; grid-template-columns:140px 100px 100px 36px; gap:8px; align-items:center; background:#f9fafb; border:1px solid #e5e7eb; border-radius:10px; padding:10px 12px; }
  .wiz-slot select, .wiz-slot input { font-family:'DM Sans',sans-serif; font-size:13px; padding:6px 8px; border:1px solid #e5e7eb; border-radius:8px; outline:none; background:#fff; width:100%; box-sizing:border-box; }
  .wiz-slot-remove { background:none; border:none; cursor:pointer; font-size:16px; color:#9ca3af; padding:0; transition:color 0.15s; }
  .wiz-slot-remove:hover { color:#ef4444; }
  .wiz-add-slot { font-size:13px; font-weight:500; color:#3b82f6; background:none; border:1px dashed #bfdbfe; border-radius:8px; padding:7px 14px; cursor:pointer; transition:background 0.15s; }
  .wiz-add-slot:hover { background:#eff6ff; }
  .wiz-slot-header { display:grid; grid-template-columns:140px 100px 100px 36px; gap:8px; padding:0 12px; margin-bottom:4px; }
  .wiz-slot-header span { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.06em; }

  /* Upload */
  .wiz-upload { border:2px dashed #e5e7eb; border-radius:12px; padding:32px; text-align:center; cursor:pointer; transition:border-color 0.15s,background 0.15s; }
  .wiz-upload:hover, .wiz-upload.drag { border-color:#3b82f6; background:#eff6ff; }
  .wiz-upload-icon { font-size:32px; margin-bottom:8px; }
  .wiz-upload-text { font-size:14px; color:#6b7280; }
  .wiz-upload-text strong { color:#3b82f6; }
  .wiz-upload input { display:none; }
  .wiz-result { margin-top:16px; }
  .wiz-result-row { display:flex; align-items:center; gap:10px; padding:8px 12px; border-radius:8px; font-size:13px; margin-bottom:4px; }
  .wiz-result-ok { background:#f0fdf4; color:#15803d; }
  .wiz-result-err { background:#fef2f2; color:#dc2626; }
  .wiz-invite-banner { background:#eff6ff; border:1px solid #bfdbfe; border-radius:10px; padding:12px 16px; font-size:13px; color:#1d4ed8; margin-top:12px; display:flex; align-items:center; justify-content:space-between; gap:12px; }
  .wiz-invite-url { font-family:'DM Mono',monospace; font-size:12px; word-break:break-all; }
  .wiz-copy-btn { background:#1d4ed8; color:#fff; border:none; border-radius:8px; padding:5px 12px; font-size:12px; cursor:pointer; white-space:nowrap; }
  .wiz-error { background:#fef2f2; border:1px solid #fecaca; color:#dc2626; font-size:13px; padding:10px 14px; border-radius:8px; margin-bottom:14px; }
  .wiz-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff; padding:10px 18px; border-radius:10px; font-size:13px; font-weight:500; z-index:999; animation:slideUp 0.2s ease; }
  @keyframes slideUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
  .wiz-template { font-size:12px; color:#3b82f6; cursor:pointer; text-decoration:underline; }

  /* Subject chip selector */
  .wiz-subject-select { display:flex; flex-wrap:wrap; gap:8px; padding:10px; border:1px solid #e5e7eb; border-radius:10px; background:#f9fafb; min-height:46px; }
  .wiz-subject-chip { font-size:12px; font-weight:500; padding:4px 12px; border-radius:20px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; color:#6b7280; transition:all 0.15s; font-family:'DM Sans',sans-serif; }
  .wiz-subject-chip:hover { border-color:#d1d5db; background:#f3f4f6; }
  .wiz-subject-chip.selected { background:#111827; color:#fff; border-color:#111827; }
  .wiz-subject-loading { font-size:13px; color:#9ca3af; padding:8px 4px; }
`;

function downloadTemplate(type) {
  const templates = {
    student: "full_name,email,level,date_of_birth,nric,phone,address\nJohn Tan,john@example.com,Secondary 3,2010-05-12,S1234567A,91234567,123 Orchard Rd",
    tutor:   "full_name,email,phone,nric,qualifications,subjects\nMs Lim,lim@example.com,91234567,S9876543B,B.Sc Mathematics,Mathematics",
    class:   "subject,level,tutor_email,room_name,day_of_week,start_time,end_time,max_students\nMathematics,Secondary 3,lim@example.com,A1,Monday,09:00,11:00,12",
  };
  const blob = new Blob([templates[type]], { type:"text/csv" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url; a.download = `${type}_template.csv`; a.click();
}

function UploadZone({ onFile, label }) {
  const [drag, setDrag] = useState(false);
  const ref = useRef();
  return (
    <div
      className={`wiz-upload ${drag ? "drag" : ""}`}
      onDragOver={e => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if(f) onFile(f); }}
      onClick={() => ref.current.click()}
    >
      <div className="wiz-upload-icon">📂</div>
      <div className="wiz-upload-text">Drop CSV here or <strong>browse</strong><br/><span style={{fontSize:12}}>{label}</span></div>
      <input ref={ref} type="file" accept=".csv" onChange={e => onFile(e.target.files[0])} />
    </div>
  );
}

// ── Schedule slots editor ─────────────────────────────────
function ScheduleEditor({ slots, setSlots }) {
  const addSlot = () => setSlots([...slots, { day_of_week:"Monday", start_time:"09:00", end_time:"11:00" }]);
  const removeSlot = (i) => setSlots(slots.filter((_, idx) => idx !== i));
  const updateSlot = (i, key, val) => setSlots(slots.map((s, idx) => idx === i ? {...s, [key]: val} : s));

  return (
    <div>
      {slots.length > 0 && (
        <>
          <div className="wiz-slot-header">
            <span>Day</span><span>Start</span><span>End</span><span></span>
          </div>
          <div className="wiz-schedule-list">
            {slots.map((slot, i) => (
              <div key={i} className="wiz-slot">
                <select value={slot.day_of_week} onChange={e => updateSlot(i, "day_of_week", e.target.value)}>
                  {DAYS.map(d => <option key={d}>{d}</option>)}
                </select>
                <input type="time" value={slot.start_time} onChange={e => updateSlot(i, "start_time", e.target.value)} />
                <input type="time" value={slot.end_time} onChange={e => updateSlot(i, "end_time", e.target.value)} />
                <button className="wiz-slot-remove" onClick={() => removeSlot(i)}>✕</button>
              </div>
            ))}
          </div>
        </>
      )}
      <button className="wiz-add-slot" onClick={addSlot}>+ Add Schedule Slot</button>
    </div>
  );
}

// ── Step 1: Students ──────────────────────────────────────
function StudentStep({ showToast }) {
  const [form, setForm] = useState({
    full_name:"", email:"", level:"", date_of_birth:"",
    nric:"", phone:"", address:"", send_parent_invite:false
  });
  const [error,      setError]      = useState("");
  const [inviteUrl,  setInviteUrl]  = useState("");
  const [bulkResult, setBulkResult] = useState(null);
  const set = (k,v) => setForm(f => ({...f, [k]:v}));

  const handleCreate = async () => {
    setError(""); setInviteUrl("");
    if (!form.full_name || !form.email || !form.level) { setError("Full Name, Email and Level are required."); return; }
    try {
      const payload = { ...form, password: Math.random().toString(36).slice(-8), role:"student" };
      const res = await axios.post(`${API}/students/`, payload, getHeaders());
      showToast(`Student ${form.full_name} created — ${res.data.admission_no}`);
      if (form.send_parent_invite) {
        const inv = await axios.post(`${API}/students/${res.data.id}/invite-parent`, {}, getHeaders());
        setInviteUrl(inv.data.invite_url);
      }
      setForm({ full_name:"", email:"", level:"", date_of_birth:"", nric:"", phone:"", address:"", send_parent_invite:false });
    } catch (err) { setError(err.response?.data?.detail || "Failed to create student"); }
  };

  const handleBulk = async (file) => {
    setBulkResult(null);
    const fd = new FormData(); fd.append("file", file);
    try {
      const res = await axios.post(`${API}/students/bulk`, fd, {
        headers: { ...getHeaders().headers, "Content-Type":"multipart/form-data" }
      });
      setBulkResult(res.data);
      showToast(`Bulk import: ${res.data.created} created, ${res.data.errors} errors`);
    } catch { setError("Bulk upload failed"); }
  };

  return (
    <div>
      <div className="wiz-card">
        <p className="wiz-card-title">Add Single Student</p>
        {error && <div className="wiz-error">⚠ {error}</div>}
        <div className="wiz-grid">
          <div className="wiz-field"><label>Full Name *</label><input placeholder="e.g. Tan Wei Ming" value={form.full_name} onChange={e => set("full_name", e.target.value)} /></div>
          <div className="wiz-field"><label>Email *</label><input type="email" placeholder="student@email.com" value={form.email} onChange={e => set("email", e.target.value)} /></div>
          <div className="wiz-field"><label>Level *</label>
            <select value={form.level} onChange={e => set("level", e.target.value)}>
              <option value="">Select level...</option>
              {LEVELS.map(l => <option key={l}>{l}</option>)}
            </select>
          </div>
          <div className="wiz-field"><label>Date of Birth</label><input type="date" value={form.date_of_birth} onChange={e => set("date_of_birth", e.target.value)} /></div>
          <div className="wiz-field"><label>NRIC / FIN</label><input placeholder="e.g. T1234567A" value={form.nric} onChange={e => set("nric", e.target.value)} /></div>
          <div className="wiz-field"><label>Phone</label><input placeholder="e.g. 9123 4567" value={form.phone} onChange={e => set("phone", e.target.value)} /></div>
          <div className="wiz-field wiz-full"><label>Address</label><input placeholder="e.g. Blk 123 Jurong West St 12" value={form.address} onChange={e => set("address", e.target.value)} /></div>
          <div className="wiz-full">
            <label className="wiz-check">
              <input type="checkbox" checked={form.send_parent_invite} onChange={e => set("send_parent_invite", e.target.checked)} />
              Generate parent invite link after creation
            </label>
          </div>
        </div>
        <div className="wiz-btn-row">
          <button className="wiz-btn wiz-btn-primary" onClick={handleCreate}>+ Create Student</button>
        </div>
        {inviteUrl && (
          <div className="wiz-invite-banner">
            <div><strong>Parent invite link:</strong><br/><span className="wiz-invite-url">{inviteUrl}</span></div>
            <button className="wiz-copy-btn" onClick={() => { navigator.clipboard.writeText(inviteUrl); showToast("Link copied!"); }}>Copy</button>
          </div>
        )}
      </div>

      <div className="wiz-card">
        <p className="wiz-card-title" style={{marginBottom:6}}>Bulk Import via CSV</p>
        <span className="wiz-template" onClick={() => downloadTemplate("student")}>Download template</span>
        <div style={{marginTop:12}}><UploadZone onFile={handleBulk} label="Required: full_name, email, level" /></div>
        {bulkResult && (
          <div className="wiz-result">
            {bulkResult.records?.map((r,i) => <div key={i} className="wiz-result-row wiz-result-ok">✓ Row {r.row}: {r.name} — {r.admission_no} — pw: <strong>{r.temp_password}</strong></div>)}
            {bulkResult.error_details?.map((r,i) => <div key={i} className="wiz-result-row wiz-result-err">✗ Row {r.row}: {r.error}</div>)}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Step 2: Tutors ────────────────────────────────────────
function TutorStep({ showToast }) {
  const [form,       setForm]       = useState({ full_name:"", email:"", phone:"", nric:"", qualifications:"" });
  const [subjectIds, setSubjectIds] = useState([]);   // selected subject IDs
  const [subjects,   setSubjects]   = useState([]);   // all subjects from API
  const [error,      setError]      = useState("");
  const [bulkResult, setBulkResult] = useState(null);
  const set = (k,v) => setForm(f => ({...f,[k]:v}));

  useEffect(() => {
    axios.get(`${API}/subjects/`, getHeaders())
      .then(r => setSubjects(r.data.filter(s => s.is_active)))
      .catch(() => {});
  }, []);

  const toggleSubject = (id) => setSubjectIds(prev =>
    prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
  );

  const handleCreate = async () => {
    setError("");
    if (!form.full_name || !form.email) { setError("Full Name and Email are required."); return; }
    try {
      const payload = {
        ...form,
        password: Math.random().toString(36).slice(-8),
        role: "tutor",
        subject_ids: subjectIds,
      };
      const res = await axios.post(`${API}/tutors/`, payload, getHeaders());
      showToast(`Tutor ${form.full_name} created — ${res.data.admission_no}`);
      setForm({ full_name:"", email:"", phone:"", nric:"", qualifications:"" });
      setSubjectIds([]);
    } catch (err) { setError(err.response?.data?.detail || "Failed to create tutor"); }
  };

  const handleBulk = async (file) => {
    setBulkResult(null);
    const fd = new FormData(); fd.append("file", file);
    try {
      const res = await axios.post(`${API}/tutors/bulk`, fd, {
        headers: { ...getHeaders().headers, "Content-Type":"multipart/form-data" }
      });
      setBulkResult(res.data);
      showToast(`Bulk import: ${res.data.created} created, ${res.data.errors} errors`);
    } catch { setError("Bulk upload failed"); }
  };

  return (
    <div>
      <div className="wiz-card">
        <p className="wiz-card-title">Add Single Tutor</p>
        {error && <div className="wiz-error">⚠ {error}</div>}
        <div className="wiz-grid">
          <div className="wiz-field"><label>Full Name *</label><input placeholder="e.g. Ms Lim Wei" value={form.full_name} onChange={e => set("full_name",e.target.value)} /></div>
          <div className="wiz-field"><label>Email *</label><input type="email" placeholder="tutor@email.com" value={form.email} onChange={e => set("email",e.target.value)} /></div>
          <div className="wiz-field"><label>Phone</label><input placeholder="e.g. 9123 4567" value={form.phone} onChange={e => set("phone",e.target.value)} /></div>
          <div className="wiz-field"><label>NRIC / FIN</label><input placeholder="e.g. S9876543B" value={form.nric} onChange={e => set("nric",e.target.value)} /></div>
          <div className="wiz-field wiz-full">
            <label>Subjects</label>
            {subjects.length === 0
              ? <div className="wiz-subject-loading">Loading subjects…</div>
              : <div className="wiz-subject-select">
                  {subjects.map(s => (
                    <button
                      key={s.id}
                      type="button"
                      className={`wiz-subject-chip ${subjectIds.includes(s.id) ? "selected" : ""}`}
                      onClick={() => toggleSubject(s.id)}
                    >{s.name}</button>
                  ))}
                </div>
            }
          </div>
          <div className="wiz-field wiz-full"><label>Qualifications</label><textarea placeholder="e.g. B.Sc Mathematics, NUS" value={form.qualifications} onChange={e => set("qualifications",e.target.value)} /></div>
        </div>
        <div className="wiz-btn-row">
          <button className="wiz-btn wiz-btn-primary" onClick={handleCreate}>+ Create Tutor</button>
        </div>
      </div>

      <div className="wiz-card">
        <p className="wiz-card-title" style={{marginBottom:6}}>Bulk Import via CSV</p>
        <span className="wiz-template" onClick={() => downloadTemplate("tutor")}>Download template</span>
        <div style={{marginTop:12}}><UploadZone onFile={handleBulk} label="Required: full_name, email" /></div>
        {bulkResult && (
          <div className="wiz-result">
            {bulkResult.records?.map((r,i) => <div key={i} className="wiz-result-row wiz-result-ok">✓ Row {r.row}: {r.name} — {r.admission_no} — pw: <strong>{r.temp_password}</strong></div>)}
            {bulkResult.error_details?.map((r,i) => <div key={i} className="wiz-result-row wiz-result-err">✗ Row {r.row}: {r.error}</div>)}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Step 3: Classes ───────────────────────────────────────
function ClassStep({ showToast }) {
  const [tutors,     setTutors]     = useState([]);
  const [rooms,      setRooms]      = useState([]);
  const [subjects,   setSubjects]   = useState([]);
  const [slots,      setSlots]      = useState([{ day_of_week:"Monday", start_time:"09:00", end_time:"11:00" }]);
  const [form, setForm] = useState({ subject:"", level:"", tutor_id:"", room_id:"", max_students:15 });
  const [error,      setError]      = useState("");
  const [bulkResult, setBulkResult] = useState(null);
  const set = (k,v) => setForm(f => ({...f,[k]:v}));

  useEffect(() => {
    axios.get(`${API}/tutors/`,   getHeaders()).then(r => setTutors(r.data)).catch(() => {});
    axios.get(`${API}/rooms/`,    getHeaders()).then(r => setRooms(r.data)).catch(() => {});
    axios.get(`${API}/subjects/`, getHeaders()).then(r => setSubjects(r.data.filter(s => s.is_active))).catch(() => {});
  }, []);

  const handleCreate = async () => {
    setError("");
    if (!form.subject || !form.level || !form.tutor_id) { setError("Subject, Level and Tutor are required."); return; }
    if (slots.length === 0) { setError("Add at least one schedule slot."); return; }
    try {
      const payload = {
        subject: form.subject, level: form.level,
        tutor_id: parseInt(form.tutor_id),
        room_id: form.room_id ? parseInt(form.room_id) : null,
        max_students: parseInt(form.max_students),
        schedules: slots
      };
      await axios.post(`${API}/classes/`, payload, getHeaders());
      showToast(`Class "${form.subject} (${form.level})" created`);
      setForm({ subject:"", level:"", tutor_id:"", room_id:"", max_students:15 });
      setSlots([{ day_of_week:"Monday", start_time:"09:00", end_time:"11:00" }]);
    } catch (err) { setError(err.response?.data?.detail || "Failed to create class"); }
  };

  const handleBulk = async (file) => {
    setBulkResult(null);
    const fd = new FormData(); fd.append("file", file);
    try {
      const res = await axios.post(`${API}/classes/bulk`, fd, {
        headers: { ...getHeaders().headers, "Content-Type":"multipart/form-data" }
      });
      setBulkResult(res.data);
      showToast(`Bulk import: ${res.data.created} created, ${res.data.errors} errors`);
    } catch { setError("Bulk upload failed"); }
  };

  return (
    <div>
      <div className="wiz-card">
        <p className="wiz-card-title">Add Single Class</p>
        {error && <div className="wiz-error">⚠ {error}</div>}
        <div className="wiz-grid">
          <div className="wiz-field">
            <label>Subject *</label>
            {subjects.length === 0
              ? <input placeholder="e.g. Mathematics" value={form.subject} onChange={e => set("subject",e.target.value)} />
              : <select value={form.subject} onChange={e => set("subject",e.target.value)}>
                  <option value="">Select subject...</option>
                  {subjects.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                </select>
            }
          </div>
          <div className="wiz-field"><label>Level *</label>
            <select value={form.level} onChange={e => set("level",e.target.value)}>
              <option value="">Select level...</option>
              {LEVELS.map(l => <option key={l}>{l}</option>)}
            </select>
          </div>
          <div className="wiz-field"><label>Tutor *</label>
            <select value={form.tutor_id} onChange={e => set("tutor_id",e.target.value)}>
              <option value="">Select tutor...</option>
              {tutors.map(t => <option key={t.id} value={t.id}>{t.user?.full_name}</option>)}
            </select>
          </div>
          <div className="wiz-field"><label>Room</label>
            <select value={form.room_id} onChange={e => set("room_id",e.target.value)}>
              <option value="">No room assigned</option>
              {rooms.map(r => <option key={r.id} value={r.id}>{r.name} (cap: {r.capacity})</option>)}
            </select>
          </div>
          <div className="wiz-field"><label>Max Students</label><input type="number" min="1" max="50" value={form.max_students} onChange={e => set("max_students",e.target.value)} /></div>
        </div>

        <div style={{marginTop:16}}>
          <p style={{fontSize:13,fontWeight:600,color:"#374151",textTransform:"uppercase",letterSpacing:"0.08em",margin:"0 0 10px"}}>Schedule Slots</p>
          <ScheduleEditor slots={slots} setSlots={setSlots} />
        </div>

        <div className="wiz-btn-row">
          <button className="wiz-btn wiz-btn-primary" onClick={handleCreate}>+ Create Class</button>
        </div>
      </div>

      <div className="wiz-card">
        <p className="wiz-card-title" style={{marginBottom:6}}>Bulk Import via CSV</p>
        <span className="wiz-template" onClick={() => downloadTemplate("class")}>Download template</span>
        <div style={{marginTop:12}}><UploadZone onFile={handleBulk} label="Required: subject, level, tutor_email, day_of_week, start_time, end_time" /></div>
        {bulkResult && (
          <div className="wiz-result">
            {bulkResult.records?.map((r,i) => <div key={i} className="wiz-result-row wiz-result-ok">✓ Row {r.row}: {r.subject}</div>)}
            {bulkResult.error_details?.map((r,i) => <div key={i} className="wiz-result-row wiz-result-err">✗ Row {r.row}: {r.error}</div>)}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main wizard ───────────────────────────────────────────
const TABS = [
  { key:"student", label:"Students" },
  { key:"tutor",   label:"Tutors"   },
  { key:"class",   label:"Classes"  },
];

export default function RegistrationWizard() {
  const [tab,   setTab]   = useState("student");
  const [toast, setToast] = useState("");
  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 3000); };

  return (
    <>
      <style>{styles}</style>
      <div className="wiz-page">
        <div className="wiz-header">
          <h2>Registration</h2>
          <p>Add students, tutors and classes individually or via bulk CSV upload.</p>
        </div>
        <div className="wiz-tabs">
          {TABS.map(t => (
            <button key={t.key} className={`wiz-tab ${tab===t.key?"active":""}`} onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
        {tab === "student" && <StudentStep showToast={showToast} />}
        {tab === "tutor"   && <TutorStep   showToast={showToast} />}
        {tab === "class"   && <ClassStep   showToast={showToast} />}
      </div>
      {toast && <div className="wiz-toast">{toast}</div>}
    </>
  );
}
