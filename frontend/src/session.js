/**
 * Login session kept in the browser: token, role at the active centre, centre list.
 * Also installs one axios rule: if the server says the login is no longer valid
 * (expired token, removed from the centre, or the app was upgraded), go back to login.
 */
import axios from "axios";

export const API = "http://127.0.0.1:8000";

const KEYS = ["token", "role", "fullName", "centreId", "centreName", "centres", "isSuperadmin"];

export function saveSession(data) {
  localStorage.setItem("token", data.access_token);
  localStorage.setItem("role", data.role);
  localStorage.setItem("fullName", data.full_name || "");
  localStorage.setItem("centreId", String(data.centre_id));
  localStorage.setItem("centreName", data.centre_name || "");
  localStorage.setItem("centres", JSON.stringify(data.centres || []));
  localStorage.setItem("isSuperadmin", data.is_superadmin ? "true" : "false");
}

export function clearSession() {
  KEYS.forEach(k => localStorage.removeItem(k));
}

export function getSession() {
  let centres = [];
  try { centres = JSON.parse(localStorage.getItem("centres") || "[]"); } catch { centres = []; }
  return {
    token:        localStorage.getItem("token"),
    role:         localStorage.getItem("role"),
    fullName:     localStorage.getItem("fullName") || "",
    centreId:     Number(localStorage.getItem("centreId")) || null,
    centreName:   localStorage.getItem("centreName") || "",
    centres,
    isSuperadmin: localStorage.getItem("isSuperadmin") === "true",
  };
}

export const authHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
});

/** Switch to another centre this login belongs to, then reload the app there. */
export async function switchCentre(centreId) {
  const res = await axios.post(`${API}/auth/switch-centre`, { centre_id: centreId }, authHeaders());
  saveSession(res.data);
  window.location.assign("/");
}

let installed = false;
export function installAuthInterceptor() {
  if (installed) return;
  installed = true;
  axios.interceptors.response.use(
    r => r,
    err => {
      const status = err.response?.status;
      const url = err.config?.url || "";
      const isLoginCall = url.includes("/auth/login") || url.includes("/auth/register-parent");
      if (status === 401 && !isLoginCall && localStorage.getItem("token")) {
        clearSession();
        sessionStorage.setItem("loginNotice", err.response?.data?.detail || "Please log in again.");
        window.location.assign("/");
      }
      return Promise.reject(err);
    }
  );
}
