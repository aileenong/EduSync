import React, { useState, useEffect } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const DAY_ORDER = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const DAY_SHORT = { Monday:"Mon", Tuesday:"Tue", Wednesday:"Wed", Thursday:"Thu", Friday:"Fri", Saturday:"Sat", Sunday:"Sun" };
const DAY_COLOR = { Monday:"#3b82f6", Tuesday:"#8b5cf6", Wednesday:"#10b981", Thursday:"#f59e0b", Friday:"#ef4444", Saturday:"#06b6d4", Sunday:"#6b7280" };

const LEVELS = [
  "Primary 1","Primary 2","Primary 3","Primary 4","Primary 5","Primary 6",
  "Secondary 1","Secondary 2","Secondary 3","Secondary 4","Secondary 5",
  "JC1","JC2","Other"
];

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap');
  .cl-page { font-family:'DM Sans',sans-serif; max-width:1100px; margin:40px auto; padding:0 24px; }
  .cl-header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:28px; }
  .cl-header h2 { font-size:26px; font-weight:600; color:#111827; margin:0 0 4px; letter-spacing:-0.4px; }
  .cl-header p { font-size:14px; color:#9ca3af; margin:0; }
  .cl-btn { font-family:'DM Sans',sans-serif; font-size:14px; font-weight:500; padding:9px 18px; border-radius:10px; border:none; cursor:pointer; transition:opacity 0.15s; }
  .cl-btn-primary { background:#111827; color:#fff; }
  .cl-btn-primary:hover { opacity:0.85; }

  /* Cards grid */
  .cl-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(300px,1fr)); gap:16px; }
  .cl-card { background:#fff; border:1px solid #e5e7eb; border-radius:14px; padding:20px; box-shadow:0 1px 4px rgba(0,0,0,0.04); cursor:pointer; transition:box-shadow 0.15s, border-color 0.15s; }
  .cl-card:hover { box-shadow:0 4px 16px rgba(0,0,0,0.08); border-color:#d1d5db; }
  .cl-card-top { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px; }
  .cl-subject { font-size:16px; font-weight:600; color:#111827; }
  .cl-level { font-size:12px; background:#f3f4f6; color:#6b7280; padding:3px 8px; border-radius:6px; font-family:'DM Mono',monospace; flex-shrink:0; }
  .cl-card-meta { display:flex; gap:12px; margin-bottom:10px; flex-wrap:wrap; }
  .cl-meta-item { display:flex; align-items:center; gap:4px; font-size:12px; color:#6b7280; }
  .cl-meta-icon { font-size:12px; }
  .cl-schedules { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px; }
  .cl-slot { font-size:12px; font-weight:500; padding:3px 8px; border-radius:6px; }
  .cl-footer { display:flex; justify-content:space-between; align-items:center; }
  .cl-enrolled { font-size:12px; font-weight:600; }
  .cl-empty { text-align:center; padding:60px 0; color:#9ca3af; font-size:14px; }
  .cl-cap-bar { display:flex; align-items:center; gap:6px; }
  .cl-cap-fill { height:4px; border-radius:2px; background:#e5e7eb; width:60px; overflow:hidden; }
  .cl-cap-fill-inner { height:100%; border-radius:2px; }

  /* Modal */
  .cl-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.4); z-index:200; display:flex; align-items:center; justify-content:center; }
  .cl-modal { background:#fff; border-radius:20px; width:660px; max-width:92vw; max-height:88vh; overflow:hidden; box-shadow:0 20px 60px rgba(0,0,0,0.2); display:flex; flex-direction:column; }
  .cl-modal-header { padding:24px 24px 0; display:flex; justify-content:space-between; align-items:flex-start; flex-shrink:0; }
  .cl-modal-title { font-size:20px; font-weight:600; color:#111827; }
  .cl-modal-close { background:none; border:none; font-size:20px; cursor:pointer; color:#9ca3af; padding:0; }
  .cl-tabs { display:flex; border-bottom:1px solid #f3f4f6; margin:16px 24px 0; flex-shrink:0; }
  .cl-tab { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; padding:8px 16px; border:none; background:none; cursor:pointer; color:#9ca3af; border-bottom:2px solid transparent; margin-bottom:-1px; transition:all 0.15s; }
  .cl-tab.active { color:#111827; border-bottom-color:#111827; }
  .cl-modal-body { padding:20px 24px 24px; flex:1; overflow-y:auto; }
  .cl-section-title { font-size:12px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.08em; margin:0 0 10px; }
  .cl-detail-row { display:flex; gap:8px; align-items:center; font-size:14px; color:#374151; margin-bottom:8px; }
  .cl-detail-label { color:#9ca3af; font-size:13px; width:90px; flex-shrink:0; }

  /* Student list */
  .cl-student-row { display:flex; justify-content:space-between; align-items:center; padding:8px 12px; border-radius:8px; font-size:13.5px; }
  .cl-student-row:hover { background:#f9fafb; }
  .cl-student-name { font-weight:500; color:#111827; }
  .cl-student-meta { font-size:12px; color:#9ca3af; font-family:'DM Mono',monospace; }
  .cl-unenroll-btn { font-size:12px; color:#ef4444; background:none; border:none; cursor:pointer; padding:2px 6px; border-radius:6px; }
  .cl-unenroll-btn:hover { background:#fef2f2; }
  .cl-search { display:flex; gap:8px; margin-top:8px; }
  .cl-search input { flex:1; font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; }
  .cl-search input:focus { border-color:#3b82f6; background:#fff; }
  .cl-search-results { margin-top:6px; border:1px solid #e5e7eb; border-radius:10px; overflow:hidden; }
  .cl-search-item { padding:10px 14px; font-size:13.5px; cursor:pointer; display:flex; justify-content:space-between; }
  .cl-search-item:hover { background:#f0f9ff; }
  .cl-search-item:not(:last-child) { border-bottom:1px solid #f3f4f6; }

  /* Edit form */
  .cl-form-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .cl-form-field { display:flex; flex-direction:column; gap:5px; }
  .cl-form-field.full { grid-column:1/-1; }
  .cl-form-field label { font-size:12px; font-weight:500; color:#6b7280; }
  .cl-form-field input, .cl-form-field select { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; transition:border-color 0.15s; width:100%; box-sizing:border-box; }
  .cl-form-field input:focus, .cl-form-field select:focus { border-color:#3b82f6; background:#fff; }

  /* Schedule slots in edit */
  .cl-slot-list { display:flex; flex-direction:column; gap:8px; margin-bottom:10px; }
  .cl-slot-row { display:grid; grid-template-columns:1fr 90px 90px 32px; gap:8px; align-items:center; background:#f9fafb; border:1px solid #e5e7eb; border-radius:10px; padding:10px 12px; }
  .cl-slot-row select, .cl-slot-row input { font-family:'DM Sans',sans-serif; font-size:13px; padding:6px 8px; border:1px solid #e5e7eb; border-radius:7px; outline:none; background:#fff; width:100%; box-sizing:border-box; }
  .cl-slot-row select:focus, .cl-slot-row input:focus { border-color:#3b82f6; }
  .cl-slot-remove { background:none; border:none; cursor:pointer; font-size:15px; color:#9ca3af; padding:0; }
  .cl-slot-remove:hover { color:#ef4444; }
  .cl-add-slot { font-size:13px; font-weight:500; color:#3b82f6; background:none; border:1px dashed #bfdbfe; border-radius:8px; padding:7px 14px; cursor:pointer; transition:background 0.15s; font-family:'DM Sans',sans-serif; }
  .cl-add-slot:hover { background:#eff6ff; }
  .cl-slot-header { display:grid; grid-template-columns:1fr 90px 90px 32px; gap:8px; padding:0 12px; margin-bottom:4px; }
  .cl-slot-header span { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.06em; }

  .cl-modal-actions { display:flex; gap:10px; justify-content:flex-end; margin-top:20px; }
  .cl-btn-ghost { background:#f3f4f6; color:#374151; font-family:'DM Sans',sans-serif; font-size:14px; font-weight:500; padding:9px 20px; border-radius:10px; border:none; cursor:pointer; }
  .cl-btn-ghost:hover { background:#e5e7eb; }
  .cl-error { background:#fef2f2; border:1px solid #fecaca; color:#dc2626; font-size:13px; padding:10px 14px; border-radius:8px; margin-bottom:14px; }

  .cl-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff; padding:10px 18px; border-radius:10px; font-size:13px; font-weight:500; z-index:999; animation:slideUp 0.2s ease; }
  @keyframes slideUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
`;

function ScheduleBadges({ schedules }) {
  if (!schedules || schedules.length === 0)
    return <span style={{fontSize:12,color:"#9ca3af"}}>No schedule set</span>;
  const sorted = [...schedules].sort((a, b) => DAY_ORDER.indexOf(a.day_of_week) - DAY_ORDER.indexOf(b.day_of_week));
  return sorted.map((s, i) => (
    <span key={i} className="cl-slot" style={{
      background: DAY_COLOR[s.day_of_week] + "18",
      color: DAY_COLOR[s.day_of_week]
    }}>
      {DAY_SHORT[s.day_of_week]} {s.start_time}–{s.end_time}
    </span>
  ));
}

function ClassModal({ cls, tutors, rooms, subjects, onClose, showToast, onUpdated }) {
  const [tab,         setTab]         = useState("details");
  const [enrollments, setEnrollments] = useState([]);
  const [search,      setSearch]      = useState("");
  const [searchResult,setSearchResult]= useState([]);
  const [error,       setError]       = useState("");
  const [saving,      setSaving]      = useState(false);

  // Edit form state
  const [editForm, setEditForm] = useState({
    subject:      cls.subject,
    level:        cls.level,
    tutor_id:     cls.tutor_id,
    room_id:      cls.room_id || "",
    max_students: cls.max_students,
  });
  const [slots, setSlots] = useState(
    cls.schedules?.length > 0
      ? cls.schedules.map(s => ({ day_of_week: s.day_of_week, start_time: s.start_time, end_time: s.end_time }))
      : [{ day_of_week:"Monday", start_time:"09:00", end_time:"11:00" }]
  );

  useEffect(() => { fetchEnrollments(); }, [cls.id]);

  const fetchEnrollments = () =>
    axios.get(`${API}/classes/${cls.id}/students`, getHeaders())
      .then(r => setEnrollments(r.data)).catch(() => {});

  const searchStudents = async (q) => {
    setSearch(q);
    if (q.length < 2) { setSearchResult([]); return; }
    try {
      const res = await axios.get(`${API}/students/`, getHeaders());
      const enrolled_ids = enrollments.map(e => e.student_id);
      setSearchResult(res.data.filter(s =>
        !enrolled_ids.includes(s.id) &&
        (s.user.full_name.toLowerCase().includes(q.toLowerCase()) ||
         s.admission_no?.toLowerCase().includes(q.toLowerCase()))
      ).slice(0, 6));
    } catch {}
  };

  const enroll = async (student_id) => {
    try {
      await axios.post(`${API}/classes/${cls.id}/enroll`, { student_id, class_id: cls.id }, getHeaders());
      showToast("Student enrolled");
      setSearch(""); setSearchResult([]);
      fetchEnrollments();
    } catch (err) { showToast(err.response?.data?.detail || "Failed to enroll"); }
  };

  const unenroll = async (student_id) => {
    try {
      await axios.delete(`${API}/classes/${cls.id}/enroll/${student_id}`, getHeaders());
      showToast("Student removed");
      fetchEnrollments();
    } catch { showToast("Failed to remove student"); }
  };

  const addSlot = () => setSlots([...slots, { day_of_week:"Monday", start_time:"09:00", end_time:"11:00" }]);
  const removeSlot = (i) => setSlots(slots.filter((_,idx) => idx !== i));
  const updateSlot = (i, key, val) => setSlots(slots.map((s,idx) => idx===i ? {...s,[key]:val} : s));

  const handleSave = async () => {
    setError(""); setSaving(true);
    if (!editForm.subject || !editForm.level || !editForm.tutor_id) {
      setError("Subject, Level and Tutor are required."); setSaving(false); return;
    }
    if (slots.length === 0) { setError("At least one schedule slot is required."); setSaving(false); return; }
    try {
      const payload = {
        subject:      editForm.subject,
        level:        editForm.level,
        tutor_id:     parseInt(editForm.tutor_id),
        room_id:      editForm.room_id ? parseInt(editForm.room_id) : null,
        syllabus_id:  cls.syllabus_id || null,   // preserve existing syllabus
        max_students: parseInt(editForm.max_students),
        schedules:    slots,
      };
      const res = await axios.put(`${API}/classes/${cls.id}`, payload, getHeaders());
      showToast("Class updated");
      onUpdated(res.data);
      setTab("details");
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save");
    } finally { setSaving(false); }
  };

  const tutor = tutors.find(t => t.id === cls.tutor_id);
  const room  = rooms.find(r => r.id === cls.room_id);

  return (
    <div className="cl-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="cl-modal" onClick={e => e.stopPropagation()}>
        <div className="cl-modal-header">
          <div>
            <div className="cl-modal-title">{cls.subject}</div>
            <div style={{fontSize:13,color:"#6b7280",marginTop:2}}>
              {cls.level}
              {tutor && <span style={{marginLeft:10}}>· 👤 {tutor.user?.full_name}</span>}
            </div>
          </div>
          <button className="cl-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="cl-tabs">
          {[["details","Details"],["students",`Students (${enrollments.length})`],["edit","Edit Class"]].map(([k,label]) => (
            <button key={k} className={`cl-tab ${tab===k?"active":""}`} onClick={()=>setTab(k)}>{label}</button>
          ))}
        </div>

        <div className="cl-modal-body">

          {/* ── DETAILS TAB ── */}
          {tab === "details" && (
            <div>
              <p className="cl-section-title">Class Info</p>
              <div className="cl-detail-row">
                <span className="cl-detail-label">Schedule</span>
                <ScheduleBadges schedules={cls.schedules} />
              </div>
              <div className="cl-detail-row">
                <span className="cl-detail-label">Tutor</span>
                <span>{tutor?.user?.full_name || "—"}</span>
              </div>
              <div className="cl-detail-row">
                <span className="cl-detail-label">Room</span>
                <span>{room ? `${room.name}${room.floor ? ` · ${room.floor}` : ""} (cap: ${room.capacity})` : "No room assigned"}</span>
              </div>
              <div className="cl-detail-row">
                <span className="cl-detail-label">Capacity</span>
                <span>{enrollments.length} / {cls.max_students} students</span>
              </div>
            </div>
          )}

          {/* ── STUDENTS TAB ── */}
          {tab === "students" && (
            <div>
              <p className="cl-section-title">Enrolled Students ({enrollments.length})</p>
              {enrollments.length === 0 ? (
                <div style={{fontSize:13,color:"#9ca3af",padding:"8px 0"}}>No students enrolled yet.</div>
              ) : (
                enrollments.map(e => (
                  <div key={e.id} className="cl-student-row">
                    <div>
                      <div className="cl-student-name">{e.student?.user?.full_name}</div>
                      <div className="cl-student-meta">{e.student?.admission_no} · {e.student?.level}</div>
                    </div>
                    <button className="cl-unenroll-btn" onClick={() => unenroll(e.student_id)}>Remove</button>
                  </div>
                ))
              )}
              <p className="cl-section-title" style={{marginTop:16}}>Add Student</p>
              <div className="cl-search">
                <input
                  placeholder="Search by name or admission number..."
                  value={search}
                  onChange={e => searchStudents(e.target.value)}
                />
              </div>
              {searchResult.length > 0 && (
                <div className="cl-search-results">
                  {searchResult.map(s => (
                    <div key={s.id} className="cl-search-item" onClick={() => enroll(s.id)}>
                      <span>{s.user.full_name} <span style={{color:"#9ca3af",fontSize:12}}>({s.level})</span></span>
                      <span style={{fontSize:12,color:"#3b82f6",fontFamily:"monospace"}}>{s.admission_no}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── EDIT TAB ── */}
          {tab === "edit" && (
            <div>
              {error && <div className="cl-error">⚠ {error}</div>}
              <div className="cl-form-grid">
                <div className="cl-form-field">
                  <label>Subject *</label>
                  {subjects.length > 0
                    ? <select value={editForm.subject} onChange={e => setEditForm({...editForm, subject:e.target.value})}>
                        <option value="">Select subject…</option>
                        {subjects.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                      </select>
                    : <input value={editForm.subject} onChange={e => setEditForm({...editForm, subject:e.target.value})} />
                  }
                </div>
                <div className="cl-form-field">
                  <label>Level *</label>
                  <select value={editForm.level} onChange={e => setEditForm({...editForm, level:e.target.value})}>
                    <option value="">Select level…</option>
                    {LEVELS.map(l => <option key={l}>{l}</option>)}
                  </select>
                </div>
                <div className="cl-form-field">
                  <label>Tutor *</label>
                  <select value={editForm.tutor_id} onChange={e => setEditForm({...editForm, tutor_id:e.target.value})}>
                    <option value="">Select tutor…</option>
                    {tutors.map(t => <option key={t.id} value={t.id}>{t.user?.full_name}</option>)}
                  </select>
                </div>
                <div className="cl-form-field">
                  <label>Room</label>
                  <select value={editForm.room_id} onChange={e => setEditForm({...editForm, room_id:e.target.value})}>
                    <option value="">No room assigned</option>
                    {rooms.map(r => <option key={r.id} value={r.id}>{r.name}{r.floor ? ` · ${r.floor}` : ""} (cap: {r.capacity})</option>)}
                  </select>
                </div>
                <div className="cl-form-field">
                  <label>Max Students</label>
                  <input type="number" min="1" max="100" value={editForm.max_students}
                    onChange={e => setEditForm({...editForm, max_students:e.target.value})} />
                </div>
              </div>

              <div style={{marginTop:18}}>
                <p className="cl-section-title">Schedule Slots</p>
                {slots.length > 0 && (
                  <>
                    <div className="cl-slot-header">
                      <span>Day</span><span>Start</span><span>End</span><span></span>
                    </div>
                    <div className="cl-slot-list">
                      {slots.map((slot,i) => (
                        <div key={i} className="cl-slot-row">
                          <select value={slot.day_of_week} onChange={e => updateSlot(i,"day_of_week",e.target.value)}>
                            {DAY_ORDER.map(d => <option key={d}>{d}</option>)}
                          </select>
                          <input type="time" value={slot.start_time} onChange={e => updateSlot(i,"start_time",e.target.value)} />
                          <input type="time" value={slot.end_time} onChange={e => updateSlot(i,"end_time",e.target.value)} />
                          <button className="cl-slot-remove" onClick={() => removeSlot(i)}>✕</button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                <button className="cl-add-slot" onClick={addSlot}>+ Add Slot</button>
              </div>

              <div className="cl-modal-actions">
                <button className="cl-btn cl-btn-ghost" onClick={() => setTab("details")}>Cancel</button>
                <button className="cl-btn cl-btn-primary" onClick={handleSave} disabled={saving}>
                  {saving ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AllClassesPage() {
  const [classes,  setClasses]  = useState([]);
  const [tutors,   setTutors]   = useState([]);
  const [rooms,    setRooms]    = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selected, setSelected] = useState(null);
  const [counts,   setCounts]   = useState({});
  const [toast,    setToast]    = useState("");

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 2500); };

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    try {
      const [clsRes, tutRes, roomRes, subRes] = await Promise.all([
        axios.get(`${API}/classes/`,  getHeaders()),
        axios.get(`${API}/tutors/`,   getHeaders()),
        axios.get(`${API}/rooms/`,    getHeaders()),
        axios.get(`${API}/subjects/`, getHeaders()),
      ]);
      setClasses(clsRes.data);
      setTutors(tutRes.data);
      setRooms(roomRes.data);
      setSubjects(subRes.data.filter(s => s.is_active));

      const countMap = {};
      await Promise.all(clsRes.data.map(async (c) => {
        try {
          const r = await axios.get(`${API}/classes/${c.id}/students`, getHeaders());
          countMap[c.id] = r.data.length;
        } catch { countMap[c.id] = 0; }
      }));
      setCounts(countMap);
    } catch {}
  };

  const handleUpdated = (updated) => {
    setClasses(prev => prev.map(c => c.id === updated.id ? updated : c));
    setSelected(updated);
  };

  return (
    <>
      <style>{styles}</style>
      <div className="cl-page">
        <div className="cl-header">
          <div>
            <h2>All Classes</h2>
            <p>Click a class to view details, manage schedule and enroll students.</p>
          </div>
          <a href="/admin/register">
            <button className="cl-btn cl-btn-primary">+ Add Class</button>
          </a>
        </div>

        {classes.length === 0 ? (
          <div className="cl-empty">No classes yet. Add one via Registration.</div>
        ) : (
          <div className="cl-grid">
            {classes.map(cls => {
              const tutor = tutors.find(t => t.id === cls.tutor_id);
              const room  = rooms.find(r => r.id === cls.room_id);
              const count = counts[cls.id] || 0;
              const capPct = Math.min(100, Math.round((count / cls.max_students) * 100));
              const capColor = capPct >= 100 ? "#ef4444" : capPct >= 80 ? "#f59e0b" : "#10b981";
              return (
                <div key={cls.id} className="cl-card" onClick={() => setSelected(cls)}>
                  <div className="cl-card-top">
                    <span className="cl-subject">{cls.subject}</span>
                    <span className="cl-level">{cls.level}</span>
                  </div>
                  <div className="cl-card-meta">
                    <span className="cl-meta-item">
                      <span className="cl-meta-icon">👤</span>
                      {tutor?.user?.full_name || <span style={{color:"#d1d5db"}}>No tutor</span>}
                    </span>
                    <span className="cl-meta-item">
                      <span className="cl-meta-icon">🚪</span>
                      {room ? room.name : <span style={{color:"#d1d5db"}}>No room</span>}
                    </span>
                  </div>
                  <div className="cl-schedules">
                    <ScheduleBadges schedules={cls.schedules} />
                  </div>
                  <div className="cl-footer">
                    <div className="cl-cap-bar">
                      <div className="cl-cap-fill">
                        <div className="cl-cap-fill-inner" style={{width:`${capPct}%`, background:capColor}} />
                      </div>
                    </div>
                    <span className="cl-enrolled" style={{color:capColor}}>
                      {count}/{cls.max_students} students
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {selected && (
        <ClassModal
          cls={selected}
          tutors={tutors}
          rooms={rooms}
          subjects={subjects}
          onClose={() => { setSelected(null); fetchAll(); }}
          showToast={showToast}
          onUpdated={handleUpdated}
        />
      )}

      {toast && <div className="cl-toast">{toast}</div>}
    </>
  );
}
