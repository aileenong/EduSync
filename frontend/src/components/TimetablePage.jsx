import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const DAYS      = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const DAY_SHORT = { Monday:"Mon",Tuesday:"Tue",Wednesday:"Wed",Thursday:"Thu",Friday:"Fri",Saturday:"Sat",Sunday:"Sun" };

// Generate time slots from 07:00 to 22:00 in 30-min steps
const TIME_SLOTS = Array.from({ length: 31 }, (_, i) => {
  const h = Math.floor(i / 2) + 7;
  const m = i % 2 === 0 ? "00" : "30";
  return `${String(h).padStart(2,"0")}:${m}`;
});

const LEVEL_GROUPS = {
  All:       null,
  Primary:   ["Primary 1","Primary 2","Primary 3","Primary 4","Primary 5","Primary 6"],
  Secondary: ["Secondary 1","Secondary 2","Secondary 3","Secondary 4","Secondary 5"],
  "JC / IB": ["JC1","JC2","Other"],
};

const SUBJECT_COLORS = [
  "#3b82f6","#8b5cf6","#10b981","#f59e0b","#ef4444",
  "#06b6d4","#ec4899","#84cc16","#f97316","#6366f1",
];

// Assign consistent color per subject name
const subjectColorMap = {};
let colorIdx = 0;
const subjectColor = (subject) => {
  if (!subjectColorMap[subject]) {
    subjectColorMap[subject] = SUBJECT_COLORS[colorIdx % SUBJECT_COLORS.length];
    colorIdx++;
  }
  return subjectColorMap[subject];
};

const toMins = (t) => { const [h,m] = t.split(":").map(Number); return h*60+m; };

const nowMins = () => {
  const n = new Date();
  return n.getHours()*60 + n.getMinutes();
};

