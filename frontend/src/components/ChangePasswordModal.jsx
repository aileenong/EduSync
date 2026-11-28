import React, { useState } from "react";
import axios from "axios";
import { API, authHeaders } from "../session";

export default function ChangePasswordModal({ onClose }) {
  const [form, setForm]   = useState({ current: "", next: "", repeat: "" });
  const [error, setError] = useState("");
  const [done, setDone]   = useState(false);
  const [busy, setBusy]   = useState(false);

  const submit = async () => {
    setError("");
    if (form.next.length < 8) return setError("New password must be at least 8 characters.");
    if (form.next !== form.repeat) return setError("The new passwords don't match.");
    setBusy(true);
    try {
      await axios.post(`${API}/auth/change-password`,
        { current_password: form.current, new_password: form.next }, authHeaders());
      setDone(true);
    } catch (e) {
      setError(e.response?.data?.detail || "Couldn't change the password.");
    } finally { setBusy(false); }
  };

  const field = (key, label) => (
    <label style={{ display:"block", marginBottom:12, fontSize:13, color:"#6b7280" }}>
      {label}
      <input type="password" value={form[key]} autoComplete={key === "current" ? "current-password" : "new-password"}
        onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
        onKeyDown={e => e.key === "Enter" && submit()}
        style={{ display:"block", width:"100%", boxSizing:"border-box", marginTop:4, padding:"9px 11px",
                 border:"1px solid #e5e7eb", borderRadius:8, fontSize:14, fontFamily:"inherit" }} />
    </label>
  );

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()}
      style={{ position:"fixed", inset:0, background:"rgba(17,24,39,0.45)", display:"flex",
               alignItems:"center", justifyContent:"center", zIndex:1000, fontFamily:"'DM Sans',sans-serif" }}>
      <div style={{ background:"#fff", borderRadius:16, padding:24, width:360, maxWidth:"90vw" }}>
        <h3 style={{ margin:"0 0 16px", fontSize:18, color:"#111827" }}>Change password</h3>
        {done ? (
          <>
            <p style={{ fontSize:14, color:"#166534" }}>Your password has been changed.</p>
            <button onClick={onClose} style={btn(true)}>Close</button>
          </>
        ) : (
          <>
            {field("current", "Current password")}
            {field("next", "New password (at least 8 characters)")}
            {field("repeat", "Repeat new password")}
            {error && <div style={{ fontSize:13, color:"#b91c1c", marginBottom:12 }}>{error}</div>}
            <div style={{ display:"flex", gap:8, justifyContent:"flex-end" }}>
              <button onClick={onClose} style={btn(false)}>Cancel</button>
              <button onClick={submit} disabled={busy} style={btn(true)}>{busy ? "Saving…" : "Change password"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const btn = (primary) => ({
  fontFamily:"inherit", fontSize:13, fontWeight:500, padding:"8px 14px", borderRadius:10, cursor:"pointer",
  border: primary ? "1px solid #111827" : "1px solid #e5e7eb",
  background: primary ? "#111827" : "#fff", color: primary ? "#fff" : "#374151",
});
