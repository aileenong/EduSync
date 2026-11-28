import React, { useState, useEffect } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

const API = "http://127.0.0.1:8000";

const getAuthHeader = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const ROLE_COLORS = {
  admin:   { bg: "#fef3c7", color: "#d97706" },
  tutor:   { bg: "#ede9fe", color: "#7c3aed" },
  parent:  { bg: "#dbeafe", color: "#2563eb" },
  student: { bg: "#dcfce7", color: "#16a34a" },
};

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');

  .um-wrap {
    font-family: 'DM Sans', sans-serif;
    max-width: 900px;
    margin: 40px auto;
    padding: 0 24px;
  }

  .um-header { margin-bottom: 28px; }
  .um-header h2 {
    font-size: 26px; font-weight: 600; color: #111827;
    margin: 0 0 4px; letter-spacing: -0.4px;
  }
  .um-header p { font-size: 14px; color: #9ca3af; margin: 0; }

  .um-card {
    background: #fff; border: 1px solid #e5e7eb;
    border-radius: 16px; padding: 24px;
    margin-bottom: 24px;
    box-shadow: 0 1px 4px rgba(0,0,0,0.05);
  }

  .um-card-title {
    font-size: 13px; font-weight: 600; color: #374151;
    text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 16px;
  }

  .um-grid {
    display: grid; grid-template-columns: 1fr 1fr 1fr;
    gap: 10px; align-items: end;
  }

  .um-field { display: flex; flex-direction: column; gap: 5px; }
  .um-field label { font-size: 12px; font-weight: 500; color: #6b7280; }
  .um-field input, .um-field select {
    font-family: 'DM Sans', sans-serif; font-size: 14px;
    padding: 9px 12px; border: 1px solid #e5e7eb; border-radius: 10px;
    outline: none; background: #f9fafb; color: #111827;
    transition: border-color 0.15s; width: 100%; box-sizing: border-box;
  }
  .um-field input:focus, .um-field select:focus {
    border-color: #3b82f6; background: #fff;
  }

  .um-btn {
    font-family: 'DM Sans', sans-serif; font-size: 14px; font-weight: 500;
    padding: 9px 20px; border-radius: 10px; border: none;
    cursor: pointer; transition: opacity 0.15s, transform 0.1s;
  }
  .um-btn:active { transform: scale(0.97); }
  .um-btn-primary { background: #111827; color: #fff; }
  .um-btn-primary:hover { opacity: 0.85; }

  .um-table { width: 100%; border-collapse: collapse; }
  .um-table th {
    font-size: 11px; font-weight: 600; color: #9ca3af;
    text-transform: uppercase; letter-spacing: 0.07em;
    padding: 0 12px 10px; text-align: left;
    border-bottom: 1px solid #f3f4f6;
  }
  .um-table td {
    padding: 12px; font-size: 14px; color: #374151;
    border-bottom: 1px solid #f9fafb; vertical-align: middle;
  }
  .um-table tr:last-child td { border-bottom: none; }
  .um-table tr:hover td { background: #fafafa; }

  .um-role-badge {
    font-size: 11px; font-weight: 600; padding: 3px 10px;
    border-radius: 20px; letter-spacing: 0.03em;
  }

  .um-status-dot {
    width: 8px; height: 8px; border-radius: 50%;
    display: inline-block; margin-right: 6px;
  }

  .um-actions { display: flex; gap: 6px; }
  .um-btn-icon {
    width: 32px; height: 32px; border-radius: 8px;
    border: 1px solid #e5e7eb; background: #fff; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    font-size: 14px; transition: background 0.15s;
  }
  .um-btn-icon:hover { background: #f3f4f6; }
  .um-btn-icon.danger:hover { background: #fef2f2; border-color: #fca5a5; }
  .um-btn-icon.success:hover { background: #f0fdf4; border-color: #86efac; }

  .um-filters {
    display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap;
  }
  .um-filter-btn {
    font-family: 'DM Sans', sans-serif; font-size: 13px; font-weight: 500;
    padding: 5px 14px; border-radius: 20px; border: 1px solid #e5e7eb;
    background: #fff; cursor: pointer; transition: all 0.15s; color: #6b7280;
  }
  .um-filter-btn.active { background: #111827; color: #fff; border-color: #111827; }

  .um-empty { text-align: center; padding: 40px 0; color: #9ca3af; font-size: 14px; }

  .um-toast {
    position: fixed; bottom: 24px; right: 24px;
    background: #111827; color: #fff; padding: 10px 18px;
    border-radius: 10px; font-size: 13px; font-weight: 500;
    animation: slideUp 0.2s ease; z-index: 999;
  }
  @keyframes slideUp {
    from { opacity: 0; transform: translateY(8px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  .um-error { color: #ef4444; font-size: 13px; margin-top: 8px; }
`;

export default function UserManagement() {
  const [users, setUsers]       = useState([]);
  const [filter, setFilter]     = useState("all");
  const [toast, setToast]       = useState("");
  const [error, setError]       = useState("");

  // New user form
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole]         = useState("tutor");
  const [links, setLinks]       = useState({});   // user_id -> {text, warn}

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 2500); };

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await axios.get(`${API}/users/`, getAuthHeader());
      setUsers(res.data);
      // relationship summaries are a nice-to-have; the list works without them
      axios.get(`${API}/users/links`, getAuthHeader())
        .then(r => setLinks(r.data))
        .catch(() => setLinks({}));
    } catch {
      showToast("Failed to load users");
    }
  };

  const createUser = async () => {
    setError("");
    if (!email.trim() || !password.trim() || !fullName.trim()) {
      setError("All fields are required.");
      return;
    }
    try {
      const res = await axios.post(
        `${API}/users/create`,
        { email, password, full_name: fullName, role },
        getAuthHeader()
      );
      setUsers([...users, res.data]);
      setEmail(""); setPassword(""); setFullName(""); setRole("tutor");
      showToast(`${role} account created for ${fullName}`);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to create user");
    }
  };

  const [resetInfo, setResetInfo] = useState(null);   // {name, email, password}

  const resetPassword = async (user) => {
    if (!window.confirm(`Reset the password for ${user.full_name || user.email}? Their current password will stop working.`)) return;
    try {
      const res = await axios.post(`${API}/users/${user.id}/reset-password`, {}, getAuthHeader());
      setResetInfo({ name: user.full_name, email: res.data.email, password: res.data.temporary_password });
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to reset password");
    }
  };

  const toggleActive = async (user) => {
    const endpoint = user.is_active ? "deactivate" : "activate";
    try {
      await axios.patch(`${API}/users/${user.id}/${endpoint}`, {}, getAuthHeader());
      setUsers(users.map(u => u.id === user.id ? { ...u, is_active: !u.is_active } : u));
      showToast(`${user.full_name} ${user.is_active ? "deactivated" : "activated"}`);
    } catch {
      showToast("Failed to update user");
    }
  };

  const filtered = filter === "all" ? users : users.filter(u => u.role === filter);

  return (
    <>
      <style>{styles}</style>
      <div className="um-wrap">
        <div className="um-header">
          <h2>User Management</h2>
          <p>Create and manage login accounts for all roles. Manage family and class links on the Students and Tutors pages.</p>
        </div>

        {/* Create user form — admin only roles */}
        <div className="um-card">
          <p className="um-card-title">Create new account</p>
          <div className="um-grid">
            <div className="um-field">
              <label>Full Name</label>
              <input placeholder="e.g. Ms Lim Wei" value={fullName} onChange={e => setFullName(e.target.value)} />
            </div>
            <div className="um-field">
              <label>Email</label>
              <input placeholder="email@example.com" value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div className="um-field">
              <label>Temporary Password</label>
              <input type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} />
            </div>
            <div className="um-field">
              <label>Role</label>
              <select value={role} onChange={e => setRole(e.target.value)}>
                <option value="tutor">Tutor</option>
                <option value="admin">Admin</option>
                <option value="student">Student</option>
                <option value="parent">Parent</option>
              </select>
            </div>
            <div style={{ display: "flex", alignItems: "flex-end" }}>
              <button className="um-btn um-btn-primary" onClick={createUser} style={{ width: "100%", padding: "10px" }}>
                + Create Account
              </button>
            </div>
          </div>
          {error && <p className="um-error">⚠ {error}</p>}
        </div>

        {/* Users table */}
        <div className="um-card">
          <div className="um-filters">
            {["all", "admin", "tutor", "parent", "student"].map(f => (
              <button
                key={f}
                className={`um-filter-btn ${filter === f ? "active" : ""}`}
                onClick={() => setFilter(f)}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
                {f === "all" ? ` (${users.length})` : ` (${users.filter(u => u.role === f).length})`}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="um-empty">No users found.</div>
          ) : (
            <table className="um-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Linked to</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(user => {
                  const roleStyle = ROLE_COLORS[user.role] || {};
                  return (
                    <tr key={user.id}>
                      <td style={{ fontWeight: 500, color: "#111827" }}>{user.full_name || "—"}</td>
                      <td style={{ fontFamily: "'DM Mono', monospace", fontSize: 13, color: "#6b7280" }}>
                        {user.email}
                      </td>
                      <td>
                        <span className="um-role-badge" style={{ background: roleStyle.bg, color: roleStyle.color }}>
                          {user.role}
                        </span>
                      </td>
                      <td style={{ fontSize: 13 }}>
                        {(() => {
                          const l = links[user.id];
                          if (!l) return <span style={{ color: "#d1d5db" }}>—</span>;
                          const to = user.role === "tutor" ? "/tutors" : "/students";
                          return (
                            <Link to={to} title="Manage on the Students / Tutors page"
                              style={{ color: l.warn ? "#d97706" : "#374151", textDecoration: "none" }}>
                              {l.warn && "⚠ "}{l.text}
                            </Link>
                          );
                        })()}
                      </td>
                      <td>
                        <span className="um-status-dot"
                          style={{ background: user.is_active ? "#10b981" : "#d1d5db" }} />
                        {user.is_active ? "Active" : "Inactive"}
                      </td>
                      <td style={{ fontFamily: "'DM Mono', monospace", fontSize: 12, color: "#9ca3af" }}>
                        {new Date(user.created_at).toLocaleDateString("en-SG")}
                      </td>
                      <td>
                        <div className="um-actions">
                          <button className="um-btn-icon" title="Reset password" onClick={() => resetPassword(user)}>🔑</button>
                          <button
                            className={`um-btn-icon ${user.is_active ? "danger" : "success"}`}
                            title={user.is_active ? "Deactivate" : "Activate"}
                            onClick={() => toggleActive(user)}
                          >
                            {user.is_active ? "🚫" : "✅"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {toast && <div className="um-toast">{toast}</div>}
      {resetInfo && (
        <div onClick={e => e.target === e.currentTarget && setResetInfo(null)}
          style={{ position:"fixed", inset:0, background:"rgba(17,24,39,0.45)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000 }}>
          <div style={{ background:"#fff", borderRadius:16, padding:24, width:380, maxWidth:"90vw", fontFamily:"'DM Sans',sans-serif" }}>
            <h3 style={{ margin:"0 0 8px", fontSize:18 }}>Temporary password</h3>
            <p style={{ fontSize:13.5, color:"#6b7280", margin:"0 0 14px" }}>
              Give this to {resetInfo.name || resetInfo.email} securely. It's shown only once; they can change it after logging in
              (their name in the top bar → Change password).
            </p>
            <div style={{ fontFamily:"'DM Mono',monospace", fontSize:13, background:"#f9fafb", border:"1px solid #e5e7eb", borderRadius:10, padding:"10px 12px" }}>
              <div>Login: {resetInfo.email}</div>
              <div>Password: <b>{resetInfo.password}</b></div>
            </div>
            <div style={{ display:"flex", gap:8, justifyContent:"flex-end", marginTop:16 }}>
              <button className="um-btn-icon" style={{ width:"auto", padding:"0 12px" }}
                onClick={() => navigator.clipboard?.writeText(`Login: ${resetInfo.email}\nTemporary password: ${resetInfo.password}`).then(() => showToast("Copied"))}>Copy</button>
              <button className="um-btn-icon" style={{ width:"auto", padding:"0 12px" }} onClick={() => setResetInfo(null)}>Done</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