const todayName = () => ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][new Date().getDay()];

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');
  * { box-sizing: border-box; }
  .tt-page { font-family:'DM Sans',sans-serif; max-width:1280px; margin:0 auto; padding:32px 24px 60px; background:#f9fafb; min-height:100vh; }
  .tt-header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:24px; flex-wrap:wrap; gap:12px; }
  .tt-header h2 { font-size:26px; font-weight:600; color:#111827; margin:0 0 4px; letter-spacing:-0.4px; }
  .tt-header p { font-size:14px; color:#9ca3af; margin:0; }

  /* Toolbar */
  .tt-toolbar { display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:20px; }
  .tt-filter-btn { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; padding:6px 16px; border-radius:20px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; color:#6b7280; transition:all 0.15s; }
  .tt-filter-btn.active { background:#111827; color:#fff; border-color:#111827; }
  .tt-select { font-family:'DM Sans',sans-serif; font-size:13px; padding:7px 12px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#fff; color:#374151; }
  .tt-toggle { display:flex; background:#f3f4f6; border-radius:10px; padding:3px; gap:2px; }
  .tt-toggle-btn { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; padding:6px 14px; border-radius:8px; border:none; cursor:pointer; background:transparent; color:#6b7280; transition:all 0.15s; }
  .tt-toggle-btn.active { background:#fff; color:#111827; box-shadow:0 1px 4px rgba(0,0,0,0.08); }
  .tt-divider { flex:1; }

  /* Legend */
  .tt-legend { display:flex; gap:12px; flex-wrap:wrap; margin-bottom:16px; align-items:center; }
  .tt-legend-item { display:flex; align-items:center; gap:6px; font-size:12px; color:#6b7280; }
  .tt-legend-dot { width:10px; height:10px; border-radius:3px; }

  /* ── GRID VIEW ── */
  .tt-grid-wrap { overflow-x:auto; border-radius:16px; border:1px solid #e5e7eb; background:#fff; box-shadow:0 1px 4px rgba(0,0,0,0.04); }
  .tt-grid { display:grid; min-width:900px; }
  .tt-grid-header { display:contents; }
  .tt-time-col { width:64px; }
  .tt-grid-cell-head {
    padding:12px 8px; font-size:12px; font-weight:600; color:#374151;
    text-align:center; background:#f9fafb; border-bottom:1px solid #f3f4f6;
    position:sticky; top:0; z-index:2;
  }
  .tt-grid-cell-head.today { background:#f0fdf4; color:#16a34a; }
  .tt-time-label {
    padding:0 8px; font-family:'DM Mono',monospace; font-size:11px; color:#9ca3af;
    text-align:right; border-right:1px solid #f3f4f6; border-bottom:1px solid #f9fafb;
    display:flex; align-items:flex-start; padding-top:4px; min-height:32px;
    position:sticky; left:0; background:#fff; z-index:1;
  }
  .tt-day-col {
    border-right:1px solid #f3f4f6; border-bottom:1px solid #f9fafb;
    min-height:32px; position:relative; transition:background 0.1s;
  }
  .tt-day-col.today-col { background:#fafffe; }
  .tt-day-col:last-child { border-right:none; }
  .tt-now-line { position:absolute; left:0; right:0; height:2px; background:#ef4444; z-index:3; }
  .tt-now-dot { position:absolute; left:-4px; top:-4px; width:8px; height:8px; background:#ef4444; border-radius:50%; }
  .tt-class-block {
    position:absolute; left:2px; right:2px; border-radius:8px; padding:4px 7px;
    cursor:pointer; overflow:hidden; transition:opacity 0.15s, transform 0.1s;
    z-index:2;
  }
  .tt-class-block:hover { opacity:0.9; transform:scale(1.02); z-index:4; }
  .tt-block-subject { font-size:11px; font-weight:600; color:#fff; line-height:1.2; }
  .tt-block-meta { font-size:10px; color:rgba(255,255,255,0.8); margin-top:1px; }

  /* ── LIST VIEW ── */
  .tt-list { display:flex; flex-direction:column; gap:16px; }
  .tt-day-section { background:#fff; border:1px solid #e5e7eb; border-radius:14px; overflow:hidden; box-shadow:0 1px 4px rgba(0,0,0,0.04); }
  .tt-day-header { padding:14px 20px; background:#f9fafb; display:flex; align-items:center; gap:12px; border-bottom:1px solid #f3f4f6; }
  .tt-day-dot { width:32px; height:32px; border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:700; flex-shrink:0; }
  .tt-day-name { font-size:15px; font-weight:600; color:#111827; }
  .tt-day-count { font-size:12px; color:#9ca3af; }
  .tt-day-today-badge { font-size:11px; font-weight:600; background:#dcfce7; color:#16a34a; padding:2px 10px; border-radius:20px; }
  .tt-day-empty { padding:16px 20px; font-size:13px; color:#d1d5db; }
  .tt-class-row { display:flex; align-items:center; gap:14px; padding:12px 20px; border-bottom:1px solid #f9fafb; transition:background 0.12s; cursor:pointer; }
  .tt-class-row:hover { background:#fafafa; }
  .tt-class-row:last-child { border-bottom:none; }
  .tt-class-row.current { background:#f0fdf4; }
  .tt-time-badge { font-family:'DM Mono',monospace; font-size:12px; color:#6b7280; width:110px; flex-shrink:0; }
  .tt-subject-dot { width:10px; height:10px; border-radius:3px; flex-shrink:0; }
  .tt-class-info { flex:1; }
  .tt-class-subject { font-size:14px; font-weight:600; color:#111827; }
  .tt-class-details { font-size:12px; color:#9ca3af; margin-top:2px; }
  .tt-class-badges { display:flex; gap:6px; flex-shrink:0; }
  .tt-pill { font-size:11px; font-weight:500; padding:3px 9px; border-radius:20px; }
  .tt-room-pill { background:#f3f4f6; color:#6b7280; font-family:'DM Mono',monospace; }
  .tt-enroll-pill { background:#eff6ff; color:#3b82f6; }
  .tt-status-now  { background:#dcfce7; color:#16a34a; }
  .tt-status-soon { background:#fef9c3; color:#ca8a04; }
  .tt-status-done { background:#f3f4f6; color:#9ca3af; }

  /* Student personal view */
  .tt-student-banner { background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:14px 18px; margin-bottom:20px; display:flex; align-items:center; gap:12px; font-size:14px; color:#1d4ed8; }
  .tt-no-classes { text-align:center; padding:60px 0; color:#9ca3af; font-size:14px; }
  .tt-no-classes-icon { font-size:40px; margin-bottom:12px; }

  /* Detail modal */
  .tt-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.35); z-index:100; display:flex; align-items:center; justify-content:center; }
  .tt-modal { background:#fff; border-radius:20px; width:480px; max-width:92vw; box-shadow:0 20px 60px rgba(0,0,0,0.15); overflow:hidden; }
  .tt-modal-header { padding:22px 24px 0; display:flex; justify-content:space-between; align-items:flex-start; }
  .tt-modal-close { background:none; border:none; font-size:20px; cursor:pointer; color:#9ca3af; }
  .tt-modal-body { padding:18px 24px 24px; }
  .tt-modal-row { display:flex; align-items:center; gap:10px; padding:8px 0; border-bottom:1px solid #f9fafb; font-size:14px; color:#374151; }
  .tt-modal-row:last-child { border-bottom:none; }
  .tt-modal-label { font-size:12px; color:#9ca3af; width:80px; flex-shrink:0; }
`;

// ── Class detail modal ─────────────────────────────────────
function ClassModal({ cls, slot, tutorMap, roomMap, enrollCounts, childTags, onClose }) {
  const tutor = tutorMap[cls.tutor_id];
  const room  = roomMap[cls.room_id];
  const color = subjectColor(cls.subject);
  const enrolled = enrollCounts ? (enrollCounts[cls.id] || 0) : 0;
  const forKids  = childTags?.[cls.id];

  return (
    <div className="tt-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="tt-modal">
        <div className="tt-modal-header">
          <div>
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:6 }}>
              <div style={{ width:14, height:14, borderRadius:4, background:color, flexShrink:0 }} />
              <span style={{ fontSize:19, fontWeight:600, color:"#111827" }}>{cls.subject}</span>
            </div>
            <span style={{ fontSize:13, background:"#f3f4f6", color:"#6b7280", padding:"2px 10px", borderRadius:20, fontFamily:"monospace" }}>
              {cls.level}
            </span>
          </div>
          <button className="tt-modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="tt-modal-body">
          {slot && (
            <div className="tt-modal-row">
              <span className="tt-modal-label">Time</span>
              <span style={{ fontFamily:"monospace", fontSize:13 }}>{slot.day_of_week} · {slot.start_time} – {slot.end_time}</span>
            </div>
          )}
          <div className="tt-modal-row">
            <span className="tt-modal-label">Tutor</span>
            <span>{tutor?.user?.full_name || "—"}</span>
          </div>
          <div className="tt-modal-row">
            <span className="tt-modal-label">Room</span>
            <span>{room ? `${room.name}${room.floor ? ` · ${room.floor}` : ""}` : "—"}</span>
          </div>
          {forKids && (
            <div className="tt-modal-row">
              <span className="tt-modal-label">For</span>
              <span>{forKids.join(", ")}</span>
            </div>
          )}
          {enrollCounts && <div className="tt-modal-row">
            <span className="tt-modal-label">Enrolled</span>
            <span>{enrolled} / {cls.max_students} students</span>
            <div style={{ flex:1, marginLeft:8, background:"#f3f4f6", borderRadius:99, height:6, overflow:"hidden" }}>
              <div style={{
                height:"100%", borderRadius:99,
                width:`${Math.min(100,(enrolled/cls.max_students)*100)}%`,
                background: enrolled/cls.max_students > 0.9 ? "#ef4444" : enrolled/cls.max_students > 0.7 ? "#f59e0b" : "#10b981",
              }} />
            </div>
          </div>}
          {cls.schedules?.length > 1 && (
            <div className="tt-modal-row" style={{ alignItems:"flex-start" }}>
              <span className="tt-modal-label">All slots</span>
              <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                {cls.schedules.map((s,i) => (
                  <span key={i} style={{ fontSize:12, background:"#f3f4f6", color:"#374151", padding:"2px 10px", borderRadius:20, fontFamily:"monospace" }}>
                    {DAY_SHORT[s.day_of_week]} {s.start_time}–{s.end_time}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Grid view ──────────────────────────────────────────────
function GridView({ slots, tutorMap, roomMap, enrollCounts, onSelect }) {
  const today    = todayName();
  const nm       = nowMins();
  const gridStart = toMins("07:00");
  const gridEnd   = toMins("22:00");
  const totalMins = gridEnd - gridStart;
  const ROW_H     = 32; // px per 30 mins

  // For each day build list of {cls, slot}
  const daySlots = {};
  DAYS.forEach(d => { daySlots[d] = []; });
  slots.forEach(({ cls, slot }) => {
    if (daySlots[slot.day_of_week]) daySlots[slot.day_of_week].push({ cls, slot });
  });

  // Now line position
  const nowTop = today in daySlots
    ? ((nm - toMins("07:00")) / 30) * ROW_H
    : null;

  const numCols = DAYS.length + 1; // +1 for time column

  return (
    <div className="tt-grid-wrap">
      <div className="tt-grid" style={{ gridTemplateColumns:`64px repeat(${DAYS.length}, 1fr)` }}>
        {/* Header row */}
        <div className="tt-grid-cell-head" style={{ borderRight:"1px solid #f3f4f6" }} />
        {DAYS.map(day => (
          <div key={day} className={`tt-grid-cell-head ${day===today?"today":""}`}
            style={{ borderRight:"1px solid #f3f4f6" }}>
            <div style={{ fontSize:13, fontWeight:700 }}>{DAY_SHORT[day]}</div>
            <div style={{ fontSize:11, fontWeight:400, color:day===today?"#16a34a":"#9ca3af" }}>{day}</div>
          </div>
        ))}

        {/* Time rows */}
        {TIME_SLOTS.map((time, ti) => (
          <React.Fragment key={time}>
            <div className="tt-time-label">{time.endsWith(":00") ? time : ""}</div>
            {DAYS.map(day => {
              const isToday = day === today;
              const slotItems = daySlots[day].filter(({ slot }) => {
                const st = toMins(slot.start_time);
                const et = toMins(slot.end_time);
                const rowStart = toMins(time);
                const rowEnd   = rowStart + 30;
                return st < rowEnd && et > rowStart && st >= rowStart;
              });

              return (
                <div key={day} className={`tt-day-col ${isToday?"today-col":""}`}
                  style={{ height:ROW_H, position:"relative" }}>

                  {/* Now line */}
                  {isToday && nowTop !== null && (() => {
                    const rowStart = toMins(time);
                    const rowEnd   = rowStart + 30;
                    if (nm >= rowStart && nm < rowEnd) {
                      const topOff = ((nm - rowStart) / 30) * ROW_H;
                      return (
                        <div className="tt-now-line" style={{ top:topOff }}>
                          <div className="tt-now-dot" />
                        </div>
                      );
                    }
                    return null;
                  })()}

                  {slotItems.map(({ cls, slot }, i) => {
                    const st    = toMins(slot.start_time);
                    const et    = toMins(slot.end_time);
                    const dur   = et - st;
                    const height = (dur / 30) * ROW_H - 4;
                    const color = subjectColor(cls.subject);
                    const tutor = tutorMap[cls.tutor_id];
                    return (
                      <div key={i} className="tt-class-block"
                        style={{ background:color, top:2, height }}
                        onClick={() => onSelect({ cls, slot })}>
                        <div className="tt-block-subject">{cls.subject}</div>
                        {height > 28 && (
                          <div className="tt-block-meta">
                            {slot.start_time}–{slot.end_time}
                            {tutor && ` · ${tutor.user?.full_name?.split(" ")[0]}`}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

// ── List view ──────────────────────────────────────────────
function ListView({ slots, tutorMap, roomMap, enrollCounts, childTags, onSelect }) {
  const today = todayName();
  const nm    = nowMins();
  const DAY_COLORS = {
    Monday:"#3b82f6",Tuesday:"#8b5cf6",Wednesday:"#10b981",
    Thursday:"#f59e0b",Friday:"#ef4444",Saturday:"#06b6d4",Sunday:"#6b7280"
  };

  const byDay = {};
  DAYS.forEach(d => { byDay[d] = []; });
  slots.forEach(item => { byDay[item.slot.day_of_week]?.push(item); });
  DAYS.forEach(d => { byDay[d].sort((a,b) => a.slot.start_time.localeCompare(b.slot.start_time)); });

  const activeDays = DAYS.filter(d => byDay[d].length > 0);

  return (
    <div className="tt-list">
      {activeDays.length === 0 && (
        <div className="tt-no-classes">
          <div className="tt-no-classes-icon">📅</div>
          No classes scheduled.
        </div>
      )}
      {activeDays.map(day => {
        const isToday = day === today;
        const color   = DAY_COLORS[day];
        return (
          <div key={day} className="tt-day-section">
            <div className="tt-day-header">
              <div className="tt-day-dot" style={{ background:color+"18", color }}>
                {DAY_SHORT[day].slice(0,2).toUpperCase()}
              </div>
              <span className="tt-day-name">{day}</span>
              <span className="tt-day-count">{byDay[day].length} class{byDay[day].length!==1?"es":""}</span>
              {isToday && <span className="tt-day-today-badge">Today</span>}
            </div>

            {byDay[day].length === 0
              ? <div className="tt-day-empty">No classes</div>
              : byDay[day].map(({ cls, slot }, i) => {
                  const tutor   = tutorMap[cls.tutor_id];
                  const room    = roomMap[cls.room_id];
                  const color   = subjectColor(cls.subject);
                  const st      = toMins(slot.start_time);
                  const et      = toMins(slot.end_time);
                  const isCur   = isToday && nm >= st && nm < et;
                  const isSoon  = isToday && st > nm && st - nm <= 30;
                  const isDone  = isToday && nm >= et;
                  const enrolled= enrollCounts ? (enrollCounts[cls.id] || 0) : 0;
                  const kids    = childTags?.[cls.id];

                  return (
                    <div key={i} className={`tt-class-row ${isCur?"current":""}`}
                      onClick={() => onSelect({ cls, slot })}>
                      <span className="tt-time-badge">{slot.start_time} – {slot.end_time}</span>
                      <div className="tt-subject-dot" style={{ background:color }} />
                      <div className="tt-class-info">
                        <div className="tt-class-subject">{cls.subject}</div>
                        <div className="tt-class-details">
                          {cls.level}
                          {tutor && ` · ${tutor.user?.full_name}`}
                          {room  && ` · Room ${room.name}`}
                        </div>
                      </div>
                      <div className="tt-class-badges">
                        {kids && kids.map(k => (
                          <span key={k} className="tt-pill" style={{ background:"#eef2ff", color:"#4f46e5" }}>{k}</span>
                        ))}
                        {room && <span className="tt-pill tt-room-pill">{room.name}</span>}
                        {enrollCounts && <span className="tt-pill tt-enroll-pill">{enrolled}/{cls.max_students}</span>}
                        {isCur  && <span className="tt-pill tt-status-now">Now</span>}
                        {isSoon && <span className="tt-pill tt-status-soon">Soon</span>}
                        {isDone && <span className="tt-pill tt-status-done">Done</span>}
                      </div>
                    </div>
                  );
                })
            }
          </div>
        );
      })}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────
export default function TimetablePage() {
  const role     = localStorage.getItem("role");
  const isAdmin  = role === "admin";
  const isTutor  = role === "tutor";
  const isStudent= role === "student";
  const isParent = role === "parent";

  const [classes,      setClasses]      = useState([]);
  const [tutors,       setTutors]       = useState([]);
  const [rooms,        setRooms]        = useState([]);
  const [enrollCounts, setEnrollCounts] = useState({});
  // Parent / student view: children (or self) with their class IDs and results
  const [family,       setFamily]       = useState([]);
  const [childSel,     setChildSel]     = useState("all");   // "all" | student_id
  const [loading,      setLoading]      = useState(true);

  const [view,         setView]         = useState("list");   // grid | list
  const [levelFilter,  setLevelFilter]  = useState("All");
  const [tutorFilter,  setTutorFilter]  = useState("all");
  const [selected,     setSelected]     = useState(null);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [clsRes, tutRes, roomRes] = await Promise.all([
        axios.get(`${API}/classes/`,  getHeaders()),
        // tutor list is admin-only; others get names from the classes below
        axios.get(`${API}/tutors/`,   getHeaders()).catch(() => ({ data: [] })),
        axios.get(`${API}/rooms/`,    getHeaders()).catch(() => ({ data: [] })),
      ]);
      setClasses(clsRes.data);
      if (isParent || isStudent) {
        const fam = await axios.get(`${API}/students/me/family`, getHeaders())
          .then(r => r.data).catch(() => []);
        setFamily(fam);
        if (fam.length === 1) setChildSel(fam[0].student_id);
      }
      if (tutRes.data.length) {
        setTutors(tutRes.data);
      } else {
        const seen = {};
        clsRes.data.forEach(c => { if (c.tutor_id && !seen[c.tutor_id])
          seen[c.tutor_id] = { id: c.tutor_id, user: { full_name: c.tutor_name } }; });
        setTutors(Object.values(seen));
      }
      setRooms(roomRes.data);

      if (isAdmin || isTutor) {
        const counts = {};
        await Promise.all(clsRes.data.map(async c => {
          try {
            const r = await axios.get(`${API}/classes/${c.id}/students`, getHeaders());
            counts[c.id] = r.data.length;
          } catch { counts[c.id] = 0; }
        }));
        setEnrollCounts(counts);
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const tutorMap = useMemo(() => Object.fromEntries(tutors.map(t => [t.id, t])), [tutors]);
  const roomMap  = useMemo(() => Object.fromEntries(rooms.map(r  => [r.id, r])), [rooms]);

  // Build flat list of {cls, slot} pairs
  const allSlots = useMemo(() => {
    let filtered = classes;

    // Level filter (admin/tutor)
    if ((isAdmin || isTutor) && levelFilter !== "All") {
      const group = LEVEL_GROUPS[levelFilter];
      if (group) filtered = filtered.filter(c => group.includes(c.level));
    }

    // Child filter (parents with several children)
    if ((isParent || isStudent) && childSel !== "all") {
      const kid = family.find(f => f.student_id === childSel);
      if (kid) filtered = filtered.filter(c => kid.class_ids.includes(c.id));
    }

    // Tutor filter (admin only)
    if (isAdmin && tutorFilter !== "all") {
      filtered = filtered.filter(c => String(c.tutor_id) === tutorFilter);
    }

    return filtered.flatMap(cls =>
      (cls.schedules || []).map(slot => ({ cls, slot }))
    );
  }, [classes, levelFilter, tutorFilter, childSel, family]);

  const today = todayName();
  const todaySlots = allSlots.filter(({ slot }) => slot.day_of_week === today);

  const DAY_COLORS = {
    Monday:"#3b82f6",Tuesday:"#8b5cf6",Wednesday:"#10b981",
    Thursday:"#f59e0b",Friday:"#ef4444",Saturday:"#06b6d4",Sunday:"#6b7280"
  };

  // ── Family view helpers ─────────────────────────────────
  const familyView   = isParent || isStudent;
  const firstName    = (n) => (n || "").trim().split(/\s+/)[0] || "Child";
  const selectedKid  = family.find(f => f.student_id === childSel) || null;
  const multiKids    = isParent && family.length > 1;
  const visibleKids  = selectedKid ? [selectedKid] : family;
  // In "All children" view, tag each class with the child(ren) taking it
  const childTags = multiKids && !selectedKid
    ? family.reduce((m, kid) => {
        kid.class_ids.forEach(id => { (m[id] = m[id] || []).push(firstName(kid.full_name)); });
        return m;
      }, {})
    : null;
  const visibleClassCount = new Set(allSlots.map(s => s.cls.id)).size;
  const pageTitle = !familyView ? "Timetable"
    : isStudent ? "My Timetable"
    : selectedKid ? `${firstName(selectedKid.full_name)}'s Timetable`
    : "Children's Timetable";
  const results = visibleKids.flatMap(k => k.results.map(r => ({ ...r, child: k.full_name })))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  // Enrolment counts are only loaded for admin/tutor; hide the "x/15" badges otherwise
  const counts = (isAdmin || isTutor) ? enrollCounts : null;

  return (
    <>
      <style>{styles}</style>
      <div className="tt-page">

        {/* Header */}
        <div className="tt-header">
          <div>
            <h2>{pageTitle}</h2>
            <p>
              {isStudent ? "Your class schedule for the week and your assessment results."
                : isParent ? (selectedKid
                    ? `${selectedKid.full_name}'s class schedule and assessment results.`
                    : "Your children's class schedules and assessment results.")
                : `${classes.length} classes · ${allSlots.length} scheduled slots this week`
              }
            </p>
          </div>
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            {todaySlots.length > 0 && (
              <div style={{
                fontSize:13, color:"#16a34a", background:"#f0fdf4",
                border:"1px solid #bbf7d0", borderRadius:10, padding:"6px 14px",
              }}>
                {todaySlots.length} class{todaySlots.length!==1?"es":""} today
              </div>
            )}
          </div>
        </div>

        {/* Student banner */}
        {/* Child switcher — parents with more than one child */}
        {multiKids && (
          <div className="tt-toolbar" style={{ marginBottom:12 }}>
            <button className={`tt-filter-btn ${childSel==="all"?"active":""}`} onClick={() => setChildSel("all")}>
              All children ({family.length})
            </button>
            {family.map(kid => (
              <button key={kid.student_id}
                className={`tt-filter-btn ${childSel===kid.student_id?"active":""}`}
                onClick={() => setChildSel(kid.student_id)}>
                {kid.full_name}{kid.level ? ` · ${kid.level}` : ""}
              </button>
            ))}
          </div>
        )}

        {isParent && !loading && family.length === 0 && (
          <div className="tt-student-banner">
            <span style={{ fontSize:20 }}>👪</span>
            <span>No child is linked to your account yet. Please contact the centre.</span>
          </div>
        )}

        {familyView && visibleClassCount > 0 && (
          <div className="tt-student-banner">
            <span style={{ fontSize:20 }}>📅</span>
            <span>
              {isStudent ? "You are" : selectedKid ? `${firstName(selectedKid.full_name)} is` : `Your ${family.length} children are`}
              {" "}enrolled in <strong>{visibleClassCount}</strong> class{visibleClassCount!==1?"es":""}
              {todaySlots.length > 0 && ` · ${todaySlots.length} today`}
            </span>
          </div>
        )}

        {/* Toolbar */}
        <div className="tt-toolbar">
          {/* Level filter — admin/tutor only */}
          {(isAdmin || isTutor) && Object.keys(LEVEL_GROUPS).map(lg => (
            <button key={lg} className={`tt-filter-btn ${levelFilter===lg?"active":""}`}
              onClick={() => setLevelFilter(lg)}>
              {lg}
            </button>
          ))}

          {/* Tutor filter — admin only */}
          {isAdmin && (
            <select className="tt-select" value={tutorFilter} onChange={e => setTutorFilter(e.target.value)}>
              <option value="all">All Tutors</option>
              {tutors.map(t => (
                <option key={t.id} value={String(t.id)}>{t.user?.full_name}</option>
              ))}
            </select>
          )}

          <div className="tt-divider" />

          {/* View toggle */}
          <div className="tt-toggle">
            <button className={`tt-toggle-btn ${view==="list"?"active":""}`} onClick={() => setView("list")}>
              ☰ List
            </button>
            <button className={`tt-toggle-btn ${view==="grid"?"active":""}`} onClick={() => setView("grid")}>
              ⊞ Grid
            </button>
          </div>
        </div>

        {/* Legend */}
        {allSlots.length > 0 && (
          <div className="tt-legend">
            {[...new Set(allSlots.map(s => s.cls.subject))].slice(0,8).map(subj => (
              <div key={subj} className="tt-legend-item">
                <div className="tt-legend-dot" style={{ background:subjectColor(subj) }} />
                {subj}
              </div>
            ))}
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div style={{ textAlign:"center", padding:"60px 0", color:"#9ca3af", fontSize:14 }}>
            Loading timetable…
          </div>
        ) : allSlots.length === 0 ? (
          <div className="tt-no-classes">
            <div className="tt-no-classes-icon">
              {isStudent || isParent ? "📚" : "🗓️"}
            </div>
            <div style={{ fontWeight:500, color:"#374151", marginBottom:6 }}>
              {isStudent ? "You're not enrolled in any classes yet."
                : isParent ? (selectedKid ? `${firstName(selectedKid.full_name)} isn't enrolled in any classes yet.` : "Your children aren't enrolled in any classes yet.")
                : "No classes found."}
            </div>
            <div style={{ fontSize:13, color:"#9ca3af" }}>
              {isAdmin
                ? "Add classes via Admin → Registration."
                : isStudent || isParent
                ? "Contact your admin to enrol in classes."
                : "No classes assigned to you yet."}
            </div>
          </div>
        ) : view === "list" ? (
          <ListView
            slots={allSlots}
            tutorMap={tutorMap}
            roomMap={roomMap}
            enrollCounts={counts}
            childTags={childTags}
            onSelect={setSelected}
          />
        ) : (
          <GridView
            slots={allSlots}
            tutorMap={tutorMap}
            roomMap={roomMap}
            enrollCounts={counts}
            onSelect={setSelected}
          />
        )}

        {/* Assessment results — parents and students */}
        {familyView && !loading && family.length > 0 && (
          <div style={{ marginTop:28 }}>
            <h3 style={{ fontSize:17, fontWeight:600, color:"#111827", margin:"0 0 4px" }}>Assessment Results</h3>
            <p style={{ fontSize:13, color:"#9ca3af", margin:"0 0 12px" }}>
              {selectedKid || isStudent ? "Most recent first." : "All children, most recent first."}
            </p>
            {results.length === 0 ? (
              <div className="tt-no-classes" style={{ padding:"28px 0" }}>
                <div style={{ fontSize:13, color:"#9ca3af" }}>No assessment results yet.</div>
              </div>
            ) : (
              <div style={{ background:"#fff", border:"1px solid #f3f4f6", borderRadius:14, overflow:"hidden" }}>
                <table style={{ width:"100%", borderCollapse:"collapse", fontSize:14 }}>
                  <thead>
                    <tr style={{ textAlign:"left", fontSize:11, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.06em" }}>
                      {multiKids && !selectedKid && <th style={{ padding:"12px 16px" }}>Child</th>}
                      <th style={{ padding:"12px 16px" }}>Subject</th>
                      <th style={{ padding:"12px 16px" }}>Assessment</th>
                      <th style={{ padding:"12px 16px" }}>Date</th>
                      <th style={{ padding:"12px 16px", textAlign:"right" }}>Score</th>
                      <th style={{ padding:"12px 16px" }}>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map(r => {
                      const pct = r.max_score ? Math.round((r.score / r.max_score) * 100) : null;
                      const col = pct === null ? "#374151" : pct >= 75 ? "#16a34a" : pct >= 50 ? "#d97706" : "#dc2626";
                      return (
                        <tr key={r.id} style={{ borderTop:"1px solid #f3f4f6" }}>
                          {multiKids && !selectedKid && <td style={{ padding:"11px 16px", color:"#4f46e5" }}>{firstName(r.child)}</td>}
                          <td style={{ padding:"11px 16px" }}>{r.subject || "—"}</td>
                          <td style={{ padding:"11px 16px", fontWeight:500, color:"#111827" }}>{r.title || "—"}</td>
                          <td style={{ padding:"11px 16px", fontFamily:"monospace", fontSize:12.5, color:"#6b7280" }}>
                            {r.date ? new Date(r.date + "T00:00:00").toLocaleDateString("en-SG", { day:"numeric", month:"short", year:"numeric" }) : "—"}
                          </td>
                          <td style={{ padding:"11px 16px", textAlign:"right", whiteSpace:"nowrap" }}>
                            <span style={{ fontWeight:600, color:col }}>{r.score ?? "—"}</span>
                            <span style={{ color:"#9ca3af" }}> / {r.max_score ?? "—"}</span>
                            {pct !== null && <span style={{ color:col, fontSize:12, marginLeft:6 }}>({pct}%)</span>}
                          </td>
                          <td style={{ padding:"11px 16px", color:"#6b7280", fontSize:13 }}>{r.remarks || ""}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Class detail modal */}
        {selected && (
          <ClassModal
            cls={selected.cls}
            slot={selected.slot}
            tutorMap={tutorMap}
            roomMap={roomMap}
            enrollCounts={counts}
            childTags={childTags}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </>
  );
}
