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
      fullName: profile.fullName || "",
      email: profile.email || "",
    }),
  );
  window.dispatchEvent(new Event("pulseworks:profile"));
}
export async function signIn(email, password) {
  const { data } = await api.post("/auth/login", { email, password });
  sessionStorage.setItem("pulseworks.token", data.token);
  saveProfile(data.user);
}
export function profileAuth() {
  const token = sessionStorage.getItem("pulseworks.token");
  return token ? { headers: { Authorization: "Bearer " + token } } : null;
}
export function clearProfile() {
  sessionStorage.removeItem(KEY);
  sessionStorage.removeItem("pulseworks.token");
  window.dispatchEvent(new Event("pulseworks:profile"));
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
