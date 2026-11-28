import React, { useState, useEffect } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const LEVEL_COLORS = {
  "Primary 1": { bg: "#fef9c3", color: "#ca8a04" },
  "Primary 2": { bg: "#fef9c3", color: "#ca8a04" },
  "Primary 3": { bg: "#fef9c3", color: "#ca8a04" },
  "Primary 4": { bg: "#fef9c3", color: "#ca8a04" },
  "Primary 5": { bg: "#fef9c3", color: "#ca8a04" },
  "Primary 6": { bg: "#fef9c3", color: "#ca8a04" },
  "Secondary 1": { bg: "#dbeafe", color: "#2563eb" },
  "Secondary 2": { bg: "#dbeafe", color: "#2563eb" },
  "Secondary 3": { bg: "#dbeafe", color: "#2563eb" },
  "Secondary 4": { bg: "#dbeafe", color: "#2563eb" },
  "JC1": { bg: "#ede9fe", color: "#7c3aed" },
  "JC2": { bg: "#ede9fe", color: "#7c3aed" },
};
const levelColor = (lvl) => LEVEL_COLORS[lvl] || { bg: "#f3f4f6", color: "#6b7280" };

const DAY_ORDER = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const DAY_SHORT = { Monday:"Mon", Tuesday:"Tue", Wednesday:"Wed", Thursday:"Thu", Friday:"Fri", Saturday:"Sat", Sunday:"Sun" };
const DAY_COLOR = { Monday:"#3b82f6", Tuesday:"#8b5cf6", Wednesday:"#10b981", Thursday:"#f59e0b", Friday:"#ef4444", Saturday:"#06b6d4", Sunday:"#6b7280" };

