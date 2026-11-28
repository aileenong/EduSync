import React, { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { canAccess } from "./access";
import axios from "axios";
import NavBar from "./components/NavBar";
import Dashboard from "./components/Dashboard";
import MenuConfig from "./components/MenuConfig";
import LoginForm from "./components/LoginForm";
import UserManagement from "./components/UserManagement";
import RegisterParent from "./components/RegisterParent";
import RegistrationWizard from "./components/RegistrationWizard";
import AllClassesPage from "./components/AllClassesPage";
import RoomsPage from "./components/RoomsPage";
import AllStudentsPage from "./components/AllStudentsPage";
import AllTutorsPage from "./components/AllTutorsPage";
import EventsPage from "./components/EventsPage";
import AttendancePage from "./components/AttendancePage";
import FeeManagementPage from "./components/FeeManagementPage";
import StudentAttendancePage from "./components/StudentAttendancePage";
import TimetablePage from "./components/TimetablePage";
import GradebookPage from "./components/GradebookPage";

const API = "http://127.0.0.1:8000";

export default function App() {
  const [token,    setToken]    = useState(localStorage.getItem("token") || null);
  const [role,     setRole]     = useState(localStorage.getItem("role")  || null);
  const [fullName, setFullName] = useState(localStorage.getItem("fullName") || "");
  const [menuItems, setMenuItems] = useState([]);

  // Fetch menu from DB whenever user logs in
  useEffect(() => {
    const t = token || localStorage.getItem("token");
    if (!t) return;

    axios.get(`${API}/menu-items/`, {
      headers: { Authorization: `Bearer ${t}` }
    })
      .then(res => setMenuItems(res.data))
      .catch(err => console.error("Failed to load menu:", err));
  }, [token])

  const handleLogin = (newToken, newRole, newFullName) => {
    setToken(newToken);
    setRole(newRole);
    setFullName(newFullName || "");
    localStorage.setItem("token", newToken);
    localStorage.setItem("role", newRole);
    localStorage.setItem("fullName", newFullName || "");
  };

  const handleLogout = () => {
    setToken(null); setRole(null); setFullName("");
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("fullName");
  };

  // Pages a role can't use send them back to the dashboard (rules: src/access.js)
  const guard = (path, element) =>
    canAccess(role, path) ? element : <Navigate to="/" replace />;

  return (
    <Router>
      {token && (
        <NavBar
          menuItems={menuItems}
          role={role}
          fullName={fullName}
          handleLogout={handleLogout}
        />
      )}
      <Routes>
        {/* Always public */}
        <Route path="/register-parent" element={<RegisterParent />} />

        {!token ? (
          <Route path="*" element={<LoginForm setToken={handleLogin} />} />
        ) : (
          <>
            <Route path="/"                    element={guard("/", <Dashboard />)} />
            <Route path="/students"            element={guard("/students", <AllStudentsPage />)} />
            <Route path="/students/attendance" element={guard("/students/attendance", <StudentAttendancePage />)} />
            <Route path="/students/timetable"  element={guard("/students/timetable", <TimetablePage />)} />
            <Route path="/tutors"              element={guard("/tutors", <AllTutorsPage />)} />
            <Route path="/tutors/schedule"     element={guard("/tutors/schedule", <TimetablePage />)} />
            <Route path="/classes"             element={guard("/classes", <AllClassesPage />)} />
            <Route path="/classes/timetable"   element={guard("/classes/timetable", <TimetablePage />)} />
            <Route path="/finance/fees"        element={guard("/finance/fees", <FeeManagementPage />)} />
            <Route path="/finance/reports"     element={guard("/finance/reports", <h2 style={{padding:40}}>Finance Reports</h2>)} />
            <Route path="/results/assessments" element={guard("/results/assessments", <GradebookPage />)} />
            <Route path="/results/progress"    element={guard("/results/progress", <h2 style={{padding:40}}>Progress Reports</h2>)} />
            <Route path="/admin/users"         element={guard("/admin/users", <UserManagement />)} />
            <Route path="/admin/menu"          element={guard("/admin/menu", <MenuConfig menuItems={menuItems} setMenuItems={setMenuItems} />)} />
            <Route path="/admin/rooms"         element={guard("/admin/rooms", <RoomsPage />)} />
            <Route path="/admin/register"      element={guard("/admin/register", <RegistrationWizard />)} />
            <Route path="/admin/events"        element={guard("/admin/events", <EventsPage />)} />
            <Route path="/admin/attendance"    element={guard("/admin/attendance", <AttendancePage />)} />

          </>
        )}
      </Routes>
    </Router>
  );
}
