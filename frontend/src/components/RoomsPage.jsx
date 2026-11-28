import React, { useState, useEffect } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap');
  .rm-page { font-family:'DM Sans',sans-serif; max-width:780px; margin:40px auto; padding:0 24px; }
  .rm-header { margin-bottom:28px; }
  .rm-header h2 { font-size:26px; font-weight:600; color:#111827; margin:0 0 4px; letter-spacing:-0.4px; }
  .rm-header p { font-size:14px; color:#9ca3af; margin:0; }
  .rm-card { background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:24px; margin-bottom:20px; box-shadow:0 1px 4px rgba(0,0,0,0.05); }
  .rm-card-title { font-size:13px; font-weight:600; color:#374151; text-transform:uppercase; letter-spacing:0.08em; margin:0 0 16px; }
  .rm-grid { display:grid; grid-template-columns:1fr 1fr 80px 1fr; gap:10px; align-items:end; }
  .rm-field { display:flex; flex-direction:column; gap:5px; }
  .rm-field label { font-size:12px; font-weight:500; color:#6b7280; }
  .rm-field input { font-family:'DM Sans',sans-serif; font-size:14px; padding:9px 12px; border:1px solid #e5e7eb; border-radius:10px; outline:none; background:#f9fafb; color:#111827; transition:border-color 0.15s; width:100%; box-sizing:border-box; }
  .rm-field input:focus { border-color:#3b82f6; background:#fff; }
  .rm-btn { font-family:'DM Sans',sans-serif; font-size:14px; font-weight:500; padding:9px 16px; border-radius:10px; border:none; cursor:pointer; transition:opacity 0.15s; }
  .rm-btn-primary { background:#111827; color:#fff; width:100%; margin-top:0; padding:10px; }
  .rm-btn-primary:hover { opacity:0.85; }
  .rm-table { width:100%; border-collapse:collapse; }
  .rm-table th { font-size:11px; font-weight:600; color:#9ca3af; text-transform:uppercase; letter-spacing:0.07em; padding:0 12px 10px; text-align:left; border-bottom:1px solid #f3f4f6; }
  .rm-table td { padding:12px; font-size:14px; color:#374151; border-bottom:1px solid #f9fafb; vertical-align:middle; }
  .rm-table tr:last-child td { border-bottom:none; }
  .rm-table tr:hover td { background:#fafafa; }
  .rm-badge { font-family:'DM Mono',monospace; font-size:12px; background:#f3f4f6; color:#6b7280; padding:2px 8px; border-radius:6px; }
  .rm-cap { display:inline-flex; align-items:center; gap:4px; font-size:13px; color:#374151; }
  .rm-actions { display:flex; gap:6px; }
  .rm-btn-icon { width:32px; height:32px; border-radius:8px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; display:flex; align-items:center; justify-content:center; font-size:14px; transition:background 0.15s; }
  .rm-btn-icon:hover { background:#f3f4f6; }
  .rm-btn-icon.danger:hover { background:#fef2f2; border-color:#fca5a5; }
  .rm-edit-input { font-family:'DM Sans',sans-serif; font-size:13px; padding:6px 9px; border:1px solid #bfdbfe; border-radius:8px; outline:none; background:#fff; color:#111827; width:100%; box-sizing:border-box; }
  .rm-edit-row td { background:#f8faff !important; }
  .rm-empty { text-align:center; padding:40px 0; color:#9ca3af; font-size:14px; }
  .rm-error { background:#fef2f2; border:1px solid #fecaca; color:#dc2626; font-size:13px; padding:10px 14px; border-radius:8px; margin-bottom:14px; }
  .rm-toast { position:fixed; bottom:24px; right:24px; background:#111827; color:#fff; padding:10px 18px; border-radius:10px; font-size:13px; font-weight:500; z-index:999; animation:slideUp 0.2s ease; }
  @keyframes slideUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
`;

export default function RoomsPage() {
  const [rooms,   setRooms]   = useState([]);
  const [name,    setName]    = useState("");
  const [cap,     setCap]     = useState(20);
  const [floor,   setFloor]   = useState("");
  const [notes,   setNotes]   = useState("");
  const [branches, setBranches] = useState([]);       // active branches of this centre
  const [branchId, setBranchId] = useState("");
  const multiBranch = branches.length > 1;
  const branchName = (id) => branches.find(b => b.id === id)?.name || "—";
  const [editId,  setEditId]  = useState(null);
  const [editData,setEditData]= useState({});
  const [error,   setError]   = useState("");
  const [toast,   setToast]   = useState("");

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 2500); };

  useEffect(() => { fetchRooms(); }, []);

  const fetchRooms = () =>
    axios.get(`${API}/rooms/`, getHeaders()).then(r => setRooms(r.data)).catch(() => {});
    axios.get(`${API}/centre`, getHeaders())
      .then(r => setBranches(r.data.branches.filter(b => b.is_active)))
      .catch(() => {});

  const addRoom = async () => {
    setError("");
    if (!name.trim()) { setError("Room name is required."); return; }
    try {
      const res = await axios.post(`${API}/rooms/`, { name, capacity: Number(cap), floor, notes, branch_id: branchId ? Number(branchId) : null }, getHeaders());
      setRooms([...rooms, res.data]);
      setName(""); setCap(20); setFloor(""); setNotes("");
      showToast(`Room ${res.data.name} added`);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to add room");
    }
  };

  const saveEdit = async (id) => {
    try {
      const res = await axios.put(`${API}/rooms/${id}`, {
        name: editData.name, capacity: Number(editData.capacity),
        floor: editData.floor, notes: editData.notes,
        ...(editData.branch_id ? { branch_id: Number(editData.branch_id) } : {}),
      }, getHeaders());
      setRooms(rooms.map(r => r.id === id ? res.data : r));
      setEditId(null);
      showToast("Room updated");
    } catch { showToast("Failed to update room"); }
  };

  const deleteRoom = async (id) => {
    try {
      await axios.delete(`${API}/rooms/${id}`, getHeaders());
      setRooms(rooms.filter(r => r.id !== id));
      showToast("Room removed");
    } catch { showToast("Failed to delete room"); }
  };

  return (
    <>
      <style>{styles}</style>
      <div className="rm-page">
        <div className="rm-header">
          <h2>Rooms</h2>
          <p>Manage classrooms and their capacity.</p>
        </div>

        <div className="rm-card">
          <p className="rm-card-title">Add New Room</p>
          {error && <div className="rm-error">⚠ {error}</div>}
          <div className="rm-grid">
            <div className="rm-field">
              <label>Room Name *</label>
              <input placeholder="e.g. A1" value={name} onChange={e => setName(e.target.value)} />
            </div>
            <div className="rm-field">
              <label>Floor / Location</label>
              <input placeholder="e.g. Level 2" value={floor} onChange={e => setFloor(e.target.value)} />
            </div>
            <div className="rm-field">
              <label>Capacity</label>
              <input type="number" min="1" value={cap} onChange={e => setCap(e.target.value)} />
            </div>
            <div className="rm-field">
              <label>Notes</label>
              <input placeholder="e.g. Has projector" value={notes} onChange={e => setNotes(e.target.value)} />
            </div>
            {multiBranch && (
              <div className="rm-field">
                <label>Branch</label>
                <select value={branchId} onChange={e => setBranchId(e.target.value)}
                  style={{ fontFamily:"inherit", fontSize:14, padding:"9px 10px", border:"1px solid #e5e7eb", borderRadius:8, background:"#fff" }}>
                  <option value="">{branches[0]?.name} (default)</option>
                  {branches.slice(1).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            )}
          </div>
          <div style={{marginTop:12}}>
            <button className="rm-btn rm-btn-primary" onClick={addRoom}>+ Add Room</button>
          </div>
        </div>

        <div className="rm-card">
          <p className="rm-card-title">Rooms — {rooms.length}</p>
          {rooms.length === 0 ? (
            <div className="rm-empty">No rooms yet. Add one above.</div>
          ) : (
            <table className="rm-table">
              <thead>
                <tr>
                  <th>Name</th>{multiBranch && <th>Branch</th>}<th>Floor</th><th>Capacity</th><th>Notes</th><th></th>
                </tr>
              </thead>
              <tbody>
                {rooms.map(room => editId === room.id ? (
                  <tr key={room.id} className="rm-edit-row">
                    <td><input className="rm-edit-input" value={editData.name} onChange={e => setEditData({...editData, name: e.target.value})} /></td>
                    {multiBranch && <td>
                      <select className="rm-edit-input" value={editData.branch_id || ""} onChange={e => setEditData({...editData, branch_id: e.target.value})}>
                        {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                      </select>
                    </td>}
                    <td><input className="rm-edit-input" value={editData.floor || ""} onChange={e => setEditData({...editData, floor: e.target.value})} /></td>
                    <td><input className="rm-edit-input" type="number" value={editData.capacity} onChange={e => setEditData({...editData, capacity: e.target.value})} /></td>
                    <td><input className="rm-edit-input" value={editData.notes || ""} onChange={e => setEditData({...editData, notes: e.target.value})} /></td>
                    <td>
                      <div className="rm-actions">
                        <button className="rm-btn" style={{background:"#10b981",color:"#fff",padding:"6px 12px",fontSize:13}} onClick={() => saveEdit(room.id)}>Save</button>
                        <button className="rm-btn" style={{background:"#f3f4f6",color:"#374151",padding:"6px 12px",fontSize:13}} onClick={() => setEditId(null)}>✕</button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <tr key={room.id}>
                    <td><span className="rm-badge">{room.name}</span></td>
                    {multiBranch && <td style={{color:"#6b7280",fontSize:13}}>{branchName(room.branch_id)}</td>}
                    <td style={{color:"#6b7280",fontSize:13}}>{room.floor || "—"}</td>
                    <td><span className="rm-cap">👥 {room.capacity}</span></td>
                    <td style={{color:"#6b7280",fontSize:13}}>{room.notes || "—"}</td>
                    <td>
                      <div className="rm-actions">
                        <button className="rm-btn-icon" onClick={() => { setEditId(room.id); setEditData({...room}); }}>✎</button>
                        <button className="rm-btn-icon danger" onClick={() => deleteRoom(room.id)}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      {toast && <div className="rm-toast">{toast}</div>}
    </>
  );
}
