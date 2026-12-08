import { useContext } from "react";
import { Link } from "react-router-dom";
import api from "../../config/api";
import { useLiveQuery } from "../services/useLiveQuery";
import { RealtimeContext } from "../services/realtimeContext";
import { useProfile } from "../services/useProfile";
import { activityLink } from "../services/activityLink";
import { Card } from "./ui/Card";
import { Button } from "./ui/Button";
async function loadActivities(signal) { return (await api.get("/activities?page=1&limit=10", { signal })).data; }
export default function ActivityFeed() {
  const profile = useProfile();
  const { data, loading, error, refresh } = useLiveQuery(loadActivities);
  const { status } = useContext(RealtimeContext);
  return <Card className="gap-4 p-6 activity-feed">
    <div className="section-heading"><h2>Activity feed</h2><span className={"live-indicator live-" + status}>{status === "connected" ? "Live updates connected" : "Connecting to live updates…"}</span></div>
    {loading && <p role="status">Loading activity…</p>}
    {error && <div role="alert"><p>Unable to load activity.</p><Button variant="outline" onClick={refresh}>Retry activity</Button></div>}
    <ul className="activity-list">{data?.data?.map(entry => <li key={entry._id}>
      <Link to={activityLink(entry, profile)}>{entry.message}</Link>
      <small>{entry.performedBy?.fullName || "Former user"} · <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time></small>
    </li>)}</ul>
    {!loading && !error && !data?.data?.length && <p>No activity yet. Workspace changes will appear here.</p>}
  </Card>;
}
