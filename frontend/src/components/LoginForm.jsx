import React, { useState } from "react";
import { loginUser } from "../api/api";
import "./LoginForm.css";

export default function LoginForm({ setToken }) {
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [error,    setError]    = useState("");
  const [notice]                = useState(() => {
    const n = sessionStorage.getItem("loginNotice");
    sessionStorage.removeItem("loginNotice");
    return n;
  });

  const handleSubmit = async () => {
    setError("");
    try {
      const res = await loginUser(email, password);
      setToken(res.data);          // whole login response: token, role, centre(s)
    } catch (err) {
      const status = err.response?.status;
      if (!err.response) {
        setError("Can't reach the server. Is the backend running (uvicorn)?");
      } else if (status >= 500) {
        setError("The server hit an error (see the backend terminal). If you've just updated the app, run: alembic upgrade head");
      } else {
        setError(err.response.data?.detail || "Invalid email or password");
      }
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSubmit();
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h2>Welcome to Tuition Portal</h2>
        {notice && !error && <div style={{ fontSize:13, color:"#92400e", background:"#fffbeb", padding:"8px 12px", borderRadius:8, marginBottom:10 }}>{notice}</div>}
        {error && <div style={{ fontSize:13, color:"#b91c1c", background:"#fef2f2", padding:"8px 12px", borderRadius:8, marginBottom:10 }}>{error}</div>}
        <input
          className="login-input"
          placeholder="Email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <input
          className="login-input"
          type="password"
          placeholder="Password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button className="login-button" onClick={handleSubmit}>
          Login
        </button>
        <div className="login-links">
          <a href="#" onClick={(e) => { e.preventDefault(); setError("Ask your centre's admin to reset your password. They'll give you a temporary one, which you can change after logging in."); }}>
            Forgot Password?
          </a>
        </div>
      </div>
    </div>
  );
}
