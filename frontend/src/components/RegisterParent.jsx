import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import axios from "axios";

const API = "http://127.0.0.1:8000";

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&display=swap');
  .rp-page {
    display: flex; justify-content: center; align-items: center;
    min-height: 100vh;
    background: linear-gradient(135deg, #f0f9ff, #e0f2fe);
    font-family: 'DM Sans', sans-serif;
  }
  .rp-card {
    background: #fff; border-radius: 20px; padding: 40px;
    width: 420px; box-shadow: 0 8px 32px rgba(0,0,0,0.1);
  }
  .rp-logo { font-size: 32px; margin-bottom: 8px; }
  .rp-title { font-size: 22px; font-weight: 600; color: #111827; margin: 0 0 4px; }
  .rp-subtitle { font-size: 14px; color: #6b7280; margin: 0 0 24px; }
  .rp-student-banner {
    background: #f0fdf4; border: 1px solid #bbf7d0;
    border-radius: 10px; padding: 12px 16px;
    font-size: 14px; color: #15803d; margin-bottom: 24px;
    display: flex; align-items: center; gap: 8px;
  }
  .rp-field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 14px; }
  .rp-field label { font-size: 12px; font-weight: 500; color: #6b7280; }
  .rp-field input {
    font-family: 'DM Sans', sans-serif; font-size: 14px;
    padding: 10px 14px; border: 1px solid #e5e7eb; border-radius: 10px;
    outline: none; background: #f9fafb; color: #111827;
    transition: border-color 0.15s;
  }
  .rp-field input:focus { border-color: #3b82f6; background: #fff; }
  .rp-btn {
    width: 100%; padding: 11px; font-family: 'DM Sans', sans-serif;
    font-size: 15px; font-weight: 600; background: #111827; color: #fff;
    border: none; border-radius: 10px; cursor: pointer;
    transition: opacity 0.15s; margin-top: 6px;
  }
  .rp-btn:hover { opacity: 0.85; }
  .rp-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .rp-error {
    background: #fef2f2; border: 1px solid #fecaca;
    color: #dc2626; font-size: 13px; padding: 10px 14px;
    border-radius: 8px; margin-bottom: 16px;
  }
  .rp-invalid {
    text-align: center; padding: 40px 0; color: #ef4444; font-size: 15px;
  }
  .rp-loading { text-align: center; padding: 40px 0; color: #9ca3af; }
`;

export default function RegisterParent() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token");

  const [studentName, setStudentName] = useState("");
  const [tokenValid, setTokenValid]   = useState(null); // null = loading
  const [email, setEmail]             = useState("");
  const [password, setPassword]       = useState("");
  const [fullName, setFullName]       = useState("");
  const [phone, setPhone]             = useState("");
  const [error, setError]             = useState("");
  const [loading, setLoading]         = useState(false);

  useEffect(() => {
    if (!token) { setTokenValid(false); return; }

    axios.get(`${API}/auth/validate-invite?token=${token}`)
      .then(res => {
        setStudentName(res.data.student_name);
        setTokenValid(true);
      })
      .catch(() => setTokenValid(false));
  }, [token]);

  const handleRegister = async () => {
    setError("");
    if (!email || !password || !fullName) {
      setError("Please fill in all required fields.");
      return;
    }
    setLoading(true);
    try {
      await axios.post(`${API}/auth/register-parent`, {
        invite_token: token,
        email,
        password,
        full_name: fullName,
        phone
      });
      navigate("/login?registered=parent");
    } catch (err) {
      setError(err.response?.data?.detail || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style>{styles}</style>
      <div className="rp-page">
        <div className="rp-card">
          <div className="rp-logo">🎓</div>
          <h2 className="rp-title">Parent Registration</h2>
          <p className="rp-subtitle">Tuition Portal — Create your parent account</p>

          {tokenValid === null && (
            <div className="rp-loading">Validating invite link...</div>
          )}

          {tokenValid === false && (
            <div className="rp-invalid">
              ⚠️ This invite link is invalid or has expired.<br />
              <span style={{ fontSize: 13, color: "#6b7280" }}>
                Please contact the admin for a new invite link.
              </span>
            </div>
          )}

          {tokenValid === true && (
            <>
              <div className="rp-student-banner">
                👦 You are registering as the parent of <strong style={{ marginLeft: 4 }}>{studentName}</strong>
              </div>

              {error && <div className="rp-error">⚠ {error}</div>}

              <div className="rp-field">
                <label>Full Name *</label>
                <input placeholder="e.g. Mr Tan Wei Ming" value={fullName} onChange={e => setFullName(e.target.value)} />
              </div>
              <div className="rp-field">
                <label>Email Address *</label>
                <input type="email" placeholder="your@email.com" value={email} onChange={e => setEmail(e.target.value)} />
              </div>
              <div className="rp-field">
                <label>Password *</label>
                <input type="password" placeholder="Min. 8 characters" value={password} onChange={e => setPassword(e.target.value)} />
              </div>
              <div className="rp-field">
                <label>Phone Number (optional)</label>
                <input placeholder="e.g. 9123 4567" value={phone} onChange={e => setPhone(e.target.value)} />
              </div>

              <button className="rp-btn" onClick={handleRegister} disabled={loading}>
                {loading ? "Creating account..." : "Create Parent Account"}
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
