import React, { useState, useEffect } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
});

const todayISO = () => new Date().toISOString().split("T")[0];
const currentMonth = () => new Date().toISOString().slice(0, 7); // "2026-05"

const STATUS_OPTS = [
  { value: "present",  label: "Present",  bg: "#dcfce7", color: "#16a34a" },
  { value: "absent",   label: "Absent",   bg: "#fee2e2", color: "#dc2626" },
  { value: "late",     label: "Late",     bg: "#fef9c3", color: "#ca8a04" },
  { value: "medical",  label: "Medical",  bg: "#dbeafe", color: "#2563eb" },
];

const rateColor     = (r) => r >= 90 ? "#10b981" : r >= 75 ? "#f59e0b" : "#ef4444";
const rateTextColor = (r) => r >= 90 ? "#16a34a" : r >= 75 ? "#ca8a04" : "#dc2626";
const rateBg        = (r) => r >= 90 ? "#dcfce7" : r >= 75 ? "#fef9c3" : "#fee2e2";

/* ── CSS ──────────────────────────────────────────────────────────────────── */
const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap');

  .sa-page { font-family:'DM Sans',sans-serif; max-width:1180px; margin:40px auto; padding:0 24px; }

  .sa-header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:28px; }
  .sa-header h2 { font-size:26px; font-weight:600; color:#111827; margin:0 0 4px; letter-spacing:-0.4px; }
  .sa-header p  { font-size:14px; color:#9ca3af; margin:0; }

  /* Filter bar */
  .sa-filters { background:#fff; border:1px solid #e5e7eb; border-radius:16px;
                 padding:20px 24px; margin-bottom:20px; box-shadow:0 1px 3px rgba(0,0,0,0.04); }
  .sa-filter-row { display:flex; gap:12px; flex-wrap:wrap; align-items:flex-end; }
  .sa-field { display:flex; flex-direction:column; gap:5px; }
  .sa-field label { font-size:12px; font-weight:500; color:#6b7280; }
  .sa-field select, .sa-field input {
    font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px;
    border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb;
    color:#111827; min-width:160px; transition:border-color 0.15s; }
  .sa-field select:focus, .sa-field input:focus { border-color:#3b82f6; background:#fff; }
  .sa-search { flex:1; min-width:200px; }
  .sa-search input { width:100%; box-sizing:border-box; }

  /* Metric row */
  .sa-metrics { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr));
                 gap:12px; margin-bottom:20px; }
  .sa-metric { background:#fff; border:1px solid #e5e7eb; border-radius:14px;
                padding:16px 20px; box-shadow:0 1px 3px rgba(0,0,0,0.04); }
  .sa-metric-val { font-size:26px; font-weight:600; color:#111827; line-height:1; }
  .sa-metric-lbl { font-size:12px; color:#6b7280; margin-top:5px; }

  /* Main table card */
  .sa-table-card { background:#fff; border:1px solid #e5e7eb; border-radius:16px;
                    overflow:hidden; box-shadow:0 1px 3px rgba(0,0,0,0.04); margin-bottom:20px; }
  .sa-table { width:100%; border-collapse:collapse; font-size:13.5px; }
  .sa-table th { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase;
                  letter-spacing:0.07em; padding:16px 16px 12px; text-align:left;
                  border-bottom:1px solid #f3f4f6; white-space:nowrap; }
  .sa-table td { padding:12px 16px; color:#374151; border-bottom:1px solid #f9fafb;
                  vertical-align:middle; }
  .sa-table tr:last-child td { border-bottom:none; }
  .sa-table tbody tr:hover td { background:#fafafa; cursor:pointer; }
  .sa-table tbody tr.at-risk td { background:#fff9f9; }
  .sa-table tbody tr.at-risk:hover td { background:#fef2f2; }

  .sa-pill { font-size:11px; font-weight:600; padding:3px 10px; border-radius:20px; }
  .sa-name { font-weight:500; color:#111827; }
  .sa-mono { font-family:'DM Mono',monospace; font-size:12px; color:#6b7280; }

  /* Rate bar inline */
  .sa-rate-wrap { display:flex; align-items:center; gap:8px; }
  .sa-rate-track { width:72px; height:6px; background:#f3f4f6; border-radius:99px; overflow:hidden; flex-shrink:0; }
  .sa-rate-fill  { height:100%; border-radius:99px; }
  .sa-rate-num   { font-family:'DM Mono',monospace; font-size:12px; font-weight:500; min-width:36px; }

  /* Count chips */
  .sa-counts { display:flex; gap:6px; flex-wrap:wrap; }
  .sa-count-chip { font-size:11px; font-weight:500; padding:2px 8px; border-radius:20px; }

  /* Expand row */
  .sa-detail-row td { padding:0; background:#f9fafb !important; cursor:default !important; }
  .sa-detail-inner { padding:16px 24px 20px; }
  .sa-detail-title { font-size:12px; font-weight:600; color:#9ca3af; text-transform:uppercase;
                      letter-spacing:0.07em; margin:0 0 12px; }
  .sa-session-row { display:flex; align-items:center; gap:12px; padding:8px 0;
                     border-bottom:1px solid #f3f4f6; font-size:13px; }
  .sa-session-row:last-child { border-bottom:none; }

  /* Empty */
  .sa-empty { text-align:center; padding:56px 0; color:#9ca3af; font-size:14px; }

  /* Spinner */
  .sa-spinner { display:inline-block; width:20px; height:20px; border:2px solid #e5e7eb;
                 border-top-color:#3b82f6; border-radius:50%; animation:sa-spin 0.7s linear infinite; }
  @keyframes sa-spin { to { transform:rotate(360deg); } }

  /* Toast */
  .sa-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff;
               padding:10px 18px; border-radius:10px; font-size:13px; font-weight:500;
               z-index:999; animation:sa-up 0.2s ease; }
  @keyframes sa-up { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }

  /* At-risk alert banner */
  .sa-alert-banner { background:#fef2f2; border:1px solid #fecaca; border-radius:12px;
                      padding:12px 18px; margin-bottom:16px; display:flex; align-items:center;
                      gap:10px; font-size:13px; color:#dc2626; }

  .sa-btn { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; padding:8px 16px;
             border-radius:9px; border:none; cursor:pointer; transition:opacity 0.15s; }
  .sa-btn-primary { background:#111827; color:#fff; }
  .sa-btn-primary:hover { opacity:0.85; }
  .sa-btn-ghost { background:#f3f4f6; color:#374151; }
  .sa-btn-ghost:hover { background:#e5e7eb; }
  .sa-btn-sm { font-size:12px; padding:5px 11px; border-radius:7px; }
`;

/* ── Avatar ───────────────────────────────────────────────────────────────── */
const AVATAR_COLORS = [
  ["#dbeafe","#1d4ed8"],["#dcfce7","#166534"],["#fef9c3","#854d0e"],
  ["#fce7f3","#9d174d"],["#ede9fe","#5b21b6"],["#ffedd5","#9a3412"],
];
function Avatar({ name, size = 32 }) {
  const initials = (name || "?").split(" ").map(w => w[0]).join("").slice(0,2).toUpperCase();
  const idx = (name || "").charCodeAt(0) % AVATAR_COLORS.length;
  const [bg, col] = AVATAR_COLORS[idx];
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", background: bg, color: col,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: size * 0.35, fontWeight: 600, flexShrink: 0,
    }}>{initials}</div>
  );
}

/* ── RateBar ──────────────────────────────────────────────────────────────── */
function RateBar({ rate }) {
  return (
    <div className="sa-rate-wrap">
      <div className="sa-rate-track">
        <div className="sa-rate-fill" style={{ width: `${rate}%`, background: rateColor(rate) }} />
      </div>
      <span className="sa-rate-num" style={{ color: rateTextColor(rate) }}>{rate}%</span>
    </div>
  );
}

/* ── StatusPill ───────────────────────────────────────────────────────────── */
function StatusPill({ status }) {
  const o = STATUS_OPTS.find(x => x.value === status);
  if (!o) return <span style={{ color: "#9ca3af", fontSize: 12 }}>—</span>;
  return (
    <span className="sa-pill" style={{ background: o.bg, color: o.color }}>{o.label}</span>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════════════════════════════ */
export default function StudentAttendancePage() {
  const [students,     setStudents]     = useState([]);
  const [classes,      setClasses]      = useState([]);
  const [tutors,       setTutors]       = useState([]);
  const [reports,      setReports]      = useState([]);  // ClassAttendanceSummary[]
  const [loading,      setLoading]      = useState(false);
  const [toast,        setToast]        = useState("");

  // Filters
  const [search,       setSearch]       = useState("");
  const [filterClass,  setFilterClass]  = useState("");
  const [filterTutor,  setFilterTutor]  = useState("");
  const [filterStatus, setFilterStatus] = useState(""); // all | at_risk | perfect
  const [month,        setMonth]        = useState(currentMonth());

  // Expanded student drill-down
  const [expanded,     setExpanded]     = useState(null); // student_id
  const [drillData,    setDrillData]    = useState({});   // student_id → report data

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 3000); };

  // On mount: fetch classes+tutors first, then load reports using the fetched classes
  // (avoids the race condition where loadReports runs before classes state is set)
  useEffect(() => {
    const init = async () => {
      try {
        const [clsRes, tutRes] = await Promise.all([
          axios.get(`${API}/classes/`, getHeaders()),
          axios.get(`${API}/tutors/`,  getHeaders()),
        ]);
        const activeClasses = clsRes.data.filter(c => c.is_active);
        setClasses(activeClasses);
        setTutors(tutRes.data);
        await loadReports({ classList: activeClasses, currentMonth: month, currentFilterClass: "" });
      } catch {
        showToast("Error loading data");
      }
    };
    init();
  }, []);

  // Re-run when month or filterClass changes (classes already in state by then)
  useEffect(() => {
    if (classes.length > 0) {
      loadReports({ classList: classes, currentMonth: month, currentFilterClass: filterClass });
    }
  }, [month, filterClass]);

  const loadReports = async ({ classList, currentMonth: mon, currentFilterClass: fc }) => {
    setLoading(true);
    setReports([]);
    try {
      const [yr, mo] = mon.split("-").map(Number);
      const from_date = `${mon}-01`;
      const lastDay   = new Date(yr, mo, 0).getDate();
      const to_date   = `${mon}-${String(lastDay).padStart(2, "0")}`;

      const targetClasses = fc
        ? classList.filter(c => c.id === Number(fc))
        : classList;

      const results = await Promise.all(
        targetClasses.map(cls =>
          axios.get(
            `${API}/attendance/report/class/${cls.id}?from_date=${from_date}&to_date=${to_date}`,
            getHeaders()
          ).then(r => r.data).catch(() => null)
        )
      );
      setReports(results.filter(Boolean));
    } catch {
      showToast("Error loading reports");
    } finally {
      setLoading(false);
    }
  };

  // Flatten all student summaries across all class reports
  const allStudentRows = reports.flatMap(report =>
    report.students.map(s => ({
      ...s,
      class_id: report.class_id,
      subject: report.subject,
      level: report.level,
      tutor_id: classes.find(c => c.id === report.class_id)?.tutor_id,
    }))
  );

  // Apply filters
  const filtered = allStudentRows.filter(row => {
    if (search) {
      const q = search.toLowerCase();
      if (!row.student_name.toLowerCase().includes(q) &&
          !(row.admission_no || "").toLowerCase().includes(q)) return false;
    }
    if (filterClass && row.class_id !== Number(filterClass)) return false;
    if (filterTutor && row.tutor_id !== Number(filterTutor)) return false;
    if (filterStatus === "at_risk" && row.attendance_rate >= 75) return false;
    if (filterStatus === "perfect" && row.attendance_rate < 100) return false;
    return true;
  });

  // Metrics
  const totalSessions = reports.reduce((a, r) => a + r.total_sessions, 0);
  const atRiskCount   = filtered.filter(r => r.attendance_rate < 75).length;
  const avgRate       = filtered.length
    ? Math.round(filtered.reduce((a, r) => a + r.attendance_rate, 0) / filtered.length)
    : 0;
  const perfectCount  = filtered.filter(r => r.attendance_rate === 100).length;

  // Drill-down: load per-student detail
  const toggleExpand = async (studentId) => {
    if (expanded === studentId) { setExpanded(null); return; }
    setExpanded(studentId);
    if (drillData[studentId]) return; // already loaded
    try {
      const res = await axios.get(`${API}/attendance/report/student/${studentId}`, getHeaders());
      setDrillData(prev => ({ ...prev, [studentId]: res.data }));
    } catch {
      showToast("Could not load student detail");
    }
  };

  const monthLabel = () => {
    const [yr, mo] = month.split("-");
    return new Date(Number(yr), Number(mo) - 1, 1)
      .toLocaleDateString("en-SG", { month: "long", year: "numeric" });
  };

  return (
    <>
      <style>{styles}</style>
      <div className="sa-page">

        {/* Header */}
        <div className="sa-header">
          <div>
            <h2>Student Attendance</h2>
            <p>Monthly overview of student attendance across all classes.</p>
          </div>
          <button className="sa-btn sa-btn-ghost"
            onClick={() => loadReports({ classList: classes, currentMonth: month, currentFilterClass: filterClass })}
            style={{ fontSize: 13 }}>
            ↻ Refresh
          </button>
        </div>

        {/* At-risk banner */}
        {atRiskCount > 0 && !loading && (
          <div className="sa-alert-banner">
            <span style={{ fontSize: 18 }}>⚠️</span>
            <span>
              <strong>{atRiskCount} student{atRiskCount !== 1 ? "s" : ""}</strong> below
              75% attendance in {monthLabel()}.
              {" "}<button className="sa-btn sa-btn-sm"
                style={{ background: "#fecaca", color: "#dc2626", border: "none", marginLeft: 6 }}
                onClick={() => setFilterStatus("at_risk")}>
                Show at-risk only
              </button>
            </span>
          </div>
        )}

        {/* Filters */}
        <div className="sa-filters">
          <p style={{ fontSize: 11, fontWeight: 600, color: "#9ca3af", textTransform: "uppercase",
            letterSpacing: "0.08em", margin: "0 0 14px" }}>Filter</p>
          <div className="sa-filter-row">
            <div className="sa-field sa-search">
              <label>Search student</label>
              <input
                type="text"
                placeholder="Name or admission no…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <div className="sa-field">
              <label>Month</label>
              <input
                type="month"
                value={month}
                max={currentMonth()}
                onChange={e => setMonth(e.target.value)}
              />
            </div>
            <div className="sa-field">
              <label>Class</label>
              <select value={filterClass} onChange={e => setFilterClass(e.target.value)}>
                <option value="">All classes</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>{c.subject} — {c.level}</option>
                ))}
              </select>
            </div>
            <div className="sa-field">
              <label>Tutor</label>
              <select value={filterTutor} onChange={e => setFilterTutor(e.target.value)}>
                <option value="">All tutors</option>
                {tutors.map(t => (
                  <option key={t.id} value={t.id}>{t.user?.full_name}</option>
                ))}
              </select>
            </div>
            <div className="sa-field">
              <label>Attendance</label>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                <option value="">All students</option>
                <option value="at_risk">At risk (&lt;75%)</option>
                <option value="perfect">Perfect (100%)</option>
              </select>
            </div>
            {(search || filterClass || filterTutor || filterStatus) && (
              <button className="sa-btn sa-btn-ghost sa-btn-sm" style={{ alignSelf: "flex-end" }}
                onClick={() => { setSearch(""); setFilterClass(""); setFilterTutor(""); setFilterStatus(""); }}>
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Metrics */}
        <div className="sa-metrics">
          {[
            { val: filtered.length,  lbl: "Students shown",          col: "#111827" },
            { val: `${avgRate}%`,    lbl: "Avg attendance rate",      col: avgRate >= 90 ? "#16a34a" : avgRate >= 75 ? "#ca8a04" : "#dc2626" },
            { val: atRiskCount,      lbl: "At risk (<75%)",           col: atRiskCount > 0 ? "#dc2626" : "#111827" },
            { val: perfectCount,     lbl: "Perfect attendance (100%)", col: "#16a34a" },
            { val: totalSessions,    lbl: "Sessions recorded",        col: "#111827" },
          ].map((m, i) => (
            <div key={i} className="sa-metric">
              <div className="sa-metric-val" style={{ color: m.col }}>{loading ? "—" : m.val}</div>
              <div className="sa-metric-lbl">{m.lbl}</div>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className="sa-table-card">
          {loading ? (
            <div className="sa-empty">
              <div className="sa-spinner" />
              <div style={{ marginTop: 12 }}>Loading attendance data…</div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="sa-empty">
              {reports.length === 0
                ? `No sessions recorded for ${monthLabel()}.`
                : "No students match your filters."}
            </div>
          ) : (
            <table className="sa-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Tutor</th>
                  <th>Sessions</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Late</th>
                  <th>Medical</th>
                  <th>Rate</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered
                  .sort((a, b) => a.attendance_rate - b.attendance_rate)
                  .flatMap(row => {
                    const tutor = tutors.find(t => t.id === row.tutor_id);
                    const isAtRisk = row.attendance_rate < 75;
                    const isExpanded = expanded === row.student_id;
                    const drill = drillData[row.student_id];

                    return [
                      // Main row
                      <tr
                        key={`row-${row.student_id}-${row.class_id}`}
                        className={isAtRisk ? "at-risk" : ""}
                        onClick={() => toggleExpand(row.student_id)}
                      >
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <Avatar name={row.student_name} />
                            <div>
                              <div className="sa-name">{row.student_name}</div>
                              <div className="sa-mono">{row.admission_no || "—"}</div>
                            </div>
                            {isAtRisk && (
                              <span className="sa-pill"
                                style={{ background: "#fee2e2", color: "#dc2626", marginLeft: 4 }}>
                                At risk
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 500, color: "#111827" }}>{row.subject}</div>
                          <div className="sa-mono">{row.level}</div>
                        </td>
                        <td style={{ color: "#6b7280", fontSize: 13 }}>
                          {tutor?.user?.full_name || "—"}
                        </td>
                        <td style={{ textAlign: "center", fontWeight: 500 }}>
                          {row.total_sessions}
                        </td>
                        <td>
                          <span style={{ color: "#16a34a", fontWeight: 600 }}>{row.present}</span>
                        </td>
                        <td>
                          <span style={{ color: "#dc2626", fontWeight: 600 }}>{row.absent}</span>
                        </td>
                        <td>
                          <span style={{ color: "#ca8a04", fontWeight: 600 }}>{row.late}</span>
                        </td>
                        <td>
                          <span style={{ color: "#2563eb", fontWeight: 600 }}>{row.medical}</span>
                        </td>
                        <td>
                          <RateBar rate={row.attendance_rate} />
                        </td>
                        <td>
                          <span style={{ fontSize: 12, color: "#9ca3af" }}>
                            {isExpanded ? "▲" : "▼"}
                          </span>
                        </td>
                      </tr>,

                      // Drill-down row
                      isExpanded && (
                        <tr key={`detail-${row.student_id}`} className="sa-detail-row">
                          <td colSpan={10}>
                            <div className="sa-detail-inner">
                              <p className="sa-detail-title">
                                Session history — {row.student_name}
                              </p>
                              {!drill ? (
                                <div style={{ textAlign: "center", padding: "16px 0" }}>
                                  <div className="sa-spinner" />
                                </div>
                              ) : drill.records.length === 0 ? (
                                <div style={{ fontSize: 13, color: "#9ca3af" }}>
                                  No session records found.
                                </div>
                              ) : (
                                drill.records
                                  .filter(r => !filterClass || r.class_id === Number(filterClass))
                                  .map((r, i) => (
                                    <div key={i} className="sa-session-row">
                                      <span style={{
                                        fontFamily: "'DM Mono',monospace", fontSize: 12,
                                        color: "#6b7280", width: 100, flexShrink: 0,
                                      }}>
                                        {r.session_date}
                                      </span>
                                      <span style={{ flex: 1, color: "#374151" }}>
                                        {r.subject} — {r.level}
                                      </span>
                                      <StatusPill status={r.student_status} />
                                      {r.check_in_time && (
                                        <span style={{
                                          fontFamily: "'DM Mono',monospace", fontSize: 11,
                                          color: "#9ca3af", marginLeft: 8,
                                        }}>
                                          in {r.check_in_time}
                                        </span>
                                      )}
                                      {r.notes && (
                                        <span style={{
                                          fontSize: 12, color: "#9ca3af", marginLeft: 8,
                                          fontStyle: "italic",
                                        }}>
                                          {r.notes}
                                        </span>
                                      )}
                                    </div>
                                  ))
                              )}
                              {/* Mini summary for this student */}
                              {drill && (
                                <div style={{
                                  display: "flex", gap: 10, marginTop: 14, paddingTop: 12,
                                  borderTop: "1px solid #e5e7eb", flexWrap: "wrap",
                                }}>
                                  {[
                                    { key: "present", label: "Present", bg: "#dcfce7", col: "#16a34a" },
                                    { key: "absent",  label: "Absent",  bg: "#fee2e2", col: "#dc2626" },
                                    { key: "late",    label: "Late",    bg: "#fef9c3", col: "#ca8a04" },
                                    { key: "medical", label: "Medical", bg: "#dbeafe", col: "#2563eb" },
                                  ].map(c => (
                                    <span key={c.key} style={{
                                      fontSize: 12, fontWeight: 500, padding: "3px 10px",
                                      borderRadius: 20, background: c.bg, color: c.col,
                                    }}>
                                      {drill.counts[c.key]} {c.label}
                                    </span>
                                  ))}
                                  <span style={{
                                    fontSize: 12, fontWeight: 600, padding: "3px 10px",
                                    borderRadius: 20,
                                    background: rateBg(drill.overall_attendance_rate),
                                    color: rateTextColor(drill.overall_attendance_rate),
                                    marginLeft: "auto",
                                  }}>
                                    Overall {drill.overall_attendance_rate}%
                                  </span>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      ),
                    ].filter(Boolean);
                  })}
              </tbody>
            </table>
          )}
        </div>

        {/* Legend */}
        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap",
          fontSize: 12, color: "#9ca3af", paddingBottom: 40 }}>
          <span>Attendance thresholds:</span>
          {[
            { label: "Good ≥90%",    col: "#16a34a", bg: "#dcfce7" },
            { label: "Watch 75–89%", col: "#ca8a04", bg: "#fef9c3" },
            { label: "At risk <75%", col: "#dc2626", bg: "#fee2e2" },
          ].map(t => (
            <span key={t.label} style={{
              padding: "2px 10px", borderRadius: 20,
              background: t.bg, color: t.col, fontWeight: 500,
            }}>{t.label}</span>
          ))}
          <span style={{ marginLeft: "auto" }}>Click any row to see session detail ▼</span>
        </div>

      </div>

      {toast && <div className="sa-toast">{toast}</div>}
    </>
  );
}
