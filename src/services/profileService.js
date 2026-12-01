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
export function clearProfile() {
  sessionStorage.removeItem(KEY);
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
