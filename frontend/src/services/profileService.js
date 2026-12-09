import api from "../../config/api";
const KEY = "pulseworks.profile";
export function getProfile() {
  try {
    return (
      JSON.parse(sessionStorage.getItem(KEY)) || { fullName: "", email: "" }
    );
  } catch {
    return { fullName: "", email: "" };
  }
}
export function saveProfile(profile) {
  sessionStorage.setItem(
    KEY,
    JSON.stringify({
      _id: profile._id || getProfile()._id || "",
      role: profile.role || getProfile().role || "Employee",
      fullName: profile.fullName || "",
      email: profile.email || "",
    }),
  );
  window.dispatchEvent(new Event("pulseworks:profile"));
}
export async function signIn(email, password) {
  const { data } = await api.post("/auth/login", { email, password });
  sessionStorage.removeItem("pulseworks.token");
  saveProfile(data.user);
}
export function profileAuth() {
  return getProfile()._id ? {} : null;
}
export function clearProfile() {
  sessionStorage.removeItem(KEY);
  sessionStorage.removeItem("pulseworks.token");
  window.dispatchEvent(new Event("pulseworks:profile"));
}
export async function signOut() {
  try { await api.post("/auth/logout"); }
  catch (error) { if (error.response?.status !== 401) throw error; }
  clearProfile();
}
export function initials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "PW"
  );
}
