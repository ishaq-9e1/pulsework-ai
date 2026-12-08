import { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, X } from "lucide-react";
import api from "../../config/api";
import { useLiveQuery } from "../services/useLiveQuery";
import { useProfile } from "../services/useProfile";
import { activityLink } from "../services/activityLink";
import { RealtimeContext } from "../services/realtimeContext";
import { Button } from "./ui/Button";
async function loadNotifications(signal) { return (await api.get("/notifications?page=1&limit=10", { signal })).data; }
export default function Notifications() {
  const profile = useProfile();
  const { data, loading, error, refresh } = useLiveQuery(loadNotifications);
  const { status } = useContext(RealtimeContext);
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [saveError, setSaveError] = useState("");
  const root = useRef(null), trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = event => {
      if (event.type === "keydown" && event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
      if (event.type === "pointerdown" && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  async function mark(id) {
    setBusy(true); setSaveError("");
    try { await api.put(id ? "/notifications/" + id + "/read" : "/notifications/read-all"); await refresh(); }
    catch (err) { setSaveError(err.response?.data?.error || "Unable to mark notifications as read."); }
    finally { setBusy(false); }
  }
  const unread = data?.unreadCount || 0;
  return <div className="notifications-control" ref={root}>
    <Button ref={trigger} size="icon" variant="outline" aria-label={"Notifications (" + unread + " unread)"} aria-expanded={open} aria-controls="notification-panel" onClick={() => setOpen(!open)}>
      <Bell size={18} />{unread > 0 && <span className="notification-count" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
    </Button>
    {open && <section id="notification-panel" aria-label="Notifications" className="notification-panel">
      <div className="section-heading"><h2>Notifications</h2><Button size="icon" variant="ghost" aria-label="Close notifications" onClick={() => setOpen(false)}><X size={17} /></Button></div>
      <p className="form-hint">{status === "connected" ? "Live updates connected" : "Reconnecting to live updates…"}</p>
      {unread > 0 && <Button size="sm" variant="outline" disabled={busy} onClick={() => mark()}>Mark all as read</Button>}
      {loading && <p role="status">Loading notifications…</p>}
      {(error || saveError) && <div role="alert"><p>{saveError || "Unable to load notifications."}</p><Button size="sm" variant="outline" onClick={refresh}>Retry notifications</Button></div>}
      <ul className="activity-list">{data?.data?.map(entry => <li key={entry._id} className={entry.read ? "notification-read" : "notification-unread"}>
        <Link to={activityLink(entry, profile)} onClick={() => { if (!entry.read) void mark(entry._id); setOpen(false); }}>{entry.message}</Link>
        <small><time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time></small>
        {!entry.read && <Button size="sm" variant="ghost" disabled={busy} onClick={() => mark(entry._id)}>Mark as read</Button>}
      </li>)}</ul>
      {!loading && !error && !data?.data?.length && <p>You have no notifications yet.</p>}
    </section>}
  </div>;
}
