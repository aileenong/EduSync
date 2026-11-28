/**
 * Who can open which page — the ONE place to change page visibility.
 *
 * Used by the navbar (hide menu items), App.jsx (redirect away from pages)
 * and the dashboard (hide cards). This only keeps screens uncluttered:
 * the backend still checks every request, so hiding is not the security.
 *
 * Paths not listed here are admin-only. A path also covers its sub-paths
 * unless a more specific entry exists (e.g. "/admin/attendance").
 */
const ALL = ["admin", "tutor", "parent", "student"];

export const PAGE_ROLES = {
  "/":                    ALL,
  "/students":            ["admin"],
  "/students/attendance": ["admin"],
  "/students/timetable":  ["admin", "parent", "student"],
  "/tutors":              ["admin"],
  "/tutors/schedule":     ["admin", "tutor"],
  "/classes":             ["admin"],
  "/classes/timetable":   ["admin"],
  "/finance":             ["admin"],
  "/results":             ["admin"],          // placeholders for now
  "/results/assessments": ["admin", "tutor"],
  "/admin":               ["admin"],
  "/admin/attendance":    ["admin", "tutor"],
  "/admin/settings":      ["admin"],
  "/admin/menu":          ["superadmin"],     // the menu is shared by every centre
};

/** Dashboard cards, by key used in Dashboard.jsx. */
export const CARD_ROLES = {
  statStudents:    ["admin"],
  statClassesToday: ALL,
  statFees:        ["admin", "parent", "student"],   // parent/student see their own
  statTutors:      ["admin"],
  todaySchedule:   ALL,
  feeCollection:   ["admin"],
  collectionTrend: ["admin"],
  classCapacity:   ["admin", "tutor"],
  studentsByLevel: ["admin"],
  weeklySchedule:  ALL,
  upcomingEvents:  ALL,
};

const isSuperadmin = () => localStorage.getItem("isSuperadmin") === "true";
const allowed = (roles, role) => roles.includes(role) || (roles.includes("superadmin") && isSuperadmin());

export function canAccess(role, path) {
  if (!role || !path) return false;
  let p = path.split("?")[0].replace(/\/+$/, "") || "/";
  if (p === "/") return allowed(PAGE_ROLES["/"], role);
  // exact match, then the nearest listed parent ("/students/x" -> "/students")
  while (p && p !== "/") {
    if (PAGE_ROLES[p]) return allowed(PAGE_ROLES[p], role);
    p = p.slice(0, p.lastIndexOf("/"));
  }
  return role === "admin";   // unlisted pages are admin-only
}

export function canSeeCard(role, key) {
  return (CARD_ROLES[key] || ["admin"]).includes(role);
}
