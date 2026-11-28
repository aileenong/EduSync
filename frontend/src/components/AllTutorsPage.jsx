import React, { useState, useEffect } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const DAY_ORDER = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const DAY_SHORT = { Monday:"Mon", Tuesday:"Tue", Wednesday:"Wed", Thursday:"Thu", Friday:"Fri", Saturday:"Sat", Sunday:"Sun" };
const DAY_COLOR = { Monday:"#3b82f6", Tuesday:"#8b5cf6", Wednesday:"#10b981", Thursday:"#f59e0b", Friday:"#ef4444", Saturday:"#06b6d4", Sunday:"#6b7280" };

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap');

  .tp-page { font-family:'DM Sans',sans-serif; max-width:980px; margin:40px auto; padding:0 24px; }
  .tp-header { margin-bottom:28px; }
  .tp-header h2 { font-size:26px; font-weight:600; color:#111827; margin:0 0 4px; letter-spacing:-0.4px; }
  .tp-header p { font-size:14px; color:#9ca3af; margin:0; }
  .tp-card { background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:24px; margin-bottom:20px; box-shadow:0 1px 4px rgba(0,0,0,0.05); }
  .tp-toolbar { display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:16px; }
  .tp-search { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 14px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; width:280px; box-sizing:border-box; transition:border-color 0.15s; }
  .tp-search:focus { border-color:#3b82f6; background:#fff; }
  .tp-table { width:100%; border-collapse:collapse; }
  .tp-table th { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.07em; padding:0 12px 10px; text-align:left; border-bottom:1px solid #f3f4f6; }
  .tp-table td { padding:11px 12px; font-size:14px; color:#374151; border-bottom:1px solid #f9fafb; vertical-align:middle; }
  .tp-table tr:last-child td { border-bottom:none; }
  .tp-table tr:hover td { background:#fafafa; }
  .tp-badge { font-family:'DM Mono',monospace; font-size:12px; background:#f3f4f6; color:#6b7280; padding:2px 8px; border-radius:6px; }
  .tp-subject-tag { display:inline-block; font-size:11px; font-weight:500; background:#ede9fe; color:#7c3aed; padding:2px 8px; border-radius:20px; margin:2px 2px 2px 0; }
  .tp-status-dot { width:8px; height:8px; border-radius:50%; display:inline-block; margin-right:6px; }
  .tp-actions { display:flex; gap:6px; }
  .tp-btn-icon { width:32px; height:32px; border-radius:8px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; display:flex; align-items:center; justify-content:center; font-size:14px; transition:background 0.15s; }
  .tp-btn-icon:hover { background:#f3f4f6; }
  .tp-btn-icon.danger:hover { background:#fef2f2; border-color:#fca5a5; }

  /* Modal */
  .tp-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.35); z-index:100; display:flex; align-items:center; justify-content:center; }
  .tp-modal { background:#fff; border-radius:20px; width:660px; max-width:92vw; max-height:88vh; overflow:hidden; box-shadow:0 20px 60px rgba(0,0,0,0.15); display:flex; flex-direction:column; }
  .tp-modal-header { padding:24px 24px 0; display:flex; justify-content:space-between; align-items:flex-start; flex-shrink:0; }
  .tp-modal-header h3 { font-size:18px; font-weight:600; color:#111827; margin:0; letter-spacing:-0.3px; }
  .tp-modal-close { background:none; border:none; font-size:20px; cursor:pointer; color:#9ca3af; padding:0; line-height:1; }
  .tp-modal-subtitle { font-size:13px; color:#9ca3af; margin-top:4px; }
  .tp-tabs { display:flex; border-bottom:1px solid #f3f4f6; margin:16px 24px 0; flex-shrink:0; }
  .tp-tab { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; padding:8px 16px; border:none; background:none; cursor:pointer; color:#9ca3af; border-bottom:2px solid transparent; margin-bottom:-1px; transition:all 0.15s; }
  .tp-tab.active { color:#111827; border-bottom-color:#111827; }
  .tp-modal-body { padding:20px 24px 24px; flex:1; overflow-y:auto; }

  /* Profile */
  .tp-section-title { font-size:12px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.08em; margin:0 0 12px; }
  .tp-detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:20px; }
  .tp-detail-item label { font-size:11px; color:#9ca3af; display:block; margin-bottom:3px; font-weight:500; text-transform:uppercase; letter-spacing:0.06em; }
  .tp-detail-item span { font-size:14px; color:#374151; }

  /* Classes tab */
  .tp-class-block { border:1px solid #f3f4f6; border-radius:12px; margin-bottom:12px; overflow:hidden; }
  .tp-class-block-header { padding:14px 16px; display:flex; justify-content:space-between; align-items:flex-start; cursor:pointer; transition:background 0.15s; }
  .tp-class-block-header:hover { background:#fafafa; }
  .tp-class-block-name { font-size:14px; font-weight:600; color:#111827; }
  .tp-class-block-meta { font-size:12px; color:#9ca3af; margin-top:3px; }
  .tp-class-level-tag { font-family:'DM Mono',monospace; font-size:11px; background:#f3f4f6; color:#6b7280; padding:2px 7px; border-radius:5px; }
  .tp-chevron { font-size:12px; color:#9ca3af; transition:transform 0.2s; }
  .tp-chevron.open { transform:rotate(180deg); }
  .tp-slot { display:inline-block; font-size:11px; font-weight:500; padding:2px 7px; border-radius:5px; margin:4px 4px 0 0; }

  /* Students inside class */
  .tp-student-list { border-top:1px solid #f3f4f6; padding:8px 16px 12px; }
  .tp-student-row { display:flex; justify-content:space-between; align-items:center; padding:7px 8px; border-radius:8px; }
  .tp-student-row:hover { background:#f9fafb; }
  .tp-student-name { font-size:13.5px; font-weight:500; color:#111827; }
  .tp-student-meta { font-size:12px; color:#9ca3af; font-family:'DM Mono',monospace; }
  .tp-unenroll-btn { font-size:12px; color:#ef4444; background:none; border:none; cursor:pointer; padding:3px 8px; border-radius:6px; }
  .tp-unenroll-btn:hover { background:#fef2f2; }

  /* Student search within class */
  .tp-student-search { display:flex; gap:6px; margin-top:8px; }
  .tp-student-search input { font-family:'DM Sans',sans-serif; font-size:13px; padding:7px 10px; border:1px solid #e5e7eb; border-radius:8px; outline:none; background:#f9fafb; flex:1; }
  .tp-student-search input:focus { border-color:#3b82f6; background:#fff; }
  .tp-search-results { border:1px solid #e5e7eb; border-radius:10px; overflow:hidden; margin-top:6px; }
  .tp-search-item { padding:9px 14px; font-size:13.5px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; }
  .tp-search-item:hover { background:#f0f9ff; }
  .tp-search-item:not(:last-child) { border-bottom:1px solid #f3f4f6; }

  /* Edit form */
  .tp-form-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .tp-form-field { display:flex; flex-direction:column; gap:5px; }
  .tp-form-field.full { grid-column:1/-1; }
  .tp-form-field label { font-size:12px; font-weight:500; color:#6b7280; }
  .tp-form-field input, .tp-form-field textarea { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; transition:border-color 0.15s; width:100%; box-sizing:border-box; }
  .tp-form-field input:focus, .tp-form-field textarea:focus { border-color:#3b82f6; background:#fff; }
  .tp-form-field textarea { resize:vertical; min-height:72px; }
  .tp-subject-select { display:flex; flex-wrap:wrap; gap:8px; padding:10px; border:1px solid #e5e7eb; border-radius:10px; background:#f9fafb; min-height:44px; }
  .tp-subject-chip { font-size:12px; font-weight:500; padding:4px 10px; border-radius:20px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; color:#6b7280; transition:all 0.15s; }
  .tp-subject-chip.selected { background:#111827; color:#fff; border-color:#111827; }
  .tp-modal-actions { display:flex; gap:10px; justify-content:flex-end; margin-top:24px; }
  .tp-btn { font-family:'DM Sans',sans-serif; font-size:14px; font-weight:500; padding:9px 20px; border-radius:10px; border:none; cursor:pointer; transition:opacity 0.15s; }
  .tp-btn-primary { background:#111827; color:#fff; }
  .tp-btn-primary:hover { opacity:0.85; }
  .tp-btn-ghost { background:#f3f4f6; color:#374151; }
  .tp-btn-ghost:hover { background:#e5e7eb; }

  .tp-empty-sub { font-size:13px; color:#9ca3af; padding:8px 0 4px; }
  .tp-cap-bar { display:flex; align-items:center; gap:6px; }
  .tp-cap-text { font-size:12px; color:#9ca3af; }
  .tp-cap-fill { height:4px; border-radius:2px; background:#e5e7eb; width:80px; overflow:hidden; }
  .tp-cap-fill-inner { height:100%; border-radius:2px; transition:width 0.3s; }
  .tp-error { background:#fef2f2; border:1px solid #fecaca; color:#dc2626; font-size:13px; padding:10px 14px; border-radius:8px; margin-bottom:14px; }
  .tp-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff; padding:10px 18px; border-radius:10px; font-size:13px; font-weight:500; z-index:999; animation:tpUp 0.2s ease; }
  @keyframes tpUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }

  /* Leave tab */
  .tp-leave-card { border:1px solid #f3f4f6; border-radius:12px; padding:14px 16px; margin-bottom:10px; }
  .tp-leave-card:last-child { margin-bottom:0; }
  .tp-leave-row { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; }
  .tp-leave-dates { font-family:'DM Mono',monospace; font-size:12px; color:#6b7280; margin-top:3px; }
  .tp-leave-reason { font-size:13px; color:#374151; margin-top:4px; }
  .tp-leave-covering { font-size:12px; color:#10b981; margin-top:3px; font-weight:500; }
  .tp-status-badge { font-size:11px; font-weight:600; padding:2px 9px; border-radius:20px; flex-shrink:0; }
  .tp-leave-form { background:#f9fafb; border:1px solid #e5e7eb; border-radius:12px; padding:16px; margin-top:16px; }
  .tp-leave-form-title { font-size:12px; font-weight:600; color:#374151; text-transform:uppercase; letter-spacing:0.07em; margin:0 0 12px; }
  .tp-leave-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .tp-leave-field { display:flex; flex-direction:column; gap:4px; }
  .tp-leave-field.full { grid-column:1/-1; }
  .tp-leave-field label { font-size:11px; font-weight:500; color:#6b7280; text-transform:uppercase; letter-spacing:0.06em; }
  .tp-leave-field input, .tp-leave-field select, .tp-leave-field textarea {
    font-family:'DM Sans',sans-serif; font-size:13px; padding:8px 10px;
    border:1px solid #e5e7eb; border-radius:8px; outline:none;
    background:#fff; color:#111827; width:100%; box-sizing:border-box;
  }
  .tp-leave-field input:focus, .tp-leave-field select:focus, .tp-leave-field textarea:focus { border-color:#3b82f6; }
  .tp-leave-field textarea { resize:vertical; min-height:56px; }
  .tp-leave-btn-row { display:flex; justify-content:flex-end; margin-top:12px; }
`;

function ScheduleSlots({ schedules }) {
  if (!schedules || schedules.length === 0)
    return <span style={{fontSize:12,color:"#9ca3af"}}>No schedule</span>;
  return [...schedules]
    .sort((a,b) => DAY_ORDER.indexOf(a.day_of_week) - DAY_ORDER.indexOf(b.day_of_week))
    .map((s,i) => (
      <span key={i} className="tp-slot" style={{ background:DAY_COLOR[s.day_of_week]+"18", color:DAY_COLOR[s.day_of_week] }}>
        {DAY_SHORT[s.day_of_week]} {s.start_time}–{s.end_time}
      </span>
    ));
}

// Expandable class block showing enrolled students + add student search
function ClassBlock({ cls, showToast }) {
  const [open,          setOpen]          = useState(false);
  const [enrollments,   setEnrollments]   = useState([]);
  const [allStudents,   setAllStudents]   = useState([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [detailLoaded,  setDetailLoaded]  = useState(false);

  // Fetch enrollment count immediately on mount so the bar/count is accurate
  useEffect(() => {
    axios.get(`${API}/classes/${cls.id}/students`, getHeaders())
      .then(r => setEnrollments(r.data)).catch(()=>{});
  }, [cls.id]);

  const load = async () => {
    if (open) { setOpen(false); return; }
    // Full student list (for search) only needed once
    if (!detailLoaded) {
      try {
        const stuRes = await axios.get(`${API}/students/`, getHeaders());
        setAllStudents(stuRes.data);
        setDetailLoaded(true);
      } catch { showToast("Failed to load students"); }
    }
    setOpen(true);
  };

  const refetchEnrollments = () =>
    axios.get(`${API}/classes/${cls.id}/students`, getHeaders())
      .then(r => setEnrollments(r.data)).catch(()=>{});

  const enroll = async (student_id) => {
    try {
      await axios.post(`${API}/enrollments/`, { student_id, class_id: cls.id }, getHeaders());
      showToast("Student enrolled");
      setStudentSearch("");
      refetchEnrollments();
    } catch (err) { showToast(err.response?.data?.detail || "Failed to enroll"); }
  };

  const unenroll = async (student_id) => {
    try {
      const enrollment = enrollments.find(e => (e.student_id ?? e.student?.id) === student_id);
      if (enrollment?.id) { await axios.delete(`${API}/enrollments/${enrollment.id}`, getHeaders()); }
      refetchEnrollments();
    } catch { showToast("Failed to remove"); }
  };

  const enrolledIds = enrollments.map(e => e.student_id ?? e.student?.id);
  const searchResults = studentSearch.length >= 2
    ? allStudents.filter(s =>
        !enrolledIds.includes(s.id) && (
          (s.user.full_name||"").toLowerCase().includes(studentSearch.toLowerCase()) ||
          (s.admission_no||"").toLowerCase().includes(studentSearch.toLowerCase())
        )
      ).slice(0, 6)
    : [];

  const capPct = Math.min(100, Math.round((enrollments.length / cls.max_students) * 100));
  const capColor = capPct >= 100 ? "#ef4444" : capPct >= 80 ? "#f59e0b" : "#10b981";

  return (
    <div className="tp-class-block">
      <div className="tp-class-block-header" onClick={load}>
        <div style={{flex:1}}>
          <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:5}}>
            <span className="tp-class-block-name">{cls.subject}</span>
            <span className="tp-class-level-tag">{cls.level}</span>
          </div>
          <div style={{marginBottom:6}}><ScheduleSlots schedules={cls.schedules} /></div>
          <div className="tp-cap-bar">
            <div className="tp-cap-fill">
              <div className="tp-cap-fill-inner" style={{width:`${capPct}%`, background:capColor}} />
            </div>
            <span className="tp-cap-text" style={{color:capColor}}>{enrollments.length}/{cls.max_students} students</span>
          </div>
        </div>
        <span className={`tp-chevron ${open?"open":""}`}>▼</span>
      </div>

      {open && (
        <div className="tp-student-list">
          {enrollments.length === 0
            ? <div className="tp-empty-sub">No students enrolled yet.</div>
            : enrollments.map(e => (
                <div key={e.id} className="tp-student-row">
                  <div>
                    <div className="tp-student-name">{e.student?.user?.full_name || "—"}</div>
                    <div className="tp-student-meta">{e.student?.admission_no} · {e.student?.level}</div>
                  </div>
                  <button className="tp-unenroll-btn" onClick={() => unenroll(e.student_id ?? e.student?.id)}>Remove</button>
                </div>
              ))
          }
          <div style={{marginTop:10}}>
            <div className="tp-student-search">
              <input
                placeholder="Add student by name or admission no…"
                value={studentSearch}
                onChange={e => setStudentSearch(e.target.value)}
              />
            </div>
            {searchResults.length > 0 && (
              <div className="tp-search-results">
                {searchResults.map(s => (
                  <div key={s.id} className="tp-search-item" onClick={() => enroll(s.id)}>
                    <div>
                      <span style={{fontWeight:500,color:"#111827"}}>{s.user.full_name}</span>
                      <span style={{fontSize:12,color:"#9ca3af",marginLeft:8}}>{s.level}</span>
                    </div>
                    <span style={{fontSize:12,color:"#3b82f6",fontFamily:"monospace"}}>{s.admission_no}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function TutorModal({ tutor, onClose, showToast, onUpdated, allSubjects, allTutors }) {
  const [tab,     setTab]    = useState("profile");
  const [classes, setClasses] = useState([]);
  const [leaves,  setLeaves]  = useState([]);
  const [error,   setError]   = useState("");
  const [saving,  setSaving]  = useState(false);
  const [leaveSaving, setLeaveSaving] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    start_date:"", end_date:"", covering_id:"", reason:"", notes:"", status:"approved"
  });
  const setLF = (k,v) => setLeaveForm(f=>({...f,[k]:v}));
  const [form, setForm] = useState({
    full_name:      tutor.user.full_name || "",
    phone:          tutor.phone || "",
    nric:           tutor.nric || "",
    qualifications: tutor.qualifications || "",
    subject_ids:    tutor.tutor_subjects ? tutor.tutor_subjects.map(ts => ts.subject_id) : [],
  });

  useEffect(() => {
    axios.get(`${API}/classes/`, getHeaders())
      .then(r => setClasses(r.data.filter(c => c.tutor_id === tutor.id)))
      .catch(()=>{});
    fetchLeaves();
  }, [tutor.id]);

  const fetchLeaves = () =>
    axios.get(`${API}/tutor-leaves/`, { ...getHeaders(), params: { tutor_id: tutor.id } })
      .then(r => setLeaves(r.data)).catch(()=>{});

  const handleAddLeave = async () => {
    if (!leaveForm.start_date || !leaveForm.end_date) {
      showToast("Start and end date are required"); return;
    }
    setLeaveSaving(true);
    try {
      await axios.post(`${API}/tutor-leaves/`, {
        tutor_id:    tutor.id,
        covering_id: leaveForm.covering_id ? parseInt(leaveForm.covering_id) : null,
        start_date:  leaveForm.start_date,
        end_date:    leaveForm.end_date,
        reason:      leaveForm.reason || null,
        notes:       leaveForm.notes || null,
        status:      leaveForm.status,
      }, getHeaders());
      showToast("Leave added");
      setLeaveForm({ start_date:"", end_date:"", covering_id:"", reason:"", notes:"", status:"approved" });
      fetchLeaves();
    } catch (err) { showToast(err.response?.data?.detail || "Failed to add leave"); }
    finally { setLeaveSaving(false); }
  };

  const handleDeleteLeave = async (id) => {
    try {
      await axios.delete(`${API}/tutor-leaves/${id}`, getHeaders());
      showToast("Leave removed");
      fetchLeaves();
    } catch { showToast("Failed to remove"); }
  };

  const toggleSubject = (id) => setForm(f => ({
    ...f,
    subject_ids: f.subject_ids.includes(id) ? f.subject_ids.filter(x=>x!==id) : [...f.subject_ids, id]
  }));

  const handleSave = async () => {
    setError(""); setSaving(true);
    try {
      // PATCH /tutors/{id} — backend now supports this via TutorUpdate schema.
      // subject_ids is handled server-side: deletes old TutorSubject rows and rebuilds.
      await axios.patch(`${API}/tutors/${tutor.id}`, {
        full_name: form.full_name,
        phone: form.phone || null,
        nric: form.nric || null,
        qualifications: form.qualifications || null,
        subject_ids: form.subject_ids,
      }, getHeaders());

      // Refetch to get updated subjects string from server
      const refreshed = await axios.get(`${API}/tutors/${tutor.id}`, getHeaders())
        .then(r => r.data)
        .catch(() => ({
          ...tutor,
          phone: form.phone, nric: form.nric, qualifications: form.qualifications,
          user: { ...tutor.user, full_name: form.full_name },
        }));
      showToast("Tutor updated");
      onUpdated(refreshed);
      setTab("profile");
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save");
    } finally { setSaving(false); }
  };

  const subjectTags = (str) => str ? str.split(",").map(s=>s.trim()).filter(Boolean) : [];

  return (
    <div className="tp-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="tp-modal" onClick={e => e.stopPropagation()}>
        <div className="tp-modal-header">
          <div>
            <h3>{tutor.user.full_name}</h3>
            <div className="tp-modal-subtitle" style={{display:"flex",gap:8,marginTop:6,alignItems:"center"}}>
              <span className="tp-badge">{tutor.admission_no || "—"}</span>
              {subjectTags(tutor.subjects).map(s => (
                <span key={s} className="tp-subject-tag">{s}</span>
              ))}
            </div>
          </div>
          <button className="tp-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="tp-tabs">
          {[["profile","Profile"],["classes",`Classes (${classes.length})`],["leave",`Leave (${leaves.length})`],["edit","Edit"]].map(([k,label]) => (
            <button key={k} className={`tp-tab ${tab===k?"active":""}`} onClick={()=>setTab(k)}>{label}</button>
          ))}
        </div>

        <div className="tp-modal-body">
          {tab === "profile" && (
            <div>
              <p className="tp-section-title">Tutor Info</p>
              <div className="tp-detail-grid">
                <div className="tp-detail-item"><label>Email</label><span style={{fontFamily:"'DM Mono',monospace",fontSize:13}}>{tutor.user.email}</span></div>
                <div className="tp-detail-item"><label>Phone</label><span>{tutor.phone||"—"}</span></div>
                <div className="tp-detail-item"><label>NRIC</label><span style={{fontFamily:"'DM Mono',monospace",fontSize:13}}>{tutor.nric||"—"}</span></div>
                <div className="tp-detail-item">
                  <label>Status</label>
                  <span><span className="tp-status-dot" style={{background:tutor.user.is_active?"#10b981":"#d1d5db"}}/>{tutor.user.is_active?"Active":"Inactive"}</span>
                </div>
                <div className="tp-detail-item" style={{gridColumn:"1/-1"}}>
                  <label>Qualifications</label>
                  <span style={{whiteSpace:"pre-wrap"}}>{tutor.qualifications||"—"}</span>
                </div>
                <div className="tp-detail-item"><label>Joined</label><span>{new Date(tutor.user.created_at).toLocaleDateString("en-SG")}</span></div>
                <div className="tp-detail-item"><label>Classes</label><span>{classes.length} active</span></div>
              </div>
            </div>
          )}

          {tab === "classes" && (
            <div>
              <p className="tp-section-title">
                {classes.length} Class{classes.length !== 1 ? "es" : ""} — click to expand students
              </p>
              {classes.length === 0
                ? <div className="tp-empty-sub">No classes assigned to this tutor.</div>
                : classes.map(cls => (
                    <ClassBlock key={cls.id} cls={cls} showToast={showToast} />
                  ))
              }
            </div>
          )}

          {tab === "leave" && (
            <div>
              <p className="tp-section-title">Leave Records ({leaves.length})</p>
              {leaves.length === 0
                ? <div className="tp-empty-sub">No leave records for this tutor.</div>
                : leaves.map(lv => {
                    const statusStyle = {
                      approved:  { bg:"#dcfce7", color:"#16a34a" },
                      pending:   { bg:"#fef9c3", color:"#ca8a04" },
                      cancelled: { bg:"#f3f4f6", color:"#9ca3af" },
                    }[lv.status] || { bg:"#f3f4f6", color:"#9ca3af" };
                    return (
                      <div key={lv.id} className="tp-leave-card">
                        <div className="tp-leave-row">
                          <div style={{flex:1}}>
                            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                              <span style={{fontSize:14,fontWeight:600,color:"#111827"}}>
                                {lv.reason || "Leave"}
                              </span>
                              <span className="tp-status-badge"
                                style={{background:statusStyle.bg,color:statusStyle.color}}>
                                {lv.status}
                              </span>
                            </div>
                            <div className="tp-leave-dates">
                              📅 {lv.start_date} → {lv.end_date}
                            </div>
                            {lv.covering_name && (
                              <div className="tp-leave-covering">✓ Covered by {lv.covering_name}</div>
                            )}
                            {lv.notes && <div className="tp-leave-reason">{lv.notes}</div>}
                          </div>
                          <button
                            className="tp-btn-icon danger"
                            style={{width:28,height:28,borderRadius:7,border:"1px solid #e5e7eb",background:"#fff",cursor:"pointer",fontSize:12,display:"flex",alignItems:"center",justifyContent:"center"}}
                            onClick={() => handleDeleteLeave(lv.id)}
                            title="Remove"
                          >🗑</button>
                        </div>
                      </div>
                    );
                  })
              }

              {/* Add leave form */}
              <div className="tp-leave-form">
                <p className="tp-leave-form-title">Add Leave Period</p>
                <div className="tp-leave-grid">
                  <div className="tp-leave-field">
                    <label>Start Date *</label>
                    <input type="date" value={leaveForm.start_date}
                      onChange={e => setLF("start_date",e.target.value)} />
                  </div>
                  <div className="tp-leave-field">
                    <label>End Date *</label>
                    <input type="date" value={leaveForm.end_date}
                      onChange={e => setLF("end_date",e.target.value)} />
                  </div>
                  <div className="tp-leave-field">
                    <label>Reason</label>
                    <input placeholder="e.g. Medical, Personal" value={leaveForm.reason}
                      onChange={e => setLF("reason",e.target.value)} />
                  </div>
                  <div className="tp-leave-field">
                    <label>Covering Tutor</label>
                    <select value={leaveForm.covering_id}
                      onChange={e => setLF("covering_id",e.target.value)}>
                      <option value="">None</option>
                      {allTutors.filter(t => t.id !== tutor.id && t.user?.is_active).map(t => (
                        <option key={t.id} value={t.id}>{t.user?.full_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="tp-leave-field">
                    <label>Status</label>
                    <select value={leaveForm.status} onChange={e => setLF("status",e.target.value)}>
                      <option value="approved">Approved</option>
                      <option value="pending">Pending</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div className="tp-leave-field full">
                    <label>Notes</label>
                    <textarea placeholder="Additional notes..." value={leaveForm.notes}
                      onChange={e => setLF("notes",e.target.value)} />
                  </div>
                </div>
                <div className="tp-leave-btn-row">
                  <button className="tp-btn tp-btn-primary" onClick={handleAddLeave} disabled={leaveSaving}
                    style={{fontSize:13,padding:"7px 16px"}}>
                    {leaveSaving ? "Saving…" : "+ Add Leave"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === "edit" && (
            <div>
              {error && <div className="tp-error">⚠ {error}</div>}
              <div className="tp-form-grid">
                <div className="tp-form-field"><label>Full Name</label><input value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} /></div>
                <div className="tp-form-field"><label>Phone</label><input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} /></div>
                <div className="tp-form-field"><label>NRIC</label><input value={form.nric} onChange={e=>setForm({...form,nric:e.target.value})} /></div>
                <div className="tp-form-field full">
                  <label>Qualifications</label>
                  <textarea value={form.qualifications} onChange={e=>setForm({...form,qualifications:e.target.value})} placeholder="e.g. B.Sc. Mathematics, NUS" />
                </div>
                {allSubjects.length > 0 && (
                  <div className="tp-form-field full">
                    <label>Subjects</label>
                    <div className="tp-subject-select">
                      {allSubjects.filter(s=>s.is_active).map(s => (
                        <button key={s.id} type="button"
                          className={`tp-subject-chip ${form.subject_ids.includes(s.id)?"selected":""}`}
                          onClick={()=>toggleSubject(s.id)}>
                          {s.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="tp-modal-actions">
                <button className="tp-btn tp-btn-ghost" onClick={()=>setTab("profile")}>Cancel</button>
                <button className="tp-btn tp-btn-primary" onClick={handleSave} disabled={saving}>{saving?"Saving…":"Save Changes"}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AllTutorsPage() {
  const [tutors,   setTutors]   = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [search,   setSearch]   = useState("");
  const [selected, setSelected] = useState(null);
  const [toast,    setToast]    = useState("");

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 2500); };

  useEffect(() => {
    fetchTutors();
    axios.get(`${API}/subjects/`, getHeaders()).then(r => setSubjects(r.data)).catch(()=>{});
  }, []);

  const fetchTutors = async () => {
    try {
      const res = await axios.get(`${API}/tutors/`, getHeaders());
      setTutors(res.data);
    } catch { showToast("Failed to load tutors"); }
  };

  const handleUpdated = (updated) => {
    setTutors(prev => prev.map(t => t.id === updated.id ? updated : t));
    setSelected(updated);
  };

  const toggleActive = async (t, e) => {
    e.stopPropagation();
    const ep = t.user.is_active ? "deactivate" : "activate";
    try {
      await axios.patch(`${API}/users/${t.user.id}/${ep}`, {}, getHeaders());
      setTutors(prev => prev.map(x => x.id === t.id ? {...x, user:{...x.user, is_active:!x.user.is_active}} : x));
      showToast(`${t.user.full_name} ${t.user.is_active ? "deactivated" : "activated"}`);
    } catch { showToast("Failed to update"); }
  };

  const subjectTags = (str) => str ? str.split(",").map(s=>s.trim()).filter(Boolean) : [];

  const filtered = tutors.filter(t => {
    const q = search.toLowerCase();
    return !q
      || (t.user.full_name||"").toLowerCase().includes(q)
      || (t.user.email||"").toLowerCase().includes(q)
      || (t.admission_no||"").toLowerCase().includes(q)
      || (t.subjects||"").toLowerCase().includes(q)
      || (t.qualifications||"").toLowerCase().includes(q);
  });

  return (
    <>
      <style>{styles}</style>
      <div className="tp-page">
        <div className="tp-header">
          <h2>Tutors</h2>
          <p>Click a tutor to view their profile, classes and students, or edit details.</p>
        </div>

        <div className="tp-card">
          <div className="tp-toolbar">
            <input className="tp-search" placeholder="🔍  Search by name, email, subject…" value={search} onChange={e=>setSearch(e.target.value)} />
            <span style={{fontSize:13,color:"#9ca3af"}}>{filtered.length} of {tutors.length} tutors</span>
          </div>

          {filtered.length === 0
            ? <div style={{textAlign:"center",padding:"40px 0",color:"#9ca3af",fontSize:14}}>No tutors found.</div>
            : <table className="tp-table">
                <thead><tr><th>Name</th><th>Adm No.</th><th>Email</th><th>Subjects</th><th>Phone</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {filtered.map(t => (
                    <tr key={t.id} style={{cursor:"pointer"}} onClick={()=>setSelected(t)}>
                      <td style={{fontWeight:500,color:"#111827"}}>{t.user.full_name||"—"}</td>
                      <td><span className="tp-badge">{t.admission_no||"—"}</span></td>
                      <td style={{fontFamily:"'DM Mono',monospace",fontSize:13,color:"#6b7280"}}>{t.user.email}</td>
                      <td>{subjectTags(t.subjects).length > 0 ? subjectTags(t.subjects).map(s=><span key={s} className="tp-subject-tag">{s}</span>) : <span style={{color:"#d1d5db",fontSize:13}}>—</span>}</td>
                      <td style={{fontFamily:"'DM Mono',monospace",fontSize:13,color:"#6b7280"}}>{t.phone||"—"}</td>
                      <td><span className="tp-status-dot" style={{background:t.user.is_active?"#10b981":"#d1d5db"}}/>{t.user.is_active?"Active":"Inactive"}</td>
                      <td>
                        <div className="tp-actions" onClick={e=>e.stopPropagation()}>
                          <button className={`tp-btn-icon ${t.user.is_active?"danger":""}`} title={t.user.is_active?"Deactivate":"Activate"} onClick={e=>toggleActive(t,e)}>
                            {t.user.is_active?"🚫":"✅"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
          }
        </div>
      </div>

      {selected && (
        <TutorModal
          tutor={selected}
          onClose={()=>setSelected(null)}
          showToast={showToast}
          onUpdated={handleUpdated}
          allSubjects={subjects}
          allTutors={tutors}
        />
      )}
      {toast && <div className="tp-toast">{toast}</div>}
    </>
  );
}