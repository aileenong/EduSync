import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
});

const DAY_NAMES = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const todayName = () => DAY_NAMES[new Date().getDay()];
const todayISO  = () => new Date().toISOString().split("T")[0];

const STATUS_OPTS = [
  { value: "present", label: "Present", bg: "#dcfce7", color: "#16a34a" },
  { value: "absent",  label: "Absent",  bg: "#fee2e2", color: "#dc2626" },
  { value: "late",    label: "Late",    bg: "#fef9c3", color: "#ca8a04" },
  { value: "medical", label: "Medical", bg: "#dbeafe", color: "#2563eb" },
];
const TUTOR_OPTS = [
  { value: "present",    label: "Present",    bg: "#dcfce7", color: "#16a34a" },
  { value: "absent",     label: "Absent",     bg: "#fee2e2", color: "#dc2626" },
  { value: "substitute", label: "Substitute", bg: "#fef9c3", color: "#ca8a04" },
];

const statusStyle = (val, opts) => {
  const o = opts.find(x => x.value === val);
  return o ? { background: o.bg, color: o.color } : { background: "#f3f4f6", color: "#9ca3af" };
};

/* ── CSS ─────────────────────────────────────────────────────────────────── */
const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap');

  .att-page { font-family:'DM Sans',sans-serif; max-width:1100px; margin:40px auto; padding:0 24px; }
  .att-header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:28px; }
  .att-header h2 { font-size:26px; font-weight:600; color:#111827; margin:0 0 4px; letter-spacing:-0.4px; }
  .att-header p  { font-size:14px; color:#9ca3af; margin:0; }

  /* Tabs */
  .att-tabs { display:flex; border-bottom:1px solid #e5e7eb; margin-bottom:24px; gap:4px; }
  .att-tab  { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; padding:10px 18px;
               border:none; background:none; cursor:pointer; color:#9ca3af;
               border-bottom:2px solid transparent; margin-bottom:-1px; transition:all 0.15s; }
  .att-tab.active { color:#111827; border-bottom-color:#111827; }

  /* Buttons */
  .att-btn { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; padding:8px 16px;
              border-radius:9px; border:none; cursor:pointer; transition:opacity 0.15s; }
  .att-btn-primary  { background:#111827; color:#fff; }
  .att-btn-primary:hover  { opacity:0.85; }
  .att-btn-ghost    { background:#f3f4f6; color:#374151; }
  .att-btn-ghost:hover    { background:#e5e7eb; }
  .att-btn-danger   { background:#fef2f2; color:#dc2626; border:1px solid #fecaca; }
  .att-btn-sm { font-size:12px; padding:5px 11px; border-radius:7px; }
  .att-btn:disabled { opacity:0.5; cursor:not-allowed; }

  /* Cards */
  .att-card { background:#fff; border:1px solid #e5e7eb; border-radius:16px;
               padding:22px 24px; box-shadow:0 1px 3px rgba(0,0,0,0.04); margin-bottom:16px; }

  /* Session picker */
  .att-session-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(300px,1fr)); gap:12px; margin-bottom:24px; }
  .att-session-card { background:#fff; border:1px solid #e5e7eb; border-radius:12px; padding:16px 18px;
                       cursor:pointer; transition:box-shadow 0.15s, border-color 0.15s; }
  .att-session-card:hover  { box-shadow:0 4px 14px rgba(0,0,0,0.08); border-color:#d1d5db; }
  .att-session-card.active { border-color:#3b82f6; box-shadow:0 0 0 3px #bfdbfe; }
  .att-session-subject { font-size:15px; font-weight:600; color:#111827; margin-bottom:4px; }
  .att-session-meta    { font-size:12px; color:#6b7280; font-family:'DM Mono',monospace; }

  /* Attendance sheet */
  .att-sheet { background:#fff; border:1px solid #e5e7eb; border-radius:16px; overflow:hidden; }
  .att-sheet-header { padding:20px 24px; border-bottom:1px solid #f3f4f6; display:flex;
                       justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; }
  .att-sheet-title  { font-size:18px; font-weight:600; color:#111827; }
  .att-sheet-sub    { font-size:13px; color:#6b7280; margin-top:3px; }
  .att-sheet-body   { padding:20px 24px; }

  .att-section-label { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase;
                        letter-spacing:0.08em; margin:0 0 10px; }

  /* Tutor row */
  .att-tutor-row { display:flex; align-items:center; gap:14px; padding:14px 16px;
                   background:#f9fafb; border-radius:12px; margin-bottom:20px; flex-wrap:wrap; }
  .att-avatar    { width:38px; height:38px; border-radius:50%; display:flex; align-items:center;
                   justify-content:center; font-size:13px; font-weight:600; flex-shrink:0; }

  /* Status buttons */
  .att-status-group  { display:flex; gap:6px; flex-wrap:wrap; }
  .att-status-btn    { font-family:'DM Sans',sans-serif; font-size:12px; font-weight:500;
                        padding:5px 12px; border-radius:20px; border:1px solid #e5e7eb;
                        cursor:pointer; background:#fff; color:#6b7280; transition:all 0.12s; }
  .att-status-btn:hover { border-color:#d1d5db; }
  .att-status-btn.active { border-color:transparent; }

  /* Student rows */
  .att-student-row   { display:flex; align-items:center; gap:14px; padding:12px 0;
                        border-bottom:1px solid #f9fafb; flex-wrap:wrap; }
  .att-student-row:last-child { border-bottom:none; }
  .att-student-name  { font-size:14px; font-weight:500; color:#111827; }
  .att-student-meta  { font-size:12px; color:#9ca3af; font-family:'DM Mono',monospace; }

  /* Summary bar */
  .att-summary   { display:flex; gap:10px; flex-wrap:wrap; padding:14px 24px;
                   border-top:1px solid #f3f4f6; background:#fafafa; border-radius:0 0 16px 16px; }
  .att-sum-chip  { display:inline-flex; align-items:center; gap:5px; padding:5px 12px;
                   border-radius:20px; font-size:12px; font-weight:500; }

  /* Mark all bar */
  .att-mark-all  { display:flex; align-items:center; gap:8px; padding:10px 0 16px;
                   border-bottom:1px solid #f3f4f6; margin-bottom:12px; }
  .att-mark-all span { font-size:12px; color:#6b7280; margin-right:4px; }

  /* ── Report view ── */
  .att-report-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr));
                      gap:12px; margin-bottom:20px; }
  .att-metric { background:#f9fafb; border-radius:12px; padding:16px 18px; }
  .att-metric-val  { font-size:28px; font-weight:600; color:#111827; line-height:1; }
  .att-metric-lbl  { font-size:12px; color:#6b7280; margin-top:4px; }
  .att-bar-row { display:flex; align-items:center; gap:10px; margin-bottom:12px; }
  .att-bar-name { font-size:13px; color:#374151; flex:1; min-width:0; white-space:nowrap;
                   overflow:hidden; text-overflow:ellipsis; }
  .att-bar-track { width:120px; height:8px; background:#f3f4f6; border-radius:99px; overflow:hidden; flex-shrink:0; }
  .att-bar-fill  { height:100%; border-radius:99px; transition:width 0.5s; }
  .att-bar-pct   { font-family:'DM Mono',monospace; font-size:12px; color:#6b7280; width:40px; text-align:right; flex-shrink:0; }

  /* Report table */
  .att-table { width:100%; border-collapse:collapse; font-size:13.5px; }
  .att-table th { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase;
                   letter-spacing:0.07em; padding:14px 10px 10px; text-align:left;
                   border-bottom:1px solid #f3f4f6; }
  .att-table td { padding:10px 10px; color:#374151; border-bottom:1px solid #f9fafb; }
  .att-table tr:last-child td { border-bottom:none; }
  .att-table tr:hover td { background:#fafafa; }
  .att-pill { font-size:11px; font-weight:600; padding:3px 9px; border-radius:20px; }

  /* Form helpers */
  .att-form-row { display:flex; gap:12px; flex-wrap:wrap; align-items:flex-end; margin-bottom:16px; }
  .att-form-field { display:flex; flex-direction:column; gap:5px; }
  .att-form-field label { font-size:12px; font-weight:500; color:#6b7280; }
  .att-form-field select, .att-form-field input {
    font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px;
    border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb;
    color:#111827; transition:border-color 0.15s; }
  .att-form-field select:focus, .att-form-field input:focus { border-color:#3b82f6; background:#fff; }

  .att-empty { text-align:center; padding:48px 0; color:#9ca3af; font-size:14px; }
  .att-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff;
                padding:10px 18px; border-radius:10px; font-size:13px; font-weight:500;
                z-index:999; animation:slideUp 0.2s ease; }
  @keyframes slideUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }

  .att-spinner { display:inline-block; width:16px; height:16px; border:2px solid #e5e7eb;
                  border-top-color:#3b82f6; border-radius:50%; animation:spin 0.7s linear infinite; }
  @keyframes spin { to { transform:rotate(360deg); } }
`;

/* ── Avatar helper ────────────────────────────────────────────────────────── */
const AVATAR_COLORS = [
  ["#dbeafe","#1d4ed8"],["#dcfce7","#166534"],["#fef9c3","#854d0e"],
  ["#fce7f3","#9d174d"],["#ede9fe","#5b21b6"],["#ffedd5","#9a3412"],
];
function Avatar({ name, size = 38 }) {
  const initials = (name || "?").split(" ").map(w => w[0]).join("").slice(0,2).toUpperCase();
  const idx = (name || "").charCodeAt(0) % AVATAR_COLORS.length;
  const [bg, col] = AVATAR_COLORS[idx];
  return (
    <div className="att-avatar"
      style={{ width: size, height: size, background: bg, color: col }}>
      {initials}
    </div>
  );
}

/* ── StatusButton ────────────────────────────────────────────────────────── */
function StatusBtn({ value, current, opts, onChange }) {
  return (
    <div className="att-status-group">
      {opts.map(o => (
        <button
          key={o.value}
          className={`att-status-btn${current === o.value ? " active" : ""}`}
          style={current === o.value ? { background: o.bg, color: o.color, borderColor: "transparent" } : {}}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ── Percentage bar color ────────────────────────────────────────────────── */
const rateColor = (r) => r >= 90 ? "#10b981" : r >= 75 ? "#f59e0b" : "#ef4444";
const rateTextColor = (r) => r >= 90 ? "#16a34a" : r >= 75 ? "#ca8a04" : "#dc2626";

/* ═══════════════════════════════════════════════════════════════════════════
   TAB 1 — Take Attendance
   ═══════════════════════════════════════════════════════════════════════════ */
function TakeAttendanceTab({ showToast }) {
  const [classes,         setClasses]         = useState([]);
  const [selectedClass,   setSelectedClass]   = useState(null);
  const [sessionDate,     setSessionDate]      = useState(todayISO());
  const [session,         setSession]          = useState(null);   // ClassSession from server
  const [enrollments,     setEnrollments]      = useState([]);     // students in class
  const [tutorStatus,     setTutorStatus]      = useState("present");
  const [studentStatuses, setStudentStatuses] = useState({});     // student_id → status
  const [checkInTimes,    setCheckInTimes]    = useState({});
  const [studentNotes,    setStudentNotes]    = useState({});
  const [loading,         setLoading]          = useState(false);
  const [submitting,      setSubmitting]       = useState(false);
  const [existingRecords, setExistingRecords] = useState([]);      // already-saved rows

  useEffect(() => {
    axios.get(`${API}/classes/`, getHeaders())
      .then(r => setClasses(r.data.filter(c => c.is_active)))
      .catch(() => {});
  }, []);

  // When class or date changes, load or create session + enrollments
  useEffect(() => {
    if (!selectedClass || !sessionDate) return;
    loadOrCreateSession();
  }, [selectedClass, sessionDate]);

  const loadOrCreateSession = async () => {
    setLoading(true);
    setSession(null);
    setExistingRecords([]);
    try {
      // Load enrollments
      const enrRes = await axios.get(`${API}/classes/${selectedClass.id}/students`, getHeaders());
      setEnrollments(enrRes.data);

      // Init status map with null
      const initStatus = {};
      enrRes.data.forEach(e => { initStatus[e.student_id] = null; });
      setStudentStatuses(initStatus);
      setCheckInTimes({});
      setStudentNotes({});
      setTutorStatus("present");

      // Try to find existing session via today's sessions endpoint and filter
      // We'll attempt to POST create; if 409 conflict it already exists
      let sess;
      try {
        // Find slot for selected class on the chosen day
        const chosenDay = DAY_NAMES[new Date(sessionDate + "T00:00:00").getDay()];
        const slot = selectedClass.schedules?.find(s => s.day_of_week === chosenDay)
          || selectedClass.schedules?.[0];

        const res = await axios.post(`${API}/attendance/sessions`, {
          class_id: selectedClass.id,
          session_date: sessionDate,
          start_time: slot?.start_time || "09:00",
          end_time: slot?.end_time || "10:00",
        }, getHeaders());
        sess = res.data;
      } catch (err) {
        if (err.response?.status === 409) {
          // Session already exists — fetch it from today list or use the detail
          const todayRes = await axios.get(`${API}/attendance/sessions/today`, getHeaders());
          sess = todayRes.data.find(s =>
            s.class_id === selectedClass.id && s.session_date === sessionDate
          );
          // If not today, try general approach: fetch existing records
          if (!sess) {
            // Attempt a broader fetch — for non-today dates we infer from records
            showToast("Session already exists — loading saved records");
          }
        } else {
          throw err;
        }
      }

      if (sess) {
        setSession(sess);
        // Load existing records if session was already submitted
        if (sess.status === "completed") {
          const recRes = await axios.get(
            `${API}/attendance/sessions/${sess.id}/records`, getHeaders()
          );
          const saved = recRes.data;
          setExistingRecords(saved);
          const statusMap = {};
          const timeMap   = {};
          const notesMap  = {};
          saved.forEach(r => {
            if (r.student_id) {
              statusMap[r.student_id] = r.student_status;
              timeMap[r.student_id]   = r.check_in_time || "";
              notesMap[r.student_id]  = r.notes || "";
            }
          });
          setStudentStatuses(statusMap);
          setCheckInTimes(timeMap);
          setStudentNotes(notesMap);
        }
      }
    } catch (err) {
      showToast("Error loading session: " + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  const markAll = (status) => {
    const map = {};
    enrollments.forEach(e => { map[e.student_id] = status; });
    setStudentStatuses(map);
  };

  const handleSubmit = async () => {
    if (!session) { showToast("No session loaded"); return; }
    const unmarked = enrollments.filter(e => !studentStatuses[e.student_id]);
    if (unmarked.length > 0) {
      showToast(`${unmarked.length} student(s) not marked yet`);
      return;
    }
    setSubmitting(true);
    try {
      const records = enrollments.map(e => ({
        student_id: e.student_id,
        student_status: studentStatuses[e.student_id],
        check_in_time: checkInTimes[e.student_id] || null,
        notes: studentNotes[e.student_id] || null,
      }));
      await axios.post(
        `${API}/attendance/sessions/${session.id}/submit`,
        { tutor_status: tutorStatus, records },
        getHeaders()
      );
      showToast("Attendance saved ✓");
      setSession(prev => ({ ...prev, status: "completed" }));
    } catch (err) {
      showToast("Error: " + (err.response?.data?.detail || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  // Summary counts
  const counts = { present: 0, absent: 0, late: 0, medical: 0, unmarked: 0 };
  enrollments.forEach(e => {
    const s = studentStatuses[e.student_id];
    if (s && counts[s] !== undefined) counts[s]++;
    else counts.unmarked++;
  });

  return (
    <div>
      {/* Class + date picker */}
      <div className="att-card">
        <p className="att-section-label" style={{marginBottom:14}}>Select class and date</p>
        <div className="att-form-row">
          <div className="att-form-field" style={{flex:1, minWidth:220}}>
            <label>Class</label>
            <select
              value={selectedClass?.id || ""}
              onChange={e => {
                const cls = classes.find(c => c.id === Number(e.target.value));
                setSelectedClass(cls || null);
                setSession(null);
                setEnrollments([]);
              }}
            >
              <option value="">Select a class…</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>
                  {c.subject} — {c.level}
                </option>
              ))}
            </select>
          </div>
          <div className="att-form-field">
            <label>Date</label>
            <input
              type="date"
              value={sessionDate}
              max={todayISO()}
              onChange={e => setSessionDate(e.target.value)}
            />
          </div>
        </div>

        {selectedClass && (
          <div style={{fontSize:13, color:"#6b7280", display:"flex", gap:12, flexWrap:"wrap"}}>
            {selectedClass.schedules?.map((s,i) => (
              <span key={i} style={{
                background:"#eff6ff", color:"#3b82f6",
                padding:"2px 9px", borderRadius:20, fontSize:12, fontWeight:500,
              }}>
                {s.day_of_week} {s.start_time}–{s.end_time}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Attendance sheet */}
      {selectedClass && (
        loading ? (
          <div className="att-card" style={{textAlign:"center", padding:"40px 0"}}>
            <div className="att-spinner" style={{width:24,height:24,borderWidth:3}} />
            <div style={{fontSize:13,color:"#9ca3af",marginTop:10}}>Loading session…</div>
          </div>
        ) : (
          <div className="att-sheet">
            {/* Header */}
            <div className="att-sheet-header">
              <div>
                <div className="att-sheet-title">{selectedClass.subject} — {selectedClass.level}</div>
                <div className="att-sheet-sub">
                  {new Date(sessionDate + "T00:00:00").toLocaleDateString("en-SG", {
                    weekday:"long", day:"numeric", month:"long", year:"numeric"
                  })}
                  {session && (
                    <span style={{
                      marginLeft:10, fontSize:11, fontWeight:600, padding:"2px 8px", borderRadius:20,
                      background: session.status==="completed" ? "#dcfce7" : "#fef9c3",
                      color:      session.status==="completed" ? "#16a34a" : "#ca8a04",
                    }}>
                      {session.status === "completed" ? "Submitted" : "Draft"}
                    </span>
                  )}
                </div>
              </div>
              <div style={{display:"flex", gap:8}}>
                <button className="att-btn att-btn-ghost att-btn-sm"
                  onClick={() => { setSelectedClass(null); setSession(null); setEnrollments([]); }}>
                  Change class
                </button>
                <button
                  className="att-btn att-btn-primary att-btn-sm"
                  onClick={handleSubmit}
                  disabled={submitting || enrollments.length === 0}
                >
                  {submitting ? "Saving…" : session?.status === "completed" ? "Re-submit" : "Submit attendance"}
                </button>
              </div>
            </div>

            <div className="att-sheet-body">
              {/* Tutor row */}
              <p className="att-section-label">Tutor</p>
              <div className="att-tutor-row">
                <Avatar name={selectedClass.tutor?.user?.full_name || "Tutor"} />
                <div style={{flex:1}}>
                  <div style={{fontWeight:500, fontSize:14, color:"#111827"}}>
                    {selectedClass.tutor?.user?.full_name || "—"}
                  </div>
                  <div style={{fontSize:12, color:"#9ca3af"}}>Primary tutor</div>
                </div>
                <StatusBtn
                  value={tutorStatus}
                  current={tutorStatus}
                  opts={TUTOR_OPTS}
                  onChange={setTutorStatus}
                />
              </div>

              {/* Students */}
              <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12}}>
                <p className="att-section-label" style={{margin:0}}>
                  Students ({enrollments.length} enrolled)
                </p>
                <div className="att-mark-all" style={{padding:0, border:"none", margin:0}}>
                  <span>Mark all:</span>
                  {STATUS_OPTS.map(o => (
                    <button key={o.value} className="att-btn att-btn-ghost att-btn-sm"
                      onClick={() => markAll(o.value)}
                      style={{padding:"4px 10px", fontSize:11}}>
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              {enrollments.length === 0 ? (
                <div className="att-empty">No students enrolled in this class.</div>
              ) : (
                enrollments.map(e => {
                  const stu = e.student;
                  const name = stu?.user?.full_name || `Student #${e.student_id}`;
                  const st = studentStatuses[e.student_id];
                  return (
                    <div key={e.student_id} className="att-student-row">
                      <Avatar name={name} size={34} />
                      <div style={{flex:1, minWidth:0}}>
                        <div className="att-student-name">{name}</div>
                        <div className="att-student-meta">
                          {stu?.admission_no} · {stu?.level}
                        </div>
                      </div>
                      <StatusBtn
                        value={st}
                        current={st}
                        opts={STATUS_OPTS}
                        onChange={val => setStudentStatuses(prev => ({...prev, [e.student_id]: val}))}
                      />
                      {/* Check-in time — only show if late */}
                      {st === "late" && (
                        <input
                          type="time"
                          value={checkInTimes[e.student_id] || ""}
                          onChange={ev => setCheckInTimes(prev => ({...prev, [e.student_id]: ev.target.value}))}
                          style={{
                            fontFamily:"'DM Mono',monospace", fontSize:12,
                            padding:"4px 8px", border:"1px solid #e5e7eb",
                            borderRadius:8, outline:"none", background:"#f9fafb",
                            color:"#111827", width:90,
                          }}
                          placeholder="Time in"
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Summary footer */}
            <div className="att-summary">
              {[
                { key:"present", label:"Present", bg:"#dcfce7", col:"#16a34a" },
                { key:"absent",  label:"Absent",  bg:"#fee2e2", col:"#dc2626" },
                { key:"late",    label:"Late",    bg:"#fef9c3", col:"#ca8a04" },
                { key:"medical", label:"Medical", bg:"#dbeafe", col:"#2563eb" },
                { key:"unmarked",label:"Unmarked",bg:"#f3f4f6", col:"#6b7280" },
              ].map(c => (
                <span key={c.key} className="att-sum-chip"
                  style={{background:c.bg, color:c.col}}>
                  <strong style={{fontWeight:600}}>{counts[c.key]}</strong> {c.label}
                </span>
              ))}
            </div>
          </div>
        )
      )}

      {!selectedClass && (
        <div className="att-empty">
          Select a class above to start taking attendance.
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   TAB 2 — Session History
   ═══════════════════════════════════════════════════════════════════════════ */
function SessionHistoryTab({ showToast }) {
  const [classes,       setClasses]       = useState([]);
  const [filterClass,   setFilterClass]   = useState("");
  const [filterFrom,    setFilterFrom]    = useState("");
  const [filterTo,      setFilterTo]      = useState(todayISO());
  const [sessions,      setSessions]      = useState([]);
  const [loading,       setLoading]       = useState(false);
  const [detailSession, setDetailSession] = useState(null);
  const [detailRecords, setDetailRecords] = useState([]);

  useEffect(() => {
    axios.get(`${API}/classes/`, getHeaders())
      .then(r => setClasses(r.data.filter(c => c.is_active)))
      .catch(() => {});
    loadSessions();
  }, []);

  const loadSessions = async () => {
    setLoading(true);
    try {
      // Load today sessions as a proxy; in production you'd have a paginated endpoint
      const res = await axios.get(`${API}/attendance/sessions/today`, getHeaders());
      setSessions(res.data);
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const openDetail = async (sess) => {
    setDetailSession(sess);
    try {
      const res = await axios.get(`${API}/attendance/sessions/${sess.id}/records`, getHeaders());
      setDetailRecords(res.data);
    } catch {
      setDetailRecords([]);
    }
  };

  const filteredSessions = sessions.filter(s => {
    if (filterClass && s.class_id !== Number(filterClass)) return false;
    return true;
  });

  return (
    <div>
      <div className="att-card">
        <p className="att-section-label">Filter sessions</p>
        <div className="att-form-row">
          <div className="att-form-field" style={{flex:1, minWidth:200}}>
            <label>Class</label>
            <select value={filterClass} onChange={e => setFilterClass(e.target.value)}>
              <option value="">All classes</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.subject} — {c.level}</option>)}
            </select>
          </div>
          <div className="att-form-field">
            <label>From</label>
            <input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)} />
          </div>
          <div className="att-form-field">
            <label>To</label>
            <input type="date" value={filterTo} max={todayISO()} onChange={e => setFilterTo(e.target.value)} />
          </div>
          <button className="att-btn att-btn-primary" style={{alignSelf:"flex-end"}} onClick={loadSessions}>
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="att-empty"><div className="att-spinner" /></div>
      ) : filteredSessions.length === 0 ? (
        <div className="att-empty">No sessions found for today.</div>
      ) : (
        <div className="att-sheet">
          <table className="att-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Class</th>
                <th>Time</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredSessions.map(s => {
                const cls = classes.find(c => c.id === s.class_id);
                const statusStyle = s.status === "completed"
                  ? { background:"#dcfce7", color:"#16a34a" }
                  : s.status === "cancelled"
                  ? { background:"#fee2e2", color:"#dc2626" }
                  : { background:"#fef9c3", color:"#ca8a04" };
                return (
                  <tr key={s.id}>
                    <td style={{fontFamily:"'DM Mono',monospace", fontSize:13}}>{s.session_date}</td>
                    <td>
                      <div style={{fontWeight:500, color:"#111827"}}>{cls?.subject || `Class #${s.class_id}`}</div>
                      <div style={{fontSize:12, color:"#9ca3af"}}>{cls?.level}</div>
                    </td>
                    <td style={{fontFamily:"'DM Mono',monospace", fontSize:13}}>
                      {s.start_time}–{s.end_time}
                    </td>
                    <td>
                      <span className="att-pill" style={statusStyle}>
                        {s.status.charAt(0).toUpperCase() + s.status.slice(1)}
                      </span>
                    </td>
                    <td>
                      <button className="att-btn att-btn-ghost att-btn-sm" onClick={() => openDetail(s)}>
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail modal */}
      {detailSession && (
        <div style={{
          position:"fixed", inset:0, background:"rgba(0,0,0,0.4)",
          zIndex:200, display:"flex", alignItems:"center", justifyContent:"center",
        }} onClick={e => e.target === e.currentTarget && setDetailSession(null)}>
          <div style={{
            background:"#fff", borderRadius:20, width:580, maxWidth:"92vw",
            maxHeight:"85vh", overflow:"hidden", display:"flex", flexDirection:"column",
            boxShadow:"0 20px 60px rgba(0,0,0,0.2)",
          }}>
            <div style={{padding:"22px 24px 0", display:"flex", justifyContent:"space-between", alignItems:"flex-start"}}>
              <div>
                <div style={{fontSize:18, fontWeight:600, color:"#111827"}}>
                  {classes.find(c => c.id === detailSession.class_id)?.subject} — Attendance
                </div>
                <div style={{fontSize:13, color:"#6b7280", marginTop:3}}>
                  {detailSession.session_date} · {detailSession.start_time}–{detailSession.end_time}
                </div>
              </div>
              <button onClick={() => setDetailSession(null)}
                style={{background:"none", border:"none", fontSize:20, cursor:"pointer", color:"#9ca3af"}}>✕</button>
            </div>
            <div style={{padding:"16px 24px 24px", overflowY:"auto"}}>
              {detailRecords.length === 0 ? (
                <div className="att-empty">No records saved yet.</div>
              ) : (
                <table className="att-table">
                  <thead>
                    <tr><th>Student</th><th>Status</th><th>Check-in</th><th>Notes</th></tr>
                  </thead>
                  <tbody>
                    {detailRecords.map(r => {
                      const styleObj = statusStyle(r.student_status, STATUS_OPTS);
                      return (
                        <tr key={r.id}>
                          <td>
                            <div style={{fontWeight:500}}>{r.student?.user?.full_name || `#${r.student_id}`}</div>
                            <div style={{fontSize:12,color:"#9ca3af",fontFamily:"monospace"}}>{r.student?.admission_no}</div>
                          </td>
                          <td>
                            <span className="att-pill" style={styleObj}>
                              {r.student_status}
                            </span>
                          </td>
                          <td style={{fontFamily:"monospace", fontSize:12}}>{r.check_in_time || "—"}</td>
                          <td style={{fontSize:12, color:"#6b7280"}}>{r.notes || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   TAB 3 — Reports
   ═══════════════════════════════════════════════════════════════════════════ */
function ReportsTab({ showToast }) {
  const [classes,     setClasses]     = useState([]);
  const [reportClass, setReportClass] = useState("");
  const [fromDate,    setFromDate]    = useState("");
  const [toDate,      setToDate]      = useState(todayISO());
  const [report,      setReport]      = useState(null);
  const [loading,     setLoading]     = useState(false);

  useEffect(() => {
    axios.get(`${API}/classes/`, getHeaders())
      .then(r => setClasses(r.data.filter(c => c.is_active)))
      .catch(() => {});
  }, []);

  const loadReport = async () => {
    if (!reportClass) { showToast("Select a class first"); return; }
    setLoading(true);
    setReport(null);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.append("from_date", fromDate);
      if (toDate)   params.append("to_date",   toDate);
      const res = await axios.get(
        `${API}/attendance/report/class/${reportClass}?${params}`, getHeaders()
      );
      setReport(res.data);
    } catch (err) {
      showToast("Error: " + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  const atRisk = report?.students.filter(s => s.attendance_rate < 75) || [];

  return (
    <div>
      <div className="att-card">
        <p className="att-section-label">Generate report</p>
        <div className="att-form-row">
          <div className="att-form-field" style={{flex:1, minWidth:220}}>
            <label>Class</label>
            <select value={reportClass} onChange={e => setReportClass(e.target.value)}>
              <option value="">Select a class…</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.subject} — {c.level}</option>)}
            </select>
          </div>
          <div className="att-form-field">
            <label>From</label>
            <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} />
          </div>
          <div className="att-form-field">
            <label>To</label>
            <input type="date" value={toDate} max={todayISO()} onChange={e => setToDate(e.target.value)} />
          </div>
          <button className="att-btn att-btn-primary" style={{alignSelf:"flex-end"}} onClick={loadReport}>
            {loading ? "Loading…" : "Generate"}
          </button>
        </div>
      </div>

      {loading && <div className="att-empty"><div className="att-spinner" /></div>}

      {report && (
        <>
          {/* Overview metrics */}
          <div className="att-report-grid">
            {[
              { val: report.total_sessions,              lbl: "Sessions held" },
              { val: `${report.avg_attendance_rate}%`,   lbl: "Avg attendance" },
              { val: report.students.length,             lbl: "Students" },
              { val: atRisk.length,                      lbl: "At risk (<75%)" },
            ].map((m, i) => (
              <div key={i} className="att-metric">
                <div className="att-metric-val" style={{color: i===3 && atRisk.length > 0 ? "#dc2626" : "#111827"}}>
                  {m.val}
                </div>
                <div className="att-metric-lbl">{m.lbl}</div>
              </div>
            ))}
          </div>

          {/* Attendance rate bars */}
          <div className="att-card">
            <p className="att-section-label">Attendance by student</p>
            {report.students.length === 0 ? (
              <div className="att-empty">No enrolled students.</div>
            ) : (
              [...report.students]
                .sort((a, b) => a.attendance_rate - b.attendance_rate)
                .map(s => (
                  <div key={s.student_id} className="att-bar-row">
                    <div className="att-bar-name" title={s.student_name}>{s.student_name}</div>
                    <div className="att-bar-track">
                      <div className="att-bar-fill" style={{
                        width: `${s.attendance_rate}%`,
                        background: rateColor(s.attendance_rate),
                      }} />
                    </div>
                    <div className="att-bar-pct" style={{color: rateTextColor(s.attendance_rate)}}>
                      {s.attendance_rate}%
                    </div>
                    {s.attendance_rate < 75 && (
                      <span style={{
                        fontSize:11, fontWeight:600, padding:"2px 8px", borderRadius:20,
                        background:"#fee2e2", color:"#dc2626", flexShrink:0,
                      }}>Alert</span>
                    )}
                  </div>
                ))
            )}
          </div>

          {/* Detailed table */}
          <div className="att-sheet">
            <table className="att-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Admission No</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Late</th>
                  <th>Medical</th>
                  <th>Rate</th>
                </tr>
              </thead>
              <tbody>
                {[...report.students]
                  .sort((a, b) => a.attendance_rate - b.attendance_rate)
                  .map(s => (
                    <tr key={s.student_id}>
                      <td style={{fontWeight:500, color:"#111827"}}>{s.student_name}</td>
                      <td style={{fontFamily:"monospace", fontSize:12, color:"#6b7280"}}>{s.admission_no || "—"}</td>
                      <td style={{color:"#16a34a", fontWeight:500}}>{s.present}</td>
                      <td style={{color:"#dc2626", fontWeight:500}}>{s.absent}</td>
                      <td style={{color:"#ca8a04", fontWeight:500}}>{s.late}</td>
                      <td style={{color:"#2563eb", fontWeight:500}}>{s.medical}</td>
                      <td>
                        <span className="att-pill" style={{
                          background: rateColor(s.attendance_rate) + "22",
                          color: rateTextColor(s.attendance_rate),
                        }}>
                          {s.attendance_rate}%
                        </span>
                      </td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Main page
   ═══════════════════════════════════════════════════════════════════════════ */
export default function AttendancePage() {
  const [tab,   setTab]   = useState("take");
  const [toast, setToast] = useState("");

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }, []);

  const TABS = [
    { key: "take",    label: "Take attendance" },
    { key: "history", label: "Session history" },
    { key: "reports", label: "Reports" },
  ];

  return (
    <>
      <style>{styles}</style>
      <div className="att-page">
        <div className="att-header">
          <div>
            <h2>Attendance</h2>
            <p>Mark and track student and tutor attendance for each session.</p>
          </div>
        </div>

        <div className="att-tabs">
          {TABS.map(t => (
            <button
              key={t.key}
              className={`att-tab${tab === t.key ? " active" : ""}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "take"    && <TakeAttendanceTab    showToast={showToast} />}
        {tab === "history" && <SessionHistoryTab    showToast={showToast} />}
        {tab === "reports" && <ReportsTab           showToast={showToast} />}
      </div>

      {toast && <div className="att-toast">{toast}</div>}
    </>
  );
}