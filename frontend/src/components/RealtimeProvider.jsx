import { useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { AuthContext } from "../services/authContext";
import { RealtimeContext } from "../services/realtimeContext";
import { clearProfile } from "../services/profileService";

export default function RealtimeProvider({ children }) {
  const auth = useContext(AuthContext);
  const userId = auth?.user?._id, role = auth?.user?.role;
  const [connection, setConnection] = useState({ userId: null, status: "offline" });
  useEffect(() => {
    if (!userId) return;
    const server = import.meta.env.VITE_API_URL ? new URL(import.meta.env.VITE_API_URL, window.location.origin).origin : window.location.origin;
    const socket = io(server, { withCredentials: true, transports: ["websocket"], reconnectionDelayMax: 5000 });
    const seen = new Set();
    let retry;
    const refresh = () => window.dispatchEvent(new Event("pulseworks:workspace"));
    socket.on("connect", () => { setConnection({ userId, status: "connected" }); refresh(); });
    socket.on("disconnect", () => setConnection({ userId, status: "reconnecting" }));
    socket.on("connect_error", error => {
      setConnection({ userId, status: "reconnecting" });
      if (error.data?.code === "UNAUTHENTICATED") clearProfile();
      else if (error.data?.code === "UNAVAILABLE") {
        window.clearTimeout(retry);
        retry = window.setTimeout(() => socket.connect(), 2000);
      }
    });
    socket.on("session:ended", () => { socket.disconnect(); clearProfile(); });
    socket.on("activity:new", activity => {
      if (!activity?._id || seen.has(activity._id)) return;
      seen.add(activity._id);
      if (seen.size > 500) seen.delete(seen.values().next().value);
      refresh();
    });
    socket.on("notifications:read", refresh);
    return () => { window.clearTimeout(retry); socket.removeAllListeners(); socket.disconnect(); };
  }, [userId, role]);
  const status = !userId ? "offline" : connection.userId === userId ? connection.status : "connecting";
  return <RealtimeContext.Provider value={{ status }}>{children}</RealtimeContext.Provider>;
}
