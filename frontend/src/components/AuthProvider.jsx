import { useEffect, useMemo, useSyncExternalStore } from "react";
import api from "../../config/api";
import { AuthContext } from "../services/authContext";
import { useLiveQuery } from "../services/useLiveQuery";
import { clearProfile, getProfile, saveProfile } from "../services/profileService";

function subscribe(callback) {
  window.addEventListener("pulseworks:profile", callback);
  return () => window.removeEventListener("pulseworks:profile", callback);
}
async function loadSession(signal) {
  const { data } = await api.get("/auth/me", { signal });
  return data;
}
export default function AuthProvider({ children }) {
  const cached = useSyncExternalStore(subscribe, () => sessionStorage.getItem("pulseworks.profile") || "");
  const user = useMemo(() => {
    try { const profile = JSON.parse(cached || "{}"); return profile._id ? profile : null; }
    catch { return null; }
  }, [cached]);
  const session = useLiveQuery(loadSession);
  const refresh = session.refresh;
  useEffect(() => {
    const sync = () => {
      void refresh();
    };
    window.addEventListener("pulseworks:profile", sync);
    return () => window.removeEventListener("pulseworks:profile", sync);
  }, [refresh]);
  useEffect(() => {
    if (session.error?.response?.status === 401) {
      if (getProfile()._id) clearProfile();
    } else if (session.data?._id && !session.error) {
      const { _id, fullName, email, role } = session.data;
      const profile = { _id, fullName, email, role };
      if (Object.keys(profile).some(key => profile[key] !== getProfile()[key])) saveProfile(profile);
    }
  }, [session.data, session.error]);
  return <AuthContext.Provider value={{ user, loading: session.loading || (!user && !session.error && Boolean(session.data?._id)), error: session.error, refresh }}>
    {children}
  </AuthContext.Provider>;
}
