import React, { useState, useEffect } from "react";
import axios from "axios";
import "./Dashboard.css";
import { canSeeCard } from "../access";

const API = "http://127.0.0.1:8000";
const getHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

// ── Helpers ────────────────────────────────────────────────
const DAY_NAMES = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const todayName = () => DAY_NAMES[new Date().getDay()];
const fmtDate   = () => new Date().toLocaleDateString("en-SG", { weekday:"long", day:"numeric", month:"long", year:"numeric" });
const role      = () => localStorage.getItem("role");
const tutorsFromClasses = (classes) => {
  const seen = {};
  classes.forEach(c => { if (c.tutor_id && !seen[c.tutor_id])
    seen[c.tutor_id] = { id: c.tutor_id, user: { full_name: c.tutor_name, is_active: true } }; });
  return Object.values(seen);
};
const greet     = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning 👋";
  if (h < 18) return "Good afternoon 👋";
  return "Good evening 👋";
};

const classStatus = (startTime, endTime) => {
  const now  = new Date();
  const nowM = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const startM = sh * 60 + sm, endM = eh * 60 + em;
  if (nowM > endM)    return "done";
  if (nowM >= startM) return "now";
  if (startM - nowM <= 30) return "soon";
  return "upcoming";
};

const statusPill = (s) => ({
  done:     { bg:"#f3f4f6", color:"#9ca3af", label:"Done"  },
  now:      { bg:"#dcfce7", color:"#16a34a", label:"Now"   },
  soon:     { bg:"#fef9c3", color:"#ca8a04", label:"Soon"  },
  upcoming: { bg:"#eff6ff", color:"#3b82f6", label:"Later" },
}[s] || { bg:"#eff6ff", color:"#3b82f6", label:"Later" });

function Skeleton({ w="100%", h=18, r=8 }) {
  return (
    <div style={{
      width:w, height:h, borderRadius:r,
      background:"linear-gradient(90deg,#f3f4f6 25%,#e9ecef 50%,#f3f4f6 75%)",
      backgroundSize:"200% 100%", animation:"shimmer 1.4s infinite",
    }} />
  );
}

