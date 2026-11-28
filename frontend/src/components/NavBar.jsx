import React, { useState, useRef, useEffect } from "react";
import { canAccess } from "../access";
import { switchCentre } from "../session";
import ChangePasswordModal from "./ChangePasswordModal";
import { Link, useLocation } from "react-router-dom";

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&display=swap');

  .navbar {
    background: #111827;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 28px;
    height: 56px;
    box-shadow: 0 1px 4px rgba(0,0,0,0.15);
    font-family: 'DM Sans', sans-serif;
    position: relative;
    z-index: 100;
  }

  .navbar-logo {
    font-size: 17px;
    font-weight: 600;
    color: #fff;
    letter-spacing: -0.3px;
    text-decoration: none;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .navbar-menu {
    display: flex;
    align-items: center;
    gap: 2px;
    height: 100%;
  }

  /* Top-level item wrapper */
  .nav-item {
    position: relative;
    height: 100%;
    display: flex;
    align-items: center;
  }

  /* Top-level link/button */
  .nav-top {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 0 12px;
    height: 100%;
    font-size: 14px;
    font-weight: 500;
    color: #9ca3af;
    text-decoration: none;
    background: none;
    border: none;
    cursor: pointer;
    font-family: 'DM Sans', sans-serif;
    transition: color 0.15s;
    white-space: nowrap;
  }

  .nav-top:hover, .nav-top.active {
    color: #fff;
  }

  .nav-top.active {
    border-bottom: 2px solid #3b82f6;
  }

  .nav-chevron {
    font-size: 10px;
    opacity: 0.6;
    transition: transform 0.2s;
  }

  .nav-item:hover .nav-chevron,
  .nav-item.open .nav-chevron {
    transform: rotate(180deg);
    opacity: 1;
  }

  /* Dropdown panel */
  .nav-dropdown {
    position: absolute;
    top: 100%;
    left: 0;
    background: #1f2937;
    border: 1px solid #374151;
    border-radius: 10px;
    padding: 6px;
    min-width: 200px;
    box-shadow: 0 8px 24px rgba(0,0,0,0.3);
    animation: dropIn 0.15s ease;
    z-index: 200;
  }

  @keyframes dropIn {
    from { opacity: 0; transform: translateY(-6px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  .nav-dropdown a {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    font-size: 13.5px;
    font-weight: 500;
    color: #d1d5db;
    text-decoration: none;
    border-radius: 7px;
    transition: background 0.12s, color 0.12s;
    white-space: nowrap;
  }

  .nav-dropdown a:hover {
    background: #374151;
    color: #fff;
  }

  .nav-dropdown a.active {
    background: #1d4ed8;
    color: #fff;
  }

  .nav-dropdown-icon {
    font-size: 15px;
    width: 20px;
    text-align: center;
  }

  .nav-divider {
    height: 1px;
    background: #374151;
    margin: 4px 6px;
  }

  /* Right side */
  .navbar-right {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .navbar-user {
    font-size: 13px;
    color: #6b7280;
  }

  .navbar-user span {
    color: #d1d5db;
    font-weight: 500;
  }

  .logout-button {
    font-family: 'DM Sans', sans-serif;
    font-size: 13px;
    font-weight: 500;
    background: #ef4444;
    color: white;
    border: none;
    padding: 6px 14px;
    border-radius: 8px;
    cursor: pointer;
    transition: opacity 0.15s;
  }

  .logout-button:hover { opacity: 0.85; }
  .navbar-centre {
    font-family: inherit; font-size: 12.5px; color: #e5e7eb; background: #1f2937;
    border: 1px solid #374151; border-radius: 8px; padding: 5px 10px; max-width: 220px;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  select.navbar-centre { cursor: pointer; }
  .navbar-user-btn { background: none; border: none; cursor: pointer; font-family: inherit; }
  .navbar-user-menu {
    position: absolute; right: 0; top: calc(100% + 6px); background: #fff; border-radius: 10px;
    box-shadow: 0 8px 24px rgba(0,0,0,0.15); padding: 6px; min-width: 170px; z-index: 200;
  }
  .navbar-user-menu button {
    display: block; width: 100%; text-align: left; background: none; border: none; cursor: pointer;
    font-family: inherit; font-size: 13.5px; color: #111827; padding: 8px 10px; border-radius: 6px;
  }
  .navbar-user-menu button:hover { background: #f3f4f6; }
`;

const ICON_MAP = {
  home:       '🏠',
  students:   '👨‍🎓',
  tutors:     '👩‍🏫',
  classes:    '📚',
  finance:    '💳',
  results:    '📝',
  admin:      '⚙️',
  register:   '👩‍🏫',
  attendance: '📋',
  schedule:   '🗓️',
  timetable:  '📅',
  fees:       '💰',
  reports:    '📊',
  assess:     '📝',
  progress:   '📈',
  users:      '👥',
  rooms:      '🚪',
  menu:       '⚙️',
};

// Helper to resolve icon
const resolveIcon = (icon) => ICON_MAP[icon] || icon || '';

// Build tree from flat array
function buildMenuTree(items) {
  const map = {};
  const roots = [];
  items.forEach(item => { map[item.id] = { ...item, children: [] }; });
  items.forEach(item => {
    if (item.parent_id && map[item.parent_id]) {
      map[item.parent_id].children.push(map[item.id]);
    } else if (!item.parent_id) {
      roots.push(map[item.id]);
    }
  });
  return roots;
}

function NavItem({ item, role }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();
  const hasChildren = item.children && item.children.length > 0;

  const isActive = location.pathname === item.url ||
    (hasChildren && item.children.some(c => location.pathname.startsWith(c.url)));

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  if (!hasChildren) {
    return (
      <div className="nav-item" ref={ref}>
        <Link
          to={item.url}
          className={`nav-top ${isActive ? "active" : ""}`}
        >
          {item.icon && <span>{resolveIcon(item.icon)}</span>}
          {item.name}
        </Link>
      </div>
    );
  }

  return (
    <div className={`nav-item ${open ? "open" : ""}`} ref={ref}>
      <button
        className={`nav-top ${isActive ? "active" : ""}`}
        onClick={() => setOpen(o => !o)}
      >
        {item.icon && <span>{resolveIcon(item.icon)}</span>}
        {item.name}
        <span className="nav-chevron">▾</span>
      </button>

      {open && (
        <div className="nav-dropdown">
          {item.children.map((child, idx) => (
            <React.Fragment key={child.id}>
              {idx > 0 && child.divider && <div className="nav-divider" />}
              <Link
                to={child.url}
                className={location.pathname === child.url ? "active" : ""}
                onClick={() => setOpen(false)}
              >
                {child.icon && <span className="nav-dropdown-icon">{resolveIcon(child.icon)}</span>}
                {child.name}
              </Link>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}

export default function NavBar({ menuItems, role, fullName, session, handleLogout }) {
  const [userMenu, setUserMenu] = useState(false);
  const [showPw,   setShowPw]   = useState(false);
  const centres = session?.centres || [];
  // Keep only what this role can open (rules live in src/access.js).
  // A dropdown is shown only if at least one of its items is visible.
  const tree = buildMenuTree(menuItems)
    .map(item => (item.children && item.children.length > 0)
      ? { ...item, children: item.children.filter(c => canAccess(role, c.url)) }
      : item)
    .filter(item => (item.children && item.children.length > 0) || canAccess(role, item.url));

  return (
    <>
      <style>{styles}</style>
      <nav className="navbar">
        <Link to="/" className="navbar-logo">
          🎓 Tuition Portal
        </Link>

        <div className="navbar-menu">
          {tree.map(item => (
            <NavItem key={item.id} item={item} role={role} />
          ))}
        </div>

        <div className="navbar-right">
          {/* Active centre — a switcher when this login belongs to several */}
          {session?.centreName && (centres.length > 1 ? (
            <select className="navbar-centre" value={session.centreId || ""}
              title="Switch centre"
              onChange={e => switchCentre(Number(e.target.value)).catch(() => alert("Couldn't switch centre"))}>
              {centres.map(c => <option key={c.id} value={c.id}>{c.name} ({c.role})</option>)}
            </select>
          ) : (
            <span className="navbar-centre">{session.centreName}</span>
          ))}

          {fullName && (
            <div style={{ position:"relative" }}>
              <button className="navbar-user navbar-user-btn" onClick={() => setUserMenu(o => !o)}>
                Hello, <span>{fullName}</span> ▾
              </button>
              {userMenu && (
                <div className="navbar-user-menu" onMouseLeave={() => setUserMenu(false)}>
                  <button onClick={() => { setUserMenu(false); setShowPw(true); }}>Change password</button>
                </div>
              )}
            </div>
          )}
          <button className="logout-button" onClick={handleLogout}>Logout</button>
        </div>
      </nav>
      {showPw && <ChangePasswordModal onClose={() => setShowPw(false)} />}
    </>
  );
}
