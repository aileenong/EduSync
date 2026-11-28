import React, { useState } from "react";
import axios from "axios";
import "./MenuConfig.css";

const API = "http://localhost:8000/menu-items";

export default function MenuConfig({ menuItems, setMenuItems }) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [icon, setIcon] = useState("");
  const [sequence, setSequence] = useState("");
  const [editId, setEditId] = useState(null);
  const [editData, setEditData] = useState({});
  const [toast, setToast] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const addMenuItem = async () => {
    if (!name.trim() || !url.trim()) return;
    try {
      const res = await axios.post(`${API}/`, {
        name, url, icon, sequence: Number(sequence) || 0
      });
      const updated = [...menuItems, res.data].sort((a, b) => a.sequence - b.sequence);
      setMenuItems(updated);
      setName(""); setUrl(""); setIcon(""); setSequence("");
      showToast("Menu item added");
    } catch (err) {
      console.error(err);
      showToast("Failed to add item");
    }
  };

  const deleteMenuItem = async (id) => {
    try {
      await axios.delete(`${API}/${id}`);
      setMenuItems(menuItems.filter(i => i.id !== id));
      showToast("Menu item removed");
    } catch (err) {
      console.error(err);
      showToast("Failed to delete item");
    }
  };

  const startEdit = (item) => {
    setEditId(item.id);
    setEditData({ name: item.name, url: item.url, icon: item.icon || "", sequence: item.sequence });
  };

  const saveEdit = async (id) => {
    try {
      const res = await axios.put(`${API}/${id}`, {
        ...editData, sequence: Number(editData.sequence) || 0
      });
      const updated = menuItems.map(i => i.id === id ? res.data : i)
        .sort((a, b) => a.sequence - b.sequence);
      setMenuItems(updated);
      setEditId(null);
      showToast("Changes saved");
    } catch (err) {
      console.error(err);
      showToast("Failed to save changes");
    }
  };

  return (
    <div className="mc-wrap">
      <div className="mc-header">
        <h2>Configure Menu</h2>
        <p>Manage navigation links shown in the top bar.</p>
      </div>

      <div className="mc-card">
        <p className="mc-card-title">Add new item</p>
        <div className="mc-grid">
          <div className="mc-field">
            <label>Name</label>
            <input placeholder="e.g. Students" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="mc-field">
            <label>URL</label>
            <input placeholder="/students" value={url} onChange={e => setUrl(e.target.value)} />
          </div>
          <div className="mc-field">
            <label>Icon</label>
            <input placeholder="📚" value={icon} onChange={e => setIcon(e.target.value)} />
          </div>
          <div className="mc-field">
            <label>Order</label>
            <input type="number" placeholder="1" value={sequence} onChange={e => setSequence(e.target.value)} />
          </div>
          <button className="mc-btn mc-btn-primary" onClick={addMenuItem}>
            + Add Menu Item
          </button>
        </div>
      </div>

      <div className="mc-card">
        <p className="mc-card-title">Current items — {menuItems.length}</p>
        {menuItems.length === 0 ? (
          <div className="mc-empty">No menu items yet. Add one above.</div>
        ) : (
          <table className="mc-table">
            <thead>
              <tr>
                <th style={{ width: 40 }}>#</th>
                <th style={{ width: 56 }}></th>
                <th>Name</th>
                <th>URL</th>
                <th>Seq</th>
                <th style={{ width: 76 }}></th>
              </tr>
            </thead>
            <tbody>
              {menuItems.map(item => editId === item.id ? (
                <tr key={item.id} className="mc-edit-row">
                  <td>
                    <input className="mc-edit-input" style={{ width: 48 }} type="number"
                      value={editData.sequence}
                      onChange={e => setEditData({ ...editData, sequence: e.target.value })} />
                  </td>
                  <td>
                    <input className="mc-edit-input" style={{ width: 36 }} placeholder="icon"
                      value={editData.icon}
                      onChange={e => setEditData({ ...editData, icon: e.target.value })} />
                  </td>
                  <td>
                    <input className="mc-edit-input" value={editData.name}
                      onChange={e => setEditData({ ...editData, name: e.target.value })} />
                  </td>
                  <td>
                    <input className="mc-edit-input" value={editData.url}
                      onChange={e => setEditData({ ...editData, url: e.target.value })} />
                  </td>
                  <td>
                    <input className="mc-edit-input" value={editData.sequence}
                      onChange={e => setEditData({ ...editData, sequence: e.target.value })} />
                  </td>
                  <td>
                    <div className="mc-actions">
                      <button className="mc-btn mc-btn-save" onClick={() => saveEdit(item.id)}>Save</button>
                      <button className="mc-btn mc-btn-cancel" onClick={() => setEditId(null)}>✕</button>
                    </div>
                  </td>
                </tr>
              ) : (
                <tr key={item.id}>
                  <td><span className="mc-seq-badge">{item.sequence}</span></td>
                  <td className="mc-icon-cell">{item.icon || "—"}</td>
                  <td style={{ fontWeight: 500, color: "#111827" }}>{item.name}</td>
                  <td><span className="mc-url">{item.url}</span></td>
                  <td><span className="mc-url">{item.sequence}</span></td>
                  <td>
                    <div className="mc-actions">
                      <button className="mc-btn-icon" onClick={() => startEdit(item)} title="Edit">✎</button>
                      {!item.is_system && ( 
                        <button className="mc-btn-icon danger" onClick={() => deleteMenuItem(item.id)} title="Delete">🗑</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {toast && <div className="mc-toast">{toast}</div>}
    </div>
  );
}
