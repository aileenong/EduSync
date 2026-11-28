import React, { useState } from "react";
import { loginUser } from "../api/api";
import "./LoginForm.css";

export default function LoginForm({ setToken }) {
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async () => {
    try {
      const res = await loginUser(email, password);
      setToken(res.data.access_token, res.data.role, res.data.full_name);
    } catch {
      alert("Invalid email or password");
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSubmit();
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h2>Welcome to Tuition Portal</h2>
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
          <a href="#" onClick={() => alert("Contact admin to reset your password.")}>
            Forgot Password?
          </a>
        </div>
      </div>
    </div>
  );
}
