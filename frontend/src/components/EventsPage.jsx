import React, { useState, useEffect } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const EVENT_TYPES = [
  { value: "exam",     label: "Exam / Assessment", icon: "📝", color: "#ef4444", bg: "#fef2f2" },
  { value: "holiday",  label: "Public Holiday",    icon: "🏖️", color: "#f59e0b", bg: "#fffbeb" },
  { value: "meeting",  label: "Meeting",            icon: "👥", color: "#3b82f6", bg: "#eff6ff" },
  { value: "closure",  label: "Centre Closure",    icon: "🔒", color: "#6b7280", bg: "#f9fafb" },
  { value: "other",    label: "Other",              icon: "📌", color: "#8b5cf6", bg: "#f5f3ff" },
];

const typeInfo = (val) =>
  EVENT_TYPES.find(t => t.value === val) || EVENT_TYPES[EVENT_TYPES.length - 1];

const fmtDate = (d) => {
  if (!d) return "—";
  return new Date(d + "T00:00:00").toLocaleDateString("en-SG", {
    day: "numeric", month: "short", year: "numeric"
  });
};

const isUpcoming = (ev) => {
  const today = new Date(); today.setHours(0,0,0,0);
  const end = ev.end_date || ev.start_date;
  return new Date(end + "T00:00:00") >= today;
};

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap');

  .ep-page { font-family:'DM Sans',sans-serif; max-width:900px; margin:40px auto; padding:0 24px; }
  .ep-header { margin-bottom:28px; }
  .ep-header h2 { font-size:26px; font-weight:600; color:#111827; margin:0 0 4px; letter-spacing:-0.4px; }
  .ep-header p { font-size:14px; color:#9ca3af; margin:0; }

  .ep-card { background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:24px; margin-bottom:20px; box-shadow:0 1px 4px rgba(0,0,0,0.05); }
  .ep-card-title { font-size:13px; font-weight:600; color:#374151; text-transform:uppercase; letter-spacing:0.08em; margin:0 0 16px; }

  /* Form */
  .ep-form-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .ep-field { display:flex; flex-direction:column; gap:5px; }
  .ep-field.full { grid-column:1/-1; }
  .ep-field label { font-size:12px; font-weight:500; color:#6b7280; }
  .ep-field input, .ep-field select, .ep-field textarea {
    font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px;
    border:1px solid #e5e7eb; border-radius:10px; outline:none;
    background:#f9fafb; color:#111827; transition:border-color 0.15s;
    width:100%; box-sizing:border-box;
  }
  .ep-field input:focus, .ep-field select:focus, .ep-field textarea:focus {
    border-color:#3b82f6; background:#fff;
  }
  .ep-field textarea { resize:vertical; min-height:64px; }

  /* Type chips */
  .ep-type-grid { display:flex; flex-wrap:wrap; gap:8px; }
  .ep-type-chip { font-family:'DM Sans',sans-serif; font-size:12px; font-weight:500;
    padding:5px 12px; border-radius:20px; border:1.5px solid #e5e7eb;
    background:#fff; cursor:pointer; display:flex; align-items:center; gap:5px;
    transition:all 0.15s; color:#6b7280; }
  .ep-type-chip.active { border-color:transparent; }

  /* Filters */
  .ep-toolbar { display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:16px; }
  .ep-filter { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500;
    padding:5px 14px; border-radius:20px; border:1px solid #e5e7eb;
    background:#fff; cursor:pointer; color:#6b7280; transition:all 0.15s; }
  .ep-filter.active { background:#111827; color:#fff; border-color:#111827; }

  /* Event list */
  .ep-event-item { display:flex; gap:14px; align-items:flex-start;
    padding:14px 0; border-bottom:1px solid #f3f4f6; }
  .ep-event-item:last-child { border-bottom:none; }
  .ep-event-icon { width:40px; height:40px; border-radius:10px;
    display:flex; align-items:center; justify-content:center; font-size:18px; flex-shrink:0; }
  .ep-event-body { flex:1; }
  .ep-event-title { font-size:14px; font-weight:600; color:#111827; margin-bottom:3px; }
  .ep-event-meta { font-size:12px; color:#9ca3af; display:flex; gap:10px; align-items:center; flex-wrap:wrap; }
  .ep-event-type-badge { font-size:11px; font-weight:600; padding:2px 8px;
    border-radius:20px; letter-spacing:0.03em; }
  .ep-event-desc { font-size:13px; color:#6b7280; margin-top:4px; }
  .ep-past { opacity:0.5; }
  .ep-actions { display:flex; gap:6px; flex-shrink:0; }
  .ep-btn-icon { width:30px; height:30px; border-radius:8px; border:1px solid #e5e7eb;
    background:#fff; cursor:pointer; display:flex; align-items:center;
    justify-content:center; font-size:13px; transition:background 0.15s; }
  .ep-btn-icon:hover { background:#f3f4f6; }
  .ep-btn-icon.danger:hover { background:#fef2f2; border-color:#fca5a5; }

  /* Modal */
  .ep-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.35); z-index:100;
    display:flex; align-items:center; justify-content:center; }
  .ep-modal { background:#fff; border-radius:20px; padding:28px; width:520px;
    max-width:92vw; box-shadow:0 20px 60px rgba(0,0,0,0.15); max-height:85vh; overflow-y:auto; }
  .ep-modal h3 { font-size:17px; font-weight:600; color:#111827; margin:0 0 18px; }
  .ep-modal-actions { display:flex; gap:10px; justify-content:flex-end; margin-top:20px; }

  .ep-btn { font-family:'DM Sans',sans-serif; font-size:14px; font-weight:500;
    padding:9px 20px; border-radius:10px; border:none; cursor:pointer; transition:opacity 0.15s; }
  .ep-btn-primary { background:#111827; color:#fff; }
  .ep-btn-primary:hover { opacity:0.85; }
  .ep-btn-ghost { background:#f3f4f6; color:#374151; }
  .ep-btn-ghost:hover { background:#e5e7eb; }

  .ep-error { background:#fef2f2; border:1px solid #fecaca; color:#dc2626;
    font-size:13px; padding:10px 14px; border-radius:8px; margin-bottom:14px; }
  .ep-empty { text-align:center; padding:40px 0; color:#9ca3af; font-size:14px; }
  .ep-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff;
    padding:10px 18px; border-radius:10px; font-size:13px; font-weight:500;
    z-index:999; animation:epUp 0.2s ease; }
  @keyframes epUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
  .ep-divider { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase;
    letter-spacing:0.08em; margin:16px 0 8px; }
`;

const emptyForm = {
  title: "", event_type: "exam", start_date: "", end_date: "", description: ""
};

function EventForm({ initial = emptyForm, onSave, onCancel, saving, error, title }) {
  const [form, setForm] = useState(initial);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div>
      <h3>{title}</h3>
      {error && <div className="ep-error">⚠ {error}</div>}

      <div style={{ marginBottom: 14 }}>
        <div className="ep-field" style={{ marginBottom: 10 }}>
          <label>Event Type *</label>
        </div>
        <div className="ep-type-grid">
          {EVENT_TYPES.map(t => (
            <button
              key={t.value}
              type="button"
              className={`ep-type-chip ${form.event_type === t.value ? "active" : ""}`}
              style={form.event_type === t.value
                ? { background: t.bg, borderColor: t.color, color: t.color }
                : {}}
              onClick={() => set("event_type", t.value)}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ep-form-grid">
        <div className="ep-field full">
          <label>Title *</label>
          <input
            placeholder="e.g. PSLE Oral Examinations"
            value={form.title}
            onChange={e => set("title", e.target.value)}
          />
        </div>
        <div className="ep-field">
          <label>Start Date *</label>
          <input type="date" value={form.start_date} onChange={e => set("start_date", e.target.value)} />
        </div>
        <div className="ep-field">
          <label>End Date <span style={{color:"#d1d5db"}}>(leave blank if single day)</span></label>
          <input type="date" value={form.end_date || ""} onChange={e => set("end_date", e.target.value)} />
        </div>
        <div className="ep-field full">
          <label>Description / Notes</label>
          <textarea
            placeholder="Any additional details..."
            value={form.description || ""}
            onChange={e => set("description", e.target.value)}
          />
        </div>
      </div>

      <div className="ep-modal-actions">
        <button className="ep-btn ep-btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="ep-btn ep-btn-primary" onClick={() => onSave(form)} disabled={saving}>
          {saving ? "Saving…" : "Save Event"}
        </button>
      </div>
    </div>
  );
}

export default function EventsPage() {
  const [events,    setEvents]   = useState([]);
  const [filter,    setFilter]   = useState("upcoming"); // upcoming | all | by type
  const [typeFilter,setTypeFilter] = useState("all");
  const [modal,     setModal]    = useState(null);   // null | event obj (for edit)
  const [addForm,   setAddForm]  = useState({ ...emptyForm });
  const [saving,    setSaving]   = useState(false);
  const [error,     setError]    = useState("");
  const [toast,     setToast]    = useState("");

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 2500); };

  useEffect(() => { fetchEvents(); }, []);

  const fetchEvents = () =>
    axios.get(`${API}/events/`, getHeaders())
      .then(r => setEvents(r.data))
      .catch(() => showToast("Failed to load events"));

  const buildPayload = (form) => ({
    title:       form.title,
    event_type:  form.event_type,
    start_date:  form.start_date,
    end_date:    form.end_date || null,
    description: form.description || null,
  });

  const catchError = (err) => {
    const detail = err.response?.data?.detail;
    const msg = Array.isArray(detail)
      ? detail.map(d => d.msg || JSON.stringify(d)).join("; ")
      : detail || err.message || "Failed to save";
    setError(msg);
  };

  // Inline "Quick Add" form — always creates a new event
  const handleAdd = async (form) => {
    setError("");
    if (!form.title.trim()) { setError("Title is required."); return; }
    if (!form.start_date)   { setError("Start date is required."); return; }
    setSaving(true);
    try {
      await axios.post(`${API}/events/`, buildPayload(form), getHeaders());
      showToast("Event added");
      setAddForm({ ...emptyForm });   // reset inline form
      fetchEvents();
    } catch (err) { catchError(err); }
    finally { setSaving(false); }
  };

  // Edit modal — always PATCHes existing event
  const handleEdit = async (form) => {
    setError("");
    if (!form.title.trim()) { setError("Title is required."); return; }
    if (!form.start_date)   { setError("Start date is required."); return; }
    setSaving(true);
    try {
      await axios.patch(`${API}/events/${modal.id}`, buildPayload(form), getHeaders());
      showToast("Event updated");
      setModal(null);
      fetchEvents();
    } catch (err) { catchError(err); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/events/${id}`, getHeaders());
      setEvents(prev => prev.filter(e => e.id !== id));
      showToast("Event removed");
    } catch { showToast("Failed to delete event"); }
  };

  // Filter & group
  const today = new Date(); today.setHours(0,0,0,0);

  let filtered = events.filter(ev => {
    if (typeFilter !== "all" && ev.event_type !== typeFilter) return false;
    if (filter === "upcoming") return isUpcoming(ev);
    return true;
  });

  // Group into upcoming and past
  const upcoming = filtered.filter(isUpcoming)
    .sort((a,b) => a.start_date.localeCompare(b.start_date));
  const past = filtered.filter(ev => !isUpcoming(ev))
    .sort((a,b) => b.start_date.localeCompare(a.start_date));

  const renderEvent = (ev) => {
    const ti = typeInfo(ev.event_type);
    const isPast = !isUpcoming(ev);
    const isSingleDay = !ev.end_date || ev.end_date === ev.start_date;
    return (
      <div key={ev.id} className={`ep-event-item ${isPast ? "ep-past" : ""}`}>
        <div className="ep-event-icon" style={{ background: ti.bg }}>
          {ti.icon}
        </div>
        <div className="ep-event-body">
          <div className="ep-event-title">{ev.title}</div>
          <div className="ep-event-meta">
            <span className="ep-event-type-badge" style={{ background: ti.bg, color: ti.color }}>
              {ti.label}
            </span>
            <span>
              {fmtDate(ev.start_date)}
              {!isSingleDay && ` → ${fmtDate(ev.end_date)}`}
            </span>
          </div>
          {ev.description && <div className="ep-event-desc">{ev.description}</div>}
        </div>
        <div className="ep-actions">
          <button className="ep-btn-icon" title="Edit" onClick={() => { setError(""); setModal(ev); }}>✎</button>
          <button className="ep-btn-icon danger" title="Delete" onClick={() => handleDelete(ev.id)}>🗑</button>
        </div>
      </div>
    );
  };

  return (
    <>
      <style>{styles}</style>
      <div className="ep-page">
        <div className="ep-header">
          <h2>Events & Calendar</h2>
          <p>Manage exams, public holidays, meetings, centre closures and more.</p>
        </div>

        {/* Add event card */}
        <div className="ep-card">
          <p className="ep-card-title">Quick Add Event</p>
          <EventForm
            initial={addForm}
            onSave={handleAdd}
            onCancel={() => { setAddForm({...emptyForm}); setError(""); }}
            saving={saving}
            error={error}
            title=""
          />
        </div>

        {/* Event list */}
        <div className="ep-card">
          <div className="ep-toolbar">
            {/* Upcoming / All toggle */}
            <button
              className={`ep-filter ${filter === "upcoming" ? "active" : ""}`}
              onClick={() => setFilter("upcoming")}
            >Upcoming</button>
            <button
              className={`ep-filter ${filter === "all" ? "active" : ""}`}
              onClick={() => setFilter("all")}
            >All</button>

            <div style={{ width:1, height:20, background:"#e5e7eb", margin:"0 4px" }} />

            {/* Type filter */}
            <button
              className={`ep-filter ${typeFilter === "all" ? "active" : ""}`}
              onClick={() => setTypeFilter("all")}
            >All Types</button>
            {EVENT_TYPES.map(t => (
              <button
                key={t.value}
                className={`ep-filter ${typeFilter === t.value ? "active" : ""}`}
                onClick={() => setTypeFilter(t.value)}
                style={typeFilter === t.value ? {} : {}}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>

          {upcoming.length === 0 && past.length === 0 ? (
            <div className="ep-empty">No events found. Add one above.</div>
          ) : (
            <div>
              {upcoming.length > 0 && (
                <>
                  {filter === "all" && <div className="ep-divider">Upcoming</div>}
                  {upcoming.map(renderEvent)}
                </>
              )}
              {filter === "all" && past.length > 0 && (
                <>
                  <div className="ep-divider">Past</div>
                  {past.map(renderEvent)}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Edit modal */}
      {modal && modal !== "add" && (
        <div className="ep-overlay" onClick={e => e.target === e.currentTarget && setModal(null)}>
          <div className="ep-modal" onClick={e => e.stopPropagation()}>
            <EventForm
              initial={{
                title:       modal.title,
                event_type:  modal.event_type,
                start_date:  modal.start_date,
                end_date:    modal.end_date || "",
                description: modal.description || "",
              }}
              onSave={handleEdit}
              onCancel={() => { setModal(null); setError(""); }}
              saving={saving}
              error={error}
              title="Edit Event"
            />
          </div>
        </div>
      )}

      {toast && <div className="ep-toast">{toast}</div>}
    </>
  );
}