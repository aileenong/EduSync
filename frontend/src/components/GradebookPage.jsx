import React, { useState, useEffect, useRef, useMemo } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => d ? new Date(d + "T00:00:00").toLocaleDateString("en-SG", { day:"numeric", month:"short", year:"numeric" }) : "—";
const pctColor = (p) => p == null ? "#9ca3af" : p >= 75 ? "#16a34a" : p >= 50 ? "#d97706" : "#dc2626";

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono&display=swap');
  .gb-page { font-family:'DM Sans',sans-serif; max-width:1180px; margin:0 auto; padding:32px 24px 60px; color:#111827; }
  .gb-header { display:flex; justify-content:space-between; align-items:flex-end; gap:16px; margin-bottom:20px; flex-wrap:wrap; }
  .gb-header h2 { font-size:26px; font-weight:600; margin:0 0 4px; }
  .gb-header p { margin:0; color:#9ca3af; font-size:14px; }
  .gb-select { font-family:inherit; font-size:14px; padding:9px 12px; border:1px solid #e5e7eb; border-radius:10px; background:#fff; min-width:260px; }
  .gb-layout { display:grid; grid-template-columns:320px 1fr; gap:20px; align-items:start; }
  @media (max-width:900px) { .gb-layout { grid-template-columns:1fr; } }
  .gb-card { background:#fff; border:1px solid #f3f4f6; border-radius:14px; padding:18px; }
  .gb-card-title { font-size:12px; font-weight:600; color:#6b7280; text-transform:uppercase; letter-spacing:0.07em; margin:0 0 12px; display:flex; justify-content:space-between; align-items:center; }
  .gb-list-item { padding:11px 12px; border-radius:10px; cursor:pointer; border:1px solid transparent; margin-bottom:4px; }
  .gb-list-item:hover { background:#f9fafb; }
  .gb-list-item.active { background:#eff6ff; border-color:#bfdbfe; }
  .gb-list-title { font-weight:500; font-size:14px; display:flex; justify-content:space-between; gap:8px; }
  .gb-list-meta { font-size:12px; color:#9ca3af; margin-top:3px; }
  .gb-pill { font-size:11px; font-weight:600; padding:2px 8px; border-radius:20px; white-space:nowrap; }
  .gb-pill.draft { background:#f3f4f6; color:#6b7280; }
  .gb-pill.pub { background:#dcfce7; color:#16a34a; }
  .gb-btn { font-family:inherit; font-size:13px; font-weight:500; padding:8px 14px; border-radius:10px; border:1px solid #e5e7eb; background:#fff; color:#374151; cursor:pointer; }
  .gb-btn:hover { background:#f9fafb; }
  .gb-btn:disabled { opacity:0.45; cursor:not-allowed; }
  .gb-btn.primary { background:#111827; color:#fff; border-color:#111827; }
  .gb-btn.primary:hover { background:#1f2937; }
  .gb-btn.green { background:#16a34a; color:#fff; border-color:#16a34a; }
  .gb-btn.danger { color:#dc2626; }
  .gb-btn.small { padding:5px 10px; font-size:12px; }
  .gb-form { display:grid; gap:10px; margin-bottom:14px; padding:14px; background:#f9fafb; border-radius:12px; }
  .gb-form label { font-size:12px; color:#6b7280; display:block; margin-bottom:4px; }
  .gb-input { font-family:inherit; font-size:14px; padding:8px 10px; border:1px solid #e5e7eb; border-radius:8px; width:100%; box-sizing:border-box; background:#fff; }
  .gb-input:focus { outline:none; border-color:#3b82f6; box-shadow:0 0 0 3px #3b82f622; }
  .gb-input.bad { border-color:#ef4444; background:#fef2f2; }
  .gb-head { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; margin-bottom:14px; }
  .gb-head h3 { margin:0 0 4px; font-size:19px; font-weight:600; }
  .gb-head-meta { font-size:13px; color:#6b7280; }
  .gb-actions { display:flex; gap:8px; flex-wrap:wrap; }
  .gb-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:16px; }
  .gb-stat { background:#f9fafb; border-radius:10px; padding:10px 12px; }
  .gb-stat-v { font-size:18px; font-weight:600; }
  .gb-stat-l { font-size:11px; color:#9ca3af; text-transform:uppercase; letter-spacing:0.06em; }
  .gb-table { width:100%; border-collapse:collapse; font-size:14px; }
  .gb-table th { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.06em; text-align:left; padding:0 8px 10px; border-bottom:1px solid #f3f4f6; }
  .gb-table td { padding:7px 8px; border-bottom:1px solid #f9fafb; vertical-align:middle; }
  .gb-mono { font-family:'DM Mono',monospace; font-size:12.5px; color:#6b7280; }
  .gb-empty { text-align:center; color:#9ca3af; font-size:14px; padding:40px 0; }
  .gb-banner { font-size:13px; padding:10px 14px; border-radius:10px; margin-bottom:14px; }
  .gb-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff; padding:12px 18px; border-radius:12px; font-size:14px; z-index:999; }
`;

export default function GradebookPage() {
  const [classes,     setClasses]     = useState([]);
  const [classId,     setClassId]     = useState("");
  const [assessments, setAssessments] = useState([]);
  const [selectedId,  setSelectedId]  = useState(null);
  const [book,        setBook]        = useState(null);     // {assessment, rows}
  const [draft,       setDraft]       = useState({});       // student_id -> {score, remarks}
  const [showNew,     setShowNew]     = useState(false);
  const [newForm,     setNewForm]     = useState({ title:"", date:today(), max_score:100 });
  const [editing,     setEditing]     = useState(false);
  const [editForm,    setEditForm]    = useState({});
  const [saving,      setSaving]      = useState(false);
  const [toast,       setToast]       = useState("");
  const scoreRefs = useRef([]);

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 2800); };
  const errMsg = (e, f) => e.response?.data?.detail || f;

  // ── Load classes (tutor: own classes only) ──
  useEffect(() => {
    axios.get(`${API}/classes/`, getHeaders()).then(r => {
      const list = [...r.data].sort((a, b) => `${a.subject}${a.level}`.localeCompare(`${b.subject}${b.level}`));
      setClasses(list);
      if (list.length) setClassId(String(list[0].id));
    }).catch(() => showToast("Failed to load classes"));
  }, []);

  // ── Load assessments for the class ──
  const loadAssessments = (keepId) =>
    axios.get(`${API}/assessments/?class_id=${classId}`, getHeaders()).then(r => {
      setAssessments(r.data);
      const pick = keepId && r.data.find(a => a.id === keepId) ? keepId : (r.data[0]?.id ?? null);
      setSelectedId(pick);
    }).catch(() => showToast("Failed to load assessments"));

  useEffect(() => { if (classId) { setBook(null); loadAssessments(); } }, [classId]);

  // ── Load the gradebook for the selected assessment ──
  const applyBook = (data) => {
    setBook(data);
    const d = {};
    data.rows.forEach(r => { d[r.student_id] = { score: r.score ?? "", remarks: r.remarks ?? "" }; });
    setDraft(d);
    setEditing(false);
  };
  useEffect(() => {
    if (!selectedId) { setBook(null); return; }
    axios.get(`${API}/assessments/${selectedId}/grades`, getHeaders())
      .then(r => applyBook(r.data))
      .catch(e => showToast(errMsg(e, "Failed to load scores")));
  }, [selectedId]);

  // ── Unsaved changes ──
  const dirtyIds = useMemo(() => {
    if (!book) return [];
    return book.rows.filter(r => {
      const d = draft[r.student_id] || {};
      const s = d.score === "" || d.score == null ? null : Number(d.score);
      return s !== (r.score ?? null) || (d.remarks || "") !== (r.remarks || "");
    }).map(r => r.student_id);
  }, [book, draft]);
  const dirty = dirtyIds.length > 0;

  useEffect(() => {
    const h = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const confirmLeave = () => !dirty || window.confirm("You have unsaved scores. Discard them?");

  const max = book?.assessment.max_score ?? 100;
  const badScore = (v) => v !== "" && v != null && (isNaN(Number(v)) || Number(v) < 0 || Number(v) > max);
  const hasBad = book ? book.rows.some(r => badScore(draft[r.student_id]?.score)) : false;

  // ── Actions ──
  const createAssessment = async () => {
    if (!newForm.title.trim()) return showToast("Enter a title");
    try {
      const r = await axios.post(`${API}/assessments/`, {
        class_id: Number(classId), title: newForm.title, date: newForm.date,
        max_score: Number(newForm.max_score) || 100,
      }, getHeaders());
      setShowNew(false);
      setNewForm({ title:"", date:today(), max_score:100 });
      await loadAssessments(r.data.id);
      showToast("Assessment created — enter scores, then Publish");
    } catch (e) { showToast(errMsg(e, "Failed to create")); }
  };

  const saveScores = async () => {
    if (hasBad) return showToast(`Scores must be between 0 and ${max}`);
    setSaving(true);
    try {
      const grades = dirtyIds.map(id => {
        const d = draft[id];
        return { student_id: id, score: d.score === "" ? null : Number(d.score), remarks: d.remarks || null };
      });
      const r = await axios.put(`${API}/assessments/${book.assessment.id}/grades`, { grades }, getHeaders());
      applyBook(r.data);
      setAssessments(as => as.map(a => a.id === r.data.assessment.id ? r.data.assessment : a));
      showToast(`Saved ${grades.length} change${grades.length !== 1 ? "s" : ""}`);
    } catch (e) { showToast(errMsg(e, "Failed to save")); }
    finally { setSaving(false); }
  };

  const togglePublish = async () => {
    const a = book.assessment;
    if (!a.is_published) {
      if (dirty) return showToast("Save your changes before publishing");
      const missing = book.rows.filter(r => r.enrolled && r.score == null).length;
      const msg = missing
        ? `${missing} student${missing !== 1 ? "s have" : " has"} no score yet. Publish anyway? Parents and students will see the scores entered so far.`
        : "Publish these results? Parents and students will be able to see them.";
      if (!window.confirm(msg)) return;
    } else if (!window.confirm("Unpublish? Parents and students will no longer see these results.")) return;
    try {
      const r = await axios.post(`${API}/assessments/${a.id}/${a.is_published ? "unpublish" : "publish"}`, {}, getHeaders());
      setBook(b => ({ ...b, assessment: r.data }));
      setAssessments(as => as.map(x => x.id === r.data.id ? r.data : x));
      showToast(r.data.is_published ? "Published — visible to parents and students" : "Unpublished");
    } catch (e) { showToast(errMsg(e, "Failed")); }
  };

  const saveEdit = async () => {
    try {
      const r = await axios.patch(`${API}/assessments/${book.assessment.id}`, {
        title: editForm.title, date: editForm.date, max_score: Number(editForm.max_score),
      }, getHeaders());
      setBook(b => ({ ...b, assessment: r.data }));
      setAssessments(as => as.map(x => x.id === r.data.id ? r.data : x));
      setEditing(false);
      showToast("Assessment updated");
    } catch (e) { showToast(errMsg(e, "Failed to update")); }
  };

  const deleteAssessment = async () => {
    const a = book.assessment;
    if (!window.confirm(`Delete "${a.title}" and its ${a.graded} score${a.graded !== 1 ? "s" : ""}? This can't be undone.`)) return;
    try {
      await axios.delete(`${API}/assessments/${a.id}`, getHeaders());
      setDraft({});
      await loadAssessments();
      showToast("Assessment deleted");
    } catch (e) { showToast(errMsg(e, "Failed to delete")); }
  };

  const setCell = (id, field, value) => setDraft(d => ({ ...d, [id]: { ...d[id], [field]: value } }));

  const a = book?.assessment;

  return (
    <>
      <style>{styles}</style>
      <div className="gb-page">
        <div className="gb-header">
          <div>
            <h2>Assessments</h2>
            <p>Record scores by class. Parents and students see them only after you publish.</p>
          </div>
          <select className="gb-select" value={classId}
            onChange={e => { if (confirmLeave()) setClassId(e.target.value); }}>
            {classes.length === 0 && <option value="">No classes</option>}
            {classes.map(c => (
              <option key={c.id} value={c.id}>
                {c.subject} ({c.level}){c.tutor_name ? ` · ${c.tutor_name}` : ""}
              </option>
            ))}
          </select>
        </div>

        {classes.length === 0 ? (
          <div className="gb-card gb-empty">You have no classes yet.</div>
        ) : (
          <div className="gb-layout">
            {/* ── Assessment list ── */}
            <div className="gb-card">
              <div className="gb-card-title">
                <span>Assessments ({assessments.length})</span>
                <button className="gb-btn small primary" onClick={() => setShowNew(s => !s)}>
                  {showNew ? "Cancel" : "+ New"}
                </button>
              </div>

              {showNew && (
                <div className="gb-form">
                  <div>
                    <label>Title</label>
                    <input className="gb-input" placeholder="e.g. Term 3 Algebra Test" value={newForm.title} autoFocus
                      onChange={e => setNewForm(f => ({ ...f, title: e.target.value }))}
                      onKeyDown={e => e.key === "Enter" && createAssessment()} />
                  </div>
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 100px", gap:8 }}>
                    <div><label>Date</label>
                      <input type="date" className="gb-input" value={newForm.date}
                        onChange={e => setNewForm(f => ({ ...f, date: e.target.value }))} /></div>
                    <div><label>Max score</label>
                      <input type="number" min="1" className="gb-input" value={newForm.max_score}
                        onChange={e => setNewForm(f => ({ ...f, max_score: e.target.value }))} /></div>
                  </div>
                  <button className="gb-btn primary" onClick={createAssessment}>Create assessment</button>
                </div>
              )}

              {assessments.length === 0 && !showNew && (
                <div className="gb-empty" style={{ padding:"24px 0" }}>No assessments for this class yet.</div>
              )}
              {assessments.map(x => (
                <div key={x.id} className={`gb-list-item ${x.id === selectedId ? "active" : ""}`}
                  onClick={() => { if (x.id !== selectedId && confirmLeave()) setSelectedId(x.id); }}>
                  <div className="gb-list-title">
                    <span>{x.title}</span>
                    <span className={`gb-pill ${x.is_published ? "pub" : "draft"}`}>{x.is_published ? "Published" : "Draft"}</span>
                  </div>
                  <div className="gb-list-meta">
                    {fmtDate(x.date)} · {x.graded}/{x.enrolled} scored
                    {x.average != null && <> · avg <span style={{ color:pctColor(x.average) }}>{x.average}%</span></>}
                  </div>
                </div>
              ))}
            </div>

            {/* ── Gradebook ── */}
            <div className="gb-card">
              {!a ? (
                <div className="gb-empty">Select or create an assessment to enter scores.</div>
              ) : (
                <>
                  <div className="gb-head">
                    {editing ? (
                      <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr 90px auto auto", gap:8, alignItems:"end", flex:1 }}>
                        <div><label style={{ fontSize:12, color:"#6b7280" }}>Title</label>
                          <input className="gb-input" value={editForm.title} onChange={e => setEditForm(f => ({ ...f, title:e.target.value }))} /></div>
                        <div><label style={{ fontSize:12, color:"#6b7280" }}>Date</label>
                          <input type="date" className="gb-input" value={editForm.date} onChange={e => setEditForm(f => ({ ...f, date:e.target.value }))} /></div>
                        <div><label style={{ fontSize:12, color:"#6b7280" }}>Max</label>
                          <input type="number" className="gb-input" value={editForm.max_score} onChange={e => setEditForm(f => ({ ...f, max_score:e.target.value }))} /></div>
                        <button className="gb-btn primary" onClick={saveEdit}>Save</button>
                        <button className="gb-btn" onClick={() => setEditing(false)}>Cancel</button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <h3>{a.title} <span className={`gb-pill ${a.is_published ? "pub" : "draft"}`} style={{ verticalAlign:"middle" }}>{a.is_published ? "Published" : "Draft"}</span></h3>
                          <div className="gb-head-meta">{a.class_label} · {fmtDate(a.date)} · out of {a.max_score}</div>
                        </div>
                        <div className="gb-actions">
                          <button className="gb-btn small" onClick={() => { setEditForm({ title:a.title, date:a.date, max_score:a.max_score }); setEditing(true); }}>Edit</button>
                          <button className="gb-btn small danger" onClick={deleteAssessment}>Delete</button>
                          <button className={`gb-btn small ${a.is_published ? "" : "green"}`} onClick={togglePublish}>
                            {a.is_published ? "Unpublish" : "Publish"}
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {a.is_published
                    ? <div className="gb-banner" style={{ background:"#f0fdf4", color:"#166534" }}>Visible to parents and students. Changes you save appear to them straight away.</div>
                    : <div className="gb-banner" style={{ background:"#f9fafb", color:"#6b7280" }}>Draft — only staff can see these scores until you publish.</div>}

                  <div className="gb-stats">
                    <div className="gb-stat"><div className="gb-stat-v">{a.graded}/{a.enrolled}</div><div className="gb-stat-l">Scored</div></div>
                    <div className="gb-stat"><div className="gb-stat-v" style={{ color:pctColor(a.average) }}>{a.average != null ? `${a.average}%` : "—"}</div><div className="gb-stat-l">Average</div></div>
                    <div className="gb-stat"><div className="gb-stat-v">{a.highest ?? "—"}</div><div className="gb-stat-l">Highest</div></div>
                    <div className="gb-stat"><div className="gb-stat-v">{a.lowest ?? "—"}</div><div className="gb-stat-l">Lowest</div></div>
                  </div>

                  {book.rows.length === 0 ? (
                    <div className="gb-empty">No students are enrolled in this class.</div>
                  ) : (
                    <table className="gb-table">
                      <thead>
                        <tr><th>Student</th><th>Admission</th><th style={{ width:150 }}>Score / {max}</th><th style={{ width:60 }}>%</th><th>Remarks</th></tr>
                      </thead>
                      <tbody>
                        {book.rows.map((r, i) => {
                          const d = draft[r.student_id] || { score:"", remarks:"" };
                          const bad = badScore(d.score);
                          const pct = d.score !== "" && !bad ? Math.round(Number(d.score) / max * 100) : null;
                          const changed = dirtyIds.includes(r.student_id);
                          return (
                            <tr key={r.student_id} style={{ background: changed ? "#fffbeb" : undefined }}>
                              <td style={{ fontWeight:500 }}>
                                {r.full_name || "—"}
                                {!r.enrolled && <span style={{ fontSize:11, color:"#9ca3af", marginLeft:6 }}>(left class)</span>}
                              </td>
                              <td className="gb-mono">{r.admission_no || "—"}</td>
                              <td>
                                <input
                                  ref={el => (scoreRefs.current[i] = el)}
                                  type="number" step="any" min="0" max={max}
                                  className={`gb-input ${bad ? "bad" : ""}`}
                                  style={{ width:110 }}
                                  placeholder="—"
                                  value={d.score}
                                  onChange={e => setCell(r.student_id, "score", e.target.value)}
                                  onKeyDown={e => {
                                    if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); scoreRefs.current[i + 1]?.focus(); }
                                    if (e.key === "ArrowUp") { e.preventDefault(); scoreRefs.current[i - 1]?.focus(); }
                                  }}
                                />
                              </td>
                              <td style={{ color:pctColor(pct), fontWeight:600, fontSize:13 }}>{pct != null ? `${pct}%` : ""}</td>
                              <td>
                                <input className="gb-input" placeholder="Optional"
                                  value={d.remarks}
                                  onChange={e => setCell(r.student_id, "remarks", e.target.value)} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}

                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:16, gap:12 }}>
                    <span style={{ fontSize:13, color: hasBad ? "#dc2626" : "#9ca3af" }}>
                      {hasBad ? `Scores must be between 0 and ${max}.`
                        : dirty ? `${dirtyIds.length} unsaved change${dirtyIds.length !== 1 ? "s" : ""}`
                        : "Tip: press Enter to jump to the next student. Clear a score to remove it."}
                    </span>
                    <div className="gb-actions">
                      {dirty && <button className="gb-btn" onClick={() => applyBook(book)}>Discard</button>}
                      <button className="gb-btn primary" disabled={!dirty || hasBad || saving} onClick={saveScores}>
                        {saving ? "Saving…" : "Save scores"}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      {toast && <div className="gb-toast">{toast}</div>}
    </>
  );
}