const LEVELS = [
  "Primary 1","Primary 2","Primary 3","Primary 4","Primary 5","Primary 6",
  "Secondary 1","Secondary 2","Secondary 3","Secondary 4","JC1","JC2","Other"
];

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap');

  .sp-page { font-family:'DM Sans',sans-serif; max-width:980px; margin:40px auto; padding:0 24px; }
  .sp-header { margin-bottom:28px; }
  .sp-header h2 { font-size:26px; font-weight:600; color:#111827; margin:0 0 4px; letter-spacing:-0.4px; }
  .sp-header p { font-size:14px; color:#9ca3af; margin:0; }
  .sp-card { background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:24px; margin-bottom:20px; box-shadow:0 1px 4px rgba(0,0,0,0.05); }
  .sp-toolbar { display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:16px; }
  .sp-search { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 14px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; width:260px; box-sizing:border-box; transition:border-color 0.15s; }
  .sp-search:focus { border-color:#3b82f6; background:#fff; }
  .sp-filter-btn { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; padding:5px 14px; border-radius:20px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; transition:all 0.15s; color:#6b7280; }
  .sp-filter-btn.active { background:#111827; color:#fff; border-color:#111827; }
  .sp-table { width:100%; border-collapse:collapse; }
  .sp-table th { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.07em; padding:0 12px 10px; text-align:left; border-bottom:1px solid #f3f4f6; }
  .sp-table td { padding:11px 12px; font-size:14px; color:#374151; border-bottom:1px solid #f9fafb; vertical-align:middle; }
  .sp-table tr:last-child td { border-bottom:none; }
  .sp-table tr:hover td { background:#fafafa; }
  .sp-badge { font-family:'DM Mono',monospace; font-size:12px; background:#f3f4f6; color:#6b7280; padding:2px 8px; border-radius:6px; }
  .sp-level-badge { font-size:11px; font-weight:600; padding:3px 10px; border-radius:20px; letter-spacing:0.03em; white-space:nowrap; }
  .sp-status-dot { width:8px; height:8px; border-radius:50%; display:inline-block; margin-right:6px; }
  .sp-actions { display:flex; gap:6px; }
  .sp-btn-icon { width:32px; height:32px; border-radius:8px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; display:flex; align-items:center; justify-content:center; font-size:14px; transition:background 0.15s; }
  .sp-btn-icon:hover { background:#f3f4f6; }
  .sp-btn-icon.danger:hover { background:#fef2f2; border-color:#fca5a5; }

  /* Modal */
  .sp-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.35); z-index:100; display:flex; align-items:center; justify-content:center; }
  .sp-modal { background:#fff; border-radius:20px; width:620px; max-width:92vw; max-height:88vh; overflow:hidden; box-shadow:0 20px 60px rgba(0,0,0,0.15); display:flex; flex-direction:column; }
  .sp-modal-header { padding:24px 24px 0; display:flex; justify-content:space-between; align-items:flex-start; flex-shrink:0; }
  .sp-modal-header h3 { font-size:18px; font-weight:600; color:#111827; margin:0; letter-spacing:-0.3px; }
  .sp-modal-close { background:none; border:none; font-size:20px; cursor:pointer; color:#9ca3af; padding:0; line-height:1; }
  .sp-tabs { display:flex; border-bottom:1px solid #f3f4f6; margin:16px 24px 0; flex-shrink:0; }
  .sp-tab { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; padding:8px 16px; border:none; background:none; cursor:pointer; color:#9ca3af; border-bottom:2px solid transparent; margin-bottom:-1px; transition:all 0.15s; }
  .sp-tab.active { color:#111827; border-bottom-color:#111827; }
  .sp-modal-body { padding:20px 24px 24px; flex:1; overflow-y:auto; }

  /* Profile */
  .sp-section-title { font-size:12px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.08em; margin:0 0 12px; }
  .sp-detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:20px; }
  .sp-detail-item label { font-size:11px; color:#9ca3af; display:block; margin-bottom:3px; font-weight:500; text-transform:uppercase; letter-spacing:0.06em; }
  .sp-detail-item span { font-size:14px; color:#374151; }

  /* Class cards */
  .sp-class-card { border:1px solid #f3f4f6; border-radius:12px; padding:14px 16px; margin-bottom:10px; }
  .sp-class-card:last-child { margin-bottom:0; }
  .sp-class-row { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; }
  .sp-class-name { font-size:14px; font-weight:600; color:#111827; }
  .sp-class-level-tag { font-family:'DM Mono',monospace; font-size:11px; background:#f3f4f6; color:#6b7280; padding:2px 7px; border-radius:5px; }
  .sp-slot { display:inline-block; font-size:11px; font-weight:500; padding:2px 7px; border-radius:5px; margin:4px 4px 0 0; }
  .sp-remove-btn { font-size:12px; color:#ef4444; background:none; border:none; cursor:pointer; padding:3px 8px; border-radius:6px; flex-shrink:0; white-space:nowrap; }
  .sp-remove-btn:hover { background:#fef2f2; }

  /* Add class search */
  .sp-add-section { margin-top:20px; }
  .sp-class-search-input { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; width:100%; box-sizing:border-box; }
  .sp-class-search-input:focus { border-color:#3b82f6; background:#fff; }
  .sp-search-results { border:1px solid #e5e7eb; border-radius:10px; overflow:hidden; margin-top:6px; }
  .sp-search-item { padding:10px 14px; font-size:13.5px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:12px; }
  .sp-search-item:hover { background:#f0f9ff; }
  .sp-search-item:not(:last-child) { border-bottom:1px solid #f3f4f6; }

  /* Edit form */
  .sp-form-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .sp-form-field { display:flex; flex-direction:column; gap:5px; }
  .sp-form-field.full { grid-column:1/-1; }
  .sp-form-field label { font-size:12px; font-weight:500; color:#6b7280; }
  .sp-form-field input, .sp-form-field select { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; transition:border-color 0.15s; width:100%; box-sizing:border-box; }
  .sp-form-field input:focus, .sp-form-field select:focus { border-color:#3b82f6; background:#fff; }
  .sp-modal-actions { display:flex; gap:10px; justify-content:flex-end; margin-top:24px; }
  .sp-btn { font-family:'DM Sans',sans-serif; font-size:14px; font-weight:500; padding:9px 20px; border-radius:10px; border:none; cursor:pointer; transition:opacity 0.15s; }
  .sp-btn-primary { background:#111827; color:#fff; }
  .sp-btn-primary:hover { opacity:0.85; }
  .sp-btn-ghost { background:#f3f4f6; color:#374151; }
  .sp-btn-ghost:hover { background:#e5e7eb; }

  .sp-empty-sub { font-size:13px; color:#9ca3af; padding:8px 0 4px; }
  .sp-error { background:#fef2f2; border:1px solid #fecaca; color:#dc2626; font-size:13px; padding:10px 14px; border-radius:8px; margin-bottom:14px; }
  .sp-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff; padding:10px 18px; border-radius:10px; font-size:13px; font-weight:500; z-index:999; animation:spUp 0.2s ease; }
  @keyframes spUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
`;

function ScheduleSlots({ schedules }) {
  if (!schedules || schedules.length === 0)
    return <span style={{fontSize:12,color:"#9ca3af"}}>No schedule</span>;
  return [...schedules]
    .sort((a,b) => DAY_ORDER.indexOf(a.day_of_week) - DAY_ORDER.indexOf(b.day_of_week))
    .map((s,i) => (
      <span key={i} className="sp-slot" style={{ background: DAY_COLOR[s.day_of_week]+"18", color: DAY_COLOR[s.day_of_week] }}>
        {DAY_SHORT[s.day_of_week]} {s.start_time}–{s.end_time}
      </span>
    ));
}

function StudentModal({ student, onClose, showToast, onUpdated }) {
  const [tab,         setTab]         = useState("profile");
  const [enrollments, setEnrollments] = useState([]);
  const [allClasses,  setAllClasses]  = useState([]);
  const [classSearch, setClassSearch] = useState("");
  const [error,       setError]       = useState("");
  const [saving,      setSaving]      = useState(false);
  const [parents,     setParents]     = useState([]);
  const [parentEmail, setParentEmail] = useState("");
  const [inviteUrl,   setInviteUrl]   = useState("");
  const [form, setForm] = useState({
    full_name:     student.user.full_name || "",
    level:         student.level || "Secondary 1",
    phone:         student.phone || "",
    nric:          student.nric || "",
    date_of_birth: student.date_of_birth || "",
    address:       student.address || "",
  });

  useEffect(() => {
    // Load all classes; enrollment data comes from /classes/{id}/students
    axios.get(`${API}/classes/`, getHeaders())
      .then(r => { setAllClasses(r.data); fetchEnrollmentsFromClasses(r.data); })
      .catch(()=>{});
    fetchParents();
  }, [student.id]);

  // ── Parents / guardians ─────────────────────────────────
  const fetchParents = () =>
    axios.get(`${API}/students/${student.id}/parents`, getHeaders())
      .then(r => setParents(r.data))
      .catch(() => setParents([]));

  const linkParent = async () => {
    if (!parentEmail.trim()) return;
    try {
      const r = await axios.post(`${API}/students/${student.id}/parents`,
        { email: parentEmail.trim() }, getHeaders());
      setParents(r.data); setParentEmail("");
      showToast("Parent linked");
    } catch (err) { showToast(err.response?.data?.detail || "Failed to link parent"); }
  };

  const unlinkParent = async (p) => {
    if (!window.confirm(`Unlink ${p.full_name || p.email} from ${student.user.full_name}? Their account is kept.`)) return;
    try {
      const r = await axios.delete(`${API}/students/${student.id}/parents/${p.parent_id}`, getHeaders());
      setParents(r.data);
      showToast("Parent unlinked");
    } catch (err) { showToast(err.response?.data?.detail || "Failed to unlink"); }
  };

  const createInvite = async () => {
    try {
      const r = await axios.post(`${API}/students/${student.id}/invite-parent`, {}, getHeaders());
      setInviteUrl(r.data.invite_url);
    } catch (err) { showToast(err.response?.data?.detail || "Failed to create invite"); }
  };

  const copyInvite = () => {
    navigator.clipboard?.writeText(inviteUrl)
      .then(() => showToast("Invite link copied"))
      .catch(() => showToast("Select the link and copy it manually"));
  };

  // /enrollments/ and /students/{id}/enrollments both 404.
  // The working pattern is GET /classes/{id}/students — fetch all classes,
  // then parallel-fetch each class's students and keep classes where this student appears.
  const fetchEnrollmentsFromClasses = async (classList) => {
    try {
      const results = await Promise.all(
        classList.map(cls =>
          axios.get(`${API}/classes/${cls.id}/students`, getHeaders())
            .then(r => ({ cls, students: r.data }))
            .catch(() => ({ cls, students: [] }))
        )
      );
      // Keep classes where this student is enrolled
      const enrolled = results
        .filter(({ students }) => students.some(e =>
          (e.student_id ?? e.student?.id ?? e.id) === student.id
        ))
        .map(({ cls, students }) => {
          // Find the enrollment record for this student
          const enrRecord = students.find(e =>
            (e.student_id ?? e.student?.id ?? e.id) === student.id
          );
          return { id: enrRecord?.id, class_id: cls.id, class_: cls };
        });
      setEnrollments(enrolled);
    } catch {}
  };

  const fetchEnrollments = () => {
    if (allClasses.length > 0) fetchEnrollmentsFromClasses(allClasses);
    else {
      axios.get(`${API}/classes/`, getHeaders())
        .then(r => { setAllClasses(r.data); fetchEnrollmentsFromClasses(r.data); })
        .catch(()=>{});
    }
  };

  const enrolledClassIds = enrollments.map(e => e.class_?.id ?? e.class_id);

  const available = allClasses.filter(c =>
    !enrolledClassIds.includes(c.id) && (
      !classSearch ||
      c.subject.toLowerCase().includes(classSearch.toLowerCase()) ||
      c.level.toLowerCase().includes(classSearch.toLowerCase())
    )
  );

  const enroll = async (class_id) => {
    try {
      // Use class-scoped enroll endpoint (confirmed 200 in logs)
      await axios.post(`${API}/classes/${class_id}/enroll`,
        { student_id: student.id, class_id }, getHeaders());
      showToast("Enrolled successfully");
      setClassSearch("");
      fetchEnrollments();
    } catch (err) { showToast(err.response?.data?.detail || "Failed to enroll"); }
  };

  const unenroll = async (class_id) => {
    try {
      // Mirror: use class-scoped unenroll
      await axios.delete(`${API}/classes/${class_id}/enroll/${student.id}`, getHeaders());
      showToast("Removed from class");
      fetchEnrollments();
    } catch { showToast("Failed to remove"); }
  };

  const handleSave = async () => {
    setError(""); setSaving(true);
    try {
      // PUT /students/{id} returns 405 — use PATCH instead.
      // Include full_name so backend can update the linked user record.
      const payload = {
        full_name: form.full_name,
        level: form.level,
        phone: form.phone || null,
        nric: form.nric || null,
        date_of_birth: form.date_of_birth || null,
        address: form.address || null,
      };
      await axios.patch(`${API}/students/${student.id}`, payload, getHeaders());

      // Refetch to get the latest merged data from server
      const refreshed = await axios.get(`${API}/students/${student.id}`, getHeaders())
        .then(r => r.data)
        .catch(() => ({
          ...student,
          level: form.level, phone: form.phone, nric: form.nric,
          date_of_birth: form.date_of_birth, address: form.address,
          user: { ...student.user, full_name: form.full_name },
        }));
      showToast("Student updated");
      onUpdated(refreshed);
      setTab("profile");
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save");
    } finally { setSaving(false); }
  };

  const lc = levelColor(student.level);

  return (
    <div className="sp-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="sp-modal" onClick={e => e.stopPropagation()}>
        <div className="sp-modal-header">
          <div>
            <h3>{student.user.full_name}</h3>
            <div style={{display:"flex",gap:8,marginTop:6,alignItems:"center"}}>
              <span className="sp-badge">{student.admission_no || "—"}</span>
              <span className="sp-level-badge" style={{background:lc.bg,color:lc.color}}>{student.level}</span>
            </div>
          </div>
          <button className="sp-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="sp-tabs">
          {[["profile","Profile"],["classes",`Classes (${enrollments.length})`],["parents",`Parents (${parents.length})`],["edit","Edit"]].map(([k,label]) => (
            <button key={k} className={`sp-tab ${tab===k?"active":""}`} onClick={()=>setTab(k)}>{label}</button>
          ))}
        </div>

        <div className="sp-modal-body">
          {tab === "profile" && (
            <div>
              <p className="sp-section-title">Student Info</p>
              <div className="sp-detail-grid">
                <div className="sp-detail-item"><label>Email</label><span style={{fontFamily:"'DM Mono',monospace",fontSize:13}}>{student.user.email}</span></div>
                <div className="sp-detail-item"><label>Phone</label><span>{student.phone || "—"}</span></div>
                <div className="sp-detail-item"><label>NRIC</label><span style={{fontFamily:"'DM Mono',monospace",fontSize:13}}>{student.nric || "—"}</span></div>
                <div className="sp-detail-item"><label>Date of Birth</label><span>{student.date_of_birth || "—"}</span></div>
                <div className="sp-detail-item" style={{gridColumn:"1/-1"}}><label>Address</label><span>{student.address || "—"}</span></div>
                <div className="sp-detail-item">
                  <label>Status</label>
                  <span><span className="sp-status-dot" style={{background:student.user.is_active?"#10b981":"#d1d5db"}}/>{student.user.is_active?"Active":"Inactive"}</span>
                </div>
                <div className="sp-detail-item"><label>Joined</label><span>{new Date(student.user.created_at).toLocaleDateString("en-SG")}</span></div>
              </div>
            </div>
          )}

          {tab === "classes" && (
            <div>
              <p className="sp-section-title">Enrolled Classes ({enrollments.length})</p>
              {enrollments.length === 0
                ? <div className="sp-empty-sub">Not enrolled in any classes yet.</div>
                : enrollments.map(e => {
                    const cls = e.class_ || e;
                    return (
                      <div key={e.id} className="sp-class-card">
                        <div className="sp-class-row">
                          <div style={{flex:1}}>
                            <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:6}}>
                              <span className="sp-class-name">{cls.subject}</span>
                              <span className="sp-class-level-tag">{cls.level}</span>
                            </div>
                            <div><ScheduleSlots schedules={cls.schedules} /></div>
                          </div>
                          <button className="sp-remove-btn" onClick={() => unenroll(cls.id ?? e.class_id)}>
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })
              }

              <div className="sp-add-section">
                <p className="sp-section-title">Add to Class</p>
                <input
                  className="sp-class-search-input"
                  placeholder="Search by subject or level…"
                  value={classSearch}
                  onChange={e => setClassSearch(e.target.value)}
                />
                {classSearch && (
                  available.length > 0
                    ? <div className="sp-search-results">
                        {available.slice(0,8).map(c => (
                          <div key={c.id} className="sp-search-item" onClick={() => enroll(c.id)}>
                            <div>
                              <div style={{fontWeight:500,color:"#111827"}}>{c.subject}</div>
                              <div style={{fontSize:12,color:"#9ca3af",marginTop:2}}>{c.level} · <ScheduleSlots schedules={c.schedules} /></div>
                            </div>
                            <span style={{fontSize:12,color:"#3b82f6",fontWeight:600}}>+ Enroll</span>
                          </div>
                        ))}
                      </div>
                    : <div className="sp-empty-sub">No available classes match your search.</div>
                )}
              </div>
            </div>
          )}

          {tab === "parents" && (
            <div>
              <p className="sp-section-title">Parents / Guardians ({parents.length})</p>
              {parents.length === 0
                ? <div className="sp-empty-sub">No parent linked yet. Link an existing parent account or send an invite below.</div>
                : parents.map(p => (
                    <div key={p.parent_id} className="sp-class-card">
                      <div className="sp-class-row">
                        <div style={{flex:1}}>
                          <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:4}}>
                            <span className="sp-class-name">{p.full_name || "—"}</span>
                            {!p.is_active && <span className="sp-class-level-tag">Inactive</span>}
                          </div>
                          <div style={{fontSize:12.5,color:"#6b7280"}}>
                            <span style={{fontFamily:"'DM Mono',monospace"}}>{p.email}</span>
                            {p.phone && <> · {p.phone}</>}
                          </div>
                        </div>
                        <button className="sp-remove-btn" onClick={() => unlinkParent(p)}>Unlink</button>
                      </div>
                    </div>
                  ))
              }

              <div className="sp-add-section">
                <p className="sp-section-title">Link an existing parent</p>
                <div style={{fontSize:12.5,color:"#9ca3af",marginBottom:8}}>
                  For a parent who already has an account, e.g. a sibling's parent.
                </div>
                <div style={{display:"flex",gap:8}}>
                  <input
                    className="sp-class-search-input"
                    style={{flex:1}}
                    placeholder="parent@email.com"
                    value={parentEmail}
                    onChange={e => setParentEmail(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && linkParent()}
                  />
                  <button className="sp-btn sp-btn-primary" onClick={linkParent}>Link</button>
                </div>
              </div>

              <div className="sp-add-section">
                <p className="sp-section-title">Invite a new parent</p>
                <div style={{fontSize:12.5,color:"#9ca3af",marginBottom:8}}>
                  Creates a sign-up link (valid 48 hours). The parent is linked automatically when they register.
                </div>
                {inviteUrl
                  ? <div style={{display:"flex",gap:8}}>
                      <input className="sp-class-search-input" style={{flex:1,fontFamily:"'DM Mono',monospace",fontSize:12}}
                             value={inviteUrl} readOnly onFocus={e => e.target.select()} />
                      <button className="sp-btn sp-btn-primary" onClick={copyInvite}>Copy</button>
                    </div>
                  : <button className="sp-btn sp-btn-ghost" onClick={createInvite}>Create invite link</button>
                }
              </div>
            </div>
          )}

          {tab === "edit" && (
            <div>
              {error && <div className="sp-error">⚠ {error}</div>}
              <div className="sp-form-grid">
                <div className="sp-form-field"><label>Full Name</label><input value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} /></div>
                <div className="sp-form-field"><label>Level</label>
                  <select value={form.level} onChange={e=>setForm({...form,level:e.target.value})}>
                    {LEVELS.map(l=><option key={l}>{l}</option>)}
                  </select>
                </div>
                <div className="sp-form-field"><label>Phone</label><input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} /></div>
                <div className="sp-form-field"><label>NRIC</label><input value={form.nric} onChange={e=>setForm({...form,nric:e.target.value})} /></div>
                <div className="sp-form-field"><label>Date of Birth</label><input type="date" value={form.date_of_birth} onChange={e=>setForm({...form,date_of_birth:e.target.value})} /></div>
                <div className="sp-form-field full"><label>Address</label><input value={form.address} onChange={e=>setForm({...form,address:e.target.value})} /></div>
              </div>
              <div className="sp-modal-actions">
                <button className="sp-btn sp-btn-ghost" onClick={()=>setTab("profile")}>Cancel</button>
                <button className="sp-btn sp-btn-primary" onClick={handleSave} disabled={saving}>{saving?"Saving…":"Save Changes"}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AllStudentsPage() {
  const [students,    setStudents]    = useState([]);
  const [search,      setSearch]      = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [selected,    setSelected]    = useState(null);
  const [toast,       setToast]       = useState("");

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 2500); };

  useEffect(() => { fetchStudents(); }, []);

  const fetchStudents = async () => {
    try {
      const res = await axios.get(`${API}/students/`, getHeaders());
      setStudents(res.data);
    } catch { showToast("Failed to load students"); }
  };

  const handleUpdated = (updated) => {
    setStudents(prev => prev.map(s => s.id === updated.id ? updated : s));
    setSelected(updated);
  };

  const toggleActive = async (s, e) => {
    e.stopPropagation();
    const ep = s.user.is_active ? "deactivate" : "activate";
    try {
      await axios.patch(`${API}/users/${s.user.id}/${ep}`, {}, getHeaders());
      setStudents(prev => prev.map(x => x.id === s.id ? {...x, user:{...x.user, is_active:!x.user.is_active}} : x));
      showToast(`${s.user.full_name} ${s.user.is_active ? "deactivated" : "activated"}`);
    } catch { showToast("Failed to update"); }
  };

  const levels = [...new Set(students.map(s => s.level).filter(Boolean))].sort();
  const filtered = students.filter(s => {
    const q = search.toLowerCase();
    return (!q || (s.user.full_name||"").toLowerCase().includes(q) || (s.user.email||"").toLowerCase().includes(q) || (s.admission_no||"").toLowerCase().includes(q) || (s.nric||"").toLowerCase().includes(q))
      && (levelFilter === "all" || s.level === levelFilter);
  });

  return (
    <>
      <style>{styles}</style>
      <div className="sp-page">
        <div className="sp-header">
          <h2>Students</h2>
          <p>Click a student to view profile, manage class enrolments, or edit details.</p>
        </div>

        <div className="sp-card">
          <div className="sp-toolbar">
            <input className="sp-search" placeholder="🔍  Search by name, email, or ID…" value={search} onChange={e=>setSearch(e.target.value)} />
            <button className={`sp-filter-btn ${levelFilter==="all"?"active":""}`} onClick={()=>setLevelFilter("all")}>All ({students.length})</button>
            {levels.map(lv => (
              <button key={lv} className={`sp-filter-btn ${levelFilter===lv?"active":""}`} onClick={()=>setLevelFilter(lv)}>
                {lv} ({students.filter(s=>s.level===lv).length})
              </button>
            ))}
          </div>

          {filtered.length === 0
            ? <div style={{textAlign:"center",padding:"40px 0",color:"#9ca3af",fontSize:14}}>No students found.</div>
            : <table className="sp-table">
                <thead><tr><th>Name</th><th>Adm No.</th><th>Email</th><th>Level</th><th>Phone</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {filtered.map(s => {
                    const lc = levelColor(s.level);
                    return (
                      <tr key={s.id} style={{cursor:"pointer"}} onClick={()=>setSelected(s)}>
                        <td style={{fontWeight:500,color:"#111827"}}>{s.user.full_name||"—"}</td>
                        <td><span className="sp-badge">{s.admission_no||"—"}</span></td>
                        <td style={{fontFamily:"'DM Mono',monospace",fontSize:13,color:"#6b7280"}}>{s.user.email}</td>
                        <td><span className="sp-level-badge" style={{background:lc.bg,color:lc.color}}>{s.level||"—"}</span></td>
                        <td style={{fontFamily:"'DM Mono',monospace",fontSize:13,color:"#6b7280"}}>{s.phone||"—"}</td>
                        <td><span className="sp-status-dot" style={{background:s.user.is_active?"#10b981":"#d1d5db"}}/>{s.user.is_active?"Active":"Inactive"}</td>
                        <td>
                          <div className="sp-actions" onClick={e=>e.stopPropagation()}>
                            <button className={`sp-btn-icon ${s.user.is_active?"danger":""}`} title={s.user.is_active?"Deactivate":"Activate"} onClick={e=>toggleActive(s,e)}>
                              {s.user.is_active?"🚫":"✅"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
          }
        </div>
      </div>

      {selected && (
        <StudentModal student={selected} onClose={()=>setSelected(null)} showToast={showToast} onUpdated={handleUpdated} />
      )}
      {toast && <div className="sp-toast">{toast}</div>}
    </>
  );
}