export default function Dashboard() {
  const [loading,      setLoading]      = useState(true);
  const [students,     setStudents]     = useState([]);
  const [tutors,       setTutors]       = useState([]);
  const [classes,      setClasses]      = useState([]);
  const [rooms,        setRooms]        = useState([]);
  const [events,       setEvents]       = useState([]);
  const [leaves,       setLeaves]       = useState([]);
  const [invoices,     setInvoices]     = useState([]);
  const [enrollCounts, setEnrollCounts] = useState({});
  const [family,       setFamily]       = useState([]);   // parent: children; student: self

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      // Admin-only lists fail for other roles; treat a refusal as "no data".
      const empty = () => ({ data: [] });
      const [stuRes, tutRes, clsRes, roomRes, evtRes, leaveRes, invRes] = await Promise.all([
        axios.get(`${API}/students/`,     getHeaders()).catch(empty),
        axios.get(`${API}/tutors/`,       getHeaders()).catch(empty),
        axios.get(`${API}/classes/`,      getHeaders()).catch(empty),
        axios.get(`${API}/rooms/`,        getHeaders()).catch(empty),
        axios.get(`${API}/events/`,       getHeaders()).catch(() => ({ data: [] })),
        axios.get(`${API}/tutor-leaves/`, getHeaders()).catch(() => ({ data: [] })),
        axios.get(`${API}/invoices/`,     getHeaders()).catch(() => ({ data: [] })),
      ]);
      setStudents(stuRes.data);
      // Non-admins can't load the tutor list; build names from the classes instead.
      setTutors(tutRes.data.length ? tutRes.data : tutorsFromClasses(clsRes.data));
      setClasses(clsRes.data);
      setRooms(roomRes.data);
      setEvents(evtRes.data);
      setLeaves(leaveRes.data);
      setInvoices(invRes.data);
      if (["parent", "student"].includes(role())) {
        const fam = await axios.get(`${API}/students/me/family`, getHeaders())
          .then(r => r.data).catch(() => []);
        setFamily(fam);
      }

      const counts = {};
      if (canSeeCard(role(), "classCapacity")) await Promise.all(clsRes.data.map(async (c) => {
        try {
          const r = await axios.get(`${API}/classes/${c.id}/students`, getHeaders());
          counts[c.id] = r.data.length;
        } catch { counts[c.id] = 0; }
      }));
      setEnrollCounts(counts);
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  // ── Derived data ───────────────────────────────────────
  const today       = todayName();
  const todayClasses = classes
    .flatMap(cls => (cls.schedules || [])
      .filter(s => s.day_of_week === today)
      .map(s => ({ cls, slot: s }))
    )
    .sort((a, b) => a.slot.start_time.localeCompare(b.slot.start_time));

  const classesNowCount = todayClasses.filter(
    ({ slot }) => classStatus(slot.start_time, slot.end_time) === "now"
  ).length;

  const tutorMap = Object.fromEntries(tutors.map(t => [t.id, t]));
  const roomMap  = Object.fromEntries(rooms.map(r => [r.id, r]));

  const activeStudents = students.filter(s => s.user?.is_active).length;
  const activeTutors   = tutors.filter(t => t.user?.is_active).length;
  const totalEnrolled  = Object.values(enrollCounts).reduce((a, b) => a + b, 0);

  // ── Fee stats ──────────────────────────────────────────
  const currentMonth  = new Date().toISOString().slice(0, 7);
  const monthInvoices = invoices.filter(i => i.month === currentMonth);
  const totalDue      = monthInvoices.reduce((s, i) => s + i.total, 0);
  const totalCollected= monthInvoices.filter(i => i.paid).reduce((s, i) => s + i.total, 0);
  const totalOutstanding = totalDue - totalCollected;
  const feePercent    = totalDue > 0 ? Math.round((totalCollected / totalDue) * 100) : 0;
  const unpaidCount   = monthInvoices.filter(i => !i.paid).length;

  // Top unpaid invoices for this month
  const topUnpaid = monthInvoices
    .filter(i => !i.paid)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  // Monthly collection trend (last 6 months)
  const last6Months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - (5 - i));
    return d.toISOString().slice(0, 7);
  });
  const monthlyTrend = last6Months.map(m => {
    const mInv = invoices.filter(i => i.month === m);
    return {
      month: m.slice(5),  // "05"
      collected: mInv.filter(i => i.paid).reduce((s, i) => s + i.total, 0),
      total:     mInv.reduce((s, i) => s + i.total, 0),
    };
  });
  const maxTrend = Math.max(...monthlyTrend.map(m => m.total), 1);

  // ── Parents with several children: say whose class / fee it is ──
  const isStaff   = ["admin", "tutor"].includes(role());
  const firstName = (n) => (n || "").trim().split(/\s+/)[0] || "Child";
  const multiKids = role() === "parent" && family.length > 1;
  const kidsByClass = {};
  if (multiKids) family.forEach(kid => kid.class_ids.forEach(id => {
    (kidsByClass[id] = kidsByClass[id] || []).push(firstName(kid.full_name));
  }));
  const kidNames = (cls) => (kidsByClass[cls.id] || []).join(", ");
  const feesByKid = multiKids
    ? family.map(kid => {
        const owed = monthInvoices.filter(i => i.student_id === kid.student_id && !i.paid)
                                  .reduce((s, i) => s + i.total, 0);
        return `${firstName(kid.full_name)} S$${owed.toLocaleString()}`;
      }).join(" · ")
    : null;

  const STATS = [
    { key:"statStudents",     label:"Active Students", value: loading ? "—" : activeStudents, change:`${totalEnrolled} enrolments`,          icon:"👨‍🎓", color:"#3b82f6" },
    { key:"statClassesToday", label:"Classes Today",   value: loading ? "—" : todayClasses.length, change: classesNowCount > 0 ? `${classesNowCount} in progress` : "None in progress", icon:"📅", color:"#10b981" },
    { key:"statFees",         label:"Fees Outstanding",value: loading ? "—" : `S$${totalOutstanding.toLocaleString()}`, change: feesByKid || `${unpaidCount} unpaid invoice${unpaidCount!==1?"s":""}`, icon:"💳", color:"#f59e0b" },
    { key:"statTutors",       label:"Active Tutors",   value: loading ? "—" : activeTutors, change:`${tutors.length - activeTutors} inactive`, icon:"👩‍🏫", color:"#8b5cf6" },
  ].filter(st => canSeeCard(role(), st.key));

  const capacityData = classes
    .map(c => ({
      label: `${c.subject} (${c.level})`,
      count: enrollCounts[c.id] || 0,
      max:   c.max_students,
      pct:   Math.round(((enrollCounts[c.id] || 0) / c.max_students) * 100),
    }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 6);

  return (
    <div className="db-page">
      <style>{`
        @keyframes shimmer {
          0%   { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>

      {/* Header */}
      <div className="db-toprow">
        <div>
          <h1 className="db-title">{greet()}</h1>
          <p className="db-subtitle">{fmtDate()} · Here's what's happening today.</p>
        </div>
        <button onClick={fetchAll} style={{
          fontFamily:"'DM Sans',sans-serif", fontSize:13, fontWeight:500,
          background:"#fff", border:"1px solid #e5e7eb", borderRadius:10,
          padding:"7px 14px", cursor:"pointer", color:"#374151", transition:"background 0.15s",
        }}>⟳ Refresh</button>
      </div>

      {/* Stat cards */}
      <div className="db-stats">
        {STATS.map((s, i) => (
          <div className="db-stat-card" key={i} style={{ animationDelay:`${i*60}ms` }}>
            <div className="db-stat-icon" style={{ background:s.color+"18", color:s.color }}>{s.icon}</div>
            <div>
              <div className="db-stat-value">{s.value}</div>
              <div className="db-stat-label">{s.label}</div>
              <div className="db-stat-change">{s.change}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Main grid */}
      <div className="db-grid">

        {/* Today's schedule */}
        <div className="db-card db-card-wide">
          <div className="db-card-header">
            <span className="db-card-title">Today's Schedule — {today}</span>
            <span className="db-card-count">{todayClasses.length} classes</span>
          </div>
          {loading ? (
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {[1,2,3].map(i=><Skeleton key={i} h={40}/>)}
            </div>
          ) : todayClasses.length === 0 ? (
            <div style={{textAlign:"center",padding:"28px 0",color:"#9ca3af",fontSize:14}}>
              No classes scheduled for today.
            </div>
          ) : (
            <table className="db-table">
              <thead>
                <tr>
                  <th>Time</th>{multiKids && <th>Child</th>}<th>Subject</th><th>Tutor</th><th>Room</th>
                  {isStaff && <th>Students</th>}<th></th>
                </tr>
              </thead>
              <tbody>
                {todayClasses.map(({ cls, slot }, i) => {
                  const tutor = tutorMap[cls.tutor_id];
                  const room  = roomMap[cls.room_id];
                  const stat  = classStatus(slot.start_time, slot.end_time);
                  const pill  = statusPill(stat);
                  return (
                    <tr key={i} className={stat === "now" ? "db-row-active" : ""}>
                      <td className="db-mono">{slot.start_time}–{slot.end_time}</td>
                      {multiKids && <td style={{fontSize:13,fontWeight:500,color:"#4f46e5"}}>{kidNames(cls) || "—"}</td>}
                      <td className="db-bold">{cls.subject} <span style={{fontSize:12,color:"#9ca3af"}}>({cls.level})</span></td>
                      <td style={{fontSize:13,color:"#6b7280"}}>{tutor?.user?.full_name || "—"}</td>
                      <td>{room ? <span className="db-room">{room.name}</span> : <span style={{color:"#d1d5db",fontSize:12}}>—</span>}</td>
                      {isStaff && <td style={{fontSize:13}}>{enrollCounts[cls.id]||0}/{cls.max_students}</td>}
                      <td>
                        <span className="db-pill" style={{background:pill.bg,color:pill.color}}>
                          {pill.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {canSeeCard(role(), "feeCollection") && (<>
        {/* Fee collection — LIVE DATA */}
        <div className="db-card">
          <div className="db-card-header">
            <span className="db-card-title">Fee Collection — {currentMonth}</span>
            <a href="/finance/fees" style={{color:"#3b82f6",textDecoration:"none",fontSize:12}}>Manage →</a>
          </div>
          {loading ? (
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              <Skeleton h={140} />
              <Skeleton h={16} />
              <Skeleton h={16} />
            </div>
          ) : monthInvoices.length === 0 ? (
            <div style={{textAlign:"center",padding:"32px 0",color:"#9ca3af",fontSize:14}}>
              <div style={{fontSize:28,marginBottom:8}}>💳</div>
              No invoices for {currentMonth} yet.{" "}
              <a href="/finance/fees" style={{color:"#3b82f6"}}>Generate invoices →</a>
            </div>
          ) : (
            <>
              {/* Donut ring */}
              <div className="db-fee-ring-wrap">
                <svg viewBox="0 0 120 120" className="db-ring">
                  <circle cx="60" cy="60" r="48" fill="none" stroke="#f3f4f6" strokeWidth="12" />
                  <circle cx="60" cy="60" r="48" fill="none" stroke="#10b981" strokeWidth="12"
                    strokeDasharray={`${feePercent * 3.016} 301.6`}
                    strokeLinecap="round" transform="rotate(-90 60 60)" />
                  <text x="60" y="55" textAnchor="middle" fontSize="18" fontWeight="600" fill="#111827">{feePercent}%</text>
                  <text x="60" y="72" textAnchor="middle" fontSize="9"  fill="#9ca3af">collected</text>
                </svg>
              </div>

              {/* Totals */}
              <div className="db-fee-row" style={{marginBottom:16}}>
                <div className="db-fee-item">
                  <div className="db-fee-dot" style={{background:"#10b981"}} />
                  <div>
                    <div className="db-fee-amt">S${totalCollected.toLocaleString()}</div>
                    <div className="db-fee-lbl">Collected</div>
                  </div>
                </div>
                <div className="db-fee-item">
                  <div className="db-fee-dot" style={{background:"#f59e0b"}} />
                  <div>
                    <div className="db-fee-amt">S${totalOutstanding.toLocaleString()}</div>
                    <div className="db-fee-lbl">Outstanding</div>
                  </div>
                </div>
              </div>

              {/* Top unpaid */}
              {topUnpaid.length > 0 && (
                <div>
                  <div style={{fontSize:12,fontWeight:600,color:"#9ca3af",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:8}}>
                    Unpaid this month
                  </div>
                  {topUnpaid.map((inv, i) => (
                    <div key={i} style={{
                      display:"flex", justifyContent:"space-between", alignItems:"center",
                      padding:"7px 10px", borderRadius:8, marginBottom:4,
                      background:i%2===0?"#f9fafb":"#fff",
                    }}>
                      <div>
                        <div style={{fontSize:13,fontWeight:500,color:"#374151"}}>{inv.student_name || `Student #${inv.student_id}`}</div>
                        <div style={{fontSize:11,color:"#9ca3af",fontFamily:"monospace"}}>{inv.admission_no}</div>
                      </div>
                      <span style={{fontFamily:"'DM Mono',monospace",fontSize:13,fontWeight:600,color:"#f59e0b"}}>
                        S${inv.total.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        </>)}

        {canSeeCard(role(), "collectionTrend") && (<>
        {/* Monthly collection trend */}
        <div className="db-card">
          <div className="db-card-header">
            <span className="db-card-title">Collection Trend</span>
            <span className="db-card-count">Last 6 months</span>
          </div>
          {loading ? (
            <div style={{display:"flex",gap:8,alignItems:"flex-end",height:100}}>
              {[1,2,3,4,5,6].map(i=><Skeleton key={i} w="14%" h={`${30+i*10}px`} r={4}/>)}
            </div>
          ) : invoices.length === 0 ? (
            <div style={{textAlign:"center",padding:"28px 0",color:"#9ca3af",fontSize:14}}>No invoice data yet.</div>
          ) : (
            <div>
              <div style={{display:"flex",gap:6,alignItems:"flex-end",height:110,marginBottom:8}}>
                {monthlyTrend.map((m, i) => {
                  const isCurrent = m.month === currentMonth.slice(5);
                  const barH = Math.max(4, Math.round((m.total / maxTrend) * 100));
                  const collH = m.total > 0 ? Math.round((m.collected / m.total) * barH) : 0;
                  return (
                    <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                      <div style={{width:"100%",height:barH,position:"relative",borderRadius:"4px 4px 0 0",overflow:"hidden",background:"#f3f4f6"}}>
                        <div style={{
                          position:"absolute",bottom:0,left:0,right:0,
                          height:`${collH}px`,
                          background: isCurrent ? "#10b981" : "#3b82f6",
                          borderRadius:"4px 4px 0 0",
                          transition:"height 0.6s ease",
                        }} />
                      </div>
                      <span style={{fontSize:10,color: isCurrent ? "#111827" : "#9ca3af",fontWeight: isCurrent ? 600 : 400}}>
                        {m.month}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div style={{display:"flex",gap:16,justifyContent:"center",marginTop:8}}>
                <span style={{fontSize:12,color:"#6b7280",display:"flex",alignItems:"center",gap:5}}>
                  <span style={{width:10,height:10,background:"#3b82f6",borderRadius:2,display:"inline-block"}}/>Past
                </span>
                <span style={{fontSize:12,color:"#6b7280",display:"flex",alignItems:"center",gap:5}}>
                  <span style={{width:10,height:10,background:"#10b981",borderRadius:2,display:"inline-block"}}/>Current
                </span>
                <span style={{fontSize:12,color:"#9ca3af",display:"flex",alignItems:"center",gap:5}}>
                  <span style={{width:10,height:10,background:"#f3f4f6",border:"1px solid #e5e7eb",borderRadius:2,display:"inline-block"}}/>Outstanding
                </span>
              </div>
            </div>
          )}
        </div>
        </>)}

        {canSeeCard(role(), "classCapacity") && (<>
        {/* Class capacity */}
        <div className="db-card">
          <div className="db-card-header">
            <span className="db-card-title">Class Capacity</span>
            <span className="db-card-count">Top {capacityData.length} by fill</span>
          </div>
          {loading ? (
            <div style={{display:"flex",flexDirection:"column",gap:14}}>
              {[1,2,3,4].map(i=><Skeleton key={i} h={16}/>)}
            </div>
          ) : capacityData.length === 0 ? (
            <div style={{textAlign:"center",padding:"24px 0",color:"#9ca3af",fontSize:14}}>No classes yet.</div>
          ) : (
            <div className="db-bars">
              {capacityData.map((c, i) => (
                <div key={i} className="db-bar-row">
                  <span className="db-bar-label" style={{width:150,fontSize:12,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}
                    title={c.label}>{c.label}</span>
                  <div className="db-bar-track">
                    <div className="db-bar-fill" style={{
                      width:`${c.pct}%`,
                      background: c.pct >= 90 ? "#ef4444" : c.pct >= 70 ? "#f59e0b" : "#10b981",
                    }} />
                  </div>
                  <span className="db-bar-val" style={{fontSize:11}}>{c.count}/{c.max}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        </>)}

        {canSeeCard(role(), "studentsByLevel") && (<>
        {/* Students by level */}
        <div className="db-card">
          <div className="db-card-header">
            <span className="db-card-title">Students by Level</span>
            <span className="db-card-count">{activeStudents} active</span>
          </div>
          {loading ? (
            <div style={{display:"flex",flexDirection:"column",gap:14}}>
              {[1,2,3,4].map(i=><Skeleton key={i} h={16}/>)}
            </div>
          ) : students.length === 0 ? (
            <div style={{textAlign:"center",padding:"24px 0",color:"#9ca3af",fontSize:14}}>No students yet.</div>
          ) : (() => {
            const levelMap = {};
            students.forEach(s => { const lv = s.level || "Other"; levelMap[lv] = (levelMap[lv]||0)+1; });
            const levels = Object.entries(levelMap).sort((a,b)=>b[1]-a[1]);
            const maxC = Math.max(...levels.map(l=>l[1]));
            const bc = (pct) => pct > 0.66 ? "#3b82f6" : pct > 0.33 ? "#8b5cf6" : "#06b6d4";
            return (
              <div className="db-bars">
                {levels.map(([lv, count], i) => {
                  const pct = count / maxC;
                  return (
                    <div key={i} className="db-bar-row">
                      <span className="db-bar-label" style={{width:110,fontSize:12}}>{lv}</span>
                      <div className="db-bar-track">
                        <div className="db-bar-fill" style={{width:`${pct*100}%`,background:bc(pct)}}/>
                      </div>
                      <span className="db-bar-val">{count}</span>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
        </>)}

        {/* Weekly schedule */}
        <div className="db-card">
          <div className="db-card-header">
            <span className="db-card-title">Weekly Schedule</span>
            <span className="db-card-count">All days</span>
          </div>
          {loading ? (
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {[1,2,3,4,5].map(i=><Skeleton key={i} h={28}/>)}
            </div>
          ) : (() => {
            const days = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
            const DC = { Monday:"#3b82f6",Tuesday:"#8b5cf6",Wednesday:"#10b981",Thursday:"#f59e0b",Friday:"#ef4444",Saturday:"#06b6d4",Sunday:"#6b7280" };
            const dayMap = {};
            days.forEach(d => { dayMap[d] = []; });
            classes.forEach(cls => { (cls.schedules||[]).forEach(s => { if(dayMap[s.day_of_week]) dayMap[s.day_of_week].push(cls); }); });
            return (
              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                {days.map(day => {
                  const dayCls = dayMap[day];
                  const isToday = day === today;
                  return (
                    <div key={day} style={{
                      display:"flex",alignItems:"center",gap:10,padding:"8px 10px",borderRadius:10,
                      background:isToday?"#f0fdf4":"transparent",
                      border:isToday?"1px solid #bbf7d0":"1px solid transparent",
                    }}>
                      <span style={{width:28,height:28,borderRadius:8,flexShrink:0,background:DC[day]+"18",color:DC[day],display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700}}>
                        {day.slice(0,2).toUpperCase()}
                      </span>
                      <span style={{fontSize:13,color:"#374151",fontWeight:isToday?600:400,width:90}}>
                        {day}{isToday?" ✦":""}
                      </span>
                      {dayCls.length === 0
                        ? <span style={{fontSize:12,color:"#d1d5db"}}>No classes</span>
                        : <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
                            {dayCls.slice(0,3).map((c,i)=>(
                              <span key={i} style={{fontSize:11,fontWeight:500,padding:"2px 8px",borderRadius:20,background:DC[day]+"18",color:DC[day]}}>
                                {c.subject}{multiKids && kidNames(c) ? ` · ${kidNames(c)}` : ""}
                              </span>
                            ))}
                            {dayCls.length>3 && <span style={{fontSize:11,color:"#9ca3af"}}>+{dayCls.length-3}</span>}
                          </div>
                      }
                      <span style={{marginLeft:"auto",fontSize:12,color:"#9ca3af",flexShrink:0}}>
                        {dayCls.length} {dayCls.length===1?"class":"classes"}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>

        {/* Upcoming events */}
        <div className="db-card">
          <div className="db-card-header">
            <span className="db-card-title">Upcoming Events</span>
            {role() === "admin" && <a href="/admin/events" style={{color:"#3b82f6",textDecoration:"none",fontSize:12}}>Manage →</a>}
          </div>
          {loading ? (
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {[1,2,3].map(i=><Skeleton key={i} h={28}/>)}
            </div>
          ) : (() => {
            const todayD = new Date(); todayD.setHours(0,0,0,0);
            const TI = {
              exam:    { icon:"📝", color:"#ef4444" },
              holiday: { icon:"🏖️", color:"#f59e0b" },
              meeting: { icon:"👥", color:"#3b82f6"  },
              closure: { icon:"🔒", color:"#6b7280"  },
              leave:   { icon:"🏖️", color:"#f59e0b"  },
              other:   { icon:"📌", color:"#8b5cf6"  },
            };
            const tutorById = Object.fromEntries(tutors.map(t=>[t.id,t]));
            const leaveItems = leaves
              .filter(lv=>lv.status==="approved")
              .map(lv=>({
                key:`leave-${lv.id}`,
                title:`${tutorById[lv.tutor_id]?.user?.full_name||"Tutor"} on leave`,
                event_type:"leave", start_date:lv.start_date, end_date:lv.end_date,
              }));
            const allItems = [...events.map(e=>({...e,key:`ev-${e.id}`})), ...leaveItems]
              .filter(ev=>new Date((ev.end_date||ev.start_date)+"T00:00:00")>=todayD)
              .sort((a,b)=>a.start_date.localeCompare(b.start_date))
              .slice(0,8);
            if (allItems.length===0) return (
              <div style={{textAlign:"center",padding:"24px 0",color:"#9ca3af",fontSize:14}}>
                No upcoming events.{role()==="admin" && <>{" "}<a href="/admin/events" style={{color:"#3b82f6"}}>Add one →</a></>}
              </div>
            );
            return (
              <ul className="db-events">
                {allItems.map((ev,i)=>{
                  const ti = TI[ev.event_type]||TI.other;
                  const d  = new Date(ev.start_date+"T00:00:00");
                  return (
                    <li key={i} className="db-event-item">
                      <span className="db-event-date">{d.toLocaleDateString("en-SG",{day:"numeric",month:"short"})}</span>
                      <span className="db-event-dot" style={{background:ti.color}}/>
                      <span className="db-event-label">{ti.icon} {ev.title}</span>
                    </li>
                  );
                })}
              </ul>
            );
          })()}
        </div>

      </div>
    </div>
  );
}
